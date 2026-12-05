/* Pulsar map from the Voyager record cover (the same map as on the Pioneer
 * plaque), redrawn as a small animated instrument in the lower right corner of
 * ORBITAL FLOW, on its own canvas. Fourteen
 * lines run from the Sun towards fourteen pulsars; the long line points to the
 * centre of the galaxy. Directions follow galactic longitude, line lengths are
 * freely compressed. Tick marks carry the period in binary, in units of the
 * hydrogen line period (1 / 1420.405752 MHz), shortened to the 12 leading bits.
 * Animation: every pulsar blinks in its own rhythm (faster for shorter
 * periods) and sends pulses inwards that light up the Sun when they arrive.
 */
import {fitCanvas} from './instrument-scenes.js?v=chip96';
const TAU=Math.PI*2,HYDROGEN=1420405752;
// [name, period in s, galactic longitude in degrees, relative length 0..1]
export const PULSARS=[
 ['B0531+21',.0334,184.6,.72],['B0833-45',.0893,263.6,.38],['B0329+54',.7145,145,.58],['B0950+08',.2531,228.9,.34],
 ['B1133+16',1.1879,241.9,.42],['B1929+10',.2265,47.4,.4],['B1933+16',.3587,52.4,.95],['B0809+74',1.2922,140,.46],
 ['B2016+28',.558,68.1,.56],['B2217+47',.5385,98.4,.82],['B1642-03',.3877,14.1,.62],['B1749-28',.5626,1.5,.5],
 ['B1451-68',.2634,313.9,.47],['B1240-64',.3885,302,1]
];
// Period in hydrogen units as binary digits, cut to the leading bits.
export function periodBits(period,bits=12){return Math.round(period*HYDROGEN).toString(2).slice(0,bits);}
// Blink interval on screen: 0.45 s for the Crab pulsar up to about 2.6 s for the slowest.
export function blinkInterval(period){const lo=Math.log10(.0334),hi=Math.log10(1.2922);return .45+(Math.log10(period)-lo)/(hi-lo)*2.15;}
const TRAVEL=1.5;// seconds for a pulse from the longest line to the Sun
const lines=PULSARS.map(([name,period,longitude,length],i)=>{
 const a=longitude*Math.PI/180;
 return{name,length,dx:Math.cos(a),dy:-Math.sin(a),bits:periodBits(period),interval:blinkInterval(period),offset:(i*.37)%1};
});
// How far the map reaches up, down and to the left, in units of the line length R.
const EXTENT={up:Math.max(...lines.map(p=>-p.dy*p.length)),down:Math.max(...lines.map(p=>p.dy*p.length)),left:Math.max(...lines.map(p=>-p.dx*p.length))};
export function renderPulsarMap(canvas,t){const fit=fitCanvas(canvas);if(fit)drawPulsarMap(fit.ctx,fit.w,fit.h,t);}
export function drawPulsarMap(c,w,h,t){
 // Fits the canvas: the galactic centre line ends at the right edge, the lowest pulsar on the bottom.
 const pad=7,R=Math.min((h-2*pad)/(EXTENT.up+EXTENT.down),(w-2*pad)/(EXTENT.left+1.38)),cx=w-R*1.38-pad,cy=h-pad-EXTENT.down*R;
 c.save();c.lineCap='round';
 // Etched lines with their binary ticks (1 = cross tick); the galactic centre line has none.
 c.strokeStyle='#8fb9ff';c.globalAlpha=.42;c.lineWidth=.8;c.beginPath();
 c.moveTo(cx,cy);c.lineTo(cx+R*1.38,cy);
 for(const p of lines){
  const L=p.length*R;c.moveTo(cx,cy);c.lineTo(cx+p.dx*L,cy+p.dy*L);
  const from=L*.3,step=(L-from)/p.bits.length,nx=-p.dy*1.6,ny=p.dx*1.6;
  for(let b=0;b<p.bits.length;b++)if(p.bits[b]==='1'){const s=from+(b+.5)*step,x=cx+p.dx*s,y=cy+p.dy*s;c.moveTo(x-nx,y-ny);c.lineTo(x+nx,y+ny);}
 }
 c.stroke();
 // Pulses travel inwards; the Sun glows when they arrive.
 let arrivals=0;
 c.fillStyle='#d6ecff';
 for(const p of lines){
  const L=p.length*R,age=(t/p.interval+p.offset)%1*p.interval;
  const flash=Math.exp(-age*7);
  for(let k=0;k*p.interval<TRAVEL*p.length+p.interval;k++){
   const a=age+k*p.interval,s=L-a*R/TRAVEL;
   if(s<=0){if(s>-R*.12)arrivals+=1+s/(R*.12);continue;}
   c.globalAlpha=.55*Math.min(1,s/(R*.15));c.beginPath();c.arc(cx+p.dx*s,cy+p.dy*s,.9,0,TAU);c.fill();
  }
  const x=cx+p.dx*L,y=cy+p.dy*L;
  c.globalAlpha=.25+.75*flash;c.beginPath();c.arc(x,y,1.1+1.4*flash,0,TAU);c.fill();
  if(flash>.05){c.globalAlpha=.3*flash;c.beginPath();c.arc(x,y,4.5*flash+2,0,TAU);c.fill();}
 }
 // A slow light runs out along the line to the galactic centre.
 const g=(t*.22)%1;c.globalAlpha=.6*Math.sin(g*Math.PI);c.beginPath();c.arc(cx+R*1.38*g,cy,1,0,TAU);c.fill();
 const sun=Math.min(1,arrivals);
 c.globalAlpha=.55+.45*sun;c.fillStyle='#ffd9a8';c.beginPath();c.arc(cx,cy,1.5+1.2*sun,0,TAU);c.fill();
 if(sun>.02){c.globalAlpha=.25*sun;c.beginPath();c.arc(cx,cy,6*sun+2,0,TAU);c.fill();}
 c.restore();
}
