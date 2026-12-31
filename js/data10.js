'use strict';
/* Données v28 : cabine touristique et télescope orbital. */
const NP10 = {
  touristCab: { name: 'Cabine panoramique Belvédère', cat: 'station', cost: 12000, m: 2.4, h: 1.8, w: 2.5, shape: 'cupola', crew: 6, noCtl: true, tourist: true, r: { LS: 30, EC: 60 },
    desc: '6 sièges de passagers sous un grand dôme vitré. Les contrats de tourisme remplis avec cette cabine à bord rapportent 50 % de plus.' },
  telescope: { name: 'Télescope orbital Argus', cat: 'sci', cost: 16000, m: 1.1, h: 2.2, w: 1.25, shape: 'telescope', scope: true, r: { EC: 20 },
    desc: 'En orbite (sans équipage requis), il observe en continu : +1 🔬 par jour par astre différent dont il est en orbite, jusqu\'à 10 jours par astre. Remplit aussi les survols rasants à 3× l\'altitude demandée.' },
};
for (const k in NP10) { NP10[k].id = k; PARTS[k] = NP10[k]; }
TECH.push({ id: 'tourism', name: 'Tourisme et observation', col: 7, row: 5, cost: 700, req: ['stations'], parts: ['touristCab', 'telescope'] });

