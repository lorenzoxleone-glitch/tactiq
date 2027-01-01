// Prova della divisione in file: la pagina carica tutti i file di js/ nell'ordine giusto e, caricati uno dopo l'altro
// come fa il telefono (non ricomposti in un blocco solo), l'app parte senza errori.
// Uso: node moduli.js <cartella tactiq>
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.argv[2]; let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ERRORE ') + m); if (!c) fail++; };
const W = f => path.join(ROOT, 'www', f), leggi = f => fs.readFileSync(W(f), 'utf8').replace(/\r\n/g, '\n');
const pagina = leggi('index.html'), lista = require('./sorgente').moduli(ROOT);
ok(lista.join(' ') === 'js/base.js js/motore.js js/schermate.js js/altro.js js/giochi.js js/avvio.js', 'index.html carica i sei file di codice in quest’ordine: ' + lista.join(', '));
ok(fs.readdirSync(W('js')).filter(f => /\.js$/.test(f)).sort().join() === lista.map(f => f.slice(3)).sort().join(), 'nella cartella js non ci sono file dimenticati o in più');
ok(!/<script>/.test(pagina) && !/<style/.test(pagina) && /<link rel="stylesheet" href="css\/app\.css">/.test(pagina) && fs.existsSync(W('css/app.css')), 'nella pagina non resta codice né stile: sono in js/ e in css/app.css');
ok(pagina.indexOf('vendor/supabase.js') < pagina.indexOf('js/base.js') && pagina.indexOf('config.js') < pagina.indexOf('js/base.js') && pagina.indexOf('version.js') < pagina.indexOf('js/base.js'), 'librerie, configurazione e versione vengono caricate prima del codice dell’app');
ok(lista.every(f => /^\/\* TACTIQ · [a-z]+\.js\n[\s\S]*?\*\/\n"use strict";\n/.test(leggi(f))), 'ogni file comincia dicendo che cosa contiene e usa le regole severe di JavaScript');
ok(pagina.length < 12000 && lista.every(f => leggi(f).length < 140000), 'nessun file supera i 140.000 caratteri (prima era uno solo da 370.000): ' + lista.map(f => f.slice(3, -3) + ' ' + Math.round(leggi(f).length / 1000) + 'k').join(', '));

// Caricati separati, uno dopo l'altro, nello stesso ambiente: come <script src> nel telefono.
const elem = () => new Proxy(function () {}, { get: (t, k) => k === 'classList' ? { toggle() {}, add() {}, remove() {} } : k === Symbol.toPrimitive ? () => '' : elem(), set: () => true, apply: () => elem() });
const store = {};
const ctx = {
  console, setTimeout, clearTimeout, Promise, JSON, Math, Map, Set, Symbol, Proxy, Intl,
  document: { querySelector: () => elem(), querySelectorAll: () => [], addEventListener() {}, createElement: () => elem(), body: elem(), documentElement: elem(), contains: () => false, activeElement: null },
  TACTIQ_CONFIG: { season: 2026 }, location: { hash: '' }, history: { replaceState() {} }, navigator: { userAgent: 'node', platform: 'x', maxTouchPoints: 0 },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  matchMedia: () => ({ matches: false }), FileReader: function () {},
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {}; ctx.scrollTo = () => {};
vm.createContext(ctx);
let caricati = 0, errore = '';
for (const f of lista) {
  let src = leggi(f);
  if (f === lista[lista.length - 1]) { if (!/\nboot\(\);\n$/.test(src)) { errore = 'l’ultimo file non finisce con boot();'; break; } src = src.replace(/\nboot\(\);\n$/, '\nglobalThis.__T={esc,E,vLogin,vGuida,vGioca,GAMES,VIEWS,boot,route,sfx};\n'); }
  try { vm.runInContext(src, ctx, { filename: f }); caricati++; } catch (e) { errore = f + ': ' + e.message; break; }
}
ok(caricati === lista.length, 'i sei file si caricano uno dopo l’altro senza errori' + (errore ? ' — ' + errore : ''));
const T = ctx.__T || {};
ok(['esc', 'E', 'vLogin', 'vGuida', 'vGioca', 'boot', 'route', 'sfx'].every(k => typeof T[k] === 'function') && Array.isArray(T.GAMES) && T.GAMES.length === 16, 'le funzioni di ogni file si vedono tra loro: base, motore, schermate, altro, giochi, avvio');
let pagine = ''; try { pagine = T.vLogin() + T.vGuida(); } catch (e) { pagine = 'ERRORE ' + e.message; }
ok(/Accedi/.test(pagine) && /Guida/.test(pagine) && !/^ERRORE/.test(pagine) && !/undefined|NaN/.test(pagine), 'una schermata del terzo file e una del quarto si disegnano usando le funzioni del primo');
// Un nome dichiarato due volte in file diversi fermerebbe l'app sul telefono: qui se ne accorge subito.
const nomi = {}; let doppi = [];
for (const f of lista) for (const m of leggi(f).matchAll(/^(?:async )?function\*? ([A-Za-z_$][\w$]*)|^(?:const|let|class) ([A-Za-z_$][\w$]*)/gm)) { const n = m[1] || m[2]; if (nomi[n] && nomi[n] !== f) doppi.push(n + ' (' + nomi[n] + ', ' + f + ')'); nomi[n] = f; }
ok(!doppi.length && Object.keys(nomi).length > 300, 'nessun nome è dichiarato in due file diversi (' + Object.keys(nomi).length + ' nomi controllati)' + (doppi.length ? ': ' + doppi.join('; ') : ''));
const vietati = ['top', 'window', 'document', 'location', 'self', 'parent', 'name', 'status', 'length', 'history', 'screen', 'origin', 'event', 'open', 'close', 'stop', 'print', 'find', 'focus', 'blur', 'scroll', 'fetch', 'alert', 'confirm', 'prompt', 'supabase', 'XLSX', 'Capacitor', 'navigator', 'frames', 'opener', 'closed', 'external', 'performance', 'caches', 'crypto', 'Notification', 'Audio', 'Image', 'Option', 'Text', 'Range', 'Selection', 'Node', 'Element', 'Event', 'File', 'Blob', 'URL', 'Map', 'Set', 'Date', 'Math', 'JSON', 'Promise', 'Symbol', 'Error', 'Number', 'String', 'Object', 'Array'];
const urti = Object.keys(nomi).filter(n => vietati.includes(n));
ok(!urti.length, 'nessun nome dell’app copre un nome del browser o delle librerie' + (urti.length ? ': ' + urti.join(', ') : ''));
console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati');
process.exit(fail ? 1 : 0);
