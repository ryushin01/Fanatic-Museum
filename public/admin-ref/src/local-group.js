/* The Local Group as a small animated 3D map in the top right corner of
 * ORBITAL FLOW (own canvas, under the T800 key). Glass domes mark 100, 300
 * and 1000 kiloparsec around the Milky Way; the galaxies sit at their rough
 * real positions (galactic longitude and latitude, distance compressed with a
 * square root), each with a line from the centre along the galactic plane and
 * a stalk up or down to its height. Andromeda and Triangulum are drawn as
 * tilted spirals. Animation: the map turns slowly, the dwarfs twinkle and a
 * wave runs out from the Milky Way every few seconds. Positions are rounded.
 */
import {fitCanvas} from './instrument-scenes.js?v=chip96';
const TAU=Math.PI*2,REACH=1000;
// [name, galactic longitude °, latitude °, distance in kpc, kind]
export const GALAXIES=[
 ['M31',121.2,-21.6,765,'spiral'],['M33',133.6,-31.3,840,'spiral'],['M32',121.2,-22,763,'dwarf'],['NGC 205',120.7,-21.1,824,'dwarf'],
 ['NGC 185',120.8,-14.5,620,'dwarf'],['NGC 147',119.8,-14.3,680,'dwarf'],['IC 10',119,-3.3,800,'irregular'],['LMC',280.5,-32.9,50,'irregular'],
 ['SMC',302.8,-44.3,62,'irregular'],['Sagittarius',5.6,-14.2,26,'dwarf'],['NGC 6822',25.3,-18.4,500,'irregular'],['IC 1613',129.7,-60.6,730,'irregular'],
 ['WLM',75.9,-73.6,930,'irregular'],['Leo I',226,49.1,254,'dwarf'],['Leo II',220.2,67.2,233,'dwarf'],['Leo A',196.9,52.4,800,'irregular'],
 ['Fornax',237.1,-65.7,147,'dwarf'],['Sculptor',287.5,-83.2,86,'dwarf'],['Draco',86.4,34.7,76,'dwarf'],['Ursa Minor',105,44.8,76,'dwarf'],
 ['Carina',260.1,-22.2,105,'dwarf'],['Sextans',243.5,42.3,86,'dwarf']
];
export const SHELLS=[100,300,1000];
// Distance on the map, 0..1 of the outer dome.
export const mapRadius=kpc=>Math.sqrt(kpc/REACH);
const points=GALAXIES.map(([name,l,b,d,kind],i)=>{
 const r=mapRadius(d),lr=l*Math.PI/180,br=b*Math.PI/180;
 return{name,kind,i,x:r*Math.cos(br)*Math.cos(lr),y:r*Math.cos(br)*Math.sin(lr),z:r*Math.sin(br)};
});
const TINTS=['#bff8ff','#a7ffd9','#e7ddff','#d6f2ff'];
let sprite=null;
function glow(){
 if(sprite)return sprite;
 sprite=document.createElement('canvas');sprite.width=sprite.height=32;
 const g=sprite.getContext('2d'),gradient=g.createRadialGradient(16,16,0,16,16,16);
 gradient.addColorStop(0,'#ffffffdd');gradient.addColorStop(.2,'#9fe6ffaa');gradient.addColorStop(.5,'#3fa8ff33');gradient.addColorStop(1,'#3fa8ff00');
 g.fillStyle=gradient;g.fillRect(0,0,32,32);return sprite;
}
const PITCH=.5;
export function renderLocalGroup(canvas,t){const fit=fitCanvas(canvas);if(fit)drawLocalGroup(fit.ctx,fit.w,fit.h,t);}
export function drawLocalGroup(c,w,h,t){
 const sp=Math.sin(PITCH),cp=Math.cos(PITCH),pad=9;
 // The outer dome reaches the top; the lowest galaxy (WLM, far below the plane) the bottom.
 const R=Math.min((w-2*pad)/2,(h-2*pad)/(1+.97*cp+.2*sp)),cx=w/2,cy=pad+R;
 const yaw=t*.15,cy0=Math.cos(yaw),sy0=Math.sin(yaw);
 const project=p=>{const x=p.x*cy0-p.y*sy0,depth=p.x*sy0+p.y*cy0;return{x:cx+x*R,y:cy-(p.z*cp-depth*sp)*R,depth};};
 c.save();
 // Glass domes (upper hemisphere plus the front of the equator), largest first.
 for(const kpc of [...SHELLS].reverse()){
  const r=mapRadius(kpc)*R,fill=c.createRadialGradient(cx,cy-r*.35,r*.1,cx,cy,r);
  fill.addColorStop(0,'rgba(60,140,255,.05)');fill.addColorStop(.75,'rgba(50,130,255,.1)');fill.addColorStop(1,'rgba(90,190,255,.2)');
  c.beginPath();c.arc(cx,cy,r,Math.PI,TAU);c.ellipse(cx,cy,r,r*sp,0,0,Math.PI);c.closePath();
  c.fillStyle=fill;c.fill();c.globalAlpha=.55;c.strokeStyle='#4fb8ff';c.lineWidth=.6;c.stroke();c.globalAlpha=1;
  c.beginPath();c.ellipse(cx,cy,r,r*sp,0,0,TAU);c.strokeStyle='rgba(90,210,255,.32)';c.lineWidth=.6;c.stroke();
 }
 // A wave runs out from the Milky Way along the plane.
 const wave=(t/3.2)%1;c.beginPath();c.ellipse(cx,cy,R*wave,R*wave*sp,0,0,TAU);c.strokeStyle=`rgba(150,235,255,${(.5*(1-wave)).toFixed(3)})`;c.lineWidth=.8;c.stroke();
 // Lines along the plane to each foot point, stalks to the galaxy.
 const placed=points.map(p=>({...p,at:project(p),foot:project({...p,z:0})})).sort((a,b)=>a.at.depth-b.at.depth);
 c.strokeStyle='rgba(95,225,235,.55)';c.lineWidth=.55;c.beginPath();
 for(const p of placed){c.moveTo(cx,cy);c.lineTo(p.foot.x,p.foot.y);c.lineTo(p.at.x,p.at.y);}
 c.stroke();
 const halo=glow();
 for(const p of placed){
  const {x,y}=p.at,twinkle=.65+.35*Math.sin(t*1.7+p.i*2.3);
  if(p.kind==='spiral'){
   c.globalAlpha=.9;c.drawImage(halo,x-9,y-9,18,18);c.globalAlpha=1;
   c.fillStyle='#f4fbff';c.beginPath();c.ellipse(x,y,3.4,1.5,-.25,0,TAU);c.fill();
   c.strokeStyle='#dff4ff';c.lineWidth=.7;c.beginPath();c.ellipse(x,y,5.2,2.3,-.25,0,TAU);c.stroke();
  }else{
   const size=p.kind==='irregular'?2.3:1.7;
   c.globalAlpha=.55*twinkle;c.drawImage(halo,x-size*3,y-size*3,size*6,size*6);
   c.globalAlpha=.6+.4*twinkle;c.fillStyle=TINTS[p.i%TINTS.length];c.beginPath();c.arc(x,y,size*.55,0,TAU);c.fill();c.globalAlpha=1;
  }
 }
 // The Milky Way in the centre.
 c.globalAlpha=1;c.drawImage(halo,cx-13,cy-13,26,26);
 c.fillStyle='#ffffff';c.beginPath();c.ellipse(cx,cy,4,1.8,0,0,TAU);c.fill();
 c.strokeStyle='#e6f7ff';c.lineWidth=.8;c.beginPath();c.ellipse(cx,cy,6.4,2.8,0,0,TAU);c.stroke();
 c.restore();
}
