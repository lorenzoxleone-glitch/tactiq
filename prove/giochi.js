// Prova della sezione «Gioca»: i 20 giochi, la sfida e la sua classifica e il calciatore del giorno, i rigori, i record.
// Uso: node giochi.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], CALF = process.argv[4], MODE_ = process.argv[5] || 'classic';
const { html } = require('./sorgente')(ROOT);
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
if (!src.includes(tail)) throw new Error('coda dello script non trovata');
src = src.replace(tail, 'globalThis.__T={grpClean,sfx,fxOn,fxSet,FX,bgShare,bgHold,bgSec,vAltro,vGPiu,VIEWS,GAMES,STORIA,GS,dailyPlayer,vfBuild,gday,gpool,allTeams,rigToday,pronKey,pronScore,gStreak,vGioca,vGGiorno,vGVf,vGPron,vGPiu,vGCosta,vGIntruso,vGSquadra,vGRigori,vGOrdine,vGTop5,vGContro,vGFinita,vGStoria,vGSchieri,vGPunizione,vGMemory,vGLettere,vGIncroci,vGManca,vGSerpentina,bgNew,bgSolve,bgThemes,boardHtml,boardClean,setSB:x=>{SB=x;},spNew,spStep,spSpawn,spSpeed,spGap,SPS,SPZ,LP,GMETA,GDAILY,GICO,GFILT,rigBall,rigGlove,rigCols,teamInfo,surname,gStreak,storiaPick,schieriBuild,route,render,checkUpdate,updBar,D,ui,E,CAP,currentLineup,topXI,vChiGioca,vFormazione,vDashboard,vTattica,vAnalisi,vCalendario,vAdmin,vGuida,vRosa,vCalciatore,dataNotes,confCount,romeOffset,romeParts,openResult,LP,playedRounds,selectedRound,currentRound,rounds,roster,team,EXC,setMode:(m,o)=>{MODE=m;IS_OWNER=o;}};\n})();');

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

