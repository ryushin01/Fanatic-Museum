import {drawSolar} from './instrument-scenes.js?v=chip96';
import {renderPulsarMap} from './pulsar-map.js?v=chip96';
import {renderLocalGroup} from './local-group.js?v=chip96';
// PROJECT FLOW: two flows rising from IMPULS to FORTSCHRITT. The waves breathe
// and drift in two directions, so the shape keeps changing. Every few seconds an
// impulse leaves the left edge, speeds up, lifts the line where it passes and
// lights a ring at the right end, where the line swells for a moment.
const SAMPLES=81,PERIOD=[2.9,3.7],OFFSET=[.4,2.1],TRAVEL=2.1;
const fract=x=>x-Math.floor(x);
// Position of the current impulse (0..1, or -1 between impulses), seconds since
// it arrived (negative while travelling) and its strength.
export function flowImpulse(t,series){
 const k=(t+OFFSET[series])/PERIOD[series],n=Math.floor(k),age=(k-n)*PERIOD[series];
 return{at:age<TRAVEL?(age/TRAVEL)**1.7:-1,after:age-TRAVEL,strength:.7+.6*fract(Math.sin(n*12.9898+series*78.233)*43758.5453)};
}
// Height of a flow (SVG units, 12..148, smaller is higher) at u (0 left, 1 right).
export function flowHeight(u,t,series,pulse){
 const v=t*.8+u*19.8+series*1.9,breath=1+.3*Math.sin(t*.55+series*1.7);
 let lift=Math.sin(v)*12*breath+Math.sin(v*2.3+series)*5+Math.sin(u*9-t*1.7+series*2.1)*4;
 if(pulse.at>=0)lift+=(7+9*pulse.at)*pulse.strength*Math.exp(-(((u-pulse.at)/.075)**2));
 if(pulse.after>=0)lift+=7*pulse.strength*Math.exp(-pulse.after*3.5)*Math.exp(-(((u-1)/.14)**2));
 return Math.min(148,Math.max(12,126-u*62-lift-series*14));
}
// Decorative activity, not measured project performance.
export function prepareDashboardInstruments(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),panels=[...document.querySelectorAll('.activity-card,.neural-card,.solar-card,.hive-card,.deck-sync')],visible=new Set();
 const started=performance.now();let raf=0,last=0,lastSolar=0,disposed=false;
 // Visible captions type once, preserving their space and pausing offscreen.
 const notes=[
  {element:document.querySelector('.plutonian-note'),selector:'[data-pluto-line]',cursor:'.pluto-cursor'},
  {element:document.querySelector('.sync-transfer'),selector:'[data-chip-line]',cursor:'.chip-cursor'}
 ].map(({element,selector,cursor})=>{
  const lines=[...element.querySelectorAll(selector)],copy=lines.map(e=>e.textContent),caret=element.querySelector(cursor);
  if(!reduced.matches)lines.forEach(e=>e.textContent='');
  return{element,lines,copy,caret,visible:false,elapsed:0,last:0,done:false};
 });
 function typeNotes(now){
  for(const note of notes){
   if(reduced.matches){note.lines.forEach((e,i)=>e.textContent=note.copy[i]);note.caret.hidden=true;note.done=true;continue;}
   if(!note.visible||note.done){note.last=0;continue;}
   if(note.last)note.elapsed+=Math.min(100,now-note.last);note.last=now;
   let remaining=note.elapsed,active=0,complete=true;
   note.lines.forEach((line,i)=>{
    const chars=Math.min(note.copy[i].length,Math.max(0,Math.floor(remaining/43)));
    const text=note.copy[i].slice(0,chars);if(line.textContent!==text)line.textContent=text;
    if(remaining>=0)active=i;
    if(chars<note.copy[i].length)complete=false;
    remaining-=note.copy[i].length*43+320;
   });
   note.lines[active].after(note.caret);note.caret.hidden=complete;note.done=complete;
  }
 }
 const noteObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){const note=notes.find(n=>n.element===entry.target);note.visible=entry.isIntersecting;note.last=0;}wake();
 },{threshold:.5});notes.forEach(note=>noteObserver.observe(note.element));

 const svg=document.getElementById('activity-points'),ns='http://www.w3.org/2000/svg';
 const dots=Array.from({length:10},(_,i)=>{const circle=document.createElementNS(ns,'circle');circle.setAttribute('r',i%5===4?'2.6':'1.8');circle.setAttribute('class',i>=5?'warm':'');svg.append(circle);return circle;});
 // Impulse layer: per series a fading trail (gradient along x), a soft halo, the
 // spark and an arrival ring. No SVG filters here: WebKit redraws filtered
 // shapes on every change, so the glow is a radial gradient instead.
 const make=(tag,attributes,parent,before)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attributes))e.setAttribute(k,v);parent.insertBefore(e,before??null);return e;};
 const chartSvg=svg.ownerSVGElement,defs=chartSvg.querySelector('defs');
 const sparks=[['blue','#c9eeff','#2f9dff'],['warm','#c4ffe2','#19f08c']].map(([name,color,tint])=>{
  const gradient=make('linearGradient',{id:`activity-trail-${name}`,gradientUnits:'userSpaceOnUse',x1:0,x2:1,y1:0,y2:0},defs);
  make('stop',{'stop-color':color,'stop-opacity':0},gradient);make('stop',{offset:1,'stop-color':color,'stop-opacity':1},gradient);
  const glow=make('radialGradient',{id:`activity-halo-${name}`},defs);
  make('stop',{'stop-color':tint,'stop-opacity':.55},glow);make('stop',{offset:.4,'stop-color':tint,'stop-opacity':.18},glow);make('stop',{offset:1,'stop-color':tint,'stop-opacity':0},glow);
  const cls=name==='warm'?' warm':'';
  return{gradient,trail:make('path',{class:`activity-trail${cls}`,stroke:`url(#activity-trail-${name})`},chartSvg,svg),
   ring:make('circle',{class:`activity-ring${cls}`,r:0},svg),halo:make('circle',{fill:`url(#activity-halo-${name})`,r:0},svg),spark:make('circle',{class:`activity-spark${cls}`,r:0},svg)};
 });
 const hiveSvg=document.getElementById('hive-cells'),pulsarMap=document.querySelector('.solar-card .pulsar-map'),localGroup=document.querySelector('.solar-card .local-group');
 // Hidden word: the six inner cells read BATMAN in hex, row by row (42 41 / 54 4D / 41 4E).
 const labels=new Map([['0,-1','42'],['1,-1','41'],['-1,0','54'],['1,0','4D'],['-1,1','41'],['0,1','4E']]);
 let index=0;
 for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++){
  if(Math.abs(q+r)>2)continue;
  const x=150+Math.sqrt(3)*26*(q+r/2),y=130+39*r,group=document.createElementNS(ns,'g'),poly=document.createElementNS(ns,'polygon');
  const label=labels.get(`${q},${r}`);group.classList.add('hive-cell');if(q===1&&r===0)group.classList.add('hive-warm');
  group.style.setProperty('--cell-delay',`${-(index++*1.37)%8}s`);
  poly.setAttribute('points',Array.from({length:6},(_,i)=>{const a=(i*60-30)*Math.PI/180;return `${x+24*Math.cos(a)},${y+24*Math.sin(a)}`;}).join(' '));group.append(poly);
  if(label){const text=document.createElementNS(ns,'text');text.setAttribute('x',x);text.setAttribute('y',y+4);text.textContent=label;group.append(text);}
  hiveSvg.append(group);
 }
 function chart(t){
  for(let series=0;series<2;series++){
   const pulse=flowImpulse(t,series),fx=sparks[series];
   const points=Array.from({length:SAMPLES},(_,i)=>{const u=i/(SAMPLES-1);return{u,x:8+u*224,y:flowHeight(u,t,series,pulse)};});
   const path=points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' '),name=series?'warm':'blue';
   document.getElementById(`activity-${name}-line`).setAttribute('d',path);document.getElementById(`activity-${name}-area`).setAttribute('d',`${path}L232 150H8Z`);
   for(let j=0;j<5;j++){
    const p=points[j*(SAMPLES-1)/4],dot=dots[series*5+j],near=pulse.at>=0?Math.exp(-(((p.u-pulse.at)/.06)**2)):0;
    dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);dot.setAttribute('r',((j===4?2.6:1.8)*(1+1.2*near)).toFixed(2));
   }
   if(pulse.at>=0){
    const x=8+pulse.at*224,y=flowHeight(pulse.at,t,series,pulse),from=Math.max(0,pulse.at-.3);
    fx.trail.setAttribute('d',points.filter(p=>p.u>=from&&p.u<pulse.at).map((p,i)=>`${i?'L':'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ')+` L${x.toFixed(2)} ${y.toFixed(2)}`);
    fx.gradient.setAttribute('x1',(8+from*224).toFixed(2));fx.gradient.setAttribute('x2',x.toFixed(2));
    const r=1.9+1.1*pulse.at;
    for(const [circle,size] of [[fx.spark,r],[fx.halo,r*3.2]]){circle.setAttribute('cx',x.toFixed(2));circle.setAttribute('cy',y.toFixed(2));circle.setAttribute('r',size.toFixed(2));}
   }else{fx.trail.setAttribute('d','');fx.spark.setAttribute('r',0);fx.halo.setAttribute('r',0);}
   const ring=pulse.after>=0&&pulse.after<.7?pulse.after/.7:1;
   fx.ring.setAttribute('cx',232);fx.ring.setAttribute('cy',points[SAMPLES-1].y.toFixed(2));
   fx.ring.setAttribute('r',ring<1?(2.5+10*ring).toFixed(2):0);fx.ring.style.opacity=ring<1?(1-ring).toFixed(3):'0';
  }
 }
 function draw(now){raf=0;if(disposed||document.hidden)return;
  // The chart runs at 30 frames/s so the impulses glide; the solar scene stays at 24.
  if(now-last>=1000/30||reduced.matches){last=now;const t=reduced.matches?3:(now-started)/1000,solar=reduced.matches||now-lastSolar>=1000/24;
   typeNotes(now);if(solar)lastSolar=now;
   for(const panel of visible){
    if(panel.classList.contains('activity-card'))chart(t);
    if(solar&&panel.classList.contains('solar-card')){drawSolar(document.getElementById('solar-system'),t);renderPulsarMap(pulsarMap,t);renderLocalGroup(localGroup,t);}
   }
  }
  if(!reduced.matches&&visible.size)raf=requestAnimationFrame(draw);
 }
 function wake(){if(!raf&&!disposed)raf=requestAnimationFrame(draw);}
 const observer=new IntersectionObserver(entries=>{entries.forEach(({target,isIntersecting})=>{isIntersecting?visible.add(target):visible.delete(target);target.classList.toggle('instrument-paused',!isIntersecting);});wake();},{rootMargin:'40px'});
 panels.forEach(panel=>observer.observe(panel));const resize=new ResizeObserver(()=>{last=0;wake();});panels.forEach(panel=>resize.observe(panel));
 const change=()=>{last=0;wake();};const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;notes.forEach(note=>note.last=0);}else wake();};
 document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',change);
 function dispose(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();noteObserver.disconnect();resize.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',change);}
 window.addEventListener('pagehide',dispose,{once:true});return dispose;
}
