'use strict';
/* ======================================================================
   EXTENSION « INDUSTRIE & INFRASTRUCTURES »
   - Laboratoires dès les premières technologies : recherche continue,
     plus forte dans l'espace et sur les autres mondes que sur Terra.
   - Ports d'amarrage par taille : Junior 0,625 m → 1,25 m → 2,5 m → CBM.
   - Ressources : minerai, glace, métaux rares, gaz, hélium-3.
     Extraction, transformation (oxygène, eau, ergol, métaux) et vente.
   - Contrats de construction et d'agrandissement de stations et de bases.
   ====================================================================== */

/* ---------------- Ressources ---------------- */
const RES_INFO = {
  ORE: { name: 'Minerai', ic: '🪨', price: 1500 },
  ICE: { name: 'Glace d\'eau', ic: '🧊', price: 600 },
  MET: { name: 'Métaux rares', ic: '🔩', price: 9000 },
  GAS: { name: 'Gaz', ic: '💨', price: 2500 },
  HE3: { name: 'Hélium-3', ic: '⚛', price: 90000 },
};
const MINED = ['ORE', 'ICE', 'MET', 'GAS', 'HE3'];
// abondance de base par astre (0 à 1). Terra : zones protégées, aucune extraction.
const RES_AB = {
  terra: {}, helios: {},
  cendre: { ORE: 1, MET: 0.9 },
  vespera: { ORE: 0.5, MET: 0.3, GAS: 1 },
  selene: { ORE: 0.6, MET: 0.2, ICE: 0.15 },
  minara: { ORE: 0.4, MET: 0.1, ICE: 0.8 },
  rubra: { ORE: 0.7, MET: 0.3, ICE: 0.3, GAS: 0.4 },
  keron: { ORE: 0.8, MET: 0.5, ICE: 0.2 },
  jovis: { GAS: 1, HE3: 1 },
  thalassa: { ICE: 1, GAS: 0.6, ORE: 0.3 },
  glacia: { ICE: 1, ORE: 0.3, MET: 0.2 },
  eolys: { ICE: 0.6, ORE: 0.5, MET: 0.4 },
  nevee: { ICE: 1, GAS: 0.3, ORE: 0.2 },
  nyx: { ICE: 0.8, ORE: 0.6, MET: 0.5, GAS: 0.2 },
  erebe: { ICE: 0.5, ORE: 0.7, MET: 0.6 },
};

