/* TACTIQ · base.js
   Le fondamenta: funzioni di servizio, regole di gioco, stato dell’app, archiviazione (telefono e Supabase),
   squadre, listone e calendario. Va caricato per primo.
   I file di js/ condividono gli stessi nomi: index.html li carica in quest’ordine:
   base, motore, schermate, altro, giochi, avvio. */
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-3);
const f1=n=>(n==null||isNaN(n))?'–':Number(n).toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1});
const f2=n=>(n==null||isNaN(n))?'–':Number(n).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
// Punti attesi in stile fantacalcio: arrotondati al mezzo punto più vicino (7,6 → 7,5; 7,8 → 8).
const h2=n=>Math.round(n*2)/2;
const fh=n=>(n==null||isNaN(n))?'–':h2(n).toLocaleString('it-IT',{minimumFractionDigits:0,maximumFractionDigits:1});
const pct=n=>(n==null||isNaN(n))?'–':Math.round(n*100)+'%';
const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return isNaN(x)?NaN:x;};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const clone=o=>JSON.parse(JSON.stringify(o));

/* ===================== Regole di gioco ===================== */
const ROLE={P:{n:'Portiere',pl:'Portieri'},D:{n:'Difensore',pl:'Difensori'},C:{n:'Centrocampista',pl:'Centrocampisti'},A:{n:'Attaccante',pl:'Attaccanti'}};
const ORDER=['P','D','C','A'];
const LIMITS={P:3,D:8,C:8,A:6};
const MROLES=['Por','Dc','Dd','Ds','B','E','M','C','T','W','A','Pc'];
const MDEF=['Dc','Dd','Ds','B'];
const C2M={P:['Por'],D:['Dc'],C:['C'],A:['A']};
const M2C={Por:'P',Dc:'D',Dd:'D',Ds:'D',B:'D',E:'C',M:'C',C:'C',T:'C',W:'C',A:'A',Pc:'A'};
const CLASSIC={'3-4-3':[3,4,3],'3-5-2':[3,5,2],'4-3-3':[4,3,3],'4-4-2':[4,4,2],'4-5-1':[4,5,1],'5-3-2':[5,3,2],'5-4-1':[5,4,1]};
const MANTRA={
  '3-4-3':{rows:[1,3,4,3],slots:[['Por'],['Dc'],['Dc'],['Dc'],['E'],['M','C'],['M','C'],['E'],['W','A'],['A','Pc'],['W','A']]},
  '3-4-1-2':{rows:[1,3,4,1,2],slots:[['Por'],['Dc'],['Dc'],['Dc'],['E'],['M','C'],['C'],['E'],['T'],['T','A'],['A','Pc']]},
  '3-5-2':{rows:[1,3,5,2],slots:[['Por'],['Dc'],['Dc'],['Dc'],['E','W'],['M','C'],['M'],['M','C'],['E','W'],['A','Pc'],['A','Pc']]},
  '4-3-3':{rows:[1,4,3,3],slots:[['Por'],['Dd'],['Dc'],['Dc'],['Ds'],['M','C'],['M'],['C'],['W','A'],['A','Pc'],['W','A']]},
  '4-4-2':{rows:[1,4,4,2],slots:[['Por'],['Dd'],['Dc'],['Dc'],['Ds'],['E','W'],['M','C'],['M','C'],['E','W'],['A','Pc'],['A','Pc']]},
  '4-2-3-1':{rows:[1,4,2,3,1],slots:[['Por'],['Dd'],['Dc'],['Dc'],['Ds'],['M','C'],['M','C'],['W','T'],['T'],['W','T'],['A','Pc']]}
};
const STATUS={ok:'Disponibile',dubbio:'In dubbio',infortunato:'Infortunato',squalificato:'Squalificato'};
const PSTATUS=[['auto','Automatico'],['disp','Disponibile'],['dubbio','In dubbio'],['infortunato','Infortunato'],['squalificato','Squalificato']];
const TEAMS={
  atalanta:['ATA','#1E71B8','#111111'],bologna:['BOL','#A21C26','#1A2F48'],cagliari:['CAG','#A6192E','#002350'],como:['COM','#1B3E6F','#FFFFFF'],
  fiorentina:['FIO','#5B2B82','#FFFFFF'],frosinone:['FRO','#FFD500','#0047AB'],genoa:['GEN','#A6192E','#1A2C5B'],inter:['INT','#0057B8','#111111'],
  juventus:['JUV','#111111','#FFFFFF'],lazio:['LAZ','#87CEEB','#0B2A5B'],lecce:['LEC','#FFD100','#D5001C'],milan:['MIL','#E30613','#111111'],
  monza:['MON','#E2001A','#FFFFFF'],napoli:['NAP','#12A0D7','#FFFFFF'],parma:['PAR','#FFD200','#1B3D8F'],roma:['ROM','#8E1F2F','#F0BC42'],
  sassuolo:['SAS','#00A651','#111111'],torino:['TOR','#8A1538','#FFFFFF'],udinese:['UDI','#111111','#FFFFFF'],venezia:['VEN','#F47920','#0E6B3B']
};
function teamInfo(name){const k=norm(name);const t=TEAMS[k]||Object.entries(TEAMS).find(([kk])=>k&&k.startsWith(kk))?.[1];
  return t?{code:t[0],c1:t[1],c2:t[2]}:{code:(String(name||'?').slice(0,3)||'?').toUpperCase(),c1:'#5A6B8C',c2:'#FFFFFF'};}

