'use strict';
/* =====================================================================
   Simulation : état de jeu, vaisseaux, physique, ressources, CommNet,
   science, survie, EVA, missions.
   ===================================================================== */
const SAVE_KEY = 'astra_save_v2';
const WARPS = [1, 2, 3, 4, 10, 50, 100, 1000, 10000, 100000, 1000000, 10000000];
const ELEC_WARP = 8, PHYS_MAX = 4, LOAD_DIST = 2500, DSN_POWER = 2e10;
const STAR_T = [2, 8, 16, 32, 64];
const stars = xp => STAR_T.filter(t => xp >= t).length;
const ROLES = { pilote: 'Pilote', scientifique: 'Scientifique', ingenieur: 'Ingénieur·e' };
const HIRE_COST = 8000;

/* ---------------- État de jeu ---------------- */
function initialCrew() {
  return [
    { id: 1, name: 'Léa Moreau', role: 'pilote', suit: 0, xp: 0, status: 'ok', flights: 0 },
    { id: 2, name: 'Samir Haddad', role: 'scientifique', suit: 1, xp: 0, status: 'ok', flights: 0 },
    { id: 3, name: 'Yuki Tanaka', role: 'ingenieur', suit: 2, xp: 0, status: 'ok', flights: 0 },
    { id: 4, name: 'Jonas Tremblay', role: 'pilote', suit: 3, xp: 0, status: 'ok', flights: 0 }];
}
function defaultState() {
  return { v: 2, mode: 'career', funds: 60000, science: 0, tech: { start: true }, missions: {}, subjects: {}, crew: initialCrew(),
    designs: {}, lastDesign: null, u: { t: 6 * 3600, vessels: [], active: null, nextVid: 1 }, sound: true, quality: 'high', commReq: true,
    revert: null, nextCrewId: 5, log: [], fac: { hangar: 1, pad: 1, track: 1, crew: 1, rd: 1, mc: 1 }, rep: 0, contracts: { offers: [], active: [], done: 0 }, isruMade: 0, terrV: 2 };
}
function loadState() { try { const s = localStorage.getItem(SAVE_KEY); if (s) { const o = JSON.parse(s); if (o && o.v === 2) return Object.assign(defaultState(), migrateTerrain(o)); } } catch (e) { } return defaultState(); }
let G = loadState();
function save() { G.savedAt = Date.now(); const put = () => { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); save.bad = 0; return true; };
  try { return put(); } catch (e) { }
  // stockage plein : on libère les copies automatiques, de la plus ancienne à la plus récente, puis on prévient
  try { const at = i => { try { return JSON.parse(localStorage.getItem('astra_bk_' + i)).at || 0; } catch (e) { return 0; } }; for (const i of [0, 1, 2].filter(i => localStorage.getItem('astra_bk_' + i) != null).sort((a, b) => at(a) - at(b))) { localStorage.removeItem('astra_bk_' + i); try { return put(); } catch (e) { } } } catch (e) { }
  save.bad = (save.bad || 0) + 1; if (save.bad === 1 || save.bad % 60 === 0) try { note('⚠ Sauvegarde impossible : le stockage de l\'appareil est plein. Copie ta partie depuis ⚙ Réglages → Sauvegarde.', true); } catch (e) { } return false; }
const U = () => G.u;
const sandbox = () => G.mode === 'sandbox', usesFunds = () => G.mode === 'career', usesScience = () => G.mode !== 'sandbox';
const money = n => usesFunds() ? Math.round(n).toLocaleString('fr-CA') + ' $' : '—';
function partUnlocked(id) { return sandbox() || !!G.tech[PART_TECH[id]]; }
function logEvent(msg) { G.log.unshift({ t: U().t, msg }); if (G.log.length > 60) G.log.length = 60; }

/* ---------------- Pièces & géométrie ---------------- */
const EMPTY_RES = { ORE: 1, ICE: 1, MET: 1, GAS: 1, HE3: 1 };
function mkInst(id, n) { const d = PARTS[id], r = {}; for (const k in d.r) r[k] = EMPTY_RES[k] ? 0 : d.r[k] * (n || 1); return { id, n: n || 1, r, used: false }; }
function mkParts(design) { return design.map(e => { const p = mkInst(e.id, 1); p.rad = (e.rad || []).map(g => { const q = mkInst(g.id, g.n); if (g.y) q.y = g.y; if (g.a) q.a = g.a; return q; }); if (e.cfg) p.cfg = e.cfg.slice(); if (PARTS[e.id].bay) p.xm = bayContents(e.id, e.cfg).reduce((s, x) => s + PARTS[EXP_PART[x]].m, 0); return p; }); }
function designOf(parts) { return parts.map(p => { const e = { id: p.id, rad: (p.rad || []).map(g => { const o = { id: g.id, n: g.n }; if (g.y) o.y = g.y; if (g.a) o.a = g.a; return o; }) }; if (p.cfg) e.cfg = p.cfg.slice(); return e; }); }
function designCost(design) { let c = 0; for (const e of design) { c += PARTS[e.id].cost; if (PARTS[e.id].bay) for (const x of bayContents(e.id, e.cfg)) c += Math.round(PARTS[EXP_PART[x]].cost * 0.8); for (const g of e.rad || []) c += PARTS[g.id].cost * g.n; } return c; }
const RES_MASS = { LF: 1, SF: 1, EC: 0, LS: 0.02, ORE: 1, O2: 0.005, ICE: 1, MET: 1, GAS: 1, HE3: 1, XE: 1, LH: 1 };
/* Ergol d'un moteur : son ergol propre, ou l'ergol de secours si le premier manque. */
function engProp(d, pools) { const p = d.prop || 'LF'; if (p !== 'none' && !(pools[p] > 1e-9) && d.propAlt && pools[d.propAlt] > 1e-9) return d.propAlt; return p; }
const PROP_KEYS = ['LF', 'XE', 'LH'];
function instMass(p) { const d = PARTS[p.id]; let m = d.m * p.n + (p.ast ? p.ast.rock : 0) + (p.xm || 0); for (const k in p.r) m += (RES_MASS[k] || 0) * p.r[k]; return m; }
function stackMass(p) { let m = instMass(p); for (const g of p.rad || []) m += instMass(g); if (p.branches) for (const k in p.branches) for (const q of p.branches[k].parts) m += stackMass(q); return m; }
function branchMass(p) { let m = 0; if (p.branches) for (const k in p.branches) for (const q of p.branches[k].parts) m += stackMass(q); return m; }
function forEachInst(parts, fn) { for (let i = 0; i < parts.length; i++) { fn(parts[i], PARTS[parts[i].id], i, false); for (const g of parts[i].rad || []) fn(g, PARTS[g.id], i, true);
  if (parts[i].branches) for (const k in parts[i].branches) forEachInst(parts[i].branches[k].parts, (q, d, j, r) => fn(q, d, i, r)); } }
function hasBranches(v) { return v.parts.some(p => p.branches && Object.values(p.branches).some(b => b.parts.length)); }
function geom(parts) {
  let y = 0, M = 0, My = 0, wmax = 0.4, legBot = 0, aero = 1; const tops = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], d0 = PARTS[p.id], d = p.ast ? { h: p.h, w: p.w } : d0; tops.push(y);
    const m = stackMass(p); M += m; My += m * (y + d.h / 2);
    let w = d.w; for (const g of p.rad || []) { const gd = PARTS[g.id]; if (gd.shape === 'srbRad' || gd.shape === 'sideCore') w = Math.max(w, d.w + 2 * gd.w); if (gd.legs) legBot = Math.max(legBot, y + d.h + gd.h * 0.62); }
    if (w > wmax) wmax = w; if (i === 0 && d0.aero) aero = d0.aero; y += d.h;
  }
  const comT = M > 0 ? My / M : y / 2; let I = 0;
  for (let i = 0; i < parts.length; i++) { const d = parts[i].ast ? { h: parts[i].h, w: parts[i].w } : PARTS[parts[i].id], m = stackMass(parts[i]), dy = tops[i] + d.h / 2 - comT; I += m * (dy * dy + d.h * d.h / 12); if (parts[i].branches) for (const k in parts[i].branches) { const bp = parts[i].branches[k].parts; let bm = 0, bh = 0; for (const q of bp) { bm += stackMass(q); bh += PARTS[q.id].h; } const rr = d.w / 2 + bh / 2; I += bm * (rr * rr + bh * bh / 12); } }
  const bot = Math.max(y, legBot);
  return { H: y, bot, M, comT, comB: bot - comT, tops, wmax, I: Math.max(0.3, I), aero };
}
function sectionsOf(parts) { const secs = []; let cur = []; for (let i = parts.length - 1; i >= 0; i--) { cur.push(i); if (PARTS[parts[i].id].decoupler && !parts[i].flip) { secs.push(cur); cur = []; } } secs.push(cur); return secs; }
function secEngines(parts, sec) { const out = []; for (const i of sec) { const p = parts[i]; if (PARTS[p.id].thrust) out.push(p); for (const g of p.rad || []) if (PARTS[g.id].thrust) out.push(g); } return out; }
function stageStats(parts, pf) {
  const secs = sectionsOf(parts), res = [], secMass = secs.map(s => s.reduce((a, i) => a + stackMass(parts[i]), 0));
  for (let k = 0; k < secs.length; k++) {
    let m0 = 0; for (let j = k; j < secs.length; j++) m0 += secMass[j];
    let sol = 0, tV = 0, tA = 0, flow = 0; const pools = {}, used = new Set();
    for (const i of secs[k]) { const p = parts[i]; for (const q of [p, ...(p.rad || [])]) for (const r of PROP_KEYS) if (q.r[r]) pools[r] = (pools[r] || 0) + q.r[r]; }
    for (const i of secs[k]) { const p = parts[i]; for (const q of [p, ...(p.rad || [])]) { const d = PARTS[q.id];
      if (d.thrust) { const isp = d.ispV + (d.ispA - d.ispV) * pf, T = d.thrust * q.n; if (d.sail) continue; const pr = d.r.SF ? null : engProp(d, pools); if (pr && !(pools[pr] > 0)) continue;
        tV += T; tA += T * isp / d.ispV; flow += T / isp; if (d.r.SF) sol += q.r.SF; else used.add(pr); } } }
    let use = sol; for (const r of used) use += pools[r] || 0; let dv = 0;
    if (tV > 0 && use > 0) dv = (tA / flow) * G0 * Math.log(m0 / (m0 - use));
    res.push({ dv, twr: tA / (m0 * G0), thrust: tA, m0, fuel: use, eng: tV > 0 });
  }
  return res;
}
/* ---------------- Ressources (mises en commun dans tout le vaisseau) ---------------- */
function resList(v, k) { const L = []; forEachInst(v.parts, p => { if (p.r[k] !== undefined && !p.ast) L.push(p); }); return L; }
function resTotal(v, k) { let t = 0; forEachInst(v.parts, p => { if (p.r[k] && !p.ast) t += p.r[k]; }); return t; }
function resCap(v, k) { let t = 0; forEachInst(v.parts, (p, d) => { if (d.r[k]) t += d.r[k] * p.n; }); return t; }
function resDraw(v, k, amt) { const L = resList(v, k); let tot = 0; for (const p of L) tot += p.r[k]; if (tot <= 0) return 0; const f = Math.min(1, amt / tot); for (const p of L) p.r[k] -= p.r[k] * f; return tot * f; }
function resAdd(v, k, amt) { const L = resList(v, k); let free = 0; for (const p of L) free += PARTS[p.id].r[k] * p.n - p.r[k]; if (free <= 0) return; const f = Math.min(1, amt / free); for (const p of L) p.r[k] += (PARTS[p.id].r[k] * p.n - p.r[k]) * f; }

/* ---------------- Vaisseaux ---------------- */
function vById(id) { return U().vessels.find(v => v.id === id) || null; }
function activeV() { return vById(U().active); }
function newVessel(o) { const v = Object.assign({ id: U().nextVid++, kind: 'ship', name: 'Vaisseau', body: 'terra', x: 0, y: 0, vx: 0, vy: 0, t0: U().t, a: PAD_TH, w: 0, parts: [],
  ignited: false, throttle: 0, sas: 'off', sasT: PAD_TH, landed: false, water: false, flew: false, crew: [], heat: 0, chute: 'stowed', chuteDep: 0,
  flags: {}, visits: {}, data: [], node: null, launchT: U().t, cost: 0, signal: true, lsCrit: 0, dead: false, dep: false, gear: true }, o); U().vessels.push(v); return v; }
function crewOf(v) { return v.crew.map(id => G.crew.find(k => k.id === id)).filter(Boolean); }
function seats(v) { let s = 0; forEachInst(v.parts, (p, d, i, r) => { if (!r && d.crew) s += d.crew; }); return s; }
function probeLevel(v) { let l = 0; forEachInst(v.parts, (p, d) => { if (d.probe) l = Math.max(l, d.probe); }); return l; }
function isCrewCtl(v) { if (v.kind === 'eva') return true; if (v.crew.length - sleepers(v).length <= 0) return false; let c = false; forEachInst(v.parts, (p, d, i, r) => { if (!r && d.crew && !d.noCtl) c = true; }); return c; }
function controllable(v) {
  if (!v || v.dead) return false; if (isCrewCtl(v)) return true;
  if (probeLevel(v) > 0 && resTotal(v, 'EC') > 0.01 && (v.signal || !G.commReq)) return true; return false;
}
function sasLevel(v) {
  if (sandbox()) return 4; let l = -1;
  const pl = probeLevel(v); if (pl && resTotal(v, 'EC') > 0.01 && (v.signal || !G.commReq)) l = pl === 2 || partFlag(v, 'sasBoost') ? 4 : 2;
  if (isCrewCtl(v)) { const c = crewOf(v); for (const k of c) l = Math.max(l, k.role === 'pilote' ? 1 + stars(k.xp) : 1); }
  return l; // 1 : stab · 2 : pro/rétro · 3 : haut · 4 : nœud
}
function sasAllowed(v, m) { const l = sasLevel(v); if (m === 'off') return true; if (l < 1) return false; return l >= ({ stab: 1, pro: 2, retro: 2, up: 3, node: 4, tgt: 2, atgt: 2, rvr: 2, nrm: 2, anrm: 2 })[m]; }
function sasTarget(v) {
  const sp = Math.hypot(v.vx, v.vy);
  switch (v.sas) {
    case 'stab': return v.sasT;
    case 'pro': return sp > 0.5 ? Math.atan2(v.vy, v.vx) : null;
    case 'retro': return sp > 0.5 ? Math.atan2(-v.vy, -v.vx) : null;
    case 'up': return Math.atan2(v.y, v.x);
    case 'node': return v.node && v.node.rem ? (Math.hypot(v.node.rem[0], v.node.rem[1]) > 0.05 ? Math.atan2(v.node.rem[1], v.node.rem[0]) : (sp > 0.5 ? Math.atan2(v.vy, v.vx) : null)) : null;
    case 'nrm': case 'anrm': return sp > 0.5 ? Math.atan2(v.vy, v.vx) : null;
    case 'ap': return v.apA != null ? v.apA : null;
    case 'tgt': case 'atgt': case 'rvr': { const tg = v.tgtV ? vById(v.tgtV) : null; if (!tg || tg.dead || tg.body !== v.body) return null; const q = stateIn(tg, U().t, v.pl);
      if (v.sas === 'rvr') { const rx = v.vx - q[2], ry = v.vy - q[3]; return Math.hypot(rx, ry) > 0.02 ? Math.atan2(-ry, -rx) : null; }
      const a = Math.atan2(q[1] - v.y, q[0] - v.x); return v.sas === 'tgt' ? a : a + Math.PI; }
  } return null;
}
function vAbs(v, t) { const s = stateAt(v, t), b = bodyAbs(BODIES[v.body], t); if (!v.pl) return { x: s[0] + b.x, y: s[1] + b.y, z: 0, vx: s[2] + b.vx, vy: s[3] + b.vy, vz: 0 };
  const p = to3(v.pl, s[0], s[1]), w = to3(v.pl, s[2], s[3]); return { x: p[0] + b.x, y: p[1] + b.y, z: p[2], vx: w[0] + b.vx, vy: w[1] + b.vy, vz: w[2] }; }
// Sens « normal » (moment cinétique) dans le plan du vaisseau : +1 si l'orbite tourne dans le sens direct du plan
function hSign(v) { return (v.x * v.vy - v.y * v.vx) >= 0 ? 1 : -1; }
// Poussée hors du plan : fait tourner le plan orbital autour du vaisseau
function normalKick(v, dvn) { if (!dvn) return; const P0 = v.pl, n = plNormal(P0), r = to3(P0, v.x, v.y), w = to3(P0, v.vx, v.vy); const ns = planeFrom3(r, [w[0] + n[0] * dvn, w[1] + n[1] * dvn, w[2] + n[2] * dvn]); v.pl = ns.pl; v.x = ns.s[0]; v.y = ns.s[1]; v.vx = ns.s[2]; v.vy = ns.s[3];
  // le repère du plan a pivoté : on ré-exprime le cap, la cible SAS et le reste du nœud dans le nouveau plan
  const mapV = (x, y) => { const q = to3(P0, x, y), p = from3(ns.pl, q[0], q[1], q[2]); return [p[0], p[1]]; }, mapA = a => { const p = mapV(Math.cos(a), Math.sin(a)); return Math.atan2(p[1], p[0]); };
  const hs0 = (r[0] * w[1] - r[1] * w[0]), flip = Math.sign(n[2]) !== Math.sign(plNormal(ns.pl)[2]);
  v.a = mapA(v.a); if (v.sasT != null) v.sasT = mapA(v.sasT); if (v.node && v.node.rem) { v.node.rem = mapV(v.node.rem[0], v.node.rem[1]); v.node.vec = mapV(v.node.vec[0], v.node.vec[1]); }
  if (v.landed) return; void hs0; void flip; }