/* ---------------- Pièces ---------------- */
const NP4 = {
  // laboratoires
  labMini: { name: 'Mini-labo automatique Curio', cat: 'sci', cost: 1500, m: 0.15, h: 0.6, w: 0.625, shape: 'module', col: 'white', ring: 'gold', rings: 2, ecUse: 0.04, lab: { rate: 0.4, cap: 12, auto: true },
    desc: 'Laboratoire robotisé : 0,4 🔬/jour sans équipage. ×0,3 au sol de Terra, ×1 en orbite, ×2 à ×4 sur et autour des autres mondes.' },
  labField: { name: 'Laboratoire de terrain', cat: 'sci', cost: 3200, m: 0.9, h: 1.3, w: 1.25, shape: 'module', col: 'white', ring: 'green', rings: 3, crew: 1, noCtl: true, ecUse: 0.08, lab: { rate: 1, cap: 30 }, r: { EC: 50, LS: 2, O2: 2 },
    desc: '1 place. Avec un·e astronaute : 1 🔬/jour (plus avec un·e scientifique). Pose-le dans un nouveau biome pour récolter sa science.' },
  labOrbital: { name: 'Module laboratoire Kibo', cat: 'station', cost: 22000, m: 4.2, h: 3.2, w: 2.5, shape: 'module', col: 'white', ring: 'green', rings: 4, crew: 3, noCtl: true, ecUse: 0.3, heat: 3, sciLab: 0.15, lab: { rate: 6, cap: 400 }, r: { EC: 200, LS: 10, O2: 10 },
    desc: 'Module de station : 3 places, 6 🔬/jour avec équipage et +15 % sur les expériences.' },
  labSurface: { name: 'Laboratoire de base Atlas', cat: 'station', cost: 18000, m: 3.6, h: 2.2, w: 2.5, shape: 'module', col: 'white', ring: 'orange', rings: 3, crew: 2, noCtl: true, ecUse: 0.25, heat: 3, radShield: 0.2, lab: { rate: 5, cap: 300 }, r: { EC: 150, LS: 8, O2: 8 },
    desc: 'Module de base au sol : 2 places, 5 🔬/jour, très productif sur les autres mondes.' },
  // amarrage
  dockPortS: { name: 'Port d\'amarrage Junior 0,625 m', cat: 'station', cost: 300, m: 0.02, h: 0.2, w: 0.625, shape: 'dock', dock: true, desc: 'Petit port pour sondes et capsules légères. Ne s\'amarre qu\'à un autre port de 0,625 m.' },
  rcsMini: { name: 'Mini-RCS', cat: 'station', cost: 200, m: 0.01, h: 0.2, w: 0.2, shape: 'rcs', radial: true, rcs: 0.4, r: { LF: 0.02 }, desc: 'Petits propulseurs de manœuvre pour les premiers amarrages.' },
  dockPortCBM: { name: 'Mécanisme d\'amarrage CBM 2,5 m', cat: 'station', cost: 3000, m: 0.3, h: 0.45, w: 2.5, shape: 'dock', dock: true, cbm: true, desc: 'Amarrage assisté par bras robotique : capture jusqu\'à 3 m, sous 0,6 m/s. Compatible avec les ports 2,5 m.' },
  // prospection et extraction
  drillS: { name: 'Petite foreuse Taupe', cat: 'station', cost: 1200, m: 0.1, h: 1.2, w: 0.4, shape: 'drill', radial: true, drill: 0.35, desc: 'Carottage léger : extrait minerai, glace ou métaux selon les conteneurs à bord.' },
  oreTankS: { name: 'Petit conteneur de minerai', cat: 'station', cost: 450, m: 0.2, h: 0.9, w: 1.25, shape: 'oreTank', r: { ORE: 2 }, desc: '2 t de minerai, revendu 1 500 $/t sur Terra.' },
  scanner: { name: 'Scanner de ressources Orbis', cat: 'sci', cost: 1800, m: 0.04, h: 0.6, w: 0.5, shape: 'inst', look: 'radarP', col: 'gold', radial: true, scan: true, ecUse: 0.05, desc: 'En orbite d\'un astre : cartographie les ressources de chaque biome.' },
  iceTank: { name: 'Réservoir de glace', cat: 'station', cost: 900, m: 0.35, h: 1.4, w: 1.25, shape: 'module', col: 'white', ring: 'navy', rings: 3, r: { ICE: 5 }, desc: '5 t de glace d\'eau.' },
  metTank: { name: 'Coffre à métaux', cat: 'station', cost: 1500, m: 0.3, h: 0.7, w: 1.25, shape: 'module', col: 'dark', ring: 'gold', rings: 3, r: { MET: 2 }, desc: '2 t de métaux rares, revendus 9 000 $/t.' },
  metTankL: { name: 'Grand coffre à métaux', cat: 'station', cost: 5000, m: 1.2, h: 1.4, w: 2.5, shape: 'module', col: 'dark', ring: 'gold', rings: 4, r: { MET: 10 }, desc: '10 t de métaux rares.' },
  gasTank: { name: 'Réservoir de gaz', cat: 'station', cost: 1100, m: 0.3, h: 1.2, w: 1.25, shape: 'module', col: 'silver', ring: 'yellow', rings: 2, r: { GAS: 3 }, desc: '3 t de gaz comprimé, revendu 2 500 $/t.' },
  he3Tank: { name: 'Réservoir cryogénique He-3', cat: 'station', cost: 6000, m: 0.5, h: 1.0, w: 1.25, shape: 'module', col: 'white', ring: 'navy', rings: 4, r: { HE3: 0.5 }, desc: '500 kg d\'hélium-3, le carburant de fusion : 90 000 $/t.' },
  iceMelter: { name: 'Fondeur de glace', cat: 'life', cost: 4500, m: 0.6, h: 1.0, w: 1.25, shape: 'module', col: 'silver', ring: 'navy', rings: 3, heat: 4, conv: { in: { ICE: 1 }, out: { LS: 25, O2: 15 }, rate: 0.0001, ec: 1.5 },
    desc: 'Fait fondre et électrolyse la glace : 1 t → 25 jours de vivres (eau) et 15 jours d\'oxygène. 1,5 ⚡/s.' },
  oxyReg: { name: 'Extracteur d\'oxygène du régolithe', cat: 'life', cost: 3800, m: 0.2, h: 0.6, w: 0.6, shape: 'inst', look: 'box', col: 'copper', radial: true, conv: { in: { ORE: 1 }, out: { O2: 8 }, rate: 0.00005, ec: 1 },
    desc: 'Chauffe le minerai pour en libérer l\'oxygène : 1 t → 8 jours-personne d\'O₂. 1 ⚡/s.' },
  gasScoop: { name: 'Collecteur atmosphérique', cat: 'station', cost: 2600, m: 0.12, h: 0.8, w: 0.5, shape: 'inst', look: 'tube', col: 'silver', radial: true, scoop: 1, ecUse: 0.1, desc: 'Dans l\'atmosphère d\'un autre monde (vol ou posé) : aspire et comprime le gaz.' },
  he3Scoop: { name: 'Collecteur d\'hélium-3', cat: 'station', cost: 12000, m: 0.3, h: 1.0, w: 0.6, shape: 'inst', look: 'tube', col: 'gold', radial: true, scoop: 1, he3: true, ecUse: 0.4, desc: 'Plonge dans l\'atmosphère d\'une géante gazeuse pour filtrer l\'hélium-3, très précieux.' },
  smelter: { name: 'Fonderie Vulcain', cat: 'station', cost: 9000, m: 1.4, h: 1.4, w: 1.25, shape: 'module', col: 'dark', ring: 'orange', rings: 3, heat: 15, conv: { in: { ORE: 1 }, out: { MET: 0.2 }, rate: 0.0001, ec: 4 },
    desc: 'Raffine 5 t de minerai en 1 t de métaux rares. 4 ⚡/s et beaucoup de chaleur : prévois des radiateurs.' },
  methaner: { name: 'Réacteur Sabatier-méthane', cat: 'station', cost: 6500, m: 0.8, h: 1.0, w: 1.25, shape: 'module', col: 'silver', ring: 'orange', rings: 2, heat: 3, conv: { in: { GAS: 1 }, out: { LF: 0.8 }, rate: 0.0001, ec: 1.2 },
    desc: 'Transforme le gaz (CO₂, méthane) en ergol : 1 t → 0,8 t. Fais le plein sur Rubra ou Vespera.' },
};
for (const k in NP4) { NP4[k].id = k; NP4[k].r = NP4[k].r || {}; PARTS[k] = NP4[k]; }
// laboratoires existants
PARTS.lab.lab = { rate: 3, cap: 150 }; PARTS.lab.desc = '2 places. Avec équipage : 3 🔬/jour de recherche continue et +25 % sur les expériences.';
PARTS.oreTank.desc = '5 t de minerai, revendu 1 500 $/t à la récupération sur Terra.';
PARTS.dockPort.desc = 'Port 1,25 m, tout en haut ou tout en bas de la pile. Ne s\'amarre qu\'à un port de même taille (1,5 m, 1,2 m/s).';
PARTS.dockPortL.desc = 'Port 2,5 m pour modules de station et nœuds de jonction 2,5 m.';

