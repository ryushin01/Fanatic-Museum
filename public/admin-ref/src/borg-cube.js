/* UNIMATRIX 01: a Borg cube drops out of hyperspace below the collective's
 * message in the HIVE window. Light streaks rush towards one point, a green
 * flash, then the cube appears as a green wireframe and a scan line reveals
 * its hull: dark metal panels with conduits and green lights, drawn here
 * from a seeded pattern (no external model or image). Afterwards it turns
 * slowly and its lights flicker. Orthographic view, so every face is a
 * parallelogram and the hull pattern maps onto it exactly. Visual only.
 */
const TAU=Math.PI*2,TEX=256,GREEN='#39ff7a';
// Seeded random numbers, so the hull looks the same every time.
export function seeded(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
// Timeline in seconds.
export const ARRIVAL={streaks:1.15,flash:1.25,wire:1.35,reveal:[1.6,2.8]};
export function phaseAt(t){return t<ARRIVAL.flash?'hyperspace':t<ARRIVAL.reveal[0]?'wireframe':t<ARRIVAL.reveal[1]?'materialising':'present';}
// Cube corners and faces (corner order runs around each face).
export const CORNERS=Array.from({length:8},(_,i)=>[i&1?1:-1,i&2?1:-1,i&4?1:-1]);
export const FACES=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
let hull=null;
function makeHull(){
 if(hull)return hull;
 const random=seeded(1701),base=document.createElement('canvas'),lights=document.createElement('canvas');
 base.width=base.height=lights.width=lights.height=TEX;
 const g=base.getContext('2d'),l=lights.getContext('2d');
 g.fillStyle='#161d20';g.fillRect(0,0,TEX,TEX);
 // Panels: recursive splits with slightly different metal tones.
 const split=(x,y,w,h,depth)=>{
  if(depth>4||w<10||h<10||(depth>1&&random()<.18)){
   const tone=22+Math.floor(random()*22);g.fillStyle=`rgb(${tone},${tone+7},${tone+9})`;g.fillRect(x+1,y+1,w-2,h-2);
   g.strokeStyle='#0a0e10';g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1);
   if(random()<.35){g.fillStyle='#2f3a3e';for(let k=4;k<w-4;k+=4)g.fillRect(x+k,y+3,1,h-6);}
   return;
  }
  if(w>h?random()<.75:random()<.25){const c=Math.round(w*(.3+random()*.4));split(x,y,c,h,depth+1);split(x+c,y,w-c,h,depth+1);}
  else{const c=Math.round(h*(.3+random()*.4));split(x,y,w,c,depth+1);split(x,y+c,w,h-c,depth+1);}
 };
 split(0,0,TEX,TEX,0);
 // Conduits.
 g.strokeStyle='#45545a';g.lineWidth=1.5;
 for(let k=0;k<10;k++){const p=Math.round(random()*TEX)+.5;g.beginPath();random()<.5?(g.moveTo(0,p),g.lineTo(TEX,p)):(g.moveTo(p,0),g.lineTo(p,TEX));g.stroke();}
 // Green lights: small windows and a few glowing seams, on their own layer.
 l.shadowColor=GREEN;l.shadowBlur=6;l.fillStyle=GREEN;
 for(let k=0;k<46;k++){const w=1+Math.floor(random()*4),h=1+Math.floor(random()*2);l.fillRect(Math.floor(random()*TEX),Math.floor(random()*TEX),w,h);}
 l.strokeStyle='#2bdc66';l.lineWidth=1;
 for(let k=0;k<5;k++){const p=Math.round(random()*TEX)+.5,a=random()*TEX,b=a+30+random()*70;l.beginPath();random()<.5?(l.moveTo(a,p),l.lineTo(b,p)):(l.moveTo(p,a),l.lineTo(p,b));l.stroke();}
 hull={base,lights};return hull;
}
const ease=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
export function drawBorgCube(c,w,h,t,reduced=false){
 if(reduced)t=6;
 c.clearRect(0,0,w,h);
 const cx=w/2,cy=h/2,size=Math.min(w,h)*.27,{base,lights}=makeHull();
 // 1. Hyperspace: streaks rush towards the arrival point.
 if(t<ARRIVAL.streaks+.1){
  const random=seeded(47),k=t/ARRIVAL.streaks,reach=Math.hypot(w,h)/2;
  c.lineCap='round';
  for(let n=0;n<70;n++){
   const a=random()*TAU,speed=.6+random()*.8,head=reach*(1-Math.min(1,k*speed))*(.15+random()*.85),tail=head+reach*(.12+.25*k);
   c.strokeStyle=`rgba(${n%5?'190,225,255':'160,255,200'},${(.15+.6*k).toFixed(3)})`;c.lineWidth=.6+random()*.9;
   c.beginPath();c.moveTo(cx+Math.cos(a)*head,cy+Math.sin(a)*head);c.lineTo(cx+Math.cos(a)*tail,cy+Math.sin(a)*tail);c.stroke();
  }
 }
 // 2. Flash where it drops out.
 const flash=Math.max(0,1-Math.abs(t-ARRIVAL.flash)/.28);
 if(flash>0){const r=size*(1+3*flash),f=c.createRadialGradient(cx,cy,0,cx,cy,r);f.addColorStop(0,`rgba(235,255,240,${flash})`);f.addColorStop(.35,`rgba(57,255,122,${.55*flash})`);f.addColorStop(1,'rgba(57,255,122,0)');c.fillStyle=f;c.fillRect(0,0,w,h);}
 if(t<ARRIVAL.wire-.1)return;
 // 3. The cube: arrives with a short overshoot, then turns slowly.
 const grow=ease((t-ARRIVAL.wire+.1)/.5),scale=size*(grow+.08*Math.sin(Math.min(1,grow)*Math.PI));
 const yaw=.6+t*.22,pitch=.42+.06*Math.sin(t*.4),cyaw=Math.cos(yaw),syaw=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const turn=([x,y,z])=>{const x1=x*cyaw+z*syaw,z1=-x*syaw+z*cyaw;return[x1,y*cp-z1*sp,y*sp+z1*cp];};
 const p=CORNERS.map(v=>{const [x,y,z]=turn(v);return{x:cx+x*scale,y:cy-y*scale,z};});
 const light=[-.4,.6,.7];
 // Green ambient glow behind the cube once it is there.
 const present=ease((t-ARRIVAL.reveal[0])/1.2);
 if(present>0){const r=scale*2.6,g=c.createRadialGradient(cx,cy,scale*.4,cx,cy,r);g.addColorStop(0,`rgba(57,255,122,${(.12*present).toFixed(3)})`);g.addColorStop(1,'rgba(57,255,122,0)');c.fillStyle=g;c.fillRect(0,0,w,h);}
 const [r0,r1]=ARRIVAL.reveal,reveal=(t-r0)/(r1-r0);
 const top=Math.min(...p.map(q=>q.y)),bottom=Math.max(...p.map(q=>q.y)),scanY=top+(bottom-top)*Math.max(0,Math.min(1,reveal));
 const flicker=.75+.25*Math.sin(t*9.7)*Math.sin(t*3.1);
 c.save();if(reveal<1){c.beginPath();c.rect(0,0,w,reveal>0?scanY:0);c.clip();}
 FACES.forEach((face,f)=>{
  const [a,b,,d]=face.map(i=>p[i]);
  // Face normal from the turned corners; skip faces turned away.
  const u=turn(CORNERS[face[1]]).map((v,k)=>v-turn(CORNERS[face[0]])[k]),v=turn(CORNERS[face[3]]).map((x,k)=>x-turn(CORNERS[face[0]])[k]);
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const len=Math.hypot(...n);
  // Outward normal (away from the centre); the viewer looks from +z.
  const centre=face.reduce((s,i)=>s.map((x,k)=>x+turn(CORNERS[i])[k]),[0,0,0]);if(n[0]*centre[0]+n[1]*centre[1]+n[2]*centre[2]<0)n=n.map(x=>-x);
  if(n[2]/len<=.001)return;
  c.save();c.setTransform(c.getTransform().multiply(new DOMMatrix([(b.x-a.x)/TEX,(b.y-a.y)/TEX,(d.x-a.x)/TEX,(d.y-a.y)/TEX,a.x,a.y])));
  c.drawImage(base,0,0);
  const shade=Math.max(0,(n[0]*light[0]+n[1]*light[1]+n[2]*light[2])/len);
  c.fillStyle=`rgba(0,0,0,${(.62-.5*shade).toFixed(3)})`;c.fillRect(0,0,TEX,TEX);
  c.globalCompositeOperation='lighter';c.globalAlpha=flicker*(.8+.2*Math.sin(t*2+f));c.drawImage(lights,0,0);
  c.restore();
 });
 c.restore();
 // Wireframe: bright while it materialises, a faint green edge afterwards.
 const wire=reveal<1?1:.35;
 c.strokeStyle=`rgba(57,255,122,${wire})`;c.lineWidth=reveal<1?1.2:.8;c.shadowColor=GREEN;c.shadowBlur=reveal<1?8:3;
 c.beginPath();for(const face of FACES){face.forEach((i,k)=>k?c.lineTo(p[i].x,p[i].y):c.moveTo(p[i].x,p[i].y));c.closePath();}c.stroke();c.shadowBlur=0;
 if(reveal>0&&reveal<1){c.strokeStyle='rgba(200,255,220,.9)';c.lineWidth=1;c.beginPath();c.moveTo(cx-scale*2,scanY);c.lineTo(cx+scale*2,scanY);c.stroke();}
}
export function prepareBorgCube(){
 const details=document.querySelector('.unimatrix-protocol'),canvas=details?.querySelector('.borg-cube');if(!canvas)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let frame=0,start=0,last=0;
 function render(now){
  frame=0;if(!details.open)return;
  if(now-last>=33||reduced.matches){
   last=now;const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
   if(w&&h){
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);drawBorgCube(c,w,h,(now-start)/1000,reduced.matches);
    canvas.dataset.phase=reduced.matches?'present':phaseAt((now-start)/1000);
   }
  }
  if(!reduced.matches)frame=requestAnimationFrame(render);
 }
 details.addEventListener('toggle',()=>{
  cancelAnimationFrame(frame);frame=0;
  if(details.open){start=performance.now();last=0;frame=requestAnimationFrame(render);}
 });
 window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
}
