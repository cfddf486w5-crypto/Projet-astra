/* ==========================================================================
   v48 — D. LA NUIT SUR LES AUTRES MONDES
   Aurores : rubans verts à sommet rouge autour des pôles de Terra (et des autres
   mondes à champ magnétique), lueur verte uniforme dans tout le ciel de Rubra,
   comme celle photographiée sur Mars en 2024, et ovales permanents aux pôles des
   géantes gazeuses. L'activité du Soleil suit un cycle calculé, jamais un tirage
   au sort. Les bases et les vaisseaux posés s'allument la nuit et se voient
   depuis l'orbite.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined') return;
  const T = THREE, cl = (x, a, b) => Math.max(a, Math.min(b, x)), cl01 = x => cl(x, 0, 1), UI = typeof UIP !== 'undefined' ? UIP : {}, TAU2 = Math.PI * 2;
  const sm = (a, b, x) => { const t = cl01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, now = () => performance.now() / 1000;
  const LOGD = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LOGF = '#include <common>\n#include <logdepthbuf_pars_fragment>\n';
  const inFlight = () => { try { return screen === 'flight' && !!activeV(); } catch (e) { return false; } };
  const filming = () => (window.CINE46 && CINE46.FILM.on) || (typeof RP !== 'undefined' && RP.on);

  /* ---------- activité solaire : cycle de 11 ans, rotation de 27 jours, bouffées de 2 à 3 jours ---------- */
  function solar(t) { const D = 86400, c = 0.5 + 0.5 * Math.sin(TAU2 * t / (11 * 365 * D) + 0.9), r = 0.5 + 0.5 * Math.sin(TAU2 * t / (27 * D) + 0.4), f = 0.5 + 0.5 * Math.sin(TAU2 * t / (2.3 * D) + 2 * Math.sin(TAU2 * t / (9.1 * D))); const kp = cl(0.8 + 8.2 * (0.25 + 0.75 * c) * (0.3 * r + 0.7 * r * f + 0.12 * f), 0, 9); return { kp, k: kp / 9, txt: kp < 3 ? 'calme' : kp < 5 ? 'modérée' : kp < 7 ? 'forte' : 'très forte' }; }

  /* ---------- profils par astre ---------- */
  // c : couleurs bas / haut / ourlet ; lat : rayon de l'ovale en degrés ; tilt : inclinaison de l'axe magnétique ; h : hauteurs ; day : part visible de jour
  const A = {
    terra: { c: [[0.16, 1, 0.42], [1, 0.16, 0.3], [0.85, 0.25, 0.75]], lat: 21, tilt: 11, h: [62e3, 190e3], i: 1, day: 0.02 },
    thalassa: { c: [[0.12, 0.95, 0.8], [0.3, 0.35, 1], [0.6, 0.4, 1]], lat: 24, tilt: 17, h: [60e3, 170e3], i: 0.9, day: 0.02 },
    eden: { c: [[0.3, 1, 0.3], [0.2, 0.55, 1], [1, 0.5, 0.8]], lat: 26, tilt: 6, h: [66e3, 200e3], i: 1.1, day: 0.02 },
    grenat: { c: [[1, 0.35, 0.5], [0.75, 0.15, 0.9], [1, 0.8, 0.4]], lat: 33, tilt: 21, h: [56e3, 210e3], i: 1.35, day: 0.06 }, // naine rouge toute proche, aux éruptions violentes
    jovis: { c: [[1, 0.34, 0.5], [0.8, 0.3, 1], [1, 0.75, 0.85]], lat: 15, tilt: 10, h: [170e3, 620e3], i: 2.1, day: 0.3, foot: 'glacia', steady: 1 },
    orphee: { c: [[1, 0.42, 0.62], [0.62, 0.28, 1], [1, 0.7, 0.8]], lat: 15, tilt: 0, h: [190e3, 760e3], i: 2, day: 0.28, steady: 1 },
    titanide: { c: [[0.3, 0.85, 1], [0.35, 0.35, 1], [0.7, 0.9, 1]], lat: 38, tilt: 47, h: [230e3, 800e3], i: 1.7, day: 0.25, steady: 1 }, // axe magnétique très penché, comme Neptune et Uranus
    colosse: { c: [[0.5, 1, 0.55], [0.8, 0.3, 1], [1, 0.6, 1]], lat: 18, tilt: 8, h: [210e3, 700e3], i: 2, day: 0.28, steady: 1 } };
  const GLOW = { rubra: { c: [0.42, 1, 0.32], i: 0.5 }, vespera: { c: [0.55, 0.95, 0.35], i: 0.28 }, sombre: { c: [0.35, 0.6, 1], i: 0.35 }, mirage: { c: [0.5, 1, 0.4], i: 0.3 } };

  let GEO = null;
  function ribbonGeo() { if (GEO) return GEO; const P = [], Q = [], I = []; let n = 0; // P : (angle, hauteur, rideau) ; Q : (hémisphère, type)
    const strip = (seg, rows, w, hemi, kind) => { const b = n; for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { P.push(i / seg * TAU2, j / rows, w); Q.push(hemi, kind); n++; } for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = b + j * (seg + 1) + i; I.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); } };
    for (const h of [1, -1]) { strip(360, 5, 0, h, 0); strip(300, 4, 1, h, 0); strip(260, 4, -1, h, 0); strip(200, 6, 0, h, 1); }
    GEO = new T.BufferGeometry(); GEO.setAttribute('position', new T.Float32BufferAttribute(P, 3)); GEO.setAttribute('aQ', new T.Float32BufferAttribute(Q, 2)); GEO.setIndex(I); return GEO; }
  const NOI = 'float h1(float x){return fract(sin(x*12.9898)*43758.5453);} float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(i),h1(i+1.0),f);} float np(float u,float k){float x=u/6.2831853*k;float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(mod(i,k)),h1(mod(i+1.0,k)),f);}\n';
  function ribbonMat(o) { return new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uR: { value: 1 }, uH: { value: new T.Vector2(o.h[0], o.h[1]) }, uLat: { value: o.lat }, uT: { value: 0 }, uI: { value: 1 }, uDay: { value: o.day }, uSun: { value: new T.Vector3(1, 0, 0) }, uC1: { value: new T.Vector3(...o.c[0]) }, uC2: { value: new T.Vector3(...o.c[1]) }, uC3: { value: new T.Vector3(...o.c[2]) }, uFoot: { value: new T.Vector2(0, 0) }, uKp: { value: 0.5 }, uW: { value: o.steady ? 15 : 9 }, uB: { value: o.steady ? 0.3 : 0.16 } },
      vertexShader: LOGD + NOI + 'attribute vec2 aQ; uniform float uR,uLat,uT,uKp,uW; uniform vec2 uH; varying vec4 vA; varying vec3 vD; void main(){ float u=position.x,v=position.y,w=position.z; float wob=sin(u*3.0+uT*0.05+w)*1.3+sin(u*7.0-uT*0.09+w*2.1)*0.75+sin(u*17.0+uT*0.17+w*4.0)*0.34*(1.0+uKp)+sin(u*41.0-uT*0.31+w*9.0)*0.12;' +
        'float lat=uLat+uKp*4.0+wob+w*1.9+(aQ.y>0.5?(v-0.5)*uW:0.0); float c=radians(lat); vec3 d=vec3(sin(c)*cos(u),sin(c)*sin(u),cos(c)*aQ.x); float h=aQ.y>0.5?uH.x:mix(uH.x,uH.y*(0.8+0.2*sin(u*5.0+w)),v); vec3 p=d*(uR+h); vA=vec4(u,v,w,aQ.y); vD=normalize((modelMatrix*vec4(d,0.0)).xyz); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + NOI + 'uniform float uT,uI,uDay,uKp,uB; uniform vec3 uSun,uC1,uC2,uC3; uniform vec2 uFoot; varying vec4 vA; varying vec3 vD; void main(){ float u=vA.x,v=vA.y,w=vA.z; float nig=mix(uDay,1.0,smoothstep(0.10,-0.20,dot(vD,uSun)));' +
        'float pat=0.25+0.75*smoothstep(0.25,0.8,np(u+uT*0.004+w*0.2,9.0)*0.65+np(u-uT*0.007,23.0)*0.35); vec3 c; float a;' +
        'if(vA.w>0.5){ float x=abs(v-0.5)*2.0; a=uB*pow(1.0-x,2.2)*pat*(0.75+0.25*np(u,140.0)); c=mix(uC1,uC2,x*0.5); }' +
        'else { float fw=fwidth(u)*70.0; float r1=np(u+uT*0.010+w,160.0), r2=np(u-uT*0.022-w,620.0); float ray=mix(0.55,pow(r1*0.55+r2*0.45,1.7)*1.9,clamp(1.0-fw,0.0,1.0)); float pr=smoothstep(0.0,0.035,v)*(pow(1.0-v,2.1)+0.30*exp(-v*9.0)); a=0.62*pr*(0.30+ray)*pat*(w==0.0?1.0:0.55); c=mix(uC1,uC2,smoothstep(0.22,0.72,v)); c=mix(c,uC3,smoothstep(0.075,0.0,v)*0.55); }' +
        'if(uFoot.y>0.0){ float du=abs(mod(u-uFoot.x+3.14159265,6.2831853)-3.14159265); a+=uFoot.y*exp(-du*du*900.0)*(vA.w>0.5?0.5:1.0-v)*(w==0.0?1.0:0.0); }' +
        'gl_FragColor=vec4(c*a*uI*nig,1.0);\n#include <logdepthbuf_fragment>\n}' , extensions: { derivatives: true } }); }
  function glowMat(o) { return new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uI: { value: 0 }, uC: { value: new T.Vector3(...o.c) }, uSun: { value: new T.Vector3(1, 0, 0) }, uT: { value: 0 } },
      vertexShader: LOGD + 'varying vec3 vN,vW; void main(){ vN=normalize((modelMatrix*vec4(position,0.0)).xyz); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + NOI + 'uniform float uI,uT; uniform vec3 uC,uSun; varying vec3 vN,vW; void main(){ float mu=abs(dot(normalize(vN),normalize(vW))); float I=0.16/(mu+0.14); float nig=smoothstep(0.02,-0.30,dot(vN,uSun)); float br=0.94+0.06*sin(uT*0.21); gl_FragColor=vec4(uC*I*uI*nig*br,1.0);\n#include <logdepthbuf_fragment>\n}' }); }

  function attach(g, id, km) { if (g.userData.aur48) return g.userData.aur48; const b = BODIES[id], o = A[id], G0 = new T.Group(); let m; if (o) { m = new T.Mesh(ribbonGeo(), ribbonMat(o)); m.material.uniforms.uR.value = b.R; G0.rotation.x = o.tilt * Math.PI / 180; } else { m = new T.Mesh(new T.SphereGeometry(1, 72, 36), glowMat(GLOW[id])); m.scale.setScalar(b.R + Math.max(9000, b.atmo * 0.62)); }
    m.frustumCulled = false; m.renderOrder = 6; G0.add(m); g.add(G0); void km; return g.userData.aur48 = { G: G0, m, o: o || GLOW[id], rib: !!o }; }
  function upd(X, id, sun, t, I, S) { const u = X.m.material.uniforms; u.uSun.value.copy(sun); u.uT.value = (now() % 7200); u.uI.value = I * X.o.i; X.G.visible = I > 0.004; if (X.rib) { u.uKp.value = X.o.steady ? 0.35 : S.k; if (X.o.foot) { const a = bodyRel(BODIES[X.o.foot], t); u.uFoot.value.set(Math.atan2(a.y, a.x), 1.1); } } }

  /* ---------- vol et carte ---------- */
  const N48 = { sol: null, lat: 0, sky: 0 }, _v = new T.Vector3();
  const strength = (o, S) => o.steady ? 0.85 : 0.5 + 0.75 * S.k;
  function aurStep(F, act, b, t) { const on = UI.aur48 !== false, S = N48.sol = solar(t), sk = F.sky.material.uniforms, r = Math.hypot(act.x, act.y), alt = r - b.R, rho = b.atmo && alt < b.atmo ? Math.exp(-Math.max(0, alt) / (b.H * 1.5)) : 0;
    const sh = sk.uUp.value.dot(sk.uSun.value), dayVeil = rho * sm(-0.14, 0.04, sh); // de jour, le ciel éclairé noie l'aurore
    for (const id in F.bodies) { if (!A[id] && !GLOW[id]) continue; const g = F.bodies[id]; if (!g.visible || !on) { if (g.userData.aur48) g.userData.aur48.G.visible = false; continue; } const bb = BODIES[id], d = g.position.length(), ang = bb.R / Math.max(1, d); if (ang < 0.012) { if (g.userData.aur48) g.userData.aur48.G.visible = false; continue; }
      const X = attach(g, id), self = id === b.id, sun = self ? sk.uSun.value : g.userData.atmo ? g.userData.atmo.material.uniforms.uSun.value : sk.uSun.value; let I = (X.rib ? strength(X.o, S) : 0.55 + 0.6 * S.k) * sm(0.012, 0.03, ang); I *= 1 - dayVeil; if (!X.rib && self && alt > b.atmo) I *= 1.5; upd(X, id, sun, t, I, S); }
    // la latitude sert à l'annonce et au journal
    const p = typeof to3 === 'function' ? to3(act.pl, act.x, act.y) : [0, 0, 0]; N48.lat = Math.asin(cl(p[2] / r, -1, 1)) * 180 / Math.PI; }
  function mapStep() { const MP = GFX.MP; if (!MP || !MP.bodies) return; const t = U().t, S = solar(t), on = UI.aur48 !== false; for (const id in MP.bodies) { if (!A[id] && !GLOW[id]) continue; const g = MP.bodies[id], X0 = g.userData.aur48, d = MP.cam.position.distanceTo(g.position), ang = BODIES[id].R * 1e-3 / Math.max(1e-6, d); if (!on || !g.visible || ang < 0.03) { if (X0) X0.G.visible = false; continue; } const X = attach(g, id, 1), sg = MP.bodies[BODIES[id].sys]; if (sg) _v.copy(sg.position).sub(g.position).normalize(); upd(X, id, _v, t, (X.rib ? strength(X.o, S) : 0.5 + 0.5 * S.k) * 1.15, S); } }
  try { const _rm = GFX.renderMap; GFX.renderMap = function () { try { mapStep(); } catch (e) { if (!N48.err) { N48.err = 1; console.error(e); } } return _rm.apply(this, arguments); }; } catch (e) { }

  /* ---------- lumières des bases et des vaisseaux posés, vues de loin ---------- */
  const BL = { pts: null, L: [], t: -9, n: 0 }, MAXP = 420, hsh = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  function ptsMesh(F) { if (BL.pts && BL.pts.parent === F.sc) return BL.pts; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(MAXP * 3), 3)); g.setAttribute('aC', new T.BufferAttribute(new Float32Array(MAXP * 4), 4)); g.setAttribute('aS', new T.BufferAttribute(new Float32Array(MAXP * 2), 2));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uK: { value: 800 } }, vertexShader: LOGD + 'attribute vec4 aC; attribute vec2 aS; uniform float uK; varying vec4 vC; void main(){ vC=aC; vec4 mv=modelViewMatrix*vec4(position,1.0); mv.xyz*=0.95; gl_Position=projectionMatrix*mv; float s=aS.x*uK/max(1.0,-mv.z); gl_PointSize=clamp(s,aS.y,aS.y*14.0);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: LOGF + 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=exp(-d*d*5.0)*(1.0-smoothstep(0.8,1.0,d)); gl_FragColor=vec4(vC.rgb*a*vC.a,1.0);\n#include <logdepthbuf_fragment>\n}' });
    BL.pts = new T.Points(g, m); BL.pts.frustumCulled = false; BL.pts.renderOrder = 4; F.sc.add(BL.pts); return BL.pts; }
  function collect(act) { BL.L = []; for (const v of (U().vessels || [])) { if (v.dead || v.id === act.id || v.body !== act.body || !v.landed || v.kind === 'flag' || v.kind === 'eva' || v.body === 'terra') continue; let m = 0; try { const c = window.colonyCand && colonyCand(v) && window.colStats ? colStats(v) : null; if (c) for (const k in c.c.mods) m += c.c.mods[k]; } catch (e) { } const p = typeof to3 === 'function' ? to3(v.pl, v.x, v.y) : [v.x, v.y, 0]; BL.L.push({ id: v.id, p, m, crew: (v.crew || []).length }); } }
  function basesStep(F, act, b, t) { if (now() - BL.t > 1.5) { BL.t = now(); collect(act); } const ps = ptsMesh(F); ps.visible = BL.L.length > 0 && UI.aur48 !== false; if (!ps.visible) return; const g = ps.geometry, P = g.attributes.position.array, C = g.attributes.aC.array, S = g.attributes.aS.array, sun = F.sky.material.uniforms.uSun.value; let n = 0; const blink = Math.sin(now() * 3.2) > 0.55 ? 1 : 0.05;
    const put = (x, y, z, r, gg, bb, a, s, px) => { if (n >= MAXP) return; P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; C[n * 4] = r; C[n * 4 + 1] = gg; C[n * 4 + 2] = bb; C[n * 4 + 3] = a; S[n * 2] = s; S[n * 2 + 1] = px; n++; };
    for (const q of BL.L) { const w = from3(act.pl, q.p[0], q.p[1], q.p[2]), x = w[0] - act.x, y = w[1] - act.y, z = w[2], d = Math.hypot(x, y, z), R = Math.hypot(w[0], w[1], w[2]), ux = w[0] / R, uy = w[1] / R, uz = w[2] / R, lit = ux * sun.x + uy * sun.y + uz * sun.z, nig = sm(0.06, -0.05, lit); if (nig < 0.02 || d > 4e6) continue; const far = sm(1800, 5200, d), fade = 1 - 0.55 * sm(3e5, 4e6, d); if (far < 0.01) continue;
      // repère local au sol
      let ex = -uy, ey = ux, ez = 0; const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el; const fx = uy * ez - uz * ey, fy = uz * ex - ux * ez, fz = ux * ey - uy * ex, N = q.m ? Math.min(46, 8 + q.m * 4) : 3, rad = q.m ? 55 + 14 * Math.sqrt(q.m) * 3 : 7, A0 = nig * far * fade;
      put(x + ux * 10, y + uy * 10, z + uz * 10, 1, 0.78, 0.46, A0 * (q.m ? 0.62 : 0.34), (q.m ? 1100 + q.m * 60 : 220), q.m ? 13 : 7);
      for (let i = 0; i < N; i++) { const a = hsh(q.id, i) * TAU2, rr = Math.sqrt(hsh(q.id + 3, i)) * rad, c = Math.cos(a) * rr, s = Math.sin(a) * rr, warm = hsh(q.id + 7, i); put(x + ex * c + fx * s + ux * 6, y + ey * c + fy * s + uy * 6, z + ez * c + fz * s + uz * 6, 1, warm > 0.7 ? 0.95 : 0.8, warm > 0.7 ? 0.9 : 0.5, A0 * (0.6 + 0.4 * hsh(q.id, i + 50)), 30, 2.3); }
      put(x + ux * 28, y + uy * 28, z + uz * 28, 1, 0.12, 0.08, A0 * blink, 70, 4); }
    g.setDrawRange(0, n); for (const k of ['position', 'aC', 'aS']) g.attributes[k].needsUpdate = true; ps.material.uniforms.uK.value = (GFX.H || innerHeight) * 1.1; BL.n = n; }

  /* ---------- projecteur d'un vaisseau posé de nuit ailleurs que sur Terra ---------- */
  function floodStep(F, act, b) { const N = window.FX47 && FX47.N; if (!N || !N.gl) return; const sh = F.sky.material.uniforms.uUp.value.dot(F.sky.material.uniforms.uSun.value), want = act.kind === 'ship' && act.landed && b.id !== 'terra' && !act.water ? sm(0.05, -0.06, sh) : 0, pw = want > 0.02 && resTotal(act, 'EC') > 0.01 && !(RT.engOn[act.id] || []).length;
    if (pw) { if (!N.fl48) { N.fl48 = { c: N.gl.color.clone(), d: N.gl.distance, dc: N.gl.decay }; } const gm = geom(act.parts), ux = act.x / Math.hypot(act.x, act.y), uy = act.y / Math.hypot(act.x, act.y); N.gl.visible = true; N.gl.color.setRGB(1, 0.93, 0.82); N.gl.distance = 130; N.gl.decay = 1.4; N.gl.intensity = 1.1 * want; const h = gm.H * 0.55 - gm.comB + 2; N.gl.position.set(ux * h - uy * (gm.wmax + 4), uy * h + ux * (gm.wmax + 4), gm.wmax + 6); N.halo.material.opacity = 0; N.core.material.opacity = 0; }
    else if (N.fl48) { N.gl.color.copy(N.fl48.c); N.gl.distance = N.fl48.d; N.gl.decay = N.fl48.dc; N.fl48 = null; if (!b.atmo) { N.gl.intensity = 0; N.gl.visible = false; } } }

  /* ---------- annonce ---------- */
  const AN = { vid: null, done: {} };
  function announce(act, b) { if (AN.vid !== act.id) { AN.vid = act.id; AN.done = {}; } const id = b.id; if (AN.done[id] || filming()) return; const o = A[id], g = GLOW[id]; if (!o && !g || id === 'vespera') return; const alt = altOf(act), F = GFX.F, sh = F.sky.material.uniforms.uUp.value.dot(F.sky.material.uniforms.uSun.value), la = Math.abs(N48.lat);
    const see = g ? sh < -0.3 && alt < Math.max(60000, b.atmo) : o.steady ? alt < b.R * 3 && la > 25 || alt < b.R * 2 : sh < 0 && la > 48 && alt < 600000; if (!see) return; AN.done[id] = 1; const S = N48.sol, t = g ? 'Le ciel entier luit en vert : c\'est une aurore diffuse, sans champ magnétique pour la guider vers les pôles.' : o.steady ? 'Aurores aux pôles de ' + b.name + ' : ici, elles ne s\'éteignent jamais.' : 'Aurore en vue ! Activité solaire ' + S.txt + '.';
    note('🌌 ' + t); G.aur48 = G.aur48 || {}; if (!G.aur48[id]) { G.aur48[id] = 1; logEvent('🌌 Première aurore observée : ' + b.name); } try { EV46.emit('moment', { k: 'aurora', label: 'Aurore · ' + b.name }); } catch (e) { } }

  const prev = GFX.extra; let at = 0;
  GFX.extra = function (F, act, b, t, dt) { if (prev) prev.apply(this, arguments); try { aurStep(F, act, b, t); basesStep(F, act, b, t); floodStep(F, act, b); if (inFlight() && now() - at > 1) { at = now(); announce(act, b); } } catch (e) { if (!N48.e2) { N48.e2 = 1; console.error(e); } } };
  window.AUR48 = { solar, N48, A, GLOW, BL, aurStep };
})();
