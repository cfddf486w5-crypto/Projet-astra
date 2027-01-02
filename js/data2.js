'use strict';
/* ======================================================================
   EXTENSION « Exploration » : énergie, chaleur, science, satellites,
   rovers, avions spatiaux, recherche habitée, idées du futur.
   Inspiré des engins réels (satellites d'observation, rovers martiens,
   navette, station orbitale, télescopes spatiaux) et des projets futurs.
   ====================================================================== */
CATS.splice(7, 0, ['heat', 'Chaleur']);
CATS.splice(9, 0, ['sat', 'Satellites'], ['rover', 'Rovers & avions']);

/* ---------------- Expériences : taille (sz) et type ----------------
   sz 0 : petit instrument (soute 0,625 m) · 1 : moyen (1,25 m) · 2 : grand (2,5 m)
   kind : 'probe' (tout vaisseau) · 'rover' (posé au sol) · 'crew' (équipage à bord)
   dur : durée en jours (expérience longue : les données arrivent à la fin). */
Object.assign(EXPS.temp, { sz: 0, kind: 'probe' }); Object.assign(EXPS.baro, { sz: 0, kind: 'probe' });
Object.assign(EXPS.bio, { sz: 1, kind: 'probe' }); Object.assign(EXPS.seis, { sz: 1, kind: 'rover' });
Object.assign(EXPS.grav, { sz: 1, kind: 'probe' }); Object.assign(EXPS.tele, { sz: 2, kind: 'probe' });
const ALL_SITS = ['sol', 'eau', 'basse', 'haute', 'proche', 'loin'];
Object.assign(EXPS, {
  // petits instruments
  mag: { name: 'Mesure du champ magnétique', base: 9, tx: 0.8, sits: ['haute', 'proche', 'loin'], biome: [], sz: 0, kind: 'probe' },
  part: { name: 'Comptage de particules', base: 8, tx: 0.9, sits: ['proche', 'loin'], biome: [], sz: 0, kind: 'probe' },
  dust: { name: 'Analyse des poussières', base: 10, tx: 0.6, sits: ['sol', 'proche', 'loin'], biome: ['sol'], sz: 0, kind: 'probe' },
  uv: { name: 'Photométrie ultraviolette', base: 9, tx: 0.9, sits: ['haute', 'proche', 'loin'], biome: [], sz: 0, kind: 'probe' },
  plasma: { name: 'Mesure du plasma', base: 8, tx: 0.9, sits: ['haute', 'proche'], biome: [], sz: 0, kind: 'probe' },
  // instruments moyens
  cam: { name: 'Imagerie multispectrale', base: 16, tx: 1, sits: ['basse', 'haute', 'proche'], biome: ['basse', 'proche'], sz: 1, kind: 'probe' },
  spec: { name: 'Spectrométrie infrarouge', base: 18, tx: 0.8, sits: ['sol', 'proche'], biome: ['sol', 'proche'], sz: 1, kind: 'probe' },
  lidar: { name: 'Altimétrie laser', base: 17, tx: 1, sits: ['proche'], biome: ['proche'], sz: 1, kind: 'probe' },
  neutron: { name: 'Recherche de glace (neutrons)', base: 20, tx: 0.7, sits: ['sol', 'proche'], biome: ['sol', 'proche'], sz: 1, kind: 'probe' },
  gamma: { name: 'Spectrométrie gamma', base: 19, tx: 0.7, sits: ['proche'], biome: ['proche'], sz: 1, kind: 'probe' },
  massSpec: { name: 'Analyse de l\'atmosphère', base: 18, tx: 0.6, sits: ['basse', 'haute'], biome: [], sz: 1, kind: 'probe' },
  // grands instruments
  radar: { name: 'Cartographie radar', base: 30, tx: 0.9, sits: ['proche'], biome: ['proche'], sz: 2, kind: 'probe' },
  irTele: { name: 'Observation infrarouge profonde', base: 45, tx: 1, sits: ['loin'], biome: [], sz: 2, kind: 'probe', needShade: true },
  solarObs: { name: 'Observation du soleil', base: 32, tx: 1, sits: ['proche', 'loin'], biome: [], sz: 2, kind: 'probe' },
  gw: { name: 'Détection d\'ondes gravitationnelles', base: 80, tx: 1, sits: ['loin'], biome: [], sz: 2, kind: 'probe', dur: 10 },
  interf: { name: 'Interférométrie d\'exoplanètes', base: 70, tx: 1, sits: ['loin'], biome: [], sz: 2, kind: 'probe', dur: 6, needShade: true },
  // rovers (posés)
  apxs: { name: 'Analyse des roches (APXS)', base: 16, tx: 0.5, sits: ['sol'], biome: ['sol'], sz: 1, kind: 'rover' },
  core: { name: 'Carottage du sol', base: 24, tx: 0.35, sits: ['sol'], biome: ['sol'], sz: 1, kind: 'rover' },
  meteo: { name: 'Relevé météorologique', base: 12, tx: 1, sits: ['sol'], biome: ['sol'], sz: 0, kind: 'rover', needAtmo: true },
  pano: { name: 'Panorama du site', base: 10, tx: 1, sits: ['sol'], biome: ['sol'], sz: 0, kind: 'rover' },
  gpr: { name: 'Sondage radar du sous-sol', base: 22, tx: 0.8, sits: ['sol'], biome: ['sol'], sz: 1, kind: 'rover' },
  sam: { name: 'Chimie organique (laboratoire SAM)', base: 40, tx: 0.5, sits: ['sol'], biome: ['sol'], sz: 2, kind: 'rover', dur: 1 },
  // recherche habitée
  physio: { name: 'Physiologie humaine', base: 26, tx: 1, sits: ALL_SITS, biome: [], sz: 1, kind: 'crew', dur: 3 },
  medical: { name: 'Suivi médical de l\'équipage', base: 14, tx: 1, sits: ['proche', 'loin'], biome: [], sz: 0, kind: 'crew', dur: 1 },
  plants: { name: 'Croissance des plantes', base: 30, tx: 0.8, sits: ['sol', 'proche', 'loin'], biome: [], sz: 1, kind: 'crew', dur: 5 },
  materials: { name: 'Matériaux en microgravité', base: 28, tx: 0.6, sits: ['proche', 'loin'], biome: [], sz: 1, kind: 'crew', dur: 2 },
  fluids: { name: 'Physique des fluides', base: 22, tx: 1, sits: ['proche', 'loin'], biome: [], sz: 0, kind: 'crew', dur: 1 },
  crystals: { name: 'Cristaux de protéines', base: 34, tx: 0.5, sits: ['proche', 'loin'], biome: [], sz: 1, kind: 'crew', dur: 4 },
  centri: { name: 'Gravité partielle (centrifugeuse)', base: 45, tx: 1, sits: ['proche', 'loin'], biome: [], sz: 2, kind: 'crew', dur: 6 },
  obs: { name: 'Observation par le hublot', base: 12, tx: 1, sits: ['haute', 'proche'], biome: ['proche'], sz: 0, kind: 'crew' },
});
for (const k in EXPS) { const E = EXPS[k]; if (E.sz === undefined) E.sz = 1; if (!E.kind) E.kind = E.crew ? 'crew' : 'probe'; }

