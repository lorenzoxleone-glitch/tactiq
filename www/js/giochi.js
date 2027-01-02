/* TACTIQ · giochi.js
   La sezione Gioca: suoni e vibrazione, i venti giochi, record e classifica.
   I file di js/ condividono gli stessi nomi: index.html li carica in quest’ordine:
   base, motore, schermate, altro, giochi, avvio. */
"use strict";
/* ===================== Suoni e vibrazione ===================== */
/* Suoni brevi fatti di sole note generate dal telefono: nessun file, nessuna musica. Si spengono da Altro o dalla pagina Gioca
   e la scelta resta salvata su questo dispositivo. */
const FX_KEY={snd:'tactiq-snd',vib:'tactiq-vib'};
function fxOn(k){try{return localStorage.getItem(FX_KEY[k])!=='0';}catch(e){return true;}}
function fxSet(k,on){try{localStorage.setItem(FX_KEY[k],on?'1':'0');}catch(e){}}
/* Ogni nota: frequenza in Hz, inizio e durata in secondi, volume, forma d'onda, frequenza d'arrivo (se scivola). */
const FX={
  ok:[[660,0,.07,.16,'triangle'],[990,.07,.13,.16,'triangle']],
  no:[[220,0,.1,.13,'sawtooth',170],[150,.1,.17,.13,'sawtooth',110]],
  tocco:[[430,0,.06,.12,'sine',290]],
  gol:[[523,0,.09,.17,'triangle'],[659,.09,.09,.17,'triangle'],[784,.18,.09,.17,'triangle'],[1047,.27,.26,.18,'triangle']],
  parata:[[190,0,.11,.24,'sine',70],[330,.11,.12,.12,'triangle']],
  tempo:[[2150,0,.15,.09,'square',2060],[2150,.21,.15,.09,'square',2060],[2150,.42,.42,.09,'square',1900]],
  record:[[784,0,.08,.15,'triangle'],[988,.09,.08,.15,'triangle'],[1175,.18,.08,.15,'triangle'],[1568,.27,.12,.16,'triangle'],[1175,.4,.07,.13,'triangle'],[1568,.48,.32,.17,'triangle']]};
const FXV={tocco:8,ok:12,no:[16,50,16],gol:[20,40,40],parata:28,tempo:[50,60,50],record:[20,40,20,40,50]};
let fxC=null;const fxAt={};
const fxCanVib=()=>isNativeApp()||!!(typeof navigator!=='undefined'&&navigator.vibrate);
function fxCtx(){if(fxC)return fxC;const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;try{fxC=new A();}catch(e){fxC=null;}return fxC;}
/* Il telefono lascia suonare solo dopo un tocco: a ogni tocco dentro un gioco si tiene sveglio l'audio. */
function fxWake(){if(!fxOn('snd'))return;const c=fxCtx();try{if(c&&c.state==='suspended'&&c.resume)c.resume();}catch(e){}}
function fxVib(k){if(!fxOn('vib'))return;try{
  if(isNativeApp()&&window.Capacitor.nativePromise){const r=k==='record'?window.Capacitor.nativePromise('Haptics','notification',{type:'SUCCESS'}):window.Capacitor.nativePromise('Haptics','impact',{style:k==='ok'||k==='no'||k==='tocco'?'LIGHT':'MEDIUM'});if(r&&r.catch)r.catch(()=>{});return;}
  if(navigator.vibrate)navigator.vibrate(FXV[k]);}catch(e){}}
function sfx(k){const now=Date.now();if(!FX[k]||Math.abs(now-(fxAt[k]||0))<90)return;fxAt[k]=now;fxVib(k);
  if(!fxOn('snd'))return;const c=fxCtx();if(!c)return;
  try{if(c.state==='suspended'&&c.resume)c.resume();const t0=c.currentTime+.01;
    for(const n of FX[k]){const o=c.createOscillator(),g=c.createGain(),a=t0+n[1],z=a+n[2];o.type=n[4]||'sine';o.frequency.setValueAtTime(n[0],a);if(n[5])o.frequency.exponentialRampToValueAtTime(n[5],z);
      g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(n[3],a+.012);g.gain.exponentialRampToValueAtTime(.0001,z);
      o.connect(g);g.connect(c.destination);o.start(a);o.stop(z+.03);}}catch(e){}}
/* Il record suona dopo l'ultimo effetto della partita, non sopra. */
function fxRecord(){setTimeout(()=>sfx('record'),650);}
const fxChips=()=>`<div class="chips" role="group" aria-label="Suoni e vibrazione"><button class="chip" data-act="fx" data-k="snd" aria-pressed="${fxOn('snd')}">Suoni ${fxOn('snd')?'accesi':'spenti'}</button>${fxCanVib()?`<button class="chip" data-act="fx" data-k="vib" aria-pressed="${fxOn('vib')}">Vibrazione ${fxOn('vib')?'accesa':'spenta'}</button>`:''}</div>`;
/* Condivisione di un testo: il pannello del telefono se c'è, altrimenti negli appunti, altrimenti una scheda da cui copiarlo. */
async function shareText(txt,okMsg){try{if(navigator.share){await navigator.share({text:txt});return true;}}catch(e){if(e&&e.name==='AbortError')return false;}
  try{await navigator.clipboard.writeText(txt);toast(okMsg||'Risultato copiato: incollalo nella chat con gli amici');}catch(e){openSheet(`<h2>Condividi</h2><p class="muted">Copia il testo e incollalo dove vuoi.</p><textarea readonly>${esc(txt)}</textarea>`);}return true;}

/* ===================== Gioca ===================== */
/* Tutti i giochi nascono dai dati che TACTIQ ha già (listone, statistiche, calendario): si aggiornano da soli.
   Punteggi, serie e pronostici stanno nel profilo dell'utente (D.profile.g), quindi lo seguono su ogni dispositivo. */
function GS(){const p=D.profile;if(!p.g||typeof p.g!=='object')p.g={};return p.g;}
function gday(ms){return romeParts(new Date(ms==null?Date.now():ms).toISOString()).date;}
function h32(s){let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rnd(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
const gpick=(a,r)=>a[Math.floor(r()*a.length)];
function gshuf(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));const x=a[i];a[i]=a[j];a[j]=x;}return a;}
/* I calciatori "da gioco": i più quotati, cioè quelli che un appassionato conosce. */
let GPOOL=null,GPOOLv=null,GTEAMS=[];
function gpool(){const v=D.listone&&D.listone.updatedAt;if(GPOOL&&GPOOLv===v)return GPOOL;
  const L=LP().filter(p=>!p.gone&&p.n&&p.t&&ROLE[p.r]);GTEAMS=[...new Set(L.map(p=>p.t))].sort();
  GPOOL=L.filter(p=>p.qa>0).sort((a,b)=>(b.qa-a.qa)||(String(a.id)<String(b.id)?-1:1)).slice(0,200);GPOOLv=v;return GPOOL;}
const gteams=()=>[...new Set(gpool().map(p=>p.t))].sort();
const allTeams=()=>{gpool();return GTEAMS;};
const gst=(p,k)=>p.st&&p.st[k]||0;
const gNeed=()=>gpool().length<40?`<div class="note">Per giocare serve il listone dei calciatori: lo carica l’amministratore di TACTIQ.</div>`:'';
/* Articoli davanti ai nomi delle squadre: "del Napoli", "della Roma", "dell'Inter". */
const T_FEM=['roma','lazio','juventus','fiorentina','cremonese','sampdoria','salernitana','spal','reggiana','juvestabia','carrarese','ternana','triestina'];
function tA(t,k){const n=norm(t),i=/^[aeiou]/.test(n)||n.indexOf('hellas')===0?0:T_FEM.includes(n)?1:n==='spezia'?2:3;
  return ({il:['l’','la ','lo ','il '],del:['dell’','della ','dello ','del '],nel:['nell’','nella ','nello ','nel '],al:['all’','alla ','allo ','al '],dal:['dall’','dalla ','dallo ','dal ']}[k||'il'])[i];}
const tN=(t,k)=>tA(t,k)+t;
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const gprev=d=>{const a=String(d).split('-');return new Date(Date.UTC(+a[0],+a[1]-1,+a[2]-1)).toISOString().slice(0,10);};
function gStreak(){const s=GS().streak;if(!s)return 0;return s.last===gday()||s.last===gprev(gday())?s.n:0;}
/* Ogni partita finita passa di qui: se è un record, lo si salva e lo si fa sentire. */
function gBest(k,v){const S=GS();S.best=S.best||{};if(v>(S.best[k]||0)){S.best[k]=v;fxRecord();return true;}return false;}
function gBestLow(k,v){const S=GS();S.best=S.best||{};if(!S.best[k]||v<S.best[k]){S.best[k]=v;fxRecord();return true;}return false;}
const gHead=(i,n,score,lab)=>`<div class="ghead"><span>${lab||'Round'} ${i} di ${n}</span><span>Punti: <strong>${score}</strong></span></div>`;
const gEnd=(big,txt,rec)=>`<div class="panel accent"><div class="score"><b>${big}</b></div><p>${txt}</p>${rec?'<p><strong>Nuovo record!</strong></p>':''}<div class="row"><button class="btn" data-act="gm" data-a="again">Gioca ancora</button><a class="btn alt" href="#gioca">Altri giochi</a></div></div>`;
const gNextBtn=(last)=>`<button class="btn block" data-act="gm" data-a="next">${last?'Vedi il risultato':'Avanti'}</button>`;
const gJudge=(score,max)=>score>=max*.9?'Da fuoriclasse.':score>=max*.7?'Ottima partita.':score>=max*.5?'Niente male.':'Si può fare di meglio: riprova.';
const gTop=t=>`${back('gioca','Gioca')}<h1>${t}</h1>`;
const gQ=(t,sub)=>`<div class="panel"><p class="gq">${t}</p>${sub?`<p class="small muted" style="margin:4px 0 0">${sub}</p>`:''}</div>`;
/* Le risposte: nessuna scritta "giusto" o "sbagliato", il riquadro diventa verde o rosso. */
const gMC=(M,opts,right,cls)=>`<div class="gopt two">${opts.map(o=>`<button class="gbtn ${cls||''} ${M.ans==null?'':o.v===right?'ok':M.ans===o.v?'no':''}" data-act="gm" data-a="mc" data-v="${esc(o.v)}" ${M.ans!=null?'disabled':''}>${o.h}</button>`).join('')}</div>`;
function gAuto(M,ms){const i=M.i,v=ui.view;clearTimeout(M.tm);M.tm=setTimeout(()=>{if(ui.gm===M&&M.i===i&&ui.view===v&&!M.done)gNext();},ms);}
function gPlayed(before){const out=[];rounds().forEach(g=>(g.matches||[]).forEach(m=>{if(m.hs!=null&&m.as!=null&&(before==null||kick(m)<before))out.push({g:g.n,m});}));return out;}

/* I giochi "quando vuoi": indirizzo, titolo, descrizione, chiave del record, come si scrive il record, gruppo. */
const GAMES=[
  ['g-serpentina','Serpentina','Palla al piede: salta i difensori e segna','serp',v=>v+' punti','a'],
  ['g-palleggi','Palleggi','Tieni su il pallone, un tocco alla volta','pal',v=>v+' punti','a'],
  ['g-torello','Torello','Fai girare palla prima che te la rubino','tor',v=>v+' punti','a'],
  ['g-incroci','Incroci','Nove caselle, due temi ciascuna, 90 secondi','bg',v=>v>=100?`completa, ${v-100} s d’anticipo`:v+' su 9','c'],
  ['g-piu','Chi ne ha di più?','Avanti finché non sbagli','piu',v=>v+' di fila','c'],
  ['g-costa','Quanto costa?','Dieci quotazioni da indovinare','costa',v=>v+' su 100','c'],
  ['g-ordine','Metti in ordine','Quattro calciatori, dal primo all’ultimo','ordine',v=>v+' su 8','c'],
  ['g-intruso','L’intruso','Dieci gruppi, uno solo non c’entra','intruso',v=>v+' su 10','c'],
  ['g-squadra','Di che squadra è?','Quindici nomi, otto secondi l’uno','squadra',v=>v+' su 15','c'],
  ['g-top5','I primi cinque','Trovali tutti con tre errori','top5',v=>v+' su 5','c'],
  ['g-partite','Partite e risultati','Dodici domande: avversari e punteggi','cal',v=>v+' su 12','s'],
  ['g-storia','Quiz storico','Dieci domande sulla storia del calcio','storia',v=>v+' su 10','s'],
  ['g-punizione','Punizione','Ferma il cursore nella zona verde','pun',v=>v+' gol','a'],
  ['g-memory','Memory','Sei calciatori e le loro squadre','memory',v=>v+' mosse','a'],
  ['g-lettere','Lettera per lettera','Sei cognomi nascosti, sei errori l’uno','lettere',v=>v+' su 6','c'],
  ['g-manca','Chi manca?','Cinque squadre, tre assenti da scrivere','manca3',v=>v+' su 15','s']];
/* Giochi tolti o uniti: chi ha ancora il vecchio indirizzo arriva nel posto giusto. */
const GALIAS={'g-contro':'g-partite','g-finita':'g-partite','g-schieri':'gioca'};
/* Com'è fatto ogni gioco: disegno, tipo di gioco (si legge sulla tessera) e famiglia per il filtro
   (q = quiz, p = parole e nomi, a = abilità). */
const GMETA={'g-giorno':['giorno','Indizi','p'],'g-vf':['vf','Vero o falso','q'],'g-rigori':['rigori','Tira e para','a'],'g-pron':['pron','1 X 2','q'],
  'g-piu':['piu','Uno contro uno','q'],'g-costa':['costa','Cursore','q'],'g-ordine':['ordine','Metti in fila','q'],
  'g-intruso':['intruso','Trova l’estraneo','q'],'g-squadra':['squadra','A tempo','q'],'g-top5':['top5','Scrivi i nomi','p'],
  'g-partite':['finita','Quattro risposte','q'],'g-storia':['storia','Quattro risposte','q'],'g-palleggi':['pal','Riflessi','a'],'g-torello':['tor','Passaggi','a'],
  'g-punizione':['pun','Tempismo','a'],'g-memory':['memory','Memoria','a'],'g-lettere':['lettere','Lettere','p'],'g-incroci':['bg','Griglia a tempo','p'],'g-manca':['manca','Scrivi i nomi','p'],'g-serpentina':['serp','Azione','a']};
const GDAILY=['g-giorno','g-vf','g-rigori','g-pron'];
const GFILT=[['','Tutti'],['g','Ogni giorno'],['q','Quiz'],['p','Parole e nomi'],['a','Abilità']];
/* I disegni delle tessere: fanno capire a colpo d'occhio come si gioca. */
const GICO={
  giorno:'<circle cx="24" cy="16" r="8"/><path d="M8 42c1-9 8-13 16-13s15 4 16 13"/><text x="24" y="21" class="at">?</text>',
  vf:'<rect x="3" y="12" width="19" height="24" rx="5"/><rect x="26" y="12" width="19" height="24" rx="5"/><path class="a" d="M8 24l3.5 4 6-8"/><path class="b" d="M31 19l9 10M40 19l-9 10"/>',
  rigori:'<path d="M5 40V10h38v30"/><path class="o" d="M5 20h38M5 30h38M17.7 10v30M30.3 10v30"/><circle class="af" cx="24" cy="33" r="5.5"/>',
  pron:'<rect x="3" y="14" width="12" height="20" rx="3"/><rect class="a" x="18" y="14" width="12" height="20" rx="3"/><rect x="33" y="14" width="12" height="20" rx="3"/><text x="9" y="29">1</text><text x="24" y="29" class="at">X</text><text x="39" y="29">2</text>',
  piu:'<rect x="6" y="24" width="13" height="17" rx="3"/><rect class="a" x="29" y="8" width="13" height="33" rx="3"/><path class="o" d="M21 13l5 4-5 4"/>',
  costa:'<path d="M5 35h38"/><circle class="af" cx="30" cy="35" r="5.5"/><circle cx="24" cy="15" r="9"/><text x="24" y="19.5">Q</text>',
  ordine:'<path d="M5 10h11M5 20h18M5 30h25M5 40h31"/><path class="a" d="M42 8v17M38 21l4 4 4-4"/>',
  intruso:'<circle cx="13" cy="13" r="7.5"/><circle cx="35" cy="13" r="7.5"/><circle cx="13" cy="35" r="7.5"/><rect class="af" x="27.5" y="27.5" width="15" height="15" rx="4"/>',
  squadra:'<path d="M6 7h22v15c0 10-11 16-11 16S6 32 6 22z"/><circle class="a" cx="35" cy="33" r="9.5"/><path class="a" d="M35 27.5V33l3.5 2.5"/>',
  top5:'<path d="M17 8h26M17 16h26M17 24h26M17 32h19M17 40h13"/><circle class="af" cx="7" cy="8" r="2.6"/><circle class="af" cx="7" cy="16" r="2.6"/><circle class="af" cx="7" cy="24" r="2.6"/><circle class="f o" cx="7" cy="32" r="2.6"/><circle class="f o" cx="7" cy="40" r="2.6"/>',
  finita:'<rect x="4" y="11" width="40" height="26" rx="5"/><path class="o" d="M24 11v26"/><text x="14" y="30" font-size="17">2</text><text x="34" y="30" font-size="17" class="at">1</text>',
  storia:'<path d="M15 7h18v9a9 9 0 0 1-18 0z"/><path d="M15 10H8c0 6 3 9 7.5 9.5M33 10h7c0 6-3 9-7.5 9.5"/><path d="M24 25v8"/><path class="a" d="M16 41h16M19 33h10v8H19z"/>',
  pun:'<rect x="3" y="19" width="42" height="11" rx="5.5"/><rect class="af" x="25" y="19.5" width="11" height="10"/><path d="M16 11v27" stroke-width="3.2"/>',
  memory:'<rect x="4" y="5" width="11" height="17" rx="3"/><rect class="af" x="18.5" y="5" width="11" height="17" rx="3"/><rect x="33" y="5" width="11" height="17" rx="3"/><rect class="af" x="4" y="26" width="11" height="17" rx="3"/><rect x="18.5" y="26" width="11" height="17" rx="3"/><rect x="33" y="26" width="11" height="17" rx="3"/>',
  lettere:'<path d="M4 37h8M16 37h8M28 37h8M40 37h5"/><text x="8" y="32" font-size="15">G</text><text x="32" y="32" font-size="15" class="at">L</text><circle class="af" cx="8" cy="10" r="2.6"/><circle class="af" cx="16" cy="10" r="2.6"/><circle class="af" cx="24" cy="10" r="2.6"/><circle class="f o" cx="32" cy="10" r="2.6"/><circle class="f o" cx="40" cy="10" r="2.6"/>',
  bg:'<path class="o" d="M17 4v40M31 4v40M4 17h40M4 31h40"/><rect class="af" x="5" y="5" width="10" height="10" rx="2.5"/><rect class="af" x="19" y="19" width="10" height="10" rx="2.5"/><rect class="f" x="33" y="5" width="10" height="10" rx="2.5"/><rect class="f" x="5" y="33" width="10" height="10" rx="2.5"/><rect class="a" x="33" y="33" width="10" height="10" rx="2.5"/>',
  manca:'<circle class="f" cx="10" cy="9" r="4"/><circle class="f" cx="24" cy="9" r="4"/><circle class="f" cx="38" cy="9" r="4"/><circle class="f" cx="12" cy="25" r="4"/><circle class="a" cx="33" cy="25" r="8"/><text x="33" y="29.5" class="at">?</text><circle class="f" cx="24" cy="41" r="4"/>',
  serp:'<path class="a" d="M24 43c-13-7 13-13 0-21S37 9 24 3" stroke-dasharray="3 4"/><circle class="f" cx="12" cy="31" r="4.5"/><circle class="f" cx="36" cy="16" r="4.5"/><circle class="af" cx="24" cy="43" r="3.5"/>',
  pal:'<circle class="af" cx="24" cy="14" r="8"/><path class="a" d="M24 27v7M20.5 30.5l3.5-3.5 3.5 3.5"/><path d="M9 42h22c4 0 7-2 7-5l-9-1-6-4H12z"/>',
  tor:'<circle class="f" cx="24" cy="7" r="4"/><circle class="f" cx="41" cy="19" r="4"/><circle class="f" cx="35" cy="40" r="4"/><circle class="f" cx="13" cy="40" r="4"/><circle class="f" cx="7" cy="19" r="4"/><path class="a" d="M24 11l9 25" stroke-dasharray="3 4"/><circle class="af" cx="22" cy="25" r="5"/>'};
const gIco=k=>`<svg class="gico" viewBox="0 0 48 48" aria-hidden="true">${GICO[k]||''}</svg>`;
function gTile(id,title,desc,foot,done){const m=GMETA[id]||[],day=GDAILY.includes(id);
  return `<a class="gtile ${day?'day':''}" href="#${id}"><span class="gt">${gIco(m[0])}${day?'<span class="gtag dy">Ogni giorno</span>':''}</span><span class="gtag">${m[1]||''}</span><span class="t">${title}</span><span class="d">${desc}</span>${foot?`<span class="r ${done?'done':''}">${foot}</span>`:''}</a>`;}

