'use strict';
/* =====================================================================
   Mécanique orbitale : Kepler (variables universelles), éléments,
   positions des corps, coniques raccordées et prédictions.
   ===================================================================== */
function stC(z) { if (z > 1e-6) { const s = Math.sqrt(z); return (1 - Math.cos(s)) / z; } if (z < -1e-6) { const s = Math.sqrt(-z); return (Math.cosh(s) - 1) / (-z); } return 0.5 - z / 24 + z * z / 720; }
function stS(z) { if (z > 1e-6) { const s = Math.sqrt(z); return (s - Math.sin(s)) / (s * s * s); } if (z < -1e-6) { const s = Math.sqrt(-z); return (Math.sinh(s) - s) / (s * s * s); } return 1 / 6 - z / 120 + z * z / 5040; }
function kepler(x, y, vx, vy, dt, mu) {
  if (dt === 0) return [x, y, vx, vy];
  const r0 = Math.hypot(x, y), v0sq = vx * vx + vy * vy, vr0 = (x * vx + y * vy) / r0, alpha = 2 / r0 - v0sq / mu, sq = Math.sqrt(mu), k1 = r0 * vr0 / sq, k2 = 1 - alpha * r0;
  if (alpha > 1e-15) { const P = TAU / Math.sqrt(mu * alpha * alpha * alpha); if (Math.abs(dt) > P) dt = dt % P; }
  const Fx = (X) => { const X2 = X * X, z = alpha * X2; return k1 * X2 * stC(z) + k2 * X2 * X * stS(z) + r0 * X - sq * dt; };
  // estimation initiale (Vallado) : pour une hyperbole, X croît comme un logarithme du temps
  let X;
  if (alpha > 1e-15) X = sq * alpha * dt;
  else if (alpha < -1e-15) { const a = 1 / alpha, sg = Math.sign(dt), arg = (-2 * mu * alpha * dt) / (r0 * vr0 + sg * Math.sqrt(-mu * a) * (1 - r0 * alpha)); X = arg > 0 ? sg * Math.sqrt(-a) * Math.log(arg) : sq * dt / r0; }
  else X = sq * dt / r0;
  // chemin rapide : Newton seul, accepté seulement s'il converge
  let ok = false;
  { let Y = X; for (let i = 0; i < 12; i++) { const Y2 = Y * Y, z = alpha * Y2, C = stC(z), Sv = stS(z), F = k1 * Y2 * C + k2 * Y2 * Y * Sv + r0 * Y - sq * dt, dF = k1 * Y * (1 - z * Sv) + k2 * Y2 * C + r0, d = F / dF;
      if (!isFinite(d)) break; Y -= d; if (Math.abs(d) < 1e-9 * Math.max(1, Math.abs(Y))) { ok = isFinite(Y); break; } } if (ok) X = Y; }
  // F(X) est strictement croissante : sinon Newton protégé par un encadrement (ne peut plus diverger)
  const over = (f, X) => isNaN(f) ? X > 0 : f > 0;
  let lo = 0, hi = 0;
  if (ok) { /* déjà convergé */ }
  else if (dt > 0) { lo = 0; hi = Math.max(X, 1e-6); for (let k = 0; k < 300 && !over(Fx(hi), hi); k++) hi *= 2; }
  else { hi = 0; lo = Math.min(X, -1e-6); for (let k = 0; k < 300 && over(Fx(lo), lo); k++) lo *= 2; }
  if (!ok && !(X > lo && X < hi)) X = (lo + hi) / 2;
  for (let i = 0; i < 100 && !ok; i++) {
    const X2 = X * X, z = alpha * X2, C = stC(z), Sv = stS(z);
    const F = k1 * X2 * C + k2 * X2 * X * Sv + r0 * X - sq * dt, dF = k1 * X * (1 - z * Sv) + k2 * X2 * C + r0;
    if (over(F, X)) hi = X; else lo = X;
    let Xn = X - F / dF; if (!isFinite(Xn) || Xn <= lo || Xn >= hi) Xn = (lo + hi) / 2;
    if (Math.abs(Xn - X) < 1e-11 * Math.max(1, Math.abs(X)) || hi - lo < 1e-12 * Math.max(1, Math.abs(X))) { X = Xn; break; }
    X = Xn;
  }
  const X2 = X * X, z = alpha * X2, C = stC(z), Sv = stS(z);
  const f = 1 - X2 / r0 * C, g = dt - X2 * X / sq * Sv;
  const nx = f * x + g * vx, ny = f * y + g * vy, r = Math.hypot(nx, ny);
  const fd = sq / (r * r0) * (z * X * Sv - X), gd = 1 - X2 / r * C;
  return [nx, ny, fd * x + gd * vx, fd * y + gd * vy];
}
function orbitElems(x, y, vx, vy, mu) {
  const r = Math.hypot(x, y), v2 = vx * vx + vy * vy, h = x * vy - y * vx, E = v2 / 2 - mu / r, rv = x * vx + y * vy;
  const ex = ((v2 - mu / r) * x - rv * vx) / mu, ey = ((v2 - mu / r) * y - rv * vy) / mu, e = Math.hypot(ex, ey);
  const p = h * h / mu, a = Math.abs(E) > 1e-12 ? -mu / (2 * E) : Infinity;
  const closed = isFinite(a) && a > 0; const ee = closed ? Math.min(e, 0.9999999) : e;
  const rp = closed ? a * (1 - ee) : p / (1 + e), ra = closed ? a * (1 + ee) : Infinity;
  const argp = e > 1e-7 ? Math.atan2(ey, ex) : Math.atan2(y, x), dir = h >= 0 ? 1 : -1;
  const nu = angN(dir * (Math.atan2(y, x) - argp));
  return { r, e: closed ? ee : e, a, p: closed ? a * (1 - ee * ee) : p, rp, ra, argp, dir, nu, h, E, closed, period: closed ? TAU * Math.sqrt(a * a * a / mu) : Infinity };
}
function apsisTimes(el, mu) {
  const { e, nu, a } = el;
  if (el.closed) {
    const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2)), M = E - e * Math.sin(E), n = Math.sqrt(mu / (a * a * a)), P = TAU / n;
    let tPe = -M / n; if (tPe < 0) tPe += P; let tAp = (Math.PI - M) / n; if (tAp < 0) tAp += P; if (tAp > P) tAp -= P; return { tPe, tAp, P };
  }
  const Fh = 2 * Math.atanh(clamp(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nu / 2), -0.999999, 0.999999)), M = e * Math.sinh(Fh) - Fh, n = Math.sqrt(mu / Math.abs(a * a * a));
  return { tPe: -M / n, tAp: Infinity, P: Infinity };
}
/* État d'un corps relativement à son parent. */
function bodyRel(b, t) {
  if (!b.parent) return { x: 0, y: 0, vx: 0, vy: 0 };
  const a = b.phase0 + b.omega * t, c = Math.cos(a), s = Math.sin(a), R = b.orbitR, v = R * b.omega;
  return { x: R * c, y: R * s, vx: -v * s, vy: v * c };
}
/* État héliocentrique d'un corps. */
function bodyAbs(b, t) {
  let x = 0, y = 0, vx = 0, vy = 0, c = b;
  while (c && c.parent) { const r = bodyRel(c, t); x += r.x; y += r.y; vx += r.vx; vy += r.vy; c = BODIES[c.parent]; }
  return { x, y, vx, vy };
}
function isAncestor(a, b) { let c = BODIES[b]; while (c) { if (c.id === a) return true; c = c.parent ? BODIES[c.parent] : null; } return false; }
/* ---------------- Plans orbitaux inclinés (v23) ----------------
   Chaque vaisseau garde une physique 2D dans SON plan orbital. pl = [i, Ω] : rotation d'angle i autour de la
   ligne des nœuds (cos Ω, sin Ω, 0) du plan équatorial. pl absent = plan équatorial (comme avant). */
