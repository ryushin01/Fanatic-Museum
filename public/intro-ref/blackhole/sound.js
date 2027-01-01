/* Sound, made from the picture: the disk's hum follows the orbital period at its inner edge, and each star has a voice
   that bends with its real Doppler shift and falls apart as the star does. There is no sound in space; this is a reading of the numbers. */
'use strict';
const Sound = (() => {
  let C = null, noiseBuf, out, on = true, chosen = false, hum, voices = [], pan, lfo, noise, lp, held = 0, resting = false, btn = null, turn = 0, jets = null; try { on = localStorage.getItem('kerr-sound') !== 'off'; } catch (e) {}
  const T = () => C.currentTime, set = (p, v, t = .08) => p.setTargetAtTime(v, T(), t), osc = (type, f, to) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; }, gain = (v, to) => { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; };
  function make(){ const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A(); const comp = C.createDynamicsCompressor(); comp.connect(C.destination); out = gain(0, comp);
    // a long dark room: noise shaped into an echo
    const ir = C.createBuffer(2, C.sampleRate*4, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { const t = i/d.length; y += (Math.random()*2 - 1 - y)*(.5 - .42*t); d[i] = y*Math.pow(1 - t, 3)*.5; } } const rev = C.createConvolver(); rev.buffer = ir; rev.connect(gain(.9, out)); const bus = gain(1, out); bus.connect(rev);
    const nb = C.createBuffer(1, C.sampleRate*5, C.sampleRate), d = nb.getChannelData(0); let y = 0; for (let i = 0; i < d.length; i++) { y = (y + .02*(Math.random()*2 - 1))/1.02; d[i] = y*3.2; } noiseBuf = nb; const src = () => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; s.start(0, Math.random()*4); return s; };
    lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; pan = C.createStereoPanner ? C.createStereoPanner() : C.createGain(); lp.connect(pan); pan.connect(bus); noise = gain(.5, lp); src().connect(noise);
    hum = { g:gain(.16, lp) }; hum.a = osc('triangle', 41, hum.g); hum.b = osc('triangle', 61.7, hum.g); hum.c = osc('sine', 82.4, gain(.4, hum.g)); lfo = 0;
    for (let i = 0; i < 4; i++) { const g = gain(0, bus), p = C.createStereoPanner ? C.createStereoPanner() : C.createGain(); p.connect(g); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.value = 700; const ng = gain(0, p); bp.connect(ng); src().connect(bp); const o = [1, 1.498, 2.003, 2.997].map((k, j) => { const og = gain([.3, .16, .1, .05][j], p); return osc(j ? 'sine' : 'triangle', 196*k, og); }); voices.push({ g, p, o, bp, ng }); } }
  const say = () => { if (btn) btn.setAttribute('aria-pressed', on); };
  return {
    init(b){ btn = b; say(); },
    wake(){ if (C && C.state === 'suspended' && on && !resting) C.resume(); }, rest(v){ resting = v; if (C && chosen) { if (v) C.suspend(); else if (on) C.resume(); } },
    jet(){ if (!C || !chosen) return; const g = gain(0, out), f = C.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8; f.frequency.value = 90; const o = osc('sawtooth', 34, f); f.connect(g); set(g.gain, .5, .5); f.frequency.exponentialRampToValueAtTime(1400, T() + 3.5); g.gain.setTargetAtTime(0, T() + 3, 1.6); o.stop(T() + 12); },
    begin(){ if (!on) return; if (!C) { try { make(); } catch (e) { C = null; return; } } if (!C) return; C.resume(); if (!chosen) { chosen = true; set(out.gain, .5, 1.2); } },
    toggle(){ on = !on; if (on) this.begin(); if (C && chosen) set(out.gain, on ? .5 : 0, .15); say(); try { localStorage.setItem('kerr-sound', on ? 'on' : 'off'); } catch (e) {} return on; },
    fall(){}, twist(d){ turn = Math.min(1, turn + d*.012); },
    /* one soft bell, for a ray of light shown */
    ping(){ if (!C || !chosen || !on) return; [587.3, 880, 1318.5].forEach((f, i) => { const g = gain(0, out), o = osc('sine', f, g); g.gain.setValueAtTime(0, T() + i*.07); g.gain.linearRampToValueAtTime([.05, .028, .014][i], T() + i*.07 + .02); g.gain.setTargetAtTime(0, T() + i*.07 + .05, .55); o.stop(T() + 4); }); },
    step(dt, w){ if (!C || !chosen) return; const Om = 1/(Math.pow(w.isco, 1.5) + w.S.a); lfo += dt*(w.S.paused ? 0 : Om*300/21.16); const near = w.fall ? Math.max(0, Math.min(1, (14 - w.fall.r)/12)) : Math.max(0, Math.min(1, (34 - w.cam.d)/21))*.6, inside = w.fall && w.fall.r < w.rh ? Math.min(1, (w.rh - w.fall.r)/.35) : 0;
      if (pan.pan) set(pan.pan, .55*Math.sin(lfo)*(1 - inside)); const k = Math.pow(Om/.263, .42)*(1 - .5*inside); set(hum.a.frequency, 41*k); set(hum.b.frequency, 61.7*k); set(hum.c.frequency, 82.4*k*(1 + .012*Math.sin(lfo))); set(lp.frequency, (300 + 900*near)*(1 - .75*inside)*(1 + .25*Math.cos(lfo))); set(noise.gain, (.4 + 1.1*near)*(1 - .8*inside)*(1 + .3*Math.cos(lfo))*(1 + .5*Math.min(1.5, w.fed) + turn)); turn *= Math.exp(-dt*3);
      if (!jets) { const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .7; const n = C.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.start(); jets = gain(0, out); n.connect(f); f.connect(jets); } set(jets.gain, .5*w.jet*(w.fall ? .3 : 1), .4);
      w.stars.forEach((s, i) => { const v = voices[i]; if (!v) return; const q = s.held ? s.c : s.v0 || s.c; if (!s.on || !q || q.r < w.rh*1.03 || w.fall) { set(v.g.gain, 0, .4); return; }
        const ph = q.ph - w.cam.ph, vt = q.L/q.r, los = q.v*Math.cos(ph) - vt*Math.sin(ph), g = Math.sqrt(Math.max(1 - 2/q.r, .02))*(1 + .9*los/Math.sqrt(1 + q.v*q.v + vt*vt)), torn = s.free ? Math.min(1, (w.S.T - s.torn)/160) : 0, loud = s.held ? .012 + .08*held : .11*Math.min(1.6, 9/q.r)*Math.max(0, 1 - s.age/900);
        set(v.g.gain, loud); if (v.p.pan) set(v.p.pan, Math.max(-1, Math.min(1, q.r*Math.sin(ph)/16))); v.o.forEach((o, j) => set(o.frequency, 196*[1, 1.498, 2.003, 2.997][j]*g*(1 + torn*.05*(j - 1.5)*Math.sin(w.S.T*.05 + j)), .05)); set(v.ng.gain, torn*1.6); set(v.bp.frequency, 300 + 1500*g*Math.min(1, 6/q.r)); });
      held *= .96; } };
})();