function vGioca(){
  const S=GS(),B=S.best||{},t=gday(),d=S.day&&S.day.d===t?S.day:null,vf0=S.vf&&S.vf.d===t?S.vf:null,vf=vf0&&vfDone(vf0)?vf0:null,c=currentRound(),st=gStreak(),rt=rigToday(),rg=rigTour();
  const pr=c?Object.keys((S.pron||{})[c.n]||{}).length:0,f=GFILT.some(x=>x[0]===ui.gf)?ui.gf:'',beat=rigBeat(rg,rt);
  /* Tutti i giochi nella stessa griglia: prima i quattro che cambiano ogni giorno, poi gli altri. */
  const all=[
    ['g-giorno','Calciatore del giorno',d&&d.over?(d.won?`Indovinato al ${d.tries.length}° tentativo`:'Oggi non è andata'):d&&d.tries.length?`In corso: ${d.tries.length} ${d.tries.length===1?'tentativo':'tentativi'} su 6`:'Sei indizi, sei tentativi',d&&d.over?'Fatto: domani ce n’è un altro':st?`Serie: ${st} ${st===1?'giorno':'giorni'} di fila`:'',!!(d&&d.over)],
    ['g-vf','Sfida del giorno',vf?`Oggi hai fatto ${vf.score} su 10`:vf0?`In corso: ${vf0.n} ${vf0.n===1?'risposta':'risposte'} su 10`:'Dieci affermazioni per chi segue davvero',vf?'Fatta: domani si cambia':'',!!vf],
    ['g-rigori','Rigori',rt?`Oggi contro ${esc(tN(rt.team))}`:'Una squadra diversa ogni giorno',rt?`${beat?'Battuta oggi. ':''}Giro: ${rg.won.length} su ${rt.order.length}`:'',beat],
    ['g-pron','Pronostici',c?`Giornata ${c.n}: scegli 1, X o 2`:'Tornano con la prossima giornata',c?`${pr} su ${c.matches.length} ${pr===1?'scelta':'scelte'}`:'',false]
  ].concat(GAMES.map(g=>[g[0],g[1],g[2],B[g[3]]?`Record: ${g[4](B[g[3]])}`:'',false]));
  const show=all.filter(x=>!f||(f==='g'?GDAILY.includes(x[0]):(GMETA[x[0]]||[])[2]===f));
  return `<h1>Gioca</h1><p class="muted">Sfide veloci sulla Serie A. ${st?`Serie attuale: <strong>${st} ${st===1?'giorno':'giorni'} di fila</strong> con il calciatore del giorno.`:'Indovina il calciatore del giorno per cominciare una serie.'}</p>${gNeed()}
  <div class="gfilt" role="group" aria-label="Scegli il tipo di gioco">${GFILT.map(x=>`<button class="chip" data-act="gm" data-a="filt" data-v="${x[0]}" aria-pressed="${f===x[0]}">${x[1]}</button>`).join('')}</div>
  <div class="gtiles">${show.map(x=>gTile(x[0],x[1],x[2],x[3],x[4])).join('')}</div>
  <div class="row" style="margin-top:14px"><button class="btn alt block" data-act="gm" data-a="rand">Scegli tu un gioco per me</button></div>
  ${fxChips()}`;}

/* ---- Calciatore del giorno: scelto dalla data, quindi uguale su ogni telefono senza scaricare nulla. ---- */
function dailyPlayer(day){let best=null,bh=Infinity;for(const p of gpool().slice(0,140)){const h=h32(day+'|'+p.id);if(h<bh){bh=h;best=p;}}return best;}
function gClues(p){const s=p.st&&p.st.pv?p.st:null,lo=Math.floor(p.qa/5)*5,sn=surname(p.n);
  return [`Ruolo: <strong>${ROLE[p.r].n.toLowerCase()}</strong>`,
    `Quotazione: <strong>tra ${Math.max(1,lo)} e ${lo+5} crediti</strong>`,
    s?(p.r==='P'?`<strong>${s.pv}</strong> presenze, <strong>${Math.abs(s.gs||0)}</strong> gol subiti`:`<strong>${s.pv}</strong> presenze, <strong>${s.gf||0}</strong> gol, <strong>${s.ass||0}</strong> assist`):'Finora <strong>nessuna presenza</strong> in campionato',
    s?`Fantamedia <strong>${f2(s.fm||s.mv)}</strong>, ${s.amm||0} ${s.amm===1?'ammonizione':'ammonizioni'}`:`Il cognome ha <strong>${sn.replace(/[^A-Za-zÀ-ÿ]/g,'').length} lettere</strong>`,
    `Gioca ${tA(p.t,'nel')}<strong>${esc(p.t)}</strong>`,
    `Il cognome comincia per <strong>${esc(sn.charAt(0).toUpperCase())}</strong>`];}
function gDay(){const S=GS(),t=gday();if(!S.day||S.day.d!==t)S.day={d:t,tries:[],won:false,over:false};return S.day;}
function vGGiorno(){
  if(gNeed())return gTop('Calciatore del giorno')+gNeed();
  const st=gDay(),p=dailyPlayer(st.d),cl=gClues(p),n=st.over?6:Math.min(6,st.tries.length+1);
  let h=`${gTop('Calciatore del giorno')}<p class="muted">È lo stesso per tutti e cambia a mezzanotte. Ogni tentativo sbagliato scopre un indizio in più.</p>
  <div class="panel"><ol class="clues">${cl.slice(0,n).map(x=>`<li>${x}</li>`).join('')}</ol>${!st.over&&n<6?`<p class="small muted">Indizi ancora coperti: ${6-n}.</p>`:''}</div>`;
  if(st.tries.length)h+=`<h2>I tuoi tentativi</h2><div class="gopt">${st.tries.map((id,i)=>{const x=lmap().get(id),ok=id===p.id;return `<div class="gbtn ${ok?'ok':'no'}" style="justify-content:flex-start;min-height:46px">${i+1}. ${esc(x?x.n:'?')}${x?` <span class="muted small">${esc(x.t)}</span>`:''}</div>`;}).join('')}</div>`;
  if(st.over){const k=gStreak();h+=`<div class="panel accent" style="text-align:center">${fig(asPl(p),96)}<h2 style="margin:8px 0 2px">${esc(p.n)}</h2><p class="muted">${ROLE[p.r].n}, ${esc(p.t)}</p>
    <p><strong>${st.won?`Indovinato al ${st.tries.length}° tentativo`:'Stavolta non ci sei arrivato'}</strong>${k?`. Serie: ${k} ${k===1?'giorno':'giorni'} di fila`:''}.</p>
    <div class="row"><button class="btn" data-act="gm" data-a="share">Condividi il risultato</button><button class="btn alt" data-act="open-player" data-id="${esc(p.id)}">Scheda</button></div>
    <p class="small muted">Il prossimo arriva a mezzanotte.</p></div>`;}
  else h+=`<label class="f" for="gq">Chi è? Scrivi il cognome (tentativo ${st.tries.length+1} di 6)</label><input id="gq" type="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Per esempio Martinez" value="${esc(ui.gq||'')}"><div id="gres"></div>`;
  return h;}
function gSearch(q,skip,act,max){q=norm(q||'');if(q.length<2)return '';
  const list=LP().filter(p=>!p.gone&&norm(p.n).includes(q)&&!skip.includes(p.id)).sort((a,b)=>(b.qa||0)-(a.qa||0)).slice(0,max||8);
  return list.length?list.map(p=>`<button class="gbtn" style="width:100%;margin-top:8px;justify-content:flex-start" data-act="gm" data-a="${act}" data-d="${gday()}" data-id="${esc(p.id)}">${rb(p.r)}<span>${esc(p.n)}</span><span class="muted small">${esc(p.t)}</span></button>`).join(''):'<p class="small muted">Nessun calciatore con questo nome.</p>';}
function renderGRes(){const el=$('#gres');if(el)el.innerHTML=gSearch(ui.gq,gDay().tries,'guess');}

/* ---- Sfida del giorno: dieci vero o falso, gli stessi per tutti. Niente domande regalate:
        confronti tra numeri vicini, risultati, calendario e storia. ---- */
const STORIA=['Campione d’Italia 2024-25|Napoli|Inter|Atalanta|Juventus','Campione d’Italia 2023-24|Inter|Milan|Juventus|Napoli','Campione d’Italia 2022-23|Napoli|Milan|Inter|Lazio',
'Campione d’Italia 2021-22|Milan|Inter|Napoli|Juventus','Campione d’Italia 2020-21|Inter|Milan|Juventus|Atalanta','Campione d’Italia 2019-20|Juventus|Inter|Lazio|Atalanta',
'Campione d’Italia 2000-01|Roma|Juventus|Lazio|Milan','Campione d’Italia 1999-2000|Lazio|Juventus|Milan|Inter','Campione d’Italia 1990-91|Sampdoria|Milan|Inter|Napoli',
'Campione d’Italia 1984-85|Verona|Torino|Inter|Juventus','Campione d’Italia 1969-70|Cagliari|Inter|Juventus|Fiorentina','Campione d’Italia 1986-87|Napoli|Juventus|Inter|Milan',
'Campione d’Italia 1975-76|Torino|Juventus|Milan|Inter','Scudetto deciso il 5 maggio 2002|Juventus|Inter|Roma|Milan','Scudetto 2005-06 assegnato a tavolino|Inter|Roma|Milan|Fiorentina',
'Capocannoniere della Serie A 2024-25|Retegui|Kean|Lookman|Lautaro Martínez','Capocannoniere della Serie A 2023-24|Lautaro Martínez|Vlahović|Osimhen|Giroud','Capocannoniere della Serie A 2022-23|Osimhen|Lautaro Martínez|Leão|Dia',
'Capocannoniere della Serie A 2021-22|Immobile|Vlahović|Lautaro Martínez|Abraham','Capocannoniere della Serie A 2020-21|Cristiano Ronaldo|Lukaku|Muriel|Immobile','Capocannoniere della Serie A 2019-20|Immobile|Cristiano Ronaldo|Lukaku|Caputo',
'Gol di Higuaín nel campionato 2015-16|36|33|31|38','Gol di Immobile nel campionato 2019-20|36|29|32|34','Miglior marcatore di sempre in Serie A|Silvio Piola|Francesco Totti|Gunnar Nordahl|Giuseppe Meazza',
'Gol di Francesco Totti in Serie A|250|225|274|198','Record di presenze in Serie A|Gianluigi Buffon|Paolo Maldini|Francesco Totti|Javier Zanetti','Vincitrice del Triplete nel 2010|Inter|Milan|Juventus|Roma',
'Scudetti consecutivi della Juventus dal 2012 al 2020|9|7|8|10','Punti della Juventus nel campionato 2013-14|102|97|100|95','Scudetti consecutivi del Grande Torino|5|3|4|6',
'Allenatore del Napoli campione 2022-23|Spalletti|Sarri|Ancelotti|Gattuso','Allenatore del Napoli campione 2024-25|Conte|Spalletti|Garcia|Mazzarri','Allenatore dell’Inter campione 2023-24|Simone Inzaghi|Conte|Spalletti|Mourinho',
'Allenatore dell’Inter del Triplete|Mourinho|Mancini|Benítez|Leonardo','Allenatore del Milan campione 2021-22|Pioli|Gattuso|Allegri|Giampaolo','Allenatore della Juventus campione 2019-20|Sarri|Allegri|Pirlo|Conte',
'Allenatore dell’Inter campione 2020-21|Conte|Simone Inzaghi|Spalletti|Mancini','Allenatore della Lazio campione 2000|Eriksson|Zoff|Mancini|Zeman','Allenatore della Roma campione 2001|Capello|Zeman|Spalletti|Liedholm',
'Allenatore del Verona campione 1985|Bagnoli|Trapattoni|Liedholm|Bersellini','Allenatore del Milan campione imbattuto 1991-92|Capello|Sacchi|Ancelotti|Zaccheroni','Anno in cui Maradona arrivò al Napoli|1984|1982|1986|1987',
'Stagione del Milan campione senza sconfitte|1991-92|1987-88|1993-94|1998-99','Stagione della Juventus campione senza sconfitte|2011-12|2013-14|2005-06|2016-17','Prima stagione con tre punti per vittoria|1994-95|1990-91|1996-97|1988-89',
'Prima Serie A a girone unico|1929-30|1898|1946-47|1919-20','Città del Derby della Lanterna|Genova|Torino|Roma|Milano','Città del Derby della Mole|Torino|Milano|Genova|Verona',
'La partita chiamata Derby d’Italia|Inter-Juventus|Milan-Juventus|Inter-Milan|Roma-Juventus','Squadra soprannominata «la Dea»|Atalanta|Fiorentina|Lazio|Udinese','Squadra soprannominata «il Grifone»|Genoa|Torino|Verona|Bologna',
'Squadra soprannominata «il Biscione»|Inter|Milan|Juventus|Napoli','Squadra soprannominata «il Diavolo»|Milan|Inter|Roma|Torino','Squadra soprannominata «la Vecchia Signora»|Juventus|Fiorentina|Lazio|Sampdoria',
'Squadra i cui giocatori sono «i Felsinei»|Bologna|Parma|Cagliari|Udinese','Squadra i cui giocatori sono «gli Scaligeri»|Verona|Parma|Udinese|Modena','Mai retrocessa dalla Serie A, tra Inter, Juventus, Milan e Roma|Inter|Juventus|Milan|Roma',
'Il calciatore detto «Rombo di Tuono»|Gigi Riva|Roberto Boninsegna|Gianni Rivera|Sandro Mazzola','Il calciatore detto «il Divin Codino»|Roberto Baggio|Roberto Mancini|Gianfranco Zola|Giuseppe Signori','Il calciatore detto «Pinturicchio»|Alessandro Del Piero|Francesco Totti|Roberto Baggio|Andrea Pirlo',
'Il calciatore detto «il Cigno di Utrecht»|Marco van Basten|Ruud Gullit|Frank Rijkaard|Dennis Bergkamp','Il calciatore detto «l’Imperatore»|Adriano|Ronaldo|Ibrahimović|Vieri','Il calciatore detto «Spillo»|Alessandro Altobelli|Paolo Rossi|Bruno Giordano|Roberto Pruzzo',
'I «gemelli del gol» della Sampdoria campione|Vialli e Mancini|Pulici e Graziani|Baggio e Schillaci|Sivori e Charles','I «gemelli del gol» del Torino campione 1976|Pulici e Graziani|Vialli e Mancini|Rossi e Bettega|Riva e Boninsegna','Minuti di imbattibilità di Buffon nel 2015-16|974|929|903|1001',
'Avversaria dell’Italia nella finale mondiale 2006|Francia|Germania|Brasile|Argentina','Avversaria dell’Italia nella finale di Euro 2020|Inghilterra|Spagna|Francia|Belgio','Commissario tecnico dell’Italia campione del mondo 2006|Lippi|Trapattoni|Prandelli|Donadoni',
'Commissario tecnico dell’Italia campione del mondo 1982|Bearzot|Vicini|Valcareggi|Sacchi','Commissario tecnico dell’Italia campione d’Europa 2021|Mancini|Conte|Ventura|Spalletti','Capocannoniere del Mondiale 1982|Paolo Rossi|Zico|Rummenigge|Boniek',
'Vincitrice della Champions League 2009-10|Inter|Bayern Monaco|Barcellona|Manchester United','Vincitrice dell’Europa League 2023-24|Atalanta|Roma|Bayer Leverkusen|Siviglia','Vincitrice della Conference League 2021-22|Roma|Fiorentina|Feyenoord|West Ham'].map(x=>x.split('|'));
function vfBuild(day){const r=rnd(h32('vf2|'+day)),P=gpool().slice().sort((a,b)=>String(a.id)<String(b.id)?-1:1),out=[],seen=new Set(),cnt={};
  const S=P.filter(p=>gst(p,'pv')>=3),noon=new Date(day+'T12:00:00Z').getTime(),PL=gPlayed(noon-13*3600e3),T=allTeams();
  const TB={};PL.forEach(x=>{const m=x.m;[[m.h,m.hs,m.as],[m.a,m.as,m.hs]].forEach(z=>{const o=TB[z[0]]=TB[z[0]]||{t:z[0],g:0,gf:0,gs:0,pt:0};o.g++;o.gf+=z[1];o.gs+=z[2];o.pt+=z[1]>z[2]?3:z[1]===z[2]?1:0;});});
  const TL=Object.keys(TB).sort().map(k=>TB[k]).filter(o=>o.g>=3),FUT=rounds().filter(g=>g.matches&&g.matches.length>=5&&g.matches.every(m=>kick(m)>noon+36*3600e3)).slice(0,8);
  const near=(a,list,f,lo,hi)=>{const v=f(a),c=list.filter(o=>o!==a&&(o.r===a.r||!a.r)&&Math.abs(f(o)-v)>=lo&&Math.abs(f(o)-v)<=hi);return c.length?gpick(c,r):null;};
  const K=[
    ()=>{const a=gpick(P,r),o=near(a,P,p=>p.qa,1,3);return o&&{q:`${a.n} (${a.t}) ha una quotazione più alta di ${o.n} (${o.t})`,ok:a.qa>o.qa,why:`${a.n} vale ${a.qa} crediti, ${o.n} ne vale ${o.qa}.`};},
    ()=>{const L=S.filter(p=>p.r!=='P'&&gst(p,'gf')>=2);if(!L.length)return null;const a=gpick(L,r),g=gst(a,'gf'),n=r()<.5?g-Math.floor(r()*2):g+1+Math.floor(r()*2);
      return {q:`${a.n} (${a.t}) ha segnato almeno ${n} gol in questo campionato`,ok:g>=n,why:`${a.n} ha segnato ${g} gol.`};},
    ()=>{const M=[['gf','ha segnato più gol di','gol'],['ass','ha fatto più assist di','assist'],['amm','ha preso più ammonizioni di','ammonizioni'],['pv','ha giocato più partite di','presenze']][Math.floor(r()*4)],f=p=>gst(p,M[0]);
      const L=S.filter(p=>(M[0]==='pv'||f(p)>=1)&&(M[0]!=='gf'||p.r!=='P'));if(L.length<2)return null;const a=gpick(L,r),o=near(a,L,f,1,2);
      return o&&{q:`${a.n} (${a.t}) ${M[1]} ${o.n} (${o.t})`,ok:f(a)>f(o),why:`${a.n}: ${f(a)} ${M[2]}. ${o.n}: ${f(o)}.`};},
    ()=>{const L=S.filter(p=>gst(p,'pv')>=5&&(gst(p,'fm')||gst(p,'mv')));if(!L.length)return null;const a=gpick(L,r),fm=gst(a,'fm')||gst(a,'mv'),d=(3+Math.floor(r()*6))*.05,th=Math.round((r()<.5?fm-d:fm+d)*20)/20;
      return Math.abs(th-fm)<.04?null:{q:`${a.n} (${a.t}) ha una fantamedia superiore a ${f2(th)}`,ok:fm>th,why:`La sua fantamedia è ${f2(fm)}.`};},
    ()=>{if(TL.length<4)return null;const k=r()<.5?'gf':'gs',a=gpick(TL,r),o=near(a,TL,x=>x[k],1,4);
      return o&&{q:`${cap(tN(a.t))} ha ${k==='gf'?'segnato':'subito'} più gol ${tN(o.t,'del')}`,ok:a[k]>o[k],why:`${a.t}: ${a[k]} gol ${k==='gf'?'segnati':'subiti'}. ${o.t}: ${o[k]}.`};},
    ()=>{if(TL.length<4)return null;const a=gpick(TL,r),o=near(a,TL,x=>x.pt,1,3);
      return o&&{q:`${cap(tN(a.t))} ha più punti ${tN(o.t,'del')}`,ok:a.pt>o.pt,why:`Fino a ieri: ${a.t} ${a.pt} punti, ${o.t} ${o.pt}.`};},
    ()=>{if(PL.length<5)return null;const x=gpick(PL,r),m=x.m,k=Math.floor(r()*3),tot=m.hs+m.as;
      return {q:`Giornata ${x.g}: ${m.h}‑${m.a} ${k===0?'è finita in pareggio':k===1?`è stata vinta ${tN(m.h,'dal')}`:'ha avuto almeno 3 gol in tutto'}`,ok:k===0?m.hs===m.as:k===1?m.hs>m.as:tot>=3,why:`È finita ${m.hs}‑${m.as}.`};},
    ()=>{if(!T.length)return null;const tm=gpick(T,r),L=P.filter(p=>p.t===tm);if(L.length<3)return null;const s=L.slice().sort((a,b)=>b.qa-a.qa);if(s[0].qa===s[1].qa)return null;const x=r()<.5?s[0]:s[1+Math.floor(r()*2)];
      return {q:`${x.n} è il calciatore più quotato ${tN(tm,'del')}`,ok:x===s[0],why:`Il più quotato ${tN(tm,'del')} è ${s[0].n}, con ${s[0].qa} crediti.`};},
    ()=>{if(!FUT.length)return null;const g=gpick(FUT,r),m=gpick(g.matches,r),yes=r()<.5;if(r()<.5){const tm=yes?m.h:m.a;return {q:`Alla giornata ${g.n} ${tN(tm)} gioca in casa`,ok:yes,why:`In programma c’è ${m.h}‑${m.a}.`};}
      const o=gpick(g.matches.filter(x=>x!==m),r);return {q:`Alla giornata ${g.n} è in programma ${m.h}‑${yes?m.a:o.a}`,ok:yes,why:`In programma c’è ${m.h}‑${m.a}.`};},
    ()=>{const e=gpick(STORIA,r),yes=r()<.5,x=yes?e[1]:e[2+Math.floor(r()*3)];return {q:`${e[0]}: ${x}`,ok:yes,why:`${e[0]}: ${e[1]}.`};}];
  let guard=0;while(out.length<10&&guard++<900){const k=Math.floor(r()*K.length);if((cnt[k]||0)>=(guard>500?5:2))continue;const q=K[k]();if(!q||seen.has(q.q))continue;seen.add(q.q);cnt[k]=(cnt[k]||0)+1;out.push(q);}
  return out;}
