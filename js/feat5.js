/* ================= v31 : pilotage avancé, science, gestion, immersion, partage ================= */
(function () {
  'use strict';
  const fx = (n, d) => Number(n).toFixed(d == null ? 0 : d);

  /* ---------- A1. Aller-retour : un seul ordre, pause sur place, expériences automatiques, puis retour ---------- */
  function autoExps(v) { let n = 0; try { for (const it of availableExps(v)) { if (!it.s || it.why || (it.src && it.src.used)) continue; if (EXPS[it.exp] && EXPS[it.exp].kind === 'crew' && !v.crew.length) continue; if (!runExp(v, it)) n++; } } catch (e) { } return n; }
  STEP.wait = function (v, st) {
    const t = U().t; if (!st.until) { st.until = t + (st.days || 0.5) * DAY; const n = autoExps(v); note('🧭 Escale : ' + (n ? n + ' expérience' + (n > 1 ? 's' : '') + ' lancée' + (n > 1 ? 's' : '') + ', ' : '') + 'départ du retour dans ' + fmtT(st.until - t) + '.', true); }
    v.throttle = 0; if (t >= st.until) { setWarp(0, true); return true; } apWarpTo(st.until); return false; };
  const _apDone = apDone;
  apDone = function (v) { const g = v.ap && v.ap.goal; _apDone(v); if (!g || !g.then || v.dead) return;
    const err = apStart(v, g.then); if (err) { note('🧭 Retour impossible : ' + err, true); return; }
    v.ap.steps.unshift({ k: 'wait', days: g.stay || 0.5 }); note('🧭 Mission aller-retour : ' + g.then.label + ' après l\'escale.', true); };

  /* ---------- A2. Assistance gravitationnelle par une géante ---------- */
  const _apBuild = apBuild;
  apBuild = function (v, goal) {
    if (!goal.via || v.body === goal.via || v.body === goal.body) return _apBuild(v, goal);
    const S = _apBuild(v, { type: 'orbit', body: goal.via, label: '' }), i = S.findIndex(s => s.k === 'interp' && s.to === goal.via);
    if (i < 0) return _apBuild(v, Object.assign({}, goal, { via: null }));
    const out = S.slice(0, i + 1); out[i].flyby = true; const Q = BODIES[goal.body];
    out.push({ k: 'flyby', via: goal.via, to: goal.body }, { k: 'capture', at: goal.body }, { k: 'setAlt', alt: goal.alt || lowAlt(Q), at: goal.body });
    return out;
  };
  // planificateur à deux branches : départ → géante (Lambert) puis géante → cible (Lambert), survol presque gratuit
  function planGA(v, P, J, Q, H, t, force) {
    const r0 = P.R + lowAlt(P), rq = Q.R + lowAlt(Q), dvE = x => Math.sqrt(x * x + 2 * P.mu / r0) - Math.sqrt(P.mu / r0), dvC = x => Math.sqrt(x * x + 2 * Q.mu / rq) - Math.sqrt(Q.mu / rq);
    const h1 = Math.PI * Math.sqrt(((P.orbitR + J.orbitR) / 2) ** 3 / H.mu), h2 = Math.PI * Math.sqrt(((J.orbitR + Q.orbitR) / 2) ** 3 / H.mu), hD = Math.PI * Math.sqrt(((P.orbitR + Q.orbitR) / 2) ** 3 / H.mu);
    const aT = (P.orbitR + Q.orbitR) / 2, hoh = dvE(Math.abs(Math.sqrt(H.mu * (2 / P.orbitR - 1 / aT)) - P.omega * P.orbitR)) + dvC(Math.abs(Math.sqrt(H.mu * (2 / Q.orbitR - 1 / aT)) - Q.omega * Q.orbitR));
    const pa0 = bodyAbs(P, t), qa0 = bodyAbs(Q, t), rate = Q.omega - P.omega, syn = TAU / Math.abs(rate), need = Math.PI - Q.omega * hD, phi0 = angN(Math.atan2(qa0.y, qa0.x) - Math.atan2(pa0.y, pa0.x)), wait = ((angN(need - phi0) / rate) % syn + syn) % syn;
    const directArrReal = t + wait + hD, directArr = (window.__gaForce || force) ? t + 20 * 365 * DAY : directArrReal; let avail = 0; try { avail = stageStats(v.parts, 0).reduce((a, x) => a + x.dv, 0); } catch (e) { }
    const budget = Math.max(hoh * 1.05, avail * 0.8), H0 = bodyAbs(H, t), rpMin = J.R + (J.atmo || 0) + lowAlt(J) * 0.5; let best = null;
    const hor = force ? 10 * 365 * DAY : Math.min(directArr - t - h1 * 0.4, 3.2 * 365 * DAY), stepD = force ? 6 * DAY : 3 * DAY;
    for (let d = DAY; d <= hor; d += stepD) { const tD = t + d, pa = bodyAbs(P, tD);
      for (let i = 0; i <= 8; i++) { const tof1 = h1 * (0.45 + i * 0.1), t1 = tD + tof1, ja = bodyAbs(J, t1), L1 = lambert2([pa.x - H0.x, pa.y - H0.y], [ja.x - H0.x, ja.y - H0.y], tof1, H.mu); if (!L1) continue;
        const vi = [L1.v1[0] - pa.vx, L1.v1[1] - pa.vy], e1 = dvE(Math.hypot(vi[0], vi[1])); if (e1 > budget) continue; const vin = [L1.v2[0] - ja.vx, L1.v2[1] - ja.vy], mIn = Math.hypot(vin[0], vin[1]);
        for (let k = 0; k <= 8; k++) { const tof2 = h2 * (0.35 + k * 0.1), t2 = t1 + tof2; if (t2 >= (best ? best.t2 : directArr)) continue; const qa = bodyAbs(Q, t2), L2 = lambert2([ja.x - H0.x, ja.y - H0.y], [qa.x - H0.x, qa.y - H0.y], tof2, H.mu); if (!L2) continue;
          const vout = [L2.v1[0] - ja.vx, L2.v1[1] - ja.vy], mOut = Math.hypot(vout[0], vout[1]), dl = Math.acos(Math.max(-1, Math.min(1, (vin[0] * vout[0] + vin[1] * vout[1]) / (mIn * mOut || 1)))), vm = (mIn + mOut) / 2, ecc = 1 + rpMin * vm * vm / J.mu, dmax = 2 * Math.asin(1 / ecc);
          const fly = Math.abs(mOut - mIn) + (dl > dmax ? (dl - dmax) * vm : 0), vq = [L2.v2[0] - qa.vx, L2.v2[1] - qa.vy], tot = e1 + fly + dvC(Math.hypot(vq[0], vq[1]));
          if (tot > budget) continue; best = { tD, t1, t2, tof1, vinf: vi, tot, fly }; } } }
    return best ? Object.assign(best, { directArr: directArrReal, hoh }) : null;
  }
  window.planGAFor = function (v, qid, force) { const J = BODIES.jovis, Q = BODIES[qid]; let P = BODIES[v.body]; if (v.body !== 'terra' && P.parent !== J.parent) P = BODIES.terra; return planGA(v, P, J, Q, BODIES[J.parent], U().t, force); };
  const _interp = STEP.interp;
  STEP.interp = function (v, st) {
    if (st.flyby && !st.tw && !st.gaDone) { st.gaDone = true; const t = U().t, P = BODIES[v.body], J = BODIES[st.to], fb = v.ap.steps.find(x => x.k === 'flyby'), Q = fb && BODIES[fb.to], H = BODIES[P.parent];
      const pl = Q && planGA(v, P, J, Q, H, t, !!v.ap.goal.gaWait);
      if (!pl) { note('🧭 Pas d\'alignement favorable avec ' + J.name + ' : trajet direct vers ' + (Q ? Q.name : 'la cible') + '.', true); const g = Object.assign({}, v.ap.goal, { via: null }); v.ap.goal = g; v.ap.steps = _apBuild(v, g); return false; }
      st.tw = st.tw0 = pl.tD; st.vinfV = pl.vinf; st.tof = pl.tof1; st.fast = pl; v.ap.ga = { t1: pl.t1, t2: pl.t2 };
      note('🪐 Assistance gravitationnelle : départ dans ' + fmtT(pl.tD - t) + ', survol de ' + J.name + ', arrivée à ' + Q.name + ' dans ' + fmtT(pl.t2 - t) + ' (trajet direct : ' + fmtT(pl.directArr - t) + ').', true); }
    return _interp.call(this, v, st);
  };
  STEP.flyby = function (v, st) {
    const t = U().t, Q = BODIES[st.to];
    if (v.body === st.to) { setWarp(0, true); return true; }
    if (v.node) { if (apExec(v)) st.coast = true; return false; }
    if (st.coast || v.body !== st.via) { st.coast = true;
      if (v.body === st.via) { const J = BODIES[st.via], el = apEl(v); if (el.rp < J.R + (J.atmo || 0) + 2000 || (st.tC = (st.tC || t)) && t - st.tC > 400 * DAY) { note('🧭 Survol trop bas : capture autour de ' + J.name + ' puis transfert classique.', true); v.node = null; v.ap.steps.splice(0, 1, { k: 'capture', at: J.id }, { k: 'interp', to: Q.id }); return false; } }
      if (v.body === Q.parent && (st.mid || 0) < 3 && t > (st.tExit || (st.tExit = t)) + (3 + 15 * (st.mid || 0)) * DAY) { st.mid = (st.mid || 0) + 1; midCourse(v, st.to, arrivePe(Q, v)); if (v.node) return false; }
      apWarpTo(t + 1e9); return false; }
    // dans la sphère de la géante : on cherche la petite poussée qui transforme le survol en trajectoire vers la cible
    const b = BODIES[v.body], tn = t + 120, s1 = kepler(...stateAt(v, t), 120, b.mu), pr = proRad(s1), peT = arrivePe(Q, v);
    const evalP = (p, r) => { const s2 = [s1[0], s1[1], s1[2] + pr.px * p + pr.rx * r, s1[3] + pr.py * p + pr.ry * r], sg = predictChain(s2, b.id, tn, { maxSeg: 4, target: Q.id });
      if (sg[0] && sg[0].impact) return { sc: 1e14 }; const q = sg.find(x => x.body === Q.id); if (!q) return { sc: 1e12 + (((sg.find(x => x.closest) || {}).closest || { d: 1e13 }).d) };
      const ga = v.ap.ga; return { sc: (ga ? Math.abs(q.t0 - ga.t2) / DAY * 3e4 : (q.t0 - t) / DAY * 2e4) + Math.abs(q.el.rp - Q.R - peT) * 0.05 + (q.impact ? 1e7 : 0) + Math.hypot(p, r) * 800, q }; };
    let best = Object.assign({ p: 0, r: 0 }, evalP(0, 0));
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const p = i * 100, r = j * 100, e = evalP(p, r); if (e.sc < best.sc) best = Object.assign({ p, r }, e); }
    for (const stp of [25, 6]) { const c = { p: best.p, r: best.r }; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const p = c.p + i * stp, r = c.r + j * stp, e = evalP(p, r); if (e.sc < best.sc) best = Object.assign({ p, r }, e); } }
    if (!best.q || Math.hypot(best.p, best.r) > 450) { note('🧭 Assistance gravitationnelle impossible maintenant : transfert classique depuis ' + b.name + '.', true); v.ap.steps.splice(0, 1, { k: 'capture', at: b.id }, { k: 'interp', to: Q.id }); return false; }
    note('🪐 Assistance gravitationnelle par ' + b.name + ' : arrivée à ' + Q.name + ' dans ' + fmtT(best.q.t0 - t) + ' (' + fx(Math.hypot(best.p, best.r)) + ' m/s).', true);
    if (best.p || best.r) setNode(v, tn, best.p, best.r); st.coast = true; G.stats = G.stats || {}; G.stats.flyby = (G.stats.flyby || 0) + 1; return false;
  };

  /* ---------- A3. Atterrissage de précision : choisir un biome ---------- */
  const TERRA_B = ['Centre spatial', 'Océans', 'Plaines', 'Collines', 'Montagnes'];
  function biomeSpots(b) { const N = 720, lab = []; for (let k = 0; k < N; k++) { let nm = null; try { nm = biomeOf(b, k / N * TAU, null); } catch (e) { } lab.push(nm); }
    const runs = {}; let k = 0; while (k < N) { const nm = lab[k]; let j = k; while (j + 1 < N && lab[j + 1] === nm) j++; if (nm && nm !== 'Océans' && (!runs[nm] || j - k > runs[nm].len)) runs[nm] = { len: j - k, th: ((k + j) / 2) / N * TAU }; k = j + 1; }
    return runs; }
  window.biomeSpots = biomeSpots;
  window.apExtraOpts = function (v) {
    const out = [], here = v.body, SYS = vSys(v), B = BODIES[here];
    const landable = id => { const b = BODIES[id]; return b && b.type !== 'star' && b.type !== 'gas' && b.sys === SYS; };
    // aller-retour depuis Terra (ou l'astre actuel) vers chaque astre
    for (const id of BODY_ORDER) { const b = BODIES[id]; if (!b || b.type === 'star' || b.sys !== SYS || id === 'terra' || id === here) continue;
      const land = b.type !== 'gas'; out.push({ g: '🔁 Aller-retour (un seul ordre)', label: (land ? 'Se poser sur ' : 'Orbiter ') + b.name + ', escale, puis retour sur Terra', rt: true,
        goal: { type: land ? 'land' : 'orbit', body: id, label: (land ? 'posé sur ' : 'orbite de ') + b.name, stay: 0.5, then: { type: 'land', body: 'terra', label: 'retour et atterrissage sur Terra' } } }); }
    // biomes : astre actuel, son parent et ses lunes
    const near = [here, B.parent, ...(B.children || [])].filter((x, i, a) => x && a.indexOf(x) === i && landable(x));
    for (const id of near) { const b = BODIES[id], sp = biomeSpots(b); for (const nm in sp) out.push({ g: '🎯 Atterrissage de précision', label: b.name + ' · ' + nm,
      goal: { type: 'land', body: id, near: { body: id, th: sp[nm].th, name: nm }, label: 'posé ' + (nm === 'Centre spatial' ? 'au Centre spatial' : 'en ' + nm + ' (' + b.name + ')') } }); }
    // assistance gravitationnelle par Jovis vers les planètes lointaines
    const J = BODIES.jovis; if (J && J.sys === SYS && here !== 'jovis') for (const id of BODY_ORDER) { const b = BODIES[id]; if (!b || b.parent !== J.parent || b.orbitR <= J.orbitR * 1.2 || b.sys !== SYS) continue;
      out.push({ g: '🪐 Assistance gravitationnelle', label: 'Orbite de ' + b.name + ' par Jovis, si c\'est plus rapide que le direct', ga: true, goal: { type: 'orbit', body: id, via: 'jovis', label: 'orbite de ' + b.name + ' (via Jovis)' } });
      out.push({ g: '🪐 Assistance gravitationnelle', label: 'Orbite de ' + b.name + ' : attendre la meilleure fenêtre Jovis (jusqu\'à 10 ans)', ga: true, goal: { type: 'orbit', body: id, via: 'jovis', gaWait: true, label: 'orbite de ' + b.name + ' (fenêtre Jovis)' } }); }
    return out;
  };
  window.apExtraEst = function (v, o, base) {
    if (o.rt) { try { const f = Object.assign({}, v, { body: o.goal.body, landed: o.goal.type === 'land', ap: null }); return base + apEstimate(f, _apBuild(f, o.goal.then)); } catch (e) { return base * 2; } }
    if (o.ga) { try { const d = apEstimate(v, _apBuild(v, { type: 'orbit', body: o.goal.body })); return d * 0.85; } catch (e) { return base; } }
    return base;
  };

  /* ---------- B1. Nouvelles technologies scientifiques ---------- */
  TECH.push(
    { id: 'sciComms', name: 'Transmission à haut débit', col: 8, row: 8, cost: 450, req: ['sciInst2'], parts: [], desc: 'Les données transmises valent 40 % de plus (jusqu\'à 100 % de leur valeur).' },
    { id: 'sciRecover', name: 'Méthodes d\'analyse', col: 9, row: 8, cost: 650, req: ['sciComms'], parts: [], desc: '+20 % de science pour toutes les expériences.' },
    { id: 'sciRover', name: 'Rovers autonomes', col: 10, row: 8, cost: 800, req: ['sciRecover'], parts: [], desc: 'Un rover (sonde + roues) explore seul les biomes, lance ses expériences et transmet.' },
    { id: 'sciLabs2', name: 'Laboratoires automatisés', col: 9, row: 4, cost: 1100, req: ['sciStation'], parts: [], desc: 'Les laboratoires produisent 50 % de science en plus.' });
  for (const T of TECH.slice(-4)) if (!T.parts.length) T.parts = [];
  const _transmit = transmit;
  transmit = function (v, d) { if (G.tech.sciComms && d && d.tx < 1 && !d._hx) { d.tx = Math.min(1, d.tx * 1.4); d._hx = 1; } return _transmit(v, d); };
  const _sciBonus = sciBonus;
  sciBonus = function (v) { return _sciBonus(v) * (G.tech.sciRecover ? 1.2 : 1); };
  const _labResearch = labResearch;
  labResearch = function (v, dt) { const b0 = v.labSci || 0; _labResearch(v, dt); if (!G.tech.sciLabs2 || v.kind !== 'ship') return; const g = (v.labSci || 0) - b0; if (g > 0) { const x = Math.min(v.labPts || 0, g * 0.5); v.labPts = (v.labPts || 0) - x; v.labSci += x + (v.labPts <= 0 ? 0 : 0); } };

  /* ---------- B2. Carte des biomes ---------- */
  function bodyBiomes(b) { if (b.id === 'terra') return TERRA_B; return b.biomes ? b.biomes.slice() : []; }
  function cellDone(bid, sit, biome) { let n = 0, tot = 0; for (const e in EXPS) { const E = EXPS[e]; if (!E.sits || !E.sits.includes(sit)) continue; if (biome && !(E.biome || []).includes(sit)) continue; tot++;
      let f = 0; for (const k in G.subjects) { if (k.split('#')[0] === e + '@' + bid + '.' + sit + (biome ? '.' + biome : '')) f = Math.max(f, G.subjects[k]); } if (f > 0.3) n++; } return { n, tot }; }
  window.openBiomeMap = function () {
    const v = activeV(), SYS = v ? vSys(v) : BODIES.terra.sys; let h = '<p class="muted" style="font-size:12px">Chaque case : expériences déjà faites / possibles. Les biomes ne comptent qu\'au sol et en vol bas. Vert = presque complet.</p>';
    for (const id of BODY_ORDER) { const b = BODIES[id]; if (!b || b.type === 'star' || b.sys !== SYS || !b.sci) continue; if (id !== 'terra' && Object.keys(G.subjects).every(k => !k.includes('@' + id + '.'))) { h += `<div class="sec">${esc(b.name)} <small class="muted">· jamais exploré</small></div>`; continue; }
      h += `<div class="sec">${esc(b.name)}</div><div style="overflow-x:auto"><table style="font-size:11px;border-collapse:collapse;width:100%">`;
      const sits = Object.keys(b.sci), bi = bodyBiomes(b);
      for (const s of sits) { const withB = ['sol', 'basse', 'eau'].includes(s) && bi.length; const cells = withB ? bi.map(x => ({ nm: x, c: cellDone(id, s, x) })) : [{ nm: '', c: cellDone(id, s, null) }];
        h += `<tr><td style="padding:3px 6px;white-space:nowrap;color:var(--muted)">${SITS[s] || s}</td><td style="padding:3px">` + cells.map(x => { const r = x.c.tot ? x.c.n / x.c.tot : 0, col = r >= 0.8 ? '#2f9e5b' : r > 0 ? '#c9a13a' : '#3a4256';
          return `<span style="display:inline-block;margin:2px;padding:3px 6px;border-radius:6px;background:${col};color:#fff">${x.nm ? esc(x.nm) + ' ' : ''}<b>${x.c.n}/${x.c.tot}</b></span>`; }).join('') + '</td></tr>'; }
      h += '</table></div>'; }
    sheet('🗺 Carte des biomes', h);
  };

  /* ---------- B3. Rovers autonomes ---------- */
  function isRover(v) { if (!v || v.kind !== 'ship' || !v.landed) return false; let w = 0; forEachInst(v.parts, (p, d) => { if (d.wheel && d.shape === 'wheel') w += p.n || 1; }); return w >= 2 && controllable(v); }
  window.isRover = isRover;
  window.toggleAutoRover = function (v) { if (!G.tech.sciRover && !sandbox()) { toast('Recherche « Rovers autonomes » nécessaire (arbre technologique).'); return; } if (!isRover(v)) { toast('Il faut un rover posé : sonde ou équipage, et au moins deux roues.'); return; }
    v.autoRover = !v.autoRover; v.roverDir = v.roverDir || 1; v.roverNext = U().t; toast(v.autoRover ? '🤖 ' + v.name + ' explore seul (quand tu n\'es pas à son bord).' : '🤖 Exploration automatique arrêtée.'); save(); };
  function roverStep(v) {
    const t = U().t; if (t < (v.roverNext || 0)) return; v.roverNext = t + 0.2 * DAY;
    if (resTotal(v, 'EC') < 5) return; resDraw(v, 'EC', 3);
    const b = BODIES[v.body], th0 = Math.atan2(v.y, v.x), step = 4000 / b.R; let th = th0 + v.roverDir * step, S = surfaceAt(b, th, v.pl);
    if (S.water) { v.roverDir = -v.roverDir; th = th0 + v.roverDir * step; S = surfaceAt(b, th, v.pl); if (S.water) return; }
    const r = S.r + 1.2; v.x = Math.cos(th) * r; v.y = Math.sin(th) * r; v.vx = 0; v.vy = 0; v.roverKm = (v.roverKm || 0) + 4;
    const n = autoExps(v); let sent = 0; if (v.signal) for (const d of v.data.slice()) { const g = transmit(v, d); if (typeof g === 'number') sent += g; }
    if (n) logEvent('🤖 ' + v.name + ' : ' + n + ' mesure' + (n > 1 ? 's' : '') + ' en ' + (biomeOf(b, th, v.pl) || b.name) + (sent > 0.1 ? ' · +' + fx(sent, 1) + ' 🔬' : ''));
    if (n && sent > 0.1) note('🤖 ' + v.name + ' : +' + fx(sent, 1) + ' 🔬 (' + (biomeOf(b, th, v.pl) || b.name) + ')');
    // les expériences déjà utilisées sont réinitialisées après transmission
    if (sent > 0) try { resetExps(v); } catch (e) { }
  }
  setInterval(() => { try { if (!G || !U()) return; for (const v of U().vessels) if (v.autoRover && !v.dead && v.id !== U().active && isRover(v)) roverStep(v); } catch (e) { } }, 1500);
})();

