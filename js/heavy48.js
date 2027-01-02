/* ==========================================================================
   v48 — B. LANCEUR LOURD À TROIS CORPS
   Deux premiers étages complets fixés aux flancs du corps central. Le corps
   central réduit sa poussée après le décollage ; les deux boosters vident leurs
   réservoirs, gardent une réserve, se séparent ensemble et reviennent se poser
   côte à côte à quelques secondes d'intervalle. Le corps central, bien plus
   rapide, ne peut revenir que sur la barge.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined' || !window.FX46) return;
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), cl01 = x => cl(x, 0, 1), UI = typeof UIP !== 'undefined' ? UIP : {}, T = THREE;
  const say = (t, o) => { try { window.VO46 && VO46.say(t, o); } catch (e) { } };
  const SIDE = [{ id: 'fairing' }, { id: 'tankL' }, { id: 'tankL' }, { id: 'tankL', rad: [{ id: 'legs', n: 4, a: Math.PI / 4 }] }, { id: 'eFalcon' }], CAP = 6;
  PARTS.sideCore = { id: 'sideCore', name: 'Booster latéral récupérable', cat: 'eng', cost: 5160, m: 2.55, thrust: 215, ispA: 265, ispV: 320, h: 14.05, w: 1.25, shape: 'sideCore', radial: true, prop: 'SC', r: { SC: CAP },
    desc: 'Un premier étage complet fixé au flanc, avec ses pieds et son carburant. Par paire : ils se séparent ensemble et reviennent se poser côte à côte.' };
  if (!PROP_KEYS.includes('SC')) PROP_KEYS.push('SC'); RES_MASS.SC = 1; try { RES_LBL.SC = ['🚀', 'Ergol des boosters', 't']; } catch (e) { }
  { const n = TECH.find(t => t.id === 'heavy') || TECH[TECH.length - 1]; if (n && !n.parts.includes('sideCore')) n.parts.push('sideCore'); }

  /* ---------- modèle 3D : le même assemblage que l'étage libre ---------- */
  GFX.partModel.sideCore = g => { while (g.children.length) g.remove(g.children[0]); const o = GFX.buildVessel(mkParts(JSON.parse(JSON.stringify(SIDE))), { noFx: true }), H = o.userData.gm.H, e = o.userData.engines[0]; for (const d of o.userData.deps) if (d.kind === 'leg') d.piv.rotation.z = 2.75; // pieds repliés
    const nz = (e && e.nozzle) || { y: -0.7, r: 0.5 }, fins = FX46.finGroup(1.25 * 0.92); fins.position.y = -FX46.finY(SIDE); o.userData.inner.add(fins); o.userData.inner.position.y = H / 2; o.userData = { inner: o.userData.inner }; o.position.x = 0.625; g.add(o); g.userData.nozzle = { y: -H / 2 + 0.7 + nz.y, r: nz.r, x: 0.625 + 0.14 }; };

  /* ---------- repérage ---------- */
  function sides(v) { const L = []; if (!v || v.kind !== 'ship' || !v.parts) return L; for (const i of sectionsOf(v.parts)[0]) (v.parts[i].rad || []).forEach((g, j) => { if (g.id === 'sideCore') L.push({ i, j, g }); }); return L; }
  // réserve de retour par booster : annuler la vitesse horizontale, revenir, freiner et se poser
  function reserve(v) { const S = sides(v); if (!S.length) return null; const g = S[0].g, per = g.r.SC / g.n, b = BODIES.terra, r = Math.hypot(v.x, v.y), vh = Math.abs((v.vx * -v.y + v.vy * v.x) / r), dry = 2.55, ve = 320 * 9.81; const want = dry * (Math.exp((2 * vh + 650) / ve) - 1), res = cl(want, 0.05 * CAP, 0.3 * CAP); void b; return { per, res, frac: per / CAP, ok: per <= res, vh }; }

  /* ---------- séparation des deux boosters ---------- */
  function sideSep(v, why) { const S = sides(v); if (!S.length) return false; const gm = geom(v.parts), dx = Math.cos(v.a), dy = Math.sin(v.a), sx = -dy, sy = dx, air = !v.landed && v.ignited; const jobs = [];
    for (const { i, g } of S) { const p = v.parts[i], off = PARTS[p.id].w / 2 + 0.14 + 0.625, yc = gm.tops[i] + PARTS[p.id].h / 2 - (g.y || 0), per = g.r.SC / g.n; for (let k = 0; k < g.n; k++) jobs.push({ sg: k % 2 ? -1 : 1, off, yc, per, k, sn: (g.sns || [])[k], so: g.so }); p.rad.splice(p.rad.indexOf(g), 1); }
    if (RT.warp > PHYS_MAX) setWarp(0, true); const made = [];
    for (const q of jobs) { const parts = mkParts(JSON.parse(JSON.stringify(SIDE))); for (const p of parts) if (p.r && p.r.LF != null) p.r.LF = Math.max(0.01, q.per / 3); if (q.sn) { const u = window.FLT49 && FLT49.unit(q.sn); for (const p of parts) { p.sn = q.sn; p.so = u ? u.so : q.so; p.fl = u ? u.fl : 0; } } const gd = geom(parts), along = gm.comT - (q.yc - gd.H / 2 + gd.comT), x = v.x + dx * along + sx * q.off * q.sg, y = v.y + dy * along + sy * q.off * q.sg;
      const d = { parts, x, y, vx: v.vx + sx * 3.5 * q.sg - dx * 1.2, vy: v.vy + sy * 3.5 * q.sg - dy * 1.2, a: v.a + 0.03 * q.sg, w: 0.05 * q.sg, life: 90, body: v.body }; RT.debris.push(d); made.push({ d, q }); for (const e of [gd.H * 0.42, -gd.H * 0.42]) RT.ev.push({ type: 'puff', body: v.body, x: x + dx * e - sx * 0.6 * q.sg, y: y + dy * e - sy * 0.6 * q.sg, vx: v.vx, vy: v.vy }); }
    for (const s of secEngines(v.parts, sectionsOf(v.parts)[0])) delete s.tl; v.hv48 = 1; try { Snd.clack(); Snd.burst(0.9, 0.5, 500); } catch (e) { }
    // récupération : les deux reviennent si la réserve suffit
    const R = Math.hypot(v.x, v.y), vh = Math.abs((v.vx * -v.y + v.vy * v.x) / R), per = jobs[0].per, dv = 320 * 9.81 * Math.log((2.55 + per) / 2.55), back = v.body === 'terra' && air && per > 0.05 * CAP && dv > vh * 1.5 + 250 && v.id === U().active;
    if (v.body === 'terra' && air) { if (back) { const val = PARTS.sideCore.cost, ret = Math.round(val * 0.88); G.recovQ = G.recovQ || []; made.forEach((m, i) => G.recovQ.push({ t: U().t + 480 + i * 3, val: ret, name: v.name + ' (booster ' + (i ? 'droit' : 'gauche') + ')', how: 'au moteur', u49: window.FLT49 ? FLT49.tagSide(m.q.sn, Math.hypot(v.vx, v.vy)) : undefined })); let lead = null; made.slice(0, 2).forEach((m, i) => { const B = FX46.bStart(m.d, v, 'au moteur', i ? { mode: 'rtls', side: 1, px: FX46.PAD2.px, pz: FX46.PAD2.pz, lag: 1.3, quiet: 1 } : { mode: 'rtls', side: -1 }); B.name = v.name + ' (booster ' + (i ? 'droit' : 'gauche') + ')'; if (i) { lead.twin = B; B.lead = lead; } else lead = B; }); FX46.PIP.pair = true; note('♻ Les deux boosters reviennent ensemble : ' + (window.FLT49 ? FLT49.txt(ret * made.length, '8 min') : '~' + money(ret * made.length) + ' récupérés dans 8 min') + '.'); }
      else note('🚀 Boosters latéraux largués, sans assez de carburant pour revenir' + (why === 'vide' ? ' : ils étaient vides.' : '.')); if (!G.barge) v.noRet48 = 1; }
    try { if (window.CINE46 && v.id === U().active) { for (const m of made) CINE46.REC.sep(v, m.d); CINE46.mark('sepL', 'Boosters latéraux largués', 'Séparation des deux boosters latéraux confirmée.', { urgent: true }); } } catch (e) { console.error(e); }
    try { window.FX45 && FX45.kick && FX45.kick(0.5); } catch (e) { } save(); return true; }

  try { const _sp = stagePlan; stagePlan = function (v) { const L = _sp.apply(this, arguments); if (v && v.ignited && sides(v).length) L.unshift({ t: 'side', label: '✂ Boosters latéraux' }); return L; }; } catch (e) { console.error(e); }
  try { const _ds = doStage; doStage = function (v) { if (v && !v.dead && v.kind === 'ship' && v.ignited && sides(v).length && controllable(v)) { sideSep(v); return; } return _ds.apply(this, arguments); }; } catch (e) { console.error(e); }

  /* ---------- pendant la montée ---------- */
  const H = { t: 0, vid: null, said: 0, low: 0 };
  function step(v) { if (!v || v.kind !== 'ship' || v.dead || !v.ignited) return; const t = U().t; if (Math.abs(t - H.t) < 0.1) return; H.t = t; const S = sides(v); if (!S.length) return; if (H.vid !== v.id) { H.vid = v.id; H.said = 0; H.low = 0; }
    const b = BODIES[v.body], alt = Math.hypot(v.x, v.y) - b.R, R = reserve(v), auto = v.ap || UI.hv48 === 'auto';
    // le corps central réduit sa poussée dès que la tour est dégagée, pour garder son carburant
    const low = !v.landed && alt > 450 && R.per > 0.02; for (const e of secEngines(v.parts, sectionsOf(v.parts)[0])) if (e.id !== 'sideCore' && !PARTS[e.id].r.SF) { if (low) e.tl = 0.55; else delete e.tl; } if (low && !H.low) { H.low = 1; say('Le corps central réduit sa poussée.', { key: 'hvlow', cool: 30000 }); }
    if (v.landed) return; if (R.per <= 1e-4) { sideSep(v, 'vide'); return; }
    if (R.ok && v.body === 'terra' && alt > 6000) { if (auto) { sideSep(v, 'auto'); return; } if (!H.said) { H.said = 1; say('Réserve des boosters atteinte. Sépare les deux boosters maintenant.', { key: 'hvres', cool: 30000, urgent: true }); toast('♻ <b>Sépare les boosters</b> (bouton d\'étage) pour qu\'ils puissent revenir se poser.', true); } } }
  try { const _ff = flightFrame; flightFrame = function () { const r = _ff.apply(this, arguments); try { if (!(window.BP47 && BP47.BP.on) && !(window.CINE46 && CINE46.FILM.on)) step(activeV()); } catch (e) { console.error(e); } return r; }; } catch (e) { }

  /* ---------- modèle de fusée ---------- */
  try { const S2 = (id, rad) => rad ? { id, rad } : { id }; if (!TEMPLATES.some(t => t.name === 'Faucon lourd')) { const i = TEMPLATES.findIndex(t => t.name === 'Faucon à la tour'); TEMPLATES.splice(i >= 0 ? i + 1 : TEMPLATES.length, 0, { name: 'Faucon lourd', note: 'Trois corps : les deux boosters latéraux reviennent se poser côte à côte. Avec la barge, le corps central est récupéré aussi. Il lui reste environ 1 900 m/s une fois en orbite.',
      parts: [S2('chute'), S2('capsule1', [{ id: 'expTemp', n: 1 }, { id: 'solar', n: 2 }]), S2('shield'), S2('decoupler'), S2('tankL'), S2('eVac'), S2('decoupler'), S2('tankL'), S2('tankL'), S2('eFalcon'), S2('decoupler'), S2('tankL'), S2('tankL', [{ id: 'sideCore', n: 2 }]), S2('tankL', [{ id: 'legs', n: 4, a: Math.PI / 4 }]), S2('eFalcon')] }); } } catch (e) { console.error(e); }

  window.HV48 = { sides, sideSep, reserve, step, SIDE, CAP }; void T; void cl01;
})();
