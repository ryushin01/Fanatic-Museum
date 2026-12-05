// U.S.S. Enterprise NCC-1701 Refit as a blue polygon hologram (WebGL), reduced
// from the original mesh by Dennis Bailey / greenjinu04 (CC BY 4.0, see
// assets/models/LICENSES.txt). Loaded only for the Easter egg. In the last
// seconds of the countdown the warp core starts to glow inside the engineering
// hull; at zero a blinding sphere breaks out of it and lights the hull from
// within, swells until it swallows the ship and explodes: a flash, a shock
// ring, and the hull triangles fly away from the core, white-hot, then embers.
import {fetchMesh,createGL,vertexWriter} from './mesh-data.js?v=chip96';
import {tr} from './i18n.js?v=chip96';
function seeded(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647;}
// One record per triangle: its corners, its centre (pivot) and a flat normal.
export function buildFragments(mesh){
 const {positions:P,indices:I}=mesh,T=I.length/3,writer=vertexWriter(T*3),random=seeded(1701);
 for(let t=0;t<T;t++){
  const a=I[t*3]*3,b=I[t*3+1]*3,c=I[t*3+2]*3,corners=[a,b,c].map(o=>[P[o],P[o+1],P[o+2]]);
  const centre=[0,1,2].map(k=>(corners[0][k]+corners[1][k]+corners[2][k])/3);
  const u=[0,1,2].map(k=>corners[1][k]-corners[0][k]),v=[0,1,2].map(k=>corners[2][k]-corners[0][k]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;
  // info: three random numbers and the corner (0, .5, 1) for the polygon edges.
  const r=[random(),random(),random()];
  corners.forEach((p,i)=>writer.write(p,centre,n.map(x=>x/l),[...r,i/2]));
 }
 return{data:writer.buffer,count:writer.written};
}
let pending;
export function loadEnterprise(){
 return pending??=fetchMesh(new URL('../assets/models/enterprise-refit-mesh.bin',import.meta.url)).then(buildFragments)
  .catch(error=>{pending=undefined;throw error;});
}
const VERTEX=`
attribute vec3 aPos;attribute vec3 aCentre;attribute vec4 aNormal;attribute vec4 aInfo;
uniform float uBurst;uniform float uGlow;uniform vec3 uCore;uniform vec2 uTurn;uniform vec2 uScale;uniform vec2 uShift;
varying vec3 vNormal;varying vec3 vBary;varying float vGlow;varying float vHeat;
vec3 turn(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c);}
vec3 view(vec3 p){float cy=cos(uTurn.x),sy=sin(uTurn.x),cp=cos(uTurn.y),sp=sin(uTurn.y);p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy);return vec3(p.x,p.y*cp-p.z*sp,p.y*sp+p.z*cp);}
void main(){
 float r=aInfo.x,r2=aInfo.y,r3=aInfo.z,d=distance(aCentre,uCore);
 // Explosion: triangles near the warp core go first and fly fastest; all of them
 // leave the core outwards, spin, and burn up in the second half of their flight.
 float start=clamp(d*.09,0.0,.3)+r*.1,k=clamp((uBurst-start)/(1.0-start),0.0,1.0),travel=1.0-(1.0-k)*(1.0-k);
 vec3 dir=normalize((aCentre-uCore)*vec3(1.0,1.25,1.0)+(vec3(r,r2,r3)-.5)*.9+vec3(0.0,0.0,.001));
 vec3 axis=normalize(vec3(r2,r3,r)-.5+vec3(0.0,0.0,.001));
 float angle=travel*(5.0+9.0*r3)*(r>.5?1.0:-1.0),size=1.0-smoothstep(.45,1.0,k);
 vec3 p=view(aCentre+turn((aPos-aCentre)*size,axis,angle)+dir*travel*(1.2+2.8*r2)/(.6+d));
 float w=(6.0-p.z)/6.0;
 gl_Position=vec4(p.x*uScale.x+uShift.x*w,p.y*uScale.y+uShift.y*w,-p.z/4.0*w,w);
 vNormal=view(turn(aNormal.xyz,axis,angle));
 float corner=floor(aInfo.w*2.0+.5);vBary=vec3(step(corner,.5),step(.5,corner)*step(corner,1.5),step(1.5,corner));
 // Light of the core on the hull, strongest close to it.
 vGlow=uGlow*(exp(-d*d*9.0)*1.6+.12)*(1.0-k);vHeat=k;
}`;
const FRAGMENT=`
varying vec3 vNormal;varying vec3 vBary;varying float vGlow;varying float vHeat;
void main(){
 vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
 vec3 L=normalize(vec3(-.45,.65,.6));
 float light=max(0.0,dot(n,L)),fres=pow(1.0-abs(n.z),2.5),spec=pow(max(0.0,dot(reflect(-L,n),vec3(0.0,0.0,1.0))),28.0);
 vec3 c=mix(vec3(.012,.04,.13),vec3(.2,.5,.95),pow(light,1.3))+vec3(.02,.07,.16)*(n.y*.5+.5)+vec3(.38,.75,1.0)*fres*.55+vec3(.8,.94,1.0)*spec*.6;
#ifdef EDGES
 // Polygon edges, faded out where triangles get smaller than a few pixels.
 vec3 d=fwidth(vBary),e=smoothstep(vec3(0.0),d*1.1,vBary);
 c+=vec3(.4,.75,1.0)*(1.0-min(min(e.x,e.y),e.z))*(1.0-smoothstep(.12,.35,max(max(d.x,d.y),d.z)))*.22;
#endif
 c+=vec3(.82,.92,1.0)*vGlow;
 // Fragments: white-hot right after the blast, then orange embers.
 c=mix(c,vec3(1.0,.95,.82),smoothstep(0.0,.08,vHeat)*(1.0-smoothstep(.35,.6,vHeat)));
 c=mix(c,vec3(1.0,.42,.1)*(1.0-smoothstep(.75,1.0,vHeat)),smoothstep(.35,.6,vHeat));
 gl_FragColor=vec4(c,1.0);
}`;
const CORE_VERTEX=`
attribute vec3 aPos;uniform vec2 uCentre;uniform vec2 uRadius;varying vec2 vUv;
void main(){vUv=aPos.xy;gl_Position=vec4(uCentre+aPos.xy*uRadius,0.0,1.0);}`;
const CORE_FRAGMENT=`
varying vec2 vUv;uniform float uHot;uniform float uRing;
void main(){
 float r=length(vUv);vec3 c;
 if(uRing>.5){
  // Shock ring in the plane of the ship.
  c=vec3(.6,.82,1.0)*(exp(-pow((r-.93)/.03,2.0))+.3*exp(-pow((r-.85)/.1,2.0)));
 }else{
  // Sphere: a blinding white body inside a blue-white corona (quad = 3 radii).
  float q=r*3.0,body=1.0-smoothstep(.8,1.05,q),corona=exp(-max(q-1.0,0.0)*1.9)*(1.0-smoothstep(2.3,3.0,q));
  c=vec3(1.0)*body+mix(vec3(.75,.9,1.0),vec3(.3,.58,1.0),clamp((q-1.0)/2.0,0.0,1.0))*corona*.9;
 }
 c*=uHot;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}`;
// Warp core of the refit, in model units: inside the engineering hull, below the neck.
export const WARP_CORE=[0,-.22,-.05];
// Explosion over the burst (0..1, 2.8 s): the sphere breaks out and grows,
// swells over the ship, detonates at DETONATE; then flash, ring and fragments.
export const DETONATE=.42;
export function corePhase(seconds,burst){
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 // A faint pulse in the last seconds of the countdown.
 const hint=burst>0?0:ease((seconds-3.4)/1.6)*(.12+.06*Math.sin(seconds*14));
 const rise=ease(burst/.34),swell=ease((burst-.34)/(DETONATE-.34)),fade=1-ease((burst-DETONATE)/.24);
 const radius=burst<=0?.02:.03+.2*rise+1.5*swell+1.1*ease((burst-DETONATE)/.3);
 const heat=burst<=0?hint:Math.min(1.6,.5+rise*.6+swell*.9)*fade;
 const blast=Math.max(0,Math.min(1,(burst-DETONATE)/(1-DETONATE)));
 const ring=burst>DETONATE?{radius:.4+5.2*ease((burst-DETONATE)/.55),heat:1-ease((burst-DETONATE)/.55)}:null;
 return{hint,radius,heat,glow:burst<=0?hint:Math.min(1,rise+swell)*fade,blast,ring};
}
export function createEnterpriseShip(host,model,reduced=false){
 // The canvas covers the whole overlay, so the explosion is not cut off; the ship
 // is drawn at the size and place of the slot that holds it in the layout.
 const slot=document.createElement('div');slot.className='enterprise-slot';host.append(slot);
 const canvas=document.createElement('canvas');canvas.className='enterprise-ship';canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',tr('U.S.S. Enterprise NCC-1701 Refit as a blue polygon model','U.S.S. Enterprise NCC-1701 Refit als blaues Polygonmodell'));host.prepend(canvas);
 let gpu,mesh,lost=false;
 try{gpu=createGL(canvas,['aPos','aCentre','aNormal','aInfo'],VERTEX,FRAGMENT);mesh=gpu&&gpu.mesh(new Uint8Array(model.data));}catch(error){console.warn('Enterprise display:',error);gpu=null;}
 if(!gpu){canvas.remove();slot.remove();return{draw(){},dispose(){}};}
 const {gl}=gpu,lose=e=>{e.preventDefault();lost=true;};canvas.addEventListener('webglcontextlost',lose);
 const core=gpu.program(CORE_VERTEX,CORE_FRAGMENT),quad=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,1,-1,0,-1,1,0,-1,1,0,1,-1,0,1,1,0]),gl.STATIC_DRAW);
 // Same view as the vertex shader, for the core position on screen.
 const view=([x,y,z],yaw,pitch)=>{const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);const x1=x*cy+z*sy,z1=-x*sy+z*cy;return[x1,y*cp-z1*sp,y*sp+z1*cp];};
 function draw(seconds,burst=0){
  const width=canvas.clientWidth,height=canvas.clientHeight;if(lost||!width||!height)return;
  const dpr=Math.min(devicePixelRatio,2),w=Math.round(width*dpr),h=Math.round(height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const box=slot.getBoundingClientRect(),frame=canvas.getBoundingClientRect(),bw=box.width||width,bh=box.height||height;
  const scale=Math.min(bw/4.7,bh/2.8),yaw=1.03+(reduced?0:seconds*.055);
  const shiftX=(box.left+bw/2-frame.left-width/2)/(width/2),shiftY=-(box.top+bh/2-frame.top-height/2)/(height/2);
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
  gl.useProgram(gpu.main.program);mesh.bind();const u=gpu.main.uniforms;
  const phase=corePhase(seconds,reduced?0:burst);
  gl.uniform1f(u.uBurst,reduced?0:phase.blast);gl.uniform1f(u.uGlow,reduced?0:phase.glow);gl.uniform3f(u.uCore,...WARP_CORE);
  gl.uniform2f(u.uTurn,yaw,.48);gl.uniform2f(u.uScale,scale/(width/2),scale/(height/2));gl.uniform2f(u.uShift,shiftX,shiftY);
  gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  if(!reduced&&phase.heat>.01){
   // The core shines through the hull: additive, no depth test.
   const [x,y,z]=view(WARP_CORE,yaw,.48),w=(6-z)/6,sx=x*scale/w,sy=y*scale/w,c=core.uniforms;
   gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE);
   gl.useProgram(core.program);gl.bindBuffer(gl.ARRAY_BUFFER,quad);
   for(let a=1;a<4;a++)gl.disableVertexAttribArray(a);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
   const disc=(rx,ry,heat,ring)=>{gl.uniform2f(c.uCentre,sx/(width/2)+shiftX,sy/(height/2)+shiftY);gl.uniform2f(c.uRadius,rx/(width/2),ry/(height/2));gl.uniform1f(c.uHot,heat);gl.uniform1f(c.uRing,ring);gl.drawArrays(gl.TRIANGLES,0,6);};
   const r=phase.radius*scale/w*3;disc(r,r,phase.heat,0);
   if(phase.ring&&phase.ring.heat>.01){const rr=phase.ring.radius*scale/w;disc(rr,rr*Math.sin(.48),phase.ring.heat,1);}
   gl.disable(gl.BLEND);
  }
  canvas.style.opacity=String(reduced?1-burst:1-Math.max(0,(burst-.8)/.2)*.5);
 }
 return{draw,dispose(){canvas.removeEventListener('webglcontextlost',lose);gl.getExtension('WEBGL_lose_context')?.loseContext();canvas.remove();slot.remove();}};
}