// état d'un autre vaisseau exprimé dans le plan orbital pl (pour viser, se rapprocher, s'amarrer)
function stateIn(o, t, pl) { const s = stateAt(o, t); return o.pl === pl || (!o.pl && !pl) ? s : rebase(s, o.pl, pl).s; }
function stateAt(v, t) { if (v.landed || v.kind === 'flag') return [v.x, v.y, 0, 0]; if (t === v.t0) return [v.x, v.y, v.vx, v.vy]; return kepler(v.x, v.y, v.vx, v.vy, t - v.t0, BODIES[v.body].mu); }
function altOf(v) { return Math.hypot(v.x, v.y) - BODIES[v.body].R; }
function aglOf(v) { const b = BODIES[v.body]; return Math.hypot(v.x, v.y) - surfaceAt(b, Math.atan2(v.y, v.x), v.pl).r; }
function situation(v) {
  const b = BODIES[v.body], alt = altOf(v);
  if (v.landed) return v.water ? 'eau' : 'sol';
  if (b.atmo && alt < b.atmo) return alt < b.atmo * 0.25 ? 'basse' : 'haute';
  return alt < (b.spaceHigh || b.R * 0.4) ? 'proche' : 'loin';
}
function legTol(v) { let l = 7; if (v.kind === 'ship' && !gearOn(v)) return l; forEachInst(v.parts, (p, d) => { if (d.legs) l = Math.max(l, d.legs === true ? 12 : d.legs); }); return l; }
function wingArea(v) { let s = 0; forEachInst(v.parts, (p, d) => { if (d.wing) s += d.wing * p.n; }); return s; }
function finPower(v) { let f = 0; forEachInst(v.parts, (p, d) => { if (d.fin) f += d.fin * p.n; }); return f; }
function nChutes(v) { let n = 0; forEachInst(v.parts, (p, d) => { if (d.chute) n += d.chute * p.n; }); return n; }

/* ---------------- Moteurs ---------------- */
function burnEngines(v, dt, pf, thr01, out) {
  out.length = 0; if (!v.ignited) return 0;
  const s0 = sectionsOf(v.parts)[0]; const pools = {}, tanks = {};
  for (const i of s0) { const p = v.parts[i]; for (const q of [p, ...(p.rad || [])]) for (const r of PROP_KEYS) if (q.r[r] !== undefined) { pools[r] = (pools[r] || 0) + q.r[r]; (tanks[r] = tanks[r] || []).push(q); } }
  let thr = 0; const need = {}, liq = {}, li = {};
  for (const i of s0) { const p = v.parts[i]; for (const q of [p, ...(p.rad || [])]) { const d = PARTS[q.id]; if (!d.thrust) continue; const isp = d.ispV + (d.ispA - d.ispV) * pf, T = d.thrust * q.n * (q.tl || 1);
    const sg = p.flip ? -1 : 1;
    if (d.r.SF) { if (q.r.SF > 0) { const md = T / (d.ispV * G0), burn = Math.min(q.r.SF, md * dt); q.r.SF -= burn; thr += sg * T * isp / d.ispV * (burn / (md * dt)); out.push(q); } continue; }
    if (thr01 <= 0) continue;
    if (d.sail) { // voile solaire : poussée selon l'éclairement, sans ergol, seulement dans le vide
      const b = BODIES[v.body]; if (v.landed || !depOn(v) || (b.atmo && altOf(v) < b.atmo)) continue; v._sailT = (v._sailT || 0) - dt; if (v._sailT <= 0) { v._sailF = sunFactor(v); const P = vAbs(v, U().t); v._sunA = Math.atan2(-P.y, -P.x); v._sailT = 2; }
      // la lumière pousse perpendiculairement à la voile, toujours en s'éloignant du soleil : force ∝ cos² de l'angle d'incidence
      const f = v._sailF || 0; if (f <= 0) continue; const cs = -Math.cos(v.a + (p.flip ? Math.PI : 0) - (v._sunA || 0)); v._sailCos = cs; const Ts = T * thr01 * Math.min(f, 25) * cs * cs; thr += sg * Math.sign(cs || 1) * Ts; if (!(v._mT > 0)) { v._mS = geom(v.parts).M; v._mT = 5; } v._mT -= dt; v.sailDv = (v.sailDv || 0) + Ts * dt / Math.max(0.05, v._mS); if (v.sailDv >= 100) completeMission('sail1'); out.push(q); continue; }
    if (d.rotor) { // rotor électrique : pousse grâce à l'air, sans ergol
      const b = BODIES[v.body], al = altOf(v); if (!b.atmo || al > b.atmo) continue; const rho = b.rho0 * Math.exp(-Math.max(0, al) / b.H), ecN = d.rotor * q.n * thr01 * dt; if (resTotal(v, 'EC') < ecN) continue; resDraw(v, 'EC', ecN);
      thr += sg * T * thr01 * Math.min(1.3, Math.sqrt(rho / 1.2)); out.push(q); continue; }
    const pr = engProp(d, pools); if (!(pools[pr] > 1e-9)) continue;
    if (d.ion) { const ecN = d.ion * q.n * thr01 * dt; if (resTotal(v, 'EC') < ecN) continue; resDraw(v, 'EC', ecN); }
    const md = T * thr01 / (d.ispV * G0); need[pr] = (need[pr] || 0) + md * dt; liq[pr] = (liq[pr] || 0) + sg * T * thr01 * isp / d.ispV; (li[pr] = li[pr] || []).push(q); } }
  for (const r in need) { const pool = pools[r], f = Math.min(1, pool / need[r]); thr += liq[r] * f; const used = need[r] * f; for (const t of tanks[r]) t.r[r] = Math.max(0, t.r[r] - used * (t.r[r] / pool)); out.push(...li[r]);
    if (r === 'XE') { v.xeUsed = (v.xeUsed || 0) + used; if (v.xeUsed >= 0.2) completeMission('sep1'); }
    if (r === 'LH' && v.body === 'terra' && !v.landed && altOf(v) > 70000) completeMission('cryoBurn'); }
  return thr;
}
function engineWouldFire(v) {
  if (!v || !v.ignited || v.kind !== 'ship') return false; const s0 = sectionsOf(v.parts)[0]; const pools = {};
  for (const i of s0) { const p = v.parts[i]; for (const q of [p, ...(p.rad || [])]) for (const r of PROP_KEYS) if (q.r[r]) pools[r] = (pools[r] || 0) + q.r[r]; }
  for (const i of s0) { const p = v.parts[i]; for (const q of [p, ...(p.rad || [])]) { const d = PARTS[q.id]; if (!d.thrust) continue; if (d.r.SF && q.r.SF > 0) return true;
    if (!d.r.SF && v.throttle > 0 && controllable(v) && (d.sail || pools[engProp(d, pools)] > 1e-9)) return true; } }
  return false;
}
/* Poussée électrique (ou voile) seule, dans le vide : on peut accélérer le temps pendant la poussée. */
function elecBurn(v) {
  if (!v || v.kind !== 'ship' || v.landed || !engineWouldFire(v)) return false; const b = BODIES[v.body], alt = altOf(v);
  if ((b.atmo && alt < b.atmo) || alt < b.hmax + 3000) return false;
  const s0 = sectionsOf(v.parts)[0]; for (const i of s0) { const p = v.parts[i]; for (const q of [p, ...(p.rad || [])]) { const d = PARTS[q.id]; if (!d.thrust) continue; if (d.r.SF ? q.r.SF > 0 : !(d.ion || d.sail)) return false; } }
  return true;
}

