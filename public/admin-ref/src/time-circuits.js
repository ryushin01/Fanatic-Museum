/* 88 MPH – a Doc Brown egg in the TESSERACT card. The time circuits light up
 * (destination, present and last time departed), the hypercube speeds up to
 * 88 miles per hour, heats up and throws lightning; at 88 there is a flash,
 * "1.21 GIGAWATTS", the cube is gone and two fire trails burn out where it
 * stood. "GREAT SCOTT!" is typed, then the cube returns and the circuits note
 * the moment it left. Triggers: the 88 MPH key in the card, typing "outatime"
 * outside a form field, and greatScott() in the console. Visual only.
 */
import {flux} from './instrument-3d.js?v=chip96';
const CODE='outatime',MONTHS=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
export const DESTINATION=new Date(2015,9,21,16,29),LAST_DEPARTED=new Date(1985,9,26,1,21);
// Time circuit display: OCT 21 2015 04:29 PM.
export function circuitTime(date){
 const h=date.getHours(),hour=h%12||12;
 return `${MONTHS[date.getMonth()]} ${String(date.getDate()).padStart(2,'0')} ${date.getFullYear()} ${String(hour).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')} ${h<12?'AM':'PM'}`;
}
// Keeps the last letters typed; true once they spell OUTATIME.
export function pushKey(buffer,key){
 const next=(buffer+(/^[a-z]$/i.test(key)?key.toLowerCase():' ')).slice(-CODE.length);
 return{buffer:next,match:next===CODE};
}
const CHARGE=3000;
// Speed during the charge: slow at first, then faster, 88 at the end.
export function speedAt(ms){const k=Math.max(0,Math.min(1,ms/CHARGE));return Math.round(88*k*k*(.4+.6*k));}
let running=null;
export function startTimeCircuits(){
 if(running)return running;
 const card=document.querySelector('.tesseract-card');if(!card)return Promise.resolve();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(card.getBoundingClientRect().bottom<0||card.getBoundingClientRect().top>innerHeight)card.scrollIntoView({block:'center',behavior:reduced?'auto':'smooth'});
 const key=card.querySelector('.flux-protocol');key?.classList.add('is-running');
 const make=(tag,cls,text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e;};
 const panel=make('div','time-circuits');panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');
 const warning=make('p','tc-warning','1.21 GIGAWATTS');
 const row=(cls,label,value)=>{const r=make('div',`tc-row ${cls}`);const b=make('b','',value);r.append(make('small','',label),b);panel.append(r);return b;};
 panel.append(warning);
 row('is-destination','DESTINATION TIME',circuitTime(DESTINATION));
 const present=row('is-present','PRESENT TIME',circuitTime(new Date()));
 const departed=row('is-departed','LAST TIME DEPARTED',circuitTime(LAST_DEPARTED));
 const scott=make('p','tc-scott');panel.append(scott);
 const speed=make('div','tc-speed','00');speed.append(make('small','',' MPH'));speed.setAttribute('aria-hidden','true');
 const flash=make('div','tc-flash');flash.setAttribute('aria-hidden','true');
 card.append(speed,panel,flash);
 const timers=[],wait=(ms,fn)=>timers.push(setTimeout(fn,ms));
 let frame=0,closing=false,resolveDone;
 running=new Promise(resolve=>{resolveDone=resolve;});
 const clock=setInterval(()=>{present.textContent=circuitTime(new Date());},1000);
 const reset=()=>{flux.speed=1;flux.fade=1;flux.heat=0;flux.bolts=0;flux.trail=0;};
 function close(){
  if(closing)return;closing=true;timers.forEach(clearTimeout);clearInterval(clock);cancelAnimationFrame(frame);
  document.removeEventListener('keydown',onKey);reset();key?.classList.remove('is-running');
  card.classList.remove('is-time-travel');
  for(const e of [panel,speed])e.classList.add('is-leaving');
  setTimeout(()=>{panel.remove();speed.remove();flash.remove();running=null;resolveDone();},reduced?0:350);
 }
 const onKey=event=>{if(event.key==='Escape')close();};
 document.addEventListener('keydown',onKey);panel.addEventListener('click',close);
 requestAnimationFrame(()=>card.classList.add('is-time-travel'));
 if(reduced){speed.firstChild.data='88';scott.textContent='GREAT SCOTT!';panel.classList.add('is-charged');wait(5000,close);return running;}
 // 1. Charge: speed, spin and heat rise; lightning from 70 mph.
 const start=performance.now();
 const charge=now=>{
  const ms=now-start,mph=speedAt(ms);speed.firstChild.data=String(mph).padStart(2,'0');
  flux.speed=1+mph/11;flux.heat=Math.max(0,(mph-50)/38);flux.bolts=mph>=70?(Math.random()<.6?1:0):0;
  if(ms<CHARGE){frame=requestAnimationFrame(charge);return;}
  // 2. 88 mph: flash, 1.21 gigawatts, the cube is gone, fire trails burn out.
  departed.dataset.next=circuitTime(new Date());
  panel.classList.add('is-charged');flash.animate([{opacity:0},{opacity:.95,offset:.12},{opacity:0}],{duration:650,easing:'ease-out'});
  flux.bolts=0;flux.heat=0;flux.fade=0;flux.speed=1;flux.trail=1;
  const burn=performance.now(),fade=t=>{flux.trail=Math.max(0,1-(t-burn)/2200);if(flux.trail>0)frame=requestAnimationFrame(fade);};frame=requestAnimationFrame(fade);
 };
 frame=requestAnimationFrame(charge);
 // 3. Great Scott! – typed after the flash.
 [...'GREAT SCOTT!'].forEach((character,index)=>wait(CHARGE+500+index*70,()=>{scott.textContent+=character;}));
 // 4. The cube returns; the circuits note when it left.
 wait(CHARGE+2600,()=>{
  flash.animate([{opacity:0},{opacity:.6,offset:.15},{opacity:0}],{duration:420,easing:'ease-out'});
  departed.textContent=departed.dataset.next;panel.classList.remove('is-charged');speed.firstChild.data='00';
  const back=performance.now(),appear=t=>{flux.fade=Math.min(1,(t-back)/450);if(flux.fade<1)frame=requestAnimationFrame(appear);};frame=requestAnimationFrame(appear);
 });
 wait(CHARGE+4600,close);
 return running;
}
export function prepareTimeCircuits(){
 let buffer='';
 document.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;
  const target=event.target;if(target instanceof HTMLElement&&target.closest('input,textarea,select,[contenteditable="true"]'))return;
  const step=pushKey(buffer,event.key);buffer=step.buffer;
  if(step.match){buffer='';startTimeCircuits();}
 });
 // The protocol key in the TESSERACT card starts the sequence, like NEO and MTFBWY.
 document.querySelector('.flux-protocol summary')?.addEventListener('click',event=>{event.preventDefault();startTimeCircuits();});
 window.greatScott=()=>{startTimeCircuits();return 'GREAT SCOTT!';};
}
