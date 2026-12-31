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

  const TICKS = [];
  /* ================= 3. ASTRÉE : signal, colonie d'Éden, porte, ressources exotiques ================= */
  const SIG_MSG = [
    [0.1, '📡 Le radiotélescope capte un motif régulier venu des profondeurs : ce n\'est pas du bruit.'],
    [0.25, '📡 Signal décodé à 25 % : une suite de nombres premiers, répétée sans fin.'],
    [0.5, '📡 Signal décodé à 50 % : une carte du ciel ! Elle montre une nébuleuse qu\'on ne voit pas d\'ici.'],
    [0.75, '📡 Signal décodé à 75 % : des coordonnées de saut… et le dessin d\'une arche de cristal.'],
    [1, '🌌 Signal entièrement décodé : la <b>Nébuleuse d\'Ondine</b> est accessible au moteur de saut et aux portes !']];
  function sigRate(v) { if (vSys(v) !== 'astree' || v.landed) return 0; let n = 0; forEachInst(v.parts, (p, d) => { if (d.sig && partActive(v, d)) n += p.n || 1; }); if (!n) return 0;
    const P = vAbs(v, U().t), d = Math.hypot(P.x, P.y), far = d > 30e9 ? 1 : d > 12e9 ? 0.5 : 0.15; if (resTotal(v, 'EC') < 0.05 && !partFlag(v, 'solar') && !partFlag(v, 'rtg') && !partFlag(v, 'reactor')) return 0; return n * far; }
  function sigTick(dd) { if (G.sig3) return; let r = 0; for (const v of shipsAll()) r += sigRate(v); if (!r) return; const before = G.sig || 0; G.sig = Math.min(1, before + r * dd / 120);
    for (const [k, m] of SIG_MSG) if (before < k && G.sig >= k) { note(m, true); logEvent(m.replace(/<[^>]+>/g, '')); if (k === 1) { G.sig3 = true; completeMission('signal'); } } }
  function edenTick(dd) { if (!G.col) return; for (const id in G.col) { const v = vById(+id), c = G.col[id]; if (!v || v.dead || !v.landed || v.body !== 'eden') continue;
      // air respirable et forêts : la colonie d'Éden grandit deux fois plus vite et n'a pas besoin de générateur d'oxygène
      if (v.crew.length && c.grow >= 0) c.grow += dd / 20; if ((v.crew.length + c.pop) >= 6) completeMission('edenColony'); } }
  function gateTick() { for (const v of shipsAll()) if (isGate(v)) { if (!G.gates || !G.gates[v.id]) { G.gates = G.gates || {}; G.gates[v.id] = vSys(v); note('🌀 <b>Porte de saut</b> opérationnelle en orbite de ' + BODIES[v.body].name + ' ! Tout vaisseau dans cette sphère d\'influence peut la traverser.', true); logEvent('Porte de saut assemblée : ' + v.name); completeMission('gate1'); } } }
  function milestoneTick() {
    if (tallyOf('mine:CRY') >= 1) completeMission('crystal'); if (tallyOf('mine:BGZ') >= 1) completeMission('blueGas');
    for (const v of shipsAll()) { if (!v.landed && inclOf(v.pl, [v.x, v.y, v.vx, v.vy]) > 80 * PI / 180 && v.body !== 'helios') { const el = orbitElems(v.x, v.y, v.vx, v.vy, BODIES[v.body].mu); if (el.closed && el.rp > BODIES[v.body].R + (BODIES[v.body].atmo || 0)) completeMission('polarOrbit'); }
      if (v.landed && v.body === 'mirage') completeMission('mirageLand');
      if (v.body === 'nacre' && (v.landed || v.kind === 'eva')) { const A = ANOMS.find(a => a.id === 'a_vestige'); if (A && Math.abs(angDiff(Math.atan2(v.y, v.x), A.th)) * BODIES.nacre.R < 3000) completeMission('vestige'); } }
    for (const v of U().vessels) if (!v.dead && v.kind === 'eva' && v.body === 'nacre') { const A = ANOMS.find(a => a.id === 'a_vestige'); if (A && Math.abs(angDiff(Math.atan2(v.y, v.x), A.th)) * BODIES.nacre.R < 3000) completeMission('vestige'); }
  }
  TICKS.push(dd => { sigTick(dd); edenTick(dd); });
  function astreeSheet() {
    const pct = Math.round((G.sig || 0) * 100), gates = U().vessels.filter(isGate);
    let h = `<div class="sec">📡 Le signal</div><p class="prose" style="font-size:13px">${G.sig3 ? 'Décodé ! La Nébuleuse d\'Ondine est accessible (bouton 🌀).' : pct ? 'Décodage : <b>' + pct + ' %</b>. Plus le radiotélescope est loin d\'Astrée, plus il capte vite (au-delà de l\'orbite de Titanide : vitesse maximale).' : 'Rien pour l\'instant. Place un <b>Radiotélescope Écoute</b> (techno « Écoute du ciel profond ») en orbite dans la galaxie d\'Astrée, loin de l\'étoile.'}</p>`;
    h += `<div style="height:8px;border-radius:4px;background:#1b2a44;overflow:hidden;margin:4px 0 10px"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#7fd8ff,#d68bff)"></div></div>`;
    h += `<div class="sec">🌀 Portes de saut</div>` + (gates.length ? gates.map(g => `<div class="apg"><div class="grow">${esc(g.name)}<br><small class="muted">${BODIES[g.body].name} · ${Math.floor(resTotal(g, 'EC')).toLocaleString('fr-CA')} / ${GATE_EC.toLocaleString('fr-CA')} ⚡ par passage</small></div></div>`).join('') : '<p class="muted" style="font-size:12px">Aucune. Assemble un Cœur de porte et 4 Segments en orbite (techno « Portes de saut »). Avec une porte dans chaque galaxie, les vaisseaux arrivent juste à côté de l\'autre porte.</p>');
    h += `<div class="sec">💎 Ressources exotiques</div><p class="prose" style="font-size:12px">Cristaux d'Astrée : foreuse + Coffre à cristaux sur Braise, Opaline, Luciole (ou Nacre). 1 t = 45 000 $ ou 4 000 ⚡ de saut. Gaz bleu : collecteur atmosphérique + Réservoir de gaz bleu dans l'atmosphère de Titanide ; il alimente le Réacteur Saphir.<br>Extraits : <b>${tallyOf('mine:CRY').toFixed(2)} t</b> 💎 · <b>${tallyOf('mine:BGZ').toFixed(2)} t</b> 🔷</p>`;
    sheet('🌌 Galaxies lointaines', h);
  }

  /* ================= 4. CONSTRUCTION : chantier orbital, vols éprouvés ================= */
  function isYard(v) { if (!v || v.dead || v.kind !== 'ship' || v.landed) return false; let y = false; forEachInst(v.parts, (p, d) => { if (d.yard) y = true; }); return y; }
  function yards() { return U().vessels.filter(isYard); }
  function designMass(D) { try { return geom(mkParts(D)).M; } catch (e) { return 10; } }
  const _doLaunch2 = doLaunch;
  doLaunch = function (D, name, crew, cost) {
    const Y = yards(); if (!Y.length) return _doLaunch2(D, name, crew, cost);
    const M = designMass(D), met = Math.max(1, Math.ceil(M / 10)), extra = Math.round(cost * 0.15);
    modal(`<h2>🏗 Site de lancement</h2><p class="muted">Tu as ${Y.length} chantier${Y.length > 1 ? 's' : ''} orbital${Y.length > 1 ? 'aux' : ''}. Construire là-haut évite le décollage : ${M.toFixed(1)} t → <b>${met} t de métaux</b> pris au chantier${usesFunds() ? ' + ' + money(extra) : ''}.</p>` +
      Y.map(y => `<div class="apg"><div class="grow">${esc(y.name)}<br><small class="muted">${BODIES[y.body].name} · 🔩 ${resTotal(y, 'MET').toFixed(1)} t</small></div><button data-yd="${y.id}" class="btn-accent" ${resTotal(y, 'MET') < met ? 'disabled' : ''}>Lancer ici</button></div>`).join(''),
      [{ label: '🚀 Rampe de Terra', fn: () => _doLaunch2(D, name, crew, cost) }], { onOpen: () => document.querySelectorAll('[data-yd]').forEach(b => b.onclick = () => { const y = vById(+b.dataset.yd); if (!y) return;
        if (usesFunds() && G.funds < cost + extra) { toast('Fonds insuffisants.'); return; } closeModal(); yardLaunch(D, name, crew, cost + extra, y, met); }) });
  };
  function yardLaunch(D, name, crew, cost, y, met) {
    const v = launchVessel(JSON.parse(JSON.stringify(D)), name, crew, usesFunds() ? cost : 0); resDraw(y, 'MET', met);
    const t = U().t, s = stateAt(y, t), sp = Math.hypot(s[2], s[3]) || 1, back = 120;
    Object.assign(v, { body: y.body, pl: y.pl || null, x: s[0] - s[2] / sp * back, y: s[1] - s[3] / sp * back, vx: s[2], vy: s[3], t0: t, landed: false, throttle: 0, a: Math.atan2(s[3], s[2]), w: 0, yardBorn: y.id });
    v.sasT = v.a; v.flew = true; completeMission('yard1'); logEvent('🏗 ' + name + ' lancé depuis le chantier ' + y.name); enterFlight(false);
    toast('🏗 <b>' + esc(name) + '</b> sort du chantier orbital ' + esc(y.name) + ' (' + BODIES[y.body].name + '). <b>ÉTAGE</b> pour allumer.', true, 5200);
  }
  // Vols éprouvés : un vaisseau lancé de Terra qui s'amarre à une station ou rejoint une base devient un modèle de route automatique
  const SNAP = {};
  function snapTick() { for (const v of U().vessels) { if (v.dead || v.kind !== 'ship' || !v.design || v.yardBorn) continue; const r = {};
      for (const k of ['LS', 'O2', 'LF', 'MET', 'ORE', 'ICE', 'XE', 'LH', 'CRY', 'BGZ', 'GAS', 'HE3']) { const q = resTotal(v, k); if (q > 1e-3) r[k] = +q.toFixed(3); }
      SNAP[v.id] = { name: v.name, res: r, cost: v.cost || 0, crew: v.crew.length, launchT: v.launchT || 0, design: v.design }; } }
  function proven(snap, to) { if (!snap || !to) return; G.proven = G.proven || []; const days = Math.max(0.1, (U().t - snap.launchT) / DAY);
    if (G.proven.some(p => p.to === to.id && p.name === snap.name)) return;
    G.proven.push({ name: snap.name, to: to.id, toName: to.name, body: to.body, res: snap.res, cost: snap.cost, days: +days.toFixed(1) });
    note('🧭 Vol éprouvé : <b>' + esc(snap.name) + '</b> → ' + esc(to.name) + '. Tu peux en faire une route automatique (Centre spatial › Colonies & logistique).', true); }
  const _alias = aliasV;
  aliasV = function (from, to) { _alias(from, to); try { const s = SNAP[from], tv = resolveV(to); if (s && tv && (isStation(tv) || tv.landed)) proven(s, tv); } catch (e) { } };
  function landedProven() { for (const v of U().vessels) { if (v.dead || !v.landed || v.body === 'terra' || !v.design || v.provenChk) continue; const g = baseGroup(v).filter(o => o !== v); if (g.length) { v.provenChk = true; proven(SNAP[v.id], g[0]); } } }
  function provTick(dd) { if (!G.proutes) return; const t = U().t;
    for (const R of G.proutes) { if (t < R.next) continue; R.next = t + R.every * DAY; const to = resolveV(R.to); if (!to) { R.err = 'destination introuvable'; continue; }
      const fee = usesFunds() ? Math.round(R.cost * 0.5) : 0; if (G.funds < fee && usesFunds()) { R.err = 'fonds insuffisants'; continue; }
      let got = 0; for (const k in R.res) { const free = Math.max(0, resCap(to, k) - resTotal(to, k)), a = Math.min(R.res[k], free); if (a > 1e-4) { resAdd(to, k, a); got += a; } }
      if (got < 1e-3) { R.err = 'destination pleine'; continue; } if (usesFunds()) G.funds -= fee; R.err = null; R.n = (R.n || 0) + 1; } void dd; }
  TICKS.push(provTick);
  function provenHTML() { const P = G.proven || [], R = G.proutes || []; if (!P.length && !R.length) return '<p class="muted" style="font-size:12px">Aucun vol éprouvé. Lance un cargo depuis Terra et amarre-le à une station (ou pose-le près d\'une base) : son chargement devient un modèle de route automatique, livré à moitié prix.</p>';
    let h = P.map((p, i) => `<div class="apg"><div class="grow"><b>${esc(p.name)}</b> → ${esc(p.toName)}<br><small class="muted">${Object.keys(p.res).map(k => (RES_LBL[k] || ['', k])[0] + ' ' + p.res[k].toFixed(1)).join(' · ') || '—'} · vol de ${p.days} j${usesFunds() ? ' · ' + money(Math.round(p.cost * 0.5)) + ' par livraison' : ''}</small></div><button data-pr="${i}">Route</button></div>`).join('');
    h += R.map((r, i) => `<div class="apg"><div class="grow">🔁 ${esc(r.name)} → ${esc(r.toName)} · tous les ${r.every} j<br><small class="muted">${r.n || 0} livraison(s)${r.err ? ' · ⚠ ' + r.err : ''}</small></div><button data-prd="${i}">✕</button></div>`).join(''); return h; }
  function provenWire(root, redraw) { root.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { const p = G.proven[+b.dataset.pr]; G.proutes = G.proutes || [];
      const every = Math.max(5, Math.ceil(p.days * 2)); G.proutes.push({ name: p.name, to: p.to, toName: p.toName, res: p.res, cost: p.cost, every, next: U().t + every * DAY }); save(); toast('🔁 Route « ' + p.name + ' » créée : une livraison tous les ' + every + ' jours.'); redraw(); });
    root.querySelectorAll('[data-prd]').forEach(b => b.onclick = () => { G.proutes.splice(+b.dataset.prd, 1); save(); redraw(); }); }
  function provenInject() { const pb = $('#pBody'), tt = $('#pTitle'); if (!pb || !tt || tt.textContent !== 'Colonies & logistique' || pb.querySelector('#provBox')) return;
    const d = document.createElement('div'); d.innerHTML = '<div class="sec">🧭 Vols éprouvés (routes automatiques)</div><div class="card" id="provBox">' + provenHTML() + '</div>'; pb.appendChild(d);
    const redraw = () => { const bx = pb.querySelector('#provBox'); if (bx) { bx.innerHTML = provenHTML(); provenWire(bx, redraw); } }; provenWire(d, redraw); }
  setTimeout(() => { const pb = $('#pBody'); if (pb) new MutationObserver(provenInject).observe(pb, { childList: true }); }, 0);

  /* ================= 5. SENSATIONS : rentrée, cockpit, replay, qualité auto ================= */
  // --- étincelles et lueur de rentrée ---
  let SPK = null;
  function sparksInit() { const F = GFX.F; if (!F || SPK) return; const N = 160, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; F.sc.add(pts);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); glow.visible = false; F.sc.add(glow);
    SPK = { N, pos, col, g, pts, glow, P: Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0 })) }; }
  function sparksTick(dt) { if (!SPK) { sparksInit(); if (!SPK) return; } const v = activeV(), on = screen === 'flight' && !RT.map && v && v.kind === 'ship' && !v.dead && (RT.flux || 0) > 0.006 && RT.warp <= 3;
    const k = on ? clamp((RT.flux - 0.006) * 9, 0, 1) : 0, sp = v ? Math.hypot(v.vx, v.vy) || 1 : 1, ux = v ? v.vx / sp : 0, uy = v ? v.vy / sp : 1, gm = on ? geom(v.parts) : null;
    for (const p of SPK.P) { if (p.l <= 0 && on && Math.random() < k * 0.9) { const r = gm.wmax * 0.55, a = Math.random() * TAU; // naissance sur le bord du bouclier, face au vent
        p.x = ux * gm.H * 0.45 - uy * Math.cos(a) * r; p.y = uy * gm.H * 0.45 + ux * Math.cos(a) * r; p.z = Math.sin(a) * r; const s = 25 + Math.random() * 60 * k;
        p.vx = -ux * s + (Math.random() - 0.5) * 8; p.vy = -uy * s + (Math.random() - 0.5) * 8; p.vz = (Math.random() - 0.5) * 8; p.l = 0.35 + Math.random() * 0.6; }
      if (p.l > 0) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } }
    for (let i = 0; i < SPK.N; i++) { const p = SPK.P[i], j = i * 3, f = Math.max(0, Math.min(1, p.l / 0.6)); SPK.pos[j] = p.x; SPK.pos[j + 1] = p.y; SPK.pos[j + 2] = p.z; SPK.col[j] = f; SPK.col[j + 1] = f * (0.45 + 0.4 * f); SPK.col[j + 2] = f * 0.15; }
    SPK.g.attributes.position.needsUpdate = true; SPK.g.attributes.color.needsUpdate = true; SPK.pts.visible = on || SPK.P.some(p => p.l > 0);
    const hk = v && !v.dead ? clamp((v.heat || 0) * 2.2, 0, 1) : 0; SPK.glow.visible = on && hk > 0.05;
    if (SPK.glow.visible) { SPK.glow.position.set(ux * gm.H * 0.42, uy * gm.H * 0.42, 0); const s = gm.wmax * (0.55 + 0.25 * hk); SPK.glow.scale.set(s, s, s); SPK.glow.material.opacity = 0.25 + 0.55 * hk; SPK.glow.material.color.setRGB(1, 0.35 + 0.45 * hk, 0.12 + 0.5 * hk * hk); } }
  // --- vue cockpit ---
  function cockpitSet(on) { GFX.cockpit = !!on; let ov = document.getElementById('cockpitOv'); if (!ov) { ov = document.createElement('div'); ov.id = 'cockpitOv'; const sf = $('#scr-flight'); if (sf) sf.insertBefore(ov, sf.firstChild); else document.body.appendChild(ov); }
    ov.classList.toggle('on', GFX.cockpit); const b = $('#bCock'); if (b) b.classList.toggle('on', GFX.cockpit); if (on) toast('👁 Vue cockpit : glisse pour regarder autour. Touche 👁 pour revenir.'); }
  // --- enregistreur de vol et replay ---
  const REC = { vid: null, s: [] };
  function recTick() { const v = activeV(); if (!v || v.kind !== 'ship' || v.dead || screen !== 'flight') return; if (REC.vid !== v.id) { REC.vid = v.id; REC.name = v.name; REC.s = []; }
    const b = BODIES[v.body], last = REC.s[REC.s.length - 1], t = U().t; if (last && t - last.t < Math.max(2, RT.warp > 3 ? 60 : 2)) return;
    REC.s.push({ t, b: v.body, x: v.x, y: v.y, alt: altOf(v), sp: Math.hypot(v.vx, v.vy), th: v.throttle || 0, heat: v.heat || 0 }); if (REC.s.length > 3000) REC.s.splice(0, REC.s.length - 3000); void b; }
  function replaySheet() { if (REC.s.length < 3) { toast('Rien à revoir : pilote un vaisseau un moment, puis reviens ici.'); return; }
    sheet('🎞 Revoir le vol — ' + esc(REC.name || ''), `<canvas id="rpCv" width="640" height="420" style="width:100%;border-radius:10px;background:#050a14"></canvas>
      <div class="row" style="gap:8px;margin-top:6px"><button id="rpPlay" class="btn-accent">⏸</button><input id="rpPos" type="range" min="0" max="${REC.s.length - 1}" value="0" class="grow"><span id="rpTxt" class="mono" style="font-size:12px;min-width:120px"></span></div>
      <p class="muted" style="font-size:12px">Trajectoire autour de chaque astre traversé, avec altitude (bleu), vitesse (orange) et échauffement (rouge).</p>`, B => {
      const cv = B.querySelector('#rpCv'), c = cv.getContext('2d'), S = REC.s.slice(), pos = B.querySelector('#rpPos'), txt = B.querySelector('#rpTxt'), W = cv.width, H = cv.height; let i = 0, play = true;
      const maxA = Math.max(...S.map(s => s.alt)), maxS = Math.max(...S.map(s => s.sp)), maxH = Math.max(0.05, ...S.map(s => s.heat));
      function draw() { const s = S[i], b = BODIES[s.b], seg = S.filter(q => q.b === s.b), R = Math.max(b.R, ...seg.map(q => Math.hypot(q.x, q.y))), k = (H * 0.62 / 2 - 8) / R, cx = W / 2, cy = H * 0.33;
        c.fillStyle = '#050a14'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgb(' + b.col.join(',') + ')'; c.beginPath(); c.arc(cx, cy, Math.max(2, b.R * k), 0, TAU); c.fill();
        if (b.atmo) { c.strokeStyle = 'rgba(120,180,255,.35)'; c.beginPath(); c.arc(cx, cy, (b.R + b.atmo) * k, 0, TAU); c.stroke(); }
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); seg.forEach((q, j) => { const X = cx + q.x * k, Y = cy - q.y * k; j ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.stroke();
        c.fillStyle = '#ffd35a'; c.beginPath(); c.arc(cx + s.x * k, cy - s.y * k, 5, 0, TAU); c.fill();
        const gy = H * 0.7, gh = H * 0.27, gx = (j) => 10 + (W - 20) * j / (S.length - 1);
        for (const [key, mx, col] of [['alt', maxA, '#6fb6ff'], ['sp', maxS, '#ff9a3c'], ['heat', maxH, '#ff4a3a']]) { c.strokeStyle = col; c.beginPath(); S.forEach((q, j) => { const Y = gy + gh - gh * (q[key] / (mx || 1)); j ? c.lineTo(gx(j), Y) : c.moveTo(gx(j), Y); }); c.stroke(); }
        c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(gx(i), gy); c.lineTo(gx(i), gy + gh); c.stroke();
        txt.textContent = b.name + ' · ' + fmtD(s.alt) + ' · ' + Math.round(s.sp) + ' m/s'; pos.value = i; }
      pos.oninput = () => { i = +pos.value; draw(); }; B.querySelector('#rpPlay').onclick = e => { play = !play; e.target.textContent = play ? '⏸' : '▶'; if (play && i >= S.length - 1) i = 0; };
      const step = () => { if (!document.body.contains(cv)) return; if (play) { i = Math.min(S.length - 1, i + Math.max(1, Math.round(S.length / 600))); if (i >= S.length - 1) { play = false; B.querySelector('#rpPlay').textContent = '▶'; } } draw(); requestAnimationFrame(step); }; step(); }); }
  // --- qualité automatique (iPhone) ---
  const AQ = { fr: 0, t0: performance.now(), lvl: 1 };
  function autoQTick() { AQ.fr++; const now = performance.now(), el = now - AQ.t0; if (el < 3000) return; const fps = AQ.fr * 1000 / el; AQ.fr = 0; AQ.t0 = now;
    if (UIP.autoQ === false || document.hidden || screen === 'boot') return; const cap = UIP.fps === '30' ? 30 : 60, lo = cap * 0.72, hi = cap * 0.93; let L = AQ.lvl;
    if (fps < lo && L > 0.55) L = Math.max(0.55, L - 0.15); else if (fps > hi && L < 1) L = Math.min(1, L + 0.05); if (Math.abs(L - AQ.lvl) > 1e-3) { AQ.lvl = L; GFX.prScale = L; GFX.resize(); } AQ.fps = Math.round(fps); }
  function optInject() { const pb = $('#pBody'), tt = $('#pTitle'); if (!pb || !tt || !/Options/.test(tt.textContent) || pb.querySelector('#oAutoQ')) return; const d = document.createElement('div'); d.className = 'card'; d.style.marginTop = '12px';
    d.innerHTML = `<b style="font-family:var(--f-display)">v24</b><div class="row"><div class="grow">Qualité automatique<div class="muted" style="font-size:12px">Baisse la résolution quand l'iPhone peine (${AQ.fps || '…'} i/s, ${Math.round(AQ.lvl * 100)} %), la remonte quand tout va bien.</div></div><button id="oAutoQ">${UIP.autoQ === false ? 'Non' : 'Oui'}</button></div>`;
    pb.appendChild(d); d.querySelector('#oAutoQ').onclick = () => { UIP.autoQ = UIP.autoQ === false; uipSave(); if (UIP.autoQ === false) { AQ.lvl = 1; GFX.prScale = 1; GFX.resize(); } d.remove(); optInject(); }; }
  setTimeout(() => { const pb = $('#pBody'); if (pb) new MutationObserver(optInject).observe(pb, { childList: true }); }, 0);

  /* ================= boucle v24 ================= */
  let lastT = null, n = 0;
  // (TICKS déclaré plus haut)
  function loop() { requestAnimationFrame(loop);
    try { if (typeof G === 'undefined' || !G.u) return; const t = U().t; if (lastT == null || t < lastT) lastT = t; const dG = t - lastT;
      if (++n % 10 === 0) { scanTick(); if (n % 60 === 0) covSave(); if (n % 30 === 0) { gateTick(); milestoneTick(); snapTick(); landedProven(); } }
      if (dG > 0) { lastT = t; for (const f of TICKS) f(dG / DAY, dG); }
      const now = performance.now(), rdt = Math.min(0.1, (now - (loop.p || now)) / 1000); loop.p = now; sparksTick(rdt); autoQTick(); if (n % 15 === 0) recTick();
      if (n % 20 === 0) { const v = activeV(), cb = $('#bCock'); if (cb) cb.classList.toggle('hidden', !(screen === 'flight' && !RT.map && v && v.kind === 'ship')); if (GFX.cockpit && (screen !== 'flight' || RT.map || !v || v.kind !== 'ship' || v.dead)) cockpitSet(false); }
    } catch (e) { console.error(e); } }
  function initUI() {
    const mt = $('#mapTools'); if (mt && !$('#bCarto')) { const b = document.createElement('button'); b.id = 'bCarto'; b.textContent = '🛰 Carto'; b.onclick = cartoSheet; mt.appendChild(b); }
    if (mt && !$('#bGal')) { const b = document.createElement('button'); b.id = 'bGal'; b.textContent = '🌌 Galaxies'; b.onclick = astreeSheet; mt.appendChild(b); }
    const side = $('#sideBtns'); if (side && !$('#bCock')) { const b = document.createElement('button'); b.id = 'bCock'; b.setAttribute('aria-label', 'Vue cockpit'); b.textContent = '👁'; b.onclick = () => cockpitSet(!GFX.cockpit); side.appendChild(b); }
    if (mt && !$('#bReplay')) { const b = document.createElement('button'); b.id = 'bReplay'; b.textContent = '🎞 Replay'; b.onclick = replaySheet; mt.appendChild(b); }
    requestAnimationFrame(loop); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI); else initUI();
  window.__f24 = { coverage, covArr, scanTick, cartoSheet, nodesOf, TICKS, reward, shipsAll, astreeSheet, sigTick, gateTick, milestoneTick, cockpitSet, replaySheet, REC, AQ, yards };
})();
