/* ==========================================================================
   v38 — MODÈLES UNIQUES : chaque pièce reçoit sa propre silhouette, ses
   détails et son marquage. Partie 1 : outils, matériaux, moteurs, réservoirs.
   Les fonctions de GFX.partModel[id](g, d, K, inst) complètent (ou remplacent)
   la forme de base construite par gfx.js.
   ========================================================================== */
(function () {
  if (typeof GFX === 'undefined' || !GFX.K) return;
  const K = GFX.K, T = K.T, TAU = Math.PI * 2;
  const P = GFX.partModel = GFX.partModel || {};

  /* ---------- textures procédurales ---------- */
  function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = 4; return t; }
  let _weave = null, _quilt = null, _tiles = null, _grill = null;
  const weave = () => _weave || (_weave = canvasTex(64, 64, (x, w) => { x.fillStyle = '#26292e'; x.fillRect(0, 0, w, w); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#2e3237' : '#23262a'; x.fillRect(i * 8, j * 8, 8, 8); x.fillStyle = 'rgba(255,255,255,0.05)'; if ((i + j) % 2) x.fillRect(i * 8, j * 8 + 1, 8, 2); else x.fillRect(i * 8 + 1, j * 8, 2, 8); } }, [6, 6]));
  const quilt = () => _quilt || (_quilt = canvasTex(128, 128, (x, w) => { x.fillStyle = '#e9ecef'; x.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const g = x.createRadialGradient(i * 32 + 16, j * 32 + 16, 2, i * 32 + 16, j * 32 + 16, 22); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9ced6'); x.fillStyle = g; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); } x.strokeStyle = '#a9b0ba'; x.lineWidth = 1; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, w); x.moveTo(0, i * 32); x.lineTo(w, i * 32); x.stroke(); } }, [3, 2]));
  const tiles = () => _tiles || (_tiles = canvasTex(128, 128, (x, w) => { x.fillStyle = '#16181b'; x.fillRect(0, 0, w, w); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 26 + ((i * 7 + j * 13) % 5) * 5; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); } }, [4, 2]));
  const grill = () => _grill || (_grill = canvasTex(64, 64, (x, w) => { x.fillStyle = '#2b2f36'; x.fillRect(0, 0, w, w); x.fillStyle = '#9aa3ae'; for (let i = 0; i < 8; i++) x.fillRect(0, i * 8 + 2, w, 3); }, [1, 3]));

  /* ---------- matériaux supplémentaires ---------- */
  const MC = {};
  function M(n) {
    if (MC[n]) return MC[n];
    const D = {
      carbon: { color: 0xffffff, metalness: 0.35, roughness: 0.4, map: weave() }, steel: { color: 0xd6dbe1, metalness: 0.62, roughness: 0.3 },
      niobium: { color: 0x5b6676, metalness: 0.85, roughness: 0.36 }, ablative: { color: 0x22160e, metalness: 0.1, roughness: 0.85 },
      frostW: { color: 0xf1f5fa, metalness: 0.0, roughness: 0.82 }, foamPale: { color: 0xe3b27a, metalness: 0, roughness: 0.9 },
      glowG: { color: 0x2fe07a, emissive: 0x19ff6c, emissiveIntensity: 1.4, roughness: 0.4 }, glowB: { color: 0x58c8ff, emissive: 0x2aa8ff, emissiveIntensity: 1.5, roughness: 0.4 },
      glowO: { color: 0xff8a3a, emissive: 0xff6a1a, emissiveIntensity: 1.8, roughness: 0.5 }, glowP: { color: 0xc58cff, emissive: 0xa45cff, emissiveIntensity: 1.5, roughness: 0.3 },
      glowR: { color: 0xff4a4a, emissive: 0xff2020, emissiveIntensity: 1.6 }, glowW: { color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 1.6 },
      rubber: { color: 0x1f2124, metalness: 0, roughness: 0.96 }, kapton: { color: 0xd99a2b, metalness: 0.65, roughness: 0.32 },
      blueAnod: { color: 0x2a5fae, metalness: 0.7, roughness: 0.32 }, redAnod: { color: 0xb8352c, metalness: 0.6, roughness: 0.35 },
      chrome: { color: 0xeef1f4, metalness: 1, roughness: 0.07 }, brass: { color: 0xc9a24f, metalness: 0.9, roughness: 0.3 },
      rust: { color: 0x8a4c2c, metalness: 0.3, roughness: 0.85 }, quilt: { color: 0xffffff, metalness: 0, roughness: 0.75, map: quilt() },
      tiles: { color: 0xffffff, metalness: 0, roughness: 0.9, map: tiles() }, grill: { color: 0xffffff, metalness: 0.5, roughness: 0.5, map: grill() },
      water: { color: 0x3a8ad8, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.55 }, crystal: { color: 0xb57cff, emissive: 0x6a2cc8, emissiveIntensity: 0.9, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.85 },
      gun: { color: 0x4a4f57, metalness: 0.75, roughness: 0.35 }, olive: { color: 0x5d6b3e, metalness: 0.1, roughness: 0.7 }, teal: { color: 0x2a8f8a, metalness: 0.2, roughness: 0.45 },
      cream: { color: 0xece3cf, metalness: 0.05, roughness: 0.6 }, purple: { color: 0x5b3a8e, metalness: 0.2, roughness: 0.45 }, lime: { color: 0x9ed04a, metalness: 0.1, roughness: 0.55 },
      mesh: { color: 0xd8dde4, metalness: 0.7, roughness: 0.35, transparent: true, opacity: 0.45, side: T.DoubleSide }, goldMesh: { color: 0xe8c060, metalness: 0.9, roughness: 0.3, transparent: true, opacity: 0.55, side: T.DoubleSide },
      plastic: { color: 0xf2f2ee, metalness: 0, roughness: 0.4 }, sky: { color: 0x8fd0ff, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.5 },
      copperIn: { color: 0xb86a3a, metalness: 0.6, roughness: 0.45, side: T.BackSide },
    };
    const o = D[n]; if (!o) return MC[n] = K.mat(n);
    return MC[n] = new T.MeshStandardMaterial(o);
  }
  GFX.M38 = M;

  /* ---------- outils de géométrie ---------- */
  const mesh = (geo, m) => new T.Mesh(geo, typeof m === 'string' ? M(m) : m);
  function clear(g) { while (g.children.length) g.remove(g.children[0]); }
  function C(g, rt, rb, h, m, y, x, z, seg, open) { const o = mesh(new T.CylinderGeometry(rt, rb, h, seg || 24, 1, !!open), m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; }
  function Ch(g, r, len, m, x, y, z, seg) { const o = C(g, r, r, len, m, 0, 0, 0, seg || 16); o.rotation.z = Math.PI / 2; o.position.set(x || 0, y || 0, z || 0); return o; } // cylindre couché (axe x)
  function Cz(g, r, len, m, x, y, z, seg) { const o = C(g, r, r, len, m, 0, 0, 0, seg || 16); o.rotation.x = Math.PI / 2; o.position.set(x || 0, y || 0, z || 0); return o; } // axe z
  function B(g, w, h, d, m, x, y, z, ry) { const o = mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x || 0, y || 0, z || 0); if (ry) o.rotation.y = ry; g.add(o); return o; }
  function S(g, r, m, x, y, z, sy) { const o = mesh(new T.SphereGeometry(r, 18, 12), m); o.position.set(x || 0, y || 0, z || 0); if (sy) o.scale.y = sy; g.add(o); return o; }
  function Tor(g, R, t, m, y, x, z, vert) { const o = mesh(new T.TorusGeometry(R, t, 8, 36), m); if (!vert) o.rotation.x = Math.PI / 2; o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; }
  function Pipe(g, a, b, r, m) { const A = new T.Vector3(...a), Bv = new T.Vector3(...b), L = A.distanceTo(Bv); const o = mesh(new T.CylinderGeometry(r, r, L, 8), m); o.position.copy(A).add(Bv).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); g.add(o); return o; }
  function around(n, fn, off) { for (let k = 0; k < n; k++) { const a = (off || 0) + k / n * TAU; fn(a, Math.cos(a), Math.sin(a), k); } }
  function onHull(o, r, a) { o.position.x = Math.cos(a) * r; o.position.z = Math.sin(a) * r; o.rotation.y = -a; return o; }
  function band(g, r, y, h, m) { return C(g, r * 1.008, r * 1.008, h, m, y, 0, 0, 40, true); }
  function arc(g, r, y, h, a0, da, m) { const o = mesh(new T.CylinderGeometry(r, r, h, 20, 1, true, a0, da), m); o.position.y = y; g.add(o); return o; }
  function lights(g, pts, m) { for (const p of pts) S(g, p[3] || 0.035, m || 'glowR', p[0], p[1], p[2]); }
  function lathe(g, pts, m, seg) { const o = mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(Math.max(0.0001, p[0]), p[1])), seg || 32), m); g.add(o); return o; }
  /* Tuyère : profil de cloche du haut (rt) vers la sortie (re), avec intérieur cuivré et calque de chaleur. */
  function bell(g, x, z, yTop, rt, re, len, opt) {
    opt = opt || {}; const pw = opt.curve || 1.35, n = 14, pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push([rt + (re - rt) * Math.pow(t, pw), yTop - t * len]); }
    pts.reverse(); const grp = new T.Group(); grp.position.set(x || 0, 0, z || 0); g.add(grp);
    const out = lathe(grp, pts, opt.m || 'bell'); lathe(grp, pts.map(p => [p[0] * 0.95, p[1]]), 'copperIn');
    if (opt.ext) { const ye = yTop - len * opt.ext, re2 = rt + (re - rt) * Math.pow(opt.ext, pw); const P2 = pts.filter(p => p[1] <= ye + 1e-6); P2.push([re2, ye]); lathe(grp, P2.map(p => [p[0] * 1.004, p[1]]), opt.extM || 'niobium'); }
    if (opt.rings) for (let i = 1; i <= opt.rings; i++) { const t = i / (opt.rings + 1), rr = rt + (re - rt) * Math.pow(t, pw); C(grp, rr * 1.02, rr * 1.02, Math.max(0.012, len * 0.012), opt.ringM || 'silver', yTop - t * len, 0, 0, 24, true); }
    // calque de chaleur (rougeoiement après la poussée, piloté en vol)
    const hm = new T.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    hm.vertexColors = true; const heat = lathe(grp, pts.map(p => [p[0] * 1.01, p[1]]), hm);
    { const pa = heat.geometry.attributes.position, col = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { const t = Math.min(1, Math.max(0, (yTop - pa.getY(i)) / len)), k = Math.pow(1 - t, 1.6) * 0.95 + 0.05; col[i * 3] = k; col[i * 3 + 1] = k * (0.25 + 0.5 * k); col[i * 3 + 2] = k * k * 0.25; } heat.geometry.setAttribute('color', new T.BufferAttribute(col, 3)); hm.color.set(0xffffff); } heat.visible = false; heat.userData.heat = { y0: yTop - len * 0.25, y1: yTop - len };
    return grp;
  }
  /* Marquage au pochoir sur une coque cylindrique (face +z par défaut). */
  const _stc = {};
  function stencil(g, text, r, y, hgt, opt) {
    opt = opt || {}; const key = text + '|' + (opt.col || '#1d2433') + '|' + (opt.bg || '') + '|' + (opt.font || '');
    let tx = _stc[key]; if (!tx) { const W = 512, H = 128; tx = _stc[key] = canvasTex(W, H, (x) => { if (opt.bg) { x.fillStyle = opt.bg; x.fillRect(0, 0, W, H); } x.fillStyle = opt.col || '#1d2433'; x.font = (opt.font || 'bold') + ' 92px Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 1; const mw = x.measureText(text).width; if (mw > W * 0.92) s = W * 0.92 / mw; x.save(); x.translate(W / 2, H / 2); x.scale(s, 1); x.fillText(text, 0, 4); x.restore(); }); }
    const wdt = hgt * 4 * (opt.wide || 1), da = Math.min(TAU * 0.45, wdt / r), a = opt.ang == null ? 0 : opt.ang;
    const m = tx.__m || (tx.__m = new T.MeshStandardMaterial({ map: tx, transparent: true, roughness: 0.55, metalness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const o = new T.Mesh(new T.CylinderGeometry(r * 1.012, r * 1.012, hgt, 24, 1, true, a - da / 2, da), m); o.position.y = y; g.add(o); return o;
  }
  /* Plaque plate (radiaux) avec texte. */
  function plate(g, text, w, h, x, y, z, ry, opt) { opt = opt || {}; const key = 'p' + text + (opt.col || '') + (opt.bg || ''); let tx = _stc[key]; if (!tx) tx = _stc[key] = canvasTex(256, 64, (c) => { c.fillStyle = opt.bg || '#f2f2ee'; c.fillRect(0, 0, 256, 64); c.fillStyle = opt.col || '#1d2433'; c.font = 'bold 40px Helvetica, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 34); });
    const o = new T.Mesh(new T.PlaneGeometry(w, h), tx.__m || (tx.__m = new T.MeshStandardMaterial({ map: tx, roughness: 0.5 }))); o.position.set(x, y, z); o.rotation.y = ry || 0; g.add(o); return o; }
  function hatch(g, r, y, s, a, m) { const grp = new T.Group(); const d = C(grp, s, s, 0.04, m || 'silver', 0, 0, 0, 20); d.rotation.x = Math.PI / 2; const w = C(grp, s * 0.35, s * 0.35, 0.05, 'glass', 0, 0, 0.01, 16); w.rotation.x = Math.PI / 2; Tor(grp, s, s * 0.08, 'dark', 0, 0, 0.02, true); grp.position.set(Math.sin(a) * r, y, Math.cos(a) * r); grp.rotation.y = a; g.add(grp); return grp; }
  function porthole(g, r, y, s, a) { const grp = new T.Group(); const w = C(grp, s, s, 0.03, 'glass', 0, 0, 0, 18); w.rotation.x = Math.PI / 2; Tor(grp, s * 1.05, s * 0.16, 'silver', 0, 0, 0.012, true); grp.position.set(Math.sin(a) * r, y, Math.cos(a) * r); grp.rotation.y = a; g.add(grp); return grp; }
  function rails(g, r, y, L, a) { const x = Math.sin(a) * r * 1.06, z = Math.cos(a) * r * 1.06; B(g, 0.03, L, 0.03, 'yellow', x, y, z); for (const t of [-0.4, 0.4]) B(g, 0.025, 0.025, 0.07, 'yellow', Math.sin(a) * r * 1.03, y + t * L, Math.cos(a) * r * 1.03, a); }
  function greebleBox(g, r, y, w, h, a, m) { const o = B(g, w, h, w * 0.6, m || 'silver', Math.sin(a) * (r + w * 0.25), y, Math.cos(a) * (r + w * 0.25)); o.rotation.y = a; return o; }
  function fins(g, n, r, y, L, h, m, off) { around(n, (a, c, s) => { const f = B(g, L, h, 0.02, m || 'silver', c * (r + L / 2), y, s * (r + L / 2)); f.rotation.y = -a; }, off); }
  GFX.MK = { M, clear, C, Ch, Cz, B, S, Tor, Pipe, around, onHull, band, arc, lights, lathe, bell, stencil, plate, hatch, porthole, rails, greebleBox, fins, canvasTex };

  /* ======================================================================
     MOTEURS — chacun reconstruit : tête motrice, cardan, tuyère(s) propres.
     ====================================================================== */
  const eb = (g, d) => { const n = g.userData.nozzle; clear(g); g.userData.nozzle = n; return { r: d.w / 2, h: d.h, hh: d.h / 2 }; };
  P.eSpark = (g, d) => { const { r, h, hh } = eb(g, d); // moteur à pression : sphère d'hélium dorée, pas de turbopompe
    C(g, r * 0.72, r * 0.72, h * 0.05, 'silver', hh - h * 0.025); K.boltRing && g.add(K.boltRing(r * 0.7, hh - h * 0.05, 8, 0.012));
    S(g, r * 0.3, 'kapton', 0, hh - h * 0.24, 0);
    around(3, (a, c, s) => Pipe(g, [c * r * 0.62, hh - h * 0.05, s * r * 0.62], [c * r * 0.2, hh - h * 0.45, s * r * 0.2], 0.012, 'silver'), 0.5);
    C(g, r * 0.2, r * 0.24, h * 0.12, 'dark', hh - h * 0.45); B(g, 0.05, 0.06, 0.05, 'redAnod', r * 0.28, hh - h * 0.4, 0);
    bell(g, 0, 0, hh - h * 0.51, r * 0.17, r * 0.6, h * 0.49, { curve: 1.25 }); };
  P.eSwivel = (g, d) => { const { r, h, hh } = eb(g, d); // grand cardan jaune et vérins visibles
    C(g, r * 0.8, r * 0.8, h * 0.06, 'silver', hh - h * 0.03); g.add(K.boltRing(r * 0.78, hh - h * 0.065, 12, 0.02));
    C(g, r * 0.3, r * 0.42, h * 0.16, 'dark', hh - h * 0.14); Tor(g, r * 0.34, r * 0.05, 'yellow', hh - h * 0.23); Ch(g, r * 0.06, r * 0.8, 'yellow', 0, hh - h * 0.23, 0);
    for (const a of [0.8, 2.35]) { const x = Math.cos(a) * r * 0.55, z = Math.sin(a) * r * 0.55; Pipe(g, [x, hh - h * 0.07, z], [x * 0.6, hh - h * 0.42, z * 0.6], r * 0.05, 'chrome'); C(g, r * 0.07, r * 0.07, h * 0.14, 'dark', hh - h * 0.13, x, z); }
    const tp = Ch(g, r * 0.13, r * 0.5, 'silver', -r * 0.35, hh - h * 0.2, r * 0.2); tp.rotation.y = 0.5;
    const b = bell(g, 0, 0, hh - h * 0.28, r * 0.24, r * 0.9, h * 0.72, { rings: 2 }); band(b, r * 0.42, hh - h * 0.36, h * 0.04, 'orange'); };
  P.eFalcon = (g, d) => { const { r, h, hh } = eb(g, d); // tête compacte sombre, couverture dorée, échappement latéral
    C(g, r * 0.78, r * 0.78, h * 0.04, 'kapton', hh - h * 0.02); C(g, r * 0.36, r * 0.36, h * 0.2, 'gun', hh - h * 0.14, 0, 0, 8);
    Ch(g, r * 0.12, r * 0.4, 'steel', r * 0.32, hh - h * 0.13, 0); S(g, r * 0.1, 'steel', -r * 0.3, hh - h * 0.12, r * 0.16);
    Pipe(g, [r * 0.5, hh - h * 0.14, 0], [r * 0.72, hh - h * 0.75, 0.0], r * 0.05, 'gun'); C(g, r * 0.07, r * 0.05, h * 0.05, 'dark', hh - h * 0.78, r * 0.73, 0);
    bell(g, 0, 0, hh - h * 0.24, r * 0.22, r * 0.84, h * 0.76, { m: 'carbon', ext: 0.45, extM: 'steel', curve: 1.3 }); };
  P.eVac = (g, d) => { const { r, h, hh } = eb(g, d); // petite tête, immense extension de tuyère en niobium
    C(g, r * 0.5, r * 0.5, h * 0.04, 'silver', hh - h * 0.02); C(g, r * 0.2, r * 0.24, h * 0.14, 'dark', hh - h * 0.1); Ch(g, r * 0.07, r * 0.3, 'steel', r * 0.2, hh - h * 0.09, 0);
    Tor(g, r * 0.2, r * 0.03, 'copper', hh - h * 0.18);
    bell(g, 0, 0, hh - h * 0.17, r * 0.13, r * 0.99, h * 0.83, { curve: 1.75, ext: 0.28, extM: 'niobium', rings: 3, ringM: 'gun' }); };
  P.eTitan = (g, d) => { const { r, h, hh } = eb(g, d); // grappe de 4 tuyères sous une plaque de poussée
    C(g, r * 0.95, r * 0.95, h * 0.07, 'silver', hh - h * 0.035); g.add(K.boltRing(r * 0.92, hh - h * 0.075, 18, 0.03)); C(g, r * 0.25, r * 0.25, h * 0.22, 'dark', hh - h * 0.18, 0, 0, 12);
    around(4, (a, c, s) => { const x = c * r * 0.5, z = s * r * 0.5; C(g, r * 0.12, r * 0.15, h * 0.12, 'dark', hh - h * 0.14, x, z); Ch(g, r * 0.06, r * 0.2, 'steel', x * 0.65, hh - h * 0.16, z * 0.65).rotation.y = -a; bell(g, x, z, hh - h * 0.2, r * 0.1, r * 0.42, h * 0.8, { rings: 1 }); }, Math.PI / 4); };
  P.eColosse = (g, d) => { const { r, h, hh } = eb(g, d); // 7 tuyères + bouclier thermique en tuiles + jupe à lisses
    C(g, r * 0.98, r * 0.98, h * 0.22, 'gun', hh - h * 0.11, 0, 0, 32); around(16, (a, c, s) => B(g, 0.04, h * 0.2, 0.06, 'steel', c * r * 0.99, hh - h * 0.11, s * r * 0.99, -a));
    C(g, r * 0.97, r * 0.97, h * 0.05, 'tiles', hh - h * 0.245, 0, 0, 32);
    bell(g, 0, 0, hh - h * 0.27, r * 0.09, r * 0.3, h * 0.6, { rings: 1 }); around(6, (a, c, s) => bell(g, c * r * 0.64, s * r * 0.64, hh - h * 0.27, r * 0.08, r * 0.28, h * 0.55, { rings: 1 })); };
  P.eAtom = (g, d) => { const { r, h, hh } = eb(g, d); // réacteur nucléaire thermique : bouclier, cœur vert, ailettes
    C(g, r * 0.7, r * 0.7, h * 0.05, 'silver', hh - h * 0.025); C(g, r * 0.66, r * 0.66, h * 0.08, 'gun', hh - h * 0.09); band(g, r * 0.66, hh - h * 0.09, h * 0.05, 'hazard');
    C(g, r * 0.48, r * 0.48, h * 0.42, 'nuke', hh - h * 0.34, 0, 0, 20); around(10, (a, c, s) => B(g, r * 0.22, h * 0.38, 0.02, 'steel', c * r * 0.58, hh - h * 0.34, s * r * 0.58, -a));
    Tor(g, r * 0.5, r * 0.025, 'glowG', hh - h * 0.16); Tor(g, r * 0.5, r * 0.025, 'glowG', hh - h * 0.52);
    around(3, (a, c, s) => Pipe(g, [c * r * 0.62, hh - h * 0.13, s * r * 0.62], [c * r * 0.3, hh - h * 0.6, s * r * 0.3], 0.02, 'frostW'), 0.3);
    C(g, r * 0.32, r * 0.26, h * 0.08, 'dark', hh - h * 0.6); bell(g, 0, 0, hh - h * 0.64, r * 0.2, r * 0.56, h * 0.36, { m: 'steel', rings: 2 }); };
  P.eHydro = (g, d) => { const { r, h, hh } = eb(g, d); // cryogénique : turbopompes givrées, tuyère à tubes
    C(g, r * 0.76, r * 0.76, h * 0.04, 'kapton', hh - h * 0.02); C(g, r * 0.26, r * 0.3, h * 0.14, 'silver', hh - h * 0.11);
    for (const s of [-1, 1]) { C(g, r * 0.12, r * 0.12, h * 0.2, 'frostW', hh - h * 0.14, s * r * 0.45, 0.05); Tor(g, r * 0.12, 0.012, 'silver', hh - h * 0.08, s * r * 0.45, 0.05); Pipe(g, [s * r * 0.45, hh - h * 0.24, 0.05], [s * r * 0.15, hh - h * 0.3, 0], 0.02, 'frostW'); }
    bell(g, 0, 0, hh - h * 0.28, r * 0.18, r * 0.78, h * 0.72, { curve: 1.45, rings: 6, ringM: 'copper' }); };
  P.eHydroL = (g, d) => { const { r, h, hh } = eb(g, d); // grande tuyère ablative orange et gros échappement du générateur de gaz
    C(g, r * 0.9, r * 0.9, h * 0.04, 'silver', hh - h * 0.02); C(g, r * 0.42, r * 0.5, h * 0.18, 'quilt', hh - h * 0.12, 0, 0, 20);
    Ch(g, r * 0.14, r * 0.6, 'steel', r * 0.32, hh - h * 0.12, 0.1); S(g, r * 0.17, 'frostW', -r * 0.36, hh - h * 0.12, r * 0.12);
    Pipe(g, [r * 0.55, hh - h * 0.14, 0.2], [r * 0.95, hh - h * 0.72, 0.25], r * 0.08, 'gun'); C(g, r * 0.12, r * 0.09, h * 0.06, 'dark', hh - h * 0.75, r * 0.97, 0.26);
    bell(g, 0, 0, hh - h * 0.24, r * 0.26, r * 0.93, h * 0.76, { m: 'ablative', curve: 1.2 }); };

  /* ======================================================================
     RÉSERVOIRS — livrées et accessoires propres à chacun.
     ====================================================================== */
  const tk = (d) => ({ r: d.w / 2, h: d.h, hh: d.h / 2 });
  P.tankMini = (g, d) => { const { r, h, hh } = tk(d); for (const s of [-1, 1]) { S(g, r * 0.24, 'kapton', s * r * 1.12, 0, 0); B(g, r * 0.2, 0.03, 0.03, 'silver', s * r * 0.98, 0, 0); } stencil(g, 'R-25', r, 0, h * 0.22, { ang: 0 }); };
  P.tankS = (g, d) => { const { r, h } = tk(d); band(g, r, 0, h * 0.3, 'orange'); stencil(g, 'R-50', r, 0, h * 0.2, { col: '#ffffff' }); greebleBox(g, r, h * 0.3, 0.12, 0.08, Math.PI, 'gun'); };
  P.tankM = (g, d) => { const { r, h } = tk(d); const k = r * 1.007; // motif de roulis noir et blanc
    arc(g, k, h * 0.2, h * 0.38, 0, Math.PI / 2, 'black'); arc(g, k, h * 0.2, h * 0.38, Math.PI, Math.PI / 2, 'black'); arc(g, k, -h * 0.2, h * 0.38, Math.PI / 2, Math.PI / 2, 'black'); arc(g, k, -h * 0.2, h * 0.38, Math.PI * 1.5, Math.PI / 2, 'black');
    stencil(g, 'R-100', r, -h * 0.2, h * 0.1, { ang: Math.PI * 0.25 + Math.PI }); };
  P.tankL = (g, d) => { const { r, h } = tk(d); around(16, (a, c, s) => B(g, 0.025, h * 0.86, 0.02, 'silver', c * r * 1.005, 0, s * r * 1.005, -a)); arc(g, r * 1.008, 0, h * 0.86, -0.12, 0.24, 'navy'); stencil(g, 'R-200', r, h * 0.3, h * 0.05, { ang: Math.PI }); };
  P.tankXL = (g, d) => { const { r, h } = tk(d); band(g, r, 0, h * 0.34, 'navy'); stencil(g, 'G-400', r, 0, h * 0.16, { col: '#ffffff' }); for (const a of [1.2, -1.9]) { const o = B(g, 0.1, h * 0.8, 0.06, 'gun', Math.cos(a) * r * 1.02, 0, Math.sin(a) * r * 1.02); o.rotation.y = -a; } };
  P.tankXXL = (g, d) => { const { r, h, hh } = tk(d); C(g, r * 1.004, r * 1.004, h * 0.92, 'steel', 0, 0, 0, 40, true); for (let y = -hh + 0.5; y < hh - 0.3; y += 0.75) band(g, r, y, 0.03, 'gun'); stencil(g, 'G-1600', r, hh * 0.55, h * 0.06, {}); band(g, r, hh - h * 0.06, h * 0.03, 'black'); };
  P.tankXLL = (g, d) => { const { r, h, hh } = tk(d); C(g, r * 1.004, r * 1.004, h * 0.9, 'carbon', 0, 0, 0, 40, true); band(g, r, hh * 0.55, h * 0.04, 'white'); band(g, r, -hh * 0.55, h * 0.04, 'white'); stencil(g, 'G-800', r, 0, h * 0.12, { col: '#ffffff' }); };
  P.tankHS = (g, d) => { const { r, h, hh } = tk(d); band(g, r, 0, h * 0.12, 'frostW'); stencil(g, 'C-25 · LH₂', r, 0, h * 0.1, { col: '#2a4e8a', wide: 1.4 }); C(g, 0.03, 0.03, h * 0.3, 'steel', hh, r * 0.5, 0); C(g, 0.05, 0.05, 0.05, 'redAnod', hh + h * 0.15, r * 0.5, 0); };
  P.tankH = (g, d) => { const { r, h } = tk(d); const o = B(g, 0.12, h * 0.82, 0.07, 'foamPale', 0, 0, 0); onHull(o, r * 1.03, -Math.PI / 2); stencil(g, 'C-60', r, h * 0.25, h * 0.09, { col: '#5a2e10' }); for (const y of [-0.3, 0.05]) band(g, r, y * h, 0.025, 'frostW'); };
  P.tankHL = (g, d) => { const { r, h, hh } = tk(d); around(2, (a, c, s) => { const o = B(g, 0.22, h * 0.06, 0.12, 'gun', c * r * 1.03, hh * 0.6, s * r * 1.03); o.rotation.y = -a; const o2 = B(g, 0.22, h * 0.04, 0.12, 'gun', c * r * 1.03, -hh * 0.75, s * r * 1.03); o2.rotation.y = -a; });
    for (let i = 0; i < 5; i++) { const w = B(g, 0.14, 0.07, 0.12, 'foam', 0, -hh * 0.6 + i * h * 0.25, 0); onHull(w, r * 1.03, 0.6); } stencil(g, 'C-500', r, 0, h * 0.05, { col: '#4a240c', ang: Math.PI }); };
  P.xeTankS = (g, d) => { const { r, h } = tk(d); Tor(g, r * 0.62, 0.01, 'kapton', 0); stencil(g, 'Xe 0,6', r * 0.98, -h * 0.35, h * 0.1, { col: '#1d2433' }); };
  P.xeTank = (g, d) => { const { r, h, hh } = tk(d); around(4, (a, c, s) => Pipe(g, [c * r * 0.9, hh * 0.8, s * r * 0.9], [c * r * 0.9, -hh * 0.8, s * r * 0.9], 0.012, 'blueAnod'), 0.4); C(g, 0.06, 0.06, 0.12, 'blueAnod', hh - 0.08, r * 0.4, 0); };
  P.xeTankL = (g, d) => { const { r, h, hh } = tk(d); around(8, (a, c, s) => Pipe(g, [c * r * 0.97, hh * 0.85, s * r * 0.97], [Math.cos(a + 0.6) * r * 0.97, -hh * 0.85, Math.sin(a + 0.6) * r * 0.97], 0.015, 'silver')); lights(g, [[r, hh * 0.9, 0, 0.04], [-r, hh * 0.9, 0, 0.04]], 'glowB'); };
  P.bgzTank = (g, d) => { const { r, h, hh } = tk(d); C(g, r * 0.4, r * 0.4, h * 0.7, 'glowB', 0, 0, 0, 16); around(3, (a, c, s) => Tor(g, r * 0.42, 0.015, 'chrome', -hh * 0.5 + a / TAU * h * 0.9)); };
  P.oreTank = (g, d) => { const { r, h, hh } = tk(d); hatch(g, r * 1.01, h * 0.15, r * 0.3, 0); for (const y of [-0.38, 0.38]) band(g, r, y * h, 0.04, 'rust'); stencil(g, 'MINERAI', r, -h * 0.3, h * 0.08, { ang: Math.PI }); };
  P.oreTankL = (g, d) => { const { r, h, hh } = tk(d); C(g, r * 0.2, r * 0.6, h * 0.18, 'gun', -hh - h * 0.02); around(12, (a, c, s) => B(g, 0.05, h * 0.85, 0.06, 'rust', c * r * 1.01, 0, s * r * 1.01, -a)); stencil(g, 'MINERAI · 2,5', r, hh * 0.6, h * 0.06, {}); };
  P.oreTankS = (g, d) => { const { r, h } = tk(d); for (const s of [-1, 1]) { const hd = Tor(g, r * 0.18, 0.02, 'yellow', 0, s * r * 1.05, 0, true); hd.rotation.y = Math.PI / 2; } stencil(g, 'ORE-S', r, 0, h * 0.14, { ang: 0 }); };
  P.cryBin = (g, d) => { const { r, h } = tk(d); around(4, (a, c, s) => { const w = B(g, r * 0.35, h * 0.4, 0.03, 'crystal', c * r * 1.0, 0, s * r * 1.0); w.rotation.y = -a + Math.PI / 2; }); C(g, r * 0.3, r * 0.3, h * 0.6, 'glowP', 0, 0, 0, 6); };

  /* Propulseurs à poudre : segments, joints, nez et livrées distinctes. */
  P.srbS = (g, d) => { const { r, h, hh } = tk(d); for (const y of [-0.15, 0.15]) band(g, r, y * h, 0.05, 'dark'); stencil(g, 'PÉTARD', r, h * 0.02, h * 0.06, { col: '#b8352c', wide: 1.3 }); };
  P.srbL = (g, d) => { const { r, h, hh } = tk(d); C(g, r * 1.004, r * 1.004, h * 0.78, 'steel', h * 0.06, 0, 0, 32, true); for (let i = 1; i < 5; i++) band(g, r, -hh + h * (0.15 + i * 0.16), 0.06, 'gun'); arc(g, r * 1.01, hh * 0.5, h * 0.12, 0, Math.PI, 'black'); stencil(g, 'MARTEAU', r, -hh * 0.2, h * 0.04, { wide: 1.3 }); };
  P.srbRad = (g, d) => { band(g, d.w / 2, d.h * 0.25, d.h * 0.05, 'orange'); };
  P.srbRadL = (g, d) => { const r = d.w / 2, h = d.h; for (const y of [-0.25, 0, 0.25]) band(g, r, y * h, 0.05, 'gun'); band(g, r, h * 0.38, h * 0.04, 'black'); };
})();
