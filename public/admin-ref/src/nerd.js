/* Small nerd layer: stardate in the footer, a console greeting for developers
 * and the NEO sequence (view turns black, lines are typed, then digital rain
 * fills the whole view). Visual only; nothing is stored or sent anywhere.
 */
import {prepareForce,forceDay} from './force.js?v=chip96';
import {createRain,loadFace} from './matrix-rain.js?v=chip96';
import {prepareTimeCircuits} from './time-circuits.js?v=chip96';
import {tr} from './i18n.js?v=chip96';
const LINES=['Wake up, Neo…','The Matrix has you…','Follow the white rabbit.','Knock, knock.'];
// Stardate in the year.day form used since the 2009 film (e.g. 2026.327).
export function stardate(date=new Date()){
 const start=new Date(date.getFullYear(),0,0),day=Math.floor((date-start)/864e5);
 return `${date.getFullYear()}.${String(day).padStart(3,'0')}`;
}
function prepareStardate(){
 const field=document.querySelector('#stardate');if(!field)return;
 field.textContent=`${tr('STARDATE','STERNZEIT')} ${stardate()}`;field.hidden=false;
 // Star Wars Day (4 May): one more line in the footer.
 const day=forceDay();if(day){const extra=document.createElement('span');extra.className='force-day';extra.textContent=day;field.after(extra);}
}
// Developers who open the console get a banner and a door to the NEO sequence.
function greetConsole(startMatrix){
 const banner=String.raw`
   _    ___        _                                  _
  /_\  |_ _| _ _  | |_  _ _  ___   _ _   ___  _ _  __| |
 / _ \  | | | ' \ |  _|| '_|/ _ \ | ' \ / -_)| '_|/ _' |
/_/ \_\|___||_||_| \__||_|  \___/ |_||_|\___||_|  \__,_|
`;
 try{
  console.log(`%c${banner}`,'color:#4f99ff;font-family:monospace;line-height:1.2');
  console.log(`%cWake up, Neo…  ${tr('Hint','Tipp')}: followTheWhiteRabbit()`,'color:#00f58a;font-family:monospace');
 }catch{}
 window.followTheWhiteRabbit=()=>{startMatrix();return 'Knock, knock.';};
}
function prepareMatrix(){
 const trigger=document.querySelector('.matrix-protocol summary');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let overlay=null;
 const wait=(ms,signal)=>new Promise(resolve=>{const id=setTimeout(resolve,ms);signal.addEventListener('abort',()=>{clearTimeout(id);resolve();},{once:true});});
 async function start(){
  if(overlay)return;
  // Close any open protocol window first.
  document.querySelectorAll('.os-protocol[open]').forEach(other=>other.dispatchEvent(new CustomEvent('protocol-close',{detail:{returnFocus:false}})));
  const abort=new AbortController(),signal=abort.signal,skip=new AbortController(),returnFocus=document.activeElement;
  const pause=ms=>wait(ms,AbortSignal.any?AbortSignal.any([signal,skip.signal]):signal);
  overlay=document.createElement('div');overlay.className='matrix-overlay';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Matrix – Wake up, Neo');
  const canvas=document.createElement('canvas');canvas.className='matrix-screen';canvas.setAttribute('aria-hidden','true');
  const text=document.createElement('p');text.className='matrix-line';text.setAttribute('aria-live','polite');
  const typed=document.createTextNode(''),cursor=document.createElement('span');cursor.className='matrix-cursor';cursor.textContent='▌';cursor.setAttribute('aria-hidden','true');
  text.append(typed,cursor);
  const close=document.createElement('button');close.type='button';close.className='matrix-exit';close.textContent='×';
  const exitLabel=tr('Exit the Matrix (Escape)','Matrix verlassen (Escape)');close.setAttribute('aria-label',exitLabel);close.title=exitLabel;
  overlay.append(canvas,text,close);document.body.append(overlay);
  const scroll=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
  let frame=0,rainOn=false;
  function finish(){
   if(signal.aborted)return;abort.abort();cancelAnimationFrame(frame);
   overlay.classList.remove('is-on');
   const node=overlay;overlay=null;
   setTimeout(()=>{node.remove();document.documentElement.style.overflow=scroll;},reduced.matches?0:400);
   // Back to where the visitor came from; the NEO button when that is unclear.
   (returnFocus instanceof HTMLElement&&returnFocus!==document.body?returnFocus:trigger)?.focus({preventScroll:true});
  }
  close.addEventListener('click',finish);
  overlay.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();finish();}else if(event.key==='Tab'){event.preventDefault();close.focus();}});
  overlay.addEventListener('click',event=>{if(event.target===close)return;if(rainOn)finish();else skip.abort();});
  window.addEventListener('pagehide',finish,{once:true,signal});
  // Full-view digital rain in three depth layers (src/matrix-rain.js).
  const screen=createRain(canvas);
  // The operator's face joins the rain once its small map is loaded.
  loadFace().then(map=>{if(map&&!signal.aborted)screen.setFace(map);});
  function rain(now){frame=0;if(signal.aborted)return;screen.frame(now);frame=requestAnimationFrame(rain);}
  // 1. View turns black.
  requestAnimationFrame(()=>overlay?.classList.add('is-on'));close.focus({preventScroll:true});
  if(reduced.matches){typed.data=LINES.join(' ');await loadFace();screen.still();overlay.classList.add('is-raining');rainOn=true;return;}
  // Once the view is black, prepare the rain so it starts without a hitch.
  await pause(460);screen.prepare();await pause(240);
  // 2. Lines are typed one after another, each cleared before the next.
  typing:for(const [index,line] of LINES.entries()){
   for(const character of line){if(signal.aborted||skip.signal.aborted)break typing;typed.data+=character;await pause(character===' '?30:60);}
   await pause(index===LINES.length-1?900:1100);
   if(index<LINES.length-1&&!skip.signal.aborted){typed.data='';await pause(300);}
  }
  // 3. Digital rain fills the view; the text steps back.
  if(signal.aborted)return;
  if(skip.signal.aborted)typed.data=LINES.at(-1);
  overlay.classList.add('is-raining');rainOn=true;frame=requestAnimationFrame(rain);
 }
 trigger?.addEventListener('click',event=>{event.preventDefault();start();});
 return start;
}
export function prepareNerd(){
 prepareStardate();
 greetConsole(prepareMatrix());
 prepareForce();
 prepareTimeCircuits();
}
