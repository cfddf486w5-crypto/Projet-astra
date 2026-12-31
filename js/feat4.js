'use strict';
/* =====================================================================
   v28 — contenu : nouveaux contrats (tourisme, échantillons, prospection,
   constellations, survols rasants, records) et nouveaux jalons.
   ===================================================================== */
(function () {
  /* Points ronds partout : si une texture de particule ne se charge pas (vu sur iPhone), on garde un disque au lieu d'un carré. */
  if (typeof THREE !== 'undefined' && THREE.PointsMaterial) THREE.PointsMaterial.prototype.onBeforeCompile = function (sh) { if (!this.sizeAttenuation && this.size < 3) return;
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec2 q = gl_PointCoord - 0.5; if (dot(q, q) > 0.25) discard; }'); };
  const de = b => (b.type === 'star' ? 'd\'' : 'de ');
  const TN = ['Mme Lavoie', 'M. Bouchard', 'Mme Gagnon', 'M. Côté', 'Mme Pelletier', 'M. Roy', 'Mme Morin', 'M. Gauthier', 'la famille Tremblay', 'un groupe d\'étudiants'];

  /* ---------- Jalons ---------- */
  MISSIONS.push(
    { id: 'grandTour', name: 'Grand tour', desc: 'Entrer dans la sphère d\'influence de toutes les planètes d\'Hélios (une seule mission ou plusieurs).', funds: 3000000, sci: 1500 },
    { id: 'sunGraze', name: 'Icare', desc: 'Passer à moins de 5 rayons d\'Hélios avec un vaisseau intact.', funds: 900000, sci: 500 },
    { id: 'deepSpace', name: 'Aux confins', desc: 'Dépasser l\'orbite de la planète la plus lointaine d\'Hélios.', funds: 1200000, sci: 600 },
    { id: 'speed30', name: 'Plus vite que tout', desc: 'Atteindre 30 km/s par rapport à l\'étoile.', funds: 700000, sci: 300 },
    { id: 'longHaul', name: 'Longue mission', desc: 'Garder un équipage vivant 100 jours d\'affilée hors de Terra.', funds: 1500000, sci: 700 },
    { id: 'tourist1', name: 'Premier touriste', desc: 'Remplir un contrat de tourisme spatial.', funds: 250000, sci: 40 },
    { id: 'sample1', name: 'Échantillon ramené', desc: 'Remplir un contrat de retour d\'échantillon.', funds: 400000, sci: 150 },
    { id: 'constel', name: 'Constellation', desc: 'Remplir un contrat de constellation relais.', funds: 500000, sci: 120 },
    { id: 'allMoons', name: 'Cartographe des lunes', desc: 'Se poser sur 6 lunes différentes.', funds: 2500000, sci: 1200 },
  );

  /* ---------- Contrats ---------- */
  const _gen = genContract;
  genContract = function () {
    if (Math.random() < 0.45) { const C = genNew(); if (C && !G.contracts.offers.concat(G.contracts.active).some(o => o.title === C.title)) return C; }
    return _gen();
  };
  function genNew() {
    const bodies = cBodies().filter(id => BODIES[id].type !== 'star'), types = ['lowpass'];
    if (G.missions.orbit) types.push('tour', 'record'); if (G.missions.space) types.push('constel');
    if (bodies.some(id => id !== 'terra' && landable(id))) types.push('sample', 'prospect');
    const mult = 1 + Math.max(0, G.rep || 0) / 1000;
    for (let k = 0; k < 20; k++) {
      const type = types[Math.floor(Math.random() * types.length)], B = bodies[Math.floor(Math.random() * bodies.length)], b = BODIES[B], xp = b.xp || 1, name = b.name;
      const C = { id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), type, body: B, t: U().t, dur: cDur(B) * 1.3, rep: 5 + xp * 2 };
      if (type === 'tour') { const N = [1, 2, 3, 4][Math.floor(Math.random() * 4)], orb = B === 'terra' || Math.random() < 0.5, who = TN[Math.floor(Math.random() * TN.length)];
        Object.assign(C, { N, orb, who, title: '🎟 Tourisme : ' + (orb ? 'orbite ' : 'survol ') + de(b) + name, desc: who + ' paie pour voir ' + name + ' de près. Emmène au moins ' + N + ' astronaute(s) ' + (orb ? 'en orbite ' : 'dans la sphère d\'influence ') + de(b) + name + ', puis ramène-les vivants sur Terra.', funds: Math.round((40000 + 30000 * N) * xp), sci: 0 }); }
      else if (type === 'sample') { if (B === 'terra' || !landable(B)) continue; Object.assign(C, { title: '🧪 Échantillon de ' + name, desc: 'Se poser sur ' + name + ', puis ramener ce même vaisseau (ou sa capsule) posé sur Terra.', funds: Math.round(70000 * xp), sci: 30 * xp }); }
      else if (type === 'prospect') { if (B === 'terra' || !landable(B)) continue; const Q = [1, 2, 4][Math.floor(Math.random() * 3)]; Object.assign(C, { Q, title: '⛏ Prospection sur ' + name, desc: 'Avoir au moins ' + Q + ' t de minerai à bord d\'un vaisseau posé sur ' + name + ' (foreuse et réservoir de minerai).', funds: Math.round(50000 * xp + 20000 * Q), sci: 10 * xp }); }
      else if (type === 'constel') { const N = [2, 3, 4][Math.floor(Math.random() * 3)]; Object.assign(C, { N, title: '📡 Constellation ' + de(b) + name, desc: 'Avoir en même temps ' + N + ' sondes sans équipage, avec antenne, en orbite stable ' + de(b) + name + '.', funds: Math.round(30000 * N * xp), sci: 6 * xp * N }); }
      else if (type === 'lowpass') { if (B === 'terra') continue; const A = Math.round(((b.atmo || 0) + (b.hmax || 2000) * 2 + b.R * 0.05) / 1000) * 1000; Object.assign(C, { A, title: '🔭 Survol rasant ' + de(b) + name, desc: 'Passer à moins de ' + fmtD(A) + ' d\'altitude au-dessus ' + de(b) + name + ' sans s\'écraser (photos haute résolution).', funds: Math.round(28000 * xp), sci: 12 * xp }); }
      else if (type === 'record') { if (B !== 'terra') continue; const A = [500, 2000, 10000, 40000][Math.floor(Math.random() * 4)]; Object.assign(C, { A, title: '🏁 Record : apoapside ' + fmtD(A * 1000) + ' autour de Terra', desc: 'Un vaisseau avec équipage en orbite de Terra avec une apoapside d\'au moins ' + fmtD(A * 1000) + '.', funds: 30000 + A * 20, sci: 8 }); }
      else continue;
      C.funds = Math.round(C.funds * mult / 100) * 100; C.adv = Math.round(C.funds * 0.2 / 100) * 100; return C;
    }
    return null;
  }
  const _met = contractMet;
  contractMet = function (c) {
    const V = U().vessels.filter(v => !v.dead && !(typeof isAst === 'function' && isAst(v))), b = BODIES[c.body];
    const inOrbit = v => { if (v.landed || v.kind !== 'ship' || v.body !== c.body) return false; const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); return el.closed && el.ra < b.soi && el.rp > b.R + (b.atmo || b.hmax + 500); };
    const alive = v => (v.crew || []).filter(id => { const k = G.crew.find(x => x.id === id); return k && k.status !== 'dead'; }).length;
    c.mark = c.mark || {};
    switch (c.type) {
      case 'tour': for (const v of V) { if (v.kind !== 'ship' || alive(v) < c.N) continue; if (v.body === c.body && (!c.orb || inOrbit(v))) c.mark[v.id] = 1; if (c.mark[v.id] && v.landed && v.body === 'terra' && (v.landT || 0) > c.accT) { if (partFlagId(v, 'touristCab') && !c.bonus) { c.bonus = 1; c.funds = Math.round(c.funds * 1.5); } completeMission('tourist1'); return true; } } return false;
      case 'sample': for (const v of V) { if (v.kind !== 'ship') continue; if (v.landed && v.body === c.body && (v.landT || 0) >= c.accT) c.mark[v.id] = 1; if (c.mark[v.id] && v.landed && v.body === 'terra') { completeMission('sample1'); return true; } } return false;
      case 'prospect': return V.some(v => v.kind === 'ship' && v.landed && v.body === c.body && resTotal(v, 'ORE') >= c.Q);
      case 'constel': { const n = V.filter(v => v.kind === 'ship' && !(v.crew || []).length && probeLevel(v) && inOrbit(v) && antPower(v).p > 0).length; if (n >= c.N) { completeMission('constel'); return true; } return false; }
      case 'lowpass': return V.some(v => v.kind === 'ship' && !v.landed && v.body === c.body && altOf(v) > 0 && altOf(v) < c.A * (partFlagId(v, 'telescope') ? 3 : 1));
      case 'record': return V.some(v => { if (v.kind !== 'ship' || !alive(v) || !inOrbit(v)) return false; const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); return el.ra - b.R >= c.A * 1000; });
    }
    return _met(c);
  };

  /* ---------- Suivi des jalons ---------- */
  function tick() {
    if (typeof G === 'undefined' || !G.u) return; G.visits = G.visits || {}; G.landedOn = G.landedOn || {}; const t = U().t, H = BODIES.helios;
    for (const v of U().vessels) { if (v.dead || v.kind !== 'ship' || (typeof isAst === 'function' && isAst(v)) || v.relic || !(v.crew || []).length && !probeLevel(v)) continue; const b = BODIES[v.body]; G.visits[v.body] = 1; if (v.landed && b.parent && BODIES[b.parent].type !== 'star') G.landedOn[v.body] = 1;
      if (b.type === 'star' && b.id === 'helios' && Math.hypot(v.x, v.y) < H.R * 5) completeMission('sunGraze');
      if (b.type === 'star') { const sp = Math.hypot(v.vx, v.vy); if (sp > 30000) completeMission('speed30'); if (b.id === 'helios') { const far = Math.max(...BODY_ORDER.filter(id => BODIES[id].parent === 'helios').map(id => BODIES[id].orbitR)); if (Math.hypot(v.x, v.y) > far * 1.05) completeMission('deepSpace'); } }
      if ((v.crew || []).length && v.body !== 'terra') { v.awayT = v.awayT || t; if (t - v.awayT > 100 * DAY) completeMission('longHaul'); } else if (v.body === 'terra' && v.landed) v.awayT = 0; }
    const planets = BODY_ORDER.filter(id => BODIES[id].parent === 'helios' && BODIES[id].type !== 'star'); if (planets.every(id => G.visits[id])) completeMission('grandTour');
    if (Object.keys(G.landedOn).length >= 6) completeMission('allMoons');
    // télescope orbital : science passive
    G.scopeT = G.scopeT || {}; const last = G.scopeLast || t; G.scopeLast = t; const dt = Math.max(0, Math.min(t - last, 30 * DAY));
    if (dt > 0) for (const v of U().vessels) { if (v.dead || v.kind !== 'ship' || v.landed || !partFlagId(v, 'telescope')) continue; const b = BODIES[v.body]; if (b.type === 'star' && !G.missions.orbit) continue;
      const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); if (!el.closed || el.rp < b.R + (b.atmo || b.hmax + 500)) continue; const used = G.scopeT[v.body] || 0; if (used >= 10 * DAY) continue;
      const add = Math.min(dt, 10 * DAY - used); G.scopeT[v.body] = used + add; const before = Math.floor(used / DAY), after = Math.floor((used + add) / DAY);
      if (after > before && typeof usesScience === 'function' && usesScience()) { G.science += after - before; if (after >= 10) note('🔭 ' + v.name + ' a terminé l\'observation de ' + b.name + ' (+10 🔬 au total).'); } }
  }
  setInterval(() => { try { tick(); } catch (e) { console.error(e); } }, 2000);
})();
