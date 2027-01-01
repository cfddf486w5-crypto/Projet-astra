/* ==========================================================================
   v38 — RENDU : tuyères qui rougeoient après la poussée, lumière renvoyée par
   l'astre (« clair de planète »), ombre de contact douce au sol, éclairage de
   studio du hangar. (L'adaptation de l'œil et la netteté sont dans gfx.js.)
   ========================================================================== */
(function () {
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined') return;
  const T = THREE, _c = new T.Color(), _u = new T.Vector3(), _s = new T.Vector3();

  /* ---------- 1. tuyères chaudes ---------- */
  function heatTick(F, dt) {
    const step = Math.min(0.25, dt || 0.016) * Math.min(typeof WARPS !== 'undefined' ? WARPS[RT.warp] || 1 : 1, 60);
    for (const [id, e] of F.vmeshes) {
      const o = e.obj; if (!o.visible || !o.userData.engines) continue; const v = vById(id); if (!v || v.kind !== 'ship') continue;
      const on = (RT.engOn && RT.engOn[v.id]) || [], thr = v.throttle || 0;
      for (const en of o.userData.engines) {
        if (!en.heatL) { en.heatL = []; en.obj.traverse(m => { if (m.userData && m.userData.heat) en.heatL.push(m); }); en.h = 0; }
        if (!en.heatL.length) continue;
        const burning = on.includes(en.inst) && thr > 0 && !v.dead, tgt = burning ? 0.45 + 0.55 * thr : 0;
        en.h += (tgt - en.h) * (1 - Math.exp(-step * (burning ? 0.55 : 0.06)));
        const k = en.h, vis = k > 0.015;
        for (const m of en.heatL) { m.visible = vis; if (vis) { m.material.opacity = Math.min(1, k * 0.95); _c.setHSL(0.015 + 0.075 * k, 1, 0.42 + 0.22 * k); m.material.color.copy(_c); } }
      }
    }
  }

  /* ---------- 2. clair de planète ---------- */
  const bodyCol = {};
  function shineTick(F, act, b, rho) {
    if (!F.hemi || !act || !b || b.type === 'star') return;
    const r = Math.hypot(act.x, act.y) || 1; _u.set(act.x / r, act.y / r, 0);
    const cov = Math.min(1, (b.R / r) * (b.R / r)); _s.copy(F.sun.position).normalize();
    const day = Math.max(0, Math.min(1, 0.25 + _s.dot(_u) * 1.1));
    const bk = b.id + (b.col || []).join(','); let bc = bodyCol[bk]; if (!bc) { const c = b.col || [128, 128, 128]; bc = bodyCol[bk] = new T.Color(c[0] / 255, c[1] / 255, c[2] / 255); if (b.sea) bc.lerp(new T.Color(0.25, 0.45, 0.8), 0.45); }
    F.hemi.position.copy(_u);
    F.hemi.groundColor.copy(bc).multiplyScalar(0.55 + 0.45 * day);
    if (rho < 0.05) F.hemi.color.setRGB(0.06, 0.07, 0.1);
    F.hemi.intensity += (act.landed ? 0.35 : 0.65) * cov * day;
  }

  /* ---------- 3. ombre de contact au sol ---------- */
  let blobTex = null;
  function blobMesh() {
    if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.5, 'rgba(0,0,0,0.32)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); blobTex = new T.CanvasTexture(c); }
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 2; return m;
  }
  function blobTick(F, act, b) {
    if (!F.blob) { F.blob = blobMesh(); F.sc.add(F.blob); }
    const B = F.blob; B.visible = false; if (!act || act.kind !== 'ship' || act.dead || typeof aglOf !== 'function') return;
    const agl = aglOf(act); if (!(agl < 60)) return; const gm = geom(act.parts), r = Math.hypot(act.x, act.y) || 1, ux = act.x / r, uy = act.y / r;
    const h0 = agl - gm.comB; const k = Math.max(0, 1 - Math.max(0, h0) / 40); if (k <= 0) return;
    B.visible = true; B.position.set(-ux * (agl - 0.08), -uy * (agl - 0.08), 0); B.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(ux, uy, 0));
    const s = (gm.wmax * 1.6 + 2) * (1 + Math.max(0, h0) * 0.03); B.scale.set(s, s, 1); B.material.opacity = k * (QLv() > 0 ? 0.75 : 1);
  }
  const QLv = () => (G && G.quality === 'low' ? 0 : 1);

  const prev = GFX.extra;
  GFX.extra = function (F, act, b, t, dt) {
    if (prev) prev.apply(this, arguments);
    if (GFX.r38off) { if (F.blob) F.blob.visible = false; return; }
    try { heatTick(F, dt); } catch (e) { console.error(e); }
    try { const alt = Math.hypot(act.x, act.y) - b.R, rho = b.atmo && alt < b.atmo ? Math.exp(-Math.max(0, alt) / (b.H * 1.5)) : 0; shineTick(F, act, b, rho || 0); } catch (e) { }
    try { blobTick(F, act, b); } catch (e) { console.error(e); }
  };
})();
