'use strict';
/* =====================================================================
   Carrière : installations améliorables, réputation, contrats
   aléatoires, recherche en laboratoire.
   ===================================================================== */
const FACS = {
  hangar: { name: 'Hangar d\'assemblage', ic: 'hangar', costs: [0, 90000, 600000], eff: ['30 pièces au maximum', '255 pièces au maximum', 'Pièces illimitées'] },
  pad: { name: 'Pas de tir', ic: 'flag', costs: [0, 70000, 700000], eff: ['18 t au décollage', '140 t au décollage', 'Masse illimitée'] },
  track: { name: 'Station de suivi', ic: 'radar', costs: [0, 60000, 500000], eff: ['Réseau au sol 2 G · pas de nœuds de manœuvre ni de prédiction de rencontres', 'Réseau au sol 50 G · nœuds de manœuvre et rencontres', 'Réseau au sol 250 G'] },
  crew: { name: 'Centre des astronautes', ic: 'crew', costs: [0, 40000, 300000], eff: ['5 astronautes · sortie EVA seulement au sol de Terra', '12 astronautes · EVA partout · drapeaux', 'Effectif illimité'] },
  rd: { name: 'Recherche & Développement', ic: 'atom', costs: [0, 80000, 600000], eff: ['Technologies jusqu\'à 100 🔬', 'Technologies jusqu\'à 500 🔬', 'Toutes les technologies'] },
  mc: { name: 'Contrôle de mission', ic: 'book', costs: [0, 50000, 400000], eff: ['2 contrats actifs', '7 contrats actifs', 'Contrats illimités'] },
};
const LIMITS = { parts: [30, 255, Infinity], mass: [18, 140, Infinity], dsn: [2e9, 5e10, 2.5e11], roster: [5, 12, Infinity], tech: [100, 500, Infinity], contracts: [2, 7, Infinity] };
const LIMFAC = { parts: 'hangar', mass: 'pad', dsn: 'track', roster: 'crew', tech: 'rd', contracts: 'mc' };
function facLevel(k) { if (G.mode !== 'career') return 3; return (G.fac && G.fac[k]) || 1; }
function lim(k) { return LIMITS[k][facLevel(LIMFAC[k]) - 1]; }
function dsnPower() { return lim('dsn'); }
function upgradeFac(k) {
  const L = facLevel(k); if (L >= 3) return 'Déjà au niveau maximum.'; const c = FACS[k].costs[L];
  if (G.funds < c) return 'Fonds insuffisants : il faut ' + c.toLocaleString('fr-CA') + ' $.';
  G.funds -= c; G.fac = G.fac || {}; G.fac[k] = L + 1; logEvent(FACS[k].name + ' amélioré au niveau ' + (L + 1)); save(); return null;
}
function addRep(x) { G.rep = clamp((G.rep || 0) + x, -1000, 1000); }
function partCount(design) { let n = 0; for (const e of design) { n++; for (const g of e.rad || []) n += g.n; } return n; }

/* ---------------- Recherche en laboratoire ---------------- */
function labOn(v) { return labParts(v).some(x => !x.d.lab.auto) && crewOf(v).length > 0; }
function labResearch(v, dt) {
  if (v.kind === 'ship') passiveLab(v, dt);
  if (v.kind !== 'ship' || !(v.labPts > 0) || !labOn(v)) return;
  let rate = 0; for (const k of crewOf(v)) rate += k.role === 'scientifique' ? 8 * (stars(k.xp) + 1) : 3; if (partFlagId(v, 'labHypatie')) rate *= 2; rate *= 1 + 0.25 * Math.max(0, labParts(v).filter(x => !x.d.lab.auto).length - 1);
  rate *= v._heatEff == null ? 1 : v._heatEff; const p = Math.min(v.labPts, rate * dt / DAY); v.labPts -= p; v.labSci = (v.labSci || 0) + p;
}
function labAnalyze(v, d) { if (!labOn(v)) return 'Il faut un laboratoire habité (au moins un·e astronaute) à bord.'; if ((v.labPts || 0) > 3000) return 'Le laboratoire est plein (3 000 points en attente).';
  v.labPts = (v.labPts || 0) + d.cap * 2.5; v.data = v.data.filter(x => x !== d); freeExpFor(v, d); return null; }
