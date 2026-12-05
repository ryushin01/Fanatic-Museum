import {tr} from './i18n.js?v=chip96';
export const captions={
 intro:['01 · BOOT',tr('Loading reality.','Realität wird geladen.')],
 swarm:['02 · SCAN',tr('Complexity takes shape.','Komplexität bekommt Struktur.')],
 brain:['03 · KERNEL',tr('Compiling thoughts.','Gedanken kompilieren.')],
 zoom:['04 · DEEP DIVE',tr('More runs beneath the surface.','Unter der Oberfläche läuft mehr.')],
 neurons:['05 · HANDSHAKE',tr('One impulse knows the way.','Ein Impuls kennt den Weg.')],
 finale:['06 · ONLINE',tr('Many processes. One mind.','Viele Prozesse. Ein Bewusstsein.')]
};
export function captionSection(phase){if(['typing','holding','deleting','correcting','intro'].includes(phase))return'intro';if(['dissolving-title','swarm'].includes(phase))return'swarm';if(['forming-brain','brain'].includes(phase))return'brain';if(phase==='zoom')return'zoom';if(phase==='neurons')return'neurons';return'finale';}
export function prepareCaptions(host){
 const el=document.createElement('section');el.className='scene-caption';
 const tag=document.createElement('span'),sentence=document.createElement('p'),visual=document.createElement('span'),accessible=document.createElement('span');
 visual.setAttribute('aria-hidden','true');accessible.className='caption-accessible';accessible.setAttribute('aria-live','polite');accessible.setAttribute('aria-atomic','true');sentence.append(visual,accessible);el.append(tag,sentence);host.querySelector('.cloud-stage').after(el);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let section,frame;
 window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
 return key=>{
  if(key===section)return;section=key;cancelAnimationFrame(frame);
  const [title,text]=captions[key];tag.textContent=title;accessible.textContent=text;el.dataset.section=key;visual.textContent='';sentence.classList.remove('is-typing');
  if(reduced.matches){visual.textContent=text;return;}
  sentence.classList.add('is-typing');let start;
  function tick(now){start??=now;const count=Math.min(text.length,Math.floor((now-start)/30));visual.textContent=text.slice(0,count);
   if(count<text.length)frame=requestAnimationFrame(tick);else sentence.classList.remove('is-typing');}
  frame=requestAnimationFrame(tick);
 };
}
