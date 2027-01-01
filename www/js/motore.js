/* TACTIQ · motore.js
   I calcoli: punti attesi, formazione consigliata, figurine e lettura dei file (Excel, CSV, elenchi incollati).
   I file di js/ condividono gli stessi nomi: index.html li carica in quest’ordine:
   base, motore, schermate, altro, giochi, avvio. */
"use strict";
/* ===================== Motore TACTIQ ===================== */
let STR=null,STRv=null;
function strength(){
  const v=(D.listone&&D.listone.updatedAt)+'|'+playedRounds();
  if(STR&&STRv===v)return STR;
  const G=playedRounds(),att={},def={};
  for(const p of LP()){if(!p.st)continue;const k=norm(p.t);att[k]=(att[k]||0)+(p.st.gf||0);if(p.r==='P')def[k]=(def[k]||0)+Math.abs(p.st.gs||0);}
  for(const k in att)att[k]/=G;for(const k in def)def[k]/=G;
  const av=o=>{const v=Object.values(o).filter(x=>x>0);return v.length?v.reduce((a,b)=>a+b,0)/v.length:1;};
  /* Fantamedia tipica di ogni ruolo, pesata sulle presenze: serve a non fidarsi troppo di chi ha giocato pochissimo. */
  const sum={},w={};for(const p of LP()){if(p.gone||!p.st||!p.st.pv)continue;const f=p.st.fm||p.st.mv;if(!f)continue;sum[p.r]=(sum[p.r]||0)+f*p.st.pv;w[p.r]=(w[p.r]||0)+p.st.pv;}
  const base={};for(const r of ORDER)base[r]=w[r]>=30?sum[r]/w[r]:BASEFM[r];
  /* Quotazioni ordinate per ruolo: servono a stimare chi non ha ancora presenze. */
  const qs={};for(const p of LP()){if(p.gone||!(p.qa>0))continue;(qs[p.r]=qs[p.r]||[]).push(p.qa);}for(const r in qs)qs[r].sort((a,b)=>a-b);
  const anyPv=LP().some(p=>p.st&&p.st.pv>0);
  STR={att,def,avgAtt:av(att),avgDef:av(def),base,G,qs,G0:anyPv?G:0};STRv=v;return STR;
}
const BASEFM={P:5.3,D:6,C:6.2,A:6.5};
const VMIN={P:4.5,D:5,C:5,A:5},VMAX=8.5;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
/* Quanto l'avversario segna o subisce rispetto alla media: a inizio stagione pesa poco, e mai oltre certi limiti. */
function rel(x,avg,G){if(x==null||!avg)return 1;return clamp(1+(x/avg-1)*G/(G+3),.55,1.6);}
/* Stima per un calciatore nella giornata scelta.
   vote = fantavoto atteso SE gioca (è il numero mostrato: resta nella scala dei voti veri);
   play = titolarità stimata; sel = play × voto non arrotondato ai limiti, usato solo per scegliere chi schierare. */
