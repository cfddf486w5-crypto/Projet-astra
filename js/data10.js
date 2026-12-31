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
