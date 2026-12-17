'use strict';
/* ======================================================================
   EXTENSION « SURVIE & NETCOM »
   - Oxygène (O2) séparé des vivres : jours-personne d'air respirable.
     Générateurs d'oxygène dès la première science, épurateurs, MOXIE.
   - Radiations : dose par astronaute, abris et tempêtes solaires.
   - Netcom : petit relais bon marché, qualité du signal, vue réseau.
   - Voyages pour débuter : guides et modèles faisables tôt.
   ====================================================================== */

/* ---------------- Oxygène dans les modules habités ----------------
   O2 en jours-personne. Les capsules emportent peu d'air : au-delà de
   quelques jours, il faut un générateur ou des réserves. */
const O2_CAP = { capsule1: 2, capsule2: 4, capsule3: 6, lab: 3, stationCore: 12, stationHab: 60, baseHab: 45, cockpit: 8, centrifuge: 3, crewRack: 2, crewRackL: 8, habS: 15, habL: 90, cupola: 1, gravRing: 6 };
for (const id in O2_CAP) if (PARTS[id]) { PARTS[id].r = Object.assign({}, PARTS[id].r, { O2: O2_CAP[id] }); }
PARTS.habS.desc = '30 jours-personne de vivres (eau, nourriture) et 15 d\'oxygène.';
PARTS.habL.desc = '180 jours-personne de vivres et 90 d\'oxygène.';
PARTS.lsBox.desc = '6 jours-personne d\'eau et de nourriture, fixation latérale.';
// protection naturelle contre les radiations (parois, eau, régolithe)
PARTS.stationHab.radShield = 0.15; PARTS.baseHab.radShield = 0.35; PARTS.habL.radShield = 0.1; PARTS.greenhouse.radShield = 0.1;
// la serre produit aussi de l'oxygène
PARTS.greenhouse.o2Gen = 1.5; PARTS.greenhouse.desc += ' Produit l\'oxygène de 1,5 personne.';
PARTS.surfGreen && (PARTS.surfGreen.o2Gen = 1);