/* ---------- C. Gestion : tableau des missions, cargos automatiques, guidage d'amarrage, portée au hangar ---------- */
(function () {
  'use strict';
  const fx = (n, d) => Number(n).toFixed(d == null ? 0 : d);
  function events() { const t = U().t, E = [];
    for (const v of U().vessels) { if (v.dead) continue;
      if (v.ap) { const st = v.ap.steps[0] || {}; const tt = st.until || v.ap.wait || st.tw; if (tt && tt > t) E.push({ t: tt, v, txt: (st.k === 'wait' ? 'fin d\'escale' : 'départ') + ' · ' + v.ap.goal.label }); else E.push({ t: null, v, txt: 'en route · ' + v.ap.goal.label + ' (' + (st.k || '') + ')' }); }
      if (v.node && v.node.t > t) E.push({ t: v.node.t, v, txt: 'manœuvre prévue' });
      for (const r of v.runs || []) if (r.end > t) E.push({ t: r.end, v, txt: 'fin d\'expérience · ' + r.title }); }
    for (const R of G.routes || []) { const to = vById(R.to); if (to && R.next > t) E.push({ t: R.next, v: to, txt: '🚚 livraison ' + R.res + (R.err ? ' (⚠ ' + R.err + ')' : '') }); }
    return E; }
  function warpTo(tt) { RT.warpUntil = tt; toast('⏩ Avance rapide jusqu\'à l\'événement (' + fmtT(tt - U().t) + ').'); }
  setInterval(() => { try { if (!RT.warpUntil) return; if (typeof screen !== 'undefined' && screen !== 'track' && screen !== 'flight') { RT.warpUntil = 0; return; } if (apWarpTo(RT.warpUntil - 5)) { RT.warpUntil = 0; setWarp(0, true); note('⏸ Événement atteint.', true); } if (typeof updateWarpHud === 'function') updateWarpHud(); } catch (e) { RT.warpUntil = 0; } }, 250);
  function autoCargo() { G.routes = G.routes || []; let n = 0;
    for (const v of U().vessels) { if (v.dead || v.kind !== 'ship' || !v.crew.length) continue;
      for (const res of ['LS', 'O2']) { const cap = resCap(v, res); if (cap <= 0 || G.routes.some(R => R.to === v.id && R.res === res)) continue; G.routes.push({ from: 'terra', to: v.id, res, amt: Math.max(1, Math.round(cap * 0.35 * 10) / 10), every: 10, next: U().t + 2 * DAY, auto: true }); n++; } }
    save(); return n; }
  window.openMissionBoard = function () {
    const t = U().t, E = events(), timed = E.filter(e => e.t).sort((a, b) => a.t - b.t), live = E.filter(e => !e.t);
    let h = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><button id="mbNext" class="btn-accent" ${timed.length ? '' : 'disabled'}>⏩ Prochain événement${timed.length ? ' (' + fmtT(timed[0].t - t) + ')' : ''}</button><button id="mbBio">🗺 Carte des biomes</button><button id="mbCargo">🚚 Ravitaillement auto</button><button id="mbGA">🪐 Fenêtres Jovis</button></div>`;
    h += '<div class="sec">À venir</div>' + (timed.length ? timed.slice(0, 25).map((e, i) => `<div class="apg"><div class="grow"><b>${esc(e.v.name)}</b><br><small class="muted">${esc(e.txt)}</small></div><span class="mono" style="font-size:12px">${fmtT(e.t - t)}</span><button data-mw="${i}">⏩</button></div>`).join('') : '<p class="muted">Aucun événement daté.</p>');
    if (live.length) h += '<div class="sec">En vol</div>' + live.map(e => `<div class="apg"><div class="grow"><b>${esc(e.v.name)}</b> · ${esc(BODIES[e.v.body].name)}<br><small class="muted">${esc(e.txt)}</small></div></div>`).join('');
    const rov = U().vessels.filter(v => !v.dead && window.isRover && isRover(v));
    if (rov.length) h += '<div class="sec">🤖 Rovers</div>' + rov.map(v => `<div class="apg"><div class="grow"><b>${esc(v.name)}</b> · ${esc(BODIES[v.body].name)}<br><small class="muted">${v.autoRover ? 'explore seul · ' + fx(v.roverKm || 0) + ' km parcourus' : 'à l\'arrêt'}</small></div><button data-rv="${v.id}" class="${v.autoRover ? '' : 'btn-cyan'}">${v.autoRover ? '⏹ Arrêter' : '🤖 Explorer'}</button></div>`).join('');
    const R = G.routes || []; if (R.length) h += '<div class="sec">🚚 Routes de ravitaillement</div>' + R.map((r, i) => { const to = vById(r.to); return `<div class="apg"><div class="grow"><b>${esc(to ? to.name : '?')}</b> · ${r.amt} ${r.res} / ${r.every} j${r.auto ? ' · auto' : ''}<br><small style="color:${r.err ? 'var(--bad)' : 'var(--muted)'}">${r.err ? '⚠ ' + esc(r.err) : (r.n || 0) + ' livraison(s) · prochaine dans ' + fmtT(Math.max(0, r.next - t))}</small></div><button data-rd="${i}">✕</button></div>`; }).join('');
    sheet('📋 Tableau des missions', h, B => {
      const nb = B.querySelector('#mbNext'); if (nb) nb.onclick = () => { closeSheet(); warpTo(timed[0].t); };
      B.querySelector('#mbBio').onclick = () => openBiomeMap();
      B.querySelector('#mbGA').onclick = () => openGAWindows();
      B.querySelector('#mbCargo').onclick = () => { const n = autoCargo(); toast(n ? '🚚 ' + n + ' route(s) de vivres et d\'oxygène créées vers tes vaisseaux habités.' : 'Tous tes vaisseaux habités sont déjà ravitaillés.'); openMissionBoard(); };
      B.querySelectorAll('[data-mw]').forEach(e => e.onclick = () => { closeSheet(); warpTo(timed[+e.dataset.mw].t); });
      B.querySelectorAll('[data-rv]').forEach(e => e.onclick = () => { toggleAutoRover(vById(+e.dataset.rv)); openMissionBoard(); });
      B.querySelectorAll('[data-rd]').forEach(e => e.onclick = () => { G.routes.splice(+e.dataset.rd, 1); save(); openMissionBoard(); });
    });
  };
  window.openGAWindows = function () { const v = activeV() || { body: 'terra', parts: mkParts([{ id: 'probe2', rad: [] }, { id: 'tankXXL', rad: [] }, { id: 'eVac', rad: [] }]), ap: null }, J = BODIES.jovis, t = U().t; let h = '<p class="muted" style="font-size:12px">Prochaines fenêtres où un survol de Jovis raccourcit le voyage depuis Terra (calcul de trajectoires, quelques secondes). Le pilote auto attend la fenêtre si tu choisis « attendre la meilleure fenêtre Jovis ».</p>';
    for (const id of BODY_ORDER) { const b = BODIES[id]; if (!b || b.parent !== J.parent || b.orbitR <= J.orbitR * 1.2 || b.sys !== J.sys) continue; let pl = null; try { pl = planGAFor(Object.assign({}, v, { body: 'terra' }), id, true); } catch (e) { }
      h += `<div class="apg"><div class="grow"><b>${esc(b.name)}</b><br><small class="muted">${pl ? 'départ dans ' + fmtT(pl.tD - t) + ' · arrivée dans ' + fmtT(pl.t2 - t) + ' · trajet direct : arrivée dans ' + fmtT(pl.directArr - t) + (pl.t2 < pl.directArr ? ' · <b style="color:#5fe08f">plus rapide</b>' : ' · le direct reste plus rapide') : 'aucune fenêtre dans les 10 ans avec ce Δv'}</small></div></div>`; }
    sheet('🪐 Fenêtres d\'assistance gravitationnelle', h); };
  // bouton dans la station de suivi
  { const nb = document.querySelector('#tNet'); if (nb) { const b = document.createElement('button'); b.id = 'tBoard'; b.setAttribute('aria-label', 'Tableau des missions'); b.textContent = '📋'; b.onclick = () => openMissionBoard(); nb.parentNode.insertBefore(b, nb); } }

  /* guidage d'amarrage : panneau de visée quand la cible est à moins de 2 km */
  const dg = document.createElement('div'); dg.id = 'dockGuide'; dg.className = 'hud hidden';
  dg.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top) + 128px);max-width:250px;background:rgba(8,14,28,.78);border:1px solid rgba(120,170,255,.35);border-radius:14px;padding:8px 12px;font-size:12px;color:#dfe8ff;display:flex;gap:10px;align-items:center;pointer-events:none;z-index:6;backdrop-filter:blur(6px)';
  dg.innerHTML = '<svg width="64" height="64" viewBox="-32 -32 64 64"><circle r="30" fill="none" stroke="#5b7bb5" stroke-width="1"/><circle r="15" fill="none" stroke="#5b7bb5" stroke-width="1" stroke-dasharray="2 3"/><line x1="-30" y1="0" x2="30" y2="0" stroke="#34466a"/><line x1="0" y1="-30" x2="0" y2="30" stroke="#34466a"/><circle id="dgDot" r="4" fill="#ffd24a"/></svg><div id="dgTxt"></div>';
  document.body.appendChild(dg);
  setInterval(() => { try {
    const v = typeof activeV === 'function' ? activeV() : null; let show = false;
    if (v && typeof screen !== 'undefined' && screen === 'flight' && !RT.map && v.tgtV && !v.landed) { const tg = vById(v.tgtV); if (tg && !tg.dead && tg.body === v.body) {
      const s2 = stateIn(tg, U().t, v.pl), rx = s2[0] - v.x, ry = s2[1] - v.y, d = Math.hypot(rx, ry);
      if (d < 2000) { show = true; const rvx = s2[2] - v.vx, rvy = s2[3] - v.vy, close = -(rx * rvx + ry * rvy) / (d || 1), fx_ = Math.cos(v.a), fy_ = Math.sin(v.a), fwd = rx * fx_ + ry * fy_, lat = -rx * fy_ + ry * fx_;
        const vLat = -rvx * fy_ + rvy * fx_, want = Math.max(0.2, Math.min(20, d / 50)); let msg, col;
        if (d < 3) { msg = '🔗 Contact imminent'; col = '#5fe08f'; } else if (close > want * 1.4) { msg = '⏬ Freine (' + fx(close, 1) + ' > ' + fx(want, 1) + ' m/s)'; col = '#ff7b6b'; } else if (close < want * 0.4) { msg = '⏩ Avance doucement (vise ' + fx(want, 1) + ' m/s)'; col = '#ffd24a'; } else { msg = '✓ Vitesse d\'approche bonne'; col = '#5fe08f'; }
        let msg2 = ''; if (Math.abs(lat) > Math.max(1.5, d * 0.08)) msg2 = '↔ Décalage ' + fx(Math.abs(lat), 1) + ' m : RCS ' + (lat > 0 ? 'gauche' : 'droite'); else if (Math.abs(vLat) > 0.3) msg2 = '↔ Annule la dérive latérale (' + fx(Math.abs(vLat), 1) + ' m/s)';
        if (fwd < 0) msg2 = '↻ La cible est derrière toi : tourne le vaisseau';
        const sc = 30 / Math.max(5, d * 0.25), dot = dg.querySelector('#dgDot'); dot.setAttribute('cx', Math.max(-28, Math.min(28, lat * sc))); dot.setAttribute('cy', Math.max(-28, Math.min(28, -vLat * 4))); dot.setAttribute('fill', col);
        dg.querySelector('#dgTxt').innerHTML = `<b style="font-size:14px">🎯 ${fmtD(d)}</b> · rapprochement ${fx(close, 2)} m/s<br><span style="color:${col}">${msg}</span>${msg2 ? '<br>' + msg2 : ''}`; } } }
    dg.classList.toggle('hidden', !show);
  } catch (e) { dg.classList.add('hidden'); } }, 200);

  /* portée au hangar : ce que la fusée peut atteindre depuis le pas de tir */
  window.openRange = function () {
    const parts = hParts(); if (!parts.length) { toast('Assemble d\'abord une fusée.'); return; }
    const dv = stageStats(parts, 0).reduce((s, x) => s + x.dv, 0), T = BODIES.terra, f = { body: 'terra', landed: true, parts, crew: [], x: T.R, y: 0, vx: 0, vy: 0, pl: null, kind: 'ship' };
    const est = g => { try { let e = apEstimate(f, apBuild(f, g)); if (g.then) { const f2 = Object.assign({}, f, { body: g.body, landed: g.type === 'land' }); e += apEstimate(f2, apBuild(f2, g.then)); } return e; } catch (e) { return Infinity; } };
    let h = `<p class="muted" style="font-size:12px">Δv total de la fusée (vide) : <b class="mono">${fx(dv)} m/s</b>. Estimation depuis le pas de tir de Terra, avec le pilote auto. Garde 10 à 15 % de marge.</p>`;
    for (const id of BODY_ORDER) { const b = BODIES[id]; if (!b || b.type === 'star' || b.sys !== T.sys) continue; const L = b.type !== 'gas';
      const rows = [['Orbite', { type: 'orbit', body: id }]]; if (L && id !== 'terra') rows.push(['Atterrissage', { type: 'land', body: id }], ['Aller-retour', { type: 'land', body: id, then: { type: 'land', body: 'terra' } }]);
      h += `<div class="apg"><div class="grow"><b>${esc(b.name)}</b><br>` + rows.map(([nm, g]) => { const e = est(g), ok = e <= dv * 0.95, mid = e <= dv; return `<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 7px;border-radius:8px;font-size:11px;background:${ok ? '#235c3c' : mid ? '#6b5520' : '#4a2530'};color:#fff">${ok ? '✓' : mid ? '≈' : '✗'} ${nm} · ${isFinite(e) ? fx(e) : '?'} m/s</span>`; }).join('') + '</div></div>'; }
    sheet('🎯 Portée de la fusée', h);
  };
  const _hr = hangarRefresh;
  hangarRefresh = function () { _hr.apply(this, arguments); try { const S = document.querySelector('#hStats'); if (S && !S.querySelector('.rangeChip')) { const c = document.createElement('button'); c.className = 'chip rangeChip'; c.style.cssText = 'cursor:pointer;border:1px solid rgba(120,170,255,.4)'; c.innerHTML = '<span class="label">Portée</span><b>🎯 Voir</b>'; c.onclick = () => openRange(); S.appendChild(c); } } catch (e) { } };
})();