const vfDone=v=>v.n==null||v.n>=10;
/* ---- Classifica della Sfida del giorno. Chi finisce la sfida manda nome allenatore e punteggio; la classifica è uguale per tutti.
   Se sul server la classifica non è stata attivata, qui non compare nulla e il resto funziona come prima. ---- */
const boardOn=()=>MODE==='db'&&!!SB&&!ui.bOff&&isOnline();
const boardGone=e=>/could not find|does not exist|PGRST202|42883/i.test(String(e&&e.message||'')+' '+(e&&e.code||''));
function boardClean(d){const row=x=>x&&typeof x==='object'?{nick:String(x.nick||'Allenatore').replace(/[<>"`]/g,'').slice(0,24),score:clamp(Math.round(+x.score)||0,0,10),total:clamp(Math.round(+x.total)||0,0,70),days:clamp(Math.round(+x.days)||0,0,7),me:x.me===true}:null;
  const list=a=>(Array.isArray(a)?a:[]).map(row).filter(Boolean).slice(0,50);return {today:list(d&&d.today),week:list(d&&d.week)};}
/* ---- Classifica tra amici: gruppi privati, si entra con un codice. Chi non è in nessun gruppo non manda il punteggio a nessuno.
   ui.grp: non ancora chiesto (undefined), in arrivo (null), {off} se il server non li offre, {err} se la rete non risponde, {list} altrimenti. ---- */
const grpList=()=>(ui.grp&&ui.grp.list)||[];
function grpCur(){const L=grpList(),S=GS();return L.find(g=>g.id===S.grp)||L[0]||null;}
function grpClean(a){return (Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object'&&x.id).slice(0,5).map(x=>({id:String(x.id).replace(/[^0-9a-zA-Z-]/g,'').slice(0,40),name:String(x.name||'Gruppo').replace(/[<>"`]/g,'').slice(0,30),code:String(x.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8),n:clamp(Math.round(+x.n)||1,1,99)}));}
function grpLoad(force){if(!boardOn()||ui.grp===null||(!force&&ui.grp!==undefined))return;ui.grp=null;const me=UID;
  const end=v=>{if(UID!==me)return;ui.grp=Object.assign({at:Date.now()},v);ui.board=null;if(ui.view==='g-vf'||ui.view==='dashboard')softRender();};
  SB.rpc('tactiq_group_list').then(({data,error})=>{if(error){if(boardGone(error)){ui.bOff=true;end({off:true});}else end({err:1});}else end({list:grpClean(data)});},()=>end({err:1}));}
function boardLoad(force){const d=gday(),B=ui.board,G=grpCur();if(!boardOn()||!G||ui.bBusy||(!force&&B&&B.d===d&&B.g===G.id&&Date.now()-B.at<60000))return;ui.bBusy=true;
  const end=x=>{ui.bBusy=false;ui.board=Object.assign({d,g:G.id,at:Date.now()},x);if(ui.view==='g-vf')softRender();};
  SB.rpc('tactiq_group_board',{p_group:G.id,p_day:d}).then(({data,error})=>{if(error){if(boardGone(error))ui.bOff=true;end({err:1});}else end({data:boardClean(data)});},()=>end({err:1}));}
function boardSend(){const S=GS(),v=S.vf;if(!boardOn()||!grpList().length||S.noBoard||!v||v.d!==gday()||!vfDone(v)||v.sent||ui.bSend)return;ui.bSend=true;
  SB.rpc('tactiq_score_put',{p_day:v.d,p_score:v.score,p_nick:String(D.profile&&D.profile.nick||'').slice(0,24)}).then(({data,error})=>{ui.bSend=false;
    if(error){if(boardGone(error))ui.bOff=true;return;}if(data==='ok'){v.sent=1;saveDoc('profile');boardLoad(true);}},()=>{ui.bSend=false;});}
function boardHtml(){const S=GS();if(!boardOn())return '';grpLoad();const GR=ui.grp;if(!GR||GR.off)return '';
  const nd='<p class="small muted">Classifica non disponibile in questo momento.</p>';
  if(GR.err){if(Date.now()-(GR.at||0)>60000)grpLoad(true);return nd;}
  const more=`<div class="row"><button class="btn alt" data-act="gm" data-a="grp-new">Crea un gruppo</button><button class="btn alt" data-act="gm" data-a="grp-join">Ho un codice</button></div>`;
  if(!GR.list.length)return `<h2>Classifica tra amici</h2><div class="panel"><p>Sfida i tuoi amici sulla Sfida del giorno: crea un gruppo e manda loro il codice, oppure entra con il codice che ti hanno dato.</p>${more}<p class="small muted" style="margin-top:8px">Finché non sei in un gruppo il tuo punteggio non viene mandato a nessuno.</p></div>`;
  boardSend();boardLoad();const G=grpCur(),B=ui.board&&ui.board.d===gday()&&ui.board.g===G.id?ui.board:null;
  const li=(x,i,val,sub)=>`<li class="${x.me?'me':''}"><span class="pos">${i+1}</span><span class="nm">${esc(x.nick)}${x.me?' <small>(tu)</small>':''}</span><span><b>${val}</b>${sub?` <small>${sub}</small>`:''}</span></li>`;
  let h=`<h2>Classifica tra amici</h2>${GR.list.length>1?`<div class="chips" role="group" aria-label="Scegli il gruppo">${GR.list.map(g=>`<button class="chip" data-act="gm" data-a="grp-sel" data-v="${esc(g.id)}" aria-pressed="${g.id===G.id}">${esc(g.name)}</button>`).join('')}</div>`:''}`;
  if(!B)h+='<p class="small muted">Carico la classifica…</p>';
  else if(B.err||!B.data)h+=ui.bOff?'':nd;
  else{const T=B.data.today,W=B.data.week;
    h+=`<h3>Classifica di oggi · ${esc(G.name)}</h3><div class="panel">${T.length?`<ol class="brd">${T.map((x,i)=>li(x,i,x.score,'su 10')).join('')}</ol>`:'<p class="muted">Oggi nel gruppo non ha ancora giocato nessuno.</p>'}
  <p class="small muted" style="margin-top:8px">Vale il risultato della sfida di oggi. A parità di punti, sta davanti chi ha finito prima.</p></div>`;
    if(W.length&&W.some(x=>x.days>1))h+=`<h3>Ultimi 7 giorni</h3><div class="panel"><ol class="brd">${W.map((x,i)=>li(x,i,x.total,`in ${x.days} ${x.days===1?'sfida':'sfide'}`)).join('')}</ol></div>`;}
  h+=`<div class="panel"><p style="margin:0">Gruppo <strong>${esc(G.name)}</strong>, ${G.n} ${G.n===1?'iscritto':'iscritti'}. Codice per entrare: <strong class="rcode" style="font-size:18px;padding:2px 8px;display:inline-block">${esc(G.code)}</strong></p><div class="row" style="margin-top:10px"><button class="btn" data-act="gm" data-a="grp-share">Invita un amico</button></div>
  <details class="more"><summary>Altri gruppi e uscita</summary>${more}<button class="btn alt block" data-act="gm" data-a="grp-leave" style="margin-top:8px">${ui.arm==='grpleave'?'Tocca ancora per uscire dal gruppo':'Esci da questo gruppo'}</button></details></div>`;
  h+=S.noBoard?`<p class="small muted">Hai scelto di non comparire in classifica. <button class="linkb" data-act="gm" data-a="board-on">Torna in classifica</button></p>`
    :`<p class="small muted">Nella classifica gli amici dei tuoi gruppi vedono il tuo nome allenatore e il punteggio, nient’altro. <button class="linkb" data-act="gm" data-a="board-off">Non voglio comparire</button></p>`;
  return h;}
/* Mentre si gioca la classifica resta nascosta, ma l'ingresso ai gruppi deve esserci: chi riceve un invito lo cerca subito. */
function grpHint(){if(!boardOn())return '';grpLoad();const GR=ui.grp;if(!GR||GR.off||GR.err)return '';const G=grpCur();
  return `<p class="small muted" style="text-align:center;margin-top:16px">${G?`Giochi nel gruppo <strong>${esc(G.name)}</strong>: la classifica compare a fine sfida. <button class="lnk" data-act="gm" data-a="grp-join">Ho un altro codice</button>`:`Giochi con gli amici? <button class="lnk" data-act="gm" data-a="grp-join">Ho un codice</button> · <button class="lnk" data-act="gm" data-a="grp-new">Crea un gruppo</button>`}</p>`;}
function vGVf(){
  const S=GS(),t=gday(),top=gTop('Sfida del giorno');if(gNeed())return top+gNeed();
  const playing=ui.gm&&ui.gm.k==='vf'&&ui.gm.d===t&&!ui.gm.done;
  if(S.vf&&S.vf.d===t&&vfDone(S.vf)&&!playing)return top+`<div class="panel accent"><div class="score"><b>${S.vf.score}/10</b></div><p>${gJudge(S.vf.score,10)}</p><p class="small muted">La sfida è una al giorno, uguale per tutti: la prossima arriva a mezzanotte.</p><div class="row"><a class="btn" href="#gioca">Altri giochi</a></div></div>${boardHtml()}`;
  if(!playing){const pr=S.vf&&S.vf.d===t?S.vf:null;ui.gm={k:'vf',d:t,items:vfBuild(t),i:pr?pr.n:0,score:pr?pr.score:0,ans:null};}
  const M=ui.gm,q=M.items[M.i];if(!q)return top+gNeed();
  const cls=v=>M.ans==null?'':v===q.ok?'ok':v===M.ans?'no':'';
  return top+`${gHead(M.i+1,M.items.length,M.score,'Domanda')}${gQ(esc(q.q))}
  <div class="gopt two"><button class="gbtn ${cls(true)}" data-act="gm" data-a="vf" data-v="1" ${M.ans!=null?'disabled':''}>Vero</button><button class="gbtn ${cls(false)}" data-act="gm" data-a="vf" data-v="0" ${M.ans!=null?'disabled':''}>Falso</button></div>
  ${M.ans!=null?`<div class="note">${esc(q.why)}</div>${gNextBtn(M.i+1>=M.items.length)}`:''}${grpHint()}`;}

/* ---- Pronostici: 1, X o 2 sulle partite della giornata; i punti arrivano da soli con i risultati. ---- */
const pronKey=m=>norm(m.h)+'|'+norm(m.a);
const pronSign=m=>m.hs>m.as?'1':m.hs<m.as?'2':'X';
function pronScore(g){const P=(GS().pron||{})[g.n];if(!P)return null;let ok=0,tot=0,played=0;
  for(const m of g.matches){const s=P[pronKey(m)];if(!s)continue;tot++;if(m.hs!=null&&m.as!=null){played++;if(pronSign(m)===s)ok++;}}return tot?{ok,tot,played}:null;}
function vGPron(){const S=GS(),c=currentRound();let h=gTop('Pronostici');
  if(!c)h+=`<div class="note">Non c’è una giornata in arrivo: i pronostici tornano con il prossimo turno.</div>`;
  else{const P=(S.pron||{})[c.n]||{},now=Date.now();
    h+=`<p class="muted">Giornata ${c.n}. Scegli <strong>1</strong> se vince chi gioca in casa, <strong>X</strong> per il pareggio, <strong>2</strong> se vince chi è in trasferta. Puoi cambiare idea fino all’inizio di ogni partita.</p><div class="panel">`+
    c.matches.slice().sort((a,b)=>kick(a)-kick(b)).map(m=>{const k=pronKey(m),off=isOff(m),fin=m.hs!=null&&m.as!=null,lock=off||fin||!(kick(m)>now),my=P[k];
      return `<div class="pron"><p style="margin:0"><strong>${esc(m.h)}‑${esc(m.a)}</strong>${fin?` <span class="muted">${m.hs}‑${m.as}</span>`:''}<br><span class="small muted">${off?esc(m.note):esc(fmtDate(m))}${lock&&!fin&&!off?' · iniziata':''}</span></p>
      <div class="pron-b">${['1','X','2'].map(s=>`<button class="chip ${fin&&my===s?(pronSign(m)===s?'ok':'no'):''}" data-act="gm" data-a="pron" data-g="${c.n}" data-m="${esc(k)}" data-s="${s}" aria-pressed="${my===s}" ${lock?'disabled':''} aria-label="${esc(m.h)}‑${esc(m.a)}: ${s}">${s}</button>`).join('')}</div></div>`;}).join('')+`</div>`;}
  const all=rounds().filter(g=>(S.pron||{})[g.n]).map(g=>({g,s:pronScore(g)})).filter(x=>x.s&&x.s.played).sort((a,b)=>b.g.n-a.g.n);
  if(all.length){const tot=all.reduce((s,x)=>s+x.s.ok,0);h+=`<h2>Come sono andati</h2><div class="panel"><p>Totale della stagione: <strong>${tot}</strong> ${tot===1?'pronostico preso':'pronostici presi'}.</p>${all.slice(0,6).map(x=>`<p class="muted" style="margin:4px 0">Giornata ${x.g.n}: <strong>${x.s.ok}</strong> su ${x.s.played}</p>`).join('')}</div>`;}
  return h;}

/* ---- Chi ne ha di più? Si va avanti finché non si sbaglia. ---- */
function piuNext(M){const R=Math.random,P=gpool(),has=P.some(p=>gst(p,'pv')>0);
  const pl=(n,a,b)=>`${n} ${n===1?a:b}`;
  const mets=[['la quotazione più alta',p=>p.qa,x=>pl(x,'credito','crediti'),0]];
  if(has)mets.push(['più gol',p=>gst(p,'gf'),x=>x+' gol',1],['la fantamedia più alta',p=>gst(p,'fm')||gst(p,'mv'),x=>f2(x),2],['più presenze',p=>gst(p,'pv'),x=>pl(x,'presenza','presenze'),2],['più assist',p=>gst(p,'ass'),x=>x+' assist',1]);
  for(let g=0;g<300;g++){const m=gpick(mets,R);let pool=m[3]===1?P.filter(p=>p.r!=='P'&&gst(p,'pv')>=3):m[3]===2?P.filter(p=>gst(p,'pv')>=3):P;if(pool.length<2)continue;
    const a=gpick(pool,R),b=gpick(pool,R);if(a.id===b.id)continue;const va=m[1](a),vb=m[1](b);if(va===vb)continue;
    M.q={a,b,lab:m[0],va:m[2](va),vb:m[2](vb),win:va>vb?'a':'b'};M.ans=null;return;}
  M.q=null;}
function vGPiu(){const top=gTop('Chi ne ha di più?');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='piu'){ui.gm={k:'piu',i:0,score:0,ans:null};piuNext(ui.gm);}
  const M=ui.gm,q=M.q;if(!q)return top+gNeed();
  const card=(k,p,v)=>`<button class="gbtn col ${M.ans==null?'':q.win===k?'ok':M.ans===k?'no':''}" data-act="gm" data-a="piu" data-v="${k}" ${M.ans!=null?'disabled':''}>${fig(asPl(p),64)}<span>${esc(p.n)}</span><span class="muted small">${esc(p.t)}</span><strong ${M.ans!=null?'':'style="visibility:hidden"'}>${M.ans!=null?v:'0'}</strong></button>`;
  let h=top+`<div class="ghead"><span>Risposte giuste di fila</span><span><strong>${M.score}</strong>${(GS().best||{}).piu?` · record ${GS().best.piu}`:''}</span></div>
  ${gQ(`Chi ha ${q.lab}?`)}<div class="gopt two">${card('a',q.a,q.va)}${card('b',q.b,q.vb)}</div>`;
  if(M.done)h+=gEnd(`${M.score} di fila`,M.score?gJudge(M.score,8):'Capita: riparti subito.',M.rec);
  return h;}

/* ---- Quanto costa? Dieci quotazioni: più ti avvicini, più punti. ---- */
function vGCosta(){const top=gTop('Quanto costa?');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='costa')ui.gm={k:'costa',items:gshuf(gpool().slice(0,150),Math.random).slice(0,10),max:100,i:0,score:0,ans:null,v:null};
  const M=ui.gm,mx=Math.max(20,Math.ceil(gpool()[0].qa/5)*5);
  if(M.done)return top+gEnd(`${M.score}/100`,gJudge(M.score,80),M.rec);
  const p=M.items[M.i];if(M.v==null)M.v=Math.round(mx/3);
  return top+`${gHead(M.i+1,M.items.length,M.score)}<div class="panel" style="text-align:center">${fig(asPl(p),84)}<h2 style="margin:8px 0 2px">${esc(p.n)}</h2><p class="muted" style="margin:0">${ROLE[p.r].n}, ${esc(p.t)}</p></div>
  ${M.ans==null?`<label class="f" for="gcs">La sua quotazione: <strong id="gcv">${M.v}</strong> crediti</label><input id="gcs" type="range" min="1" max="${mx}" step="1" value="${M.v}"><div class="ghead" style="margin-top:0"><span>1</span><span>${mx}</span></div><p class="small muted">10 punti se la indovini, uno in meno per ogni credito di distanza.</p><button class="btn block" data-act="gm" data-a="costa">Conferma</button>`
    :`<div class="gbtn ${M.pts>=8?'ok':M.pts<=3?'no':''}" style="margin:12px 0"><span>Vale <strong>${p.qa}</strong> ${p.qa===1?'credito':'crediti'}. Tu hai detto ${M.ans}: <strong>${M.pts}</strong> ${M.pts===1?'punto':'punti'}.</span></div>${gNextBtn(M.i+1>=M.items.length)}`}`;}

/* ---- Metti in ordine: quattro calciatori, dal primo all'ultimo. ---- */
function ordineBuild(){const P=gpool(),R=Math.random,S=P.filter(p=>gst(p,'pv')>=3),out=[];let g=0;
  const K=[['dal più quotato al meno quotato',p=>p.qa,P,x=>x+' cr.'],['da chi ha segnato di più a chi ha segnato di meno',p=>gst(p,'gf'),S.filter(p=>p.r!=='P'),x=>x+' gol'],
    ['da chi ha più presenze a chi ne ha meno',p=>gst(p,'pv'),S,x=>x+' pres.'],['dalla fantamedia più alta alla più bassa',p=>gst(p,'fm')||gst(p,'mv'),S,x=>f2(x)]].filter(k=>k[2].length>=12);
  while(out.length<8&&g++<400&&K.length){const k=gpick(K,R),ps=gshuf(k[2],R).slice(0,4);if(new Set(ps.map(k[1])).size<4)continue;
    out.push({ps,lab:k[0],val:ps.map(p=>k[3](k[1](p))),rank:ps.slice().sort((a,b)=>k[1](b)-k[1](a)).map(p=>String(p.id))});}
  return out;}
function vGOrdine(){const top=gTop('Metti in ordine');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='ordine')ui.gm={k:'ordine',items:ordineBuild(),i:0,score:0,ans:null,sel:[]};
  const M=ui.gm;if(M.done)return top+gEnd(`${M.score}/${M.items.length}`,gJudge(M.score,M.items.length),M.rec);
  const q=M.items[M.i];if(!q)return top+gNeed();const sel=M.sel||[];
  return top+gHead(M.i+1,M.items.length,M.score)+gQ(`Toccali in ordine: ${q.lab}.`)+`<div class="gopt two">${q.ps.map((p,j)=>{const id=String(p.id),s=sel.indexOf(id),ok=M.ans!=null&&q.rank.indexOf(id)===s;
    return `<button class="gbtn col ${M.ans!=null?(ok?'ok':'no'):s>=0?'sel':''}" data-act="gm" data-a="ord" data-id="${esc(id)}" ${M.ans!=null||s>=0?'disabled':''}><span class="gnum">${M.ans!=null?q.rank.indexOf(id)+1:s>=0?s+1:'·'}</span><span>${esc(p.n)}</span><span class="muted small">${esc(p.t)}</span><strong ${M.ans!=null?'':'style="visibility:hidden"'}>${M.ans!=null?q.val[j]:'0'}</strong></button>`;}).join('')}</div>
  ${M.ans!=null?gNextBtn(M.i+1>=M.items.length):sel.length?`<button class="btn alt block" data-act="gm" data-a="ord-undo">Annulla l’ultimo</button>`:''}`;}

/* ---- L'intruso: quattro calciatori, tre hanno qualcosa in comune. L'argomento è dichiarato. ---- */
function intrusoBuild(){const P=gpool(),T=gteams(),out=[],R=Math.random;let guard=0;
  const S=P.filter(p=>p.r!=='P'&&gst(p,'pv')>=5),two=(A,B)=>A.length>=3&&B.length>=1?[gshuf(A,R).slice(0,3),gpick(B,R)]:null;
  const K=[
    ()=>{const tm=gpick(T,R),x=two(P.filter(p=>p.t===tm),P.filter(p=>p.t!==tm));return x&&['la squadra in cui giocano',x,`Gli altri tre giocano ${tN(tm,'nel')}; ${x[1].n} gioca ${tN(x[1].t,'nel')}.`];},
    ()=>{const ro=gpick(ORDER,R),x=two(P.filter(p=>p.r===ro),P.filter(p=>p.r!==ro));return x&&['il ruolo',x,`Gli altri tre sono ${ROLE[ro].pl.toLowerCase()}; ${x[1].n} è ${x[1].r==='A'?'tra gli':'tra i'} ${ROLE[x[1].r].pl.toLowerCase()}.`];},
    ()=>{const x=two(S.filter(p=>gst(p,'gf')>=3),S.filter(p=>gst(p,'gf')===0));return x&&['i gol segnati in questo campionato',x,`Gli altri tre hanno segnato almeno 3 gol; ${x[1].n} non ha ancora segnato.`];},
    ()=>{const x=two(S.filter(p=>gst(p,'ass')>=3),S.filter(p=>gst(p,'ass')===0));return x&&['gli assist in questo campionato',x,`Gli altri tre hanno fatto almeno 3 assist; ${x[1].n} nessuno.`];},
    ()=>{const n=[5,4,3].find(n=>S.filter(p=>gst(p,'amm')>=n).length>=6);if(!n)return null;const x=two(S.filter(p=>gst(p,'amm')>=n),S.filter(p=>gst(p,'amm')===0));return x&&['le ammonizioni prese',x,`Gli altri tre hanno preso almeno ${n} ammonizioni; ${x[1].n} nessuna.`];},
    ()=>{const hi=P[Math.min(P.length-1,25)].qa,lo=P[Math.min(P.length-1,130)].qa;if(hi<=lo+3)return null;const x=two(P.filter(p=>p.qa>=hi),P.filter(p=>p.qa<=lo));return x&&['la quotazione',x,`Gli altri tre valgono almeno ${hi} crediti; ${x[1].n} ne vale ${x[1].qa}.`];}];
  while(out.length<10&&guard++<500){const k=Math.floor(R()*K.length);if(guard<300&&out.filter(o=>o.k===k).length>=3)continue;const x=K[k]();if(!x)continue;
    out.push({k,topic:x[0],opts:gshuf(x[1][0].concat(x[1][1]),R),odd:String(x[1][1].id),why:x[2]});}
  return out;}
function vGIntruso(){const top=gTop('L’intruso');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='intruso')ui.gm={k:'intruso',items:intrusoBuild(),i:0,score:0,ans:null};
  const M=ui.gm;if(M.done)return top+gEnd(`${M.score}/${M.items.length}`,gJudge(M.score,M.items.length),M.rec);
  const q=M.items[M.i];if(!q)return top+gNeed();
  return top+gHead(M.i+1,M.items.length,M.score)+gQ('Tre hanno qualcosa in comune. Chi non c’entra?',`Argomento: <strong style="color:var(--text)">${q.topic}</strong>`)+
    gMC(M,q.opts.map(p=>({v:String(p.id),h:`<span>${esc(p.n)}</span>`})),q.odd)+(M.ans!=null?`<div class="note">${esc(q.why)}</div>${gNextBtn(M.i+1>=M.items.length)}`:'');}

/* ---- Di che squadra è? Quindici nomi, otto secondi l'uno. ---- */
const SQ_T=8000;
function sqArm(){const M=ui.gm;clearTimeout(M.tm);M.t0=Date.now();const i=M.i;
  M.tm=setTimeout(()=>{if(ui.gm===M&&M.i===i&&M.ans==null&&ui.view==='g-squadra'){M.ans='';sfx('tempo');render();gAuto(M,1800);}},SQ_T);}
function vGSquadra(){const top=gTop('Di che squadra è?');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='squadra'){const T=gteams(),R=Math.random;
    ui.gm={k:'squadra',items:gshuf(gpool().slice(0,170),R).slice(0,15).map(p=>({p,opts:gshuf([p.t].concat(gshuf(T.filter(x=>x!==p.t),R).slice(0,3)),R)})),i:0,score:0,ans:null};sqArm();}
  const M=ui.gm;if(M.done)return top+gEnd(`${M.score}/${M.items.length}`,gJudge(M.score,M.items.length),M.rec);
  const q=M.items[M.i],el=Math.min(SQ_T,Date.now()-M.t0)/1000;
  return top+`${gHead(M.i+1,M.items.length,M.score)}<div class="gbar">${M.ans==null?`<i style="animation-duration:${SQ_T/1000}s;animation-delay:-${el.toFixed(2)}s"></i>`:''}</div>
  <div class="panel" style="text-align:center"><p class="muted" style="margin:0">${M.ans===''?'Tempo scaduto':ROLE[q.p.r].n}</p><h2 style="margin:4px 0">${esc(q.p.n)}</h2></div>`+
  gMC(M,q.opts.map(tm=>({v:tm,h:`${crest(tm,26)}<span>${esc(tm)}</span>`})),q.p.t);}