function ex(p){
  const st=p.st;const mt=matchFor(p.t);
  const out={vote:null,sel:0,play:0,goal:0,assist:0,yellow:0,cs:null,fm:null,match:mt,nodata:false,bye:false,fA:1,fD:1};
  if(!st||!st.pv){
    /* Nessuna presenza. A inizio stagione vale la quotazione: chi costa di più nel suo ruolo gioca di più e rende di più.
       Più la stagione avanza, meno ci si fida: chi dopo molte giornate non ha mai giocato difficilmente giocherà. */
    const S0=strength(),q=S0.qs[p.r];if(!(p.qa>0)||!q||q.length<10){out.nodata=true;return out;}
    let lo=0;while(lo<q.length&&q[lo]<p.qa)lo++;let hi=lo;while(hi<q.length&&q[hi]<=p.qa)hi++;const pc=(lo+hi)/2/q.length;
    const w=Math.min(1,5/(S0.G0+4));let play0=clamp(.1+.85*pc,0,.9)*w;out.prior=true;out.est=play0;
    if(p.conf)play0=CONF[p.conf].play;else if(p.gone||p.status==='infortunato'||p.status==='squalificato')play0=0;else if(p.status==='dubbio')play0*=.5;
    if(rounds().length&&selectedRound()&&!mt){out.bye=true;play0=0;}
    if(mt&&(isOff(mt.m)||isLate(mt.m,selectedRound()))){out.bye=true;out.off=isOff(mt.m)?mt.m.note.toLowerCase():'recupero';play0=0;}
    const raw0=S0.base[p.r]-.4+1.5*pc*pc+(mt?(mt.home?.1:-.1):0),v0=clamp(raw0,VMIN[p.r],VMAX);
    if(p.r==='P'&&mt)out.cs=Math.exp(-S0.avgAtt)*play0;
    Object.assign(out,{vote:v0,raw:raw0,sel:play0*raw0,play:play0,fm:null});return out;}
  const G=playedRounds();let play=Math.min(1,st.pv/Math.max(1,G));const rf=recentForm(p);out.rf=rf;
  if(rf)play=.5*play+.5*rf.play;
  out.est=play;
  if(p.conf)play=CONF[p.conf].play;else if(p.gone||p.status==='infortunato'||p.status==='squalificato')play=0;else if(p.status==='dubbio')play*=.5;
  if(rounds().length&&selectedRound()&&!mt){out.bye=true;play=0;}
  if(mt&&(isOff(mt.m)||isLate(mt.m,selectedRound()))){out.bye=true;out.off=isOff(mt.m)?mt.m.note.toLowerCase():'recupero';play=0;}
  const S=strength();let fA=1,fD=1,home=0;
  if(mt){const ok=norm(mt.opp);home=mt.home?1:-1;fA=rel(S.att[ok],S.avgAtt,S.G);fD=rel(S.def[ok],S.avgDef,S.G);}
  const fm0=st.fm||st.mv||6,b=S.base[p.r];out.fm=fm0;
  let fm=(fm0*st.pv+b*4)/(st.pv+4);
  if(rf&&rf.fm!=null&&rf.dpv>=2)fm+=Math.min(.45,rf.dpv/(rf.dpv+5))*(clamp(rf.fm,fm-2.5,fm+2.5)-fm);
  const opp=p.r==='P'?.8*(1-fA):p.r==='D'?.3*(1-fA)+.2*(fD-1):p.r==='C'?.4*(fD-1):.6*(fD-1);
  const raw=fm+opp+.1*home,vote=clamp(raw,VMIN[p.r],VMAX);
  const k=p.r==='P'?1:fD*(home>0?1.08:home<0?.92:1);
  /* Se il file delle statistiche è rimasto indietro, gol, assist e presenze si prendono dai dati ufficiali scaricati ogni ora.
     Mai valori più bassi di quelli del file: se la fonte è in ritardo o il nome è abbinato male, vale il file. */
  const lv=p.r!=='P'?liveSc(p):null,up=lv&&lv.g>=(st.gf||0)&&lv.a>=(st.ass||0)&&(lv.g>(st.gf||0)||lv.a>(st.ass||0))?lv:null;
  const gfN=up?up.g:(st.gf||0),asN=up?up.a:(st.ass||0),pvN=up?Math.max(st.pv,up.pm||0):st.pv;if(up)out.live={g:up.g-(st.gf||0),a:up.a-(st.ass||0)};
  const g=1-Math.exp(-gfN/pvN*k), a=1-Math.exp(-asN/pvN*k), y=Math.min(.9,(st.amm||0)/st.pv);
  if(p.r==='P'&&mt){const ok=norm(mt.opp);const gpm=S.att[ok]!=null?S.att[ok]:S.avgAtt;out.cs=Math.exp(-gpm)*play;}
  Object.assign(out,{vote,raw,sel:play*raw,play,goal:g*play,assist:a*play,yellow:y*play,fA,fD});return out;
}
const EXC=new Map();function E(p){const key=p.id+'|'+p.status+'|'+(p.conf||'')+'|'+((D.forma&&D.forma.snaps||[]).length)+'|'+(ui.giornata||'')+'|'+STRv;if(!EXC.has(key))EXC.set(key,ex(p));return EXC.get(key);}
function modules(){return Object.keys(mode()==='classic'?CLASSIC:MANTRA);}
function moduleDef(key){if(mode()==='classic'){const [d,c,a]=CLASSIC[key];
  return {rows:[1,d,c,a],slots:[['P']].concat(Array(d).fill(['D']),Array(c).fill(['C']),Array(a).fill(['A']))};}return MANTRA[key];}
