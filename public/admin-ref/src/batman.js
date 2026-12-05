// Bat signal (easter egg): the original "Batman Logo" mesh by Mormont (CC BY 4.0,
// see assets/models/LICENSES.txt) as glass polygons in WebGL. Every triangle of
// the original front face becomes a thin shard with the model's own thickness.
// The shards fly in largest first, so the emblem resolves from coarse to fine
// along the original adaptive triangulation; each one flashes as it locks in.
// Once a shard sits in place its edges fade out, so the assembled emblem is one
// flat, seamless surface. A shock ring runs out, a light streak sweeps over the
// surface, then the emblem bursts from the centre outwards and assembles again.
// Own code.
import {fetchMesh,createGL,vertexWriter} from './mesh-data.js?v=chip96';
import {tr} from './i18n.js?v=chip96';
export const LOOP=14,ASSEMBLE=3.45,BURST=11;
const clamp=x=>Math.max(0,Math.min(1,x)),easeOut=x=>1-(1-clamp(x))**3,easeIn=x=>clamp(x)**3;
// Timing of one shard; the vertex shader uses the same formulas.
export function shardTiming(rank,random,radius){return{delay:.12+rank*1.75+random*.25,burst:BURST+radius*.35+random*.2};}
export function shardProgress(t,timing){
 const k=easeOut((t-timing.delay)/1.3),kb=easeIn((t-timing.burst)/1.1),appear=clamp((t-timing.delay)/.35);
 return{k,kb,scale:appear*(1-kb)};
}
function seeded(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647;}
// Shards from the front triangulation: front and back face per triangle plus the
// original side walls along the outline (edges used by one triangle only).
export function buildShards(mesh){
 const {positions:P,indices:I,extrude}=mesh,T=I.length/3,half=extrude/2,random=seeded(1939);
 const edgeUse=new Map(),key=(a,b)=>a<b?a*65536+b:b*65536+a;
 for(let t=0;t<T;t++)for(let k=0;k<3;k++){const e=key(I[t*3+k],I[t*3+(k+1)%3]);edgeUse.set(e,(edgeUse.get(e)??0)+1);}
 let walls=0;for(const n of edgeUse.values())if(n===1)walls++;
 const area=new Float64Array(T);let maxArea=0,minArea=Infinity;
 for(let t=0;t<T;t++){const a=I[t*3]*3,b=I[t*3+1]*3,c=I[t*3+2]*3;area[t]=Math.abs((P[b]-P[a])*(P[c+1]-P[a+1])-(P[c]-P[a])*(P[b+1]-P[a+1]))/2;maxArea=Math.max(maxArea,area[t]);if(area[t]>0)minArea=Math.min(minArea,area[t]);}
 const span=Math.log(maxArea/minArea)||1,writer=vertexWriter(T*6+walls*6),shards=[];
 for(let t=0;t<T;t++){
  let ids=[I[t*3],I[t*3+1],I[t*3+2]];const p=ids.map(i=>[P[i*3],P[i*3+1]]);
  // Counter-clockwise seen from the front.
  if((p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[2][0]-p[0][0])*(p[1][1]-p[0][1])<0){ids=[ids[0],ids[2],ids[1]];p.splice(0,3,p[0],p[2],p[1]);}
  const c=[(p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3,0],rank=clamp(Math.log(maxArea/Math.max(area[t],minArea))/span),r=random();
  shards.push({centre:c,rank,random:r,area:area[t]});
  const local=(q,z)=>[q[0]-c[0],q[1]-c[1],z],corner=[[1,0],[0,1],[0,0]];
  for(let k=0;k<3;k++)writer.write(local(p[k],half),c,[0,0,1],[...corner[k],r,rank]);
  for(const k of [0,2,1])writer.write(local(p[k],-half),c,[0,0,-1],[...corner[k],r,rank]);
  for(let k=0;k<3;k++){
   const a=ids[k],b=ids[(k+1)%3];if(edgeUse.get(key(a,b))!==1)continue;
   const pa=p[k],pb=p[(k+1)%3],dx=pb[0]-pa[0],dy=pb[1]-pa[1],l=Math.hypot(dx,dy)||1,n=[dy/l,-dx/l,0];
   for(const [q,z] of [[pa,half],[pa,-half],[pb,half],[pb,half],[pa,-half],[pb,-half]])writer.write(local(q,z),c,n,[0,0,r,rank]);
  }
 }
 return{data:writer.buffer,count:writer.written,shards,walls};
}
const VERTEX=`
attribute vec3 aPos;attribute vec3 aCentre;attribute vec4 aNormal;attribute vec4 aInfo;
uniform float uTime;uniform vec2 uTurn;uniform vec2 uScale;uniform float uSweep;
varying vec3 vNormal;varying vec3 vBary;varying float vFlash;varying float vSweep;varying float vFace;varying float vHeat;varying float vSolid;
float hash(float n){return fract(sin(n)*43758.5453);}
vec3 turn(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c);}
float easeOut(float x){x=clamp(x,0.0,1.0);return 1.0-pow(1.0-x,3.0);}
float easeIn(float x){x=clamp(x,0.0,1.0);return x*x*x;}
vec3 view(vec3 p){float cy=cos(uTurn.x),sy=sin(uTurn.x),cp=cos(uTurn.y),sp=sin(uTurn.y);p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy);return vec3(p.x,p.y*cp-p.z*sp,p.y*sp+p.z*cp);}
void main(){
 float r=aInfo.z,rank=aInfo.w,seed=dot(aCentre.xy,vec2(12.9898,78.233))+r*7.13;
 float r2=hash(seed),r3=hash(seed+1.7),r4=hash(seed+3.1),radius=length(aCentre.xy);
 float delay=.12+rank*1.75+r*.25,burst=${BURST.toFixed(1)}+radius*.35+r*.2;
 float k=easeOut((uTime-delay)/1.3),kb=easeIn((uTime-burst)/1.1),appear=clamp((uTime-delay)/.35,0.0,1.0);
 float dir=atan(aCentre.y,aCentre.x*.6),a1=dir+(r2-.5)*1.2,d1=1.4+r3*1.4,a2=dir+(r4-.5)*1.4,d2=1.3+r2*1.6;
 vec3 from=vec3(cos(a1)*d1*1.35,sin(a1)*d1,(r4-.5)*3.0),to=vec3(cos(a2)*d2*1.35,sin(a2)*d2,(r3-.5)*3.0);
 vec3 axis=normalize(vec3(r2-.5,r3-.5,r4-.5)+vec3(0.0,0.0,.001));
 float spin=(r>.5?1.0:-1.0)*(4.0+5.0*r3),angle=spin*(1.0-k)-spin*.6*kb;
 vec3 p=view(aCentre+turn(aPos*appear*(1.0-kb),axis,angle)+from*(1.0-k)+to*kb);
 float w=(6.0-p.z)/6.0;
 gl_Position=vec4(p.x*uScale.x,p.y*uScale.y,-p.z/3.0*w,w);
 vNormal=view(turn(aNormal.xyz,axis,angle));vBary=vec3(aInfo.xy,1.0-aInfo.x-aInfo.y);
 vFlash=exp(-pow((uTime-delay-1.25)/.22,2.0))*step(uTime,burst);
 // Settled: from just after the lock-in until the burst; edges and per-shard
 // variation vanish, so the assembled emblem reads as one surface.
 vSolid=clamp((uTime-delay-1.2)/.5,0.0,1.0)*(1.0-clamp((uTime-burst+.25)/.25,0.0,1.0));
 vSweep=exp(-pow((aCentre.x+aPos.x-uSweep)/.16,2.0))*mix(.6+.4*r,.8,vSolid)*k*(1.0-kb);
 vFace=abs(aNormal.z);vHeat=kb;
}`;
const FRAGMENT=`
varying vec3 vNormal;varying vec3 vBary;varying float vFlash;varying float vSweep;varying float vFace;varying float vHeat;varying float vSolid;
void main(){
 vec3 n=normalize(vNormal),L=normalize(vec3(-.35,.55,.75));
 float light=max(0.0,dot(n,L)),fres=pow(1.0-abs(n.z),2.0),spec=pow(max(0.0,dot(reflect(-L,n),vec3(0.0,0.0,1.0))),24.0);
 vec3 c=mix(vec3(.015,.07,.18),vec3(.1,.36,.78),light)+vec3(.25,.6,1.0)*fres*.55+vec3(.7,.9,1.0)*spec*.45;
 float wire=0.0;
#ifdef EDGES
 vec3 e=smoothstep(vec3(0.0),fwidth(vBary)*1.2,vBary);wire=(1.0-min(min(e.x,e.y),e.z))*step(.5,vFace)*(1.0-vSolid);
#endif
 c+=vec3(.45,.8,1.0)*wire*(.18+.9*vSweep+1.3*vFlash);
 c+=vec3(.55,.85,1.0)*(vSweep*.4*vFace+vFlash*.35);
 c=mix(c,vec3(.3,.66,1.0)*(.45+.65*light),(1.0-vFace)*.85);
 c+=vec3(.45,.3,1.0)*vHeat*.45;
 gl_FragColor=vec4(c,1.0);
}`;
// Halo and shock ring behind the emblem, in screen space.
const HALO_VERTEX='attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos;gl_Position=vec4(aPos,.999,1.0);}';
const HALO_FRAGMENT=`
varying vec2 vUv;uniform vec2 uHalf;uniform float uSize;uniform float uRing;uniform float uSolid;
void main(){
 float d=length(vUv*uHalf/vec2(uSize*1.15,uSize*.5));
 float halo=exp(-d*d*.9)*(.1+.14*uSolid),ring=0.0;
 if(uRing>0.0&&uRing<1.2)ring=exp(-pow((d-.35-uRing*2.0)/.025,2.0))*(1.0-uRing/1.2)*.55;
 gl_FragColor=vec4(vec3(.08,.43,1.0)*halo+vec3(.56,.86,1.0)*ring,clamp(halo+ring,0.0,1.0));
}`;
let asset;
function load(){
 return asset??=fetchMesh(new URL('../assets/models/batman-logo-mesh.bin',import.meta.url)).then(buildShards)
  .catch(e=>{asset=undefined;throw e;});
}
export function prepareBatman(){
 const details=document.querySelector('.batman-protocol');if(!details)return;
 const content=details.querySelector('.egg-content'),canvas=document.createElement('canvas');
 canvas.className='batman-emblem';canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',tr('Batman logo made of glass polygons: the original triangles fly in, from large to fine, and merge into a smooth surface, a streak of light passes over it, then the logo shatters and reassembles','Batman-Logo aus Glaspolygonen: Die Original-Dreiecke fliegen heran, von groß nach fein, und fügen sich zu einer glatten Fläche, ein Lichtstreif wandert darüber, dann zerspringt das Logo und setzt sich neu zusammen'));
 content.querySelector('.egg-kicker').after(canvas);
 const status=document.createElement('small');status.className='batman-status';status.setAttribute('role','status');canvas.after(status);
 const close=document.createElement('button');close.className='batman-close';close.textContent='×';close.setAttribute('aria-label',tr('Close window','Fenster schließen'));content.prepend(close);
 close.addEventListener('click',()=>details.querySelector('summary').click());
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,generation=0,scene=null,start=0,lost=false;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;cancelAnimationFrame(frame);status.textContent='SIGNAL OFFLINE';});
 function setup(model){
  if(scene)return scene;
  const gpu=createGL(canvas,['aPos','aCentre','aNormal','aInfo'],VERTEX,FRAGMENT);if(!gpu)throw new Error('WebGL unavailable');
  const {gl}=gpu,mesh=gpu.mesh(new Uint8Array(model.data)),halo=gpu.program(HALO_VERTEX,HALO_FRAGMENT),quad=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  return scene={gl,gpu,mesh,halo,quad};
 }
 function render(t){
  const {gl,gpu,mesh,halo,quad}=scene,dpr=Math.min(devicePixelRatio,2),width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  const w=Math.round(width*dpr),h=Math.round(height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const size=Math.min(width*.4,height*.8),solid=Math.min(easeOut((t-ASSEMBLE)/.5),1-easeOut((t-BURST)/.25));
  // Halo and shock ring.
  gl.useProgram(halo.program);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  for(const slot of [1,2,3])gl.disableVertexAttribArray(slot);
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const hu=halo.uniforms;gl.uniform2f(hu.uHalf,width/2,height/2);gl.uniform1f(hu.uSize,size);gl.uniform1f(hu.uRing,t-ASSEMBLE);gl.uniform1f(hu.uSolid,Math.max(0,solid));
  gl.drawArrays(gl.TRIANGLES,0,6);
  // Shards.
  gl.useProgram(gpu.main.program);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);gl.enable(gl.CULL_FACE);
  mesh.bind();const u=gpu.main.uniforms;
  gl.uniform1f(u.uTime,t);gl.uniform2f(u.uTurn,.5*Math.sin(t*.42),-.1+.07*Math.sin(t*.31));gl.uniform2f(u.uScale,size/(width/2),size/(height/2));
  gl.uniform1f(u.uSweep,-1.5+((t/4.2)%1)*3);
  gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  canvas.dataset.renderState='ready';
 }
 function draw(now){
  frame=0;if(!details.open||lost)return;
  if(!document.hidden)render(reduced.matches?6:((now-start)/1000)%LOOP);
  if(!reduced.matches)frame=requestAnimationFrame(draw);
 }
 details.addEventListener('toggle',async()=>{
  const token=++generation;cancelAnimationFrame(frame);frame=0;
  if(!details.open)return;
  status.textContent='LOADING / BAT SIGNAL';
  try{const model=await load();if(token!==generation||!details.open)return;setup(model);status.textContent='BAT SIGNAL / ONLINE';start=performance.now();draw(start);}
  catch{if(token===generation)status.textContent='SIGNAL OFFLINE';}
 });
 window.addEventListener('pagehide',()=>{generation++;cancelAnimationFrame(frame);},{once:true});
 window.addEventListener('resize',()=>{if(details.open&&scene&&reduced.matches)draw(performance.now());});
}