/* ---- I primi cinque: una classifica da ricostruire, con tre errori a disposizione. ---- */
function top5Build(){const R=Math.random,L=LP().filter(p=>!p.gone&&p.qa>0&&p.n&&ROLE[p.r]),has=L.some(p=>gst(p,'pv')>0),A=[],B=[],C=[];
  ORDER.forEach(r=>A.push([`I cinque ${ROLE[r].pl.toLowerCase()} più quotati`,L.filter(p=>p.r===r),p=>p.qa,x=>x+' crediti']));
  allTeams().forEach(t=>B.push([`I cinque calciatori più quotati ${tN(t,'del')}`,L.filter(p=>p.t===t),p=>p.qa,x=>x+' crediti']));
  if(has){C.push(['I cinque migliori marcatori del campionato',L,p=>gst(p,'gf'),x=>x+' gol'],['I cinque calciatori con più assist',L,p=>gst(p,'ass'),x=>x+' assist']);
    ['D','C'].forEach(r=>C.push([`I cinque ${ROLE[r].pl.toLowerCase()} che hanno segnato di più`,L.filter(p=>p.r===r),p=>gst(p,'gf'),x=>x+' gol']));}
  const cats=gshuf([A,B,C].filter(x=>x.length),R);
  for(const cat of cats.concat(cats))for(const v of gshuf(cat,R)){const s=v[1].slice().sort((a,b)=>v[2](b)-v[2](a));if(s.length<6||v[2](s[4])<=v[2](s[5])||v[2](s[4])<=0)continue;
    return {lab:v[0],list:s.slice(0,5).map(p=>({id:p.id,n:p.n,t:p.t,v:v[3](v[2](p))}))};}
  return null;}
function vGTop5(){const top=gTop('I primi cinque');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='top5'){const q=top5Build();ui.gm={k:'top5',q,found:[],wrong:[],lives:3,score:0};ui.tq='';}
  const M=ui.gm,q=M.q;if(!q)return top+gNeed();
  let h=top+`<div class="ghead"><span>Trovati: <strong>${M.found.length}</strong> su 5</span><span>Errori rimasti: <strong>${M.lives}</strong></span></div>${gQ(esc(q.lab),'Scrivili nell’ordine che vuoi.')}
  <div class="gopt">${q.list.map((x,i)=>{const f=M.found.includes(x.id);return `<div class="gbtn ${f?'ok':M.done?'no':''}" style="justify-content:space-between;min-height:48px"><span>${i+1}. ${f||M.done?esc(x.n)+` <span class="muted small">${esc(x.t)}</span>`:'<span class="muted">?</span>'}</span>${f||M.done?`<strong>${x.v}</strong>`:''}</div>`;}).join('')}</div>`;
  if(M.wrong.length)h+=`<p class="small muted" style="margin-bottom:6px">Non in classifica:</p><div class="row" style="gap:6px;flex-wrap:wrap">${M.wrong.map(x=>`<span class="gbtn no" style="min-height:36px;padding:6px 12px;font-size:14px">${esc(x)}</span>`).join('')}</div>`;
  if(M.done)h+=gEnd(`${M.score}/5`,M.score===5?'Li sapevi tutti.':gJudge(M.score,5),M.rec);
  else h+=`<label class="f" for="tq">Scrivi un nome</label><input id="tq" type="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Cerca un calciatore" value="${esc(ui.tq||'')}"><div id="tres"></div>`;
  return h;}
function renderTRes(){const el=$('#tres'),M=ui.gm;if(el&&M&&M.k==='top5')el.innerHTML=gSearch(ui.tq,M.found.concat(M.wrongId||[]),'top5');}

/* ---- Partite e risultati: dodici domande sul calendario, metà «contro chi gioca?» e metà «com'è finita?».
        Finché i risultati in calendario sono pochi, le domande sono tutte sugli avversari. ---- */
function controBuild(tot){const R=Math.random,c=currentRound(),out=[],seen=new Set();let G=rounds().filter(g=>g.matches&&g.matches.length>=5),n=0;tot=tot||12;
  if(c){const N=G.filter(g=>g.n>=c.n-5&&g.n<=c.n+8);if(N.length>=3)G=N;}
  while(out.length<tot&&n++<500&&G.length){const g=gpick(G,R),m=gpick(g.matches,R),home=R()<.5,tm=home?m.h:m.a,opp=home?m.a:m.h,key=g.n+'|'+tm;if(seen.has(key))continue;seen.add(key);
    const others=gshuf([...new Set(g.matches.flatMap(x=>[x.h,x.a]))].filter(x=>x!==tm&&x!==opp),R).slice(0,3);if(others.length<3)continue;out.push({kind:'c',g:g.n,tm,opp,home,ok:opp,opts:gshuf([opp].concat(others),R)});}
  return out;}
const SCORES=['0-0','1-0','0-1','1-1','2-0','0-2','2-1','1-2','2-2','3-0','3-1','1-3','3-2','2-3','0-3','4-1'];
function finitaBuild(tot){const R=Math.random;return gshuf(gPlayed(),R).slice(0,tot||10).map(x=>{const sc=x.m.hs+'-'+x.m.as;return {kind:'f',g:x.g,m:x.m,score:sc,ok:sc,opts:gshuf([sc].concat(gshuf(SCORES.filter(s=>s!==sc),R).slice(0,3)),R)};});}
/* Una domanda sugli avversari non deve riguardare una partita che compare anche tra i risultati: le due si svelerebbero a vicenda. */
function partiteBuild(){const R=Math.random,F=finitaBuild(6),f=F.length>=4?F:[];
  const c=controBuild(20).filter(x=>!f.some(y=>y.g===x.g&&(y.m.h===x.tm||y.m.a===x.tm))).slice(0,12-f.length);
  return gshuf(f.concat(c),R);}
function vGPartite(){const top=gTop('Partite e risultati');
  if(!ui.gm||ui.gm.k!=='cal')ui.gm={k:'cal',items:partiteBuild(),i:0,score:0,ans:null};
  const M=ui.gm;if(M.done)return top+gEnd(`${M.score}/${M.items.length}`,gJudge(M.score,M.items.length),M.rec);
  const q=M.items[M.i];if(!q)return top+`<div class="note">Per questo gioco serve il calendario del campionato.</div>`;
  const head=top+gHead(M.i+1,M.items.length,M.score,'Domanda');
  if(q.kind==='c')return head+`<div class="panel" style="text-align:center"><p class="muted" style="margin:0">Giornata ${q.g}, ${q.home?'in casa':'in trasferta'}</p><h2 style="margin:6px 0;display:flex;gap:8px;align-items:center;justify-content:center">${crest(q.tm,30)}${esc(q.tm)}</h2><p class="muted" style="margin:0">contro chi gioca?</p></div>`+
    gMC(M,q.opts.map(tm=>({v:tm,h:`${crest(tm,26)}<span>${esc(tm)}</span>`})),q.ok);
  return head+`<div class="panel" style="text-align:center"><p class="muted" style="margin:0">Giornata ${q.g}</p><h2 style="margin:6px 0;display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap">${crest(q.m.h,28)}${esc(q.m.h)} <span class="muted">‑</span> ${esc(q.m.a)}${crest(q.m.a,28)}</h2><p class="muted" style="margin:0">com’è finita?</p></div>`+
    gMC(M,q.opts.map(s=>({v:s,h:`<span class="big">${s.replace('-',' ‑ ')}</span>`})),q.ok);}

/* ---- Quiz storico: dieci domande sulla storia della Serie A e del calcio italiano. ---- */
function storiaPick(R){const out=[],hit=(a,b)=>{const l=norm(a[0]),r=norm(b[1]);return r.length>=4&&l.includes(r);};
  for(const e of gshuf(STORIA,R)){if(out.length>=10)break;if(out.some(o=>hit(o,e)||hit(e,o)||norm(o[1])===norm(e[1])))continue;out.push(e);}return out;}
function vGStoria(){const top=gTop('Quiz storico'),R=Math.random;
  if(!ui.gm||ui.gm.k!=='storia')ui.gm={k:'storia',items:storiaPick(R).map(e=>({l:e[0],ok:e[1],opts:gshuf(e.slice(1),R)})),i:0,score:0,ans:null};
  const M=ui.gm;if(M.done)return top+gEnd(`${M.score}/${M.items.length}`,gJudge(M.score,M.items.length),M.rec);
  const q=M.items[M.i];
  return top+gHead(M.i+1,M.items.length,M.score,'Domanda')+gQ(esc(q.l))+gMC(M,q.opts.map(o=>({v:o,h:`<span>${esc(o)}</span>`})),q.ok);}

/* ---- Punizione: il cursore corre avanti e indietro, va fermato nella zona verde. ---- */
function punSet(M){const w=Math.max(.08,.3-M.score*.02);M.zw=w;M.za=.04+Math.random()*(.92-w);M.per=Math.max(700,1800-M.score*80);M.t0=Date.now();M.res=null;}
function punPos(M){try{const mk=$('#pkm'),bar=$('#pkb');if(mk&&bar&&typeof mk.getBoundingClientRect==='function'){const a=mk.getBoundingClientRect(),b=bar.getBoundingClientRect();if(b&&b.width>0)return (a.left+a.width/2-b.left)/b.width;}}catch(e){}
  const ph=((Date.now()-M.t0)%M.per)/M.per;return ph<.5?ph*2:2-ph*2;}
function vGPunizione(){const top=gTop('Punizione');
  if(!ui.gm||ui.gm.k!=='pun'){ui.gm={k:'pun',i:0,score:0,lives:3};punSet(ui.gm);}
  const M=ui.gm,el=((Date.now()-M.t0)/1000).toFixed(2);
  let h=top+`<div class="ghead"><span>Gol: <strong>${M.score}</strong>${(GS().best||{}).pun?` · record ${GS().best.pun}`:''}</span><span>Tiri rimasti: <strong>${M.lives}</strong></span></div>`;
  if(M.done)return h+gEnd(`${M.score} gol`,M.score?gJudge(M.score,12):'Serve un po’ di mira: riprova.',M.rec);
  return h+`<p class="muted">Tocca «Tira» quando il cursore è dentro la zona verde. A ogni gol la zona si stringe e il cursore accelera.</p>
  <div class="pkbar ${M.res?(M.res.ok?'ok':'no'):''}" id="pkb"><span class="pkz" style="left:${(M.za*100).toFixed(1)}%;width:${(M.zw*100).toFixed(1)}%"></span>${M.res?`<i style="left:${(M.res.pos*100).toFixed(1)}%"></i>`:`<i id="pkm" class="run" style="animation-duration:${(M.per/2000).toFixed(3)}s;animation-delay:-${el}s"></i>`}</div>
  <button class="btn block" style="min-height:64px;font-size:20px" data-act="gm" data-a="pun" ${M.res?'disabled':''}>${M.res?(M.res.ok?'Gol!':'Fuori'):'Tira'}</button>`;}

/* ---- Memory: sei calciatori e le loro squadre, a carte coperte. ---- */
function memBuild(){const R=Math.random,ps=[],seen=new Set();for(const p of gshuf(gpool().slice(0,120),R)){if(seen.has(p.t))continue;seen.add(p.t);ps.push(p);if(ps.length===6)break;}
  const cards=[];ps.forEach((p,i)=>{cards.push({pair:i,kind:'p',p});cards.push({pair:i,kind:'t',p});});return gshuf(cards,R);}
function vGMemory(){const top=gTop('Memory');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='memory')ui.gm={k:'memory',i:0,cards:memBuild(),open:[],found:[],moves:0,lock:false};
  const M=ui.gm,B=(GS().best||{}).memory;
  return top+`<div class="ghead"><span>Mosse: <strong>${M.moves}</strong>${B?` · record ${B}`:''}</span><span>Coppie: <strong>${M.found.length}</strong> su 6</span></div>
  <p class="muted">Abbina ogni calciatore alla sua squadra.</p><div class="mem">${M.cards.map((c,j)=>{const f=M.found.includes(c.pair),o=f||M.open.includes(j);
    return `<button class="${f?'ok':o?(M.lock?'no':'up'):''}" data-act="gm" data-a="mem" data-j="${j}" ${f?'disabled':''} aria-label="${o?esc(c.kind==='p'?c.p.n:c.p.t):'Carta coperta'}">${o?(c.kind==='p'?`<span>${esc(c.p.n)}</span>`:`${crest(c.p.t,30)}<span class="small">${esc(c.p.t)}</span>`):'<span class="q">?</span>'}</button>`;}).join('')}</div>
  ${M.done?gEnd(`${M.moves} mosse`,M.moves<=9?'Memoria da fuoriclasse.':M.moves<=13?'Ottima partita.':'Fatta. Si può fare con meno mosse.',M.rec):''}`;}

/* ---- Rigori: ogni giorno una squadra diversa, la stessa per tutti; ogni venti giorni l'ordine viene
        tirato a sorte di nuovo. Il giro invece è personale: una squadra battuta resta battuta finché non
        le hai battute tutte, anche saltando dei giorni. Si riparte da zero solo il giorno dopo averlo finito. ---- */
const RZ=['in alto a sinistra','in alto al centro','in alto a destra','in basso a sinistra','in basso al centro','in basso a destra'];
function rigOrder(c,T){let o=gshuf(T,rnd(h32('giro|'+c)));if(o.length>1){const p=gshuf(T,rnd(h32('giro|'+(c-1))));if(p[p.length-1]===o[0])o=o.slice(1).concat(o[0]);}return o;}
function rigToday(day){const T=allTeams();if(!T.length)return null;const a=(day||gday()).split('-'),i=Math.round(Date.UTC(+a[0],+a[1]-1,+a[2])/864e5),n=T.length,c=Math.floor(i/n),order=rigOrder(c,T);
  return {team:order[i%n],c,order,pos:i%n};}
function rigTour(){const S=GS(),T=allTeams(),d=gday();let R=S.rig;
  if(!R||typeof R!=='object'||!Array.isArray(R.won)||(R.done&&R.done!==d))R=S.rig={won:[]};
  if(T.length&&R.won.some((x,i)=>!T.includes(x)||R.won.indexOf(x)!==i))R.won=R.won.filter((x,i)=>T.includes(x)&&R.won.indexOf(x)===i);
  return R;}
/* Battuta proprio oggi? Non basta che sia nell'elenco: una squadra battuta settimane fa torna a essere quella del giorno.
   Chi arriva dalla versione col giro a calendario non ha la data: lì vale il vecchio criterio (stesso giro di venti giorni). */
const rigBeat=(R,t)=>!!(t&&R.won.includes(t.team)&&(R.d===gday()||(R.d==null&&R.c===t.c)));
/* Le squadre che mancano al giro e fra quanti giorni tornano a essere quella del giorno: prima il resto del
   sorteggio in corso, poi quello successivo, che si conosce già. Dalla più vicina alla più lontana. */
function rigMiss(R,t){const T=allTeams(),n=t.order.length,nx=rigOrder(t.c+1,T);
  return t.order.filter(x=>!R.won.includes(x)).map(x=>{const i=t.order.indexOf(x);return {team:x,in:i>=t.pos?i-t.pos:n-t.pos+nx.indexOf(x)};}).sort((a,b)=>a.in-b.in);}
const rigIn=k=>k===0?'oggi':k===1?'domani':`tra ${k} giorni`;
function rigSquad(tm){const L=LP().filter(p=>!p.gone&&p.t===tm),k=L.filter(p=>p.r==='P').sort((a,b)=>(gst(b,'pv')-gst(a,'pv'))||(b.qa-a.qa))[0];
  const sh=L.filter(p=>p.r!=='P').sort((a,b)=>(gst(b,'gf')-gst(a,'gf'))||(b.qa-a.qa)).slice(0,11).map(p=>surname(p.n));
  return {keeper:k?surname(k.n):'il portiere',sh:sh.length?sh:['l’avversario']};}
