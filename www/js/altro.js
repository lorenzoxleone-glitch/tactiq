/* TACTIQ · altro.js
   Tutto quello che si apre da «Altro»: Area amministratore, statistiche utenti, Guida, bollettino degli
   indisponibili, account e dati, «Segnala un problema».
   I file di js/ condividono gli stessi nomi: index.html li carica in quest’ordine:
   base, motore, schermate, altro, giochi, avvio. */
"use strict";
/* ===================== Area amministratore ===================== */
/* Cose che aspettano l'amministratore: le statistiche della giornata appena finita e il bollettino prima della prossima.
   Le statistiche si chiedono da dodici ore dopo l'ultima partita, quando i file con i voti di solito esistono già. */
const itDay=s=>{const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s||''));return m?new Date(+m[3],+m[2]-1,+m[1]).getTime():null;};
function adminTodo(){if(!(MODE==='db'&&IS_OWNER)||!D.listone)return [];const out=[],now=Date.now(),R=rounds();
  const fin=R.filter(g=>['done','played'].includes(roundState(g))),last=fin.length?fin.reduce((a,b)=>b.n>a.n?b:a):null;
  if(last){const ks=coreMatches(last).map(kick).filter(x=>!isNaN(x)),end=ks.length?Math.max(...ks)+2.25*3600e3:NaN,s=D.listone.src&&D.listone.src.s;
    if(!isNaN(end)&&now>end+12*3600e3&&(!s||!(s.at>=end)))out.push({k:'stat',href:'listone',go:'Carica il file',t:`Mancano le statistiche della giornata ${last.n}`,d:s&&s.at?`Le ultime caricate sono del ${new Date(s.at).toLocaleDateString('it-IT')}, prima che la giornata finisse.`:'Non sono mai state caricate.'});}
  const c=currentRound();
  if(c&&roundState(c)==='next'){const k=kick(firstMatch(c)),u=itDay(D.stato&&D.stato.updated);
    if(!isNaN(k)&&k-now<48*3600e3&&(!u||now-u>3*864e5))out.push({k:'inj',href:'indisponibili',go:'Apri il bollettino',t:`Bollettino degli indisponibili da controllare prima della giornata ${c.n}`,d:u?`È fermo al ${esc(D.stato.updated)}.`:'Non è mai stato compilato.'});}
  return out;}
function vAdmin(){
  if(!(MODE==='db'&&IS_OWNER))return `${back('altro','Altro')}<h1>Area amministratore</h1><p>Questa sezione è riservata all’amministratore di TACTIQ.</p>`;
  const L=D.listone,d=x=>x?new Date(x.at).toLocaleDateString('it-IT'):'mai';const R=rounds(),cur=currentRound();
  const snaps=(D.forma&&D.forma.snaps||[]).length,inj=Object.keys(D.stato&&D.stato.items||{}).length,todo=adminTodo(),tS=todo.find(x=>x.k==='stat'),tI=todo.find(x=>x.k==='inj');
  const lastG=R.length?R[R.length-1].n:null;const played=R.filter(g=>['played','done','live'].includes(roundState(g)));
  const missing=played.reduce((s,g)=>s+g.matches.filter(m=>kick(m)+2.25*3600e3<Date.now()&&(m.hs==null||m.as==null)).length,0);
  const item=(href,t,dsc,warn)=>`<a href="#${href}"><span><span class="t">${t}</span><br><span class="d">${dsc}</span>${warn?`<br><span class="small" style="color:var(--warn)">${warn}</span>`:''}</span><span class="chev">›</span></a>`;
  return `${back('altro','Altro')}<h1>Area amministratore</h1><p class="muted">Quello che modifichi qui vale subito per tutti gli utenti di TACTIQ.</p>
  <div class="menu panel">
  ${item('listone','Listone e statistiche',`${LP().filter(p=>!p.gone).length} calciatori. Quotazioni: ${d(L&&L.src&&L.src.q)}. Statistiche: ${d(L&&L.src&&L.src.s)}. Fotografie per l’andamento: ${snaps}.`,tS?`${tS.t}. ${tS.d}`:cur&&snaps&&D.forma.snaps[snaps-1].G<cur.n-1?'Carica le statistiche dell’ultima giornata giocata.':'')}
  ${item('indisponibili','Infortunati e indisponibili',`${inj} calciatori segnalati. Aggiornato al ${esc(D.stato&&D.stato.updated||'mai')}.`,tI?`${tI.t}. ${tI.d}`:cur?`Controllalo prima della giornata ${cur.n}.`:'')}
  ${item('calendario','Calendario e risultati',R.length?`Giornate dalla ${R[0].n} alla ${lastG}.`:'Calendario non disponibile.',missing&&!(D.cal&&D.cal.auto)?`${missing} ${missing===1?'partita finita senza':'partite finite senza'} risultato.`:(cur&&lastG<38&&lastG-cur.n<2?'Il calendario sta per finire: aggiungi le prossime giornate.':''))}</div>
  <div class="menu panel"><a href="#admin-stats"><span><span class="t">Statistiche utenti</span><br><span class="d">Iscritti, utenti attivi, squadre e formazioni confermate</span></span><span class="chev">›</span></a></div>
  <h2>Voti e fantamedie della settimana</h2><div class="panel"><p class="small muted">Carica il file Excel delle Statistiche di Fantacalcio.it: voti, fantamedie e presenze si aggiornano per tutti gli utenti.</p>${listoneUpload()}</div>
  <h2>Aggiornamento automatico</h2><div class="panel"><p class="small muted">Ogni ora TACTIQ scarica da solo risultati, calendario con anticipi, rinvii e recuperi, classifica, gol e assist (fonte football-data.org).</p>
  <table class="tbl"><tbody><tr><td>Risultati e calendario</td><td>${esc(D.cal&&D.cal.auto?D.cal.updated:'non ancora attivo')}</td></tr><tr><td>Classifica</td><td>${esc(D.classifica&&D.classifica.updated||'non ancora attivo')}</td></tr><tr><td>Gol e assist</td><td>${esc(D.marcatori&&D.marcatori.updated||'non ancora attivo')}</td></tr></tbody></table>
  <button class="btn alt block" data-act="sync-now" style="margin-top:10px" ${ui.syncing?'disabled':''}>${ui.syncing?'Aggiornamento in corso…':'Aggiorna adesso'}</button></div>
  <h2>Chi può registrarsi</h2><div class="panel">${(()=>{const I=ui.invite;
    if(I===undefined){ui.invite=null;SB.rpc('tactiq_get_invite').then(({data,error})=>{ui.invite=error?{err:1}:{code:data||''};if(ui.view==='admin')softRender();});}
    if(!I)return '<p class="small muted" style="margin-top:0">Controllo…</p>';
    if(I.err)return '<p class="small muted" style="margin-top:0">Per scegliere un codice d’invito esegui prima su Supabase il file 06-account-e-sicurezza.sql. Fino ad allora può registrarsi chiunque conosca l’indirizzo di TACTIQ.</p>';
    return `<p style="margin-top:0">${I.code?`Si registra solo chi conosce il codice <strong>${esc(I.code)}</strong>.`:'<strong>Registrazione libera</strong>: può creare un account chiunque conosca l’indirizzo di TACTIQ.'}</p>
    <label class="f" for="invCode">Codice d’invito (almeno 4 caratteri; vuoto = registrazione libera)</label><input id="invCode" type="text" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(I.code)}">
    <p class="small muted">Dallo ai tuoi amici insieme all’indirizzo dell’app: lo scrivono una volta sola, quando creano l’account. Chi è già registrato non ne ha bisogno.</p>
    <p class="err" id="invErr" aria-live="polite"></p><button class="btn alt block" data-act="inv-save">Salva</button>`;})()}</div>
  <h2>Segnalazioni degli utenti</h2><div class="panel">${repAdmin()}</div>
  <h2>Password dimenticata da un utente</h2><div class="panel"><p class="small muted" style="margin-top:0">Chi ha creato il proprio codice di recupero (Altro → Account e dati) sceglie da solo una nuova password e non ha bisogno di te. Per gli altri: scrivi l’email del suo account e una password provvisoria, poi comunicagliela: la cambierà da Altro → Account e dati. Le password attuali non le può vedere nessuno, nemmeno tu.</p>
  <label class="f" for="apEmail">Email dell’utente</label><input id="apEmail" type="email" autocomplete="off" inputmode="email" autocapitalize="off">
  <label class="f" for="apPass">Password provvisoria (almeno 8 caratteri)</label>${pw('apPass','off')}
  <div class="row"><button class="btn alt" data-act="ap-gen">Generane una</button><button class="btn" data-act="ap-set">Imposta la password</button></div>
  <p class="err" id="apErr" aria-live="polite"></p><p id="apOk" aria-live="polite"></p></div>
  <h2>Aggiornamenti dell’app</h2><div class="panel"><p>Listone, statistiche, infortuni e risultati che modifichi qui arrivano subito a tutti, senza aggiornare l’app.</p>
  <p class="small muted">Le nuove funzioni e le correzioni arrivano invece come nuova versione: chi apre l’app Android vede una scheda che spiega come aggiornare, poi una barra verde in cima alle pagine e un pallino sulla voce «Altro» finché non aggiorna. Su iPhone e nel browser TACTIQ si aggiorna da solo. Versione attuale: ${esc(window.TACTIQ_VERSION||'sviluppo')}.</p></div>`;}

/* Giochi più aperti: somma, per tutti gli iscritti, di quante volte è stato aperto ogni gioco. Solo numeri.
   La funzione sul server è quella del file 11-giochi-piu-aperti.sql: se manca, il riquadro lo spiega. */
