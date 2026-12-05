import {randomSeed} from './shapes.js';
import {tr} from './i18n.js?v=chip96';
// Illustrative workflow only: no API requests, external data or real agent runs.
export const TERMINAL_FONT='SFMono-Regular,Consolas,"Liberation Mono",monospace';
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{const t=clamp(v);return t*t*t*(t*(t*6-15)+10);};
const between=(p,a,b)=>smooth((p-a)/(b-a));
const mix=(a,b,t)=>a+(b-a)*t;
export const agents=[
 {id:'input',name:tr('Brief','Auftrag'),detail:tr('Understand the request','Anfrage verstehen'),kind:tr('INPUT','EINGABE'),start:.62,end:.66},
 {id:'draft',name:tr('Draft','Entwurf'),detail:tr('Prepare a solution','Lösung vorbereiten'),kind:tr('AI AGENT','KI-AGENT'),start:.69,end:.76},
 {id:'check',name:tr('Review','Prüfung'),detail:tr('Check quality','Qualität prüfen'),kind:tr('AI AGENT','KI-AGENT'),start:.79,end:.88},
 {id:'result',name:tr('Result','Ergebnis'),detail:tr('Proposal ready','Vorschlag bereit'),kind:tr('OUTPUT','AUSGABE'),start:.91,end:.95},
 {id:'compare',name:tr('Match','Abgleich'),detail:tr('Check requirements','Vorgaben prüfen'),kind:tr('AI AGENT','KI-AGENT'),start:.79,end:.88},
 {id:'impulse',name:tr('IMPULSE','IMPULS'),kind:tr('ORGANIC','ORGANISCH'),shape:'organic',start:.56,end:.59},
 {id:'effect',name:tr('IMPACT','WIRKUNG'),kind:tr('ORGANIC','ORGANISCH'),shape:'organic',start:.98,end:1}
];
export const connections=[
 {from:0,to:1,start:.66,end:.69},
 {from:1,to:2,start:.76,end:.79},
 {from:2,to:3,start:.88,end:.91},
 {from:1,to:4,start:.76,end:.79,added:true},
 {from:4,to:3,start:.88,end:.91,added:true},
 {from:5,to:0,start:.59,end:.62,organic:true},
 {from:3,to:6,start:.95,end:.98,organic:true}
];
export function workflowState(progress){return agents.map(a=>progress>=a.end?'done':progress>=a.start?'active':'waiting');}
export function workflowEdges(progress){
 return connections.map(e=>({...e,
  opacity:e.organic?between(progress,.38,.45):e.added?between(progress,.24,.34):1,
  reveal:e.organic?between(progress,.44,.56):e.added?between(progress,.24,.36):1
 })).filter(e=>e.opacity>0&&e.reveal>0);
}
export function workflowLayout(width,height,progress=1,time=0){
 const mobile=width<650,baseW=mobile?360:1100,baseH=mobile?660:370;
 const scale=Math.min((width-24)/baseW,(height-54)/baseH,1.2),ox=(width-baseW*scale)/2,oy=(height-baseH*scale)/2+12;
 const initial=mobile?[[180,140],[180,265],[180,390],[180,515],[272,440],[180,46],[180,610]]:
  [[210,185],[430,185],[650,185],[870,185],[650,310],[46,185],[1054,185]];
 const final=mobile?[[180,150],[180,260],[88,380],[180,500],[272,380],[180,46],[180,610]]:
  [[192,185],[410,185],[650,110],[890,185],[650,260],[46,185],[1054,185]];
 const move=between(progress,.14,.34),branch=between(progress,.18,.36),drift=time===0?0:between(progress,0,.18);
 return{mobile,scale,nodes:agents.map((a,i)=>({...a,
  x:ox+mix(initial[i][0],final[i][0],i===4?branch:move)*scale+Math.sin(time*.43+i*1.7)*5*scale*drift,
  y:oy+mix(initial[i][1],final[i][1],i===4?branch:move)*scale+Math.sin(time*.36+i*2.1)*7*scale*drift,
  w:(a.shape==='organic'?72:144)*scale,h:(a.shape==='organic'?72:80)*scale,
  opacity:a.shape==='organic'?between(progress,.36,.45):i===4?between(progress,.18,.28):1
 }))};
}
export function edgePoints(layout,edge){
 const a=layout.nodes[edge.from],b=layout.nodes[edge.to];
 return layout.mobile?[{x:a.x,y:a.y+a.h/2},{x:a.x,y:(a.y+b.y)/2},{x:b.x,y:(a.y+b.y)/2},{x:b.x,y:b.y-b.h/2}]:
  [{x:a.x+a.w/2,y:a.y},{x:(a.x+b.x)/2,y:a.y},{x:(a.x+b.x)/2,y:b.y},{x:b.x-b.w/2,y:b.y}];
}
export function curvePoint(points,t){const [a,b,c,d]=points,u=1-t;return{x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y};}
// De Casteljau: draw a growing cable without detaching its starting point.
export function partialCurve(points,t){
 const lerp=(a,b)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}),[a,b,c,d]=points;
 const ab=lerp(a,b),bc=lerp(b,c),cd=lerp(c,d),abc=lerp(ab,bc),bcd=lerp(bc,cd);
 return[a,ab,abc,lerp(abc,bcd)];
}
function organicPaths(n,s){
 return Array.from({length:10},(_,i)=>{
  const phase=n.id==='impulse'?.3:1.7,port=i===0||i===5;
  const angle=i*Math.PI/5+(port?0:.12*Math.sin(i*2.8+phase)),ux=Math.cos(angle),uy=Math.sin(angle),bend=Math.sin(i*3.1+phase)*4*s,length=(port?36:26+10*(.5+.5*Math.sin(i*2.3+phase)))*s;
  const a={x:n.x+ux*12*s,y:n.y+uy*12*s},b={x:n.x+ux*24*s-uy*bend,y:n.y+uy*24*s+ux*bend},c={x:n.x+ux*length,y:n.y+uy*length};
  return[a,b,c];
 });
}
export function agentTargets(count,sources,view={width:1000,height:500,scale:150},progress=1){
 const layout=workflowLayout(view.width,view.height,progress),nodes=layout.nodes.filter(n=>n.opacity>0),edges=workflowEdges(progress),rnd=randomSeed(991);
 return Array.from({length:count},(_,i)=>{
  let x,y;
  if(rnd()<.28){const edge=edges[Math.floor(rnd()*edges.length)],p=curvePoint(edgePoints(layout,edge),rnd());x=p.x;y=p.y;}
  else{const source=sources?.[i],sx=source?view.width/2+source.x*view.scale:rnd()*view.width,sy=source?view.height/2-source.y*view.scale:rnd()*view.height;
   const node=nodes.reduce((best,a)=>(sx-a.x)**2+(sy-a.y)**2<(sx-best.x)**2+(sy-best.y)**2?a:best);
   if(node.shape==='organic'){
    if(rnd()<.65){const path=organicPaths(node,layout.scale)[Math.floor(rnd()*10)],u=rnd()*2,k=Math.floor(u);x=mix(path[k].x,path[k+1].x,u-k);y=mix(path[k].y,path[k+1].y,u-k);}
    else{const a=rnd()*Math.PI*2,r=(12+Math.sin(a*5)*2)*layout.scale;x=node.x+Math.cos(a)*r;y=node.y+Math.sin(a)*r;}
   }else{const side=Math.floor(rnd()*4),u=rnd();x=node.x+(side<2?(u-.5)*node.w:side===2?-node.w/2:node.w/2);y=node.y+(side>=2?(u-.5)*node.h:side===0?-node.h/2:node.h/2);}
  }
  return{x:(x-view.width/2)/view.scale,y:(view.height/2-y)/view.scale,z:0,tone:.3+rnd()*.5};
 });
}
export const agentPoint=p=>p;
function drawOrganic(ctx,n,s,active,done,time,mobile){
 const pulse=active?.7+.3*Math.sin(time*8):done?.35:.1;
 ctx.strokeStyle=active?'#83b9ff':done?'#4f99ff':'#2f639d';ctx.lineWidth=1.1*s;
 ctx.shadowColor='#4f99ff';ctx.shadowBlur=active?22:9;
 for(const [a,b,c] of organicPaths(n,s)){
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(b.x,b.y,c.x,c.y);ctx.stroke();
  const dx=c.x-b.x,dy=c.y-b.y;
  for(const direction of [-1,1]){ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+dx*.55-dy*.4*direction,b.y+dy*.55+dx*.4*direction);ctx.stroke();}
  ctx.fillStyle='#4f99ff';ctx.beginPath();ctx.arc(c.x,c.y,1.2*s,0,Math.PI*2);ctx.fill();
 }
 // Vertical ports stay fixed even as the cell body gently breathes.
 if(mobile){ctx.beginPath();ctx.moveTo(n.x,n.y-36*s);ctx.lineTo(n.x,n.y+36*s);ctx.stroke();}
 ctx.beginPath();for(let k=0;k<=48;k++){const a=k/48*Math.PI*2,r=(12+Math.sin(a*5)*2+pulse)*s,x=n.x+Math.cos(a)*r,y=n.y+Math.sin(a)*r;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();
 ctx.fillStyle=active?'#4f99ff':'#114f99';ctx.fill();ctx.stroke();ctx.shadowBlur=0;
 ctx.fillStyle='#b8dcff';ctx.beginPath();ctx.arc(n.x,n.y,2.2*s,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=active?'#b8dcff':'#6b98cb';ctx.textAlign=mobile?'left':'center';ctx.font=`${9*s}px ${TERMINAL_FONT}`;
 ctx.fillText(n.name,mobile?n.x+48*s:n.x,mobile?n.y:n.y+50*s);
}
// Entry uses scene seconds (1.5x wall time): .9 seconds = ~600 ms on screen.
export function workflowEntryOpacity(index,seconds=Infinity){return smooth((seconds-index*.15)/.9);}
export function drawAgents(ctx,project,time,alpha=1,progress=0,entrySeconds=Infinity){
 if(alpha<=0)return;
 const dpr=ctx.getTransform().a,width=ctx.canvas.width/dpr,height=ctx.canvas.height/dpr,layout=workflowLayout(width,height,progress,time),s=layout.scale,states=workflowState(progress);
 ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.textBaseline='middle';
 ctx.fillStyle='#0d2340';for(let x=20;x<width;x+=22)for(let y=30;y<height-16;y+=22)ctx.fillRect(x,y,1,1);
 for(const edge of workflowEdges(progress)){
  ctx.globalAlpha=alpha*edge.opacity*Math.min(workflowEntryOpacity(edge.from,entrySeconds),workflowEntryOpacity(edge.to,entrySeconds));
  const full=edgePoints(layout,edge),p=partialCurve(full,edge.reveal),active=progress>=edge.start&&progress<edge.end,complete=progress>=edge.end;
  ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);ctx.bezierCurveTo(p[1].x,p[1].y,p[2].x,p[2].y,p[3].x,p[3].y);ctx.lineWidth=(active?2.2:1.3)*s;ctx.strokeStyle=active?'#99e7ff':complete?'#168cff':'#245e9b';ctx.shadowColor='#008cff';ctx.shadowBlur=active?19:complete?9:3;ctx.stroke();ctx.shadowBlur=0;
  const tip=p[3],angle=Math.atan2(tip.y-p[2].y,tip.x-p[2].x);ctx.beginPath();ctx.moveTo(tip.x,tip.y);ctx.lineTo(tip.x-Math.cos(angle-.5)*5*s,tip.y-Math.sin(angle-.5)*5*s);ctx.lineTo(tip.x-Math.cos(angle+.5)*5*s,tip.y-Math.sin(angle+.5)*5*s);ctx.closePath();ctx.fillStyle=complete||active?'#4f99ff':'#315b8d';ctx.fill();
  if(active||edge.reveal<1){const u=active?(progress-edge.start)/(edge.end-edge.start):edge.reveal,q=curvePoint(full,u);ctx.shadowColor='#4f99ff';ctx.shadowBlur=22;ctx.fillStyle='#e2f3ff';ctx.beginPath();ctx.arc(q.x,q.y,2.7*s,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
 }
 layout.nodes.forEach((n,i)=>{
  if(n.opacity<=0)return;ctx.globalAlpha=alpha*n.opacity*workflowEntryOpacity(i,entrySeconds);
  const state=states[i],active=state==='active',done=state==='done';
  if(n.shape==='organic'){drawOrganic(ctx,n,s,active,done,time,layout.mobile);return;}
  const adding=i===4&&progress<.38,left=n.x-n.w/2,top=n.y-n.h/2;
  ctx.fillStyle=active||adding?'#071b36':'#050c17';ctx.strokeStyle=active||adding?'#4f99ff':done?'#245ca5':'#2b4566';ctx.lineWidth=active||adding?1.7:1;ctx.shadowColor='#008cff';ctx.shadowBlur=active||adding?24:done?11:4;ctx.beginPath();ctx.roundRect(left,top,n.w,n.h,7*s);ctx.fill();ctx.stroke();ctx.shadowBlur=0;
  ctx.fillStyle=active||adding?'#83b9ff':'#6089b8';ctx.font=`${8.5*s}px ${TERMINAL_FONT}`;ctx.textAlign='left';ctx.fillText(adding?tr('PARALLEL AGENT','PARALLELER AGENT'):n.kind,left+10*s,top+14*s);
  ctx.fillStyle='#deedff';ctx.font=`500 ${14*s}px ${TERMINAL_FONT}`;ctx.fillText(n.name,left+10*s,top+34*s);
  ctx.font=`${10*s}px ${TERMINAL_FONT}`;ctx.fillStyle=done?'#9fc9ff':'#7494b9';ctx.fillText(adding?tr('Merging','Wird eingebunden'):done?(n.id==='result'?tr('Proposal ready','Vorschlag bereit'):tr('Done','Abgeschlossen')):active?n.detail:progress<.56?tr('Ready','Bereit'):tr('Waiting for input','Wartet auf Eingang'),left+10*s,top+58*s);
  ctx.fillStyle=done?'#83b9ff':active||adding?'#4f99ff':'#294b73';ctx.beginPath();ctx.arc(left+n.w-10*s,top+14*s,2.5*s,0,Math.PI*2);ctx.fill();
  const ports=layout.mobile?[[n.x,top],[n.x,top+n.h]]:[[left,n.y],[left+n.w,n.y]];ctx.fillStyle='#001a42';ctx.strokeStyle=active||done||adding?'#4f99ff':'#315272';for(const [x,y] of ports){ctx.beginPath();ctx.arc(x,y,3.4*s,0,Math.PI*2);ctx.fill();ctx.stroke();}
  if(active){ctx.fillStyle='#0049bb';ctx.fillRect(left+10*s,top+n.h-6*s,(n.w-20*s)*clamp((progress-n.start)/(n.end-n.start)),2*s);}
 });
 ctx.globalAlpha=alpha;ctx.textAlign='center';ctx.font=`${Math.max(9,10*s)}px ${TERMINAL_FONT}`;ctx.fillStyle='#628ab9';ctx.fillText(tr('EXAMPLE · AGENT WORKFLOW','BEISPIEL · AGENTEN-WORKFLOW'),width/2,18);ctx.restore();
}