/* ---------------- Technologies ---------------- */
const moveTech = (id, to) => { for (const t of TECH) { const i = t.parts.indexOf(id); if (i >= 0) t.parts.splice(i, 1); } TECH.find(t => t.id === to).parts.push(id); };
TECH.push(
  { id: 'basicSci', name: 'Laboratoires', col: 1, row: 3, cost: 12, req: ['start'], parts: ['labMini', 'labField'] },
  { id: 'dockBasics', name: 'Amarrage Junior', col: 1, row: 5, cost: 15, req: ['start'], parts: ['dockPortS', 'rcsMini'] },
  { id: 'prospect', name: 'Prospection', col: 3, row: 9, cost: 45, req: ['landing'], parts: ['drillS', 'oreTankS', 'scanner'] },
  { id: 'mining', name: 'Exploitation minière', col: 5, row: 8, cost: 150, req: ['prospect', 'electrics'], parts: ['iceTank', 'metTank', 'gasTank', 'iceMelter', 'oxyReg', 'gasScoop'] },
  { id: 'refining', name: 'Raffinage', col: 6, row: 8, cost: 320, req: ['mining', 'thermal'], parts: ['smelter', 'methaner', 'metTankL'] },
  { id: 'gasGiants', name: 'Récolte des géantes', col: 7, row: 8, cost: 600, req: ['refining', 'deepComms'], parts: ['he3Scoop', 'he3Tank'] },
);
moveTech('dockPort', 'command2'); moveTech('lab', 'spaceSci'); moveTech('drill', 'mining'); moveTech('oreTank', 'mining');
TECH.find(t => t.id === 'stations').parts.push('labOrbital', 'dockPortCBM');
TECH.find(t => t.id === 'bases').parts.push('labSurface');
for (const k in PART_TECH) delete PART_TECH[k];
for (const t of TECH) for (const p of t.parts) PART_TECH[p] = t.id;

