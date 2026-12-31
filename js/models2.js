/* ==========================================================================
   v38 — MODÈLES UNIQUES, partie 2 : modules empilables, instruments, caisses.
   ========================================================================== */
(function () {
  if (typeof GFX === 'undefined' || !GFX.MK) return;
  const K = GFX.K, T = K.T, TAU = Math.PI * 2, P = GFX.partModel;
  const { M, clear, C, Ch, Cz, B, S, Tor, Pipe, around, onHull, band, arc, lights, lathe, stencil, plate, hatch, porthole, rails, greebleBox, fins } = GFX.MK;
  const dim = d => ({ r: d.w / 2, h: d.h, hh: d.h / 2 });
  const mod = (fn) => (g, d, k, inst) => { const o = dim(d); fn(g, o.r, o.h, o.hh, d, inst); };

  /* ======================= MODULES (32) ======================= */
  P.asrg = mod((g, r, h, hh) => { for (const s of [-1, 1]) { Ch(g, r * 0.28, r * 0.5, 'steel', s * r * 1.15, 0, 0); C(g, r * 0.3, r * 0.3, 0.02, 'gun', 0, s * r * 1.42, 0).rotation.z = Math.PI / 2; }
    fins(g, 12, r, 0, r * 0.18, h * 0.6, 'gun'); stencil(g, 'STIRLING', r, hh * 0.72, h * 0.12, { col: '#ffffff' }); });
  P.fuelCellL = mod((g, r, h, hh) => { for (let i = 0; i < 9; i++) band(g, r, -hh * 0.7 + i * h * 0.17, 0.012, i % 2 ? 'blueAnod' : 'gun');
    for (const a of [0.6, 2.2]) Pipe(g, [Math.cos(a) * r * 1.06, hh * 0.8, Math.sin(a) * r * 1.06], [Math.cos(a) * r * 1.06, -hh * 0.8, Math.sin(a) * r * 1.06], 0.025, 'blueAnod'); stencil(g, 'H₂ · O₂', r, 0, h * 0.16, { ang: Math.PI }); });
  P.fuelCellXL = mod((g, r, h, hh) => { around(4, (a, c, s) => { const o = B(g, r * 0.5, h * 0.7, r * 0.22, 'silver', c * r * 0.92, 0, s * r * 0.92); o.rotation.y = -a + Math.PI / 2; for (let i = 0; i < 6; i++) B(g, r * 0.52, 0.012, r * 0.23, 'blueAnod', c * r * 0.92, -h * 0.3 + i * h * 0.12, s * r * 0.92).rotation.y = -a + Math.PI / 2; }, Math.PI / 4); Tor(g, r * 1.02, 0.03, 'blueAnod', hh * 0.8); });
  P.pmuL = mod((g, r, h, hh) => { arc(g, r * 1.01, 0, h * 0.6, -0.9, 1.8, 'grill'); lights(g, [[Math.sin(2.4) * r * 1.01, hh * 0.4, Math.cos(2.4) * r * 1.01, 0.025], [Math.sin(2.6) * r * 1.01, hh * 0.4, Math.cos(2.6) * r * 1.01, 0.025]], 'glowG'); lights(g, [[Math.sin(2.8) * r * 1.01, hh * 0.4, Math.cos(2.8) * r * 1.01, 0.025]], 'glowO'); });
  P.tcs = mod((g, r, h, hh) => { for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.3; Pipe(g, [Math.sin(a) * r * 1.05, hh * 0.7, Math.cos(a) * r * 1.05], [Math.sin(a) * r * 1.05, -hh * 0.7, Math.cos(a) * r * 1.05], 0.018, 'copper'); }
    for (const s of [-1, 1]) B(g, 0.03, h * 0.7, r * 0.7, 'white', s * r * 1.25, 0, 0); stencil(g, 'TCS', r, 0, h * 0.2, { ang: Math.PI }); });
  P.expSAM = mod((g, r, h, hh) => { around(3, (a, c, s) => { C(g, r * 0.12, r * 0.04, h * 0.16, 'steel', hh + h * 0.06, c * r * 0.5, s * r * 0.5); }); porthole(g, r * 1.01, 0, r * 0.14, 0.4); stencil(g, 'SAM', r, -hh * 0.4, h * 0.18, { ang: Math.PI, col: '#b8352c' }); });
  P.crewRack = mod((g, r, h, hh) => { porthole(g, r * 1.01, h * 0.15, r * 0.16, 0); porthole(g, r * 1.01, -h * 0.15, r * 0.16, 0); rails(g, r, 0, h * 0.6, Math.PI * 0.6); rails(g, r, 0, h * 0.6, -Math.PI * 0.6); lights(g, [[0, hh * 0.9, r * 1.02, 0.03]], 'glowW'); });
  P.crewRackL = mod((g, r, h, hh) => { C(g, r * 1.006, r * 1.006, h * 0.8, 'quilt', 0, 0, 0, 40, true); porthole(g, r * 1.02, 0, r * 0.12, 0);
    const pf = B(g, r * 0.9, 0.06, r * 0.6, 'gun', 0, -hh * 0.5, 0); onHull(pf, r * 1.15, Math.PI); for (let i = 0; i < 3; i++) greebleBox(g, r * 1.15, -hh * 0.5 + 0.18, 0.25, 0.25, Math.PI - 0.3 + i * 0.3, i % 2 ? 'kapton' : 'white'); rails(g, r, h * 0.2, h * 0.5, 1.4); });
  P.o2Tank = mod((g, r, h, hh) => { band(g, r, 0, h * 0.35, 'green'); stencil(g, 'O₂', r, 0, h * 0.28, { col: '#ffffff' }); C(g, 0.04, 0.04, h * 0.2, 'steel', hh + 0.05, r * 0.5, 0); });
  P.scrubber = mod((g, r, h, hh) => { around(6, (a, c, s) => { C(g, r * 0.12, r * 0.12, h * 0.8, a < Math.PI ? 'white' : 'lime', 0, c * r * 1.05, s * r * 1.05, 12); C(g, r * 0.13, r * 0.13, 0.03, 'gun', hh * 0.75, c * r * 1.05, s * r * 1.05, 12); }); });
  P.o2GenL = mod((g, r, h, hh) => { for (let i = 0; i < 6; i++) greebleBox(g, r, -hh * 0.6 + i * h * 0.15, 0.22, 0.09, 0.3, i % 2 ? 'blueAnod' : 'white'); Pipe(g, [-r * 0.6, hh, 0], [-r * 0.6, hh + h * 0.3, 0], 0.02, 'steel'); stencil(g, 'OGS', r, 0, h * 0.18, { ang: Math.PI, col: '#2a5fae' }); });
  P.algae = mod((g, r, h, hh) => { // tubes verts lumineux en hélice derrière le verre
    const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * TAU * 5; pts.push(new T.Vector3(Math.cos(a) * r * 0.82, -hh * 0.85 + t * hh * 1.7, Math.sin(a) * r * 0.82)); }
    const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, Math.max(0.025, r * 0.05), 6), M('glowG')); g.add(tube); C(g, r * 0.25, r * 0.25, h * 0.9, 'lime', 0, 0, 0, 12); });
  P.shelter = mod((g, r, h, hh) => { around(12, (a, c, s) => B(g, 0.05, h * 0.8, 0.08, 'gun', c * r * 1.01, 0, s * r * 1.01, -a)); stencil(g, '☢ ABRI', r, 0, h * 0.16, { col: '#e8b000', bg: '#1d1d1d' }); });
  P.stormShelter = mod((g, r, h, hh) => { for (let j = 0; j < 3; j++) around(10, (a, c, s) => { const o = B(g, r * 0.55, h * 0.26, 0.06, j % 2 ? 'gun' : 'concreteDark', c * r * 1.02, -hh * 0.6 + j * h * 0.3, s * r * 1.02); o.rotation.y = -a + Math.PI / 2; }, j * 0.3); hatch(g, r * 1.06, -hh * 0.3, r * 0.2, 0); });
  P.labMini = mod((g, r, h, hh) => { around(6, (a, c, s) => C(g, r * 0.08, r * 0.08, h * 0.12, a % 2 ? 'glass' : 'steel', hh + h * 0.06, c * r * 0.55, s * r * 0.55, 10)); const cam = Cz(g, r * 0.12, r * 0.2, 'gun', 0, 0, r * 1.05); stencil(g, 'CURIO', r, -hh * 0.4, h * 0.16, { ang: Math.PI }); });
  P.labField = mod((g, r, h, hh) => { porthole(g, r * 1.01, h * 0.1, r * 0.13, 0.5); porthole(g, r * 1.01, h * 0.1, r * 0.13, -0.5); C(g, 0.025, 0.025, h * 0.6, 'silver', hh + h * 0.3, r * 0.6, 0); B(g, 0.1, 0.08, 0.14, 'white', r * 0.6, hh + h * 0.62, 0); greebleBox(g, r, -hh * 0.3, 0.24, 0.2, Math.PI, 'kapton'); });
  P.labOrbital = mod((g, r, h, hh) => { const pf = B(g, r * 1.2, 0.05, r * 0.7, 'gun', 0, hh * 0.65, 0); onHull(pf, r * 1.3, -Math.PI / 2); for (let i = 0; i < 4; i++) greebleBox(g, r * 1.3, hh * 0.65 + 0.15, 0.2, 0.22, -Math.PI / 2 - 0.4 + i * 0.27, ['kapton', 'white', 'gold', 'white'][i]);
    porthole(g, r * 1.01, -h * 0.1, r * 0.1, 0); porthole(g, r * 1.01, -h * 0.1, r * 0.1, 0.25); stencil(g, 'KIBO', r, -hh * 0.55, h * 0.06, { ang: Math.PI }); C(g, r * 0.5, r * 0.5, 0.05, 'silver', hh * 0.95, 0, 0, 24); });
  P.labSurface = mod((g, r, h, hh) => { const dm = new T.Mesh(new T.SphereGeometry(r * 0.6, 20, 8, 0, TAU, 0, Math.PI / 2), M('sky')); dm.position.y = hh; g.add(dm); hatch(g, r * 1.02, -hh * 0.4, r * 0.22, 0); porthole(g, r * 1.01, h * 0.15, r * 0.1, 0.6); porthole(g, r * 1.01, h * 0.15, r * 0.1, -0.6); stencil(g, 'ATLAS', r, h * 0.32, h * 0.07, { ang: Math.PI }); });
  P.iceTank = mod((g, r, h, hh) => { C(g, r * 1.005, r * 1.005, h * 0.7, 'quilt', 0, 0, 0, 32, true); around(3, (a, c, s) => { const w = B(g, r * 0.25, h * 0.4, 0.02, 'sky', c * r * 1.02, 0, s * r * 1.02); w.rotation.y = -a + Math.PI / 2; }); stencil(g, 'H₂O', r, hh * 0.85, h * 0.1, { col: '#2a5fae' }); });
  P.metTank = mod((g, r, h, hh) => { around(8, (a, c, s) => B(g, 0.06, h * 0.9, 0.05, 'yellow', c * r * 1.01, 0, s * r * 1.01, -a)); stencil(g, 'Fe · Al · Ti', r, 0, h * 0.14, { col: '#f2c230', wide: 1.3 }); });
  P.metTankL = mod((g, r, h, hh) => { around(24, (a, c, s) => B(g, 0.05, h * 0.75, 0.05, 'gun', c * r * 1.01, 0, s * r * 1.01, -a)); hatch(g, r * 1.03, 0, r * 0.25, 0, 'yellow'); stencil(g, 'MÉTAUX', r, hh * 0.82, h * 0.08, { col: '#f2c230' }); });
  P.gasTank = mod((g, r, h, hh) => { around(5, (a, c, s) => { C(g, r * 0.16, r * 0.16, h * 0.75, 'steel', 0, c * r * 1.0, s * r * 1.0, 12); S(g, r * 0.16, 'steel', c * r, h * 0.375, s * r); S(g, r * 0.16, 'steel', c * r, -h * 0.375, s * r); }); });
  P.he3Tank = mod((g, r, h, hh) => { for (const y of [-0.3, 0, 0.3]) Tor(g, r * 1.02, 0.02, 'glowB', y * h); C(g, 0.03, 0.03, h * 0.3, 'frostW', hh + h * 0.12, -r * 0.5, 0); stencil(g, 'He-3', r, h * 0.15, h * 0.16, { col: '#2aa8ff', ang: Math.PI / 2 }); });
  P.iceMelter = mod((g, r, h, hh) => { for (let i = 0; i < 7; i++) Tor(g, r * 1.03, 0.018, 'copper', -hh * 0.75 + i * h * 0.12); C(g, r * 0.12, r * 0.08, h * 0.3, 'steel', hh + h * 0.14, r * 0.5, 0); });
  P.smelter = mod((g, r, h, hh) => { around(6, (a, c, s) => { const sl = B(g, r * 0.2, h * 0.08, 0.02, 'glowO', c * r * 1.01, -hh * 0.3, s * r * 1.01); sl.rotation.y = -a + Math.PI / 2; }); C(g, r * 0.14, r * 0.18, h * 0.5, 'rust', hh + h * 0.25, r * 0.45, 0, 12); C(g, r * 0.16, r * 0.16, 0.04, 'gun', hh + h * 0.5, r * 0.45, 0, 12); stencil(g, 'VULCAIN', r, hh * 0.45, h * 0.1, { col: '#ff8a3a', ang: Math.PI }); });
  P.methaner = mod((g, r, h, hh) => { for (const s of [-1, 1]) { C(g, r * 0.16, r * 0.16, h * 1.0, 'steel', 0, s * r * 0.95, -r * 0.25, 14); Tor(g, r * 0.17, 0.015, 'gun', hh * 0.5, s * r * 0.95, -r * 0.25); } C(g, 0.04, 0.03, h * 0.35, 'steel', hh + h * 0.16, 0, r * 0.4); stencil(g, 'CH₄', r, 0, h * 0.2, { ang: 0 }); });
  P.xeSep = mod((g, r, h, hh) => { around(8, (a, c, s) => { C(g, r * 0.08, r * 0.08, h * 0.95, 'chrome', 0, c * r * 0.75, s * r * 0.75, 10); }, 0.2); C(g, r * 0.6, r * 0.6, h * 0.05, 'gun', hh * 0.98); stencil(g, 'Xe · Kr', r, -hh * 0.5, h * 0.12, { ang: Math.PI }); });
  P.ppu = mod((g, r, h, hh) => { fins(g, 24, r, 0, r * 0.12, h * 0.75, 'silver'); lights(g, [[0, hh * 0.3, r * 1.15, 0.02]], 'glowB'); });
  P.electrolyzer = mod((g, r, h, hh) => { S(g, r * 0.25, 'white', r * 1.05, h * 0.2, 0); S(g, r * 0.2, 'blueAnod', -r * 1.05, h * 0.2, 0); for (const s of [-1, 1]) Pipe(g, [s * r * 1.05, 0, 0], [s * r * 0.95, -hh * 0.6, 0], 0.025, 'steel'); stencil(g, 'HYDRA', r, -hh * 0.4, h * 0.13, { col: '#2a5fae' }); });
  P.yard = mod((g, r, h, hh) => { // chantier orbital : cadre en treillis, grue, projecteurs
    around(8, (a, c, s) => B(g, 0.08, h * 1.05, 0.08, 'yellow', c * r * 1.08, 0, s * r * 1.08), Math.PI / 8);
    for (const y of [-hh, 0, hh]) Tor(g, r * 1.08, 0.04, 'yellow', y);
    const arm = new T.Group(); arm.position.set(0, hh + 0.1, 0); g.add(arm); C(arm, 0.1, 0.12, 0.4, 'gun', 0.2); B(arm, 0.12, 0.12, r * 1.6, 'yellow', 0, 0.42, r * 0.7); B(arm, 0.08, 0.6, 0.08, 'gun', 0, 0.12, r * 1.45);
    lights(g, [[r * 1.08, hh, 0, 0.06], [-r * 1.08, hh, 0, 0.06], [0, hh, r * 1.08, 0.06], [0, hh, -r * 1.08, 0.06]], 'glowW'); stencil(g, 'FORGE', r, -hh * 0.6, h * 0.08, { ang: Math.PI / 8 }); });
  P.subHull = mod((g, r, h, hh) => { // sous-marin : coque orange, hublots, ballasts et hélice
    C(g, r * 1.004, r * 1.004, h * 0.9, 'orange', 0, 0, 0, 32, true); for (const a of [0, 1, -1]) porthole(g, r * 1.02, h * 0.15, r * 0.14, a * 0.55);
    for (const s of [-1, 1]) { C(g, r * 0.18, r * 0.18, h * 0.8, 'yellow', 0, s * r * 1.1, -r * 0.2, 14); S(g, r * 0.18, 'yellow', s * r * 1.1, h * 0.4, -r * 0.2); S(g, r * 0.18, 'yellow', s * r * 1.1, -h * 0.4, -r * 0.2); }
    const pr = new T.Group(); pr.position.set(0, -hh * 0.6, -r * 1.1); g.add(pr); Cz(pr, 0.06, 0.25, 'gun', 0, 0, 0.1); around(4, (a) => { const bl = B(pr, 0.04, r * 0.4, 0.12, 'brass', 0, 0, 0); bl.rotation.z = a; }); lights(g, [[0, hh * 0.9, r * 1.02, 0.05]], 'glowW'); stencil(g, 'NAUTILE', r, -h * 0.25, h * 0.1, { col: '#1d2433' }); });
  P.tradePost = mod((g, r, h, hh) => { // comptoir : auvent rayé, enseigne lumineuse, caisses
    const aw = new T.Mesh(new T.CylinderGeometry(r * 1.35, r * 1.02, h * 0.12, 24, 1, true, -0.9, 1.8), M('orange')); aw.position.y = hh * 0.5; aw.material = M('orange'); g.add(aw);
    for (let i = 0; i < 6; i++) arc(g, r * 1.2, hh * 0.5, h * 0.12, -0.9 + i * 0.3, 0.15, 'white');
    stencil(g, 'AGORA', r, hh * 0.78, h * 0.1, { col: '#ffd34a', bg: '#1b2a4e' }); for (let i = 0; i < 3; i++) B(g, 0.3, 0.3, 0.3, i % 2 ? 'cream' : 'olive', (i - 1) * 0.36, -hh + 0.15, r * 1.2);
    lights(g, [[Math.sin(-0.9) * r * 1.35, hh * 0.44, Math.cos(-0.9) * r * 1.35, 0.04], [Math.sin(0.9) * r * 1.35, hh * 0.44, Math.cos(0.9) * r * 1.35, 0.04]], 'glowO'); });

  /* ======================= INSTRUMENTS RADIAUX (38) ======================= */
  const R0 = (fn) => (g, d) => fn(g, d.w, d.h, d.h / 2, d);
  P.pmu = R0((g, w, h, hh) => { lights(g, [[w * 0.51, hh * 0.3, -w * 0.25, 0.015], [w * 0.51, hh * 0.3, 0, 0.015]], 'glowG'); plate(g, 'PMU', w * 0.45, h * 0.22, w * 0.505, -hh * 0.4, 0, Math.PI / 2, { bg: '#1b2a4e', col: '#fff' }); });
  P.heater = R0((g, w, h, hh) => { for (let i = 0; i < 4; i++) B(g, 0.01, h * 0.8, 0.012, 'glowO', w * 0.51, 0, (i - 1.5) * w * 0.18); });
  P.cryo = R0((g, w, h, hh) => { fins(g, 8, w * 0.3, hh * 0.6, w * 0.15, h * 0.08, 'silver'); g.children.slice(-8).forEach(f => f.position.x += w * 0.35); C(g, w * 0.32, w * 0.32, 0.02, 'frostW', -hh * 0.5, w * 0.35, 0); });
  P.reactWheel = R0((g, w, h, hh) => { Tor(g, w * 0.42, 0.012, 'redAnod', 0, w * 0.2, 0, true).rotation.y = Math.PI / 2; });
  P.starTracker = R0((g, w, h, hh) => { for (const s of [-1, 1]) { const b = C(g, w * 0.12, w * 0.16, w * 0.3, 'gun', 0, w * 0.55, hh * 0.3, 12); b.rotation.z = -Math.PI / 2; b.rotation.y = s * 0.4; b.position.z = s * w * 0.15; } });
  P.antPatch = R0((g, w, h, hh) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) B(g, 0.006, h * 0.35, w * 0.35, 'copper', 0.06, (i - 0.5) * h * 0.45, (j - 0.5) * w * 0.45); });
  P.antLaser = R0((g, w, h, hh) => { const gb = new T.Group(); gb.position.set(w * 0.4, hh + 0.04, 0); g.add(gb); Tor(gb, w * 0.3, 0.01, 'gold', 0); S(gb, w * 0.06, 'glowG', 0, 0.02, 0); });
  P.expMag = R0((g, w, h, hh, d) => { const L = h * 3.2; S(g, 0.045, 'gun', L, 0, 0); for (let i = 1; i < 4; i++) Tor(g, 0.03, 0.006, 'kapton', 0, i * L / 4, 0, true).rotation.y = Math.PI / 2; });
  P.expPart = R0((g, w, h, hh) => { for (let i = 0; i < 3; i++) { const c = C(g, w * 0.05, w * 0.08, w * 0.15, 'gun', -hh * 0.5 + i * hh * 0.5, w * 0.55, -w * 0.32, 8); c.rotation.z = -Math.PI / 2; } });
  P.expDust = R0((g, w, h, hh) => { const sh = B(g, 0.01, h * 0.6, w * 0.6, 'glass', w * 0.505, hh * 0.1, 0); B(g, 0.012, 0.012, w * 0.62, 'silver', w * 0.51, hh * 0.7, 0); });
  P.expUV = R0((g, w, h, hh) => { const s = C(g, w * 0.24, w * 0.24, w * 0.08, 'purple', 0, w * 0.88, 0, 16); s.rotation.z = Math.PI / 2; });
  P.expPlasma = R0((g, w, h, hh) => { const L = h * 3.2; S(g, 0.05, 'gold', L + 0.08, 0, 0); S(g, 0.035, 'gold', L * 0.5, 0.06, 0); });
  P.expCam = R0((g, w, h, hh) => { for (const z of [-1, 1]) { const l = C(g, w * 0.08, w * 0.1, w * 0.2, 'gun', hh * 0.55, w * 0.6, z * w * 0.2, 10); l.rotation.z = -Math.PI / 2; } plate(g, 'MSC', w * 0.3, h * 0.12, w * 0.505, -hh * 0.6, 0, Math.PI / 2); });
  P.expSpec = R0((g, w, h, hh) => { C(g, w * 0.26, w * 0.26, 0.015, 'kapton', 0, w * 0.75, 0, 16).rotation.z = Math.PI / 2; fins(g, 6, 0, -hh * 0.75, w * 0.1, h * 0.06, 'frostW'); g.children.slice(-6).forEach(f => f.position.x += w * 0.25); });
  P.expLidar = R0((g, w, h, hh) => { lights(g, [[w * 0.4, hh + 0.01, 0, w * 0.07]], 'glowG'); Tor(g, w * 0.31, 0.012, 'gun', hh * 0.6, w * 0.4, 0); });
  P.expNeutron = R0((g, w, h, hh) => { for (let i = 0; i < 3; i++) { const t = Tor(g, w * 0.39, 0.01, i ? 'gun' : 'blueAnod', 0, 0.12 + w * 0.38, 0, true); t.rotation.y = i * Math.PI / 3; } });
  P.expGamma = R0((g, w, h, hh) => { const L = h * 3.2; C(g, 0.09, 0.09, 0.22, 'frostW', 0, L, 0, 12); C(g, 0.1, 0.1, 0.02, 'gun', 0.11, L, 0, 12); });
  P.expMassSpec = R0((g, w, h, hh) => { for (let i = 0; i < 3; i++) Ch(g, 0.015, w * 0.3, 'steel', w * 0.6, hh * 0.6 - i * 0.05, -w * 0.35); plate(g, 'MS', w * 0.25, h * 0.14, w * 0.505, -hh * 0.5, w * 0.15, Math.PI / 2); });
  P.expRadar = R0((g, w, h, hh) => { for (let i = 0; i < 12; i++) B(g, 0.012, h * 0.95, 0.01, 'copper', 0.21, 0, -w / 2 + (i + 0.5) * w / 12); });
  P.expSolarObs = R0((g, w, h, hh) => { const s = new T.Mesh(new T.CylinderGeometry(w * 0.34, w * 0.34, h * 0.25, 16, 1, true, 0, Math.PI), M('white')); s.material = M('mesh'); s.position.set(w * 0.4, hh + h * 0.1, 0); g.add(s); lights(g, [[w * 0.4, hh, 0, w * 0.1]], 'glowO'); });
  P.expInterf = R0((g, w, h, hh) => { around(3, (a, c, s) => { S(g, w * 0.04, 'glowB', 0.3 + w * 0.5 + c * w * 0.4, 0.04, s * w * 0.4); }); B(g, 0.03, 0.03, w * 0.9, 'silver', 0.3 + w * 0.5, 0, 0).rotation.y = Math.PI / 3; });
  P.expAPXS = R0((g, w, h, hh) => { Tor(g, 0.09, 0.015, 'gun', -h * 0.62, 0.1 + w * 0.9, 0); B(g, 0.06, 0.06, 0.06, 'redAnod', 0.1 + w * 0.45, 0.06, 0); });
  P.expMeteo = R0((g, w, h, hh) => { const v = B(g, 0.02, 0.1, 0.16, 'white', 0.12, hh + 0.12, 0.1); B(g, 0.2, 0.01, 0.01, 'silver', 0.12, hh * 0.3, 0); });
  P.expPano = R0((g, w, h, hh) => { for (const z of [-1, 1]) { const l = C(g, 0.035, 0.035, 0.06, 'glass', hh, 0.25, z * 0.06, 10); l.rotation.z = Math.PI / 2; } C(g, 0.04, 0.04, 0.15, 'gun', hh + 0.12, 0.14, 0, 10); });
  P.expGPR = R0((g, w, h, hh) => { B(g, w * 0.48, 0.02, w * 0.95, 'gun', w * 0.25, -hh - 0.01, 0); for (let i = 0; i < 4; i++) B(g, w * 0.5, 0.01, 0.015, 'copper', w * 0.25, -hh - 0.025, (i - 1.5) * w * 0.22); plate(g, 'GPR', w * 0.3, h * 0.2, w * 0.505, 0, 0, Math.PI / 2, { bg: '#2b2e33', col: '#f2c230' }); });
  P.expPlants = R0((g, w, h, hh) => { lights(g, [[w * 0.4, hh * 0.85, -w * 0.25, 0.02], [w * 0.4, hh * 0.85, 0.0, 0.02], [w * 0.4, hh * 0.85, w * 0.25, 0.02]], 'glowP'); });
  P.expObs = R0((g, w, h, hh) => { Tor(g, w * 0.22, 0.012, 'rubber', 0, w * 0.75, 0, true).rotation.y = Math.PI / 2; B(g, w * 0.1, h * 0.2, w * 0.1, 'redAnod', w * 0.3, hh * 0.45, w * 0.3); });
  P.o2Can = R0((g, w, h, hh) => { for (let i = 0; i < 3; i++) Tor(g, w * 0.31, 0.01, 'green', -hh * 0.6 + i * hh * 0.6, w * 0.35, 0); C(g, 0.03, 0.03, 0.06, 'brass', hh + 0.03, w * 0.35, 0, 8); });
  P.o2Gen = R0((g, w, h, hh) => { for (let i = 0; i < 4; i++) B(g, 0.02, h * 0.15, w * 0.8, i % 2 ? 'blueAnod' : 'silver', w * 0.505, -hh * 0.6 + i * hh * 0.4, 0); plate(g, 'O₂', w * 0.2, h * 0.14, w * 0.52, hh * 0.75, 0, Math.PI / 2, { bg: '#3a8a3a', col: '#fff' }); });
  P.moxie = R0((g, w, h, hh) => { C(g, w * 0.14, w * 0.14, h * 0.6, 'steel', 0, w * 0.62, 0, 12); fins(g, 8, w * 0.14, hh * 0.4, 0.05, h * 0.06, 'gold'); g.children.slice(-8).forEach(f => f.position.x += w * 0.62); plate(g, 'MOXIE', w * 0.35, h * 0.12, w * 0.505, -hh * 0.7, -w * 0.25, Math.PI / 2, { bg: '#b8352c', col: '#fff' }); });
  P.dosimeter = R0((g, w, h, hh) => { plate(g, '☢', w * 0.25, w * 0.25, w * 0.505, hh * 0.3, 0, Math.PI / 2, { bg: '#f2c230', col: '#1d1d1d' }); });
  P.relayCube = R0((g, w, h, hh) => { const wp = C(g, 0.005, 0.005, h * 1.4, 'silver', hh + h * 0.7, 0.04, w * 0.4, 6); lights(g, [[0.04, hh * 0.2, -w * 0.4, 0.015]], 'glowG'); });
  P.scanner = R0((g, w, h, hh) => { const s = C(g, w * 0.3, w * 0.3, 0.03, 'chrome', hh + 0.1, 0.18, 0, 20); S(g, 0.04, 'glowB', 0.18, hh + 0.14, 0); });
  P.oxyReg = R0((g, w, h, hh) => { const hp = C(g, w * 0.3, w * 0.12, h * 0.4, 'rust', hh + h * 0.2, w * 0.25, 0, 12); C(g, w * 0.08, w * 0.08, h * 0.3, 'glowO', -hh * 0.2, w * 0.52, 0, 10); });
  P.gasScoop = R0((g, w, h, hh) => { const sc = C(g, w * 0.36, w * 0.24, h * 0.15, 'steel', hh + h * 0.05, w * 0.4, 0, 16, true); sc.material = M('steel'); fins(g, 6, w * 0.3, -hh * 0.3, 0.06, h * 0.25, 'silver'); g.children.slice(-6).forEach(f => f.position.x += w * 0.4); });
  P.he3Scoop = R0((g, w, h, hh) => { const sc = C(g, w * 0.5, w * 0.3, h * 0.14, 'gold', hh + h * 0.05, w * 0.4, 0, 18, true); Tor(g, w * 0.31, 0.015, 'glowB', 0, w * 0.4, 0); Tor(g, w * 0.31, 0.015, 'glowB', -hh * 0.5, w * 0.4, 0); });
  P.cryoCooler = R0((g, w, h, hh) => { for (const s of [-1, 1]) { const f = B(g, w * 0.5, h * 0.5, 0.01, 'frostW', w * 0.35, 0, s * w * 0.36); } C(g, w * 0.1, w * 0.1, h * 0.2, 'blueAnod', hh + h * 0.1, w * 0.35, 0, 10); });
  P.stasisCtl = R0((g, w, h, hh) => { const sc = B(g, 0.01, h * 0.45, w * 0.6, 'glowB', w * 0.505, hh * 0.1, 0); sc.material = M('glowB'); lights(g, [[w * 0.51, -hh * 0.6, w * 0.2, 0.015]], 'glowP'); });

  /* ======================= CAISSES (9) ======================= */
  const BX = (fn) => (g, d) => { const w = d.w, h = d.h, hh = h / 2; fn(g, w, h, hh); };
  P.lsBox = BX((g, w, h, hh) => { for (const z of [-0.3, 0.3]) B(g, w * 0.52, h * 1.01, 0.03, 'olive', w * 0.25, 0, z * w); plate(g, 'VIVRES', w * 0.6, h * 0.2, w * 0.25, hh * 0.45, w * 0.51, 0, { bg: '#5d6b3e', col: '#f2efe2' }); });
  P.expPhysio = BX((g, w, h, hh) => { const s = B(g, 0.01, h * 0.3, w * 0.5, 'glowB', w * 0.505, hh * 0.35, 0); Tor(g, h * 0.18, 0.02, 'gun', -hh * 0.4, w * 0.56, 0, true).rotation.y = Math.PI / 2; });
  P.expMedical = BX((g, w, h, hh) => { B(g, 0.01, h * 0.35, w * 0.12, 'redAnod', w * 0.505, hh * 0.3, 0); B(g, 0.01, h * 0.12, w * 0.36, 'redAnod', w * 0.505, hh * 0.3, 0); C(g, w * 0.06, w * 0.06, w * 0.2, 'gun', hh + 0.02, w * 0.25, 0).rotation.x = Math.PI / 2; });
  P.expFurnace = BX((g, w, h, hh) => { const p = Cz(g, h * 0.15, 0.02, 'glowO', w * 0.51, -hh * 0.1, 0); p.rotation.set(0, 0, Math.PI / 2); fins(g, 6, 0, hh * 0.7, w * 0.22, h * 0.08, 'gun'); g.children.slice(-6).forEach(f => f.position.x += w * 0.25); });
  P.expFluids = BX((g, w, h, hh) => { S(g, h * 0.2, 'water', w * 0.62, 0, 0); Tor(g, h * 0.21, 0.01, 'silver', 0, w * 0.62, 0, true).rotation.y = Math.PI / 2; });
  P.expCrystals = BX((g, w, h, hh) => { const win = B(g, 0.01, h * 0.4, w * 0.5, 'glass', w * 0.505, 0, 0); for (let i = 0; i < 5; i++) { const c = new T.Mesh(new T.OctahedronGeometry(w * 0.06), M('crystal')); c.position.set(w * 0.47, -h * 0.12 + (i % 2) * h * 0.1, (i - 2) * w * 0.09); c.scale.y = 1.6; g.add(c); } });
  P.suitPlus = BX((g, w, h, hh) => { S(g, w * 0.16, 'white', w * 0.55, hh * 0.3, 0); const v = S(g, w * 0.12, 'visor', w * 0.66, hh * 0.3, 0); v.scale.set(0.6, 0.8, 1); plate(g, 'EVA', w * 0.4, h * 0.14, w * 0.25, -hh * 0.55, w * 0.51, 0, { bg: '#2a5fae', col: '#fff' }); });
  P.radVest = BX((g, w, h, hh) => { plate(g, '☢', w * 0.4, w * 0.4, w * 0.505, 0, 0, Math.PI / 2, { bg: '#f2c230', col: '#1d1d1d' }); });
  P.hullArmor = BX((g, w, h, hh) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const p = B(g, 0.04, h * 0.3, w * 0.45, 'gun', w * 0.52, -hh * 0.65 + i * h * 0.33, (j - 0.5) * w * 0.48); for (const sz of [-1, 1]) S(g, 0.015, 'steel', w * 0.545, -hh * 0.65 + i * h * 0.33 + h * 0.11, (j - 0.5) * w * 0.48 + sz * w * 0.18); } });
})();
