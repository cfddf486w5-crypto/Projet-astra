/* Taille de l'app : en PWA iOS, la fenêtre peut être plus courte que l'écran (bande vide en bas) : on prend l'écran. */
function appSize() {
  let w = innerWidth, h = innerHeight;
  try { const sc = window.screen; if (navigator.standalone && sc && sc.height) { const land = w > h, a = Math.min(sc.width, sc.height), b = Math.max(sc.width, sc.height), sw = land ? b : a, sh = land ? a : b;
    if (Math.abs(sw - w) < 3 && sh - h > 12 && sh - h < 160) h = sh; } } catch (e) { }
  return [w, h];
}
function applyAppH() { try { const [, h] = appSize(); document.documentElement.style.setProperty('--apph', h + 'px'); } catch (e) { } }
applyAppH(); addEventListener('resize', applyAppH); addEventListener('orientationchange', () => setTimeout(applyAppH, 200));
'use strict';
/* =====================================================================
   PROGRAMME ASTRA — données : corps célestes, pièces, technologies,
   expériences, missions, modèles de fusées.
   ===================================================================== */
const G0 = 9.81, TAU = Math.PI * 2, DAY = 86400, PAD_H = 20, PAD_TH = Math.PI / 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const angN = a => { a %= TAU; if (a > Math.PI) a -= TAU; if (a <= -Math.PI) a += TAU; return a; };
const angDiff = (a, b) => angN(a - b);

/* ---------------- Corps célestes ----------------
   Les orbites sont circulaires et coplanaires (la physique se joue dans le plan
   de l'écliptique). sci : multiplicateurs de science par situation. */
