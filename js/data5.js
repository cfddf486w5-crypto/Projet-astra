'use strict';
/* ======================================================================
   EXTENSION « LONGS VOYAGES »
   - Propulsion électrique : effet Hall, grilles ioniques, plasma (MPD),
     voile solaire. Carburant dédié : le xénon (XE). Poussée faible mais
     Isp énorme ; l'accélération du temps reste possible pendant la poussée.
   - Ergols cryogéniques : hydrogène et oxygène liquides (LH), Isp 440-460 s,
     mais ils s'évaporent sans cryo-refroidisseur.
   - Hibernation : caissons cryogéniques, l'équipage endormi consomme
     10 % des vivres et de l'oxygène et reçoit moitié moins de radiations.
   - Production : électrolyse de la glace (→ LH), séparation du xénon (gaz).
   ====================================================================== */

/* ---------------- Ressources ---------------- */
RES_INFO.XE = { name: 'Xénon', ic: '🟣', price: 30000 };
RES_INFO.LH = { name: 'Hydrogène et oxygène liquides', ic: '❄', price: 2000 };
const PROPS = ['LF', 'XE', 'LH'];
const BOIL = 0.01; // fraction de LH perdue par jour sans refroidissement actif

/* ---------------- Pièces ---------------- */
const NP5 = {
  // --- propulsion électrique (catégorie dédiée)
  eHallS: { name: 'Propulseur à effet Hall Étoile', cat: 'elec', cost: 3500, m: 0.08, thrust: 1.2, ispA: 100, ispV: 1800, h: 0.35, w: 0.625, shape: 'hall', ion: 3, prop: 'XE',
    desc: 'Premier moteur électrique : 1,2 kN, Isp 1 800 s. Consomme du xénon et 3 ⚡/s à plein régime. Idéal pour les satellites.' },
  eHall: { name: 'Propulseur à effet Hall Vega', cat: 'elec', cost: 14000, m: 0.4, thrust: 5, ispA: 100, ispV: 2600, h: 0.5, w: 1.25, shape: 'hall', ion: 14, prop: 'XE',
    desc: '5 kN, Isp 2 600 s, 14 ⚡/s. Le cheval de trait des remorqueurs spatiaux.' },
  eIonL: { name: 'Grille ionique Nébuleuse', cat: 'elec', cost: 48000, m: 1.6, thrust: 14, ispA: 100, ispV: 5000, h: 1.3, w: 2.5, shape: 'ionGrid', ion: 70, prop: 'XE',
    desc: 'Gros moteur ionique à grilles : 14 kN, Isp 5 000 s, 70 ⚡/s. Demande une centrale à fission ou une immense voilure solaire.' },
  eMPD: { name: 'Propulseur plasma Foudre (MPD)', cat: 'elec', cost: 120000, m: 3.2, thrust: 60, ispA: 100, ispV: 4200, h: 2.0, w: 2.5, shape: 'mpd', ion: 260, heat: 120, prop: 'XE',
    desc: 'Magnétoplasmadynamique : 60 kN, Isp 4 200 s. 260 ⚡/s et 120 kW de chaleur : réacteur et radiateurs obligatoires. Pour les vaisseaux-arches.' },
  eSail: { name: 'Voile solaire Icare', cat: 'elec', cost: 25000, m: 0.35, thrust: 0.4, ispA: 1, ispV: 1e9, h: 0.6, w: 1.25, shape: 'sail', sail: 30, prop: 'none',
    desc: 'Voile de 30 m poussée par la lumière : 0,4 kN près de Terra quand elle fait face au soleil, plus près d\'Hélios, moins au loin. La poussée suit l\'angle avec la lumière (cos²). Aucun carburant. Se déploie dans le vide (📡) et se déchire dans l\'atmosphère.' },
  eSailS: { name: 'Voile CubeSat Plume', cat: 'elec', cost: 6000, m: 0.04, thrust: 0.05, ispA: 1, ispV: 1e9, h: 0.3, w: 0.625, shape: 'sail', sail: 12, prop: 'none',
    desc: 'Petite voile de 12 m pour sondes légères : 0,05 kN face au soleil près de Terra. Idéale pour les missions lentes sans carburant.' },
  eSailL: { name: 'Grande voile solaire Dédale', cat: 'elec', cost: 70000, m: 1.2, thrust: 1.6, ispA: 1, ispV: 1e9, h: 0.9, w: 2.5, shape: 'sail', sail: 60, prop: 'none',
    desc: 'Voile de 60 m : 1,6 kN au niveau de Terra, sans carburant ni électricité.' },
  xeTankR: { name: 'Sphère de xénon latérale', cat: 'elec', cost: 900, m: 0.03, h: 0.5, w: 0.5, shape: 'xeRad', radial: true, r: { XE: 0.15 }, desc: '150 kg de xénon sous haute pression.' },
  xeTankS: { name: 'Réservoir de xénon 0,625 m', cat: 'elec', cost: 1800, m: 0.06, h: 0.6, w: 0.625, shape: 'xeTank', r: { XE: 0.3 }, desc: '300 kg de xénon : de quoi faire des milliers de m/s à un petit satellite.' },
  xeTank: { name: 'Réservoir de xénon 1,25 m', cat: 'elec', cost: 6000, m: 0.22, h: 1.0, w: 1.25, shape: 'xeTank', r: { XE: 1.2 }, desc: '1,2 t de xénon en sphères composites.' },
  xeTankL: { name: 'Réservoir de xénon 2,5 m', cat: 'elec', cost: 26000, m: 1.0, h: 1.8, w: 2.5, shape: 'xeTank', r: { XE: 6 }, desc: '6 t de xénon : réserve d\'un remorqueur interplanétaire.' },
  xeSep: { name: 'Séparateur de gaz rares', cat: 'elec', cost: 16000, m: 1.1, h: 1.2, w: 1.25, shape: 'module', col: 'silver', ring: 'navy', rings: 3, heat: 6, conv: { in: { GAS: 1 }, out: { XE: 0.04 }, rate: 0.00008, ec: 3 },
    desc: 'Distille le gaz atmosphérique pour en extraire le xénon : 1 t de gaz → 40 kg de xénon. 3 ⚡/s. Ravitaille tes moteurs électriques sur place.' },
  sepPower: { name: 'Aile solaire SEP 40', cat: 'elec', cost: 18000, m: 0.25, h: 2.4, w: 0.8, shape: 'solarRoll', panel: 7, radial: true, solar: 12, desc: 'Grande aile enroulable pour la propulsion électrique solaire : 12 ⚡/s au niveau de Terra.' },
  ppu: { name: 'Unité de puissance PPU', cat: 'elec', cost: 4500, m: 0.15, h: 0.4, w: 1.25, shape: 'module', col: 'dark', ring: 'gold', rings: 2, ecSave: 0.12, r: { EC: 200 },
    desc: 'Conditionne la puissance des moteurs électriques : réserve de 200 ⚡ et −12 % de consommation électrique.' },
  // --- ergols cryogéniques
  tankH: { name: 'Réservoir cryogénique C-60', cat: 'fuel', cost: 900, m: 0.14, h: 1.9, w: 1.25, shape: 'cryoTank', r: { LH: 0.6 },
    desc: '0,6 t d\'hydrogène et d\'oxygène liquides. Très légers mais volumineux, et ils s\'évaporent (1 %/jour) sans cryo-refroidisseur.' },
  tankHS: { name: 'Réservoir cryogénique C-25', cat: 'fuel', cost: 420, m: 0.06, h: 1.0, w: 1.25, shape: 'cryoTank', r: { LH: 0.25 }, desc: '0,25 t d\'ergols cryogéniques.' },
  tankHL: { name: 'Réservoir cryogénique C-500', cat: 'fuel', cost: 5200, m: 1.1, h: 5.6, w: 2.5, shape: 'cryoTank', r: { LH: 5 }, desc: '5 t d\'ergols cryogéniques en 2,5 m.' },
  eHydro: { name: 'Moteur cryogénique Cygne', cat: 'eng', cost: 5200, m: 0.9, thrust: 110, ispA: 280, ispV: 455, h: 1.6, w: 1.25, shape: 'engine', vac: true, cryoEng: true, prop: 'LH',
    desc: 'Hydrogène-oxygène pour étages supérieurs : Isp 455 s dans le vide. Il lui faut des réservoirs cryogéniques.' },
  eHydroL: { name: 'Moteur cryogénique Orion', cat: 'eng', cost: 24000, m: 3.4, thrust: 1100, ispA: 365, ispV: 445, h: 3.0, w: 2.5, shape: 'engine', cryoEng: true, prop: 'LH',
    desc: 'Gros moteur hydrogène réutilisable : 1 100 kN, Isp 445 s. Brûle aussi bien au sol que dans le vide.' },
  cryoCooler: { name: 'Cryo-refroidisseur d\'ergols', cat: 'fuel', cost: 7000, m: 0.12, h: 0.6, w: 0.5, shape: 'inst', look: 'cyl', col: 'silver', radial: true, boilStop: 20, ecUse: 1.2,
    desc: 'Pompe à chaleur cryogénique : empêche l\'évaporation de 20 t d\'ergols cryogéniques. 1,2 ⚡/s.' },
  electrolyzer: { name: 'Électrolyseur Hydra', cat: 'station', cost: 9500, m: 0.9, h: 1.2, w: 1.25, shape: 'module', col: 'white', ring: 'navy', rings: 4, heat: 8, conv: { in: { ICE: 1 }, out: { LH: 0.85 }, rate: 0.0001, ec: 3.5 },
    desc: 'Casse l\'eau en hydrogène et oxygène puis les liquéfie : 1 t de glace → 0,85 t d\'ergols cryogéniques. 3,5 ⚡/s.' },
  // --- hibernation
  cryoPod: { name: 'Module d\'hibernation Morphée', cat: 'life', cost: 26000, m: 1.4, h: 1.8, w: 1.25, shape: 'cryoPod', crew: 2, noCtl: true, cryo: 2, r: { EC: 40 },
    desc: '2 caissons de stase. Endormi, un astronaute consomme 10 % des vivres et de l\'oxygène et reçoit 50 % des radiations. 0,1 ⚡/s par dormeur.' },
  cryoBay: { name: 'Baie d\'hibernation Arche', cat: 'station', cost: 90000, m: 5.5, h: 3.4, w: 2.5, shape: 'cryoPod', crew: 8, noCtl: true, cryo: 8, radShield: 0.3, r: { EC: 150, LS: 20, O2: 20 },
    desc: '8 caissons de stase blindés pour les vaisseaux-arches : traverse le système solaire en dormant.' },
  stasisCtl: { name: 'Contrôle de stase automatique', cat: 'life', cost: 6000, m: 0.05, h: 0.3, w: 0.4, shape: 'inst', look: 'box', col: 'navy', radial: true, stasisAuto: true, ecUse: 0.02,
    desc: 'Réveille l\'équipage automatiquement à l\'arrivée dans une nouvelle sphère d\'influence ou si l\'électricité baisse.' },
};
for (const k in NP5) { NP5[k].id = k; NP5[k].r = NP5[k].r || {}; PARTS[k] = NP5[k]; }
// Les anciens moteurs électriques passent au xénon (l'ergol reste possible pour les vieux vaisseaux).
for (const id of ['eIon', 'eVasimr']) { PARTS[id].cat = 'elec'; PARTS[id].prop = 'XE'; PARTS[id].propAlt = 'LF'; }
PARTS.eIon.desc = 'Moteur ionique à grilles : 2 kN, Isp 4 200 s, 8 ⚡/s. Brûle du xénon (ou, à défaut, de l\'ergol avec un rendement identique).';
PARTS.eVasimr.desc = 'Idée du futur : plasma chauffé par ondes radio. Isp 6 000 s, 45 ⚡/s. Brûle du xénon (ou de l\'ergol à défaut).';
PARTS.solarXL.cat = 'elec';
CATS.splice(CATS.findIndex(c => c[0] === 'eng') + 1, 0, ['elec', 'Électrique']);

