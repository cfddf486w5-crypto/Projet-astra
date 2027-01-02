'use strict';
/* =====================================================================
   Pilote automatique : planifie un itinéraire (corps → corps) puis
   exécute chaque étape avec de vrais nœuds de manœuvre.
   ===================================================================== */
const AP_LABEL = { ascent: 'Montée', circ: 'Mise en orbite', xfer: 'Transfert', capture: 'Capture en orbite', escape: 'Départ', interp: 'Transfert interplanétaire',
  setAlt: 'Ajustement d\'orbite', deorbit: 'Désorbitation', descent: 'Descente propulsée', reentry: 'Rentrée atmosphérique', rdv: 'Rendez-vous', approach: 'Approche finale' };
function lowAlt(b) { return b.atmo ? b.atmo + 15000 : b.hmax + 15000; }
/* Périapside visée en arrivant sur Q : si l'on continue vers une de ses lunes, on se capture plus haut (bien moins cher). */
function arrivePe(Q, v) { const d = v && v.ap && v.ap.goal ? BODIES[v.ap.goal.body] : null; const base = lowAlt(Q) * 1.5; if (d && d.parent === Q.id) return Math.max(base, d.orbitR * 0.55 - Q.R); return base; }
function apEl(v) { return orbitElems(v.x, v.y, v.vx, v.vy, BODIES[v.body].mu); }
function inStableOrbit(v) { if (v.landed) return false; const b = BODIES[v.body], el = apEl(v); return el.closed && el.ra < b.soi && el.rp > b.R + (b.atmo || b.hmax + 500); }
function apPoint(v, a) { v.sas = 'ap'; v.apA = angN(a); }
function apThrust(v) { const st = stageStats(v.parts, RT.pf || 0)[0]; return { F: st && st.fuel > 1e-4 ? st.thrust : 0, m: geom(v.parts).M }; }
function useChutes(v, b) { return nChutes(v) > 0 && b.atmo && b.rho0 >= 0.5; }
function ancestors(id) { const L = []; let c = BODIES[id]; while (c) { L.push(c.id); c = c.parent ? BODIES[c.parent] : null; } return L; }
function apWarpTo(tT) { const rem = tT - U().t; if (rem <= 1) { if (RT.warp) setWarp(0, true); return true; } let i = WARPS.length - 1; while (i > 0 && WARPS[i] / 60 * 6 > rem) i--; if (RT.warp !== i) setWarp(i, true); return false; }
function apAutoStage(v) {
  // l'étage en cours a encore du carburant : on ne largue jamais (évite de jeter un étage plein quand la poussée alterne)
  if (v.throttle <= 0 || (RT.engOn[v.id] || []).length || engineWouldFire(v)) { v._apNo = 0; return; }
  v._apNo = (v._apNo || 0) + 1; if (v._apNo < 10) return; const p = stagePlan(v)[0]; if (p && p.t !== 'chute') { doStage(v); v._apNo = 0; }
}
function apFail(v, msg) { v.ap = null; v.throttle = 0; if (v.sas === 'ap') { v.sas = 'stab'; v.sasT = v.a; } RT.rcsOn = false; RT.rcs = [0, 0]; setWarp(0, true); note('🧭 Pilote auto arrêté : ' + msg, true); }
function apDone(v) {
  const g = v.ap.goal; let extra = '';
  if (g.near) { const d = Math.abs(angDiff(Math.atan2(v.y, v.x), g.near.th)) * BODIES[v.body].R; extra = ' · à ' + fmtD(d) + ' de ' + g.near.name; }
  v.ap = null; v.throttle = 0; if (v.sas === 'ap') { v.sas = 'stab'; v.sasT = v.a; } RT.rcsOn = false; RT.rcs = [0, 0]; setWarp(0, true);
  note('🧭 Arrivé : ' + g.label + extra, true); logEvent(v.name + ' — pilote auto : ' + g.label + extra); save();
}
/* ---------------- Planification ---------------- */
function apBuild(v, goal) {
  const S = [], dest = goal.body, A1 = ancestors(v.body), A2 = ancestors(dest), common = A1.find(id => A2.includes(id)); let cur = v.body;
  const incT = goal.inc != null ? goal.inc * Math.PI / 180 : null, curInc = v.landed ? 0 : inclOf(v.pl, [v.x, v.y, v.vx, v.vy]);
  if (v.landed || (!inStableOrbit(v) && apEl(v).rp - BODIES[v.body].R < (BODIES[v.body].atmo || BODIES[v.body].hmax + 500))) S.push({ k: 'ascent', inc: v.landed && goal.type === 'orbit' && dest === v.body ? incT : null }, { k: 'circ' });
  else if (!inStableOrbit(v)) S.push({ k: 'capture', at: v.body }); // trajectoire ouverte ou trop haute : on se capture d'abord
  // avant de quitter l'astre : on revient dans le plan des orbites (les lunes et planètes tournent dans le plan équatorial)
  if (dest !== v.body && (v.pl || curInc > 1.6) && !v.landed && inclOf(v.pl, [v.x, v.y, v.vx, v.vy]) > 0.006 && inclOf(v.pl, [v.x, v.y, v.vx, v.vy]) < Math.PI - 0.006) S.push({ k: 'plane', inc: 0 });
  while (cur !== common) {
    const par = BODIES[cur].parent;
    if (par === common && dest !== common) { const next = A2[A2.indexOf(common) - 1]; S.push({ k: 'interp', to: next }, { k: 'capture', at: next }); cur = next; break; }
    const reent = par === dest && goal.type === 'land' && !goal.near && useChutes(v, BODIES[par]);
    S.push({ k: 'escape', to: par, reentry: reent }); if (reent) { S.push({ k: 'reentry' }); return S; } S.push({ k: 'capture', at: par }); cur = par;
  }
  while (cur !== dest) { const next = A2[A2.indexOf(cur) - 1]; S.push({ k: 'xfer', to: next }, { k: 'capture', at: next }); cur = next; }
  if (goal.type === 'orbit' && goal.alt) S.push({ k: 'setAlt', alt: goal.alt, at: dest });
  else if (goal.type === 'orbit' && S.some(x => x.k === 'capture')) S.push({ k: 'setAlt', alt: lowAlt(BODIES[dest]), at: dest }); // après un transfert : redescend en orbite basse
  if (goal.type === 'orbit' && incT != null && !(v.landed && dest === v.body) && Math.abs(incT - (dest === v.body ? curInc : 0)) > 0.006) S.push({ k: 'plane', inc: incT });
  if (goal.type === 'land') { const b = BODIES[dest]; if (useChutes(v, b) && !goal.near) S.push({ k: 'deorbit', atmo: true }, { k: 'reentry' }); else S.push({ k: 'deorbit', near: goal.near }, { k: 'descent' }); }
  if (goal.type === 'rdv') S.push({ k: 'matchPlane', vid: goal.vid, at: dest }, { k: 'rdv', vid: goal.vid }, { k: 'approach', vid: goal.vid });
  return S;
}
/* Estimation grossière du Δv d'un itinéraire. */
function apEstimate(v, steps) {
  let cur = v.body, dv = 0; const vc = (b, h) => Math.sqrt(b.mu / (b.R + h));
  for (const s of steps) { const b = BODIES[cur];
    if (s.k === 'ascent') dv += vc(b, lowAlt(b)) * (b.atmo ? 1.45 : 1.15);
    else if (s.k === 'xfer') { const c = BODIES[s.to], r0 = b.R + lowAlt(b), a = (r0 + c.orbitR) / 2, d1 = Math.sqrt(b.mu * (2 / r0 - 1 / a)) - Math.sqrt(b.mu / r0), va = Math.sqrt(b.mu * (2 / c.orbitR - 1 / a)), vi = Math.abs(c.omega * c.orbitR - va), rp = c.R + lowAlt(c);
      dv += d1 + Math.sqrt(vi * vi + 2 * c.mu / rp) - Math.sqrt(c.mu / rp); cur = s.to; }
    else if (s.k === 'escape') { const P = BODIES[s.to], r0 = b.R + lowAlt(b), rp = P.R + (s.reentry ? P.atmo * 0.45 : lowAlt(P)), a = (b.orbitR + rp) / 2, va = Math.sqrt(P.mu * (2 / b.orbitR - 1 / a)), vi = Math.abs(b.omega * b.orbitR - va);
      dv += Math.sqrt(vi * vi + 2 * b.mu / r0) - Math.sqrt(b.mu / r0); if (!s.reentry) { const vpe = Math.sqrt(P.mu * (2 / rp - 1 / a)); dv += vpe - Math.sqrt(P.mu / rp); } cur = s.to; }
    else if (s.k === 'interp') { const P = b, Q = BODIES[s.to], H = BODIES[P.parent] || BODIES.helios, a = (P.orbitR + Q.orbitR) / 2, vp = Math.sqrt(H.mu * (2 / P.orbitR - 1 / a)), vi = Math.abs(vp - P.omega * P.orbitR), r0 = P.R + lowAlt(P);
      const vq = Math.sqrt(H.mu * (2 / Q.orbitR - 1 / a)), vi2 = Math.abs(vq - Q.omega * Q.orbitR), rq = Q.R + lowAlt(Q);
      dv += Math.sqrt(vi * vi + 2 * P.mu / r0) - Math.sqrt(P.mu / r0) + Math.sqrt(vi2 * vi2 + 2 * Q.mu / rq) - Math.sqrt(Q.mu / rq) + 150; cur = s.to; }
    else if (s.k === 'descent') dv += vc(b, lowAlt(b)) * 1.12;
    else if (s.k === 'deorbit') dv += s.atmo ? 120 : 40;
    else if (s.k === 's49dep') dv += window.SHIP49 && SHIP49.site(cur) ? SHIP49.site(cur).dv : 420;
    else if (s.k === 'rdv') dv += 400;
    else if (s.k === 'matchPlane') { const o = vById(s.vid); if (o && !o.landed) { const ci = cur === v.body && !v.landed ? planeGap(v, o) : plAngle(o.pl, null); dv += vc(b, lowAlt(b)) * ci; } }
    else if (s.k === 'setAlt') dv += 300;
    else if (s.k === 'plane') { const ci = cur === v.body && !v.landed ? inclOf(v.pl, [v.x, v.y, v.vx, v.vy]) : 0; dv += vc(b, lowAlt(b)) * Math.abs(s.inc - ci); } }
  return dv;
}
function apStart(v, goal) {
  if (!v || v.kind !== 'ship') return 'Le pilote auto ne fonctionne que sur un vaisseau.';
  if (!controllable(v)) return 'Aucun contrôle : équipage, ou sonde avec électricité et liaison radio.';
  if (goal.type === 'land' && BODIES[goal.body].type === 'gas') return 'Impossible de se poser sur une géante gazeuse.';
  const steps = apBuild(v, goal); if (!steps.length) return 'Déjà arrivé.';
  if (goal.fast == null) goal.fast = typeof UIP === 'undefined' || UIP.apFast !== false;
  v.ap = { goal, steps, t0: U().t }; v.node = null; if (v.landed) v.throttle = 1; RT.rot = 0; return null;
}
/* ---------------- Poussée réelle (non instantanée) ----------------
   Les poussées longues (moteur peu puissant) s'étalent sur une bonne partie de l'orbite : on les simule pour viser juste. */