function slotEligible(p,slot){return mode()==='classic'?slot.includes(p.r):canPlay(p,slot);}
/* pool = da chi scegliere (di norma la rosa); val = criterio di scelta (di norma titolarità × voto atteso). */
function buildLineup(key,ov,pool,val){
  val=val||(p=>E(p).sel);
  const def=moduleDef(key),avail=(pool||roster()).filter(p=>canField(p));
  const used=new Set(),assign=new Array(def.slots.length).fill(null);
  if(ov){for(const i in ov){const p=avail.find(x=>x.id===ov[i]);const k=+i;if(p&&k<def.slots.length&&slotEligible(p,def.slots[k])&&!used.has(p.id)){assign[k]=p;used.add(p.id);}}}
  const locked=new Set(assign.map((p,i)=>p?i:-1));
  const cn=def.slots.map(s=>avail.filter(p=>slotEligible(p,s)).length);
  const order=def.slots.map((s,i)=>i).filter(i=>!assign[i]).sort((a,b)=>cn[a]-cn[b]);
  for(const i of order){let best=null,bv=-1;for(const p of avail){if(used.has(p.id)||!slotEligible(p,def.slots[i]))continue;const v=val(p);if(v>bv){bv=v;best=p;}}if(best){assign[i]=best;used.add(best.id);}}
  /* Chi può giocare in più posti può averne occupato uno che serviva a un altro: per ogni buco si cerca una catena di spostamenti
     che lo riempia senza toccare i posti scelti a mano. */
  if(assign.some(x=>!x)){const seat=new Map();assign.forEach((p,i)=>{if(p)seat.set(p.id,i);});
    const fill=(i,seen)=>{for(const p of avail.filter(x=>slotEligible(x,def.slots[i])).sort((a,b)=>val(b)-val(a))){if(seen.has(p.id))continue;seen.add(p.id);const j=seat.get(p.id);
        if(j==null||(!locked.has(j)&&fill(j,seen))){assign[i]=p;seat.set(p.id,i);used.add(p.id);return true;}}return false;};
    assign.forEach((p,i)=>{if(!p)fill(i,new Set());});}
  const missing=assign.filter(x=>!x).length,sum=assign.reduce((s,p)=>s+(p?val(p):0),0);
  const bench=avail.filter(p=>!used.has(p.id)).sort((a,b)=>E(b).sel-E(a).sel);
  return {key,def,assign,total:lineupTotal(def,assign,bench),sum,missing,bench};
}
/* Punteggio atteso della formazione, nella scala dei punteggi veri: ogni titolare porta il suo voto atteso se gioca;
   se non gioca entra il miglior panchinaro adatto a quel posto (che a sua volta può non giocare). */
function lineupTotal(def,assign,bench){let tot=0;
  assign.forEach((p,i)=>{if(!p)return;const e=E(p);let sub=0;
    if(e.play<1){const b=bench.find(x=>slotEligible(x,def.slots[i])&&E(x).sel>0);if(b)sub=E(b).sel;}
    tot+=e.sel+(1-e.play)*sub;});
  return tot;}
function bestModule(){let best=null;for(const k of modules()){const l=buildLineup(k);if(!best||l.missing<best.missing||(l.missing===best.missing&&l.total>best.total))best=l;}return best;}
/* I migliori 11 di tutto il listone per la giornata: solo chi ha buone probabilità di giocare,
   ordinati per voto atteso (un dubbio sulla titolarità costa qualcosa), nel modulo che ne valorizza di più. */
function topXI(){
  const pool=LP().filter(p=>!p.gone&&(p.st&&p.st.pv||p.qa>0)).map(asPl).filter(p=>{const e=E(p);return !e.bye&&e.play>=.6;});
  const val=p=>{const e=E(p);return e.raw-(1-e.play);};
  let best=null;for(const k of modules()){const l=buildLineup(k,null,pool,val);if(!best||l.missing<best.missing||(l.missing===best.missing&&l.sum>best.sum))best=l;}
  if(best)best.votes=best.assign.reduce((s,p)=>s+(p?h2(E(p).vote):0),0);
  return best;}
/* Perché ci si aspetta una buona partita: rendimento, avversario, forma e titolarità, in due righe. */
function whyGood(p){
  const e=E(p),s=p.st||{},S=strength(),mt=e.match,out=[];
  if(e.prior)out.push(`Nessuna presenza finora: stima dalla quotazione (${p.qa} crediti), tra le più alte del ruolo`);
  else if(p.r==='P')out.push(`Media voto ${f2(s.mv)}, ${Math.abs(s.gs||0)} gol subiti in ${s.pv} presenze`);
  else{const b=[];if(s.gf)b.push(`${s.gf} gol`);if(s.ass)b.push(`${s.ass} assist`);out.push(`Fantamedia ${f2(s.fm)} in ${s.pv} presenze${b.length?`, con ${b.join(' e ')}`:''}`);}
  if(mt){const ok=norm(mt.opp),wh=`${mt.home?'In casa con':'Fuori con'} ${esc(mt.opp)}`;
    if(p.r==='P'||p.r==='D'){const a=S.att[ok];
      out.push(a==null?wh:e.fA<.9?`${wh}, che segna poco (${f1(a)} gol a partita)`:e.fA>1.1?`${wh}, attacco pericoloso (${f1(a)} gol a partita), ma i suoi numeri restano tra i migliori del ruolo`:`${wh}, attacco nella media`);
      if(p.r==='P'&&e.cs!=null&&e.play>0)out.push(`Porta inviolata stimata al ${pct(e.cs/e.play)}`);}
    else{const d=S.def[ok];
      out.push(d==null?wh:e.fD>1.1?`${wh}, difesa tra le più battute (${f1(d)} gol subiti a partita)`:e.fD<.9?`${wh}, difesa solida (${f1(d)} gol subiti a partita), ma i suoi numeri restano tra i migliori del ruolo`:`${wh}, difesa nella media`);
      if(e.play>0&&e.goal/e.play>=.3)out.push(`Probabilità di gol ${pct(e.goal/e.play)}`);}}
  if(e.rf&&e.rf.fm!=null&&e.rf.dpv>=2&&e.rf.fm>=(s.fm||0)+.3)out.push(`In crescita: fantamedia ${f2(e.rf.fm)} nelle ultime ${e.rf.dG} giornate`);
  {const ll=liveLine(p);if(ll)out.push(ll);}
  if(e.live){const q=[];if(e.live.g)q.push(e.live.g===1?'1 gol':e.live.g+' gol');if(e.live.a)q.push(e.live.a===1?'1 assist':e.live.a+' assist');out.push(`Conta anche ${q.join(' e ')} più recenti del file delle statistiche`);}
  out.push(e.play>=.9?'Titolare fisso':`Titolarità stimata ${pct(e.play)}`);
  return out.join('. ')+'.';}
