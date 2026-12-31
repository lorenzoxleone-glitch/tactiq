// Prova della funzione oraria: vecchia e nuova a confronto, più i casi delle date manuali.
const fs = require('fs'), vm = require('vm');
const load = f => { let s = fs.readFileSync(f, 'utf8'); s = s.slice(s.indexOf('const TEAMS'), s.indexOf('// ---- Funzione ----')); const c = {}; vm.createContext(c); vm.runInContext(s + '\nthis.buildCalendar=buildCalendar;', c); return c.buildCalendar; };
const OLD = load(process.argv[2]), NEW = load(process.argv[3]);
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ERRORE ') + m); if (!c) fail++; };
const J = x => JSON.stringify(x);
// un campionato finto: 20 squadre, 38 giornate
const names = ['Inter', 'AC Milan', 'Atalanta BC', 'Bologna FC 1909', 'Cagliari Calcio', 'Como 1907', 'ACF Fiorentina', 'Frosinone Calcio', 'Genoa CFC', 'Juventus FC', 'SS Lazio', 'US Lecce', 'AC Monza', 'SSC Napoli', 'Parma Calcio 1913', 'AS Roma', 'US Sassuolo Calcio', 'Torino FC', 'Udinese Calcio', 'Venezia FC'];
const api = () => { const ms = [], n = 20, idx = Array.from({ length: n }, (_, i) => i);
  for (let r = 1; r <= 38; r++) { const k = (r - 1) % 19, rot = [0].concat(idx.slice(1).map((_, i) => idx[1 + (i + k) % 19]));
    for (let i = 0; i < 10; i++) { let h = rot[i], a = rot[n - 1 - i]; if ((r > 19) !== ((i + k) % 2 === 1)) { const x = h; h = a; a = x; }
      const d = new Date(Date.UTC(2026, 7, 22 + (r - 1) * 7, 13 + (i % 4) * 2, 0)).toISOString().replace('.000Z', 'Z'), fin = r <= 16;
      ms.push({ matchday: r, utcDate: d, status: fin ? 'FINISHED' : r <= 22 ? 'TIMED' : 'SCHEDULED', homeTeam: { name: names[h] }, awayTeam: { name: names[a] }, score: { fullTime: fin ? { home: (h + r) % 4, away: (a + r) % 3 } : { home: null, away: null } } }); } }
  const seen = new Set(ms.map(x => x.homeTeam.name + '|' + x.awayTeam.name)); if (seen.size !== ms.length || ms.length !== 380) throw new Error('calendario finto sbagliato: ' + seen.size + '/' + ms.length);
  return { matches: ms }; };
