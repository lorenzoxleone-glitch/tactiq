# Prove automatiche di TACTIQ

Questi programmi controllano che l'app funzioni dopo ogni modifica. Non fanno parte dell'app:
non finiscono nell'APK né nella web app, e non toccano Supabase né i dati veri.

## Come lanciarle

Serve Node.js. Dalla cartella del progetto:

```
npm test
```

Alla fine compare `Tutte le prove sono passate` oppure l'elenco di quelle fallite, con le righe utili.
Per vedere tutto quello che stampa ogni prova: `node prove/tutte.js --tutto`.

## Cosa controllano

| File | Cosa prova |
| --- | --- |
| `giochi.js` | La sezione «Gioca»: i 20 giochi (tra cui Incroci, Serpentina, Palleggi e Torello, con partite simulate per controllare che la difficoltà cresca), il conteggio delle aperture, calciatore e sfida del giorno con la classifica tra amici (gruppi, codici, inviti), rigori, record, avviso di nuova versione; suoni e vibrazione (con un telefono simulato); risultato di Incroci da condividere senza nomi |
| `novita.js` | «Chi gioca», avvisi sui dati vecchi, modifica di data, ora e risultato delle partite |
| `indisponibili.js` | Caricamento degli indisponibili da Excel, CSV ed elenco incollato |
| `dati.js` | Salvataggi con un Supabase finto e più dispositivi sullo stesso account |
| `date-funzione.js` | La funzione oraria `tactiq-aggiorna`: date cambiate a mano, e risultato identico a prima quando non ce ne sono |
| `date-app.js` | Le date cambiate a mano, app e funzione oraria insieme |
| `stagione-password.js` | Stagione ricavata dalla data o fissata in `config.js`, ripiego sul calendario precedente, password di almeno 8 caratteri senza bloccare chi ne ha una più corta, codice di recupero |
| `difetti.js` | Calciatori usciti dal listone, statistiche della stagione scorsa, marcatori con lo stesso cognome, anticipi e recuperi, dati sporchi da backup o server, importazione del backup; Dashboard con i tre riquadri, Modificatore in una pagina, squadra d’esempio, «?» che aprono la guida, formazione Mantra senza buchi evitabili; promemoria prima della giornata (con un telefono simulato); primo avvio in tre passi; «Segnala un problema»; promemoria per l'amministratore (statistiche e bollettino); gol e assist ufficiali quando il file delle statistiche è in ritardo; «Com'è andata» dai voti caricati; formazione da condividere; pagina «Privacy e dati»; riquadro «Novità» dopo l'aggiornamento; recupero via email nascosto; versione per gli store |
| `moduli.js` | L'app divisa in più file: la pagina li carica tutti e nell'ordine giusto, caricati separati partono senza errori, nessun nome è dichiarato due volte |
| `schermate.js` | Rinvii, listone senza statistiche, schermate senza valori rotti |

## Come funzionano

Ogni prova legge l'app con `prove/sorgente.js`, che ricompone in un'unica pagina `www/index.html`, `www/css/app.css` e i
file di `www/js/`, e la carica in un ambiente finto (niente browser, niente rete), con il listone di
`supabase/02-dati-iniziali.sql` e il calendario di `prove/dati/calendario-completo.json`.

Limiti da conoscere:

- I dati di prova sono una fotografia della stagione 2026/27: per questo le prove fissano la stagione a 2026.
- Non provano l'app su un telefono vero, né Supabase vero, né l'installazione.
- `schermate.js` è una sonda: la riga «D. Squadra con dati rovinati» è solo informativa.
- `prove/dati/funzione-prima-delle-date-manuali.ts` è la vecchia funzione oraria, tenuta solo per il confronto.