const BODIES = {
  helios: { id: 'helios', name: 'Hélios', type: 'star', R: 2.5e8, mu: 1.1723e18, parent: null, atmo: 0, hmax: 0,
    col: [255, 214, 120], sci: { proche: 10, loin: 8 }, xp: 4, desc: 'L\'étoile du système. Ne t\'en approche pas trop.' },
  cendre: { id: 'cendre', name: 'Cendre', type: 'planet', parent: 'helios', orbitR: 5.26e9, phase0: 0.8, R: 250000, mu: 1.69e11, atmo: 0, hmax: 4000, col: [120, 90, 70], seed: 17, spaceHigh: 80000,
    sci: { sol: 10, proche: 8, loin: 7 }, xp: 4, biomes: ['Plaines de cendres', 'Escarpements', 'Pics brûlés'], desc: 'Planète brûlée, toute proche d\'Hélios. Il faut beaucoup de Δv pour la rejoindre.' },
  vespera: { id: 'vespera', name: 'Vespera', type: 'planet', parent: 'helios', orbitR: 9.8e9, phase0: 3.16, R: 650000, mu: 12 * 650000 ** 2,
    atmo: 90000, rho0: 4.0, H: 7000, hmax: 2500, col: [168, 116, 214], seed: 7, sea: false,
    sci: { sol: 8, basse: 6, haute: 5, proche: 7, loin: 5 }, xp: 3, biomes: ['Vallées pourpres', 'Plaines', 'Crêtes'],
    desc: 'Planète intérieure à l\'atmosphère épaisse et violette. Facile d\'y descendre, très dur d\'en repartir.' },
  terra: { id: 'terra', name: 'Terra', type: 'planet', parent: 'helios', orbitR: 13.6e9, phase0: 0, R: 640000, mu: 9.81 * 640000 ** 2,
    atmo: 70000, rho0: 1.2, H: 5600, hmax: 1500, col: [70, 130, 210], seed: 1, sea: true, spaceHigh: 250000,
    sci: { sol: 0.3, eau: 0.4, basse: 0.7, haute: 0.9, proche: 1, loin: 1.5 }, xp: 1,
    desc: 'Le berceau de l\'humanité. Océans, continents et une atmosphère respirable.' },
  selene: { id: 'selene', name: 'Séléné', type: 'moon', parent: 'terra', orbitR: 12e6, phase0: 1.9, R: 200000, mu: 6.5e10,
    atmo: 0, hmax: 3000, col: [190, 190, 196], seed: 3, spaceHigh: 60000,
    sci: { sol: 4, proche: 3, loin: 2 }, xp: 2, biomes: ['Mers', 'Plateaux', 'Hautes terres'],
    desc: 'La lune de Terra. Pas d\'atmosphère : il faut se poser au moteur.' },
  minara: { id: 'minara', name: 'Minara', type: 'moon', parent: 'terra', orbitR: 47e6, phase0: 3.0, R: 60000, mu: 1.766e9, atmo: 0, hmax: 1200, col: [150, 215, 195], seed: 19, spaceHigh: 30000,
    sci: { sol: 5, proche: 4, loin: 2.5 }, xp: 2, biomes: ['Plaines gelées', 'Pentes', 'Sommets'], desc: 'Seconde lune de Terra, petite et lointaine. Gravité très faible : facile de s\'y poser et d\'en repartir.' },
  rubra: { id: 'rubra', name: 'Rubra', type: 'planet', parent: 'helios', orbitR: 20.7e9, phase0: 1.9, R: 320000, mu: 3.0 * 320000 ** 2,
    atmo: 50000, rho0: 0.07, H: 5000, hmax: 3000, col: [196, 96, 60], seed: 5, spaceHigh: 140000,
    sci: { sol: 8, basse: 5, haute: 5, proche: 7, loin: 5 }, xp: 3, biomes: ['Canyons', 'Plaines rouges', 'Massifs'],
    desc: 'La planète rouge. Atmosphère ténue : parachutes peu efficaces.' },
  keron: { id: 'keron', name: 'Kéron', type: 'moon', parent: 'rubra', orbitR: 3.2e6, phase0: 0.7, R: 65000, mu: 1.0e10,
    atmo: 0, hmax: 1500, col: [140, 120, 105], seed: 9, spaceHigh: 50000,
    sci: { sol: 8, proche: 7, loin: 5 }, xp: 3, biomes: ['Bassins', 'Pentes', 'Sommets'], desc: 'Petite lune sombre de Rubra.' },
  jovis: { id: 'jovis', name: 'Jovis', type: 'gas', parent: 'helios', orbitR: 68.8e9, phase0: 1.62, R: 6e6, mu: 2.82e14,
    atmo: 200000, rho0: 15, H: 30000, hmax: 0, col: [205, 170, 120], seed: 11, spaceHigh: 4e6,
    sci: { basse: 12, haute: 9, proche: 7, loin: 6 }, xp: 5, desc: 'Géante gazeuse. Impossible de s\'y poser : la pression écrase tout.' },
  thalassa: { id: 'thalassa', name: 'Thalassa', type: 'moon', parent: 'jovis', orbitR: 1.4e7, phase0: 1.0, R: 500000, mu: 1.96e12, atmo: 50000, rho0: 0.8, H: 6000, hmax: 2500, col: [70, 170, 190], seed: 23, sea: true, spaceHigh: 200000,
    sci: { sol: 14, eau: 12, basse: 9, haute: 9, proche: 9, loin: 8 }, xp: 6, biomes: ['Côtes', 'Îles', 'Volcans'], desc: 'Lune océanique de Jovis, avec une atmosphère : parachutes efficaces, amerrissage possible.' },
  glacia: { id: 'glacia', name: 'Glacia', type: 'moon', parent: 'jovis', orbitR: 2.7e7, phase0: 4.0, R: 500000, mu: 3.0e11,
    atmo: 0, hmax: 2000, col: [200, 225, 240], seed: 13, spaceHigh: 200000,
    sci: { sol: 12, proche: 9, loin: 8 }, xp: 5, biomes: ['Banquises', 'Fissures', 'Dômes de glace'], desc: 'Lune glacée de Jovis. Le monde le plus lointain du programme.' },
  eolys: { id: 'eolys', name: 'Éolys', type: 'planet', parent: 'helios', orbitR: 90e9, phase0: 2.2, R: 210000, mu: 7.4e10, atmo: 0, hmax: 2400, col: [215, 215, 225], seed: 29, spaceHigh: 100000,
    sci: { sol: 15, proche: 12, loin: 10 }, xp: 6, biomes: ['Glaces bleues', 'Crevasses', 'Dômes'], desc: 'Planète naine glacée aux confins du système. Le voyage dure des années.' },
  nevee: { id: 'nevee', name: 'Névée', type: 'moon', parent: 'jovis', orbitR: 4.6e7, phase0: 2.6, R: 160000, mu: 1.536e10, atmo: 0, hmax: 1200, col: [226, 236, 242], seed: 31, spaceHigh: 50000,
    sci: { sol: 13, proche: 10, loin: 9 }, xp: 6, biomes: ['Plaines de neige', 'Rifts tigrés', 'Champs de geysers'], desc: 'Petite lune de Jovis couverte de neige fraîche. Des geysers d\'eau jaillissent de ses rifts : un océan caché dort sous la glace.' },
  nyx: { id: 'nyx', name: 'Nyx', type: 'planet', parent: 'helios', orbitR: 135e9, phase0: 4.4, R: 150000, mu: 9e9, atmo: 0, hmax: 1800, col: [176, 128, 120], seed: 37, spaceHigh: 60000,
    sci: { sol: 18, proche: 14, loin: 12 }, xp: 7, biomes: ['Plaines de tholins', 'Montagnes de glace', 'Cœur gelé'], desc: 'Planète naine lointaine, rougie par les tholins, au milieu de la ceinture de Kuiper. Le monde le plus reculé du système.' },
  erebe: { id: 'erebe', name: 'Érèbe', type: 'moon', parent: 'nyx', orbitR: 3e6, phase0: 1.2, R: 70000, mu: 1.47e9, atmo: 0, hmax: 1000, col: [160, 156, 150], seed: 41, spaceHigh: 25000,
    sci: { sol: 18, proche: 14, loin: 12 }, xp: 7, biomes: ['Bassins gris', 'Crêtes', 'Pôles sombres'], desc: 'Grande lune grise de Nyx. Ses pôles restent dans une nuit éternelle.' },
  /* ---- v23 : nouveaux astres du système d'Hélios ---- */
  delos: { id: 'delos', name: 'Délos', type: 'moon', parent: 'rubra', orbitR: 9e6, phase0: 4.1, R: 15000, mu: 1.1e7, atmo: 0, hmax: 450, col: [128, 112, 98], seed: 43, spaceHigh: 8000,
    sci: { sol: 9, proche: 7, loin: 5 }, xp: 3, biomes: ['Régolithe', 'Cratère Stickney', 'Arêtes'], desc: 'Minuscule lune captée par Rubra : un astéroïde de 15 km. On y saute presque en orbite à pied.' },
  orphee: { id: 'orphee', name: 'Orphée', type: 'gas', parent: 'helios', orbitR: 112e9, phase0: 0.4, R: 5e6, mu: 1.2e14, atmo: 180000, rho0: 12, H: 28000, hmax: 0, col: [224, 196, 140], seed: 47, rings: [1.35, 2.3], spaceHigh: 3e6,
    sci: { basse: 13, haute: 10, proche: 8, loin: 7 }, xp: 6, desc: 'Géante gazeuse dorée aux immenses anneaux de glace. On ne s\'y pose pas, mais ses anneaux valent le voyage.' },
  lyre: { id: 'lyre', name: 'Lyre', type: 'moon', parent: 'orphee', orbitR: 1.8e7, phase0: 2.1, R: 450000, mu: 1.4 * 450000 ** 2, atmo: 80000, rho0: 1.5, H: 9000, hmax: 2200, col: [214, 150, 80], seed: 53, spaceHigh: 200000,
    sci: { sol: 16, basse: 12, haute: 11, proche: 10, loin: 9 }, xp: 7, biomes: ['Dunes orangées', 'Lacs de méthane', 'Hauts plateaux'], desc: 'Lune d\'Orphée enveloppée d\'une brume orange épaisse. Parachutes très efficaces, gravité faible : un bon terrain pour une base.' },
  /* ---- v23 : galaxie d'Astrée (atteinte seulement par le moteur de saut) ---- */
  astree: { id: 'astree', name: 'Astrée', type: 'star', R: 3.2e8, mu: 2.0e18, parent: null, atmo: 0, hmax: 0, col: [190, 215, 255], sys: 'astree', galaxy: 'Galaxie d\'Astrée',
    sci: { proche: 30, loin: 25 }, xp: 10, desc: 'Étoile bleutée au cœur d\'une autre galaxie. Seul un moteur de saut peut y mener.' },
  braise: { id: 'braise', name: 'Braise', type: 'planet', parent: 'astree', orbitR: 6e9, phase0: 1.1, R: 300000, mu: 4 * 300000 ** 2, atmo: 0, hmax: 5000, col: [210, 84, 40], seed: 59, spaceHigh: 90000, lava: true,
    sci: { sol: 40, proche: 30, loin: 25 }, xp: 10, biomes: ['Coulées de lave', 'Croûte noire', 'Volcans'], desc: 'Monde de lave tout près d\'Astrée. La croûte noire se fissure de rivières incandescentes.' },
  eden: { id: 'eden', name: 'Éden', type: 'planet', parent: 'astree', orbitR: 16e9, phase0: 3.4, R: 700000, mu: 10.5 * 700000 ** 2, atmo: 75000, rho0: 1.1, H: 6000, hmax: 1800, col: [70, 170, 120], seed: 61, sea: true, spaceHigh: 260000,
    sci: { sol: 45, eau: 45, basse: 35, haute: 32, proche: 30, loin: 28 }, xp: 12, biomes: ['Forêts turquoise', 'Océans', 'Savanes'], desc: 'Une seconde Terra, couverte d\'océans et de forêts turquoise. Le but ultime : y fonder une colonie.' },
  luciole: { id: 'luciole', name: 'Luciole', type: 'moon', parent: 'eden', orbitR: 1.5e7, phase0: 0.6, R: 180000, mu: 5e10, atmo: 0, hmax: 2600, col: [232, 220, 168], seed: 67, spaceHigh: 50000,
    sci: { sol: 38, proche: 30, loin: 26 }, xp: 11, biomes: ['Mers pâles', 'Cratères brillants', 'Hauts reliefs'], desc: 'Lune claire d\'Éden, si réfléchissante qu\'elle illumine ses nuits.' },
  titanide: { id: 'titanide', name: 'Titanide', type: 'gas', parent: 'astree', orbitR: 55e9, phase0: 5.0, R: 7e6, mu: 3.5e14, atmo: 220000, rho0: 15, H: 32000, hmax: 0, col: [110, 145, 225], seed: 71, rings: [1.5, 2.0], spaceHigh: 4e6,
    sci: { basse: 35, haute: 30, proche: 28, loin: 25 }, xp: 11, desc: 'Géante bleue de la galaxie d\'Astrée, cerclée d\'un fin anneau.' },
  opaline: { id: 'opaline', name: 'Opaline', type: 'moon', parent: 'titanide', orbitR: 2.2e7, phase0: 2.8, R: 400000, mu: 1.5 * 400000 ** 2, atmo: 0, hmax: 2200, col: [232, 238, 255], seed: 73, spaceHigh: 120000,
    sci: { sol: 42, proche: 32, loin: 28 }, xp: 12, biomes: ['Glace opaline', 'Failles bleues', 'Geysers'], desc: 'Lune de glace nacrée de Titanide, striée de failles bleues.' },
  // ---- v24 : Nébuleuse d'Ondine (révélée par les signaux captés depuis Astrée) ----
  ondine: { id: 'ondine', name: 'Ondine', type: 'star', R: 2.6e8, mu: 1.6e18, parent: null, sys: 'ondine', atmo: 0, hmax: 0, col: [236, 196, 255], galaxy: 'Nébuleuse d\'Ondine',
    sci: { proche: 40, loin: 32 }, xp: 14, desc: 'Une étoile mauve noyée dans une nébuleuse. Les signaux captés depuis Astrée venaient d\'ici.' },
  mirage: { id: 'mirage', name: 'Mirage', type: 'planet', parent: 'ondine', orbitR: 9e9, phase0: 0.7, R: 450000, mu: 7 * 450000 ** 2, atmo: 30000, rho0: 0.3, H: 5000, hmax: 4200, col: [214, 168, 108], seed: 81, spaceHigh: 160000,
    sci: { sol: 55, basse: 45, haute: 40, proche: 38, loin: 34 }, xp: 14, biomes: ['Dunes chantantes', 'Mesas', 'Canyons de verre'], desc: 'Planète-désert aux dunes qui chantent sous le vent. Des canyons de verre fondu y brillent la nuit.' },
  abysse: { id: 'abysse', name: 'Abysse', type: 'moon', parent: 'mirage', orbitR: 1.3e7, phase0: 2.2, R: 160000, mu: 4.2e10, atmo: 0, hmax: 1800, col: [150, 205, 232], seed: 83, spaceHigh: 45000,
    sci: { sol: 58, proche: 40, loin: 34 }, xp: 14, biomes: ['Banquise', 'Crevasses', 'Geysers d\'eau'], desc: 'Lune de glace au-dessus d\'un océan caché. Ses geysers projettent de l\'eau jusque dans l\'espace.' },
  colosse: { id: 'colosse', name: 'Colosse', type: 'gas', parent: 'ondine', orbitR: 42e9, phase0: 4.1, R: 6.6e6, mu: 3.1e14, atmo: 200000, rho0: 12, H: 30000, hmax: 0, col: [172, 112, 214], seed: 87, rings: [1.4, 2.3], spaceHigh: 4e6,
    sci: { haute: 50, proche: 42, loin: 36 }, xp: 15, desc: 'Géante violette aux anneaux immenses, la plus grande planète connue.' },
  nacre: { id: 'nacre', name: 'Nacre', type: 'moon', parent: 'colosse', orbitR: 2.1e7, phase0: 1.3, R: 360000, mu: 1.4 * 360000 ** 2, atmo: 0, hmax: 2600, col: [240, 230, 250], seed: 89, spaceHigh: 110000,
    sci: { sol: 65, proche: 45, loin: 38 }, xp: 16, biomes: ['Plaines nacrées', 'Arches', 'Forêt de cristaux'], desc: 'Lune irisée hérissée d\'arches naturelles. Quelque chose y émet un signal régulier.' },
  // ---- v33 : système de Rubis (naine rouge, par la porte de saut) ----
  rubis: { id: 'rubis', name: 'Rubis', type: 'star', R: 1.6e8, mu: 5e17, parent: null, sys: 'rubis', atmo: 0, hmax: 0, col: [255, 120, 80], galaxy: 'Système de Rubis',
    sci: { proche: 48, loin: 38 }, xp: 16, desc: 'Une petite étoile rouge, vieille de dix milliards d\'années. Ses planètes baignent dans une lumière de braise.' },
  grenat: { id: 'grenat', name: 'Grenat', type: 'planet', parent: 'rubis', orbitR: 2.4e9, phase0: 0.4, R: 520000, mu: 8.5 * 520000 ** 2, atmo: 60000, rho0: 0.8, H: 6500, hmax: 2600, col: [150, 70, 64], seed: 91, spaceHigh: 180000,
    sci: { sol: 70, basse: 55, haute: 48, proche: 44, loin: 40 }, xp: 17, biomes: ['Face du jour', 'Terminateur', 'Face de nuit'], desc: 'Planète figée face à son étoile : un désert brûlant d\'un côté, une nuit glacée de l\'autre, et une bande tempérée entre les deux.' },
  cinabre: { id: 'cinabre', name: 'Cinabre', type: 'moon', parent: 'grenat', orbitR: 1.6e7, phase0: 1.7, R: 150000, mu: 4e10, atmo: 0, hmax: 2000, col: [196, 92, 72], seed: 93, spaceHigh: 42000,
    sci: { sol: 72, proche: 46, loin: 40 }, xp: 17, biomes: ['Plaines vermillon', 'Cratères noirs', 'Pics'], desc: 'Petite lune couleur de mercure rouge. Ses cratères noirs sont parmi les plus vieux de l\'univers connu.' },
  sombre: { id: 'sombre', name: 'Sombre', type: 'planet', parent: 'rubis', orbitR: 9e9, phase0: 3.6, R: 380000, mu: 5 * 380000 ** 2, atmo: 20000, rho0: 0.15, H: 4000, hmax: 1800, col: [120, 140, 170], seed: 97, spaceHigh: 120000,
    sci: { sol: 78, basse: 58, haute: 50, proche: 46, loin: 42 }, xp: 18, biomes: ['Glaciers bleus', 'Lacs gelés', 'Aurores'], desc: 'Monde de glace aux confins de Rubis, presque sans lumière. D\'immenses aurores dansent au-dessus de ses lacs gelés.' },
};
const BODY_ORDER = ['helios', 'cendre', 'vespera', 'terra', 'selene', 'minara', 'rubra', 'keron', 'delos', 'jovis', 'thalassa', 'glacia', 'nevee', 'eolys', 'orphee', 'lyre', 'nyx', 'erebe', 'astree', 'braise', 'eden', 'luciole', 'titanide', 'opaline', 'ondine', 'mirage', 'abysse', 'colosse', 'nacre', 'rubis', 'grenat', 'cinabre', 'sombre'];
for (const id in BODIES) { const b = BODIES[id]; b.children = []; b.rho0 = b.rho0 || 0; b.H = b.H || 1; }
for (const id in BODIES) {
  const b = BODIES[id];
  if (b.parent) {
    const p = BODIES[b.parent]; p.children.push(b);
    b.omega = Math.sqrt(p.mu / b.orbitR ** 3); b.period = TAU / b.omega;
    b.soi = b.orbitR * Math.pow(b.mu / p.mu, 0.4);
  } else b.soi = Infinity;
}
// Systèmes stellaires : chaque étoile sans parent est la racine de son propre repère (les galaxies ne se voient pas entre elles).
for (const id in BODIES) { let c = BODIES[id]; while (c.parent) c = BODIES[c.parent]; BODIES[id].sys = c.id; }
function sysOf(id) { return (BODIES[id] || BODIES.helios).sys; }
function vSys(v) { return sysOf(v.body); }
const YEAR = BODIES.terra.period;