const A = api(), base = NEW(A, null, 't0');
ok(J(OLD(A, null, 't0')) === J(base), 'senza date manuali la funzione nuova dà lo stesso identico calendario della vecchia');
const prev1 = JSON.parse(J(base)); prev1.giornate[9].matches[2].hs = 9; ok(J(OLD(A, prev1, 't1')) === J(NEW(A, prev1, 't1')), 'stesso risultato anche ripartendo da un calendario già salvato');
const find = (cal, g, h) => cal.giornate.find(x => x.n === g).matches.find(m => m.h === h);
const g20 = base.giornate.find(g => g.n === 20), M0 = g20.matches[3], H = M0.h, OFF = M0.d;
const withMan = (d, extra) => { const p = JSON.parse(J(base)); const m = find(p, 20, H); m.od = m.d; m.d = d; m.dman = true; Object.assign(m, extra || {}); return p; };
const MAN = '2027-01-20T19:45:00.000Z';
// a) data manuale, fonte ufficiale ferma
let p = withMan(MAN), c = NEW(A, p, 't1'), m = find(c, 20, H);
ok(m.d === MAN && m.dman === true && m.od === OFF, 'data cambiata a mano: dopo l’aggiornamento resta la tua, e la ufficiale viene ricordata');
ok(find(OLD(A, p, 't1'), 20, H).d === OFF, '(con la funzione vecchia sarebbe tornata quella ufficiale)');
ok(J(c.giornate.filter(g => g.n !== 20)) === J(base.giornate.filter(g => g.n !== 20)) && c.giornate.find(g => g.n === 20).matches.filter(x => x.h !== H).every(x => !x.dman && J(x) === J(g20.matches.find(y => y.h === x.h))), 'tutte le altre partite restano uguali');
c = NEW(A, c, 't2'); c = NEW(A, c, 't3'); ok(find(c, 20, H).d === MAN && find(c, 20, H).od === OFF, 'resta anche dopo molti aggiornamenti di fila');
// b) la fonte ufficiale cambia la sua data dopo la modifica manuale
const A2 = JSON.parse(J(A)); const x2 = A2.matches.find(x => x.matchday === 20 && Date.parse(x.utcDate) === Date.parse(OFF) && find(base, 20, H) && NEW({ matches: [x] }, null, '').giornate[0].matches[0].h === H);
x2.utcDate = '2027-01-27T17:00:00Z'; m = find(NEW(A2, p, 't1'), 20, H);
ok(Date.parse(m.d) === Date.parse('2027-01-27T17:00:00Z') && !m.dman && !m.od, 'se la fonte ufficiale cambia la sua data, vince quella ufficiale');
// c) la fonte ufficiale arriva alla stessa data scelta a mano
const A3 = JSON.parse(J(A)); A3.matches.find(x => x.matchday === x2.matchday && x.homeTeam.name === x2.homeTeam.name).utcDate = '2027-01-20T19:45:00Z';
const p3 = withMan(MAN); find(p3, 20, H).od = '2027-01-20T19:45:00Z'; m = find(NEW(A3, p3, 't1'), 20, H); ok(!m.dman && !m.od && Date.parse(m.d) === Date.parse(MAN), 'se la data ufficiale coincide con la tua, il segno «a mano» sparisce');
// d) partita giocata
const A4 = JSON.parse(J(A)); const x4 = A4.matches.find(x => x.matchday === x2.matchday && x.homeTeam.name === x2.homeTeam.name); x4.status = 'FINISHED'; x4.score.fullTime = { home: 2, away: 1 };
m = find(NEW(A4, p, 't1'), 20, H); ok(m.hs === 2 && m.as === 1 && !m.dman && m.d === x4.utcDate, 'a partita giocata tornano data e risultato ufficiali');
// e) rinviata dalla fonte ufficiale, con nuova data messa a mano
const A5 = JSON.parse(J(A)); A5.matches.find(x => x.matchday === x2.matchday && x.homeTeam.name === x2.homeTeam.name).status = 'POSTPONED';
ok(find(NEW(A5, JSON.parse(J(base)), 't1'), 20, H).note === 'Rinviata', 'partita rinviata senza data manuale: resta «Rinviata»');
const p5 = withMan('2027-03-10T19:45:00.000Z'); m = find(NEW(A5, p5, 't1'), 20, H); ok(m.d === '2027-03-10T19:45:00.000Z' && m.dman && m.note === 'Recupero', 'rinviata con nuova data messa a mano: diventa un «Recupero» alla tua data');
// f) solo «orario da confermare» cambiato a mano
const g30 = base.giornate.find(g => g.n === 30), H30 = g30.matches[1].h; ok(g30.matches[1].tbc === true, '(giornata lontana: orario ufficiale da confermare)');
const p6 = JSON.parse(J(base)); const m6 = find(p6, 30, H30); m6.od = m6.d; m6.dman = true; delete m6.tbc; m = find(NEW(A, p6, 't1'), 30, H30);
ok(m.dman && !m.tbc && m.d === m6.d, 'orario confermato a mano: resta confermato');
ok(m.otbc === true && find(NEW(A, p, 't1'), 20, H).otbc === undefined, 'la funzione ricorda quando l’orario ufficiale è «da confermare», e solo allora');
// g) risultato manuale
const p7 = JSON.parse(J(base)); const m7 = find(p7, 20, H); m7.hs = 3; m7.as = 3; m7.manual = true; m = find(NEW(A, p7, 't1'), 20, H); ok(m.hs === 3 && m.as === 3 && m.manual && !m.dman, 'i risultati inseriti a mano restano come prima');
// h) dati sporchi
const p8 = withMan(MAN); delete find(p8, 20, H).od; m = find(NEW(A, p8, 't1'), 20, H); ok(m.d === MAN && m.od === OFF, 'senza data ufficiale memorizzata la data manuale resta e la ufficiale viene aggiunta');
const p9 = JSON.parse(J(base)); find(p9, 20, H).dman = true; m = find(NEW(A, p9, 't1'), 20, H); ok(!m.dman && m.d === OFF, 'segno «a mano» senza differenze: viene tolto');
console.log(fail ? `\n${fail} CONTROLLI FALLITI` : '\nTutti i controlli superati'); process.exit(fail ? 1 : 0);