/* ---------------- Jalons ---------------- */
MISSIONS.push(
  { id: 'lab1', name: 'Premier laboratoire', desc: 'Produire 1 🔬 de recherche dans un laboratoire.', funds: 15000, sci: 5 },
  { id: 'labSpace', name: 'Recherche orbitale', desc: 'Produire 20 🔬 dans des laboratoires hors de Terra.', funds: 60000, sci: 15 },
  { id: 'station4', name: 'Station modulaire', desc: 'Une station en orbite faite d\'au moins 4 modules amarrés.', funds: 200000, sci: 80 },
  { id: 'base3', name: 'Village planétaire', desc: 'Trois modules posés reliés par câble sur un autre monde.', funds: 220000, sci: 90 },
  { id: 'mine1', name: 'Premier minerai', desc: 'Extraire 1 t de minerai, de glace ou de métaux hors de Terra.', funds: 50000, sci: 20 },
  { id: 'localO2', name: 'Air du cru', desc: 'Produire 10 jours-personne d\'oxygène avec des ressources locales.', funds: 60000, sci: 25 },
  { id: 'gas1', name: 'Collecteur de gaz', desc: 'Collecter 1 t de gaz dans l\'atmosphère d\'un autre monde.', funds: 80000, sci: 30 },
  { id: 'metal1', name: 'Fonderie spatiale', desc: 'Produire 1 t de métaux rares.', funds: 90000, sci: 35 },
  { id: 'profit', name: 'Premier profit', desc: 'Vendre pour 100 000 $ de ressources sur Terra.', funds: 50000, sci: 10 },
  { id: 'he3', name: 'L\'or des géantes', desc: 'Rapporter de l\'hélium-3 sur Terra.', funds: 400000, sci: 150 },
);