/* Fantavoto di ogni calciatore nella giornata G, ricavato da due fotografie consecutive delle statistiche
   (presenze e fantamedia prima e dopo). null se manca una delle due; chi non ha preso voto non compare. */
function roundVotes(G){const S=(D.forma&&D.forma.snaps)||[],b=S.find(x=>x.G===G),a=S.find(x=>x.G===G-1);if(!a||!b)return null;
  const out={};for(const id in b.s){const x=b.s[id],y=a.s[id]||[0,0];if(x[0]-y[0]===1){const v=x[0]*x[1]-y[0]*y[1];if(v>-10&&v<40)out[id]=Math.round(v*2)/2;}}return out;}
/* Punteggio reale di una formazione salvata, dai voti caricati: i titolari, e per chi non ha preso voto il primo in panchina
   dello stesso ruolo che l'ha preso (al massimo 5 cambi). Non conta il modificatore né le regole particolari della lega. */
function lineupReal(l){const V=l&&roundVotes(l.g);if(!V||!l.ids||l.ids.length<11)return null;const M=lmap(),used=new Set(),rows=[];let tot=0,subs=0,sv=0;
  for(const id of l.ids){const p=M.get(id)||null;let v=V[id],by=null;
    if(v==null&&subs<5){const b=(l.bench||[]).find(x=>!used.has(x)&&V[x]!=null&&p&&M.get(x)&&M.get(x).r===p.r);if(b){used.add(b);subs++;v=V[b];by=M.get(b);}}
    if(v==null)sv++;else tot+=v;rows.push({p,v:v==null?null:v,by});}
  return sv>4?null:{tot:Math.round(tot*2)/2,rows,subs,sv};}
function realPanel(l){const X=lineupReal(l);if(!X)return '';
  return `<details class="more"><summary>Voto per voto, dai file caricati</summary>${X.rows.map(r=>`<div class="lg"><span>${esc(r.p?r.p.n:'Calciatore non più nel listone')}</span><span>${r.by?`entra ${esc(r.by.n)}: <strong>${fh(r.v)}</strong>`:r.v==null?'senza voto':`<strong>${fh(r.v)}</strong>`}</span></div>`).join('')}<p class="small muted">Totale ${fh(X.tot)}${X.subs?`, con ${X.subs} ${X.subs===1?'cambio':'cambi'} dalla panchina`:''}. Non conta il modificatore né le regole particolari della tua lega.</p></details>`;}
/* La formazione in poche righe, da mandare nel gruppo. */
function lineupText(){const t=team(),L=currentLineup(),g=selectedRound();if(!t||!L||L.missing)return '';
  const per=r=>L.assign.filter(p=>p.r===r).map(p=>surname(p.n)).join(', '),righe=['P','D','C','A'].map(r=>per(r)?`${r}: ${per(r)}`:'').filter(Boolean);
  return `${t.name}${g?` · Giornata ${g.n}`:''}\nModulo ${L.key}\n${righe.join('\n')}${L.bench&&L.bench.length?`\nPanchina: ${L.bench.slice(0,10).map(p=>surname(p.n)).join(', ')}`:''}\nPunti attesi: ${fh(L.total)}\nFatta con TACTIQ`;}
function currentLineup(){const t=team();if(!t)return null;const tc=t.tactic||{module:'auto',overrides:{}};
  if(tc.module==='auto'||!modules().includes(tc.module))return bestModule();return buildLineup(tc.module,tc.overrides);}
