/* ================= v33 : rotation réelle, volcans et grottes, porkchop, comètes minières, stations vivantes, ballons,
   défis entre amis, budget, vie sur Glacia, Rubis, ceinture minière, cinéma, musique, tableau de bord ================= */
(function () {
  'use strict';
  const fx = (n, d) => Number(n).toFixed(d == null ? 0 : d), inFlight = () => typeof screen !== 'undefined' && screen === 'flight';
  const live = () => U().vessels.filter(v => !v.dead && !v.friend);
  const inOrb = (v, id) => { if ((id && v.body !== id) || v.landed || v.kind !== 'ship') return false; const b = BODIES[v.body]; if (b.type === 'star') return false; const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); return el.closed && el.ra < b.soi && el.rp > b.R + (b.atmo || b.hmax + 500); };
  const isStation = v => v.kind === 'ship' && !v.landed && !isAst(v) && v.parts.some(p => ['stationCore', 'stationHab', 'hub', 'lab'].includes(p.id));
  MISSIONS.push(
    { id: 'eastLaunch', name: 'Cap à l\'est', desc: 'Profiter de la rotation de la planète : atteindre l\'espace en partant vers l\'est.', funds: 20000, sci: 5 },
    { id: 'caveIn', name: 'Au cœur de la roche', desc: 'Explorer l\'intérieur d\'une grotte en sortie.', funds: 120000, sci: 80 },
    { id: 'volcRock', name: 'Roche en fusion', desc: 'Prélever un échantillon près d\'un volcan actif.', funds: 100000, sci: 70 },
    { id: 'cometIce', name: 'Glace primitive', desc: 'Produire de l\'ergol à partir de la glace d\'une comète.', funds: 250000, sci: 120 },
    { id: 'beltMine', name: 'Mineurs de l\'espace', desc: 'Extraire 5 t de métaux d\'un astéroïde.', funds: 200000, sci: 80 },
    { id: 'balloon', name: 'Dans les nuages', desc: 'Faire flotter un ballon dans l\'atmosphère d\'un autre monde.', funds: 90000, sci: 50 },
    { id: 'relief', name: 'La relève', desc: 'Faire une relève d\'équipage sur une station.', funds: 60000, sci: 20 },
    { id: 'rubis', name: 'Lumière rouge', desc: 'Sauter vers le système de Rubis.', funds: 9000000, sci: 4000 },
    { id: 'rubisLand', name: 'Sous le soleil rouge', desc: 'Se poser sur un monde du système de Rubis.', funds: 7000000, sci: 3000 },
    { id: 'life', name: 'Nous ne sommes pas seuls', desc: 'Prouver l\'existence de vie microbienne sous la glace de Glacia.', funds: 3000000, sci: 2500 });

  /* ---------- 1. Rotation réelle : repère tournant près du sol, repère fixe dans l'espace ----------
     Au sol et dans l'air, la simulation suit le sol (qui tourne avec la planète). En quittant l'atmosphère (ou 4 km au-dessus
     du relief sur un monde sans air), le vaisseau reçoit la vitesse de rotation du sol (ω × r) : partir vers l'est fait gagner
     cette vitesse, partir vers l'ouest la fait perdre. À la rentrée on la retire, ce qui donne la vitesse par rapport à l'air. */
  const rotOk = b => b && (b.type === 'planet' || b.type === 'moon') && typeof rotP === 'function';
  const omega = b => TAU / rotP(b);
  const frameAlt = b => b.atmo ? b.atmo : (b.hmax || 0) + 4000;
  window.eastBonus = b => rotOk(b) ? omega(b) * (b.R + frameAlt(b)) : 0;
  const _gc = groundCheck;
  groundCheck = function (v, gm) {
    const b = BODIES[v.body];
    if (rotOk(b) && !v.friend && v.kind !== 'flag') {
      const r = Math.hypot(v.x, v.y), alt = r - b.R, top = frameAlt(b);
      if (v.rotF === undefined) v.rotF = alt < top;
      if (v.rotF && alt > top + 50) { const w = omega(b); v.vx += -w * v.y; v.vy += w * v.x; v.rotF = false; RT.pred = null;
        if (b.id === 'terra' && (v.x * v.vy - v.y * v.vx) > 0) completeMission('eastLaunch'); }
      else if (!v.rotF && alt < top - 50) { const w = omega(b); v.vx -= -w * v.y; v.vy -= w * v.x; v.rotF = true; RT.pred = null; }
    }
    // ballons : poussée d'Archimède, réglée par la manette des gaz (gonflage)
    if (!v.landed && v.kind === 'ship') balloonStep(v, gm);
    return _gc(v, gm);
  };
  // un vaisseau posé est dans le repère du sol
  setInterval(() => { try { for (const v of U().vessels) if (v.landed) v.rotF = true; } catch (e) { } }, 1000);

  /* ---------- 7. Ballons (et rotors déjà existants) ---------- */
  PARTS.balloonZ = { name: 'Ballon Zéphyr', cat: 'rover', cost: 3500, m: 0.12, h: 4.2, w: 3.2, shape: 'balloon', balloon: 1500, r: {}, desc: 'Enveloppe d\'hélium de 1 500 m³ : flotte dans les atmosphères denses (Terra, Vespera, Éden, Grenat). La manette des gaz règle le gonflage : monte, descends ou plane. Se déchire au-delà de 60 m/s.' };
  PARTS.balloonG = { name: 'Ballon géant Nimbus', cat: 'rover', cost: 9000, m: 0.4, h: 6.5, w: 5, shape: 'balloon', balloon: 40000, r: {}, desc: 'Ballon de 40 000 m³ pour les atmosphères minces (Rubra, Mirage, Sombre) ou les charges lourdes.' };
  { const t = TECH.find(x => (x.parts || []).includes('rotorE')); if (t) t.parts.push('balloonZ', 'balloonG'); }
  function balloonVol(v) { if (v._bvT && v._bvT > performance.now()) return v._bv; let V = 0; forEachInst(v.parts, (p, d) => { if (d.balloon && !p.torn) V += d.balloon * (p.n || 1); }); v._bv = V; v._bvT = performance.now() + 2000; return V; }
  function balloonStep(v, gm) { const V = balloonVol(v); if (!V) return; const b = BODIES[v.body]; if (!b.atmo) return; const r = Math.hypot(v.x, v.y), alt = r - b.R; if (alt > b.atmo) return;
    const t = U().t, dt = Math.min(0.5, Math.max(0, t - (v._blT || t))); v._blT = t; if (!dt) return;
    const rho = b.rho0 * Math.exp(-Math.max(0, alt) / b.H), m = Math.max(0.05, (gm && gm.M) || geom(v.parts).M), g = b.mu / (r * r), fill = 0.02 + 0.98 * (v.throttle || 0);
    const a = rho * V * fill * g / (m * 1000) * 0.92, ux = v.x / r, uy = v.y / r, sp = Math.hypot(v.vx, v.vy);
    v.vx += ux * a * dt; v.vy += uy * a * dt;
    const vv = v.vx * ux + v.vy * uy, damp = 1 - Math.exp(-dt * Math.min(1.2, 0.3 + rho)); v.vx -= ux * vv * damp; v.vy -= uy * vv * damp; // la grande enveloppe freine la verticale
    if (sp > 60) { forEachInst(v.parts, (p, d) => { if (d.balloon) p.torn = true; }); v._bvT = 0; if (v === activeV()) note('💥 Le ballon s\'est déchiré (vitesse trop élevée) !', true); }
    if (v.body !== 'terra' && a > g * 0.6 && alt > 200) completeMission('balloon'); }
  // décollage d'un ballon posé
  setInterval(() => { try { const v = activeV(); if (!v || !v.landed || v.kind !== 'ship' || !inFlight()) return; const V = balloonVol(v); if (!V) return; const b = BODIES[v.body]; if (!b.atmo) return;
    const r = Math.hypot(v.x, v.y), rho = b.rho0 * Math.exp(-Math.max(0, r - b.R) / b.H), m = geom(v.parts).M, fill = 0.02 + 0.98 * (v.throttle || 0);
    if (rho * V * fill * 0.92 / (m * 1000) > 1.03) { v.landed = false; v.flew = true; v.vx += v.x / r * 0.6; v.vy += v.y / r * 0.6; v._blT = U().t; } } catch (e) { } }, 200);
  { const base = n => TEMPLATES.find(t => t.name === n); const rv = base('Rover Vagabond');
    TEMPLATES.push({ name: 'Ballon-sonde Zéphyr', note: 'Ballon scientifique : monte la manette des gaz pour gonfler et décoller, baisse-la pour redescendre. Idéal sur Vespera, Éden ou Grenat. Pour Rubra, prends le ballon géant Nimbus.',
      parts: mkParts([{ id: 'balloonZ', rad: [] }, { id: 'probe2', rad: [{ id: 'solarL', n: 2 }, { id: 'expTemp', n: 1 }, { id: 'expSeis', n: 1 }] }]).map(p => ({ id: p.id, rad: (p.rad || []).map(q => ({ id: q.id, n: q.n })) })) });
    void rv; }

  /* ---------- 2. Volcans vivants : secousses et roche volcanique ---------- */
  const near = (v, a, d) => { if (a.body !== v.body) return false; const b = BODIES[v.body]; return Math.abs(angDiff(Math.atan2(v.y, v.x), a.th)) * b.R < d; };
  let shakeT = 0;
  setInterval(() => { try { const v = activeV(); if (!v || !inFlight() || !v.landed) return; const vol = ANOMS.find(a => a.kind === 'volcano' && near(v, a, 6000)); if (!vol) return;
    if (performance.now() > shakeT) { shakeT = performance.now() + 9000 + Math.random() * 14000; let n = 0; const id = setInterval(() => { try { if (GFX.F) { GFX.F.yaw += (Math.random() - 0.5) * 0.02; GFX.F.pitch += (Math.random() - 0.5) * 0.012; } } catch (e) { } if (++n > 18) clearInterval(id); }, 40); try { Hap.tick(40); } catch (e) { } if (!v._volT) { v._volT = 1; toast('🌋 Le sol tremble : ' + vol.name + ' gronde tout près.'); } } } catch (e) { } }, 1000);

  /* ---------- 3. Grottes : exploration à pied ---------- */
  const CAVE_TXT = {
    c_sel: ['La lampe frontale éclaire un long tube de lave, lisse comme du verre. Le plafond monte à 30 m.', 'Au fond, la température est stable et les radiations presque nulles : un abri idéal pour une future base.'],
    c_rub: ['Les parois scintillent : des cristaux bleus de plusieurs mètres poussent dans l\'obscurité.', 'Une fine couche de givre recouvre le sol. Il y a de l\'eau, ici, protégée du rayonnement depuis des millions d\'années.'] };
  window.openCave = function (e) { const a = ANOMS.find(x => x.kind === 'cave' && near(e, x, 90)); if (!a) return; G.caves = G.caves || {}; const done = G.caves[a.id];
    const T = CAVE_TXT[a.id] || ['La lampe frontale balaie une galerie sombre aux parois striées.', 'Le silence est total. Les mesures montrent une roche très ancienne.'];
    sheet('🔦 ' + esc(a.name), `<div style="background:radial-gradient(circle at 50% 60%,#ffe9a8 0,#5a4a30 18%,#0c0b0a 55%);height:120px;border-radius:12px;margin-bottom:10px;display:flex;align-items:flex-end;justify-content:center;font-size:40px">🧑‍🚀</div>` +
      T.map(x => `<p style="font-size:13px">${esc(x)}</p>`).join('') + (done ? '<p class="muted">Tu as déjà prélevé des échantillons ici.</p>' : '<button id="cvS" class="btn-accent" style="width:100%">💎 Prélever des cristaux et cartographier la grotte</button>'),
      B => { const b = B.querySelector('#cvS'); if (b) b.onclick = () => { G.caves[a.id] = U().t; const s = 60 + Math.round(BODIES[a.body].xp * 4); if (usesScience()) G.science += s; completeMission('caveIn'); (G.hist = G.hist || []).push({ t: U().t, txt: '🔦 Exploration de ' + a.name });
        logEvent('🔦 ' + a.name + ' explorée : +' + s + ' 🔬'); save(); toast('💎 Échantillons rares : +' + s + ' 🔬', true); openCave(e); }; }); };
  const _rea = renderEvaActs;
  renderEvaActs = function (v) { _rea(v); try { const box = document.querySelector('#evaActs'); if (!box) return; const want = v.landed && ANOMS.some(a => a.kind === 'cave' && near(v, a, 90)); let b = box.querySelector('[data-x7="cave"]');
    if (want && !b) { b = document.createElement('button'); b.dataset.x7 = 'cave'; b.textContent = '🔦 Explorer la grotte'; b.onclick = () => openCave(activeV()); box.appendChild(b); } else if (!want && b) b.remove(); } catch (e) { } };
  // roche volcanique : échantillon pris près d'un volcan
  const _rx = runExp; runExp = function (v, it) { const r = _rx(v, it); try { if (!r && it && it.exp === 'sample') { const vol = ANOMS.find(a => a.kind === 'volcano' && near(v, a, 5000)); G.volc = G.volc || {}; if (vol && !G.volc[vol.id]) { G.volc[vol.id] = U().t; const s = 50; if (usesScience()) G.science += s; completeMission('volcRock'); logEvent('🌋 Roche volcanique de ' + vol.name + ' : +' + s + ' 🔬'); toast('🌋 Roche encore tiède ! +' + s + ' 🔬 bonus', true); } } } catch (e) { } return r; };

  /* ---------- 4. Graphique des fenêtres de lancement (porkchop) ---------- */
  window.openPorkchop = function (tid) { const from = BODIES.terra, tgts = BODY_ORDER.filter(id => { const b = BODIES[id]; return b && b.parent === 'helios' && id !== 'terra' && b.type !== 'star'; }); tid = tid || G.pcT || 'rubra'; G.pcT = tid; const to = BODIES[tid], H = BODIES.helios;
    const t0 = U().t, r1 = from.orbitR, r2 = to.orbitR, th = Math.PI * Math.sqrt(((r1 + r2) / 2) ** 3 / H.mu), syn = Math.abs(1 / (1 / from.period - 1 / to.period)), span = Math.min(syn * 1.3, 6 * YEAR);
    const NX = 54, NY = 34, D = new Float32Array(NX * NY); let best = { dv: 1e9 }, t1 = performance.now();
    for (let i = 0; i < NX; i++) { const td = t0 + DAY + span * i / (NX - 1), P = bodyAbs(from, td); for (let j = 0; j < NY; j++) { const tof = th * (0.45 + 1.25 * j / (NY - 1)), Q = bodyAbs(to, td + tof);
      const L = lambert2([P.x - 0, P.y], [Q.x, Q.y], tof, H.mu); let dv = 1e9; if (L) { const hs = Math.sign(P.x * L.v1[1] - P.y * L.v1[0]); if (hs > 0) dv = Math.hypot(L.v1[0] - P.vx, L.v1[1] - P.vy) + Math.hypot(L.v2[0] - Q.vx, L.v2[1] - Q.vy); }
      D[j * NX + i] = dv; if (dv < best.dv) best = { dv, td, tof, i, j }; } }
    const ms = Math.round(performance.now() - t1), lo = best.dv, hi = lo * 2.6;
    const h = `<div class="row" style="gap:6px;flex-wrap:wrap">${tgts.map(id => `<button data-pc="${id}" class="${id === tid ? 'btn-cyan' : ''}" style="padding:4px 8px;font-size:12px">${esc(BODIES[id].name)}</button>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin:6px 0">Terra → ${esc(to.name)} : chaque point est une date de départ (→) et une durée de voyage (↑). Plus c'est <b style="color:#5fe08f">vert</b>, moins il faut de Δv (vitesse d'injection + capture). Touche le graphique pour choisir.</p>
      <canvas id="pcC" width="${NX * 6}" height="${NY * 6}" style="width:100%;image-rendering:pixelated;border-radius:8px;background:#000;touch-action:none"></canvas>
      <div id="pcI" class="mono" style="font-size:12px;margin:6px 0"></div><button id="pcGo" class="btn-accent" style="width:100%">⏩ Avancer le temps jusqu'à ce départ</button><p class="muted" style="font-size:11px">Calcul : ${NX * NY} trajectoires en ${ms} ms. Le pilote auto choisit ensuite sa propre trajectoire autour de cette date.</p>`;
    sheet('📈 Fenêtres de lancement', h, B => { const cv = B.querySelector('#pcC'), c = cv.getContext('2d'); let sel = best;
      const draw = () => { for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const dv = D[j * NX + i], k = Math.min(1, Math.max(0, (dv - lo) / (hi - lo))); c.fillStyle = dv >= 1e8 ? '#111' : `hsl(${130 - 130 * k},80%,${46 - 18 * k * k}%)`; c.fillRect(i * 6, (NY - 1 - j) * 6, 6, 6); }
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(sel.i * 6 - 2, (NY - 1 - sel.j) * 6 - 2, 10, 10);
        B.querySelector('#pcI').innerHTML = `Départ dans <b>${fmtT(sel.td - U().t)}</b> · voyage <b>${fmtT(sel.tof)}</b> · Δv ≈ <b>${fx(sel.dv / 1000, 2)} km/s</b>${sel === best ? ' · ⭐ meilleur' : ''}`; };
      draw(); cv.onpointerdown = cv.onpointermove = ev => { if (ev.type === 'pointermove' && !ev.buttons) return; const R = cv.getBoundingClientRect(), i = Math.max(0, Math.min(NX - 1, Math.floor((ev.clientX - R.left) / R.width * NX))), j = Math.max(0, Math.min(NY - 1, NY - 1 - Math.floor((ev.clientY - R.top) / R.height * NY))), dv = D[j * NX + i]; if (dv >= 1e8) return;
        sel = { dv, i, j, td: U().t + DAY + span * i / (NX - 1), tof: th * (0.45 + 1.25 * j / (NY - 1)) }; draw(); };
      B.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => openPorkchop(b.dataset.pc));
      B.querySelector('#pcGo').onclick = () => { closeSheet(); RT.warpUntil = sel.td; toast('⏩ Avance rapide jusqu\'à la fenêtre vers ' + to.name + ' (' + fmtT(sel.td - U().t) + '). Ouvre la vue de suivi pour accélérer.'); }; }); };

  /* ---------- 5 & 12. Comètes et astéroïdes : glace et métaux ---------- */
  setInterval(() => { try { const t = U().t; for (const v of live()) { if (v.comet && v.parts[0]) v.parts[0].comet = true; if (v.kind !== 'ship' || isAst(v)) continue;
      let ice = 0, rock = 0; forEachInst(v.parts, p => { if (p.ast) { if (p.comet) ice += 1; else rock += 1; } }); if (!ice && !rock) { v._mnT = t; continue; }
      const dd = Math.min(30, Math.max(0, (t - (v._mnT || t)) / DAY)); v._mnT = t; if (!dd) continue; const isru = partFlag(v, 'isru'), drill = partFlag(v, 'drill') || partFlag(v, 'drillDeep');
      if (ice && isru && resTotal(v, 'EC') > 1) { const free = resCap(v, 'LF') - resTotal(v, 'LF'), add = Math.min(free, 0.6 * dd); if (add > 0.001) { resAdd(v, 'LF', add); resDraw(v, 'EC', Math.min(resTotal(v, 'EC') * 0.5, add * 40)); v._iceT = (v._iceT || 0) + add; if (v._iceT > 0.3) completeMission('cometIce'); } }
      if (rock && drill) { const free = resCap(v, 'MET') - resTotal(v, 'MET'), add = Math.min(Math.max(0, free), 0.4 * dd); if (add > 0.001) { resAdd(v, 'MET', add); G.beltMet = (G.beltMet || 0) + add; if (G.beltMet >= 5) completeMission('beltMine'); } } } } catch (e) { } }, 2000);
  // remorqueurs automatiques : métaux extraits → colonies
  setInterval(() => { try { if (!G.tugs) return; const t = U().t; for (const R of G.tugs) { if (t < (R.next || 0)) continue; R.next = t + 20 * DAY; const fr = vById(R.from), to = vById(R.to); if (!fr || !to || fr.dead || to.dead) continue; const amt = Math.min(resTotal(fr, 'MET'), 2, Math.max(0, resCap(to, 'MET') - resTotal(to, 'MET'))); if (amt > 0.01) { resDraw(fr, 'MET', amt); resAdd(to, 'MET', amt); logEvent('🚛 Remorqueur : ' + fx(amt, 1) + ' t de métaux de ' + fr.name + ' vers ' + to.name); } } } catch (e) { } }, 4000);
  window.openMining = function () { const mines = live().filter(v => v.kind === 'ship' && !isAst(v) && v.parts.some(p => p.ast)), cols = live().filter(v => v.kind === 'ship' && v.landed && G.col && G.col[v.id]);
    let h = '<p class="muted" style="font-size:12px">Attrape un astéroïde avec la pince, ajoute une foreuse : il produit des métaux 🔩. Avec une comète et une raffinerie ISRU, la glace devient de l\'ergol ⛽. Des remorqueurs automatiques livrent ensuite les métaux à tes colonies tous les 20 jours.</p>';
    h += mines.length ? mines.map(v => { let ice = 0, rock = 0; forEachInst(v.parts, p => { if (p.ast) p.comet ? ice++ : rock++; }); return `<div class="apg"><div class="grow"><b>${esc(v.name)}</b><br><small class="muted">${rock ? '🪨 astéroïde ' : ''}${ice ? '☄️ comète ' : ''}· 🔩 ${fx(resTotal(v, 'MET'), 1)} t · ⛽ ${fx(resTotal(v, 'LF'), 1)} t${rock && !(partFlag(v, 'drill') || partFlag(v, 'drillDeep')) ? ' · ⚠ il manque une foreuse' : ''}${ice && !partFlag(v, 'isru') ? ' · ⚠ il manque une raffinerie' : ''}</small></div></div>`; }).join('') : '<div class="card"><p class="muted">Aucun astéroïde capturé pour l\'instant.</p></div>';
    if (mines.length && cols.length) h += `<div class="sec">🚛 Nouveau remorqueur</div><div class="rform"><select id="tgF">${mines.map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select> → <select id="tgT">${cols.map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select> <button id="tgAdd" class="btn-cyan">Créer (${usesFunds() ? money(150000) : 'gratuit'})</button></div>`;
    for (const [i, R] of (G.tugs || []).entries()) { const a = vById(R.from), b = vById(R.to); h += `<div class="apg"><div class="grow">🚛 ${a ? esc(a.name) : '?'} → ${b ? esc(b.name) : '?'}<br><small class="muted">2 t tous les 20 jours</small></div><button data-tgx="${i}">✕</button></div>`; }
    sheet('⛏ Ceinture minière', h, B => { const ad = B.querySelector('#tgAdd'); if (ad) ad.onclick = () => { if (usesFunds()) { if (G.funds < 150000) { toast('Fonds insuffisants.'); return; } G.funds -= 150000; } (G.tugs = G.tugs || []).push({ from: +B.querySelector('#tgF').value, to: +B.querySelector('#tgT').value, next: U().t + DAY }); save(); openMining(); };
      B.querySelectorAll('[data-tgx]').forEach(b => b.onclick = () => { G.tugs.splice(+b.dataset.tgx, 1); save(); openMining(); }); }); };

  /* ---------- 6. Stations vivantes : vie à bord et relève ---------- */
  const ACTS = [['😴', 'dort'], ['🍳', 'prend son repas'], ['🔬', 'fait des expériences'], ['🏃', 'fait du sport'], ['🛠', 'entretient la station'], ['📡', 'parle avec Terra'], ['🪟', 'regarde la planète']];
  function activity(k, v) { const h = Math.floor((U().t / 3600 + (k.id * 7 % 24)) % 24); if (h < 7) return ACTS[0]; if (h === 7 || h === 12 || h === 19) return ACTS[1]; return ACTS[2 + ((Math.floor(U().t / 7200) + k.id) % 5)]; }
  window.openStations = function () { const S = live().filter(isStation);
    let h = S.length ? '' : '<div class="card"><p class="muted">Aucune station en orbite. Lance un « Cœur de station » et amarre-y des modules.</p></div>';
    for (const v of S) { const crew = crewOf(v), mods = v.parts.filter(p => PARTS[p.id] && PARTS[p.id].cat === 'station' || ['lab', 'hub'].includes(p.id)), days = Math.floor((U().t - (v.crewT || v.launchT || U().t)) / DAY);
      h += `<div class="sec">🛰 ${esc(v.name)} · ${esc(BODIES[v.body].name)}</div><canvas data-stc="${v.id}" width="600" height="150" style="width:100%;border-radius:10px;background:#0a1222"></canvas>
        <div class="card" style="padding:8px 10px">${crew.length ? crew.map(k => { const a = activity(k, v); return `<div style="font-size:13px">${a[0]} <b>${esc(k.name)}</b> ${a[1]}</div>`; }).join('') : '<p class="muted">Station inhabitée.</p>'}
        <small class="muted">${mods.length} module(s) · équipage à bord depuis ${days} j</small>${crew.length ? `<button data-rel="${v.id}" class="btn-cyan" style="width:100%;margin-top:6px">🔁 Relève d'équipage (${usesFunds() ? money(60000) : 'gratuit'})</button>` : ''}</div>`; }
    sheet('🛰 Vie à bord des stations', h, B => {
      B.querySelectorAll('[data-stc]').forEach(cv => { const v = vById(+cv.dataset.stc), c = cv.getContext('2d'), mods = v.parts.filter(p => PARTS[p.id] && (PARTS[p.id].cat === 'station' || ['lab', 'hub'].includes(p.id) || PARTS[p.id].crew)).slice(0, 7), crew = crewOf(v), w = 600 / Math.max(3, mods.length);
        c.fillStyle = '#16233c'; for (let i = 0; i < 120; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.2 + (i * 37 % 10) / 14) + ')'; c.fillRect(i * 53 % 600, i * 29 % 150, 1.4, 1.4); }
        mods.forEach((p, i) => { const x = i * w + 8, nm = PARTS[p.id].name; c.fillStyle = ['#c9d2de', '#e2e6ec', '#aeb8c6'][i % 3]; c.beginPath(); c.roundRect ? c.roundRect(x, 45, w - 16, 62, 18) : c.rect(x, 45, w - 16, 62); c.fill(); c.fillStyle = '#ffd36a'; for (let k = 0; k < 3; k++) c.fillRect(x + 14 + k * (w - 40) / 3, 60, 8, 8);
          if (i < mods.length - 1) { c.fillStyle = '#8a94a3'; c.fillRect(x + w - 18, 68, 20, 16); } c.fillStyle = '#20304e'; c.font = '11px sans-serif'; c.fillText(nm.slice(0, 16), x + 8, 100); });
        crew.forEach((k, i) => { const mi = i % Math.max(1, mods.length), x = mi * w + 20 + (i / mods.length | 0) * 22 + ((U().t / 900 + i * 5) % 30), y = 82; c.font = '18px sans-serif'; c.fillText(activity(k, v)[0], x, y); });
        c.fillStyle = '#7fb5ff'; c.fillRect(0, 140, 600, 10); });
      B.querySelectorAll('[data-rel]').forEach(b => b.onclick = () => { const v = vById(+b.dataset.rel), busy = new Set(); for (const o of live()) for (const id of o.crew || []) busy.add(id);
        const free = G.crew.filter(k => k.status === 'ok' && !busy.has(k.id)); if (free.length < v.crew.length) { toast('Pas assez d\'astronautes disponibles à Terra (' + free.length + '/' + v.crew.length + ').'); return; }
        if (usesFunds()) { if (G.funds < 60000) { toast('Fonds insuffisants.'); return; } G.funds -= 60000; }
        const old = v.crew.slice(); v.crew = free.slice(0, old.length).map(k => { k.status = 'flight'; return k.id; });
        for (const id of old) { const k = G.crew.find(x => x.id === id); if (k) { k.status = 'rest'; k.restUntil = U().t + 4 * DAY; k.flights = (k.flights || 0) + 1; } }
        v.crewT = U().t; completeMission('relief'); logEvent('🔁 Relève d\'équipage à bord de ' + v.name); save(); toast('🔁 Relève effectuée : la nouvelle équipe est à bord.', true); openStations(); }); }); };

  /* ---------- 8. Défis et records entre amis ---------- */
  const REC = { terraOrb: ['🌍', 'Orbite de Terra', 'temps'], seleneOrb: ['🌙', 'Orbite de Séléné', 'temps'], seleneLand: ['🌙', 'Se poser sur Séléné', 'temps'], rubraOrb: ['🔴', 'Orbite de Rubra', 'temps'], rubraLand: ['🔴', 'Se poser sur Rubra', 'temps'], jovisOrb: ['🪐', 'Orbite de Jovis', 'temps'] };
  setInterval(() => { try { G.rec = G.rec || {}; for (const v of live()) { if (v.kind !== 'ship' || isAst(v) || !(v.launchT > 0) || v.launchBody && v.launchBody !== 'terra') continue; const el = U().t - v.launchT; if (el <= 0) continue;
      const chk = (k, ok) => { if (ok && (!G.rec[k] || el < G.rec[k])) { const first = !G.rec[k]; G.rec[k] = el; if (!first) note('🏁 Nouveau record : ' + REC[k][1] + ' en ' + fmtT(el) + ' !', true); } };
      chk('terraOrb', inOrb(v, 'terra')); chk('seleneOrb', inOrb(v, 'selene')); chk('seleneLand', v.landed && v.body === 'selene'); chk('rubraOrb', inOrb(v, 'rubra')); chk('rubraLand', v.landed && v.body === 'rubra'); chk('jovisOrb', inOrb(v, 'jovis')); } } catch (e) { } }, 3000);
  window.openRecords = function () { const F = G.friends || {}, ids = Object.keys(F), R = G.rec || {};
    let h = '<p class="muted" style="font-size:12px">Chaque record est le temps entre le décollage depuis Terra et l\'objectif. Partage ton code (👥 Agences amies) pour que tes amis voient tes temps, et importe le leur pour comparer. Le plus rapide gagne la couronne 👑.</p>';
    h += '<table style="width:100%;font-size:12px;border-collapse:collapse"><tr><th style="text-align:left">Défi</th><th>Toi</th>' + ids.map(i => `<th>${esc(F[i].name).slice(0, 12)}</th>`).join('') + '</tr>';
    for (const k in REC) { const vals = [R[k]].concat(ids.map(i => ((F[i].s || {}).rec || {})[k])), best = Math.min(...vals.filter(x => x > 0)); h += `<tr style="border-top:1px solid rgba(255,255,255,.08)"><td style="padding:5px 0">${REC[k][0]} ${REC[k][1]}</td>` + vals.map(x => `<td style="text-align:center">${x > 0 ? (x === best ? '👑 ' : '') + fmtT(x) : '—'}</td>`).join('') + '</tr>'; }
    h += '</table>'; if (!ids.length) h += '<p class="muted" style="margin-top:8px">Ajoute une agence amie pour commencer les défis.</p>';
    h += '<button id="rcF" class="btn-cyan" style="width:100%;margin-top:10px">👥 Partager mon code / ajouter un ami</button>';
    sheet('🏁 Défis et records', h, B => B.querySelector('#rcF').onclick = () => { closeSheet(); openFriends(); }); };

  /* ---------- 9. Budget annuel et prix des grandes premières ---------- */
  setInterval(() => { try { if (G.mode !== 'career' || !U()) return; const y = Math.floor(U().t / YEAR); if (G.budgetY == null) { G.budgetY = y; return; } if (y <= G.budgetY) return; G.budgetY = y;
    const rep = G.rep || 0, amt = Math.max(100000, Math.round((250000 + rep * 6000) / 10000) * 10000); G.funds += amt; (G.hist = G.hist || []).push({ t: U().t, txt: '💰 Budget de l\'an ' + (y + 1) + ' : ' + money(amt) });
    note('💰 <b>Nouvelle année : le gouvernement verse ' + money(amt) + '</b> (réputation ' + Math.round(rep) + '). Plus ta réputation est haute, plus le budget grandit.', true); save(); } catch (e) { } }, 5000);
  setInterval(() => { try { G.firstL = G.firstL || {}; for (const v of live()) { if (v.kind !== 'ship' || !v.landed || v.body === 'terra' || G.firstL[v.body] || isAst(v)) continue; const b = BODIES[v.body]; if (!b || b.type === 'star' || b.type === 'gas') continue;
      G.firstL[v.body] = U().t; const prize = Math.round((b.xp || 4) * 50000 * (v.crew.length ? 1.6 : 1) / 10000) * 10000; if (usesFunds()) G.funds += prize; addRep(Math.round((b.xp || 4) * (v.crew.length ? 3 : 1.5)));
      (G.hist = G.hist || []).push({ t: U().t, txt: '🥇 Premier atterrissage sur ' + b.name + (v.crew.length ? ' (habité)' : '') });
      note('🥇 <b>Grande première : premier atterrissage sur ' + esc(b.name) + ' !</b>' + (usesFunds() ? ' Prix spécial : ' + money(prize) : ''), true); try { RT.triumph = performance.now() + 25000; } catch (e) { }
      if (b.sys === 'rubis' || (b.parent && BODIES[b.parent] && (BODIES[b.parent].sys === 'rubis' || (BODIES[BODIES[b.parent].parent] || {}).sys === 'rubis'))) completeMission('rubisLand'); save(); } } catch (e) { } }, 3000);

  /* ---------- 10. Vie microbienne sous la glace de Glacia ---------- */
  const subOn = (re) => Object.keys(G.subjects || {}).some(k => re.test(k));
  if (window.SCEN) SCEN.push({ id: 'life', name: 'Vie sous la glace', who: 'Dre Aïcha, planétologue', reward: { funds: 2500000, sci: 1500, rep: 120 }, steps: [
    { txt: 'Découvrir les geysers de Glacia.', ok: () => !!(G.missions && G.missions.geyser), say: 'Ces jets d\'eau salée viennent d\'un océan liquide. S\'il y a de l\'eau, il peut y avoir de la vie.' },
    { txt: 'Se poser sur Glacia.', ok: () => live().some(v => v.kind === 'ship' && v.landed && v.body === 'glacia'), say: 'Contact sur la glace. Prenez des mesures au sol et des échantillons.' },
    { txt: 'Recueillir des données scientifiques au sol de Glacia.', ok: () => subOn(/@glacia\.sol/), say: 'Les échantillons contiennent des molécules organiques complexes. Il faut un laboratoire sur place.' },
    { txt: 'Placer un laboratoire en orbite ou au sol de Glacia.', ok: () => live().some(v => v.body === 'glacia' && v.kind === 'ship' && v.parts.some(p => /lab/i.test(p.id))), say: 'Le labo tourne. Les analyses sont en cours… attendez quelques jours.' },
    { txt: 'Laisser le laboratoire analyser 10 jours.', ok: () => { const v = live().find(v => v.body === 'glacia' && v.kind === 'ship' && v.parts.some(p => /lab/i.test(p.id))); if (!v) return false; v.lifeT = v.lifeT || U().t; return U().t - v.lifeT > 10 * DAY; },
      say: 'C\'est confirmé : des micro-organismes vivants, qui se nourrissent de la chaleur du fond de l\'océan. Nous ne sommes pas seuls dans l\'univers. Toute l\'humanité vous regarde.' }] });
  setInterval(() => { try { if (G.scen && G.scen.life && G.scen.life.done && !(G.missions || {}).life) { completeMission('life'); RT.triumph = performance.now() + 40000; } } catch (e) { } }, 4000);

  /* ---------- 11. Rubis : présentation au premier saut ---------- */
  setInterval(() => { try { const v = activeV(); if (!v || G.rubisSeen || typeof vSys !== 'function' || vSys(v) !== 'rubis') return; G.rubisSeen = 1; save();
    sheet('🔴 Système de Rubis', '<p>Une naine rouge, deux fois plus vieille que le Soleil. Sa lumière couleur braise baigne trois mondes :</p><p>🟤 <b>Grenat</b>, figée face à son étoile, avec une bande habitable entre le jour éternel et la nuit éternelle.<br>🔴 <b>Cinabre</b>, sa petite lune vermillon.<br>🔵 <b>Sombre</b>, un monde de glace aux aurores gigantesques.</p><p class="muted">Les panneaux solaires produisent peu ici : prévois des générateurs.</p>'); } catch (e) { } }, 3000);

  /* ---------- 13. Mode cinéma : caméra automatique au décollage + photo à partager ---------- */
  UIP.cine = UIP.cine !== false;
  let cine = null;
  setInterval(() => { try { const v = activeV(); if (!v || !inFlight() || !GFX.F) return; const was = v._wasL; v._wasL = v.landed; if (was && !v.landed && UIP.cine && v.kind === 'ship' && !cine) { cine = { t0: performance.now(), y0: GFX.F.yaw, p0: GFX.F.pitch, z0: GFX.F.zoom }; } } catch (e) { } }, 100);
  (function anim() { requestAnimationFrame(anim); if (!cine || !GFX.F) return; const k = (performance.now() - cine.t0) / 11000; if (k >= 1 || !inFlight()) { cine = null; return; } const e = k * k * (3 - 2 * k), F = GFX.F;
    F.yaw = cine.y0 - 1.3 + 1.9 * e; F.pitch = -0.06 + 0.32 * e; F.zoom = 3.2 - 1.9 * e + 0.6 * Math.sin(k * Math.PI); })();
  const _fo = GFX.flightOrbit; GFX.flightOrbit = function () { cine = null; return _fo.apply(this, arguments); };
  async function shareShot() { try { const cv = document.querySelector('#gl'); GFX.renderFlight(0); const url = cv.toDataURL('image/jpeg', 0.92), blob = await (await fetch(url)).blob(), file = new File([blob], 'astra-' + Date.now() + '.jpg', { type: 'image/jpeg' });
    try { Snd.clack(); } catch (e) { } if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Programme Astra' }); return; } const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); toast('📸 Photo enregistrée.'); } catch (e) { if (e && e.name !== 'AbortError') toast('Partage impossible ici.'); } }
  { const side = document.querySelector('#sideBtns'); if (side) { const b = document.createElement('button'); b.id = 'bShare'; b.setAttribute('aria-label', 'Partager une photo'); b.textContent = '📤'; b.onclick = shareShot; side.appendChild(b);
    const c = document.createElement('button'); c.id = 'bCine'; c.setAttribute('aria-label', 'Plan cinéma'); c.textContent = '🎬'; c.onclick = () => { if (GFX.F) cine = { t0: performance.now(), y0: GFX.F.yaw, p0: GFX.F.pitch, z0: GFX.F.zoom }; }; side.appendChild(c); } }

  /* ---------- 14. Musique qui suit l'action ---------- */
  if (window.Mus) { Mus.MOODS.triumph = { root: 60, sc: [0, 2, 4, 5, 7, 9, 11], tempo: 2.1, prog: [0, 3, 4, 0, 5, 3, 4, 4] }; Mus.MOODS.tense = { root: 46, sc: [0, 1, 3, 5, 6, 8, 10], tempo: 1.5, prog: [0, 1, 0, 6] };
    const _pk = Mus.pick.bind(Mus); Mus.pick = function () { if ((RT.triumph || 0) > performance.now()) return 'triumph'; try { const v = activeV(); if (screen === 'flight' && v && !v.landed && v.kind === 'ship') { const b = BODIES[v.body], r = Math.hypot(v.x, v.y), vr = (v.x * v.vx + v.y * v.vy) / r; if (b.type !== 'star' && b.type !== 'gas' && r - b.R < 6000 && vr < -8) return 'tense'; } } catch (e) { } return _pk(); };
    const _cm = completeMission; completeMission = function (id) { const had = G.missions && G.missions[id]; _cm(id); if (!had && G.missions && G.missions[id] && /land|orbit|soi|jump|life|rubis|eden|mirage/i.test(id)) RT.triumph = performance.now() + 20000; }; }

  /* ---------- 15. Tableau de bord « Mon agence » ---------- */
  window.openAgency = function () { const V = live().filter(v => v.kind === 'ship' && !isAst(v)), fly = V.filter(v => !v.landed), t = U().t, alerts = [], soon = [];
    for (const v of V) { for (const [k, ic, lb] of [['LS', '🍱', 'vivres'], ['O2', '🫧', 'oxygène'], ['EC', '⚡', 'électricité']]) { const c = resCap(v, k); if (c > 0 && (k !== 'EC' || v.crew.length) && resTotal(v, k) / c < 0.15) alerts.push(`${ic} <b>${esc(v.name)}</b> : ${lb} sous 15 %`); }
      if (v.ap) soon.push([t + 1, `🧭 <b>${esc(v.name)}</b> : ${esc(apLabel(v) || 'pilote auto en route')}`]); }
    for (const c of live().filter(v => v.comet)) { try { const el = orbitElems(c.x, c.y, c.vx, c.vy, BODIES.helios.mu); if (el.closed) soon.push([t + 2, `☄️ <b>${esc(c.name)}</b> : périhélie à ${fx(el.rp / BODIES.terra.orbitR, 2)} UA`]); } catch (e) { } }
    for (const R of G.tugs || []) soon.push([R.next, `🚛 Remorqueur : prochaine livraison dans ${fmtT(R.next - t)}`]);
    for (const S of window.SCEN || []) { const st = (G.scen || {})[S.id]; if (st && !st.done && S.steps[st.i]) soon.push([t + 3, `📜 ${esc(S.name)} : ${esc(S.steps[st.i].txt)}`]); }
    for (const k of G.crew || []) if (k.status === 'rest' && k.restUntil) soon.push([k.restUntil, `😌 ${esc(k.name)} de retour de repos dans ${fmtT(k.restUntil - t)}`]);
    if (G.mode === 'career') { const ny = (Math.floor(t / YEAR) + 1) * YEAR; soon.push([ny, `💰 Prochain budget annuel dans ${fmtT(ny - t)}`]); }
    soon.sort((a, b) => a[0] - b[0]);
    const chip = (l, v) => `<div class="chip"><span class="label">${l}</span><b>${v}</b></div>`;
    let h = `<div class="row" style="gap:6px;flex-wrap:wrap">${usesFunds() ? chip('Fonds', money(G.funds)) : ''}${usesScience() ? chip('Science', fx(G.science) + ' 🔬') : ''}${chip('Réputation', Math.round(G.rep || 0))}${chip('En vol', fly.length)}${chip('Bases', Object.keys(G.col || {}).length)}${chip('Missions', Object.keys(G.missions || {}).length)}</div>`;
    h += '<div class="sec">⚠️ Alertes</div>' + (alerts.length ? alerts.map(a => `<div class="card" style="padding:6px 10px;border-color:#ff8a5a;font-size:13px">${a}</div>`).join('') : '<p class="muted">Tout va bien.</p>');
    h += '<div class="sec">⏭ À venir</div>' + (soon.length ? soon.slice(0, 14).map(s => `<div style="font-size:13px;margin:4px 0">${s[1]}</div>`).join('') : '<p class="muted">Rien de prévu.</p>');
    h += '<div class="sec">🚀 Vols en cours</div>' + (fly.length ? fly.slice(0, 20).map(v => `<div class="apg"><div class="grow"><b>${esc(v.name)}</b><br><small class="muted">${esc(BODIES[v.body].name)} · ${v.crew.length ? '👩‍🚀 ' + v.crew.length : 'sonde'}${v.ap ? ' · 🧭 ' + esc(apLabel(v)) : ''}</small></div><button data-fly="${v.id}">Voler</button></div>`).join('') : '<p class="muted">Aucun vol en cours.</p>');
    h += `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px"><button id="agPc">📈 Fenêtres</button><button id="agSt">🛰 Stations</button><button id="agMn">⛏ Mines</button><button id="agRc">🏁 Défis</button></div>`;
    sheet('📊 Mon agence', h, B => { B.querySelectorAll('[data-fly]').forEach(b => b.onclick = () => { closeSheet(); try { U().active = +b.dataset.fly; enterFlight(); } catch (e2) { } });
      B.querySelector('#agPc').onclick = () => openPorkchop(); B.querySelector('#agSt').onclick = () => openStations(); B.querySelector('#agMn').onclick = () => openMining(); B.querySelector('#agRc').onclick = () => openRecords(); }); };

  /* ---------- Boutons du centre spatial ---------- */
  const grid = document.querySelector('.hub-grid'), opt = grid && grid.querySelector('[data-go="options"]');
  if (grid) for (const [ic, t, d, fn] of [['📊', 'Mon agence', 'Alertes, échéances, vols', () => openAgency()], ['📈', 'Fenêtres de lancement', 'Graphique des départs', () => openPorkchop()], ['🛰', 'Stations', 'Vie à bord, relève', () => openStations()], ['⛏', 'Ceinture minière', 'Astéroïdes, comètes', () => openMining()], ['🏁', 'Défis', 'Records entre amis', () => openRecords()]]) {
    const b = document.createElement('button'); b.className = 'fac'; b.innerHTML = `<span class="ic" style="display:flex;align-items:center;justify-content:center;font-size:22px">${ic}</span><span class="t">${t}</span><span class="d">${d}</span>`; b.onclick = fn; grid.insertBefore(b, opt || null); }
  // option : mode cinéma
  const _po = panelOptions; panelOptions = function () { _po.apply(this, arguments); try { const B = document.querySelector('#pBody'), d = document.createElement('div'); d.className = 'card';
    d.innerHTML = `<h3>🎬 Cinéma</h3><div class="row"><div class="grow"><b>Caméra automatique au décollage</b><div class="muted" style="font-size:12px">Un plan large qui suit la fusée pendant 11 s. Touche l'écran pour reprendre la main.</div></div><div class="seg" id="oCine"><button data-v="1" class="${UIP.cine ? 'on' : ''}">Oui</button><button data-v="0" class="${UIP.cine ? '' : 'on'}">Non</button></div></div>`;
    B.appendChild(d); d.querySelectorAll('#oCine button').forEach(b => b.onclick = () => { UIP.cine = b.dataset.v === '1'; uipSave(); panelOptions(); }); } catch (e) { } };
})();