const NP3 = {
  // --- oxygène ---
  o2Can: { name: 'Cartouches d\'oxygène', cat: 'life', cost: 150, m: 0.03, h: 0.45, w: 0.35, shape: 'inst', look: 'cyl', col: 'white', radial: true, r: { O2: 3 }, desc: '3 jours-personne d\'oxygène en bouteilles, fixation latérale.' },
  o2Tank: { name: 'Réservoir d\'oxygène O-20', cat: 'life', cost: 600, m: 0.2, h: 0.7, w: 1.25, shape: 'module', col: 'white', ring: 'navy', rings: 2, r: { O2: 20 }, desc: '20 jours-personne d\'oxygène sous pression, pièce de pile 1,25 m.' },
  o2Gen: { name: 'Générateur d\'oxygène Élektron', cat: 'life', cost: 900, m: 0.08, h: 0.5, w: 0.45, shape: 'inst', look: 'box', col: 'white', radial: true, o2Gen: 1, desc: 'Électrolyse de l\'eau : l\'oxygène d\'une personne pour 0,05 ⚡/s et un peu d\'eau des vivres.' },
  solarPetal: { name: 'Panneau solaire Pétale', cat: 'power', cost: 200, m: 0.004, h: 0.6, w: 0.35, shape: 'solarFixed', radial: true, solar: 0.2, desc: 'Petit panneau fixe : 0,2 ⚡/s, juste de quoi faire tourner un générateur d\'oxygène.' },
  scrubber: { name: 'Épurateur CO₂ Sabatier', cat: 'life', cost: 2200, m: 0.3, h: 0.6, w: 1.25, shape: 'module', col: 'silver', ring: 'navy', rings: 3, o2Rec: 0.4, desc: 'Récupère l\'oxygène du CO₂ expiré : −40 % de consommation d\'O₂. 0,03 ⚡/s par personne.' },
  o2GenL: { name: 'Électrolyseur OGS', cat: 'life', cost: 3500, m: 0.4, h: 0.8, w: 1.25, shape: 'module', col: 'white', ring: 'green', rings: 3, o2Gen: 4, desc: 'Générateur de station : l\'oxygène de 4 personnes (0,2 ⚡/s à plein régime).' },
  algae: { name: 'Photobioréacteur à algues', cat: 'life', cost: 7000, m: 0.9, h: 1.2, w: 1.25, shape: 'module', col: 'greenGlass', ring: 'silver', rings: 3, o2Gen: 2.5, lsMul: 0.9, desc: 'Des micro-algues produisent l\'oxygène de 2,5 personnes et un peu de nourriture (−10 % de vivres).' },
  moxie: { name: 'Extracteur MOXIE', cat: 'life', cost: 6000, m: 0.25, h: 0.5, w: 0.6, shape: 'inst', look: 'box', col: 'gold', radial: true, o2Atmo: 3, desc: 'Posé sur un monde à atmosphère (hors Terra) : extrait l\'oxygène de 3 personnes du CO₂ ambiant. 0,3 ⚡/s.' },
  suitPlus: { name: 'Réserve de combinaisons', cat: 'life', cost: 800, m: 0.05, h: 0.5, w: 0.45, shape: 'box', radial: true, evaO2: 2, desc: 'Sacs dorsaux améliorés : 12 h d\'oxygène en sortie au lieu de 6 h.' },
  // --- radioprotection ---
  radVest: { name: 'Gilets AstroRad', cat: 'life', cost: 700, m: 0.04, h: 0.4, w: 0.45, shape: 'box', radial: true, radShield: 0.15, desc: 'Gilets de polyéthylène pour l\'équipage : −15 % de dose de radiations.' },
  shelter: { name: 'Abri anti-radiations', cat: 'life', cost: 4000, m: 1.2, h: 1.0, w: 1.25, shape: 'module', col: 'white', ring: 'yellow', rings: 2, radShield: 0.4, r: { LS: 4 }, desc: 'Parois remplies d\'eau : −40 % de dose, indispensable contre les tempêtes solaires.' },
  stormShelter: { name: 'Abri anti-tempête 2,5 m', cat: 'life', cost: 9000, m: 3.5, h: 1.4, w: 2.5, shape: 'module', col: 'white', ring: 'yellow', rings: 3, radShield: 0.65, r: { LS: 10 }, desc: 'Gros abri blindé pour les vols vers Rubra et Jovis : −65 % de dose.' },
  dosimeter: { name: 'Dosimètre d\'équipage', cat: 'life', cost: 300, m: 0.005, h: 0.25, w: 0.25, shape: 'inst', look: 'det', col: 'yellow', radial: true, dosi: true, desc: 'Prévient des tempêtes solaires 2 h avant leur arrivée et affiche la dose en direct.' },
  // --- Netcom ---
  antRelayS: { name: 'Relais Pinson', cat: 'comm', cost: 700, m: 0.03, h: 0.6, w: 0.6, shape: 'dish', radial: true, ant: 1e9, relay: true, desc: 'Petit relais Netcom bon marché : retransmet les autres vaisseaux. 3 en orbite haute couvrent tout le système Terra.' },
  relayCube: { name: 'Relais CubeSat', cat: 'comm', cost: 400, m: 0.006, h: 0.3, w: 0.3, shape: 'inst', look: 'panel', col: 'gold', radial: true, ant: 2e8, relay: true, desc: 'Antenne patch relais pour CubeSat : constellations légères en orbite basse.' },
};
for (const k in NP3) { NP3[k].id = k; NP3[k].r = NP3[k].r || {}; PARTS[k] = NP3[k]; }

