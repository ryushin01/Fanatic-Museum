// Glass brain renderer for the main stage (brain scenes and finale).
// Brain geometry: CC BY-SA 4.0, assets/models/INSTRUMENT-BRAIN-LICENSE.txt.
// Look: bioluminescent glass. An opaque dark front with a bright fresnel edge,
// veins from our own 3D gradient noise with travelling pulses, hidden layers
// shining faintly through, drifting plankton and a quarter-resolution bloom.
// Optional build-up scan (view.scan): four scan lines rise through the brain one
// after another, and each leaves a new layer below it: a point cloud, contour
// slices, a grid with the glass hull, and finally the full glass. Every moving
// front is a bright cut edge; the lines fade once the glass is complete.
// Own shaders; no libraries or third-party code. Same coordinates as the
// particle brain (both derive from assets/models/brain.glb).
const camera=`
uniform float uYaw,uPitch,uDistance,uMagnify;
uniform vec2 uScale,uShift;
vec3 turn(vec3 p){float c=cos(uYaw),s=sin(uYaw);vec3 q=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);c=cos(uPitch);s=sin(uPitch);return vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);}
// Perspective as in the particle scenes: screen = centre + xy*scale*D/(D-z), then the zoom.
vec4 project(vec3 p){float w=(uDistance-p.z)/uDistance;return vec4((p.xy*uScale-uShift*w)*uMagnify,-p.z*.3,w);}
`;
// Veins are fixed to the surface, so the noise runs once per vertex
// (cheap, and the mesh is denser than the pixels it covers).
const brainVertex=`
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute float aZone;
${camera}
varying vec3 vNormal,vLocal;
varying float vZone,vVein;
vec3 corner(vec3 c){return fract(sin(vec3(dot(c,vec3(41.3,289.1,97.7)),dot(c,vec3(163.9,57.2,211.5)),dot(c,vec3(88.4,139.6,23.8))))*31871.31)*2.0-1.0;}
float noise(vec3 p){
 vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);
 float a=dot(corner(i),f),b=dot(corner(i+vec3(1,0,0)),f-vec3(1,0,0));
 float c=dot(corner(i+vec3(0,1,0)),f-vec3(0,1,0)),d=dot(corner(i+vec3(1,1,0)),f-vec3(1,1,0));
 float e=dot(corner(i+vec3(0,0,1)),f-vec3(0,0,1)),g=dot(corner(i+vec3(1,0,1)),f-vec3(1,0,1));
 float h=dot(corner(i+vec3(0,1,1)),f-vec3(0,1,1)),k=dot(corner(i+vec3(1,1,1)),f-vec3(1,1,1));
 return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,k,u.x),u.y),u.z);
}
float ridge(vec3 p){return 1.0-abs(noise(p));}
void main(){
 vec3 q=aPosition*4.2;q+=.9*noise(aPosition*1.6+3.1);
 vVein=pow(ridge(q),22.0)+.6*pow(ridge(q*2.1+5.7),26.0);
 vec3 p=turn(aPosition);vNormal=turn(aNormal);vLocal=aPosition;vZone=aZone;gl_Position=project(p);
}
`;
const brainFragment=`
precision mediump float;
uniform float uTime,uActive,uNext,uBlend,uGain,uInner,uAlert,uScanOn;
uniform vec4 uFront;
varying vec3 vNormal,vLocal;
varying float vZone,vVein;
void main(){
 // Build-up scan fronts (model height): x points (own pass), y slices, z grid
 // and hull, w glass. Nothing of the surface exists above the slice front.
 float y=vLocal.y;
 if(uScanOn>.5&&y>uFront.y)discard;
 vec3 n=normalize(vNormal);
 float rim=pow(1.0-abs(n.z),2.4),light=max(0.0,dot(n,normalize(vec3(-.4,.75,1.0))));
 // Pulses run along the veins from the frontal to the occipital lobe.
 float wave=.5+.5*sin(uTime*2.4+vLocal.z*6.0-vLocal.y*2.0);
 float pulse=.3+1.3*wave*wave*wave;
 vec3 navy=vec3(.01,.03,.085),deep=vec3(.03,.16,.55),ice=vec3(.14,.68,1.0),glow=vec3(.62,.93,1.0),red=mix(vec3(1.0,38.0/255.0,62.0/255.0),vec3(1.0,0.0,0.0),uAlert),rose=mix(vec3(1.0,.45,.6),vec3(1.0,.15,.1),uAlert);
 // Front surface: dark glass with a bright fresnel edge and glowing veins.
 vec3 front=navy+deep*light*.15+ice*rim*.8+glow*vVein*pulse*.8;
 vec3 frontHot=navy*.6+red*rim*.8+mix(red,rose,.3)*vVein*pulse*1.1+red*light*.12;
 // Hidden layers shine faintly through the glass.
 vec3 inner=ice*rim*.012+glow*vVein*pulse*.045;
 vec3 innerHot=red*rim*.015+red*vVein*pulse*.04;
 // The active skill region warms through a dim moment, never through violet.
 float hot=(1.0-step(.4,abs(vZone-uActive)))*(1.0-uBlend)+(1.0-step(.4,abs(vZone-uNext)))*uBlend;
 // T800 alert: the whole brain glows in pure red.
 hot=max(hot,uAlert);
 vec3 color=(mix(front,inner,uInner)*(1.0-smoothstep(0.0,.5,hot))+mix(frontHot,innerHot,uInner)*smoothstep(.5,1.0,hot))*uGain;
 if(uScanOn>.5){
  float f=fract(y*18.0),slice=smoothstep(.13,0.0,min(f,1.0-f));
  float m=fract(atan(vLocal.x,vLocal.z)*5.73),meridian=smoothstep(.09,0.0,min(m,1.0-m));
  vec3 e=vec3(y)-uFront.yzw;e=exp(-e*e*3000.0);
  float grid=step(y,uFront.z),settle=exp(-max(0.0,uFront.w-y)*3.0);
  vec3 holo=vec3(.3,.8,1.0)*((slice*.5+(meridian*.36+rim*.26)*grid)*settle+1.1*(e.x+e.y+e.z));
  // Above the glass front only the light lines exist (the far side shows through).
  if(y>uFront.w){holo*=uGain*(uInner>.5?.3:1.0);gl_FragColor=vec4(holo,max(holo.r,max(holo.g,holo.b)));return;}
  color+=holo*uGain*(uInner>.5?.15:1.0);
 }
 gl_FragColor=vec4(color,uInner>.5?max(color.r,max(color.g,color.b)):1.0);
}`;
const planktonVertex=`
attribute vec4 aSeed;
${camera}
uniform float uTime,uPoint;
varying float vGlow,vHue;
void main(){
 float s=aSeed.w;vec3 p=aSeed.xyz;
 p.y=mod(p.y+1.35+uTime*(.025+.035*fract(s*13.0)),2.7)-1.35;
 p.x+=sin(uTime*.4+s*25.0)*.05;p.z+=cos(uTime*.35+s*17.0)*.05;
 vec3 q=turn(p);gl_Position=project(q);
 vGlow=smoothstep(1.35,1.05,abs(p.y))*(.3+.7*pow(.5+.5*sin(uTime*(1.1+2.0*fract(s*7.0))+s*40.0),3.0));
 vHue=fract(s*3.7);gl_PointSize=uPoint*(.8+1.4*fract(s*5.3))*(1.0+q.z*.15);
}`;
const planktonFragment=`
precision mediump float;
uniform float uGain;
varying float vGlow,vHue;
void main(){
 float a=smoothstep(.5,0.0,length(gl_PointCoord-.5));a*=a;
 vec3 c=vHue<.72?vec3(.4,.9,1.0):vHue<.9?vec3(.45,1.0,.75):vec3(1.0,.45,.65);
 c*=a*vGlow*uGain;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}`;
