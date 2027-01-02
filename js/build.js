/* ================= v35 — CONSTRUCTION : éditeur de bases au sol, couloirs 3D, énergie et mines, catapulte, usines orbitales ================= */
(function () {
  'use strict';
  const fx = (n, d) => Number(n).toFixed(d == null ? 0 : d), live = () => U().vessels.filter(v => !v.dead && !v.friend);
  const N = 13, H = 6, CELL = 10, SHIP = [4, 0]; // grille 13×13 de 10 m ; le vaisseau-base occupe la case (4, 0)
  MISSIONS.push({ id: 'base5', name: 'Premier quartier', desc: 'Placer 5 bâtiments sur le plan d\'une base.', funds: 80000, sci: 30 },
    { id: 'base20', name: 'Une vraie ville', desc: 'Une base de 20 bâtiments ou plus.', funds: 400000, sci: 150 },
    { id: 'catapult', name: 'Lancer sans fusée', desc: 'Envoyer une capsule en orbite avec une catapulte électromagnétique.', funds: 250000, sci: 100 },
    { id: 'factory1', name: 'Made in orbite', desc: 'Sortir un vaisseau complet d\'une usine orbitale.', funds: 500000, sci: 200 },
    { id: 'powerBase', name: 'Autonomie énergétique', desc: 'Une base qui produit au moins 20 ⚡/s.', funds: 120000, sci: 40 });

  // le chantier orbital gagne une soute à pièces (10 t), y compris pour ceux déjà en orbite
  if (PARTS.yard) { PARTS.yard.r.PRT = 10; PARTS.yard.desc = (PARTS.yard.desc || '') + ' Usine : transforme ses métaux en pièces (soute de 10 t).'; }
  const fixYards = () => { try { for (const v of U().vessels) forEachInst(v.parts || [], p => { if (p.id === 'yard' && p.r && p.r.PRT == null) p.r.PRT = 0; }); } catch (e) { } };
  fixYards(); setTimeout(fixYards, 2000);
  const BOTS = new Set();
  (function botLoop(ts) { requestAnimationFrame(botLoop); if (!BOTS.size) return; const t = ts / 1000; for (const b of BOTS) { if (!b.parent || !b.parent.parent) { BOTS.delete(b); continue; } const U2 = b.userData, S = U2.sites, n = S.length, cyc = (t * 0.06 + U2.ph) % n, i0 = Math.floor(cyc), f = cyc - i0, A = S[i0], Bp = S[(i0 + 1) % n];
      const walk = Math.min(1, f * 1.6), off = 6 + U2.k * 1.5, ax = A.x + off, az = A.z + off * 0.6, bx = Bp.x + off, bz = Bp.z + off * 0.6, x = ax + (bx - ax) * walk, z = az + (bz - az) * walk; b.position.set(x, U2.hAt(x), z);
      if (walk < 1) { b.rotation.y = -Math.atan2(bz - az, bx - ax); U2.legs.forEach((l, k) => { l.rotation.z = Math.sin(t * 9 + k * Math.PI / 3 * (k % 2 ? 3 : 1)) * 0.35; }); } else U2.legs.forEach(l => { l.rotation.z *= 0.9; }); } })(0);
  /* ---------- Catalogue des pièces ---------- */
  const INFRA = {
    solaire: { ic: '☀️', n: 'Champ solaire', met: 1, d: '+4 ⚡/s au soleil (moins la nuit et loin d\'Hélios).', conn: false },
    fission: { ic: '☢️', n: 'Réacteur à fission', met: 4, d: '+10 ⚡/s jour et nuit. À placer à l\'écart des habitats.', conn: false },
    pad: { ic: '🛬', n: 'Aire d\'atterrissage', met: 2, d: 'Cible pour le pilote auto (« Se poser sur l\'aire »). Sur la ligne centrale, tu te poses pile dessus.', conn: false },
    garage: { ic: '🚙', n: 'Garage à rovers', met: 2, d: 'Recharge les rovers à moins de 400 m.', conn: true },
    radio: { ic: '📡', n: 'Tour radio', met: 1.5, d: 'Radioastronomie : +0,4 🔬 par jour.', conn: false },
    mine: { ic: '⛏', n: 'Foreuse de surface', met: 3, d: '+0,4 t de métaux 🔩 par jour dans le stock de la base.', conn: true },
    silo: { ic: '🛢', n: 'Silos', met: 1.5, d: '+10 t de stockage de métaux pour la base.', conn: true },
    parc: { ic: '🌳', n: 'Parc sous dôme', met: 2, d: 'Un coin de verdure : le moral de l\'équipage remonte.', conn: true },
    route: { ic: '▫️', n: 'Route', met: 0.2, d: 'Allée pavée entre les bâtiments.', conn: false },
    cata: { ic: '🎯', n: 'Catapulte électromagnétique', met: 8, d: 'Rail de 40 m qui envoie des capsules de cargo en orbite sans carburant. Mondes sans air épais seulement.', conn: false, len: 4 },
    terraf: { ic: '🌋', n: 'Usine de terraformation', met: 15, d: 'Rejette des gaz à effet de serre et réchauffe la planète, lentement (des années de jeu). Sur Rubra (qui a déjà un peu d\'air), ou sur Glacia et Névée où c\'est bien plus long : il faut d\'abord créer une atmosphère (aidez-vous de comètes dirigées). Plus il y en a (et plus leur niveau est haut), plus ça va vite.', conn: false },
    ascenseur: { ic: '🚡', n: 'Ascenseur spatial', met: 40, d: 'Un câble jusqu\'à l\'orbite : la cabine monte métaux et équipages vers une station sans fusée. Pas sur les mondes à atmosphère épaisse.', conn: true } };
  const pieceOf = k => INFRA[k] ? INFRA[k] : COLMODS[k] ? { ic: COLMODS[k].ic, n: COLMODS[k].name, met: COLMODS[k].met, d: COLMODS[k].desc, conn: true, mod: true } : null;
  const PIECE_KEYS = () => Object.keys(COLMODS).concat(Object.keys(INFRA));
  const cellsOf = it => { const p = pieceOf(it.k), L = (p && p.len) || 1, out = []; for (let s = 0; s < L; s++) out.push([it.i, it.j + s]); return out; };

  /* ---------- Données d'une base ---------- */
  function col(v) { try { colStats(v); } catch (e) { } return G.col && G.col[v.id]; }
  function ensureLayout(v) { const c = col(v); if (!c) return null; if (!c.layout) { c.layout = []; const want = []; for (const k in c.mods || {}) for (let n = 0; n < c.mods[k]; n++) want.push(k);
      let n = 0; for (let r = 1; r <= H && want.length; r++) for (let i = -r; i <= r && want.length; i++) for (let j = -r; j <= r && want.length; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; if (occupied(c, i, j) || (i === SHIP[0] && j === SHIP[1])) continue; c.layout.push({ k: want.shift(), i, j, r: (n++) % 4 }); } }
    c.met = c.met || 0; return c; }
  function occupied(c, i, j) { for (const it of c.layout || []) for (const [a, b] of cellsOf(it)) if (a === i && b === j) return it; return null; }
  const count = (c, k) => (c.layout || []).reduce((s, x) => s + (x.k === k && (!x.b1 || x.up) ? (x.lv || 1) : 0), 0), done = c => (c.layout || []).filter(x => !x.b1 || x.up).length;
  /* ---------- Qui construit ? équipage ×1 (ingénieur ×0,8), robots ×2,5 ---------- */
  function crewAt(v) { const ids = new Set(v.crew || []); for (const o of live()) if (o !== v && (o.kind === 'eva' || o.kind === 'ship') && o.landed !== false && o.body === v.body && (o.crew || []).length && Math.hypot(o.x - v.x, o.y - v.y) < 300) for (const id of o.crew) ids.add(id); return [...ids].map(id => G.crew.find(k => k.id === id)).filter(Boolean); }
  function botsOf(v, only) { let n = 0; forEachInst(v.parts, (p, d) => { if (d.builder && (!only || p.id === only)) n += p.n || 1; }); return n; }
  function builderInfo(v) { const crew = crewAt(v), bots = botsOf(v), eng = crew.filter(k => k.role === 'ingenieur').length;
    if (crew.length) return { who: 'crew', f: eng ? 0.8 : 1, slots: 1 + eng + bots, crew, bots, txt: '👷 Équipage sur place : vitesse normale' + (eng ? ' (ingénieur : −20 %)' : '') };
    if (bots) return { who: 'robot', f: 2.5, slots: bots, crew, bots, txt: '🤖 Robots seuls : 2,5× plus lent' };
    return null; }
  window.builderInfo = builderInfo; window.crewAt = crewAt;
  const metCap = c => 5 + 10 * count(c, 'silo');
  function payMet(v, c, met, eva) { met *= eva ? 0.8 : 1; if (sandbox()) return true; const st = Math.min(c.met || 0, met); let rest = met - st; const vm = Math.min(resTotal(v, 'MET'), rest);
    if (rest - vm <= 1e-6) { c.met -= st; if (vm > 0) resDraw(v, 'MET', vm); return true; }
    rest -= vm; if (usesFunds()) { const cost = Math.round(rest * 60000); if (G.funds < cost) { toast('Il manque ' + fx(rest, 1) + ' t de métaux (ou ' + money(cost) + ' pour une livraison).'); return false; } G.funds -= cost; }
    else { const cost = Math.ceil(rest * 12); if (G.science < cost) { toast('Il manque ' + fx(rest, 1) + ' t de métaux (ou ' + cost + ' 🔬).'); return false; } G.science -= cost; }
    c.met -= st; if (vm > 0) resDraw(v, 'MET', vm); return true; }
  function rates(v, c) { const sun = Math.max(0, Math.min(2, sunFactor(v) || 0)); return { ec: 4 * count(c, 'solaire') * sun + 10 * count(c, 'fission'), ecDay: 4 * count(c, 'solaire') + 10 * count(c, 'fission'), met: 0.4 * count(c, 'mine'), sci: 0.4 * count(c, 'radio') }; }

  /* ---------- Production des bases ---------- */
  setInterval(() => { try { const t = U().t; for (const id in G.col || {}) { const v = vById(+id), c = G.col[id]; if (!v || v.dead || !v.landed || !c.layout) continue; for (const it of c.layout) if (it.b1) { if (t >= it.b1) { const p = pieceOf(it.k), upg = !!it.up; delete it.b0; delete it.b1; delete it.q; if (upg) { it.lv = (it.lv || 1) + 1; delete it.up; } if (p.mod) c.mods[it.k] = (c.mods[it.k] || 0) + 1; const who = it.who === 'robot' ? '🤖' : '👷'; if (it.who === 'robot') c.roboN = (c.roboN || 0) + 1; delete it.who;
          logEvent(who + ' ' + v.name + ' : ' + p.n + (upg ? ' amélioré (niveau ' + it.lv + ')' : ' terminé')); note(who + ' <b>' + esc(p.n) + '</b> ' + (upg ? 'passe au niveau ' + it.lv : 'terminé') + ' à ' + esc(v.name) + ' (' + esc(BODIES[v.body].name) + ').'); if (done(c) >= 5) completeMission('base5'); if (done(c) >= 20) completeMission('base20'); save(); }
        else { const q = Math.max(0, Math.min(3, Math.floor((t - it.b0) / (it.b1 - it.b0) * 4))); if (t >= it.b0 && it.q !== q) it.q = q; } }
      const dd = Math.min(10, Math.max(0, (t - (c.lt || t)) / DAY)); c.lt = t; if (!dd) continue;
      const R = rates(v, c); if (R.ec > 0) resAdd(v, 'EC', R.ec * dd * DAY); if (window.LOGI) { try { LOGI.tick(v, c, dd, R); } catch (e) { console.error(e); } } else if (R.met) c.met = Math.min(metCap(c), (c.met || 0) + R.met * dd); if (R.sci && usesScience()) G.science += R.sci * dd;
      if (count(c, 'parc')) for (const cid of v.crew || []) { const k = G.crew.find(x => x.id === cid); if (k) k.mor = Math.min(100, (k.mor ?? 70) + 1.2 * dd * count(c, 'parc')); }
      if (count(c, 'garage')) for (const o of live()) if (o !== v && o.landed && o.body === v.body && o.kind === 'ship' && Math.hypot(o.x - v.x, o.y - v.y) < 400) resAdd(o, 'EC', 30 * dd * DAY);
      if (R.ecDay >= 20) completeMission('powerBase');
      if (c.cataAuto && t >= (c.cataAuto.next || 0)) { c.cataAuto.next = t + 10 * DAY; const to = vById(c.cataAuto.to); if (to && !to.dead && !to.landed && to.body === v.body) cataFire(v, c, c.cataAuto.res, c.cataAuto.amt, to, true); } } } catch (e) { } }, 3000);

  /* ---------- Rendu 3D : bâtiments, fondations, couloirs ---------- */
  window.colMeshLayout = function (c, seed) {
    const g = new THREE.Group(), mats = {}, M = (col, o) => { const k = col + JSON.stringify(o || {}); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.6, metalness: 0.2 }, o || {}))); };
    const E = (col, ei) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: ei || 1, roughness: 0.4 });
    const mesh = (geo, m, x, y, z, par) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true; (par || g).add(o); return o; };
    const W = M(0xdfe6ee), S = M(0xb9c2ce, { metalness: 0.45, roughness: 0.35 }), D = M(0x3a414c), GL = new THREE.MeshStandardMaterial({ color: 0x9fe8c0, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1, emissive: 0x1d6b33, emissiveIntensity: 0.4 });
    // hauteur réelle du sol sous chaque case (le groupe est posé 40 m à côté du vaisseau, x local = vers le vaisseau)
    const hv = vById(seed), hB = hv && BODIES[hv.body], hth = hv ? Math.atan2(hv.y, hv.x) : 0, hsr = hB ? surfaceAt(hB, hth, hv.pl).r : 0, hc = {};
    const hAt = x => { if (!hB) return 0; const k = Math.round(x); if (hc[k] != null) return hc[k]; const d = 40 - x; return hc[k] = surfaceAt(hB, hth + d / hB.R, hv.pl).r - hsr - d * d / (2 * hB.R); };
    const node = it => new THREE.Vector3(it.i * CELL, hAt(it.i * CELL), it.j * CELL), B = {
      hab: p => { mesh(new THREE.SphereGeometry(4.4, 22, 11, 0, TAU, 0, Math.PI / 2), W, 0, 0, 0, p); mesh(new THREE.CylinderGeometry(4.45, 4.45, 0.5, 22), E(0xffc46b, 0.9), 0, 1.1, 0, p); mesh(new THREE.BoxGeometry(1.6, 2.2, 1.2), D, 0, 1.1, 4.2, p); },
      serre: p => { mesh(new THREE.SphereGeometry(4.3, 18, 9, 0, TAU, 0, Math.PI / 2), GL, 0, 0, 0, p); for (let n = 0; n < 7; n++) mesh(new THREE.ConeGeometry(0.5, 1.6, 6), M(0x3fa35a), Math.cos(n * 2.4) * 2.2, 0.8, Math.sin(n * 2.4) * 2.2, p); },
      o2: p => { for (const x of [-1.8, 1.8]) mesh(new THREE.CylinderGeometry(1.4, 1.4, 6, 14), S, x, 3, 0, p); mesh(new THREE.CylinderGeometry(0.25, 0.25, 3.6, 6), D, 0, 4.5, 0, p).rotation.z = Math.PI / 2; mesh(new THREE.SphereGeometry(0.35, 8, 6), E(0x6fc4ff, 1.2), 0, 6.4, 0, p); },
      atelier: p => { mesh(new THREE.BoxGeometry(8, 4, 7), M(0x8a95a5), 0, 2, 0, p); mesh(new THREE.BoxGeometry(3, 3, 0.2), D, 0, 1.5, 3.55, p); mesh(new THREE.CylinderGeometry(0.4, 0.4, 2, 8), D, 2.5, 5, -1.5, p); mesh(new THREE.BoxGeometry(8.2, 0.3, 0.3), E(0xffb347, 0.8), 0, 4.1, 3.5, p); },
      labo: p => { mesh(new THREE.CylinderGeometry(3.4, 3.4, 4.4, 18), W, 0, 2.2, 0, p); mesh(new THREE.CylinderGeometry(3.45, 3.45, 0.5, 18), E(0x5ab0ff, 0.7), 0, 3.4, 0, p); const d = mesh(new THREE.SphereGeometry(1.2, 12, 6, 0, TAU, 0, Math.PI / 2), S, 1.6, 5.2, 0, p); d.rotation.x = -0.7; },
      solaire: p => { for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) { mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 6), D, x, 0.8, z, p); const pn = mesh(new THREE.BoxGeometry(4.2, 0.1, 3.4), M(0x1b2a4e, { metalness: 0.6, roughness: 0.25, emissive: 0x0a1630, emissiveIntensity: 0.3 }), x, 1.7, z, p); pn.rotation.x = -0.5; } },
      fission: p => { mesh(new THREE.CylinderGeometry(2.6, 2.8, 5, 18), W, 0, 2.5, 0, p); mesh(new THREE.SphereGeometry(2.6, 18, 8, 0, TAU, 0, Math.PI / 2), W, 0, 5, 0, p); mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.6, 18), M(0xf2c230), 0, 1.4, 0, p); for (let n = 0; n < 4; n++) { const a = n * Math.PI / 2, f = mesh(new THREE.BoxGeometry(0.15, 3.5, 3), W, Math.cos(a) * 4, 2.2, Math.sin(a) * 4, p); f.rotation.y = -a; } },
      pad: p => { mesh(new THREE.CylinderGeometry(4.8, 5, 0.35, 32), M(0x2e3238, { roughness: 0.9 }), 0, 0.17, 0, p); mesh(new THREE.TorusGeometry(4.1, 0.12, 6, 40), M(0xf2f4f7), 0, 0.37, 0, p).rotation.x = Math.PI / 2; for (const [w, d, x] of [[0.5, 3.6, -1.2], [0.5, 3.6, 1.2], [2.4, 0.5, 0]]) mesh(new THREE.BoxGeometry(w, 0.05, d), M(0xf2c230), x, 0.38, 0, p); for (let n = 0; n < 8; n++) { const a = n / 8 * TAU; mesh(new THREE.SphereGeometry(0.22, 8, 6), E(0x7fffb0, 1.6), Math.cos(a) * 4.6, 0.45, Math.sin(a) * 4.6, p); } },
      garage: p => { const h = mesh(new THREE.CylinderGeometry(3.6, 3.6, 8, 18, 1, false, Math.PI / 2, Math.PI), M(0xc9d2de, { side: THREE.DoubleSide }), 0, 0, 0, p); h.rotation.x = Math.PI / 2; mesh(new THREE.BoxGeometry(5, 3, 0.2), D, 0, 1.5, 4, p); mesh(new THREE.BoxGeometry(5.2, 0.25, 0.25), E(0xffd27a, 1), 0, 3.2, 4.05, p); },
      radio: p => { for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = mesh(new THREE.CylinderGeometry(0.1, 0.14, 14, 5), S, x * 0.8, 7, z * 0.8, p); l.rotation.z = -x * 0.06; l.rotation.x = z * 0.06; } for (let y = 2; y < 14; y += 2.5) mesh(new THREE.BoxGeometry(1.8 - y * 0.06, 0.08, 1.8 - y * 0.06), S, 0, y, 0, p); const d = mesh(new THREE.SphereGeometry(1.8, 14, 7, 0, TAU, 0, Math.PI / 2.6), W, 0, 14.4, 0.5, p); d.rotation.x = -1.1; mesh(new THREE.SphereGeometry(0.25, 8, 6), E(0xff3030, 2), 0, 15.8, 0, p); },
      mine: p => { for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { const l = mesh(new THREE.CylinderGeometry(0.15, 0.2, 10.5, 5), M(0xc9862e), x * 0.55, 5, z * 0.55, p); l.rotation.z = -x * 0.11; l.rotation.x = z * 0.11; } mesh(new THREE.CylinderGeometry(0.4, 0.4, 7, 8), D, 0, 3.5, 0, p); mesh(new THREE.ConeGeometry(2.2, 2, 10), M(0x6a5040, { roughness: 1 }), 3, 1, 2.5, p); mesh(new THREE.BoxGeometry(4, 0.3, 0.8), D, 1.5, 1.8, 1.2, p).rotation.y = -0.7; },
      silo: p => { for (const x of [-2, 2]) { mesh(new THREE.CylinderGeometry(1.8, 1.8, 7, 16), S, x, 3.5, 0, p); mesh(new THREE.SphereGeometry(1.8, 16, 8, 0, TAU, 0, Math.PI / 2), S, x, 7, 0, p); } },
      parc: p => { mesh(new THREE.SphereGeometry(4.5, 20, 10, 0, TAU, 0, Math.PI / 2), GL, 0, 0, 0, p); mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.15, 20), M(0x4f9a4a, { roughness: 1 }), 0, 0.1, 0, p); for (let n = 0; n < 5; n++) { const x = Math.cos(n * 1.3) * 2.3, z = Math.sin(n * 1.3) * 2.3; mesh(new THREE.CylinderGeometry(0.12, 0.15, 1, 5), M(0x6b4a2e), x, 0.6, z, p); mesh(new THREE.ConeGeometry(0.9, 2.2, 7), M(0x2f8a45), x, 2.1, z, p); } },
      route: p => { mesh(new THREE.BoxGeometry(10, 0.12, 10), M(0x55595f, { roughness: 1 }), 0, 0.06, 0, p); mesh(new THREE.BoxGeometry(0.3, 0.13, 6), M(0xe6e6e6), 0, 0.07, 0, p); },
      ascenseur: p => { for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) mesh(new THREE.CylinderGeometry(0.35, 0.6, 16, 6), S, x, 8, z, p); mesh(new THREE.BoxGeometry(7.4, 1, 7.4), D, 0, 16.2, 0, p); mesh(new THREE.CylinderGeometry(4.6, 5, 1.2, 20), W, 0, 0.6, 0, p);
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 6000, 5), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.55 })); cab.position.y = 3016; p.add(cab);
        const cabin = mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.6, 12), E(0xffc46b, 0.7), 0, 18, 0, p); cabin.userData.liftCab = true; g.userData.liftCab = cabin; },
      cata: p => { for (const x of [-1.4, 1.4]) mesh(new THREE.BoxGeometry(0.4, 0.5, 40), S, x, 1.3, 15, p); mesh(new THREE.BoxGeometry(3.6, 0.6, 40), D, 0, 0.5, 15, p); for (let n = 0; n < 9; n++) mesh(new THREE.TorusGeometry(2.2, 0.28, 8, 20), E(0x46d0ff, 1.3), 0, 1.8, n * 4.6, p);
        const ramp = mesh(new THREE.BoxGeometry(3.6, 0.6, 9), D, 0, 3.4, 37.5, p); ramp.rotation.x = -0.55; mesh(new THREE.BoxGeometry(3, 2.4, 3), M(0x8a95a5), 4, 1.2, 0, p); mesh(new THREE.BoxGeometry(1.2, 0.8, 1.2), E(0x46d0ff, 0.9), 4, 2.8, 0, p); } };
    const gen = p => { mesh(new THREE.BoxGeometry(7, 3.5, 7), M(0xb8c0cc), 0, 1.75, 0, p); };
    for (const it of c.layout) { const p = new THREE.Group(); p.position.copy(node(it)); p.rotation.y = (it.r || 0) * Math.PI / 2 * (it.k === 'cata' ? 0 : 1); g.add(p);
      if (it.k !== 'route' && it.k !== 'cata' && it.k !== 'pad') mesh(new THREE.CylinderGeometry(4.9, 5.2, 3.2, 20), M(0x6d727a, { roughness: 1 }), 0, -1.5, 0, p);
      if (it.b1) { const bg = new THREE.Group(), pr = it.q == null ? 0 : (it.q + 1) / 4.5; p.add(bg); (B[it.k] || gen)(bg); bg.scale.y = Math.max(0.06, pr); bg.visible = pr > 0;
        const SC = M(0xf2a33a, { metalness: 0.3 }), hx = it.k === 'cata' ? 2.6 : 4.6, hz = it.k === 'cata' ? 20 : 4.6, oz = it.k === 'cata' ? 15 : 0, Lx = hx;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.BoxGeometry(0.18, 7.5, 0.18), SC, sx * hx, 3.75, oz + sz * hz, p);
        for (const y of [2.5, 5, 7.4]) for (const [w, d, x, z] of [[hx * 2, 0.12, 0, oz - hz], [hx * 2, 0.12, 0, oz + hz], [0.12, hz * 2, -hx, oz], [0.12, hz * 2, hx, oz]]) mesh(new THREE.BoxGeometry(w, 0.12, d), SC, x, y, z, p);
        const crane = mesh(new THREE.BoxGeometry(0.3, 11, 0.3), M(0xf2c230), Lx + 1.2, 5.5, oz, p); void crane; mesh(new THREE.BoxGeometry(9, 0.35, 0.35), M(0xf2c230), Lx - 2.5, 11, oz, p);
        mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff5020, emissive: 0xff3010, emissiveIntensity: 2 }), Lx + 1.2, 11.3, oz, p); }
      else (B[it.k] || gen)(p); }
    // robots Atlas déployés : ils marchent de chantier en chantier
    const nb = hv ? Math.min(6, botsOf(hv, 'atlasBot')) : 0; if (nb) { const sites = (c.layout.filter(it => it.b1).length ? c.layout.filter(it => it.b1) : c.layout).map(it => node(it)); if (!sites.length) sites.push(new THREE.Vector3(SHIP[0] * CELL, hAt(SHIP[0] * CELL), 0));
      for (let n = 0; n < nb; n++) { const bot = new THREE.Group(), BM = M(0xc4cad4, { metalness: 0.4 }), DM = M(0x30343a); mesh(new THREE.BoxGeometry(1.4, 0.5, 1), BM, 0, 1.1, 0, bot); mesh(new THREE.BoxGeometry(1.3, 0.1, 0.9), M(0xff8a2a), 0, 1.4, 0, bot); mesh(new THREE.BoxGeometry(0.3, 0.25, 0.2), DM, 0.6, 1.9, 0, bot); mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), DM, 0.5, 1.6, 0, bot);
        const legs = []; for (let l = 0; l < 6; l++) { const lg = mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1), DM, (l % 3 - 1) * 0.5, 0.55, (l < 3 ? 1 : -1) * 0.7, bot); lg.rotation.x = (l < 3 ? 1 : -1) * 0.35; legs.push(lg); }
        bot.userData = { legs, sites, k: n, ph: n * 1.7 + seed, hAt }; bot.scale.setScalar(1.5); g.add(bot); BOTS.add(bot); } }
    // la population habite de petits modules autour des habitats
    let pop = Math.min(24, c.pop || 0); for (let r = 1; r <= H && pop > 0; r++) for (let i = -r; i <= r && pop > 0; i++) for (let j = -r; j <= r && pop > 0; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r || occupied(c, i, j) || (i === SHIP[0] && j === SHIP[1])) continue;
      if (!(c.layout || []).some(it => it.k === 'hab' && Math.abs(it.i - i) <= 1 && Math.abs(it.j - j) <= 1)) continue; for (let q = 0; q < Math.min(pop, 3); q++) { mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), M(0xd8c9b0, { emissive: 0xffd27a, emissiveIntensity: 0.35 }), i * CELL + (q - 1) * 3, 1.1 + hAt(i * CELL), j * CELL + (q % 2) * 2.5); } pop -= 3; }
    // couloirs pressurisés : arbre couvrant minimal entre les bâtiments habitables et le vaisseau
    const nodes = (c.layout || []).filter(it => (pieceOf(it.k) || {}).conn).map(it => node(it)); nodes.push(new THREE.Vector3(SHIP[0] * CELL, hAt(SHIP[0] * CELL), SHIP[1] * CELL));
    if (nodes.length > 1) { const inT = [0], left = nodes.map((_, i) => i).slice(1), tubeM = M(0xe9edf2, { metalness: 0.3, roughness: 0.35 }), ringM = M(0x9aa4b2);
      while (left.length) { let best = null; for (const a of inT) for (const b of left) { const d = nodes[a].distanceTo(nodes[b]); if (!best || d < best.d) best = { a, b, d }; } inT.push(best.b); left.splice(left.indexOf(best.b), 1); if (best.d > 46) continue;
        const A = nodes[best.a], Bv = nodes[best.b], mid = A.clone().add(Bv).multiplyScalar(0.5), L = Math.max(0.5, best.d - 8), tb = mesh(new THREE.CylinderGeometry(1.05, 1.05, L, 12), tubeM, mid.x, 1.4 + mid.y, mid.z); tb.rotation.z = Math.PI / 2; tb.rotation.y = -Math.atan2(Bv.z - A.z, Bv.x - A.x); tb.rotation.order = 'YZX';
        for (let s = -1; s <= 1; s += 2) { const rg = mesh(new THREE.TorusGeometry(1.1, 0.12, 6, 14), ringM, 0, 0, 0); const dir = Bv.clone().sub(A).normalize(); rg.position.copy(mid).addScaledVector(dir, s * L * 0.3); rg.position.y += 1.4; rg.lookAt(rg.position.clone().add(dir)); } } }
    // lampadaires entre les bâtiments
    const occupiedXZ = (x, z) => !!occupied(c, Math.round(x / CELL), Math.round(z / CELL));
    for (let n = 0; n < Math.min(14, 4 + c.layout.length); n++) { const a = n * 2.399 + seed, d = 22 + (n % 4) * 12, lx = Math.cos(a) * d, lz = Math.sin(a) * d, ly = hAt(lx); if (occupiedXZ(lx, lz)) continue; mesh(new THREE.CylinderGeometry(0.15, 0.2, 5, 6), D, lx, 2.5 + ly, lz); mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffd08a, emissiveIntensity: 0.9 }), lx, 5.2 + ly, lz); }
    g.traverse(o => { if (o.material && o.material.emissiveIntensity) o.material.userData.e0 = o.material.emissiveIntensity; });
    const lamp = new THREE.PointLight(0xffd9a0, 1.2, 140, 2); lamp.position.y = 14; g.add(lamp); g.userData.lamp = lamp; g.userData.hAt = hAt; g.userData.lay = c.layout; return g; };


  /* ---------- v41 : API commune de construction (plan 2D, chantier 3D, sortie) ---------- */
  const NOUP = { route: 1, cata: 1, ascenseur: 1, pad: 1 }, LVMAX = 3, TFOK = { rubra: 1, glacia: 1, nevee: 1 };
  const terrOf = c => (c.terr = c.terr || []), isTerr = (c, i, j) => terrOf(c).includes(i + ',' + j);
  function siteTime(v, c, met, BI, opt, it) { let f = BI.f; if (it && isTerr(c, it.i, it.j)) f *= 0.75; return Math.max(0.1, met * (opt.eva ? 0.8 : 1)) * DAY * f; }
  function schedule(v, c, it, met, opt, BI) { const t = U().t, pend = c.layout.filter(x => x.b1 && x !== it).map(x => x.b1).sort((a, b) => a - b), dl = BI.who === 'robot' && window.sigDelay ? sigDelay(v) : 0;
    const start = Math.max(t + dl, pend.length >= BI.slots ? pend[pend.length - BI.slots] : t), dur = siteTime(v, c, met, BI, opt, it); it.b0 = start; it.b1 = start + dur; it.who = BI.who; return { start, dur, dl }; }
  function canOrder(v) { const BI = builderInfo(v); if (!BI && !sandbox()) { toast('Personne pour construire : il faut un équipage sur place, ou un bras constructeur Dédale / un robot Atlas sur le vaisseau.'); return null; }
    if (BI && BI.who === 'robot' && !sandbox() && window.roboLink && !roboLink(v)) { toast('📡 Pas de liaison avec ' + v.name + ' : les robots ne reçoivent plus de nouveaux ordres (le chantier en cours continue).'); return null; } return BI || { who: 'crew', f: 1, slots: 99 }; }
  function freeCells(c, it) { for (const [a, q] of cellsOf(it)) if (Math.abs(a) > H || Math.abs(q) > H || occupied(c, a, q) || (a === SHIP[0] && q === SHIP[1])) return false; return true; }
  function placeOk(v, k, i, j) { const c = ensureLayout(v), b = BODIES[v.body], p = pieceOf(k); if (!c || !p) return { ok: false, why: 'Pièce inconnue.' };
    const airless = !b.atmo || b.rho0 < 0.1; if ((k === 'cata' || k === 'ascenseur') && !airless) return { ok: false, why: 'Impossible sous une atmosphère épaisse.' };
    if (k === 'terraf' && !TFOK[v.body]) return { ok: false, why: 'La terraformation ne marche que sur Rubra, Glacia et Névée.' };
    if (!freeCells(c, { k, i, j })) return { ok: false, why: 'Place occupée ou hors du terrain.' }; return { ok: true }; }
  function place(v, k, i, j, r, opt) { opt = opt || {}; const c = ensureLayout(v), p = pieceOf(k), chk = placeOk(v, k, i, j); if (!chk.ok) { toast(chk.why); return false; }
    const BI = canOrder(v); if (!BI) return false; if (!payMet(v, c, p.met, opt.eva)) return false; const it = { k, i, j, r: r || 0, lv: 1 }; c.layout.push(it);
    if (sandbox() || !builderInfo(v)) { if (p.mod) c.mods[k] = (c.mods[k] || 0) + 1; }
    else { const S = schedule(v, c, it, p.met, opt, BI); toast((BI.who === 'robot' ? '🤖 ' : '👷 ') + p.n + ' : chantier de ' + fmtT(S.dur) + (S.start > U().t + 1 ? ', démarre dans ' + fmtT(S.start - U().t) + (S.dl > 1 ? ' (📡 délai du signal ' + fmtT(S.dl) + ')' : '') : '') + '.'); }
    if (opt.eva) for (const id of (activeV() || {}).crew || []) { const kk = G.crew.find(q => q.id === id); if (kk) kk.xp = (kk.xp || 0) + 1; }
    if (done(c) >= 5) completeMission('base5'); if (done(c) >= 20) completeMission('base20'); (G.stats = G.stats || {}).built = ((G.stats || {}).built || 0) + 1;
    logEvent('🏗 ' + v.name + ' : ' + p.n + (it.b1 ? ' en chantier' : ' construit')); try { Hap.tick(12); Snd.clack(); } catch (e) { } save(); return it; }
  function removeIt(v, at) { const c = ensureLayout(v), p = pieceOf(at.k); c.layout.splice(c.layout.indexOf(at), 1); c.links = (c.links || []).filter(L => !((L[0] === at.i && L[1] === at.j) || (L[2] === at.i && L[3] === at.j)));
    if (at.b1 && !at.up) { c.met = Math.min(metCap(c) + p.met, (c.met || 0) + p.met); save(); return; } const lv = at.lv || 1; if (p.mod && c.mods[at.k] > 0) c.mods[at.k] = Math.max(0, c.mods[at.k] - (lv - (at.up ? 0 : 0))); c.met = Math.min(metCap(c), (c.met || 0) + p.met * 0.5 * lv); logEvent('🗑 ' + v.name + ' : ' + p.n + ' démonté'); save(); }
  function upCost(it) { const p = pieceOf(it.k); return p.met * 0.75 * ((it.lv || 1) + 1); }
  function upgrade(v, it, opt) { opt = opt || {}; const c = ensureLayout(v), p = pieceOf(it.k); if (NOUP[it.k]) { toast('Cette pièce n\'a pas de niveaux.'); return false; } if ((it.lv || 1) >= LVMAX) { toast('Déjà au niveau maximal.'); return false; } if (it.b1) { toast('Un chantier est déjà en cours ici.'); return false; }
    const BI = canOrder(v); if (!BI) return false; const met = upCost(it); if (!payMet(v, c, met, opt.eva)) return false;
    if (sandbox() || !builderInfo(v)) { it.lv = (it.lv || 1) + 1; if (p.mod) c.mods[it.k] = (c.mods[it.k] || 0) + 1; toast('⬆ ' + p.n + ' : niveau ' + it.lv + '.'); }
    else { it.up = true; const S = schedule(v, c, it, met, opt, BI); toast('⬆ ' + p.n + ' → niveau ' + ((it.lv || 1) + 1) + ' : chantier de ' + fmtT(S.dur) + '.'); }
    logEvent('⬆ ' + v.name + ' : ' + p.n + ' en amélioration'); try { Hap.tick(12); Snd.clack(); } catch (e) { } save(); return true; }
  function terrace(v, i, j, opt) { const c = ensureLayout(v); if (Math.abs(i) > H || Math.abs(j) > H || (i === SHIP[0] && j === SHIP[1])) return false; const key = i + ',' + j, T = terrOf(c);
    if (T.includes(key)) { T.splice(T.indexOf(key), 1); save(); return true; } if (!canOrder(v)) return false; if (!payMet(v, c, 0.3, opt && opt.eva)) return false; T.push(key); save(); return true; }
  function link(v, a, b2, opt) { const c = ensureLayout(v); c.links = c.links || []; const same = L => (L[0] === a.i && L[1] === a.j && L[2] === b2.i && L[3] === b2.j) || (L[2] === a.i && L[3] === a.j && L[0] === b2.i && L[1] === b2.j);
    const ex = c.links.find(same); if (ex) { c.links.splice(c.links.indexOf(ex), 1); save(); toast('🔗 Couloir retiré.'); return true; } const d = Math.hypot(a.i - b2.i, a.j - b2.j) * CELL; if (d > 60) { toast('Trop loin : un couloir fait au plus 60 m.'); return false; }
    if (!canOrder(v)) return false; const met = Math.max(0.3, d / 10 * 0.3); if (!payMet(v, c, met, opt && opt.eva)) return false; c.links.push([a.i, a.j, b2.i, b2.j]); save(); toast('🔗 Couloir pressurisé tracé (' + fx(d) + ' m).'); return true; }
  window.BASE = { CELL, SHIP, H, N, INFRA, NOUP, LVMAX, TFOK, pieceOf, cellsOf, occupied, count, done, rates: (v, c) => rates(v, c), metCap, payMet, builderInfo, ensureLayout, PIECE_KEYS, place, placeOk, removeIt, upgrade, upCost, terrace, isTerr, link, canOrder };

  /* ---------- Éditeur de plan ---------- */
  let tool = 'hab';
  window.openBasePlan = function (v, opt) { opt = opt || {}; const c = ensureLayout(v); if (!c) { toast('Ce vaisseau ne peut pas devenir une base (il faut un équipage ou un module d\'habitat posé sur un autre monde).'); return; }
    const b = BODIES[v.body], R = rates(v, c), airless = !b.atmo || b.rho0 < 0.1, keys = PIECE_KEYS(), cs = 25;
    const pal = keys.map(k => { const p = pieceOf(k), dis = (k === 'cata' || k === 'ascenseur') && !airless; return `<button data-pk="${k}" class="${tool === k ? 'btn-accent' : ''}" ${dis ? 'disabled' : ''} title="${esc(p.d)}" style="padding:4px 7px;font-size:12px;margin:2px">${p.ic} ${esc(p.n)}<small style="display:block;opacity:.7">${fx(p.met * (opt.eva ? 0.8 : 1), 1)} t</small></button>`; }).join('') + `<button data-pk="del" class="${tool === 'del' ? 'btn-accent' : ''}" style="padding:4px 7px;font-size:12px;margin:2px">🗑 Retirer<small style="display:block;opacity:.7">rend 50 %</small></button><button data-pk="rot" class="${tool === 'rot' ? 'btn-accent' : ''}" style="padding:4px 7px;font-size:12px;margin:2px">🔄 Tourner<small style="display:block;opacity:.7">gratuit</small></button><button data-pk="up" class="${tool === 'up' ? 'btn-accent' : ''}" style="padding:4px 7px;font-size:12px;margin:2px">⬆ Améliorer<small style="display:block;opacity:.7">niveau 2 et 3</small></button>`;
    const P = pieceOf(tool);
    const h = `<p class="muted" style="font-size:12px;margin:0 0 6px">${opt.eva ? '🧑‍🚀 Construction sur place : −20 % de métaux. ' : ''}Choisis une pièce puis touche une case. Les bâtiments habitables se relient tout seuls par des couloirs pressurisés. La ligne centrale (en surbrillance) est l'axe de vol : une aire d'atterrissage placée dessus guide le pilote auto pile au centre.</p>
      <canvas id="bpC" width="${N * cs}" height="${N * cs}" style="width:100%;max-width:${N * cs * 1.4}px;display:block;margin:auto;border-radius:10px;touch-action:none;background:#111"></canvas>
      <div class="mono" style="font-size:12px;margin:6px 0">🔩 Stock ${fx(c.met, 1)}/${metCap(c)} t${resTotal(v, 'MET') > 0.01 ? ' (+ ' + fx(resTotal(v, 'MET'), 1) + ' t à bord)' : ''} · ⚡ ${fx(R.ec, 1)}/s maintenant (${fx(R.ecDay)}/s au soleil) · ⛏ ${fx(R.met, 1)} t/j · 🔬 ${fx(R.sci, 1)}/j · 🏗 ${c.layout.length} bâtiment(s)</div>
      <div style="font-size:12px;margin:2px 0;color:#9fe0ff">${(() => { const BI = builderInfo(v); return BI ? BI.txt + ' · ' + BI.slots + ' chantier(s) en parallèle' : '⛔ Ni équipage ni robot constructeur : ajoute un bras Dédale ou un robot Atlas.'; })()}</div>${c.layout.filter(x => x.b1).sort((a, b) => a.b1 - b.b1).map(x => `<div style="font-size:12px">🚧 ${pieceOf(x.k).ic} ${esc(pieceOf(x.k).n)} — ${U().t < x.b0 ? 'démarre dans ' + fmtT(x.b0 - U().t) : 'prêt dans ' + fmtT(x.b1 - U().t)} ${x.who === 'robot' ? '🤖' : '👷'}</div>`).join('')}
      <div id="bpTool" style="font-size:12px;margin:4px 0;color:#ffd24a">${tool === 'del' ? '🗑 Touche un bâtiment pour le retirer.' : tool === 'rot' ? '🔄 Touche un bâtiment pour le tourner.' : tool === 'up' ? '⬆ Touche un bâtiment pour le faire passer au niveau suivant (plus de production, nouveau modèle).' : P ? P.ic + ' <b>' + esc(P.n) + '</b> — ' + esc(P.d) : ''}</div>
      <div style="display:flex;flex-wrap:wrap">${pal}</div>${window.chantier3D && screen === 'flight' && activeV() && (activeV() === v || Math.hypot(activeV().x - v.x, activeV().y - v.y) < 300) ? '<button id="bp3D" class="btn-accent" style="width:100%;margin-top:8px">🏗 Chantier 3D sur place</button>' : ''}${count(c, 'cata') ? '<button id="bpCata" class="btn-cyan" style="width:100%;margin-top:8px">🎯 Utiliser la catapulte</button>' : ''}`;
    sheet('🏗 Plan de ' + esc(v.name) + ' · ' + esc(b.name), h, B => { const cv = B.querySelector('#bpC'), x = cv.getContext('2d'), bc = b.col || [150, 150, 150];
      const draw = () => { x.fillStyle = `rgb(${bc[0] * 0.55 | 0},${bc[1] * 0.55 | 0},${bc[2] * 0.55 | 0})`; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = 'rgba(255,210,74,.12)'; x.fillRect(0, H * cs, cv.width, cs);
        x.strokeStyle = 'rgba(255,255,255,.08)'; for (let n = 0; n <= N; n++) { x.beginPath(); x.moveTo(n * cs, 0); x.lineTo(n * cs, N * cs); x.stroke(); x.beginPath(); x.moveTo(0, n * cs); x.lineTo(N * cs, n * cs); x.stroke(); }
        const cen = (i, j) => [(i + H) * cs + cs / 2, (j + H) * cs + cs / 2], conn = c.layout.filter(it => (pieceOf(it.k) || {}).conn).map(it => cen(it.i, it.j)); conn.push(cen(SHIP[0], SHIP[1]));
        if (conn.length > 1) { const inT = [0], left = conn.map((_, i) => i).slice(1); x.strokeStyle = '#e9edf2'; x.lineWidth = 4; while (left.length) { let be = null; for (const a of inT) for (const q of left) { const d = Math.hypot(conn[a][0] - conn[q][0], conn[a][1] - conn[q][1]); if (!be || d < be.d) be = { a, q, d }; } inT.push(be.q); left.splice(left.indexOf(be.q), 1); if (be.d > cs * 4.6) continue; x.beginPath(); x.moveTo(...conn[be.a]); x.lineTo(...conn[be.q]); x.stroke(); } x.lineWidth = 1; }
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = (cs * 0.66) + 'px sans-serif';
        for (const it of c.layout) { const p = pieceOf(it.k); if (!p) continue; if (it.k === 'cata') { x.fillStyle = 'rgba(70,208,255,.35)'; x.fillRect((it.i + H) * cs + 3, (it.j + H) * cs + 3, cs - 6, cs * 4 - 6); }
          else { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(...cen(it.i, it.j), cs * 0.45, 0, TAU); x.fill(); }
          if (it.b1) { const tt = U().t, f = Math.max(0, Math.min(1, (tt - it.b0) / (it.b1 - it.b0))); x.globalAlpha = 0.45; x.fillText(p.ic, ...cen(it.i, it.j)); x.globalAlpha = 1; x.strokeStyle = '#f2a33a'; x.lineWidth = 3; x.beginPath(); x.arc(...cen(it.i, it.j), cs * 0.44, -Math.PI / 2, -Math.PI / 2 + TAU * f); x.stroke(); x.lineWidth = 1; }
          else x.fillText(p.ic, ...cen(it.i, it.j)); if ((it.lv || 1) > 1) { x.save(); x.font = 'bold ' + (cs * 0.34) + 'px sans-serif'; x.fillStyle = '#ffd24a'; x.fillText('★'.repeat(it.lv - 1), cen(it.i, it.j)[0], cen(it.i, it.j)[1] + cs * 0.36); x.restore(); } }
        x.fillText('🚀', ...cen(SHIP[0], SHIP[1])); };
      draw();
      cv.onclick = ev => { const r = cv.getBoundingClientRect(), i = Math.floor((ev.clientX - r.left) / r.width * N) - H, j = Math.floor((ev.clientY - r.top) / r.height * N) - H; if (Math.abs(i) > H || Math.abs(j) > H) return; const at = occupied(c, i, j);
        if (tool === 'del') { if (!at) return; const p = pieceOf(at.k); c.layout.splice(c.layout.indexOf(at), 1); if (at.b1) { c.met = Math.min(metCap(c) + p.met, (c.met || 0) + p.met); save(); openBasePlan(v, opt); return; } if (p.mod && c.mods[at.k] > 0) c.mods[at.k]--; c.met = Math.min(metCap(c), (c.met || 0) + p.met * 0.5); logEvent('🗑 ' + v.name + ' : ' + p.n + ' démonté'); save(); openBasePlan(v, opt); return; }
        if (tool === 'rot') { if (at) { at.r = ((at.r || 0) + 1) % 4; save(); draw(); } return; }
        if (tool === 'up') { if (at) { upgrade(v, at, opt); openBasePlan(v, opt); } return; }
        if (!pieceOf(tool)) return; if (place(v, tool, i, j, 0, opt)) openBasePlan(v, opt); };
      B.querySelectorAll('[data-pk]').forEach(bt => bt.onclick = () => { tool = bt.dataset.pk; openBasePlan(v, opt); });
      const cb = B.querySelector('#bpCata'); if (cb) cb.onclick = () => openCatapult(v); const c3 = B.querySelector('#bp3D'); if (c3) c3.onclick = () => { closeSheet(); chantier3D(v, opt); }; }); };

  // Liste des bases + infrastructures de Terra
  window.openBases = function () { const bases = live().filter(v => v.landed && v.kind === 'ship' && v.body !== 'terra' && (G.col && G.col[v.id] || (() => { try { return colonyCand(v); } catch (e) { return false; } })()));
    let h = '<p class="muted" style="font-size:12px">Dessine tes bases case par case : habitats, serres, énergie, mines, aires d\'atterrissage, catapultes… Tout apparaît en 3D autour de ton vaisseau, relié par des couloirs.</p>';
    h += bases.length ? bases.map(v => { const c = G.col && G.col[v.id]; return `<div class="apg"><div class="grow"><b>${esc(v.name)}</b> · ${esc(BODIES[v.body].name)}<br><small class="muted">${c && c.layout ? c.layout.length + ' bâtiment(s) · 🔩 ' + fx(c.met || 0, 1) + ' t' : 'pas encore de plan'}${c ? ' · 👥 ' + (c.pop || 0) : ''}</small></div><button data-bp="${v.id}" class="btn-accent">🏗 Plan</button></div>`; }).join('') : '<div class="card"><p class="muted">Aucune base. Pose un vaisseau habité (3 places ou plus) ou un module d\'habitat sur un autre monde.</p></div>';
    h += `<div class="sec">♻ Infrastructures de Terra</div><div class="apg"><div class="grow">🚢 <b>Barge de récupération</b><br><small class="muted">Récupère aussi les étages sans jambes ni parachutes (filet géant, 55 %) et améliore les retours propulsés (95 %).</small></div>${G.barge ? '<span class="tag ok">En service</span>' : `<button id="bgBuy" class="btn-cyan">${usesFunds() ? money(500000) : 'Construire'}</button>`}</div>`;
    h += '<button id="bpFab" style="width:100%;margin-top:8px">🏭 Usines orbitales</button>';
    sheet('🏗 Bases et infrastructures', h, B => { B.querySelectorAll('[data-bp]').forEach(b => b.onclick = () => openBasePlan(vById(+b.dataset.bp)));
      const bg = B.querySelector('#bgBuy'); if (bg) bg.onclick = () => { if (usesFunds()) { if (G.funds < 500000) { toast('Fonds insuffisants.'); return; } G.funds -= 500000; } G.barge = U().t; logEvent('🚢 La barge de récupération entre en service'); save(); openBases(); };
      B.querySelector('#bpFab').onclick = () => openFactories(); }); };
  // la construction en sortie ouvre directement le plan, avec la remise « sur place »
  window.openEvaBuild = function (e) { const c = live().find(o => o !== e && o.landed && o.body === e.body && o.kind === 'ship' && Math.hypot(o.x - e.x, o.y - e.y) < 200 && (G.col && G.col[o.id] || (() => { try { return colonyCand(o); } catch (er) { return false; } })())); if (!c) { toast('Approche-toi à moins de 200 m d\'une base.'); return; } openBasePlan(c, { eva: true }); };

  /* ---------- Aires d'atterrissage : cibles du pilote auto ---------- */
  const _xo = window.apExtraOpts; window.apExtraOpts = function (v) { const out = _xo ? _xo(v) : []; try { for (const id in G.col || {}) { const b = vById(+id), c = G.col[id]; if (!b || b.dead || !b.landed || !c.layout) continue; const B = BODIES[b.body]; if (B.sys !== BODIES[v.body].sys) continue;
      c.layout.filter(it => it.k === 'pad').forEach((it, n) => { const th = Math.atan2(b.y, b.x) + (SHIP[0] * CELL - it.i * CELL) / B.R; out.push({ g: '🛬 Se poser sur une aire', label: b.name + ' · aire ' + (n + 1) + (it.j ? ' (à côté de l\'axe)' : ''), goal: { type: 'land', body: b.body, near: { body: b.body, th, name: 'aire de ' + b.name }, label: 'posé sur l\'aire de ' + b.name } }); }); } } catch (e) { } return out; };

  /* ---------- Catapulte électromagnétique ---------- */
  function containerFor(res, amt) { let best = null; for (const id in PARTS) { const d = PARTS[id]; if (!d.r || !(d.r[res] > 0) || d.radial || d.cat === 'cmd') continue; const sc = (d.r[res] >= amt ? 0 : 100) + d.m; if (!best || sc < best.sc) best = { id, sc }; } return best && best.id; }
  function cataFire(v, c, res, amt, to, auto) { const b = BODIES[v.body]; if (resTotal(v, 'EC') < 100 && !sandbox()) { if (!auto) toast('La catapulte a besoin de 100 ⚡ (ajoute des champs solaires ou un réacteur).'); return false; }
    const have = res === 'MET' ? (c.met || 0) + resTotal(v, 'MET') : resTotal(v, res); amt = Math.min(amt, have); if (amt < 0.05) { if (!auto) toast('Pas assez de ' + res + ' dans la base.'); return false; }
    if (res === 'MET') { const a = Math.min(c.met || 0, amt); c.met -= a; if (amt - a > 0) resDraw(v, 'MET', amt - a); } else resDraw(v, res, amt); if (!sandbox()) resDraw(v, 'EC', 100);
    let msg; if (to) { const free = Math.max(0, resCap(to, res) - resTotal(to, res)), put = Math.min(free, amt); resAdd(to, res, put); msg = '🎯 Capsule de ' + fx(put, 1) + ' t (' + res + ') livrée à ' + to.name + (put < amt - 0.01 ? ' (le reste est perdu : soutes pleines)' : ''); }
    else { const pid = containerFor(res, amt); if (!pid) { toast('Aucun conteneur pour cette ressource.'); return false; } const th = Math.atan2(v.y, v.x), r = b.R + Math.max(lowAlt(b), (b.hmax || 0) + 8000), vc = Math.sqrt(b.mu / r);
      const parts = mkParts([{ id: pid, rad: [] }]); for (const p of parts) for (const k in p.r || {}) p.r[k] = 0; const cap = window.__lastCap = newVessel({ kind: 'ship', name: '🎯 Capsule ' + res + ' de ' + v.name, body: v.body, x: Math.cos(th) * r, y: Math.sin(th) * r, vx: -Math.sin(th) * vc, vy: Math.cos(th) * vc, a: th + Math.PI / 2, parts, crew: [], flew: true, t0: U().t }); resAdd(cap, res, amt);
      msg = '🎯 Capsule de ' + fx(amt, 1) + ' t (' + res + ') en orbite de ' + b.name + ' : rejoins-la pour récupérer son contenu.'; }
    completeMission('catapult'); logEvent(msg); if (!auto && window.cataAnim) try { window.cataAnim(v, c); } catch (e) { } if (!auto) { note(msg, true); try { Snd.clack(); Hap.tick(30); } catch (e) { } } save(); return true; }
  window.openCatapult = function (v) { const c = ensureLayout(v), b = BODIES[v.body], st = live().filter(o => o.body === v.body && !o.landed && o.kind === 'ship' && !isAst(o));
    const RES = [['MET', '🔩 Métaux', (c.met || 0) + resTotal(v, 'MET')], ['LF', '⛽ Ergol', resTotal(v, 'LF')], ['PRT', '⚙ Pièces', resTotal(v, 'PRT')], ['ICE', '🧊 Glace', resTotal(v, 'ICE')]].filter(x => x[2] > 0.01);
    const h = `<p class="muted" style="font-size:12px">Le rail accélère une capsule jusqu'à la vitesse orbitale de ${esc(b.name)} (${fx(Math.sqrt(b.mu / (b.R + lowAlt(b))))} m/s) avec de l'électricité seulement (100 ⚡ par tir).</p>` +
      (RES.length ? `<div class="rform"><label>Cargaison <select id="ctR">${RES.map(r => `<option value="${r[0]}">${r[1]} (${fx(r[2], 1)} t)</option>`).join('')}</select></label><label>Quantité <select id="ctA"><option>1</option><option>2</option><option selected>5</option></select> t</label>
        <label>Vers <select id="ctT"><option value="">Capsule en orbite basse</option>${st.map(o => `<option value="${o.id}">🛰 ${esc(o.name)}</option>`).join('')}</select></label></div>
        <button id="ctGo" class="btn-accent" style="width:100%">🎯 Tirer !</button><label class="apg" style="margin-top:8px"><div class="grow">🔁 Tir automatique tous les 10 jours vers la cible choisie</div><input type="checkbox" id="ctAuto" ${c.cataAuto ? 'checked' : ''}></label>` : '<p>La base n\'a rien à envoyer pour l\'instant.</p>');
    sheet('🎯 Catapulte de ' + esc(v.name), h, B => { const go = B.querySelector('#ctGo'); if (!go) return; const val = () => ({ res: B.querySelector('#ctR').value, amt: +B.querySelector('#ctA').value, to: +B.querySelector('#ctT').value || 0 });
      go.onclick = () => { const o = val(); window.__lastCap = null; if (cataFire(v, c, o.res, o.amt, o.to ? vById(o.to) : null)) { const cap = window.__lastCap; closeSheet(); if (cap) setTimeout(() => sheet('🎯 Tir réussi', '<p>La capsule file vers l\'orbite.</p><button id="ctF" class="btn-accent" style="width:100%">🎥 Suivre la capsule</button><button id="ctB" style="width:100%;margin-top:6px">Rester à la base</button>', B2 => { B2.querySelector('#ctF').onclick = () => { closeSheet(); U().active = cap.id; enterFlight(); }; B2.querySelector('#ctB').onclick = closeSheet; }), 6500); } };
      B.querySelector('#ctAuto').onchange = e => { const o = val(); if (e.target.checked) { if (!o.to) { toast('Choisis une station comme cible pour le tir automatique.'); e.target.checked = false; return; } c.cataAuto = Object.assign(o, { next: U().t + 10 * DAY }); } else c.cataAuto = null; save(); }; }); };

  /* ---------- Usines orbitales : métaux → pièces → vaisseaux complets ---------- */
  const isYard = v => v && v.kind === 'ship' && !v.landed && !isAst(v) && partFlag(v, 'yard');
  setInterval(() => { try { const t = U().t; for (const y of live().filter(isYard)) { forEachInst(y.parts, p => { if (p.id === 'yard' && p.r.PRT == null) p.r.PRT = 0; }); const dd = Math.min(10, Math.max(0, (t - (y._fabT || t)) / DAY)); y._fabT = t; if (!y.fabOn || !dd) continue; const m = Math.min(resTotal(y, 'MET'), (y.crew && y.crew.length ? 1 : 0.4) * dd, Math.max(0, resCap(y, 'PRT') - resTotal(y, 'PRT'))); if (m > 0.001) { resDraw(y, 'MET', m); resAdd(y, 'PRT', m); } }
      for (const q of (G.fabQ || []).slice()) { if (t < q.ready) continue; G.fabQ.splice(G.fabQ.indexOf(q), 1); const y = vById(q.yard); if (!y || y.dead) continue; const s = stateAt(y, t), sp = Math.hypot(s[2], s[3]) || 1, parts = mkParts(q.design);
        const nv = newVessel({ kind: 'ship', name: q.name, body: y.body, pl: y.pl || null, x: s[0] - s[2] / sp * 150, y: s[1] - s[3] / sp * 150, vx: s[2], vy: s[3], a: Math.atan2(s[3], s[2]), parts, crew: [], flew: true, t0: t, design: q.design, yardBorn: y.id }); nv.sasT = nv.a; if (q.crewN && y.crew && y.crew.length) { const n = Math.min(q.crewN, y.crew.length, seats(nv)); if (n > 0) { nv.crew = y.crew.splice(0, n); note('🧑‍🚀 ' + n + ' membre(s) d\'équipage passent de ' + esc(y.name) + ' à bord de ' + esc(q.name) + '.'); } }
        completeMission('factory1'); logEvent('🏭 ' + q.name + ' est sorti de l\'usine ' + y.name); note('🏭 <b>' + esc(q.name) + '</b> est sorti de l\'usine orbitale ' + esc(y.name) + ' (' + BODIES[y.body].name + '). Ouvre la station de suivi pour le piloter.', true); save(); } } catch (e) { } }, 3000);
  window.openFactories = function () { const Y = live().filter(isYard), designs = Object.assign({}, ...TEMPLATES.map(t => ({ ['📐 ' + t.name]: t.parts })), ...Object.keys(G.designs || {}).map(n => ({ ['🚀 ' + n]: G.designs[n] }))), mines = live().filter(v => v.kind === 'ship' && v.parts.some(p => p.ast));
    let h = '<p class="muted" style="font-size:12px">Une station avec un <b>Chantier orbital Forge</b> devient une usine : elle transforme ses métaux 🔩 en pièces ⚙ (1 t/jour), puis assemble des vaisseaux entiers en orbite, sans décoller de Terra. Les remorqueurs de la ceinture minière peuvent la ravitailler en métaux.</p>';
    if (!Y.length) h += '<div class="card"><p class="muted">Aucune usine. Recherche « Chantiers orbitaux », puis mets en orbite un vaisseau avec la pièce « Chantier orbital Forge ».</p></div>';
    for (const y of Y) { const Q = (G.fabQ || []).filter(q => q.yard === y.id);
      h += `<div class="sec">🏭 ${esc(y.name)} · ${esc(BODIES[y.body].name)}</div><div class="card" style="padding:8px 10px"><div class="mono" style="font-size:12px">🔩 ${fx(resTotal(y, 'MET'), 1)}/${fx(resCap(y, 'MET'))} t · ⚙ ${fx(resTotal(y, 'PRT'), 1)}/${fx(resCap(y, 'PRT'))} t</div>
        <label class="apg"><div class="grow">⚙ Fabrication automatique de pièces (${y.crew && y.crew.length ? '1 t/jour' : '0,4 t/jour sans équipage'})</div><input type="checkbox" data-fab="${y.id}" ${y.fabOn ? 'checked' : ''}></label>
        ${y.crew && y.crew.length ? `<label class="apg"><div class="grow">🧑‍🚀 Équiper le vaisseau avec l'équipage de la station (${y.crew.length} à bord)</div><input type="checkbox" data-fc="${y.id}"></label>` : ''}<div class="rform"><select data-fd="${y.id}">${Object.keys(designs).map(n => `<option>${esc(n)}</option>`).join('')}</select><button data-fo="${y.id}" class="btn-accent">Commander</button></div><small class="muted" data-fi="${y.id}"></small>
        ${Q.map(q => `<div style="font-size:13px;margin-top:4px">🔧 ${esc(q.name)} : prêt dans ${fmtT(q.ready - U().t)}</div>`).join('')}
        ${mines.length ? `<div class="rform" style="margin-top:6px">🚛 <select data-tm="${y.id}">${mines.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select><button data-ta="${y.id}">Remorqueur de métaux (${usesFunds() ? money(150000) : 'gratuit'})</button></div>` : ''}</div>`; }
    sheet('🏭 Usines orbitales', h, B => {
      const info = id => { const sel = B.querySelector(`[data-fd="${id}"]`), d = designs[sel.value], gm = geom(mkParts(d)), prt = Math.ceil(gm.M / 2), Y = vById(id), rob = !(Y && Y.crew && Y.crew.length), days = Math.max(1, gm.M * 0.4) * (rob ? 2.5 : 1); B.querySelector(`[data-fi="${id}"]`).textContent = `${fx(gm.M, 1)} t · coûte ${prt} t de pièces ⚙ · ${fx(days, 1)} jours d'assemblage${rob ? ' (🤖 sans équipage : ×2,5)' : ''}`; return { d, prt, days, name: sel.value.replace(/^\S+\s/, '') }; };
      B.querySelectorAll('[data-fd]').forEach(s => { s.onchange = () => info(+s.dataset.fd); info(+s.dataset.fd); });
      B.querySelectorAll('[data-fab]').forEach(x => x.onchange = () => { const y = vById(+x.dataset.fab); y.fabOn = x.checked; save(); });
      B.querySelectorAll('[data-fo]').forEach(x => x.onclick = () => { const y = vById(+x.dataset.fo), o = info(y.id); if (!sandbox() && resTotal(y, 'PRT') < o.prt) { toast('Il faut ' + o.prt + ' t de pièces ⚙ (stock : ' + fx(resTotal(y, 'PRT'), 1) + ' t). Active la fabrication automatique.'); return; } if (!sandbox()) resDraw(y, 'PRT', o.prt);
        const fc = B.querySelector(`[data-fc="${y.id}"]`); (G.fabQ = G.fabQ || []).push({ yard: y.id, name: o.name, design: JSON.parse(JSON.stringify(o.d)), ready: U().t + o.days * DAY, crewN: fc && fc.checked ? 3 : 0 }); logEvent('🏭 Commande : ' + o.name + ' à l\'usine ' + y.name); save(); toast('🔧 Assemblage lancé : ' + o.name + ' (' + fx(o.days, 1) + ' jours).'); openFactories(); });
      B.querySelectorAll('[data-ta]').forEach(x => x.onclick = () => { const y = vById(+x.dataset.ta), m = +B.querySelector(`[data-tm="${y.id}"]`).value; if (usesFunds()) { if (G.funds < 150000) { toast('Fonds insuffisants.'); return; } G.funds -= 150000; } (G.tugs = G.tugs || []).push({ from: m, to: y.id, next: U().t + DAY }); save(); toast('🚛 Remorqueur en route.'); openFactories(); }); }); };

  /* ---------- Barge de récupération ---------- */
  const _dc = decouple; decouple = function (v) { const q0 = (G.recovQ || []).length, n0 = RT.debris.length; _dc(v); try { if (!G.barge || v.body !== 'terra') return; const Q = G.recovQ || [];
      if (Q.length > q0) { const e = Q[Q.length - 1]; if (e.how === 'au moteur') { e.val = Math.round(e.val * 1.08); e.how = 'sur la barge'; } return; }
      if (RT.debris.length <= n0) return; const d = RT.debris[RT.debris.length - 1]; let val = 0, eng = false, fuel = 0; forEachInst(d.parts, (p, dd) => { val += (dd.cost || 0) * (p.n || 1); if (dd.thrust && !(dd.r && dd.r.SF)) eng = true; fuel += (p.r && p.r.LF) || 0; });
      if (!eng) return; const ret = Math.round(val * 0.55); if (ret < 50) return; (G.recovQ = G.recovQ || []).push({ t: U().t + 600, val: ret, name: v.name, how: 'dans le filet de la barge' }); note('🚢 La barge rattrapera l\'étage au filet : ' + (window.FLT49 ? FLT49.txt(ret, '10 min') : '~' + money(ret) + ' récupérés dans 10 min') + '.'); } catch (e) { } };

  /* ---------- Boutons ---------- */
  const grid = document.querySelector('.hub-grid'), opt = grid && grid.querySelector('[data-go="options"]');
  if (grid) for (const [ic, t, d, fn] of [['🏗', 'Bases et infrastructures', 'Plans, catapultes, barge', () => openBases()], ['🏭', 'Usines orbitales', 'Vaisseaux faits en orbite', () => openFactories()]]) {
    const b = document.createElement('button'); b.className = 'fac'; b.innerHTML = `<span class="ic" style="display:flex;align-items:center;justify-content:center;font-size:22px">${ic}</span><span class="t">${t}</span><span class="d">${d}</span>`; b.onclick = fn; grid.insertBefore(b, opt || null); }
})();