function gStatsClean(d){const out=[],seen={};for(const r of (d&&Array.isArray(d.giochi)?d.giochi:[]).slice(0,80)){const k=r&&typeof r.k==='string'?r.k:'',n=Math.floor(+(r&&r.n)),u=Math.floor(+(r&&r.u));
    if(!/^g-[a-z0-9]{1,20}$/.test(k)||seen[k]||!(n>=1))continue;seen[k]=1;out.push({k,n,u:u>=1?u:1});}
  return out.sort((a,b)=>b.n-a.n||a.k.localeCompare(b.k));}
function gStatsHtml(){const T='<h2>Giochi più aperti</h2>',G=ui.gstats;
  if(G==null){if(!ui.gstatsBusy){ui.gstatsBusy=true;const end=v=>{ui.gstatsBusy=false;ui.gstats=v;if(ui.view==='admin-stats')render();};
      try{Promise.resolve(SB.rpc('tactiq_game_stats')).then(r=>end(r&&r.error?{err:boardGone(r.error)?'manca':'rete'}:{list:gStatsClean(r&&r.data)}),()=>end({err:'rete'}));}catch(e){ui.gstatsBusy=false;ui.gstats={err:'rete'};}}
    return T+'<div class="panel"><p>Caricamento…</p></div>';}
  if(G.err==='manca')return T+'<div class="note">Per vedere quali giochi vengono aperti di più va eseguito su Supabase il file <strong>11-giochi-piu-aperti.sql</strong>. Intanto l’app conta già le aperture nel profilo di ognuno: non si perde nulla.</div>';
  if(G.err)return T+'<div class="note">Non sono riuscito a caricarli: controlla la connessione e tocca «Aggiorna».</div>';
  const L=G.list,mx=Math.max(1,...L.map(r=>r.n)),mai=Object.keys(GMETA).filter(id=>!L.some(r=>r.k===id)).map(gTitle);
  if(!L.length)return T+'<div class="panel"><p>Ancora nessuna apertura contata. Il conteggio è partito con questa versione: i numeri arrivano man mano che gli utenti aggiornano e giocano.</p></div>';
  return T+`<div class="panel"><div class="gsl">${L.map(r=>`<div class="gsr"><span class="t">${esc(gTitle(r.k))}</span><span class="b"><i style="width:${Math.max(3,Math.round(r.n/mx*100))}%"></i></span><span class="n"><strong>${r.n}</strong> · ${r.u} ${r.u===1?'persona':'persone'}</span></div>`).join('')}</div>
  ${mai.length?`<p class="small muted" style="margin-top:10px">Mai aperti finora: ${esc(mai.join(', '))}.</p>`:''}<p class="small muted">Il numero grande sono le aperture (una per ogni volta che si entra nel gioco o si tocca «Gioca ancora»), accanto quante persone diverse. Si conta da quando ognuno ha aggiornato l’app.</p></div>`;}

/* ===================== Statistiche utenti ===================== */
function vAdminStats(){
  if(!(MODE==='db'&&IS_OWNER))return `${back('altro','Altro')}<h1>Statistiche utenti</h1><p>Sezione riservata all’amministratore.</p>`;
  let h=`${back('admin','Area amministratore')}<h1>Statistiche utenti</h1><p class="muted small">Solo totali: nessun nome né email.</p>`;
  const S=ui.stats;
  if(!S){if(!ui.statsBusy){ui.statsBusy=true;SB.rpc('tactiq_stats').then(({data,error})=>{ui.statsBusy=false;ui.stats=error?{err:error.message}:data;if(ui.view==='admin-stats')render();});}
    return h+'<div class="panel"><p>Caricamento…</p></div>';}
  if(S.err)return h+`<div class="note">Statistiche non disponibili: ${esc(S.err)}. Va installata la funzione del file 05-statistiche-utenti.sql su Supabase.</div><button class="btn alt block" data-act="stats-reload">Riprova</button>`;
  const k=(n,l)=>`<div class="kpi"><b>${n}</b><span>${l}</span></div>`;
  h+=`<div class="kpis">${k(S.utenti,'iscritti')}${k(S.attivi7,'attivi in 7 giorni')}${k(S.attivi30,'attivi in 30 giorni')}${k(S.nuovi7,'nuovi in 7 giorni')}${k(S.squadre,'squadre')}${k(S.formazioni,'formazioni confermate')}</div>
  <div class="panel"><p>Squadre Classic: <strong>${S.classic}</strong> · Mantra: <strong>${S.mantra}</strong></p></div>`;
  const bars=(rows,lab,title)=>{if(!rows.length)return '';const W=320,H=150,base=126,mx=Math.max(1,...rows.map(r=>r[1])),gw=W/rows.length,bw=Math.min(22,gw*.6);
    return `<h2>${title}</h2><div class="panel"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--line)"/>${rows.map((r,i)=>{const cx=gw*i+gw/2,hh=(r[1]/mx)*(base-18);
      return `<rect x="${cx-bw/2}" y="${base-hh}" width="${bw}" height="${hh}" rx="3" fill="var(--accent)"/><text x="${cx}" y="${base-hh-4}" text-anchor="middle" font-size="11" fill="var(--text)" font-family="Saira, sans-serif">${r[1]}</text><text x="${cx}" y="${H-6}" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="Saira, sans-serif">${esc(lab(r[0]))}</text>`;}).join('')}</svg></div>`;};
  h+=bars(S.settimane||[],d=>{const x=new Date(d);return x.getDate()+'/'+(x.getMonth()+1);},'Nuovi iscritti per settimana');
  h+=bars(S.perGiornata||[],g=>'G'+g,'Formazioni confermate per giornata');
  h+=gStatsHtml();
  h+=`<p class="small muted">Aggiornate al ${new Date(S.at).toLocaleString('it-IT',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}. “Attivo” vuol dire che ha aperto TACTIQ nel periodo.</p><button class="btn alt block" data-act="stats-reload">Aggiorna</button>`;
  return h;}

