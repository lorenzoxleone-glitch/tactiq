// Prova del caricamento in blocco degli indisponibili: file Excel veri (creati qui con la stessa libreria dell'app),
// CSV ed elenco incollato. Uso: node indisponibili.js <cartella tactiq> <cartella out>
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3];
const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
src = src.replace(tail, 'globalThis.__T={D,ui,E,CAP,LP,EXC,parseInjText,parseInjFile,injPrepare,injApply,injState,findForInj,teamKey,vIndisponibili,handleFile,vGuida,currentLineup,topXI,setMode:(m,o)=>{MODE=m;IS_OWNER=o;}};\n})();');
const elem = () => new Proxy(function () {}, { get: (t, k) => k === 'classList' ? { toggle() {}, add() {}, remove() {} } : k === Symbol.toPrimitive ? () => '' : elem(), set: () => true, apply: () => elem() });
const store = {}, listeners = {}, els = {};
function FileReader() { this.readAsArrayBuffer = f => setTimeout(() => { this.result = f._buf; this.onload(); }, 0); }
const ctx = {
  console, setTimeout, clearTimeout, Promise, JSON, Math, Map, Set, Symbol, Proxy, Intl, TextDecoder, Uint8Array, ArrayBuffer,
  document: { querySelector: s => els[s] || elem(), querySelectorAll: () => [], addEventListener: (k, f) => { (listeners[k] = listeners[k] || []).push(f); }, createElement: () => elem(), body: elem(), documentElement: elem(), contains: () => false, activeElement: null },
  TACTIQ_CONFIG: { season: 2026 }, location: { hash: '' }, history: { replaceState() {} }, navigator: { userAgent: 'node', platform: 'x', maxTouchPoints: 0 },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  matchMedia: () => ({ matches: false }), FileReader,
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx; ctx.addEventListener = () => {}; ctx.scrollTo = () => {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'www/vendor/xlsx.full.min.js'), 'utf8'), ctx, { filename: 'xlsx.js' });
vm.runInContext(src, ctx, { filename: 'index.html<script>' });
const T = ctx.__T, XLSX = ctx.XLSX;