// Point cloud of the first scan pass: flares at its front, fades into the glass.
const dotsVertex=`
attribute vec3 aPosition;
${camera}
uniform vec4 uFront;
uniform float uPoint;
varying float vGlow;
void main(){
 vec3 p=turn(aPosition);gl_Position=project(p);
 float d=aPosition.y-uFront.x,flare=exp(-d*d*400.0);
 vGlow=step(d,0.0)*(.35+1.8*flare)*exp(-max(0.0,uFront.w-aPosition.y)*5.0)*(.45+.55*clamp((p.z+1.2)/2.4,0.0,1.0));
 gl_PointSize=uPoint*(.9+1.2*flare);
}`;
const dotsFragment=`
precision mediump float;
uniform float uGain;
varying float vGlow;
void main(){
 float a=smoothstep(.5,.1,length(gl_PointCoord-.5));vec3 c=vec3(.45,.9,1.0)*a*vGlow*uGain;
 gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}`;
const screenVertex=`
attribute vec2 aCorner;
varying vec2 vUv;
void main(){vUv=aCorner*.5+.5;gl_Position=vec4(aCorner,0.0,1.0);}`;
// Separable Gaussian (9 taps folded into 5 bilinear reads).
const blurFragment=`
precision mediump float;
uniform sampler2D uImage;
uniform vec2 uStep;
varying vec2 vUv;
void main(){
 vec4 c=texture2D(uImage,vUv)*.227;
 c+=(texture2D(uImage,vUv+uStep*1.385)+texture2D(uImage,vUv-uStep*1.385))*.316;
 c+=(texture2D(uImage,vUv+uStep*3.231)+texture2D(uImage,vUv-uStep*3.231))*.07;
 gl_FragColor=c;
}`;
// Bloom is added on top; it fades out before the canvas edge so the halo
// never shows a hard border.
const glowFragment=`
precision mediump float;
uniform sampler2D uImage;
uniform float uStrength;
varying vec2 vUv;
void main(){
 vec2 e=smoothstep(0.0,.1,vUv)*smoothstep(0.0,.1,1.0-vUv);
 vec3 c=texture2D(uImage,vUv).rgb*uStrength*e.x*e.y;
 gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}`;
