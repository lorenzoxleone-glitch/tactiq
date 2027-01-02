/* TACTIQ · schermate.js
   Le schermate principali: accesso, configurazione della squadra, Dashboard, promemoria, Centro Tattico,
   Rosa e mercato, Listone, Statistiche e Calendario.
   I file di js/ condividono gli stessi nomi: index.html li carica in quest’ordine:
   base, motore, schermate, altro, giochi, avvio. */
"use strict";
/* ===================== Componenti ===================== */
/* «?» accanto al titolo: apre la guida già sull'argomento di quella schermata. */
const hq=t=>`<button class="hq" data-act="help" data-t="${esc(t)}" aria-label="Apri la guida: ${esc(t)}">?</button>`;
function back(href,label){return `<a class="back" href="#${href}">‹ ${label}</a>`;}
/* Dall'iscrizione alla rosa caricata in tre passi: account, squadra (nome, modalità, crediti), rosa. */
function steps(n){return `<div class="steps" aria-label="Passo ${n} di 3">${[1,2,3].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</div><p class="small muted">Passo ${n} di 3: ${['Account','Squadra','Rosa'][n-1]}</p>`;}
function prow(p,opts){opts=opts||{};const e=E(p);const mt=e.match;
  const sub=opts.sub!=null?opts.sub:p.gone?`${esc(p.t)} <span class="mtag">non più in Serie A</span>`:`<span class="st ${p.status||'ok'}"></span>${esc(p.t)}${mt?`, ${mt.home?'in casa con':'fuori con'} ${esc(mt.opp)}`:''}${p.conf?` <span class="mtag">${CONF[p.conf].s}</span>`:''}`;
  return `<button class="pi" data-act="${opts.act||'open-player'}" data-id="${esc(p.id)}">${fig(p,42)}<span><span class="name">${esc(p.n)}</span><br><span class="sub2">${sub}</span>${mode()==='mantra'&&opts.tags!==false?`<br>${mtags(p)}`:''}</span><span class="pts">${opts.right!=null?opts.right:exRight(e)}</span></button>`;}
/* Colonna di destra delle righe calciatore: il voto atteso, con la titolarità quando è bassa. */
function exRight(e){return e.nodata?'<small>senza dati</small>':e.off?`–<small>${e.off==='recupero'?'si recupera dopo':'partita '+e.off}</small>`:e.play<=0?'–<small>non gioca</small>':`${fh(e.vote)}<small>${e.play<.6?`gioca al ${pct(e.play)}`:e.prior?'stima da quotazione':'voto atteso'}</small>`;}
/* Perché un calciatore non ha partita nella giornata, in parole. */
function byeText(e){return e.off==='recupero'?'La sua partita si recupera più avanti: in questa giornata non gioca':e.off?`Partita ${e.off}: in questa giornata non gioca`:'Nessuna partita in questa giornata';}
function canUpload(){return MODE!=='db'||IS_OWNER;}
function listoneNeeded(){return canUpload()?`<div class="note">Il listone non è ancora caricato. Senza listone TACTIQ non ha dati su calciatori, quotazioni e statistiche. <a href="#listone">Caricalo ora</a>.</div>`:`<div class="note">Il listone condiviso non è ancora disponibile: lo pubblica l’amministratore di TACTIQ.</div>`;}
function seg(name,items,val,act){return `<div class="seg">${items.map(([k,l])=>`<label><input type="radio" name="${name}" value="${esc(k)}" ${act?`data-act="${act}"`:''} ${String(val)===String(k)?'checked':''}><span>${l}</span></label>`).join('')}</div>`;}
function listoneStatus(){
  const L=D.listone;if(!L||!LP().length)return `<p>Nessun listone caricato.</p>`;
  const act=LP().filter(p=>!p.gone).length,withSt=LP().filter(p=>!p.gone&&p.st).length;
  const d=x=>x?new Date(x.at).toLocaleDateString('it-IT'):'mai';
  return `<p><strong>${act}</strong> calciatori di Serie A, ${withSt} con statistiche.</p><p class="small muted">Quotazioni: ${esc(L.src&&L.src.q?L.src.q.file:'non caricate')} (${d(L.src&&L.src.q)}). Statistiche: ${esc(L.src&&L.src.s?L.src.s.file:'non caricate')} (${d(L.src&&L.src.s)}).</p>`;}
function listoneUpload(){if(!canUpload())return `<p class="small muted">Il listone è condiviso per tutti gli utenti di TACTIQ e lo aggiorna l’amministratore: non devi scaricare né caricare nessun file.</p>`;
  return `${MODE==='db'?'<p class="small"><strong>Sei l’amministratore:</strong> i file che carichi diventano il listone di tutti gli utenti. Carica le statistiche dopo ogni giornata: TACTIQ ne ricava l’andamento recente dei calciatori.</p>':''}<label class="file"><strong>Carica un file del listone</strong><br><span class="small muted">Excel o CSV delle quotazioni o delle statistiche</span><input type="file" data-file="listone"></label>${ui.importError?`<p class="err" role="alert" style="margin-top:10px">${esc(ui.importError)}</p>`:''}
  <p class="small muted">Dove trovarli: su Fantacalcio.it, nelle pagine Quotazioni e Statistiche, c’è il pulsante per scaricare il file Excel. Puoi caricarli entrambi, uno dopo l’altro: TACTIQ li unisce. I file restano tuoi e servono per uso personale.</p>`;}

/* ===================== Accesso ===================== */
/* Campo password con il pulsante per vederla mentre la scrivi: il testo resta dov'è, cambia solo come si vede. */
function pw(id,ac){return `<div class="pw"><input id="${id}" type="password" autocomplete="${ac}" autocapitalize="off" autocorrect="off" spellcheck="false"><button type="button" class="pwb" data-act="pw-toggle" data-for="${id}" aria-pressed="false" aria-label="Mostra la password">Mostra</button></div>`;}
function vLogin(){
  if(!SB)return `<h1>Configurazione mancante</h1><div class="panel"><p>Questa copia di TACTIQ non è ancora collegata al suo database. Va compilato il file <strong>config.js</strong> con i dati del progetto Supabase, come spiega la guida di installazione.</p></div>`;
  return `<h1>Accedi</h1><p class="muted">La tua squadra, le tue scelte, i tuoi dati.</p>${ui.authMsg?`<div class="note">${esc(ui.authMsg)}</div>`:''}${iosHint()}
  <div class="panel"><label class="f" for="lEmail" style="margin-top:0">Email</label><input id="lEmail" type="email" autocomplete="email" inputmode="email" value="${esc(ui.rEmail||'')}">
  <label class="f" for="lPass">Password</label>${pw('lPass','current-password')}
  <p class="err" id="authErr" aria-live="polite"></p><button class="btn block" data-act="login">Accedi</button></div>
  <div class="row"><a class="btn alt" href="#registrazione">Crea un account TACTIQ</a><a class="btn alt" href="#recupero">Password dimenticata</a></div>
  <a class="btn alt block" href="#guida" style="margin-top:10px">Come funziona TACTIQ</a>
  <p class="small muted" style="text-align:center;margin-top:16px">Qualcosa non va? <button class="lnk" data-act="report">Segnala un problema</button> · <a href="#privacy">Privacy e dati</a> · <a href="#termini">Termini d’uso</a> · Versione ${esc(repVer())}</p>`;}
function vRegistrazione(){
  if(D.profile)return `<h1>Account già creato</h1><p>Sei registrato come <strong>${esc(D.profile.nick)}</strong>.</p><div class="row"><a class="btn" href="#dashboard">Continua</a></div>`;
  const nickTerms=`<label class="f" for="nick">Nome allenatore</label><input id="nick" type="text" maxlength="24" autocomplete="nickname" placeholder="Come vuoi farti chiamare">
  <label class="check"><input type="checkbox" id="terms"><span>Ho capito che TACTIQ salva rosa, leghe e formazioni nel mio spazio privato, visibile solo a me, e che le stime sono indicative. TACTIQ non mi chiederà mai la password di altri siti. Ho letto <a href="#privacy">Privacy e dati</a> e i <a href="#termini">Termini d’uso</a>.</span></label>`;
  if(UID)return `<h1>Completa il profilo</h1>${steps(1)}<div class="panel">${nickTerms}<p class="err" id="authErr" aria-live="polite"></p><button class="btn block" data-act="register">Continua</button></div>`;
  return `${back('login','Accedi')}<h1>Crea il tuo account</h1>${steps(1)}
  <div class="panel"><label class="f" for="rEmail" style="margin-top:0">Email</label><input id="rEmail" type="email" autocomplete="email" inputmode="email">
  <label class="f" for="rPass">Password (almeno 8 caratteri)</label>${pw('rPass','new-password')}
  <label class="f" for="rInv">Codice d’invito</label><input id="rInv" type="text" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Solo se te l’hanno dato">
  ${nickTerms}<p class="err" id="authErr" aria-live="polite"></p><button class="btn block" data-act="register">Crea account e continua</button></div>`;}
/* Il recupero con un codice mandato per email resta nel codice ma non si vede: serve un servizio di posta su Supabase.
   Quando c'è, si riaccende con emailRecovery:true in config.js. */
function vRecupero(){
  /* Il recupero con il codice si mostra solo se il server lo offre: lo si chiede una volta, con una domanda a vuoto. */
  if(ui.rcProbe===undefined&&SB){ui.rcProbe=null;const end=on=>{ui.rcProbe={on};if(ui.view==='recupero')softRender();};
    try{SB.rpc('tactiq_recovery_use',{p_email:'',p_code:'',p_password:''}).then(({error})=>end(!error),()=>end(false));}catch(e){ui.rcProbe={on:false};}}
  const code=!!(ui.rcProbe&&ui.rcProbe.on);
  return `${back('login','Accedi')}<h1>Password dimenticata</h1>
  ${code?`<div class="panel accent"><h3>Hai il codice di recupero?</h3><p class="small muted">È il codice di 16 caratteri che hai creato in Altro → Account e dati. Con quello scegli subito una nuova password, da solo.</p>
  <label class="f" for="ruEmail">Email</label><input id="ruEmail" type="email" autocomplete="email" inputmode="email" value="${esc(ui.rEmail||'')}">
  <label class="f" for="ruCode">Codice di recupero</label><input id="ruCode" type="text" maxlength="24" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX">
  <label class="f" for="ruPass">Nuova password (almeno ${PASS_MIN} caratteri)</label>${pw('ruPass','new-password')}
  <p class="err" id="ruErr" aria-live="polite"></p><button class="btn block" data-act="rc-use">Salva la nuova password</button></div>`:''}
  <div class="panel"><h3>${code?'Non hai il codice?':'Come rientrare'}</h3><ol style="margin:8px 0 0;padding-left:20px"><li>Scrivi all’amministratore di TACTIQ, cioè a chi ti ha invitato, e digli l’email del tuo account.</li>
  <li>Lui ti imposta una <strong>password provvisoria</strong> e te la comunica.</li>
  <li>Accedi con quella, poi scegline una tua in <strong>Altro → Account e dati → Cambia password</strong>${code?' e crea lì il tuo codice di recupero, così la prossima volta fai da solo':''}.</li></ol>
  <p class="small muted">Rosa, leghe e formazioni restano al loro posto: cambia solo la password.</p><a class="btn ${code?'alt ':''}block" href="#login">Torna ad accedere</a></div>
  ${(window.TACTIQ_CONFIG||{}).emailRecovery?`<div class="panel"><h3>Recupero con codice via email</h3>
  <p class="small muted">Funziona solo se l’amministratore ha attivato l’invio delle email. Scrivi l’email del tuo account: se è attivo ricevi un codice per scegliere una nuova password.</p>
  <label class="f" for="rcEmail">Email</label><input id="rcEmail" type="email" autocomplete="email" inputmode="email" value="${esc(ui.rEmail||'')}">
  <button class="btn alt block" data-act="rec-send" style="margin-top:10px">${ui.rSent?'Invia di nuovo il codice':'Invia il codice'}</button>
  ${ui.rSent?`<label class="f" for="rcCode">Codice ricevuto per email</label><input id="rcCode" type="text" inputmode="numeric" autocomplete="one-time-code">
  <label class="f" for="rcPass">Nuova password (almeno ${PASS_MIN} caratteri)</label>${pw('rcPass','new-password')}
  <button class="btn block" data-act="rec-confirm" style="margin-top:10px">Salva la nuova password</button>`:''}
  <p class="err" id="authErr" aria-live="polite"></p></div>`:''}`;}