/* ---------------- Technologies ---------------- */
TECH.push(
  { id: 'sepBasics', name: 'Propulsion électrique', col: 4, row: 9, cost: 70, req: ['power2'], parts: ['eHallS', 'xeTankS', 'xeTankR', 'ppu'] },
  { id: 'sepAdv', name: 'Électrique avancée', col: 7, row: 7, cost: 480, req: ['ionTech', 'heavyPower'], parts: ['eIonL', 'xeTankL', 'xeSep', 'eSail', 'sepPower'] },
  { id: 'plasmaProp', name: 'Propulsion plasma', col: 8, row: 6, cost: 900, req: ['sepAdv', 'fission'], parts: ['eMPD', 'eSailL'] },
  { id: 'cryoFuel', name: 'Ergols cryogéniques', col: 6, row: 1, cost: 260, req: ['heavy', 'thermal'], parts: ['tankH', 'tankHS', 'eHydro', 'cryoCooler'] },
  { id: 'cryoFuel2', name: 'Hydrogène lourd', col: 7, row: 1, cost: 520, req: ['cryoFuel', 'superHeavy'], parts: ['tankHL', 'eHydroL', 'electrolyzer'] },
  { id: 'stasis', name: 'Hibernation', col: 7, row: 3, cost: 650, req: ['cryoFuel', 'stationSci'], parts: ['cryoPod', 'stasisCtl'] },
  { id: 'arks', name: 'Vaisseaux-arches', col: 8, row: 3, cost: 1100, req: ['stasis', 'stations'], parts: ['cryoBay'] },
);
TECH.find(t => t.id === 'ionTech').parts.push('eHall', 'xeTank');
for (const k in PART_TECH) delete PART_TECH[k];
for (const t of TECH) for (const p of t.parts) PART_TECH[p] = t.id;