function rigNew(){const t=rigToday(),wins=GS().rigW||0;return {k:'rig',d:gday(),opp:t?t.team:'gli avversari',sq:t?rigSquad(t.team):{keeper:'il portiere',sh:['l’avversario']},me:[],cpu:[],turn:'shoot',last:null,wins:wins||0,over:false};}
const rigShooter=M=>M.sq.sh[M.cpu.length%M.sq.sh.length];
function rigCpu(topP,cols){const r=Math.random(),c=r<cols[0]?0:r<cols[0]+cols[1]?1:2;return (Math.random()<topP?0:3)+c;}
function rigRes(shot,keep){if(shot<3&&Math.random()<.1)return 'out';if(shot===keep)return 'save';if(shot%3===keep%3&&Math.random()<.3)return 'save';return 'goal';}
/* Chiude il tiro appena fatto e passa la mano: serve anche quando si esce dal gioco prima dell'avanzamento automatico. */
function rigSettle(M){const was=M.last;M.last=null;if(was)M.turn=was.turn==='shoot'?'save':'shoot';rigCheck(M);}
function rigCheck(M){const a=M.me.filter(Boolean).length,b=M.cpu.filter(Boolean).length,na=M.me.length,nb=M.cpu.length;let end=false;
  if(na<=5&&nb<=5){if(a>b+(5-nb)||b>a+(5-na))end=true;else if(na===5&&nb===5&&a!==b)end=true;}
  else if(na===nb&&a!==b)end=true;
  if(end){M.over=true;M.won=a>b;GS().rigW=M.won?M.wins+1:0;if(M.won){M.wins++;const R=rigTour(),t=rigToday();if(t&&t.team===M.opp){M.had=R.won.includes(M.opp)&&!rigBeat(R,t);R.d=gday();
        if(!R.won.includes(M.opp)){R.won.push(M.opp);M.first=true;if(t.order.every(x=>R.won.includes(x))){M.giro=true;R.done=gday();GS().giri=(GS().giri||0)+1;}}}}
    M.rec=gBest('rigori',M.wins);saveDoc('profile');if(M.won)confetti();}}
/* Tu sei il verde di TACTIQ, l'avversario ha i colori della sua squadra: così si vede subito chi tira e chi para. */
const RIGME=['#FFFFFF','var(--accent)'];
const rigGreen=c=>{const m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(c||''));if(!m)return false;const r=parseInt(m[1],16),g=parseInt(m[2],16),b=parseInt(m[3],16);return g>110&&g>r*1.5&&g>b*1.5;};
const rigCols=M=>{const t=teamInfo(M.opp);return rigGreen(t.c1)&&!rigGreen(t.c2)?[t.c2,t.c1]:[t.c1,t.c2];};
/* Le toppe e le cuciture del pallone, in un riquadro 40×40: servono al disegno dei Rigori e a quello sul campo (gBall). */
const BALLP=['M20 13.8L25.9 18.1L23.6 25L16.4 25L14.1 18.1zM20 8.6L16.7 6.8L15.1 3.8A17 17 0 0 1 24.9 3.8L23.3 6.8zM30.8 16.5L31.5 12.8L33.8 10.3A17 17 0 0 1 36.9 19.7L33.6 19.1zM26.7 29.2L30.4 28.7L33.5 30.2A17 17 0 0 1 25.5 36L25.1 32.6zM13.3 29.2L14.9 32.6L14.5 36A17 17 0 0 1 6.5 30.2L9.6 28.7zM9.2 16.5L6.4 19.1L3.1 19.7A17 17 0 0 1 6.2 10.3L8.5 12.8z','M20 13.8L20 8.6M23.3 6.8L31.5 12.8M25.9 18.1L30.8 16.5M33.6 19.1L30.4 28.7M23.6 25L26.7 29.2M25.1 32.6L14.9 32.6M16.4 25L13.3 29.2M9.6 28.7L6.4 19.1M14.1 18.1L9.2 16.5M8.5 12.8L16.7 6.8'];
const rigBall=(c1,c2)=>`<svg class="rgi" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" style="fill:${c1}"/><path d="${BALLP[0]}" style="fill:${c2}"/><path d="${BALLP[1]}" style="fill:none;stroke:${c2};stroke-width:1.5;stroke-linecap:round"/><circle cx="20" cy="20" r="17" style="fill:none;stroke:var(--text);stroke-width:2"/></svg>`;
const rigGlove=(c1,c2)=>`<svg class="rgi" viewBox="0 0 40 40" aria-hidden="true"><path d="M9.5 21.5V11a2.5 2.5 0 0 1 5 0V7.5a2.5 2.5 0 0 1 5 0V6.5a2.5 2.5 0 0 1 5 0v2a2.5 2.5 0 0 1 5 0v15.5c0 5-3.5 7.5-9 7.5-4 0-6.5-1.5-8.5-4.5l-5.5-8a2.4 2.4 0 0 1 3.8-2.9z" style="fill:${c1};stroke:var(--text);stroke-width:2;stroke-linejoin:round"/><path d="M14.5 11v8M19.5 8v11M24.5 9v10" style="fill:none;stroke:${c2};stroke-width:1.6;stroke-linecap:round;opacity:.8"/><rect x="12" y="31" width="16" height="6.5" rx="2.5" style="fill:${c2};stroke:var(--text);stroke-width:2"/></svg>`;
function vGRigori(){const top=gTop('Rigori');if(!rigToday())return top+(gNeed()||'<div class="note">Per i rigori serve l’elenco delle squadre: lo carica l’amministratore di TACTIQ.</div>');
  if(ui.gm&&ui.gm.k==='rig'&&ui.gm.last&&!ui.gm.over&&!ui.gm.tm0)rigSettle(ui.gm);
  if(!ui.gm||ui.gm.k!=='rig'||(ui.gm.d!==gday()&&(ui.gm.over||!ui.gm.me.length)))ui.gm=rigNew();
  const M=ui.gm,a=M.me.filter(Boolean).length,b=M.cpu.filter(Boolean).length,L=M.last,R=rigTour(),t=rigToday();
  const dots=x=>x.map(g=>`<i class="${g?'g':'m'}"></i>`).join('')+'<i></i>'.repeat(Math.max(0,5-x.length));
  let h=top+`<p class="muted">La squadra cambia ogni giorno ed è la stessa per tutti. Oggi tocca ${esc(tN(M.opp,'al'))}.${t&&t.team===M.opp&&!M.over&&R.won.includes(M.opp)&&!rigBeat(R,t)?' L’hai già battuta in questo giro: oggi giochi per la serie di vittorie.':''}</p>
  <div class="panel" style="text-align:center"><div class="rig-s"><span style="display:flex;flex-direction:column;align-items:center;gap:2px"><span style="display:inline-flex;gap:6px;align-items:center">${rigBall(RIGME[0],RIGME[1]).replace('class="rgi"','class="rgi" style="width:22px;height:22px"')}Tu</span><span class="dots">${dots(M.me)}</span></span><b>${a} – ${b}</b><span style="display:flex;flex-direction:column;align-items:center;gap:2px"><span style="display:inline-flex;gap:6px;align-items:center">${crest(M.opp,22)}${esc(M.opp)}</span><span class="dots">${dots(M.cpu)}</span></span></div></div>`;
  const miss=t&&!R.done?rigMiss(R,t):[],mTxt=miss.length?`<p class="small" style="margin:0 0 10px">${miss.length===1?'Ti manca solo':'Le prossime che ti mancano'}: ${miss.slice(0,4).map(m=>`<strong>${esc(m.team)}</strong> ${rigIn(m.in)}`).join(', ')}${miss.length>4?` e altre ${miss.length-4}`:''}.</p>`:'';
  const tour=t?`<h2>Il giro delle ${t.order.length} squadre</h2><div class="panel"><p class="small muted" style="margin-top:0">Battute in questo giro: <strong style="color:var(--text)">${R.won.length}</strong> su ${t.order.length}. ${R.done?'Giro completato: da domani si riparte da zero.':'Restano segnate anche se salti dei giorni. Battute tutte, si riparte da zero.'}${+GS().giri>0?` Giri completati finora: <strong style="color:var(--text)">${+GS().giri}</strong>.`:''}</p>${mTxt}<div class="giro">${t.order.map((x,i)=>`<span class="${R.won.includes(x)?'w':''} ${i===t.pos?'now':''}" title="${esc(x)}">${crest(x,26)}</span>`).join('')}</div></div>`:'';
  if(M.over)return h+`<div class="panel accent"><p><strong>${M.won?`Hai battuto ${esc(tN(M.opp))}.`:`Ha vinto ${esc(tN(M.opp))}.`}</strong> ${M.won?(M.giro?'Con questa hai battuto tutte le squadre del giro!':M.first?`Squadre battute in questo giro: ${R.won.length} su ${t?t.order.length:20}.`:`${M.had?'L’avevi già battuta in questo giro: conta una volta sola. ':''}Vittorie di fila: ${M.wins}.`):'Puoi riprovarci subito.'}</p>${M.rec?'<p><strong>Nuovo record di vittorie di fila!</strong></p>':''}
    <div class="row"><button class="btn" data-act="gm" data-a="${M.won?'rig-go':'again'}">${M.won?'Gioca un’altra serie':'Riprova'}</button><a class="btn alt" href="#gioca">Altri giochi</a></div><p class="small muted">Domani si cambia squadra.</p></div>${tour}`;
  const shoot=(L?L.turn:M.turn)==='shoot',good=L&&(L.turn==='shoot'?L.res==='goal':L.res!=='goal');
  const msg=!L?(shoot?'Scegli dove tirare.':'Scegli dove tuffarti.')
    :L.turn==='shoot'?(L.res==='goal'?`Gol! ${esc(M.sq.keeper)} battuto.`:L.res==='save'?`Parata di ${esc(M.sq.keeper)}!`:'Alto sopra la traversa.')
    :(L.res==='goal'?`Gol di ${esc(L.who)}.`:L.res==='save'?`Hai parato il rigore di ${esc(L.who)}!`:`${esc(L.who)} calcia fuori.`);
  const oc=rigCols(M),ballOf=s=>s?rigBall(RIGME[0],RIGME[1]):rigBall(oc[0],oc[1]),gloveOf=s=>s?rigGlove(oc[0],oc[1]):rigGlove(RIGME[1],RIGME[0]);
  h+=`<div class="rig-turn ${shoot?'me':'opp'}" style="--rc:${esc(oc[0])}">${ballOf(shoot)}<span class="tx">${shoot?'Tiri tu':`Tira ${esc(tN(M.opp))}`}<small>${shoot?`In porta ${esc(M.sq.keeper)}, con i guanti ${esc(tN(M.opp,'del'))}`:`Sul dischetto ${esc(L?L.who:rigShooter(M))}: in porta ci sei tu`}</small></span>${gloveOf(shoot)}</div>
  <p class="gq" style="margin:10px 0 0">${msg}</p>
  <div class="goal-top">${[0,1,2].map(c=>`<span>${L&&L.res==='out'&&L.z%3===c?ballOf(shoot):''}</span>`).join('')}</div>
  <div class="goal ${L?(good?'ok':'no'):''}">${[0,1,2,3,4,5].map(z=>{const ball=L&&L.res!=='out'&&L.z===z,gl=L&&L.kz===z;return `<button data-act="gm" data-a="rig" data-z="${z}" ${L?'disabled':''} aria-label="${shoot?'Tira':'Tuffati'} ${RZ[z]}">${gl?gloveOf(shoot):''}${ball?ballOf(shoot):''}</button>`;}).join('')}</div>
  <p class="small muted">Cinque rigori a testa, poi a oltranza. In alto è più difficile da parare, ma ogni tanto finisce fuori. Vittorie di fila: ${M.wins}${(GS().best||{}).rigori?` (record ${GS().best.rigori})`:''}.</p>${tour}`;
  return h;}

/* Toglie i doppioni da un elenco, secondo una chiave (per esempio il cognome). */
const guniq=(C,key)=>{const seen=new Set();return C.filter(p=>{const k=key(p);if(seen.has(k))return false;seen.add(k);return true;});};
/* ---- Lettera per lettera: il cognome è nascosto e si scopre una lettera alla volta. ---- */
function letBuild(){const C=gpool().filter(p=>/^[A-Za-zÀ-ÿ]{5,10}$/.test(surname(p.n))&&/^[a-z]{5,10}$/.test(norm(surname(p.n))));
  return guniq(gshuf(C,Math.random),p=>norm(surname(p.n))).slice(0,6).map(p=>({p,w:norm(surname(p.n)).toUpperCase()}));}
function vGLettere(){const top=gTop('Lettera per lettera');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='lettere')ui.gm={k:'lettere',items:letBuild(),max:6,i:0,score:0,ans:null,tried:[],err:0};
  const M=ui.gm;if(M.done)return top+gEnd(`${M.score}/${M.items.length}`,gJudge(M.score,M.items.length),M.rec);
  const q=M.items[M.i];if(!q)return top+gNeed();const tr=M.tried||[],err=M.err||0;
  return top+gHead(M.i+1,M.items.length,M.score)+gQ('Che cognome è?',`${ROLE[q.p.r].n}${err>=3||M.ans?`, ${esc(q.p.t)}`:''} · errori rimasti <span class="lives" role="img" aria-label="${6-err} su 6">${'<i></i>'.repeat(Math.max(0,6-err))}${'<i class="x"></i>'.repeat(Math.min(6,err))}</span>`)+
  `<div class="aslots ${M.ans==='ok'?'ok':M.ans==='no'?'no':''}">${q.w.split('').map(ch=>`<span>${M.ans||tr.includes(ch)?ch:''}</span>`).join('')}</div>
  ${M.ans?'':`<div class="lkeys">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(ch=>`<button data-act="gm" data-a="let" data-l="${ch}" class="${tr.includes(ch)?(q.w.includes(ch)?'ok':'no'):''}" ${tr.includes(ch)?'disabled':''} aria-label="Lettera ${ch}">${ch}</button>`).join('')}</div>
  <p class="small muted">Sei errori al massimo. Dopo tre errori compare la squadra.</p>`}${M.ans==='no'?`<p class="small muted">Era ${esc(q.p.n)}.</p>`+gNextBtn(M.i+1>=M.items.length):''}`;}

/* ---- Incroci: griglia 3×3. In ogni casella va un calciatore che rispetta sia il tema della riga sia quello della colonna.
   I temi nascono dai dati di TACTIQ (squadra, ruolo, numeri della stagione) e la griglia viene proposta solo se ogni
   casella ha davvero una risposta e se le nove caselle si possono riempire con nove calciatori diversi. ---- */
const BGT=90000;
function bgThemes(L){const out=[],has=L.some(p=>gst(p,'pv')>0),S=(k,fam,lab,why,f)=>out.push({k,fam,lab,why,f});
  [...new Set(L.map(p=>p.t))].forEach(t=>out.push({k:'t|'+t,fam:'t',team:t,lab:t,why:`non gioca ${tN(t,'nel')}`,f:p=>p.t===t}));
  S('r|P','r','Portiere','non è un portiere',p=>p.r==='P');S('r|D','r','Difensore','non è un difensore',p=>p.r==='D');S('r|C','r','Centrocampista','non è un centrocampista',p=>p.r==='C');S('r|A','r','Attaccante','non è un attaccante',p=>p.r==='A');
  S('qa20','qa','Quotazione da 20 in su','ha una quotazione sotto 20',p=>p.qa>=20);S('qa10','qa','Quotazione da 10 in su','ha una quotazione sotto 10',p=>p.qa>=10);
  if(has){S('gf1','gf','Almeno 1 gol','non ha ancora segnato',p=>gst(p,'gf')>=1);S('gf3','gf','Almeno 3 gol','non ha almeno 3 gol',p=>gst(p,'gf')>=3);S('gf5','gf','Almeno 5 gol','non ha almeno 5 gol',p=>gst(p,'gf')>=5);
    S('as1','as','Almeno 1 assist','non ha ancora fatto assist',p=>gst(p,'ass')>=1);S('as3','as','Almeno 3 assist','non ha almeno 3 assist',p=>gst(p,'ass')>=3);
    S('am3','am','Almeno 3 ammonizioni','non ha almeno 3 ammonizioni',p=>gst(p,'amm')>=3);S('am5','am','Almeno 5 ammonizioni','non ha almeno 5 ammonizioni',p=>gst(p,'amm')>=5);
    S('am0','am','Mai ammonito, con almeno 8 presenze','è stato ammonito o ha meno di 8 presenze',p=>gst(p,'pv')>=8&&!gst(p,'amm'));
    S('pv10','pv','Almeno 10 presenze','non ha almeno 10 presenze',p=>gst(p,'pv')>=10);S('es1','es','Almeno un’espulsione','non è mai stato espulso',p=>gst(p,'esp')>=1);
    S('fm65','fm','Fantamedia da 6,5 in su','ha una fantamedia sotto 6,5 o meno di 5 presenze',p=>gst(p,'pv')>=5&&gst(p,'fm')>=6.5);}
  return out;}
/* Nove calciatori diversi per nove caselle: abbinamento a catena, restituisce un calciatore per casella oppure null. */
function bgSolve(cand){const own=new Map(),sol=Array(cand.length).fill(null);
  const tryCell=(i,seen)=>{for(const id of cand[i]){if(seen.has(id))continue;seen.add(id);if(!own.has(id)||tryCell(own.get(id),seen)){own.set(id,i);sol[i]=id;return true;}}return false;};
  for(let i=0;i<cand.length;i++)if(!tryCell(i,new Set()))return null;return sol;}
function bgNew(R){R=R||Math.random;const L=LP().filter(p=>!p.gone&&p.n&&p.t&&ROLE[p.r]),known=new Set(gpool().map(p=>String(p.id))),T=bgThemes(L),teams=T.filter(c=>c.fam==='t'),other=T.filter(c=>c.fam!=='t');
  const M={k:'bg',rows:null,cols:null,ok:[],sol:[],grid:Array(9).fill(null),cell:null,err:0,bad:null,msg:'',on:false,score:0};
  for(let n=0;n<400&&!M.rows;n++){
    /* le squadre stanno su un solo lato: un calciatore ha una squadra sola */
    const nt=R()<.5?2:3,A=gshuf(teams,R).slice(0,nt).concat(gshuf(other,R).slice(0,3-nt)),fams=new Set(A.map(c=>c.fam==='t'?c.k:c.fam)),B=[];
    for(const c of gshuf(other,R)){if(B.length>=3)break;if(fams.has(c.fam)||(c.fam==='r'&&B.filter(x=>x.fam==='r').length>=2))continue;if(c.fam!=='r')fams.add(c.fam);B.push(c);}
    if(A.length<3||B.length<3)continue;const rows=R()<.5?gshuf(A,R):gshuf(B,R),cols=rows.every(c=>A.includes(c))?gshuf(B,R):gshuf(A,R),ok=[],cand=[];let good=true;
    for(let i=0;i<9&&good;i++){const r=rows[Math.floor(i/3)],c=cols[i%3],ps=L.filter(p=>r.f(p)&&c.f(p)).sort((a,b)=>(b.qa||0)-(a.qa||0));
      /* ogni casella deve avere almeno due risposte, di cui una nota a tutti */
      if(ps.length<2||!ps.some(p=>known.has(String(p.id))))good=false;else{ok.push(new Set(ps.map(p=>String(p.id))));cand.push(ps.slice(0,14).map(p=>String(p.id)));}}
    if(!good)continue;const sol=bgSolve(cand);if(!sol)continue;M.rows=rows;M.cols=cols;M.ok=ok;M.sol=sol;}
  return M;}
const bgP=id=>LP().find(p=>String(p.id)===String(id));
const bgSec=M=>Math.max(0,Math.ceil((M.end-Date.now())/1000));
const bgRec=v=>v>=100?`griglia completa con ${v-100} secondi d’anticipo`:`${v} ${v===1?'casella':'caselle'} su 9`;
/* Il risultato da mandare agli amici: quali caselle sono piene, mai i nomi scritti dentro. */
function bgShare(M){const n=M.grid.filter(x=>x!=null).length,g=[0,1,2].map(r=>[0,1,2].map(c=>M.grid[r*3+c]!=null?'🟩':'⬜').join('')).join('\n');
  return `TACTIQ · Incroci\n${g}\n${n===9?`Griglia completa con ${M.left} ${M.left===1?'secondo':'secondi'} d’anticipo`:`${n} ${n===1?'casella':'caselle'} su 9`}, ${M.err?`${M.err} ${M.err===1?'errore':'errori'}`:'nessun errore'}\nTemi: ${M.rows.map(c=>c.lab).join(', ')} × ${M.cols.map(c=>c.lab).join(', ')}`;}
function bgEnd(M){clearTimeout(M.tm);M.done=true;const n=M.grid.filter(x=>x!=null).length;M.left=bgSec(M);M.score=n===9?100+M.left:n;M.rec=gBest('bg',M.score);saveDoc('profile');if(n===9)confetti();}
/* Uscendo dall'app (schermo spento, un'altra app in primo piano) il tempo si ferma e riparte al rientro. */
function bgHold(){const M=ui.gm;if(!M||M.k!=='bg'||!M.on||M.done)return;
  if(document.visibilityState==='hidden'){if(M.hold==null){M.hold=Math.max(0,M.end-Date.now());clearTimeout(M.tm);}}
  else if(M.hold!=null){M.end=Date.now()+M.hold;M.t0=M.end-BGT;M.hold=null;if(ui.view==='g-incroci'){bgTick(M);render();}}}
