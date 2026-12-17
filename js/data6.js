'use strict';
/* =====================================================================
   Données v20 : anomalies, nouveaux jalons, traits d'équipage,
   modules de colonie, défis chronométrés, chronologie historique.
   ===================================================================== */

/* ---------------- Nouveaux jalons ---------------- */
MISSIONS.push(
  { id: 'nevee', name: 'La lune des geysers', desc: 'Entrer dans la sphère d\'influence de Névée, lune de Jovis.', funds: 320000, sci: 140 },
  { id: 'neveeLand', name: 'Sous les geysers', desc: 'Se poser sur Névée.', funds: 450000, sci: 200 },
  { id: 'nyx', name: 'Ceinture de Kuiper', desc: 'Entrer dans la sphère d\'influence de Nyx ou d\'Érèbe, aux confins du système.', funds: 900000, sci: 380 },
  { id: 'nyxLand', name: 'Le bout du monde', desc: 'Se poser sur Nyx ou sur Érèbe.', funds: 1200000, sci: 500 },
  { id: 'anom1', name: 'Signal étrange', desc: 'Découvrir une anomalie (approche-toi à moins de 250 m, posé ou en sortie).', funds: 60000, sci: 40 },
  { id: 'anom5', name: 'Chasseur d\'anomalies', desc: 'Découvrir 5 anomalies.', funds: 250000, sci: 150 },
  { id: 'geyser', name: 'Eau d\'un autre monde', desc: 'Découvrir un geyser de Névée.', funds: 200000, sci: 120 },
  { id: 'stageRecov', name: 'Réutilisable', desc: 'Récupérer un premier étage qui redescend sous parachutes ou au moteur.', funds: 25000, sci: 8 },
  { id: 'sampleReturn', name: 'Retour d\'échantillons', desc: 'Ramener sur Terra des données prises au sol d\'un autre monde.', funds: 180000, sci: 60 },
  { id: 'permStation', name: 'Présence permanente', desc: 'Garder un équipage 30 jours dans une station en orbite.', funds: 220000, sci: 80 },
  { id: 'colony1', name: 'Première colonie', desc: 'Faire grandir une base jusqu\'à 6 habitants.', funds: 400000, sci: 150 },
  { id: 'route1', name: 'Ligne régulière', desc: 'Réussir une première livraison par route logistique automatique.', funds: 90000, sci: 25 },
  { id: 'runway1', name: 'Décollage horizontal', desc: 'Décoller de la piste avec un avion spatial.', funds: 30000, sci: 10 },
  { id: 'runway2', name: 'Atterrissage sur piste', desc: 'Poser un avion spatial sur ses roues, à l\'horizontale, sur Terra.', funds: 60000, sci: 20 },
);

/* ---------------- Anomalies et points d'intérêt ----------------
   th : longitude sur la ligne de vol. z : décalage latéral (m) du décor.
   kind : monolith, probe, pyramid, arch, crystal, rock, geyser, crater, cliff. */
