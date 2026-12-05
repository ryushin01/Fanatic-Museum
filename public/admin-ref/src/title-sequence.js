export const INITIAL_TITLE='Museum';
export const FINAL_TITLE='Fanatic Museum';
export const SEQUENCE_DURATION=7.6;
export function titleFrame(time){
 const prefixed=time>=3.7;
 const count=prefixed?FINAL_TITLE.length:Math.min(INITIAL_TITLE.length,Math.max(0,Math.floor((time-.35)/.23)+1));
 const accent=Math.min(1,Math.max(0,(time-4.5)/.7));
 return {count,corrected:prefixed,prefixed,accent,prefixAlpha:Math.min(1,Math.max(0,(time-3.7)/.35)),phase:prefixed?'title':count===INITIAL_TITLE.length?'title':'typing',text:prefixed?FINAL_TITLE:INITIAL_TITLE.slice(0,count)};
}