/* Relief : somme de sinusoïdes entières (périodique), cratères. */
const TERR = {
  terra: [[700, 3, .5], [350, 11, 2.1], [140, 37, .3], [45, 97, 1.7], [30, 233, 0]], terraBase: 150,
  selene: [[1100, 2, 1], [480, 7, .2], [220, 19, 2.5], [90, 53, .7], [40, 151, 0]], seleneBase: 1000,
  vespera: [[900, 3, 2], [500, 9, .4], [200, 29, 1.1], [80, 71, 2.2]], vesperaBase: 600,
  rubra: [[1200, 2, .3], [600, 8, 1.4], [300, 23, 2.9], [90, 61, .2], [40, 173, 1]], rubraBase: 900,
  keron: [[600, 2, 1.2], [300, 7, .6], [120, 21, 2.2]], keronBase: 500,
  glacia: [[700, 3, .9], [300, 13, 2.6], [120, 41, .4], [50, 109, 1.9]], glaciaBase: 700,
  minara: [[500, 2, .4], [250, 9, 1.1], [90, 27, 2]], minaraBase: 400,
  cendre: [[1500, 2, 2], [700, 7, .3], [300, 19, 1.4], [100, 53, .9]], cendreBase: 1500,
  thalassa: [[1400, 3, 1.1], [600, 9, .4], [250, 31, 2.3], [80, 83, .6]], thalassaBase: -300,
  eolys: [[900, 2, 1.7], [400, 11, .2], [150, 37, 1.9]], eolysBase: 900,
  nevee: [[450, 3, .8], [260, 13, 2.2], [110, 43, .5], [40, 127, 1.3]], neveeBase: 450,
  nyx: [[800, 2, 2.4], [420, 9, .9], [160, 29, 1.6], [60, 89, .3]], nyxBase: 800,
  erebe: [[420, 2, .6], [220, 7, 1.8], [90, 23, 2.7]], erebeBase: 400,
  delos: [[160, 2, .9], [90, 5, 2.1], [40, 13, .4]], delosBase: 120,
  lyre: [[900, 3, .7], [420, 11, 1.9], [160, 37, .2], [60, 101, 2.4]], lyreBase: 300,
  braise: [[1700, 2, 1.3], [800, 7, .5], [300, 23, 2.2], [110, 61, 1.1]], braiseBase: 1500,
  eden: [[800, 3, .2], [380, 13, 1.6], [150, 41, 2.8], [50, 113, .9]], edenBase: 120,
  luciole: [[1000, 2, 2.2], [460, 9, .8], [190, 27, 1.7], [70, 79, .1]], lucioleBase: 900,
  opaline: [[700, 3, 1.4], [320, 11, .3], [130, 33, 2.5], [45, 97, 1.2]], opalineBase: 650,
  mirage: [[2100, 2, .4], [900, 6, 1.9], [350, 19, .7], [120, 57, 2.4]], mirageBase: 1600,
  abysse: [[600, 3, .9], [280, 10, 2.1], [110, 31, .2], [40, 91, 1.5]], abysseBase: 500,
  nacre: [[1100, 2, 1.7], [520, 8, .2], [210, 25, 2.9], [80, 73, .6]], nacreBase: 950,
  grenat: [[1500, 2, .8], [700, 7, 2.3], [260, 21, .5], [90, 63, 1.9]], grenatBase: 1200,
  cinabre: [[900, 2, 1.1], [420, 9, 2.6], [170, 29, .4], [60, 83, 1.3]], cinabreBase: 800,
  sombre: [[800, 3, .3], [360, 10, 1.8], [140, 31, 2.7], [50, 89, .8]], sombreBase: 600,
};
/* Relief fin (v13) : collines, crêtes et petits cratères à l'échelle du vaisseau.
   Fonctions périodiques en θ (fréquences entières) pour rester continues autour de l'astre. */
function thash(i, s) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
const TDET = {};
function tdet(b) { let c = TDET[b.id]; if (c) return c; const s = b.seed || 1, A = Math.max(1, b.hmax) * (b.id === 'terra' ? 0.07 : 0.06);
  c = { A, waves: [[0.42, 1300], [0.27, 560], [0.17, 240], [0.09, 100]].map(([a, l], i) => [A * a, Math.max(1, Math.round(b.R / l)), thash(i, s) * TAU, 0.5 + thash(i + 7, s) * 0.6, 0.9 + thash(i + 13, s) * 0.8]),
    crat: airless(b) || b.id === 'rubra', N: Math.max(8, Math.round(TAU * b.R / 2200)) }; c.cA = TAU / c.N; TDET[b.id] = c; return c; }
// cratère de la cellule (i, j) ; j = 0 : sur la ligne de vol (physique), j ≠ 0 : décor 3D qui ne touche jamais la ligne
function tcrater(c, s, i, j) { i = ((i % c.N) + c.N) % c.N; const k = i * 131 + j * 7919, e = thash(k, s); if (e < (j ? 0.45 : 0.5)) return null;
  const rr = (0.1 + 0.22 * thash(k + 1, s)) * c.cA; return { th: (i + 0.25 + 0.5 * thash(k + 2, s)) * c.cA, lat: j ? (j + (thash(k + 3, s) - 0.5) * 0.25) * c.cA : 0, rr, dep: 0.17 + 0.08 * thash(k + 4, s) }; }
function tcratH(cr, dth, dlat, R) { const q = Math.hypot(dth, dlat) / cr.rr; if (q > 1.7) return 0; const D = cr.rr * R * cr.dep * 0.5;
  return (q < 1 ? D * (q * q - 1) : 0) + D * 0.35 * Math.exp(-(((q - 1) / 0.28) ** 2)); }
function terrainDetail(b, th, lat) {
  const c = tdet(b), s = b.seed || 1; let h = 0;
  if (!lat) { for (const [a, f, p] of c.waves) h += a * Math.sin(f * th + p); }
  else for (const [a, f, p, g1, g2] of c.waves) h += a * 0.5 * (Math.sin(f * th + f * g1 * lat + p) + Math.sin(f * th - f * g2 * lat + p));
  if (c.crat) { const tn = ((th % TAU) + TAU) % TAU, i0 = Math.floor(tn / c.cA), j0 = Math.round((lat || 0) / c.cA);
    for (let j = j0 - 1; j <= j0 + 1; j++) { if (!lat && j) continue; for (let i = i0 - 1; i <= i0 + 1; i++) { const cr = tcrater(c, s, i, j); if (!cr) continue; let dth = tn - cr.th; if (dth > Math.PI) dth -= TAU; else if (dth < -Math.PI) dth += TAU; h += tcratH(cr, dth, (lat || 0) - cr.lat, b.R); } } }
  return h; }
// relief d'origine : un monde terraformé garde ses cratères même quand une atmosphère apparaît
function airless(b) { return !(b.atmo0 != null ? b.atmo0 : b.atmo); }
function padBlend(th) { const d = Math.abs(angDiff(th, PAD_TH)), w = clamp(1 - (d - 0.004) / 0.01, 0, 1); return w * w * (3 - 2 * w); }
// v50 : la plaine du port de Rubra est aplanie sur 500 m (raccord doux jusqu'à 1 800 m)
const RUB_TH = 1.445, RUB_H = 846; let RUB_FLAT = true;
function rubDist(th, lat) { return Math.hypot(angDiff(th, RUB_TH), lat || 0) * 320000; }
function rubBlend(b, th, lat) { if (b.id !== 'rubra' || !RUB_FLAT) return 0; const w = clamp((1800 - rubDist(th, lat)) / 1300, 0, 1); return w * w * (3 - 2 * w); }
function terrainOld(b, th) {
  const L = TERR[b.id]; if (!L) return 0;
  let h = TERR[b.id + 'Base'] || 0;
  for (const [a, f, p] of L) h += a * Math.sin(f * th + p);
  if (b.id === 'terra') return lerp(h, PAD_H, padBlend(th));
  if (airless(b) || b.id === 'rubra') {
    const c = Math.sin(29 * th + 0.4 + b.seed); if (c > 0.85) h -= (c - 0.85) / 0.15 * 350;
    const c2 = Math.sin(113 * th + 1.3 + b.seed); if (c2 > 0.9) h -= (c2 - 0.9) / 0.1 * 120;
  }
  return b.id === 'rubra' ? lerp(h, RUB_H, rubBlend(b, th, 0)) : h;
}
// écart ajouté par le relief fin (sert aussi à recaler les vaisseaux posés des anciennes sauvegardes)
function terrainDelta(b, th) { if (!TERR[b.id]) return 0; const d = terrainDetail(b, th, 0); return b.id === 'terra' ? d * (1 - padBlend(th)) : b.id === 'rubra' ? d * (1 - rubBlend(b, th, 0)) : d; }
function terrainRaw(b, th) { return terrainOld(b, th) + terrainDelta(b, th); }
// relief étendu hors du plan, pour le rendu 3D (identique au relief physique à lat = 0)
function terrain3(b, th, lat) {
  if (!TERR[b.id]) return 0; const h0 = terrainOld(b, th);
  const s = b.seed || 1;
  const ex = 420 * Math.sin(lat * 17 + s) * Math.cos(th * 9 + s * 2) + 260 * Math.sin(lat * 41 + s * 3) * Math.sin(th * 31 + s)
    + 110 * Math.sin(lat * 97 + s) * Math.cos(th * 83 + s * 5) + 50 * Math.sin(lat * 211) * Math.sin(th * 197 + s);
  const k = Math.sin(lat * 3), det = terrainDetail(b, th, lat);
  if (b.id === 'rubra') { const q = 1 - rubBlend(b, th, lat); return h0 + (ex * Math.min(1, Math.abs(k) * 25) + det) * q; }
  return h0 + ex * Math.min(1, Math.abs(k) * 25) * (b.id === 'terra' ? 1.4 : 1) + (b.id === 'terra' ? det * (1 - padBlend(th)) : det);
}
/* ---- Globe réel (v24) : relief continu sur toute la sphère, pôles compris ----
   lon/lat dans le repère équatorial du corps. Près de l'équateur = terrain3 (donc identique au relief d'avant). */
