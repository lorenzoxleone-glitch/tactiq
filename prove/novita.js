// Prova di «Chi gioca», avvisi sui dati vecchi, modifica di data, ora e risultato delle partite.
// Uso: node novita.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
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

// ---------- 1. Scelte «Chi gioca» ----------
setNow(g17); T.EXC.clear();
const g = T.selectedRound(); ok(g && g.n === 17, `giornata selezionata ${g && g.n} (attesa 17)`);
const L0 = T.currentLineup(); const ids0 = L0.assign.map(p => p.id);
console.log(`     formazione di partenza ${L0.key}: ${L0.total.toFixed(1)} punti attesi`);
const star = L0.assign.slice().sort((a, b) => T.E(b).sel - T.E(a).sel)[0];
const benchP = L0.bench.find(p => p.r === star.r && T.E(p).play > 0);
await0();
async function await0() {
  await click('conf', { id: star.id, v: 'out' });
  ok(tm().roster.find(e => e.pid === star.id).conf.v === 'out' && tm().roster.find(e => e.pid === star.id).conf.g === 17, `${star.n} segnato «fuori» per la giornata 17`);
  let L = T.currentLineup();
  ok(!L.assign.some(p => p.id === star.id) && L.missing === 0, `${star.n} non è più in formazione e non ci sono buchi`);
  ok(L.total < L0.total, `i punti attesi scendono (${L0.total.toFixed(1)} → ${L.total.toFixed(1)})`);
  ok(T.E(T.roster().find(p => p.id === star.id)).play === 0, 'titolarità a zero per chi è «fuori»');

  await click('conf', { id: star.id, v: 'out' });
  ok(!tm().roster.find(e => e.pid === star.id).conf, 'toccando di nuovo la stessa scelta si toglie');
  L = T.currentLineup(); ok(L.assign.map(p => p.id).join() === ids0.join() && Math.abs(L.total - L0.total) < 1e-9, 'la formazione torna identica a prima');

  // Una riserva segnata titolare sale; un titolare segnato «panchina» esce
  const before = T.E(T.roster().find(p => p.id === benchP.id)).play;
  await click('conf', { id: benchP.id, v: 'tit' });
  const after = T.E(T.roster().find(p => p.id === benchP.id)); ok(after.play === .95 && Math.abs(after.est - before) < 1e-9, `${benchP.n}: titolarità ${Math.round(before * 100)}% → 95% con «titolare», la stima automatica resta ${Math.round(after.est * 100)}%`);
  await click('conf', { id: star.id, v: 'panc' });
  L = T.currentLineup(); ok(!L.assign.some(p => p.id === star.id), `${star.n} segnato «panchina» esce dalla formazione`);
  ok(T.confCount().done === 2 && T.confCount().n === 25, 'conteggio «2 di 25 segnati»');
  await click('conf', { id: star.id, v: 'ball' });
  ok(T.E(T.roster().find(p => p.id === star.id)).play === .55, '«ballottaggio» = 55%');

  // Un infortunato dal bollettino segnato titolare torna schierabile
  const inj = T.roster().find(p => p.status === 'infortunato' || p.status === 'squalificato');
  if (inj) { await click('conf', { id: inj.id, v: 'tit' }); ok(T.E(T.roster().find(p => p.id === inj.id)).play === .95, `${inj.n} (bollettino: ${inj.status}) segnato titolare: la tua scelta vince`); await click('conf', { id: inj.id, v: 'tit' }); }
  else console.log('     (nessun infortunato in rosa: caso non provato)');

  // Le scelte valgono solo per la loro giornata
  T.ui.giornata = 18; T.EXC.clear();
  ok(T.confCount().done === 0, 'alla giornata 18 le scelte della 17 non valgono');
  const h18 = T.vChiGioca(); ok(!/aria-pressed="true"/.test(h18), 'schermata «Chi gioca» della 18 senza scelte attive');
  T.ui.giornata = 17; T.EXC.clear();
  ok(T.confCount().done === 2, 'tornando alla 17 le scelte ci sono ancora');

  // Schermate
  const hc = T.vChiGioca();
  ok((hc.match(/class="cg"/g) || []).length === 25 && (hc.match(/data-act="conf"/g) || []).length === 100, '«Chi gioca» mostra 25 calciatori con 4 scelte ciascuno');
  ok((hc.match(/aria-pressed="true"/g) || []).length === 2, 'due scelte evidenziate');
  const views = { chigioca: hc, formazione: T.vFormazione(), dashboard: T.vDashboard(), tattica: T.vTattica(), analisi: T.vAnalisi(), rosa: T.vRosa(), guida: T.vGuida(), calendario: T.vCalendario() };
  for (const [k, v] of Object.entries(views)) ok(!/undefined|NaN|\[object/.test(v.replace(/<svg[\s\S]*?<\/svg>/g, '')), `schermata ${k} senza testi sospetti`);
  ok(/Chi gioca: 2 di 25 segnati/.test(views.formazione), 'pulsante «Chi gioca: 2 di 25 segnati» nella formazione');
  ok(/ballottaggio<\/span>/.test(views.rosa + views.formazione + views.dashboard), 'l\'etichetta «ballottaggio» compare accanto al calciatore');

  await click('conf-clear', {});
  ok(T.confCount().done === 0 && Math.abs(T.currentLineup().total - L0.total) < 1e-9, '«Azzera le scelte» riporta tutto come prima');

  // ---------- 2. Avvisi sui dati vecchi ----------
  const note = () => strip(T.dataNotes());
  console.log('\n     avviso oggi:', note());
  ok(/ferme alla giornata 12, ma se ne sono giocate 16/.test(note()), 'oggi: statistiche alla 12 con 16 giornate giocate → avviso');
  ok(/amministratore/.test(note()), 'utente normale: «deve aggiornarle l\'amministratore»');
  T.setMode('db', true); ok(/Carica il file aggiornato/.test(note()), 'amministratore: invito a caricare il file'); T.setMode('local', false);
  // Statistiche aggiornate alla 16: nessun avviso
  const savePv = players.map(p => p.st && p.st.pv); const top = players.find(p => p.st && p.st.pv === 12);
  top.st.pv = 16; ok(note() === '', 'statistiche alla 16 e prossima giornata 17 → nessun avviso'); top.st.pv = 12;
  // Statistiche indietro di una giornata: tolleranza di due giorni e mezzo
  top.st.pv = 15; const end16 = Math.max(...T.rounds().find(r => r.n === 16).matches.map(m => new Date(m.d).getTime()));
  setNow(end16 + 24 * 3600e3); ok(note() === '', 'un giorno dopo la 16ª, statistiche alla 15 → ancora nessun avviso');
  setNow(end16 + 72 * 3600e3); ok(/ferme alla giornata 15/.test(note()), 'tre giorni dopo → avviso'); top.st.pv = 12;
  // Calendario finito
  T.D.cal.giornate = T.D.cal.giornate.filter(r => r.n <= 16); setNow(g17); T.EXC.clear();
  console.log('     avviso con calendario fermo alla 16:', note());
  ok(/arriva solo alla giornata 16/.test(note()) && /ferme alla giornata 12/.test(note()), 'calendario fermo alla 16 → due avvisi');
  ok(!/undefined|NaN/.test(T.vDashboard() + T.vTattica() + T.vChiGioca()), 'schermate senza errori anche con il calendario finito');
  T.D.cal = JSON.parse(JSON.stringify(CAL)); T.EXC.clear();

  // ---------- 3. Data e ora delle partite ----------
  ok(T.romeOffset('2027-01-24', '18:00') === '+01:00' && T.romeOffset('2027-04-18', '15:00') === '+02:00', 'fuso: gennaio +01:00, aprile +02:00');
  ok(T.romeOffset('2027-03-28', '12:30') === '+02:00' && T.romeOffset('2027-03-27', '20:45') === '+01:00', 'cambio dell\'ora: 27 marzo +01:00, 28 marzo +02:00');
  ok(T.romeOffset('2027-10-30', '20:45') === '+02:00' && T.romeOffset('2027-10-31', '12:30') === '+01:00', 'ritorno all\'ora solare: 30 ottobre +02:00, 31 ottobre +01:00');
  const rp = T.romeParts('2027-01-24T18:00:00+01:00'); ok(rp.date === '2027-01-24' && rp.time === '18:00', `lettura dell'ora italiana: ${rp.date} ${rp.time}`);
  const rp2 = T.romeParts('2027-05-23T20:45:00+02:00'); ok(rp2.date === '2027-05-23' && rp2.time === '20:45', `lettura con ora legale: ${rp2.date} ${rp2.time}`);

  let saved = null; T.CAP.db = { doc: p => ({ set: async v => { saved = { p, v: JSON.parse(JSON.stringify(v)) }; } }) };
  const m0 = CAL.giornate.find(r => r.n === 21).matches.find(m => m.h === 'Frosinone');
  ok(m0.tbc === true, 'Frosinone-Milan parte con «orario da confermare»');
  // Solo conferma dell'orario, senza toccare la data
  Object.assign(els, { '#hs': { value: '' }, '#as': { value: '' }, '#mDate': { value: '2027-01-24' }, '#mTime': { value: '18:00' }, '#mTbc': { checked: false }, '#mErr': { textContent: '' } });
  await click('save-result', { g: '21', h: 'Frosinone' });
  let m1 = saved && saved.v.giornate.find(r => r.n === 21).matches.find(m => m.h === 'Frosinone');
  ok(saved && saved.p === 'calendario/serie-a-2026-27' && m1.d === m0.d && !('tbc' in m1) && m1.hs == null, 'tolto «da confermare»: data invariata, nessun risultato');
  // Spostamento alle 18:30 con risultato
  Object.assign(els, { '#hs': { value: '1' }, '#as': { value: '2' }, '#mDate': { value: '2027-01-24' }, '#mTime': { value: '18:30' }, '#mTbc': { checked: false } });
  await click('save-result', { g: '21', h: 'Frosinone' });
  m1 = saved.v.giornate.find(r => r.n === 21).matches.find(m => m.h === 'Frosinone');
  ok(m1.d === '2027-01-24T18:30:00+01:00' && m1.hs === 1 && m1.as === 2, `spostata: ${m1.d}, risultato ${m1.hs}-${m1.as}`);
  ok(saved.v.giornate.length === CAL.giornate.length && saved.v.giornate.every(r => r.matches.length === 10), 'le altre giornate non cambiano');
  // Data mancante: non salva
  saved = null; Object.assign(els, { '#mDate': { value: '' }, '#mErr': { textContent: '' } });
  await click('save-result', { g: '21', h: 'Frosinone' });
  ok(saved === null && /data e ora/.test(els['#mErr'].textContent), 'senza data non salva e lo dice');

  // Anteprime
  T.D.cal = JSON.parse(JSON.stringify(CAL)); T.EXC.clear();
  await click('conf', { id: star.id, v: 'ball' }); await click('conf', { id: benchP.id, v: 'tit' }); await click('conf', { id: L0.assign[3].id, v: 'out' });
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>') + 8);
  const pv = { chigioca: T.vChiGioca(), dashboard: T.vDashboard(), tattica: T.vTattica(), formazione: T.vFormazione() };
  T.setMode('db', true); let sheet = ''; els['#sheetBody'] = { set innerHTML(v) { if (v) sheet = v; }, querySelector: () => null }; els['#sheetWrap'] = {};
  T.ui.calG = 21; pv.calendario = T.vCalendario(); T.openResult(21, 'Frosinone'); pv.partita = `<div class="panel">${sheet}</div>`;
  for (const [k, v] of Object.entries(pv)) fs.writeFileSync(path.join(OUT, `nuovo-${k}.html`), `<!DOCTYPE html><html lang="it" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${style}</head><body class="notabs"><main id="app" class="wrap" style="max-width:520px;margin:0 auto;padding:16px">${v}</main></body></html>`);
  console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati');
  process.exit(fail ? 1 : 0);
}
