'use strict';
/* =====================================================================
   Rendu 3D (Three.js r128). Origine flottante : tout est placé
   relativement au vaisseau actif pour garder la précision du GPU.
   ===================================================================== */
const GFX = { ready: false };
(function () {
  const T = THREE;
  let R; // renderer
  const QL = () => G.quality === 'low' ? 0 : G.quality === 'ultra' ? 2 : 1; GFX.QL = QL;
  const LOG_V = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LOG_F = '#include <common>\n#include <logdepthbuf_pars_fragment>\n';

  /* ---------------- Bruit ---------------- */
  function hash3(x, y, z, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
  function vnoise(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const a = hash3(xi, yi, zi, s), b = hash3(xi + 1, yi, zi, s), c = hash3(xi, yi + 1, zi, s), d = hash3(xi + 1, yi + 1, zi, s);
    const e = hash3(xi, yi, zi + 1, s), f = hash3(xi + 1, yi, zi + 1, s), g = hash3(xi, yi + 1, zi + 1, s), h = hash3(xi + 1, yi + 1, zi + 1, s);
    return lerp(lerp(lerp(a, b, u), lerp(c, d, u), v), lerp(lerp(e, f, u), lerp(g, h, u), v), w);
  }
  function fbm(x, y, z, s, o) { let a = 0.5, f = 1, t = 0; for (let i = 0; i < o; i++) { t += a * vnoise(x * f, y * f, z * f, s + i * 17); f *= 2.03; a *= 0.5; } return t / (1 - Math.pow(0.5, o)); }
  GFX.fbm = fbm;

  /* ---------------- Couleurs de surface (partagées texture / terrain proche) ---------------- */
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  // v42 : monde glacé terraformé : la glace grisonne, les creux deviennent mers froides, puis toundra
  function tfIce(c, k, h, hm, n) { const lo = clamp((0.5 - h / hm) * 2.4 + n * 0.3 - 0.15, 0, 1); if (k >= 0.25) c = mix3(c, [c[0] * 0.8, c[1] * 0.84, c[2] * 0.86], k * 0.5); if (k >= 0.5) c = mix3(c, [70, 104, 128], lo * 0.8); if (k >= 0.75) c = mix3(c, [100, 122, 70], clamp(1 - lo * 1.4, 0, 1) * Math.min(0.9, (k - 0.5) * 2.2)); return c; }
  function surfColor(b, h, n, lat) {
    const id = b.id, hm = Math.max(1, b.hmax);
    if (id === 'terra') {
      if (h < 0) { const d = mix3([14, 48, 108], [36, 104, 166], clamp(1 + h / 900, 0, 1)); return h > -160 ? mix3(d, [52, 150, 170], (1 + h / 160) * 0.7) : d; }
      let c; if (h < 500) { c = mix3([40, 86, 34], [78, 118, 46], n); if (n > 0.62) c = mix3(c, [150, 128, 84], clamp((n - 0.62) * 4, 0, 0.8)); if (h < 60) c = mix3([150, 142, 104], c, h / 60); }
      else if (h < 1000) c = mix3([70, 100, 44], [118, 98, 68], (h - 500) / 500);
      else c = mix3([122, 104, 72], [150, 140, 130], clamp((h - 1000) / 600, 0, 1));
      if (Math.abs(lat) > 1.15 || h > 1500) c = mix3(c, [236, 242, 248], clamp((Math.abs(lat) - 1.15) * 6 + (h > 1500 ? 1 : 0), 0, 1));
      return c;
    }
    if (id === 'selene') return mix3([88, 88, 92], [182, 182, 188], clamp((h / hm) * 0.6 + n * 0.5, 0, 1));
    if (id === 'keron') return mix3([80, 66, 56], [150, 128, 110], clamp((h / hm) * 0.6 + n * 0.5, 0, 1));
    if (id === 'rubra') { let c = mix3([120, 46, 26], [212, 112, 62], clamp((h / hm) * 0.6 + n * 0.5, 0, 1)); const tk = b.tfk || 0; if (tk > 0) { c = mix3(c, [c[0] * 0.78, c[1] * 0.86, c[2] * 0.9], tk * 0.6); if (tk >= 0.75) c = mix3(c, [84, 104, 52], clamp((0.55 - h / hm) * 2.2 + n * 0.4 - 0.3, 0, 1) * (tk - 0.5) * 1.4); } if (Math.abs(lat) > 1.25) c = mix3(c, [240, 230, 225], clamp((Math.abs(lat) - 1.25) * 8, 0, 1)); return c; }
    if (id === 'vespera') return mix3([70, 36, 96], [176, 128, 214], clamp((h / hm) * 0.5 + n * 0.6, 0, 1));
    if (id === 'minara') return mix3([110, 185, 165], [225, 246, 238], clamp((h / hm) * 0.6 + n * 0.5, 0, 1));
    if (id === 'cendre') return mix3([55, 40, 34], [165, 130, 105], clamp((h / hm) * 0.6 + n * 0.5, 0, 1));
    if (id === 'eolys') return mix3([140, 145, 160], [238, 240, 246], clamp((h / hm) * 0.5 + n * 0.6, 0, 1));
    if (id === 'thalassa') { if (h < 0) return mix3([12, 55, 100], [40, 130, 170], clamp(1 + h / 900, 0, 1)); if (h < 15) return [200, 185, 140]; return mix3([70, 120, 70], [140, 120, 95], clamp(h / 1500 + n * 0.3, 0, 1)); }
    if (id === 'glacia') { let c = mix3([150, 185, 215], [244, 250, 255], clamp((h / hm) * 0.5 + n * 0.6, 0, 1)); return b.tfk ? tfIce(c, b.tfk, h, hm, n) : c; }
    if (id === 'nevee') { let c = mix3([200, 214, 226], [252, 253, 255], clamp((h / hm) * 0.5 + n * 0.6, 0, 1)); const st = Math.sin(lat * 9 + h * 0.004); if (st > 0.86) c = mix3(c, [120, 150, 175], (st - 0.86) * 5); return b.tfk ? tfIce(c, b.tfk, h, hm, n) : c; }
    if (id === 'nyx') { let c = mix3([110, 62, 50], [214, 170, 150], clamp((h / hm) * 0.6 + n * 0.5, 0, 1)); if (h > hm * 0.7) c = mix3(c, [238, 232, 226], clamp((h / hm - 0.7) * 4, 0, 1)); return c; }
    if (id === 'erebe') { let c = mix3([92, 90, 88], [176, 172, 166], clamp((h / hm) * 0.6 + n * 0.5, 0, 1)); if (Math.abs(lat) > 1.2) c = mix3(c, [60, 52, 50], clamp((Math.abs(lat) - 1.2) * 6, 0, 1)); return c; }
    // astres sans palette dédiée (v23+) : teinte propre à chaque monde, océans, calottes polaires
    if (b.col) { const C = b.col; if (b.sea && h < 0) return mix3([14, 50, 96], [38, 112, 160], clamp(1 + h / 900, 0, 1));
      if (b.sea && h < 14) return [196, 182, 136];
      let c = mix3(C.map(x => x * 0.42), C.map(x => x + (255 - x) * 0.3), clamp((h / hm) * 0.55 + n * 0.55, 0, 1));
      if (id === 'eden' && h < hm * 0.45) c = mix3(c, [58, 128, 64], 0.55 * clamp(1 - h / (hm * 0.45), 0, 1));
      if (id === 'nacre' && n > 0.62) c = mix3(c, [200, 170, 255], (n - 0.62) * 2);
      if (b.atmo && (b.sea || id === 'eden') && Math.abs(lat) > 1.2) c = mix3(c, [238, 244, 250], clamp((Math.abs(lat) - 1.2) * 7, 0, 1));
      return c; }
    return [128, 128, 128];
  }
  GFX.surfColor = surfColor;
  GFX.mat = n => mat(n);
  function texSize(b) { const q = QL() > 0; return b.id === 'terra' || (b.type === 'gas' && QL() > 1) ? (q ? [1024, 512] : [512, 256]) : (q ? [512, 256] : [256, 128]); }
  const texCache = {};
  function planetTexture(b) {
    if (texCache[b.id]) return texCache[b.id];
    const [W, H] = texSize(b), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), img = c.createImageData(W, H), D = img.data;
    const s = b.seed || 1; let craters = []; const solid = b.type !== 'star' && b.type !== 'gas', HB = solid ? new Uint8ClampedArray(W * H) : null, RG = solid && b.sea ? new Uint8ClampedArray(W * H) : null, NL = b.id === 'terra' ? c.createImageData(W, H) : null, hs = Math.max(1500, b.hmax || 0) * 2.2;
    if (airless(b) || b.id === 'rubra') for (let i = 0; i < 70; i++) { const a = hash3(i, 1, 2, s) * TAU, z = hash3(i, 3, 4, s) * 2 - 1, rr = Math.sqrt(1 - z * z); craters.push([rr * Math.cos(a), rr * Math.sin(a), z, 0.02 + Math.pow(hash3(i, 5, 6, s), 3) * 0.16]); }
    for (let j = 0; j < H; j++) {
      const lat = Math.PI / 2 - Math.PI * (j + 0.5) / H, cl = Math.cos(lat), sl = Math.sin(lat);
      for (let i = 0; i < W; i++) {
        const th = TAU * (i + 0.5) / W + Math.PI, px = cl * Math.cos(th), py = cl * Math.sin(th), pz = sl, k = (j * W + i) * 4;
        let col;
        if (b.type === 'star') { const n = fbm(px * 6, py * 6, pz * 6, s, 4); col = b.col[2] > b.col[0] ? mix3([110, 150, 255], [235, 245, 255], n) : mix3([255, 150, 40], [255, 240, 190], n); }
        else if (b.type === 'gas') {
          const wx = fbm(px * 5 + 3, py * 5, pz * 5, s + 3, 4) - 0.5, n = fbm(px * 3 + wx * 1.5, py * 3, pz * 3 + wx, s, 5), fine = Math.sin(lat * 70 + n * 9 + wx * 6) * 0.5 + 0.5;
          const band = clamp((Math.sin(lat * 18 + n * 3.5 + wx * 2.2) * 0.5 + 0.5) * 0.82 + fine * 0.18, 0, 1);
          const C = b.col, dk = b.id === 'jovis' ? [150, 110, 70] : C.map(c => c * 0.62), lt = b.id === 'jovis' ? [236, 214, 176] : C.map(c => c + (255 - c) * 0.45);
          col = mix3(dk, lt, band); for (let q = 0; q < 6; q++) { const sl2 = (hash3(q, 2, 3, s) - 0.5) * 1.6, st = hash3(q, 4, 5, s) * TAU, sr2 = 0.03 + hash3(q, 6, 7, s) * 0.05, dd = Math.hypot((lat - sl2) * 2.2, angDiff(th, st) * Math.cos(sl2)); if (dd < sr2) { const k2 = 1 - dd / sr2, sw = Math.sin(dd / sr2 * 9 + n * 4) * 0.5 + 0.5; col = mix3(col, q % 2 ? lt : dk.map(x => x * 0.85), k2 * (0.55 + 0.35 * sw)); } } if (b.id === 'jovis') { const spot = Math.hypot(lat + 0.35, angDiff(th, 2.2) * 0.5); if (spot < 0.12) col = mix3(col, [200, 90, 60], 1 - spot / 0.12); }
        } else {
          const n = fbm(px * 2.2, py * 2.2, pz * 2.2, s, 5), w = Math.exp(-((lat / 0.08) ** 2));
          let h = w * terrainRaw(b, th) + (1 - w) * ((n - 0.5) * 2 * Math.max(1, b.hmax) * 1.6 + (b.sea ? -250 : b.hmax * 0.3));
          for (const [cx, cy, cz, cr] of craters) { const d = Math.acos(clamp(px * cx + py * cy + pz * cz, -1, 1)); if (d < cr * 1.25) { const q = d / cr; h += q < 1 ? -b.hmax * 0.5 * (1 - q * q) : b.hmax * 0.4 * (1.25 - q) * 4; } }
          col = surfColor(b, h, fbm(px * 9, py * 9, pz * 9, s + 5, 3), lat);
          const pi = j * W + i, wet = b.sea && h < 0; HB[pi] = wet ? 128 : clamp(128 + h / hs * 127, 0, 255); if (RG) RG[pi] = wet ? 60 : 235;
          if (NL && !wet && Math.abs(lat) < 1.1) { const cn = fbm(px * 14, py * 14, pz * 14, s + 21, 3), dot = hash3(i, j, 7, s); const coast = h < (b.hmax || 4000) * 0.25 ? 1 : 0.35;
            if (cn > 0.58 && dot < (cn - 0.58) * 1.4 * coast) { const q = (j * W + i) * 4, v = 150 + dot * 400; NL.data[q] = 255; NL.data[q + 1] = Math.min(255, v * 0.72); NL.data[q + 2] = Math.min(255, v * 0.35); NL.data[q + 3] = 255; } }
          if (b.id === 'glacia') { const cr = Math.abs(fbm(px * 4, py * 4, pz * 4, s + 9, 4) - 0.5); if (cr < 0.02) col = mix3(col, [150, 110, 95], 0.38 * (1 - cr / 0.02)); }
        }
        D[k] = col[0]; D[k + 1] = col[1]; D[k + 2] = col[2]; D[k + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; texCache[b.id] = t;
    const gray = (A, fn) => { const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x2 = c2.getContext('2d'), im = x2.createImageData(W, H); for (let k = 0; k < W * H; k++) { const v = A[k]; im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = v; im.data[k * 4 + 3] = 255; } x2.putImageData(im, 0, 0); return new T.CanvasTexture(c2); };
    if (HB) { texCache[b.id + ':bump'] = gray(HB); texCache[b.id + ':bumpS'] = hs * 2.5; } if (RG) texCache[b.id + ':rough'] = gray(RG);
    if (NL) { const c3 = document.createElement('canvas'); c3.width = W; c3.height = H; c3.getContext('2d').putImageData(NL, 0, 0); const nt = new T.CanvasTexture(c3); nt.encoding = T.sRGBEncoding; texCache[b.id + ':night'] = nt; }
    return t;
  }
  /* Relief, océans brillants et lumières des villes (côté nuit uniquement). */
  const _sv = new T.Vector3(), _sp = new T.Vector3();
  function planetDetail(sph, m, b) { if (!QL()) return; const bump = texCache[b.id + ':bump'], rough = texCache[b.id + ':rough'], night = texCache[b.id + ':night'];
    if (bump) { m.bumpMap = bump; m.bumpScale = texCache[b.id + ':bumpS']; }
    if (rough) { m.roughnessMap = rough; m.roughness = 1; m.metalness = 0; }
    if (night) { m.emissiveMap = night; m.emissive = new T.Color(1, 0.9, 0.75); m.emissiveIntensity = 1.3; const U2 = { value: new T.Vector3(1, 0, 0) }; let light;
      m.onBeforeCompile = sh => { sh.uniforms.uSunN = U2; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.02, -0.22, dot(normalize(vNormal), uSunN));'); };
      sph.onBeforeRender = (rd, scene, cam) => { if (light === undefined) { light = null; scene.traverse(o => { if (!light && (o.isDirectionalLight || o.isPointLight)) light = o; }); }
        sph.getWorldPosition(_sp); const sg = sph.userData.sunG; if (sg) { sg.getWorldPosition(_sv); _sv.sub(_sp); } else if (light && light.isDirectionalLight) { _sv.copy(light.position).sub(light.target.position); } else if (light) { light.getWorldPosition(_sv); _sv.sub(_sp); } else _sv.set(1, 0, 0);
        U2.value.copy(_sv).normalize().transformDirection(cam.matrixWorldInverse); }; }
    m.needsUpdate = true; }
  function cloudTexture() {
    if (texCache.clouds) return texCache.clouds; const W = QL() > 0 ? 1024 : 512, H = W / 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), img = c.createImageData(W, H), D = img.data;
    for (let j = 0; j < H; j++) { const lat = Math.PI / 2 - Math.PI * (j + 0.5) / H, cl = Math.cos(lat), sl = Math.sin(lat);
      for (let i = 0; i < W; i++) { const th = TAU * (i + 0.5) / W, px = cl * Math.cos(th), py = cl * Math.sin(th), wq = fbm(px * 4, py * 4, sl * 4, 78, 3) - 0.5, n = fbm(px * 3 + 9 + wq * 1.4, py * 3 + wq, sl * 5, 77, 6), band = 0.85 + 0.25 * Math.cos(lat * 6), a = clamp((n * band - 0.45) * 3.4, 0, 1) * (0.75 + 0.25 * fbm(px * 22, py * 22, sl * 22, 79, 2)), k = (j * W + i) * 4; D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = a * 235; } }
    c.putImageData(img, 0, 0); const t = new T.CanvasTexture(cv); texCache.clouds = t; return t;
  }
  function glowTexture(inner, outer) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.5)')); g.addColorStop(1, outer); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return new T.CanvasTexture(cv); }
  GFX.planetTexture = planetTexture;
  /* Cache des planètes sur l'appareil (v49) : le calcul des 33 astres ne se fait qu'à la première ouverture.
     Clé = empreinte de l'astre + taille + version du calcul : tout changement (terraformation, qualité) régénère l'image. */
  const TEXV = 1, texKey = b => { const o = {}; for (const k of Object.keys(b).sort()) { const v = b[k]; if (v == null || typeof v === 'function' || (typeof v === 'object' && !Array.isArray(v))) continue; if (/^(x|y|z|vx|vy|name|desc|mass|xp)$/.test(k)) continue; o[k] = v; } const s = JSON.stringify(o); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return TEXV + ':' + b.id + ':' + texSize(b).join('x') + ':' + (h >>> 0).toString(36); };
  const TXP = [['', 'c'], [':bump', 'b'], [':rough', 'r'], [':night', 'n']], txLoaded = {};
  let txDB = null;
  const txOpen = () => txDB || (txDB = new Promise(res => { let done = false; const end = v => { if (!done) { done = true; res(v); } }; setTimeout(() => end(null), 1800); try { const q = indexedDB.open('astra-tex', 1); q.onupgradeneeded = () => q.result.createObjectStore('t', { keyPath: 'id' }); q.onsuccess = () => end(q.result); q.onerror = q.onblocked = () => end(null); } catch (e) { end(null); } }));
  const txImg = async buf => { const bl = new Blob([buf], { type: 'image/png' }); if (window.createImageBitmap) { try { return await createImageBitmap(bl); } catch (e) { } } const u = URL.createObjectURL(bl); try { const im = new Image(); im.src = u; await im.decode(); return im; } finally { URL.revokeObjectURL(u); } };
  GFX.texPreload = async function (ids, onStep) { const db = await txOpen(); if (!db) return 0; let L = []; try { L = await new Promise((res, rej) => { const q = db.transaction('t').objectStore('t').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); setTimeout(() => rej(new Error('délai')), 4000); }); } catch (e) { return 0; }
    const M = new Map(L.map(e => [e.id, e])); let n = 0; await Promise.all(ids.map(async id => { const b = BODIES[id], e = M.get(id); if (!b || !e || texCache[id] || e.key !== texKey(b)) return; try { const P = {}; for (const [sx, k] of TXP) if (e[k]) { const im = await txImg(e[k]), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d').drawImage(im, 0, 0); if (im.close) im.close(); P[sx] = new T.CanvasTexture(cv); } if (!P['']) return; P[''].encoding = T.sRGBEncoding; P[''].anisotropy = 4; if (P[':night']) P[':night'].encoding = T.sRGBEncoding; for (const sx in P) texCache[id + sx] = P[sx]; if (e.hs) texCache[id + ':bumpS'] = e.hs; txLoaded[id] = e.key; n++; if (onStep) onStep(n); } catch (x) { } })); return n; };
  GFX.texHas = id => !!texCache[id];
  GFX.texStore = async function (ids) { const db = await txOpen(); if (!db) return 0; let n = 0; const png = cv => new Promise(r => { try { cv.toBlob(b => b ? b.arrayBuffer().then(r, () => r(null)) : r(null), 'image/png'); } catch (e) { r(null); } });
    for (const id of ids) { const b = BODIES[id], t = texCache[id]; if (!b || !t) continue; const key = texKey(b); if (txLoaded[id] === key) continue; const e = { id, key, hs: texCache[id + ':bumpS'] || 0 }; for (const [sx, k] of TXP) { const q = texCache[id + sx]; if (q) { const buf = await png(q.image); if (buf) e[k] = buf; } } if (!e.c) continue;
      const ok = await new Promise(r => { try { const tr = db.transaction('t', 'readwrite'); tr.objectStore('t').put(e); tr.oncomplete = () => r(true); tr.onerror = tr.onabort = () => r(false); } catch (x) { r(false); } }); if (!ok) return n; txLoaded[id] = key; n++; await new Promise(r => setTimeout(r, 60)); } return n; };

  /* ---------------- Matériaux ---------------- */
  const M = {};
  function mat(name) {
    if (M[name]) return M[name]; const S = (o) => new T.MeshStandardMaterial(o);
    const defs = {
      white: { color: 0xd0d5dd, metalness: 0.05, roughness: 0.5, cc: 0.45 }, silver: { color: 0xc4cad4, metalness: 0.35, roughness: 0.32 },
      dark: { color: 0x3a3f48, metalness: 0.3, roughness: 0.42 }, black: { color: 0x1d2025, metalness: 0.2, roughness: 0.6 },
      orange: { color: 0xf27a2e, metalness: 0.05, roughness: 0.45, cc: 0.6 }, navy: { color: 0x1b2a4e, metalness: 0.15, roughness: 0.45, cc: 0.6 },
      gold: { color: 0xe8b84e, metalness: 0.85, roughness: 0.32 }, glass: { color: 0x0e1c38, metalness: 0.2, roughness: 0.04, cc: 1, envMapIntensity: 1.6, emissive: 0x0a1a30 },
      red: { color: 0xc23c32, metalness: 0.05, roughness: 0.5, cc: 0.5 }, yellow: { color: 0xf2c230, metalness: 0.2, roughness: 0.5 },
      foam: { color: 0xd2772f, metalness: 0.0, roughness: 0.92 }, frost: { color: 0x9fd8ff, metalness: 0.1, roughness: 0.2, emissive: 0x1a5a8a, transparent: true, opacity: 0.85 },
      comp: { color: 0x2b2e33, metalness: 0.25, roughness: 0.55 }, sailF: { color: 0xe9edf2, metalness: 0.85, roughness: 0.18, side: T.DoubleSide },
      hazard: { color: 0xffffff, metalness: 0.2, roughness: 0.55 }, heat: { color: 0x4a3322, metalness: 0.05, roughness: 0.95 }, cell: { color: 0xffffff, metalness: 0.35, roughness: 0.18, cc: 1, envMapIntensity: 1.2, emissive: 0x050a1e },
      copper: { color: 0xd08548, metalness: 0.4, roughness: 0.35 }, green: { color: 0x67c96a, metalness: 0.1, roughness: 0.6 },
      greenGlass: { color: 0x9fe6b0, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.45 },
      mylar: { color: 0xe0ac44, metalness: 0.9, roughness: 0.3 }, tile: { color: 0x2a2c30, metalness: 0, roughness: 0.9 }, glow: { color: 0x7fd4ff, metalness: 0, roughness: 0.4, emissive: 0x3aa8ff },
      concrete: { color: 0x8e9299, metalness: 0.0, roughness: 0.92 }, concreteDark: { color: 0x5c6068, metalness: 0, roughness: 0.95 },
      building: { color: 0xd7dbe2, metalness: 0.1, roughness: 0.7 }, steelRed: { color: 0xc04a32, metalness: 0.3, roughness: 0.5 },
      tree: { color: 0x2f6a35, roughness: 0.9 }, suit: { color: 0xf2f4f7, metalness: 0.05, roughness: 0.7 }, visor: { color: 0xe0ae45, metalness: 0.5, roughness: 0.1 },
      nuke: { color: 0x58d68d, metalness: 0.3, roughness: 0.4, emissive: 0x0b3a1c },
      bell: { color: 0xffffff, metalness: 0.8, roughness: 0.34 },
    };
    const o = defs[name]; if (PANEL_MATS[name]) { const tx = panelTex(); o.map = tx.map; o.bumpMap = tx.bump; o.bumpScale = PANEL_MATS[name]; o.roughnessMap = tx.rough; }
    if (name === 'hazard') { o.map = hazardTex(); }
    if (name === 'gold' || name === 'mylar') { const f = foilTex(); o.map = f.map; o.bumpMap = f.bump; o.bumpScale = 0.025; o.roughnessMap = f.rough; }
    if (name === 'cell') { const c = cellTex(); o.map = c.map; o.bumpMap = c.bump; o.bumpScale = 0.004; o.metalnessMap = c.metal; }
    if (name === 'bell') { const c = bellTex(); o.map = c.map; o.bumpMap = c.bump; o.bumpScale = 0.01; }
    const cc = o.cc; delete o.cc; if (cc && QL() > 0) { o.clearcoat = cc; o.clearcoatRoughness = 0.22; M[name] = new T.MeshPhysicalMaterial(o); return M[name]; }
    if (name === 'foam') { const f = foamTex(); o.map = f; o.bumpMap = f; o.bumpScale = 0.02; }
    M[name] = S(o); return M[name];
  }
  /* Isolant multicouche doré, froissé (sondes, étages de transfert). */
  let _foil = null;
  function foilTex() { if (_foil) return _foil; const N = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, cm = mk(), cb = mk(), cr = mk(), a = cm.getContext('2d'), b = cb.getContext('2d'), r = cr.getContext('2d');
    a.fillStyle = '#d8d8d8'; a.fillRect(0, 0, N, N); b.fillStyle = '#808080'; b.fillRect(0, 0, N, N); r.fillStyle = '#5a5a5a'; r.fillRect(0, 0, N, N);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { const x = rnd() * N, y = rnd() * N, s = 10 + rnd() * 46, v = rnd(); const pts = []; for (let k = 0; k < 5; k++) { const an = k / 5 * 6.283 + rnd(); pts.push([x + Math.cos(an) * s * (0.5 + rnd()), y + Math.sin(an) * s * (0.5 + rnd())]); }
      const path = c => { c.beginPath(); pts.forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
      const g = 175 + v * 80 | 0; a.fillStyle = `rgba(${g},${g},${g},0.55)`; path(a); const h = 60 + v * 140 | 0; b.fillStyle = `rgba(${h},${h},${h},0.6)`; path(b); const q = 40 + (1 - v) * 90 | 0; r.fillStyle = `rgba(${q},${q},${q},0.6)`; path(r); }
    for (let i = 0; i < 160; i++) { const x = rnd() * N, y = rnd() * N, l = 20 + rnd() * 80, an = rnd() * 6.283; b.strokeStyle = rnd() > 0.5 ? 'rgba(230,230,230,.7)' : 'rgba(30,30,30,.6)'; b.lineWidth = 1 + rnd() * 1.5; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); b.stroke(); }
    a.strokeStyle = 'rgba(90,70,30,.5)'; a.lineWidth = 3; for (let k = 0; k <= 4; k++) { a.beginPath(); a.moveTo(0, k * N / 4); a.lineTo(N, k * N / 4); a.stroke(); }
    const T3 = c => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }; const map = T3(cm); map.encoding = T.sRGBEncoding; _foil = { map, bump: T3(cb), rough: T3(cr) }; return _foil; }
  /* Cellules solaires : grille de cellules bleu nuit, bus argentés, joints blancs. */
  let _cell = null;
  function cellTex() { if (_cell) return _cell; const N = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, cm = mk(), cb = mk(), cmt = mk(), a = cm.getContext('2d'), b = cb.getContext('2d'), m = cmt.getContext('2d');
    a.fillStyle = '#8d96a6'; a.fillRect(0, 0, N, N); b.fillStyle = '#606060'; b.fillRect(0, 0, N, N); m.fillStyle = '#e0e0e0'; m.fillRect(0, 0, N, N); const n = 8, c = N / n, g = 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i * c + g, y = j * c + g, w = c - 2 * g; const gr = a.createLinearGradient(x, y, x + w, y + w); gr.addColorStop(0, '#13265e'); gr.addColorStop(0.5, '#1d3a86'); gr.addColorStop(1, '#0f1f4c'); a.fillStyle = gr;
      a.beginPath(); a.moveTo(x + 6, y); a.lineTo(x + w - 6, y); a.lineTo(x + w, y + 6); a.lineTo(x + w, y + w - 6); a.lineTo(x + w - 6, y + w); a.lineTo(x + 6, y + w); a.lineTo(x, y + w - 6); a.lineTo(x, y + 6); a.closePath(); a.fill();
      b.fillStyle = '#8a8a8a'; b.fillRect(x, y, w, w); m.fillStyle = '#3a3a3a'; m.fillRect(x, y, w, w);
      a.fillStyle = 'rgba(200,210,225,.85)'; for (const f of [0.33, 0.66]) a.fillRect(x + w * f - 1.5, y, 3, w); a.fillStyle = 'rgba(170,185,210,.25)'; for (let k = 4; k < w; k += 5) a.fillRect(x, y + k, w, 1);
      m.fillStyle = '#f0f0f0'; for (const f of [0.33, 0.66]) m.fillRect(x + w * f - 1.5, y, 3, w); }
    const T3 = c2 => { const t = new T.CanvasTexture(c2); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1.5); t.anisotropy = 8; return t; }; const map = T3(cm); map.encoding = T.sRGBEncoding; _cell = { map, bump: T3(cb), metal: T3(cmt) }; return _cell; }
  /* Tuyère : acier bleui par la chaleur près du col, tubes de refroidissement en relief. */
  let _bell = null;
  function bellTex() { if (_bell) return _bell; const W2 = 512, H2 = 256, mk = () => { const c = document.createElement('canvas'); c.width = W2; c.height = H2; return c; }, cm = mk(), cb = mk(), a = cm.getContext('2d'), b = cb.getContext('2d');
    const gr = a.createLinearGradient(0, 0, 0, H2); gr.addColorStop(0, '#2c2e33'); gr.addColorStop(0.45, '#3b3d43'); gr.addColorStop(0.7, '#5b4a6e'); gr.addColorStop(0.84, '#8a6a3c'); gr.addColorStop(0.95, '#c39a58'); gr.addColorStop(1, '#a88450'); a.fillStyle = gr; a.fillRect(0, 0, W2, H2);
    b.fillStyle = '#808080'; b.fillRect(0, 0, W2, H2); for (let x = 0; x < W2; x += 4) { b.fillStyle = '#b8b8b8'; b.fillRect(x, 0, 2, H2); b.fillStyle = '#505050'; b.fillRect(x + 2, 0, 1, H2); a.fillStyle = 'rgba(255,255,255,.05)'; a.fillRect(x, 0, 1, H2); }
    for (let i = 0; i < 400; i++) { a.fillStyle = `rgba(20,16,12,${Math.random() * 0.12})`; a.fillRect(Math.random() * W2, H2 * 0.5 + Math.random() * H2 * 0.5, 2 + Math.random() * 6, 1 + Math.random() * 3); }
    for (const yb of [0.32, 0.62]) { b.fillStyle = '#d0d0d0'; b.fillRect(0, yb * H2, W2, 3); a.fillStyle = 'rgba(200,200,210,.4)'; a.fillRect(0, yb * H2, W2, 2); }
    const map = new T.CanvasTexture(cm); map.encoding = T.sRGBEncoding; map.anisotropy = 4; _bell = { map, bump: new T.CanvasTexture(cb) }; return _bell; }
  /* Fini des pièces : panneaux, soudures et rivets (texture partagée, aussi en relief). */
  const PANEL_MATS = { white: 0.012, silver: 0.01, dark: 0.008, navy: 0.006, orange: 0.006 };
  let _panel = null;
  function panelTex() {
    if (_panel) return _panel; const N = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
    const cm = mk(), cb = mk(), cr = mk(), a = cm.getContext('2d'), b = cb.getContext('2d'), r = cr.getContext('2d');
    a.fillStyle = '#fff'; a.fillRect(0, 0, N, N); b.fillStyle = '#808080'; b.fillRect(0, 0, N, N); r.fillStyle = '#9a9a9a'; r.fillRect(0, 0, N, N);
    // grain léger
    for (let i = 0; i < 2600; i++) { const x = Math.random() * N, y = Math.random() * N, v = 236 + Math.random() * 19 | 0; a.fillStyle = `rgb(${v},${v},${v})`; a.fillRect(x, y, 2, 2); r.fillStyle = `rgb(${120 + Math.random() * 80 | 0},0,0)`; r.fillStyle = '#' + (140 + Math.random() * 70 | 0).toString(16).repeat(3); r.fillRect(x, y, 3, 3); }
    // panneaux : 8 colonnes, 2 rangées
    const cols = 8, rows = 2;
    for (let i = 0; i <= cols; i++) { const x = i * N / cols; a.fillStyle = 'rgba(120,128,140,0.55)'; a.fillRect(x - 1, 0, 2, N); b.fillStyle = '#585858'; b.fillRect(x - 1.5, 0, 3, N); r.fillStyle = '#c8c8c8'; r.fillRect(x - 1, 0, 2, N); }
    for (let j = 0; j <= rows; j++) { const y = j * N / rows; a.fillStyle = 'rgba(110,118,130,0.6)'; a.fillRect(0, y - 2, N, 4); b.fillStyle = '#505050'; b.fillRect(0, y - 3, N, 6); b.fillStyle = '#a8a8a8'; b.fillRect(0, y + 3, N, 2); }
    // rivets le long des soudures
    for (let i = 0; i <= cols; i++) for (let y = 6; y < N; y += 14) { const x = i * N / cols; for (const dx of [-6, 6]) { a.fillStyle = 'rgba(150,156,166,0.8)'; a.beginPath(); a.arc(x + dx, y, 1.6, 0, 7); a.fill(); b.fillStyle = '#c0c0c0'; b.beginPath(); b.arc(x + dx, y, 2, 0, 7); b.fill(); } }
    for (let j = 0; j <= rows; j++) for (let x = 5; x < N; x += 12) { const y = j * N / rows; for (const dy of [-8, 8]) { b.fillStyle = '#c4c4c4'; b.beginPath(); b.arc(x, y + dy, 1.8, 0, 7); b.fill(); a.fillStyle = 'rgba(150,156,166,0.75)'; a.beginPath(); a.arc(x, y + dy, 1.4, 0, 7); a.fill(); } }
    // nuances par panneau et traînées légères (pièce vécue, pas du plastique)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const v = Math.random(); a.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.12})` : `rgba(80,86,100,${(0.5 - v) * 0.1})`; a.fillRect(i * N / cols + 2, j * N / rows + 3, N / cols - 4, N / rows - 6); }
    for (let i = 0; i < 70; i++) { const x = Math.random() * N, y = Math.random() * N, l = 30 + Math.random() * 140; const g = a.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, 'rgba(70,64,58,0.08)'); g.addColorStop(1, 'rgba(70,64,58,0)'); a.fillStyle = g; a.fillRect(x, y, 1 + Math.random() * 3, l); }
    // trappes de service
    for (let k = 0; k < 3; k++) { const x = (k * 3 + 1.2) * N / cols, y = (k % 2 ? 0.66 : 0.18) * N, w = 34, h = 22; a.strokeStyle = 'rgba(110,118,130,0.7)'; a.lineWidth = 2; a.strokeRect(x, y, w, h); b.strokeStyle = '#5a5a5a'; b.lineWidth = 2.5; b.strokeRect(x, y, w, h); }
    const T3 = c => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
    const map = T3(cm); map.encoding = T.sRGBEncoding; _panel = { map, bump: T3(cb), rough: T3(cr) }; return _panel; }
  function foamTex() { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 5000; i++) { const v = 190 + Math.random() * 65 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(Math.random() * N, Math.random() * N, 1 + Math.random() * 2.5, 0, 7); x.fill(); }
    for (let j = 1; j < 4; j++) { x.fillStyle = 'rgba(120,120,120,0.5)'; x.fillRect(0, j * N / 4 - 1, N, 2); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 2); return t; }
  function hazardTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#f2c230'; x.fillRect(0, 0, 256, 32);
    x.fillStyle = '#23262c'; for (let i = -2; i < 18; i++) { x.beginPath(); x.moveTo(i * 16, 32); x.lineTo(i * 16 + 8, 32); x.lineTo(i * 16 + 24, 0); x.lineTo(i * 16 + 16, 0); x.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.repeat.set(3, 1); t.encoding = T.sRGBEncoding; return t; }
  /* Décalque « ASTRA » avec drapeau, posé sur la courbure d'un réservoir. */
  let _decal = null;
  function decalTex() { if (_decal) return _decal; const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#ff8a3d'; x.fillRect(48, 20, 32, 70); x.fillStyle = '#fff'; x.fillRect(48, 44, 32, 22); x.fillStyle = '#1f2f55'; x.beginPath(); x.arc(64, 55, 8, 0, 7); x.fill();
    x.save(); x.translate(64, 300); x.rotate(-Math.PI / 2); x.fillStyle = '#1f2f55'; x.font = 'bold 54px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ASTRA', 0, 0); x.restore();
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; _decal = t; return t; }
  function decal(r, h, y, ang) { const m = new T.MeshStandardMaterial({ map: decalTex(), transparent: true, roughness: 0.45, metalness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const arc = Math.min(1.0, 0.9 * h / r * 0.25); const o = new T.Mesh(new T.CylinderGeometry(r * 1.004, r * 1.004, h, 12, 1, true, ang - arc / 2, arc), m); o.position.y = y; return o; }
  /* Couronne de boulons */
  function boltRing(r, y, n, sz) { const g = new T.Group(), geo = new T.CylinderGeometry(sz, sz, sz * 1.2, 6); geo.rotateZ(Math.PI / 2); const m = mat('silver');
    for (let i = 0; i < n; i++) { const a = i / n * TAU, o = new T.Mesh(geo, m); o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.rotation.y = -a; g.add(o); } return g; }
  const SUITS = [0xff8a3d, 0x57c7ff, 0x7dd87d, 0xd889ff, 0xffd34d, 0xff6b8a];

  /* ---------------- Géométries de pièces ---------------- */
  const SEG = 28;
  const V2 = (x, y) => new T.Vector2(x, y);
  function lathe(pts, seg) { return new T.LatheGeometry(pts.map(p => V2(Math.max(0.0001, p[0]), p[1])), seg || SEG); }
  function cyl(rt, rb, h, m, y, seg, open) { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || SEG, 1, !!open), mat(m)); o.position.y = y || 0; return o; }
  function box(w, h, d, m, x, y, z) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat(m)); o.position.set(x || 0, y || 0, z || 0); return o; }
  function sph(r, m, x, y, z) { const o = new T.Mesh(new T.SphereGeometry(r, 18, 12), mat(m)); o.position.set(x || 0, y || 0, z || 0); return o; }
  /* Pièce de pile : origine au centre, axe +Y vers le nez. */
  function bayPose(B) { for (const D of B.doors) { D.hg.rotation.x = -B.t * 1.55; } }
  function bayAnim(o) { o.traverse(q => { const B = q.userData.bay; if (!B || !B.inst || B.inst.open === undefined) return; const tg = B.inst.open ? 1 : 0; if (Math.abs(B.t - tg) < 1e-3) return; B.t += clamp(tg - B.t, -0.03, 0.03); bayPose(B); }); }
  function buildStackPart(d, inst) {
    const g = new T.Group(), w = d.w, r = w / 2, h = d.h, hh = h / 2;
    switch (d.shape) {
      case 'capsule': {
        const yb = -hh + h * 0.1, yt = hh - h * 0.09, rb = r * 0.985, rt = r * 0.44, S = Math.atan2(rb - rt, yt - yb), rAt = y => rb + (rt - rb) * clamp((y - yb) / (yt - yb), 0, 1);
        g.add(new T.Mesh(lathe([[0, -hh], [r * 0.96, -hh], [r, -hh + h * 0.05], [rb, yb], [rt, yt], [r * 0.4, hh - h * 0.04], [r * 0.37, hh], [0, hh]], 40), mat('white')));
        g.add(new T.Mesh(lathe([[0, -hh - h * 0.035], [r * 0.8, -hh - h * 0.028], [r * 1.008, -hh + h * 0.012], [r * 1.008, -hh + h * 0.055], [0, -hh + h * 0.055]], 40), mat('heat')));
        g.add(cyl(r * 1.012, r * 1.012, h * 0.012, 'silver', -hh + h * 0.06, 40));
        const yB = hh - h * 0.22; g.add(cyl(rAt(yB + h * 0.03) * 1.012, rAt(yB - h * 0.03) * 1.012, h * 0.06, 'orange', yB, 40));
        g.add(cyl(r * 0.36, r * 0.38, h * 0.05, 'dark', hh - h * 0.015, 32)); g.add(boltRing(r * 0.37, hh - h * 0.035, 14, Math.min(0.02, r * 0.03)));
        const onCone = (o, a, y, lift) => { const rr = rAt(y) + (lift || 0.004), n = new T.Vector3(Math.cos(a) * Math.cos(S), Math.sin(S), Math.sin(a) * Math.cos(S)); o.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); o.lookAt(o.position.clone().add(n)); return o; };
        const nw = Math.min(3, d.crew || 1), yw = h * 0.04, rw = r * 0.12;
        for (let k = 0; k < nw; k++) { const a = -Math.PI / 2 + (k - (nw - 1) / 2) * 0.62; g.add(onCone(new T.Mesh(new T.CircleGeometry(rw, 24), mat('glass')), a, yw, 0.006)); }
        // écoutille avec cadre et poignée
        const ht = onCone(new T.Group(), Math.PI / 2, -h * 0.05, 0.006); const hp = new T.Mesh(new T.CircleGeometry(r * 0.2, 28), mat('silver')); ht.add(hp);
        const hf = new T.Mesh(new T.TorusGeometry(r * 0.2, r * 0.018, 6, 28), mat('dark')); ht.add(hf); const hd = box(r * 0.14, r * 0.025, r * 0.03, 'dark', 0, 0, r * 0.015); ht.add(hd); const hw = new T.Mesh(new T.CircleGeometry(r * 0.05, 16), mat('glass')); hw.position.set(0, r * 0.1, 0.002); ht.add(hw); g.add(ht);
        // blocs RCS
        for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, q = onCone(new T.Group(), a, hh - h * 0.36, 0.0); q.add(box(r * 0.14, r * 0.14, r * 0.06, 'dark', 0, 0, r * 0.03));
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1]]) { const nz = cyl(r * 0.012, r * 0.022, r * 0.05, 'silver', 0, 8); nz.rotation.z = dx ? -dx * Math.PI / 2 : 0; nz.position.set(dx * r * 0.09, dy * r * 0.09, r * 0.03); q.add(nz); } g.add(q); }
        // antennes et marquage
        for (const a of [0.3, 3.4]) { const an = onCone(new T.Group(), a, hh - h * 0.14, 0); an.add(cyl(r * 0.008, r * 0.008, r * 0.18, 'silver', 0, 6)); an.children[0].rotation.x = Math.PI / 2; an.children[0].position.z = r * 0.09; g.add(an); }
        const fl = onCone(new T.Mesh(new T.PlaneGeometry(r * 0.22, r * 0.14), new T.MeshStandardMaterial({ map: flagTexture(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })), Math.PI, h * 0.02, 0.006); g.add(fl);
        break; }
      case 'probe': { const b = cyl(r, r, h * 0.7, 'gold', -h * 0.15, 8); g.add(b); g.add(cyl(r * 0.7, r * 0.9, h * 0.3, 'dark', hh - h * 0.15, 8));
        g.add(cyl(0.02, 0.02, h * 0.8, 'silver', hh + h * 0.2, 6)); g.add(sph(0.05, 'white', 0, hh + h * 0.6, 0)); break; }
      case 'chute': { const cap = new T.Mesh(new T.SphereGeometry(r, 20, 10, 0, TAU, 0, Math.PI / 2), mat('red')); g.add(cap); cap.position.y = -hh; cap.scale.y = h / r * 1.6; g.add(cyl(r, r, h * 0.2, 'white', -hh + h * 0.1));
        const can = cyl(r * 0.55, r * 0.7, h * 0.5, 'white', -hh + h * 0.45); can.visible = false; g.add(can); g.userData.chuteCap = cap; g.userData.chuteCan = can; break; }
      case 'shield': g.add(new T.Mesh(lathe([[0, -hh - h * 0.4], [r * 0.7, -hh - h * 0.25], [r, -hh + h * 0.2], [r, hh], [0, hh]]), mat('heat'))); break;
      case 'hall': { // propulseur à effet Hall : canal annulaire lumineux, pôles magnétiques
        g.add(cyl(r * 0.92, r, h * 0.55, 'dark', hh - h * 0.275)); g.add(cyl(r * 1.0, r * 1.0, h * 0.06, 'silver', hh - h * 0.03)); g.add(boltRing(r * 0.95, hh - h * 0.12, 12, Math.min(0.02, r * 0.04)));
        const face = cyl(r * 0.95, r * 0.95, h * 0.12, 'silver', -hh + h * 0.36); g.add(face); g.add(cyl(r * 0.36, r * 0.36, h * 0.16, 'dark', -hh + h * 0.33));
        const ring = new T.Mesh(new T.TorusGeometry(r * 0.65, r * 0.12, 8, 32), new T.MeshBasicMaterial({ color: 0x7fb4ff })); ring.rotation.x = Math.PI / 2; ring.position.y = -hh + h * 0.29; g.add(ring);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c2 = cyl(r * 0.08, r * 0.08, h * 0.4, 'copper', -hh + h * 0.55, 10); c2.position.set(Math.cos(a) * r * 0.82, -hh + h * 0.55, Math.sin(a) * r * 0.82); g.add(c2); }
        const cat = cyl(r * 0.06, r * 0.06, h * 0.3, 'silver', 0, 8); cat.position.set(r * 1.05, -hh + h * 0.4, 0); g.add(cat); g.userData.nozzle = { y: -hh + h * 0.28, r: r * 0.75 }; break; }
      case 'ionGrid': { // moteur ionique à grilles : chambre, grille bombée, neutraliseur
        g.add(cyl(r * 0.9, r * 0.98, h * 0.6, 'gold', hh - h * 0.3)); g.add(cyl(r, r, h * 0.05, 'silver', hh - h * 0.025)); g.add(cyl(r * 1.0, r * 0.95, h * 0.12, 'dark', -hh + h * 0.34));
        const grid = new T.Mesh(new T.SphereGeometry(r * 0.92, 28, 8, 0, TAU, 0, 0.45), mat('silver').clone()); grid.material.wireframe = true; grid.rotation.x = Math.PI; grid.position.y = -hh + h * 0.36; g.add(grid);
        const glow = new T.Mesh(new T.CircleGeometry(r * 0.85, 28), new T.MeshBasicMaterial({ color: 0x5aa9ff })); glow.rotation.x = Math.PI / 2; glow.position.y = -hh + h * 0.3; g.add(glow);
        for (let i = 0; i < 2; i++) { const a = i * Math.PI, nz = cyl(r * 0.05, r * 0.07, h * 0.22, 'silver', -hh + h * 0.2, 8); nz.position.set(Math.cos(a) * r * 1.02, -hh + h * 0.25, Math.sin(a) * r * 1.02); g.add(nz); }
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const rb = box(0.05, h * 0.5, 0.05, 'silver', Math.cos(a) * r * 0.97, hh - h * 0.3, Math.sin(a) * r * 0.97); g.add(rb); }
        g.userData.nozzle = { y: -hh + h * 0.28, r: r * 0.85 }; break; }
      case 'mpd': { // magnétoplasmadynamique : bobines, anode évasée, cathode centrale
        g.add(cyl(r * 0.7, r * 0.8, h * 0.35, 'dark', hh - h * 0.175)); for (let i = 0; i < 3; i++) g.add(new T.Mesh(new T.TorusGeometry(r * (0.78 + i * 0.07), r * 0.07, 10, 32), mat('copper'))), g.children[g.children.length - 1].rotation.x = Math.PI / 2, g.children[g.children.length - 1].position.y = hh - h * (0.42 + i * 0.12);
        const an = new T.Mesh(lathe([[r * 0.45, hh - h * 0.35], [r * 0.6, -hh + h * 0.3], [r * 0.98, -hh]], 32), mat('silver').clone()); an.material.side = T.DoubleSide; g.add(an);
        const cath = new T.Mesh(new T.ConeGeometry(r * 0.12, h * 0.6, 12), mat('dark')); cath.rotation.x = Math.PI; cath.position.y = -hh + h * 0.45; g.add(cath);
        const gl2 = new T.Mesh(new T.CircleGeometry(r * 0.55, 24), new T.MeshBasicMaterial({ color: 0xb48cff })); gl2.rotation.x = Math.PI / 2; gl2.position.y = -hh + h * 0.22; g.add(gl2);
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4, bus = box(0.08, h * 0.5, 0.12, 'yellow', Math.cos(a) * r * 0.82, hh - h * 0.3, Math.sin(a) * r * 0.82); bus.rotation.y = -a; g.add(bus); }
        g.userData.nozzle = { y: -hh + h * 0.15, r: r * 0.7 }; break; }
      case 'gateSeg': { // arc de porte de saut : quart d'anneau massif doré + bobines bleues
        const w = d.w, R0 = w * 0.5, arc = new T.Mesh(new T.TorusGeometry(R0, h * 0.22, 10, 32, Math.PI / 2), mat('gold')); arc.rotation.x = Math.PI / 2; arc.rotation.z = Math.PI / 4; g.add(arc);
        for (let i = 0; i < 3; i++) { const a = Math.PI / 4 + (i - 1) * 0.42, co = new T.Mesh(new T.TorusGeometry(h * 0.28, h * 0.06, 6, 16), new T.MeshBasicMaterial({ color: 0x7fd8ff })); co.position.set(Math.cos(a) * R0, 0, Math.sin(a) * R0); co.rotation.y = -a; g.add(co); }
        g.add(cyl(r * 0.25, r * 0.25, h, 'dark', 0, 12)); for (const sg of [-1, 1]) g.add(box(w * 0.5, 0.15, 0.3, 'comp', sg * w * 0.25, 0, 0)); break; }
      case 'rotor': { // rotor électrique : moyeu, moteur et trois pales qui tournent
        g.add(cyl(r * 0.18, r * 0.22, h * 0.7, 'dark', -h * 0.1, 14)); g.add(cyl(r * 0.08, r * 0.08, h * 0.4, 'silver', hh - h * 0.2, 8));
        const sp = new T.Group(); sp.position.y = hh - h * 0.05; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, bl = box(r * 0.95, 0.04, r * 0.12, 'white', Math.cos(a) * r * 0.5, 0, Math.sin(a) * r * 0.5); bl.rotation.y = -a; bl.rotation.x = 0.12; sp.add(bl); }
        sp.add(cyl(r * 0.1, r * 0.1, 0.12, 'red', 0, 10)); g.add(sp); g.userData.spin = sp; g.userData.rotor = true; break; }
      case 'jump': { // moteur de saut : noyau sombre, deux anneaux dorés et un anneau d'énergie qui tourne
        g.add(cyl(r * 0.55, r * 0.55, h, 'dark', 0, 16)); g.add(cyl(r * 0.7, r * 0.7, h * 0.08, 'silver', hh - h * 0.04, 16)); g.add(cyl(r * 0.7, r * 0.7, h * 0.08, 'silver', -hh + h * 0.04, 16));
        for (const yy of [h * 0.28, -h * 0.28]) { const tr = new T.Mesh(new T.TorusGeometry(r * 0.95, r * 0.08, 10, 40), mat('gold')); tr.rotation.x = Math.PI / 2; tr.position.y = yy; g.add(tr); }
        const sp = new T.Group(); const en = new T.Mesh(new T.TorusGeometry(r * 0.8, r * 0.05, 8, 48), new T.MeshBasicMaterial({ color: 0x7fd8ff })); en.rotation.x = Math.PI / 2; sp.add(en);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, rib = box(r * 0.3, h * 0.6, 0.06, 'comp', Math.cos(a) * r * 0.72, 0, Math.sin(a) * r * 0.72); rib.rotation.y = -a; sp.add(rib); }
        g.add(sp); g.userData.spin = sp; break; }
      case 'sail': { // voile solaire : boîtier, 4 mâts et voile carrée (dépliée seulement dans le vide)
        g.add(cyl(r * 0.9, r, h * 0.8, 'dark', 0, 8)); g.add(cyl(r * 1.0, r * 1.0, h * 0.1, 'gold', hh - h * 0.05, 8)); g.add(cyl(r * 1.0, r * 1.0, h * 0.1, 'gold', -hh + h * 0.05, 8));
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.add(box(0.05, h * 0.6, r * 0.5, 'silver', Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95)); g.children[g.children.length - 1].rotation.y = -a; }
        const S2 = d.sail || 30, sheet = new T.Group(); sheet.position.y = hh + 0.15;
        const sg = new T.PlaneGeometry(S2, S2, 8, 8), pa = sg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, -0.004 * (S2 * S2 / 4 - x * x - y * y) * 0.08); } sg.computeVertexNormals(); sg.rotateX(-Math.PI / 2); sg.rotateY(Math.PI / 4);
        sheet.add(new T.Mesh(sg, mat('sailF'))); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, bm = box(S2 * 0.72, 0.06, 0.06, 'silver', Math.cos(a) * S2 * 0.36, 0.02, Math.sin(a) * S2 * 0.36); bm.rotation.y = -a; sheet.add(bm); }
        sheet.visible = false; sheet.userData.sailSheet = true; g.add(sheet); g.userData.sheet = sheet; break; }
      case 'xeTank': { // réservoir de xénon : sphères composites dans un treillis
        const n = r > 1 ? 4 : r > 0.5 ? 3 : 1, rs = n === 1 ? Math.min(r * 0.92, hh * 0.95) : Math.min(r * 0.42, hh * 0.9);
        for (let i = 0; i < n; i++) { const a = i / n * TAU, x = n === 1 ? 0 : Math.cos(a) * r * 0.48, z = n === 1 ? 0 : Math.sin(a) * r * 0.48; const sp = sph(rs, 'comp', x, 0, z); g.add(sp); g.add(cyl(rs * 1.01, rs * 1.01, rs * 0.12, 'gold', 0)); g.children[g.children.length - 1].position.set(x, 0, z); }
        g.add(cyl(r, r, h * 0.08, 'silver', hh - h * 0.04)); g.add(cyl(r, r, h * 0.08, 'silver', -hh + h * 0.04));
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.26; g.add(box(0.05, h * 0.86, 0.05, 'silver', Math.cos(a) * r * 0.97, 0, Math.sin(a) * r * 0.97)); }
        const lab = box(0.18, 0.12, 0.02, 'navy', 0, hh - h * 0.2, r * 0.98); g.add(lab); break; }
      case 'cryoTank': { // réservoir cryogénique : mousse isolante orange, anneaux, conduite
        const rr = Math.min(0.15, h * 0.1); g.add(new T.Mesh(lathe([[0, -hh], [r - rr, -hh], [r, -hh + rr], [r, hh - rr], [r - rr, hh], [0, hh]]), mat('foam')));
        for (const f of [0.08, 0.5, 0.92]) g.add(cyl(r * 1.008, r * 1.008, Math.max(0.04, h * 0.02), 'white', -hh + f * h));
        const fl = cyl(Math.min(0.07, r * 0.07), Math.min(0.07, r * 0.07), h * 0.9, 'foam', 0, 8); fl.position.set(r * 1.05, 0, 0); g.add(fl);
        for (let i = 0; i < 4; i++) { const y = -hh + (i + 0.5) * h / 4; const br = box(0.1, 0.05, 0.08, 'silver', r * 1.0, y, 0); g.add(br); }
        g.add(decal(r * 1.002, Math.min(h * 0.5, r * 2.4), 0, -Math.PI / 2)); break; }
      case 'cryoPod': { // module d'hibernation : coque blanche, hublots givrés, caissons visibles
        g.add(cyl(r, r, h * 0.86, 'white', 0)); g.add(cyl(r * 0.8, r, h * 0.07, 'silver', hh - h * 0.035)); g.add(cyl(r, r * 0.8, h * 0.07, 'silver', -hh + h * 0.035));
        g.add(cyl(r * 1.01, r * 1.01, h * 0.05, 'navy', h * 0.3)); g.add(cyl(r * 1.01, r * 1.01, h * 0.05, 'navy', -h * 0.3));
        const nW = Math.max(2, Math.min(8, d.cryo || 2)); for (let i = 0; i < nW; i++) { const a = i / nW * TAU; const w = new T.Mesh(new T.PlaneGeometry(Math.min(0.32, r * 0.5), h * 0.42), mat('frost')); w.position.set(Math.cos(a) * r * 1.012, 0, Math.sin(a) * r * 1.012); w.lookAt(Math.cos(a) * 9, 0, Math.sin(a) * 9); g.add(w);
          const fr = box(Math.min(0.36, r * 0.55), h * 0.46, 0.02, 'silver', Math.cos(a) * r * 1.005, 0, Math.sin(a) * r * 1.005); fr.lookAt(Math.cos(a) * 9, 0, Math.sin(a) * 9); g.add(fr); }
        for (let i = 0; i < 3; i++) { const lt = sph(0.03, 'glow', Math.cos(i * 0.4 + 0.2) * r * 1.01, hh - h * 0.12, Math.sin(i * 0.4 + 0.2) * r * 1.01); g.add(lt); } break; }
      case 'decoupler': { g.add(cyl(r, r, h, 'dark')); g.add(cyl(r * 1.012, r * 1.012, h * 0.32, 'hazard')); g.add(cyl(r * 1.006, r * 1.006, h * 0.08, 'silver', hh - h * 0.06)); g.add(cyl(r * 1.006, r * 1.006, h * 0.08, 'silver', -hh + h * 0.06));
        g.add(boltRing(r * 1.01, hh - h * 0.2, Math.round(r * 20), Math.min(0.03, h * 0.08))); g.add(boltRing(r * 1.01, -hh + h * 0.2, Math.round(r * 20), Math.min(0.03, h * 0.08)));
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; const p2 = box(0.08, h * 0.5, 0.05, 'red', Math.cos(a) * r * 1.02, 0, Math.sin(a) * r * 1.02); p2.rotation.y = -a + Math.PI / 2; g.add(p2); } break; }
      case 'tank': { const rr = Math.min(0.12, h * 0.1);
        g.add(new T.Mesh(lathe([[0, -hh], [r - rr, -hh], [r, -hh + rr], [r, hh - rr], [r - rr, hh], [0, hh]]), mat('white')));
        g.add(cyl(r * 1.006, r * 1.006, Math.max(0.06, h * 0.05), 'navy', hh - h * 0.12)); g.add(cyl(r * 1.006, r * 1.006, Math.max(0.06, h * 0.05), 'navy', -hh + h * 0.12));
        g.add(cyl(r * 1.003, r * 1.003, Math.max(0.02, h * 0.012), 'silver', hh - rr * 0.5)); g.add(cyl(r * 1.003, r * 1.003, Math.max(0.02, h * 0.012), 'silver', -hh + rr * 0.5));
        // conduite d'alimentation et passe-câbles
        if (h > 0.8) { const fl = cyl(Math.min(0.05, r * 0.06), Math.min(0.05, r * 0.06), h * 0.76, 'silver', 0, 8); fl.position.set(Math.cos(2.2) * r * 1.03, 0, Math.sin(2.2) * r * 1.03); g.add(fl);
          const ct = box(Math.min(0.08, r * 0.1), h * 0.8, Math.min(0.05, r * 0.06), 'dark', Math.cos(-0.9) * r * 1.01, 0, Math.sin(-0.9) * r * 1.01); ct.rotation.y = 0.9 + Math.PI / 2; g.add(ct); }
        if (h > 1.5) g.add(decal(r, Math.min(h * 0.62, r * 2.6), 0, Math.PI / 2));
        else if (h > 0.7) { const s = box(0.05, h * 0.5, 0.02, 'orange', 0, 0, r * 1.0); g.add(s); }
        break; }
      case 'adapter': g.add(cyl((d.wt || 1.25) / 2, r, h, 'silver')); break;
      case 'nose': g.add(new T.Mesh(lathe([[0, -hh], [r, -hh], [r, -hh + h * 0.15], [r * 0.75, -hh + h * 0.55], [r * 0.3, hh - h * 0.05], [0, hh]]), mat('white'))); g.add(cyl(r * 1.005, r * 1.005, h * 0.06, 'orange', -hh + h * 0.12)); break;
      case 'engine': {
        g.add(cyl(r * 0.75, r * 0.75, h * 0.28, d.nuke ? 'nuke' : 'dark', hh - h * 0.14));
        const tr = d.vac ? r * 0.22 : r * 0.3, pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([tr + (r - tr) * Math.pow(t, d.vac ? 1.6 : 1.25), hh - h * 0.28 - t * h * 0.72]); }
        const bell = new T.Mesh(lathe(pts.reverse()), mat('bell')); g.add(bell);
        const inner = new T.Mesh(lathe(pts.map(p => [p[0] * 0.92, p[1]])), mat('copper')); inner.material = inner.material.clone(); inner.material.side = T.BackSide; g.add(inner);
        // détails : anneaux de la tuyère, tore d'injection, turbopompe, tuyaux, vérins de cardan
        const yT = hh - h * 0.28; g.add(new T.Mesh(new T.TorusGeometry(tr * 1.25, Math.max(0.015, r * 0.05), 6, 20), mat('copper'))); g.children[g.children.length - 1].rotation.x = Math.PI / 2; g.children[g.children.length - 1].position.y = yT - h * 0.03;
        for (const f of [0.35, 0.7]) { const rf = tr + (r - tr) * Math.pow(f, d.vac ? 1.6 : 1.25); g.add(cyl(rf * 1.015, rf * 1.015, Math.max(0.015, h * 0.012), 'silver', yT - f * h * 0.72, 24, true)); }
        g.add(cyl(r * 0.77, r * 0.77, h * 0.025, 'silver', hh - h * 0.02)); g.add(boltRing(r * 0.76, hh - h * 0.05, 10, Math.min(0.025, r * 0.04)));
        if (!d.nuke) { const tp = cyl(r * 0.16, r * 0.16, h * 0.2, 'silver', yT - h * 0.06, 12); tp.position.x = r * 0.52; g.add(tp); const ex = cyl(r * 0.06, r * 0.08, h * 0.3, 'dark', yT - h * 0.24, 8); ex.position.x = r * 0.5; g.add(ex);
          for (const a of [0.9, -0.9, 2.6]) { const pp = cyl(r * 0.05, r * 0.05, h * 0.22, 'copper', yT + h * 0.04, 8); pp.position.set(Math.cos(a) * r * 0.42, yT + h * 0.04, Math.sin(a) * r * 0.42); pp.rotation.z = Math.cos(a) * 0.35; pp.rotation.x = -Math.sin(a) * 0.35; g.add(pp); } }
        else { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(box(0.05, h * 0.26, r * 0.25, 'dark', Math.cos(a) * r * 0.78, hh - h * 0.14, Math.sin(a) * r * 0.78)); g.children[g.children.length - 1].rotation.y = -a; } }
        for (const a of [Math.PI / 4, -Math.PI * 3 / 4]) { const ac = cyl(r * 0.035, r * 0.035, h * 0.3, 'silver', yT - h * 0.1, 6); ac.position.set(Math.cos(a) * r * 0.5, yT - h * 0.1, Math.sin(a) * r * 0.5); ac.rotation.z = Math.cos(a) * 0.4; ac.rotation.x = -Math.sin(a) * 0.4; g.add(ac); }
        g.userData.nozzle = { y: -hh, r }; break; }
      case 'srb': { g.add(cyl(r, r, h * 0.9, 'white', h * 0.05)); g.add(cyl(r * 1.005, r * 1.005, h * 0.04, 'red', hh - h * 0.12)); g.add(cyl(r * 1.005, r * 1.005, h * 0.04, 'red', -hh + h * 0.3));
        g.add(cyl(r * 0.35, r * 0.6, h * 0.1, 'dark', -hh + h * 0.05)); for (const f of [0.25, 0.5, 0.75]) g.add(cyl(r * 1.012, r * 1.012, Math.max(0.03, h * 0.012), 'silver', -hh + h * 0.1 + f * h * 0.8)); g.userData.nozzle = { y: -hh, r: r * 0.6 }; break; }
      case 'batteryStack': { g.add(cyl(r, r, h, 'dark')); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(box(0.18, h * 0.7, 0.05, 'yellow', Math.cos(a) * r, 0, Math.sin(a) * r)); g.children[g.children.length - 1].rotation.y = -a; } break; }
      case 'hab': { g.add(cyl(r, r, h, 'white')); g.add(cyl(r * 1.01, r * 1.01, h * 0.08, 'orange', 0));
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const w = new T.Mesh(new T.CircleGeometry(Math.min(0.16, h * 0.12), 16), mat('glass')); w.position.set(Math.cos(a) * r * 1.01, h * 0.22, Math.sin(a) * r * 1.01); w.lookAt(Math.cos(a) * 9, h * 0.22, Math.sin(a) * 9); g.add(w); } break; }
      case 'recycler': { g.add(cyl(r, r, h, 'silver')); for (let i = 0; i < 4; i++) g.add(cyl(r * 1.02, r * 1.02, h * 0.06, 'dark', -hh + h * (0.2 + i * 0.2))); break; }
      case 'greenhouse': { g.add(cyl(r, r, h * 0.12, 'white', hh - h * 0.06)); g.add(cyl(r, r, h * 0.12, 'white', -hh + h * 0.06)); g.add(cyl(r * 0.97, r * 0.97, h * 0.76, 'greenGlass', 0, SEG, true));
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(sph(r * 0.22, 'green', Math.cos(a) * r * 0.55, -h * 0.15, Math.sin(a) * r * 0.55)); } break; }
      case 'aerospike': { g.add(cyl(r * 0.8, r * 0.95, h * 0.35, 'dark', hh - h * 0.175)); const sp = new T.Mesh(new T.ConeGeometry(r * 0.85, h * 0.65, SEG), mat('silver')); sp.rotation.x = Math.PI; sp.position.y = -hh + h * 0.325; g.add(sp);
        g.add(cyl(r * 0.96, r * 0.96, h * 0.05, 'copper', hh - h * 0.36)); g.userData.nozzle = { y: -hh + h * 0.3, r: r * 0.9 }; break; }
      case 'ion': { g.add(cyl(r, r, h * 0.6, 'gold', hh - h * 0.3)); const grid = cyl(r * 1.05, r * 1.05, h * 0.12, 'dark', -hh + h * 0.3); g.add(grid);
        const glow = new T.Mesh(new T.CircleGeometry(r * 0.9, 24), new T.MeshBasicMaterial({ color: 0x5aa9ff })); glow.rotation.x = Math.PI / 2; glow.position.y = -hh + h * 0.23; g.add(glow);
        g.userData.nozzle = { y: -hh + h * 0.22, r: r * 0.9 }; break; }
      case 'girder': { const s2 = r * 0.8; for (const [x, z] of [[-s2, -s2], [s2, -s2], [-s2, s2], [s2, s2]]) g.add(box(0.07, h, 0.07, 'silver', x, 0, z));
        const n = Math.max(2, Math.round(h / 0.5)); for (let i = 0; i < n; i++) { const y = -hh + (i + 0.5) * h / n; for (const rot of [0, Math.PI / 2]) { const bb = box(s2 * 2.3, 0.05, 0.05, 'silver', 0, y, 0); bb.rotation.y = rot; bb.rotation.z = (i % 2 ? 0.6 : -0.6); bb.position.set(rot ? s2 : 0, y, rot ? 0 : s2); g.add(bb); const b2 = bb.clone(); b2.position.set(rot ? -s2 : 0, y, rot ? 0 : -s2); g.add(b2); } }
        g.add(cyl(r, r, 0.06, 'dark', hh - 0.03)); g.add(cyl(r, r, 0.06, 'dark', -hh + 0.03)); break; }
      case 'lab': { g.add(cyl(r, r, h * 0.85, 'white', 0)); g.add(cyl(r * 0.7, r, h * 0.075, 'silver', hh - h * 0.0375)); g.add(cyl(r, r * 0.7, h * 0.075, 'silver', -hh + h * 0.0375));
        g.add(cyl(r * 1.01, r * 1.01, h * 0.1, 'gold', h * 0.18));
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const w = new T.Mesh(new T.CircleGeometry(0.18, 16), mat('glass')); w.position.set(Math.cos(a) * r * 1.01, -h * 0.12, Math.sin(a) * r * 1.01); w.lookAt(Math.cos(a) * 9, -h * 0.12, Math.sin(a) * 9); g.add(w); } break; }
      case 'dock': { g.add(cyl(r * 0.9, r, h * 0.5, 'dark', -h * 0.25)); g.add(cyl(r * 0.7, r * 0.9, h * 0.5, 'silver', h * 0.25)); g.add(cyl(r * 0.72, r * 0.72, h * 0.08, 'yellow', hh - 0.02));
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, pe = box(r * 0.25, h * 0.5, 0.05, 'yellow', Math.cos(a) * r * 0.55, hh + h * 0.15, Math.sin(a) * r * 0.55); pe.rotation.y = -a; g.add(pe); } break; }
      case 'stationCore': { g.add(cyl(r, r, h * 0.8, 'gold', 0, 12)); g.add(cyl(r * 0.85, r, h * 0.1, 'white', hh - h * 0.05)); g.add(cyl(r, r * 0.85, h * 0.1, 'white', -hh + h * 0.05));
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; const w = new T.Mesh(new T.CircleGeometry(0.2, 16), mat('glass')); w.position.set(Math.cos(a) * r * 1.01, h * 0.1, Math.sin(a) * r * 1.01); w.lookAt(Math.cos(a) * 9, h * 0.1, Math.sin(a) * 9); g.add(w); }
        const dsh = new T.Mesh(new T.SphereGeometry(0.6, 20, 8, 0, TAU, 0, 0.6), mat('white')); dsh.material = dsh.material.clone(); dsh.material.side = T.DoubleSide; dsh.position.set(r * 0.7, h * 0.1, -r * 0.7); dsh.rotation.z = -1.2; g.add(dsh); break; }
      case 'stationHab': { g.add(cyl(r, r, h * 0.9, 'white', 0)); g.add(cyl(r * 0.8, r, h * 0.05, 'silver', hh - h * 0.025)); g.add(cyl(r, r * 0.8, h * 0.05, 'silver', -hh + h * 0.025));
        for (const yy of [-0.3, 0, 0.3]) g.add(cyl(r * 1.01, r * 1.01, h * 0.03, 'navy', yy * h));
        for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const w = new T.Mesh(new T.CircleGeometry(0.16, 14), mat('glass')); const yy = (k ? 0.15 : -0.15) * h; w.position.set(Math.cos(a) * r * 1.01, yy, Math.sin(a) * r * 1.01); w.lookAt(Math.cos(a) * 9, yy, Math.sin(a) * 9); g.add(w); } break; }
      case 'cupola': { g.add(cyl(r, r, h * 0.35, 'white', -hh + h * 0.175)); const dm = new T.Mesh(new T.SphereGeometry(r * 0.9, 24, 12, 0, TAU, 0, Math.PI / 2), mat('glass')); dm.position.y = -hh + h * 0.35; dm.scale.y = (h * 0.65) / (r * 0.9); g.add(dm);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, f = box(0.05, h * 0.6, 0.05, 'silver', Math.cos(a) * r * 0.7, -hh + h * 0.6, Math.sin(a) * r * 0.7); f.rotation.z = Math.cos(a) * 0.5; f.rotation.x = -Math.sin(a) * 0.5; g.add(f); } break; }
      case 'gravRing': { g.add(cyl(r * 0.8, r * 0.8, h, 'silver', 0)); const rg = new T.Group(); const tor = new T.Mesh(new T.TorusGeometry(6, 0.7, 12, 48), mat('white')); tor.rotation.x = Math.PI / 2; rg.add(tor);
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, sp = box(5.4, 0.25, 0.25, 'silver', Math.cos(a) * 3, 0, Math.sin(a) * 3); sp.rotation.y = -a; rg.add(sp); }
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const w = new T.Mesh(new T.CircleGeometry(0.18, 12), mat('glass')); w.position.set(Math.cos(a) * 6.72, 0, Math.sin(a) * 6.72); w.lookAt(Math.cos(a) * 20, 0, Math.sin(a) * 20); rg.add(w); }
        g.add(rg); g.userData.spin = rg; break; }
      case 'storage': { g.add(cyl(r, r, h, 'silver', 0, 16)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, bx = box(r * 0.7, h * 0.7, 0.2, i % 2 ? 'orange' : 'white', Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95); bx.rotation.y = -a + Math.PI / 2; g.add(bx); } break; }
      case 'baseHab': { g.add(cyl(r, r, h * 0.75, 'white', h * 0.05)); g.add(new T.Mesh(new T.SphereGeometry(r, 24, 10, 0, TAU, 0, Math.PI / 2), mat('white'))); g.children[1].position.y = hh * 0.8; g.children[1].scale.y = 0.35;
        g.add(cyl(r * 1.01, r * 1.01, h * 0.08, 'orange', -h * 0.15));
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const w = new T.Mesh(new T.CircleGeometry(0.2, 14), mat('glass')); w.position.set(Math.cos(a) * r * 1.01, h * 0.12, Math.sin(a) * r * 1.01); w.lookAt(Math.cos(a) * 9, h * 0.12, Math.sin(a) * 9); g.add(w); }
        const door = box(0.9, 1.3, 0.1, 'dark', 0, -h * 0.05, r * 0.98); g.add(door); break; }
      case 'isru': { g.add(cyl(r, r, h, 'dark', 0)); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.add(sph(r * 0.35, 'orange', Math.cos(a) * r * 0.9, h * 0.15, Math.sin(a) * r * 0.9)); }
        for (let i = 0; i < 4; i++) { const p2 = cyl(0.05, 0.05, h * 0.9, 'copper', 0); p2.position.set(Math.cos(i * 1.6) * r * 1.02, 0, Math.sin(i * 1.6) * r * 1.02); g.add(p2); } break; }
      case 'asteroid': { const A = (inst && inst.ast) || { R: 3, seed: 1 }, geo = new T.IcosahedronGeometry(A.R, 3), pa = geo.attributes.position, s = A.seed;
        for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), l = Math.hypot(x, y, z) || 1, n = fbm(x / A.R * 1.6 + s, y / A.R * 1.6, z / A.R * 1.6, s, 4), k = 0.72 + n * 0.55; pa.setXYZ(i, x / l * A.R * k * 1.15, y / l * A.R * k * 0.95, z / l * A.R * k); }
        geo.computeVertexNormals(); const rock = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x7d7064, roughness: 1, metalness: 0, flatShading: true })); g.add(rock); break; }
      case 'claw': { g.add(cyl(r * 0.8, r, h * 0.35, 'dark', -hh + h * 0.175)); g.add(cyl(r * 0.5, r * 0.6, h * 0.25, 'silver', -hh + h * 0.45));
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, arm = new T.Group(); const b1 = box(0.12, h * 0.55, 0.16, 'yellow', 0, h * 0.27, 0); b1.rotation.z = -0.35; arm.add(b1); const b2 = box(0.1, h * 0.35, 0.14, 'dark', -0.15, h * 0.62, 0); b2.rotation.z = 0.45; arm.add(b2);
          arm.position.set(Math.cos(a) * r * 0.55, -hh + h * 0.55, Math.sin(a) * r * 0.55); arm.rotation.y = -a; g.add(arm); } break; }
      case 'sciBay': {
        g.add(cyl(r, r, h * 0.12, 'white', hh - h * 0.06)); g.add(cyl(r, r, h * 0.12, 'white', -hh + h * 0.06));
        g.add(cyl(r * 1.006, r * 1.006, h * 0.035, 'orange', hh - h * 0.125)); g.add(cyl(r * 1.006, r * 1.006, h * 0.035, 'orange', -hh + h * 0.125));
        const ih = h * 0.76, wall = new T.Mesh(new T.CylinderGeometry(r * 0.97, r * 0.97, ih, SEG, 1, true), mat('black').clone()); wall.material.side = T.BackSide; g.add(wall);
        g.add(cyl(r * 0.3, r * 0.3, ih, 'dark'));
        const L = !d.bay ? [] : inst && inst.bay ? Object.keys(inst.bay) : (typeof bayContents === 'function' ? bayContents(d.id, inst && inst.cfg) : []), s = r * 0.42 * Math.min(1, 6 / Math.max(6, L.length));
        L.forEach((e, k) => { const a = k / Math.max(1, L.length) * TAU + 0.4, rr = r * 0.62, x = Math.cos(a) * rr, z = Math.sin(a) * rr, yy = (k % 2 ? 0.18 : -0.18) * ih; let m;
          if (e === 'temp') { m = new T.Group(); m.add(box(s * 0.3, s * 0.9, s * 0.3, 'dark')); const rod = cyl(s * 0.05, s * 0.05, s * 1.1, 'copper'); rod.position.x = s * 0.22; m.add(rod); }
          else if (e === 'baro') { m = new T.Group(); m.add(box(s * 0.25, s * 0.5, s * 0.4, 'dark')); m.add(sph(s * 0.3, 'silver', s * 0.3, 0, 0)); }
          else if (e === 'bio') { m = cyl(s * 0.35, s * 0.35, s * 0.8, 'white'); m.add(new T.Mesh(new T.CircleGeometry(s * 0.15, 14), mat('glass'))); m.children[0].position.z = s * 0.351; }
          else if (e === 'seis') { m = box(s * 0.55, s * 0.55, s * 0.55, 'gold'); }
          else if (e === 'grav') { m = new T.Group(); m.add(box(s * 0.3, s * 0.6, s * 0.3, 'dark')); m.add(sph(s * 0.28, 'gold', 0, s * 0.45, 0)); }
          else if (e === 'tele') { m = cyl(s * 0.3, s * 0.3, s * 1.3, 'white'); m.rotation.z = 0.25; }
          else { const cols = ['gold', 'silver', 'white', 'navy', 'copper', 'dark']; let hc = 0; for (const ch of e) hc += ch.charCodeAt(0); m = new T.Group(); m.add(box(s * 0.45, s * 0.55, s * 0.4, cols[hc % 6])); m.add(cyl(s * 0.12, s * 0.12, s * 0.3, 'dark', s * 0.4)); }
          m.position.set(x, yy, z); g.add(m); });
        const doors = [];
        for (let k = 0; k < 4; k++) { const dm = mat('white').clone(), gk = new T.Group(); dm.side = T.DoubleSide; gk.rotation.y = k * Math.PI / 2 + Math.PI / 4;
          const hg = new T.Group(); hg.position.set(0, ih / 2, r); gk.add(hg);
          const panel = new T.Mesh(new T.CylinderGeometry(r * 1.004, r * 1.004, ih, SEG, 1, true, -Math.PI / 4 + 0.012, Math.PI / 2 - 0.024), dm); panel.position.set(0, -ih / 2, -r); hg.add(panel);
          const strip = new T.Mesh(new T.CylinderGeometry(r * 1.012, r * 1.012, ih * 0.06, SEG, 1, true, -Math.PI / 4 + 0.08, Math.PI / 2 - 0.16), mat('dark')); strip.position.set(0, -ih * 0.62, -r); hg.add(strip);
          g.add(gk); doors.push({ hg, r }); }
        const t0 = inst && inst.open !== undefined ? (inst.open ? 1 : 0) : 1;
        g.userData.bay = { inst, doors, t: t0 }; bayPose(g.userData.bay); break; }
      case 'module': { const C = d.col || 'white', Rg = d.ring || 'orange', n = d.rings || 2; g.add(cyl(r, r, h * 0.9, C, 0)); g.add(cyl(r * 0.85, r, h * 0.05, 'silver', hh - h * 0.025)); g.add(cyl(r, r * 0.85, h * 0.05, 'silver', -hh + h * 0.025));
        for (let i = 0; i < n; i++) g.add(cyl(r * 1.01, r * 1.01, h * 0.05, Rg, -hh + h * (i + 1) / (n + 1))); break; }
      case 'telescope': { g.add(cyl(r, r, h * 0.62, 'gold', -hh + h * 0.31)); g.add(cyl(r * 0.92, r * 0.92, h * 0.36, 'white', hh - h * 0.2)); g.add(cyl(r * 0.8, r * 0.8, h * 0.02, 'dark', hh - h * 0.015));
        g.add(cyl(r * 1.02, r * 1.02, h * 0.04, 'silver', -hh + h * 0.62)); g.add(cyl(r * 1.02, r * 1.02, h * 0.04, 'silver', -hh + h * 0.02));
        const shade = new T.Mesh(new T.CylinderGeometry(r * 0.96, r * 0.96, h * 0.3, 24, 1, true, 0, Math.PI), mat('white').clone()); shade.position.y = hh + h * 0.13; shade.material.side = T.DoubleSide; g.add(shade);
        for (const sx of [-1, 1]) { const pn = new T.Mesh(new T.BoxGeometry(r * 1.6, h * 0.5, 0.03), mat('cell')); pn.position.set(sx * r * 1.85, -hh + h * 0.35, 0); g.add(pn); const st = cyl(0.03, 0.03, r * 0.6, 'silver', -hh + h * 0.35); st.rotation.z = Math.PI / 2; st.position.x = sx * r * 1.15; g.add(st); }
        break; }
      /* ---- v30 : modèles des modules de science ---- */
      case 'bioMod': { g.add(cyl(r, r, h * 0.26, 'white', -h * 0.28)); g.add(cyl(r, r, h * 0.26, 'white', h * 0.28)); g.add(cyl(r * 0.72, r * 0.72, h * 0.32, 'silver', 0)); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.add(box(0.04, h * 0.31, 0.04, 'silver', Math.cos(a) * r * 0.99, 0, Math.sin(a) * r * 0.99)); } g.add(cyl(r * 0.86, r, h * 0.09, 'silver', -hh + h * 0.045)); g.add(cyl(r, r * 0.86, h * 0.09, 'silver', hh - h * 0.045));
        g.add(cyl(r * 1.012, r * 1.012, h * 0.035, 'green', -h * 0.3)); g.add(cyl(r * 1.012, r * 1.012, h * 0.035, 'green', h * 0.3));
        const gh = cyl(r * 1.01, r * 1.01, h * 0.3, 'greenGlass', 0, 40, true); g.add(gh);
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; for (let j = 0; j < 3; j++) { const pl = new T.Mesh(new T.SphereGeometry(r * 0.08, 7, 5), mat('green')); pl.position.set(Math.cos(a) * r * 0.82, (j - 1) * h * 0.08, Math.sin(a) * r * 0.93); pl.scale.y = 0.7; g.add(pl); } }
        const lamp = cyl(r * 0.95, r * 0.95, h * 0.015, 'glow', h * 0.15, 40); lamp.material = mat('glow').clone(); lamp.material.color.setHex(0xff66cc); lamp.material.emissive.setHex(0x992277); lamp.material.emissiveIntensity = 0.5; g.add(lamp);
        for (let k = 0; k < 4; k++) { const a = (k + 0.5) / 4 * TAU, wdw = new T.Mesh(new T.CircleGeometry(r * 0.09, 18), mat('glass')); wdw.position.set(Math.cos(a) * r * 1.005, h * 0.36 - h * 0.08, Math.sin(a) * r * 1.005); wdw.lookAt(Math.cos(a) * r * 3, wdw.position.y, Math.sin(a) * r * 3); g.add(wdw); }
        g.add(boltRing(r * 0.9, hh - h * 0.005, 16, 0.025)); break; }
      case 'fluidRack': { g.add(cyl(r * 0.9, r * 0.9, h * 0.12, 'silver', -hh + h * 0.06)); g.add(cyl(r * 0.9, r * 0.9, h * 0.12, 'silver', hh - h * 0.06));
        for (let k = 0; k < 4; k++) { const a = (k + 0.5) / 4 * TAU; g.add(box(r * 0.1, h * 0.78, r * 0.1, 'navy', Math.cos(a) * r * 0.85, 0, Math.sin(a) * r * 0.85)); }
        const tank = cyl(r * 0.55, r * 0.55, h * 0.62, 'glass', 0, 28); tank.material = mat('glass').clone(); tank.material.transparent = true; tank.material.opacity = 0.35; g.add(tank);
        const fl = mat('glow'); for (let i = 0; i < 7; i++) { const sp = new T.Mesh(new T.SphereGeometry(r * (0.08 + (i % 3) * 0.05), 12, 8), fl); sp.position.set(Math.cos(i * 2.4) * r * 0.25, -h * 0.22 + i * h * 0.07, Math.sin(i * 2.4) * r * 0.25); g.add(sp); }
        for (let k = 0; k < 2; k++) { const a = k * Math.PI + 0.4, pm = cyl(r * 0.14, r * 0.14, h * 0.18, 'dark', -h * 0.18); pm.position.set(Math.cos(a) * r * 0.75, -h * 0.18, Math.sin(a) * r * 0.75); g.add(pm);
          const pipe = new T.Mesh(new T.TorusGeometry(r * 0.3, r * 0.03, 6, 16, Math.PI), mat('copper')); pipe.position.set(Math.cos(a) * r * 0.62, h * 0.05, Math.sin(a) * r * 0.62); pipe.rotation.y = -a; pipe.rotation.z = Math.PI / 2; g.add(pipe); }
        g.add(box(r * 0.3, h * 0.12, r * 0.08, 'black', 0, h * 0.3, r * 0.92)); break; }
      case 'crystalFurnace': { g.add(cyl(r, r, h * 0.84, 'mylar', 0)); g.add(cyl(r * 0.88, r, h * 0.08, 'silver', -hh + h * 0.04)); g.add(cyl(r, r * 0.88, h * 0.08, 'silver', hh - h * 0.04));
        for (const yb of [-0.25, 0.25]) g.add(cyl(r * 1.015, r * 1.015, h * 0.04, 'orange', yb * h));
        const port = new T.Mesh(new T.CircleGeometry(r * 0.22, 24), mat('glow').clone()); port.material.color.setHex(0xffa040); port.material.emissive.setHex(0xff5a10); port.material.emissiveIntensity = 1.6; port.position.set(0, 0, r * 1.02); g.add(port);
        g.add(new T.Mesh(new T.TorusGeometry(r * 0.25, r * 0.04, 8, 24), mat('dark')).translateZ(r * 1.02));
        for (let k = 0; k < 6; k++) { const a = Math.PI + (k - 2.5) * 0.22; g.add(box(r * 0.5, h * 0.55, 0.02, 'white', Math.cos(a) * r * 1.2, 0, Math.sin(a) * r * 1.2).rotateY(-a)); }
        for (let k = 0; k < 3; k++) { const a = k * 2.1 + 1, c = cyl(r * 0.08, r * 0.08, h * 0.5, 'gold', 0); c.position.set(Math.cos(a) * r * 1.05, 0, Math.sin(a) * r * 1.05); g.add(c); } break; }
      case 'curio2': { const w = d.w; g.add(box(w * 0.82, h * 0.6, w * 0.82, 'mylar', 0, -h * 0.08)); g.add(cyl(r * 0.9, r * 0.9, h * 0.08, 'silver', -hh + h * 0.04)); g.add(cyl(r * 0.9, r * 0.9, h * 0.06, 'silver', hh - h * 0.03));
        g.add(box(w * 0.6, h * 0.14, w * 0.6, 'white', 0, h * 0.3));
        for (let i = 0; i < 3; i++) g.add(box(w * 0.5, h * 0.06, 0.01, 'dark', 0, -h * 0.25 + i * h * 0.11, w * 0.415));
        const s1 = box(w * 0.08, h * 0.3, w * 0.08, 'silver', w * 0.25, h * 0.45); g.add(s1); const s2 = box(w * 0.3, w * 0.06, w * 0.06, 'silver', w * 0.38, h * 0.6); g.add(s2);
        const hand = box(w * 0.08, w * 0.1, w * 0.08, 'yellow', w * 0.52, h * 0.55); g.add(hand);
        const ant = cyl(0.008, 0.008, h * 0.4, 'silver', hh + h * 0.15); ant.position.x = -w * 0.25; g.add(ant); g.add(new T.Mesh(new T.SphereGeometry(0.02, 8, 6), mat('red')).translateY(hh + h * 0.35).translateX(-w * 0.25)); break; }
      case 'hypatie': { g.add(cyl(r, r, h * 0.84, 'white', 0)); g.add(cyl(r * 0.82, r, h * 0.08, 'silver', -hh + h * 0.04)); g.add(cyl(r, r * 0.82, h * 0.08, 'silver', hh - h * 0.04));
        for (let i = 0; i < 5; i++) g.add(cyl(r * 1.01, r * 1.01, h * 0.02, i === 2 ? 'orange' : 'green', -h * 0.36 + i * h * 0.18));
        for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { const a = k * Math.PI + 0.3, wdw = new T.Mesh(new T.CircleGeometry(r * 0.07, 18), mat('glass')); wdw.position.set(Math.cos(a) * r * 1.005, -h * 0.27 + i * h * 0.18, Math.sin(a) * r * 1.005); wdw.lookAt(Math.cos(a) * r * 3, wdw.position.y, Math.sin(a) * r * 3); g.add(wdw); }
        // coupole d'observation latérale
        const ca = Math.PI / 2 + 0.3, cx = Math.cos(ca) * r, cz = Math.sin(ca) * r, cb = cyl(r * 0.32, r * 0.36, r * 0.2, 'white', 0); cb.position.set(cx * 1.05, h * 0.18, cz * 1.05); cb.lookAt(cx * 3, h * 0.18, cz * 3); cb.rotateX(Math.PI / 2); g.add(cb);
        const cd = new T.Mesh(new T.SphereGeometry(r * 0.3, 20, 10, 0, TAU, 0, Math.PI / 2), mat('glass')); cd.position.set(cx * 1.13, h * 0.18, cz * 1.13); cd.lookAt(cx * 3, h * 0.18, cz * 3); cd.rotateX(Math.PI / 2); g.add(cd);
        // plateforme d'expériences exposées
        const pa = -Math.PI / 2 + 0.3, px = Math.cos(pa), pz = Math.sin(pa), plat = box(r * 0.9, 0.05, h * 0.45, 'silver', px * r * 1.3, -h * 0.12, pz * r * 1.3); plat.rotation.y = -pa + Math.PI / 2; g.add(plat);
        for (let i = 0; i < 4; i++) { const o = (i - 1.5) * h * 0.1, b = box(r * 0.3, r * 0.25, h * 0.07, ['gold', 'white', 'navy', 'gold'][i], 0, 0, 0); b.position.set(px * r * 1.3 - pz * o, -h * 0.12 + r * 0.15, pz * r * 1.3 + px * o); b.rotation.y = -pa; g.add(b); }
        for (const t of [-0.15, 0.15]) g.add(box(0.04, 0.04, r * 0.4, 'silver', px * r * 1.12 + 0, -h * 0.12, pz * r * 1.12 + t * h).rotateY(-pa));
        // radiateur
        const ra = 0.3, rx = Math.cos(ra), rz = Math.sin(ra), rad = box(r * 1.1, h * 0.5, 0.03, 'white', rx * r * 1.75, 0, rz * r * 1.75); rad.rotation.y = -ra + Math.PI / 2; g.add(rad); const arm = box(r * 0.65, 0.05, 0.05, 'silver', rx * r * 1.3, 0, rz * r * 1.3); arm.rotation.y = -ra; g.add(arm);
        g.add(boltRing(r * 0.75, hh - h * 0.003, 20, 0.03)); g.add(boltRing(r * 0.75, -hh + h * 0.003, 20, 0.03)); break; }
      case 'balloon': { // ballon : grande enveloppe à fuseaux, suspentes et anneau de charge
        const env = new T.Group(), R = r * 1.0, pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, y = -1 + 2 * t, rr = Math.sin(Math.acos(y)) * (y < 0 ? 0.55 + 0.45 * (1 + y) ** 0.6 : 1); pts.push([Math.max(0.001, rr * R), y * h * 0.36]); }
        for (let k = 0; k < 12; k++) { const m = new T.Mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 4, k / 12 * TAU, TAU / 12), mat(k % 2 ? 'white' : 'orange')); m.castShadow = true; env.add(m); }
        env.position.y = hh - h * 0.38; g.add(env); g.add(cyl(r * 0.22, r * 0.22, h * 0.03, 'silver', -hh + h * 0.08, 16));
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, L = h * 0.22, ln = box(0.015, L, 0.015, 'silver', Math.cos(a) * r * 0.32, -hh + h * 0.08 + L / 2, Math.sin(a) * r * 0.32); ln.rotation.z = Math.cos(a) * 0.5; ln.rotation.x = -Math.sin(a) * 0.5; g.add(ln); }
        g.add(cyl(r * 0.12, r * 0.12, h * 0.08, 'dark', -hh + h * 0.04, 10)); break; }
      case 'atlas': { // robot de chantier à six pattes : châssis, mât à caméras, pinces et pattes articulées
        g.add(box(w * 0.55, h * 0.22, w * 0.38, 'silver', 0, -hh + h * 0.55)); g.add(box(w * 0.5, h * 0.05, w * 0.33, 'orange', 0, -hh + h * 0.67));
        g.add(cyl(0.04, 0.04, h * 0.35, 'dark', -hh + h * 0.84)); g.children[g.children.length - 1].position.x = w * 0.18; g.add(box(w * 0.14, h * 0.08, w * 0.08, 'dark', w * 0.18, hh - h * 0.02, 0));
        for (const z of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(w * 0.02, 8, 6), mat('glow')); e.position.set(w * 0.25, hh - h * 0.02, z * w * 0.025); g.add(e); }
        for (let i = 0; i < 6; i++) { const sx = (i % 3 - 1) * w * 0.22, sz = i < 3 ? 1 : -1, up = box(0.035, h * 0.38, 0.035, 'white', sx, -hh + h * 0.62, sz * w * 0.27); up.rotation.x = sz * 0.9; g.add(up);
          const lo = box(0.03, h * 0.5, 0.03, 'dark', sx, -hh + h * 0.25, sz * w * 0.4); lo.rotation.x = -sz * 0.15; g.add(lo); }
        for (const z of [-1, 1]) { const a = box(w * 0.32, 0.03, 0.03, 'white', w * 0.42, -hh + h * 0.55, z * w * 0.12); g.add(a); g.add(box(0.05, 0.08, 0.06, 'dark', w * 0.58, -hh + h * 0.55, z * w * 0.12)); } break; }
      case 'printer': { // imprimante à régolithe : caisson, portique, buse et dalle imprimée
        g.add(box(w * 0.9, h * 0.35, w * 0.9, 'silver', 0, -hh + h * 0.175)); g.add(box(w * 0.92, h * 0.04, w * 0.92, 'orange', 0, -hh + h * 0.36));
        for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.05, h * 0.6, 0.05, 'white', x * w * 0.4, -hh + h * 0.66, z * w * 0.4));
        g.add(box(w * 0.85, 0.06, 0.08, 'white', 0, hh - h * 0.06, 0)); g.add(cyl(0.05, 0.02, h * 0.3, 'dark', hh - h * 0.25)); g.add(box(w * 0.5, h * 0.05, w * 0.5, 'dark', 0, -hh + h * 0.4)); break; }
      case 'sampleCan': { // conteneur d'échantillons scellé
        g.add(cyl(r * 0.85, r * 0.85, h * 0.8, 'white', 0)); g.add(cyl(r * 0.88, r * 0.88, h * 0.12, 'yellow', h * 0.18)); g.add(cyl(r * 0.6, r * 0.85, h * 0.14, 'silver', hh - h * 0.07)); g.add(cyl(r * 0.9, r * 0.9, h * 0.06, 'dark', -hh + h * 0.03)); break; }
      case 'reactor': { g.add(cyl(r * 0.55, r * 0.55, h * 0.45, 'dark', hh - h * 0.225)); g.add(cyl(r * 0.6, r * 0.6, h * 0.04, 'yellow', hh - h * 0.1));
        g.add(new T.Mesh(lathe([[r * 0.45, -hh], [r, -hh + h * 0.08], [r * 0.95, -hh + h * 0.5], [r * 0.55, -hh + h * 0.55], [0, -hh + h * 0.55]]), mat('silver')));
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, f = box(0.03, h * 0.45, r * 0.5, 'white', Math.cos(a) * r * 0.75, -hh + h * 0.28, Math.sin(a) * r * 0.75); f.rotation.y = -a; g.add(f); } break; }
      case 'fusion': { g.add(cyl(r, r, h * 0.2, 'silver', hh - h * 0.1)); g.add(cyl(r, r, h * 0.2, 'silver', -hh + h * 0.1)); g.add(cyl(r * 0.35, r * 0.35, h, 'dark', 0));
        const tor = new T.Mesh(new T.TorusGeometry(r * 0.65, r * 0.22, 14, 40), mat('glow')); tor.rotation.x = Math.PI / 2; g.add(tor);
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = new T.Mesh(new T.TorusGeometry(r * 0.25, 0.05, 6, 16), mat('copper')); c.position.set(Math.cos(a) * r * 0.65, 0, Math.sin(a) * r * 0.65); c.rotation.y = -a; g.add(c); } break; }
      case 'flywheel': { g.add(cyl(r * 0.7, r * 0.7, h, 'dark', 0)); const t = new T.Mesh(new T.TorusGeometry(r * 0.78, h * 0.18, 10, 32), mat('silver')); t.rotation.x = Math.PI / 2; g.add(t); g.add(cyl(r, r, h * 0.12, 'white', hh - h * 0.06)); g.add(cyl(r, r, h * 0.12, 'white', -hh + h * 0.06)); break; }
      case 'radRing': { g.add(cyl(r * 0.8, r * 0.8, h, 'silver', 0)); const n = Math.round(12 + r * 8); for (let i = 0; i < n; i++) { const a = i / n * TAU, f = box(r * 0.35, h * 0.92, 0.025, 'white', Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95); f.rotation.y = -a; g.add(f); } break; }
      case 'sunshield': { g.add(cyl(r * 0.4, r * 0.4, h, 'dark', 0)); for (let i = 0; i < 5; i++) { const L = new T.Mesh(new T.CylinderGeometry(r * (2.2 - i * 0.12), r * (2.2 - i * 0.12), 0.02, 6), mat(i % 2 ? 'silver' : 'mylar')); L.position.y = -hh + i * h / 5 + 0.03; L.scale.z = 0.55; g.add(L); } break; }
      case 'inflat': { g.add(new T.Mesh(lathe([[0, -hh - h * 0.3], [r * 0.6, -hh - h * 0.2], [r * 1.25, -hh + h * 0.2], [r * 1.25, -hh + h * 0.45], [r * 0.5, hh], [0, hh]]), mat('heat'))); for (let i = 1; i < 5; i++) { const t = new T.Mesh(new T.TorusGeometry(r * (0.3 + i * 0.22), 0.05, 6, 32), mat('mylar')); t.rotation.x = Math.PI / 2; t.position.y = -hh - h * 0.25 + i * h * 0.12; g.add(t); } break; }
      case 'cube': { g.add(box(d.w * 0.8, h, d.w * 0.8, 'silver', 0, 0, 0)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, p2 = box(d.w * 0.66, h * 0.8, 0.01, 'cell', Math.cos(a) * d.w * 0.405, 0, Math.sin(a) * d.w * 0.405); p2.rotation.y = -a + Math.PI / 2; g.add(p2); } for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.04, h * 1.04, 0.04, 'dark', x * d.w * 0.4, 0, z * d.w * 0.4)); break; }
      case 'bus': { g.add(box(d.w * 0.78, h, d.w * 0.78, 'mylar', 0, 0, 0)); g.add(cyl(r * 0.5, r * 0.6, h * 0.12, 'silver', -hh - h * 0.02)); g.add(cyl(r * 0.6, r * 0.5, h * 0.12, 'silver', hh + h * 0.02));
        for (let i = 0; i < 2; i++) g.add(box(d.w * 0.79, h * 0.04, d.w * 0.79, 'dark', 0, (i ? 1 : -1) * h * 0.3, 0)); break; }
      case 'roverBody': { g.add(box(d.w * 0.85, h * 0.45, d.w * 0.6, 'white', 0, h * 0.1, 0)); g.add(box(d.w * 0.86, h * 0.06, d.w * 0.61, 'orange', 0, h * 0.32, 0)); g.add(box(d.w * 0.3, h * 0.25, d.w * 0.3, 'mylar', d.w * 0.2, -h * 0.25, 0));
        g.add(box(d.w * 0.7, 0.06, 0.08, 'dark', 0, -hh + 0.1, d.w * 0.25)); g.add(box(d.w * 0.7, 0.06, 0.08, 'dark', 0, -hh + 0.1, -d.w * 0.25)); break; }
      case 'cockpit': { g.add(new T.Mesh(lathe([[0, hh], [r * 0.35, hh - h * 0.05], [r * 0.75, hh - h * 0.35], [r, -hh + h * 0.2], [r, -hh], [0, -hh]]), mat('white')));
        const bl = new T.Mesh(lathe([[0, hh + 0.001], [r * 0.36, hh - h * 0.05], [r * 0.6, hh - h * 0.25]]), mat('black')); g.add(bl);
        for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.3, wdw = box(0.05, h * 0.12, r * 0.22, 'glass', Math.cos(a) * r * 0.8, hh - h * 0.42, Math.sin(a) * r * 0.8); wdw.rotation.y = -a; g.add(wdw); } break; }
      case 'mirror': { g.add(cyl(r * 0.35, r * 0.4, h * 0.3, 'dark', -hh + h * 0.15)); const hx = r * 0.27;
        for (let q = -2; q <= 2; q++) for (let k = -2; k <= 2; k++) { const x = q * hx * 1.5, z = (k + (q % 2 ? 0.5 : 0)) * hx * 1.73; if (Math.hypot(x, z) > r * 0.95 || (q === 0 && k === 0)) continue; const sg = new T.Mesh(new T.CylinderGeometry(hx * 0.95, hx * 0.95, 0.06, 6), mat('gold')); sg.position.set(x, -hh + h * 0.35 + Math.hypot(x, z) * 0.12, z); sg.rotation.y = Math.PI / 6; g.add(sg); }
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, st = cyl(0.03, 0.03, h * 0.7, 'silver', 0); st.position.set(Math.cos(a) * r * 0.45, -hh + h * 0.65, Math.sin(a) * r * 0.45); st.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); g.add(st); }
        g.add(cyl(r * 0.12, r * 0.12, 0.08, 'gold', hh - h * 0.02)); break; }
      case 'gw': { g.add(cyl(r * 0.6, r * 0.6, h, 'mylar', 0)); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, arm = box(r * 1.4, 0.08, 0.08, 'silver', Math.cos(a) * r * 1.1, hh * 0.6, Math.sin(a) * r * 1.1); arm.rotation.y = -a; g.add(arm); const tip = sph(0.18, 'gold', Math.cos(a) * r * 1.8, hh * 0.6, Math.sin(a) * r * 1.8); g.add(tip); const beam = box(0.02, 0.02, r * 3.1, 'glow', Math.cos(a + TAU / 6) * r * 0.9, hh * 0.6, Math.sin(a + TAU / 6) * r * 0.9); beam.rotation.y = -(a + TAU / 6) + Math.PI / 2; g.add(beam); } break; }
      case 'oreTank': { g.add(cyl(r, r, h, 'dark', 0, 16)); for (const yy of [-0.35, 0, 0.35]) g.add(cyl(r * 1.01, r * 1.01, h * 0.06, 'copper', yy * h, 16)); break; }
      case 'hub': { g.add(box(d.w * 0.92, h * 0.92, d.w * 0.92, 'white', 0, 0, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.12, h, 0.12, 'silver', sx * d.w * 0.46, 0, sz * d.w * 0.46));
        g.add(cyl(r * 0.6, r * 0.6, h * 0.08, 'dark', hh - h * 0.04)); g.add(cyl(r * 0.6, r * 0.6, h * 0.08, 'dark', -hh + h * 0.04));
        for (const sx of [-1, 1]) { const ring = cyl(r * 0.5, r * 0.55, 0.18, 'dark', 0); ring.rotation.z = Math.PI / 2; ring.position.x = sx * d.w * 0.5; g.add(ring); const yl = cyl(r * 0.52, r * 0.52, 0.06, 'yellow', 0); yl.rotation.z = Math.PI / 2; yl.position.x = sx * (d.w * 0.5 + 0.1); g.add(yl); }
        for (const sz of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(r * 0.22, 18), mat('glass')); w.position.set(0, 0, sz * d.w * 0.465); if (sz < 0) w.rotation.y = Math.PI; g.add(w); }
        g.add(box(d.w * 0.93, h * 0.08, d.w * 0.93, 'orange', 0, h * 0.3, 0)); break; }
      default: g.add(cyl(r, r, h, 'white'));
    }
    detailPass(g, d, r, h);
    return g;
  }
  /* Détails communs : cadre sombre autour de chaque hublot, mains courantes et prises EVA sur les modules habitables. */
  const RAILS = { hab: 1, lab: 1, stationHab: 1, stationCore: 1, baseHab: 1, bioMod: 1, hypatie: 1 };
  function detailPass(g, d, r, h) { const glass = mat('glass'), add = [];
    g.traverse(o => { if (o.isMesh && o.material === glass && o.geometry.type === 'CircleGeometry') { const rw = o.geometry.parameters.radius, f = new T.Mesh(new T.TorusGeometry(rw * 1.04, rw * 0.13, 6, 24), mat('dark')); f.position.copy(o.position); f.quaternion.copy(o.quaternion); add.push([o.parent, f]); } });
    for (const [p, f] of add) p.add(f);
    if (RAILS[d.shape] && r > 0.4) { const n = 6, L = Math.min(h * 0.55, 1.6), rr = r * 1.07;
      for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, y0 = (k % 2 ? 0.18 : -0.2) * h, rail = box(0.035, L, 0.035, 'yellow', Math.cos(a) * rr, y0, Math.sin(a) * rr); g.add(rail);
        for (const t of [-0.45, 0, 0.45]) g.add(box(0.025, 0.025, 0.06, 'yellow', Math.cos(a) * (rr - 0.035), y0 + t * L, Math.sin(a) * (rr - 0.035)).rotateY(-a)); }
      const gf = cyl(0.14, 0.14, 0.04, 'dark', 0, 12); gf.rotation.z = Math.PI / 2; gf.position.set(r * 1.02, h * 0.3, 0); g.add(gf); const pin = cyl(0.03, 0.03, 0.18, 'silver', 0, 6); pin.rotation.z = Math.PI / 2; pin.position.set(r * 1.1, h * 0.3, 0); g.add(pin); } }
  /* Pièce radiale : fixée en x = 0 (surface), s'étend vers +x. */
  function buildRadialPart(d) {
    const g = new T.Group(), h = d.h, hh = h / 2, w = d.w;
    switch (d.shape) {
      case 'srbRad': { const r = w / 2; g.add(cyl(r, r, h * 0.8, 'white', 0)); g.add(new T.Mesh(new T.ConeGeometry(r, h * 0.12, SEG), mat('white'))); g.children[1].position.y = hh * 0.8 + h * 0.06;
        g.add(cyl(r * 1.01, r * 1.01, h * 0.04, 'red', hh * 0.5)); g.add(cyl(r * 0.35, r * 0.65, h * 0.1, 'dark', -hh * 0.8 - h * 0.05));
        g.children.forEach(o => o.position.x = r); g.userData.nozzle = { y: -hh * 0.8 - h * 0.1, r: r * 0.65, x: r }; g.add(box(0.12, 0.3, 0.12, 'dark', 0.06, 0, 0)); break; }
      case 'arm': { // bras robotique : embase, deux segments, poignet et pince
        g.add(box(0.2, 0.3, 0.3, 'silver', 0.1)); const L = d.arm ? Math.min(3.2, d.arm * 0.22) : 2;
        g.add(cyl(0.07, 0.07, L, 'white', 0)); g.children[1].rotation.z = Math.PI / 2; g.children[1].position.x = 0.2 + L / 2;
        const e = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), mat('dark')); e.position.x = 0.2 + L; g.add(e);
        const s2 = cyl(0.055, 0.055, L * 0.8, 'white', 0); s2.rotation.z = Math.PI / 2 + 0.5; s2.position.set(0.2 + L + Math.cos(0.5) * L * 0.4, Math.sin(0.5) * L * 0.4, 0); g.add(s2);
        const cl = box(0.18, 0.18, 0.22, 'gold', 0.2 + L + Math.cos(0.5) * L * 0.8, Math.sin(0.5) * L * 0.8, 0); g.add(cl); break; }
      case 'xeRad': { g.add(box(0.12, 0.1, 0.1, 'silver', 0.06)); g.add(sph(w * 0.46, 'comp', 0.12 + w * 0.46, 0, 0)); g.add(cyl(w * 0.47, w * 0.47, w * 0.08, 'gold', 0)); g.children[2].position.x = 0.12 + w * 0.46; break; }
      case 'solarFixed': g.add(box(0.03, h, w, 'cell', 0.03)); g.add(box(0.02, h + 0.03, w + 0.03, 'silver', 0.012)); break;
      case 'solarRoll': { const L = d.panel || 4; g.add(box(0.2, 0.08, 0.08, 'silver', 0.1)); g.add(cyl(0.06, 0.06, h, 'dark', 0)); g.children[1].position.x = 0.22; g.children[1].position.y = 0;
        const p = box(L, 0.01, h * 0.9, 'cell', 0.25 + L / 2, 0, 0); g.add(p); g.add(cyl(0.06, 0.06, h, 'dark', 0)); g.children[3].position.x = 0.27 + L; break; }
      case 'solarConc': { const L = d.panel || 4; g.add(box(0.3, 0.06, 0.06, 'silver', 0.15)); for (let i = 0; i < 4; i++) { const x0 = 0.35 + i * L / 4 + L / 8, pn = box(L / 4 - 0.04, 0.02, h, 'cell', x0, 0, 0); g.add(pn); const m1 = box(L / 4 - 0.06, 0.01, h * 0.25, 'silver', x0, 0.08, h * 0.45); m1.rotation.x = -0.6; g.add(m1); const m2 = m1.clone(); m2.position.z = -h * 0.45; m2.rotation.x = 0.6; g.add(m2); } break; }
      case 'capacitor': { for (let i = 0; i < 3; i++) { const c = cyl(w * 0.15, w * 0.15, h, i === 1 ? 'navy' : 'dark', 0); c.position.set(w * 0.18, 0, (i - 1) * w * 0.32); g.add(c); } break; }
      case 'heatpipe': { const c = cyl(0.03, 0.03, h, 'copper', 0); c.position.x = 0.12; g.add(c); g.add(box(0.1, 0.04, 0.04, 'silver', 0.06, hh * 0.8)); g.add(box(0.1, 0.04, 0.04, 'silver', 0.06, -hh * 0.8)); for (let i = 0; i < 5; i++) g.add(box(0.12, 0.01, 0.12, 'silver', 0.12, -hh * 0.7 + i * h * 0.35, 0)); break; }
      case 'radiator': { const L = d.panel || 1; g.add(box(0.12, 0.08, 0.08, 'silver', 0.06)); const pn = box(L, 0.025, h, 'white', 0.12 + L / 2, 0, 0); pn.rotation.x = Math.PI / 2; pn.rotation.z = 0; pn.rotation.set(Math.PI / 2, 0, 0); pn.scale.set(1, 1, 1); g.add(pn);
        const n = Math.max(3, Math.round(L * 3)); for (let i = 0; i <= n; i++) { const ln = box(0.012, h, 0.035, 'copper', 0.12 + i * L / n, 0, 0); g.add(ln); } break; }
      case 'louver': { g.add(box(0.06, h, w, 'dark', 0.03)); for (let i = 0; i < 6; i++) { const sl = box(0.02, h * 0.12, w * 0.9, 'silver', 0.08, -hh + (i + 0.5) * h / 6, 0); sl.rotation.z = 0.5; g.add(sl); } break; }
      case 'mli': { const m = new T.Mesh(new T.SphereGeometry(w * 0.5, 14, 10), mat('mylar')); m.scale.set(0.35, h / w, 1); m.position.x = w * 0.15; g.add(m); break; }
      case 'tiles': { for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) g.add(box(0.04, h / 4 * 0.94, w / 3 * 0.94, (i + k) % 3 ? 'black' : 'tile', 0.02, -hh + (i + 0.5) * h / 4, (k - 1) * w / 3)); break; }
      case 'wheel': { const R = h / 2; g.add(box(R * 0.8, 0.08, 0.08, 'silver', R * 0.4, R * 0.2)); const tire = new T.Mesh(new T.CylinderGeometry(R, R, R * 0.7, 20), mat('black')); tire.rotation.z = Math.PI / 2; tire.position.set(R * 0.95, -R * 0.2, 0); tire.rotation.set(0, 0, Math.PI / 2); g.add(tire);
        const hub = new T.Mesh(new T.CylinderGeometry(R * 0.55, R * 0.55, R * 0.72, 12), mat('silver')); hub.rotation.z = Math.PI / 2; hub.position.copy(tire.position); g.add(hub);
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, gr = box(R * 0.7, 0.04, 0.06, 'dark', R * 0.95, -R * 0.2 + Math.sin(a) * R, Math.cos(a) * R); gr.rotation.x = -a; g.add(gr); } break; }
      case 'wing': { const sh = new T.Shape(); sh.moveTo(0, hh); sh.lineTo(0, -hh); sh.lineTo(w, -hh + h * 0.08); sh.lineTo(w * 0.92, -hh + h * 0.3); sh.lineTo(0, hh);
        const geo = new T.ExtrudeGeometry(sh, { depth: Math.max(0.08, w * 0.05), bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }); geo.translate(0, 0, -Math.max(0.08, w * 0.05) / 2); g.add(new T.Mesh(geo, mat('white')));
        const lead = new T.Shape(); lead.moveTo(0, hh); lead.lineTo(w * 0.92, -hh + h * 0.3); lead.lineTo(w * 0.86, -hh + h * 0.3); lead.lineTo(0, hh - h * 0.12); const lg = new T.ExtrudeGeometry(lead, { depth: Math.max(0.1, w * 0.06), bevelEnabled: false }); lg.translate(0, 0, -Math.max(0.1, w * 0.06) / 2); g.add(new T.Mesh(lg, mat('black'))); break; }
      case 'aurora': { g.add(box(w * 0.18, h * 0.9, w * 0.6, 'navy', w * 0.09)); g.add(box(w * 0.3, h * 0.08, w * 0.5, 'silver', w * 0.2, -hh * 0.75));
        const body = cyl(w * 0.22, w * 0.26, h * 0.55, 'white', 0); body.position.x = w * 0.45; g.add(body);
        const dome = new T.Mesh(new T.SphereGeometry(w * 0.2, 20, 10, 0, TAU, 0, Math.PI / 2), mat('glass')); dome.position.set(w * 0.45, h * 0.275, 0); g.add(dome);
        const bf = cyl(w * 0.3, w * 0.24, h * 0.12, 'black', h * 0.22, 20, true); bf.position.x = w * 0.45; bf.material = mat('black').clone(); bf.material.side = T.DoubleSide; g.add(bf);
        for (const z of [-1, 1]) { const f = box(w * 0.04, h * 0.4, w * 0.04, 'silver', w * 0.3, -h * 0.1, z * w * 0.18); g.add(f); }
        g.add(box(w * 0.05, h * 0.05, w * 0.05, 'red', w * 0.6, -h * 0.2, w * 0.15)); break; }
      case 'cosmic': { g.add(box(w * 0.5, h * 0.9, w * 0.8, 'gold', w * 0.25));
        for (let i = 0; i < 5; i++) g.add(box(w * 0.56, h * 0.035, w * 0.7, i % 2 ? 'dark' : 'silver', w * 0.3, -hh * 0.6 + i * h * 0.16));
        const sc = cyl(w * 0.14, w * 0.14, h * 0.7, 'frost', 0); sc.position.set(w * 0.68, 0, 0); g.add(sc);
        const pm = cyl(w * 0.1, w * 0.12, h * 0.15, 'dark', -hh * 0.5); pm.position.x = w * 0.68; g.add(pm);
        const cab = new T.Mesh(new T.TorusGeometry(w * 0.12, w * 0.015, 6, 12, Math.PI), mat('black')); cab.position.set(w * 0.55, -hh * 0.75, w * 0.2); g.add(cab); break; }
      case 'radioDish': { g.add(box(w * 0.12, h * 0.5, w * 0.3, 'silver', w * 0.06)); const mast = cyl(w * 0.04, w * 0.05, w * 0.4, 'silver', 0); mast.rotation.z = Math.PI / 2; mast.position.x = w * 0.25; g.add(mast);
        const R0 = w * 0.48, dg = new T.Group(); const bowl = new T.Mesh(lathe(Array.from({ length: 9 }, (_, i) => { const x = R0 * i / 8; return [x, x * x / (R0 * 1.6)]; }), 28), mat('white').clone()); bowl.material.side = T.DoubleSide; dg.add(bowl);
        const rim = new T.Mesh(new T.TorusGeometry(R0, w * 0.015, 6, 28), mat('silver')); rim.rotation.x = Math.PI / 2; rim.position.y = R0 / 1.6; dg.add(rim);
        for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, st = cyl(w * 0.008, w * 0.008, R0 * 1.05, 'silver', 0); st.position.set(Math.cos(a) * R0 * 0.45, R0 * 0.55, Math.sin(a) * R0 * 0.45); st.lookAt(0, R0 * 0.95, 0); st.rotateX(Math.PI / 2); dg.add(st); }
        const horn = cyl(w * 0.03, w * 0.06, w * 0.1, 'gold', R0 * 0.9); dg.add(horn); dg.rotation.z = -Math.PI / 2 + 0.5; dg.position.x = w * 0.45; g.add(dg); break; }
      case 'corer': { g.add(box(w * 0.14, h * 0.8, w * 0.5, 'dark', w * 0.07, h * 0.05));
        for (const z of [-1, 1]) g.add(box(w * 0.05, h * 1.0, w * 0.05, 'silver', w * 0.55, 0, z * w * 0.2));
        g.add(box(w * 0.5, w * 0.05, w * 0.5, 'silver', w * 0.35, hh * 0.9)); g.add(box(w * 0.5, w * 0.05, w * 0.5, 'silver', w * 0.35, -hh * 0.55));
        const mot = box(w * 0.3, h * 0.2, w * 0.3, 'yellow', w * 0.55, hh * 0.6); g.add(mot); g.add(box(w * 0.32, h * 0.04, w * 0.32, 'black', w * 0.55, hh * 0.45));
        const rod = cyl(w * 0.04, w * 0.04, h * 1.1, 'silver', -h * 0.05); rod.position.x = w * 0.55; g.add(rod);
        const bit = cyl(w * 0.07, w * 0.06, h * 0.15, 'copper', -hh - h * 0.05); bit.position.x = w * 0.55; g.add(bit);
        const car = cyl(w * 0.16, w * 0.16, h * 0.08, 'white', -hh * 0.2, 16); car.position.set(w * 0.25, -hh * 0.2, w * 0.28); g.add(car);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, t = cyl(w * 0.025, w * 0.025, h * 0.12, 'glass', -hh * 0.12); t.position.set(w * 0.25 + Math.cos(a) * w * 0.11, -hh * 0.12, w * 0.28 + Math.sin(a) * w * 0.11); g.add(t); } break; }
      case 'inst': { const C = d.col || 'white', L = d.look || 'box';
        if (L === 'box') { g.add(box(w * 0.5, h, w, C, w * 0.25)); g.add(box(w * 0.51, h * 0.12, w * 0.6, 'silver', w * 0.25, hh * 0.6)); }
        else if (L === 'cyl') { const c = cyl(w * 0.3, w * 0.3, h, C, 0); c.position.x = w * 0.35; g.add(c); g.add(box(0.1, h * 0.3, 0.1, 'silver', 0.05)); }
        else if (L === 'wheelR') { g.add(box(0.06, h * 0.6, w * 0.6, 'silver', 0.03)); const t = new T.Mesh(new T.CylinderGeometry(w * 0.42, w * 0.42, w * 0.25, 16), mat(C)); t.rotation.z = Math.PI / 2; t.position.x = w * 0.2; g.add(t); }
        else if (L === 'cam') { g.add(box(w * 0.5, h * 0.7, w * 0.7, C, w * 0.25)); const lens = cyl(w * 0.2, w * 0.25, w * 0.35, 'dark', 0); lens.rotation.z = -Math.PI / 2; lens.position.set(w * 0.62, 0, 0); g.add(lens); const gl2 = new T.Mesh(new T.CircleGeometry(w * 0.17, 16), mat('glass')); gl2.position.set(w * 0.8, 0, 0); gl2.rotation.y = Math.PI / 2; g.add(gl2); }
        else if (L === 'panel') { g.add(box(0.03, h, w, C, 0.04)); g.add(box(0.05, 0.05, 0.05, 'silver', 0.02)); }
        else if (L === 'tube') { const t = cyl(w * 0.3, w * 0.3, h, C, 0); t.position.x = w * 0.4; g.add(t); const ap = new T.Mesh(new T.CircleGeometry(w * 0.26, 18), mat('glass')); ap.rotation.x = -Math.PI / 2; ap.position.set(w * 0.4, hh + 0.002, 0); g.add(ap); g.add(box(w * 0.15, h * 0.4, w * 0.2, 'silver', w * 0.08)); }
        else if (L === 'boom') { const bL = h * 3.2, b2 = box(bL, 0.025, 0.025, 'silver', bL / 2, 0, 0); g.add(b2); for (let i = 1; i < 4; i++) g.add(box(0.012, 0.05, 0.05, 'dark', i * bL / 4, 0, 0)); g.add(cyl(0.06, 0.06, 0.15, C, 0)); g.children[g.children.length - 1].position.x = bL; }
        else if (L === 'det') { g.add(box(w * 0.5, h * 0.8, w * 0.8, C, w * 0.25)); const cn = new T.Mesh(new T.ConeGeometry(w * 0.25, w * 0.4, 14, 1, true), mat('dark')); cn.rotation.z = Math.PI / 2; cn.position.x = w * 0.68; g.add(cn); }
        else if (L === 'sphere') { g.add(box(0.12, 0.08, 0.08, 'silver', 0.06)); g.add(sph(w * 0.38, C, 0.12 + w * 0.38, 0, 0)); g.add(new T.Mesh(new T.TorusGeometry(w * 0.39, 0.02, 6, 24), mat('dark'))); g.children[2].position.x = 0.12 + w * 0.38; g.children[2].rotation.y = Math.PI / 2; }
        else if (L === 'radarP') { g.add(box(0.15, 0.1, 0.1, 'silver', 0.07)); const pn = box(0.05, h, w, C, 0.18, 0, 0); g.add(pn); for (let i = 0; i < 6; i++) g.add(box(0.06, 0.02, w, 'gold', 0.18, -hh + (i + 0.5) * h / 6, 0)); }
        else if (L === 'interf') { g.add(box(0.3, 0.06, 0.06, 'silver', 0.15)); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, x = 0.3 + w * 0.5 + Math.cos(a) * w * 0.4, z = Math.sin(a) * w * 0.4; g.add(cyl(w * 0.14, w * 0.14, 0.05, C, 0)); g.children[g.children.length - 1].position.set(x, 0, z); } g.add(box(w * 0.9, 0.03, 0.03, 'silver', 0.3 + w * 0.5, 0, 0)); }
        else if (L === 'arm') { g.add(box(0.1, 0.1, 0.1, 'dark', 0.05)); const s1 = box(w * 0.9, 0.05, 0.05, C, 0.1 + w * 0.45, 0, 0); g.add(s1); const s2 = box(0.05, h * 0.6, 0.05, C, 0.1 + w * 0.9, -h * 0.3, 0); g.add(s2); g.add(sph(0.08, 'gold', 0.1 + w * 0.9, -h * 0.62, 0)); }
        else if (L === 'mast') { const m1 = cyl(0.03, 0.03, h, 'silver', 0); m1.position.x = 0.12; g.add(m1); g.add(box(0.12, 0.06, 0.06, 'silver', 0.06, -hh * 0.8)); g.add(box(0.12, 0.12, 0.22, C, 0.14, hh)); if (d.exp === 'meteo') { for (let i = 0; i < 3; i++) { const cu = sph(0.035, 'white', 0.12 + Math.cos(i * 2.1) * 0.12, hh * 0.6, Math.sin(i * 2.1) * 0.12); g.add(cu); } } }
        else if (L === 'plants') { g.add(box(w * 0.5, h, w, C, w * 0.25)); const gl3 = box(w * 0.02, h * 0.7, w * 0.8, 'greenGlass', w * 0.51, 0, 0); g.add(gl3); for (let i = 0; i < 4; i++) g.add(sph(w * 0.09, 'green', w * 0.38, -h * 0.2 + (i % 2) * h * 0.3, (i - 1.5) * w * 0.18)); }
        break; }
      case 'battery': g.add(box(0.12, h, w, 'dark', 0.06)); g.add(box(0.13, h * 0.2, w * 0.8, 'yellow', 0.065, h * 0.25)); break;
      case 'solar': case 'solarL': { const L = d.panel || (d.shape === 'solarL' ? 3.2 : 1.6); g.add(box(0.06, 0.06, 0.4, 'silver', 0.15)); const p = box(L, 0.03, h, 'cell', 0.3 + L / 2, 0, 0); g.add(p);
        const fr = new T.Mesh(new T.BoxGeometry(L + 0.04, 0.025, h + 0.04), mat('silver')); fr.position.copy(p.position); fr.position.y -= 0.01; g.add(fr);
        for (let i = 1; i < (d.shape === 'solarL' ? 6 : 3); i++) g.add(box(0.015, 0.035, h, 'silver', 0.3 + i * L / (d.shape === 'solarL' ? 6 : 3), 0, 0)); break; }
      case 'rtg': { g.add(cyl(0.12, 0.12, h, 'dark', 0)); g.children[0].position.x = 0.3; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const f = box(0.3, h * 0.9, 0.02, 'silver', 0.3 + Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14); f.rotation.y = -a; g.add(f); } g.add(box(0.3, 0.06, 0.06, 'silver', 0.15)); break; }
      case 'whip': g.add(box(0.1, 0.1, 0.1, 'dark', 0.05)); g.add(cyl(0.012, 0.02, h, 'silver', hh)); g.children[1].position.x = 0.07; break;
      case 'dish': case 'dishL': { const R2 = w / 2; g.add(box(0.25, 0.08, 0.08, 'silver', 0.12)); const dsh = new T.Mesh(new T.SphereGeometry(R2, 24, 8, 0, TAU, 0, 0.5), mat('white')); dsh.material = mat('white'); dsh.rotation.z = -Math.PI / 2; dsh.position.x = 0.25 + R2 * Math.cos(0.5) * 0 + 0.05; dsh.scale.set(1, 1, 1);
        const dg = new T.Group(); dg.add(dsh); dsh.position.set(-R2 * 0.88, 0, 0); dg.position.x = 0.3 + R2 * 0.95; g.add(dg); g.add(cyl(0.015, 0.015, R2 * 0.9, 'dark', 0)); g.children[2].rotation.z = Math.PI / 2; g.children[2].position.x = 0.3 + R2 * 0.5; break; }
      case 'thermo': g.add(box(0.1, h, w, 'dark', 0.05)); g.add(cyl(0.015, 0.015, h * 0.9, 'copper', 0)); g.children[1].position.x = 0.14; break;
      case 'baro': g.add(box(0.08, h * 0.6, w * 0.6, 'dark', 0.04)); g.add(sph(w * 0.35, 'silver', 0.08 + w * 0.3, 0, 0)); break;
      case 'bio': g.add(cyl(w / 2, w / 2, h, 'white', 0)); g.children[0].position.x = w / 2; g.add(new T.Mesh(new T.CircleGeometry(w * 0.2, 16), mat('glass'))); g.children[1].position.set(w / 2, 0, w / 2 + 0.005); break;
      case 'seis': g.add(box(0.12, h, w, 'gold', 0.06)); g.add(cyl(0.03, 0.01, h * 1.2, 'silver', -h * 0.7)); g.children[1].position.x = 0.1; break;
      case 'grav': g.add(box(0.1, h, w, 'dark', 0.05)); g.add(sph(w * 0.3, 'gold', 0.1 + w * 0.25, 0, 0)); break;
      case 'tele': { const t = cyl(w / 2, w / 2, h, 'white', 0); t.position.x = w / 2 + 0.06; g.add(t); const l = new T.Mesh(new T.CircleGeometry(w * 0.42, 20), mat('glass')); l.rotation.x = -Math.PI / 2; l.position.set(w / 2 + 0.06, hh + 0.001, 0); g.add(l); break; }
      case 'box': g.add(box(w * 0.5, h, w, 'white', w * 0.25)); g.add(box(w * 0.51, h * 0.2, w * 1.01, 'orange', w * 0.25, 0)); break;
      case 'chuteR': { g.add(cyl(w / 2, w / 2, h * 0.8, 'white', -h * 0.1)); g.children[0].position.x = w / 2; const cap = new T.Mesh(new T.SphereGeometry(w / 2, 14, 7, 0, TAU, 0, Math.PI / 2), mat('red')); cap.position.set(w / 2, hh * 0.6, 0); g.add(cap);
        g.add(cyl(w * 0.53, w * 0.53, h * 0.05, 'dark', hh * 0.35)); g.children[2].position.x = w / 2; g.add(box(0.06, h * 0.5, 0.08, 'silver', 0.03, 0, 0)); g.userData.chuteCap = cap; g.userData.chuteTop = { x: w / 2, y: hh * 0.6 }; break; }
      case 'leg': { const strut = cyl(0.05, 0.05, h, 'silver', 0); strut.position.set(0.35, -h * 0.25, 0); strut.rotation.z = 0.35; g.add(strut);
        const st2 = cyl(0.03, 0.03, h * 0.6, 'dark', 0); st2.position.set(0.15, -h * 0.15, 0); st2.rotation.z = 0.9; g.add(st2);
        const foot = cyl(0.2, 0.24, 0.06, 'dark', 0); foot.position.set(0.35 + Math.sin(0.35) * h * 0.5, -h * 0.25 - Math.cos(0.35) * h * 0.5, 0); g.add(foot); g.add(box(0.12, 0.3, 0.2, 'dark', 0.06, 0.2, 0)); break; }
      case 'radTank': { const r = w / 2; const t = new T.Mesh(lathe([[0, -hh], [r * 0.6, -hh], [r, -hh + r * 0.6], [r, hh - r * 0.6], [r * 0.6, hh], [0, hh]]), mat('white')); t.position.x = r + 0.05; g.add(t);
        g.add(cyl(r * 1.01, r * 1.01, 0.06, 'navy', 0)); g.children[1].position.x = r + 0.05; g.add(box(0.1, h * 0.5, 0.12, 'dark', 0.05)); break; }
      case 'radEngine': { const r = w / 2; g.add(box(0.12, h * 0.5, 0.2, 'dark', 0.06, h * 0.15)); const m = cyl(r * 0.6, r * 0.6, h * 0.3, 'dark', hh - h * 0.15); m.position.x = r + 0.1; g.add(m);
        const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([r * 0.25 + r * 0.75 * Math.pow(t, 1.3), hh - h * 0.3 - t * h * 0.7]); } const bell = new T.Mesh(lathe(pts.reverse()), mat('bell')); bell.position.x = r + 0.1; g.add(bell);
        g.userData.nozzle = { y: -hh, r, x: r + 0.1 }; break; }
      case 'fin': { const sh = new T.Shape(); sh.moveTo(0, hh); sh.lineTo(0, -hh); sh.lineTo(w, -hh - h * 0.12); sh.lineTo(w, -hh + h * 0.25); sh.lineTo(0, hh);
        const geo = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); geo.translate(0, 0, -0.025); const f = new T.Mesh(geo, mat('white')); g.add(f);
        const edge = box(0.04, h * 0.3, 0.06, 'orange', w * 0.98, -hh + h * 0.05, 0); g.add(edge); break; }
      case 'rcs': { g.add(box(0.14, h, w, 'dark', 0.07)); for (const [x, y, z] of [[0.2, 0, 0], [0.12, h * 0.45, 0], [0.12, -h * 0.45, 0], [0.12, 0, w * 0.45]]) { const nz = new T.Mesh(new T.ConeGeometry(0.04, 0.1, 8), mat('silver')); nz.position.set(x, y, z); nz.rotation.z = x > 0.15 ? -Math.PI / 2 : 0; if (y < 0) nz.rotation.z = Math.PI; g.add(nz); } break; }
      case 'link': { g.add(box(0.2, h, w, 'dark', 0.1)); const coil = new T.Mesh(new T.TorusGeometry(w * 0.3, 0.04, 6, 16), mat('orange')); coil.position.x = 0.22; coil.rotation.y = Math.PI / 2; g.add(coil); break; }
      case 'drill': { g.add(box(0.12, h * 0.6, 0.3, 'dark', 0.06, h * 0.1)); const arm = box(0.4, 0.12, 0.12, 'yellow', 0.25, h * 0.35); g.add(arm); const shaft = cyl(0.09, 0.09, h * 0.9, 'silver', -h * 0.05); shaft.position.x = 0.45; g.add(shaft);
        const bit = new T.Mesh(new T.ConeGeometry(0.18, 0.5, 12), mat('copper')); bit.rotation.x = Math.PI; bit.position.set(0.45, -hh - 0.1, 0); g.add(bit); break; }
      case 'fuelcell': g.add(box(0.3, h, w, 'silver', 0.15)); for (let i = 0; i < 3; i++) { const c = cyl(0.07, 0.07, h * 0.9, 'gold', 0); c.position.set(0.36, 0, (i - 1) * w * 0.3); g.add(c); } break;
      default: g.add(box(0.2, h, w, 'white', 0.1));
    }
    return g;
  }
  /* ---- Montage radial : hauteur, surface réelle, pylônes ---- */
  const ANCH = { leg: 'bot', wheel: 'bot', fin: 'bot', chuteR: 'top' };
  // Position verticale et décalage angulaire de chaque groupe radial sur une pièce de hauteur H.
  /* v38 : modèle propre à chaque pièce (js/models.js) — ajouté après la forme de base. */
  GFX.K = { T, mat, cyl, box, sph, lathe, boltRing, decal, TAU, SEG, QL: () => QL() };
  { const bS = buildStackPart, bR = buildRadialPart;
    /* fusion des détails ajoutés : un seul objet à dessiner par matériau (moins d'appels de rendu sur iPhone) */
    const _mi = new T.Matrix4(), _mm = new T.Matrix4();
    function mergeAdded(g, orig) {
      g.updateMatrixWorld(true); _mi.copy(g.matrixWorld).invert(); const by = new Map(), drop = [];
      const skip = o => { for (let q = o; q && q !== g; q = q.parent) if (q.userData && (q.userData.heat || q.userData.keep || q === g.userData.spin)) return true; return false; };
      for (const c of g.children) { if (orig.has(c)) continue; c.traverse(o => { if (!o.isMesh || skip(o) || !o.geometry.attributes.uv) return; let L = by.get(o.material); if (!L) by.set(o.material, L = []); L.push(o); }); }
      for (const [m, L] of by) { if (L.length < 2) continue; const P = [], N = [], U = [];
        for (const o of L) { _mm.multiplyMatrices(_mi, o.matrixWorld); const ge = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); ge.applyMatrix4(_mm);
          P.push(ge.attributes.position.array); N.push(ge.attributes.normal.array); U.push(ge.attributes.uv.array); drop.push(o); }
        const cat = A => { let n = 0; for (const a of A) n += a.length; const r = new Float32Array(n); let k = 0; for (const a of A) { r.set(a, k); k += a.length; } return r; };
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(cat(P), 3)); bg.setAttribute('normal', new T.BufferAttribute(cat(N), 3)); bg.setAttribute('uv', new T.BufferAttribute(cat(U), 2));
        const mo = new T.Mesh(bg, m); mo.userData.merged = true; g.add(mo); }
      for (const o of drop) if (o.parent) o.parent.remove(o);
      for (const c of g.children.slice()) if (!orig.has(c) && c.isGroup && !c.children.length) g.remove(c);
    }
    const NOMERGE = { leg: 1, solar: 1, solarL: 1, solarRoll: 1, solarConc: 1, dish: 1, dishL: 1, radiator: 1, arm: 1, drill: 1 };
    function applyModel(g, d, inst) { const f = GFX.partModel && GFX.partModel[d.id]; if (!f) return g; const orig = new Set(g.children);
      try { f(g, d, GFX.K, inst); if (!NOMERGE[d.shape] && GFX.mergeParts !== false) mergeAdded(g, orig); } catch (e) { console.error('modèle ' + d.id, e); } return g; }
    buildStackPart = function (d, inst) { return applyModel(bS(d, inst), d, inst); };
    buildRadialPart = function (d) { return applyModel(bR(d), d, null); }; }
  function radLayout(rads, H) {
    const free = rads.map((g, j) => j).filter(j => !ANCH[PARTS[rads[j].id].shape]), seen = {};
    return rads.map((g, j) => { const gd = PARTS[g.id], an = ANCH[gd.shape] || 'free', n = g.n || 1; let y;
      if (an === 'bot') y = gd.shape === 'leg' ? -H * 0.3 : gd.shape === 'wheel' ? -H * 0.25 : -H / 2 + Math.min(gd.h, H) * 0.5;
      else if (an === 'top') y = H / 2 - Math.min(gd.h, H) * 0.55;
      else { const F = free.length, q = free.indexOf(j), span = Math.max(0, H - Math.min(gd.h, H)) * 0.9; y = F <= 1 ? 0 : span * ((q + 0.5) / F - 0.5); }
      y = clamp(y + (g.y || 0) * H, -H / 2, H / 2);
      const key = an + ':' + Math.round(y * 4), c = seen[key] || 0; seen[key] = c + 1;
      return { y, a: (g.a || 0) + c * Math.PI / n }; });
  }
  const RC = new T.Raycaster(), RV0 = new T.Vector3(), RV1 = new T.Vector3();
  // Rayon de la coque à la hauteur y et l'angle ph (lancer de rayon vers l'axe), avec la pente pour incliner la pièce.
  function surfHit(m, y, ph, fb, w) {
    const R0 = (w || 1) * 1.5 + 2, c = Math.cos(ph), sn = Math.sin(ph); const par = m.parent; m.parent = null; m.updateMatrixWorld(true);
    RV0.set(c * R0, y, sn * R0); RV1.set(-c, 0, -sn); RC.set(RV0, RV1); RC.far = R0 + 0.5;
    const hits = RC.intersectObject(m, true).filter(h => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return !(h.object.material && h.object.material.transparent && h.object.material.opacity < 0.5); });
    m.parent = par; if (par) m.updateMatrixWorld(true);
    if (!hits.length) return { r: fb, tilt: 0 }; const H = hits[0], r = R0 - H.distance; if (r < 0.05 || r > fb * 1.6 + 0.2) return { r: fb, tilt: 0 };
    let tilt = 0; if (H.face) { const nn = H.face.normal.clone().transformDirection(H.object.matrixWorld), hz = nn.x * c + nn.z * sn; if (hz > 0.2) tilt = Math.atan2(nn.y, hz); }
    return { r, tilt };
  }
  const NO_TILT = { leg: 1, wheel: 1, sideCore: 1, srbRad: 1, radTank: 1, wing: 1, fin: 1, solarRoll: 1, solarConc: 1, solar: 1, solarL: 1, dish: 1, dishL: 1, radiator: 1, drill: 1, xeRad: 1, radEngine: 1 };
  const TILT_OK = gd => !NO_TILT[gd.shape] && gd.h < 1.3;
  // Boosters et réservoirs latéraux : écartés de la coque et tenus par deux pylônes à boulons pyrotechniques.
  const PYLON = { sideCore: 1, srbRad: 1, radTank: 1, xeRad: 0 };
  function addPylons(g, gd) {
    const gap = 0.14, h = gd.h; for (const o of g.children) o.position.x += gap;
    for (const yy of [h * 0.3, -h * 0.28]) { const pl = box(gap + 0.06, 0.1, Math.min(0.3, gd.w * 0.35), 'dark', (gap + 0.06) / 2, yy, 0); g.add(pl);
      g.add(box(0.05, 0.12, 0.06, 'red', gap * 0.5, yy, Math.min(0.3, gd.w * 0.35) / 2)); g.add(box(0.05, 0.12, 0.06, 'red', gap * 0.5, yy, -Math.min(0.3, gd.w * 0.35) / 2)); }
    const st = cyl(0.025, 0.025, h * 0.5, 'silver', 0); st.position.x = gap * 0.6; st.rotation.z = 0.12; g.add(st);
    if (g.userData.nozzle) g.userData.nozzle.x = (g.userData.nozzle.x || 0) + gap;
  }
  /* Modèle complet. Origine : sommet de la pile ; la pile descend vers -Y. */
  // Libère la mémoire graphique d'un modèle retiré de la scène (les matériaux partagés restent en cache)
  function freeTree(o) { if (!o) return; o.traverse(q => { const g = q.geometry; if (g && g.dispose && !(g.userData && g.userData.keep)) g.dispose(); }); }
  GFX.freeTree = freeTree;
  function buildVessel(parts, opts) {
    opts = opts || {};
    const root = new T.Group(), inner = new T.Group(); root.add(inner);
    const gm = geom(parts); let y = 0; const meshes = [], engines = [], chutes = [], deps = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], d = PARTS[p.id], m = buildStackPart(d, p), ph = p.h || d.h, pg = new T.Group(); pg.position.y = -(y + ph / 2); if (p.flip) pg.rotation.x = Math.PI; inner.add(pg); m.userData.idx = i; pg.add(m); meshes.push(m);
      if (d.thrust && !d.rotor) engines.push({ inst: p, path: i + '', obj: m, d, nozzle: m.userData.nozzle || { y: -d.h / 2, r: d.w / 2 } });
      if (d.chute) chutes.push({ obj: m, cap: m.userData.chuteCap, can: m.userData.chuteCan, radial: false, w: d.w, k: d.chute });
      // Coiffe d'interétage : un découpleur habille le moteur de l'étage du dessus (elle part avec l'étage largué).
      if (d.decoupler && !p.flip) { const f = interstage(parts, i); if (f) p.fair = f; const F2 = f || p.fair; if (F2) { const sh = buildShroud(d.w / 2, F2.wt / 2, F2.h, F2.ht, opts.ghost); sh.position.y = ph / 2; pg.add(sh); } }
      const rStack = d.shape === 'adapter' ? ((d.wt || 1.25) / 2 + d.w / 2) / 2 : d.w / 2;
      const RL = radLayout(p.rad || [], ph);
      (p.rad || []).forEach((gp, j) => {
        const gd = PARTS[gp.id], L = RL[j];
        for (let k = 0; k < gp.n; k++) {
          const ph = Math.PI / 2 + TAU * k / gp.n + (gp.n === 2 ? Math.PI / 2 : 0) + L.a, rm = buildRadialPart(gd), hit = surfHit(m, L.y, ph, rStack, d.w);
          if (PYLON[gd.shape]) addPylons(rm, gd);
          const rig = rigDeploy(rm, gd); if (rig) deps.push(rig);
          const holder = new T.Group(); holder.add(rm); const tilt = TILT_OK(gd) ? clamp(hit.tilt, -0.7, 0.7) : 0; holder.rotation.set(0, -ph, tilt); holder.position.set(Math.cos(ph) * hit.r, L.y, Math.sin(ph) * hit.r);
          holder.userData.idx = i; holder.userData.rad = j; pg.add(holder); meshes.push(holder);
          if (gd.thrust) engines.push({ inst: gp, path: i + '.' + j, obj: holder, d: gd, nozzle: rm.userData.nozzle, radial: true });
          if (gd.chute) chutes.push({ obj: holder, cap: rm.userData.chuteCap, top: rm.userData.chuteTop, radial: true, w: gd.w, k: gd.chute });
        }
      });
      if (p.branches) for (const side in p.branches) { const br = p.branches[side]; if (!br.parts.length) continue; const bo = buildVessel(br.parts, { noFx: true }); bo.userData.inner.position.y = 0; bo.userData.branch = { side, i };
        bo.rotation.z = side === 'R' ? Math.PI / 2 : -Math.PI / 2; bo.position.x = (side === 'R' ? 1 : -1) * d.w / 2; pg.add(bo); }
      y += ph;
    }
    inner.position.y = gm.comT;
    root.userData = { inner, gm, meshes, engines, chutes, deps, key: opts.key };
    if (!opts.noFx) for (const e of engines) { const f = makeFlame(e.d, e.nozzle); f.visible = false; e.obj.add(f); if (e.radial) f.position.x = e.nozzle.x || 0; e.flame = f; }
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    for (const e of engines) if (e.flame) e.flame.traverse(o => { o.castShadow = false; o.receiveShadow = false; }); // le panache ne fait pas d'ombre
    if (GFX.wear49 && parts.some(p => p.sn || (p.rad && p.rad.some(g => g.so)))) try { GFX.wear49(root, parts); } catch (e) { console.error('usure', e); }
    return root;
  }
  GFX.buildVessel = buildVessel;
  /* Pièces mobiles : jambes qui se replient contre la coque, panneaux en accordéon, antennes paraboliques qui se plient. */
  const RIG = { leg: ['leg', 0.08, 0.2], solar: ['panel', 0.28, 0], solarL: ['panel', 0.28, 0], solarRoll: ['panel', 0.2, 0], solarConc: ['panel', 0.3, 0], dish: ['dish', 0.25, 0], dishL: ['dish', 0.25, 0], radiator: ['panel', 0.12, 0], arm: ['arm', 0.2, 0], drill: ['drill', 0.1, 0] };
  function rigDeploy(rm, gd) {
    const R = RIG[gd.shape]; if (!R || rm.children.length < 2 || (gd.shape !== 'leg' && typeof isDep === 'function' && !isDep(gd))) return null;
    const piv = new T.Group(); piv.position.set(R[1], R[2], 0); const keep = R[0] === 'leg' ? rm.children[rm.children.length - 1] : rm.children[0];
    for (const c of rm.children.slice()) { if (c === keep) continue; rm.remove(c); c.position.x -= R[1]; c.position.y -= R[2]; piv.add(c); }
    rm.add(piv); return { piv, kind: R[0], cur: null };
  }
  function applyRig(d) { const c = d.cur;
    if (d.kind === 'leg') d.piv.rotation.z = (1 - c) * 2.75;
    else if (d.kind === 'panel') d.piv.scale.set(0.04 + 0.96 * c, 1, 0.6 + 0.4 * c);
    else if (d.kind === 'drill') d.piv.scale.set(1, 0.3 + 0.7 * c, 1);
    else if (d.kind === 'arm') { d.piv.rotation.z = (1 - c) * 1.45; d.piv.scale.set(0.35 + 0.65 * c, 1, 1); }
    else { const k = 0.3 + 0.7 * c; d.piv.scale.set(k, k, k); d.piv.rotation.z = (1 - c) * 1.35; } }
  GFX.animDeploy = function (o, v, dt) { const ds = o.userData.deps; if (!ds || !ds.length) return; const tD = depOn(v) ? 1 : 0, tG = gearOn(v) ? 1 : 0;
    for (const d of ds) { const tg = d.kind === 'leg' ? tG : tD; if (d.cur == null) d.cur = tg; else if (Math.abs(d.cur - tg) > 1e-3) d.cur += clamp(tg - d.cur, -dt * 0.6, dt * 0.6); else continue; applyRig(d); } };
  /* Dimensions de la coiffe : moteurs (et petites pièces) juste au-dessus du découpleur. */
  function interstage(parts, i) {
    if (i <= 0) return null; let j = i - 1, H = 0, eng = false; const dw = PARTS[parts[i].id].w;
    while (j >= 0) { const q = parts[j], d = PARTS[q.id]; if (d.decoupler || d.dock) break; const small = d.w < dw * 0.8 && !d.r.LF && !d.crew && !d.probe;
      if (d.thrust && !d.r.SF) { eng = true; H += q.h || d.h; j--; continue; } if (small && H < 6) { H += q.h || d.h; j--; continue; } break; }
    if (!eng) return null; const top = parts[j], wt = top ? Math.min(PARTS[top.id].w, dw * 1.2) : dw;
    return { h: +H.toFixed(3), wt: Math.max(wt, dw * 0.5), ht: top ? 1 : 0 }; }
  function buildShroud(rb, rt, H, closed, ghost) {
    const g = new T.Group(), pts = [], n = 8; for (let k = 0; k <= n; k++) { const t = k / n, e = t * t * (3 - 2 * t); pts.push([rb + (rt - rb) * e, t * H]); }
    const shell = new T.Mesh(lathe(pts, 32), mat('white').clone()); shell.material.side = T.DoubleSide; g.add(shell);
    g.add(cyl(rb * 1.008, rb * 1.008, Math.min(0.1, H * 0.06), 'navy', H * 0.04)); g.add(cyl(rt * 1.01, rt * 1.01, Math.min(0.05, H * 0.03), 'silver', H - 0.02));
    // lignes de séparation des panneaux (s'ouvrent en pétales quand l'étage du dessus part)
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4, rm = (rb + rt) / 2; const l = box(0.025, H * 0.94, 0.02, 'dark', Math.cos(a) * rm * 1.012, H / 2, Math.sin(a) * rm * 1.012); l.rotation.y = -a; l.rotation.x = 0; l.lookAt(0, H / 2, 0); l.rotation.x += Math.atan2(rb - rt, H) * 0; g.add(l); }
    if (ghost) g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.28; o.material.depthWrite = false; } });
    g.userData.shroud = true; return g; }
  /* Flamme : cônes additifs animés. */
  const flameMat = () => new T.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 1 }, uDia: { value: 0 }, uC1: { value: new T.Color(1, 0.95, 0.75) }, uC2: { value: new T.Color(1, 0.45, 0.12) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: LOG_V + 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vP=mv.xyz; gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: LOG_F + 'uniform float uT,uA,uDia; uniform vec3 uC1,uC2; varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ float v=vUv.y; float n=0.82+0.1*sin(uT*40.0+v*25.0)+0.08*sin(uT*67.0-v*41.0+vUv.x*18.0); float rim=abs(dot(normalize(vN),normalize(-vP))); float a=pow(v,1.6)*uA*n*(0.35+0.65*smoothstep(0.0,0.55,rim)); float dia=uDia*pow(max(0.0,sin((1.0-v)*28.0)),10.0)*smoothstep(0.2,0.6,v); vec3 c=mix(uC2,uC1,pow(v,2.0)); c=mix(c,vec3(1.0,0.92,0.85),dia); a+=dia*0.7*uA; gl_FragColor=vec4(c*a,a);\n#include <logdepthbuf_fragment>\n}'
  });
  /* Panache moteur v22 : volume doux (bords estompés selon l'angle de vue), profil qui se dilate dans le vide,
     cœur blanc à la tuyère, diamants de choc sur l'axe en atmosphère, turbulence qui défile, halo à la sortie. */
  const plumeMat = () => new T.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 1 }, uL: { value: 1 }, uR: { value: 1 }, uSp: { value: 1.2 }, uCl: { value: 0.7 }, uFa: { value: 2.6 }, uDia: { value: 0 }, uDs: { value: 0.1 }, uEx: { value: 3 }, uPi: { value: 0 }, uCo: { value: 1 },
      uH: { value: new T.Color(1, 0.95, 0.85) }, uM: { value: new T.Color(1, 0.62, 0.25) }, uC: { value: new T.Color(0.9, 0.3, 0.08) } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: LOG_V + 'uniform float uT,uL,uR,uSp,uCl,uEx,uPi; varying float vS; varying vec3 vN; varying vec3 vP; varying float vA; void main(){ float s=clamp(-position.y,0.0,1.0); vS=s; vA=atan(position.z,position.x);' +
      'float ex=1.0-exp(-s*uEx); float prof=1.0+(uSp-1.0)*ex; prof*=1.0-uPi*0.22*sin(3.14159*clamp(s/0.32,0.0,1.0)); prof*=1.0+0.035*sin(uT*31.0+s*19.0)*s; vec3 p=vec3(position.x*uR*prof,-s*uL,position.z*uR*prof);' +
      'float dr=uR*(uSp-1.0)*uEx*exp(-s*uEx)/uL; vec3 n=normalize(vec3(normal.x,dr,normal.z)); vN=normalize(normalMatrix*n); vec4 mv=modelViewMatrix*vec4(p,1.0); vP=mv.xyz; gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: LOG_F + 'uniform float uT,uA,uFa,uDia,uDs,uCo; uniform vec3 uH,uM,uC; varying float vS; varying vec3 vN; varying vec3 vP; varying float vA; void main(){ float s=vS; float f=abs(dot(normalize(vN),normalize(-vP)));' +
      'float th=pow(f,1.7); float tu=0.78+0.13*sin(s*34.0-uT*55.0+sin(vA*3.0+uT*7.0)*1.6)+0.09*sin(s*71.0-uT*90.0+vA*5.0);' +
      'vec3 c=mix(uH,uM,smoothstep(0.0,0.3,s)); c=mix(c,uC,smoothstep(0.3,0.85,s)); float I=th*exp(-s*uFa)*tu*(1.0-smoothstep(0.55,1.0,s))*smoothstep(0.0,0.02,s);' +
      'float core=exp(-s*11.0)*pow(f,4.0)*1.9*uCo; float ph=fract(s/uDs); float dia=uDia*exp(-pow((ph-0.5)/0.13,2.0))*pow(f,7.0)*smoothstep(0.03,0.09,s)*(1.0-smoothstep(0.28,0.5,s));' +
      'vec3 col=c*I+uH*core+vec3(1.0,0.86,0.7)*dia*1.3; gl_FragColor=vec4(col*uA*0.6,1.0);\n#include <logdepthbuf_fragment>\n}'
  });
  let _glowTex = null;
  function glowTex() { if (_glowTex) return _glowTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(0.6, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    _glowTex = new T.CanvasTexture(c); return _glowTex; }
  const PLUME_COL = { lf: [[1, 0.95, 0.85], [1, 0.6, 0.24], [0.85, 0.28, 0.07]], sf: [[1, 0.88, 0.66], [1, 0.64, 0.28], [0.95, 0.38, 0.12]], lh: [[0.86, 0.9, 1], [0.6, 0.68, 1], [0.5, 0.35, 0.9]],
    nuke: [[0.85, 0.92, 1], [0.45, 0.7, 1], [0.25, 0.45, 1]], ion: [[0.8, 0.92, 1], [0.4, 0.62, 1], [0.2, 0.35, 1]] };
  function makeFlame(d, nz) {
    const g = new T.Group(), r = nz ? nz.r : d.w / 2, kind = d.ion ? 'ion' : d.nuke ? 'nuke' : d.r && d.r.SF ? 'sf' : d.prop === 'LH' ? 'lh' : 'lf';
    const geo = new T.CylinderGeometry(1, 1, 1, 28, 48, true); geo.translate(0, -0.5, 0);
    const m = new T.Mesh(geo, plumeMat()); m.frustumCulled = false; m.renderOrder = 5; const u = m.material.uniforms, C = PLUME_COL[kind];
    u.uH.value.setRGB(...C[0]); u.uM.value.setRGB(...C[1]); u.uC.value.setRGB(...C[2]); u.uR.value = r * 0.92;
    const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: new T.Color(...C[0]).lerp(new T.Color(...C[1]), 0.35), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
    glow.scale.setScalar(r * 3.2); glow.position.y = -r * 0.25; glow.renderOrder = 6;
    g.add(m); g.add(glow); g.position.y = nz ? nz.y : -d.h / 2;
    g.userData = { m, glow, r, kind, len: kind === 'ion' ? d.w * 7 : kind === 'sf' ? d.w * 5.5 : d.w * 3.6 };
    return g;
  }
  function updateFlame(f, thr, pf, t) {
    const U2 = f.userData, u = U2.m.material.uniforms, k = U2.kind, p = clamp(pf, 0, 1), vac = 1 - p;
    if (k === 'ion') { u.uL.value = U2.len; u.uSp.value = 1.6; u.uCl.value = 0.6; u.uFa.value = 2.2; u.uA.value = 0.55 + 0.25 * thr; u.uDia.value = 0; }
    else {
      // v43 : panache sur-détendu au sol (col resserré, diamants serrés), sous-détendu en altitude (éventail qui s'ouvre, plus pâle et transparent)
      const K = { lf: [1, 1, 1, 1], lh: [0.5, 1.25, 1.2, 0.85], sf: [1.15, 0.9, 0, 0.8], nuke: [0.7, 1.1, 0.4, 1] }[k] || [1, 1, 1, 1], v15 = Math.pow(vac, 1.5);
      u.uL.value = U2.len * (0.55 + 0.9 * thr) * (1 + v15 * 3.2);
      u.uSp.value = 1.12 + v15 * 5.6 * K[3];                  // demi-angle qui s'ouvre quand la pression ambiante chute
      u.uEx.value = 2.2 + vac * 8; u.uPi.value = clamp((p - 0.35) / 0.65, 0, 1) * thr; u.uCl.value = 1;
      u.uFa.value = 2.1 - v15 * 0.6 - (k === 'sf' ? 0.5 : 0); u.uCo.value = K[1];
      u.uA.value = (GFX.plumeDim || 1) * (0.4 + 0.6 * thr) * (0.75 + 0.25 * p) * K[0] * (0.97 + 0.03 * Math.sin(t * 47));
      u.uDia.value = QL() > 0 ? clamp((p - 0.12) * 1.5, 0, 1) * thr * K[2] : 0; u.uDs.value = 0.08 + vac * 0.2;
    }
    u.uT.value = t + U2.r;
    U2.glow.material.opacity = (0.35 + 0.55 * thr) * (k === 'lh' ? 0.6 : k === 'sf' ? 0.55 : 1); U2.glow.scale.setScalar(U2.r * (2.6 + 1.2 * thr + vac * 1.4));
  }
  /* Astronaute */
  /* Astronaute 3D articulé (hanches, genoux, épaules, coudes) : pieds à y = 0, regarde vers +z. */
  function buildHuman(suit) {
    const g = new T.Group(), sm = mat('suit'), acc = new T.MeshStandardMaterial({ color: SUITS[suit % SUITS.length], roughness: 0.5 }), dk = mat('dark');
    const gold = new T.MeshStandardMaterial({ color: 0xd9a43a, metalness: 0.9, roughness: 0.12, envMapIntensity: 1.2 }), soft = new T.MeshStandardMaterial({ color: 0xdfe3ea, roughness: 0.85 });
    const M = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; };
    const cyl = (r1, r2, h, m, y) => M(new T.CylinderGeometry(r1, r2, h, 12), m, 0, y);
    const bod = new T.Group(); g.add(bod);
    // jambes
    const legs = []; for (const x of [-0.11, 0.11]) { const hip = new T.Group(); hip.position.set(x, 0.92, 0);
      hip.add(cyl(0.095, 0.085, 0.44, sm, -0.22)); hip.add(cyl(0.1, 0.1, 0.05, acc, -0.05));
      const knee = new T.Group(); knee.position.y = -0.45; hip.add(knee);
      knee.add(M(new T.SphereGeometry(0.088, 10, 8), soft)); knee.add(cyl(0.082, 0.07, 0.38, sm, -0.2)); knee.add(cyl(0.085, 0.085, 0.05, acc, -0.3));
      const boot = M(new T.BoxGeometry(0.15, 0.1, 0.27), dk, 0, -0.42, 0.04); knee.add(boot); knee.add(M(new T.BoxGeometry(0.16, 0.03, 0.28), soft, 0, -0.475, 0.04));
      bod.add(hip); legs.push({ hip, knee }); }
    // tronc
    bod.add(cyl(0.2, 0.17, 0.2, sm, 0.98)); bod.add(cyl(0.205, 0.205, 0.05, acc, 1.06));
    const tor = cyl(0.23, 0.2, 0.42, sm, 1.28); bod.add(tor);
    for (const x of [-0.2, 0.2]) { const sh = M(new T.SphereGeometry(0.12, 12, 10), sm, x, 1.44, 0); sh.scale.set(1, 0.8, 1); bod.add(sh); }
    const dcm = M(new T.BoxGeometry(0.26, 0.15, 0.08), soft, 0, 1.3, 0.22); bod.add(dcm);
    [0xff4040, 0x40ff80, 0x50b0ff].forEach((c, i) => bod.add(M(new T.SphereGeometry(0.014, 6, 5), new T.MeshBasicMaterial({ color: c }), -0.07 + i * 0.07, 1.33, 0.262)));
    bod.add(M(new T.BoxGeometry(0.2, 0.04, 0.05), dk, 0, 1.25, 0.262));
    const patch = M(new T.CircleGeometry(0.05, 14), acc, 0.21, 1.4, 0.08); patch.rotation.y = 0.9; bod.add(patch);
    // bras
    const arms = []; for (const sx of [-1, 1]) { const sh = new T.Group(); sh.position.set(0.27 * sx, 1.43, 0); sh.rotation.z = 0.12 * sx;
      sh.add(cyl(0.07, 0.065, 0.3, sm, -0.15)); sh.add(cyl(0.074, 0.074, 0.05, acc, -0.08));
      const el = new T.Group(); el.position.y = -0.31; sh.add(el); el.rotation.x = -0.3;
      el.add(M(new T.SphereGeometry(0.066, 10, 8), soft)); el.add(cyl(0.064, 0.058, 0.26, sm, -0.14)); el.add(cyl(0.068, 0.068, 0.045, acc, -0.25));
      const hand = M(new T.SphereGeometry(0.062, 10, 8), soft, 0, -0.31, 0.01); hand.scale.set(1, 1.2, 0.8); el.add(hand);
      bod.add(sh); arms.push({ sh, el, sx }); }
    // casque
    bod.add(cyl(0.12, 0.13, 0.06, acc, 1.53));
    const head = new T.Group(); head.position.y = 1.7; bod.add(head);
    head.add(M(new T.SphereGeometry(0.2, 22, 16), sm));
    const visor = M(new T.SphereGeometry(0.185, 22, 14, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.2, Math.PI * 0.46), gold, 0, -0.005, 0.035); head.add(visor);
    for (const x of [-0.15, 0.15]) { const lamp = M(new T.CylinderGeometry(0.03, 0.03, 0.06, 10), soft, x, 0.1, 0.07); lamp.rotation.x = Math.PI / 2; head.add(lamp);
      head.add(M(new T.CircleGeometry(0.022, 10), new T.MeshBasicMaterial({ color: 0xfff6d8 }), x, 0.1, 0.101)); }
    head.add(M(new T.BoxGeometry(0.08, 0.05, 0.05), acc, 0, 0.19, 0.05));
    // sac dorsal (survie + propulseurs)
    const pack = M(new T.BoxGeometry(0.44, 0.56, 0.22), soft, 0, 1.24, -0.27); bod.add(pack);
    bod.add(M(new T.BoxGeometry(0.4, 0.12, 0.2), sm, 0, 1.57, -0.26)); bod.add(M(new T.BoxGeometry(0.36, 0.04, 0.02), acc, 0, 1.36, -0.385));
    for (const [x, y] of [[-0.2, 1.5], [0.2, 1.5], [-0.2, 0.98], [0.2, 0.98]]) { const n = M(new T.ConeGeometry(0.03, 0.06, 8), dk, x, y, -0.39); n.rotation.x = -Math.PI / 2; bod.add(n); }
    bod.add(M(new T.CylinderGeometry(0.008, 0.008, 0.32, 5), dk, 0.17, 1.78, -0.3));
    const jet = new T.Mesh(new T.ConeGeometry(0.08, 0.5, 10, 1, true), flameMat()); jet.position.set(0, 0.85, -0.3); jet.visible = false; bod.add(jet);
    const chute = buildChuteMesh(); chute.visible = false; chute.position.y = 4.2; chute.scale.set(2.6, 2.6, 2.6); g.add(chute);
    g.userData = { legs, arms, bod, head, jet, chute, fig: g, amp: 0, rotY: Math.PI, lw: 0, idle: 0 }; g.position.y = -0.9; const root = new T.Group(); root.add(g); root.userData = g.userData;
    root.traverse(o => { if (o.isMesh) o.castShadow = true; }); return root;
  }
  /* Animation de l'astronaute : marche, propulseur, parachute, respiration. */
  function animHuman(u, v, dt) {
    const w = v.walk || 0, dw = w - u.lw; u.lw = w; const walking = Math.abs(dw) > 1e-4 && v.landed !== false || Math.abs(dw) > 1e-4;
    if (Math.abs(dw) > 1e-4) { u.idle = 0; u.tgt = dw > 0 ? -Math.PI / 2 : Math.PI / 2; } else u.idle += dt;
    if (u.idle > 2.5 || u.tgt == null) u.tgt = Math.PI; const tg = u.tgt; u.rotY += angDiff(tg, u.rotY) * Math.min(1, dt * 6); u.fig.rotation.y = u.rotY;
    u.amp += ((Math.abs(dw) > 1e-4 ? 0.55 : 0) - u.amp) * Math.min(1, dt * 8); const A = u.amp, ph = w;
    const jetOn = !!v.jet, dep = v.eva && v.eva.dep || 0;
    u.legs.forEach((L, i) => { const s = Math.sin(ph + i * Math.PI); L.hip.rotation.x = -s * A + (jetOn ? 0.25 : 0) + dep * 0.15; L.knee.rotation.x = Math.max(0, s) * A * 1.4 + (jetOn ? 0.35 : 0.04); });
    u.arms.forEach((R, i) => { const s = Math.sin(ph + i * Math.PI); const up = dep > 0.02 ? -2.7 * Math.min(1, dep * 2) : 0;
      R.sh.rotation.x = s * A * 0.9 + up; R.sh.rotation.z = R.sx * (0.12 + (jetOn ? 0.45 : 0) + (dep > 0.02 ? 0.25 : 0)); R.el.rotation.x = -0.3 - A * 0.4; });
    u.bod.position.y = Math.abs(Math.cos(ph)) * 0.05 * (A / 0.55) + Math.sin(F.t * 1.7) * 0.006;
    u.head.rotation.y = Math.sin(F.t * 0.4) * 0.15 * (u.idle > 1 ? 1 : 0); u.head.rotation.x = Math.sin(F.t * 0.27) * 0.05;
  }
  function flagTexture() { if (texCache.flag) return texCache.flag; const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const c = cv.getContext('2d');
    c.fillStyle = '#0d1630'; c.fillRect(0, 0, 256, 160); c.strokeStyle = '#ff8a3d'; c.lineWidth = 8; c.beginPath(); c.ellipse(128, 86, 90, 34, -0.3, 0, TAU); c.stroke();
    c.fillStyle = '#e8edf5'; c.beginPath(); c.arc(128, 80, 26, 0, TAU); c.fill(); c.fillStyle = '#57c7ff'; c.beginPath(); c.arc(120, 74, 26, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('ASTRA', 128, 148); return texCache.flag = new T.CanvasTexture(cv); }
  function buildFlag() { const g = new T.Group(); g.add(cyl(0.025, 0.025, 2.6, 'silver', 1.3, 8)); const f = new T.Mesh(new T.PlaneGeometry(1.2, 0.75, 8, 1), new T.MeshStandardMaterial({ map: flagTexture(), side: T.DoubleSide, roughness: 0.8 }));
    f.position.set(0.6, 2.2, 0); g.add(f); g.add(cyl(0.012, 0.012, 1.2, 'silver', 2.57, 6)); g.children[2].rotation.z = Math.PI / 2; g.children[2].position.x = 0.6; return g; }

  /* ---------------- Planètes ---------------- */
  const atmoMat = (col) => new T.ShaderMaterial({
    uniforms: { uCol: { value: new T.Color(col[0] / 255, col[1] / 255, col[2] / 255) }, uSun: { value: new T.Vector3(1, 0, 0) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide,
    vertexShader: LOG_V + 'varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vP=mv.xyz; vW=normalize((modelMatrix*vec4(position,0.0)).xyz); gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: LOG_F + 'uniform vec3 uCol; uniform vec3 uSun; varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ float rim=1.0-abs(dot(normalize(vN),normalize(-vP))); float i=pow(rim,2.2)*1.4; float dd=dot(vW,uSun); float day=clamp(dd*1.4+0.35,0.0,1.0); vec3 col=mix(vec3(1.0,0.42,0.18),uCol,smoothstep(-0.2,0.3,dd)); gl_FragColor=vec4(col*i*day,i*day);\n#include <logdepthbuf_fragment>\n}'
  });
  /* Étoile vivante : granulation animée, taches, facules, assombrissement du limbe. */
  const STAR_NOISE = 'vec3 h3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453)*2.0-1.0; }\n'
    + 'float gn(vec3 p){ vec3 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f); return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }\n'
    + 'float fb(vec3 p){ float a=0.5,t=0.0; for(int i=0;i<5;i++){ t+=a*gn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return t; }\n';
  function starMat(b) { const blue = b.col[2] > b.col[0], hot = blue ? new T.Color(0.75, 0.86, 1.0) : new T.Color(1.0, 0.86, 0.55), deep = blue ? new T.Color(0.3, 0.45, 1.0) : new T.Color(1.0, 0.38, 0.06);
    const m = new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uHot: { value: hot }, uDeep: { value: deep }, uSeed: { value: (b.seed || 1) % 97 } },
      vertexShader: LOG_V + 'varying vec3 vO; varying vec3 vN; varying vec3 vV; void main(){ vO=position; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOG_F + 'uniform float uT,uSeed; uniform vec3 uHot,uDeep; varying vec3 vO; varying vec3 vN; varying vec3 vV;\n' + STAR_NOISE +
        'void main(){ vec3 p=normalize(vO)+uSeed; float t=uT*0.02;\n' +
        ' float gr=fb(p*38.0+vec3(t,-t,t*0.7)); float cells=0.5+0.5*gn(p*90.0+t*2.0);\n' +
        ' float big=fb(p*4.0+vec3(0.0,t*0.3,0.0)); float spot=smoothstep(0.34,0.46,fb(p*6.0-vec3(t*0.1)));\n' +
        ' float mu=clamp(dot(normalize(vN),normalize(vV)),0.0,1.0); float limb=0.35+0.65*pow(mu,0.55);\n' +
        ' vec3 c=mix(uDeep,uHot,clamp(0.5+0.9*gr+0.2*big,0.0,1.0)); c*=0.7+0.5*cells; c=mix(c,uDeep*0.25,spot*0.85);\n' +
        ' float fac=smoothstep(0.15,0.0,mu)*smoothstep(0.1,0.3,fb(p*20.0+t)); c+=uHot*fac*0.6;\n' +
        ' c*=limb; c+=uDeep*pow(1.0-mu,3.0)*0.5; gl_FragColor=vec4(c*1.05,1.0);\n#include <logdepthbuf_fragment>\n}', fog: false });
    m.userData.star = true; return m; }
  function coronaMesh(b) { const blue = b.col[2] > b.col[0];
    const m = new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: blue ? new T.Color(0.55, 0.7, 1.0) : new T.Color(1.0, 0.6, 0.25) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
      vertexShader: LOG_V + 'varying vec2 vU; void main(){ vU=uv*2.0-1.0; vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0); mv.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOG_F + 'uniform float uT; uniform vec3 uC; varying vec2 vU;\n' + STAR_NOISE +
        'void main(){ float r=length(vU); if(r>1.0) discard; float a=atan(vU.y,vU.x); float R0=0.2;\n' +
        ' float rays=0.55+0.45*gn(vec3(cos(a)*3.0,sin(a)*3.0,uT*0.05))+0.35*gn(vec3(cos(a)*11.0,sin(a)*11.0,uT*0.08));\n' +
        ' float d=max(r-R0,0.0); float glow=exp(-d*9.0/max(rays,0.2))*0.9+exp(-d*40.0)*1.4; glow*=smoothstep(1.0,0.7,r);\n' +
        ' float inner=smoothstep(R0*0.98,R0,r); vec3 c=uC*glow*inner+vec3(1.0,0.95,0.85)*exp(-d*60.0)*inner*0.8; gl_FragColor=vec4(c,1.0);\n#include <logdepthbuf_fragment>\n}' });
    const o = new T.Mesh(new T.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.scale.setScalar(b.R * 5); o.renderOrder = -1; return o; }
  function makeBody(b) {
    const g = new T.Group(), seg = b.id === 'terra' ? 160 : 96;
    const geo = new T.SphereGeometry(1, seg, seg / 2);
    const m = b.type === 'star' ? starMat(b) : new T.MeshStandardMaterial({ map: planetTexture(b), roughness: b.id === 'terra' ? 0.75 : 0.95, metalness: 0 });
    const s = new T.Mesh(geo, m); s.rotation.x = Math.PI / 2; if (b.type !== 'star' && b.type !== 'gas') planetDetail(s, m, b); const rr = b.R + (b.sea ? 0 : (TERR[b.id + 'Base'] || 0) * 0.7 - 250); s.scale.setScalar(rr); s.userData.rr = rr; g.add(s);
    let clouds = null, atmo = null;
    if (b.id === 'terra') { clouds = new T.Mesh(new T.SphereGeometry(1, 128, 64), new T.MeshStandardMaterial({ map: cloudTexture(), transparent: true, depthWrite: false, roughness: 1 })); clouds.rotation.x = Math.PI / 2; clouds.scale.setScalar(b.R + 4500); g.add(clouds);
      const csh = new T.Mesh(new T.SphereGeometry(1, 96, 48), new T.MeshBasicMaterial({ color: 0x000000, map: cloudTexture(), transparent: true, opacity: 0.32, depthWrite: false })); csh.rotation.x = Math.PI / 2; csh.scale.setScalar(b.R + 700); csh.renderOrder = -1; g.add(csh); clouds.userData.shadow = csh; }
    if (b.atmo || b.type === 'gas') { atmo = new T.Mesh(new T.SphereGeometry(1, 64, 32), atmoMat(b.id === 'terra' ? [90, 160, 255] : b.col)); atmo.scale.setScalar(b.R + b.atmo * 1.25); g.add(atmo); }
    if (b.rings) g.add(makeRings(b));
    if (b.lava) { m.emissive = new T.Color(0xff5a1e); m.emissiveMap = lavaGlowTexture(b); m.emissiveIntensity = 1.4; }
    if (b.type === 'star') { const co = coronaMesh(b); g.add(co); g.userData.corona = co; s.onBeforeRender = () => { const t = performance.now() / 1000; m.uniforms.uT.value = t; co.material.uniforms.uT.value = t; }; }
    if (b.type === 'star') { const blue = b.col[2] > b.col[0]; const sp = new T.Sprite(new T.SpriteMaterial({ map: blue ? glowTexture('rgba(220,235,255,1)', 'rgba(90,140,255,0)') : glowTexture('rgba(255,236,190,1)', 'rgba(255,170,60,0)'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.material.opacity = 0.55; sp.scale.setScalar(b.R * 6); g.add(sp); }
    s.material.fog = false; if (clouds) clouds.material.fog = false;
    if (QL() > 0 && b.type !== 'star') planetHaze(s, b);
    g.userData = { sphere: s, clouds, atmo, b }; return g;
  }

  /* Anneaux de glace (Orphée, Titanide) : bandes concentriques semi-transparentes, légèrement inclinées. */
  function makeRings(b) {
    const [i0, i1] = b.rings, N = 512, cv = document.createElement('canvas'); cv.width = N; cv.height = 4; const x = cv.getContext('2d');
    let sd = (b.seed || 1) * 9.13; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let k = 0; k < N; k++) { const u = k / N, gap = Math.abs(u - 0.62) < 0.025 || Math.abs(u - 0.83) < 0.01 ? 0.08 : 1, a = gap * (0.35 + 0.55 * rnd()) * Math.min(1, u * 8, (1 - u) * 6);
      const c = b.col, l = 0.8 + 0.4 * rnd(); x.fillStyle = `rgba(${Math.min(255, c[0] * l + 30) | 0},${Math.min(255, c[1] * l + 30) | 0},${Math.min(255, c[2] * l + 40) | 0},${a.toFixed(3)})`; x.fillRect(k, 0, 1, 4); }
    const tex = new T.CanvasTexture(cv); const geo = new T.RingGeometry(b.R * i0, b.R * i1, 160, 1), pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let k = 0; k < pos.count; k++) { const r = Math.hypot(pos.getX(k), pos.getY(k)); uv.setXY(k, (r / b.R - i0) / (i1 - i0), 0.5); }
    const ring = new T.Mesh(geo, new T.MeshStandardMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: 1, metalness: 0 }));
    ring.rotation.x = 0.32; ring.material.fog = false; ring.renderOrder = 2; return ring;
  }
  function lavaGlowTexture(b) { const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    let sd = (b.seed || 1) * 7.7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    x.lineCap = 'round'; for (let i = 0; i < 70; i++) { let px = rnd() * W, py = H * 0.1 + rnd() * H * 0.8; x.strokeStyle = `rgba(255,${120 + rnd() * 100 | 0},40,${0.5 + rnd() * 0.5})`; x.lineWidth = 1 + rnd() * 3; x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 8; k++) { px += (rnd() - 0.5) * 40; py += (rnd() - 0.5) * 20; x.lineTo(px, py); } x.stroke(); }
    return new T.CanvasTexture(cv); }
  /* Brume atmosphérique sur le disque de la planète (limbe bleuté côté jour) et reflets des océans. */
  const _hzA = new T.Vector3(), _hzB = new T.Vector3();
  function planetHaze(s, b) {
    const atm = b.atmo || b.type === 'gas', col = b.id === 'terra' ? [0.35, 0.6, 1.0] : b.id === 'thalassa' ? [0.4, 0.75, 0.9] : [b.col[0] / 255, b.col[1] / 255, b.col[2] / 255];
    const m = s.material, rough = oceanRough(b); if (rough) { m.roughnessMap = rough; m.roughness = 1; m.metalness = 0; }
    if (!atm) return;
    const pc0 = m.onBeforeCompile, pr0 = s.onBeforeRender, base = T.Material.prototype.onBeforeCompile;
    m.onBeforeCompile = sh => { if (pc0 && pc0 !== base) pc0(sh); sh.uniforms.uSunV = { value: new T.Vector3(1, 0, 0) }; sh.uniforms.uAtm = { value: new T.Vector3(...col) }; m.userData.sh = sh;
      sh.fragmentShader = 'uniform vec3 uSunV; uniform vec3 uAtm;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
        'float fr=1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))); float dl=clamp(dot(normalize(vNormal),uSunV)*1.6+0.35,0.0,1.0); vec3 hz=mix(vec3(1.0,0.5,0.25),uAtm,smoothstep(0.1,0.6,dl)); gl_FragColor.rgb+=hz*(pow(fr,2.5)*0.75+0.06)*dl;\n#include <dithering_fragment>'); };
    s.onBeforeRender = function (r, sc, cam) { if (pr0) pr0.call(this, r, sc, cam); const u = m.userData.sh; if (!u) return; const sg = this.userData.sunG;
      if (sg) { sg.getWorldPosition(_hzA); this.getWorldPosition(_hzB); _hzA.sub(_hzB).normalize(); } else _hzA.set(-1, 0.3, 0.6).normalize();
      u.uniforms.uSunV.value.copy(_hzA).transformDirection(cam.matrixWorldInverse); };
  }
  function oceanRough(b) {
    if (b.id !== 'terra' && !b.sea) return null; if (texCache[b.id + '_r']) return texCache[b.id + '_r'];
    const src = planetTexture(b).image, W = src.width, H = src.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.drawImage(src, 0, 0);
    const im = c.getImageData(0, 0, W, H), D = im.data; for (let k = 0; k < D.length; k += 4) { const water = D[k + 2] > D[k] * 1.35 && D[k + 2] > D[k + 1] * 1.05 && D[k + 2] < 200; const v = water ? 70 : 245; D[k] = D[k + 1] = D[k + 2] = v; }
    c.putImageData(im, 0, 0); const t = new T.CanvasTexture(cv); texCache[b.id + '_r'] = t; return t;
  }
  /* ---------------- Particules ---------------- */
  function particleSystem(max, additive) {
    const geo = new T.BufferGeometry(), pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 4)); geo.setAttribute('size', new T.BufferAttribute(size, 1));
    const tex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    const m = new T.ShaderMaterial({ uniforms: { uTex: { value: tex }, uScale: { value: 400 } }, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: LOG_V + 'attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(size*uScale/-mv.z,0.0,512.0); gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOG_F + 'varying vec4 vC; void main(){ vec2 q=gl_PointCoord-0.5; float d=length(q)*2.0; float a=1.0-smoothstep(0.0,1.0,d); a*=a; if(a<0.004) discard; gl_FragColor=vec4(vC.rgb,vC.a*a);\n#include <logdepthbuf_fragment>\n}' });
    const pts = new T.Points(geo, m); pts.frustumCulled = false; pts.userData = { max, pos, col, size, list: [] }; return pts;
  }
  function emit(ps, p) { const L = ps.userData.list; if (L.length >= ps.userData.max) L.shift(); L.push(p); }
  function updateParticles(ps, dt, ox, oy) {
    const u = ps.userData, L = u.list; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.life -= dt; if (p.life <= 0) { L.splice(i, 1); continue; } const d = Math.exp(-dt * (p.drag == null ? 1 : p.drag)); p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    for (const p of L) { const a = p.life / p.max, k = n * 3, c = n * 4; u.pos[k] = p.x - ox; u.pos[k + 1] = p.y - oy; u.pos[k + 2] = p.z; u.col[c] = p.r; u.col[c + 1] = p.g; u.col[c + 2] = p.b; u.col[c + 3] = p.a * (p.fade ? a : Math.min(1, a * 3)) * (p.fi ? Math.min(1, (p.max - p.life) / p.fi) : 1); u.size[n] = p.s * (p.grow ? 1 + (1 - a) * p.grow : 1); n++; }
    for (let i = n; i < Math.min(u.max, n + 4); i++) { u.size[i] = 0; u.col[i * 4 + 3] = 0; }
    ps.geometry.setDrawRange(0, n); ps.geometry.attributes.position.needsUpdate = true; ps.geometry.attributes.color.needsUpdate = true; ps.geometry.attributes.size.needsUpdate = true;
  }
  /* ---------------- Ciel ---------------- */
  function skyDome() {
    if (QL() > 0) return skyDome2();
    const m = new T.ShaderMaterial({ uniforms: { uUp: { value: new T.Vector3(0, 1, 0) }, uSun: { value: new T.Vector3(1, 1, 0) }, uA: { value: 1 }, uZen: { value: new T.Color(0x2a6fd0) }, uHor: { value: new T.Color(0xaad4ff) } },
      side: T.BackSide, depthWrite: false, depthTest: false, transparent: true,
      vertexShader: 'varying vec3 vD; void main(){ vD=normalize((modelMatrix*vec4(position,0.0)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uUp,uSun,uZen,uHor; uniform float uA; varying vec3 vD; void main(){ float h=dot(normalize(vD),uUp); vec3 c=mix(uHor,uZen,smoothstep(-0.05,0.55,h)); float s=max(dot(normalize(vD),uSun),0.0); c+=vec3(1.0,0.85,0.6)*(pow(s,350.0)*2.0+pow(s,12.0)*0.25); float day=clamp(dot(uUp,uSun)*3.0+0.6,0.08,1.0); float a=uA*day; if(h<-0.2) a*=0.6; gl_FragColor=vec4(c*day,a); }' });
    const s = new T.Mesh(new T.SphereGeometry(500, 32, 16), m); s.renderOrder = -10; s.frustumCulled = false; return s;
  }
  function skyDome2() {
    const m = new T.ShaderMaterial({ uniforms: { uUp: { value: new T.Vector3(0, 1, 0) }, uSun: { value: new T.Vector3(1, 1, 0) }, uA: { value: 1 }, uZen: { value: new T.Color(0x2a6fd0) }, uHor: { value: new T.Color(0xaad4ff) },
        uSet: { value: new T.Color(0xff8a4a) }, uCl: { value: 0 }, uClC: { value: new T.Color(0xffffff) }, uT: { value: 0 }, uE1: { value: new T.Vector3(1, 0, 0) }, uE2: { value: new T.Vector3(0, 0, 1) } },
      side: T.BackSide, depthWrite: false, depthTest: false, transparent: true, toneMapped: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=normalize((modelMatrix*vec4(position,0.0)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uUp,uSun,uZen,uHor,uSet,uClC,uE1,uE2; uniform float uA,uCl,uT; varying vec3 vD;
        float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y); }
        float fbm2(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
        void main(){ vec3 d=normalize(vD); float h=dot(d,uUp), sh=dot(uSun,uUp), cs=dot(d,uSun);
          float day=smoothstep(-0.22,0.12,sh), set=smoothstep(-0.3,0.02,sh)*(1.0-smoothstep(0.02,0.4,sh));
          vec3 c=mix(uHor,uZen,pow(smoothstep(-0.03,0.75,h),0.6));
          float toward=0.12+0.88*pow(max(cs,0.0),3.0);
          c=mix(c,uSet,clamp(set*toward*(1.0-smoothstep(-0.05,0.4,h))*1.1,0.0,1.0));
          c*=mix(0.03,1.0,day);
          float mie=pow(max(cs,0.0),10.0)*0.14+pow(max(cs,0.0),140.0)*0.35;
          c+=mix(vec3(1.0,0.88,0.68),uSet,set)*mie*mix(0.1,1.0,day);
          c+=vec3(1.0,0.96,0.88)*smoothstep(0.99945,0.9997,cs)*2.2*smoothstep(-0.02,0.01,h);
          { float ng=1.0-day, hh=max(h,0.0), az=0.5+0.5*dot(normalize(d-uUp*h+vec3(1e-5)),normalize(uSun-uUp*sh+vec3(1e-5))), tw=smoothstep(-0.30,-0.06,sh)*ng; // nuit : bleu profond, et arche du crépuscule du côté du Soleil
            c+=vec3(0.006,0.011,0.027)*(1.0+1.6*(1.0-smoothstep(0.0,0.5,hh)))*ng;
            c+=(mix(uSet,uHor*vec3(0.35,0.5,0.95),smoothstep(0.03,0.30,hh))*exp(-hh*6.0)*(0.10+0.90*az*az)*0.75+uZen*0.16*(0.4+0.6*az))*tw; }
          float a=uA*max(day,mix(0.08,0.55,smoothstep(-0.32,-0.10,sh))); if(h<-0.15) a*=0.6;
          if(uCl>0.0 && h>0.0){ vec2 q=vec2(dot(d,uE1),dot(d,uE2))/max(h,0.04)*1.6+vec2(uT*0.004,uT*0.0013);
            float n=fbm2(q*1.3); float dens=smoothstep(1.0-uCl,1.0-uCl+0.32,n)*smoothstep(0.0,0.18,h);
            float lit=0.5+0.32*clamp(n*1.6-0.5,0.0,1.0)+0.25*pow(max(cs,0.0),6.0);
            vec3 cc=uClC*lit*mix(0.05,1.0,day); cc=mix(cc,uSet*1.1,set*0.65*toward);
            c=mix(c,cc,dens*0.92); a=max(a,dens*0.92*uA); }
          gl_FragColor=vec4(c,a); }` });
    const s = new T.Mesh(new T.SphereGeometry(500, 48, 24), m); s.renderOrder = -10; s.frustumCulled = false; return s;
  }
  function starField(n, R) {
    if (QL() > 0) return starField2(Math.round(n * (QL() > 1 ? 3 : 2.2)), R);
    const geo = new T.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = hash3(i, 1, 9, 3) * 2 - 1, a = hash3(i, 2, 9, 3) * TAU, s = Math.sqrt(1 - u * u); p[i * 3] = s * Math.cos(a) * R; p[i * 3 + 1] = s * Math.sin(a) * R; p[i * 3 + 2] = u * R;
      const t = hash3(i, 7, 9, 3), br = 0.4 + hash3(i, 8, 9, 3) * 0.6; c[i * 3] = br * (t < 0.2 ? 1 : 0.85); c[i * 3 + 1] = br * 0.9; c[i * 3 + 2] = br * (t > 0.7 ? 1 : 0.85); }
    geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('color', new T.BufferAttribute(c, 3));
    const m = new T.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, depthTest: false });
    const s = new T.Points(geo, m); s.renderOrder = -11; s.frustumCulled = false; return s;
  }
  /* Étoiles de tailles et couleurs variées (loi de puissance), avec la Voie lactée en fond. */
  function starField2(n, R) {
    const geo = new T.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), z = new Float32Array(n);
    const gn = new T.Vector3(0.32, 0.55, 0.77).normalize();
    for (let i = 0; i < n; i++) { let x, y, w; // un tiers des étoiles se concentre vers le plan galactique
      for (let k = 0; k < 4; k++) { const u = hash3(i, 1 + k, 9, 3) * 2 - 1, a = hash3(i, 2 + k, 9, 3) * TAU, sq = Math.sqrt(1 - u * u); x = sq * Math.cos(a); y = sq * Math.sin(a); w = u; if (i % 3 || Math.abs(x * gn.x + y * gn.y + w * gn.z) < 0.22) break; }
      p[i * 3] = x * R; p[i * 3 + 1] = y * R; p[i * 3 + 2] = w * R;
      const t = hash3(i, 7, 9, 3), m = Math.pow(hash3(i, 8, 9, 3), 5);
      const col = t < 0.12 ? [1, 0.72, 0.5] : t < 0.3 ? [1, 0.9, 0.75] : t > 0.82 ? [0.7, 0.82, 1] : [0.95, 0.96, 1];
      const br = 0.5 + 0.5 * hash3(i, 5, 9, 3) + m * 0.8; c[i * 3] = col[0] * br; c[i * 3 + 1] = col[1] * br; c[i * 3 + 2] = col[2] * br; z[i] = 1.5 + m * 3.2; }
    geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('color', new T.BufferAttribute(c, 3)); geo.setAttribute('sz', new T.BufferAttribute(z, 1));
    const m = new T.ShaderMaterial({ uniforms: { uOp: { value: 1 }, uPR: { value: R0pr() } }, transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
      vertexShader: LOG_V + 'attribute float sz; attribute vec3 color; varying vec3 vC; uniform float uPR; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=sz*uPR; gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOG_F + 'uniform float uOp; varying vec3 vC; void main(){ vec2 q=gl_PointCoord-0.5; float d=length(q)*2.0; float a=smoothstep(1.0,0.15,d); gl_FragColor=vec4(vC*a*uOp,a*uOp);\n#include <logdepthbuf_fragment>\n}' });
    Object.defineProperty(m, 'opacity', { get() { return this.uniforms.uOp.value; }, set(v) { if (this.uniforms) this.uniforms.uOp.value = v; }, configurable: true });
    const s = new T.Points(geo, m); s.renderOrder = -11; s.frustumCulled = false;
    const mw = milkyWay(R * 0.98); s.add(mw); s.userData.mw = mw; return s;
  }
  function R0pr() { return Math.min(devicePixelRatio || 1, 2.5); }
  /* Voie lactée et nébuleuses : texture équirectangulaire procédurale (calculée une fois). */
  function milkyTex() {
    if (texCache.milky) return texCache.milky; const W = QL() > 1 ? 1024 : 512, H = W / 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), img = c.createImageData(W, H), D = img.data, gn = [0.32, 0.55, 0.77], L = Math.hypot(...gn), gc = [0.86, -0.42, -0.06];
    for (let j = 0; j < H; j++) { const lat = Math.PI / 2 - Math.PI * (j + 0.5) / H, cl = Math.cos(lat), sl = Math.sin(lat);
      for (let i = 0; i < W; i++) { const th = TAU * (i + 0.5) / W, x = cl * Math.cos(th), y = sl, z = -cl * Math.sin(th), k = (j * W + i) * 4;
        const b = (x * gn[0] + y * gn[1] + z * gn[2]) / L, core = Math.max(0, x * gc[0] + y * gc[1] + z * gc[2]);
        const n1 = fbm(x * 3 + 5, y * 3, z * 3, 11, 4), n2 = fbm(x * 9, y * 9 + 2, z * 9, 12, 3);
        const gr = hash3(i, j, 3, 77), band = Math.exp(-((b / (0.14 + 0.06 * n1)) ** 2)) * (0.25 + 0.75 * n1) * (0.5 + 0.8 * core ** 3) * (0.6 + 0.4 * gr);
        const dust = 1 - 0.75 * clamp((n2 - 0.45) * 4, 0, 1) * Math.exp(-((b / 0.06) ** 2));
        let r = band * dust * (0.6 + 0.2 * core), g = band * dust * (0.6 + 0.12 * core), bl = band * dust * (0.68);
        const nb = fbm(x * 2.2 + 1, y * 2.2, z * 2.2 + 7, 13, 5), neb = clamp((nb - 0.58) * 3.2, 0, 1) ** 1.6 * 1.5, fil = clamp(1 - Math.abs(fbm(x * 6, y * 6, z * 6 + 3, 15, 4) - 0.5) * 9, 0, 1) * neb;
        const hue = fbm(x * 1.3, y * 1.3, z * 1.3, 14, 2), dark = clamp((fbm(x * 4 + 9, y * 4, z * 4, 16, 4) - 0.55) * 5, 0, 1) * neb;
        r += neb * (0.9 * hue + 0.1) + fil * 0.8; g += neb * (0.25 * (1 - hue)) + fil * 0.35; bl += neb * (0.8 * (1 - hue) + 0.25) + fil * 0.5; r *= 1 - dark * 0.7; g *= 1 - dark * 0.7; bl *= 1 - dark * 0.7;
        D[k] = clamp(r * 70, 0, 255); D[k + 1] = clamp(g * 72, 0, 255); D[k + 2] = clamp(bl * 84, 0, 255); D[k + 3] = 255; } }
    c.putImageData(img, 0, 0); const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; texCache.milky = t; return t;
  }
  function milkyWay(R) {
    const m = new T.MeshBasicMaterial({ map: milkyTex(), side: T.BackSide, depthWrite: false, depthTest: false, transparent: true, blending: T.AdditiveBlending, toneMapped: false });
    const o = new T.Mesh(new T.SphereGeometry(R, 48, 24), m); o.renderOrder = -12; o.frustumCulled = false; return o;
  }
  /* Environnements de réflexion (métal, verre, eau) : studio neutre de jour, espace sombre. */
  function envNeutral(bright, warm) {
    const sc = new T.Scene(), m = new T.ShaderMaterial({ side: T.BackSide, uniforms: { b: { value: bright }, w: { value: warm } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float b,w; varying vec3 vP; void main(){ vec3 d=normalize(vP); float s=0.5+0.5*sin(d.x*5.0+1.0)*sin(d.y*4.0+2.0)*sin(d.z*6.0); vec3 c=mix(vec3(0.16,0.18,0.22),vec3(0.62,0.7,0.82),s); c+=vec3(1.0,0.92,0.8)*pow(max(dot(d,normalize(vec3(0.5,0.7,0.4))),0.0),24.0)*w; gl_FragColor=linearToOutputTexel(vec4(c*b,1.0)); }' });
    sc.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), m)); const pm = new T.PMREMGenerator(R); const t = pm.fromScene(sc, 0.03).texture; pm.dispose(); return t;
  }
  function envSetup() {
    if (!QL()) return; try {
      GFX.envDay = envNeutral(0.5, 1.0); GFX.envSpace = envNeutral(0.16, 2.2); GFX.env = envMap(0.6);
      F.sc.environment = GFX.envSpace; HG3.sc.environment = GFX.env; MN.sc.environment = GFX.envSpace; MP.sc.environment = null;
      // les astres ne prennent pas l'éclairage d'ambiance (face nocturne bien noire)
      for (const sc of [F.bodies, MN && { a: MN.terra, b: MN.sel }]) if (sc) for (const k in sc) { const sp = sc[k].userData.sphere; if (sp && sp.material.isMeshStandardMaterial) sp.material.envMapIntensity = 0; const cl = sc[k].userData.clouds; if (cl) cl.material.envMapIntensity = 0; }
      F.patch.material.envMapIntensity = 0.35; if (F_ROCKS) F_ROCKS.material.envMapIntensity = 0.3;
    } catch (e) { console.error(e); } }
  function envMap(bright) {
    const sc = new T.Scene(), m = new T.ShaderMaterial({ side: T.BackSide, uniforms: { b: { value: bright } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float b; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=mix(vec3(0.05,0.06,0.08),vec3(0.55,0.62,0.75),smoothstep(-0.3,0.8,h)); c+=vec3(1.0)*smoothstep(0.92,1.0,abs(normalize(vP).x))*0.6; gl_FragColor=linearToOutputTexel(vec4(c*b,1.0)); }' });
    sc.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), m)); const pm = new T.PMREMGenerator(R); const t = pm.fromScene(sc, 0.04).texture; pm.dispose(); return t;
  }

  /* ======================================================================
     Initialisation
     ====================================================================== */
  let W = 1, H = 1;
  GFX.init = function (canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: QL() === 0, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = QL() > 0; R.shadowMap.type = T.PCFSoftShadowMap;
    GFX.R = R; GFX.env = null; GFX.envDark = null;
    try { ppInit(); } catch (e) { console.error(e); PP = null; } if (PP) R.toneMappingExposure = 0.95;
    GFX.resize(); initFlight(); initMap(); initHangar(); initMenu(); envSetup(); GFX.ready = true;
  };
  GFX.resize = function () {
    [W, H] = appSize(); if (!R) return; R.setPixelRatio(Math.max(0.75, Math.min(devicePixelRatio || 1, [1.25, 2, 2.5][QL()]) * (GFX.prScale || 1))); if (PP) ppResize(); R.setSize(W, H, false);
    for (const c of [F && F.cam, MP && MP.cam, HG3 && HG3.cam, MN && MN.cam]) if (c) { c.aspect = W / H; c.updateProjectionMatrix(); }
    if (F) { F.smoke.material.uniforms.uScale.value = H * R.getPixelRatio() * 0.6; F.fire.material.uniforms.uScale.value = H * R.getPixelRatio() * 0.6; }
  };
  GFX.project = function (cam, x, y, z) { const v = new T.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, vis: v.z < 1 && v.z > -1 }; };

  /* ======================================================================
     SCÈNE DE VOL
     ====================================================================== */
  let F = null;
  function initFlight() {
    const sc = new T.Scene(); sc.background = new T.Color(0x000000);
    const cam = new T.PerspectiveCamera(55, W / H, 0.1, 1e13);
    const sun = new T.DirectionalLight(0xfff3e0, 2.6); sc.add(sun); sc.add(sun.target);
    sun.castShadow = QL() > 0; sun.shadow.mapSize.set(QL() > 1 ? 2048 : 1024, QL() > 1 ? 2048 : 1024); const sh = sun.shadow.camera; sh.left = -40; sh.right = 40; sh.top = 40; sh.bottom = -40; sh.near = 1; sh.far = 400; sun.shadow.bias = -0.0005;
    const amb = new T.AmbientLight(0x404a60, 0.35); sc.add(amb); const hemi = new T.HemisphereLight(0x9cc8ff, 0x3a3020, 0); sc.add(hemi);
    const plume = new T.PointLight(0xffa860, 0, 120, 2); sc.add(plume);
    const sky = skyDome(), stars = starField(2500, 450); const bg = new T.Scene(); bg.background = new T.Color(0x000000); bg.add(stars); bg.add(sky); sc.background = null;
    const bodies = {}; for (const id of BODY_ORDER) { const g = makeBody(BODIES[id]); g.visible = false; sc.add(g); bodies[id] = g; }
    for (const id in bodies) bodies[id].userData.sphere.userData.sunG = bodies[BODIES[id].sys];
    const patch = makePatch(); sc.add(patch); patch.add(makeRocks());
    const pad = buildPad(); sc.add(pad);
    const smoke = particleSystem(1400, false), fire = particleSystem(900, true); sc.add(smoke); sc.add(fire);
    // v43 : onde de choc d'étrave — calotte arrondie devant le point d'attaque qui s'ouvre en cône vers l'arrière (plus de bulle autour de la fusée)
    const shockPts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; shockPts.push(new T.Vector2(Math.max(1e-3, Math.sqrt(t) * 0.5 + t * 0.5), -t)); }
    const plasma = new T.Mesh(new T.LatheGeometry(shockPts, 32), new T.ShaderMaterial({ uniforms: { uA: { value: 0 }, uK: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: LOG_V + 'varying vec3 vN; varying vec3 vP; varying float vY; void main(){ vY=-position.y; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vP=mv.xyz; gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOG_F + 'uniform float uA,uK,uT; varying vec3 vN; varying vec3 vP; varying float vY; void main(){ float r=1.0-abs(dot(normalize(vN),normalize(-vP))); float fl=0.88+0.12*sin(vY*40.0-uT*60.0); float a=uA*(0.25+pow(r,1.5)*0.9)*exp(-vY*(3.2-uK*1.6))*fl*smoothstep(1.0,0.7,vY); vec3 c=mix(vec3(1.0,0.42,0.12),vec3(1.0,0.85,0.7),exp(-vY*6.0)*uK); gl_FragColor=vec4(c*a,a);\n#include <logdepthbuf_fragment>\n}' }));
    plasma.visible = false; sc.add(plasma);
    const chute = buildChuteMesh(); chute.visible = false; sc.add(chute);
    F = { sc, bg, cam, sun, amb, hemi, plume, sky, stars, bodies, patch, pad, smoke, fire, plasma, chute, vmeshes: new Map(), dmeshes: new Map(), selB: new T.Box3(), selObj: null, ray: new T.Raycaster(), yaw: Math.PI, pitch: 0.12, dist: 0, zoom: 1, t: 0, lastPatch: null };
    F.selBox = new T.Box3Helper(F.selB, 0x57c7ff); F.selBox.material.depthTest = false; F.selBox.material.transparent = true; F.selBox.renderOrder = 999; F.selBox.visible = false; sc.add(F.selBox); F.selFill = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x57c7ff, transparent: true, opacity: 0.16, depthTest: false, depthWrite: false })); F.selFill.renderOrder = 998; F.selFill.visible = false; sc.add(F.selFill);
    GFX.F = F;
  }
  function buildChuteMesh() {
    const g = new T.Group(), cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d');
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4f4f4' : '#e0533f'; c.fillRect(i * 32, 0, 32, 64); }
    const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding;
    const can = new T.Mesh(new T.SphereGeometry(1, 32, 12, 0, TAU, 0, Math.PI * 0.42), new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: 0.8 }));
    g.add(can); const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = Math.sin(Math.PI * 0.42); pts.push(0, -1.6, 0, Math.cos(a) * s, Math.cos(Math.PI * 0.42), Math.sin(a) * s); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.7 })));
    g.userData = { can }; return g;
  }
  /* Parachutes : chaque parachute (de pile ou latéral) éjecte son couvercle puis déploie sa propre voilure,
     d'abord en drapeau (sorti), puis ouverture réduite (semi), puis pleine ouverture. Les voilures latérales s'écartent. */
  const _cp = new T.Vector3();
  function chuteAnim(o, v) {
    const C = o.userData.chutes, dep = v.dead ? 0 : (v.chuteDep || 0); if (!C.length) return;
    const nTot = C.reduce((s, c) => s + c.k, 0) || 1, nR = C.filter(c => c.radial).length;
    o.userData.canopies = o.userData.canopies || [];
    for (let i = 0; i < C.length; i++) { const c = C[i]; let cn = o.userData.canopies[i];
      const used = v.chute !== 'stowed' && v.chute !== 'armed'; if (c.cap) c.cap.visible = !used; if (c.can) c.can.visible = used;
      if (dep < 0.015) { if (cn) cn.visible = false; continue; }
      if (!cn) { cn = buildChuteMesh(); o.add(cn); o.userData.canopies[i] = cn; }
      cn.visible = true;
      // point d'attache dans le repère du vaisseau
      _cp.set(c.top ? c.top.x : 0, c.top ? c.top.y : (c.radial ? 0 : 0), 0); c.obj.localToWorld(_cp); o.worldToLocal(_cp);
      const share = c.k / nTot, big = Math.sqrt(share * nTot), e = clamp(dep / 0.12, 0, 1), full = clamp((dep - 0.12) / 0.88, 0, 1);
      const L = (c.radial ? 3 : 4) + (c.radial ? 7 : 10) * dep + 1.5 * e, cw = lerp(0.25, 0.9, e) * (c.radial ? 1.6 : 2.2) * Math.max(0.8, big) + full * (c.radial ? 3.2 : 4.8) * Math.max(0.8, big);
      const fl = 1 + Math.sin(F.t * 3.1 + i * 1.7) * 0.025 * full;
      let ox = 0, oz = 0; if (c.radial) { const r = Math.hypot(_cp.x, _cp.z) || 1; ox = _cp.x / r; oz = _cp.z / r; }
      const spread = c.radial ? L * (0.15 + 0.3 * full) + (nR > 1 ? cw * 0.35 : 0) : 0;
      cn.position.set(_cp.x + ox * spread, _cp.y + L, _cp.z + oz * spread);
      cn.rotation.set(oz * 0.35 * full, 0, -ox * 0.35 * full);
      cn.scale.set(cw * fl, L * 0.62 * lerp(1.6, 1, e), cw * fl); } }
  /* Terrain proche (maillage local haute précision). */
  let PN = 160, PM = 80;
  function makePatch() {
    if (QL() > 1) { PN = 224; PM = 112; }
    const geo = new T.BufferGeometry(), n = (PN + 1) * (PM + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
    for (let j = 0; j < PM; j++) for (let i = 0; i < PN; i++) { const a = j * (PN + 1) + i, b = a + 1, c = a + PN + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    geo.setIndex(idx); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); geo.setAttribute('aw', new T.BufferAttribute(new Float32Array(n), 1));
    const gt = groundTex(), m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, map: gt, bumpMap: gt, bumpScale: 0.22 }));
    if (QL() > 0) groundShader(m.material); m.receiveShadow = true; m.frustumCulled = false; m.visible = false; return m;
  }
  /* Sol amélioré : texture à trois échelles (anti-répétition + micro-détail proche), variations de teinte, eau animée. */
  function groundShader(m) {
    m.onBeforeCompile = sh => { sh.uniforms.uTime = { value: 0 }; sh.uniforms.uVar = { value: 0.6 }; m.userData.sh = sh;
      sh.vertexShader = 'attribute float aw; varying float vWat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWat=aw;');
      sh.fragmentShader = 'uniform float uTime; uniform float uVar; varying float vWat;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#ifdef USE_MAP
          float dist=length(vViewPosition); float mf=1.0-smoothstep(25.0,160.0,dist);
          vec4 t1=texture2D(map,vUv); vec4 t2=texture2D(map,vUv*0.071+vec2(0.31,0.71)); vec4 t3=texture2D(map,vUv*5.7+vec2(0.5,0.2)); vec4 t4=texture2D(map,vUv*0.013+vec2(0.17,0.43));
          float g=t1.r*mix(1.0,0.62+0.48*t3.r,mf*0.8)*(0.72+0.42*t2.r);
          vec3 tint=vec3(1.0)+(t4.r-0.78)*uVar*vec3(1.1,0.85,0.55)+(t2.r-0.78)*uVar*0.5;
          diffuseColor.rgb*=mix(vec3(g)*tint,vec3(0.9),vWat);
          #endif`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.08,vWat);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if(vWat>0.5){ vec2 q=vUv*0.55; float t=uTime;
            vec2 w=vec2(sin(q.x*2.3+t*1.1)+0.6*sin(q.y*3.9+q.x*1.3-t*1.6)+0.3*sin(q.x*9.1-q.y*7.3+t*2.7), cos(q.y*2.1-t*0.9)+0.6*cos(q.x*3.3-q.y*1.7+t*1.4)+0.3*cos(q.y*8.7+q.x*6.1-t*2.3));
            normal=normalize(normalize(vNormal)+vec3(w,0.0)*0.045); }`); };
  }
  /* Texture d'herbe : touffes et brins orientés, mottes plus sombres. */
  function grassTex() {
    if (texCache.grass) return texCache.grass; const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
    c.fillStyle = '#c8c8c8'; c.fillRect(0, 0, N, N);
    for (let k = 0; k < 160; k++) { const x = thash(k, 21) * N, y = thash(k, 22) * N, r = 10 + 40 * thash(k, 23); const g = c.createRadialGradient(x, y, 0, x, y, r), v = thash(k, 24) > 0.5 ? 'rgba(150,150,150,' : 'rgba(235,235,235,'; g.addColorStop(0, v + '0.55)'); g.addColorStop(1, v + '0)');
      for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { c.save(); c.translate(dx, dy); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); } }
    for (let k = 0; k < 9000; k++) { const x = thash(k, 31) * N, y = thash(k, 32) * N, l = 3 + 7 * thash(k, 33), a = -Math.PI / 2 + (thash(k, 34) - 0.5) * 1.1, v = 120 + (thash(k, 35) * 135 | 0);
      c.strokeStyle = `rgba(${v},${v},${v},0.7)`; c.lineWidth = 1 + thash(k, 36); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; texCache.grass = t; return t; }
  let _rockTex = null;
  /* Grain du sol : bruit périodique (cailloux, creux) en texture de couleur et en micro-relief. Une tuile = TILE m. */
  const TILE = 24;
  function groundTex() {
    const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), img = c.createImageData(N, N), D = img.data, rnd = (i, j, o) => thash(((i + N) % N) * 7.13 + ((j + N) % N) * 913.7 + o * 57.1, 3);
    const val = (x, y, P, o) => { const g = N / P, i = Math.floor(x / g), j = Math.floor(y / g), fx = x / g - i, fy = y / g - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), w = k => ((k % P) + P) % P;
      const a = rnd(w(i), w(j), o), b = rnd(w(i + 1), w(j), o), cc = rnd(w(i), w(j + 1), o), d = rnd(w(i + 1), w(j + 1), o); return lerp(lerp(a, b, sx), lerp(cc, d, sx), sy); };
    const H = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = val(x, y, 4, 1) * 0.35 + val(x, y, 8, 2) * 0.25 + val(x, y, 16, 3) * 0.2 + val(x, y, 32, 4) * 0.12 + val(x, y, 64, 5) * 0.08;
    // cailloux : petites bosses sombres
    for (let k = 0; k < 1400; k++) { const cx = thash(k, 11) * N, cy = thash(k, 12) * N, r = 1.5 + 6 * thash(k, 13) ** 3;
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 1) { const q = ((y + N) % N) * N + ((x + N) % N); H[q] += 0.3 * (1 - d * d) ** 2; } } }
    for (let q = 0; q < N * N; q++) { const v = Math.round(clamp(200 + (H[q] - 0.55) * 120, 130, 255)); D[q * 4] = D[q * 4 + 1] = D[q * 4 + 2] = v; D[q * 4 + 3] = 255; }
    c.putImageData(img, 0, 0); const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
  function rebuildPatch(b, thC, range, pl) {
    const P = F.patch, geo = P.geometry, pos = geo.attributes.position.array, col = geo.attributes.color.array;
    const dth = range / b.R, dl = range / b.R * 0.9, s = b.seed || 1, sink = b.sea ? -400 : (TERR[b.id + 'Base'] || 0) * 0.7 - 400;
    const ox = b.R * Math.cos(thC), oy = b.R * Math.sin(thC), uv = geo.attributes.uv.array, u0 = Math.floor(thC * b.R / TILE), aw = geo.attributes.aw.array;
    let k = 0;
    for (let j = 0; j <= PM; j++) { const fl = j / PM * 2 - 1, lat = fl * dl;
      for (let i = 0; i <= PN; i++) { const fi = i / PN * 2 - 1, th = thC + fi * dth;
        // globe réel : le morceau de sol suit le plan orbital du vaisseau (orbites polaires → pôles)
        const gg = pl ? plGeo(pl, th, lat) : null, gLon = gg ? gg.lon : th, gLat = gg ? gg.lat : lat;
        let h = gg ? globeH(b, gLon, gLat) : terrain3(b, th, lat);
        if (b.id === 'terra') { const wd = clamp(1 - (Math.abs(angDiff(gLon, PAD_TH)) * b.R - 900) / 600, 0, 1) * clamp(1 - (Math.abs(gLat) * b.R - 700) / 500, 0, 1); h = lerp(h, PAD_H, wd * wd * (3 - 2 * wd)); }
        const edge = Math.max(Math.abs(fi), Math.abs(fl)), fade = clamp((1 - edge) / 0.12, 0, 1);
        let water = false; if (b.sea && h < 0) { water = true; } aw[k] = (b.sea || b.id === 'terra') && h < 0 ? 1 : 0;
        const hh = water ? 0 : h * fade + (1 - fade) * sink;
        const r = b.R + hh, cl = Math.cos(lat);
        pos[k * 3] = r * cl * Math.cos(th) - ox; pos[k * 3 + 1] = r * cl * Math.sin(th) - oy; pos[k * 3 + 2] = r * Math.sin(lat); uv[k * 2] = th * b.R / TILE - u0; uv[k * 2 + 1] = lat * b.R / TILE;
        const n = fbm(th * 900, lat * 900, s, s, 3), c = surfColor(b, water ? h : h, n, gLat);
        col[k * 3] = (c[0] / 255) ** 2.2; col[k * 3 + 1] = (c[1] / 255) ** 2.2; col[k * 3 + 2] = (c[2] / 255) ** 2.2; k++; } }
    geo.computeVertexNormals();
    // ombrage par la pente : roche nue et plus sombre sur les flancs raides
    const nr = geo.attributes.normal.array, rock = b.id === 'terra' || b.id === 'thalassa' ? [0.32, 0.29, 0.25] : null;
    for (let q = 0; q < k; q++) { const x = pos[q * 3] + ox, y = pos[q * 3 + 1] + oy, z = pos[q * 3 + 2], L = Math.hypot(x, y, z), c = (nr[q * 3] * x + nr[q * 3 + 1] * y + nr[q * 3 + 2] * z) / L;
      const f = clamp((0.97 - c) / 0.2, 0, 1); if (f <= 0) continue; const m = 1 - 0.45 * f;
      for (let e = 0; e < 3; e++) col[q * 3 + e] = rock ? lerp(col[q * 3 + e], rock[e] * rock[e], f * 0.8) : col[q * 3 + e] * m; }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.attributes.uv.needsUpdate = true; geo.computeBoundingSphere();
    F.lastPatch = { body: b.id, th: thC, range, ox, oy, pl: pl || null }; F.rockAt = null;
    F.patch.material.bumpScale = b.id === 'terra' || b.id === 'thalassa' || b.id === 'eden' ? 0.06 : b.id === 'glacia' ? 0.12 : 0.22;
    geo.attributes.aw.needsUpdate = true;
    if (QL() > 0) { const pm = F.patch.material, green = b.id === 'terra' || b.id === 'thalassa' || b.id === 'eden'; if (!_rockTex) _rockTex = pm.map; const tx = green ? grassTex() : _rockTex; if (pm.map !== tx) { pm.map = tx; pm.bumpMap = tx; }
      if (green) pm.bumpScale = 0.09; pm.userData.uVar = green ? 1.4 : b.id === 'glacia' || b.id === 'nevee' || b.id === 'eolys' ? 0.25 : 0.55; }
  }
  /* Rochers dispersés autour du vaisseau (décor 3D, ancrés au sol : ils ne bougent pas quand on se déplace). */
  const ROCKN = 640;
  function makeRocks() {
    const g = new T.IcosahedronGeometry(1, QL() > 0 ? 1 : 0), m = new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
    if (QL() > 0) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + 0.5 * fbm(x * 1.7 + 3, y * 1.7, z * 1.7, 5, 3); p.setXYZ(i, x * k, y * k * 0.85, z * k); } g.computeVertexNormals(); m.bumpMap = groundTex(); m.bumpScale = 0.4; }
    const r = new T.InstancedMesh(g, m, ROCKN); r.instanceMatrix.setUsage(T.DynamicDrawUsage); r.setColorAt(0, new T.Color(1, 1, 1)); r.count = 0; r.castShadow = true; r.receiveShadow = true; r.frustumCulled = false; F_ROCKS = r;
    // cratères (astres sans atmosphère) : cuvette et rebord surélevé, instanciés
    const cp = []; for (let i = 0; i <= 14; i++) { const x = i / 14 * 1.35, y = x < 1 ? -0.22 * (1 - x * x) + 0.1 * x ** 6 : 0.1 * Math.exp(-(((x - 1) / 0.16) ** 2)) - 0.01; cp.push(new T.Vector2(Math.max(0.0001, x), y)); }
    const cg = new T.LatheGeometry(cp, QL() > 0 ? 28 : 16); const cm = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ roughness: 1, metalness: 0, side: T.DoubleSide }), 90); cm.instanceMatrix.setUsage(T.DynamicDrawUsage); cm.setColorAt(0, new T.Color(1, 1, 1)); cm.count = 0; cm.receiveShadow = true; cm.frustumCulled = false; r.add(cm); r.userData.cr = cm;
    // dune : pente douce au vent, crête décalée, pied qui se fond dans le sol (v50)
    const dg = (() => { const nr = QL() > 0 ? 10 : 6, na = QL() > 0 ? 28 : 16, P = [], U = [], I = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = i / nr, a = j / na * TAU, c = Math.cos(a), s2 = Math.sin(a), k = Math.cos(r * Math.PI / 2), y = k * k * (1 + 0.25 * Math.sin(r * 9) * (1 - r) * Math.cos(a * 2)); P.push(r * c * (1 + 0.14 * Math.sin(a * 3 + 1)), y, r * s2 + 0.34 * y * (1 - 0.5 * c * c)); U.push(r * c * 7, r * s2 * 2.4); } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const q = i * (na + 1) + j; I.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; })();
    const dm = new T.InstancedMesh(dg, new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), 120); dm.instanceMatrix.setUsage(T.DynamicDrawUsage); dm.setColorAt(0, new T.Color(1, 1, 1)); dm.count = 0; dm.receiveShadow = true; dm.castShadow = true; dm.frustumCulled = false; r.add(dm); r.userData.du = dm; return r; }
  let F_ROCKS = null; const ROCKD = { selene: 1, minara: 0.9, keron: 1, cendre: 1, eolys: 0.9, nevee: 0.5, nyx: 0.9, erebe: 1, rubra: 1, vespera: 0.6, glacia: 0.55, terra: 0.3, thalassa: 0.25 };
  const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
  function rebuildRocks(b, thC) {
    const R = F_ROCKS, lp = F.lastPatch, dens = ROCKD[b.id] || 0; R.count = 0; F.rockAt = { body: b.id, th: thC };
    if (!dens || !lp) { R.instanceMatrix.needsUpdate = true; return; }
    const cell = 70, W = 13, ci = Math.round(thC * b.R / cell), s = b.seed || 1; let n = 0;
    for (let a = -W; a <= W && n < ROCKN; a++) for (let j = -W; j <= W && n < ROCKN; j++) {
      const id = (ci + a) * 977 + j * 131, h0 = thash(id, s + 5); if (h0 > dens * 0.85) continue;
      const nk = 1 + Math.floor(thash(id + 1, s) * 2.2);
      for (let u = 0; u < nk && n < ROCKN; u++) {
        const th = ((ci + a) + thash(id + 2 + u * 5, s)) * cell / b.R, lat = (j + thash(id + 3 + u * 5, s) - 0.5) * cell / b.R;
        if (Math.abs(lat) * b.R < 9) continue;
        let h = terrain3(b, th, lat); if (b.sea && h < 2) continue;
        if (b.id === 'terra' && (Math.abs(angDiff(th, PAD_TH)) * b.R < 1600 || h < 250)) continue; if (b.id === 'rubra' && rubDist(th, lat) < 140) continue;
        const z0 = thash(id + 4 + u * 5, s), sz = 0.25 + 3.2 * z0 * z0 * z0 * (b.id === 'terra' ? 0.6 : 1), rr = b.R + h + sz * 0.25, cl = Math.cos(lat);
        _v.set(rr * cl * Math.cos(th) - lp.ox, rr * cl * Math.sin(th) - lp.oy, rr * Math.sin(lat));
        _e.set(z0 * 7, thash(id + 6 + u, s) * 7, thash(id + 7 + u, s) * 7); _q.setFromEuler(_e);
        _s.set(sz * (0.8 + 0.5 * thash(id + 8 + u, s)), sz * (0.5 + 0.4 * thash(id + 9 + u, s)), sz * (0.8 + 0.5 * thash(id + 10 + u, s)));
        _m4.compose(_v, _q, _s); R.setMatrixAt(n, _m4);
        const c = surfColor(b, h, thash(id + 11 + u, s), lat), dk = 0.55 + 0.25 * thash(id + 12 + u, s);
        _c.setRGB((c[0] / 255 * dk) ** 2.2, (c[1] / 255 * dk) ** 2.2, (c[2] / 255 * dk) ** 2.2); R.setColorAt(n, _c); n++; } }
    R.count = n; R.instanceMatrix.needsUpdate = true; if (R.instanceColor) R.instanceColor.needsUpdate = true; plantTrees(b, thC);
    const C = R.userData.cr; if (C) { let m = 0; if (airless(b) && b.type !== 'gas') { const cs = 150, CW = 7, cj = Math.round(thC * b.R / cs);
      for (let a = -CW; a <= CW && m < 90; a++) for (let j = -CW; j <= CW && m < 90; j++) { const id = (cj + a) * 733 + j * 197 + 17, h0 = thash(id, s + 9); if (h0 > 0.42) continue;
        const th = ((cj + a) + thash(id + 1, s)) * cs / b.R, lat = (j + thash(id + 2, s) - 0.5) * cs / b.R; if (Math.abs(lat) * b.R < 30 && Math.abs(angDiff(th, thC)) * b.R < 30) continue;
        const z = thash(id + 3, s), rad = 4 + 34 * z * z, h = terrain3(b, th, lat), rr = b.R + h + 0.05, cl = Math.cos(lat), up = new T.Vector3(cl * Math.cos(th), cl * Math.sin(th), Math.sin(lat));
        _v.set(rr * cl * Math.cos(th) - lp.ox, rr * cl * Math.sin(th) - lp.oy, rr * Math.sin(lat)); _q.setFromUnitVectors(new T.Vector3(0, 1, 0), up); _s.set(rad, rad * (0.8 + 0.4 * thash(id + 4, s)), rad); _m4.compose(_v, _q, _s); C.setMatrixAt(m, _m4);
        const c = surfColor(b, h, thash(id + 5, s), lat), dk = 0.8 + 0.15 * thash(id + 6, s); _c.setRGB((c[0] / 255 * dk) ** 2.2, (c[1] / 255 * dk) ** 2.2, (c[2] / 255 * dk) ** 2.2); C.setColorAt(m, _c); m++; } }
      C.count = m; C.instanceMatrix.needsUpdate = true; if (C.instanceColor) C.instanceColor.needsUpdate = true; }
    const D = R.userData.du; if (D) { let m = 0; const DUN = { rubra: 1, vespera: 0.8, eolys: 0.6 }; { const pm = F.patch.material, dm = D.material; if (dm.map !== pm.map) { dm.map = pm.map; dm.bumpMap = pm.map; dm.bumpScale = 0.2; dm.needsUpdate = true; } } if (DUN[b.id]) { const ds = 120, DW = 8, dj = Math.round(thC * b.R / ds), wind = 0.6;
      for (let a = -DW; a <= DW && m < 120; a++) for (let j = -DW; j <= DW && m < 120; j++) { const id = (dj + a) * 541 + j * 263 + 29, h0 = thash(id, s + 13); if (h0 > 0.55 * DUN[b.id]) continue;
        const th = ((dj + a) + thash(id + 1, s)) * ds / b.R, lat = (j + thash(id + 2, s) - 0.5) * ds / b.R; if (Math.abs(lat) * b.R < 25 && Math.abs(angDiff(th, thC)) * b.R < 25) continue;
        if (b.id === 'rubra' && rubDist(th, lat) < 200) continue; const h = terrain3(b, th, lat); if (b.sea && h < 2) continue; const len = 30 + 50 * thash(id + 3, s), hgt = 2 + 5 * thash(id + 4, s), rr = b.R + h - hgt * 0.05, cl = Math.cos(lat), up = new T.Vector3(cl * Math.cos(th), cl * Math.sin(th), Math.sin(lat));
        _v.set(rr * cl * Math.cos(th) - lp.ox, rr * cl * Math.sin(th) - lp.oy, rr * Math.sin(lat)); _q.setFromUnitVectors(new T.Vector3(0, 1, 0), up); const qy = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), wind + 0.3 * thash(id + 5, s)); _q.multiply(qy);
        _s.set(len, hgt, len * 0.32); _m4.compose(_v, _q, _s); D.setMatrixAt(m, _m4); const c = surfColor(b, h, thash(id + 6, s), lat), dk = 0.95 + 0.12 * thash(id + 7, s); _c.setRGB((c[0] / 255 * dk) ** 2.2, (c[1] / 255 * dk) ** 2.2, (c[2] / 255 * dk) ** 2.2); D.setColorAt(m, _c); m++; } }
      D.count = m; D.instanceMatrix.needsUpdate = true; if (D.instanceColor) D.instanceColor.needsUpdate = true; } }
  /* Forêts procédurales sur Terra (troncs + feuillages instanciés). */
  let TREES = null;
  function mergeGeo(list) { const P = [], Nn = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); P.push(...g.attributes.position.array); Nn.push(...g.attributes.normal.array); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); return g; }
  function makeTrees() {
    const N = QL() > 1 ? 1100 : 650, fg = mergeGeo([[1, 0.5, 0], [0.8, 0.45, 0.28], [0.58, 0.42, 0.58]].map(([w, h, y]) => { const c = new T.ConeGeometry(w, h, 8, 1, true); c.translate(0, y + h / 2, 0); return c; })); const tg = new T.CylinderGeometry(0.06, 0.09, 1, 5); tg.translate(0, 0.5, 0);
    const fol = new T.InstancedMesh(fg, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true, side: T.DoubleSide }), N), tr = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95 }), N);
    fol.setColorAt(0, new T.Color(1, 1, 1));
    for (const o of [fol, tr]) { o.count = 0; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); }
    TREES = { fol, tr, N }; F.patch.add(fol); F.patch.add(tr); }
  function plantTrees(b, thC) {
    if (!QL()) return; if (!TREES) makeTrees(); const { fol, tr, N } = TREES, lp = F.lastPatch; let n = 0;
    if ((b.id === 'terra' || b.id === 'eden') && lp) { const cell = 34, Wd = 28, ci = Math.round(thC * b.R / cell), s = 91;
      for (let a = -Wd; a <= Wd && n < N; a++) for (let j = -Wd; j <= Wd && n < N; j++) {
        const th = ((ci + a) + thash((ci + a) * 31 + j, s)) * cell / b.R, lat = (j + thash((ci + a) * 17 + j * 5, s + 1) - 0.5) * cell / b.R;
        const forest = fbm(th * b.R / 900, lat * b.R / 900, 3, 7, 3); if (forest < 0.5 || thash((ci + a) * 7 + j * 13, s + 2) > (forest - 0.5) * 3.2) continue;
        if (Math.abs(angDiff(th, PAD_TH)) * b.R < 1900 || (Math.abs(lat) * b.R < 260 && Math.abs(angDiff(th, PAD_TH)) * b.R < 6500)) continue;
        const h = terrain3(b, th, lat); if (h < 15 || h > 1150) continue;
        const z0 = thash((ci + a) * 3 + j * 29, s + 3), hh = 7 + 13 * z0, w = hh * (0.22 + 0.1 * thash(j * 3 + a, s + 4)), rr = b.R + h - 0.4, cl = Math.cos(lat);
        _v.set(rr * cl * Math.cos(th) - lp.ox, rr * cl * Math.sin(th) - lp.oy, rr * Math.sin(lat)); const up = _up.set(cl * Math.cos(th), cl * Math.sin(th), Math.sin(lat));
        _q.setFromUnitVectors(_e2.set(0, 1, 0), up); _q.multiply(_q2.setFromAxisAngle(_e2, z0 * 9));
        _m4.compose(_v.addScaledVector(up, hh * 0.28), _q, _s.set(w, hh * 0.78, w)); fol.setMatrixAt(n, _m4);
        _v.addScaledVector(up, -hh * 0.28); _m4.compose(_v, _q, _s.set(w * 1.2, hh * 0.3, w * 1.2)); tr.setMatrixAt(n, _m4);
        const g = 0.65 + 0.45 * thash(j * 11 + a, s + 5), hu = thash(a * 5 + j, s + 6); _c.setRGB((0.04 + 0.05 * hu) * g, (0.15 + 0.06 * hu) * g, 0.05 * g); fol.setColorAt(n, _c); n++; } }
    fol.count = tr.count = n; fol.instanceMatrix.needsUpdate = tr.instanceMatrix.needsUpdate = true; if (fol.instanceColor) fol.instanceColor.needsUpdate = true; }
  const _e2 = new T.Vector3(), _q2 = new T.Quaternion(), _up = new T.Vector3();
  /* Complexe de lancement. Repère local : Y = vertical (Terra au point θ = π/2), X = horizontal. */
  function buildPad() {
    const g = new T.Group();
    const add = (o) => { o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); g.add(o); return o; };
    add(cyl(16, 18, 3, 'concrete', -1.5, 40)); add(box(8, 3.2, 22, 'concreteDark', 0, -1.4, 0));
    // tour de lancement
    const tw = new T.Group(); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) tw.add(box(0.3, 46, 0.3, 'steelRed', x, 23, z));
    for (let y = 2; y < 46; y += 4) { tw.add(box(3.3, 0.2, 0.2, 'steelRed', 0, y, -1.5)); tw.add(box(3.3, 0.2, 0.2, 'steelRed', 0, y, 1.5)); tw.add(box(0.2, 0.2, 3.3, 'steelRed', -1.5, y, 0)); tw.add(box(0.2, 0.2, 3.3, 'steelRed', 1.5, y, 0)); }
    tw.add(box(4, 1, 4, 'steelRed', 0, 46.5, 0)); tw.add(box(6, 0.4, 1, 'steelRed', 4, 30, 0)); tw.add(box(6, 0.4, 1, 'steelRed', 4, 18, 0));
    tw.position.set(-10, 0, -4); add(tw);
    const lamp = new T.Mesh(new T.SphereGeometry(0.4, 8, 6), new T.MeshBasicMaterial({ color: 0xff3020 })); lamp.position.set(-10, 47.4, -4); g.add(lamp);
    // bâtiment d'assemblage
    const vab = new T.Group(); vab.add(box(70, 95, 60, 'building', 0, 47.5, 0)); vab.add(box(70.2, 6, 60.2, 'orange', 0, 80, 0)); vab.add(box(26, 72, 0.5, 'dark', 0, 36, 30.1));
    for (let i = 0; i < 6; i++) vab.add(box(0.4, 95, 60.4, 'concreteDark', -35 + i * 14, 47.5, 0));
    vab.position.set(320, 0, -120); add(vab);
    // centre de contrôle
    const cc = new T.Group(); cc.add(cyl(28, 30, 14, 'building', 7, 40)); cc.add(cyl(27, 27, 6, 'glass', 17, 40)); cc.add(cyl(22, 28, 4, 'building', 22, 40)); cc.position.set(-380, 0, -160); add(cc);
    // antennes de suivi
    for (const [x, z] of [[-620, 120], [-700, 40]]) { const a = new T.Group(); a.add(cyl(1.5, 2.5, 16, 'building', 8, 12)); const d = new T.Mesh(new T.SphereGeometry(13, 32, 10, 0, TAU, 0, 0.55), mat('white')); d.material = d.material.clone(); d.material.side = T.DoubleSide; d.rotation.x = Math.PI * 0.75; d.position.y = 26; a.add(d); a.position.set(x, 0, z); add(a); }
    // hangars, réservoirs
    for (let i = 0; i < 3; i++) { const hgr = new T.Group(); const hc = new T.Mesh(new T.CylinderGeometry(14, 14, 40, 24, 1, false, 0, Math.PI), mat('silver')); hc.rotation.z = Math.PI / 2; hc.rotation.y = Math.PI / 2; hc.position.y = 0; hgr.add(hc); hgr.position.set(560 + i * 36, 0, 140); add(hgr); }
    for (let i = 0; i < 3; i++) add(sph(7, 'white', 120 + i * 18, 7, 90));
    // routes
    const road = box(1600, 0.3, 12, 'concreteDark', 0, 0.1, 40); road.receiveShadow = true; g.add(road); g.add(box(12, 0.3, 300, 'concreteDark', 320, 0.12, -100));
    // arbres
    const tgeo = mergeGeo([[1, 0.5, 0.08], [0.8, 0.45, 0.33], [0.58, 0.42, 0.6]].map(([w, h, y]) => { const c = new T.ConeGeometry(w * 3.6, h * 12, 9, 1, true); c.translate(0, (y + h / 2) * 12 - 6, 0); return c; })), tk = new T.CylinderGeometry(0.35, 0.5, 3, 6);
    const tm = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true, side: T.DoubleSide }), TI = new T.InstancedMesh(tgeo, tm, 160), TK = new T.InstancedMesh(tk, new T.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95 }), 160); let ni = 0; const M4 = new T.Matrix4(), Q = new T.Quaternion(), C = new T.Color();
    for (let i = 0; i < 160; i++) { const x = (hash3(i, 1, 1, 4) * 2 - 1) * 850, z = (hash3(i, 2, 1, 4) * 2 - 1) * 600; if (Math.abs(x) < 80 && Math.abs(z) < 80) continue; if (Math.abs(z - 40) < 20) continue; if (x > 250 && x < 400 && z < -40) continue;
      const sc = 0.7 + hash3(i, 3, 1, 4) * 0.8, hu = hash3(i, 5, 1, 4); Q.setFromAxisAngle(new T.Vector3(0, 1, 0), hu * 6); M4.compose(new T.Vector3(x, 6 * sc + 1.2 * sc, z), Q, new T.Vector3(sc, sc, sc)); TI.setMatrixAt(ni, M4);
      M4.compose(new T.Vector3(x, 1.5 * sc, z), Q, new T.Vector3(sc, sc, sc)); TK.setMatrixAt(ni, M4); C.setRGB(0.06 + 0.06 * hu, 0.2 + 0.08 * hash3(i, 6, 1, 4), 0.07); TI.setColorAt(ni, C); ni++; }
    TI.count = TK.count = ni; TI.castShadow = TK.castShadow = true; g.add(TI); g.add(TK);
    g.userData.lamp = lamp; return g;
  }

  /* Caméra de poursuite autour du vaisseau actif. */
  /* Sélection d'une pièce en vol (toucher) */
  function shown(o) { for (let q = o; q; q = q.parent) { if (!q.visible) return false; if (q === F.sc) return true; } return false; }
  const _sb = new T.Box3();
  function selUpdate() { const o = F.selObj; if (!o || !shown(o)) { F.selBox.visible = F.selFill.visible = false; return; }
    o.updateWorldMatrix(true, true); F.selB.makeEmpty();
    o.traverseVisible(m => { if (!m.isMesh || !m.geometry || m.material.type === 'ShaderMaterial') return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); _sb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); F.selB.union(_sb); });
    if (F.selB.isEmpty()) { F.selBox.visible = F.selFill.visible = false; return; } F.selB.expandByScalar(0.06); F.selBox.visible = F.selFill.visible = true; F.selB.getCenter(F.selFill.position); F.selB.getSize(F.selFill.scale);
    F.selBox.material.opacity = 0.55 + 0.45 * Math.sin(F.t * 5) ** 2; }
  GFX.flightSelect = function (obj) { if (!F) return; F.selObj = obj || null; if (!obj) F.selBox.visible = F.selFill.visible = false; };
  GFX.flightPick = function (sx, sy) {
    if (!F) return null; const L = []; for (const [id, e] of F.vmeshes) if (e.obj.visible && e.obj.parent === F.sc) L.push(e.obj);
    F.ray.setFromCamera(new T.Vector2(sx / W * 2 - 1, -(sy / H) * 2 + 1), F.cam);
    const hits = F.ray.intersectObjects(L, true);
    for (const h of hits) { const o = h.object; if (!o.isMesh || !shown(o) || (o.material && o.material.type === 'ShaderMaterial')) continue;
      let root = o; while (root.parent && root.parent !== F.sc) root = root.parent; let vid = null; for (const [id, e] of F.vmeshes) if (e.obj === root) vid = id; if (vid == null) continue;
      // chemin : de la pièce touchée jusqu'à la racine (branches des structures en croix)
      const path = []; let pick = null, need = true;
      for (let q = o; q && q !== root.parent; q = q.parent) { const u = q.userData; if (!u) continue;
        if (u.idx !== undefined && need) { path.unshift({ i: u.idx, j: u.rad }); need = false; if (!pick) pick = q; }
        else if (u.branch) { path.unshift({ i: u.branch.i, side: u.branch.side }); } }
      return { vid, path: path.length ? path : null, obj: pick || root, dist: h.distance }; }
    return null;
  };
  GFX._F = () => F;
  GFX.flightCamReset = function () { if (!F) return; F.yaw = Math.PI; F.pitch = 0.12; F.zoom = 1; F.panX = 0; F.panY = 0; };
  GFX.flightPanBy = function (fx, fy) { const b = F.lastBase || 20; F.panX = clamp((F.panX || 0) + fx * b, -b * 4, b * 4); F.panY = clamp((F.panY || 0) + fy * b, -b * 4, b * 4); };
  GFX.flightOrbit = function (dx, dy) { F.yaw += dx * 0.006; F.pitch = clamp(F.pitch + dy * 0.006, -1.4, 1.4); };
  GFX.flightZoom = function (f) { F.zoom = clamp(F.zoom * f, 0.15, 4000); };
  GFX.ctlSign = function () { return F && Math.cos(F.yaw) > 0 ? -1 : 1; };

  function partsKey(parts) { return parts.map(p => p.id + (p.flip ? '^' : '') + (p.rad || []).map(g => g.id + g.n).join('') + (p.branches ? '{' + Object.keys(p.branches).map(k => k + ':' + partsKey(p.branches[k].parts)).join(';') + '}' : '')).join('|'); }
  function vesselKey(v) { return v.kind + ':' + partsKey(v.parts); }
  function getVMesh(v) {
    let e = F.vmeshes.get(v.id); const key = v.kind === 'ship' ? vesselKey(v) : v.kind + (v.crew[0] || 0);
    if (!e || e.key !== key) {
      if (e) F.sc.remove(e.obj);
      let obj;
      if (v.kind === 'eva') { const k = G.crew.find(c => c.id === v.crew[0]); obj = buildHuman(k ? k.suit : 0); }
      else if (v.kind === 'flag') obj = buildFlag();
      else obj = buildVessel(v.parts, { key });
      F.sc.add(obj); e = { key, obj }; F.vmeshes.set(v.id, e);
    }
    return e;
  }
  GFX.renderFlight = function (dt) {
    const act = activeV(); if (!act || !F) return;
    F.t += dt; F.dt = dt; const t = U().t, b = BODIES[act.body], shipAbs = vAbs(act, t), bAbs = bodyAbs(b, t);
    const r = Math.hypot(act.x, act.y), ux = act.x / r, uy = act.y / r, alt = r - b.R, agl = act.kind === 'flag' ? 0 : aglOf(act);
    // corps célestes
    // la scène de vol est tracée dans le PLAN ORBITAL du vaisseau (orbites inclinées) : on y projette le reste du système
    const PL = act.pl || null, inP = (X, Y, Z) => from3(PL, X, Y, Z), sy0 = bodyAbs(BODIES[b.sys], t), sd = inP(sy0.x - shipAbs.x, sy0.y - shipAbs.y, -(shipAbs.z || 0));
    const sunDir = new T.Vector3(sd[0], sd[1], sd[2]).normalize();
    if (window.surfRot) { const k = surfRot(b, act); if (k) sunDir.applyAxisAngle(new T.Vector3(...inP(0, 0, 1)).normalize(), k); }
    if (F._plKey !== String(PL)) { F._plKey = String(PL); const M = plM(PL); F._plQ = new T.Quaternion(); if (M) F._plQ.setFromRotationMatrix(new T.Matrix4().set(M[0], M[3], M[6], 0, M[1], M[4], M[7], 0, M[2], M[5], M[8], 0, 0, 0, 0, 1)); }
    const SY = b.sys; for (const id of BODY_ORDER) { const g = F.bodies[id], bb = BODIES[id]; if (bb.sys !== SY) { g.visible = false; continue; } const p = bodyAbs(bb, t), q3 = inP(p.x - shipAbs.x, p.y - shipAbs.y, -(shipAbs.z || 0)), dx = q3[0], dy = q3[1], d = Math.hypot(dx, dy, q3[2]);
      const ang = bb.R / Math.max(d, 1); g.visible = ang > 2e-4 || id === SY; if (!g.visible) continue; g.position.set(dx, dy, q3[2]); g.quaternion.copy(F._plQ);
      if (g.userData.atmo) { const us = inP(sy0.x - p.x, sy0.y - p.y, 0); g.userData.atmo.visible = d > bb.R + bb.atmo * 0.9; g.userData.atmo.material.uniforms.uSun.value.set(us[0], us[1], us[2]).normalize(); }
      if (g.userData.clouds) { g.userData.clouds.rotation.z = F.t * 0.0004; const sh = g.userData.clouds.userData.shadow; if (sh) { sh.rotation.z = F.t * 0.0004 + 0.004; sh.visible = d > bb.R + 25000; } } }
    F.sun.position.copy(sunDir).multiplyScalar(200); F.sun.target.position.set(0, 0, 0);
    const lit = sunFactor(act) > 0; F.sun.intensity = lit ? 2.6 : 0.0;
    // ciel
    const rho = b.atmo && alt < b.atmo ? Math.exp(-Math.max(0, alt) / (b.H * 1.5)) : 0;
    const up = new T.Vector3(ux, uy, 0), sk = F.sky.material.uniforms; sk.uUp.value.copy(up); sk.uSun.value.copy(sunDir); sk.uA.value = clamp(rho * 1.6, 0, 1);
    if (b.id === 'terra' || b.id === 'thalassa') { sk.uZen.value.set(0x2a6fd0); sk.uHor.value.set(0xb4dcff); } else if (b.id === 'rubra') { sk.uZen.value.set(0x8a5a48); sk.uHor.value.set(0xe6b090); } else if (b.id === 'vespera') { sk.uZen.value.set(0x5a2a8a); sk.uHor.value.set(0xd0a0f0); } else { sk.uZen.value.set(0xc09060); sk.uHor.value.set(0xf0d8a8); }
    if (sk.uSet) skyLook(b, sk, up, sunDir, rho, lit);
    F.stars.material.opacity = clamp(1 - rho * 2.2, 0, 1);
    F.amb.intensity = 0.22 + rho * 0.3; if (lit) F.sun.intensity = 2.6 - Math.min(1, rho) * 0.75; F.hemi.intensity = 0.15 + rho * 0.45;
    // terrain proche
    const showPatch = b.type !== 'star' && b.type !== 'gas' && agl < Math.max(160000, b.R * 0.25);
    if (showPatch) {
      const th = Math.atan2(act.y, act.x), range = clamp(Math.sqrt(2 * b.R * Math.max(agl, 60)) * 1.7 + 3000, 6000, b.R * 0.9), lp = F.lastPatch;
      if (!lp || lp.body !== b.id || (lp.pl !== (act.pl || null) && plAngle(lp.pl, act.pl) + Math.abs(((lp.pl || [0, 0])[1] - (act.pl || [0, 0])[1]) * Math.sin((act.pl || [0])[0])) > 0.0004) || Math.abs(angDiff(lp.th, th)) * b.R > lp.range * 0.12 || Math.abs(range / lp.range - 1) > 0.35) rebuildPatch(b, th, range, act.pl);
      F.patch.visible = true; F.patch.position.set(F.lastPatch.ox - act.x, F.lastPatch.oy - act.y, 0);
      if (agl < 4000) { const ra = F.rockAt; if (!ra || ra.body !== b.id || Math.abs(angDiff(ra.th, th)) * b.R > 250) rebuildRocks(b, th); F_ROCKS.visible = true; } else F_ROCKS.visible = false;
      if (TREES) TREES.fol.visible = TREES.tr.visible = agl < 9000;
    } else F.patch.visible = false;
    // la sphère basse résolution de l'astre ne doit jamais recouvrir le terrain détaillé
    { const sph = F.bodies[b.id] && F.bodies[b.id].userData.sphere; if (sph) { if (!sph.userData.low) { let mn = 0; if (TERR[b.id]) { mn = 1e9; for (let i = 0; i < 2048; i++) mn = Math.min(mn, terrainRaw(b, i / 2048 * TAU)); } sph.userData.low = b.R + (b.sea ? -60 : mn - b.R * 6e-4 - 150); }
      sph.scale.setScalar(showPatch ? sph.userData.low : sph.userData.rr); } }
    // complexe de lancement
    const padX = 0 - act.x, padY = BODIES.terra.R + PAD_H - act.y;
    F.pad.visible = act.body === 'terra' && Math.hypot(padX, padY) < 60000; if (F.pad.visible) { F.pad.position.set(padX, padY, 0); F.pad.userData.lamp.visible = Math.floor(F.t * 1.5) % 2 === 0; }
    if (GFX.extra) try { GFX.extra(F, act, b, t, dt); } catch (e) { console.error(e); }
    // vaisseaux chargés
    const seen = new Set(), L = loadedSet(act); let totalThr = 0;
    for (const v of U().vessels) {
      if (v.dead || v.body !== act.body) continue; let s = stateAt(v, t), dz = 0; if (v.pl !== act.pl) { const rb = rebase(s, v.pl, act.pl); s = rb.s; dz = rb.z; } const dx = s[0] - act.x, dy = s[1] - act.y; if (Math.hypot(dx, dy, dz) > 30000) continue;
      const e = getVMesh(v), o = e.obj; seen.add(v.id); o.visible = true; o.position.set(dx, dy, dz); o.rotation.set(v.na || 0, 0, v.a - Math.PI / 2, 'ZXY');
      if (v.kind === 'ship') { const gm = geom(v.parts); o.userData.inner.position.y = gm.comT; const on = RT.engOn[v.id] || []; const vb = BODIES[v.body], sOpen = !v.landed && depOn(v) && (!vb.atmo || altOf(v) > vb.atmo); GFX.animDeploy(o, v, dt); const rOn = on.length > 0 && act === v && (RT.thrNow || v.throttle) > 0; o.traverse(q => { if (q.userData.spin) q.userData.spin.rotation.y = q.userData.rotor ? (q.userData.spin.rotation.y + (rOn ? 0.9 : 0.02) * Math.min(1, dt * 60)) : F.t * 0.25; if (q.userData.sailSheet) q.visible = sOpen; }); bayAnim(o);
        for (const en of o.userData.engines) { const isOn = on.includes(en.inst) && (!act.dead || v !== act); en.flame.visible = isOn && (RT.warp <= PHYS_MAX || RT.elecFast) && !en.d.sail; if (isOn) { const tf = PARTS[en.inst.id].r.SF ? 1 : v.throttle; updateFlame(en.flame, tf, v === act ? RT.pf : 1, F.t); totalThr += tf; } }
        if (v === act && act.dead) o.visible = false;
      } else if (v.kind === 'eva') { const u = o.userData; animHuman(u, v, F.dt || 0.016); u.jet.visible = !!v.jet; if (v.jet) updateFlameLike(u.jet, F.t); const dp = v.eva && v.eva.dep || 0; u.chute.visible = dp > 0.02; if (dp > 0.02) { const s = 0.6 + dp * 2.4; u.chute.scale.set(s, 1 + dp * 1.6, s); u.chute.position.y = 1.9 + dp * 2.3; } }
      else if (v.kind === 'flag') { o.rotation.set(0, 0, v.a - Math.PI / 2); }
    }
    for (const [id, e] of F.vmeshes) if (!seen.has(id)) { if (!vById(id)) { F.sc.remove(e.obj); freeTree(e.obj); F.vmeshes.delete(id); } else e.obj.visible = false; }
    selUpdate();
    // débris
    const dseen = new Set();
    for (const d of RT.debris) { let o = F.dmeshes.get(d); if (!o) { o = buildVessel(d.parts, { noFx: true }); F.sc.add(o); F.dmeshes.set(d, o); } dseen.add(d); o.position.set(d.x - act.x, d.y - act.y, 0); o.rotation.set(0, 0, d.a - Math.PI / 2); o.userData.inner.position.y = o.userData.gm.comT; }
    for (const [d, o] of F.dmeshes) if (!dseen.has(d)) { F.sc.remove(o); freeTree(o); F.dmeshes.delete(d); }
    // parachute
    F.chute.visible = false;
    for (const [id, e] of F.vmeshes) { const v = vById(id), o = e.obj; if (!v || v.kind !== 'ship' || !o.visible || !o.userData.chutes) continue; chuteAnim(o, v); }
    // plasma de rentrée
    if ((RT.fluxV || RT.flux) > 0.004 && act.kind === 'ship' && !act.dead) { const gm = geom(act.parts), sp = Math.hypot(act.vx, act.vy) || 1, k = clamp(1 - Math.exp(-Math.max(0, (RT.fluxV || RT.flux) - 0.004) * 12), 0, 1), u = F.plasma.material.uniforms; F.plasma.visible = true; u.uA.value = k * (0.55 + 0.08 * Math.sin(F.t * 31)); u.uK.value = k; u.uT.value = F.t;
      const L0 = window.leadPt ? leadPt(act) : { x: act.vx / sp * gm.H * 0.5, y: act.vy / sp * gm.H * 0.5 }, so = gm.wmax * (0.18 - 0.06 * k); F.plasma.position.set(L0.x + act.vx / sp * so, L0.y + act.vy / sp * so, 0);
      const L = gm.H * (0.7 + 0.6 * k) + gm.wmax, W = gm.wmax * (0.8 + 0.45 * (1 - k)); F.plasma.scale.set(W, L, W); F.plasma.rotation.set(0, 0, Math.atan2(act.vy, act.vx) - Math.PI / 2);
      if (GFX.plasmaTrail) GFX.plasmaTrail(F, act, gm, k); }
    else { F.plasma.visible = false; if (GFX.plasmaTrail) GFX.plasmaTrail(F, null); }
    // lumière de la flamme
    F.plume.intensity = totalThr > 0 && RT.warp <= PHYS_MAX ? (3 + totalThr * 2) * (PP ? 0.55 : 1) : 0; if (act.kind === 'ship') { const gm = geom(act.parts); F.plume.position.set(-Math.cos(act.a) * (gm.comB + 3), -Math.sin(act.a) * (gm.comB + 3), 0); }
    if (GFX.late) GFX.late(F, act);
    // particules
    flightParticles(act, dt, b, rho);
    updateParticles(F.smoke, Math.min(dt * Math.min(WARPS[RT.warp], 4), 0.2), act.x, act.y); updateParticles(F.fire, Math.min(dt * Math.min(WARPS[RT.warp], 4), 0.2), act.x, act.y);
    // caméra
    const gmA = act.kind === 'ship' ? geom(act.parts) : { H: 1.8, wmax: 1 };
    const base = Math.max(6, gmA.H * 1.9 + gmA.wmax * 2 + 4) * F.zoom;
    const E = new T.Vector3(uy, -ux, 0), Z = new T.Vector3(0, 0, 1);
    const off = new T.Vector3().addScaledVector(E, Math.cos(F.pitch) * Math.sin(F.yaw)).addScaledVector(up, Math.sin(F.pitch)).addScaledVector(Z, Math.cos(F.pitch) * Math.cos(F.yaw)).multiplyScalar(base);
    F.lastBase = base; const fw = off.clone().negate().normalize(), rgt = new T.Vector3().crossVectors(fw, up).normalize(), cup = new T.Vector3().crossVectors(rgt, fw).normalize();
    const panV = rgt.multiplyScalar(F.panX || 0).add(cup.multiplyScalar(F.panY || 0)); if (F.focus41) panV.add(F.focus41); if (F.shake44) panV.add(F.shake44);
    F.cam.position.copy(off).add(panV); F.cam.up.copy(up); F.cam.lookAt(panV);
    if (agl < 3 * base && act.kind !== 'flag') { // éviter de passer sous le sol
      const cp = F.cam.position, pr = Math.hypot(act.x + cp.x, act.y + cp.y), sr = surfaceAt(b, Math.atan2(act.y + cp.y, act.x + cp.x), act.pl).r + 1.5;
      if (pr < sr) { const k = sr - pr; F.cam.position.addScaledVector(up, k); F.cam.lookAt(panV); } }
    if (GFX.cockpit && act.kind === 'ship' && !act.dead) { // vue cockpit : depuis le nez, regard vers l'avant
      const n = new T.Vector3(Math.cos(act.a) * Math.cos(act.na || 0), Math.sin(act.a) * Math.cos(act.na || 0), Math.sin(act.na || 0)), top = (gmA.comT || gmA.H / 2) + 0.4;
      let cu = up.clone().addScaledVector(n, -up.dot(n)); if (cu.lengthSq() < 0.01) cu = Z.clone(); cu.normalize();
      F.cam.position.copy(n).multiplyScalar(top).addScaledVector(cu, 0.25 + (F.panY || 0) * 0.1); F.cam.up.copy(cu); const look = F.cam.position.clone().addScaledVector(n, 100).addScaledVector(cu, Math.tan(clamp(F.pitch - 0.6, -1.2, 1.2)) * 100).addScaledVector(new T.Vector3().crossVectors(n, cu), Math.tan((F.yaw - Math.PI) * 0.5) * 100); F.cam.lookAt(look); }
    if (GFX.cineCam) try { GFX.cineCam(F, act, up, gmA, base); } catch (e) { console.error(e); }
    F.sky.position.copy(F.cam.position); F.stars.position.copy(F.cam.position);
    { const mw = F.stars.userData.mw, sy = typeof vSys === 'function' ? vSys(act) : 'helios'; if (mw && mw.userData.sys !== sy) { mw.userData.sys = sy; const C = { helios: [1, 1, 1, 0], astree: [1.25, 0.72, 0.95, 2.1], ondine: [0.6, 1.15, 1.1, 4.2], rubis: [1.3, 0.62, 0.55, 5.6] }[sy] || [1, 1, 1, 0]; mw.material.color.setRGB(C[0], C[1], C[2]); mw.rotation.set(C[3] * 0.4, C[3], C[3] * 0.2); } }
    { const pm = F.patch.material, sh = pm.userData.sh; if (sh) { sh.uniforms.uTime.value = F.t; sh.uniforms.uVar.value = pm.userData.uVar == null ? 0.6 : pm.userData.uVar; } }
    F.sc.environment = QL() > 0 ? (rho > 0.05 && lit ? GFX.envDay : GFX.envSpace) : null;
    F.cam.near = GFX.cockpit || F.near45 ? 0.05 : clamp(base * 0.01, 0.05, 50); F.cam.updateProjectionMatrix();
    // ombres : caméra d'ombre centrée sur le vaisseau
    F.sun.castShadow = QL() > 0 && agl < 400 && lit;
    R.autoClear = false; R.clear(); R.render(F.bg, F.cam); R.clearDepth(); R.render(F.sc, F.cam); R.autoClear = true;
  };
  /* Couleurs du ciel par astre, nuages, brouillard de distance. */
  const SKYP = { terra: [0x1c5cc4, 0x9fcdf2, 0xff8148, 0.42, 0xffffff, 1 / 48000], thalassa: [0x1a64ae, 0xa6d8e6, 0xff9a5a, 0.55, 0xf4fbff, 1 / 38000],
    rubra: [0x8a5a40, 0xd8a47e, 0x7a9ed8, 0.0, 0xf0c8a8, 1 / 30000], vespera: [0x4e2480, 0xc89ae0, 0xff6aa0, 0.3, 0xf0d8ff, 1 / 24000] };
  const _fc = new T.Color(), _fc2 = new T.Color();
  GFX.SKYP = SKYP; GFX.retex = function (b) { try { if (F) { F.lastPatch = null; F.rockAt = null; } { const g0 = F && F.bodies[b.id]; if (g0 && b.atmo && !g0.userData.atmo) { const am = new T.Mesh(new T.SphereGeometry(1, 64, 32), atmoMat(b.col)); am.scale.setScalar(b.R + b.atmo * 1.25); g0.add(am); g0.userData.atmo = am; } else if (g0 && g0.userData.atmo && b.atmo) g0.userData.atmo.scale.setScalar(b.R + b.atmo * 1.25); } delete texCache[b.id]; const g = F && F.bodies[b.id]; if (g && g.userData.sphere) { const m = g.userData.sphere.material; if (m.map) m.map.dispose(); m.map = planetTexture(b); m.needsUpdate = true; } if (g && g.userData.atmo && g.userData.atmo.material.uniforms && g.userData.atmo.material.uniforms.uCol) g.userData.atmo.material.uniforms.uCol.value.setRGB(b.col[0] / 255, b.col[1] / 255, b.col[2] / 255); } catch (e) { console.error(e); } };
  function skyLook(b, sk, up, sunDir, rho, lit) {
    const P = SKYP[b.id] || [0xb08458, 0xe0c498, 0xff9040, 0.0, 0xffffff, 1 / 34000];
    sk.uZen.value.set(P[0]); sk.uHor.value.set(P[1]); sk.uSet.value.set(P[2]); sk.uCl.value = P[3] * clamp(rho * 3, 0, 1); sk.uClC.value.set(P[4]); sk.uT.value = U().t;
    const e1 = sk.uE1.value.set(0, 0, 1).cross(up).normalize(); sk.uE2.value.copy(up).cross(e1).normalize();
    // brouillard assorti à l'horizon (espace couleur linéaire pour les matériaux)
    const sh = up.dot(sunDir), day = clamp((sh + 0.22) / 0.34, 0, 1), set = clamp((sh + 0.3) / 0.32, 0, 1) * (1 - clamp((sh - 0.02) / 0.38, 0, 1));
    _fc.set(P[1]).lerp(_fc2.set(P[0]), 0.3).lerp(_fc2.set(P[2]), set * 0.45).multiplyScalar((0.03 + 0.97 * day * day) * 0.88); _fc.convertSRGBToLinear();
    if (!F.sc.fog) F.sc.fog = new T.FogExp2(0, 0); F.sc.fog.color.copy(_fc); F.sc.fog.density = rho > 0.002 ? P[5] * Math.sqrt(rho) : 0;
    F.smokeL = lit ? 0.5 + 0.5 * day : 0.3; // jamais noire : la fumée diffuse la lumière du ciel
  }
  function updateFlameLike(m, t) { m.material.uniforms.uT.value = t; m.material.uniforms.uA.value = 0.8; m.rotation.x = Math.PI; }
  function flightParticles(act, dt, b, rho) {
    if (RT.warp > PHYS_MAX) return; const k = Math.min(dt, 0.05);
    for (const ev of RT.ev.splice(0)) {
      if (ev.body !== act.body) continue;
      if (ev.type === 'jump') { for (let i = 0; i < 260; i++) { const a = Math.random() * TAU, z = Math.random() * 2 - 1, sp = 20 + Math.random() * 90;
          emit(F.fire, { x: ev.x, y: ev.y, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: z * sp, life: 0.6 + Math.random() * 1.4, max: 2, s: 3 + Math.random() * 5, r: 0.55, g: 0.8, b: 1, a: 1, drag: 0.8, fade: true, grow: 1.5 }); }
        RT.jumpFx = { t: 0 }; try { Snd.burst(1, 1.2, 180); } catch (e) { } continue; }
      if (ev.type === 'boom') { const n = ev.small ? 40 : 140, s = ev.small ? 0.6 : 1.4;
        for (let i = 0; i < n; i++) { const a = Math.random() * TAU, z = Math.random() * 2 - 1, sp = Math.random() * 30 * s;
          emit(F.fire, { x: ev.x, y: ev.y, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: z * sp, life: 0.8 + Math.random() * 1.2, max: 2, s: 4 + Math.random() * 6 * s, r: 1, g: 0.55 + Math.random() * 0.3, b: 0.2, a: 1, drag: 1.5, fade: true, grow: 1 });
          emit(F.smoke, { x: ev.x, y: ev.y, z: 0, vx: Math.cos(a) * sp * 0.4, vy: Math.sin(a) * sp * 0.4, vz: z * sp * 0.4, life: 3 + Math.random() * 3, max: 6, s: 6 + Math.random() * 8 * s, r: 0.25, g: 0.24, b: 0.23, a: 0.8, drag: 0.6, fade: true, grow: 2 }); }
        if (!ev.small) { Snd.boom(); RT.boom = { t: 0 }; } else Snd.burst(0.8, 0.4, 700);
      } else if (ev.type === 'puff') for (let i = 0; i < 24; i++) emit(F.smoke, { x: ev.x, y: ev.y, z: 0, vx: ev.vx + (Math.random() - 0.5) * 6, vy: ev.vy + (Math.random() - 0.5) * 6, vz: (Math.random() - 0.5) * 6, life: 1.5, max: 1.5, s: 1.5, r: 0.9, g: 0.9, b: 0.92, a: 0.6, drag: 1, fade: true, grow: 2 });
    }
    for (const v of loadedSet(act)) { const on = RT.engOn[v.id]; if (!on || !on.length || v.kind !== 'ship') continue; const gm = geom(v.parts), dx = Math.cos(v.a), dy = Math.sin(v.a);
      const s = stateAt(v, U().t), bx = s[0] - dx * gm.comB, by = s[1] - dy * gm.comB, n = rho > 0.02 ? Math.ceil(2 * Math.min(on.length, 3)) : 1;
      for (let i = 0; i < n; i++) { const sp = 30 + Math.random() * 30, spread = gm.wmax * 0.4;
        const lag = 2 + gm.wmax * 3 * (1 - clamp(rho, 0, 1)), sh = 0.72 + Math.random() * 0.16; if (rho > 0.02) emit(F.smoke, { x: bx - dx * lag + (Math.random() - 0.5) * spread, y: by - dy * lag + (Math.random() - 0.5) * spread, z: (Math.random() - 0.5) * spread, vx: s[2] * 0.08 - dx * sp + (Math.random() - 0.5) * 22, vy: s[3] * 0.08 - dy * sp + (Math.random() - 0.5) * 22, vz: (Math.random() - 0.5) * 22, life: 5 + Math.random() * 5, max: 10, s: gm.wmax * (1.4 + Math.random() * 1.8), r: sh * (F.smokeL || 1), g: sh * 0.99 * (F.smokeL || 1), b: sh * 0.97 * (F.smokeL || 1), a: (0.22 + 0.22 * clamp(rho, 0, 1)) * (0.7 + Math.random() * 0.3), drag: 0.8, fade: true, grow: 7 + Math.random() * 5, fi: 0.6 });
 } }
    // v43 : les particules de chaleur sont gérées par render40 (repère de la fusée, nées au point d'attaque)
  }

  /* ======================================================================
     CARTE (unités : km, centrée sur la cible de la caméra)
     ====================================================================== */
  let MP = null; const KM = 1e-3;
  function initMap() {
    const sc = new T.Scene(); sc.background = null; const bg = new T.Scene(); bg.background = new T.Color(0x02040a);
    const cam = new T.PerspectiveCamera(50, W / H, 0.01, 1e12);
    const sun = new T.PointLight(0xffffff, 1.15, 0, 0); sc.add(sun); sc.add(new T.AmbientLight(0x50586a, 0.5));
    const stars = starField(2000, 400); bg.add(stars);
    const bodies = {}, orbits = {};
    for (const id of BODY_ORDER) { const b = BODIES[id], g = makeBody(b); g.scale.setScalar(KM); sc.add(g); bodies[id] = g;
      if (b.parent) { const pts = []; for (let i = 0; i <= 256; i++) { const a = i / 256 * TAU; pts.push(new T.Vector3(Math.cos(a) * b.orbitR * KM, Math.sin(a) * b.orbitR * KM, 0)); }
        const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: new T.Color(b.col[0] / 255, b.col[1] / 255, b.col[2] / 255), transparent: true, opacity: 0.35 })); sc.add(l); orbits[id] = l; } }
    for (const id in bodies) bodies[id].userData.sphere.userData.sunG = bodies[BODIES[id].sys];
    const node = new T.Mesh(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial({ color: 0x5aa9ff })); sc.add(node); node.visible = false;
    MP = { sc, bg, cam, sun, stars, bodies, orbits, lines: [], comm: null, node, el: 1.25, az: -Math.PI / 2, dist: 0, focus: { kind: 'body', id: 'terra' } };
    GFX.MP = MP;
  }
  GFX.mapOrbit = (dx, dy) => { MP.az -= dx * 0.006; MP.el = clamp(MP.el + dy * 0.006, 0.05, 1.55); };
  GFX.mapZoom = f => { MP.dist = clamp(MP.dist / f, 0.5, 5e9); };
  GFX.mapFocusOn = function (f, dist) { MP.focus = f; MP.pan = { x: 0, y: 0 }; if (dist) MP.dist = dist; };
  GFX.mapPanBy = function (fx, fy) { const k = MP.dist / KM, rx = -Math.sin(MP.az), ry = Math.cos(MP.az), fwx = -Math.cos(MP.az), fwy = -Math.sin(MP.az); MP.pan = MP.pan || { x: 0, y: 0 }; MP.pan.x += (rx * fx + fwx * fy) * k; MP.pan.y += (ry * fx + fwy * fy) * k; };
  function focusRaw() { const t = U().t, f = MP.focus;
    if (f.kind === 'vessel') { const v = vById(f.id); if (v) { const p = vAbs(v, t); return p; } }
    const b = BODIES[f.id] || BODIES.terra; return bodyAbs(b, t); };
  GFX.mapFocusPos = function () { const p = focusRaw(), q = MP.pan || { x: 0, y: 0 }; return { x: p.x + q.x, y: p.y + q.y }; };
  GFX.mapDefaultDist = function (bId) { const b = BODIES[bId]; if (b.type === 'star') return 1.3e8; let ext = b.R * 6; for (const c of b.children) ext = Math.max(ext, c.orbitR * 1.4); return ext * KM * 1.6; };
  function lineObj(pts, color, dashed) { const g = new T.BufferGeometry().setFromPoints(pts); const m = dashed ? new T.LineDashedMaterial({ color, dashSize: 1, gapSize: 1, transparent: true, opacity: 0.9 }) : new T.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }); const l = new T.Line(g, m); if (dashed) l.computeLineDistances(); l.frustumCulled = false; return l; }
  /* Remplace les tracés de trajectoire. segs : [{pts:[[x,y]...], anchor:{body,t}, color}] */
  GFX.mapSetPaths = function (segs) { MP.pathData = segs; MP.pathR = 0; rebuildPaths(); };
  function rebuildPaths() {
    for (const l of MP.lines) { MP.sc.remove(l); l.geometry.dispose(); } MP.lines = [];
    const rad = Math.max(MP.dist * 0.0022, 1e-4); MP.pathR = rad;
    for (const s of MP.pathData || []) { if (s.pts.length < 2) continue; const pts = [];
      for (let i = 0; i < s.pts.length; i++) { const q = s.pts[i]; if (i && Math.hypot(q[0] - s.pts[i - 1][0], q[1] - s.pts[i - 1][1]) < 1) continue; pts.push(new T.Vector3(q[0] * KM, q[1] * KM, (q[2] || 0) * KM)); }
      if (pts.length < 2) continue;
      const curve = new T.CatmullRomCurve3(pts, false, 'centripetal'), geo = new T.TubeGeometry(curve, Math.min(400, pts.length * 2), rad, 5, false);
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.95 })); m.userData = { anchor: s.anchor }; m.frustumCulled = false; MP.sc.add(m); MP.lines.push(m); }
  }
  GFX.mapSetComm = function (path) { if (MP.comm) { MP.sc.remove(MP.comm); MP.comm = null; } if (!path || path.length < 2) return; MP.comm = lineObj(path.map(p => new T.Vector3(p.x * KM, p.y * KM, 0)), 0x7dff9a, false); MP.comm.material.opacity = 0.85; MP.comm.userData = { abs: true }; MP.sc.add(MP.comm); };
  GFX.mapSetNet = function (segs) { if (MP.net) { MP.sc.remove(MP.net); MP.net.geometry.dispose(); MP.net = null; } if (!segs || !segs.length) return;
    const pos = [], col = [], c = new T.Color();
    for (const g of segs) { pos.push(g.ax * KM, g.ay * KM, 0, g.bx * KM, g.by * KM, 0); c.setHSL(0.02 + 0.3 * Math.min(1, g.q), 0.9, 0.55); col.push(c.r, c.g, c.b, c.r, c.g, c.b); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    MP.net = new T.LineSegments(geo, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthTest: false })); MP.net.frustumCulled = false; MP.net.renderOrder = 5; MP.sc.add(MP.net); };
  GFX.renderMap = function (nodeAbs) {
    const t = U().t, fp = GFX.mapFocusPos();
    const MSY = activeV() ? vSys(activeV()) : 'helios';
    for (const id of BODY_ORDER) { const b = BODIES[id], g = MP.bodies[id], here = b.sys === MSY; g.visible = here; if (MP.orbits[id]) MP.orbits[id].visible = here; if (!here) continue; const p = bodyAbs(b, t); g.position.set((p.x - fp.x) * KM, (p.y - fp.y) * KM, 0);
      if (g.userData.atmo) g.userData.atmo.material.uniforms.uSun.value.set(-p.x, -p.y, 0).normalize();
      if (b.parent) { const pp = bodyAbs(BODIES[b.parent], t); MP.orbits[id].position.set((pp.x - fp.x) * KM, (pp.y - fp.y) * KM, 0); } }
    if (MP.pathData && (MP.dist * 0.0022 > MP.pathR * 1.4 || MP.dist * 0.0022 < MP.pathR / 1.4)) rebuildPaths();
    for (const l of MP.lines) { const a = l.userData.anchor, p = a.body === 'helios' ? { x: 0, y: 0 } : bodyAbs(BODIES[a.body], a.t != null ? a.t : t); l.position.set((p.x - fp.x) * KM, (p.y - fp.y) * KM, 0); }
    if (MP.comm) MP.comm.position.set(-fp.x * KM, -fp.y * KM, 0); if (MP.net) MP.net.position.set(-fp.x * KM, -fp.y * KM, 0);
    MP.sun.position.set(-fp.x * KM, -fp.y * KM, 0);
    if (nodeAbs) { MP.node.visible = true; MP.node.position.set((nodeAbs.x - fp.x) * KM, (nodeAbs.y - fp.y) * KM, (nodeAbs.z || 0) * KM); MP.node.scale.setScalar(MP.dist * 0.007); } else MP.node.visible = false;
    const d = MP.dist; MP.cam.position.set(Math.cos(MP.el) * Math.cos(MP.az) * d, Math.cos(MP.el) * Math.sin(MP.az) * d, Math.sin(MP.el) * d); MP.cam.up.set(0, 0, 1); MP.cam.lookAt(0, 0, 0);
    MP.cam.near = d * 0.001; MP.cam.far = d * 1e5 + 1e10; MP.cam.updateProjectionMatrix(); MP.stars.position.copy(MP.cam.position);
    R.autoClear = false; R.clear(); R.render(MP.bg, MP.cam); R.clearDepth(); R.render(MP.sc, MP.cam); R.autoClear = true;
  };
  GFX.mapProject = function (ax, ay, az) { const fp = GFX.mapFocusPos(); return GFX.project(MP.cam, (ax - fp.x) * KM, (ay - fp.y) * KM, (az || 0) * KM); };

  /* ======================================================================
     HANGAR
     ====================================================================== */
  let HG3 = null;
  function initHangar() {
    const sc = new T.Scene(); sc.background = new T.Color(0x0a0f1a); sc.fog = new T.Fog(0x0a0f1a, 60, 160);
    const cam = new T.PerspectiveCamera(42, W / H, 0.05, 2000);
    sc.add(new T.HemisphereLight(0xbcd4ff, 0x2a2d36, 0.5));
    const key = new T.DirectionalLight(0xfff6ea, 1.35); key.position.set(-20, 40, 30); key.castShadow = QL() > 0; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -20, right: 20, top: 40, bottom: -5, near: 1, far: 120 }); sc.add(key);
    const rim = new T.DirectionalLight(0x8fc8ff, 0.9); rim.position.set(25, 15, -30); sc.add(rim);
    const warm = new T.PointLight(0xffa860, 0.6, 60); warm.position.set(8, 3, 10); sc.add(warm);
    // sol
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#1a2130'; c.fillRect(0, 0, 512, 512); c.strokeStyle = 'rgba(120,160,230,.18)'; c.lineWidth = 2;
    for (let i = 0; i <= 512; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); }
    const ft = new T.CanvasTexture(cv); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(12, 12); ft.encoding = T.sRGBEncoding;
    const floor = new T.Mesh(new T.CircleGeometry(80, 64), new T.MeshStandardMaterial({ map: ft, roughness: 0.55, metalness: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
    const stand = new T.Mesh(new T.CylinderGeometry(5, 5.6, 0.6, 48), mat('concreteDark')); stand.position.y = 0.3; stand.receiveShadow = true; sc.add(stand);
    const ring = new T.Mesh(new T.TorusGeometry(5.3, 0.06, 8, 64), new T.MeshBasicMaterial({ color: 0xff8a3d })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.62; sc.add(ring);
    // murs avec bandeaux lumineux
    const wall = new T.Mesh(new T.CylinderGeometry(70, 70, 120, 48, 1, true), new T.MeshStandardMaterial({ color: 0x141b2a, side: T.BackSide, roughness: 0.9 })); wall.position.y = 60; sc.add(wall);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const strip = new T.Mesh(new T.BoxGeometry(1.2, 100, 0.4), new T.MeshBasicMaterial({ color: 0x2a4570 })); strip.position.set(Math.cos(a) * 69, 50, Math.sin(a) * 69); strip.lookAt(0, 50, 0); sc.add(strip); }
    for (let i = 0; i < 6; i++) { const lamp = new T.Mesh(new T.BoxGeometry(14, 0.3, 1.4), new T.MeshBasicMaterial({ color: 0xdde8ff })); lamp.position.set(-25 + i * 10, 70, 0); sc.add(lamp); }
    // échafaudages
    for (const x of [-9, 9]) { const g = new T.Group(); for (const z of [-1, 1]) g.add(box(0.25, 40, 0.25, 'steelRed', 0, 20, z * 1.2)); for (let y = 2; y < 40; y += 3) g.add(box(0.2, 0.2, 2.6, 'steelRed', 0, y, 0)); g.position.set(x, 0, -6); sc.add(g); }
    const marker = new T.Mesh(new T.TorusGeometry(1, 0.05, 8, 48), new T.MeshBasicMaterial({ color: 0x57c7ff })); marker.rotation.x = Math.PI / 2; marker.visible = false; sc.add(marker);
    const sel = new T.BoxHelper(undefined, 0x57c7ff); sel.visible = false; sc.add(sel);
    HG3 = { sc, cam, rocket: null, key, marker, sel, yaw: 0.5, pitch: 0.18, dist: 20, target: new T.Vector3(0, 5, 0), autoFit: true, ray: new T.Raycaster() };
    GFX.HG3 = HG3;
  }
  GFX.hangarSetRocket = function (parts, selIdx, selRad) {
    if (HG3.rocket) { HG3.sc.remove(HG3.rocket); freeTree(HG3.rocket); }
    if (!parts.length) { HG3.rocket = null; HG3.sel.visible = false; return; }
    const o = buildVessel(parts, { noFx: true, ghost: true }), gm = o.userData.gm; o.userData.inner.position.y = 0;
    o.position.y = 0.6 + gm.bot; HG3.sc.add(o); HG3.rocket = o; HG3.gm = gm;
    if (HG3.autoFit) { /* la fusée tient entre les chiffres du haut et la barre du bas */ const k = 2 * Math.tan(HG3.cam.fov * Math.PI / 360), q = s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.height ? r : null; }, a = q('#hStats > *'), b = q('#hBottom'), y0 = a ? a.bottom / H : 0.16, y1 = Math.max(b ? b.top / H : 0.86, y0 + 0.3), fr = (y1 - y0) * 0.9; const vh = Math.max(gm.bot / fr, gm.wmax / 0.62 * H / W); HG3.dist = Math.max(8, vh / k + gm.wmax * 0.6); HG3.target.set(0, 0.6 + gm.bot / 2 + HG3.dist * k * ((y0 + y1) / 2 - 0.5), 0); }
    HG3.key.target = o; HG3.sel.visible = false;
    if (selIdx >= 0) { for (const m of o.userData.meshes) if (m.userData.idx === selIdx && m.userData.rad === selRad) { HG3.sel.setFromObject(m); HG3.sel.visible = true; break; } }
  };
  GFX.hangarOrbit = (dx, dy) => { HG3.yaw -= dx * 0.008; HG3.pitch = clamp(HG3.pitch + dy * 0.006, -0.3, 0.9); };
  GFX.hangarZoom = f => { HG3.dist = clamp(HG3.dist / f, 3, 200); HG3.autoFit = false; };
  GFX.hangarPan = dy => { HG3.target.y = clamp(HG3.target.y + dy * HG3.dist * 0.002, 0.5, 80); HG3.autoFit = false; };
  GFX.hangarMove = function (mx, my, mz) { const k = Math.max(4, HG3.dist), ry = HG3.yaw, rx = Math.cos(ry), rz = -Math.sin(ry), fx = -Math.sin(ry), fz = -Math.cos(ry), t = HG3.target;
    t.x = clamp(t.x + (rx * mx + fx * mz) * k, -45, 45); t.z = clamp(t.z + (rz * mx + fz * mz) * k, -45, 45); t.y = clamp(t.y + my * k, 0.3, 90); HG3.autoFit = false; };
  GFX.renderHangar = function () {
    const c = HG3.cam, d = HG3.dist, tg = HG3.target; c.position.set(tg.x + Math.sin(HG3.yaw) * Math.cos(HG3.pitch) * d, tg.y + Math.sin(HG3.pitch) * d, tg.z + Math.cos(HG3.yaw) * Math.cos(HG3.pitch) * d); c.lookAt(tg);
    if (HG3.sel.visible && HG3.rocket) HG3.sel.update();
    R.render(HG3.sc, c);
  };
  /* Coordonnées écran des limites de pièces (pour le glisser-déposer). */
  GFX.hangarBounds = function () {
    if (!HG3.rocket) return null; const gm = HG3.gm, base = HG3.rocket.position.y, out = [];
    for (let i = 0; i <= gm.tops.length; i++) { const yy = base - (i < gm.tops.length ? gm.tops[i] : gm.H); const p = GFX.project(HG3.cam, 0, yy, 0); out.push(p.y); }
    const mid = GFX.project(HG3.cam, 0, base - gm.H / 2, 0); return { ys: out, cx: mid.x, wpx: Math.abs(GFX.project(HG3.cam, gm.wmax / 2, base, 0).x - GFX.project(HG3.cam, -gm.wmax / 2, base, 0).x) };
  };
  GFX.hangarMarker = function (i, show) { const m = HG3.marker; if (!show || !HG3.gm) { m.visible = false; return; } const gm = HG3.gm, yy = HG3.rocket ? HG3.rocket.position.y - (i < gm.tops.length ? gm.tops[i] : gm.H) : 0.7; m.visible = true; m.position.y = yy; m.scale.setScalar(Math.max(0.8, gm.wmax * 0.75)); };
  GFX.hangarPick = function (sx, sy) {
    if (!HG3.rocket) return null; const r = HG3.ray; r.setFromCamera(new T.Vector2(sx / W * 2 - 1, -(sy / H) * 2 + 1), HG3.cam);
    const hits = r.intersectObject(HG3.rocket, true); for (const h of hits) { let o = h.object; while (o && o.userData.idx === undefined) o = o.parent; if (o) return { idx: o.userData.idx, rad: o.userData.rad }; } return null;
  };
  /* Vignettes de pièces rendues en 3D. */
  const thumbs = {};
  GFX.thumb = function (id) {
    if (thumbs[id]) return thumbs[id]; const d = PARTS[id];
    const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xdde8ff, 0x303540, 1.1)); const l = new T.DirectionalLight(0xffffff, 1.4); l.position.set(-3, 5, 4); sc.add(l);
    const o = d.radial ? buildRadialPart(d) : buildStackPart(d); sc.add(o);
    const bb = new T.Box3().setFromObject(o), ctr = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3()), m = Math.max(sz.x, sz.y, sz.z);
    const cam = new T.PerspectiveCamera(30, 1, 0.01, 100); cam.position.set(ctr.x + m * 1.3, ctr.y + m * 0.9, ctr.z + m * 2.6); cam.lookAt(ctr);
    const rt = new T.WebGLRenderTarget(128, 128, { encoding: T.sRGBEncoding }); const prev = R.getRenderTarget(), pc = R.getClearColor(new T.Color()), pa = R.getClearAlpha();
    R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(sc, cam);
    const px = new Uint8Array(128 * 128 * 4); R.readRenderTargetPixels(rt, 0, 0, 128, 128, px); R.setRenderTarget(prev); R.setClearColor(pc, pa); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), img = c.createImageData(128, 128);
    for (let y = 0; y < 128; y++) img.data.set(px.subarray((127 - y) * 512, (128 - y) * 512), y * 512);
    c.putImageData(img, 0, 0); return thumbs[id] = cv.toDataURL();
  };

  /* ======================================================================
     MENU : Terra vue d'orbite
     ====================================================================== */
  let MN = null;
  function initMenu() {
    const sc = new T.Scene(); sc.background = new T.Color(0x000000);
    const cam = new T.PerspectiveCamera(40, W / H, 10, 1e10);
    const sun = new T.DirectionalLight(0xfff3e0, 2.4); sun.position.set(-1, 0.3, 0.6); sc.add(sun); sc.add(new T.AmbientLight(0x303848, 0.4));
    const terra = makeBody(BODIES.terra); sc.add(terra); terra.userData.atmo.material.uniforms.uSun.value.set(-1, 0.3, 0.6).normalize();
    const sel = makeBody(BODIES.selene); sel.position.set(-2.6e6, 1.9e6, -6e6); sc.add(sel);
    const stars = starField(3000, 1e9); stars.material.depthTest = true; if (stars.userData.mw) stars.userData.mw.material.depthTest = true; sc.add(stars);
    const sat = buildVessel(mkParts([{ id: 'probe2', rad: [{ id: 'solarL', n: 2 }, { id: 'antHeron', n: 1 }] }, { id: 'tankM' }, { id: 'eSpark' }]), { noFx: true }); sat.scale.setScalar(1); sc.add(sat);
    MN = { sc, cam, terra, sel, sat, t: 0 };
  }
  GFX.renderMenu = function (dt) {
    MN.t += dt; const R0 = BODIES.terra.R, a = MN.t * 0.02;
    const camD = R0 * 2.15; MN.cam.position.set(Math.cos(a) * camD * 0.6, R0 * 0.35, Math.sin(a) * camD * 0.4 + camD * 0.7); MN.cam.lookAt(R0 * 0.55, -R0 * 0.25, 0);
    MN.terra.rotation.y = MN.t * 0.01; if (MN.terra.userData.clouds) MN.terra.userData.clouds.rotation.z = MN.t * 0.004;
    const sa = MN.t * 0.05; MN.sat.position.set(Math.cos(sa) * R0 * 1.25, Math.sin(sa) * R0 * 0.2, Math.sin(sa) * R0 * 1.25); MN.sat.scale.setScalar(R0 * 0.00002 * 600); MN.sat.rotation.set(sa, sa * 0.7, 0.4);
    R.render(MN.sc, MN.cam);
  };

  /* ======================================================================
     POST-TRAITEMENT : anticrénelage (MSAA ou FXAA), halo lumineux (bloom),
     reflets d'objectif, distorsion de chaleur, étalonnage et vignettage.
     ====================================================================== */
  let PP = null;
  const PV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
  function ppInit() {
    if (!QL()) return; const gl2 = R.capabilities.isWebGL2, ms = gl2 && T.WebGLMultisampleRenderTarget;
    const opt = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, encoding: T.sRGBEncoding };
    const main = ms ? new T.WebGLMultisampleRenderTarget(4, 4, opt) : new T.WebGLRenderTarget(4, 4, opt); if (ms) main.samples = 4;
    const rt = () => new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: false, stencilBuffer: false });
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const mk = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: PV, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    const bright = mk({ tD: { value: null }, uTh: { value: 0.72 } }, 'uniform sampler2D tD; uniform float uTh; varying vec2 vUv; void main(){ vec3 c=texture2D(tD,vUv).rgb; c=vec3(c.r<1e4&&c.r>=0.0?c.r:0.0,c.g<1e4&&c.g>=0.0?c.g:0.0,c.b<1e4&&c.b>=0.0?c.b:0.0); c=min(c,vec3(24.0)); float l=dot(c,vec3(0.2126,0.7152,0.0722)); float w=smoothstep(uTh,uTh+0.08,l); gl_FragColor=vec4(c*w,1.0); }');
    const blur = mk({ tD: { value: null }, uDir: { value: new T.Vector2() } }, 'uniform sampler2D tD; uniform vec2 uDir; varying vec2 vUv; void main(){ vec3 c=texture2D(tD,vUv).rgb*0.227027; c+=texture2D(tD,vUv+uDir*1.3846).rgb*0.316216; c+=texture2D(tD,vUv-uDir*1.3846).rgb*0.316216; c+=texture2D(tD,vUv+uDir*3.2308).rgb*0.07027; c+=texture2D(tD,vUv-uDir*3.2308).rgb*0.07027; gl_FragColor=vec4(c,1.0); }');
    const fin = mk({ tS: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, uPx: { value: new T.Vector2() }, uAsp: { value: 1 }, uBloom: { value: 0.8 }, uVig: { value: 0.32 }, uT: { value: 0 },
      uAA: { value: ms ? 0 : 1 }, uCA: { value: 0 }, uSun: { value: new T.Vector3(0, 0, 0) }, uHz: { value: new T.Vector4(0, 0, 0, 0) }, uHz2: { value: new T.Vector3(0, 0, 0) }, uSat: { value: 1.06 }, uCon: { value: 1.05 }, uSharp: { value: 0 }, uExp: { value: 1 } }, `
      uniform sampler2D tS,tB1,tB2,tB3; uniform vec2 uPx; uniform float uAsp,uBloom,uVig,uT,uAA,uCA,uSat,uCon,uSharp,uExp; uniform vec3 uSun; uniform vec4 uHz; uniform vec3 uHz2; varying vec2 vUv;
      vec3 fxaa(vec2 uv){ vec3 nw=texture2D(tS,uv+vec2(-1.0,-1.0)*uPx).rgb, ne=texture2D(tS,uv+vec2(1.0,-1.0)*uPx).rgb, sw=texture2D(tS,uv+vec2(-1.0,1.0)*uPx).rgb, se=texture2D(tS,uv+vec2(1.0,1.0)*uPx).rgb, m=texture2D(tS,uv).rgb;
        vec3 L=vec3(0.299,0.587,0.114); float a=dot(nw,L),b=dot(ne,L),c=dot(sw,L),d=dot(se,L),e=dot(m,L); float mn=min(e,min(min(a,b),min(c,d))), mx=max(e,max(max(a,b),max(c,d)));
        vec2 dir=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float dr=max((a+b+c+d)*0.03125,0.0078125); float rcp=1.0/(min(abs(dir.x),abs(dir.y))+dr); dir=clamp(dir*rcp,-8.0,8.0)*uPx;
        vec3 A=0.5*(texture2D(tS,uv+dir*(-0.1667)).rgb+texture2D(tS,uv+dir*0.1667).rgb); vec3 B=A*0.5+0.25*(texture2D(tS,uv-dir*0.5).rgb+texture2D(tS,uv+dir*0.5).rgb); float lb=dot(B,L); return (lb<mn||lb>mx)?A:B; }
      float disc(vec2 p,vec2 c,float r){ vec2 d=(p-c)*vec2(uAsp,1.0); return smoothstep(r,r*0.55,length(d)); }
      void main(){ vec2 uv=vUv;
        if(uHz.w>0.0){ vec2 a=uHz.xy, ax=uHz.zw*0.0+uHz2.xy; vec2 p=(uv-a)*vec2(uAsp,1.0); vec2 dn=normalize(ax*vec2(uAsp,1.0)+1e-5); float L=length(ax*vec2(uAsp,1.0))+1e-4; float al=dot(p,dn), ac=dot(p,vec2(-dn.y,dn.x));
          float m=smoothstep(-0.02,0.12*L,al)*(1.0-smoothstep(0.5*L,1.4*L,al))*exp(-pow(ac/(0.1*L+0.25*max(al,0.0)+0.004),2.0));
          uv+=m*uHz.w*vec2(sin(al*140.0-uT*38.0)+sin(ac*170.0+uT*29.0),cos(al*120.0-uT*33.0))*0.0035; }
        vec3 c=uAA>0.5?fxaa(uv):texture2D(tS,uv).rgb; c=vec3(c.r<1e4&&c.r>=0.0?c.r:0.0,c.g<1e4&&c.g>=0.0?c.g:0.0,c.b<1e4&&c.b>=0.0?c.b:0.0);
        if(uSharp>0.0){ vec3 nb=texture2D(tS,uv+vec2(uPx.x,0.0)).rgb+texture2D(tS,uv-vec2(uPx.x,0.0)).rgb+texture2D(tS,uv+vec2(0.0,uPx.y)).rgb+texture2D(tS,uv-vec2(0.0,uPx.y)).rgb; nb=min(nb,vec3(4.0)); c=max(c+(c-nb*0.25)*uSharp,vec3(0.0)); }
        c*=uExp;
        if(uCA>0.0){ vec2 o=(uv-0.5)*uCA; c.r=mix(c.r,texture2D(tS,uv+o).r,0.85); c.b=mix(c.b,texture2D(tS,uv-o).b,0.85); }
        vec3 bl=texture2D(tB1,uv).rgb*0.6+texture2D(tB2,uv).rgb*0.5+texture2D(tB3,uv).rgb*0.32; c+=bl*uBloom;
        if(uSun.z>0.0){ vec2 s=uSun.xy; float v=0.0; for(int i=0;i<5;i++){ vec2 o=vec2(float(i-2)*0.004,float(i-2)*0.004*uAsp*(i==2?0.0:1.0)); vec3 q=texture2D(tS,s+o).rgb; v+=step(0.8,max(q.r,max(q.g,q.b))); } v=v/5.0*uSun.z;
          if(v>0.0){ vec2 dv=vec2(0.5)-s; vec3 f=vec3(0.0);
            f+=vec3(0.5,0.7,1.0)*disc(uv,s+dv*0.55,0.035)*0.28; f+=vec3(1.0,0.6,0.3)*disc(uv,s+dv*0.85,0.07)*0.16; f+=vec3(0.4,1.0,0.6)*disc(uv,s+dv*1.25,0.025)*0.3;
            f+=vec3(0.7,0.5,1.0)*disc(uv,s+dv*1.6,0.11)*0.12; f+=vec3(1.0,0.85,0.5)*disc(uv,s+dv*2.1,0.05)*0.18;
            vec2 ps=(uv-s)*vec2(uAsp,1.0); float rr=length(ps); f+=vec3(0.85,0.92,1.0)*exp(-abs(ps.y)*260.0)*exp(-abs(ps.x)*3.5)*0.45; f+=vec3(1.0,0.9,0.75)*exp(-rr*18.0)*0.16;
            f+=vec3(0.6,0.8,1.0)*smoothstep(0.012,0.0,abs(rr-0.32))*0.06; c+=f*v; } }
        float lum=dot(c,vec3(0.299,0.587,0.114)); c=mix(vec3(lum),c,uSat); c=(c-0.5)*uCon+0.5;
        vec2 vq=(vUv-0.5)*vec2(uAsp*0.8,1.0); c*=mix(1.0,smoothstep(1.05,0.3,length(vq)),uVig);
        c+=(fract(sin(dot(vUv*1000.0+uT,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
        gl_FragColor=vec4(clamp(c,0.0,1.0),1.0); }`);
    PP = { main, b0: rt(), b1: rt(), b1b: rt(), b2: rt(), b2b: rt(), b3: rt(), b3b: rt(), cam, sc, quad, bright, blur, fin, w: 4, h: 4, sun: null, hz: null };
  }
  function ppResize() { const pr = R.getPixelRatio(), w = Math.max(4, Math.round(W * pr)), h = Math.max(4, Math.round(H * pr)); if (w === PP.w && h === PP.h) return; PP.w = w; PP.h = h;
    PP.main.setSize(w, h); PP.b0.setSize(w >> 1, h >> 1); PP.b1.setSize(w >> 2, h >> 2); PP.b1b.setSize(w >> 2, h >> 2); PP.b2.setSize(w >> 3, h >> 3); PP.b2b.setSize(w >> 3, h >> 3); PP.b3.setSize(w >> 4, h >> 4); PP.b3b.setSize(w >> 4, h >> 4);
    PP.fin.uniforms.uPx.value.set(1 / w, 1 / h); PP.fin.uniforms.uAsp.value = w / h; }
  function ppPass(m, target) { PP.quad.material = m; R.setRenderTarget(target); R.render(PP.sc, PP.cam); }
  function ppBlur(src, tmp, dst) { const u = PP.blur.uniforms; u.tD.value = src.texture; u.uDir.value.set(1 / src.width, 0); ppPass(PP.blur, tmp); u.tD.value = tmp.texture; u.uDir.value.set(0, 1 / tmp.height); ppPass(PP.blur, dst); }
  function ppEnd(kind) {
    const ac = R.autoClear; R.autoClear = true; const f = PP.fin.uniforms;
    PP.bright.uniforms.tD.value = PP.main.texture; PP.bright.uniforms.uTh.value = kind === 'flight' ? 0.93 : kind === 'map' ? 0.55 : 0.88; ppPass(PP.bright, PP.b0);
    ppBlur(PP.b0, PP.b1b, PP.b1); ppBlur(PP.b1, PP.b2b, PP.b2); ppBlur(PP.b2, PP.b3b, PP.b3);
    f.tS.value = PP.main.texture; f.tB1.value = PP.b1.texture; f.tB2.value = PP.b2.texture; f.tB3.value = PP.b3.texture; f.uT.value = (f.uT.value + 0.37) % 1000;
    f.uBloom.value = kind === 'hangar' ? 0.35 : kind === 'map' ? 0.7 : 0.75; f.uVig.value = kind === 'map' ? 0.18 : 0.32; f.uCA.value = QL() > 1 && kind !== 'map' ? 0.004 : 0;
    f.uSharp.value = GFX.sharp != null ? GFX.sharp : (QL() > 0 && kind !== 'map' ? 0.32 : 0);
    // v38 : adaptation de l'œil — on mesure la luminosité moyenne de l'image et on corrige doucement l'exposition
    if (kind === 'flight' && GFX.autoExp !== false) { PP.fc = (PP.fc || 0) + 1;
      if (PP.fc % 24 === 1 && !R.getContext().isContextLost()) { try { if (!PP.lum) { PP.lum = new T.WebGLRenderTarget(16, 16, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); PP.lumPx = new Uint8Array(16 * 16 * 4); }
        const bu = PP.bright.uniforms; bu.tD.value = PP.main.texture; const th = bu.uTh.value; bu.uTh.value = -1; ppPass(PP.bright, PP.lum); bu.uTh.value = th;
        R.readRenderTargetPixels(PP.lum, 0, 0, 16, 16, PP.lumPx); let L = 0; for (let i = 0; i < 256; i++) L += (PP.lumPx[i * 4] * 0.2126 + PP.lumPx[i * 4 + 1] * 0.7152 + PP.lumPx[i * 4 + 2] * 0.0722) / 255; L /= 256;
        PP.lumL = L; PP.expT = Math.min(1.22, Math.max(0.86, Math.pow(0.3 / Math.max(L, 0.03), 0.22))); } catch (e) { PP.expT = 1; } }
      PP.exp = (PP.exp || 1) + ((PP.expT || 1) - (PP.exp || 1)) * 0.04; f.uExp.value = PP.exp; } else f.uExp.value = 1;
    if (kind === 'flight' && PP.sun) f.uSun.value.copy(PP.sun); else f.uSun.value.z = 0;
    if (kind === 'flight' && PP.hz) { f.uHz.value.set(PP.hz[0], PP.hz[1], 0, PP.hz[4]); f.uHz2.value.set(PP.hz[2], PP.hz[3], 0); } else f.uHz.value.w = 0;
    ppPass(PP.fin, null); R.autoClear = ac;
  }
  /* Soleil à l'écran (reflets d'objectif) et zone de chaleur derrière les tuyères (distorsion). */
  const _pp = new T.Vector3(), _pq = new T.Vector3();
  function ppFlightInfo() {
    PP.sun = null; PP.hz = null; if (!F) return; const av = activeV(), hs = F.bodies[av ? vSys(av) : 'helios']; if (hs && hs.visible) { _pp.copy(hs.position).project(F.cam); if (_pp.z < 1 && Math.abs(_pp.x) < 1.15 && Math.abs(_pp.y) < 1.15) PP.sun = new T.Vector3((_pp.x + 1) / 2, (_pp.y + 1) / 2, 1); }
    const act = activeV(); if (act && act.kind === 'ship' && F.plume.intensity > 0 && F.sc.fog && F.sc.fog.density > 0) { const gm = geom(act.parts), dx = -Math.cos(act.a), dy = -Math.sin(act.a);
      _pp.copy(F.plume.position).project(F.cam); _pq.set(F.plume.position.x + dx * gm.wmax * 7, F.plume.position.y + dy * gm.wmax * 7, 0).project(F.cam);
      if (_pp.z < 1 && _pq.z < 1) PP.hz = [(_pp.x + 1) / 2, (_pp.y + 1) / 2, (_pq.x - _pp.x) / 2, (_pq.y - _pp.y) / 2, 1]; }
  }
  for (const [name, kind] of [['renderFlight', 'flight'], ['renderMap', 'map'], ['renderHangar', 'hangar'], ['renderMenu', 'menu']]) {
    const orig = GFX[name]; GFX[name] = function () { if (!PP) return orig.apply(this, arguments); R.setRenderTarget(PP.main); let r; try { r = orig.apply(this, arguments); } finally { R.setRenderTarget(null); }
      if (kind === 'flight') ppFlightInfo(); ppEnd(kind); return r; }; }
  GFX.pp = () => PP;
  /* v47 : n'importe quelle scène peut profiter du post-traitement (halos, netteté, étalonnage) */
  GFX.ppWrap = function (kind, draw) { if (!PP) { draw(null); return; } R.setRenderTarget(PP.main); try { draw(PP.main); } finally { R.setRenderTarget(null); } ppEnd(kind); };
})();