const ANOMS = [
  { id: 'a_terra', body: 'terra', th: PAD_TH - 0.42, z: 40, kind: 'pyramid', name: 'Pyramide des Andes', desc: 'Une pyramide de pierre noire, plus ancienne que toutes les civilisations connues.' },
  { id: 'a_sel1', body: 'selene', th: 1.2, z: 35, kind: 'monolith', name: 'Monolithe de Tycho', desc: 'Une dalle noire parfaitement lisse, aux proportions 1:4:9. Elle émet un signal radio vers Jovis.' },
  { id: 'a_sel2', body: 'selene', th: 4.1, z: 25, kind: 'probe', name: 'Épave de Luna-0', desc: 'La toute première sonde lunaire, écrasée il y a des décennies. Ses instruments sont intacts.' },
  { id: 'a_sel3', body: 'selene', th: 2.6, z: 0, kind: 'crater', name: 'Cratère Copernic', desc: 'Un cratère jeune aux parois brillantes : la roche du sous-sol est à nu.' },
  { id: 'a_min', body: 'minara', th: 2.5, z: 30, kind: 'arch', name: 'Arche de glace', desc: 'Une arche naturelle de glace bleue, sculptée par la sublimation.' },
  { id: 'a_rub1', body: 'rubra', th: 0.6, z: 45, kind: 'rock', name: 'Le Visage de Rubra', desc: 'Vu d\'orbite, ce massif ressemble à un visage. De près, ce n\'est qu\'un amas de rochers… ou presque.' },
  { id: 'a_rub2', body: 'rubra', th: 3.3, z: 22, kind: 'probe', name: 'Rover Pionnier (épave)', desc: 'Le premier rover de Rubra, ensablé depuis longtemps. Son carnet de bord est récupérable.' },
  { id: 'a_rub3', body: 'rubra', th: 5.5, z: 0, kind: 'cliff', name: 'Falaise de Valles', desc: 'Une falaise de plusieurs kilomètres qui expose des millions d\'années de couches sédimentaires.' },
  { id: 'a_ker', body: 'keron', th: 5.0, z: 30, kind: 'monolith', name: 'Monolithe de Kéron', desc: 'Un second monolithe, identique à celui de Séléné.' },
  { id: 'a_ves', body: 'vespera', th: 2.0, z: 40, kind: 'crystal', name: 'Tour de cristal', desc: 'Des cristaux violets de plusieurs dizaines de mètres, nourris par l\'atmosphère épaisse.' },
  { id: 'a_cen', body: 'cendre', th: 1.7, z: 30, kind: 'crystal', name: 'Champ de verre fondu', desc: 'Le sable fondu par Hélios a formé des aiguilles de verre noir.' },
  { id: 'a_tha', body: 'thalassa', th: 0.9, z: 35, kind: 'pyramid', name: 'Temple de l\'île', desc: 'Des terrasses taillées dans le basalte. Personne ne sait qui les a bâties.' },
  { id: 'a_gla', body: 'glacia', th: 3.9, z: 30, kind: 'monolith', name: 'Signal sous la glace', desc: 'Un monolithe à moitié pris dans la banquise.' },
  { id: 'a_gla2', body: 'glacia', th: 1.4, z: 0, kind: 'crater', name: 'Fissure abyssale', desc: 'Une crevasse si profonde qu\'on n\'en voit pas le fond.' },
  { id: 'a_nev1', body: 'nevee', th: 0.4, z: 60, kind: 'geyser', name: 'Geyser Alpha', desc: 'Un panache d\'eau et de glace qui jaillit à des kilomètres de hauteur.' },
  { id: 'a_nev2', body: 'nevee', th: 1.9, z: 70, kind: 'geyser', name: 'Geyser Bêta', desc: 'Le plus puissant des geysers de Névée.' },
  { id: 'a_nev3', body: 'nevee', th: 3.5, z: 55, kind: 'geyser', name: 'Geyser Gamma', desc: 'Un geyser intermittent : il pulse toutes les quelques minutes.' },
  { id: 'a_nev4', body: 'nevee', th: 5.2, z: 65, kind: 'geyser', name: 'Geyser Delta', desc: 'Un geyser double, né d\'une même fissure.' },
  { id: 'a_nev5', body: 'nevee', th: 2.8, z: 25, kind: 'probe', name: 'Sonde Voyageuse (épave)', desc: 'Une sonde lancée il y a un siècle, tombée ici après son survol de Jovis.' },
  { id: 'a_eol', body: 'eolys', th: 0.3, z: 30, kind: 'monolith', name: 'Monolithe d\'Éolys', desc: 'Le troisième monolithe. Les trois forment un triangle parfait dans le système.' },
  { id: 'a_nyx1', body: 'nyx', th: 1.0, z: 40, kind: 'crystal', name: 'Cœur de Nyx', desc: 'Un immense cristal d\'azote gelé qui luit faiblement.' },
  { id: 'a_nyx2', body: 'nyx', th: 4.0, z: 35, kind: 'arch', name: 'Arche de tholins', desc: 'Une arche rouge sombre, faite de glace et de molécules organiques.' },
  { id: 'a_ere', body: 'erebe', th: 2.2, z: 30, kind: 'monolith', name: 'Monolithe noir d\'Érèbe', desc: 'Le dernier monolithe, au bout du système. Il est… chaud.' },
];
const ANOM_KIND = { monolith: '⬛ Monolithe', probe: '🛰 Épave', pyramid: '🔺 Structure', arch: '⛩ Arche', crystal: '💎 Cristaux', rock: '🪨 Formation', geyser: '⛲ Geyser', crater: '🕳 Cratère', cliff: '🏔 Falaise' };