function plM(pl) { if (!pl || !pl[0]) return null; const c = Math.cos(pl[0]), s = Math.sin(pl[0]), nx = Math.cos(pl[1]), ny = Math.sin(pl[1]), k = 1 - c;
  return [c + k * nx * nx, k * nx * ny, s * ny, k * nx * ny, c + k * ny * ny, -s * nx, -s * ny, s * nx, c]; }
// plan → 3D (repère équatorial du corps)
function to3(pl, x, y) { const M = plM(pl); return M ? [M[0] * x + M[1] * y, M[3] * x + M[4] * y, M[6] * x + M[7] * y] : [x, y, 0]; }
// 3D → plan (la 3e composante est la hauteur hors du plan)
function from3(pl, X, Y, Z) { const M = plM(pl); return M ? [M[0] * X + M[3] * Y + M[6] * Z, M[1] * X + M[4] * Y + M[7] * Z, M[2] * X + M[5] * Y + M[8] * Z] : [X, Y, Z]; }
function plNormal(pl) { const M = plM(pl); return M ? [M[2], M[5], M[8]] : [0, 0, 1]; }
// État 3D (r, v) → plan + état 2D. Le plan garde une normale vers +z (inclinaison 0…90°) ; au-delà, l'orbite tourne à l'envers dans son plan.
function planeFrom3(r, w) {
  let hx = r[1] * w[2] - r[2] * w[1], hy = r[2] * w[0] - r[0] * w[2], hz = r[0] * w[1] - r[1] * w[0]; const h = Math.hypot(hx, hy, hz);
  let pl = null; if (h > 0) { hx /= h; hy /= h; hz /= h; if (hz < 0) { hx = -hx; hy = -hy; hz = -hz; } const i = Math.acos(Math.min(1, hz)); if (i > 1e-7) pl = [i, Math.atan2(hx, -hy)]; }
  const p = from3(pl, r[0], r[1], r[2]), q = from3(pl, w[0], w[1], w[2]); return { pl, s: [p[0], p[1], q[0], q[1]] };
}
// Inclinaison réelle (0…180°) d'un état dans un plan
function inclOf(pl, s) { const i = pl ? pl[0] : 0, h = s[0] * s[3] - s[1] * s[2]; return h >= 0 ? i : Math.PI - i; }
// Changement de repère d'un état (corps parent ↔ enfant), en 3D
function shiftState(s, pl, dx, dy, dvx, dvy) { const r = to3(pl, s[0], s[1]), w = to3(pl, s[2], s[3]); return planeFrom3([r[0] + dx, r[1] + dy, r[2]], [w[0] + dvx, w[1] + dvy, w[2]]); }
// Position d'un enfant dans le plan du vaisseau
function childIn(pl, cr) { return pl ? from3(pl, cr.x, cr.y, 0) : [cr.x, cr.y, 0]; }
// Ré-exprime un état dans un autre plan (utile pour comparer deux vaisseaux proches)
function rebase(s, plA, plB) { const r = to3(plA, s[0], s[1]), w = to3(plA, s[2], s[3]), p = from3(plB, r[0], r[1], r[2]), q = from3(plB, w[0], w[1], w[2]); return { s: [p[0], p[1], q[0], q[1]], z: p[2], vz: q[2] }; }
function plAngle(a, b) { const na = plNormal(a), nb = plNormal(b); return Math.acos(Math.min(1, Math.abs(na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2]))); }