function globeH(b, lon, lat) {
  if (!TERR[b.id]) return 0; const a = Math.abs(lat); if (a < 1.15) return terrain3(b, lon, lat);
  const s = b.seed || 1, hm = Math.max(1, b.hmax), X = Math.cos(lat) * Math.cos(lon), Y = Math.cos(lat) * Math.sin(lon), sg = lat > 0 ? 1 : -1;
  // plateau polaire : calotte (glace sur les mondes à atmosphère/eau), bosses continues en X/Y (pas de singularité au pôle)
  const pol = (TERR[b.id + 'Base'] || 0) + hm * (b.sea ? 0.18 : 0.3) * (sg > 0 ? 1 : 0.8) + hm * 0.14 * Math.sin(X * 23 + s) * Math.sin(Y * 19 + s * 2) + hm * 0.06 * Math.sin(X * 71 + s * 3) * Math.cos(Y * 67 + s) + 60 * Math.sin(X * 211) * Math.sin(Y * 197);
  const w = Math.min(1, (a - 1.15) / 0.3), k = w * w * (3 - 2 * w); return k >= 1 ? pol : terrain3(b, lon, lat) * (1 - k) + pol * k;
}
// plan orbital (angle th, hauteur hors plan latp) → longitude/latitude du globe
function plGeo(pl, th, latp) { const c = Math.cos(latp), x = c * Math.cos(th), y = c * Math.sin(th), z = Math.sin(latp); const M = typeof plM === 'function' ? plM(pl) : null;
  if (!M) return { lon: th, lat: latp }; const X = M[0] * x + M[1] * y + M[2] * z, Y = M[3] * x + M[4] * y + M[5] * z, Z = M[6] * x + M[7] * y + M[8] * z; return { lon: Math.atan2(Y, X), lat: Math.asin(clamp(Z, -1, 1)) }; }
// hauteur du sol vue depuis un plan orbital (pl absent : exactement le relief d'avant)
function hPl(b, th, latp, pl) { if (!pl || !pl[0]) return latp ? terrain3(b, th, latp) : terrainRaw(b, th); const g = plGeo(pl, th, latp); return globeH(b, g.lon, g.lat); }
/* Anciennes sauvegardes : recale les vaisseaux posés sur le nouveau relief. */
function migrateTerrain(o) {
  if (o && !o.rubV) { const fx = u => { for (const v of (u && u.vessels) || []) { if (!v.landed || v.dead || v.body !== 'rubra') continue; const th = Math.atan2(v.y, v.x); if (rubDist(th, 0) > 1800) continue; const b = BODIES.rubra, r = Math.hypot(v.x, v.y), h1 = terrainRaw(b, th); RUB_FLAT = false; const h0 = terrainRaw(b, th); RUB_FLAT = true; const k = (r + h1 - h0) / r; v.x *= k; v.y *= k; } }; try { fx(o.u); if (o.revert && o.revert.snap) { const r = JSON.parse(o.revert.snap); fx(r.u); o.revert.snap = JSON.stringify(r); } } catch (e) { } o.rubV = 1; } // v50 : terrain aplani du port de Rubra
  if (!o || o.terrV === 2) return o;
  const fix = u => { for (const v of (u && u.vessels) || []) { if (!v.landed || v.dead) continue; const b = BODIES[v.body]; if (!b || !TERR[b.id]) continue;
    const th = Math.atan2(v.y, v.x), r = Math.hypot(v.x, v.y), hO = terrainOld(b, th), hN = terrainRaw(b, th);
    const sO = b.sea && hO < 0 ? 0 : hO, sN = b.sea && hN < 0 ? 0 : hN, k = (r + sN - sO) / r; v.x *= k; v.y *= k; } };
  fix(o.u); if (o.revert && o.revert.snap) { try { const r = JSON.parse(o.revert.snap); fix(r.u); o.revert.snap = JSON.stringify(r); } catch (e) { } }
  o.terrV = 2; return o;
}
function surfaceAt(b, th, pl) { const h = pl ? hPl(b, th, 0, pl) : terrainRaw(b, th); if (b.sea && h < 0) return { r: b.R, water: true, h: 0 }; return { r: b.R + h, water: false, h }; }
function biomeOf(b, th, pl) {
  const h = pl ? hPl(b, th, 0, pl) : terrainRaw(b, th);
  if (pl && b.type !== 'gas' && b.type !== 'star' && Math.abs(plGeo(pl, th, 0).lat) > 1.22) return (plGeo(pl, th, 0).lat > 0 ? 'Pôle Nord' : 'Pôle Sud');
  if (b.id === 'terra') {
    if (Math.abs(angDiff(th, PAD_TH)) < 0.012) return 'Centre spatial';
    if (h < 0) return 'Océans'; if (h < 400) return 'Plaines'; if (h < 900) return 'Collines'; return 'Montagnes';
  }
  if (!b.biomes) return null;
  const f = h / Math.max(1, b.hmax);
  return b.biomes[f < 0.2 ? 0 : f < 0.6 ? 1 : 2];
}

/* ---------------- Pièces ----------------
   r : ressources (LF ergol liquide t, SF poudre t, EC électricité, LS vivres en jours-personne)
   radial : pièce fixée sur le flanc d'une pièce de la pile, en symétrie. */
const CATS = [['all', 'Tout'], ['station', 'Stations & bases'], ['cmd', 'Commande'], ['fuel', 'Carburant'], ['eng', 'Propulsion'], ['struct', 'Structure'],
  ['power', 'Énergie'], ['comm', 'Antennes'], ['sci', 'Science'], ['life', 'Survie'], ['util', 'Utilitaire']];
