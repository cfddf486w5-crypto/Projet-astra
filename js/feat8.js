/* ================= v34 : limites levées — pilote auto prudent, ralenti, lampe frontale, grottes en 3D, abri anti-radiations ================= */
(function () {
  'use strict';
  const inFlight = () => typeof screen !== 'undefined' && screen === 'flight';
  const near = (v, a, d) => { if (a.body !== v.body) return false; const b = BODIES[v.body]; return Math.abs(angDiff(Math.atan2(v.y, v.x), a.th)) * b.R < d; };

  /* ---------- 1. Pilote auto : refuse un atterrissage propulsé impossible (poussée < gravité, sans parachutes) ---------- */
  function landBodies(g, out) { if (!g) return out; if (g.type === 'land') out.push(g.body); return landBodies(g.then, out); }
  function bestTWR(v, b) { const g = b.mu / (b.R * b.R), m = geom(v.parts).M; let best = 0; try { for (const s of stageStats(v.parts, 0)) if (s.fuel > 1e-4 && s.thrust > 0) best = Math.max(best, s.thrust / Math.max(0.01, (s.m0 || m)) / g); } catch (e) { } if (!best) { const t = apThrust(v); best = t.F / Math.max(0.01, t.m) / g; } return best; }
  window.landCheck = function (v, goal) { for (const id of landBodies(goal, [])) { const b = BODIES[id]; if (!b || b.type === 'gas' || b.type === 'star') continue; if (useChutes(v, b)) continue; const twr = bestTWR(v, b);
      if (twr < 1.05) return `Atterrissage impossible sur ${b.name} : la poussée de ce vaisseau (rapport poussée/poids ${twr.toFixed(2)}) est plus faible que la gravité${b.atmo ? ' et il n\'a pas de parachutes' : ''}. ${b.atmo && b.rho0 >= 0.5 ? 'Ajoute des parachutes ou un moteur plus puissant.' : 'Ajoute un moteur plus puissant ou allège le vaisseau.'}`; } return null; };
  const _as = apStart; apStart = function (v, goal) { if (v && goal && !goal.force) { const e = landCheck(v, goal); if (e) return e; } return _as(v, goal); };

  /* ---------- 2. Ralenti ---------- */
  const _adv = advance; advance = function (T) { if (RT.slow && (RT.warp || 0) === 0 && inFlight()) T *= 0.25; return _adv(T); };
  { const side = document.querySelector('#sideBtns'); if (side) { const b = document.createElement('button'); b.id = 'bSlow'; b.setAttribute('aria-label', 'Ralenti'); b.textContent = '🐢'; b.onclick = () => { RT.slow = !RT.slow; b.classList.toggle('on', !!RT.slow); toast(RT.slow ? '🐢 Ralenti ×¼ : idéal pour les séparations et les atterrissages.' : '▶ Vitesse normale.'); }; side.appendChild(b);
    setInterval(() => { if ((RT.warp || 0) > 0 && RT.slow) { RT.slow = false; b.classList.remove('on'); } }, 500); } }

  /* ---------- 3. Lampe frontale visible ---------- */
  setInterval(() => { try { const F = GFX.F; if (!F || !F.vmeshes || !inFlight()) return; const v = activeV();
      for (const [id, e] of F.vmeshes) { const o = vById(id); if (!o || o.kind !== 'eva') continue; let L = e.obj.userData.lamp;
        if (!L) { L = new THREE.SpotLight(0xfff2d0, 0, 60, 0.45, 0.5, 1.6); L.position.set(0, 1.62, 0.18); const tg = new THREE.Object3D(); tg.position.set(0, 1.1, 8); e.obj.add(tg); L.target = tg; e.obj.add(L);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6dd })); bulb.position.set(0, 1.64, 0.17); e.obj.add(bulb); e.obj.userData.lamp = L; e.obj.userData.bulb = bulb; }
        const dark = (typeof localSun === 'function' && o.landed && localSun(o) < 0.08) || ANOMS.some(a => a.kind === 'cave' && near(o, a, 150)) || sunFactor(o) < 0.05, on = o.lampOn != null ? o.lampOn : dark;
        L.intensity = on ? 3.2 : 0; e.obj.userData.bulb.visible = on; }
      void v; } catch (e) { } }, 300);

  /* ---------- 4. Grottes en 3D : visite intérieure ---------- */
  const _oc = window.openCave;
  window.openCave = function (e) { _oc(e); try { const B = document.querySelector('#sheetB'), top = B && B.firstElementChild; if (!top) return; const a = ANOMS.find(x => x.kind === 'cave' && near(e, x, 90)); if (!a) return;
    const cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:220px;border-radius:12px;display:block;margin-bottom:10px;touch-action:none;background:#000'; top.replaceWith(cv);
    const hint = document.createElement('p'); hint.className = 'muted'; hint.style.cssText = 'font-size:11px;margin:-6px 0 8px'; hint.textContent = 'Glisse le doigt pour regarder autour de toi. Ta lampe frontale éclaire la galerie.'; cv.after(hint);
    caveScene(cv, a); } catch (er) { } };
  function caveScene(cv, a) { const W = cv.clientWidth || 340, H = 220, ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.setSize(W, H, false);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, W / H, 0.05, 200); sc.fog = new THREE.FogExp2(0x000000, 0.06);
    const rub = a.body === 'rubra', rockC = rub ? 0x6a3424 : 0x5c5c60, cryC = rub ? 0x6fc4ff : 0xffd27a;
    // galerie : un tube déformé vu de l'intérieur
    const g = new THREE.CylinderGeometry(4.2, 4.2, 90, 36, 60, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ang = Math.atan2(z, x), n = 1 + 0.22 * Math.sin(ang * 3 + y * 0.31) + 0.14 * Math.sin(ang * 7 - y * 0.77) + 0.08 * Math.sin(y * 1.9 + ang * 11); let r = 4.2 * n; if (Math.sin(ang) < -0.55) r *= 0.82; P.setXYZ(i, Math.cos(ang) * r, y, Math.sin(ang) * r); }
    g.computeVertexNormals(); const tube = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: rockC, roughness: 0.95, metalness: 0.05, side: THREE.BackSide, flatShading: true })); tube.rotation.x = Math.PI / 2; sc.add(tube);
    // cristaux lumineux et stalactites
    const cm = new THREE.MeshStandardMaterial({ color: cryC, emissive: cryC, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 70; i++) { const z = -4 - i * 1.1, ang = (i * 2.399) % (Math.PI * 2), r = 3.3, c = new THREE.Mesh(new THREE.ConeGeometry(0.12 + (i % 4) * 0.06, 0.6 + (i % 5) * 0.35, 6), (i % 3 && a.body !== 'rubra') ? new THREE.MeshStandardMaterial({ color: rockC, roughness: 1 }) : cm);
      c.position.set(Math.cos(ang) * r, Math.sin(ang) * r, z); c.lookAt(0, 0, z); c.rotateX(-Math.PI / 2); sc.add(c); }
    const frost = new THREE.Mesh(new THREE.PlaneGeometry(6, 90), new THREE.MeshStandardMaterial({ color: rub ? 0xdfe8f0 : 0x77777a, roughness: 0.6, metalness: 0 })); frost.rotation.x = -Math.PI / 2; frost.position.set(0, -3.3, -45); sc.add(frost);
    sc.add(new THREE.AmbientLight(0x404858, 0.12)); const lamp = new THREE.SpotLight(0xfff0d0, 4, 40, 0.55, 0.45, 1.4); cam.add(lamp); lamp.position.set(0.15, -0.1, 0); const tg = new THREE.Object3D(); tg.position.set(0, -0.3, -5); cam.add(tg); lamp.target = tg; sc.add(cam);
    const glow = new THREE.PointLight(cryC, 0.8, 12); sc.add(glow);
    let yaw = 0, pitch = 0, px = null, py = 0, t0 = performance.now();
    cv.onpointerdown = ev => { px = ev.clientX; py = ev.clientY; cv.setPointerCapture(ev.pointerId); }; cv.onpointermove = ev => { if (px == null) return; yaw -= (ev.clientX - px) * 0.006; pitch = Math.max(-0.9, Math.min(0.9, pitch - (ev.clientY - py) * 0.006)); px = ev.clientX; py = ev.clientY; }; cv.onpointerup = () => { px = null; };
    (function loop() { if (!document.body.contains(cv)) { ren.dispose(); g.dispose(); return; } requestAnimationFrame(loop); const t = (performance.now() - t0) / 1000, z = -2 - Math.min(70, t * 1.6), bob = Math.sin(t * 3.2) * 0.06;
      cam.position.set(Math.sin(t * 0.4) * 0.4, -1.2 + bob, z); cam.rotation.set(pitch + Math.sin(t * 0.7) * 0.03, yaw + Math.sin(t * 0.25) * 0.15, 0, 'YXZ'); glow.position.set(Math.sin(t) * 2, 1.5, z - 6); glow.intensity = 0.6 + 0.3 * Math.sin(t * 2.3); ren.render(sc, cam); })(); }

  /* ---------- 5. Grottes : abri naturel contre les radiations ---------- */
  const caveNear = v => v && v.landed && ANOMS.some(a => a.kind === 'cave' && near(v, a, 2000));
  const _rs = radShieldOf; radShieldOf = function (v) { const s = _rs(v); return caveNear(v) ? Math.max(s, 0.8) : s; };
  setInterval(() => { try { for (const v of U().vessels) { if (v.dead || !caveNear(v) || !v.crew || !v.crew.length || v._caveN) continue; v._caveN = 1; if (v === activeV()) note('🕳 Base à l\'abri d\'une grotte : les radiations y sont réduites de 80 %. L\'équipage dort sous la roche.'); } } catch (e) { } }, 3000);
  setInterval(() => { try { const t = U().t; for (const v of U().vessels) { if (v.dead || !caveNear(v)) continue; const dd = Math.min(5, Math.max(0, (t - (v._cvT || t)) / DAY)); v._cvT = t; for (const id of v.crew || []) { const k = G.crew.find(x => x.id === id); if (k) k.mor = Math.min(100, (k.mor ?? 70) + 0.8 * dd); } } } catch (e) { } }, 5000);
})();