/* ===================== Guida ===================== */
function vGuida(){
  const logged=!!(D.profile&&!ui.loggedOut);const own=MODE==='db'&&IS_OWNER;
  const sec=(title,body,open)=>`<details data-gs="${esc(title)}" ${(ui.gsec?ui.gsec===title:open)?'open':''}><summary>${title}</summary><div>${body}</div></details>`;
  return `${logged&&ui.gfrom&&VIEWS[ui.gfrom]?back(ui.gfrom,'Torna indietro'):back(logged?'altro':'login',logged?'Altro':'Accedi')}<h1>Guida a TACTIQ</h1>
  <p class="muted">Tocca un argomento per aprirlo. Puoi leggere la guida tutta di seguito oppure solo la parte che ti serve.</p>
  <div class="guide">
  ${sec('Che cos’è TACTIQ',`<p>TACTIQ è il tuo assistente per il fantacalcio. Non sostituisce l’app in cui gioca la tua lega: la affianca.</p>
  <p>Tu gli dici chi hai in rosa e come funziona la tua lega. Lui guarda le statistiche dei calciatori, il calendario e gli infortuni, e ti consiglia la formazione migliore per ogni giornata.</p>
  <p>Funziona sia in modalità <strong>Classic</strong> sia in modalità <strong>Mantra</strong>.</p>
  <div class="tip">La formazione scelta con TACTIQ va poi inserita anche nell’app della tua lega, per esempio Leghe Fantacalcio: è lì che conta per il punteggio.</div>`,true)}
  ${sec('I primi passi',`<ol><li><strong>Crea l’account.</strong> Scrivi email, password e un nome allenatore; se chi ti ha invitato ti ha dato un codice d’invito, scrivi anche quello. Con “Mostra” vedi la password mentre la scrivi. TACTIQ non ti chiederà mai la password di altri siti, come quella di Fantacalcio.it.</li>
  <li><strong>Scegli da dove parti.</strong> “Aggiungo la mia squadra” per cominciare con la tua (se l’asta è ancora da fare, la rosa la carichi dopo), oppure “Voglio solo dare un’occhiata” per entrare subito con una squadra d’esempio. Poi scrivi il nome della squadra, la modalità (Classic o Mantra) e i crediti: le altre regole della lega hanno già i valori più comuni e le cambi quando vuoi.</li>
  <li><strong>Inserisci la rosa.</strong> Hai tre modi, spiegati nella sezione qui sotto.</li>
  <li><strong>Fatto.</strong> Arrivi alla Dashboard e puoi chiedere a TACTIQ la formazione.</li></ol>`)}
  ${sec('Come inserire la tua rosa',`<p>Vai in <strong>Gestione Rosa</strong> e tocca <strong>Aggiorna rosa</strong>. Puoi scegliere tra:</p>
  <h4>Incolla un elenco (il più semplice)</h4><p>Scrivi un calciatore per riga. Se vuoi, aggiungi squadra e prezzo separati da punto e virgola. Esempio:</p><p><em>Lautaro; Inter; 45<br>Dimarco; Inter; 30</em></p>
  <h4>Importa da file</h4><p>Se hai un file Excel o CSV della tua rosa, con una colonna Nome, caricalo direttamente. Se il file contiene le rose di tutta la lega, prima cancella le righe delle altre squadre.</p>
  <h4>Inserimento manuale</h4><p>Apri <strong>Gestione mercato</strong>, cerca un calciatore per nome e tocca <strong>Acquista</strong>, indicando il prezzo che hai pagato.</p>
  <div class="tip">Alla fine TACTIQ ti mostra un riepilogo: chi ha aggiunto, chi non ha trovato e perché. Se un nome non viene trovato, prova a scriverlo come appare sul listone, per esempio “Martinez L.”.</div>`)}
  ${sec('La barra in basso',`<ul><li><strong>Dashboard</strong>: il riassunto. Prossima giornata, formazione consigliata, stato della rosa e calciatori da tenere d’occhio.</li>
  <li><strong>Centro Tattico</strong>: dove TACTIQ ragiona per te. Chi gioca, formazione, analisi della giornata, confronti e, se la tua lega lo usa, il modificatore di difesa.</li>
  <li><strong>Gestione Rosa</strong>: i tuoi calciatori, il mercato e le schede dei singoli giocatori.</li>
  <li><strong>Statistiche</strong>: i numeri della tua squadra e dei tuoi calciatori, e il calendario.</li>
  <li><strong>Altro</strong>: le tue squadre, il listone, gli infortunati, questa guida e il tuo account.</li></ul>`)}
  ${sec('La formazione consigliata',`<p>In <strong>Centro Tattico → Formazione consigliata</strong> TACTIQ prova tutti i moduli e ti propone quello con più punti attesi.</p>
  <ul><li>Ogni calciatore sul campo mostra il suo <strong>voto atteso</strong>: il fantavoto che TACTIQ si aspetta se scende in campo, nella stessa scala dei voti veri.</li>
  <li>Il totale sono i <strong>punti attesi</strong> della formazione: tiene conto anche di chi rischia di non giocare e di chi entrerebbe dalla panchina, per restare vicino ai punteggi reali di una giornata.</li>
  <li>Se vuoi un modulo preciso, sceglilo dal menu <strong>Modulo</strong>.</li>
  <li>Se vuoi cambiare un calciatore, toccalo sul campo e scegli chi mettere al suo posto.</li>
  <li>Sotto il campo trovi la <strong>panchina in ordine di priorità</strong> e i <strong>cambi consigliati</strong> per chi rischia di non giocare.</li></ul>
  <p>Quando sei convinto, tocca <strong>Conferma formazione</strong>: la formazione viene salvata per quella giornata. Puoi modificarla e confermarla di nuovo quante volte vuoi.</p>`)}
  ${sec('Chi gioca: conferma titolari e ballottaggi',`<p>È il passaggio che migliora di più i consigli. TACTIQ conosce le statistiche, ma non sa chi ha perso il posto la settimana scorsa o chi rientra da un infortunio: quello lo sai tu, guardando le probabili formazioni.</p>
  <p>In <strong>Centro Tattico → Chi gioca</strong> trovi i tuoi calciatori con quattro scelte a testa:</p><ul>
  <li><strong>Titolare</strong>: lo dai per sicuro in campo.</li>
  <li><strong>Ballottaggio</strong>: può giocare lui o un compagno, più o meno alla pari.</li>
  <li><strong>Panchina</strong>: dovrebbe partire fuori e al massimo entrare a partita in corso.</li>
  <li><strong>Fuori</strong>: non gioca. TACTIQ non lo schiera.</li></ul>
  <p>Basta un tocco a testa, e non serve segnarli tutti: chi lasci vuoto resta sulla stima automatica. Le scelte valgono <strong>solo per quella giornata</strong> e solo per la tua squadra; alla giornata dopo si riparte da zero.</p>
  <div class="tip">Fallo il giorno prima della giornata, quando le probabili formazioni sono più affidabili, e poi apri la Formazione consigliata.</div>`)}
  ${sec('Come TACTIQ calcola voti e punti attesi',`<p>Per ogni calciatore TACTIQ stima due cose distinte: il <strong>voto atteso</strong> se gioca e la <strong>titolarità</strong>, cioè quanto è probabile che giochi. Per il voto guarda:</p><ul>
  <li><strong>La fantamedia</strong> della stagione e quella delle ultime giornate. Chi ha poche presenze viene avvicinato alla media del suo ruolo: una sola partita con gol non basta per un voto altissimo.</li>
  <li><strong>L’avversario</strong>: quanti gol segna e quanti ne subisce. Per un attaccante è meglio una difesa debole; per un portiere e un difensore è meglio un attacco poco pericoloso.</li>
  <li><strong>Casa o trasferta</strong>: in casa si rende un po’ meglio.</li></ul>
  <p>Il voto atteso resta sempre nella scala dei voti veri. Per scegliere chi schierare TACTIQ lo combina con:</p><ul>
  <li><strong>La titolarità</strong>: quante partite ha giocato rispetto a quelle disputate dalla sua squadra, con più peso alle ultime giornate.</li>
  <li><strong>Infortuni e squalifiche</strong>: chi è infortunato o squalificato non viene schierato, chi è in dubbio conta la metà.</li>
  <li><strong>Le tue scelte in “Chi gioca”</strong>: se per quella giornata hai segnato un calciatore come titolare, ballottaggio, panchina o fuori, TACTIQ usa la tua indicazione al posto della sua stima.</li></ul>
  <p>Le percentuali di gol, assist, ammonizione e porta inviolata sono <strong>stime indicative</strong>, non certezze. Il calcio resta imprevedibile.</p>`)}
  ${sec('Analisi della giornata',`<p>In <strong>Centro Tattico → Analisi della giornata</strong> trovi i <strong>migliori 11 della giornata scelti da tutto il listone</strong>, non solo dalla tua rosa, schierati nel modulo che ne mette in campo i più forti. Sotto il campo, per ognuno, c’è scritto in breve perché TACTIQ si aspetta una buona partita: rendimento, avversario, forma recente e titolarità. Chi è già nella tua rosa è segnalato.</p>
  <div class="tip">TACTIQ non conosce le probabili formazioni delle redazioni: prima di schierare guardale e segna i tuoi calciatori in “Chi gioca”.</div>`)}
  ${sec('Confronto tra calciatori',`<p>Hai un dubbio tra due giocatori? In <strong>Centro Tattico → Confronto calciatori</strong> scegli i due nomi: TACTIQ li mette uno accanto all’altro, con voto atteso, titolarità, fantamedia, gol, assist e prossima partita, e ti dice chi schiererebbe.</p><p>Puoi confrontare anche calciatori che non hai in rosa, utile per il mercato.</p>`)}
  ${sec('Il modificatore di difesa',`<p>In molte leghe la difesa dà un bonus se gioca bene. Si fa la media tra il voto del portiere e i 3 migliori voti dei difensori, con almeno 4 difensori schierati.</p>
  <p>Se la tua lega lo usa, in <strong>Centro Tattico → Modificatore di difesa</strong> trovi due cose nella stessa pagina: la stima del bonus che può dare la difesa della formazione consigliata e, sotto, il calcolo con i voti veri da scrivere dopo la partita.</p>
  <p>Le fasce del bonus si cambiano in <strong>Altro → Le mie squadre → Dettaglio squadra → Modifica impostazioni lega</strong>. Se la tua lega non lo usa, scegli “Non previsto”.</p>`)}
  ${sec('Infortunati e indisponibili',`<p>In <strong>Altro → Infortunati e indisponibili</strong> trovi il bollettino di TACTIQ: chi è infortunato, squalificato o in dubbio, con la data di rientro quando è nota.</p>
  <p>TACTIQ lo usa in automatico per tutti. Se sai qualcosa di più recente su un tuo calciatore, apri la sua scheda e cambia la <strong>Disponibilità</strong>. La modifica vale solo per la tua squadra. Per tornare al bollettino scegli “Automatico”.</p>`)}
  ${sec('Gestione mercato',`<p>In <strong>Gestione Rosa → Gestione mercato</strong> vedi i crediti che ti restano e i posti liberi per ruolo.</p><ul>
  <li><strong>Acquistare</strong>: cerca il calciatore e indica il prezzo.</li>
  <li><strong>Svincolare</strong>: apri la scheda del calciatore e tocca Svincola due volte. Recuperi i crediti pagati.</li>
  <li><strong>Consigli di mercato</strong>: TACTIQ ti suggerisce i migliori calciatori nei ruoli dove hai posto, entro i crediti che hai.</li></ul>
  <p>In Classic la rosa è sempre 3 portieri, 8 difensori, 8 centrocampisti e 6 attaccanti: TACTIQ non ti fa superare questi limiti.</p>`)}
  ${sec('Statistiche e Pagella dei consigli',`<p>In <strong>Statistiche</strong> trovi il valore della rosa, la fantamedia, i gol e gli assist, i numeri di ogni calciatore e quelli di ogni reparto.</p>
  <p>In <strong>Statistiche squadra</strong> c’è l’elenco delle formazioni confermate. Dopo la giornata scrivi il punteggio che hai fatto davvero nella tua lega: TACTIQ lo confronta con la sua stima e ti mostra quanto ci ha azzeccato.</p>`)}
  ${sec('Calendario',`<p>In <strong>Statistiche → Calendario e risultati</strong> (o dal riquadro della giornata in Dashboard) trovi le giornate con date, orari, stemmi semplificati delle squadre, risultati e stato delle partite. TACTIQ riconosce da solo qual è la prossima giornata. Risultati, rinvii e recuperi si aggiornano in automatico ogni ora, e sotto il calendario trovi la classifica.</p>
  <p>Le partite giocate prima o dopo il giorno principale sono segnate come <strong>Anticipo</strong> o <strong>Posticipo</strong>. Gli orari ancora da ufficializzare sono indicati come “orario da confermare”.</p>`)}
  ${sec('Classic o Mantra: le differenze',`<p><strong>Classic</strong>: quattro ruoli, cioè portiere (P, arancione), difensore (D, verde), centrocampista (C, azzurro) e attaccante (A, rosso). Il modulo deve solo rispettare quanti giocatori metti per reparto.</p>
  <p><strong>Mantra</strong>: ruoli più precisi (Por, Dc, Dd, Ds, B, E, M, C, T, W, A, Pc) e ogni modulo ha posizioni vincolate. Per esempio, nel 4-3-3 serve un terzino destro (Dd) e uno sinistro (Ds). TACTIQ mette ogni calciatore solo dove può giocare.</p>
  <p>Puoi avere squadre diverse in leghe diverse, anche una Classic e una Mantra: le cambi da <strong>Altro → Le mie squadre</strong>.</p>`)}
  ${sec('Le figurine',`<p>Ogni calciatore è rappresentato da una figurina con il colore del suo ruolo, la maglia nei colori della sua squadra e la sigla della squadra.</p><p>Foto dei volti e loghi ufficiali sono protetti da diritti e licenze, per questo TACTIQ usa disegni propri.</p>`)}
  ${sec('Piccolo dizionario',`<ul><li><strong>Fantamedia</strong>: la media dei punti fantacalcio, cioè il voto più bonus e meno malus.</li>
  <li><strong>Media voto</strong>: la media dei voti in pagella, senza bonus e malus.</li>
  <li><strong>Titolarità</strong>: la probabilità che il calciatore scenda in campo.</li>
  <li><strong>Voto atteso</strong>: il fantavoto che TACTIQ si aspetta da un calciatore nella prossima partita, se gioca. È arrotondato al mezzo punto come i voti del fantacalcio: per esempio 6,7 diventa 6,5 e 6,8 diventa 7.</li>
  <li><strong>Punti attesi</strong>: il punteggio che TACTIQ si aspetta da una formazione intera nella giornata.</li>
  <li><strong>Quotazione</strong>: il valore del calciatore nel listone di Fantacalcio.it.</li>
  <li><strong>Listone</strong>: l’elenco ufficiale di tutti i calciatori di Serie A, con ruoli e quotazioni.</li>
  <li><strong>Anticipo e posticipo</strong>: partite giocate prima o dopo il giorno principale della giornata.</li>
  <li><strong>Modificatore</strong>: il bonus che una difesa ben votata aggiunge al punteggio.</li></ul>`)}
  ${sec('Cosa TACTIQ non può fare',`<ul><li>Non si collega da solo a Fantacalcio.it e non inserisce la formazione al posto tuo: Fantacalcio.it non offre un collegamento autorizzato per altre app.</li>
  <li>Non conosce le probabili formazioni delle redazioni e le notizie dell’ultimo minuto: per questo c’è “Chi gioca”, dove le indichi tu in un minuto.</li>
  <li>Non si aggiorna da solo: statistiche e calendario li carica l’amministratore. Se sono rimasti indietro, TACTIQ te lo scrive in un riquadro in cima alla Dashboard e al Centro Tattico.</li>
  <li>Non garantisce il risultato: dà consigli basati sui numeri, la scelta finale è sempre tua.</li></ul>`)}
  ${sec('I tuoi dati',`<p>Rosa, leghe e formazioni sono salvate in uno spazio privato collegato al tuo account: gli altri utenti non le vedono.</p>
  <p>L’unica cosa che altri possono vedere è la <strong>classifica tra amici della Sfida del giorno</strong>, e solo chi è in un gruppo con te: lì compaiono il tuo nome allenatore e il punteggio. Se non sei in nessun gruppo non viene mandato niente a nessuno. Se preferisci non comparire, sotto la classifica c’è «Non voglio comparire».</p>
  <p>In <strong>Altro → Account e dati</strong> puoi cambiare il nome allenatore, esportare un backup, importarlo o eliminare tutto definitivamente.</p>`)}
  ${sec('Domande frequenti',`<h4>TACTIQ mi consiglia un calciatore che so essere infortunato.</h4><p>Apri la sua scheda e imposta “Infortunato”: verrà escluso subito dalla tua formazione.</p>
  <h4>Un calciatore della mia rosa non si trova.</h4><p>Controlla come è scritto sul listone in <strong>Altro → Listone e ricerca</strong> e reinseriscilo con quel nome. Se manca proprio, usa “Calciatore non in listone”.</p>
  <h4>Perché un calciatore risulta “non gioca” o “senza dati”?</h4><p>“Non gioca” quando è infortunato, squalificato o la sua squadra non ha una partita in quella giornata. “Senza dati” quando non ha ancora statistiche nel listone.</p>
  <h4>Perché accanto a un calciatore c’è scritto “gioca al 40%”?</h4><p>Il numero è il suo voto atteso se scende in campo, ma TACTIQ stima che abbia poche probabilità di giocare: per questo lo tiene dietro a chi è più sicuro del posto.</p>
  <h4>Cosa vuol dire “Le statistiche sono ferme alla giornata…”?</h4><p>Che l’amministratore non ha ancora caricato i numeri delle ultime giornate. I consigli funzionano lo stesso, ma si basano su dati vecchi: in questo caso conta ancora di più segnare i tuoi calciatori in “Chi gioca”.</p>
  <h4>Uso TACTIQ su telefono e computer: i dati sono gli stessi?</h4><p>Sì. Ogni modifica viene salvata sul tuo account e l’altro dispositivo la riceve quando torni sull’app. Se cambi la stessa cosa su due dispositivi nello stesso momento, TACTIQ tiene la più recente salvata e ti avvisa, senza cancellare il resto.</p>
  <h4>Cos’è la sezione Gioca?</h4><p>Sono sfide veloci sulla Serie A, costruite con i dati di TACTIQ. Il <strong>Calciatore del giorno</strong> e la <strong>Sfida del giorno</strong> sono uguali per tutti e cambiano a mezzanotte; finita la Sfida vedi la <strong>classifica tra amici</strong> di oggi e degli ultimi sette giorni: crei un gruppo e mandi il codice a chi vuoi, oppure entri con il codice che ti hanno dato; con «Condividi il risultato» puoi mandare agli amici com’è andata senza svelare la risposta. Anche ai <strong>Rigori</strong> la squadra da battere cambia ogni giorno: quelle che batti restano segnate, anche se salti dei giorni, finché non le hai battute tutte; poi il giro riparte da zero. Nei <strong>Pronostici</strong> scegli 1, X o 2 per le partite della giornata. Gli altri giochi (quiz sui calciatori, sul campionato e di abilità) si possono rifare quante volte vuoi e tengono il tuo record. Quando rispondi, il riquadro diventa verde se è giusto e rosso se è sbagliato. Su ogni tessera un disegno e un’etichetta dicono che tipo di gioco è, e con i pulsanti in alto puoi vedere solo quelli che ti interessano. Ai rigori tu sei il verde di TACTIQ, mentre pallone e guanti dell’avversario hanno i colori della sua squadra. In <strong>Incroci</strong> hai 90 secondi per riempire nove caselle: in ognuna va un calciatore che rispetta sia il tema della riga sia quello della colonna, e ogni calciatore vale una volta sola. In <strong>Serpentina</strong> porti palla tra i difensori trascinando il dito sul campo, in ogni direzione: la velocità sale poco alla volta, oltre la linea tratteggiata i punti valgono doppio e ogni dieci linee arriva la porta, dove si segna spiazzando il portiere all’ultimo. In <strong>Palleggi</strong> tocchi lo schermo sotto il pallone mentre scende nella fascia chiara: non serve centrarlo, basta stare nella sua colonna. Preso in basso, sotto la linea tratteggiata, vale doppio, e più vai avanti più cade in fretta e scappa di lato. Nel <strong>Torello</strong> tocchi il compagno a cui passare prima che il difensore arrivi: il passaggio lungo vale due punti ma si intercetta più facilmente, e dal quindicesimo passaggio i difensori sono due. In <strong>Chi manca?</strong> vedi l’undici più schierato di una squadra con tre caselle vuote: tocchi una casella e scrivi il cognome, con tre errori a disposizione per squadra. <strong>Partite e risultati</strong> mescola domande sugli avversari in calendario e sui punteggi delle partite giocate.</p>
  <h4>Posso avere un promemoria prima della giornata?</h4><p>Sì, nell’app Android. In <strong>Altro → Promemoria prima della giornata</strong> scegli quanto prima vuoi l’avviso: due ore, quattro ore o un giorno prima della prima partita. La prima volta Android ti chiede il permesso di mandare notifiche. L’avviso arriva anche con TACTIQ chiuso, ti dice a che ora si comincia; toccandolo si apre la formazione. Arriva <strong>solo se non hai ancora confermato la formazione</strong> di quella giornata: chi ha già fatto non viene disturbato. Android può consegnarlo anche un’ora dopo l’orario scelto: per questo non c’è una scelta più vicina alla partita. Sull’iPhone e nel browser non è disponibile.</p>
  <h4>Come capisco che c’è una nuova versione?</h4><p>Sull’app Android, quando esce una versione nuova si apre una scheda con i due passaggi da fare e in cima a ogni pagina resta una barra verde con il pulsante <strong>Aggiorna</strong>; anche la voce «Altro» in basso prende un pallino verde. Tocca «Aggiorna», apri il file scaricato e scegli «Installa»: rosa, leghe e formazioni restano al loro posto. Su iPhone e nel browser TACTIQ si aggiorna da solo a ogni apertura; se lo tieni aperto a lungo e nel frattempo esce una versione nuova, compare la stessa barra verde con il pulsante <strong>Ricarica</strong>.</p>
  <h4>Funziona senza internet?</h4><p>Puoi aprire TACTIQ e vedere gli ultimi dati scaricati: una striscia in alto ti dice a quando risalgono. Le modifiche fatte senza connessione restano sul dispositivo e vengono salvate da sole appena torna.</p>
  <h4>Una partita è stata rinviata: cosa fa TACTIQ?</h4><p>Considera i calciatori di quelle squadre come assenti per la giornata e non li consiglia. Se la tua lega assegna un voto d’ufficio per le partite rinviate, tienine conto tu.</p>
  <h4>Ho dimenticato la password.</h4><p>Se hai creato il <strong>codice di recupero</strong> (Altro → Account e dati), nella schermata di accesso tocca «Password dimenticata», scrivi la tua email e il codice e scegli subito una nuova password, da solo. Il codice vale una volta: dopo averlo usato creane un altro. Se non hai il codice scrivi all’amministratore di TACTIQ: ti imposta una password provvisoria, accedi con quella e poi cambiala in <strong>Altro → Account e dati → Cambia password</strong>. In tutti e due i casi i tuoi dati non si perdono.</p>
  <h4>Qualcosa non funziona: a chi lo dico?</h4><p>In <strong>Altro → Segnala un problema</strong> scrivi in due righe cosa è successo. La versione dell’app, il tipo di telefono e la schermata si aggiungono da soli, così chi deve sistemare sa già da dove partire.</p>
  <h4>Posso togliere i suoni dei giochi?</h4><p>Sì: in fondo alla pagina <strong>Gioca</strong> e in <strong>Altro</strong> ci sono i due interruttori, uno per i suoni e uno per la vibrazione. La scelta resta salvata su quel telefono. I suoni sono brevi e non c’è musica.</p>
  <h4>Non vedo cosa scrivo nella password.</h4><p>Tocca <strong>Mostra</strong> accanto al campo: la password diventa leggibile mentre la scrivi. Tocca <strong>Nascondi</strong> per coprirla di nuovo.</p>
  <h4>Posso usare TACTIQ per più leghe?</h4><p>Sì: aggiungi un’altra squadra da <strong>Altro → Le mie squadre</strong> e scegli quale rendere attiva.</p>
  <h4>Ho sbagliato a configurare la lega.</h4><p>Vai in <strong>Altro → Le mie squadre → Dettaglio squadra → Modifica impostazioni lega</strong>.</p>`)}
  ${own?sec('Per l’amministratore',`<p>Queste operazioni le vedi solo tu e valgono per tutti gli utenti.</p><ol>
  <li><strong>Dopo ogni giornata</strong> scarica da Fantacalcio.it il file Excel delle Statistiche e caricalo in <strong>Altro → Listone e ricerca</strong>. Così TACTIQ aggiorna le medie e calcola l’andamento recente.</li>
  <li><strong>Quando cambiano le quotazioni</strong>, carica anche il file delle Quotazioni.</li>
  <li><strong>Prima di ogni giornata</strong> aggiorna il bollettino in <strong>Altro → Infortunati e indisponibili</strong>. Puoi caricare un file Excel o incollare un elenco, un calciatore per riga: nome e, se vuoi, squadra, stato e nota. TACTIQ ti mostra chi ha riconosciuto prima di salvare; con “Sostituisci il bollettino” restano solo i nomi dell’elenco.</li>
  <li><strong>Risultati, calendario, classifica, gol e assist</strong> si aggiornano da soli ogni ora. Se serve, nell’Area amministratore tocca “Aggiorna adesso”. Puoi sempre correggere un risultato dal Calendario con “Modifica data o risultato”.</li>
  <li><strong>Per decidere chi può registrarsi</strong> scegli un codice d’invito in <strong>Altro → Area amministratore → Chi può registrarsi</strong> e dallo solo ai tuoi amici.</li>
  <li><strong>Se un utente dimentica la password</strong> vai in <strong>Altro → Area amministratore → Password dimenticata da un utente</strong>, scrivi la sua email e una password provvisoria e comunicagliela.</li>
  <li><strong>Se la Lega sposta una partita</strong> apri il Calendario, vai alla giornata e tocca “Modifica data o risultato”: puoi cambiare giorno e ora, segnare l’orario come da confermare e, se vuoi, scrivere il risultato.</li></ol>
  <p>Se dimentichi le statistiche, dopo due giorni e mezzo dalla fine della giornata tutti gli utenti vedono l’avviso che i dati sono vecchi.</p>`):''}
  </div>`;}

