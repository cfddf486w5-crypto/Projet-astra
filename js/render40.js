/* ==========================================================================
   v40 — BASES, COLONIES, SURFACES ET RENDU
   A. Bâtiments de base : un vrai modèle 3D par bâtiment (habitat, serre,
      usine à O₂, atelier, labo, champ solaire, réacteur, aire, garage, tour
      radio, foreuse, silos, parc, route), fusionnés par matériau.
   B. Vie des colonies : astronautes qui marchent, rovers qui font la navette,
      atterrisseur cargo, grues qui pivotent, étincelles de soudure, panneaux
      qui suivent le soleil ; nuit : fenêtres qui s'allument une à une, halos,
      flaques de lumière, balises clignotantes.
   C. Surfaces : herbes hautes et fleurs (Terra, Éden), pics de glace
      (Glacia, Névée), reflets scintillants de la glace, brume au sol,
      poussière en suspension, nuage de poussière à l'atterrissage.
   D. Rendu : étalonnage par astre, rayons de lumière dans l'atmosphère,
      braises et lueur de rentrée, ombres élargies autour des bases.
   Tout ce qui est lourd est coupé en qualité « Économie ».
   ========================================================================== */
(function () {
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined') return;
  const T = THREE, TAU2 = Math.PI * 2, QL = () => (GFX.QL ? GFX.QL() : 1);
  const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const cl01 = x => Math.max(0, Math.min(1, x));

  /* ================= Textures procédurales ================= */
  const TX = {};
  function cv(n, f) { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); return c; }
  function tex(key, n, f, rep) { if (TX[key]) return TX[key]; const t = new T.CanvasTexture(cv(n, f)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (rep) t.repeat.set(rep[0], rep[1]); return TX[key] = t; }
  const panelTex = () => tex('panel', 256, (x, n) => { x.fillStyle = '#e8ecf0'; x.fillRect(0, 0, n, n);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = 226 + (hsh(i * 7 + j * 13) * 22 | 0); x.fillStyle = `rgb(${v},${v + 2},${v + 5})`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    x.strokeStyle = '#a9b2bd'; x.lineWidth = 2; for (let k = 0; k <= 4; k++) { x.beginPath(); x.moveTo(k * 64, 0); x.lineTo(k * 64, n); x.stroke(); x.beginPath(); x.moveTo(0, k * 64); x.lineTo(n, k * 64); x.stroke(); }
    x.fillStyle = '#8d96a2'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (const [a, b] of [[6, 6], [58, 6], [6, 58], [58, 58]]) { x.beginPath(); x.arc(i * 64 + a, j * 64 + b, 1.4, 0, TAU2); x.fill(); }
    const g = x.createLinearGradient(0, n * 0.7, 0, n); g.addColorStop(0, 'rgba(120,100,80,0)'); g.addColorStop(1, 'rgba(120,100,80,0.18)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  const solarTex = () => tex('solar', 128, (x, n) => { x.fillStyle = '#0d1f4a'; x.fillRect(0, 0, n, n); x.strokeStyle = '#5d7bb8'; x.lineWidth = 1;
    for (let k = 0; k <= 8; k++) { x.beginPath(); x.moveTo(k * 16, 0); x.lineTo(k * 16, n); x.stroke(); x.beginPath(); x.moveTo(0, k * 16); x.lineTo(n, k * 16); x.stroke(); }
    x.strokeStyle = '#c8d4e8'; x.lineWidth = 1.5; for (let k = 0; k < 8; k++) { x.beginPath(); x.moveTo(0, k * 16 + 8); x.lineTo(n, k * 16 + 8); x.stroke(); } });
  const corrTex = () => tex('corr', 128, (x, n) => { for (let i = 0; i < n; i++) { const v = 170 + 50 * Math.sin(i / n * TAU2 * 16); x.fillStyle = `rgb(${v | 0},${v + 4 | 0},${v + 10 | 0})`; x.fillRect(i, 0, 1, n); } });
  const radTex = () => tex('rad', 128, (x, n) => { x.fillStyle = '#f2f4f6'; x.fillRect(0, 0, n, n); x.fillStyle = '#c3cad3'; for (let i = 0; i < n; i += 8) x.fillRect(i, 0, 2, n); x.fillStyle = '#9aa3ae'; x.fillRect(0, 0, n, 4); x.fillRect(0, n - 4, n, 4); });
  const hazTex = () => tex('haz', 64, (x, n) => { x.fillStyle = '#f2c230'; x.fillRect(0, 0, n, n); x.fillStyle = '#1c1c1c'; for (let k = -n; k < n * 2; k += 16) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 8, 0); x.lineTo(k + 8 - n, n); x.lineTo(k - n, n); x.fill(); } });
  const latticeTex = () => tex('lat', 128, (x, n) => { x.clearRect(0, 0, n, n); x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(3, 0, n - 6, n); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(n, n); x.moveTo(n, 0); x.lineTo(0, n); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(0, n / 2); x.lineTo(n, n / 2); x.stroke(); });
  const ladderTex = () => tex('lad', 64, (x, n) => { x.clearRect(0, 0, n, n); x.fillStyle = '#fff'; x.fillRect(4, 0, 6, n); x.fillRect(n - 10, 0, 6, n); for (let y = 4; y < n; y += 16) x.fillRect(4, y, n - 8, 4); });
  const padTex = () => tex('pad', 512, (x, n) => { x.fillStyle = '#6e7177'; x.fillRect(0, 0, n, n);
    for (let k = 0; k < 4000; k++) { const v = 90 + (hsh(k) * 60 | 0); x.fillStyle = `rgba(${v},${v},${v + 4},0.35)`; x.fillRect(hsh(k + 1) * n, hsh(k + 2) * n, 2, 2); }
    const g = x.createRadialGradient(n / 2, n / 2, 10, n / 2, n / 2, n * 0.36); g.addColorStop(0, 'rgba(20,16,12,0.75)'); g.addColorStop(1, 'rgba(20,16,12,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.strokeStyle = '#f0f0f0'; x.lineWidth = 10; x.beginPath(); x.arc(n / 2, n / 2, n * 0.38, 0, TAU2); x.stroke(); x.lineWidth = 6; x.beginPath(); x.arc(n / 2, n / 2, n * 0.3, 0, TAU2); x.stroke();
    x.fillStyle = '#f2c230'; x.font = 'bold 150px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('A', n / 2, n / 2 + 8);
    x.strokeStyle = '#f2c230'; x.lineWidth = 8; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU2; x.beginPath(); x.moveTo(n / 2 + Math.cos(a) * n * 0.42, n / 2 + Math.sin(a) * n * 0.42); x.lineTo(n / 2 + Math.cos(a) * n * 0.47, n / 2 + Math.sin(a) * n * 0.47); x.stroke(); } });
  const concTex = () => tex('conc', 256, (x, n) => { x.fillStyle = '#8b8d90'; x.fillRect(0, 0, n, n); for (let k = 0; k < 3000; k++) { const v = 110 + (hsh(k + 9) * 70 | 0); x.fillStyle = `rgba(${v},${v},${v},0.4)`; x.fillRect(hsh(k + 3) * n, hsh(k + 4) * n, 2, 2); } x.strokeStyle = 'rgba(40,40,40,.5)'; x.lineWidth = 2; x.strokeRect(1, 1, n - 2, n - 2); });
  const roadTex = () => tex('road', 256, (x, n) => { x.fillStyle = '#4f5358'; x.fillRect(0, 0, n, n); for (let k = 0; k < 2500; k++) { const v = 60 + (hsh(k + 5) * 50 | 0); x.fillStyle = `rgba(${v},${v},${v},0.5)`; x.fillRect(hsh(k + 6) * n, hsh(k + 7) * n, 2, 2); }
    x.fillStyle = '#e8e8e8'; for (let y = 8; y < n; y += 64) x.fillRect(n / 2 - 3, y, 6, 36); x.fillStyle = '#d8b030'; x.fillRect(14, 0, 5, n); x.fillRect(n - 19, 0, 5, n); });
  const beltTex = () => tex('belt', 64, (x, n) => { x.fillStyle = '#26282c'; x.fillRect(0, 0, n, n); x.fillStyle = '#3c4046'; for (let y = 0; y < n; y += 8) x.fillRect(0, y, n, 3); x.fillStyle = '#7a5a3c'; for (let k = 0; k < 40; k++) x.fillRect(8 + hsh(k) * 48, hsh(k + 50) * n, 4, 3); });
  const glowTex = () => tex('glow', 64, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  const blobTex = () => tex('blob', 128, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, n * 0.18, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  const trackTex = () => tex('track', 64, (x, n) => { x.clearRect(0, 0, n, n); x.fillStyle = 'rgba(0,0,0,0.5)'; for (let y = 0; y < n; y += 6) { x.fillRect(10, y, 12, 3); x.fillRect(n - 22, y, 12, 3); } x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(8, 0, 16, n); x.fillRect(n - 24, 0, 16, n); });
  const flagTex = () => tex('flag', 128, (x, n) => { x.fillStyle = '#1b3f8f'; x.fillRect(0, 0, n, n); x.fillStyle = '#ff8a2a'; x.fillRect(0, n * 0.72, n, n * 0.12); x.fillStyle = '#fff'; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 12 : 30, a = -Math.PI / 2 + k * Math.PI / 5; x.lineTo(n / 2 + Math.cos(a) * r, n * 0.4 + Math.sin(a) * r); } x.fill(); });
  const grassTex = () => tex('tuft', 128, (x, n) => { x.clearRect(0, 0, n, n); for (let k = 0; k < 26; k++) { const bx = 10 + hsh(k) * (n - 20), lean = (hsh(k + 30) - 0.5) * 40, top = 10 + hsh(k + 60) * 50, v = 150 + (hsh(k + 90) * 90 | 0);
      const g = x.createLinearGradient(0, n, 0, top); g.addColorStop(0, `rgb(${v * 0.6 | 0},${v * 0.68 | 0},${v * 0.5 | 0})`); g.addColorStop(1, `rgb(${v},${v},${v * 0.8 | 0})`); x.fillStyle = g;
      x.beginPath(); x.moveTo(bx - 3, n); x.quadraticCurveTo(bx + lean * 0.3, (n + top) / 2, bx + lean, top); x.quadraticCurveTo(bx + lean * 0.3 + 2, (n + top) / 2, bx + 3, n); x.fill(); } });
  const mistTex = () => tex('mist', 256, (x, n) => { x.clearRect(0, 0, n, n); for (let k = 0; k < 90; k++) { const px = hsh(k) * n, py = hsh(k + 40) * n, r = 20 + hsh(k + 80) * 60;
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { const g = x.createRadialGradient(px + dx, py + dy, 0, px + dx, py + dy, r); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px + dx - r, py + dy - r, 2 * r, 2 * r); } } });
  const mistFade = () => tex('mistF', 128, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, n, n); });

  /* ================= Matériaux partagés ================= */
  let MT = null;
  function mats() {
    if (MT) return MT; const S = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 0.6, metalness: 0.15 }, o));
    const latY = latticeTex().clone(); latY.needsUpdate = true; latY.repeat.set(1, 6);
    const lat = latticeTex().clone(); lat.needsUpdate = true; lat.repeat.set(1, 7);
    const belt = beltTex(); belt.repeat.set(1, 4);
    MT = {
      hull: S({ map: panelTex(), bumpMap: panelTex(), bumpScale: 0.015, roughness: 0.5 }), hullG: S({ color: 0xaab3bf, map: panelTex(), roughness: 0.55 }),
      metal: S({ color: 0xbfc7d1, metalness: 0.7, roughness: 0.3 }), dark: S({ color: 0x2c3138, roughness: 0.75 }), orange: S({ color: 0xe07a2a, roughness: 0.5 }), yellow: S({ color: 0xf2c230, roughness: 0.45, metalness: 0.2 }),
      gold: S({ color: 0xd9a43a, metalness: 0.9, roughness: 0.22 }), blue: S({ color: 0x2f6fd0, roughness: 0.4 }),
      glass: new T.MeshStandardMaterial({ color: 0xb8ecff, transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0.2, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }),
      solar: S({ map: solarTex(), metalness: 0.55, roughness: 0.22, envMapIntensity: 1.4 }), rad: S({ map: radTex(), roughness: 0.4 }), radHot: S({ map: radTex(), roughness: 0.4, emissive: 0xff5a1a, emissiveIntensity: 0.08 }),
      corr: S({ map: corrTex(), roughness: 0.45, metalness: 0.35 }), corrD: S({ map: corrTex(), roughness: 0.45, metalness: 0.35, side: T.DoubleSide }), haz: S({ map: hazTex(), roughness: 0.5 }),
      lat: S({ map: lat, alphaTest: 0.5, side: T.DoubleSide, color: 0xd5dbe3, metalness: 0.5, roughness: 0.35 }), latY: S({ map: latY, alphaTest: 0.5, side: T.DoubleSide, color: 0xf2c230, metalness: 0.3, roughness: 0.4 }),
      ladder: S({ map: ladderTex(), alphaTest: 0.5, side: T.DoubleSide, color: 0xcfd5dc, metalness: 0.5 }),
      conc: S({ map: concTex(), roughness: 0.92, metalness: 0 }), pad: S({ map: padTex(), roughness: 0.9, metalness: 0 }), road: S({ map: roadTex(), roughness: 0.95, metalness: 0 }), belt: S({ map: belt, roughness: 0.8 }),
      soil: S({ color: 0x4a3626, roughness: 1, metalness: 0 }), plant: S({ color: 0x3fae5a, roughness: 0.8, metalness: 0, emissive: 0x0c3a16, emissiveIntensity: 0.3 }), plant2: S({ color: 0x7fd04a, roughness: 0.8, metalness: 0 }),
      fruit: S({ color: 0xe8442c, roughness: 0.5 }), trunk: S({ color: 0x5a4030, roughness: 0.95, metalness: 0 }), grass: S({ color: 0x4f9a4a, roughness: 1, metalness: 0 }), water: S({ color: 0x2f78c0, roughness: 0.05, metalness: 0.3, envMapIntensity: 1.5 }),
      winA: S({ color: 0x1a222c, emissive: 0xffd9a0, emissiveIntensity: 0.3, roughness: 0.2 }), winB: S({ color: 0x1a222c, emissive: 0xffd9a0, emissiveIntensity: 0.3, roughness: 0.2 }), winC: S({ color: 0x1a222c, emissive: 0xbfe4ff, emissiveIntensity: 0.3, roughness: 0.2 }),
      grow: S({ color: 0x552244, emissive: 0xff5ad8, emissiveIntensity: 0.6 }), lightW: S({ color: 0xfff4d8, emissive: 0xffe2a8, emissiveIntensity: 0.4 }), lightB: S({ color: 0x9fd8ff, emissive: 0x4fb0ff, emissiveIntensity: 0.8 }), lightG: S({ color: 0x9fffc0, emissive: 0x3fff8a, emissiveIntensity: 1 }),
      beacon: S({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 1 }), beaconY: S({ color: 0xffb020, emissive: 0xffa010, emissiveIntensity: 1 }),
      padL: [0, 1, 2, 3, 4, 5, 6, 7].map(() => S({ color: 0x9fffc0, emissive: 0x3fff8a, emissiveIntensity: 0.5 })),
      suit: S({ color: 0xf2f2ee, roughness: 0.7 }), visor: S({ color: 0x8a6a20, metalness: 1, roughness: 0.12 }), tire: S({ color: 0x1e2024, roughness: 0.9 }),
      flag: new T.MeshStandardMaterial({ map: flagTex(), side: T.DoubleSide, roughness: 0.8 }),
      blob: new T.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      track: new T.MeshBasicMaterial({ map: trackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, opacity: 0.8 }),
      pool: new T.MeshBasicMaterial({ map: glowTex(), color: 0xffc27a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }),
      halo: new T.PointsMaterial({ map: glowTex(), size: 3.2, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending }),
      haloR: new T.PointsMaterial({ map: glowTex(), size: 2.6, sizeAttenuation: true, color: 0xff3a20, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending }),
      spark: new T.PointsMaterial({ map: glowTex(), size: 0.7, sizeAttenuation: true, color: 0xbfe8ff, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending }),
      flame: new T.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }),
    };
    return MT;
  }
  const bermMats = {};
  const terrMats = {}; function terrMat(b) { const id = b ? b.id : 'x'; if (terrMats[id]) return terrMats[id]; const c = (b && b.col) || [140, 130, 120]; return terrMats[id] = new T.MeshStandardMaterial({ color: new T.Color(Math.min(1, c[0] / 255 * 0.85 + 0.12), Math.min(1, c[1] / 255 * 0.85 + 0.12), Math.min(1, c[2] / 255 * 0.85 + 0.12)), roughness: 0.95, metalness: 0, flatShading: true }); }
  function bermMat(b) { const id = b ? b.id : 'x'; if (bermMats[id]) return bermMats[id]; const c = (b && b.col) || [140, 130, 120]; return bermMats[id] = new T.MeshStandardMaterial({ color: new T.Color(c[0] / 255 * 0.7, c[1] / 255 * 0.7, c[2] / 255 * 0.7), roughness: 1, metalness: 0, flatShading: true }); }

  /* ================= Outils de modélisation ================= */
  const G3 = T; // alias court
  function put(par, geo, m, x, y, z, rx, ry, rz, sx, sy, sz) { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); if (sx) o.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); o.castShadow = true; o.receiveShadow = true; par.add(o); return o; }
  const cyl = (rt, rb, h, s, open, t0, tl) => new T.CylinderGeometry(rt, rb, h, s || 20, 1, !!open, t0 || 0, tl == null ? TAU2 : tl);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const sph = (r, w, h, p0, pl, t0, tl) => new T.SphereGeometry(r, w || 16, h || 10, p0 || 0, pl == null ? TAU2 : pl, t0 || 0, tl == null ? Math.PI : tl);
  const hemi = (r, s) => sph(r, s || 24, Math.max(6, (s || 24) >> 1), 0, TAU2, 0, Math.PI / 2);
  const tor = (r, t, rs, ts, arc) => new T.TorusGeometry(r, t, rs || 6, ts || 24, arc == null ? TAU2 : arc);
  function ring(par, n, r, y, geo, m, skip, faceOut) { for (let k = 0; k < n; k++) { const a = k / n * TAU2 + 0.0001; if (skip && skip(a)) continue; put(par, geo, m, Math.cos(a) * r, y, Math.sin(a) * r, 0, faceOut ? Math.PI / 2 - a : 0, 0); } }
  const halo = (par, x, y, z, c) => { (par.userData.halos = par.userData.halos || []).push([x, y, z, c || 'w']); };
  function animNode(par, kind, x, y, z) { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); g.userData.anim = kind; g.userData.keep = 1; par.add(g); return g; }

  /* Fusion des maillages statiques par matériau (beaucoup moins d'appels de dessin sur iPhone). */
  function mergeStatic(root) {
    root.updateMatrixWorld(true); const inv = new T.Matrix4().copy(root.matrixWorld).invert(), byMat = new Map(), kill = [];
    const hidden = []; root.traverse(o => { if (o.isMesh && !o.visible) hidden.push(o); }); for (const o of hidden) o.parent.remove(o);
    root.traverse(o => { if (!o.isMesh || o === root) return; let q = o.parent; while (q && q !== root) { if (q.userData.keep) return; q = q.parent; } if (o.userData.keep) return;
      const k = o.material.uuid; if (!byMat.has(k)) byMat.set(k, { m: o.material, list: [] }); byMat.get(k).list.push(o); kill.push(o); });
    for (const { m, list } of byMat.values()) { if (list.length < 2) continue; const P = [], N = [], U = [], mt = new T.Matrix4();
      for (const o of list) { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); mt.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mt);
        const pa = g.attributes.position.array, na = g.attributes.normal ? g.attributes.normal.array : null, ua = g.attributes.uv ? g.attributes.uv.array : null, n = pa.length / 3;
        for (let i = 0; i < pa.length; i++) P.push(pa[i]); for (let i = 0; i < n * 3; i++) N.push(na ? na[i] : 0); for (let i = 0; i < n * 2; i++) U.push(ua ? ua[i] : 0); g.dispose(); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      g.computeBoundingSphere(); const mesh = new T.Mesh(g, m); mesh.castShadow = !m.transparent; mesh.receiveShadow = true;
      for (const o of list) { o.parent.remove(o); } root.add(mesh); }
    return root;
  }

  /* ================= A. Modèles de bâtiments ================= */
  const M = () => mats();
  const B40 = {
    hab(p) { const m = M(); put(p, cyl(4.5, 4.7, 0.6, 28), m.dark, 0, 0.3, 0); put(p, cyl(4.1, 4.1, 3.0, 28), m.hull, 0, 2.1, 0); put(p, hemi(4.1, 28), m.hull, 0, 3.6, 0, 0, 0, 0, 1, 0.5, 1);
      put(p, cyl(4.15, 4.15, 0.18, 28, true), m.gold, 0, 3.52, 0); put(p, cyl(4.15, 4.15, 0.22, 28, true), m.orange, 0, 0.78, 0);
      let w = 0; ring(p, 12, 4.1, 2.35, box(0.85, 0.5, 0.14), null, null, true); p.children.slice(-12).forEach((o, k) => { o.material = [m.winA, m.winB, m.winC][k % 3]; }); void w;
      for (const o of p.children.slice(-12)) { const a = Math.atan2(o.position.z, o.position.x); if (Math.abs(a - Math.PI / 2) < 0.45) o.visible = false; }
      put(p, cyl(1.05, 1.05, 2.0, 16), m.hullG, 0, 1.9, 4.75, Math.PI / 2); put(p, box(1.2, 1.7, 0.1), m.dark, 0, 1.75, 5.78); put(p, box(1.4, 0.12, 0.14), m.haz, 0, 2.7, 5.78); put(p, sph(0.13, 8, 6), m.lightW, 0, 3.1, 5.55); halo(p, 0, 3.1, 5.7, 'w');
      put(p, cyl(0.9, 0.9, 0.25, 16), m.metal, 0, 5.68, 0); put(p, cyl(0.05, 0.05, 2.2, 6), m.metal, 1.6, 6.0, -1.1); const d = put(p, sph(0.6, 12, 6, 0, TAU2, 0, Math.PI / 2.4), m.hull, 1.6, 6.9, -1.1, -0.9); void d; put(p, sph(0.12, 8, 6), m.beacon, 1.6, 7.15, -1.1); halo(p, 1.6, 7.15, -1.1, 'r');
      for (const s of [-1, 1]) put(p, box(0.1, 1.6, 2.4), m.rad, s * 4.3, 2.2, -1.6); put(p, tor(4.55, 0.5, 6, 28), 'berm', 0, 0.3, 0, Math.PI / 2); },
    serre(p) { const m = M(); put(p, box(8.8, 0.4, 6.6), m.dark, 0, 0.2, 0); put(p, cyl(3, 3, 8.4, 22, true, 0, Math.PI), m.glass, 0, 0.4, 0, 0, 0, Math.PI / 2);
      for (let k = 0; k < 5; k++) put(p, tor(3.02, 0.07, 6, 22, Math.PI), m.metal, -4 + k * 2, 0.4, 0, 0, Math.PI / 2);
      for (const s of [-1, 1]) { put(p, new T.CircleGeometry(3, 22, 0, Math.PI), m.glass, s * 4.2, 0.4, 0, 0, Math.PI / 2); put(p, tor(3.02, 0.12, 6, 22, Math.PI), m.hull, s * 4.2, 0.4, 0, 0, Math.PI / 2); }
      for (const z of [-1.3, 1.3]) { put(p, box(7.6, 0.5, 1.1), m.soil, 0, 0.65, z); put(p, box(7.6, 0.06, 0.18), m.grow, 0, 2.6, z); for (let k = 0; k < 11; k++) { const x = -3.5 + k * 0.7, s = 0.28 + hsh(k + z * 9) * 0.22; put(p, new T.IcosahedronGeometry(1, 0), k % 3 ? m.plant : m.plant2, x, 1.05 + s * 0.6, z + (hsh(k * 3 + z) - 0.5) * 0.3, hsh(k) * 3, hsh(k + 1) * 3, 0, s, s * 1.4, s); if (k % 4 === 1) put(p, sph(0.09, 6, 4), m.fruit, x + 0.15, 1.35, z + 0.2); } }
      put(p, box(1.3, 2.1, 1.5), m.hullG, 4.95, 1.2, 0); put(p, box(0.08, 1.6, 0.9), m.dark, 5.62, 1.1, 0); put(p, box(0.9, 0.7, 0.9), m.hullG, -4.9, 0.75, 1.9); put(p, cyl(0.3, 0.3, 0.1, 12), m.dark, -4.9, 1.15, 1.9); },
    o2(p) { const m = M(); put(p, box(8.4, 0.3, 7), m.conc, 0, 0.15, 0);
      for (const x of [-2, 2]) { put(p, cyl(1.35, 1.35, 5.2, 22), m.hull, x, 3.0, -0.9); put(p, hemi(1.35, 22), m.hull, x, 5.6, -0.9, 0, 0, 0, 1, 0.6, 1); put(p, cyl(1.37, 1.37, 0.45, 22, true), m.blue, x, 4.2, -0.9);
        for (const y of [1.2, 2.6, 5.1]) put(p, tor(1.37, 0.05, 6, 24), m.metal, x, y, -0.9, Math.PI / 2); for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) put(p, cyl(0.08, 0.1, 0.9, 6), m.metal, x + dx * 0.9, 0.5, -0.9 + dz * 0.9); }
      put(p, box(3.6, 1.8, 2.2), m.hullG, 0, 1.2, 2.2); for (let k = 0; k < 3; k++) put(p, box(0.6, 0.08, 1.7), m.dark, -1.1 + k * 1.1, 2.14, 2.2); put(p, box(1.2, 0.4, 0.06), m.winB, 0.8, 1.5, 3.31); put(p, sph(0.14, 8, 6), m.lightB, -1.3, 1.9, 3.32); halo(p, -1.3, 1.9, 3.45, 'b');
      put(p, cyl(0.14, 0.14, 4.0, 8), m.metal, 0, 5.2, -0.9, 0, 0, Math.PI / 2); for (const x of [-1.2, 1.2]) put(p, cyl(0.11, 0.11, 3.2, 8), m.metal, x, 2.9, 0.6, 0.55); put(p, box(0.08, 1.4, 2.2), m.rad, 3.95, 1.5, 2.2); },
    atelier(p) { const m = M(); put(p, box(9, 0.3, 8.4), m.conc, 0, 0.15, 0); put(p, box(8, 3.2, 6.6), m.corr, 0, 1.9, 0); put(p, cyl(3.3, 3.3, 8, 22, false, 0, Math.PI), m.hull, 0, 3.5, 0, 0, 0, Math.PI / 2, 0.42, 1, 1);
      put(p, box(4.2, 2.8, 0.1), m.dark, 0, 1.7, 3.33); for (let k = 0; k < 6; k++) put(p, box(4.1, 0.05, 0.04), m.metal, 0, 0.6 + k * 0.42, 3.39); put(p, box(4.7, 0.3, 0.12), m.haz, 0, 3.2, 3.35); for (const s of [-1, 1]) put(p, box(0.3, 2.9, 0.12), m.haz, s * 2.25, 1.75, 3.35);
      put(p, box(6, 0.36, 0.08), m.winC, 0, 2.9, -3.33); for (const s of [-1, 1]) put(p, box(0.08, 0.36, 4), m.winA, s * 4.02, 2.9, 0); put(p, box(0.6, 0.25, 0.3), m.lightW, 0, 3.55, 3.5); halo(p, 0, 3.5, 3.75, 'w');
      for (const x of [-2, 2]) { put(p, cyl(0.35, 0.35, 0.8, 10), m.metal, x, 4.9, 0); put(p, cyl(0.5, 0.5, 0.1, 10), m.dark, x, 5.32, 0); }
      put(p, box(1.1, 1.1, 1.1), m.orange, 3.3, 0.85, 4.0); put(p, box(0.9, 0.9, 0.9), m.yellow, 3.3, 1.85, 4.0, 0, 0.4); put(p, box(1.2, 0.8, 0.9), m.hullG, 2.0, 0.7, 4.2);
      put(p, cyl(0.4, 0.5, 0.5, 10), m.yellow, -3.5, 0.55, 4.0); put(p, box(0.25, 1.7, 0.25), m.yellow, -3.5, 1.5, 4.0, 0, 0, 0.5); put(p, box(0.2, 1.3, 0.2), m.yellow, -3.0, 2.5, 4.0, 0, 0, -0.9); },
    labo(p) { const m = M(); put(p, cyl(3.9, 4.1, 0.5, 26), m.dark, 0, 0.25, 0); put(p, cyl(3.5, 3.5, 3.6, 26), m.hull, 0, 2.3, 0); put(p, cyl(2.9, 3.5, 0.6, 26), m.hullG, 0, 4.4, 0);
      put(p, hemi(2.2, 22), m.glass, 0, 4.7, 0); put(p, tor(2.2, 0.08, 6, 26), m.metal, 0, 4.72, 0, Math.PI / 2); put(p, cyl(1.2, 1.2, 0.5, 16), m.dark, 0, 4.95, 0); put(p, cyl(3.52, 3.52, 0.16, 26, true), m.lightB, 0, 3.75, 0);
      ring(p, 10, 3.5, 2.5, box(0.8, 0.55, 0.14), null, null, true); p.children.slice(-10).forEach((o, k) => { o.material = k % 2 ? m.winB : m.winC; const a = Math.atan2(o.position.z, o.position.x); if (Math.abs(a - Math.PI / 2) < 0.4) o.visible = false; });
      put(p, cyl(0.9, 0.9, 1.6, 14), m.hullG, 0, 1.6, 4.1, Math.PI / 2); put(p, box(1.0, 1.4, 0.1), m.dark, 0, 1.5, 4.92); put(p, sph(0.12, 8, 6), m.lightW, 0, 2.55, 4.8); halo(p, 0, 2.55, 4.95, 'w');
      put(p, cyl(0.07, 0.07, 3.4, 6), m.metal, 2.4, 6.2, -1.4); const an = animNode(p, 'spin', 2.4, 7.9, -1.4); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU2; put(an, box(0.5, 0.03, 0.03), m.metal, Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25, 0, -a, 0); put(an, hemi(0.1, 8), m.dark, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, Math.PI / 2, -a, 0); }
      put(p, box(0.5, 0.35, 0.35), m.hullG, 2.4, 7.3, -1.4); put(p, sph(0.8, 12, 6, 0, TAU2, 0, Math.PI / 2.4), m.hull, -2.2, 5.6, 1.0, -0.8, 0.6); put(p, box(1.6, 1.2, 0.6), m.hullG, 3.2, 0.9, 2.2, 0, -0.6); },
    solaire(p) { const m = M(); for (const [x, z] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) { put(p, cyl(0.45, 0.55, 0.2, 10), m.conc, x, 0.1, z); put(p, cyl(0.11, 0.14, 1.6, 8), m.metal, x, 0.9, z);
        const pv = animNode(p, 'track', x, 1.75, z); put(pv, box(3.7, 0.05, 2.7), m.metal, 0, -0.05, 0); put(pv, box(3.6, 0.07, 2.6), m.solar, 0, 0.02, 0); put(pv, box(0.18, 0.18, 2.4), m.dark, 0, -0.15, 0); }
      put(p, box(0.8, 0.9, 0.6), m.hullG, 0, 0.45, 0); put(p, sph(0.08, 6, 4), m.lightG, 0.25, 0.75, 0.31); },
    fission(p) { const m = M(); put(p, cyl(3.2, 3.5, 0.6, 26), m.conc, 0, 0.3, 0); put(p, cyl(2.4, 2.6, 4.2, 26), m.hull, 0, 2.7, 0); put(p, hemi(2.4, 24), m.hull, 0, 4.8, 0, 0, 0, 0, 1, 0.7, 1);
      put(p, cyl(2.62, 2.62, 0.5, 26, true), m.yellow, 0, 1.3, 0); put(p, cyl(2.62, 2.62, 0.3, 26, true), m.haz, 0, 0.8, 0);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); put(p, box(0.12, 3.6, 2.6), m.radHot, c * 3.9, 2.4, s * 3.9, 0, -a, 0); put(p, cyl(0.12, 0.12, 1.3, 8), m.metal, c * 3.05, 3.2, s * 3.05, 0, -a, Math.PI / 2); put(p, cyl(0.12, 0.12, 1.3, 8), m.metal, c * 3.05, 1.6, s * 3.05, 0, -a, Math.PI / 2); }
      put(p, sph(0.16, 8, 6), m.beacon, 0, 6.55, 0); halo(p, 0, 6.6, 0, 'r'); put(p, tor(4.7, 0.03, 4, 48), m.yellow, 0, 0.95, 0, Math.PI / 2); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU2; put(p, cyl(0.04, 0.04, 1.0, 5), m.metal, Math.cos(a) * 4.7, 0.5, Math.sin(a) * 4.7); } },
    pad(p) { const m = M(); put(p, cyl(4.9, 5.0, 0.3, 40), m.pad, 0, 0.15, 0); put(p, tor(4.9, 0.09, 6, 48), m.yellow, 0, 0.3, 0, Math.PI / 2);
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU2; put(p, sph(0.18, 8, 6), m.padL[k], Math.cos(a) * 4.55, 0.42, Math.sin(a) * 4.55); }
      put(p, cyl(0.08, 0.1, 6, 8), m.metal, 4.2, 3.0, 4.2); put(p, box(0.7, 0.3, 0.4), m.lightW, 3.95, 6.0, 3.95, 0.5, Math.PI / 4); halo(p, 3.9, 5.9, 3.9, 'w'); },
    garage(p) { const m = M(); put(p, box(9, 0.25, 8.8), m.conc, 0, 0.12, 0); put(p, cyl(3.7, 3.7, 8, 22, true, Math.PI / 2, Math.PI), m.corrD, 0, 0.25, 0, Math.PI / 2);
      for (let k = 0; k < 5; k++) put(p, tor(3.72, 0.08, 6, 22, Math.PI), m.metal, 0, 0.25, -4 + k * 2); put(p, new T.CircleGeometry(3.7, 22, 0, Math.PI), m.hullG, 0, 0.25, -4); put(p, tor(3.74, 0.14, 6, 22, Math.PI), m.haz, 0, 0.25, 4.0);
      const rv = roverModel(); rv.position.set(0, 0.25, 0.4); p.add(rv); put(p, box(0.4, 1.4, 0.3), m.hullG, 3.9, 0.95, 4.2); put(p, sph(0.09, 6, 4), m.lightG, 3.9, 1.5, 4.36); halo(p, 3.9, 1.5, 4.5, 'g');
      put(p, box(3.6, 0.15, 0.15), m.lightW, 0, 3.35, 3.95); halo(p, 0, 3.3, 4.2, 'w'); },
    radio(p) { const m = M(); put(p, box(3.2, 0.4, 3.2), m.conc, 0, 0.2, 0); put(p, cyl(0.55, 1.0, 14, 4, true), m.lat, 0, 7.4, 0, 0, Math.PI / 4); put(p, cyl(1.1, 1.1, 0.15, 12), m.metal, 0, 14.45, 0);
      const d = animNode(p, 'spinSlow', 0, 14.6, 0); const dish = new T.LatheGeometry(Array.from({ length: 9 }, (_, k) => new T.Vector2(0.01 + k * 0.28, (k * 0.28) ** 2 * 0.2)), 24);
      put(d, dish, M().hull.clone(), 0, 0.9, 0.2, -0.9); d.children[0].material.side = T.DoubleSide; put(d, cyl(0.25, 0.35, 0.9, 10), m.dark, 0, 0.45, 0);
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU2; put(d, cyl(0.03, 0.03, 1.8, 4), m.metal, Math.cos(a) * 0.6, 1.9, 0.2 + Math.sin(a) * 0.6 + 0.6, 0.6 * Math.sin(a) - 0.5, 0, -0.6 * Math.cos(a)); } put(d, cyl(0.12, 0.12, 0.4, 8), m.gold, 0, 2.4, 1.3, -0.9);
      put(p, sph(0.2, 8, 6), m.beacon, 0, 17.2, 0); halo(p, 0, 17.3, 0, 'r'); put(p, sph(0.14, 8, 6), m.beacon, 0.75, 9, 0.75); halo(p, 0.8, 9, 0.8, 'r');
      put(p, box(2, 1.6, 1.6), m.hullG, 2.7, 0.8, 2.4); put(p, box(0.8, 0.35, 0.06), m.winB, 2.7, 1.1, 3.22); },
    mine(p) { const m = M(); put(p, box(8.6, 0.3, 8.6), m.conc, 0, 0.15, 0); put(p, cyl(0.5, 1.7, 9.5, 4, true), m.latY, 0, 5.05, 0, 0, Math.PI / 4); put(p, box(1.5, 0.6, 1.5), m.yellow, 0, 9.9, 0);
      const dr = animNode(p, 'drill', 0, 0, 0); put(dr, cyl(0.2, 0.2, 9.6, 10), m.metal, 0, 4.8, 0); put(dr, box(1.1, 1.0, 1.1), m.orange, 0, 6.2, 0); put(dr, cyl(0.35, 0.05, 0.8, 10), m.dark, 0, 0.2, 0);
      put(p, box(2, 1.4, 2), m.orange, 2.9, 2.5, -2.4); put(p, cyl(1.0, 0.3, 1.2, 4), m.orange, 2.9, 1.2, -2.4, 0, Math.PI / 4); for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) put(p, cyl(0.07, 0.07, 1.9, 5), m.metal, 2.9 + dx, 0.95, -2.4 + dz);
      const belt = put(p, box(0.8, 0.12, 4.2), m.belt, 1.6, 2.0, -0.6, 0.38, 0.9, 0); void belt; for (const k of [0, 1]) put(p, cyl(0.06, 0.06, 1.6 + k * 0.8, 5), m.metal, 0.9 + k * 1.3, 0.9 + k * 0.4, 0.2 - k * 1.1);
      put(p, new T.ConeGeometry(2.1, 1.8, 11), 'ore', -2.6, 0.9, 2.6); put(p, box(1.8, 1.2, 1.2), m.hullG, -2.8, 0.75, -2.6); put(p, cyl(0.12, 0.12, 1.2, 6), m.dark, -2.4, 1.9, -2.6);
      put(p, sph(0.2, 8, 6), m.beaconY, 0, 10.4, 0); halo(p, 0, 10.5, 0, 'y'); },
    silo(p) { const m = M(); put(p, cyl(4.4, 4.5, 0.35, 26), m.conc, 0, 0.17, 0);
      for (const x of [-2, 2]) { put(p, cyl(1.9, 1.9, 0.8, 20), m.dark, x, 0.75, 0); put(p, cyl(1.8, 1.8, 6.5, 22), m.hull, x, 4.4, 0); put(p, hemi(1.8, 22), m.hull, x, 7.65, 0, 0, 0, 0, 1, 0.55, 1); put(p, cyl(1.82, 1.82, 0.5, 22, true), m.orange, x, 5.6, 0);
        for (const y of [2.0, 4.0, 7.2]) put(p, tor(1.82, 0.05, 6, 24), m.metal, x, y, 0, Math.PI / 2); put(p, new T.PlaneGeometry(0.55, 6.6), m.ladder, x, 4.4, 1.86); }
      put(p, box(2.4, 0.1, 0.9), m.metal, 0, 7.9, 0); put(p, new T.PlaneGeometry(2.4, 0.6), m.lat, 0, 8.25, 0.45); put(p, cyl(0.15, 0.15, 7, 8), m.metal, 0, 3.5, -1.2); put(p, sph(0.14, 8, 6), m.beacon, 2, 8.75, 0); halo(p, 2, 8.8, 0, 'r'); },
    parc(p) { const m = M(); put(p, cyl(4.7, 4.8, 0.5, 30), m.hull, 0, 0.25, 0); put(p, cyl(4.5, 4.5, 0.12, 30), m.grass, 0, 0.52, 0); put(p, hemi(4.6, 30), m.glass, 0, 0.5, 0);
      const e = new T.EdgesGeometry(new T.IcosahedronGeometry(4.62, 1)), pa = e.attributes.position.array, keep = []; for (let i = 0; i < pa.length; i += 6) if (pa[i + 1] > -0.05 && pa[i + 4] > -0.05) for (let k = 0; k < 6; k++) keep.push(pa[i + k]);
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(keep, 3)); const ls = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xdfe6ee })); ls.position.y = 0.5; ls.userData.keep = 1; p.add(ls);
      put(p, cyl(1.1, 1.1, 0.05, 20), m.water, 1.5, 0.6, -1.2); put(p, box(0.6, 0.03, 4.2), m.conc, -0.6, 0.6, 0.4, 0, 0.5);
      for (const [x, z, s] of [[-2.2, -1.6, 1], [-1.8, 2.1, 0.8], [2.4, 1.6, 1.1], [0.4, -2.9, 0.7]]) { put(p, cyl(0.09, 0.14, 1.5 * s, 6), m.trunk, x, 0.55 + 0.75 * s, z); put(p, new T.IcosahedronGeometry(0.9 * s, 1), hsh(x) > 0.5 ? m.plant : m.plant2, x, 0.55 + 1.9 * s, z, 0, 0, 0, 1, 1.15, 1); }
      put(p, box(1.2, 0.1, 0.4), m.trunk, 0.9, 0.95, 1.2); for (const [x, z] of [[-3.2, 0.5], [2.8, -2.5]]) { put(p, cyl(0.04, 0.05, 1.4, 5), m.dark, x, 1.25, z); put(p, sph(0.12, 8, 6), m.lightW, x, 2.0, z); halo(p, x, 2.0, z, 'w'); } },
    route(p) { const m = M(); put(p, box(10, 0.12, 10), m.road, 0, 0.06, 0); },
  };
  function roverModel() { const m = M(), g = new T.Group(); put(g, box(2.4, 0.45, 1.5), m.hullG, 0, 0.75, 0); put(g, box(1.0, 0.7, 1.3), m.hull, 0.55, 1.3, 0); put(g, box(0.06, 0.45, 1.1), m.winC, 1.06, 1.35, 0);
    put(g, box(0.6, 0.3, 1.0), m.solar, -0.7, 1.05, 0); put(g, cyl(0.04, 0.04, 0.9, 5), m.metal, -0.9, 1.45, 0.5); put(g, box(0.15, 0.1, 0.2), m.dark, -0.9, 1.92, 0.5);
    for (const s of [-1, 1]) put(g, sph(0.09, 6, 4), m.lightW, 1.22, 0.85, s * 0.5);
    for (let k = 0; k < 6; k++) { const w = new T.Group(); w.position.set(-0.85 + (k % 3) * 0.85, 0.38, k < 3 ? 0.85 : -0.85); w.userData.wheel = 1; w.userData.keep = 1; put(w, cyl(0.38, 0.38, 0.28, 14), m.tire, 0, 0, 0, Math.PI / 2); put(w, cyl(0.2, 0.2, 0.3, 10), m.metal, 0, 0, 0, Math.PI / 2); g.add(w); }
    return g; }
  let WALK = null;
  function walkerModel() { if (!WALK) WALK = mergeStatic(walkerBase()); const g = WALK.clone(), legs = [], arms = []; g.traverse(o => { if (o.userData.leg) legs[o.userData.leg > 0 ? 1 : 0] = o; if (o.userData.arm) arms[o.userData.arm > 0 ? 1 : 0] = o; }); g.userData.legs = legs; g.userData.arms = arms; return g; }
  function walkerBase() { const m = M(), g = new T.Group(), body = new T.Group(); body.position.y = 0.92; g.add(body);
    put(body, box(0.5, 0.62, 0.32), m.suit, 0, 0.32, 0); put(body, box(0.46, 0.55, 0.24), m.hullG, 0, 0.36, -0.26); put(body, box(0.18, 0.12, 0.05), m.orange, 0.12, 0.45, 0.17);
    put(body, sph(0.2, 12, 8), m.suit, 0, 0.82, 0); put(body, sph(0.17, 12, 8, -0.9, 1.8, 0.6, 1.3), m.visor, 0, 0.82, 0.05, 0, Math.PI / 2, 0);
    const legs = [], arms = []; for (const s of [-1, 1]) { const l = new T.Group(); l.position.set(s * 0.13, 0.92, 0); put(l, box(0.18, 0.86, 0.22), m.suit, 0, -0.43, 0); put(l, box(0.2, 0.14, 0.32), m.dark, 0, -0.86, 0.05); l.userData.keep = 1; l.userData.leg = s; g.add(l); legs.push(l);
      const a = new T.Group(); a.position.set(s * 0.32, 1.5, 0); put(a, box(0.14, 0.6, 0.16), m.suit, 0, -0.3, 0); a.userData.keep = 1; a.userData.arm = s; g.add(a); arms.push(a); }
    return g; }
  function landerModel() { const m = M(), g = new T.Group(); put(g, cyl(1.3, 1.5, 2.4, 16), m.hull, 0, 2.6, 0); put(g, new T.ConeGeometry(1.3, 1.2, 16), m.hull, 0, 4.4, 0); put(g, cyl(1.52, 1.52, 0.3, 16, true), m.gold, 0, 1.6, 0);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU2 + 0.78; put(g, cyl(0.06, 0.06, 2.2, 5), m.metal, Math.cos(a) * 1.7, 0.9, Math.sin(a) * 1.7, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); put(g, cyl(0.3, 0.3, 0.08, 8), m.metal, Math.cos(a) * 2.2, 0.04, Math.sin(a) * 2.2); }
    put(g, cyl(0.5, 0.7, 0.6, 12), m.dark, 0, 1.2, 0); const f = new T.Mesh(new T.ConeGeometry(0.7, 4, 12, 1, true), m.flame); f.rotation.x = Math.PI; f.position.y = -1; g.add(f); g.userData.flame = f; return g; }

  B40.terraf = function (p) { const m = M(); put(p, box(9, 0.35, 9), m.conc, 0, 0.17, 0); put(p, box(6.5, 3.2, 4.2), m.corr, -0.6, 1.9, -1.6); put(p, box(6.6, 0.3, 4.3), m.orange, -0.6, 3.6, -1.6);
    for (const [x, z, h] of [[-2.6, 1.8, 9], [0, 2.2, 11], [2.6, 1.8, 9]]) { put(p, cyl(0.55, 0.75, h, 14), m.hull, x, h / 2 + 0.3, z); put(p, cyl(0.58, 0.58, 0.5, 14, true), m.haz, x, h * 0.8, z); put(p, cyl(0.5, 0.5, 0.15, 14), m.beaconY, x, h + 0.35, z); halo(p, x, h + 0.5, z, 'y'); }
    for (const x of [2.8, 3.8]) { put(p, cyl(0.5, 0.5, 2.6, 12), m.hullG, x, 1.6, -2.6); put(p, hemi(0.5, 12), m.hullG, x, 2.9, -2.6); } put(p, cyl(0.12, 0.12, 5.4, 6), m.metal, 0.4, 3.1, 0.2, 0, 0, Math.PI / 2); put(p, box(0.08, 0.36, 3), m.winA, 2.66, 2.2, -1.6); };
  function lvKit(p, k, lv) { const m = M(); // panneau de niveau près de l'entrée + ajouts visibles par niveau
    put(p, cyl(0.05, 0.05, 1.6, 5), m.metal, 4.3, 0.8, 4.3); for (let n = 0; n < lv; n++) put(p, box(0.7, 0.16, 0.06), m.yellow, 4.3, 1.1 + n * 0.24, 4.34);
    const L2 = lv >= 2, L3 = lv >= 3;
    if (k === 'hab') { if (L2) { put(p, cyl(2.3, 2.3, 2.0, 24), m.hull, 0, 6.2, 0); ring(p, 8, 2.3, 6.3, box(0.7, 0.42, 0.12), m.winB, null, true); put(p, cyl(2.4, 2.4, 0.15, 24, true), m.orange, 0, 7.15, 0); }
      if (L3) { put(p, hemi(1.6, 20), m.glass, 0, 7.25, 0); put(p, tor(2.9, 0.08, 6, 32), m.metal, 0, 7.2, 0, Math.PI / 2); put(p, sph(0.14, 8, 6), m.beacon, 0, 8.9, 0); halo(p, 0, 9, 0, 'r'); } else if (L2) put(p, cyl(1.2, 1.2, 0.3, 16), m.metal, 0, 7.3, 0); }
    else if (k === 'labo') { if (L2) { const d = animNode(p, 'spinSlow', -2.4, 5.2, -1.6); put(d, cyl(0.06, 0.06, 1.4, 6), m.metal, 0, 0.7, 0); put(d, sph(0.9, 14, 6, 0, TAU2, 0, Math.PI / 2.4), m.hull, 0, 1.6, 0.2, -0.9); } if (L3) { put(p, cyl(1.9, 1.9, 1.1, 20), m.hullG, 0, 5.6, 0); put(p, sph(1.9, 20, 10, 0, TAU2, 0, Math.PI / 2), m.hull, 0, 6.15, 0); put(p, box(0.5, 2.2, 0.08), m.dark, 0, 6.9, 1.7, -0.5); } }
    else if (k === 'solaire') { if (L2) for (const s2 of [-1, 1]) { put(p, box(0.9, 0.7, 0.7), m.hullG, s2 * 1.1, 0.35, 0); put(p, sph(0.07, 6, 4), m.lightG, s2 * 1.1, 0.75, 0.36); } if (L3) { put(p, cyl(0.25, 0.4, 7, 8), m.lat, 0, 3.5, 0); put(p, cyl(0.6, 0.6, 0.9, 12), m.gold, 0, 7.3, 0); put(p, sph(0.35, 10, 6), m.lightW, 0, 7.3, 0); halo(p, 0, 7.4, 0, 'w'); } }
    else if (k === 'fission') { if (L2) for (let n = 0; n < 4; n++) { const a = n * Math.PI / 2; put(p, box(0.12, 2.4, 1.8), m.radHot, Math.cos(a) * 3.3, 4.8, Math.sin(a) * 3.3, 0, -a, 0); } if (L3) { put(p, cyl(1.3, 1.3, 1.4, 18), m.hull, 0, 6.6, 0); put(p, hemi(1.3, 18), m.hull, 0, 7.3, 0); } }
    else if (k === 'o2' || k === 'silo') { const rr = k === 'o2' ? 1.0 : 1.2; if (L2) { put(p, cyl(rr, rr, 4.2, 18), m.hull, 0, 2.4 + (k === 'silo' ? 0.4 : 0), k === 'o2' ? 2.2 : -2.9); put(p, hemi(rr, 18), m.hull, 0, 4.5 + (k === 'silo' ? 0.4 : 0), k === 'o2' ? 2.2 : -2.9); } if (L3) { put(p, cyl(0.4, 0.4, 3, 10), m.blue, 3.6, 1.8, 3.4); put(p, box(2.4, 0.1, 2.4), m.lat, 0, 9.4, 0); } }
    else if (k === 'mine') { if (L2) { put(p, cyl(0.3, 1.0, 6, 4, true), m.latY, -3, 3.3, -3, 0, Math.PI / 4); put(p, box(0.9, 0.5, 0.9), m.orange, -3, 6.4, -3); } if (L3) { put(p, box(2.6, 2.4, 2.2), m.corr, 3.1, 1.5, 3.1); put(p, cyl(0.5, 0.2, 1.2, 8), m.dark, 3.1, 3.3, 3.1); } }
    else if (k === 'garage') { if (L2) for (const x of [-4.2, 4.2]) { put(p, box(0.5, 1.8, 0.5), m.hullG, x, 1.15, 4.6); put(p, sph(0.1, 6, 4), m.lightG, x, 2.1, 4.6); } if (L3) { put(p, box(6, 0.1, 3), m.solar, 0, 3.9, -1.5, 0.2); put(p, box(6, 0.1, 3), m.solar, 0, 3.9, 1.5, -0.2); } }
    else if (k === 'atelier') { if (L2) { put(p, box(3.2, 0.08, 2.2), m.solar, 0, 5.15, -1.5, 0.15); put(p, box(3.2, 0.08, 2.2), m.solar, 0, 5.15, 1.5, -0.15); } if (L3) { put(p, box(4.2, 2.2, 3.6), m.hull, -1.6, 6.2, 0); put(p, box(3.8, 0.4, 0.08), m.winC, -1.6, 6.5, 1.82); } }
    else if (k === 'serre') { if (L2) for (let n = 0; n < 3; n++) put(p, tor(2.2, 0.06, 6, 20, Math.PI), m.grow, -2.6 + n * 2.6, 0.5, 0, 0, Math.PI / 2); if (L3) { put(p, cyl(0.9, 0.9, 2.4, 14), m.blue, -4.6, 1.6, -2.4); for (const z of [-3.2, 3.2]) put(p, box(7, 1.2, 0.5), m.soil, 0, 0.6, z); } }
    else if (k === 'parc') { if (L2) for (let n = 0; n < 6; n++) { const a = n / 6 * TAU2; put(p, sph(0.1, 6, 4), m.lightW, Math.cos(a) * 3.6, 0.9, Math.sin(a) * 3.6); } if (L3) { put(p, cyl(0.9, 1.1, 0.3, 12), m.trunk, -1.2, 0.75, 1.8); put(p, cyl(1.3, 0.1, 0.7, 12, false), m.orange, -1.2, 2.3, 1.8); for (const a of [0, 2.1, 4.2]) put(p, cyl(0.04, 0.04, 1.4, 4), m.metal, -1.2 + Math.cos(a), 1.3, 1.8 + Math.sin(a)); } }
    else if (k === 'radio') { if (L2) { put(p, cyl(0.05, 0.05, 3, 6), m.metal, 2.0, 3.2, -1.5); put(p, sph(0.8, 12, 6, 0, TAU2, 0, Math.PI / 2.4), m.hull, 2.0, 4.8, -1.5, -0.8); } if (L3) for (let n = 0; n < 4; n++) put(p, cyl(0.03, 0.03, 2.2, 4), m.metal, -2.4 + n * 0.5, 1.1, 2.6); }
    else if (k === 'terraf') { if (L2) { put(p, cyl(0.5, 0.7, 8, 14), m.hull, -3.6, 4.3, -3.6); put(p, cyl(0.45, 0.45, 0.15, 14), m.beaconY, -3.6, 8.35, -3.6); halo(p, -3.6, 8.5, -3.6, 'y'); } if (L3) { put(p, cyl(0.5, 0.7, 8, 14), m.hull, 3.6, 4.3, 1.0); put(p, cyl(0.45, 0.45, 0.15, 14), m.beaconY, 3.6, 8.35, 1.0); halo(p, 3.6, 8.5, 1.0, 'y'); } }
    else if (L2) { put(p, box(2.4, 0.08, 1.6), m.solar, 0, 5, 0, 0.2); } }
  const JOB_ORDER = ['mine', 'serre', 'labo', 'atelier', 'garage', 'o2', 'silo'], JOBC = { mine: 0xff8a2a, serre: 0x5fd35f, labo: 0x4aa8ff, atelier: 0xffd24a, garage: 0xff4a4a, o2: 0x9ad8ff, silo: 0xc0a0ff }, JM = {};
  function jobMat(j) { return JM[j] || (JM[j] = new T.MeshStandardMaterial({ color: new T.Color(JOBC[j] || 0xffffff).convertSRGBToLinear(), emissive: new T.Color(JOBC[j] || 0xffffff).convertSRGBToLinear(), emissiveIntensity: 0.35, roughness: 0.5 })); }
  let ICEG = null, ICEM = null; function iceMat() { return ICEM || (ICEM = new T.MeshStandardMaterial({ color: new T.Color(0xbfe2ff).convertSRGBToLinear(), emissive: new T.Color(0x2a78c8).convertSRGBToLinear(), emissiveIntensity: 0.32, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false, side: T.DoubleSide })); }
  const TPL = {};
  function tpl(k, lv) { lv = Math.max(1, Math.min(3, lv || 1)); const key = k + '@' + lv; if (TPL[key]) return TPL[key]; const g = new T.Group(); B40[k](g); if (lv > 1 || k !== 'route') { if (!{ route: 1, pad: 1 }[k] && lv > 1) lvKit(g, k, lv); } g.traverse(o => { if (o.isMesh && o.material === 'berm') o.userData.berm = 1; if (o.isMesh && o.material === 'ore') o.userData.ore = 1; });
    g.traverse(o => { if (o.userData.berm || o.userData.ore) { o.material = M().dark; o.userData.keep = 1; } }); // recolorés par astre après clonage
    const halos = g.userData.halos || []; mergeStatic(g); g.userData.halos = halos; return TPL[key] = g; }

  /* ================= B. Colonies vivantes ================= */
  const ROOTS = new Set(), CELL = 10, SHIPC = [4, 0];
  const conn = k => ['hab', 'serre', 'o2', 'atelier', 'labo', 'garage', 'mine', 'silo', 'parc'].includes(k);
  function disposeTree(o) { o.traverse(q => { if (q.geometry && !q.userData.shared) q.geometry.dispose(); }); }
  function enhance(g, c, seed) {
    const L = c.layout || [], hAt = g.userData.hAt || (() => 0), hv = vById(seed), b = hv && BODIES[hv.body], m = mats(), hi = QL() > 0;
    const ud = { anims: [], walkers: [], rovers: [], sparks: [], cranes: [], lander: null, hv: seed, hAt, night: 0, nightT: 0, tN: 0, ext: 20 };
    const halos = { pos: [], col: [] }, reds = [], pools = [], blobs = [], nodes = [];
    const addHalo = (v, c0) => { if (c0 === 'r' || c0 === 'y') { reds.push(v.x, v.y, v.z); return; } const C = { w: [1, 0.82, 0.55], b: [0.4, 0.7, 1], g: [0.4, 1, 0.6] }[c0] || [1, 0.8, 0.5]; halos.pos.push(v.x, v.y, v.z); halos.col.push(...C); if (c0 === 'w') pools.push(v.x, v.z); };
    for (let i = 0; i < L.length; i++) { const it = L[i], p = g.children[i]; if (!p || !p.isGroup || !B40[it.k]) continue; p.updateMatrix();
      const nd = new T.Vector3(it.i * CELL, hAt(it.i * CELL), it.j * CELL); ud.ext = Math.max(ud.ext, Math.hypot(nd.x - 20, nd.z) + 8);
      if (it.b1 && it.up) { for (const o of [...p.children]) { if (o === p.children[0] && it.k !== 'route' && it.k !== 'pad') { o.material = m.conc; continue; } p.remove(o); disposeTree(o); }
        const mdl = recolor(tpl(it.k, it.lv).clone(), b); p.add(mdl); const cr = craneModel(5.8, 0); p.add(cr); ud.cranes.push(cr.userData.top); if (hi) { const sp = sparksAt(0, 5.5, 0); p.add(sp); ud.sparks.push(sp); } blobs.push(nd.x, nd.y, nd.z, 6.8); if (conn(it.k)) nodes.push({ v: nd, k: it.k }); continue; }
      if (it.b1) { const bg = p.children.find(o => o.isGroup); if (bg) { for (const o of [...bg.children]) { bg.remove(o); disposeTree(o); } bg.add(recolor(tpl(it.k).clone(), b)); }
        const kill = p.children.filter(o => o.isMesh && o.material && o.material.color && (o.material.color.getHex() === 0xf2c230 || (o.material.emissive && o.material.emissive.getHex() === 0xff3010)));
        for (const o of kill) { p.remove(o); disposeTree(o); } const cr = craneModel(it.k === 'cata' ? 2.6 + 1.2 : 4.6 + 1.2, it.k === 'cata' ? 15 : 0); p.add(cr); ud.cranes.push(cr.userData.top);
        const prog = it.q == null ? 0 : (it.q + 1) / 4.5; if (hi) { const sp = sparksAt(0, Math.max(0.6, 5 * prog), 0); p.add(sp); ud.sparks.push(sp); }
        blobs.push(nd.x, nd.y, nd.z, 6.5); continue; }
      const keepFound = it.k !== 'route' && it.k !== 'cata' && it.k !== 'pad';
      for (const o of [...p.children]) { if (keepFound && o === p.children[0]) { o.material = m.conc; continue; } p.remove(o); disposeTree(o); }
      const mdl = recolor(tpl(it.k, it.lv).clone(), b); p.add(mdl); mdl.traverse(o => { if (o.userData.anim) ud.anims.push(o); });
      for (const h of tpl(it.k, it.lv).userData.halos || []) { const v = new T.Vector3(h[0], h[1], h[2]).applyMatrix4(p.matrix); addHalo(v, h[3]); }
      if (it.k !== 'route') blobs.push(nd.x, nd.y, nd.z, it.k === 'pad' ? 0 : 6.8);
      if (conn(it.k)) nodes.push({ v: nd, k: it.k }); if (it.k === 'pad') ud.pad = nd; if (it.k === 'garage') ud.garage = nd; }
    // lampadaires d'origine : halo + flaque de lumière
    for (const o of g.children) if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius === 0.45) { addHalo(o.position, 'w'); }
    const shipN = new T.Vector3(SHIPC[0] * CELL, hAt(SHIPC[0] * CELL), 0); nodes.push({ v: shipN, k: 'ship' });
    // sol aménagé : dalles sombres sous les bâtiments + traces de roues entre les bâtiments reliés
    const bg = mergeGeos(blobsGeo(blobs)); if (bg) { const o = new T.Mesh(bg, m.blob); o.renderOrder = 1; g.add(o); }
    const edges = mst(nodes); ud.edges = edges; ud.nodes = nodes;
    if (c.ice42 && { glacia: 1, nevee: 1 }[b.id]) { const im = iceMat(); for (const it of L) { if ({ route: 1, pad: 1, cata: 1, ascenseur: 1 }[it.k] || (it.b1 && !it.up)) continue; const x = it.i * CELL, z = it.j * CELL, y = hAt(x); const sh = new T.Mesh(ICEG || (ICEG = new T.SphereGeometry(6.6, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2)), im); sh.position.set(x, y - 0.4, z); sh.scale.set(1, 0.78 + 0.1 * ((it.lv || 1) - 1), 1); sh.renderOrder = 4; g.add(sh); addHalo(new T.Vector3(x + 4.8, y + 0.6, z + 4.8), 'b'); }
      for (const [a0, b0] of edges) { const A = nodes[a0].v, B = nodes[b0].v, d0 = A.distanceTo(B) - 10; if (d0 < 1) continue; const mid = A.clone().add(B).multiplyScalar(0.5), tb = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, d0, 12, 1, false, 0, Math.PI), im); tb.position.set(mid.x, mid.y - 0.3, mid.z); tb.rotation.order = 'YZX'; tb.rotation.z = Math.PI / 2; tb.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x); tb.renderOrder = 4; g.add(tb); addHalo(new T.Vector3(mid.x, mid.y + 1.6, mid.z), 'b'); } }
    if (edges.length) { const tg = tracksGeo(edges, nodes, hAt); if (tg) { const o = new T.Mesh(tg, m.track); o.renderOrder = 1; g.add(o); } }
    if (hi && pools.length) { const pg = poolsGeo(pools, hAt); const o = new T.Mesh(pg, m.pool); o.renderOrder = 3; g.add(o); }
    if (halos.pos.length) { const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(halos.pos, 3)); hg.setAttribute('color', new T.Float32BufferAttribute(halos.col, 3)); const o = new T.Points(hg, m.halo); o.renderOrder = 5; g.add(o); }
    if (reds.length) { const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(reds, 3)); const o = new T.Points(rg, m.haloR); o.renderOrder = 5; g.add(o); }
    // habitants, rovers, cargo
    const pop = (c.pop || 0) + ((hv && hv.crew && hv.crew.length) || 0);
    ud.dk = {}; if (edges.length) { const nb = nodes.map(() => []); edges.forEach(([a0, b0]) => { nb[a0].push(b0); nb[b0].push(a0); }); for (const kk of new Set(nodes.map(n0 => n0.k))) { const D = nodes.map(() => 1e9), Q = []; nodes.forEach((n0, i0) => { if (n0.k === kk) { D[i0] = 0; Q.push(i0); } }); while (Q.length) { const q0 = Q.shift(); for (const r0 of nb[q0]) if (D[r0] > D[q0] + 1) { D[r0] = D[q0] + 1; Q.push(r0); } } ud.dk[kk] = D; } }
    const jobsHere = JOB_ORDER.filter(j => ud.dk[j]); ud.jobsHere = jobsHere;
    if (hi && edges.length) { const nW = Math.min(8, Math.ceil(pop / 3)); for (let k = 0; k < nW; k++) { const w = walkerModel(); const e = edges[k % edges.length]; const job = jobsHere.length ? jobsHere[k % jobsHere.length] : null; w.userData.st = { e: k % edges.length, dir: k % 2 ? 1 : -1, s: hsh(k + seed) * 0.8, pause: 0, rnd: k * 7 + seed, lat: (k % 3 - 1) * 0.8 + 2.2, job, brk: 0 }; void e;
        if (job) { const jm = jobMat(job); put(w, box(0.2, 0.13, 0.04), jm, -0.13, 1.42, 0.18); put(w, box(0.08, 0.2, 0.2), jm, -0.3, 1.5, 0); } g.add(w); ud.walkers.push(w); } }
    for (const key of c.terr || []) { const [ti, tj] = key.split(',').map(Number), x = ti * CELL, z = tj * CELL, y = Math.max(hAt(x - 5), hAt(x), hAt(x + 5)); const tp = new T.Mesh(cyl(7.1, 8.4, 0.9 + Math.abs(hAt(x + 5) - hAt(x - 5)), 4), terrMat(b)); tp.rotation.y = Math.PI / 4; tp.position.set(x, y - 0.3, z); tp.receiveShadow = true; g.add(tp); const top = y - 0.3 + tp.geometry.parameters.height / 2; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(g, cyl(0.07, 0.07, 0.9, 5), m.yellow, x + sx * 4.6, top + 0.45, z + sz * 4.6); }
    for (const Lk of c.links || []) { const A = new T.Vector3(Lk[0] * CELL, hAt(Lk[0] * CELL), Lk[1] * CELL), B = new T.Vector3(Lk[2] * CELL, hAt(Lk[2] * CELL), Lk[3] * CELL), d = A.distanceTo(B), len = Math.max(0.5, d - 8); if (d < 1) continue;
      const mid = A.clone().add(B).multiplyScalar(0.5), tb = put(g, cyl(1.05, 1.05, len, 14), m.hull, mid.x, mid.y + 1.4, mid.z); tb.rotation.order = 'YZX'; tb.rotation.z = Math.PI / 2; tb.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x);
      const dir = B.clone().sub(A).normalize(); for (let s2 = -2; s2 <= 2; s2++) { const rg = put(g, tor(1.12, 0.12, 6, 16), m.metal, 0, 0, 0); rg.position.copy(mid).addScaledVector(dir, s2 * len * 0.22); rg.position.y += 1.4; rg.lookAt(rg.position.clone().add(dir)); }
      halo(g, mid.x, mid.y + 2.6, mid.z, 'w'); const hv2 = new T.Vector3(mid.x, mid.y + 2.6, mid.z); addHalo(hv2, 'w'); }
    ud.mine = (L.find(it => it.k === 'mine' && (!it.b1 || it.up)) || null); ud.silo = (L.find(it => it.k === 'silo' && (!it.b1 || it.up)) || null);
    if (ud.mine) ud.mineN = new T.Vector3(ud.mine.i * CELL, hAt(ud.mine.i * CELL), ud.mine.j * CELL); ud.dropN = ud.silo ? new T.Vector3(ud.silo.i * CELL, hAt(ud.silo.i * CELL), ud.silo.j * CELL) : shipN.clone();
    const RV = c.rov || null, nR = RV ? RV.length : (hi ? (ud.garage ? 1 : 0) : 0);
    for (let k = 0; k < nR; k++) { const r = roverModel(); r.userData.ph = k / Math.max(1, nR); r.userData.k = k; r.userData.wheels = []; r.traverse(o => { if (o.userData.wheel) r.userData.wheels.push(o); });
      const load = put(r, box(1.1, 0.5, 1.0), bermMat(b), -0.55, 1.15, 0); load.userData.load = 1; r.userData.load = load; const bcn = put(r, sph(0.13, 8, 6), m.beaconY, 0.2, 1.75, 0); r.userData.bcn = bcn; g.add(r); ud.rovers.push(r); }
    ud.col = c; if (hi && ud.pad) { const l = landerModel(); l.visible = false; g.add(l); ud.lander = l; }
    if (pop >= 8) { const f = new T.Group(); f.position.set(shipN.x - 8, shipN.y, 6); put(f, cyl(0.05, 0.05, 6, 6), m.metal, 0, 3, 0); put(f, new T.PlaneGeometry(1.8, 1.2), m.flag, 0.9, 5.3, 0); g.add(f); }
    if (g.userData.lamp && g.userData.lamp.isLight) { ud.lamp = g.userData.lamp; g.userData.lamp = { intensity: 0 }; ud.lamp.position.set(20, 22, 0); ud.lamp.distance = 110; ud.lamp.decay = 2; }
    g.userData.u40 = ud; ROOTS.add(g); }
  function recolor(o, b) { const bm = bermMat(b); o.traverse(q => { if (q.userData.berm || q.userData.ore) q.material = bm; }); return o; }
  function craneModel(x, z) { const m = M(), g = new T.Group(); g.position.set(x, 0, z); put(g, box(1.4, 0.4, 1.4), m.conc, 0, 0.2, 0); put(g, cyl(0.45, 0.45, 12, 4, true), m.latY, 0, 6.2, 0, 0, Math.PI / 4);
    const top = new T.Group(); top.position.y = 12.2; g.add(top); put(top, box(0.9, 0.9, 0.9), m.yellow, 0, 0.2, 0); put(top, box(10, 0.35, 0.35), m.yellow, -4.2, 0.6, 0); put(top, box(3, 0.35, 0.35), m.yellow, 1.8, 0.6, 0); put(top, box(1.2, 1.0, 1.0), m.conc, 3.0, 0.2, 0);
    put(top, sph(0.2, 8, 6), m.beacon, 0, 1.0, 0); const hk = new T.Group(); hk.position.set(-6.5, 0.4, 0); top.add(hk); put(hk, cyl(0.025, 0.025, 6, 4), m.dark, 0, -3, 0); put(hk, box(1.1, 0.6, 1.1), m.orange, 0, -6.2, 0);
    top.userData.hook = hk; top.userData.ph = hsh(x * 13 + z) * 6; g.userData.top = top; return g; }
  function sparksAt(x, y, z) { const n = 24, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); const o = new T.Points(g, M().spark); o.position.set(x, y, z); o.userData.n = n; o.frustumCulled = false; return o; }
  function blobsGeo(a) { const out = []; for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const c = new T.CircleGeometry(a[i + 3], 20); c.rotateX(-Math.PI / 2); c.translate(a[i], a[i + 1] + 0.05, a[i + 2]); out.push(c); } return out; }
  function poolsGeo(a, hAt) { const out = []; for (let i = 0; i < a.length; i += 2) { const c = new T.PlaneGeometry(9, 9); c.rotateX(-Math.PI / 2); c.translate(a[i], hAt(a[i]) + 0.12, a[i + 1]); out.push(c); } return mergeGeos(out); }
  function mergeGeos(list) { if (!list.length) return null; const P = [], N = [], U = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g; }
  function mst(nodes) { const E = []; if (nodes.length < 2) return E; const inT = [0], left = nodes.map((_, i) => i).slice(1);
    while (left.length) { let best = null; for (const a of inT) for (const q of left) { const d = nodes[a].v.distanceTo(nodes[q].v); if (!best || d < best.d) best = { a, q, d }; } inT.push(best.q); left.splice(left.indexOf(best.q), 1); if (best.d <= 46 && best.d > 10.5) E.push([best.a, best.q]); } return E; }
  function tracksGeo(E, nodes, hAt) { const out = []; for (const [a, q] of E) { const A = nodes[a].v, B = nodes[q].v, d = A.distanceTo(B), L = d - 9; if (L < 1) continue; const mid = A.clone().add(B).multiplyScalar(0.5), ang = Math.atan2(B.z - A.z, B.x - A.x);
      for (const off of [-2.4, 2.4]) { const pl = new T.PlaneGeometry(L, 1.8); pl.rotateX(-Math.PI / 2); pl.rotateY(-ang); const ox = -Math.sin(ang) * off, oz = Math.cos(ang) * off; pl.translate(mid.x + ox, hAt(mid.x + ox) + 0.08, mid.z + oz); out.push(pl); } }
    const g = mergeGeos(out); if (g) { const uv = g.attributes.uv.array; for (let i = 0; i < uv.length; i += 2) { const t = uv[i]; uv[i] = uv[i + 1]; uv[i + 1] = t * 6; } } return g; }

  const _orig = window.colMeshLayout;
  if (_orig) window.colMeshLayout = function (c, seed) { const g = _orig(c, seed); try { enhance(g, c, seed); } catch (e) { console.error(e); } return g; };

  /* ---------- animation des colonies (boucle propre, comme les robots Atlas) ---------- */
  const _q = new T.Quaternion(), _q2 = new T.Quaternion(), _v = new T.Vector3(), _v2 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  let lastTs = 0, nightG = 0;
  function walkTick(w, ud, dt, t) { const st = w.userData.st, E = ud.edges; if (!E.length) return; let e = E[st.e % E.length]; const A = ud.nodes[e[0]].v, B = ud.nodes[e[1]].v, d = A.distanceTo(B), span = Math.max(0.5, d - 11);
    const night = ud.night || 0; if (st.sleep) { if (night < 0.35) { st.sleep = false; st.pause = hsh(st.rnd++) * 6; } else return; }
    const goal = night > 0.6 ? (ud.dk.hab ? 'hab' : null) : st.brk % 3 === 2 && ud.dk.parc ? 'parc' : st.job;
    if (st.pause > 0) { st.pause -= dt; st.work = st.pause > 0 && st.work; } else { st.work = false; st.s += dt * 1.25 / span; if (st.s >= 1) { st.s = 1; st.pause = 1.5 + hsh(st.rnd++) * 3;
        const end = st.dir > 0 ? e[1] : e[0], nk = ud.nodes[end].k;
        if (goal && nk === goal) { if (goal === 'hab' && night > 0.6) { st.sleep = true; w.visible = false; return; } st.pause = goal === 'parc' ? 6 + hsh(st.rnd++) * 5 : 9 + hsh(st.rnd++) * 8; st.work = goal !== 'parc'; st.brk++; }
        const nb = []; E.forEach((f, i) => { if (f[0] === end || f[1] === end) nb.push(i); }); let ni = nb[Math.floor(hsh(st.rnd++) * nb.length)] ?? st.e;
        const D = goal && ud.dk[goal]; if (D && nk !== goal) { let bd = 1e9; for (const i of nb) { const f = E[i], o = f[0] === end ? f[1] : f[0], dd0 = D[o] + hsh(st.rnd + i) * 0.5; if (dd0 < bd) { bd = dd0; ni = i; } } st.rnd++; }
        const f = E[ni]; st.e = ni; st.dir = f[0] === end ? 1 : -1; st.s = 0; } }
    e = E[st.e % E.length]; const P0 = ud.nodes[st.dir > 0 ? e[0] : e[1]].v, P1 = ud.nodes[st.dir > 0 ? e[1] : e[0]].v, dd = P0.distanceTo(P1) || 1, dx = (P1.x - P0.x) / dd, dz = (P1.z - P0.z) / dd;
    const s = 5.5 + st.s * Math.max(0.5, dd - 11), x = P0.x + dx * s - dz * st.lat, z = P0.z + dz * s + dx * st.lat; w.position.set(x, ud.hAt(x) + 0.05, z); w.rotation.y = Math.atan2(dx, dz);
    const walking = st.pause <= 0, ph = t * 7 + st.rnd, sw = walking ? Math.sin(ph) * 0.55 : 0; w.userData.legs[0].rotation.x = sw; w.userData.legs[1].rotation.x = -sw; w.userData.arms[0].rotation.x = st.work ? -1.1 + Math.sin(t * 5 + st.rnd) * 0.35 : -sw * 0.7; w.userData.arms[1].rotation.x = st.work ? -1.0 + Math.cos(t * 5 + st.rnd) * 0.35 : sw * 0.7; w.position.y += walking ? Math.abs(Math.cos(ph)) * 0.06 : 0; }
  function roverTick(r, ud, dt, t) { const RV = ud.col && ud.col.rov, st = RV && RV[r.userData.k], broken = st && st.w >= 1; r.userData.bcn.visible = !!broken || (ud.mineN && !!RV);
    if (broken) { const G0 = ud.garage || ud.dropN, x = G0.x + 6 + r.userData.k * 3.2, z = G0.z + 7; r.position.set(x, ud.hAt(x) + 0.02, z); r.rotation.set(0, 0.4, 0.12); r.userData.load.visible = false; return; }
    r.rotation.x = 0; r.rotation.z = 0;
    if (ud.mineN && RV) { const A = ud.mineN, B = ud.dropN, d = Math.max(8, A.distanceTo(B) - 10), per = (d * 2) / 3.6 + 12, ph = ((t + r.userData.ph * per) % per) / per; let s2, fwd; // aller chargé, retour à vide
      if (ph < 0.08) { s2 = 0; fwd = 1; } else if (ph < 0.5) { s2 = (ph - 0.08) / 0.42; fwd = 1; } else if (ph < 0.58) { s2 = 1; fwd = -1; } else { s2 = 1 - (ph - 0.58) / 0.42; fwd = -1; }
      const dx = (B.x - A.x), dz = (B.z - A.z), L0 = Math.hypot(dx, dz) || 1, ux = dx / L0, uz = dz / L0, off = 5 + r.userData.k * 0.2, lat = (fwd > 0 ? 3.2 : -3.2);
      const x = A.x + ux * (off + s2 * d) - uz * lat, z = A.z + uz * (off + s2 * d) + ux * lat; r.position.set(x, ud.hAt(x) + 0.02, z); r.rotation.y = Math.atan2(-uz * fwd, ux * fwd); r.userData.load.visible = fwd > 0 && ph >= 0.04;
      if (ph > 0.08 && ph < 0.5 || ph > 0.58) for (const wh of r.userData.wheels) wh.rotation.z -= dt * 3.6 / 0.38; return; }
    r.userData.load.visible = false; const R = ud.ext + 6, sp = 3.2 / R, a = t * sp + r.userData.ph * TAU2, cx = 20, x = cx + Math.cos(a) * R, z = Math.sin(a) * R; r.position.set(x, ud.hAt(x) + 0.02, z); r.rotation.y = -a; for (const wh of r.userData.wheels) wh.rotation.z -= dt * 3.2 / 0.38; }
  function landerTick(l, ud, t) { const P = ud.pad, ev = (window.LANDEV || {})[ud.hv], ph = ev ? (performance.now() - ev) / 1000 : 99; let y = -1, thr = 0;
    if (ph < 12) { const k = ph / 12; y = 140 * (1 - k) ** 2.2; thr = 1 - k * 0.3; } else if (ph < 34) { y = 0; thr = 0; } else if (ph < 46) { const k = (ph - 34) / 12; y = 140 * k * k; thr = 1; }
    l.visible = y >= 0; if (!l.visible) return; l.position.set(P.x, P.y + 0.3 + y, P.z); const f = l.userData.flame; f.visible = thr > 0.05; f.scale.set(1, 0.5 + thr * (0.8 + Math.sin(t * 40) * 0.1), 1); }
  (function loop(ts) { requestAnimationFrame(loop); const dt = Math.min(0.1, lastTs ? (ts - lastTs) / 1000 : 0.016); lastTs = ts; if (!ROOTS.size) return; const t = ts / 1000, m = MT; if (!m) return;
    let near = null, nd = 1e12; const F = GFX.F;
    for (const g of ROOTS) { if (!g.parent) { ROOTS.delete(g); continue; } if (!g.visible) continue; const ud = g.userData.u40; const d = g.position.lengthSq(); if (d < nd) { nd = d; near = g; }
      if (F && F.sun) { _v.copy(F.sun.position).sub(F.sun.target.position).normalize(); _v2.set(0, 1, 0).applyQuaternion(g.quaternion); ud.nightT = cl01((0.06 - _v2.dot(_v)) / 0.16); }
      ud.night += (ud.nightT - ud.night) * Math.min(1, dt * 0.35); if (ud.lamp) ud.lamp.intensity = 0.1 + 0.55 * ud.night;
      if (QL() > 0) { for (const w of ud.walkers) { w.visible = !GFX.lite41 && !w.userData.st.sleep; if (!GFX.lite41) walkTick(w, ud, dt, t); } for (const r of ud.rovers) roverTick(r, ud, dt, t); if (ud.lander) landerTick(ud.lander, ud, t); }
      for (const top of ud.cranes) { top.rotation.y = Math.sin(t * 0.22 + top.userData.ph) * 1.1; const hk = top.userData.hook; if (hk) hk.position.y = 0.4 + Math.sin(t * 0.5 + top.userData.ph) * 1.6; }
      for (const sp of ud.sparks) { const a = sp.geometry.attributes.position.array, on = Math.sin(t * 2.3 + sp.id) > -0.2; for (let i = 0; i < sp.userData.n; i++) { const u = hsh(i + Math.floor(t * 20) * 31 + sp.id); a[i * 3] = on ? (hsh(u * 91) - 0.5) * 1.6 : 1e5; a[i * 3 + 1] = (hsh(u * 57) - 0.3) * 1.2; a[i * 3 + 2] = (hsh(u * 13) - 0.5) * 1.6; } sp.geometry.attributes.position.needsUpdate = true; }
      if (F && F.sun) { _v.copy(F.sun.position).sub(F.sun.target.position).normalize(); }
      for (const o of ud.anims) { const k = o.userData.anim;
        if (k === 'spin') o.rotation.y += dt * 4; else if (k === 'spinSlow') o.rotation.y += dt * 0.15; else if (k === 'drill') { o.rotation.y += dt * 2.5; o.position.y = -Math.abs(Math.sin(t * 0.3)) * 1.2; }
        else if (k === 'track' && F && F.sun) { o.parent.getWorldQuaternion(_q); _v2.copy(_v).applyQuaternion(_q.invert()); if (_v2.y < 0.15 || ud.night > 0.5) _v2.set(0, 1, 0.0001); else { _v2.y = Math.max(_v2.y, 0.35); _v2.normalize(); } _q2.setFromUnitVectors(UP, _v2); o.quaternion.slerp(_q2, Math.min(1, dt * 0.6)); } } }
    if (near) nightG = near.userData.u40.night; const k = nightG;
    m.winA.emissiveIntensity = 0.25 + 3.2 * cl01(k * 1.6); m.winB.emissiveIntensity = 0.25 + 3.2 * cl01(k * 1.6 - 0.3); m.winC.emissiveIntensity = 0.25 + 2.8 * cl01(k * 1.6 - 0.6);
    m.lightW.emissiveIntensity = 0.4 + 2.4 * k; for (const q of [m.hull, m.hullG, m.corr, m.corrD, m.metal, m.rad]) { q.envMapIntensity = 1 - 0.7 * k; q.color.setScalar(q === m.hullG ? 0.67 - 0.25 * k : q === m.hull ? 1 - 0.35 * k : q.color.r); } m.grow.emissiveIntensity = 0.6 + 1.4 * k; m.halo.opacity = 0.12 + 0.75 * k; m.pool.opacity = 0.55 * k; m.radHot.emissiveIntensity = 0.08 + 0.35 * k;
    const bl = (Math.sin(t * 3.2) > 0.55 ? 1 : 0); m.beacon.emissiveIntensity = 0.3 + 2.6 * bl; m.haloR.opacity = (0.15 + 0.8 * bl) * (0.5 + 0.5 * k); m.beaconY.emissiveIntensity = 0.4 + 2.2 * Math.max(0, Math.sin(t * 5));
    for (let i = 0; i < 8; i++) { const d = ((t * 5 - i) % 8 + 8) % 8; m.padL[i].emissiveIntensity = 0.4 + 2.6 * Math.exp(-d * d * 1.5); }
    if (m.belt.map) m.belt.map.offset.y = (m.belt.map.offset.y - dt * 0.6) % 1; })();

  /* ================= C. Surfaces planétaires ================= */
  const SC = { at: null, uT: { value: 0 }, grass: null, flow: null, ice: null, motes: null, mist: null, dust: null, emb: null };
  const GREEN = { terra: 1, eden: 1, thalassa: 0.6 }, ICE = { glacia: 1, nevee: 0.8 }, DUSTY = { rubra: [0.85, 0.55, 0.38], mirage: [0.85, 0.7, 0.5], grenat: [0.8, 0.45, 0.35], sombre: [0.5, 0.45, 0.42], vespera: [0.8, 0.6, 0.9] };
  const MISTY = { vespera: [0.9, 0.75, 1, 0.55], glacia: [0.94, 0.97, 1, 0.42], nevee: [0.94, 0.97, 1, 0.36], eden: [0.92, 1, 0.95, 0.24], thalassa: [0.9, 0.95, 1, 0.2] };
  function colonyCenters(bid) { const out = []; for (const id in (G.col || {})) { const v = vById(+id); if (!v || v.dead || v.body !== bid) continue; const R = BODIES[bid].R; out.push(Math.atan2(v.y, v.x) + 40 / R); } return out; }
  function grassMesh() { const geos = []; for (let k = 0; k < 3; k++) { const p = new T.PlaneGeometry(1, 1); p.translate(0, 0.5, 0); p.rotateY(k * Math.PI / 3); geos.push(p); } const g = mergeGeos(geos); { const na = g.attributes.normal.array; for (let i = 0; i < na.length; i += 3) { na[i] = 0; na[i + 1] = 1; na[i + 2] = 0; } }
    const m = new T.MeshStandardMaterial({ map: grassTex(), alphaTest: 0.35, side: T.DoubleSide, roughness: 0.95, metalness: 0, color: 0x7a7a7a });
    m.onBeforeCompile = sh => { sh.uniforms.uT = SC.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec4 ip = instanceMatrix[3]; float sw = sin(uT*1.6 + ip.x*0.31 + ip.z*0.27)*0.16 + sin(uT*3.3 + ip.x*0.9 - ip.y*0.4)*0.05; transformed.x += sw*uv.y*uv.y; transformed.z += sw*0.6*uv.y*uv.y;
      #endif`); };
    const o = new T.InstancedMesh(g, m, 2600); o.setColorAt(0, new T.Color()); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; o.instanceMatrix.setUsage(T.DynamicDrawUsage); return o; }
  const RING = {}; function ringOrder(W) { if (RING[W]) return RING[W]; const L = []; for (let a = -W; a <= W; a++) for (let j = -W; j <= W; j++) L.push([a, j]); L.sort((p, q) => (p[0] * p[0] + p[1] * p[1]) - (q[0] * q[0] + q[1] * q[1])); return RING[W] = L; }
  function rebuildScatter(F, b, thC) {
    const lp = F.lastPatch; if (!lp || QL() < 1) { for (const k of ['grass', 'flow', 'ice']) if (SC[k]) SC[k].count = 0; return; }
    const cols = colonyCenters(b.id), nearCol = (th, lat) => cols.some(tc => Math.hypot((th - tc) * b.R, lat * b.R) < 78), m4 = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), up = new T.Vector3(), col = new T.Color();
    const place = (th, lat, h, lift) => { const rr = b.R + h + lift, c0 = Math.cos(lat); p.set(rr * c0 * Math.cos(th) - lp.ox, rr * c0 * Math.sin(th) - lp.oy, rr * Math.sin(lat)); up.set(c0 * Math.cos(th), c0 * Math.sin(th), Math.sin(lat)); q.setFromUnitVectors(UP, up); };
    // herbes et fleurs
    const tfp = (G.tf && G.tf[b.id]) || 0, gd = GREEN[b.id] || ({ rubra: 1, glacia: 1, nevee: 1 }[b.id] ? cl01((tfp - 0.7) / 0.3) * 0.8 : 0); if (!SC.grass) { SC.grass = grassMesh(); const fm = new T.InstancedMesh(new T.IcosahedronGeometry(0.11, 0), new T.MeshStandardMaterial({ roughness: 0.6, emissive: 0x222222, emissiveIntensity: 0.2 }), 600); fm.setColorAt(0, col); fm.count = 0; fm.frustumCulled = false; fm.instanceMatrix.setUsage(T.DynamicDrawUsage); SC.flow = fm; }
    if (SC.grass.parent !== F.patch) { F.patch.add(SC.grass); F.patch.add(SC.flow); }
    let n = 0, nf = 0; const GR = SC.grass, FL = SC.flow;
    if (gd && (b.id !== 'terra' || Math.abs(angDiff(thC, PAD_TH)) * b.R > 1500)) { const cell = 3.6, W = 30, ci = Math.round(thC * b.R / cell), sd = b.id === 'eden' ? 7 : 3;
      for (const [a, j] of ringOrder(W)) { if (n >= 2600) break; const id = (ci + a) * 613 + j * 97, h0 = thash(id, sd); const th = ((ci + a) + thash(id + 1, sd)) * cell / b.R, lat = (j + thash(id + 2, sd) - 0.5) * cell / b.R;
        const dens = (GFX.fbm ? GFX.fbm(th * b.R / 60, lat * b.R / 60, 2, 3, 2) : 0.6); if (h0 > gd * (0.35 + dens * 0.9)) continue; if (Math.abs(lat) * b.R < 2.5 && Math.abs(angDiff(th, thC)) * b.R < 6) continue; if (nearCol(th, lat)) continue;
        const h = terrain3(b, th, lat); if (b.sea && h < 2) continue; if (b.id === 'terra' && (h > 1150 || h < 14 || Math.abs(angDiff(th, PAD_TH)) * b.R < 1500)) continue;
        place(th, lat, h, -0.05); q2.setFromAxisAngle(UP, thash(id + 3, sd) * 6.3); q.multiply(q2); const hh = 0.45 + 0.75 * thash(id + 4, sd), ww = 0.8 + 0.7 * thash(id + 5, sd); s.set(ww, hh, ww); m4.compose(p, q, s); GR.setMatrixAt(n, m4);
        const g0 = 0.55 + 0.35 * thash(id + 6, sd); if (b.id === 'eden') col.setRGB(0.62 * g0, 1.15 * g0, 0.78 * g0); else col.setRGB(0.8 * g0, 1.05 * g0, 0.5 * g0); GR.setColorAt(n, col); n++;
        if (nf < 600 && thash(id + 7, sd) < (b.id === 'eden' ? 0.3 : 0.1)) { place(th, lat, h, hh * 0.75); s.setScalar(0.8 + thash(id + 8, sd)); m4.compose(p, q, s); FL.setMatrixAt(nf, m4); const fc = [[1, 0.9, 0.2], [1, 1, 1], [1, 0.45, 0.7], [0.7, 0.5, 1], [1, 0.55, 0.2]][Math.floor(thash(id + 9, sd) * 5)]; col.setRGB(fc[0], fc[1], fc[2]); FL.setColorAt(nf, col); nf++; } } }
    if (GFX.lite41) { n = Math.min(n, 0); nf = 0; } GR.count = n; FL.count = nf; GR.instanceMatrix.needsUpdate = true; FL.instanceMatrix.needsUpdate = true; if (GR.instanceColor) GR.instanceColor.needsUpdate = true; if (FL.instanceColor) FL.instanceColor.needsUpdate = true;
    // pics de glace (pénitents)
    const id0 = ICE[b.id] || 0; if (!SC.ice) { const cg = new T.ConeGeometry(0.5, 1, 6); cg.translate(0, 0.5, 0); SC.ice = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.05, envMapIntensity: 1.6, flatShading: true }), 420); SC.ice.setColorAt(0, col); SC.ice.count = 0; SC.ice.castShadow = true; SC.ice.receiveShadow = true; SC.ice.frustumCulled = false; SC.ice.instanceMatrix.setUsage(T.DynamicDrawUsage); }
    if (SC.ice.parent !== F.patch) F.patch.add(SC.ice); let ni = 0;
    if (id0) { const cell = 14, W = 14, ci = Math.round(thC * b.R / cell), sd = 17; for (const [a, j] of ringOrder(W)) { if (ni >= 420) break; const id = (ci + a) * 431 + j * 53; if (thash(id, sd) > 0.32 * id0) continue;
        const thB = ((ci + a) + thash(id + 1, sd)) * cell / b.R, latB = (j + thash(id + 2, sd) - 0.5) * cell / b.R; if (Math.abs(latB) * b.R < 10 && Math.abs(angDiff(thB, thC)) * b.R < 12) continue; if (nearCol(thB, latB)) continue;
        const nk = 2 + Math.floor(thash(id + 3, sd) * 5); for (let u = 0; u < nk && ni < 420; u++) { const th = thB + (thash(id + 4 + u, sd) - 0.5) * 6 / b.R, lat = latB + (thash(id + 5 + u, sd) - 0.5) * 6 / b.R, h = terrain3(b, th, lat);
          place(th, lat, h, -0.2); q2.setFromEuler(new T.Euler((thash(id + 6 + u, sd) - 0.5) * 0.35 + 0.15, thash(id + 7 + u, sd) * 6, (thash(id + 8 + u, sd) - 0.5) * 0.35)); q.multiply(q2); const hh = 0.8 + 3.4 * thash(id + 9 + u, sd) ** 2; s.set(0.4 + hh * 0.22, hh, 0.4 + hh * 0.22); m4.compose(p, q, s); SC.ice.setMatrixAt(ni, m4);
          const tnt = 0.85 + 0.15 * thash(id + 10 + u, sd); col.setRGB(0.78 * tnt, 0.9 * tnt, 1.0 * tnt); SC.ice.setColorAt(ni, col); ni++; } } }
    SC.ice.count = ni; SC.ice.instanceMatrix.needsUpdate = true; if (SC.ice.instanceColor) SC.ice.instanceColor.needsUpdate = true; }
  /* reflets scintillants de la glace et de la neige : petits éclats qui suivent le regard */
  let icePatched = null;
  function patchGround(F, b) { const pm = F.patch && F.patch.material; if (!pm || QL() < 1) return; if (icePatched !== pm) { icePatched = pm; const prev = pm.onBeforeCompile;
      pm.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); sh.uniforms.uIce = SC.uIce; sh.fragmentShader = 'uniform float uIce;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_MAP
        if(uIce>0.0){ float dI=length(vViewPosition); vec2 cI=floor(vUv*42.0); float hI=fract(sin(dot(cI,vec2(12.9898,78.233))+dot(normalize(vViewPosition),vec3(3.1,1.7,2.3))*6.0)*43758.5453);
          totalEmissiveRadiance+=vec3(0.9,0.95,1.0)*step(0.985,hI)*uIce*1.4*(1.0-smoothstep(8.0,60.0,dI)); }
        #endif`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.32,uIce*0.8);'); };
      pm.needsUpdate = true; }
    SC.uIce.value = ICE[b.id] ? 1 : (b.id === 'terra' || b.id === 'eolys') ? 0 : 0; }
  SC.uIce = { value: 0 };

  /* poussière en suspension, brume au sol, nuage de poussière à l'atterrissage, braises de rentrée */
  function motesInit(F) { const n = 420, g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = (hsh(i) - 0.5) * 70; a[i * 3 + 1] = (hsh(i + 900) - 0.5) * 70; a[i * 3 + 2] = (hsh(i + 1800) - 0.5) * 70; }
    g.setAttribute('position', new T.BufferAttribute(a, 3)); const o = new T.Points(g, new T.PointsMaterial({ map: glowTex(), size: 0.28, sizeAttenuation: true, transparent: true, opacity: 0.6, depthWrite: false, color: 0xffffff })); o.frustumCulled = false; o.renderOrder = 4; F.sc.add(o); SC.motes = o; }
  function mistInit(F) { const g = new T.Group(); for (const [h, r] of [[1.5, 380], [5, 460], [11, 560]]) { const t = mistTex().clone(); t.needsUpdate = true; t.repeat.set(5, 5); const m = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshBasicMaterial({ map: t, alphaMap: mistFade(), transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, fog: true })); m.userData.h = h; m.renderOrder = 3; g.add(m); } g.visible = false; F.sc.add(g); SC.mist = g; }
  // point d'attaque : le bout de la fusée qui fend l'air (le nez en montée, le bouclier en rentrée à reculons), en coordonnées relatives au centre de masse
  const ORIGIN = { x: 0, y: 0 };
  function leadPt(v) { const gm = geom(v.parts), sp = Math.hypot(v.vx, v.vy) || 1, ux = v.vx / sp, uy = v.vy / sp, ax = Math.cos(v.a), ay = Math.sin(v.a), d = ax * ux + ay * uy, L = d >= -0.15 ? gm.comT : -gm.comB, r = gm.wmax * 0.5;
    const px = ux - d * ax, py = uy - d * ay; return { x: ax * L + px * r * 0.6, y: ay * L + py * r * 0.6, ux, uy, r, nose: d >= -0.15 }; }
  window.leadPt = leadPt;
  function partSys(F, n, additive) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSize', new T.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aAlpha', new T.BufferAttribute(new Float32Array(n), 1));
    const m = new T.ShaderMaterial({ uniforms: { uCol: { value: new T.Color(1, 1, 1) }, uTex: { value: glowTex() }, uPx: { value: 800 } }, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: 'attribute float aSize; attribute float aAlpha; uniform float uPx; varying float vA; void main(){ vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(512.0,aSize*uPx/max(0.1,-mv.z)); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uCol; uniform sampler2D uTex; varying float vA; void main(){ vec4 t=texture2D(uTex,gl_PointCoord); gl_FragColor=vec4(uCol*(0.75+0.25*t.r), t.a*vA); }' });
    const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; F.sc.add(o); return { o, n, P: new Float64Array(n * 3), V: new Float32Array(n * 3), age: new Float32Array(n).fill(99), life: new Float32Array(n).fill(1), s0: new Float32Array(n), s1: new Float32Array(n), i: 0 }; }
  function partStep(S, act, dt, aFn) { const pa = S.o.geometry.attributes.position.array, sa = S.o.geometry.attributes.aSize.array, aa = S.o.geometry.attributes.aAlpha.array; let live = 0;
    for (let i = 0; i < S.n; i++) { if (S.age[i] >= S.life[i]) { aa[i] = 0; pa[i * 3] = 1e6; continue; } live++; S.age[i] += dt; const k = S.age[i] / S.life[i], dr = Math.exp(-dt * 1.2);
      S.V[i * 3] *= dr; S.V[i * 3 + 1] *= dr; S.V[i * 3 + 2] *= dr; S.P[i * 3] += S.V[i * 3] * dt; S.P[i * 3 + 1] += S.V[i * 3 + 1] * dt; S.P[i * 3 + 2] += S.V[i * 3 + 2] * dt;
      pa[i * 3] = S.P[i * 3] - act.x; pa[i * 3 + 1] = S.P[i * 3 + 1] - act.y; pa[i * 3 + 2] = S.P[i * 3 + 2]; sa[i] = S.s0[i] + (S.s1[i] - S.s0[i]) * k; aa[i] = aFn(k); }
    S.o.geometry.attributes.position.needsUpdate = true; S.o.geometry.attributes.aSize.needsUpdate = true; S.o.geometry.attributes.aAlpha.needsUpdate = true; S.o.visible = live > 0; }
  function emit(S, x, y, z, vx, vy, vz, life, s0, s1) { const i = S.i = (S.i + 1) % S.n; S.P[i * 3] = x; S.P[i * 3 + 1] = y; S.P[i * 3 + 2] = z; S.V[i * 3] = vx; S.V[i * 3 + 1] = vy; S.V[i * 3 + 2] = vz; S.age[i] = 0; S.life[i] = life; S.s0[i] = s0; S.s1[i] = s1; }
  let dustAcc = 0, embAcc = 0;
  function surfaceFx(F, act, b, dt) {
    const hi = QL() > 0, R = Math.hypot(act.x, act.y) || 1, ux = act.x / R, uy = act.y / R, agl = typeof aglOf === 'function' ? aglOf(act) : 1e9, alt = R - b.R, inAtmo = b.atmo && alt < b.atmo;
    const pxs = (GFX.R ? GFX.R.getDrawingBufferSize(new T.Vector2()).y : innerHeight) / (2 * Math.tan((F.cam.fov || 50) * Math.PI / 360));
    // poussière en suspension
    const dc = DUSTY[b.id] && !(b.id === 'rubra' && (G.tf && G.tf.rubra || 0) > 0.6) ? DUSTY[b.id] : null; if (hi && !GFX.lite41 && dc && inAtmo && agl < 400) { if (!SC.motes) motesInit(F); const o = SC.motes, a = o.geometry.attributes.position.array, wx = -uy * 2.2, wy = ux * 2.2;
      for (let i = 0; i < a.length; i += 3) { a[i] += wx * dt + Math.sin(i + F.t) * 0.02; a[i + 1] += wy * dt; a[i + 2] += Math.cos(i * 0.7 + F.t * 0.8) * 0.03; for (let k = 0; k < 3; k++) { if (a[i + k] > 35) a[i + k] -= 70; else if (a[i + k] < -35) a[i + k] += 70; } }
      o.geometry.attributes.position.needsUpdate = true; o.visible = true; o.material.color.setRGB(dc[0], dc[1], dc[2]); o.material.opacity = 0.55 * cl01(1 - agl / 400); } else if (SC.motes) SC.motes.visible = false;
    // brume au sol
    const mc = MISTY[b.id]; if (hi && mc && agl < 450) { if (!SC.mist) mistInit(F); const g = SC.mist; g.visible = true; _q.setFromUnitVectors(new T.Vector3(0, 0, 1), _v.set(ux, uy, 0));
      for (const m of g.children) { m.position.set(-ux * (agl - m.userData.h), -uy * (agl - m.userData.h), 0); m.quaternion.copy(_q); m.material.color.setRGB(mc[0], mc[1], mc[2]); m.material.opacity = mc[3] * cl01(1 - agl / 450) * (ICE[b.id] ? 1 - 0.75 * (b.tfk || 0) : 1); m.material.map.offset.x = (F.t * 0.004 * (m.userData.h > 5 ? 1 : -0.7)) % 1; } } else if (SC.mist) SC.mist.visible = false;
    // nuage de poussière soulevé par les moteurs près du sol
    if (hi) { if (!SC.dust) SC.dust = partSys(F, 220, false); const D = SC.dust, on = (RT.engOn && RT.engOn[act.id] || []).length && act.throttle > 0 && !act.dead && act.kind === 'ship';
      const gm = on ? geom(act.parts) : null, reach = gm ? 18 + gm.wmax * 8 : 0;
      if (on && agl < reach && !act.water) { const k = act.throttle * (1 - agl / reach), c = b.col || [160, 150, 140], sea = b.sea && (typeof terrain3 === 'function') && terrain3(b, Math.atan2(act.y, act.x), 0) < 2;
        D.o.material.uniforms.uCol.value.setRGB(sea ? 0.95 : c[0] / 255 * 0.9 + 0.08, sea ? 0.97 : c[1] / 255 * 0.9 + 0.08, sea ? 1 : c[2] / 255 * 0.9 + 0.08);
        dustAcc += dt * 140 * k; const gx = act.x - ux * agl, gy = act.y - uy * agl;
        while (dustAcc > 1) { dustAcc--; const a = Math.random() * TAU2, sp = (10 + Math.random() * 18) * (0.5 + k), tx = -uy, ty = ux, dx = tx * Math.cos(a), dy = ty * Math.cos(a), dz = Math.sin(a);
          emit(D, gx + dx * 1.5 + ux * 0.4, gy + dy * 1.5 + uy * 0.4, dz * 1.5, dx * sp + ux * (1 + Math.random() * 3), dy * sp + uy * (1 + Math.random() * 3), dz * sp, 2.2 + Math.random() * 2, 1.2 + gm.wmax * 0.4, 5 + gm.wmax * 2.2 + Math.random() * 4); } }
      D.o.material.uniforms.uPx.value = pxs; partStep(D, act, dt, k => Math.sin(Math.PI * Math.min(1, k * 1.6)) * 0.75 * (1 - k * 0.8)); }
    // braises et lueur de rentrée
    if (hi) { if (!SC.emb) { SC.emb = partSys(F, 260, true); SC.embL = new T.PointLight(0xff7a30, 0, 60, 2); F.sc.add(SC.embL); } const E = SC.emb, fl = RT.fluxV || RT.flux || 0;
      // v43 : repère de la fusée (jamais devant elle, même si l'iPhone ralentit) ; naissance au point d'attaque, écoulement le long de la coque
      if (fl > 0.004 && act.kind === 'ship' && !act.dead) { const k = cl01(1 - Math.exp(-Math.max(0, fl - 0.004) * 14)), L0 = leadPt(act), fx = L0.ux, fy = L0.uy; E.o.material.uniforms.uCol.value.setRGB(1, 0.5 + 0.3 * k, 0.2 + 0.25 * k * k);
        embAcc += dt * 200 * k; while (embAcc > 1) { embAcc--; const a = Math.random() * TAU2, r0 = L0.r * (0.15 + Math.random() * 0.5), ca = Math.cos(a), sa = Math.sin(a), wake = Math.random() < 0.35, sp = (wake ? 40 + Math.random() * 60 : 6 + Math.random() * 14) * (0.6 + 0.8 * k), out = (wake ? 4 : 1.5) + Math.random() * 6 * (1 - 0.5 * k);
          emit(E, L0.x - fy * ca * r0, L0.y + fx * ca * r0, sa * r0, -fx * sp - fy * ca * out, -fy * sp + fx * ca * out, sa * out, wake ? 0.35 + Math.random() * 0.5 : 0.5 + Math.random() * 0.6, Math.min(0.35 + 1.1 * k, L0.r * (0.14 + 0.3 * k)), wake ? 0.06 : 0.15); }
        SC.embL.intensity = 3.5 * k * (0.85 + 0.15 * Math.sin(F.t * 30)); SC.embL.position.set(L0.x, L0.y, 0); } else if (SC.embL) SC.embL.intensity = 0;
      E.o.material.uniforms.uPx.value = pxs; partStep(E, ORIGIN, dt, k => (1 - k) * 0.95); } }

  /* ================= D. Rendu global ================= */
  const GRADE = { terra: [[1.03, 1.0, 0.96], [0.0, 0.008, 0.025]], eden: [[0.98, 1.04, 0.99], [0.0, 0.018, 0.01]], rubra: [[1.07, 0.97, 0.88], [0.025, 0.008, 0]], vespera: [[1.04, 0.95, 1.06], [0.02, 0, 0.03]],
    glacia: [[0.95, 1.0, 1.07], [0, 0.01, 0.035]], nevee: [[0.96, 1.0, 1.06], [0, 0.01, 0.03]], thalassa: [[0.97, 1.01, 1.04], [0, 0.01, 0.03]], selene: [[1.0, 1.0, 1.02], [0, 0, 0.012]], mirage: [[1.05, 1.0, 0.92], [0.02, 0.01, 0]], grenat: [[1.06, 0.96, 0.92], [0.02, 0, 0]] };
  const gradeNow = { t: new T.Vector3(1, 1, 1), l: new T.Vector3(0, 0, 0.008), rays: 0 }, gradeTgt = { t: new T.Vector3(1, 1, 1), l: new T.Vector3(0, 0, 0.008), rays: 0 };
  let ppPatched = false;
  function patchPP() { const PP = GFX.pp && GFX.pp(); if (!PP || !PP.fin || ppPatched) return; const f = PP.fin, key = 'float lum=dot(c,vec3(0.299,0.587,0.114)); c=mix(vec3(lum),c,uSat);'; if (f.fragmentShader.indexOf(key) < 0) { ppPatched = true; return; }
    f.uniforms.uTint = { value: new T.Vector3(1, 1, 1) }; f.uniforms.uLift = { value: new T.Vector3(0, 0, 0) }; f.uniforms.uRays = { value: 0 };
    f.fragmentShader = f.fragmentShader.replace('uniform sampler2D tS,', 'uniform vec3 uTint; uniform vec3 uLift; uniform float uRays;\nuniform sampler2D tS,').replace(key,
      `if(uRays>0.0&&uSun.z>0.0){ vec2 dl=(uSun.xy-uv)/16.0; vec2 q=uv; float dec=1.0; vec3 acc=vec3(0.0); for(int i=0;i<16;i++){ q+=dl; acc+=texture2D(tB2,q).rgb*dec; dec*=0.88; } c+=acc*uRays*0.12*vec3(1.0,0.92,0.8); }
      c=c*uTint+uLift*(1.0-smoothstep(0.0,0.45,dot(c,vec3(0.333))));
      ` + key); f.needsUpdate = true; ppPatched = true; }
  function setGrade(kind) { const PP = GFX.pp && GFX.pp(); if (!PP || !PP.fin || !PP.fin.uniforms.uTint) return; const u = PP.fin.uniforms;
    if (kind === 'flight') { u.uTint.value.copy(gradeNow.t); u.uLift.value.copy(gradeNow.l); u.uRays.value = gradeNow.rays; } else { u.uTint.value.set(1, 1, 1); u.uLift.value.set(0, 0, 0); u.uRays.value = 0; } }
  for (const [name, kind] of [['renderFlight', 'flight'], ['renderMap', 'map'], ['renderHangar', 'hangar'], ['renderMenu', 'menu']]) { const f0 = GFX[name]; if (typeof f0 !== 'function') continue; GFX[name] = function () { try { setGrade(GFX.r40off ? 'x' : kind); } catch (e) { } return f0.apply(this, arguments); }; }

  /* ---------- branchement dans la boucle de rendu du vol ---------- */
  const prev = GFX.extra;
  GFX.extra = function (F, act, b, t, dt) {
    if (prev) prev.apply(this, arguments); if (GFX.r40off || !act || !b) return; dt = Math.min(0.1, dt || 0.016); SC.uT.value = F.t || t || 0;
    try { patchPP(); patchGround(F, b); } catch (e) { console.error(e); }
    try { if (F.rockAt && F.rockAt !== SC.at) { SC.at = F.rockAt; rebuildScatter(F, b, F.rockAt.th); } if (SC.grass) { const vis = !!F.patch.visible; SC.grass.visible = SC.flow.visible = SC.ice.visible = vis; } } catch (e) { console.error(e); }
    try { surfaceFx(F, act, b, dt); } catch (e) { console.error(e); }
    try { // étalonnage par astre (près du sol) + rayons dans l'atmosphère
      const alt = Math.hypot(act.x, act.y) - b.R, near = b.type === 'star' ? 0 : cl01(1 - alt / Math.max(20000, (b.atmo || 0) * 1.2, b.R * 0.05)), gr0 = GRADE[b.id] || [[1, 1, 1.01], [0, 0, 0.012]], tk0 = b.tfk || 0, gr = tk0 ? gr0.map((r, i) => r.map((x, j) => x + ((i ? [0.004, 0.008, 0.02] : [1, 1.01, 1.03])[j] - x) * tk0)) : gr0;
      gradeTgt.t.set(1 + (gr[0][0] - 1) * near, 1 + (gr[0][1] - 1) * near, 1 + (gr[0][2] - 1) * near); gradeTgt.l.set(gr[1][0] * near, gr[1][1] * near, gr[1][2] * near + 0.008 * (1 - near));
      const rho = b.atmo && alt < b.atmo ? Math.exp(-Math.max(0, alt) / (b.H * 1.5)) * (b.rho0 || 1) : 0; gradeTgt.rays = QL() > 1 ? cl01(rho * 1.4) * 0.9 : 0;
      gradeNow.t.lerp(gradeTgt.t, 0.05); gradeNow.l.lerp(gradeTgt.l, 0.05); gradeNow.rays += (gradeTgt.rays - gradeNow.rays) * 0.05; } catch (e) { }
    try { // ombres : la caméra d'ombre s'élargit pour couvrir toute la base quand on est tout près
      const sh = F.sun && F.sun.shadow && F.sun.shadow.camera; if (sh) { let ext = 40; for (const g of ROOTS) { if (!g.parent || !g.visible) continue; const d = g.position.length(); if (d < 320) ext = Math.max(ext, Math.min(150, d + g.userData.u40.ext + 10)); }
        if (sh.right !== ext) { sh.left = -ext; sh.right = ext; sh.top = ext; sh.bottom = -ext; sh.far = Math.max(400, ext * 4); sh.updateProjectionMatrix(); F.sun.shadow.bias = ext > 60 ? -0.0009 : -0.0005; } } } catch (e) { }
  };
  /* lacs de Rubra terraformée (visuels seulement) */
  let LAKES = null; function radTexL(inner) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(inner, '#fff'); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }
  function rippleTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const h = (u, v) => Math.sin(u * 0.3 + Math.sin(v * 0.21) * 2) + Math.sin(v * 0.27 + Math.cos(u * 0.17) * 2), dx = h(i + 1, j) - h(i - 1, j), dy = h(i, j + 1) - h(i, j - 1), k = (j * 128 + i) * 4; im.data[k] = 128 + dx * 40; im.data[k + 1] = 128 + dy * 40; im.data[k + 2] = 255; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); return t; }
  const lakeMat = () => new T.MeshPhongMaterial({ color: new T.Color(0x2a6a9e).convertSRGBToLinear(), emissive: new T.Color(0x0a2a48).convertSRGBToLinear(), specular: new T.Color(0x556677), shininess: 60, normalMap: rippleTex(), normalScale: new T.Vector2(0.35, 0.35), alphaMap: radTexL(0.86), transparent: true, opacity: 0.92, fog: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const shoreMat = () => new T.MeshLambertMaterial({ color: new T.Color(0x2e2418).convertSRGBToLinear(), alphaMap: radTexL(0.55), transparent: true, opacity: 0.55, fog: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  function lakes(F, b) { const p = (G.tf && G.tf[b.id]) || 0, lp = F.lastPatch; if (!LAKES) { LAKES = new T.Group(); LAKES.userData.m = lakeMat(); LAKES.userData.s = shoreMat(); LAKES.onBeforeRender = () => {}; }
    if (LAKES.parent !== F.patch && F.patch) F.patch.add(LAKES); while (LAKES.children.length) { const o = LAKES.children.pop(); o.geometry.dispose(); }
    if (p < 0.5 || !lp || QL() < 1) return; const th0 = F.rockAt.th, cell = 55, sd = 23, ci = Math.round(th0 * b.R / cell), cols = colonyCenters(b.id);
    for (let a = -8; a <= 8; a++) for (let j = -8; j <= 8; j++) { if (LAKES.children.length >= 80) break; const id = (ci + a) * 577 + j * 71; if (thash(id, sd) > 0.3 * cl01((p - 0.5) / 0.3 + 0.3)) continue;
      const th = ((ci + a) + thash(id + 1, sd)) * cell / b.R, lat = (j + thash(id + 2, sd) - 0.5) * cell / b.R, h = terrain3(b, th, lat), e = 14 / b.R;
      let hl = h; for (const [u, w] of [[e, 0], [-e, 0], [0, e], [0, -e]]) hl = Math.max(hl, terrain3(b, th + u, lat + w)); if (hl - h > 4) continue; if (cols.some(tc => Math.hypot((th - tc) * b.R, lat * b.R) < 75)) continue;
      const r0 = (10 + 16 * thash(id + 3, sd)) * (0.45 + 0.55 * cl01((p - 0.5) / 0.5)), rr = b.R + hl + 0.35, c0 = Math.cos(lat), o = new T.Mesh(new T.CircleGeometry(r0, 28), LAKES.userData.m);
      o.position.set(rr * c0 * Math.cos(th) - lp.ox, rr * c0 * Math.sin(th) - lp.oy, rr * Math.sin(lat)); o.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(c0 * Math.cos(th), c0 * Math.sin(th), Math.sin(lat))); o.scale.y = 0.6 + 0.4 * thash(id + 4, sd); o.receiveShadow = true; o.renderOrder = 2; LAKES.add(o); const sh = new T.Mesh(new T.CircleGeometry(r0 * 1.3, 28), LAKES.userData.s); sh.position.copy(o.position).addScaledVector(new T.Vector3(c0 * Math.cos(th), c0 * Math.sin(th), Math.sin(lat)), -0.12); sh.quaternion.copy(o.quaternion); sh.scale.y = o.scale.y; sh.renderOrder = 1; LAKES.add(sh); } }
  /* aperçu fantôme du chantier 3D */
  let GHOST = null; const ghostMat = { ok: new T.MeshBasicMaterial({ color: 0x4fff9a, transparent: true, opacity: 0.55, depthWrite: false, depthTest: false }), no: new T.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.55, depthWrite: false, depthTest: false }), beam: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending }) };
  function ghost(g, k, lv, i, j, r, ok) { if (GHOST && GHOST.parent) GHOST.parent.remove(GHOST); if (!g || !k) { GHOST = null; return; } const hAt = g.userData.hAt || (() => 0);
    const src = B40[k] ? tpl(k, lv) : null, gg = new T.Group(); if (src) { const cl = src.clone(); cl.traverse(o => { if (o.isMesh || o.isLine) { o.material = ok ? ghostMat.ok : ghostMat.no; o.castShadow = false; } }); gg.add(cl); } else { const bx = new T.Mesh(box(8, 3, 8), ok ? ghostMat.ok : ghostMat.no); bx.position.y = 1.5; gg.add(bx); }
    const fr = new T.Mesh(new T.RingGeometry(4.6, 5.2, 4, 1, Math.PI / 4), ok ? ghostMat.ok : ghostMat.no); fr.rotation.x = -Math.PI / 2; fr.position.y = 0.25; gg.add(fr); const bm = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 60, 8, 1, true), ghostMat.beam); bm.position.y = 30; gg.add(bm); const mk = ok ? ghostMat.ok : ghostMat.no; for (let q = 0; q < 4; q++) { const a2 = q * Math.PI / 2 + Math.PI / 4, ar = new T.Mesh(new T.ConeGeometry(0.7, 1.6, 4), mk); ar.position.set(Math.cos(a2) * 6.6, 0.9, Math.sin(a2) * 6.6); gg.add(ar); }
    gg.position.set(i * CELL, hAt(i * CELL) + 0.05, j * CELL); gg.rotation.y = (r || 0) * Math.PI / 2; gg.renderOrder = 8; g.add(gg); GHOST = gg; }
  const prevX = GFX.extra; GFX.extra = function (F, act, b) { if (prevX) prevX.apply(this, arguments); try { if (F.rockAt && F.rockAt !== LAKES_AT) { LAKES_AT = F.rockAt; lakes(F, b); } if (LAKES && LAKES.children.length) { const nm = LAKES.userData.m.normalMap, tt = performance.now() / 1000; nm.offset.set(tt * 0.012, tt * 0.007); } } catch (e) { console.error(e); } }; let LAKES_AT = null;
  GFX.v40 = { ROOTS, SC, tpl, B40, enhance, gradeNow, walkerModel, roverModel, landerModel, mats, put, ghost, resetLakes: () => { LAKES_AT = null; SC.at = null; }, lakesN: () => LAKES ? LAKES.children.length : -1 };
})();
