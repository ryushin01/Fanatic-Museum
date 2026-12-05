import {randomSeed} from './shapes.js';
// Loader for the baked, uncompressed GLBs shipped with this site. Node transforms,
// skin bind poses and orientation have already been baked by prepare.mjs.
export function sampleGLB(buffer,count,seed=87){
 const v=new DataView(buffer);if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2)throw new Error('Invalid GLB');
 const jsonSize=v.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonSize)));
 const bin=28+jsonSize;
 function accessor(id){const a=j.accessors[id],b=j.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3}[a.type],bytes={5121:1,5123:2,5125:4,5126:4}[a.componentType];
 if(!n||!bytes)throw new Error('Unsupported accessor');
 const read={5121:'getUint8',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];
 return {count:a.count,get:(i,k=0)=>v[read](bin+(b.byteOffset||0)+(a.byteOffset||0)+i*(b.byteStride||n*bytes)+k*bytes,true)};}
 const triangles=[];let area=0;
 for(const mesh of j.meshes)for(const p of mesh.primitives){
 const pos=accessor(p.attributes.POSITION),normal=accessor(p.attributes.NORMAL),idx=p.indices===undefined?null:accessor(p.indices);
 for(let t=0;t<(idx?.count??pos.count);t+=3){
 const ids=[0,1,2].map(k=>idx?idx.get(t+k):t+k),points=ids.map(i=>[pos.get(i,0),pos.get(i,1),pos.get(i,2)]);
 const [a,b,c]=points,ab=b.map((x,k)=>x-a[k]),ac=c.map((x,k)=>x-a[k]);
 const cross=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]],weight=Math.hypot(...cross)/2;
 if(weight>1e-12){area+=weight;triangles.push({area,points,normals:ids.map(i=>[normal.get(i,0),normal.get(i,1),normal.get(i,2)])});}
 }}
 if(!triangles.length)throw new Error('Empty model');
 const random=randomSeed(seed);
 return Array.from({length:count},()=>{const pick=random()*area;let lo=0,hi=triangles.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(triangles[mid].area<pick)lo=mid+1;else hi=mid;}
 const tri=triangles[lo],r=Math.sqrt(random()),s=random(),weights=[1-r,r*(1-s),r*s];
 const mix=arr=>[0,1,2].map(k=>weights.reduce((sum,w,i)=>sum+w*arr[i][k],0));
 const [x,y,z]=mix(tri.points),n=mix(tri.normals),length=Math.hypot(...n)||1;
 return{x,y,z,nx:n[0]/length,ny:n[1]/length,nz:n[2]/length,tone:.45};});
}
export async function loadModelParticles(kind,count){const response=await fetch(new URL(`../assets/models/${kind}.glb`,import.meta.url));if(!response.ok)throw new Error(`Model ${kind}: ${response.status}`);return sampleGLB(await response.arrayBuffer(),count,87+kind.length);}
