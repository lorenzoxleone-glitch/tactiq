// Prova dei difetti corretti e delle modifiche al resto dell’app (Dashboard, Modificatore, squadra d’esempio, aiuto, formazione): calciatori usciti dal listone, statistiche vecchie, marcatori omonimi,
// anticipi e recuperi, dati sporchi, importazione del backup, giornata della Dashboard.
// Uso: node difetti.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], CALF = process.argv[4], MODE_ = process.argv[5] || 'classic';
const { html } = require('./sorgente')(ROOT);
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
if (!src.includes(tail)) throw new Error('coda dello script non trovata');
src = src.replace(tail, 'globalThis.__T={newsHtml,NEWS,gate,applyTheme,checkUpdate,roundVotes,lineupReal,lineupText,adminTodo,whyGood,surname,ex,vLega,vCollega,crashView,repText,repProbe,getMode:()=>[MODE,IS_OWNER],setMode:(m,o)=>{MODE=m;IS_OWNER=o;},setSB:v=>{SB=v;},setUID:v=>{UID=v;},D,ui,E,CAP,currentLineup,topXI,vChiGioca,vFormazione,vDashboard,vTattica,vAnalisi,vCalendario,vAdmin,vGuida,vRosa,vCalciatore,dataNotes,confCount,romeOffset,romeParts,openResult,LP,playedRounds,selectedRound,currentRound,rounds,roster,team,EXC,pl,renderRList,vModificatore,vAltro,vAggiungi,vStatistiche,demoRoster,buildLineup,moduleDef,modules,slotEligible,untilTxt,VIEWS,TABOF,MROLES,canField,liveSc,isLate,firstMatch,coreMatches,kick,fixTeams,deepClean,safeId,doImport,route,remPlan,remSync,remHours,resetMarc:()=>{MARC=null;},setMode:(m,o)=>{MODE=m;IS_OWNER=o;}};\n})();');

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
setNow(g17); T.EXC.clear(); const docs0mod = tm().league.mod.on;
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
  const bk = { app: 'TACTIQ', profile: { nick: '<b>Mario</b>' + 'x'.repeat(60), theme: 'rosa', g: { best: { piu: '7', ana: 'tanti', serp: 44 }, giri: 'x', n: { 'g-palleggi': '12', 'g-vf': 3.9, 'g-torello': -2, 'g-memory': 1e9, '<b>': 5, 'altro': 4, 'g-x': 'boh' } } }, teams: JSON.parse(teams0), listone: { players: [{ id: 'falso', n: 'Falso', t: 'Inter', r: 'A', qa: 999 }] } };
  await T.doImport(JSON.stringify(bk));
  ok(T.D.profile.nick.length === 30 && !/[<>]/.test(T.D.profile.nick) && T.D.profile.theme === 'dark', 'il nome del profilo importato è ripulito e accorciato, il tema riportato a uno valido');
  ok(T.D.profile.g.best.piu === 7 && !('ana' in T.D.profile.g.best) && T.D.profile.g.best.serp === 44 && T.D.profile.g.giri === 0, 'i record importati sono solo numeri');
  ok(JSON.stringify(T.D.profile.g.n) === JSON.stringify({ 'g-palleggi': 12, 'g-vf': 3, 'g-memory': 99999 }), 'il conteggio delle aperture importato tiene solo nomi di gioco validi e numeri interi positivi, con un tetto');
  ok(T.D.listone.shared === true && T.LP().length === players.length, 'il listone condiviso da TACTIQ non viene sostituito da quello del backup');
  const prima = JSON.stringify(T.D.teams); await T.doImport('{"app":"Altro"}'); await T.doImport('non è json'); ok(JSON.stringify(T.D.teams) === prima, 'un file che non è un backup di TACTIQ non cambia nulla');
  T.D.listone = lis0; T.D.teams = JSON.parse(teams0); T.D.profile = { nick: 'Prova', theme: 'dark' }; T.EXC.clear(); }

// ---------- 7. La Dashboard torna alla giornata corrente ----------
{ T.setMode('db', false); T.ui.giornata = 5; T.ui.view = 'rosa'; ctx.location.hash = '#dashboard'; T.route();
  ok(T.ui.view === 'dashboard' && T.ui.giornata == null, 'tornando alla Dashboard la giornata scelta altrove viene azzerata');
  T.ui.giornata = 5; ctx.location.hash = '#tattica'; T.route(); ok(T.ui.giornata === 5, 'passando da una sezione all’altra la giornata scelta resta');
  T.ui.giornata = null; T.setMode('loading', false); }

// ---------- 8. Dashboard: le tre risposte in alto ----------
{ setNow(g17); T.EXC.clear(); T.ui.view = 'dashboard'; let h = T.vDashboard(); const d3 = (h.match(/<div class="d3">[\s\S]*?<\/div>/) || [''])[0], card = [...d3.matchAll(/<a href="#([a-z-]+)" class="([a-z]*)"><span class="l">([^<]*)<\/span><b>([^<]*)<\/b><span class="s">([^<]*)<\/span><\/a>/g)];
  ok(card.length === 3 && card[0][3] === 'Giornata 17' && card[1][3] === 'Formazione' && card[2][3] === 'Controlla' && h.indexOf('class="d3"') < h.indexOf('<h2>') && !/undefined|NaN/.test(h), 'in cima alla Dashboard ci sono tre riquadri: giornata, formazione, calciatori da controllare');
  ok(/^tra \d+ (giorn|or|minut)/.test(card[0][4]) && card[1][4] === 'Da confermare' && card[1][2] === 'warn', 'dicono quanto manca («' + card[0][4] + '») e che la formazione è ancora da confermare');
  const now = g17; ok(T.untilTxt(now + 3 * 864e5 + 5000) === 'tra 3 giorni' && T.untilTxt(now + 29 * 3600e3 + 5000) === 'tra 1 giorno e 5 ore' && T.untilTxt(now + 24 * 3600e3 + 5000) === 'tra 1 giorno' && T.untilTxt(now + 3600e3 + 5000) === 'tra 1 ora' && T.untilTxt(now + 5 * 3600e3 + 5000) === 'tra 5 ore' && T.untilTxt(now + 20 * 60000 + 5000) === 'tra 20 minuti' && T.untilTxt(now + 30000) === 'tra 1 minuto' && T.untilTxt(now - 5) === '', 'il tempo che manca è scritto in parole, dai giorni ai minuti');
  const L = T.currentLineup(); tm().lineups = [{ g: 17, ids: L.assign.map(p => p.id), bench: [], predicted: L.total, key: L.key }]; h = T.vDashboard();
  ok(/<span class="l">Formazione<\/span><b>Confermata<\/b>/.test(h) && /class="ok"><span class="l">Formazione/.test(h), 'a formazione confermata il riquadro diventa verde'); tm().lineups = [];
  const e0 = tm().roster[0], st0 = e0.status; e0.status = 'infortunato'; T.EXC.clear(); h = T.vDashboard(); ok(/<span class="l">Controlla<\/span><b>[1-9]\d* calciator/.test(h), 'un infortunato fa salire il conto dei calciatori da controllare'); e0.status = st0; T.EXC.clear();
  ok(h.indexOf('La tua rosa') > h.indexOf('Formazione consigliata') && h.indexOf('Da tenere d’occhio') < h.indexOf('La tua rosa'), 'le cose da fare stanno sopra, il riepilogo della rosa in fondo'); }

