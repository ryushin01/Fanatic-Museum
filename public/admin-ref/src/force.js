/* MTFBWY – Star Wars counterpart to the Star Trek eggs. Two light blades, one
 * blue and one red, ignite over the page, cross with a flash, and "May the
 * Force be with you" is typed below; then they retract. Triggers: the MTFBWY
 * protocol key in the Workflow card, typing "mtfbwy" anywhere outside a form
 * field, the same code (or the full sentence) in the Enterprise code field,
 * and mtfbwy() in the console. On 4 May the footer stardate adds a line.
 * Visual only; nothing is stored or sent.
 */
const CODE='mtfbwy',LINE='MAY THE FORCE BE WITH YOU';
const normalise=value=>String(value).toLowerCase().replace(/[^a-z0-9]/g,'');
export function isForceCode(value){const code=normalise(value);return code===CODE||code==='maytheforcebewithyou';}
// Keeps the last letters typed; true once they spell the code.
export function pushKey(buffer,key){
 const next=(buffer+(/^[a-z]$/i.test(key)?key.toLowerCase():' ')).slice(-CODE.length);
 return{buffer:next,match:next===CODE};
}
// Star Wars Day: on 4 May the stardate gets a second line.
export function forceDay(date=new Date()){return date.getMonth()===4&&date.getDate()===4?'MAY THE 4TH BE WITH YOU':'';}

let running=null;
export function startForce(){
 if(running)return running;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // Close any open protocol window first; the key stays lit while the blades are out.
 document.querySelectorAll('.os-protocol[open]').forEach(other=>other.dispatchEvent(new CustomEvent('protocol-close',{detail:{returnFocus:false}})));
 const key=document.querySelector('.force-protocol');key?.classList.add('is-running');
 const overlay=document.createElement('div');overlay.className='force-overlay';
 const saber=(kind)=>{const wrap=document.createElement('div');wrap.className=`force-saber is-${kind}`;wrap.setAttribute('aria-hidden','true');
  const hilt=document.createElement('i');hilt.className='force-hilt';const blade=document.createElement('b');blade.className='force-blade';wrap.append(hilt,blade);return{wrap,blade};};
 const blue=saber('blue'),red=saber('red'),flash=document.createElement('div');flash.className='force-flash';flash.setAttribute('aria-hidden','true');
 const text=document.createElement('p');text.className='force-text';text.setAttribute('role','status');text.setAttribute('aria-live','polite');
 const kicker=document.createElement('small');kicker.textContent='MTFBWY // TRANSMISSION RECEIVED';
 const sentence=document.createElement('span');text.append(kicker,sentence);
 overlay.append(blue.wrap,red.wrap,flash,text);document.body.append(overlay);
 const timers=[],wait=(ms,fn)=>timers.push(setTimeout(fn,ms));
 const ignite=(blade,ms)=>blade.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:reduced?0:ms,easing:'cubic-bezier(.2,.9,.3,1)',fill:'forwards'});
 let closing=false,resolveDone;
 running=new Promise(resolve=>{resolveDone=resolve;});
 function close(){
  if(closing)return;closing=true;timers.forEach(clearTimeout);
  document.removeEventListener('keydown',onKey);
  key?.classList.remove('is-running');
  for(const s of [blue,red])s.blade.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:reduced?0:240,easing:'ease-in',fill:'forwards'});
  overlay.classList.remove('is-on','is-clash');
  setTimeout(()=>{overlay.remove();running=null;resolveDone();},reduced?0:420);
 }
 const onKey=event=>{if(event.key==='Escape')close();};
 document.addEventListener('keydown',onKey);overlay.addEventListener('click',close);
 requestAnimationFrame(()=>overlay.classList.add('is-on'));
 if(reduced){ignite(blue.blade,0);ignite(red.blade,0);overlay.classList.add('is-clash');sentence.textContent=LINE;wait(5000,close);return running;}
 wait(250,()=>ignite(blue.blade,320));
 wait(650,()=>ignite(red.blade,320));
 wait(1000,()=>{overlay.classList.add('is-clash');flash.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1)',offset:.25},{opacity:0,transform:'scale(1.8)'}],{duration:700,easing:'ease-out'});});
 // The sentence is typed like the protocol windows.
 [...LINE].forEach((character,index)=>wait(1150+index*45,()=>{sentence.textContent+=character;}));
 wait(4600,close);
 return running;
}
export function prepareForce(){
 let buffer='';
 document.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;
  const target=event.target;if(target instanceof HTMLElement&&(target.closest('input,textarea,select,[contenteditable="true"]')))return;
  const step=pushKey(buffer,event.key);buffer=step.buffer;
  if(step.match){buffer='';startForce();}
 });
 // The protocol key in the Workflow card; like NEO it starts a sequence, not a window.
 document.querySelector('.force-protocol summary')?.addEventListener('click',event=>{event.preventDefault();startForce();});
 window.addEventListener('aintronerd:force',()=>startForce());
 window.mtfbwy=()=>{startForce();return LINE;};
}