/* ===================== Stato ===================== */
const CAP={db:null,user:null,sample:null,downloads:null};
let UID=null, MODE='loading', IS_OWNER=false, SB=null;
const D={profile:null,listone:null,teams:null,cal:null,stato:null,forma:null,classifica:null,marcatori:null};
const ui={view:'login',pid:null,filter:'all',q:'',lq:'',lrole:'all',lteam:'',lmax:'',mq:'',mrole:'all',cmpA:'',cmpB:'',
  gk:'',dv:['','','','',''],arm:null,giornata:null,wiz:null,calG:null,statPid:'',importReport:null,editLeague:false};
let CAL_STATE='loading';
/* Lunghezza minima delle password scelte nell'app (chi ne ha già una più corta continua ad accedere). */
const PASS_MIN=8;
/* Stagione: l'anno in cui comincia il campionato. Di norma si ricava dalla data (da luglio vale l'anno nuovo, come nella
   funzione tactiq-aggiorna); in config.js si può fissare con "season". Il calendario sta in calendario/serie-a-AAAA-AA. */
const SEASON=(()=>{const c=+((window.TACTIQ_CONFIG||{}).season);if(c>=2000&&c<2100)return Math.floor(c);const d=new Date();return d.getUTCMonth()>=6?d.getUTCFullYear():d.getUTCFullYear()-1;})();
const calPath=y=>'calendario/serie-a-'+y+'-'+String((y+1)%100).padStart(2,'0');
let CALP=calPath(SEASON); /* il calendario in uso: a inizio stagione può essere ancora quello precedente */

/* ===================== Archiviazione ===================== */
function withTimeout(p,ms){return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout'}),ms))]);}
function ref(k){return CAP.db.doc('data/users/'+UID+'/'+k);}
const upath=k=>'data/users/'+UID+'/'+k;
const LS={get(k){try{const r=localStorage.getItem(k);return r?JSON.parse(r):null;}catch(e){return null;}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}},
  del(k){try{localStorage.removeItem(k);}catch(e){}}};
/* VER = versione sul server di ogni documento personale (la data del suo ultimo salvataggio).
   Si salva solo se sul server c'è ancora la versione che questo dispositivo ha letto: così telefono e computer
   aperti insieme non si cancellano le modifiche a vicenda. */