function isDef(p){return mode()==='classic'?p.r==='D':eligible(p).some(r=>MDEF.includes(r));}
function modCalc(gk,ds,rules){
  if(isNaN(gk))return {msg:'Serve il voto del portiere.'};
  const v=ds.filter(x=>!isNaN(x));if(v.length<4)return {msg:`Servono almeno 4 difensori con voto: ne hai ${v.length}.`};
  const top=[...v].sort((a,b)=>b-a).slice(0,3),avg=(gk+top.reduce((s,x)=>s+x,0))/4;
  let bonus=0;[...rules].sort((a,b)=>a.min-b.min).forEach(r=>{if(avg>=r.min)bonus=r.bonus;});return {avg,bonus};
}
function verdict(t,n){const avg=t/(n||11);if(avg>=6.6)return 'Formazione da vertice: ogni reparto ha numeri sopra la media.';if(avg>=6.1)return 'Formazione solida: buon equilibrio tra rendimento e titolarità.';return 'Rendimento atteso basso: controlla le alternative in panchina o sul mercato.';}

/* ===================== Figurine ===================== */
const RC={P:'var(--r-p)',D:'var(--r-d)',C:'var(--r-c)',A:'var(--r-a)'};
function crest(name,size){const t=teamInfo(name);size=size||28;
  return `<span class="crest" style="width:${size}px;height:${size}px;background:${t.c1};color:${t.c2};box-shadow:inset 0 0 0 2px ${t.c2}55" title="${esc(name)}">${esc(t.code)}</span>`;}
function fig(p,w){w=w||46;const h=Math.round(w*1.25);
  if(!p)return `<svg viewBox="0 0 48 60" width="${w}" height="${h}" aria-hidden="true"><rect x="2" y="2" width="44" height="56" rx="7" style="fill:rgba(255,255,255,.06);stroke:rgba(255,255,255,.7)" stroke-width="1.5" stroke-dasharray="3 3"/></svg>`;
  const t=teamInfo(p.t);
  return `<svg viewBox="0 0 48 60" width="${w}" height="${h}" aria-hidden="true">
  <rect x="1" y="1" width="46" height="58" rx="7" style="fill:var(--surface-2);stroke:${RC[p.r]}" stroke-width="2"/>
  <rect x="1" y="1" width="46" height="12" rx="7" style="fill:${RC[p.r]}"/><rect x="1" y="8" width="46" height="5" style="fill:${RC[p.r]}"/>
  <text x="5" y="10.5" font-family="Saira Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="9" fill="#fff">${p.r}</text>
  <path d="M8 59v-9c0-6 6-9 16-10 10 1 16 4 16 10v9Z" style="fill:${t.c1};stroke:${t.c2}" stroke-width="1"/>
  <path d="M20 40.5l4 4 4-4" fill="none" style="stroke:${t.c2}" stroke-width="1.4"/>
  <rect x="21" y="34" width="6" height="6" rx="2" style="fill:var(--skin)"/>
  <ellipse cx="24" cy="27" rx="7.2" ry="8.4" style="fill:var(--skin)"/>
  <path d="M16.8 25c0-6 3.2-8.6 7.2-8.6s7.2 2.6 7.2 8.6c-1.6-2.8-4-3.8-7.2-3.8s-5.6 1-7.2 3.8Z" style="fill:rgba(0,0,0,.35)"/>
  <circle cx="38" cy="50" r="6" style="fill:${t.c2};stroke:${t.c1}" stroke-width="1.5"/><text x="38" y="52.4" text-anchor="middle" font-family="Saira Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="5.6" style="fill:${t.c1}">${esc(t.code)}</text>
  </svg>`;}
function rb(r){return `<span class="rb ${r}">${r}</span>`;}
function mtags(p){return (p.rm&&p.rm.length?p.rm:C2M[p.r]).map(r=>`<span class="mtag">${esc(r)}</span>`).join('');}
function surname(n){return String(n||'').replace(/(\s+([A-ZÀ-Ü][a-zà-ü]?\.)+)+$/,'').trim();}

/* ===================== Importazione file ===================== */
function readFile(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);
  r.readAsArrayBuffer(file);});}
function csvRows(text){const lines=String(text).replace(/\r/g,'').split('\n').filter(l=>l.trim());if(!lines.length)return [];
  const sep=(lines[0].match(/;/g)||[]).length>=(lines[0].match(/,/g)||[]).length?';':',';
  return lines.map(l=>{const out=[];let cur='',q=false;for(const ch of l){if(ch==='"'){q=!q;continue;}if(ch===sep&&!q){out.push(cur);cur='';}else cur+=ch;}out.push(cur);return out.map(x=>x.trim());});}