/* ---------------- Runtime (non sauvegardé) ---------------- */
const RT = { warp: 0, rot: 0, eva: [0, 0], rcs: [0, 0], rcsOn: false, debris: [], fx: [], ev: [], engOn: {}, pf: 0, flux: 0, gforce: 1, thrNow: 0, commPath: null, commT: 0, catchT: 0, boom: null, notes: [] };
function sunFactor(v) {
  const t = U().t, P = vAbs(v, t), d = Math.hypot(P.x, P.y);
  const sy = vSys(v); for (const id in BODIES) { const c = BODIES[id]; if (c.type === 'star' || c.sys !== sy) continue; const C = bodyAbs(c, t), zz = P.z || 0; if (zz * zz < c.R * c.R && segBlocked(P.x, P.y, 0, 0, C.x, C.y, Math.sqrt(c.R * c.R - zz * zz))) return 0; }
  return (BODIES.terra.orbitR / Math.max(d, 1e9)) ** 2 * (BODIES[sy].mu / BODIES.helios.mu);
}
function segBlocked(ax, ay, bx, by, cx, cy, R) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; if (L2 <= 0) return false;
  let t = ((cx - ax) * dx + (cy - ay) * dy) / L2; if (t <= 0 || t >= 1) return false;
  const px = ax + dx * t - cx, py = ay + dy * t - cy; return px * px + py * py < (R * 0.995) ** 2;
}
/* Électricité, vivres. */
function systemsStep(v, dt, wheelUse) {
  if (v.kind === 'eva') { evaO2(v, dt); return; }
  if (v.kind !== 'ship') return;
  let prod = 0, use = 0; const crew = crewOf(v).length;
  let solar = 0, solarD = 0, rtg = 0, hasRec = 0, hasGh = 0, reactor = 0, heat = 0, cool = 4, coolMul = 1, ecSv = 0;
  forEachInst(v.parts, (p, d) => { if (d.solar && partActive(v, d)) { if (d.solarDeep) solarD += d.solar * p.n; else solar += d.solar * p.n; } if (d.rtg) rtg += d.rtg * p.n; if (d.reactor) reactor += d.reactor * p.n; if (d.heat) heat += d.heat * p.n; if (d.cool && partActive(v, d)) cool += d.cool * p.n; if (d.coolMul) coolMul = Math.max(coolMul, d.coolMul); if (d.ecSave) ecSv += d.ecSave * p.n; if (d.ecUse) use += d.ecUse * p.n; if (d.recycler) hasRec = Math.max(hasRec, d.recycler); if (d.greenhouse) hasGh = Math.max(hasGh, d.greenhouse); });
  let fc = 0; forEachInst(v.parts, (p, d) => { if (d.fuelCell) fc += d.fuelCell * p.n; });
  if (v.landed && partFlag(v, 'drill')) heat += 12; if (v.labPts > 0) heat += 4; if (partFlag(v, 'isru') && v.landed) heat += 20;
  v._heat = heat; v._cool = cool * coolMul; v._heatEff = heat > 0 ? Math.min(1, v._cool / heat) : 1;
  prod += reactor * v._heatEff;
  if (solar || solarD) { v._sunT = (v._sunT || 0) - dt; if (v._sunT <= 0) { v._sun = sunFactor(v); v._sunT = 2; }
    let sf = v._sun; if (dt > 300) { const P = vAbs(v, U().t), dd = Math.hypot(P.x, P.y); sf = 0.65 * (BODIES.terra.orbitR / Math.max(dd, 1e9)) ** 2; } prod += solar * sf + solarD * (sf > 0 ? Math.min(1.5, Math.pow(sf, 0.45)) : 0); }
  prod += rtg; use += wheelUse * 0.05; labResearch(v, dt);
  use += surfaceProduction(v, dt, resTotal(v, 'EC') > 1); if (resTotal(v, 'EC') > 1) use += mineStep(v, dt) + industryStep(v, dt, true); else industryStep(v, dt, false);
  use *= 1 - Math.min(0.5, ecSv); runsStep(v);
  const ec = resTotal(v, 'EC');
  const recOn = hasRec && crew && ec > 0.5, ghOn = hasGh && crew && ec > 0.5;
  if (recOn) use += 0.05 * crew; if (ghOn) use += 0.1 * crew;
  if (crew) { use += o2Step(v, dt, ec > 0.5); radStep(v, dt); use += cryoStep(v, dt); }
  boilStep(v, dt);
  if (fc && resTotal(v, 'LF') > 0.001) { const low = resTotal(v, 'EC') < resCap(v, 'EC') * 0.95, f = Math.min(fc, low ? fc : Math.max(0, use - prod)); if (f > 0) { resDraw(v, 'LF', f * 2e-5 * dt); prod += f; } }
  const net = (prod - use) * dt; if (net > 0) resAdd(v, 'EC', net); else resDraw(v, 'EC', -net);
  v._ecNet = prod - use;
  if (crew) {
    let f = 1; if (recOn) f *= 1 - hasRec; if (ghOn) f *= 1 - hasGh; forEachInst(v.parts, (p, d) => { if (d.lsMul) f *= d.lsMul; });
    const eng = crewOf(v).filter(k => k.role === 'ingenieur').reduce((m, k) => Math.max(m, stars(k.xp)), -1); if (eng >= 0) f *= 1 - Math.min(0.4, 0.08 * (eng + 1));
    const ce = crewEq(v); v._lsRate = ce * f / DAY;
    const got = resDraw(v, 'LS', ce * f * dt / DAY);
    if (got < ce * f * dt / DAY * 0.99 && resTotal(v, 'LS') < 1e-6) { v.lsCrit += dt; if (v.lsCrit > 6 * 3600) killCrew(v, 'manque d\'eau et de nourriture'); }
    else v.lsCrit = 0;
  }
}
/* Foreuse + raffinerie (ISRU) et serre de surface. Retourne la consommation électrique (⚡/s). */
function surfaceProduction(v, dt, powered) {
  if (!v.landed || !powered || v.kind !== 'ship') return 0; const b = BODIES[v.body]; if (b.type === 'gas' || b.type === 'star') return 0;
  let drills = 0, isru = 0, gen = 0, use = 0; forEachInst(v.parts, (p, d) => { if (d.drill) drills += d.drill * p.n; if (d.isru) isru = Math.max(isru, d.isru); if (d.lsGen) gen += d.lsGen * p.n; });
  if (gen && resTotal(v, 'LS') < resCap(v, 'LS') - 1e-4) { resAdd(v, 'LS', gen * dt / DAY); use += 1; }
  return use;
}
function partFlag(v, k) { let f = false; forEachInst(v.parts, (p, d) => { if (d[k]) f = true; }); return f; }
/* ---------------- Pièces déployables (panneaux, antennes, voiles) et train d'atterrissage ---------------- */
const DEP_SHAPES = { solar: 1, solarL: 1, solarRoll: 1, solarConc: 1, dish: 1, dishL: 1, sail: 1, arm: 1 };
const SH_CAP = 9; // capacité d'ablation d'un bouclier de 1,25 m (unités de flux·s)
function isDep(d) { return !!DEP_SHAPES[d.shape] || !!d.depDrill || (d.shape === 'radiator' && (d.panel || 0) >= 2); }
function isLeg(d) { return d.shape === 'leg'; }
function depOn(v) { return v.dep !== false; }
function gearOn(v) { return v.gear !== false; }
// une pièce repliée ne produit rien, ne communique pas, ne pousse pas
function partActive(v, d) { return !isDep(d) || v.kind !== 'ship' || depOn(v); }
function hasDep(v) { let f = false; forEachInst(v.parts, (p, d) => { if (isDep(d)) f = true; }); return f; }
function hasLegs(v) { let f = false; forEachInst(v.parts, (p, d) => { if (isLeg(d)) f = true; }); return f; }
function setDeploy(v, on, silent) { if (!hasDep(v) || depOn(v) === on) return; v.dep = on; if (!silent && v.id === U().active) toast(on ? '📡 Antennes, panneaux et voiles déployés' : '📡 Antennes, panneaux et voiles repliés'); }
function setGear(v, on, silent) { if (!hasLegs(v) || gearOn(v) === on) return; v.gear = on; if (!silent && v.id === U().active) toast(on ? '🦿 Train sorti' : '🦿 Train rentré'); }
// Pression dynamique : les pièces fragiles déployées sont arrachées par le vent de l'atmosphère
const Q_BREAK_DEP = 2500, Q_BREAK_LEG = 18000, Q_WARN = 900;
function depAero(v, q, isActive) {
  if (v.kind !== 'ship' || v.landed) return;
  const depOut = depOn(v) && hasDep(v), legOut = gearOn(v) && hasLegs(v);
  if (isActive && depOut && q > Q_WARN && !v._qWarn) { v._qWarn = 1; note('⚠ Pièces déployées dans l\'atmosphère : replie-les (📡) avant qu\'elles soient arrachées !', true); }
  if (q < Q_WARN * 0.5) v._qWarn = 0;
  const brk = []; if (depOut && q > Q_BREAK_DEP) brk.push(isDep); if (legOut && q > Q_BREAK_LEG) brk.push(isLeg); if (!brk.length) return;
  const lost = []; for (const p of v.parts) { if (!p.rad) continue; p.rad = p.rad.filter(g => { const d = PARTS[g.id]; if (brk.some(f => f(d))) { lost.push(d.name + (g.n > 1 ? ' ×' + g.n : '')); return false; } return true; }); }
  if (!lost.length) return;
  RT.ev.push({ type: 'boom', body: v.body, x: v.x, y: v.y, big: false, small: true });
  const msg = '💥 ' + v.name + ' : ' + lost.join(', ') + ' arraché' + (lost.length > 1 ? 's' : '') + ' par l\'atmosphère (' + (q / 1000).toFixed(1) + ' kPa).';
  note(msg, true); logEvent(msg); if (isActive && typeof Snd !== 'undefined' && Snd.boom) try { Snd.boom(0.3); } catch (e) { }
}
// déploiement automatique en sortant de l'atmosphère (désactivable dans les options)
function depAuto(v) {
  if (v.kind !== 'ship' || v.dead) return; const b = BODIES[v.body], inA = v.landed || (b.atmo ? altOf(v) < b.atmo : false);
  if (v._inA === true && !inA && (typeof UIP === 'undefined' || UIP.autoDep !== false) && !depOn(v) && hasDep(v)) setDeploy(v, true);
  if (v._inA === false && inA && !v.landed && b.atmo && (typeof UIP === 'undefined' || UIP.autoDep !== false) && depOn(v) && hasDep(v)) setDeploy(v, false);
  // sécurité énergie : dans le vide, batterie sous 25 % → on redéploie les panneaux (pas en approche d'une atmosphère)
  if (!inA && !depOn(v) && (v._dpk = (v._dpk || 0) + 1) % 90 === 0 && (typeof UIP === 'undefined' || UIP.autoDep !== false) && hasDep(v) && altOf(v) > (b.atmo ? b.atmo * 2 + 30000 : 0) && resTotal(v, 'EC') < 0.25 * resCap(v, 'EC')) setDeploy(v, true);
  v._inA = inA;
}
/* Bases : les modules posés reliés par câble partagent leurs ressources. */
function poolBases() {
  const L = U().vessels.filter(v => v.kind === 'ship' && v.landed && !v.dead && partFlag(v, 'link')), seen = new Set();
  for (const v of U().vessels) v.baseSize = 0;
  for (const a of L) { if (seen.has(a)) continue; const grp = [a]; seen.add(a);
    for (let i = 0; i < grp.length; i++) for (const b of L) { if (seen.has(b) || b.body !== grp[i].body) continue; if (Math.hypot(b.x - grp[i].x, b.y - grp[i].y) < 120) { grp.push(b); seen.add(b); } }
    for (const v of grp) v.baseSize = grp.length; if (grp.length < 2) continue;
    for (const k of ['LS', 'EC', 'LF', 'O2', 'ORE', 'ICE', 'MET', 'GAS', 'XE', 'LH']) { let tot = 0, cap = 0; for (const v of grp) { tot += resTotal(v, k); cap += resCap(v, k); } if (cap <= 0) continue; const f = tot / cap;
      for (const v of grp) forEachInst(v.parts, (p, d) => { if (d.r[k]) p.r[k] = d.r[k] * p.n * f; }); } }
}
/* Ergol : remplit les réservoirs de l'étage actif à partir du reste du vaisseau. */
function transferFuel(v) {
  const s0 = sectionsOf(v.parts)[0], inS = new Set(), dst = [], src = []; for (const i of s0) inS.add(v.parts[i]);
  forEachInst(v.parts, (q, d, i) => { if (q.r.LF !== undefined) (inS.has(v.parts[i]) && !branchOf(v, q) ? dst : src).push(q); });
  let free = 0; for (const q of dst) free += PARTS[q.id].r.LF * q.n - q.r.LF; let avail = 0; for (const q of src) avail += q.r.LF;
  const amt = Math.min(free, avail); if (amt <= 1e-6) return 0;
  for (const q of src) q.r.LF -= q.r.LF * (amt / avail); for (const q of dst) q.r.LF += (PARTS[q.id].r.LF * q.n - q.r.LF) * (amt / free); return amt;
}
/* ---------------- Amarrage ---------------- */
function portEnds(v) { const P = v.parts, o = []; if (v.kind !== 'ship' || !P.length) return o; if (PARTS[P[0].id].dock) o.push('top'); if (P.length > 1 && PARTS[P[P.length - 1].id].dock) o.push('bot'); return o; }
function portInfo(v, end) { const gm = geom(v.parts), dx = Math.cos(v.a), dy = Math.sin(v.a), s = end === 'top' ? 1 : -1, off = end === 'top' ? gm.comT : gm.H - gm.comT, d = PARTS[v.parts[end === 'top' ? 0 : v.parts.length - 1].id]; return { x: v.x + dx * off * s, y: v.y + dy * off * s, fx: dx * s, fy: dy * s, sz: d.w, cbm: !!d.cbm }; }
function branchOf(v, q) { for (const p of v.parts) if (p.branches) for (const k in p.branches) { let f = false; forEachInst(p.branches[k].parts, x => { if (x === q) f = true; }); if (f) return true; } return false; }
function hubSides(v, gm) {
  const out = [], dx = Math.cos(v.a), dy = Math.sin(v.a); gm = gm || geom(v.parts);
  v.parts.forEach((p, i) => { const d = PARTS[p.id]; if (!d.hub) return; const cy = gm.tops[i] + d.h / 2, cx = v.x + dx * (gm.comT - cy), cyy = v.y + dy * (gm.comT - cy);
    for (const side of ['L', 'R']) { const br = p.branches && p.branches[side]; let len = 0;
      if (br && br.parts.length) { if (!PARTS[br.parts[br.parts.length - 1].id].dock) continue; for (const q of br.parts) len += PARTS[q.id].h; }
      const ux = side === 'R' ? dy : -dy, uy = side === 'R' ? -dx : dx, r = d.w / 2 + len; out.push({ kind: 'side', idx: i, side, cx, cy: cyy, ux, uy, x: cx + ux * r, y: cyy + uy * r, fx: ux, fy: uy, sz: br && br.parts.length ? PARTS[br.parts[br.parts.length - 1].id].w : d.w, cbm: !!(br && br.parts.length && PARTS[br.parts[br.parts.length - 1].id].cbm) }); } });
  return out;
}
function portList(v) { if (v.kind !== 'ship' || !v.parts.length) return []; const L = portEnds(v).map(e => Object.assign({ kind: 'end', end: e }, portInfo(v, e))); return L.concat(hubSides(v)); }
function dockStatus(a, b) {
  let best = null; const PA = portList(a), PB = portList(b);
  for (const A of PA) for (const B of PB) { if (A.kind === 'side' && B.kind === 'side') continue; const d = Math.hypot(A.x - B.x, A.y - B.y), face = A.fx * B.fx + A.fy * B.fy;
    if (!best || d < best.d) best = { A, B, ea: A.end, eb: B.end, d, face, rv: Math.hypot(a.vx - b.vx, a.vy - b.vy) }; }
  if (best) { const cb = best.A.cbm || best.B.cbm; best.match = Math.abs((best.A.sz || 0) - (best.B.sz || 0)) < 0.01; const arm = Math.max(armReach(a), armReach(b)); best.arm = arm; best.ok = best.match && best.d < Math.max(cb ? 3 : 1.5, arm) && (best.face < -0.94 || (arm && best.d < arm)) && best.rv < (arm ? 3 : cb ? 0.6 : 1.2); } return best;
}
function armReach(v) { if (!v || !v.parts) return 0; let r = 0; forEachInst(v.parts, (p, d) => { if (d.arm && partActive(v, d)) r = Math.max(r, d.arm); }); return r;
}
/* Amarrage sur le flanc d'un nœud : l'autre vaisseau devient une branche. */
function attachBranch(X, port, Y, yEnd) {
  const hub = X.parts[port.idx]; hub.branches = hub.branches || {};
  const seg = yEnd === 'top' ? Y.parts : flipSeg(Y.parts), segDocks = (Y.docks || []).map(j => yEnd === 'top' ? j : Y.parts.length - j);
  const br = hub.branches[port.side] || (hub.branches[port.side] = { parts: [], docks: [] }), off = br.parts.length;
  if (off) br.docks.push(off); br.parts = br.parts.concat(seg); br.docks = br.docks.concat(segDocks.map(j => j + off));
  const mX = geom(X.parts).M, mY = geom(Y.parts).M; X.vx = (X.vx * mX + Y.vx * mY) / (mX + mY); X.vy = (X.vy * mX + Y.vy * mY) / (mX + mY); X.w = 0;
  X.crew = X.crew.concat(Y.crew); for (const d of Y.data) if (!X.data.some(x => x.sub === d.sub)) X.data.push(d);
  for (const k in Y.visits) X.visits[k] = Object.assign(X.visits[k] || {}, Y.visits[k]); Object.assign(X.flags, Y.flags);
  aliasV(Y.id, X.id); if (X.tgtV === Y.id) X.tgtV = null; const wasActive = U().active === Y.id; removeVessel(Y); if (wasActive) U().active = X.id;
  note('🔗 ' + Y.name + ' amarré sur le flanc ' + (port.side === 'L' ? 'gauche' : 'droit') + ' du nœud !', true); logEvent(Y.name + ' s\'amarre en branche à ' + X.name); Snd.clack();
  completeMission('dock'); if (hub.branches.L && hub.branches.L.parts.length && hub.branches.R && hub.branches.R.parts.length) completeMission('cross'); checkMissions(X); save();
}
/* Détache une branche entière d'un nœud. */
function undockBranch(v, idx, side) {
  const hub = v.parts[idx], br = hub && hub.branches && hub.branches[side]; if (!br || !br.parts.length) return null;
  const port = hubSides(v).find(p => p.idx === idx && p.side === side) || (() => { const gm = geom(v.parts), dx = Math.cos(v.a), dy = Math.sin(v.a), cy = gm.tops[idx] + PARTS[hub.id].h / 2; return { cx: v.x + dx * (gm.comT - cy), cy: v.y + dy * (gm.comT - cy), ux: side === 'R' ? dy : -dy, uy: side === 'R' ? -dx : dx }; })();
  delete hub.branches[side];
  let parts = br.parts, docks = br.docks || [], a = angN(Math.atan2(-port.uy, -port.ux)), flipped = false;
  if (parts.every(p => p.flip)) { docks = docks.map(j => parts.length - j); parts = flipSeg(parts); a = angN(a + Math.PI); flipped = true; }
  const g2 = geom(parts), dist = PARTS[hub.id].w / 2 + (flipped ? g2.H - g2.comT : g2.comT) + 0.2;
  const seatsB = parts.reduce((s, p) => s + (PARTS[p.id].crew || 0), 0), sMain = seats(v);
  const keep = v.crew.slice(0, Math.max(sMain, v.crew.length - seatsB)), go = v.crew.slice(keep.length); v.crew = keep;
  const o = newVessel({ pl: v.pl, name: v.name + ' (branche)', body: v.body, x: port.cx + port.ux * dist, y: port.cy + port.uy * dist, vx: v.vx + port.ux * 0.3, vy: v.vy + port.uy * 0.3, a, sasT: a, parts, docks, crew: go, flew: true, ignited: false, t0: U().t });
  v.vx -= port.ux * 0.05; v.vy -= port.uy * 0.05; v.noDock = o.noDock = U().t + 5;
  note('🔓 Branche détachée : « ' + o.name + ' » s\'éloigne.'); return o;
}
function flipSeg(parts) { return parts.slice().reverse().map(p => { p.flip = !p.flip; return p; }); }
function dockMerge(a, b, st) {
  const gA = geom(a.parts), dx = Math.cos(a.a), dy = Math.sin(a.a), topA = [a.x + dx * gA.comT, a.y + dy * gA.comT];
  const bFlip = (st.ea === st.eb), bParts = bFlip ? flipSeg(b.parts) : b.parts;
  const bDocks = (b.docks || []).map(j => bFlip ? b.parts.length - j : j);
  let parts, docks, top;
  if (st.ea === 'top') { const gB = geom(bParts); parts = bParts.concat(a.parts); docks = bDocks.concat([bParts.length], (a.docks || []).map(j => j + bParts.length)); top = [topA[0] + dx * gB.H, topA[1] + dy * gB.H]; }
  else { parts = a.parts.concat(bParts); docks = (a.docks || []).concat([a.parts.length], bDocks.map(j => j + a.parts.length)); top = topA; }
  const mA = gA.M, mB = geom(b.parts).M; a.parts = parts; a.docks = docks; const g = geom(parts);
  a.x = top[0] - dx * g.comT; a.y = top[1] - dy * g.comT; a.vx = (a.vx * mA + b.vx * mB) / (mA + mB); a.vy = (a.vy * mA + b.vy * mB) / (mA + mB); a.w = 0;
  a.crew = a.crew.concat(b.crew); for (const d of b.data) if (!a.data.some(x => x.sub === d.sub)) a.data.push(d);
  for (const k in b.visits) a.visits[k] = Object.assign(a.visits[k] || {}, b.visits[k]); Object.assign(a.flags, b.flags);
  if (isStation(b) && (!isStation(a) || geom(b.parts).M > mA)) a.name = b.name; aliasV(b.id, a.id); if (a.tgtV === b.id) a.tgtV = null; removeVessel(b); a.ignited = a.ignited || b.ignited;
  note('🔗 Amarrage réussi avec ' + b.name + ' !', true); logEvent(a.name + ' s\'amarre à ' + b.name); Snd.clack();
  completeMission('dock'); checkMissions(a); save();
}
function tryDock(a) {
  if (!a || a.kind !== 'ship' || !portList(a).length || RT.warp > PHYS_MAX) return;
  const tn = U().t; if ((a.noDock || 0) > tn) return;
  for (const b of loadedSet(a)) { if (b === a || b.kind !== 'ship' || b.dead || b.landed || a.landed || (b.noDock || 0) > tn) continue; const st = dockStatus(a, b); if (!st || !st.ok) continue;
    if (st.A.kind === 'end' && st.B.kind === 'end') dockMerge(a, b, st); else if (st.A.kind === 'side') attachBranch(a, st.A, b, st.B.end); else attachBranch(b, st.B, a, st.A.end); return; }
}
function undock(v) {
  if (!v || !v.docks || !v.docks.length) return null; const j = v.docks[v.docks.length - 1];
  const g0 = geom(v.parts), dx = Math.cos(v.a), dy = Math.sin(v.a), top = [v.x + dx * g0.comT, v.y + dy * g0.comT];
  const up = v.parts.slice(0, j), lo = v.parts.slice(j), gU = geom(up), gL = geom(lo);
  const ctl = ps => ps.some(p => PARTS[p.id].probe || (PARTS[p.id].crew && !PARTS[p.id].noCtl));
  const keepLower = ctl(lo) || !ctl(up), mine = keepLower ? lo : up, other = keepLower ? up : lo;
  const seatOf = ps => ps.reduce((s, p) => s + (PARTS[p.id].crew || 0), 0), sMine = seatOf(mine), sOther = seatOf(other);
  const crewMine = v.crew.slice(0, Math.max(sMine, v.crew.length - sOther)), crewOther = v.crew.slice(crewMine.length);
  const docksU = v.docks.filter(x => x < j), docksL = v.docks.filter(x => x > j).map(x => x - j);
  const posU = [top[0] - dx * gU.comT, top[1] - dy * gU.comT], posL = [top[0] - dx * (gU.H + gL.comT), top[1] - dy * (gU.H + gL.comT)];
  const sep = 0.25, pm = keepLower ? posL : posU, po = keepLower ? posU : posL, sg = keepLower ? -1 : 1;
  v.parts = mine; v.docks = keepLower ? docksL : docksU; v.crew = crewMine; v.x = pm[0]; v.y = pm[1]; v.vx -= dx * sep * sg; v.vy -= dy * sep * sg;
  let oParts = other, oA = v.a, oDocks = keepLower ? docksU : docksL;
  if (oParts.every(p => p.flip)) { oDocks = oDocks.map(x => oParts.length - x); oParts = flipSeg(oParts); oA = angN(v.a + Math.PI); }
  const o = newVessel({ pl: v.pl, name: v.name + ' (module)', body: v.body, x: po[0], y: po[1], vx: v.vx + dx * sep * 2 * sg, vy: v.vy + dy * sep * 2 * sg, a: oA, sasT: oA, parts: oParts, docks: oDocks, crew: crewOther, flew: true, ignited: false, t0: U().t });
  v.noDock = o.noDock = U().t + 5; note('🔓 Désamarrage : « ' + o.name + ' » s\'éloigne.'); return o;
}
function rcsPower(v) { let k = 0; forEachInst(v.parts, (p, d) => { if (d.rcs) k += d.rcs * p.n; }); return k; }
function killCrew(v, why) {
  const c = crewOf(v); if (!c.length) return;
  for (const k of c) k.status = 'dead'; v.crew = []; addRep(-10 * c.length);
  note('☠ ' + c.map(k => k.name).join(', ') + ' : ' + why + '.', true); logEvent(c.map(k => k.name).join(', ') + ' perdu·e·s (' + why + ')');
}
function note(msg, big) { RT.notes.push({ msg, big }); }