/* ---------------- Modèles ---------------- */
const tplClone = (name, nn, note, fn) => { const t = TEMPLATES.find(x => x.name === name); if (!t) return; const c = JSON.parse(JSON.stringify(t)); c.name = nn; c.note = note; fn(c.parts); TEMPLATES.push(c); };
TEMPLATES.splice(6, 0,
  { name: 'Labo orbital Curio', note: 'Sonde avec mini-labo automatique : en orbite, elle produit de la science seule. Transmets les résultats depuis 🔬.',
    parts: [S('fairing'), S('probe', [{ id: 'antEcho', n: 1 }, { id: 'solarPetal', n: 2 }, { id: 'battery', n: 1 }]), S('labMini'), S('tankS'), S('eSpark'), S('decoupler'), S('tankM', [{ id: 'srbRad', n: 2 }]), S('tankM'), S('tankM'), S('eSwivel')] },
  { name: 'Labo de terrain', note: 'Saut suborbital vers un autre biome de Terra : pose le labo au parachute et laisse l\'astronaute récolter la science.',
    parts: [S('chute'), S('probe', [{ id: 'solarPetal', n: 2 }, { id: 'battery', n: 1 }]), S('labField'), S('decoupler'), S('tankM'), S('tankM'), S('eSwivel')] },
  { name: 'Satellite Junior amarrable', note: 'Port Junior au sommet et mini-RCS : lance-en deux et amarre-les pour ton premier amarrage.',
    parts: [S('dockPortS'), S('probe', [{ id: 'rcsMini', n: 4 }, { id: 'solarPetal', n: 2 }, { id: 'battery', n: 1 }]), S('tankS'), S('eSpark'), S('decoupler'), S('tankM', [{ id: 'srbRad', n: 2 }]), S('tankM'), S('tankM'), S('eSwivel')] },
);
tplClone('Base Séléné', 'Base minière Séléné', 'Base automatique avec foreuse, conteneur de minerai, fondeur de glace et extracteur d\'oxygène : vivres, air et minerai à revendre.',
  P => { const i = P.findIndex(e => e.id === 'isru'); P.splice(i, 1, S('iceMelter'), S('oreTankS', [{ id: 'oxyReg', n: 1 }]), S('iceTank')); });
tplClone('Module habitable', 'Module laboratoire Kibo', 'Laboratoire de 3 places à amarrer à ta station (port 2,5 m) : 6 🔬/jour.',
  P => { const i = P.findIndex(e => e.id === 'stationHab'); P[i].id = 'labOrbital'; });
tplClone('Base Séléné', 'Module labo de base', 'Laboratoire Atlas à poser près de ta base et à relier par câble.',
  P => { const i = P.findIndex(e => e.id === 'baseHab'); P[i] = S('labSurface', [{ id: 'baseLink', n: 1 }]); const j = P.findIndex(e => e.id === 'isru'); P.splice(j, 1); });

TRIPS.splice(2, 0, { ic: '🧪', name: 'Laboratoire en orbite', tpl: 'Labo orbital Curio', dv: '≈ 3 600 m/s', dur: 'quelques jours', mis: ['lab1'],
  how: 'Place le mini-labo en orbite : il produit de la science tout seul. Plus loin de Terra, il rapporte plus. Transmets depuis 🔬 quand il est plein.' });
TRIPS.push(
  { ic: '🔗', name: 'Premier amarrage', tpl: 'Satellite Junior amarrable', dv: '≈ 3 800 m/s', dur: '2 lancements', mis: ['dock'],
    how: 'Lance deux satellites Junior sur la même orbite, choisis l\'autre comme cible (⇄) et approche à moins de 1 m/s, ports face à face.' },
  { ic: '⛏', name: 'Mine sur Séléné', tpl: 'Base minière Séléné', dv: '≈ 6 500 m/s', dur: 'semaines', mis: ['mBase', 'mine1', 'localO2'],
    how: 'Pose la base dans un biome riche (scanner en orbite d\'abord), remplis les conteneurs puis ramène le minerai sur Terra pour le vendre.' },
);
