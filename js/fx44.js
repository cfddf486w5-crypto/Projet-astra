/* ==========================================================================
   v44 — EFFETS DE VOL RÉALISTES
   A. Sillage de plasma de rentrée : volume doux sans bords (plus de cône
      géométrique), seulement aux vitesses de rentrée (> ~2,5 km/s).
   B. Cône de vapeur : collerette de condensation autour de la fusée en
      régime transsonique, dans l'air humide des mondes à eau (< 12 km).
   C. Max Q : tremblement de caméra proportionnel à la pression dynamique,
      annonces « Mach 1 » et « Max Q » comme en salle de contrôle.
   D. Déluge d'eau du pas de tir : nuages de vapeur au décollage.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined') return;
  const T = THREE, cl01 = x => Math.max(0, Math.min(1, x)), LV = typeof LOG_V !== 'undefined' ? LOG_V : '', LF = typeof LOG_F !== 'undefined' ? LOG_F : '';
  const logV = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', logF = '#include <common>\n#include <logdepthbuf_pars_fragment>\n';
  const vHead = logV, fHead = logF;

  /* ---------- A. sillage de plasma ---------- */
  let WAKE = null;
  function wakeMesh(F) { const geo = new T.CylinderGeometry(1, 1, 1, 28, 40, true); geo.translate(0, -0.5, 0);
    const m = new T.ShaderMaterial({ uniforms: { uA: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: vHead + 'varying float vS; varying vec3 vN; varying vec3 vP; void main(){ float s=clamp(-position.y,0.0,1.0); vS=s; float r=mix(0.45,1.7,sqrt(s)); vec3 p=vec3(position.x*r,position.y,position.z*r); vN=normalize(normalMatrix*vec3(normal.x,0.35,normal.z)); vec4 mv=modelViewMatrix*vec4(p,1.0); vP=mv.xyz; gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: fHead + 'uniform float uA,uT; varying float vS; varying vec3 vN; varying vec3 vP; void main(){ float f=abs(dot(normalize(vN),normalize(-vP))); float s=vS; float tu=0.8+0.12*sin(s*40.0-uT*48.0)+0.08*sin(s*93.0-uT*77.0);' +
        'float I=pow(f,2.2)*exp(-s*2.4)*tu*smoothstep(0.0,0.05,s)*(1.0-smoothstep(0.6,1.0,s)); vec3 c=mix(vec3(1.0,0.88,0.62),vec3(1.0,0.5,0.2),smoothstep(0.0,0.3,s)); c=mix(c,vec3(0.62,0.32,0.62),smoothstep(0.35,0.9,s)); gl_FragColor=vec4(c*I*uA,1.0);\n#include <logdepthbuf_fragment>\n}' });
    const o = new T.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 5; F.sc.add(o); return o; }
  GFX.plasmaTrail = function (F, act, gm, k) {
    if (!act) { if (WAKE) WAKE.visible = false; return; }
    if (!WAKE || WAKE.parent !== F.sc) WAKE = wakeMesh(F);
    const sp = Math.hypot(act.vx, act.vy) || 1, ux = act.vx / sp, uy = act.vy / sp, kk = k * cl01((sp - 2300) / 2500);
    WAKE.visible = kk > 0.02; if (!WAKE.visible) return;
    const L0 = window.leadPt ? leadPt(act) : { nose: true }, tail = (L0.nose ? gm.comB : gm.comT) * 0.9, L = gm.H * (1.5 + kk * 6), w = gm.wmax * (0.55 + kk * 0.35);
    WAKE.material.uniforms.uA.value = 0.9 * kk; WAKE.material.uniforms.uT.value = F.t;
    WAKE.scale.set(w, L, w); WAKE.position.set(-ux * tail, -uy * tail, 0); WAKE.rotation.set(0, 0, Math.atan2(uy, ux) - Math.PI / 2); };

  /* ---------- B. cône de vapeur ---------- */
  const WET = { terra: 1, thalassa: 1, eden: 1 };
  let VAP = null;
  function vapMesh(F) { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new T.Vector2(0.55 + 1.05 * Math.pow(t, 0.7), -t)); }
    const m = new T.ShaderMaterial({ uniforms: { uA: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: vHead + 'varying float vS; varying float vAn; varying vec3 vN; varying vec3 vP; void main(){ vS=-position.y; vAn=atan(position.z,position.x); vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vP=mv.xyz; gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: fHead + 'uniform float uA,uT; varying float vS; varying float vAn; varying vec3 vN; varying vec3 vP; void main(){ float rim=1.0-abs(dot(normalize(vN),normalize(-vP))); float s=vS;' +
        'float wisp=0.6+0.4*sin(vAn*7.0+uT*9.0+s*6.0)*sin(vAn*3.0-uT*5.0); float a=uA*(0.25+0.75*pow(rim,1.3))*smoothstep(0.0,0.12,s)*(1.0-smoothstep(0.45,1.0,s))*wisp; gl_FragColor=vec4(vec3(0.97,0.98,1.0),min(1.0,a*0.95));\n#include <logdepthbuf_fragment>\n}' });
    const o = new T.Mesh(new T.LatheGeometry(pts, 36), m); o.frustumCulled = false; o.renderOrder = 6; F.sc.add(o); return o; }
  const sound = alt => alt < 11000 ? 340.3 - 0.00405 * alt : 295;

  /* ---------- C. Max Q, Mach 1, tremblement ---------- */
  const FL = { id: null, qmax: 0, mq: false, m1: false };
  const prevX = GFX.extra; GFX.extra = function (F, act, b, t, dt) { if (prevX) prevX.apply(this, arguments);
    try { if (!F.shake44) F.shake44 = new T.Vector3(); F.shake44.set(0, 0, 0);
      if (!act || act.kind !== 'ship' || act.dead || !b.atmo) { if (VAP) VAP.visible = false; return; }
      // D. déluge d'eau du pas de tir : nuages de vapeur qui roulent au sol au décollage (Terra)
      const on = RT.engOn && RT.engOn[act.id], PH = typeof PAD_H !== 'undefined' ? PAD_H : 0;
      if (b.id === 'terra' && on && on.length && F.smoke && Math.hypot(act.x, act.y - b.R - PH) < 450 && (RT.warp || 1) <= 1) { const L = F.smoke.userData.list, mx = F.smoke.userData.max, g2 = geom(act.parts), d = Math.hypot(act.x, act.y - b.R - PH), kk = 1 - d / 450;
        for (let i = 0; i < 3; i++) { if (L.length >= mx) L.shift(); const side = Math.random() < 0.5 ? -1 : 1, sp = (18 + Math.random() * 45) * (0.5 + 0.5 * kk), sh = 0.9 + Math.random() * 0.08;
          L.push({ x: side * (g2.wmax * 1.5 + Math.random() * 6), y: b.R + PH + 1 + Math.random() * 4, z: (Math.random() - 0.5) * 20, vx: side * sp, vy: 2 + Math.random() * 8, vz: (Math.random() - 0.5) * sp, life: 6 + Math.random() * 6, max: 12, s: g2.wmax * (2 + Math.random() * 2), r: sh, g: sh, b: sh * 1.01, a: 0.45 * kk + 0.1, drag: 0.55, fade: true, grow: 6 + Math.random() * 4, fi: 0.4 }); } }
      const alt = Math.hypot(act.x, act.y) - b.R, sp = Math.hypot(act.vx, act.vy), rho = alt < b.atmo ? b.rho0 * Math.exp(-Math.max(0, alt) / b.H) : 0, q = 0.5 * rho * sp * sp / 1000, gm = geom(act.parts);
      const M = sp / (WET[b.id] ? sound(alt) : 300), warp = typeof RT !== 'undefined' ? RT.warp : 0;
      // annonces (une fois par vol, pendant la montée)
      if (FL.id !== act.id) { FL.id = act.id; FL.qmax = 0; FL.mq = false; FL.m1 = false; }
      const vr = (act.vx * act.x + act.vy * act.y) / Math.max(1, Math.hypot(act.x, act.y));
      if (vr > 0 && warp <= 1) { if (!FL.m1 && M >= 1 && rho > 0.05 && WET[b.id]) { FL.m1 = true; toast('🔊 Mach 1 : passage du mur du son'); }
        if (q > FL.qmax) FL.qmax = q; else if (!FL.mq && FL.qmax > 12 && q < FL.qmax * 0.97) { FL.mq = true; note('📈 <b>Max Q</b> : contrainte aérodynamique maximale franchie (' + FL.qmax.toFixed(1) + ' kPa). La fusée souffre moins à partir d\'ici.'); try { Hap.tick(25); } catch (e) { } } }
      // tremblement : pression dynamique + tremblement transsonique (buffeting)
      if (warp <= 1 && !RT.map) { const buf = Math.exp(-Math.pow((M - 1) / 0.12, 2)) * cl01(rho * 3), amp = (cl01((q - 8) / 45) * 0.6 + buf * 0.5) * gm.wmax * 0.05 * ((typeof UIP !== 'undefined' && UIP.shake44 === false) ? 0 : 1);
        if (amp > 0.0005) { const tt = F.t; F.shake44.set((Math.sin(tt * 61) + Math.sin(tt * 97 + 1.3) * 0.6) * amp, (Math.sin(tt * 73 + 2.1) + Math.sin(tt * 131) * 0.5) * amp, Math.sin(tt * 89 + 0.7) * amp * 0.6); } }
      // cône de vapeur
      const vs = WET[b.id] ? Math.exp(-Math.pow((M - 0.99) / 0.14, 2)) * cl01((12000 - alt) / 4000) * cl01(rho * 4) : 0;
      if (vs > 0.02 && warp <= 2) { if (!VAP || VAP.parent !== F.sc) VAP = vapMesh(F); VAP.visible = true; const L0 = window.leadPt ? leadPt(act) : { x: 0, y: 0, nose: true }, ax = Math.cos(act.a), ay = Math.sin(act.a), sgn = L0.nose ? 1 : -1, back = gm.H * 0.22;
        VAP.position.set(L0.x - ax * back * sgn, L0.y - ay * back * sgn, 0); const w = gm.wmax * (1.15 + 0.2 * Math.sin(F.t * 13)), L = gm.H * 0.38; VAP.scale.set(w, L, w); VAP.rotation.set(0, 0, Math.atan2(act.vy, act.vx) - Math.PI / 2);
        VAP.material.uniforms.uA.value = vs * (0.85 + 0.15 * Math.sin(F.t * 23)); VAP.material.uniforms.uT.value = F.t; } else if (VAP) VAP.visible = false;
    } catch (e) { console.error(e); } };
  window.FX44 = { FL, sound, get vap() { return VAP; }, get wake() { return WAKE; } };
})();
