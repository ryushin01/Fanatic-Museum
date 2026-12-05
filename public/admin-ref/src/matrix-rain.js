/* Digital rain for the NEO sequence. Three depth layers of glyph columns: small
 * and dim at the back, large and bright in front. Each column keeps its glyphs
 * in place and changes a few of them every frame; drops run down as a bright
 * leading glyph with a fading trail, several per column on the back layers.
 * All glyphs come from one pre-rendered atlas (brightness levels, normal and
 * mirrored), so a frame is only drawImage calls. Visual only.
 *
 * The operator's face appears in the rain: drops run down and leave the face
 * behind them in the same glyphs, it holds for a while with drops passing
 * through, then falling drops wash it out again. The face comes from a small
 * grey map (assets/neo-face.png, 96 px wide), not from a photo.
 */
const GLYPHS=[...'ｦｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789AINTJZ:.=*+<>¦'];
const FONT='ui-monospace,SFMono-Regular,"Hiragino Sans","Yu Gothic",Consolas,monospace';
export const LEVELS=8;
// cell: CSS px per glyph; gain: brightness of the layer; drops: per column;
// speed: cells per second; trail: glyphs behind the head.
export const LAYERS=[
 {cell:11,gain:.55,drops:2,speed:[4,9],trail:[14,36],head:false},
 {cell:15,gain:.8,drops:1.5,speed:[6,13],trail:[16,40],head:true},
 {cell:21,gain:1,drops:1,speed:[8,18],trail:[18,44],head:true}
];
// Brightness of trail glyph k (1 = right behind the head) as an atlas level, or -1 when too dim.
export function trailLevel(k,trail,gain){
 if(k>=trail)return -1;
 const level=Math.round(Math.pow(1-k/trail,.85)*gain*(LEVELS-1));
 return level<1?-1:level;
}
const ramp=[[0,34,14],[0,120,56],[0,214,110],[150,255,196]];
function levelColor(level){
 const v=level/(LEVELS-1)*(ramp.length-1),i=Math.min(ramp.length-2,Math.floor(v)),f=v-i;
 return `rgb(${ramp[i].map((c,n)=>Math.round(c+(ramp[i+1][n]-c)*f)).join(',')})`;
}
const PER_ROW=16,VARIANTS=GLYPHS.length*2,BLOCK=Math.ceil(VARIANTS/PER_ROW);
function buildAtlas(tile){
 const atlas=document.createElement('canvas');atlas.width=PER_ROW*tile;atlas.height=(LEVELS+1)*BLOCK*tile;
 const g=atlas.getContext('2d');g.font=`${Math.round(tile*.72)}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';
 for(let level=0;level<=LEVELS;level++){
  const head=level===LEVELS;
  g.fillStyle=head?'#ecfff4':levelColor(level);g.shadowColor=head?'#36ff9c':'#00f58a';
  g.shadowBlur=head?tile*.34:level>=LEVELS-3?tile*.18:0;
  for(let v=0;v<VARIANTS;v++){
   const x=(v%PER_ROW+.5)*tile,y=(level*BLOCK+Math.floor(v/PER_ROW)+.5)*tile;
   g.save();g.translate(x,y);if(v>=GLYPHS.length)g.scale(-1,1);g.fillText(GLYPHS[v%GLYPHS.length],0,0);g.restore();
  }
 }
 return atlas;
}
const between=([a,b])=>a+Math.random()*(b-a);
// Face timeline in seconds of rain: it builds, holds and washes out, then returns.
export const FACE={rows:60,start:2.6,build:2.6,hold:7,fade:2.4,period:24,glow:.32};
export function faceCycle(t){
 if(t<FACE.start)return{phase:'waiting',local:0};
 const local=(t-FACE.start)%FACE.period;
 const phase=local<FACE.build?'building':local<FACE.build+FACE.hold?'holding':local<FACE.build+FACE.hold+FACE.fade?'fading':'rain';
 return{phase,local};
}
// Face grid in CSS px: 60 rows of square cells, centred, a little above the middle.
export function faceLayout(width,height,aspect,rows=FACE.rows){
 const cell=Math.min(height*.76,width*.94/aspect)/rows,cols=Math.max(1,Math.round(rows*aspect));
 return{cell,cols,rows,x:(width-cols*cell)/2,y:Math.max(0,(height-rows*cell)/2-height*.02)};
}
// Grey times alpha of the face map at u, v (0..1), bilinear.
export function sampleFace(map,u,v){
 const x=Math.min(map.width-1,Math.max(0,u*map.width-.5)),y=Math.min(map.height-1,Math.max(0,v*map.height-.5));
 const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(map.width-1,x0+1),y1=Math.min(map.height-1,y0+1),fx=x-x0,fy=y-y0;
 const at=(i,j)=>map.grey[j*map.width+i]*map.alpha[j*map.width+i];
 return(at(x0,y0)*(1-fx)+at(x1,y0)*fx)*(1-fy)+(at(x0,y1)*(1-fx)+at(x1,y1)*fx)*fy;
}
// Glyph level for a face value: deep shadows stay black, the brightest parts
// get the white leading glyph, everything in between is lifted so it reads.
export function faceLevel(value){
 if(value<.12)return -1;
 if(value>.86)return LEVELS;
 return Math.max(1,Math.min(LEVELS-1,Math.round(Math.pow(value,.7)*7.4)));
}
// Glyph for a face cell: bright cells take glyphs with much ink, dark cells
// sparse ones (order: variants sorted by ink), picked at random within a band.
export function glyphForLevel(order,level,random=Math.random){
 const n=order.length,t=Math.max(0,Math.min(1,(level-1)/(LEVELS-1))),band=Math.max(2,Math.round(n*.22));
 const start=Math.max(0,Math.min(n-band,Math.round(t*(n-1)-band/2)));
 return order[start+Math.floor(random()*band)];
}
// Loads the face map once; resolves to null when it is missing.
let facePromise=null;
export function loadFace(url=new URL('../assets/neo-face.png',import.meta.url)){
 facePromise??=new Promise(resolve=>{
  const image=new Image();image.decoding='async';
  image.onload=()=>{
   const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);
   const data=g.getImageData(0,0,c.width,c.height).data,n=c.width*c.height,grey=new Float32Array(n),alpha=new Float32Array(n);
   for(let i=0;i<n;i++){grey[i]=data[i*4]/255;alpha[i]=data[i*4+3]/255;}
   resolve({width:c.width,height:c.height,grey,alpha});
  };
  image.onerror=()=>resolve(null);image.src=url;
 });
 return facePromise;
}
export function createRain(canvas){
 const ctx=canvas.getContext('2d');
 let width=0,height=0,ratio=1,tile=0,atlas=null,inkOrder=null,layers=[],last=0,clock=0,face=null,faceMap=null,still=false;
 function drop(layer,col,anywhere){
  const rows=layer.rows,trail=Math.round(between(layer.trail));
  // At the start the view is already full; later drops enter from above.
  return{col,trail,speed:between(layer.speed),y:anywhere?Math.random()*(rows+trail)-trail*.3:-Math.random()*rows*.5};
 }
 function resize(){
  const r=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;if(w===width&&h===height&&r===ratio)return;
  width=w;height=h;ratio=r;canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);
  const size=Math.ceil(LAYERS.at(-1).cell*r);if(size!==tile){tile=size;atlas=buildAtlas(tile);inkOrder=null;}
  layers=LAYERS.map(spec=>{
   const columns=Math.ceil(w/spec.cell),rows=Math.ceil(h/spec.cell)+1,layer={...spec,columns,rows,glyphs:new Uint8Array(columns*rows),drops:[]};
   for(let i=0;i<layer.glyphs.length;i++)layer.glyphs[i]=Math.random()*VARIANTS;
   for(let col=0;col<columns;col++)for(let n=Math.floor(spec.drops)+(Math.random()<spec.drops%1?1:0);n>0;n--)layer.drops.push(drop(layer,col,true));
   return layer;
  });
  buildFace();
 }
 // Face grid: level per cell from the map, its own glyphs, and per column the
 // delay and speed of the drops that paint and later wash out the face.
 function buildFace(){
  if(!faceMap||!width){face=null;return;}
  const l=faceLayout(width,height,faceMap.width/faceMap.height),n=l.cols*l.rows;
  // Ink per glyph, measured once on the atlas (brightest plain level).
  if(!inkOrder){
   const data=atlas.getContext('2d').getImageData(0,(LEVELS-1)*BLOCK*tile,PER_ROW*tile,BLOCK*tile).data,ink=new Float64Array(VARIANTS);
   for(let v=0;v<VARIANTS;v++){const x0=(v%PER_ROW)*tile,y0=Math.floor(v/PER_ROW)*tile;for(let y=0;y<tile;y++)for(let x=0;x<tile;x++)ink[v]+=data[((y0+y)*PER_ROW*tile+x0+x)*4+3];}
   inkOrder=[...ink.keys()].sort((a,b)=>ink[a]-ink[b]);
  }
  face={...l,level:new Int8Array(n),inside:new Uint8Array(n),glyphs:new Uint8Array(n),show:new Int8Array(n),cover:new Uint8Array(n),cols:[]};
  for(let c=0;c<l.cols;c++)for(let r=0;r<l.rows;r++){
   const i=c*l.rows+r,u=(c+.5)/l.cols,v=(r+.5)/l.rows;
   face.level[i]=faceLevel(sampleFace(faceMap,u,v));
   // Inside the silhouette the other rain steps back, so dark parts stay dark.
   const a=faceMap.alpha[Math.min(faceMap.height-1,Math.floor(v*faceMap.height))*faceMap.width+Math.min(faceMap.width-1,Math.floor(u*faceMap.width))];
   face.inside[i]=a>.35?1:0;face.glyphs[i]=glyphForLevel(inkOrder,face.level[i]);
  }
  // A soft green glow of the face under the glyphs, so it reads from afar.
  const glow=document.createElement('canvas');glow.width=faceMap.width;glow.height=faceMap.height;
  const gg=glow.getContext('2d'),img=gg.createImageData(glow.width,glow.height);
  for(let k=0;k<faceMap.grey.length;k++){const value=faceMap.grey[k]*faceMap.alpha[k];img.data[k*4]=40;img.data[k*4+1]=255;img.data[k*4+2]=150;img.data[k*4+3]=Math.round(255*Math.pow(value,1.3));}
  gg.putImageData(img,0,0);
  face.under=document.createElement('canvas');face.under.width=Math.round(l.cols*l.cell*ratio);face.under.height=Math.round(l.rows*l.cell*ratio);
  const ug=face.under.getContext('2d');ug.imageSmoothingQuality='high';ug.drawImage(glow,0,0,face.under.width,face.under.height);
  for(let c=0;c<l.cols;c++)face.cols.push({delay:Math.random()*FACE.build*.35,speed:l.rows/(FACE.build*.5)*(.9+Math.random()*.4),
   wash:Math.random()*FACE.fade*.3,washSpeed:l.rows/(FACE.fade*.55)*(.9+Math.random()*.4),tail:8+Math.random()*10,
   y:Math.random()*l.rows,dropSpeed:between([7,14]),trail:between([8,20])});
 }
 // What every face cell shows right now: -1 nothing, 0..LEVELS a glyph level.
 function faceState(){
  if(!face)return false;
  const {phase,local}=still?{phase:'holding',local:FACE.build}:faceCycle(clock);
  if(phase==='waiting'||phase==='rain'){face.show.fill(-1);face.cover.fill(0);return false;}
  const {rows}=face;
  face.cols.forEach((col,c)=>{
   const front=phase==='building'?(local-col.delay)*col.speed:Infinity;
   const wash=phase==='fading'?(local-FACE.build-FACE.hold-col.wash)*col.washSpeed:-Infinity;
   for(let r=0;r<rows;r++){
    const i=c*rows+r;let level=face.level[i];
    if(r>front){level=-1;}
    else if(r>front-1){level=LEVELS;}                       // the drop that paints this column
    else if(r>front-4){level=Math.min(LEVELS-1,level+2);}
    if(r<wash){const k=wash-r;level=k<1?LEVELS:k<col.tail?trailLevel(k,col.tail,.9):-1;}
    else if(phase==='holding'&&!still){
     // Drops keep running through the face and light it up on their way.
     const k=col.y-r;
     if(k>=0&&k<col.trail){const bonus=Math.round(3*(1-k/col.trail));level=k<1?LEVELS-1:Math.max(level,0)+bonus;if(level<1)level=-1;}
    }
    face.show[i]=level>0?Math.min(LEVELS,level):-1;
    // Covered: painted and not yet washed out, dark parts of the face included.
    face.cover[i]=r<=front&&r>=wash-1?1:0;
   }
  });
  return true;
 }
 // Cell of the face under a point in device px, or -1.
 function faceCell(px,py){
  const size=face.cell*ratio,c=Math.floor((px-face.x*ratio)/size),r=Math.floor((py-face.y*ratio)/size);
  return c<0||r<0||c>=face.cols.length||r>=face.rows?-1:c*face.rows+r;
 }
 function step(dt){
  for(const layer of layers){
   // A few glyphs change in place every frame.
   for(let n=Math.ceil(layer.glyphs.length*dt*.15);n>0;n--)layer.glyphs[Math.floor(Math.random()*layer.glyphs.length)]=Math.random()*VARIANTS;
   layer.drops.forEach((d,i)=>{d.y+=d.speed*dt;if(d.y-d.trail>layer.rows)layer.drops[i]=drop(layer,d.col,false);});
  }
  if(face){
   for(let n=Math.ceil(face.glyphs.length*dt*.15);n>0;n--){const i=Math.floor(Math.random()*face.glyphs.length);face.glyphs[i]=glyphForLevel(inkOrder,face.level[i]);}
   for(const col of face.cols){col.y+=col.dropSpeed*dt;if(col.y-col.trail>face.rows){col.y=-Math.random()*face.rows*.6;col.dropSpeed=between([7,14]);}}
  }
 }
 function draw(){
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);
  const glint=Math.floor(clock*4),faceOn=faceState(),front=layers.at(-1);
  for(const layer of layers){
   const size=layer.cell*ratio;
   for(const d of layer.drops){
    const head=Math.floor(d.y),x=d.col*size;
    for(let k=0;k<d.trail;k++){
     const row=head-k;if(row<0)break;if(row>=layer.rows)continue;
     let level=k===0?(layer.head?LEVELS:LEVELS-1):trailLevel(k,d.trail,layer.gain);if(level<0)break;
     // Now and then a glyph inside the trail lights up.
     if(k>2&&((row*31+d.col*17+glint*7)%97)===0)level=Math.min(LEVELS-1,level+3);
     if(faceOn){
      // Where the face shows, the back layers step aside; of the front layer
      // only the dimmed leading glyphs pass in front of it.
      const i=faceCell(x+size/2,row*size+size/2);
      if(i>=0&&face.inside[i]&&face.cover[i]){
       if(layer!==front||k>0)continue;
       level=LEVELS-3;
      }
     }
     const v=layer.glyphs[d.col*layer.rows+row];
     ctx.drawImage(atlas,(v%PER_ROW)*tile,(level*BLOCK+Math.floor(v/PER_ROW))*tile,tile,tile,x,row*size,size,size);
    }
   }
  }
  if(faceOn){
   const size=face.cell*ratio,x0=face.x*ratio,y0=face.y*ratio,unit=face.under.height/face.rows;
   // Glow first, column by column, only where the face is already painted.
   ctx.globalAlpha=FACE.glow;
   for(let c=0;c<face.cols.length;c++){
    let top=-1,bottom=-1;for(let r=0;r<face.rows;r++)if(face.cover[c*face.rows+r]){if(top<0)top=r;bottom=r;}
    if(top>=0)ctx.drawImage(face.under,c*unit,top*unit,unit,(bottom-top+1)*unit,x0+c*size,y0+top*size,size,(bottom-top+1)*size);
   }
   ctx.globalAlpha=1;
   for(let i=0;i<face.show.length;i++){
    const level=face.show[i];if(level<0)continue;
    const c=Math.floor(i/face.rows),r=i%face.rows,v=face.glyphs[i];
    ctx.drawImage(atlas,(v%PER_ROW)*tile,(level*BLOCK+Math.floor(v/PER_ROW))*tile,tile,tile,x0+c*size,y0+r*size,size,size);
   }
  }
 }
 return{
  // Animated frame at about 30 per second; returns true when something was drawn.
  frame(now){
   if(now-last<33)return false;
   const dt=last?Math.min(.1,(now-last)/1000):0;last=now;clock+=dt;
   resize();step(dt);draw();return true;
  },
  // Builds the atlas and the columns ahead of time (while the view is still black).
  // The first draw also uploads the atlas to the GPU, so the rain starts without a hitch.
  prepare(){resize();draw();},
  // One still frame (reduced motion): the face is shown complete.
  still(){still=true;resize();draw();},
  // Hands over the face map (see loadFace); the face then joins the rain.
  setFace(map){faceMap=map;if(width)buildFace();}
 };
}
