/* ==========================================================================
   v45 — SPECTACLE RÉALISTE
   A. Séparations : rétrofusées de l'étage largué, moteurs de tassement
      (ullage) de l'étage supérieur, éclair pyrotechnique, « feu dans le
      trou », étage qui tournoie et dégaze ; coiffe larguée en deux coquilles.
   B. Son : crépitement du jet (ondes de choc), son étouffé avec la pression,
      quasi-silence dans le vide, grondement et sifflement du plasma, bang.
   C. Caméras cinéma : poursuite, caméra au sol au téléobjectif, caméra
      embarquée vers l'arrière, réalisateur automatique ; ralenti et bandes
      cinéma au Max Q, aux séparations et au largage de coiffe.
   D. Bouclier ablatif : incandescence pendant la rentrée, éclats qui se
      détachent, carbonisation qui reste (et suie sur la capsule).
   E. Atterrissage propulsé : cailloux projetés, nappe de poussière rasante
      dans le vide, zone de souffle qui reste au sol.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined') return;
  const T = THREE, cl = (x, a, b) => Math.max(a, Math.min(b, x)), cl01 = x => cl(x, 0, 1), rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  const now = () => performance.now();
  const UI = typeof UIP !== 'undefined' ? UIP : {}, uiSave = () => { try { uipSave(); } catch (e) { } };
  const Z3 = new T.Vector3(0, 0, 1);

  /* ---------------- outils de particules (systèmes de gfx.js, repère monde) ---------------- */
  // EM.dt = pas que gfx.js appliquera aux particules juste après ce crochet : on recule le point de naissance d'autant,
  // sinon une particule lancée à la vitesse de la fusée apparaît une image trop loin… devant le nez.
  const EM = { dt: 0, pf: 0 };
  function push(ps, p) { if (!ps) return; const d = EM.dt; p.x -= p.vx * d; p.y -= p.vy * d; p.z -= p.vz * d; if (p.drag != null && p.vac !== false) p.drag *= 0.08 + 0.92 * Math.sqrt(EM.pf); const L = ps.userData.list; if (L.length >= ps.userData.max) L.shift(); L.push(p); }
  const fire = (F, p) => push(F.fire, p), smoke = (F, p) => push(F.smoke, p);
  // vecteur radial 3D perpendiculaire à l'axe n (plan XY) : côté dans le plan × cos + Z × sin
  function radial(nx, ny, ang) { const c = Math.cos(ang), s = Math.sin(ang); return [-ny * c, nx * c, s]; }
  const geomOf = o => geom(o.parts);

  /* ---------------- cailloux / éclats : maillage instancié ---------------- */
  const ROCK = { n: 220, list: [], im: null };
  function rockIM(F) {
    if (ROCK.im && ROCK.im.parent === F.sc) return ROCK.im;
    const g = new T.IcosahedronGeometry(1, 0), pa = g.attributes.position, key = (x, y, z) => Math.round(x * 97) + ',' + Math.round(y * 97) + ',' + Math.round(z * 97), jit = {};
    for (let i = 0; i < pa.count; i++) { const k = key(pa.getX(i), pa.getY(i), pa.getZ(i)); if (!jit[k]) jit[k] = 0.65 + Math.random() * 0.6; const f = jit[k]; pa.setXYZ(i, pa.getX(i) * f, pa.getY(i) * f * 0.8, pa.getZ(i) * f); }
    g.computeVertexNormals();
    const im = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0.05, flatShading: true }), ROCK.n);
    im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.count = 0; im.castShadow = false; F.sc.add(im); ROCK.im = im; return im;
  }
  function rock(p) { p.x -= p.vx * EM.dt; p.y -= p.vy * EM.dt; p.z -= p.vz * EM.dt; if (ROCK.list.length >= ROCK.n) ROCK.list.shift(); p.rx = Math.random() * TAU; p.ry = Math.random() * TAU; p.sx = rnd(-8, 8); p.sy = rnd(-8, 8); p.max = p.life; p.bn = 0; ROCK.list.push(p); }
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
  function rockStep(F, act, b, dt) {
    const im = rockIM(F), L = ROCK.list; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.life -= dt; if (p.life <= 0 || p.body !== act.body) { L.splice(i, 1); continue; }
      const r = Math.hypot(p.x, p.y);
      if (p.grav && !p.rest) { const g = b.mu / (r * r); p.vx -= g * p.x / r * dt; p.vy -= g * p.y / r * dt; }
      if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; }
      if (!p.rest) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.sx * dt; p.ry += p.sy * dt; }
      if (p.gr && !p.rest) { const rr = Math.hypot(p.x, p.y); if (rr < p.gr) { const ux = p.x / rr, uy = p.y / rr, vr = p.vx * ux + p.vy * uy; p.x = ux * p.gr; p.y = uy * p.gr;
          p.vx = (p.vx - ux * vr) * 0.55 - ux * vr * 0.32; p.vy = (p.vy - uy * vr) * 0.55 - uy * vr * 0.32; p.vz *= 0.55; p.sx *= 0.5; p.sy *= 0.5; if (++p.bn > 2 || Math.abs(vr) < 1.5) p.rest = true; } } }
    for (const p of L) { if (n >= ROCK.n) break; const k = p.life / p.max, sc = p.s * (k < 0.2 ? k / 0.2 : 1);
      _p.set(p.x - act.x, p.y - act.y, p.z); _q.setFromEuler(_e.set(p.rx, p.ry, 0)); _s.set(sc, sc, sc); _m.compose(_p, _q, _s); im.setMatrixAt(n, _m); _c.setRGB(p.c[0], p.c[1], p.c[2]); im.setColorAt(n, _c); n++; }
    im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  /* ======================================================================
     B. SON
     ====================================================================== */
  const AU = { x: null, boomAt: [] };
  function audioBuild() {
    if (AU.x || typeof Snd === 'undefined' || !Snd.ctx || !Snd.buf) return; const c = Snd.ctx, sr = c.sampleRate;
    // crépitement : impulsions raides et brèves (ondes de choc non linéaires du jet)
    const len = sr * 2, cb = c.createBuffer(1, len, sr), d = cb.getChannelData(0); let i = 0;
    while (i < len) { i += Math.floor(sr * rnd(0.0015, 0.016)); const amp = rnd(0.3, 1) * (Math.random() < 0.12 ? 1.8 : 1), dec = sr * rnd(0.0004, 0.0014);
      for (let k = 0; k < dec * 5 && i + k < len; k++) d[i + k] += amp * Math.exp(-k / dec) * (k < 2 ? 1 : rnd(0.3, 1)) * (k % 2 ? -0.35 : 1); }
    const mk = (buf, type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rnd(0.85, 1.1); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (q) fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(0, Math.random()); return { g, fl, s }; };
    AU.x = { crk: mk(cb, 'highpass', 650), roar: mk(Snd.buf, 'lowpass', 260), whis: mk(Snd.buf, 'bandpass', 1200, 10), hiss: mk(Snd.buf, 'highpass', 2600) };
  }
  try { const _un = Snd.unlock.bind(Snd); Snd.unlock = function () { _un(); try { audioBuild(); } catch (e) { } }; } catch (e) { }
  // moteur : filtre continu selon la pression ambiante (plus de bascule air/vide)
  try { const _en = Snd.engine.bind(Snd); Snd.engine = function (v, air) { _en(v, air); try { if (!Snd.g || !Snd.ctx) return; const pf = typeof RT !== 'undefined' ? (RT.pf || 0) : (air ? 1 : 0), sq = Math.sqrt(pf), t = Snd.ctx.currentTime;
      Snd.f.frequency.setTargetAtTime(170 + 820 * sq, t, 0.25); Snd.g.gain.setTargetAtTime(G.sound ? (v || 0) * (0.3 + 0.75 * sq) : 0, t, 0.08); } catch (e) { } }; } catch (e) { }
  function burst(dur, vol, freq, delay) { try { if (!Snd.ctx || !G.sound || !Snd.buf) return; const c = Snd.ctx, s = c.createBufferSource(); s.buffer = Snd.buf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; const g = c.createGain(), t = c.currentTime + (delay || 0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(f); f.connect(g); g.connect(c.destination); s.start(t, Math.random()); s.stop(t + dur + 0.05); } catch (e) { } }
  const SFX = {
    pyro() { burst(0.18, 1.0, 4200); burst(0.6, 1.1, 160); },
    retro() { burst(0.9, 0.45, 1500, 0.03); },
    ullage() { burst(2.2, 0.22, 3200, 0.05); },
    fairing() { burst(0.12, 0.8, 3800); burst(0.12, 0.7, 3600, 0.09); burst(1.1, 0.25, 900, 0.1); },
    boom() { burst(0.32, 1.3, 140); burst(0.3, 1.1, 160, 0.13); },
    touch() { burst(0.25, 0.7, 380); }
  };
  function audioStep(act, b, M, agl) {
    if (!AU.x || !Snd.ctx) return; const t = Snd.ctx.currentTime, on = G.sound && RT.warp <= PHYS_MAX && !RT.photo;
    const eng = act && RT.engOn && RT.engOn[act.id] && RT.engOn[act.id].length ? cl01((RT.thrNow || 0) / 1500 + 0.15) : 0, pf = RT.pf || 0, flux = RT.fluxV || RT.flux || 0, sp = act ? Math.hypot(act.vx, act.vy) : 0;
    const ground = CAM.cur === 'sol' ? 1.4 : 0.45, near = agl < 6000 ? 1 : Math.exp(-(agl - 6000) / 9000);
    AU.x.crk.g.gain.setTargetAtTime(on ? cl(eng * Math.pow(pf, 0.6) * ground * near * rnd(0.8, 1.15), 0, 0.55) : 0, t, 0.05);
    AU.x.roar.g.gain.setTargetAtTime(on ? cl01((flux - 0.004) / 0.05) * 0.55 : 0, t, 0.15); AU.x.roar.fl.frequency.setTargetAtTime(180 + cl01(flux / 0.08) * 700, t, 0.3);
    AU.x.whis.g.gain.setTargetAtTime(on ? cl01((flux - 0.006) / 0.04) * 0.16 * (0.75 + 0.25 * Math.sin(t * 3.1)) : 0, t, 0.2); AU.x.whis.fl.frequency.setTargetAtTime(cl(650 + sp / 7, 650, 2300), t, 0.5);
    AU.x.hiss.g.gain.setTargetAtTime(on && ULL.t > 0 ? 0.12 : 0, t, 0.05);
    // bang supersonique entendu par la caméra au sol (retard = distance / vitesse du son)
    for (let i = AU.boomAt.length - 1; i >= 0; i--) if (now() >= AU.boomAt[i]) { AU.boomAt.splice(i, 1); SFX.boom(); }
  }

  /* ======================================================================
     C. CAMÉRAS + RALENTI
     ====================================================================== */
  const MODES = ['chase', 'sol', 'bord', 'auto'], LBL = { chase: '🎥 Poursuite', sol: '🔭 Caméra au sol (téléobjectif)', bord: '📹 Caméra embarquée (vers l\'arrière)', auto: '🎬 Réalisateur automatique' };
  const CAM = { mode: MODES.includes(UI.cam45) ? UI.cam45 : 'chase', cur: 'chase', anchor: null, launchT: -1e9, sepT: -1e9, fov: 55, us: null, wasL: null };
  function setMode(m) { CAM.mode = m; UI.cam45 = m; uiSave(); try { toast(LBL[m]); } catch (e) { } }
  function anchorAt(act, b, off) { const r = Math.hypot(act.x, act.y), ux = act.x / r, uy = act.y / r, sR = surfaceAt(b, Math.atan2(act.y, act.x), act.pl).r, R2 = sR + 35, th = off / sR;
    return { body: act.body, x: ux * Math.cos(th) * R2, y: uy * Math.cos(th) * R2, z: Math.sin(th) * R2 }; }
  // ralenti : le temps du vol (physique + rendu) est multiplié par k pendant quelques secondes
  const SLOW = { k: 1, kT: 1, end: 0 };
  function slowMo(sec, k, why) { if (UI.slow45 === false || typeof RT === 'undefined' || RT.warp !== 0 || RT.map || RT.photo) return; SLOW.kT = k; SLOW.end = now() + sec * 1000; bars(true, why); }
  try { const _ff = flightFrame; flightFrame = function (dt) { const tg = now() < SLOW.end && RT.warp === 0 ? SLOW.kT : 1; SLOW.k += (tg - SLOW.k) * Math.min(1, dt * 5); if (tg === 1 && Math.abs(SLOW.k - 1) < 0.02) { SLOW.k = 1; if (BAR.on) bars(false); } return _ff.call(this, dt * SLOW.k); }; } catch (e) { }
  // bandes cinéma + étiquette
  const BAR = { el: null, on: false };
  function bars(on, why) { try { if (!BAR.el) { const d = document.createElement('div'); d.id = 'cine45'; d.innerHTML = '<div class="b45 t"></div><div class="b45 b"></div><div class="l45"></div>'; document.body.appendChild(d);
        const s = document.createElement('style'); s.textContent = ':root:not([data-scr=flight]) #cine45{display:none}#cine45{position:fixed;inset:0;pointer-events:none;z-index:40}#cine45 .b45{position:absolute;left:0;right:0;height:0;background:#000;transition:height .45s ease}#cine45 .t{top:0}#cine45 .b{bottom:0}#cine45.on .b45{height:9vh}#cine45 .l45{position:absolute;left:50%;bottom:calc(9vh + 10px);transform:translateX(-50%);font:600 12px/1.2 system-ui;letter-spacing:.18em;color:#ffd9a8;opacity:0;transition:opacity .4s;text-transform:uppercase;text-shadow:0 1px 4px #000}#cine45.on .l45{opacity:.95}';
        document.head.appendChild(s); BAR.el = d; }
      BAR.on = on; BAR.el.classList.toggle('on', on); if (why) BAR.el.querySelector('.l45').textContent = '● ralenti · ' + why; } catch (e) { } }
  GFX.cineCam = function (F, act, up, gm, base) {
    let m = CAM.mode; const b = BODIES[act.body], alt = Math.hypot(act.x, act.y) - b.R, vr = (act.x * act.vx + act.y * act.vy) / Math.max(1, Math.hypot(act.x, act.y));
    if (GFX.cockpit || RT.photo || act.kind !== 'ship' || act.dead) m = 'chase';
    if (m === 'auto') { const t = now(); m = t - CAM.sepT < 6500 && !act.landed ? 'bord' : (CAM.anchor && t - CAM.launchT < 40000 && alt < 9000 && vr > -5 ? 'sol' : 'chase'); }
    if (m === 'sol') { if (!CAM.anchor || CAM.anchor.body !== act.body) CAM.anchor = anchorAt(act, b, Math.max(1500, alt * 0.5)); if (Math.hypot(CAM.anchor.x - act.x, CAM.anchor.y - act.y, CAM.anchor.z) > 450000) m = 'chase'; }
    const us = F.smoke.material.uniforms.uScale, uf = F.fire.material.uniforms.uScale;
    GFX.plumeDim = m === 'bord' ? 0.4 : 1;
    if (m === 'chase') { if (CAM.cur !== 'chase') { F.cam.fov = 55; if (CAM.us) { us.value = CAM.us; uf.value = CAM.us; } } CAM.us = us.value; CAM.cur = 'chase'; F.near45 = false; return; }
    if (CAM.cur === 'chase') CAM.us = us.value; CAM.cur = m;
    if (m === 'sol') { const A = CAM.anchor, px = A.x - act.x, py = A.y - act.y, pz = A.z, dist = Math.hypot(px, py, pz), ar = Math.hypot(A.x, A.y, A.z);
      const fovT = cl(2 * Math.atan(gm.H * 1.7 / dist) * 180 / Math.PI, 0.35, 50); CAM.fov += (fovT - CAM.fov) * 0.08; // opérateur qui suit le zoom avec un léger retard
      const jit = dist * 0.00035, tt = F.t; F.cam.position.set(px, py, pz); F.cam.up.set(A.x / ar, A.y / ar, A.z / ar); F.cam.lookAt(Math.sin(tt * 1.7) * jit, Math.sin(tt * 2.3 + 1) * jit, 0);
      F.cam.fov = CAM.fov; const k = Math.tan(27.5 * Math.PI / 180) / Math.tan(CAM.fov * Math.PI / 360); us.value = CAM.us * k; uf.value = CAM.us * k; F.near45 = false; return; }
    if (m === 'bord') { const n = new T.Vector3(Math.cos(act.a), Math.sin(act.a), 0), s = Z3, cb = gm.comB || gm.H / 2, r = gm.wmax / 2;
      const ct = gm.comT || gm.H / 2, pos = n.clone().multiplyScalar(ct * 0.55).addScaledVector(s, r + 0.7); F.cam.position.copy(pos); F.cam.up.copy(s);
      F.cam.lookAt(pos.clone().addScaledVector(n, -(ct + cb) * 2.2).addScaledVector(s, -r * 0.9)); F.cam.fov = 62; us.value = CAM.us; uf.value = CAM.us; F.near45 = true; }
  };
  // bouton 🎬 : fait défiler les caméras (le plan large automatique du décollage reste réglable dans les options)
  function wireBtn() { const c = document.querySelector('#bCine'); if (!c) return false; c.onclick = () => { const i = MODES.indexOf(CAM.mode); setMode(MODES[(i + 1) % MODES.length]); }; c.setAttribute('aria-label', 'Changer de caméra'); return true; }
  if (!wireBtn()) { const iv = setInterval(() => { if (wireBtn()) clearInterval(iv); }, 500); }
  // options
  try { const _po = panelOptions; panelOptions = function () { _po.apply(this, arguments); try { const B = document.querySelector('#pBody'); if (!B) return; const d = document.createElement('div'); d.className = 'card';
      const row = (id, t, sub, on) => `<div class="row" style="margin-top:6px"><div class="grow"><b>${t}</b><div class="muted" style="font-size:12px">${sub}</div></div><div class="seg" id="${id}"><button data-v="1" class="${on ? 'on' : ''}">Oui</button><button data-v="0" class="${on ? '' : 'on'}">Non</button></div></div>`;
      d.innerHTML = '<h3>🎞 Spectacle</h3>' + row('o45s', 'Ralenti automatique', 'Max Q, séparations et coiffe au ralenti, avec bandes cinéma.', UI.slow45 !== false) + row('o45k', 'Tremblement de caméra', 'Vibrations au Max Q et au passage du mur du son.', UI.shake44 !== false) + row('o45f', 'Largage automatique de la coiffe', 'La coiffe s\'ouvre en deux en haute atmosphère (−25 % de traînée perdue, masse en moins).', UI.fair45 !== false) +
        `<p class="muted" style="font-size:12px;margin:8px 0 0">Caméra actuelle : <b>${LBL[CAM.mode]}</b>. Le bouton 🎬 en vol fait défiler poursuite → sol → embarquée → réalisateur.</p>`;
      B.appendChild(d); for (const [id, k] of [['o45s', 'slow45'], ['o45k', 'shake44'], ['o45f', 'fair45']]) d.querySelectorAll('#' + id + ' button').forEach(bt => bt.onclick = () => { UI[k] = bt.dataset.v === '1'; uiSave(); panelOptions(); }); } catch (e) { } }; } catch (e) { }

  /* ======================================================================
     A. SÉPARATIONS + COIFFE
     ====================================================================== */
  const SEP = [], ULL = { t: 0 };
  try { const _dc = decouple; decouple = function (v) { const nd = RT.debris.length, nv = U().vessels.length, r = _dc.apply(this, arguments);
      try { if (v.id !== U().active || RT.warp > PHYS_MAX) return r; let low = RT.debris.length > nd ? RT.debris[RT.debris.length - 1] : null; if (!low && U().vessels.length > nv) low = U().vessels[U().vessels.length - 1];
        if (low) { if (low.w != null && RT.debris.includes(low)) low.w = (Math.random() < 0.5 ? -1 : 1) * rnd(0.12, 0.34); SEP.push({ up: v, low, t: 0, body: v.body, hot: false }); }
        ULL.t = 2.4; CAM.sepT = now(); SFX.pyro(); SFX.retro(); setTimeout(() => SFX.ullage(), 120); slowMo(3.2, 0.3, 'séparation'); } catch (e) { console.error(e); } return r; }; } catch (e) { }
  function sepStep(F, act, dt) {
    for (let i = SEP.length - 1; i >= 0; i--) { const S = SEP[i], up = S.up, low = S.low; S.t += dt; if (S.t > 14 || S.body !== act.body || low.dead || up.dead) { SEP.splice(i, 1); continue; }
      const lo = low.parts ? low : null; if (!lo) continue; const gL = geomOf(lo), nLx = Math.cos(lo.a), nLy = Math.sin(lo.a), top = [lo.x + nLx * gL.comT, lo.y + nLy * gL.comT], rL = gL.wmax / 2;
      if (!S.flash) { S.flash = true; for (let k = 0; k < 60; k++) { const rd = radial(nLx, nLy, Math.random() * TAU), sp = rnd(15, 70);
          fire(F, { x: top[0] + rd[0] * rL, y: top[1] + rd[1] * rL, z: rd[2] * rL, vx: up.vx + rd[0] * sp, vy: up.vy + rd[1] * sp, vz: rd[2] * sp, life: rnd(0.15, 0.45), max: 0.45, s: rnd(0.6, 1.5) * Math.max(1, rL), r: 1, g: 0.93, b: 0.78, a: 1, drag: 2.5, fade: true, grow: 1.5 }); }
        for (let k = 0; k < 16; k++) { const rd = radial(nLx, nLy, Math.random() * TAU), sp = rnd(6, 28); rock({ body: act.body, x: top[0] + rd[0] * rL, y: top[1] + rd[1] * rL, z: rd[2] * rL, vx: up.vx + rd[0] * sp, vy: up.vy + rd[1] * sp, vz: rd[2] * sp, life: rnd(2, 4), s: rnd(0.05, 0.14) * Math.max(1, rL), c: [0.75, 0.74, 0.72] }); } }
      // rétrofusées de l'étage largué (vers l'avant et l'extérieur)
      if (S.t < 0.85) for (let k = 0; k < 4; k++) { const rd = radial(nLx, nLy, k * Math.PI / 2 + Math.PI / 4), px = top[0] - nLx * 0.4 + rd[0] * rL * 1.05, py = top[1] - nLy * 0.4 + rd[1] * rL * 1.05, pz = rd[2] * rL * 1.05;
        for (let j = 0; j < 2; j++) { const sp = rnd(70, 130); fire(F, { x: px, y: py, z: pz, vx: lo.vx + nLx * sp + rd[0] * 28, vy: lo.vy + nLy * sp + rd[1] * 28, vz: rd[2] * 28, life: rnd(0.2, 0.4), max: 0.4, s: rnd(0.5, 0.9) * Math.max(0.8, rL * 0.6), r: 1, g: 0.72, b: 0.38, a: 0.95, drag: 2, fade: true, grow: 2 }); }
        smoke(F, { x: px, y: py, z: pz, vx: lo.vx + nLx * 40 + rd[0] * 14, vy: lo.vy + nLy * 40 + rd[1] * 14, vz: rd[2] * 14, life: rnd(1.5, 2.5), max: 2.5, s: rL * 0.9, r: 0.75, g: 0.74, b: 0.72, a: 0.5, drag: 1.2, fade: true, grow: 4, fi: 0.1 }); }
      // « feu dans le trou » : le moteur de l'étage supérieur lèche le sommet de l'étage largué
      const upOn = RT.engOn && RT.engOn[up.id] && RT.engOn[up.id].length;
      if (upOn && S.t < 1.1) { const dd = Math.hypot(top[0] - up.x, top[1] - up.y); if (dd < geomOf(up).comB + 40) for (let k = 0; k < 4; k++) { const rd = radial(nLx, nLy, Math.random() * TAU), sp = rnd(40, 110);
          fire(F, { x: top[0], y: top[1], z: 0, vx: lo.vx + rd[0] * sp - nLx * rnd(0, 15), vy: lo.vy + rd[1] * sp - nLy * rnd(0, 15), vz: rd[2] * sp, life: rnd(0.25, 0.55), max: 0.55, s: rnd(0.9, 1.7) * Math.max(1, rL * 0.7), r: 1, g: 0.6, b: 0.25, a: 0.85, drag: 2.2, fade: true, grow: 2.5 }); } }
      // dégazage du carburant résiduel de l'étage largué
      S.vent = (S.vent || 0) + dt; if (S.t > 0.5 && S.vent > 0.09) { S.vent = 0; const rd = radial(nLx, nLy, Math.random() * TAU), k = 1 - S.t / 14;
        smoke(F, { x: top[0] - nLx * gL.H * 0.2 + rd[0] * rL, y: top[1] - nLy * gL.H * 0.2 + rd[1] * rL, z: rd[2] * rL, vx: lo.vx + rd[0] * rnd(3, 7), vy: lo.vy + rd[1] * rnd(3, 7), vz: rd[2] * rnd(3, 7), life: rnd(1.6, 2.6), max: 2.6, s: rL * rnd(0.6, 1.1), r: 0.96, g: 0.97, b: 1, a: 0.35 * k, drag: 0.15, fade: true, grow: 5, fi: 0.2 }); }
    }
    // moteurs de tassement de l'étage supérieur (vers l'arrière) : ils plaquent le carburant au fond des réservoirs avant l'allumage
    if (ULL.t > 0 && act.kind === 'ship' && !act.dead) { ULL.t -= dt; const gU = geomOf(act), nx = Math.cos(act.a), ny = Math.sin(act.a), rU = gU.wmax / 2, bx = act.x - nx * gU.comB * 0.7, by = act.y - ny * gU.comB * 0.7;
      for (let k = 0; k < 2; k++) { const rd = radial(nx, ny, k * Math.PI + 0.5), px = bx + rd[0] * rU * 1.08, py = by + rd[1] * rU * 1.08, pz = rd[2] * rU * 1.08, sp = rnd(90, 150);
        fire(F, { x: px, y: py, z: pz, vx: act.vx - nx * sp + rd[0] * 6, vy: act.vy - ny * sp + rd[1] * 6, vz: rd[2] * 6, life: rnd(0.15, 0.3), max: 0.3, s: rnd(0.35, 0.6) * Math.max(0.8, rU * 0.5), r: 1, g: 0.78, b: 0.45, a: 0.95, drag: 2, fade: true, grow: 1.5 });
        if (Math.random() < 0.5) smoke(F, { x: px, y: py, z: pz, vx: act.vx - nx * 50, vy: act.vy - ny * 50, vz: 0, life: 1.6, max: 1.6, s: rU * 0.6, r: 0.8, g: 0.8, b: 0.8, a: 0.35, drag: 1, fade: true, grow: 4, fi: 0.1 }); } }
  }
  // coiffe : largage en deux coquilles qui s'écartent et tournoient
  const HALF = [];
  function halfMesh(F, r, h, sgn) { const pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push(new T.Vector2(Math.max(0.01, r * Math.pow(1 - Math.pow(t, 1.7), 0.55)), -h / 2 + h * t)); }
    const geo = new T.LatheGeometry(pts, 20, sgn < 0 ? 0 : Math.PI, Math.PI), grp = new T.Group(), msh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.42, metalness: 0.08, side: T.DoubleSide }));
    msh.castShadow = true; grp.add(msh); grp.frustumCulled = false; F.sc.add(grp); return grp; }
  function jettisonFairing(v) {
    const p0 = v.parts[0], d0 = PARTS[p0.id], g0 = geom(v.parts), nx = Math.cos(v.a), ny = Math.sin(v.a), top = [v.x + nx * g0.comT, v.y + ny * g0.comT], bot = [v.x - nx * g0.comB, v.y - ny * g0.comB];
    const keep = v.parts.slice(1), g1 = geom(keep), h = Math.max(0.5, g0.H - g1.H), r = (d0.w || 1.25) / 2, cx = top[0] - nx * h / 2, cy = top[1] - ny * h / 2;
    v.parts = keep; v.x = bot[0] + nx * g1.comB; v.y = bot[1] + ny * g1.comB;
    const F = GFX.F; if (F && RT.warp <= PHYS_MAX) { const sx = -ny, sy = nx;
      for (const sgn of [-1, 1]) HALF.push({ o: halfMesh(F, r, h, sgn), body: v.body, x: cx + sx * sgn * r * 0.15, y: cy + sy * sgn * r * 0.15, z: 0, vx: v.vx + sx * sgn * rnd(4.5, 6.5) - nx * 0.6, vy: v.vy + sy * sgn * rnd(4.5, 6.5) - ny * 0.6, vz: rnd(-0.6, 0.6), ang: v.a - Math.PI / 2, w: sgn * rnd(0.9, 1.4), roll: 0, rw: rnd(-0.5, 0.5), life: 40, m: (d0.m || 0.1) / 2, A: r * h });
      for (let k = 0; k < 40; k++) { const rd = radial(nx, ny, Math.random() * TAU), sp = rnd(6, 30); fire(F, { x: cx + rd[0] * r, y: cy + rd[1] * r, z: rd[2] * r, vx: v.vx + rd[0] * sp, vy: v.vy + rd[1] * sp, vz: rd[2] * sp, life: rnd(0.1, 0.3), max: 0.3, s: rnd(0.3, 0.7), r: 1, g: 0.95, b: 0.85, a: 1, drag: 3, fade: true, grow: 1 }); }
      SFX.fairing(); slowMo(2.6, 0.35, 'largage de la coiffe'); CAM.sepT = now(); }
    try { note('🎆 Coiffe larguée : elle s\'ouvre en deux coquilles et la charge utile est à l\'air libre.'); } catch (e) { } try { save(); } catch (e) { }
  }
  setInterval(() => { try { if (UI.fair45 === false || typeof screen === 'undefined' || screen !== 'flight') return; const v = activeV(); if (!v || v.dead || v.kind !== 'ship' || v.landed || RT.warp > PHYS_MAX) return;
      const p0 = v.parts[0]; if (!p0 || !/^fairing/.test(p0.id) || v.parts.length < 2 || (p0.rad && p0.rad.length) || (typeof controllable === 'function' && !controllable(v))) return;
      const b = BODIES[v.body]; if (!b.atmo) return; const r = Math.hypot(v.x, v.y), alt = r - b.R, vr = (v.x * v.vx + v.y * v.vy) / r; if (alt < b.atmo * 0.78 || alt > b.atmo * 1.5 || vr <= 0 || (RT.flux || 0) > 0.003) return; jettisonFairing(v); } catch (e) { console.error(e); } }, 250);
  function halfStep(F, act, b, dt) {
    for (let i = HALF.length - 1; i >= 0; i--) { const h = HALF[i]; h.life -= dt; if (h.life < 0 || h.body !== act.body || Math.hypot(h.x - act.x, h.y - act.y) > 30000) { F.sc.remove(h.o); h.o.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); HALF.splice(i, 1); continue; }
      const r = Math.hypot(h.x, h.y), g = b.mu / (r * r), alt = r - b.R, sp = Math.hypot(h.vx, h.vy); h.vx -= g * h.x / r * dt; h.vy -= g * h.y / r * dt;
      if (b.atmo && alt < b.atmo && sp > 0.1) { const rho = b.rho0 * Math.exp(-alt / b.H), ad = 0.5 * rho * sp * sp * 1.3 * h.A / 1000 / h.m; h.vx -= ad * h.vx / sp * dt; h.vy -= ad * h.vy / sp * dt; }
      h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.ang += h.w * dt; h.roll += h.rw * dt; h.o.position.set(h.x - act.x, h.y - act.y, h.z); h.o.rotation.set(0, 0, h.ang); h.o.children[0].rotation.y = h.roll; }
  }

  /* ======================================================================
     D. BOUCLIER ABLATIF
     ====================================================================== */
  const CHAR = new T.Color(0x16110d), SOOT = new T.Color(0x2b2520), GLOW = new T.Color(1, 0.38, 0.1);
  function ownMats(m) { if (m.userData.own45) return; m.userData.own45 = true; m.traverse(o => { if (!o.isMesh || !o.material || Array.isArray(o.material)) return; o.material = o.material.clone(); o.userData.c45 = o.material.color ? o.material.color.clone() : null; o.userData.e45 = o.material.emissive ? o.material.emissive.clone() : null; }); }
  function tint(m, col, k, glow) { m.traverse(o => { if (!o.isMesh || !o.userData.c45) return; o.material.color.copy(o.userData.c45).lerp(col, k); if (o.userData.e45) o.material.emissive.copy(o.userData.e45).lerp(GLOW, glow); }); }
  function shieldStep(F, act, dt) {
    const e = F.vmeshes.get(act.id); if (!e || !e.obj.userData.meshes || act.kind !== 'ship') return; const li = act.parts.length - 1, sp = act.parts[li]; if (!sp || !PARTS[sp.id] || !PARTS[sp.id].shield) return;
    const M = e.obj.userData.meshes, ms = M.find(m => m.userData.idx === li && m.userData.rad == null), mc = M.find(m => m.userData.idx === li - 1 && m.userData.rad == null); if (!ms) return;
    const b = BODIES[act.body], alt = Math.hypot(act.x, act.y) - b.R, vv = Math.hypot(act.vx, act.vy), flux = b.atmo && alt < b.atmo ? b.rho0 * Math.exp(-Math.max(0, alt) / b.H) * vv * vv * vv * 1.6e-10 : 0; // flux brut (avant la protection du bouclier)
    const L0 = window.leadPt ? leadPt(act) : { nose: true }, glow = !L0.nose ? cl01(1 - Math.exp(-Math.max(0, flux - 0.006) * 10)) : 0, wear = cl01(sp.wear || 0);
    ownMats(ms); tint(ms, CHAR, Math.min(0.88, wear * 1.1), glow * (0.75 + 0.25 * Math.sin(F.t * 23)));
    if (mc) { ownMats(mc); tint(mc, SOOT, wear * 0.32, 0); }
    // éclats de matériau ablatif qui se détachent au bord du bouclier
    if (!L0.nose && flux > 0.012 && RT.warp <= PHYS_MAX) { SH.acc += dt * cl01((flux - 0.012) * 20) * 26; const gm = geomOf(act), u = [L0.ux, L0.uy];
      while (SH.acc > 1) { SH.acc--; const rd = radial(u[0], u[1], Math.random() * TAU), rr = L0.r * rnd(0.75, 1), px = act.x + L0.x + rd[0] * rr, py = act.y + L0.y + rd[1] * rr, pz = rd[2] * rr, s1 = rnd(40, 150), s2 = rnd(6, 22);
        rock({ body: act.body, x: px, y: py, z: pz, vx: act.vx - u[0] * s1 + rd[0] * s2, vy: act.vy - u[1] * s1 + rd[1] * s2, vz: rd[2] * s2, life: rnd(0.9, 1.8), s: gm.wmax * rnd(0.012, 0.035), c: [0.09, 0.07, 0.06] });
        if (Math.random() < 0.6) fire(F, { x: px, y: py, z: pz, vx: act.vx - u[0] * s1 * 1.2 + rd[0] * s2, vy: act.vy - u[1] * s1 * 1.2 + rd[1] * s2, vz: rd[2] * s2, life: rnd(0.25, 0.6), max: 0.6, s: rnd(0.15, 0.35) * Math.max(1, gm.wmax * 0.3), r: 1, g: 0.75, b: 0.4, a: 1, drag: 0.5, fade: true }); } }
  }
  const SH = { acc: 0 };

  /* ======================================================================
     E. ATTERRISSAGE PROPULSÉ
     ====================================================================== */
  const LD = { acc: 0, acc2: 0, blast: 0, pt: null, off: 0 };
  G.blast45 = G.blast45 || [];
  const DEC = new Map();
  function decalMat(bright) { return new T.ShaderMaterial({ uniforms: { uB: { value: bright ? 1 : 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float uB; varying vec2 vU; float h(float x){return fract(sin(x*127.1)*43758.5);} void main(){ float d=length(vU), an=atan(vU.y,vU.x); float st=0.55+0.45*sin(an*23.0+h(floor(an*9.0))*6.0)*sin(an*7.0+1.3);' +
        'float fo=1.0-smoothstep(0.3,1.0,d); float halo=fo*fo*(0.6+0.4*st)*smoothstep(0.0,0.25,d); float core=1.0-smoothstep(0.0,0.3,d); vec3 c; float a; if(uB>0.5){ float ring=smoothstep(0.08,0.22,d)*(1.0-smoothstep(0.22,0.42,d)); c=mix(vec3(1.0),vec3(0.2,0.19,0.18),clamp(core*1.3+ring*0.6,0.0,1.0)); a=halo*0.5+core*0.55+ring*0.25; } else { c=vec3(0.06,0.05,0.045); a=halo*0.38+core*0.5; } gl_FragColor=vec4(c,a);\n#include <logdepthbuf_fragment>\n}' }); }
  function addBlast(act, b, pt, k) { if (b.id === 'terra' && Math.hypot(pt[0], pt[1] - b.R) < 400) return; const gm = geomOf(act), r = cl(gm.wmax * (3 + 5 * k) + (RT.thrNow || 0) / 90, 4, 120); G.blast45.push({ b: act.body, x: pt[0], y: pt[1], r, br: !b.atmo || b.rho0 < 0.2 ? 1 : 0 }); if (G.blast45.length > 40) G.blast45.shift(); }
  // le sol visible (relief proche) est bosselé et incliné : la zone de souffle est drapée dessus, point par point (lancers de rayon, une seule fois)
  const RC = new T.Raycaster(), V3 = new T.Vector3();
  function terrainList(F) { const out = []; F.sc.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.v45 || !o.visible || !o.material || o.material.transparent || !o.geometry) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere && g.boundingSphere.radius * o.getWorldScale(V3).x > 40) out.push(o); }); return out; }
  function drapeGeo(F, d, act) { const NT = 28, NR = 5, r = Math.hypot(d.x, d.y), ux = d.x / r, uy = d.y / r, R = d.r, terr = terrainList(F), pos = [], uv = [], idx = [];
    RC.camera = F.cam; RC.far = 90; const dir = new T.Vector3(-ux, -uy, 0);
    const hAt = (x, y) => { const px = d.x - act.x + (-uy) * x * R, py = d.y - act.y + ux * x * R, pz = y * R; RC.set(new T.Vector3(px + ux * 45, py + uy * 45, pz), dir); try { const h = RC.intersectObjects(terr, false)[0]; if (h && h.distance > 5) return 45 - h.distance; } catch (e) { } return null; };
    const c0 = hAt(0, 0); let last = c0 == null ? 0 : c0;
    pos.push(0, 0, last + 0.1); uv.push(0, 0);
    for (let i = 1; i <= NR; i++) for (let j = 0; j < NT; j++) { const a = j / NT * TAU, q = i / NR, x = Math.cos(a) * q, y = Math.sin(a) * q; let h = hAt(x, y); if (h == null) h = last; pos.push(-uy * x * R + ux * h, ux * x * R + uy * h, y * R); pos[pos.length - 3] += ux * 0.1; pos[pos.length - 2] += uy * 0.1; uv.push(x, y); }
    pos[0] = ux * (last + 0.1); pos[1] = uy * (last + 0.1); pos[2] = 0;
    for (let j = 0; j < NT; j++) idx.push(0, 1 + j, 1 + (j + 1) % NT);
    for (let i = 1; i < NR; i++) for (let j = 0; j < NT; j++) { const a = 1 + (i - 1) * NT + j, b2 = 1 + (i - 1) * NT + (j + 1) % NT, c = a + NT, e = b2 + NT; idx.push(a, c, b2, b2, c, e); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  function decalStep(F, act) {
    const seen = new Set();
    for (const d of G.blast45) { if (d.b !== act.body) continue; const dist = Math.hypot(d.x - act.x, d.y - act.y); if (dist > 6000) continue; seen.add(d); let o = DEC.get(d);
      if (!o && dist > 900) continue; if (!o) { o = new T.Mesh(drapeGeo(F, d, act), decalMat(d.br)); o.userData.v45 = 1; o.renderOrder = 2; o.frustumCulled = false; o.material.side = T.DoubleSide; F.sc.add(o); DEC.set(d, o); }
      const r = Math.hypot(d.x, d.y); o.position.set(d.x - act.x, d.y - act.y, 0); }
    for (const [d, o] of DEC) if (!seen.has(d) || o.parent !== F.sc) { if (o.parent) o.parent.remove(o); o.geometry.dispose(); o.material.dispose(); DEC.delete(d); }
  }
  function landStep(F, act, b, dt) {
    if (act.kind !== 'ship' || act.dead || b.type === 'gas' || b.type === 'star') return;
    const r = Math.hypot(act.x, act.y), ux = act.x / r, uy = act.y / r, sR = surfaceAt(b, Math.atan2(act.y, act.x), act.pl), gm = geomOf(act), agl = r - sR.r - gm.comB, reach = 18 + gm.wmax * 8;
    const on = RT.engOn && RT.engOn[act.id] && RT.engOn[act.id].length && act.throttle > 0 && RT.warp <= PHYS_MAX, airless = !b.atmo || b.rho0 < 0.05;
    if (on && agl < reach && !sR.water && !act.water) { const k = cl01(Math.sqrt((RT.thrNow || 0) / 40)) * (1 - Math.max(0, agl) / reach), gx = ux * sR.r, gy = uy * sR.r, c = b.col || [160, 150, 140], cr = c[0] / 255, cg = c[1] / 255, cb = c[2] / 255;
      LD.acc += dt * k * (airless ? 60 : 26);
      while (LD.acc > 1) { LD.acc--; const ph = Math.random() * TAU, rho = gm.wmax * rnd(0.3, 1.3), dx = -uy * Math.cos(ph), dy = ux * Math.cos(ph), dz = Math.sin(ph), sp = (airless ? rnd(25, 85) : rnd(10, 35)) * (0.5 + k), vu = rnd(4, 18) * (0.6 + k), sh = rnd(0.45, 0.8);
        rock({ body: act.body, x: gx + dx * rho + ux * 0.25, y: gy + dy * rho + uy * 0.25, z: dz * rho, vx: dx * sp + ux * vu, vy: dy * sp + uy * vu, vz: dz * sp, life: rnd(3, 5), s: rnd(0.06, 0.2) * (1 + gm.wmax * 0.08), c: [cr * sh, cg * sh, cb * sh], grav: true, gr: sR.r + 0.08, drag: airless ? 0 : 0.6 }); }
      if (airless) { LD.acc2 += dt * k * 110; while (LD.acc2 > 1) { LD.acc2--; const ph = Math.random() * TAU, rho = gm.wmax * rnd(0.2, 1), dx = -uy * Math.cos(ph), dy = ux * Math.cos(ph), dz = Math.sin(ph), sp = rnd(60, 170) * (0.6 + k * 0.6);
          smoke(F, { x: gx + dx * rho + ux * 0.3, y: gy + dy * rho + uy * 0.3, z: dz * rho, vx: dx * sp + ux * rnd(0.5, 3), vy: dy * sp + uy * rnd(0.5, 3), vz: dz * sp, life: rnd(0.7, 1.5), max: 1.5, s: gm.wmax * rnd(0.5, 1.1), r: Math.min(1, cr * 1.15 + 0.12), g: Math.min(1, cg * 1.15 + 0.12), b: Math.min(1, cb * 1.15 + 0.12), a: 0.5, drag: 0, fade: true, grow: 2.5 }); } }
      if (agl < reach * 0.55) { LD.blast += dt * k; LD.pt = [gx, gy]; LD.off = 0; } }
    else if (LD.pt) { LD.off += dt; if (LD.off > 1 || agl > reach) { if (LD.blast > 0.25) addBlast(act, b, LD.pt, cl01(LD.blast / 6)); LD.blast = 0; LD.pt = null; } }
    if (CAM.wasLd === false && act.landed && Math.hypot(act.vx, act.vy) < 40) SFX.touch(); CAM.wasLd = act.landed;
  }

  /* ======================================================================
     BOUCLE (crochet de rendu de gfx.js)
     ====================================================================== */
  const MQ = { last: false, m1: false };
  const prevX = GFX.extra; GFX.extra = function (F, act, b, t, dt) { if (prevX) prevX.apply(this, arguments);
    try { audioBuild();
      if (!act) return; const alt = Math.hypot(act.x, act.y) - b.R, sp = Math.hypot(act.vx, act.vy);
      // décollage : ancre de la caméra au sol, à ~1,8 km sur le côté
      if (CAM.wasL === true && !act.landed && act.kind === 'ship') { CAM.anchor = anchorAt(act, b, 1800); CAM.launchT = now(); MQ.m1 = false; } CAM.wasL = act.landed;
      // Max Q : ralenti (l'annonce est faite par fx44)
      const FL = window.FX44 && FX44.FL; if (FL) { if (FL.mq && !MQ.last) slowMo(2.6, 0.35, 'max Q'); MQ.last = FL.mq; }
      // bang supersonique pour la caméra au sol
      if (b.atmo && CAM.cur === 'sol' && CAM.anchor && !MQ.m1) { const M = sp / (window.FX44 ? FX44.sound(Math.max(0, alt)) : 300); if (M >= 1) { MQ.m1 = true; const d = Math.hypot(CAM.anchor.x - act.x, CAM.anchor.y - act.y, CAM.anchor.z); if (d < 60000) AU.boomAt.push(now() + d / 340 * 1000); } }
      EM.dt = Math.min(dt * Math.min(WARPS[RT.warp], 4), 0.2); EM.pf = RT.pf || 0;
      if (RT.warp <= PHYS_MAX) { sepStep(F, act, dt); halfStep(F, act, b, dt); shieldStep(F, act, dt); landStep(F, act, b, dt); rockStep(F, act, b, dt); decalStep(F, act); }
      audioStep(act, b, 0, alt);
    } catch (e) { console.error(e); } };
  window.FX45 = { CAM, SLOW, SEP, HALF, ROCK, LD, setMode, slowMo, jettisonFairing, bars };
})();
