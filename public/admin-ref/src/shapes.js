export const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
export function randomSeed(seed=47){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
export function makeBrain(count,random=randomSeed()){
 const points=[];
 for(let i=0;i<count;i++){
  const side=i%2?1:-1;
  if(i>count*.965){const a=random()*Math.PI*2,y=-.60-random()*.25;points.push({x:Math.cos(a)*.11,y,z:Math.sin(a)*.12-.12,tone:.3+random()*.25});continue;}
  const v=random()*2-1,a=random()*Math.PI*2,s=Math.sqrt(1-v*v);
  // Two separate folded hemispheres with a central longitudinal fissure.
  const fold=Math.sin(a*12+v*9+Math.sin(v*11)*1.8)+.52*Math.sin(a*21-v*16);
  const ridge=(fold+1.52)/3.04,indent=.06*Math.pow(1-ridge,2);
  const x=side*(.018+(.94-indent)*Math.pow(s,.65)*(.5+.5*Math.cos(a)));
  const y=v*(.70-indent)+.12;
  const z=(.55-indent*2)*s*Math.sin(a);
  const light=.24+.5*Math.max(0,s*Math.sin(a)*.7+v*.3)+ridge*.15;
  points.push({x,y,z,tone:clamp(light*(.06+.94*Math.pow(ridge,1.6)))});
 }
 return points;
}
export function makeNetwork(random=randomSeed(123)){
 const nodes=Array.from({length:66},(_,i)=>{
  const y=1-2*(i+.5)/66,a=i*2.399963,r=Math.sqrt(1-y*y);
  return {x:Math.cos(a)*r*1.37,y:y*.89,z:Math.sin(a)*r*.65,phase:random()*Math.PI*2};
 });
 const edges=[];
 nodes.forEach((p,i)=>{
  const near=nodes.map((q,j)=>({j,d:(p.x-q.x)**2+(p.y-q.y)**2+(p.z-q.z)**2})).filter(q=>q.j!==i).sort((a,b)=>a.d-b.d).slice(0,4);
  near.forEach(({j})=>{if(!edges.some(e=>e[0]===j&&e[1]===i))edges.push([i,j]);});
 });return {nodes,edges};
}
export function phaseAt(time){
 if(time<2)return 'forming-brain';
 if(time<5)return 'brain';
 if(time<9)return 'network-forming';
 if(time<14)return 'network';
 if(time<18.5)return 'forming-si';
 return 'hold';
}