const VER={},SAVE={},SVER={};
const USERDOCS=['profile','teams'];
const SHARED=['listone/meta','listone/stato','listone/forma','listone/marcatori',calPath(SEASON),calPath(SEASON-1),'calendario/classifica'];
const isOnline=()=>typeof navigator==='undefined'||navigator.onLine!==false;
async function loadDoc(k){
  if(MODE==='db'){
    if(SB){const {data,error}=await withTimeout(SB.from('docs').select('data,updated_at').eq('path',upath(k)).maybeSingle(),10000);
      if(error)throw {code:'db',message:error.message};VER[k]=data?data.updated_at:null;return data?clone(data.data):null;}
    const x=await withTimeout(ref(k).get(),10000);return x.exists?clone(x.data()):null;}
  return LS.get('tactiq2-'+k);
}
async function writeDoc(k,body){
  if(!SB){await ref(k).set(body);return;}
  const now=new Date().toISOString(),path=upath(k);
  if(VER[k]){const {data,error}=await withTimeout(SB.from('docs').update({data:body,updated_at:now}).eq('path',path).eq('updated_at',VER[k]).select('updated_at'),15000);
    if(error)throw {code:'db',message:error.message};
    if(data&&data.length){VER[k]=data[0].updated_at;return;}
    throw {code:'conflict'};}
  const {data,error}=await withTimeout(SB.from('docs').insert({path,data:body,updated_at:now}).select('updated_at'),15000);
  if(error){if(String(error.code)==='23505')throw {code:'conflict'};throw {code:'db',message:error.message};}
  VER[k]=data&&data[0]?data[0].updated_at:now;
}
const pendKey=k=>'tactiq-pend-'+UID+'-'+k;
function saveDoc(k){
  if(MODE!=='db'){if(!LS.set('tactiq2-'+k,D[k]))toast('Salvataggio non riuscito: memoria del browser piena.');return Promise.resolve();}
  const st=SAVE[k]||(SAVE[k]={dirty:false,fail:false,p:null});st.dirty=true;
  if(SB&&UID)LS.set(pendKey(k),{body:D[k]||{},base:VER[k]||null,at:Date.now()});
  if(!st.p)st.p=flush(k).then(()=>{st.p=null;},()=>{st.p=null;});
  return st.p;
}
/* Scrive sempre lo stato più recente; se non riesce lo tiene da parte (anche a app chiusa) e riprova da solo. */
async function flush(k){const st=SAVE[k];
  while(st.dirty){
    if(ui.offline){st.fail=true;setSync();scheduleRetry();return;}
    st.dirty=false;const body=clone(D[k]||{});
    try{await writeDoc(k,body);
      if(SB&&UID){if(st.dirty)LS.set(pendKey(k),{body:D[k]||{},base:VER[k]||null,at:Date.now()});else LS.del(pendKey(k));}}
    catch(e){
      if(e&&e.code==='conflict'){
        let sess=true;if(SB){try{const r=await SB.auth.getSession();sess=!!(r.data&&r.data.session);}catch(_){sess=true;}}
        if(!sess){st.dirty=true;st.fail=true;sessionLost();return;}
        st.dirty=false;st.fail=false;LS.del(pendKey(k));
        try{applyDoc(k,await loadDoc(k));ui.notice='Questi dati erano stati cambiati da un altro dispositivo: ho caricato la versione più recente. Controlla e ripeti l’ultima modifica.';afterData();}
        catch(_){st.dirty=true;st.fail=true;scheduleRetry();}
        setSync();return;}
      st.dirty=true;st.fail=true;setSync();scheduleRetry();
      if(!flush.told||Date.now()-flush.told>30000){flush.told=Date.now();toast(e&&e.code==='quota_exceeded'?'Spazio dati esaurito: elimina qualcosa e riprova.':isOnline()?'Salvataggio non riuscito: riprovo da solo.':'Sei senza connessione: salvo appena torna.');}
      return;}
  }
  if(st.fail){st.fail=false;toast('Modifiche salvate');}
  cacheUser();setSync();
}
let retryT=null;
function scheduleRetry(){clearTimeout(retryT);retryT=setTimeout(()=>{if(ui.offline)refreshAll(true);else retrySaves();},20000);}
function retrySaves(){for(const k in SAVE){const st=SAVE[k];if(st.dirty&&!st.p)st.p=flush(k).then(()=>{st.p=null;},()=>{st.p=null;});}}
const unsaved=()=>Object.keys(SAVE).some(k=>SAVE[k].dirty||SAVE[k].fail);
/* Modifiche rimaste da parte (app chiusa senza connessione): valgono solo se sul server nulla è cambiato nel frattempo. */
function applyPending(){if(!SB||!UID)return;
  for(const k of USERDOCS){const p=LS.get(pendKey(k));if(!p)continue;
    if((p.base||null)===(VER[k]||null)){applyDoc(k,p.body);const st=SAVE[k]||(SAVE[k]={dirty:false,fail:false,p:null});st.dirty=true;st.fail=true;}
    else{LS.del(pendKey(k));ui.notice='Alcune modifiche fatte senza connessione non sono state salvate, perché nel frattempo i dati erano cambiati da un altro dispositivo.';}}}