async function fileTables(file){
  const buf=await readFile(file);const head=new TextDecoder('windows-1252').decode(buf.slice(0,4));
  const isZip=head.startsWith('PK'),isOle=head.charCodeAt(0)===0xD0&&head.charCodeAt(1)===0xCF;
  if(isZip||isOle){
    if(!window.XLSX)throw new Error('Il lettore di file Excel non si è caricato. Ricarica la pagina, oppure salva il file come CSV e riprova.');
    let wb;try{wb=XLSX.read(buf,{type:'array'});}catch(e){throw new Error('Il file Excel è danneggiato o protetto. Riscaricalo da Fantacalcio.it e riprova.');}
    const names=[...wb.SheetNames].sort((a,b)=>(/tutti/i.test(b)?1:0)-(/tutti/i.test(a)?1:0));
    return names.map(n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:'',blankrows:false}));
  }
  let text=new TextDecoder('utf-8').decode(buf);if(text.includes('\uFFFD'))text=new TextDecoder('windows-1252').decode(buf);
  if(/^\s*<(!doctype|html|\?xml)/i.test(text))throw new Error('Il file scaricato è una pagina web, non un foglio Excel. Riscaricalo con il pulsante Excel della pagina Quotazioni o Statistiche.');
  if(/^%PDF/.test(text))throw new Error('Questo è un PDF: TACTIQ legge solo Excel o CSV. Su Fantacalcio.it scegli il download in Excel.');
  return [csvRows(text)];
}
function previewOf(tables){const out=[];for(const t of tables){for(const r of t){const cells=r.map(c=>String(c).trim()).filter(Boolean);if(cells.length){out.push(cells.slice(0,6).join(' | '));if(out.length>=3)return out;}}}return out;}
function findHeader(rows,need){for(let i=0;i<Math.min(rows.length,30);i++){const h=rows[i].map(c=>norm(c));if(need.every(n=>h.some(x=>n.some(k=>x===k||x.startsWith(k)))))return i;}return -1;}
const COLS={id:['id'],r:['r','ruolo'],rm:['rm','ruolomantra'],n:['nome','calciatore','giocatore'],t:['squadra','team'],
  qa:['qta','quotazione','quotazioneattuale'],qi:['qti','quotazioneiniziale'],fvm:['fvm'],price:['prezzo','costo','crediti','prezzoacquisto'],
  pv:['pv','presenze'],mv:['mv','mediavoto'],fm:['fm','fantamedia'],gf:['gf','golfatti'],gs:['gs','golsubiti'],rp:['rp','rigoriparati'],
  rc:['rc','rigoricalciati'],ass:['ass','assist'],amm:['amm','ammonizioni'],esp:['esp','espulsioni'],au:['au','autogol']};
function colIndex(head){const h=head.map(c=>norm(c));const ix={};for(const k in COLS){const i=h.findIndex(x=>COLS[k].includes(x));if(i>=0)ix[k]=i;}
  for(const k of ['n','t']){if(ix[k]==null){const i=h.findIndex(x=>COLS[k].some(c=>x.startsWith(c)));if(i>=0)ix[k]=i;}}return ix;}
