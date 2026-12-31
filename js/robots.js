/* ================= v36 — PROGRAMME ROBOTIQUE : bâtir, explorer et revenir sans équipage (2,5× plus lent qu'avec des humains) ================= */
(function () {
  'use strict';
  const fx = (n, d) => Number(n).toFixed(d == null ? 0 : d), live = () => U().vessels.filter(v => !v.dead && !v.friend), ROBO = 2.5;
  const uncrewed = v => v && v.kind === 'ship' && !(v.crew || []).length && !isAst(v) && !v.friend && !v.debris;
  const hasD = (v, f) => { let n = 0; forEachInst(v.parts, (p, d) => { if (d[f]) n += p.n || 1; }); return n; };
  const solid = id => BODIES[id] && BODIES[id].type !== 'star' && BODIES[id].type !== 'gas';
  const inFlightScr = () => typeof screen !== 'undefined' && screen === 'flight';

  /* ---------- Pièces ---------- */
  PARTS.roboBuild = { name: 'Bras constructeur Dédale', cat: 'util', cost: 30000, m: 0.4, h: 1.8, w: 0.6, shape: 'arm', radial: true, builder: 1, r: {}, desc: 'Bras de chantier télécommandé depuis Terra : un atterrisseur qui le porte peut bâtir une base sans équipage (1 chantier à la fois, 2,5× plus lent qu\'avec des humains).' };
  PARTS.atlasBot = { name: 'Robot de chantier Atlas', cat: 'util', cost: 45000, m: 0.8, h: 1.0, w: 1.6, shape: 'atlas', radial: true, builder: 1, r: {}, desc: 'Robot à six pattes qui descend de l\'atterrisseur et marche de chantier en chantier : +1 chantier en parallèle, avec ou sans équipage.' };
  PARTS.regoPrint = { name: 'Imprimante à régolithe Potier', cat: 'station', cost: 40000, m: 1.5, h: 1.4, w: 1.25, shape: 'printer', radial: true, rego: 1, r: {}, desc: 'Frite la poussière du sol pour en faire des métaux de construction : 0,25 t/jour avec équipage, 0,1 t/jour en automatique. Ne fonctionne qu\'au sol, hors de Terra.' };
  PARTS.sampleCan = { name: 'Conteneur d\'échantillons Arche', cat: 'sci', cost: 6000, m: 0.05, h: 0.4, w: 0.4, shape: 'sampleCan', radial: true, sampleCap: 3, r: {}, desc: 'Pelle et boîte scellée : prélève jusqu\'à 3 échantillons au sol (bouton 🤖). Ramène-les sur Terra pour une grosse prime de science.' };
  { const t1 = TECH.find(x => (x.parts || []).includes('armRobot')); if (t1) t1.parts.push('roboBuild', 'sampleCan'); const t2 = TECH.find(x => (x.parts || []).includes('yard')) || t1; if (t2) t2.parts.push('atlasBot', 'regoPrint'); }
  { const T0 = n => TEMPLATES.find(t => t.name === n), clone = o => JSON.parse(JSON.stringify(o));
    const bs = T0('Base Séléné'); if (bs) { const t = clone(bs); t.name = 'Constructeur robotisé Dédale'; t.note = 'Atterrisseur sans équipage avec bras constructeur, robot Atlas et imprimante à régolithe : pose-le, puis ouvre 🤖 → Plan de base. Il bâtit seul, télécommandé depuis Terra.'; t.parts[0].rad = (t.parts[0].rad || []).concat([{ id: 'roboBuild', n: 1, r: {} }, { id: 'atlasBot', n: 1, r: {} }, { id: 'regoPrint', n: 1, r: {} }]); if (!t.parts.some(p => (p.rad || []).some(q => PARTS[q.id] && PARTS[q.id].ant))) t.parts[0].rad.push({ id: 'antFalcon', n: 1, r: {} }); TEMPLATES.push(t); }
    const sr = T0('Sonde Tour de Séléné'); if (sr) { const t = clone(sr); t.name = 'Retour d\'échantillons Arche'; t.note = 'Se pose, prélève des échantillons (🤖 → Prélever) et revient sur Terra : la science des échantillons rapportés est triplée.'; t.parts[0].rad = (t.parts[0].rad || []).concat([{ id: 'sampleCan', n: 1, r: {} }]); if (!t.parts.some(p => (p.rad || []).some(q => PARTS[q.id] && PARTS[q.id].ant))) t.parts[0].rad.push({ id: 'antFalcon', n: 1, r: {} }); TEMPLATES.push(t); } }

  /* ---------- Liaison et délai du signal ---------- */
  window.roboLink = function (v) { if (sandbox()) return true; try { if (v.id === U().active) return !!v.signal; const c = commSolve(v); return !!(c && c.ok); } catch (e) { return true; } };
  window.sigDelay = function (v) { if (!UIP.sigDelay) return 0; try { if (vSys(v) !== 'helios') return 20 * 60; const t = U().t, a = vAbs(v, t), b = bodyAbs(BODIES.terra, t); return Math.min(3 * 3600, Math.hypot(a.x - b.x, a.y - b.y) / 299792458); } catch (e) { return 0; } };
  // une sonde avec un bras constructeur peut devenir une base
  const _cc = window.colonyCand; window.colonyCand = v => (_cc && _cc(v)) || !!(v && !v.dead && v.kind === 'ship' && v.landed && v.body !== 'terra' && hasD(v, 'builder'));

  /* ---------- Stations et laboratoires sans équipage : 2,5× plus lents ---------- */
  const _ind = industryStep; industryStep = function (v, dt, powered) { return _ind(v, uncrewed(v) ? dt / ROBO : dt, powered); };
  const _lab = labRateOf; labRateOf = function (v) { if (!uncrewed(v)) return _lab(v); let r = 0; for (const { p, d } of labParts(v)) r += d.lab.rate * p.n; return r / ROBO * (v._heatEff == null ? 1 : v._heatEff); };

  /* ---------- Tâches robotiques (rover, drone, prélèvement) ---------- */
  const speedOf = v => uncrewed(v) ? ROBO : 1, nameOf = a => a ? a.name : '?';
  function job(v, kind, days, data) { const dl = uncrewed(v) ? sigDelay(v) : 0, t = U().t; v.rjob = Object.assign({ kind, t0: t + dl, t1: t + dl + days * DAY * speedOf(v) }, data || {}); save(); return v.rjob; }
  function finishJob(v) { const J = v.rjob; v.rjob = null; const b = BODIES[v.body];
    if (J.kind === 'sample') { const can = canOf(v); if (!can) return; (can.smp = can.smp || []).push({ b: v.body, bi: biomeOf(b, Math.atan2(v.y, v.x), v.pl) || b.name, t: U().t }); note('🧪 ' + esc(v.name) + ' : échantillon prélevé (' + esc(can.smp[can.smp.length - 1].bi) + ', ' + esc(b.name) + '). Ramène-le sur Terra !'); logEvent('🧪 Échantillon prélevé sur ' + b.name + ' par ' + v.name); }
    if (J.kind === 'drone') { const bis = (b.biomes || [b.name]).slice(); G.droneB = G.droneB || {}; let n = 0, sci = 0; for (const bi of bis) { const k = v.body + '|' + bi; if (G.droneB[k]) continue; if (n >= 3) break; G.droneB[k] = U().t; n++; sci += Math.round(4 + 3 * (b.xp || 1)); }
      if (usesScience()) G.science += sci; completeMission('drone1'); note(n ? '🚁 Survol de ' + esc(b.name) + ' terminé : ' + n + ' région(s) cartographiée(s) · +' + sci + ' 🔬' : '🚁 Survol terminé : toutes les régions de ' + esc(b.name) + ' sont déjà cartographiées.', true); logEvent('🚁 Drone ' + v.name + ' : survol de ' + b.name); }
    save(); }
  function canOf(v) { let c = null; forEachInst(v.parts, (p, d) => { if (d.sampleCap && (!c || (p.smp || []).length < d.sampleCap)) c = p; }); return c; }
  const canRoom = v => { let r = 0; forEachInst(v.parts, (p, d) => { if (d.sampleCap) r += d.sampleCap * (p.n || 1) - (p.smp || []).length; }); return r; };
  const samplesOf = v => { const L = []; forEachInst(v.parts, p => { for (const s of p.smp || []) L.push(s); }); return L; };

  // aller vers une anomalie : le rover roule 4 km par étape (0,2 jour avec équipage, 0,5 jour en robot)
  function goStep(v) { const a = ANOMS.find(x => x.id === v.roverGoal); if (!a || a.body !== v.body || !v.landed) { v.roverGoal = null; return; } const t = U().t; if (t < (v.goNext || 0)) return;
    if (resTotal(v, 'EC') < 4 && !sandbox()) return; resDraw(v, 'EC', 3); v.goNext = t + 0.2 * DAY * speedOf(v); const b = BODIES[v.body], th0 = Math.atan2(v.y, v.x), d = angDiff(a.th, th0), dist = Math.abs(d) * b.R;
    const step = Math.min(dist, 4000), th = dist <= 4000 ? a.th + 120 / b.R * Math.sign(d || 1) * -1 : th0 + Math.sign(d) * step / b.R, S = surfaceAt(b, th, v.pl); if (S.water) { v.roverGoal = null; note('🌊 ' + esc(v.name) + ' : de l\'eau bloque la route vers ' + esc(a.name) + '.'); return; }
    const r = S.r + 1.2; v.x = Math.cos(th) * r; v.y = Math.sin(th) * r; v.vx = 0; v.vy = 0; v.roverKm = (v.roverKm || 0) + step / 1000; (v.trail = v.trail || []).push(th); if (v.trail.length > 400) v.trail.shift();
    if (dist <= 4000) { v.roverGoal = null; G.robo = G.robo || {}; note('🚙 ' + esc(v.name) + ' est arrivé à destination sur ' + esc(b.name) + '.', true); logEvent('🚙 ' + v.name + ' arrive à ' + (G.anom && G.anom[a.id] ? a.name : 'la zone d\'intérêt')); } }

  /* ---------- Échantillons rapportés sur Terra ---------- */
  function sampleReturn(v) { const L = []; forEachInst(v.parts, p => { if (p.smp && p.smp.length) { L.push(...p.smp); p.smp = []; } }); if (!L.length) return; G.robo = G.robo || {}; G.smpBodies = G.smpBodies || {}; let sci = 0, funds = 0;
    for (const s of L) { const b = BODIES[s.b], first = !G.smpBodies[s.b + '|' + s.bi]; G.smpBodies[s.b + '|' + s.bi] = 1; const base = 15 + 12 * (b.xp || 1); sci += Math.round(base * (first ? 3 : 1)); funds += 20000 * (b.xp || 1); stage(s.b, 'sample'); }
    if (usesScience()) G.science += sci; if (usesFunds()) G.funds += funds; completeMission('sampleRet'); if (L.some(x => x.b === 'selene')) completeMission('mReturn'); note('🧪 <b>' + L.length + ' échantillon(s) rapporté(s) sur Terra</b> par ' + esc(v.name) + ' : +' + sci + ' 🔬' + (usesFunds() ? ' · +' + money(funds) : '') + ' (×3 pour chaque nouvelle région).', true); logEvent('🧪 Retour d\'échantillons : ' + L.map(s => BODIES[s.b].name).join(', ')); save(); }

  /* ---------- Programme robotique : étapes par astre ---------- */
  const STG = [['orb', '🛰', 'Orbiteur'], ['land', '🛬', 'Atterrisseur'], ['rover', '🚙', 'Rover'], ['sample', '🧪', 'Échantillons'], ['base', '🏗', 'Base robotisée'], ['human', '🧑‍🚀', 'Humains']];
  function stage(b, k) { G.robo = G.robo || {}; const R = G.robo[b] = G.robo[b] || {}; if (R[k]) return false; R[k] = U().t; const B = BODIES[b], i = STG.findIndex(s => s[0] === k), xp = B.xp || 1, f = Math.round(25000 * xp * (1 + i * 0.5)), sc = Math.round(5 * xp * (1 + i * 0.5));
    if (usesFunds()) G.funds += f; if (usesScience()) G.science += sc; addRep(2 + i); const S = STG[i]; note(S[1] + ' <b>Programme robotique · ' + esc(B.name) + '</b> : ' + S[2] + ' ✓' + (usesFunds() ? ' · +' + money(f) : '') + (usesScience() ? ' · +' + sc + ' 🔬' : ''), true); logEvent('Programme robotique ' + B.name + ' : ' + S[2]);
    const all = Object.values(G.robo).reduce((s, x) => s + Object.keys(x).filter(z => z !== 'human').length, 0); if (all >= 10) completeMission('robo10');
    if (k === 'land' && b !== 'terra') completeMission('robo1'); if (k === 'rover') completeMission('roboRover'); if (k === 'base') completeMission('roboBase');
    if (k === 'human' && R.land && R.land < R.human) completeMission('precursor');
    const sol = BODY_ORDER.filter(id => solid(id) && id !== 'terra'); if (k === 'land' && sol.every(id => G.robo[id] && G.robo[id].land)) completeMission('roboAll'); save(); return true; }
  MISSIONS.push({ id: 'robo1', name: 'Éclaireur mécanique', desc: 'Poser un vaisseau sans équipage sur un autre monde.', funds: 60000, sci: 30 },
    { id: 'roboRover', name: 'Roues sur un autre monde', desc: 'Faire rouler un rover sans équipage hors de Terra.', funds: 90000, sci: 40 },
    { id: 'sampleRet', name: 'Retour d\'échantillons', desc: 'Rapporter sur Terra un échantillon prélevé par un robot.', funds: 250000, sci: 120 },
    { id: 'roboBase', name: 'Ils ont bâti sans nous', desc: 'Une base de 3 bâtiments construite entièrement par des robots.', funds: 300000, sci: 120 },
    { id: 'precursor', name: 'Les robots d\'abord', desc: 'Faire atterrir des humains là où un robot s\'est posé avant eux.', funds: 150000, sci: 60 },
    { id: 'drone1', name: 'Libellule', desc: 'Cartographier un monde avec un drone à rotor.', funds: 120000, sci: 50 },
    { id: 'robo10', name: 'Programme robotique', desc: 'Réussir 10 étapes du programme robotique.', funds: 500000, sci: 200 },
    { id: 'roboAll', name: 'Explorateur sans pilote', desc: 'Poser un robot sur chaque monde solide de toutes les galaxies.', funds: 20000000, sci: 8000 });

  setInterval(() => { try { if (!G || !U()) return; const t = U().t;
      for (const v of live()) { if (v.kind !== 'ship' || isAst(v)) continue; const b = BODIES[v.body];
        if (v.rjob && t >= v.rjob.t1) finishJob(v);
        if (v.roverGoal && v.id !== U().active) goStep(v);
        if (v.landed && v.body === 'terra' && samplesOf(v).length) sampleReturn(v);
        // imprimante à régolithe
        if (v.landed && v.body !== 'terra' && hasD(v, 'rego')) { const dd = Math.min(10, Math.max(0, (t - (v._regoT || t)) / DAY)); v._regoT = t; if (dd > 0 && (resTotal(v, 'EC') > 5 || sandbox())) { const amt = hasD(v, 'rego') * (uncrewed(v) ? 0.1 : 0.25) * dd, c = G.col && G.col[v.id];
            if (c && c.layout) c.met = Math.min(5 + 10 * c.layout.filter(x => x.k === 'silo' && !x.b1).length, (c.met || 0) + amt); else if (resCap(v, 'MET') > 0) resAdd(v, 'MET', amt); } }
        // programme robotique
        if (!uncrewed(v)) { if (v.landed && v.body !== 'terra' && solid(v.body)) stage(v.body, 'human'); continue; } if (!controllable(v) && !v.landed) continue;
        if (!v.landed && v.body !== 'terra' && b.type !== 'star') { const e = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); if (e.closed && e.rp > b.R + Math.max(b.atmo || 0, (b.hmax || 0) + 1000) && e.ra < (b.soi || Infinity)) stage(v.body, 'orb'); }
        if (v.landed && v.body !== 'terra' && solid(v.body)) { stage(v.body, 'land'); let w = 0; forEachInst(v.parts, (p, d) => { if (d.wheel) w += p.n || 1; }); if (w >= 2) stage(v.body, 'rover');
          const c = G.col && G.col[v.id]; if (c && c.layout && (c.roboN || 0) >= 3) stage(v.body, 'base'); } }
      // la base robotisée accueille les premiers humains : vivres, air et énergie fournis
      for (const id in G.col || {}) { const base = vById(+id), c = G.col[id]; if (!base || base.dead || !base.landed || !c.layout || !(c.roboN > 0)) continue; const has = k => c.layout.some(x => x.k === k && !x.b1);
        for (const o of live()) { if (o === base || o.kind !== 'ship' || !o.landed || o.body !== base.body || !(o.crew || []).length || Math.hypot(o.x - base.x, o.y - base.y) > 3000) continue;
          if (has('serre')) resAdd(o, 'LS', 5); if (has('o2')) resAdd(o, 'O2', 5); if (has('solaire') || has('fission')) resAdd(o, 'EC', 50);
          c.greet = c.greet || {}; if (!c.greet[o.id]) { c.greet[o.id] = t; for (const k of crewOf(o)) k.mor = Math.min(100, (k.mor ?? 70) + 15);
            note('🏠 <b>' + esc(base.name) + ' vous attendait !</b> Les robots ont préparé ' + c.layout.filter(x => !x.b1).length + ' bâtiment(s)' + (has('serre') || has('o2') || has('solaire') || has('fission') ? ' : ' + [has('serre') && 'vivres', has('o2') && 'air', (has('solaire') || has('fission')) && 'énergie'].filter(Boolean).join(', ') + ' fournis à l\'équipage' : '') + '. Moral +15.', true); logEvent('🏠 L\'équipage de ' + o.name + ' rejoint la base robotisée ' + base.name); save(); } } } } catch (e) { } }, 2000);

  /* ---------- Feuille 🤖 du vaisseau ---------- */
  window.openRobot = function (v) { v = v || activeV(); if (!v || v.kind !== 'ship') { toast('Sélectionne un vaisseau.'); return; } const b = BODIES[v.body], rob = uncrewed(v), link = roboLink(v), dl = rob ? sigDelay(v) : 0, t = U().t;
    const J = v.rjob, jobTxt = J ? (t < J.t0 ? '📡 Ordre en route : reçu dans ' + fmtT(J.t0 - t) : ({ sample: '🧪 Prélèvement', drone: '🚁 Survol' }[J.kind] || J.kind) + ' en cours : ' + fmtT(J.t1 - t)) : '';
    let h = `<div class="card" style="padding:8px 10px;font-size:13px"><div>${rob ? '🤖 <b>Sans équipage</b> : télécommandé depuis Terra, tout prend <b>2,5× plus de temps</b>.' : '🧑‍🚀 <b>Équipage à bord</b> : vitesse normale.'}<br>${rob ? (link ? '📡 Liaison avec Terra : OK' + (dl > 1 ? ' · délai ' + fmtT(dl) : '') : '⛔ <b>Pas de liaison</b> : aucun nouvel ordre possible (ajoute une antenne ou un relais).') : ''}${jobTxt ? '<br>⏳ ' + jobTxt : ''}</div></div>`;
    const acts = []; const ok = !rob || link;
    if (v.landed && v.body !== 'terra') {
      if (window.colonyCand(v)) acts.push(['plan', '🏗 Plan de base', (window.builderInfo && builderInfo(v) ? builderInfo(v).txt : 'Aucun constructeur à bord')]);
      if (canOf(v)) acts.push(['sample', '🧪 Prélever un échantillon', canRoom(v) > 0 ? 'Durée ' + fmtT(0.05 * DAY * speedOf(v)) + ' · ' + canRoom(v) + ' place(s)' : 'Conteneur plein : rentre sur Terra']);
      if (hasD(v, 'rotor') && b.atmo) acts.push(['drone', '🚁 Survol automatique', 'Cartographie 3 régions · ' + fmtT(0.3 * DAY * speedOf(v))]);
      let w = 0; forEachInst(v.parts, (p, d) => { if (d.wheel) w += p.n || 1; });
      if (w >= 2) { const near = ANOMS.filter(a => a.body === v.body).map(a => ({ a, d: Math.abs(angDiff(a.th, Math.atan2(v.y, v.x))) * b.R, k: (G.anom && G.anom[a.id]) || (G.anomSeen && G.anomSeen[a.id]) || (G.scanned && G.scanned[a.body]) })).sort((x, y) => x.d - y.d);
        for (const n of near.slice(0, 4)) acts.push(['go:' + n.a.id, '🚙 ' + (n.k ? 'Aller à ' + n.a.name : 'Explorer une zone d\'intérêt'), fmtD(n.d) + ' · environ ' + fmtT(Math.ceil(n.d / 4000) * 0.2 * DAY * speedOf(v)) + (G.anom && G.anom[n.a.id] ? ' · déjà découverte' : '')]);
        if (v.roverGoal) acts.push(['stop', '⏹ Arrêter le trajet', 'Le rover reste sur place']); } }
    const smp = samplesOf(v); if (smp.length) h += `<p style="font-size:13px">🧪 À bord : ${smp.map(s => esc(s.bi) + ' (' + esc(BODIES[s.b].name) + ')').join(', ')} — rapporte-les sur Terra (×3 pour chaque nouvelle région).</p>`;
    h += acts.length ? acts.map(([k, l, d]) => `<button data-ra="${k}" class="apg" style="width:100%;text-align:left" ${ok && !(J && k !== 'plan' && !k.startsWith('go')) ? '' : 'disabled'}><div class="grow"><b>${l}</b><br><small class="muted">${esc(d)}</small></div></button>`).join('') : '<p class="muted">Rien à faire ici : pose le vaisseau sur un autre monde avec un bras constructeur, un conteneur d\'échantillons, des roues ou un rotor.</p>';
    if (v.roverGoal) { const a = ANOMS.find(x => x.id === v.roverGoal); h += `<p style="font-size:12px;color:#9fe0ff">🚙 En route vers ${esc(G.anom && G.anom[a.id] ? a.name : 'la zone d\'intérêt')}${v.id === U().active ? ' : il roule en direct sous tes yeux (accélère le temps pour aller plus vite).' : ''}</p>`; }
    h += '<button id="roProg" style="width:100%;margin-top:8px">📋 Programme robotique de toutes les planètes</button>';
    sheet('🤖 ' + esc(v.name), h, B => { B.querySelector('#roProg').onclick = () => openRoboProg();
      B.querySelectorAll('[data-ra]').forEach(x => x.onclick = () => { const k = x.dataset.ra;
        if (k === 'plan') { closeSheet(); openBasePlan(v); return; }
        if (k === 'sample') { if (canRoom(v) <= 0) return; job(v, 'sample', 0.05); toast('🧪 Prélèvement lancé.'); }
        if (k === 'drone') { job(v, 'drone', 0.3); toast('🚁 Le drone décolle pour son survol.'); }
        if (k === 'stop') { v.roverGoal = null; save(); }
        if (k.startsWith('go:')) { v.roverGoal = k.slice(3); v.autoRover = false; v.goNext = U().t + (rob ? sigDelay(v) : 0); save(); toast('🚙 Trajet programmé.'); }
        openRobot(v); }); }); };

  window.__robo = { job, finishJob, canOf, canRoom, samplesOf, speedOf, uncrewed, stage, hasD };
  window.openRoboProg = function () { const sys = ['helios', 'astree', 'ondine', 'rubis'].filter(s => BODY_ORDER.some(id => BODIES[id] && BODIES[id].sys === s));
    const R = G.robo || {}, nDone = Object.values(R).reduce((s, x) => s + Object.keys(x).length, 0);
    let h = `<p class="muted" style="font-size:12px">Comme les vraies agences spatiales : orbiteur, atterrisseur, rover, retour d'échantillons, base robotisée… puis les humains. Chaque étape rapporte, et une base bâtie par des robots accueille les premiers équipages avec vivres, air et énergie. Sans équipage, tout prend 2,5× plus de temps.</p>
      <label class="apg"><div class="grow"><b>📡 Délai du signal réaliste</b><br><small class="muted">Les ordres aux robots mettent le temps de la lumière pour arriver (quelques minutes pour les planètes lointaines).</small></div><input type="checkbox" id="rpDl" ${UIP.sigDelay ? 'checked' : ''}></label><div class="mono" style="font-size:12px;margin:6px 0">${nDone} étape(s) réussie(s)</div>`;
    for (const s of sys) { const ids = BODY_ORDER.filter(id => BODIES[id] && BODIES[id].sys === s && BODIES[id].type !== 'star' && id !== 'terra'); if (!ids.length) continue; h += `<div class="sec">${esc(BODIES[s] ? BODIES[s].name : s)}</div>`;
      h += ids.map(id => { const r = R[id] || {}, st = BODIES[id].type === 'gas' ? STG.slice(0, 1) : STG; return `<div class="apg" style="padding:6px 8px"><div class="grow"><b>${esc(BODIES[id].name)}</b></div><div style="letter-spacing:2px">${st.map(x => `<span title="${x[2]}" style="opacity:${r[x[0]] ? 1 : 0.22}">${x[1]}</span>`).join('')}</div></div>`; }).join(''); }
    sheet('📋 Programme robotique', h, B => { B.querySelector('#rpDl').onchange = e => { UIP.sigDelay = e.target.checked; uipSave(); }; }); };

  /* ---------- Boutons ---------- */
  { const side = document.querySelector('#sideBtns'); if (side) { const b = document.createElement('button'); b.id = 'bRobo'; b.setAttribute('aria-label', 'Robots'); b.textContent = '🤖'; b.onclick = () => openRobot(activeV()); side.appendChild(b); } }
  const grid = document.querySelector('.hub-grid'), opt = grid && grid.querySelector('[data-go="options"]');
  if (grid) { const b = document.createElement('button'); b.className = 'fac'; b.innerHTML = '<span class="ic" style="display:flex;align-items:center;justify-content:center;font-size:22px">🤖</span><span class="t">Programme robotique</span><span class="d">Explorer sans équipage</span>'; b.onclick = () => openRoboProg(); grid.insertBefore(b, opt || null); }
})();
