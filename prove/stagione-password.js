// Prova della stagione (ricavata dalla data, fissabile in config.js, con ripiego sul calendario precedente)
// e della lunghezza minima delle password.
// Uso: node stagione-password.js <cartella tactiq> <calendario.json>
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], CAL = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const { html } = require('./sorgente')(ROOT);
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();';
if (!src.includes(tail)) throw new Error('coda dello script non trovata');
src = src.replace(tail, 'globalThis.__T={route,dataRetry,gate,vRecupero,vAccount,D,ui,CAP,SEASON,calPath,PASS_MIN,loadCalData,calp:()=>CALP,calState:()=>CAL_STATE,setMode:(m,o)=>{MODE=m;IS_OWNER=o;},setSB:v=>{SB=v;},setUID:v=>{UID=v;}};\n})();');

let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ERRORE ') + m); if (!c) fail++; };
const J = x => JSON.stringify(x);

// Avvia l'app in un ambiente finto, con l'orologio fermo alla data indicata e la configurazione data.
function avvia(quando, config) {
  const elem = () => new Proxy(function () {}, { get: (t, k) => k === 'classList' ? { toggle() {}, add() {}, remove() {} } : k === Symbol.toPrimitive ? () => '' : elem(), set: () => true, apply: () => elem() });
  const store = {}, listeners = {}, els = {};
  const ctx = {
    console, setTimeout, clearTimeout, Promise, JSON, Math, Map, Set, Symbol, Proxy, Intl,
    document: { querySelector: s => els[s] || elem(), querySelectorAll: () => [], addEventListener: (k, f) => { (listeners[k] = listeners[k] || []).push(f); }, createElement: () => elem(), body: elem(), documentElement: elem(), contains: () => false, activeElement: null },
    location: { hash: '' }, history: { replaceState() {} }, navigator: { userAgent: 'node', platform: 'x', maxTouchPoints: 0 },
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    matchMedia: () => ({ matches: false }), FileReader: function () {},
  };
  if (config) ctx.TACTIQ_CONFIG = config;
  ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {}; ctx.scrollTo = () => {};
  vm.createContext(ctx);
  // orologio finto: «adesso» è la data chiesta
  vm.runInContext(`(()=>{const R=Date,T0=${new Date(quando).getTime()};globalThis.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(T0);}static now(){return T0;}};})()`, ctx);
  vm.runInContext(src, ctx, { filename: 'index.html<script>' });
  const T = ctx.__T;
  const click = async (act, data) => { const t = { tagName: 'BUTTON', dataset: Object.assign({ act }, data) }; for (const f of listeners.click) await f({ target: { closest: () => t } }); };
  // archivio finto: ricorda che cosa viene letto e scritto
  const docs = {}, letti = [], scritti = [];
  T.CAP.db = { doc: p => ({ get: async () => { letti.push(p); return { exists: p in docs, data: () => docs[p] }; }, set: async v => { scritti.push(p); docs[p] = JSON.parse(J(v)); } }) };
  return { T, els, click, docs, letti, scritti };
}

