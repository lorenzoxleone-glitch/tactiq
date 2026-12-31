// Sonda dei casi difficili: rinvii, listone senza statistiche, schermate senza valori rotti (undefined, NaN).
// Uso: node schermate.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], CALF = process.argv[4], MODE_ = process.argv[5] || 'classic';
const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
if (!src.includes(tail)) throw new Error('coda dello script non trovata');
src = src.replace(tail, 'globalThis.__T={D,ui,E,CAP,currentLineup,topXI,vChiGioca,vFormazione,vDashboard,vTattica,vAnalisi,vCalendario,vAdmin,vGuida,vRosa,vCalciatore,dataNotes,confCount,romeOffset,romeParts,openResult,LP,playedRounds,selectedRound,currentRound,rounds,roster,team,EXC,setMode:(m,o)=>{MODE=m;IS_OWNER=o;}};\n})();');

const elem = () => new Proxy(function () {}, { get: (t, k) => k === 'classList' ? { toggle() {}, add() {}, remove() {} } : k === Symbol.toPrimitive ? () => '' : elem(), set: () => true, apply: () => elem() });
const store = {}, listeners = {}, els = {};
const ctx = {
  console, setTimeout, clearTimeout, Promise, JSON, Math, Map, Set, Symbol, Proxy, Intl,
  document: { querySelector: s => els[s] || elem(), querySelectorAll: () => [], addEventListener: (k, f) => { (listeners[k] = listeners[k] || []).push(f); }, createElement: () => elem(), body: elem(), documentElement: elem(), contains: () => false, activeElement: null },
  TACTIQ_CONFIG: { season: 2026 }, location: { hash: '' }, history: { replaceState() {} }, navigator: { userAgent: 'node', platform: 'x', maxTouchPoints: 0 },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  matchMedia: () => ({ matches: false }), FileReader: function () {},
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {}; ctx.scrollTo = () => {};
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'index.html<script>' });
const T = ctx.__T;
const setNow = ms => vm.runInContext(`Date.now=()=>${ms}`, ctx);