/* ---------------- Pièces ---------------- */
const NP = {
  /* ---- Énergie : production ---- */
  solarCell: { name: 'Cellules de coque', cat: 'power', cost: 120, m: 0.002, h: 0.4, w: 0.3, shape: 'solarFixed', radial: true, solar: 0.12, desc: 'Cellules collées sur la coque : 0,12 ⚡/s, sans pièce mobile.' },
  solarCube: { name: 'Ailettes de CubeSat', cat: 'power', cost: 200, m: 0.002, h: 0.3, w: 0.3, shape: 'solar', panel: 0.6, radial: true, solar: 0.2, desc: 'Petits panneaux dépliables pour nano-satellites : 0,2 ⚡/s.' },
  solarFixed: { name: 'Panneau fixe OX', cat: 'power', cost: 450, m: 0.01, h: 0.9, w: 0.4, shape: 'solarFixed', radial: true, solar: 0.5, desc: 'Panneau rigide robuste : 0,5 ⚡/s.' },
  solarRoll: { name: 'Aile enroulable', cat: 'power', cost: 2600, m: 0.06, h: 1.4, w: 0.6, shape: 'solarRoll', panel: 4.5, radial: true, solar: 3.2, desc: 'Panneau souple qui se déroule comme un tapis : 3,2 ⚡/s pour très peu de masse.' },
  solarJuno: { name: 'Grande aile solaire', cat: 'power', cost: 5200, m: 0.25, h: 2.4, w: 0.6, shape: 'solarL', panel: 8, radial: true, solar: 8, desc: 'Aile géante des sondes vers les planètes lointaines : 8 ⚡/s à la distance de Terra.' },
  solarConc: { name: 'Concentrateur solaire', cat: 'power', cost: 6500, m: 0.2, h: 1.6, w: 0.6, shape: 'solarConc', panel: 4, radial: true, solar: 2.5, solarDeep: true, desc: 'Miroirs concentrateurs : 2,5 ⚡/s, et perd beaucoup moins de puissance loin d\'Hélios.' },
  solarStation: { name: 'Aile de station', cat: 'power', cost: 16000, m: 1.1, h: 3.2, w: 0.8, shape: 'solarL', panel: 16, radial: true, solar: 30, desc: 'Immense aile de station orbitale : 30 ⚡/s.' },
  rtgMini: { name: 'Radio-isotope compact', cat: 'power', cost: 4500, m: 0.03, h: 0.45, w: 0.3, shape: 'rtg', radial: true, rtg: 0.25, heat: 1, desc: '0,25 ⚡/s jour et nuit. Garde aussi les instruments au chaud.' },
  mmrtg: { name: 'Générateur MMRTG', cat: 'power', cost: 14000, m: 0.045, h: 0.7, w: 0.65, shape: 'rtg', radial: true, rtg: 1.2, heat: 4, desc: 'Le générateur des grands rovers : 1,2 ⚡/s pendant des décennies. Produit 4 kW de chaleur.' },
  asrg: { name: 'Générateur Stirling', cat: 'power', cost: 12000, m: 0.12, h: 0.6, w: 0.625, shape: 'module', col: 'dark', ring: 'copper', rings: 3, rtg: 1.6, heat: 2, desc: 'Pile 0,625 m : moteur Stirling chauffé par radio-isotope, 1,6 ⚡/s.' },
  fuelCellL: { name: 'Pile à combustible 1,25 m', cat: 'power', cost: 3800, m: 0.25, h: 0.7, w: 1.25, shape: 'module', col: 'silver', ring: 'gold', rings: 4, fuelCell: 6, heat: 3, desc: 'Produit 6 ⚡/s en brûlant de l\'ergol quand les batteries baissent.' },
  fuelCellXL: { name: 'Centrale à piles 2,5 m', cat: 'power', cost: 8500, m: 0.8, h: 1.0, w: 2.5, shape: 'module', col: 'silver', ring: 'gold', rings: 5, fuelCell: 16, heat: 8, desc: '16 ⚡/s à la demande, pour navettes et grosses stations.' },
  reactorS: { name: 'Micro-réacteur Kilo', cat: 'power', cost: 22000, m: 0.4, h: 1.4, w: 0.625, shape: 'reactor', reactor: 6, heat: 25, desc: 'Réacteur à fission compact : 6 ⚡/s jour et nuit, partout. Produit 25 kW de chaleur à évacuer.' },
  reactorM: { name: 'Réacteur de surface', cat: 'power', cost: 48000, m: 1.5, h: 2.0, w: 1.25, shape: 'reactor', reactor: 22, heat: 90, desc: 'Alimente une base entière : 22 ⚡/s. 90 kW de chaleur : il faut des radiateurs.' },
  reactorL: { name: 'Centrale à fission 2,5 m', cat: 'power', cost: 110000, m: 4.5, h: 3.0, w: 2.5, shape: 'reactor', reactor: 70, heat: 280, desc: '70 ⚡/s pour les grandes stations et la propulsion électrique lourde. 280 kW de chaleur.' },
  fusion: { name: 'Réacteur à fusion compact', cat: 'power', cost: 400000, m: 6, h: 3.0, w: 2.5, shape: 'fusion', reactor: 240, heat: 600, desc: 'Idée du futur : fusion par confinement magnétique. 240 ⚡/s, 600 kW de chaleur.' },
  /* ---- Énergie : stockage et gestion ---- */
  batteryCell: { name: 'Pile bouton', cat: 'power', cost: 40, m: 0.001, h: 0.15, w: 0.15, shape: 'battery', radial: true, r: { EC: 40 }, desc: '40 ⚡, minuscule.' },
  supercap: { name: 'Super-condensateur', cat: 'power', cost: 350, m: 0.004, h: 0.3, w: 0.3, shape: 'capacitor', radial: true, r: { EC: 150 }, desc: '150 ⚡ dans très peu de masse.' },
  battery0625: { name: 'Batterie 0,625 m', cat: 'power', cost: 260, m: 0.02, h: 0.25, w: 0.625, shape: 'batteryStack', r: { EC: 300 }, desc: '300 ⚡ en pièce de pile.' },
  battery25: { name: 'Banc de batteries 2,5 m', cat: 'power', cost: 2600, m: 0.25, h: 0.6, w: 2.5, shape: 'batteryStack', r: { EC: 5000 }, desc: '5 000 ⚡ pour stations et bases.' },
  flywheel: { name: 'Volant d\'inertie', cat: 'power', cost: 1800, m: 0.15, h: 0.5, w: 1.25, shape: 'flywheel', r: { EC: 600 }, torque: 6, desc: 'Stocke 600 ⚡ dans un rotor, qui sert aussi à orienter le vaisseau.' },
  pmu: { name: 'Régulateur de puissance', cat: 'power', cost: 600, m: 0.01, h: 0.3, w: 0.3, shape: 'inst', look: 'box', col: 'navy', radial: true, ecSave: 0.12, desc: 'Électronique de gestion : −12 % de consommation électrique.' },
  pmuL: { name: 'Centre de gestion d\'énergie', cat: 'power', cost: 3500, m: 0.2, h: 0.5, w: 1.25, shape: 'module', col: 'navy', ring: 'yellow', rings: 2, ecSave: 0.3, desc: 'Distribution intelligente : −30 % de consommation électrique (non cumulable au-delà de 50 %).' },
  /* ---- Chaleur ---- */
  heatPipe: { name: 'Caloduc', cat: 'heat', cost: 150, m: 0.004, h: 0.6, w: 0.1, shape: 'heatpipe', radial: true, cool: 3, desc: 'Tube qui évacue 3 kW de chaleur.' },
  radPanelS: { name: 'Radiateur fixe', cat: 'heat', cost: 300, m: 0.01, h: 0.6, w: 0.3, shape: 'radiator', panel: 0.6, radial: true, cool: 6, desc: 'Petit radiateur rigide : 6 kW.' },
  radPanelM: { name: 'Radiateur moyen', cat: 'heat', cost: 700, m: 0.03, h: 1.0, w: 0.4, shape: 'radiator', panel: 1.1, radial: true, cool: 16, desc: 'Radiateur rigide : 16 kW.' },
  radFold: { name: 'Radiateur déployable', cat: 'heat', cost: 1600, m: 0.06, h: 1.2, w: 0.5, shape: 'radiator', panel: 2.4, radial: true, cool: 45, desc: 'Panneaux qui se déplient : 45 kW.' },
  radL: { name: 'Grand radiateur', cat: 'heat', cost: 4200, m: 0.2, h: 2.0, w: 0.6, shape: 'radiator', panel: 4.5, radial: true, cool: 120, desc: 'Radiateur de réacteur : 120 kW.' },
  radStation: { name: 'Radiateur de station', cat: 'heat', cost: 12000, m: 0.8, h: 3.0, w: 0.8, shape: 'radiator', panel: 9, radial: true, cool: 380, desc: 'Immense radiateur de poutre : 380 kW.' },
  radRing0625: { name: 'Anneau radiateur 0,625 m', cat: 'heat', cost: 500, m: 0.03, h: 0.4, w: 0.625, shape: 'radRing', cool: 10, desc: 'Pièce de pile à ailettes : 10 kW.' },
  radRing125: { name: 'Anneau radiateur 1,25 m', cat: 'heat', cost: 1400, m: 0.1, h: 0.6, w: 1.25, shape: 'radRing', cool: 35, desc: 'Pièce de pile à ailettes : 35 kW.' },
  radRing25: { name: 'Anneau radiateur 2,5 m', cat: 'heat', cost: 4500, m: 0.4, h: 1.0, w: 2.5, shape: 'radRing', cool: 130, desc: 'Pièce de pile à ailettes : 130 kW.' },
  louver: { name: 'Persiennes thermiques', cat: 'heat', cost: 400, m: 0.006, h: 0.4, w: 0.35, shape: 'louver', radial: true, cool: 4, warm: true, desc: 'S\'ouvrent quand il fait chaud (4 kW), se ferment quand il fait froid : garde les instruments à bonne température.' },
  heater: { name: 'Résistance chauffante', cat: 'heat', cost: 250, m: 0.003, h: 0.25, w: 0.25, shape: 'inst', look: 'box', col: 'red', radial: true, warm: true, ecUse: 0.05, desc: 'Chauffe les instruments loin d\'Hélios (0,05 ⚡/s). Sans chauffage, ils gèlent au-delà de Rubra.' },
  mli: { name: 'Couverture isolante', cat: 'heat', cost: 300, m: 0.004, h: 0.5, w: 0.4, shape: 'mli', radial: true, warm: true, desc: 'Feuille dorée multicouche : garde la chaleur des instruments sans électricité.' },
  tcs: { name: 'Contrôle thermique actif', cat: 'heat', cost: 3200, m: 0.2, h: 0.6, w: 1.25, shape: 'module', col: 'silver', ring: 'copper', rings: 3, coolMul: 1.5, ecUse: 0.4, desc: 'Pompes et boucles de fluide : +50 % d\'efficacité des radiateurs (0,4 ⚡/s).' },
  cryo: { name: 'Cryo-refroidisseur', cat: 'heat', cost: 5000, m: 0.05, h: 0.5, w: 0.4, shape: 'inst', look: 'cyl', col: 'silver', radial: true, shade: true, ecUse: 0.2, desc: 'Refroidit les détecteurs infrarouges à −266 °C. Remplace le pare-soleil (0,2 ⚡/s).' },
  sunshield: { name: 'Pare-soleil multicouche', cat: 'heat', cost: 9000, m: 0.3, h: 0.4, w: 2.5, shape: 'sunshield', shade: true, desc: 'Cinq voiles qui bloquent la chaleur d\'Hélios : indispensable aux télescopes infrarouges.' },
  tiles: { name: 'Tuiles thermiques', cat: 'heat', cost: 500, m: 0.05, h: 1.2, w: 0.5, shape: 'tiles', radial: true, tiles: true, desc: 'Tuiles de céramique sur le flanc : −45 % d\'échauffement à la rentrée, quelle que soit l\'orientation.' },
  shieldS: { name: 'Bouclier thermique 0,625 m', cat: 'heat', cost: 160, m: 0.08, h: 0.15, w: 0.65, shape: 'shield', shield: true, desc: 'Petit bouclier pour capsules de retour d\'échantillons.' },
  inflatShield: { name: 'Bouclier gonflable', cat: 'heat', cost: 6000, m: 0.6, h: 0.5, w: 2.5, shape: 'inflat', shield: true, aero: 1.6, desc: 'Idée du futur : se gonfle à 6 m avant la rentrée. Freine fort et protège de gros atterrisseurs.' },
  /* ---- Satellites ---- */
  cubeCore: { name: 'Ordinateur CubeSat', cat: 'sat', cost: 300, m: 0.03, h: 0.35, w: 0.625, shape: 'cube', probe: 1, torque: 0.4, ant: 5e3, ecUse: 0.008, r: { EC: 20 }, desc: 'Nano-satellite de 10 cm de côté, multiplié par trois. Pilote automatique de base.' },
  satBus: { name: 'Plateforme satellite', cat: 'sat', cost: 2600, m: 0.35, h: 0.8, w: 1.25, shape: 'bus', probe: 2, torque: 5, ant: 5e3, ecUse: 0.02, solar: 0.4, r: { EC: 250 }, desc: 'Châssis standard de satellite : ordinateur, batteries, cellules solaires et roues de réaction.' },
  satBusL: { name: 'Sonde interplanétaire', cat: 'sat', cost: 9000, m: 1.2, h: 1.4, w: 2.5, shape: 'bus', probe: 2, torque: 18, ant: 5e7, ecUse: 0.04, r: { EC: 800 }, desc: 'Grand châssis de sonde lointaine, avec antenne intégrée.' },
  reactWheel: { name: 'Roue de réaction', cat: 'sat', cost: 500, m: 0.02, h: 0.3, w: 0.3, shape: 'inst', look: 'wheelR', col: 'dark', radial: true, torque: 2, ecUse: 0.01, desc: 'Oriente le vaisseau sans carburant.' },
  cmg: { name: 'Gyroscope de station', cat: 'sat', cost: 5000, m: 0.5, h: 0.8, w: 1.25, shape: 'flywheel', torque: 40, ecUse: 0.05, desc: 'Gyroscopes à moment contrôlé : oriente une station entière.' },
  starTracker: { name: 'Viseur d\'étoiles', cat: 'sat', cost: 1200, m: 0.005, h: 0.3, w: 0.25, shape: 'inst', look: 'cam', col: 'dark', radial: true, sasBoost: true, desc: 'Repère la position des étoiles : toute sonde accède à tous les modes SAS.' },
  antCube: { name: 'Antenne CubeSat', cat: 'comm', cost: 150, m: 0.001, h: 0.4, w: 0.1, shape: 'whip', radial: true, ant: 2e5, desc: 'Ruban dépliable : ~20 000 km.' },
  antPatch: { name: 'Antenne plane', cat: 'comm', cost: 500, m: 0.005, h: 0.3, w: 0.4, shape: 'inst', look: 'panel', col: 'gold', radial: true, ant: 5e6, desc: 'Antenne plaque sans pièce mobile : ~300 000 km.' },
  antHGA: { name: 'Antenne grand gain', cat: 'comm', cost: 3500, m: 0.12, h: 0.8, w: 2.2, shape: 'dishL', radial: true, ant: 1e10, desc: 'Grande parabole directe : liaison interplanétaire sans relais.' },
  relayL: { name: 'Relais du réseau profond', cat: 'comm', cost: 15000, m: 0.6, h: 1.2, w: 3, shape: 'dishL', radial: true, ant: 1e12, relay: true, desc: 'Relais géant pour le système extérieur.' },
  antLaser: { name: 'Communication laser', cat: 'comm', cost: 22000, m: 0.05, h: 0.5, w: 0.4, shape: 'inst', look: 'tube', col: 'white', radial: true, ant: 1e14, relay: true, desc: 'Idée du futur : liaison optique à très haut débit, relais compris, jusqu\'aux confins du système.' },
  /* ---- Rovers ---- */
  roverCore: { name: 'Cerveau de rover', cat: 'rover', cost: 1500, m: 0.08, h: 0.35, w: 0.625, shape: 'cube', probe: 1, torque: 0.5, ant: 5e3, ecUse: 0.01, r: { EC: 60 }, desc: 'Ordinateur de navigation pour petits rovers.' },
  roverBody: { name: 'Châssis de rover', cat: 'rover', cost: 4000, m: 0.9, h: 0.7, w: 2.5, shape: 'roverBody', probe: 2, torque: 3, ant: 5e3, ecUse: 0.02, r: { EC: 300 }, desc: 'Plateforme de rover avec ordinateur et batteries. Ajoute des roues en symétrie ×4 ou ×6.' },
  wheelS: { name: 'Roue légère', cat: 'rover', cost: 300, m: 0.02, h: 0.4, w: 0.4, shape: 'wheel', radial: true, wheel: 3, wheelEC: 0.05, desc: 'Roue de petit rover : 3 m/s. Il faut au moins deux roues.' },
  wheelM: { name: 'Roue de rover', cat: 'rover', cost: 800, m: 0.06, h: 0.7, w: 0.7, shape: 'wheel', radial: true, wheel: 6, wheelEC: 0.1, desc: 'Roue en aluminium : 6 m/s.' },
  wheelL: { name: 'Roue lourde', cat: 'rover', cost: 1800, m: 0.18, h: 1.2, w: 1.2, shape: 'wheel', radial: true, wheel: 10, wheelEC: 0.25, desc: 'Pour rovers habités et engins de base : 10 m/s.' },
  /* ---- Avions spatiaux ---- */
  wingS: { name: 'Aile delta courte', cat: 'rover', cost: 600, m: 0.1, h: 1.6, w: 1.2, shape: 'wing', radial: true, wing: 1.5, fin: 0.6, desc: 'Portance quand le nez est un peu levé dans l\'atmosphère.' },
  wingM: { name: 'Aile delta', cat: 'rover', cost: 1400, m: 0.3, h: 3.0, w: 2.2, shape: 'wing', radial: true, wing: 5, fin: 1.2, desc: 'Aile de planeur spatial. Lève le nez pour planer pendant la rentrée.' },
  wingL: { name: 'Aile de navette', cat: 'rover', cost: 3200, m: 0.9, h: 5.0, w: 3.6, shape: 'wing', radial: true, wing: 12, fin: 2.5, desc: 'Grande aile delta : de quoi faire planer une navette.' },
  tailFin: { name: 'Dérive verticale', cat: 'rover', cost: 500, m: 0.08, h: 2.0, w: 1.0, shape: 'fin', radial: true, fin: 1.8, desc: 'Stabilise le vol plané.' },
  gear: { name: 'Train d\'atterrissage', cat: 'rover', cost: 900, m: 0.1, h: 1.2, w: 0.4, shape: 'leg', radial: true, legs: 18, desc: 'Encaisse un contact jusqu\'à 18 m/s.' },
  cargoBay: { name: 'Soute cargo 2,5 m', cat: 'rover', cost: 2500, m: 0.8, h: 3.0, w: 2.5, shape: 'sciBay', doors: true, desc: 'Grande soute à portes, comme celle d\'une navette.' },
  cockpit: { name: 'Cockpit de navette', cat: 'cmd', cost: 9500, m: 3.2, h: 2.6, w: 2.5, shape: 'cockpit', crew: 4, torque: 18, ant: 5e3, aero: 0.7, r: { EC: 250, LS: 16 }, desc: '4 places, nez profilé, pour avions spatiaux.' },
  omsPod: { name: 'Nacelle de manœuvre', cat: 'eng', cost: 1200, m: 0.25, thrust: 25, ispA: 220, ispV: 315, h: 1.0, w: 0.6, shape: 'radEngine', radial: true, r: { LF: 0.4 }, desc: 'Moteur radial avec son réservoir, pour les manœuvres en orbite.' },
  eVasimr: { name: 'Moteur à plasma', cat: 'eng', cost: 60000, m: 1.2, thrust: 6, ispA: 100, ispV: 6000, h: 1.6, w: 1.25, shape: 'ion', ion: 45, desc: 'Idée du futur : plasma chauffé par ondes radio. Isp 6 000 s, consomme 45 ⚡/s. Il faut un réacteur.' },
  /* ---- Instruments de science (radiaux) ---- */
  expMag: { name: 'Magnétomètre sur perche', cat: 'sci', cost: 700, m: 0.006, h: 0.3, w: 0.2, shape: 'inst', look: 'boom', col: 'silver', radial: true, exp: 'mag', desc: 'Petit instrument. Champ magnétique en altitude et dans l\'espace.' },
  expPart: { name: 'Détecteur de particules', cat: 'sci', cost: 750, m: 0.006, h: 0.3, w: 0.3, shape: 'inst', look: 'det', col: 'gold', radial: true, exp: 'part', desc: 'Petit instrument. Rayonnement dans l\'espace.' },
  expDust: { name: 'Analyseur de poussières', cat: 'sci', cost: 800, m: 0.008, h: 0.3, w: 0.3, shape: 'inst', look: 'det', col: 'white', radial: true, exp: 'dust', desc: 'Petit instrument. Au sol ou dans l\'espace.' },
  expUV: { name: 'Photomètre UV', cat: 'sci', cost: 900, m: 0.006, h: 0.35, w: 0.25, shape: 'inst', look: 'cam', col: 'navy', radial: true, exp: 'uv', desc: 'Petit instrument. Haute atmosphère et espace.' },
  expPlasma: { name: 'Sonde de Langmuir', cat: 'sci', cost: 700, m: 0.004, h: 0.3, w: 0.2, shape: 'inst', look: 'boom', col: 'gold', radial: true, exp: 'plasma', desc: 'Petit instrument. Plasma de la haute atmosphère et de l\'orbite basse.' },
  expCam: { name: 'Caméra multispectrale', cat: 'sci', cost: 1800, m: 0.03, h: 0.5, w: 0.4, shape: 'inst', look: 'cam', col: 'white', radial: true, exp: 'cam', desc: 'Instrument moyen. Photographie chaque région survolée en orbite basse.' },
  expSpec: { name: 'Spectromètre infrarouge', cat: 'sci', cost: 2200, m: 0.03, h: 0.45, w: 0.4, shape: 'inst', look: 'cam', col: 'gold', radial: true, exp: 'spec', desc: 'Instrument moyen. Composition des sols, depuis l\'orbite ou posé.' },
  expLidar: { name: 'Altimètre laser', cat: 'sci', cost: 2000, m: 0.03, h: 0.5, w: 0.35, shape: 'inst', look: 'tube', col: 'silver', radial: true, exp: 'lidar', desc: 'Instrument moyen. Relief de chaque région en orbite basse.' },
  expNeutron: { name: 'Spectromètre à neutrons', cat: 'sci', cost: 2600, m: 0.04, h: 0.4, w: 0.4, shape: 'inst', look: 'sphere', col: 'silver', radial: true, exp: 'neutron', desc: 'Instrument moyen. Cherche la glace d\'eau sous la surface.' },
  expGamma: { name: 'Spectromètre gamma', cat: 'sci', cost: 2600, m: 0.04, h: 0.6, w: 0.3, shape: 'inst', look: 'boom', col: 'dark', radial: true, exp: 'gamma', desc: 'Instrument moyen, sur perche. Éléments chimiques de la surface, en orbite basse.' },
  expMassSpec: { name: 'Spectromètre de masse', cat: 'sci', cost: 2400, m: 0.04, h: 0.45, w: 0.4, shape: 'inst', look: 'det', col: 'silver', radial: true, exp: 'massSpec', desc: 'Instrument moyen. Composition de l\'atmosphère pendant la descente.' },
  expRadar: { name: 'Radar à synthèse d\'ouverture', cat: 'sci', cost: 7000, m: 0.25, h: 2.0, w: 0.9, shape: 'inst', look: 'radarP', col: 'dark', radial: true, exp: 'radar', desc: 'Grand instrument. Cartographie le sol à travers les nuages, région par région.' },
  expSolarObs: { name: 'Observatoire solaire', cat: 'sci', cost: 6500, m: 0.2, h: 1.4, w: 0.6, shape: 'inst', look: 'tube', col: 'gold', radial: true, exp: 'solarObs', desc: 'Grand instrument. Couronne et vent d\'Hélios.' },
  expInterf: { name: 'Interféromètre spatial', cat: 'sci', cost: 30000, m: 0.4, h: 1.6, w: 1.6, shape: 'inst', look: 'interf', col: 'gold', radial: true, exp: 'interf', desc: 'Idée du futur. Grand instrument : recherche des exoplanètes (6 jours, pare-soleil requis).' },
  expIRTele: { name: 'Télescope infrarouge', cat: 'sci', cost: 24000, m: 1.2, h: 2.2, w: 2.5, shape: 'mirror', exp: 'irTele', desc: 'Miroir segmenté doré. Loin des planètes, avec un pare-soleil ou un cryo-refroidisseur.' },
  expGW: { name: 'Détecteur d\'ondes gravitationnelles', cat: 'sci', cost: 60000, m: 2.5, h: 1.5, w: 2.5, shape: 'gw', exp: 'gw', desc: 'Idée du futur : des lasers entre masses en chute libre. 10 jours de mesure dans l\'espace lointain.' },
  /* ---- Instruments de rover ---- */
  expAPXS: { name: 'Bras et spectromètre APXS', cat: 'rover', cost: 2400, m: 0.05, h: 0.8, w: 0.5, shape: 'inst', look: 'arm', col: 'silver', radial: true, exp: 'apxs', desc: 'Bras robotique qui analyse les roches. Posé uniquement.' },
  expCore: { name: 'Carottier', cat: 'rover', cost: 3000, m: 0.08, h: 0.9, w: 0.4, shape: 'drill', radial: true, exp: 'core', desc: 'Prélève une carotte du sol de chaque région visitée.' },
  expMeteo: { name: 'Station météo', cat: 'rover', cost: 1000, m: 0.015, h: 0.9, w: 0.3, shape: 'inst', look: 'mast', col: 'white', radial: true, exp: 'meteo', desc: 'Petit instrument. Posé sur un monde qui a une atmosphère.' },
  expPano: { name: 'Mât de caméras', cat: 'rover', cost: 900, m: 0.015, h: 1.0, w: 0.3, shape: 'inst', look: 'mast', col: 'dark', radial: true, exp: 'pano', desc: 'Petit instrument. Panorama de chaque région visitée.' },
  expGPR: { name: 'Radar de sol', cat: 'rover', cost: 2600, m: 0.04, h: 0.4, w: 0.6, shape: 'inst', look: 'box', col: 'dark', radial: true, exp: 'gpr', desc: 'Sonde le sous-sol à travers des dizaines de mètres. Posé uniquement.' },
  expSAM: { name: 'Laboratoire SAM', cat: 'rover', cost: 9000, m: 0.4, h: 0.8, w: 1.25, shape: 'module', col: 'white', ring: 'gold', rings: 2, exp: 'sam', desc: 'Grand instrument : chimie organique des échantillons (1 jour d\'analyse). Posé uniquement.' },
  /* ---- Recherche habitée ---- */
  expPhysio: { name: 'Banc de physiologie', cat: 'life', cost: 2000, m: 0.08, h: 0.6, w: 0.5, shape: 'box', radial: true, exp: 'physio', desc: 'Équipage requis. Suit le corps humain pendant 3 jours.' },
  expMedical: { name: 'Trousse de suivi médical', cat: 'life', cost: 800, m: 0.02, h: 0.4, w: 0.35, shape: 'box', radial: true, exp: 'medical', desc: 'Équipage requis, dans l\'espace. 1 jour.' },
  expPlants: { name: 'Serre expérimentale', cat: 'life', cost: 2600, m: 0.12, h: 0.7, w: 0.6, shape: 'inst', look: 'plants', col: 'white', radial: true, exp: 'plants', desc: 'Équipage requis. Fait pousser des laitues pendant 5 jours.' },
  expFurnace: { name: 'Four à matériaux', cat: 'life', cost: 3200, m: 0.15, h: 0.6, w: 0.6, shape: 'box', radial: true, exp: 'materials', desc: 'Équipage requis, en apesanteur. Alliages et verres impossibles sur Terra (2 jours).' },
  expFluids: { name: 'Banc des fluides', cat: 'life', cost: 1500, m: 0.05, h: 0.5, w: 0.4, shape: 'box', radial: true, exp: 'fluids', desc: 'Équipage requis, en apesanteur. Bulles, flammes et gouttes (1 jour).' },
  expCrystals: { name: 'Incubateur à cristaux', cat: 'life', cost: 2800, m: 0.06, h: 0.5, w: 0.45, shape: 'box', radial: true, exp: 'crystals', desc: 'Équipage requis, en apesanteur. Cristaux de protéines pour la médecine (4 jours).' },
  expObs: { name: 'Appareil photo de hublot', cat: 'life', cost: 400, m: 0.005, h: 0.3, w: 0.3, shape: 'inst', look: 'cam', col: 'dark', radial: true, exp: 'obs', desc: 'Équipage requis. Photographie chaque région survolée.' },
  centrifuge: { name: 'Module centrifugeuse', cat: 'station', cost: 30000, m: 4, h: 2.4, w: 2.5, shape: 'gravRing', exp: 'centri', crew: 1, noCtl: true, ecUse: 0.3, r: { LS: 6 }, desc: 'Équipage requis. Gravité partielle pour souris et plantes (6 jours). 1 place.' },
  /* ---- Soutes habitées (râteliers de recherche) ---- */
  crewRack: { name: 'Module de recherche', cat: 'station', cost: 6000, m: 1.4, h: 2.0, w: 1.25, shape: 'module', col: 'white', ring: 'orange', rings: 3, crew: 1, noCtl: true, bay: { sz: 1, cap: 3, kind: 'crew' }, ecUse: 0.05, r: { LS: 4 }, desc: '1 place. Râteliers qui contiennent 3 expériences habitées débloquées (petites et moyennes).' },
  crewRackL: { name: 'Laboratoire orbital', cat: 'station', cost: 18000, m: 4.5, h: 3.2, w: 2.5, shape: 'module', col: 'white', ring: 'orange', rings: 4, crew: 3, noCtl: true, bay: { sz: 2, cap: 8, kind: 'crew' }, sciLab: 0.1, ecUse: 0.15, r: { LS: 15, EC: 200 }, desc: '3 places. Contient jusqu\'à 8 expériences habitées débloquées. +10 % de science.' },
};
for (const k in NP) { NP[k].id = k; NP[k].r = NP[k].r || {}; PARTS[k] = NP[k]; }
// soutes scientifiques : taille des instruments acceptés et nombre d'emplacements
PARTS.sciBayS.bay = { sz: 0, cap: 3, kind: 'probe' }; PARTS.sciBayS.desc = 'Soute à portes : 3 petits instruments débloqués (magnétomètre, thermomètre…).';
PARTS.sciBay.bay = { sz: 1, cap: 5, kind: 'probe' }; PARTS.sciBay.desc = 'Soute à portes : 5 instruments petits ou moyens (caméras, spectromètres…).';
PARTS.sciBayL.bay = { sz: 2, cap: 9, kind: 'probe' }; PARTS.sciBayL.desc = 'Grande soute : 9 instruments, grands compris (radar, observatoire solaire…).';
for (const k of ['expTemp', 'expBaro', 'expBio', 'expSeis', 'expGrav', 'expTele']) { const d = PARTS[k], E = EXPS[d.exp]; d.desc += ' ' + ['Petit', 'Moyen', 'Grand'][E.sz] + ' instrument.'; }