/* Codice di recupero della password: lo sceglie il server e l'app lo mostra una volta sola. Serve, con l'email, a scegliere
   una nuova password senza l'amministratore. ui.rc: non ancora chiesto (undefined), in arrivo (null), {off} se il server non lo offre, {at} altrimenti. */
const rcAsked=()=>{try{return !!localStorage.getItem('tactiq-rc-ask');}catch(e){return true;}};
function rcLoad(){if(!SB||!UID||ui.rc===null)return;ui.rc=null;const me=UID,end=v=>{if(UID!==me)return;ui.rc=v;if(ui.view==='account'||ui.view==='dashboard')softRender();};
  try{SB.rpc('tactiq_recovery_has').then(({data,error})=>end(error?{off:true}:{at:data||null}),()=>end({off:true}));}catch(e){ui.rc={off:true};}}
const rcAskNow=()=>MODE==='db'&&!!ui.rc&&ui.rc.at===null&&!ui.weakPw&&!rcAsked();
function rcPanel(){if(MODE!=='db'||!SB)return '';if(ui.rc===undefined)rcLoad();const R=ui.rc;if(!R||R.off)return '';
  if(ui.rcNew)return `<h2>Codice di recupero</h2><div class="panel accent"><p style="margin-top:0">Questo è il tuo codice di recupero. <strong>Lo vedi solo adesso</strong>: scrivilo su un foglio o salvalo dove tieni le cose importanti.</p><p class="rcode">${esc(ui.rcNew)}</p>
  <p class="small muted">Se dimentichi la password, in «Password dimenticata» scrivi la tua email e questo codice e ne scegli una nuova da solo. Vale una volta: dopo averlo usato ne crei un altro.</p><div class="row"><button class="btn alt" data-act="rc-copy">Copia</button><button class="btn" data-act="rc-done">L’ho salvato</button></div></div>`;
  return `<h2>Codice di recupero</h2><div class="panel"><p class="small muted" style="margin-top:0">${R.at?`Hai un codice di recupero creato il ${new Date(R.at).toLocaleDateString('it-IT')}. Se l’hai perso creane uno nuovo: quello vecchio smette di valere.`:'Non hai ancora un codice di recupero. Serve per scegliere una nuova password da solo se la dimentichi, senza aspettare l’amministratore.'}</p>
  <p class="err" id="rcErr" aria-live="polite"></p><button class="btn ${R.at?'alt ':''}block" data-act="rc-new">${R.at?(ui.arm==='rcnew'?'Tocca ancora: il codice vecchio non varrà più':'Crea un nuovo codice'):'Crea il codice di recupero'}</button></div>`;}

/* ===================== Configurazione squadra ===================== */
function vAggiungi(){
  const first=!teams().length;
  return `${first?'':back('squadre','Le mie squadre')}<h1>${first?'La tua squadra':'Aggiungi squadra'}</h1>${first?steps(2)+'<p class="muted">Da dove parti? Ci vogliono un paio di minuti, e tutto si può cambiare dopo.</p>':''}
  <div class="menu panel">
  <button data-act="wiz" data-m="collega"><span><span class="t">Aggiungo la mia squadra</span><br><span class="d">Nome, modalità e crediti, poi la rosa: incolli l’elenco, carichi un file o cerchi i calciatori uno a uno. Se l’asta è ancora da fare, la rosa la aggiungi dopo.</span></span><span class="chev">›</span></button>
  ${LP().filter(p=>!p.gone).length>=100&&!teams().some(x=>x.demo)?`<button data-act="demo-team"><span><span class="t">Voglio solo dare un’occhiata</span><br><span class="d">TACTIQ prepara una squadra d’esempio di 25 calciatori e sei subito dentro. La cancelli quando vuoi.</span></span><span class="chev">›</span></button>`:''}</div>`;}
/* Rosa d'esempio: per ogni ruolo calciatori presi a intervalli regolari dalla classifica delle quotazioni, così è una squadra credibile e non la più forte possibile. */
function demoRoster(budget){const L=LP().filter(p=>!p.gone&&ROLE[p.r]&&p.n&&p.t),act=L.some(p=>p.st&&p.st.pv)?L.filter(p=>p.st&&p.st.pv):L;let pick=[];
  for(const off of [1,3,6,10,16,24]){pick=[];for(const r of ORDER){const S=act.filter(p=>p.r===r).sort((a,b)=>(b.qa||0)-(a.qa||0));for(let i=off,n=0;i<S.length&&n<LIMITS[r];i+=4,n++)pick.push(S[i]);
      const have=pick.filter(p=>p.r===r).length;if(have<LIMITS[r])for(const p of S){if(pick.filter(x=>x.r===r).length>=LIMITS[r])break;if(!pick.includes(p))pick.push(p);}}
    if(pick.reduce((a,p)=>a+(p.qa||0),0)<=budget*.9)break;}
  return pick;}
function vLega(){
  const t=ui.editLeague?team():null;const L=t?t.league:{name:'',platform:'fantacalcio',mode:'classic',budget:500,participants:10,size:25,por:3,mod:{on:true,rules:[{min:6,bonus:1},{min:6.5,bonus:3},{min:7,bonus:6}]}};
  const rules=[...L.mod.rules].sort((a,b)=>a.min-b.min).slice(0,3);while(rules.length<3)rules.push({min:'',bonus:''});
  /* La prima volta si chiede solo l'indispensabile: nome, modalità e crediti. Il resto ha già i valori più comuni e sta in un riquadro da aprire. */
  const more=`<label class="f" for="lName" ${t?'':'style="margin-top:0"'}>Nome della lega</label><input id="lName" type="text" maxlength="40" value="${esc(L.name)}">
  <label class="f" for="lPlat">Dove gioca la lega</label><select id="lPlat">${[['fantacalcio','Fantacalcio.it / Leghe Fantacalcio'],['altra','Un’altra app'],['carta','Carta e penna o foglio di calcolo']].map(([k,l])=>`<option value="${k}" ${L.platform===k?'selected':''}>${l}</option>`).join('')}</select>
  <div class="two"><div><label class="f" for="lPart">Partecipanti</label><input id="lPart" type="number" min="2" max="40" value="${L.participants}"></div>
  <div><label class="f" for="lSize">Calciatori in rosa</label><input id="lSize" type="number" min="11" max="40" value="${L.size}"></div></div>
  <label class="f" for="lPor">Portieri (solo Mantra)</label><input id="lPor" type="number" min="1" max="5" value="${L.por}">
  <p class="small muted">In Classic la rosa resta 3 portieri, 8 difensori, 8 centrocampisti e 6 attaccanti.</p>
  <fieldset><legend class="f">Modificatore di difesa</legend>${seg('lMod',[['1','Attivo'],['0','Non previsto']],L.mod.on?'1':'0')}</fieldset>
  <p class="f">Fasce del modificatore (media minima e bonus)</p><div class="rules">${rules.map((r,i)=>`<input type="text" inputmode="decimal" id="rmin${i}" value="${String(r.min).replace('.',',')}" aria-label="Media minima fascia ${i+1}"><input type="text" inputmode="decimal" id="rbon${i}" value="${String(r.bonus).replace('.',',')}" aria-label="Bonus fascia ${i+1}">`).join('')}</div>`;
  return `${back(t?'squadra':'aggiungi',t?'Dettaglio squadra':'Indietro')}<h1>${t?'Impostazioni lega':'La tua lega'}</h1>${t||teams().length?'':steps(2)}
  <div class="panel">
  <label class="f" for="tName" style="margin-top:0">Nome della tua squadra</label><input id="tName" type="text" maxlength="30" value="${esc(t?t.name:'')}">
  <fieldset><legend class="f">Modalità di gioco</legend>${seg('lMode',[['classic','Classic'],['mantra','Mantra']],L.mode)}</fieldset>
  <p class="small muted">Classic: ruoli P, D, C, A e rosa 3‑8‑8‑6. Mantra: ruoli Por, Dc, Dd, Ds, B, E, M, C, T, W, A, Pc e moduli con posizioni vincolate.</p>
  <label class="f" for="lBudget">Crediti per squadra</label><input id="lBudget" type="number" min="1" max="5000" value="${L.budget}">
  ${t?more:`<details class="more"><summary>Altre regole della lega</summary>${more}</details><p class="small muted">Se non le apri valgono le regole più comuni: 10 partecipanti, rosa da 25, modificatore di difesa attivo. Le cambi quando vuoi da «Le mie squadre».</p>`}
  <p class="err" id="lErr" aria-live="polite"></p>
  <button class="btn block" data-act="save-league">${t?'Salva impostazioni':'Salva e continua'}</button></div>`;}
function vCollega(){
  const has=LP().length>0;const t=team(),first=!!(t&&!t.roster.length&&teams().length===1);
  return `${back(t&&t.roster.length?'squadra':'squadre','Indietro')}<h1>Importa la rosa</h1>${first?steps(3)+'<p class="muted">Ultimo passo: di’ a TACTIQ chi hai in squadra. Scegli il modo più comodo, gli altri restano a disposizione.</p>':''}
  ${canUpload()||!has?`<h2>Listone Serie A</h2><div class="panel">${listoneStatus()}${listoneUpload()}</div>`:''}
  <div class="panel ${has?'accent':''}"><h3>Incolla l’elenco</h3><p class="small muted">Il modo più veloce dal telefono: copia la rosa dall’app della tua lega e incollala qui. Un calciatore per riga; squadra e prezzo sono facoltativi. Esempio: <em>Nome; Squadra; 25</em></p>
  <label class="f" for="paste">Elenco della rosa</label><textarea id="paste" ${has?'':'disabled'}></textarea>
  <button class="btn block" data-act="import-paste" ${has?'':'disabled'} style="margin-top:10px">Importa elenco</button></div>
  <div class="panel"><h3>Carica un file</h3><p class="small muted">Excel o CSV con una colonna Nome (o Calciatore) e, se vuoi, Squadra e Prezzo.</p>
  ${has?`<label class="file"><strong>Scegli il file della rosa</strong><input type="file" accept=".xlsx,.xls,.csv,.txt" data-file="rosa"></label>`:'<p class="err">Serve prima il listone.</p>'}</div>
  <div class="panel"><h3>Uno alla volta</h3><p class="small muted">Cerca i calciatori nel listone e aggiungili con il prezzo pagato. Puoi anche inserire un calciatore che manca dal listone.</p>
  <div class="row"><a class="btn alt" href="#mercato">Cerca nel listone</a><button class="btn alt" data-act="custom-player">Calciatore non in listone</button></div></div>
  <button class="btn ${first?'alt ':''}block" data-act="skip-import" style="margin-top:6px">${t&&t.roster.length?'Ho finito':'Salta per ora'}</button>
  <p class="small muted">Perché non c’è il collegamento diretto a Fantacalcio.it: non offre un accesso autorizzato alle app esterne, e TACTIQ non chiede e non conserva la tua password di altri siti.</p>`;}