/* ---------------- Physique d'un vaisseau chargé ---------------- */
function physStep(v, dt, isActive) {
  if (v.kind === 'flag' || v.dead) return;
  if (v.kind === 'eva') return evaStep(v, dt, isActive);
  depAuto(v);
  const b = BODIES[v.body], gm = geom(v.parts), r = Math.hypot(v.x, v.y), ux = v.x / r, uy = v.y / r, alt = r - b.R, m = gm.M;
  let rho = 0; if (b.atmo && alt < b.atmo) rho = b.rho0 * Math.exp(-alt / b.H); const pf = b.atmo ? Math.min(1, rho / Math.max(b.rho0, 1)) : 0;
  const ctl = isActive && controllable(v), on = RT.engOn[v.id] || (RT.engOn[v.id] = []);
  const thr = burnEngines(v, dt, pf, ctl ? v.throttle : 0, on);
  if (isActive) { RT.thrNow = thr; RT.pf = pf; }
  jettisonEmptyBoosters(v, gm);
  const dx = Math.cos(v.a), dy = Math.sin(v.a), g = b.mu / (r * r), na = v.landed ? 0 : (v.na || 0), cn = Math.cos(na), sn = Math.sin(na);
  let ax = -g * ux + thr / m * dx * cn, ay = -g * uy + thr / m * dy * cn;
  if (isActive && ctl && RT.rcsOn && (RT.rcs[0] || RT.rcs[1])) { const k = rcsPower(v); if (k > 0 && resTotal(v, 'LF') > 1e-4) { const a2 = Math.min(1.2, k / m), sx = -dy, sy = dx; ax += (dx * RT.rcs[1] + sx * RT.rcs[0]) * a2; ay += (dy * RT.rcs[1] + sy * RT.rcs[0]) * a2; resDraw(v, 'LF', k * 0.0004 * dt); RT.rcsFire = 1; } }
  const sp = Math.hypot(v.vx, v.vy);
  if (isActive && v.node && v.node.rem && thr > 0) { const n = v.node, k0 = thr / m * dt, k = k0 * cn; if (n.remN) n.remN -= k0 * sn * hSign(v);
    // le Δv restant suit le repère prograde/radial pendant la poussée : une longue poussée ne dévie plus vers le haut ou le bas
    if (n.pro != null && !v.landed) { const pr = proRad([v.x, v.y, v.vx, v.vy]);
      if (!n.loc) { const f = Math.hypot(n.rem[0], n.rem[1]) / Math.max(1e-9, Math.hypot(n.vec[0], n.vec[1])); n.loc = [n.pro * f, (n.rad || 0) * f]; }
      n.loc[0] -= k * (dx * pr.px + dy * pr.py); n.loc[1] -= k * (dx * pr.rx + dy * pr.ry);
      n.rem = [n.loc[0] * pr.px + n.loc[1] * pr.rx, n.loc[0] * pr.py + n.loc[1] * pr.ry]; n.vec = [n.pro * pr.px + (n.rad || 0) * pr.rx, n.pro * pr.py + (n.rad || 0) * pr.ry]; }
    else { n.rem[0] -= k * dx; n.rem[1] -= k * dy; }
    checkNodeDone(v); }
  // parachutes
  const nc = nChutes(v);
  if (nc && v.chute !== 'stowed') {
    const agl = r - surfaceAt(b, Math.atan2(v.y, v.x), v.pl).r;
    if (v.chute === 'armed' && !v.landed && b.atmo && rho > 0.003 && sp < 500 && sp > 2) v.chute = 'semi';
    if (v.chute === 'semi' && agl < 1000) v.chute = 'full';
    const tg = v.landed ? 0 : v.chute === 'full' ? 1 : v.chute === 'semi' ? 0.12 : 0; v.chuteDep += (tg - v.chuteDep) * Math.min(1, dt * 0.8);
  } else v.chuteDep = 0;
  let flux = 0, fluxV = 0;
  if (rho > 0) depAero(v, 0.5 * rho * sp * sp, isActive);
  if (rho > 0 && sp > 0.01) {
    const cda = 0.3 * gm.wmax * gm.wmax * gm.aero + nc * v.chuteDep * 650, W46 = !v.landed && typeof WIND46 === 'function' ? WIND46(v, alt) : null, rvx = W46 ? v.vx - W46[0] : v.vx, rvy = W46 ? v.vy - W46[1] : v.vy, rsp = Math.max(0.01, Math.hypot(rvx, rvy)), ad = 0.5 * rho * rsp * rsp * cda / 1000 / m;
    ax -= ad * rvx / rsp; ay -= ad * rvy / rsp;
    const S = wingArea(v); if (S > 0 && sp > 2) { const aoa = angDiff(v.a, Math.atan2(v.vy, v.vx)), cl = 1.1 * Math.sin(2 * clamp(aoa, -0.7, 0.7)), L = 0.5 * rho * sp * sp * S * cl / 1000 / m, di = Math.abs(L) * 0.25;
      ax += -v.vy / sp * L - v.vx / sp * di; ay += v.vx / sp * L - v.vy / sp * di; if (isActive) RT.lift = L; }
    const S49 = window.SHIP49 ? SHIP49.force(v, gm, rho, sp, m) : null; if (S49) { ax += S49[0]; ay += S49[1]; }
    flux = rho * sp * sp * sp * 1.6e-10; fluxV = flux; if (S49) flux *= S49[2]; else if (partFlag(v, 'tiles')) flux *= 0.55; const last = v.parts[v.parts.length - 1];
    if (last && PARTS[last.id].shield && (dx * v.vx + dy * v.vy) / sp < -0.6) { // bouclier ablatif : il s'use à chaque rentrée
      const w = last.wear || 0, raw = flux; flux *= w >= 1 ? 0.7 : 0.12; last.wear = Math.min(1, w + raw * dt / (SH_CAP * (PARTS[last.id].w || 1.3) / 1.3 * (PARTS[last.id].abl || 1)));
      if (isActive && w < 0.5 && last.wear >= 0.5) note('🛡 Bouclier thermique usé à 50 %.'); if (isActive && w < 0.9 && last.wear >= 0.9) note('🔥 Bouclier presque épuisé (90 %) : la protection va chuter !', true); }
  }
  v.heat = Math.max(0, v.heat + (flux - 0.05 * v.heat) * dt); if (isActive) { RT.flux = flux; RT.fluxV = fluxV; }
  if (v.heat > 1) { destroyVessel(v, '🔥 ' + v.name + ' s\'est désintégré dans la rentrée atmosphérique. Garde le bouclier face au vent (SAS RÉTRO).'); return; }
  if (b.type === 'gas' && alt < -b.R * 0.002 * (partFlag(v, 'deepHull') ? 4 : 1)) { destroyVessel(v, '💥 ' + v.name + ' a été écrasé par la pression de ' + b.name + '.'); return; }
  if (isActive) RT.gforce = v.landed ? 1 : Math.hypot(ax + g * ux, ay + g * uy) / G0;
  let wheel = 0;
  if (v.landed) { const ar = ax * ux + ay * uy; if (ar > 0.05 && thr > 0) { v.landed = false; v.flew = true; } else { v.vx = v.vy = 0; v.w = 0; let wu = 0; if (isActive && ctl && RT.rot) wu = roverDrive(v, dt, gm, b); systemsStep(v, dt, wu); return; } }
  v.vx += ax * dt; v.vy += ay * dt; v.x += v.vx * dt; v.y += v.vy * dt;
  if (thr && sn) normalKick(v, thr / m * sn * dt);
  wheel = rotateStep(v, dt, thr, gm, rho, sp, isActive && ctl);
  pitchStep(v, dt, isActive && ctl);
  systemsStep(v, dt, wheel);
  groundCheck(v, gm);
  if (!v.dead) soiCheck(v, U().t);
}
/* Rover : roule le long du relief (⟲ ⟳). */
function roverSpeed(v) { let n = 0, s = 0, ec = 0; forEachInst(v.parts, (p, d) => { if (d.wheel) { n += p.n; s = Math.max(s, d.wheel); ec += (d.wheelEC || 0.1) * p.n; } }); return n >= 2 ? { s, ec } : null; }
function roverDrive(v, dt, gm, b) {
  const R = roverSpeed(v); if (!R) return 0; if (resTotal(v, 'EC') < 0.05) { RT.roverMsg = 'batterie vide'; return 0; }
  const r0 = Math.hypot(v.x, v.y), th = Math.atan2(v.y, v.x), th2 = th - RT.rot * R.s * dt / r0, sf = surfaceAt(b, th2, v.pl);
  if (sf.water) { RT.roverMsg = 'eau'; return 0; }
  const rr = sf.r + gm.comB; v.x = Math.cos(th2) * rr; v.y = Math.sin(th2) * rr; v.a = th2; v.water = false;
  resDraw(v, 'EC', R.ec * dt); v.odo = (v.odo || 0) + R.s * dt; RT.roverMsg = null; return 0;
}
// Inclinaison du nez hors du plan orbital (pour pousser en NORMAL / ANTI-NORMAL ou vers un nœud qui change l'inclinaison)
function naTarget(v) { if (v.landed || !v.sas) return 0; const hs = hSign(v);
  if (v.sas === 'nrm') return hs * Math.PI / 2; if (v.sas === 'anrm') return -hs * Math.PI / 2;
  if ((v.sas === 'node' || (v.sas === 'ap' && v.ap)) && v.node && v.node.rem) { const rn = v.node.remN || 0, ri = Math.hypot(v.node.rem[0], v.node.rem[1]); return Math.atan2(hs * rn, ri); }
  return 0; }
function pitchStep(v, dt, ctl) { const tg = ctl || v.landed ? naTarget(v) : (v.na || 0), cur = v.na || 0; if (Math.abs(tg - cur) < 1e-4) { v.na = tg || 0; return; } v.na = cur + clamp(tg - cur, -0.9 * dt, 0.9 * dt); }
function rotateStep(v, dt, thr, gm, rho, sp, ctl) {
  let torque = 0; const ec = resTotal(v, 'EC') > 0.01;
  if (ctl) { forEachInst(v.parts, (p, d) => { if (d.torque && ec) torque += d.torque; }); if (thr > 0) torque += thr * 0.035 * gm.comB; }
  const amax = Math.min(3, torque / gm.I); let used = 0;
  if (v.chuteDep > 0.05 && sp > 2) { const tg = Math.atan2(-v.vy, -v.vx), er = angDiff(tg, v.a); v.w += (er * 1.5 - v.w) * Math.min(1, dt * 2.5 * v.chuteDep); }
  if (ctl && RT.rot !== 0 && amax > 0) { v.w += RT.rot * amax * dt; used = 1; if (v.sas === 'stab') v.sasT = v.a; }
  else if (ctl && v.sas !== 'off' && amax > 0) { const tg = sasTarget(v); if (tg !== null) { const er = angDiff(tg, v.a); const wd = Math.sign(er) * Math.min(Math.sqrt(1.2 * amax * Math.abs(er)), 3 * Math.abs(er), 1.2); const dw = clamp(wd - v.w, -amax * dt, amax * dt); v.w += dw; used = Math.min(1, Math.abs(dw) / (amax * dt + 1e-9)); } }
  if (rho > 0) v.w *= 1 - Math.min(1, rho * 0.6 * dt);
  const fp = finPower(v);
  if (fp && rho > 0 && sp > 5 && !v.landed) { const q = 0.5 * rho * sp * sp, er = angDiff(Math.atan2(v.vy, v.vx), v.a), k = Math.min(4, fp * q * 0.002 / gm.I); v.w += k * Math.sin(er) * dt; v.w *= 1 - Math.min(0.5, fp * q * 0.00002 * dt / gm.I * 50); }
  v.w = clamp(v.w, -2, 2); v.a = angN(v.a + v.w * dt); return used;
}
function groundCheck(v, gm) {
  const b = BODIES[v.body]; if (b.type === 'gas' || b.type === 'star') { if (b.type === 'star' && Math.hypot(v.x, v.y) < b.R * 1.2) destroyVessel(v, '☀ ' + v.name + ' a été vaporisé par Hélios.'); return; }
  const dx = Math.cos(v.a), dy = Math.sin(v.a);
  const pts = [[v.x - dx * gm.comB, v.y - dy * gm.comB], [v.x + dx * gm.comT, v.y + dy * gm.comT], [v.x, v.y]];
  let pen = 0, water = false;
  for (const [px, py] of pts) { const s = surfaceAt(b, Math.atan2(py, px), v.pl), d = s.r - Math.hypot(px, py); if (d > pen) { pen = d; water = s.water; } }
  if (pen <= 0) return;
  if (!v.landed) {
    const sp = Math.hypot(v.vx, v.vy), tol = legTol(v) * (water ? 1.7 : 1);
    if (sp > tol) { destroyVessel(v, '💥 ' + v.name + ' : impact à ' + sp.toFixed(1) + ' m/s' + (water ? ' dans l\'océan' : '') + ' (limite ' + tol.toFixed(0) + ' m/s).'); return; }
    v.landed = true; v.water = water; v.vx = v.vy = 0; v.w = 0; onLanded(v);
  }
  const r = Math.hypot(v.x, v.y); v.x += v.x / r * pen; v.y += v.y / r * pen;
}
function soiCheck(v, t) {
  const b = BODIES[v.body];
  const st = (ns, id) => { v.x = ns.s[0]; v.y = ns.s[1]; v.vx = ns.s[2]; v.vy = ns.s[3]; v.pl = ns.pl; v.body = id; onSOI(v); return true; };
  if (b.parent && v.x * v.x + v.y * v.y > b.soi * b.soi) { const br = bodyRel(b, t); return st(shiftState([v.x, v.y, v.vx, v.vy], v.pl, br.x, br.y, br.vx, br.vy), b.parent); }
  for (const c of b.children) { const cr = bodyRel(c, t), ci = childIn(v.pl, cr), dx = v.x - ci[0], dy = v.y - ci[1]; if (dx * dx + dy * dy + ci[2] * ci[2] < c.soi * c.soi) return st(shiftState([v.x, v.y, v.vx, v.vy], v.pl, -cr.x, -cr.y, -cr.vx, -cr.vy), c.id); }
  return false;
}
function onSOI(v) {
  visit(v, v.body, 'soi');
  if (v.id === U().active) { RT.debris.length = 0; RT.fx.length = 0; note('🌐 Sphère d\'influence : <b>' + BODIES[v.body].name + '</b>', true); }
  checkMissions(v);
}
function visit(v, body, kind) { const o = v.visits[body] || (v.visits[body] = {}); o[kind] = true; }
function onLanded(v) {
  if (!v.flew) return; v.landT = U().t;
  if (v.id === U().active) note(v.water ? '🌊 Amerrissage réussi !' : '🛬 Posé sur ' + BODIES[v.body].name + ' !', true);
  visit(v, v.body, 'land'); checkMissions(v); save();
}
function jettisonEmptyBoosters(v, gm) {
  for (let i = 0; i < v.parts.length; i++) { const p = v.parts[i]; if (!p.rad) continue;
    for (let j = p.rad.length - 1; j >= 0; j--) { const g = p.rad[j], d = PARTS[g.id];
      if (d.shape === 'srbRad' && v.ignited && g.r.SF <= 1e-6 && sectionsOf(v.parts)[0].includes(i)) {
        p.rad.splice(j, 1);
        if (v.id === U().active && RT.warp <= PHYS_MAX) {
          const dx = Math.cos(v.a), dy = Math.sin(v.a), side = -dy, sidey = dx, off = PARTS[p.id].w / 2 + d.w / 2, cy = (gm.tops[i] + PARTS[p.id].h / 2 - gm.comT);
          for (let k = 0; k < g.n; k++) { const sgn = k % 2 ? -1 : 1; RT.debris.push({ parts: [mkInst(g.id, 1)], radialBody: true, x: v.x - dx * cy + side * off * sgn, y: v.y - dy * cy + sidey * off * sgn, vx: v.vx + side * 3 * sgn, vy: v.vy + sidey * 3 * sgn, a: v.a, w: 0.4 * sgn, life: 60, body: v.body }); }
          note('Boosters latéraux largués.');
        }
      } } }
}

