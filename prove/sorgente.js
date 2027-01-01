// L'app è divisa in più file: www/index.html (la pagina), www/css/app.css (l'aspetto) e www/js/*.js (il codice).
// Le prove la leggono da qui, ricomposta come un'unica pagina con un solo <style> e un solo <script>,
// così ognuna può sostituire la riga finale «boot();» con l'elenco delle funzioni che vuole provare.
const fs = require('fs'), path = require('path');
const leggi = (ROOT, f) => fs.readFileSync(path.join(ROOT, 'www', f), 'utf8').replace(/\r\n/g, '\n');
// I file di codice, nell'ordine in cui index.html li carica.
function moduli(ROOT) {
  const pagina = leggi(ROOT, 'index.html');
  return [...pagina.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
}
module.exports = function sorgente(ROOT) {
  const pagina = leggi(ROOT, 'index.html'), lista = moduli(ROOT);
  if (!lista.length) throw new Error('index.html non carica nessun file di js/');
  const codice = lista.map(f => leggi(ROOT, f).replace(/^"use strict";\n/m, '')).join('');
  const css = [...pagina.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">/g)].map(m => leggi(ROOT, m[1])).join('\n');
  const senza = pagina.replace(/<link rel="stylesheet" href="css\/[^"]+">\n?/g, '').replace(/<script src="js\/[^"]+"><\/script>\n?/g, '');
  const html = senza.replace('</head>', '<style>\n' + css + '</style>\n</head>').replace('</body>', '<script>\n(function(){\n"use strict";\n' + codice + '})();\n</script>\n</body>');
  return { html, moduli: lista };
};
module.exports.moduli = moduli;
