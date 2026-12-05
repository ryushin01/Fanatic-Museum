// WORKFLOW card: a living node graph in the style of visual workflow editors.
// Nodes for inputs, agents, tools and outputs appear and disappear, links are
// re-wired, and a run travels from left to right: the running node glows and
// fills its progress bar, then packets fly along its links to the next column.
// Own simulation and drawing, Canvas 2D, no libraries. Decorative only.
import {tr,via} from './i18n.js?v=chip96';
const FONT='SFMono-Regular,Consolas,"Liberation Mono",monospace';
// Node and port labels are written in German; English pages translate them when drawn.
const label=via({EINGABE:'INPUT',KONTEXT:'CONTEXT',WEBSUCHE:'WEB SEARCH',RECHERCHE:'RESEARCH',PLANUNG:'PLANNING','CODE-AGENT':'CODE AGENT','DESIGN-AGENT':'DESIGN AGENT','PRÜFUNG':'REVIEW',AUSGABE:'OUTPUT',SPEICHER:'MEMORY',
 auftrag:'brief',kontext:'context',quelle:'source',kontakt:'contact',quellen:'sources',treffer:'hits',bericht:'report',tiefe:'depth',daten:'data',schritte:'steps',sprache:'language',raster:'grid',ziel:'goal',sichtbar:'visible',ergebnis:'result',freigabe:'approval',paket:'package',modus:'mode',alle:'all'});
