// Neurons for the deep-dive scenes (prototype). Translucent blue cells with a
// violet nucleus, branching dendrites that taper to glowing tips, and organic
// axons. Red impulses run along the axons, jump from node to node (saltatory
// conduction), light up the synapse and make the receiving cell glow. A depth of field keeps the focus plane sharp and blurs near and
// far cells; a bloom lets the light spill. Own geometry, math and shaders;
// WebGL 1, no libraries.
const TRAVEL=1.6;
const meshVertex=`
attribute vec3 aPosition,aNormal;
attribute vec4 aInfo;
uniform mat4 uView,uProj;
uniform float uTime;
varying vec3 vNormal,vView;
varying vec4 vInfo;
varying float vDepth,vU,vUq;
void main(){
 vec4 p=uView*vec4(aPosition,1.0);
 vView=-p.xyz;vNormal=(uView*vec4(aNormal,0.0)).xyz;vInfo=aInfo;vDepth=-p.z;
 // Impulse position in axon lengths (same for every vertex of one axon); on
 // axons it jumps from one node of Ranvier to the next.
 float u=aInfo.z<0.0?9.0:mod(uTime+aInfo.z,aInfo.w)/${TRAVEL.toFixed(1)};
 float nodes=floor(fract(aInfo.x)*1000.0+.5),k=u*max(nodes,1.0);
 vU=u;vUq=nodes>0.0?(floor(k)+smoothstep(.55,1.0,fract(k)))/nodes:u;
 gl_Position=uProj*p;
}`;
const meshFragment=`
precision mediump float;
uniform float uFocus,uAperture;
varying vec3 vNormal,vView;
varying vec4 vInfo;
varying float vDepth,vU,vUq;
void main(){
 vec3 n=normalize(vNormal),v=normalize(vView);
 float facing=abs(dot(n,v)),rim=pow(1.0-facing,1.8),light=max(0.0,dot(n,normalize(vec3(-.35,.6,.7))));
 vec3 deep=vec3(.02,.12,.42),blue=vec3(.1,.45,1.0),ice=vec3(.6,.9,1.0),red=vec3(1.0,.16,.22),hot=vec3(1.0,.62,.32),violet=vec3(.62,.3,1.0);
 vec3 warm=red*.85+hot*.35;
 // Translucent cell membrane: dark body, bright glassy edges, a soft highlight.
 vec3 c=deep*(.25+.6*light)+blue*rim*1.05+ice*pow(rim,3.0)*.6+ice*pow(light,12.0)*.25;
 float kind=floor(vInfo.x+.01),along=vInfo.y,u=vU;
 if(kind<.5){
  // Soma: the violet nucleus shines through; it glows red-orange when a signal arrives.
  c+=violet*pow(facing,9.0)*.45;
  float arrive=exp(-pow((u-1.12)*3.0,2.0));
  c=mix(c,warm*(.55+.6*pow(facing,2.0))+ice*rim*.25,arrive*.9);
 }else if(kind<1.5){
  c=mix(c,warm*.8+blue*rim*.3,exp(-pow((u-1.15)*3.0,2.0))*max(0.0,1.0-along*3.0)*.7);
 }else if(kind<2.5){
  // Axon: a hot pulse at the current node and a short fading wake behind it.
  float d=(along-vUq)*14.0,pulse=exp(-d*d*5.0)*step(u,1.05),wake=step(along,u)*exp(-(u-along)*12.0)*step(u,1.2);
  c+=red*(pulse*3.2+wake*.7)+hot*pulse*pulse*1.2;
 }else{
  // Synapse: flashes as the impulse arrives.
  float flash=exp(-pow((u-1.0)*5.0,2.0));
  c+=red*(.3+2.6*flash)+hot*flash;
 }
 gl_FragColor=vec4(c,clamp(abs(vDepth-uFocus)*uAperture,0.0,1.0));
}`;
// Glowing dendrite tips and floating dust; out of focus they grow into bokeh.
const pointVertex=`
attribute vec4 aSeed;
uniform mat4 uView,uProj;
uniform float uTime,uPoint,uFocus,uAperture,uTwinkle;
varying float vGlow;
void main(){
 vec4 p=uView*vec4(aSeed.xyz,1.0);gl_Position=uProj*p;
 float s=aSeed.w,coc=clamp(abs(-p.z-uFocus)*uAperture,0.0,1.0);
 // About a third of the tips flare; the others glow faintly.
 vGlow=mix(.55,(fract(s*5.3)<.36?1.8:.25)*(.3+.7*pow(.5+.5*sin(uTime*(1.2+2.0*fract(s*7.0))+s*40.0),2.0)),uTwinkle)*(.35+.65*fract(s*3.1))*(1.0-.55*coc);
 gl_PointSize=max(1.0,uPoint*(1.0+3.5*coc)/max(.5,-p.z));
}`;
const pointFragment=`
precision mediump float;
uniform vec3 uColor;
varying float vGlow;
void main(){
 float d=length(gl_PointCoord-.5),a=smoothstep(.5,.0,d);a*=a;
 vec3 c=(uColor*a+vec3(1.0,.9,.8)*smoothstep(.2,.0,d)*.9)*vGlow;gl_FragColor=vec4(c,0.0);
}`;
const screenVertex=`
attribute vec2 aCorner;
varying vec2 vUv;
void main(){vUv=aCorner*.5+.5;gl_Position=vec4(aCorner,0.0,1.0);}`;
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
// Depth of field: sharp, soft and wide copies mixed by the blur amount stored
// in alpha; then bloom, the dark background and a gentle tone curve.
const compositeFragment=`
precision mediump float;
uniform sampler2D uSharp,uSoft,uWide;
uniform float uBloom,uFade;
varying vec2 vUv;
void main(){
 vec4 s=texture2D(uSharp,vUv);vec3 a=texture2D(uSoft,vUv).rgb,b=texture2D(uWide,vUv).rgb;
 float coc=s.a;vec3 c=coc<.5?mix(s.rgb,a,coc*2.0):mix(a,b,(coc-.5)*2.0);
 c+=b*uBloom;
 vec2 q=vUv-vec2(.5,.55);vec3 bg=mix(vec3(0.0,.01,.033),vec3(.01,.06,.13),exp(-dot(q,q)*3.6));
 c=1.0-exp(-(bg+c)*1.2);
 gl_FragColor=vec4(c*uFade,1.0);
}`;
// --- geometry ---------------------------------------------------------------
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const smooth=(e0,e1,x)=>{const t=Math.max(0,Math.min(1,(x-e0)/(e1-e0)));return t*t*(3-2*t);};
function seeded(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647;}
const unit=random=>{const u=random()*2-1,a=random()*Math.PI*2,s=Math.sqrt(1-u*u);return[Math.cos(a)*s,u,Math.sin(a)*s];};
function createMesh(){return{pos:[],nor:[],info:[],idx:[],count:0};}
function vertex(mesh,p,n,info){mesh.pos.push(p[0],p[1],p[2]);mesh.nor.push(n[0],n[1],n[2]);mesh.info.push(info[0],info[1],info[2],info[3]);return mesh.count++;}
// Tube along a polyline with parallel-transported rings.
function tube(mesh,points,radii,info,sides=7){
 const base=mesh.count,n=points.length;let N=null;
 for(let i=0;i<n;i++){
  const T=norm(sub(points[Math.min(i+1,n-1)],points[Math.max(i-1,0)]));
  N=N?norm(sub(N,mul(T,dot(N,T)))):norm(cross(T,Math.abs(T[0])<.9?[1,0,0]:[0,1,0]));
  const B=cross(T,N);
  const p=points[i],r=radii[i],ringInfo=info(i);
  for(let k=0;k<sides;k++){
   const a=k/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a),d=[N[0]*c+B[0]*s,N[1]*c+B[1]*s,N[2]*c+B[2]*s];
   vertex(mesh,[p[0]+d[0]*r,p[1]+d[1]*r,p[2]+d[2]*r],d,ringInfo);
  }
 }
 for(let i=0;i<n-1;i++)for(let k=0;k<sides;k++){
  const a=base+i*sides+k,b=base+i*sides+(k+1)%sides;mesh.idx.push(a,a+sides,b,b,a+sides,b+sides);
 }
}
// Catmull-Rom resampling: `factor` points per segment, so a jagged branch becomes
// a smooth curve. Returns the points, their radii and each point's original index.
function resample(points,radii,factor){
 const n=points.length,out={points:[],radii:[],at:[]};
 for(let i=0;i<n-1;i++){
  const p0=points[Math.max(i-1,0)],p1=points[i],p2=points[i+1],p3=points[Math.min(i+2,n-1)];
  for(let s=0;s<factor;s++){
   const t=s/factor,t2=t*t,t3=t2*t,q=[0,0,0];
   for(let k=0;k<3;k++)q[k]=.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t3);
   out.points.push(q);out.radii.push(radii[i]+(radii[i+1]-radii[i])*t);out.at.push(i+t);
  }
 }
 out.points.push(points[n-1]);out.radii.push(radii[n-1]);out.at.push(n-1);
 return out;
}
// Sphere, optionally pulled out towards given directions (soma with processes).
function sphere(mesh,center,radius,info,shape,lat=24,lon=40){
 const base=mesh.count;
 for(let i=0;i<=lat;i++)for(let j=0;j<=lon;j++){
  const t=i/lat*Math.PI,f=j/lon*Math.PI*2,d=[Math.sin(t)*Math.cos(f),Math.cos(t),Math.sin(t)*Math.sin(f)];
  vertex(mesh,add(center,mul(d,radius*(shape?shape(d):1))),d,info);
 }
 for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){const a=base+i*(lon+1)+j,b=a+lon+1;mesh.idx.push(a,b,a+1,a+1,b,b+1);}
}
// A field of neurons: a central pair in the focus and more cells around and
// behind it (within 4.4 units, none between the pair and the circling camera,
// which looks from +z); the far ones become soft shapes.
export const FIELD_CENTRE=[0,.07,-.5];
export function buildNeuronField({count=19,seed=4242}={}){
 const random=seeded(seed),mesh=createMesh(),tips=[],cells=[[-1.25,-.05,-.3],[1.3,.2,-.75]];
 for(let tries=0;cells.length<count&&tries<6000;tries++){
  const a=random()*Math.PI*2,r=1.2+Math.sqrt(random())*3.2,p=[FIELD_CENTRE[0]+Math.cos(a)*r,(random()*2-1)*2.6,FIELD_CENTRE[2]+Math.sin(a)*r];
  const toward=(p[0]-FIELD_CENTRE[0])*-.2+(p[2]-FIELD_CENTRE[2])*.98;
  if(toward<.9&&cells.every(q=>Math.hypot(...sub(p,q))>1.75))cells.push(p);
 }
 const radii=cells.map(()=>.17+random()*.08);
 // Each cell sends one axon: the central pair to each other, the rest to a near neighbour.
 const targets=cells.map((c,i)=>{
  if(i<2)return 1-i;
  let best=-1,bestD=Infinity;cells.forEach((q,j)=>{const d=Math.hypot(...sub(q,c));if(j!==i&&d<bestD&&d>1.2){best=j;bestD=d;}});return best;
 });
 const timing=cells.map((_,i)=>({offset:i===0?.4:random()*6,period:i<2?3.4:3+random()*2.6}));
 const incoming=cells.map((_,j)=>{const i=targets.indexOf(j);return i<0?[-1,1]:[timing[i].offset,timing[i].period];});
 cells.forEach((c,i)=>{
  const r=radii[i],to=cells[targets[i]],axonDir=norm(add(norm(sub(to,c)),mul(unit(random),.25)));
  const dendrites=Array.from({length:5+Math.floor(random()*3)},()=>{let d=unit(random);if(dot(d,axonDir)>.5)d=norm(sub(d,mul(axonDir,1.2)));return d;});
  // Soma: bulges where the processes leave it.
  const shape=d=>1+.5*Math.max(...dendrites.map(q=>Math.max(0,dot(d,q))**7))+.35*Math.max(0,dot(d,axonDir))**9;
  const [inOffset,inPeriod]=incoming[i];
  sphere(mesh,c,r,[0,0,inOffset,inPeriod],shape);
  // Dendrites: tapering branches, two children per fork, glowing tips.
  const grow=(start,dir,radius,depth)=>{
   const steps=4+Math.floor(random()*3),step=.1+random()*.06,points=[start],sizes=[radius];let p=start,d=dir;
   for(let s=1;s<=steps;s++){d=norm(add(d,mul(unit(random),.34)));p=add(p,mul(d,step));points.push(p);sizes.push(radius*(1-(depth?.42:.9)*s/steps));}
   const curve=resample(points,sizes,3);
   tube(mesh,curve.points,curve.radii,k=>[1,(2-depth+curve.at[k]/steps)/3,inOffset,inPeriod],10);
   if(depth>0)for(let k=0;k<2;k++)grow(p,norm(add(d,mul(unit(random),.75))),sizes.at(-1)*.82,depth-1);
   else tips.push([...p,random()]);
  };
  for(const d of dendrites)grow(add(c,mul(d,r*.75)),d,.045+random()*.015,2);
  // Axon: an organic tube from the hillock to just before the target cell, gently
  // wavy and slightly uneven like the dendrites. The impulse still jumps between
  // (invisible) nodes every 0.17 units.
  const start=add(c,mul(axonDir,r*.7)),toward=norm(sub(to,c)),end=sub(to,mul(toward,radii[targets[i]]+.3));
  const span=Math.hypot(...sub(end,start)),side=norm(cross(toward,unit(random))),lift=cross(toward,side);
  const c1=add(add(start,mul(axonDir,span*.38)),mul(side,span*.12)),c2=add(sub(end,mul(toward,span*.3)),mul(side,-span*.1));
  const bez=t=>{const u=1-t;return add(add(mul(start,u*u*u),mul(c1,3*u*u*t)),add(mul(c2,3*u*t*t),mul(end,t*t*t)));};
  let length=0,prev=start;const fine=Array.from({length:201},(_,k)=>{const q=bez(k/200);length+=Math.hypot(...sub(q,prev));prev=q;return[q,length];});
  const SEG=.17,nodes=Math.max(1,Math.round(length/SEG)),samples=Math.max(24,Math.ceil(length/.02)),points=[],sizes=[],along=[];
  for(let k=0;k<=samples;k++){
   const s=k/samples*length,q=fine.find(f=>f[1]>=s)||fine[200],calm=smooth(0,.25,s)*smooth(length,length-.25,s);
   points.push(add(q[0],mul(add(mul(side,Math.sin(s*3.7+i*1.3)*.035),mul(lift,Math.sin(s*5.3+i*.7)*.028)),calm)));along.push(s/length);
   sizes.push(Math.max(.023+.005*Math.sin(s*7.3+i)+.003*Math.sin(s*17.1+i*2),.044*(1-smooth(0,.18,s))));
  }
  const {offset,period}=timing[i];
  tube(mesh,points,sizes,k=>[2+nodes/1000,along[k],offset,period],14);
  sphere(mesh,end,.05,[3,1,offset,period],null,14,22);
 });
 // Dust drifting through the volume.
 const dust=Array.from({length:260},()=>[FIELD_CENTRE[0]+(random()*2-1)*6,(random()*2-1)*4,FIELD_CENTRE[2]+(random()*2-1)*6,random()]);
 return{mesh,tips,dust,cells,targets};
}
// --- camera -----------------------------------------------------------------
function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),r=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*r,-1,0,0,2*far*near*r,0]);}
function lookAt(eye,target,up=[0,1,0]){
 const z=norm(sub(eye,target)),x=norm(cross(up,z)),y=cross(z,x);
 return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
}
// Camera matrices for a view, and the screen position (CSS px) of a field point;
// the stage uses them to let particles leave exactly where the cells are.
export function cameraMatrices(view,aspect){return{view:lookAt(view.eye,view.target),proj:perspective(view.fov??.75,aspect,.1,40)};}
export function projectToScreen(m,x,y,z,width,height,out){
 const v=m.view,P=m.proj,vx=v[0]*x+v[4]*y+v[8]*z+v[12],vy=v[1]*x+v[5]*y+v[9]*z+v[13],vz=v[2]*x+v[6]*y+v[10]*z+v[14],cw=-vz;
 if(cw<.05){out.x=out.y=-1e5;return out;}
 out.x=width/2+P[0]*vx/cw*width/2;out.y=height/2-P[5]*vy/cw*height/2;return out;
}
const nextFrame=()=>new Promise(r=>setTimeout(r,16));
// Resolves to a renderer, or null without WebGL.
export async function createNeuronField(canvas,{count=19,seed=4242,dprCap=1.75}={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});
 if(!gl||!gl.getExtension('OES_element_index_uint'))return null;
 const parallel=gl.getExtension('KHR_parallel_shader_compile'),shaders=[],programs=[],buffers=[];
 function program(vertex,fragment,attributes){
  const p=gl.createProgram();programs.push(p);
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(p,s);shaders.push(s);}
  attributes.forEach((name,slot)=>gl.bindAttribLocation(p,slot,name));gl.linkProgram(p);return p;
 }
 const linked=[program(meshVertex,meshFragment,['aPosition','aNormal','aInfo']),program(pointVertex,pointFragment,['aSeed']),program(screenVertex,blurFragment,['aCorner']),program(screenVertex,compositeFragment,['aCorner'])];
 if(parallel)while(!linked.every(p=>gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)))await nextFrame();
 if(!linked.every(p=>gl.getProgramParameter(p,gl.LINK_STATUS))){console.warn('Neuron shader',shaders.map(s=>gl.getShaderInfoLog(s)).join(' '));return null;}
 const names=p=>Object.fromEntries(Array.from({length:gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(p,i).name).map(k=>[k,gl.getUniformLocation(p,k)]));
 const [cells,points,blur,composite]=linked.map(p=>({p,u:names(p)}));
 const field=buildNeuronField({count,seed});
 function buffer(target,data){const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
 const geometry={pos:buffer(gl.ARRAY_BUFFER,new Float32Array(field.mesh.pos)),nor:buffer(gl.ARRAY_BUFFER,new Float32Array(field.mesh.nor)),info:buffer(gl.ARRAY_BUFFER,new Float32Array(field.mesh.info)),
  tips:buffer(gl.ARRAY_BUFFER,new Float32Array(field.tips.flat())),dust:buffer(gl.ARRAY_BUFFER,new Float32Array(field.dust.flat())),corner:buffer(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]))};
 const index=buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(field.mesh.idx)),indexCount=field.mesh.idx.length;
 function attributes(list){for(let slot=0;slot<3;slot++){const a=list[slot];if(!a){gl.disableVertexAttribArray(slot);continue;}gl.bindBuffer(gl.ARRAY_BUFFER,a[0]);gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,a[1],gl.FLOAT,false,0,0);}}
 // Targets: sharp scene with depth (full), soft (1/2) and wide (1/4) blur.
 const targets={};
 function makeTarget(w,h,depth){
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  const framebuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  let renderbuffer=null;if(depth){renderbuffer=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,renderbuffer);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,renderbuffer);}
  const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return{texture,framebuffer,renderbuffer,w,h,complete};
 }
 function release(){for(const t of Object.values(targets)){gl.deleteTexture(t.texture);gl.deleteFramebuffer(t.framebuffer);if(t.renderbuffer)gl.deleteRenderbuffer(t.renderbuffer);}for(const k of Object.keys(targets))delete targets[k];}
 function ensureTargets(){
  const W=canvas.width,H=canvas.height;if(targets.sharp?.w===W&&targets.sharp?.h===H)return true;
  release();const h2=[Math.max(8,W>>1),Math.max(8,H>>1)],h4=[Math.max(8,W>>2),Math.max(8,H>>2)];
  Object.assign(targets,{sharp:makeTarget(W,H,true),softA:makeTarget(...h2),softB:makeTarget(...h2),wideA:makeTarget(...h4),wideB:makeTarget(...h4)});
  return Object.values(targets).every(t=>t.complete);
 }
 function screenPass(prog,target,bind){
  gl.bindFramebuffer(gl.FRAMEBUFFER,target?.framebuffer??null);gl.viewport(0,0,target?.w??canvas.width,target?.h??canvas.height);
  gl.useProgram(prog.p);attributes([[geometry.corner,2]]);bind(prog.u);gl.drawArrays(gl.TRIANGLES,0,3);
 }
 function texture(unit,t,location){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t.texture);gl.uniform1i(location,unit);}
 function blurInto(source,target,dx,dy){screenPass(blur,target,u=>{texture(0,source,u.uImage);gl.uniform2f(u.uStep,dx/source.w,dy/source.h);});}
 let lost=false,ok=true;const lostHandler=e=>{e.preventDefault();lost=true;};canvas.addEventListener('webglcontextlost',lostHandler);
 // view: {time, eye:[x,y,z], target:[x,y,z], fov, focus (distance), aperture
 // (blur per unit away from focus), bloom, fade}.
 function draw(view){
  if(lost||!ok)return;
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight),dpr=Math.min(devicePixelRatio||1,dprCap);
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
  if(!ensureTargets()){ok=false;release();return;}
  const {view:viewMatrix,proj}=cameraMatrices(view,width/height);
  // 1. Sharp scene; alpha holds the blur amount (background counts as far).
  const s=targets.sharp;gl.bindFramebuffer(gl.FRAMEBUFFER,s.framebuffer);gl.viewport(0,0,s.w,s.h);
  gl.clearColor(0,0,0,.85);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.useProgram(cells.p);attributes([[geometry.pos,3],[geometry.nor,3],[geometry.info,4]]);
  gl.uniformMatrix4fv(cells.u.uView,false,viewMatrix);gl.uniformMatrix4fv(cells.u.uProj,false,proj);
  gl.uniform1f(cells.u.uTime,view.time);gl.uniform1f(cells.u.uFocus,view.focus);gl.uniform1f(cells.u.uAperture,view.aperture??.35);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_INT,0);
  // Tips and dust add light but keep the blur amount of what lies beneath.
  gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
  gl.useProgram(points.p);const u=points.u;
  gl.uniformMatrix4fv(u.uView,false,viewMatrix);gl.uniformMatrix4fv(u.uProj,false,proj);
  gl.uniform1f(u.uTime,view.time);gl.uniform1f(u.uFocus,view.focus);gl.uniform1f(u.uAperture,view.aperture??.35);
  for(const [buf,n,color,size,twinkle] of [[geometry.tips,field.tips.length,[1,.36,.16],28,1],[geometry.dust,field.dust.length,[.3,.62,1],5,.4]]){
   attributes([[buf,4]]);gl.uniform3f(u.uColor,...color);gl.uniform1f(u.uPoint,size*dpr);gl.uniform1f(u.uTwinkle,twinkle);gl.drawArrays(gl.POINTS,0,n);
  }
  gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  // 2. Soft and wide copies.
  blurInto(s,targets.softA,1,0);blurInto(targets.softA,targets.softB,0,1);
  blurInto(targets.softB,targets.wideA,1.5,0);blurInto(targets.wideA,targets.wideB,0,1.5);
  blurInto(targets.wideB,targets.wideA,3,0);blurInto(targets.wideA,targets.wideB,0,3);
  // 3. Depth of field, bloom and background on screen.
  screenPass(composite,null,u=>{texture(0,s,u.uSharp);texture(1,targets.softB,u.uSoft);texture(2,targets.wideB,u.uWide);gl.uniform1f(u.uBloom,view.bloom??.55);gl.uniform1f(u.uFade,view.fade??1);});
 }
 return{draw,field,get lost(){return lost;},
  dispose(){canvas.removeEventListener('webglcontextlost',lostHandler);release();buffers.forEach(b=>gl.deleteBuffer(b));shaders.forEach(s=>gl.deleteShader(s));programs.forEach(p=>gl.deleteProgram(p));}};
}
