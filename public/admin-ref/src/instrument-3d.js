// Small, local 3D instruments. All activity is decorative telemetry.
// TESSERACT card: a 4D hypercube (16 vertices, 32 edges, 24 squares, 8 cells)
// turns through the six rotation planes of 4D space, one after another. Turns
// in XW, YW and ZW carry it through the fourth dimension, so the inner cube
// moves outwards. The active plane and its four squares glow violet; the legend
// shows all six angles. Own math, Canvas 2D, no libraries.
export const PLANES=[['XY',0,1],['XZ',0,2],['YZ',1,2],['XW',0,3],['YW',1,3],['ZW',2,3]];
const VERTICES=Array.from({length:16},(_,i)=>[i&1?1:-1,i&2?1:-1,i&4?1:-1,i&8?1:-1]);
// Edges join vertices that differ in exactly one coordinate (its axis).
export const EDGES=[];
for(let i=0;i<16;i++)for(let a=0;a<4;a++){const j=i^(1<<a);if(j>i)EDGES.push([i,j,a]);}
// Squares: two free axes, the other two coordinates fixed (6 x 4 = 24).
export const FACES=[];
PLANES.forEach(([,a,b],plane)=>{const [c,d]=[0,1,2,3].filter(k=>k!==a&&k!==b);
 for(const fixed of [0,1,2,3]){const base=(fixed&1?1<<c:0)|(fixed&2?1<<d:0);FACES.push({plane,ring:[base,base|1<<a,base|1<<a|1<<b,base|1<<b]});}});