function vImportato(){
  const r=ui.importReport||{added:[],notFound:[],skipped:[]};const t=team();const c=counts();
  return `<h1>Importazione completata</h1>
  <div class="panel accent"><div class="score"><b>${r.added.length}</b><span class="muted">calciatori aggiunti${r.created?' (squadra creata)':''}</span></div>
  <p>Ora la rosa di <strong>${esc(t?t.name:'')}</strong> ha ${t?t.roster.length:0} calciatori su ${rosaMax()} e ${credits()} crediti disponibili.</p>
  ${ORDER.map(k=>`<div class="rbar">${rb(k)}<div class="track"><div class="fill ${k}" style="width:${mode()==='classic'?Math.min(100,c[k]/LIMITS[k]*100):Math.min(100,c[k]/rosaMax()*100)}%"></div></div><span class="n">${c[k]}${mode()==='classic'?'/'+LIMITS[k]:''}</span></div>`).join('')}</div>
  ${r.notFound.length?`<div class="panel"><h3>Non trovati nel listone (${r.notFound.length})</h3><p class="small muted">Controlla come sono scritti o aggiungili a mano.</p><p>${r.notFound.map(esc).join(', ')}</p></div>`:''}
  ${r.skipped.length?`<div class="panel"><h3>Non aggiunti (${r.skipped.length})</h3>${r.skipped.map(([n,why])=>`<p>${esc(n)}: <span class="muted">${esc(why)}</span></p>`).join('')}</div>`:''}
  <div class="row"><button class="btn" data-act="go-dash">Vai alla Dashboard</button><a class="btn alt" href="#mercato">Completa con il mercato</a></div>`;}
function vSquadre(){
  const T=teams();const a=team();
  return `${back('altro','Altro')}<h1>Le mie squadre</h1>
  ${T.map(t=>`<div class="panel ${a&&a.id===t.id?'accent':''}"><h3>${esc(t.name)}</h3><p class="muted">${esc(t.league.name||'Lega senza nome')}, ${t.league.mode==='classic'?'Classic':'Mantra'}, ${t.roster.length}/${t.league.size||25} calciatori</p>
  <div class="row">${a&&a.id===t.id?'<span class="badge ok" style="flex:none;align-self:center">Squadra attiva</span>':`<button class="btn alt sm" data-act="set-team" data-id="${t.id}">Rendi attiva</button>`}<button class="btn alt sm" data-act="open-team" data-id="${t.id}">Dettaglio squadra</button></div></div>`).join('')}
  <button class="btn block" data-act="new-team">Aggiungi squadra</button>`;}
function vSquadra(){
  const t=team();if(!t)return vSquadre();const L=t.league;const c=counts();const val=roster().reduce((s,p)=>s+(p.qa||0),0);
  return `${back('squadre','Le mie squadre')}<h1>${esc(t.name)}</h1><p class="muted">${esc(L.name||'Lega senza nome')}</p>
  <div class="kpis"><div class="kpi"><b>${t.roster.length}</b><span>in rosa su ${rosaMax()}</span></div><div class="kpi"><b>${credits()}</b><span>crediti liberi</span></div><div class="kpi"><b>${val||'–'}</b><span>valore listone</span></div></div>
  <div class="panel"><table class="tbl"><tbody>
  <tr><td>Modalità</td><td>${L.mode==='classic'?'Classic':'Mantra'}</td></tr><tr><td>Piattaforma</td><td>${L.platform==='fantacalcio'?'Fantacalcio.it':L.platform==='altra'?'Altra app':'Carta e penna'}</td></tr>
  <tr><td>Crediti iniziali</td><td>${L.budget}</td></tr><tr><td>Partecipanti</td><td>${L.participants}</td></tr><tr><td>Calciatori in rosa</td><td>${L.size||25}</td></tr>
  <tr><td>Modificatore di difesa</td><td>${L.mod.on?'Attivo':'Non previsto'}</td></tr><tr><td>Formazioni salvate</td><td>${(t.lineups||[]).length}</td></tr></tbody></table></div>
  <div class="panel">${ORDER.map(k=>`<div class="rbar">${rb(k)}<div class="track"><div class="fill ${k}" style="width:${L.mode==='classic'?Math.min(100,c[k]/LIMITS[k]*100):Math.min(100,c[k]/rosaMax()*100)}%"></div></div><span class="n">${c[k]}${L.mode==='classic'?'/'+LIMITS[k]:''}</span></div>`).join('')}</div>
  <div class="row"><button class="btn alt" data-act="edit-league">Modifica impostazioni lega</button><a class="btn alt" href="#collega">Importa o aggiorna rosa</a></div>
  <div class="row"><button class="btn danger" data-act="del-team" data-id="${t.id}">${ui.arm==='delteam'?'Tocca ancora per eliminare la squadra':'Elimina squadra'}</button></div>`;}

/* ===================== Dashboard ===================== */
/* ===================== Promemoria prima della giornata (solo app Android) =====================
   Il telefono avvisa da solo, anche ad app chiusa: l'avviso viene programmato sul dispositivo ogni volta che cambiano
   il calendario, la squadra o la formazione. La scelta vale per questo telefono, quindi sta nella memoria locale. */
const REM_KEY='tactiq-rem',REM_OPTS=[[0,'Spento'],[2,'2 ore prima'],[4,'4 ore prima'],[24,'Il giorno prima']];
/* Senza un permesso speciale Android può consegnare un avviso fino a un'ora dopo l'orario chiesto: per questo non c'è una scelta
   più vicina alla partita, e il testo dice a che ora si comincia invece di quanto manca. */
function remHours(){try{const v=+localStorage.getItem(REM_KEY);return v===2||v===4||v===24?v:0;}catch(e){return 0;}}
const remAsked=()=>{try{return !!localStorage.getItem('tactiq-rem-ask');}catch(e){return true;}};
/* Chiamata diretta al componente nativo: l'app non usa un impacchettatore, quindi passa dal ponte di Capacitor. */
function LN(m,o){const c=window.Capacitor;if(!isNativeApp()||!c.nativePromise)return Promise.reject(new Error('non disponibile'));return c.nativePromise('LocalNotifications',m,o||{});}
/* Gli avvisi da programmare: uno per ciascuna delle prossime tre giornate, tante ore prima della prima partita del turno. */
function remPlan(now){now=now||Date.now();const hrs=remHours(),t=team();if(!hrs||!t)return [];const out=[];
  const R=rounds().map(g=>({g,f:firstMatch(g)})).filter(x=>x.f&&!isNaN(kick(x.f))&&x.g.n>=1&&x.g.n<=99).sort((a,b)=>kick(a.f)-kick(b.f));
  /* Chi ha già confermato la formazione di una giornata non viene disturbato: l'avviso di quella giornata si toglie. */
  for(const {g,f} of R){const at=kick(f)-hrs*3600e3;if(at<=now+60000)continue;if((t.lineups||[]).some(x=>x.g===g.n))continue;
    const ora=f.tbc?'':new Date(kick(f)).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}),msg='Formazione ancora da confermare.';
    out.push({id:4100+g.n,title:`Giornata ${g.n} ${hrs===24?'domani':'oggi'}${ora?' alle '+ora:''}`,
      body:`${msg} Apre ${f.h}‑${f.a}.`,largeBody:`${msg} La giornata si apre con ${f.h}‑${f.a}, ${fmtDate(f)}. Squadra: ${t.name}.`,
      schedule:{at:new Date(at).toISOString(),allowWhileIdle:true},channelId:'giornata',extra:{g:g.n}});
    if(out.length>=3)break;}
  return out;}
let remBusy=false,remT=null;
/* Allinea gli avvisi sul telefono a quelli voluti. Non fa nulla se non è cambiato niente dall'ultima volta. */
async function remSync(force){if(!isNativeApp()||remBusy)return;const plan=remPlan(),sig=JSON.stringify(plan.map(n=>[n.id,n.schedule.at,n.title,n.body]));
  let old=null;try{old=localStorage.getItem('tactiq-rem-sig');}catch(e){}
  if(!force&&(sig===old||(old==null&&!plan.length)))return;remBusy=true;
  try{const P=await LN('getPending'),mine=((P&&P.notifications)||[]).filter(n=>n&&n.id>=4100&&n.id<4200).map(n=>({id:n.id}));
    if(mine.length)await LN('cancel',{notifications:mine});
    if(plan.length){const pm=await LN('checkPermissions');
      if(!pm||pm.display!=='granted'){ui.remDenied=true;remBusy=false;return;}
      ui.remDenied=false;await LN('createChannel',{id:'giornata',name:'Promemoria giornata',description:'Avviso prima dell’inizio di ogni giornata',importance:4,visibility:1});
      await LN('schedule',{notifications:plan});}
    try{localStorage.setItem('tactiq-rem-sig',sig);}catch(e){}
  }catch(e){}remBusy=false;}
function remSoon(){if(!isNativeApp())return;clearTimeout(remT);remT=setTimeout(()=>{remSync();},1500);}
/* Quanto manca a una data, in parole: «tra 2 giorni», «tra 1 giorno e 5 ore», «tra 3 ore», «tra 20 minuti». */
function untilTxt(ms){const d=ms-Date.now();if(!(d>0))return '';const m=Math.floor(d/60000),h=Math.floor(m/60),g=Math.floor(h/24);
  if(g>=2)return `tra ${g} giorni`;if(g===1)return h%24?`tra 1 giorno e ${h%24} ${h%24===1?'ora':'ore'}`:'tra 1 giorno';
  if(h>=1)return `tra ${h} ${h===1?'ora':'ore'}`;return `tra ${Math.max(1,m)} ${m<=1?'minuto':'minuti'}`;}
