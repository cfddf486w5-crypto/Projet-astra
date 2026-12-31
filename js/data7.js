'use strict';
/* =====================================================================
   Données v23 : moteur de saut intergalactique, nouveaux astres,
   jalons associés et ressources des nouveaux mondes.
   ===================================================================== */
const NP7 = {
  jumpDrive: { name: 'Moteur de saut Hypérion', cat: 'util', cost: 900000, m: 14, h: 3.2, w: 2.5, shape: 'jump', jump: 12000, qlink: true, r: { EC: 2000 },
    desc: 'Replie l\'espace pour passer d\'une galaxie à l\'autre (Hélios ↔ Astrée). Il faut être hors de la sphère d\'influence d\'une planète et avoir 12 000 ⚡ en réserve (batteries, réacteur). Porte un relais quantique : la sonde reste pilotable dans l\'autre galaxie.' },
  batteryXL: { name: 'Banque d\'énergie Z-10K', cat: 'power', cost: 9000, m: 0.6, h: 1.2, w: 2.5, shape: 'batteryStack', r: { EC: 10000 }, desc: '10 000 unités d\'électricité : de quoi charger un moteur de saut.' },
};
for (const k in NP7) { NP7[k].id = k; NP7[k].r = NP7[k].r || {}; PARTS[k] = NP7[k]; }
TECH.push(
  { id: 'jumpTech', name: 'Saut intergalactique', col: 9, row: 7, cost: 2600, req: ['future', 'plasmaProp'], parts: ['jumpDrive', 'batteryXL'] },
);
MISSIONS.push(
  { id: 'delosLand', name: 'Le caillou de Rubra', desc: 'Se poser sur Délos, minuscule lune de Rubra.', funds: 160000, sci: 70 },
  { id: 'orphee', name: 'Les anneaux d\'Orphée', desc: 'Entrer dans la sphère d\'influence d\'Orphée.', funds: 700000, sci: 300 },
  { id: 'lyreLand', name: 'Sous la brume orange', desc: 'Se poser sur Lyre, lune d\'Orphée.', funds: 1000000, sci: 420 },
  { id: 'jump1', name: 'Au-delà des étoiles', desc: 'Sauter vers la galaxie d\'Astrée avec un moteur de saut.', funds: 3000000, sci: 1200 },
  { id: 'eden', name: 'Un nouveau monde', desc: 'Entrer dans la sphère d\'influence d\'Éden.', funds: 2000000, sci: 800 },
  { id: 'edenLand', name: 'Premiers pas sur Éden', desc: 'Se poser sur Éden.', funds: 4000000, sci: 1500 },
  { id: 'jumpHome', name: 'Retour au bercail', desc: 'Revenir de la galaxie d\'Astrée par un second saut.', funds: 1500000, sci: 500 },
);
Object.assign(RES_AB, {
  delos: { ORE: 0.9, MET: 0.6 }, orphee: { GAS: 1, HE3: 0.9 }, lyre: { ORE: 0.4, ICE: 0.6, GAS: 0.8 },
  braise: { ORE: 1, MET: 1 }, eden: { ORE: 0.5, ICE: 0.3, GAS: 0.3 }, luciole: { ORE: 0.7, MET: 0.4, ICE: 0.2 },
  titanide: { GAS: 1, HE3: 1 }, opaline: { ICE: 1, ORE: 0.3 },
});
