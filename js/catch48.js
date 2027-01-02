/* ==========================================================================
   v48 — A. LES BRAS DE LA TOUR
   La tour d'attrapage referme ses deux bras sous les ailerons en grille du
   premier étage : pas de pieds à transporter, mais un point d'arrivée précis.
   Décor 3D (tour en treillis, chariot, bras, table de lancement), récupération
   en vol automatique, modèle de fusée sans pieds, achat de la tour.
   Repères réels : tour environ deux fois plus haute que le booster, bras qui
   se referment dans les toutes dernières secondes, appuis près du haut de
   l'étage, « Go » refusé si la tour ou la météo ne convient pas.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined' || !window.FX46) return;
  const T = THREE, cl = (x, a, b) => Math.max(a, Math.min(b, x)), cl01 = x => cl(x, 0, 1), PIP = FX46.PIP, rnd = (a, b) => a + Math.random() * (b - a);
  const GY = -0.3, PIN = 1.25, AX = -9; // appuis à 1,25 m sous le sommet ; axe de la tour à 9 m du point d'arrivée
  const armY = H => Math.max(13, H - PIN + 4);
  const hc = gm => armY(gm.H) - (gm.H - PIN); // hauteur du bas de la tuyère quand la fusée repose sur les bras

  /* ---------- géométrie : boîtes fusionnées (un seul objet par matériau) ---------- */
  function boxes(L) { const P = [], N = [], m = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
    for (const [x, y, z, w, h, d, rx, ry, rz] of L) { const g = new T.BoxGeometry(w, h, d).toNonIndexed(); q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)); m.compose(new T.Vector3(x, y, z), q, one); g.applyMatrix4(m); P.push(g.attributes.position.array); N.push(g.attributes.normal.array); }
    const g = new T.BufferGeometry(), cat = A => { const n = A.reduce((a, x) => a + x.length, 0), o = new Float32Array(n); let i = 0; for (const x of A) { o.set(x, i); i += x.length; } return o; }; g.setAttribute('position', new T.BufferAttribute(cat(P), 3)); g.setAttribute('normal', new T.BufferAttribute(cat(N), 3)); return g; }
  // barre entre deux points du plan xy, à la profondeur z (ou du plan zy à l'abscisse x)
  const barXY = (L, x0, y0, x1, y1, z, t) => L.push([(x0 + x1) / 2, (y0 + y1) / 2, z, Math.hypot(x1 - x0, y1 - y0), t, t, 0, 0, Math.atan2(y1 - y0, x1 - x0)]);
  const barZY = (L, z0, y0, z1, y1, x, t) => L.push([x, (y0 + y1) / 2, (z0 + z1) / 2, t, t, Math.hypot(z1 - z0, y1 - y0), -Math.atan2(y1 - y0, z1 - z0), 0, 0]);

  function buildTower(sc) {
    const root = new T.Group(), ST = new T.MeshStandardMaterial({ color: 0x5b6570, roughness: 0.62, metalness: 0.45 }), DK = new T.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.7, metalness: 0.35 }), YE = new T.MeshStandardMaterial({ color: 0xc9a02e, roughness: 0.6, metalness: 0.2 });
    const TH = 27, w = 1.7, L = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.push([AX + sx * w, TH / 2, sz * w, 0.34, TH, 0.34]);
    const nb = 9, bh = TH / nb; for (let i = 0; i < nb; i++) { const y0 = i * bh, y1 = y0 + bh; for (const s of [-1, 1]) { L.push([AX, y1, s * w, 2 * w, 0.18, 0.18]); L.push([AX + s * w, y1, 0, 0.18, 0.18, 2 * w]); const f = i % 2 ? 1 : -1; barXY(L, AX - w * f, y0, AX + w * f, y1, s * w, 0.13); if (s < 0) barZY(L, -w * f, y0, w * f, y1, AX + s * w, 0.13); } }
    // toit, grue, paratonnerre, escalier
    L.push([AX, TH + 0.15, 0, 2 * w + 0.7, 0.3, 2 * w + 0.7]); L.push([AX + 0.6, TH + 1.1, 0, 0.5, 1.8, 0.5]); barXY(L, AX - 2.6, TH + 2.1, AX + 5.2, TH + 2.1, 0, 0.3); barXY(L, AX + 0.6, TH + 3.2, AX + 5.0, TH + 2.2, 0, 0.1); barXY(L, AX + 0.6, TH + 3.2, AX - 2.4, TH + 2.2, 0, 0.1); L.push([AX - 1.3, TH + 2.6, 1.2, 0.09, 5, 0.09]);
    for (let i = 0; i < nb; i++) L.push([AX - w - 0.55, i * bh + bh / 2, (i % 2 ? 1 : -1) * 0.1, 0.55, 0.1, 3.0, (i % 2 ? 1 : -1) * 0.72, 0, 0]);
    root.add(new T.Mesh(boxes(L), ST)); const R = []; for (const s of [-1, 1]) R.push([AX + w + 0.22, TH / 2, s * 1.0, 0.16, TH - 0.6, 0.22]); root.add(new T.Mesh(boxes(R), DK)); // rails du chariot
    // socle et table de lancement (anneau sur pieds)
    const slab = new T.Mesh(new T.BoxGeometry(46, 0.5, 40), new T.MeshStandardMaterial({ color: 0x2c2b29, roughness: 0.95 })); slab.position.set(-4, 0.0, 0); root.add(slab);
    const ring = new T.Mesh(new T.TorusGeometry(2.3, 0.42, 10, 28), DK); ring.rotation.x = Math.PI / 2; ring.position.y = 3.0; root.add(ring); const LG = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.5; LG.push([Math.cos(a) * 2.45, 1.5, Math.sin(a) * 2.45, 0.42, 3.0, 0.42]); } root.add(new T.Mesh(boxes(LG), ST));
    for (const [x, z, r, h] of [[-26, -15, 2.2, 7], [-31, -14, 2.2, 7], [-36, -13, 2.2, 7], [-29, -21, 1.6, 9]]) { const c = new T.Mesh(new T.CylinderGeometry(r, r, h, 20), new T.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.5, metalness: 0.2 })); c.position.set(x, h / 2, z); root.add(c); const d = new T.Mesh(new T.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), c.material); d.position.set(x, h, z); root.add(d); }
    // chariot + bras
    const car = new T.Group(); car.add(new T.Mesh(boxes([[AX + w + 0.55, 0, 0, 0.6, 2.2, 3.1], [AX + w + 0.55, 1.35, 0, 0.5, 0.4, 2.2]]), YE)); const arms = [];
    for (const s of [-1, 1]) { const piv = new T.Group(); piv.position.set(AX + w + 0.9, 0, s * 1.35); const A = [], len = 13.2; A.push([len / 2, 0.32, 0, len, 0.2, 0.3], [len / 2, -0.72, 0, len, 0.2, 0.3]); const n = 9; for (let i = 0; i < n; i++) { const x0 = len * i / n, x1 = len * (i + 1) / n; barXY(A, x0, i % 2 ? 0.32 : -0.72, x1, i % 2 ? -0.72 : 0.32, 0, 0.13); } A.push([len, -0.2, 0, 0.24, 1.24, 0.3]); piv.add(new T.Mesh(boxes(A), DK));
      const rail = new T.Mesh(boxes([[len * 0.6, 0.47, -s * 0.06, len * 0.78, 0.12, 0.34]]), YE); piv.add(rail); car.add(piv); arms.push({ piv, s }); }
    root.add(car);
    // éclairage : feu rouge au sommet, projecteurs
    const red = new T.Mesh(new T.SphereGeometry(0.24, 10, 8), new T.MeshBasicMaterial({ color: 0xff3a2a })); red.position.set(AX - 1.3, TH + 5.2, 1.2); root.add(red);
    const FLM = new T.MeshBasicMaterial({ color: 0xf4f8ff }), fl = []; for (const [x, y, z] of [[AX + 1.8, 9, 1.9], [AX + 1.8, 9, -1.9], [AX + 1.8, 20, 1.9], [AX + 1.8, 20, -1.9]]) { const m = new T.Mesh(new T.BoxGeometry(0.2, 0.4, 0.5), FLM); m.position.set(x, y, z); root.add(m); fl.push(m); }
    const gl = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; })()), color: 0xff4434, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); gl.position.copy(red.position); root.add(gl);
    root.userData = { car, arms, red, gl, fl, FLM, slab }; sc.add(root); return root; }

  let TW = null;
  const sceneTower = FX46.SCN.tower = (sc, P) => { const TW0 = buildTower(sc); TW = TW0; let sw = 0;
    P.arms48 = (S, t, dt) => { TW = TW0; const u = TW.userData, a = cl01(S.arm || 0), e = a * a * (3 - 2 * a), yA = armY(S.H); u.car.position.y = yA; TW.scale.y = 1; const half = (S.w0 || 1.25) / 2 + 0.28; for (const { piv, s } of u.arms) { piv.rotation.y = -s * ((1 - e) * 0.52) + s * e * Math.asin(cl((1.35 - half) / 7.5, -0.3, 0.3)); }
      const on = Math.sin(t * 3) > 0.2; u.red.visible = on; u.gl.visible = on; const n = PIP.sc.userData.sky.uniforms.uN.value; u.gl.scale.setScalar(1.6 + 3 * n); u.FLM.color.setScalar(0.55 + 0.6 * n); if (PIP.sc.userData.L) { const pl = PIP.sc.userData.L.padL; pl.position.set(6, 30, 26); pl.distance = 130; }
      const o = P.model; if (!o) return; if (!o.userData.pins48) { o.userData.pins48 = 1; const M = new T.MeshStandardMaterial({ color: 0x30353b, metalness: 0.6, roughness: 0.5 }), g = new T.Mesh(boxes([-1, 1].map(s => [0, 0, s * ((S.w0 || 1.25) / 2 + 0.14), 0.3, 0.22, 0.34])), M); g.position.y = -PIN; o.userData.inner.add(g); }
      // après la prise : léger balancement amorti, purge des réservoirs
      if (S.ph === 'down' || S.caught) { const q = S.tp || 0; sw = 0.014 * Math.exp(-q / 2.6) * Math.sin(q * 2.4); o.rotation.z += sw; if (q < 9 && Math.random() < dt * 22 && P.D.length < 500) { const y = S.h - S.comB + 1.2; P.D.push({ x: S.s + rnd(-0.5, 0.5), y, z: rnd(-0.6, 0.6), vx: rnd(1, 4), vy: rnd(-1, 1.5), vz: rnd(-2, 2), life: rnd(1.5, 3), max: 3, s: rnd(0.8, 2), c: [0.94, 0.96, 0.98], a: 0.28, g: 3 }); } } }; };

  /* ---------- récupération en vol ---------- */
  const UI = typeof UIP !== 'undefined' ? UIP : {};
  const ready = () => { try { return !!G.tower48 && UI.tow48 !== false; } catch (e) { return false; } };
  const wxGo = () => { try { const k = window.WX46 && WX46.key(); return !k || WX46.go(k); } catch (e) { return true; } };
  function info(parts) { let ch = 0, legs = false, val = 0; forEachInst(parts, (p, d) => { val += (d.cost || 0) * (p.n || 1); if (d.chute) ch++; if (d.legs) legs = true; }); return Object.assign(FX46.engStats(parts), { ch, legs, val }); }
  try { const _dc = decouple; decouple = function (v) { const n0 = RT.debris.length, q0 = (G.recovQ || []).length, sp = Math.hypot(v.vx, v.vy), alt = altOf(v), th = Math.atan2(v.y, v.x); const r = _dc.apply(this, arguments);
      try { const first = !v.sep48; v.sep48 = 1; if (!first || v.noRet48 || !ready() || v.body !== 'terra' || v.landed || RT.debris.length <= n0) return r; const d = RT.debris[RT.debris.length - 1], I = info(d.parts); if (I.legs || I.ch || !I.T || I.fuel < 0.05) return r;
        const Q = G.recovQ = G.recovQ || [], e = Q.length > q0 ? Q[Q.length - 1] : null, M = geom(d.parts).M, R = Math.hypot(v.x, v.y), vh = Math.abs((v.vx * -v.y + v.vy * v.x) / R), dv = I.ispV * 9.81 * Math.log(M / Math.max(0.05, M - I.fuel));
        if (!wxGo()) { note('🗼 Tour d\'attrapage : No-Go, la météo dépasse les limites. L\'étage ne sera pas attrapé.'); return r; }
        if (dv < 2 * vh + 500) { note('🗼 Pas assez de carburant pour revenir à la tour (' + Math.round(dv) + ' m/s, il en faut ' + Math.round(2 * vh + 500) + ').'); return r; }
        let f = 0.94; if (sp > 2600 || alt > 160000) f *= 0.35; else if (sp > 1800) f *= 0.7; f *= 1 - Math.min(0.3, Math.abs(angDiff(th, PAD_TH)) * BODIES.terra.R / 2e6); const ret = Math.round(I.val * f); if (ret < 50) return r;
        if (e) { e.val = ret; e.how = 'dans les bras de la tour'; e.t = U().t + 480; } else Q.push({ t: U().t + 480, val: ret, name: v.name, how: 'dans les bras de la tour' });
        note('🗼 La tour est Go : elle attrapera le premier étage, ' + (window.FLT49 ? FLT49.txt(ret, '8 min') : '~' + money(ret) + ' récupérés dans 8 min') + '.'); FX46.bStart(d, v, 'dans les bras de la tour', { mode: 'tower' }); } catch (er) { console.error(er); } return r; }; } catch (e) { }

  /* ---------- achat de la tour, modèle de fusée, option ---------- */
  const PRICE = 650000;
  try { const _ob = window.openBases; window.openBases = function () { _ob.apply(this, arguments); setTimeout(() => { try { const fab = document.querySelector('#bpFab'); if (!fab || document.querySelector('#tw48row')) return; const d = document.createElement('div'); d.className = 'apg'; d.id = 'tw48row';
      d.innerHTML = `<div class="grow">🗼 <b>Tour d'attrapage</b><br><small class="muted">Deux bras attrapent en plein vol les premiers étages sans pieds (94 % remboursés). Il faut garder du carburant pour le retour.</small></div>${G.tower48 ? '<span class="tag ok">En service</span>' : `<button id="tw48buy" class="btn-cyan">${usesFunds() ? money(PRICE) : 'Construire'}</button>`}`; fab.parentNode.insertBefore(d, fab);
      const b = d.querySelector('#tw48buy'); if (b) b.onclick = () => { if (usesFunds()) { if (G.funds < PRICE) { toast('Fonds insuffisants.'); return; } G.funds -= PRICE; } G.tower48 = U().t || 1; logEvent('🗼 La tour d\'attrapage entre en service'); save(); openBases(); }; } catch (e) { } }, 30); }; } catch (e) { }
  try { const S2 = (id, rad) => rad ? { id, rad } : { id }; if (!TEMPLATES.some(t => t.name === 'Faucon à la tour')) { const i = TEMPLATES.findIndex(t => t.name === 'Faucon réutilisable'); TEMPLATES.splice(i >= 0 ? i + 1 : TEMPLATES.length, 0, { name: 'Faucon à la tour', note: 'Premier étage sans pieds, plus léger : la tour l\'attrape avec ses bras. Construis d\'abord la tour (🏗 Bases et infrastructures).',
      parts: [S2('chute'), S2('capsule1', [{ id: 'expTemp', n: 1 }]), S2('shield'), S2('decoupler'), S2('tankL'), S2('tankS'), S2('eVac'), S2('decoupler'), S2('tankL'), S2('tankL'), S2('eFalcon')] }); } } catch (e) { console.error(e); }

  // la tour est aussi visible en vol, derrière le pas de tir
  setInterval(() => { try { if (!ready() || typeof GFX === 'undefined' || !GFX.F || !GFX.F.pad || GFX.F.pad.userData.tw48) return; const P = GFX.F.pad, r = buildTower(P); P.userData.tw48 = r; r.position.set(-150, GY, -95); r.userData.car.position.y = 16; for (const { piv, s } of r.userData.arms) piv.rotation.y = -s * 0.5; r.traverse(o => { o.castShadow = false; }); } catch (e) { } }, 1500);

  window.CATCH48 = { buildTower, sceneTower, hc, armY, ready, wxGo, PIN, boxes, barXY, barZY, get TW() { return TW; } };
})();