const PARTS = {
  // --- commande
  probe: { name: 'Sonde Orbis', cat: 'cmd', cost: 450, m: 0.1, h: 0.5, w: 0.9, shape: 'probe', torque: 1.5, probe: 1, r: { EC: 10 }, ant: 5e3, ecUse: 0.02,
    desc: 'Cœur de sonde : pilotage à distance si une liaison radio existe. SAS stabilisation, prograde et rétrograde.' },
  probe2: { name: 'Sonde Orbis II', cat: 'cmd', cost: 1800, m: 0.2, h: 0.6, w: 1.25, shape: 'probe', torque: 3, probe: 2, r: { EC: 30 }, ant: 5e3, ecUse: 0.03,
    desc: 'Cœur avancé : tous les modes SAS, y compris le nœud de manœuvre.' },
  capsule1: { name: 'Capsule Aurore', cat: 'cmd', cost: 600, m: 0.84, h: 1.2, w: 1.25, shape: 'capsule', crew: 1, torque: 5, ant: 5e3, r: { EC: 50, LS: 4 },
    desc: 'Capsule monoplace. 4 jours de vivres.' },
  capsule2: { name: 'Capsule Duo', cat: 'cmd', cost: 2200, m: 1.6, h: 1.5, w: 1.25, shape: 'capsule', crew: 2, torque: 8, ant: 5e3, r: { EC: 80, LS: 8 },
    desc: 'Capsule biplace 1,25 m. 8 jours-personne de vivres.' },
  capsule3: { name: 'Capsule Horizon', cat: 'cmd', cost: 3800, m: 2.7, h: 1.9, w: 2.5, shape: 'capsule', crew: 3, torque: 15, ant: 5e3, r: { EC: 150, LS: 12 },
    desc: 'Capsule triplace de 2,5 m. 12 jours-personne de vivres.' },
  // --- carburant
  tankMini: { name: 'Réservoir R-25', cat: 'fuel', cost: 90, m: 0.025, h: 0.6, w: 0.625, shape: 'tank', r: { LF: 0.2 }, desc: 'Mini réservoir 0,625 m pour sondes légères.' },
  tankXLL: { name: 'Réservoir G-800', cat: 'fuel', cost: 2600, m: 1.0, h: 3.75, w: 2.5, shape: 'tank', r: { LF: 8 }, desc: '8 t d\'ergol, 2,5 m.' },
  tankRad: { name: 'Réservoir latéral', cat: 'fuel', cost: 200, m: 0.05, h: 1.6, w: 0.6, shape: 'radTank', radial: true, r: { LF: 0.4 }, desc: 'Réservoir fixé sur le flanc. Alimente les moteurs de son étage.' },
  tankS: { name: 'Réservoir R-50', cat: 'fuel', cost: 150, m: 0.0625, h: 1.0, w: 1.25, shape: 'tank', r: { LF: 0.5 }, desc: '0,5 t d\'ergol liquide.' },
  tankM: { name: 'Réservoir R-100', cat: 'fuel', cost: 275, m: 0.125, h: 1.9, w: 1.25, shape: 'tank', r: { LF: 1 }, desc: '1 t d\'ergol liquide.' },
  tankL: { name: 'Réservoir R-200', cat: 'fuel', cost: 500, m: 0.25, h: 3.75, w: 1.25, shape: 'tank', r: { LF: 2 }, desc: '2 t d\'ergol liquide.' },
  tankXL: { name: 'Réservoir G-400', cat: 'fuel', cost: 1600, m: 0.5, h: 1.9, w: 2.5, shape: 'tank', r: { LF: 4 }, desc: '4 t d\'ergol, 2,5 m.' },
  tankXXL: { name: 'Réservoir G-1600', cat: 'fuel', cost: 5200, m: 2.0, h: 7.5, w: 2.5, shape: 'tank', r: { LF: 16 }, desc: '16 t d\'ergol, 2,5 m.' },
  // --- propulsion
  eSpark: { name: 'Moteur Étincelle', cat: 'eng', cost: 240, m: 0.13, thrust: 20, ispA: 265, ispV: 315, h: 0.6, w: 0.6, shape: 'engine', desc: 'Petit moteur pour sondes et atterrisseurs.' },
  eSwivel: { name: 'Moteur Pivot', cat: 'eng', cost: 1000, m: 1.25, thrust: 200, ispA: 250, ispV: 300, h: 1.3, w: 1.25, shape: 'engine', desc: 'Moteur de premier étage polyvalent.' },
  eFalcon: { name: 'Moteur Faucon', cat: 'eng', cost: 1300, m: 1.5, thrust: 215, ispA: 265, ispV: 320, h: 1.4, w: 1.25, shape: 'engine', desc: 'Plus efficace que le Pivot.' },
  eVac: { name: 'Moteur Vide-90', cat: 'eng', cost: 900, m: 0.5, thrust: 60, ispA: 90, ispV: 345, h: 1.1, w: 1.1, shape: 'engine', vac: true, desc: 'Conçu pour le vide. Médiocre dans l\'air.' },
  eTitan: { name: 'Moteur Titan', cat: 'eng', cost: 3500, m: 3.5, thrust: 700, ispA: 285, ispV: 315, h: 2.2, w: 2.5, shape: 'engine', desc: 'Gros moteur 2,5 m pour lanceurs lourds.' },
  eAtom: { name: 'Moteur Atome', cat: 'eng', cost: 8000, m: 3.0, thrust: 60, ispA: 185, ispV: 800, h: 3.0, w: 1.25, shape: 'engine', vac: true, nuke: true, desc: 'Propulsion nucléaire thermique : Isp énorme, poussée faible.' },
  eColibri: { name: 'Moteur Colibri', cat: 'eng', cost: 350, m: 0.1, thrust: 30, ispA: 250, ispV: 290, h: 0.7, w: 0.4, shape: 'radEngine', radial: true, desc: 'Petit moteur radial à ergol liquide, en symétrie.' },
  eAero: { name: 'Moteur Aérospike', cat: 'eng', cost: 3800, m: 1.0, thrust: 180, ispA: 290, ispV: 340, h: 0.9, w: 1.25, shape: 'aerospike', desc: 'Efficace au sol comme dans le vide.' },
  eColosse: { name: 'Moteur Colosse', cat: 'eng', cost: 13000, m: 6.0, thrust: 1500, ispA: 290, ispV: 320, h: 2.8, w: 2.5, shape: 'engine', desc: 'Le moteur le plus puissant de l\'agence.' },
  eIon: { name: 'Propulseur ionique Iris', cat: 'eng', cost: 9000, m: 0.25, thrust: 2, ispA: 100, ispV: 4200, h: 0.6, w: 0.6, shape: 'ion', ion: 8, desc: 'Poussée minuscule, Isp énorme. Consomme 8 ⚡/s à plein régime.' },
  srbS: { name: 'Propulseur Pétard', cat: 'eng', cost: 300, m: 0.45, thrust: 180, ispA: 170, ispV: 200, h: 3.6, w: 1.25, shape: 'srb', r: { SF: 3.2 }, desc: 'Poudre : bon marché, ne s\'éteint pas, ignore la manette.' },
  srbL: { name: 'Propulseur Marteau', cat: 'eng', cost: 900, m: 1.5, thrust: 400, ispA: 195, ispV: 220, h: 6.5, w: 1.25, shape: 'srb', r: { SF: 7.5 }, desc: 'Gros propulseur à poudre.' },
  srbRad: { name: 'Booster latéral B-1', cat: 'eng', cost: 250, m: 0.3, thrust: 110, ispA: 175, ispV: 205, h: 3.2, w: 0.7, shape: 'srbRad', radial: true, r: { SF: 1.8 },
    desc: 'Booster à poudre fixé sur le flanc. S\'allume avec l\'étage et se largue tout seul une fois vide.' },
  srbRadL: { name: 'Booster latéral B-3', cat: 'eng', cost: 700, m: 0.8, thrust: 260, ispA: 185, ispV: 215, h: 5.5, w: 0.95, shape: 'srbRad', radial: true, r: { SF: 4.5 },
    desc: 'Gros booster latéral, largage automatique.' },
  // --- structure
  decoupler: { name: 'Découpleur 1,25 m', cat: 'struct', cost: 200, m: 0.05, h: 0.25, w: 1.25, shape: 'decoupler', decoupler: true, desc: 'Sépare les étages : tout ce qui est en dessous est largué.' },
  decouplerL: { name: 'Découpleur 2,5 m', cat: 'struct', cost: 600, m: 0.1, h: 0.3, w: 2.5, shape: 'decoupler', decoupler: true, desc: 'Découpleur grand diamètre.' },
  adapter: { name: 'Adaptateur 1,25→2,5', cat: 'struct', cost: 300, m: 0.2, h: 1.0, w: 2.5, wt: 1.25, shape: 'adapter', desc: 'Raccorde un étage fin sur un étage large.' },
  adapterS: { name: 'Adaptateur 0,625→1,25', cat: 'struct', cost: 120, m: 0.04, h: 0.4, w: 1.25, wt: 0.625, shape: 'adapter', desc: 'Raccorde les petites pièces de 0,625 m.' },
  girder: { name: 'Poutrelle structurelle', cat: 'struct', cost: 120, m: 0.12, h: 2.0, w: 0.6, shape: 'girder', desc: 'Treillis léger pour allonger ou espacer une fusée.' },
  fairingL: { name: 'Coiffe 2,5 m', cat: 'struct', cost: 700, m: 0.35, h: 2.6, w: 2.5, shape: 'nose', desc: 'Nez aérodynamique 2,5 m : −25 % de traînée.', aero: 0.75 },
  fin: { name: 'Aileron stabilisateur', cat: 'struct', cost: 120, m: 0.02, h: 1.2, w: 0.8, shape: 'fin', radial: true, fin: 1, desc: 'En bas de la fusée : la garde pointée dans le sens du vol dans l\'atmosphère.' },
  finL: { name: 'Grand aileron', cat: 'struct', cost: 300, m: 0.05, h: 2.0, w: 1.3, shape: 'fin', radial: true, fin: 2.2, desc: 'Aileron pour gros lanceurs.' },
  fairing: { name: 'Coiffe 1,25 m', cat: 'struct', cost: 250, m: 0.1, h: 1.4, w: 1.25, shape: 'nose', desc: 'Nez aérodynamique : réduit la traînée de 25 %.', aero: 0.75 },
  // --- énergie
  battery: { name: 'Batterie Z-100', cat: 'power', cost: 80, m: 0.005, h: 0.3, w: 0.35, shape: 'battery', radial: true, r: { EC: 100 }, desc: '100 unités d\'électricité.' },
  batteryL: { name: 'Batterie Z-1000', cat: 'power', cost: 700, m: 0.05, h: 0.4, w: 1.25, shape: 'batteryStack', r: { EC: 1000 }, desc: 'Pack de 1 000 unités, pièce de pile.' },
  solar: { name: 'Panneau solaire SP-1', cat: 'power', cost: 300, m: 0.005, h: 0.8, w: 0.5, shape: 'solar', radial: true, solar: 0.35, desc: '0,35 ⚡/s au soleil (à la distance de Terra).' },
  solarL: { name: 'Panneau solaire déployable', cat: 'power', cost: 1100, m: 0.03, h: 1.2, w: 0.6, shape: 'solarL', radial: true, solar: 1.6, desc: '1,6 ⚡/s au soleil. Indispensable loin d\'Hélios.' },
  rtg: { name: 'Générateur RTG', cat: 'power', cost: 9000, m: 0.08, h: 0.8, w: 0.5, shape: 'rtg', radial: true, rtg: 0.75, desc: '0,75 ⚡/s en permanence, même dans l\'ombre.' },
  solarXL: { name: 'Panneau solaire géant', cat: 'power', cost: 4000, m: 0.1, h: 1.6, w: 0.6, shape: 'solarL', panel: 6, radial: true, solar: 5, desc: '5 ⚡/s au soleil. Pour les moteurs ioniques.' },
  fuelCell: { name: 'Pile à combustible', cat: 'power', cost: 1500, m: 0.05, h: 0.5, w: 0.5, shape: 'fuelcell', radial: true, fuelCell: 1.5, desc: 'Produit 1,5 ⚡/s en brûlant un peu d\'ergol, même dans l\'ombre.' },
  // --- antennes
  antFalcon: { name: 'Antenne Faucon', cat: 'comm', cost: 900, m: 0.02, h: 0.6, w: 0.6, shape: 'dish', radial: true, ant: 5e7, desc: 'Liaison directe jusqu\'à ~1 Gm. Couvre largement le système Terra.' },
  antEcho: { name: 'Antenne Écho', cat: 'comm', cost: 300, m: 0.005, h: 0.8, w: 0.2, shape: 'whip', radial: true, ant: 5e5, desc: 'Liaison directe jusqu\'à ~100 000 km de Terra. Couvre tout le système Terra–Séléné.' },
  antHeron: { name: 'Relais Héron', cat: 'comm', cost: 1500, m: 0.07, h: 0.6, w: 0.9, shape: 'dish', radial: true, ant: 2e9, relay: true, desc: 'Antenne relais : retransmet le signal des autres vaisseaux. Portée planétaire.' },
  antAigle: { name: 'Grand relais Aigle', cat: 'comm', cost: 6000, m: 0.3, h: 1.0, w: 2.0, shape: 'dishL', radial: true, ant: 1e11, relay: true, desc: 'Relais interplanétaire. Obligatoire pour Rubra et Jovis.' },
  // --- science
  sciBayS: { name: 'Soute scientifique 0,625 m', cat: 'sci', cost: 1200, m: 0.06, h: 0.55, w: 0.625, shape: 'sciBay', bay: true, desc: 'Silo à portes qui loge tous les instruments scientifiques débloqués. Pour sondes et petits satellites.' },
  sciBay: { name: 'Soute scientifique 1,25 m', cat: 'sci', cost: 2400, m: 0.15, h: 0.8, w: 1.25, shape: 'sciBay', bay: true, desc: 'Silo à portes qui loge tous les instruments scientifiques débloqués. Les portes s\'ouvrent pour mener les expériences.' },
  sciBayL: { name: 'Soute scientifique 2,5 m', cat: 'sci', cost: 4800, m: 0.4, h: 1.3, w: 2.5, shape: 'sciBay', bay: true, desc: 'Grande soute 2,5 m avec tous les instruments débloqués, pour lanceurs lourds et stations.' },
  expTemp: { name: 'Thermomètre PT-1', cat: 'sci', cost: 450, m: 0.005, h: 0.3, w: 0.25, shape: 'thermo', radial: true, exp: 'temp', desc: 'Mesure la température. Partout.' },
  expBaro: { name: 'Baromètre PB-2', cat: 'sci', cost: 600, m: 0.005, h: 0.3, w: 0.3, shape: 'baro', radial: true, exp: 'baro', desc: 'Mesure la pression : au sol ou en vol atmosphérique.' },
  expBio: { name: 'Bio-module Cellula', cat: 'sci', cost: 800, m: 0.05, h: 0.5, w: 0.5, shape: 'bio', radial: true, exp: 'bio', desc: 'Cultures cellulaires exposées au milieu. Rapporte peu si transmis.' },
  expSeis: { name: 'Sismomètre', cat: 'sci', cost: 1100, m: 0.05, h: 0.35, w: 0.45, shape: 'seis', radial: true, exp: 'seis', desc: 'Écoute les secousses du sol. Posé uniquement.' },
  expGrav: { name: 'Gravimètre', cat: 'sci', cost: 2200, m: 0.05, h: 0.4, w: 0.4, shape: 'grav', radial: true, exp: 'grav', desc: 'Cartographie la gravité. Posé ou en orbite.' },
  expTele: { name: 'Télescope Iris', cat: 'sci', cost: 3000, m: 0.1, h: 1.2, w: 0.45, shape: 'tele', radial: true, exp: 'tele', desc: 'Observation depuis l\'espace uniquement.' },
  lab: { name: 'Laboratoire Mobile', cat: 'sci', cost: 6000, m: 2.5, h: 2.6, w: 2.5, shape: 'lab', crew: 2, noCtl: true, sciLab: 0.25, r: { EC: 100, LS: 4 }, desc: '2 places. Avec un équipage à bord : +25 % de science.' },
  // --- survie
  habS: { name: 'Habitat H-10', cat: 'life', cost: 1200, m: 0.5, h: 1.4, w: 1.25, shape: 'hab', r: { LS: 30, EC: 50 }, desc: '30 jours-personne de vivres (oxygène, eau, nourriture).' },
  habL: { name: 'Habitat H-60', cat: 'life', cost: 4500, m: 2.2, h: 2.4, w: 2.5, shape: 'hab', r: { LS: 180, EC: 200 }, desc: '180 jours-personne de vivres.' },
  lsBox: { name: 'Caisse de vivres', cat: 'life', cost: 250, m: 0.06, h: 0.4, w: 0.5, shape: 'box', radial: true, r: { LS: 6 }, desc: '6 jours-personne, fixation latérale.' },
  recycler: { name: 'Recycleur Cycle-3', cat: 'life', cost: 2500, m: 0.4, h: 0.6, w: 1.25, shape: 'recycler', recycler: 0.55, desc: 'Recycle air et eau : −55 % de consommation. Utilise 0,05 ⚡/s par personne.' },
  greenhouse: { name: 'Serre orbitale', cat: 'life', cost: 9000, m: 1.2, h: 1.8, w: 2.5, shape: 'greenhouse', greenhouse: 0.8, r: { LS: 20 }, desc: 'Cultive la nourriture : −80 % supplémentaires. Utilise 0,1 ⚡/s par personne.' },
  // --- stations et bases
  dockPort: { name: 'Port d\'amarrage', cat: 'station', cost: 600, m: 0.05, h: 0.3, w: 1.25, shape: 'dock', dock: true, desc: 'Tout en haut ou tout en bas de la pile. Deux ports face à face s\'amarrent à moins de 1,5 m et 1,2 m/s.' },
  dockPortL: { name: 'Port d\'amarrage 2,5 m', cat: 'station', cost: 1400, m: 0.2, h: 0.35, w: 2.5, shape: 'dock', dock: true, desc: 'Port d\'amarrage grand diamètre pour modules de station.' },
  asteroid: { name: 'Astéroïde', cat: 'hidden', hidden: true, cost: 0, m: 0, h: 6, w: 6, shape: 'asteroid', desc: 'Rocher spatial.' },
  claw: { name: 'Grappin avancé', cat: 'station', cost: 1800, m: 0.6, h: 1.2, w: 1.25, shape: 'claw', claw: true, desc: 'Tout en haut (ou en bas) de la pile : agrippe un astéroïde au contact, sous 1,5 m/s. ⚡ Systèmes pour le lâcher.' },
  oreTank: { name: 'Conteneur de minerai', cat: 'station', cost: 1000, m: 0.5, h: 1.9, w: 1.25, shape: 'oreTank', r: { ORE: 5 }, desc: '5 t de minerai. Revendu 1 500 $/t à la récupération sur Terra.' },
  oreTankL: { name: 'Grand conteneur de minerai', cat: 'station', cost: 3000, m: 1.5, h: 2.5, w: 2.5, shape: 'oreTank', r: { ORE: 25 }, desc: '25 t de minerai.' },
  hub: { name: 'Nœud de jonction', cat: 'station', cost: 4000, m: 1.2, h: 2.5, w: 2.5, shape: 'hub', hub: true, r: { EC: 50 }, desc: 'Module cubique avec un port d\'amarrage sur chaque flanc : des modules s\'y amarrent en branches, pour des stations en croix, en T ou en H.' },
  hubS: { name: 'Nœud de jonction 1,25 m', cat: 'station', cost: 1500, m: 0.35, h: 1.25, w: 1.25, shape: 'hub', hub: true, desc: 'Petit nœud à deux ports latéraux.' },
  rcs: { name: 'Bloc RCS', cat: 'station', cost: 450, m: 0.03, h: 0.3, w: 0.3, shape: 'rcs', radial: true, rcs: 1, r: { LF: 0.05 }, desc: 'Petits propulseurs de manœuvre : déplacement en translation (bouton RCS en vol). Réserve intégrée de 50 kg d\'ergol.' },
  stationCore: { name: 'Cœur de station', cat: 'station', cost: 7000, m: 1.4, h: 1.6, w: 2.5, shape: 'stationCore', probe: 2, crew: 2, torque: 25, ant: 5e7, ecUse: 0.05, r: { EC: 400, LS: 20 },
    desc: 'Module de commandement de station : pilotage automatique complet, 2 places, antenne intégrée.' },
  stationHab: { name: 'Module habitable', cat: 'station', cost: 9000, m: 3.5, h: 4.0, w: 2.5, shape: 'stationHab', crew: 4, noCtl: true, r: { LS: 120, EC: 200 }, desc: '4 places et 120 jours-personne de vivres.' },
  cupola: { name: 'Coupole d\'observation', cat: 'station', cost: 2500, m: 0.8, h: 1.0, w: 1.25, shape: 'cupola', crew: 1, noCtl: true, sciLab: 0.1, desc: 'Grande baie vitrée : 1 place, +10 % de science avec équipage.' },
  gravRing: { name: 'Anneau de gravité', cat: 'station', cost: 15000, m: 4.0, h: 1.6, w: 2.5, shape: 'gravRing', crew: 4, noCtl: true, lsMul: 0.85, r: { EC: 100 }, desc: 'Anneau en rotation : 4 places, l\'équipage consomme 15 % de vivres en moins.' },
  storage: { name: 'Module de stockage', cat: 'station', cost: 3500, m: 1.0, h: 2.5, w: 2.5, shape: 'storage', r: { LF: 6, LS: 60, EC: 300 }, desc: 'Réserve d\'ergol, de vivres et d\'électricité.' },
  baseHab: { name: 'Module de base', cat: 'station', cost: 8000, m: 3.0, h: 2.2, w: 2.5, shape: 'baseHab', crew: 4, noCtl: true, r: { LS: 90, EC: 300 }, desc: 'Habitat de surface : 4 places, 90 jours-personne de vivres.' },
  baseLink: { name: 'Câble de liaison', cat: 'station', cost: 400, m: 0.02, h: 0.4, w: 0.4, shape: 'link', radial: true, link: true, desc: 'Au sol, relie les modules posés à moins de 120 m : ils partagent vivres, électricité et ergol.' },
  drill: { name: 'Foreuse', cat: 'station', cost: 2500, m: 0.25, h: 2.0, w: 0.6, shape: 'drill', radial: true, drill: 1, desc: 'Extrait du minerai du sol. À combiner avec la raffinerie ISRU.' },
  isru: { name: 'Raffinerie ISRU', cat: 'station', cost: 7000, m: 1.5, h: 1.4, w: 1.25, shape: 'isru', isru: 0.00035, desc: 'Posé avec une foreuse : transforme le minerai en ergol (~1,2 t par heure par foreuse). Consomme 6 ⚡/s.' },
  surfGreen: { name: 'Serre de surface', cat: 'station', cost: 6000, m: 1.5, h: 2.0, w: 2.5, shape: 'greenhouse', lsGen: 3, r: { LS: 10 }, desc: 'Posée au sol : produit 3 jours-personne de vivres par jour. Consomme 1 ⚡/s.' },
  // --- utilitaires
  chute: { name: 'Parachute P-1', cat: 'util', cost: 400, m: 0.1, h: 0.35, w: 0.7, shape: 'chute', chute: 1, desc: 'Dernier étage. S\'ouvre sous 500 m/s, entièrement sous 1 000 m du sol.' },
  chuteR: { name: 'Parachute latéral', cat: 'util', cost: 350, m: 0.08, h: 0.5, w: 0.3, shape: 'chuteR', radial: true, chute: 0.7, desc: 'Parachute monté sur le flanc, en symétrie.' },
  shield: { name: 'Bouclier thermique', cat: 'util', cost: 300, m: 0.3, h: 0.25, w: 1.3, shape: 'shield', shield: true, desc: 'Tout en bas de la capsule, orienté face au vent (SAS RÉTRO).' },
  shieldL: { name: 'Bouclier thermique 2,5 m', cat: 'util', cost: 900, m: 0.8, h: 0.3, w: 2.6, shape: 'shield', shield: true, desc: 'Bouclier pour la Capsule Horizon.' },
  legsL: { name: 'Jambe lourde', cat: 'util', cost: 900, m: 0.12, h: 2.4, w: 0.4, shape: 'leg', radial: true, legs: 16, desc: 'Pour gros atterrisseurs. Encaisse un contact jusqu\'à 16 m/s.' },
  legs: { name: 'Jambe d\'atterrissage', cat: 'util', cost: 440, m: 0.05, h: 1.6, w: 0.3, shape: 'leg', radial: true, legs: true, desc: 'En symétrie ×3 ou ×4. Encaisse un contact jusqu\'à 12 m/s.' },
};
for (const k in PARTS) { PARTS[k].id = k; PARTS[k].r = PARTS[k].r || {}; }