document.addEventListener('visibilitychange',bgHold);
function bgTick(M){clearTimeout(M.tm);M.tm=setTimeout(()=>{if(ui.gm!==M||ui.view!=='g-incroci'||M.done)return;if(Date.now()>=M.end){sfx('tempo');bgEnd(M);render();return;}const el=$('#bgT');if(el)el.textContent=bgSec(M);bgTick(M);},250);}
function renderBRes(){const el=$('#bres'),M=ui.gm;if(el&&M&&M.k==='bg'&&M.on&&!M.done&&M.cell!=null)el.innerHTML=gSearch(ui.bq,M.grid.filter(x=>x!=null).map(id=>(bgP(id)||{}).id),'bg-pick',5);}
function vGIncroci(){const top=gTop('Incroci');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='bg'){ui.gm=bgNew();ui.bq='';}
  const M=ui.gm,B=(GS().best||{}).bg;if(!M.rows)return top+'<div class="note">Per questo gioco servono più calciatori e più squadre nel listone: li carica l’amministratore di TACTIQ.</div>';
  if(!M.on)return top+`<div class="panel"><p class="gq">Riempi la griglia in 90 secondi.</p><p class="small muted">In ogni casella va un calciatore che rispetta sia il tema della riga sia quello della colonna. Ogni calciatore vale per una casella sola. Tocca una casella, scrivi il cognome e sceglilo dall’elenco: gli errori non tolgono punti, ma il tempo corre.${B?` Il tuo record: ${bgRec(B)}.`:''}</p><button class="btn block" data-act="gm" data-a="bg-go">Via</button></div>`;
  const n=M.grid.filter(x=>x!=null).length,lab=c=>`<div class="bgl">${c.team?crest(c.team,20):''}<span>${esc(c.lab)}</span></div>`;
  const cell=i=>{const r=M.rows[Math.floor(i/3)],c=M.cols[i%3],p=M.grid[i]!=null?bgP(M.grid[i]):null;
    if(p)return `<div class="bgc ok"><span>${esc(surname(p.n))}</span></div>`;
    if(M.done){const used=new Set(M.grid.filter(x=>x!=null).map(String)),id=!used.has(M.sol[i])?M.sol[i]:[...M.ok[i]].find(x=>!used.has(x)),q=id!=null?bgP(id):null;return `<div class="bgc miss"><span>${q?esc(surname(q.n)):'–'}</span></div>`;}
    const sel=M.cell===i;return `<button class="bgc ${sel?'sel':''} ${M.bad===i?'no':''}" data-act="gm" data-a="bg-cell" data-i="${i}" aria-pressed="${sel}" aria-label="Casella: ${esc(r.lab)} e ${esc(c.lab)}">${sel?'?':'+'}</button>`;};
  let h=top+`<div class="ghead"><span>Caselle: <strong>${n}</strong> su 9${M.err?` · errori: ${M.err}`:''}</span><span>Tempo: <strong id="bgT">${M.done?M.left:bgSec(M)}</strong> s</span></div>${M.done?'':`<div class="rft" role="presentation"><i style="animation-duration:${BGT/1000}s;animation-delay:-${((Date.now()-M.t0)/1000).toFixed(2)}s"></i></div>`}`;
  if(!M.done){if(M.msg)h+=`<p class="small" role="status" style="color:var(--bad);margin:0 0 6px">${esc(M.msg)}</p>`;
    if(M.cell!=null){const r=M.rows[Math.floor(M.cell/3)],c=M.cols[M.cell%3];
      h+=`<label class="f" for="bq" style="margin-top:4px">${esc(r.lab)} <span class="muted">e</span> ${esc(c.lab)}</label><input id="bq" type="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Scrivi un cognome" value="${esc(ui.bq||'')}"><div id="bres"></div>`;}
    else h+='<p class="small muted">Tocca una casella per cominciare.</p>';}
  h+=`<div class="bgg"><div></div>${M.cols.map(lab).join('')}${[0,1,2].map(r=>lab(M.rows[r])+[0,1,2].map(c=>cell(r*3+c)).join('')).join('')}</div>`;
  if(M.done)return h+gEnd(n===9?'Incroci!':`${n}/9`,n===9?`Griglia completa con ${M.left} secondi d’anticipo.`:`Tempo scaduto. ${n<9?'Nelle caselle tratteggiate trovi un calciatore che andava bene.':''}`,M.rec)+`<button class="btn alt block" data-act="gm" data-a="bg-share">Condividi il risultato</button><p class="small muted">Nel messaggio ci sono la griglia a quadretti, il tempo e i temi: i nomi dei calciatori no.</p>`;
  return h;}

/* ---- Serpentina: palla al piede tra i difensori, liberi di muoversi in ogni direzione; ogni dieci righe arriva la porta.
   Si gioca in tempo reale su un campo disegnato. La velocità sale poco alla volta con i secondi di gioco. ---- */
const SPS=[30,90,150,210,270],SPH=360,SPZ=205,SPV=330,SPB={x0:20,x1:280,y0:140,y1:335};
function spNew(){const t=rigToday();return {k:'serp',opp:t?t.team:'',on:false,x:150,y:290,tx:150,ty:290,kx:0,ky:0,keys:{},drag:null,rows:[],next:1.1,free:[0,1,2,3,4],nrow:0,t:0,off:0,dist:0,score:0,dod:0,goals:0,lives:3,inv:0,flash:null};}
/* Velocità del campo in punti al secondo: parte da 150 e cresce di 3,2 ogni secondo, fino a 440. */
const spSpeed=M=>Math.min(440,150+3.2*M.t);
/* Secondi tra una riga e la successiva: da 1,25 scendono piano fino a 0,55. */
const spGap=M=>Math.max(.55,1.25-M.t*.008);
/* Ogni riga lascia sempre un varco a non più di una posizione di distanza da ciascun varco della riga prima. */
function spSpawn(M,R){M.nrow++;
  if(M.nrow%10===0){M.rows.push({y:-40,goal:true,kx:150});M.free=[0,1,2,3,4];return;}
  const t=M.t,prev=M.free.length===5?[]:M.free;let k=R()<Math.min(.35,t/170)?4:R()<Math.min(.6,.15+t/60)?3:R()<.75?2:1,free=null;
  for(;k>=1&&!free;k--)for(let i=0;i<30&&!free;i++){const f=gshuf([0,1,2,3,4],R).slice(0,5-k).sort((a,b)=>a-b);if(prev.every(p=>f.some(l=>Math.abs(l-p)<=1)))free=f;}
  if(!free)free=[0,1,2,3,4].filter(l=>l!==2);
  const d=[0,1,2,3,4].filter(l=>!free.includes(l));
  /* un difensore da solo, dopo i primi secondi, può venire a pressare: si sposta piano verso di te */
  M.rows.push({y:-40,d,xs:d.map(l=>SPS[l]),ch:d.length===1&&t>15&&R()<.5,coin:R()<.35?gpick(free,R):null});M.free=free;}
function spStep(M,dt,R){if(!M.on||M.done||!(dt>0))return;M.t+=dt;const v=spSpeed(M),dy=v*dt;M.off=(M.off+dy)%80;M.dist+=dy;M.inv=Math.max(0,M.inv-dt);
  if(M.flash&&(M.flash.t-=dt)<=0)M.flash=null;
  /* frecce (a schermo o da tastiera): otto direzioni alla stessa velocità; con il dito il calciatore segue lo spostamento */
  const K=M.keys||{},sx=Math.sign(M.kx+(K.ArrowRight?1:0)-(K.ArrowLeft?1:0)),sy=Math.sign(M.ky+(K.ArrowDown?1:0)-(K.ArrowUp?1:0));
  if(sx||sy){const q=(sx&&sy?.7071:1)*SPV*dt;M.tx=M.x+sx*q;M.ty=M.y+sy*q;}
  M.tx=clamp(M.tx,SPB.x0,SPB.x1);M.ty=clamp(M.ty,SPB.y0,SPB.y1);
  {const ex=M.tx-M.x,ey=M.ty-M.y,el=Math.hypot(ex,ey),mx=800*dt;if(el<=mx){M.x=M.tx;M.y=M.ty;}else{M.x+=ex/el*mx;M.y+=ey/el*mx;}}
  M.next-=dt;if(M.next<=0){spSpawn(M,R);M.next+=spGap(M);}
  for(const r of M.rows){r.y+=dy;if(r.done)continue;
    if(r.goal){const lim=M.y-30;
      /* il portiere ti segue finché la porta è lontana, poi resta dov'è: basta uno scatto all'ultimo per spiazzarlo */
      if(r.y<lim-v*.3){const st=Math.min(110,50+M.t*.7)*dt,e=M.x-r.kx;r.kx=clamp(r.kx+(Math.abs(e)<=st?e:Math.sign(e)*st),40,260);}
      if(r.y>=lim){r.done=true;if(Math.abs(M.x-r.kx)>44){M.goals++;M.score+=10;M.flash={t:1.1,txt:'GOL!',ok:true};sfx('gol');}else{M.flash={t:1.1,txt:'Parata!',ok:false};sfx('parata');}}
      continue;}
    if(r.ch&&r.y<M.y){const st=45*dt,e=M.x-r.xs[0];r.xs[0]+=Math.abs(e)<=st?e:Math.sign(e)*st;}
    for(const x of r.xs){const a=(M.x-x)/32,b=(M.y-r.y)/22;if(a*a+b*b<1){r.hit=true;if(M.inv<=0){M.lives--;M.inv=1.3;M.flash={t:.9,txt:'Palla persa',ok:false};sfx('no');if(M.lives<=0){M.done=true;return;}}}}
    if(r.coin!=null){const a=(M.x-SPS[r.coin])/26,b=(M.y-r.y)/26;if(a*a+b*b<1){r.coin=null;M.score+=3;M.flash={t:.6,txt:'+3',ok:true};sfx('ok');}}
    /* riga superata: vale doppio se in quel momento sei oltre la linea d'attacco */
    if(r.y>M.y+24){r.done=true;if(!r.hit){const z=M.y<SPZ?2:1;M.dod++;M.score+=z;if(z>1&&!M.flash)M.flash={t:.5,txt:'×2',ok:true};}}}
  M.rows=M.rows.filter(r=>r.y<SPH+50);}
const spHud=M=>`<span>Punti: <strong>${M.score}</strong></span><span>Velocità: <strong>×${(spSpeed(M)/150).toFixed(1).replace('.',',')}</strong></span><span>Palloni: <strong>${'●'.repeat(Math.max(0,M.lives))}${'○'.repeat(3-Math.max(0,M.lives))}</strong></span>`;
function spDraw(M,cv){const c=cv.getContext('2d');if(!c||!c.fillRect)return;const dpr=Math.min(2,window.devicePixelRatio||1),w=+cv.clientWidth||300,W=Math.round(w*dpr);
  if(cv.width!==W){cv.width=W;cv.height=Math.round(W*SPH/300);}const k=cv.width/300;c.setTransform(k,0,0,k,0,0);
  for(let y=-80+M.off;y<SPH;y+=80){c.fillStyle='#0E5A36';c.fillRect(0,y,300,40);c.fillStyle='#0B4E2E';c.fillRect(0,y+40,300,40);}
  c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=2;c.strokeRect(5,-10,290,SPH+20);
  {const inz=M.y<SPZ;c.strokeStyle=inz?(M.acc||'#3DFF8F'):'rgba(255,255,255,.3)';c.lineWidth=1.5;c.setLineDash([6,7]);c.beginPath();c.moveTo(8,SPZ);c.lineTo(292,SPZ);c.stroke();c.setLineDash([]);
    c.font='800 12px system-ui,sans-serif';c.textAlign='left';c.fillStyle=inz?(M.acc||'#3DFF8F'):'rgba(255,255,255,.45)';c.fillText('×2',11,SPZ-6);}
  const man=(x,y,c1,c2)=>{c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(x+2,y+4,19,11,0,0,7);c.fill();c.fillStyle=c1;c.strokeStyle=c2;c.lineWidth=3;c.beginPath();c.ellipse(x,y,18,10,0,0,7);c.fill();c.stroke();c.fillStyle='#2B2320';c.beginPath();c.arc(x,y,7,0,7);c.fill();};
  const oc=M.oc||['#D22F33','#FFFFFF'];
  for(const r of M.rows){if(r.goal){c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=2;c.beginPath();c.moveTo(5,r.y-8);c.lineTo(295,r.y-8);c.stroke();c.strokeRect(40,r.y-8,220,120);c.strokeRect(100,r.y-8,100,42);c.beginPath();c.arc(150,r.y+90,34,.224*Math.PI,.776*Math.PI);c.stroke();c.strokeStyle='#FFFFFF';c.lineWidth=4;c.strokeRect(14,r.y-34,272,26);c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=1;for(let x=30;x<286;x+=16){c.beginPath();c.moveTo(x,r.y-34);c.lineTo(x,r.y-8);c.stroke();}man(r.kx,r.y,'#F5C518','#111111');}
    else{for(const x of r.xs)man(x,r.y,oc[0],oc[1]);if(r.coin!=null){c.fillStyle='#F5C518';c.strokeStyle='#FFFFFF';c.lineWidth=2;c.beginPath();c.arc(SPS[r.coin],r.y,8,0,7);c.fill();c.stroke();}}}
  if(!(M.inv>0&&Math.floor(M.inv*10)%2)){man(M.x,M.y,'#FFFFFF',M.acc||'#3DFF8F');c.fillStyle='#FFFFFF';c.strokeStyle='#111111';c.lineWidth=1.5;c.beginPath();c.arc(M.x+Math.sin(M.dist/16)*7,M.y-19,5.5,0,7);c.fill();c.stroke();}
  if(M.flash){c.font='800 34px system-ui,sans-serif';c.textAlign='center';c.lineWidth=5;c.strokeStyle='rgba(0,0,0,.6)';c.strokeText(M.flash.txt,150,120);c.fillStyle=M.flash.ok?(M.acc||'#3DFF8F'):'#FF6B6B';c.fillText(M.flash.txt,150,120);}}
function spLoop(M){const raf=window.requestAnimationFrame?f=>window.requestAnimationFrame(f):f=>setTimeout(()=>f(Date.now()),16);let last=0;const run=M.run=(M.run||0)+1;
  const fr=ts=>{if(ui.gm!==M||M.run!==run||ui.view!=='g-serpentina'||M.done||!M.on)return;const dt=last?Math.min(.05,Math.max(0,(ts-last)/1000)):0;last=ts;
    /* a passi brevi, così nemmeno su un telefono lento si può attraversare un difensore tra un disegno e l'altro */
    for(let left=dt;left>1e-4&&!M.done;left-=1/60)spStep(M,Math.min(left,1/60),Math.random);
    const cv=$('#spC');if(cv&&cv.getContext)try{spDraw(M,cv);}catch(e){}const hud=$('#spH');if(hud){const x=spHud(M);if(M.hud!==x){M.hud=x;hud.innerHTML=x;}}
    if(M.done){M.rec=gBest('serp',M.score);saveDoc('profile');if(M.rec)confetti();render();return;}raf(fr);};raf(fr);}
function spStop(M){if(M&&M.k==='serp'){M.keys={};M.kx=0;M.ky=0;M.drag=null;}}
function vGSerpentina(){const top=gTop('Serpentina');
  if(!ui.gm||ui.gm.k!=='serp')ui.gm=spNew();const M=ui.gm,B=(GS().best||{}).serp;
  if(M.done)return top+gEnd(`${M.score}`,`${M.dod} ${M.dod===1?'linea di difensori superata':'linee di difensori superate'} e ${M.goals} gol in ${Math.round(M.t)} secondi. ${gJudge(M.score,90)}`,M.rec);
  if(!M.on)return top+`<div class="panel"><p class="gq">Palla al piede: salta i difensori${M.opp?` ${esc(tN(M.opp,'del'))}`:''} e segna.</p><p class="small muted">Trascina il dito sul campo e il tuo calciatore lo segue in ogni direzione: avanti, indietro, di lato, in diagonale. In alternativa usa le frecce sotto il campo o quelle della tastiera. Ogni linea di difensori superata vale 1 punto, 2 se sei oltre la linea tratteggiata; ogni pallone d’oro 3. Ogni dieci linee arriva la porta: il portiere ti segue, spiazzalo con uno scatto all’ultimo e fai 10 punti. Hai tre palloni e la velocità sale poco alla volta, secondo dopo secondo.${B?` Il tuo record: ${B} punti.`:''}</p><button class="btn block" data-act="gm" data-a="sp-go">Via</button></div>`;
  M.hud=spHud(M);const pad=(d,l,a)=>`<button class="gbtn" data-spd="${d}" aria-label="${a}" style="touch-action:none">${l}</button>`;
  return top+`<div class="ghead" id="spH">${M.hud}</div><canvas id="spC" class="spc" width="300" height="360" role="img" aria-label="Il campo: tu sei in basso, i difensori scendono dall’alto"></canvas>
  <div class="sppad">${pad('l','◀','Vai a sinistra')}${pad('u','▲','Vai avanti')}${pad('d','▼','Torna indietro')}${pad('r','▶','Vai a destra')}</div>`;}

/* ---- Chi manca?: gli undici più presenti di una squadra, con tre caselle vuote. Si tocca una casella e si scrive
        il cognome: niente elenco di risposte tra cui scegliere. Cinque squadre, tre errori per squadra. ---- */
function mancaBuild(){const R=Math.random,by={},out=[],sn=p=>norm(surname(p.n));
  LP().filter(p=>!p.gone&&gst(p,'pv')>0).forEach(p=>{(by[p.t]=by[p.t]||[]).push(p);});
  const top=(ps,r,n)=>ps.filter(p=>p.r===r).sort((a,b)=>gst(b,'pv')-gst(a,'pv')||(b.qa||0)-(a.qa||0)).slice(0,n);
  for(const t of gshuf(Object.keys(by),R)){if(out.length>=5)break;const ps=by[t],xi={P:top(ps,'P',1),D:top(ps,'D',4),C:top(ps,'C',3),A:top(ps,'A',3)};
    if(xi.P.length<1||xi.D.length<4||xi.C.length<3||xi.A.length<3)continue;
    const all=[...xi.P,...xi.D,...xi.C,...xi.A];if(new Set(all.map(sn)).size<11)continue;
    out.push({t,xi,hide:gshuf(all,R).slice(0,3).map(p=>String(p.id))});}
  return out;}
/* Come sono disposti in campo: attacco in alto, portiere in basso. */
const mancaOrd=q=>[...q.xi.A,...q.xi.C,...q.xi.D,...q.xi.P];
const mancaLeft=(M,q)=>mancaOrd(q).map(p=>String(p.id)).filter(id=>q.hide.includes(id)&&!M.found.includes(id));
function mancaArm(M){const q=M.items[M.i];M.found=[];M.wrong=[];M.wrongId=[];M.err=0;M.ans=null;M.msg='';M.cell=q?mancaLeft(M,q)[0]:null;ui.cq='';}
function vGManca(){const top=gTop('Chi manca?');if(gNeed())return top+gNeed();
  if(!ui.gm||ui.gm.k!=='manca'){const items=mancaBuild();ui.gm={k:'manca',bk:'manca3',items,max:items.length*3,i:0,score:0};mancaArm(ui.gm);}
  const M=ui.gm;if(M.done)return top+gEnd(`${M.score}/${M.max}`,M.score===M.max?'Li sapevi tutti.':gJudge(M.score,M.max),M.rec);
  const q=M.items[M.i];if(!q)return top+'<div class="note">Per questo gioco servono le presenze dei calciatori: le carica l’amministratore di TACTIQ.</div>';
  const fine=M.ans!=null;
  const cell=p=>{const id=String(p.id),nm=esc(surname(p.n));if(!q.hide.includes(id))return `<span class="xi">${nm}</span>`;
    if(M.found.includes(id))return `<span class="xi ok">${nm}</span>`;if(fine)return `<span class="xi no">${nm}</span>`;
    return `<button class="xi q ${M.cell===id?'sel':''}" data-act="gm" data-a="mn-cell" data-id="${esc(id)}" aria-pressed="${M.cell===id}" aria-label="${ROLE[p.r].n} da indovinare">?</button>`;};
  let h=top+`<div class="ghead"><span>Squadra ${M.i+1} di ${M.items.length}</span><span>Trovati: <strong>${M.score}</strong></span><span>Errori rimasti: <strong>${Math.max(0,3-M.err)}</strong></span></div>`+
    gQ(`Chi manca tra gli undici più presenti ${esc(tN(q.t,'del'))}?`,'Ne mancano tre. Tocca una casella con il punto di domanda e scrivi il cognome.')+
    `<div class="xih">${crest(q.t,28)}<span>${esc(q.t)}</span></div><div class="xip">${['A','C','D','P'].map(r=>`<div class="xir">${q.xi[r].map(cell).join('')}</div>`).join('')}</div>`;
  if(M.wrong.length)h+=`<p class="small muted" style="margin:10px 0 6px">Non è tra i tre che mancano:</p><div class="row" style="gap:6px;flex-wrap:wrap">${M.wrong.map(x=>`<span class="gbtn no" style="min-height:36px;padding:6px 12px;font-size:14px">${esc(x)}</span>`).join('')}</div>`;
  if(M.msg)h+=`<p class="small" style="margin:10px 0 0" aria-live="polite">${esc(M.msg)}</p>`;
  if(fine)return h+`<div style="margin-top:12px">${gNextBtn(M.i+1>=M.items.length)}</div>`;
  const sel=mancaOrd(q).find(p=>String(p.id)===M.cell);
  return h+`<label class="f" for="cq">${sel?`Casella scelta: ${ROLE[sel.r].n.toLowerCase()}. `:''}Scrivi il cognome</label><input id="cq" type="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Cerca un calciatore" value="${esc(ui.cq||'')}"><div id="cres"></div>
  <button class="btn alt block" style="margin-top:12px" data-act="gm" data-a="mn-skip">Non li so: mostra chi manca</button>`;}
