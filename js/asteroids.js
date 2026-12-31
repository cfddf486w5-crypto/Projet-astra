'use strict';
/* =====================================================================
   Astéroïdes : apparition, capture au grappin, largage, minage.
   Un astéroïde libre est un vaisseau (kind 'ship', drapeau ast) dont
   l'unique pièce est un rocher de taille variable.
   ===================================================================== */
const AST_CLASSES = [{ c: 'A', R: 3 }, { c: 'B', R: 5 }, { c: 'C', R: 7 }, { c: 'D', R: 10 }];
function isAst(v) { return v && v.kind === 'ship' && v.parts.length === 1 && v.parts[0].id === 'asteroid'; }
function mkAsteroid(cls) {
  const K = AST_CLASSES.find(x => x.c === cls) || AST_CLASSES[0], R = K.R * (0.85 + Math.random() * 0.3), vol = 4 / 3 * Math.PI * R * R * R, mass = vol * 1.1;
  const oreFrac = 0.3 + Math.random() * 0.35, p = mkInst('asteroid', 1);
  p.r = { ORE: Math.round(mass * oreFrac) }; p.ast = { R, rock: Math.round(mass * (1 - oreFrac)), seed: Math.floor(Math.random() * 1000), cls: K.c, ore0: p.r.ORE };
  p.h = 2 * R; p.w = 2 * R; return p;
}
function astName() { const L = 'ABCDEFGHJKLMNPRSTUVWXYZ'; return 'AST-' + L[Math.floor(Math.random() * L.length)] + L[Math.floor(Math.random() * L.length)] + '-' + (100 + Math.floor(Math.random() * 900)); }
function spawnAsteroid(zone) {
  const cls = ['A', 'A', 'B', 'B', 'C', 'D'][Math.floor(Math.random() * 6)], p = mkAsteroid(cls), t = U().t;
  let body, r, e = Math.random() * 0.12;
  if (zone === 'terra') { body = 'terra'; r = Math.random() < 0.5 ? 3e6 + Math.random() * 5e6 : 18e6 + Math.random() * 18e6; }
  else if (zone === 'near') { body = 'helios'; r = BODIES.terra.orbitR * (0.9 + Math.random() * 0.2); }
  else { body = 'helios'; r = 30e9 + Math.random() * 16e9; }
  const mu = BODIES[body].mu, th = Math.random() * TAU, v = Math.sqrt(mu / r) * (1 + e * 0.5);
  return newVessel({ name: astName() + ' (classe ' + cls + ')', body, x: r * Math.cos(th), y: r * Math.sin(th), vx: -v * Math.sin(th), vy: v * Math.cos(th), a: Math.random() * TAU, parts: [p], flew: true, t0: t, astZone: zone, w: 0 });
}
function ensureAsteroids() {
  const L = U().vessels.filter(isAst), cnt = z => L.filter(v => v.astZone === z).length;
  for (let i = cnt('terra'); i < 2; i++) spawnAsteroid('terra');
  for (let i = cnt('near'); i < 3; i++) spawnAsteroid('near');
  for (let i = cnt('belt'); i < 3; i++) spawnAsteroid('belt');
}
function astPart(v) { let a = null; forEachInst(v.parts, p => { if (p.ast) a = p; }); return a; }
function clawEnds(v) { const P = v.parts, o = []; if (v.kind !== 'ship' || !P.length) return o; if (PARTS[P[0].id].claw) o.push('top'); if (P.length > 1 && PARTS[P[P.length - 1].id].claw) o.push('bot'); return o; }
function grabStatus(a, b) {
  const A = b.parts[0], R = A.ast.R; let best = null;
  for (const end of clawEnds(a)) { const P = portInfo(a, end), dx = b.x - P.x, dy = b.y - P.y, d = Math.hypot(dx, dy), face = (P.fx * dx + P.fy * dy) / (d || 1);
    const gap = d - R * 1.05, rv = Math.hypot(a.vx - b.vx, a.vy - b.vy); if (!best || gap < best.gap) best = { end, gap, face, rv, ok: gap < 1.5 && face > 0.6 && rv < 1.5 }; }
  return best;
}
function tryGrab(a) {
  if (!a || !clawEnds(a).length || astPart(a) || RT.warp > PHYS_MAX || (a.noDock || 0) > U().t) return;
  for (const b of loadedSet(a)) { if (!isAst(b)) continue; const st = grabStatus(a, b); if (st && st.ok) { grab(a, b, st.end); return; } }
}
function grab(a, b, end) {
  const gA = geom(a.parts), dx = Math.cos(a.a), dy = Math.sin(a.a), top = [a.x + dx * gA.comT, a.y + dy * gA.comT], A = b.parts[0];
  const mA = gA.M, mB = geom(b.parts).M; let nt = top;
  if (end === 'top') { a.parts = [A].concat(a.parts); nt = [top[0] + dx * A.h, top[1] + dy * A.h]; } else a.parts = a.parts.concat([A]);
  const g = geom(a.parts); a.x = nt[0] - dx * g.comT; a.y = nt[1] - dy * g.comT; a.vx = (a.vx * mA + b.vx * mB) / (mA + mB); a.vy = (a.vy * mA + b.vy * mB) / (mA + mB); a.w = 0;
  A.astName = b.name; A.astZone = b.astZone; if (a.tgtV === b.id) a.tgtV = null; removeVessel(b);
  note('🪝 Astéroïde ' + A.astName + ' capturé ! (' + Math.round(mB) + ' t)', true); logEvent(a.name + ' capture ' + A.astName); Snd.clack();
  completeMission('astGrab'); checkMissions(a); save();
}
function releaseAst(v) {
  const i = v.parts.findIndex(p => p.ast); if (i < 0 || (i !== 0 && i !== v.parts.length - 1)) return null;
  const g0 = geom(v.parts), dx = Math.cos(v.a), dy = Math.sin(v.a), top = [v.x + dx * g0.comT, v.y + dy * g0.comT], A = v.parts[i];
  const rest = v.parts.filter(p => p !== A), gR = geom(rest); let pa, pr, sg;
  if (i === 0) { pa = [top[0] - dx * A.h / 2, top[1] - dy * A.h / 2]; pr = [top[0] - dx * (A.h + gR.comT), top[1] - dy * (A.h + gR.comT)]; sg = 1; }
  else { pr = [top[0] - dx * gR.comT, top[1] - dy * gR.comT]; pa = [top[0] - dx * (gR.H + A.h / 2), top[1] - dy * (gR.H + A.h / 2)]; sg = -1; }
  v.parts = rest; v.x = pr[0]; v.y = pr[1]; v.vx -= dx * 0.2 * sg; v.vy -= dy * 0.2 * sg;
  const o = newVessel({ pl: v.pl, name: A.astName || astName(), body: v.body, x: pa[0], y: pa[1], vx: v.vx + dx * 0.4 * sg, vy: v.vy + dy * 0.4 * sg, a: v.a, parts: [A], flew: true, t0: U().t, astZone: A.astZone || 'moved' });
  v.noDock = o.noDock = U().t + 5; note('🪨 Astéroïde lâché.'); return o;
}
/* Minage : voir industry.js (mineStep). */