// Port types and their colours (the site's accents).
export const TYPES={text:'#4f99ff',data:'#b94aff',agent:'#ff263e',signal:'#ff7600',file:'#8fdcff'};
const KINDS={io:['#0b2231','#5fd4ff'],data:['#170f2b','#b94aff'],tool:['#0c1a30','#4f99ff'],agent:['#260b14','#ff263e'],logic:['#10202a','#8fdcff']};
// Node templates: column (0 = sources … 4 = sinks), inputs, outputs, widget.
export const TEMPLATES=[
 {name:'EINGABE',col:0,kind:'io',ins:[],outs:[['auftrag','text']],row:['quelle','kontakt']},
 {name:'KONTEXT',col:0,kind:'data',ins:[],outs:[['kontext','data']],row:['quellen','12']},
 {name:'WEBSUCHE',col:0,kind:'tool',ins:[],outs:[['treffer','data']],row:['treffer','24']},
 {name:'RECHERCHE',col:1,kind:'agent',ins:[['auftrag','text'],['kontext','data']],outs:[['bericht','text']],row:['tiefe','3']},
 {name:'PLANUNG',col:1,kind:'agent',ins:[['auftrag','text'],['daten','data']],outs:[['plan','data']],row:['schritte','7']},
 {name:'CODE-AGENT',col:2,kind:'agent',ins:[['plan','data']],outs:[['code','file']],row:['sprache','js']},
 {name:'DESIGN-AGENT',col:2,kind:'agent',ins:[['plan','data'],['bericht','text']],outs:[['layout','file']],row:['raster','12']},
 {name:'SEO / AEO',col:2,kind:'tool',ins:[['bericht','text']],outs:[['score','signal']],row:['ziel','sichtbar']},
 {name:'PRÜFUNG',col:3,kind:'agent',ins:[['ergebnis','file'],['score','signal']],outs:[['freigabe','file'],['status','signal']],row:['tests','42']},
 {name:'MERGE',col:3,kind:'logic',ins:[['a','file'],['b','file']],outs:[['paket','file']],row:['modus','alle']},
 {name:'AUSGABE',col:4,kind:'io',ins:[['paket','file'],['status','signal']],outs:[],row:['ziel','web']},
 {name:'SPEICHER',col:4,kind:'data',ins:[['paket','file']],outs:[],row:['version','v3']}
];
const START=['EINGABE','KONTEXT','RECHERCHE','PLANUNG','CODE-AGENT','DESIGN-AGENT','PRÜFUNG','AUSGABE'];
// At most two nodes per column, so the graph always fits the 3:1 card.
const COLS=5,MIN_NODES=7,MAX_NODES=10,PER_COLUMN=2;
function seeded(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647;}
const pick=(random,list)=>list[Math.floor(random()*list.length)];
// --- simulation ---------------------------------------------------------------
// Nodes and links fade in ('in'), live, and fade out ('out'); the graph keeps
// every input fed from an earlier column and every output used where possible.
export function createGraph(seed=1701){
 const random=seeded(seed),nodes=[],links=[];let nextId=1,clock=0,nextChange=2.4;
 const alive=n=>n.state!=='out',liveNodes=()=>nodes.filter(alive),liveLinks=()=>links.filter(l=>l.state!=='out');
 function addNode(tpl,instant){const n={id:nextId++,tpl,col:tpl.col,appear:instant?1:0,state:instant?'live':'in'};nodes.push(n);return n;}
 function addLink(a,ao,b,bi,instant){links.push({a,ao,b,bi,type:a.tpl.outs[ao][1],grow:instant?1:0,state:instant?'live':'in'});}
 const fed=(n,i)=>liveLinks().some(l=>l.b===n&&l.bi===i);
 // Feed every free input of n from an earlier node, preferring a matching type.
 function feed(n,instant,avoid=null){
  n.tpl.ins.forEach(([,type],i)=>{
   if(fed(n,i))return;
   const sources=liveNodes().filter(m=>m.col<n.col&&m.tpl.outs.length&&m!==avoid);if(!sources.length)return;
   const matching=sources.filter(m=>m.tpl.outs.some(o=>o[1]===type)),source=pick(random,matching.length?matching:sources);
   const port=Math.max(0,source.tpl.outs.findIndex(o=>o[1]===type));addLink(source,port,n,i,instant);
  });
 }
 // Give n a consumer in a later column if none of its outputs is used.
 function use(n,instant){
  if(!n.tpl.outs.length||liveLinks().some(l=>l.a===n))return;
  const targets=liveNodes().filter(m=>m.col>n.col&&m.tpl.ins.length);if(!targets.length)return;
  const target=pick(random,targets),free=target.tpl.ins.map((_,i)=>i).filter(i=>!fed(target,i)),port=free.length?pick(random,free):Math.floor(random()*target.tpl.ins.length);
  for(const l of liveLinks())if(l.b===target&&l.bi===port)l.state='out';
  addLink(n,Math.floor(random()*n.tpl.outs.length),target,port,instant);
 }
 function repair(instant){for(const n of liveNodes())feed(n,instant);for(const n of liveNodes())use(n,instant);}
 for(const name of START)addNode(TEMPLATES.find(t=>t.name===name),true);
 repair(true);
 function change(){
  const live=liveNodes(),count=live.length,r=random(),roomy=TEMPLATES.filter(t=>live.filter(n=>n.col===t.col).length<PER_COLUMN);
  let action=count<=MIN_NODES?'add':count>=MAX_NODES?'remove':r<.36?'add':r<.68?'remove':'rewire';
  if(action==='add'&&!roomy.length)action='remove';
  if(action==='add'){
   // Prefer templates that are missing, in columns with room.
   const weights=TEMPLATES.map(t=>roomy.includes(t)?1/(1+3*live.filter(n=>n.tpl===t).length):0),sum=weights.reduce((a,b)=>a+b);
   let x=random()*sum,tpl=TEMPLATES[0];for(let i=0;i<TEMPLATES.length;i++){x-=weights[i];if(x<=0){tpl=TEMPLATES[i];break;}}
   const n=addNode(tpl,false);feed(n,false);use(n,false);
  }else if(action==='remove'){
   const keep=c=>live.filter(n=>n.col===c).length<=1;
   const candidates=live.filter(n=>!keep(n.col)&&n.appear>=1);if(!candidates.length)return;
   const n=pick(random,candidates);n.state='out';for(const l of links)if(l.a===n||l.b===n)l.state='out';
   repair(false);
  }else{
   const options=liveLinks().filter(l=>l.grow>=1);if(!options.length)return;
   const l=pick(random,options);l.state='out';feed(l.b,false,l.a);use(l.a,false);
  }
 }
 function step(dt){
  clock+=dt;
  for(const n of nodes)n.appear=Math.max(0,Math.min(1,n.appear+(n.state==='out'?-2.6:2.4)*dt));
  for(const n of nodes)if(n.state==='in'&&n.appear>=1)n.state='live';
  for(const l of links)l.grow=Math.max(0,Math.min(1,l.grow+(l.state==='out'?-2.8:2.2)*dt));
  for(const l of links)if(l.state==='in'&&l.grow>=1)l.state='live';
  for(let i=links.length-1;i>=0;i--)if(links[i].state==='out'&&links[i].grow<=0)links.splice(i,1);
  for(let i=nodes.length-1;i>=0;i--)if(nodes[i].state==='out'&&nodes[i].appear<=0)nodes.splice(i,1);
  if(clock>=nextChange){change();nextChange=clock+1.9+random()*1.3;}
 }
 return{nodes,links,step,get clock(){return clock;}};
}
// A run moves through the columns: each column works for 0.85 s, every 1.25 s.
export const RUN={step:1.25,work:.85,cycle:7.4,first:421};
export function runState(clock){
 const phase=clock%RUN.cycle;
 return{phase,run:RUN.first+Math.floor(clock/RUN.cycle),column:c=>{const start=c*RUN.step;return phase<start?0:phase>start+RUN.work?2:1+(phase-start)/RUN.work;}};
}
// --- drawing ------------------------------------------------------------------
const VIEW_WIDTH=760,NODE_W=124,TITLE=17,PORT=13,ROW=14;
const nodeHeight=t=>TITLE+6+Math.max(t.ins.length,t.outs.length,1)*PORT+ROW+8;
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function bezier(x1,y1,x2,y2,u){
 const d=Math.max(28,Math.abs(x2-x1)*.5),a=x1+d,b=x2-d,v=1-u;
 return[v*v*v*x1+3*v*v*u*a+3*v*u*u*b+u*u*u*x2,v*v*v*y1+3*v*v*u*y1+3*v*u*u*y2+u*u*u*y2];
}
function rgba(hex,a){const n=parseInt(hex.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${a})`;}
export function createNodeFlow(canvas,{seed=1701}={}){
 if(!canvas?.getContext)return{dispose(){}};
 const ctx=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const graph=createGraph(seed),places=new Map();
 let last=null,lastDraw=-Infinity,raf=0,visible=false,disposed=false;
 // Settle the graph a little so the first frame already shows a run.
 for(let i=0;i<60;i++)graph.step(1/30);
 function layout(viewH){
  const pad=14,colGap=(VIEW_WIDTH-2*pad-NODE_W)/(COLS-1),target=new Map();
  for(let c=0;c<COLS;c++){
   const column=graph.nodes.filter(n=>n.col===c).sort((a,b)=>a.id-b.id),heights=column.map(n=>nodeHeight(n.tpl)),gap=10;
   const total=heights.reduce((a,b)=>a+b,0)+gap*Math.max(0,column.length-1);let y=(viewH-total)/2;
   column.forEach((n,i)=>{target.set(n,[pad+c*colGap,y]);y+=heights[i]+gap;});
  }
  return target;
 }
 function port(n,side,i){const p=places.get(n);return[side==='out'?p[0]+NODE_W:p[0],p[1]+TITLE+6+i*PORT+PORT/2];}
 function render(now){
  const dt=last===null?0:Math.min(.1,Math.max(0,(now-last)/1000));last=now;
  if(!reduced.matches)graph.step(dt);
  const W=Math.max(1,canvas.clientWidth),H=Math.max(1,canvas.clientHeight),dpr=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
  const k=W/VIEW_WIDTH,viewH=H/k,clock=graph.clock,run=runState(clock);
  ctx.setTransform(dpr*k,0,0,dpr*k,0,0);ctx.clearRect(0,0,VIEW_WIDTH,viewH);
  // Dot grid, drifting slowly like a panned canvas.
  const shift=(clock*3)%16;ctx.fillStyle='rgba(79,153,255,.13)';
  for(let x=-shift;x<VIEW_WIDTH;x+=16)for(let y=(-shift*.5)%16;y<viewH;y+=16)ctx.fillRect(x,y,1,1);
  // Nodes glide to their slots when the graph changes.
  const target=layout(viewH),ease=1-Math.exp(-dt*6);
  for(const n of graph.nodes){const t=target.get(n),p=places.get(n);if(!p)places.set(n,[...t]);else{p[0]+=(t[0]-p[0])*(reduced.matches?1:ease);p[1]+=(t[1]-p[1])*(reduced.matches?1:ease);}}
  for(const n of [...places.keys()])if(!graph.nodes.includes(n))places.delete(n);
  // Links behind the nodes: soft halo, core line, packets while data flows.
  for(const l of graph.links){
   if(!places.has(l.a)||!places.has(l.b))continue;
   const [x1,y1]=port(l.a,'out',l.ao),[x2,y2]=port(l.b,'in',l.bi),color=TYPES[l.type],steps=26,upto=Math.max(0,l.grow);
   const flow=run.column(l.a.col)>=2&&run.column(l.b.col)===0?Math.min(1,(run.phase-(l.a.col*RUN.step+RUN.work))/((l.b.col-l.a.col)*RUN.step-RUN.work)):-1;
   ctx.beginPath();for(let s=0;s<=steps;s++){const u=s/steps*upto,[x,y]=bezier(x1,y1,x2,y2,u);s?ctx.lineTo(x,y):ctx.moveTo(x,y);}
   ctx.lineCap='round';ctx.strokeStyle=rgba(color,.13+(flow>=0?.12:0));ctx.lineWidth=5;ctx.stroke();
   ctx.strokeStyle=rgba(color,.72);ctx.lineWidth=1.5;ctx.stroke();
   if(flow>=0&&flow<=1&&l.grow>=1){
    const [px,py]=bezier(x1,y1,x2,y2,flow);
    ctx.fillStyle=rgba(color,.25);ctx.beginPath();ctx.arc(px,py,6,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,py,2.2,0,Math.PI*2);ctx.fill();
   }
  }
  // Nodes.
  const live=graph.nodes.filter(n=>n.state!=='out');let done=0;
  for(const n of graph.nodes){
   const [x,y]=places.get(n),t=n.tpl,h=nodeHeight(t),state=run.column(n.col),a=n.appear,[bar,accent]=KINDS[t.kind];
   if(n.state!=='out'&&state>=2)done++;
   ctx.save();ctx.globalAlpha=a;ctx.translate(x+NODE_W/2,y+h/2);ctx.scale(.9+.1*a,.9+.1*a);ctx.translate(-NODE_W/2,-h/2);
   const running=state>=1&&state<2;
   if(running){roundRect(ctx,-3,-3,NODE_W+6,h+6,9);ctx.strokeStyle='rgba(143,220,255,.22)';ctx.lineWidth=4;ctx.stroke();}
   roundRect(ctx,0,0,NODE_W,h,6);ctx.fillStyle='rgba(6,14,30,.96)';ctx.fill();
   ctx.strokeStyle=running?'#8fdcff':state>=2?'#2d5a8a':'#1d3a63';ctx.lineWidth=running?1.4:1;ctx.stroke();
   // Title bar with the kind's colour.
   ctx.save();roundRect(ctx,0,0,NODE_W,h,6);ctx.clip();ctx.fillStyle=bar;ctx.fillRect(0,0,NODE_W,TITLE);ctx.fillStyle=accent;ctx.fillRect(0,0,2,TITLE);ctx.restore();
   ctx.fillStyle=accent;ctx.beginPath();ctx.arc(9,TITLE/2,2.4,0,Math.PI*2);ctx.fill();
   ctx.font=`600 8px ${FONT}`;ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillStyle='#d6e6ff';ctx.fillText(label(t.name),16,TITLE/2+.5);
   ctx.font=`7px ${FONT}`;ctx.textAlign='right';ctx.fillStyle=running?'#8fdcff':'#4f6f96';ctx.fillText(running?`${Math.round((state-1)*100)}%`:state>=2?'✓':`#${n.id}`,NODE_W-6,TITLE/2+.5);
   // Ports with labels; a filled dot means connected.
   ctx.font=`7px ${FONT}`;
   t.ins.forEach(([name,type],i)=>{const py=TITLE+6+i*PORT+PORT/2,on=graph.links.some(l=>l.b===n&&l.bi===i&&l.grow>.95);
    ctx.beginPath();ctx.arc(0,py,3,0,Math.PI*2);ctx.fillStyle=on?TYPES[type]:'#061020';ctx.fill();ctx.strokeStyle=TYPES[type];ctx.lineWidth=1;ctx.stroke();
    ctx.textAlign='left';ctx.fillStyle='#7f9ccc';ctx.fillText(label(name),7,py+.5);});
   t.outs.forEach(([name,type],i)=>{const py=TITLE+6+i*PORT+PORT/2,on=graph.links.some(l=>l.a===n&&l.ao===i&&l.grow>.95);
    ctx.beginPath();ctx.arc(NODE_W,py,3,0,Math.PI*2);ctx.fillStyle=on?TYPES[type]:'#061020';ctx.fill();ctx.strokeStyle=TYPES[type];ctx.lineWidth=1;ctx.stroke();
    ctx.textAlign='right';ctx.fillStyle='#9fbbe0';ctx.fillText(label(name),NODE_W-7,py+.5);});
   // Widget row and progress bar.
   const wy=TITLE+6+Math.max(t.ins.length,t.outs.length,1)*PORT+1;
   roundRect(ctx,6,wy,NODE_W-12,ROW-2,3);ctx.fillStyle='#0b1a31';ctx.fill();
   ctx.textAlign='left';ctx.fillStyle='#5f7fa8';ctx.fillText(label(t.row[0]),10,wy+ROW/2-.5);ctx.textAlign='right';ctx.fillStyle='#b8d2f2';ctx.fillText(label(t.row[1]),NODE_W-10,wy+ROW/2-.5);
   if(state>=1){ctx.fillStyle=running?'#8fdcff':'rgba(79,153,255,.45)';ctx.fillRect(6,h-4,(NODE_W-12)*Math.min(1,state-1),1.6);}
   ctx.restore();
  }
  // Run status in the corner.
  ctx.font=`7px ${FONT}`;ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle='#4f6f96';
  ctx.fillText(`${tr('RUN','LAUF')} #${String(run.run).padStart(4,'0')} · ${done}/${live.length} NODES · ${run.phase.toFixed(1)} S`,6,viewH-5);
  canvas.dataset.renderState='ready';canvas.dataset.nodes=String(live.length);
 }
 function frame(now){
  raf=0;if(disposed||document.hidden||!visible)return;
  if(reduced.matches){render(now);return;}
  if(now-lastDraw>=1000/30-2){lastDraw=now;render(now);}
  raf=requestAnimationFrame(frame);
 }
 function wake(){if(!raf&&!disposed&&visible&&!document.hidden)raf=requestAnimationFrame(frame);}
 const observer=new IntersectionObserver(entries=>{for(const e of entries)visible=e.isIntersecting;if(!visible)last=null;wake();},{rootMargin:'40px'});
 const resize=new ResizeObserver(wake);observer.observe(canvas);resize.observe(canvas);
 const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=null;}else wake();};
 document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',wake);
 function dispose(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',wake);}
 window.addEventListener('pagehide',dispose,{once:true});
 return{dispose,graph};
}