(async () => {
  // ---------- 1. La stagione si ricava dalla data ----------
  const st = (quando, config) => avvia(quando, config).T;
  let T = st('2026-12-31T10:00:00Z');
  ok(T.SEASON === 2026 && T.calp() === 'calendario/serie-a-2026-27', `oggi: stagione ${T.SEASON}, calendario ${T.calp()}`);
  ok(st('2027-06-30T21:00:00Z').SEASON === 2026, '30 giugno 2027: ancora la stagione 2026/27');
  T = st('2027-07-01T00:30:00Z'); ok(T.SEASON === 2027 && T.calp() === 'calendario/serie-a-2027-28', `1 luglio 2027: stagione ${T.SEASON}, calendario ${T.calp()}`);
  T = st('2030-01-15T10:00:00Z'); ok(T.SEASON === 2029 && T.calp() === 'calendario/serie-a-2029-30', `gennaio 2030: ${T.calp()}`);
  ok(T.calPath(2099) === 'calendario/serie-a-2099-00' && T.calPath(2009) === 'calendario/serie-a-2009-10', 'nome del calendario giusto anche a cavallo di decennio e di secolo');
  // ---------- 2. La stagione si può fissare in config.js ----------
  ok(st('2027-08-20T10:00:00Z', { season: 2026 }).SEASON === 2026, 'config.js con season: 2026 → resta la 2026/27 anche ad agosto 2027');
  ok(st('2026-12-31T10:00:00Z', { season: '2027' }).SEASON === 2027, 'season scritta tra virgolette: accettata');
  ok(st('2026-12-31T10:00:00Z', { season: 'abc' }).SEASON === 2026 && st('2026-12-31T10:00:00Z', { season: 0 }).SEASON === 2026 && st('2026-12-31T10:00:00Z', { season: 27 }).SEASON === 2026, 'season sbagliata (testo, zero, due cifre): si torna alla data');
  const cfgTxt = fs.readFileSync(path.join(ROOT, 'www/config.js'), 'utf8'); const w = {}; new Function('window', cfgTxt)(w);
  ok(w.TACTIQ_CONFIG && w.TACTIQ_CONFIG.season === undefined && /season/.test(cfgTxt), 'config.js del progetto: la stagione è spiegata ma non fissata');

  // ---------- 3. Inizio stagione: se il calendario nuovo non c'è, resta quello precedente ----------
  const VECCHIO = 'calendario/serie-a-2026-27', NUOVO = 'calendario/serie-a-2027-28';
  const nuovoCal = { giornate: [{ n: 1, matches: [{ h: 'Inter', a: 'Milan', d: '2027-08-22T18:45:00Z' }] }], auto: true };
  let A = avvia('2027-07-10T10:00:00Z'); A.docs[VECCHIO] = CAL; await A.T.loadCalData();
  ok(A.T.calp() === VECCHIO && A.T.D.cal && A.T.D.cal.giornate.length === CAL.giornate.length && A.T.calState() === 'ok', 'luglio 2027, calendario nuovo assente: l’app mostra ancora quello 2026/27');
  ok(A.letti[0] === NUOVO && A.letti[1] === VECCHIO, 'cerca prima il calendario nuovo, poi quello precedente');
  A = avvia('2027-07-10T10:00:00Z'); A.docs[VECCHIO] = CAL; A.docs[NUOVO] = { giornate: [], auto: true }; await A.T.loadCalData();
  ok(A.T.calp() === VECCHIO && A.T.D.cal.giornate.length === CAL.giornate.length, 'calendario nuovo presente ma vuoto: resta quello precedente');
  A = avvia('2027-07-20T10:00:00Z'); A.docs[VECCHIO] = CAL; A.docs[NUOVO] = nuovoCal; await A.T.loadCalData();
  ok(A.T.calp() === NUOVO && A.T.D.cal.giornate.length === 1, 'calendario nuovo pubblicato: l’app passa a quello');
  A = avvia('2027-07-10T10:00:00Z'); await A.T.loadCalData();
  ok(A.T.D.cal === null && A.T.calState() === 'none', 'nessun calendario: nessun blocco, l’app dice che non è disponibile');
  A = avvia('2026-12-31T10:00:00Z'); A.docs[VECCHIO] = CAL; await A.T.loadCalData();
  ok(A.T.calp() === VECCHIO && A.letti.filter(p => /serie-a/.test(p)).length === 1, 'in stagione: il calendario si legge una volta sola, come prima');

  // ---------- 4. Le modifiche dell'amministratore finiscono nel calendario in uso ----------
  const salva = async (B, g, h) => { B.T.setMode('db', true); const m = B.T.D.cal.giornate.find(r => r.n === g).matches.find(x => x.h === h);
    Object.assign(B.els, { '#hs': { value: '1' }, '#as': { value: '0' }, '#mDate': { value: new Date(m.d).toISOString().slice(0, 10) }, '#mTime': { value: '18:00' }, '#mTbc': { checked: false }, '#mErr': { textContent: '' } });
    B.scritti.length = 0; await B.click('save-result', { g: String(g), h }); return B.scritti.slice(); };
  A = avvia('2027-07-10T10:00:00Z'); A.docs[VECCHIO] = CAL; await A.T.loadCalData();
  const g0 = CAL.giornate[CAL.giornate.length - 1];
  ok(J(await salva(A, g0.n, g0.matches[0].h)) === J([VECCHIO]), 'col ripiego attivo un risultato viene salvato nel calendario 2026/27, quello mostrato');
  A = avvia('2027-07-20T10:00:00Z'); A.docs[VECCHIO] = CAL; A.docs[NUOVO] = nuovoCal; await A.T.loadCalData();
  ok(J(await salva(A, 1, 'Inter')) === J([NUOVO]) && A.docs[NUOVO].giornate[0].matches[0].hs === 1, 'col calendario nuovo in uso il risultato va in quello nuovo');

  // ---------- 5. Password: minimo 8 caratteri ----------
  ok(!/almeno 6 caratteri/.test(html) && (html.match(/almeno (8|\$\{PASS_MIN\}) caratteri/g) || []).length >= 6, 'le schermate chiedono «almeno 8 caratteri»');
  A = avvia('2026-12-31T10:00:00Z'); T = A.T; ok(T.PASS_MIN === 8, 'minimo impostato a 8');
  const chiamate = [];
  const errore = { error: { message: 'fermata di prova' } };
  T.setSB({ auth: { updateUser: async x => { chiamate.push(['cambia', x.password]); return { error: null }; }, signUp: async x => { chiamate.push(['registra', x.password]); return Object.assign({ data: {} }, errore); },
    verifyOtp: async x => { chiamate.push(['codice', x.token]); return errore; }, signInWithPassword: async x => { chiamate.push(['accedi', x.password]); return Object.assign({ data: {} }, errore); } },
    rpc: async (n, p) => { chiamate.push([n, p.p_password]); return { data: true, error: null }; } });
  const campo = v => ({ value: v, textContent: '', checked: true, type: 'password' });
  // cambio password
  Object.assign(A.els, { '#npPass': campo('abcdefg'), '#npErr': campo('') }); await A.click('change-pass');
  ok(chiamate.length === 0 && /almeno 8 caratteri/.test(A.els['#npErr'].textContent), 'cambio password con 7 caratteri: rifiutato — ' + A.els['#npErr'].textContent);
  A.els['#npPass'] = campo('abcdefgh'); await A.click('change-pass');
  ok(J(chiamate) === J([['cambia', 'abcdefgh']]), 'cambio password con 8 caratteri: accettato');
  // password provvisoria dell'amministratore
  chiamate.length = 0; Object.assign(A.els, { '#apEmail': campo('prova@example.test'), '#apPass': campo('1234567'), '#apErr': campo(''), '#apOk': campo('') }); await A.click('ap-set');
  ok(chiamate.length === 0 && /almeno 8 caratteri/.test(A.els['#apErr'].textContent), 'password provvisoria di 7 caratteri: rifiutata');
  A.els['#apPass'] = campo('12345678'); await A.click('ap-set');
  ok(J(chiamate) === J([['tactiq_admin_set_password', '12345678']]), 'password provvisoria di 8 caratteri: accettata');
  // recupero con codice
  chiamate.length = 0; T.ui.rEmail = 'prova@example.test'; Object.assign(A.els, { '#authErr': campo(''), '#rcCode': campo('123456'), '#rcPass': campo('abcdefg') }); await A.click('rec-confirm');
  ok(chiamate.length === 0 && /almeno 8 caratteri/.test(A.els['#authErr'].textContent), 'recupero con codice e password di 7 caratteri: rifiutato');
  A.els['#rcPass'] = campo('abcdefgh'); await A.click('rec-confirm');
  ok(J(chiamate) === J([['codice', '123456']]), 'recupero con password di 8 caratteri: si procede alla verifica del codice');
  // registrazione
  chiamate.length = 0; T.setUID(null); Object.assign(A.els, { '#authErr': campo(''), '#nick': campo('Prova'), '#terms': campo(''), '#rEmail': campo('prova@example.test'), '#rPass': campo('abcdefg'), '#rInv': campo('') }); await A.click('register');
  ok(chiamate.length === 0 && /almeno 8 caratteri/.test(A.els['#authErr'].textContent), 'registrazione con 7 caratteri: rifiutata — ' + A.els['#authErr'].textContent);
  A.els['#rPass'] = campo('abcdefgh'); await A.click('register');
  ok(J(chiamate) === J([['registra', 'abcdefgh']]), 'registrazione con 8 caratteri: accettata');
  // chi ha già una password corta deve poter ancora entrare
  chiamate.length = 0; Object.assign(A.els, { '#lEmail': campo('prova@example.test'), '#lPass': campo('abc123') }); await A.click('login');
  ok(J(chiamate) === J([['accedi', 'abc123']]), 'chi ha già una password di 6 caratteri può ancora accedere');

  // ---------- 6. Recupero con il codice personale, senza amministratore e senza email ----------
  { chiamate.length = 0; let risposta = { data: 'ok', error: null };
    T.setSB({ auth: { signInWithPassword: async x => { chiamate.push(['accedi', x.password]); return Object.assign({ data: {} }, errore); } }, rpc: async (n, p) => { chiamate.push([n, p]); return risposta; } });
    T.ui.view = 'recupero'; T.ui.rcProbe = undefined; T.vRecupero(); await new Promise(r => setTimeout(r, 0));
    ok(J(chiamate) === J([['tactiq_recovery_use', { p_email: '', p_code: '', p_password: '' }]]) && T.ui.rcProbe.on === true, 'la pagina chiede una volta al server se il recupero con codice esiste, senza mandare dati');
    let h = T.vRecupero(); ok(/id="ruCode"/.test(h) && /id="ruPass"/.test(h) && /Hai il codice di recupero\?/.test(h) && /Non hai il codice\?/.test(h) && h.indexOf('ruCode') < h.indexOf('password provvisoria'), 'se esiste, il recupero con codice è la prima cosa della pagina; l’amministratore resta come alternativa');
    T.ui.rcProbe = { on: false }; h = T.vRecupero(); ok(!/id="ruCode"/.test(h) && /Come rientrare/.test(h) && /password provvisoria/.test(h), 'se non esiste, la pagina resta com’era');
    chiamate.length = 0; Object.assign(A.els, { '#ruEmail': campo('prova@example.test'), '#ruCode': campo('ABCD-EFGH-JKLM-NPQR'), '#ruPass': campo('abcdefg'), '#ruErr': campo('') });
    await A.click('rc-use'); ok(chiamate.length === 0 && /almeno 8 caratteri/.test(A.els['#ruErr'].textContent), 'nuova password di 7 caratteri: rifiutata prima di chiamare il server');
    A.els['#ruPass'] = campo('abcdefgh'); A.els['#ruCode'] = campo('ABCD-EFGH'); await A.click('rc-use'); ok(chiamate.length === 0 && /16 caratteri/.test(A.els['#ruErr'].textContent), 'codice incompleto: rifiutato');
    A.els['#ruCode'] = campo('abcd efgh-jklm npqr'); await A.click('rc-use');
    ok(J(chiamate) === J([['tactiq_recovery_use', { p_email: 'prova@example.test', p_code: 'abcd efgh-jklm npqr', p_password: 'abcdefgh' }], ['accedi', 'abcdefgh']]), 'codice giusto: la password cambia e l’app prova subito a entrare con quella nuova');
    for (const [r, attesa] of [['non_valido', /Email o codice non corretti/], ['bloccato', /15 minuti/], ['affollato', /aspetta un minuto/], ['password_non_valida', /tra 8 e 72 caratteri/]]) { chiamate.length = 0; risposta = { data: r, error: null }; await A.click('rc-use'); ok(chiamate.length === 1 && attesa.test(A.els['#ruErr'].textContent), 'risposta «' + r + '» del server: ' + A.els['#ruErr'].textContent); }
    risposta = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }; await A.click('rc-use'); ok(/non è attivo/.test(A.els['#ruErr'].textContent), 'server senza la funzione: si rimanda all’amministratore');
    // il pannello in Account e dati
    T.setMode('db', false); T.setUID('u1'); T.D.profile = { nick: 'Prova', theme: 'dark' }; T.ui.view = 'account'; T.ui.rcNew = null; T.ui.rc = { at: null }; h = T.vAccount();
    ok(/Codice di recupero/.test(h) && /Non hai ancora un codice di recupero/.test(h) && /data-act="rc-new"/.test(h), 'in Account e dati chi non ha il codice può crearlo');
    chiamate.length = 0; risposta = { data: 'ABCD-EFGH-JKLM-NPQR', error: null }; A.els['#rcErr'] = campo(''); await A.click('rc-new'); h = T.vAccount();
    ok(J(chiamate.map(c => c[0])) === J(['tactiq_recovery_new']) && T.ui.rcNew === 'ABCD-EFGH-JKLM-NPQR' && /ABCD-EFGH-JKLM-NPQR/.test(h) && /Lo vedi solo adesso/.test(h), 'il codice lo sceglie il server e si vede una volta sola');
    await A.click('rc-done'); h = T.vAccount(); ok(T.ui.rcNew === null && !/ABCD-EFGH/.test(h) && /Hai un codice di recupero creato il/.test(h) && /Crea un nuovo codice/.test(h), 'dopo «L’ho salvato» il codice non si vede più: resta solo la data');
    chiamate.length = 0; await A.click('rc-new'); ok(chiamate.length === 0 && /Tocca ancora/.test(T.vAccount()), 'rifarlo chiede due tocchi, perché quello vecchio smette di valere');
    await A.click('rc-new'); ok(chiamate.length === 1, 'al secondo tocco il codice nuovo viene creato'); T.ui.rcNew = null;
    T.ui.rc = { off: true }; ok(!/Codice di recupero/.test(T.vAccount()), 'se il server non offre il codice di recupero, il pannello non compare'); }
  // chi entra con una password corta viene riconosciuto, ma non bloccato
  { const catena = () => { const p = new Proxy(function () {}, { get: (t, k) => k === 'then' ? (res => res({ data: null, error: null })) : () => p }); return p; };
    const sessione = { user: { id: 'u1', email: 'prova@example.test' } };
    T.setSB({ auth: { signInWithPassword: async () => ({ data: { session: sessione }, error: null }) }, from: () => catena(), rpc: async () => ({ data: null, error: null }) });
    T.ui.weakPw = false; Object.assign(A.els, { '#lEmail': campo('prova@example.test'), '#lPass': campo('abc123'), '#authErr': campo('') }); await A.click('login');
    ok(T.ui.weakPw === true && A.els['#authErr'].textContent === '', 'accesso con una password di 6 caratteri: entra, e l’app si segna di invitarlo a cambiarla');
    A.els['#lPass'] = campo('abcdefgh'); await A.click('login'); ok(T.ui.weakPw === false, 'accesso con 8 caratteri: nessun invito');
    // accesso valido ma dati irraggiungibili e nessuna copia sul telefono
    const rotta = () => { const p = new Proxy(function () {}, { get: (t, k) => k === 'then' ? (res => res({ data: null, error: { message: 'Failed to fetch' } })) : () => p }); return p; };
    const se9 = { user: { id: 'u9', email: 'nove@example.test' } }; let giu = true;
    T.setSB({ auth: { signInWithPassword: async () => ({ data: { session: se9 }, error: null }), signOut: async () => ({}) }, from: () => giu ? rotta() : catena(), rpc: async () => ({ data: null, error: null }) });
    Object.assign(A.els, { '#app': { innerHTML: '' }, '#tabbar': { hidden: false }, '#teamPill': { hidden: false }, '#lEmail': campo('nove@example.test') });
    await A.click('login'); const pag = A.els['#app'].innerHTML;
    ok(!!T.ui.dataErr && /Dati non raggiungibili/.test(pag) && /data-act="data-retry"/.test(pag) && /data-act="logout"/.test(pag) && A.els['#tabbar'].hidden === true, 'accesso riuscito ma dati irraggiungibili: la pagina lo dice e offre «Riprova» ed «Esci»');
    A.els['#app'].innerHTML = ''; T.route(); ok(/Dati non raggiungibili/.test(A.els['#app'].innerHTML) && !/Completa il profilo/.test(A.els['#app'].innerHTML), 'e non compare più «Completa il profilo» al posto dell’avviso');
    await A.click('data-retry'); ok(!!T.ui.dataErr && /Dati non raggiungibili/.test(A.els['#app'].innerHTML), '«Riprova» con la rete ancora giù: l’avviso resta');
    giu = false; await A.click('data-retry'); ok(T.ui.dataErr == null, '«Riprova» con la rete tornata: i dati si caricano e l’avviso sparisce'); }

  console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERRORE della prova:', e && e.stack || e); process.exit(1); });
