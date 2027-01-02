'use strict';
/* =====================================================================
   v25 — anneau de porte, replay 3D, bouclier (jauge, réparation),
   surfaces vivantes, sous-marin, reliques, sondes de géantes,
   planificateur, bras robotique, volets, habitats rotatifs,
   colonies en 3D, fabrication, commerce, équipage 3D et carrières,
   paysage, synchro cloud, astuces contextuelles.
   ===================================================================== */
(function () {
  const TICKS = []; // f(jours, secondes) appelées quand le temps de jeu avance
  const sceneOK = () => typeof GFX !== 'undefined' && GFX.F && GFX.F.sc;
  const inFlight = () => screen === 'flight' && !RT.map;
  function reward(f, s, msg) { if (usesFunds()) G.funds += f; if (usesScience()) G.science += s; note(msg + (usesFunds() && f ? ' · +' + money(f) : '') + (usesScience() && s ? ' · +' + s + ' 🔬' : ''), true); }
  function lonOf(v) { const th = Math.atan2(v.y, v.x); try { return plGeo(v.pl, th, 0).lon; } catch (e) { return th; } }
  function arcTo(v, lon) { const b = BODIES[v.body]; return Math.abs(angDiff(lonOf(v), lon)) * b.R; }

  /* ================= A1. Anneau de la porte de saut ================= */
  function gateRingTick(t) { if (!sceneOK()) return; for (const [id, e] of GFX.F.vmeshes) { const v = vById(id); if (!v || !e || !e.obj) continue; const g = typeof isGate === 'function' && isGate(v);
      let R = e.obj.userData.gateRing; if (g && !R) { const gm = geom(v.parts), rad = Math.max(14, gm.wmax * 3); R = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, rad * 0.07, 14, 96), new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.8, roughness: 0.35 })); R.add(ring);
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, c = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.16, rad * 0.16, rad * 0.22), new THREE.MeshStandardMaterial({ color: 0x2a3344, metalness: 0.6, roughness: 0.5 })); c.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0); c.rotation.z = a; R.add(c);
          const l = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7fd8ff })); l.position.set(Math.cos(a) * rad * 0.9, Math.sin(a) * rad * 0.9, 0); R.add(l); }
        const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), gr = c.createRadialGradient(128, 128, 4, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(140,220,255,.9)'); gr.addColorStop(0.7, 'rgba(120,60,255,.45)'); gr.addColorStop(1, 'rgba(40,0,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; for (let k = 0; k < 5; k++) { c.beginPath(); for (let a = 0; a < 7; a += 0.05) { const r = 6 + a * 17, x = 128 + Math.cos(a + k * 1.256) * r, y = 128 + Math.sin(a + k * 1.256) * r; a ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
        const vx = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.86, 64), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); R.add(vx); R.userData.vortex = vx;
        R.rotation.y = Math.PI / 2; R.position.y = 0; (e.obj.userData.inner || e.obj).add(R); e.obj.userData.gateRing = R; }
      if (R) { R.visible = g; if (g) { const ready = resTotal(v, 'EC') >= GATE_EC; R.userData.vortex.visible = ready; R.userData.vortex.rotation.z = -t * 0.8; const s = 1 + 0.03 * Math.sin(t * 3); R.userData.vortex.scale.set(s, s, 1); } } } }

  /* ================= A2. Replay 3D ================= */
  const RP = window.RP = { on: false, s: [], vid: null, i: 0, sp: 1, play: true, last: 0 };
  function rpRec() { const v = activeV(); if (RP.on || !v || v.kind !== 'ship' || v.dead || !inFlight()) return; if (RP.vid !== v.id) { RP.vid = v.id; RP.name = v.name; RP.s = []; }
    const t = U().t, L = RP.s[RP.s.length - 1]; if (L && t - L.t < (RT.warp > 3 ? 30 : 0.5)) return;
    RP.s.push({ t, body: v.body, pl: v.pl, x: v.x, y: v.y, vx: v.vx, vy: v.vy, a: v.a, na: v.na || 0, thr: v.throttle || 0, landed: v.landed, on: !!(RT.engOn[v.id] && RT.engOn[v.id].length) });
    if (RP.s.length > 5000) RP.s.splice(0, RP.s.length - 5000); }
  const _adv = advance; advance = function (d) { if (RP.on) return; return _adv(d); };
  const _rf = GFX.renderFlight; GFX.renderFlight = function (dt) {
    if (!RP.on) return _rf.call(this, dt); const v = activeV(), S = RP.s; if (!v || S.length < 2) { rpStop(); return _rf.call(this, dt); }
    if (RP.play) RP.i = Math.min(S.length - 1.001, RP.i + dt * 2 * RP.sp); if (RP.i >= S.length - 1.001) RP.play = false;
    const k = Math.floor(RP.i), f = RP.i - k, A = S[k], B = S[k + 1], lerp = (p, q) => p + (q - p) * f, keys = ['body', 'pl', 'x', 'y', 'vx', 'vy', 'a', 'na', 'throttle', 'landed'], save = {}; for (const q of keys) save[q] = v[q];
    const same = A.body === B.body; Object.assign(v, { body: A.body, pl: A.pl, x: same ? lerp(A.x, B.x) : A.x, y: same ? lerp(A.y, B.y) : A.y, vx: A.vx, vy: A.vy, a: A.a + angDiff(B.a, A.a) * f, na: A.na, throttle: A.thr, landed: A.landed });
    const eo = RT.engOn[v.id]; if (!A.on) RT.engOn[v.id] = []; try { _rf.call(this, dt); } finally { Object.assign(v, save); RT.engOn[v.id] = eo; }
    const bar = $('#rpBar'); if (bar && (RP.last = (RP.last || 0) + 1) % 6 === 0) { const s = S[k]; bar.querySelector('#rpPos3').value = Math.round(RP.i); bar.querySelector('#rpTxt3').textContent = BODIES[s.body].name + ' · ' + fmtD(Math.hypot(s.x, s.y) - BODIES[s.body].R) + ' · ' + fmtV(Math.hypot(s.vx, s.vy)); bar.querySelector('#rpPl3').textContent = RP.play ? '⏸' : '▶'; } };
  function rpStart() { if (RP.s.length < 4) { toast('Pas assez d\'enregistrement : pilote un moment, le vol est filmé automatiquement.'); return; } closeSheet(); RP.on = true; RP.i = 0; RP.play = true; RP.sp = 1;
    let bar = $('#rpBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'rpBar'; document.body.appendChild(bar); }
    bar.innerHTML = `<b>🎥 Replay — ${esc(RP.name || '')}</b><div class="rprow"><button id="rpPl3">⏸</button><input id="rpPos3" type="range" min="0" max="${RP.s.length - 1}" value="0"><button id="rpSp3">×1</button><button id="rpX3">✕</button></div><div id="rpTxt3" class="mono"></div><small class="muted">Le temps de jeu est figé pendant le replay. Glisse sur l'écran pour tourner la caméra.</small>`;
    bar.classList.remove('hidden'); bar.querySelector('#rpPl3').onclick = () => { RP.play = !RP.play; if (RP.play && RP.i >= RP.s.length - 1.01) RP.i = 0; };
    bar.querySelector('#rpPos3').oninput = e => { RP.i = +e.target.value; }; bar.querySelector('#rpSp3').onclick = e => { RP.sp = RP.sp >= 16 ? 0.25 : RP.sp * 4; e.target.textContent = '×' + RP.sp; }; bar.querySelector('#rpX3').onclick = rpStop; }
  function rpStop() { RP.on = false; const bar = $('#rpBar'); if (bar) bar.classList.add('hidden'); GFX.F && (GFX.F.lastPatch = null); }

  /* ================= A3. Bouclier : jauge et réparation ================= */
  function shieldOf(v) { if (!v || v.kind !== 'ship') return null; const L = v.parts[v.parts.length - 1]; return L && PARTS[L.id].shield ? L : null; }
  function shieldTick(dd) { for (const v of U().vessels) { if (v.dead || v.kind !== 'ship') continue; const sh = shieldOf(v); if (!sh || !(sh.wear > 0)) continue;
      const eng = (v.crew || []).some(id => (G.crew.find(k => k.id === id) || {}).role === 'ingenieur'), dockSt = typeof isStation === 'function' && isStation(v), yard = partFlag(v, 'yard');
      const rate = (eng ? 0.08 : 0) + (dockSt ? 0.1 : 0) + (yard ? 0.4 : 0); if (!rate || (BODIES[v.body].atmo && altOf(v) < BODIES[v.body].atmo)) continue;
      const need = Math.min(sh.wear, rate * dd); if (resTotal(v, 'MET') >= need * 0.2) { resDraw(v, 'MET', need * 0.2); sh.wear -= need; } else if (eng) sh.wear -= need * 0.5; if (sh.wear < 1e-4) sh.wear = 0; } }
  TICKS.push(shieldTick);
  function chipTick() { let c = $('#shChip'); const v = activeV(), sh = inFlight() && shieldOf(v); if (!c) { const box = $('#hudStatus'); if (!box) return; c = document.createElement('span'); c.id = 'shChip'; c.className = (box.firstElementChild && box.firstElementChild.className) || 'st'; box.appendChild(c); }
    c.classList.toggle('hidden', !sh); if (!sh) return; const w = Math.round((sh.wear || 0) * 100); c.textContent = '🛡 ' + (100 - w) + ' %'; c.style.color = w >= 90 ? 'var(--bad,#ff5a4a)' : w >= 50 ? 'var(--warn,#ffb347)' : ''; }

  /* ================= B1. Surfaces vivantes : geysers, tempêtes des géantes ================= */
  function softDot() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); }
  let GEY = null; const GEY_B = { nevee: 1, abysse: 1, eolys: 0.6 };
  function geyInit() { if (GEY || !sceneOK()) return; const N = 1500, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 26, color: 0xdcecf7, map: softDot(), transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true })); pts.frustumCulled = false; GFX.F.sc.add(pts);
    GEY = { N, pos, g, pts, P: Array.from({ length: N }, () => ({ h: 0, l: 0, s: 0, j: 0, ox: 0, oz: 0 })) }; }
  function geyTick(dt, t) { geyInit(); if (!GEY) return; const v = activeV(), b = v && BODIES[v.body], on = inFlight() && v && GEY_B[v.body] && aglOf(v) < 20000; GEY.pts.visible = !!on; if (!on) return;
    const th0 = Math.atan2(v.y, v.x), sites = [-2, -1, 0, 1, 2].map(k => Math.round(th0 * b.R / 260 + k) * 260 / b.R).filter(th => Math.sin(th * 977 + b.seed) > -0.2);
    const grav = Math.max(6, b.mu / (b.R * b.R)), pulse = s => Math.max(0, Math.sin(t * 0.5 + s * 3.1));
    for (let i = 0; i < GEY.N; i++) { const p = GEY.P[i]; if (p.l <= 0) { const j = i % Math.max(1, sites.length); if (!sites.length || Math.random() > (0.25 + 0.75 * pulse(j)) * GEY_B[v.body] * 0.2) { p.h = -1e9; GEY.pos[i * 3 + 2] = 1e9; continue; } p.j = j; p.h = 0; p.s = 30 + Math.random() * 45; p.ox = (Math.random() - 0.5) * 12; p.oz = (Math.random() - 0.5) * 12; p.l = 2 * p.s / grav; }
      p.l -= dt; p.h += p.s * dt; p.s -= grav * dt; const th = sites[p.j], sr = surfaceAt(b, th, v.pl).r + Math.max(0, p.h), ux = Math.cos(th), uy = Math.sin(th);
      GEY.pos[i * 3] = ux * sr - uy * p.ox - v.x; GEY.pos[i * 3 + 1] = uy * sr + ux * p.ox - v.y; GEY.pos[i * 3 + 2] = p.oz; if (p.h < -1e8) GEY.pos[i * 3 + 2] = 1e9; }
    GEY.g.attributes.position.needsUpdate = true; }
  function stormTick(dt) { if (!sceneOK()) return; for (const id in GFX.F.bodies) { const b = BODIES[id]; if (b.type !== 'gas') continue; const s = GFX.F.bodies[id].userData.sphere, m = s && s.material && s.material.map; if (!m) continue; if (m.wrapS !== THREE.RepeatWrapping) { m.wrapS = THREE.RepeatWrapping; m.needsUpdate = true; } m.offset.x = (m.offset.x + dt * 0.0025) % 1; } }

  /* ================= B2. Océans : sous-marin ================= */
  const SUB = { dir: 0 };
  function subOf(v) { let d = 0; if (v && v.kind === 'ship') forEachInst(v.parts, (p, q) => { if (q.sub) d = Math.max(d, q.sub); }); return d; }
  function subTick(dt) { const v = activeV(), cap = subOf(v), ok = inFlight() && v && v.landed && v.water && cap && BODIES[v.body].sea, box = $('#subBox'); if (box) box.classList.toggle('hidden', !ok); if (!ok) { if (v && !v.water) v.subD = 0; return; }
    const b = BODIES[v.body], th = Math.atan2(v.y, v.x), floor = Math.max(0, -terrainRaw(b, th) - 4); v.subD = clamp((v.subD || 0) + SUB.dir * 6 * dt, 0, floor);
    if (v.subD > cap) { destroyVessel(v, '💥 ' + v.name + ' a été écrasé par la pression à ' + Math.round(v.subD) + ' m de fond.'); return; }
    const gm = geom(v.parts), r = b.R - v.subD + gm.comB * (v.subD > 1 ? 0.2 : 1); v.x = Math.cos(th) * r; v.y = Math.sin(th) * r;
    if (v.subD > 500 && v.body !== 'terra') completeMission('dive1'); const d = $('#subD'); if (d) d.textContent = Math.round(v.subD) + ' m' + (floor - v.subD < 8 ? ' · fond' : '') + (v.subD > 150 ? ' · Abysses' : ''); }
  const _biome = biomeOf; biomeOf = function (b, th, pl) { const v = activeV(); if (v && v.body === b.id && (v.subD || 0) > 150 && v.water) return 'Abysses'; return _biome(b, th, pl); };

  /* ================= B3. Le mystère du Vestige : trois fragments ================= */
  const RELICS = [
    { id: 'r1', body: 'abysse', lon: 2.6, name: 'Fragment de l\'Écume', clue: 'Le Vestige projette une carte : un premier fragment repose sur Abysse, lune de Mirage, à environ 150° de longitude est, près de l\'équateur.' },
    { id: 'r2', body: 'eden', lon: -1.9, name: 'Fragment de la Forêt', clue: 'Le premier fragment vibre et pointe vers Éden : cherche vers 110° de longitude ouest, sous la canopée.' },
    { id: 'r3', body: 'delos', lon: 0.9, name: 'Fragment du Berceau', clue: 'Les deux fragments réunis montrent… Hélios ! Le dernier est sur Délos, le caillou de Rubra, vers 50° de longitude est.' },
  ];
  function relicNext() { if (!G.missions.vestige) return null; G.relic = G.relic || {}; return RELICS.find(r => !G.relic[r.id]) || null; }
  let relicShown = null;
  function relicTick() { const R = relicNext(); if (!R) return; if (relicShown !== R.id) { relicShown = R.id; if (!G.relicClue || G.relicClue !== R.id) { G.relicClue = R.id; setTimeout(() => relicNext() === R && modal('<h2>🏛 ' + esc(R.name) + '</h2><p>' + esc(R.clue) + '</p><p class="muted">Pose-toi (ou marche en scaphandre) à moins de 2 km du point. Revois l\'indice avec le bouton 🏛 Indice sur la carte.</p>', [{ label: 'Compris', cls: 'btn-accent' }]), 800); } }
    for (const v of U().vessels) { if (v.dead || v.body !== R.body || !(v.landed || v.kind === 'eva')) continue; if (arcTo(v, R.lon) < 2000) { G.relic[R.id] = U().t; reward(2000000, 1500, '🏛 ' + R.name + ' retrouvé !'); logEvent(R.name + ' retrouvé');
        if (!relicNext()) { completeMission('relic3'); setTimeout(() => modal('<h2>✨ Le message</h2><p>Les trois fragments s\'emboîtent et projettent une dernière image : trois galaxies reliées par des portes, et une phrase traduite par les linguistes du programme :</p><p class="prose"><i>« Vous avez appris à voyager. Bienvenue parmi ceux qui écoutent. »</i></p><p class="muted">Le mystère du Vestige est résolu. Merci, commandant·e.</p>', [{ label: '🌌', cls: 'btn-accent' }]), 600); } break; } } }

  /* ================= B4. Sondes dans les géantes gazeuses ================= */
  const LAYERS = [['Haute brume', 0.6], ['Nuages d\'ammoniac', 0.25], ['Nuages d\'eau', 0.02], ['Sous les nuages', -0.0015], ['Océan d\'hydrogène', -0.005]];
  function gasTick() { const v = activeV(); if (!v || v.dead || v.kind !== 'ship') return; const b = BODIES[v.body]; if (b.type !== 'gas' || !partFlag(v, 'deepHull')) return;
    const alt = altOf(v); G.gasL = G.gasL || {}; const got = G.gasL[b.id] || (G.gasL[b.id] = {});
    LAYERS.forEach(([n, f], i) => { const lim = f >= 0 ? b.atmo * f : b.R * f; if (alt < lim && !got[i]) { got[i] = 1; reward(150000 * (i + 1), Math.round(60 * (i + 1) * (b.xp || 10) / 10), '🌀 Sonde dans ' + b.name + ' : ' + n); if (i >= 3) completeMission('gasDive'); } }); }

  /* ================= C1. Planificateur de missions ================= */
  function topOf(id) { let b = BODIES[id]; while (b.parent && BODIES[b.parent].type !== 'star') b = BODIES[b.parent]; return b; }
  function plannerSheet() { const v = activeV(), here = v ? v.body : 'terra', P = topOf(here === BODIES[here].sys ? 'terra' : here), star = BODIES[P.parent], t = U().t;
    if (!star || star.type !== 'star') { toast('Planificateur indisponible ici.'); return; }
    const pp = bodyAbs(P, t), sp = bodyAbs(star, t), a1 = Math.atan2(pp.y - sp.y, pp.x - sp.x), r1 = P.orbitR, n1 = Math.sqrt(star.mu / r1 ** 3), rp = P.R + (P.atmo || 0) + 30000;
    const rows = BODY_ORDER.filter(id => { const b = BODIES[id]; return b.parent === star.id && id !== P.id; }).map(id => { const T = BODIES[id], r2 = T.orbitR, n2 = Math.sqrt(star.mu / r2 ** 3), at = Math.PI * Math.sqrt(((r1 + r2) / 2) ** 3 / star.mu);
      const vinf = Math.abs(Math.sqrt(star.mu / r1) * (Math.sqrt(2 * r2 / (r1 + r2)) - 1)), dvE = Math.sqrt(vinf * vinf + 2 * P.mu / rp) - Math.sqrt(P.mu / rp);
      const vinf2 = Math.abs(Math.sqrt(star.mu / r2) * (1 - Math.sqrt(2 * r1 / (r1 + r2)))), rq = T.R + (T.atmo || 0) + 30000, dvC = Math.sqrt(vinf2 * vinf2 + 2 * T.mu / rq) - Math.sqrt(T.mu / rq);
      const tp = bodyAbs(T, t), a2 = Math.atan2(tp.y - sp.y, tp.x - sp.x), ideal = Math.PI - n2 * at, cur = a2 - a1; let wait = ((cur - ideal) % TAU + TAU) % TAU / (n1 - n2); if (wait < 0) wait += TAU / Math.abs(n1 - n2);
      const assist = BODY_ORDER.filter(id2 => { const X = BODIES[id2]; return X.parent === star.id && X.type === 'gas' && X.orbitR > Math.min(r1, r2) && X.orbitR < Math.max(r1, r2); }).map(id2 => BODIES[id2].name);
      return { T, dvE, dvC, at, wait, assist, phase: ((ideal * 180 / Math.PI) % 360 + 360) % 360 }; }).sort((a, b) => a.T.orbitR - b.T.orbitR);
    let h = `<p class="muted" style="font-size:12px">Depuis <b>${P.name}</b> (orbite basse) autour de ${star.name}. Transferts de Hohmann : éjection, durée, capture en orbite basse et prochaine fenêtre de lancement.</p>`;
    h += rows.map(R => `<div class="card" style="margin-bottom:6px;font-size:12.5px"><b>${R.T.name}</b> <small class="muted">${R.T.type === 'gas' ? 'géante' : 'planète'}</small><br>Éjection <b>${fmtV(R.dvE)}</b> · capture <b>${fmtV(R.dvC)}</b> · total ≈ ${fmtV(R.dvE + R.dvC)}<br>Voyage ${fmtT(R.at)} · angle de phase idéal ${R.phase.toFixed(0)}°<br>${R.wait < 2 * DAY ? '🟢 <b>Fenêtre ouverte</b>' : '⏳ Prochaine fenêtre dans <b>' + fmtT(R.wait) + '</b>'}${R.assist.length ? '<br><span class="muted">🪐 Assistance gravitationnelle possible via ' + R.assist.join(', ') + ' (rebond pour gagner de la vitesse gratuitement).</span>' : ''}</div>`).join('');
    if (v && v.kind === 'ship') { const S = stageDvs(v); if (S.length) h += '<div class="sec">Δv par étage (vide)</div><div class="card mono" style="font-size:12px">' + S.map((d, i) => 'Étage ' + (i + 1) + ' : ' + fmtV(d)).join('<br>') + '<br><b>Total ' + fmtV(S.reduce((a, b) => a + b, 0)) + '</b></div>'; }
    sheet('🧭 Planificateur de missions', h); }
  function stageDvs(v) { try { return stageStats(v.parts, 0).filter(x => x.eng && x.dv > 1).map(x => x.dv); } catch (e) { return []; } }

  /* ================= C2. Bras robotique : pose de capture ================= */
  function armTick(t) { if (!sceneOK()) return; const v = activeV(); if (!v || v.kind !== 'ship' || !inFlight()) return; const reach = typeof armReach === 'function' ? armReach(v) : 0; if (!reach) return;
    const e = GFX.F.vmeshes.get(v.id), deps = e && e.obj.userData.deps; if (!deps) return; let near = null, nd = 1e9;
    for (const o of U().vessels) { if (o === v || o.dead || o.kind !== 'ship' || o.body !== v.body || o.landed) continue; const s = stateIn(o, U().t, v.pl), d = Math.hypot(s[0] - v.x, s[1] - v.y); if (d < nd) { nd = d; near = o; } }
    const k = near && nd < reach * 2.5 ? clamp(1 - (nd - 2) / (reach * 2.5), 0, 1) : 0;
    for (const d of deps) if (d.kind === 'arm' && d.cur > 0.9) { d.piv.rotation.z = -0.35 * k + 0.05 * Math.sin(t * 2) * k; d.piv.rotation.y = 0.5 * k * Math.sin(t * 0.7); const cl = d.piv.children[d.piv.children.length - 1]; if (cl) cl.rotation.x = k > 0.8 ? Math.sin(t * 6) * 0.3 : 0; }
    if (near && nd < reach && !armTick.told) { armTick.told = true; toast('🦾 Le bras robotique est à portée de ' + esc(near.name) + ' : approche doucement (moins de 3 m/s), il l\'attrape et le ramène.'); } if (!near || nd > reach * 3) armTick.told = false; }
  if (typeof aliasV === 'function') { const _al = aliasV; aliasV = function (from, to) { const a = activeV(), arm = a && typeof armReach === 'function' && armReach(a); _al(from, to); if (arm) toast('🦾 Capture réussie : le bras robotique a ramené le module et l\'a amarré.', true); }; }

  /* ================= C3. Volets ================= */
  const _wa = wingArea; wingArea = function (v) { let s = _wa(v); const sp = Math.hypot(v.vx, v.vy); if (sp < 250 && gearOn(v)) forEachInst(v.parts, (p, d) => { if (d.flap) s += d.wing * p.n * (d.flap - 1); }); return s; };

  /* ================= C4. Habitats rotatifs : moral ================= */
  function ringTick(dd) { for (const v of U().vessels) { if (v.dead || v.kind !== 'ship' || !v.crew || !v.crew.length) continue; let ring = 0; forEachInst(v.parts, (p, d) => { if (d.shape === 'gravRing') ring += p.n || 1; }); if (!ring) continue;
      for (const id of v.crew) { const k = G.crew.find(x => x.id === id); if (k) k.mor = clamp((k.mor ?? 70) + Math.min(1, 0.6 * ring) * dd, 0, 100); } } }
  TICKS.push(ringTick);

  /* ================= D1. Colonies en 3D ================= */
  const COLG = {};
  function colMesh(c, seed) { if (c.layout && window.colMeshLayout) return window.colMeshLayout(c, seed); const g = new THREE.Group(), M = c.mods || {}, mk = (geo, col, em) => new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.2, emissive: em || 0x000000, emissiveIntensity: em ? 0.9 : 0 }));
    let n = 0; const place = (o, r) => { const a = n * 2.399 + seed, d = 18 + Math.sqrt(n) * 14; o.position.set(Math.cos(a) * d, r || 0, Math.sin(a) * d); g.add(o); n++; };
    for (let i = 0; i < (M.hab || 0) + 1; i++) { const d = mk(new THREE.SphereGeometry(7, 20, 10, 0, TAU, 0, Math.PI / 2), 0xdfe6ee); place(d); const w = mk(new THREE.CylinderGeometry(7.05, 7.05, 0.6, 20), 0x334455, 0xffc46b); w.position.copy(d.position); w.position.y = 1.2; g.add(w); }
    for (let i = 0; i < (M.serre || 0); i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(6, 18, 9, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7fe0a0, transparent: true, opacity: 0.55, roughness: 0.1, emissive: 0x1d6b33, emissiveIntensity: 0.5 })); place(d); }
    for (let i = 0; i < (M.o2 || 0); i++) { const d = mk(new THREE.CylinderGeometry(2.2, 2.2, 9, 14), 0xc8d4e0); place(d, 4.5); }
    for (let i = 0; i < (M.atelier || 0); i++) { const d = mk(new THREE.BoxGeometry(10, 5, 8), 0x8a95a5); place(d, 2.5); }
    for (let i = 0; i < (M.labo || 0); i++) { const d = mk(new THREE.CylinderGeometry(4, 4, 6, 16), 0xf0f2f5, 0x5ab0ff); d.material.emissiveIntensity = 0.25; place(d, 3); }
    for (let i = 0; i < Math.min(30, c.pop || 0); i++) { const d = mk(new THREE.BoxGeometry(3, 2.6, 3), 0xd8c9b0, 0xffd27a); d.material.emissiveIntensity = 0.35; place(d, 1.3); }
    for (let i = 0; i < 6 + Math.min(10, n); i++) { const a = i * 1.1 + seed, d = 26 + (i % 4) * 16, post = mk(new THREE.CylinderGeometry(0.2, 0.25, 6, 6), 0x5a6270); post.position.set(Math.cos(a) * d, 3, Math.sin(a) * d); g.add(post); const bulb = mk(new THREE.SphereGeometry(0.55, 8, 6), 0xfff2d0, 0xffd08a); bulb.position.set(post.position.x, 6.2, post.position.z); g.add(bulb); }
    g.traverse(o => { if (o.material && o.material.emissiveIntensity) o.material.userData.e0 = o.material.emissiveIntensity; });
    const lamp = new THREE.PointLight(0xffd9a0, 1.2, 120, 2); lamp.position.y = 12; g.add(lamp); g.userData.lamp = lamp; return g; }
  function colony3DTick() { if (!sceneOK()) return; const a = activeV(), keep = {};
    if (a && inFlight() && G.col) for (const id in G.col) { const b = vById(+id); if (!b || b.dead || !b.landed || b.body !== a.body) continue; const c = G.col[id], key = JSON.stringify(c.mods) + '|' + Math.min(30, c.pop || 0) + '|' + JSON.stringify(c.layout || 0) + '|' + JSON.stringify([c.terr || 0, c.links || 0, (c.rov || []).length, c.ice42 || 0, (G.tfS || {})[b.body] || 0]);
      let e = COLG[id]; if (!e || e.key !== key) { if (e) GFX.F.sc.remove(e.g); e = COLG[id] = { key, g: colMesh(c, +id) }; GFX.F.sc.add(e.g); }
      let s = [b.x, b.y, 0, 0], dz = 0; if (b.pl !== a.pl && typeof rebase === 'function') { const rb = rebase(s, b.pl, a.pl); s = rb.s; dz = rb.z; } const dx = s[0] - a.x, dy = s[1] - a.y;
      if (Math.hypot(dx, dy) > 40000) { e.g.visible = false; keep[id] = 1; continue; } const th = Math.atan2(b.y, b.x), sr = surfaceAt(BODIES[b.body], th, b.pl).r;
      e.g.position.set(Math.cos(th) * sr - a.x, Math.sin(th) * sr - a.y, dz); e.g.rotation.set(0, 0, th - Math.PI / 2); e.g.position.x += Math.cos(th + Math.PI / 2) * 40; e.g.position.y += Math.sin(th + Math.PI / 2) * 40; e.g.visible = true;
      const night = !(sunFactor(b) > 0); e.g.userData.lamp.intensity = night ? 1.8 : 0.2; if (e.night !== night) { e.night = night; e.g.traverse(o => { const m = o.material; if (m && m.userData.e0) m.emissiveIntensity = m.userData.e0 * (night ? 2.6 : 0.45); }); } keep[id] = 1; }
    for (const id in COLG) if (!keep[id]) { GFX.F.sc.remove(COLG[id].g); delete COLG[id]; } }

  /* ================= D2. Fabrication ================= */
  function madeTick() { const t = tallyOf('made:PRT'); if (t >= 2) completeMission('made1'); }
  const _rAdd = resAdd; resAdd = function (v, k, a) { const r = _rAdd(v, k, a); if (k === 'PRT' && a > 0 && v && v.body !== 'terra' && typeof tally === 'function') tally('made:PRT', a); return r; };

  /* ================= D3. Commerce entre galaxies ================= */
  const GAL_MUL = { helios: { ORE: 1, ICE: 1, MET: 1, GAS: 1, HE3: 1, CRY: 1.6, BGZ: 1.5, PRT: 1 }, astree: { ORE: 1.3, ICE: 1.6, MET: 0.8, GAS: 1.2, HE3: 1.4, CRY: 0.6, BGZ: 0.7, PRT: 1.8 }, ondine: { ORE: 1.6, ICE: 0.7, MET: 1.9, GAS: 1.4, HE3: 0.8, CRY: 1.2, BGZ: 2.2, PRT: 2.4 }, rubis: { ORE: 1.2, ICE: 1.3, MET: 2.2, GAS: 0.9, HE3: 1.7, CRY: 2.0, BGZ: 1.6, PRT: 2.8 } };
  const BUYK = { LF: 1500, XE: 25000, LH: 3500, LS: 300, O2: 40 };
  function price(res, sys) { const day = U().t / DAY, k = res.charCodeAt(0) + res.charCodeAt(1) * 3; return Math.round(RES_INFO[res].price * ((GAL_MUL[sys] || {})[res] || 1) * (1 + 0.18 * Math.sin(day / 37 + k) + 0.07 * Math.sin(day / 9 + k * 2))); }
  function tradeHost(v) { if (!v || v.kind !== 'ship' || v.dead) return null; if (partFlag(v, 'trade')) return v; for (const o of U().vessels) if (o !== v && !o.dead && o.kind === 'ship' && o.body === v.body && partFlag(o, 'trade')) { const s = stateIn(o, U().t, v.pl); if (Math.hypot(s[0] - v.x, s[1] - v.y) < 3000) return o; } return null; }
  function tradeSheet() { const v = activeV(), host = tradeHost(v); if (!host) { toast('Aucun comptoir à moins de 3 km.'); return; } const sys = vSys(v);
    let h = `<p class="muted" style="font-size:12px">Comptoir <b>${esc(host.name)}</b> — cours de ${({ helios: 'la galaxie d\'Hélios', astree: 'la galaxie d\'Astrée', ondine: 'la Nébuleuse d\'Ondine' })[sys]}. Les cours suivent des cycles réguliers (prévisibles).</p><div class="sec">Vendre</div>`;
    const sell = MINED.concat(['PRT']).filter(k => resTotal(v, k) > 1e-3); h += sell.length ? sell.map(k => `<div class="apg"><div class="grow">${RES_INFO[k].ic} ${RES_INFO[k].name} · ${resTotal(v, k).toFixed(2)} t<br><small class="muted">${money(price(k, sys))} / t (Terra : ${money(RES_INFO[k].price)})</small></div><button data-sell="${k}" class="btn-accent">Vendre</button></div>`).join('') : '<p class="muted">Rien à vendre à bord.</p>';
    h += '<div class="sec">Acheter</div>' + Object.keys(BUYK).filter(k => resCap(v, k) > 0).map(k => { const p = Math.round(BUYK[k] * (sys === 'helios' ? 1.3 : 2.2)), free = resCap(v, k) - resTotal(v, k); return `<div class="apg"><div class="grow">${(RES_LBL[k] || ['', k])[0]} ${(RES_LBL[k] || ['', k])[1]} · place ${free.toFixed(2)}<br><small class="muted">${money(p)} / unité</small></div><button data-buy="${k}" ${free < 1e-3 ? 'disabled' : ''}>Remplir</button></div>`; }).join('');
    sheet('💱 Comptoir', h, B => { B.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => { const k = b.dataset.sell, q = resTotal(v, k), val = Math.round(q * price(k, sys)); resDraw(v, k, q); if (usesFunds()) G.funds += val; G.tradeSum = (G.tradeSum || 0) + val; if (G.tradeSum >= 1e6) completeMission('trade1'); toast('💱 Vendu ' + q.toFixed(2) + ' t de ' + RES_INFO[k].name + ' : ' + money(val)); tradeSheet(); });
      B.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const k = b.dataset.buy, p = Math.round(BUYK[k] * (sys === 'helios' ? 1.3 : 2.2)); let q = resCap(v, k) - resTotal(v, k); if (usesFunds()) q = Math.min(q, G.funds / p); if (q < 1e-3) { toast('Fonds insuffisants.'); return; } resAdd(v, k, q); if (usesFunds()) G.funds -= q * p; toast('⛽ Plein fait : ' + money(q * p)); tradeSheet(); }); }); }

  /* ================= D4. Équipage : scaphandres et noms, carrières ================= */
  const SUIT = { terra: 0xf2f4f7, rubra: 0xf2c9a8, eden: 0xd8f0dc, mirage: 0xf0dcb0, nacre: 0xe6dcff, abysse: 0xcfe6f5, glacia: 0xdfeefa, vespera: 0xe8d6f2 };
  function crewLookTick(t) { if (!sceneOK()) return; const v = activeV(); try { const m = GFX.mat ? GFX.mat('suit') : null; if (m && v) m.color.setHex(SUIT[v.body] || 0xf2f4f7); } catch (e) { }
    for (const [id, e] of GFX.F.vmeshes) { const o = vById(id); if (!o || o.kind !== 'eva' || !e.obj) continue; if (!e.obj.userData.tag) { const k = G.crew.find(x => x.id === o.crew[0]); if (!k) continue; const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = 'rgba(10,16,28,.75)'; c.fillRect(0, 8, 256, 48); c.fillStyle = '#fff'; c.font = 'bold 28px system-ui'; c.textAlign = 'center'; c.fillText((ROLES[k.role] ? ROLES[k.role].ic + ' ' : '') + k.name, 128, 43);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true })); sp.scale.set(2.4, 0.6, 1); sp.position.y = 1.6; e.obj.add(sp); e.obj.userData.tag = sp; }
      const inner = e.obj.children[0]; if (inner && !o.landed) inner.position.y = Math.sin(t * 1.3 + id) * 0.04; } }
  const ROLES = { pilote: { ic: '🧑‍✈️', n: 'Pilote', d: 'Atterrissages plus tolérants (+30 % de vitesse d\'impact encaissée).' }, ingenieur: { ic: '🔧', n: 'Ingénieur·e', d: 'Répare le bouclier thermique en vol et foreuses +25 %.' }, scientifique: { ic: '🔬', n: 'Scientifique', d: '+20 % de science sur les expériences.' } };
  const _sb = sciBonus; sciBonus = function (v) { let s = _sb(v); if (v && v.crew && v.crew.some(id => (G.crew.find(k => k.id === id) || {}).role === 'scientifique')) s *= 1.2; return s; };
  const _lt = legTol; legTol = function (v) { let l = _lt(v); if (v && v.crew && v.crew.some(id => (G.crew.find(k => k.id === id) || {}).role === 'pilote')) l *= 1.3; return l; };
  function rolesSheet() { const L = G.crew.filter(k => k.status !== 'dead'); sheet('🎖 Carrières de l\'équipage', '<p class="muted" style="font-size:12px">Choisis une spécialité pour chaque astronaute. Elle agit quand la personne est à bord.</p>' + Object.values(ROLES).map(r => `<div style="font-size:12px">${r.ic} <b>${r.n}</b> — ${r.d}</div>`).join('') + '<div style="height:8px"></div>' +
    L.map(k => `<div class="apg"><div class="grow">${esc(k.name)}<br><small class="muted">${k.status === 'flight' ? 'en mission' : 'au sol'} · XP ${k.xp || 0}</small></div>${Object.keys(ROLES).map(r => `<button data-rl="${k.id}:${r}" class="${k.role === r ? 'btn-accent' : ''}">${ROLES[r].ic}</button>`).join('')}</div>`).join(''),
    B => B.querySelectorAll('[data-rl]').forEach(b => b.onclick = () => { const [id, r] = b.dataset.rl.split(':'), k = G.crew.find(x => String(x.id) === id); if (k) { k.role = k.role === r ? null : r; save(); rolesSheet(); } })); }

  /* ================= E1. Synchro cloud automatique ================= */
  setInterval(() => { try { if (typeof CLOUD !== 'undefined' && CLOUD.state === 'on' && !CLOUD.busy && !CLOUD.hold && !document.hidden && typeof cloudCheck === 'function') cloudCheck(false); } catch (e) { } }, 180000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { try { if (typeof CLOUD !== 'undefined' && CLOUD.state === 'on' && !CLOUD.busy && typeof cloudCheck === 'function') cloudCheck(false); } catch (e) { } }, 1500); });

  /* ================= E2. Astuces contextuelles ================= */
  const TIPS = [
    ['jumpTech', () => techDone('jumpTech'), '🌀 Moteur de saut', 'Construis un vaisseau avec le moteur Hypérion et une grosse batterie. Sors de la sphère d\'influence de ta planète (orbite autour d\'Hélios) puis touche 🌀.'],
    ['gate', () => techDone('gateTech'), '🌀 Portes de saut', 'Un Cœur de porte + 4 Segments assemblés en orbite = une porte permanente. Ajoute des panneaux ou un réacteur : chaque passage puise 25 000 ⚡ dans la porte.'],
    ['map', () => techDone('mapping') || techDone('prospect'), '🛰 Cartographie', 'Mets un scanner en orbite polaire (inclinaison 90° dans l\'autopilote) : la carte se remplit sous le satellite. Suis la progression avec 🛰 Carto sur la carte.'],
    ['yard', () => techDone('yardTech'), '🏗 Chantier orbital', 'Ajoute le module Forge à une station avec des métaux : au lancement, le hangar te proposera de construire directement là-haut.'],
    ['sub', () => techDone('oceanTech'), '🌊 Sous-marin', 'Pose une coque Nautile sur un océan (Terra, Thalassa, Éden) : les boutons ⬇ ⬆ apparaissent pour plonger. Sous 150 m, c\'est le biome Abysses.'],
    ['trade', () => techDone('industry2'), '💱 Industrie et commerce', 'L\'atelier Ruche transforme les métaux en pièces fabriquées (lancements gratuits depuis un chantier). Le comptoir Agora achète tes ressources au cours local.'],
    ['col', () => G.col && Object.keys(G.col).length > 0, '🏕 Colonie', 'Ta colonie apparaît maintenant en 3D autour de la base : dômes, serres et maisons grandissent avec elle.'],
    ['sig', () => (G.sig || 0) > 0, '📡 Le signal', 'Le radiotélescope capte quelque chose. Plus il est loin d\'Astrée, plus il décode vite : suis le pourcentage dans 🌌 Galaxies.'],
  ];
  function techDone(id) { return sandbox() || (G.tech && (Array.isArray(G.tech) ? G.tech.includes(id) : G.tech[id])); }
  function tipsTick() { if (modalOpen || UIP.tips === false || (screen !== 'center' && screen !== 'flight')) return; G.tips = G.tips || {}; for (const [id, f, t, d] of TIPS) { if (G.tips[id]) continue; let ok = false; try { ok = f(); } catch (e) { } if (!ok) continue; G.tips[id] = 1;
      if (sandbox() && !G.tipsSand) continue; modal('<h2>💡 ' + t + '</h2><p>' + d + '</p>', [{ label: 'Ne plus afficher d\'astuces', fn: () => { UIP.tips = false; uipSave(); } }, { label: 'Merci !', cls: 'btn-accent' }]); return; } }

  /* ================= Interface et boucle ================= */
  function initUI() {
    const mt = $('#mapTools'); if (mt && !$('#bPlan')) { const b = document.createElement('button'); b.id = 'bPlan'; b.textContent = '🧭 Planifier'; b.onclick = plannerSheet; mt.appendChild(b); }
    if (mt && !$('#bRelic')) { const b = document.createElement('button'); b.id = 'bRelic'; b.className = 'hidden'; b.textContent = '🏛 Indice'; b.onclick = () => { const R = relicNext(); if (R) sheet('🏛 ' + R.name, '<p class="prose">' + esc(R.clue) + '</p><p class="muted">Fragments retrouvés : ' + Object.keys(G.relic || {}).length + ' / 3</p>'); }; mt.appendChild(b); }
    const side = $('#sideBtns'); if (side && !$('#bRp3')) { const b = document.createElement('button'); b.id = 'bRp3'; b.setAttribute('aria-label', 'Replay 3D'); b.textContent = '🎥'; b.onclick = rpStart; side.appendChild(b);
      const t2 = document.createElement('button'); t2.id = 'bTrade'; t2.className = 'hidden'; t2.setAttribute('aria-label', 'Comptoir'); t2.textContent = '💱'; t2.onclick = tradeSheet; side.appendChild(t2); }
    if (!$('#subBox')) { const sb = document.createElement('div'); sb.id = 'subBox'; sb.className = 'hidden'; sb.innerHTML = '<button id="subDn">⬇</button><span id="subD" class="mono">0 m</span><button id="subUp">⬆</button>'; ($('#scr-flight') || document.body).appendChild(sb);
      const hold = (id, d) => { const b = sb.querySelector(id); const on = e => { e.preventDefault(); SUB.dir = d; }, off = () => { SUB.dir = 0; }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off); };
      hold('#subDn', 1); hold('#subUp', -1); }
    const grid = document.querySelector('.hub-grid'); if (grid && !$('#facRoles')) { const b = document.createElement('button'); b.className = 'fac'; b.id = 'facRoles'; b.innerHTML = '<span class="ic">🎖</span><span class="t">Carrières</span><span class="d">Pilote, ingénieur·e, scientifique</span>'; b.onclick = rolesSheet; grid.insertBefore(b, grid.querySelector('[data-go="archives"]')); }
    requestAnimationFrame(loop); }
  let lastT = null, n = 0, pT = performance.now();
  function loop() { requestAnimationFrame(loop);
    try { if (typeof G === 'undefined' || !G.u) return; const now = performance.now(), rdt = Math.min(0.1, (now - pT) / 1000), ft = now / 1000; pT = now; n++;
      const t = U().t; if (lastT == null || t < lastT) lastT = t; const dG = t - lastT; if (dG > 0) { lastT = t; for (const f of TICKS) f(dG / DAY, dG); }
      if (inFlight()) { subTick(rdt); gateRingTick(ft); geyTick(rdt, ft); stormTick(rdt); armTick(ft); crewLookTick(ft); if (n % 10 === 0) colony3DTick(); if (n % 8 === 0) rpRec(); }
      if (n % 15 === 0) { chipTick(); gasTick(); const tb = $('#bTrade'); if (tb) tb.classList.toggle('hidden', !(inFlight() && tradeHost(activeV()))); const rb = $('#bRp3'); if (rb) rb.classList.toggle('hidden', !inFlight() || RP.on); }
      if (n % 60 === 0) { relicTick(); madeTick(); const rb2 = $('#bRelic'); if (rb2) rb2.classList.toggle('hidden', !relicNext()); } if (n % 240 === 0) tipsTick();
    } catch (e) { console.error(e); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI); else initUI();
  window.__f25 = { RP, rpStart, rpStop, plannerSheet, tradeSheet, rolesSheet, price, RELICS, relicTick, gasTick, subTick, SUB, colony3DTick, COLG, shieldTick, TICKS, stageDvs, tipsTick };
})();