/* ---------------- Technologies ---------------- */
TECH.push(
  { id: 'miniSat', name: 'Miniaturisation', col: 2, row: 6, cost: 25, req: ['eng1'], parts: ['cubeCore', 'antCube', 'solarCell', 'solarCube', 'batteryCell', 'expMag', 'expPart'] },
  { id: 'fieldSci', name: 'Instruments de terrain', col: 2, row: 5, cost: 30, req: ['landing'], parts: ['expMeteo', 'expPano', 'expDust', 'wheelS', 'expObs'] },
  { id: 'power2', name: 'Gestion de l\'énergie', col: 3, row: 6, cost: 60, req: ['electrics', 'miniSat'], parts: ['battery0625', 'solarFixed', 'pmu', 'supercap', 'heatPipe', 'radPanelS', 'reactWheel'] },
  { id: 'thermal', name: 'Contrôle thermique', col: 4, row: 6, cost: 110, req: ['power2'], parts: ['radPanelM', 'radFold', 'radRing0625', 'radRing125', 'louver', 'heater', 'mli', 'shieldS', 'tiles'] },
  { id: 'remoteSensing', name: 'Télédétection', col: 4, row: 7, cost: 140, req: ['spaceSci', 'power2'], parts: ['expCam', 'expSpec', 'expLidar', 'expUV', 'expPlasma', 'satBus', 'starTracker', 'antPatch'] },
  { id: 'rovers', name: 'Rovers', col: 3, row: 7, cost: 120, req: ['fieldSci', 'power2'], parts: ['roverCore', 'roverBody', 'wheelM', 'expAPXS', 'expCore', 'expGPR'] },
  { id: 'planetSci', name: 'Science planétaire', col: 5, row: 7, cost: 260, req: ['remoteSensing', 'rovers'], parts: ['expNeutron', 'expGamma', 'expMassSpec', 'expRadar', 'expSAM', 'wheelL', 'mmrtg'] },
  { id: 'crewSci', name: 'Recherche en apesanteur', col: 4, row: 1, cost: 120, req: ['lifeSup', 'command2'], parts: ['expPhysio', 'expMedical', 'expFurnace', 'expFluids', 'crewRack'] },
  { id: 'stationSci', name: 'Science orbitale habitée', col: 6, row: 3, cost: 360, req: ['crewSci', 'labTech'], parts: ['expPlants', 'expCrystals', 'centrifuge', 'crewRackL', 'cmg'] },
  { id: 'heavyPower', name: 'Énergie lourde', col: 6, row: 5, cost: 300, req: ['thermal', 'fuelCells'], parts: ['battery25', 'fuelCellL', 'fuelCellXL', 'solarRoll', 'solarJuno', 'rtgMini', 'asrg', 'flywheel'] },
  { id: 'fission', name: 'Énergie de fission', col: 7, row: 6, cost: 650, req: ['heavyPower', 'nuclearPower'], parts: ['reactorS', 'reactorM', 'reactorL', 'radL', 'radRing25', 'tcs', 'pmuL'] },
  { id: 'orbitalInfra', name: 'Infrastructures orbitales', col: 8, row: 5, cost: 700, req: ['fission', 'stations'], parts: ['solarStation', 'radStation', 'relayL'] },
  { id: 'observatories', name: 'Observatoires spatiaux', col: 6, row: 7, cost: 520, req: ['astronomy', 'planetSci'], parts: ['expIRTele', 'sunshield', 'cryo', 'expSolarObs', 'satBusL', 'antHGA', 'solarConc'] },
  { id: 'spaceplanes', name: 'Avions spatiaux', col: 4, row: 8, cost: 200, req: ['precision', 'thermal'], parts: ['wingS', 'wingM', 'wingL', 'tailFin', 'gear', 'cargoBay', 'cockpit', 'omsPod'] },
  { id: 'future', name: 'Horizons futurs', col: 8, row: 7, cost: 1500, req: ['fission', 'observatories'], parts: ['fusion', 'eVasimr', 'antLaser', 'expGW', 'expInterf', 'inflatShield'] },
);
for (const t of TECH) for (const p of t.parts) PART_TECH[p] = t.id;