/* ---------------- EVA ---------------- */
function evaStep(v, dt, isActive) {
  const b = BODIES[v.body], r = Math.hypot(v.x, v.y), ux = v.x / r, uy = v.y / r, g = b.mu / (r * r), tx = uy, ty = -ux;
  let ax = -g * ux, ay = -g * uy; const alt = r - b.R;
  const inp = isActive ? RT.eva : [0, 0];
  if (v.landed) {
    v.a = Math.atan2(uy, ux);
    if (inp[1] > 0 && v.eva.fuel > 0) { v.landed = false; v.vx += ux * 3.5; v.vy += uy * 3.5; }
    else if (inp[0] !== 0) { const sp = 1.6 * inp[0], s = surfaceAt(b, Math.atan2(v.y, v.x), v.pl); const th = Math.atan2(v.y, v.x) + sp * dt / r; const s2 = surfaceAt(b, th, v.pl); v.x = (s2.r + 0.9) * Math.cos(th); v.y = (s2.r + 0.9) * Math.sin(th); v.walk = (v.walk || 0) + dt * 6 * inp[0]; }
    v.vx = v.vy = 0; evaO2(v, dt); return;
  }
  evaO2(v, dt); if (v.dead) return;
  if ((inp[0] || inp[1]) && v.eva.fuel > 0) { const k = 1.5; ax += (tx * -inp[0] + ux * inp[1]) * k; ay += (ty * -inp[0] + uy * inp[1]) * k; v.eva.fuel = Math.max(0, v.eva.fuel - dt); v.jet = 1; } else v.jet = 0;
  const sp = Math.hypot(v.vx, v.vy);
  const ch = v.eva.chute === 'open'; v.eva.dep = clamp((v.eva.dep || 0) + (ch ? dt * 0.6 : -dt * 2), 0, 1);
  if (b.atmo && alt < b.atmo && sp > 0.01) { const rho = b.rho0 * Math.exp(-alt / b.H), cda = 0.8 + v.eva.dep * 55, ad = 0.5 * rho * sp * sp * cda / 1000 / 0.1; ax -= ad * v.vx / sp; ay -= ad * v.vy / sp; }
  v.vx += ax * dt; v.vy += ay * dt; v.x += v.vx * dt; v.y += v.vy * dt;
  // orientation : debout dans un champ de gravité, libre dans le vide
  v.a = angN(v.a + angDiff(Math.atan2(uy, ux), v.a) * Math.min(1, dt * (alt < 50000 ? 3 : 0.3)));
  const s = surfaceAt(b, Math.atan2(v.y, v.x), v.pl), pen = s.r + 0.9 - Math.hypot(v.x, v.y);
  if (pen > 0 && b.type !== 'gas') {
    const spd = Math.hypot(v.vx, v.vy);
    if (spd > 18) { destroyVessel(v, '💥 ' + v.name + ' a chuté trop vite (' + spd.toFixed(0) + ' m/s).'); return; }
    v.landed = true; v.water = s.water; v.vx = v.vy = 0; if (v.eva.chute === 'open') { v.eva.chute = 'stowed'; note('🪂 Parachute replié.'); } const rr = Math.hypot(v.x, v.y); v.x += v.x / rr * pen; v.y += v.y / rr * pen;
    visit(v, v.body, 'land'); checkMissions(v);
  }
  soiCheck(v, U().t);
}
function startEVA(v, crewId) {
  if (!v || v.kind !== 'ship' || !v.crew.includes(crewId)) return null;
  const k = G.crew.find(c => c.id === crewId), b = BODIES[v.body], gm = geom(v.parts);
  const dx = Math.cos(v.a), dy = Math.sin(v.a), off = gm.wmax / 2 + 1.2;
  let x = v.x + (-dy) * off, y = v.y + dx * off;
  if (v.landed) { const th = Math.atan2(v.y, v.x) - off / Math.hypot(v.x, v.y), s = surfaceAt(b, th, v.pl); x = (s.r + 0.9) * Math.cos(th); y = (s.r + 0.9) * Math.sin(th); }
  let suit = 6 * 3600; forEachInst(v.parts, (p, d) => { if (d.evaO2) suit = Math.max(suit, 6 * 3600 * d.evaO2); });
  if (v.o2 && !breathesAir(v)) { const got = resDraw(v, 'O2', suit / DAY); if (got * DAY < 600) { resAdd(v, 'O2', got); note('🫧 Pas assez d\'oxygène à bord pour remplir une combinaison.', true); return null; } suit = got * DAY; }
  v.crew = v.crew.filter(id => id !== crewId);
  const e = newVessel({ pl: v.pl, kind: 'eva', name: k.name, body: v.body, x, y, vx: v.vx, vy: v.vy, a: Math.atan2(y, x), landed: v.landed, water: v.water, flew: true, crew: [crewId], eva: { fuel: 60, home: v.id, chute: 'stowed', dep: 0, o2: suit, o2Max: suit }, visits: JSON.parse(JSON.stringify(v.visits)), flags: { ...v.flags } });
  U().active = e.id; if (!v.landed && v.body === 'terra' && altOf(v) > BODIES.terra.atmo) completeMission('evaOrbit');
  if (!v.landed && BODIES[v.body].atmo === 0) completeMission('evaOrbit');
  return e;
}
function boardTarget(e) {
  if (!e || e.kind !== 'eva') return null; const t = U().t;
  for (const v of U().vessels) { if (v === e || v.kind !== 'ship' || v.body !== e.body || v.dead) continue; const s = stateAt(v, t), gm = geom(v.parts);
    if (Math.hypot(s[0] - e.x, s[1] - e.y) < gm.H / 2 + gm.wmax + 4 && v.crew.length < seats(v)) return v; }
  return null;
}
function board(e) {
  const v = boardTarget(e); if (!v) return false; v.crew.push(e.crew[0]); if (v.o2 && e.eva && e.eva.o2 > 0) resAdd(v, 'O2', e.eva.o2 / DAY);
  for (const d of e.data) if (!v.data.some(x => x.sub === d.sub)) v.data.push(d);
  for (const k in e.visits) { v.visits[k] = Object.assign(v.visits[k] || {}, e.visits[k]); }
  Object.assign(v.flags, e.flags);
  removeVessel(e); U().active = v.id; return true;
}
function plantFlag(e) {
  if (!e || e.kind !== 'eva' || !e.landed) return; const k = G.crew.find(c => c.id === e.crew[0]);
  const th = Math.atan2(e.y, e.x) + 1.5 / Math.hypot(e.x, e.y), s = surfaceAt(BODIES[e.body], th, e.pl);
  newVessel({ pl: e.pl, kind: 'flag', name: 'Drapeau · ' + BODIES[e.body].name, body: e.body, x: s.r * Math.cos(th), y: s.r * Math.sin(th), a: th, landed: true, flew: true, crew: [], flagBy: k ? k.name : '' });
  note('🚩 Drapeau planté sur ' + BODIES[e.body].name + ' !', true); logEvent((k ? k.name : 'Un·e astronaute') + ' plante un drapeau sur ' + BODIES[e.body].name);
  if (e.body === 'selene') completeMission('mFlag');
}
function removeVessel(v) { const L = U().vessels, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); delete RT.engOn[v.id]; }
function destroyVessel(v, msg) {
  if (v.dead) return; v.dead = true; const act = v.id === U().active;
  const ab = vAbs(v, U().t); RT.ev.push({ type: 'boom', body: v.body, x: v.x, y: v.y, big: act });
  const c = crewOf(v);
  if (!act) { for (const k of c) k.status = 'dead'; addRep(-10 * c.length); removeVessel(v); if (c.length) note('☠ ' + c.map(k => k.name).join(', ') + ' perdu·e·s.', true); else note(msg); logEvent(msg); }
  else { RT.lost = { msg, crew: c.map(k => k.name) }; logEvent(msg); }
}

/* ---------------- Étages ---------------- */
function stagePlan(v) {
  const plan = [], secs = sectionsOf(v.parts);
  if (!v.ignited && secEngines(v.parts, secs[0]).length) plan.push({ t: 'ign', label: '🔥 Allumage' });
  for (let k = 1; k < secs.length; k++) plan.push({ t: 'dec', label: secEngines(v.parts, secs[k]).length ? '✂ Séparation + 🔥' : '✂ Séparation' });
  if (v.chute === 'stowed' && nChutes(v)) plan.push({ t: 'chute', label: '☂ Parachutes' });
  return plan;
}
function doStage(v) {
  if (!v || v.dead || v.kind !== 'ship') return;
  if (!controllable(v)) { note('📡 Aucun contrôle : ' + (probeLevel(v) ? 'pas de liaison radio ou plus d\'électricité.' : 'aucun équipage à bord.')); return; }
  const p = stagePlan(v)[0]; if (!p) { note('Plus aucun étage.'); return; }
  Snd.clack();
  if (p.t === 'ign') v.ignited = true;
  else if (p.t === 'dec') { decouple(v); v.ignited = true; }
  else if (p.t === 'chute') { v.chute = 'armed'; note('☂ Parachutes armés : ouverture sous 500 m/s dans l\'atmosphère.'); }
  save();
}
function decouple(v) {
  let idx = -1; for (let i = v.parts.length - 1; i >= 0; i--) if (PARTS[v.parts[i].id].decoupler) { idx = i; break; } if (idx < 0) return;
  const g0 = geom(v.parts), dx = Math.cos(v.a), dy = Math.sin(v.a), topX = v.x + dx * g0.comT, topY = v.y + dy * g0.comT;
  const keep = v.parts.slice(0, idx), drop = v.parts.slice(idx); v.parts = keep;
  const g1 = geom(keep), gd = geom(drop);
  v.x = topX - dx * g1.comT; v.y = topY - dy * g1.comT;
  const dTop = [topX - dx * g1.H, topY - dy * g1.H], dPos = [dTop[0] - dx * gd.comT, dTop[1] - dy * gd.comT];
  const ctlPart = drop.some(p => { let c = false; for (const q of [p, ...(p.rad || [])]) { const d = PARTS[q.id]; if (d.probe || d.crew) c = true; } return c; });
  if (ctlPart) {
    newVessel({ pl: v.pl, name: v.name + ' (étage)', body: v.body, x: dPos[0], y: dPos[1], vx: v.vx - dx * 1.5, vy: v.vy - dy * 1.5, a: v.a, parts: drop, ignited: false, flew: true, landed: false });
    note('Étage séparé : il devient un vaisseau à part entière (⇄ pour y basculer).');
  } else if (RT.warp <= PHYS_MAX) RT.debris.push({ parts: drop, x: dPos[0], y: dPos[1], vx: v.vx - dx * 1.5, vy: v.vy - dy * 1.5, a: v.a, w: v.w + (Math.random() - 0.5) * 0.3, life: 90, body: v.body });
  v.vx += dx * 0.8; v.vy += dy * 0.8;
  RT.ev.push({ type: 'puff', body: v.body, x: dTop[0], y: dTop[1], vx: v.vx, vy: v.vy });
}

/* ---------------- Nœuds de manœuvre ---------------- */
function nodeVec(v, node) {
  const segs = predictChain(stateAt(v, U().t), v.body, U().t, { maxSeg: 4, tEnd: node.t, pl: v.pl });
  const st = chainStateAt(segs, node.t) || { body: v.body, s: stateAt(v, U().t), pl: v.pl };
  const pr = proRad(st.s); return { vec: [node.pro * pr.px + node.rad * pr.rx, node.pro * pr.py + node.rad * pr.ry], st };
}
// État juste après un nœud : composantes dans le plan + composante normale (qui fait tourner le plan)
function nodeApply(ns, node, v) { const s = [ns.s[0], ns.s[1], ns.s[2] + node.vec[0], ns.s[3] + node.vec[1]]; if (!node.nrm) return { s, pl: ns.pl || null };
  const hs = (ns.s[0] * ns.s[3] - ns.s[1] * ns.s[2]) >= 0 ? 1 : -1, r = to3(ns.pl, s[0], s[1]), w = to3(ns.pl, s[2], s[3]);
  return planeFrom3(r, rotNormal(w, plNormal(ns.pl), node.nrm * hs)); }
// Poussée normale continue de Δv k : la vitesse pivote d'un angle k/|v| hors du plan (sa norme ne change pas)
function rotNormal(w, n, k) { const sp = Math.hypot(w[0], w[1], w[2]) || 1, a = k / sp, c = Math.cos(a), sn = Math.sin(a); return [w[0] * c + n[0] * sp * sn, w[1] * c + n[1] * sp * sn, w[2] * c + n[2] * sp * sn]; }
function setNode(v, t, pro, rad, nrm) {
  if (!v) return; if (t == null) { v.node = null; return; }
  const n = { t, pro, rad, nrm: nrm || 0 }; const nv = nodeVec(v, n); n.vec = nv.vec; n.rem = nv.vec.slice(); n.remN = n.nrm; v.node = n;
}
function checkNodeDone(v) {
  const n = v.node; if (!n) return; const mi = Math.hypot(n.rem[0], n.rem[1]), m = Math.hypot(mi, n.remN || 0), inDone = mi < 0.3 || n.rem[0] * n.vec[0] + n.rem[1] * n.vec[1] < 0, nDone = !n.nrm || (n.remN || 0) * Math.sign(n.nrm) <= 0.3;
  if (inDone && !nDone && mi < 0.3) { n.rem = [0, 0]; }
  if (m < 0.3 || (inDone && nDone)) { v.node = null; v.throttle = 0; note('✅ Manœuvre terminée : moteur coupé.'); }
}

/* ---------------- Avance sur rails ---------------- */
/* Avance un vaisseau non chargé (ou l'actif en accéléré) de t0 jusqu'à tEnd.
   Retourne false si l'avance a été interrompue (l'actif doit repasser en physique). */
function railsAdvance(v, tEnd, active) {
  if (v.kind === 'flag' || v.landed) { v.t0 = tEnd; return true; }
  let guard = 0;
  while (v.t0 < tEnd - 1e-6 && guard++ < 5000 && !v.dead) {
    const b = BODIES[v.body], r = Math.hypot(v.x, v.y), sp = Math.hypot(v.vx, v.vy), el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu);
    const lowLim = b.R + (b.atmo || 0) + (b.atmo ? 0 : b.hmax + 3000);
    // chemin rapide : orbite fermée loin de toute frontière
    if (!active && el.closed && el.ra < b.soi * 0.98 && el.rp > lowLim && b.children.every(c => el.ra < c.orbitR - c.soi * 1.05 || el.rp > c.orbitR + c.soi * 1.05)) {
      const s = kepler(v.x, v.y, v.vx, v.vy, tEnd - v.t0, b.mu); v.x = s[0]; v.y = s[1]; v.vx = s[2]; v.vy = s[3]; v.t0 = tEnd; break;
    }
    const margin = r - lowLim;
    if (margin < 30) {
      if (active) return false;
      if (b.atmo && r - b.R < b.atmo * 0.6) { destroyVessel(v, v.name + ' s\'est consumé dans l\'atmosphère de ' + b.name + '.'); return true; }
      if (!b.atmo && r < b.R + b.hmax + 50) { const s = surfaceAt(b, Math.atan2(v.y, v.x), v.pl); if (r < s.r + 2) { destroyVessel(v, v.name + ' s\'est écrasé sur ' + b.name + '.'); return true; } }
    }
    let h = clamp(0.02 * r / Math.max(sp, 1), 0.5, b.type === 'star' ? 40000 : 3000);
    const vr = (v.x * v.vx + v.y * v.vy) / r;
    if (margin > 30) h = Math.min(h, Math.max(0.05, 0.5 * margin / Math.max(-vr + 0.05 * sp, 1)));
    else h = Math.min(h, 1);
    for (const c of b.children) { const cr = bodyRel(c, v.t0), dx = v.x - cr.x, dy = v.y - cr.y, d = Math.hypot(dx, dy), dm = d - c.soi;
      const rvx = v.vx - cr.vx, rvy = v.vy - cr.vy, closing = -(dx * rvx + dy * rvy) / d, rs = Math.hypot(rvx, rvy);
      h = Math.min(h, Math.max(0.5, 0.5 * dm / Math.max(closing + 0.1 * rs, 1))); }
    if (b.parent) h = Math.min(h, Math.max(0.5, 0.5 * (b.soi - r) / Math.max(vr + 0.1 * sp, 1)));
    h = Math.min(h, tEnd - v.t0);
    const s = kepler(v.x, v.y, v.vx, v.vy, h, b.mu); v.x = s[0]; v.y = s[1]; v.vx = s[2]; v.vy = s[3]; v.t0 += h;
    // changement de sphère d'influence du vaisseau actif : on rend la main (l'accélération retombe), sinon on peut traverser une lune et s'écraser en une seule image
    if (soiCheck(v, v.t0) && active) return false;
  }
  return true;
}
function lsCatchUp(v, dt) {
  if (v.kind === 'eva' && dt > 0) { evaO2(v, dt); return; }
  if (v.kind !== 'ship' || !v.crew.length || dt <= 0) return; labResearch(v, dt);
  let f = 1, rec = 0, gh = 0, power = false; forEachInst(v.parts, (p, d) => { if (d.recycler) rec = d.recycler; if (d.greenhouse) gh = d.greenhouse; if (d.solar || d.rtg) power = true; });
  if (power) { f *= 1 - rec; f *= 1 - gh; } forEachInst(v.parts, (p, d) => { if (d.lsMul) f *= d.lsMul; });
  o2Step(v, dt, power || partFlag(v, 'reactor') || partFlag(v, 'fuelCell')); radStep(v, dt); if (v.dead || !v.crew.length) return;
  const need = v.crew.length * f * dt / DAY, got = resDraw(v, 'LS', need);
  if (got < need * 0.99) { v.lsCrit += dt; if (v.lsCrit > 6 * 3600) killCrew(v, 'manque d\'eau et de nourriture'); }
}
/* ---------------- Oxygène ----------------
   O2 en jours-personne. Actif seulement pour les vaisseaux lancés depuis la v11 (v.o2). */