/* ---------- D. Sons plus riches : grondement grave, vent atmosphérique, craquements de rentrée, quasi-silence dans le vide ---------- */
(function () {
  'use strict';
  const S = Snd; let X = null;
  function build() { if (X || !S.ctx || !S.buf) return; const c = S.ctx, mk = (type, f, q) => { const src = c.createBufferSource(); src.buffer = S.buf; src.loop = true; src.playbackRate.value = 0.6 + Math.random() * 0.5; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (q) fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(c.destination); src.start(0, Math.random()); return { g, fl }; };
    X = { rum: mk('lowpass', 85), wind: mk('bandpass', 520, 0.7), crk: mk('bandpass', 2400, 1.4) }; }
  const _un = S.unlock.bind(S); S.unlock = function () { _un(); try { build(); } catch (e) { } };
  const _en = S.engine.bind(S); let eng = 0, air = false; S.engine = function (v, a) { _en(v, a); eng = v || 0; air = !!a; };
  setInterval(() => { try { if (!X || !S.ctx) return; const t = S.ctx.currentTime, on = G.sound && typeof screen !== 'undefined' && screen === 'flight' && RT.warp <= PHYS_MAX;
    const v = on ? activeV() : null; let wind = 0, crk = 0;
    if (v && !v.dead && !v.landed) { const b = BODIES[v.body], alt = Math.hypot(v.x, v.y) - b.R, sp = Math.hypot(v.vx, v.vy); if (b.atmo && alt < b.atmo) { const k = Math.pow(1 - alt / b.atmo, 3); wind = Math.min(0.32, k * sp / 900 * 0.4); }
      crk = Math.min(0.5, (RT.fluxV || RT.flux || 0) / 0.06 * 0.45) * (0.6 + Math.random() * 0.8); }
    X.rum.g.gain.setTargetAtTime(on ? eng * (air ? 1.7 : 0.22) * (0.85 + Math.random() * 0.3) : 0, t, 0.08);
    X.wind.g.gain.setTargetAtTime(on ? wind : 0, t, 0.3); X.wind.fl.frequency.setTargetAtTime(380 + wind * 1400, t, 0.4);
    X.crk.g.gain.setTargetAtTime(on ? crk : 0, t, 0.05);
  } catch (e) { } }, 120);
})();