function parseRM(v){return String(v||'').split(/[;\/,\s]+/).map(s=>s.trim()).filter(s=>MROLES.includes(s));}
async function importListone(file){
  const tables=await fileTables(file);let rows=null,hi=-1;
  for(const t of tables){const i=findHeader(t,[['nome','calciatore','giocatore']]);if(i>=0){rows=t;hi=i;break;}}
  if(!rows){const pv=previewOf(tables);throw new Error('Non trovo la colonna con i nomi dei calciatori.'+(pv.length?' Prime righe lette dal file: «'+pv.join(' / ')+'».':' Il file sembra vuoto.')+' Usa il file Excel di Quotazioni o Statistiche di Fantacalcio.it, senza modificarlo.');}
  const ix=colIndex(rows[hi]);if(ix.r==null&&ix.rm==null)throw new Error('Trovo i nomi ma non la colonna del ruolo (R). Usa il file originale di Quotazioni o Statistiche.');
  const isQ=ix.qa!=null, isS=ix.pv!=null||ix.fm!=null;
  if(!isQ&&!isS)throw new Error('Il file non contiene né quotazioni né statistiche riconoscibili.');
  const cur=D.listone||{players:[]};const byId=new Map(cur.players.map(p=>[p.id,p]));const byNT=new Map(cur.players.map(p=>[norm(p.n)+'|'+norm(p.t),p]));
  const seen=new Set();let n=0;
  for(const row of rows.slice(hi+1)){
    const name=String(row[ix.n]||'').trim();if(!name)continue;
    let r=String(ix.r!=null?row[ix.r]:'').trim().toUpperCase();const rm=ix.rm!=null?parseRM(row[ix.rm]):[];
    if(!ROLE[r]&&rm.length)r=M2C[rm[0]];if(!ROLE[r])continue;
    const t=String(row[ix.t]||'').trim();const id=ix.id!=null&&row[ix.id]!==''?String(row[ix.id]):('x'+norm(name)+norm(t));
    let p=byId.get(id)||byNT.get(norm(name)+'|'+norm(t));
    if(!p){p={id,n:name,r,rm,t};cur.players.push(p);byId.set(id,p);}
    p.n=name;p.r=r;if(rm.length)p.rm=rm;p.t=t;delete p.gone;
    if(isQ){p.qa=num(row[ix.qa])||0;if(ix.qi!=null)p.qi=num(row[ix.qi])||0;if(ix.fvm!=null)p.fvm=num(row[ix.fvm])||0;}
    if(isS){const st={};for(const k of ['pv','mv','fm','gf','gs','rp','rc','ass','amm','esp','au'])if(ix[k]!=null){const v=num(row[ix[k]]);st[k]=isNaN(v)?0:v;}p.st=st;}
    seen.add(p.id);n++;
  }
  if(!n)throw new Error('Nessun calciatore valido trovato nel file.');
  if(isQ)cur.players.forEach(p=>{if(!seen.has(p.id))p.gone=true;});
  cur.updatedAt=Date.now();cur.src=cur.src||{};if(isQ)cur.src.q={file:file.name,at:Date.now()};if(isS)cur.src.s={file:file.name,at:Date.now()};
  const withId=new Map();cur.players.forEach(p=>{if(!/^x/.test(p.id)&&!p.gone)withId.set(norm(p.n),p);});
  cur.players=cur.players.filter(p=>!(/^x/.test(p.id)&&!p.t&&withId.has(norm(p.n))));
  D.listone=cur;LMAP=null;EXC.clear();STR=null;
  if(MODE==='db'&&IS_OWNER){await saveSharedListone(cur);if(isS)await pushFormSnapshot();}else await saveDoc('listone');
  if(migrateRosters())await saveDoc('teams');
  return {n,isQ,isS};
}
/* Si salvano anche i calciatori usciti dalla Serie A, con il loro segno: chi li ha in rosa deve poterli vedere e svincolare. */
async function saveSharedListone(L){const act=L.players,size=180,n=Math.max(1,Math.ceil(act.length/size));
  for(let i=0;i<n;i++)await CAP.db.doc('listone/part'+i).set({players:act.slice(i*size,(i+1)*size)});
  await CAP.db.doc('listone/meta').set({chunks:n,updatedAt:L.updatedAt,src:L.src||{}});}
async function pushFormSnapshot(){const G=playedRounds(),s={};LP().forEach(p=>{if(!p.gone&&p.st)s[p.id]=[p.st.pv||0,p.st.fm||0];});
  const F=D.forma||{snaps:[]};F.snaps=(F.snaps||[]).filter(x=>x.G!==G).concat({at:Date.now(),G,s}).sort((a,b)=>a.G-b.G).slice(-6);D.forma=F;
  await CAP.db.doc('listone/forma').set(F);}
async function loadShared(){if(!CAP.db)return;
  const get=k=>withTimeout(CAP.db.doc('listone/'+k).get(),10000).then(x=>x.exists?clone(x.data()):null).catch(()=>null);
  const [meta,stato,forma,marc]=await Promise.all([get('meta'),get('stato'),get('forma'),get('marcatori')]);D.stato=stato;D.forma=forma;D.marcatori=marc;MARC=null;
  if(meta){const parts=await Promise.all(Array.from({length:meta.chunks},(_,i)=>get('part'+i)));
    D.listone={players:[].concat(...parts.map(x=>x?x.players:[])),updatedAt:meta.updatedAt,src:meta.src,shared:true};}}
let MARC=null;
function toks(n){return String(n||'').toLowerCase().replace(/ı/g,'i').replace(/ł/g,'l').replace(/ø/g,'o').replace(/đ/g,'d').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z]+/).filter(Boolean);}
function marcIndex(){if(MARC)return MARC;MARC=new Map();const M=D.marcatori;if(!M||!M.list)return MARC;
  const st=M.storia||[],last=st[st.length-1],prev=st.length>1?st[st.length-2]:null;
  for(const x of M.list){const k=norm(x.t);if(!MARC.has(k))MARC.set(k,[]);const key=x.n+'|'+x.t;const a=prev&&prev.s[key]||[0,0];
    MARC.get(k).push(Object.assign({},x,{tok:toks(x.n),
      dg:prev&&last&&last.s[key]?last.s[key][0]-a[0]:0,da:prev&&last&&last.s[key]?last.s[key][1]-a[1]:0,dmd:last&&last.md}));}
  return MARC;}