/* ===================== Bollettino indisponibili ===================== */
function vIndisponibili(){
  const it=(D.stato&&D.stato.items)||{};const ids=Object.keys(it);const own=MODE==='db'&&IS_OWNER;
  let h=`${back('altro','Altro')}<h1>Infortunati e indisponibili${hq('Infortunati e indisponibili')}</h1><p class="muted">${D.stato&&D.stato.updated?`Aggiornato al ${esc(D.stato.updated)}. `:''}${esc(D.stato&&D.stato.source||'')}</p>
  <p class="small muted">TACTIQ esclude dalla formazione gli infortunati e gli squalificati e pesa di meno chi è in dubbio. Per la tua squadra puoi sempre correggere dalla scheda del calciatore.</p>`;
  if(own)h+=(LP().length?injPanel():'')+`<div class="panel"><h3>Aggiungi o modifica uno alla volta</h3><label class="f" for="iq" style="margin-top:0">Cerca un calciatore</label><input id="iq" type="search" autocomplete="off"><div id="ires"></div></div>`;
  if(!ids.length)return h+'<div class="panel"><p>Nessun indisponibile segnalato.</p></div>';
  const rows=ids.map(id=>{const b=lmap().get(id);return b?Object.assign(asPl(b)):null;}).filter(Boolean);
  const teamsL=[...new Set(rows.map(p=>p.t))].sort();
  for(const tn of teamsL){h+=`<div class="group-h">${crest(tn,24)} ${esc(tn)}</div>`+rows.filter(p=>p.t===tn).map(p=>prow(p,{act:own?'edit-inj':'open-player',sub:`<span class="st ${p.status}"></span>${STATUS[p.status]}${p.note?`: ${esc(p.note)}`:''}`,right:'',tags:false})).join('');}
  return h;}