// ---------- 9. Modificatore e simulazione in una pagina ----------
{ const mod0 = JSON.stringify(tm().league.mod); tm().league.mod.on = true; T.ui.gk = ''; T.ui.dv = ['', '', '', '', '']; T.ui.view = 'tattica'; let h = T.vTattica();
  ok(/href="#modificatore"/.test(h) && !/href="#simulazione"/.test(h) && /<h1>Centro Tattico</.test(h) && !/Tattico AI/.test(h), 'nel Centro Tattico (senza più «AI» nel nome) c’è una sola voce per il modificatore');
  T.ui.view = 'modificatore'; h = T.vModificatore(); ok(/Regole della tua lega/.test(h) && /Proiezione sulla formazione consigliata/.test(h) && /Calcola con i voti veri/.test(h) && /id="gk"/.test(h) && (h.match(/data-dv="/g) || []).length === 5 && /data-act="sim-fill"/.test(h) && !/undefined|NaN/.test(h), 'la pagina unica ha regole, proiezione e calcolo con i voti veri');
  ok(T.VIEWS.simulazione === T.VIEWS.modificatore, 'il vecchio indirizzo della simulazione apre la stessa pagina');
  await click('sim-fill'); ok(/\d/.test(T.ui.gk) && T.ui.dv.filter(v => /\d/.test(v)).length >= 3, '«Usa le medie della formazione» riempie i voti');
  tm().league.mod.on = false; h = T.vTattica(); ok(!/modificatore/i.test(h.replace(/Stime calcolate[^<]*/, '')), 'se la lega non usa il modificatore, la voce non compare'); ok(/non è previsto nella tua lega/.test(T.vModificatore()) && !/id="gk"/.test(T.vModificatore()), 'e la pagina, se aperta, lo dice');
  tm().league.mod = JSON.parse(mod0); T.ui.gk = ''; T.ui.dv = ['', '', '', '', '']; }

// ---------- 10. Altro, calendario, aiuto dentro le schermate ----------
{ let h = T.vAltro(); ok(!/href="#calendario"/.test(h) && /href="#guida"/.test(h), 'in Altro il calendario non c’è più');
  ok(/href="#calendario"/.test(T.vStatistiche()) && T.TABOF.calendario === 'statistiche' && /href="#statistiche"/.test(T.vCalendario()), 'resta in Statistiche, e da lì si torna indietro');
  const titoli = new Set([...T.vGuida().matchAll(/<details data-gs="([^"]*)"/g)].map(m => m[1])), viste = ['chigioca', 'formazione', 'analisi', 'confronto', 'modificatore', 'rosa', 'mercato', 'statistiche', 'calendario', 'indisponibili', 'tattica'], chiesti = [];
  tm().league.mod.on = true; for (const v of viste) { T.ui.view = v; const m = /class="hq" data-act="help" data-t="([^"]*)"/.exec(T.VIEWS[v]()); chiesti.push(m ? m[1] : 'MANCA:' + v); } tm().league.mod.on = docs0mod;
  ok(chiesti.every(x => titoli.has(x)), 'undici schermate hanno il «?» e ognuno porta a un argomento che nella guida esiste davvero' + (chiesti.every(x => titoli.has(x)) ? '' : ': ' + chiesti.filter(x => !titoli.has(x))));
  T.setMode('db', false); T.ui.view = 'formazione'; ctx.location.hash = '#formazione'; await click('help', { t: 'La formazione consigliata' }); ctx.location.hash = '#guida'; T.route(); h = T.vGuida();
  ok(T.ui.view === 'guida' && /<details data-gs="La formazione consigliata" open>/.test(h) && (h.match(/<details [^>]*open/g) || []).length <= 2 && /href="#formazione">‹ Torna indietro/.test(h), 'il «?» della Formazione apre la guida su quell’argomento, con il tasto per tornare alla Formazione');
  ctx.location.hash = '#altro'; T.route(); ctx.location.hash = '#guida'; T.route(); h = T.vGuida(); ok(!/data-gs="La formazione consigliata" open/.test(h) && /href="#altro">‹ Altro/.test(h), 'aperta da Altro, la guida è quella di sempre');
  ctx.location.hash = ''; T.setMode('loading', false); T.ui.view = 'dashboard'; }

// ---------- 11. Squadra d’esempio ----------
{ const teams0 = JSON.stringify(T.D.teams); T.ui.view = 'aggiungi'; let h = T.vAggiungi(); ok(/data-act="demo-team"/.test(h), 'tra i modi di cominciare c’è la squadra d’esempio');
  const pick = T.demoRoster(500), per = r => pick.filter(p => p.r === r).length, costo = pick.reduce((a, p) => a + (p.qa || 0), 0), top = players.filter(p => p.r === 'A').sort((a, b) => b.qa - a.qa)[0];
  ok(pick.length === 25 && per('P') === 3 && per('D') === 8 && per('C') === 8 && per('A') === 6 && new Set(pick.map(p => p.id)).size === 25 && costo <= 450 && !pick.includes(top), 'la rosa d’esempio: 3 portieri, 8 difensori, 8 centrocampisti, 6 attaccanti, ' + costo + ' crediti, senza il più caro del listone');
  await click('demo-team'); const d = T.D.teams.list[T.D.teams.list.length - 1];
  ok(T.D.teams.list.length === 2 && d.demo === true && T.D.teams.active === d.id && d.roster.length === 25 && d.roster.every(e => e.n && e.t && e.r && e.price >= 1), 'toccandolo nasce una seconda squadra, già attiva, con 25 calciatori e i loro prezzi');
  T.EXC.clear(); T.ui.view = 'dashboard'; h = T.vDashboard(); const L = T.currentLineup(); ok(/squadra d’esempio/.test(h) && /href="#aggiungi">Aggiungi la mia squadra/.test(h) && L && L.missing === 0 && !/undefined|NaN/.test(h), 'la Dashboard dice che è una squadra d’esempio e la formazione consigliata è completa');
  T.ui.view = 'aggiungi'; ok(!/data-act="demo-team"/.test(T.vAggiungi()), 'una volta creata, non se ne propone una seconda');
  const F = T.fixTeams(JSON.parse(JSON.stringify(T.D.teams))); ok(F.list[1].demo === true && F.list[1].roster.length === 25, 'la squadra d’esempio resta tale anche dopo un salvataggio e una rilettura');
  T.D.teams = JSON.parse(teams0); T.EXC.clear(); }

// ---------- 12. Formazione: nessun buco evitabile ----------
{ const mode0 = tm().league.mode; tm().league.mode = 'mantra'; T.EXC.clear(); const R = () => Math.random(), moduli = T.modules(); let casi = 0, sbagliati = 0, salvati = 0, incompleti = 0;
  const massimo = (def, pool) => { const di = new Map(); const prova = (i, visti) => { for (const p of pool) { if (visti.has(p.id) || !T.slotEligible(p, def.slots[i])) continue; visti.add(p.id); if (!di.has(p.id) || prova(di.get(p.id), visti)) { di.set(p.id, i); return true; } } return false; }; let n = 0; def.slots.forEach((x, i) => { if (prova(i, new Set())) n++; }); return n; };
  const vecchio = (def, pool) => { const usati = new Set(), cn = def.slots.map(x => pool.filter(p => T.slotEligible(p, x)).length); let n = 0; for (const i of def.slots.map((x, j) => j).sort((a, b) => cn[a] - cn[b])) { let best = null; for (const p of pool) { if (usati.has(p.id) || !T.slotEligible(p, def.slots[i])) continue; if (!best || p.v > best.v) best = p; } if (best) { usati.add(best.id); n++; } } return n; };
  for (let k = 0; k < 400; k++) { const def = T.moduleDef(moduli[k % moduli.length]), pool = [];
    /* undici calciatori costruiti perché una formazione completa esista, più qualche doppione scomodo con più ruoli */
    def.slots.forEach((sl, i) => pool.push({ id: 'm' + k + '-' + i, n: 'Prova ' + i, t: 'Inter', r: i === 0 ? 'P' : 'C', rm: [sl[Math.floor(R() * sl.length)]], status: 'auto', qa: 1, v: R() }));
    for (let j = 0; j < 3; j++) { const a = def.slots[1 + Math.floor(R() * 10)], b = def.slots[1 + Math.floor(R() * 10)]; pool.push({ id: 'x' + k + '-' + j, n: 'Jolly ' + j, t: 'Roma', r: 'C', rm: [...new Set([a[Math.floor(R() * a.length)], b[Math.floor(R() * b.length)]])], status: 'auto', qa: 1, v: 1 + R() }); }
    /* si toglie qualcuno, così a volte la formazione completa non esiste davvero */
    const usa = pool.filter(() => R() < .93), max = massimo(def, usa), L = T.buildLineup(moduli[k % moduli.length], null, usa, p => p.v); casi++;
    if (11 - L.missing !== max || new Set(L.assign.filter(Boolean).map(p => p.id)).size !== 11 - L.missing || !L.assign.every((p, i) => !p || T.slotEligible(p, def.slots[i]))) sbagliati++;
    if (vecchio(def, usa) < max) salvati++; if (max < 11) incompleti++; }
  ok(sbagliati === 0, casi + ' rose Mantra di prova: la formazione riempie sempre tutti i posti che è possibile riempire, ognuno con un calciatore adatto e nessuno usato due volte');
  ok(salvati > 0 && incompleti > 0, 'in ' + salvati + ' di questi casi il metodo di prima lasciava un buco evitabile; in ' + incompleti + ' il buco c’è davvero e resta segnalato');
  { const def = T.moduleDef(moduli[0]), pool = def.slots.map((sl, i) => ({ id: 'f' + i, n: 'Fisso ' + i, t: 'Inter', r: i === 0 ? 'P' : 'C', rm: sl.slice(), status: 'auto', qa: 1, v: i })); const scelto = pool.find(p => T.slotEligible(p, def.slots[3])), L = T.buildLineup(moduli[0], { 3: scelto.id }, pool, p => p.v);
    ok(L.assign[3] === scelto && L.missing === 0, 'un calciatore messo a mano in un posto non viene spostato'); }
  tm().league.mode = mode0; T.EXC.clear(); }

// ---------- 13. Conteggio della rosa ----------
{ tm().roster.push({ pid: 'senza-nome', price: 1 }); T.ui.view = 'rosa'; const h = T.vRosa(); ok(new RegExp('<p class="muted">' + (tm().roster.length - 1) + ' di ').test(h) && h.includes('>Tutti ' + (tm().roster.length - 1) + '<'), 'in Rosa il conto in alto è quello dei calciatori che si vedono davvero'); tm().roster.pop(); T.ui.view = 'dashboard'; }

// ---------- 14. Promemoria prima della giornata ----------
{ setNow(g17); T.EXC.clear(); const t = tm(), lu0 = t.lineups; t.lineups = [];
  let chiamate = [], permesso = 'granted', inAttesa = [];
  const finto = { isNativePlatform: () => true, nativePromise: async (p, m, o) => { chiamate.push([p, m, o]); if (m === 'getPending') return { notifications: inAttesa }; if (m === 'checkPermissions' || m === 'requestPermissions') return { display: permesso }; return {}; } };
  const nomi = () => chiamate.map(c => c[1]).join(','), ultimo = m => (chiamate.filter(c => c[1] === m).pop() || [])[2];
  delete store['tactiq-rem']; delete store['tactiq-rem-sig']; delete store['tactiq-rem-ask'];
  ok(T.remHours() === 0 && T.remPlan().length === 0, 'i promemoria partono spenti: nessun avviso finché non lo chiedi');
  T.ui.view = 'altro'; ok(/arrivano solo nell’app Android/.test(T.vAltro()) && !/data-act="rem"/.test(T.vAltro()), 'nel browser e sull’iPhone Altro dice che i promemoria ci sono solo nell’app Android');
  T.ui.view = 'dashboard'; ok(!/data-act="rem"/.test(T.vDashboard()), 'fuori dall’app Android la Dashboard non li propone');
  ctx.Capacitor = finto;
  ok(/data-act="rem" data-v="4"/.test(T.vDashboard()) && /data-act="rem-no"/.test(T.vDashboard()), 'nell’app Android la Dashboard li propone una volta');
  T.ui.view = 'altro'; { const h = T.vAltro(); ok(['0', '2', '4', '24'].every(v => h.includes('data-act="rem" data-v="' + v + '"')) && /data-v="0" aria-pressed="true"/.test(h), 'in Altro si sceglie tra spento, 2 ore, 4 ore e il giorno prima'); }
  await click('rem', { v: '4' });
  const g = T.rounds().find(x => x.n === 17), f = T.firstMatch(g), piano = ultimo('schedule').notifications;
  ok(store['tactiq-rem'] === '4' && store['tactiq-rem-ask'] === '1' && nomi() === 'requestPermissions,getPending,checkPermissions,createChannel,schedule', 'scegliendo «4 ore prima» l’app chiede il permesso ad Android, crea il canale e programma gli avvisi');
  ok(chiamate.every(c => c[0] === 'LocalNotifications') && ultimo('createChannel').id === 'giornata', 'tutte le chiamate vanno al componente delle notifiche, sul canale «giornata»');
  ok(piano.length === 3 && piano[0].id === 4117 && piano[0].schedule.at === new Date(T.kick(f) - 4 * 3600e3).toISOString() && piano[0].schedule.allowWhileIdle === true && piano[0].channelId === 'giornata', 'sono tre avvisi, uno per ciascuna delle prossime giornate; il primo scatta 4 ore prima della prima partita della 17ª');
  ok(piano.every(n => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(n.schedule.at) && new Date(n.schedule.at).getTime() > g17 && Number.isInteger(n.id) && n.id > 4100 && n.id < 4200 && !/undefined|NaN|null/.test(n.title + n.body + n.largeBody)) && new Set(piano.map(n => n.id)).size === 3, 'ogni avviso ha un numero suo, una data futura nel formato che il telefono capisce e nessun testo vuoto');
  ok(/^Giornata 17 oggi alle \d\d:\d\d$/.test(piano[0].title) && piano[0].title.length <= 28 && piano[0].body.indexOf('Formazione ancora da confermare.') === 0 && piano[0].body.includes(f.h + '‑' + f.a) && piano[0].largeBody.includes(t.name), 'il testo dice quale giornata, a che ora si comincia e, per prima cosa, che la formazione è ancora da confermare: «' + piano[0].title + ' · ' + piano[0].body + '»');
  T.ui.view = 'dashboard'; ok(!/data-act="rem-no"/.test(T.vDashboard()), 'dopo la scelta la Dashboard non lo chiede più');
  chiamate = []; await T.remSync(); ok(chiamate.length === 0, 'se non è cambiato nulla il telefono non viene disturbato di nuovo');
  t.lineups = [{ g: 17, ids: [], bench: [] }]; inAttesa = [{ id: 4117 }, { id: 4118 }, { id: 7 }]; chiamate = []; await T.remSync();
  ok(nomi() === 'getPending,cancel,checkPermissions,createChannel,schedule' && JSON.stringify(ultimo('cancel').notifications) === '[{"id":4117},{"id":4118}]' && ultimo('schedule').notifications.every(n => n.id !== 4117 && n.body.indexOf('Formazione ancora da confermare.') === 0) && ultimo('schedule').notifications[0].id === 4118 && !T.remPlan().some(n => n.extra.g === 17), 'confermata la formazione della 17ª, i vecchi avvisi di TACTIQ vengono tolti (e solo quelli) e per quella giornata non ne arriva più nessuno: si riparte dalla 18ª');
  t.lineups = []; await T.remSync(); ok(ultimo('schedule').notifications[0].id === 4117, 'tolta la formazione salvata, l’avviso della 17ª torna');
  setNow(T.kick(f) - 3 * 3600e3); chiamate = []; inAttesa = []; await T.remSync(); ok(ultimo('schedule').notifications[0].id === 4118, 'passata l’ora dell’avviso della 17ª, si riparte dalla giornata dopo');
  setNow(g17); t.lineups = []; await click('rem', { v: '24' }); ok(store['tactiq-rem'] === '24' && ultimo('schedule').notifications[0].schedule.at === new Date(T.kick(f) - 24 * 3600e3).toISOString() && /^Giornata 17 domani alle /.test(ultimo('schedule').notifications[0].title), 'con «Il giorno prima» l’avviso scatta 24 ore prima');
  chiamate = []; inAttesa = [{ id: 4117 }]; await click('rem', { v: '0' }); ok(store['tactiq-rem'] === '0' && nomi() === 'getPending,cancel' && T.remPlan().length === 0, 'spegnendoli, gli avvisi in attesa vengono tolti e non se ne programmano altri');
  permesso = 'denied'; chiamate = []; inAttesa = []; await click('rem', { v: '2' }); T.ui.view = 'altro';
  ok(store['tactiq-rem'] === '0' && !chiamate.some(c => c[1] === 'schedule') && T.ui.remDenied === true && /Impostazioni → App → TACTIQ → Notifiche/.test(T.vAltro()), 'se Android nega il permesso non si programma nulla e Altro spiega dove attivarlo');
  store['tactiq-rem'] = '4'; delete store['tactiq-rem-sig']; chiamate = []; await T.remSync(); ok(nomi() === 'getPending,checkPermissions' && T.ui.remDenied === true, 'se il permesso viene tolto dopo, l’app se ne accorge e non insiste');
  await click('rem', { v: '1' }); ok(store['tactiq-rem'] === '0', 'un valore che non è tra le scelte vale come «spento»');
  permesso = 'granted'; finto.nativePromise = async () => { throw new Error('ponte assente'); }; let rotto = false; try { await T.remSync(true); T.ui.view = 'dashboard'; T.vDashboard(); } catch (e) { rotto = true; } ok(!rotto, 'se il componente non risponde l’app continua a funzionare');
  delete ctx.Capacitor; delete store['tactiq-rem']; delete store['tactiq-rem-sig']; delete store['tactiq-rem-ask']; T.ui.remDenied = false; t.lineups = lu0; setNow(g17); }

// ---------- 15. Primo avvio: dall’iscrizione alla rosa in tre passi ----------
const giro = () => new Promise(r => setTimeout(r, 0));
{ const m0 = T.getMode(), salva = T.D.teams; T.D.teams = { list: [], active: null }; T.ui.view = 'aggiungi'; let h = T.vAggiungi(), x = strip(h);
  ok(/Passo 2 di 3: Squadra/.test(x) && /Aggiungo la mia squadra/.test(x) && !/Devo ancora fare l’asta/.test(x) && !/data-m="nuova"/.test(h) && /Voglio solo dare un’occhiata/.test(x) && (h.match(/data-act="(wiz|demo-team)"/g) || []).length === 2 && !/undefined|NaN/.test(h), 'dopo l’account si sceglie da dove partire, con due sole risposte: la propria squadra o una d’esempio');
  T.ui.editLeague = false; T.ui.wiz = { method: 'collega' }; T.ui.view = 'lega'; h = T.vLega(); const fuori = h.slice(0, h.indexOf('<details')), dentro = h.slice(h.indexOf('<details'), h.indexOf('</details>'));
  ok(/<details class="more">/.test(h) && ['tName', 'lBudget'].every(id => fuori.includes('id="' + id + '"')) && /name="lMode"/.test(fuori) && ['lName', 'lPlat', 'lPart', 'lSize', 'lPor', 'rmin0', 'rbon2'].every(id => dentro.includes('id="' + id + '"')) && /name="lMod"/.test(dentro) && /Passo 2 di 3/.test(h) && !/undefined|NaN/.test(h), 'la lega chiede subito solo nome, modalità e crediti: le altre regole stanno in un riquadro, già con i valori più comuni');
  T.D.teams = salva; T.ui.editLeague = true; h = T.vLega(); ok(!/<details/.test(h) && /id="lName"/.test(h) && /Salva impostazioni/.test(h) && !/Passo \d/.test(h), 'modificando una lega esistente tutte le regole sono in vista'); T.ui.editLeague = false; T.ui.wiz = null;
  const ros0 = tm().roster; tm().roster = []; T.setMode('db', false); T.ui.view = 'collega'; h = T.vCollega(); x = strip(h);
  const p1 = h.indexOf('Incolla l’elenco'), p2 = h.indexOf('Carica un file'), p3 = h.indexOf('Uno alla volta');
  ok(/Passo 3 di 3: Rosa/.test(x) && p1 > 0 && p1 < p2 && p2 < p3 && !/Listone Serie A/.test(h) && !/Non disponibile/.test(h) && /Salta per ora/.test(h) && !/undefined|NaN/.test(h), 'ultimo passo, la rosa: prima «Incolla l’elenco», poi file e ricerca; chi non è amministratore non vede il pannello del listone');
  T.setMode('db', true); h = T.vCollega(); ok(/Listone Serie A/.test(h) && /data-file="listone"/.test(h), 'l’amministratore continua a vedere il caricamento del listone');
  tm().roster = ros0; h = T.vCollega(); ok(!/Passo \d/.test(h) && /Ho finito/.test(h), 'con la rosa già caricata la stessa pagina non parla più di passi');
  ok(/Scegli da dove parti/.test(T.vGuida()) && !/Collega una squadra esistente/.test(T.vGuida()) && !/Devo ancora fare l’asta/.test(T.vGuida()), 'la guida racconta i primi passi con le parole nuove');
  T.setMode(m0[0], m0[1]); T.ui.view = 'dashboard'; }

// ---------- 16. Segnala un problema ----------
{ const m0 = T.getMode(); let foglio = ''; els['#sheetBody'] = { set innerHTML(v) { foglio = v; }, get innerHTML() { return foglio; }, querySelector: () => null }; els['#sheetWrap'] = { hidden: true };
  ctx.TACTIQ_VERSION = '1.0.10'; T.ui.view = 'formazione'; T.ui.lastErr = ''; T.ui.repOff = false;
  ok(/data-act="report"/.test(T.vAltro()) && /Segnala un problema/.test(T.vAltro()), 'in Altro c’è «Segnala un problema»');
  await click('report'); ok(/Versione 1\.0\.10/.test(foglio) && /schermata «formazione»/.test(foglio) && /id="repBody"/.test(foglio) && !/rep-send/.test(foglio) && /rep-share/.test(foglio), 'la scheda mostra già versione dell’app, dispositivo e schermata; senza server la si può solo condividere');
  const tx = T.repText('  La formazione resta vuota  ');
  ok(tx.split('\n')[0] === 'Segnalazione TACTIQ' && /\nVersione: 1\.0\.10\n/.test(tx) && /\nDispositivo: Browser, schermo /.test(tx) && /\nSchermata: formazione\n/.test(tx) && /\n\nLa formazione resta vuota$/.test(tx), 'il testo della segnalazione comincia con versione, dispositivo e schermata');
  let mandato = null; ctx.navigator.share = async o => { mandato = o.text; }; els['#repBody'] = { value: 'abc' }; els['#repErr'] = { textContent: '' };
  await click('rep-share'); ok(mandato === null && /due righe/.test(els['#repErr'].textContent), 'un testo di tre lettere non parte');
  els['#repBody'].value = 'La formazione resta vuota'; await click('rep-share'); ok(!!mandato && /Versione: 1\.0\.10/.test(mandato) && /La formazione resta vuota/.test(mandato), 'condividendola, il messaggio contiene la versione dell’app');
  const ch = []; let risposta = { data: 'ok', error: null }; T.setSB({ rpc: async (n, p) => { ch.push([n, p]); return risposta; } }); T.setMode('db', false); T.setUID('u1');
  await click('report'); ok(/rep-send/.test(foglio) && /nome allenatore e l’email/.test(foglio), 'con il server attivo c’è «Invia all’amministratore», e si dice quali dati arrivano');
  els['#repErr'].textContent = ''; await click('rep-send'); const inv = (ch[0] || [])[1] || {};
  ok(ch.length === 1 && ch[0][0] === 'tactiq_report_put' && inv.p_version === '1.0.10' && /^Browser/.test(inv.p_device) && inv.p_view === 'formazione' && inv.p_body === 'La formazione resta vuota' && inv.p_nick === 'Prova', 'l’invio porta testo, versione, dispositivo, schermata e nome allenatore');
  risposta = { data: 'troppe', error: null }; await click('rep-send'); ok(/cinque segnalazioni/.test(els['#repErr'].textContent), 'oltre cinque al giorno il server le rifiuta e l’app lo spiega');
  risposta = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }; await click('rep-send'); ok(T.ui.repOff === true && /non è ancora attivo/.test(els['#repErr'].textContent), 'se il server non le raccoglie ancora, l’app lo dice e propone il messaggio');
  await click('report'); ok(!/rep-send/.test(foglio) && /rep-share/.test(foglio), 'e da lì in poi mostra solo la condivisione'); T.ui.repOff = false;
  ch.length = 0; T.repProbe(); await giro(); await giro(); ok(ch.length === 1 && ch[0][0] === 'tactiq_report_put' && ch[0][1].p_body === '' && T.ui.repOff === true, 'all’accesso l’app chiede al server, con un testo vuoto che non viene salvato, se raccoglie le segnalazioni: se no, l’invio diretto non compare');
  risposta = { data: 'testo_non_valido', error: null }; T.repProbe(); await giro(); await giro(); ok(T.ui.repOff === false, 'se il server le raccoglie, l’invio diretto resta');
  const rotta = T.crashView('rosa', new Error('boom')); ok(/data-act="report"/.test(rotta) && T.ui.lastErr === 'rosa: boom' && /Ultimo errore: rosa: boom/.test(T.repText('x')), 'una schermata che non si apre offre «Segnala il problema» e mette l’errore nella segnalazione'); T.ui.lastErr = '';
  // Area amministratore
  T.setMode('db', true); T.ui.view = 'admin'; T.ui.reports = undefined; ch.length = 0;
  risposta = { data: [{ id: 7, at: '2027-01-01T10:00:00Z', nick: 'Gigi', email: 'gigi@example.test', version: '1.0.10', device: 'App Android', view: 'rosa', body: '<b>non va</b>' }], error: null };
  let h = T.vAdmin(); await giro(); await giro(); h = T.vAdmin();
  ok(/Segnalazioni degli utenti/.test(h) && ch.some(c => c[0] === 'tactiq_report_list') && /Gigi/.test(h) && /gigi@example\.test/.test(h) && /Versione 1\.0\.10/.test(h) && /&lt;b&gt;non va&lt;\/b&gt;/.test(h) && !/<b>non va/.test(h) && /data-act="rep-del" data-id="7"/.test(h), 'l’amministratore legge le segnalazioni con nome, email, versione e telefono; il testo non può contenere codice');
  risposta = { data: 'ok', error: null }; ch.length = 0; await click('rep-del', { id: '7' }); ok(ch.length === 0, 'per cancellarne una servono due tocchi');
  await click('rep-del', { id: '7' }); h = T.vAdmin(); ok(ch.length === 1 && ch[0][0] === 'tactiq_report_del' && ch[0][1].p_id === 7 && /Nessuna segnalazione da leggere/.test(h), 'al secondo tocco sparisce dall’elenco');
  T.ui.reports = undefined; risposta = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }; T.vAdmin(); await giro(); await giro(); ok(/08-sicurezza-recupero-segnalazioni\.sql/.test(T.vAdmin()), 'finché il file SQL non è eseguito, l’Area amministratore dice quale file manca');
  // ---------- 17. Password corta e codice di recupero: avvisi in Dashboard ----------
  T.setMode('db', false); T.ui.view = 'dashboard'; T.ui.rc = undefined; T.ui.weakPw = true; h = T.vDashboard();
  ok(/meno di 8 caratteri/.test(strip(h)) && /nessuno ti blocca/.test(h) && /href="#account"/.test(h) && /data-act="weak-later"/.test(h), 'chi entra con una password corta viene solo invitato a cambiarla');
  await click('weak-later'); ok(T.ui.weakPw === false && !/meno di 8 caratteri/.test(T.vDashboard()), '«Più tardi» toglie l’invito');
  delete store['tactiq-rc-ask']; T.ui.rc = { at: null }; h = T.vDashboard(); ok(/codice di recupero/.test(h) && /data-act="rc-later"/.test(h), 'chi non ha un codice di recupero viene invitato a crearlo');
  await click('rc-later'); ok(store['tactiq-rc-ask'] === '1' && !/rc-later/.test(T.vDashboard()), '«Più tardi» non lo ripropone su questo telefono');
  delete store['tactiq-rc-ask']; T.ui.rc = { at: '2027-01-01T00:00:00Z' }; const a1 = /rc-later/.test(T.vDashboard()); T.ui.rc = { off: true }; const a2 = /rc-later/.test(T.vDashboard()); T.ui.rc = undefined; T.setSB(null); const a3 = /rc-later/.test(T.vDashboard());
  ok(!a1 && !a2 && !a3, 'nessun invito se il codice c’è già, se il server non lo offre o se non si sa ancora');
  T.setSB(null); T.setUID(null); T.setMode(m0[0], m0[1]); delete els['#sheetBody']; delete els['#sheetWrap']; delete els['#repBody']; delete els['#repErr']; delete ctx.navigator.share; ctx.TACTIQ_VERSION = undefined; T.ui.view = 'dashboard'; }

// ---------- 18. Promemoria per l’amministratore: statistiche e bollettino ----------
{ const m0 = T.getMode(), src0 = T.D.listone.src, st0 = T.D.stato, G16 = T.rounds().find(g => g.n === 16), G17 = T.rounds().find(g => g.n === 17);
  const fine16 = Math.max(...G16.matches.map(T.kick).filter(x => !isNaN(x))) + 2.25 * 3600e3, via17 = Math.min(...G17.matches.map(T.kick).filter(x => !isNaN(x)));
  const giorno = ms => new Date(ms).toLocaleDateString('it-IT'), voci = () => T.adminTodo().map(x => x.k).join(',');
  T.setMode('db', true); T.ui.view = 'dashboard'; T.D.stato = { items: {}, updated: giorno(fine16 + 20 * 3600e3) };
  T.D.listone.src = { s: { file: 's.xlsx', at: fine16 - 5 * 864e5 } };
  setNow(fine16 + 2 * 3600e3); ok(voci() === '', 'subito dopo l’ultima partita non si chiede ancora niente: i file con i voti non esistono');
  setNow(fine16 + 13 * 3600e3); let h = T.vDashboard();
  ok(voci() === 'stat' && /Mancano le statistiche della giornata 16/.test(h) && /href="#listone">Carica il file/.test(h) && /prima che la giornata finisse/.test(h) && !/undefined|NaN/.test(h), 'dodici ore dopo la fine della 16ª, se le statistiche sono vecchie, la Dashboard dell’amministratore lo dice');
  ok(/Mancano le statistiche della giornata 16/.test(T.vAdmin()), 'e lo dice anche l’Area amministratore');
  T.D.listone.src = {}; ok(/Non sono mai state caricate/.test(T.adminTodo()[0].d), 'se non sono mai state caricate lo dice');
  T.D.listone.src = { s: { file: 's.xlsx', at: fine16 + 3600e3 } }; ok(voci() === '' && !/Mancano le statistiche/.test(T.vDashboard()), 'caricate dopo la fine della giornata: l’avviso sparisce');
  T.D.listone.src = { s: { file: 's.xlsx', at: fine16 - 5 * 864e5 } }; T.setMode('db', false); ok(voci() === '' && !/Mancano le statistiche/.test(T.vDashboard()), 'gli utenti normali non vedono nessun promemoria');
  T.setMode('db', true); T.D.listone.src = { s: { file: 's.xlsx', at: fine16 + 3600e3 } };
  T.D.stato = { items: {}, updated: giorno(via17 - 6 * 864e5) }; setNow(via17 - 60 * 3600e3); ok(voci() === '', 'a più di due giorni dalla giornata il bollettino non viene ancora chiesto');
  setNow(via17 - 30 * 3600e3); h = T.vDashboard(); ok(voci() === 'inj' && /da controllare prima della giornata 17/.test(h) && /href="#indisponibili">Apri il bollettino/.test(h) && /È fermo al/.test(h), 'a meno di due giorni, con il bollettino fermo da più di tre, la Dashboard lo ricorda');
  T.D.stato = { items: {}, updated: giorno(via17 - 50 * 3600e3) }; ok(voci() === '', 'bollettino aggiornato da poco: nessun promemoria');
  T.D.stato = { items: {} }; ok(voci() === 'inj' && /Non è mai stato compilato/.test(T.adminTodo()[0].d), 'bollettino mai compilato: lo dice');
  T.D.listone.src = src0; T.D.stato = st0; T.setMode(m0[0], m0[1]); setNow(g17); T.EXC.clear(); }

// ---------- 19. Statistiche in ritardo: gol, assist e presenze dai dati ufficiali ----------
{ setNow(g17); const m0 = T.D.marcatori, p = T.LP().filter(x => !x.gone && x.r === 'A' && x.st && x.st.pv >= 8 && (x.st.gf || 0) >= 2 && T.ex(x).match && T.ex(x).play > 0).sort((a, b) => b.st.gf - a.st.gf)[0];
  const nome = T.surname(p.n), imposta = (g, a, pm) => { T.D.marcatori = { list: [{ n: 'Nome ' + nome, t: p.t, g, a, r: 0, pm }], storia: [] }; T.resetMarc(); T.EXC.clear(); };
  T.D.marcatori = null; T.resetMarc(); T.EXC.clear(); const e0 = T.ex(p);
  imposta(p.st.gf || 0, p.st.ass || 0, p.st.pv); let e = T.ex(p);
  ok(T.liveSc(p) && !e.live && e.goal === e0.goal && e.assist === e0.assist, 'dati ufficiali uguali al file delle statistiche: i calcoli non cambiano (' + p.n + ')');
  imposta((p.st.gf || 0) + 3, (p.st.ass || 0) + 1, p.st.pv + 1); e = T.ex(p);
  ok(e.live && e.live.g === 3 && e.live.a === 1 && e.goal > e0.goal && e.assist > e0.assist && e.vote === e0.vote && e.play === e0.play, 'file rimasto indietro: la probabilità di gol e di assist tiene conto dei 3 gol e dell’assist più recenti; voto e titolarità non cambiano');
  ok(/3 gol e 1 assist più recenti del file/.test(JSON.stringify(T.whyGood(p))), 'e la spiegazione lo dice');
  imposta(Math.max(0, (p.st.gf || 0) - 1), (p.st.ass || 0) + 2, p.st.pv); e = T.ex(p);
  ok(!e.live && e.goal === e0.goal && e.assist === e0.assist, 'dati ufficiali più bassi del file (nome abbinato male o fonte in ritardo): si tiene il file');
  T.D.marcatori = m0; T.resetMarc(); T.EXC.clear(); }

// ---------- 20. «Com’è andata» dai voti caricati, e formazione da condividere ----------
{ setNow(g17); T.EXC.clear(); const t = tm(), lu0 = t.lineups, f0 = T.D.forma, L = T.currentLineup(), ids = L.assign.map(p => p.id), panca = L.bench.slice(0, 10).map(p => p.id);
  const prima = {}, dopo = {}; T.LP().forEach(p => { prima[p.id] = [10, 6]; dopo[p.id] = [10, 6]; });
  ids.forEach((id, i) => { dopo[id] = [11, (60 + 6.5 + (i === 1 ? 3 : 0)) / 11]; });          // tutti 6,5; il secondo 9,5
  const fuori = ids[3], ruolo = T.LP().find(p => p.id === fuori).r, sost = panca.find(id => T.LP().find(p => p.id === id).r === ruolo);
  dopo[fuori] = [10, 6]; if (sost) dopo[sost] = [11, (60 + 7) / 11];                              // il quarto senza voto: entra il primo dello stesso ruolo con 7
  T.D.forma = { snaps: [{ G: 15, at: 1, s: prima }, { G: 16, at: 2, s: dopo }] };
  t.lineups = [{ g: 16, module: L.key, ids, bench: panca, predicted: 70, actual: null, at: 1 }];
  const V = T.roundVotes(16), X = T.lineupReal(t.lineups[0]), atteso = 6.5 * 9 + 9.5 + (sost ? 7 : 0);
  ok(V && V[ids[0]] === 6.5 && V[ids[1]] === 9.5 && V[fuori] == null && Object.keys(V).length === (sost ? 11 : 10), 'dalle due fotografie delle statistiche si ricava il voto di giornata di ognuno: 6,5, 9,5 con il bonus, nessun voto per chi non ha giocato');
  ok(X && X.tot === atteso && X.subs === (sost ? 1 : 0) && X.rows.length === 11 && (!sost || (X.rows[3].by && X.rows[3].by.id === sost && X.rows[3].v === 7)), 'il punteggio della formazione somma i titolari e fa entrare dalla panchina il primo dello stesso ruolo con voto: ' + (X && X.tot));
  T.ui.view = 'dashboard'; let h = T.vDashboard();
  ok(/Com’è andata la giornata 16\?/.test(h) && /Dai voti caricati risulta/.test(h) && new RegExp('data-act="actual-auto" data-g="16">Usa ' + String(atteso).replace('.', ',')).test(h) && /Voto per voto/.test(h) && (!sost || /entra /.test(h)) && /id="realPts"/.test(h) && !/undefined|NaN/.test(h), 'la Dashboard propone il punteggio calcolato, mostra voto per voto e lascia comunque scriverlo a mano');
  await click('actual-auto', { g: '16' }); h = T.vDashboard();
  ok(t.lineups[0].actual === atteso && /Com’è andata la giornata 16</.test(h) && /Stima/.test(h) && /Voto per voto/.test(h), '«Usa questo» lo salva come punteggio reale della giornata');
  T.D.forma = { snaps: [{ G: 14, at: 1, s: prima }, { G: 16, at: 2, s: dopo }] }; t.lineups[0].actual = null; h = T.vDashboard();
  ok(T.lineupReal(t.lineups[0]) === null && !/Dai voti caricati/.test(h) && /Scrivi il punteggio reale/.test(h), 'se manca la fotografia della giornata prima non si inventa niente: resta la domanda a mano');
  T.D.forma = f0; t.lineups = lu0;
  // formazione da condividere
  const tx = T.lineupText(), righe = tx.split('\n'); let mandato = null; ctx.navigator.share = async o => { mandato = o.text; };
  ok(righe[0] === t.name + ' · Giornata 17' && righe[1] === 'Modulo ' + L.key && /^P: /.test(righe[2]) && /\nPanchina: /.test(tx) && /\nPunti attesi: \d+(,\d)?\n/.test(tx) && righe[righe.length - 1] === 'Fatta con TACTIQ' && L.assign.every(p => tx.includes(T.surname(p.n))) && !/undefined|NaN/.test(tx), 'il testo della formazione ha squadra, giornata, modulo, i titolari per ruolo, panchina e punti attesi');
  T.ui.view = 'formazione'; ok(/data-act="share-lineup"/.test(T.vFormazione()), 'nella pagina della formazione c’è «Condividi la formazione»');
  await click('share-lineup'); ok(mandato === tx, 'che apre la condivisione del telefono con quel testo'); delete ctx.navigator.share; T.ui.view = 'dashboard'; }

// ---------- 21. Privacy e dati, recupero via email nascosto, tema, versione per gli store ----------
{ const cfg0 = ctx.TACTIQ_CONFIG, th0 = T.D.profile.theme; let p = T.VIEWS.privacy();
  ok(['Che cosa viene salvato', 'Che cosa non viene raccolto', 'Dove stanno i dati', 'Chi può vederli', 'Vedere, portare via, cancellare', 'Supabase', 'Elimina account e dati', 'gruppo di amici', 'segnalazione', 'senza più la tua email'].every(x => p.includes(x)) && /href="#account"/.test(p) && !/undefined|NaN/.test(p), 'la pagina «Privacy e dati» dice che cosa si salva, dove, chi lo vede e come cancellarlo');
  ok(!/@/.test(p) && /scrivi a lui/.test(p), 'senza un contatto in config.js rimanda all’amministratore');
  ctx.TACTIQ_CONFIG = Object.assign({}, cfg0, { contact: 'admin@example.test <b>' }); p = T.VIEWS.privacy(); ok(/admin@example\.test &lt;b&gt;/.test(p), 'con il contatto in config.js lo mostra (ripulito)');
  T.setSB({}); const acc = T.VIEWS.login(); T.setSB(null);
  ok(T.gate('privacy') === 'privacy' && /href="#privacy"/.test(T.vAltro()) && /href="#privacy"/.test(acc), 'si apre da Altro e dalla schermata di accesso, anche senza account');
  ctx.TACTIQ_CONFIG = cfg0; let r = T.VIEWS.recupero(); ok(!/via email/.test(r) && !/rec-send/.test(r) && /password provvisoria/.test(r), 'in «Password dimenticata» il recupero via email non si vede più');
  ctx.TACTIQ_CONFIG = Object.assign({}, cfg0, { emailRecovery: true }); r = T.VIEWS.recupero(); ok(/via email/.test(r) && /rec-send/.test(r), 'torna solo con emailRecovery in config.js'); ctx.TACTIQ_CONFIG = cfg0;
  ok(!/Automatico/.test((T.vAltro().match(/<legend class="f">Tema<\/legend>[\s\S]*?<\/fieldset>/) || [''])[0]) && /Notte/.test(T.vAltro()) && /Chiaro/.test(T.vAltro()), 'il tema si sceglie tra Notte e Chiaro');
  T.D.profile.theme = 'auto'; ctx.matchMedia = () => ({ matches: true }); T.applyTheme(); const a1 = T.D.profile.theme; T.D.profile.theme = 'auto'; ctx.matchMedia = () => ({ matches: false }); T.applyTheme();
  ok(a1 === 'light' && T.D.profile.theme === 'dark', 'chi aveva «Automatico» tiene il tema che il suo telefono stava mostrando'); T.D.profile.theme = th0; T.applyTheme();
  let chiesto = 0; const f0 = ctx.fetch; ctx.fetch = async () => { chiesto++; return { ok: false, json: async () => ({}) }; }; ctx.Capacitor = { isNativePlatform: () => true, nativePromise: async () => ({}) }; ctx.TACTIQ_VERSION = '1.0.1';
  ctx.TACTIQ_CONFIG = Object.assign({}, cfg0, { githubRepo: 'x/y', store: true }); await T.checkUpdate(); const conStore = chiesto;
  ctx.TACTIQ_CONFIG = Object.assign({}, cfg0, { githubRepo: 'x/y' }); await T.checkUpdate(); ok(conStore === 0 && chiesto >= 1, 'nella versione per gli store l’app non cerca aggiornamenti su GitHub; in quella di oggi sì');
  delete ctx.Capacitor; ctx.fetch = f0; ctx.TACTIQ_CONFIG = cfg0; ctx.TACTIQ_VERSION = undefined; }

// ---------- 22. Novità dopo un aggiornamento ----------
{ const wait = ms => new Promise(r => setTimeout(r, ms)), P = T.D.profile, n0 = P.news, m0 = T.getMode(); let chiamate = 0, elenco = [{ id: 'g1', name: 'Amici', code: 'ABC234', n: 2 }], manca = false;
  const SB = { rpc: nome => { chiamate++; return Promise.resolve(manca ? { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } } : { data: nome === 'tactiq_group_list' ? elenco : 'ok', error: null }); } };
  const pulisci = () => { T.ui.grp = undefined; T.ui.bOff = false; T.ui.board = null; };
  delete P.news; T.setMode('local', false); pulisci(); let d = T.vDashboard();
  ok(/Novità di questa versione/.test(d) && /<strong>Rigori<\/strong>/.test(d) && /Condividi la formazione/.test(d) && !/Classifica tra amici/.test(d) && /data-act="news-ok" data-go="gioca"/.test(d) && !/undefined|NaN/.test(T.newsHtml()), 'dopo l’aggiornamento la Dashboard mostra le novità; senza server non parla dei gruppi');
  T.setMode('db', false); T.setSB(SB); pulisci(); d = T.newsHtml(); ok(d === '' && chiamate === 1, 'con il server aspetta di sapere se i gruppi ci sono, con una sola richiesta'); await wait(20);
  d = T.vDashboard(); ok(/Classifica tra amici/.test(d) && /data-go="g-vf"/.test(d) && /Apri la Sfida del giorno/.test(d) && chiamate === 1, 'se i gruppi sono attivi li annuncia e porta alla Sfida del giorno');
  pulisci(); manca = true; T.newsHtml(); await wait(20); d = T.newsHtml(); ok(/Novità/.test(d) && !/Classifica tra amici/.test(d) && /data-go="gioca"/.test(d), 'se sul server i gruppi non ci sono, non li promette'); manca = false;
  // chi aveva già letto le novità della versione precedente vede solo quella nuova, subito e senza chiedere nulla al server
  pulisci(); P.news = T.NEWS.prev; chiamate = 0; d = T.vDashboard();
  ok(T.NEWS.prev && T.NEWS.prev !== T.NEWS.id && /Novità di questa versione/.test(d) && /<strong>Rigori<\/strong>/.test(d) && /<strong>Palleggi<\/strong> e <strong>Torello<\/strong>/.test(d) && /<strong>Chi manca\?<\/strong>/.test(d) && /<strong>Partite e risultati<\/strong>/.test(d) && !/Condividi la formazione|Classifica tra amici/.test(d) && /data-act="news-ok" data-go="gioca"/.test(d) && (T.newsHtml().match(/<li>/g) || []).length === 4 && chiamate === 0, 'chi ha già letto le novità precedenti vede solo le quattro di questa versione (giochi nuovi, Chi manca?, quiz uniti, Rigori), con il pulsante che porta a Gioca');
  delete P.news; pulisci(); T.newsHtml(); await wait(20);
  ok(/© 2026–2027 Lorenzo Leone\. Tutti i diritti riservati\./.test(T.vAltro()), 'in fondo ad Altro c’è la riga sui diritti');
  await click('news-ok', {}); ok(P.news === T.NEWS.id && T.newsHtml() === '' && !/Novità di questa versione/.test(T.vDashboard()), '«Ho capito» la chiude per sempre: resta scritto nel profilo, quindi vale su tutti i dispositivi');
  T.setSB(null); T.setMode(m0[0], m0[1]); pulisci(); if (n0 === undefined) delete P.news; else P.news = n0; }

