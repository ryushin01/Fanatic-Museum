/* 블랙홀 화면 요소의 소리. "Event Horizon"의 소리 스크립트를 그대로 옮긴 것입니다(아래는 원본 그대로). 소리를 켤 때만 받습니다. 출처는 README의 출처에 있습니다. */
/* Event Horizon - sound. Web Audio synthesis only, no samples, no dependencies.
 * Global: EHSound. The whole graph is built by EHSound._build(ctx) on any
 * BaseAudioContext, so the same code renders live and offline. */
(function (root) {
  'use strict';

  /* A major pentatonic from A3. The bed drones on A/E, so every gulp is consonant with it. */
  var SCALE = [220.0, 246.94, 277.18, 329.63, 369.99, 440.0, 493.88, 554.37];
  /* Descending zig-zag: many swallows in a row form a falling cascade. */
  var CASCADE = [7, 5, 6, 4, 5, 3, 4, 2, 3, 1, 2, 0];
  var MAX_VOICES = 8;
  var MIN_GAP = 0.045;

  function clamp(v, a, b) { v = +v; if (!(v === v)) { return a; } return v < a ? a : (v > b ? b : v); }

  function makeRand(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  /* Pink noise, stereo decorrelated, cross-faded at the seam so the loop never ticks. */
  function makeNoise(ctx, seconds, seed) {
    var sr = ctx.sampleRate, n = Math.floor(seconds * sr), f = Math.floor(0.25 * sr);
    var buf = ctx.createBuffer(2, n, sr), c, i;
    for (c = 0; c < 2; c++) {
      var rnd = makeRand(seed + c * 7919), d = buf.getChannelData(c);
      var tmp = new Float32Array(n + f);
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, w;
      for (i = 0; i < n + f; i++) {
        w = rnd() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
      for (i = 0; i < n; i++) { d[i] = tmp[i]; }
      for (i = 0; i < f; i++) {
        var a = i / f;
        d[i] = tmp[i] * Math.sqrt(a) + tmp[n + i] * Math.sqrt(1 - a);
      }
    }
    return buf;
  }

  /* Reverb impulse: exponentially decaying noise that darkens as it decays. */
  function makeImpulse(ctx, seconds) {
    var sr = ctx.sampleRate, n = Math.floor(seconds * sr);
    var buf = ctx.createBuffer(2, n, sr), c, i;
    var tau = 0.42 * sr, fin = Math.floor(0.018 * sr), fout = Math.floor(0.2 * n);
    for (c = 0; c < 2; c++) {
      var rnd = makeRand(4242 + c * 1013), d = buf.getChannelData(c), lp = 0, lp2 = 0;
      for (i = 0; i < n; i++) {
        var t = i / n;
        var fc = 5200 * Math.pow(0.16, t) + 300;
        var k = 1 - Math.exp(-2 * Math.PI * fc / sr);
        lp += k * ((rnd() * 2 - 1) - lp);
        lp2 += k * (lp - lp2);
        var e = Math.exp(-i / tau);
        if (i < fin) { e *= 0.5 - 0.5 * Math.cos(Math.PI * i / fin); }
        if (i > n - fout) { e *= 0.5 + 0.5 * Math.cos(Math.PI * (i - (n - fout)) / fout); }
        d[i] = lp2 * e;
      }
    }
    return buf;
  }

  function build(ctx) {
    var rnd = makeRand(90210);
    var noise = makeNoise(ctx, 4, 1337);
    var noiseLen = noise.duration;

    function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
    function biquad(type, f, q) {
      var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f;
      if (q !== undefined) { b.Q.value = q; } return b;
    }
    function panner(p) {
      if (ctx.createStereoPanner) { var s = ctx.createStereoPanner(); s.pan.value = p; return s; }
      return gain(1);
    }
    function osc(type, f) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
    function noiseSrc(rate) {
      var s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
      s.playbackRate.value = rate || 1; return s;
    }
    function now(when) { var t = ctx.currentTime; return (typeof when === 'number' && when > t) ? when : t; }

    /* ---------- master chain ---------- */
    var sum = gain(1);
    var hp = biquad('highpass', 30, 0.707);
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 6;
    comp.attack.value = 0.006; comp.release.value = 0.3;
    var post = gain(0.5);           /* compensates the compressor's make-up gain, sets final level */
    var pre = gain(0.5);
    var shaper = ctx.createWaveShaper();
    (function () {
      var n = 4097, curve = new Float32Array(n), c = 0.46, i;
      for (i = 0; i < n; i++) { var x = (i / (n - 1) * 2 - 1) * 2; curve[i] = c * (Math.exp(2 * x / c) - 1) / (Math.exp(2 * x / c) + 1); }
      shaper.curve = curve; shaper.oversample = '2x';
    }());
    var fade = gain(0);
    sum.connect(hp); hp.connect(comp); comp.connect(post); post.connect(pre);
    pre.connect(shaper); shaper.connect(fade); fade.connect(ctx.destination);

    /* ---------- space ---------- */
    var conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, 3.2);
    var revIn = gain(1), revOut = gain(0.9);
    revIn.connect(conv); conv.connect(revOut); revOut.connect(sum);

    /* ---------- bed ---------- */
    var bedLP = biquad('lowpass', 800, 0.5);
    var bedGain = gain(0);
    bedLP.connect(bedGain); bedGain.connect(sum);
    var bedSend = gain(0.25); bedGain.connect(bedSend); bedSend.connect(revIn);

    var partials = [
      /* freq, type, level, pan, lfo rate, lfo depth (fraction) */
      [55.0, 'sine', 0.50, 0.0, 0.050, 0.25],
      [82.41, 'sine', 0.24, -0.25, 0.071, 0.35],
      [110.0, 'triangle', 0.26, 0.2, 0.043, 0.30],
      [164.81, 'sine', 0.20, -0.35, 0.089, 0.45],
      [220.4, 'sine', 0.12, 0.35, 0.061, 0.50],
      [277.18, 'sine', 0.05, -0.15, 0.037, 0.60],
      [329.63, 'sine', 0.06, 0.15, 0.103, 0.60],
      [440.6, 'sine', 0.022, -0.4, 0.079, 0.70]
    ];
    var i;
    for (i = 0; i < partials.length; i++) {
      (function (p, k) {
        var o = osc(p[1], p[0]), g = gain(p[2]), pn = panner(p[3]);
        var l = osc('sine', p[4]), lg = gain(p[2] * p[5]);
        l.connect(lg); lg.connect(g.gain);
        o.connect(g); g.connect(pn); pn.connect(bedLP);
        o.start(0); l.start(0);
      }(partials[i], i));
    }
    /* two slightly detuned saws, heavily low-passed: body that small speakers can reproduce */
    var sawLP = biquad('lowpass', 260, 0.4), sawG = gain(0.085);
    var s1 = osc('sawtooth', 110 * 1.0028), s2 = osc('sawtooth', 110 * 0.9972);
    s1.connect(sawLP); s2.connect(sawLP); sawLP.connect(sawG); sawG.connect(bedLP);
    s1.start(0); s2.start(0);
    /* low rumble */
    var rum = noiseSrc(0.5), rumLP = biquad('lowpass', 150, 0.6), rumG = gain(0.9);
    rum.connect(rumLP); rumLP.connect(rumG); rumG.connect(bedLP); rum.start(0);

    /* heat shimmer: narrow bands of noise that sing very quietly (the orange disk) */
    var shimGain = gain(0);
    shimGain.connect(sum);
    var shimSend = gain(0.6); shimGain.connect(shimSend); shimSend.connect(revIn);
    var shimSrc = noiseSrc(1.0); shimSrc.start(0);
    var shimBands = [[1318.5, 0.9, -0.5, 0.11], [1975.5, 0.7, 0.5, 0.07], [2637.0, 0.45, -0.2, 0.13], [3520.0, 0.25, 0.3, 0.09]];
    for (i = 0; i < shimBands.length; i++) {
      (function (b) {
        var f = biquad('bandpass', b[0], 40), g = gain(b[1] * 0.5), pn = panner(b[2]);
        var l = osc('sine', b[3]), lg = gain(b[1] * 0.45);
        l.connect(lg); lg.connect(g.gain); l.start(0);
        shimSrc.connect(f); f.connect(g); g.connect(pn); pn.connect(shimGain);
      }(shimBands[i]));
    }

    /* suction while things are falling in */
    var suck = noiseSrc(0.7), suckBP = biquad('bandpass', 190, 1.1), suckG = gain(0);
    suck.connect(suckBP); suckBP.connect(suckG); suckG.connect(sum); suck.start(0);

    /* ---------- motion air ---------- */
    var air = noiseSrc(1.0), airBP = biquad('bandpass', 300, 0.9), airLP = biquad('lowpass', 2400, 0.5);
    var airG = gain(0), airPan = panner(0);
    air.connect(airBP); airBP.connect(airLP); airLP.connect(airG); airG.connect(airPan); airPan.connect(sum);
    var airTone = biquad('bandpass', 520, 5), airToneG = gain(0);
    air.connect(airTone); airTone.connect(airToneG); airToneG.connect(airPan);
    var airSend = gain(0.2); airPan.connect(airSend); airSend.connect(revIn);
    air.start(0);

    /* ---------- event bus ---------- */
    var evLP = biquad('lowpass', 5200, 0.5), evBus = gain(1), evSend = gain(0.5);
    evLP.connect(evBus); evBus.connect(sum); evBus.connect(evSend); evSend.connect(revIn);

    var st = { x: 0.5, gravity: 1, lastUpd: -1, lastSw: -10, seq: 0, voices: [], lastFeed: -10, lastGive: -10, held: false };

    function update(s, when) {
      var t = now(when);
      if (t - st.lastUpd < 0.022) { return; }
      st.lastUpd = t;
      s = s || {};
      var sp = clamp((s.speed || 0) / 1800, 0, 1);
      var mass = clamp(s.mass === undefined ? 0.4 : s.mass, 0, 1);
      var grav = clamp(s.gravity === undefined ? 1 : s.gravity, 0, 1);
      var x = clamp(s.x === undefined ? 0.5 : s.x, 0, 1);
      var eat = clamp((s.eating || 0) / 40, 0, 1);
      var ret = s.returning ? 1 : 0;
      st.x = x; st.gravity = grav;
      var pan = (x - 0.5) * 0.9;

      bedGain.gain.setTargetAtTime(grav * (0.5 + 0.5 * mass) * (st.held ? 1.08 : 1) * 0.11, t, 0.35);
      bedLP.frequency.setTargetAtTime(520 + 900 * mass + 500 * sp + (st.held ? 120 : 0), t, 0.3);
      shimGain.gain.setTargetAtTime(grav * (0.10 + 0.10 * mass + 0.30 * Math.sqrt(eat) + 0.22 * ret + 0.10 * sp), t, 0.4);
      suckG.gain.setTargetAtTime(grav * Math.pow(eat, 0.7) * 0.22, t, 0.25);
      suckBP.frequency.setTargetAtTime(170 + 160 * eat, t, 0.3);

      var a = Math.pow(sp, 1.25);
      airG.gain.setTargetAtTime(a * 0.42, t, 0.11);
      airToneG.gain.setTargetAtTime(a * sp * 0.16, t, 0.14);
      airBP.frequency.setTargetAtTime(240 + 1300 * sp, t, 0.13);
      airTone.frequency.setTargetAtTime(380 + 620 * sp, t, 0.18);
      if (airPan.pan) { airPan.pan.setTargetAtTime(pan, t, 0.1); }
    }

    function stopAll(list, t) { for (var k = 0; k < list.length; k++) { list[k].stop(t); } }

    function swallow(size, when) {
      var t = now(when) + 0.004, k;
      if (t - st.lastSw < MIN_GAP) { return; }
      var live = [];
      for (k = 0; k < st.voices.length; k++) { if (st.voices[k] > t) { live.push(st.voices[k]); } }
      st.voices = live;
      var n = live.length;
      if (n >= MAX_VOICES) { return; }
      if (t - st.lastSw > 1.3) { st.seq = 0; }
      st.lastSw = t;
      size = clamp(size === undefined ? 0.4 : size, 0, 1);

      var f = SCALE[CASCADE[st.seq % CASCADE.length]];
      st.seq++;
      if (size > 0.7) { f *= 0.5; }
      var dur = (0.42 + 0.6 * size) / (1 + 0.07 * n);
      var peak = (0.085 + 0.085 * size) / Math.sqrt(1 + 0.7 * n);
      var atk = 0.024 + 0.03 * size;
      var glide = dur * 0.17;
      var end = t + atk + dur * 2.3;

      var env = gain(0), pn = panner(clamp((st.x - 0.5) * 0.8 + (rnd() - 0.5) * 0.5, -0.8, 0.8));
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(peak, t + atk);
      env.gain.setTargetAtTime(0, t + atk, dur * 0.28);
      env.connect(pn); pn.connect(evLP);

      var o1 = osc('sine', f), o2 = osc('triangle', f), o3 = osc('sine', f * 2);
      var freqs = [[o1, 1], [o2, 1], [o3, 2.006]];
      for (k = 0; k < 3; k++) {
        var p = freqs[k][0].frequency, m = freqs[k][1];
        p.setValueAtTime(f * 1.5 * m, t);
        p.setTargetAtTime(f * m, t, glide);
        p.setTargetAtTime(f * m * 0.94, t + glide * 4, dur * 0.8);
      }
      var lp = biquad('lowpass', 2000, 0.7), g2 = gain(0.4), g3 = gain(0);
      lp.frequency.setValueAtTime(2000 + 800 * (1 - size), t);
      lp.frequency.setTargetAtTime(420, t, dur * 0.3);
      g3.gain.setValueAtTime(0, t);
      g3.gain.linearRampToValueAtTime(0.16, t + atk * 1.5);
      g3.gain.setTargetAtTime(0, t + atk * 1.5, dur * 0.14);
      o1.connect(env); o2.connect(lp); lp.connect(g2); g2.connect(env); o3.connect(g3); g3.connect(env);

      var ns = noiseSrc(1), bp = biquad('bandpass', f * 3, 3.5), ng = gain(0);
      bp.frequency.setValueAtTime(Math.min(f * 4, 3200), t);
      bp.frequency.setTargetAtTime(f * 1.1, t, dur * 0.22);
      ng.gain.setValueAtTime(0, t);
      ng.gain.linearRampToValueAtTime(2.2, t + atk * 2);
      ng.gain.setTargetAtTime(0, t + atk * 2, dur * 0.2);
      ns.connect(bp); bp.connect(ng); ng.connect(env);

      o1.start(t); o2.start(t); o3.start(t); ns.start(t, rnd() * (noiseLen - 0.1));
      stopAll([o1, o2, o3, ns], end);
      st.voices.push(t + atk + dur * 1.1);
    }

    function feed(when) {
      var t = now(when) + 0.005, k;
      if (t - st.lastFeed < 0.4) { return; }
      st.lastFeed = t;
      var pn = panner((st.x - 0.5) * 0.6), out = gain(1);
      out.connect(pn); pn.connect(evLP);
      var end = t + 4.2, srcs = [];

      /* a soft open fifth that sinks an octave */
      var notes = [[220, 0.085], [329.63, 0.055], [440, 0.03]];
      for (k = 0; k < notes.length; k++) {
        var f = notes[k][0], o = osc(k === 0 ? 'triangle' : 'sine', f), g = gain(0);
        o.frequency.setValueAtTime(f * 2, t);
        o.frequency.setTargetAtTime(f, t, 0.3);
        o.frequency.setTargetAtTime(f * 0.5, t + 1.0, 0.5);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(notes[k][1], t + 0.16 + k * 0.05);
        g.gain.setTargetAtTime(0, t + 0.5 + k * 0.05, 0.42);
        var l = biquad('lowpass', 1500, 0.5);
        o.connect(l); l.connect(g); g.connect(out); o.start(t); srcs.push(o);
      }
      /* air being drawn in */
      var ns = noiseSrc(1), bp = biquad('bandpass', 2400, 2.2), ng = gain(0);
      bp.frequency.setValueAtTime(2400, t);
      bp.frequency.exponentialRampToValueAtTime(170, t + 1.15);
      ng.gain.setValueAtTime(0, t);
      ng.gain.linearRampToValueAtTime(0.5, t + 0.55);
      ng.gain.setTargetAtTime(0, t + 0.6, 0.2);
      ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(t, rnd() * (noiseLen - 0.1)); srcs.push(ns);
      /* deep bloom when it arrives */
      var tb = t + 0.95, ob = osc('sine', 98), ob2 = osc('triangle', 196), gb = gain(0), gb2 = gain(0.3), lb = biquad('lowpass', 420, 0.5);
      ob.frequency.setValueAtTime(98, tb); ob.frequency.exponentialRampToValueAtTime(55, tb + 0.6);
      ob2.frequency.setValueAtTime(196, tb); ob2.frequency.exponentialRampToValueAtTime(110, tb + 0.6);
      gb.gain.setValueAtTime(0, tb);
      gb.gain.linearRampToValueAtTime(0.2, tb + 0.09);
      gb.gain.setTargetAtTime(0, tb + 0.12, 0.34);
      ob.connect(gb); ob2.connect(lb); lb.connect(gb2); gb2.connect(gb); gb.connect(out);
      ob.start(tb); ob2.start(tb); srcs.push(ob); srcs.push(ob2);
      /* heat glint */
      var hs = [1318.5, 1975.5];
      for (k = 0; k < 2; k++) {
        var oh = osc('sine', hs[k] * 1.03), gh = gain(0);
        oh.frequency.setValueAtTime(hs[k] * 1.03, t);
        oh.frequency.setTargetAtTime(hs[k], t, 0.5);
        gh.gain.setValueAtTime(0, t);
        gh.gain.linearRampToValueAtTime(0.012 - k * 0.004, t + 0.45);
        gh.gain.setTargetAtTime(0, t + 0.6, 0.55);
        oh.connect(gh); gh.connect(out); oh.start(t); srcs.push(oh);
      }
      stopAll(srcs, end);
    }

    function giveBack(when) {
      var t = now(when) + 0.005, k, D = 2.0;
      if (t - st.lastGive < 1.2) { return; }
      st.lastGive = t;
      var out = gain(1); out.connect(evLP);
      var srcs = [];

      /* reversed breath: rising band of air with a backwards envelope */
      var ns = noiseSrc(1), bp = biquad('bandpass', 180, 2), ng = gain(0);
      bp.frequency.setValueAtTime(180, t);
      bp.frequency.exponentialRampToValueAtTime(2300, t + D);
      ng.gain.setValueAtTime(0.0004, t);
      ng.gain.exponentialRampToValueAtTime(0.42, t + D);
      ng.gain.setTargetAtTime(0, t + D, 0.055);
      ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(t, rnd() * (noiseLen - 0.1)); srcs.push(ns);

      /* low body swelling back */
      var ob = osc('sine', 55), gb = gain(0);
      ob.frequency.setValueAtTime(55, t); ob.frequency.exponentialRampToValueAtTime(110, t + D);
      gb.gain.setValueAtTime(0.0004, t);
      gb.gain.exponentialRampToValueAtTime(0.12, t + D);
      gb.gain.setTargetAtTime(0, t + D, 0.07);
      ob.connect(gb); gb.connect(out); ob.start(t); srcs.push(ob);

      /* reversed gulps climbing the scale */
      var idx = [0, 2, 3, 5, 6, 7], len = 0.72;
      for (k = 0; k < idx.length; k++) {
        var f = SCALE[idx[k]], s0 = t + k * (D - len) / (idx.length - 1), s1 = s0 + len;
        var o = osc('sine', f), o2 = osc('triangle', f), g = gain(0), g2 = gain(0.3), lp = biquad('lowpass', 500, 0.7);
        var pn = panner(clamp((st.x - 0.5) * 0.5 + (k % 2 ? 0.35 : -0.35) * (1 - k / 8), -0.8, 0.8));
        o.frequency.setValueAtTime(f * 0.94, s0); o.frequency.exponentialRampToValueAtTime(f, s1);
        o2.frequency.setValueAtTime(f * 0.94, s0); o2.frequency.exponentialRampToValueAtTime(f, s1);
        lp.frequency.setValueAtTime(420, s0); lp.frequency.exponentialRampToValueAtTime(2200, s1);
        g.gain.setValueAtTime(0.0003, s0);
        g.gain.exponentialRampToValueAtTime(0.075 + 0.006 * k, s1);
        g.gain.setTargetAtTime(0, s1, 0.045);
        o.connect(g); o2.connect(lp); lp.connect(g2); g2.connect(g); g.connect(pn); pn.connect(out);
        o.start(s0); o2.start(s0); srcs.push(o); srcs.push(o2);
      }
      stopAll(srcs, t + D + 1.0);
    }

    function touch(down, when) {
      var t = now(when) + 0.005;
      st.held = !!down;
      var o = osc('sine', 165), g = gain(0), lp = biquad('lowpass', 700, 0.5);
      var a = down ? 164.81 : 146.83, b = down ? 146.83 : 164.81;
      o.frequency.setValueAtTime(a, t);
      o.frequency.setTargetAtTime(b, t, 0.09);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(down ? 0.045 : 0.03, t + 0.06);
      g.gain.setTargetAtTime(0, t + 0.07, 0.16);
      o.connect(lp); lp.connect(g); g.connect(evLP);
      o.start(t); o.stop(t + 1.6);
    }

    return {
      ctx: ctx,
      update: update,
      swallow: swallow,
      feed: feed,
      giveBack: giveBack,
      grab: function (when) { touch(true, when); },
      release: function (when) { touch(false, when); },
      setLevel: function (v, when, tc) { fade.gain.setTargetAtTime(v, now(when), tc || 0.3); }
    };
  }

  var engine = null, actx = null, suspendTimer = null;

  var EHSound = {
    enabled: false,
    _build: build,
    enable: function () {
      try {
        if (!actx) {
          var AC = root.AudioContext || root.webkitAudioContext;
          if (!AC) { return; }
          actx = new AC();
          engine = build(actx);
        }
        if (suspendTimer) { clearTimeout(suspendTimer); suspendTimer = null; }
        if (actx.state !== 'running' && actx.resume) { actx.resume(); }
        engine.setLevel(1, undefined, 0.45);
        EHSound.enabled = true;
      } catch (e) { EHSound.enabled = false; }
    },
    disable: function () {
      EHSound.enabled = false;
      if (!engine) { return; }
      try {
        engine.setLevel(0, undefined, 0.12);
        if (suspendTimer) { clearTimeout(suspendTimer); }
        suspendTimer = setTimeout(function () {
          suspendTimer = null;
          if (!EHSound.enabled && actx && actx.suspend) { actx.suspend(); }
        }, 900);
      } catch (e) { /* ignore */ }
    }
  };

  function wrap(name) {
    EHSound[name] = function (a) {
      if (!EHSound.enabled || !engine) { return; }
      try { engine[name](a); } catch (e) { /* never break the page for sound */ }
    };
  }
  wrap('update'); wrap('swallow'); wrap('feed'); wrap('giveBack'); wrap('grab'); wrap('release');

  root.EHSound = EHSound;
}(typeof window !== 'undefined' ? window : this));