/* ---------------- Arbre technologique ---------------- */
const TECH = [
  { id: 'start', name: 'Bases du vol', col: 0, row: 2, cost: 0, req: [], parts: ['capsule1', 'chute', 'decoupler', 'tankS', 'tankM', 'eSwivel', 'srbS', 'expTemp'] },
  { id: 'rocketry', name: 'Fusées de base', col: 1, row: 0, cost: 5, req: ['start'], parts: ['srbRad', 'srbL', 'fairing'] },
  { id: 'survival', name: 'Survie', col: 1, row: 2, cost: 10, req: ['start'], parts: ['shield', 'expBaro', 'chuteR', 'lsBox'] },
  { id: 'eng1', name: 'Ingénierie', col: 1, row: 4, cost: 10, req: ['start'], parts: ['probe', 'battery', 'antEcho', 'eSpark'] },
  { id: 'genRocketry', name: 'Propulsion générale', col: 2, row: 0, cost: 30, req: ['rocketry'], parts: ['eFalcon', 'eVac', 'tankL', 'srbRadL'] },
  { id: 'landing', name: 'Atterrissage', col: 2, row: 2, cost: 30, req: ['survival'], parts: ['legs', 'expBio', 'expSeis', 'sciBayS', 'sciBay'] },
  { id: 'electrics', name: 'Électricité', col: 2, row: 4, cost: 35, req: ['eng1'], parts: ['solar', 'batteryL'] },
  { id: 'advRocketry', name: 'Propulsion avancée', col: 3, row: 0, cost: 80, req: ['genRocketry'], parts: ['eTitan', 'tankXL', 'decouplerL', 'adapter'] },
  { id: 'lifeSup', name: 'Support vital', col: 3, row: 2, cost: 80, req: ['landing'], parts: ['habS', 'recycler'] },
  { id: 'comms', name: 'Communications', col: 3, row: 4, cost: 90, req: ['electrics'], parts: ['antHeron', 'probe2'] },
  { id: 'spaceSci', name: 'Science spatiale', col: 3, row: 3, cost: 100, req: ['landing', 'electrics'], parts: ['expGrav', 'solarL', 'sciBayL'] },
  { id: 'heavy', name: 'Lanceurs lourds', col: 4, row: 0, cost: 180, req: ['advRocketry'], parts: ['tankXXL', 'capsule3', 'shieldL'] },
  { id: 'longHab', name: 'Habitat longue durée', col: 4, row: 2, cost: 220, req: ['lifeSup', 'heavy'], parts: ['habL'] },
  { id: 'deepComms', name: 'Réseau profond', col: 4, row: 4, cost: 250, req: ['comms'], parts: ['antAigle'] },
  { id: 'astronomy', name: 'Astronomie', col: 4, row: 3, cost: 220, req: ['spaceSci'], parts: ['expTele'] },
  { id: 'nuclear', name: 'Propulsion nucléaire', col: 5, row: 0, cost: 400, req: ['heavy'], parts: ['eAtom'] },
  { id: 'bioregen', name: 'Biorégénération', col: 5, row: 2, cost: 450, req: ['longHab'], parts: ['greenhouse'] },
  { id: 'nuclearPower', name: 'Énergie nucléaire', col: 5, row: 4, cost: 450, req: ['deepComms', 'astronomy'], parts: ['rtg'] },
  { id: 'aero', name: 'Aérodynamique', col: 2, row: 1, cost: 20, req: ['rocketry'], parts: ['fin', 'tankMini', 'adapterS', 'girder'] },
  { id: 'precision', name: 'Propulsion de précision', col: 3, row: 1, cost: 70, req: ['genRocketry', 'aero'], parts: ['eColibri', 'tankRad', 'finL', 'eAero'] },
  { id: 'superHeavy', name: 'Lanceurs géants', col: 5, row: 1, cost: 380, req: ['heavy'], parts: ['eColosse', 'tankXLL', 'fairingL'] },
  { id: 'command2', name: 'Commandement', col: 2, row: 3, cost: 45, req: ['survival', 'eng1'], parts: ['capsule2', 'legsL', 'antFalcon'] },
  { id: 'fuelCells', name: 'Piles à combustible', col: 3, row: 5, cost: 90, req: ['electrics'], parts: ['fuelCell'] },
  { id: 'labTech', name: 'Laboratoire spatial', col: 5, row: 3, cost: 320, req: ['astronomy'], parts: ['lab'] },
  { id: 'docking', name: 'Amarrage', col: 4, row: 5, cost: 150, req: ['command2', 'fuelCells'], parts: ['dockPort', 'dockPortL', 'rcs', 'storage', 'hubS'] },
  { id: 'stations', name: 'Stations orbitales', col: 6, row: 4, cost: 380, req: ['docking', 'longHab'], parts: ['stationCore', 'stationHab', 'cupola', 'gravRing', 'hub'] },
  { id: 'bases', name: 'Bases planétaires', col: 6, row: 2, cost: 420, req: ['docking', 'longHab'], parts: ['baseHab', 'baseLink', 'surfGreen'] },
  { id: 'isruTech', name: 'Ressources in situ', col: 7, row: 2, cost: 600, req: ['bases'], parts: ['drill', 'isru'] },
  { id: 'asteroids', name: 'Exploitation d\'astéroïdes', col: 7, row: 4, cost: 450, req: ['stations', 'isruTech'], parts: ['claw', 'oreTank', 'oreTankL'] },
  { id: 'ionTech', name: 'Propulsion ionique', col: 5, row: 5, cost: 520, req: ['nuclearPower', 'fuelCells'], parts: ['eIon', 'solarXL', 'eSailS'] },
];
const PART_TECH = {}; for (const t of TECH) for (const p of t.parts) PART_TECH[p] = t.id;