function liveSc(p){const c=marcIndex().get(norm(p.t));if(!c)return null;
  const tk=toks(p.n).filter(t=>t.length>2);if(!tk.length)return null;
  let best=null,bs=0;for(const x of c){const sc=tk.filter(t=>x.tok.includes(t)).length;if(sc>bs){bs=sc;best=x;}}if(!bs)return null;
  /* L'iniziale del listone («Martinez L.», «Martinez Jo.») deve andare d'accordo con il nome del marcatore («Lautaro Martínez»). */
  const ini=n=>{const m=/\s([A-ZÀ-Ü][a-zà-ü]?)\.(?:[A-ZÀ-Ü][a-zà-ü]?\.)*$/.exec(String(n||''));return m?toks(m[1])[0]||'':'';},rest=best.tok.filter(t=>!tk.includes(t)),fits=i=>rest.some(t=>t.indexOf(i)===0);
  const mine=ini(p.n);if(mine&&rest.length&&!fits(mine))return null;
  if(!mine&&rest.length){const sn=norm(surname(p.n)),tn=norm(p.t);if(LP().some(q=>!q.gone&&q.id!==p.id&&norm(q.t)===tn&&norm(surname(q.n))===sn&&ini(q.n)&&fits(ini(q.n))))return null;}
  return best;}
function liveLine(p){const x=liveSc(p);if(!x)return '';const parts=[];if(x.dg>0)parts.push(x.dg===1?'1 gol':x.dg+' gol');if(x.da>0)parts.push(x.da===1?'1 assist':x.da+' assist');
  return parts.length?`Ultima giornata: ${parts.join(' e ')}`:'';}
function findInListone(name,teamName){
  const k=norm(name);if(!k)return null;const L=LP().filter(p=>!p.gone);const tk=norm(teamName);
  let c=L.filter(p=>norm(p.n)===k);if(!c.length)c=L.filter(p=>norm(p.n).startsWith(k)||k.startsWith(norm(p.n)));
  if(tk&&c.length>1){const c2=c.filter(p=>norm(p.t)===tk);if(c2.length)c=c2;}
  return c.length===1?c[0]:(c.length>1?c.sort((a,b)=>(b.qa||0)-(a.qa||0))[0]:null);
}
function addToRoster(p,price,report,silent){
  const t=team();const c=counts();
  if(t.roster.some(e=>e.pid===p.id)){report&&report.skipped.push([p.n,'già in rosa']);return 'Il calciatore è già nella tua rosa.';}
  if(t.roster.length>=rosaMax(t)){report&&report.skipped.push([p.n,'rosa completa']);return `La rosa è completa: massimo ${rosaMax(t)} calciatori.`;}
  if(t.league.mode==='classic'&&c[p.r]>=LIMITS[p.r]){report&&report.skipped.push([p.n,`limite ${ROLE[p.r].pl.toLowerCase()}`]);return `Hai già ${LIMITS[p.r]} ${ROLE[p.r].pl.toLowerCase()}: è il massimo in Classic.`;}
  if(t.league.mode==='mantra'&&p.r==='P'&&c.P>=(t.league.por||3)){report&&report.skipped.push([p.n,'limite portieri']);return `Hai già ${t.league.por||3} portieri.`;}
  const e={pid:p.id,n:p.n,t:p.t,r:p.r,price:Math.max(0,Math.round(price||0)),status:'auto'};if(p.custom)e.custom=p.custom;
  t.roster.push(e);report&&report.added.push([p.n,e.price]);return null;
}
async function importRosterRows(rows){
  const report={added:[],notFound:[],skipped:[]};
  for(const r of rows){const p=findInListone(r.name,r.team);if(!p){report.notFound.push(r.name);continue;}addToRoster(p,r.price,report);}
  if(report.added.length){const t=team();t.market=(t.market||[]);report.added.forEach(([n,pr])=>t.market.push({type:'acquisto',name:n,price:pr,at:Date.now(),src:'import'}));t.market=t.market.slice(-80);await saveDoc('teams');}
  return report;
}
async function importRosterFile(file){
  const tables=await fileTables(file);let rows=null,hi=-1;
  for(const t of tables){const i=findHeader(t,[['nome','calciatore','giocatore']]);if(i>=0){rows=t;hi=i;break;}}
  if(!rows)throw new Error('Non trovo una colonna Nome, Calciatore o Giocatore nel file.');
  const ix=colIndex(rows[hi]);
  const list=rows.slice(hi+1).map(r=>({name:String(r[ix.n]||'').trim(),team:ix.t!=null?String(r[ix.t]||''):'',price:ix.price!=null?num(r[ix.price]):0})).filter(r=>r.name);
  return importRosterRows(list);
}
function parsePasted(text){return String(text).split(/\n+/).map(l=>l.trim()).filter(Boolean).map(l=>{
  const parts=l.split(/[;\t]|,(?=\s*\d|\s*[A-Za-z])/).map(x=>x.trim()).filter(Boolean);
  let price=0,team='';const name=parts[0];for(const x of parts.slice(1)){const v=num(x);if(!isNaN(v))price=v;else team=x;}
  return {name,team,price:isNaN(price)?0:price};});}