const sql = fs.readFileSync(path.join(ROOT, 'supabase/02-dati-iniziali.sql'), 'utf8');
const docs = {};
for (const m of sql.matchAll(/values \('([^']+)', \$tq\$([\s\S]*?)\$tq\$::jsonb/g)) docs[m[1]] = JSON.parse(m[2]);
const meta = docs['listone/meta'];
const players = []; for (let i = 0; i < meta.chunks; i++) players.push(...docs['listone/part' + i].players);
T.D.listone = { players, updatedAt: meta.updatedAt, src: meta.src }; T.D.cal = docs['calendario/serie-a-2026-27']; T.D.forma = docs['listone/forma'];
T.D.stato = JSON.parse(JSON.stringify(docs['listone/stato'])); T.D.profile = { nick: 'Prova', theme: 'dark' }; T.D.teams = { active: null, list: [] };
T.setMode('db', true);
let saved = null; T.CAP.db = { doc: p => ({ set: async v => { saved = { p, v: JSON.parse(JSON.stringify(v)) }; } }) };

let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ERRORE ') + m); if (!c) fail++; };
const byName = (n, t) => players.find(p => p.n === n && (!t || p.t === t));
const xlsx = (rows, name) => ({ name, _buf: XLSX.write((() => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Foglio1'); return wb; })(), { type: 'array', bookType: 'xlsx' }) });
const txtFile = (text, name) => ({ name, _buf: new TextEncoder().encode(text).buffer });
const desc = imp => imp.rows.map(r => `${r.n} (${r.t}) ${r.s}${r.note ? ' [' + r.note + ']' : ''}`);

(async () => {
  // ---------- stati ----------
  const S = T.injState;
  ok(S('Infortunato') === 'infortunato' && S('indisponibile') === 'infortunato' && S('Lesione muscolare') === 'infortunato', 'stato: infortunato / indisponibile / lesione');
  ok(S('Squalificato') === 'squalificato' && S('squalifica 2 giornate') === 'squalificato', 'stato: squalificato');
  ok(S('In dubbio') === 'dubbio' && S('da valutare') === 'dubbio', 'stato: in dubbio / da valutare');
  ok(S('Disponibile') === 'ok' && S('ok') === 'ok' && S('rientro a fine gennaio') === null && S('Inter') === null, 'stato: disponibile → toglie; una nota qualsiasi non è uno stato');
  ok(T.teamKey('Interessamento muscolare') === '' && T.teamKey('Inter') === 'inter' && T.teamKey('JUVENTUS') === 'juventus' && T.teamKey('Juve') === 'juventus', 'squadre: «Inter» sì, «Interessamento muscolare» no, «Juve» → Juventus');

  // ---------- nomi ----------
  const F = (n, t) => { const r = T.findForInj(n, t ? T.teamKey(t) : ''); return r.p ? `${r.p.n} (${r.p.t})` : 'NO: ' + r.why; };
  ok(F('Lautaro Martinez') === 'Martinez L. (Inter)', `«Lautaro Martinez» → ${F('Lautaro Martinez')}`);
  ok(F('Martinez L.') === 'Martinez L. (Inter)' && F('L. Martinez') === 'Martinez L. (Inter)' && F('Josep Martinez') === 'Martinez Jo. (Inter)', '«Martinez L.», «L. Martinez», «Josep Martinez» riconosciuti');
  ok(/più calciatori/.test(F('Martinez', 'Inter')), `«Martinez» da solo è ambiguo → ${F('Martinez', 'Inter')}`);
  ok(F('Khephren Thuram') === 'Thuram K. (Juventus)' && F('Marcus Thuram') === 'Thuram (Inter)' && F('Thuram', 'Juventus') === 'Thuram K. (Juventus)', 'i due Thuram distinti per nome o per squadra');
  ok(F('DIMARCO') === 'Dimarco (Inter)' && F('De Gea') === 'De Gea (Fiorentina)' && F('Carlos Augusto') === 'Carlos Augusto (Inter)', 'maiuscole e cognomi di due parole');
  ok(/^NO/.test(F('Pinco Pallino')) && /^NO/.test(F('Dimarco', 'Milan')) && T.injPrepare([{name:'Dimarco',team:'milan',s:'infortunato',note:''}],'x').rows[0].t === 'Inter', 'un nome inventato o nella squadra sbagliata non viene abbinato a caso');

  // ---------- file Excel con intestazioni ----------
  let list = await T.parseInjFile(xlsx([['Nome', 'Squadra', 'Stato', 'Nota'], ['Lautaro Martinez', 'Inter', 'Infortunato', 'Rientro a fine gennaio'], ['Dimarco', 'Inter', 'Squalificato', ''], ['Pulisic', 'Milan', 'In dubbio', 'Affaticamento'], ['Yildiz', 'Juventus', '', ''], ['Pinco Pallino', 'Roma', 'Infortunato', '']], 'indisponibili.xlsx'));
  let imp = T.injPrepare(list, 'file'); console.log('     ', desc(imp).join(' | '));
  ok(imp.rows.length === 4 && imp.miss.length === 1 && imp.miss[0].name === 'Pinco Pallino', 'Excel con intestazioni: 4 riconosciuti, 1 non riconosciuto');
  ok(imp.rows[0].s === 'infortunato' && imp.rows[0].note === 'Rientro a fine gennaio' && imp.rows[1].s === 'squalificato' && imp.rows[2].s === 'dubbio' && imp.rows[3].s === 'infortunato', 'stati e note letti dalle colonne; senza stato vale «infortunato»');

  // ---------- Excel con altre intestazioni e colonne in ordine diverso ----------
  list = await T.parseInjFile(xlsx([['Elenco indisponibili giornata 17'], [], ['Squadra', 'Calciatore', 'Motivo', 'Rientro'], ['Milan', 'Pulisic', 'Lesione al polpaccio', '3 settimane'], ['Juventus', 'Khephren Thuram', 'Squalifica', '']], 'elenco.xlsx'));
  imp = T.injPrepare(list, 'file'); console.log('     ', desc(imp).join(' | '));
  ok(imp.rows.length === 2 && imp.rows[0].n === 'Pulisic' && imp.rows[0].s === 'infortunato' && imp.rows[0].note === '3 settimane' && imp.rows[1].n === 'Thuram K.' && imp.rows[1].s === 'squalificato', 'titolo sopra, colonne «Calciatore / Motivo / Rientro» in altro ordine');

  // ---------- Excel senza intestazioni, con numero di riga e titoli di squadra ----------
  list = await T.parseInjFile(xlsx([['INTER'], [1, 'Dimarco', 'squalificato'], [2, 'Thuram'], ['MILAN'], [1, 'Pulisic', 'in dubbio', 'da valutare']], 'senza-intestazioni.xlsx'));
  imp = T.injPrepare(list, 'file'); console.log('     ', desc(imp).join(' | '));
  ok(imp.rows.length === 3 && imp.rows[1].n === 'Thuram' && imp.rows[1].t === 'Inter' && imp.rows[2].s === 'dubbio', 'senza intestazioni: numeri ignorati, squadra presa dal titolo sopra');

  // ---------- CSV ----------
  list = await T.parseInjFile(txtFile('Nome;Squadra;Stato;Nota\nDimarco;Inter;squalificato;\nPulisic;Milan;infortunato;rientro 20/1\n', 'elenco.csv'));
  imp = T.injPrepare(list, 'file'); ok(imp.rows.length === 2 && imp.rows[1].note === 'rientro 20/1', 'file CSV con punto e virgola');

  // ---------- file sbagliati ----------
  let e1 = ''; try { await T.parseInjFile(txtFile('<!DOCTYPE html><html><body>pagina</body></html>', 'pagina.xls')); } catch (e) { e1 = e.message; }
  ok(/pagina web/.test(e1), 'una pagina web salvata come .xls dà un messaggio chiaro');
  let e2 = ''; try { await T.parseInjFile(xlsx([[1, 2, 3], [4, 5, 6]], 'numeri.xlsx')); } catch (e) { e2 = e.message; }
  ok(/non trovo nomi/.test(e2), `file senza nomi: «${e2.slice(0, 60)}…»`);

  // ---------- elenco incollato ----------
  list = T.parseInjText('Lautaro Martinez; Inter; infortunato; rientro a fine gennaio\n- Dimarco, Inter, squalificato\nPulisic\tMilan\tin dubbio\n\nJUVENTUS:\n• Yildiz (lesione muscolare, 20 giorni)\nThuram - squalificato\nRoma\nNome Che Non Esiste');
  imp = T.injPrepare(list, 'elenco incollato'); console.log('     ', desc(imp).join(' | ')); console.log('      non riconosciuti:', imp.miss.map(m => m.name + ' → ' + m.why).join(' | '));
  ok(imp.rows.length === 5, 'elenco incollato: 5 riconosciuti con separatori diversi (; , tab, trattino, puntini)');
  ok(imp.rows[3].n === 'Yildiz' && imp.rows[3].s === 'infortunato' && imp.rows[3].note === 'lesione muscolare · 20 giorni', 'nota tra parentesi letta');
  ok(imp.rows[4].n === 'Thuram K.' && imp.rows[4].t === 'Juventus' && imp.rows[4].s === 'squalificato', '«Thuram» sotto il titolo JUVENTUS → Thuram K.');
  ok(imp.miss.length === 1 && imp.miss[0].name === 'Nome Che Non Esiste', '«Roma» è un titolo di squadra, non un calciatore; il nome inventato è segnalato');

  // ---------- salvataggio: aggiungi ----------
  const before = Object.keys(T.D.stato.items).length; const idD = byName('Dimarco').id, idP = byName('Pulisic').id;
  T.ui.injImp = T.injPrepare(T.parseInjText('Dimarco; Inter; squalificato\nPulisic; Milan; in dubbio; affaticamento'), 'elenco incollato');
  const h1 = T.vIndisponibili(); ok(/Controlla prima di salvare/.test(h1) && /2 calciatori riconosciuti/.test(h1) && !/undefined|NaN/.test(h1), 'anteprima prima di salvare');
  await T.injApply('add');
  ok(saved && saved.p === 'listone/stato' && Object.keys(saved.v.items).length === before + 2 && saved.v.items[idD].s === 'squalificato' && saved.v.items[idP].note === 'affaticamento', `«Aggiungi»: da ${before} a ${before + 2} indisponibili, gli altri restano`);
  ok(T.ui.injImp === null && T.E(Object.assign({}, byName('Dimarco'), { status: 'squalificato' })).play === 0, 'uno squalificato non viene schierato');
  // disponibile → toglie
  T.ui.injImp = T.injPrepare(T.parseInjText('Dimarco; disponibile'), 'elenco incollato'); await T.injApply('add');
  ok(!saved.v.items[idD] && Object.keys(saved.v.items).length === before + 1, '«disponibile» toglie il calciatore dal bollettino');
  // ---------- salvataggio: sostituisci ----------
  T.ui.injImp = T.injPrepare(T.parseInjText('Yildiz; Juventus; infortunato\nDimarco; Inter; squalificato'), 'elenco incollato');
  const h2 = T.vIndisponibili(); const drop = Object.keys(T.D.stato.items).filter(id => !T.ui.injImp.rows.some(r => r.id === id)).length; ok(new RegExp(`toglie ${drop} calciatori`).test(h2), `l'anteprima avvisa che «Sostituisci» toglie ${drop} calciatori sui ${before + 1} presenti`);
  await T.injApply('replace');
  ok(Object.keys(saved.v.items).length === 2 && saved.v.items[byName('Yildiz').id] && saved.v.items[idD], '«Sostituisci»: restano solo i 2 dell\'elenco');
  // errore di rete: non perde l'anteprima
  T.CAP.db = { doc: () => ({ set: async () => { throw new Error('rete'); } }) };
  T.ui.injImp = T.injPrepare(T.parseInjText('Pulisic'), 'elenco incollato'); await T.injApply('add');
  ok(T.ui.injImp !== null && Object.keys(T.D.stato.items).length === 2, 'se il salvataggio fallisce nulla cambia e l\'anteprima resta');
  T.ui.injImp = null;
  // utente normale: non vede il caricamento
  T.setMode('db', false); ok(!/Carica un elenco/.test(T.vIndisponibili()), 'un utente normale non vede il caricamento'); T.setMode('db', true);
  ok(/Carica un elenco/.test(T.vIndisponibili()) && !/undefined|NaN|\[object/.test(T.vIndisponibili() + T.vGuida()), 'l\'amministratore lo vede; nessun testo sospetto');

  fs.writeFileSync(path.join(OUT, 'prova-indisponibili.xlsx'), Buffer.from(xlsx([['Nome', 'Squadra', 'Stato', 'Nota'], ['Lautaro Martinez', 'Inter', 'Infortunato', 'Rientro a fine gennaio'], ['Dimarco', 'Inter', 'Squalificato', ''], ['Pulisic', 'Milan', 'In dubbio', 'Affaticamento'], ['Pinco Pallino', 'Roma', 'Infortunato', '']], 'x')._buf));
  console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati'); process.exit(fail ? 1 : 0);
})();
