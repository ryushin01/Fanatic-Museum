// Original procedural card scenes. No external images, models or libraries.
export const WARM='#b94aff';
const SUN='#ff8a24'; // The sun keeps its own natural, warm palette.
const TAU=Math.PI*2;
export const planets=[
 {name:'Mercury',r:.27,speed:1.35,phase:.3,size:2,color:'#d8acff'},
 {name:'Venus',r:.44,speed:1.08,phase:1.7,size:3,color:'#ffe8c2'},
 {name:'Earth',r:.64,speed:.86,phase:3.6,size:3.5,color:'#65d8ff'},
 {name:'Mars',r:.84,speed:.67,phase:5.3,size:2.9,color:WARM},
 {name:'Jupiter',r:1.08,speed:.52,phase:2.6,size:5.1,color:'#d9c3a2'},
 {name:'Saturn',r:1.31,speed:.41,phase:4.2,size:4.2,color:'#84aaff'},
 {name:'Uranus',r:1.54,speed:.33,phase:.9,size:3.4,color:'#2488ff'},
 {name:'Neptune',r:1.71,speed:.27,phase:2.1,size:3.2,color:'#357cff'},
 {name:'Pluto',dwarf:true,r:1.88,speed:.21,phase:5.1,size:2.1,color:'#d8acff'}
];
// A following camera: past positions are behind the advancing sun. This is
// an illustrative helical system, not an astronomical scale model.
export function orbitPoint(planet,time,age=0){
 const a=(time-age)*planet.speed+planet.phase;
 return {x:planet.r*Math.cos(a),y:planet.r*Math.sin(a),z:-age*.36};
}
export function fitCanvas(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,1.5);
 if(!w||!h)return null;
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);return{ctx,w,h};
}
const glows=new Map();
function glow(color){
 if(glows.has(color))return glows.get(color);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const c=canvas.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
 g.addColorStop(0,color===SUN?'#fff1b8':'#f6ecff');g.addColorStop(.08,color);g.addColorStop(.24,color+(color===WARM?'b0':'85'));g.addColorStop(1,color+'00');
 c.fillStyle=g;c.fillRect(0,0,64,64);glows.set(color,canvas);return canvas;
}
// Orbit the whole moving system, including its trailing helices. Fit a fixed
// cylindrical envelope so the view is tighter while Pluto and trails stay framed.
export function createSolarCamera(t,w,h){
 const yaw=-.62+t*.085,pitch=.46+Math.sin(t*.055)*.14;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 function view(p){const pz=p.z+1.5,x=p.x*cy+pz*sy,z=-p.x*sy+pz*cy,y=p.y*cp-z*sp,depth=p.y*sp+z*cp,k=9/(9-depth);return{x:x*k,y:y*k,z:depth,k};}
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(let i=0;i<64;i++)for(const z of [-3.9,.2]){const angle=i*TAU/64,x=Math.cos(angle)*2.05,y=Math.sin(angle)*2.05,p=view({x,y,z});left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);}
 const scale=1.1*Math.min((w-24)/(right-left),(h-24)/(bottom-top)),cx=(left+right)/2,cyView=(top+bottom)/2;
 return {yaw,pitch,project(p){const v=view(p);return{x:w/2+(v.x-cx)*scale,y:h/2-(v.y-cyView)*scale,z:v.z,k:v.k*1.1};}};
}
export function drawSolar(canvas,t){
 const fit=fitCanvas(canvas);if(!fit)return;const{ctx:c,w,h}=fit;
 const camera=createSolarCamera(t,w,h),project=camera.project;
 // A sparse star field drifts past the following camera.
 for(let i=0;i<48;i++){const x=((i*67.31-t*(2+i%3))%w+w)%w,y=((i*43.17+i*i*.37)%h);c.fillStyle=i%5?'#637ba544':'#b8d8ff88';c.fillRect(x,y,i%5?.7:1.2,i%5?.7:1.2);}
 const bodies=planets.map((p,i)=>({...p,p:project(orbitPoint(p,t)),i}));
 // Faded sections are the actual historical positions of each moving planet.
 for(const p of planets){
  for(let section=0;section<6;section++){
   c.beginPath();for(let j=0;j<=24;j++){const age=(section+j/24)*1.7,q=project(orbitPoint(p,t,age));j?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);}
   c.strokeStyle=p.color;c.globalAlpha=.76*(1-section/6);c.lineWidth=.65;c.stroke();
  }
  c.beginPath();for(let j=0;j<=20;j++){const q=project(orbitPoint(p,t,j*.028));j?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);}
  c.globalAlpha=.7;c.strokeStyle=p.color;c.lineWidth=1;c.shadowBlur=p.color===WARM?11:5;c.shadowColor=p.color;c.stroke();c.shadowBlur=0;
 }
 const sun={p:project({x:0,y:0,z:0}),size:9.2,color:SUN,sun:true};bodies.push(sun);bodies.sort((a,b)=>a.p.z-b.p.z);
 c.globalAlpha=1;
 for(const body of bodies){const{x,y,k}=body.p,r=body.size*k*(body.sun?1.12:1.38),halo=r*(body.sun?8:body.color===WARM?9:7);
  c.globalAlpha=body.sun?.48:1;
  c.drawImage(glow(body.color),x-halo/2,y-halo/2,halo,halo);c.globalAlpha=1;
  const light=c.createRadialGradient(x-r*.3,y-r*.35,r*.05,x,y,r);light.addColorStop(0,body.sun?'#fff1b8':'#edf4ff');light.addColorStop(.38,body.color);light.addColorStop(1,body.sun?'#ff681c':'#111b30');
  c.fillStyle=light;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  if(body.name==='Saturn'){c.strokeStyle='#d9c3a299';c.lineWidth=1;c.beginPath();c.ellipse(x,y,r*1.8,r*.48,-.5,0,TAU);c.stroke();}
 }
 canvas.dataset.renderState='ready';canvas.dataset.motionTime=t.toFixed(2);canvas.dataset.cameraYaw=camera.yaw.toFixed(3);
}
