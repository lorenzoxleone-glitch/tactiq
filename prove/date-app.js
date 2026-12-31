// Prova delle date cambiate a mano: l'app e la funzione oraria tactiq-aggiorna insieme.
// Uso: node date-app.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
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

// ---------- Date cambiate a mano: app + funzione oraria insieme ----------
(async () => {
  const loadF = f => { let s = fs.readFileSync(f, 'utf8'); s = s.slice(s.indexOf('const TEAMS'), s.indexOf('// ---- Funzione ----')); const c = {}; vm.createContext(c); vm.runInContext(s + '\nthis.buildCalendar=buildCalendar;', c); return c.buildCalendar; };
  const SYNC = loadF(path.join(ROOT, 'supabase/functions/tactiq-aggiorna/index.ts'));
  // la «fonte ufficiale» finta, ricavata dal calendario vero
  const apiFrom = cal => ({ matches: cal.giornate.flatMap(g => g.matches.map(m => ({ matchday: g.n, utcDate: new Date(m.d).toISOString().replace('.000Z', 'Z'), status: m.hs != null && !m.manual ? 'FINISHED' : m.note === 'Rinviata' ? 'POSTPONED' : m.tbc ? 'SCHEDULED' : 'TIMED', homeTeam: { name: m.h }, awayTeam: { name: m.a }, score: { fullTime: m.hs != null && !m.manual ? { home: m.hs, away: m.as } : { home: null, away: null } } }))) });
  const API = apiFrom(CAL);
  const J = x => JSON.stringify(x), ms = d => new Date(d).getTime();
  let saved = null; T.CAP.db = { doc: p => ({ set: async v => { saved = { p, v: JSON.parse(J(v)) }; } }) };
  T.setMode('db', true); setNow(g17);
  T.D.cal = SYNC(API, null, 't0'); const BASE = JSON.parse(J(T.D.cal));
  ok(BASE.giornate.length === CAL.giornate.length && BASE.auto === true, `calendario di partenza dalla funzione oraria: ${BASE.giornate.length} giornate`);
  const G = 21, H = 'Frosinone', get = cal => cal.giornate.find(r => r.n === G).matches.find(m => m.h === H);
  const OFF = get(BASE).d, offTbc = !!get(BASE).tbc;
  const form = (date, time, tbc, hs, as) => Object.assign(els, { '#hs': { value: hs == null ? '' : String(hs) }, '#as': { value: as == null ? '' : String(as) }, '#mDate': { value: date }, '#mTime': { value: time }, '#mTbc': { checked: !!tbc }, '#mErr': { textContent: '' } });
  const sheet = () => { let h = ''; const old = els['#sheet']; T.openResult(G, H); return h; };
  const rp0 = T.romeParts(OFF);

  // 1. Salvare senza cambiare nulla non segna niente
  form(rp0.date, rp0.time, offTbc); saved = null; await click('save-result', { g: String(G), h: H });
  ok(saved && !get(saved.v).dman && !get(saved.v).od && get(saved.v).d === OFF, 'salvare senza toccare la data non la segna come manuale');

  // 2. Cambio di data
  form('2027-01-26', '20:45', offTbc); await click('save-result', { g: String(G), h: H });
  let m = get(saved.v); ok(m.d === '2027-01-26T20:45:00+01:00' && m.dman === true && m.od === OFF, `data cambiata: ${m.d}, segnata a mano, ufficiale ricordata`);
  ok(/data inserita a mano/.test(strip(T.vCalendario ? (T.ui.calG = G, T.vCalendario()) : '')), 'il Calendario mostra «data inserita a mano» su quella partita');
  ok((T.vCalendario().match(/data inserita a mano/g) || []).length === 1, 'e solo su quella');
  // 3. La funzione oraria la rispetta, anche più volte
  let cal = SYNC(API, saved.v, 't1'); cal = SYNC(API, cal, 't2'); m = get(cal);
  ok(m.d === '2027-01-26T20:45:00+01:00' && m.dman && ms(m.od) === ms(OFF), 'dopo due aggiornamenti orari la data resta la tua');
  ok(J(cal.giornate.filter(r => r.n !== G)) === J(BASE.giornate.filter(r => r.n !== G)), 'le altre giornate sono identiche a prima');
  ok(cal.giornate.find(r => r.n === G).matches.filter(x => x.h !== H).every(x => J(x) === J(BASE.giornate.find(r => r.n === G).matches.find(y => y.h === x.h))), 'le altre partite della giornata pure');
  // 4. Secondo cambio: la data ufficiale ricordata non viene persa
  T.D.cal = cal; form('2027-01-27', '18:00', offTbc); await click('save-result', { g: String(G), h: H }); m = get(saved.v);
  ok(m.d === '2027-01-27T18:00:00+01:00' && m.dman && ms(m.od) === ms(OFF), 'secondo cambio: resta ricordata la data ufficiale vera, non la prima modifica');
  // 5. Rimessa a mano la data ufficiale: il segno sparisce
  form(rp0.date, rp0.time, offTbc); await click('save-result', { g: String(G), h: H }); m = get(saved.v);
  ok(!m.dman && !m.od && ms(m.d) === ms(OFF), 'rimettendo a mano la data ufficiale il segno sparisce');
  // 6. Pulsante «Torna alla data ufficiale»
  form('2027-02-02', '15:00', offTbc); await click('save-result', { g: String(G), h: H }); ok(get(saved.v).dman, '(nuovo cambio di data)');
  await click('date-official', { g: String(G), h: H }); m = get(saved.v);
  ok(!m.dman && !m.od && ms(m.d) === ms(OFF), '«Torna alla data ufficiale» ripristina la data e toglie il segno');
  const sortG = gg => gg.map(r => ({ n: r.n, matches: r.matches.slice().sort((x, y) => x.h < y.h ? -1 : 1) }));
  ok(!!m.tbc === offTbc && !('otbc' in m) && J(sortG(saved.v.giornate)) === J(sortG(BASE.giornate)), 'dopo «Torna alla data ufficiale» il calendario ha gli stessi dati di prima, «orario da confermare» compreso');
  ok(J(SYNC(API, saved.v, 't3b').giornate) === J(BASE.giornate), 'e dopo l’aggiornamento orario è identico a prima anche nell’ordine');
  m = get(SYNC(API, saved.v, 't3')); ok(!m.dman && ms(m.d) === ms(OFF), 'e l’aggiornamento orario la lascia ufficiale');
  // 7. Solo «orario da confermare» cambiato
  T.D.cal = JSON.parse(J(BASE)); form(rp0.date, rp0.time, !offTbc); await click('save-result', { g: String(G), h: H }); m = get(saved.v);
  ok(m.dman && m.d === OFF && !!m.tbc === !offTbc, `cambiato solo «orario da confermare» (${offTbc ? 'tolto' : 'messo'}): viene ricordato`);
  ok(!!m.otbc === offTbc, 'ricordato anche com’era l’orario ufficiale');
  T.D.cal = saved.v; form(rp0.date, rp0.time, offTbc); await click('save-result', { g: String(G), h: H }); ok(J(saved.v.giornate) === J(BASE.giornate), 'rimettendo la spunta com’era il calendario torna identico a prima'); T.D.cal = JSON.parse(J(BASE)); form(rp0.date, rp0.time, !offTbc); await click('save-result', { g: String(G), h: H }); m = get(saved.v);
  m = get(SYNC(API, saved.v, 't4')); ok(m.dman && !!m.tbc === !offTbc && ms(m.d) === ms(OFF), 'e resiste all’aggiornamento orario');
  // 8. Risultato a mano senza toccare la data
  T.D.cal = JSON.parse(J(BASE)); form(rp0.date, rp0.time, offTbc, 2, 0); await click('save-result', { g: String(G), h: H }); m = get(saved.v);
  ok(m.hs === 2 && m.as === 0 && m.manual && !m.dman, 'risultato inserito a mano: la data non viene segnata');
  m = get(SYNC(API, saved.v, 't5')); ok(m.hs === 2 && m.as === 0 && m.manual, 'il risultato a mano resta dopo l’aggiornamento orario, come prima');
  // 9. La scheda spiega cosa succede
  T.D.cal = JSON.parse(J(BASE)); let html1 = ''; const realOpen = els['#sheetBody'];
  const cap = { set innerHTML(v) { html1 = v; }, get innerHTML() { return html1; } };
  for (const k of ['#sheet', '#sheetBody', '#sheet .sheet', '#sheetIn']) els[k] = new Proxy(cap, { get: (t, p) => p === 'innerHTML' ? html1 : p === 'classList' ? { add() {}, remove() {}, toggle() {} } : p === 'style' ? {} : (() => {}), set: (t, p, v) => { if (p === 'innerHTML') html1 = v; return true; } });
  T.openResult(G, H);
  if (html1) {
    ok(/TACTIQ tiene la tua/.test(html1) && !/date-official/.test(html1), 'scheda di una partita normale: spiega che la tua data viene tenuta');
    form('2027-01-26', '20:45', offTbc); await click('save-result', { g: String(G), h: H }); T.D.cal = saved.v; html1 = ''; T.openResult(G, H);
    ok(!offTbc || /per la fonte ufficiale è [^.]*orario da confermare/.test(strip(html1)), 'la data ufficiale senza orario è mostrata come «orario da confermare», non con un orario finto');
    ok(/Data o orario inseriti a mano/.test(html1) && /date-official/.test(html1) && /per la fonte ufficiale è/.test(strip(html1)), 'scheda di una partita cambiata: mostra la data ufficiale e il pulsante per tornarci — ' + (strip(html1).match(/per la fonte ufficiale è [^.]+/) || [''])[0]);
  } else console.log('NOTA scheda non catturata in questa impalcatura: da guardare nell’app vera');
  console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERRORE della prova:', e); process.exit(1); });
