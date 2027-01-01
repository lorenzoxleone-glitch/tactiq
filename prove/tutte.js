// Esegue tutte le prove automatiche di TACTIQ e dice se sono passate.
// Uso, dalla cartella del progetto:  npm test      (oppure: node prove/tutte.js)
// Per vedere tutto quello che stampa ogni prova:  node prove/tutte.js --tutto
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), P = __dirname;
const CAL = path.join(P, 'dati', 'calendario-completo.json');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'tactiq-prove-')); // i file di prova finiscono qui, fuori dal progetto
const TUTTO = process.argv.includes('--tutto');

const passata = out => /Tutti i controlli superati/.test(out);
// La sonda delle schermate non ha un esito unico: si controllano le attese dichiarate e l'assenza di valori rotti.
const sonda = out => /difetti nelle schermate: 0\b/.test(out) && [...out.matchAll(/: (\d+) \(attesa (\d+)\)/g)].every(m => m[1] === m[2]);

const PROVE = [
  ['Sezione «Gioca» (Classic)', 'giochi.js', [ROOT, OUT, CAL, 'classic'], passata],
  ['Sezione «Gioca» (Mantra)', 'giochi.js', [ROOT, OUT, CAL, 'mantra'], passata],
  ['Chi gioca, avvisi, partite (Classic)', 'novita.js', [ROOT, OUT, CAL, 'classic'], passata],
  ['Chi gioca, avvisi, partite (Mantra)', 'novita.js', [ROOT, OUT, CAL, 'mantra'], passata],
  ['Caricamento degli indisponibili', 'indisponibili.js', [ROOT, OUT], passata],
  ['Salvataggi e più dispositivi', 'dati.js', [ROOT, CAL], passata],
  ['Date manuali: funzione oraria', 'date-funzione.js', [path.join(P, 'dati', 'funzione-prima-delle-date-manuali.ts'), path.join(ROOT, 'supabase', 'functions', 'tactiq-aggiorna', 'index.ts')], passata],
  ['Date manuali: app e funzione (Classic)', 'date-app.js', [ROOT, OUT, CAL, 'classic'], passata],
  ['Date manuali: app e funzione (Mantra)', 'date-app.js', [ROOT, OUT, CAL, 'mantra'], passata],
  ['Stagione e password', 'stagione-password.js', [ROOT, CAL], passata],
  ['Difetti corretti nel resto dell’app', 'difetti.js', [ROOT, OUT, CAL, 'classic'], passata],
  ['Casi difficili e schermate (Classic)', 'schermate.js', [ROOT, OUT, CAL, 'classic'], sonda],
  ['Casi difficili e schermate (Mantra)', 'schermate.js', [ROOT, OUT, CAL, 'mantra'], sonda],
  ['App divisa in più file', 'moduli.js', [ROOT], passata],
];

let fallite = 0, controlli = 0;
for (const [nome, file, args, giudice] of PROVE) {
  const r = spawnSync(process.execPath, [path.join(P, file), ...args], { encoding: 'utf8', timeout: 300000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const n = (out.match(/^OK /gm) || []).length; controlli += n;
  const bene = r.status === 0 && giudice(out);
  if (!bene) fallite++;
  console.log((bene ? 'PASSATA  ' : 'FALLITA  ') + nome + (n ? `  (${n} controlli)` : ''));
  if (TUTTO) console.log(out.replace(/^/gm, '    '));
  else if (!bene) console.log(out.split('\n').filter(l => !/^OK /.test(l) && l.trim()).slice(-12).join('\n').replace(/^/gm, '    '));
}
try { fs.rmSync(OUT, { recursive: true, force: true }); } catch (e) { /* cartella temporanea: non importa */ }
console.log(fallite ? `\n${fallite} prove FALLITE su ${PROVE.length}` : `\nTutte le ${PROVE.length} prove sono passate (${controlli} controlli).`);
process.exit(fallite ? 1 : 0);
