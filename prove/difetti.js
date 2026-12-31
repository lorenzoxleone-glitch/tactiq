// Prova dei difetti corretti nel resto dell’app: calciatori usciti dal listone, statistiche vecchie, marcatori omonimi,
// anticipi e recuperi, dati sporchi, importazione del backup, giornata della Dashboard.
// Uso: node difetti.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], CALF = process.argv[4], MODE_ = process.argv[5] || 'classic';
const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
if (!src.includes(tail)) throw new Error('coda dello script non trovata');
src = src.replace(tail, 'globalThis.__T={D,ui,E,CAP,currentLineup,topXI,vChiGioca,vFormazione,vDashboard,vTattica,vAnalisi,vCalendario,vAdmin,vGuida,vRosa,vCalciatore,dataNotes,confCount,romeOffset,romeParts,openResult,LP,playedRounds,selectedRound,currentRound,rounds,roster,team,EXC,pl,renderRList,canField,liveSc,isLate,firstMatch,coreMatches,kick,fixTeams,deepClean,safeId,doImport,route,resetMarc:()=>{MARC=null;},setMode:(m,o)=>{MODE=m;IS_OWNER=o;}};\n})();');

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


(async () => {
setNow(g17); T.EXC.clear();
const g = T.selectedRound(); ok(g && g.n === 17, `giornata selezionata ${g && g.n} (attesa 17)`);

// ---------- 1. Calciatori usciti dal listone ----------
tm().roster.push({ pid: 'uscito-1', n: 'Vecchio Campione', t: 'Monza', r: 'A', price: 12 }, { pid: 'uscito-2', price: 3 });
T.EXC.clear();
let R = T.roster(); const gone = R.find(p => p.id === 'uscito-1' || p.n === 'Vecchio Campione');
ok(gone && gone.gone === true && gone.r === 'A' && gone.t === 'Monza', 'chi non è più nel listone resta in rosa con nome, squadra e ruolo salvati');
ok(R.length === tm().roster.length - 1, 'una voce vecchia senza nome viene saltata senza bloccare la rosa');
ok(T.canField(gone) === false && T.E(gone).play === 0, 'non si può schierare e la sua titolarità è zero');
const L = T.currentLineup(); ok(!L.assign.concat(L.bench).some(p => p.gone), 'non entra né in formazione né in panchina');
T.ui.view = 'rosa'; T.ui.filter = 'all'; T.ui.q = ''; els['#rlist'] = { innerHTML: '' }; T.renderRList(); let h = els['#rlist'].innerHTML; delete els['#rlist']; ok(/Vecchio Campione/.test(h) && /non più in Serie A/.test(h) && !/undefined|NaN/.test(h), 'in Rosa compare con l’etichetta «non più in Serie A»');
T.ui.view = 'dashboard'; h = T.vDashboard(); ok(/Non è più nel listone di Serie A: puoi svincolarlo dalla Rosa/.test(h) && !/undefined|NaN/.test(h), 'la Dashboard lo segnala tra quelli da tenere d’occhio');
tm().roster = tm().roster.filter(e => !String(e.pid).startsWith('uscito')); T.EXC.clear();

// ---------- 2. Statistiche rimaste alla stagione scorsa ----------
const pr0 = T.playedRounds(); ok(pr0 >= 1 && pr0 <= 16, `con statistiche aggiornate le giornate giocate sono ${pr0} (al più 16 alla giornata 17)`);
ok(!/stagione scorsa/.test(T.dataNotes()), 'nessun avviso sulla stagione scorsa con dati aggiornati');
const big = players.find(p => p.st && p.st.pv), pv0 = big.st.pv; big.st.pv = 38; T.EXC.clear();
ok(T.playedRounds() === 38, 'con 38 presenze alla giornata 17 le statistiche si rapportano alle 38 giornate della stagione scorsa');
ok(/stagione scorsa \(fino a 38 presenze, ma siamo alla giornata 17\)/.test(T.dataNotes()), 'e un avviso lo dice chiaramente');
big.st.pv = pv0; T.EXC.clear();

// ---------- 3. Marcatori con lo stesso cognome ----------
const inter = players.filter(p => p.t === 'Inter'), lau = inter.find(p => /^Martinez L\./.test(p.n)), jo = inter.find(p => /^Martinez Jo/.test(p.n));
if (lau && jo) {
  T.D.marcatori = { list: [{ n: 'Lautaro Martínez', t: 'Inter', g: 12, a: 3, r: 2 }], storia: [{ md: 15, s: { 'Lautaro Martínez|Inter': [11, 3] } }, { md: 16, s: { 'Lautaro Martínez|Inter': [12, 3] } }] }; T.resetMarc();
  const a = T.liveSc(lau), b = T.liveSc(jo);
  ok(a && a.g === 12 && a.dg === 1, 'i gol di Lautaro Martínez vanno a «' + lau.n + '» (12 gol, 1 nell’ultima giornata)');
  ok(b === null, 'e non al compagno con lo stesso cognome «' + jo.n + '»');
} else ok(false, 'nel listone di prova mancano i due Martinez dell’Inter');
{ const sl = T.D.listone; T.D.listone = { players: players.concat([{ id: 'r1', n: 'Rossi', t: 'Inter', r: 'C', qa: 5 }, { id: 'r2', n: 'Rossi M.', t: 'Inter', r: 'A', qa: 9 }]), updatedAt: 'con i Rossi', src: {} };
  T.D.marcatori = { list: [{ n: 'Marco Rossi', t: 'Inter', g: 4, a: 0, r: 0 }], storia: [] }; T.resetMarc();
  const P = T.LP(), r1 = P.find(p => p.id === 'r1'), r2 = P.find(p => p.id === 'r2');
  ok(T.liveSc(r2) && T.liveSc(r2).g === 4 && T.liveSc(r1) === null, 'tra «Rossi» e «Rossi M.» i gol di Marco Rossi vanno solo al secondo');
  T.D.marcatori = { list: [{ n: 'Paolo Rossi', t: 'Inter', g: 2, a: 0, r: 0 }], storia: [] }; T.resetMarc();
  ok(T.liveSc(r2) === null, '«Rossi M.» non prende i gol di Paolo Rossi');
  T.D.listone = sl; T.D.marcatori = null; T.resetMarc(); T.EXC.clear(); }

// ---------- 4. Anticipi e recuperi ----------
{ const g20 = JSON.parse(JSON.stringify(T.rounds().find(x => x.n === 20))), day = 864e5, iso = ms => new Date(ms).toISOString();
  const ks = g20.matches.map(T.kick), min = Math.min(...ks), max = Math.max(...ks);
  ok(g20.matches.every(m => !T.isLate(m, g20)), 'in una giornata normale nessuna partita è un recupero');
  const ant = g20.matches[0], rec = g20.matches[1]; ant.d = iso(min - 12 * day); rec.d = iso(max + 20 * day);
  ok(T.isLate(ant, g20) === false, 'un anticipo giocato dodici giorni prima non è un recupero');
  ok(T.isLate(rec, g20) === true, 'una partita giocata venti giorni dopo sì');
  ok(T.firstMatch(g20) !== ant && T.kick(T.firstMatch(g20)) >= min, 'la giornata comincia con la prima partita del turno vero, non con l’anticipo isolato');
  rec.note = 'Rinviata'; ok(T.isLate(rec, g20) === false, 'una partita rinviata e non ancora giocata non conta come recupero'); }

// ---------- 5. Dati sporchi da un backup o dal server ----------
{ const sporco = { active: 'a"><img src=x onerror=1>', list: [null, 'x', { id: 'a"><img src=x onerror=1>', name: '<script>alert(1)</script>Squadra', league: { name: 'Lega <b>bella</b>', mode: 'strano', budget: '750', size: 'x', por: -2, participants: '12', platform: 'javascript:1', mod: { on: 1, rules: [{ min: '6.5', bonus: '2' }, null, { min: 'a', bonus: 1 }] } },
    roster: [{ pid: 'p1"<', n: '<i>Nome</i>', t: 'Inter`', r: 'Z', price: 'dieci', status: 'boh', conf: { g: 'x', v: 'out' } }, { pid: '' }, null, 7],
    market: [{ type: 'furto', name: '<u>x</u>', price: 'a', at: 'b' }, null], lineups: [{ g: '17', ids: ['a"b', 3] }, { g: 'x' }] }] };
  const F = T.fixTeams(sporco), t = F.list[0], js = JSON.stringify(F);
  ok(F.list.length === 1 && !/[<>`]/.test(js) && !/\\"/.test(js), 'virgolette, apici inversi e segni < > spariscono da ogni testo delle squadre');
  ok(t.id === 'aimgsrcxonerror1' && t.league.mode === 'classic' && t.league.budget === 750 && t.league.size === 25 && t.league.por === 3 && t.league.participants === 12 && t.league.platform === '', 'identificativo ripulito e impostazioni di lega riportate a valori validi');
  ok(t.league.mod.on === true && t.league.mod.rules.length === 1 && t.league.mod.rules[0].min === 6.5 && t.league.mod.rules[0].bonus === 2, 'delle fasce del modificatore restano solo quelle con numeri veri');
  ok(t.roster.length === 1 && t.roster[0].pid === 'p1' && t.roster[0].price === 0 && t.roster[0].status === 'auto' && !t.roster[0].conf, 'la rosa tiene solo le voci valide, con prezzo e stato rimessi a posto');
  ok(t.market.length === 1 && t.market[0].type === 'svincolo' && t.market[0].price === 0 && t.lineups.length === 1 && t.lineups[0].g === 17 && t.lineups[0].ids[0] === 'ab', 'mercato e formazioni salvate ripuliti allo stesso modo');
  ok(T.fixTeams(null).list.length === 0 && T.fixTeams({ list: 'x' }).list.length === 0, 'un dato del tutto sbagliato dà un elenco vuoto, senza errori');
  ok(T.deepClean({ 'a<b': ['x"y', { z: '`k`' }], n: 5 }).ab[0] === 'xy' && T.safeId(12) === 12 && T.safeId('a b/c') === 'abc', 'pulizia di chiavi, elenchi annidati e identificativi'); }

// ---------- 6. Importazione di un backup ----------
{ const teams0 = JSON.stringify(T.D.teams), lis0 = T.D.listone; T.D.listone = Object.assign({}, lis0, { shared: true });
  const bk = { app: 'TACTIQ', profile: { nick: '<b>Mario</b>' + 'x'.repeat(60), theme: 'rosa', g: { best: { piu: '7', ana: 'tanti', serp: 44 }, giri: 'x' } }, teams: JSON.parse(teams0), listone: { players: [{ id: 'falso', n: 'Falso', t: 'Inter', r: 'A', qa: 999 }] } };
  await T.doImport(JSON.stringify(bk));
  ok(T.D.profile.nick.length === 30 && !/[<>]/.test(T.D.profile.nick) && T.D.profile.theme === 'dark', 'il nome del profilo importato è ripulito e accorciato, il tema riportato a uno valido');
  ok(T.D.profile.g.best.piu === 7 && !('ana' in T.D.profile.g.best) && T.D.profile.g.best.serp === 44 && T.D.profile.g.giri === 0, 'i record importati sono solo numeri');
  ok(T.D.listone.shared === true && T.LP().length === players.length, 'il listone condiviso da TACTIQ non viene sostituito da quello del backup');
  const prima = JSON.stringify(T.D.teams); await T.doImport('{"app":"Altro"}'); await T.doImport('non è json'); ok(JSON.stringify(T.D.teams) === prima, 'un file che non è un backup di TACTIQ non cambia nulla');
  T.D.listone = lis0; T.D.teams = JSON.parse(teams0); T.D.profile = { nick: 'Prova', theme: 'dark' }; T.EXC.clear(); }

// ---------- 7. La Dashboard torna alla giornata corrente ----------
{ T.setMode('db', false); T.ui.giornata = 5; T.ui.view = 'rosa'; ctx.location.hash = '#dashboard'; T.route();
  ok(T.ui.view === 'dashboard' && T.ui.giornata == null, 'tornando alla Dashboard la giornata scelta altrove viene azzerata');
  T.ui.giornata = 5; ctx.location.hash = '#tattica'; T.route(); ok(T.ui.giornata === 5, 'passando da una sezione all’altra la giornata scelta resta');
  T.ui.giornata = null; T.setMode('loading', false); }

console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati');
process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERRORE imprevisto: ' + (e && e.stack || e)); process.exit(1); });
