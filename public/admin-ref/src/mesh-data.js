// Compact triangle meshes for the Easter eggs (format 'AIM1', written by the
// site's model tool from the original GLB files): quantised positions plus
// indices. Also a small WebGL helper shared by the polygon renderers.
export function decodeMesh(buffer){
 const view=new DataView(buffer);
 if(buffer.byteLength<40||String.fromCharCode(...new Uint8Array(buffer,0,4))!=='AIM1')throw new Error('Unknown mesh format');
 const vertices=view.getUint32(4,true),triangles=view.getUint32(8,true),extrude=view.getFloat32(36,true);
 const min=[0,1,2].map(k=>view.getFloat32(12+k*4,true)),span=[0,1,2].map(k=>view.getFloat32(24+k*4,true));
 const wide=vertices>65535,posBytes=vertices*6,at=40+posBytes+(4-(40+posBytes)%4)%4;
 if(buffer.byteLength!==at+triangles*3*(wide?4:2))throw new Error('Mesh size mismatch');
 const q=new Uint16Array(buffer,40,vertices*3),positions=new Float32Array(vertices*3);
 for(let i=0;i<q.length;i++)positions[i]=min[i%3]+q[i]/65535*span[i%3];
 const indices=wide?new Uint32Array(buffer,at,triangles*3):new Uint16Array(buffer,at,triangles*3);
 for(const i of indices)if(i>=vertices)throw new Error('Mesh index out of range');
 return{positions,indices,extrude,vertices,triangles};
}
export async function fetchMesh(url){
 const response=await fetch(url);if(!response.ok)throw new Error(`Mesh ${response.status}`);
 return decodeMesh(await response.arrayBuffer());
}
// Interleaved vertex layout used by both renderers (32 bytes per vertex):
// position (3 floats), anchor (3 floats: shard or triangle centre),
// normal (4 signed bytes), info (4 unsigned bytes, meaning per renderer).
export const STRIDE=32;
export function createGL(canvas,attributes,vertexSource,fragmentSource){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,powerPreference:'high-performance'});
 if(!gl)return null;
 const derivatives=!!gl.getExtension('OES_standard_derivatives');
 const header=derivatives?'#extension GL_OES_standard_derivatives : enable\n#define EDGES 1\n':'';
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
 function program(vs,fs){
  const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,header+'precision mediump float;\n'+fs);
  gl.attachShader(p,v);gl.attachShader(p,f);attributes.forEach((name,slot)=>gl.bindAttribLocation(p,slot,name));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  gl.deleteShader(v);gl.deleteShader(f);
  const uniforms={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const u=gl.getActiveUniform(p,i);uniforms[u.name]=gl.getUniformLocation(p,u.name);}
  return{program:p,uniforms};
 }
 const main=program(vertexSource,fragmentSource);
 // Upload the interleaved mesh and bind the four attributes.
 function mesh(data){
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const bind=()=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,STRIDE,0);
   gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,STRIDE,12);
   gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.BYTE,true,STRIDE,24);
   gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,STRIDE,28);};
  return{buffer,bind,count:data.byteLength/STRIDE};
 }
 return{gl,derivatives,program,main,mesh};
}
// Writes one vertex into an interleaved ArrayBuffer (see STRIDE).
export function vertexWriter(count){
 const buffer=new ArrayBuffer(count*STRIDE),f=new Float32Array(buffer),b=new Int8Array(buffer),u=new Uint8Array(buffer);let i=0;
 return{buffer,write(p,a,n,info){const o=i*8,c=i*STRIDE;f[o]=p[0];f[o+1]=p[1];f[o+2]=p[2];f[o+3]=a[0];f[o+4]=a[1];f[o+5]=a[2];
  b[c+24]=Math.round(n[0]*127);b[c+25]=Math.round(n[1]*127);b[c+26]=Math.round(n[2]*127);b[c+27]=0;
  u[c+28]=Math.round(info[0]*255);u[c+29]=Math.round(info[1]*255);u[c+30]=Math.round(info[2]*255);u[c+31]=Math.round(info[3]*255);i++;},
  get written(){return i;}};
}
