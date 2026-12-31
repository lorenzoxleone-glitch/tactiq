// Prova della sezione «Gioca»: i 21 giochi, la sfida e il calciatore del giorno, i rigori, i record.
// Uso: node giochi.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], CALF = process.argv[4], MODE_ = process.argv[5] || 'classic';
const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
if (!src.includes(tail)) throw new Error('coda dello script non trovata');
src = src.replace(tail, 'globalThis.__T={VIEWS,GAMES,STORIA,GS,dailyPlayer,vfBuild,gday,gpool,allTeams,rigToday,pronKey,pronScore,gStreak,vGioca,vGGiorno,vGVf,vGPron,vGPiu,vGCosta,vGIntruso,vGSquadra,vGRigori,vGNumero,vGOrdine,vGTop5,vGAna,vGContro,vGFinita,vGStoria,vGSchieri,vGPunizione,vGMemory,vGLettere,vGMercato,vGRiflessi,GMETA,GDAILY,GICO,GFILT,rigBall,rigGlove,teamInfo,gfm,render,checkUpdate,updBar,D,ui,E,CAP,currentLineup,topXI,vChiGioca,vFormazione,vDashboard,vTattica,vAnalisi,vCalendario,vAdmin,vGuida,vRosa,vCalciatore,dataNotes,confCount,romeOffset,romeParts,openResult,LP,playedRounds,selectedRound,currentRound,rounds,roster,team,EXC,setMode:(m,o)=>{MODE=m;IS_OWNER=o;}};\n})();');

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
ok(V.length === 22, 'la sezione ha 21 giochi più la pagina iniziale');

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
    { const oc = T.teamInfo(M.opp), bMe = T.rigBall('#FFFFFF', 'var(--accent)'), bOp = T.rigBall(oc.c1, oc.c2), gMe = T.rigGlove('var(--accent)', '#FFFFFF'), gOp = T.rigGlove(oc.c1, oc.c2), cnt = (x, y) => x.split(y).length - 1, mio = M.turn === 'shoot';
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

// 8. Il numero giusto
T.ui.gm = null; T.ui.view = 'g-numero'; h = T.vGNumero(); let I = T.ui.gm.items;
ok(I.length === 10 && I.every(q => q.opts.length === 4 && q.opts.includes(String(q.v)) && q.opts.every((o, j) => j === 0 || +o === +q.opts[j - 1] + 1) && +q.opts[0] >= 0) && !bad(h), 'Il numero giusto: dieci domande, quattro numeri vicini, quello vero c’è sempre');
ok(I.every(q => { const p = q.p; return [p.qa, p.st && p.st.gf, p.st && p.st.ass, p.st && p.st.pv, p.st && p.st.amm].includes(q.v); }), 'il numero vero corrisponde ai dati del calciatore');
for (let i = 0; i < 10; i++) { const q = I[i]; await act('mc', { v: i === 0 ? q.opts.find(o => o !== String(q.v)) : String(q.v) }); const hh = T.vGNumero(); if (bad(hh) || !noWord(hh)) fail++; await act('next'); }
ok(T.ui.gm.done && T.ui.gm.score === 9 && T.GS().best.numero === 9, 'nove su dieci, record salvato');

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
h = T.vGTop5(); ok(M5.done && M5.score === 0 && M5.q.list.every(x => h.includes(x.n)) && (h.match(/gbtn no/g) || []).length === 5, 'tre errori: partita finita, e la classifica viene svelata');

// 11. Anagramma
T.ui.gm = null; T.ui.view = 'g-anagramma'; h = T.vGAna(); I = T.ui.gm.items;
ok(I.length === 8 && I.every(q => q.tiles.slice().sort().join('') === q.w.split('').sort().join('') && q.tiles.join('') !== q.w && q.w.length >= 5) && !I.some(q => h.includes('>' + q.w + '<')) && !bad(h), 'Anagramma: otto cognomi, lettere mescolate e mai già in ordine');
const scrivi = async (q, giusto) => { const used = new Set(); const w = giusto ? q.w : q.w.split('').reverse().join(''); for (const ch of w) { const j = q.tiles.findIndex((t, k) => t === ch && !used.has(k)); used.add(j); await act('ana-l', { j: String(j) }); } };
await scrivi(I[0], true); ok(T.ui.gm.ans === 'ok' && T.ui.gm.score === 2 && /aslots ok/.test(T.vGAna()), 'cognome giusto: caselle verdi, 2 punti'); await act('next');
await act('ana-hint'); ok(T.vGAna().includes(I[1].p.t), 'l’indizio mostra la squadra'); await scrivi(I[1], true); ok(T.ui.gm.score === 3, 'con l’indizio vale 1 punto'); await act('next');
if (I[2].w !== I[2].w.split('').reverse().join('')) { await scrivi(I[2], false); ok(T.ui.gm.bad && !T.ui.gm.ans && /aslots no/.test(T.vGAna()), 'cognome sbagliato: caselle rosse, si può riprovare'); await act('ana-del'); ok(T.ui.gm.pick.length === 0, 'e le caselle si svuotano'); }
await act('ana-skip'); h = T.vGAna(); ok(T.ui.gm.ans === 'no' && I[2].w.split('').every(ch => h.includes('<span>' + ch + '</span>')), '«Non lo so» mostra la risposta'); await act('next');
for (let i = 3; i < 8; i++) { await scrivi(I[i], true); await act('next'); } ok(T.ui.gm.done && T.ui.gm.score === 13 && T.GS().best.ana === 13 && /13\/16/.test(T.vGAna()), 'fine partita: 13 su 16');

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
T.ui.gm = null; T.vGNumero(); const nN = T.ui.gm.items.length; T.ui.gm = null; T.vGOrdine(); const nO = T.ui.gm.items.length; T.ui.gm = null; T.vGIntruso(); const nI = T.ui.gm.items.length; T.ui.gm = null; T.vGTop5(); const nT = !!T.ui.gm.q;
ok(nN === 10 && nO === 8 && nI === 10 && nT, 'numero giusto, ordine, intruso e primi cinque funzionano con le sole quotazioni');
T.ui.gm = null; ok(/abbastanza partite giocate/.test(T.vGFinita()), '«Com’è finita?» spiega che servono partite giocate');
T.D.listone = { players: [], updatedAt: 'vuoto', src: {} }; T.EXC.clear();
rotti = V.filter(v => { T.ui.gm = null; T.ui.view = v; try { return bad(T.VIEWS[v]()); } catch (e) { console.log(v, e.message); return true; } });
ok(rotti.length === 0, 'senza listone nessuna schermata si rompe' + (rotti.length ? ': ' + rotti : ''));
T.D.listone = salvaL; T.D.cal = salvaC; T.EXC.clear();

// 19. Tessere: tutti i giochi insieme, ognuno con disegno e tipo di gioco
T.ui.gm = null; T.ui.view = 'gioca'; T.ui.gf = ''; h = T.vGioca();
const tess = x => x.match(/<a class="gtile[\s\S]*?<\/a>/g) || [];
let ts = tess(h); const ids = V.filter(v => v !== 'gioca');
ok(ts.length === 21 && ids.every(id => ts.filter(t => t.includes('href="#' + id + '"')).length === 1) && !/<h2|<h3/.test(h), 'i 21 giochi stanno in un’unica griglia, senza gruppi separati');
ok(ts.every(t => /<svg class="gico"[^>]*>.{40,}<\/svg>/.test(t) && /<span class="gtag">[^<]{3,}<\/span>/.test(t)) && ids.every(id => T.GMETA[id] && T.GICO[T.GMETA[id][0]] && /^[qpa]$/.test(T.GMETA[id][2])), 'ogni tessera ha il suo disegno e l’etichetta con il tipo di gioco');
ok(new Set(ids.map(id => T.GICO[T.GMETA[id][0]])).size === 21, 'i 21 disegni sono tutti diversi');
ok(ts.slice(0, 4).every(t => /Ogni giorno/.test(t) && / day/.test(t)) && ts.slice(4).every(t => !/Ogni giorno/.test(t)) && T.GDAILY.length === 4, 'i quattro giochi del giorno sono in cima e si riconoscono');
ok(/Record: 7 mosse/.test(h) && /Giro: \d+ su 20/.test(h), 'le tessere mostrano record e avanzamento');
{ const n = {}; for (const f of T.GFILT) { await act('filt', { v: f[0] }); const x = T.vGioca(); n[f[0]] = tess(x).length; if ((x.match(/aria-pressed="true"/g) || []).length !== 1) n.err = 1; }
  ok(!n.err && n[''] === 21 && n.g === 4 && n.q > 0 && n.p > 0 && n.a > 0 && n.q + n.p + n.a === 17, 'i filtri mostrano: tutti 21, ogni giorno ' + n.g + ', quiz ' + n.q + ', parole e nomi ' + n.p + ', abilità ' + n.a);
  await act('filt', { v: 'boh' }); ok(tess(T.vGioca()).length === 21, 'un filtro sconosciuto mostra tutto'); await act('filt', { v: '' }); }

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

// 21. Mercato lampo
T.ui.gm = null; T.ui.view = 'g-mercato'; h = T.vGMercato(); const MK = T.ui.gm;
{ let giusti = 0; for (const q of MK.items) { let best = -1, n = 0; for (let a = 0; a < 4; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 6; c++) { const tr = [q.ps[a], q.ps[b], q.ps[c]]; if (tr.reduce((x, p) => x + p.qa, 0) > q.B) continue; n++; best = Math.max(best, tr.reduce((x, p) => x + T.gfm(p), 0)); }
    const bi = q.ps.filter(p => q.best.ids.includes(String(p.id))); if (q.ps.length === 6 && n >= 4 && n <= 16 && bi.length === 3 && bi.reduce((x, p) => x + p.qa, 0) <= q.B && Math.abs(best - q.best.v) < 1e-6) giusti++; }
  ok(MK.items.length === 5 && giusti === 5 && !bad(h), 'Mercato lampo: cinque round, il trio migliore indicato è davvero il migliore che ci si può permettere'); }
ok(!/fantamedia ·/.test(h) && /disabled>Conferma|disabled >Conferma/.test(h.replace(/\s+>/g, '>')) , 'prima della conferma si vedono solo i crediti e il pulsante è spento');
{ const q = MK.items[0]; for (const id of q.best.ids) await act('mk', { id }); const altro = q.ps.find(p => !q.best.ids.includes(String(p.id)));
  await act('mk', { id: String(altro.id) }); ok(MK.sel.length === 3 && !MK.sel.includes(String(altro.id)), 'non se ne possono scegliere più di tre');
  await act('mk-ok'); const x = T.vGMercato(); ok(MK.ans && MK.pts === 3 && MK.score === 3 && (x.match(/gbtn col ok/g) || []).length === 3 && /fantamedia ·/.test(x), 'il trio migliore vale 3 punti e viene mostrato in verde con le fantamedie');
  await act('mk', { id: String(altro.id) }); await act('mk-ok'); ok(MK.score === 3 && MK.sel.length === 3, 'dopo la conferma non si può più cambiare'); await act('next'); }
{ const q = MK.items[1], cari = q.ps.slice().sort((a, b) => b.qa - a.qa).slice(0, 3); ok(MK.i === 1 && MK.sel.length === 0 && !MK.ans, 'il round successivo riparte da zero');
  for (const p of cari) await act('mk', { id: String(p.id) }); const sfora = cari.reduce((x, p) => x + p.qa, 0) > q.B; await act('mk-ok');
  ok(sfora && !MK.ans && /color:var\(--bad\)/.test(T.vGMercato()), 'i tre più cari sforano i crediti: conferma rifiutata e cifra in rosso');
  for (const p of cari) await act('mk', { id: String(p.id) });
  let peggio = null; for (let a = 0; a < 4; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 6; c++) { const tr = [q.ps[a], q.ps[b], q.ps[c]]; if (tr.reduce((x, p) => x + p.qa, 0) > q.B) continue; const v = tr.reduce((x, p) => x + T.gfm(p), 0); if (!peggio || v < peggio.v) peggio = { v, tr }; }
  for (const p of peggio.tr) await act('mk', { id: String(p.id) }); await act('mk-ok'); const d = q.best.v - peggio.v, att = d < 1e-9 ? 3 : d <= .5 ? 2 : d <= 1.5 ? 1 : 0;
  ok(MK.ans && MK.pts === att && MK.score === 3 + att, 'il trio peggiore (distacco ' + d.toFixed(2) + ') vale ' + att + ' punti'); await act('next'); }
for (let i = 2; i < 5; i++) { for (const id of MK.items[i].best.ids) await act('mk', { id }); await act('mk-ok'); await act('next'); }
ok(MK.done && MK.score >= 12 && MK.score <= 15 && T.GS().best.mercato === MK.score && T.vGMercato().includes(MK.score + '/15'), 'fine partita: ' + MK.score + ' su 15 e record salvato');
{ const sl = T.D.listone; T.D.listone = { players: players.map(p => Object.assign({}, p, { st: null })), updatedAt: 'senza statistiche', src: {} }; T.ui.gm = null; const x = T.vGMercato(); ok(/servono le statistiche/.test(x) && !bad(x), 'senza statistiche il gioco lo spiega invece di rompersi'); T.D.listone = sl; T.ui.gm = null; }

// 22. Riflessi
T.ui.gm = null; T.ui.view = 'g-riflessi'; setNow(day0); h = T.vGRiflessi(); let MRf = T.ui.gm;
ok(/data-a="rf-go"/.test(h) && !/data-a="rf"/.test(h) && !MRf.on, 'Riflessi: si parte solo toccando «Via»');
await act('rf', { j: '0' }); ok(MRf.score === 0 && !MRf.on, 'prima del via i tocchi non contano');
await act('rf-go'); h = T.vGRiflessi(); ok(MRf.on && MRf.pos >= 0 && MRf.pos < 9 && (h.match(/data-a="rf"/g) || []).length === 9 && (h.match(/<svg class="rgi"/g) || []).length === 1 && !bad(h), 'nove caselle e un solo pallone');
{ let p0 = MRf.pos; await act('rf', { j: String(p0) }); ok(MRf.score === 1 && MRf.pos !== p0, 'pallone preso: un punto e il pallone si sposta');
  await act('rf', { j: String((MRf.pos + 1) % 9) }); ok(MRf.score === 0 && MRf.miss && /rfx no/.test(T.vGRiflessi()), 'tocco a vuoto: un punto in meno e bordo rosso');
  await act('rf', { j: String((MRf.pos + 1) % 9) }); ok(MRf.score === 0, 'il punteggio non scende sotto zero');
  for (let i = 0; i < 3; i++) await act('rf', { j: String(MRf.pos) }); ok(MRf.score === 3 && !MRf.miss, 'tre palloni di fila: 3');
  p0 = MRf.pos; await wait(1300); ok(MRf.pos !== p0 && MRf.score === 3, 'se non lo tocchi, il pallone si sposta da solo'); }
setNow(day0 + 20500); await act('rf', { j: String(MRf.pos) }); ok(MRf.score === 3, 'a tempo scaduto i tocchi non contano');
await wait(1300); ok(MRf.done && T.GS().best.riflessi === 3 && /Nuovo record/.test(T.vGRiflessi()) && /Record: 3 palloni/.test(T.vGioca()), 'dopo venti secondi la partita finisce da sola e salva il record');
await act('again'); MRf = T.ui.gm; ok(MRf && !MRf.on && !MRf.done && /Il tuo record: 3/.test(T.vGRiflessi()), '«Gioca ancora» riparte dall’inizio');
await act('rf-go'); T.ui.view = 'gioca'; { const p0 = MRf.pos; await wait(1300); ok(MRf.pos === p0 && !MRf.done, 'uscendo dal gioco il pallone si ferma'); } T.ui.gm = null; setNow(day0);

// 23. Avviso di nuova versione
{ const box = o => new Proxy(o, { get: (t, k) => k in t ? t[k] : elem(), set: (t, k, v) => { t[k] = v; return true; } });
  const app = box({ innerHTML: '' }), wrap = box({ hidden: true }), body = box({ innerHTML: '' }); els['#app'] = app; els['#sheetWrap'] = wrap; els['#sheetBody'] = body;
  let chiamate = 0, tag = 'v1.0.9', rete = true; ctx.TACTIQ_VERSION = '1.0.7'; ctx.TACTIQ_CONFIG.githubRepo = 'prova/tactiq';
  ctx.fetch = async () => { chiamate++; if (!rete) throw new Error('rete'); return { ok: true, json: async () => ({ tag_name: tag, html_url: 'https://example.org/pagina', assets: [{ name: 'tactiq.apk', browser_download_url: 'https://example.org/tactiq.apk' }] }) }; };
  T.ui.view = 'dashboard'; T.ui.update = null; await T.checkUpdate(); ok(chiamate === 0 && !T.ui.update, 'fuori dall’app Android (web app) nessun controllo: si aggiorna da sola');
  ctx.Capacitor = { isNativePlatform: () => true }; rete = false; await T.checkUpdate(); ok(chiamate === 1 && !T.ui.update, 'senza rete nessun avviso e nessun errore');
  rete = true; await T.checkUpdate(); ok(chiamate === 1, 'dopo un tentativo fallito non insiste subito'); setNow(day0 + 11 * 60e3); await T.checkUpdate();
  ok(chiamate === 2 && T.ui.update && T.ui.update.tag === 'v1.0.9' && T.ui.update.url === 'https://example.org/tactiq.apk', 'dopo dieci minuti riprova e trova la 1.0.9');
  ok(/class="updbar"/.test(app.innerHTML) && /versione 1\.0\.9/.test(app.innerHTML) && app.innerHTML.indexOf('updbar') < app.innerHTML.indexOf('<h1'), 'barra verde in cima alla pagina, prima del titolo');
  ok(wrap.hidden === false && /nuova versione/.test(body.innerHTML) && /1\.0\.9/.test(body.innerHTML) && /Tu hai la 1\.0\.7/.test(body.innerHTML) && /href="https:\/\/example\.org\/tactiq\.apk"/.test(body.innerHTML) && store['tactiq-upd'] === 'v1.0.9', 'si apre la scheda che spiega come aggiornare');
  wrap.hidden = true; body.innerHTML = ''; let barre = 0; for (const v of ['dashboard', 'tattica', 'rosa', 'statistiche', 'gioca', 'altro', 'calendario', 'guida']) { if (!T.VIEWS[v]) continue; T.ui.view = v; T.render(); if ((app.innerHTML.match(/class="updbar"/g) || []).length === 1) barre++; else console.log('     senza barra:', v); }
  ok(barre >= 7 && wrap.hidden === true, 'la barra resta su tutte le pagine principali (' + barre + ' controllate) e la scheda non si riapre da sola');
  T.ui.view = 'g-riflessi'; T.ui.gm = null; T.render(); ok(!/updbar/.test(app.innerHTML), 'durante una partita la barra non disturba'); T.ui.gm = null;
  T.ui.view = 'login'; T.render(); ok(!/updbar/.test(app.innerHTML), 'nemmeno nella pagina di accesso');
  T.ui.view = 'dashboard'; await T.checkUpdate(); ok(chiamate === 2, 'non ricontrolla a ogni ritorno nell’app'); setNow(day0 + 4 * 3600e3); await T.checkUpdate(); ok(chiamate === 3 && wrap.hidden === true, 'dopo tre ore ricontrolla, ma la scheda della stessa versione non torna');
  tag = 'v1.0.10'; setNow(day0 + 8 * 3600e3); await T.checkUpdate(); ok(T.ui.update.tag === 'v1.0.10' && wrap.hidden === false && /1\.0\.10/.test(body.innerHTML), 'con una versione ancora più nuova la scheda torna una volta');
  tag = 'v1.0.7'; T.ui.update = null; wrap.hidden = true; setNow(day0 + 12 * 3600e3); await T.checkUpdate(); T.render(); ok(!T.ui.update && !/updbar/.test(app.innerHTML), 'con l’app già aggiornata nessun avviso');
  delete els['#app']; delete els['#sheetWrap']; delete els['#sheetBody']; delete ctx.Capacitor; T.ui.update = null; T.ui.view = 'gioca'; setNow(day0); }

// 18. Tempo scaduto in «Di che squadra è?»
T.ui.gm = null; T.ui.view = 'g-squadra'; T.vGSquadra(); const Mt = T.ui.gm; setNow(Date.now());
await wait(8400); ok(Mt.ans === '' && /Tempo scaduto/.test(T.vGSquadra()), 'dopo otto secondi senza risposta: tempo scaduto');
await wait(2100); ok(Mt.i === 1 && Mt.ans == null && Mt.score === 0, 'e passa da solo al round successivo');
console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERRORE della prova:', e && e.stack || e); process.exit(1); });