/* Nei risultati non compare la squadra (sarebbe un suggerimento) e non compaiono i calciatori già in campo. */
function renderCRes(){const el=$('#cres'),M=ui.gm;if(!el||!M||M.k!=='manca'||M.ans!=null||M.done)return;const q=M.items[M.i],s=norm(ui.cq||'');if(!q||s.length<2){el.innerHTML='';return;}
  const vis=new Set(mancaOrd(q).map(p=>String(p.id)).filter(id=>!q.hide.includes(id)||M.found.includes(id)));
  const list=LP().filter(p=>!p.gone&&ROLE[p.r]&&norm(p.n).includes(s)&&!vis.has(String(p.id))&&!M.wrongId.includes(p.id)).sort((a,b)=>(b.qa||0)-(a.qa||0)).slice(0,8);
  el.innerHTML=list.length?list.map(p=>`<button class="gbtn" style="width:100%;margin-top:8px;justify-content:flex-start" data-act="gm" data-a="mn-pick" data-id="${esc(p.id)}">${rb(p.r)}<span>${esc(p.n)}</span></button>`).join(''):'<p class="small muted">Nessun calciatore con questo nome.</p>';}

/* ---- Giochi in tempo reale su un campo disegnato (Palleggi, Torello): un ciclo solo, a passi brevi.
        G dice schermata, passo, disegno, riga dei punti e chiave del record. ---- */
function gLoop(M,G){const raf=window.requestAnimationFrame?f=>window.requestAnimationFrame(f):f=>setTimeout(()=>f(Date.now()),16);let last=0;const run=M.run=(M.run||0)+1;
  const fr=ts=>{if(ui.gm!==M||M.run!==run||ui.view!==G.view||M.done||!M.on)return;const dt=last?Math.min(.05,Math.max(0,(ts-last)/1000)):0;last=ts;
    for(let left=dt;left>1e-4&&!M.done;left-=1/60)G.step(M,Math.min(left,1/60),Math.random);
    const cv=$('#'+G.cv);if(cv&&cv.getContext)try{G.draw(M,cv);}catch(e){}const hud=$('#'+G.hud);if(hud){const x=G.hudHtml(M);if(M.hud!==x){M.hud=x;hud.innerHTML=x;}}
    if(M.done){M.rec=gBest(G.best,M.score);saveDoc('profile');if(M.rec)confetti();render();return;}raf(fr);};raf(fr);}
/* Il foglio da disegno, sempre largo 300 punti qualunque sia lo schermo. */
function gCanvas(cv,H){const c=cv.getContext('2d');if(!c||!c.fillRect)return null;const dpr=Math.min(2,window.devicePixelRatio||1),w=+cv.clientWidth||300,W=Math.round(w*dpr);
  if(cv.width!==W){cv.width=W;cv.height=Math.round(W*H/300);}const k=cv.width/300;c.setTransform(k,0,0,k,0,0);return c;}
function gMan(c,x,y,c1,c2){c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(x+2,y+4,19,11,0,0,7);c.fill();c.fillStyle=c1;c.strokeStyle=c2;c.lineWidth=3;c.beginPath();c.ellipse(x,y,18,10,0,0,7);c.fill();c.stroke();c.fillStyle='#2B2320';c.beginPath();c.arc(x,y,7,0,7);c.fill();}
function gFlash(c,M,y){if(!M.flash)return;c.font='800 32px system-ui,sans-serif';c.textAlign='center';c.lineWidth=5;c.strokeStyle='rgba(0,0,0,.6)';c.strokeText(M.flash.txt,150,y);c.fillStyle=M.flash.ok?(M.acc||'#3DFF8F'):'#FF6B6B';c.fillText(M.flash.txt,150,y);}
const gBalls=n=>'●'.repeat(Math.max(0,n))+'○'.repeat(3-Math.max(0,n));
/* Lo stesso pallone dei Rigori, disegnato sul campo: c1 il fondo, c2 toppe e cuciture. */
let BALLC=null;
function gBall(c,x,y,r,rot,c1,c2){c.save();c.translate(x,y);c.rotate(rot);c.scale(r/17,r/17);c.translate(-20,-20);
  c.fillStyle=c1;c.beginPath();c.arc(20,20,17,0,7);c.fill();
  if(typeof Path2D==='function'){try{BALLC=BALLC||[new Path2D(BALLP[0]),new Path2D(BALLP[1])];c.fillStyle=c2;c.fill(BALLC[0]);c.strokeStyle=c2;c.lineWidth=1.5;c.lineCap='round';c.stroke(BALLC[1]);}catch(e){}}
  c.strokeStyle='#F4F7FB';c.lineWidth=2;c.beginPath();c.arc(20,20,17,0,7);c.stroke();c.restore();}
/* Dove è caduto il dito, in punti del campo. */
function gPoint(cv,e,H){const r=cv.getBoundingClientRect(),w=r.width||300,h=r.height||H;return {x:(e.clientX-r.left)*300/w,y:(e.clientY-r.top)*H/h};}

/* ---- Palleggi: il pallone cade, si tocca lo schermo sotto di lui per rimandarlo su. Non serve centrarlo con il dito:
        conta solo la colonna (quanto si è a destra o a sinistra del pallone), a qualsiasi altezza, così il dito non lo
        copre. Vale il tocco dato mentre scende nella fascia chiara; sotto la linea tratteggiata vale doppio. Un tocco
        troppo presto o fuori colonna costa solo un istante (un po' di più se si insiste: toccare a raffica non paga). A ogni
        palleggio cade un po' più in fretta e scappa un po' di più di lato; perso un pallone la difficoltà cala.
        Il pallone arriva sempre alla stessa altezza, quindi non esce mai dall'alto e preso in alto lascia meno tempo. ---- */
const PGH=360,PGG=340,PGR=18,PGZ=262,PGA=150;
/* Quanto a destra o a sinistra del pallone può cadere il dito: da 40 punti (una colonna larga poco più di due palloni)
   si stringe fino a 20 (poco più del pallone). */
const pgT=M=>Math.max(20,40-M.lvl*.35);
function pgNew(){return {k:'pal',on:false,x:150,y:PGG-PGR,vx:0,vy:0,rot:0,t:0,score:0,n:0,lvl:0,streak:0,best:0,lives:3,wait:0,miss:0,errs:0,last:-9,flash:null,ring:null,bad:null};}
/* Gravità in punti al secondo quadrato: da 700 sale di 14 a palleggio, fino a 2600. */
const pgG=M=>Math.min(2600,700+14*M.lvl);
/* L'altezza a cui risale il pallone: all'inizio quasi in cima, poi un po' meno (meno tempo per arrivarci sotto). */
const pgTop=(M,R)=>Math.min(90,62+M.lvl*.3)+R()*20;
function pgServe(M,R){M.x=90+R()*120;M.y=PGG-PGR;M.vx=(R()-.5)*50;M.vy=-Math.sqrt(2*pgG(M)*(M.y-pgTop(M,R)));M.wait=0;M.miss=0;M.errs=0;M.last=M.t;}
function pgKick(M,x,y,R){if(!M.on||M.done||M.wait>0||M.miss>0||M.t-M.last<.25)return false;const dx=x-M.x;
  if(!(M.vy>0)||M.y<PGA||Math.abs(dx)>pgT(M)){M.errs++;M.miss=M.errs<2?.18:M.errs<3?.3:.4;M.bad={x:clamp(x,8,292),y:clamp(y,8,PGH-8),t:.3};return false;}
  const low=M.y>PGZ;M.errs=0;M.last=M.t;M.n++;M.lvl++;M.streak++;M.best=Math.max(M.best,M.streak);M.score+=low?2:1;
  M.vy=-Math.sqrt(2*pgG(M)*(M.y-pgTop(M,R)));M.vx=clamp(-dx*2.5+(R()-.5)*2*Math.min(300,20+4*M.lvl),-300,300);
  M.ring={x:M.x,y:M.y,t:.25};if(low){M.flash={t:.5,txt:'×2',ok:true};sfx('ok');}else sfx('tocco');return true;}
function pgStep(M,dt,R){if(!M.on||M.done||!(dt>0))return;M.t+=dt;if(M.flash&&(M.flash.t-=dt)<=0)M.flash=null;if(M.ring&&(M.ring.t-=dt)<=0)M.ring=null;if(M.bad&&(M.bad.t-=dt)<=0)M.bad=null;if(M.miss>0)M.miss-=dt;
  if(M.wait>0){M.wait-=dt;if(M.wait<=0)pgServe(M,R);return;}
  M.vy+=pgG(M)*dt;M.x+=M.vx*dt;M.y+=M.vy*dt;M.rot+=M.vx*dt/PGR;
  if(M.x<PGR){M.x=PGR;M.vx=Math.abs(M.vx)*.85;}else if(M.x>300-PGR){M.x=300-PGR;M.vx=-Math.abs(M.vx)*.85;}
  if(M.vy>0&&M.y>=PGG-PGR){M.y=PGG-PGR;M.vx=0;M.vy=0;M.lives--;M.streak=0;M.lvl=Math.floor(M.lvl*.6);sfx('no');M.flash={t:.9,txt:'A terra',ok:false};if(M.lives<=0){M.done=true;return;}M.wait=.9;}}
const pgHud=M=>`<span>Punti: <strong>${M.score}</strong></span><span>Di fila: <strong>${M.streak}</strong></span><span>Palloni: <strong>${gBalls(M.lives)}</strong></span>`;
function pgDraw(M,cv){const c=gCanvas(cv,PGH);if(!c)return;const acc=M.acc||'#3DFF8F',giu=M.vy>0&&!(M.wait>0),inb=giu&&M.y>=PGA,tol=pgT(M);
  c.fillStyle='#0E2A3C';c.fillRect(0,0,300,PGH);c.fillStyle='#185064';c.fillRect(0,PGA,300,PGG-PGA);c.fillStyle='rgba(255,255,255,.18)';c.fillRect(0,PGA,300,1.5);c.fillStyle='#0E5A36';c.fillRect(0,PGG,300,PGH-PGG);
  /* la colonna in cui il tocco vale: si accende quando il pallone scende nella fascia chiara */
  if(!(M.wait>0)){const x0=Math.max(0,M.x-tol),x1=Math.min(300,M.x+tol);c.globalAlpha=inb?.2:.07;c.fillStyle=inb?acc:'#FFFFFF';c.fillRect(x0,PGA,x1-x0,PGG-PGA);c.globalAlpha=inb?.95:.4;c.fillRect(x0,PGG-3,x1-x0,6);c.globalAlpha=1;}
  c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=2;c.beginPath();c.moveTo(0,PGG);c.lineTo(300,PGG);c.stroke();
  {const inz=giu&&M.y>PGZ;c.strokeStyle=inz?acc:'rgba(255,255,255,.3)';c.lineWidth=1.5;c.setLineDash([6,7]);c.beginPath();c.moveTo(8,PGZ);c.lineTo(292,PGZ);c.stroke();c.setLineDash([]);
    c.font='800 12px system-ui,sans-serif';c.textAlign='left';c.fillStyle=inz?acc:'rgba(255,255,255,.45)';c.fillText('×2',11,PGZ+15);}
  {const k=clamp(1-(PGG-M.y)/340,.25,1);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(M.x,PGG+5,20*k,5*k,0,0,7);c.fill();}
  if(M.ring){c.strokeStyle=acc;c.lineWidth=3;c.globalAlpha=Math.max(0,M.ring.t/.25);c.beginPath();c.arc(M.ring.x,M.ring.y,PGR+(.25-M.ring.t)*90,0,7);c.stroke();c.globalAlpha=1;}
  if(M.bad){const b=M.bad;c.strokeStyle='#FF6B6B';c.lineWidth=3;c.globalAlpha=Math.max(0,b.t/.3);c.beginPath();c.moveTo(b.x-7,b.y-7);c.lineTo(b.x+7,b.y+7);c.moveTo(b.x+7,b.y-7);c.lineTo(b.x-7,b.y+7);c.stroke();c.globalAlpha=1;}
  gBall(c,M.x,M.y,PGR,M.rot,'#FFFFFF',acc);
  gFlash(c,M,120);}
const PGDEF={view:'g-palleggi',step:pgStep,draw:pgDraw,hudHtml:pgHud,cv:'pgC',hud:'pgH',best:'pal'};
function vGPalleggi(){const top=gTop('Palleggi');
  if(!ui.gm||ui.gm.k!=='pal')ui.gm=pgNew();const M=ui.gm,B=(GS().best||{}).pal;
  if(M.done)return top+gEnd(`${M.score}`,`${M.n} ${M.n===1?'palleggio':'palleggi'}, la serie più lunga è di ${M.best}. ${gJudge(M.score,60)}`,M.rec);
  if(!M.on)return top+`<div class="panel"><p class="gq">Tieni su il pallone.</p><p class="small muted">Quando il pallone scende nella fascia chiara, tocca lo schermo <strong>sotto di lui</strong>: non devi centrarlo, basta stare nella sua colonna (la striscia che si accende), a qualsiasi altezza. Se tocchi proprio sotto sale dritto; un po’ a sinistra va a destra, e viceversa. Ogni palleggio vale 1 punto, 2 se aspetti che scenda sotto la linea tratteggiata. Un tocco troppo presto o fuori colonna (compare una ×) ti ferma solo un istante: puoi ritoccare subito. Più vai avanti, più cade in fretta e scappa di lato. Hai tre palloni.${B?` Il tuo record: ${B} punti.`:''}</p><button class="btn block" data-act="gm" data-a="pg-go">Via</button></div>`;
  M.hud=pgHud(M);
  return top+`<div class="ghead" id="pgH">${M.hud}</div><canvas id="pgC" class="spc" width="300" height="360" role="img" aria-label="Il pallone sale e scende: tocca lo schermo sotto di lui mentre scende nella fascia chiara"></canvas>`;}

/* ---- Torello: cinque compagni in cerchio, un difensore in mezzo. Si tocca il compagno a cui passare: il pallone va
        dritto, il difensore corre sulla palla e, se ci arriva, taglia il passaggio. Passaggio al vicino 1 punto,
        a uno lontano 2. A ogni passaggio il difensore corre un po' di più; dal quindicesimo sono in due. ---- */
const TOH=360,TOC={x:150,y:178},TOR=122,TOV=560,TO2=15,TOW=.13,TOK=.12;
const TOP=[0,1,2,3,4].map(i=>{const a=-Math.PI/2+i*2*Math.PI/5;return {x:TOC.x+TOR*Math.cos(a),y:TOC.y+TOR*Math.sin(a)};});
function toNew(){const t=rigToday();return {k:'tor',opp:t?t.team:'',on:false,h:0,ball:null,d:[{x:TOC.x,y:TOC.y}],t:0,score:0,n:0,lives:3,frz:0,ctl:0,want:null,flash:null};}
/* Velocità del difensore in punti al secondo: da 96 sale di 3,4 a passaggio fino al novantacinquesimo, poi più piano,
   fino a raggiungere quella del pallone: nessuna partita può durare all'infinito. */
const toSpeed=M=>M.n<=95?96+3.4*M.n:Math.min(TOV,419+1.5*(M.n-95));
const toFar=(a,b)=>{const k=Math.abs(a-b)%5;return k===2||k===3;};
/* Chi riceve ha bisogno di un attimo per controllare il pallone (TOK): un tocco dato mentre il pallone viaggia o durante
   il controllo non va perso, parte appena si può. Così toccare a raffica non è più veloce che toccare al momento giusto. */
function toPass(M,i){i=+i;if(!M.on||M.done||M.frz>0||!(i>=0&&i<5))return false;if(M.ball||M.ctl>0){M.want=i;return false;}if(i===M.h)return false;const a=TOP[M.h],b=TOP[i],len=Math.hypot(b.x-a.x,b.y-a.y);
  M.ball={from:M.h,to:i,x:a.x,y:a.y,ux:(b.x-a.x)/len,uy:(b.y-a.y)/len,len,s:0,far:toFar(M.h,i)};sfx('tocco');return true;}
function toLose(M,txt,R){M.lives--;M.ball=null;M.ctl=0;M.want=null;sfx('no');M.flash={t:1,txt,ok:false};if(M.lives<=0){M.done=true;return;}
  M.frz=1;M.h=Math.floor(R()*5);M.d.forEach((d,j)=>{d.x=TOC.x+(j?14:-14)*(M.d.length>1?1:0);d.y=TOC.y;});}
function toStep(M,dt,R){if(!M.on||M.done||!(dt>0))return;M.t+=dt;if(M.flash&&(M.flash.t-=dt)<=0)M.flash=null;
  if(M.frz>0){M.frz-=dt;return;}
  if(M.ctl>0&&(M.ctl-=dt)<=0&&M.want!=null){const w=M.want;M.want=null;toPass(M,w);}
  const v=toSpeed(M),b=M.ball;
  if(b){b.s=Math.min(b.len,b.s+TOV*dt);b.x=TOP[b.from].x+b.ux*b.s;b.y=TOP[b.from].y+b.uy*b.s;}
  /* per un attimo dopo il passaggio il difensore corre ancora verso chi aveva palla: è lì che un passaggio lungo può riuscire */
  const late=b&&b.s/TOV<TOW,bx=b?b.x:TOP[M.h].x,by=b?b.y:TOP[M.h].y,aim=b?TOP[late?b.from:b.to]:TOP[M.h];
  M.d.forEach((d,j)=>{const sp=v*(j?.8:1);let tx=j?TOC.x+(aim.x-TOC.x)*.3:aim.x,ty=j?TOC.y+(aim.y-TOC.y)*.3:aim.y;
    /* palla in viaggio: se arriva prima lui sulla traiettoria ci va, altrimenti si porta su chi la riceve */
    if(b&&!late){const pr=clamp((d.x-b.x)*b.ux+(d.y-b.y)*b.uy,0,b.len-b.s),qx=b.x+b.ux*pr,qy=b.y+b.uy*pr;if((Math.hypot(qx-d.x,qy-d.y)-18)/sp<=pr/TOV){tx=qx;ty=qy;}}
    const ex=tx-d.x,ey=ty-d.y,el=Math.hypot(ex,ey),mx=sp*dt;if(el<=mx){d.x=tx;d.y=ty;}else{d.x+=ex/el*mx;d.y+=ey/el*mx;}});
  if(b){if(M.d.some(d=>Math.hypot(d.x-b.x,d.y-b.y)<16)){toLose(M,'Intercettato',R);return;}
    if(b.s>=b.len){M.h=b.to;M.ball=null;M.ctl=TOK;M.n++;M.score+=b.far?2:1;if(b.far){M.flash={t:.5,txt:'×2',ok:true};sfx('ok');}
      if(M.n===TO2&&M.d.length<2){M.d.push({x:TOC.x,y:TOC.y});M.flash={t:1.2,txt:'Ora sono in due',ok:false};}}}
  else if(M.d.some(d=>Math.hypot(d.x-bx,d.y-by)<24))toLose(M,'Palla persa',R);}
const toHud=M=>`<span>Punti: <strong>${M.score}</strong></span><span>Passaggi: <strong>${M.n}</strong></span><span>Palloni: <strong>${gBalls(M.lives)}</strong></span>`;
function toDraw(M,cv){const c=gCanvas(cv,TOH);if(!c)return;const acc=M.acc||'#3DFF8F',oc=M.oc||['#D22F33','#FFFFFF'];
  for(let y=0;y<TOH;y+=80){c.fillStyle='#0E5A36';c.fillRect(0,y,300,40);c.fillStyle='#0B4E2E';c.fillRect(0,y+40,300,40);}
  c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=2;c.strokeRect(5,5,290,TOH-10);c.beginPath();c.arc(TOC.x,TOC.y,TOR,0,7);c.stroke();
  if(M.ball){const b=M.ball;c.strokeStyle='rgba(255,255,255,.35)';c.setLineDash([5,6]);c.beginPath();c.moveTo(b.x,b.y);c.lineTo(TOP[b.to].x,TOP[b.to].y);c.stroke();c.setLineDash([]);}
  TOP.forEach((p,i)=>{const has=!M.ball&&i===M.h;if(has){c.strokeStyle=acc;c.lineWidth=3;c.beginPath();c.arc(p.x,p.y,27,0,7);c.stroke();}gMan(c,p.x,p.y,'#FFFFFF',acc);
    c.font='800 12px system-ui,sans-serif';c.textAlign='center';c.fillStyle='rgba(255,255,255,.75)';c.fillText(String(i+1),p.x+(p.x-TOC.x)*.26,p.y+(p.y-TOC.y)*.26+4);});
  for(const d of M.d)gMan(c,d.x,d.y,oc[0],oc[1]);
  {const p=TOP[M.h],x=M.ball?M.ball.x:p.x+(TOC.x-p.x)*.17,y=M.ball?M.ball.y:p.y+(TOC.y-p.y)*.17;c.fillStyle='#FFFFFF';c.strokeStyle='#111111';c.lineWidth=1.5;c.beginPath();c.arc(x,y,6,0,7);c.fill();c.stroke();}
  gFlash(c,M,TOC.y+10);}