function breathesAir(v) { return v.body === 'terra' && (v.landed || altOf(v) < 4000); }
function o2Step(v, dt, powered) {
  const crew = v.crew.length; if (!v.o2 || !crew || dt <= 0) return 0;
  let gen = 0, rec = 0, atm = 0; forEachInst(v.parts, (p, d) => { if (d.o2Gen) gen += d.o2Gen * p.n; if (d.o2Rec) rec = Math.max(rec, d.o2Rec); if (d.o2Atmo) atm += d.o2Atmo * p.n; });
  const b = BODIES[v.body], air = breathesAir(v); let use = 0;
  if (!(v.landed && b.atmo && v.body !== 'terra')) atm = 0;
  const recOn = rec && powered && !air; const need = air ? 0 : crewEq(v) * (recOn ? 1 - rec : 1);
  if (recOn) use += 0.03 * crew;
  const tot = resTotal(v, 'O2'), cap = resCap(v, 'O2'), water = resTotal(v, 'LS') > 1e-4;
  let prod = (powered ? (water ? gen : 0) + atm : 0);
  if (prod > 0) { const want = need * dt / DAY + Math.max(0, cap - tot), mk = prod * dt / DAY, f = mk > 0 ? Math.min(1, want / mk) : 0; prod *= f;
    use += (gen * 0.05 + atm * 0.1) * f; if (gen && water) resDraw(v, 'LS', Math.min(gen, prod) * 0.1 * dt / DAY); resAdd(v, 'O2', prod * dt / DAY); }
  v._o2Need = need; v._o2Prod = prod;
  const got = need > 0 ? resDraw(v, 'O2', need * dt / DAY) : 0;
  if (need > 0 && got < need * dt / DAY * 0.99 && resTotal(v, 'O2') < 1e-6) { v.o2Crit = (v.o2Crit || 0) + dt; if (v.o2Crit > 1800) { v.o2Crit = 0; killCrew(v, 'asphyxie, plus d\'oxygène à bord'); } }
  else v.o2Crit = 0;
  const left = resTotal(v, 'O2'), net = need - prod, days = net > 0 ? left / net : Infinity;
  if (days < 0.5 && !v.o2Warn) { v.o2Warn = 1; note('🫧 ' + v.name + ' : moins de 12 h d\'oxygène !', true); if (v.id === U().active && RT.warp > PHYS_MAX) setWarp(0, true); }
  else if (days > 1) v.o2Warn = 0;
  return use;
}
function o2Days(v) { if (!v.o2 || !v.crew.length) return null; const net = (v._o2Need == null ? v.crew.length : v._o2Need) - (v._o2Prod || 0); return net > 1e-6 ? resTotal(v, 'O2') / net : Infinity; }
function evaO2(v, dt) {
  if (!v.eva || v.eva.o2 == null || v.dead) return; if (breathesAir(v)) return;
  v.eva.o2 -= dt; if (v.eva.o2 < 1800 && !v.eva.warn) { v.eva.warn = 1; note('🫧 ' + v.name + ' : 30 min d\'oxygène dans la combinaison !', true); if (v.id === U().active) setWarp(0, true); }
  if (v.eva.o2 <= 0) { v.eva.o2 = 0; const msg = '☠ ' + v.name + ' : combinaison à court d\'oxygène.'; const c = crewOf(v); v.dead = true;
    if (v.id === U().active) { RT.lost = { msg, crew: c.map(k => k.name) }; logEvent(msg); } else { for (const k of c) k.status = 'dead'; addRep(-10 * c.length); removeVessel(v); note(msg, true); logEvent(msg); } }
}
/* ---------------- Hibernation ---------------- */
function sleepers(v) { return v.sleep && v.sleep.length ? v.sleep.filter(id => v.crew.includes(id)) : []; }
function cryoCap(v) { let c = 0; if (v.kind === 'ship') forEachInst(v.parts, (p, d) => { if (d.cryo) c += d.cryo * p.n; }); return c; }
function crewEq(v) { return Math.max(0, v.crew.length - sleepers(v).length * 0.9); }
/* Endort l'équipage : garde une personne éveillée si personne d'autre (sonde) ne peut piloter, sauf si « all ». */
function sleepCrew(v, all) {
  const cap = cryoCap(v); if (!cap) return 'Aucun caisson d\'hibernation à bord.'; if (resTotal(v, 'EC') < 1) return 'Pas assez d\'électricité pour les caissons.';
  const C = crewOf(v); if (!C.length) return 'Personne à bord.';
  const keep = !all && !(probeLevel(v) > 0) ? (C.find(k => k.role === 'pilote') || C[0]) : null;
  const L = C.filter(k => k !== keep).slice(0, cap).map(k => k.id); if (!L.length) return 'Il faut garder quelqu\'un éveillé pour piloter (ajoute une sonde de commande pour tout endormir).';
  v.sleep = L; v.sleepBody = v.body; logEvent(v.name + ' : ' + L.length + ' astronaute(s) en hibernation'); return null; }
function wakeCrew(v, msg) { if (!v.sleep || !v.sleep.length) return; v.sleep = []; v.sleepBody = null; if (msg) { note(msg, true); if (v.id === U().active && RT.warp > PHYS_MAX) setWarp(0, true); } }
function cryoStep(v, dt) {
  const S = sleepers(v); if (!S.length) { if (v.sleep && v.sleep.length) v.sleep = []; return 0; }
  const cap = cryoCap(v); if (S.length > cap) v.sleep = S.slice(0, cap); else v.sleep = S;
  if (resTotal(v, 'EC') < 0.5) { wakeCrew(v, '⚡ ' + v.name + ' : panne d\'électricité, réveil d\'urgence des dormeurs !'); return 0; }
  if (partFlag(v, 'stasisAuto')) { const b = BODIES[v.body];
    if (v.sleepBody && v.body !== v.sleepBody && b.type !== 'star') { wakeCrew(v, '⏰ ' + v.name + ' arrive près de ' + b.name + ' : l\'équipage sort d\'hibernation.'); return 0; }
    if (resTotal(v, 'EC') < resCap(v, 'EC') * 0.08) { wakeCrew(v, '⏰ ' + v.name + ' : électricité basse, l\'équipage est réveillé.'); return 0; } }
  if (dt > 0) { v.sleepDays = (v.sleepDays || 0) + dt / DAY; if (v.sleepDays >= 30) completeMission('stasis1'); }
  if (v.sleep.length >= 4 && v.body === 'jovis') completeMission('arkJovis');
  return 0.1 * v.sleep.length; }
/* Ergols cryogéniques : évaporation sans refroidissement actif (1 %/jour, moitié avec isolation). */
function boilStep(v, dt) {
  if (dt <= 0 || v.kind !== 'ship') return; const lh = resTotal(v, 'LH'); if (lh < 1e-6) { v._boil = 0; return; }
  if (v.landed && v.body === 'terra' && Math.abs(angDiff(Math.atan2(v.y, v.x), PAD_TH)) < 0.002) { v._boil = 0; return; } // sur la rampe : complété en continu
  let stop = 0, mli = false; forEachInst(v.parts, (p, d) => { if (d.boilStop) stop += d.boilStop * p.n; if (p.id === 'mli') mli = true; });
  const cover = resTotal(v, 'EC') > 0.5 ? Math.min(1, stop / lh) : 0, rate = lh * BOIL * (1 - cover) * (mli ? 0.5 : 1);
  v._boil = rate; if (rate > 0) resDraw(v, 'LH', rate * dt / DAY); }
/* ---------------- Radiations & tempêtes solaires ---------------- */
function radBase(v) {
  const b = BODIES[v.body], alt = altOf(v); let r;
  if (v.body === 'terra') { if (v.landed || alt < b.atmo) return 0; r = alt < 500000 ? RAD.leo : alt < 2.5e7 ? RAD.belts : RAD.moon; }
  else if (v.body === 'jovis' || b.parent === 'jovis') r = RAD.jovis;
  else if (v.body === 'helios' || v.body === 'cendre' || v.body === 'vespera') r = RAD.inner;
  else if (b.parent === 'terra') r = RAD.moon;
  else r = RAD.deep;
  if (v.landed) r *= b.atmo ? 0.4 : 0.5;
  return r;
}
function radShieldOf(v) { let s = 0; forEachInst(v.parts, (p, d) => { if (d.radShield) s += d.radShield * p.n; }); return Math.min(0.85, s); }
function stormExposed(v) { return !(v.body === 'terra' && altOf(v) < 1e7) && !(v.landed && BODIES[v.body].atmo > 0 && BODIES[v.body].rho0 > 0.5); }
function stormFrac(t0, t1) { const S = G.storm; if (!S || t1 <= S.t0 || t0 >= S.end) return 0; return (Math.min(t1, S.end) - Math.max(t0, S.t0)) / Math.max(1e-9, t1 - t0); }
function radRate(v, frac) { const base = radBase(v); if (!base) return 0; const st = stormExposed(v) ? 1 + 29 * (frac == null ? stormFrac(U().t - 1, U().t) : frac) : 1; return base * st * (1 - radShieldOf(v)); }
function radStep(v, dt) {
  if (!v.o2 || dt <= 0) return; const c = crewOf(v); if (!c.length) return;
  const r = radRate(v, stormFrac(U().t - dt, U().t)) * dt / DAY; v._rad = r / dt * DAY; if (r <= 0) return; let mx = 0;
  const zz = new Set(sleepers(v)); for (const k of c) { k.dose = (k.dose || 0) + r * (zz.has(k.id) ? 0.5 : 1); mx = Math.max(mx, k.dose); }
  if (mx > RAD.sick && !v.radWarn) { v.radWarn = 1; note('☢ ' + v.name + ' : dose de radiations élevée (' + mx.toFixed(2) + ' Sv). L\'équipage devra se reposer au retour.', true); }
  if (mx > RAD.acute) killCrew(v, 'syndrome d\'irradiation aiguë');
}
function stormTick() {
  const t = U().t; if (G.nextStorm == null) G.nextStorm = t + (25 + Math.random() * 35) * DAY;
  if (G.storm && t > G.storm.end) G.storm = null;
  const crewOut = () => U().vessels.some(v => v.kind === 'ship' && v.o2 && v.crew.length && !v.dead && stormExposed(v) && radBase(v) > 0);
  if (!G.stormWarned && t > G.nextStorm - 7200 && t < G.nextStorm) { G.stormWarned = 1; if (U().vessels.some(v => v.o2 && v.crew.length && partFlag(v, 'dosi'))) note('☢ Dosimètre : éruption solaire attendue dans 2 h. Mets l\'équipage à l\'abri ou reste près de Terra.', true); }
  if (t >= G.nextStorm) { const dur = (4 + Math.random() * 8) * 3600; G.storm = { t0: G.nextStorm, end: G.nextStorm + dur }; G.nextStorm = G.storm.end + (25 + Math.random() * 35) * DAY; G.stormWarned = 0;
    if (crewOut()) { note('☢ Tempête solaire ! Radiations × 30 hors de la magnétosphère de Terra pendant ' + Math.round(dur / 3600) + ' h.', true); const a = activeV(); if (a && RT.warp > PHYS_MAX && a.crew && a.crew.length && stormExposed(a)) setWarp(0, true); } logEvent('Tempête solaire'); }
}
function crewTick() { const t = U().t; for (const k of G.crew) if (k.status === 'rest' && t >= (k.restUntil || 0)) { k.status = 'ok'; k.restUntil = 0; note('😌 ' + k.name + ' est de nouveau disponible après son repos.'); } }
function warpLimit(v) {
  if (!v) return WARPS.length - 1;
  if (v.landed || v.kind === 'flag') return engineWouldFire(v) ? PHYS_MAX : WARPS.length - 1;
  if ((v.kind === 'eva' && (RT.eva[0] || RT.eva[1])) || (RT.rcsOn && (RT.rcs[0] || RT.rcs[1]))) return PHYS_MAX;
  if (engineWouldFire(v)) return elecBurn(v) ? ELEC_WARP : PHYS_MAX;
  const b = BODIES[v.body], alt = altOf(v);
  if (b.atmo && alt < b.atmo) return PHYS_MAX; if (!b.atmo && alt < b.hmax + 3000) return PHYS_MAX;
  if (alt < 120000 && b.R < 1e6) return Math.min(WARPS.length - 1, 8);
  return WARPS.length - 1;
}
function loadedSet(act) {
  if (!act) return []; const t = U().t, L = [act];
  if (RT.warp > PHYS_MAX) return L;
  for (const v of U().vessels) { if (v === act || v.body !== act.body || v.dead) continue;
    let s = stateAt(v, t), z = 0;
    // un vaisseau proche dans un plan presque identique est ramené dans le plan du vaisseau actif (rendez-vous, amarrage)
    if (v.pl !== act.pl && (v.pl || act.pl)) { if (v.landed || v.kind === 'flag' || plAngle(v.pl, act.pl) > 0.012) { if (!v.landed && v.kind !== 'flag') continue; const rb = rebase(s, v.pl, act.pl); if (Math.abs(rb.z) > 30) continue; s = rb.s; z = rb.z; } else { const rb = rebase(s, v.pl, act.pl); s = rb.s; z = rb.z; } }
    if (Math.hypot(s[0] - act.x, s[1] - act.y, z) < LOAD_DIST) { if (v.t0 !== t || v.pl !== act.pl) { v.x = s[0]; v.y = s[1]; v.vx = s[2]; v.vy = s[3]; v.t0 = t; if (!v.landed && v.kind !== 'flag') v.pl = act.pl; } L.push(v); } }
  return L;
}
/* Avance l'univers de T secondes de jeu. */
function advance(T) {
  const act = activeV(); let rem = T, guard = 0;
  while (rem > 1e-9 && guard++ < 8000) {
    if (act && act.dead) break;
    const lim = warpLimit(act);
    if (RT.warp > lim) { setWarp(lim > PHYS_MAX ? lim : 0, true); rem = Math.min(rem, WARPS[RT.warp] / 60); }
    RT.elecFast = RT.warp > PHYS_MAX && act && act.kind === 'ship' && elecBurn(act);
    if ((RT.warp > PHYS_MAX && !RT.elecFast) || !act) {
      const tEnd = U().t + rem;
      if (act) { const ok = railsAdvance(act, tEnd, true); act.w = 0; if (act.sas !== 'off' && act.sas !== 'stab') { const tg = sasTarget(act); if (tg !== null) act.a = tg; }
        const dtDone = act.t0 - U().t; systemsStep(act, dtDone, 0); U().t = act.t0; rem -= dtDone;
        RT.debris.length = 0; for (const k in RT.engOn) RT.engOn[k].length = 0;
        if (!ok) { setWarp(0, true); rem = Math.min(rem, 1 / 60); continue; } }
      else { U().t = tEnd; rem = 0; }
    } else {
      const h = Math.min(rem, RT.elecFast ? Math.max(0.5, WARPS[RT.warp] / 60 / 220) : 0.02), L = RT.elecFast ? [act] : loadedSet(act);
      if (RT.elecFast) { act.w = 0; const tg = act.sas !== 'off' ? sasTarget(act) : null; if (tg !== null) act.a = tg; }
      for (const v of L) physStep(v, h, v === act);
      if (act && act.kind === 'ship' && (portEnds(act).length || act.parts.some(p => PARTS[p.id].hub))) tryDock(act);
      if (act && act.kind === 'ship' && clawEnds(act).length) tryGrab(act);
      U().t += h; rem -= h;
      for (const v of L) if (!v.dead) v.t0 = U().t;
      stepDebris(h);
    }
  }
  // vaisseaux non chargés : rattrapage périodique
  RT.catchT += T;
  if (RT.catchT > Math.max(0.5, WARPS[RT.warp] * 0.25) || RT.warp > 6) {
    const L = loadedSet(act);
    for (const v of U().vessels.slice()) { if (L.includes(v)) continue; const dt = U().t - (v._lsT || v.t0); railsAdvance(v, U().t, false); if (!v.dead) { if (partFlag(v, 'solar') || partFlag(v, 'rtg') || partFlag(v, 'fuelCell')) { surfaceProduction(v, dt, true); mineStep(v, dt); industryStep(v, dt, true); } if (v.kind === 'ship' && !v.crew.length) passiveLab(v, dt); lsCatchUp(v, dt); runsStep(v); v._lsT = U().t; } }
    poolBases(); stormTick(); crewTick();
    RT.catchT = 0;
  }
}
function setWarp(i, silent) {
  const act = activeV(), lim = warpLimit(act);
  if (i > lim) { if (!silent && RT.warp >= lim) note(lim === PHYS_MAX ? 'Accélération limitée : moteur allumé, atmosphère ou sol trop proche.' : 'Accélération maximale atteinte.'); i = lim; }
  RT.warp = clamp(i, 0, WARPS.length - 1); if (RT.warp > PHYS_MAX && act) act.w = 0;
  if (typeof onWarpChange === 'function') onWarpChange();
}
function stepDebris(dt) {
  const act = activeV(); if (!act) { RT.debris.length = 0; return; }
  for (let i = RT.debris.length - 1; i >= 0; i--) {
    const d = RT.debris[i]; if (d.body !== act.body) { RT.debris.splice(i, 1); continue; }
    const b = BODIES[d.body]; d.life -= dt; const r = Math.hypot(d.x, d.y), alt = r - b.R, g = b.mu / (r * r);
    let ax = -g * d.x / r, ay = -g * d.y / r; const sp = Math.hypot(d.vx, d.vy);
    if (b.atmo && alt < b.atmo && sp > 0.01) { const gm = geom(d.parts), rho = b.rho0 * Math.exp(-alt / b.H), ad = 0.5 * rho * sp * sp * 0.45 * gm.wmax * gm.wmax / 1000 / Math.max(gm.M, 0.05); ax -= ad * d.vx / sp; ay -= ad * d.vy / sp; }
    d.vx += ax * dt; d.vy += ay * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.w * dt;
    const s = surfaceAt(b, Math.atan2(d.y, d.x), (activeV() || {}).pl);
    if (r < s.r + 0.5) { RT.ev.push({ type: 'boom', body: d.body, x: d.x, y: d.y, small: true }); RT.debris.splice(i, 1); continue; }
    if (d.life < 0 || Math.hypot(d.x - act.x, d.y - act.y) > 40000) RT.debris.splice(i, 1);
  }
}