/* ---- Caricamento in blocco del bollettino: da file Excel/CSV o da elenco incollato ---- */
function injState(txt){const k=norm(txt);if(!k)return null;
  if(/squalif|espuls|giudicesportivo/.test(k))return 'squalificato';
  if(/dubbio|valutare|ballott|incert|forse|acciacc|affatic|nonalmeglio/.test(k))return 'dubbio';
  if(/infort|indisp|lesion|operat|frattur|stiram|distors|fuori|out$|ko$|stop|assente|malat|influenz|nonconvocat/.test(k))return 'infortunato';
  if(/^(ok|si|disponibile|recuperato|arruolabile|rientrato|guarito)$/.test(k))return 'ok';
  return null;}
const injTok=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z]+/).filter(Boolean);
function teamKey(txt){const k=norm(txt);if(!k)return '';if(TEAMS[k])return k;const all=[...new Set(LP().filter(p=>!p.gone).map(p=>norm(p.t)))];
  return all.find(t=>t===k)||(k.length>=4?all.find(t=>t.startsWith(k))||'':'');}
/* Nel listone i nomi sono "Martinez L.", "Pessina Mas.", "De Gea": le parole con il punto sono abbreviazioni del nome di battesimo. */
function injParts(n){const full=[],abbr=[];for(const w of String(n).split(/\s+/)){if(/\.$/.test(w)){const a=norm(w);if(a)abbr.push(a);}else full.push(...injTok(w));}return {full,abbr};}
/* Trova un calciatore anche se il nome è scritto per esteso ("Lautaro Martinez") e nel listone è "Martinez L.". */
function findForInj(name,tk){
  const L=LP().filter(p=>!p.gone&&(!tk||norm(p.t)===tk));const k=norm(name);if(!k)return {};
  let c=L.filter(p=>norm(p.n)===k);
  if(!c.length){const it=injTok(name);const hit=[];
    for(const p of L){const {full,abbr}=injParts(p.n);if(!full.length||!full.every(x=>it.includes(x)))continue;
      const rest=it.filter(x=>!full.includes(x));if(abbr.length&&rest.length&&!abbr.every(a=>rest.some(x=>x.startsWith(a)||a.startsWith(x))))continue;
      hit.push({p,strong:abbr.length>0&&rest.length>0});}
    c=(hit.some(h=>h.strong)?hit.filter(h=>h.strong):hit).map(h=>h.p);
    if(!c.length&&k.length>=4)c=L.filter(p=>norm(p.n).startsWith(k)||(norm(p.n).length>=4&&k.startsWith(norm(p.n))));}
  if(c.length===1)return {p:c[0]};
  if(c.length>1)return {why:`più calciatori possibili (${c.slice(0,4).map(p=>`${p.n}, ${p.t}`).join(' / ')}): aggiungi la squadra`};
  return {why:tk?'non trovato in quella squadra':'non trovato nel listone'};}
/* Una riga qualsiasi (celle di un foglio o pezzi di una riga incollata): il primo testo è il nome, il resto si riconosce da solo. */
function injFromCells(cells,ctx){
  const cs=cells.map(c=>String(c==null?'':c).replace(/\s+/g,' ').trim()).filter(c=>c&&!/^\d+([.,]\d+)?$/.test(c));if(!cs.length)return null;
  if(cs.length===1){const only=cs[0].replace(/[:：]\s*$/,'');const nk=norm(only);
    /* Una riga con il solo nome di una squadra fa da titolo: vale per i calciatori delle righe sotto. */
    if(teamKey(only)===nk&&!LP().some(p=>!p.gone&&norm(p.n)===nk)){ctx.team=nk;return null;}}
  let name=cs[0],team='',s=null;const notes=[];
  const par=name.match(/^(.*?)\s*\((.+)\)\s*$/);if(par){name=par[1];const st=injState(par[2]);if(st)s=st;notes.push(par[2]);}
  for(const x of cs.slice(1)){const tk=teamKey(x);if(tk&&!team){team=tk;continue;}const st=injState(x);if(st&&!s){s=st;if(norm(x).length>14)notes.push(x);continue;}notes.push(x);}
  if(COLS.n.includes(norm(name)))return null;
  return {name,team:team||ctx.team||'',s:s||'infortunato',note:notes.join(', ').slice(0,80)};}
function injPrepare(list,src){const rows=[],miss=[],seen=new Set();
  for(const r of list){let f=findForInj(r.name,r.team);
    /* Squadra scritta male o calciatore che ha cambiato maglia: se nel listone ce n'è uno solo con quel nome, è lui. */
    if(!f.p&&r.team&&!/più calciatori/.test(f.why||'')){const g=findForInj(r.name,'');f=g.p?g:{why:'non trovato nel listone: scrivilo come appare in Listone e ricerca'};}
    else if(!f.p&&!/più calciatori/.test(f.why||''))f={why:'non trovato nel listone: scrivilo come appare in Listone e ricerca'};
    if(!f.p){miss.push({name:r.name,why:f.why});continue;}if(seen.has(f.p.id))continue;seen.add(f.p.id);
    rows.push({id:f.p.id,n:f.p.n,t:f.p.t,s:r.s,note:r.note});}
  return {rows,miss,src};}
