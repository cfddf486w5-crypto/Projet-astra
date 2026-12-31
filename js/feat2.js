'use strict';
/* =====================================================================
   v24 — Orbites 3D avancées (cartographie, navball AN/DN), extension
   d'Astrée, construction orbitale, sensations de pilotage, progression.
   ===================================================================== */
(function () {
  const PI = Math.PI;
  const shipsAll = () => U().vessels.filter(v => !v.dead && v.kind === 'ship' && !isAst(v));
  const reward = (f, s, why) => { if (usesFunds() && f) G.funds += f; if (usesScience() && s) G.science += s; if (why) note(why + (usesFunds() && f ? ' · +' + f.toLocaleString('fr-CA') + ' $' : '') + (usesScience() && s ? ' · +' + s + ' 🔬' : ''), true); };

  /* ================= 1. CARTOGRAPHIE ORBITALE =================
     La planète tourne lentement sous le satellite : chaque passage balaie une bande.
     Une orbite équatoriale ne voit que l'équateur ; une orbite polaire finit par tout couvrir. */
  const NL = 72, NB = 36, CELL = TAU / NL;
  const SC = {}; let scDirty = false;
  const rotP = b => 21600 * Math.sqrt(b.R / 6e5);
  function covArr(id) { if (SC[id]) return SC[id]; const a = new Uint8Array(NL * NB), s = G.cov && G.cov[id]; if (s) for (let i = 0; i < a.length && i < s.length; i++) a[i] = s.charCodeAt(i) === 49 ? 1 : 0; return (SC[id] = a); }
  function covSave() { if (!scDirty) return; scDirty = false; G.cov = G.cov || {}; for (const id in SC) { let s = ''; const a = SC[id]; for (let i = 0; i < a.length; i++) s += a[i] ? '1' : '0'; G.cov[id] = s; } }
  function coverage(id) { const a = covArr(id); let n = 0, d = 0; for (let j = 0; j < NB; j++) { const w = Math.cos(((j + 0.5) / NB - 0.5) * PI); for (let i = 0; i < NL; i++) { d += w; if (a[j * NL + i]) n += w; } } return n / d; }
  function scanPower(v) { let p = 0; forEachInst(v.parts, (q, d) => { if (d.scan && (!isDep(d) || partActive(v, d))) p = Math.max(p, d.scan === true ? 1 : d.scan); }); return p; }
  function markCells(id, lon, lat, sw) { const a = covArr(id); let ch = 0;
    const j0 = Math.max(0, Math.floor((lat - sw + PI / 2) / PI * NB)), j1 = Math.min(NB - 1, Math.floor((lat + sw + PI / 2) / PI * NB));
    for (let j = j0; j <= j1; j++) { const lc = ((j + 0.5) / NB - 0.5) * PI, cl = Math.max(0.05, Math.cos(lc)), dl = Math.min(PI, sw / cl), i0 = Math.floor((lon - dl) / CELL), i1 = Math.floor((lon + dl) / CELL);
      for (let i = i0; i <= i1; i++) { const k = j * NL + (((i % NL) + NL) % NL); if (!a[k]) { a[k] = 1; ch = 1; } } }
    if (ch) scDirty = true; return ch; }
  const ST = new Map();
  function scanTick() {
    const t = U().t;
    for (const v of shipsAll()) { const pw = scanPower(v), b = BODIES[v.body]; if (!pw || v.landed || b.type === 'star') { ST.delete(v.id); continue; }
      const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); if (!el.closed || el.ra > (b.soi || Infinity) || el.rp < b.R + (b.atmo || 0)) { ST.delete(v.id); continue; }
      if (resTotal(v, 'EC') < 0.02 && !partFlag(v, 'solar') && !partFlag(v, 'rtg')) continue;
      const s = stateAt(v, t), prev = ST.get(v.id); ST.set(v.id, { t, s, pl: v.pl, body: v.body });
      if (!prev || prev.body !== v.body || prev.pl !== v.pl || t <= prev.t) continue;
      const dt = Math.min(t - prev.t, 40 * el.period), n = Math.max(1, Math.min(480, Math.ceil(dt / (el.period / 120)))), om = TAU / rotP(b);
      let ch = 0;
      for (let k = 1; k <= n; k++) { const tau = dt * k / n, q = kepler(...prev.s, tau, b.mu), r = Math.hypot(q[0], q[1]), p3 = to3(v.pl, q[0], q[1]);
        const alt = r - b.R, sw = clamp(0.035 + 0.45 * alt / b.R, 0.035, 0.32) * pw, lat = Math.asin(clamp(p3[2] / r, -1, 1)), lon = Math.atan2(p3[1], p3[0]) - om * (prev.t + tau);
        ch |= markCells(v.body, lon, lat, sw); }
      if (ch) scanRewards(v.body); }
  }
  function scanRewards(id) {
    const c = coverage(id), b = BODIES[id]; G.covR = G.covR || {}; const got = G.covR[id] || 0, lv = [0.25, 0.5, 0.75, 0.97], k = id === 'terra' ? 0.4 : 1;
    for (let i = got; i < lv.length; i++) { if (c < lv[i]) break; G.covR[id] = i + 1; reward(Math.round((15000 + 15000 * i) * k), Math.round((12 + 10 * i) * k), '🛰 ' + b.name + ' cartographiée à ' + Math.round(lv[i] * 100) + ' %'); logEvent('Cartographie de ' + b.name + ' : ' + Math.round(lv[i] * 100) + ' %');
      if (i === 3) { addRep(5); if (G.missions && MISSIONS.some(m => m.id === 'mapFull')) completeMission('mapFull'); } }
    if (c >= 0.6) { G.scanned = G.scanned || {}; if (!G.scanned[id]) { G.scanned[id] = 1; note('📡 Ressources de ' + b.name + ' cartographiées : voir ⚡ Systèmes.', true); } }
    // anomalies : révélées quand la case qui les contient a été survolée
    const a = covArr(id); G.anomSeen = G.anomSeen || {};
    for (const A of (typeof ANOMS !== 'undefined' ? ANOMS : [])) { if (A.body !== id || G.anomSeen[A.id] || (G.anom && G.anom[A.id])) continue; const i = ((Math.floor(A.th / CELL) % NL) + NL) % NL, j = Math.floor(NB / 2);
      if (a[j * NL + i] || a[(j - 1) * NL + i]) { G.anomSeen[A.id] = 1; note('❓ Anomalie repérée par satellite sur ' + b.name + ' : <b>' + A.name + '</b>', true); } }
  }
  function cartoSheet() {
    const av = activeV(), here = av ? av.body : 'terra', list = BODY_ORDER.filter(id => BODIES[id].type !== 'star' && ((G.cov && G.cov[id]) || id === here));
    let h = `<p class="muted" style="font-size:12px;margin:4px 0 8px">Un <b>scanner</b> en orbite balaie le sol sous lui pendant que la planète tourne. Une orbite <b>polaire</b> couvre tout, pôles compris ; une orbite équatoriale ne voit qu'une bande. Paliers 25/50/75/100 % récompensés, ressources révélées à 60 %, anomalies repérées au passage.</p>`;
    h += `<canvas id="cartoCv" width="360" height="180" style="width:100%;border-radius:10px;background:#0b1424"></canvas><div id="cartoLbl" class="muted mono" style="font-size:11px;margin:4px 0 8px"></div>`;
    for (const id of list) h += `<div class="apg"><div class="grow">${BODIES[id].name}<br><small class="muted">${Math.round(coverage(id) * 100)} % couvert</small></div><button data-cb="${id}">Voir</button></div>`;
    sheet('🛰 Cartographie', h, B => { const draw = id => { const cv = B.querySelector('#cartoCv'), c = cv.getContext('2d'), a = covArr(id), W = cv.width, H = cv.height, bb = BODIES[id];
        c.fillStyle = '#0b1424'; c.fillRect(0, 0, W, H); const col = bb.col ? `rgb(${bb.col.join(',')})` : '#4fa36b';
        for (let j = 0; j < NB; j++) for (let i = 0; i < NL; i++) if (a[j * NL + i]) { c.fillStyle = col; c.globalAlpha = 0.85; c.fillRect(i * W / NL, H - (j + 1) * H / NB, W / NL + 0.5, H / NB + 0.5); }
        c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 1; for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(0, k * H / 6); c.lineTo(W, k * H / 6); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
        for (const A of (typeof ANOMS !== 'undefined' ? ANOMS : [])) { if (A.body !== id || !(G.anomSeen && G.anomSeen[A.id]) && !(G.anom && G.anom[A.id])) continue; const x = ((A.th % TAU) + TAU) % TAU / TAU * W; c.fillStyle = '#ff5fd2'; c.beginPath(); c.arc(x, H / 2, 4, 0, TAU); c.fill(); }
        const v = activeV(); if (v && v.body === id && !v.landed) { const bdy = BODIES[id], om = TAU / rotP(bdy), s0 = stateAt(v, U().t), el = orbitElems(...s0, bdy.mu); if (el.closed) { c.strokeStyle = '#ffd34d'; c.lineWidth = 1.5; c.beginPath(); let px = null;
          for (let k = 0; k <= 160; k++) { const tau = el.period * k / 160, q = kepler(...s0, tau, bdy.mu), r = Math.hypot(q[0], q[1]), p3 = to3(v.pl, q[0], q[1]), lat = Math.asin(clamp(p3[2] / r, -1, 1)), lon = angN(Math.atan2(p3[1], p3[0]) - om * (U().t + tau)), x = lon / TAU * W, y = H / 2 - lat / PI * H;
            if (px == null || Math.abs(x - px) > W / 2) c.moveTo(x, y); else c.lineTo(x, y); px = x; } c.stroke(); } }
        B.querySelector('#cartoLbl').textContent = bb.name + ' · ' + Math.round(coverage(id) * 100) + ' % · trace jaune = prochaine orbite · rose = anomalies'; };
      draw(here); B.querySelectorAll('[data-cb]').forEach(e => e.onclick = () => draw(e.dataset.cb)); });
  }

  /* ================= 2. NAVBALL : inclinaison, nœuds AN / DN ================= */
  function nodesOf(v) { if (!v || v.landed || !v.pl) return null; const b = BODIES[v.body], t = U().t, s0 = stateAt(v, t), el = orbitElems(...s0, b.mu); if (!el.closed) return null;
    const out = {}; let pz = null; for (let k = 0; k <= 360; k++) { const tau = 20 + el.period * k / 360, q = kepler(...s0, tau, b.mu), z = to3(v.pl, q[0], q[1])[2];
      if (pz != null && (pz < 0) !== (z < 0)) { const key = z > pz ? 'an' : 'dn'; if (!out[key]) out[key] = t + tau - el.period / 720; } pz = z; if (out.an && out.dn) break; } return out; }
  let nodeCache = { t: -1, v: null, r: null };
  const _navInfo = navInfo;
  navInfo = function (v, T, mode) { _navInfo(v, T, mode); try { if (!v || v.landed) return; const el = $('#navInfo'); if (!el) return;
      const inc = inclOf(v.pl, [v.x, v.y, v.vx, v.vy]) * 180 / PI; let h = '';
      if (inc > 0.05) { const now = U().t; if (nodeCache.v !== v.id || Math.abs(now - nodeCache.t) > 20) nodeCache = { t: now, v: v.id, r: nodesOf(v) }; const N = nodeCache.r;
        h += `<div class="nsec">🌐 Plan orbital</div><div class="ni"><span>Inclinaison</span><b>${inc.toFixed(1)}°</b></div>`;
        if (N) { if (N.an) h += `<div class="ni"><span>AN dans</span><b>${fmtT(N.an - now)}</b></div>`; if (N.dn) h += `<div class="ni"><span>DN dans</span><b>${fmtT(N.dn - now)}</b></div>`;
          h += `<div class="ni"><button data-nd="an" style="flex:1">Nœud à l'AN</button><button data-nd="dn" style="flex:1">Nœud au DN</button></div>`; } }
      if (T && T.v && !T.v.landed && T.v.body === v.body) { const g = typeof planeGap === 'function' ? planeGap(v, T.v) * 180 / PI : 0; if (g > 0.05) h += `<div class="ni ${g > 1 ? 'wa' : 'ok'}"><span>Écart de plan cible</span><b>${g.toFixed(1)}°</b></div><div class="ni"><button data-nd="match" style="flex:1">Aligner sur la cible</button></div>`; }
      if (Math.abs(v.na || 0) > 0.02) h += `<div class="ni"><span>Nez hors plan</span><b>${((v.na || 0) * 180 / PI * hSign(v)).toFixed(0)}° ${(v.na || 0) * hSign(v) > 0 ? '↥N' : '↧AN'}</b></div>`;
      if (h) el.insertAdjacentHTML('beforeend', h); } catch (e) { console.error(e); } };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-nd]'); if (!b) return; const v = activeV(); if (!v) return; const k = b.dataset.nd;
    if (k === 'match') { const T = v.tgtV ? vById(v.tgtV) : null; if (T && matchPlaneNode(v, T)) { toast('🌐 Nœud créé : poussée NORMALE au croisement des plans. Ouvre la carte 🗺 pour le voir.'); RT.pred = null; } return; }
    const N = nodesOf(v); if (!N || !N[k]) return; setNode(v, N[k], 0, 0, 0); RT.pred = null; toast('🌐 Nœud placé au ' + (k === 'an' ? 'nœud ascendant' : 'nœud descendant') + ' : règle la ligne « Normal » dans la carte 🗺.'); });
  // repère « hors plan » sur la navball
  const _drawDial = drawDial;
  drawDial = function () { _drawDial(); try { const v = activeV(); if (!v || v.kind !== 'ship' || !v.na || Math.abs(v.na) < 0.02) return; const c = dialCtx, K = dialCv.width / 120; c.setTransform(K, 0, 0, K, 60 * K, 60 * K);
      const up = (v.na * hSign(v)) > 0, f = Math.min(1, Math.abs(v.na) / (PI / 2)); c.globalAlpha = 0.35 + 0.65 * f; c.strokeStyle = '#d68bff'; c.fillStyle = 'rgba(214,139,255,.25)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(0, -7); c.lineTo(6, 4); c.lineTo(-6, 4); c.closePath(); if (up) c.fill(); c.stroke(); if (!up) { c.beginPath(); c.moveTo(0, -3); c.lineTo(0, 3); c.stroke(); } c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0); } catch (e) { } };

  /* ================= boucle v24 ================= */
  let lastT = null, n = 0;
  const TICKS = [];
  function loop() { requestAnimationFrame(loop);
    try { if (!window.G || !G.u) return; const t = U().t; if (lastT == null || t < lastT) lastT = t; const dG = t - lastT;
      if (++n % 10 === 0) { scanTick(); if (n % 60 === 0) covSave(); }
      if (dG > 0) { lastT = t; for (const f of TICKS) f(dG / DAY, dG); } } catch (e) { console.error(e); } }
  function initUI() {
    const mt = $('#mapTools'); if (mt && !$('#bCarto')) { const b = document.createElement('button'); b.id = 'bCarto'; b.textContent = '🛰 Carto'; b.onclick = cartoSheet; mt.appendChild(b); }
    requestAnimationFrame(loop); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI); else initUI();
  window.__f24 = { coverage, covArr, scanTick, cartoSheet, nodesOf, TICKS, reward, shipsAll };
})();
