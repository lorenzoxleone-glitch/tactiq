/* TACTIQ · avvio.js
   Ciò che tiene insieme l’app: schede a comparsa, azioni dei pulsanti, navigazione tra le schermate e avvio.
   Va caricato per ultimo.
   I file di js/ condividono gli stessi nomi: index.html li carica in quest’ordine:
   base, motore, schermate, altro, giochi, avvio. */
"use strict";
/* ===================== Schede a comparsa ===================== */
let lastFocus=null;
function openSheet(html){lastFocus=document.activeElement;$('#sheetBody').innerHTML=html;$('#sheetWrap').hidden=false;
  const f=$('#sheetBody').querySelector('input,select,textarea,button');if(f)setTimeout(()=>f.focus(),30);}
function closeSheet(){$('#sheetWrap').hidden=true;$('#sheetBody').innerHTML='';if(lastFocus&&lastFocus.focus&&document.contains(lastFocus))lastFocus.focus();}
function openSlot(i){
  const L=currentLineup(),slot=L.def.slots[i],cur=L.assign[i];
  const c=roster().filter(p=>canField(p)&&slotEligible(p,slot)).sort((a,b)=>E(b).sel-E(a).sel);
  openSheet(`<h2>Scegli: ${slot.join(' o ')}</h2>${c.length?c.map(p=>prow(p,{act:'pick',sub:`${cur&&cur.id===p.id?'<span class="mtag">in campo</span> ':''}<span class="st ${p.status}"></span>${STATUS[p.status]}, ${esc(p.t)}`}).replace(/data-act="pick"/g,`data-act="pick" data-i="${i}"`)).join(''):'<p>Nessun calciatore disponibile per questa posizione.</p>'}`);}
function pick(i,id){const t=team();const L=currentLineup();t.tactic=t.tactic||{module:'auto',overrides:{}};
  if(t.tactic.module==='auto')t.tactic.module=L.key;const ov={};
  L.assign.forEach((p,k)=>{if(t.tactic.overrides&&t.tactic.overrides[k])ov[k]=t.tactic.overrides[k];});
  for(const k in ov)if(ov[k]===id)delete ov[k];ov[i]=id;t.tactic.overrides=ov;saveDoc('teams');closeSheet();render();}
function openBuy(id){const b=lmap().get(id);if(!b)return;
  openSheet(`<h2>Acquista ${esc(b.n)}</h2><p class="muted">${ROLE[b.r].n}, ${esc(b.t)}. Quotazione ${b.qa!=null?b.qa:'non disponibile'}. Crediti liberi: ${credits()}.</p>
  <label class="f" for="buyPrice">Prezzo pagato</label><input id="buyPrice" type="number" min="0" value="${b.qa||1}"><p class="err" id="buyErr" aria-live="polite"></p>
  <button class="btn block" data-act="confirm-buy" data-id="${esc(id)}">Conferma acquisto</button>`);}
function openCustom(){
  openSheet(`<h2>Calciatore non in listone</h2><p class="small muted">Usalo solo per chi manca dal listone: senza statistiche, TACTIQ non può stimarne il rendimento.</p>
  <label class="f" for="cName">Nome</label><input id="cName" type="text" maxlength="40">
  <label class="f" for="cTeam">Squadra di Serie A</label><select id="cTeam">${Object.keys(TEAMS).map(k=>`<option value="${k.charAt(0).toUpperCase()+k.slice(1)}">${k.charAt(0).toUpperCase()+k.slice(1)}</option>`).join('')}</select>
  <fieldset><legend class="f">Ruolo Classic</legend>${seg('cRole',ORDER.map(r=>[r,ROLE[r].n]),'C')}</fieldset>
  <fieldset><legend class="f">Ruoli Mantra</legend><div class="seg">${MROLES.map(r=>`<label><input type="checkbox" name="cM" value="${r}"><span>${r}</span></label>`).join('')}</div></fieldset>
  <label class="f" for="cPrice">Prezzo pagato</label><input id="cPrice" type="number" min="0" value="0"><p class="err" id="cErr" aria-live="polite"></p>
  <button class="btn block" data-act="save-custom">Aggiungi alla rosa</button>`);}
/* Data e ora delle partite sono sempre nell'ora italiana: +02:00 con l'ora legale (ultima domenica di marzo - ultima di ottobre), +01:00 altrimenti. */
function romeOffset(date,time){const [y,mo,d]=date.split('-').map(Number);const hh=+String(time||'12:00').split(':')[0];
  const lastSun=m=>{const x=new Date(Date.UTC(y,m+1,0));return x.getUTCDate()-x.getUTCDay();};
  const v=mo*10000+d*100+hh,a=3*10000+lastSun(2)*100+2,b=10*10000+lastSun(9)*100+3;return v>=a&&v<b?'+02:00':'+01:00';}
function romeParts(iso){const k=new Date(iso);if(isNaN(k))return {date:'',time:''};
  try{const o={};for(const x of new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(k))o[x.type]=x.value;
    return {date:`${o.year}-${o.month}-${o.day}`,time:`${o.hour}:${o.minute}`};}catch(_){return {date:String(iso).slice(0,10),time:String(iso).slice(11,16)};}}
function openResult(g,h){const m=rounds().find(x=>x.n===g).matches.find(x=>x.h===h);const rp=romeParts(m.d);
  openSheet(`<h2>${esc(m.h)}‑${esc(m.a)}</h2><p class="muted">Giornata ${g}, ${esc(fmtDate(m))}</p>
  <div class="two"><div><label class="f" for="mDate">Data</label><input id="mDate" type="date" value="${rp.date}"></div><div><label class="f" for="mTime">Ora italiana</label><input id="mTime" type="time" value="${rp.time}"></div></div>
  <div class="seg" style="margin-top:8px"><label><input type="checkbox" id="mTbc" ${m.tbc?'checked':''}><span>Orario da confermare</span></label></div>
  ${m.dman?`<div class="note">Data o orario inseriti a mano${m.od&&(kick({d:m.od})!==kick(m)||!!m.otbc!==!!m.tbc)?`: per la fonte ufficiale è ${esc(fmtDate({d:m.od,tbc:m.otbc}))}`:''}. Restano finché la fonte ufficiale non cambia la sua data o la partita non viene giocata.<br><button class="btn alt sm" data-act="date-official" data-g="${g}" data-h="${esc(h)}" style="margin-top:8px">Torna alla data ufficiale</button></div>`:D.cal&&D.cal.auto?`<p class="small muted">Se cambi data o ora, TACTIQ tiene la tua finché la fonte ufficiale non aggiorna la sua o la partita non viene giocata.</p>`:''}
  <h3 style="margin:16px 0 0">Risultato</h3><div class="two"><div><label class="f" for="hs">${esc(m.h)}</label><input id="hs" type="number" min="0" value="${m.hs!=null?m.hs:''}"></div><div><label class="f" for="as">${esc(m.a)}</label><input id="as" type="number" min="0" value="${m.as!=null?m.as:''}"></div></div>
  <p class="small muted">Lascia vuoto per cancellare il risultato.</p><p class="err" id="mErr" aria-live="polite"></p><button class="btn block" data-act="save-result" data-g="${g}" data-h="${esc(h)}" style="margin-top:12px">Salva</button>`);}

/* ===================== Azioni ===================== */
function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>{t.hidden=true;},Math.min(8000,2200+String(m||'').length*45));}
function confetti(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const cols=['var(--accent)','var(--r-p)','var(--r-c)','var(--r-a)','#fff'];
  for(let i=0;i<36;i++){const d=document.createElement('div');d.className='cf';d.style.left=Math.random()*100+'vw';d.style.background=cols[i%cols.length];d.style.animationDelay=(Math.random()*.4)+'s';d.style.animationDuration=(1.1+Math.random()*.8)+'s';document.body.appendChild(d);setTimeout(()=>d.remove(),2600);}}
