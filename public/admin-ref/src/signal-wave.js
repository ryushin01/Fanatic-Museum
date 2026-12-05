// SIGNAL card: a glowing waveform on the neural bus. A hot core sends rings
// outwards, translucent ribbons oscillate away from it and sparks drift along
// the axis. Amplitude follows the mission phase; above the alarm threshold the
// core runs hot. Own math, Canvas 2D, no libraries. Decorative only.
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const clamp=x=>Math.max(0,Math.min(1,x));
// Ribbons: spatial and temporal frequency, phase, height, sheet width, slight
// asymmetry, a slow swell along the bus and colour tone (ember, gold, light).
export const STRANDS=Array.from({length:8},(_,i)=>({
 k:4+6.5*hash(i+1),speed:1.5+1.2*hash(i+11),phase:i*.9+2*hash(i+21),
 amp:.6+.4*hash(i+31),width:.35+.55*hash(i+41),tilt:(hash(i+51)-.5)*1.4,
 swell:1.2+1.6*hash(i+61),swellPhase:6.283*hash(i+71),tone:i%3
}));
const SPARKS=Array.from({length:110},(_,i)=>({
 side:i%2?1:-1,start:hash(i+101),speed:.035+.075*hash(i+131),spread:hash(i+161)+hash(i+191)-1,
 size:.5+1.8*hash(i+221)**2,twinkle:2+5*hash(i+251),phase:6.283*hash(i+281)
}));
// Largest ribbon offset, in units of half the canvas height.
export const MAX_OFFSET=.86;
const POWER=.7,STILL=2.35,FPS=24;
// Amplitude along the bus (u = -1..1): pinched at the core, widest a third of
// the way out, calmer towards the ends.
export function envelope(u){
 const a=Math.abs(u);
 return smooth(a/.16)*(.4+.6*Math.exp(-(((a-.32)/.3)**2)));
}
// Phase grows with distance from the core and falls with time, so crests travel
// outwards; closer to the core the waves are tighter.
export function strandPhase(u,strand,t){return strand.k*Math.PI*Math.abs(u)**POWER+strand.tilt*u-strand.speed*t+strand.phase;}
const breathing=(strand,t)=>.85+.15*Math.sin(t*.63+strand.phase);
// Lobes of different height wander slowly along each ribbon.
const swell=(a,strand,t)=>.62+.38*Math.sin(strand.swell*Math.PI*a-.5*t+strand.swellPhase);
// Height of one ribbon edge (edge 0 or 1) in units of half the canvas height.
export function strandOffset(u,strand,t,level,edge=0){
 return MAX_OFFSET*envelope(u)*swell(Math.abs(u),strand,t)*strand.amp*clamp(level)*breathing(strand,t)*Math.sin(strandPhase(u,strand,t)+edge*strand.width);
}
// Mission energy (0..1) to ribbon height; calm but alive during the intro.
export const levelFromEnergy=energy=>.2+.8*clamp(energy);

