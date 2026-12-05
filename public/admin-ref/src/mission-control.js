import {prepareBatman} from './batman.js?v=chip96';
import {prepareNerd} from './nerd.js?v=chip96';
import {prepareEnterprise} from './enterprise.js?v=chip96';
import {prepareInstrument3D} from './instrument-3d.js?v=chip96';
import {prepareDashboardInstruments} from './dashboard-instruments.js?v=chip96';
import {createSignalWave} from './signal-wave.js?v=chip96';
import {createNodeFlow} from './node-flow.js?v=chip96';
import {prepareChipBus} from './chip-bus.js?v=chip96';
import {prepareBorgCube} from './borg-cube.js?v=chip96';
import {LANG,tr} from './i18n.js?v=chip96';
// Decorative telemetry; scene indicators follow the main clock. Small instruments
// keep their own visibility-aware clocks, with no external telemetry or persistence.
const stages=['intro','swarm','brain','zoom','neurons','agents','finale'];
// EXECUTION TRACE: what the operator masters, written as a system log.
export const SKILL_TEXT={
 en:[
  ['EXHIBITS','Every work numbered like a relic.'],
  ['CATEGORIES','Eight shelves, one museum.'],
  ['AUTHORS','Creators kept on record.'],
  ['TIMELINE','Years laid out in order.'],
  ['MEDIA','Covers stay in the archive.'],
  ['PUBLISH','Static pages, deployed daily.']
 ],
 de:[
  ['WEBDESIGN','Interface mit Charakter gerendert.'],
  ['SEO/AEO','Sichtbarkeit kompiliert.'],
  ['APPENTWICKLUNG','Ideen in Funktionen übersetzt.'],
  ['LAYOUT','Ordnung ins Pixelchaos gebracht.'],
  ['AUTOMATISIERUNG','Wiederholung an die Maschinen delegiert.'],
  ['KI-AGENTEN','Spezialisten im Hintergrund aktiviert.']
 ]
};
export const SKILLS=SKILL_TEXT[LANG];
// Crew label from the length of its bar: short bars idle, long bars at their peak.
export function crewLabel(load,index,key){
 if(key==='intro')return'WAIT';
 if(load<30)return key==='finale'?'READY':'IDLE';
 if(load<55)return'SYNC';
 if(load<80)return['SCAN','PLAN','BUILD','CHECK'][index];
 return'PEAK';
}
// Active channel of the INTELLIGENCE FIELD: context, knowledge, planning,
// action, review, learning – 2.4 s each.
export const CHANNEL_CYCLE=[0,5,1,3,2,4];
export function channelAt(t){return CHANNEL_CYCLE[Math.floor(Math.max(0,t)/2.4)%6];}
export function prepareMissionControl(){
 const root=document.querySelector('.mission-grid');
 prepareEnterprise();
 document.querySelectorAll('.secret-protocol').forEach(details=>{
  // NEO, MTFBWY and 88 MPH start sequences instead of a window (src/nerd.js, src/force.js, src/time-circuits.js).
  if(details.matches('.matrix-protocol,.force-protocol,.flux-protocol'))return;
  const trigger=details.querySelector('summary'),content=details.querySelector('.egg-content');
  const enterprise=Boolean(content.querySelector('#enterprise-destruct'));
  const deployed=details.classList.contains('deployed-protocol');
  const osWindow=enterprise||deployed||details.classList.contains('batman-protocol');
  if(osWindow){
   details.classList.add('os-protocol');
   if(enterprise)details.classList.add('enterprise-protocol');
   content.id=enterprise?'enterprise-window':deployed?'deployment-window':'batman-window';
   content.setAttribute('role','dialog');content.setAttribute('tabindex','-1');
   content.setAttribute('aria-label',enterprise?'Enterprise NCC-1701 – Auto-Destruct':deployed?tr('Deployment Archive – published projects','Deployment Archive – veröffentlichte Projekte'):'Batman – Bat Signal');
   trigger.setAttribute('aria-controls',content.id);trigger.setAttribute('aria-expanded','false');
  }
  // Retain markup and line breaks while revealing only the original text nodes.
  const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT),parts=[];
  while(walker.nextNode())if(!walker.currentNode.parentElement.closest("form,[data-no-type]"))parts.push({node:walker.currentNode,chars:Array.from(walker.currentNode.data)});
  let timer=0,part=0,character=0;
  function stop(){clearTimeout(timer);timer=0;}
  function restore(){for(const item of parts)item.node.data=item.chars.join('');}
  function type(){
   if(!details.open)return;
   while(part<parts.length&&character>=parts[part].chars.length){part++;character=0;}
   if(part>=parts.length){timer=0;return;}
   parts[part].node.data+=parts[part].chars[character++];
   timer=setTimeout(type,22);
  }
  function setOpen(open,returnFocus=true){
   stop();
   if(open&&osWindow)document.querySelectorAll('.os-protocol[open]').forEach(other=>{
    if(other!==details)other.dispatchEvent(new CustomEvent('protocol-close',{detail:{returnFocus:false}}));
   });
   details.open=open;
   if(osWindow)trigger.setAttribute('aria-expanded',String(open));
   if(!open){content.getAnimations().forEach(animation=>animation.cancel());restore();if(returnFocus)trigger.focus({preventScroll:true});return;}
   restore();
   content.scrollTop=0;
   if(osWindow&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    content.getAnimations().forEach(animation=>animation.cancel());
    const source=trigger.getBoundingClientRect(),target=content.getBoundingClientRect();
    content.animate([
     {transform:`translate(${source.left-target.left}px,${source.top-target.top}px) scale(${source.width/target.width},${source.height/target.height})`,opacity:.15},
     {transform:'translate(0,0) scale(1,1)',opacity:1}
    ],{duration:560,easing:'cubic-bezier(.16,1,.3,1)'});
   }
   if(osWindow)content.focus({preventScroll:true});
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){restore();return;}
   for(const item of parts)item.node.data='';
   part=0;character=0;timer=setTimeout(type,180);
  }
  // Native summary activation also supports Enter/Space and touch; hover does nothing.
  trigger.addEventListener('click',event=>{event.preventDefault();setOpen(!details.open);});
  details.addEventListener('protocol-close',event=>setOpen(false,event.detail?.returnFocus!==false));
  details.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();setOpen(false);event.stopPropagation();return;}
   if(event.key!=='Tab'||!osWindow||!details.open)return;
   const controls=[...content.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length);
   const first=controls[0],last=controls.at(-1),active=document.activeElement;
   if(!first){event.preventDefault();content.focus({preventScroll:true});return;}
   if(!controls.includes(active)||(event.shiftKey&&active===first)||(!event.shiftKey&&active===last)){
    event.preventDefault();(event.shiftKey?last:first).focus({preventScroll:true});
   }
  });
  // Every window gets a close control; the bat signal brings its own (src/batman.js).
  if(!details.classList.contains('batman-protocol')){
   // Added after recording text nodes so the close control is never typed away.
   const close=document.createElement('button');close.type='button';close.className=osWindow?'protocol-close':'protocol-close is-compact';close.textContent='×';
   const closeLabel=deployed?tr('Close project archive','Projektarchiv schließen'):enterprise?tr('Close Enterprise window','Enterprise-Fenster schließen')
    :details.classList.contains('unimatrix-protocol')?tr('Close Borg window','Borg-Fenster schließen')
    :details.classList.contains('cognition-protocol')?tr('Close cognitive signature','Cognitive Signature schließen'):tr('Close AINTJ protocol','AINTJ-Protokoll schließen');
   close.setAttribute('aria-label',closeLabel);close.title=closeLabel;
   close.addEventListener('click',()=>setOpen(false));content.prepend(close);
  }
  details.addEventListener('toggle',()=>{if(!details.open){stop();restore();if(osWindow)trigger.setAttribute('aria-expanded','false');}});
  window.addEventListener('pagehide',stop,{once:true});
 });

 prepareBatman();
 prepareBorgCube();
 prepareNerd();
 prepareInstrument3D();
 prepareDashboardInstruments();
 const field=document.querySelector('.profile-card svg'),fieldNodes=[...field.querySelectorAll('.field-node')],fieldPaths=[...field.querySelectorAll('.field-web path')];
 const fieldBase=fieldNodes.map(node=>{const circle=node.querySelector('circle');return{x:Number(circle.getAttribute('cx')),y:Number(circle.getAttribute('cy'))};});
 const fieldPoints=fieldBase.map(p=>({...p}));let lastField=-Infinity;
 // Channel legend: one thinking cycle, the active channel and its links glow green.
 const channelRows=[...document.querySelectorAll('.field-channels [data-channel]')];
 const fieldPairs=[];for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)for(let bend=0;bend<3;bend++)fieldPairs.push([i,j]);
 let activeChannel=-1;
 function showChannel(node){
  if(node===activeChannel)return;activeChannel=node;
  fieldNodes.forEach((el,i)=>el.classList.toggle('coral',i===node));
  fieldPaths.forEach((el,k)=>el.classList.toggle('coral',fieldPairs[k][0]===node||fieldPairs[k][1]===node));
  channelRows.forEach(row=>row.classList.toggle('is-active',Number(row.dataset.channel)===node));
 }
 function moveField(t){
  if(t-lastField<1/30&&t>=lastField)return;lastField=t;
  const yaw=t*.17,pitch=.35+Math.sin(t*.11)*.23,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  for(let i=0;i<6;i++){
   const base=fieldBase[i],radial=1+.14*Math.sin(t*(.49+i*.037)+i*1.7)+.065*Math.sin(t*(1.07+i*.021)+i*2.3);
   const x=(base.x-122)*radial,y=(base.y-117)*radial,z=Math.sin(i*2.1)*28*radial;
   const rx=x*cy+z*sy,rz=-x*sy+z*cy,ry=y*cp-rz*sp,depth=y*sp+rz*cp,scale=330/(330-depth);
   const p=fieldPoints[i];p.x=122+rx*scale;p.y=117+ry*scale;
   const size=.8+.2*scale;
   fieldNodes[i].setAttribute('transform',`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${size.toFixed(3)}) translate(${-base.x} ${-base.y})`);
   fieldNodes[i].style.opacity=String(.65+(depth+120)/700);
  }
  let k=0;
  for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)for(const bend of [-.22,0,.22]){
   const a=fieldPoints[i],b=fieldPoints[j],cx=(a.x+b.x)/2+(b.y-a.y)*bend,cy=(a.y+b.y)/2-(b.x-a.x)*bend;
   fieldPaths[k++].setAttribute('d',`M${a.x.toFixed(2)} ${a.y.toFixed(2)}Q${cx.toFixed(2)} ${cy.toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}`);
  }
 }

 const crew=document.querySelector('#crew-status');
 tr(['RESEARCH','PLANNING','BUILD','REVIEW'],['RECHERCHE','PLANUNG','UMSETZUNG','PRÜFUNG']).forEach((name,i)=>{const el=document.createElement('div');el.className='crew-unit';el.innerHTML=`<div><span class="unit-icon">0${i+1}</span><span>${name}</span><small>WAIT</small></div><div class="unit-track"><i></i></div>`;crew.append(el);});
 const rows=[...crew.children],labels=rows.map(row=>row.querySelector('small')),tabs=[...document.querySelector('.mission-phases').children];
 const trace=document.querySelector('#mission-trace'),wave=createSignalWave(document.querySelector('#signal-wave'));
 createNodeFlow(document.querySelector('#node-flow'));prepareChipBus(document.querySelector('.sync-chip'));
 const alarm=document.querySelector('#signal-alarm');
 const state=document.querySelector('#mission-state'),sync=document.querySelector('#sync-label'),reading=document.querySelector('#signal-number');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let section,last=-1;
 const traceRows=Array.from({length:2},()=>{
  const li=document.createElement('li'),title=document.createElement('strong'),message=document.createElement('span');
  li.append(title,message);return li;
 });
 trace.replaceChildren(...traceRows);
 const traceStarted=performance.now();let traceCycle=-1,traceAnimations=[];
 window.addEventListener('pagehide',()=>traceAnimations.forEach(a=>a.cancel()),{once:true});
 function updateTrace(){
  if(document.hidden)return;
  // Two fixed-height slots: type, hold, scroll up, then recycle the oldest row.
  const traceTime=reduced.matches?2.8:(performance.now()-traceStarted)/1000;
  const cycle=Math.floor(traceTime/4.4),phaseTime=traceTime%4.4;
  if(cycle!==traceCycle){traceAnimations.forEach(a=>a.cancel());traceAnimations=[];traceCycle=cycle;}
  traceRows.forEach((li,i)=>{
   const [name,message]=SKILLS[(cycle+i)%SKILLS.length];
   const chars=i===0||reduced.matches?Infinity:Math.max(0,Math.floor((phaseTime-.12)*32));
   li.firstChild.textContent=('> '+name).slice(0,chars);
   li.lastChild.textContent=message.slice(0,Math.max(0,chars-name.length-2));
   li.classList.toggle('is-active',i===1&&phaseTime<3.8);
  });
  if(phaseTime>=3.8&&!traceAnimations.length&&!reduced.matches){
   const distance=traceRows[0].getBoundingClientRect().height;
   traceAnimations=traceRows.map(li=>li.animate([{transform:'translateY(0)'},{transform:`translateY(-${distance}px)`}],{duration:Math.max(1,(4.4-phaseTime)*1000),easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}));
  }

 }
 updateTrace();
 const traceTimer=setInterval(updateTrace,100);
 window.addEventListener('pagehide',()=>clearInterval(traceTimer),{once:true});
 return (key,t)=>{
  const n=stages.indexOf(key),phase=key==='intro'?0:key==='swarm'?1:key==='brain'?2:['zoom','neurons'].includes(key)?3:4;
  if(section!==key){section=key;root.dataset.mission=key;document.body.dataset.mission=key;
   state.textContent=['BOOT','SCAN','KERNEL','DEEP DIVE','HANDSHAKE','FORK','ONLINE'][n];
   tabs.forEach((tab,i)=>{tab.classList.toggle('is-active',i===phase);tab.classList.toggle('is-complete',i<phase);if(i===phase)tab.setAttribute('aria-current','step');else tab.removeAttribute('aria-current');});
   sync.textContent=key==='finale'?'MAKE IT SO.':n<2?'INITIALIZING':'ISOLINEAR ARRAY ONLINE';
  }
  if(!reduced.matches&&n>0)moveField(t);
  showChannel(channelAt(reduced.matches?0:t));
  // Limit ancillary DOM/graph work to 8 fps; the core animation keeps its own rate.
  if(t-last<.125&&t>=last)return;last=t;

  const clock=reduced.matches?0:t,energy=n===0?.06:.35+n*.1;
  const value=n===0?0:Math.round(24+n*8+Math.sin(clock*.7)*7);
  reading.textContent=String(value).padStart(2,'0');reading.classList.toggle('is-alarm',value>75);wave.setLevel(energy,value>75);alarm.hidden=value<=75;
  const crewIndex=Math.floor(clock/2.8)%4;
  rows.forEach((row,i)=>row.classList.toggle('is-red',n>0&&i===crewIndex));
  rows.forEach((row,i)=>{
   const load=n===0?3:Math.max(14,Math.min(97,35+n*5+Math.sin(clock*(.49+i*.09)+i*2.1)*19+Math.sin(clock*(1.13+i*.037)+i*.8)*11));
   row.style.setProperty('--load',`${load}%`);
   const label=crewLabel(load,i,key);if(labels[i].textContent!==label)labels[i].textContent=label;
  });
  root.style.setProperty('--sync',n===6?'151':String(12+n*19));
 };
}