/* ---------------- Expériences ----------------
   sits : situations valides ; biome : la valeur dépend du biome dans ces situations
   tx : fraction obtenue en transmettant. */
const SITS = { sol: 'au sol', eau: 'à flot', basse: 'en vol bas', haute: 'en haute atmosphère', proche: 'en espace proche', loin: 'en espace lointain' };
const EXPS = {
  crew: { name: 'Rapport d\'équipage', base: 5, tx: 1, sits: ['sol', 'eau', 'basse', 'haute', 'proche', 'loin'], biome: ['sol', 'eau', 'basse'], crew: true },
  eva: { name: 'Rapport de sortie', base: 8, tx: 1, sits: ['sol', 'eau', 'basse', 'haute', 'proche', 'loin'], biome: ['sol', 'eau'], evaOnly: true },
  sample: { name: 'Échantillon de surface', base: 30, tx: 0.25, sits: ['sol', 'eau'], biome: ['sol', 'eau'], evaOnly: true },
  temp: { name: 'Mesure de température', base: 8, tx: 0.5, sits: ['sol', 'eau', 'basse', 'haute', 'proche', 'loin'], biome: ['sol', 'eau', 'basse'] },
  baro: { name: 'Mesure de pression', base: 12, tx: 0.5, sits: ['sol', 'eau', 'basse', 'haute'], biome: ['sol', 'eau'] },
  bio: { name: 'Observation de cultures', base: 10, tx: 0.3, sits: ['sol', 'eau', 'basse', 'haute', 'proche', 'loin'], biome: ['sol', 'eau'] },
  seis: { name: 'Relevé sismique', base: 20, tx: 0.5, sits: ['sol'], biome: ['sol'] },
  grav: { name: 'Relevé gravimétrique', base: 22, tx: 0.6, sits: ['sol', 'proche', 'loin'], biome: ['sol', 'proche'] },
  astSample: { name: 'Échantillon d\'astéroïde', base: 35, tx: 0.25, sits: ['sol', 'eau', 'basse', 'haute', 'proche', 'loin'], biome: [], evaOnly: true },
  tele: { name: 'Observation au télescope', base: 25, tx: 1, sits: ['proche', 'loin'], biome: [] },
};