const EMBER=[255,98,18],GOLD=[255,170,64],LIGHT=[255,200,104],HOT=[255,248,225],TONES=[EMBER,GOLD,LIGHT];
const rgba=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`,GOLD_CSS=rgba(GOLD,1),LIGHT_CSS=rgba(LIGHT,1);
function stops(gradient,list){for(const [at,color,alpha] of list)gradient.addColorStop(at,rgba(color,alpha));return gradient;}
// Everything that only depends on the canvas size.
function buildCache(ctx,W,H){
 const n=Math.max(48,Math.round(W/2)),xs=new Float32Array(n+1),us=new Float32Array(n+1),env=new Float32Array(n+1),pw=new Float32Array(n+1);
 for(let i=0;i<=n;i++){xs[i]=i*W/n;us[i]=i/n*2-1;env[i]=envelope(us[i]);pw[i]=Math.abs(us[i])**POWER;}
 const abs=us.map(Math.abs);
 const fade=color=>stops(ctx.createLinearGradient(0,0,W,0),[[0,color,0],[.12,color,.5],[.5,color,1],[.88,color,.5],[1,color,0]]);
 const peak=color=>stops(ctx.createLinearGradient(0,0,W,0),[[0,color,0],[.22,color,.2],[.5,color,1],[.78,color,.2],[1,color,0]]);
 const unit=list=>stops(ctx.createRadialGradient(0,0,0,0,0,1),list);
 return{W,H,n,xs,us,abs,env,pw,e0:new Float32Array(n+1),e1:new Float32Array(n+1),em:new Float32Array(n+1),
  line:TONES.map(fade),fill:TONES.map(fade),axis:peak(LIGHT),axisSoft:peak(EMBER),ring:peak(GOLD),
  haze:unit([[0,EMBER,.26],[.45,EMBER,.09],[1,EMBER,0]]),
  smoke:unit([[0,[150,40,8],.22],[.5,[120,30,6],.08],[1,[120,30,6],0]]),
  core:unit([[0,HOT,1],[.14,LIGHT,.92],[.32,GOLD,.5],[.62,EMBER,.15],[1,EMBER,0]]),
  flare:unit([[0,LIGHT,.75],[.35,GOLD,.22],[1,GOLD,0]]),
  spark:unit([[0,HOT,.9],[.4,GOLD,.3],[1,GOLD,0]])};
}
function trace(ctx,xs,ys,n){ctx.beginPath();ctx.moveTo(xs[0],ys[0]);for(let i=1;i<=n;i++)ctx.lineTo(xs[i],ys[i]);}
function blob(ctx,gradient,x,y,sx,sy,alpha){
 if(alpha<=.003)return;
 ctx.save();ctx.translate(x,y);ctx.scale(sx,sy);ctx.globalAlpha=alpha;ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
// One frame. t drives the waves, rings the ripple phase; level 0..1, heat 0..1.
function paint(ctx,c,t,rings,level,heat){
 // Tall cards (tablet) keep the proportions of a wide waveform.
 const {W,H,n,xs,us,abs,env,pw,e0,e1,em}=c,cx=W/2,cy=H/2,half=Math.min(H/2,W*.28),glow=.35+.65*level;
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);
 ctx.globalCompositeOperation='lighter';
 // Warm haze around the source.
 blob(ctx,c.haze,cx,cy,W*.48,half*.98,glow*(.75+.4*heat));
 // Dark red smoke drifting slowly behind everything; it fades out before the
 // canvas edges so the card never shows a rectangle.
 for(let i=0;i<4;i++)blob(ctx,c.smoke,cx+W*.28*Math.sin(t*.05+i*1.7),cy+half*.25*Math.sin(t*.07+i*2.3),W*.2,half*.74,glow);
 // Ripples: slightly wobbling rings leave the core and fade out.
 ctx.strokeStyle=c.ring;
 for(let k=0;k<6;k++){
  const f=(k/6+rings)%1,r=half*.94*(.12+.88*f),alpha=smooth(f/.12)*(1-f)**1.3*glow*(.6+.4*heat);
  ctx.beginPath();
  for(let j=0;j<=40;j++){
   const a=j/40*Math.PI*2,w=1+.08*Math.sin(3*a+t*1.1+k*2.1)+.04*Math.sin(5*a-t*.8+k);
   const x=cx+Math.cos(a)*r*w*1.18,y=cy+Math.sin(a)*r*w;j?ctx.lineTo(x,y):ctx.moveTo(x,y);
  }
  ctx.closePath();ctx.globalAlpha=alpha*.16;ctx.lineWidth=3;ctx.stroke();ctx.globalAlpha=alpha*.55;ctx.lineWidth=.7;ctx.stroke();
 }
 // Ribbons: a translucent sheet between two edges, each edge with halo and core.
 for(const s of STRANDS){
  const height=half*MAX_OFFSET*s.amp*clamp(level)*breathing(s,t),base=-s.speed*t+s.phase;
  for(let i=0;i<=n;i++){
   const p=s.k*Math.PI*pw[i]+s.tilt*us[i]+base,a=height*env[i]*swell(abs[i],s,t);
   e0[i]=cy-a*Math.sin(p);e1[i]=cy-a*Math.sin(p+s.width);em[i]=cy-a*Math.sin(p+s.width*.5);
  }
  ctx.beginPath();ctx.moveTo(xs[0],e0[0]);
  for(let i=1;i<=n;i++)ctx.lineTo(xs[i],e0[i]);
  for(let i=n;i>=0;i--)ctx.lineTo(xs[i],e1[i]);
  ctx.closePath();ctx.globalAlpha=.13*glow;ctx.fillStyle=c.fill[s.tone];ctx.fill();
  ctx.strokeStyle=c.line[s.tone];
  for(const edge of [e0,e1]){trace(ctx,xs,edge,n);ctx.globalAlpha=.1*glow;ctx.lineWidth=2.8;ctx.stroke();ctx.globalAlpha=.55*glow;ctx.lineWidth=.7;ctx.stroke();}
  trace(ctx,xs,em,n);ctx.globalAlpha=.16*glow;ctx.lineWidth=.45;ctx.stroke();
 }
 // The bus itself: a bright filament through the core.
 for(const [style,width,alpha] of [[c.axisSoft,6,.12],[c.axis,1.8,.35],[c.axis,.7,.95]]){
  ctx.strokeStyle=style;ctx.lineWidth=width;ctx.globalAlpha=alpha*glow;
  ctx.beginPath();ctx.moveTo(0,cy);ctx.lineTo(W,cy);ctx.stroke();
 }
 // Impulses run outwards along the filament.
 for(let k=0;k<3;k++)for(const side of [-1,1]){
  const f=(k/3+t*.3+(side>0?.17:0))%1;
  blob(ctx,c.spark,cx+side*f*W/2,cy,7,1.6,Math.sin(Math.PI*f)*glow*.8);
 }
 // Sparks drift away from the core and twinkle.
 const count=Math.round(SPARKS.length*(.35+.65*level));
 for(let i=0;i<count;i++){
  const p=SPARKS[i],a=(p.start+p.speed*t)%1,u=p.side*a,x=cx+u*W/2,y=cy+half*.85*p.spread*(.2+.8*envelope(u));
  const tw=.5+.5*Math.sin(t*p.twinkle+p.phase),alpha=Math.sin(Math.PI*a)*(.25+.75*tw*tw)*glow;
  if(p.size>1)blob(ctx,c.spark,x,y,p.size*2.6,p.size*2.6,alpha*.5);
  ctx.globalAlpha=alpha;ctx.fillStyle=p.size>1.4?LIGHT_CSS:GOLD_CSS;ctx.fillRect(x-p.size/2,y-p.size/2,p.size,p.size);
 }
 // The source: horizontal flare, glowing core and two thin rims.
 const pulse=1+.06*Math.sin(t*2.9)+.04*Math.sin(t*4.7+1),R=half*(.5+.22*level+.2*heat)*pulse;
 blob(ctx,c.flare,cx,cy,W*.26,half*.16,(.45+.25*heat)*glow);
 blob(ctx,c.core,cx,cy,R,R,(.55+.45*level)*(.8+.2*heat));
 if(heat>.01)blob(ctx,c.core,cx,cy,R*.55,R*.55,.6*heat);
 ctx.strokeStyle=LIGHT_CSS;ctx.lineWidth=.8;
 for(const [radius,alpha] of [[.42,.35],[.64,.14]]){ctx.globalAlpha=alpha*glow;ctx.beginPath();ctx.arc(cx,cy,R*radius,0,Math.PI*2);ctx.stroke();}
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
}
// Own visibility-aware clock at 24 fps (like the Tesseract); setLevel() follows the mission state.
export function createSignalWave(canvas){
 if(!canvas?.getContext)return{setLevel(){},dispose(){}};
 const ctx=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(!ctx)return{setLevel(){},dispose(){}};
 let target=levelFromEnergy(.06),targetHeat=0,level=target,heat=0,clock=0,rings=0,last=null,lastDraw=-Infinity,raf=0,visible=false,disposed=false,cache=null;
 function render(now){
  const dt=last===null?0:Math.min(.1,Math.max(0,(now-last)/1000)),still=reduced.matches;last=now;
  level+=(target-level)*(still?1:1-Math.exp(-dt*2.2));heat+=(targetHeat-heat)*(still?1:1-Math.exp(-dt*3));
  if(!still){clock+=dt;rings+=dt*.16*(1+1.3*heat);}
  const W=Math.max(1,canvas.clientWidth),H=Math.max(1,canvas.clientHeight),dpr=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);cache=null;}
  if(!cache||cache.W!==W||cache.H!==H)cache=buildCache(ctx,W,H);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  paint(ctx,cache,still?STILL:clock,still?.35:rings,level,heat);
  canvas.dataset.renderState='ready';
 }
 function frame(now){
  raf=0;if(disposed||document.hidden||!visible)return;
  if(reduced.matches){render(now);return;}
  if(now-lastDraw>=1000/FPS-2){lastDraw=now;render(now);}
  raf=requestAnimationFrame(frame);
 }
 function wake(){if(!raf&&!disposed&&visible&&!document.hidden)raf=requestAnimationFrame(frame);}
 // Resume after a pause without a jump in time.
 const observer=new IntersectionObserver(entries=>{for(const e of entries)visible=e.isIntersecting;if(!visible)last=null;wake();},{rootMargin:'40px'});
 const resize=new ResizeObserver(wake);observer.observe(canvas);resize.observe(canvas);
 const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=null;}else wake();};
 document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',wake);
 function dispose(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',wake);}
 window.addEventListener('pagehide',dispose,{once:true});
 return{
  setLevel(energy,alarm){
   const next=levelFromEnergy(energy),hot=alarm?1:0;
   if(next===target&&hot===targetHeat)return;target=next;targetHeat=hot;
   if(reduced.matches)wake();
  },
  dispose
 };
}