/* Analyse d'un segment de conique dans le repère du corps b à partir de l'état s au temps t0.
   Cherche : impact, sortie de sphère d'influence, entrée dans celle d'un enfant. */
function analyzeSeg(s, b, t0, opts) {
  opts = opts || {};
  const el = orbitElems(s[0], s[1], s[2], s[3], b.mu);
  let tmax = el.closed && el.ra < b.soi ? el.period : 0;
  const escapes = !(el.closed && el.ra < b.soi);
  if (escapes) {
    // durée jusqu'à la sortie de la SOI (ou longue durée pour Hélios)
    if (!isFinite(b.soi)) tmax = el.closed ? el.period : 3 * YEAR;
    else { let t = 60; for (let i = 0; i < 200; i++) { const q = kepler(s[0], s[1], s[2], s[3], t, b.mu); if (Math.hypot(q[0], q[1]) > b.soi) break; t *= 1.35; if (el.closed && t > el.period) { t = el.period; break; } } tmax = t; }
  }
  if (opts.tLimit != null) tmax = Math.min(tmax, opts.tLimit);
  const kids = b.children, target = opts.target ? BODIES[opts.target] : null;
  const N = b.type === 'star' ? 1600 : 500, dt = tmax / N;
  let ev = null, prev = 0, closest = null;
  const minR = b.R + (b.type === 'gas' ? -b.R * 0.02 : 0);
  if (tmax > 0) for (let i = 1; i <= N; i++) {
    const t = i * dt, q = kepler(s[0], s[1], s[2], s[3], t, b.mu), r = Math.hypot(q[0], q[1]);
    if (r < minR) { ev = { type: 'impact', t: bisect(s, b, prev, t, (qq) => Math.hypot(qq[0], qq[1]) < minR) }; break; }
    if (r > b.soi) { const te = bisect(s, b, prev, t, (qq) => Math.hypot(qq[0], qq[1]) > b.soi); ev = { type: 'exit', t: te, body: b.parent }; break; }
    let hit = null;
    for (const c of kids) {
      const cr = bodyRel(c, t0 + t), ci = childIn(opts.pl, cr), d = Math.hypot(q[0] - ci[0], q[1] - ci[1], ci[2]);
      if (target && c === target && (!closest || d < closest.d)) closest = { d, t: t0 + t, x: q[0], y: q[1], cx: ci[0], cy: ci[1] };
      if (d < c.soi && !(opts.skipChild === c.id && t < 60)) { hit = c; break; }
    }
    if (hit) { const te = bisect(s, b, prev, t, (qq, tt) => { const ci = childIn(opts.pl, bodyRel(hit, t0 + tt)); return Math.hypot(qq[0] - ci[0], qq[1] - ci[1], ci[2]) < hit.soi; }); ev = { type: 'enter', t: te, body: hit.id }; break; }
    prev = t;
  }
  return { el, tmax, ev, closest };
}
function bisect(s, b, a, c, test) {
  for (let k = 0; k < 32; k++) { const m = (a + c) / 2, q = kepler(s[0], s[1], s[2], s[3], m, b.mu); if (test(q, m)) c = m; else a = m; }
  return c;
}
/* Points de la conique entre t0 et t1 (repère du corps). */
function conicPts(s, b, dur, full) {
  const el = orbitElems(s[0], s[1], s[2], s[3], b.mu), { e, p, argp, dir } = el, nu0 = el.nu; let nu1;
  if (full && el.closed) nu1 = nu0 + TAU;
  else {
    const q = kepler(s[0], s[1], s[2], s[3], dur, b.mu); nu1 = angN(dir * (Math.atan2(q[1], q[0]) - argp)); while (nu1 < nu0 - 1e-9) nu1 += TAU;
    if (el.closed && dur >= el.period * 0.999) nu1 = nu0 + TAU;
  }
  const pts = [], N = 220;
  for (let i = 0; i <= N; i++) {
    const nu = nu0 + (nu1 - nu0) * i / N, r = p / (1 + e * Math.cos(nu));
    if (!(r > 0) || !isFinite(r)) continue; const a = argp + dir * nu; pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const marks = [], within = n => { for (let k = -1; k <= 3; k++) { const v = n + k * TAU; if (v >= nu0 && v <= nu1) return true; } return false; };
  if (within(0) && el.rp > b.R) marks.push({ x: el.rp * Math.cos(argp), y: el.rp * Math.sin(argp), kind: 'pe', label: 'Pe ' + fmtD(el.rp - b.R) });
  if (el.closed && el.ra < b.soi && within(Math.PI)) marks.push({ x: el.ra * Math.cos(argp + Math.PI), y: el.ra * Math.sin(argp + Math.PI), kind: 'ap', label: 'Ap ' + fmtD(el.ra - b.R) });
  return { pts, marks, el };
}
/* Chaîne de segments (coniques raccordées). */
function predictChain(s, bodyId, t0, opts) {
  opts = opts || {}; const segs = []; let cur = { s, b: BODIES[bodyId], t: t0, pl: opts.pl || null }, skip = null;
  const maxSeg = opts.maxSeg || 4, tEndAbs = opts.tEnd != null ? opts.tEnd : null;
  for (let k = 0; k < maxSeg; k++) {
    const lim = tEndAbs != null ? tEndAbs - cur.t : null;
    if (lim != null && lim <= 0) break;
    const an = analyzeSeg(cur.s, cur.b, cur.t, { target: opts.target, skipChild: skip, tLimit: lim, pl: cur.pl });
    const dur = an.ev ? an.ev.t : an.tmax;
    const cp = conicPts(cur.s, cur.b, dur, !an.ev && lim == null);
    const seg = { body: cur.b.id, t0: cur.t, s0: cur.s, pl: cur.pl, t1: cur.t + dur, pts: cp.pts, marks: cp.marks, el: cp.el, end: an.ev ? an.ev.type : null, closest: an.closest };
    segs.push(seg);
    if (!an.ev || an.ev.type === 'impact') { if (an.ev) seg.impact = true; break; }
    const q = kepler(cur.s[0], cur.s[1], cur.s[2], cur.s[3], an.ev.t, cur.b.mu), te = cur.t + an.ev.t;
    if (an.ev.type === 'enter') { const c = BODIES[an.ev.body], cr = bodyRel(c, te), ns = shiftState(q, cur.pl, -cr.x, -cr.y, -cr.vx, -cr.vy); cur = { s: ns.s, pl: ns.pl, b: c, t: te }; skip = null; }
    else { const br = bodyRel(cur.b, te), from = cur.b.id, ns = shiftState(q, cur.pl, br.x, br.y, br.vx, br.vy); cur = { s: ns.s, pl: ns.pl, b: BODIES[cur.b.parent], t: te }; skip = from; }
  }
  return segs;
}
/* État au temps t le long d'une chaîne. */
function chainStateAt(segs, t) {
  for (const sg of segs) { if (t >= sg.t0 && (t <= sg.t1 || sg === segs[segs.length - 1])) { const b = BODIES[sg.body]; return { body: sg.body, pl: sg.pl, s: kepler(sg.s0[0], sg.s0[1], sg.s0[2], sg.s0[3], t - sg.t0, b.mu) }; } }
  return null;
}
/* Repères prograde / radial (dans le plan) */
function proRad(s) {
  const sp = Math.hypot(s[2], s[3]) || 1, px = s[2] / sp, py = s[3] / sp;
  let rx = -py, ry = px; if (rx * s[0] + ry * s[1] < 0) { rx = -rx; ry = -ry; }
  return { px, py, rx, ry };
}

/* ---------------- Formatage ---------------- */
function fmtD(m) { if (!isFinite(m)) return '∞'; const a = Math.abs(m); if (a < 1000) return m.toFixed(0) + ' m'; if (a < 1e6) return (m / 1000).toFixed(a < 1e5 ? 2 : 1) + ' km'; if (a < 1e9) return (m / 1e6).toFixed(2) + ' Mm'; return (m / 1e9).toFixed(2) + ' Gm'; }
function fmtT(s, pref) {
  if (!isFinite(s)) return '—'; const neg = s < 0; s = Math.abs(s);
  const d = Math.floor(s / DAY); s -= d * DAY; const h = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60), se = Math.floor(s % 60), p = n => String(n).padStart(2, '0');
  return (neg ? '-' : '') + (pref || '') + (d ? d + ' j ' : '') + p(h) + ':' + p(mi) + ':' + p(se);
}
function fmtV(v) { return (Math.abs(v) < 100 ? v.toFixed(1) : v.toFixed(0)) + ' m/s'; }
function fmtDate(t) { const y = Math.floor(t / YEAR), d = Math.floor((t - y * YEAR) / DAY); return 'An ' + (y + 1) + ' · J ' + (d + 1) + ' · ' + fmtT(t % DAY).slice(-8, -3); }
