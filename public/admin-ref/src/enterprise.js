import {loadEnterprise,createEnterpriseShip} from './enterprise-ship.js?v=chip96';
import {isForceCode} from './force.js?v=chip96';
// Visual Easter egg only: no data is deleted or sent anywhere.
const normalise=value=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
export function isFinalCode(value){return normalise(value)==='000destruct0';}
// Hidden answers: Picard's authorisation cancels, Deep Thought answers,
// whoami names the operator, MTFBWY answers from the wrong franchise.
export function secretReply(value){
 const code=normalise(value);
 if(code==='picard47alphatango'||code==='picardfoursevenalphatango')return 'AUTO-DESTRUCT CANCELLED // PICARD 4-7 ALPHA TANGO';
 if(code==='42')return 'THE ANSWER IS 42 // THE QUESTION IS STILL COMPUTING';
 if(code==='whoami')return 'ACHIM LOOBES // OPERATOR';
 if(isForceCode(value))return 'WRONG FRANCHISE, CAPTAIN // MAY THE FORCE BE WITH YOU';
 return '';
}
export function prepareEnterprise(){
 try{if(sessionStorage.getItem('aintronerd-reboot')==='1'){sessionStorage.removeItem('aintronerd-reboot');history.scrollRestoration='manual';window.scrollTo({top:0,left:0,behavior:'instant'});}}catch{}

 const form=document.querySelector('#enterprise-destruct');if(!form)return;
 const input=form.querySelector('input'),button=form.querySelector('button'),status=form.querySelector('[role="status"]');let running=false;
 const preload=()=>loadEnterprise().catch(()=>{});
 form.closest('details')?.addEventListener('toggle',event=>{if(event.currentTarget.open)preload();});
 input.addEventListener('focus',preload,{once:true});
 input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');status.textContent='';});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(running)return;
  const reply=secretReply(input.value);
  if(reply){const force=isForceCode(input.value);status.textContent=reply;input.value='';input.focus();if(force)window.dispatchEvent(new CustomEvent('aintronerd:force'));return;}
  if(!isFinalCode(input.value)){status.textContent='ACCESS DENIED // CODE INCORRECT';input.setAttribute('aria-invalid','true');input.focus();return;}
  running=true;input.disabled=true;button.disabled=true;status.textContent='FINAL CODE ACCEPTED';
  // Dismiss the OS window before scrolling and the full-screen countdown overlay.
  const protocol=form.closest('details');
  protocol?.dispatchEvent(new CustomEvent('protocol-close',{detail:{returnFocus:false}}));
  if(protocol)protocol.open=false;
  status.textContent='LOADING NCC-1701 REFIT';
  let shipData;try{shipData=await loadEnterprise();}catch{status.textContent='SHIP DISPLAY OFFLINE // COUNTDOWN AVAILABLE';}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Bring the viewer back to the top before the screen shuts down.
  history.scrollRestoration='manual';
  if(scrollY>0){
   window.scrollTo({top:0,left:0,behavior:reduced?'instant':'smooth'});
   if(!reduced)await new Promise(resolve=>{const start=performance.now();function check(){if(scrollY<1||performance.now()-start>900){window.scrollTo({top:0,left:0,behavior:'instant'});resolve();}else requestAnimationFrame(check);}requestAnimationFrame(check);});
  }
  const countdown=document.createElement('div');countdown.className='enterprise-countdown';
  countdown.setAttribute('role','status');countdown.setAttribute('aria-live','polite');
  const label=document.createElement('span');label.textContent='AUTO-DESTRUCT SEQUENCE';
  const digits=document.createElement('strong');digits.textContent='05';
  const note=document.createElement('small');note.textContent='NCC-1701 // FINAL CODE ACCEPTED';
  countdown.append(label,digits,note);document.body.append(countdown);
  document.body.classList.add('enterprise-counting');
  const ship=shipData?createEnterpriseShip(countdown,shipData,reduced):null;
  await new Promise(resolve=>{
   const start=performance.now(),duration=5000+(ship?(reduced?300:2800):0);let previous=5,frame;
   const stop=()=>cancelAnimationFrame(frame);
   const tick=now=>{
    const elapsed=now-start,remaining=Math.max(0,Math.ceil((5000-elapsed)/1000));
    if(remaining!==previous){digits.textContent=String(remaining).padStart(2,'0');previous=remaining;countdown.classList.toggle('is-critical',remaining<=3);}
    ship?.draw(Math.min(elapsed/1000,5),Math.min(1,Math.max(0,(elapsed-5000)/(reduced?300:2800))));
    if(elapsed>=5000)note.textContent='NCC-1701 // WARP CORE BREACH';
    if(elapsed>=duration){window.removeEventListener('pagehide',stop);resolve();}else frame=requestAnimationFrame(tick);
   };
   window.addEventListener('pagehide',stop,{once:true});frame=requestAnimationFrame(tick);
  });
  document.documentElement.style.background='#000';
  document.body.style.transformOrigin=`50% ${scrollY+innerHeight/2}px`;
  document.body.inert=true;
  const frames=reduced?[{opacity:1},{opacity:0}]:[
   {transform:'scale(1)',opacity:1,offset:0},
   {transform:'scale(1,.015)',opacity:.9,offset:.7},
   {transform:'scale(.001,.001)',opacity:0,offset:1}
  ];
  await document.body.animate(frames,{duration:reduced?180:1100,easing:'cubic-bezier(.65,0,.35,1)',fill:'forwards'}).finished;
  // Two seconds of black after the collapse, then a clean boot from the title.
  setTimeout(()=>{try{sessionStorage.setItem('aintronerd-reboot','1');}catch{}window.scrollTo({top:0,left:0,behavior:'instant'});const url=new URL(location.href);url.searchParams.delete('preview');url.hash='';if(url.href===location.href)location.reload();else location.replace(url.href);},2000);
 });
}