TECH.find(t => t.id === 'survival').parts.push('o2Gen', 'o2Can', 'solarPetal', 'o2Tank');
TECH.find(t => t.id === 'bioregen').parts.push('algae');
TECH.find(t => t.id === 'isruTech').parts.push('moxie');
TECH.find(t => t.id === 'miniSat').parts.push('relayCube');
TECH.push(
  { id: 'netcom', name: 'Réseau Netcom', col: 2, row: 8, cost: 20, req: ['eng1'], parts: ['antRelayS', 'dosimeter'] },
  { id: 'airRegen', name: 'Régénération de l\'air', col: 3, row: 8, cost: 60, req: ['survival', 'electrics'], parts: ['scrubber', 'o2GenL', 'radVest', 'suitPlus'] },
  { id: 'radProt', name: 'Radioprotection', col: 5, row: 6, cost: 180, req: ['airRegen', 'lifeSup'], parts: ['shelter', 'stormShelter'] },
);
for (const t of TECH) for (const p of t.parts) PART_TECH[p] = t.id;

/* ---------------- Jalons ---------------- */
MISSIONS.splice(MISSIONS.findIndex(m => m.id === 'sat') + 1, 0,
  { id: 'netcom1', name: 'Premier relais Netcom', desc: 'Placer en orbite un satellite équipé d\'une antenne relais.', funds: 30000, sci: 10 },
  { id: 'day1', name: 'Vingt-quatre heures', desc: 'Ramener sur Terra un équipage resté au moins 24 h en vol orbital.', funds: 35000, sci: 12 },
  { id: 'selTour', name: 'Tour de Séléné', desc: 'Ramener sur Terra un vaisseau entré dans la sphère d\'influence de Séléné.', funds: 70000, sci: 25 },
  { id: 'farSide', name: 'Face cachée', desc: 'Garder la liaison radio posé sur Séléné grâce à au moins un relais.', funds: 60000, sci: 25 },
  { id: 'minaraTour', name: 'Escapade sur Minara', desc: 'Ramener sur Terra un équipage entré dans la sphère d\'influence de Minara.', funds: 110000, sci: 40 },
);

/* ---------------- Modèles faisables tôt ---------------- */
TEMPLATES.splice(1, 0,
  { name: 'Orbiteur Pionnier', note: 'Premier vol orbital habité avec générateur d\'oxygène : pièces des 4 premières technologies, moins de 18 t.',
    parts: [S('chute'), S('capsule1', [{ id: 'o2Gen', n: 1 }, { id: 'solarPetal', n: 2 }, { id: 'expTemp', n: 1 }]), S('shield'), S('decoupler'), S('tankM'), S('tankS'), S('eSpark', [{ id: 'battery', n: 1 }]), S('decoupler'), S('tankM', [{ id: 'srbRad', n: 4 }]), S('tankM'), S('tankM'), S('eSwivel')] },
  { name: 'Relais Pinson', note: 'Satellite relais Netcom bon marché : à placer à 3 autour de Terra, espacés de 120°.',
    parts: [S('fairing'), S('probe', [{ id: 'antRelayS', n: 1 }, { id: 'solarPetal', n: 2 }, { id: 'battery', n: 1 }]), S('tankS'), S('eSpark'), S('decoupler'), S('tankM', [{ id: 'srbRad', n: 2 }]), S('tankM'), S('tankM'), S('eSwivel')] },
  { name: 'Sonde Tour de Séléné', note: 'Sonde de survol en retour libre : passe derrière Séléné et revient se poser sur Terra.',
    parts: [S('chute'), S('probe', [{ id: 'antEcho', n: 1 }, { id: 'solarPetal', n: 2 }, { id: 'battery', n: 1 }, { id: 'expTemp', n: 1 }]), S('shield'), S('tankM'), S('eSpark'), S('decoupler'), S('tankM', [{ id: 'srbRad', n: 4 }]), S('tankM'), S('tankM'), S('eSwivel')] },
  { name: 'Capsule Séléné O₂', note: 'Équipage autour de Séléné et retour : générateur d\'oxygène, cartouches et panneaux. 26 t : pas de tir niveau 2.',
    parts: [S('chute'), S('capsule1', [{ id: 'o2Gen', n: 1 }, { id: 'o2Can', n: 1 }, { id: 'solarPetal', n: 2 }, { id: 'antEcho', n: 1 }]), S('shield'), S('decoupler'), S('tankL'), S('tankL'), S('eVac'), S('decoupler'), S('tankL', [{ id: 'srbRadL', n: 2 }]), S('tankL'), S('tankL'), S('eFalcon', [{ id: 'fin', n: 4 }])] },
  { name: 'Escapade Minara', note: 'Vol habité de plusieurs jours autour de la petite lune Minara : air, vivres et grand étage de croisière. 26 t : pas de tir niveau 2.',
    parts: [S('chute'), S('capsule1', [{ id: 'o2Gen', n: 1 }, { id: 'o2Can', n: 1 }, { id: 'lsBox', n: 1 }, { id: 'solarPetal', n: 2 }, { id: 'antEcho', n: 1 }]), S('shield'), S('decoupler'), S('tankL'), S('tankL'), S('eVac'), S('decoupler'), S('tankL', [{ id: 'srbRadL', n: 2 }]), S('tankL'), S('tankL'), S('eFalcon', [{ id: 'fin', n: 4 }])] },
);