/* ---------------- Modèles ---------------- */
TEMPLATES.push(
  { name: 'CubeSat Pixel', note: 'Nano-satellite d\'observation sur une petite fusée : magnétomètre et détecteur de particules.',
    parts: [S('cubeCore', [{ id: 'solarCube', n: 2 }, { id: 'antCube', n: 1 }, { id: 'expMag', n: 1 }, { id: 'expPart', n: 1 }]), S('sciBayS'), S('tankMini'), S('eSpark'), S('decoupler'), S('tankL', [{ id: 'srbRad', n: 2 }]), S('tankL'), S('eFalcon', [{ id: 'fin', n: 3 }])] },
  { name: 'Satellite d\'observation', note: 'Plateforme en orbite basse avec soute d\'instruments et caméra : explore chaque région en orbite.',
    parts: [S('fairing'), S('satBus', [{ id: 'solarFixed', n: 2 }, { id: 'antPatch', n: 1 }, { id: 'expCam', n: 1 }, { id: 'starTracker', n: 1 }]), S('sciBay'), S('tankM'), S('eSpark'), S('decoupler'), S('tankL', [{ id: 'srbRad', n: 2 }]), S('tankL'), S('eFalcon', [{ id: 'fin', n: 3 }])] },
  { name: 'Rover Vagabond', note: 'Rover d\'essai qui roule sur Terra dès la rampe : utilise ⟲ ⟳ pour avancer, et mène les expériences de chaque région.',
    parts: [S('roverBody', [{ id: 'wheelM', n: 4 }, { id: 'solarFixed', n: 2 }, { id: 'expPano', n: 1 }, { id: 'expMeteo', n: 1 }, { id: 'expAPXS', n: 1 }, { id: 'antPatch', n: 1 }])] },
  { name: 'Observatoire Lumen', note: 'Télescope infrarouge avec pare-soleil, à envoyer loin des planètes.',
    parts: [S('fairingL'), S('expIRTele'), S('sunshield'), S('satBusL', [{ id: 'solarRoll', n: 2 }, { id: 'antHGA', n: 1 }]), S('tankXL'), S('eVac'), S('decouplerL'), S('tankXLL', [{ id: 'srbRadL', n: 4 }]), S('tankXL'), S('eTitan', [{ id: 'finL', n: 4 }])] },
  { name: 'Navette Albatros', note: 'Avion spatial à ailes delta et tuiles : plane pendant la rentrée (nez légèrement levé), puis parachutes.',
    parts: [S('cockpit', [{ id: 'tiles', n: 4 }, { id: 'chuteR', n: 4 }]), S('cargoBay', [{ id: 'wingL', n: 2 }, { id: 'tailFin', n: 1 }]), S('tankXL', [{ id: 'omsPod', n: 2 }, { id: 'gear', n: 3 }]), S('eTitan'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('tankXXL'), S('eColosse', [{ id: 'finL', n: 4 }])] },
  { name: 'Station de recherche Ruche', note: 'Laboratoire orbital habité avec ses expériences de longue durée.',
    parts: [S('dockPortL'), S('crewRackL', [{ id: 'solarL', n: 2 }, { id: 'radPanelM', n: 2 }, { id: 'expPhysio', n: 1 }]), S('stationCore', [{ id: 'solarL', n: 2 }, { id: 'antFalcon', n: 1 }]), S('tankXXL'), S('eTitan'), S('decouplerL'), S('tankXXL', [{ id: 'srbRadL', n: 4 }]), S('tankXXL'), S('tankXXL'), S('eColosse', [{ id: 'finL', n: 4 }])] },
    
);
