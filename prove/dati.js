// Prova dello strato dati con un Supabase finto e più dispositivi che usano lo stesso account.
// Uso: node dati.js <cartella tactiq> <calendario.json>
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2], CAL = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
let src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tail = 'boot();\n})();'; if (!src.includes(tail)) throw new Error('coda non trovata');
src = src.replace(tail, 'globalThis.__T={D,ui,saveDoc,refreshAll,retrySaves,render,route,SAVE,VER,doImport,fixTeams,sessionLost,unsaved,currentRound,vDashboard,get UID(){return UID;},get OWNER(){return IS_OWNER;}};globalThis.__ready=boot();\n})();');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ERRORE ') + m); if (!c) fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- il "server"
const sql = fs.readFileSync(path.join(ROOT, 'supabase/02-dati-iniziali.sql'), 'utf8');
const server = {}; let tick = 0; const stamp = () => new Date(Date.UTC(2026, 11, 30, 10, 0, 0, ++tick)).toISOString().replace('Z', '+00:00');
for (const m of sql.matchAll(/values \('([^']+)', \$tq\$([\s\S]*?)\$tq\$::jsonb/g)) server[m[1]] = { data: JSON.parse(m[2]), updated_at: stamp() };
server['calendario/serie-a-2026-27'] = { data: CAL, updated_at: stamp() };
const UIDX = 'u-1', up = k => 'data/users/' + UIDX + '/' + k;
const players = []; for (let i = 0; i < server['listone/meta'].data.chunks; i++) players.push(...server['listone/part' + i].data.players);
const ros = players.filter(p => p.st && p.st.pv).slice(0, 25).map(p => ({ pid: p.id, price: p.qa || 1 }));
const squadra = () => ({ active: 't1', list: [{ id: 't1', name: 'Prova', league: { name: 'Lega', mode: 'classic', budget: 500, size: 25, participants: 10, por: 3, mod: { on: true, rules: [{ min: 6, bonus: 1 }] } }, roster: JSON.parse(JSON.stringify(ros)), lineups: [], market: [], tactic: { module: 'auto', overrides: {} } }] });
server[up('profile')] = { data: { nick: 'Prova', theme: 'dark' }, updated_at: stamp() };
server[up('teams')] = { data: squadra(), updated_at: stamp() };
const srv = k => server[up(k)] && server[up(k)].data;

// ---------- un dispositivo
function device(name, store) {
  const dev = { name, net: true, session: { user: { id: UIDX, email: 'prova@example.test' } }, store: store || {}, authCb: null, toasts: [] };
  const elem = () => new Proxy(function () {}, { get: (t, k) => k === 'classList' ? { toggle() {}, add() {}, remove() {} } : k === Symbol.toPrimitive ? () => '' : elem(), set: () => true, apply: () => elem() });
  const els = { '#app': { innerHTML: '' }, '#syncBar': { innerHTML: '', hidden: true, className: '' }, '#toast': { set textContent(v) { dev.toasts.push(v); }, hidden: true }, '#sheetWrap': { hidden: true }, '#tabbar': { hidden: true }, '#teamPill': { hidden: true, textContent: '' } };
  dev.els = els; const listeners = {};
  const allowed = p => !p.startsWith('data/users/') || (dev.session && p.startsWith('data/users/' + dev.session.user.id + '/'));
  const builder = table => { const q = { op: 'select', f: [], body: null, single: false, ret: false };
    const b = { select() { if (q.op === 'select') q.op = 'select'; else q.ret = true; return b; }, update(x) { q.op = 'update'; q.body = x; return b; }, insert(x) { q.op = 'insert'; q.body = x; return b; }, upsert(x) { q.op = 'upsert'; q.body = x; return b; }, delete() { q.op = 'delete'; return b; },
      eq(c, v) { q.f.push(r => r[c] === v); return b; }, in(c, a) { q.f.push(r => a.includes(r[c])); return b; }, maybeSingle() { q.single = true; return b; },
      then(res, rej) { return Promise.resolve().then(() => {
        if (!dev.net) return { data: null, error: { message: 'TypeError: Failed to fetch' } };
        if (table === 'admins') return { data: null, error: null };
        const rows = () => Object.keys(server).filter(allowed).map(p => ({ path: p, data: server[p].data, updated_at: server[p].updated_at })).filter(r => q.f.every(fn => fn(r)));
        if (q.op === 'select') { const r = rows(); return { data: q.single ? (r[0] || null) : r, error: null }; }
        if (q.op === 'update') { const r = rows(); r.forEach(x => { server[x.path] = { data: JSON.parse(JSON.stringify(q.body.data)), updated_at: q.body.updated_at.replace('Z', '+00:00') }; }); return { data: r.map(x => ({ updated_at: server[x.path].updated_at })), error: null }; }
        if (q.op === 'insert' || q.op === 'upsert') { const p = q.body.path; if (!allowed(p) || !dev.session) return { data: null, error: { message: 'row-level security', code: '42501' } };
          if (q.op === 'insert' && server[p]) return { data: null, error: { message: 'duplicate key', code: '23505' } };
          server[p] = { data: JSON.parse(JSON.stringify(q.body.data)), updated_at: String(q.body.updated_at).replace('Z', '+00:00') }; return { data: [{ updated_at: server[p].updated_at }], error: null }; }
        if (q.op === 'delete') { rows().forEach(x => delete server[x.path]); return { data: null, error: null }; }
      }).then(res, rej); } };
    return b; };
  const SBm = { from: builder, rpc: async () => ({ data: null, error: { message: 'Could not find the function', code: 'PGRST202' } }),
    auth: { getSession: async () => dev.net || dev.session ? { data: { session: dev.session } } : { data: { session: null } }, onAuthStateChange(cb) { dev.authCb = cb; return { data: { subscription: {} } }; }, signOut: async () => { dev.session = null; } } };
  const ctx = { console: { log() {}, error() {} }, setTimeout, clearTimeout, setInterval: () => 0, Promise, JSON, Math, Map, Set, Symbol, Proxy, Intl, Uint32Array,
    document: { querySelector: s => els[s] || elem(), querySelectorAll: () => [], addEventListener: (k, f) => { (listeners[k] = listeners[k] || []).push(f); }, createElement: () => elem(), body: elem(), documentElement: elem(), contains: () => false, activeElement: null, visibilityState: 'visible' },
    location: { hash: '#dashboard', protocol: 'file:' }, history: { replaceState() {} }, navigator: { userAgent: 'node', platform: 'x', maxTouchPoints: 0, get onLine() { return dev.net; } },
    localStorage: { getItem: k => k in dev.store ? dev.store[k] : null, setItem: (k, v) => { dev.store[k] = String(v); }, removeItem: k => { delete dev.store[k]; } },
    matchMedia: () => ({ matches: false }), FileReader: function () {}, supabase: { createClient: () => SBm }, TACTIQ_CONFIG: { supabaseUrl: 'https://x.test', supabaseKey: 'k', season: 2026 } };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {}; ctx.scrollTo = () => {};
  vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'index.html<script>' });
  dev.T = ctx.__T; dev.ready = ctx.__ready; dev.listeners = listeners; dev.bar = () => els['#syncBar'].hidden ? '' : els['#syncBar'].innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  dev.click = async (act, data) => { const t = { tagName: 'BUTTON', dataset: Object.assign({ act }, data), disabled: false }; for (const f of listeners.click) await f({ target: { closest: () => t } }); };
  return dev;
}
const quiet = async d => { for (let i = 0; i < 40; i++) { await sleep(5); if (!Object.values(d.T.SAVE).some(s => s.p)) break; } };

