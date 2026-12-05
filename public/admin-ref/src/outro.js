import {tr} from './i18n.js?v=chip96';
// Link to the public museum.
const WHATSAPP_URL='/';
export function prepareOutro(host,signal) {
  host.querySelector('.portrait-outro')?.remove();
  host.querySelector('.whatsapp-contact')?.remove();
  // Retain the established canvas dimensions and side-card alignment.
  host.classList.add('has-outro');
  const contact=document.createElement('a');
  contact.className='whatsapp-contact';
  contact.href=WHATSAPP_URL;
  contact.textContent=tr('Open the public museum','Open the public museum');
  contact.setAttribute('aria-label','공개 전시실 열기');contact.title='공개 전시실 열기';
  contact.inert=true;host.append(contact);
  signal.addEventListener('abort',()=>contact.remove(),{once:true});
  return ()=>{
    if(signal.aborted)return;
    contact.inert=false;contact.classList.add('is-visible');
  };
}