function vDashboard(){
  const t=team(),g=currentRound()||selectedRound(),c=counts(),R=roster();
  let h=`<h1>${esc(t.name)}</h1><p class="muted">Ciao ${esc(D.profile.nick)}. ${esc(t.league.name||'')}${t.league.name?', ':''}modalità ${t.league.mode==='classic'?'Classic':'Mantra'}.</p>`;
  if(t.demo)h+=`<div class="note">Questa è una <strong>squadra d’esempio</strong>, creata per farti provare TACTIQ. Quando vuoi, aggiungi la tua e cancella questa da «Le mie squadre». <a href="#aggiungi">Aggiungi la mia squadra</a></div>`;
  h+=newsHtml();
  adminTodo().forEach(x=>{h+=`<div class="note"><strong>${x.t}.</strong> ${x.d} <a href="#${x.href}">${x.go}</a></div>`;});
  if(ui.weakPw)h+=`<div class="note">La tua password ha meno di ${PASS_MIN} caratteri. Continua a funzionare e nessuno ti blocca, ma è più sicuro sceglierne una più lunga.<div class="row" style="margin-top:8px"><a class="btn" href="#account">Cambiala ora</a><button class="btn alt" data-act="weak-later">Più tardi</button></div></div>`;
  if(!LP().length)h+=listoneNeeded();
  const avail=R.filter(p=>canField(p)).length,canL=avail>=11&&LP().length,L=canL?currentLineup():null,saved=g&&(t.lineups||[]).find(x=>x.g===g.n),cc=confCount();
  const out=R.filter(p=>p.gone||(!E(p).bye&&(p.status==='infortunato'||p.status==='squalificato'||p.status==='dubbio')));const bye=g?R.filter(p=>!p.gone&&E(p).bye):[];
  const st=g?roundState(g):null,first=g?firstMatch(g):null;
  /* Le tre risposte che servono aprendo l'app: quando si gioca, se la formazione è pronta, chi va controllato. */
  if(g){const k=first?kick(first):NaN,when=st==='live'?'In corso':st==='next'?(untilTxt(k)||'Tra poco'):'Già giocata';
    const nd=out.length+bye.length;
    h+=`<div class="d3"><a href="#calendario" class="${st==='live'?'warn':''}"><span class="l">Giornata ${g.n}</span><b>${when}</b><span class="s">${first?esc(fmtDate(first)):''}</span></a>
    <a href="#${canL?(cc.done?'formazione':'chigioca'):'rosa'}" class="${saved?'ok':canL?'warn':''}"><span class="l">Formazione</span><b>${!canL?'Mancano calciatori':saved?'Confermata':'Da confermare'}</b><span class="s">${!canL?`Ne hai ${avail} disponibili su 11`:saved?`${fh(L.total)} punti attesi`:cc.done?'Hai già segnato chi gioca':'Prima segna chi gioca'}</span></a>
    <a href="#chigioca" class="${nd?'warn':'ok'}"><span class="l">Controlla</span><b>${nd?`${nd} ${nd===1?'calciatore':'calciatori'}`:'Nessuno'}</b><span class="s">${nd?'Infortunati, squalificati, in dubbio o senza partita':'Tutta la rosa è disponibile'}</span></a></div>`;}
  else if(CAL_STATE==='none')h+=`<div class="note">Calendario non disponibile in questa visualizzazione.</div>`;
  if(g&&isNativeApp()&&!remHours()&&!remAsked())h+=`<div class="note">Vuoi un avviso sul telefono prima di ogni giornata, per non dimenticare la formazione?<div class="row" style="margin-top:8px"><button class="btn" data-act="rem" data-v="4">Sì, 4 ore prima</button><button class="btn alt" data-act="rem-no">No, grazie</button></div></div>`;
  else if(rcAskNow()&&!t.demo)h+=`<div class="note">Se dimentichi la password, oggi può rimetterti dentro solo l’amministratore. Crea un <strong>codice di recupero</strong>: un minuto adesso, e la prossima volta fai da solo.<div class="row" style="margin-top:8px"><a class="btn" href="#account">Crea il codice</a><button class="btn alt" data-act="rc-later">Più tardi</button></div></div>`;
  h+=dataNotes();
  if(canL){
    h+=`<h2>Formazione consigliata</h2><div class="panel accent"><div class="score"><b>${fh(L.total)}</b><span class="muted">punti attesi con il ${L.key}</span></div><p>${verdict(L.total,11-L.missing)}</p>
    <ul class="todo" aria-label="Cosa fare prima della giornata"><li class="${cc.done?'ok':''}">${cc.done?`Chi gioca: segnati ${cc.done} calciatori su ${cc.n}`:'Segna chi gioca: per ora il consiglio usa solo le statistiche'}</li><li class="${saved?'ok':''}">${saved?`Formazione confermata per la giornata ${saved.g}`:'Conferma la formazione quando sei pronto'}</li></ul>
    <div class="row">${cc.done?'<a class="btn" href="#formazione">Apri formazione</a><a class="btn alt" href="#chigioca">Chi gioca</a>':'<a class="btn" href="#chigioca">Chi gioca</a><a class="btn alt" href="#formazione">Apri formazione</a>'}</div></div>`;}
  else h+=`<div class="panel"><p>Servono almeno 11 calciatori disponibili per il consiglio di formazione: ne hai ${avail}.</p><div class="row"><a class="btn" href="#mercato">Vai al mercato</a><a class="btn alt" href="#collega">Importa la rosa</a></div></div>`;
  if(out.length||bye.length){h+=`<h2>Da tenere d’occhio</h2>`+out.map(p=>prow(p,{sub:p.gone?'Non è più nel listone di Serie A: puoi svincolarlo dalla Rosa':`<span class="st ${p.status}"></span>${STATUS[p.status]}${p.note?`: ${esc(p.note)}`:''}${p.conf?`<br>Tu hai segnato: ${CONF[p.conf].s}`:''}`})).join('')+bye.map(p=>prow(p,{sub:E(p).off?byeText(E(p)):'Nessuna partita in questa giornata'})).join('');}
  /* Com'è andata: il confronto tra la stima e il punteggio reale dell'ultima giornata finita con una formazione salvata. */
  {const fin=rounds().filter(x=>['done','played'].includes(roundState(x))).reduce((m,x)=>Math.max(m,x.n),0);const ld=fin?(t.lineups||[]).find(l=>l.g===fin):null;
    if(ld&&ld.actual==null)h+=`<h2>Com’è andata la giornata ${ld.g}?</h2><div class="panel"><p>TACTIQ si aspettava <strong>${fh(ld.predicted)}</strong> punti dalla formazione che avevi confermato. ${(X=>X?`Dai voti caricati risulta <strong>${fh(X.tot)}</strong>.</p><div class="row"><button class="btn" data-act="actual-auto" data-g="${ld.g}">Usa ${fh(X.tot)}</button></div>${realPanel(ld)}<p class="small muted">Se il sito della tua lega dice un numero diverso, scrivi quello:`:'Scrivi il punteggio reale della tua squadra: così vedi quanto ci ha preso.')(lineupReal(ld))}</p><label class="f" for="realPts">Punteggio reale</label><input id="realPts" type="number" step="0.5" min="0" inputmode="decimal" data-actual="${ld.g}" placeholder="Per esempio 72,5"></div>`;
    else if(ld){const df=ld.actual-ld.predicted;h+=`<h2>Com’è andata la giornata ${ld.g}</h2><div class="panel"><p>Stima <strong>${fh(ld.predicted)}</strong>, reale <strong>${fh(ld.actual)}</strong>: ${Math.abs(df)<.25?'centrata in pieno':`${fh(Math.abs(df))} ${Math.abs(df)===1?'punto':'punti'} ${df>0?'in più':'in meno'} del previsto`}.</p>${realPanel(ld)}<div class="row"><a class="btn alt" href="#stat-squadra">Tutte le giornate</a></div></div>`;}}
  if(g){const playing=R.filter(p=>{const m=matchFor(p.t,g);return m&&!isOff(m.m)&&!isLate(m.m,g);}).length;
    h+=`<h2>Giornata ${g.n}</h2><div class="panel"><p><strong>${st==='live'?'In corso':st==='next'?'Prossima giornata':'Ultima giornata disponibile'}</strong>. Si parte ${esc(fmtDate(first))} con ${esc(first.h)}‑${esc(first.a)}.</p>
    <p class="muted">${playing} dei tuoi ${R.length} calciatori hanno una partita in questa giornata.</p><div class="row"><a class="btn alt" href="#calendario">Calendario</a><a class="btn alt" href="#analisi">Analisi della giornata</a></div></div>`;}
  if(gpool().length>=40){const gd=GS().day,done=gd&&gd.d===gday()&&gd.over,k=gStreak();
    h+=`<div class="menu panel"><a href="#g-giorno"><span><span class="t">Calciatore del giorno${done?' <span class="mtag">fatto</span>':''}</span><br><span class="d">${done?`Torna domani per il prossimo${k?`. Serie: ${k} ${k===1?'giorno':'giorni'} di fila`:''}`:`Sei indizi per indovinarlo: è lo stesso per tutti${k?`. Serie da difendere: ${k}`:''}`}</span></span><span class="chev">›</span></a></div>`;}
  h+=`<h2>La tua rosa</h2><div class="panel">${ORDER.map(k=>`<div class="rbar">${rb(k)}<div class="track"><div class="fill ${k}" style="width:${t.league.mode==='classic'?Math.min(100,c[k]/LIMITS[k]*100):Math.min(100,c[k]/rosaMax()*100)}%"></div></div><span class="n">${c[k]}${t.league.mode==='classic'?'/'+LIMITS[k]:''}</span></div>`).join('')}
  <p class="muted small">${R.length} di ${rosaMax()} calciatori, ${credits()} crediti disponibili.</p></div>`;
  return h;}

/* ===================== Centro Tattico ===================== */
function vTattica(){
  const t=team(),g=selectedRound();const L=roster().length>=11&&LP().length?currentLineup():null;
  return `<h1>Centro Tattico${hq('Come TACTIQ calcola voti e punti attesi')}</h1><p class="muted">${g?`Giornata ${g.n}, ${t.league.mode==='classic'?'Classic':'Mantra'}.`:''} Stime calcolate su statistiche del listone, calendario e disponibilità che indichi tu.</p>
  ${LP().length?'':listoneNeeded()}
  ${dataNotes()}
  <div class="menu panel">
  <a href="#chigioca"><span><span class="t">Chi gioca</span><br><span class="d">${(c=>`Conferma in un minuto titolari, ballottaggi e assenti: ${c.done} di ${c.n} segnati`)(confCount())}</span></span><span class="chev">›</span></a>
  <a href="#formazione"><span><span class="t">Formazione consigliata</span><br><span class="d">${L?`${L.key}, ${fh(L.total)} punti attesi`:'Servono almeno 11 calciatori'}</span></span><span class="chev">›</span></a>
  <a href="#analisi"><span><span class="t">Analisi della giornata</span><br><span class="d">I migliori 11 di tutto il listone per la giornata, con i motivi</span></span><span class="chev">›</span></a>
  <a href="#confronto"><span><span class="t">Confronto calciatori</span><br><span class="d">Due calciatori a confronto su numeri e prossima partita</span></span><span class="chev">›</span></a>
  ${t.league.mod.on?`<a href="#modificatore"><span><span class="t">Modificatore di difesa</span><br><span class="d">Proiezione sulla tua formazione e calcolo con i voti veri</span></span><span class="chev">›</span></a>`:''}</div>`;}