/* ---------- E. Agences amies (multijoueur asynchrone par codes) ---------- */
(function () {
  'use strict';
  const enc = o => 'ASTRA1:' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))), dec = s => { s = String(s || '').trim(); const i = s.indexOf('ASTRA1:'); if (i < 0) throw new Error('code'); return JSON.parse(decodeURIComponent(escape(atob(s.slice(i + 7).replace(/\s+/g, ''))))); };
  function myId() { if (!G.agencyId) G.agencyId = Math.random().toString(36).slice(2, 10); return G.agencyId; }
  function myStats() { const bodies = new Set(); for (const k in G.subjects) { const m = k.match(/@([a-z]+)\./); if (m) bodies.add(m[1]); }
    const alive = U().vessels.filter(v => !v.dead && !v.friend);
    return { rec: G.rec || {}, mis: Object.keys(G.missions || {}).length, sub: Object.keys(G.subjects || {}).length, bod: bodies.size, fly: (G.stats && G.stats.flyby) || 0, col: Object.keys(G.col || {}).length, ves: alive.filter(v => v.kind === 'ship' && !isAst(v)).length, crew: (G.crew || []).filter(k => !k.dead).length, days: Math.floor(U().t / DAY), bpm: Math.max(0, ...Object.values((G.bp47 && G.bp47.best) || {})) }; }
  function myCode() { const alive = U().vessels.filter(v => !v.dead && !v.friend);
    const flags = alive.filter(v => v.kind === 'flag').slice(0, 25).map(v => ({ b: v.body, th: +Math.atan2(v.y, v.x).toFixed(4), n: v.name }));
    const st = alive.filter(v => v.kind === 'ship' && !isAst(v) && !v.landed && v.crew.length).slice(0, 12).map(v => { let A = 0; try { A = Math.round(orbitElems(v.x, v.y, v.vx, v.vy, BODIES[v.body].mu).a); } catch (e) { } return { b: v.body, n: v.name, c: v.crew.length, a: A }; });
    const bases = alive.filter(v => v.kind === 'ship' && v.landed && v.crew.length && v.body !== 'terra').slice(0, 12).map(v => ({ b: v.body, th: +Math.atan2(v.y, v.x).toFixed(4), n: v.name, c: v.crew.length }));
    return enc({ id: myId(), name: G.agencyName || 'Programme Astra', s: myStats(), bp: window.RANK48 ? RANK48.scores() : undefined, f: flags, st, ba: bases, t: Date.now() }); }
  function plantFriend(F) { U().vessels = U().vessels.filter(v => v.friend !== F.id); const put = (o, pre) => { const b = BODIES[o.b]; if (!b || b.type === 'gas' || b.type === 'star') return; const s = surfaceAt(b, o.th, null);
      newVessel({ kind: 'flag', name: pre + ' ' + F.name + ' · ' + (o.n || b.name), body: o.b, x: s.r * Math.cos(o.th), y: s.r * Math.sin(o.th), a: o.th, landed: true, flew: true, crew: [], flagBy: F.name, friend: F.id, launchT: -1e15 }); };
    for (const o of F.f || []) put(o, '🚩'); for (const o of F.ba || []) put(o, '🏕');
    (F.st || []).forEach((o, i) => { const b = BODIES[o.b]; if (!b || !(o.a > b.R)) return; const r = o.a, th = (i * 2.1 + F.id.length) % TAU, vc = Math.sqrt(b.mu / r);
      try { newVessel({ kind: 'ship', name: '🛰 ' + F.name + ' · ' + o.n, body: o.b, x: r * Math.cos(th), y: r * Math.sin(th), vx: -vc * Math.sin(th), vy: vc * Math.cos(th), t0: U().t, a: th, parts: mkParts([{ id: 'stationCore', rad: [{ id: 'solarL', n: 2 }] }, { id: 'stationHab', rad: [] }]), crew: [], flew: true, friend: F.id, launchT: -1e15 }); } catch (e) { } }); }
  function redeem(c) { G.giftUsed = G.giftUsed || {}; if (G.giftUsed[c.gid]) return 'Ce cadeau a déjà été reçu.'; if (c.from === myId()) return 'Tu ne peux pas t\'envoyer un cadeau à toi-même.';
    G.giftUsed[c.gid] = 1; const g = c.gift; if (g.funds) G.funds += g.funds; if (g.sci) G.science += g.sci; save(); return null; }
  window.openFriends = function () {
    const F = G.friends || {}, me = myStats(), ids = Object.keys(F);
    const rows = [['Missions accomplies', 'mis'], ['Sujets scientifiques', 'sub'], ['Astres étudiés', 'bod'], ['Assistances gravitationnelles', 'fly'], ['Colonies', 'col'], ['Vaisseaux actifs', 'ves'], ['Astronautes', 'crew'], ['Jours de programme', 'days'], ['Meilleur atterrissage de booster', 'bpm']];
    let h = `<p class="muted" style="font-size:12px">Échange ton <b>code d'agence</b> avec des amis (texto, courriel…). Leurs drapeaux et bases apparaissent dans ta partie (tu peux t'y poser avec le pilote auto) et vos records sont comparés. Aucun serveur : tout passe par le code.</p>
      <div class="apg"><div class="grow"><b>Nom de ton agence</b><br><input id="frName" value="${esc(G.agencyName || 'Programme Astra')}" maxlength="28" style="width:100%;margin-top:4px"></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><button id="frShare" class="btn-accent">📤 Partager mon code</button><button id="frAdd" class="btn-cyan">📥 Ajouter un code</button><button id="frGift">🎁 Envoyer un cadeau</button></div>
      <textarea id="frBox" placeholder="Colle ici le code d'un ami ou un cadeau (ASTRA1:…)" style="width:100%;height:70px;font-size:11px"></textarea>`;
    if (ids.length) { h += '<div class="sec">Classement</div><div style="overflow-x:auto"><table style="width:100%;font-size:12px;border-collapse:collapse"><tr><th style="text-align:left;padding:4px"></th><th style="padding:4px">Toi</th>' + ids.map(i => `<th style="padding:4px">${esc(F[i].name)}</th>`).join('') + '</tr>';
      for (const [nm, k] of rows) { const vals = [me[k] || 0, ...ids.map(i => (F[i].s || {})[k] || 0)], mx = Math.max(...vals); h += `<tr><td style="padding:4px;color:var(--muted)">${nm}</td>` + vals.map(x => `<td style="padding:4px;text-align:center;${x === mx && mx > 0 ? 'color:#ffd24a;font-weight:700' : ''}">${x}${x === mx && mx > 0 ? ' 🏆' : ''}</td>`).join('') + '</tr>'; }
      h += '</table></div><div class="sec">Agences amies</div>' + ids.map(i => { const f = F[i]; return `<div class="apg"><div class="grow"><b>${esc(f.name)}</b><br><small class="muted">${(f.f || []).length} drapeau(x) · ${(f.ba || []).length} base(s) · ${(f.st || []).length} station(s)${(f.st || []).length ? ' : ' + f.st.map(s => esc(s.n) + ' (' + esc((BODIES[s.b] || {}).name || s.b) + ')').join(', ') : ''} · mis à jour ${new Date(f.t).toLocaleDateString('fr-CA')}</small></div><button data-frd="${esc(i)}">✕</button></div>`; }).join(''); }
    sheet('👥 Agences amies', h, B => {
      B.querySelector('#frName').onchange = e => { G.agencyName = e.target.value.trim().slice(0, 28) || 'Programme Astra'; save(); };
      B.querySelector('#frShare').onclick = async () => { const c = myCode(); B.querySelector('#frBox').value = c; try { if (navigator.share) await navigator.share({ title: 'Mon agence spatiale', text: c }); else { await navigator.clipboard.writeText(c); toast('📋 Code copié.'); } } catch (e) { try { await navigator.clipboard.writeText(c); toast('📋 Code copié.'); } catch (e2) { toast('Copie le code dans la boîte.'); } } };
      B.querySelector('#frAdd').onclick = () => { if (window.RANK48 && RANK48.parse(B.querySelector('#frBox').value)) { RANK48.accept(B.querySelector('#frBox').value); return; } let c; try { c = dec(B.querySelector('#frBox').value); } catch (e) { toast('Code invalide.'); return; }
        if (c.gift) { const err = redeem(c); toast(err || ('🎁 Cadeau reçu de ' + esc(c.name || 'une agence') + ' : ' + (c.gift.funds ? c.gift.funds.toLocaleString('fr-CA') + ' $' : '') + (c.gift.sci ? c.gift.sci + ' 🔬' : '') + ' !')); openFriends(); return; }
        if (!c.id || c.id === myId()) { toast('C\'est ton propre code !'); return; } G.friends = G.friends || {}; G.friends[c.id] = c; plantFriend(c); save(); toast('👥 ' + esc(c.name) + ' ajoutée : ' + ((c.f || []).length + (c.ba || []).length) + ' site(s) visibles.'); openFriends(); };
      B.querySelector('#frGift').onclick = () => { const fu = usesFunds(), amt = fu ? Math.min(Math.floor(G.funds * 0.25), 200000) : Math.min(Math.floor(G.science * 0.25), 500); if (amt < (fu ? 1000 : 5)) { toast('Pas assez de ' + (fu ? 'fonds' : 'science') + ' pour un cadeau.'); return; }
        if (fu) G.funds -= amt; else G.science -= amt; const c = enc({ gift: fu ? { funds: amt } : { sci: amt }, gid: Math.random().toString(36).slice(2), from: myId(), name: G.agencyName || 'Programme Astra' }); save();
        B.querySelector('#frBox').value = c; try { navigator.clipboard.writeText(c); } catch (e) { } toast('🎁 Cadeau de ' + (fu ? amt.toLocaleString('fr-CA') + ' $' : amt + ' 🔬') + ' créé : envoie ce code à ton ami (valable une fois).'); };
      B.querySelectorAll('[data-frd]').forEach(e => e.onclick = () => { const i = e.dataset.frd; U().vessels = U().vessels.filter(v => v.friend !== i); delete G.friends[i]; save(); openFriends(); });
    });
  };
  // boutons du centre spatial
  const grid = document.querySelector('.hub-grid'), opt = grid && grid.querySelector('[data-go="options"]');
  if (grid) for (const [ic, t, d, fn] of [['📋', 'Tableau des missions', 'Arrivées, rovers, ravitaillement', () => openMissionBoard()], ['👥', 'Agences amies', 'Codes, records, cadeaux', () => openFriends()]]) {
    const b = document.createElement('button'); b.className = 'fac'; b.innerHTML = `<span class="ic" style="display:flex;align-items:center;justify-content:center;font-size:22px">${ic}</span><span class="t">${t}</span><span class="d">${d}</span>`; b.onclick = fn; grid.insertBefore(b, opt || null); }
})();
