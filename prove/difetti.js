// Prova dei difetti corretti e delle modifiche al resto dell’app (Dashboard, Modificatore, squadra d’esempio, aiuto, formazione): calciatori usciti dal listone, statistiche vecchie, marcatori omonimi,
// anticipi e recuperi, dati sporchi, importazione del backup, giornata della Dashboard.
// Uso: node difetti.js <cartella tactiq> <cartella per i file di prova> <calendario.json> [classic|mantra]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3], CALF = process.argv[4], MODE_ = process.argv[5] || 'classic';
const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
if (!src.includes(tail)) throw new Error('coda dello script non trovata');
src = src.replace(tail, 'globalThis.__T={D,ui,E,CAP,currentLineup,topXI,vChiGioca,vFormazione,vDashboard,vTattica,vAnalisi,vCalendario,vAdmin,vGuida,vRosa,vCalciatore,dataNotes,confCount,romeOffset,romeParts,openResult,LP,playedRounds,selectedRound,currentRound,rounds,roster,team,EXC,pl,renderRList,vModificatore,vAltro,vAggiungi,vStatistiche,demoRoster,buildLineup,moduleDef,modules,slotEligible,untilTxt,VIEWS,TABOF,MROLES,canField,liveSc,isLate,firstMatch,coreMatches,kick,fixTeams,deepClean,safeId,doImport,route,remPlan,remSync,remHours,resetMarc:()=>{MARC=null;},setMode:(m,o)=>{MODE=m;IS_OWNER=o;}};\n})();');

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
{ const teams0 = JSON.stringify(T.D.teams); T.ui.view = 'aggiungi'; let h = T.vAggiungi(); ok(/data-act="demo-team"/.test(h), 'tra i modi di cominciare c’è «Prova con una squadra d’esempio»');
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
  ok(nomi() === 'getPending,cancel,checkPermissions,createChannel,schedule' && JSON.stringify(ultimo('cancel').notifications) === '[{"id":4117},{"id":4118}]' && ultimo('schedule').notifications[0].body.indexOf('Formazione confermata') === 0, 'confermata la formazione, i vecchi avvisi di TACTIQ vengono tolti (e solo quelli) e il nuovo dice «Formazione confermata»');
  setNow(T.kick(f) - 3 * 3600e3); chiamate = []; inAttesa = []; await T.remSync(); ok(ultimo('schedule').notifications[0].id === 4118, 'passata l’ora dell’avviso della 17ª, si riparte dalla giornata dopo');
  setNow(g17); await click('rem', { v: '24' }); ok(store['tactiq-rem'] === '24' && ultimo('schedule').notifications[0].schedule.at === new Date(T.kick(f) - 24 * 3600e3).toISOString() && /^Giornata 17 domani alle /.test(ultimo('schedule').notifications[0].title), 'con «Il giorno prima» l’avviso scatta 24 ore prima');
  chiamate = []; inAttesa = [{ id: 4117 }]; await click('rem', { v: '0' }); ok(store['tactiq-rem'] === '0' && nomi() === 'getPending,cancel' && T.remPlan().length === 0, 'spegnendoli, gli avvisi in attesa vengono tolti e non se ne programmano altri');
  permesso = 'denied'; chiamate = []; inAttesa = []; await click('rem', { v: '2' }); T.ui.view = 'altro';
  ok(store['tactiq-rem'] === '0' && !chiamate.some(c => c[1] === 'schedule') && T.ui.remDenied === true && /Impostazioni → App → TACTIQ → Notifiche/.test(T.vAltro()), 'se Android nega il permesso non si programma nulla e Altro spiega dove attivarlo');
  store['tactiq-rem'] = '4'; delete store['tactiq-rem-sig']; chiamate = []; await T.remSync(); ok(nomi() === 'getPending,checkPermissions' && T.ui.remDenied === true, 'se il permesso viene tolto dopo, l’app se ne accorge e non insiste');
  await click('rem', { v: '1' }); ok(store['tactiq-rem'] === '0', 'un valore che non è tra le scelte vale come «spento»');
  permesso = 'granted'; finto.nativePromise = async () => { throw new Error('ponte assente'); }; let rotto = false; try { await T.remSync(true); T.ui.view = 'dashboard'; T.vDashboard(); } catch (e) { rotto = true; } ok(!rotto, 'se il componente non risponde l’app continua a funzionare');
  delete ctx.Capacitor; delete store['tactiq-rem']; delete store['tactiq-rem-sig']; delete store['tactiq-rem-ask']; T.ui.remDenied = false; t.lineups = lu0; setNow(g17); }

console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati');
process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERRORE imprevisto: ' + (e && e.stack || e)); process.exit(1); });