/* ---------------- Jalons ---------------- */
MISSIONS.push(
  { id: 'sep1', name: 'Vol électrique', desc: 'Consommer 200 kg de xénon avec des moteurs électriques.', funds: 60000, sci: 25 },
  { id: 'sail1', name: 'Portée par la lumière', desc: 'Accumuler 100 m/s avec une voile solaire.', funds: 80000, sci: 35 },
  { id: 'cryoBurn', name: 'Feu d\'hydrogène', desc: 'Allumer un moteur cryogénique en orbite autour de Terra.', funds: 40000, sci: 15 },
  { id: 'lhLocal', name: 'Station-service lointaine', desc: 'Produire 1 t d\'ergols cryogéniques à partir de glace hors de Terra.', funds: 180000, sci: 70 },
  { id: 'xeLocal', name: 'Xénon du cru', desc: 'Extraire 50 kg de xénon d\'une atmosphère étrangère.', funds: 150000, sci: 60 },
  { id: 'stasis1', name: 'Sommeil profond', desc: 'Garder un équipage 30 jours en hibernation.', funds: 120000, sci: 50 },
  { id: 'arkJovis', name: 'Odyssée', desc: 'Amener dans la sphère d\'influence de Jovis un vaisseau avec au moins 4 dormeurs.', funds: 900000, sci: 350 },
);

