import {randomSeed} from './shapes.js';
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
// The original 3x5 grid is drawn a little tighter and higher (SQUEEZE, LIFT);
// a fourth, staggered row above it fills the upper part of the view.
const SQUEEZE=.87,LIFT=.15,TOP_ROW=4;
export function createNeurons(){
 const rnd=randomSeed(812),extra=randomSeed(1701),cells=[],branches=[],axons=[];
 for(let row=0;row<3;row++)for(let col=0;col<5;col++)cells.push({x:(col-2)*.83+(rnd()-.5)*.55,y:((row-1)*.86+(rnd()-.5)*.45)*SQUEEZE+LIFT,z:(rnd()-.5)*3.8,r:.032+rnd()*.018,phase:rnd()*6.28});
 const original=cells.length;
 // Own random stream for the added row, so the original cells keep their shape.
 for(let col=0;col<TOP_ROW;col++)cells.push({x:(col-(TOP_ROW-1)/2)*.95+(extra()-.5)*.5,y:(1.12+(extra()-.5)*.35)*SQUEEZE+LIFT,z:(extra()-.6)*2.4,r:.03+extra()*.016,phase:extra()*6.28});
 function grow(start,angle,length,depth,random=rnd){
  const end={x:start.x+Math.cos(angle)*length,y:start.y+Math.sin(angle)*length,z:start.z+(random()-.5)*length*2.2};
  const mid=lerp(start,end,.5);mid.x+=(random()-.5)*length*.25;mid.y+=(random()-.5)*length*.25;
  branches.push({points:[start,mid,end],depth});
  if(depth>0)for(const side of [-1,1])grow(end,angle+side*(.3+random()*.45),length*(.48+random()*.15),depth-1,random);
 }
 cells.forEach((cell,index)=>{const random=index<original?rnd:extra;for(let i=0;i<7;i++)grow(cell,i*6.28/7+random()*.35,.14+random()*.12,2,random);});
 const pairs=new Set();
 cells.forEach((a,i)=>{const nearest=cells.map((b,j)=>({j,d:(a.x-b.x)**2+(a.y-b.y)**2})).filter(b=>b.j!==i).sort((a,b)=>a.d-b.d).slice(0,3);
 for(const {j} of nearest){const key=[Math.min(i,j),Math.max(i,j)].join('-');if(pairs.has(key))continue;pairs.add(key);
 const b=cells[j],dx=b.x-a.x,dy=b.y-a.y,bend=(rnd()-.5)*.7,c1={x:a.x+dx*.32-dy*bend,y:a.y+dy*.32+dx*bend,z:a.z+.65},c2={x:a.x+dx*.72+dy*bend,y:a.y+dy*.72-dx*bend,z:b.z-.65};
 const points=Array.from({length:49},(_,k)=>{const t=k/48,u=1-t;return{x:u*u*u*a.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*c1.y+3*u*t*t*c2.y+t*t*t*b.y,z:u*u*u*a.z+3*u*u*t*c1.z+3*u*t*t*c2.z+t*t*t*b.z};});
 axons.push({points,from:i,to:j,delay:rnd()*8,period:5+rnd()*5,duration:1.2+rnd()*.9});
 }});
 return{cells,branches,axons};
}
export function neuronTargets(network,count){
 const rnd=randomSeed(934),paths=[...network.branches,...network.axons];
 return Array.from({length:count},()=>{if(rnd()<.16){const c=network.cells[Math.floor(rnd()*network.cells.length)],a=rnd()*6.28,r=Math.sqrt(rnd())*c.r;return{x:c.x+Math.cos(a)*r,y:c.y+Math.sin(a)*r,z:c.z,tone:.72};}
 const path=paths[Math.floor(rnd()*paths.length)].points,u=rnd()*(path.length-1),i=Math.floor(u);return{...lerp(path[i],path[Math.min(i+1,path.length-1)],u-i),tone:.3+rnd()*.4};});
}
// Perspective camera shared by the rendered network and the outgoing particle morph.
export function createNeuronCamera(time,zoom=1){
 const t=time-22.4,yaw=-.42+Math.sin(t*.21)*.48,pitch=.13+Math.sin(t*.17)*.14;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const slide=Math.sin(t*.24)*.18,lift=Math.sin(t*.19)*.09,dolly=.15+Math.sin(t*.16)*.25;
 return (p,out={})=>{
  const x=p.x*cy+p.z*sy,z=-p.x*sy+p.z*cy;
  out.x=(x-slide)*zoom;out.y=(p.y*cp-z*sp-lift)*zoom;
  out.z=(p.y*sp+z*cp)*zoom+dolly*zoom;
  return out;
 };
}
const renderCaches=new WeakMap();
function prepareNetwork(network){
 const points=[],ids=new Map();
 const id=p=>{if(!ids.has(p)){ids.set(p,points.length);points.push(p);}return ids.get(p);};
 const items=[...network.branches.map(b=>({ids:b.points.map(id),branch:b.depth})),
  ...network.axons.map((a,i)=>({ids:a.points.map(id),axon:a,index:i})),
  ...network.cells.map((c,i)=>({ids:[id(c)],cell:c,index:i}))];
 // Small pre-rendered glows replace repeated shadow filters and radial gradients.
 // Every fifth cell and axon carries the red accent (as the brain regions and agents).
 const sprites=['79,153,255','255,38,62'].map(rgb=>{
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const gradient=g.createRadialGradient(32,32,0,32,32,32);gradient.addColorStop(0,`rgba(${rgb},.85)`);gradient.addColorStop(.18,`rgba(${rgb},${rgb==='255,38,62'?.65:.4})`);gradient.addColorStop(1,`rgba(${rgb},0)`);
  g.fillStyle=gradient;g.fillRect(0,0,64,64);return c;
 });
 return {points,items,projected:new Array(points.length),activity:new Float32Array(network.cells.length),sprites};
}
export function drawNeurons(ctx,network,project,time,alpha=1,zoom=1){
 if(alpha<=0)return;
 let cache=renderCaches.get(network);if(!cache){cache=prepareNetwork(network);renderCaches.set(network,cache);}
 const {points,items,projected,activity,sprites}=cache,camera=createNeuronCamera(time,zoom),world={};
 for(let i=0;i<points.length;i++){camera(points[i],world);projected[i]=project(world.x,world.y,world.z,0);}
 activity.fill(0);
 for(const item of items){
  item.z=item.ids.reduce((sum,i)=>sum+projected[i].z,0)/item.ids.length;
  if(item.axon){const a=item.axon,cycle=((time-a.delay)%a.period+a.period)%a.period;
   item.progress=cycle/a.duration;
   if(item.progress<=1)activity[a.from]=Math.max(activity[a.from],Math.max(0,1-item.progress*5));
   else if(cycle<a.duration+.6)activity[a.to]=Math.max(activity[a.to],1-(cycle-a.duration)/.6);
  }
 }
 // Far branches first, foreground cells last: overlaps convey real spatial order.
 items.sort((a,b)=>a.z-b.z);
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 function line(ids,start=0,end=ids.length-1){ctx.beginPath();for(let j=start;j<=end;j++){const p=projected[ids[j]];j===start?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);}}
 for(const item of items){
  const depth=Math.max(.2,Math.min(1,(item.z+2.7)/5)),perspective=projected[item.ids[0]].p;
  ctx.globalAlpha=alpha*(.25+.75*depth);
  if(item.cell){
   const p=projected[item.ids[0]],r=Math.max(1.8,item.cell.r*130*perspective*zoom),hot=activity[item.index],coral=item.index%5===0;
   const diameter=r*(8+hot*3)*(coral?1.25:1);ctx.drawImage(sprites[coral?1:0],p.x-diameter/2,p.y-diameter/2,diameter,diameter);
   ctx.fillStyle=coral?'#ff263e':'#78caff';ctx.beginPath();
   for(let k=0;k<=20;k++){const angle=k/20*Math.PI*2,radius=r*(1+.16*Math.sin(angle*5+item.cell.phase));const x=p.x+Math.cos(angle)*radius,y=p.y+Math.sin(angle)*radius;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.fill();
   ctx.fillStyle=coral?'#ff263e':'#dbf6ff';ctx.beginPath();ctx.arc(p.x-r*.23,p.y-r*.25,r*.27,0,Math.PI*2);ctx.fill();
  }else{
   const coral=item.axon&&item.index%5===0;
   ctx.strokeStyle=coral?'#ff263e':item.axon?'#187de5':item.branch===2?'#459eff':'#215c9c';
   ctx.lineWidth=(item.axon?1:item.branch===2?1:.5)*Math.min(1.8,perspective);line(item.ids);ctx.stroke();
   if(item.axon&&item.progress<=1){
    const end=item.progress*(item.ids.length-1),head=Math.floor(end),tail=Math.max(0,head-6),a=projected[item.ids[head]],b=projected[item.ids[Math.min(head+1,item.ids.length-1)]],f=end-head;
    const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,r=2*Math.min(1.8,a.p);
    ctx.globalAlpha=alpha*(.45+.55*depth);ctx.strokeStyle=coral?'#ff263e':'#9be3ff';ctx.lineWidth=r;line(item.ids,tail,head);ctx.lineTo(x,y);ctx.stroke();
    ctx.drawImage(sprites[coral?1:0],x-r*7,y-r*7,r*14,r*14);
    ctx.fillStyle=coral?'#ff263e':'#e1faff';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   }
  }
 }
 ctx.restore();
}
export function neuralFrame(t){
 const phases=[['title','swarm',2.6,'dissolving-title'],['swarm','swarm',4,'swarm'],['swarm','brain',5,'forming-brain'],['brain','brain',3.2,'brain'],['brain','neurons',5,'zoom'],['neurons','neurons',3.75,'neurons'],['neurons','brain',4,'zoom-out'],['brain','finale',6,'forming-finale']];
 let remaining=t;for(const [from,to,duration,phase] of phases){if(remaining<duration)return{from,to,progress:remaining/duration,phase};remaining-=duration;}
 return{from:'finale',to:'finale',progress:1,phase:'hold'};
}