/* Avvisi quando i dati condivisi sono rimasti indietro: senza, i consigli sembrano aggiornati ma non lo sono. */
function dataNotes(){
  if(!LP().length)return '';const R=rounds(),out=[],adm=MODE==='db'&&IS_OWNER;
  const c=currentRound(),last=R.length?R[R.length-1]:null;
  const mx=LP().reduce((m,p)=>Math.max(m,p.st&&p.st.pv||0),0);
  if(!mx&&LP().some(p=>p.qa>0))out.push(`Nessun calciatore ha ancora presenze: per ora voti e titolarità sono stimati dalle quotazioni. Diventano più precisi dopo le prime giornate${adm?', quando carichi il file delle statistiche':''}.`);
  if(c&&mx>c.n+1)out.push(`Le statistiche caricate sono ancora quelle della stagione scorsa (fino a ${mx} presenze, ma siamo alla giornata ${c.n}): voti e titolarità vanno presi con cautela finché ${adm?'non carichi le statistiche nuove':'l’amministratore non carica quelle nuove'}.`);
  if(last&&!c)out.push(`Il calendario arriva solo alla giornata ${last.n}, già giocata: per le prossime TACTIQ non conosce date e avversari. ${adm?'Vanno aggiunte le nuove giornate.':'Deve aggiornarlo l’amministratore.'}`);
  const played=c?c.n-1:(last?last.n:0);
  if(mx&&played>mx){const prev=R.find(g=>g.n===played),ks=prev?prev.matches.map(kick).filter(x=>!isNaN(x)):[];
    /* Subito dopo una giornata è normale che manchi l'ultimo aggiornamento: l'avviso parte dopo due giorni e mezzo. */
    const fresh=played-mx===1&&ks.length&&Date.now()-Math.max(...ks)<60*3600e3;
    if(!fresh)out.push(`Le statistiche sono ferme alla giornata ${mx}, ma se ne sono giocate ${played}: i consigli usano numeri vecchi. ${adm?'<a href="#listone">Carica il file aggiornato delle statistiche</a>.':'Deve aggiornarle l’amministratore.'}`);}
  return out.map(x=>`<div class="note">${x}</div>`).join('');}
function confCount(){const R=roster();return {done:R.filter(p=>p.conf).length,n:R.length};}
function vChiGioca(){
  const g=selectedRound(),R=roster().slice().sort((a,b)=>(b.qa||0)-(a.qa||0));
  let h=`${back('tattica','Centro Tattico')}<h1>Chi gioca${hq('Chi gioca: conferma titolari e ballottaggi')}</h1>`;
  if(!R.length)return h+`<div class="panel"><p>La rosa è vuota: importala o acquista i calciatori dal mercato.</p></div>`;
  if(!g)return h+`<div class="note">Calendario non disponibile: non so a quale giornata riferire le tue scelte.</div>`;
  const done=R.filter(p=>p.conf).length;
  h+=`<p class="muted">Giornata ${g.n}. Guarda le probabili formazioni e segna cosa ti aspetti da ogni tuo calciatore: TACTIQ userà le tue scelte al posto della sua stima. Valgono solo per questa giornata.</p>
  <div class="panel"><p><strong>${done} di ${R.length} segnati.</strong> Chi non segni resta sulla stima automatica. Tocca di nuovo una scelta per toglierla.</p>
  <div class="row"><a class="btn" href="#formazione">Vedi la formazione</a><button class="btn alt" data-act="conf-clear" ${done?'':'disabled'}>Azzera le scelte</button></div></div>`;
  for(const r of ORDER){const grp=R.filter(p=>p.r===r);if(!grp.length)continue;
    h+=`<div class="group-h">${rb(r)} ${ROLE[r].pl}</div>`+grp.map(p=>{const e=E(p),mt=e.match;
      const info=e.bye?byeText(e):mt?`${mt.home?'In casa con':'Fuori con'} ${esc(mt.opp)}`:esc(p.t);
      const auto=p.status==='infortunato'||p.status==='squalificato'?`<span class="st ${p.status}"></span>${STATUS[p.status]}${p.note?`: ${esc(p.note)}`:''}`:e.nodata?'senza statistiche':`stima TACTIQ ${pct(e.est)}${e.prior?' (dalla quotazione)':''}${p.status==='dubbio'?', in dubbio':''}`;
      return `<div class="cg"><div class="cg-h">${fig(p,34)}<span><span class="name">${esc(p.n)}</span><br><span class="sub2">${info} · ${auto}</span></span></div>
      <div class="cg-b" role="group" aria-label="${esc(p.n)}">${Object.entries(CONF).map(([k,c])=>`<button class="chip" data-act="conf" data-id="${esc(p.id)}" data-v="${k}" aria-pressed="${p.conf===k}">${c.l}</button>`).join('')}</div></div>`;}).join('');}
  return h;}
function roundSelect(id){const R=rounds();if(!R.length)return '';const g=selectedRound();
  return `<label class="f" for="${id}">Giornata</label><select id="${id}">${R.map(r=>`<option value="${r.n}" ${g&&g.n===r.n?'selected':''}>Giornata ${r.n}${r===currentRound()?' (prossima)':''}</option>`).join('')}</select>`;}
function vFormazione(){
  const t=team();const avail=roster().filter(p=>canField(p)).length;
  let h=`${back('tattica','Centro Tattico')}<h1>Formazione consigliata${hq('La formazione consigliata')}</h1>`;
  if(!LP().length)return h+listoneNeeded();
  if(avail<11)return h+`<div class="panel"><p>Servono almeno 11 calciatori disponibili: ne hai ${avail}.</p><div class="row"><a class="btn" href="#mercato">Vai al mercato</a></div></div>`;
  const L=currentLineup(),tc=t.tactic||{module:'auto',overrides:{}},auto=tc.module==='auto',g=selectedRound();
  const saved=g&&(t.lineups||[]).find(x=>x.g===g.n);
  h+=`<div class="two"><div><label class="f" for="modSel">Modulo</label><select id="modSel"><option value="auto" ${auto?'selected':''}>Migliore (${L.key})</option>${modules().map(k=>`<option value="${k}" ${!auto&&tc.module===k?'selected':''}>${k}</option>`).join('')}</select></div><div>${roundSelect('gSel')}</div></div>`;
  h+=dataNotes()+(c=>`<a class="btn alt block" href="#chigioca" style="margin-top:10px">Chi gioca: ${c.done} di ${c.n} segnati</a>`)(confCount());
  h+=`<div class="pitch"><div class="half"></div><div class="box"></div>`;
  let idx=0;const rows=L.def.rows.map(n=>{const r=[];for(let k=0;k<n;k++)r.push(idx++);return r;}).reverse();
  for(const r of rows){h+=`<div class="prow">`+r.map(i=>{const p=L.assign[i];const locked=p&&tc.overrides&&tc.overrides[i]===p.id;
    if(!p)return `<button class="slot" data-act="slot" data-i="${i}" aria-label="Posto vuoto">${fig(null,36)}<span class="nm">Vuoto</span><span class="rl">${L.def.slots[i].join('/')}</span></button>`;
    return `<button class="slot${locked?' locked':''}" data-act="slot" data-i="${i}" aria-label="${esc(p.n)}, voto atteso ${fh(E(p).vote)}. Tocca per cambiare">${fig(p,38)}<span class="nm">${esc(surname(p.n))}</span><span class="pt">${fh(E(p).vote)}</span></button>`;}).join('')+`</div>`;}
  h+=`</div><div class="score"><b>${fh(L.total)}</b><span class="muted">punti attesi</span></div><p>${verdict(L.total,11-L.missing)}</p>`;
  if(L.missing)h+=`<p class="err">Mancano ${L.missing} ${L.missing===1?'posto':'posti'}: servono calciatori con i ruoli richiesti, oppure scegli un altro modulo.</p>`;
  h+=`<p class="small muted">Sotto ogni calciatore c’è il suo voto atteso se gioca. Il totale tiene conto anche di chi rischia di non giocare e di chi entrerebbe dalla panchina. Tocca un calciatore sul campo per sceglierne un altro.${mode()==='mantra'?' Moduli Mantra con posizioni semplificate: verifica le regole della tua lega.':''}</p>`;
  if(tc.overrides&&Object.keys(tc.overrides).length)h+=`<button class="btn alt block" data-act="reset-ov" style="margin-top:8px">Torna alla scelta automatica</button>`;
  h+=`<button class="btn block" data-act="confirm-lineup" style="margin-top:10px">${saved?'Aggiorna formazione salvata':'Conferma formazione'}</button>${L.missing?'':'<button class="btn alt block" data-act="share-lineup" style="margin-top:8px">Condividi la formazione</button>'}`;
  if(saved)h+=`<p class="small muted" style="text-align:center">Salvata il ${new Date(saved.at).toLocaleString('it-IT',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}, modulo ${esc(saved.module)}.</p>`;
  const sugg=[];L.assign.forEach((p,i)=>{if(!p)return;const e=E(p);if(e.play<.6){const alt=L.bench.find(b=>slotEligible(b,L.def.slots[i])&&E(b).play>e.play);if(alt)sugg.push(`${esc(p.n)} ha una titolarità stimata del ${pct(e.play)}: se non gioca, l’alternativa migliore è ${esc(alt.n)} (${pct(E(alt).play)}).`);}});
  if(sugg.length)h+=`<h2>Cambi consigliati</h2><div class="panel">${sugg.map(s=>`<p>${s}</p>`).join('')}</div>`;
  if(L.bench.length)h+=`<h2>Panchina in ordine di priorità</h2>`+L.bench.slice(0,12).map(p=>prow(p)).join('');
  return h;}
function vAnalisi(){
  const g=selectedRound();
  let h=`${back('tattica','Centro Tattico')}<h1>Analisi della giornata${hq('Analisi della giornata')}</h1>`;
  if(!LP().length)return h+listoneNeeded();
  h+=`<p class="muted">Gli 11 calciatori di tutto il listone da cui TACTIQ si aspetta di più${g?` nella giornata ${g.n}`:''}, nel modulo che ne schiera i migliori.</p>`;
  if(!g)h+=`<div class="note">Calendario non disponibile: le stime non tengono conto dell’avversario.</div>`;
  h+=`<div class="two"><div>${roundSelect('gSel2')}</div><div></div></div>`+dataNotes();
  const L=topXI();
  if(!L||L.missing)return h+`<div class="note">Non ci sono ancora abbastanza statistiche per scegliere i migliori 11 di questa giornata.</div>`;
  const mine=new Set(team().roster.map(e=>e.pid));
  h+=`<div class="pitch"><div class="half"></div><div class="box"></div>`;
  let idx=0;const rows=L.def.rows.map(n=>{const r=[];for(let k=0;k<n;k++)r.push(idx++);return r;}).reverse();
  for(const r of rows)h+=`<div class="prow">`+r.map(i=>{const p=L.assign[i];
    return `<button class="slot" data-act="open-player" data-id="${esc(p.id)}" aria-label="${esc(p.n)}, voto atteso ${fh(E(p).vote)}. Tocca per la scheda">${fig(p,38)}<span class="nm">${esc(surname(p.n))}</span><span class="pt">${fh(E(p).vote)}</span></button>`;}).join('')+`</div>`;
  h+=`</div><div class="score"><b>${fh(L.votes)}</b><span class="muted">punti attesi con il ${L.key}</span></div>
  <p class="small muted">Somma dei voti attesi degli 11. Sono scelti tra chi ha buone probabilità di giocare e non è infortunato o squalificato${mode()==='mantra'?', rispettando i ruoli Mantra di ogni posizione':''}.</p>
  <h2>Perché questi 11</h2>`+L.assign.map(p=>prow(p,{tags:false,right:`${fh(E(p).vote)}<small>voto atteso</small>`,sub:`${esc(p.t)}${mine.has(p.id)?' <span class="mtag">nella tua rosa</span>':''}<br>${whyGood(p)}`})).join('');
  return h;}