function labTransmit(v) { if (!v.signal) return 'Aucune liaison radio avec Terra.'; const s = v.labSci || 0; if (s < 0.1) return 'Aucun résultat à transmettre.'; if (usesScience()) G.science += s; v.labSci = 0; completeMission('firstSci'); return s; }

/* ---------------- Contrats ---------------- */
const FN2 = ['Mila', 'Théo', 'Anouk', 'Bastien', 'Yara', 'Omar', 'Clémence', 'Rafael', 'Aya', 'Lou', 'Wassim', 'Léonie', 'Ines', 'Jules'];
const LN2 = ['Bélanger', 'Fournier', 'Haddad', 'Leroux', 'Mbeki', 'Ortega', 'Paquette', 'Quintal', 'Renaud', 'Sauvé', 'Tanaka', 'Vachon'];
const rnd = a => a[Math.floor(Math.random() * a.length)];
function cBodies() {
  const m = G.missions, L = ['terra'];
  if (m.orbit) L.push('selene', 'minara');
  if (m.soi || m.mOrbit) L.push('vespera', 'rubra', 'keron', 'cendre');
  if (m.soi || m.mOrbit) L.push('delos');
  if (m.rubra || m.vespera) L.push('jovis', 'thalassa', 'glacia', 'nevee', 'eolys');
  if (m.jovis || m.eolys) L.push('nyx', 'erebe', 'orphee', 'lyre');
  if (m.jump1) L.push('braise', 'eden', 'luciole', 'titanide', 'opaline');
  if (m.ondine || G.sig3) L.push('mirage', 'abysse', 'colosse', 'nacre');
  if (m.rubis) L.push('grenat', 'cinabre', 'sombre');
  return L;
}
const landable = id => { const b = BODIES[id]; return b.type !== 'star' && b.type !== 'gas'; };
function cDur(id) { const b = BODIES[id]; if (id === 'terra') return 20 * DAY; if (b.parent === 'terra') return 80 * DAY; if (b.parent === 'helios') return b.orbitR > 3e10 ? 1500 * DAY : 500 * DAY; return 1500 * DAY; }
function sitsFor(b) { const s = ['proche', 'loin']; if (b.atmo) s.push('basse', 'haute'); if (landable(b.id)) s.push('sol'); if (b.sea) s.push('eau'); return s; }
function genContract() {
  const bodies = cBodies(), tech = sandbox() || 0, types = [];
  if (!G.missions.orbit) types.push('alt', 'alt', 'test', 'orbit');
  types.push('orbit', 'flyby', 'land', 'science', 'science', 'test', 'flag'); if (G.missions.space) types.push('sat', 'rescue');
  if (G.tech.stations) types.push('station'); if (G.tech.bases) types.push('base'); if (G.tech.sepBasics || G.tech.ionTech) types.push('sep'); if (G.tech.stasis) types.push('stasisT'); if (G.tech.cryoFuel) types.push('cryoT');
  if (Math.random() < 0.4) { const C = genInfraContract(); if (C && !G.contracts.offers.concat(G.contracts.active).some(o => o.title === C.title)) { const mult = 1 + Math.max(0, G.rep || 0) / 1000; C.funds = Math.round(C.funds * mult / 100) * 100; C.adv = Math.round(C.funds * 0.2 / 100) * 100; return C; } }
  for (let tries = 0; tries < 30; tries++) {
    const type = rnd(types); let B = rnd(bodies); const b = BODIES[B], xp = b.xp || 1, mult = 1 + Math.max(0, G.rep || 0) / 1000;
    const C = { id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), type, body: B, t: U().t, dur: cDur(B), rep: 4 + xp * 2 };
    const name = b.name, de = b.type === 'star' ? 'd\'' : 'de ';
    if (type === 'alt') { if (B !== 'terra') continue; const X = rnd([8, 15, 25, 40, 60]); Object.assign(C, { X, title: 'Atteindre ' + X + ' km d\'altitude', desc: 'Un vaisseau doit dépasser ' + X + ' km au-dessus de Terra.', funds: 6000 + X * 250, sci: 2 }); }
    else if (type === 'test') { const pool = Object.keys(PARTS).filter(id => partUnlocked(id) && ['eng', 'elec', 'struct', 'util', 'fuel', 'power', 'comm'].includes(PARTS[id].cat)); if (!pool.length) continue; const P = rnd(pool), sit = rnd(sitsFor(b).filter(s => s !== 'eau'));
      Object.assign(C, { P, sit, title: 'Essai : ' + PARTS[P].name, desc: 'Emporter « ' + PARTS[P].name + ' » ' + SITS[sit] + ' ' + de + name + '.', funds: 4000 + 6000 * xp, sci: 3 * xp }); }
    else if (type === 'orbit') { if (b.type === 'star') continue; Object.assign(C, { title: 'Orbite autour ' + de + name, desc: 'Placer un vaisseau en orbite stable autour ' + de + name + '.', funds: 15000 * xp + 5000, sci: 8 * xp }); }
    else if (type === 'sat') { if (b.type === 'star') continue; const lo = (b.atmo || b.hmax + 3000) + b.R * 0.1, hi = Math.min(b.R * 3, b.soi * 0.35), A = Math.round((lo + Math.random() * (hi - lo)) / 1000) * 1000;
      Object.assign(C, { A, title: 'Satellite autour ' + de + name, desc: 'Sonde sans équipage, avec antenne, en orbite entre ' + fmtD(A * 0.85) + ' et ' + fmtD(A * 1.15) + ' d\'altitude (périapside et apoapside).', funds: 25000 * xp, sci: 6 * xp }); }
    else if (type === 'flyby') { if (B === 'terra') continue; Object.assign(C, { title: 'Survol ' + de + name, desc: 'Entrer dans la sphère d\'influence ' + de + name + '.', funds: 20000 * xp, sci: 8 * xp }); }
    else if (type === 'land') { if (B === 'terra' || !landable(B)) continue; Object.assign(C, { title: 'Se poser sur ' + name, desc: 'Poser n\'importe quel vaisseau sur ' + name + '.', funds: 35000 * xp, sci: 12 * xp }); }
    else if (type === 'flag') { if (B === 'terra' || !landable(B)) continue; Object.assign(C, { title: 'Drapeau sur ' + name, desc: 'Planter un drapeau sur ' + name + ' lors d\'une sortie.', funds: 30000 * xp, sci: 10 * xp }); }
    else if (type === 'science') { const exps = ['temp', 'baro', 'crew', 'grav', 'seis', 'bio'].filter(e => partUnlocked(e === 'crew' ? 'capsule1' : ({ temp: 'expTemp', baro: 'expBaro', grav: 'expGrav', seis: 'expSeis', bio: 'expBio' })[e])); if (!exps.length) continue;
      const E = rnd(exps), sits = EXPS[E].sits.filter(s => sitsFor(b).includes(s)); if (!sits.length) continue; const sit = rnd(sits);
      Object.assign(C, { E, sit, base: subjSum(E, B, sit), title: EXPS[E].name + ' ' + SITS[sit] + ' ' + de + name, desc: 'Obtenir de nouvelles données « ' + EXPS[E].name + ' » ' + SITS[sit] + ' ' + de + name + ' (transmises ou rapportées).', funds: 8000 * xp, sci: 6 * xp }); }
    else if (type === 'rescue') { if (!['terra', 'selene', 'minara'].includes(B)) continue; const nm = rnd(FN2) + ' ' + rnd(LN2);
      Object.assign(C, { who: nm, title: 'Sauvetage de ' + nm, desc: nm + ' est bloqué·e dans une capsule en orbite ' + de + name + '. Ramène cette personne vivante sur Terra : elle rejoindra ton équipe.', funds: 30000 * xp, sci: 0, rep: 15 + xp * 3 }); }
    else if (type === 'station') { if (b.type === 'star') continue; const N = rnd([4, 6, 8]); Object.assign(C, { N, title: 'Station autour ' + de + name, desc: 'Une station en orbite ' + de + name + ' avec au moins ' + N + ' places et un module de station.', funds: 60000 * xp, sci: 20 * xp }); }
    else if (type === 'base') { if (B === 'terra' || !landable(B)) continue; const N = rnd([4, 6, 8]); Object.assign(C, { N, title: 'Base sur ' + name, desc: 'Une base au sol de ' + name + ' avec un module de base et au moins ' + N + ' places au total (modules reliés).', funds: 80000 * xp, sci: 25 * xp }); }
    else if (type === 'sep') { if (B === 'terra' || b.type === 'star') continue; Object.assign(C, { title: 'Mission électrique vers ' + name, desc: 'Placer en orbite ' + de + name + ' un vaisseau à propulsion électrique qui a brûlé au moins 50 kg de xénon.', funds: 30000 * xp + 20000, sci: 12 * xp }); }
    else if (type === 'stasisT') { if (B === 'terra' || b.type === 'star') continue; const N = rnd([2, 3, 4]); Object.assign(C, { N, title: 'Passagers endormis vers ' + name, desc: 'Amener dans la sphère d\'influence ' + de + name + ' un vaisseau avec au moins ' + N + ' astronautes en hibernation.', funds: 50000 * xp, sci: 15 * xp, rep: 10 + xp * 3 }); }
    else if (type === 'cryoT') { if (b.type === 'star') continue; const D = rnd([10, 20, 40]); Object.assign(C, { D, title: 'Dépôt cryogénique ' + (B === 'terra' ? 'en orbite de Terra' : 'autour ' + de + name), desc: 'Garder au moins 2 t d\'ergols cryogéniques en orbite ' + de + name + ' pendant ' + D + ' jours (refroidissement obligatoire).', funds: 20000 * xp + D * 1500, sci: 5 * xp }); }
    C.funds = Math.round(C.funds * mult / 100) * 100; C.adv = Math.round(C.funds * 0.2 / 100) * 100;
    if (G.contracts.offers.concat(G.contracts.active).some(o => o.title === C.title)) continue;
    return C;
  }
  return null;
}
function subjSum(E, B, sit) { const pre = E + '@' + B + '.' + sit; let s = 0; for (const k in G.subjects) if (k === pre || k.startsWith(pre + '.')) s += G.subjects[k]; return s; }
function refreshOffers() {
  if (G.mode !== 'career') return; const C = G.contracts, now = U().t;
  C.offers = C.offers.filter(o => now - o.t < 10 * DAY);
  let n = 0; while (C.offers.length < 5 && n++ < 12) { const c = genContract(); if (c) C.offers.push(c); }
}
function acceptContract(id) {
  const C = G.contracts, c = C.offers.find(o => o.id === id); if (!c) return 'Contrat introuvable.';
  if (C.active.length >= lim('contracts')) return 'Trop de contrats actifs : améliore le Contrôle de mission.';
  C.offers = C.offers.filter(o => o !== c); c.accT = U().t; C.active.push(c); G.funds += c.adv || 0;
  if (c.type === 'rescue') spawnRescue(c);
  infraBaseline(c);
  logEvent('Contrat accepté : ' + c.title); save(); return null;
}
function declineContract(id) { const C = G.contracts; C.offers = C.offers.filter(o => o.id !== id); addRep(-1); save(); }
function spawnRescue(c) {
  const B = BODIES[c.body], alt = (B.atmo || B.hmax + 5000) + B.R * (0.08 + Math.random() * 0.12), r = B.R + alt, th = Math.random() * TAU, vc = Math.sqrt(B.mu / r);
  const k = { id: G.nextCrewId++, name: c.who, role: rnd(['pilote', 'scientifique', 'ingenieur']), suit: Math.floor(Math.random() * 6), xp: 0, status: 'stranded', flights: 0 }; G.crew.push(k);
  const parts = mkParts([{ id: 'capsule1' }]); parts[0].r.LS = 400;
  const v = newVessel({ name: 'Capsule de ' + k.name, body: c.body, x: r * Math.cos(th), y: r * Math.sin(th), vx: -vc * Math.sin(th), vy: vc * Math.cos(th), a: th, sasT: th, parts, crew: [k.id], flew: true, t0: U().t });
  c.crewId = k.id; c.vid = v.id;
}
function contractMet(c) {
  const t = U().t, V = U().vessels.filter(v => !v.dead && !isAst(v)), b = BODIES[c.body];
  const inOrbit = v => { if (v.landed || v.kind === 'flag' || v.body !== c.body) return null; const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); return el.closed && el.ra < b.soi && el.rp > b.R + (b.atmo || b.hmax + 500) ? el : null; };
  switch (c.type) {
    case 'alt': return V.some(v => v.body === 'terra' && v.kind !== 'flag' && altOf(v) > c.X * 1000);
    case 'test': return V.some(v => v.kind === 'ship' && v.body === c.body && situation(v) === c.sit && partFlagId(v, c.P));
    case 'orbit': return V.some(v => v.kind === 'ship' && inOrbit(v));
    case 'sat': return V.some(v => { if (v.kind !== 'ship' || v.crew.length || !probeLevel(v) || antPower(v).p <= 5e3) return false; const el = inOrbit(v); if (!el) return false; const pe = el.rp - b.R, ap = el.ra - b.R; return pe > c.A * 0.85 && ap < c.A * 1.15; });
    case 'flyby': return V.some(v => v.body === c.body && v.kind !== 'flag');
    case 'land': return V.some(v => v.kind === 'ship' && v.landed && v.body === c.body && (v.landT || 0) >= c.accT);
    case 'flag': return V.some(v => v.kind === 'flag' && v.body === c.body && v.launchT >= c.accT);
    case 'science': return subjSum(c.E, c.body, c.sit) > c.base + 0.01;
    case 'rescue': { const k = G.crew.find(x => x.id === c.crewId); return k && k.status === 'ok'; }
    case 'station': return V.some(v => v.kind === 'ship' && inOrbit(v) && seats(v) >= c.N && v.parts.some(p => ['stationCore', 'stationHab', 'hub', 'lab'].includes(p.id)));
    case 'base': return V.some(v => { if (v.kind !== 'ship' || !v.landed || v.body !== c.body) return false; let s = 0, hab = false; for (const o of V) if (o.kind === 'ship' && o.landed && o.body === c.body && Math.hypot(o.x - v.x, o.y - v.y) < 150) { s += seats(o); if (o.parts.some(p => p.id === 'baseHab')) hab = true; } return hab && s >= c.N; });
  }
  if (c.type === 'sep') return V.some(v => v.kind === 'ship' && inOrbit(v) && (v.xeUsed || 0) >= 0.05 && partFlag(v, 'ion'));
  if (c.type === 'stasisT') return V.some(v => v.kind === 'ship' && v.body === c.body && sleepers(v).length >= c.N);
  if (c.type === 'cryoT') { const ok = V.some(v => v.kind === 'ship' && inOrbit(v) && resTotal(v, 'LH') >= 2); if (!ok) { c.since = 0; return false; } c.since = c.since || t; return t - c.since >= c.D * DAY; }
  const ir = infraMet(c); if (ir != null) return ir;
  return false;
}
function partFlagId(v, id) { let f = false; forEachInst(v.parts, p => { if (p.id === id) f = true; }); return f; }
function checkContracts() {
  if (G.mode !== 'career' || !G.contracts) return; const C = G.contracts, t = U().t;
  for (const c of C.active.slice()) {
    let fail = t > c.accT + c.dur || infraLost(c);
    if (c.type === 'rescue') { const k = G.crew.find(x => x.id === c.crewId); if (!k || k.status === 'dead') fail = true; }
    if (!fail && contractMet(c)) {
      C.active = C.active.filter(x => x !== c); C.done = (C.done || 0) + 1; G.funds += c.funds; if (usesScience()) G.science += c.sci; addRep(c.rep);
      note('📋 Contrat rempli : <b>' + c.title + '</b> · +' + c.funds.toLocaleString('fr-CA') + ' $' + (c.sci ? ' · +' + c.sci + ' 🔬' : '') + ' · +' + c.rep + ' ★', true); logEvent('Contrat rempli : ' + c.title); save();
    } else if (fail) { C.active = C.active.filter(x => x !== c); addRep(-c.rep * 2); G.funds -= c.adv || 0; note('📋 Contrat échoué : ' + c.title + ' (−' + (c.rep * 2) + ' de réputation)', true); logEvent('Contrat échoué : ' + c.title); save(); }
  }
}
