'use strict';
/* ======================================================================
   INDUSTRIE : laboratoires, extraction, transformation, vente,
   contrats de construction (stations, bases, mines, labos).
   ====================================================================== */
const hash01 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
const tally = (k, x) => { G.tally = G.tally || {}; G.tally[k] = (G.tally[k] || 0) + x; return G.tally[k]; };
const tallyOf = k => (G.tally && G.tally[k]) || 0;

/* ---------------- Laboratoires ---------------- */
function labParts(v) { const L = []; if (v.kind === 'ship') forEachInst(v.parts, (p, d) => { if (d.lab) L.push({ p, d }); }); return L; }
function labLoc(v) {
  const b = BODIES[v.body], sit = situation(v), s = (b.sci && b.sci[sit]) || 1, mult = v.body === 'terra' ? s : 1 + 0.5 * s;
  const biome = (sit === 'sol' || sit === 'eau') ? biomeOf(b, Math.atan2(v.y, v.x)) : null;
  return { key: v.body + '.' + sit + (biome ? '.' + biome : ''), mult, max: 40 * mult, label: b.name + ' · ' + SITS[sit] + (biome ? ' · ' + biome : '') };
}
function labPool(L) { G.labPool = G.labPool || {}; const P = G.labPool[L.key]; if (!P) return { left: L.max, t: U().t };
  const left = Math.min(L.max, P.left + (U().t - P.t) / DAY * L.max * 0.01); return { left, t: U().t }; }
function labRateOf(v) {
  let r = 0; const crew = crewOf(v), sci = crew.filter(k => k.role === 'scientifique'), best = sci.reduce((m, k) => Math.max(m, stars(k.xp)), -1);
  for (const { p, d } of labParts(v)) { const f = d.lab.auto ? 1 : crew.length ? 1 + 0.3 * sci.length + (best >= 0 ? 0.05 * (best + 1) : 0) : 0; r += d.lab.rate * p.n * f; }
  return r * (v._heatEff == null ? 1 : v._heatEff);
}
function labCap(v) { return labParts(v).reduce((s, x) => s + x.d.lab.cap * x.p.n, 0); }
function passiveLab(v, dt) {
  const L = labParts(v); if (!L.length || dt <= 0) return; v._labRate = 0;
  if (resTotal(v, 'EC') < 0.2 && !(partFlag(v, 'solar') || partFlag(v, 'rtg') || partFlag(v, 'reactor'))) return;
  const loc = labLoc(v), rate = labRateOf(v) * loc.mult; if (rate <= 0) return;
  const pool = labPool(loc), room = Math.max(0, labCap(v) - (v.labSci || 0)), amt = Math.min(rate * dt / DAY, room, pool.left);
  v._labRate = room > 0 && pool.left > 0.01 ? rate : 0; v._labLoc = loc; v._labLeft = pool.left;
  if (amt <= 0) { G.labPool[loc.key] = pool; return; }
  pool.left -= amt; G.labPool = G.labPool || {}; G.labPool[loc.key] = pool; v.labSci = (v.labSci || 0) + amt;
  const tot = tally('lab', amt); if (tot >= 1) completeMission('lab1'); tally('lab:' + v.body, amt);
  if (!(v.body === 'terra' && ['sol', 'eau', 'basse', 'haute'].includes(situation(v))) && tally('labSpace', amt) >= 20) completeMission('labSpace');
}

/* ---------------- Ressources ---------------- */
function resAb(v, res) { if (v.body === 'terra') return 0; const a = (RES_AB[v.body] || {})[res] || 0; if (!a) return 0;
  if (v.landed) { const bi = biomeOf(BODIES[v.body], Math.atan2(v.y, v.x)); if (bi) return a * (0.5 + hash01(v.body + bi + res)); } return a; }