/* ---------------- Modèles ---------------- */
TEMPLATES.push(
  { name: 'Satellite électrique Hermès', note: 'Petit satellite à effet Hall : grimpe lentement mais très loin avec 300 kg de xénon. Laisse tourner le moteur en accélérant le temps.',
    parts: [S('fairing'), S('probe2', [{ id: 'antHeron', n: 1 }, { id: 'solarXL', n: 2 }, { id: 'battery', n: 2 }]), S('xeTankS', [{ id: 'xeTankR', n: 2 }]), S('eHallS'), S('decoupler'), S('tankL'), S('eVac'), S('decoupler'), S('tankXL', [{ id: 'srbRadL', n: 2 }]), S('tankXL'), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Remorqueur ionique Atlas', note: 'Étage de transfert solaire-électrique : 1,2 t de xénon, deux ailes SEP et un moteur Hall Vega. Pour emmener de lourdes charges vers Séléné ou Rubra.',
    parts: [S('dockPort'), S('probe2', [{ id: 'antAigle', n: 1 }, { id: 'sepPower', n: 2 }, { id: 'battery', n: 2 }]), S('ppu'), S('xeTank'), S('eHall'), S('decoupler'), S('tankL'), S('tankM'), S('eVac'), S('decoupler'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Voilier Icare', note: 'Sonde à voile solaire, sans carburant : pointe la voile en prograde (pour s\'éloigner d\'Hélios) ou en rétrograde (pour s\'en approcher).',
    parts: [S('fairing'), S('probe2', [{ id: 'antAigle', n: 1 }, { id: 'battery', n: 2 }, { id: 'solarPetal', n: 2 }]), S('eSail'), S('decoupler'), S('tankL'), S('eVac'), S('decoupler'), S('tankXL', [{ id: 'srbRadL', n: 2 }]), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Lanceur cryogénique Cygne', note: 'Étage supérieur à hydrogène (Isp 455 s) avec cryo-refroidisseur : beaucoup plus de Δv pour aller vers Séléné et au-delà.',
    parts: [S('fairing'), S('probe2', [{ id: 'antHeron', n: 1 }, { id: 'solarL', n: 2 }, { id: 'battery', n: 2 }, { id: 'cryoCooler', n: 1 }]), S('tankH'), S('tankH'), S('eHydro'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Arche Odyssée', note: 'Vaisseau d\'équipage pour les géantes : baie d\'hibernation 8 places, centrale à fission, radiateurs et propulsion plasma. Huit boosters à poudre et deux étages l\'amènent en orbite basse, réservoirs de xénon pleins.',
    parts: [S('dockPortL'), S('capsule3', [{ id: 'antAigle', n: 1 }, { id: 'stasisCtl', n: 1 }]), S('cryoBay', [{ id: 'radL', n: 2 }]), S('reactorL', [{ id: 'radL', n: 4 }]), S('xeTankL'), S('xeTankL'), S('eMPD'), S('decouplerL'), S('tankXXL'), S('tankXXL'), S('tankXXL'), S('eColosse'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 8 }]), S('tankXXL'), S('tankXXL'), S('eColosse', [{ id: 'finL', n: 4 }])] },
);
TRIPS.push(
  { ic: '⚡', name: 'Spirale électrique', tpl: 'Satellite électrique Hermès', dv: '≈ 3 400 m/s + xénon', dur: 'jours de poussée', mis: ['sep1'],
    how: 'Une fois en orbite, mets le moteur Hall à fond en prograde et accélère le temps (jusqu\'à ×1 000 pendant une poussée électrique). L\'orbite grandit en spirale.' },
  { ic: '❄', name: 'Hibernation vers les géantes', tpl: 'Arche Odyssée', dv: '≈ 10 000 m/s', dur: 'années', mis: ['stasis1', 'arkJovis'],
    how: 'Touche la baie d\'hibernation et endors l\'équipage : 10 % de vivres, moitié moins de radiations. Le contrôle de stase les réveille à l\'arrivée.' },
);