function vConfronto(){
  let h=`${back('tattica','Centro Tattico')}<h1>Confronto calciatori${hq('Confronto tra calciatori')}</h1>`;
  if(!LP().length)return h+listoneNeeded();
  const R=roster(),all=LP().filter(p=>!p.gone).slice().sort((a,b)=>a.n.localeCompare(b.n));
  const get=id=>R.find(p=>p.id===id)||(()=>{const b=lmap().get(id);return b?asPl(b):null;})();
  if(!get(ui.cmpA))ui.cmpA=(R[0]||all[0]).id;if(!get(ui.cmpB)||ui.cmpB===ui.cmpA)ui.cmpB=((R.length>1?R:all).find(p=>p.id!==ui.cmpA)||all[1]).id;
  const A=get(ui.cmpA),B=get(ui.cmpB),ea=E(A),eb=E(B);
  const opt=sel=>`<optgroup label="La tua rosa">${R.map(p=>`<option value="${esc(p.id)}" ${p.id===sel?'selected':''}>${esc(p.n)} (${p.r})</option>`).join('')}</optgroup><optgroup label="Listone">${all.map(p=>`<option value="${esc(p.id)}" ${p.id===sel?'selected':''}>${esc(p.n)} (${p.r}, ${esc(p.t)})</option>`).join('')}</optgroup>`;
  const line=(lab,a,b,fmt,low)=>{if(a==null||b==null||isNaN(a)||isNaN(b))return '';const mx=Math.max(Math.abs(a),Math.abs(b),.0001);const aw=low?a<b:a>b,bw=low?b<a:b>a;
    return `<div class="cmp"><div class="l"><span class="v">${fmt(a)}</span><span class="bar${aw?' win':''}" style="width:${Math.abs(a)/mx*100}%"></span></div><div class="lab">${lab}</div><div class="r"><span class="bar${bw?' win':''}" style="width:${Math.abs(b)/mx*100}%"></span><span class="v">${fmt(b)}</span></div></div>`;};
  const s=p=>p.st||{};const i=x=>x==null?'–':String(x);
  h+=`<div class="two"><div><label class="f" for="cmpA">Calciatore 1</label><select id="cmpA">${opt(ui.cmpA)}</select></div><div><label class="f" for="cmpB">Calciatore 2</label><select id="cmpB">${opt(ui.cmpB)}</select></div></div>
  <div class="panel" style="margin-top:16px"><div class="cmp"><div class="l">${fig(A,52)}</div><div class="lab"></div><div class="r">${fig(B,52)}</div></div>
  ${line('Voto atteso',ea.vote==null?null:h2(ea.vote),eb.vote==null?null:h2(eb.vote),fh)}${line('Titolarità',ea.play,eb.play,pct)}${line('Fantamedia',s(A).fm,s(B).fm,f2)}${line('Media voto',s(A).mv,s(B).mv,f2)}${line('Presenze',s(A).pv,s(B).pv,i)}${line('Gol',s(A).gf,s(B).gf,i)}${line('Assist',s(A).ass,s(B).ass,i)}${line('Ammonizioni',s(A).amm,s(B).amm,i,true)}${line('Quotazione',A.qa,B.qa,i)}
  <p class="small muted">${esc(A.n)}: ${ea.match?`${ea.match.home?'in casa con':'fuori con'} ${esc(ea.match.opp)}`:'partita non trovata'}. ${esc(B.n)}: ${eb.match?`${eb.match.home?'in casa con':'fuori con'} ${esc(eb.match.opp)}`:'partita non trovata'}.</p>
  ${ea.nodata||eb.nodata?'<p class="note">Per almeno uno dei due mancano le statistiche nel listone.</p>':(()=>{const aw=ea.sel>=eb.sel,W=aw?A:B,w=aw?ea:eb,l=aw?eb:ea;return `<p style="margin-top:10px"><strong>TACTIQ schiererebbe ${esc(W.n)}</strong>: voto atteso ${fh(w.vote)} con titolarità ${pct(w.play)}, contro ${fh(l.vote)} con titolarità ${pct(l.play)}.</p>`;})()}</div>`;
  return h;}
function vModificatore(){
  const t=team();let h=`${back('tattica','Centro Tattico')}<h1>Modificatore di difesa${hq('Il modificatore di difesa')}</h1>`;
  if(!t.league.mod.on)return h+`<div class="panel"><p>Il modificatore di difesa non è previsto nella tua lega. Se invece lo usate, attivalo nelle impostazioni della lega.</p><div class="row"><button class="btn alt" data-act="edit-league">Modifica impostazioni lega</button></div></div>`;
  const rules=[...t.league.mod.rules].sort((a,b)=>a.min-b.min);
  h+=`<div class="panel"><h3>Regole della tua lega</h3><p class="small muted">Media tra il voto del portiere e i 3 migliori voti dei difensori, con almeno 4 difensori schierati.</p><table class="tbl"><thead><tr><th>Media da</th><th>Bonus</th></tr></thead><tbody>${rules.map(r=>`<tr><td>${f2(r.min)}</td><td>+${String(r.bonus).replace('.',',')}</td></tr>`).join('')}</tbody></table></div>`;
  if(LP().length&&roster().length>=11){
    const L=currentLineup();const gk=L.assign.find(p=>p&&(mode()==='classic'?p.r==='P':eligible(p).includes('Por')));const ds=L.assign.filter(p=>p&&p!==gk&&isDef(p));
    const mv=p=>p&&p.st&&p.st.mv?p.st.mv:NaN;const r=modCalc(mv(gk),ds.map(mv),t.league.mod.rules);
    h+=`<h2>Proiezione sulla formazione consigliata</h2><div class="panel accent"><div class="modres">${r.msg?`<p>${esc(r.msg)}</p>`:`<div class="big">${r.bonus>0?'+':''}${String(r.bonus).replace('.',',')}</div><p>Media difesa attesa: <strong>${f2(r.avg)}</strong></p>`}</div>
    <p class="small muted">Calcolata con la media voto stagionale di ciascuno: è una proiezione, il risultato reale dipende dai voti in pagella.</p>
    <table class="tbl"><thead><tr><th>Calciatore</th><th>Media voto</th></tr></thead><tbody>${[gk].concat(ds).filter(Boolean).map(p=>`<tr><td>${esc(p.n)}</td><td>${f2(mv(p))}</td></tr>`).join('')}</tbody></table></div>`;}
  else h+=`<div class="note">Per la proiezione servono il listone e almeno 11 calciatori. Il calcolo con i voti veri qui sotto funziona comunque.</div>`;
  h+=`<h2>Calcola con i voti veri</h2><div class="panel"><p class="small muted">Dopo la giornata scrivi i voti in pagella: il bonus si aggiorna mentre scrivi.</p>
  <label class="f" for="gk">Voto del portiere</label><input id="gk" type="text" inputmode="decimal" value="${esc(ui.gk)}" placeholder="es. 6,5" style="text-align:center;font:700 20px var(--f-d)">
  <p class="f">Voti dei difensori</p><div class="votes">${ui.dv.map((v,i)=>`<input type="text" inputmode="decimal" data-dv="${i}" value="${esc(v)}" placeholder="D${i+1}" aria-label="Voto difensore ${i+1}">`).join('')}</div>
  <div class="modres" id="modRes" aria-live="polite"></div>
  <div class="row"><button class="btn alt" data-act="sim-fill">Usa le medie della formazione</button><button class="btn alt" data-act="sim-clear">Azzera</button></div></div>`;
  return h;}
function updateMod(){const el=$('#modRes');if(!el)return;const r=modCalc(num(ui.gk),ui.dv.map(num),team().league.mod.rules);
  el.innerHTML=r.msg?`<p class="muted">${esc(r.msg)}</p>`:`<div class="big">${r.bonus>0?'+':''}${String(r.bonus).replace('.',',')}</div><p>Media difesa: <strong>${r.avg.toLocaleString('it-IT',{maximumFractionDigits:3})}</strong></p>`;}

/* ===================== Rosa e mercato ===================== */
function vRosa(){
  const t=team(),c=counts(),n=roster().length;
  const chip=(k,l)=>`<button class="chip" data-act="filter" data-r="${k}" aria-pressed="${ui.filter===k}">${l}</button>`;
  return `<h1>Rosa completa${hq('Come inserire la tua rosa')}</h1><p class="muted">${n} di ${rosaMax()} calciatori, ${credits()} crediti disponibili.${t.league.mode==='classic'?' Rosa Classic: 3 portieri, 8 difensori, 8 centrocampisti, 6 attaccanti.':''}</p>
  ${LP().length?'':listoneNeeded()}
  <div class="row"><a class="btn" href="#mercato">Gestione mercato</a><a class="btn alt" href="#collega">Aggiorna rosa</a></div>
  <div class="chips">${chip('all','Tutti '+n)}${ORDER.map(r=>chip(r,`${rb(r)} ${c[r]}${t.league.mode==='classic'?'/'+LIMITS[r]:''}`)).join('')}</div>
  <label class="f" for="rq" style="margin-top:4px">Cerca nella rosa</label><input id="rq" type="search" value="${esc(ui.q)}" autocomplete="off"><div id="rlist"></div>`;}
function renderRList(){const el=$('#rlist');if(!el)return;const q=norm(ui.q);
  const list=roster().filter(p=>(ui.filter==='all'||p.r===ui.filter)&&(!q||norm(p.n).includes(q)||norm(p.t).includes(q)));
  if(!roster().length){el.innerHTML=`<div class="panel" style="margin-top:14px"><p>La rosa è vuota. Importala oppure acquista i calciatori dal mercato.</p></div>`;return;}
  if(!list.length){el.innerHTML=`<p class="muted" style="margin-top:14px">Nessun calciatore corrisponde alla ricerca.</p>`;return;}
  let h='';for(const r of ORDER){const g=list.filter(p=>p.r===r).sort((a,b)=>E(b).sel-E(a).sel);if(!g.length)continue;h+=`<div class="group-h">${rb(r)} ${ROLE[r].pl}</div>`+g.map(p=>prow(p)).join('');}el.innerHTML=h;}