/* ---------------- CommNet ---------------- */
function antPower(v) { let p = 0, relay = false; forEachInst(v.parts, (q, d) => { if (!partActive(v, d)) return; if (d.ant && d.ant > p) p = d.ant; if (d.relay) relay = true; }); if (v.kind === 'eva') p = 2e3; return { p, relay }; }
function linkQ(d, range) { const x = clamp(1 - d / range, 0, 1); return (3 - 2 * x) * x * x; }
function commNodes(t, skipId, sys) {
  sys = sys || 'helios'; const T = bodyAbs(BODIES.terra, t), nodes = sys === 'helios' ? [{ id: 'dsn', P: dsnPower(), x: T.x, y: T.y, dsn: true }] : [];
  for (const o of U().vessels) { if (o.id === skipId || o.dead || o.kind !== 'ship' || vSys(o) !== sys) continue; const q = partFlag(o, 'qlink') && commPowered(o); const a = antPower(o); if (!q && (!a.relay || (o.kind === 'ship' && o.parts.length && !commPowered(o)))) continue; const p = vAbs(o, t);
    // un moteur de saut porte un relais quantique : dans une autre galaxie, il joue le rôle du réseau de Terra
    nodes.push({ id: o.id, P: Math.max(a.p, q ? 1e14 : 0), x: p.x, y: p.y, v: o, dsn: q && sys !== 'helios' }); }
  return nodes;
}
function commPowered(o) { return resTotal(o, 'EC') > 0.01 || partFlag(o, 'solar') || partFlag(o, 'rtg') || partFlag(o, 'reactor'); }
function commLink(A, B, bodies) { const d = Math.hypot(A.x - B.x, A.y - B.y), rg = Math.sqrt(A.P * B.P); if (d > rg) return 0;
  for (const { b, p } of bodies) { if (b.id === 'terra' && (A.dsn || B.dsn)) continue; if (segBlocked(A.x, A.y, B.x, B.y, p.x, p.y, b.R)) return 0; } return Math.max(1e-4, linkQ(d, rg)); }
function commBodies(t, sys) { sys = sys || 'helios'; return BODY_ORDER.filter(id => BODIES[id].sys === sys).map(id => ({ b: BODIES[id], p: bodyAbs(BODIES[id], t) })); }
function commSolveAt(start, nodes, bodies) {
  const all = [start, ...nodes], best = new Map([[start.id, 0]]), prev = new Map(), done = new Set();
  while (true) { let A = null, bc = Infinity; for (const n of all) { const c = best.get(n.id); if (c != null && !done.has(n.id) && c < bc) { bc = c; A = n; } }
    if (!A) break; done.add(A.id); if (A.dsn) { const path = [A]; let c = prev.get(A.id); while (c) { path.push(c); c = prev.get(c.id); } return { ok: true, path, q: Math.exp(-bc) }; }
    for (const B of nodes) { if (done.has(B.id)) continue; const q = commLink(A, B, bodies); if (!q) continue; const c = bc - Math.log(q); if (c < (best.get(B.id) ?? Infinity)) { best.set(B.id, c); prev.set(B.id, A); } } }
  return { ok: false, path: [], q: 0 };
}
function commSolve(v) {
  if (!v) return null; const t = U().t, me = antPower(v), sy = vSys(v);
  if (sy !== 'helios' && v.kind === 'ship' && partFlag(v, 'qlink') && commPowered(v)) return { ok: true, path: [], q: 1 };
  if (!me.p) return { ok: false, path: [], q: 0 };
  const mp = vAbs(v, t); return commSolveAt({ id: v.id, P: me.p, x: mp.x, y: mp.y }, commNodes(t, v.id, sy), commBodies(t, sy));
}
/* Réseau complet pour la station de suivi : maillage des relais + chemin de chaque vaisseau. */
function netLinks() {
  const t = U().t, nodes = commNodes(t, null), bodies = commBodies(t), segs = [], seen = new Set();
  const add = (A, B, q) => { const k = A.id < B.id ? A.id + ':' + B.id : B.id + ':' + A.id; if (seen.has(k)) return; seen.add(k); segs.push({ ax: A.x, ay: A.y, bx: B.x, by: B.y, q }); };
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const q = commLink(nodes[i], nodes[j], bodies); if (q) add(nodes[i], nodes[j], q); }
  for (const v of U().vessels) { if (v.dead || (v.kind !== 'ship' && v.kind !== 'eva') || isAst(v) || vSys(v) !== 'helios') continue; const a = antPower(v); if (!a.p || a.relay) continue; const p = vAbs(v, t);
    const r = commSolveAt({ id: v.id, P: a.p, x: p.x, y: p.y }, nodes.filter(n => n.id !== v.id), bodies); if (r.ok) for (let i = 0; i < r.path.length - 1; i++) add(r.path[i], r.path[i + 1], commLink(r.path[i], r.path[i + 1], bodies)); }
  return segs;
}
/* Couverture : teste une antenne de puissance P à des points de référence. */
function netCoverage() {
  const t = U().t, nodes = commNodes(t, null), bodies = commBodies(t), out = [];
  const test = (bodyId, rr, n, P, ang0) => { const B = BODIES[bodyId], c = bodyAbs(B, t); let ok = 0, q = 0; for (let i = 0; i < n; i++) { const a = (ang0 || 0) + i / n * TAU, r = commSolveAt({ id: 'probe' + i, P, x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr }, nodes, bodies); if (r.ok) { ok++; q += r.q; } } return { pct: ok / n, q: ok ? q / ok : 0 }; };
  const S = BODIES.selene, sc = bodyAbs(S, t), T = bodyAbs(BODIES.terra, t), away = Math.atan2(sc.y - T.y, sc.x - T.x);
  const pt = (bodyId, a, rr, P) => { const B = BODIES[bodyId], c = bodyAbs(B, t), r = commSolveAt({ id: 'pt', P, x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr }, nodes, bodies); return { pct: r.ok ? 1 : 0, q: r.q }; };
  out.push({ name: 'Séléné · face visible (capsule)', ...pt('selene', away + Math.PI, S.R + 60, 5e3) });
  out.push({ name: 'Séléné · face cachée (capsule)', ...pt('selene', away, S.R + 60, 5e3) });
  out.push({ name: 'Séléné · face cachée (Écho)', ...pt('selene', away, S.R + 60, 5e5) });
  out.push({ name: 'Orbite basse de Séléné (Écho)', ...test('selene', S.R + 30000, 12, 5e5) });
  out.push({ name: 'Minara · surface (Écho)', ...test('minara', BODIES.minara.R + 60, 8, 5e5, away) });
  out.push({ name: 'Orbite haute de Terra, 40 000 km (Écho)', ...test('terra', BODIES.terra.R + 4e7, 12, 5e5) });
  return out;
}

/* ---------------- Science ---------------- */
function subjectOf(exp, v) {
  const b = BODIES[v.body], sit = situation(v), E = EXPS[exp]; if (!E.sits.includes(sit)) return null;
  const biome = E.biome.includes(sit) ? biomeOf(b, Math.atan2(v.y, v.x), v.pl) : null;
  const mult = b.sci[sit] != null ? b.sci[sit] : 1;
  return { sub: exp + '@' + b.id + '.' + sit + (biome ? '.' + biome : ''), exp, body: b.id, sit, biome, cap: E.base * mult,
    title: E.name + ' ' + SITS[sit] + ' ' + (b.type === 'star' ? 'd\'' : 'de ') + b.name + (biome ? ' (' + biome + ')' : '') };
}
function sciPreview(sub, cap, factor) { const f = G.subjects[sub] || 0; return cap * (1 - f) * factor; }
function sciBonus(v) { let s = -1; for (const k of crewOf(v)) if (k.role === 'scientifique') s = Math.max(s, stars(k.xp)); let lab = 0; if (v.crew.length) forEachInst(v.parts, (p, d) => { if (d.sciLab) lab = Math.max(lab, d.sciLab); }); return (s >= 0 ? 1 + 0.05 * (s + 1) : 1) * (1 + lab); }
function evaChute(e) { if (!e || e.kind !== 'eva' || e.landed) return 'Le parachute ne sert qu\'en chute.'; const b = BODIES[e.body]; if (!b.atmo || altOf(e) > b.atmo) return 'Pas d\'atmosphère ici : le parachute serait inutile.'; e.eva.chute = 'open'; return null; }
function sciCommit(sub, cap, factor, bonus) { const f = G.subjects[sub] || 0, g = cap * (1 - f) * factor * (bonus || 1); G.subjects[sub] = f + (1 - f) * factor; if (usesScience()) G.science += g; if (g > 0.05) completeMission('firstSci'); return g; }
/* Soute scientifique : contient un exemplaire de chaque instrument débloqué. */
const EXP_PART = {}; for (const id in PARTS) { const d = PARTS[id]; if (d.exp && (!EXP_PART[d.exp] || d.radial)) EXP_PART[d.exp] = id; }
/* Instruments qu'une soute peut loger : débloqués, de taille et de type compatibles. */
function bayFits(id) { const B = PARTS[id].bay; if (!B) return []; const out = [];
  for (const e in EXP_PART) { const E = EXPS[e]; if (E.kind !== B.kind || E.sz > B.sz || !partUnlocked(EXP_PART[e])) continue; out.push(e); }
  return out.sort((a, b) => EXPS[b].base - EXPS[a].base); }
function bayContents(id, cfg) { const B = PARTS[id].bay; if (!B) return []; const F = bayFits(id); return (cfg ? cfg.filter(e => F.includes(e)) : F).slice(0, B.cap); }
function bayExpsUnlocked() { return bayFits('sciBayL'); }
function bayFill(p) { if (!p.bay) { p.bay = {}; for (const e of bayContents(p.id, p.cfg)) p.bay[e] = { used: false }; } return p.bay; }
function bayParts(v) { const out = []; for (const p of v.parts || []) if (PARTS[p.id].bay) out.push(p); return out; }
function doorParts(v) { const out = []; for (const p of v.parts || []) if (PARTS[p.id].shape === 'sciBay') out.push(p); return out; }
function bayOpen(v) { const B = doorParts(v); return B.length > 0 && B.every(p => p.open); }
function baySet(v, open) { for (const p of doorParts(v)) p.open = open; }
/* Pourquoi une expérience ne peut pas être menée ici (null si possible). */
function expBlock(v, e) {
  const E = EXPS[e], b = BODIES[v.body];
  if (E.kind === 'crew' && e !== 'crew' && !v.crew.length) return 'Équipage requis';
  if (E.kind === 'rover' && !v.landed) return 'Posé au sol uniquement';
  if (E.needAtmo && !b.atmo) return 'Il faut une atmosphère';
  if (E.needShade && !partFlag(v, 'shade')) return 'Pare-soleil ou cryo-refroidisseur requis';
  if (E.kind !== 'crew' && !v.crew.length && coldFor(v)) return 'Instruments gelés : ajoute un chauffage, une couverture isolante ou un RTG';
  return null;
}
function coldFor(v) { if (v.kind !== 'ship') return false; const P = vAbs(v, U().t); if (Math.hypot(P.x, P.y) < BODIES.terra.orbitR * 3.2) return false;
  let warm = false; forEachInst(v.parts, (p, d) => { if (d.warm || d.rtg || d.reactor || d.heat) warm = true; }); return !warm; }
function availableExps(v) {
  const out = [];
  if (v.kind === 'eva') { for (const e of ['eva', 'sample']) { const s = subjectOf(e, v); if (s) out.push({ exp: e, s, src: null }); }
    for (const o of loadedSet(v)) { const A = o !== v && o.kind === 'ship' && astPart(o); if (A && Math.hypot(o.x - v.x, o.y - v.y) < A.ast.R + 25) { const s = subjectOf('astSample', v); if (s) { s.sub = 'astSample@' + (A.astName || o.name).split(' ')[0]; s.title = 'Échantillon de l\'astéroïde ' + (A.astName || o.name); out.push({ exp: 'astSample', s, src: null }); } break; } }
    return out; }
  if (v.crew.length && seats(v)) { const s = subjectOf('crew', v); if (s) out.push({ exp: 'crew', s, src: null }); }
  // chaque appareil identique mène sa propre expérience (le 2e rapporte 80 %, les suivants 60 %)
  const seen = [];
  for (const e of expList(v)) { const C = expCopies(v, e), why = expBlock(v, e), s0 = why ? null : subjectOf(e, v);
    C.forEach((c, j) => { const k = j + 1; let s = s0; if (s0 && k > 1) s = Object.assign({}, s0, { sub: s0.sub + '#' + k, cap: s0.cap * (k === 2 ? 0.8 : 0.6), title: s0.title + ' · appareil ' + k });
      out.push({ exp: e, s, src: c.src, bay: c.bay, part: c.part, k, n: C.length, why: why || (s ? null : 'Inutilisable ' + SITS[situation(v)]) }); }); }
  return out;
}
/* Liste des instruments (sans doublon) puis de chaque exemplaire. */
function expList(v) { const L = []; forEachInst(v.parts, (p, d) => { if (d.exp && !L.includes(d.exp)) L.push(d.exp); }); for (const p of bayParts(v)) for (const e in bayFill(p)) if (!L.includes(e)) L.push(e); return L; }
function copySrc(g, j) { if (j === 0) return g; return { get used() { return !!(g.uk && g.uk[j]); }, set used(x) { (g.uk = g.uk || {})[j] = x; } }; }
function expCopies(v, e) { const C = []; forEachInst(v.parts, (p, d) => { if (d.exp !== e) return; const n = Math.max(1, p.n || 1); for (let j = 0; j < n; j++) C.push({ src: copySrc(p, j), part: p }); });
  for (const p of bayParts(v)) { const B = bayFill(p); if (B[e]) C.push({ src: B[e], bay: p, part: p }); } return C; }
function runExp(v, item) {
  if (!item.s) return 'Cette expérience ne fonctionne pas dans la situation actuelle.';
  if (item.src && item.src.used) return 'Expérience déjà utilisée : transmets ou jette ses données, ou réinitialise-la (scientifique).';
  if (v.data.some(d => d.sub === item.s.sub)) return 'Ces données sont déjà à bord.';
  if (item.bay && !item.bay.open && PARTS[item.bay.id].shape === 'sciBay') { baySet(v, true); note('🚪 Portes de la soute ouvertes.'); }
  const E = EXPS[item.exp];
  if ((v.runs || []).some(r => r.sub === item.s.sub)) return 'Cette expérience est déjà en cours.';
  if (E.dur) { (v.runs = v.runs || []).push({ k: item.k, sub: item.s.sub, title: item.s.title, cap: item.s.cap, tx: E.tx, exp: item.exp, t0: U().t, end: U().t + E.dur * DAY, sit: item.s.sit, body: item.s.body });
    if (item.src) item.src.used = true; return null; }
  v.data.push({ k: item.k, sub: item.s.sub, title: item.s.title, cap: item.s.cap, tx: E.tx, exp: item.exp, bio: item.exp === 'bio' });
  if (item.src) item.src.used = true;
  if (item.src && v.crew.length && item.exp !== 'bio') item.src.used = false; // l'équipage range les données dans la capsule
  return null;
}
/* Expériences longues : les données arrivent à la fin si les conditions sont tenues. */
function runsStep(v) {
  if (!v.runs || !v.runs.length) return; const t = U().t;
  for (const r of v.runs.slice()) { const E = EXPS[r.exp];
    const broke = (E.kind === 'crew' && !v.crew.length) || v.body !== r.body || (situation(v) !== r.sit && !(E.kind === 'crew' && E.sits.includes(situation(v))));
    if (broke) { v.runs.splice(v.runs.indexOf(r), 1); freeExpFor(v, r); if (v.id === U().active) note('⚠ Expérience interrompue : ' + r.title); continue; }
    if (t >= r.end) { v.runs.splice(v.runs.indexOf(r), 1); v.data.push({ k: r.k, sub: r.sub, title: r.title, cap: r.cap, tx: r.tx, exp: r.exp });
      note('🔬 Expérience terminée sur ' + v.name + ' : ' + r.title, v.id === U().active); } }
}
function txCost(v) { return Math.round(10 / Math.max(0.2, v.sigQ == null ? 1 : v.sigQ)); }
function transmit(v, d) {
  if (!(v.signal)) return 'Aucune liaison radio avec Terra.';
  const ecC = txCost(v);
  if (v.kind === 'ship' && resTotal(v, 'EC') < ecC) return 'Pas assez d\'électricité (' + ecC + ' ⚡ pour transmettre avec ce signal).';
  if (v.kind === 'ship') resDraw(v, 'EC', ecC);
  const g = sciCommit(d.sub, d.cap, d.tx, sciBonus(v)); v.data = v.data.filter(x => x !== d); freeExpFor(v, d);
  return g;
}
function freeExpFor(v, d) { if (d.bio) return; if (d.k) { const c = expCopies(v, d.exp)[d.k - 1]; if (c) { c.src.used = false; return; } } forEachInst(v.parts, (p, def) => { if (def.exp === d.exp) p.used = false; }); for (const p of bayParts(v)) if (p.bay && p.bay[d.exp]) p.bay[d.exp].used = false; }
function resetExps(v) { forEachInst(v.parts, (p, d) => { if (d.exp) { p.used = false; p.uk = {}; } }); for (const p of bayParts(v)) for (const e in (p.bay || {})) p.bay[e].used = false; }

