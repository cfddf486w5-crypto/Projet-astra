/* ==========================================================================
   v38 — MODÈLES UNIQUES, partie 3 : toutes les autres familles de pièces.
   ========================================================================== */
(function () {
  if (typeof GFX === 'undefined' || !GFX.MK) return;
  const K = GFX.K, T = K.T, TAU = Math.PI * 2, P = GFX.partModel;
  const { M, C, Ch, Cz, B, S, Tor, Pipe, around, onHull, band, arc, lights, lathe, stencil, plate, hatch, porthole, rails, greebleBox, fins } = GFX.MK;
  const st = (fn) => (g, d, k, inst) => fn(g, d.w / 2, d.h, d.h / 2, d, inst);
  const rd = (fn) => (g, d) => fn(g, d.w, d.h, d.h / 2, d);
  /* les jambes gardent leur dernier enfant fixe : on insère leurs détails en tête */
  const front = (g, o) => { g.children.splice(g.children.indexOf(o), 1); g.children.unshift(o); return o; };
  /* nouvelle peau sur la géométrie de base (bouclier, sonde…) */
  const reskin = (g, i, m, s) => { const b = g.children[i]; if (!b || !b.geometry) return; const o = new T.Mesh(b.geometry, M(m)); o.position.copy(b.position); o.rotation.copy(b.rotation); o.scale.copy(b.scale).multiplyScalar(s || 1.004); g.add(o); return o; };

  /* ---- serres ---- */
  P.greenhouse = st((g, r, h, hh) => { around(8, (a, c, s) => B(g, 0.03, h * 0.76, 0.03, 'silver', c * r * 0.98, 0, s * r * 0.98)); lights(g, [[0, hh * 0.85, r * 0.6, 0.05], [0, hh * 0.85, -r * 0.6, 0.05]], 'glowP'); stencil(g, 'SERRE ORBITALE', r, hh - h * 0.06, h * 0.08, { wide: 1.6 }); });
  P.surfGreen = st((g, r, h, hh) => { for (let i = 0; i < 4; i++) Tor(g, r * 0.985, 0.025, 'white', -hh * 0.6 + i * h * 0.25); B(g, r * 0.5, h * 0.25, 0.06, 'cream', 0, -hh * 0.6, r * 0.98); plate(g, 'SERRE', r * 0.4, h * 0.08, 0, -hh * 0.42, r * 1.02, 0, { bg: '#3a7a3a', col: '#fff' }); });
  /* ---- anneaux radiateurs ---- */
  P.radRing0625 = st((g, r, h) => band(g, r * 0.8, 0, h * 0.2, 'kapton'));
  P.radRing125 = st((g, r, h, hh) => { band(g, r * 0.8, hh * 0.85, h * 0.1, 'copper'); band(g, r * 0.8, -hh * 0.85, h * 0.1, 'copper'); });
  P.radRing25 = st((g, r, h, hh) => { Tor(g, r * 1.1, 0.03, 'copper', hh * 0.9); Tor(g, r * 1.1, 0.03, 'copper', -hh * 0.9); lights(g, [[r * 1.1, 0, 0, 0.04], [-r * 1.1, 0, 0, 0.04]], 'glowR'); });
  /* ---- grandes antennes ---- */
  const feed = (g, x, L, n, m) => { around(n, (a, c, s) => Pipe(g, [x, c * L * 0.6, s * L * 0.6], [x + L, 0, 0], 0.012, m || 'silver')); S(g, L * 0.08, 'gun', x + L, 0, 0); };
  P.antAigle = rd((g, w) => { const x = 0.3 + w / 2 * 0.95 - w / 2 * 0.88; feed(g, x + 0.02, w * 0.38, 3); });
  P.antHGA = rd((g, w) => { const x = 0.3 + w * 0.06; Pipe(g, [x, 0, 0], [x + w * 0.45, 0, 0], 0.02, 'gold'); S(g, w * 0.05, 'gold', x + w * 0.45, 0, 0); });
  P.relayL = rd((g, w) => { const x = 0.3 + w * 0.06; feed(g, x, w * 0.4, 4, 'gun'); });
  P.sigDish = rd((g, w) => { const x = 0.3 + w * 0.05; feed(g, x, w * 0.4, 4); for (let i = 1; i < 4; i++) { const t = Tor(g, w * 0.5 * i / 4, 0.025, 'gun', 0, x - 0.05 - i * 0.05, 0, true); t.rotation.y = Math.PI / 2; } around(8, (a, c, s) => Pipe(g, [x - 0.25, 0, 0], [x - 0.05, c * w * 0.48, s * w * 0.48], 0.02, 'gun')); });
  P.reflectorL = rd((g, w) => { const x = 0.3 + w * 0.05; around(12, (a, c, s) => Pipe(g, [x, 0, 0], [x - w * 0.12, c * w * 0.5, s * w * 0.5], 0.015, 'gold')); feed(g, x, w * 0.35, 3, 'gold'); });
  /* ---- coiffes ---- */
  P.fairing = st((g, r, h, hh) => { const s = B(g, 0.01, h * 0.8, 0.012, 'gun', 0, 0, 0); s.position.set(r * 0.6, 0, 0); s.rotation.z = -0.35; stencil(g, 'ASTRA', r * 0.92, -hh + h * 0.3, h * 0.08, {}); });
  P.fairingL = st((g, r, h, hh) => { for (const a of [0, Math.PI]) { const s = B(g, 0.015, h * 0.7, 0.015, 'gun', Math.cos(a) * r * 0.62, -h * 0.05, Math.sin(a) * r * 0.62); s.rotation.z = Math.cos(a) * -0.4; } stencil(g, 'PROGRAMME ASTRA', r * 0.93, -hh + h * 0.3, h * 0.06, { wide: 1.5, col: '#1b2a4e' }); band(g, r * 0.98, -hh + h * 0.02, h * 0.03, 'navy'); });
  /* ---- capsules ---- */
  const capR = (r, h, y) => { const hh = h / 2, yb = -hh + h * 0.1, yt = hh - h * 0.09, rb = r * 0.985, rt = r * 0.44; return rb + (rt - rb) * Math.min(1, Math.max(0, (y - yb) / (yt - yb))); };
  const capBand = (g, r, h, y, hb, m) => C(g, capR(r, h, y + hb / 2) * 1.012, capR(r, h, y - hb / 2) * 1.012, hb, m, y, 0, 0, 40, true);
  P.capsule1 = st((g, r, h, hh) => { capBand(g, r, h, -hh + h * 0.28, h * 0.05, 'navy'); C(g, r * 0.12, r * 0.18, h * 0.12, 'silver', hh + h * 0.06); C(g, 0.01, 0.01, h * 0.25, 'silver', hh + h * 0.24, 0, 0, 6); lights(g, [[0, hh + h * 0.36, 0, 0.025]], 'glowR'); });
  P.capsule2 = st((g, r, h, hh) => { capBand(g, r, h, -hh + h * 0.3, h * 0.06, 'redAnod'); C(g, r * 0.3, r * 0.36, h * 0.08, 'gun', hh + h * 0.04); C(g, r * 0.05, r * 0.12, h * 0.16, 'chrome', hh + h * 0.16);
    around(4, (a, c, s) => { const q = B(g, 0.06, 0.06, 0.06, 'gun', c * capR(r, h, h * 0.1) * 1.03, h * 0.1, s * capR(r, h, h * 0.1) * 1.03); }, Math.PI / 4); });
  P.capsule3 = st((g, r, h, hh) => { capBand(g, r, h, -hh + h * 0.26, h * 0.05, 'navy'); capBand(g, r, h, -hh + h * 0.33, h * 0.02, 'gold'); C(g, r * 0.36, r * 0.42, h * 0.1, 'silver', hh + h * 0.05); Tor(g, r * 0.36, 0.03, 'yellow', hh + h * 0.1);
    around(4, (a, c, s) => { const rr = capR(r, h, h * 0.05) * 1.02; B(g, 0.08, 0.12, 0.08, 'gun', c * rr, h * 0.05, s * rr); }); lights(g, [[capR(r, h, -hh * 0.6) * 1.02, -hh * 0.6, 0, 0.03]], 'glowG'); lights(g, [[-capR(r, h, -hh * 0.6) * 1.02, -hh * 0.6, 0, 0.03]], 'glowR'); });
  /* ---- moteurs de saut / ioniques / Hall ---- */
  P.jumpDrive = st((g, r, h, hh) => { around(6, (a, c, s) => C(g, 0.05, 0.05, h * 0.9, 'glowP', 0, c * r * 0.62, s * r * 0.62, 8)); stencil(g, 'HYPÉRION', r * 0.8, -hh * 0.7, h * 0.06, { col: '#c58cff' }); });
  P.gateCore = st((g, r, h, hh) => { for (let i = 0; i < 3; i++) { const t = Tor(g, r * (0.7 + i * 0.12), 0.04, 'glowB', -hh * 0.6 + i * h * 0.3); t.rotation.x = Math.PI / 2 + (i - 1) * 0.3; } around(8, (a, c, s) => Pipe(g, [c * r * 0.5, hh, s * r * 0.5], [c * r * 0.9, -hh, s * r * 0.9], 0.03, 'gun')); });
  P.eIon = st((g, r, h, hh) => { Tor(g, r * 0.5, 0.012, 'glowB', -hh + 0.01); stencil(g, 'IRIS', r, hh * 0.5, h * 0.18, { col: '#1d2433' }); });
  P.eVasimr = st((g, r, h, hh) => { for (let i = 0; i < 5; i++) Tor(g, r * 0.62, 0.04, 'copper', -hh * 0.5 + i * h * 0.12); C(g, r * 0.3, r * 0.4, h * 0.2, 'glowP', -hh - h * 0.02, 0, 0, 16, true); stencil(g, 'VASIMR', r, hh * 0.55, h * 0.08, { col: '#1d2433' }); });
  P.eHallS = st((g, r, h, hh) => { S(g, r * 0.12, 'blueAnod', r * 0.7, hh * 0.3, 0); });
  P.eHall = st((g, r, h, hh) => { for (const s of [-1, 1]) { C(g, r * 0.08, r * 0.08, h * 0.6, 'gun', 0, s * r * 1.05, 0, 10); S(g, r * 0.06, 'glowB', s * r * 1.05, -hh * 0.4, 0); } });
  /* ---- batteries ---- */
  P.battery = rd((g, w, h, hh) => { plate(g, 'Z-100', 0.1, h * 0.25, 0.13, -h * 0.15, 0, Math.PI / 2, { bg: '#f2c230' }); });
  P.batteryCell = rd((g, w, h, hh) => { C(g, w * 0.3, w * 0.3, h * 0.6, 'chrome', 0, 0.14, 0, 12).rotation.z = Math.PI / 2; });
  P.batteryL = st((g, r, h, hh) => stencil(g, 'Z-1000', r, 0, h * 0.4, { col: '#f2c230' }));
  P.battery0625 = st((g, r, h, hh) => { band(g, r, 0, h * 0.25, 'blueAnod'); lights(g, [[0, hh * 0.6, r * 1.02, 0.015]], 'glowG'); });
  P.battery25 = st((g, r, h, hh) => { around(4, (a, c, s) => B(g, r * 0.3, h * 0.5, 0.04, 'gun', c * r * 1.02, 0, s * r * 1.02, -a + Math.PI / 2)); stencil(g, 'BANC 2,5', r, hh * 0.75, h * 0.18, { col: '#f2c230', ang: Math.PI / 4 }); });
  P.batteryXL = st((g, r, h, hh) => { C(g, r * 1.004, r * 1.004, h * 0.5, 'navy', 0, 0, 0, 32, true); stencil(g, 'Z-10K', r, 0, h * 0.25, { col: '#ffffff' }); for (let i = 0; i < 5; i++) lights(g, [[Math.sin(2.8 + i * 0.12) * r * 1.02, hh * 0.65, Math.cos(2.8 + i * 0.12) * r * 1.02, 0.02]], i < 4 ? 'glowG' : 'glowO'); });
  /* ---- panneaux solaires (détails ajoutés au panneau qui se déplie) ---- */
  P.solarL = rd((g, w, h, hh) => { B(g, 3.2, 0.012, 0.02, 'gold', 0.3 + 1.6, 0.02, 0); });
  P.solarXL = rd((g, w, h, hh, d) => { const L = d.panel || 3.2; for (const z of [-1, 1]) B(g, L, 0.01, 0.03, 'redAnod', 0.3 + L / 2, 0.02, z * h * 0.5); });
  P.solarJuno = rd((g, w, h, hh, d) => { const L = d.panel || 3.2; B(g, L, 0.02, 0.04, 'gun', 0.3 + L / 2, 0.025, 0); B(g, 0.02, 0.03, h, 'gun', 0.3 + L, 0.02, 0); });
  P.solarStation = rd((g, w, h, hh, d) => { const L = d.panel || 3.2; B(g, L * 1.02, 0.008, h * 1.02, 'kapton', 0.3 + L / 2, -0.03, 0); B(g, 0.06, 0.06, h * 1.02, 'gun', 0.3 + L, 0, 0); });
  P.solarCell = rd((g, w, h) => B(g, 0.01, h * 0.9, 0.01, 'gold', 0.05, 0, 0));
  P.solarFixed = rd((g, w, h) => { B(g, 0.01, h * 0.04, w, 'navy', 0.05, h * 0.48, 0); B(g, 0.01, h * 0.04, w, 'navy', 0.05, -h * 0.48, 0); });
  P.solarPetal = rd((g, w, h, hh) => { const p = new T.Mesh(new T.CircleGeometry(w * 0.6, 3), M('cell')); p.position.set(0.06, hh + w * 0.2, 0); p.rotation.y = Math.PI / 2; g.add(p); });
  P.solarRoll = rd((g, w, h) => { C(g, 0.07, 0.07, 0.02, 'blueAnod', h * 0.5, 0.22, 0, 12); });
  P.sepPower = rd((g, w, h, hh) => { C(g, 0.08, 0.08, 0.03, 'kapton', hh, 0.22, 0, 12); C(g, 0.08, 0.08, 0.03, 'kapton', -hh, 0.22, 0, 12); });
  /* ---- adaptateurs, découpleurs, amarrage ---- */
  P.adapter = st((g, r, h, hh, d) => { const rt = (d.wt || 1.25) / 2; around(12, (a, c, s) => Pipe(g, [c * rt * 1.01, hh * 0.95, s * rt * 1.01], [c * r * 1.01, -hh * 0.95, s * r * 1.01], 0.02, 'gun')); C(g, r * 1.01, r * 1.01, h * 0.08, 'black', -hh + h * 0.04, 0, 0, 32); });
  P.adapterS = st((g, r, h, hh, d) => { const rt = (d.wt || 0.625) / 2; C(g, rt * 1.01, r * 1.01, h * 0.96, 'carbon', 0, 0, 0, 24, true); });
  P.decoupler = st((g, r, h, hh) => { around(4, (a, c, s) => C(g, 0.03, 0.03, h * 1.05, 'redAnod', 0, c * r * 1.02, s * r * 1.02, 8)); });
  P.decouplerL = st((g, r, h, hh) => { around(8, (a, c, s) => { C(g, 0.035, 0.035, h * 1.05, 'steel', 0, c * r * 1.02, s * r * 1.02, 8); S(g, 0.03, 'redAnod', c * r * 1.03, 0, s * r * 1.03); }); });
  P.dockPort = st((g, r, h, hh) => { around(3, (a, c, s) => { const p = B(g, 0.05, h * 0.9, r * 0.25, 'silver', c * r * 0.55, hh + h * 0.3, s * r * 0.55); p.rotation.y = -a; p.rotation.z = c * 0.3; }); });
  P.dockPortL = st((g, r, h, hh) => { around(4, (a, c, s) => { const p = B(g, 0.06, h * 0.8, r * 0.22, 'yellow', c * r * 0.6, hh + h * 0.25, s * r * 0.6); p.rotation.y = -a; }); lights(g, [[r * 0.95, hh, 0, 0.035], [-r * 0.95, hh, 0, 0.035]], 'glowW'); });
  P.dockPortS = st((g, r, h, hh) => { C(g, r * 0.06, r * 0.1, h * 1.2, 'chrome', hh + h * 0.5); S(g, r * 0.08, 'chrome', 0, hh + h * 1.1, 0); });
  P.dockPortCBM = st((g, r, h, hh) => { around(16, (a, c, s) => C(g, 0.03, 0.03, h * 0.4, 'brass', hh, c * r * 0.82, s * r * 0.82, 6)); around(4, (a, c, s) => B(g, 0.15, h * 0.5, 0.05, 'gun', c * r * 0.95, hh, s * r * 0.95, -a)); });
  /* ---- ailerons et ailes : bord d'attaque, feux, bandes ---- */
  const finEdge = (g, w, h, hh, tipY, m) => { Pipe(g, [0, hh, 0], [w, tipY, 0], 0.02, m); };
  P.fin = rd((g, w, h, hh) => { finEdge(g, w, h, hh, -hh + h * 0.25, 'redAnod'); });
  P.finL = rd((g, w, h, hh) => { finEdge(g, w, h, hh, -hh + h * 0.25, 'navy'); B(g, w * 0.4, h * 0.05, 0.05, 'navy', w * 0.5, -hh + h * 0.08, 0); });
  P.tailFin = rd((g, w, h, hh) => { finEdge(g, w, h, hh, -hh + h * 0.25, 'gun'); B(g, 0.02, h * 0.5, 0.05, 'orange', w * 0.92, -hh + h * 0.05, 0).rotation.z = 0.1; lights(g, [[w, -hh + h * 0.25, 0, 0.03]], 'glowW'); });
  const wEdge = (g, w, h, hh, m) => Pipe(g, [0, hh, 0], [w * 0.92, -hh + h * 0.3, 0], 0.03, m);
  P.wingS = rd((g, w, h, hh) => { wEdge(g, w, h, hh, 'redAnod'); });
  P.wingM = rd((g, w, h, hh) => { wEdge(g, w, h, hh, 'gun'); lights(g, [[w, -hh + h * 0.08, 0, 0.04]], 'glowG'); });
  P.wingL = rd((g, w, h, hh) => { wEdge(g, w, h, hh, 'black'); B(g, w * 0.95, h * 0.25, 0.06, 'tiles', w * 0.48, -hh + h * 0.16, 0); lights(g, [[w, -hh + h * 0.08, 0, 0.05]], 'glowR'); });
  P.wingFlap = rd((g, w, h, hh) => { wEdge(g, w, h, hh, 'steel'); for (let i = 0; i < 3; i++) B(g, w * 0.28, h * 0.06, 0.07, 'yellow', w * (0.15 + i * 0.3), -hh + h * 0.02, 0); });
  /* ---- antennes fouet / paraboles ---- */
  P.antEcho = rd((g, w, h, hh) => { for (let i = 1; i < 4; i++) Tor(g, 0.02, 0.006, 'gun', i * h / 4, 0.07, 0); S(g, 0.02, 'glowR', 0.07, h + 0.01, 0); });
  P.antCube = rd((g, w, h, hh) => { B(g, 0.06, 0.01, 0.06, 'gold', 0.05, 0.06, 0); });
  P.antFalcon = rd((g) => { S(g, 0.03, 'redAnod', 0.3 + 0.3 * 0.95, 0, 0); });
  P.antHeron = rd((g, w) => { Pipe(g, [0.3 + w * 0.08, w * 0.3, 0], [0.3 + w * 0.5, 0, 0], 0.01, 'silver'); Pipe(g, [0.3 + w * 0.08, -w * 0.3, 0], [0.3 + w * 0.5, 0, 0], 0.01, 'silver'); S(g, 0.04, 'gun', 0.3 + w * 0.5, 0, 0); });
  P.antRelayS = rd((g, w) => { B(g, 0.08, 0.08, 0.08, 'kapton', 0.12, 0.1, 0); });
  P.scanAtlas = rd((g, w) => { const c = C(g, 0.1, 0.12, 0.25, 'gun', 0, 0.3 + w * 0.3, 0, 12); c.rotation.z = Math.PI / 2; lights(g, [[0.3 + w * 0.45, 0, 0, 0.04]], 'glowB'); });
  /* ---- radiateurs ---- */
  P.radPanelS = rd((g, w, h) => B(g, 0.3, 0.03, 0.012, 'copper', 0.27, 0, 0));
  P.radPanelM = rd((g, w, h) => { for (const y of [-0.3, 0.3]) B(g, 1, 0.012, 0.03, 'copper', 0.62, 0.02, y * h); });
  P.radFold = rd((g, w, h, hh, d) => { const L = d.panel || 1; for (let i = 1; i < 3; i++) B(g, 0.02, 0.035, h, 'gun', 0.12 + i * L / 3, 0, 0); });
  P.radL = rd((g, w, h, hh, d) => { const L = d.panel || 1; for (let i = 0; i < 8; i++) B(g, L, 0.03, 0.01, 'silver', 0.12 + L / 2, 0.015, -h / 2 + (i + 0.5) * h / 8); });
  P.radStation = rd((g, w, h, hh, d) => { const L = d.panel || 1; B(g, L, 0.035, 0.06, 'gun', 0.12 + L / 2, 0, 0); for (let i = 0; i < 12; i++) B(g, L * 0.96, 0.03, 0.008, 'copper', 0.12 + L / 2, 0.015, -h / 2 + (i + 0.5) * h / 12); });
  /* ---- ballons ---- */
  P.balloonZ = st((g, r, h, hh) => { lights(g, [[0, -hh - 0.05, 0, 0.05]], 'glowR'); });
  P.balloonG = st((g, r, h, hh) => { Tor(g, r * 0.98, 0.05, 'blueAnod', hh * 0.25); Tor(g, r * 0.9, 0.04, 'blueAnod', hh * 0.55); lights(g, [[r * 0.98, hh * 0.25, 0, 0.08], [-r * 0.98, hh * 0.25, 0, 0.08]], 'glowW'); });
  /* ---- foreuses (détails ajoutés au mât qui se déploie) ---- */
  P.drill = rd((g, w, h) => { for (let i = 0; i < 5; i++) Tor(g, 0.1, 0.015, 'gun', -h * 0.4 + i * h * 0.15, 0.45, 0); });
  P.drillS = rd((g, w, h) => { B(g, 0.13, h * 0.2, 0.31, 'orange', 0.06, h * 0.25, 0); });
  P.drillDeep = rd((g, w, h) => { B(g, 0.05, h * 0.8, 0.05, 'yellow', 0.6, 0, 0.12); B(g, 0.05, h * 0.8, 0.05, 'yellow', 0.6, 0, -0.12); lights(g, [[0.6, h * 0.42, 0, 0.04]], 'glowO'); });
  /* ---- coupoles ---- */
  P.cupola = st((g, r, h, hh) => { around(6, (a, c, s) => { const fr = B(g, 0.03, h * 0.6, 0.03, 'silver', c * r * 0.7, -hh + h * 0.62, s * r * 0.7); fr.rotation.z = c * 0.5; fr.rotation.x = -s * 0.5; }); });
  P.touristCab = st((g, r, h, hh) => { Tor(g, r * 0.92, 0.04, 'gold', -hh + h * 0.36); lights(g, [[r * 0.92, -hh + h * 0.36, 0, 0.04], [-r * 0.92, -hh + h * 0.36, 0, 0.04], [0, -hh + h * 0.36, r * 0.92, 0.04]], 'glowW'); stencil(g, 'BELVÉDÈRE', r, -hh + h * 0.17, h * 0.1, { col: '#c9a24f' }); });
  /* ---- cerveaux ---- */
  P.cubeCore = st((g, r, h, hh, d) => { B(g, d.w * 0.3, 0.01, d.w * 0.3, 'gold', 0, hh + 0.005, 0); });
  P.roverCore = st((g, r, h, hh, d) => { B(g, d.w * 0.82, h * 0.2, d.w * 0.82, 'orange', 0, 0, 0); C(g, 0.02, 0.02, h * 0.6, 'silver', hh + h * 0.3, d.w * 0.3, d.w * 0.3, 6); });
  /* ---- habitats ---- */
  P.habS = st((g, r, h, hh) => { band(g, r, -hh * 0.6, h * 0.05, 'green'); stencil(g, 'H-10', r, hh * 0.55, h * 0.1, { ang: Math.PI }); });
  P.habL = st((g, r, h, hh) => { C(g, r * 1.004, r * 1.004, h * 0.35, 'quilt', -hh * 0.45, 0, 0, 40, true); stencil(g, 'H-60', r, hh * 0.6, h * 0.08, { ang: Math.PI }); C(g, 0.02, 0.02, h * 0.3, 'silver', hh + h * 0.15, r * 0.6, 0, 6); });
  /* ---- réacteurs ---- */
  P.reactorS = st((g, r, h, hh) => { fins(g, 6, r * 0.55, hh - h * 0.25, r * 0.25, h * 0.35, 'gun'); stencil(g, 'KILO', r * 0.55, hh - h * 0.38, h * 0.06, { col: '#e8b000' }); });
  P.reactorM = st((g, r, h, hh) => { around(4, (a, c, s) => { const p = B(g, r * 0.9, h * 0.38, 0.02, 'white', c * (r * 0.55 + r * 0.45), hh - h * 0.24, s * (r * 0.55 + r * 0.45)); p.rotation.y = -a; }); });
  P.reactorL = st((g, r, h, hh) => { around(6, (a, c, s) => { const p = B(g, r * 0.7, h * 0.4, 0.02, 'gun', c * (r * 0.55 + r * 0.35), hh - h * 0.24, s * (r * 0.55 + r * 0.35)); p.rotation.y = -a; }); stencil(g, '☢ FISSION', r * 0.6, hh - h * 0.06, h * 0.05, { col: '#e8b000', bg: '#1d1d1d' }); });
  P.bgzReactor = st((g, r, h, hh) => { for (let i = 0; i < 3; i++) Tor(g, r * 0.57, 0.02, 'glowB', hh - h * (0.08 + i * 0.12)); stencil(g, 'SAPHIR', r * 0.55, hh - h * 0.42, h * 0.05, { col: '#2aa8ff' }); });
  /* ---- RCS ---- */
  P.rcs = rd((g, w, h) => plate(g, 'RCS', 0.06, w * 0.2, 0.142, 0, -w * 0.3, Math.PI / 2, { bg: '#f2c230' }));
  P.rcsMini = rd((g, w, h) => { B(g, 0.15, h * 0.2, w * 1.01, 'redAnod', 0.07, 0, 0); });
  /* ---- stockage, volants ---- */
  P.storage = st((g, r, h, hh) => { stencil(g, 'STOCKAGE', r, hh * 0.88, h * 0.06, { wide: 1.2 }); around(3, (a) => rails(g, r, 0, h * 0.5, a + 0.5)); });
  P.partsBin = st((g, r, h, hh) => { for (let i = 0; i < 4; i++) band(g, r * 0.99, -hh * 0.7 + i * h * 0.22, 0.015, 'gun'); stencil(g, 'PIÈCES', r, hh * 0.85, h * 0.1, { col: '#b8352c' }); });
  P.flywheel = st((g, r, h, hh) => { around(8, (a, c, s) => B(g, 0.04, h * 0.37, 0.02, 'redAnod', c * r * 0.78, 0, s * r * 0.78, -a)); });
  P.cmg = st((g, r, h, hh) => { around(4, (a, c, s) => S(g, r * 0.2, 'silver', c * r * 0.55, hh * 0.9, s * r * 0.55, 0.6), Math.PI / 4); stencil(g, 'CMG', r, hh - h * 0.06, h * 0.1, {}); });
  /* ---- nacelles moteur radiales ---- */
  P.eColibri = rd((g, w, h, hh) => { S(g, w * 0.18, 'kapton', w * 0.2, hh * 0.6, w * 0.3); });
  P.omsPod = rd((g, w, h, hh) => { const pod = S(g, w * 0.45, 'white', w * 0.4, hh * 0.2, 0, 1.8); pod.scale.x = 0.7; for (const s of [-1, 1]) B(g, 0.06, 0.06, 0.06, 'gun', w * 0.55, hh * 0.6, s * w * 0.3); });
  /* ---- nœuds ---- */
  P.hub = st((g, r, h, hh, d) => { lights(g, [[d.w * 0.47, hh * 0.9, d.w * 0.47, 0.05], [-d.w * 0.47, hh * 0.9, -d.w * 0.47, 0.05]], 'glowW'); plate(g, 'NŒUD 2', d.w * 0.3, h * 0.08, 0, -hh * 0.75, d.w * 0.465, 0, { bg: '#1b2a4e', col: '#fff' }); });
  P.hubS = st((g, r, h, hh, d) => { B(g, d.w * 0.93, h * 0.08, d.w * 0.93, 'orange', 0, -hh * 0.5, 0); });
  /* ---- hibernation ---- */
  P.cryoPod = st((g, r, h, hh) => { stencil(g, 'MORPHÉE', r, hh * 0.85, h * 0.07, { col: '#2a5fae' }); lights(g, [[0, -hh * 0.75, r * 1.02, 0.025]], 'glowB'); });
  P.cryoBay = st((g, r, h, hh) => { around(6, (a, c, s) => C(g, 0.05, 0.05, h * 0.85, 'frostW', 0, c * r * 1.03, s * r * 1.03, 8), 0.3); stencil(g, 'ARCHE', r, hh * 0.88, h * 0.05, { col: '#2a5fae' }); });
  /* ---- usines ---- */
  P.isru = st((g, r, h, hh) => { C(g, r * 0.15, r * 0.15, h * 0.4, 'rust', hh + h * 0.2, r * 0.3, 0, 10); stencil(g, 'ISRU', r, -hh * 0.5, h * 0.12, {}); });
  P.factory = st((g, r, h, hh) => { for (let i = 0; i < 3; i++) B(g, r * 0.4, h * 0.2, r * 0.6, i % 2 ? 'yellow' : 'gun', (i - 1) * r * 0.45, hh + h * 0.1, 0); stencil(g, 'RUCHE', r, -hh * 0.5, h * 0.08, { col: '#e8b000' }); });
  /* ---- boucliers : nouvelle peau sur le dôme ---- */
  P.shield = st((g, r, h, hh) => { band(g, r, hh * 0.6, h * 0.2, 'silver'); around(6, (a, c, s) => S(g, 0.022, 'gun', c * r * 1.01, hh * 0.6, s * r * 1.01)); });
  P.shieldL = st((g, r, h, hh) => { reskin(g, 0, 'tiles', 1.003); Tor(g, r, 0.03, 'gun', hh * 0.6); });
  P.shieldS = st((g, r, h, hh) => { C(g, r * 0.98, r * 0.98, h * 0.4, 'gold', hh * 0.6, 0, 0, 24); });
  P.shieldHeavy = st((g, r, h, hh) => { reskin(g, 0, 'ablative', 1.003); around(16, (a, c, s) => S(g, 0.025, 'steel', c * r * 1.0, hh * 0.5, s * r * 1.0)); band(g, r, hh * 0.5, h * 0.15, 'gun'); });
  /* ---- sondes ---- */
  P.probe = st((g, r, h, hh) => { around(4, (a, c, s) => B(g, 0.05, 0.05, 0.05, 'gun', c * r * 1.0, -hh * 0.3, s * r * 1.0), Math.PI / 8); C(g, 0.04, 0.05, 0.05, 'glass', hh * 0.7, r * 0.5, 0, 10); });
  P.probe2 = st((g, r, h, hh) => { C(g, r * 0.95, r * 0.95, 0.04, 'silver', hh * 0.4, 0, 0, 8); for (const s of [-1, 1]) C(g, 0.008, 0.008, h * 0.9, 'silver', hh + h * 0.4, s * r * 0.5, 0, 6); band(g, r, -hh * 0.5, h * 0.06, 'navy'); });
  /* ---- soutes ---- */
  P.sciBayS = st((g, r, h, hh) => { Tor(g, r * 1.0, 0.012, 'gold', -hh + 0.01); });
  P.sciBay = st((g, r, h, hh) => { Tor(g, r * 1.0, 0.02, 'blueAnod', -hh + 0.015); });
  P.sciBayL = st((g, r, h, hh) => { Tor(g, r * 1.0, 0.03, 'redAnod', -hh + 0.02); lights(g, [[r, -hh + 0.05, 0, 0.04]], 'glowG'); });
  P.cargoBay = st((g, r, h, hh) => { C(g, r * 1.01, r * 1.01, 0.08, 'hazard', -hh + 0.04, 0, 0, 32, true); C(g, r * 1.01, r * 1.01, 0.08, 'hazard', hh - 0.04, 0, 0, 32, true); });
  /* ---- voiles ---- */
  P.eSail = st((g, r, h, hh) => { Ch(g, r * 0.25, r * 1.2, 'kapton', 0, hh * 0.3, 0); });
  P.eSailS = st((g, r, h, hh) => { B(g, r * 1.2, h * 0.3, r * 1.2, 'gold', 0, 0, 0); });
  P.eSailL = st((g, r, h, hh) => { around(4, (a, c, s) => C(g, r * 0.12, r * 0.12, h * 1.1, 'gold', 0, c * r * 0.75, s * r * 0.75, 10), Math.PI / 4); });
  /* ---- bras ---- */
  P.armRobot = rd((g, w, h) => { S(g, 0.06, 'glowB', 0.1, 0.08, 0); });
  P.roboBuild = rd((g, w, h) => { B(g, 0.12, 0.12, 0.12, 'orange', 0.05, 0, 0); S(g, 0.05, 'glowO', 0.12, 0.08, 0); });
  /* ---- anneaux de gravité (détails sur l'anneau qui tourne) ---- */
  P.gravRing = (g, d) => { const sp = g.userData.spin; if (!sp) return; around(12, (a, c, s) => porthole(sp, 6.72, 0, 0.18, a + Math.PI / 2)); };
  P.centrifuge = (g, d) => { const sp = g.userData.spin; if (!sp) return; around(4, (a, c, s) => { const pod = C(sp, 1, 1, 1.6, 'white', 0, c * 6, s * 6, 20); Tor(sp, 1.02, 0.06, 'orange', 0, c * 6, s * 6); lights(sp, [[c * 6, 0.85, s * 6, 0.08]], 'glowW'); }); };
  /* ---- panneaux SP-1 / CubeSat ---- */
  P.solar = rd((g, w, h, hh, d) => { const L = d.panel || 1.6; B(g, L, 0.012, 0.02, 'navy', 0.3 + L / 2, 0.02, 0); });
  P.solarCube = rd((g, w, h, hh, d) => { const L = d.panel || 1.6; B(g, 0.02, 0.04, h, 'gold', 0.3 + L, 0, 0); });
  /* ---- jambes et train (insérés avant l'attache) ---- */
  P.legsL = rd((g, w, h) => { const o = front(g, C(g, 0.07, 0.07, h * 0.4, 'chrome', 0, 0, 0, 10)); o.position.set(0.3, -h * 0.05, 0); o.rotation.z = 0.35; const f = front(g, S(g, 0.04, 'yellow', 0.42, -h * 0.35, 0)); });
  P.legs = rd((g, w, h) => { const o = front(g, C(g, 0.06, 0.06, h * 0.2, 'yellow', 0, 0, 0, 10)); o.position.set(0.33, -h * 0.12, 0); o.rotation.z = 0.35; });
  P.gear = rd((g, w, h) => { const t = front(g, C(g, h * 0.12, h * 0.12, 0.1, 'rubber', 0, 0, 0, 16)); t.rotation.x = Math.PI / 2; t.position.set(0.48, -h * 0.68, 0.08); });
  /* ---- plateformes satellites ---- */
  P.satBus = st((g, r, h, hh, d) => { plate(g, 'ORBIS-SAT', d.w * 0.5, h * 0.15, 0, hh * 0.5, d.w * 0.395, 0, { bg: '#e8b84e' }); });
  P.satBusL = st((g, r, h, hh, d) => { C(g, r * 0.35, r * 0.35, h * 0.3, 'gun', hh + h * 0.18, 0, 0, 16); around(4, (a, c, s) => C(g, 0.02, 0.02, h * 0.3, 'silver', hh + h * 0.15, c * d.w * 0.3, s * d.w * 0.3, 6)); });
  /* ---- roues ---- */
  P.wheelS = rd((g, w, h) => { const R = h / 2; around(5, (a) => { const sp = B(g, 0.02, R * 1.4, 0.03, 'silver', R * 0.95 + R * 0.36, -R * 0.2, 0); sp.rotation.x = a; }); });
  P.wheelM = rd((g, w, h) => { const R = h / 2; const hc = C(g, R * 0.35, R * 0.35, 0.04, 'orange', 0, R * 0.95 + R * 0.36, -R * 0.2, 16); hc.rotation.z = Math.PI / 2; });
  P.wheelL = rd((g, w, h) => { const R = h / 2; around(14, (a, c, s) => { const tr = B(g, R * 0.6, 0.06, 0.08, 'rubber', R * 0.95, -R * 0.2 + c * R * 1.01, s * R * 1.01); tr.rotation.x = a; }); const hc = C(g, R * 0.3, R * 0.3, 0.05, 'yellow', 0, R * 0.95 + R * 0.36, -R * 0.2, 6); hc.rotation.z = Math.PI / 2; });
  /* ---- générateurs isotopiques ---- */
  P.rtg = rd((g, w, h, hh) => { lights(g, [[0.3, hh + 0.02, 0, 0.03]], 'glowO'); });
  P.rtgMini = rd((g, w, h, hh) => { C(g, 0.13, 0.13, 0.04, 'kapton', 0, 0.3, 0); });
  P.mmrtg = rd((g, w, h, hh) => { for (const y of [-0.3, 0.3]) C(g, 0.135, 0.135, 0.04, 'gun', y * h, 0.3, 0); plate(g, '☢', 0.08, 0.08, 0.3, 0, 0.135, 0, { bg: '#f2c230', col: '#1d1d1d' }); });
})();