/* ---------------- Équipage : traits ---------------- */
const TRAITS = {
  brave: { name: 'Courageux·se', ic: '🦁', desc: 'Le moral ne descend jamais sous 40.' },
  genie: { name: 'Génie', ic: '🧠', desc: '+10 % de science à bord.' },
  frugal: { name: 'Frugal·e', ic: '🥫', desc: 'Consomme 15 % de vivres en moins.' },
  calme: { name: 'Calme', ic: '🧘', desc: 'Le moral baisse 40 % moins vite en mission.' },
  ambit: { name: 'Ambitieux·se', ic: '🏅', desc: '+25 % d\'expérience au retour.' },
  social: { name: 'Sociable', ic: '🤝', desc: 'Remonte le moral de tout l\'équipage à bord.' },
  robuste: { name: 'Robuste', ic: '💪', desc: 'Repos après radiations deux fois plus court.' },
  anxieux: { name: 'Anxieux·se', ic: '😬', desc: 'Moral fragile en mission, mais +10 % de science (prudence).' },
  curieux: { name: 'Curieux·se', ic: '🔭', desc: '+50 % de science pour la découverte d\'anomalies.' },
};
const MEDALS = [
  { id: 'first', ic: '🎖', name: 'Premier vol', desc: 'Revenir d\'un premier vol.' },
  { id: 'orbit', ic: '🌍', name: 'Orbite', desc: 'Revenir d\'une orbite autour de Terra.' },
  { id: 'eva', ic: '🧑‍🚀', name: 'Marche spatiale', desc: 'Faire une sortie extravéhiculaire.' },
  { id: 'other', ic: '🌕', name: 'Un autre monde', desc: 'Se poser ailleurs que sur Terra.' },
  { id: 'explo', ic: '🧭', name: 'Explorateur·rice', desc: 'Visiter 3 astres.' },
  { id: 'vet', ic: '⭐', name: 'Vétéran', desc: '5 vols.' },
  { id: 'long', ic: '⏳', name: 'Longue durée', desc: '30 jours cumulés dans l\'espace.' },
  { id: 'anom', ic: '👽', name: 'Découvreur·se', desc: 'Être présent·e à la découverte d\'une anomalie.' },
  { id: 'deep', ic: '🪐', name: 'Grand voyage', desc: 'Atteindre Jovis ou au-delà.' },
];

/* ---------------- Colonies ---------------- */
const COLMODS = {
  serre: { name: 'Serre hydroponique', ic: '🌱', met: 2, desc: 'Nourrit 3 habitants.' },
  o2: { name: 'Usine à oxygène', ic: '🫧', met: 2, desc: 'Fournit l\'air de 4 habitants.' },
  hab: { name: 'Module d\'habitation', ic: '🏠', met: 3, desc: '+4 places.' },
  atelier: { name: 'Atelier', ic: '🛠', met: 4, desc: 'Produit des pièces : +1 500 $ et +0,5 🔬 par jour.' },
  labo: { name: 'Laboratoire de colonie', ic: '🔬', met: 5, desc: '+2 🔬 par jour.' },
};

/* ---------------- Défis chronométrés (temps de jeu depuis le lancement) ---------------- */
const DEFIS = [
  { id: 'd_alt', name: 'Saut de puce', desc: 'Atteindre 10 km d\'altitude.', gold: 50, silver: 70, bronze: 100 },
  { id: 'd_space', name: 'Frontière', desc: 'Dépasser 70 km.', gold: 130, silver: 170, bronze: 240 },
  { id: 'd_orbit', name: 'Orbite express', desc: 'Orbite stable autour de Terra.', gold: 330, silver: 420, bronze: 600 },
  { id: 'd_back', name: 'Aller-retour', desc: 'Dépasser 70 km puis se reposer sur Terra.', gold: 600, silver: 900, bronze: 1400 },
  { id: 'd_pad', name: 'Retour à la rampe', desc: 'Dépasser 10 km puis se poser à moins de 500 m de la rampe.', gold: 300, silver: 500, bronze: 800 },
  { id: 'd_mland', name: 'Séléné express', desc: 'Se poser sur Séléné.', gold: 86400 * 1.6, silver: 86400 * 2.2, bronze: 86400 * 3.5 },
  { id: 'd_dock', name: 'Rendez-vous éclair', desc: 'S\'amarrer à un autre vaisseau.', gold: 3600 * 1.5, silver: 3600 * 3, bronze: 3600 * 6 },
];

/* ---------------- Chronologie historique ---------------- */
const ERAS = [
  { id: 'e1', name: 'Les pionniers', ic: '🚀', bonus: 30000, sci: 10, ms: ['launch', 'alt10', 'space', 'firstSci', 'orbit', 'sat', 'evaOrbit', 'rescue'] },
  { id: 'e2', name: 'La course à la Lune', ic: '🌕', bonus: 120000, sci: 40, ms: ['soi', 'mOrbit', 'mLand', 'mFlag', 'mReturn', 'dock', 'station', 'stageRecov'] },
  { id: 'e3', name: 'Les planètes', ic: '🪐', bonus: 300000, sci: 100, ms: ['helio', 'vespera', 'rubra', 'rubraLand', 'sampleReturn', 'jovis', 'thalassa', 'anom1'] },
  { id: 'e4', name: 'S\'installer', ic: '🏕', bonus: 500000, sci: 180, ms: ['mStation', 'mBase', 'isru', 'permStation', 'rBase', 'colony1', 'route1', 'runway2'] },
  { id: 'e5', name: 'Aux confins', ic: '✨', bonus: 1500000, sci: 500, ms: ['glaciaLand', 'nevee', 'neveeLand', 'geyser', 'eolys', 'nyx', 'nyxLand', 'anom5'] },
];
