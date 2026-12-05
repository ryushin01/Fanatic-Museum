import {randomSeed} from './shapes.js';
// Typography sampled into particles for the terminal intro and SI finale.
export function sampleMotif(kind,count){
 const canvas=document.createElement('canvas');canvas.width=600;canvas.height=380;
 const c=canvas.getContext('2d',{willReadFrequently:true});c.fillStyle='#fff';c.strokeStyle='#fff';
 if(kind==='title'||kind==='si'){
  c.font=kind==='title'?'62px monospace':'bold 280px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(kind==='title'?'Fanatic Museum':'SI',300,195);
 }

 const data=c.getImageData(0,0,600,380).data,pixels=[];
 for(let y=0;y<380;y++)for(let x=0;x<600;x++){const k=(y*600+x)*4;if(data[k+3]>120&&data[k]>16)pixels.push([x,y,data[k]/255]);}
 const random=randomSeed(56+kind.length);
 return Array.from({length:count},()=>{const [x,y,tone]=pixels[Math.floor(random()*pixels.length)];return{x:(x-300)/160,y:(195-y)/160,z:(random()-.5)*.06,tone:.25+tone*.5};});
}