// ---------- 23. Termini d'uso ----------
{ const cfg0 = ctx.TACTIQ_CONFIG; let p = T.VIEWS.termini();
  ok(['Che cos’è TACTIQ', 'indipendente', 'Chi può usarla', '14 anni', 'Il tuo account', 'Come comportarsi', 'Stime e giochi', 'così com’è', 'Diritti', 'Lorenzo Leone', 'Modifiche e contatti', 'href="#privacy"', 'Segnala un problema'].every(x => p.includes(x)) && !/undefined|NaN/.test(p),
    'Termini d’uso: che cos’è l’app, chi può usarla, account, comportamento, stime, limiti, diritti, contatti');
  ctx.TACTIQ_CONFIG = Object.assign({}, cfg0, { contact: 'admin@example.test <b>' }); p = T.VIEWS.termini(); ok(/admin@example\.test &lt;b&gt;/.test(p) && !/Segnala un problema/.test(p), 'con il contatto in config.js lo mostra (ripulito)'); ctx.TACTIQ_CONFIG = cfg0;
  T.setSB({}); const acc = T.VIEWS.login(), P0 = T.D.profile; T.D.profile = null; const reg = T.VIEWS.registrazione(); T.D.profile = P0; T.setSB(null);
  ok(T.gate('termini') === 'termini' && /href="#termini"/.test(T.vAltro()) && /href="#termini"/.test(acc) && /Ho letto <a href="#privacy">Privacy e dati<\/a> e i <a href="#termini">Termini d’uso<\/a>/.test(reg), 'si aprono da Altro, dalla schermata di accesso e dalla registrazione, anche senza account');
  const pr = T.VIEWS.privacy(); ok(/quante volte apri ciascun gioco/.test(pr) && /quante volte viene aperto ogni gioco da tutti insieme/.test(pr), 'la pagina della privacy dichiara il conteggio delle aperture dei giochi e che l’amministratore ne vede solo il totale'); }

