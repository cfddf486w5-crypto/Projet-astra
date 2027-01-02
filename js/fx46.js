/* ==========================================================================
   v46 — MÉTÉO, GIVRE, RETOUR DES BOOSTERS
   E. Météo choisie avant le lancement (déterministe) : clair, voilé, nuageux,
      pluie, vent fort, orage, brume. Couche de nuages traversée (éclairée par
      le panache), pluie, éclairs et tonnerre, brouillard, vent qui pousse la
      fumée et agit sur la traînée (sim.js → WIND46). Sondage Go/No-Go inspiré
      des critères météo de lancement (vents au sol, foudre, cumulus, enclume).
   B. Givre sur les réservoirs cryogéniques : la ligne de givre suit le niveau
      d'ergol, dégazage d'oxygène liquide sur la rampe, brume froide qui coule
      le long de la coque, plaques de glace qui tombent au décollage.
   A. Retour du premier étage : bascule aux gaz froids, allumage de retour,
      ailerons en grille, allumage de rentrée, allumage d'atterrissage, jambes,
      posé sur la zone d'atterrissage ou sur la barge — visible dans la scène
      et dans une fenêtre incrustée (touchable pour l'agrandir), triple bang.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined') return;
  const T = THREE, cl = (x, a, b) => Math.max(a, Math.min(b, x)), cl01 = x => cl(x, 0, 1), rnd = (a, b) => a + Math.random() * (b - a), TAU2 = Math.PI * 2;
  const now = () => performance.now();
  const UI = typeof UIP !== 'undefined' ? UIP : {}, uiSave = () => { try { uipSave(); } catch (e) { } };
  const inFlight = () => { try { return screen === 'flight'; } catch (e) { return false; } };
  const LOGD = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LOGF = '#include <common>\n#include <logdepthbuf_pars_fragment>\n';
  const NOISE = 'float h46(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }\n' +
    'float n46(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(h46(i),h46(i+vec2(1.0,0.0)),u.x), mix(h46(i+vec2(0.0,1.0)),h46(i+vec2(1.0,1.0)),u.x), u.y); }\n' +
    'float fbm46(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*n46(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }\n' +
    'float fbm46b(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<3;i++){ s+=a*n46(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s+0.06; }\n';

  /* ---------------- bus d'événements (voix, replay) ---------------- */
  const EV = window.EV46 = window.EV46 || { fns: [], on(f) { this.fns.push(f); }, emit(k, d) { for (const f of this.fns) { try { f(k, d || {}); } catch (e) { console.error(e); } } } };

  /* ---------------- particules (systèmes de gfx.js, repère absolu) ---------------- */
  const EM = { dt: 0, pf: 0 };
  function push(ps, p) { if (!ps) return; const d = EM.dt; p.x -= p.vx * d; p.y -= p.vy * d; p.z -= p.vz * d; if (p.drag != null && p.vac !== false) p.drag *= 0.08 + 0.92 * Math.sqrt(EM.pf); const L = ps.userData.list; if (L.length >= ps.userData.max) L.shift(); L.push(p); }
  function radial(nx, ny, ang) { const c = Math.cos(ang), s = Math.sin(ang); return [-ny * c, nx * c, s]; }
  function burst(dur, vol, freq, delay, type) { try { if (!Snd.ctx || !G.sound || !Snd.buf) return; const c = Snd.ctx, s = c.createBufferSource(); s.buffer = Snd.buf; const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq; const g = c.createGain(), t = c.currentTime + (delay || 0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(f); f.connect(g); g.connect(c.destination); s.start(t, Math.random()); s.stop(t + dur + 0.05); } catch (e) { } }

  /* ======================================================================
     E. MÉTÉO
     ====================================================================== */
  const WXK = {
    clair: { n: 'Clair', ic: '☀️', w: 3, gust: 0.1, cov: 0, dark: 0, p: 10, d: 'Ciel dégagé, vent faible.' },
    voile: { n: 'Voilé', ic: '🌤', w: 5, gust: 0.15, cir: 1, base: 8500, top: 8900, cov: 0.66, dark: 0.08, p: 10, d: 'Cirrus en altitude, lumière douce.' },
    nuages: { n: 'Nuageux', ic: '⛅', w: 7, gust: 0.2, base: 1600, top: 2700, cov: 0.58, dark: 0.2, p: 20, d: 'Cumulus à 1 600 m : la fusée les traverse.' },
    pluie: { n: 'Pluie', ic: '🌧', w: 9, gust: 0.25, base: 850, top: 3600, cov: 0.93, rain: 1, dark: 0.5, fog: 1.6, p: 40, d: 'Plafond bas, pluie continue.' },
    vent: { n: 'Vent fort', ic: '💨', w: 16, gust: 0.35, shear: 44, base: 1900, top: 2500, cov: 0.5, dark: 0.08, p: 70, d: 'Rafales au sol et fort cisaillement vers 11 km.' },
    orage: { n: 'Orage', ic: '⛈', w: 12, gust: 0.4, base: 700, top: 9500, cov: 1, rain: 1.5, dark: 0.66, fog: 1.4, bolt: 1, p: 90, d: 'Cumulonimbus, éclairs, averses.' },
    brume: { n: 'Brume', ic: '🌫', w: 2, gust: 0.05, cov: 0, dark: 0.15, mist: 1, p: 10, d: 'Brouillard au sol, visibilité ~800 m.' }
  };
  const C46 = { grey: new T.Color(0x8a9098), greyH: new T.Color(0xa8adb3), cl: new T.Color(0xd8dce2), mist: new T.Color(0xd3d8dc), mistZ: new T.Color(0x9fb4c8), fog: new T.Color(0.62, 0.65, 0.69), fogM: new T.Color(0.84, 0.86, 0.88) };
  const WX = { deck: [], rain: null, drops: null, bolt: null, boltT: 0, next: 0, flash: 0, chip: null, rainG: null };
  const wxKey = () => (typeof G !== 'undefined' && G && G.wx46 && WXK[G.wx46]) ? G.wx46 : null;
  function wxLocal(v) { if (!v || v.body !== 'terra') return 0; const d = Math.abs(angDiff(Math.atan2(v.y, v.x), PAD_TH)) * BODIES.terra.R; return cl01(1 - (d - 500000) / 400000); }
  function windAt(k, v, alt) { const W = WXK[k], h = Math.max(0, alt), near = cl(Math.log(h / 0.3 + 1) / Math.log(201), 0.35, 1.25);
    let w = W.w * near + (W.shear || W.w * 1.3) * Math.exp(-Math.pow((h - 11000) / 3800, 2)); if (h > 15000) w *= cl01(1 - (h - 15000) / 5000);
    if (W.gust) { const t = U().t; w *= 1 + W.gust * Math.sin(t * 0.71) * Math.sin(t * 0.23 + 1.3); } return w * wxLocal(v); }
  // vent horizontal (souffle vers l'est) utilisé par sim.js pour la traînée : rien si aucune météo n'a été choisie
  window.WIND46 = function (v, alt) { const k = wxKey(); if (!k || v.body !== 'terra' || alt > 20000 || alt < -50) return null; let w = windAt(k, v, alt); if (alt < 2500) { const agl = aglOf(v); w *= cl01((agl - 25) / 120); } if (Math.abs(w) < 0.01) return null; const r = Math.hypot(v.x, v.y); return [-v.y / r * w, v.x / r * w]; };
  function wxPoll(k) { const W = WXK[k] || WXK.clair, R = [];
    R.push(['Vents au sol', W.w * (1 + (W.gust || 0)) <= 13 ? 'go' : 'nogo', Math.round(W.w) + ' m/s, rafales ' + Math.round(W.w * (1 + (W.gust || 0))) + ' (limite 13 m/s)']);
    R.push(['Règle de la foudre', W.bolt ? 'nogo' : 'go', W.bolt ? 'éclairs à moins de 19 km' : 'aucun éclair dans 19 km']);
    R.push(['Règle des cumulus', k === 'orage' ? 'nogo' : 'go', k === 'orage' ? 'sommets au-dessus du gel sur la trajectoire' : (W.base ? 'nuages sans glace dangereuse' : 'aucun cumulus')]);
    R.push(['Nuage en enclume', k === 'orage' ? 'nogo' : 'go', k === 'orage' ? 'enclume à moins de 10 km' : 'aucune enclume']);
    R.push(['Cisaillement en altitude', W.shear ? 'warn' : 'go', W.shear ? 'jusqu\'à ' + W.shear + ' m/s vers 11 km' : 'faible']);
    return R; }
  const wxGo = k => !wxPoll(k).some(r => r[1] === 'nogo');
  window.WX46 = { WXK, key: wxKey, poll: wxPoll, go: wxGo, local: wxLocal };

  function deckMat(cir) {
    return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
      uniforms: { uCov: { value: 0.5 }, uH: { value: 0 }, uDark: { value: 0 }, uLit: { value: 1 }, uGlowP: { value: new T.Vector3() }, uGlow: { value: 0 }, uFlash: { value: 0 }, uRot: { value: 0 }, uRh: { value: 1 }, uDrift: { value: new T.Vector2() }, uA: { value: 1 }, uCir: { value: cir ? 1 : 0 }, uSunQ: { value: new T.Vector2(0.3, 0.2) }, uWarm: { value: new T.Color(1, 1, 1) }, uHaze: { value: new T.Color(0.7, 0.8, 0.9) }, uOver: { value: 0 } },
      vertexShader: LOGD + 'uniform float uRot,uRh; attribute float edge; varying vec2 vQ; varying vec3 vW; varying float vE; void main(){ float ang=atan(position.y,position.x)+uRot-1.5707963; vQ=vec2(ang*uRh, position.z); vE=edge; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + NOISE + 'uniform float uCov,uH,uDark,uLit,uGlow,uFlash,uA,uCir,uOver; uniform vec3 uGlowP,uWarm,uHaze; uniform vec2 uDrift,uSunQ; varying vec2 vQ; varying vec3 vW; varying float vE;\n' +
        'void main(){ vec2 q; float c; if(uCir>0.5){ q=vec2(vQ.x/7000.0, vQ.y/2600.0)+uDrift*0.3; c=fbm46(q)*0.75+fbm46b(q*vec2(4.0,1.3)+3.1)*0.3-(1.0-uCov); }\n' +
        ' else { q=vQ/2600.0+uDrift; c=fbm46(q)+0.35*fbm46b(q*3.1)-0.2-(1.0-uCov); }\n' +
        ' float dist=length(vW), far=smoothstep(7000.0,42000.0,dist); float need=uCir>0.5?0.02:(0.02+uH*uH*0.34); float d=smoothstep(need,need+(uCir>0.5?0.34:mix(0.16,0.34,far)),c); d=mix(d,clamp(uCov*1.15-0.12,0.0,1.0)*0.8,far*0.6); if(d<0.01) discard;\n' +
        ' float thick=clamp((c-need)*1.9,0.0,1.0), c2=uCir>0.5?c:(fbm46(q+uSunQ*0.22)+0.17-0.2-(1.0-uCov)), toSun=clamp((c-c2)*2.4+0.35,0.0,1.0)*(1.0-uOver);\n' +
        ' float base=mix(0.50,0.80,uH), rim=(1.0-thick)*(1.0-uOver*0.75); float shade=uCir>0.5?1.0:clamp(base-thick*(1.0-uH)*0.16+rim*0.34+toSun*0.20,0.0,1.06); shade*=1.0-uDark*0.55;\n' +
        ' vec3 col=mix(vec3(0.80,0.86,0.96),vec3(1.0,0.985,0.96),clamp(shade*1.25-0.25,0.0,1.0))*uWarm*shade*uLit; col=mix(col,uHaze,uCir>0.5?0.0:far*0.55);\n' +
        ' vec3 dg=vW-uGlowP; col+=vec3(1.0,0.55,0.22)*uGlow*(1.0-uH*0.6)/(1.0+dot(dg,dg)/3.0e5); col+=vec3(0.75,0.78,1.0)*uFlash*(0.6+0.4*d);\n' +
        ' float fade=1.0-smoothstep(0.5,0.98,vE); float a=d*uA*fade*(uCir>0.5?0.46:0.92);\n' +
        ' gl_FragColor=vec4(col,a);\n#include <logdepthbuf_fragment>\n}' });
  }
  // calotte sphérique (axe +Y) de rayon Rh, demi-largeur L : on la tourne pour la centrer sous le vaisseau, le bruit reste fixé au sol
  function capGeo(Rh, L, N) { const pos = [], idx = [], ed = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = (i / N * 2 - 1) * L, w = (j / N * 2 - 1) * L, a = u / Rh, y = Math.cos(a) * Rh, x = -Math.sin(a) * Rh; pos.push(x, y, w); ed.push(Math.max(Math.abs(u), Math.abs(w)) / L); }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(ed, 1)); g.setIndex(idx); return g; }
  function deckFor(F, k) { const W = WXK[k]; if (!W || !W.base) return null; const key = k; if (WX.deckKey === key && WX.deck.length && WX.deck[0].parent === F.sc) return WX.deck; WX.deckT = now();
    for (const m of WX.deck) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); } WX.deck = []; WX.deckKey = key;
    const R = BODIES.terra.R, n = W.cir ? 1 : 6;
    for (let i = 0; i < n; i++) { const h01 = n > 1 ? i / (n - 1) : 0, alt = W.base + (W.top - W.base) * h01, m = new T.Mesh(capGeo(R + alt, 70000, 40), deckMat(W.cir));
      m.userData.h01 = h01; m.userData.alt = alt; m.material.uniforms.uH.value = h01; m.material.uniforms.uRh.value = R + alt; m.frustumCulled = false; m.renderOrder = 3;
      F.sc.add(m); WX.deck.push(m); }
    return WX.deck; }
  function veilFor(F) { if (WX.veil && WX.veil.parent === F.sc) return WX.veil; const g = new T.CylinderGeometry(1100, 1100, 900, 48, 1, true); g.translate(0, 450, 0);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, fog: false, uniforms: { uC: { value: new T.Color() }, uA: { value: 0 } },
      vertexShader: LOGD + 'varying float vH; void main(){ vH=position.y/900.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + 'uniform vec3 uC; uniform float uA; varying float vH; void main(){ float a=(1.0-smoothstep(0.0,0.75,vH))*uA; gl_FragColor=vec4(uC,a);\n#include <logdepthbuf_fragment>\n}' }));
    m.frustumCulled = false; m.renderOrder = 1000; F.sc.add(m); WX.veil = m; return m; }
  function rainFor(F) { if (WX.rain && WX.rain.parent === F.sc) return WX.rain; const N = 1400, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3));
    const m = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xb8c4d2, transparent: true, opacity: 0.4, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 7; F.sc.add(m); WX.rain = m;
    WX.drops = new Float32Array(N * 3); for (let i = 0; i < N; i++) { WX.drops[i * 3] = rnd(-45, 45); WX.drops[i * 3 + 1] = rnd(-25, 45); WX.drops[i * 3 + 2] = rnd(-45, 45); } return m; }
  function boltFor(F) { if (WX.bolt && WX.bolt.parent === F.sc) return WX.bolt; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(200 * 3), 3));
    const m = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xe8e4ff, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 8; F.sc.add(m); WX.bolt = m; return m; }
  function spawnBolt(F, act, W) { const b = BODIES.terra, r = Math.hypot(act.x, act.y), ux = act.x / r, uy = act.y / r, ex = -uy, ey = ux, sR = surfaceAt(b, Math.atan2(act.y, act.x), act.pl).r;
    const dist = rnd(2500, 15000), an = rnd(0, TAU2), ho = Math.cos(an) * dist, zo = Math.sin(an) * dist, top = W.base + rnd(0, 600), bot = Math.random() < 0.65 ? 0 : W.base * rnd(0.3, 0.8), P = [], n = 22; let x = 0, z = 0;
    for (let i = 0; i <= n; i++) { P.push([x, top + (bot - top) * i / n, z]); x += rnd(-1, 1) * 160; z += rnd(-1, 1) * 160; }
    const arr = WX.bolt.geometry.attributes.position.array; let k = 0;
    const put = (a, c) => { for (const q of [a, c]) { arr[k++] = ux * (sR + q[1]) + ex * (ho + q[0]) - act.x; arr[k++] = uy * (sR + q[1]) + ey * (ho + q[0]) - act.y; arr[k++] = zo + q[2]; } };
    for (let i = 0; i < n; i++) put(P[i], P[i + 1]);
    for (let j = 0; j < 3; j++) { let q = P[4 + Math.floor(Math.random() * 12)].slice(); for (let i = 0; i < 5 && k < 594; i++) { const q2 = [q[0] + rnd(-1, 1) * 220, q[1] - rnd(60, 220), q[2] + rnd(-1, 1) * 220]; put(q, q2); q = q2; } }
    WX.bolt.geometry.setDrawRange(0, k / 3); WX.bolt.geometry.attributes.position.needsUpdate = true; WX.boltT = now(); WX.flash = 1; WX.boltD = dist; EV.emit('bolt', { dist });
    const delay = dist / 340; burst(0.25, dist < 5000 ? 0.9 : 0.35, 2200, delay); burst(2.8, cl(1.1 - dist / 16000, 0.25, 1), 150, delay + 0.08); burst(1.8, 0.4, 90, delay + 0.6); }
  function wxStep(F, act, b, dt, pdt) {
    const k = wxKey(), W = k && WXK[k], loc = W ? wxLocal(act) : 0, camW = F.cam.position, r = Math.hypot(act.x, act.y), ux = act.x / r, uy = act.y / r;
    const camAlt = Math.hypot(act.x + camW.x, act.y + camW.y, camW.z) - b.R, on = !!W && loc > 0 && act.body === 'terra' && !RT.map;
    if (WX.veil) WX.veil.visible = false;
    if (F.patch && F.patch.material.color) { const wet = on && W.rain ? cl01(W.rain) * loc : 0; F.patch.material.color.setRGB(1 - 0.34 * wet, 1 - 0.44 * wet, 1 - 0.26 * wet); }
    // couche nuageuse
    const deck = on ? deckFor(F, k) : null;
    if (!deck) for (const m of WX.deck) m.visible = false;
    else { const th = Math.atan2(act.y, act.x), rot = th - Math.PI / 2, fadeA = cl01(1 - (camAlt - 25000) / 35000) * loc * cl01((now() - (WX.deckT || 0)) / 1500), lit = F.smokeL == null ? 1 : F.smokeL;
      const eng = RT.engOn[act.id] && RT.engOn[act.id].length ? cl01(0.4 + (RT.thrNow || 0) / 600) : 0, gm = geom(act.parts), gx = -Math.cos(act.a) * gm.comB * 1.4, gy = -Math.sin(act.a) * gm.comB * 1.4, SKu = F.sky && F.sky.material.uniforms, _sE = new T.Vector3();
      for (const m of deck) { m.visible = fadeA > 0.01; m.position.set(-act.x, -act.y, 0); m.rotation.set(0, 0, rot); const u = m.material.uniforms; u.uRot.value = rot; u.uCov.value = W.cov; u.uDark.value = W.dark; u.uLit.value = lit; u.uA.value = fadeA; u.uFlash.value = WX.flash * 0.35;
        u.uGlowP.value.set(gx, gy, 0); u.uGlow.value = eng * 2.2; u.uDrift.value.set((U().t % 400000) * (W.w / 2600) * (W.w > 14 ? 1.6 : 0.6), 0);
        if (SKu) { u.uSunQ.value.set(SKu.uSun.value.dot(_sE.set(-uy, ux, 0)), SKu.uSun.value.z); u.uOver.value = cl01((W.cov - 0.7) / 0.2); u.uHaze.value.copy(SKu.uHor.value).multiplyScalar((0.25 + 0.75 * lit) * 0.86); } } }
    // lumière, brouillard, ciel couvert (sous la couche)
    if (on) { const below = !W.base || camAlt < (W.top || 0) + 300, cover = (W.cov || 0) * (below ? 1 : 0.25) * loc, dk = (W.dark || 0) * loc * (below ? 1 : 0.2);
      const block = below && W.base && !W.cir ? W.cov * W.cov * 0.92 * loc : 0; if (dk > 0 || block > 0) { F.sun.intensity *= 1 - Math.max(0.85 * dk, block); F.hemi.intensity *= 1 + 0.2 * dk; F.amb.intensity += 0.05 * dk; }
      const sk = F.sky && F.sky.material && F.sky.material.uniforms; if (sk && sk.uCl) { if (!W.cir) sk.uCl.value = Math.max(sk.uCl.value, cover * 0.95); if (dk > 0) { sk.uZen.value.lerp(C46.grey, dk * 0.75); sk.uHor.value.lerp(C46.greyH, dk * 0.7); if (sk.uClC) sk.uClC.value.lerp(C46.grey, Math.min(0.9, dk * 1.3)).multiplyScalar(1 - 0.45 * dk); }
        if (W.mist) { const mk = cl01(1 - camAlt / 900) * loc; sk.uHor.value.lerp(C46.mist, 0.85 * mk); sk.uZen.value.lerp(C46.mistZ, 0.55 * mk);
          const vm = veilFor(F), ag = cl01(1 - camAlt / 650) * loc; vm.visible = ag > 0.01; if (vm.visible) { vm.position.set(camW.x - ux * (camAlt + 40), camW.y - uy * (camAlt + 40), camW.z); vm.rotation.set(0, 0, Math.atan2(uy, ux) - Math.PI / 2); vm.material.uniforms.uC.value.copy(sk.uHor.value); vm.material.uniforms.uA.value = 0.93 * ag; } } }
      const fog = F.sc.fog; if (fog) { let dens = fog.density; const g = (F.smokeL == null ? 1 : F.smokeL);
        if (W.fog && camAlt < (W.base || 0) + 200) dens = Math.max(dens, W.fog * 0.00045 * loc);
        if (W.mist && camAlt < 700) dens = Math.max(dens, 0.0024 * (1 - camAlt / 700) * loc);
        const inside = W.base && camAlt > W.base && camAlt < W.top ? (W.cov || 0) : 0; if (inside > 0) { const e = Math.min(camAlt - W.base, W.top - camAlt); dens = Math.max(dens, 0.006 * inside * cl01(e / 250) * loc); }
        if (dens !== fog.density) { fog.density = dens; const fc = W.mist ? C46.fogM.clone() : C46.fog.clone(); fc.multiplyScalar(0.55 + 0.45 * g); fc.convertSRGBToLinear(); fog.color.lerp(fc, cl01(dk + inside + (W.mist ? 0.9 : 0))); } } }
    // pluie (sous le plafond)
    const rainOn = on && W.rain && camAlt < (W.base || 800) + 80 && camAlt > -20;
    if (rainOn) { const m = rainFor(F), arr = m.geometry.attributes.position.array, D = WX.drops, N = D.length / 3, ex = -uy, ey = ux, wv = windAt(k, act, Math.max(0, camAlt)), fall = 9.5 * W.rain;
      const cvx = act.vx, cvy = act.vy, cvh = cvx * ex + cvy * ey, cvu = cvx * ux + cvy * uy; m.visible = true; m.material.opacity = 0.32 * Math.min(1, W.rain) * loc;
      for (let i = 0; i < N; i++) { let x = D[i * 3], y = D[i * 3 + 1], z = D[i * 3 + 2]; x += (wv - cvh) * pdt; y += (-fall - cvu) * pdt;
        if (y < -25) y += 70; if (y > 45) y -= 70; if (x < -45) x += 90; if (x > 45) x -= 90; D[i * 3] = x; D[i * 3 + 1] = y;
        const sx = (wv - cvh) * 0.05, sy = (-fall - cvu) * 0.05, L = Math.hypot(sx, sy), f = L > 5 ? 5 / L : 1; const bx = camW.x + ex * x + ux * y, by = camW.y + ey * x + uy * y, bz = camW.z + z;
        arr[i * 6] = bx; arr[i * 6 + 1] = by; arr[i * 6 + 2] = bz; arr[i * 6 + 3] = bx - (ex * sx + ux * sy) * f; arr[i * 6 + 4] = by - (ey * sx + uy * sy) * f; arr[i * 6 + 5] = bz; }
      m.geometry.attributes.position.needsUpdate = true; rainSound(0.05 * W.rain * loc); } else { if (WX.rain) WX.rain.visible = false; rainSound(0); }
    // éclairs
    if (on && W.bolt && camAlt < W.top + 3000) { boltFor(F); const t = now(); if (!WX.next) WX.next = t + rnd(2500, 6000); if (t > WX.next) { WX.next = t + rnd(3500, 9500); spawnBolt(F, act, W); } }
    if (WX.bolt) { const age = now() - WX.boltT; WX.bolt.visible = on && age < 320 && (age < 60 || (age > 110 && age < 170) || age > 240); }
    if (WX.flash > 0) { WX.flash = Math.max(0, WX.flash - dt * 3.2); if (on) F.hemi.intensity += WX.flash * 0.45 * (Math.sin(now() * 0.09) > -0.3 ? 1 : 0.35); }
    // vent : la fumée dérive
    if (on) { const wv = windAt(k, act, Math.max(0, r - b.R)), ex = -uy, ey = ux; if (Math.abs(wv) > 0.2 && F.smoke) { const L = F.smoke.userData.list, R2 = (b.R + 20000) * (b.R + 20000); for (const p of L) { if (p.x * p.x + p.y * p.y > R2) continue; p.x += ex * wv * pdt * 0.9; p.y += ey * wv * pdt * 0.9; } } }
    wxChip(act, k, W, r - b.R);
  }
  let rainG = null; function rainSound(v) { try { if (!Snd.ctx || !Snd.buf) return; if (!rainG) { const c = Snd.ctx, s = c.createBufferSource(); s.buffer = Snd.buf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1400; rainG = c.createGain(); rainG.gain.value = 0; s.connect(f); f.connect(rainG); rainG.connect(c.destination); s.start(); }
      rainG.gain.setTargetAtTime(G.sound ? v : 0, Snd.ctx.currentTime, 0.4); } catch (e) { } }
  function wxChip(act, k, W, alt) { let c = WX.chip; if (!c || !c.isConnected) { const box = document.querySelector('#hudStatus'); if (!box) return; c = document.createElement('span'); c.id = 'wxChip46'; c.className = (box.firstElementChild && box.firstElementChild.className) || 'st'; c.style.cursor = 'pointer'; c.onclick = () => wxSheet(); box.appendChild(c); WX.chip = c; }
    const show = !!W && act.body === 'terra' && alt < 25000 && wxLocal(act) > 0; c.classList.toggle('hidden', !show); if (!show) return; const w = Math.round(Math.abs(windAt(k, act, Math.max(0, alt))));
    const txt = W.ic + ' ' + w + ' m/s' + (!wxGo(k) && act.landed ? ' · NO-GO' : ''); if (c.textContent !== txt) c.textContent = txt; c.style.color = !wxGo(k) && act.landed ? 'var(--warn,#ffb347)' : ''; }
  function wxSheet() { pipCSS(); const cur = wxKey(); const card = (k, W) => `<button class="wx46c${cur === k ? ' on' : ''}" data-wx="${k}"><span class="i">${W.ic}</span><b>${W.n}</b><small>${W.d}</small><small class="muted">Vent ${W.w} m/s${W.base ? ' · plafond ' + (W.base / 1000).toFixed(1).replace('.', ',') + ' km' : ''}</small></button>`;
    let h = '<p class="muted" style="font-size:13px;margin:0 0 8px">Choisis la météo du centre spatial. Elle ne change jamais toute seule : c\'est toi qui décides. Elle agit sur le ciel, les nuages, la pluie, la fumée et le vent (qui pousse la fusée et les parachutes).</p><div class="wx46g">';
    for (const k in WXK) h += card(k, WXK[k]); h += `<button class="wx46c${!cur ? ' on' : ''}" data-wx=""><span class="i">🚫</span><b>Aucune</b><small>Rendu habituel, sans vent.</small></button></div>`;
    if (cur) { const P = wxPoll(cur), ok = wxGo(cur), ic = { go: '✅', nogo: '❌', warn: '⚠️' };
      h += `<h3 style="margin:12px 0 4px">Sondage météo : ${ok ? '<span style="color:#5fe08f">GO</span>' : '<span style="color:#ff6a5a">NO-GO</span>'}</h3><div class="wx46p">` + P.map(r => `<div>${ic[r[1]]} <b>${r[0]}</b> <span class="muted">— ${r[2]}</span></div>`).join('') + '</div>' +
        `<p class="muted" style="font-size:12px;margin:6px 0 0">Probabilité de violer un critère : <b>${WXK[cur].p} %</b> (présentation inspirée des prévisions des météorologues de lancement). ${ok ? '' : 'Le directeur de vol peut accorder une dérogation : tu peux lancer quand même.'}</p>`; }
    sheet('🌦 Météo du lancement', h, () => { const B = document.querySelector('#sheetB'); if (!B) return; B.querySelectorAll('[data-wx]').forEach(x => x.onclick = () => { G.wx46 = x.dataset.wx || null; try { save(); } catch (e) { } EV.emit('weather', { k: G.wx46 }); wxSheet(); }); if (window.WX46.extra) try { window.WX46.extra(B); } catch (e) { console.error(e); } }); }
  window.WX46.sheet = wxSheet; window.WX46.extra = null;

  /* ======================================================================
     B. GIVRE DES RÉSERVOIRS CRYOGÉNIQUES
     ====================================================================== */
  const FR = { vid: null, amt: 0, fill: 1, fillT: 0, shed: 0, ventT: 0, wispA: 0, skins: [], obj: null, key: '', flakes: [], im: null, wasL: null, lastAmt: 0 };
  function frostMat(lh, hgt, circ) { const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const u = { uLvl: { value: 1 }, uAmt: { value: 0 }, uLH: { value: lh ? 1 : 0 }, uSeed: { value: Math.random() * 40 }, uHt: { value: hgt }, uCi: { value: circ } }; m.userData.u = u;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec2 vUv46;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUv46 = uv;');
      sh.fragmentShader = 'uniform float uLvl,uAmt,uLH,uSeed,uHt,uCi; varying vec2 vUv46;\n' + NOISE +
        'float fr46(vec2 q){ return fbm46(q*0.9+uSeed); }\n' + sh.fragmentShader
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n' +
        '  vec2 q=vec2(vUv46.x*uCi, vUv46.y*uHt); float n=fr46(q); float st=fbm46(vec2(q.x*3.2, q.y*0.16)+uSeed*1.7); float fine=n46(q*9.0+uSeed);\n' +
        '  float cover=mix(clamp(n*1.6-0.3+st*0.35,0.0,1.0), clamp(0.78+n*0.4,0.0,1.0), uLH);\n' +
        '  float edge=1.0-smoothstep(uLvl-0.012, uLvl+0.006, vUv46.y); float band=exp(-pow((vUv46.y-uLvl)*uHt*1.6,2.0))*0.5;\n' +
        '  float a46=uAmt*clamp(edge*(cover+band),0.0,1.0); float streak=smoothstep(0.55,0.8,st);\n' +
        '  float wet=smoothstep(uLvl+0.004,uLvl+0.02,vUv46.y)*(1.0-smoothstep(uLvl+0.02,uLvl+0.06,vUv46.y))*uAmt*0.5;\n  diffuseColor.rgb=mix(vec3(0.50,0.58,0.69),vec3(0.98,0.99,1.0),clamp(n*0.8+fine*0.5-streak*0.35-0.08,0.0,1.0));\n' +
        '  if(wet>a46){ diffuseColor.rgb=vec3(0.55,0.6,0.66); a46=wet; } diffuseColor.a*=clamp(a46*1.2,0.0,1.0); if(diffuseColor.a<0.02) discard;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' +
        '  { vec2 q=vec2(vUv46.x*uCi, vUv46.y*uHt); float e=0.08; float h0=fr46(q*2.2), hx=fr46(q*2.2+vec2(e,0.0)), hy=fr46(q*2.2+vec2(0.0,e)); normal=normalize(normal+vec3(h0-hx,h0-hy,0.0)*9.0); }') };
    return m; }
  function frostParts(parts) { const out = []; let y = 0; for (let i = 0; i < parts.length; i++) { const p = parts[i], d = PARTS[p.id], ph = d.h; const res = d.r || {};
      if ((res.LF || res.LH) && (d.shape === 'tank' || d.cat === 'fuel') && !res.SF) out.push({ i, p, d, lh: !!res.LH, key: res.LH ? 'LH' : 'LF', y0: y, ph }); y += ph; } return out; }
  function frostAttach(obj, parts) { for (const s of FR.skins) { if (s.mesh.parent) s.mesh.parent.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); } FR.skins = [];
    const ms = obj.userData.meshes || []; for (const t of frostParts(parts)) { const m = ms.find(q => q.userData.idx === t.i && q.userData.rad == null); if (!m || !m.parent) continue;
      m.updateWorldMatrix(true, true); const bx = new T.Box3(), inv = new T.Matrix4().copy(m.parent.matrixWorld).invert(); m.traverse(q => { if (q.isMesh && q.geometry) { q.geometry.computeBoundingBox(); const bb = q.geometry.boundingBox.clone().applyMatrix4(q.matrixWorld).applyMatrix4(inv); if (bb.max.y - bb.min.y > t.ph * 0.5) bx.union(bb); } });
      const r0 = bx.isEmpty() ? t.d.w / 2 : Math.max(t.d.w / 2, Math.min(t.d.w * 0.56, (bx.max.x - bx.min.x) / 2, (bx.max.z - bx.min.z) / 2)), r = r0 * 1.012 + 0.004, h = t.ph * 0.94, g = new T.CylinderGeometry(r, r, h, 40, 1, true), mat = frostMat(t.lh, h, Math.PI * 2 * r), mesh = new T.Mesh(g, mat); mesh.renderOrder = 2; mesh.castShadow = false; mesh.receiveShadow = true; m.parent.add(mesh); FR.skins.push({ mesh, t }); } }
  function frostWorld(act, gm, t, along, ang, out) { // point sur la coque d'un réservoir : along ∈ [0,1] du bas vers le haut
    const n = [Math.cos(act.a), Math.sin(act.a)], yTop = gm.comT - t.y0, yb = yTop - t.ph, yy = yb + t.ph * along, rr = t.d.w / 2 * 1.03, q = radial(n[0], n[1], ang);
    out[0] = act.x + n[0] * yy + q[0] * rr; out[1] = act.y + n[1] * yy + q[1] * rr; out[2] = q[2] * rr; out[3] = q[0]; out[4] = q[1]; out[5] = q[2]; return out; }
  function flakeIM(F) { if (FR.im && FR.im.parent === F.sc) return FR.im; const g = new T.BoxGeometry(1, 0.06, 0.75), m = new T.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.55, metalness: 0, transparent: true, opacity: 0.92 });
    const im = new T.InstancedMesh(g, m, 240); im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); F.sc.add(im); FR.im = im; return im; }
  const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
  function frostStep(F, act, b, dt, pdt) {
    if (UI.frost46 === false || act.kind !== 'ship' || act.dead) { for (const s of FR.skins) s.mesh.visible = false; return; }
    const e = F.vmeshes && F.vmeshes.get(act.id); if (!e || !e.obj) return; const humid = b.id === 'terra' || b.id === 'thalassa';
    if (FR.vid !== act.id) { FR.vid = act.id; const pad = act.landed && humid && !act.flew; FR.amt = pad ? 0.35 : 0; FR.fill = pad ? 0.3 : 1; FR.fillT = 0; FR.wasL = act.landed; FR.flakes.length = 0; }
    if (FR.obj !== e.obj || FR.key !== e.key) { FR.obj = e.obj; FR.key = e.key; frostAttach(e.obj, act.parts); }
    const pre = act.landed && !act.flew && humid, gm = geom(act.parts), sp = Math.hypot(act.vx, act.vy), alt = Math.hypot(act.x, act.y) - b.R;
    if (pre) { FR.fill = Math.min(1, FR.fill + dt / 14); FR.amt = Math.min(1, FR.amt + dt / 10); }
    else if (act.landed && humid) FR.amt = Math.min(FR.amt, 1);
    // décollage : la glace se détache (vibrations + écoulement d'air), puis l'échauffement aérodynamique et le vide font le reste
    if (FR.wasL === true && !act.landed && RT.engOn[act.id] && RT.engOn[act.id].length) FR.shed = 4.5; FR.wasL = act.landed;
    const rho = b.atmo && alt < b.atmo ? b.rho0 * Math.exp(-Math.max(0, alt) / b.H) : 0, q = 0.5 * rho * sp * sp;
    const before = FR.amt; if (!act.landed) { FR.amt -= pdt * (0.004 + q / 30000 * 0.035 + (FR.shed > 0 ? 0.07 : 0) + (rho < 0.01 ? 0.004 : 0)); FR.amt = Math.max(0, FR.amt); } if (FR.shed > 0) FR.shed -= dt;
    const lost = before - FR.amt;
    for (const s of FR.skins) { const d = s.t.d, res = s.t.p.r || {}, cap = (d.r[s.t.key] || 1) * (s.t.p.n || 1), lvl = cl01((res[s.t.key] || 0) / cap); const u = s.mesh.material.userData.u;
      u.uLvl.value = Math.min(lvl, FR.fill) * 1.0; u.uAmt.value = FR.amt * (s.t.lh ? 1 : 0.9); s.mesh.visible = FR.amt > 0.01; }
    if (!FR.skins.length || FR.amt < 0.02) { flakeStep(F, act, b, pdt); return; }
    const P = [0, 0, 0, 0, 0, 0];
    // dégazage d'oxygène liquide (rampe) : bouffées blanches qui retombent le long de la coque
    if (act.landed && FR.amt > 0.3) { FR.ventT -= dt; if (FR.ventT <= 0) { FR.ventT = rnd(0.9, 2.4); const s = FR.skins[Math.floor(Math.random() * FR.skins.length)], t = s.t, ang = rnd(0, TAU2); frostWorld(act, gm, t, 0.92, ang, P);
        for (let i = 0; i < 26; i++) { const sv = rnd(1.5, 5); push(F.smoke, { x: P[0], y: P[1], z: P[2], vx: P[3] * sv - Math.cos(act.a) * rnd(0.2, 1.2), vy: P[4] * sv - Math.sin(act.a) * rnd(0.2, 1.2), vz: P[5] * sv, life: rnd(2.5, 4.5), max: 4.5, s: t.d.w * rnd(0.5, 1.1), r: 0.96, g: 0.97, b: 1, a: 0.34, drag: 0.8, fade: true, grow: 2.2, fi: 0.2 }); }
        burst(1.1, 0.12, 4200, 0, 'highpass'); } }
    // brume froide : l'air refroidi au contact du givre coule vers le bas
    if (FR.amt > 0.2 && sp < 60) { FR.wispA += dt * 26 * FR.amt; while (FR.wispA > 1) { FR.wispA--; const s = FR.skins[Math.floor(Math.random() * FR.skins.length)], lv = s.mesh.material.userData.u.uLvl.value; if (lv < 0.05) continue; frostWorld(act, gm, s.t, rnd(0, lv), rnd(0, TAU2), P);
        push(F.smoke, { x: P[0], y: P[1], z: P[2], vx: P[3] * 0.3 - Math.cos(act.a) * rnd(0.6, 1.6) + act.vx, vy: P[4] * 0.3 - Math.sin(act.a) * rnd(0.6, 1.6) + act.vy, vz: P[5] * 0.3, life: rnd(2, 3.4), max: 3.4, s: s.t.d.w * rnd(0.45, 0.9), r: 0.96, g: 0.97, b: 1, a: 0.2, drag: 0.5, fade: true, grow: 1.8, fi: 0.3 }); } }
    // plaques de glace
    if (lost > 0 && FR.skins.length) { let n = Math.min(14, Math.floor(lost * 900 + Math.random())); const im = flakeIM(F);
      while (n-- > 0 && FR.flakes.length < 240) { const s = FR.skins[Math.floor(Math.random() * FR.skins.length)], lv = s.mesh.material.userData.u.uLvl.value; frostWorld(act, gm, s.t, rnd(0, Math.max(0.05, lv)), rnd(0, TAU2), P); const out = rnd(0.8, 3.2);
        FR.flakes.push({ x: P[0], y: P[1], z: P[2], vx: act.vx + P[3] * out, vy: act.vy + P[4] * out, vz: P[5] * out, rx: rnd(0, 6), ry: rnd(0, 6), rz: rnd(0, 6), wx: rnd(-6, 6), wy: rnd(-6, 6), wz: rnd(-6, 6), s: rnd(0.12, 0.5) * Math.max(0.6, s.t.d.w / 1.25), life: 7 }); } void im; }
    flakeStep(F, act, b, pdt);
  }
  function flakeStep(F, act, b, pdt) { if (!FR.flakes.length) { if (FR.im) FR.im.count = 0; return; } const im = flakeIM(F); let n = 0;
    for (let i = FR.flakes.length - 1; i >= 0; i--) { const f = FR.flakes[i]; f.life -= pdt; const r = Math.hypot(f.x, f.y), g = b.mu / (r * r), sR = surfaceAt(b, Math.atan2(f.y, f.x), act.pl).r;
      if (f.life <= 0 || r < sR + 0.05) { FR.flakes.splice(i, 1); continue; }
      const alt = r - b.R, rho = b.atmo && alt < b.atmo ? b.rho0 * Math.exp(-alt / b.H) : 0, k = Math.exp(-pdt * 1.6 * rho); f.vx = f.vx * k - g * f.x / r * pdt; f.vy = f.vy * k - g * f.y / r * pdt; f.vz *= k; f.x += f.vx * pdt; f.y += f.vy * pdt; f.z += f.vz * pdt; f.rx += f.wx * pdt; f.ry += f.wy * pdt; f.rz += f.wz * pdt; }
    for (const f of FR.flakes) { if (n >= 240) break; _e.set(f.rx, f.ry, f.rz); _q.setFromEuler(_e); const sc = f.s * Math.min(1, f.life / 0.6); _m4.compose(_v.set(f.x - act.x, f.y - act.y, f.z), _q, _s.set(sc, sc, sc)); im.setMatrixAt(n++, _m4); }
    im.count = n; im.instanceMatrix.needsUpdate = true; }

  /* ======================================================================
     A. RETOUR DU PREMIER ÉTAGE
     ====================================================================== */
  let BST = null, BID = 0; const BL = []; // BL : tous les boosters en retour ; BST : celui que l'on suit à l'écran
  const PH_TXT = { flip: 'Bascule (gaz froids)', boost: 'Allumage de retour', coast: 'Vol balistique · ailerons en grille', entry: 'Allumage de rentrée', aero: 'Descente guidée par les ailerons', land: 'Allumage d\'atterrissage', down: 'Posé ✔', done: 'Posé ✔' };
  function engStats(parts) { let T0 = 0, ispA = 0, ispV = 0, n = 0, fuel = 0, legs = false, prop = 'LF'; forEachInst(parts, (p, d) => { if (d.thrust && !(d.r && d.r.SF) && !d.ion && !d.sail) { const k = p.n || 1; T0 += d.thrust * k; ispA += d.ispA * d.thrust * k; ispV += d.ispV * d.thrust * k; n += k; if (d.prop === 'LH') prop = 'LH'; } if (d.legs) legs = true; if (p.r) fuel += (p.r.LF || 0) + (p.r.LH || 0); });
    return { T: T0, ispA: T0 ? ispA / T0 : 280, ispV: T0 ? ispV / T0 : 310, n, fuel, legs, prop }; }
  function bLocal(B) { const b = BODIES.terra, r = Math.hypot(B.x, B.y), ux = B.x / r, uy = B.y / r, ex = -uy, ey = ux, th = Math.atan2(B.y, B.x);
    return { r, ux, uy, ex, ey, s: angDiff(th, B.th) * b.R, h: r - B.gR, vh: B.vx * ex + B.vy * ey, vv: B.vx * ux + B.vy * uy }; }
  function bStart(d, v, how, o) { o = o || {}; const b = BODIES.terra, st = engStats(d.parts), gm = geom(d.parts), sp = Math.hypot(v.vx, v.vy), r = Math.hypot(d.x, d.y), alt = r - b.R, th0 = Math.atan2(d.y, d.x);
    const ux = d.x / r, uy = d.y / r, vh = d.vx * -uy + d.vy * ux, vv = d.vx * ux + d.vy * uy, g = b.mu / (r * r), tf = (vv + Math.sqrt(Math.max(0, vv * vv + 2 * g * Math.max(0, alt)))) / g;
    const mdry = Math.max(0.05, gm.M - st.fuel), dvA = st.ispV * 9.81 * Math.log(gm.M / mdry), need = 2 * Math.abs(vh) + 900;
    const barge = how === 'sur la barge' || how === 'dans le filet de la barge' ? true : (G.barge && dvA < need), mode = o.mode || (barge ? 'barge' : 'rtls');
    let tth; if (mode !== 'barge') tth = PAD_TH + 1400 / b.R * Math.sign(angDiff(th0, PAD_TH) || 1) + (o.px || 0) / b.R; else tth = th0 + vh * tf * 0.62 / b.R;
    const gR = (mode === 'barge' ? b.R + 4 : surfaceAt(b, tth, v.pl).r) + gm.comB + (mode === 'tower' && window.CATCH48 ? CATCH48.hc(gm) : 0); // les pieds au sol, pas le centre de masse
    const B = { d, parts: d.parts, x: d.x, y: d.y, vx: d.vx, vy: d.vy, a: d.a, w: 0, t: 0, tp: 0, ph: 'flip', mode, th: tth, gR, m: gm.M, m0: gm.M, fuel0: st.fuel, fuel: st.fuel, T: Math.max(st.T, gm.M * 9.81 * 1.6), ispA: st.ispA, ispV: st.ispV, nE: st.n, prop: st.prop,
      thr: 0, fins: 0, legs: 0, lastT: U().t, vid: v.id, name: v.name, H: gm.H, w0: gm.wmax, comT: gm.comT, comB: gm.comB, boom: false, sub: true, vEntry0: 0, heat: 0, rcs: 0, pl: v.pl, id: ++BID, evs: {}, dir: null, px: o.px || 0, pz: o.pz || 0, lag: o.lag || 0, side: o.side || 0, twin: null, arm: 0, tag: o.tag || '' };
    d.life = 1e9; d.w = 0; PIP.manual = null; BL.push(B); if (!o.quiet) { BST = B; EV.emit('boosterSep', { mode, side: B.side }); } return B; }
  function bEvent(B, k) { if (B.evs[k]) return; B.evs[k] = 1; EV.emit(k, { mode: B.mode, name: B.name, side: B.side, B }); }
  // modèle commun : gravité + traînée (corps + ailerons) ; renvoie l'accélération de traînée
  function bDrag(B, x, y, vx, vy, fins) { const b = BODIES.terra, r = Math.hypot(x, y), alt = r - b.R; if (alt > b.atmo) return [0, 0]; const rho = b.rho0 * Math.exp(-Math.max(0, alt) / b.H), sp = Math.hypot(vx, vy); if (sp < 0.1) return [0, 0];
    const ad = 0.5 * rho * sp * sp * 0.9 * B.w0 * B.w0 * (1 + 0.5 * fins) / 1000 / Math.max(B.m, 0.05); return [-ad * vx / sp, -ad * vy / sp]; }
  // prédiction du point d'impact (traînée + allumage de rentrée compris), pour la coupure du retour et le guidage
  function bPredict(B, withEntry) { const b = BODIES.terra; let x = B.x, y = B.y, vx = B.vx, vy = B.vy, t = 0, ent = withEntry && B.ph !== 'aero' && B.ph !== 'land' ? 0 : 2, v0 = 0; const amax = B.T / B.m;
    for (let i = 0; i < 3000; i++) { const r = Math.hypot(x, y), ux = x / r, uy = y / r, h = r - B.gR, vv = vx * ux + vy * uy, sp = Math.hypot(vx, vy), dt = h > 80000 ? 2 : h > 20000 ? 1 : 0.5;
      if (h <= 0) break; const g = b.mu / (r * r); let ax = -g * ux, ay = -g * uy; const D = bDrag(B, x, y, vx, vy, 1); ax += D[0]; ay += D[1];
      if (ent === 0 && vv < 0 && h < b.atmo * 0.6 && sp > 480) { ent = 1; v0 = sp; } if (ent === 1) { if (sp < Math.max(300, v0 * 0.58)) ent = 2; else { ax -= vx / sp * amax * 0.6; ay -= vy / sp * amax * 0.6; } }
      vx += ax * dt; vy += ay * dt; x += vx * dt; y += vy * dt; t += dt; }
    const L = bLocal({ x, y, vx, vy, th: B.th, gR: B.gR }); return { s: L.s, t }; }
  // allumage d'atterrissage : on simule une poussée constante rétrograde (traînée comprise) et on regarde où la fusée s'arrêterait
  function bBurnStop(B, aT) { const b = BODIES.terra; let x = B.x, y = B.y, vx = B.vx, vy = B.vy, t = 0;
    for (let i = 0; i < 900; i++) { const r = Math.hypot(x, y), ux = x / r, uy = y / r, h = r - B.gR, vv = vx * ux + vy * uy, sp = Math.hypot(vx, vy); if (h <= 0) return { h: -1, t }; if (vv > -1 || sp < 2) return { h, t };
      const g = b.mu / (r * r), D = bDrag(B, x, y, vx, vy, 1), dt = 0.1; vx += (-g * ux + D[0] - vx / sp * aT) * dt; vy += (-g * uy + D[1] - vy / sp * aT) * dt; x += vx * dt; y += vy * dt; t += dt; } return { h: 1e9, t }; }
  function bStep(B, dt) { const b = BODIES.terra, L = bLocal(B), g = b.mu / (L.r * L.r), alt = L.r - b.R, rho = alt < b.atmo ? b.rho0 * Math.exp(-Math.max(0, alt) / b.H) : 0, sp = Math.hypot(B.vx, B.vy);
    B.t += dt; B.tp += dt; let ax = -g * L.ux, ay = -g * L.uy, thr = 0, tgtA = null, A = null;
    const amax = B.T / B.m, aCap = Math.min(amax, 3.2 * 9.81), vhat = sp > 1 ? [B.vx / sp, B.vy / sp] : [L.ux, L.uy], D = bDrag(B, B.x, B.y, B.vx, B.vy, B.fins); ax += D[0]; ay += D[1];
    const retro = () => Math.atan2(-vhat[1], -vhat[0]);
    if (B.ph === 'flip') { B.rcs = 1; if (B.dir == null) { const pr = bPredict(B, true); B.dir = -Math.sign(pr.s) || -1; }
      const c = Math.cos(0.26), s = Math.sin(0.26); tgtA = B.mode !== 'barge' ? Math.atan2(L.ey * B.dir * c + L.uy * s, L.ex * B.dir * c + L.ux * s) : retro();
      if (B.tp > 2.2 + B.lag && Math.abs(angDiff(B.a, tgtA)) < 0.12) { B.tp = 0; if (B.mode !== 'barge') { B.ph = 'boost'; bEvent(B, 'bBoost'); } else { B.ph = 'coast'; const pr = bPredict(B, true); B.th += pr.s / b.R; bEvent(B, 'bCoast'); } } }
    else if (B.ph === 'boost') { const c = Math.cos(0.26), s = Math.sin(0.26); tgtA = Math.atan2(L.ey * B.dir * c + L.uy * s, L.ex * B.dir * c + L.ux * s); thr = 0.65; B.rcs = 0;
      B.chk = (B.chk || 0) - dt; if (B.chk <= 0) { B.chk = 0.25; B.pred = bPredict(B, true); } if ((B.pred && B.pred.s * B.dir >= 0) || B.tp > 90) { B.ph = 'coast'; B.tp = 0; thr = 0; bEvent(B, 'bCoast'); } }
    else if (B.ph === 'coast') { tgtA = retro(); B.fins = Math.min(1, B.fins + dt / 3); B.rcs = B.tp < 6 ? 0.4 : 0;
      if (L.vv < 0 && L.h < b.atmo * 0.6 && sp > 480) { B.ph = 'entry'; B.tp = 0; B.vEntry0 = sp; bEvent(B, 'bEntry'); }
      else if (L.vv < 0 && L.h < b.atmo * 0.35) { B.ph = 'aero'; B.tp = 0; } }
    else if (B.ph === 'entry') { tgtA = retro(); thr = 0.6; B.fins = 1; if (sp < Math.max(300, B.vEntry0 * 0.58) || B.tp > 30) { B.ph = 'aero'; B.tp = 0; } }
    if (B.ph === 'aero') { B.fins = 1; tgtA = retro(); B.chk = (B.chk || 0) - dt; if (B.chk <= 0) { B.chk = 0.5; B.pred = bPredict(B, false); }
      const pr = B.pred || { s: 0, t: 30 }, tg = Math.max(4, pr.t), lim = (0.1 + 0.4 * cl01(rho / 0.3)) * 9.81, aL = cl(-pr.s * 2.5 / (tg * tg), -lim, lim); ax += L.ex * aL; ay += L.ey * aL;
      if (!B.boom && L.h < 16000 && sp < 340) { B.boom = true; bEvent(B, 'bBoom'); boomAt(B); }
      B.chk2 = (B.chk2 || 0) - dt; if (B.chk2 <= 0 && L.h < 20000) { B.chk2 = L.h < 6000 ? 0.1 : 0.4; const bs = bBurnStop(B, 0.78 * aCap); if (bs.h < 90) { B.ph = 'land'; B.tp = 0; B.tgo = Math.max(5, bs.t * 1.12); bEvent(B, 'bLand'); } } }
    if (B.ph === 'land') { B.fins = 1; B.tgo -= dt; let as, ah;
      if (B.tgo > 1.2 && L.h > 18) { const t = B.tgo, zs = -(L.s + L.vh * t), zh = -(L.h + L.vv * t - 0.5 * g * t * t), es = -L.vh, eh = -1.5 - (L.vv - g * t); as = 6 * zs / (t * t) - 2 * es / t; ah = 6 * zh / (t * t) - 2 * eh / t; }
      else { as = -L.vh * 2.5 - L.s * 0.6; ah = L.vv < -1.5 ? g + (L.vv * L.vv - 2.25) / (2 * Math.max(L.h, 0.4)) : g * 0.9; }
      ah = Math.max(0.15 * g, ah); const tilt = Math.tan(0.6); as = cl(as, -tilt * ah, tilt * ah); let mag = Math.hypot(as, ah); if (mag > aCap) { as *= aCap / mag; ah *= aCap / mag; mag = aCap; }
      A = [L.ex * as + L.ux * ah, L.ey * as + L.uy * ah]; thr = cl01(mag / Math.max(amax, 1)); B.vis = cl01(0.35 + mag / (2.4 * 9.81)); tgtA = Math.atan2(A[1], A[0]);
      if (L.h < Math.max(300, -L.vv * 9)) B.legs = Math.min(1, B.legs + dt / 2.2);
      if (B.mode === 'tower' && L.h < 16) B.arm = Math.min(1, B.arm + dt / 1.6); // les bras se referment dans les dernières secondes
      if (L.h <= 0.3 || (B.tgo < -4 && L.h < 3)) { B.ph = 'down'; B.tp = 0; B.vx = 0; B.vy = 0; const k = B.gR / L.r; B.x *= k; B.y *= k; B.a = Math.atan2(L.uy, L.ux); B.legs = 1; B.arm = 1; B.thr = 0; B.touchV = Math.hypot(L.vh, L.vv); B.miss = L.s; bEvent(B, 'bDown'); touchFx(B); return; } }
    if (B.ph === 'down') { B.thr = 0; B.vx = 0; B.vy = 0; B.a = Math.atan2(L.uy, L.ux); B.legs = 1; return; }
    if (thr > 0 && !A) { const n = [Math.cos(B.a), Math.sin(B.a)]; A = [n[0] * amax * thr, n[1] * amax * thr]; }
    if (A) { ax += A[0]; ay += A[1]; const pf = cl01(rho / b.rho0), isp = B.ispV + (B.ispA - B.ispV) * pf, dm = Math.hypot(A[0], A[1]) * B.m * dt / (isp * 9.81); if (B.fuel > B.fuel0 * 0.03) { B.fuel -= dm; B.m -= dm; } }
    const tv = A ? (B.ph === 'land' ? B.vis : Math.max(thr, 0.6)) : 0; B.thr += (tv - B.thr) * Math.min(1, dt * 8);
    if (tgtA != null) { const e = angDiff(tgtA, B.a), wmax = B.ph === 'flip' ? 0.55 : B.ph === 'land' ? 1.2 : 0.9; B.w = cl(e * 2.4, -wmax, wmax); B.a += B.w * dt; }
    B.vx += ax * dt; B.vy += ay * dt; B.x += B.vx * dt; B.y += B.vy * dt;
    B.heat = cl01(rho * sp * sp * sp * 1.6e-10 / 0.02);
    if (B.ph !== 'land' && bLocal(B).h < 0) { B.ph = 'land'; B.tgo = 0.5; }
  }
  function bFast(B) { // accélération du temps : on saute à l'atterrissage
    const b = BODIES.terra, R = B.gR; B.x = Math.cos(B.th) * R; B.y = Math.sin(B.th) * R; B.vx = 0; B.vy = 0; B.a = B.th; B.ph = 'down'; B.tp = 0; B.legs = 1; B.arm = 1; B.fins = 1; B.thr = 0; for (const k of ['bBoost', 'bEntry', 'bLand']) B.evs[k] = 1; bEvent(B, 'bDown'); void b; }
  function boomAt(B) { if (!PIP.vis) return; const L = bLocal(B), cp = PIP.camP || [0, 0, 0], d = Math.hypot(L.s - cp[0], L.h - cp[1], cp[2]), dl = cl(d / 340, 0.2, 40); setTimeout(() => { if (!G.sound) return; burst(0.3, 1.2, 150); burst(0.28, 1.0, 170, 0.16); burst(0.3, 1.1, 150, 0.36); }, dl * 1000); }
  function touchFx(B) { if (PIP.vis) { burst(0.5, 0.7, 300); burst(2.5, 0.3, 700, 0.05); } PIP.dustBurst = 1; }
  function bUpdate(dtReal) { if (!BL.length) { BST = null; return; } for (const B of BL.slice()) bUpd1(B, dtReal); bFocus(); }
  // quel booster montrer : celui qui fait quelque chose d'intéressant, sans changer pour un rien
  const SCOREB = { land: 100, entry: 60, boost: 55, aero: 50, flip: 45, coast: 30, down: 12, done: 0 }, bScore = B => B.ph === 'down' && B.tp < 6 ? 95 : SCOREB[B.ph] || 0;
  function bFocus() { const L = BL.filter(B => !(B.lead && BL.includes(B.lead) && B.lead.ph !== 'done')); if (!L.length) { BST = BL[0] || null; return; } const want = window.BP47 && BP47.BP.want; if (BST && want === BST.id && L.includes(BST)) return;
    let best = L[0]; for (const B of L) if (bScore(B) > bScore(best)) best = B; if (!BST || !L.includes(BST) || bScore(best) > bScore(BST) + 15) { if (BST && BST !== best) PIP.manual = PIP.manual === 'off' ? 'off' : null; BST = best; } }
  function bUpd1(B, dtReal) { const a0 = activeV(); if (!a0 || a0.id !== B.vid || !inFlight()) { bEnd(B); return; } const t = U().t; let gdt = t - B.lastT; B.lastT = t; if (gdt <= 0) return;
    if (B.ph === 'done') { B.doneT = (B.doneT || 0) + dtReal; if (B.doneT > 6) { bEnd(B); } return; }
    if (gdt > 40 || RT.warp > PHYS_MAX || (B.t > 1200 && B.ph !== 'land')) bFast(B); else { while (gdt > 1e-6) { const h = Math.min(0.04, gdt); bStep(B, h); gdt -= h; if (B.ph === 'down') { B.tp += h; if (B.tp > 30) { B.ph = 'done'; break; } } } }
    const d = B.d; d.x = B.x; d.y = B.y; d.vx = B.vx; d.vy = B.vy; d.a = B.a; d.w = 0; d.life = 1e9;
    const act = activeV(); if (act && act.body === 'terra' && RT.warp <= PHYS_MAX && !RT.debris.includes(d)) RT.debris.push(d); }
  function bEnd(B) { if (!B) { for (const q of BL.slice()) bEnd(q); return; } const i = RT.debris.indexOf(B.d), k = BL.indexOf(B); if (i >= 0) RT.debris.splice(i, 1); if (k >= 0) BL.splice(k, 1); if (BST === B) { BST = null; PIP.manual = null; } }
  // visuels dans la scène de vol (le maillage est celui des débris de gfx.js)
  function finGroup(w) { const g = new T.Group(), M = new T.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.7, roughness: 0.42 }), s = Math.max(0.22, w * 0.3);
    for (let k = 0; k < 4; k++) { const piv = new T.Group(), ph = k * Math.PI / 2; piv.rotation.y = -ph; const arm = new T.Group(); arm.position.x = w / 2; piv.add(arm); const fin = new T.Group();
      const fr = new T.Mesh(new T.BoxGeometry(s * 0.06, s, s * 0.8), M); fr.position.x = s / 2; fin.add(fr); for (let i = 0; i < 4; i++) { const bar = new T.Mesh(new T.BoxGeometry(s, s * 0.035, s * 0.78), M); bar.position.set(s / 2, -s / 2 + s * (i + 0.5) / 4, 0); fin.add(bar); }
      for (let i = 0; i < 3; i++) { const bar = new T.Mesh(new T.BoxGeometry(s, s, s * 0.03), M); bar.position.set(s / 2, 0, -s * 0.4 + s * 0.8 * (i + 0.5) / 3); fin.add(bar); }
      const edge = new T.Mesh(new T.BoxGeometry(s * 0.06, s, s * 0.8), M); edge.position.x = s; fin.add(edge); arm.add(fin); g.add(piv); g.userData['f' + k] = arm; }
    g.userData.set = f => { for (let k = 0; k < 4; k++) g.userData['f' + k].rotation.z = (1 - f) * -1.45; }; g.userData.set(0); return g; }
  const finY = parts => { const p = parts[0], d = PARTS[p.id]; return 0.35 + (d.decoupler || d.shape === 'nose' ? p.h || d.h : 0); }; // ailerons sous le découpleur ou la coiffe
  function dressMesh(o, B) { if (!o || o.userData.dressed46 === B.id) return; o.userData.dressed46 = B.id; const inner = o.userData.inner, fins = finGroup(B.w0 * 0.92); fins.position.y = -finY(B.parts); inner.add(fins); o.userData.fins46 = fins; }
  // les vérins s'allongent pour que les pieds portent la fusée, tuyère au-dessus du sol (mesuré une fois par modèle)
  function legReach(o) { if (o.userData.leg47) return o.userData.leg47; const L = (o.userData.deps || []).filter(d => d.kind === 'leg'); if (!L.length) return o.userData.leg47 = { k: 1, up: 0 }; const gm = o.userData.gm, inv = new T.Matrix4(), box = new T.Box3(), v = new T.Vector3(); for (const d of L) { d.piv.rotation.z = 0; d.piv.scale.y = 1; } o.updateMatrixWorld(true); inv.copy(o.matrixWorld).invert(); let foot = 1e9, piv = 0; for (const d of L) { v.setFromMatrixPosition(d.piv.matrixWorld).applyMatrix4(inv); piv = v.y; d.piv.traverse(m => { if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox).applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); foot = Math.min(foot, box.min.y); }); } return o.userData.leg47 = { k: cl((piv + gm.comB + 0.02) / Math.max(0.3, piv - foot), 1, 2.6) }; }
  function legRigs(o, f) { const R = legReach(o); for (const d of (o.userData.deps || [])) if (d.kind === 'leg') { d.piv.rotation.z = (1 - f) * 2.75; d.piv.scale.y = 1 + (R.k - 1) * cl01(f * 2 - 1); } }
  function bScene(F, act, dt) { for (const B of BL) bScene1(F, act, dt, B); }
  function bScene1(F, act, dt, B) { if (B.ph === 'done') return; const o = F.dmeshes && F.dmeshes.get(B.d); if (!o) return; dressMesh(o, B); o.userData.fins46.userData.set(B.fins); legRigs(o, B.legs);
    const n = [Math.cos(B.a), Math.sin(B.a)], bot = [B.x - n[0] * B.comB, B.y - n[1] * B.comB], top = [B.x + n[0] * B.comT, B.y + n[1] * B.comT], alt = Math.hypot(B.x, B.y) - BODIES.terra.R, rho = alt < 70000 ? Math.exp(-Math.max(0, alt) / 5600) : 0, near = Math.hypot(B.x - act.x, B.y - act.y) < 60000;
    if (!near) return;
    if (B.thr > 0.02) { const k = B.thr * (B.ph === 'land' ? 1 : 1.8), wide = 1 + 3 * (1 - rho); for (let i = 0; i < Math.ceil(18 * k * dt * 60 / 10); i++) { const q = radial(n[0], n[1], rnd(0, TAU2)), sp = rnd(25, 70) * wide, spr = rnd(0, 0.35) * wide;
        push(F.fire, { x: bot[0], y: bot[1], z: 0, vx: B.vx - n[0] * sp + q[0] * sp * spr, vy: B.vy - n[1] * sp + q[1] * sp * spr, vz: q[2] * sp * spr, life: rnd(0.25, 0.6), max: 0.6, s: B.w0 * rnd(0.8, 1.6) * wide, r: 1, g: B.prop === 'LH' ? 0.8 : 0.62, b: B.prop === 'LH' ? 0.95 : 0.3, a: 0.5, drag: 1.5, fade: true, grow: 2, vac: false }); }
      if (rho > 0.02) for (let i = 0; i < 2; i++) push(F.smoke, { x: bot[0], y: bot[1], z: 0, vx: B.vx - n[0] * rnd(20, 40), vy: B.vy - n[1] * rnd(20, 40), vz: rnd(-3, 3), life: rnd(2, 4), max: 4, s: B.w0 * 2, r: 0.9, g: 0.88, b: 0.86, a: 0.3 * rho, drag: 0.8, fade: true, grow: 3 }); }
    if (B.rcs > 0 && Math.random() < B.rcs * 0.5) { const q = radial(n[0], n[1], rnd(0, TAU2)); push(F.smoke, { x: top[0], y: top[1], z: 0, vx: B.vx + q[0] * 14, vy: B.vy + q[1] * 14, vz: q[2] * 14, life: 0.9, max: 0.9, s: B.w0 * 0.5, r: 1, g: 1, b: 1, a: 0.5, drag: 0.5, fade: true, grow: 3, vac: false }); }
    if (B.heat > 0.05) for (let i = 0; i < 3; i++) push(F.fire, { x: bot[0], y: bot[1], z: 0, vx: B.vx * 0.9 + rnd(-8, 8), vy: B.vy * 0.9 + rnd(-8, 8), vz: rnd(-8, 8), life: 0.4, max: 0.4, s: B.w0 * 1.6, r: 1, g: 0.45, b: 0.18, a: 0.35 * B.heat, drag: 2, fade: true, grow: 1.5 }); }

  /* ---------------- fenêtre incrustée ---------------- */
  const PIP = { el: null, sc: null, cam: null, model: null, key: '', vis: false, big: false, manual: null, camP: [0, 0, 0], fov: 30, glow: null, core: null, pts: null, dust: null, P: [], D: [], dustBurst: 0, mode: '', t: 0, over: null };
  function pipCSS() { if (document.querySelector('#css46')) return; const s = document.createElement('style'); s.id = 'css46';
    s.textContent = '#pip46{position:fixed;left:8px;top:32%;width:128px;height:184px;border-radius:12px;border:1px solid rgba(255,255,255,.35);box-shadow:0 6px 22px rgba(0,0,0,.45);z-index:30;pointer-events:auto;overflow:hidden;transition:all .35s ease}' +
      '#pip46.big{left:3%;top:11%;width:94%;height:58%}#pip46 .h{position:absolute;left:0;right:0;top:0;padding:4px 7px;font:700 9.5px/1.25 system-ui;color:#fff;background:linear-gradient(rgba(0,0,0,.6),transparent);letter-spacing:.04em;text-transform:uppercase;text-shadow:0 1px 2px #000}' +
      '#pip46.big .h{font-size:12px;padding:8px 12px}#pip46 .f{position:absolute;left:0;right:0;bottom:0;padding:3px 7px;font:600 9px/1.3 ui-monospace,monospace;color:#e8f1ff;background:linear-gradient(transparent,rgba(0,0,0,.6));text-shadow:0 1px 2px #000}#pip46.big .f{font-size:12px;padding:8px 12px}' +
      '#pip46 .x{position:absolute;right:3px;top:2px;width:22px;height:22px;border:0;border-radius:11px;background:rgba(0,0,0,.45);color:#fff;font-size:12px;line-height:22px;padding:0;text-align:center}#pip46 .rec{display:inline-block;width:6px;height:6px;border-radius:3px;background:#ff4a3a;margin-right:4px;animation:rec46 1s infinite}@keyframes rec46{50%{opacity:.2}}' +
      '.wx46g{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.wx46c{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:9px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:inherit}.wx46c.on{border-color:#6fb6ff;background:rgba(80,150,255,.18)}.wx46c .i{font-size:22px}.wx46c small{font-size:11px;line-height:1.25}.wx46p div{font-size:13px;margin:3px 0}';
    document.head.appendChild(s); }
  function pipEl() { if (PIP.el && PIP.el.isConnected) return PIP.el; pipCSS(); const d = document.createElement('div'); d.id = 'pip46'; d.innerHTML = '<div class="h"><span class="rec"></span><span class="t"></span></div><div class="f"></div><button class="x" aria-label="Fermer">✕</button>'; document.body.appendChild(d);
    d.onclick = e => { if (e.target.classList.contains('x')) { PIP.manual = 'off'; d.style.display = 'none'; e.stopPropagation(); return; } PIP.big = !d.classList.contains('big'); PIP.manual = PIP.big ? 'big' : 'small'; d.classList.toggle('big', PIP.big); };
    PIP.el = d; return d; }
  function canvasTex(draw, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h || w; draw(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function glowTex46() { return canvasTex((x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }, 64); }
  function padTex(barge) { return canvasTex((x, w) => { x.fillStyle = barge ? '#3a3d42' : '#7d7c78'; x.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const v = Math.random() * 40 - 20; x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 400})`; x.fillRect(Math.random() * w, Math.random() * w, 3, 3); }
      if (!barge) { x.strokeStyle = 'rgba(40,40,40,.45)'; x.lineWidth = 2; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * w / 8, 0); x.lineTo(i * w / 8, w); x.stroke(); x.beginPath(); x.moveTo(0, i * w / 8); x.lineTo(w, i * w / 8); x.stroke(); } }
      const c = w / 2; x.strokeStyle = barge ? '#f2c230' : '#ecebe4'; x.lineWidth = w * 0.028; x.beginPath(); x.arc(c, c, w * 0.34, 0, TAU2); x.stroke(); x.lineWidth = w * 0.02; x.beginPath(); x.arc(c, c, w * 0.12, 0, TAU2); x.stroke();
      x.lineWidth = w * 0.03; x.beginPath(); x.moveTo(c - w * 0.2, c - w * 0.2); x.lineTo(c + w * 0.2, c + w * 0.2); x.moveTo(c + w * 0.2, c - w * 0.2); x.lineTo(c - w * 0.2, c + w * 0.2); x.stroke();
      if (barge) { x.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 12; i++) x.fillRect(0, i * w / 12, w, 2); } }, 512); }
  // une scène par décor (zone, barge, tour) : on passe de l'une à l'autre sans tout reconstruire
  const PSC = {}, PKEYS = ['sc', 'cam', 'glow', 'heatS', 'core', 'pts', 'dust', 'ocean', 'model', 'key', 'tw48', 'gh48', 'arms48'], PAD2 = { px: 40, pz: 67 };
  const ENVS = {}, TOW = m => m === 'tower' || m === 'rtower', PFH = (h, k) => { const E = ENVS[PIP.mode]; return Math.exp(-Math.max(0, h) / 5600) * (E ? E.pf : 1) * (k || 1); }; // v50 : décors d'autres mondes
  function pipScene(mode) { if (PIP.sc && PIP.mode === mode) return PIP.sc; if (PIP.sc) { const o = PSC[PIP.mode] = PSC[PIP.mode] || {}; for (const k of PKEYS) o[k] = PIP[k]; } PIP.P.length = 0; PIP.D.length = 0;
    if (PSC[mode]) { Object.assign(PIP, PSC[mode]); PIP.mode = mode; return PIP.sc; }
    const sc = new T.Scene(); PIP.mode = mode; PIP.key = ''; PIP.model = null; PIP.ocean = null; PIP.tw48 = null; PIP.gh48 = null; PIP.arms48 = null;
    const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uZ: { value: new T.Color(0x1f5fc8) }, uH: { value: new T.Color(0xb9d8f2) }, uSun: { value: new T.Vector3(0.45, 0.55, 0.35).normalize() }, uDim: { value: 0 }, uHi: { value: 0 }, uN: { value: 0 }, uTw: { value: 0 } },
      vertexShader: LOGD + 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + 'uniform vec3 uZ,uH,uSun; uniform float uDim,uHi,uN,uTw; varying vec3 vD; float hS(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } void main(){ float e=clamp(vD.y,0.0,1.0); vec3 z=mix(uZ,vec3(0.01,0.02,0.06),uHi); vec3 c=mix(uH*(1.0-uHi*0.5),z,pow(e,0.42)); float s=max(dot(vD,uSun),0.0); c+=vec3(1.0,0.92,0.75)*pow(s,300.0)*3.0+vec3(1.0,0.82,0.6)*pow(s,7.0)*0.22; if(vD.y<0.0) c=uH*0.75; c=mix(c,vec3(0.52,0.55,0.6)*(0.55+0.45*e),uDim);\n if(uN>0.001){ vec3 nc=vec3(0.010,0.017,0.040)*(1.0+1.8*(1.0-e))+vec3(1.0,0.42,0.16)*exp(-e*7.0)*uTw*0.5; vec3 gq=floor(vD*170.0); float st=step(0.9972,hS(gq))*step(0.02,vD.y)*(1.0-uDim); vec3 fq=fract(vD*170.0)-0.5; nc+=vec3(0.9,0.95,1.0)*st*smoothstep(0.45,0.0,length(fq)); if(vD.y<0.0) nc=vec3(0.010,0.017,0.040); c=mix(c,nc,uN); } gl_FragColor=vec4(c,1.0);\n#include <logdepthbuf_fragment>\n}' });
    const sky = new T.Mesh(new T.SphereGeometry(250000, 32, 16), skyM); sky.frustumCulled = false; sky.renderOrder = -1; sc.add(sky); sc.userData.sky = skyM;
    const hemi = new T.HemisphereLight(0xdfefff, 0x4d5640, 0.8); sc.add(hemi); const sun = new T.DirectionalLight(0xfff4e6, 2.3); sun.position.set(45, 55, 35); sc.add(sun); const amb = new T.AmbientLight(0xffffff, 0.12); sc.add(amb);
    const fireL = new T.PointLight(0xffa255, 0, 900, 1.6), padL = new T.PointLight(0xe6efff, 0, 190, 1.2); padL.position.set(-20, 48, 40); sc.add(fireL, padL); sc.userData.L = { hemi, sun, amb, fireL, padL };
    sc.fog = new T.Fog(0xb9d8f2, 9000, 90000);
    if (ENVS[mode]) { PIP.sc = sc; ENVS[mode].build(sc, PIP); }
    else if (mode !== 'barge') { const gM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }); gM.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vWp46;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp46=(modelMatrix*vec4(transformed,1.0)).xyz;');
        sh.fragmentShader = 'varying vec3 vWp46;\n' + NOISE + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 w=vWp46.xz; float n=fbm46(w/1100.0), m=fbm46(w/130.0+7.0), f=fbm46(w/14.0); float dist=length(cameraPosition-vWp46); vec3 g=mix(vec3(0.085,0.135,0.040),vec3(0.165,0.205,0.065),m); g=mix(g,vec3(0.30,0.245,0.135),smoothstep(0.52,0.72,n)*0.75); g=mix(g,vec3(0.030,0.062,0.022),smoothstep(0.56,0.64,fbm46(w/420.0+3.0)+0.10*(m-0.5))*0.85); g*=0.78+0.44*mix(f,0.5,smoothstep(300.0,2500.0,dist)); float co=w.x-1500.0-900.0*(fbm46(vec2(w.y/2600.0,4.0))-0.5)-120.0*(m-0.5); g=mix(g,vec3(0.46,0.38,0.24),smoothstep(-90.0,-20.0,co)); g=mix(g,mix(vec3(0.03,0.16,0.19),vec3(0.008,0.045,0.095),smoothstep(0.0,900.0,co)),smoothstep(-6.0,6.0,co)); float rd=min(abs(w.x+60.0),abs(w.y+430.0+w.x*0.18)); if(co<-60.0) g=mix(g,vec3(0.13,0.125,0.12),(1.0-smoothstep(5.0,9.0,rd)));diffuseColor.rgb=g*0.82; }'); };
      gM.depthWrite = false; const gr = new T.Mesh(new T.PlaneGeometry(300000, 300000), gM); gr.renderOrder = -0.5; gr.rotation.x = -Math.PI / 2; sc.add(gr); // dessiné en premier : ce plan immense ne doit jamais masquer la dalle ni les pieds
      const pad = new T.Mesh(new T.PlaneGeometry(110, 110), new T.MeshStandardMaterial({ map: padTex(false), color: 0x6e6e6a, roughness: 0.9 })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.06; if (mode === 'rtls') { sc.add(pad); const p2 = pad.clone(); p2.position.set(PAD2.px, 0.06, PAD2.pz); p2.scale.setScalar(0.5); pad.scale.setScalar(PIP.pair ? 0.5 : 1); sc.userData.pads = [pad, p2]; }
      const road = new T.Mesh(new T.PlaneGeometry(9, 1600), new T.MeshStandardMaterial({ color: 0x4a4a48, roughness: 0.95 })); road.rotation.x = -Math.PI / 2; road.position.set(-60, 0.04, -800); sc.add(road);
      const BM = new T.MeshStandardMaterial({ color: 0x858580, roughness: 0.8 }), RM = new T.MeshStandardMaterial({ color: 0xb2452f, roughness: 0.7 });
      for (const [x, z, w, h, d] of [[-260, -380, 60, 28, 40], [-190, -420, 30, 14, 30], [420, -900, 40, 18, 60]]) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), BM); m.position.set(x, h / 2, z); sc.add(m); }
      const tw = new T.Mesh(new T.BoxGeometry(8, 90, 8), RM); tw.position.set(-1400 * Math.sign(1), 45, -300); sc.add(tw); }
    else { const oM = new T.MeshStandardMaterial({ color: 0x0c3a62, roughness: 0.22, metalness: 0.15 }); oM.userData.u = { uT: { value: 0 } }; oM.onBeforeCompile = sh => { sh.uniforms.uT = oM.userData.u.uT; sh.vertexShader = 'varying vec3 vWp46;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp46=(modelMatrix*vec4(transformed,1.0)).xyz;');
        sh.fragmentShader = 'uniform float uT; varying vec3 vWp46;\n' + NOISE + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 w=vWp46.xz; float n=fbm46(w/1900.0+uT*0.004), m=fbm46(w/vec2(170.0,60.0)+uT*0.03), d=length(cameraPosition-vWp46); diffuseColor.rgb*=0.62+0.75*n+0.35*(m-0.5); float wc=smoothstep(0.70,0.78,fbm46(w/vec2(26.0,9.0)+vec2(uT*0.10,0.0))+0.10*(n-0.5)); diffuseColor.rgb+=vec3(0.30,0.34,0.36)*wc*(1.0-smoothstep(500.0,3200.0,d)); }').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 p=vWp46.xz; float a=sin(p.x*0.045+uT*1.1)*0.5+sin(p.y*0.06+p.x*0.02+uT*1.4)*0.35+sin((p.x+p.y)*0.13+uT*2.3)*0.15; vec3 pert=vec3(cos(p.x*0.045+uT*1.1)*0.09+cos((p.x+p.y)*0.13+uT*2.3)*0.06,0.0,cos(p.y*0.06+uT*1.4)*0.08); normal=normalize(normal+(viewMatrix*vec4(pert,0.0)).xyz*0.9*(1.0-smoothstep(400.0,2600.0,length(cameraPosition-vWp46)))); }'); };
      PIP.ocean = oM; const sea = new T.Mesh(new T.PlaneGeometry(300000, 300000), oM); sea.rotation.x = -Math.PI / 2; sc.add(sea);
      const bg = new T.Group(), HM = new T.MeshStandardMaterial({ color: 0x2d3137, roughness: 0.75, metalness: 0.2 }), hull = new T.Mesh(new T.BoxGeometry(92, 7, 52), HM); hull.position.y = 0.5; bg.add(hull);
      const deck = new T.Mesh(new T.PlaneGeometry(88, 48), new T.MeshStandardMaterial({ map: padTex(true), color: 0xb4b4b0, roughness: 0.85 })); deck.rotation.x = -Math.PI / 2; deck.position.y = 4.06; bg.add(deck);
      for (const x of [-48, 48]) { const w = new T.Mesh(new T.BoxGeometry(5, 10, 52), HM); w.position.set(x, 6, 0); bg.add(w); }
      const foam = new T.Mesh(new T.RingGeometry(50, 75, 48), new T.MeshBasicMaterial({ color: 0xdfeef7, transparent: true, opacity: 0.18, depthWrite: false })); foam.rotation.x = -Math.PI / 2; foam.position.y = 0.2; bg.add(foam); sc.add(bg);
      const tug = new T.Mesh(new T.BoxGeometry(30, 8, 9), new T.MeshStandardMaterial({ color: 0xd8d6cf })); tug.position.set(-700, 3, -900); sc.add(tug); }
    if (FX46.SCN[mode]) try { FX46.SCN[mode](sc, PIP); } catch (e) { console.error(e); }
    // panache, lueur, particules
    const gt = glowTex46(); PIP.glow = new T.Sprite(new T.SpriteMaterial({ map: gt, color: 0xffb070, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); PIP.glow.renderOrder = 6; sc.add(PIP.glow);
    PIP.heatS = new T.Sprite(new T.SpriteMaterial({ map: gt, color: 0xff6a2a, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); PIP.heatS.renderOrder = 6; sc.add(PIP.heatS);
    // panache : langue de feu effilée dans l'air, cloche large dans le vide ; cœur clair, losanges de choc, scintillement
    const coreG = new T.CylinderGeometry(1, 1, 1, 28, 22, true); coreG.translate(0, -0.5, 0);
    PIP.core = new T.Mesh(coreG, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide, uniforms: { uC: { value: new T.Color(1, 0.7, 0.35) }, uA: { value: 1 }, uV: { value: 0 }, uT: { value: 0 }, uK: { value: 30 } },
      vertexShader: LOGD + 'uniform float uV,uT; varying float vY; varying vec3 vN; varying vec3 vV; varying vec2 vQ; void main(){ vY=-position.y; float r=mix(0.44*(1.0+0.55*sin(min(vY*3.0,1.0)*1.5708))*(1.0-0.80*vY*vY),0.36+1.25*pow(vY,0.65),uV); vec3 p=vec3(position.x*r,position.y,position.z*r); p.xz+=0.05*vY*vec2(sin(uT*31.0+vY*9.0),cos(uT*27.0+vY*8.0))*(1.0-uV); vQ=vec2(atan(position.z,position.x),vY); vN=normalize(normalMatrix*vec3(normal.x,0.0,normal.z)); vec4 mv=modelViewMatrix*vec4(p,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + 'uniform vec3 uC; uniform float uA,uV,uT,uK; varying float vY; varying vec3 vN; varying vec3 vV; varying vec2 vQ; void main(){ float q=abs(dot(normalize(vN),normalize(vV))); float f=pow(q,mix(1.5,2.1,uV)); float n=0.5+0.5*sin(vQ.x*4.0+uT*23.0-vY*26.0)*sin(vQ.x*7.0-uT*31.0-vY*17.0+uT*40.0); float a=f*pow(max(0.0,1.0-vY),mix(0.85,1.9,uV))*(0.72+0.28*n)*uA*mix(1.05,0.62,uV); float hot=exp(-vY*mix(5.5,9.0,uV))*pow(q,2.2); float d=pow(0.5+0.5*cos(vY*uK),9.0)*exp(-vY*3.2)*pow(q,3.0)*(1.0-uV)*smoothstep(0.02,0.09,vY); vec3 c=mix(uC*vec3(1.0,0.86,0.72),uC*vec3(1.0,0.46,0.20),clamp(vY*1.35,0.0,1.0)); c=mix(c,vec3(0.80,0.86,1.0),hot*0.85); c=mix(c,vec3(0.45,0.62,1.0),uV*0.55); c=c*(1.0+1.2*hot)+vec3(1.0,0.90,0.74)*d*1.6; gl_FragColor=vec4(c*a*1.25,a*mix(0.85,0.35,uV));\n#include <logdepthbuf_fragment>\n}' }));
    PIP.core.frustumCulled = false; PIP.core.renderOrder = 5; sc.add(PIP.core);
    const mkPts = (N, add) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(N * 4), 4)); g.setAttribute('size', new T.BufferAttribute(new Float32Array(N), 1));
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { uS: { value: 300 } },
        vertexShader: LOGD + 'attribute vec4 color; attribute float size; uniform float uS; varying vec4 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(size*uS/max(-mv.z,0.1),0.0,220.0); gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
        fragmentShader: LOGF + 'varying vec4 vC; void main(){ vec2 q=gl_PointCoord-0.5; float d=dot(q,q); if(d>0.25) discard; float a=vC.a*(1.0-d*4.0); gl_FragColor=vec4(vC.rgb,a);\n#include <logdepthbuf_fragment>\n}' });
      const p = new T.Points(g, m); p.frustumCulled = false; return p; };
    PIP.pts = mkPts(420, true); PIP.pts.renderOrder = 6; sc.add(PIP.pts); PIP.dust = mkPts(520, false); PIP.dust.renderOrder = 4; sc.add(PIP.dust);
    PIP.cam = new T.PerspectiveCamera(30, 1, 0.5, 400000); PIP.sc = sc; return sc; }
  function pipModel(S, K) { const key = S.key; if (K.model && K.key === key) return K.model; if (K.model) PIP.sc.remove(K.model); const o = GFX.buildVessel(S.parts, { noFx: true }); let fins; if (S.noFin) { fins = new T.Group(); fins.userData.set = () => { }; o.userData.pins48 = 1; } else fins = finGroup(S.w0 * 0.92);
    fins.position.y = -finY(S.parts); o.userData.inner.add(fins); o.userData.fins46 = fins; if (K.ghost) { o.traverse(m => { if (m.isMesh) { m.material = K.ghost; m.castShadow = m.receiveShadow = false; m.renderOrder = 3; } }); } PIP.sc.add(o); K.model = o; K.key = key; return o; }
  // un second booster (ou un fantôme) a son propre modèle et son propre panache
  function slot48() { const q = { model: null, key: '', glow: PIP.glow.clone(), heatS: PIP.heatS.clone(), core: PIP.core.clone() }; for (const k of ['glow', 'heatS', 'core']) { q[k].material = PIP[k].material.clone(); PIP.sc.add(q[k]); } return q; }
  function hide48(K) { if (!K) return; if (K.model) K.model.visible = false; for (const k of ['glow', 'heatS', 'core']) if (K[k]) K[k].visible = false; }
  // état à afficher : BST en direct, ou une source imposée (replay)
  function liveState() { const B = BST; if (!B || B.ph === 'done' && (B.doneT || 0) > 5) return null; const s = stateOf(B), w = B.twin; if (w && BL.includes(w) && !w.crashed) s.twin = stateOf(w); return s; }
  const hcT = (mode, H) => TOW(mode) && window.CATCH48 ? CATCH48.hc({ H }) : 0; // à la tour, le booster finit suspendu aux bras, tuyères au-dessus du sol
  function stateOf(B) { const L = bLocal(B), n = [Math.cos(B.a), Math.sin(B.a)];
    return { key: 'b' + B.id, bid: B.id, px: B.px, pz: B.pz, side: B.side, arm: B.arm, parts: B.parts, mode: B.mode, s: L.s, h: L.h + B.comB + hcT(B.mode, B.H), vh: L.vh, vv: L.vv, nx: n[0] * L.ex + n[1] * L.ey, ny: n[0] * L.ux + n[1] * L.uy, thr: B.thr, fins: B.fins, legs: B.legs, heat: B.heat, ph: B.ph, comT: B.comT, comB: B.comB, H: B.H, w0: B.w0, prop: B.prop, tp: B.tp, rcs: B.rcs }; }
  function pipEmit(S, dt, bot, ax) { const z0 = S.pz || 0, E5 = ENVS[PIP.mode], wet = !E5 && PIP.mode !== 'rtls'; const P = PIP.P, D = PIP.D, pf = PFH(S.h), wide = 1 + 3.5 * (1 - pf), col = S.prop === 'LH' ? [0.75, 0.85, 1] : [1, 0.62, 0.3];
    if (S.thr > 0.02) { const n = Math.ceil(S.thr * 90 * dt * 4); for (let i = 0; i < n && P.length < 420; i++) { const a = rnd(0, TAU2), sp = rnd(60, 160) * (0.6 + 0.4 * wide), spr = rnd(0, 0.18) * wide; const dx = -ax[0] * sp + Math.cos(a) * sp * spr * -ax[1], dy = -ax[1] * sp + Math.cos(a) * sp * spr * ax[0], dz = Math.sin(a) * sp * spr;
        P.push({ x: bot[0], y: bot[1], z: z0, vx: S.vh + dx, vy: S.vv + dy, vz: dz, life: rnd(0.2, 0.45), max: 0.45, s: S.w0 * rnd(0.7, 1.2) * Math.min(wide, 3) * (PIP.force ? 0.7 : 1), c: col, a: PIP.force ? 0.05 : 0.3 }); } }
    if (S.ship && S.rcs) { const sg = Math.sign(S.rcs); if (Math.random() < 0.7) for (const k of [0.16, 0.9]) { const q = S.H * k; D.push({ x: bot[0] + ax[0] * q - sg * S.w0 * 0.55, y: bot[1] + ax[1] * q, z: z0 + rnd(-0.2, 0.2), vx: S.vh - sg * rnd(14, 24), vy: S.vv + rnd(-1.5, 1.5), vz: rnd(-2, 2), life: 0.5, max: 0.5, s: S.w0 * 0.22, c: [0.82, 0.85, 0.9], a: 0.2, g: 4 }); } }
    else if (S.rcs > 0 && Math.random() < S.rcs) { const top = [bot[0] + ax[0] * S.H, bot[1] + ax[1] * S.H], a = rnd(0, TAU2); for (let i = 0; i < 4; i++) D.push({ x: top[0], y: top[1], z: z0, vx: Math.cos(a) * 15, vy: rnd(-2, 2), vz: Math.sin(a) * 15, life: 0.9, max: 0.9, s: S.w0 * 0.8, c: [1, 1, 1], a: 0.6, g: 3 }); }
    // au ras du sol : le jet s'écrase et soulève poussière / vapeur
    const gh = bot[1]; if (S.thr > 0.05 && gh < 60 && !(E5 && E5.noDust)) { const k = (1 - gh / 60) * S.thr, n = Math.ceil(k * 14 * dt * 4); for (let i = 0; i < n && D.length < 520; i++) { const a = rnd(0, TAU2), sp = rnd(15, 55) * (0.5 + k); D.push({ x: bot[0] + Math.cos(a) * 2, y: PIP.mode === 'barge' ? 4.6 : 0.5, z: z0 + Math.sin(a) * 2, vx: Math.cos(a) * sp, vy: rnd(1, 7), vz: Math.sin(a) * sp, life: rnd(2, 4), max: 4, s: rnd(4, 9), c: E5 ? E5.dust : PIP.mode === 'tower' ? [0.56, 0.58, 0.62] : wet ? [0.92, 0.94, 0.97] : [0.78, 0.72, 0.62], a: E5 ? E5.da : PIP.mode === 'tower' ? 0.06 : 0.17, g: E5 && E5.vac ? 0.8 : 2.5 }); } }
    if (PIP.dustBurst > 0) { for (let i = 0; i < 30 && D.length < 520; i++) { const a = rnd(0, TAU2), sp = rnd(5, 24); D.push({ x: bot[0], y: PIP.mode === 'barge' ? 4.6 : 0.5, z: z0, vx: Math.cos(a) * sp, vy: rnd(1, 5), vz: Math.sin(a) * sp, life: rnd(4, 8), max: 8, s: rnd(5, 11), c: E5 ? E5.dust : wet ? [0.93, 0.95, 0.97] : [0.82, 0.78, 0.7], a: 0.22, g: 3.5 }); } PIP.dustBurst = 0; } }
  function pipStep(list, dt, ps, add) { const g = ps.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, sz = g.attributes.size.array; let n = 0;
    for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.life -= dt; if (p.life <= 0) { list.splice(i, 1); continue; } const Ev = ENVS[PIP.mode], k = Ev && Ev.vac ? 1 : Math.exp(-dt * (add ? 2.2 : 0.9)); if (Ev && Ev.vac && !add) p.vy -= (Ev.g || 0) * dt; p.vx *= k; p.vy *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (!add && p.y < 0.3 && !(Ev && Ev.noDust)) { p.y = 0.3; p.vy = Math.abs(p.vy) * 0.2; } }
    for (const p of list) { const a = p.life / p.max; pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z; col[n * 4] = p.c[0]; col[n * 4 + 1] = p.c[1]; col[n * 4 + 2] = p.c[2]; col[n * 4 + 3] = (p.a || 0.5) * (add ? a : Math.min(1, a * 2)); sz[n] = p.s * (1 + (1 - a) * (p.g || 1.2)); n++; }
    g.setDrawRange(0, n); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true; }
  const mix46 = (a, b, k) => a + (b - a) * k;
  function drawB(S, K, o, dt, deck) { const bx = S.s + (S.px || 0), by = S.h + deck, z = S.pz || 0, ang = Math.atan2(S.ny, S.nx); o.position.set(bx, by, z); o.rotation.set(0, 0, ang - Math.PI / 2); o.userData.inner.position.y = o.userData.gm.comT; o.userData.fins46.userData.set(S.fins); legRigs(o, S.legs); if (S.set) S.set(o);
    const ax = [S.nx, S.ny], bot = [bx - ax[0] * S.comB, by - ax[1] * S.comB], pf = PFH(by), wide = 1 + 3.5 * (1 - pf);
    const c = K.core; c.visible = S.thr > 0.02; if (c.visible) { c.position.set(bot[0], bot[1], z); c.rotation.set(0, 0, ang - Math.PI / 2); const L = S.w0 * (7.5 + 4 * (1 - pf)) * (0.45 + 0.55 * S.thr), Rw = S.w0 * (1.02 + 1.9 * (1 - pf)); c.scale.set(Rw, L, Rw); { const u = c.material.uniforms; u.uV.value = Math.pow(1 - pf, 1.5); u.uT.value = PIP.t; u.uK.value = 22 + 26 * (1 - S.thr); } c.material.uniforms.uA.value = 0.35 + 0.65 * S.thr; c.material.uniforms.uC.value.setRGB(S.prop === 'LH' ? 0.6 : 1, S.prop === 'LH' ? 0.75 : 0.62, S.prop === 'LH' ? 1 : 0.3); }
    K.glow.visible = S.thr > 0.02; if (K.glow.visible) { K.glow.position.set(bot[0] - ax[0] * S.w0, bot[1] - ax[1] * S.w0, z); K.glow.scale.setScalar(S.w0 * (5 + 10 * (1 - pf)) * (0.6 + 0.4 * S.thr)); K.glow.material.opacity = (PIP.force ? 0.2 : 0.85) * S.thr; }
    K.heatS.visible = S.heat > 0.001; K.heatS.material.opacity = cl01(S.heat) * 0.9; K.heatS.position.set(bot[0], bot[1], z); K.heatS.scale.setScalar(S.w0 * (3 + 4 * S.heat)); return { bx, by, ang, ax, bot, pf }; }
  function pipRender(dtReal) { const src = PIP.over ? PIP.over() : (PIP.ext && PIP.ext()) || liveState(); const el = PIP.el && PIP.el.isConnected ? PIP.el : null;
    const want = !!src && !PIP.skip && (PIP.force || inFlight() && !RT.map) && (!!PIP.over || (UI.pip46 !== false && PIP.manual !== 'off'));
    if (!want) { if (el) el.style.display = 'none'; PIP.vis = false; return; }
    const d = pipEl(); d.style.display = ''; PIP.vis = true; const big = PIP.over ? true : PIP.manual === 'big' ? true : PIP.manual === 'small' ? false : (typeof FX45 !== 'undefined' && FX45.CAM && FX45.CAM.mode === 'auto' && (src.ph === 'land' || (src.ph === 'down' && src.tp < 5)));
    if (d.classList.contains('big') !== big) d.classList.toggle('big', big); PIP.big = big;
    const sc = pipScene(src.mode), o = pipModel(src, PIP), dt = Math.min(0.05, dtReal); PIP.t += dt; if (PIP.ocean) PIP.ocean.userData.u.uT.value = PIP.t;
    // booster, son jumeau et le fantôme d'une autre tentative
    const deck = src.mode === 'barge' ? 4.06 : 0, D0 = drawB(src, PIP, o, dt, deck), { bx, by, ax, bot } = D0, oz = src.pz || 0, ang = D0.ang, pf = D0.pf; void ang; void pf; pipEmit(src, dt, bot, ax);
    const tw = src.twin; let D1 = null; if (tw) { const K = PIP.tw48 || (PIP.tw48 = slot48()); const m = pipModel(tw, K); m.visible = true; D1 = drawB(tw, K, m, dt, deck); pipEmit(tw, dt, D1.bot, D1.ax); } else hide48(PIP.tw48);
    const gh = PIP.ghostSrc ? PIP.ghostSrc() : null; if (gh) { const K = PIP.gh48 || (PIP.gh48 = Object.assign(slot48(), { ghost: new T.MeshBasicMaterial({ color: 0x3fb4ff, transparent: true, opacity: 0.42, depthWrite: true, fog: false }) })); const m = pipModel(gh, K); m.visible = true; drawB(gh, K, m, dt, deck); K.glow.visible = K.heatS.visible = false; if (K.core.visible) { K.core.material.uniforms.uA.value *= 0.3; K.core.material.uniforms.uC.value.setRGB(0.4, 0.8, 1); } } else hide48(PIP.gh48);
    pipStep(PIP.P, dt, PIP.pts, true); pipStep(PIP.D, dt, PIP.dust, false); if (sc.userData.pads) sc.userData.pads[0].scale.setScalar(tw || src.px || oz || PIP.pair ? 0.5 : 1); if (PIP.arms48) PIP.arms48(src, PIP.t, dt);
    // caméra : téléobjectif au sol (zone d'atterrissage), navire, pont de la barge, ou pied de la tour
    const drone = src.ph === 'down' || src.ph === 'done', dist2 = D1 ? Math.hypot(D1.bx - bx, D1.by - by, (tw.pz || 0) - oz) : 0, pair = !!D1 && dist2 < 420 && !(drone && tw.ph === 'done'); let cp;
    if (TOW(src.mode)) cp = by > 700 ? [820, 30, 1150] : [34, 9, 46]; else if (pair && (drone || by < 900)) cp = [-26, 7, -27]; else if (drone) cp = src.mode === 'rtls' ? [-52 + bx, 22, 40 + oz] : [-34, 15, 26]; else if (src.mode === 'rtls') cp = [-1500, 26, 900]; else cp = by > 1500 ? [-650, 16, 720] : [-46, 10, 24];
    const j = Math.sin(PIP.t * 1.7) * 0.12 + Math.sin(PIP.t * 4.3) * 0.04; PIP.camP = cp; const cam = PIP.cam; cam.position.set(cp[0] + j, cp[1] + j * 0.5, cp[2]);
    const mid = [bx + ax[0] * (src.comT - src.comB) * 0.5, by + ax[1] * (src.comT - src.comB) * 0.5, oz]; if (pair) { mid[0] = (mid[0] + D1.bx) / 2; mid[1] = (mid[1] + D1.by) / 2; mid[2] = (oz + (tw.pz || 0)) / 2; } const dist = Math.hypot(mid[0] - cp[0], mid[1] - cp[1], mid[2] - cp[2]), asp = (d.clientWidth || 128) / (d.clientHeight || 184);
    let frame = drone ? src.H * 2.6 : src.H * (src.thr > 0.05 && by > 300 ? 4.2 : 3.4) * (src.mode === 'barge' && by < 1500 ? 2.2 : 1), look = drone ? [mid[0], src.H * 0.42, mid[2]] : [mid[0], Math.max(mid[1] - (src.thr > 0.05 && by > 60 ? src.H * 0.45 : 0), frame * 0.34), mid[2]];
    if (TOW(src.mode) && by < 700) { const lowH = Math.min(mid[1], 13); frame = Math.max(33, (mid[1] - 8) * 1.25); look = [-3, by < 90 ? mix46(lowH, mid[1], 0.55) : mid[1] * 0.62, 0]; }
    if (pair) { if (by < 900 || drone) { frame = Math.max(44, by * 1.5) * Math.max(1, 0.72 / asp); look = [14, Math.max(6, by * 0.56), 30]; } else frame = Math.max(frame, dist2 * 1.45 / Math.min(1, asp)); } PIP.look = look;
    cam.lookAt(PIP.look[0], PIP.look[1], PIP.look[2]); const fov = cl(2 * Math.atan(frame / 2 / dist) * 180 / Math.PI, 0.05, pair || TOW(src.mode) ? 74 : 62); PIP.fov += (fov - PIP.fov) * Math.min(1, dt * 3); if (PIP.fov > fov * 3 || fov > PIP.fov * 3 || PIP.wasDrone !== drone && !pair && src.mode !== 'tower') PIP.fov = fov; PIP.wasDrone = drone; cam.fov = PIP.fov; if (PIP.camOver) PIP.camOver(cam, src, dt);
    PIP.pts.material.uniforms.uS.value = PIP.dust.material.uniforms.uS.value = (d.clientHeight || 184) * 0.6 / Math.tan(cam.fov * Math.PI / 360) * (window.devicePixelRatio || 1) * 0.5;
    const sk = sc.userData.sky.uniforms; sk.uHi.value = cl01((by - 20000) / 50000) * 0; const wk = wxKey(), W = wk && WXK[wk]; sk.uDim.value = W ? (W.dark || 0) * 0.9 : 0; sc.fog.color.set(W && W.dark > 0.3 ? 0x9aa2aa : 0xb9d8f2);
    // nuit : même heure que le vol (ou que le défi)
    { const N = PIP.night != null ? { n: PIP.night, sunlit: 1 - PIP.night, sh: PIP.tw ? -0.13 : -0.8 } : window.FX47 ? FX47.N : { n: 0, sunlit: 1, sh: 1 }, n = cl01(N.n), L = sc.userData.L, su = cl01(1 - n + (by > 9000 ? n * cl01(N.sunlit) * 0.8 : 0)); sk.uN.value = n; sk.uTw.value = n * cl01(1 - Math.abs(N.sh + 0.1) / 0.2); L.hemi.intensity = 0.8 * (1 - 0.86 * n); L.amb.intensity = 0.12 * (1 - 0.5 * n); L.sun.intensity = (TOW(src.mode) ? 1.45 : 2.3) * su * (1 - 0.8 * sk.uDim.value); L.padL.intensity = 1.5 * n; L.fireL.position.set(bot[0] - ax[0] * 4, bot[1] - ax[1] * 4, oz); L.fireL.intensity = src.thr * (0.35 + 1.5 * n);
      sc.fog.color.convertSRGBToLinear(); if (n > 0) { const tw = sk.uTw.value; sc.fog.color.multiplyScalar(1 - 0.97 * n); sc.fog.color.r += 0.30 * tw; sc.fog.color.g += 0.13 * tw; sc.fog.color.b += 0.07 * tw; } if (ENVS[src.mode]) { sk.uDim.value = 0; ENVS[src.mode].frame(sc, src, sk, n, PIP, by, dt); } }
    // libellés
    const txt = src.txt || (src.side ? (src.twin ? 'Boosters latéraux · retour au site' : 'Booster ' + (src.side < 0 ? 'gauche' : 'droit') + ' · retour au site') : TOW(src.mode) ? '1er étage · tour d\'attrapage' : src.mode === 'rtls' ? '1er étage · retour au site' : '1er étage · barge') + ' — ' + (TOW(src.mode) && src.ph === 'down' ? 'Attrapé ✔' : PH_TXT[src.ph] || ''); const hb = Math.max(0, src.h - src.comB * Math.abs(src.ny) - hcT(src.mode, src.H)), ht = d.querySelector('.t'); if (ht.textContent !== txt) ht.textContent = txt;
    const ft = d.querySelector('.f'), sp = Math.hypot(src.vh, src.vv), ftx = (hb > 1000 ? (hb / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(hb) + ' m') + ' · ' + Math.round(sp) + ' m/s' + (src.thr > 0.05 ? ' · 🔥' : ''); if (ft.textContent !== ftx) ft.textContent = ftx;
    // rendu dans le rectangle de la fenêtre (même contexte WebGL, après l'image principale)
    const R = GFX.R, cv = R.domElement, cr = cv.getBoundingClientRect(), rr = d.getBoundingClientRect(), x = rr.left - cr.left, y = cr.bottom - rr.bottom, w = rr.width, h = rr.height; if (w < 8 || h < 8) return;
    cam.aspect = w / h; cam.updateProjectionMatrix(); if ((PIP.pp || d.classList.contains('full')) && GFX.ppWrap) { GFX.ppWrap('pip', () => { const a0 = R.autoClear; R.autoClear = false; R.clear(); R.render(sc, cam); R.autoClear = a0; }); return; }
    const ac = R.autoClear, prevT = R.getRenderTarget(); R.setRenderTarget(null); R.autoClear = false; R.setScissorTest(true); R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.clear(true, true, false);
    try { R.render(sc, cam); } finally { const s = new T.Vector2(); R.getSize(s); R.setViewport(0, 0, s.x, s.y); R.setScissor(0, 0, s.x, s.y); R.setScissorTest(false); R.autoClear = ac; R.setRenderTarget(prevT); } }

  /* ======================================================================
     branchements
     ====================================================================== */
  try { const _dc = decouple; decouple = function (v) { const n0 = RT.debris.length, q0 = (G.recovQ || []).length; const r = _dc.apply(this, arguments);
      try { if (v && v.body === 'terra' && RT.debris.length > n0 && (G.recovQ || []).length > q0) { const d = RT.debris[RT.debris.length - 1], q = G.recovQ[G.recovQ.length - 1], st = engStats(d.parts);
          if (q.how === 'dans les bras de la tour') bStart(d, v, q.how, { mode: 'tower' }); else if (st.legs && st.T > 0 && (q.how === 'au moteur' || q.how === 'sur la barge')) bStart(d, v, q.how); } } catch (e) { console.error(e); } return r; }; } catch (e) { }
  try { const _sd = stepDebris; stepDebris = function (dt) { const K = BL.filter(B => RT.debris.includes(B.d)); for (const B of K) RT.debris.splice(RT.debris.indexOf(B.d), 1); try { return _sd.apply(this, arguments); } finally { for (const B of K) if (BL.includes(B)) RT.debris.push(B.d); } }; } catch (e) { }
  try { const _ff = flightFrame; flightFrame = function (dt) { const r = _ff.apply(this, arguments); try { bUpdate(dt); } catch (e) { console.error(e); } return r; }; } catch (e) { }
  try { const _rf = GFX.renderFlight; GFX.renderFlight = function (dt) { const r = _rf.apply(this, arguments); try { pipRender(dt || 0.016); } catch (e) { console.error(e); } return r; }; } catch (e) { }
  const prev = GFX.extra;
  GFX.extra = function (F, act, b, t, dt) {
    if (prev) prev.apply(this, arguments);
    try { EM.dt = Math.min(dt * Math.min(WARPS[RT.warp], 4), 0.2); EM.pf = RT.pf || 0; const pdt = EM.dt;
      wxStep(F, act, b, dt, pdt); if (RT.warp <= PHYS_MAX) { frostStep(F, act, b, dt, pdt); bScene(F, act, dt); }
    } catch (e) { console.error(e); } };
  // bouton météo (sur la rampe) + carte d'options
  function wxBtn() { const side = document.querySelector('#sideBtns'); if (!side) return; let b = document.querySelector('#bWx46'); if (!b) { b = document.createElement('button'); b.id = 'bWx46'; b.textContent = '🌦'; b.setAttribute('aria-label', 'Météo'); b.onclick = () => wxSheet(); side.appendChild(b); }
    const v = typeof activeV === 'function' && activeV(); b.style.display = v && inFlight() && v.body === 'terra' && v.landed && wxLocal(v) > 0 ? '' : 'none'; }
  setInterval(() => { try { if (typeof G !== 'undefined' && G) wxBtn(); } catch (e) { } }, 1000);
  try { const _po = panelOptions; panelOptions = function () { _po.apply(this, arguments); try { const B = document.querySelector('#pBody'); if (!B) return; const d = document.createElement('div'); d.className = 'card'; const k = wxKey();
      const row = (id, t, sub, on) => `<div class="row" style="margin-top:6px"><div class="grow"><b>${t}</b><div class="muted" style="font-size:12px">${sub}</div></div><div class="seg" id="${id}"><button data-v="1" class="${on ? 'on' : ''}">Oui</button><button data-v="0" class="${on ? '' : 'on'}">Non</button></div></div>`;
      d.innerHTML = '<h3>🌦 Météo, givre et boosters</h3>' + `<div class="row" style="margin-top:6px"><div class="grow"><b>Météo du lancement</b><div class="muted" style="font-size:12px">${k ? WXK[k].ic + ' ' + WXK[k].n + ' — ' + WXK[k].d : 'Aucune (rendu habituel, sans vent).'}</div></div><button id="o46w" class="btn">Choisir</button></div>` +
        row('o46p', 'Fenêtre du booster', 'Petite vue incrustée du premier étage qui revient se poser (touche pour l\'agrandir).', UI.pip46 !== false) + row('o46f', 'Givre des réservoirs', 'Givre, dégazage et plaques de glace sur les réservoirs cryogéniques.', UI.frost46 !== false);
      B.appendChild(d); d.querySelector('#o46w').onclick = () => wxSheet(); for (const [id, kk] of [['o46p', 'pip46'], ['o46f', 'frost46']]) d.querySelectorAll('#' + id + ' button').forEach(bt => bt.onclick = () => { UI[kk] = bt.dataset.v === '1'; uiSave(); panelOptions(); }); } catch (e) { } }; } catch (e) { }

  window.FX46 = { ENVS, TOW, NOISE, LOGD, LOGF, glowTex46, canvasTex, padTex, BL, get BST() { return BST; }, set BST(x) { BST = x; if (x && !BL.includes(x)) BL.push(x); }, SCN: {}, stateOf, PAD2, finGroup, finY, pipRender, pipEl, touchFx, engStats, bEvent, rnd, bUpdate, step: bStep, PIP, FR, WX, WXK, bLocal, bStart, bEnd, liveState, windAt, wxSheet, setOver(f) { PIP.over = f; }, PH_TXT };
})();