function findAny(id){const r=roster().find(p=>p.id===id);if(r)return {p:r,owned:true};const b=lmap().get(id);return b?{p:asPl(b),owned:false}:null;}
function vCalciatore(){
  const f=findAny(ui.pid);if(!f)return `${back('rosa','Rosa')}<p>Calciatore non trovato.</p>`;const p=f.p,e=E(p),s=p.st||{};
  const bar=(l,v,max,txt,cls)=>`<div class="stat"><span>${l}</span><div class="track"><div class="fill ${cls||p.r}" style="width:${Math.min(100,(v||0)/max*100)}%"></div></div><b>${txt}</b></div>`;
  return `${back(f.owned?'rosa':'listone',f.owned?'Rosa completa':'Listone')}
  <div style="display:flex;gap:16px;align-items:center;margin-top:14px">${fig(p,96)}<div><h1 style="margin:0">${esc(p.n)}</h1><p class="muted">${ROLE[p.r].n}, ${esc(p.t)}</p><p>${mtags(p)}</p>${p.gone?'<p class="badge no">Non più nel listone di Serie A</p>':''}</div></div>
  <div class="kpis" style="margin-top:14px"><div class="kpi"><b>${p.qa!=null?p.qa:'–'}</b><span>quotazione</span></div><div class="kpi"><b>${f.owned?p.price:'–'}</b><span>prezzo pagato</span></div><div class="kpi"><b>${e.nodata?'–':fh(e.vote)}</b><span>voto atteso</span></div></div>
  <div class="panel"><p><span class="st ${p.status}"></span><strong>${STATUS[p.status]}</strong>${p.stSrc==='bollettino'?' secondo il bollettino TACTIQ':p.stSrc==='manuale'?' (impostato da te)':''}${p.note?`: ${esc(p.note)}`:''}</p>
  ${f.owned?`<fieldset><legend class="f">Disponibilità per la tua squadra</legend>${seg('pStatus',PSTATUS,p.pstatus,'set-status')}</fieldset><p class="small muted">Automatico usa il bollettino infortunati di TACTIQ. Scegli un altro valore solo se sai qualcosa di più recente.</p>`:''}</div>
  ${(()=>{const x=liveSc(p);return x?`<div class="panel accent"><p><strong>Aggiornamento automatico</strong>: ${x.g} gol e ${x.a} assist in campionato${x.r?`, di cui ${x.r} su rigore`:''}.${liveLine(p)?` ${liveLine(p)}.`:''}</p><p class="small muted">${esc(D.marcatori.source||'')} Aggiornato al ${esc(D.marcatori.updated||'')}.</p></div>`:'';})()}
  <h2>Prossima partita</h2><div class="panel">${e.match?`<p>${crest(p.t)} ${e.match.home?'In casa contro':'In trasferta contro'} ${crest(e.match.opp)} <strong>${esc(e.match.opp)}</strong></p><p class="muted">${esc(fmtDate(e.match.m))}, ${matchStatus(e.match.m).toLowerCase()}</p>${e.off?`<p class="note">${byeText(e)}. Se la tua lega assegna un voto d’ufficio per le partite rinviate, tienine conto tu.</p>`:''}`:'<p class="muted">Nessuna partita trovata nella giornata selezionata.</p>'}
  ${e.nodata?'<p class="note">Nessuna statistica nel listone: carica il file delle statistiche per le stime.</p>':e.prior?`<p class="note">Non ha ancora presenze in campionato: voto e titolarità sono stimati dalla quotazione (${p.qa} crediti) rispetto agli altri del suo ruolo. Diventano più precisi dopo le prime partite.</p>${bar('Titolarità stimata',e.play,1,pct(e.play),'X')}`:`${e.rf?`<p><strong>Andamento recente</strong>: ${e.rf.dpv} presenze nelle ultime ${e.rf.dG} giornate${e.rf.fm!=null?`, fantamedia ${f2(e.rf.fm)} (stagione ${f2(e.fm)})`:''}.</p>`:'<p class="small muted">Andamento recente disponibile dopo il prossimo aggiornamento delle statistiche.</p>'}${bar('Titolarità stimata',e.play,1,pct(e.play),'X')}${p.r==='P'?bar('Porta inviolata',e.cs,.6,pct(e.cs)):bar('Gol',e.goal,.6,pct(e.goal))+bar('Assist',e.assist,.4,pct(e.assist))}${bar('Ammonizione',e.yellow,.4,pct(e.yellow))}<p class="small muted">Probabilità indicative calcolate su presenze, gol, assist e cartellini stagionali e sulla forza dell’avversario.</p>`}</div>
  <h2>Statistiche stagionali</h2><div class="panel scroll">${p.st?`<table class="tbl"><tbody>${[['Presenze',s.pv],['Media voto',f2(s.mv)],['Fantamedia',f2(s.fm)],['Gol fatti',s.gf],p.r==='P'?['Gol subiti',s.gs]:null,p.r==='P'?['Rigori parati',s.rp]:null,['Rigori calciati',s.rc],['Assist',s.ass],['Ammonizioni',s.amm],['Espulsioni',s.esp],['Autogol',s.au]].filter(Boolean).map(([k,v])=>`<tr><td>${k}</td><td>${v==null?'–':v}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">Statistiche non disponibili.</p>'}</div>
  <div class="row"><button class="btn alt" data-act="compare" data-id="${esc(p.id)}">Confronta</button>${f.owned?`<button class="btn danger" data-act="release" data-id="${esc(p.id)}">${ui.arm==='rel-'+p.id?`Tocca ancora: svincola e recupera ${p.price} crediti`:'Svincola'}</button>`:`<button class="btn" data-act="buy" data-id="${esc(p.id)}">Acquista</button>`}</div>`;}
function vMercato(){
  const t=team(),c=counts();
  const need=t.league.mode==='classic'?ORDER.map(r=>`${rb(r)} ${Math.max(0,LIMITS[r]-c[r])}`).join(' '):`${rosaMax()-t.roster.length} posti`;
  const chip=(k,l)=>`<button class="chip" data-act="mfilter" data-r="${k}" aria-pressed="${ui.mrole===k}">${l}</button>`;
  let h=`${back('rosa','Rosa completa')}<h1>Gestione mercato${hq('Gestione mercato')}</h1>
  <div class="kpis"><div class="kpi"><b>${credits()}</b><span>crediti liberi</span></div><div class="kpi"><b>${t.roster.length}/${rosaMax()}</b><span>in rosa</span></div><div class="kpi"><b>${spent()}</b><span>crediti spesi</span></div></div>
  <p class="muted small" style="margin-top:8px">Posti liberi: ${need}</p>`;
  if(!LP().length)return h+listoneNeeded();
  h+=`<h2>Cerca nel listone</h2><div class="chips">${chip('all','Tutti')}${ORDER.map(r=>chip(r,rb(r))).join('')}</div>
  <label class="f" for="mq" style="margin-top:4px">Nome o squadra</label><input id="mq" type="search" value="${esc(ui.mq)}" autocomplete="off"><div id="mres"></div>`;
  const owned=new Set(t.roster.map(e=>e.pid));const tips=[];
  for(const r of ORDER){if(t.roster.length>=rosaMax(t))break;if(t.league.mode==='classic'&&c[r]>=LIMITS[r])continue;
    const pool=LP().filter(p=>!p.gone&&p.r===r&&!owned.has(p.id)&&p.st&&(p.qa||1)<=credits()).map(p=>asPl(p)).sort((a,b)=>E(b).sel-E(a).sel).slice(0,2);tips.push(...pool);}
  if(tips.length)h+=`<h2>Consigli di mercato</h2><p class="small muted">I calciatori con il rendimento atteso più alto nei ruoli dove hai posto, entro i crediti che ti restano (in base alla quotazione).</p>`+tips.map(p=>prow(p,{right:`${p.qa||'–'}<small>quotazione</small>`})).join('');
  const log=(t.market||[]).slice(-10).reverse();
  if(log.length)h+=`<h2>Movimenti recenti</h2><div class="panel">${log.map(m=>`<p>${m.type==='acquisto'?'Acquisto':'Svincolo'}: <strong>${esc(m.name)}</strong>, ${m.price} crediti <span class="muted small">${new Date(m.at).toLocaleDateString('it-IT')}</span></p>`).join('')}</div>`;
  return h;}
function renderMRes(){const el=$('#mres');if(!el)return;const q=norm(ui.mq);const owned=new Set(team().roster.map(e=>e.pid));
  if(!q&&ui.mrole==='all'){el.innerHTML='<p class="muted small" style="margin-top:10px">Scrivi un nome o scegli un ruolo.</p>';return;}
  const list=LP().filter(p=>!p.gone&&(ui.mrole==='all'||p.r===ui.mrole)&&(!q||norm(p.n).includes(q)||norm(p.t).includes(q))).sort((a,b)=>(b.qa||0)-(a.qa||0)).slice(0,40);
  el.innerHTML=list.length?list.map(b=>{const p=asPl(b);return prow(p,{right:owned.has(p.id)?'<small>in rosa</small>':`${p.qa||'–'}<small>quotazione</small>`});}).join(''):'<p class="muted" style="margin-top:10px">Nessun calciatore trovato.</p>';}

/* ===================== Listone (Filtri e ricerca) ===================== */
function vListone(){
  const teamsL=[...new Set(LP().filter(p=>!p.gone).map(p=>p.t))].sort();
  const chip=(k,l)=>`<button class="chip" data-act="lfilter" data-r="${k}" aria-pressed="${ui.lrole===k}">${l}</button>`;
  return `${back('altro','Altro')}<h1>Listone e ricerca</h1>
  <div class="panel">${listoneStatus()}<details ${LP().length?'':'open'}><summary style="cursor:pointer;font-weight:600;margin-top:6px">Carica o aggiorna il listone</summary>${listoneUpload()}</details></div>
  ${LP().length?`<h2>Filtri e ricerca</h2><div class="chips">${chip('all','Tutti')}${ORDER.map(r=>chip(r,rb(r))).join('')}</div>
  <label class="f" for="lq" style="margin-top:4px">Nome</label><input id="lq" type="search" value="${esc(ui.lq)}" autocomplete="off">
  <div class="two"><div><label class="f" for="lteam">Squadra</label><select id="lteam"><option value="">Tutte</option>${teamsL.map(t=>`<option ${ui.lteam===t?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
  <div><label class="f" for="lmax">Quotazione massima</label><input id="lmax" type="number" min="1" value="${esc(ui.lmax)}"></div></div>
  <label class="f" for="lsort">Ordina per</label><select id="lsort">${[['qa','Quotazione'],['fm','Fantamedia'],['pts','Rendimento atteso'],['n','Nome']].map(([k,l])=>`<option value="${k}" ${(ui.lsort||'qa')===k?'selected':''}>${l}</option>`).join('')}</select>
  <div id="lres"></div>`:''}`;}
function renderLRes(){const el=$('#lres');if(!el)return;const q=norm(ui.lq),mx=num(ui.lmax),so=ui.lsort||'qa';
  let list=LP().filter(p=>!p.gone&&(ui.lrole==='all'||p.r===ui.lrole)&&(!ui.lteam||p.t===ui.lteam)&&(!q||norm(p.n).includes(q))&&(isNaN(mx)||(p.qa||0)<=mx)).map(b=>asPl(b));
  const key={qa:p=>-(p.qa||0),fm:p=>-((p.st&&p.st.fm)||0),pts:p=>-E(p).sel,n:p=>p.n};
  list.sort((a,b)=>{const x=key[so](a),y=key[so](b);return typeof x==='string'?x.localeCompare(y):x-y;});
  const tot=list.length;list=list.slice(0,60);
  el.innerHTML=`<p class="small muted" style="margin-top:10px">${tot} calciatori${tot>60?', mostrati i primi 60':''}.</p>`+list.map(p=>prow(p,{right:so==='fm'?`${f2(p.st&&p.st.fm)}<small>fantamedia</small>`:so==='pts'?exRight(E(p)):`${p.qa!=null?p.qa:'–'}<small>quotazione</small>`})).join('');}

/* ===================== Statistiche ===================== */
function vStatistiche(){
  const t=team(),R=roster();const st=R.filter(p=>p.st&&p.st.pv);
  const sum=k=>st.reduce((s,p)=>s+(p.st[k]||0),0);const fm=st.length?st.reduce((s,p)=>s+(p.st.fm||0),0)/st.length:NaN;
  const val=R.reduce((s,p)=>s+(p.qa||0),0);
  let h=`<h1>Panoramica statistiche${hq('Statistiche e Pagella dei consigli')}</h1>${LP().length?'':listoneNeeded()}
  <div class="kpis"><div class="kpi"><b>${val||'–'}</b><span>valore rosa</span></div><div class="kpi"><b>${spent()}</b><span>crediti spesi</span></div><div class="kpi"><b>${f2(fm)}</b><span>fantamedia media</span></div>
  <div class="kpi"><b>${sum('gf')}</b><span>gol in stagione</span></div><div class="kpi"><b>${sum('ass')}</b><span>assist</span></div><div class="kpi"><b>${(t.lineups||[]).length}</b><span>formazioni salvate</span></div></div>
  <div class="menu panel" style="margin-top:16px"><a href="#stat-individuali"><span><span class="t">Statistiche individuali</span><br><span class="d">Numeri completi di ogni calciatore</span></span><span class="chev">›</span></a>
  <a href="#stat-squadra"><span><span class="t">Statistiche squadra</span><br><span class="d">Reparti, formazioni salvate e punteggi reali</span></span><span class="chev">›</span></a>
  <a href="#calendario"><span><span class="t">Calendario e risultati</span><br><span class="d">Giornate, orari e stato delle partite</span></span><span class="chev">›</span></a></div>`;
  const top=st.slice().sort((a,b)=>(b.st.fm||0)-(a.st.fm||0)).slice(0,5);
  if(top.length)h+=`<h2>Migliori per fantamedia</h2>`+top.map(p=>prow(p,{right:`${f2(p.st.fm)}<small>fantamedia</small>`})).join('');
  return h;}
function vStatInd(){
  const R=roster();let h=`${back('statistiche','Statistiche')}<h1>Statistiche individuali</h1>`;
  if(!R.length)return h+'<p class="muted">La rosa è vuota.</p>';
  if(!R.find(p=>p.id===ui.statPid))ui.statPid=R[0].id;const p=R.find(x=>x.id===ui.statPid),s=p.st||{};
  const same=LP().filter(x=>!x.gone&&x.r===p.r&&x.st&&x.st.pv>=3);const avg=k=>same.length?same.reduce((a,x)=>a+(x.st[k]||0),0)/same.length:NaN;
  h+=`<label class="f" for="statSel">Calciatore</label><select id="statSel">${ORDER.map(r=>`<optgroup label="${ROLE[r].pl}">${R.filter(x=>x.r===r).map(x=>`<option value="${esc(x.id)}" ${x.id===p.id?'selected':''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select>
  <div style="display:flex;gap:14px;align-items:center;margin-top:16px">${fig(p,72)}<div><h2 style="margin:0">${esc(p.n)}</h2><p class="muted">${ROLE[p.r].n}, ${esc(p.t)}</p></div></div>`;
  if(!p.st)return h+'<p class="note">Statistiche non disponibili nel listone.</p>';
  h+=`<div class="panel scroll"><table class="tbl"><thead><tr><th>Dato</th><th>${esc(surname(p.n))}</th><th>Media ${ROLE[p.r].pl.toLowerCase()}</th></tr></thead><tbody>
  ${[['Presenze','pv',0],['Media voto','mv',2],['Fantamedia','fm',2],['Gol','gf',0],['Assist','ass',0],['Ammonizioni','amm',0],['Espulsioni','esp',0]].map(([l,k,d])=>`<tr><td>${l}</td><td>${d?f2(s[k]):(s[k]==null?'–':s[k])}</td><td>${d?f2(avg(k)):f1(avg(k))}</td></tr>`).join('')}</tbody></table>
  <p class="small muted">Media calcolata sui ${ROLE[p.r].pl.toLowerCase()} del listone con almeno 3 presenze.</p></div>
  <button class="btn alt block" data-act="open-player" data-id="${esc(p.id)}">Apri la scheda calciatore</button>`;
  return h;}
function vStatSq(){
  const t=team(),R=roster();let h=`${back('statistiche','Statistiche')}<h1>Statistiche squadra</h1>`;
  h+=`<div class="panel scroll"><table class="tbl"><thead><tr><th>Reparto</th><th>N.</th><th>Fm</th><th>Gol</th><th>Ass</th><th>Amm</th></tr></thead><tbody>${ORDER.map(r=>{const g=R.filter(p=>p.r===r),s=g.filter(p=>p.st&&p.st.pv);
    const sm=k=>s.reduce((a,p)=>a+(p.st[k]||0),0);return `<tr><td>${rb(r)} ${ROLE[r].pl}</td><td>${g.length}</td><td>${s.length?f2(sm('fm')/s.length):'–'}</td><td>${sm('gf')}</td><td>${sm('ass')}</td><td>${sm('amm')}</td></tr>`;}).join('')}</tbody></table></div>`;
  h+=`<h2>Formazioni salvate</h2>`;const Ls=(t.lineups||[]).slice().sort((a,b)=>a.g-b.g);
  if(!Ls.length)return h+`<div class="panel"><p>Conferma una formazione nel Centro Tattico. Dopo la giornata, inserisci qui il punteggio reale della tua lega per confrontarlo con la stima.</p></div>`;
  const done=Ls.filter(l=>l.actual!=null);
  if(done.length){const d=done.reduce((s,l)=>s+(l.actual-l.predicted),0)/done.length;h+=`<div class="panel accent"><p>Differenza media tra punteggio reale e stima: <strong>${d>=0?'+':''}${f1(d)}</strong> punti su ${done.length} ${done.length===1?'giornata':'giornate'}.</p></div>`;}
  const W=320,H=150,base=128,top=12,last=Ls.slice(-10),mx=Math.max(80,...last.map(l=>Math.max(l.predicted,l.actual||0))),gw=W/last.length,bw=Math.min(14,gw/3),y=v=>base-(v/mx)*(base-top);
  h+=`<div class="panel"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stima e punteggio reale per giornata"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--line)"/>${last.map((l,i)=>{const cx=gw*i+gw/2;
    return `<rect x="${cx-bw-1}" y="${y(l.predicted)}" width="${bw}" height="${base-y(l.predicted)}" rx="3" fill="var(--muted)" opacity=".45"/>${l.actual!=null?`<rect x="${cx+1}" y="${y(l.actual)}" width="${bw}" height="${base-y(l.actual)}" rx="3" fill="var(--accent)"/>`:''}<text x="${cx}" y="${H-6}" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="Saira, sans-serif">G${l.g}</text>`;}).join('')}</svg>
  <div class="legend"><span><i style="background:var(--muted);opacity:.45"></i>Stima</span><span><i style="background:var(--accent)"></i>Reale</span></div></div>
  <div class="lg muted small"><span>Giorn.</span><span>Modulo</span><span>Stima</span><span>Reale</span></div>`+Ls.slice().reverse().map(l=>`<div class="lg"><strong>${l.g}</strong><span>${esc(l.module)}</span><span>${f1(l.predicted)}</span><input type="text" inputmode="decimal" data-actual="${l.g}" value="${l.actual!=null?String(l.actual).replace('.',','):''}" placeholder="–" aria-label="Punteggio reale giornata ${l.g}"></div>`).join('');
  return h;}

/* ===================== Calendario ===================== */
function vCalendario(){
  let h=`${back('statistiche','Statistiche')}<h1>Calendario Serie A${hq('Calendario')}</h1>`;const R=rounds();
  if(!R.length)return h+`<div class="panel"><p>${CAL_STATE==='loading'?'Caricamento del calendario…':'Il calendario non è disponibile in questa visualizzazione.'}</p></div>`;
  const cur=currentRound();const n=ui.calG||(cur&&cur.n)||R[0].n;const g=R.find(x=>x.n===n)||R[0];
  h+=`<div class="chips">${R.map(r=>`<button class="chip" data-act="cal-g" data-n="${r.n}" aria-pressed="${r.n===g.n}">G${r.n}${r===cur?' prossima':''}</button>`).join('')}</div>
  <div class="panel">${g.matches.slice().sort((a,b)=>kick(a)-kick(b)).map((m,i)=>{const kind=matchKind(m,g);const res=m.hs!=null&&m.as!=null?`${m.hs}‑${m.as}`:m.live&&m.lhs!=null?`<span style="color:var(--accent)">${m.lhs}‑${m.las}</span>`:'–';
    return `<div class="match"><div class="when">${esc(fmtDate(m))}${kind?`<br><strong>${esc(kind)}</strong>`:''}</div><div class="tm">${crest(m.h)}<span>${esc(m.h)}</span></div><div class="res">${res}</div><div class="tm away">${crest(m.a)}<span>${esc(m.a)}</span></div></div>
    <p class="small muted" style="margin:2px 0 6px 70px">${matchStatus(m)}${m.dman?' · data inserita a mano':''}${IS_OWNER&&MODE==='db'?` · <button class="btn alt sm" data-act="set-result" data-g="${g.n}" data-h="${esc(m.h)}" style="min-height:28px;padding:2px 8px">Modifica data o risultato</button>`:''}</p>`;}).join('')}</div>
  <p class="small muted">${esc(D.cal.source||'')}${D.cal.updated?` Aggiornato al ${esc(D.cal.updated)}.`:''} ${D.cal.auto?'I risultati arrivano in automatico poco dopo la fine delle partite.':'Gli orari sono quelli comunicati dalla Lega Serie A e possono cambiare.'}</p>`;
  const C=D.classifica;if(C&&C.table&&C.table.length)h+=`<h2>Classifica</h2><div class="panel scroll"><table class="tbl"><thead><tr><th>Squadra</th><th>Pt</th><th>G</th><th>V</th><th>N</th><th>P</th><th>Gol</th></tr></thead><tbody>${C.table.map(r=>`<tr><td><span style="display:inline-flex;align-items:center;gap:6px"><span class="muted" style="min-width:18px">${r.pos}</span>${crest(r.t,22)}${esc(r.t)}</span></td><td><strong>${r.pt}</strong></td><td>${r.pg}</td><td>${r.v}</td><td>${r.n}</td><td>${r.p}</td><td>${r.gf}‑${r.gs}</td></tr>`).join('')}</tbody></table><p class="small muted">${esc(C.source||'')} Aggiornata al ${esc(C.updated||'')}.</p></div>`;
  return h;}