/* ---------------- Missions ---------------- */
function completeMission(id) {
  if (G.missions[id]) return; const m = MISSIONS.find(x => x.id === id); if (!m) return;
  G.missions[id] = U().t; if (usesFunds()) G.funds += m.funds; if (usesScience()) G.science += m.sci; addRep(Math.round(m.sci / 2));
  if (G.revert) G.revert.mis.push(id);
  note('🏆 Mission accomplie : <b>' + m.name + '</b>' + (usesFunds() ? ' · +' + m.funds.toLocaleString('fr-CA') + ' $' : '') + (usesScience() ? ' · +' + m.sci + ' 🔬' : ''), true);
  logEvent('Mission accomplie : ' + m.name); save();
}
function checkMissions(v) {
  if (!v || v.dead || isAst(v)) return; const b = BODIES[v.body], r = Math.hypot(v.x, v.y), alt = r - b.R, crew = crewOf(v).length;
  if (v.body === 'terra') {
    if (!v.landed && aglOf(v) > 60) completeMission('launch');
    if (alt > 10000) { v.flags.alt10 = 1; completeMission('alt10'); }
    if (alt > 70000) { v.flags.space = 1; completeMission('space'); }
  }
  if (!v.landed && v.kind !== 'flag') {
    const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu);
    if (el.closed && el.ra < b.soi && el.rp > b.R + (b.atmo || b.hmax + 500) && alt > (b.atmo || 0)) {
      visit(v, v.body, 'orbit');
      if (!crew && v.kind === 'ship' && antPower(v).relay && v.signal) completeMission('netcom1');
      if (v.body === 'terra') { v.flags.orbit = 1; completeMission('orbit'); if (!crew && v.kind === 'ship' && probeLevel(v) && v.signal) completeMission('sat'); }
      if (v.body === 'selene') completeMission('mOrbit');
    }
  }
  if (v.body === 'selene') completeMission('soi');
  if (v.body === 'helios') completeMission('helio');
  if (v.body === 'vespera') completeMission('vespera');
  if (v.body === 'rubra' || v.body === 'keron') completeMission('rubra');
  if (v.body === 'jovis' || v.body === 'glacia' || v.body === 'thalassa') completeMission('jovis');
  if (v.body === 'cendre') completeMission('cendre'); if (v.body === 'eolys') completeMission('eolys');
  if (v.body === 'orphee' || v.body === 'lyre') completeMission('orphee'); if (v.body === 'eden' || v.body === 'luciole') completeMission('eden');
  if (v.landed && v.flew && v.body === 'delos') completeMission('delosLand'); if (v.landed && v.flew && v.body === 'lyre') completeMission('lyreLand'); if (v.landed && v.flew && v.body === 'eden') completeMission('edenLand');
  if (v.body === 'nevee') completeMission('nevee'); if (v.body === 'nyx' || v.body === 'erebe') completeMission('nyx');
  if (v.landed && v.flew && v.body === 'nevee') completeMission('neveeLand'); if (v.landed && v.flew && (v.body === 'nyx' || v.body === 'erebe')) completeMission('nyxLand');
  if (v.landed && v.flew && v.body === 'minara') completeMission('minara'); if (v.landed && v.flew && v.body === 'thalassa') completeMission('thalassa');
  if (v.landed && v.flew) {
    if (v.body === 'selene' && crew) { v.flags.mLand = 1; completeMission('mLand'); }
    if (v.body === 'rubra') { completeMission('rubraLand'); if (crew) completeMission('rubraCrew'); }
    if (v.body === 'glacia') completeMission('glaciaLand');
  }
  { const A = v.kind === 'ship' && astPart(v); if (A) { if (seats(v) >= 4) completeMission('astStation'); if ((A.astZone === 'near' || A.astZone === 'belt') && v.body === 'terra') completeMission('astMove'); } }
  // stations et bases
  if (v.kind === 'ship' && !v.landed && ((v.docks && v.docks.length) || hasBranches(v)) && (partFlag(v, 'stationCoreTag') || v.parts.some(p => p.id === 'stationCore' || p.id === 'stationHab')) && seats(v) >= 4) {
    const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); if (el.closed && el.rp > b.R + (b.atmo || b.hmax + 500)) { if (v.body === 'terra') completeMission('station'); if (v.body === 'selene') completeMission('mStation'); } }
  if (v.kind === 'ship' && v.landed && crew && v.parts.some(p => p.id === 'baseHab')) { if (v.body === 'selene') completeMission('mBase'); if (v.body === 'rubra') completeMission('rBase'); }
  // constellation
  if (!G.missions.relay3) { let n = 0; for (const o of U().vessels) { if (o.kind !== 'ship' || o.landed || o.dead || !(o.body === 'terra' || o.body === 'selene')) continue; if (!antPower(o).relay) continue; const el = orbitElems(o.x, o.y, o.vx, o.vy, BODIES[o.body].mu); if (el.closed && el.rp > BODIES[o.body].R + (BODIES[o.body].atmo || 5000)) n++; } if (n >= 3) completeMission('relay3'); }
}

/* ---------------- Lancement, récupération, annulation ---------------- */
function launchVessel(design, name, crewIds, cost) {
  G.revert = { snap: JSON.stringify({ u: G.u, funds: G.funds, science: G.science, subjects: G.subjects, crew: G.crew, contracts: G.contracts, rep: G.rep || 0, recovQ: G.recovQ || [], flt49: G.flt49 || null }), mis: [], name, design, t: U().t };
  if (usesFunds()) G.funds -= cost;
  const parts = mkParts(design), gm = geom(parts); for (const p of parts) { if (PARTS[p.id].bay) bayFill(p); if (PARTS[p.id].bay || PARTS[p.id].doors) p.open = false; }
  const v = newVessel({ name, x: 0, y: BODIES.terra.R + PAD_H + gm.comB, a: PAD_TH, sasT: PAD_TH, parts, landed: true, throttle: 1, crew: crewIds.slice(), cost, design, o2: true });
  for (const id of crewIds) { const k = G.crew.find(c => c.id === id); if (k) k.status = 'flight'; }
  U().active = v.id; G.lastDesign = { name, parts: design }; save(); return v;
}
function revertFlight() {
  const R = G.revert; if (!R) return null; const o = JSON.parse(R.snap);
  for (const id of R.mis) delete G.missions[id];
  // Contrats : on reprend ceux d'avant le lancement (y compris ceux remplis ou échoués pendant le vol annulé),
  // et on garde ceux acceptés pendant le vol.
  const cur = G.contracts || { offers: [], active: [], done: 0 }, mid = (cur.active || []).filter(c => o.contracts && !o.contracts.active.some(x => x.id === c.id));
  G.u = o.u; G.funds = o.funds; G.science = o.science; G.subjects = o.subjects; G.crew = o.crew; G.revert = null; if (o.recovQ) G.recovQ = o.recovQ; if (o.flt49 !== undefined) G.flt49 = o.flt49 || undefined;
  if (o.contracts) { G.contracts = o.contracts; G.rep = o.rep; const t = U().t;
    for (const c of mid) { c.accT = Math.min(c.accT, t); G.contracts.offers = G.contracts.offers.filter(x => x.id !== c.id); G.contracts.active.push(c); G.funds += c.adv || 0;
      if (c.type === 'rescue') spawnRescue(c); else if (typeof infraBaseline === 'function') infraBaseline(c); } }
  save();
  return { name: R.name, parts: R.design };
}
function recoverVessel(v) {
  if (!v || !v.landed || v.body !== 'terra') return null;
  const th = Math.atan2(v.y, v.x), dist = Math.abs(angDiff(th, PAD_TH)), fac = clamp(0.98 - dist / Math.PI * 0.6, 0.4, 0.98);
  let val = 0; forEachInst(v.parts, (p, d) => { val += d.cost * p.n; }); const sales = resSale(v); val = Math.round(val * fac + sales.val);
  if (usesFunds()) G.funds += val;
  let sci = 0; const bonus = sciBonus(v); for (const d of v.data) sci += sciCommit(d.sub, d.cap, 1, bonus); if (v.labSci > 0) { sci += v.labSci; if (usesScience()) G.science += v.labSci; v.labSci = 0; }
  const crew = crewOf(v); let xp = 0;
  for (const id in v.visits) { const o = v.visits[id], bx = BODIES[id].xp; if (id === 'terra') { if (o.orbit) xp += 1.5; continue; } xp += bx * ((o.soi ? 1 : 0) + (o.orbit ? 1.5 : 0) + (o.land ? 2.5 : 0)); }
  if (v.flags.space && !(v.visits.terra && v.visits.terra.orbit)) xp += 0.5; xp = Math.round(xp * 10) / 10 + 1;
  for (const k of crew) { k.xp = Math.round((k.xp + xp) * 10) / 10; k.flights++; k.status = 'ok'; const ds = k.dose || 0; k.doseLife = (k.doseLife || 0) + ds; k.dose = 0;
    if (ds > 0.1) { k.status = 'rest'; k.restUntil = U().t + Math.round(ds * 100) * DAY; k.restDays = Math.round(ds * 100); } }
  if (crew.length && v.flags.orbit && U().t - (v.launchT || U().t) >= DAY) completeMission('day1');
  if (v.visits.selene && v.visits.selene.soi) completeMission('selTour');
  if (crew.length && v.visits.minara && v.visits.minara.soi) completeMission('minaraTour');
  if (crew.length && v.flags.orbit) completeMission('rescue');
  if (crew.length && v.flags.mLand) completeMission('mReturn');
  logEvent(v.name + ' récupéré (' + (usesFunds() ? val.toLocaleString('fr-CA') + ' $, ' : '') + sci.toFixed(1) + ' 🔬)');
  removeVessel(v); if (U().active === v.id) U().active = null; G.revert = null; save();
  return { val, sci, crew, xp, sales };
}
function terminateVessel(v) { const c = crewOf(v); for (const k of c) k.status = 'dead'; addRep(-10 * c.length); if (c.length) logEvent(c.map(k => k.name).join(', ') + ' porté·e·s disparu·e·s (' + v.name + ')'); removeVessel(v); if (U().active === v.id) U().active = null; save(); }

/* ---------------- Moteur de saut intergalactique (v23) ---------------- */
function jumpNeed(v) { let n = 0; forEachInst(v.parts, (p, d) => { if (d.jump) n = Math.max(n, d.jump); }); return n; }
/* ---- v24 : portes de saut, choix de la destination, cristaux ---- */
const GATE_EC = 25000;
const JUMP_HOME = { helios: 'terra', astree: 'eden', ondine: 'mirage', rubis: 'grenat' }, JUMP_NAME = { helios: 'le système d\'Hélios', astree: 'la galaxie d\'Astrée', ondine: 'la Nébuleuse d\'Ondine', rubis: 'le système de Rubis' };
function isGate(v) { if (!v || v.dead || v.kind !== 'ship' || v.landed) return false; let c = 0, s = 0; forEachInst(v.parts, (p, d) => { if (d.gateCore) c += p.n || 1; if (d.gateSeg) s += p.n || 1; }); return c >= 1 && s >= 4; }
function gateIn(sys) { return U().vessels.find(o => isGate(o) && vSys(o) === sys) || null; }
function gateNear(v) { if (!v || v.landed) return null; const g = U().vessels.find(o => o !== v && isGate(o) && o.body === v.body); return g || (isGate(v) ? v : null); }
function jumpSystems() { const L = ['helios', 'astree']; if (G.sig3 || (G.missions && G.missions.signal) || sandbox()) L.push('ondine'); if ((G.missions && G.missions.ondine) || sandbox()) L.push('rubis'); return L; }
function jumpDests(v) { return jumpSystems().filter(s => s !== vSys(v)); }
function jumpDest(v) { const D = jumpDests(v); return D.includes(RT.jumpTo) ? RT.jumpTo : D[0]; }
function jumpFuel(v) { return resTotal(v, 'EC') + resTotal(v, 'CRY') * 4000; }
function canJump(v) {
  if (!v || v.kind !== 'ship' || v.dead) return { ok: false, why: '' };
  const gate = gateNear(v), need = jumpNeed(v);
  if (gate && !v.landed) { if (!controllable(v)) return { ok: false, why: 'Aucun contrôle du vaisseau.', gate };
    if (resTotal(gate, 'EC') < GATE_EC) return { ok: false, why: 'La porte se recharge : ' + Math.floor(resTotal(gate, 'EC')).toLocaleString('fr-CA') + ' / ' + GATE_EC.toLocaleString('fr-CA') + ' ⚡ (ajoute des panneaux, réacteurs ou batteries à la porte).', gate };
    return { ok: true, why: '', need: GATE_EC, gate }; }
  if (!need) return { ok: false, why: '' };
  if (v.landed) return { ok: false, why: 'Impossible au sol : décolle d\'abord.' };
  if (BODIES[v.body].type !== 'star') return { ok: false, why: 'Quitte la sphère d\'influence de ' + BODIES[v.body].name + ' : le saut ne fonctionne qu\'en orbite autour de l\'étoile (ou près d\'une porte de saut).' };
  if (!controllable(v)) return { ok: false, why: 'Aucun contrôle du vaisseau.' };
  if ((v.jumpT || 0) > U().t) return { ok: false, why: 'Le moteur refroidit encore (' + fmtT(v.jumpT - U().t) + ').' };
  const f = jumpFuel(v); if (f < need) return { ok: false, why: 'Charge insuffisante : ' + Math.floor(f).toLocaleString('fr-CA') + ' / ' + need.toLocaleString('fr-CA') + ' ⚡ (1 t de cristaux = 4 000 ⚡).' };
  return { ok: true, why: '', need };
}
function doJump(v, toSys) {
  const c = canJump(v); if (!c.ok) { note('🌀 ' + c.why, true); return false; }
  const to = toSys || jumpDest(v), t = U().t, S = BODIES[to], from = vSys(v);
  if (c.gate) resDraw(c.gate, 'EC', GATE_EC); else { const ec = Math.min(resTotal(v, 'EC'), c.need); resDraw(v, 'EC', ec); if (c.need > ec) resDraw(v, 'CRY', (c.need - ec) / 4000); }
  const dg = gateIn(to);
  if (dg && dg !== v) { // arrivée juste à côté de la porte de destination (même orbite, 2 km derrière)
    const s = stateAt(dg, t), sp = Math.hypot(s[2], s[3]) || 1, back = 2000;
    Object.assign(v, { body: dg.body, pl: dg.pl, x: s[0] - s[2] / sp * back, y: s[1] - s[3] / sp * back, vx: s[2], vy: s[3], t0: t, node: null, w: 0 });
  } else { // arrivée sur une orbite circulaire juste derrière le monde d'accueil, hors de sa sphère d'influence
    const near = BODIES[JUMP_HOME[to]], P = bodyAbs(near, t), th = Math.atan2(P.y, P.x) - 0.07, r = near.orbitR * 1.06, sp = Math.sqrt(S.mu / r);
    Object.assign(v, { body: to, pl: null, x: r * Math.cos(th), y: r * Math.sin(th), vx: -sp * Math.sin(th), vy: sp * Math.cos(th), t0: t, node: null, w: 0 }); }
  if (!c.gate) v.jumpT = t + 2 * DAY;
  if (v.ap) v.ap = null; RT.warp = 0; RT.warpTo = null; RT.pred = null; RT.debris.length = 0; RT.jumpTo = null;
  RT.ev.push({ type: 'jump', body: v.body, x: v.x, y: v.y }); visit(v, v.body, 'soi');
  const msg = '🌀 ' + v.name + (c.gate ? ' a traversé la porte vers ' : ' a sauté vers ') + JUMP_NAME[to] + ' !'; note(msg, true); logEvent(msg);
  if (c.gate) completeMission('gateJump');
  completeMission(to === 'astree' ? 'jump1' : to === 'ondine' ? 'ondine' : to === 'rubis' ? 'rubis' : 'jumpHome'); void from; if (typeof onWarpChange === 'function') onWarpChange(); return true;
}
