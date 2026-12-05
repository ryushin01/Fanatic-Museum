import {prepareSmoothLayout} from './smooth-layout.js?v=chip96';
import {tr} from './i18n.js?v=chip96';
import {prepareMissionControl} from './mission-control.js?v=chip96';
import {loadFinale,finaleGeometry,drawFinale,drawBrainLabels,activateTerminator,terminatorIntensity} from './finale.js?v=chip96';
import {prepareCaptions,captionSection} from './captions.js?v=chip96';
import {TERMINAL_FONT} from './agents.js?v=chip96';
import {prepareOutro} from './outro.js?v=chip96';
import {createNeurons,neuronTargets,drawNeurons as renderNeurons,neuralFrame,createNeuronCamera} from './neurons.js?v=chip96';
import {loadModelParticles} from './model-particles.js';
import {sampleMotif} from './motifs.js';
import {titleFrame,SEQUENCE_DURATION,INITIAL_TITLE,FINAL_TITLE} from './title-sequence.js?v=chip96';
import {makeBrain,randomSeed,ease} from './shapes.js';
import {loadBrainMesh,createGlassBrain} from './glass-brain.js?v=chip96';
import {createNeuronField,FIELD_CENTRE} from './neuron-field.js?v=chip96';
const canvas=document.querySelector('.mission-core canvas'),ctx=canvas.getContext('2d'),label=document.querySelector('.phase-label');
// Screen-space offset keeps both scenes and their particle handoff aligned.
const sceneLift=100;
function drawNeurons(ctx,...args){ctx.save();ctx.translate(0,-sceneLift);renderNeurons(ctx,...args);ctx.restore();}
const updateMission=prepareMissionControl();
const abort=new AbortController(),showOutro=prepareOutro(document.querySelector('.mission-core'),abort.signal);
// Optional still-frame parameter for design review; normal visits always animate.
const t800=document.createElement('button');t800.type='button';t800.className='t800-trigger';t800.textContent='T800';t800.setAttribute('aria-label','T800: '+tr('Terminator mode: in the finale the brain and the agents\' eyes glow red for three seconds','Terminator-Modus: Gehirn und Augen der Agenten glühen im Finale drei Sekunden rot'));
document.querySelector('.processing-card').append(t800);
let eyeFrame=0,eyeTimer=0,eyeQueued=false;
function triggerTerminator(){
 if(!done){eyeQueued=true;t800.title=tr('T800 starts as soon as the brain appears','T800 startet, sobald das Gehirn erscheint');return;}
 eyeQueued=false;t800.removeAttribute('title');
 activateTerminator();t800.classList.add('is-active');t800.setAttribute('aria-pressed','true');
 clearTimeout(eyeTimer);cancelAnimationFrame(eyeFrame);
 eyeTimer=setTimeout(()=>{t800.classList.remove('is-active');t800.setAttribute('aria-pressed','false');},3000);
 // Still-frame reviews and reduced motion have no continuous main render loop.
 if(reviewTime!==undefined||reduced){const until=performance.now()+3050;const tick=()=>{draw(100);if(performance.now()<until)eyeFrame=requestAnimationFrame(tick);};eyeFrame=requestAnimationFrame(tick);}
}
t800.addEventListener('click',triggerTerminator);
abort.signal.addEventListener('abort',()=>{clearTimeout(eyeTimer);cancelAnimationFrame(eyeFrame);},{once:true});
const updateCaption=prepareCaptions(document.querySelector('.mission-core'));
prepareSmoothLayout(document.querySelector('.mission-core'),abort.signal);
const reviewFrames={intronerd:3.2,aintronerd:5.8,arrival:8.9,swarm:12,crystal:17.8,'crystal-late':18.8,'scan-points':9.4,'scan-slices':11.8,'scan-grid':14.2,'scan-glass':16.7,brain:20.8,'zoom-early':23.4,zoom:25,neurons:29,'zoom-out':33.2,'zoom-out-late':34.6,arrive:37,'arrive-late':39.5,finale:100,si:100};
const reviewTime=reviewFrames[new URLSearchParams(location.search).get("preview")];
// Keep the terminal and free swarm at their established speed.
// From the first brain-forming frame onward, advance the same scene timeline 20% faster.
const BRAIN_START=SEQUENCE_DURATION+2.6+4;
const AFTER_BRAIN_SPEED=1.2;
const sceneTime=elapsed=>elapsed<=BRAIN_START?elapsed:BRAIN_START+(elapsed-BRAIN_START)*AFTER_BRAIN_SPEED;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const count=innerWidth<600?24000:45000,random=randomSeed(),brain=makeBrain(count);
const neural=createNeurons();
const neuralPoints=neuronTargets(neural,count);
const targets={brain,title:sampleMotif('title',count),neurons:neuralPoints};
const swarmSample={x:0,y:0,z:0,tone:0};
// Glass brain layer behind the particles: at the end of forming-brain the swarm
// crystallizes into it, and in the finale it takes the place of the former portrait.
// It shares the particle brain's coordinates and camera. Without WebGL the
// particle brain stays as before.
const glassCanvas=document.createElement('canvas');glassCanvas.className='glass-stage';glassCanvas.setAttribute('aria-hidden','true');canvas.after(glassCanvas);
let glass=null,glassShown=false,glassUsed=false,glassLast=0,glassZone=-1;
const glassReady=loadBrainMesh().then(mesh=>createGlassBrain(glassCanvas,mesh)).then(renderer=>{
 // One hidden frame now, so the first visible one does not pay for driver setup.
 renderer?.draw({time:0,yaw:0,distance:4.8,scale:[.5,.5]});renderer?.clear();glass=renderer;canvas.dataset.glassBrain=renderer?'ready':'unavailable';canvas.dataset.stageBuild=renderer?'scan':'particles';
}).catch(error=>{console.warn('Glass brain unavailable',error);canvas.dataset.glassBrain='unavailable';canvas.dataset.stageBuild='particles';});
// Build-up scan (replaces the former particle swarm): after the title the cursor
// stretches into a scan line, and four passes rise through the brain, each one
// leaving a new layer (src/glass-brain.js, view.scan). Scene seconds after the
// title; the glass is complete before the brain scene begins. Without WebGL the
// particles keep a simple procedural cloud instead.
const SCAN={passes:[[.7,2.7],[3.1,5.1],[5.5,7.5],[7.9,10.1]],bottom:-1.15,top:1.25,slices:64,names:tr(['POINT CLOUD','LAYERS','GRID','GLASS'],['PUNKTWOLKE','SCHICHTEN','RASTER','GLAS'])};
// Front heights per layer; the glass front keeps rising so its lines fade out.
function scanFronts(L){return SCAN.passes.map(([start,end],k)=>L<start?-9:k===3||L<end?SCAN.bottom+(L-start)/(end-start)*(SCAN.top-SCAN.bottom):9);}
// Neurons of the deep-dive scenes (src/neuron-field.js): while the glass brain
// zooms, the camera flies in from afar and circles the central pair; for the
// zoom-out it flies back while the glass brain returns. Without WebGL the former
// drawn network stays.
const fieldCanvas=document.createElement('canvas');fieldCanvas.className='neuron-stage';fieldCanvas.setAttribute('aria-hidden','true');glassCanvas.after(fieldCanvas);
let field=null,fieldShown=false,fieldUsed=false;
const fieldReady=createNeuronField(fieldCanvas).then(renderer=>{field=renderer;canvas.dataset.neuronField=renderer?'ready':'unavailable';})
 .catch(error=>{console.warn('Neuron field unavailable',error);canvas.dataset.neuronField='unavailable';});