/* ---------------- Voyages pour débuter ---------------- */
const TRIPS = [
  { ic: '🎈', name: 'Saut suborbital', tpl: 'Sauteur I', dv: '≈ 1 000 m/s', dur: '10 min', mis: ['launch', 'alt10', 'firstSci'],
    how: 'Plein gaz à la verticale, ouvre le parachute en redescendant sous 5 km. Récupère la capsule pour la science.' },
  { ic: '🌍', name: 'Première orbite', tpl: 'Orbiteur Pionnier', dv: '≈ 3 400 m/s', dur: '1 à 24 h', mis: ['space', 'orbit', 'rescue', 'day1'],
    how: 'Bascule vers 45° à 10 km, circularise à l\'apoapside (≈ 80 km). Le générateur d\'oxygène et les panneaux Pétale permettent de rester 24 h là-haut.' },
  { ic: '📡', name: 'Constellation Netcom', tpl: 'Relais Pinson', dv: '≈ 3 800 m/s', dur: '3 lancements', mis: ['sat', 'netcom1', 'relay3'],
    how: 'Place 3 relais sur la même orbite (≥ 700 km), espacés de 120°. La station de suivi affiche le réseau et la couverture.' },
  { ic: '🌘', name: 'Tour de Séléné', tpl: 'Sonde Tour de Séléné', dv: '≈ 4 300 m/s', dur: '≈ 1 j', mis: ['soi', 'selTour'],
    how: 'Depuis l\'orbite basse, lance-toi quand Séléné se lève à l\'horizon (≈ 860 m/s). Vise un passage derrière elle : sa gravité te renvoie vers Terra.' },
  { ic: '👩‍🚀', name: 'Équipage autour de Séléné', tpl: 'Capsule Séléné O₂', dv: '≈ 4 600 m/s', dur: '1 à 3 j', mis: ['mOrbit', 'selTour'],
    how: '26 t : améliore d\'abord le pas de tir. Même trajectoire, freine pour une orbite lunaire puis repars. Surveille l\'oxygène (🫧) et l\'électricité.' },
  { ic: '🛰', name: 'Face cachée', tpl: 'Séléné III', dv: '≈ 5 800 m/s', dur: '2 à 4 j', mis: ['mLand', 'farSide', 'mReturn'],
    how: 'Avec 3 relais en place, pose-toi sur la face de Séléné opposée à Terra : la liaison passe par le réseau Netcom.' },
  { ic: '🪨', name: 'Escapade sur Minara', tpl: 'Escapade Minara', dv: '≈ 4 700 m/s', dur: '5 à 8 j', mis: ['minaraTour'],
    how: '26 t (pas de tir niveau 2). Minara est loin (47 000 km) : le voyage dure plusieurs jours, d\'où le générateur d\'oxygène et la caisse de vivres. Au-delà de 31 000 km, l\'antenne Écho perd Terra : un relais Netcom en orbite haute garde le contact.' },
];

/* ---------------- Radiations ----------------
   Débit de dose en Sv/jour selon l'endroit. Tempêtes solaires : × 30. */
const RAD = { leo: 0.0005, belts: 0.004, moon: 0.0012, deep: 0.0018, inner: 0.004, jovis: 0.05, sick: 0.5, acute: 4 };
