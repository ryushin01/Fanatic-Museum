// Language of the page: English at /, German under /de/ (<html lang="de">).
// Outside a browser (tests, workers) the site speaks English.
export const LANG=globalThis.document?.documentElement?.lang?.toLowerCase().startsWith('de')?'de':'en';
// Picks the English or German text (or list) for the page language.
export const tr=(en,de)=>LANG==='de'?de:en;
// Translates German labels through a table; labels without an entry stay as they are.
export const via=table=>text=>LANG==='de'?text:(table[text]??text);