/* ---------------- Missions (contrats d'étape) ---------------- */
const MISSIONS = [
  { id: 'launch', name: 'Premier décollage', desc: 'Quitter la rampe de lancement.', funds: 5000, sci: 2 },
  { id: 'firstSci', name: 'Première donnée', desc: 'Obtenir des points de science (expérience transmise ou récupérée).', funds: 5000, sci: 3 },
  { id: 'alt10', name: 'Haute atmosphère', desc: 'Atteindre 10 km d\'altitude.', funds: 8000, sci: 3 },
  { id: 'space', name: 'Frontière de l\'espace', desc: 'Dépasser 70 km, la limite de l\'atmosphère de Terra.', funds: 20000, sci: 8 },
  { id: 'orbit', name: 'En orbite', desc: 'Orbite stable autour de Terra.', funds: 40000, sci: 15 },
  { id: 'rescue', name: 'Retour d\'orbite', desc: 'Ramener un équipage vivant sur Terra après une orbite.', funds: 30000, sci: 10 },
  { id: 'evaOrbit', name: 'Marche spatiale', desc: 'Faire une sortie extravéhiculaire en orbite.', funds: 25000, sci: 8 },
  { id: 'sat', name: 'Premier satellite', desc: 'Placer en orbite de Terra une sonde (sans équipage) reliée par radio.', funds: 35000, sci: 10 },
  { id: 'relay3', name: 'Constellation relais', desc: 'Avoir 3 satellites relais (antenne relais) en orbite autour de Terra ou Séléné.', funds: 90000, sci: 30 },
  { id: 'soi', name: 'Cap sur Séléné', desc: 'Entrer dans la sphère d\'influence de Séléné.', funds: 50000, sci: 15 },
  { id: 'mOrbit', name: 'Orbite lunaire', desc: 'Orbite stable autour de Séléné.', funds: 60000, sci: 20 },
  { id: 'mLand', name: 'Premiers pas', desc: 'Se poser sur Séléné avec un équipage.', funds: 100000, sci: 30 },
  { id: 'mFlag', name: 'Un drapeau sur Séléné', desc: 'Planter un drapeau lors d\'une sortie sur Séléné.', funds: 50000, sci: 15 },
  { id: 'mReturn', name: 'Le grand retour', desc: 'Ramener sur Terra un équipage qui s\'est posé sur Séléné.', funds: 200000, sci: 50 },
  { id: 'helio', name: 'Orbite solaire', desc: 'Quitter la sphère d\'influence de Terra.', funds: 80000, sci: 25 },
  { id: 'vespera', name: 'Survol de Vespera', desc: 'Entrer dans la sphère d\'influence de Vespera.', funds: 120000, sci: 40 },
  { id: 'rubra', name: 'Survol de Rubra', desc: 'Entrer dans la sphère d\'influence de Rubra.', funds: 140000, sci: 45 },
  { id: 'rubraLand', name: 'Sonde sur Rubra', desc: 'Poser un vaisseau sur Rubra.', funds: 200000, sci: 70 },
  { id: 'rubraCrew', name: 'Humains sur Rubra', desc: 'Poser un équipage sur Rubra.', funds: 400000, sci: 120 },
  { id: 'jovis', name: 'Vers les géantes', desc: 'Entrer dans la sphère d\'influence de Jovis.', funds: 300000, sci: 100 },
  { id: 'dock', name: 'Premier amarrage', desc: 'Amarrer deux vaisseaux en orbite.', funds: 60000, sci: 25 },
  { id: 'station', name: 'Station orbitale', desc: 'Assembler en orbite de Terra une station avec un cœur ou un habitat, au moins un amarrage et 4 places.', funds: 150000, sci: 60 },
  { id: 'cross', name: 'Station en croix', desc: 'Amarrer des modules des deux côtés d\'un nœud de jonction.', funds: 180000, sci: 70 },
  { id: 'mStation', name: 'Station lunaire', desc: 'Assembler une station en orbite de Séléné.', funds: 220000, sci: 90 },
  { id: 'mBase', name: 'Base sur Séléné', desc: 'Poser un module de base habité sur Séléné.', funds: 250000, sci: 100 },
  { id: 'isru', name: 'Carburant extraterrestre', desc: 'Produire 1 t d\'ergol avec une raffinerie ISRU hors de Terra.', funds: 150000, sci: 60 },
  { id: 'rBase', name: 'Base sur Rubra', desc: 'Poser un module de base habité sur Rubra.', funds: 600000, sci: 250 },
  { id: 'minara', name: 'Petite lune', desc: 'Se poser sur Minara, la seconde lune de Terra.', funds: 120000, sci: 40 },
  { id: 'cendre', name: 'Au plus près d\'Hélios', desc: 'Entrer dans la sphère d\'influence de Cendre.', funds: 200000, sci: 80 },
  { id: 'thalassa', name: 'Océans lointains', desc: 'Se poser ou amerrir sur Thalassa.', funds: 500000, sci: 200 },
  { id: 'eolys', name: 'Aux confins', desc: 'Entrer dans la sphère d\'influence d\'Éolys.', funds: 600000, sci: 250 },
  { id: 'astGrab', name: 'Chasseur de rochers', desc: 'Agripper un astéroïde avec le grappin.', funds: 120000, sci: 50 },
  { id: 'astMine', name: 'Mine spatiale', desc: 'Extraire 5 t de minerai d\'un astéroïde.', funds: 100000, sci: 40 },
  { id: 'astMove', name: 'Déménagement céleste', desc: 'Amener dans la sphère d\'influence de Terra un astéroïde venu de l\'espace interplanétaire.', funds: 300000, sci: 120 },
  { id: 'astStation', name: 'Station sur astéroïde', desc: 'Un vaisseau ancré à un astéroïde avec au moins 4 places.', funds: 250000, sci: 100 },
  { id: 'glaciaLand', name: 'Monde de glace', desc: 'Poser un vaisseau sur Glacia.', funds: 500000, sci: 200 },
];

/* ---------------- Modèles ----------------
   Format de conception : liste ordonnée de la pile ; chaque entrée peut porter des pièces radiales.
   {id, rad:[{id, n}]} */
const S = (id, rad) => rad ? { id, rad } : { id };
const TEMPLATES = [
  { name: 'Sauteur I', note: 'Vol suborbital : dépasse 10 km et revient en parachute.',
    parts: [S('chute'), S('capsule1', [{ id: 'expTemp', n: 1 }]), S('decoupler'), S('tankM'), S('tankM'), S('eSwivel')] },
  { name: 'Fusée-sonde', note: 'Deux étages avec booster à poudre : vise les 70 km.',
    parts: [S('chute'), S('capsule1', [{ id: 'expTemp', n: 1 }]), S('decoupler'), S('tankM'), S('tankM'), S('eSwivel'), S('decoupler'), S('srbS')] },
  { name: 'Flèche stabilisée', note: 'Fusée-sonde avec ailerons : elle garde son cap toute seule.',
    parts: [S('chute'), S('capsule1', [{ id: 'expTemp', n: 1 }]), S('decoupler'), S('tankM'), S('tankM'), S('eSwivel', [{ id: 'fin', n: 4 }]), S('decoupler'), S('srbS', [{ id: 'fin', n: 4 }])] },
  { name: 'Orbiteur II', note: 'Deux étages et boosters latéraux pour l\'orbite.',
    parts: [S('chute'), S('capsule1', [{ id: 'expTemp', n: 1 }, { id: 'expBaro', n: 1 }]), S('shield'), S('decoupler'), S('tankL'), S('tankS'), S('eVac'), S('decoupler'), S('tankL', [{ id: 'srbRad', n: 2 }]), S('tankL'), S('eFalcon')] },
  { name: 'Satellite scientifique', note: 'Sonde en orbite avec une soute 1,25 m : tous les instruments débloqués à bord.',
    parts: [S('fairing'), S('probe', [{ id: 'antEcho', n: 1 }, { id: 'solar', n: 2 }, { id: 'battery', n: 1 }]), S('sciBay'), S('tankM'), S('eSpark'), S('decoupler'), S('tankL', [{ id: 'srbRad', n: 2 }]), S('tankL'), S('eFalcon')] },
  { name: 'Satellite Écho', note: 'Sonde de communication en orbite basse, panneaux solaires.',
    parts: [S('fairing'), S('probe', [{ id: 'antEcho', n: 1 }, { id: 'solar', n: 2 }, { id: 'battery', n: 1 }]), S('tankS'), S('eSpark'), S('decoupler'), S('tankL', [{ id: 'srbRad', n: 2 }]), S('tankL'), S('eFalcon')] },
  { name: 'Relais Héron', note: 'Satellite relais : à placer à 3 en orbite haute de Terra.',
    parts: [S('fairing'), S('probe2', [{ id: 'antHeron', n: 1 }, { id: 'solar', n: 2 }, { id: 'battery', n: 2 }]), S('tankM'), S('eSpark'), S('decoupler'), S('tankL'), S('eVac'), S('decoupler'), S('tankL', [{ id: 'srbRad', n: 2 }]), S('tankL'), S('eFalcon')] },
  { name: 'Séléné III', note: 'Aller-retour habité vers Séléné avec atterrissage.',
    parts: [S('chute'), S('capsule1', [{ id: 'expTemp', n: 1 }, { id: 'antEcho', n: 1 }]), S('shield'), S('decoupler'), S('tankL', [{ id: 'solar', n: 2 }]), S('tankM', [{ id: 'legs', n: 3 }]), S('eVac'), S('decoupler'), S('adapter'), S('tankXL'), S('tankXL'), S('eFalcon'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 2 }]), S('eTitan')] },
  { name: 'Navette Duo', note: 'Capsule biplace, boosters liquides latéraux et ailerons.',
    parts: [S('chute'), S('capsule2', [{ id: 'antEcho', n: 1 }]), S('shield'), S('decoupler'), S('tankL', [{ id: 'solar', n: 2 }]), S('tankS'), S('eVac'), S('decoupler'), S('tankM'), S('tankL', [{ id: 'tankRad', n: 2 }]), S('tankL', [{ id: 'eColibri', n: 2 }]), S('eAero', [{ id: 'fin', n: 4 }])] },
  { name: 'Sonde ionique', note: 'Sonde légère à propulsion ionique pour l\'exploration lointaine.',
    parts: [S('fairing'), S('probe2', [{ id: 'antAigle', n: 1 }, { id: 'solarXL', n: 2 }, { id: 'battery', n: 2 }]), S('tankMini'), S('eIon'), S('decoupler'), S('tankL'), S('eVac'), S('decoupler'), S('tankXL', [{ id: 'srbRadL', n: 2 }]), S('tankXL'), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Cœur de station', note: 'Premier module de station : commandement, stockage, port d\'amarrage au sommet.',
    parts: [S('dockPortL'), S('stationCore', [{ id: 'solarL', n: 2 }, { id: 'rcs', n: 4 }]), S('storage'), S('tankXL'), S('eFalcon'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Module habitable', note: 'À amarrer au cœur de station, port contre port. 4 places.',
    parts: [S('dockPortL'), S('stationHab', [{ id: 'solarL', n: 2 }, { id: 'rcs', n: 4 }]), S('probe2'), S('tankXL'), S('tankXL'), S('eFalcon'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Nœud de station', note: 'Nœud de jonction à amarrer à la station : ses deux flancs accueillent des modules en croix.',
    parts: [S('dockPortL'), S('hub'), S('probe2', [{ id: 'solarL', n: 2 }, { id: 'rcs', n: 4 }]), S('tankXL'), S('tankXL'), S('eFalcon'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Base Séléné', note: 'Module de base automatique avec foreuse et raffinerie, à poser sur Séléné.',
    parts: [S('probe2', [{ id: 'antFalcon', n: 1 }, { id: 'solarL', n: 3 }]), S('baseHab', [{ id: 'baseLink', n: 1 }, { id: 'drill', n: 1 }]), S('isru'), S('tankXL', [{ id: 'legsL', n: 4 }]), S('eVac'), S('decouplerL'), S('tankXXL'), S('eFalcon', [{ id: 'eColibri', n: 4 }]), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('tankXXL'), S('eColosse', [{ id: 'finL', n: 4 }])] },
  { name: 'Mineur d\'astéroïdes', note: 'Grappin au sommet, foreuses, raffinerie et conteneur : capture, mine et pousse les astéroïdes.',
    parts: [S('claw'), S('probe2', [{ id: 'solarL', n: 2 }, { id: 'rcs', n: 4 }, { id: 'antFalcon', n: 1 }]), S('isru', [{ id: 'drill', n: 2 }]), S('oreTank'), S('tankXL', [{ id: 'fuelCell', n: 1 }]), S('tankXL'), S('tankXL'), S('eFalcon'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('tankXXL'), S('eColosse', [{ id: 'finL', n: 4 }])] },
  { name: 'Sonde Rubra', note: 'Sonde interplanétaire avec relais Aigle et atterrisseur.',
    parts: [S('chuteR'), S('probe2', [{ id: 'antAigle', n: 1 }, { id: 'solarL', n: 2 }, { id: 'expTemp', n: 1 }, { id: 'expBaro', n: 1 }, { id: 'battery', n: 2 }]), S('tankM', [{ id: 'legs', n: 3 }]), S('eSpark'), S('decoupler'), S('tankL'), S('tankL'), S('eVac'), S('decoupler'), S('adapter'), S('tankXL'), S('tankXL'), S('eFalcon'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('eTitan')] },
];
