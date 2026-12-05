import {randomSeed,clamp} from './shapes.js';
import {TERMINAL_FONT,curvePoint} from './agents.js?v=chip96';
import {tr} from './i18n.js?v=chip96';
export const roles=tr(['Research','Planning','Build','Review'],['Recherche','Planung','Umsetzung','Prüfung']);
// Six skill regions of the glass brain, three per side (as in the CORTEX legend).
export const regions=[['FRONTAL',tr('Strategy','Strategie')],['PARIETAL',tr('Structure','Struktur')],['TEMPORAL',tr('Language','Sprache')],['OCCIPITAL','Design'],['CEREBELLUM','Automation'],['CORE','Code']];
const TAU=Math.PI*2;
// Accent of the active agent and its impulses (red, as the brain regions).
const ACCENT=[255,38,62];
// Centres of the two sunglass lenses on the agent portrait (u, v of its box), and lens size.
const LENSES=[.4195,.5745],LENS_V=.281,LENS_W=.13,LENS_H=.068;
let terminatorStarted=-Infinity;
export function activateTerminator(){terminatorStarted=performance.now();}
export function terminatorIntensity(now=performance.now()){
 const age=now-terminatorStarted;
 return age<0||age>=3000?0:Math.min(1,age/140,(3000-age)/220);
}
// Original AI-generated continuous-tone assets, sampled here into actual particles.
// The shallow depth profile is a visual approximation, not a measured depth map.
async function loadPortrait(name,columns,agent=false){
 const image=new Image();image.src=new URL(`../assets/finale/${name}.png`,import.meta.url).href;
 await image.decode();
 const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
 const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
 let left=canvas.width,top=canvas.height,right=0,bottom=0;
 for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>32){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 if(right<=left||bottom<=top)throw new Error(`Empty portrait: ${name}`);
 const width=right-left+1,height=bottom-top+1,step=width/columns,rows=Math.ceil(height/step),points=[];
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const x=Math.min(right,Math.floor(left+(col+.5)*step)),y=Math.min(bottom,Math.floor(top+(row+.5)*step));
  const k=(y*canvas.width+x)*4,a=data[k+3]/255;if(a<.18)continue;
  const light=agent?(data[k]*.2126+data[k+1]*.7152+data[k+2]*.0722)/255:(data[k]*.2126+data[k+1]*.7152+data[k+2]*.0722)/255*1.35;
  const u=(col+.5)/columns,v=(y-top+.5)/height;
  // Keep the dark glasses/tie distinct. Retain a few very dim points in dark hair/suits.
  if(light<.018)continue;
  const tone=clamp(Math.pow(light/(agent?.68:.86),agent?.78:1.15));
  const nx=(u-.5)*2,ny=(v-.52)*2;
  const round=Math.sqrt(Math.max(0,1-nx*nx*.9-ny*ny*.5));
  const nose=Math.exp(-Math.pow(nx/.14,2)-Math.pow((v-.62)/.16,2));
  const z=agent?round*.025:round*.06+nose*.06;
  points.push({u,v,z,tone,alpha:a,col,row});
 }
 return{points,aspect:width/height,columns};
}
// The finale head is the glass brain (src/glass-brain.js); only the agents are sampled.
export async function loadFinale(){
 return{agent:await loadPortrait('matrix-inspired-agent',56,true)};
}
export function finaleLayout(width,height,aspects={agent:1.05},reserve=150){
 const mobile=width<650,cx=width/2;
 // Reserve 150 additional pixels below the existing head layout (the Open Graph render uses less).
 const contentHeight=Math.max(0,height-reserve);
 const step=Math.min(210,Math.max(0,(width-24)/4));
 const agentH=Math.max(0,Math.min(mobile?92:118,contentHeight*.235,(step-12)/aspects.agent));
 const headH=Math.max(0,mobile?Math.min(width*.86,contentHeight-agentH-100):Math.min(contentHeight*.62,380,contentHeight-agentH-94));
 // Square box for the glass brain, with a label column on each side.
 const column=mobile?74:124,gap=mobile?8:18,side=Math.max(0,Math.min(headH*.9,width-2*(column+gap)-16));
 // The box height matches the brain's visible height, so the links start at the brainstem.
 const head={x:cx,y:20+headH/2,w:side,h:side*.78},rowGap=Math.min(side*.34,mobile?54:78);
 const labels=regions.map(([region,skill],index)=>{const left=index<3;return{region,skill,index,align:left?'right':'left',x:left?cx-side/2-gap:cx+side/2+gap,y:head.y+(index%3-1)*rowGap};});
 // Original 46 px separation, reduced by one third.
 const rowTop=20+headH+46*2/3+reserve;
 const nodes=roles.map((role,i)=>({role,x:cx+(i-1.5)*step,
  y:rowTop+agentH/2,w:agentH*aspects.agent,h:agentH,index:i}));
 const origin={x:cx,y:head.y+head.h/2+5};
 const links=nodes.map(node=>{
  const end={x:node.x,y:node.y-node.h/2-7};
  return[[origin,{x:cx,y:origin.y+12},{x:end.x,y:end.y-12},end]];
 });
 const peerLinks=[];
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
  const a=nodes[i],b=nodes[j],start={x:a.x,y:a.y-a.h/2-7},end={x:b.x,y:b.y-b.h/2-7};
  const rise=(mobile?13:21)*(j-i)+12;
  peerLinks.push({from:i,to:j,path:[[start,{x:start.x,y:start.y-rise},{x:end.x,y:end.y-rise},end]]});
 }
 return{mobile,head,nodes,links,peerLinks,labels};
}
function pathPoint(path,t){const value=clamp(t)*path.length,i=Math.min(path.length-1,Math.floor(value));return curvePoint(path[i],Math.min(1,value-i));}
export function finaleGeometry(asset,width,height,reserve=150){
 const layout=finaleLayout(width,height,{agent:asset.agent.aspect},reserve),points=[];
 const place=(image,box,group)=>{
  for(const p of image.points){
   const x=box.x+(p.u-.5)*box.w,y=box.y+(p.v-.5)*box.h;
   points.push({...p,x,y,drawX:x,drawY:y,depth:p.z*box.w,center:box.x,r:box.w/image.columns*(.20+.20*p.tone),group});
  }
 };
 layout.nodes.forEach((box,i)=>place(asset.agent,box,i+1));
 const buckets=Array.from({length:24},()=>[]);for(const p of points)buckets[Math.min(23,Math.floor(p.tone*23))].push(p);
 return{layout,points,buckets};
}
export function finaleTargets(count,geometry,view){
 const random=randomSeed(5461),points=geometry.points;
 return Array.from({length:count},(_,i)=>{
  // Include the communication paths in the morph, rather than popping them in later.
  if(i%23===0){const path=geometry.layout.links[i%4],p=pathPoint(path,random());return{x:(p.x-view.width/2)/view.scale,y:(view.height/2-p.y)/view.scale,z:0,tone:.25};}
  const p=points[Math.floor(random()*points.length)];
  return{x:(p.x-view.width/2)/view.scale,y:(view.height/2-p.y)/view.scale,z:0,tone:p.tone};
 });
}
// Hologram interference, as in old sci-fi transmissions. Each agent glitches on
// its own, at random but reproducible moments (about every 6 s, 0.12-0.4 s
// long): flicker, torn horizontal bands, lost lines and a cyan ghost. The look
// changes 30 times per second while a glitch lasts.
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
export function hologramGlitch(time,agent){
 const slot=Math.floor(time/.6),seed=slot*13.37+agent*71.3;
 if(hash(seed)>.09)return null;
 const start=slot*.6+hash(seed+1)*.25,length=.12+hash(seed+2)*.28;
 if(time<start||time>start+length)return null;
 const q=Math.floor(time*30),k=q*3.17+agent*19.1;
 const bands=Array.from({length:1+Math.floor(hash(k+1)*3)},(_,b)=>{const v0=hash(k+2+b*3);return{v0,v1:v0+.03+hash(k+3+b*3)*.12,shift:(hash(k+4+b*3)-.5)*26};});
 return{flicker:hash(k+9)<.08?.12:.45+.55*hash(k+10),jitter:(hash(k+11)-.5)*5,bands,dropout:hash(k+12)>.6,ghost:2+hash(k+13)*3};
}
const glitchShift=(glitch,v)=>{if(!glitch)return 0;let dx=glitch.jitter;for(const b of glitch.bands)if(v>=b.v0&&v<b.v1)dx+=b.shift;return dx;};
const colorStops=[[0,26,66],[0,73,187],[31,135,242],[79,175,255],[161,226,255]];
const colorValues=Array.from({length:24},(_,i)=>{const value=i/23*4,k=Math.min(3,Math.floor(value)),f=value-k;return colorStops[k].map((n,c)=>Math.round(n+(colorStops[k+1][c]-n)*f));});
const colors=colorValues.map(rgb=>`rgb(${rgb.join(',')})`);
export function drawFinale(ctx,geometry,time,alpha=1,reduced=false,layers={}){
 if(!geometry||alpha<=0)return;
 const {layout,points,buckets}=geometry;
 const agentAlpha=layers.agents??1,linkAlpha=layers.links??1;
 // Crossfade the coral accent between the four agents; keep the head blue.
 const cycle=time/2.8,index=Math.floor(cycle)%4,fraction=cycle-Math.floor(cycle),mix=reduced?1:Math.min(1,fraction/.3);
 const fade=mix*mix*(3-2*mix),weights=[0,0,0,0];
 if(reduced)weights[3]=1;else{weights[index]=fade;weights[(index+3)%4]=1-fade;}
 // Blue to red through a dim blue moment, never through violet (as the brain regions).
 const via=(a,b,weight)=>{const out=clamp(weight/.5),warm=clamp((weight-.5)/.5),fade=out*out*(3-2*out),heat=warm*warm*(3-2*warm);
  return a.map((v,i)=>Math.round(v*(1-fade)+v*.3*fade*(1-heat)+b[i]*heat));};
 const tint=(a,b,weight)=>`rgb(${via(a,b,weight).join(',')})`;
 ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';
 // Fine curved communication lines run from the brain to the agents.
 ctx.globalAlpha=alpha*linkAlpha;
 if(linkAlpha>0)layout.links.forEach((path,i)=>{
  ctx.beginPath();ctx.moveTo(path[0][0].x,path[0][0].y);for(const p of path)ctx.bezierCurveTo(p[1].x,p[1].y,p[2].x,p[2].y,p[3].x,p[3].y);
  ctx.strokeStyle=tint([28,86,150],ACCENT,weights[i]);ctx.lineWidth=.95;ctx.shadowColor='#ff263e';ctx.shadowBlur=weights[i]*9;ctx.stroke();ctx.shadowBlur=0;
  const cycle=(time*.13+i*.23)%1,travel=cycle<.5?cycle*2:2-cycle*2,q=pathPoint(path,reduced?.35:travel);
  const coral=weights[i],rgb=via([79,153,255],ACCENT,coral).join(',');
  const halo=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,19);halo.addColorStop(0,`rgba(${rgb},.65)`);halo.addColorStop(.22,`rgba(${rgb},.26)`);halo.addColorStop(1,`rgba(${rgb},0)`);
  ctx.fillStyle=halo;ctx.beginPath();ctx.arc(q.x,q.y,19,0,TAU);ctx.fill();
  ctx.shadowColor=`rgb(${rgb})`;ctx.shadowBlur=14+coral*12;ctx.fillStyle=tint([199,237,255],ACCENT,coral);ctx.beginPath();ctx.arc(q.x,q.y,2.2,0,TAU);ctx.fill();ctx.shadowBlur=0;
 });

 // All six peer-to-peer routes connect the four agents independently of the head.
 if(linkAlpha>0)layout.peerLinks.forEach(({from,to,path},i)=>{
  const coral=Math.max(weights[from],weights[to]);
  ctx.globalAlpha=alpha*linkAlpha*.72;ctx.strokeStyle=tint([39,116,188],ACCENT,coral);ctx.lineWidth=.8;
  const p=path[0];ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);ctx.bezierCurveTo(p[1].x,p[1].y,p[2].x,p[2].y,p[3].x,p[3].y);ctx.stroke();
  const cycle=(time*.18+i*.163)%1,q=pathPoint(path,reduced?.5:cycle<.5?cycle*2:2-cycle*2);
  ctx.globalAlpha=alpha*linkAlpha;ctx.fillStyle=tint([146,222,255],ACCENT,coral);ctx.shadowColor=tint([30,145,255],ACCENT,coral);ctx.shadowBlur=10+coral*12;
  ctx.beginPath();ctx.arc(q.x,q.y,1.65,0,TAU);ctx.fill();ctx.shadowBlur=0;
 });

 const glitch=layout.nodes.map((_,g)=>reduced?null:hologramGlitch(time,g));
 // Tint each agent directly; a translucent red overlay over blue would look pink.
 buckets.forEach((bucket,i)=>{
  if(!bucket.length)return;
  for(let group=1;group<=4;group++){
   const visibility=agentAlpha,gl=glitch[group-1];if(visibility<=0)continue;
   ctx.globalAlpha=alpha*visibility*(gl?gl.flicker:1);
   ctx.fillStyle=tint(colorValues[i],ACCENT.map(channel=>Math.round(channel*Math.min(1,(48+i*9)/225))),weights[group-1]);
   ctx.beginPath();
   for(const p of bucket)if(p.group===group){if(gl?.dropout&&p.row%2)continue;const x=p.drawX+glitchShift(gl,p.v);ctx.moveTo(x+p.r,p.drawY);ctx.arc(x,p.drawY,p.r,0,TAU);}
   ctx.fill();
   // Two cheap additive halos around the bright warm points, no per-dot blur.
   if(group>0&&weights[group-1]>.01&&i>=14){
    ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ff263e';
    for(const [spread,opacity] of [[2.1,.13],[3.5,.035]]){
     ctx.globalAlpha=alpha*visibility*weights[group-1]*opacity*(gl?gl.flicker:1);ctx.beginPath();
     for(const p of bucket)if(p.group===group){const r=p.r*spread,x=p.drawX+glitchShift(gl,p.v);ctx.moveTo(x+r,p.drawY);ctx.arc(x,p.drawY,r,0,TAU);}
     ctx.fill();
    }
    ctx.globalCompositeOperation='source-over';
   }
  }
 });
 // Hologram scan: a bright line slowly runs down each agent; glitching agents
 // also get a faint cyan ghost beside them.
 if(agentAlpha>0){
  ctx.globalCompositeOperation='lighter';
  layout.nodes.forEach((node,g)=>{
   const gl=glitch[g],band=reduced?-1:(time*.16+g*.29)%1.5-.25;
   ctx.globalAlpha=alpha*agentAlpha*(gl?gl.flicker:1);ctx.fillStyle='rgba(170,225,255,.32)';ctx.beginPath();
   for(const p of points)if(p.group===g+1&&Math.abs(p.v-band)<.035){const x=p.drawX+glitchShift(gl,p.v),r=p.r*1.25;ctx.moveTo(x+r,p.drawY);ctx.arc(x,p.drawY,r,0,TAU);}
   ctx.fill();
   if(gl){ctx.fillStyle='rgba(90,210,255,.2)';ctx.beginPath();
    for(const p of points)if(p.group===g+1&&p.tone>.35){const x=p.drawX+glitchShift(gl,p.v)+gl.ghost;ctx.moveTo(x+p.r,p.drawY);ctx.arc(x,p.drawY,p.r,0,TAU);}
    ctx.fill();}
  });
 }
 // T800: while the alert runs, the agents' eyes glow red behind the dark glasses.
 const alert=layers.alert??0;
 if(alert>0&&agentAlpha>0){
  ctx.globalCompositeOperation='lighter';
  const pulse=reduced?1:.88+.12*Math.sin(time*19);
  layout.nodes.forEach((node,g)=>{
   const gl=glitch[g];ctx.globalAlpha=alpha*agentAlpha*alert*pulse*(gl?gl.flicker:1);
   for(const u of LENSES){
    const x=node.x+(u-.5)*node.w+(gl?gl.jitter:0),y=node.y+(LENS_V-.5)*node.h,lw=node.w*LENS_W,lh=node.h*LENS_H,r=lw*.95;
    ctx.fillStyle='rgba(255,0,0,.32)';ctx.beginPath();ctx.ellipse(x,y,lw/2,lh/2,0,0,TAU);ctx.fill();
    const glow=ctx.createRadialGradient(x,y,0,x,y,r);glow.addColorStop(0,'rgba(255,40,24,.9)');glow.addColorStop(.3,'rgba(255,0,0,.38)');glow.addColorStop(1,'rgba(255,0,0,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
    ctx.fillStyle='#ffd2c8';ctx.beginPath();ctx.arc(x,y,Math.max(1,node.w*.011),0,TAU);ctx.fill();
   }
  });
 }
 ctx.globalCompositeOperation='source-over';ctx.textAlign='center';ctx.textBaseline='top';ctx.font=`${layout.mobile?9:11}px ${TERMINAL_FONT}`;
 layout.nodes.forEach((node,i)=>{const gl=glitch[i];ctx.globalAlpha=alpha*agentAlpha*(gl?gl.flicker:1);ctx.fillStyle=tint([110,177,255],ACCENT,weights[i]);ctx.fillText(node.role,node.x+(gl?gl.jitter:0),node.y+node.h/2+10);});
 ctx.restore();
}
// Region labels beside the glass brain; the active one glows red like in CORTEX.
// During the T800 alert all regions are red (#FF0000).
export function drawBrainLabels(ctx,layout,active,alpha=1,alert=0){
 if(alpha<=0||!layout?.labels)return;
 const small=layout.mobile?7:9,large=layout.mobile?10:13,offset=layout.mobile?9:12;
 ctx.save();ctx.textBaseline='alphabetic';
 for(const label of layout.labels){
  const warm=alert>.02||label.index===active,red=alert>.02?'#ff0000':'#ff263e',dir=label.align==='right'?-1:1,tx=label.x+dir*offset;
  ctx.globalAlpha=alpha;ctx.textAlign=label.align;
  ctx.shadowColor=red;ctx.shadowBlur=warm?8:0;ctx.fillStyle=warm?red:'#4f99ff';
  ctx.beginPath();ctx.arc(label.x,label.y-small*.35,layout.mobile?2:2.5,0,TAU);ctx.fill();
  ctx.shadowBlur=0;ctx.font=`${small}px ${TERMINAL_FONT}`;ctx.fillStyle=warm?red:'#6f8fb8';ctx.fillText(label.region,tx,label.y);
  ctx.shadowBlur=warm?10:0;ctx.font=`${large}px ${TERMINAL_FONT}`;ctx.fillStyle=warm?red:'#d6e6ff';ctx.fillText(label.skill,tx,label.y+large+3);
 }
 ctx.restore();
}