function parseInjText(text){const ctx={team:''};return String(text).replace(/\r/g,'').split('\n').map(l=>l.replace(/^[\s•·*\-–—]+/,'').trim()).filter(Boolean)
  .map(l=>injFromCells(l.replace(/\(([^)]*)\)/g,(m,x)=>'; '+x.replace(/\s*[;,|]\s*/g,' · ')+'; ').split(/\s*[;,\t|]\s*|\s+[–—-]\s+/),ctx)).filter(Boolean);}
async function parseInjFile(file){
  const tables=await fileTables(file);const list=[];
  for(const t of tables){const hi=findHeader(t,[['nome','calciatore','giocatore']]);const ctx={team:''};
    if(hi>=0){const h=t[hi].map(c=>norm(c)),ix=colIndex(t[hi]);
      const col=keys=>h.findIndex(x=>keys.some(k=>x===k||x.startsWith(k)));
      const is=col(['stato','status','disponibilita','tipo','motivo']),inn=col(['nota','note','rientro','dettagli','infortunio','motivazione','tempi']);
      for(const r of t.slice(hi+1)){const name=String(r[ix.n]||'').trim();if(!name)continue;
        const sv=is>=0?String(r[is]||''):'',nv=inn>=0&&inn!==is?String(r[inn]||'').trim():'';
        list.push({name,team:ix.t!=null?teamKey(r[ix.t]):'',s:injState(sv)||injState(nv)||'infortunato',note:(nv||(injState(sv)&&norm(sv).length<=14?'':sv.trim())).slice(0,80)});}
    }else for(const r of t){const x=injFromCells(r,ctx);if(x)list.push(x);}
    if(list.length)break;}
  if(!list.length){const pv=previewOf(tables);throw new Error('Nel file non trovo nomi di calciatori.'+(pv.length?' Prime righe lette: «'+pv.join(' / ')+'».':' Il file sembra vuoto.')+' Metti un calciatore per riga, con il nome nella prima colonna.');}
  return list;}
async function injApply(mode){const imp=ui.injImp;if(!imp)return;
  const st=clone(D.stato||{items:{}});st.items=mode==='replace'?{}:(st.items||{});
  for(const r of imp.rows){if(r.s==='ok')delete st.items[r.id];else st.items[r.id]={s:r.s,note:r.note||''};}
  st.updated=new Date().toLocaleDateString('it-IT');st.source=st.source||'Bollettino curato dall’amministratore di TACTIQ.';
  try{await CAP.db.doc('listone/stato').set(st);D.stato=st;EXC.clear();ui.injImp=null;ui.injText='';ui.injErr='';toast(`Bollettino aggiornato: ${Object.keys(st.items).length} indisponibili`);render();}
  catch(e){toast('Salvataggio non riuscito: controlla la connessione e riprova.');}}
function injPanel(){
  const imp=ui.injImp;
  if(imp){const cur=Object.keys(D.stato&&D.stato.items||{}),ids=new Set(imp.rows.map(r=>r.id)),drop=cur.filter(id=>!ids.has(id)).length,bad=imp.rows.filter(r=>r.s!=='ok').length;
    return `<div class="panel accent"><h3>Controlla prima di salvare</h3><p><strong>${imp.rows.length===1?'1 calciatore riconosciuto':`${imp.rows.length} calciatori riconosciuti`}</strong> da ${esc(imp.src)}${imp.miss.length?`, ${imp.miss.length===1?'1 non riconosciuto':`${imp.miss.length} non riconosciuti`}`:''}.</p>
    ${imp.miss.length?`<div class="note"><strong>Non riconosciuti</strong> (non verranno salvati):<br>${imp.miss.map(m=>`${esc(m.name)}: ${esc(m.why)}`).join('<br>')}</div>`:''}
    <div class="injlist">${imp.rows.map(r=>`<div><span class="st ${r.s}"></span><strong>${esc(r.n)}</strong> <span class="muted">${esc(r.t)}</span> · ${r.s==='ok'?'torna disponibile':STATUS[r.s].toLowerCase()}${r.note?` <span class="muted">(${esc(r.note)})</span>`:''}</div>`).join('')}</div>
    ${imp.rows.length?`<div class="row"><button class="btn" data-act="inj-apply" data-mode="add">Aggiungi al bollettino</button><button class="btn alt" data-act="inj-apply" data-mode="replace">Sostituisci il bollettino</button></div>
    <p class="small muted">“Aggiungi” lascia gli altri ${cur.length} già segnalati e aggiorna questi. “Sostituisci” tiene solo questi ${bad}${drop?` e toglie ${drop} ${drop===1?'calciatore':'calciatori'} che oggi ${drop===1?'è':'sono'} nel bollettino`:''}.</p>`:'<p class="err">Nessun calciatore riconosciuto: controlla i nomi.</p>'}
    <button class="btn alt block" data-act="inj-cancel" style="margin-top:8px">Annulla</button></div>`;}
  return `<div class="panel"><h3>Carica un elenco</h3><p class="small muted" style="margin-top:0">Un calciatore per riga. Basta il nome; se vuoi aggiungi squadra, stato (infortunato, squalificato, in dubbio) e una nota. Senza stato vale “infortunato”.</p>
  <label class="file"><strong>Scegli un file Excel o CSV</strong><span class="small muted" style="display:block">Colonne: Nome, Squadra, Stato, Nota</span><input type="file" accept=".xlsx,.xls,.csv,.txt" data-file="indisp"></label>
  <label class="f" for="injPaste">Oppure incolla qui l’elenco</label><textarea id="injPaste" style="min-height:110px" placeholder="Lautaro Martinez; Inter; infortunato; rientro a fine gennaio&#10;Dimarco; Inter; squalificato&#10;Pulisic; Milan; in dubbio">${esc(ui.injText||'')}</textarea>
  <p class="err" aria-live="polite">${esc(ui.injErr||'')}</p><button class="btn block" data-act="inj-paste">Leggi l’elenco</button></div>`;}
function renderIRes(){const el=$('#ires');if(!el)return;const q=norm(ui.iq||'');if(q.length<2){el.innerHTML='';return;}
  el.innerHTML=LP().filter(p=>!p.gone&&norm(p.n).includes(q)).slice(0,12).map(b=>prow(asPl(b),{act:'edit-inj',right:'',tags:false})).join('')||'<p class="muted">Nessun calciatore trovato.</p>';}
function openInj(id){const b=lmap().get(id);if(!b)return;const cur=sharedSt(id);
  openSheet(`<h2>${esc(b.n)}</h2><p class="muted">${esc(b.t)}</p><fieldset><legend class="f">Stato</legend>${seg('injS',[['ok','Disponibile'],['dubbio','In dubbio'],['infortunato','Infortunato'],['squalificato','Squalificato']],cur?cur.s:'infortunato')}</fieldset>
  <label class="f" for="injN">Nota (es. rientro previsto)</label><input id="injN" type="text" maxlength="80" value="${esc(cur?cur.note:'')}"><button class="btn block" data-act="save-inj" data-id="${esc(id)}" style="margin-top:12px">Salva nel bollettino</button>`);}
async function saveInj(id){const s=(document.querySelector('input[name="injS"]:checked')||{}).value||'ok';const note=$('#injN').value.trim();
  const st=D.stato||{items:{}};st.items=st.items||{};if(s==='ok')delete st.items[id];else st.items[id]={s,note};
  st.updated=new Date().toLocaleDateString('it-IT');st.source=st.source||'Bollettino curato dall’amministratore di TACTIQ.';
  try{await CAP.db.doc('listone/stato').set(st);D.stato=st;EXC.clear();closeSheet();toast('Bollettino aggiornato');render();}catch(e){toast('Salvataggio non riuscito.');}}

/* ===================== Altro e account ===================== */
function vAltro(){
  return `<h1>Altro</h1><div class="menu panel">${MODE==='db'&&IS_OWNER?`
  <a href="#admin"><span><span class="t">Area amministratore</span><br><span class="d">Listone, statistiche, infortuni e risultati per tutti gli utenti</span></span><span class="chev">›</span></a>`:''}
  <a href="#guida"><span><span class="t">Guida a TACTIQ</span><br><span class="d">Tutto quello che c’è da sapere, spiegato in modo semplice</span></span><span class="chev">›</span></a>
  <a href="#squadre"><span><span class="t">Le mie squadre</span><br><span class="d">${teams().length} ${teams().length===1?'squadra':'squadre'}, cambia squadra attiva</span></span><span class="chev">›</span></a>
  <a href="#listone"><span><span class="t">Listone e ricerca</span><br><span class="d">Carica il listone e filtra i calciatori</span></span><span class="chev">›</span></a>
  <a href="#indisponibili"><span><span class="t">Infortunati e indisponibili</span><br><span class="d">Bollettino ${D.stato&&D.stato.updated?`aggiornato al ${esc(D.stato.updated)}`:'non ancora disponibile'}</span></span><span class="chev">›</span></a>
  <a href="#account"><span><span class="t">Account e dati</span><br><span class="d">Profilo, password, backup, eliminazione dati</span></span><span class="chev">›</span></a>
  <a href="#privacy"><span><span class="t">Privacy e dati</span><br><span class="d">Che cosa TACTIQ salva di te, dove lo tiene e chi può vederlo</span></span><span class="chev">›</span></a>
  <a href="#termini"><span><span class="t">Termini d’uso</span><br><span class="d">Le regole per usare TACTIQ, in parole semplici</span></span><span class="chev">›</span></a>
  <button data-act="report"><span><span class="t">Segnala un problema</span><br><span class="d">Qualcosa non funziona? Scrivilo in due righe: versione dell’app e telefono si aggiungono da soli</span></span><span class="chev">›</span></button></div>
  <fieldset><legend class="f">Tema</legend>${seg('theme',[['dark','Notte'],['light','Chiaro']],(D.profile&&D.profile.theme)||'dark','theme')}</fieldset>
  <fieldset><legend class="f">Promemoria prima della giornata</legend>${isNativeApp()?`<div class="chips">${REM_OPTS.map(([k,l])=>`<button class="chip" data-act="rem" data-v="${k}" aria-pressed="${remHours()===k}">${l}</button>`).join('')}</div><p class="small muted">${ui.remDenied?'Android non permette le notifiche a TACTIQ: attivale in Impostazioni → App → TACTIQ → Notifiche, poi scegli di nuovo qui.':remHours()?'Il telefono ti avvisa prima della prima partita, anche con TACTIQ chiuso, solo se non hai ancora confermato la formazione. Android può consegnarlo anche un’ora dopo l’orario scelto.':'Un avviso sul telefono prima della prima partita di ogni giornata. Vale per questo telefono.'}</p>`:'<p class="small muted">I promemoria arrivano solo nell’app Android: sull’iPhone e nel browser non sono disponibili.</p>'}</fieldset>
  <fieldset><legend class="f">Suoni e vibrazione nei giochi</legend>${fxChips()}<p class="small muted">Suoni brevi per risposta giusta o sbagliata, gol, parata, fine del tempo e record: nessuna musica. ${fxCanVib()?'La vibrazione è leggera e segue gli stessi momenti.':'Su questo dispositivo la vibrazione non è disponibile.'} La scelta vale per questo telefono.</p></fieldset>
  <h2>Fonti e limiti</h2><div class="panel"><p>Listone, quotazioni e statistiche arrivano dai file che carichi tu. Il calendario è quello ufficiale della Lega Serie A e si aggiorna da solo, con risultati e marcatori. Nessun dato viene inventato: dove manca, TACTIQ lo dice.</p>
  <p class="small muted">Figurine: per volti e loghi ufficiali servono licenze che TACTIQ non ha, quindi ogni figurina mostra un busto illustrato con maglia nei colori sociali e la sigla della squadra. Aggiornamento automatico della rosa e collegamento a Fantacalcio.it richiedono un’integrazione autorizzata, oggi non disponibile.</p></div>
  <p class="small muted" style="text-align:center">© 2026–2027 Lorenzo Leone. Tutti i diritti riservati.</p>`;}