function biomeAbund(bodyId) { const b = BODIES[bodyId], A = RES_AB[bodyId] || {}; return (b.biomes || [null]).map(bi => ({ bi, ab: Object.fromEntries(Object.keys(A).map(k => [k, A[k] * (bi ? 0.5 + hash01(bodyId + bi + k) : 1)])) })); }
function mineTally(v, res, amt) {
  if (amt <= 0 || v.body === 'terra') return; const s = tally('mine:' + v.body + ':' + res, amt); tally('mine:' + res, amt);
  if (['ORE', 'ICE', 'MET'].includes(res) && tallyOf('mine:ORE') + tallyOf('mine:ICE') + tallyOf('mine:MET') >= 1) completeMission('mine1');
  if (res === 'GAS' && tallyOf('mine:GAS') >= 1) completeMission('gas1');
  return s;
}
/* Foreuses (minerai, glace, métaux) + raffinerie ISRU. Remplace l'ancienne version. Retourne la conso ⚡/s. */
function mineStep(v, dt) {
  const ast = astPart(v), b = BODIES[v.body], ground = v.landed && b.type !== 'gas' && b.type !== 'star';
  if (!ast && !ground) return 0; if (ast && ast.r.ORE <= 1e-6 && !ground) return 0;
  let drills = 0, isru = 0; forEachInst(v.parts, (p, d) => { if (d.drill) drills += d.drill * p.n; if (d.isru) isru = Math.max(isru, d.isru); }); if (!drills) return 0; drills *= v._heatEff == null ? 1 : v._heatEff;
  const ab = res => ast ? ({ ORE: 1, MET: 0.3, ICE: 0.2 })[res] || 0 : resAb(v, res);
  const take = (res, amt) => { amt *= ab(res); if (amt <= 0) return 0; if (ast) { const t = Math.min(amt, ast.r.ORE); ast.r.ORE -= t; G.astMined = (G.astMined || 0) + t; if (G.astMined >= 5) completeMission('astMine'); return t; } return amt; };
  let use = 0; const D = Math.min(drills, 3);
  if (isru && resTotal(v, 'LF') < resCap(v, 'LF') - 1e-4 && ab('ORE') > 0) { const got = take('ORE', isru * D * dt); if (got > 0) { resAdd(v, 'LF', got); use += 6; if (v.body !== 'terra' || ast) { G.isruMade = (G.isruMade || 0) + got; if (G.isruMade >= 1) completeMission('isru'); } } }
  for (const res of ['ORE', 'ICE', 'MET']) { if (!(resCap(v, res) > 0) || resTotal(v, res) >= resCap(v, res) - 1e-4) continue;
    const got = take(res, 0.0005 * D * dt * (res === 'MET' ? 0.25 : 1)); if (got > 0) { const before = resTotal(v, res); resAdd(v, res, got); mineTally(v, res, resTotal(v, res) - before); use += 2; } }
  return use;
}
/* Transformateurs, collecteurs de gaz, scanner. Retourne la conso ⚡/s. */
function industryStep(v, dt, powered) {
  if (v.kind !== 'ship' || dt <= 0) return 0; let use = 0; const b = BODIES[v.body], he = v._heatEff == null ? 1 : v._heatEff;
  // scanner
  if (!v.landed && v.body !== 'terra' && partFlag(v, 'scan') && b.type !== 'star') { G.scanned = G.scanned || {}; if (!G.scanned[v.body]) { const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); if (el.closed && el.ra < (b.soi || Infinity)) { G.scanned[v.body] = 1; note('📡 Ressources de ' + b.name + ' cartographiées : voir ⚡ Systèmes.', true); logEvent('Scan des ressources de ' + b.name); } } }
  if (!powered) return 0;
  // collecteurs atmosphériques
  if (b.atmo && v.body !== 'terra' && altOf(v) < b.atmo) { const rho = b.rho0 * Math.exp(-Math.max(0, altOf(v)) / b.H), f = Math.min(1, rho / 0.05);
    forEachInst(v.parts, (p, d) => { if (!d.scoop) return; const res = d.he3 ? 'HE3' : 'GAS', ab = resAb(v, res); if (!ab || !(resCap(v, res) > 0) || resTotal(v, res) >= resCap(v, res) - 1e-6) return;
      const before = resTotal(v, res); resAdd(v, res, (d.he3 ? 0.000004 : 0.0002) * d.scoop * p.n * f * ab * he * dt); mineTally(v, res, resTotal(v, res) - before); use += d.he3 ? 0.4 : 0.3; }); }
  // transformateurs
  forEachInst(v.parts, (p, d) => { const C = d.conv; if (!C) return;
    let amt = C.rate * p.n * he * dt; for (const k in C.in) amt = Math.min(amt, resTotal(v, k) / C.in[k]); if (amt <= 1e-9) return;
    let room = 0; for (const k in C.out) { const free = resCap(v, k) - resTotal(v, k); room = Math.max(room, free / C.out[k]); } amt = Math.min(amt, room); if (amt <= 1e-9) return;
    for (const k in C.in) resDraw(v, k, amt * C.in[k]);
    for (const k in C.out) { const before = resTotal(v, k); resAdd(v, k, amt * C.out[k]); const got = resTotal(v, k) - before;
      if (k === 'O2' && v.body !== 'terra' && tally('localO2', got) >= 10) completeMission('localO2');
      if (k === 'MET' && tally('metal', got) >= 1) completeMission('metal1');
      if (k === 'LH' && v.body !== 'terra' && tally('localLH', got) >= 1) completeMission('lhLocal');
      if (k === 'XE' && v.body !== 'terra' && tally('xeMade', got) >= 0.05) completeMission('xeLocal'); }
    use += C.ec * Math.min(1, amt / Math.max(1e-12, C.rate * p.n * dt)); });
  return use;
}
/* Vente à la récupération sur Terra. */
function resSale(v) {
  const L = []; let val = 0; for (const k of MINED) { const q = resTotal(v, k); if (q < 1e-4) continue; const x = Math.round(q * RES_INFO[k].price); val += x; L.push({ k, q, x }); tally('sold:' + k, q); }
  if (val) { const tot = tally('sold', val); if (tot >= 100000) completeMission('profit'); } if (L.some(l => l.k === 'HE3')) completeMission('he3');
  return { val, L };
}

