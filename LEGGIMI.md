# TACTIQ, app indipendente per Android e iPhone

Questa cartella contiene TACTIQ come app vera da installare sul telefono, senza Claude:
su Android come file APK, su iPhone come web app da aggiungere alla schermata Home
(gratis, senza account Apple). È la stessa app e usa gli stessi dati.
Tutte le funzioni restano: account con email e password, rosa, Classic e Mantra, listone
condiviso, calendario, infortuni, formazione consigliata, modificatore, mercato, statistiche,
guida e area amministratore.

Ci vogliono circa 45 minuti, da fare una volta sola, meglio dal PC.
Servono: un PC, un telefono (Android o iPhone) e un indirizzo email.
I nomi dei pulsanti sui siti potrebbero essere leggermente diversi da quelli scritti qui:
se non trovi qualcosa, mandami uno screenshot.

---

## Passo 1. Il database (Supabase, gratis)

1. Vai su **supabase.com** e crea un account gratuito (anche con "Continue with GitHub", vedi passo 2).
2. Crea un nuovo progetto: **New project**.
   - Nome: `tactiq`
   - Database password: scegline una e annotala.
   - Region: una europea, per esempio Frankfurt.
3. Quando il progetto è pronto apri **SQL Editor** (menu a sinistra), poi **New query**.
   - Apri il file `supabase/01-schema.sql`, copia tutto, incollalo e premi **Run**.
   - Fai una nuova query con il file `supabase/02-dati-iniziali.sql` (listone, infortuni e
     calendario già pronti) e premi **Run**.
4. Apri **Authentication**, poi la sezione dei provider o delle impostazioni email:
   - Disattiva **Confirm email**. Così chi si registra entra subito, senza dover cliccare link.
5. Torna al **SQL Editor**, fai una nuova query con il file `supabase/06-account-e-sicurezza.sql`
   e premi **Run**. Serve per tre cose: eliminare davvero un account, scegliere un codice d'invito
   (**Altro > Area amministratore > Chi può registrarsi**) e la "Password dimenticata": quando un utente non ricorda la password,
   tu (amministratore) gliene imposti una provvisoria dall'app, in **Altro > Area amministratore >
   Password dimenticata da un utente**, e lui la cambia da **Altro > Account e dati**.
   - Perché non via email: senza un servizio di posta tuo (SMTP personalizzato) Supabase manda le
     email solo agli indirizzi dei membri del progetto, e al massimo 2 all'ora. Gli amici non le
     riceverebbero.
   - Facoltativo: se un giorno colleghi un tuo servizio di posta in **Authentication > Emails >
     SMTP Settings**, puoi attivare anche il recupero con codice. In **Email Templates** scegli
     **Reset password** e sostituisci il testo con:
     ```
     <p>Il tuo codice TACTIQ per scegliere una nuova password è: <strong>{{ .Token }}</strong></p>
     ```
6. Apri **Project Settings**, poi **API** (o **Data API / API Keys**) e copia in un blocco note:
   - **Project URL** (inizia con `https://` e finisce con `.supabase.co`)
   - la chiave **anon** o **publishable** (quella pubblica, NON la "service_role" / "secret").

## Passo 2. La "fabbrica" dell'app (GitHub, gratis)

GitHub costruisce l'app Android e mette online la versione per iPhone al posto tuo, ogni volta
che cambiamo qualcosa.