function vAccount(){
  return `${back('altro','Altro')}<h1>Account e dati</h1><div class="panel">
  <label class="f" for="nickEdit" style="margin-top:0">Nome allenatore</label><input id="nickEdit" type="text" maxlength="24" value="${esc(D.profile.nick)}">
  <p class="small muted" style="margin-top:10px">${MODE==='db'?`Dati salvati nel tuo spazio privato TACTIQ, collegato all’account ${esc(ACC_EMAIL)}.`:'Modalità locale: dati salvati solo in questo browser.'}</p></div>
  ${MODE==='db'?`<h2>Cambia password</h2><div class="panel"><label class="f" for="npPass" style="margin-top:0">Nuova password (almeno 8 caratteri)</label>${pw('npPass','new-password')}
  <p class="err" id="npErr" aria-live="polite"></p><button class="btn alt block" data-act="change-pass">Cambia password</button></div>`:''}${rcPanel()}
  <p class="small muted" style="margin-top:-4px">Versione app: ${esc(window.TACTIQ_VERSION||'sviluppo')}</p><h2>Backup</h2><div class="panel"><p class="small muted">Il backup contiene profilo, squadre, formazioni e listone.</p><div class="row"><button class="btn alt" data-act="export">Esporta backup</button><button class="btn alt" data-act="import-backup">Importa backup</button></div></div>
  <div class="row"><button class="btn alt" data-act="logout">Esci</button></div>
  <div class="row"><button class="btn danger" data-act="wipe">${ui.arm==='wipe'?'Tocca ancora: elimina tutto definitivamente':'Elimina account e dati'}</button></div>
  <p class="small muted">Elimina per sempre rosa, leghe, formazioni e l’account stesso. Non si può annullare: se vuoi tenerne una copia, prima fai “Esporta backup”.</p>`;}

/* ===================== Novità ===================== */
/* Una nota in Dashboard dopo un aggiornamento, una volta sola per account (resta scritto nel profilo, quindi vale su tutti i
   dispositivi). Chi si iscrive adesso non la vede. Per annunciare altro in futuro: cambiare id e righe. */
const NEWS={id:'2027-02',prev:'2027-01'};
function newsHtml(){const P=D.profile;if(!P||P.news===NEWS.id||MODE==='loading')return '';
  const righe=['<strong>Palleggi</strong> e <strong>Torello</strong>: due giochi di abilità nuovi. Nel primo tieni su il pallone, nel secondo fai girare palla prima che te la rubino.',
    '<strong>Chi manca?</strong> è cambiato: tre caselle vuote per squadra, tocchi la casella e scrivi il cognome.',
    '<strong>Partite e risultati</strong> riunisce «Contro chi gioca?» e «Com’è finita?». «Chi schieri?» non c’è più.',
    '<strong>Rigori</strong>: il giro delle squadre ora è tuo. Quelle che batti restano segnate anche se salti dei giorni, e sotto la griglia leggi quando tornano quelle che ti mancano.'];
  /* Chi ha già letto le novità precedenti vede solo quella nuova; chi arriva da una versione più vecchia le vede tutte. */
  if(P.news===NEWS.prev)return `<div class="panel accent"><h3>Novità di questa versione</h3><ul style="margin:8px 0 12px;padding-left:20px">${righe.map(r=>`<li>${r}</li>`).join('')}</ul><div class="row"><button class="btn" data-act="news-ok" data-go="gioca">Apri Gioca</button><button class="btn alt" data-act="news-ok">Ho capito</button></div></div>`;
  let amici=false;if(boardOn()){grpLoad();if(ui.grp===null)return '';amici=!!(ui.grp&&ui.grp.list);} /* dei gruppi si parla solo se il server li offre */
  if(amici)righe.push('<strong>Classifica tra amici</strong>: nella Sfida del giorno crei un gruppo e mandi il codice a chi vuoi, oppure entri con un codice ricevuto. La classifica di tutti gli utenti non c’è più.');
  righe.push('<strong>Condividi la formazione</strong>: dalla pagina della formazione la mandi nel gruppo con un tocco.');
  righe.push('<strong>Com’è andata</strong>: dopo la giornata il punteggio reale si calcola da solo dai voti caricati.');
  righe.push('<strong>Suoni e vibrazione</strong> nei giochi: si spengono in fondo alla pagina Gioca.');
  return `<div class="panel accent"><h3>Novità di questa versione</h3><ul style="margin:8px 0 12px;padding-left:20px">${righe.map(r=>`<li>${r}</li>`).join('')}</ul><div class="row"><button class="btn" data-act="news-ok" data-go="${amici?'g-vf':'gioca'}">${amici?'Apri la Sfida del giorno':'Apri Gioca'}</button><button class="btn alt" data-act="news-ok">Ho capito</button></div></div>`;}

/* ===================== Privacy e dati ===================== */
/* Che cosa TACTIQ salva, dove e chi lo vede. Si apre anche senza accesso, dalla schermata iniziale.
   Il contatto di chi gestisce questa copia dell'app si scrive in config.js (contact). */
function vPrivacy(){const c=String((window.TACTIQ_CONFIG||{}).contact||'').trim(),dentro=!!(D.profile&&!ui.loggedOut);
  return `${dentro?back('altro','Altro'):back('login','Accedi')}<h1>Privacy e dati</h1><p class="muted">Che cosa TACTIQ salva di te, dove lo tiene e chi può vederlo.</p>
  <div class="panel"><h3>Chi gestisce TACTIQ</h3><p>TACTIQ è un’app amatoriale, senza pubblicità e senza scopo di lucro, gestita dall’amministratore che ti ha invitato.${c?` Per qualsiasi richiesta sui tuoi dati: <strong>${esc(c)}</strong>.`:' Per qualsiasi richiesta sui tuoi dati scrivi a lui, oppure usa «Segnala un problema».'}</p></div>
  <div class="panel"><h3>Che cosa viene salvato</h3><ul style="margin:8px 0 0;padding-left:20px">
  <li><strong>Email e password</strong> del tuo account. La password è conservata cifrata: nessuno, nemmeno l’amministratore, può leggerla.</li>
  <li><strong>Nome allenatore</strong>, squadre, leghe, rose e formazioni che inserisci.</li>
  <li><strong>Giochi</strong>: record, serie, risposte del giorno e quante volte apri ciascun gioco.</li>
  <li><strong>Data dell’ultimo utilizzo</strong> dell’app.</li>
  <li>Se entri in un <strong>gruppo di amici</strong>: l’iscrizione al gruppo e il punteggio della Sfida del giorno con il tuo nome allenatore.</li>
  <li>Se crei il <strong>codice di recupero</strong>: solo una sua impronta, da cui il codice non si può ricavare.</li>
  <li>Se mandi una <strong>segnalazione</strong>: il testo, la versione dell’app, il tipo di telefono, la schermata, il tuo nome allenatore e la tua email.</li></ul></div>
  <div class="panel"><h3>Che cosa non viene raccolto</h3><p>Niente pubblicità, niente tracciamento di quello che fai fuori dall’app, niente posizione, rubrica, foto o microfono. I promemoria sono programmati dal telefono stesso e non passano da nessun server. TACTIQ non ti chiede mai la password di altri siti.</p></div>
  <div class="panel"><h3>Dove stanno i dati</h3><p>Sui server di <strong>Supabase</strong>, il servizio che TACTIQ usa per gli account e il salvataggio, e in una copia sul tuo telefono, che serve ad aprire l’app anche senza rete. Risultati e calendario arrivano da football-data.org: TACTIQ non gli manda nulla di tuo. L’app e i suoi aggiornamenti si scaricano da GitHub che, come ogni sito, vede l’indirizzo internet da cui ti colleghi.</p></div>
  <div class="panel"><h3>Chi può vederli</h3><p>Rosa, leghe e formazioni le vedi solo tu. Gli amici dei tuoi gruppi vedono il tuo nome allenatore e il punteggio della Sfida del giorno, nient’altro. Dentro l’app l’amministratore vede solo numeri totali (quanti iscritti, quante squadre, quante volte viene aperto ogni gioco da tutti insieme) e le segnalazioni che gli mandi. Chi gestisce il database ha però accesso tecnico ai dati salvati, come in qualsiasi servizio online. I dati non vengono venduti né ceduti a nessuno.</p></div>
  <div class="panel"><h3>Vedere, portare via, cancellare</h3><p>In <strong>Altro → Account e dati</strong> puoi scaricare una copia dei tuoi dati con «Backup» e cancellare tutto con «Elimina account e dati»: la cancellazione è immediata e porta via anche punteggi, gruppi e codice di recupero. Le segnalazioni già mandate restano all’amministratore con il testo e il nome allenatore, ma senza più la tua email né il collegamento al tuo account. Sotto la classifica c’è «Non voglio comparire» per togliere i tuoi punteggi.</p>${dentro?'<a class="btn alt block" href="#account">Apri Account e dati</a>':''}</div>
  <p class="small muted">Versione ${esc(repVer())}.</p>`;}