// ---------- Sezione «Gioca», seconda versione ----------
(async () => {
const bad = h => (String(h).match(/undefined|NaN|\[object/g) || []).length;
const noWord = h => !/Giusto|Sbagliato/.test(h);
const day0 = new Date('2026-12-30T10:00:00+01:00').getTime(), DAY = 864e5;
setNow(day0); T.EXC.clear();
const act = (a, d) => click('gm', Object.assign({ a }, d));
const wait = ms => new Promise(r => setTimeout(r, ms));
const byName = (n, t) => players.find(p => p.n === n && (!t || p.t === t));
const V = Object.keys(T.VIEWS).filter(k => k === 'gioca' || k.indexOf('g-') === 0);
// risultati finti per le giornate già passate, così i giochi sul campionato hanno materiale
let seed = 7; const rr = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
T.D.cal.giornate.forEach(g => g.matches.forEach(m => { if (new Date(m.d).getTime() < day0 - DAY && m.hs == null) { m.hs = Math.floor(rr() * 4); m.as = Math.floor(rr() * 3); } }));
const giocate = T.D.cal.giornate.reduce((s, g) => s + g.matches.filter(m => m.hs != null).length, 0);
console.log(`     schermate di gioco: ${V.length}; partite con risultato nella prova: ${giocate}; giornata corrente: ${T.currentRound().n}`);
ok(V.length === 21 && !V.includes('g-numero') && !V.includes('g-anagramma') && V.includes('g-punizione'), 'la sezione ha 20 giochi più la pagina iniziale: tolti Anagramma e Il numero giusto, Punizione è rimasta');

// 1. Calciatore del giorno (invariato)
const sec = T.dailyPlayer('2026-12-30'), altri = T.gpool().filter(p => p.id !== sec.id).slice(0, 6);
let h = T.vGGiorno(); const li = x => (x.match(/<li>/g) || []).length;
ok(li(h) === 1 && !h.includes(sec.n) && !bad(h), 'calciatore del giorno: si parte con un solo indizio');
for (let i = 0; i < 6; i++) await act('guess', { id: String(altri[i].id) });
h = T.vGGiorno(); ok(T.GS().day.over && !T.GS().day.won && h.includes(sec.n) && (h.match(/gbtn no/g) || []).length === 6 && noWord(h), 'sei errori: tentativi incorniciati di rosso, senza scritte, e compare la risposta');
setNow(day0 + DAY); T.vGGiorno(); await act('guess', { id: String(T.dailyPlayer(T.gday(day0 + DAY)).id) });
h = T.vGGiorno(); ok(T.GS().day.won && T.gStreak() === 1 && /gbtn ok/.test(h), 'giorno dopo, indovinato: riquadro verde e serie 1');
setNow(day0);

// 2. Sfida del giorno: più difficile
const stat = { tot: 0, veri: 0, tipi: {}, errori: [] };
const tipo = q => /ha una quotazione più alta di/.test(q) ? 'quotazione' : /ha segnato almeno/.test(q) ? 'gol' : /ha segnato più gol di .*\(|ha fatto più assist|ha preso più ammonizioni|ha giocato più partite/.test(q) ? 'confronto' : /fantamedia superiore/.test(q) ? 'fantamedia' : /ha (segnato|subito) più gol de/.test(q) ? 'gol squadre' : /ha più punti/.test(q) ? 'punti' : /^Giornata \d+:/.test(q) ? 'risultato' : /è il calciatore più quotato/.test(q) ? 'più quotato' : /^Alla giornata/.test(q) ? 'calendario' : T.STORIA.some(e => q.indexOf(e[0] + ': ') === 0) ? 'storia' : '???';
for (let d = 0; d < 60; d++) { const day = T.gday(day0 + d * DAY), Q = T.vfBuild(day); if (Q.length !== 10 || new Set(Q.map(q => q.q)).size !== 10) stat.errori.push('giorno ' + day + ': ' + Q.length + ' domande');
  for (const q of Q) { stat.tot++; if (q.ok) stat.veri++; const k = tipo(q.q); stat.tipi[k] = (stat.tipi[k] || 0) + 1; let m;
    if (/gioca nel |è tra i (portieri|difensori|centrocampisti|attaccanti)/.test(q.q)) stat.errori.push('domanda facile: ' + q.q);
    if (k === 'quotazione') { m = q.q.match(/^(.+) \((.+)\) ha una quotazione più alta di (.+) \((.+)\)$/); const a = byName(m[1], m[2]), b = byName(m[3], m[4]); if (!a || !b || q.ok !== (a.qa > b.qa) || Math.abs(a.qa - b.qa) > 3 || a.qa === b.qa || a.r !== b.r) stat.errori.push(q.q); }
    if (k === 'gol') { m = q.q.match(/^(.+) \((.+)\) ha segnato almeno (\d+) gol/); const a = byName(m[1], m[2]); if (!a || q.ok !== (a.st.gf >= +m[3]) || Math.abs(a.st.gf - m[3]) > 2) stat.errori.push(q.q); }
    if (k === 'storia') { const e = T.STORIA.find(e => q.q.indexOf(e[0] + ': ') === 0), x = q.q.slice(e[0].length + 2); if (q.ok !== (x === e[1]) || !e.slice(1).includes(x)) stat.errori.push(q.q); }
    if (k === 'risultato') { m = q.q.match(/^Giornata (\d+): (.+)‑(.+?) (è finita in pareggio|è stata vinta|ha avuto)/); const g = T.D.cal.giornate.find(g => g.n === +m[1]), mm = g && g.matches.find(x => x.h === m[2] && x.a === m[3]); if (!mm || q.ok !== (m[4] === 'è finita in pareggio' ? mm.hs === mm.as : m[4] === 'è stata vinta' ? mm.hs > mm.as : mm.hs + mm.as >= 3)) stat.errori.push(q.q); }
    if (k === 'calendario' && /gioca in casa/.test(q.q)) { m = q.q.match(/^Alla giornata (\d+) (?:l’|la |lo |il )(.+) gioca in casa$/); const g = m && T.D.cal.giornate.find(g => g.n === +m[1]); if (!g || q.ok !== g.matches.some(x => x.h === m[2])) stat.errori.push(q.q); }
    if (k === '???' || bad(q.q + q.why)) stat.errori.push('non riconosciuta: ' + q.q); } }
console.log('     tipi di domanda in 60 giorni:', JSON.stringify(stat.tipi), '| vere', Math.round(stat.veri / stat.tot * 100) + '%'); if (stat.errori.length) console.log(stat.errori.slice(0, 8));
ok(stat.errori.length === 0, '600 affermazioni in 60 giorni: nessuna regalata (squadra o ruolo), tutte corrette rispetto ai dati');
ok(Object.keys(stat.tipi).length >= 9 && stat.veri / stat.tot > .4 && stat.veri / stat.tot < .6, `${Object.keys(stat.tipi).length} tipi diversi di domanda, vere e false in equilibrio`);
ok(JSON.stringify(T.vfBuild('2026-12-30')) === JSON.stringify(T.vfBuild('2026-12-30')) && JSON.stringify(T.vfBuild('2026-12-30')) !== JSON.stringify(T.vfBuild('2026-12-31')), 'uguale per tutti nello stesso giorno, diversa il giorno dopo');
console.log('     esempio di oggi:'); T.vfBuild('2026-12-30').forEach(q => console.log('       ' + (q.ok ? 'V' : 'F') + '  ' + q.q));
T.ui.gm = null; T.GS().vf = null; T.vGVf();
for (let i = 0; i < 10; i++) { const q = T.ui.gm.items[i]; await act('vf', { v: i === 4 ? (q.ok ? '0' : '1') : (q.ok ? '1' : '0') }); const hh = T.vGVf(); if (!noWord(hh) || !/gbtn ok/.test(hh) || (i === 4) !== /gbtn no/.test(hh) || bad(hh)) fail++; await act('next'); }
ok(T.GS().vf.score === 9 && /9\/10/.test(T.vGVf()), 'risposte con riquadro verde o rosso, senza scritte; risultato 9 su 10 salvato');

// 3. Pronostici
T.ui.gm = null; T.GS().pron = {}; const c = T.currentRound(), ms = c.matches.slice().sort((a, b) => new Date(a.d) - new Date(b.d));
h = T.vGPron(); const keys = [...h.matchAll(/data-m="([^"]+)" data-s="1"/g)].map(x => x[1]);
await act('pron', { g: String(c.n), m: keys[0], s: '1' }); await act('pron', { g: String(c.n), m: keys[1], s: 'X' });
setNow(new Date(ms[ms.length - 1].d).getTime() - 600e3);
const km = k => c.matches.find(m => T.pronKey(m) === k); km(keys[0]).hs = 2; km(keys[0]).as = 0; km(keys[1]).hs = 1; km(keys[1]).as = 0;
h = T.vGPron(); ok(T.pronScore(c).ok === 1 && /chip ok/.test(h) && /chip no/.test(h) && !/preso|sbagliato/.test(strip(h).split('Come sono andati')[0]) && !bad(h), 'pronostici: quello preso ha il riquadro verde, quello sbagliato rosso');
[keys[0], keys[1]].forEach(k => { delete km(k).hs; delete km(k).as; }); setNow(day0);

// 4. Chi ne ha di più / Quanto costa
T.ui.gm = null; T.ui.view = 'g-piu'; T.vGPiu();
for (let i = 0; i < 20; i++) { await act('piu', { v: T.ui.gm.q.win }); const hh = T.vGPiu(); if (bad(hh) || !noWord(hh) || !/gbtn col ok/.test(hh)) fail++; await act('next'); }
await act('piu', { v: T.ui.gm.q.win === 'a' ? 'b' : 'a' }); h = T.vGPiu(); ok(T.ui.gm.done && T.GS().best.piu === 20 && /gbtn col no/.test(h) && noWord(h), 'Chi ne ha di più: 20 di fila, poi l’errore incorniciato di rosso chiude la partita');
T.ui.gm = null; T.ui.view = 'g-costa'; T.vGCosta(); for (let i = 0; i < 10; i++) { const p = T.ui.gm.items[i]; els['#gcs'] = { value: String(p.qa) }; await act('costa'); if (bad(T.vGCosta())) fail++; await act('next'); }
ok(T.ui.gm.done && T.ui.gm.score === 100, 'Quanto costa: dieci esatte, 100 su 100');

// 5. L'intruso con l'argomento
const prova = { 'la squadra in cui giocano': (g, o) => g.every(p => p.t === g[0].t) && o.t !== g[0].t, 'il ruolo': (g, o) => g.every(p => p.r === g[0].r) && o.r !== g[0].r,
  'i gol segnati in questo campionato': (g, o) => g.every(p => p.st.gf >= 3) && !o.st.gf, 'gli assist in questo campionato': (g, o) => g.every(p => p.st.ass >= 3) && !o.st.ass,
  'le ammonizioni prese': (g, o) => g.every(p => p.st.amm >= 3) && !o.st.amm, 'la quotazione': (g, o) => Math.min(...g.map(p => p.qa)) > o.qa + 3 };
const visti = new Set(); let errI = 0;
for (let n = 0; n < 30; n++) { T.ui.gm = null; T.vGIntruso(); for (const q of T.ui.gm.items) { visti.add(q.topic); const o = q.opts.find(p => String(p.id) === q.odd), g = q.opts.filter(p => p !== o); if (q.opts.length !== 4 || new Set(q.opts.map(p => p.id)).size !== 4 || !prova[q.topic] || !prova[q.topic](g, o)) errI++; } if (T.ui.gm.items.length !== 10) errI++; }
ok(errI === 0 && visti.size === 6, `L’intruso: 300 gruppi, ognuno con il suo argomento (${[...visti].length} argomenti) e un solo intruso vero`);
T.ui.gm = null; T.ui.view = 'g-intruso'; h = T.vGIntruso(); ok(/Argomento: <strong[^>]*>/.test(h) && h.includes(T.ui.gm.items[0].topic), 'l’argomento è scritto sopra i quattro nomi');
for (let i = 0; i < 10; i++) { const q = T.ui.gm.items[i]; await act('mc', { v: i === 9 ? String(q.opts.find(p => String(p.id) !== q.odd).id) : q.odd }); const hh = T.vGIntruso(); if (bad(hh) || !noWord(hh) || !/class="note"/.test(hh)) fail++; await act('next'); }
ok(T.ui.gm.done && T.ui.gm.score === 9 && T.GS().best.intruso === 9, 'nove su dieci: riquadri colorati e spiegazione, senza «giusto/sbagliato»');

// 6. Di che squadra è?
T.ui.gm = null; T.ui.view = 'g-squadra'; T.vGSquadra(); const Q = T.ui.gm.items;
for (let i = 0; i < 15; i++) { const q = Q[i]; await act('mc', { v: i < 12 ? q.p.t : q.opts.find(x => x !== q.p.t) }); const hh = T.vGSquadra(); if (bad(hh) || !noWord(hh) || /class="note"/.test(hh) || !/gbtn  ok/.test(hh)) fail++; await act('next'); }
ok(Q.length === 15 && T.ui.gm.done && T.ui.gm.score === 12, 'Di che squadra è: 15 round, solo riquadri verdi e rossi');

// 7. Rigori: una squadra al giorno
const TT = T.allTeams(); ok(TT.length === 20, 'le squadre sono 20');
const idx = d => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY);
let start = day0; while (idx(T.gday(start)) % 20 !== 0) start += DAY;
const giri = [0, 1, 2].map(k => Array.from({ length: 20 }, (_, i) => T.rigToday(T.gday(start + (k * 20 + i) * DAY)).team));
ok(giri.every(g => new Set(g).size === 20), 'in ogni giro di 20 giorni escono tutte le 20 squadre, una al giorno');
ok(giri[0].join() !== giri[1].join() && giri[1].join() !== giri[2].join() && giri[0][19] !== giri[1][0] && giri[1][19] !== giri[2][0], 'finito il giro l’ordine cambia, e la stessa squadra non capita due giorni di fila');
ok(T.rigToday('2026-12-30').team === T.rigToday('2026-12-30').team && T.rigToday('2026-12-30').team !== T.rigToday('2026-12-31').team, 'la squadra di oggi è uguale per tutti e domani cambia');
setNow(start + 10 * 3600e3); T.GS().rig = null; T.GS().giri = 0; T.GS().best.rigori = 0; T.ui.view = 'g-rigori';
let an = 0, vinte = 0, nomi = 0, tiri = 0, colori = 0;
for (let n = 0; n < 200; n++) { T.ui.gm = null; T.vGRigori(); const M = T.ui.gm, sq = players.filter(p => p.t === M.opp); let guard = 0;
  if (M.opp !== giri[0][0] || !sq.some(p => p.r === 'P' && p.n.indexOf(M.sq.keeper) === 0) || !M.sq.sh.every(s => sq.some(p => p.r !== 'P' && p.n.indexOf(s) === 0))) an++;
  while (!M.over && guard++ < 200) { const pre = T.vGRigori(); if (M.turn === 'save' && !pre.includes('Sul dischetto ' + M.sq.sh[M.cpu.length % M.sq.sh.length])) an++; if (M.turn === 'shoot' && !pre.includes('In porta ' + M.sq.keeper)) an++;
    { const oc = T.rigCols(M), bMe = T.rigBall('#FFFFFF', 'var(--accent)'), bOp = T.rigBall(oc[0], oc[1]), gMe = T.rigGlove('var(--accent)', '#FFFFFF'), gOp = T.rigGlove(oc[0], oc[1]), cnt = (x, y) => x.split(y).length - 1, mio = M.turn === 'shoot';
      if (/⚽|🧤/.test(pre) || cnt(pre, mio ? bMe : bOp) !== 1 || cnt(pre, mio ? gOp : gMe) !== 1 || cnt(pre, mio ? bOp : bMe) || cnt(pre, mio ? gMe : gOp) || !pre.includes(mio ? 'Tiri tu' : 'Tira ')) colori++;
      await act('rig', { z: String(Math.floor(Math.random() * 6)) }); const dopo = T.vGRigori(), L1 = M.last, m1 = L1.turn === 'shoot';
      if (cnt(dopo, m1 ? bMe : bOp) !== 2 || cnt(dopo, m1 ? gOp : gMe) !== 2 || cnt(dopo, m1 ? bOp : bMe) || cnt(dopo, m1 ? gMe : gOp) || (L1.res === 'out') !== /<div class="goal-top">.*<svg/.test(dopo)) colori++; }

    const L = M.last, hh = T.vGRigori(); tiri++; if (!L || bad(hh)) an++;
    if (L.turn === 'save') { if (!M.sq.sh.includes(L.who) || !(hh.includes('Gol di ' + L.who) || hh.includes('Hai parato il rigore di ' + L.who) || hh.includes(L.who + ' calcia fuori'))) an++; else nomi++; }
    else if (L.res === 'save' && !hh.includes('Parata di ' + M.sq.keeper)) an++;
    if (!/class="goal (ok|no)"/.test(hh)) an++; await act('next'); }
  const a = M.me.filter(Boolean).length, b = M.cpu.filter(Boolean).length; if (!M.over || a === b || M.won !== (a > b)) an++; if (M.won) vinte++; }
ok(an === 0, `200 serie di rigori: nessuna anomalia, vinte ${Math.round(vinte / 2)}%, ${nomi} tiri avversari con il nome del calciatore, parate con il nome del portiere`);
ok(colori === 0 && tiri > 1500, `rigori: su ${tiri} tiri pallone di chi tira e guanti di chi para hanno sempre i colori giusti (tu verde, avversario con i colori della squadra), niente più faccine`);
ok(T.GS().rig.won.length === 1 && T.GS().rig.won[0] === giri[0][0], 'battere più volte la squadra di oggi conta una volta sola nel giro');
const vinci = async () => { T.ui.gm = null; T.vGRigori(); const M = T.ui.gm; M.me = [true, true, true]; M.cpu = [false, false, false]; M.last = { turn: 'save', z: 0, kz: 0, res: 'save', who: M.sq.sh[0] }; await act('next'); return M; };
let Mx; for (let i = 1; i < 20; i++) { setNow(start + i * DAY + 10 * 3600e3); Mx = await vinci(); if (Mx.opp !== giri[0][i] || !Mx.won) fail++; }
h = T.vGRigori(); ok(T.GS().rig.won.length === 20 && Mx.giro && T.GS().giri === 1 && /tutte le squadre del giro/.test(h) && (h.match(/class="w /g) || []).length === 20 && !bad(h), 'venti giorni, venti vittorie: il giro è completo e la schermata lo dice');
setNow(start + 20 * DAY + 10 * 3600e3); T.ui.gm = null; h = T.vGRigori(); ok(T.ui.gm.opp === giri[1][0] && T.GS().rig.won.length === 0 && /Battute in questo giro: <strong[^>]*>0<\/strong> su 20/.test(h), 'il giorno dopo parte un giro nuovo, da zero, con un altro ordine');
ok(/Oggi contro (il |la |l’|lo )/.test(strip(T.vGioca())), 'la pagina Gioca dice contro chi si tira oggi');
setNow(day0);

let I;

// 9. Metti in ordine
T.ui.gm = null; T.ui.view = 'g-ordine'; h = T.vGOrdine(); I = T.ui.gm.items;
ok(I.length === 8 && I.every(q => q.ps.length === 4 && q.rank.length === 4 && new Set(q.val).size === 4) && !bad(h), 'Metti in ordine: otto round da quattro calciatori con valori tutti diversi');
await act('ord', { id: I[0].rank[3] }); await act('ord-undo'); ok(T.ui.gm.sel.length === 0, '«Annulla l’ultimo» toglie la scelta');
for (let i = 0; i < 8; i++) { const q = I[i], ord = i === 2 ? q.rank.slice().reverse() : q.rank; for (const id of ord) await act('ord', { id }); const hh = T.vGOrdine(); if (bad(hh) || (i === 2 ? !/gbtn col no/.test(hh) : (hh.match(/gbtn col ok/g) || []).length !== 4)) fail++; await act('next'); }
ok(T.ui.gm.done && T.ui.gm.score === 7, 'sette ordini giusti su otto: verdi quelli al posto giusto, rossi gli altri');

// 10. I primi cinque
let liste = new Set(), errT = 0;
for (let n = 0; n < 60; n++) { T.ui.gm = null; T.vGTop5(); const q = T.ui.gm.q; liste.add(q.lab.replace(/(del|della|dell’|dello) ?.+$/, 'di una squadra')); if (q.list.length !== 5 || new Set(q.list.map(x => x.id)).size !== 5) errT++;
  if (/più quotati$/.test(q.lab)) { const r = Object.keys({ P: 1, D: 1, C: 1, A: 1 }).find(r => q.lab.toLowerCase().includes({ P: 'portieri', D: 'difensori', C: 'centrocampisti', A: 'attaccanti' }[r])); const s = players.filter(p => p.r === r && !p.gone).sort((a, b) => b.qa - a.qa).slice(0, 5).map(p => p.id).sort().join(); if (s !== q.list.map(x => x.id).sort().join()) errT++; } }
ok(errT === 0 && liste.size >= 5, `I primi cinque: ${liste.size} tipi di classifica, e le cinque risposte sono davvero le prime cinque`);
T.ui.gm = null; T.ui.view = 'g-top5'; T.vGTop5(); let M5 = T.ui.gm; const fuori = players.find(p => !p.gone && !M5.q.list.some(x => x.id === p.id));
await act('top5', { id: String(fuori.id) }); ok(M5.lives === 2 && T.vGTop5().includes('Non in classifica'), 'un nome sbagliato costa un errore');
for (const x of M5.q.list) await act('top5', { id: String(x.id) }); h = T.vGTop5(); ok(M5.done && M5.score === 5 && T.GS().best.top5 === 5 && (h.match(/gbtn ok/g) || []).length === 5 && !bad(h), 'trovati tutti e cinque: partita vinta');
T.ui.gm = null; T.vGTop5(); M5 = T.ui.gm; for (const p of players.filter(p => !p.gone && !M5.q.list.some(x => x.id === p.id)).slice(0, 3)) await act('top5', { id: String(p.id) });
h = T.vGTop5(); ok(M5.done && M5.score === 0 && M5.q.list.every(x => h.includes(x.n)) && (h.match(/<div class="gbtn no"/g) || []).length === 5 && (h.match(/<span class="gbtn no"/g) || []).length === 3, 'tre errori: partita finita, la classifica viene svelata e i tre nomi sbagliati restano in rosso');


// 12. Contro chi gioca? / Com'è finita?
T.ui.gm = null; T.ui.view = 'g-contro'; h = T.vGContro(); I = T.ui.gm.items;
ok(I.length === 12 && I.every(q => { const g = T.D.cal.giornate.find(g => g.n === q.g), m = g.matches.find(m => (q.home ? m.h : m.a) === q.tm); return m && (q.home ? m.a : m.h) === q.opp && new Set(q.opts).size === 4 && q.opts.includes(q.opp); }) && !bad(h), 'Contro chi gioca: dodici domande che corrispondono al calendario');
for (let i = 0; i < 12; i++) { await act('mc', { v: I[i].opp }); if (bad(T.vGContro()) || !noWord(T.vGContro())) fail++; await act('next'); } ok(T.ui.gm.done && T.ui.gm.score === 12, 'dodici su dodici');
T.ui.gm = null; T.ui.view = 'g-finita'; h = T.vGFinita(); I = T.ui.gm.items;
ok(I.length === 10 && I.every(q => q.score === q.m.hs + '-' + q.m.as && new Set(q.opts).size === 4 && q.opts.includes(q.score)) && !bad(h), 'Com’è finita: dieci partite giocate, quattro risultati diversi, quello vero c’è');
for (let i = 0; i < 10; i++) { await act('mc', { v: i < 6 ? I[i].score : I[i].opts.find(o => o !== I[i].score) }); if (bad(T.vGFinita())) fail++; await act('next'); } ok(T.ui.gm.done && T.ui.gm.score === 6, 'sei su dieci');

// 13. Quiz storico
ok(T.STORIA.length >= 70 && T.STORIA.every(e => e.length === 5 && new Set(e.slice(1)).size === 4 && e.every(x => x && x.trim() === x)) && new Set(T.STORIA.map(e => e[0])).size === T.STORIA.length, `Quiz storico: ${T.STORIA.length} domande, ognuna con quattro risposte diverse`);
T.ui.gm = null; T.ui.view = 'g-storia'; h = T.vGStoria(); I = T.ui.gm.items;
ok(I.length === 10 && new Set(I.map(q => q.l)).size === 10 && I.every(q => q.opts.length === 4 && q.opts.includes(q.ok)) && !bad(h), 'dieci domande diverse a partita');
await act('mc', { v: I[0].ok }); await wait(1150); ok(T.ui.gm.i === 1 && T.ui.gm.ans == null, 'dopo la risposta giusta passa da solo alla domanda successiva');
await act('mc', { v: I[1].opts.find(o => o !== I[1].ok) }); h = T.vGStoria(); ok(/gbtn  ok/.test(h) && /gbtn  no/.test(h) && noWord(h), 'risposta sbagliata: rossa la tua, verde quella giusta'); await act('next');
for (let i = 2; i < 10; i++) { await act('mc', { v: I[i].ok }); await act('next'); } ok(T.ui.gm.done && T.ui.gm.score === 9, 'nove su dieci');

// 14. Chi schieri?
T.ui.gm = null; T.ui.view = 'g-schieri'; T.EXC.clear(); h = T.vGSchieri(); I = T.ui.gm.items;
ok(I.length === 10 && I.every(q => q.a.p.r === q.b.p.r && q.win === String((q.a.e.vote > q.b.e.vote ? q.a : q.b).p.id) && q.a.e.vote !== q.b.e.vote) && !/voto atteso \d/.test(h) && !bad(h), 'Chi schieri: dieci coppie dello stesso ruolo, il voto resta coperto');
await act('mc', { v: I[0].win }); h = T.vGSchieri(); ok(/voto atteso \d/.test(h) && /gbtn col ok/.test(h) && !bad(h), 'dopo la scelta compaiono i due voti attesi'); await act('next');
for (let i = 1; i < 10; i++) { await act('mc', { v: I[i].win }); await act('next'); } ok(T.ui.gm.done && T.ui.gm.score === 10, 'dieci su dieci');

// 15. Punizione
T.ui.gm = null; T.ui.view = 'g-punizione'; h = T.vGPunizione(); let P = T.ui.gm; const z0 = P.zw;
ok(/pkbar/.test(h) && /class="run"/.test(h) && !bad(h), 'Punizione: la barra con il cursore in movimento');
const tira = async dentro => { const pos = dentro ? P.za + P.zw / 2 : (P.za > .5 ? P.za - .2 : P.za + P.zw + .2); setNow(P.t0 + Math.round(pos / 2 * P.per)); await act('pun'); const r = P.res; const hh = T.vGPunizione(); if (bad(hh) || !/pkbar (ok|no)/.test(hh)) fail++; await act('next'); return r; };
let r1 = await tira(true); ok(r1.ok && P.score === 1 && P.lives === 3 && P.zw < z0, 'cursore nella zona verde: gol, e la zona si stringe');
for (let i = 0; i < 4; i++) await tira(true); const per5 = P.per; ok(P.score === 5 && per5 < 1800, 'a ogni gol il cursore accelera');
let r2 = await tira(false); ok(!r2.ok && P.lives === 2 && P.score === 5, 'fuori dalla zona: un tiro in meno'); await tira(false); await tira(false);
ok(P.done && T.GS().best.pun === 5 && /5 gol/.test(T.vGPunizione()), 'finiti i tre tiri la partita si chiude e salva il record'); setNow(day0);

// 16. Memory
T.ui.gm = null; T.ui.view = 'g-memory'; h = T.vGMemory(); let MM = T.ui.gm;
ok(MM.cards.length === 12 && [0, 1, 2, 3, 4, 5].every(k => MM.cards.filter(c => c.pair === k).map(c => c.kind).sort().join() === 'p,t') && new Set(MM.cards.map(c => c.p.t)).size === 6 && (h.match(/class="q"/g) || []).length === 12 && !bad(h), 'Memory: dodici carte coperte, sei calciatori di sei squadre diverse');
const j0 = 0, jNo = MM.cards.findIndex(c => c.pair !== MM.cards[0].pair), jSi = MM.cards.findIndex((c, j) => j !== 0 && c.pair === MM.cards[0].pair);
await act('mem', { j: String(j0) }); await act('mem', { j: String(jNo) }); h = T.vGMemory(); ok(MM.lock && MM.moves === 1 && (h.match(/class="no"/g) || []).length === 2, 'due carte che non vanno insieme: riquadro rosso');
await act('mem', { j: String(j0) }); await act('mem', { j: String(jSi) }); ok(!MM.lock && MM.found.length === 1 && MM.moves === 2 && /class="ok"/.test(T.vGMemory()), 'toccando un’altra carta le due si richiudono; la coppia giusta resta verde');
for (let k = 0; k < 6; k++) { if (MM.found.includes(k)) continue; const js = MM.cards.map((c, j) => c.pair === k ? j : -1).filter(j => j >= 0); await act('mem', { j: String(js[0]) }); await act('mem', { j: String(js[1]) }); }
ok(MM.done && MM.moves === 7 && T.GS().best.memory === 7 && /7 mosse/.test(T.vGMemory()), 'tutte le coppie trovate in 7 mosse: record salvato');
T.ui.gm = null; T.vGMemory(); MM = T.ui.gm; for (let n = 0; n < 2; n++) { const a = 0, b = MM.cards.findIndex(c => c.pair !== MM.cards[0].pair); await act('mem', { j: String(a) }); await act('mem', { j: String(b) }); await act('mem', { j: String(a) }); await act('mem', { j: String(a) }); }
await act('mem', { j: String(MM.cards.findIndex((c, j) => j !== 0 && c.pair === MM.cards[0].pair)) });
for (let k = 0; k < 6; k++) { if (MM.found.includes(k)) continue; const js = MM.cards.map((c, j) => c.pair === k ? j : -1).filter(j => j >= 0); await act('mem', { j: String(js[0]) }); await act('mem', { j: String(js[1]) }); }
ok(MM.done && MM.moves > 7 && T.GS().best.memory === 7, 'una partita con più mosse non cancella il record');

// 17. Pagina iniziale, inizio stagione, listone vuoto
T.ui.gm = null; h = T.vGioca(); ok(T.GAMES.every(g => h.includes('href="#' + g[0] + '"') && T.VIEWS[g[0]]) && /Record: 7 mosse/.test(h) && /Record: 5 gol/.test(h) && /Scegli tu un gioco/.test(h) && !bad(h), 'la pagina Gioca elenca tutti i giochi con i record');
ok(JSON.parse(store['tactiq2-profile']).g.best.memory === 7, 'i record sono salvati nel profilo');
const salvaL = T.D.listone, salvaC = T.D.cal;
T.D.listone = { players: players.map(p => Object.assign({}, p, { st: { pv: 0 } })), updatedAt: 'inizio', src: {} }; T.D.cal = JSON.parse(JSON.stringify(CAL)); T.D.cal.giornate.forEach(g => g.matches.forEach(m => { delete m.hs; delete m.as; })); T.EXC.clear();
let rotti = V.filter(v => { T.ui.gm = null; T.ui.view = v; try { return bad(T.VIEWS[v]()); } catch (e) { console.log(v, e.message); return true; } });
ok(rotti.length === 0, 'a inizio stagione (nessuna presenza, nessun risultato) tutte le schermate si aprono' + (rotti.length ? ': ' + rotti : ''));
const inizio = T.vfBuild('2027-08-20'); ok(inizio.length === 10, 'la sfida del giorno trova dieci domande anche a inizio stagione');
T.ui.gm = null; T.vGOrdine(); const nO = T.ui.gm.items.length; T.ui.gm = null; T.vGIntruso(); const nI = T.ui.gm.items.length; T.ui.gm = null; T.vGTop5(); const nT = !!T.ui.gm.q;
ok(nO === 8 && nI === 10 && nT, 'ordine, intruso e primi cinque funzionano con le sole quotazioni');
T.ui.gm = null; ok(/abbastanza partite giocate/.test(T.vGFinita()), '«Com’è finita?» spiega che servono partite giocate');
T.D.listone = { players: [], updatedAt: 'vuoto', src: {} }; T.EXC.clear();
rotti = V.filter(v => { T.ui.gm = null; T.ui.view = v; try { return bad(T.VIEWS[v]()); } catch (e) { console.log(v, e.message); return true; } });
ok(rotti.length === 0, 'senza listone nessuna schermata si rompe' + (rotti.length ? ': ' + rotti : ''));
T.D.listone = salvaL; T.D.cal = salvaC; T.EXC.clear();

// 19. Tessere: tutti i giochi insieme, ognuno con disegno e tipo di gioco
T.ui.gm = null; T.ui.view = 'gioca'; T.ui.gf = ''; h = T.vGioca();
const tess = x => x.match(/<a class="gtile[\s\S]*?<\/a>/g) || [];
let ts = tess(h); const ids = V.filter(v => v !== 'gioca');
const conta = (x, y) => x.split(y).length - 1;
ok(ts.length === 20 && ids.every(id => ts.filter(t => t.includes('href="#' + id + '"')).length === 1) && !/<h2|<h3/.test(h) && !/gmini|ghero/.test(h), 'i 20 giochi stanno in un’unica griglia, senza gruppi separati');
ok(ts.slice(0, 4).every(t => /Ogni giorno/.test(t) && / day/.test(t)) && ts.slice(4).every(t => !/Ogni giorno/.test(t)) && T.GDAILY.length === 4, 'i quattro giochi del giorno sono in cima e si riconoscono');
ok(/Record: 7 mosse/.test(h) && /Giro: \d+ su 20/.test(h), 'le tessere mostrano record e avanzamento');
{ const n = {}; for (const f of T.GFILT) { await act('filt', { v: f[0] }); const x = T.vGioca(); n[f[0]] = tess(x).length; if (conta(x.slice(x.indexOf('class="gfilt"'), x.indexOf('class="gtiles"')), 'aria-pressed="true"') !== 1) n.err = 1; }
  ok(!n.err && n[''] === 20 && n.g === 4 && n.q > 0 && n.p > 0 && n.a > 0 && n.q + n.p + n.a === 20, 'i filtri mostrano: tutti 20, ogni giorno ' + n.g + ', quiz ' + n.q + ', parole e nomi ' + n.p + ', abilità ' + n.a);
  await act('filt', { v: 'boh' }); ok(tess(T.vGioca()).length === 20, 'un filtro sconosciuto mostra tutto'); await act('filt', { v: '' }); }

// 20. Lettera per lettera
T.ui.gm = null; T.ui.view = 'g-lettere'; h = T.vGLettere(); const MLt = T.ui.gm;
ok(MLt.items.length === 6 && MLt.items.every(q => /^[A-Z]{5,10}$/.test(q.w)) && new Set(MLt.items.map(q => q.w)).size === 6 && !bad(h) && (h.match(/data-a="let"/g) || []).length === 26, 'Lettera per lettera: sei cognomi diversi e alfabeto completo');
ok(!strip(h).toUpperCase().includes(MLt.items[0].w) && !h.includes(', ' + MLt.items[0].p.t), 'il cognome e la squadra non si vedono prima di giocare');
for (const ch of new Set(MLt.items[0].w)) await act('let', { l: ch });
ok(MLt.ans === 'ok' && MLt.score === 1 && /aslots ok/.test(T.vGLettere()), 'trovate tutte le lettere: punto e riquadro verde');
await wait(1500); ok(MLt.i === 1 && !MLt.ans && MLt.tried.length === 0 && MLt.err === 0, 'e passa da solo al cognome successivo, con errori azzerati');
{ const w = MLt.items[1].w, sb = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(c => !w.includes(c));
  await act('let', { l: sb[0] }); await act('let', { l: sb[0] }); await act('let', { l: sb[1] }); ok(MLt.err === 2 && !T.vGLettere().includes(', ' + MLt.items[1].p.t), 'una lettera già provata non conta due volte; dopo due errori niente squadra');
  await act('let', { l: sb[2] }); ok(T.vGLettere().includes(', ' + MLt.items[1].p.t), 'dopo tre errori compare la squadra');
  await act('let', { l: w[0] }); for (let i = 3; i < 6; i++) await act('let', { l: sb[i] }); const x = T.vGLettere();
  ok(MLt.ans === 'no' && MLt.score === 1 && /aslots no/.test(x) && x.includes('Era ' + MLt.items[1].p.n) && !/data-a="let"/.test(x), 'al sesto errore il cognome viene svelato, riquadro rosso');
  await act('let', { l: sb[6] }); ok(MLt.err === 6, 'a parola chiusa i tasti non fanno più nulla'); await act('next'); }
for (let i = 2; i < 6; i++) { for (const ch of new Set(MLt.items[i].w)) await act('let', { l: ch }); await wait(1400); }
ok(MLt.done && MLt.score === 5 && T.GS().best.lettere === 5 && /5\/6/.test(T.vGLettere()) && /Record: 5 su 6/.test(T.vGioca()), 'fine partita: 5 su 6 e record salvato');

// 21. Incroci
T.ui.gm = null; T.ui.view = 'g-incroci'; setNow(day0); h = T.vGIncroci(); let MB = T.ui.gm;
ok(/data-a="bg-go"/.test(h) && !/class="bgg"/.test(h) && !MB.on && MB.rows && MB.cols, 'Incroci: si parte solo toccando «Via», la griglia non si vede prima');
{ const L = T.LP().filter(p => !p.gone), noti = new Set(T.gpool().map(p => String(p.id))); let male = 0, squadreDueLati = 0, n = 0, temi = new Set(), statistiche = 0;
  for (; n < 300; n++) { const M = T.bgNew(); if (!M.rows) { male++; continue; } const tr = M.rows.filter(c => c.team).length, tc = M.cols.filter(c => c.team).length; if (tr && tc) squadreDueLati++; if (tr + tc < 2) male++;
    [...M.rows, ...M.cols].forEach(c => { temi.add(c.k); if (!c.team && c.fam !== 'r' && c.fam !== 'qa') statistiche++; }); if (new Set([...M.rows, ...M.cols].map(c => c.k)).size !== 6) male++;
    for (let i = 0; i < 9; i++) { const r = M.rows[Math.floor(i / 3)], c = M.cols[i % 3], veri = L.filter(p => r.f(p) && c.f(p)).map(p => String(p.id));
      if (veri.length < 2 || !veri.some(id => noti.has(id)) || veri.length !== M.ok[i].size || !veri.every(id => M.ok[i].has(id)) || !M.ok[i].has(M.sol[i])) male++; }
    if (new Set(M.sol).size !== 9) male++; }
  ok(male === 0 && squadreDueLati === 0, '300 griglie: ogni casella ha almeno due risposte vere (una tra i più noti), ricalcolate a parte; nove calciatori diversi bastano sempre; le squadre stanno su un lato solo');
  ok(temi.size >= 30 && statistiche > 300, 'i temi variano: ' + temi.size + ' diversi tra squadre, ruoli e numeri della stagione');
  ok(T.bgSolve([['a'], ['a', 'b'], ['b', 'c']]).join() === 'a,b,c' && T.bgSolve([['a'], ['a'], ['b']]) === null && T.bgSolve([['a', 'b'], ['a'], ['b', 'c']]).join() === 'b,a,c', 'l’abbinamento calciatori-caselle trova la soluzione quando c’è e dice di no quando non c’è'); }
await act('bg-pick', { id: MB.sol[0] }); ok(MB.grid.every(x => x == null), 'prima del via non si può riempire nulla');
await act('bg-go'); h = T.vGIncroci(); ok(MB.on && MB.cell === 0 && (h.match(/class="bgl"/g) || []).length === 6 && (h.match(/data-a="bg-cell"/g) || []).length === 9 && /id="bq"/.test(h) && />90<\/strong> s/.test(h) && MB.rows.concat(MB.cols).every(c => h.includes(c.lab.replace(/’/g, '’'))) && !bad(h), 'griglia 3×3 con sei temi, casella scelta, campo di ricerca e 90 secondi');
{ const sbagliato = T.LP().find(p => !p.gone && !MB.ok[0].has(String(p.id)) && !MB.rows[0].f(p)); await act('bg-pick', { id: String(sbagliato.id) }); h = T.vGIncroci();
  ok(MB.grid[0] == null && MB.err === 1 && /bgc sel no/.test(h.replace(/\s+/g, ' ')) && h.includes(MB.rows[0].why), 'calciatore sbagliato: casella rossa e il motivo («' + T.surname(sbagliato.n) + ' ' + MB.rows[0].why + '»)');
  await act('bg-pick', { id: MB.sol[0] }); h = T.vGIncroci(); ok(String(MB.grid[0]) === MB.sol[0] && MB.cell === 1 && /class="bgc ok"/.test(h) && MB.msg === '', 'calciatore giusto: casella verde e si passa da soli alla successiva');
  await act('bg-cell', { i: '0' }); ok(MB.cell === 1, 'una casella già riempita non si riapre');
  if (MB.ok[4].has(MB.sol[0])) { await act('bg-cell', { i: '4' }); await act('bg-pick', { id: MB.sol[0] }); ok(MB.grid[4] == null && /già in un’altra casella/.test(MB.msg), 'lo stesso calciatore non vale due volte'); } else { await act('bg-cell', { i: '4' }); await act('bg-pick', { id: MB.sol[0] }); ok(MB.grid[4] == null && MB.err === 2, 'lo stesso calciatore non vale due volte'); }
  for (let i = 1; i < 6; i++) { await act('bg-cell', { i: String(i) }); await act('bg-pick', { id: MB.sol[i] }); } ok(MB.grid.filter(x => x != null).length === 6 && !MB.done, 'sei caselle riempite, partita ancora aperta');
  setNow(day0 + 91000); await wait(400); h = T.vGIncroci(); ok(MB.done && MB.score === 6 && T.GS().best.bg === 6 && /6\/9/.test(h) && (h.match(/class="bgc miss"/g) || []).length === 3 && !/class="bgc miss"><span>–</.test(h) && /Record: 6 su 9/.test(T.vGioca()), 'allo scadere dei 90 secondi la partita si chiude da sola: 6 su 9, e le tre caselle vuote mostrano un calciatore che andava bene');
  await act('bg-pick', { id: MB.sol[7] }); ok(MB.grid[7] == null, 'a tempo scaduto non si aggiunge altro'); }
setNow(day0); await act('again'); MB = T.ui.gm; await act('bg-go'); setNow(day0 + 60000); for (let i = 0; i < 9; i++) { await act('bg-cell', { i: String(i) }); await act('bg-pick', { id: MB.sol[i] }); }
h = T.vGIncroci(); ok(MB.done && MB.score === 130 && T.GS().best.bg === 130 && /Incroci!/.test(h) && /30 secondi d’anticipo/.test(h) && /Record: completa, 30 s d’anticipo/.test(T.vGioca()), 'griglia completa a 60 secondi: vale più di qualunque griglia incompleta e ricorda i 30 secondi d’anticipo');
// 21b. Incroci: il risultato da condividere non svela i nomi
{ const nomi = M => [...new Set(M.grid.filter(x => x != null).concat(M.sol).map(id => T.surname((T.LP().find(p => String(p.id) === String(id)) || {}).n || '')).filter(x => x.length > 2))];
  const soloNomi = (t, M) => { const r = t.split('\n'); return r[r.length - 1] === 'Temi: ' + M.rows.map(c => c.lab).join(', ') + ' × ' + M.cols.map(c => c.lab).join(', ') && !nomi(M).some(n => r.slice(0, -1).join('\n').includes(n)); };
  let tx = T.bgShare(MB), righe = tx.split('\n');
  ok(righe[0] === 'TACTIQ · Incroci' && righe.slice(1, 4).every(r => r === '🟩🟩🟩') && /Griglia completa con 30 secondi d’anticipo/.test(righe[4]) && /^Temi: /.test(righe[5]) && MB.rows.concat(MB.cols).every(c => righe[5].includes(c.lab)), 'Incroci: il testo da condividere ha griglia a quadretti, tempo e temi');
  ok(nomi(MB).length >= 9 && soloNomi(tx, MB), 'e non contiene nessuno dei calciatori scritti o delle soluzioni: l’ultima riga ha solo i temi');
  const Mx = Object.assign({}, MB, { grid: MB.grid.map((x, i) => i % 2 ? null : x), left: 0, err: 2 }); tx = T.bgShare(Mx);
  ok(conta(tx, '🟩') === 5 && conta(tx, '⬜') === 4 && /5 caselle su 9, 2 errori/.test(tx) && tx.split('\n')[1] === '🟩⬜🟩' && soloNomi(tx, Mx), 'griglia incompleta: quadretti vuoti al posto giusto, caselle ed errori contati');
  let mandato = null; ctx.navigator.share = async o => { mandato = o.text; }; h = T.vGIncroci(); await act('bg-share'); delete ctx.navigator.share;
  ok(/data-a="bg-share"/.test(h) && mandato === T.bgShare(MB), 'a partita finita c’è «Condividi il risultato», che apre il pannello di condivisione del telefono'); }
await act('again'); MB = T.ui.gm; await act('bg-go'); T.ui.view = 'gioca'; setNow(day0 + 200000); await wait(400); ok(!MB.done, 'uscendo dal gioco il tempo si ferma'); T.ui.gm = null; setNow(day0);
// 21c. Incroci: con l’app in secondo piano il tempo non scorre
{ T.ui.view = 'g-incroci'; T.vGIncroci(); const M = T.ui.gm; await act('bg-go'); setNow(day0 + 20000); const prima = T.bgSec(M);
  ctx.document.visibilityState = 'hidden'; T.bgHold(); setNow(day0 + 20000 + 600000); await wait(400);
  ok(prima === 70 && !M.done && M.hold === 70000, 'app in secondo piano a 70 secondi dalla fine: dieci minuti dopo la partita non è scaduta');
  ctx.document.visibilityState = 'visible'; T.bgHold(); ok(T.bgSec(M) === 70 && M.hold == null && !M.done && /id="bgT">70</.test(T.vGIncroci()), 'tornando nell’app il tempo riparte da dove era: 70 secondi');
  setNow(day0 + 20000 + 600000 + 71000); await wait(400); ok(M.done, 'e poi scade regolarmente');
  delete ctx.document.visibilityState; T.ui.gm = null; T.ui.view = 'gioca'; setNow(day0); }
{ const sl = T.D.listone; T.D.listone = { players: players.slice(0, 60).map(p => Object.assign({}, p, { t: 'Inter' })), updatedAt: 'una squadra', src: {} }; T.ui.gm = null; T.ui.view = 'g-incroci'; const x = T.vGIncroci(); ok(/servono più calciatori|serve il listone/.test(x) && !bad(x), 'con una sola squadra nel listone il gioco lo spiega invece di rompersi'); T.D.listone = sl; T.ui.gm = null; }
T.ui.view = 'g-manca';

// 22. Chi manca?
h = T.vGManca(); const MMa = T.ui.gm;
{ const pv = p => p.st && p.st.pv || 0; let giuste = 0;
  for (const q of MMa.items) { const sq = players.filter(p => p.t === q.t && pv(p) > 0), all = [...q.xi.P, ...q.xi.D, ...q.xi.C, ...q.xi.A], m = all.find(p => String(p.id) === q.m);
    const top = (r, n) => sq.filter(p => p.r === r).sort((a, b) => pv(b) - pv(a) || (b.qa || 0) - (a.qa || 0)).slice(0, n).map(p => p.id).join();
    if (q.xi.P.length === 1 && q.xi.D.length === 4 && q.xi.C.length === 3 && q.xi.A.length === 3 && all.every(p => p.t === q.t) && ['P', 'D', 'C', 'A'].every(r => q.xi[r].map(p => p.id).join() === top(r, q.xi[r].length)) && m && m.r !== 'P' &&
      q.opts.length === 4 && q.opts.filter(p => String(p.id) === q.m).length === 1 && q.opts.every(p => p.r === m.r && (String(p.id) === q.m || (p.t !== q.t && !all.some(x => T.surname(x.n) === T.surname(p.n))))) && new Set(q.opts.map(p => T.surname(p.n))).size === 4) giuste++; }
  ok(MMa.items.length === 8 && giuste === 8 && new Set(MMa.items.map(q => q.t)).size === 8 && !bad(h), 'Chi manca?: otto squadre diverse, undici davvero i più presenti per ruolo (1-4-3-3), una sola risposta giusta e tre nomi di altre squadre nello stesso ruolo'); }
{ const q = MMa.items[0], m = [...q.xi.D, ...q.xi.C, ...q.xi.A].find(p => String(p.id) === q.m), pitch = h.slice(h.indexOf('class="xip"'), h.indexOf('class="gopt'));
  ok((pitch.match(/class="xi /g) || []).length === 11 && (pitch.match(/class="xi q">\?</g) || []).length === 1 && !pitch.includes('>' + T.surname(m.n) + '<') && h.includes(q.t), 'in campo dieci cognomi e un punto di domanda; il nome mancante non si legge');
  await act('mc', { v: q.m }); h = T.vGManca(); ok(MMa.score === 1 && /class="xi ok">/.test(h) && h.includes('>' + T.surname(m.n) + '<') && (h.match(/gbtn\s+ok/g) || []).length === 1, 'risposta giusta: il cognome compare in verde al suo posto'); await wait(1100); ok(MMa.i === 1 && MMa.ans == null, 'e passa da solo alla squadra successiva'); }
{ const q = MMa.items[1], w = q.opts.find(p => String(p.id) !== q.m); await act('mc', { v: String(w.id) }); h = T.vGManca(); ok(MMa.score === 1 && /class="xi no">/.test(h) && (h.match(/gbtn\s+no/g) || []).length === 1 && (h.match(/gbtn\s+ok/g) || []).length === 1, 'risposta sbagliata: rosso, e si vede chi era'); await wait(2100); }
for (let i = 2; i < 8; i++) { await act('mc', { v: MMa.items[i].m }); await wait(1050); }
ok(MMa.done && MMa.score === 7 && T.GS().best.manca === 7 && /Record: 7 su 8/.test(T.vGioca()), 'fine partita: 7 su 8 e record salvato');
{ const sl = T.D.listone; T.D.listone = { players: players.map(p => Object.assign({}, p, { st: null })), updatedAt: 'senza statistiche', src: {} }; T.ui.gm = null; const x = T.vGManca(); ok(/servono le presenze/.test(x) && !bad(x), 'senza presenze il gioco lo spiega invece di rompersi'); T.D.listone = sl; T.ui.gm = null; }

// 23. Serpentina
T.ui.gm = null; T.ui.view = 'g-serpentina'; h = T.vGSerpentina(); let MS = T.ui.gm;
ok(/data-a="sp-go"/.test(h) && !/<canvas/.test(h) && !MS.on && MS.lives === 3 && /in ogni direzione/.test(h), 'Serpentina: si parte solo toccando «Via», e le regole spiegano il movimento in ogni direzione');
// la velocità sale poco alla volta con i secondi di gioco
{ const v = t => T.spSpeed({ t }); let salti = 0, cala = 0; for (let t = 0; t < 120; t += .1) { const d = v(t + .1) - v(t); if (d > .5) salti++; if (d < 0) cala++; }
  ok(v(0) === 150 && Math.abs(v(10) - 182) < .01 && Math.abs(v(60) - 342) < .01 && v(200) === 440 && salti === 0 && cala === 0, 'la velocità parte da 150, cresce in modo continuo (182 a 10 secondi, 342 a un minuto) senza scatti e si ferma a 440');
  ok(Math.abs(T.spGap({ t: 0 }) - 1.25) < 1e-9 && T.spGap({ t: 30 }) < T.spGap({ t: 10 }) && T.spGap({ t: 500 }) === .55, 'anche l’intervallo tra una linea e l’altra si accorcia piano, da 1,25 a 0,55 secondi'); }
{ let male = 0, porte = 0, quattro = 0, press = 0; for (let n = 0; n < 200; n++) { const M = T.spNew(); let prev = []; for (let i = 0; i < 80; i++) { M.t = i * 1.1; T.spSpawn(M, Math.random); const r = M.rows[M.rows.length - 1];
      if (r.goal) { porte++; if (M.nrow % 10 !== 0) male++; prev = []; continue; }
      const free = [0, 1, 2, 3, 4].filter(l => !r.d.includes(l)); if (!free.length || r.d.length < 1 || r.d.length > 4 || r.xs.length !== r.d.length || !r.d.every((l, j) => r.xs[j] === T.SPS[l])) male++; if (r.d.length === 4) quattro++; if (r.ch) { press++; if (r.d.length !== 1 || M.t <= 15) male++; }
      if (!prev.every(f => free.some(l => Math.abs(l - f) <= 1))) male++; if (r.coin != null && !free.includes(r.coin)) male++; prev = free; } }
  ok(male === 0 && porte === 1600 && quattro > 300 && press > 300, '16.000 linee generate: c’è sempre un varco, a non più di una posizione da ciascun varco della linea prima; una porta ogni dieci linee; i palloni d’oro stanno nei varchi'); }
for (const f of listeners.keydown || []) f({ key: 'ArrowRight', preventDefault() {} }); ok(!MS.keys.ArrowRight, 'prima del via i tasti non fanno nulla');
await act('sp-go'); h = T.vGSerpentina(); ok(MS.on && /<canvas id="spC"/.test(h) && ['l', 'u', 'd', 'r'].every(d => h.includes('data-spd="' + d + '"')) && /Velocità: <strong>×1,0/.test(h) && /Palloni: <strong>●●●/.test(h) && !bad(h), 'in campo: il disegno, quattro frecce, la velocità e tre palloni');
// movimento: tastiera, frecce a schermo, dito trascinato
{ const key = (k, giu) => { for (const f of listeners[giu ? 'keydown' : 'keyup'] || []) f({ key: k, preventDefault() {} }); }, passi = (M, sec) => { M.next = 1e9; for (let i = 0; i < Math.round(sec * 60); i++) T.spStep(M, 1 / 60, Math.random); };
  const x0 = MS.x, y0 = MS.y; key('ArrowRight', true); passi(MS, .2); ok(Math.abs(MS.x - (x0 + 66)) < 1 && MS.y === y0, 'freccia destra tenuta 0,2 secondi: 66 punti a destra'); key('ArrowRight', false);
  key('ArrowUp', true); passi(MS, .2); ok(Math.abs(MS.y - (y0 - 66)) < 1, 'freccia su: si va avanti'); key('ArrowLeft', true); const a = { x: MS.x, y: MS.y }; passi(MS, .2);
  ok(Math.abs(Math.hypot(MS.x - a.x, MS.y - a.y) - 66) < 1 && MS.x < a.x && MS.y < a.y, 'due frecce insieme: in diagonale, alla stessa velocità'); key('ArrowUp', false); key('ArrowLeft', false);
  key('ArrowDown', true); passi(MS, 3); ok(MS.y === 335, 'indietro ci si ferma al bordo del campo'); key('ArrowDown', false); key('ArrowUp', true); passi(MS, 3); ok(MS.y === 140, 'in avanti si arriva fino a metà campo, non oltre'); key('ArrowUp', false);
  key('ArrowLeft', true); passi(MS, 3); ok(MS.x === 20, 'e di lato non si esce'); key('ArrowLeft', false); const fermo = { x: MS.x, y: MS.y }; passi(MS, .5); ok(MS.x === fermo.x && MS.y === fermo.y, 'rilasciati i tasti il calciatore si ferma');
  const tocca = (tipo, ev) => { for (const f of listeners[tipo] || []) f(ev); }, su = sel => ({ closest: q => q === sel ? { dataset: { spd: sel === '[data-spd]' ? 'r' : '' }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 150 }) } : null });
  tocca('pointerdown', { pointerId: 1, clientX: 0, clientY: 0, cancelable: false, target: su('[data-spd]') }); passi(MS, .1); const px = MS.x; tocca('pointerup', { pointerId: 1 }); passi(MS, .2);
  ok(Math.abs(px - 53) < 1 && MS.x === px && MS.kx === 0, 'la freccia a schermo vale finché resta premuta');
  tocca('pointerdown', { pointerId: 7, clientX: 100, clientY: 100, cancelable: false, target: su('#spC') }); tocca('pointermove', { pointerId: 7, clientX: 140, clientY: 130 }); tocca('pointermove', { pointerId: 9, clientX: 0, clientY: 0 }); passi(MS, .3);
  ok(Math.abs(MS.x - (px + 80)) < .01 && Math.abs(MS.y - 200) < .01, 'trascinando il dito di 40 e 30 punti su un campo largo la metà, il calciatore si sposta di 80 e 60: in ogni direzione, e un altro dito non lo disturba');
  tocca('pointerup', { pointerId: 7 }); tocca('pointermove', { pointerId: 7, clientX: 0, clientY: 0 }); passi(MS, .2); ok(Math.abs(MS.x - (px + 80)) < .01, 'sollevato il dito, il calciatore resta dov’è'); }
// partita guidata: scegliendo sempre un varco e spiazzando il portiere non si perde mai palla
{ const M = T.spNew(); M.on = true; let passi = 0, vmax = 0; const lato = new Map();
  while (!M.done && M.nrow < 86 && passi++ < 400000) { const r = M.rows.filter(x => !x.done).sort((a, b) => b.y - a.y)[0]; let meta = M.x;
    if (r && r.goal) { if (r.y >= M.y - 30 - T.spSpeed(M) * .3) { if (!lato.has(r)) { const da = M.x >= r.kx ? 1 : -1, qui = Math.max(20, Math.min(280, r.kx + da * 95)); lato.set(r, Math.abs(qui - r.kx) >= 60 ? qui : r.kx - da * 95); } meta = lato.get(r); } }
    else if (r && r.ch) { if (!lato.has(r)) lato.set(r, r.xs[0] < 150 ? 1 : -1); meta = Math.max(20, Math.min(280, r.xs[0] + lato.get(r) * 110)); }
    else if (r) { const liberi = [0, 1, 2, 3, 4].filter(l => !r.d.includes(l)).map(l => T.SPS[l]); meta = liberi.sort((a, b) => Math.abs(a - M.x) - Math.abs(b - M.x))[0]; }
    M.keys = Math.abs(meta - M.x) > 3 ? { [meta > M.x ? 'ArrowRight' : 'ArrowLeft']: true } : {}; T.spStep(M, 1 / 60, Math.random); vmax = Math.max(vmax, T.spSpeed(M)); }
  ok(!M.done && M.lives === 3 && M.goals === 8 && M.dod >= 70 && M.score >= M.dod + 80 && vmax > 330, 'giocando bene per 85 linee con le sole frecce: nessun pallone perso, ' + M.dod + ' linee superate, 8 gol su 8 porte, ' + M.score + ' punti in ' + Math.round(M.t) + ' secondi; la velocità è arrivata a ' + Math.round(vmax)); }
// partita ferma al centro: prima o poi finisce
{ const M = T.spNew(); M.on = true; let passi = 0, vite = [3]; while (!M.done && passi++ < 400000) { T.spStep(M, 1 / 60, Math.random); if (M.lives !== vite[vite.length - 1]) vite.push(M.lives); }
  ok(M.done && M.lives === 0 && vite.join() === '3,2,1,0', 'restando fermi si perdono i tre palloni uno alla volta e la partita finisce (' + M.score + ' punti)');
  T.ui.gm = M; T.ui.view = 'g-serpentina'; M.score = 37; M.dod = 17; M.goals = 2; M.t = 41.4; h = T.vGSerpentina(); ok(/>37</.test(h) && /17 linee di difensori superate e 2 gol in 41 secondi/.test(h) && /data-a="again"/.test(h), 'schermata finale con punti, linee superate, gol e durata'); }
{ const riga = (y, d, altro) => Object.assign({ y, d, xs: d.map(l => T.SPS[l]), coin: null }, altro);
  const M = T.spNew(); M.on = true; M.next = 1e9; M.rows = [riga(285, [2])]; T.spStep(M, .02, Math.random); const a = M.lives; M.rows.push(riga(285, [2])); T.spStep(M, .02, Math.random); ok(a === 2 && M.lives === 2 && M.inv > 0, 'dopo un pallone perso c’è un attimo di tregua: il difensore subito dietro non ne toglie un altro');
  const N = T.spNew(); N.on = true; N.next = 1e9; N.x = N.tx = 90; N.rows = [riga(288, [0, 2], { coin: 1 })]; for (let i = 0; i < 20; i++) T.spStep(N, 1 / 60, Math.random); ok(N.lives === 3 && N.score === 4 && N.dod === 1, 'passando nel varco tra due difensori sopra il pallone d’oro: 1 + 3 punti, nessun contatto');
  const W = T.spNew(); W.on = true; W.next = 1e9; W.x = W.tx = 60; W.rows = [riga(288, [0, 1])]; T.spStep(W, 1 / 60, Math.random); ok(W.lives === 2, 'tra due difensori affiancati invece non si passa');
  const Z = T.spNew(); Z.on = true; Z.next = 1e9; Z.y = Z.ty = 180; Z.x = Z.tx = 270; Z.rows = [riga(170, [0])]; for (let i = 0; i < 20; i++) T.spStep(Z, 1 / 60, Math.random); ok(Z.y < T.SPZ && Z.score === 2 && Z.dod === 1, 'oltre la linea tratteggiata una linea superata vale 2 punti');
  const G = T.spNew(); G.on = true; G.next = 1e9; G.rows = [{ y: 255, goal: true, kx: 150 }]; for (let i = 0; i < 10; i++) T.spStep(G, 1 / 60, Math.random); const P = T.spNew(); P.on = true; P.next = 1e9; P.x = P.tx = 215; P.rows = [{ y: 255, goal: true, kx: 150 }]; for (let i = 0; i < 10; i++) T.spStep(P, 1 / 60, Math.random);
  ok(G.goals === 0 && G.score === 0 && P.goals === 1 && P.score === 10, 'davanti al portiere è parata, a lato è gol da 10 punti');
  const K = T.spNew(); K.on = true; K.next = 1e9; K.x = K.tx = 60; K.rows = [{ y: 0, goal: true, kx: 150 }]; for (let i = 0; i < 30; i++) T.spStep(K, 1 / 60, Math.random); const k1 = K.rows[0].kx; K.rows[0].y = K.y - 40; T.spStep(K, 1 / 60, Math.random);
  ok(k1 < 150 && k1 > 100 && K.rows[0].kx === k1, 'il portiere segue il calciatore finché la porta è lontana e si ferma quando è vicina');
  const C = T.spNew(); C.on = true; C.next = 1e9; C.t = 20; C.x = C.tx = 270; C.rows = [riga(0, [0], { ch: true })]; for (let i = 0; i < 60; i++) T.spStep(C, 1 / 60, Math.random); ok(C.rows[0].xs[0] > 70 && C.rows[0].xs[0] < 80, 'il difensore che pressa si avvicina piano (45 punti al secondo)'); }
T.ui.gm = null; T.ui.view = 'gioca';

// 24. Difetti corretti dopo il controllo dei giochi
// rigori: uscire subito dopo un tiro non blocca più la serie
{ const hold = T.ui.view; T.ui.gm = null; T.ui.view = 'g-rigori'; T.vGRigori(); const M = T.ui.gm; await act('rig', { z: '0' }); ok(M.last && /disabled/.test(T.vGRigori()), 'rigori: dopo il tiro le caselle restano ferme un attimo');
  T.setMode('db', false); ctx.location.hash = '#gioca'; T.route(); ok(T.ui.gm === M && !M.last && M.turn === 'save', 'uscendo subito dopo il tiro, il tiro viene chiuso e la mano passa');
  ctx.location.hash = '#g-rigori'; T.route(); const x = T.vGRigori(); ok((x.match(/data-a="rig"/g) || []).length === 6 && !/data-a="rig"[^>]*disabled/.test(x), 'tornando ai rigori si può continuare: sei caselle attive');
  await wait(2100); ok(M.turn === 'save' && M.me.length === 1 && M.cpu.length === 0, 'il vecchio timer non fa danni');
  // vittorie di fila: restano anche aprendo un altro gioco
  T.GS().rigW = 3; T.ui.gm = null; T.vGMemory(); T.ui.gm = null; ok(/Vittorie di fila: 3/.test(T.vGRigori()) && T.ui.gm.wins === 3, 'le vittorie di fila restano anche dopo aver aperto un altro gioco');
  const M2 = T.ui.gm; M2.me = [true, true, true]; M2.cpu = [false, false, false]; M2.turn = 'shoot'; M2.last = { turn: 'save', z: 0, kz: 0, res: 'save', who: 'x' }; await act('next'); ok(M2.over && M2.won && M2.wins === 4 && T.GS().rigW === 4, 'una vittoria porta la serie a 4, salvata nel profilo');
  T.ui.gm = null; T.vGRigori(); const M3 = T.ui.gm; M3.me = [false, false, false]; M3.cpu = [true, true, true]; M3.last = { turn: 'save', z: 0, kz: 1, res: 'goal', who: 'x' }; await act('next'); ok(M3.over && !M3.won && T.GS().rigW === 0, 'una sconfitta la azzera');
  ok(T.rigCols({ opp: 'Sassuolo' })[0] === '#111111' && T.rigCols({ opp: 'Milan' })[0] === T.teamInfo('Milan').c1, 'contro una squadra verde l’avversario usa il secondo colore, per non confondersi con te');
  T.ui.gm = null; T.ui.view = hold; ctx.location.hash = ''; T.setMode('loading', false); }
// sfida del giorno: l'avanzamento è salvato, non si ricomincia da capo
{ T.GS().vf = null; T.ui.gm = null; T.ui.view = 'g-vf'; T.vGVf(); let M = T.ui.gm; const first = M.items.slice(0, 3).map(q => q.q);
  for (let i = 0; i < 3; i++) { await act('vf', { v: M.items[i].ok ? '0' : '1' }); if (i < 2) await act('next'); }
  ok(T.GS().vf && T.GS().vf.n === 3 && T.GS().vf.score === 0 && /In corso: 3 risposte su 10/.test(T.vGioca()), 'Sfida del giorno: ogni risposta viene salvata (3 su 10, 0 punti)');
  T.ui.gm = null; h = T.vGVf(); M = T.ui.gm; ok(M.i === 3 && M.score === 0 && !first.some(q => h.includes(q)) && /Domanda 4 di 10/.test(h), 'uscendo e rientrando si riparte dalla quarta domanda: le prime tre non si possono rifare');
  for (let i = 3; i < 10; i++) { await act('vf', { v: M.items[i].ok ? '1' : '0' }); if (i < 9) await act('next'); }
  T.ui.gm = null; h = T.vGVf(); ok(/7\/10/.test(h) && !/data-a="vf"/.test(h) && /Oggi hai fatto 7 su 10/.test(T.vGioca()), 'risposto a tutte e uscito senza «Vedi il risultato»: la sfida è comunque chiusa con 7 su 10');
  T.GS().vf = { d: T.gday(), score: 6 }; T.ui.gm = null; ok(/6\/10/.test(T.vGVf()), 'una sfida salvata dalla versione precedente resta chiusa'); T.ui.gm = null; }
// chi schieri: i voti sono quelli della giornata corrente anche se altrove se ne guarda un'altra
{ const cur = T.currentRound().n, altra = T.rounds().find(g => g.n === cur + 3); T.ui.giornata = altra.n; T.EXC.clear(); let diversi = 0, sbagli = 0;
  for (let n = 0; n < 20; n++) for (const q of T.schieriBuild()) { T.ui.giornata = cur; const a = T.E(q.a.p).vote, b = T.E(q.b.p).vote; T.ui.giornata = altra.n; if (q.a.e.vote !== a || q.b.e.vote !== b || q.g !== cur) sbagli++; if (T.E(q.a.p).vote !== a) diversi++; }
  ok(sbagli === 0 && diversi > 0 && T.ui.giornata === altra.n, 'Chi schieri?: con la giornata ' + altra.n + ' scelta altrove, 200 domande usano comunque i voti della giornata ' + cur + ' (e la scelta dell’utente resta com’era)'); T.ui.giornata = null; T.EXC.clear(); }
// serie del calciatore del giorno: non si azzera la notte del cambio dell'ora
{ const S = T.GS(), hold = S.streak; const at = iso => setNow(new Date(iso).getTime());
  at('2027-03-29T00:30:00+02:00'); S.streak = { n: 6, last: '2027-03-28', best: 6 }; const a = T.gStreak(); at('2027-10-31T23:30:00+01:00'); S.streak = { n: 6, last: '2027-10-30', best: 6 }; const b = T.gStreak();
  at('2027-05-10T12:00:00+02:00'); S.streak = { n: 6, last: '2027-05-08', best: 6 }; const c = T.gStreak(); ok(a === 6 && b === 6 && c === 0, 'la serie resta 6 nelle notti del cambio dell’ora (marzo e ottobre) e si azzera solo saltando un giorno'); S.streak = hold; setNow(day0); }
// calciatore del giorno: un tocco arrivato dopo mezzanotte non vale per il giorno nuovo
{ const S = T.GS(), hold = S.day; S.day = null; T.ui.gm = null; T.ui.view = 'g-giorno'; setNow(day0); const ieri = T.gday(); setNow(day0 + DAY); const p = players.find(x => x.id !== T.dailyPlayer(T.gday()).id);
  await act('guess', { id: String(p.id), d: ieri }); ok(!S.day || S.day.tries.length === 0, 'un nome toccato dopo mezzanotte su una schermata di ieri non consuma un tentativo di oggi');
  await act('guess', { id: String(p.id), d: T.gday() }); ok(S.day.d === T.gday() && S.day.tries.length === 1, 'toccato sulla schermata di oggi vale'); S.day = hold; setNow(day0); }
// quiz storico: niente domande che si suggeriscono la risposta; cognomi; italiano
{ const R = () => Math.random(); let coppie = 0, corte = 0; for (let n = 0; n < 3000; n++) { const it = T.storiaPick(R); if (it.length !== 10) corte++; for (const a of it) for (const b of it) if (a !== b && b[1].length >= 4 && a[0].toLowerCase().includes(b[1].toLowerCase())) coppie++; }
  ok(coppie === 0 && corte === 0, 'Quiz storico: su 3000 partite nessuna domanda contiene la risposta di un’altra, sempre dieci domande');
  ok(T.surname('Martinez Jo.') === 'Martinez' && T.surname('Esposito F.P.') === 'Esposito' && T.surname('Esposito Se.') === 'Esposito' && T.surname('Martinez L.') === 'Martinez' && T.surname('De Bruyne') === 'De Bruyne' && T.surname('Thuram K.') === 'Thuram', 'i cognomi perdono anche le iniziali doppie («Jo.», «F.P.»)');
  ok(!T.STORIA.some(e => /Unica di queste|Primo campionato a girone unico/.test(e[0])), 'le due domande ambigue sono state riscritte'); }

// 25. Avviso di nuova versione
{ const box = o => new Proxy(o, { get: (t, k) => k in t ? t[k] : elem(), set: (t, k, v) => { t[k] = v; return true; } });
  const app = box({ innerHTML: '' }), wrap = box({ hidden: true }), body = box({ innerHTML: '' }); els['#app'] = app; els['#sheetWrap'] = wrap; els['#sheetBody'] = body;
  let chiamate = 0, tag = 'v1.0.9', rete = true, web = 'web 1.0.7', urls = []; ctx.TACTIQ_CONFIG.githubRepo = 'prova/tactiq';
  ctx.fetch = async u => { chiamate++; urls.push(String(u)); if (!rete) throw new Error('rete'); if (/^version\.js/.test(String(u))) return { ok: true, text: async () => "window.TACTIQ_VERSION='" + web + "';\n" };
    return { ok: true, json: async () => ({ tag_name: tag, html_url: 'https://example.org/pagina', assets: [{ name: 'tactiq.apk', browser_download_url: 'https://example.org/tactiq.apk' }] }) }; };
  T.setMode('db', false); ctx.location.hash = '#dashboard'; T.ui.view = 'dashboard'; T.ui.update = null; let t0 = day0 + 30 * DAY; setNow(t0);
  // web app (iPhone e browser)
  ctx.TACTIQ_VERSION = 'sviluppo'; await T.checkUpdate(); ok(chiamate === 0, 'in sviluppo nessun controllo di versione');
  ctx.TACTIQ_VERSION = 'web 1.0.7'; await T.checkUpdate(); ok(chiamate === 1 && /^version\.js\?t=/.test(urls[0]) && !T.ui.update, 'web app: rilegge il numero di versione pubblicato; se è lo stesso, nessun avviso');
  web = 'web 1.0.8'; await T.checkUpdate(); ok(chiamate === 1, 'web app: non ricontrolla a ogni ritorno'); t0 += 31 * 60e3; setNow(t0); await T.checkUpdate();
  ok(chiamate === 2 && T.ui.update && T.ui.update.web && /class="updbar"/.test(app.innerHTML) && /data-act="reload"[^>]*>Ricarica</.test(app.innerHTML) && wrap.hidden === true, 'web app: dopo mezz’ora trova la versione nuova e mostra la barra con «Ricarica», senza scheda');
  t0 += 40 * 60e3; setNow(t0); await T.checkUpdate(); ok(chiamate === 2, 'con l’avviso già in vista non chiede altro');
  // app Android
  T.ui.update = null; ctx.TACTIQ_VERSION = '1.0.7'; ctx.Capacitor = { isNativePlatform: () => true }; t0 += 4 * 3600e3; setNow(t0); rete = false; chiamate = 0; urls = [];
  await T.checkUpdate(); ok(chiamate === 1 && /api\.github\.com\/repos\/prova\/tactiq\/releases\/latest/.test(urls[0]) && !T.ui.update, 'app Android: senza rete nessun avviso e nessun errore');
  rete = true; await T.checkUpdate(); ok(chiamate === 1, 'dopo un tentativo fallito non insiste subito'); t0 += 11 * 60e3; setNow(t0); await T.checkUpdate();
  ok(chiamate === 2 && T.ui.update && T.ui.update.tag === 'v1.0.9' && T.ui.update.url === 'https://example.org/tactiq.apk', 'dopo dieci minuti riprova e trova la 1.0.9');
  ok(/class="updbar"/.test(app.innerHTML) && /versione 1\.0\.9/.test(app.innerHTML) && app.innerHTML.indexOf('updbar') < app.innerHTML.indexOf('<h1'), 'barra verde in cima alla pagina, prima del titolo');
  ok(wrap.hidden === false && /nuova versione/.test(body.innerHTML) && /1\.0\.9/.test(body.innerHTML) && /Tu hai la 1\.0\.7/.test(body.innerHTML) && /href="https:\/\/example\.org\/tactiq\.apk"/.test(body.innerHTML) && store['tactiq-upd'] === 'v1.0.9', 'si apre la scheda che spiega come aggiornare');
  wrap.hidden = true; body.innerHTML = ''; let barre = 0; for (const v of ['dashboard', 'tattica', 'rosa', 'statistiche', 'gioca', 'altro', 'calendario', 'guida']) { if (!T.VIEWS[v]) continue; T.ui.view = v; T.render(); if ((app.innerHTML.match(/class="updbar"/g) || []).length === 1) barre++; else console.log('     senza barra:', v); }
  ok(barre >= 7 && wrap.hidden === true, 'la barra resta su tutte le pagine principali (' + barre + ' controllate) e la scheda non si riapre da sola');
  T.ui.view = 'g-lettere'; T.ui.gm = null; T.render(); ok(!/updbar/.test(app.innerHTML), 'durante una partita la barra non disturba'); T.ui.gm = null;
  T.ui.view = 'login'; T.render(); ok(!/updbar/.test(app.innerHTML), 'nemmeno nella pagina di accesso');
  T.ui.view = 'dashboard'; await T.checkUpdate(); ok(chiamate === 2, 'non ricontrolla a ogni ritorno nell’app'); t0 += 4 * 3600e3; setNow(t0); app.innerHTML = 'intatta'; await T.checkUpdate();
  ok(chiamate === 3 && wrap.hidden === true && app.innerHTML === 'intatta', 'dopo tre ore ricontrolla: stessa versione, quindi niente scheda e pagina non ridisegnata (chi sta scrivendo non perde nulla)');
  tag = 'v1.0.10'; t0 += 4 * 3600e3; setNow(t0); await T.checkUpdate(); ok(T.ui.update.tag === 'v1.0.10' && wrap.hidden === false && /1\.0\.10/.test(body.innerHTML), 'con una versione ancora più nuova la scheda torna una volta');
  tag = 'v1.0.7'; T.ui.update = null; wrap.hidden = true; t0 += 4 * 3600e3; setNow(t0); await T.checkUpdate(); T.render(); ok(!T.ui.update && !/updbar/.test(app.innerHTML), 'con l’app già aggiornata nessun avviso');
  delete els['#app']; delete els['#sheetWrap']; delete els['#sheetBody']; delete ctx.Capacitor; ctx.TACTIQ_VERSION = undefined; T.ui.update = null; T.ui.view = 'gioca'; ctx.location.hash = ''; T.setMode('loading', false); setNow(day0); }

// 26. Classifica tra amici della Sfida del giorno
{ const oggi = T.gday(), S = T.GS(), vf0 = S.vf, grp0 = S.grp, chiamate = []; let tabella = [], gruppi = [], manca = false, rotto = false, foglio = '';
  els['#sheetBody'] = { set innerHTML(v) { foglio = v; }, get innerHTML() { return foglio; }, querySelector: () => null }; els['#sheetWrap'] = { hidden: true };
  const SB = { rpc: (nome, arg) => { chiamate.push([nome, arg]); if (rotto) return Promise.reject(new Error('rete')); if (manca) return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } });
      if (nome === 'tactiq_group_list') return Promise.resolve({ data: gruppi.map(g => Object.assign({}, g)), error: null });
      if (nome === 'tactiq_group_new') { if (gruppi.length >= 5) return Promise.resolve({ data: { r: 'troppi' }, error: null }); const g = { id: 'g' + (gruppi.length + 1), name: arg.p_name, code: 'NVV234', n: 1 }; gruppi.push(g); return Promise.resolve({ data: { r: 'ok', id: g.id, code: g.code }, error: null }); }
      if (nome === 'tactiq_group_join') { if (arg.p_code !== 'ABC234') return Promise.resolve({ data: { r: 'non_trovato' }, error: null }); const g = { id: 'gj', name: 'Amici di Marco', code: 'ABC234', n: 4 }; gruppi.push(g); return Promise.resolve({ data: { r: 'ok', id: g.id }, error: null }); }
      if (nome === 'tactiq_group_leave') { gruppi = gruppi.filter(g => g.id !== arg.p_id); return Promise.resolve({ data: 'ok', error: null }); }
      if (nome === 'tactiq_score_put') { if (!tabella.some(r => r.me)) tabella.push({ nick: arg.p_nick, score: arg.p_score, me: true }); return Promise.resolve({ data: 'ok', error: null }); }
      if (nome === 'tactiq_score_del') { tabella = tabella.filter(r => !r.me); return Promise.resolve({ data: 'ok', error: null }); }
      const t = tabella.slice().sort((a, b) => b.score - a.score); return Promise.resolve({ data: { today: t, week: t.map(r => ({ nick: r.nick, total: r.score + (r.me ? 0 : 12), days: r.me ? 1 : 3, me: r.me })) }, error: null }); } };
  const giro = () => wait(20), pagina = () => { T.ui.gm = null; T.ui.view = 'g-vf'; return T.vGVf(); }, fatte = n => chiamate.filter(c => c[0] === n);
  const azzera = () => { T.ui.board = null; T.ui.grp = undefined; T.ui.bOff = false; };
  S.vf = { d: oggi, score: 7, n: 10 }; delete S.grp; azzera();
  ok(!/Classifica/.test(pagina()) && chiamate.length === 0, 'senza collegamento al server la classifica non compare e non parte nessuna richiesta');
  T.setMode('db', false); T.setSB(SB); tabella = [{ nick: 'Marco', score: 9 }, { nick: '<b>Luca</b>', score: 7 }, { nick: 'Anna', score: 4 }];
  h = pagina(); await giro(); h = pagina(); await giro();
  ok(/Classifica tra amici/.test(h) && /data-a="grp-new"/.test(h) && /data-a="grp-join"/.test(h) && /non viene mandato a nessuno/.test(h) && !fatte('tactiq_score_put').length && !fatte('tactiq_group_board').length && !/class="brd"/.test(h) && !bad(h), 'chi non è in nessun gruppo vede solo «Crea un gruppo» e «Ho un codice»: il suo punteggio non parte e non vede la classifica di nessuno');
  ok(!chiamate.some(c => c[0] === 'tactiq_score_board'), 'la classifica di tutti gli utenti non viene più chiesta');
  await act('grp-new'); ok(/id="grpName"/.test(foglio) && /grp-new-ok/.test(foglio), '«Crea un gruppo» chiede solo il nome');
  els['#grpName'] = { value: 'a' }; els['#grpErr'] = { textContent: '' }; await act('grp-new-ok'); ok(!fatte('tactiq_group_new').length && /almeno due lettere/.test(els['#grpErr'].textContent), 'un nome di una lettera non parte');
  els['#grpName'].value = ' Fantalega del giovedì '; await act('grp-new-ok'); await giro(); await giro(); h = pagina(); await giro(); await giro(); h = pagina();
  const put = fatte('tactiq_score_put')[0];
  ok(fatte('tactiq_group_new')[0][1].p_name === 'Fantalega del giovedì' && S.grp === 'g1' && T.ui.grp.list.length === 1 && put && put[1].p_day === oggi && put[1].p_score === 7 && put[1].p_nick === 'Prova' && S.vf.sent === 1, 'creato il gruppo, il punteggio di oggi parte una volta sola: giorno, 7 punti e nome allenatore');
  const righe = [...h.matchAll(/<li class="(me)?"><span class="pos">(\d+)<\/span><span class="nm">([^<]*)/g)].map(m => m[2] + ' ' + m[3].trim() + (m[1] ? ' *' : ''));
  ok(/Classifica di oggi · Fantalega del giovedì/.test(h) && fatte('tactiq_group_board').every(c => c[1].p_group === 'g1' && c[1].p_day === oggi) && righe.slice(0, 4).join('|') === '1 Marco|2 bLuca/b|3 Prova *|4 Anna' && !/<b>Luca/.test(h) && !bad(h), 'classifica del gruppo in ordine di punti, con la tua riga evidenziata e i nomi ripuliti: ' + righe.slice(0, 4).join(', '));
  ok(/Ultimi 7 giorni/.test(h) && /in 3 sfide/.test(h) && /in 1 sfida</.test(h), 'sotto c’è la classifica degli ultimi sette giorni');
  ok(/Codice per entrare: <strong[^>]*>NVV234</.test(h) && /1 iscritto\./.test(h) && /data-a="grp-share"/.test(h) && !/class="chips"/.test(h), 'sotto la classifica ci sono il codice del gruppo e «Invita un amico»');
  let mandato = null; ctx.navigator.share = async o => { mandato = o.text; }; await act('grp-share'); delete ctx.navigator.share;
  ok(/Fantalega del giovedì/.test(mandato) && /NVV234/.test(mandato) && /Ho un codice/.test(mandato), 'l’invito dice il nome del gruppo, il codice e dove scriverlo');
  const n0 = chiamate.length; pagina(); pagina(); await giro(); ok(chiamate.length === n0, 'riaprendo la pagina non si rimanda il punteggio e la classifica non viene richiesta di continuo');
  await act('grp-join'); els['#grpCode'] = { value: 'abc' }; els['#grpErr'].textContent = ''; await act('grp-join-ok'); ok(!fatte('tactiq_group_join').length && /sei caratteri/.test(els['#grpErr'].textContent), 'un codice incompleto non parte');
  els['#grpCode'].value = 'zzz 999'; await act('grp-join-ok'); ok(fatte('tactiq_group_join')[0][1].p_code === 'ZZZ999' && /Nessun gruppo con questo codice/.test(els['#grpErr'].textContent), 'codice inesistente: lo dice');
  els['#grpCode'].value = 'abc-234'; await act('grp-join-ok'); await giro(); await giro(); h = pagina(); await giro(); await giro(); h = pagina();
  ok(S.grp === 'gj' && T.ui.grp.list.length === 2 && /Classifica di oggi · Amici di Marco/.test(h) && (h.match(/data-a="grp-sel"/g) || []).length === 2 && /data-v="gj" aria-pressed="true"/.test(h) && /4 iscritti/.test(h), 'entrati con un codice in un secondo gruppo, si sceglie quale classifica guardare');
  await act('grp-sel', { v: 'g1' }); h = pagina(); await giro(); await giro(); h = pagina(); ok(S.grp === 'g1' && /Classifica di oggi · Fantalega del giovedì/.test(h) && fatte('tactiq_group_board').slice(-1)[0][1].p_group === 'g1', 'cambiando gruppo si carica la sua classifica');
  await act('board-off'); await giro(); h = pagina(); await giro(); h = pagina(); ok(S.noBoard === true && !S.vf.sent && chiamate.some(c => c[0] === 'tactiq_score_del') && !/class="me"/.test(h) && /Torna in classifica/.test(h), '«Non voglio comparire» cancella i propri punteggi e toglie la riga');
  const n1 = fatte('tactiq_score_put').length; pagina(); await giro(); ok(fatte('tactiq_score_put').length === n1, 'e da quel momento non si manda più nulla');
  await act('board-on'); await giro(); await giro(); h = pagina(); ok(!S.noBoard && S.vf.sent === 1 && /class="me"/.test(h), '«Torna in classifica» rimanda il punteggio di oggi');
  await act('grp-leave'); ok(!fatte('tactiq_group_leave').length && /Tocca ancora per uscire/.test(pagina()), 'per uscire dal gruppo servono due tocchi');
  await act('grp-leave'); await giro(); await giro(); h = pagina(); await giro(); await giro(); h = pagina(); ok(fatte('tactiq_group_leave')[0][1].p_id === 'g1' && T.ui.grp.list.length === 1 && /Classifica di oggi · Amici di Marco/.test(h), 'al secondo tocco si esce e resta l’altro gruppo');
  S.vf = { d: oggi, score: 3, n: 4 }; T.ui.board = null; const n2 = chiamate.length; h = pagina(); await giro(); ok(!chiamate.slice(n2).some(c => c[0] === 'tactiq_score_put') && !/Classifica di oggi/.test(h), 'a sfida non finita non si manda niente e la classifica non si vede');
  ok(/Giochi nel gruppo <strong>Amici di Marco<\/strong>/.test(h) && /data-a="grp-join"/.test(h) && !/class="brd"/.test(h) && !bad(h), 'mentre si gioca si legge in che gruppo si è, senza vedere i punteggi degli altri');
  { const tieni = gruppi; gruppi = []; T.ui.grp = undefined; pagina(); await giro(); h = pagina(); ok(/Giochi con gli amici\?/.test(h) && /data-a="grp-join"/.test(h) && /data-a="grp-new"/.test(h) && /Domanda/.test(h), 'chi riceve un invito trova «Ho un codice» già sotto la prima domanda, senza dover finire la sfida'); gruppi = tieni; T.ui.grp = undefined; pagina(); await giro(); }
  S.vf = { d: oggi, score: 6, n: 10 }; azzera(); manca = true; h = pagina(); await giro(); await giro(); h = pagina(); const n3 = chiamate.length; pagina(); await giro();
  ok(T.ui.bOff === true && !/Classifica/.test(h) && chiamate.length === n3 && !bad(h), 'se sul server i gruppi non sono attivi, la pagina resta com’era e non si insiste');
  azzera(); manca = false; rotto = true; h = pagina(); await giro(); await giro(); h = pagina(); ok(/Classifica non disponibile in questo momento/.test(h) && !S.vf.sent && !bad(h), 'se cade la rete si legge un avviso breve, e il punteggio resta da mandare');
  const c = T.boardClean({ today: [{ nick: 'x'.repeat(60), score: 99, me: 'sì' }, null, 'a'], week: 'boh' }); ok(c.today.length === 1 && c.today[0].nick.length === 24 && c.today[0].score === 10 && c.today[0].me === false && c.week.length === 0 && T.boardClean(null).today.length === 0, 'una risposta malformata del server non rompe la pagina');
  const gc = T.grpClean([{ id: 'a"><img>', name: '<b>x</b>'.repeat(20), code: 'ab<c', n: 1e9 }, null, 'x', {}]); ok(gc.length === 1 && !/[<>"]/.test(gc[0].id + gc[0].name + gc[0].code) && gc[0].name.length <= 30 && gc[0].n === 99 && T.grpClean('boh').length === 0, 'anche un elenco di gruppi malformato viene ripulito');
  T.setSB(null); T.setMode('loading', false); azzera(); S.vf = vf0; if (grp0) S.grp = grp0; else delete S.grp; delete S.noBoard; delete els['#sheetBody']; delete els['#sheetWrap']; delete els['#grpName']; delete els['#grpCode']; delete els['#grpErr']; T.ui.arm = null; T.ui.gm = null; T.ui.view = 'gioca'; }

// 24. Suoni e vibrazione: brevi, generati dal telefono, con due interruttori che restano salvati
{ const AC = { fatti: 0, note: [] }, vib = []; let ora = Date.now(); const avanti = () => { ora += 500; setNow(ora); };
  ctx.AudioContext = function () { AC.fatti++; this.state = 'running'; this.currentTime = 0; this.destination = {}; this.resume = () => {};
    this.createOscillator = () => { const o = { type: '', frequency: { setValueAtTime(f) { o.f = f; }, exponentialRampToValueAtTime() {} }, connect() {}, start(t) { o.t0 = t; }, stop(t) { o.t1 = t; AC.note.push(o); } }; return o; };
    this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime(v) { AC.vol = Math.max(AC.vol || 0, v); } }, connect() {} }); };
  ctx.navigator.vibrate = p => { vib.push(p); return true; };
  delete store['tactiq-snd']; delete store['tactiq-vib'];
  const nomi = ['ok', 'no', 'gol', 'parata', 'tempo', 'record'], per = {};
  for (const k of nomi) { avanti(); const a = AC.note.length, b = vib.length; T.sfx(k); per[k] = { n: AC.note.length - a, fine: Math.max(0, ...AC.note.slice(a).map(o => o.t1)), v: vib.length - b }; }
  ok(nomi.every(k => T.FX[k] && per[k].n === T.FX[k].length && per[k].n >= 2) && AC.fatti === 1, 'sei suoni, ognuno fatto di note generate dal telefono: giusta, sbagliata, gol, parata, fine tempo, record');
  ok(nomi.every(k => per[k].fine <= 1.1) && AC.vol <= .25, 'sono tutti brevi (al massimo un secondo) e a volume basso: niente musica');
  ok(nomi.every(k => per[k].v === 1), 'ogni suono ha la sua vibrazione leggera');
  avanti(); let a = AC.note.length; T.sfx('ok'); T.sfx('ok'); ok(AC.note.length - a === T.FX.ok.length, 'lo stesso suono non si accavalla se parte due volte nello stesso istante');
  ok(T.fxOn('snd') && T.fxOn('vib') && /Suoni accesi/.test(T.vGioca()) && /Vibrazione accesa/.test(T.vGioca()), 'all’inizio suoni e vibrazione sono accesi e i due interruttori si vedono nella pagina Gioca');
  avanti(); await click('fx', { k: 'snd' }); avanti(); a = AC.note.length; let b = vib.length; T.sfx('gol');
  ok(store['tactiq-snd'] === '0' && !T.fxOn('snd') && AC.note.length === a && vib.length === b + 1 && /Suoni spenti/.test(T.vGioca()), 'suoni spenti: non parte più nessuna nota, la vibrazione resta; la scelta è salvata');
  avanti(); await click('fx', { k: 'vib' }); avanti(); b = vib.length; T.sfx('gol'); ok(store['tactiq-vib'] === '0' && vib.length === b && AC.note.length === a && /Vibrazione spenta/.test(T.vGioca()), 'vibrazione spenta: non vibra più');
  avanti(); await click('fx', { k: 'snd' }); ok(store['tactiq-snd'] === '1' && AC.note.length === a + T.FX.ok.length, 'riaccendendo i suoni se ne sente subito uno di prova');
  avanti(); await click('fx', { k: 'vib' }); ok(T.fxOn('vib') && vib.length > b, 'riaccendendo la vibrazione il telefono vibra subito');
  // dentro una partita vera
  avanti(); T.ui.gm = null; T.ui.view = 'g-piu'; T.vGPiu(); const M = T.ui.gm, S = T.GS(), rec0 = (S.best || {}).piu; S.best = S.best || {}; S.best.piu = 0;
  a = AC.note.length; await act('piu', { v: M.q.win }); ok(AC.note.length - a === T.FX.ok.length && AC.note.slice(a).every((o, i) => o.f === T.FX.ok[i][0]), 'risposta giusta in «Chi ne ha di più?»: parte il suono della risposta giusta');
  await wait(1500); avanti(); a = AC.note.length; await act('piu', { v: M.q.win === 'a' ? 'b' : 'a' }); const sb = AC.note.slice(a);
  ok(M.done && sb.length === T.FX.no.length && sb[0].f === T.FX.no[0][0], 'risposta sbagliata: parte il suono dell’errore');
  avanti(); await wait(800); ok(M.rec && AC.note.length - a === T.FX.no.length + T.FX.record.length, 'nuovo record: poco dopo suona anche il record');
  if (rec0) S.best.piu = rec0; else delete S.best.piu; T.ui.gm = null;
  // app Android: la vibrazione passa dal telefono, non dal browser
  const ch = []; ctx.Capacitor = { isNativePlatform: () => true, nativePromise: (p, m, o) => { ch.push([p, m, o]); return Promise.resolve({}); } };
  avanti(); b = vib.length; T.sfx('ok'); T.sfx('gol'); T.sfx('record'); delete ctx.Capacitor;
  ok(vib.length === b && JSON.stringify(ch) === JSON.stringify([['Haptics', 'impact', { style: 'LIGHT' }], ['Haptics', 'impact', { style: 'MEDIUM' }], ['Haptics', 'notification', { type: 'SUCCESS' }]]), 'nell’app Android la vibrazione usa il motore del telefono: leggera per le risposte, media per il gol, «riuscito» per il record');
  delete ctx.navigator.vibrate; ok(!/Vibrazione/.test(T.vGioca()) && /Suoni accesi/.test(T.vGioca()) && /vibrazione non è disponibile/.test(T.vAltro()), 'dove il dispositivo non vibra (iPhone) l’interruttore della vibrazione non compare, e Altro lo dice');
  delete ctx.AudioContext; delete store['tactiq-snd']; delete store['tactiq-vib']; T.ui.view = 'gioca'; setNow(Date.now()); }


// 18. Tempo scaduto in «Di che squadra è?»
T.ui.gm = null; T.ui.view = 'g-squadra'; T.vGSquadra(); const Mt = T.ui.gm; setNow(Date.now());
await wait(8400); ok(Mt.ans === '' && /Tempo scaduto/.test(T.vGSquadra()), 'dopo otto secondi senza risposta: tempo scaduto');
await wait(2100); ok(Mt.i === 1 && Mt.ans == null && Mt.score === 0, 'e passa da solo al round successivo');
console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERRORE della prova:', e && e.stack || e); process.exit(1); });