// Scene time when the zoom into the brain begins.
const FIELD_START=SEQUENCE_DURATION+2.6+4+5+3.2;
function fieldView(t){
 // The camera circles to the left, so the field turns the same way as the brain.
 const T=t-FIELD_START,C=FIELD_CENTRE,angle=.32-T*.075,radius=6.4+9.6*(1-ease(T/4.5))-.04*Math.max(0,T)+10*ease((T-8.75)/4);
 const eye=[C[0]+Math.sin(angle)*radius,C[1]+.7+Math.sin(T*.11)*.25,C[2]+Math.cos(angle)*radius];
 return{time:T+4,eye,target:C,fov:.8,focus:Math.hypot(eye[0]-C[0],eye[1]-C[1],eye[2]-C[2]),aperture:.26,bloom:.55};
}
function hideField(){if(fieldShown){fieldCanvas.style.opacity='0';fieldShown=false;}}
function showField(alpha,view){if(!field)return;if(alpha<.004){hideField();return;}fieldUsed=true;field.draw(view);fieldCanvas.style.opacity=alpha.toFixed(3);fieldShown=true;}
function hideGlass(){if(glassShown){glassCanvas.style.opacity='0';glass.clear();glassShown=false;}}
// minInterval lets the endless finale hold redraw the glass at 30 Hz only.
function showGlass(alpha,view,minInterval=0){
 if(!glass)return -1;
 if(alpha<.004){hideGlass();return -1;}
 glassUsed=true;const now=performance.now();
 if(!glassShown||now-glassLast>=minInterval){glassZone=glass.draw(view);glassLast=now;}
 glassCanvas.style.opacity=alpha.toFixed(3);glassShown=true;return glassZone;
}
// Brain scenes: same camera as the particle brain, including the zoom.
const stageView=(t,angle,zoom)=>({time:t,yaw:angle,distance:4.8,scale:[2*scale/w,2*scale/h],shift:[scale*.32*zoom/w,scale*.2*zoom/h],magnify:1+7*zoom,point:Math.max(1,scale/150)*(1+zoom),gain:.82,bloom:.7});
// Finale: exactly the CORTEX view (camera, zones, brightness) inside the former portrait box.
function finaleView(t){
 const box=finaleCloud.layout.head,px=box.w/2.6;
 return{time:t,yaw:.4+t*.25,pitch:.11,distance:5.5,scale:[2*px/w,2*px/h],shift:[-(box.x-w/2)/(w/2),(box.y-h/2)/(h/2)],zones:true,point:Math.max(1,px/90),alert:terminatorIntensity()};
}
const modelsReady=Promise.all(['brain'].map(async kind=>{try{targets[kind]=await loadModelParticles(kind,count);canvas.dataset[kind+'Model']='glb';}catch(error){console.warn('3D model fallback:',kind,error);canvas.dataset[kind+'Model']='fallback';}}));
const particles=brain.map((p,i)=>({flow:random(),u:random(),jitter:random()*Math.PI*2,size:.85+random()*.75}));
// Entry start points: direction and distance factor computed once, not per frame.
for(const p of particles){p.ex=Math.cos(p.jitter);p.ey=Math.sin(p.jitter);p.er=.62+p.u*.2;}
// Procedural particle cloud (formerly the flock): a slowly turning, breathing shell.
// Used for the finale handoff and as the swarm when WebGL is unavailable.
function drift(index,t,out){
 const p=particles[index],a=p.u*6.283+t*(.22+.12*p.flow),c=2*p.flow-1,s=Math.sqrt(1-c*c),r=1.05+.22*Math.sin(t*.7+p.jitter*3);
 out.x=Math.cos(a)*s*r*1.35;out.y=c*r*.8;out.z=Math.sin(a)*s*r;out.tone=.35+.4*p.u;return out;
}
let w=1,h=1,scale=1,frame,time=0,previous=0,done=false,finaleAsset,finaleCloud;
// Reuse projection storage instead of allocating tens of thousands of objects per frame.
const projected=Array.from({length:count},()=>({x:0,y:0,size:0}));
const buckets=Array.from({length:40},()=>[]);
const palette=[[79,153,255],[0,73,187],[17,79,153],[0,44,121]];
const bucketColors=Array.from({length:40},(_,i)=>{const shade=.8+(i%10)/9*.55,base=palette[Math.floor(i/10)];return `rgb(${base.map(c=>Math.min(255,Math.round(c*shade))).join(',')})`;});
function resize(){const width=canvas.clientWidth,height=canvas.clientHeight;if(width<80||height<250)return;w=width;h=height;const dpr=Math.min(devicePixelRatio,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);scale=Math.min(w*.26,h*.30);if(finaleAsset){finaleCloud=finaleGeometry(finaleAsset,w,h);const bottom=Math.max(...finaleCloud.layout.nodes.map(n=>n.y+n.h/2+22));canvas.parentElement.style.setProperty('--finale-gap',Math.max(0,h-bottom-10)+'px');}if(done)draw(100);else if(reviewTime!==undefined)draw(reviewTime);}
const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
const finaleReady=loadFinale().then(asset=>{finaleAsset=asset;canvas.dataset.finaleAsset='ready';resize();}).catch(error=>{canvas.dataset.finaleAsset='error';label.textContent=tr('Images could not be loaded. Please reload.','Bildmotive konnten nicht geladen werden. Bitte neu laden.');console.error('Finale assets:',error);});
function project(x,y,z,angle){const rx=x*Math.cos(angle)+z*Math.sin(angle),rz=-x*Math.sin(angle)+z*Math.cos(angle);const perspective=4.8/(4.8-rz);return {x:w/2+rx*scale*perspective,y:h/2-y*scale*perspective,z:rz,p:perspective};}
// Stage camera angle: a gentle sway during the scan, then the steady turn of
// the brain (shared by glass and particles).
function stageAngle(t,current,blend){
 const swarmAlpha=(current.from==='swarm'?1-blend:0)+(current.to==='swarm'?blend:0);
 return current.from==='neurons'?0:(.18+Math.sin(t*.22)*.13)*swarmAlpha+(.18+Math.max(0,t-BRAIN_START)*.32)*(1-swarmAlpha);
}
// Build-up scan: the cursor point stretches into a line, drops to the bottom of
// the brain, and four passes rise through it (each fades in at the bottom and
// out at the top, like a program beamed onto the grid in layers).
function drawScan(t,current){
 // The brain turns steadily on the scanner and arrives at the angle where the
 // brain scene continues.
 const L=t-SEQUENCE_DURATION,view=stageView(t,.18+(t-BRAIN_START)*.32,0),fronts=scanFronts(L);
 if(L>=SCAN.passes[0][0])showGlass(1,{...view,scan:L<SCAN.passes[3][1]+1.4?fronts:undefined});
 const half=scale*1.45,bottomY=h/2-SCAN.bottom*scale,pass=SCAN.passes.findIndex(([start,end])=>L>=start&&L<end);
 let y,width,alpha,text='';
 if(L<SCAN.passes[0][0]){
  const open=ease(L/.35),drop=ease((L-.35)/.35);y=h/2+(bottomY-h/2)*drop;width=6+(2*half-6)*open;alpha=1;
 }else if(pass>=0){
  const front=fronts[pass];y=h/2-front*scale;width=2*half;alpha=ease((front-SCAN.bottom)/.1)*ease((SCAN.top-front)/.14);
  const slice=Math.min(SCAN.slices,Math.max(1,Math.ceil((front-SCAN.bottom)/(SCAN.top-SCAN.bottom)*SCAN.slices)));
  text=`SCAN ${pass+1}/4 · ${SCAN.names[pass]} · ${String(slice).padStart(2,'0')}/${SCAN.slices}`;
 }else return;
 const line=ctx.createLinearGradient(w/2-width/2,0,w/2+width/2,0);
 for(const [at,color] of [[0,'rgba(95,212,255,0)'],[.18,'rgba(95,212,255,1)'],[.5,'rgba(234,255,255,1)'],[.82,'rgba(95,212,255,1)'],[1,'rgba(95,212,255,0)']])line.addColorStop(at,color);
 ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=line;ctx.shadowColor='#29b6ff';ctx.shadowBlur=12;ctx.fillRect(w/2-width/2,y-1,width,2);ctx.shadowBlur=0;
 // Counter at the right end of the line, with a dark halo so it stays readable over the hologram.
 if(text){ctx.font=`${Math.max(8,Math.round(scale/20))}px ${TERMINAL_FONT}`;ctx.textAlign='right';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='rgba(0,3,10,.85)';ctx.strokeText(text,w/2+half,y-9);ctx.fillStyle='#8fdcff';ctx.fillText(text,w/2+half,y-9);}
 ctx.restore();
}
// Glass camera between two views (stage -> finale); the yaw takes the short way.
function blendView(a,b,k){
 const mix=(x,y)=>x+(y-x)*k,turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
 return{...b,yaw:a.yaw+turn*k,pitch:mix(a.pitch||0,b.pitch||0),distance:mix(a.distance,b.distance),scale:[mix(a.scale[0],b.scale[0]),mix(a.scale[1],b.scale[1])],
  shift:[mix(a.shift?.[0]||0,b.shift?.[0]||0),mix(a.shift?.[1]||0,b.shift?.[1]||0)],magnify:mix(a.magnify||1,b.magnify||1),point:mix(a.point||1,b.point||1),
  gain:mix(a.gain??1,b.gain??1),bloom:mix(a.bloom??1,b.bloom??1),zones:k>.98,alert:(b.alert||0)*k};
}
function draw(t){
 ctx.clearRect(0,0,w,h);
 if(t<SEQUENCE_DURATION){
  const title=titleFrame(t);ctx.globalAlpha=1-ease((t-(SEQUENCE_DURATION-.85))/.85);canvas.dataset.phase=title.phase;canvas.dataset.visibleText=title.text;
  const fontSize=62*scale/160;ctx.font=`${fontSize}px ${TERMINAL_FONT}`;ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle='#4f99ff';
  const prefixText=FINAL_TITLE.slice(0,FINAL_TITLE.length-INITIAL_TITLE.length),left=w/2-ctx.measureText(FINAL_TITLE).width/2,aWidth=ctx.measureText(prefixText).width;
  const textLeft=title.prefixed?left:left+aWidth;
  if(title.prefixed){
   const color=[79,153,255].map((v,i)=>Math.round(v+([0,245,138][i]-v)*title.accent));
   ctx.fillStyle=`rgb(${color.join(',')})`;
   const opacity=ctx.globalAlpha;ctx.globalAlpha=opacity*title.prefixAlpha;ctx.fillText(prefixText,left,h/2);ctx.globalAlpha=opacity;
   ctx.fillStyle='#4f99ff';ctx.fillText(INITIAL_TITLE,left+aWidth,h/2);
  }else ctx.fillText(title.text,textLeft,h/2);
  ctx.fillStyle='#4f99ff';
  const cursorX=textLeft+ctx.measureText(title.text).width+fontSize*.1;
  if(t<SEQUENCE_DURATION-.85){if(t%.8<.48)ctx.fillRect(cursorX,h/2-fontSize*.38,fontSize*.45,fontSize*.78);}
  else if(glass){
   // The cursor glides to the centre; there it becomes the scan line.
   const k=ease((t-(SEQUENCE_DURATION-.85))/.6),cx=cursorX+fontSize*.225+(w/2-cursorX-fontSize*.225)*k,bw=fontSize*.45+(6-fontSize*.45)*k,bh=fontSize*.78+(6-fontSize*.78)*k;
   ctx.globalAlpha=1;ctx.fillStyle=k<1?'#4f99ff':'#e8f6ff';ctx.shadowColor='#4faeff';ctx.shadowBlur=14*k;ctx.fillRect(cx-bw/2,h/2-bh/2,bw,bh);ctx.shadowBlur=0;
  }
  ctx.globalAlpha=1;label.textContent='';updateCaption('intro');updateMission('intro',t);return;
 }
 const current=neuralFrame(t-SEQUENCE_DURATION),blend=ease(current.progress);canvas.dataset.phase=current.phase;label.textContent='';const section=captionSection(current.phase);updateCaption(section);updateMission(section,t);
 if(current.phase==='zoom-out'||current.to==='finale')canvas.parentElement.classList.add('is-finale');
 if(current.phase==='hold'){
  if(!finaleCloud)return;drawFinale(ctx,finaleCloud,t,1,reduced,{alert:terminatorIntensity()});
  const view=finaleView(t),zone=showGlass(1,view,view.alert>0?0:33);drawBrainLabels(ctx,finaleCloud.layout,zone,glass?1:0,view.alert);
  if(!done){done=true;showOutro();if(eyeQueued)triggerTerminator();canvas.setAttribute('aria-label',tr('A glass brain with six skill areas – strategy, structure, language, design, automation and code – coordinates four agents in sunglasses: research, planning, build and review.','Ein gläsernes Gehirn mit sechs Fähigkeitsbereichen – Strategie, Struktur, Sprache, Design, Automation und Code – koordiniert vier Agenten mit Sonnenbrillen: Recherche, Planung, Umsetzung und Prüfung.'));}return;
 }
 // The glass brain flies from the stage to its place above the agents; then the
 // agents appear, the links connect and the six regions are named.
 if(current.phase==='forming-finale'){
  if(!finaleCloud)return;
  const p=current.progress,view=blendView(stageView(t,.18+(t-BRAIN_START)*.32,0),finaleView(t),ease(p/.62));
  const zone=showGlass(1,view);
  drawFinale(ctx,finaleCloud,t,1,reduced,{agents:ease((p-.5)/.25),links:ease((p-.7)/.22),alert:terminatorIntensity()});
  drawBrainLabels(ctx,finaleCloud.layout,zone,glass?ease((p-.6)/.2):0,view.alert);
  return;
 }
 // Zoom out of the neurons: the camera flies back, the glass brain returns.
 if(current.phase==='zoom-out'&&glass){
  const p=current.progress;
  if(field)showField(1-ease(p/.55),fieldView(t));else drawNeurons(ctx,neural,project,t,1-ease(p/.55));
  showGlass(ease((p-.18)/.55),stageView(t,.18+(t-BRAIN_START)*.32,1-ease(p)));
  return;
 }
 if(current.phase==='neurons'){if(field)showField(1,fieldView(t));else drawNeurons(ctx,neural,project,t);label.textContent='';return;}
 if(glass&&['dissolving-title','swarm','forming-brain'].includes(current.phase)){drawScan(t,current);return;}
 const zooming=current.phase==='zoom';
 if(zooming){current.from='brain';current.to='brain';}
 const angle=stageAngle(t,current,blend);
 const solidAlpha=(current.from in {brain:1}?1-blend:0)+(current.to in {brain:1}?blend:0);
 // Particles hand over to the glass brain; while it is fully shown they are skipped.
 const crystal=!glass?0:current.phase==='forming-brain'?ease((current.progress-.62)/.38):current.phase==='brain'||zooming?1:0;
 showGlass(crystal*(zooming?1-ease((current.progress-.22)/.65):1),stageView(t,angle,zooming?blend:0));
 ctx.globalAlpha=(1-crystal)*(zooming?1-ease((current.progress-.22)/.65):current.from==='neurons'?ease(current.progress*4):1);

 const cos=Math.cos(angle),sin=Math.sin(angle),particleScale=Math.max(.9,scale/145)*(zooming?1+blend*1.5:1);
 const neuronCamera=current.from==='neurons'?createNeuronCamera(t):null,neuronWorld={};
 const entering=current.phase==='dissolving-title',diagonal=entering?Math.sqrt(w*w+h*h):0;
 const needsSwarm=current.from==='swarm'||current.to==='swarm';
 for(const bucket of buckets)bucket.length=0;
 for(let index=0;crystal<.999&&index<particles.length;index++){
  const p=particles[index],swarm=needsSwarm?drift(index,t,swarmSample):null;
  let from=entering?swarm:current.from==='swarm'?swarm:targets[current.from][index],to=current.to==='swarm'?swarm:targets[current.to][index];
  const source=neuronCamera?neuronCamera(from,neuronWorld):from;
  const x=source.x+(to.x-source.x)*blend,y=source.y+(to.y-source.y)*blend,z=source.z+(to.z-source.z)*blend;
  const rx=x*cos+z*sin,rz=-x*sin+z*cos,perspective=4.8/(4.8-rz),point=projected[index];
  point.x=w/2+rx*scale*perspective;point.y=h/2-y*scale*perspective;
  if(current.from==='neurons')point.y-=sceneLift;
  point.size=p.size*perspective*particleScale;
  if(entering){
   // Independent particles enter from all edges; the terminal is never sampled.
   const arrive=ease((current.progress-p.flow*.24)/.76),radius=diagonal*p.er;
   const sx=w/2+p.ex*radius,sy=h/2+p.ey*radius;
   point.x=sx+(point.x-sx)*arrive;point.y=sy+(point.y-sy)*arrive;
  }
  if(zooming){const magnification=1+7*blend;point.x=w/2+(point.x-w/2-scale*.16*blend)*magnification;point.y=h/2+(point.y-h/2+scale*.1*blend)*magnification;}
  if(point.x+point.size<0||point.x>w||point.y+point.size<0||point.y>h)continue;
  let tone=from.tone+(to.tone-from.tone)*blend;
  const nx=(from.nx||0)*(1-blend)+(to.nx||0)*blend,ny=(from.ny||0)*(1-blend)+(to.ny||0)*blend,nz=(from.nz||0)*(1-blend)+(to.nz||0)*blend;
  const facing=-nx*sin+nz*cos;
  if(solidAlpha>.98&&facing<-.15)continue;
  const lit=Math.max(0,(nx*cos+nz*sin)*(-.42)+ny*.55+facing*.72);
  tone=tone*(1-solidAlpha)+(.28+.71*lit)*solidAlpha;
  buckets[(index%4)*10+Math.max(0,Math.min(9,Math.floor(tone*10)))].push(point);
 }
 buckets.forEach((bucket,i)=>{ctx.fillStyle=bucketColors[i];ctx.beginPath();for(const p of bucket)ctx.rect(p.x,p.y,p.size,p.size);ctx.fill();});
 ctx.globalAlpha=1;
 if(zooming){if(field)showField(ease((current.progress-.15)/.7),fieldView(t));else drawNeurons(ctx,neural,project,t,ease((current.progress-.15)/.7),.22+.78*blend);}
 if(current.from==='neurons'){if(field)showField(1-ease(current.progress*4),fieldView(t));else drawNeurons(ctx,neural,project,t,1-ease(current.progress*4));}
 label.textContent='';
 

}
// Render diffuse bloom at 1/5 resolution; retain every sharp particle at full DPI.
// Avoid a full-resolution CSS blur of the dense, continuously changing brain layer.
const glowSource=document.createElement('canvas'),glowBlur=document.createElement('canvas');
const glowSourceCtx=glowSource.getContext('2d'),glowBlurCtx=glowBlur.getContext('2d');
let lastGlow=-Infinity;
function compositeParticleGlow(now){
 if(!(glass?(field?[]:['zoom']):['dissolving-title','swarm','forming-brain','brain','zoom']).includes(canvas.dataset.phase))return;
 const gw=Math.max(1,Math.ceil(w*.2)),gh=Math.max(1,Math.ceil(h*.2));
 if(glowSource.width!==gw||glowSource.height!==gh){glowSource.width=glowBlur.width=gw;glowSource.height=glowBlur.height=gh;lastGlow=-Infinity;}
 if(now-lastGlow>=33){
  glowSourceCtx.clearRect(0,0,gw,gh);glowSourceCtx.drawImage(canvas,0,0,gw,gh);
  glowBlurCtx.clearRect(0,0,gw,gh);glowBlurCtx.filter='blur(1.6px)';glowBlurCtx.drawImage(glowSource,0,0);glowBlurCtx.filter='none';lastGlow=now;
 }
 ctx.save();ctx.globalCompositeOperation='destination-over';ctx.globalAlpha=.65;ctx.drawImage(glowBlur,0,0,w,h);ctx.restore();
}
let swarmWorkMs=0,swarmWorkFrames=0,swarmFrameMs=0;
// ?debug: small read-out of frame rate, main-thread work and the swarm buffer.
const hud=new URLSearchParams(location.search).has('debug')?document.createElement('pre'):null;
if(hud){hud.className='debug-hud';document.body.append(hud);}
const hudStats={frames:0,frameMs:0,workMs:0,slow:0,last:0};
function updateHud(now,work,interval){
 const s=hudStats;s.frames++;s.frameMs+=interval;s.workMs+=work;if(interval>25)s.slow++;
 if(now-s.last<500)return;
 hud.textContent=`${canvas.dataset.phase||'-'}  ${(1000*s.frames/Math.max(1,s.frameMs)).toFixed(0)} fps  Ruckler ${Math.round(100*s.slow/s.frames)} %\n`+
  `Arbeit ${(s.workMs/s.frames).toFixed(1)} ms/Bild\n`+
  `${canvas.dataset.stageBuild||'-'}`;
 Object.assign(s,{frames:0,frameMs:0,workMs:0,slow:0,last:now});
}
async function animate(now){
 const workStart=performance.now(),frameInterval=previous?now-previous:0;
 if(abort.signal.aborted)return;
 if(!document.hidden)time+=previous?Math.min((now-previous)/1000,.05)*1.25:0;
 previous=now;
 const renderTime=reviewTime??(reduced?100:sceneTime(time)),local=renderTime-SEQUENCE_DURATION;
 if(abort.signal.aborted)return;glassUsed=false;fieldUsed=false;draw(renderTime);if(!glassUsed&&glass)hideGlass();if(!fieldUsed&&field)hideField();compositeParticleGlow(now);
 if(canvas.dataset.phase==='swarm'&&reviewTime===undefined){
  swarmWorkMs+=performance.now()-workStart;swarmFrameMs+=frameInterval;swarmWorkFrames++;
  canvas.dataset.swarmWorkMs=(swarmWorkMs/swarmWorkFrames).toFixed(1);
  canvas.dataset.swarmFps=(1000*swarmWorkFrames/swarmFrameMs).toFixed(1);
 }
 if(hud&&frameInterval)updateHud(now,performance.now()-workStart,frameInterval);
 if((!done||!reduced)&&reviewTime===undefined)frame=requestAnimationFrame(animate);
}
// Begin only when all model fetches have settled; failed assets keep procedural fallbacks.
label.textContent=tr('INITIALIZING','INITIALISIERUNG');
// The glass brain carries the scan right after the title, so it must be ready.
// The neuron field is needed only after about 20 s; still frames wait for it.
await Promise.all([modelsReady,finaleReady,glassReady,reviewTime!==undefined?fieldReady:null]);
if(!abort.signal.aborted&&finaleAsset)frame=requestAnimationFrame(animate);
window.addEventListener('pagehide',()=>{abort.abort();cancelAnimationFrame(frame);observer.disconnect();field?.dispose();},{once:true});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