// Each plane gets a quarter turn in its slot; the three 3D planes also drift.
// After a quarter turn through W the classic cube-in-cube view returns, with
// inner and outer cube swapped.
const PERIOD=4,RAMP=.7,DWELL=.45,DRIFT=[.05,.08,.035,0,0,0];
const W_DISTANCE=3,DISTANCE=6,TILT_YAW=.55,TILT_PITCH=-.38;
// Rotate the hypercube by six plane angles and project 4D -> 3D -> screen.
export function projectTesseract(angles,width,height){
 const scale=Math.min(width,height)*.145,cx=width/2,cy=height/2;
 const cy3=Math.cos(TILT_YAW),sy3=Math.sin(TILT_YAW),cp=Math.cos(TILT_PITCH),sp=Math.sin(TILT_PITCH);
 return VERTICES.map(source=>{
  const v=source.slice();
  PLANES.forEach(([,a,b],k)=>{const c=Math.cos(angles[k]),s=Math.sin(angles[k]),va=v[a],vb=v[b];v[a]=va*c-vb*s;v[b]=va*s+vb*c;});
  const k4=W_DISTANCE/(W_DISTANCE-v[3]),x0=v[0]*k4,y0=v[1]*k4,z0=v[2]*k4;
  const x=x0*cy3+z0*sy3,z1=-x0*sy3+z0*cy3,y=y0*cp-z1*sp,z=y0*sp+z1*cp,k3=DISTANCE/(DISTANCE-z);
  return{x:cx+x*scale*k3,y:cy-y*scale*k3,z,w:v[3],k:k3};
 });
}
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
// Which plane turns, how strongly it glows, and all six angles at this time.
export function planeActivity(clock){
 const cycle=Math.floor(clock/PERIOD),local=clock-cycle*PERIOD,active=cycle%6;
 const turn=smooth((local-DWELL)/(PERIOD-2*DWELL));
 const angles=DRIFT.map((drift,k)=>drift*clock+(Math.max(0,Math.floor((cycle-k+5)/6))+(k===active?turn:0))*Math.PI/2);
 return{active,weight:Math.min(smooth(local/RAMP),smooth((PERIOD-local)/RAMP)),angles};
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const rgba=(c,a)=>`rgba(${c.map(v=>Math.round(v)).join(',')},${a.toFixed(3)})`;
const DEEP=[34,96,255],ICE=[165,232,255],VIOLET=[185,74,255],HOT=[255,214,160],FIRE=[255,120,30];
// Time travel state, driven by the 88 MPH key (src/time-circuits.js): speed of
// the turns, visibility of the cube, heat of its edges, lightning and the two
// fire trails left behind at 88 miles per hour.
export const flux={speed:1,fade:1,heat:0,bolts:0,trail:0};
function makeTesseract(canvas,legend){
 const ctx=canvas.getContext('2d');
 const stars=Array.from({length:46},(_,i)=>({x:(Math.sin(i*91.7)*.5+.5),y:(Math.sin(i*47.3+1)*.5+.5),phase:i*1.7,size:.5+(i%5)*.18}));
 let clock=0,lastTime=null;
 function draw(time,reduced){
  const dt=lastTime===null?0:Math.min(.1,Math.max(0,time-lastTime));lastTime=time;
  if(!reduced)clock+=dt*flux.speed;
  // Reduced motion: a still frame halfway through a turn through W.
  const {active,weight,angles}=planeActivity(reduced?3*PERIOD+PERIOD*.5+.4:clock);
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight),dpr=Math.min(devicePixelRatio||1,1.5);
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);ctx.globalCompositeOperation='lighter';
  // Faint hyperspace dust.
  for(const s of stars){ctx.fillStyle=rgba(ICE,.12+.18*(.5+.5*Math.sin(clock*1.3+s.phase)));ctx.fillRect(s.x*width,s.y*height,s.size,s.size);}
  const p=projectTesseract(angles,width,height),tone=w=>Math.max(0,Math.min(1,(w+1.4)/2.8));
  ctx.globalAlpha=flux.fade;
  // Glass squares: very faint; the four squares of the active plane glow violet.
  for(const face of FACES){
   const hot=face.plane===active?weight:0,u=face.ring.reduce((sum,i)=>sum+tone(p[i].w),0)/4;
   ctx.fillStyle=rgba(mix(mix(DEEP,ICE,u),VIOLET,hot),.022+.03*u+.07*hot);
   ctx.beginPath();face.ring.forEach((i,n)=>n?ctx.lineTo(p[i].x,p[i].y):ctx.moveTo(p[i].x,p[i].y));ctx.closePath();ctx.fill();
  }
  // Edges: wide halo, soft glow, bright core; nearer edges are thicker.
  const [,pa,pb]=PLANES[active];
  for(const [i,j,axis] of EDGES){
   const a=p[i],b=p[j],u=(tone(a.w)+tone(b.w))/2,depth=(a.k+b.k)/2,hot=axis===pa||axis===pb?weight*.85:0;
   const color=mix(mix(mix(DEEP,ICE,u),VIOLET,hot),HOT,flux.heat*.7),strength=.55+.45*u;
   for(const [line,alpha] of [[7,.05],[3,.16],[1.15,.85]]){
    ctx.strokeStyle=rgba(color,alpha*strength);ctx.lineWidth=line*depth*.85;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
   }
  }
  // Vertices as small glowing nodes.
  for(const v of p){
   const u=tone(v.w),r=(1.1+1.1*u)*v.k,color=mix(DEEP,ICE,u);
   const glow=ctx.createRadialGradient(v.x,v.y,0,v.x,v.y,r*4);glow.addColorStop(0,rgba(color,.55));glow.addColorStop(1,rgba(color,0));
   ctx.fillStyle=glow;ctx.beginPath();ctx.arc(v.x,v.y,r*4,0,Math.PI*2);ctx.fill();
   ctx.fillStyle=rgba(mix(color,[255,255,255],.5),.95);ctx.beginPath();ctx.arc(v.x,v.y,r*.55,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;
  // Lightning around the cube while it charges; fire trails once it has gone.
  if(flux.bolts>0){
   const cx=width/2,cy=height/2,reach=Math.min(width,height)*.42;
   for(let n=0;n<3;n++){
    let a=Math.random()*Math.PI*2,x=cx+Math.cos(a)*reach*.25,y=cy+Math.sin(a)*reach*.25;
    ctx.beginPath();ctx.moveTo(x,y);
    for(let k=0;k<7;k++){a+=(Math.random()-.5)*1.4;x+=Math.cos(a)*reach*.13;y+=Math.sin(a)*reach*.13;ctx.lineTo(x,y);}
    ctx.strokeStyle=rgba(ICE,.9*flux.bolts);ctx.lineWidth=1.2;ctx.stroke();ctx.strokeStyle=rgba(ICE,.25*flux.bolts);ctx.lineWidth=4;ctx.stroke();
   }
  }
  if(flux.trail>0){
   const y0=height*.68,from=width*.32;
   for(const dy of [-6,6]){
    ctx.beginPath();ctx.moveTo(from,y0+dy);
    for(let x=from;x<=width+8;x+=6)ctx.lineTo(x,y0+dy+(Math.random()-.5)*2.4);
    const gradient=ctx.createLinearGradient(from,0,width,0);gradient.addColorStop(0,rgba(FIRE,.2*flux.trail));gradient.addColorStop(.3,rgba(HOT,.95*flux.trail));gradient.addColorStop(1,rgba(FIRE,.7*flux.trail));
    ctx.strokeStyle=gradient;ctx.lineWidth=2.2+Math.random()*1.2;ctx.stroke();ctx.strokeStyle=rgba(FIRE,.22*flux.trail);ctx.lineWidth=8;ctx.stroke();
   }
  }
  ctx.globalCompositeOperation='source-over';
  // Legend: six planes with their current angles; the turning plane is violet.
  legend.forEach((node,k)=>{
   const degrees=String(Math.round(((angles[k]*180/Math.PI)%360+360)%360)).padStart(3,'0')+'°';
   if(node.textContent!==degrees)node.textContent=degrees;
   node.parentElement.classList.toggle('is-active',k===active&&weight>.5);
  });
  canvas.dataset.activePlane=PLANES[active][0];canvas.dataset.renderState='ready';
 }
 return{draw};
}
export function prepareInstrument3D(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),items=[],started=performance.now();let raf=0,disposed=false,last=0;
 function frame(now){raf=0;if(disposed)return;if(!document.hidden&&now-last>=1000/24){last=now;for(const item of items)if(item.visible)item.renderer.draw((now-started)/1000,reduced.matches);}
  if(!reduced.matches&&items.some(i=>i.visible)&&!document.hidden)raf=requestAnimationFrame(frame);
 }
 function wake(){if(!raf&&!disposed)raf=requestAnimationFrame(frame);}
 const observer=new IntersectionObserver(entries=>{for(const e of entries){const item=items.find(i=>i.canvas===e.target);if(item){item.visible=e.isIntersecting;if(!e.isIntersecting)item.renderer.pause?.();}}wake();},{rootMargin:'40px'});
 const resize=new ResizeObserver(()=>{for(const i of items)if(i.visible)i.renderer.draw((performance.now()-started)/1000,reduced.matches);});
 const canvas=document.querySelector('#tesseract');
 if(canvas){
  const legend=[...document.querySelectorAll('[data-plane]')].sort((a,b)=>a.dataset.plane-b.dataset.plane);
  const item={canvas,visible:false,renderer:makeTesseract(canvas,legend)};items.push(item);observer.observe(canvas);resize.observe(canvas);
 }
 const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else wake();};document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',wake);
 function dispose(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',wake);}
 window.addEventListener('pagehide',dispose,{once:true});return dispose;
}
