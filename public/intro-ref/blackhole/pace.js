/* How sharp to draw. The aim is every refresh of whatever display this is, then as many pixels as fit in it.
   Judged only by whether frames arrive on time. How long the graphics card says it took is no guide: a card with little to do slows its clock, and looks busy.
   A moving view and a resting one each keep their own answer. A change of sharpness only changes how much of the same memory is used. */
'use strict';
const makePace = ({ start = .7, min = .35 } = {}) => {
  const RATES = [30, 60, 90, 120, 144], median = a => a.slice().sort((x, y) => x - y)[a.length >> 1], snap = ms => RATES.reduce((a, b) => Math.abs(Math.log(b*ms/1000)) < Math.abs(Math.log(a*ms/1000)) ? b : a);
  /* time stamps wobble by a millisecond or so. Taken from the middle one, a missed frame counts as two, and over many frames the wobble cancels */
  const each = a => { const m = median(a); let ms = 0, n = 0; for (const x of a) { ms += x; n += Math.max(1, Math.round(x/m)); } return ms/n; };
  const mode = () => ({ res:start, prev:start, top:1, wait:0, back:15000, rose:false }), M = { still:mode(), move:mode() }, p = { hz:60, refresh:1000/60, res:start, seen:0, strip:1, worse:0, half:false, get still(){ return M.still.res; }, get move(){ return M.move.res; } };
  const idle = [], all = []; let win = [], busyWin = [], t = 0, cur = 'move', floorFor = 0; const rate = hz => { p.hz = hz; p.refresh = 1000/hz; };
  /* before there is anything to draw, frames come at the display's own rate: the middle one of many, taken to the nearest rate that displays have */
  p.watch = ms => { if (ms < 2 || ms > 60) return; idle.push(ms); if (idle.length > 60) idle.shift(); p.seen++; if (idle.length > 8) rate(snap(each(idle))); };
  p.frame = (ms, still, busy, skip) => { t += ms; const now = still ? 'still' : 'move', m = M[now]; if (now !== cur) { cur = now; win = []; busyWin = []; m.rose = false; if (still) m.res = Math.max(m.res, M.move.res);      /* what a moving view can bear, a resting one can */
      return p.res = m.res; } if (skip || t < 400) return m.res;
    ms = Math.min(ms, 250); all.push(ms); if (all.length > 90) all.shift(); if (all.length === 90) { const hz = snap(each(all)); if (hz > p.hz && !p.half) rate(hz); }                      // it may turn out faster than it seemed, never slower: slower is for the lines below to mend
    const goal = p.refresh*(p.half ? 2 : 1), late = a => a.filter(x => x > goal*1.45).length/a.length, set = r => { m.res = p.res = r; win = []; busyWin = []; return r; }; m.wait -= ms; if (m.wait < 0) m.top = 1;
    if (busy) { busyWin.push(ms); if (busyWin.length >= 12) { if (late(busyWin) > .25) { if (p.strip > .25) p.strip *= .6; else if (late(busyWin) > .7) { busyWin = []; return set(Math.max(min, m.res*.85)); } } busyWin = []; } return m.res; }      // fine rays are being traced a strip a frame: if that is what is late, make the strips thinner
    win.push(ms); if (win.length > 60) win.shift(); const n = win.length, L = late(win);
    if (n >= 24 && L > .12 || n >= 6 && L > .8) { if (m.res > min) { const r = m.rose ? m.prev : Math.max(min, m.res*(L > .8 ? .75 : .87)); m.top = r; m.wait = m.rose ? m.back : 8000; if (m.rose) m.back = Math.min(120000, m.back*2); m.rose = false; return set(r); }      // the last step up was one too many, or something else is busy
      if (L > .3 && (floorFor += ms) > 1200) { floorFor = 0; win = []; if (p.worse < 2) p.worse++; else if (!p.half) { p.half = true; M.still.res = M.move.res = p.res = .55; } } return m.res; }
    floorFor = 0; if (n >= 40 && L < .03) { m.rose = false; if (m.res < m.top - .005) { m.prev = m.res; m.rose = true; const r = m.res*1.18; return set(r > .93*m.top ? m.top : r); } }      // on time for a while: sharper
    return m.res; };
  return p; };
if (typeof module !== 'undefined') module.exports = makePace;