1. Vai su **github.com** e crea un account gratuito.
2. In alto a destra: **+** poi **New repository**.
   - Repository name: `tactiq`
   - Scegli **Public** (serve perché i tuoi amici possano scaricare l'app).
   - Premi **Create repository**.
3. Nella pagina del repository clicca **uploading an existing file**, trascina dentro TUTTO il
   contenuto di questa cartella (non la cartella stessa, ma i file e le cartelle che contiene)
   e premi **Commit changes**.
   - Se nella cartella ci sono `node_modules` e `android` (compaiono dopo una compilazione sul PC),
     NON caricarle: sono copie di lavoro, GitHub le ricrea da solo.
   - Su Mac la cartella `.github` è nascosta e potrebbe non essere caricata. Controlla che nel
     repository compaia `.github/workflows/crea-apk.yml`. Se manca: **Add file → Create new file**,
     scrivi come nome `.github/workflows/crea-apk.yml`, incolla il contenuto del file e salva.
4. Apri il file `www/config.js` nel repository, clicca la matita (Edit) e sostituisci i tre valori:
   - `supabaseUrl`: il Project URL del passo 1
   - `supabaseKey`: la chiave anon/publishable del passo 1
   - `githubRepo`: `lorenzoxleone-glitch/tactiq`
   Poi **Commit changes**.
5. **Settings → Secrets and variables → Actions → New repository secret**.
   Crea i due segreti scritti nel file `SEGRETI-tactiq-NON-CONDIVIDERE.txt` (che ti ho dato a parte):
   - `KEYSTORE_PASSWORD`
   - `KEYSTORE_BASE64` (è una riga lunghissima: copiala tutta)
6. Apri la scheda **Actions**. Se te lo chiede, abilita i workflow. Scegli **Crea APK di TACTIQ**,
   poi **Run workflow**. Dopo circa 10 minuti compare il segno verde.
7. Nella pagina principale del repository, a destra, trovi **Releases**: lì c'è il file
   **tactiq.apk**.
8. Per la versione iPhone: **Settings → Pages**, alla voce **Source** scegli **GitHub Actions**.
   Poi torna in **Actions**, scegli **Pubblica la web app di TACTIQ (iPhone)** e premi
   **Run workflow**. Dopo un paio di minuti TACTIQ è online all'indirizzo
   `https://lorenzoxleone-glitch.github.io/tactiq/`.
   - Se prima di questo passo vedi quel workflow con la X rossa è normale: Pages non era ancora
     attivo. Dopo averlo attivato, rilancialo.

## Passo 3. Installare TACTIQ sul telefono

### Su Android

1. Dal telefono apri: `https://github.com/lorenzoxleone-glitch/tactiq/releases/latest`
2. Tocca **tactiq.apk** per scaricarlo, poi aprilo.
3. Android chiede il permesso di installare app da questa fonte: concedilo e tocca **Installa**.
   Potrebbe comparire un avviso di Play Protect perché l'app non arriva dal Play Store:
   scegli di installarla comunque.
4. Apri TACTIQ: vedrai la schermata di accesso. Tocca **Crea un account TACTIQ**.

### Su iPhone

1. Apri **Safari** (non Chrome, e non l'anteprima dentro WhatsApp) e vai su
   `https://lorenzoxleone-glitch.github.io/tactiq/`
2. Tocca il pulsante **Condividi** (il quadrato con la freccia verso l'alto), poi
   **Aggiungi alla schermata Home** e conferma con **Aggiungi**.
3. Chiudi Safari e apri TACTIQ dalla nuova icona: si apre a tutto schermo, come un'app.
   Accedi o crea l'account da lì, perché l'icona e Safari non condividono l'accesso.

## Passo 4. Diventare amministratore

1. Registrati nell'app con la tua email.
2. Su Supabase apri **SQL Editor**, incolla `supabase/03-diventa-amministratore.sql`,
   scrivi la tua email al posto di `LA-TUA-EMAIL@esempio.it` e premi **Run**.
3. Chiudi e riapri TACTIQ: in **Altro** compare **Area amministratore**.

Solo tu potrai caricare listone e statistiche, aggiornare gli infortuni e inserire i risultati.
Ogni modifica arriva subito a tutti.

## Passo 5. Mandare TACTIQ agli amici

Manda su WhatsApp il link giusto per il telefono di ognuno:
- **Android**: `https://github.com/lorenzoxleone-glitch/tactiq/releases/latest`
- **iPhone**: `https://lorenzoxleone-glitch.github.io/tactiq/` (da aprire in Safari)

Ognuno installa l'app come al passo 3, poi crea il SUO account: vede la schermata
iniziale e parte da zero con la sua squadra. I tuoi dati non li vede nessuno.

## Aggiornamenti

- **Dati** (listone, statistiche, infortuni, risultati): li cambi dall'Area amministratore,
  arrivano subito a tutti.
- **App** (nuove funzioni, correzioni): ti preparo i file nuovi, tu li carichi su GitHub al
  posto dei vecchi. GitHub costruisce da solo la nuova versione e, alla prossima apertura,
  TACTIQ su Android mostra l'avviso "Nuova versione disponibile" con il pulsante per installarla.
  Su iPhone non c'è niente da installare: la web app si aggiorna da sola alla riapertura.
  I dati restano al loro posto.

## Copie di sicurezza di ciò che vive solo su Supabase

Due pezzi di TACTIQ non stanno nell'app ma dentro Supabase. Qui ce n'è una copia, utile solo se un giorno
il progetto Supabase andasse ricreato da zero:

- `supabase/functions/tactiq-aggiorna/index.ts`: la funzione che ogni ora scarica risultati, calendario,
  classifica, gol e assist da football-data.org. Su Supabase si trova in Edge Functions. Le servono tre
  segreti, da impostare in Edge Functions > Secrets e da non scrivere mai in un file: `FOOTBALL_DATA_TOKEN`
  (la chiave gratuita di football-data.org), `SYNC_SECRET` (un codice lungo almeno 12 caratteri usato dal
  programma orario) e, solo se serve, `SEASON` (l'anno in cui comincia il campionato).
- `supabase/05-statistiche-utenti.sql`: la funzione dietro a "Statistiche utenti" dell'Area amministratore.
  Si esegue nel SQL Editor come gli altri file.
- `supabase/07-classifica.sql`: la classifica della Sfida del giorno (nome allenatore e punteggio). Va eseguito una volta nel SQL Editor; finché non lo è, la classifica nell'app semplicemente non compare.
- `supabase/08-sicurezza-recupero-segnalazioni.sql`: tre cose in un file, da eseguire una volta nel SQL Editor.
  1. **Regole più strette**: ogni utente può scrivere solo i suoi documenti `profile`, `teams` e `listone`, ciascuno di
     al massimo 2 MB; tolti i permessi che non servono a nessuno.
  2. **Codice di recupero**: chi lo crea in *Altro > Account e dati* può rifarsi la password da solo, da
     «Password dimenticata», senza email e senza amministratore. Il server conserva solo l'impronta del codice;
     cinque tentativi sbagliati lo bloccano per 15 minuti; vale una volta sola.
  3. **Segnalazioni**: «Segnala un problema» manda il testo, con versione dell'app e tipo di telefono,
     nell'Area amministratore (al massimo 5 al giorno per utente; si tengono le ultime 500).
  Finché il file non è eseguito, l'app nasconde il codice di recupero e per le segnalazioni propone di mandarle con un messaggio.
- `supabase/09-gruppi-amici.sql`: la **classifica tra amici** della Sfida del giorno. Ognuno crea un gruppo e manda il codice
  di sei caratteri a chi vuole, oppure entra con un codice ricevuto (al massimo 5 gruppi a testa e 50 iscritti per gruppo).
  Sostituisce la classifica di tutti gli utenti del file 07: la vecchia funzione resta, perché la versione precedente
  dell'app la chiama ancora, ma da quel momento restituisce solo la riga di chi la chiede. Va eseguito una volta nel
  SQL Editor, dopo il 07 (e di nuovo se un giorno si riesegue il 07); finché non lo è, nell'app nuova la classifica non compare.
- `supabase/10-freno-recupero.sql`: un tetto ai tentativi sul codice di recupero, al massimo 20 al minuto in tutto. Serve
  perché quella funzione risponde anche a chi non ha fatto l'accesso e ogni tentativo costa al database un calcolo pesante:
  senza tetto, chi mandasse migliaia di richieste potrebbe rallentare l'app per tutti. Oltre il tetto l'app dice di
  aspettare un minuto. Va eseguito una volta nel SQL Editor, dopo lo 08 (e di nuovo se un giorno si riesegue lo 08).
- `supabase/11-giochi-piu-aperti.sql`: i **giochi più aperti**. L’app segna nel profilo di ognuno quante volte apre ciascun
  gioco; questa funzione somma quei numeri per tutti e li mostra all’amministratore in **Statistiche utenti**: solo
  totali (aperture e numero di persone per gioco), mai chi. Non tocca nessun dato. Finché non viene eseguito, in quella
  pagina compare un riquadro che dice quale file manca; il conteggio nei profili parte comunque.

Date cambiate a mano: l'aggiornamento orario prende data e ora di ogni partita dalla fonte ufficiale, ma
rispetta quelle che l'amministratore cambia dal Calendario. Restano finché la fonte ufficiale non cambia la
sua data o la partita non viene giocata; dalla stessa scheda si può tornare alla data ufficiale. I risultati
inseriti a mano restano finché non arriva quello ufficiale.

## Cambio di stagione

TACTIQ non ha più la stagione scritta nel codice: la ricava dalla data. Dal 1° luglio l'app e la funzione
`tactiq-aggiorna` passano da sole al campionato nuovo (per esempio `calendario/serie-a-2027-28`).
Finché il calendario nuovo non esiste, l'app continua a mostrare quello della stagione precedente.

Per fissare la stagione a mano: in `www/config.js` c'è la riga `season`, già spiegata e disattivata; su Supabase
il segreto `SEASON` fa lo stesso per la funzione. Se ne imposti uno, imposta anche l'altro con lo stesso anno.

A inizio stagione restano da fare a mano il caricamento del listone nuovo e delle statistiche.

## Dove sta il codice dell'app

La cartella `www` è l'app vera e propria:

- `index.html`: solo la pagina (intestazione, barra in basso) e l'elenco dei file da caricare.
- `css/app.css`: tutto l'aspetto.
- `js/`: il codice, in sei file caricati in quest'ordine.
  `base.js` (funzioni di servizio, archiviazione, squadre, calendario), `motore.js` (punti attesi, formazione, lettura dei file),
  `schermate.js` (accesso, Dashboard, Centro Tattico, Rosa, Statistiche), `altro.js` (Area amministratore, Guida, bollettino,
  account, segnalazioni), `giochi.js` (la sezione Gioca, suoni e vibrazione), `avvio.js` (pulsanti, navigazione, avvio).

Non c'è nessun programma di costruzione: i file sono caricati così come sono, nell'APK e nella web app.
Un file nuovo in `js/` va aggiunto anche all'elenco in fondo a `index.html`.

## Prove automatiche

Nella cartella `prove` ci sono i controlli automatici dell'app. Si lanciano con `npm test` dalla cartella del
progetto; i dettagli sono in `prove/LEGGIMI.md`. Non fanno parte dell'app e non toccano i dati veri.

## Cose da sapere

- **Promemoria prima della giornata** (solo app Android): si accendono in **Altro > Promemoria prima della giornata**.
  Sono notifiche programmate dal telefono stesso, senza server: usano il componente `@capacitor/local-notifications`
  (in `package.json`), l'icona `assets/res/drawable/ic_stat_tactiq.xml` e la voce `plugins.LocalNotifications` di
  `capacitor.config.json`. Android può consegnarle fino a un'ora dopo l'orario scelto. Sull'iPhone (web app) non ci sono.

- **Opzioni in `www/config.js`** (tutte facoltative, già scritte lì come righe spente): `contact` è il recapito mostrato nella
  pagina «Privacy e dati»; `emailRecovery: true` riaccende il recupero della password via email, da usare solo dopo aver
  configurato un servizio di posta su Supabase; `store: true` serve per la versione di Google Play e App Store e spegne
  l'avviso di nuova versione e il download da GitHub.

- **Novità**: dopo un aggiornamento la Dashboard mostra una volta sola, per ogni account, un riquadro con le novità
  (`NEWS` in `www/js/altro.js`: per annunciarne altre si cambiano `id` e righe). Chi si iscrive adesso non lo vede.

- **Privacy e dati**: la pagina dentro l'app (Altro, e in fondo alla schermata di accesso) descrive che cosa viene salvato,
  dove e chi lo vede. È scritta a partire da come funziona l'app: prima di una pubblicazione sugli store va fatta
  rileggere a chi se ne intende.

- **Suoni e vibrazione nei giochi**: i suoni sono note generate dal telefono (nessun file audio, nessuna musica);
  la vibrazione nell'app Android usa il componente `@capacitor/haptics` (in `package.json`), sull'iPhone non c'è.
  Si spengono in **Altro** o in fondo alla pagina **Gioca**; la scelta resta salvata sul telefono.

- **Password**: l'app chiede almeno 8 caratteri ovunque si crea o si cambia. Chi ne ha una più corta entra lo stesso
  e viene solo invitato a cambiarla. Su Supabase il minimo è in *Authentication > Sign In / Providers > Email >
  Minimum password length*: conviene portarlo a 8, così vale anche per chi non passa dall'app.

- Il file `SEGRETI-tactiq-NON-CONDIVIDERE.txt` contiene le chiavi di firma dell'app. Conservalo
  in un posto sicuro: senza quelle chiavi i telefoni non accettano gli aggiornamenti.
- Nel piano gratuito, Supabase può mettere in pausa un progetto rimasto inutilizzato a lungo.
  Se l'app non si collega più, entra su supabase.com e riattiva il progetto.
- iPhone: TACTIQ si installa come web app dalla schermata Home, gratis. Per averla anche
  sull'App Store serve un account sviluppatore Apple a pagamento (99 dollari all'anno):
  il progetto è già Capacitor, quindi si può aggiungere in un secondo momento.
- Chi apre il link iPhone da un PC o da Android usa TACTIQ nel browser: funziona lo stesso.
- Prossimi passi possibili: risultati automatici delle partite, pubblicazione su Google Play
  (25 dollari una volta sola), versione iPhone sull'App Store, commento AI.

## Diritti

© 2026–2027 Lorenzo Leone. Tutti i diritti riservati.

Il codice di TACTIQ è visibile in questo archivio ma non è libero: non c'è una licenza che permetta di copiarlo,
modificarlo o ridistribuirlo. I componenti di terzi in `node_modules` e in `www/vendor` restano dei rispettivi
autori, con le loro licenze.