function burnStages(v) { const L = []; for (const x of stageStats(v.parts, 0)) { if (!x.eng || x.fuel <= 1e-4 || x.dv <= 0) break; const ve = x.dv / Math.log(x.m0 / (x.m0 - x.fuel)); L.push({ F: x.thrust, m0: x.m0, mEnd: x.m0 - x.fuel, ve }); } return L; }
function ejectSim(s, t, tn, dvS, mu, BS) {
  if (!BS.length) { const s1 = kepler(...s, tn - t, mu), pr = proRad(s1); return { s: [s1[0], s1[1], s1[2] + pr.px * dvS, s1[3] + pr.py * dvS], t: tn, minR: Math.hypot(s1[0], s1[1]) }; }
  const sgn = dvS < 0 ? -1 : 1, dv = Math.abs(dvS), a0 = BS[0].F / BS[0].m0, tb0 = dv / a0, t0 = Math.max(t, tn - tb0 / 2); let q = kepler(...s, t0 - t, mu), tt = t0, done = 0;
  const H = Math.max(0.5, Math.min(4, tb0 / 250));
  const acc = (x, y, vx, vy, a) => { const r = Math.hypot(x, y), g = -mu / (r * r * r), sp = Math.hypot(vx, vy) || 1; return [vx, vy, g * x + sgn * a * vx / sp, g * y + sgn * a * vy / sp]; };
  let minR = Math.hypot(q[0], q[1]);
  for (const st of BS) { let m = st.m0;
    while (done < dv - 1e-3 && m > st.mEnd + 1e-6) { const a = st.F / m, h = Math.min(H, (dv - done) / a, (m - st.mEnd) * st.ve / st.F + 1e-6);
      const k1 = acc(q[0], q[1], q[2], q[3], a), mid = [q[0] + k1[0] * h / 2, q[1] + k1[1] * h / 2, q[2] + k1[2] * h / 2, q[3] + k1[3] * h / 2], k2 = acc(mid[0], mid[1], mid[2], mid[3], a);
      q = [q[0] + k2[0] * h, q[1] + k2[1] * h, q[2] + k2[2] * h, q[3] + k2[3] * h]; done += a * h; m -= st.F / st.ve * h; tt += h; minR = Math.min(minR, Math.hypot(q[0], q[1])); }
    if (done >= dv - 1e-3) break; }
  return { s: q, t: tt, minR };
}
/* ---------------- Exécution d'un nœud ---------------- */
function apExec(v) {
  const n = v.node; if (!n) { v.throttle = 0; return true; }
  let { F, m } = apThrust(v);
  if (F <= 0) { const p = stagePlan(v)[0]; if (p && p.t !== 'chute') { v.throttle = 1; doStage(v); return false; } apFail(v, 'plus de carburant pour la manœuvre.'); return false; }
  const remI = Math.hypot(n.rem[0], n.rem[1]), rem = Math.hypot(remI, n.remN || 0), acc = F / m, burn = rem / acc, tS = n.t - burn / 2, now = U().t, ta = remI > 0.05 ? Math.atan2(n.rem[1], n.rem[0]) : Math.atan2(v.vy, v.vx); apPoint(v, ta);
  if (now < tS - 30) { v.throttle = 0; apWarpTo(tS - 30); return false; }
  if (RT.warp) setWarp(0, true);
  const err = Math.max(remI > 0.2 * rem ? Math.abs(angDiff(ta, v.a)) : 0, Math.abs(naTarget(v) - (v.na || 0)));
  v.throttle = now >= tS && err < 0.1 ? clamp(rem / acc / 1.5, 0.02, 1) : 0; apAutoStage(v);
  return false;
}
/* Plan de lancement : on fait pivoter le plan autour du point de décollage pour obtenir l'inclinaison voulue (lancer vers le nord). */
function launchPlane(v, inc) {
  const p = to3(v.pl, v.x, v.y), r = Math.hypot(p[0], p[1], p[2]), u = [p[0] / r, p[1] / r, p[2] / r];
  let e1 = [-u[2] * u[0], -u[2] * u[1], 1 - u[2] * u[2]]; const l1 = Math.hypot(...e1); if (l1 < 1e-9) return; e1 = e1.map(x => x / l1);
  const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
  const al = clamp(Math.cos(inc) / e1[2], -1, 1), be = -Math.sqrt(1 - al * al), n = [al * e1[0] + be * e2[0], al * e1[1] + be * e2[1], al * e1[2] + be * e2[2]];
  if (n[2] < 0) return; const i = Math.acos(Math.min(1, n[2])), pl = i > 1e-6 ? [i, Math.atan2(n[0], -n[1])] : null, q = from3(pl, p[0], p[1], p[2]);
  v.pl = pl; v.x = q[0]; v.y = q[1]; v.vx = 0; v.vy = 0; v.a = Math.atan2(q[1], q[0]); v.sasT = v.a; v.t0 = U().t;
}
/* Changement d'inclinaison : poussée au nœud (là où l'orbite croise l'équateur), rotation de la vitesse autour du rayon. */
function planeNode(v, incT) {
  const b = BODIES[v.body], t = U().t, s0 = stateAt(v, t), el = apEl(v), P = el.closed ? el.period : 3600, ci = inclOf(v.pl, s0);
  let tn = t + 60;
  if (v.pl) { const N = from3(v.pl, Math.cos(v.pl[1]), Math.sin(v.pl[1]), 0), thN = Math.atan2(N[1], N[0]); let best = null;
    for (let k = 1; k <= 720; k++) { const tt = t + 60 + P * k / 720, q = kepler(...s0, tt - t, b.mu), d = Math.abs(Math.sin(Math.atan2(q[1], q[0]) - thN)); if (!best || d < best.d - 1e-9) best = { d, tt }; if (best.d < 0.004) break; }
    tn = best.tt; }
  const q = kepler(...s0, tn - t, b.mu), r3 = to3(v.pl, q[0], q[1]), w3 = to3(v.pl, q[2], q[3]), rr = Math.hypot(...r3), k = r3.map(x => x / rr);
  const rot = a => { const c = Math.cos(a), sn = Math.sin(a), kv = k[0] * w3[0] + k[1] * w3[1] + k[2] * w3[2], cr = [k[1] * w3[2] - k[2] * w3[1], k[2] * w3[0] - k[0] * w3[2], k[0] * w3[1] - k[1] * w3[0]];
    return w3.map((x, j) => x * c + cr[j] * sn + k[j] * kv * (1 - c)); };
  // poussée purement normale : la vitesse horizontale pivote autour du rayon ; angle = Δv / v
  const sp = Math.hypot(...w3), n = plNormal(v.pl), hs = (q[0] * q[3] - q[1] * q[2]) >= 0 ? 1 : -1, d = Math.abs(incT - ci); let best = null;
  for (const sg of [1, -1]) { const ns = planeFrom3(r3, rotNormal(w3, n, sg * d * sp)), e = Math.abs(inclOf(ns.pl, ns.s) - incT); if (!best || e < best.e) best = { e, sg }; }
  void rot; setNode(v, tn, 0, 0, best.sg * hs * d * sp);
}
/* Angle entre le plan (orienté) du vaisseau et celui d'une cible */
function hVec(o) { const s = stateAt(o, U().t), r = to3(o.pl, s[0], s[1]), w = to3(o.pl, s[2], s[3]); const h = [r[1] * w[2] - r[2] * w[1], r[2] * w[0] - r[0] * w[2], r[0] * w[1] - r[1] * w[0]], L = Math.hypot(...h) || 1; return h.map(x => x / L); }
function planeGap(v, o) { const a = hVec(v), b = hVec(o); return Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)); }
/* Aligne le plan orbital sur celui d'une cible : poussée normale là où les deux plans se croisent. */
function matchPlaneNode(v, o) {
  const b = BODIES[v.body], t = U().t, s0 = stateAt(v, t), el = apEl(v), P = el.closed ? el.period : 3600, hA = hVec(v), hB = hVec(o);
  let L = [hA[1] * hB[2] - hA[2] * hB[1], hA[2] * hB[0] - hA[0] * hB[2], hA[0] * hB[1] - hA[1] * hB[0]]; const LL = Math.hypot(...L); if (LL < 1e-6) return false; L = L.map(x => x / LL);
  let best = null; for (let k = 1; k <= 720; k++) { const tt = t + 60 + P * k / 720, q = kepler(...s0, tt - t, b.mu), r3 = to3(v.pl, q[0], q[1]), rr = Math.hypot(...r3), d = Math.abs(r3[0] * L[0] + r3[1] * L[1] + r3[2] * L[2]) / rr; if (!best || d > best.d) best = { d, tt }; if (best.d > 0.9995) break; }
  const q = kepler(...s0, best.tt - t, b.mu), r3 = to3(v.pl, q[0], q[1]), w3 = to3(v.pl, q[2], q[3]), n = plNormal(v.pl), hs = (q[0] * q[3] - q[1] * q[2]) >= 0 ? 1 : -1, gap = Math.acos(clamp(hA[0] * hB[0] + hA[1] * hB[1] + hA[2] * hB[2], -1, 1)), sp = Math.hypot(...w3);
  let pick = null; for (const sg of [1, -1]) { const w2 = rotNormal(w3, n, sg * gap * sp), h = [r3[1] * w2[2] - r3[2] * w2[1], r3[2] * w2[0] - r3[0] * w2[2], r3[0] * w2[1] - r3[1] * w2[0]], Lh = Math.hypot(...h), e = 1 - (h[0] * hB[0] + h[1] * hB[1] + h[2] * hB[2]) / Lh; if (!pick || e < pick.e) pick = { e, sg }; }
  setNode(v, best.tt, 0, 0, pick.sg * hs * gap * sp); return true;
}
/* ---------------- Étapes ---------------- */
const STEP = {
  matchPlane(v, st) {
    const o = vById(st.vid); if (!o || o.dead || o.landed || o.body !== v.body) return true;
    if (v.node) { apExec(v); return false; }
    const gap = planeGap(v, o); if (gap < 0.0035 || (st.tries || 0) >= 3) return true;
    if (!inStableOrbit(v)) return true; st.tries = (st.tries || 0) + 1; if (!matchPlaneNode(v, o)) return true; return false;
  },
  plane(v, st) {
    if (v.node) { apExec(v); return false; }
    if (st.made) { const ci = inclOf(v.pl, [v.x, v.y, v.vx, v.vy]); if (Math.abs(ci - st.inc) < 0.01 || (st.tries || 0) >= 2) { if (st.inc < 0.006 && Math.abs(ci) < 0.02) { const ns = planeFrom3(to3(v.pl, v.x, v.y), to3(v.pl, v.vx, v.vy)); if (ns.pl && ns.pl[0] < 0.02) { const r = to3(v.pl, v.x, v.y), w = to3(v.pl, v.vx, v.vy); v.pl = null; v.x = r[0]; v.y = r[1]; v.vx = w[0]; v.vy = w[1]; } } return true; } st.tries = (st.tries || 0) + 1; }
    if (!inStableOrbit(v)) return true;
    planeNode(v, st.inc); st.made = true; return false;
  },
  ascent(v, st) {
    const b = BODIES[v.body], r = Math.hypot(v.x, v.y), alt = r - b.R, agl = aglOf(v), up = Math.atan2(v.y, v.x), el = apEl(v), H = lowAlt(b);
    if (!v.ignited) { if (st.inc && v.landed) launchPlane(v, st.inc); v.throttle = 1; doStage(v); }
    const p = b.atmo ? Math.min(85, 90 * Math.sqrt(Math.max(0, alt - 800 - PAD_H) / (b.atmo * 0.85))) : (agl < 150 ? 0 : Math.min(85, 25 + 60 * agl / (H * 0.5)));
    if (st.ins || (el.closed && el.ra - b.R >= H * 0.97)) { // insertion en orbite en boucle fermée
      st.ins = true; const vv = (v.x * v.vx + v.y * v.vy) / r, safe = b.R + (b.atmo || b.hmax + 500) + 4000;
      if (el.closed && el.rp > safe) { v.throttle = 0; return true; }
      const { F, m } = apThrust(v), acc = Math.max(0.1, F / m), need = el.closed ? Math.sqrt(b.mu / el.ra) - Math.sqrt(b.mu * (2 / el.ra - 1 / el.a)) : 500, tb = need / acc, at = el.closed ? apsisTimes(el, b.mu).tAp : 0;
      const raH = el.closed ? el.ra - b.R : Infinity, hor = up + Math.PI / 2, floor = b.atmo || b.hmax + 500;
      // nez relevé (> 0) si l'apoapside est trop basse ou si l'on retombe ; nez baissé si elle est trop haute
      let pitch = clamp((H - raH) / H * 2.5, -0.5, 0.6) + clamp(-vv / 120, 0, 0.6); if (alt < floor && pitch < 0) pitch = Math.max(pitch, -0.08);
      apPoint(v, hor - pitch);
      if (el.closed && vv > 0 && raH >= H * 0.97 && at > tb / 2 + 5) { v.throttle = 0; if (!b.atmo || alt > b.atmo) apWarpTo(U().t + at - tb / 2 - 15); else if (RT.warp < PHYS_MAX) setWarp(PHYS_MAX, true); return false; }
      if (RT.warp) setWarp(0, true); v.throttle = Math.abs(angDiff(hor - pitch, v.a)) < 0.25 ? 1 : 0.2; apAutoStage(v); return false; }
    apPoint(v, up + p * Math.PI / 180); v.throttle = 1; if (RT.warp) setWarp(0, true); apAutoStage(v); return false;
  },
  circ(v, st) {
    if (!st.made && inStableOrbit(v)) { const e0 = apEl(v); if ((e0.ra - e0.rp) / e0.a < 0.1 || (st.tries || 0) >= 1) return true; st.tries = 1; } // arrondit l'orbite si elle est trop elliptique
    if (st.made && !v.node) { if (inStableOrbit(v) || (st.tries || 0) >= 3) return true; st.made = false; st.tries = (st.tries || 0) + 1; }
    if (!st.made) { const b = BODIES[v.body], el = apEl(v), t = U().t, s0 = stateAt(v, t), vv = (s0[0] * s0[2] + s0[1] * s0[3]) / Math.hypot(s0[0], s0[1]);
      const at = el.closed ? apsisTimes(el, b.mu) : null;
      if (!el.closed || vv < -5 || at.tAp > el.period * 0.6 || el.rp < b.R + (b.atmo || 0) * 0.5) { // apoapside dépassée : circulariser tout de suite
        const s1 = kepler(...s0, 15, b.mu), r = Math.hypot(s1[0], s1[1]), vc = Math.sqrt(b.mu / r), ux = s1[0] / r, uy = s1[1] / r, tx = -uy, ty = ux, sgn = (s1[2] * tx + s1[3] * ty) >= 0 ? 1 : -1;
        const dvx = tx * vc * sgn - s1[2], dvy = ty * vc * sgn - s1[3], pr = proRad(s1); setNode(v, t + 15, dvx * pr.px + dvy * pr.py, dvx * pr.rx + dvy * pr.ry); }
      else { const q = kepler(...s0, at.tAp, b.mu), rA = Math.hypot(q[0], q[1]); setNode(v, t + Math.max(at.tAp, 20), Math.sqrt(b.mu / rA) - Math.hypot(q[2], q[3]), 0); }
      st.made = true; }
    apExec(v); return false;
  },
  xfer(v, st) {
    const b = BODIES[v.body], c = BODIES[st.to], t = U().t;
    if (st.coast) { if (v.body === st.to) { setWarp(0, true); return true; } if (!st.mid && v.body === b.id && st.tEnc && t > st.tN + (st.tEnc - st.tN) * 0.5) { st.mid = true; midCourse(v, st.to, arrivePe(c, v) * 0.87); if (v.node) { st.coast = false; st.made = true; return false; } } apWarpTo(t + 1e9); return false; }
    if (!st.made) { const s = stateAt(v, t), el = apEl(v), r0 = el.a, n0 = Math.sqrt(b.mu / (r0 * r0 * r0)), aT = (r0 + c.orbitR) / 2, tH = Math.PI * Math.sqrt(aT ** 3 / b.mu), need = Math.PI - c.omega * tH;
      const cr = bodyRel(c, t), phi0 = angN(Math.atan2(cr.y, cr.x) - Math.atan2(s[1], s[0])), rate = c.omega - n0, per = TAU / Math.abs(rate);
      let dt0 = ((angN(need - phi0) / rate) % per + per) % per; if (dt0 < 120) dt0 += per;
      const dv0 = Math.sqrt(b.mu * (2 / r0 - 1 / aT)) - Math.sqrt(b.mu / r0), peT = lowAlt(c) * 1.3; let best = null;
      const BS = burnStages(v);
      for (let i = -12; i <= 12; i++) for (let j = -6; j <= 6; j++) { const tn = t + dt0 + i * el.period / 90, dv = dv0 * (1 + j * 0.008); if (tn < t + 30) continue; const E = ejectSim(s, t, tn, dv, b.mu, BS);
        const sg = predictChain(E.s, b.id, E.t, { maxSeg: 2, target: c.id }), enc = sg[1] && sg[1].body === c.id, sc = enc ? Math.abs(sg[1].el.rp - c.R - peT) + (sg[1].impact ? 1e7 : 0) : 1e9 + (sg[0].closest ? sg[0].closest.d : 1e12);
        if (!best || sc < best.sc) best = { sc, tn, dv, tEnc: enc ? sg[1].t0 : tn + tH }; }
      for (let pass = 0; pass < 2; pass++) { const c0 = best, ht = el.period / (pass ? 2160 : 360), hd = dv0 * (pass ? 0.0004 : 0.002);
        for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const tn = c0.tn + i * ht, dv = c0.dv + j * hd; if (tn < t + 30) continue; const E = ejectSim(s, t, tn, dv, b.mu, BS);
          const sg = predictChain(E.s, b.id, E.t, { maxSeg: 2, target: c.id }), enc = sg[1] && sg[1].body === c.id, sc = enc ? Math.abs(sg[1].el.rp - c.R - peT) + (sg[1].impact ? 1e7 : 0) : 1e9 + (sg[0].closest ? sg[0].closest.d : 1e12);
          if (sc < best.sc) best = { sc, tn, dv, tEnc: enc ? sg[1].t0 : tn + tH }; } }
      setNode(v, best.tn, best.dv, 0); st.made = true; st.tN = best.tn; st.tEnc = best.tEnc; }
    if (apExec(v)) { st.coast = true; } return false;
  },
  capture(v, st) {
    const b = BODIES[v.body], el = apEl(v), t = U().t, peT = lowAlt(b);
    // une lune croisée en chemin dévie l'arrivée : on la survole moteurs coupés, puis tout est recalculé (v50)
    if (!st.bd) st.bd = v.body;
    if (v.body !== st.bd && BODIES[v.body].parent === st.bd) { v.throttle = 0; if (!st.moon) { st.moon = 1; v.node = null; note('🧭 Survol de ' + b.name + ' en chemin : la capture sera recalculée ensuite.'); }
      if (v.node) { apExec(v); return false; } const fl = b.hmax + 6000 + (b.atmo || 0), vr = v.x * v.vx + v.y * v.vy; if (vr < 0 && el.rp - b.R < fl && (st.mfix || 0) < 3) { st.mfix = (st.mfix || 0) + 1; const s1 = kepler(...stateAt(v, t), 60, b.mu), pr = proRad(s1); for (let rad = 2; rad <= 600; rad += 2) for (const sg of [1, -1]) { const e2 = orbitElems(s1[0], s1[1], s1[2] + pr.rx * rad * sg, s1[3] + pr.ry * rad * sg, b.mu); if (e2.rp - b.R >= fl + 4000) { setNode(v, t + 60, 0, rad * sg); return false; } } }
      apWarpTo(t + 1e9); return false; }
    if (st.moon && v.body === st.bd) { st.moon = 0; st.made = false; st.fix = 0; st.tries = 0; setWarp(0, true); v.node = null; return false; }
    if (v.node) { apExec(v); return false; }
    const floorA = b.atmo ? b.atmo + 5000 : b.hmax + 4000;
    // ne jamais laisser le périapside dans l'atmosphère (freinage long autour des géantes) : on corrige avant de rendre la main
    if (st.made) { if (inStableOrbit(v) || (st.tries || 0) >= 5 || ((st.tries || 0) >= 2 && el.rp - b.R >= floorA)) return true; st.tries = (st.tries || 0) + 1; st.made = false; }
    if ((st.fix || 0) < 4) { let low = el.rp - b.R, want = Math.max(peT * 0.85, floorA + 3000);
      if (low >= floorA && !(el.closed && el.ra < b.soi)) { const at0 = apsisTimes(el, b.mu); if (at0.tPe > 30 && isFinite(at0.tPe)) { const s0 = stateAt(v, t), q = kepler(...s0, at0.tPe, b.mu), rq = Math.hypot(q[0], q[1]);
        const sim = ejectSim(s0, t, t + at0.tPe, Math.sqrt(b.mu / rq) - Math.hypot(q[2], q[3]), b.mu, burnStages(v)); low = Math.min(low, sim.minR - b.R); want = Math.max(want, (el.rp - b.R) + 2.2 * (floorA - low) + 3000); } }
      if (low < floorA) { st.fix = (st.fix || 0) + 1; const s1 = kepler(...stateAt(v, t), 60, b.mu), pr = proRad(s1);
        for (let rad = 5; rad <= 1200; rad += 5) { const s2 = [s1[0], s1[1], s1[2] + pr.rx * rad, s1[3] + pr.ry * rad], e2 = orbitElems(...s2, b.mu); if (e2.rp - b.R >= want) { setNode(v, t + 60, 0, rad); return false; } } } }
    if (el.closed && el.ra < b.soi && Math.abs(el.ra - el.rp) / el.a < 0.15 && el.rp - b.R > (b.atmo || b.hmax + 500)) return true;
    const at = apsisTimes(el, b.mu); let tp = at.tPe; if (!(tp > 30)) tp = 30; const q = kepler(...stateAt(v, t), tp, b.mu), rp = Math.hypot(q[0], q[1]);
    setNode(v, t + tp, Math.sqrt(b.mu / rp) - Math.hypot(q[2], q[3]), 0); st.made = true; return false;
  },
  escape(v, st) {
    const b = BODIES[v.body], P = BODIES[st.to], t = U().t;
    if (st.coast) { if (v.body === st.to) { setWarp(0, true); return true; } apWarpTo(t + 1e9); return false; }
    if (!st.made) { const el = apEl(v), s = stateAt(v, t), r0 = Math.hypot(s[0], s[1]), v0 = Math.hypot(s[2], s[3]), base = Math.sqrt(2 * b.mu / r0) - v0, peT = st.reentry ? P.atmo * 0.42 : lowAlt(P); let best = null;
      const BS = burnStages(v);
      for (let i = 0; i < 40; i++) { const tn = t + 60 + el.period * i / 40;
        for (let j = 0; j < 14; j++) { const dv = base + 15 + j * 50, E = ejectSim(s, t, tn, dv, b.mu, BS), sg = predictChain(E.s, b.id, E.t, { maxSeg: 2 });
          if (sg[1] && sg[1].body === st.to) { const sc = Math.abs(sg[1].el.rp - P.R - peT) + dv * 30; if (!best || sc < best.sc) best = { sc, tn, dv }; } } }
      if (!best) { apFail(v, 'aucune trajectoire de retour trouvée.'); return false; }
      setNode(v, best.tn, best.dv, 0); st.made = true; }
    if (apExec(v)) st.coast = true; return false;
  },
  interp(v, st) {
    const P = BODIES[v.body], Q = BODIES[st.to], H = BODIES[P.parent] || BODIES.helios, t = U().t;
    if (st.coast) {
      if (v.body === st.to) { setWarp(0, true); return true; }
      if (v.body === H.id && (st.mid || 0) < 4 && t > (st.tExit || (st.tExit = t)) + (2 + 12 * (st.mid || 0)) * DAY) { st.mid = (st.mid || 0) + 1; midCourse(v, st.to, arrivePe(Q, v)); if (v.node) { st.coast = false; st.made = true; return false; } }
      apWarpTo(t + 1e9); return false; }
    if (v.node) { if (apExec(v)) st.coast = true; return false; }
    if (st.made) { st.coast = true; return false; }
    const aT = (P.orbitR + Q.orbitR) / 2, tH = Math.PI * Math.sqrt(aT ** 3 / H.mu), need = Math.PI - Q.omega * tH, rate = Q.omega - P.omega, syn = TAU / Math.abs(rate);
    if (!st.tw) { const pa = bodyAbs(P, t), qa = bodyAbs(Q, t), phi0 = angN(Math.atan2(qa.y, qa.x) - Math.atan2(pa.y, pa.x)); let dt0 = ((angN(need - phi0) / rate) % syn + syn) % syn; st.tw = t + dt0; st.tw0 = st.tw;
      // départ rapide : si la fenêtre économique est loin, on cherche une trajectoire plus énergique qui part dans les prochains jours (solveur de Lambert)
      if (v.ap.goal.fast !== false && dt0 > 6 * DAY) { const F2 = fastTransfer(v, P, Q, H, t, dt0, tH); if (F2) { st.tw = F2.tD; st.vinfV = F2.vinf; st.tof = F2.tof; st.fast = F2; note('🧭 Départ rapide vers ' + Q.name + ' : ' + fmtT(F2.tof) + ' de voyage, +' + Math.round(F2.extra) + ' m/s par rapport à la fenêtre idéale (dans ' + fmtT(dt0) + ').'); } }
      if (!st.fast) { const L = lambertRefine(P, Q, H, st.tw, tH, t + 0.1 * DAY); if (L) { st.tw = st.tw0 = L.tD; st.vinfV = L.vinf; st.tof = L.tof; } } }
    const el = apEl(v);
    if (t < st.tw - 2 * el.period) { v.throttle = 0; apWarpTo(st.tw - 2 * el.period); v.ap.wait = st.tw; return false; }
    // éjection
    const s = stateAt(v, t), r0 = el.a, v0 = Math.sqrt(P.mu / r0), vp = Math.sqrt(H.mu * (2 / P.orbitR - 1 / aT)), vinf = st.vinfV ? Math.hypot(st.vinfV[0], st.vinfV[1]) : vp - P.omega * P.orbitR, e = 1 + r0 * vinf * vinf / P.mu, nuInf = Math.acos(-1 / e);
    const pv = bodyAbs(P, st.tw), asym = st.vinfV ? Math.atan2(st.vinfV[1], st.vinfV[0]) : Math.atan2(pv.vy, pv.vx) + (vinf < 0 ? Math.PI : 0), thP = asym - nuInf, n0 = Math.sqrt(P.mu / r0 ** 3), th0 = Math.atan2(s[1], s[0]);
    let tb = t + ((angN(thP - th0) / n0) % el.period + el.period) % el.period; while (tb < st.tw - el.period / 2) tb += el.period; while (tb > st.tw + el.period / 2) tb -= el.period; if (tb < t + 60) tb += el.period;
    const dv0 = Math.sqrt(vinf * vinf + 2 * P.mu / r0) - v0, peT = arrivePe(Q, v); let best = null;
    const BS = burnStages(v);
    const dj = st.vinfV ? 0.03 : 0.018; for (let i = -18; i <= 18; i++) for (let j = -8; j <= 8; j++) { const tn = tb + i * el.period / 36, dv = dv0 * (1 + j * dj); if (tn < t + 60) continue; const E = ejectSim(s, t, tn, dv, P.mu, BS);
      const sg = predictChain(E.s, P.id, E.t, { maxSeg: 3, target: Q.id }), q = sg.find(x => x.body === Q.id && (!st.tof || x.t0 - tn < st.tof * 1.5 + 5 * DAY)), hs = sg.find(x => x.body === 'helios');
      const oth = sg.some(x => x.body !== P.id && x.body !== H.id && x.body !== Q.id && (!q || sg.indexOf(x) < sg.indexOf(q))) ? 1e8 : 0, sc = (q ? Math.abs(q.el.rp - Q.R - peT) : 1e9 + vMiss(hs, P, st, hs && hs.closest ? hs.closest.d : 1e13)) + oth; if (!best || sc < best.sc) best = { sc, tn, dv }; }
    // affinage autour de la meilleure solution (instant et Δv plus fins) : vise vraiment la sphère d'influence
    for (let pass = 0; pass < 2; pass++) { const c = best, ht = el.period / (pass ? 1296 : 216), hd = dv0 * (pass ? 0.0006 : 0.003);
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const tn = c.tn + i * ht, dv = c.dv + j * hd; if (tn < t + 60) continue; const E = ejectSim(s, t, tn, dv, P.mu, BS);
        const sg = predictChain(E.s, P.id, E.t, { maxSeg: 3, target: Q.id }), q = sg.find(x => x.body === Q.id && (!st.tof || x.t0 - tn < st.tof * 1.5 + 5 * DAY)), hs = sg.find(x => x.body === 'helios');
        const oth = sg.some(x => x.body !== P.id && x.body !== H.id && x.body !== Q.id && (!q || sg.indexOf(x) < sg.indexOf(q))) ? 1e8 : 0, sc = (q ? Math.abs(q.el.rp - Q.R - peT) + (q.impact ? 1e7 : 0) : 1e9 + vMiss(hs, P, st, hs && hs.closest ? hs.closest.d : 1e13)) + oth; if (sc < best.sc) best = { sc, tn, dv }; } }
    if (st.fast && !(best.sc < 1e8)) { note('🧭 Départ rapide impossible à viser proprement : retour à la fenêtre de tir idéale.'); st.fast = null; st.vinfV = null; st.tw = 0; v.ap.goal.fast = false; return false; }
    setNode(v, best.tn, best.dv, 0); st.made = true; return false;
  },
  setAlt(v, st) {
    const b = BODIES[v.body], el = apEl(v), t = U().t, rt = b.R + st.alt;
    if (v.node) { apExec(v); return false; }
    if (Math.abs(el.rp - rt) / rt < 0.04 && Math.abs(el.ra - rt) / rt < 0.04) return true;
    if (!st.p1) { const s1 = kepler(...stateAt(v, t), 30, b.mu), r = Math.hypot(s1[0], s1[1]), big = rt < r && (r - rt) > rt * 0.04 && (st.n || 0) < 6, rA = big ? rt + 0.3 * (r - rt) : rt, a = (r + rA) / 2; // descente par paliers au-dessus d'une atmosphère
      if (big) st.n = (st.n || 0) + 1;
      // vitesse visée : horizontale (sans composante radiale), sinon la périapside réelle finit plus bas que prévu sur une orbite elliptique
      const vh = Math.sqrt(b.mu * (2 / r - 1 / a)), ux = s1[0] / r, uy = s1[1] / r, hs = Math.sign(s1[0] * s1[3] - s1[1] * s1[2]) || 1, tx = -uy * hs, ty = ux * hs, D = [tx * vh - s1[2], ty * vh - s1[3]], pr = proRad(s1);
      setNode(v, t + 30, D[0] * pr.px + D[1] * pr.py, D[0] * pr.rx + D[1] * pr.ry); st.p1 = true; return false; }
    if (!st.p2) { const at = apsisTimes(el, b.mu), useAp = Math.abs(el.ra - rt) < Math.abs(el.rp - rt), tt = Math.max(30, useAp ? at.tAp : at.tPe), q = kepler(...stateAt(v, t), tt, b.mu), r = Math.hypot(q[0], q[1]);
      setNode(v, t + tt, Math.sqrt(b.mu / r) - Math.hypot(q[2], q[3]), 0); st.p2 = true; return false; }
    if ((st.n || 0) && st.n < 6) { st.p1 = st.p2 = false; return false; }
    return true;
  },
  deorbit(v, st) {
    const b = BODIES[v.body], t = U().t;
    if (v.node) { apExec(v); return false; }
    if (st.made) return true;
    const s = stateAt(v, t), el = apEl(v), tgtPe = st.atmo ? b.R + b.atmo * 0.3 : b.R * 0.96;
    let tn = t + 40, pro = 0;
    const calc = (tt) => { const s1 = kepler(...s, tt - t, b.mu), r = Math.hypot(s1[0], s1[1]), a = (r + tgtPe) / 2; return { s1, pro: Math.sqrt(b.mu * (2 / r - 1 / a)) - Math.hypot(s1[2], s1[3]) }; };
    if (st.near && st.near.body === v.body) { let best = null;
      for (let i = 0; i < 90; i++) { const tt = t + 40 + el.period * i / 90, c = calc(tt), pr = proRad(c.s1), s2 = [c.s1[0], c.s1[1], c.s1[2] + pr.px * c.pro, c.s1[3] + pr.py * c.pro], e2 = orbitElems(...s2, b.mu);
        const rImp = b.R + (TERR[b.id + 'Base'] || 0), cosv = clamp((e2.p / rImp - 1) / e2.e, -1, 1), nuI = -Math.acos(cosv), thI = e2.argp + e2.dir * nuI, lead = e2.dir * 0.012;
        const d = Math.abs(angDiff(thI - lead, st.near.th)); if (!best || d < best.d) best = { d, tt, pro: c.pro }; }
      tn = best.tt; pro = best.pro; } else pro = calc(tn).pro;
    setNode(v, tn, pro, 0); st.made = true; return false;
  },
  descent(v, st) {
    const b = BODIES[v.body], r = Math.hypot(v.x, v.y), up = Math.atan2(v.y, v.x), agl = aglOf(v), sp = Math.hypot(v.vx, v.vy), vv = (v.x * v.vx + v.y * v.vy) / r, g = b.mu / (r * r);
    if (v.landed) { v.throttle = 0; return true; }
    let { F, m } = apThrust(v);
    if (F <= 0) { const p = stagePlan(v)[0]; if (p && p.t !== 'chute') { v.throttle = 1; doStage(v); return false; } if (useChutes(v, b) && v.chute === 'stowed') doStage(v); return false; }
    const acc = F / m, stopD = sp * sp / (2 * Math.max(0.3, acc * 0.85 - g));
    let thr = 0;
    if (sp > 6) { apPoint(v, Math.atan2(-v.vy, -v.vx)); if (agl < stopD * 1.15 + 60 && Math.abs(angDiff(Math.atan2(-v.vy, -v.vx), v.a)) < 0.3) thr = 1; }
    if (agl < 180 && sp <= 9) { apPoint(v, up); const want = -Math.max(1.2, Math.min(6, agl / 18)); thr = clamp((g + (want - vv) * 1.5) / acc, 0, 1); }
    v.throttle = thr;
    if (thr === 0 && agl > stopD * 2 + 3000) apWarpTo(U().t + (agl - stopD * 1.5) / Math.max(-vv, 5) * 0.5); else if (RT.warp > 1) setWarp(thr ? 0 : 1, true);
    return false;
  },
  reentry(v, st) {
    const b = BODIES[v.body], alt = Math.hypot(v.x, v.y) - b.R;
    if (v.landed) { v.throttle = 0; return true; }
    v.throttle = 0; if (Math.hypot(v.vx, v.vy) > 2) apPoint(v, Math.atan2(-v.vy, -v.vx));
    if (alt > b.atmo * 1.05) { // correction de trajectoire : viser une périapse dans la haute atmosphère
      const e = orbitElems(v.x, v.y, v.vx, v.vy, b.mu), hi = b.R + b.atmo * 0.62, lo = b.R + b.atmo * 0.22, tg = b.R + b.atmo * 0.42;
      if (!st.fixOff && (e.rp > hi || e.rp < lo)) { const sp = Math.hypot(v.vx, v.vy), pro = Math.atan2(v.vy, v.vx), dir = e.rp > hi ? pro + Math.PI : pro; apPoint(v, dir); if (RT.warp > PHYS_MAX) setWarp(PHYS_MAX, true);
        st.fixT = st.fixT || U().t; if (U().t - st.fixT > 3600 || (sp < 1)) { st.fixOff = true; return false; }
        v.throttle = Math.abs(angDiff(v.a, dir)) < 0.08 ? clamp(Math.abs(e.rp - tg) / Math.max(2e5, b.R * 0.05), 0.04, 1) : 0; if (v.throttle > 0) v.ignited = true; return false; }
      st.fixT = 0; apWarpTo(U().t + 1e9); return false; }
    if (RT.warp > PHYS_MAX) setWarp(PHYS_MAX, true);
    const pl = stagePlan(v), hasCh = pl.some(p => p.t === 'chute');
    if (!st.sep) { if (pl.length && pl[0].t !== 'chute' && hasCh) { if (!st.lt || U().t - st.lt > 1.5) { doStage(v); st.lt = U().t; } } else st.sep = true; }
    if (st.sep && v.chute === 'stowed' && hasCh && alt < b.atmo * 0.45) doStage(v);
    if (alt < 3000 && RT.warp) setWarp(0, true);
    // freinage final aux rétrofusées si le parachute ne suffit pas et qu'il reste de l'ergol
    { const r = Math.hypot(v.x, v.y), agl = aglOf(v), vs = -(v.x * v.vx + v.y * v.vy) / r, tol = legTol(v); if (agl < 260 && vs > tol * 0.6) { const T = apThrust(v); if (T.F > 0) { apPoint(v, Math.atan2(v.y, v.x)); const need = (vs * vs - (tol * 0.35) ** 2) / (2 * Math.max(agl - 2, 4)) + b.mu / (r * r); v.throttle = clamp(need * T.m / T.F, 0, 1); v.ignited = true; if (!st.retroN) { st.retroN = 1; note('🔥 Rétrofusées : freinage final avant le contact.'); } } } }
    return false;
  },
  rdv(v, st) {
    const T = vById(st.vid), b = BODIES[v.body], t = U().t; if (!T || T.dead) { apFail(v, 'cible disparue.'); return false; }
    if (T.body !== v.body) { apFail(v, 'la cible n\'est plus autour du même astre.'); return false; }
    if (v.node) { apExec(v); return false; }
    if (st.made) {
      if (!st.mid && st.tN && t > st.tN + (st.tCA - st.tN) * 0.4 && st.tCA - t > 600) { st.mid = true; const s1 = kepler(...stateAt(v, t), 120, b.mu), q1 = kepler(...stateIn(T, t, v.pl), 120, b.mu), pr = proRad(s1), span = (st.tCA - t - 120) * 1.5; let best = null;
        for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const p = i * 6, r = j * 6, s2 = [s1[0], s1[1], s1[2] + pr.px * p + pr.rx * r, s1[3] + pr.py * p + pr.ry * r];
          for (let k = 1; k <= 120; k++) { const tt = span * k / 120, a2 = kepler(...s2, tt, b.mu), c2 = kepler(...q1, tt, b.mu), d = Math.hypot(a2[0] - c2[0], a2[1] - c2[1]) + Math.hypot(p, r) * 20; if (!best || d < best.d) best = { d, p, r, tCA: t + 120 + tt }; } }
        if (best && (best.p || best.r)) { setNode(v, t + 120, best.p, best.r); st.tCA = best.tCA; return false; } }
      if (t < st.tCA - 90) { v.throttle = 0; apWarpTo(st.tCA - 90); return false; } return true; }
    const s = stateAt(v, t), q = stateIn(T, t, v.pl), el = apEl(v), elT = orbitElems(...q, b.mu), r0 = el.a, rt = elT.a, n0 = Math.sqrt(b.mu / r0 ** 3), nT = Math.sqrt(b.mu / rt ** 3);
    if (Math.abs(r0 - rt) / rt < 0.1) { const alt = rt * 0.85 - b.R > lowAlt(b) ? rt * 0.85 - b.R : rt * 1.2 - b.R; v.ap.steps.splice(0, 0, { k: 'setAlt', alt }); return false; }
    const aT = (r0 + rt) / 2, tH = Math.PI * Math.sqrt(aT ** 3 / b.mu), need = Math.PI - nT * tH, phi0 = angN(Math.atan2(q[1], q[0]) - Math.atan2(s[1], s[0])), rate = nT - n0, per = TAU / Math.abs(rate);
    let dt0 = ((angN(need - phi0) / rate) % per + per) % per; if (dt0 < 120) dt0 += per;
    const dv0 = Math.sqrt(b.mu * (2 / r0 - 1 / aT)) - Math.sqrt(b.mu / r0); let best = null;
    for (let i = -4; i <= 4; i++) for (let j = -6; j <= 6; j++) { const tn = t + dt0 + i * el.period / 120, dv = dv0 * (1 + j * 0.006), s1 = kepler(...s, tn - t, b.mu), pr = proRad(s1), s2 = [s1[0], s1[1], s1[2] + pr.px * dv, s1[3] + pr.py * dv], q1 = kepler(...q, tn - t, b.mu);
      for (let k = 1; k <= 160; k++) { const tt = tH * 1.6 * k / 160, a = kepler(...s2, tt, b.mu), c = kepler(...q1, tt, b.mu), d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (!best || d < best.d) best = { d, tn, dv, tCA: tn + tt }; } }
    setNode(v, best.tn, best.dv, 0); st.made = true; st.tCA = best.tCA; st.tN = best.tn; return false;
  },
  approach(v, st) {
    const T = vById(st.vid), t = U().t; if (!T || T.dead) { if (astPart(v) || !st.grab) return true; apFail(v, 'cible disparue.'); return false; }
    if (st.grab && astPart(v)) { RT.rcsOn = false; return true; }
    const q = stateIn(T, t, v.pl), dx = q[0] - v.x, dy = q[1] - v.y, d = Math.hypot(dx, dy), rvx = v.vx - q[2], rvy = v.vy - q[3], rv = Math.hypot(rvx, rvy);
    let { F, m } = apThrust(v); const ast = isAst(T), claw = clawEnds(v).includes('top');
    const ports = !ast && portEnds(v).includes('top') && rcsPower(v) > 0 && portList(T).length;
    // phase finale : amarrage ou grappin
    if (d < 120 && rv < 1.5 && (ports || (ast && claw))) {
      if (RT.warp) setWarp(0, true);
      if (ast && claw) { st.grab = true; const dir = Math.atan2(dy, dx); apPoint(v, dir); const R = T.parts[0].ast.R, gap = d - R - geom(v.parts).comT; const want = gap > 3 ? Math.min(2, gap / 15) : 0.5, dvx = Math.cos(dir) * want - rvx, dvy = Math.sin(dir) * want - rvy, dd = Math.hypot(dvx, dvy);
        if (rcsPower(v) > 0) { RT.rcsOn = true; const fx = Math.cos(v.a), fy = Math.sin(v.a), f = dvx * fx + dvy * fy, sd = dvx * -fy + dvy * fx; RT.rcs = [Math.abs(sd) > 0.05 ? Math.sign(sd) : 0, Math.abs(f) > 0.05 ? Math.sign(f) : 0]; v.throttle = 0; }
        else { v.throttle = dd > 0.2 && Math.abs(angDiff(Math.atan2(dvy, dvx), v.a)) < 0.2 ? clamp(dd / (F / m), 0, 0.3) : 0; }
        return false; }
      const myP = portInfo(v, 'top'), tp = portList(Object.assign({}, T, { x: q[0], y: q[1] })).filter(p => p.kind === 'end' || p.kind === 'side').sort((a, b) => Math.hypot(a.x - myP.x, a.y - myP.y) - Math.hypot(b.x - myP.x, b.y - myP.y))[0];
      if (tp) { st.dock = true; apPoint(v, Math.atan2(-tp.fy, -tp.fx)); RT.rcsOn = true;
        const err = Math.abs(angDiff(Math.atan2(-tp.fy, -tp.fx), v.a)), lat = (myP.x - tp.x) * -tp.fy + (myP.y - tp.y) * tp.fx, along = (myP.x - tp.x) * tp.fx + (myP.y - tp.y) * tp.fy;
        const sAlong = Math.abs(lat) < 0.6 && err < 0.06 ? Math.max(0, along) : Math.max(along, 6), gx = tp.x + tp.fx * (Math.abs(lat) < 0.6 && err < 0.06 ? 0 : 6) - myP.x, gy = tp.y + tp.fy * (Math.abs(lat) < 0.6 && err < 0.06 ? 0 : 6) - myP.y;
        const gd = Math.hypot(gx, gy), want = Math.min(0.8, gd * 0.12), wx = gd > 0.05 ? gx / gd * want : 0, wy = gd > 0.05 ? gy / gd * want : 0, ex = wx - rvx, ey = wy - rvy, fx = Math.cos(v.a), fy = Math.sin(v.a), f = ex * fx + ey * fy, sd = ex * -fy + ey * fx;
        RT.rcs = err < 0.25 ? [Math.abs(sd) > 0.04 ? Math.sign(sd) : 0, Math.abs(f) > 0.04 ? Math.sign(f) : 0] : [0, 0]; v.throttle = 0; return false; }
    }
    if (d < 150 && rv < 0.6 && !(ports || (ast && claw))) { v.throttle = 0; return true; }
    if (F <= 0) { const p = stagePlan(v)[0]; if (p && p.t !== 'chute') { v.throttle = 1; doStage(v); return false; } apFail(v, 'plus de carburant.'); return false; }
    const vdes = d > 140 ? clamp(d / 25, 1, 60) : (ports || (ast && claw)) ? 1.2 : 0, ux = dx / (d || 1), uy = dy / (d || 1), ex = ux * vdes - rvx, ey = uy * vdes - rvy, e = Math.hypot(ex, ey);
    if (e > 0.5) { const ta = Math.atan2(ey, ex); apPoint(v, ta); v.throttle = Math.abs(angDiff(ta, v.a)) < 0.12 ? clamp(e / (F / m) / 1.2, 0.03, 1) : 0; } else v.throttle = 0;
    if (v.throttle === 0 && d > 3000) { if (RT.warp !== PHYS_MAX) setWarp(PHYS_MAX, true); } else if (RT.warp) setWarp(0, true);
    return false;
  },
};
/* Correction en cours de route : cherche un petit Δv qui donne la bonne périapside. */
/* Problème de Lambert plan (variables universelles, une révolution, sens direct). */
function stumpC(z) { return z > 1e-6 ? (1 - Math.cos(Math.sqrt(z))) / z : z < -1e-6 ? (Math.cosh(Math.sqrt(-z)) - 1) / -z : 0.5 - z / 24; }
function stumpS(z) { if (z > 1e-6) { const q = Math.sqrt(z); return (q - Math.sin(q)) / (q * q * q); } if (z < -1e-6) { const q = Math.sqrt(-z); return (Math.sinh(q) - q) / (q * q * q); } return 1 / 6 - z / 120; }
function lambert2(r1, r2, tof, mu) {
  const R1 = Math.hypot(r1[0], r1[1]), R2 = Math.hypot(r2[0], r2[1]), cr = r1[0] * r2[1] - r1[1] * r2[0]; let dth = Math.acos(clamp((r1[0] * r2[0] + r1[1] * r2[1]) / (R1 * R2), -1, 1)); if (cr < 0) dth = TAU - dth;
  if (Math.abs(1 - Math.cos(dth)) < 1e-9) return null; const A = Math.sin(dth) * Math.sqrt(R1 * R2 / (1 - Math.cos(dth)));
  const Y = z => R1 + R2 + A * (z * stumpS(z) - 1) / Math.sqrt(stumpC(z)), TT = z => { const y = Y(z); if (y < 0) return -1; const x = Math.sqrt(y / stumpC(z)); return (x * x * x * stumpS(z) + A * Math.sqrt(y)) / Math.sqrt(mu); };
  let lo = -4 * Math.PI * Math.PI, hi = 4 * Math.PI * Math.PI * 0.999; for (let i = 0; i < 80; i++) { const z = (lo + hi) / 2, tt = TT(z); if (tt < 0 || tt < tof) lo = z; else hi = z; }
  const z = (lo + hi) / 2, y = Y(z); if (!(y > 0)) return null; const f = 1 - y / R1, g = A * Math.sqrt(y / mu), gd = 1 - y / R2; if (!isFinite(g) || Math.abs(g) < 1e-9) return null;
  return { v1: [(r2[0] - f * r1[0]) / g, (r2[1] - f * r1[1]) / g], v2: [(gd * r2[0] - r1[0]) / g, (gd * r2[1] - r1[1]) / g] };
}
/* écart entre la vitesse d'excès obtenue et celle visée par Lambert (sert à viser quand la rencontre n'est pas encore détectée) */
function vMiss(hs, P, st, dflt) { if (!st.vinfV || !hs) return dflt; const pr = bodyRel(P, hs.t0); return Math.hypot(hs.s0[2] - pr.vx - st.vinfV[0], hs.s0[3] - pr.vy - st.vinfV[1]) * 1e5; }
function lambertRefine(P, Q, H, tw, tH, tMin) {
  const H0 = bodyAbs(H, tw); let best = null; const span = Math.min(4 * DAY, 0.08 * Math.abs(TAU / (Q.omega - P.omega)));
  for (let pass = 0; pass < 2; pass++) { const c = best, dS = pass ? span / 20 : span / 10, n = 10, tc = c ? c.tD : tw, fc = c ? c.tof : tH, fS = pass ? 0.01 : 0.04;
    for (let i = -n; i <= n; i++) { const tD = tc + i * dS; if (tD < tMin) continue; const pa = bodyAbs(P, tD);
      for (let k = -5; k <= 5; k++) { const tof = fc * (1 + k * fS), qa = bodyAbs(Q, tD + tof), L = lambert2([pa.x - H0.x, pa.y - H0.y], [qa.x - H0.x, qa.y - H0.y], tof, H.mu); if (!L) continue;
        const vi = [L.v1[0] - pa.vx, L.v1[1] - pa.vy], vo = [L.v2[0] - qa.vx, L.v2[1] - qa.vy], sc = Math.hypot(vi[0], vi[1]) + Math.hypot(vo[0], vo[1]);
        if (!best || sc < best.sc) best = { sc, tD, tof, vinf: vi }; } } }
  return best;
}
function fastTransfer(v, P, Q, H, t, dt0, tH) {
  const r0 = P.R + lowAlt(P), rq = Q.R + lowAlt(Q), dvE = vi => Math.sqrt(vi * vi + 2 * P.mu / r0) - Math.sqrt(P.mu / r0), dvC = vi => Math.sqrt(vi * vi + 2 * Q.mu / rq) - Math.sqrt(Q.mu / rq);
  const aT = (P.orbitR + Q.orbitR) / 2, vh1 = Math.abs(Math.sqrt(H.mu * (2 / P.orbitR - 1 / aT)) - P.omega * P.orbitR), vh2 = Math.abs(Math.sqrt(H.mu * (2 / Q.orbitR - 1 / aT)) - Q.omega * Q.orbitR), hoh = dvE(vh1) + dvC(vh2);
  let avail = 0; try { avail = stageStats(v.parts, 0).reduce((a, x) => a + x.dv, 0); } catch (e) { }
  const rest = (v.ap.steps || []).slice(1).filter(x => x.k !== 'capture'); let after = 0; try { after = apEstimate(Object.assign({}, v, { body: Q.id, landed: false }), rest); } catch (e) { }
  const budget = Math.max(0, avail - after - hoh) * 0.75; let best = null; const hor = Math.min(dt0 - DAY, 10 * DAY), H0 = bodyAbs(H, t);
  for (let d = 0.25 * DAY; d <= hor; d += 0.5 * DAY) { const tD = t + d, pa = bodyAbs(P, tD);
    for (let k = 0; k <= 16; k++) { const tof = tH * (0.45 + k * 0.06), qa = bodyAbs(Q, tD + tof), L = lambert2([pa.x - H0.x, pa.y - H0.y], [qa.x - H0.x, qa.y - H0.y], tof, H.mu); if (!L) continue;
      const vi = [L.v1[0] - pa.vx, L.v1[1] - pa.vy], vo = [L.v2[0] - qa.vx, L.v2[1] - qa.vy], tot = dvE(Math.hypot(vi[0], vi[1])) + dvC(Math.hypot(vo[0], vo[1])), extra = tot - hoh;
      if (extra > budget) continue; const sc = d + tof * 0.15 + extra * 1500; if (!best || sc < best.sc) best = { sc, tD, tof, vinf: vi, extra, tot }; } }
  return best;
}
function midCourse(v, to, peT) {
  { const b = BODIES[v.body], Q = BODIES[to], t = U().t; if (Q.parent === b.id) { const tn = t + 120, s1 = kepler(...stateAt(v, t), 120, b.mu), sg0 = predictChain(s1, b.id, tn, { maxSeg: 2, target: to });
    if (!sg0.some(x => x.body === to)) { // pas de rencontre prévue : on vise directement l'astre (Lambert)
      const aT = (Math.hypot(s1[0], s1[1]) + Q.orbitR) / 2, tH = Math.PI * Math.sqrt(aT ** 3 / b.mu); let best = null;
      for (let k = 0; k <= 40; k++) { const tof = tH * (0.3 + k * 0.04), qr = bodyRel(Q, tn + tof), L = lambert2([s1[0], s1[1]], [qr.x, qr.y], tof, b.mu); if (!L) continue; const dv = Math.hypot(L.v1[0] - s1[2], L.v1[1] - s1[3]); if (!best || dv < best.dv) best = { dv, L }; }
      if (best && best.dv < 4000) { const pr = proRad(s1), D = [best.L.v1[0] - s1[2], best.L.v1[1] - s1[3]]; let p = D[0] * pr.px + D[1] * pr.py, r = D[0] * pr.rx + D[1] * pr.ry;
        // décalage pour viser la périapside plutôt que le centre : petite recherche autour de la solution
        const evalP = (pp, rr) => { const s2 = [s1[0], s1[1], s1[2] + pr.px * pp + pr.rx * rr, s1[3] + pr.py * pp + pr.ry * rr], sg = predictChain(s2, b.id, tn, { maxSeg: 3, target: to }), q = sg.find(x => x.body === to); return q ? Math.abs(q.el.rp - Q.R - peT) + (q.impact ? 1e7 : 0) : 1e12; };
        let bs = { sc: evalP(p, r), p, r }; for (const st of [5, 1, 0.2]) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const pp = bs.p + i * st, rr = bs.r + j * st, sc = evalP(pp, rr); if (sc < bs.sc) bs = { sc, p: pp, r: rr }; }
        setNode(v, tn, bs.p, bs.r); return; } } } }
  const b = BODIES[v.body], Q = BODIES[to], t = U().t, tn = t + 120, s1 = kepler(...stateAt(v, t), 120, b.mu), pr = proRad(s1);
  // une correction qui ferait retomber sur l'astre actuel est exclue
  const score = (sg) => { const q = sg.find(x => x.body === to); if (!q && sg[0] && sg[0].impact) return 1e14; return q ? Math.abs(q.el.rp - Q.R - peT) + (q.impact ? 1e7 : 0) : 1e9 + ((sg.find(x => x.closest) || {}).closest || { d: 1e13 }).d; };
  const evalP = (p, r) => { const s2 = [s1[0], s1[1], s1[2] + pr.px * p + pr.rx * r, s1[3] + pr.py * p + pr.ry * r]; return score(predictChain(s2, b.id, tn, { maxSeg: 3, target: to })) + Math.hypot(p, r) * 300; };
  const base = evalP(0, 0); let best = { sc: base, p: 0, r: 0 };
  // rencontre déjà prévue : une petite retouche suffit, cherchée du plus gros pas au plus fin (v50)
  const fine = (c, S) => { for (const d of S) for (let k = 0; k < 3; k++) { let m = c; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const p = c.p + i * d, r = c.r + j * d, sc = evalP(p, r); if (sc < m.sc) m = { sc, p, r }; } if (m === c) break; c = m; } return c; };
  if (base < 1e9) { const q = fine(best, [8, 2, 0.5, 0.12, 0.03]); if (q.sc - Math.hypot(q.p, q.r) * 300 < Math.max(25000, peT * 0.25) && Math.hypot(q.p, q.r) < 60) { if (base > Math.max(30000, peT * 0.35) && Math.hypot(q.p, q.r) > 0.02) setNode(v, tn, q.p, q.r); return; } }
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const p = i * 40, r = j * 40, sc = evalP(p, r); if (sc < best.sc) best = { sc, p, r }; }
  const c = { p: best.p, r: best.r }; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const p = c.p + i * 6, r = c.r + j * 6, sc = evalP(p, r); if (sc < best.sc) best = { sc, p, r }; }
  best = fine(best, [2.5, 0.6, 0.15, 0.04]); const has = best.sc - Math.hypot(best.p, best.r) * 300 < 1e9, hadB = base < 1e9;
  if ((best.p || best.r) && (has || best.sc < base - 3e6) && (!hadB || best.sc < base * 0.7)) setNode(v, tn, best.p, best.r);
}
function apStep(v) {
  const ap = v.ap; if (!ap || v.dead) return; if (!controllable(v)) { apFail(v, 'aucun contrôle (équipage, sonde, électricité ou liaison).'); return; }
  const st = ap.steps[0]; if (!st) { apDone(v); return; } RT.rot = 0;
  // train et pièces déployables gérés par le pilote
  { const b0 = BODIES[v.body]; if (st.k === 'ascent' && !v.landed && aglOf(v) > 300) setGear(v, false, true);
    if ((st.k === 'deorbit' || st.k === 'reentry' || st.k === 'escape' && st.reentry) && b0.atmo && altOf(v) < b0.atmo * 2 + 30000 && v.x * v.vx + v.y * v.vy < 0) setDeploy(v, false);
    if (st.k === 'descent' || (st.k === 'reentry' && aglOf(v) < 8000)) setGear(v, true); }
  // le vaisseau n'est pas (ou plus) autour de l'astre prévu pour cette étape (capture manquée, sortie de SOI) : on replanifie depuis la situation réelle
  if (st.at && v.body !== st.at && !v.node) {
    ap.replan = (ap.replan || 0) + 1; if (ap.replan > 3) { apFail(v, 'trajectoire perdue autour de ' + BODIES[st.at].name + '.'); return; }
    note('🧭 Pilote auto : trajectoire corrigée, nouveau plan depuis ' + BODIES[v.body].name + '.'); ap.steps = apBuild(v, ap.goal); v.node = null; return; }
  let done = false; try { done = STEP[st.k](v, st); } catch (e) { console.error(e); apFail(v, 'erreur de calcul.'); return; }
  if (done && v.ap) { ap.steps.shift(); v.node = null; if (!ap.steps.length) apDone(v); }
}
function apLabel(v) { const ap = v.ap; if (!ap) return ''; const st = ap.steps[0]; if (!st) return ''; let l = AP_LABEL[st.k];
  if (st.to) l += ' → ' + BODIES[st.to].name; if (st.k === 'interp' && ap.wait && U().t < ap.wait) l = 'Attente de la fenêtre de tir (' + fmtT(ap.wait - U().t) + ')'; return l; }
