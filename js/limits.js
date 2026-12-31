/* v37 — Limites levées : campagne 100 % robotique, rover en direct, drone 3D, séquences programmées,
   bâtiments solides, aires hors axe, catapulte animée, barge en 3D, équipage d'usine, vent, ascenseur spatial */
(function () {
  const inFlight = () => typeof screen !== 'undefined' && screen === 'flight';
  const fx = (n, d) => Number(n).toFixed(d == null ? 0 : d), live = () => U().vessels.filter(v => !v.dead && !v.friend);
  const R = () => window.__robo || {}, COLG = () => (window.__f25 && window.__f25.COLG) || {}, CELL = 10;
  const uncrew = v => R().uncrewed ? R().uncrewed(v) : !(v.crew || []).length;
  const hasPart = (v, id) => { let n = 0; forEachInst(v.parts, p => { if (p.id === id) n += p.n || 1; }); return n; };
  const hasFlag = (v, f) => { let n = 0; forEachInst(v.parts, (p, d) => { if (d[f]) n += p.n || 1; }); return n; };
  const wheels = v => { let w = 0; forEachInst(v.parts, (p, d) => { if (d.wheel) w += p.n || 1; }); return w; };
  const up3 = th => new THREE.Vector3(Math.cos(th), Math.sin(th), 0), tg3 = th => new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
  const done = it => !it.b1;

  /* ============ 1. Campagne 100 % robotique : équivalents sans équipage ============ */
  const ALT = { rescue: 'ramener sur Terra une sonde qui a fait une orbite', mLand: 'poser un robot (rover, bras ou conteneur d\'échantillons) sur Séléné', mFlag: 'planter le drapeau avec un bras robotique (bouton 🤖)', mReturn: 'rapporter sur Terra un échantillon de Séléné',
    permStation: 'une station sans équipage dont le labo tourne 30 jours', rubraCrew: 'une base de 3 bâtiments bâtie par des robots sur Rubra', colony1: 'une base de 8 bâtiments bâtie par des robots', edenColony: 'une base de 8 bâtiments bâtie par des robots sur Éden' };
  for (const m of MISSIONS) if (ALT[m.id] && !/robotique/.test(m.desc)) m.desc += ' 🤖 Version robotique : ' + ALT[m.id] + '.';
  function plantArmFlag(v) { const b = BODIES[v.body], th = Math.atan2(v.y, v.x) + 4 / Math.hypot(v.x, v.y), s = surfaceAt(b, th, v.pl);
    newVessel({ pl: v.pl, kind: 'flag', name: 'Drapeau · ' + b.name, body: v.body, x: s.r * Math.cos(th), y: s.r * Math.sin(th), a: th, landed: true, flew: true, crew: [], flagBy: v.name + ' (bras robotique)' });
    (v.flagged = v.flagged || {})[v.body] = 1; note('🚩 Le bras de ' + esc(v.name) + ' a planté un drapeau sur ' + esc(b.name) + ' !', true); logEvent('🚩 ' + v.name + ' plante un drapeau sur ' + b.name + ' (bras robotique)'); if (v.body === 'selene') completeMission('mFlag'); save(); }
  setInterval(() => { try { if (!G || !U()) return; const t = U().t;
    for (const v of live()) { if (v.kind !== 'ship' || isAst(v) || !uncrew(v) || v.friend || v.debris) continue; const b = BODIES[v.body];
      if (!v.landed && v.body === 'terra') { const e = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); if (e.closed && e.rp > b.R + b.atmo) v.wasOrb = 1; }
      if (v.landed && v.body === 'terra' && v.wasOrb && v.flew) { v.wasOrb = 0; completeMission('rescue'); }
      if (v.landed && v.flew && v.body === 'selene' && controllable(v) && (wheels(v) >= 2 || hasFlag(v, 'builder') || hasFlag(v, 'sampleCap') || hasPart(v, 'armRobot'))) completeMission('mLand');
      if (!v.landed && controllable(v) && labParts(v).length) { const dd = Math.min(5, Math.max(0, (t - (v._psT || t)) / DAY)); v._psT = t; v.uncLab = (v.uncLab || 0) + dd; if (v.uncLab >= 30) completeMission('permStation'); } }
    for (const id in G.col || {}) { const base = vById(+id), c = G.col[id]; if (!base || base.dead || !c.layout) continue; const n = c.roboN || 0;
      if (n >= 3 && base.body === 'rubra') completeMission('rubraCrew'); if (n >= 8) completeMission('colony1'); if (n >= 8 && base.body === 'eden') completeMission('edenColony'); } } catch (e) { } }, 2500);

  /* ============ 5. Bâtiments solides ============ */
  const HGT = { hab: 4.4, solaire: 2, fission: 7, garage: 5, radio: 12, mine: 7, silo: 8, parc: 5, cata: 2.4, ascenseur: 17 };
  let SOL = new Map(), PADJ = {};
  function solidsTick() { const M = new Map(); try { for (const id in G.col || {}) { const base = vById(+id), c = G.col[id]; if (!base || base.dead || !base.landed || !c.layout) continue; const b = BODIES[base.body], thB = Math.atan2(base.y, base.x), row = PADJ[id] || 0;
      for (const it of c.layout) { if (it.k === 'route' || it.k === 'pad') continue; const L = it.k === 'cata' ? 4 : 1; if (!(row >= it.j && row < it.j + L)) continue; const hw = it.k === 'cata' ? 2.2 : 4.6, dc = 40 - it.i * CELL;
        const pr = it.b1 ? Math.max(0.06, ((it.q || 0) + 1) / 4.5) : 1; (M.get(b) || M.set(b, []).get(b)).push({ th: thB + dc / b.R, hw: hw / b.R, h: (HGT[it.k] || 5) * pr, base: +id, k: it.k }); } } } catch (e) { } SOL = M; }
  setInterval(solidsTick, 1000);
  const solidAt = (b, th) => { const L = SOL.get(b); if (!L) return null; for (const o of L) if (Math.abs(angDiff(th, o.th)) < o.hw) return o; return null; };
  window.solidAt = solidAt;
  let SOLID_ON = false; const _sa = surfaceAt;
  surfaceAt = function (b, th, pl) { const s = _sa(b, th, pl); if (!SOLID_ON) return s; const o = solidAt(b, th); return o ? { r: s.r + o.h, water: false, roof: o.k } : s; };
  const _gc = groundCheck; groundCheck = function (v, gm) { if (v.landed || !SOL.size) return _gc(v, gm); SOLID_ON = true; try { return _gc(v, gm); } finally { SOLID_ON = false; } };
  let bumpT = 0;
  const _ps = physStep; physStep = function (v, dt, isActive) { const ox = v.x, oy = v.y, wasL = v.landed; const r = _ps(v, dt, isActive);
    try { if (wasL && v.landed && v.kind === 'ship' && SOL.size) { const b = BODIES[v.body], th = Math.atan2(v.y, v.x), o = solidAt(b, th); if (o && !solidAt(b, Math.atan2(oy, ox)) && o.base !== v.id) { v.x = ox; v.y = oy; v.vx = v.vy = 0; if (isActive && performance.now() - bumpT > 3000) { bumpT = performance.now(); toast('🧱 Un bâtiment bloque le passage : fais demi-tour ou contourne-le par l\'aire.'); } } }
      windStep(v, dt, isActive); } catch (e) { } return r; };

  /* ============ 10. Vent pendant les tempêtes ============ */
  const WSPD = { dust: 22, storm: 30, snow: 15, rain: 10 };
  let windNote = 0;
  function windStep(v, dt, isActive) { if (v.landed || v.dead || !window.wxAt || (v.kind !== 'ship' && v.kind !== 'eva')) return; const b = BODIES[v.body]; if (!b.atmo || !v.rotF) return;
    const r = Math.hypot(v.x, v.y), alt = r - b.R; if (alt > Math.min(b.atmo * 0.35, 18000)) return; const w = wxAt(v.body, U().t); if (!w || !w.on) return;
    const t = U().t, W = (WSPD[w.w.k] || 10) * (0.75 + 0.25 * Math.sin(t / 37) + 0.1 * Math.sin(t / 7.3)), rho = b.rho0 * Math.exp(-alt / b.H), m = v.kind === 'eva' ? 0.12 : geom(v.parts).M;
    const chute = Math.max(v.chuteDep || 0, v.kind === 'eva' && v.eva && v.eva.chute === 'open' ? 1 : 0), f = (0.04 + 0.85 * chute) * clamp(4 / Math.max(m, 0.1), 0.25, 1) * Math.min(1, 3 * rho / b.rho0);
    const tx = -v.y / r, ty = v.x / r, d = W * f * dt; v.x += tx * d; v.y += ty * d; v.windNow = W; v.windDrift = W * f;
    if (isActive && performance.now() - windNote > 60000) { windNote = performance.now(); toast('💨 ' + w.w.n + ' : vent de ' + Math.round(W) + ' m/s, ta trajectoire dérive !'); } }

  /* ============ 6. Aires d'atterrissage hors de l'axe : la base glisse sous l'aire ============ */
  (function padLoop() { requestAnimationFrame(padLoop); try { if (!inFlight()) return; const a = activeV(), CG = COLG(); if (!a) return;
    for (const id in CG) { const e = CG[id], base = vById(+id), c = G.col && G.col[id]; if (!e || !e.g || !base || !c || !c.layout) continue; let want = 0;
      if (a.id !== base.id && a.body === base.body) { const b = BODIES[a.body], xl = 40 - angDiff(Math.atan2(a.y, a.x), Math.atan2(base.y, base.x)) * b.R, agl = aglOf(a);
        if (agl < 400) for (const it of c.layout) if (it.k === 'pad' && done(it) && it.j && Math.abs(it.i * CELL - xl) < 7) { want = it.j * CELL; break; } }
      const ud = e.g.userData; if (ud.zSet == null || Math.abs(e.g.position.z - ud.zSet) > 1e-6) ud.zBase = e.g.position.z; ud.zOff = (ud.zOff || 0) + (want - (ud.zOff || 0)) * 0.08; if (Math.abs(want - ud.zOff) < 0.01) ud.zOff = want;
      e.g.position.z = ud.zBase - ud.zOff; ud.zSet = e.g.position.z; PADJ[id] = Math.round(want / CELL); } } catch (e) { } })();

  /* ============ 2. Rover en direct + trace ============ */
  setInterval(() => { try { const v = activeV(); if (!v || !v.roverGoal || !v.landed || !inFlight() || modalOpen) return; const a = ANOMS.find(x => x.id === v.roverGoal); if (!a || a.body !== v.body) { v.roverGoal = null; return; }
    if (U().t < (v.goNext || 0)) return; if (resTotal(v, 'EC') < 1 && !sandbox()) { toast('🔋 Rover à court d\'électricité : il attend le soleil.'); return; }
    const b = BODIES[v.body], th0 = Math.atan2(v.y, v.x), d = angDiff(a.th, th0), dist = Math.abs(d) * b.R, spd = uncrew(v) ? 6 : 15, step = Math.min(dist - 110, spd * 0.15 * WARPS[RT.warp], 2500);
    if (dist <= 125) { v.roverGoal = null; note('🚙 ' + esc(v.name) + ' est arrivé à destination sur ' + esc(b.name) + '.', true); logEvent('🚙 ' + v.name + ' arrive à destination (en direct)'); save(); return; }
    const th = th0 + Math.sign(d) * step / b.R, S = surfaceAt(b, th, v.pl); if (S.water) { v.roverGoal = null; note('🌊 De l\'eau bloque la route.'); return; } if (solidAt(b, th) && !solidAt(b, th0)) { v.roverGoal = null; toast('🧱 Un bâtiment bloque la route du rover.'); return; }
    const r = S.r + 1.2; v.x = Math.cos(th) * r; v.y = Math.sin(th) * r; v.vx = v.vy = 0; v.a = th; if (!sandbox()) resDraw(v, 'EC', 0.002 * step); v.roverKm = (v.roverKm || 0) + step / 1000;
    const T = v.trail = v.trail || []; if (!T.length || Math.abs(angDiff(th, T[T.length - 1])) * b.R > 40) { T.push(th); if (T.length > 400) T.shift(); } } catch (e) { } }, 150);
  function routeCanvas(v) { const b = BODIES[v.body], th0 = Math.atan2(v.y, v.x), a = v.roverGoal && ANOMS.find(x => x.id === v.roverGoal), T = v.trail || [];
    let L = 500; for (const t of T) L = Math.max(L, Math.abs(angDiff(t, th0)) * b.R * 1.15); if (a) L = Math.max(L, Math.abs(angDiff(a.th, th0)) * b.R * 1.15);
    const cv = document.createElement('canvas'); cv.width = 700; cv.height = 170; cv.style.cssText = 'width:100%;height:85px;border-radius:10px;background:rgba(4,10,20,.6);margin:6px 0'; const c = cv.getContext('2d'), X = t => 350 + angDiff(t, th0) * b.R / L * 330;
    const prof = []; for (let i = 0; i <= 140; i++) { const t = th0 + (i / 140 * 2 - 1) * L / b.R, s = _sa(b, t, v.pl); prof.push(s.r); } const lo = Math.min(...prof), hi = Math.max(...prof) + 1;
    c.fillStyle = 'rgba(160,150,140,.35)'; c.beginPath(); c.moveTo(0, 170); prof.forEach((r, i) => c.lineTo(i * 5, 150 - (r - lo) / (hi - lo) * 60)); c.lineTo(700, 170); c.fill();
    c.strokeStyle = '#46d0ff'; c.lineWidth = 4; c.beginPath(); T.forEach((t, i) => i ? c.lineTo(X(t), 70) : c.moveTo(X(t), 70)); c.stroke();
    if (a) { c.fillStyle = '#ffd24a'; c.font = 'bold 30px system-ui'; c.fillText('★', X(a.th) - 10, 82); } c.fillStyle = '#fff'; c.beginPath(); c.arc(350, 70, 9, 0, TAU); c.fill();
    c.fillStyle = '#9fe0ff'; c.font = '20px system-ui'; c.fillText('Trajet : ' + fx(v.roverKm || 0, 1) + ' km parcourus' + (a ? ' · reste ' + fmtD(Math.abs(angDiff(a.th, th0)) * b.R) : ''), 12, 26); return cv; }

  window.routeCanvas = routeCanvas;
  /* ============ 3. Drone 3D ============ */
  let DR = null;
  function droneMesh() { const g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.4, metalness: 0.3 }), K = new THREE.MeshStandardMaterial({ color: 0x2a2f38 }), Gl = new THREE.MeshStandardMaterial({ color: 0x46d0ff, emissive: 0x46d0ff, emissiveIntensity: 1.5 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), M)); const rot = []; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.16), K); arm.position.set(x * 0.7, 0.1, z * 0.7); arm.rotation.y = x * z > 0 ? -Math.PI / 4 : Math.PI / 4; g.add(arm);
      const ro = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0x9aa4b2, transparent: true, opacity: 0.55 })); ro.position.set(x * 1.25, 0.3, z * 1.25); g.add(ro); rot.push(ro); }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), Gl); eye.position.set(0, -0.2, 0.7); g.add(eye); g.scale.setScalar(3.6); g.userData.rot = rot; return g; }
  (function droneLoop(ts) { requestAnimationFrame(droneLoop); try { const v = inFlight() ? activeV() : null, sc = GFX && GFX.F && GFX.F.sc; if (!sc) return;
    const flying = v && v.landed && v.rjob && v.rjob.kind === 'drone' && U().t >= v.rjob.t0;
    if (flying && (!DR || DR.v !== v.id)) { if (DR) sc.remove(DR.g); DR = { v: v.id, g: droneMesh(), t0: ts, land: 0 }; sc.add(DR.g); }
    if (!DR) return; if (!v || v.id !== DR.v) { sc.remove(DR.g); DR = null; return; } if (!flying && !DR.land) DR.land = ts;
    const b = BODIES[v.body], th = Math.atan2(v.y, v.x), rv = Math.hypot(v.x, v.y), tau = (ts - DR.t0) / 1000, rise = Math.min(1, tau / 3);
    let x = 70 * Math.sin(tau * 0.3) * rise, z = 45 * Math.sin(tau * 0.6) * rise, hgt = 22 * rise;
    if (DR.land) { const f = Math.min(1, (ts - DR.land) / 3000); x *= 1 - f; z *= 1 - f; hgt *= 1 - f; if (f >= 1) { sc.remove(DR.g); DR = null; return; } }
    const g0 = _sa(b, th + x / b.R, v.pl).r - rv - x * x / (2 * b.R), p = up3(th).multiplyScalar(g0 + 4 + hgt).add(tg3(th).multiplyScalar(x)); p.z = z + 6; DR.g.position.copy(p);
    DR.g.rotation.set(0, 0, th - Math.PI / 2); DR.g.rotateY(tau * 0.3); DR.g.userData.rot.forEach((r, i) => r.rotation.y += i % 2 ? 0.9 : -0.9); } catch (e) { } })(0);

  /* ============ 4. Séquences programmées ============ */
  const SEQ_ACT = { dep: '📡 Déployer antennes et panneaux', undep: '📦 Replier les pièces déployables', sci: '🔬 Lancer les expériences', burn: '🔥 Allumage moteur (impulsion)', sample: '🧪 Prélever un échantillon', drone: '🚁 Survol par drone' };
  const DIRS = { pro: 'prograde', retro: 'rétrograde', out: 'radial extérieur', in: 'radial intérieur' };
  function impulse(v, dir, dv) { const t = U().t, act = v.id === U().active, s = act ? [v.x, v.y, v.vx, v.vy] : stateAt(v, t); const sp = Math.hypot(s[2], s[3]) || 1, r = Math.hypot(s[0], s[1]);
    const u = dir === 'pro' ? [s[2] / sp, s[3] / sp] : dir === 'retro' ? [-s[2] / sp, -s[3] / sp] : dir === 'out' ? [s[0] / r, s[1] / r] : [-s[0] / r, -s[1] / r];
    const ig = v.ignited, out = []; v.ignited = true; let got = 0; for (let i = 0; i < 6000 && got < dv; i++) { const thr = burnEngines(v, 0.5, 0, 1, out); if (!(thr > 0)) break; got += thr / geom(v.parts).M * 0.5; } v.ignited = ig;
    got = Math.min(got, dv * 1.02); v.x = s[0]; v.y = s[1]; v.vx = s[2] + u[0] * got; v.vy = s[3] + u[1] * got; v.t0 = t; if (act) { RT.pred = null; v.sasT = Math.atan2(u[1], u[0]); } return got; }
  function runSeq(v, o) { const n = v.name;
    if (o.k === 'dep') { v.dep = true; return '📡 antennes et panneaux déployés'; } if (o.k === 'undep') { v.dep = false; return '📦 pièces repliées'; }
    if (o.k === 'sci') { let k = 0; try { for (const it of availableExps(v)) { if (!it.s || it.why || (it.src && it.src.used)) continue; if (EXPS[it.exp] && EXPS[it.exp].kind === 'crew' && !v.crew.length) continue; if (!runExp(v, it)) k++; } } catch (e) { } return '🔬 ' + k + ' expérience(s) réalisée(s)'; }
    if (o.k === 'burn') { if (v.landed) return '🔥 allumage annulé (posé au sol)'; const g = impulse(v, o.dir, o.dv); return g > 0.5 ? '🔥 allumage ' + DIRS[o.dir] + ' de ' + fx(g) + ' m/s' + (g < o.dv * 0.98 ? ' (ergol épuisé)' : '') : '🔥 allumage impossible : pas de moteur actif ou d\'ergol dans l\'étage'; }
    if (o.k === 'sample' && R().canOf && R().canOf(v) && v.landed) { R().job(v, 'sample', 0.05); return '🧪 prélèvement lancé'; } if (o.k === 'drone' && v.landed) { R().job(v, 'drone', 0.3); return '🚁 drone lancé'; } return o.k + ' : impossible ici'; }
  setInterval(() => { try { if (!G || !U()) return; const t = U().t; for (const v of live()) { if (!v.seq || !v.seq.length) continue; let ch = false;
    for (const o of v.seq) if (!o.done && t >= o.at) { o.done = true; ch = true; const m = runSeq(v, o); note('🗓 ' + esc(v.name) + ' (séquence) : ' + m + '.'); logEvent('🗓 ' + v.name + ' : ' + m); }
    if (ch) { v.seq = v.seq.filter(o => !o.done || t - o.at < DAY); save(); } } } catch (e) { } }, 1000);
  function apsisIn(v, which) { const b = BODIES[v.body], t = U().t, s = v.id === U().active ? [v.x, v.y, v.vx, v.vy] : stateAt(v, t), e = orbitElems(s[0], s[1], s[2], s[3], b.mu); if (v.landed || !e.closed) return null;
    const per = TAU * Math.sqrt(Math.abs(e.a) ** 3 / b.mu); let best = 0, bv = which === 'ap' ? -1 : Infinity; for (let i = 1; i <= 720; i++) { const k = kepler(s[0], s[1], s[2], s[3], per * i / 720, b.mu), r = Math.hypot(k[0], k[1]); if (which === 'ap' ? r > bv : r < bv) { bv = r; best = per * i / 720; } } return best; }
  window.openSeq = function (v) { v = v || activeV(); const rob = uncrew(v), link = !rob || roboLink(v), dl = rob ? sigDelay(v) : 0, t = U().t, L = (v.seq || []).filter(o => !o.done).sort((a, b) => a.at - b.at);
    let h = `<p class="muted" style="font-size:12px">Comme les vraies sondes : on envoie une liste d'ordres datés, et le vaisseau les exécute seul, même loin, même sans liaison. Il faut une liaison seulement pour <b>envoyer</b> la séquence${dl > 1 ? ' (délai ' + fmtT(dl) + ')' : ''}.</p>`;
    h += L.length ? L.map((o, i) => `<div class="apg" style="padding:6px 8px"><div class="grow"><b>${SEQ_ACT[o.k]}</b>${o.k === 'burn' ? ' · ' + fx(o.dv) + ' m/s ' + DIRS[o.dir] : ''}<br><small class="muted">dans ${fmtT(o.at - t)}</small></div><button data-sx="${i}">✕</button></div>`).join('') : '<p class="muted">Aucun ordre programmé.</p>';
    h += `<div class="sec">Nouvel ordre</div><div class="rform"><label>Action <select id="sqK">${Object.keys(SEQ_ACT).map(k => `<option value="${k}">${SEQ_ACT[k]}</option>`).join('')}</select></label>
      <label>Quand <select id="sqW"><option value="0.25">dans 15 min</option><option value="1">dans 1 h</option><option value="6">dans 6 h</option><option value="24">dans 1 jour</option><option value="168">dans 7 jours</option>${!v.landed ? '<option value="ap">à l\'apoapse</option><option value="pe">à la périapse</option>' : ''}</select></label>
      <label id="sqB">Δv <select id="sqV"><option>10</option><option>50</option><option selected>100</option><option>300</option><option>800</option></select> m/s <select id="sqD">${Object.keys(DIRS).map(k => `<option value="${k}">${DIRS[k]}</option>`).join('')}</select></label></div>
      <button id="sqAdd" class="btn-accent" style="width:100%" ${link ? '' : 'disabled'}>📤 Envoyer l'ordre${link ? '' : ' (pas de liaison)'}</button>`;
    sheet('🗓 Séquence · ' + esc(v.name), h, B => { const k = B.querySelector('#sqK'), bb = B.querySelector('#sqB'); const upd = () => { bb.style.display = k.value === 'burn' ? '' : 'none'; }; k.onchange = upd; upd();
      B.querySelectorAll('[data-sx]').forEach(x => x.onclick = () => { const o = L[+x.dataset.sx]; v.seq = v.seq.filter(q => q !== o); save(); openSeq(v); });
      B.querySelector('#sqAdd').onclick = () => { const w = B.querySelector('#sqW').value; let dt = w === 'ap' || w === 'pe' ? apsisIn(v, w) : +w * 3600; if (dt == null) { toast('Orbite ouverte : choisis un délai.'); return; } dt = Math.max(dt, dl); (v.seq = v.seq || []).push({ k: k.value, at: U().t + dt, dv: +B.querySelector('#sqV').value, dir: B.querySelector('#sqD').value }); save(); toast('📤 Ordre envoyé.'); openSeq(v); }; }); };

  /* ============ Feuille 🤖 : nouveaux boutons ============ */
  const _or = window.openRobot; window.openRobot = function (v) { _or(v); v = v || activeV(); try { if (!v || v.kind !== 'ship' || RT.sheet === 'x') return; const B = document.querySelector('#sheetB'), anchor = B.querySelector('#roProg'); if (!anchor) return; const rob = uncrew(v), ok = !rob || roboLink(v);
      const add = (id, label, sub, fn, dis) => { const b = document.createElement('button'); b.className = 'apg'; b.style.cssText = 'width:100%;text-align:left'; b.disabled = !!dis; b.innerHTML = `<div class="grow"><b>${label}</b><br><small class="muted">${sub}</small></div>`; b.onclick = fn; B.insertBefore(b, anchor); };
      if (v.landed && (v.trail && v.trail.length || v.roverGoal)) B.insertBefore(routeCanvas(v), anchor);
      if (v.landed && v.body !== 'terra' && (hasFlag(v, 'builder') || hasPart(v, 'armRobot')) && !(v.flagged && v.flagged[v.body])) add('fl', '🚩 Planter un drapeau avec le bras', 'Version robotique du drapeau', () => { plantArmFlag(v); openRobot(v); }, !ok);
      const c = G.col && G.col[v.id]; if (c && c.layout && c.layout.some(it => it.k === 'ascenseur' && done(it))) add('el', '🚡 Ascenseur spatial', 'Monter ou descendre métaux et équipages', () => openElevator(v));
      add('sq', '🗓 Séquence programmée', ((v.seq || []).filter(o => !o.done).length || 'Aucun') + ' ordre(s) en attente · fonctionne même sans liaison', () => openSeq(v)); } catch (e) { } };

  /* ============ 7. Catapulte animée ============ */
  window.cataAnim = function (v, c) { const e = COLG()[v.id], it = (c.layout || []).find(x => x.k === 'cata' && done(x)); if (!e || !it || v.id !== U().active) return; const g = e.g, hAt = g.userData.hAt || (() => 0), x0 = it.i * CELL, z0 = it.j * CELL - 5;
    const cap = new THREE.Group(); cap.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff9a2a, emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.3 }))); cap.children[0].rotation.x = Math.PI / 2;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.z = -1.8; cap.add(glow); cap.scale.setScalar(1.5); g.add(cap);
    const trail = []; const t0 = performance.now(); try { GFX.F.zoom = Math.max(GFX.F.zoom, 12); } catch (e) { }
    (function an() { const f = (performance.now() - t0) / 1000; if (f > 6.5) { g.remove(cap); trail.forEach(o => g.remove(o)); return; } requestAnimationFrame(an); let z, y;
      if (f < 1.3) { const q = f / 1.3; z = z0 + 40 * q * q; y = hAt(x0) + 1.9; } else { const q = f - 1.3; z = z0 + 40 + 62 * q + 30 * q * q; y = hAt(x0) + 1.9 + 14 * q * q * q + 8 * q * q; }
      cap.position.set(x0, y, z); cap.rotation.x = f < 1.3 ? 0 : -Math.min(1.1, (f - 1.3) * 0.5); glow.material.opacity = 0.5 + 0.3 * Math.sin(f * 30);
      if (trail.length < 80 && f > 0.2) { const s = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.copy(cap.position); g.add(s); trail.push(s); }
      trail.forEach(s => { s.material.opacity *= 0.97; s.scale.multiplyScalar(1.02); }); })(); try { Snd.clack(); } catch (e) { } };

  /* ============ 8. Barge en 3D (cinématique) ============ */
  const _dc = decouple; decouple = function (v) { const n0 = (G.recovQ || []).length, l0 = n0 ? JSON.stringify(G.recovQ[n0 - 1]) : ''; _dc(v); try { const Q = G.recovQ || [], e = Q[Q.length - 1]; if (G.barge && v.body === 'terra' && e && /barge/.test(e.how) && (Q.length > n0 || JSON.stringify(e) !== l0)) { G.lastBarge = { t: U().t, name: e.name || v.name, net: /filet/.test(e.how), val: e.val }; bargeBtn(); } } catch (e) { } };
  function bargeBtn() { let b = document.querySelector('#bBarge'); const side = document.querySelector('#sideBtns'); if (!side) return; if (!b) { b = document.createElement('button'); b.id = 'bBarge'; b.textContent = '🚢'; b.setAttribute('aria-label', 'Barge'); b.onclick = () => openBarge(); side.appendChild(b); }
    b.style.display = G.lastBarge && U().t - G.lastBarge.t < DAY ? '' : 'none'; }
  setInterval(() => { try { if (G) bargeBtn(); } catch (e) { } }, 3000);
  window.openBarge = function () { const L = G.lastBarge || { name: 'Étage', net: false, val: 0 };
    sheet('🚢 Barge de récupération', `<canvas id="bgCv" style="width:100%;height:300px;border-radius:12px;display:block;background:#7fb4e6"></canvas><p style="font-size:13px">${L.net ? '🥅 L\'étage de <b>' + esc(L.name) + '</b> tombe sous parachute dans le grand filet de la barge.' : '🦵 L\'étage de <b>' + esc(L.name) + '</b> rallume son moteur et se pose sur le pont de la barge.'}${L.val && usesFunds() ? ' Valeur récupérée : ' + money(L.val) + '.' : ''}</p><button id="bgR" style="width:100%">🔁 Revoir</button>`, B => {
      const cv = B.querySelector('#bgCv'), W = cv.clientWidth || 360, Hh = 300, rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); rd.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rd.setSize(W, Hh, false);
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0x8fc1ee); sc.fog = new THREE.Fog(0x8fc1ee, 200, 1400); const cam = new THREE.PerspectiveCamera(45, W / Hh, 0.5, 3000);
      sc.add(new THREE.HemisphereLight(0xdfefff, 0x234466, 0.9)); const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(200, 300, 100); sc.add(sun);
      const seaG = new THREE.PlaneGeometry(3000, 3000, 60, 60); seaG.rotateX(-Math.PI / 2); const sea = new THREE.Mesh(seaG, new THREE.MeshStandardMaterial({ color: 0x1d5f9a, roughness: 0.35, metalness: 0.2 })); sc.add(sea);
      const barge = new THREE.Group(), BM = new THREE.MeshStandardMaterial({ color: 0x30353d, roughness: 0.8 }); barge.add(new THREE.Mesh(new THREE.BoxGeometry(60, 5, 34), BM)); barge.children[0].position.y = 1;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.2, 32), new THREE.MeshStandardMaterial({ color: 0xf2c230 })); deck.position.y = 3.6; barge.add(deck);
      if (L.net) { const NM = new THREE.MeshStandardMaterial({ color: 0x222222, wireframe: true }); const net = new THREE.Mesh(new THREE.SphereGeometry(16, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2), NM); net.position.y = 22; barge.add(net); for (const [x, z] of [[-18, -12], [18, -12], [-18, 12], [18, 12]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 22, 6), BM); m.position.set(x, 13, z); barge.add(m); } }
      sc.add(barge); const st = new THREE.Group(), SM = new THREE.MeshStandardMaterial({ color: 0xeef1f5, roughness: 0.5 }); const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 34, 18), SM); body.position.y = 17; st.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 3, 18), new THREE.MeshStandardMaterial({ color: 0x23272e })); band.position.y = 30; st.add(band); const legs = [];
      for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.8), new THREE.MeshStandardMaterial({ color: 0x23272e })); const piv = new THREE.Group(); piv.rotation.y = k * Math.PI / 2; l.position.set(2.6, 4.5, 0); piv.add(l); st.add(piv); legs.push(l); }
      const fl = new THREE.Mesh(new THREE.ConeGeometry(1.8, 14, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.85 })); fl.rotation.x = Math.PI; fl.position.y = -7; st.add(fl);
      const chute = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff7a2a, side: THREE.DoubleSide })); chute.position.y = 58; chute.visible = L.net; st.add(chute); sc.add(st);
      let t0 = performance.now(); B.querySelector('#bgR').onclick = () => { t0 = performance.now(); };
      (function an() { if (!document.body.contains(cv) || document.querySelector('#sheet').classList.contains('hidden')) { rd.dispose(); return; } requestAnimationFrame(an); const f = (performance.now() - t0) / 1000, T = Math.min(f / 9, 1);
        const P = seaG.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, Math.sin(P.getX(i) * 0.02 + f) * 0.8 + Math.cos(P.getZ(i) * 0.025 + f * 0.7) * 0.6); P.needsUpdate = true; barge.position.y = Math.sin(f * 0.9) * 0.4; barge.rotation.z = Math.sin(f * 0.7) * 0.012;
        const yEnd = L.net ? 20 : 3.7 + barge.position.y, y = yEnd + (420 - yEnd) * Math.pow(1 - T, 2.2); st.position.set(Math.sin(f * 0.6) * 3 * (1 - T), y, 0); st.rotation.z = (1 - T) * 0.06 * Math.sin(f);
        fl.visible = !L.net && T < 0.995; fl.scale.set(1, 0.8 + 0.3 * Math.random(), 1); legs.forEach(l => { l.parent.children[0].rotation.z = T > 0.6 ? -Math.min(0.9, (T - 0.6) * 3) : 0; });
        const a = f * 0.18; cam.position.set(Math.cos(a) * 120, 34 + y * 0.25, Math.sin(a) * 120); cam.lookAt(0, Math.max(8, y * 0.6), 0); rd.render(sc, cam); })(); }); };

  /* ============ 11. Ascenseur spatial ============ */
  const stationsOf = base => live().filter(o => o.kind === 'ship' && !o.landed && o.body === base.body && !isAst(o) && (() => { const b = BODIES[o.body], e = orbitElems(o.x, o.y, o.vx, o.vy, b.mu); return e.closed && e.rp > b.R + (b.hmax || 0) + 2000; })());
  window.openElevator = function (base) { const c = G.col[base.id], b = BODIES[base.body], S = stationsOf(base), L = (G.lift || []).filter(x => x.base === base.id), t = U().t;
    let h = `<p class="muted" style="font-size:12px">La cabine grimpe le long du câble jusqu'à l'orbite à 500 m/s, sans une goutte d'ergol (200 ⚡ par voyage). Elle livre métaux et équipages à une station en orbite de ${esc(b.name)}.</p>`;
    h += L.map(x => `<div class="card" style="padding:6px 10px;font-size:13px">🚡 ${x.dir > 0 ? '⬆ Montée' : '⬇ Descente'} : ${x.what} · arrivée dans ${fmtT(x.t1 - t)}</div>`).join('');
    if (!S.length) h += '<div class="card"><p class="muted">Aucune station en orbite de ' + esc(b.name) + ' : mets-en une en orbite pour relier le câble.</p></div>';
    else h += `<div class="rform"><label>Station <select id="elS">${S.map(o => `<option value="${o.id}">🛰 ${esc(o.name)} (${fmtD(Math.hypot(o.x, o.y) - b.R)})</option>`).join('')}</select></label>
      <label>Chargement <select id="elK"><option value="met5">⬆ 5 t de métaux 🔩</option><option value="met1">⬆ 1 t de métaux 🔩</option><option value="crewUp">⬆ L'équipage de la base (${(base.crew || []).length})</option><option value="crewDn">⬇ L'équipage de la station vers la base</option></select></label></div><button id="elGo" class="btn-accent" style="width:100%">🚡 Lancer la cabine</button>`;
    sheet('🚡 Ascenseur de ' + esc(base.name), h, B => { const go = B.querySelector('#elGo'); if (!go) return; go.onclick = () => { const st = vById(+B.querySelector('#elS').value), k = B.querySelector('#elK').value, alt = Math.hypot(st.x, st.y) - b.R;
        if (L.length) { toast('La cabine est déjà en route.'); return; } if (!sandbox() && resTotal(base, 'EC') < 200) { toast('Il faut 200 ⚡ dans la base.'); return; } const e = { base: base.id, st: st.id, t0: t, t1: t + Math.max(600, alt / 500), dir: k === 'crewDn' ? -1 : 1, k };
        if (k.startsWith('met')) { const want = k === 'met5' ? 5 : 1, have = (c.met || 0) + resTotal(base, 'MET'), amt = Math.min(want, have); if (amt < 0.05) { toast('Pas de métaux dans la base.'); return; } const a = Math.min(c.met || 0, amt); c.met -= a; if (amt - a > 0) resDraw(base, 'MET', amt - a); e.amt = amt; e.what = fx(amt, 1) + ' t de métaux'; }
        if (k === 'crewUp') { const free = seats(st) - (st.crew || []).length, n = Math.min(free, (base.crew || []).length); if (n <= 0) { toast(free <= 0 ? 'Pas de place libre dans la station.' : 'Personne dans la base.'); return; } e.crew = base.crew.splice(0, n); e.what = n + ' astronaute(s)'; }
        if (k === 'crewDn') { const free = seats(base) - (base.crew || []).length, n = Math.min(free, (st.crew || []).length); if (n <= 0) { toast(free <= 0 ? 'Pas de place libre dans la base.' : 'Personne dans la station.'); return; } e.crew = st.crew.splice(0, n); e.what = n + ' astronaute(s)'; }
        if (!sandbox()) resDraw(base, 'EC', 200); (G.lift = G.lift || []).push(e); logEvent('🚡 Ascenseur de ' + base.name + ' : ' + e.what); save(); toast('🚡 La cabine part : ' + e.what + '.'); openElevator(base); }; }); };
  setInterval(() => { try { if (!G || !G.lift || !G.lift.length) return; const t = U().t; for (const e of G.lift.slice()) { if (t < e.t1) continue; G.lift.splice(G.lift.indexOf(e), 1); const base = vById(e.base), st = vById(e.st), dest = e.dir > 0 ? st : base, src = e.dir > 0 ? base : st;
      if (!dest || dest.dead) { if (src && e.crew) src.crew.push(...e.crew); continue; } if (e.amt) { const put = Math.min(e.amt, Math.max(0, resCap(dest, 'MET') - resTotal(dest, 'MET'))); resAdd(dest, 'MET', put); if (put < e.amt - 0.01 && G.col[e.base]) G.col[e.base].met = (G.col[e.base].met || 0) + e.amt - put; }
      if (e.crew) dest.crew.push(...e.crew); completeMission('elevator'); note('🚡 La cabine est arrivée à ' + esc(dest.name) + ' : ' + e.what + '.', true); logEvent('🚡 Arrivée à ' + dest.name + ' : ' + e.what); save(); } } catch (e) { } }, 2000);
  MISSIONS.push({ id: 'elevator', name: 'L\'escalier vers les étoiles', desc: 'Faire un voyage avec un ascenseur spatial.', funds: 2000000, sci: 600 });
  (function liftLoop() { requestAnimationFrame(liftLoop); try { const CG = COLG(), t = U().t; for (const id in CG) { const cab = CG[id].g && CG[id].g.userData.liftCab; if (!cab) continue; const e = (G.lift || []).find(x => x.base === +id); let f = 0;
    if (e) { f = clamp((t - e.t0) / (e.t1 - e.t0), 0, 1); if (e.dir < 0) f = 1 - f; } cab.position.y = 18 + f * 5980; cab.material.emissiveIntensity = e ? 1.6 : 0.6; } } catch (e) { } })();
})();
