// WAYNETECH chip: every side of the processor is an 8-bit parallel bus. A
// random byte flows in on the eight traces of a side (a pulse on every 1 bit,
// blue), the core works for a moment, and the result byte flows out again
// (red). The current value is printed next to each side in hex and binary.
// The four sides run independently. Own logic, SVG, decorative only.
const IN=.8,CORE=.35,OUT=.8;
// The core's "work": rotate left by three bits, then XOR with 0x5A.
export const process=value=>(((value<<3)|(value>>5))&255)^0x5a;
export const bits=value=>value.toString(2).padStart(8,'0');
const hex=value=>'0x'+value.toString(16).toUpperCase().padStart(2,'0');
function seeded(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647;}
// Phase of one side at time t: 'in', 'core', 'out' or 'idle', with progress 0..1.
export function sideState(side,t){
 const local=t-side.start;
 if(local<0)return{phase:'idle',progress:0};
 if(local<IN)return{phase:'in',progress:Math.max(0,local)/IN};
 if(local<IN+CORE)return{phase:'core',progress:(local-IN)/CORE};
 if(local<IN+CORE+OUT)return{phase:'out',progress:(local-IN-CORE)/OUT};
 return{phase:'idle',progress:0};
}
export function prepareChipBus(svg){
 if(!svg)return()=>{};
 const ns='http://www.w3.org/2000/svg',random=seeded(47),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const routes=[...svg.querySelectorAll('.chip-route')],centre=[200,140];
 svg.classList.add('chip-bus');routes.forEach(r=>r.classList.remove('warm'));
 // Sides with their eight routes (bit 7 first) and a label outside the edge.
 const sides=[0,1,2,3].map(index=>{
  const lines=routes.filter(r=>r.dataset.side===String(index)),contacts=lines.map(r=>r.querySelector('.chip-contact'));
  const mid=contacts.reduce((m,c)=>[m[0]+c.cx.baseVal.value/8,m[1]+c.cy.baseVal.value/8],[0,0]);
  const first=[contacts[0].cx.baseVal.value,contacts[0].cy.baseVal.value],last=[contacts[7].cx.baseVal.value,contacts[7].cy.baseVal.value];
  let angle=Math.atan2(last[1]-first[1],last[0]-first[0])*180/Math.PI;if(angle>90)angle-=180;if(angle<-90)angle+=180;
  const out=[mid[0]-centre[0],mid[1]-centre[1]],len=Math.hypot(...out),at=[mid[0]+out[0]/len*17,mid[1]+out[1]/len*17];
  const label=document.createElementNS(ns,'text');label.setAttribute('class','chip-byte');label.setAttribute('transform',`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${angle.toFixed(1)})`);
  const head=document.createElementNS(ns,'tspan'),row=document.createElementNS(ns,'tspan');head.setAttribute('x','0');head.setAttribute('dy','-1');row.setAttribute('x','0');row.setAttribute('dy','8');
  label.append(head,row);svg.append(label);
  return{index,lines,pulses:lines.map(r=>r.querySelector('.chip-pulse')),label,head,row,start:random()*2.5,value:Math.floor(random()*256),out:0,shown:''};
 });
 for(const s of sides)s.out=process(s.value);
 const die=svg.querySelector('.chip-die');
 function show(side,phase,progress){
  const outgoing=phase==='out'||phase==='idle',value=outgoing?side.out:side.value,pattern=bits(value);
  side.lines.forEach((line,i)=>{
   const high=pattern[i]==='1',moving=phase==='in'||phase==='out';
   line.classList.toggle('warm',outgoing);line.classList.toggle('is-high',high&&phase!=='idle');line.classList.toggle('is-low',!high);
   // Dash position along the trace: 0 = at the chip, 1 = at the contact.
   const u=phase==='in'?1-progress:progress,pulse=side.pulses[i];
   pulse.style.strokeDashoffset=(8-u*108).toFixed(2);pulse.style.opacity=high&&moving?'1':'0';
  });
  const text=`${phase==='in'?'▸ IN':phase==='core'?'· CPU':outgoing?'◂ OUT':''} ${hex(value)}|${pattern.slice(0,4)} ${pattern.slice(4)}`;
  if(text!==side.shown){side.shown=text;const [a,b]=text.split('|');side.head.textContent=a;side.row.textContent=b;side.label.classList.toggle('is-out',outgoing);side.label.classList.toggle('is-idle',phase==='idle');}
 }
 let raf=0,last=0,clock=0,visible=false,disposed=false;
 function render(t){
  let busy=false;
  for(const side of sides){
   let state=sideState(side,t);
   // A new random byte arrives after a short pause.
   if(state.phase==='idle'&&t-side.start>IN+CORE+OUT+side.pause){side.start=t;side.value=Math.floor(random()*256);side.out=process(side.value);state=sideState(side,t);}
   if(state.phase==='core')busy=true;
   show(side,state.phase,state.progress);
  }
  die?.classList.toggle('is-busy',busy);
 }
 for(const s of sides)s.pause=.3+random()*.9;
 function frame(now){
  raf=0;if(disposed||document.hidden||!visible)return;
  if(reduced.matches){for(const s of sides){s.start=-IN*.5;}render(0);return;}
  if(now-last>=1000/30-2){clock+=last?Math.min(.1,(now-last)/1000):0;last=now;render(clock);}
  raf=requestAnimationFrame(frame);
 }
 function wake(){if(!raf&&!disposed&&visible&&!document.hidden)raf=requestAnimationFrame(frame);}
 const observer=new IntersectionObserver(entries=>{for(const e of entries)visible=e.isIntersecting;if(!visible)last=0;wake();},{rootMargin:'40px'});
 observer.observe(svg);
 const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;}else wake();};
 document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',wake);
 render(0);
 function dispose(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',wake);}
 window.addEventListener('pagehide',dispose,{once:true});return dispose;
}
