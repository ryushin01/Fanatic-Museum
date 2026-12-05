// Animate the shell, not the canvas: canvas resolution/geometry is not rebuilt
// on every frame of the height transition.
export function prepareSmoothLayout(host,signal){
 const content=document.createElement('div');content.className='mission-content';
 content.append(...host.childNodes);host.append(content);
 let previous=-1;
 const measure=()=>{
  const height=Math.ceil(content.getBoundingClientRect().height)+2;
  if(height===previous)return;previous=height;host.style.height=height+'px';host.closest('.mission-grid').style.setProperty('--core-height',height+'px');
 };
 measure();
 const frame=requestAnimationFrame(()=>host.classList.add('smooth-size'));
 const observer=new ResizeObserver(measure);observer.observe(content);
 signal.addEventListener('abort',()=>{observer.disconnect();cancelAnimationFrame(frame);},{once:true});
}