function go(v){if(location.hash==='#'+v)route();else location.hash=v;}
function newTeamFrom(form){return {id:uid(),name:form.name,league:form.league,roster:[],lineups:[],market:[],tactic:{module:'auto',overrides:{}},createdAt:Date.now()};}
function readLeagueForm(){
  const v=id=>{const el=$('#'+id);return el?el.value:'';};const rv=n=>{const e=document.querySelector(`input[name="${n}"]:checked`);return e?e.value:null;};
  const name=v('tName').trim();if(!name)return {err:'Scrivi il nome della tua squadra.'};
  const budget=parseInt(v('lBudget'),10),size=parseInt(v('lSize'),10),por=parseInt(v('lPor'),10),part=parseInt(v('lPart'),10);
  if(!(budget>0))return {err:'Indica i crediti per squadra.'};
  const m=rv('lMode')||'classic';const rules=[0,1,2].filter(i=>v('rmin'+i).trim()!==''&&v('rbon'+i).trim()!=='').map(i=>({min:num(v('rmin'+i)),bonus:num(v('rbon'+i))})).filter(r=>!isNaN(r.min)&&!isNaN(r.bonus));
  return {name,league:{name:v('lName').trim(),platform:v('lPlat'),mode:m,budget,participants:part>1?part:10,size:m==='classic'?25:(size>=11?size:25),por:por>0?por:3,mod:{on:rv('lMod')==='1',rules:rules.length?rules:[{min:6,bonus:1},{min:6.5,bonus:3},{min:7,bonus:6}]}}};
}
async function confirmLineup(){
  const t=team(),L=currentLineup();if(L.missing){toast('Completa tutte le posizioni prima di confermare.');return;}
  const g=selectedRound();const n=g?g.n:((t.lineups||[]).reduce((m,l)=>Math.max(m,l.g),0)+1);
  t.lineups=t.lineups||[];const ex=t.lineups.findIndex(x=>x.g===n);
  const rec={g:n,module:L.key,mode:mode(),ids:L.assign.map(p=>p.id),bench:L.bench.slice(0,10).map(p=>p.id),predicted:Math.round(L.total*10)/10,actual:ex>=0?t.lineups[ex].actual:null,at:Date.now()};
  if(ex>=0)t.lineups[ex]=rec;else t.lineups.push(rec);
  await saveDoc('teams');confetti();toast(`Formazione della giornata ${n} salvata`);render();
  if(g&&kick(firstMatch(g))<Date.now())setTimeout(()=>toast('Attenzione: la giornata è già iniziata. Controlla le regole della tua lega.'),2700);
}
async function handleFile(input){
  const file=input.files&&input.files[0];if(!file)return;const kind=input.dataset.file;
  try{
    if(kind==='listone'){toast('Lettura del file…');const r=await importListone(file);ui.importError='';toast(`Listone aggiornato: ${r.n} calciatori${r.isQ?', quotazioni':''}${r.isS?', statistiche':''}.`);render();}
    else if(kind==='rosa'){const rep=await importRosterFile(file);ui.importReport=rep;go('importato');}
    else if(kind==='indisp'){ui.injErr='';ui.injImp=injPrepare(await parseInjFile(file),`“${file.name}”`);render();window.scrollTo(0,0);}
  }catch(e){const m=e&&e.message?e.message:'Il file non è leggibile.';if(kind==='indisp'){ui.injErr=m;ui.injImp=null;render();}else if(kind==='listone'){ui.importError=m;toast('Importazione non riuscita: leggi il dettaglio sotto il pulsante.');render();}else toast(m);}
  input.value='';
}
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-act]');if(!t||t.tagName==='INPUT')return;const a=t.dataset.act,id=t.dataset.id;const tm=team();if(a==='gm')fxWake();
  switch(a){
    case 'close-sheet':closeSheet();break;
    case 'reload':location.reload();break;
    case 'login':{const email=$('#lEmail').value.trim(),pass=$('#lPass').value;if(!email||!pass){authErr('Scrivi email e password.');break;}
      t.disabled=true;const {data,error}=await SB.auth.signInWithPassword({email,password:pass});
      if(error){t.disabled=false;authErr(itErr(error));break;}ui.rEmail=email;ui.authMsg='';if(!(await afterAuth(data.session)))break;ui.weakPw=pass.length<PASS_MIN;go(!D.profile?'registrazione':!team()?'aggiungi':'dashboard');break;}
    case 'gm':await gameAct(t);break;
    case 'notice-ok':ui.notice='';setSync();break;
    case 'sync-retry':t.disabled=true;await refreshAll(true);retrySaves();setSync();if(!ui.offline&&!unsaved())toast('Tutto aggiornato');break;
    case 'crash-reload':D.teams=fixTeams(D.teams);lastRefresh=0;await refreshAll(true);afterData();render();break;
    case 'pw-toggle':{const i=$('#'+t.dataset.for);if(!i)break;const show=i.type==='password';i.type=show?'text':'password';
      t.textContent=show?'Nascondi':'Mostra';t.setAttribute('aria-pressed',String(show));t.setAttribute('aria-label',show?'Nascondi la password':'Mostra la password');break;}
    case 'change-pass':{const np=$('#npPass').value,er=$('#npErr');if(np.length<PASS_MIN){er.textContent=`La password deve avere almeno ${PASS_MIN} caratteri.`;break;}
      t.disabled=true;const u=await SB.auth.updateUser({password:np});t.disabled=false;if(u.error){er.textContent=itErr(u.error);break;}
      $('#npPass').value='';er.textContent='';ui.weakPw=false;toast('Password cambiata');break;}
    case 'inv-save':{const c=$('#invCode').value.trim(),er=$('#invErr');t.disabled=true;const {data,error}=await SB.rpc('tactiq_set_invite',{p_code:c});t.disabled=false;
      if(error||data!=='ok'){er.textContent=data==='codice_non_valido'?'Il codice deve avere tra 4 e 40 caratteri, oppure essere vuoto.':data==='non_admin'?'Solo l’amministratore può farlo.':'Salvataggio non riuscito: riprova.';break;}
      ui.invite={code:c};render();toast(c?'Codice d’invito salvato':'Registrazione libera');break;}
    case 'ap-gen':{const abc='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789',r=new Uint32Array(10);crypto.getRandomValues(r);
      const i=$('#apPass');i.value=Array.from(r,x=>abc[x%abc.length]).join('');i.type='text';const b=document.querySelector('[data-for="apPass"]');if(b){b.textContent='Nascondi';b.setAttribute('aria-pressed','true');}break;}
    case 'ap-set':{const em=$('#apEmail').value.trim(),np=$('#apPass').value,er=$('#apErr'),okEl=$('#apOk');okEl.textContent='';
      if(!/^\S+@\S+\.\S+$/.test(em)){er.textContent='Scrivi l’email dell’account.';break;}
      if(np.length<PASS_MIN){er.textContent=`La password provvisoria deve avere almeno ${PASS_MIN} caratteri.`;break;}
      t.disabled=true;const {data,error}=await SB.rpc('tactiq_admin_set_password',{p_email:em,p_password:np});t.disabled=false;
      if(error){const m=String(error.message||'');er.textContent=/could not find|does not exist|PGRST202/i.test(m+' '+(error.code||''))?'Funzione non ancora installata: esegui su Supabase il file 06-account-e-sicurezza.sql.':'Operazione non riuscita: '+m;break;}
      if(data!=='ok'){er.textContent=data==='utente_non_trovato'?'Nessun account con questa email: controlla come è scritta.':data==='non_admin'?'Solo l’amministratore può farlo.':'La password deve avere tra 8 e 72 caratteri.';break;}
      er.textContent='';okEl.textContent=`Fatto: password provvisoria impostata per ${em}. Comunicagliela e digli di cambiarla da Altro → Account e dati.`;toast('Password provvisoria impostata');break;}
    case 'rec-send':{const email=$('#rcEmail').value.trim();if(!email){authErr('Scrivi la tua email.');break;}
      const {error}=await SB.auth.resetPasswordForEmail(email);if(error){authErr(itErr(error));break;}ui.rEmail=email;ui.rSent=true;render();toast('Codice inviato: controlla la tua email, anche nello spam.');break;}
    case 'rec-confirm':{const code=$('#rcCode').value.trim(),pass=$('#rcPass').value;if(!code||pass.length<PASS_MIN){authErr(`Scrivi il codice e una password di almeno ${PASS_MIN} caratteri.`);break;}
      const rk=ui.rEmail+'|'+code;if(!ui.rOk||ui.rOk.k!==rk){const v=await SB.auth.verifyOtp({email:ui.rEmail,token:code,type:'recovery'});if(v.error){authErr('Codice non valido o scaduto. Chiedine uno nuovo.');break;}ui.rOk={k:rk,se:v.data.session};}
      const u=await SB.auth.updateUser({password:pass});if(u.error){authErr(itErr(u.error));break;}const rse=ui.rOk.se;ui.rOk=null;ui.rSent=false;toast('Password aggiornata');
      if(!(await afterAuth(rse)))break;go(!D.profile?'registrazione':!team()?'aggiungi':'dashboard');break;}
    case 'register':{const nick=$('#nick').value.trim();if(!nick){authErr('Scrivi il tuo nome allenatore.');break;}
      if(!$('#terms').checked){authErr('Conferma di aver letto come TACTIQ usa i dati.');break;}
      if(!UID){const email=$('#rEmail').value.trim(),pass=$('#rPass').value;if(!email||pass.length<PASS_MIN){authErr(`Scrivi un’email valida e una password di almeno ${PASS_MIN} caratteri.`);break;}
        t.disabled=true;const inv=(($('#rInv')||{}).value||'').trim();const {data,error}=await SB.auth.signUp({email,password:pass,options:inv?{data:{invito:inv}}:undefined});t.disabled=false;
        if(error){authErr(itErr(error));break;}
        if(!data.session){authErr('Ti abbiamo mandato un’email di conferma: aprila, poi torna su TACTIQ e accedi.');ui.rEmail=email;break;}
        if(!(await afterAuth(data.session)))break;}
      D.profile={nick,createdAt:Date.now(),theme:'dark',news:NEWS.id};await saveDoc('profile');ui.loggedOut=false;go('aggiungi');break;}
    case 'demo-team':{const pick=demoRoster(500);if(pick.length<11){toast('Per la squadra d’esempio serve il listone.');break;}
      const nt=newTeamFrom({name:'Squadra d’esempio',league:{name:'Lega di prova',platform:'',mode:'classic',budget:500,participants:10,size:25,por:3,mod:{on:false,rules:[{min:6,bonus:1},{min:6.5,bonus:3},{min:7,bonus:6}]}}});nt.demo=true;
      nt.roster=pick.map(p=>({pid:p.id,n:p.n,t:p.t,r:p.r,price:Math.max(1,Math.round(p.qa||1)),status:'auto'}));
      D.teams=D.teams||{list:[],active:null};D.teams.list.push(nt);D.teams.active=nt.id;EXC.clear();await saveDoc('teams');toast('Squadra d’esempio pronta');go('dashboard');break;}
    case 'rem':{const v=+(t.dataset.v||t.value)||0,hv=v===2||v===4||v===24?v:0;if(!isNativeApp())break;
      if(hv){let pm=null;try{pm=await LN('requestPermissions');}catch(e){}
        if(!pm||pm.display!=='granted'){try{localStorage.setItem(REM_KEY,'0');localStorage.setItem('tactiq-rem-ask','1');}catch(e){}ui.remDenied=true;await remSync(true);toast('Android non permette le notifiche a TACTIQ: attivale in Impostazioni → App → TACTIQ → Notifiche, poi riprova.');render();break;}}
      ui.remDenied=false;try{localStorage.setItem(REM_KEY,String(hv));localStorage.setItem('tactiq-rem-ask','1');}catch(e){}await remSync(true);
      toast(hv?`Promemoria attivo: ${hv===24?'un giorno':hv+' ore'} prima di ogni giornata.`:'Promemoria spento.');render();break;}
    case 'fx':{const k=t.dataset.k==='vib'?'vib':'snd',on=!fxOn(k);fxSet(k,on);if(on){fxWake();sfx('ok');}render();break;}
    case 'data-retry':await dataRetry();break;
    case 'weak-later':ui.weakPw=false;render();break;
    case 'rc-later':try{localStorage.setItem('tactiq-rc-ask','1');}catch(e){}render();break;
    case 'rc-new':{if(ui.rc&&ui.rc.at&&ui.arm!=='rcnew'){ui.arm='rcnew';render();break;}ui.arm=null;t.disabled=true;let r;try{r=await SB.rpc('tactiq_recovery_new');}catch(e){r={error:e};}t.disabled=false;
      if(r.error||!r.data){if(r.error&&boardGone(r.error)){ui.rc={off:true};render();toast('Il codice di recupero non è ancora attivo su questo TACTIQ.');break;}const er=$('#rcErr');if(er)er.textContent='Non sono riuscito a creare il codice: controlla la connessione e riprova.';break;}
      ui.rcNew=String(r.data);ui.rc={at:new Date().toISOString()};try{localStorage.setItem('tactiq-rc-ask','1');}catch(e){}render();break;}
    case 'rc-copy':{if(!ui.rcNew)break;try{await navigator.clipboard.writeText(ui.rcNew);toast('Codice copiato: incollalo in un posto sicuro.');}catch(e){toast('Non riesco a copiarlo da solo: scrivilo su un foglio.');}break;}
    case 'rc-done':ui.rcNew=null;render();break;
    case 'rc-use':{const email=$('#ruEmail').value.trim(),code=$('#ruCode').value.trim(),pass=$('#ruPass').value,er=$('#ruErr');
      if(!/^\S+@\S+\.\S+$/.test(email)){er.textContent='Scrivi l’email del tuo account.';break;}
      if(code.replace(/[^A-Za-z0-9]/g,'').length!==16){er.textContent='Il codice di recupero ha 16 caratteri: controlla di averlo scritto tutto.';break;}
      if(pass.length<PASS_MIN){er.textContent=`La nuova password deve avere almeno ${PASS_MIN} caratteri.`;break;}
      t.disabled=true;let r;try{r=await SB.rpc('tactiq_recovery_use',{p_email:email,p_code:code,p_password:pass});}catch(e){r={error:e};}t.disabled=false;
      if(r.error){er.textContent=boardGone(r.error)?'Il recupero con codice non è attivo: chiedi una password provvisoria all’amministratore.':itErr(r.error);break;}
      if(r.data!=='ok'){er.textContent=r.data==='bloccato'?'Troppi tentativi sbagliati: per questo account il recupero riparte tra 15 minuti.':r.data==='affollato'?'Troppe richieste di recupero in questo momento: aspetta un minuto e riprova.':r.data==='password_non_valida'?`La nuova password deve avere tra ${PASS_MIN} e 72 caratteri.`:'Email o codice non corretti. Controlla entrambi: il codice vale una volta sola.';break;}
      er.textContent='';ui.rEmail=email;try{localStorage.removeItem('tactiq-rc-ask');}catch(e){}
      const s2=await SB.auth.signInWithPassword({email,password:pass});if(s2.error){ui.authMsg='Password cambiata: ora accedi con quella nuova.';go('login');break;}
      if(!(await afterAuth(s2.data.session)))break;toast('Password cambiata. Il codice è stato usato: creane uno nuovo da Altro → Account e dati.');go(!D.profile?'registrazione':!team()?'aggiungi':'dashboard');break;}
    case 'report':openReport();break;
    case 'rep-share':{const b=(($('#repBody')||{}).value||'').trim(),er=$('#repErr');if(b.length<5){if(er)er.textContent='Scrivi in due righe cosa è successo.';break;}
      if(await shareText(repText(b),'Segnalazione copiata: incollala in un messaggio a chi ti ha invitato su TACTIQ.'))closeSheet();break;}
    case 'rep-send':{const b=(($('#repBody')||{}).value||'').trim(),er=$('#repErr');if(b.length<5){er.textContent='Scrivi in due righe cosa è successo.';break;}
      t.disabled=true;let r;try{r=await SB.rpc('tactiq_report_put',{p_body:b.slice(0,1500),p_version:repVer(),p_device:(repDevice()+(ui.lastErr?' | errore: '+ui.lastErr:'')).slice(0,200),p_view:String(ui.repView||ui.view).slice(0,40),p_nick:String(D.profile&&D.profile.nick||'').slice(0,24)});}catch(e){r={error:e};}t.disabled=false;
      if(r.error){if(boardGone(r.error)){ui.repOff=true;t.hidden=true;er.textContent='L’invio diretto non è ancora attivo su questo TACTIQ: usa il pulsante qui sotto per mandarla con un messaggio.';}else er.textContent='Invio non riuscito: controlla la connessione, oppure mandala con un messaggio.';break;}
      if(r.data!=='ok'){er.textContent=r.data==='troppe'?'Hai già mandato cinque segnalazioni nelle ultime 24 ore: riprova domani, oppure mandala con un messaggio.':r.data==='testo_non_valido'?'Il testo deve avere tra 5 e 1500 caratteri.':'Invio non riuscito: riprova.';break;}
      closeSheet();toast('Segnalazione inviata. Grazie!');break;}
    case 'rep-del':{if(ui.arm!=='rep'+id){ui.arm='rep'+id;t.textContent='Tocca ancora per cancellarla';break;}ui.arm=null;t.disabled=true;let r;try{r=await SB.rpc('tactiq_report_del',{p_id:+id});}catch(e){r={error:e};}
      if(r.error||r.data!=='ok'){t.disabled=false;toast('Non sono riuscito a cancellarla: riprova.');break;}
      if(ui.reports&&ui.reports.list)ui.reports.list=ui.reports.list.filter(x=>String(x.id)!==String(id));render();break;}
    case 'rem-no':try{localStorage.setItem('tactiq-rem-ask','1');}catch(e){}render();break;
    case 'help':ui.gsec=t.dataset.t||null;ui.gfrom=ui.view;ui.gscroll=true;go('guida');break;
    case 'wiz':ui.wiz={method:t.dataset.m};ui.editLeague=false;go('lega');break;
    case 'save-league':{const f=readLeagueForm();if(f.err){$('#lErr').textContent=f.err;break;}
      if(ui.editLeague&&tm){const modeChanged=tm.league.mode!==f.league.mode;tm.name=f.name;tm.league=f.league;if(modeChanged)tm.tactic={module:'auto',overrides:{}};EXC.clear();await saveDoc('teams');ui.editLeague=false;toast('Impostazioni salvate');go('squadra');break;}
      const nt=newTeamFrom(f);D.teams=D.teams||{list:[],active:null};D.teams.list.push(nt);D.teams.active=nt.id;await saveDoc('teams');
      if(ui.wiz&&ui.wiz.method==='nuova'){ui.importReport={added:[],notFound:[],skipped:[],created:true};go('importato');}else go('collega');break;}
    case 'skip-import':ui.importReport=ui.importReport||{added:[],notFound:[],skipped:[]};go('importato');break;
    case 'import-paste':{const rows=parsePasted($('#paste').value);if(!rows.length){toast('Incolla almeno un calciatore.');break;}ui.importReport=await importRosterRows(rows);go('importato');break;}
    case 'go-dash':ui.importReport=null;go('dashboard');break;
    case 'set-team':D.teams.active=id;EXC.clear();await saveDoc('teams');render();break;
    case 'open-team':D.teams.active=id;EXC.clear();saveDoc('teams');go('squadra');break;
    case 'new-team':go('aggiungi');break;
    case 'edit-league':ui.editLeague=true;go('lega');break;
    case 'del-team':if(ui.arm!=='delteam'){ui.arm='delteam';render();break;}
      D.teams.list=D.teams.list.filter(x=>x.id!==id);D.teams.active=D.teams.list[0]?D.teams.list[0].id:null;ui.arm=null;await saveDoc('teams');toast('Squadra eliminata');go(team()?'squadre':'aggiungi');break;
    case 'filter':ui.filter=t.dataset.r;render();break;
    case 'mfilter':ui.mrole=t.dataset.r;render();break;
    case 'lfilter':ui.lrole=t.dataset.r;render();break;
    case 'open-player':ui.pid=id;ui.arm=null;closeSheet();go('calciatore');break;
    case 'compare':ui.cmpA=id;if(ui.cmpB===id)ui.cmpB='';go('confronto');break;
    case 'release':if(ui.arm!=='rel-'+id){ui.arm='rel-'+id;render();break;}
      {const en=tm.roster.find(x=>x.pid===id);const p=pl(en);tm.roster=tm.roster.filter(x=>x.pid!==id);tm.market=(tm.market||[]).concat({type:'svincolo',name:p?p.n:id,price:en?en.price:0,at:Date.now()}).slice(-80);
      for(const k in (tm.tactic&&tm.tactic.overrides||{}))if(tm.tactic.overrides[k]===id)delete tm.tactic.overrides[k];ui.arm=null;await saveDoc('teams');toast(`${p?p.n:'Calciatore'} svincolato`);go('rosa');}break;
    case 'buy':openBuy(id);break;
    case 'confirm-buy':{const b=lmap().get(id);const price=parseInt($('#buyPrice').value,10)||0;
      if(price>credits()){$('#buyErr').textContent=`Crediti insufficienti: ne hai ${credits()}.`;break;}
      const err=addToRoster(b,price);if(err){$('#buyErr').textContent=err;break;}
      tm.market=(tm.market||[]).concat({type:'acquisto',name:b.n,price,at:Date.now()}).slice(-80);await saveDoc('teams');closeSheet();toast(`${b.n} aggiunto alla rosa`);render();break;}
    case 'custom-player':openCustom();break;
    case 'save-custom':{const n=$('#cName').value.trim();if(!n){$('#cErr').textContent='Scrivi il nome.';break;}
      const r=(document.querySelector('input[name="cRole"]:checked')||{}).value||'C';const rm=[...document.querySelectorAll('input[name="cM"]:checked')].map(x=>x.value);
      const custom={n,r,rm:rm.length?rm:C2M[r],t:$('#cTeam').value};const price=parseInt($('#cPrice').value,10)||0;
      if(price>credits()){$('#cErr').textContent=`Crediti insufficienti: ne hai ${credits()}.`;break;}
      const p=Object.assign({id:'c'+uid(),custom},custom);const err=addToRoster(p,price);if(err){$('#cErr').textContent=err;break;}
      tm.market=(tm.market||[]).concat({type:'acquisto',name:n,price,at:Date.now()}).slice(-80);await saveDoc('teams');closeSheet();toast(`${n} aggiunto alla rosa`);render();break;}
    case 'conf':{const en=tm.roster.find(x=>x.pid===id),g=selectedRound();if(!en||!g)break;const v=t.dataset.v;
      if(en.conf&&en.conf.g===g.n&&en.conf.v===v)delete en.conf;else en.conf={g:g.n,v};EXC.clear();saveDoc('teams');render();break;}
    case 'conf-clear':tm.roster.forEach(en=>{delete en.conf;});EXC.clear();saveDoc('teams');toast('Scelte azzerate');render();break;
    case 'slot':openSlot(+t.dataset.i);break;
    case 'pick':pick(+t.dataset.i,id);break;
    case 'reset-ov':tm.tactic={module:'auto',overrides:{}};await saveDoc('teams');render();break;
    case 'confirm-lineup':confirmLineup();break;
    case 'news-ok':{D.profile.news=NEWS.id;saveDoc('profile');if(t.dataset.go)go(t.dataset.go);else render();break;}
    case 'share-lineup':{const tx=lineupText();if(tx)await shareText(tx,'Formazione copiata: incollala nel gruppo');break;}
    case 'actual-auto':{const l=(tm.lineups||[]).find(x=>x.g===+t.dataset.g),X=l&&lineupReal(l);if(X){l.actual=X.tot;await saveDoc('teams');toast('Punteggio della giornata salvato');render();}break;}
    case 'sim-fill':{const L=currentLineup();if(!L){toast('Servono almeno 11 calciatori.');break;}
      const gk=L.assign.find(p=>p&&(mode()==='classic'?p.r==='P':eligible(p).includes('Por')));const ds=L.assign.filter(p=>p&&p!==gk&&isDef(p)).slice(0,5);
      const mv=p=>p&&p.st&&p.st.mv?String(Math.round(p.st.mv*100)/100).replace('.',','):'';ui.gk=mv(gk);ui.dv=[0,1,2,3,4].map(i=>mv(ds[i]));render();break;}
    case 'sim-clear':ui.gk='';ui.dv=['','','','',''];render();break;
    case 'inj-paste':{const txt=($('#injPaste')||{}).value||'';ui.injText=txt;const list=parseInjText(txt);
      if(!list.length){ui.injErr='Incolla almeno un calciatore, uno per riga.';render();break;}
      ui.injErr='';ui.injImp=injPrepare(list,'elenco incollato');render();window.scrollTo(0,0);break;}
    case 'inj-apply':await injApply(t.dataset.mode);break;
    case 'inj-cancel':ui.injImp=null;render();break;
    case 'sync-now':{const cfg=window.TACTIQ_CONFIG||{};ui.syncing=true;render();
      try{const {data}=await SB.auth.getSession();const r=await fetch(cfg.supabaseUrl+'/functions/v1/tactiq-aggiorna',{method:'POST',headers:{'Authorization':'Bearer '+(data.session&&data.session.access_token),'apikey':cfg.supabaseKey,'Content-Type':'application/json'},body:'{}'});
        const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error(j.errore||('errore '+r.status));
        await loadShared();await loadCal();EXC.clear();toast(`Aggiornato: ${j.partiteConRisultato} risultati, ${j.marcatori} marcatori`);}
      catch(err){toast('Aggiornamento non riuscito: '+(err.message||'controlla la configurazione della funzione su Supabase'));}
      ui.syncing=false;render();break;}
    case 'stats-reload':ui.stats=null;ui.gstats=null;render();break;
    case 'edit-inj':openInj(id);break;
    case 'save-inj':saveInj(id);break;
    case 'cal-g':ui.calG=+t.dataset.n;render();break;
    case 'set-result':openResult(+t.dataset.g,t.dataset.h);break;
    case 'save-result':{const g=+t.dataset.g,h=t.dataset.h;const hs=parseInt($('#hs').value,10),as=parseInt($('#as').value,10);
      let cal=null;try{const x=await withTimeout(CAP.db.doc(CALP).get(),10000);if(x.exists)cal=clone(x.data());}catch(err){}
      if(!cal||!cal.giornate)cal=clone(D.cal);const gg=cal.giornate.find(x=>x.n===g),m=gg&&gg.matches.find(x=>x.h===h);
      if(!m){toast('Questa partita non è più nel calendario: riapri la pagina.');break;}
      if(isNaN(hs)||isNaN(as)){if(m.hs!=null||m.as!=null){delete m.hs;delete m.as;delete m.manual;}}else if(m.hs!==hs||m.as!==as){m.hs=hs;m.as=as;m.manual=true;}
      const dt=$('#mDate').value,ti=$('#mTime').value;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)||!/^\d{2}:\d{2}/.test(ti)){$('#mErr').textContent='Indica data e ora della partita.';break;}
      const iso=`${dt}T${ti.slice(0,5)}:00${romeOffset(dt,ti)}`,tb=!!$('#mTbc').checked;
      /* Data o orario cambiati a mano: si ricordano la data ufficiale (od) e se il suo orario era da confermare (otbc) e si segna la partita (dman), così l'aggiornamento orario non li riscrive. */
      const offD=m.dman&&m.od?m.od:m.d,offT=m.dman?!!m.otbc:!!m.tbc;
      if(kick({d:iso})===kick({d:offD})&&tb===offT){m.d=offD;delete m.dman;delete m.od;delete m.otbc;}
      else if(kick({d:iso})!==kick(m)||tb!==!!m.tbc){if(!m.dman){m.od=m.d;if(m.tbc)m.otbc=true;}if(kick({d:iso})!==kick(m))m.d=iso;m.dman=true;}
      if(tb)m.tbc=true;else delete m.tbc;
      cal.updated=new Date().toLocaleDateString('it-IT');
      try{await CAP.db.doc(CALP).set(cal);D.cal=cal;EXC.clear();closeSheet();toast('Partita aggiornata');render();}catch(err){toast('Non hai i permessi per modificare il calendario.');}break;}
    case 'date-official':{const g=+t.dataset.g,h=t.dataset.h;
      let cal=null;try{const x=await withTimeout(CAP.db.doc(CALP).get(),10000);if(x.exists)cal=clone(x.data());}catch(err){}
      if(!cal||!cal.giornate)cal=clone(D.cal);const gg=cal.giornate.find(x=>x.n===g),m=gg&&gg.matches.find(x=>x.h===h);
      if(!m){toast('Questa partita non è più nel calendario: riapri la pagina.');break;}
      if(m.od)m.d=m.od;if(m.otbc)m.tbc=true;else delete m.tbc;delete m.dman;delete m.od;delete m.otbc;
      try{await CAP.db.doc(CALP).set(cal);D.cal=cal;EXC.clear();closeSheet();toast('Ripristinata la data ufficiale');render();}catch(err){toast('Non hai i permessi per modificare il calendario.');}break;}
    case 'export':{const data=JSON.stringify({app:'TACTIQ',v:2,profile:D.profile,teams:D.teams,listone:D.listone&&D.listone.shared?undefined:D.listone});
      const dl=CAP.downloads||(window.claude&&window.claude.use?await window.claude.use('downloads'):null);CAP.downloads=dl;
      if(dl){try{await dl.save({filename:'tactiq-backup.json',data});toast('Backup pronto');}catch(err){toast('Download annullato.');}}
      else{ui.bk=data;let saved=false;
        if(!isNativeApp()){try{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.href=u;a.download='tactiq-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);saved=true;}catch(e){}}
        openSheet(`<h2>Esporta backup</h2><p class="muted">${saved?'Il file tactiq-backup.json è stato scaricato. Se non lo trovi, puoi anche copiare il backup da qui.':'Copia il backup e conservalo, per esempio in una nota o in un’email a te stesso: potrai incollarlo con Importa backup.'}</p><div class="row"><button class="btn" data-act="bk-copy">Copia il backup</button>${navigator.share?'<button class="btn alt" data-act="bk-share">Condividi</button>':''}</div><textarea readonly style="margin-top:10px" aria-label="Testo del backup">${esc(data)}</textarea>`);}break;}
    case 'bk-copy':{let ok=false;try{await navigator.clipboard.writeText(ui.bk||'');ok=true;}catch(e){const ta=$('#sheetBody textarea');if(ta&&ta.select){try{ta.focus();ta.select();ok=document.execCommand('copy');}catch(_){}}}
      toast(ok?'Backup copiato: incollalo dove vuoi conservarlo':'Non riesco a copiare: tieni premuto sul testo e scegli Seleziona tutto, poi Copia.');break;}
    case 'bk-share':try{await navigator.share({title:'Backup di TACTIQ',text:ui.bk||''});}catch(e){}break;
    case 'import-backup':openSheet(`<h2>Importa backup</h2><p class="muted">Incolla il testo del backup oppure scegli il file. Sostituisce i dati attuali.</p><label class="file"><strong>Scegli il file di backup</strong><input type="file" accept=".json,.txt" data-file="backup"></label><label class="f" for="bkIn">Oppure incolla qui</label><textarea id="bkIn"></textarea><p class="err" id="bkErr" aria-live="polite"></p><button class="btn block" data-act="do-import">Importa</button>`);break;
    case 'do-import':await doImport($('#bkIn').value);break;
    case 'logout':if(unsaved()&&ui.arm!=='logout'){ui.arm='logout';toast('Hai modifiche non ancora salvate: tocca di nuovo Esci per uscire comunque.');break;}ui.arm=null;await signOutAll();go('login');break;
    case 'wipe':{if(MODE==='db'&&IS_OWNER){toast('Sei l’amministratore: il tuo account non si elimina dall’app, altrimenti TACTIQ resterebbe senza nessuno che lo aggiorna.');break;}
      if(ui.arm!=='wipe'){ui.arm='wipe';render();break;}ui.arm=null;
      if(MODE==='db'&&SB){t.disabled=true;try{await SB.rpc('tactiq_score_del');}catch(e){}const {data,error}=await SB.rpc('tactiq_delete_me');
        if(error&&!/could not find|does not exist|PGRST202/i.test(String(error.message||'')+' '+(error.code||''))){t.disabled=false;toast('Eliminazione non riuscita: controlla la connessione e riprova.');render();break;}
        if(!error&&data==='ok'){await signOutAll();toast('Account e dati eliminati');go('login');break;}
        /* Funzione non ancora installata su Supabase: si cancellano almeno i dati, e lo si dice chiaramente. */
        let failed=false;for(const k of ['profile','listone','teams']){try{await ref(k).delete();}catch(e){failed=true;}}
        if(failed){t.disabled=false;toast('Eliminazione non riuscita: controlla la connessione e riprova.');render();break;}
        D.profile=null;D.teams={list:[],active:null};await signOutAll();toast('Dati eliminati. Per cancellare anche l’email registrata scrivi all’amministratore.');go('login');break;}
      await deleteAll();await signOutAll();toast('Dati eliminati');go('login');break;}
  }
});
async function doImport(text){
  try{const o=JSON.parse(text);if(!o||o.app!=='TACTIQ'||!o.teams||!Array.isArray(o.teams.list))throw 0;
    const tm=fixTeams(o.teams);if(o.teams.list.length&&!tm.list.length)throw 0;
    if(o.profile&&typeof o.profile==='object'&&o.profile.nick){deepClean(o.profile);o.profile.nick=String(o.profile.nick).slice(0,30);if(!['dark','light','auto'].includes(o.profile.theme))o.profile.theme='dark';
      const g=o.profile.g;if(g&&typeof g==='object'){if(g.best&&typeof g.best==='object'){for(const k of Object.keys(g.best))if(!isFinite(+g.best[k]))delete g.best[k];else g.best[k]=+g.best[k];}else delete g.best;['giri','rigW'].forEach(k=>{if(g[k]!=null)g[k]=+g[k]||0;});if(g.n!=null){const n={};if(typeof g.n==='object'&&!Array.isArray(g.n))for(const k of Object.keys(g.n))if(/^g-[a-z0-9]{1,20}$/.test(k)&&+g.n[k]>0)n[k]=Math.min(99999,Math.floor(+g.n[k]));g.n=n;}}else delete o.profile.g;
      D.profile=o.profile;}D.teams=tm;
    if(o.listone&&Array.isArray(o.listone.players)&&!(D.listone&&D.listone.shared))D.listone=o.listone;EXC.clear();LMAP=null;
    await Promise.all([saveDoc('profile'),saveDoc('teams')].concat(D.listone&&D.listone.shared?[]:[saveDoc('listone')]));closeSheet();toast('Backup importato');ui.loggedOut=false;go(D.profile?(team()?'dashboard':'aggiungi'):'registrazione');}
  catch(_){const el=$('#bkErr');if(el)el.textContent='Questo non è un backup di TACTIQ valido.';}
}
let nickT=null;
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='rq'){ui.q=t.value;renderRList();}
  else if(t.id==='mq'){ui.mq=t.value;renderMRes();}
  else if(t.id==='lq'){ui.lq=t.value;renderLRes();}
  else if(t.id==='iq'){ui.iq=t.value;renderIRes();}
  else if(t.id==='gq'){ui.gq=t.value;renderGRes();}
  else if(t.id==='bq'){ui.bq=t.value;renderBRes();}
  else if(t.id==='tq'){ui.tq=t.value;renderTRes();}
  else if(t.id==='cq'){ui.cq=t.value;renderCRes();}
  else if(t.id==='gcs'){if(ui.gm)ui.gm.v=+t.value;const o=$('#gcv');if(o)o.textContent=t.value;}
  else if(t.id==='injPaste'){ui.injText=t.value;}
  else if(t.id==='lmax'){ui.lmax=t.value;renderLRes();}
  else if(t.id==='gk'){ui.gk=t.value;updateMod();}
  else if(t.dataset.dv!=null){ui.dv[+t.dataset.dv]=t.value;updateMod();}
  else if(t.id==='nickEdit'){const v=t.value.trim();if(v){D.profile.nick=v;clearTimeout(nickT);nickT=setTimeout(()=>saveDoc('profile'),700);}}
});
document.addEventListener('change',async e=>{const t=e.target;const tm=team();
  if(t.dataset.file){if(t.dataset.file==='backup'){const f=t.files[0];if(f)doImport(await f.text());return;}handleFile(t);return;}
  if(t.dataset.act==='set-status'){const en=tm.roster.find(x=>x.pid===ui.pid);if(en){en.status=t.value;EXC.clear();await saveDoc('teams');toast(t.value==='auto'?'Disponibilità automatica dal bollettino':`Disponibilità: ${(STATUS[t.value]||'disponibile').toLowerCase()}`);render();}return;}
  if(t.dataset.act==='theme'){D.profile.theme=t.value;saveDoc('profile');applyTheme();return;}
  if(t.id==='modSel'){tm.tactic={module:t.value,overrides:{}};await saveDoc('teams');render();}
  else if(t.id==='gSel'||t.id==='gSel2'){ui.giornata=+t.value;EXC.clear();render();}
  else if(t.id==='cmpA'){ui.cmpA=t.value;render();}
  else if(t.id==='cmpB'){ui.cmpB=t.value;render();}
  else if(t.id==='lteam'){ui.lteam=t.value;renderLRes();}
  else if(t.id==='lsort'){ui.lsort=t.value;renderLRes();}
  else if(t.id==='statSel'){ui.statPid=t.value;render();}
  else if(t.dataset.actual){const l=(tm.lineups||[]).find(x=>x.g===+t.dataset.actual);const v=num(t.value);if(l){l.actual=isNaN(v)?null:v;await saveDoc('teams');render();}}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheetWrap').hidden)closeSheet();else if(ui.view==='g-serpentina'&&ui.gm&&ui.gm.k==='serp'&&ui.gm.on&&!ui.gm.done&&/^Arrow(Left|Right|Up|Down)$/.test(e.key)){ui.gm.keys[e.key]=true;e.preventDefault();}});
document.addEventListener('keyup',e=>{const M=ui.gm;if(M&&M.k==='serp'&&M.keys)delete M.keys[e.key];});
/* Serpentina: il dito trascinato sul campo sposta il calciatore dello stesso tratto, in ogni direzione; le frecce a schermo valgono finché restano premute. */
document.addEventListener('pointerdown',e=>{const M=ui.gm;if(!M||M.k!=='serp'||!M.on||M.done)return;const t=e.target&&e.target.closest?e.target:null;if(!t)return;
  const b=t.closest('[data-spd]');if(b){const d=b.dataset.spd;M.kx=d==='l'?-1:d==='r'?1:0;M.ky=d==='u'?-1:d==='d'?1:0;if(e.cancelable)e.preventDefault();return;}
  const cv=t.closest('#spC');if(!cv)return;const r=cv.getBoundingClientRect();M.drag={id:e.pointerId,x:e.clientX,y:e.clientY,k:300/(r.width||300)};M.tx=M.x;M.ty=M.y;if(e.cancelable)e.preventDefault();});
document.addEventListener('pointermove',e=>{const M=ui.gm;if(!M||M.k!=='serp'||!M.on||M.done)return;const d=M.drag;if(!d||d.id!==e.pointerId)return;M.tx+=(e.clientX-d.x)*d.k;M.ty+=(e.clientY-d.y)*d.k;d.x=e.clientX;d.y=e.clientY;});
{const up=e=>{const M=ui.gm;if(!M||M.k!=='serp')return;if(M.drag&&(!e||M.drag.id===e.pointerId))M.drag=null;M.kx=0;M.ky=0;};document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);window.addEventListener('blur',()=>spStop(ui.gm));}
/* Palleggi e Torello: un tocco sul campo vale dove cade il dito. Nel Torello si passa anche con i tasti da 1 a 5. */
document.addEventListener('pointerdown',e=>{const M=ui.gm;if(!M||!M.on||M.done||(M.k!=='pal'&&M.k!=='tor'))return;const t=e.target&&e.target.closest?e.target:null,cv=t&&t.closest(M.k==='pal'?'#pgC':'#toC');if(!cv)return;
  fxWake();const p=gPoint(cv,e,M.k==='pal'?PGH:TOH);if(e.cancelable)e.preventDefault();
  if(M.k==='pal'){pgKick(M,p.x,p.y,Math.random);return;}
  let best=-1,bd=46*46;TOP.forEach((q,i)=>{const d=(q.x-p.x)*(q.x-p.x)+(q.y-p.y)*(q.y-p.y);if(i!==M.h&&d<bd){bd=d;best=i;}});if(best>=0)toPass(M,best);});
document.addEventListener('keydown',e=>{const M=ui.gm;if(!M||!M.on||M.done)return;
  if(M.k==='tor'&&ui.view==='g-torello'&&/^[1-5]$/.test(e.key)){toPass(M,+e.key-1);e.preventDefault();}});
/* Toccare «Mostra» non deve togliere il cursore dal campo password (sul telefono chiuderebbe la tastiera). */
document.addEventListener('mousedown',e=>{if(e.target.closest&&e.target.closest('.pwb'))e.preventDefault();});

/* ===================== Navigazione ===================== */
const VIEWS={login:vLogin,registrazione:vRegistrazione,recupero:vRecupero,privacy:vPrivacy,termini:vTermini,dashboard:vDashboard,squadre:vSquadre,aggiungi:vAggiungi,lega:vLega,collega:vCollega,importato:vImportato,squadra:vSquadra,
  tattica:vTattica,chigioca:vChiGioca,analisi:vAnalisi,formazione:vFormazione,confronto:vConfronto,rosa:vRosa,calciatore:vCalciatore,mercato:vMercato,listone:vListone,
  statistiche:vStatistiche,'stat-individuali':vStatInd,'stat-squadra':vStatSq,modificatore:vModificatore,simulazione:vModificatore,altro:vAltro,calendario:vCalendario,account:vAccount,indisponibili:vIndisponibili,guida:vGuida,admin:vAdmin,'admin-stats':vAdminStats,
  gioca:vGioca,'g-giorno':vGGiorno,'g-vf':vGVf,'g-pron':vGPron,'g-piu':vGPiu,'g-costa':vGCosta,'g-intruso':vGIntruso,'g-squadra':vGSquadra,'g-rigori':vGRigori,
  'g-ordine':vGOrdine,'g-top5':vGTop5,'g-partite':vGPartite,'g-storia':vGStoria,'g-punizione':vGPunizione,'g-memory':vGMemory,'g-lettere':vGLettere,'g-incroci':vGIncroci,'g-manca':vGManca,'g-serpentina':vGSerpentina,'g-palleggi':vGPalleggi,'g-torello':vGTorello};
const TABOF={dashboard:'dashboard',calendario:'statistiche',tattica:'tattica',chigioca:'tattica',analisi:'tattica',formazione:'tattica',confronto:'tattica',modificatore:'tattica',simulazione:'tattica',
  rosa:'rosa',calciatore:'rosa',mercato:'rosa',statistiche:'statistiche','stat-individuali':'statistiche','stat-squadra':'statistiche',
  gioca:'gioca','g-giorno':'gioca','g-vf':'gioca','g-pron':'gioca','g-piu':'gioca','g-costa':'gioca','g-intruso':'gioca','g-squadra':'gioca','g-rigori':'gioca',
  'g-ordine':'gioca','g-top5':'gioca','g-partite':'gioca','g-storia':'gioca','g-punizione':'gioca','g-memory':'gioca','g-lettere':'gioca','g-incroci':'gioca','g-manca':'gioca','g-serpentina':'gioca','g-palleggi':'gioca','g-torello':'gioca'};
const PUBLIC=['login','registrazione','recupero'],NOTEAM=['aggiungi','lega','listone','altro','account','calendario','squadre','indisponibili','admin','admin-stats','gioca','g-giorno','g-vf','g-pron','g-piu','g-costa','g-intruso','g-squadra','g-rigori','g-ordine','g-top5','g-partite','g-storia','g-punizione','g-memory','g-lettere','g-incroci','g-manca','g-serpentina','g-palleggi','g-torello'];
/* Il tema «Automatico» non c'è più: chi lo aveva tiene quello che il suo telefono stava mostrando. */
function applyTheme(){let th=(D.profile&&D.profile.theme)||'dark';
  if(th!=='dark'&&th!=='light'){let chiaro=false;try{chiaro=!!matchMedia('(prefers-color-scheme: light)').matches;}catch(e){}th=chiaro?'light':'dark';if(D.profile)D.profile.theme=th;}
  document.documentElement.setAttribute('data-theme',th);}
function gate(v){if(GALIAS[v])v=GALIAS[v];if(!VIEWS[v])v=D.profile&&!ui.loggedOut?'dashboard':'login';if(v==='guida'||v==='privacy'||v==='termini')return v;
  if(UID&&!D.profile)return 'registrazione';
  if(!D.profile||ui.loggedOut)return PUBLIC.includes(v)?v:'login';
  if(v==='registrazione'||v==='login')return v;
  if(!team()&&!NOTEAM.includes(v))return 'aggiungi';
  if(v==='lega'&&!ui.editLeague&&!ui.wiz&&team())return 'aggiungi';
  return v;}
function render(){
  applyTheme();const v=ui.view;const t=team();
  const showTabs=!!(D.profile&&!ui.loggedOut&&t&&!PUBLIC.includes(v));
  $('#tabbar').hidden=!showTabs;document.body.classList.toggle('notabs',!showTabs);
  const pill=$('#teamPill');pill.hidden=!showTabs;if(t)pill.textContent=`${t.name||''}, ${t.league&&t.league.mode==='mantra'?'Mantra':'Classic'}`;
  document.querySelectorAll('.tab').forEach(a=>{const on=(TABOF[v]||'altro')===a.dataset.tab;if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  let html;try{html=VIEWS[v]();}catch(err){try{console.error(err);}catch(_){}html=crashView(v,err);}
  document.body.classList.toggle('has-upd',!!ui.update);remSoon();
  $('#app').innerHTML=(ui.update&&!PUBLIC.includes(v)&&v.indexOf('g-')!==0?updBar():'')+html;setSync();
  try{if(v==='g-giorno')renderGRes();if(v==='g-top5')renderTRes();if(v==='g-manca')renderCRes();if(v==='g-incroci')renderBRes();if(v==='rosa')renderRList();if(v==='mercato')renderMRes();if(v==='listone')renderLRes();if(v==='simulazione'||v==='modificatore')updateMod();}catch(err){}
  /* Con tutta la stagione in calendario le giornate sono tante: porta in vista quella selezionata. */
  if(v==='calendario'){const c=document.querySelector('.chips .chip[aria-pressed="true"]'),b=c&&c.parentNode;
    if(b&&c.getBoundingClientRect){const rc=c.getBoundingClientRect(),rb2=b.getBoundingClientRect();b.scrollLeft+=rc.left-rb2.left-(rb2.width-rc.width)/2;}}
}
function crashView(v,err){ui.lastErr=(v+': '+String(err&&err.message||err)).slice(0,140);return `<h1>Questa schermata non si apre</h1><div class="panel"><p>C’è un dato che TACTIQ non riesce a leggere. I tuoi dati non sono persi: prova questi passi, nell’ordine.</p>
  <div class="row"><button class="btn" data-act="crash-reload">Ricarica i dati</button>${v!=='dashboard'?'<a class="btn alt" href="#dashboard">Vai alla Dashboard</a>':''}</div>
  <div class="row"><button class="btn alt" data-act="export">Salva una copia dei dati</button><button class="btn alt" data-act="logout">Esci e rientra</button></div>
  <div class="row"><button class="btn alt" data-act="report">Segnala il problema</button></div>
  <p class="small muted">Se continua, manda questo dettaglio all’amministratore: ${esc(v)}, ${esc(String(err&&err.message||err).slice(0,140))}</p></div>`;}
function route(){
  if(MODE==='loading'||MODE==='error')return;
  if(ui.dataErr){dataErrShow();return;}
  const want=location.hash.slice(1)||'';const v=gate(want);
  if(v!==want){history.replaceState(null,'','#'+v);}
  const changed=v!==ui.view;
  /* Lasciando un gioco a tempo si ferma il suo orologio; lasciando un gioco a round la partita in corso si chiude. */
  if(changed&&ui.gm&&v.indexOf('g-')!==0){clearTimeout(ui.gm.tm);ui.gm.tm0=false;if(ui.gm.k!=='rig')ui.gm=null;else if(ui.gm.last&&!ui.gm.over)rigSettle(ui.gm);}
  if(changed)gSeen(v);
  if(changed&&ui.update)setTimeout(updSheet,0);
  if(changed&&v==='dashboard')ui.giornata=null;
  if(changed&&v!=='guida'){ui.gsec=null;ui.gfrom=null;}
  if(changed){ui.rcNew=null;if(v==='admin')ui.reports=undefined;}
  ui.view=v;if(changed){ui.arm=null;if(v!=='lega'&&v!=='collega'&&v!=='importato')ui.wiz=v==='aggiungi'?null:ui.wiz;}
  if(!$('#sheetWrap').hidden)closeSheet();render();if(changed)window.scrollTo(0,0);
  /* Guida aperta da un «?»: si porta in vista l'argomento chiesto, dopo che la pagina è tornata in cima. */
  if(v==='guida'&&ui.gscroll){ui.gscroll=false;try{const el=[...document.querySelectorAll('details[data-gs]')].find(x=>x.dataset&&x.dataset.gs===ui.gsec);if(el&&el.scrollIntoView)el.scrollIntoView({block:'start'});}catch(e){}}
}
window.addEventListener('hashchange',route);

/* ===================== Avvio ===================== */
async function loadCalData(){
  try{let p=calPath(SEASON);const s=await withTimeout(CAP.db.doc(p).get(),10000);let c=s.exists?clone(s.data()):null;
    /* Se il calendario della stagione nuova non c'è ancora (o è vuoto), si resta su quello della stagione precedente. */
    if(!(c&&c.giornate&&c.giornate.length)){const p0=calPath(SEASON-1),s0=await withTimeout(CAP.db.doc(p0).get(),10000);if(s0.exists){const c0=clone(s0.data());if(c0&&c0.giornate&&c0.giornate.length){p=p0;c=c0;}}}
    CALP=p;D.cal=c;CAL_STATE=D.cal?'ok':'none';}catch(e){if(!D.cal)CAL_STATE='none';}
  try{const c=await withTimeout(CAP.db.doc('calendario/classifica').get(),10000);D.classifica=c.exists?clone(c.data()):null;}catch(e){}
}
async function loadCal(){
  if(!CAP.db){CAL_STATE='none';render();return;}
  await loadCalData();cacheAll();
  EXC.clear();STR=null;const a=document.activeElement;if(!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')))render();
}
let ACC_EMAIL='';
function authErr(m){const e=$('#authErr');if(e)e.textContent=m;else toast(m);}
function itErr(e){const m=String(e&&e.message||'').toLowerCase();
  if(m.includes('invalid login'))return 'Email o password non corretti.';
  if(m.includes('database error saving new user')||m.includes('codice di invito'))return 'Per registrarti serve il codice d’invito giusto: chiedilo a chi ti ha invitato su TACTIQ.';
  if(m.includes('signups not allowed')||m.includes('signup is disabled'))return 'Le nuove registrazioni sono chiuse: scrivi all’amministratore di TACTIQ.';
  if(m.includes('already registered')||m.includes('already been registered'))return 'Esiste già un account con questa email: accedi oppure recupera la password.';
  if(m.includes('email not confirmed'))return 'Devi prima confermare l’email: apri il messaggio che ti abbiamo mandato.';
  if(m.includes('not authorized')||m.includes('sending')&&m.includes('email'))return 'L’invio delle email non è attivo per questo indirizzo: chiedi una password provvisoria all’amministratore.';
  if(m.includes('different from the old'))return 'La nuova password deve essere diversa da quella attuale.';
  if(m.includes('password'))return `La password deve avere almeno ${PASS_MIN} caratteri.`;
  if(m.includes('rate')||m.includes('too many'))return 'Troppi tentativi ravvicinati: riprova tra qualche minuto.';
  if(m.includes('fetch')||m.includes('network'))return 'Connessione assente: controlla internet e riprova.';
  return 'Operazione non riuscita: '+(e&&e.message||'errore sconosciuto');}
function makeDb(){return {doc(path){return {
  async get(){const {data,error}=await SB.from('docs').select('data').eq('path',path).maybeSingle();if(error)throw {code:'db',message:error.message};return {exists:!!data,data:()=>data?data.data:undefined};},
  async set(obj){const {error}=await SB.from('docs').upsert({path,data:obj,updated_at:new Date().toISOString()});if(error)throw {code:'db',message:error.message};},
  async delete(){const {error}=await SB.from('docs').delete().eq('path',path);if(error)throw {code:'db',message:error.message};}}}};}
/* Accesso valido, ma dati irraggiungibili e nessuna copia sul telefono: lo si dice e si offre di riprovare,
   invece di mostrare «Completa il profilo» come se l'account fosse nuovo. */
function dataErrShow(){$('#tabbar').hidden=true;document.body.classList.add('notabs');$('#teamPill').hidden=true;
  $('#app').innerHTML=`<div class="loading"><div><h2>Dati non raggiungibili</h2><p>Non riesco a caricare i tuoi dati: controlla la connessione. Rosa, leghe e formazioni sono al sicuro.</p><div class="row" style="justify-content:center;margin-top:12px"><button class="btn" data-act="data-retry">Riprova</button><button class="btn alt" data-act="logout">Esci</button></div></div></div>`;}
async function dataRetry(){const se=ui.dataErr;if(!se||ui.dataBusy)return;ui.dataBusy=true;try{if(await afterAuth(se))route();}finally{ui.dataBusy=false;}}
async function afterAuth(session){
  if(!session)return false;ui.dataErr=null;UID=session.user.id;ACC_EMAIL=session.user.email||'';MODE='db';ui.loggedOut=false;
  try{const ad=await SB.from('admins').select('user_id').eq('user_id',UID).maybeSingle();IS_OWNER=!!(ad.data);}catch(e){IS_OWNER=false;}
  ui.rc=undefined;ui.rcNew=null;ui.reports=undefined;ui.grp=undefined;ui.board=null;rcLoad();repProbe();
  try{const r=await Promise.all(['profile','teams'].map(loadDoc));applyDoc('profile',r[0]);applyDoc('teams',r[1]);ui.offline=false;applyPending();}
  catch(e){if(useCache(session.user.id)){setSync();return true;}
    ui.dataErr=session;dataErrShow();return false;}
  if(SB){try{const m=await sharedVersions();SHARED.forEach(p=>{SVER[p]=m[p]||null;});lastRefresh=Date.now();}catch(e){}}
  try{await loadShared();}catch(e){}
  if(migrateRosters())saveDoc('teams');retrySaves();setSync();
  {const today=new Date().toISOString().slice(0,10);if(D.profile&&D.profile.seen!==today){D.profile.seen=today;saveDoc('profile');}}
  LMAP=null;EXC.clear();STR=null;loadCal();return true;}
/* La sessione non vale più (scaduta, oppure la password è stata cambiata): si torna all'accesso senza perdere le modifiche in attesa. */
function sessionLost(){if(!UID||ui.leaving)return;ui.dataErr=null;ui.rc=undefined;ui.rcNew=null;ui.weakPw=false;ui.reports=undefined;ui.grp=undefined;ui.board=null;UID=null;IS_OWNER=false;ACC_EMAIL='';ui.offline=false;LS.del('tactiq-last');for(const k in SAVE)delete SAVE[k];for(const k in VER)delete VER[k];
  D.profile=null;D.teams={list:[],active:null};LMAP=null;EXC.clear();ui.notice='';ui.loggedOut=true;
  ui.authMsg='La sessione è scaduta: accedi di nuovo. Se l’amministratore ti ha dato una password provvisoria, usa quella.';setSync();if(!$('#sheetWrap').hidden)closeSheet();go('login');}
async function signOutAll(){const was=UID;ui.leaving=true;try{const r=await SB.auth.signOut();if(r&&r.error)throw r.error;}catch(e){try{Object.keys(localStorage).filter(k=>/^sb-.+-auth-token/.test(k)).forEach(k=>localStorage.removeItem(k));}catch(_){}}ui.leaving=false;ui.grp=undefined;ui.board=null;ui.rc=undefined;ui.rcNew=null;ui.weakPw=false;ui.reports=undefined;forgetLocal(was);ui.offline=false;ui.notice='';setSync();UID=null;IS_OWNER=false;ACC_EMAIL='';
  D.profile=null;D.teams={list:[],active:null};D.listone=null;D.stato=null;D.forma=null;LMAP=null;EXC.clear();}
/* App installata (Android) oppure web app aperta dal browser o dalla schermata Home (iPhone). */
function isNativeApp(){const c=window.Capacitor;return !!(c&&c.isNativePlatform&&c.isNativePlatform());}
function iosHint(){const ua=navigator.userAgent||'';const ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!ios||isNativeApp()||navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches))return '';
  return `<div class="note"><strong>Installa TACTIQ sul tuo iPhone.</strong> Apri questa pagina in Safari, tocca il pulsante Condividi e scegli «Aggiungi alla schermata Home». Poi apri TACTIQ dalla nuova icona e accedi da lì.</div>`;}
/* L'avviso con il nuovo APK serve solo all'app Android: la web app si aggiorna da sola a ogni apertura. */
let updAt=0;const UPD_EVERY=3*3600e3;
/* Nella versione per gli store (store:true in config.js) gli aggiornamenti li porta lo store: niente avviso e niente download da GitHub. */
async function checkUpdate(){if(!isNativeApp())return checkWebUpdate();if((window.TACTIQ_CONFIG||{}).store)return;const repo=(window.TACTIQ_CONFIG||{}).githubRepo,cur=window.TACTIQ_VERSION;if(!repo||!cur||cur==='sviluppo')return;
  if(Date.now()-updAt<UPD_EVERY)return; /* si ricontrolla quando l'app torna in primo piano, al massimo ogni tre ore */
  updAt=Date.now();const soon=()=>{updAt=Date.now()-UPD_EVERY+10*60e3;}; /* se non riesce, riprova dopo dieci minuti */
  try{const r=await fetch('https://api.github.com/repos/'+repo+'/releases/latest');if(!r.ok){soon();return;}const j=await r.json();
    const n=x=>parseInt(String(x||'').split('.').pop(),10)||0;
    if(n(j.tag_name)>n(cur)&&!(ui.update&&ui.update.tag===j.tag_name)){const a=(j.assets||[]).find(x=>/\.apk$/i.test(x.name));ui.update={tag:j.tag_name,url:a?a.browser_download_url:j.html_url};softRender();updSheet();}}catch(e){soon();}}
/* Web app (iPhone e browser): tornando dallo sfondo la pagina non si ricarica da sola. Si rilegge il numero di versione pubblicato
   e, se è cambiato, compare la barra con «Ricarica». */
async function checkWebUpdate(){const cur=window.TACTIQ_VERSION;if(!cur||cur==='sviluppo'||(ui.update&&ui.update.web))return;
  if(Date.now()-updAt<30*60e3)return;updAt=Date.now();
  try{const r=await fetch('version.js?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const m=/TACTIQ_VERSION\s*=\s*'([^']+)'/.exec(await r.text());
    if(m&&m[1]!==cur&&m[1]!=='sviluppo'){ui.update={tag:m[1],web:true};softRender();}}catch(e){}}
/* La nuova versione si deve notare: una barra verde in cima a ogni pagina, un pallino sulla voce «Altro»
   e, una volta sola per versione, una scheda che spiega cosa fare. */
const updNum=()=>String(ui.update&&ui.update.tag||'').replace(/^v/i,'');
function updBar(){const u=ui.update;if(!u)return '';return u.web?`<div class="updbar" role="status"><span>È uscita una versione nuova di TACTIQ.</span><a href="#" data-act="reload">Ricarica</a></div>`:`<div class="updbar" role="status"><span>È uscita la versione ${esc(updNum())} di TACTIQ.</span><a href="${esc(u.url)}">Aggiorna</a></div>`;}
const typingNow=()=>{const a=document.activeElement;return !!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'));};
function updSheet(){const u=ui.update;if(!u||u.web||typingNow()||PUBLIC.includes(ui.view)||String(ui.view||'').indexOf('g-')===0||!$('#sheetWrap').hidden)return;
  let seen='';try{seen=localStorage.getItem('tactiq-upd')||'';}catch(e){}if(seen===u.tag)return;try{localStorage.setItem('tactiq-upd',u.tag);}catch(e){}
  openSheet(`<h2>È uscita una nuova versione</h2><p>La versione <strong>${esc(updNum())}</strong> di TACTIQ è pronta da installare. Tu hai la ${esc(window.TACTIQ_VERSION||'')}.</p>
  <ol style="margin:8px 0;padding-left:20px"><li>Tocca <strong>Scarica l’aggiornamento</strong>.</li><li>Apri il file scaricato e scegli <strong>Installa</strong> o <strong>Aggiorna</strong>.</li></ol>
  <p class="small muted">Rosa, leghe e formazioni restano al loro posto. Finché non aggiorni, in cima alle pagine resta l’avviso verde.</p>
  <a class="btn block" href="${esc(u.url)}">Scarica l’aggiornamento</a><button class="btn alt block" data-act="close-sheet" style="margin-top:8px">Più tardi</button>`);}
async function boot(){
  /* Tocco sul promemoria: si apre la formazione. Se l'app era chiusa, l'evento resta in attesa finché non c'è chi lo ascolta. */
  try{if(isNativeApp()&&window.Capacitor.addListener)window.Capacitor.addListener('LocalNotifications','localNotificationActionPerformed',()=>{location.hash='formazione';});}catch(e){}
  const cfg=window.TACTIQ_CONFIG||{};MODE='db';D.teams={list:[],active:null};
  if(window.supabase&&cfg.supabaseUrl&&cfg.supabaseKey&&!/INCOLLA/.test(cfg.supabaseUrl+cfg.supabaseKey)){
    SB=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});CAP.db=makeDb();
    SB.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&UID&&!ui.leaving)setTimeout(sessionLost,0);});
    let se=null,serr=null;try{const {data,error}=await SB.auth.getSession();se=data&&data.session;serr=error||null;}catch(e){serr=e;}
    const netErr=e=>!!e&&(e.name==='AuthRetryableFetchError'||e.status===0||/fetch|network|rete|timeout|load failed/i.test(String(e.message||e)));
    if(se)await afterAuth(se);
    else{const last=LS.get('tactiq-last');if(last&&last.uid&&(!isOnline()||netErr(serr)))useCache(last.uid);}}
  setSync();route();checkUpdate();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){refreshAll(false);checkUpdate();}});
  window.addEventListener('online',()=>{if(ui.dataErr)dataRetry();else refreshAll(true);});window.addEventListener('offline',setSync);
  setInterval(()=>{if(document.visibilityState!=='hidden')refreshAll(false);},5*60000);
  window.addEventListener('unhandledrejection',e=>{try{console.error(e.reason);const x=e.reason;if(x&&x.code!=='timeout'&&x.code!=='conflict')ui.lastErr=String(x.message||x.code||x).slice(0,140);}catch(_){}});
  window.addEventListener('error',e=>{try{if(e&&e.message)ui.lastErr=String(e.message).slice(0,140);}catch(_){}});
  if('serviceWorker' in navigator&&!isNativeApp()&&/^https?:$/.test(location.protocol)){try{navigator.serviceWorker.register('sw.js').catch(()=>{});}catch(e){}}
}
boot();