const sql = fs.readFileSync(path.join(ROOT, 'supabase/02-dati-iniziali.sql'), 'utf8');
const docs = {};
for (const m of sql.matchAll(/values \('([^']+)', \$tq\$([\s\S]*?)\$tq\$::jsonb/g)) docs[m[1]] = JSON.parse(m[2]);
const meta = docs['listone/meta'];
const players = []; for (let i = 0; i < meta.chunks; i++) players.push(...docs['listone/part' + i].players);
const CAL = JSON.parse(fs.readFileSync(CALF, 'utf8'));
T.D.listone = { players, updatedAt: meta.updatedAt, src: meta.src };
T.D.cal = JSON.parse(JSON.stringify(CAL)); T.D.stato = docs['listone/stato']; T.D.forma = docs['listone/forma'];
T.D.profile = { nick: 'Prova', theme: 'dark' };
const take = (r, n, step, off) => players.filter(p => p.r === r && p.st && p.st.pv).sort((x, y) => (y.qa || 0) - (x.qa || 0)).filter((p, i) => i % step === off).slice(0, n);
const ros = [...take('P', 3, 6, 2), ...take('D', 8, 7, 2), ...take('C', 8, 7, 2), ...take('A', 6, 6, 2)];
T.D.teams = { active: 't1', list: [{ id: 't1', name: 'Squadra di prova', league: { name: 'Lega di prova', mode: MODE_, budget: 500, size: 25, participants: 10, por: 3, mod: { on: true, rules: [{ min: 6, bonus: 1 }, { min: 6.5, bonus: 3 }, { min: 7, bonus: 6 }] } }, roster: ros.map(p => ({ pid: p.id, price: p.qa || 1 })), lineups: [], market: [], tactic: { module: 'auto', overrides: {} } }] };

let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ERRORE ') + m); if (!c) fail++; };
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const click = async (act, data) => { const t = { tagName: 'BUTTON', dataset: Object.assign({ act }, data) }; for (const f of listeners.click) await f({ target: { closest: () => t } }); };
const tm = () => T.D.teams.list[0];
const g17 = new Date('2026-12-30T10:00:00+01:00').getTime();

// ---------- Punti deboli: riproduzione ----------
const R = () => T.D.cal.giornate, G = n => R().find(g => g.n === n);
const setRes = g => g.matches.forEach(m => { m.hs = 1; m.as = 0; });
const fresh = () => { T.D.cal = JSON.parse(JSON.stringify(CAL)); T.EXC.clear(); T.ui.giornata = null; };
// A. Partita della 17ª rinviata a febbraio: le altre 9 finite, siamo al 7 gennaio (prima della 18ª)
fresh(); R().filter(g => g.n < 17).forEach(setRes); setRes(G(17));
const rin = G(17).matches[3]; delete rin.hs; delete rin.as; rin.note = 'Rinviata'; rin.d = '2027-02-10T18:30:00+01:00';
setNow(new Date('2027-01-07T10:00:00+01:00').getTime());
console.log('A. Rinvio con nuova data a febbraio -> giornata corrente:', T.currentRound() && T.currentRound().n, '(attesa 18)');
// A2. Stessa cosa ma la data resta quella originale e il risultato non arriva mai
fresh(); R().filter(g => g.n < 17).forEach(setRes); setRes(G(17)); const rin2 = G(17).matches[3]; delete rin2.hs; delete rin2.as; rin2.note = 'Rinviata';
console.log('A2. Rinvio senza nuova data -> giornata corrente:', T.currentRound() && T.currentRound().n, '(attesa 18)');
// B. Prima della 17ª: una partita è già segnata come rinviata. I suoi calciatori vengono consigliati?
fresh(); R().filter(g => g.n < 17).forEach(setRes); setNow(g17);
const m = G(17).matches.find(x => players.some(p => ros.includes(p) && (p.t === x.h || p.t === x.a))); m.note = 'Rinviata';
T.EXC.clear(); const L = T.currentLineup();
const coinvolti = L.assign.filter(p => p && (p.t === m.h || p.t === m.a));
console.log(`B. ${m.h}-${m.a} rinviata -> titolari consigliati di quelle squadre:`, coinvolti.map(p => p.n + ' (gioca al ' + Math.round(T.E(p).play * 100) + '%)').join(', ') || 'nessuno');
// C. Inizio stagione: listone nuovo senza presenze
fresh(); setNow(g17); const salva = T.D.listone; T.D.listone = { players: players.map(p => Object.assign({}, p, { st: { pv: 0 } })), updatedAt: 'x', src: 'y' }; T.EXC.clear();
let Lc = null, errC = ''; try { Lc = T.currentLineup(); } catch (e) { errC = e.message; }
console.log('C. Listone senza statistiche -> formazione:', errC ? 'ERRORE ' + errC : (Lc ? `mancanti ${Lc.missing} su 11, totale ${Lc.total}` : 'nessuna'));
T.D.listone = salva; T.EXC.clear();
// D. Dati rovinati in una squadra (per esempio un backup sbagliato): la schermata regge?
fresh(); const t0 = T.D.teams.list[0]; const bak = t0.league; t0.league = null; let errD = '';
try { T.vDashboard(); } catch (e) { errD = e.message; } t0.league = bak;
console.log('D. Squadra con dati rovinati -> dashboard:', errD ? 'si blocca (' + errD + ')' : 'regge');
// C2. dettaglio della formazione di inizio stagione
{ fresh(); setNow(g17); const sv = T.D.listone; T.D.listone = { players: players.map(p => Object.assign({}, p, { st: { pv: 0 } })), updatedAt: 'x2', src: 'y' }; T.EXC.clear();
  const L2 = T.currentLineup(), X = T.topXI();
  console.log('C2. formazione:', L2.key, 'totale', L2.total.toFixed(1), '| voti', L2.assign.map(p => T.E(p).vote.toFixed(1) + '@' + Math.round(T.E(p).play * 100)).join(' '));
  console.log('C2. migliori 11:', X ? X.key + ' ' + X.assign.map(p => p.n + ' ' + T.E(p).vote.toFixed(1)).join(', ') : 'nessuno');
  const h = T.vAnalisi() + T.vDashboard() + T.vFormazione(); console.log('C2. difetti nelle schermate:', (h.match(/undefined|NaN|\[object/g) || []).length);
  T.D.listone = sv; T.EXC.clear(); }
