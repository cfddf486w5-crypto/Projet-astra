'use strict';
/* =====================================================================
   Données v24 : cartographie, porte de saut constructible, ressources
   exotiques d'Astrée, radiotélescope, Nébuleuse d'Ondine, chantier
   orbital, nouvelles pièces déployables (bras, réflecteur, rotor).
   ===================================================================== */
Object.assign(RES_INFO, {
  CRY: { name: 'Cristaux d\'Astrée', ic: '💎', price: 45000 },
  BGZ: { name: 'Gaz bleu de Titanide', ic: '🔷', price: 28000 },
});
MINED.push('CRY', 'BGZ');
const NP8 = {
  scanAtlas: { name: 'Cartographe orbital Atlas', cat: 'sci', cost: 6500, m: 0.08, h: 0.9, w: 1.4, shape: 'dish', radial: true, scan: 2, ecUse: 0.2,
    desc: 'Radar de cartographie à large fauchée (deux fois le scanner Orbis). Se déploie dans le vide. Mets-le en orbite polaire pour couvrir toute la planète, pôles compris.' },
  sigDish: { name: 'Radiotélescope Écoute', cat: 'sci', cost: 60000, m: 1.2, h: 2.2, w: 6, shape: 'dishL', radial: true, sig: 1, ant: 1e11, ecUse: 0.5,
    desc: 'Immense parabole d\'écoute du ciel profond. Dans la galaxie d\'Astrée, loin de l\'étoile, elle capte et décode un mystérieux signal…' },
  reflectorL: { name: 'Réflecteur géant Iris', cat: 'comm', cost: 42000, m: 0.9, h: 1.6, w: 8, shape: 'dishL', radial: true, ant: 5e12, relay: true,
    desc: 'Relais déployable de 8 m : le plus puissant de tous. Se replie pour la montée, s\'arrache s\'il est ouvert dans l\'atmosphère.' },
  gateSeg: { name: 'Segment de porte Arche', cat: 'util', cost: 1500000, m: 30, h: 2.2, w: 6, shape: 'gateSeg', gateSeg: 1,
    desc: 'Arc de l\'anneau d\'une porte de saut. Il en faut 4 autour d\'un Cœur de porte, assemblés en orbite (lancés ensemble ou amarrés).' },
  gateCore: { name: 'Cœur de porte Arche', cat: 'util', cost: 3000000, m: 40, h: 4, w: 5, shape: 'jump', gateCore: true, qlink: true, r: { EC: 40000 },
    desc: 'Cœur d\'une porte de saut permanente. Avec 4 segments, la station devient une PORTE : tout vaisseau dans la même sphère d\'influence la traverse sans moteur de saut (25 000 ⚡ puisés dans la porte). Deux portes reliées = arrivée juste à côté de l\'autre porte.' },
  cryBin: { name: 'Coffre à cristaux', cat: 'station', cost: 3000, m: 0.4, h: 1.0, w: 1.25, shape: 'oreTank', r: { CRY: 2 }, desc: '2 t de cristaux d\'Astrée (Braise, Opaline, Luciole). Revendus 45 000 $/t ; 1 t remplace 4 000 ⚡ pour un moteur de saut.' },
  bgzTank: { name: 'Réservoir de gaz bleu', cat: 'station', cost: 2500, m: 0.3, h: 1.4, w: 1.25, shape: 'xeTank', r: { BGZ: 2 }, desc: '2 t de gaz bleu, aspiré dans l\'atmosphère de Titanide avec un collecteur. Revendu 28 000 $/t.' },
  bgzReactor: { name: 'Réacteur à gaz bleu Saphir', cat: 'power', cost: 80000, m: 2.2, h: 1.8, w: 1.25, shape: 'reactor', conv: { rate: 0.0002, in: { BGZ: 1 }, out: { EC: 60000 }, ec: 0 }, r: { EC: 500 },
    desc: 'Brûle le gaz bleu de Titanide : 12 ⚡/s sans soleil ni chaleur résiduelle. 1 t dure plus de 2 mois.' },
  yard: { name: 'Chantier orbital Forge', cat: 'station', cost: 250000, m: 12, h: 3, w: 3.75, shape: 'module', yard: true, crew: 2, r: { MET: 20, LS: 30, O2: 30 },
    desc: 'Atelier spatial : depuis le hangar, construis et lance un vaisseau directement à côté de cette station (« Site : chantier orbital »), sans décoller de Terra. Coûte 15 % de plus et consomme des métaux (1 t par tranche de 10 t).' },
  armRobot: { name: 'Bras robotique Héron', cat: 'util', cost: 18000, m: 0.25, h: 1.6, w: 0.5, shape: 'arm', radial: true, arm: 12,
    desc: 'Bras articulé de 12 m qui se déplie : l\'amarrage accepte jusqu\'à 12 m de distance et 3 m/s, le bras ramène l\'autre vaisseau. Se replie pour la montée.' },
  drillDeep: { name: 'Foreuse déployable Mammouth', cat: 'station', cost: 14000, m: 0.6, h: 2.2, w: 0.7, shape: 'drill', radial: true, drill: 1.4, depDrill: true,
    desc: 'Grosse foreuse télescopique : 4 fois la Taupe, mais elle doit être déployée (bouton DÉPLOYER) une fois posé·e. Elle s\'arrache si on décolle tête déployée dans l\'atmosphère.' },
  rotorE: { name: 'Rotor électrique Libellule', cat: 'eng', cost: 9000, m: 0.3, thrust: 14, ispA: 1, ispV: 1, h: 0.8, w: 3.2, shape: 'rotor', rotor: 22,
    desc: 'Hélice électrique pour voler dans une atmosphère (Terra, Éden, Lyre, Thalassa, Mirage…). Poussée selon la densité de l\'air, 22 ⚡/s à plein régime. Aucun effet dans le vide.' },
};
for (const k in NP8) { NP8[k].id = k; NP8[k].r = NP8[k].r || {}; PARTS[k] = NP8[k]; }
TECH.push(
  { id: 'mapping', name: 'Cartographie orbitale', col: 5, row: 9, cost: 120, req: ['prospect'], parts: ['scanAtlas', 'armRobot', 'rotorE', 'drillDeep'] },
  { id: 'deepListen', name: 'Écoute du ciel profond', col: 10, row: 6, cost: 3200, req: ['jumpTech'], parts: ['sigDish', 'reflectorL', 'cryBin', 'bgzTank', 'bgzReactor'] },
  { id: 'gateTech', name: 'Portes de saut', col: 10, row: 7, cost: 4800, req: ['jumpTech'], parts: ['gateSeg', 'gateCore'] },
  { id: 'yardTech', name: 'Chantiers orbitaux', col: 8, row: 9, cost: 1400, req: ['future'], parts: ['yard'] },
);
MISSIONS.push(
  { id: 'mapFull', name: 'Atlas complet', desc: 'Cartographier un astre à 97 % ou plus avec un scanner (orbite polaire conseillée).', funds: 250000, sci: 120 },
  { id: 'polarOrbit', name: 'Par-dessus les pôles', desc: 'Atteindre une orbite à plus de 80° d\'inclinaison.', funds: 60000, sci: 30 },
  { id: 'yard1', name: 'Né dans l\'espace', desc: 'Lancer un vaisseau depuis un chantier orbital.', funds: 400000, sci: 150 },
  { id: 'crystal', name: 'Les cristaux d\'Astrée', desc: 'Extraire 1 t de cristaux d\'Astrée.', funds: 900000, sci: 300 },
  { id: 'blueGas', name: 'Écume bleue', desc: 'Aspirer 1 t de gaz bleu dans l\'atmosphère de Titanide.', funds: 900000, sci: 300 },
  { id: 'edenColony', name: 'La colonie d\'Éden', desc: 'Faire grandir une colonie de 6 habitants ou plus sur Éden.', funds: 6000000, sci: 2000 },
  { id: 'gate1', name: 'L\'Arche', desc: 'Assembler une porte de saut (Cœur + 4 segments) en orbite.', funds: 8000000, sci: 2500 },
  { id: 'gateJump', name: 'Passage', desc: 'Traverser une porte de saut.', funds: 2000000, sci: 800 },
  { id: 'signal', name: 'Le signal', desc: 'Décoder entièrement le signal capté depuis la galaxie d\'Astrée.', funds: 5000000, sci: 3000 },
  { id: 'ondine', name: 'La nébuleuse', desc: 'Sauter vers la Nébuleuse d\'Ondine.', funds: 8000000, sci: 3500 },
  { id: 'mirageLand', name: 'Dunes chantantes', desc: 'Se poser sur Mirage.', funds: 6000000, sci: 2500 },
  { id: 'vestige', name: 'Le Vestige', desc: 'Atteindre l\'origine du signal sur Nacre.', funds: 12000000, sci: 6000 },
);
Object.assign(RES_AB, {
  braise: { ORE: 1, MET: 1, CRY: 0.8 }, luciole: { ORE: 0.7, MET: 0.4, ICE: 0.2, CRY: 0.4 }, opaline: { ICE: 1, ORE: 0.3, CRY: 0.6 },
  titanide: { GAS: 1, HE3: 1, BGZ: 1 },
  mirage: { ORE: 0.8, MET: 0.6, GAS: 0.2 }, abysse: { ICE: 1, ORE: 0.2 }, colosse: { GAS: 1, HE3: 1.2 }, nacre: { ORE: 0.5, MET: 0.5, CRY: 1 }, grenat: { ORE: 0.9, MET: 1.1 }, cinabre: { ORE: 1, MET: 1.3, CRY: 0.4 }, sombre: { ICE: 1.3, GAS: 0.5 },
});
ANOMS.push({ id: 'a_vestige', body: 'nacre', th: 1.9, z: 60, kind: 'monolith', name: 'Le Vestige', desc: 'Une arche de cristal haute de 60 m, couverte de symboles. Elle pulse au rythme exact du signal capté depuis Astrée.' });
