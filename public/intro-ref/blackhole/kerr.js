/* Kerr spacetime in doubles, G = c = M = 1, -1 < a < 1. Used for the camera, thrown stars, the fall and tapped rays;
   shaders.js holds the same equations for the GPU.

   Coordinates are ingoing Kerr–Schild ones, (T, r, mu = cos theta, ph): smooth across the horizon that things fall through.
     T  = t + ∫ 2r/D dr      ph = phi + ∫ a/D dr       D = r² - 2r + a²      (t, phi: Boyer–Lindquist)

   In Mino time s every Kerr geodesic separates (Carter 1968). With u = 1/r a light ray is two springs and two integrals:
     u''  = -A u + 3 K u² - 2 a² q u³      A = q + l² - a²,  K = q + (l - a)²
     mu'' = -A mu - 2 a² mu³
   l and q are the photon's angular momentum and Carter constant over its energy. In the code all three are in units of a scale
   that is never zero, since near the hole the energy itself can be: then a² in A is a²e², and so on. */
'use strict';
const Kerr = {
  horizon: a => 1 + Math.sqrt(1 - a*a),
  inner: a => 1 - Math.sqrt(1 - a*a),
  photon: a => 2 * (1 + Math.cos(2/3 * Math.acos(-a))),                       // prograde, equatorial
  isco(a){ const z1 = 1 + Math.cbrt(1 - a*a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a)), z2 = Math.sqrt(3*a*a + z1*z1);
    return 3 + z2 - Math.sign(a || 1) * Math.sqrt((3 - z1) * (3 + z1 + 2*z2)); },
  /* phi_KS - phi_BL and T_KS - t_BL, functions of r alone */
  dPhi(r, a){ const d = Math.sqrt(1 - a*a); return d < 1e-7 ? -a/(r - 1) : a/(2*d) * Math.log(Math.abs((r - 1 - d)/(r - 1 + d))); },
  dT(r, a){ const d = Math.sqrt(1 - a*a), p = 1 + d, m = 1 - d; return (p*Math.log(Math.abs(r - p)) - m*Math.log(Math.abs(r - m)))/d; },

  /* metric at (r, mu) on (dT, dr, dtheta, dph) */
  metric(r, mu, a){ const S = r*r + a*a*mu*mu, s2 = Math.max(1 - mu*mu, 1e-12), f = 2*r/S;
    return [[-(1 - f), f, 0, -a*s2*f], [f, 1 + f, 0, -a*s2*(1 + f)], [0, 0, S, 0], [-a*s2*f, -a*s2*(1 + f), 0, s2*(r*r + a*a + a*a*s2*f)]]; },
  dot(g, x, y){ let s = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) s += g[i][j]*x[i]*y[j]; return s; },
  lower(g, x){ return g.map(q => q[0]*x[0] + q[1]*x[1] + q[2]*x[2] + q[3]*x[3]); },
  /* covariant frame of an observer with four-velocity U (at rest if none): [time, forward (to the hole), right, up] */
  frame(r, mu, a, U){ const g = Kerr.metric(r, mu, a), sn = Math.sqrt(Math.max(1 - mu*mu, 1e-12)), e0 = U || [1/Math.sqrt(-g[0][0]), 0, 0, 0], es = [];
    for (const v0 of [[0, -1, 0, -a/(r*r + a*a)], [0, 0, 0, 1/(r*sn)], [0, 0, -1/r, 0]]) {
      let v = v0.slice(); const c = Kerr.dot(g, v, e0); v = v.map((q, i) => q + c*e0[i]);
      for (const e of es) { const d = Kerr.dot(g, v, e); v = v.map((q, i) => q - d*e[i]); }
      const n = Math.sqrt(Kerr.dot(g, v, v)); es.push(v.map(q => q/n)); }
    return { up:[e0, ...es], cov:[e0, ...es].map(e => Kerr.lower(g, e)) }; },

  /* the light that reaches an observer from direction n = [forward, right, up]: its constants, and where it is heading, traced BACK in time */
  photon0(F, r, mu, a, n){ const c = F.cov, p = [0,1,2,3].map(i => c[0][i] - n[0]*c[1][i] - n[1]*c[2][i] - n[2]*c[3][i]);
    const E = Math.max(Math.abs(p[0]), .15*Math.hypot(p[1], p[2]/r, p[3]/(r*Math.sqrt(Math.max(1 - mu*mu, 1e-6))))), e = -p[0]/E, l = p[3]/E, pr = p[1]/E, pt = p[2]/E, s2 = Math.max(1 - mu*mu, 1e-12), D = r*r - 2*r + a*a;
    const q = pt*pt + mu*mu*(l*l/s2 - a*a*e*e), rd = D*pr - 2*r*e + a*l;                // rd = dr/ds, forward in time
    return { E, e, l, q, u:1/r, du:rd/(r*r), mu, dmu:Math.sqrt(s2)*pt, ing:rd < 0 }; },

  /* follow one ray back. Calls hit(k, {r, ph, T, sr}) at each passage through the equator. */
  trace(P, phi0, a, opt = {}){ const { l, q, e:en } = P, a2 = a*a, b2 = a2*en*en, A = q + l*l - b2, K = q + (l - en*a)*(l - en*a), uh = 1/Kerr.horizon(a), da = opt.da || .1;
    const fu = u => u*(-A + u*(3*K - 2*a2*q*u)), fm = m => -m*(A + 2*b2*m*m);
    const h = Math.min(da/Math.sqrt(Math.max(q + l*l, 1e-9)), .4*da);
    let { u, du, mu, dmu } = P, ks = P.ing && u > .25, ph = ks ? phi0 : phi0 - Kerr.dPhi(1/u, a), T = ks ? 0 : Kerr.dT(1/u, a), n = 0, path = opt.path ? [] : null, bend = 0;
    const rate = (u, du, m) => { const r = 1/Math.max(u, .004), r2 = r*r, X = en*(r2 + a2) - a*l, D = r2 - 2*r + a2, w = 1 - m*m;
      if (ks) { const k = K/(X + Math.abs(du)*r2); return [a*k - en*a + l*b2*m*m/(q + b2*m*m || 1e-12), X + 2*r*k + a*(l - en*a*w)]; }
      return [a*X/D - en*a + l*b2*m*m/(q + b2*m*m || 1e-12), (r2 + a2)*X/D + a*(l - en*a*w)]; };
    let at = Math.atan2(l*mu, dmu);
    for (let i = 0; i < (opt.max || 400); i++) {
      if (ks && (u < .25 || du > 0)) { ks = false; ph -= Kerr.dPhi(1/u, a); T += Kerr.dT(1/u, a); }
      if (path) path.push([1/u, mu, ks ? ph : ph + Kerr.dPhi(1/u, a)]);
      const k1 = fu(u), um = u + h*(du/2 + h/8*k1), k2 = fu(um), k3 = fu(u + h*(du + h/2*k2)), un = u + h*(du + h/6*(k1 + 2*k2)), dun = du + h/6*(k1 + 4*k2 + k3);
      const j1 = fm(mu), mm = mu + h*(dmu/2 + h/8*j1), j2 = fm(mm), j3 = fm(mu + h*(dmu + h/2*j2)), mn = mu + h*(dmu + h/6*(j1 + 2*j2)), dmn = dmu + h/6*(j1 + 4*j2 + j3);
      const herm = (y0, y1, d0, d1, s) => { const c = 3*(y1 - y0) - h*(2*d0 + d1), d = h*(d0 + d1) - 2*(y1 - y0); return y0 + s*(h*d0 + s*(c + s*d)); };
      const root = (y0, y1, d0, d1) => { let s = y0/(y0 - y1); for (let k = 0; k < 4; k++) { const e = 1e-4, f = herm(y0, y1, d0, d1, s), g = (herm(y0, y1, d0, d1, s + e) - f)/e; s = Math.min(1, Math.max(0, s - f/g)); } return s; };
      const R1 = rate(u, du, mu), part = s => { const ue = herm(u, un, du, dun, s), me = herm(mu, mn, dmu, dmn, s), uM = herm(u, un, du, dun, s/2), mM = herm(mu, mn, dmu, dmn, s/2);
        const Rm = rate(uM, du + (dun - du)*s/2, mM), Re = rate(ue, du + (dun - du)*s, me), dm = dmu + (dmn - dmu)*s;
        return { u:ue, mu:me, dmu:dm, ph:s*h/6*(R1[0] + 4*Rm[0] + Re[0]), T:s*h/6*(R1[1] + 4*Rm[1] + Re[1]) }; };
      if (un <= 0) { const s = root(u, un, du, dun), e = part(s), at1 = Math.atan2(l*e.mu, e.dmu); const f = ph - e.ph - (at1 - at); return { sky:en > 0, mu:e.mu, ph:f, path, n, i }; }
      if (mu*mn < 0) { const s = root(mu, mn, dmu, dmn), e = part(s), r = 1/e.u, f = ph - e.ph - (Math.atan2(l*e.mu, e.dmu) - at);
        n++; if (opt.hit && opt.hit(n, { r, ph:ks ? f : f + Kerr.dPhi(r, a), T:T + e.T - (ks ? 0 : Kerr.dT(r, a)), out:(du + dun) > 0, l, q }) === false) return { stop:true, path, n, i }; }
      const e = part(1); ph -= e.ph; T += e.T; const at1 = Math.atan2(l*mn, dmn); ph -= at1 - at; at = at1;
      u = un; du = dun; mu = mn; dmu = dmn;
      if (u > uh && du > 0) return { sky:false, path, n, i }; }
    return { sky:false, path, n, i:-1 }; },

  /* Bardeen's edge of the shadow: impact parameters (l, q) of light on spherical orbits of radius r */
  critical(r, a){ const D = r*r - 2*r + a*a; return { l:a + r/a*(r - 2*D/(r - 1)), q:r*r*r/(a*a)*(4*D/((r - 1)*(r - 1)) - r) }; },

  /* ── matter in the equatorial plane: r, its rate per unit proper time v, and angular momentum L per unit mass */
  energy(r, v, L, a){ const a2 = a*a, D = r*r - 2*r + a2, A = r*r*r*r + a2*r*r + 2*a2*r;
    return (2*a*r*L + Math.sqrt(4*a2*r*r*L*L + A*((r*r - 2*r)*L*L + r*r*D + r*r*r*r*v*v)))/A; },
  accel(r, E, L, a){ const w = L - a*E; return -1/(r*r) - (a*a*(E*E - 1) - L*L)/(r*r*r) - 3*w*w/(r*r*r*r); },
  /* dT/dtau and dph/dtau */
  rates(r, v, E, L, a){ const r2 = r*r, P = E*(r2 + a*a) - a*L, w = L - a*E, D = r2 - 2*r + a*a, k = v < 0 ? (r2 + w*w)/(P - r2*v) : (P + r2*v)/D; return [(P + 2*r*k + a*w)/r2, (a*k + w)/r2]; },
  circular(r, a){ const s = Math.sqrt(r), n = Math.sqrt(Math.max(r*r - 3*r + 2*a*s, 1e-9)); return { E:(r*r - 2*r + a*s)/(r*n), L:s*(r*r - 2*a*s + a*a)/(r*n), Om:1/(r*s + a) }; },
  stepMatter(p, dT, a){ // p = {r, ph, v, L}
    const E = Kerr.energy(p.r, p.v, p.L, a); let R = Kerr.rates(p.r, p.v, E, p.L, a), h = dT/R[0];
    for (let k = 0; k < 2; k++) { const k1 = Kerr.accel(p.r, E, p.L, a), rm = p.r + h*(p.v/2 + h/8*k1), k2 = Kerr.accel(rm, E, p.L, a), k3 = Kerr.accel(p.r + h*(p.v + h/2*k2), E, p.L, a);
      const rn = p.r + h*(p.v + h/6*(k1 + 2*k2)), vn = p.v + h/6*(k1 + 4*k2 + k3), Rm = Kerr.rates(rm, (p.v + vn)/2, E, p.L, a), Rn = Kerr.rates(rn, vn, E, p.L, a), t = h/6*(R[0] + 4*Rm[0] + Rn[0]);
      if (k) { p.ph += h/6*(R[1] + 4*Rm[1] + Rn[1]); p.r = rn; p.v = vn; p.tau = (p.tau || 0) + h; } else h *= dT/t; }
    return p; },

  /* Page & Thorne (1974): what a steady thin disk radiates at r, up to a constant */
  flux(r, a){ const x = Math.sqrt(r), x0 = Math.sqrt(Kerr.isco(a)); if (x <= x0) return 0; const c = Math.acos(a)/3, xs = [2*Math.cos(c - Math.PI/3), 2*Math.cos(c + Math.PI/3), -2*Math.cos(c)]; let s = x - x0 - 1.5*a*Math.log(x/x0);
    for (let i = 0; i < 3; i++) { const xi = xs[i], xj = xs[(i+1)%3], xk = xs[(i+2)%3]; if (Math.abs(xi) > 1e-9) s -= 3*(xi - a)*(xi - a)/(xi*(xi - xj)*(xi - xk))*Math.log((x - xi)/(x0 - xi)); }
    return s/(x*x*x*x*(x*x*x - 3*x + 2*a)); },
};
if (typeof module !== 'undefined') module.exports = Kerr;