/* ---------------- Stations et bases ---------------- */
function resolveV(id) { const A = G.alias || {}; let k = 0; while (A[id] != null && k++ < 50) id = A[id]; return U().vessels.find(v => v.id === id && !v.dead) || null; }
function aliasV(from, to) { G.alias = G.alias || {}; G.alias[from] = to; }
function isStation(v) { if (!v || v.kind !== 'ship' || v.landed || v.dead || isAst(v)) return false; let s = false; forEachInst(v.parts, (p, d) => { if (d.cat === 'station' && (d.crew || d.hub || d.lab)) s = true; }); return s; }
function moduleCount(v) { let n = 1 + (v.docks || []).length; for (const p of v.parts) if (p.branches) for (const k in p.branches) { const br = p.branches[k]; if (br.parts.length) n += 1 + (br.docks || []).length; } return n; }
function baseGroup(a) { if (!a || !a.landed) return []; return U().vessels.filter(o => o.kind === 'ship' && !o.dead && o.landed && o.body === a.body && Math.hypot(o.x - a.x, o.y - a.y) < 300); }
const MODK = {
  lab: { n: 'un laboratoire', f: d => !!d.lab },
  hab: { n: 'un module habitable (4 places ou plus)', f: d => (d.crew || 0) >= 4 },
  power: { n: 'de la production électrique (panneaux, RTG, réacteur)', f: d => !!(d.solar || d.rtg || d.reactor) },
  node: { n: 'un nœud de jonction', f: d => !!d.hub },
  green: { n: 'une serre ou un bioréacteur', f: d => !!(d.greenhouse || d.lsGen || d.o2Gen) },
  store: { n: 'du stockage (module de stockage ou conteneur)', f: d => !!(d.r.ORE || d.r.ICE || d.r.MET || d.r.GAS || (d.r.LS || 0) >= 20) },
  mine: { n: 'une foreuse', f: d => !!d.drill },
  refine: { n: 'une usine (raffinerie, fondeur, fonderie)', f: d => !!(d.isru || d.conv) },
  shield: { n: 'un abri anti-radiations', f: d => (d.radShield || 0) >= 0.3 },
};
function modCount(parts, kind) { let n = 0; forEachInst(parts, (p, d) => { if (MODK[kind].f(d)) n += p.n || 1; }); return n; }
function groupCount(L, kind) { return L.reduce((s, v) => s + modCount(v.parts, kind), 0); }
function kindUnlocked(k) { const ids = Object.keys(PARTS).filter(id => MODK[k].f(PARTS[id])); return ids.some(partUnlocked); }
setInterval(() => { try { if (typeof G === 'undefined' || !U().vessels) return; for (const v of U().vessels) if (isStation(v) && moduleCount(v) >= 4) completeMission('station4');
  for (const v of U().vessels) if (v.landed && v.body !== 'terra' && v.baseSize >= 3) completeMission('base3'); } catch (e) { } }, 3000);