(async () => {
  // 1. Due dispositivi aperti insieme
  const A = device('telefono'), B = device('computer'); await A.ready; await B.ready; await sleep(20);
  ok(A.T.UID === UIDX && A.T.D.teams.list[0].roster.length === 25 && B.T.D.teams.list[0].name === 'Prova', 'i due dispositivi partono con gli stessi dati');
  A.T.D.teams.list[0].name = 'Nome dal telefono'; await A.T.saveDoc('teams'); await quiet(A);
  ok(srv('teams').list[0].name === 'Nome dal telefono' && A.bar() === '', 'il telefono salva il nuovo nome');
  B.T.D.teams.list[0].roster.pop(); await B.T.saveDoc('teams'); await quiet(B);
  ok(srv('teams').list[0].name === 'Nome dal telefono' && srv('teams').list[0].roster.length === 25, 'il computer, rimasto indietro, NON cancella la modifica del telefono');
  ok(B.T.D.teams.list[0].name === 'Nome dal telefono' && /altro dispositivo/.test(B.bar()), 'il computer carica la versione più recente e avvisa: «' + B.bar().slice(0, 70) + '…»');
  await B.click('notice-ok'); ok(B.bar() === '', 'l’avviso si chiude con «Ho capito»');
  B.T.D.teams.list[0].roster.pop(); await B.T.saveDoc('teams'); await quiet(B);
  ok(srv('teams').list[0].name === 'Nome dal telefono' && srv('teams').list[0].roster.length === 24, 'ripetuta la modifica, sul server ci sono entrambe');
  // 2. Ricarica senza riaprire l'app
  await A.T.refreshAll(true); ok(A.T.D.teams.list[0].roster.length === 24, 'il telefono riceve la modifica del computer senza essere riavviato');
  const st = JSON.parse(JSON.stringify(server['listone/stato'].data)); st.updated = 'NUOVO BOLLETTINO'; server['listone/stato'] = { data: st, updated_at: stamp() };
  const cal2 = JSON.parse(JSON.stringify(CAL)); cal2.updated = 'CALENDARIO NUOVO'; server['calendario/serie-a-2026-27'] = { data: cal2, updated_at: stamp() };
  await A.T.refreshAll(true); ok(A.T.D.stato.updated === 'NUOVO BOLLETTINO' && A.T.D.cal.updated === 'CALENDARIO NUOVO', 'bollettino e calendario nuovi arrivano con l’app già aperta');
  const prima = tick; await A.T.refreshAll(true); ok(tick === prima && A.T.D.stato.updated === 'NUOVO BOLLETTINO', 'se non è cambiato nulla non ricarica nulla');
  // 3. Connessione che cade mentre si salva
  A.net = false; A.T.D.teams.list[0].name = 'Senza rete'; await A.T.saveDoc('teams'); await quiet(A);
  ok(srv('teams').list[0].name === 'Nome dal telefono' && A.T.unsaved() && /senza connessione/i.test(A.bar()), 'senza rete la modifica resta in attesa e la striscia lo dice: «' + A.bar().slice(0, 60) + '…»');
  ok(Object.keys(A.store).some(k => k.startsWith('tactiq-pend-')), 'la modifica in attesa è conservata sul dispositivo');
  A.net = true; A.T.retrySaves(); await quiet(A);
  ok(srv('teams').list[0].name === 'Senza rete' && !A.T.unsaved() && A.bar() === '' && !Object.keys(A.store).some(k => k.startsWith('tactiq-pend-')), 'tornata la rete, salva da solo e la striscia sparisce');
  // 4. App chiusa con una modifica in attesa, poi riaperta
  A.net = false; A.T.D.teams.list[0].name = 'Chiusa in attesa'; await A.T.saveDoc('teams'); await quiet(A);
  const A2 = device('telefono riaperto', A.store); await A2.ready; await quiet(A2); await sleep(20);
  ok(srv('teams').list[0].name === 'Chiusa in attesa' && !A2.T.unsaved(), 'riaprendo l’app con la rete, la modifica rimasta in attesa viene salvata');
  // 5. Stesso caso, ma nel frattempo un altro dispositivo ha cambiato i dati
  A2.net = false; A2.T.D.teams.list[0].name = 'Vecchia in attesa'; await A2.T.saveDoc('teams'); await quiet(A2);
  await B.T.refreshAll(true); B.T.D.teams.list[0].name = 'Dal computer'; await B.T.saveDoc('teams'); await quiet(B);
  const A3 = device('telefono riaperto 2', A2.store); await A3.ready; await quiet(A3); await sleep(20);
  ok(srv('teams').list[0].name === 'Dal computer' && A3.T.D.teams.list[0].name === 'Dal computer' && /senza connessione non sono state salvate/.test(A3.bar()), 'la modifica vecchia non sovrascrive quella più recente, e l’app lo spiega');
  // 6. Apertura senza connessione e con sessione scaduta: si vedono gli ultimi dati
  const off = device('telefono offline', Object.assign({}, A3.store)); off.net = false; off.session = null; await off.ready; await sleep(20);
  off.T.route();
  ok(off.T.UID === UIDX && off.T.ui.offline === true && off.T.D.teams.list[0].name === 'Dal computer' && off.T.D.listone && off.T.D.cal && off.T.currentRound, 'senza rete si apre con gli ultimi dati scaricati');
  ok(/Senza connessione: vedi i dati/.test(off.bar()) && !/Questa schermata non si apre/.test(off.els['#app'].innerHTML) && off.els['#app'].innerHTML.length > 500, 'la striscia dice a quando risalgono: «' + off.bar().slice(0, 60) + '…»');
  off.T.D.teams.list[0].name = 'Modifica offline'; await off.T.saveDoc('teams'); await quiet(off);
  ok(srv('teams').list[0].name === 'Dal computer' && off.T.unsaved(), 'le modifiche fatte offline restano in attesa');
  off.net = true; off.session = { user: { id: UIDX, email: 'prova@example.test' } }; await off.T.refreshAll(true); await quiet(off); await sleep(30); await quiet(off);
  ok(off.T.ui.offline === false && srv('teams').list[0].name === 'Modifica offline' && off.bar() === '', 'tornata la rete rientra da solo e salva la modifica');
  // 7. Sessione scaduta mentre l'app è aperta
  const C = device('sessione'); await C.ready; await sleep(20);
  C.session = null; C.T.D.teams.list[0].name = 'Dopo la scadenza'; await C.T.saveDoc('teams'); await quiet(C);
  ok(srv('teams').list[0].name === 'Modifica offline' && C.T.UID === null && /sessione è scaduta/.test(C.T.ui.authMsg || ''), 'con la sessione scaduta torna all’accesso e spiega perché, senza toccare i dati sul server');
  ok(Object.keys(C.store).some(k => k.startsWith('tactiq-pend-')), 'la modifica non salvata resta da parte per il prossimo accesso');
  const C2 = device('sessione 2'); await C2.ready; await sleep(20); C2.authCb('SIGNED_OUT'); await sleep(10);
  ok(C2.T.UID === null && /sessione è scaduta/.test(C2.T.ui.authMsg || ''), 'anche la chiusura della sessione dal server (password cambiata) riporta all’accesso');
  // 8. Dati rovinati sul server
  server[up('teams')] = { data: { active: 'zz', list: [{ id: 't1', name: 'Rotta', league: null, roster: 'boh', lineups: [null, { g: 3 }], tactic: 7 }, null, 'x'] }, updated_at: stamp() };
  const E = device('rovinati'); await E.ready; await sleep(20); E.T.route();
  const t0 = E.T.D.teams.list[0];
  ok(E.T.D.teams.list.length === 1 && t0.league.mode === 'classic' && Array.isArray(t0.roster) && t0.lineups.length === 1 && E.T.D.teams.active === 't1', 'una squadra con dati rovinati viene rimessa in ordine al caricamento');
  ok(!/Questa schermata non si apre/.test(E.els['#app'].innerHTML) && E.els['#app'].innerHTML.length > 300, 'e la Dashboard si apre');
  t0.league = null; E.T.render();
  ok(/Questa schermata non si apre/.test(E.els['#app'].innerHTML) && /Ricarica i dati/.test(E.els['#app'].innerHTML), 'se una schermata non riesce ad aprirsi compare una pagina con i rimedi, non uno schermo bloccato');
  await E.click('crash-reload'); ok(!/Questa schermata non si apre/.test(E.els['#app'].innerHTML), '«Ricarica i dati» rimette a posto la schermata');
  // 9. Backup
  const bk = { '#bkErr': { textContent: '' } }; Object.assign(E.els, bk);
  await E.T.doImport('{"app":"TACTIQ","teams":{"list":"rotto"}}'); ok(/non è un backup/.test(E.els['#bkErr'].textContent), 'un backup illeggibile viene rifiutato');
  E.els['#bkErr'].textContent = ''; await E.T.doImport(JSON.stringify({ app: 'TACTIQ', v: 2, profile: { nick: 'Dal backup' }, teams: squadra() })); await quiet(E);
  ok(E.els['#bkErr'].textContent === '' && srv('teams').list[0].name === 'Prova' && srv('teams').list[0].roster.length === 25 && srv('profile').nick === 'Dal backup', 'un backup valido viene importato e salvato');
  console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERRORE della prova:', e && e.stack || e); process.exit(1); });