function applyDoc(k,d){if(k==='teams')D.teams=fixTeams(d);else if(k==='profile')D.profile=d&&typeof d==='object'&&d.nick?d:null;else D[k]=d;}
function afterData(){LMAP=null;MARC=null;EXC.clear();STR=null;softRender();}
function softRender(){const a=document.activeElement,typing=a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT');
  if(typing||!$('#sheetWrap').hidden){setSync();return;}if(MODE!=='loading')route();}
/* Toglie dai testi i caratteri che servono a scrivere codice HTML: i dati di un backup non devono poterne contenere. */
function deepClean(o,d){d=d||0;if(typeof o==='string')return o.replace(/[<>"`]/g,'');if(!o||typeof o!=='object'||d>8)return o;
  if(Array.isArray(o)){for(let i=0;i<o.length;i++)o[i]=deepClean(o[i],d+1);return o;}
  for(const k of Object.keys(o)){const k2=deepClean(k);const v=deepClean(o[k],d+1);if(k2!==k)delete o[k];o[k2]=v;}return o;}
const safeId=x=>typeof x==='number'&&isFinite(x)?x:String(x==null?'':x).replace(/[^\w.|:-]/g,'').slice(0,80);
/* Rimette in ordine le squadre lette dal server, da un backup o dalla copia locale: un dato mancante non deve bloccare l'app. */
function fixTeams(T){const out={list:[],active:null};if(!T||typeof T!=='object'||!Array.isArray(T.list))return out;deepClean(T);
  for(const t of T.list){if(!t||typeof t!=='object')continue;const lg=t.league&&typeof t.league==='object'?t.league:{};
    t.id=safeId(t.id);if(t.id==='')t.id='t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    t.name=String(t.name||'La mia squadra').slice(0,60);
    t.league=Object.assign({name:'',platform:'',budget:500,participants:10,size:25,por:3},lg,{mode:lg.mode==='mantra'?'mantra':'classic'});
    t.league.budget=+t.league.budget>0?Math.round(+t.league.budget):500;t.league.size=+t.league.size>=11?Math.round(+t.league.size):25;t.league.por=+t.league.por>0?Math.round(+t.league.por):3;t.league.participants=+t.league.participants>1?Math.round(+t.league.participants):10;
    t.league.name=String(t.league.name||'').slice(0,60);t.league.platform=['fantacalcio','altra','carta'].includes(t.league.platform)?t.league.platform:'';
    if(!t.league.mod||typeof t.league.mod!=='object'||!Array.isArray(t.league.mod.rules)||!t.league.mod.rules.length)t.league.mod={on:!!(t.league.mod&&t.league.mod.on),rules:[{min:6,bonus:1},{min:6.5,bonus:3},{min:7,bonus:6}]};
    t.league.mod={on:!!t.league.mod.on,rules:t.league.mod.rules.filter(r=>r&&typeof r==='object').map(r=>({min:+r.min,bonus:+r.bonus})).filter(r=>isFinite(r.min)&&isFinite(r.bonus)).slice(0,3)};if(!t.league.mod.rules.length)t.league.mod.rules=[{min:6,bonus:1},{min:6.5,bonus:3},{min:7,bonus:6}];
    t.roster=(Array.isArray(t.roster)?t.roster:[]).filter(e=>e&&typeof e==='object'&&e.pid!=null&&e.pid!=='');t.roster.forEach(e=>{e.pid=safeId(e.pid);e.price=+e.price||0;if(e.n!=null)e.n=String(e.n).slice(0,60);if(e.t!=null)e.t=String(e.t).slice(0,40);if(e.r!=null&&!ROLE[e.r])delete e.r;
      if(e.status!=null&&!['auto','disp','dubbio','infortunato','squalificato'].includes(e.status))e.status='auto';
      if(e.conf&&!(typeof e.conf==='object'&&isFinite(+e.conf.g)&&CONF[e.conf.v]))delete e.conf;
      if(e.custom){const c=e.custom;if(typeof c!=='object')delete e.custom;else e.custom={n:String(c.n||e.n||'Calciatore').slice(0,60),t:String(c.t||'').slice(0,40),r:ROLE[c.r]?c.r:'C',rm:(Array.isArray(c.rm)?c.rm:[]).filter(x=>MROLES.includes(x))};if(e.custom&&!e.custom.rm.length)e.custom.rm=C2M[e.custom.r];}});
    t.roster=t.roster.filter(e=>e.pid!=='');
    t.market=(Array.isArray(t.market)?t.market:[]).filter(m=>m&&typeof m==='object').map(m=>({type:m.type==='acquisto'?'acquisto':'svincolo',name:String(m.name||'').slice(0,60),price:+m.price||0,at:+m.at||0,src:String(m.src||'').slice(0,20)})).slice(-80);
    t.lineups=(Array.isArray(t.lineups)?t.lineups:[]).filter(l=>l&&typeof l==='object'&&isFinite(+l.g));t.lineups.forEach(l=>{l.g=+l.g;l.ids=(Array.isArray(l.ids)?l.ids:[]).map(safeId);l.bench=(Array.isArray(l.bench)?l.bench:[]).map(safeId);l.predicted=isFinite(+l.predicted)?+l.predicted:0;});
    t.market=(Array.isArray(t.market)?t.market:[]).filter(x=>x&&typeof x==='object');
    if(!t.tactic||typeof t.tactic!=='object')t.tactic={module:'auto',overrides:{}};if(!t.tactic.overrides||typeof t.tactic.overrides!=='object')t.tactic.overrides={};
    out.list.push(t);}
  out.active=out.list.some(t=>t.id===T.active)?T.active:(out.list[0]?out.list[0].id:null);return out;}
/* Copia locale degli ultimi dati letti: serve ad aprire TACTIQ anche senza connessione. */
function cacheUser(){if(!SB||!UID||ui.offline)return;LS.set('tactiq-last',{uid:UID,at:Date.now()});
  LS.set('tactiq-cache-'+UID,{at:Date.now(),profile:D.profile,teams:D.teams,ver:{profile:VER.profile||null,teams:VER.teams||null}});}
function cacheAll(){if(!SB||!UID||ui.offline)return;cacheUser();
  if(D.listone&&D.cal)LS.set('tactiq-shared',{at:Date.now(),listone:D.listone,stato:D.stato,forma:D.forma,marcatori:D.marcatori,cal:D.cal,classifica:D.classifica});}
function useCache(uid){const c=LS.get('tactiq-cache-'+uid),sh=LS.get('tactiq-shared');if(!c||!c.profile)return false;
  UID=uid;MODE='db';IS_OWNER=false;D.profile=c.profile;D.teams=fixTeams(c.teams);VER.profile=c.ver&&c.ver.profile||null;VER.teams=c.ver&&c.ver.teams||null;
  if(sh){D.listone=sh.listone;D.stato=sh.stato;D.forma=sh.forma;D.marcatori=sh.marcatori;D.cal=sh.cal;D.classifica=sh.classifica;}
  CAL_STATE=D.cal?'ok':'none';ui.offline=true;ui.offAt=sh&&sh.at||c.at;ui.loggedOut=false;applyPending();LMAP=null;MARC=null;EXC.clear();STR=null;scheduleRetry();return true;}
function whenTxt(ms){const k=new Date(ms);if(isNaN(k))return '';const t=k.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
  return new Date().toDateString()===k.toDateString()?`di oggi alle ${t}`:`del ${k.getDate()}/${k.getMonth()+1} alle ${t}`;}
/* Striscia sotto il titolo: dice quando qualcosa non è salvato o si lavora senza connessione. Se è tutto a posto non si vede. */
function setSync(){const b=$('#syncBar');if(!b)return;let h='',warn=false;
  if(ui.notice)h=`<span>${esc(ui.notice)}</span><button data-act="notice-ok">Ho capito</button>`;
  else if(ui.offline){warn=true;h=`<span>Senza connessione: vedi i dati ${whenTxt(ui.offAt)}.${unsaved()?' Le modifiche restano su questo dispositivo e le salvo appena torna.':''}</span><button data-act="sync-retry">Riprova</button>`;}
  else if(Object.keys(SAVE).some(k=>SAVE[k].fail)){warn=true;h=`<span>${isOnline()?'Le ultime modifiche non sono ancora salvate: riprovo da solo.':'Sei senza connessione: le modifiche restano su questo dispositivo e le salvo appena torna.'}</span><button data-act="sync-retry">Riprova</button>`;}
  b.className='syncbar'+(warn?' warn':'');b.innerHTML=h;b.hidden=!h;}
/* Ricarica quello che è cambiato sul server: listone, bollettino, calendario e i propri dati modificati da un altro dispositivo.
   Parte quando l'app torna in primo piano, quando torna la connessione e ogni qualche minuto. */
let lastRefresh=0,refreshing=false;
async function sharedVersions(){const {data,error}=await withTimeout(SB.from('docs').select('path,updated_at').in('path',USERDOCS.map(upath).concat(SHARED)),10000);
  if(error)throw {code:'db',message:error.message};const m={};(data||[]).forEach(r=>{m[r.path]=r.updated_at;});return m;}
async function refreshAll(force){
  if(!SB||!UID||MODE!=='db'||refreshing)return;if(!force&&Date.now()-lastRefresh<60000)return;
  refreshing=true;
  try{
    if(ui.offline){const r=await SB.auth.getSession();const se=r.data&&r.data.session;if(!se||se.user.id!==UID)return;
      ui.offline=false;if(await afterAuth(se)){toast('Connessione tornata: dati aggiornati');route();}return;}
    const m=await sharedVersions();lastRefresh=Date.now();let ch=false;
    for(const k of USERDOCS){const st=SAVE[k];if(st&&(st.dirty||st.p))continue;const v=m[upath(k)]||null;
      if(v!==(VER[k]||null)){applyDoc(k,await loadDoc(k));ch=true;}}
    if(SHARED.some(p=>(m[p]||null)!==(SVER[p]||null))){await loadShared();await loadCalData();SHARED.forEach(p=>{SVER[p]=m[p]||null;});if(migrateRosters())saveDoc('teams');ch=true;}
    if(ch){cacheAll();afterData();}
    retrySaves();
  }catch(e){}finally{refreshing=false;setSync();}
}
async function deleteAll(){
  for(const k of ['profile','listone','teams']){D[k]=null;
    if(MODE==='db'){try{await ref(k).delete();}catch(e){}}else{LS.del('tactiq2-'+k);}}
}
function forgetLocal(uid){if(!uid)return;LS.del('tactiq-cache-'+uid);LS.del('tactiq-last');for(const k of USERDOCS)LS.del('tactiq-pend-'+uid+'-'+k);for(const k in SAVE)delete SAVE[k];for(const k in VER)delete VER[k];}

/* ===================== Squadre e listone ===================== */
function teams(){return (D.teams&&D.teams.list)||[];}
function team(){const t=teams();return t.find(x=>x.id===(D.teams&&D.teams.active))||t[0]||null;}
function mode(){const t=team();return t?t.league.mode:'classic';}
function LP(){return (D.listone&&D.listone.players)||[];}
let LMAP=null,LMAPv=null;
function lmap(){const v=D.listone&&D.listone.updatedAt;if(LMAPv!==v||!LMAP){LMAP=new Map(LP().map(p=>[p.id,p]));LMAPv=v;}return LMAP;}
function sharedSt(id){const it=D.stato&&D.stato.items;return it&&it[id]||null;}
function asPl(b){const sh=sharedSt(b.id);return Object.assign({},b,{status:sh?sh.s:'ok',note:sh?sh.note:'',stSrc:sh?'bollettino':''});}
function pl(entry){const base=entry.custom||lmap().get(entry.pid)||(entry.n?{n:entry.n,t:entry.t||'',r:ROLE[entry.r]?entry.r:'C',qa:0,gone:true}:null);if(!base)return null;const sh=sharedSt(entry.pid);const m=entry.status;
  let status='ok',src='';if(['dubbio','infortunato','squalificato'].includes(m)){status=m;src='manuale';}else if(m==='disp'){status='ok';src='manuale';}else if(sh){status=sh.s;src='bollettino';}
  return Object.assign({},base,{id:entry.pid,price:entry.price,status,pstatus:['disp','dubbio','infortunato','squalificato'].includes(m)?m:'auto',note:sh?sh.note:'',stSrc:src,custom:!!entry.custom,conf:confOf(entry)});}
/* «Chi gioca»: quello che l'utente si aspetta da un suo calciatore in UNA giornata (dalle probabili formazioni).
   Vale solo per quella giornata e, finché c'è, sostituisce la stima automatica e il bollettino. */
const CONF={tit:{l:'Titolare',s:'titolare',play:.95},ball:{l:'Ballottaggio',s:'ballottaggio',play:.55},panc:{l:'Panchina',s:'panchina',play:.2},out:{l:'Fuori',s:'fuori',play:0}};
function confOf(entry){const g=selectedRound(),c=entry.conf;return c&&g&&c.g===g.n&&CONF[c.v]?c.v:null;}
function canField(p){return !p.gone&&(p.conf?p.conf!=='out':(p.status!=='infortunato'&&p.status!=='squalificato'));}
function migrateRosters(){let ch=false;const L=LP().filter(p=>!p.gone);if(!L.length||!D.teams)return false;
  for(const t of D.teams.list||[])for(const e of t.roster){if(e.custom||lmap().get(e.pid))continue;
    let f=L.find(p=>'x'+norm(p.n)+norm(p.t)===e.pid)||L.find(p=>'x'+norm(p.n)===e.pid);
    if(!f&&e.n)f=findInListone(e.n,e.t);if(f&&!t.roster.some(x=>x.pid===f.id)){e.pid=f.id;e.n=f.n;e.t=f.t;ch=true;}}
  return ch;}
function recentForm(p){const F=D.forma;if(!F||!F.snaps||F.snaps.length<2||!p.st)return null;const last=F.snaps[F.snaps.length-1];
  const prev=[...F.snaps].reverse().find(x=>x.G<=last.G-3)||F.snaps[0];if(prev===last)return null;
  const cur=[p.st.pv||0,p.st.fm||0],a=prev.s[p.id]||[0,0],dpv=cur[0]-a[0],dG=last.G-prev.G;if(dG<1)return null;
  return {dpv,dG,fm:dpv>0?(cur[0]*cur[1]-a[0]*a[1])/dpv:null,play:Math.max(0,Math.min(1,dpv/dG))};}
function roster(){const t=team();return t?t.roster.map(pl).filter(Boolean):[];}
function counts(list){const c={P:0,D:0,C:0,A:0};(list||roster()).forEach(p=>c[p.r]++);return c;}
function eligible(p,m){m=m||mode();return m==='classic'?[p.r]:(p.rm&&p.rm.length?p.rm:C2M[p.r]);}
function canPlay(p,slot){const e=eligible(p);return slot.some(r=>e.includes(r));}
function spent(t){t=t||team();return t?t.roster.reduce((s,e)=>s+(+e.price||0),0):0;}
function credits(t){t=t||team();return t?(t.league.budget-spent(t)):0;}
function rosaMax(t){t=t||team();return t?(t.league.size||25):25;}

/* ===================== Calendario ===================== */
function rounds(){return (D.cal&&D.cal.giornate)||[];}
function kick(m){return new Date(m.d).getTime();}
/* Partita rinviata, annullata o sospesa e non ancora giocata. */
function isOff(m){return !!m&&(m.note==='Rinviata'||m.note==='Annullata'||m.note==='Sospesa')&&!(m.hs!=null&&m.as!=null);}
/* Le partite che fanno davvero parte del turno: niente rinvii e niente recuperi giocati più di 4 giorni dopo le altre.
   Senza questo una sola partita spostata di settimane terrebbe l'app ferma su quella giornata. */
function coreMatches(g){const ok=g.matches.filter(m=>!isOff(m)&&!isNaN(kick(m)));if(ok.length<2)return ok.length?ok:g.matches.filter(m=>!isNaN(kick(m)));
  const ks=ok.map(kick).sort((a,b)=>a-b),med=ks[Math.floor((ks.length-1)/2)];const c=ok.filter(m=>Math.abs(kick(m)-med)<=4*864e5);return c.length?c:ok;}
const firstMatch=g=>{const cm=coreMatches(g);return (cm.length?cm:g.matches).slice().sort((a,b)=>kick(a)-kick(b))[0];};
/* Recupero: una partita valida giocata dopo le altre del turno. Un anticipo, giocato prima, fa parte della giornata. */
function isLate(m,g){if(isOff(m)||isNaN(kick(m)))return false;const cm=coreMatches(g);if(cm.includes(m))return false;const ks=cm.map(kick).filter(x=>!isNaN(x));return !ks.length||kick(m)>Math.max(...ks);}
function roundState(g){const now=Date.now();const cm=coreMatches(g),ks=cm.map(kick).filter(x=>!isNaN(x));
  if(!ks.length)return 'tbd';const allDone=cm.every(m=>m.hs!=null&&m.as!=null);
  if(allDone)return 'done';if(Math.min(...ks)>now)return 'next';
  if(Math.max(...ks)+2.25*3600e3<now)return 'played';return 'live';}
function currentRound(){const R=rounds();return R.find(g=>{const s=roundState(g);return s==='next'||s==='live';})||null;}
/* Giornate su cui sono calcolate le statistiche. Se il listone è rimasto indietro rispetto al calendario
   conta quello che dicono le statistiche (le presenze massime), altrimenti la titolarità risulterebbe troppo bassa. */
function playedRounds(){const c=currentRound();
  const mx=LP().reduce((m,p)=>Math.max(m,p.st&&p.st.pv||0),0);
  if(c&&mx>c.n+1)return mx; /* statistiche della stagione scorsa: le presenze si rapportano alle loro giornate, non a quelle nuove */
  if(c)return Math.max(1,mx?Math.min(c.n-1,mx):c.n-1);
  return Math.max(1,mx);}
function selectedRound(){const R=rounds();const n=ui.giornata;return (n&&R.find(g=>g.n===n))||currentRound()||R[R.length-1]||null;}
function matchFor(teamName,g){g=g||selectedRound();if(!g)return null;const k=norm(teamName);
  for(const m of g.matches){if(norm(m.h)===k)return {opp:m.a,home:true,m};if(norm(m.a)===k)return {opp:m.h,home:false,m};}return null;}
function matchStatus(m){if(m.hs!=null&&m.as!=null)return m.manual?'Finita (risultato inserito a mano)':'Finita';if(m.note==='Rinviata'||m.note==='Annullata'||m.note==='Sospesa')return m.note;if(m.live)return 'In corso';const k=kick(m);if(isNaN(k))return 'Da programmare';
  if(k>Date.now())return 'Da giocare';return 'Iniziata, risultato in attesa';}
function matchKind(m,g){if(m.note)return m.note;
  const days=g.matches.map(x=>String(x.d).slice(0,10));const freq={};days.forEach(d=>freq[d]=(freq[d]||0)+1);
  const main=Object.entries(freq).sort((a,b)=>b[1]-a[1])[0][0];const d=String(m.d).slice(0,10);
  if(d<main)return 'Anticipo';if(d>main)return 'Posticipo';return '';}
const DOW=['dom','lun','mar','mer','gio','ven','sab'];
function fmtDate(m){const k=new Date(m.d);if(isNaN(k))return 'Data da definire';
  const t=m.tbc?'orario da confermare':k.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
  return `${DOW[k.getDay()]} ${k.getDate()}/${k.getMonth()+1}, ${t}`;}