const TODEF={view:'g-torello',step:toStep,draw:toDraw,hudHtml:toHud,cv:'toC',hud:'toH',best:'tor'};
function vGTorello(){const top=gTop('Torello');
  if(!ui.gm||ui.gm.k!=='tor')ui.gm=toNew();const M=ui.gm,B=(GS().best||{}).tor;
  if(M.done)return top+gEnd(`${M.score}`,`${M.n} ${M.n===1?'passaggio riuscito':'passaggi riusciti'} in ${Math.round(M.t)} secondi. ${gJudge(M.score,70)}`,M.rec);
  if(!M.on)return top+`<div class="panel"><p class="gq">Fai girare palla${M.opp?` contro ${esc(tN(M.opp))}`:''}.</p><p class="small muted">Cinque compagni in cerchio e un difensore in mezzo. Tocca il compagno a cui vuoi passare: il pallone va dritto da lui. Se il difensore arriva su chi ha palla, o taglia il passaggio, il pallone è perso. Un passaggio al compagno vicino vale 1 punto, a uno dei due lontani 2: ma passa più vicino al centro. A ogni passaggio il difensore corre un po’ di più e dal quindicesimo sono in due. Hai tre palloni.${B?` Il tuo record: ${B} punti.`:''}</p><button class="btn block" data-act="gm" data-a="to-go">Via</button></div>`;
  M.hud=toHud(M);
  return top+`<div class="ghead" id="toH">${M.hud}</div><canvas id="toC" class="spc" width="300" height="360" role="img" aria-label="Il cerchio dei compagni: tocca quello a cui passare, oppure usa i tasti da 1 a 5"></canvas>
  <div class="sppad" style="grid-template-columns:repeat(5,minmax(0,1fr))">${[0,1,2,3,4].map(i=>`<button class="gbtn" data-act="gm" data-a="to-pass" data-i="${i}" aria-label="Passa al compagno ${i+1}">${i+1}</button>`).join('')}</div>`;}

/* ---- Quante volte si apre ogni gioco: un numero per gioco nel profilo, che l'amministratore vede sommato per tutti
        (senza nomi) in Statistiche utenti. Serve a capire quali giochi piacciono. Si salva con calma, non a ogni tocco;
        se però l'app viene chiusa o messa da parte prima, si salva in quel momento: nessuna apertura va persa. ---- */
let gSeenT=null;
function gSeenFlush(){if(gSeenT==null)return false;clearTimeout(gSeenT);gSeenT=null;try{saveDoc('profile');}catch(e){}return true;}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')gSeenFlush();});
window.addEventListener('pagehide',gSeenFlush);
function gSeen(v){if(!D.profile||!GMETA[v])return;const S=GS();if(!S.n||typeof S.n!=='object'||Array.isArray(S.n))S.n={};S.n[v]=Math.min(99999,(+S.n[v]||0)+1);
  clearTimeout(gSeenT);gSeenT=setTimeout(gSeenFlush,5000);}
const gTitle=id=>{const g=GAMES.find(x=>x[0]===id);return g?g[1]:({'g-giorno':'Calciatore del giorno','g-vf':'Sfida del giorno','g-rigori':'Rigori','g-pron':'Pronostici','g-contro':'Contro chi gioca? (unito)','g-finita':'Com’è finita? (unito)','g-schieri':'Chi schieri? (tolto)'})[id]||id;};

/* ---- Azioni comuni dei giochi ---- */
const MCK={squadra:q=>q.p.t,cal:q=>q.ok,storia:q=>q.ok,intruso:q=>q.odd};
const MCAUTO={squadra:1,cal:1,storia:1};
function gFinish(M){const S=GS();M.done=true;clearTimeout(M.tm);
  if(M.k==='vf')S.vf={d:M.d,score:M.score,n:10};else M.rec=gBest(M.bk||M.k,M.score);
  saveDoc('profile');if(M.score>=(M.max||M.items.length)*.8)confetti();}
function gNext(){const M=ui.gm;if(!M)return;clearTimeout(M.tm);
  if(M.k==='piu'){M.i++;piuNext(M);render();return;}
  if(M.k==='rig'){rigSettle(M);render();return;}
  if(M.k==='pun'){M.i++;if(M.lives<=0){M.done=true;M.rec=gBest('pun',M.score);saveDoc('profile');if(M.score>=8)confetti();}else punSet(M);render();return;}
  if(M.k==='manca'){M.i++;if(M.i>=M.items.length)gFinish(M);else mancaArm(M);render();return;}
  M.i++;M.ans=null;M.v=null;M.sel=[];M.pick=[];M.hint=false;M.bad=false;M.tried=[];M.err=0;if(M.i>=M.items.length)gFinish(M);else if(M.k==='squadra')sqArm();render();}
async function gameAct(t){const a=t.dataset.a,S=GS(),M=ui.gm;
  switch(a){
    case 'guess':{if(t.dataset.d&&t.dataset.d!==gday()){ui.gq='';toast('È passata la mezzanotte: c’è un nuovo calciatore da indovinare.');render();break;}
      const st=gDay();if(st.over)break;const p=LP().find(x=>String(x.id)===t.dataset.id);if(!p||st.tries.includes(p.id))break;
      const sec=dailyPlayer(st.d);st.tries.push(p.id);ui.gq='';
      if(p.id===sec.id){st.won=true;st.over=true;}else if(st.tries.length>=6)st.over=true;sfx(st.won?'ok':'no');
      if(st.over){const s=S.streak||{n:0,last:'',best:0};if(st.won){s.n=(s.last===gprev(st.d)?s.n:0)+1;s.best=Math.max(s.best||0,s.n);}else s.n=0;s.last=st.d;S.streak=s;if(st.won)confetti();}
      saveDoc('profile');render();break;}
    case 'share':{const st=gDay(),k=gStreak(),dd=st.d.split('-');
      const txt=`TACTIQ · Calciatore del giorno ${+dd[2]}/${+dd[1]}\n${st.tries.map((id,i)=>st.won&&i===st.tries.length-1?'🟩':'🟥').join('')}${'⬜'.repeat(6-st.tries.length)} ${st.won?`indovinato al ${st.tries.length}° tentativo`:'non indovinato'}${k?`\nSerie: ${k} ${k===1?'giorno':'giorni'} di fila`:''}`;
      await shareText(txt);break;}
    case 'pron':{const g=+t.dataset.g,k=t.dataset.m,s=t.dataset.s,gg=rounds().find(x=>x.n===g),m=gg&&gg.matches.find(x=>pronKey(x)===k);
      if(!m||isOff(m)||!(kick(m)>Date.now())){toast('Questa partita è già iniziata.');render();break;}
      S.pron=S.pron||{};const P=S.pron[g]=S.pron[g]||{};if(P[k]===s)delete P[k];else P[k]=s;saveDoc('profile');render();break;}
    case 'vf':{if(!M||M.k!=='vf'||M.ans!=null)break;const q=M.items[M.i];M.ans=t.dataset.v==='1';if(M.ans===q.ok)M.score++;sfx(M.ans===q.ok?'ok':'no');S.vf={d:M.d,score:M.score,n:M.i+1};saveDoc('profile');render();break;}
    case 'mc':{if(!M||!MCK[M.k]||M.ans!=null||M.done)break;const q=M.items[M.i];if(!q)break;clearTimeout(M.tm);M.ans=String(t.dataset.v);const ok=M.ans===MCK[M.k](q);if(ok)M.score++;sfx(ok?'ok':'no');render();
      if(MCAUTO[M.k])gAuto(M,ok?900:1900);break;}
    case 'piu':{if(!M||M.k!=='piu'||M.ans!=null||!M.q)break;M.ans=t.dataset.v;sfx(M.ans===M.q.win?'ok':'no');if(M.ans===M.q.win){M.score++;render();gAuto(M,1300);}else{M.done=true;M.rec=gBest('piu',M.score);saveDoc('profile');render();}break;}
    case 'costa':{if(!M||M.k!=='costa'||M.ans!=null)break;const p=M.items[M.i],v=Math.round(+(($('#gcs')||{}).value||M.v));M.ans=v;M.pts=Math.max(0,10-Math.abs(v-p.qa));M.score+=M.pts;sfx(M.pts>=7?'ok':'no');render();break;}
    case 'ord':{if(!M||M.k!=='ordine'||M.ans!=null)break;const q=M.items[M.i],id=String(t.dataset.id);M.sel=M.sel||[];if(M.sel.includes(id))break;M.sel.push(id);
      if(M.sel.length===4){M.ans=true;const inOrd=M.sel.join('|')===q.rank.join('|');if(inOrd)M.score++;sfx(inOrd?'ok':'no');}render();break;}
    case 'ord-undo':if(M&&M.k==='ordine'&&M.ans==null&&M.sel&&M.sel.length){M.sel.pop();render();}break;
    case 'top5':{if(!M||M.k!=='top5'||M.done)break;const p=LP().find(x=>String(x.id)===t.dataset.id);if(!p)break;ui.tq='';
      if(M.q.list.some(x=>x.id===p.id)){if(!M.found.includes(p.id)){M.found.push(p.id);sfx('ok');}}else{sfx('no');M.lives--;M.wrong.push(p.n);M.wrongId=(M.wrongId||[]).concat(p.id);}
      if(M.found.length>=5||M.lives<=0){M.done=true;M.score=M.found.length;M.rec=gBest('top5',M.score);saveDoc('profile');if(M.score===5)confetti();}render();break;}
    case 'pun':{if(!M||M.k!=='pun'||M.res||M.done)break;const pos=Math.max(0,Math.min(1,punPos(M))),ok=pos>=M.za&&pos<=M.za+M.zw;M.res={pos,ok};if(ok)M.score++;else M.lives--;sfx(ok?'gol':'no');render();gAuto(M,1000);break;}
    case 'mem':{if(!M||M.k!=='memory'||M.done)break;const j=+t.dataset.j,c=M.cards[j];if(!c)break;
      if(M.lock){clearTimeout(M.tm);M.open=[];M.lock=false;}
      if(M.open.includes(j)||M.found.includes(c.pair)){render();break;}M.open.push(j);
      if(M.open.length===2){M.moves++;const o=M.cards[M.open[0]];
        if(o.pair===c.pair){sfx('ok');M.found.push(c.pair);M.open=[];if(M.found.length===6){M.done=true;M.rec=gBestLow('memory',M.moves);saveDoc('profile');confetti();}}
        else{M.lock=true;M.tm=setTimeout(()=>{if(ui.gm===M&&M.lock){M.open=[];M.lock=false;render();}},1200);}}
      render();break;}
    case 'rig':{if(!M||M.k!=='rig'||M.last||M.over)break;const z=+t.dataset.z;
      if(M.turn==='shoot'){const kz=rigCpu(.25,[.4,.2]),res=rigRes(z,kz);M.me.push(res==='goal');M.last={turn:'shoot',z,kz,res};sfx(res==='goal'?'gol':res==='save'?'parata':'no');}
      else{const who=rigShooter(M),sz=rigCpu(.35,[.42,.14]),res=rigRes(sz,z);M.cpu.push(res==='goal');M.last={turn:'save',z:sz,kz:z,res,who};sfx(res==='save'?'parata':res==='goal'?'no':'ok');}
      M.tm0=true;render();{const L=M.last;clearTimeout(M.tm);M.tm=setTimeout(()=>{M.tm0=false;if(ui.gm===M&&M.last===L&&ui.view==='g-rigori')gNext();},1900);}break;}
    case 'rig-go':ui.gm=rigNew();render();break;
    case 'filt':ui.gf=String(t.dataset.v||'');render();break;
    case 'let':{if(!M||M.k!=='lettere'||M.ans||M.done)break;const q=M.items[M.i],ch=String(t.dataset.l||'');M.tried=M.tried||[];if(!q||!/^[A-Z]$/.test(ch)||M.tried.includes(ch))break;M.tried.push(ch);
      if(!q.w.includes(ch)){sfx('no');M.err=(M.err||0)+1;if(M.err>=6)M.ans='no';}
      else if(q.w.split('').every(x=>M.tried.includes(x))){M.ans='ok';M.score++;sfx('ok');render();gAuto(M,1300);break;}
      render();break;}
    case 'board-off':{S.noBoard=true;if(S.vf)delete S.vf.sent;saveDoc('profile');ui.board=null;if(boardOn()){try{await SB.rpc('tactiq_score_del');}catch(e){}}boardLoad(true);render();break;}
    case 'grp-new':openSheet(`<h2>Crea un gruppo</h2><p class="muted">Dagli un nome: poi mandi il codice agli amici e la classifica è solo vostra.</p><label class="f" for="grpName">Nome del gruppo</label><input id="grpName" type="text" maxlength="30" placeholder="Per esempio: Fantalega del giovedì"><p class="err" id="grpErr" aria-live="polite"></p><button class="btn block" data-act="gm" data-a="grp-new-ok">Crea il gruppo</button><button class="btn alt block" data-act="close-sheet" style="margin-top:8px">Annulla</button>`);break;
    case 'grp-join':openSheet(`<h2>Entra in un gruppo</h2><p class="muted">Scrivi il codice di sei caratteri che ti ha mandato un amico.</p><label class="f" for="grpCode">Codice del gruppo</label><input id="grpCode" type="text" maxlength="10" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXXXX"><p class="err" id="grpErr" aria-live="polite"></p><button class="btn block" data-act="gm" data-a="grp-join-ok">Entra</button><button class="btn alt block" data-act="close-sheet" style="margin-top:8px">Annulla</button>`);break;
    case 'grp-new-ok':case 'grp-join-ok':{const er=$('#grpErr'),crea=a==='grp-new-ok',val=String((crea?$('#grpName'):$('#grpCode')).value||'').trim(),code=val.toUpperCase().replace(/[^A-Z0-9]/g,'');
      if(crea&&val.length<2){er.textContent='Scrivi un nome di almeno due lettere.';break;}
      if(!crea&&code.length!==6){er.textContent='Il codice ha sei caratteri: controlla di averlo scritto tutto.';break;}
      if(!boardOn()){er.textContent='Serve la connessione a internet.';break;}
      let r;try{r=await (crea?SB.rpc('tactiq_group_new',{p_name:val.slice(0,30)}):SB.rpc('tactiq_group_join',{p_code:code}));}catch(e){r={error:e};}
      const d=(r&&r.data)||{};
      if(!r||r.error||d.r!=='ok'){er.textContent=r&&r.error&&boardGone(r.error)?'I gruppi non sono ancora attivi su questo TACTIQ.':d.r==='troppi'?'Sei già in cinque gruppi: esci da uno per aggiungerne un altro.':d.r==='non_trovato'?'Nessun gruppo con questo codice: controlla di averlo scritto giusto.':d.r==='pieno'?'Questo gruppo è al completo (50 iscritti).':'Non ci sono riuscito. Controlla la connessione e riprova.';break;}
      S.grp=String(d.id||'');saveDoc('profile');closeSheet();ui.grp=undefined;ui.board=null;grpLoad(true);toast(crea?`Gruppo creato. Il codice per gli amici è ${String(d.code||'')}`:'Sei nel gruppo');render();break;}
    case 'grp-sel':{S.grp=String(t.dataset.v||'');saveDoc('profile');ui.board=null;ui.arm=null;render();break;}
    case 'grp-share':{const G=grpCur();if(G)await shareText(`Entra nel mio gruppo «${G.name}» su TACTIQ: in Gioca → Sfida del giorno tocca «Ho un codice» e scrivi ${G.code}`,'Invito copiato: incollalo nella chat con gli amici');break;}
    case 'grp-leave':{const G=grpCur();if(!G)break;if(ui.arm!=='grpleave'){ui.arm='grpleave';render();break;}ui.arm=null;
      try{await SB.rpc('tactiq_group_leave',{p_id:G.id});}catch(e){}delete S.grp;saveDoc('profile');ui.grp=undefined;ui.board=null;grpLoad(true);toast('Sei uscito dal gruppo');render();break;}
    case 'board-on':{delete S.noBoard;saveDoc('profile');ui.board=null;boardSend();render();break;}
    case 'bg-go':{if(!M||M.k!=='bg'||M.on||M.done||!M.rows)break;M.on=true;M.t0=Date.now();M.end=M.t0+BGT;M.cell=0;ui.bq='';bgTick(M);render();{const el=$('#bq');if(el&&el.focus)el.focus();}break;}
    case 'bg-cell':{if(!M||M.k!=='bg'||!M.on||M.done)break;const i=+t.dataset.i;if(!(i>=0&&i<9)||M.grid[i]!=null)break;M.cell=i;M.bad=null;M.msg='';ui.bq='';render();{const el=$('#bq');if(el&&el.focus)el.focus();}break;}
    case 'bg-pick':{if(!M||M.k!=='bg'||!M.on||M.done||M.cell==null)break;if(Date.now()>=M.end){sfx('tempo');bgEnd(M);render();break;}
      const p=bgP(t.dataset.id);if(!p)break;const id=String(p.id),i=M.cell,r=M.rows[Math.floor(i/3)],c=M.cols[i%3];ui.bq='';
      if(M.grid.some(x=>x!=null&&String(x)===id)){sfx('no');M.err++;M.bad=i;M.msg=`${surname(p.n)} è già in un’altra casella.`;}
      else if(!M.ok[i].has(id)){sfx('no');M.err++;M.bad=i;M.msg=`${surname(p.n)} ${!r.f(p)?r.why:c.why}.`;}
      else{sfx('ok');M.grid[i]=p.id;M.bad=null;M.msg='';let nx=null;for(let j=1;j<=9;j++){const q=(i+j)%9;if(M.grid[q]==null){nx=q;break;}}M.cell=nx;if(nx==null)bgEnd(M);}
      render();{const el=$('#bq');if(el&&el.focus)el.focus();}break;}
    case 'bg-share':{if(!M||M.k!=='bg'||!M.done||!M.rows)break;await shareText(bgShare(M));break;}
    case 'sp-go':{if(!M||M.k!=='serp'||M.on||M.done)break;M.on=true;spStop(M);M.oc=M.opp?rigCols(M):null;try{M.acc=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'';}catch(e){}render();spLoop(M);break;}
    case 'mn-cell':{if(!M||M.k!=='manca'||M.ans!=null||M.done)break;const q=M.items[M.i],id=String(t.dataset.id);if(!q||!q.hide.includes(id)||M.found.includes(id))break;M.cell=id;M.msg='';render();{const el=$('#cq');if(el&&el.focus)el.focus();}break;}
    case 'mn-pick':{if(!M||M.k!=='manca'||M.ans!=null||M.done)break;const q=M.items[M.i],p=LP().find(x=>String(x.id)===t.dataset.id);if(!q||!p)break;const id=String(p.id);ui.cq='';M.msg='';
      if(q.hide.includes(id)){if(M.found.includes(id))break;M.found.push(id);M.score++;sfx('ok');if(id!==M.cell)M.msg=`${surname(p.n)} c’è: era in un’altra casella.`;}
      else{if(M.wrongId.includes(p.id))break;sfx('no');M.err++;M.wrong.push(surname(p.n));M.wrongId.push(p.id);}
      {const left=mancaLeft(M,q);if(!left.length||M.err>=3){M.ans='fine';M.cell=null;M.msg=left.length?'Tre errori: in rosso chi mancava.':'';}else if(!left.includes(M.cell))M.cell=left[0];}
      render();{const el=$('#cq');if(el&&el.focus)el.focus();}break;}
    case 'mn-skip':{if(!M||M.k!=='manca'||M.ans!=null||M.done)break;M.ans='fine';M.cell=null;M.msg='';render();break;}
    case 'pg-go':{if(!M||M.k!=='pal'||M.on||M.done)break;M.on=true;try{M.acc=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'';}catch(e){}pgServe(M,Math.random);render();gLoop(M,PGDEF);break;}
    case 'to-go':{if(!M||M.k!=='tor'||M.on||M.done)break;M.on=true;M.h=Math.floor(Math.random()*5);M.frz=.6;M.oc=M.opp?rigCols(M):null;try{M.acc=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'';}catch(e){}render();gLoop(M,TODEF);break;}
    case 'to-pass':{if(M&&M.k==='tor')toPass(M,t.dataset.i);break;}
    case 'rand':go(gpick(GAMES,Math.random)[0]);break;
    case 'next':gNext();break;
    case 'again':if(M)clearTimeout(M.tm);ui.gm=null;gSeen(ui.view);render();window.scrollTo(0,0);break;
  }}