// ---------- 24. Giochi più aperti (Statistiche utenti) ----------
{ const wait = ms => new Promise(r => setTimeout(r, ms)), m0 = T.getMode(), v0 = T.ui.view; let modo = 'ok'; const chi = [], quante = () => chi.filter(n => n === 'tactiq_game_stats').length;
  const dati = { giochi: [{ k: 'g-torello', n: 40, u: 3 }, { k: 'g-palleggi', n: 90, u: 5 }, { k: 'g-schieri', n: 2, u: 1 }, { k: '<b>x', n: 5, u: 1 }, { k: 'g-vf', n: 'tanti', u: 1 }, { k: 'g-palleggi', n: 7, u: 1 }, { k: 'g-memory', n: 1, u: 0 }, null], giocatori: 6, at: 'x' };
  const stat = { utenti: 3, attivi7: 2, attivi30: 3, nuovi7: 1, squadre: 2, formazioni: 4, classic: 1, mantra: 1, settimane: [], perGiornata: [], at: '2027-01-02T10:00:00Z' };
  T.setSB({ rpc: n => { chi.push(n); return Promise.resolve(n === 'tactiq_stats' ? { data: stat, error: null } : modo === 'ok' ? { data: dati, error: null } : modo === 'manca' ? { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } } : { data: null, error: { message: 'rete giù' } }); } });
  const apri = async () => { T.VIEWS['admin-stats'](); await wait(20); T.VIEWS['admin-stats'](); await wait(20); return T.VIEWS['admin-stats'](); };
  T.setMode('db', false); T.ui.view = 'admin-stats'; T.ui.stats = null; T.ui.gstats = null; let h = T.VIEWS['admin-stats']();
  ok(/riservata all’amministratore/.test(h) && chi.length === 0, 'chi non è amministratore non vede nulla e non parte nessuna richiesta');
  T.setMode('db', true); h = await apri(); const gs = h.slice(h.indexOf('Giochi più aperti'));
  ok(/Giochi più aperti/.test(h) && gs.indexOf('>Palleggi<') > 0 && gs.indexOf('>Palleggi<') < gs.indexOf('>Torello<') && /<strong>90<\/strong> · 5 persone/.test(gs) && /<strong>1<\/strong> · 1 persona</.test(gs) && (gs.match(/class="gsr"/g) || []).length === 4 && quante() === 1 && !/undefined|NaN/.test(h),
    'l’amministratore vede i giochi dal più aperto, con aperture e persone; la richiesta parte una volta sola');
  ok(/Chi schieri\? \(tolto\)/.test(gs) && !/<b>x|tanti/.test(gs) && !/<strong>7<\/strong>/.test(gs), 'i giochi che non ci sono più hanno comunque un nome; righe rovinate o doppie vengono scartate');
  ok(/Mai aperti finora: [^<]*Serpentina/.test(gs) && !/Mai aperti finora: [^<]*Palleggi/.test(gs), 'sotto c’è l’elenco dei giochi mai aperti');
  await click('stats-reload', {}); await wait(20); ok(quante() === 2 && T.ui.gstats && T.ui.gstats.list.length === 4, '«Aggiorna» ricarica anche questo riquadro');
  T.ui.stats = null; T.ui.gstats = null; modo = 'manca'; h = await apri(); ok(/11-giochi-piu-aperti\.sql/.test(h) && /iscritti/.test(h), 'se la funzione non è installata il riquadro dice quale file eseguire, e il resto delle statistiche si vede lo stesso');
  T.ui.gstats = null; modo = 'rete'; h = await apri(); ok(/Non sono riuscito a caricarli/.test(h), 'senza rete lo dice, senza nominare file da installare');
  T.ui.gstats = null; modo = 'ok'; dati.giochi = []; h = await apri(); ok(/Ancora nessuna apertura contata/.test(h), 'senza aperture contate lo spiega');
  T.setSB(null); T.setMode(m0[0], m0[1]); T.ui.view = v0; T.ui.stats = null; T.ui.gstats = null; }

console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati');
process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERRORE imprevisto: ' + (e && e.stack || e)); process.exit(1); });
