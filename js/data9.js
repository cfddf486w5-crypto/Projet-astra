'use strict';
/* =====================================================================
   Données v25 : bouclier épais, sous-marin, sonde blindée pour géantes,
   aile à volets, atelier de pièces, comptoir commercial, reliques.
   ===================================================================== */
RES_INFO.PRT = { name: 'Pièces fabriquées', ic: '⚙', price: 20000 };
const NP9 = {
  shieldHeavy: { name: 'Bouclier ablatif épais', cat: 'util', cost: 1400, m: 0.7, h: 0.4, w: 1.3, shape: 'shield', shield: true, abl: 2.4,
    desc: 'Deux fois et demie plus de matière ablative que le bouclier standard : pour les retours de Séléné ou de plus loin. S\'use moins vite à chaque rentrée.' },
  subHull: { name: 'Coque de plongée Nautile', cat: 'util', cost: 22000, m: 2.5, h: 1.6, w: 1.25, shape: 'module', sub: 3000, r: { EC: 200 },
    desc: 'Coque pressurisée à ballasts. Une fois posé·e sur un océan (Terra, Thalassa, Éden), les boutons ⬇ ⬆ font plonger jusqu\'à 3 000 m. Au-delà de 150 m : biome « Abysses » pour la science.' },
  hullArmor: { name: 'Blindage de plongée Abîme', cat: 'sci', cost: 18000, m: 1.2, h: 1.0, w: 0.6, shape: 'box', radial: true, deepHull: true,
    desc: 'Blindage radial pour sonde atmosphérique : la sonde survit 4 fois plus profond dans une géante gazeuse et récolte de la science à chaque couche de nuages.' },
  wingFlap: { name: 'Aile à volets Faucon', cat: 'rover', cost: 2600, m: 0.4, h: 3.2, w: 2.4, shape: 'wing', radial: true, wing: 6, fin: 1.3, flap: 1.6,
    desc: 'Aile à volets : la portance augmente de 60 % sous 250 m/s quand le train est sorti (approche et décollage courts).' },
  factory: { name: 'Atelier de fabrication Ruche', cat: 'station', cost: 60000, m: 4, h: 2.4, w: 2.5, shape: 'isru', conv: { rate: 0.00004, in: { MET: 1 }, out: { PRT: 1 }, ec: 25 }, r: { PRT: 1 },
    desc: 'Transforme les métaux en pièces fabriquées (1 t → 1 t, 25 ⚡/s). Avec des pièces dans un chantier orbital, le lancement là-haut ne coûte plus d\'argent.' },
  partsBin: { name: 'Magasin de pièces', cat: 'station', cost: 2000, m: 0.4, h: 1.1, w: 1.25, shape: 'storage', r: { PRT: 4 }, desc: '4 t de pièces fabriquées.' },
  tradePost: { name: 'Comptoir commercial Agora', cat: 'station', cost: 90000, m: 3, h: 2.2, w: 2.5, shape: 'module', trade: true, crew: 1,
    desc: 'Comptoir de commerce : vends tes ressources sur place, au cours de la galaxie où tu te trouves (les cours suivent des cycles réguliers), et achète du carburant.' },
};
for (const k in NP9) { NP9[k].id = k; NP9[k].r = NP9[k].r || {}; PARTS[k] = NP9[k]; }
TECH.push(
  { id: 'oceanTech', name: 'Exploration océanique', col: 6, row: 9, cost: 900, req: ['heavy'], parts: ['subHull', 'shieldHeavy', 'wingFlap'] },
  { id: 'deepProbe', name: 'Sondes de plongée', col: 7, row: 9, cost: 1300, req: ['gasGiants'], parts: ['hullArmor'] },
  { id: 'industry2', name: 'Industrie spatiale', col: 9, row: 9, cost: 2400, req: ['yardTech'], parts: ['factory', 'partsBin', 'tradePost'] },
);
MISSIONS.push(
  { id: 'dive1', name: 'Vingt mille lieues', desc: 'Plonger à plus de 500 m sous un océan extraterrestre.', funds: 700000, sci: 300 },
  { id: 'gasDive', name: 'Dans l\'œil de la géante', desc: 'Faire descendre une sonde blindée sous les nuages d\'une géante gazeuse.', funds: 900000, sci: 400 },
  { id: 'relic3', name: 'Les trois fragments', desc: 'Retrouver les trois fragments cachés révélés par le Vestige.', funds: 15000000, sci: 7000 },
  { id: 'trade1', name: 'Marchand des étoiles', desc: 'Vendre pour 1 000 000 $ dans des comptoirs hors de Terra.', funds: 500000, sci: 100 },
  { id: 'made1', name: 'Fabriqué là-haut', desc: 'Fabriquer 2 t de pièces hors de Terra.', funds: 600000, sci: 200 },
);