/* ---------- v29 : nouvelles expériences, nouveaux modules de science, labos plus productifs ---------- */
Object.assign(EXPS, {
  aurora: { name: 'Caméra aurorale', base: 14, tx: 1, sits: ['haute', 'proche'], biome: [], sz: 0, kind: 'probe' },
  cosmic: { name: 'Détecteur de rayons cosmiques', base: 16, tx: 1, sits: ['proche', 'loin'], biome: [], sz: 0, kind: 'probe', dur: 1 },
  radio: { name: 'Radioastronomie', base: 24, tx: 1, sits: ['proche', 'loin'], biome: [], sz: 1, kind: 'probe' },
  core: { name: 'Carottage profond', base: 36, tx: 0.5, sits: ['sol'], biome: ['sol'], sz: 1, kind: 'rover', dur: 1 },
  fluid: { name: 'Physique des fluides en apesanteur', base: 32, tx: 1, sits: ['proche', 'loin'], biome: [], sz: 1, kind: 'crew', dur: 2 },
  microb: { name: 'Culture microbienne', base: 42, tx: 0.7, sits: ['sol', 'proche', 'loin'], biome: ['sol'], sz: 2, kind: 'crew', dur: 3 },
  crystal: { name: 'Croissance de cristaux', base: 55, tx: 0.8, sits: ['proche', 'loin'], biome: [], sz: 2, kind: 'crew', dur: 5 },
});
const NP10b = {
  expAurora: { name: 'Caméra aurorale Boréa', cat: 'sci', cost: 900, m: 0.01, h: 0.3, w: 0.3, shape: 'inst', look: 'cam', col: 'navy', radial: true, exp: 'aurora', desc: 'Filme les aurores en haute atmosphère et en orbite basse. Petit, radial : empiles-en plusieurs !' },
  expCosmic: { name: 'Détecteur de rayons cosmiques', cat: 'sci', cost: 1400, m: 0.02, h: 0.35, w: 0.3, shape: 'inst', look: 'box', col: 'gold', radial: true, exp: 'cosmic', desc: 'Compte les rayons cosmiques pendant 1 jour, en orbite ou dans l\'espace lointain.' },
  expRadio: { name: 'Radiotélescope compact Écoute', cat: 'sci', cost: 4200, m: 0.12, h: 0.6, w: 0.6, shape: 'dish', radial: true, exp: 'radio', desc: 'Petite antenne d\'écoute du ciel radio : riche en science autour des géantes et loin d\'Hélios. Se déploie avec les antennes (à replier dans l\'atmosphère).' },
  expCore: { name: 'Carotteuse Taupe', cat: 'sci', cost: 5200, m: 0.3, h: 0.9, w: 0.5, shape: 'drill', radial: true, exp: 'core', desc: 'Fore 2 m sous la surface pendant 1 jour (posé au sol). Une carotte par biome.' },
  bioModule: { name: 'Module de biologie Gaïa', cat: 'station', cost: 14000, m: 2.2, h: 2.0, w: 2.5, shape: 'module', col: 'white', ring: 'green', rings: 3, crew: 2, noCtl: true, ecUse: 0.1, exp: 'microb', sciLab: 0.1, r: { LS: 8, O2: 4 },
    desc: '2 places. Culture microbienne de 3 jours (équipage requis) et +10 % sur les expériences.' },
  fluidRack: { name: 'Bâti de physique Newton', cat: 'station', cost: 9000, m: 1.2, h: 1.4, w: 1.25, shape: 'module', col: 'white', ring: 'navy', rings: 2, ecUse: 0.06, exp: 'fluid',
    desc: 'Expérience de fluides en apesanteur (2 jours, équipage à bord du vaisseau). Plusieurs bâtis = plusieurs expériences en parallèle.' },
  crystalLab: { name: 'Four à cristaux Quartz', cat: 'station', cost: 16000, m: 1.8, h: 1.6, w: 1.25, shape: 'module', col: 'silver', ring: 'orange', rings: 2, ecUse: 0.2, heat: 1, exp: 'crystal',
    desc: 'Fait pousser des cristaux parfaits en apesanteur pendant 5 jours (équipage requis). Énorme valeur scientifique.' },
  labMini2: { name: 'Mini-labo automatique Curio II', cat: 'sci', cost: 6000, m: 0.3, h: 0.8, w: 0.625, shape: 'module', col: 'white', ring: 'gold', rings: 3, ecUse: 0.08, lab: { rate: 2.5, cap: 120, auto: true },
    desc: 'Labo robotisé amélioré : 2,5 🔬/jour sans équipage (×2 à ×4 autour des autres mondes).' },
  labHypatie: { name: 'Laboratoire de recherche Hypatie', cat: 'station', cost: 45000, m: 6, h: 4, w: 2.5, shape: 'module', col: 'white', ring: 'green', rings: 5, crew: 4, noCtl: true, ecUse: 0.5, heat: 4, sciLab: 0.35,
    lab: { rate: 30, cap: 3000 }, r: { EC: 300, LS: 16, O2: 16 },
    desc: 'Le plus grand laboratoire : 4 places, 30 🔬/jour avec équipage, +35 % sur les expériences, analyse les données 2× plus vite.' },
};
for (const k in NP10b) { NP10b[k].id = k; NP10b[k].r = NP10b[k].r || {}; PARTS[k] = NP10b[k]; }
// labos existants : plus productifs, plus de stockage
for (const [id, rate, cap, desc] of [
  ['labMini', 1, 40, 'Laboratoire robotisé : 1 🔬/jour sans équipage. ×0,3 au sol de Terra, ×1 en orbite, ×2 à ×4 sur et autour des autres mondes.'],
  ['labField', 3, 100, '1 place. Avec un·e astronaute : 3 🔬/jour (plus avec un·e scientifique). Pose-le dans un nouveau biome pour récolter sa science.'],
  ['labOrbital', 15, 1200, 'Module de station : 3 places, 15 🔬/jour avec équipage et +15 % sur les expériences.'],
  ['labSurface', 12, 900, 'Module de base au sol : 2 places, 12 🔬/jour, très productif sur les autres mondes.']]) { const d = PARTS[id]; if (d && d.lab) { d.lab.rate = rate; d.lab.cap = cap; d.desc = desc; } }
TECH.push(
  { id: 'sciInst2', name: 'Instruments avancés', col: 2, row: 7, cost: 260, req: ['basicSci'], parts: ['expAurora', 'expCosmic', 'expRadio', 'expCore', 'labMini2'] },
  { id: 'sciStation', name: 'Recherche orbitale', col: 8, row: 4, cost: 900, req: ['tourism'], parts: ['bioModule', 'fluidRack', 'crystalLab', 'labHypatie'] },
);
if (PARTS.lab && !PARTS.lab.lab) { PARTS.lab.lab = { rate: 4, cap: 300 }; PARTS.lab.desc = '2 places. Avec un équipage : 4 🔬/jour de recherche, analyse des données (🧪) et +25 % de science sur les expériences.'; }