const PLANKTON=120,DOT_STEP=9,ZONES=['frontal','parietal','temporal','occipital','cerebellar','core'];
export {ZONES};
// Rounder surface without a bigger download: an edge gets a new vertex on the
// cubic curve its two end normals describe (curved point-normal triangles), and
// its triangles are split along it. Shared edges share the new vertex, so the
// surface stays closed; silhouettes and folds turn from facets into curves.
// maxEdge 0 splits every edge (each triangle becomes four); otherwise only edges
// longer than maxEdge are split, with the matching two- or three-way split for
// triangles that have one or two of them. New vertices are appended, so the
// original ones stay first. Runs in slices so the intro does not stutter.
const slice=()=>new Promise(r=>setTimeout(r,0));
export async function refineMesh(mesh,{maxEdge=0,budget=12}={}){
 const {positions:P,normals:N,zones:Z,indices:I}=mesh,n=P.length/3,T=I.length/3,limit2=maxEdge*maxEdge;
 const edges=new Map(),order=[];let clock=performance.now();
 const pause=async()=>{if(performance.now()-clock>budget){await slice();clock=performance.now();}};
 const long=(a,b)=>{if(!maxEdge)return true;const dx=P[b*3]-P[a*3],dy=P[b*3+1]-P[a*3+1],dz=P[b*3+2]-P[a*3+2];return dx*dx+dy*dy+dz*dz>limit2;};
 for(let t=0;t<T;t++){
  for(let k=0;k<3;k++){const a=I[t*3+k],b=I[t*3+(k+1)%3],key=a<b?a*n+b:b*n+a;if(!edges.has(key)&&long(a,b)){edges.set(key,n+order.length/2);order.push(a<b?a:b,a<b?b:a);}}
  if((t&4095)===0)await pause();
 }
 const E=order.length/2,positions=new Float32Array((n+E)*3),normals=new Int8Array((n+E)*3),zones=new Uint8Array(n+E);
 positions.set(P);normals.set(N);zones.set(Z);
 for(let e=0;e<E;e++){
  const a=order[e*2],b=order[e*2+1],o=(n+e)*3;
  const n1x=N[a*3]/127,n1y=N[a*3+1]/127,n1z=N[a*3+2]/127,n2x=N[b*3]/127,n2y=N[b*3+1]/127,n2z=N[b*3+2]/127;
  const dx=P[b*3]-P[a*3],dy=P[b*3+1]-P[a*3+1],dz=P[b*3+2]-P[a*3+2],len2=dx*dx+dy*dy+dz*dz||1e-12;
  // Bezier edge midpoint: (P1+P2)/2 - (w12*N1 + w21*N2)/8, limited to a quarter edge.
  const w12=dx*n1x+dy*n1y+dz*n1z,w21=-(dx*n2x+dy*n2y+dz*n2z);
  let ox=-(w12*n1x+w21*n2x)/8,oy=-(w12*n1y+w21*n2y)/8,oz=-(w12*n1z+w21*n2z)/8;
  const cap=.25*Math.sqrt(len2),ol=Math.hypot(ox,oy,oz);if(ol>cap){ox*=cap/ol;oy*=cap/ol;oz*=cap/ol;}
  positions[o]=(P[a*3]+P[b*3])/2+ox;positions[o+1]=(P[a*3+1]+P[b*3+1])/2+oy;positions[o+2]=(P[a*3+2]+P[b*3+2])/2+oz;
  // Quadratic normal at the midpoint: (N1 + 2*N110 + N2)/4.
  const v=2*(dx*(n1x+n2x)+dy*(n1y+n2y)+dz*(n1z+n2z))/len2;
  let hx=n1x+n2x-v*dx,hy=n1y+n2y-v*dy,hz=n1z+n2z-v*dz;const hl=Math.hypot(hx,hy,hz)||1;hx/=hl;hy/=hl;hz/=hl;
  const mx=n1x+2*hx+n2x,my=n1y+2*hy+n2y,mz=n1z+2*hz+n2z,ml=Math.hypot(mx,my,mz)||1;
  normals[o]=Math.round(mx/ml*127);normals[o+1]=Math.round(my/ml*127);normals[o+2]=Math.round(mz/ml*127);
  zones[n+e]=Z[a];
  if((e&8191)===0)await pause();
 }
 // Split every triangle by the number of its split edges (0 to 3), keeping the winding.
 const mid=(a,b)=>edges.get(a<b?a*n+b:b*n+a)??-1,v=[0,0,0],m=[0,0,0],out=new Uint32Array(T*12);let w=0;
 const put=(...ids)=>{for(const id of ids)out[w++]=id;};
 for(let t=0;t<T;t++){
  v[0]=I[t*3];v[1]=I[t*3+1];v[2]=I[t*3+2];m[0]=mid(v[0],v[1]);m[1]=mid(v[1],v[2]);m[2]=mid(v[2],v[0]);
  const count=(m[0]>=0)+(m[1]>=0)+(m[2]>=0);
  if(count===0)put(v[0],v[1],v[2]);
  else if(count===3)put(v[0],m[0],m[2],m[0],v[1],m[1],m[2],m[1],v[2],m[0],m[1],m[2]);
  else if(count===1){const k=m.findIndex(x=>x>=0);put(v[k],m[k],v[(k+2)%3],m[k],v[(k+1)%3],v[(k+2)%3]);}
  else{const k=m.findIndex(x=>x<0),v0=v[k],v1=v[(k+1)%3],v2=v[(k+2)%3],m1=m[(k+1)%3],m2=m[(k+2)%3];put(m1,v2,m2,v0,v1,m1,v0,m1,m2);}
  if((t&4095)===0)await pause();
 }
 return{positions,normals,zones,indices:out.slice(0,w)};
}
// One full refinement, then a second one for the long edges that are still
// visible as facets when the camera flies into the brain.
export async function roundBrain(mesh){
 const once=await refineMesh(mesh),twice=await refineMesh(once,{maxEdge:.04});
 return{...twice,coarse:{vertices:mesh.positions.length/3,indices:mesh.indices}};
}
let brainPromise;
export function loadBrainMesh(){
 return brainPromise??=Promise.all([
  fetch(new URL('../assets/models/instrument-brain.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Brain metadata unavailable');return r.json();}),
  fetch(new URL('../assets/models/instrument-brain.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('Brain mesh unavailable');return r.arrayBuffer();})
 ]).then(([m,b])=>{
  const n=m.vertices,expected=n*10+m.indices*4;if(b.byteLength!==expected)throw Error('Invalid brain mesh');
  const positions=new Int16Array(b,0,n*3);
  return roundBrain({positions:Float32Array.from(positions,x=>x/m.positionScale),normals:new Int8Array(b,n*6,n*3),zones:new Uint8Array(b,n*9,n),indices:new Uint32Array(b,n*10,m.indices)});
 });
}
// Plankton seeds: fixed, so every visit shows the same drifting field.
function planktonSeeds(){
 let state=1701;const random=()=>(state=(state*16807)%2147483647)/2147483647;
 const seeds=new Float32Array(PLANKTON*4);
 for(let i=0;i<PLANKTON;i++){
  const u=random()*2-1,a=random()*Math.PI*2,r=.35+Math.pow(random(),.6)*1.05,s=Math.sqrt(1-u*u);
  seeds.set([Math.cos(a)*s*r*1.05,u*r,Math.sin(a)*s*r*1.15,random()],i*4);
 }
 return seeds;
}
const nextFrame=()=>new Promise(r=>setTimeout(r,16));
// Resolves to a renderer, or null when WebGL is unavailable. Shaders compile in
// the background where the browser supports it, so the page does not stall.
export async function createGlassBrain(canvas,mesh,{dprCap=1.5}={}){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,powerPreference:'low-power',premultipliedAlpha:true});
 if(!gl||!gl.getExtension('OES_element_index_uint'))return null;
 const parallel=gl.getExtension('KHR_parallel_shader_compile');
 const shaders=[],programs=[],buffers=[];
 function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);shaders.push(sh);return sh;}
 // Fixed attribute slots let the passes share state without vertex array objects.
 function program(vertex,fragment,attributes){
  const p=gl.createProgram();programs.push(p);const v=shader(gl.VERTEX_SHADER,vertex),f=shader(gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(p,v);gl.attachShader(p,f);attributes.forEach((name,slot)=>gl.bindAttribLocation(p,slot,name));gl.linkProgram(p);
  return {p,v,f};
 }
 const sources=[[brainVertex,brainFragment,['aPosition','aNormal','aZone']],[planktonVertex,planktonFragment,['aSeed']],[screenVertex,blurFragment,['aCorner']],[screenVertex,glowFragment,['aCorner']],[dotsVertex,dotsFragment,['aPosition']]];
 const linked=sources.map(s=>program(...s));
 if(parallel)while(!linked.every(l=>gl.getProgramParameter(l.p,parallel.COMPLETION_STATUS_KHR)))await nextFrame();
 for(const l of linked)if(!gl.getProgramParameter(l.p,gl.LINK_STATUS)){
  console.warn('Glass brain shader',gl.getShaderInfoLog(l.v)||gl.getShaderInfoLog(l.f)||gl.getProgramInfoLog(l.p));
  shaders.forEach(s=>gl.deleteShader(s));programs.forEach(p=>gl.deleteProgram(p));return null;
 }
 const names=p=>Object.fromEntries(Array.from({length:gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(p,i).name).map(k=>[k,gl.getUniformLocation(p,k)]));
 const [brain,plankton,blur,glow,dots]=linked.map(l=>({p:l.p,u:names(l.p)}));
 function buffer(target,data){const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
 const original=mesh.coarse?mesh.positions.subarray(0,mesh.coarse.vertices*3):mesh.positions;
 const geometry={position:buffer(gl.ARRAY_BUFFER,mesh.positions),normal:buffer(gl.ARRAY_BUFFER,mesh.normals),zone:buffer(gl.ARRAY_BUFFER,mesh.zones),
  seeds:buffer(gl.ARRAY_BUFFER,planktonSeeds()),corner:buffer(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3])),
  dots:buffer(gl.ARRAY_BUFFER,original.filter((_,i)=>Math.floor(i/3)%DOT_STEP===0))};
 const dotCount=Math.ceil(original.length/3/DOT_STEP);
 // Fine triangles for the full-resolution image, the original ones for the quarter-size bloom.
 const fine={index:buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices),count:mesh.indices.length};
 const coarse=mesh.coarse?{index:buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.coarse.indices),count:mesh.coarse.indices.length}:fine;
 const brainLayout=[[geometry.position,3,gl.FLOAT],[geometry.normal,3,gl.BYTE,true],[geometry.zone,1,gl.UNSIGNED_BYTE]];
 function use(prog,layout){
  gl.useProgram(prog.p);
  for(let slot=0;slot<3;slot++){
   const a=layout[slot];if(!a){gl.disableVertexAttribArray(slot);continue;}
   gl.bindBuffer(gl.ARRAY_BUFFER,a[0]);gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,a[1],a[2],!!a[3],0,0);
  }
  return prog.u;
 }
 // Quarter-resolution ping-pong targets for the bloom; the first has depth.
 const targets=[];let bloomOk=true;
 function makeTarget(w,h,withDepth){
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  const framebuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  let depth=null;
  if(withDepth){depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);}
  const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return {texture,framebuffer,depth,w,h,complete};
 }
 function releaseTargets(){for(const t of targets.splice(0)){gl.deleteTexture(t.texture);gl.deleteFramebuffer(t.framebuffer);if(t.depth)gl.deleteRenderbuffer(t.depth);}}
 function ensureTargets(){
  const w=Math.max(8,Math.round(canvas.width/4)),h=Math.max(8,Math.round(canvas.height/4));
  if(targets.length&&targets[0].w===w&&targets[0].h===h)return;
  releaseTargets();targets.push(makeTarget(w,h,true),makeTarget(w,h,false));
  if(!targets.every(t=>t.complete)){releaseTargets();bloomOk=false;}
 }
 gl.blendFunc(gl.ONE,gl.ONE);gl.clearColor(0,0,0,0);
 let lost=false;const lostHandler=e=>{e.preventDefault();lost=true;};canvas.addEventListener('webglcontextlost',lostHandler);
 function setView(u,view,gain,point,active,blend){
  gl.uniform1f(u.uYaw,view.yaw);gl.uniform1f(u.uPitch,view.pitch||0);gl.uniform1f(u.uDistance,view.distance);gl.uniform1f(u.uMagnify,view.magnify||1);
  gl.uniform2f(u.uScale,view.scale[0],view.scale[1]);gl.uniform2f(u.uShift,view.shift?.[0]||0,view.shift?.[1]||0);
  gl.uniform1f(u.uTime,view.time);gl.uniform1f(u.uGain,gain);
  if(u.uPoint)gl.uniform1f(u.uPoint,point);
  if(u.uActive){gl.uniform1f(u.uActive,active);gl.uniform1f(u.uNext,active<0?-10:(active+1)%6);gl.uniform1f(u.uBlend,blend);gl.uniform1f(u.uAlert,view.alert||0);}
  if(u.uFront){const f=view.scan||[9,9,9,9];gl.uniform4f(u.uFront,f[0],f[1],f[2],f[3]);}
  if(u.uScanOn)gl.uniform1f(u.uScanOn,view.scan?1:0);
 }
 function scene(view,gain,point,{index,count}=fine){
  const phase=(view.time/3.8)%6,zone=Math.floor(phase),x=Math.min(1,Math.max(0,(phase-zone-.7)/.3));
  const active=view.zones?zone:-10,blend=view.zones?x*x*(3-2*x):0;
  let u=use(brain,brainLayout);setView(u,view,gain,point,active,blend);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
  // Front surface opaque, then only the hidden layers behind it, added faintly.
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);gl.disable(gl.BLEND);
  gl.uniform1f(u.uInner,0);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
  gl.depthMask(false);gl.depthFunc(gl.GREATER);gl.enable(gl.BLEND);
  gl.uniform1f(u.uInner,1);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
  // While the scan builds the brain, the point cloud replaces the plankton.
  if(view.scan){u=use(dots,[[geometry.dots,3,gl.FLOAT]]);setView(u,view,gain,point*.75,active,blend);gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.POINTS,0,dotCount);gl.enable(gl.DEPTH_TEST);}
  if(!view.scan||view.scan[3]>-5){u=use(plankton,[[geometry.seeds,4,gl.FLOAT]]);setView(u,view,gain,point,active,blend);
  gl.depthFunc(gl.LESS);gl.drawArrays(gl.POINTS,0,PLANKTON);}
  gl.disable(gl.DEPTH_TEST);gl.depthMask(true);
  return view.zones?zone:-1;
 }
 function pass(prog,source,target,set){
  gl.bindFramebuffer(gl.FRAMEBUFFER,target?.framebuffer??null);
  if(target){gl.viewport(0,0,target.w,target.h);gl.clear(gl.COLOR_BUFFER_BIT);}else gl.viewport(0,0,canvas.width,canvas.height);
  const u=use(prog,[[geometry.corner,2,gl.FLOAT]]);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,source.texture);gl.uniform1i(u.uImage,0);set(u);
  gl.drawArrays(gl.TRIANGLES,0,3);
 }
 // view: {time, yaw, pitch, distance, scale:[x,y] in clip units per model unit,
 // shift:[x,y], magnify, zones, point, gain, bloom, alert, scan ([points, slices,
 // grid, glass] fronts as model heights; omit for the whole brain)}.
 // Returns the active zone or -1.
 function draw(view){
  if(lost)return -1;
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight),dpr=Math.min(devicePixelRatio||1,dprCap);
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
  const point=dpr*2.2*(view.point||1);
  if(bloomOk)ensureTargets();
  // 1. Low-resolution copy of the scene, blurred twice for a wide, soft halo.
  if(bloomOk){
   const [a,b]=targets;gl.bindFramebuffer(gl.FRAMEBUFFER,a.framebuffer);gl.viewport(0,0,a.w,a.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   scene(view,.9*(view.gain??1),point*.8,coarse);
   for(const spread of [1,2.2]){
    pass(blur,a,b,u=>gl.uniform2f(u.uStep,spread/a.w,0));
    pass(blur,b,a,u=>gl.uniform2f(u.uStep,0,spread/a.h));
   }
  }
  // 2. Full-resolution glass brain, then the halo on top.
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const zone=scene(view,view.gain??1,point);
  if(bloomOk)pass(glow,targets[0],null,u=>gl.uniform1f(u.uStrength,view.bloom??1));
  return zone;
 }
 function clear(){if(lost)return;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);}
 return {draw,clear,get bloom(){return bloomOk;},get lost(){return lost;},
  dispose(){canvas.removeEventListener('webglcontextlost',lostHandler);releaseTargets();buffers.forEach(b=>gl.deleteBuffer(b));shaders.forEach(s=>gl.deleteShader(s));programs.forEach(p=>gl.deleteProgram(p));}};
}