/* ---------------- Contrats d'infrastructure ---------------- */
function genInfraContract(xp, mult) {
  const V = U().vessels.filter(v => !v.dead && v.kind === 'ship'), st = V.filter(isStation), bases = V.filter(v => v.landed && v.body !== 'terra' && v.parts.some(p => PARTS[p.id].cat === 'station' && PARTS[p.id].crew));
  const T = [];
  if (st.length) T.push('stationMod', 'stationMod', 'stationCrew', 'resupply');
  if (bases.length) T.push('baseMod', 'baseMod');
  if (G.tech.prospect || sandbox()) T.push('mine', 'sell');
  if (Object.keys(PARTS).some(id => PARTS[id].lab && partUnlocked(id))) T.push('labC');
  if (!T.length) return null;
  const type = rnd(T), C = { id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), type, t: U().t, rep: 6 };
  if (type === 'stationMod' || type === 'baseMod') {
    const tgt = rnd(type === 'stationMod' ? st : bases), kinds = Object.keys(MODK).filter(kindUnlocked).filter(k => type === 'stationMod' ? k !== 'mine' : k !== 'node'); if (!kinds.length) return null;
    const k = rnd(kinds), b = BODIES[tgt.body], x = b.xp || 1;
    Object.assign(C, { body: tgt.body, vid: tgt.id, kind: k, title: (type === 'stationMod' ? 'Agrandir ' : 'Équiper ') + tgt.name, desc: 'Ajouter ' + MODK[k].n + ' à ' + (type === 'stationMod' ? 'la station « ' : 'la base « ') + tgt.name + ' » (' + b.name + ') : amarre un nouveau module' + (type === 'baseMod' ? ' ou pose-le à moins de 300 m.' : '.'), funds: 45000 * x, sci: 12 * x, dur: cDur(tgt.body) });
  } else if (type === 'stationCrew') {
    const tgt = rnd(st), s = seats(tgt); if (s < 2) return null; const N = Math.min(s, rnd([2, 3, 4])), D = rnd([3, 5, 10]), b = BODIES[tgt.body];
    Object.assign(C, { body: tgt.body, vid: tgt.id, N, D, title: 'Expédition de ' + D + ' jours sur ' + tgt.name, desc: 'Garder au moins ' + N + ' astronautes à bord de « ' + tgt.name + ' » pendant ' + D + ' jours d\'affilée.', funds: 20000 * (b.xp || 1) * D / 3 + 15000, sci: 4 * D, dur: cDur(tgt.body) + D * DAY });
  } else if (type === 'resupply') {
    const tgt = rnd(st), X = rnd([20, 40, 80]); Object.assign(C, { body: tgt.body, vid: tgt.id, X, title: 'Ravitailler ' + tgt.name, desc: 'Apporter ' + X + ' jours-personne de vivres à « ' + tgt.name + ' » (amarre un cargo ou un module de stockage).', funds: 25000 + X * 600, sci: 0, dur: 60 * DAY });
  } else if (type === 'mine') {
    const opts = []; for (const id in RES_AB) for (const r in RES_AB[id]) if (cBodies().includes(id) && (r !== 'HE3' || G.tech.gasGiants || sandbox()) && (r !== 'GAS' || G.tech.mining || sandbox())) opts.push([id, r]); if (!opts.length) return null;
    const [id, r] = rnd(opts), b = BODIES[id], X = r === 'HE3' ? 0.05 : r === 'MET' ? 0.5 : rnd([1, 2, 5]);
    Object.assign(C, { body: id, res: r, X, title: 'Extraire ' + X + ' t de ' + RES_INFO[r].name.toLowerCase() + ' · ' + b.name, desc: 'Extraire ' + X + ' t de ' + RES_INFO[r].name.toLowerCase() + ' sur ' + b.name + (r === 'GAS' || r === 'HE3' ? ' (collecteur dans l\'atmosphère).' : ' (foreuse + conteneur adapté).'), funds: 30000 * (b.xp || 1) + X * RES_INFO[r].price, sci: 8 * (b.xp || 1), dur: cDur(id) });
  } else if (type === 'sell') {
    const rs = MINED.filter(r => r !== 'HE3' || G.tech.gasGiants || sandbox()), r = rnd(rs), X = r === 'HE3' ? 0.05 : r === 'MET' ? 1 : rnd([2, 5]);
    Object.assign(C, { body: 'terra', res: r, X, title: 'Livraison : ' + X + ' t de ' + RES_INFO[r].name.toLowerCase(), desc: 'Rapporter sur Terra ' + X + ' t de ' + RES_INFO[r].name.toLowerCase() + ' (en plus du prix de vente).', funds: Math.round(X * RES_INFO[r].price * 0.8) + 20000, sci: 5, dur: 400 * DAY });
  } else if (type === 'labC') {
    const id = rnd(cBodies().filter(x => BODIES[x].type !== 'star')), b = BODIES[id], X = id === 'terra' ? rnd([2, 4]) : rnd([5, 10, 20]);
    Object.assign(C, { body: id, X, title: 'Recherche en laboratoire · ' + b.name, desc: 'Produire ' + X + ' 🔬 dans un laboratoire ' + (id === 'terra' ? 'sur Terra ou en orbite' : 'sur ou autour de ' + b.name) + '.', funds: 10000 + X * 4000 * (b.xp || 1), sci: Math.round(X / 2), dur: cDur(id) });
  }
  C.rep = 5 + Math.round((BODIES[C.body].xp || 1) * 2); C.funds = Math.round((C.funds || 0) / 100) * 100; C.adv = Math.round(C.funds * 0.2 / 100) * 100; return C;
}
function infraBaseline(c) {
  const t = resolveV(c.vid);
  if (c.type === 'stationMod') c.b0 = t ? modCount(t.parts, c.kind) : 0;
  if (c.type === 'baseMod') c.b0 = t ? groupCount(baseGroup(t), c.kind) : 0;
  if (c.type === 'resupply') c.b0 = t ? resTotal(t, 'LS') : 0;
  if (c.type === 'mine') c.b0 = tallyOf('mine:' + c.body + ':' + c.res);
  if (c.type === 'sell') c.b0 = tallyOf('sold:' + c.res);
  if (c.type === 'labC') c.b0 = tallyOf('lab:' + c.body);
}
function infraMet(c) {
  const t = c.vid != null ? resolveV(c.vid) : null;
  switch (c.type) {
    case 'stationMod': return !!t && modCount(t.parts, c.kind) > (c.b0 || 0);
    case 'baseMod': return !!t && groupCount(baseGroup(t), c.kind) > (c.b0 || 0);
    case 'resupply': return !!t && resTotal(t, 'LS') >= (c.b0 || 0) + c.X;
    case 'stationCrew': { if (!t) return false; if (t.crew.length >= c.N) { c.since = c.since || U().t; return U().t - c.since >= c.D * DAY; } c.since = 0; return false; }
    case 'mine': return tallyOf('mine:' + c.body + ':' + c.res) - (c.b0 || 0) >= c.X - 1e-6;
    case 'sell': return tallyOf('sold:' + c.res) - (c.b0 || 0) >= c.X - 1e-6;
    case 'labC': return tallyOf('lab:' + c.body) - (c.b0 || 0) >= c.X - 1e-6;
  }
  return null;
}
function infraLost(c) { return ['stationMod', 'baseMod', 'resupply', 'stationCrew'].includes(c.type) && !resolveV(c.vid); }