/* ===================== Termini d'uso ===================== */
/* Le regole per usare TACTIQ, in parole semplici. Come la pagina della privacy si apre anche senza accesso.
   È una bozza scritta per la fase di prova: prima di pubblicare l'app negli store va fatta rivedere da chi se ne intende. */
function vTermini(){const c=String((window.TACTIQ_CONFIG||{}).contact||'').trim(),dentro=!!(D.profile&&!ui.loggedOut);
  return `${dentro?back('altro','Altro'):back('login','Accedi')}<h1>Termini d’uso</h1><p class="muted">Le regole per usare TACTIQ, in parole semplici. Usando l’app le accetti.</p>
  <div class="panel"><h3>Che cos’è TACTIQ</h3><p>TACTIQ è un’app amatoriale e gratuita, senza pubblicità, che aiuta a gestire la formazione al fantacalcio e propone alcuni giochi sul calcio. È in fase di prova.</p><p>È un progetto <strong>indipendente</strong>: non è collegata né approvata dalla Lega Serie A, dalle squadre, da Fantacalcio.it o da altri servizi di fantacalcio. I nomi di squadre e calciatori servono solo a dire di chi si parla.</p></div>
  <div class="panel"><h3>Chi può usarla</h3><p>Per iscriversi serve il codice d’invito dato dall’amministratore. Se hai meno di 14 anni, usala solo con il permesso di un genitore o di chi ne fa le veci.</p></div>
  <div class="panel"><h3>Il tuo account</h3><p>L’account è personale: tieni la password per te e scegline una che non usi altrove. Quello che viene fatto con il tuo account è sotto la tua responsabilità. Puoi cancellarlo quando vuoi da <strong>Altro → Account e dati</strong>.</p></div>
  <div class="panel"><h3>Come comportarsi</h3><ul style="margin:8px 0 0;padding-left:20px">
  <li>Niente insulti o parole offensive nel nome allenatore, nei nomi delle squadre e dei gruppi.</li>
  <li>Non provare a entrare nei dati degli altri, a forzare l’app o a sovraccaricarla con programmi automatici.</li>
  <li>Non usare TACTIQ per scommesse o per giochi con premi in denaro.</li></ul><p>L’amministratore può sospendere o cancellare l’account di chi non rispetta queste regole.</p></div>
  <div class="panel"><h3>Stime e giochi</h3><p>Voti attesi, consigli di formazione e percentuali sono <strong>stime</strong>, calcolate sui dati disponibili: possono sbagliare, e la formazione la decidi sempre tu. I giochi sono fatti per divertirsi: non mettono in palio denaro né premi.</p></div>
  <div class="panel"><h3>Il servizio così com’è</h3><p>TACTIQ viene offerta così com’è, senza garanzie: può contenere errori, dati mancanti o in ritardo, e può fermarsi, cambiare o chiudere anche senza preavviso. Nei limiti consentiti dalla legge, chi la gestisce non risponde di punti persi al fantacalcio o di altri danni legati al suo uso. Ogni tanto conviene scaricare un «Backup» dei propri dati.</p></div>
  <div class="panel"><h3>Diritti</h3><p>L’app, la grafica, i testi e i giochi sono di Lorenzo Leone: non si possono copiare, modificare o ridistribuire senza permesso. Rose, leghe e formazioni che inserisci restano tue; come vengono trattate è spiegato in <a href="#privacy">Privacy e dati</a>.</p></div>
  <div class="panel"><h3>Modifiche e contatti</h3><p>Queste regole possono cambiare: quando succede, l’app lo segnala tra le novità. ${c?`Per domande: <strong>${esc(c)}</strong>.`:'Per domande scrivi all’amministratore che ti ha invitato, oppure usa «Segnala un problema».'}</p></div>
  <p class="small muted">Ultimo aggiornamento: gennaio 2027. Versione ${esc(repVer())}.</p>`;}

/* ===================== Segnala un problema ===================== */
/* Ogni segnalazione porta con sé versione dell'app, tipo di telefono e schermata: chi la legge non deve chiederli.
   Se il server le raccoglie arriva in Area amministratore, altrimenti la si manda a mano (WhatsApp, email…). */
function repDevice(){const ua=String(navigator.userAgent||''),ios=/iPhone|iPad|iPod/.test(ua),and=/Android/.test(ua);
  const home=!!(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches));
  const kind=isNativeApp()?'App Android':home?(ios?'Web app su iPhone':'Web app installata'):ios?'Browser su iPhone':and?'Browser su Android':'Browser';
  const os=((/Android [\d.]+/.exec(ua)||/OS [\d_]+ like Mac/.exec(ua)||/Windows NT [\d.]+/.exec(ua)||/Mac OS X [\d_.]+/.exec(ua)||[''])[0]).replace(/_/g,'.').replace(' like Mac','').replace(/^OS /,'iOS ');
  return kind+(os?', '+os:'')+`, schermo ${window.innerWidth||0}×${window.innerHeight||0}`;}
const repVer=()=>String(window.TACTIQ_VERSION||'sviluppo');
function repText(body){return `Segnalazione TACTIQ\nVersione: ${repVer()}\nDispositivo: ${repDevice()}\nSchermata: ${ui.repView||ui.view}${ui.lastErr?`\nUltimo errore: ${ui.lastErr}`:''}\n\n${String(body||'').trim()}`;}
const repCanSend=()=>MODE==='db'&&!!SB&&!!UID&&!ui.repOff&&!ui.offline&&isOnline();
function repProbe(){if(MODE!=='db'||!SB||!UID)return;const me=UID;ui.repOff=false;
  Promise.resolve(SB.rpc('tactiq_report_put',{p_body:'',p_version:'',p_device:'',p_view:'',p_nick:''})).then(r=>{if(UID===me&&r&&r.error&&boardGone(r.error))ui.repOff=true;},()=>{});}
function openReport(){ui.repView=ui.view;const send=repCanSend();
  openSheet(`<h2>Segnala un problema</h2><p class="small muted">Scrivi cosa è successo e cosa ti aspettavi. Versione dell’app e tipo di telefono si aggiungono da soli.</p>
  <label class="f" for="repBody">Cosa è successo?</label><textarea id="repBody" maxlength="1500" style="min-height:110px" placeholder="Per esempio: apro la formazione e resta vuota"></textarea>
  <p class="small muted">Versione ${esc(repVer())} · ${esc(repDevice())} · schermata «${esc(ui.repView)}»${ui.lastErr?` · ultimo errore: ${esc(ui.lastErr)}`:''}</p>
  <p class="err" id="repErr" aria-live="polite"></p>
  ${send?`<button class="btn block" data-act="rep-send">Invia all’amministratore</button><p class="small muted">Con il testo arrivano all’amministratore il tuo nome allenatore e l’email dell’account, per poterti rispondere.</p>`:''}
  <button class="btn ${send?'alt ':''}block" data-act="rep-share">${send?'Oppure mandala tu con un messaggio':'Condividi o copia la segnalazione'}</button>
  <button class="btn alt block" data-act="close-sheet" style="margin-top:8px">Annulla</button>`);}
/* Le segnalazioni ricevute, nell'Area amministratore. */
function repAdmin(){const R=ui.reports;
  if(R===undefined){ui.reports=null;const end=v=>{ui.reports=v;if(ui.view==='admin')softRender();};
    try{SB.rpc('tactiq_report_list').then(({data,error})=>end(error?{err:boardGone(error)?'manca':'rete'}:{list:Array.isArray(data)?data:[]}),()=>end({err:'rete'}));}catch(e){ui.reports={err:'rete'};}}
  if(!ui.reports)return '<p class="small muted" style="margin:0">Controllo…</p>';
  if(ui.reports.err)return `<p class="small muted" style="margin:0">${ui.reports.err==='manca'?'Per ricevere qui le segnalazioni degli utenti esegui su Supabase il file 08-sicurezza-recupero-segnalazioni.sql. Fino ad allora chi segnala un problema può solo mandartelo con un messaggio.':'Non riesco a leggere le segnalazioni in questo momento: riapri questa pagina tra poco.'}</p>`;
  const L=ui.reports.list;if(!L.length)return '<p class="small muted" style="margin:0">Nessuna segnalazione da leggere.</p>';
  return L.map(x=>`<div class="rep"><p class="small muted">${esc(x.at?new Date(x.at).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'')} · <strong>${esc(x.nick||'senza nome')}</strong>${x.email?` (${esc(x.email)})`:''}<br>Versione ${esc(x.version||'?')} · ${esc(x.device||'?')} · schermata «${esc(x.view||'?')}»</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(x.body)}</p><button class="btn alt sm" data-act="rep-del" data-id="${esc(x.id)}">Letta: cancella</button></div>`).join('');}
