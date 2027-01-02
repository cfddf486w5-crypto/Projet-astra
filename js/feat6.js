/* ================= v32 : rotation, construction en sortie, ravitaillement, équipage, comètes, grandes missions, confort ================= */
(function () {
  'use strict';
  const fx = (n, d) => Number(n).toFixed(d == null ? 0 : d), clamp01 = x => Math.max(0, Math.min(1, x));
  const inFlightScr = () => typeof screen !== 'undefined' && screen === 'flight';

  /* ---------- Garde-fous : les vaisseaux d'agences amies ne comptent ni pour les contrats ni pour les missions ---------- */
  const _cm = contractMet; contractMet = function (c) { const u = U(), all = u.vessels; if (!all.some(v => v.friend)) return _cm(c); u.vessels = all.filter(v => !v.friend); try { return _cm(c); } finally { u.vessels = all; } };
  const _chk = checkMissions; checkMissions = function (v) { if (v && v.friend) return; return _chk(v); };
  const _ctl = controllable; controllable = function (v) { if (v && v.friend) return false; return _ctl(v); };

  /* ---------- 1. Rover : conduite automatique en direct quand tu es à bord ---------- */
  setInterval(() => { try { const v = activeV(); if (!v || !v.autoRover || !inFlightScr() || !isRover(v) || RT.warp > 0) return; if (resTotal(v, 'EC') < 1) { toast('🤖 Rover à court d\'électricité : exploration en pause.'); v.autoRover = false; return; }
    const b = BODIES[v.body], th0 = Math.atan2(v.y, v.x), step = 0.9 / b.R; let th = th0 + (v.roverDir || 1) * step, S = surfaceAt(b, th, v.pl); if (S.water) { v.roverDir = -(v.roverDir || 1); return; }
    const r = Math.hypot(v.x, v.y) - surfaceAt(b, th0, v.pl).r, rr = S.r + Math.max(0.3, r); v.x = Math.cos(th) * rr; v.y = Math.sin(th) * rr; v.vx = v.vy = 0; v.a = th; v.roverKm = (v.roverKm || 0) + 0.0009; resDraw(v, 'EC', 0.02);
    if ((v.liveN = (v.liveN || 0) + 1) % 40 === 0) { const bi = biomeOf(b, th, v.pl); if (bi !== v.liveBi) { v.liveBi = bi; let n = 0; try { for (const it of availableExps(v)) if (it.s && !it.why && !(it.src && it.src.used) && !runExp(v, it)) n++; } catch (e) { } if (n) toast('🤖 Nouveau biome (' + bi + ') : ' + n + ' mesure(s) prise(s).'); } }
  } catch (e) { } }, 100);

  /* ---------- 4. Nouveaux modèles de fusées ---------- */
  const clone = o => JSON.parse(JSON.stringify(o)), T0 = n => TEMPLATES.find(t => t.name === n);
  { const rv = T0('Rover Vagabond'); if (rv) { const t = clone(rv); t.name = 'Rover scientifique autonome'; t.note = 'Rover avec instruments : active « 🤖 Explorer » dans le tableau des missions, il parcourt les biomes et transmet seul.'; const top = t.parts[0]; top.rad = (top.rad || []).concat([{ id: 'expTemp', n: 2, r: {} }, { id: 'expSeis', n: 1, r: {} }]); TEMPLATES.push(t); } }
  { const bs = T0('Base Séléné'); if (bs) { const t = clone(bs); t.name = 'Dépôt de carburant Séléné'; t.note = 'Base automatique avec foreuse, raffinerie et grand réservoir : produit de l\'ergol sur Séléné pour faire le plein (bouton ⛽).'; TEMPLATES.push(t); } }
  { const sr = T0('Sonde Rubra'); if (sr) { const t = clone(sr); t.name = 'Sonde lointaine Éolys'; t.note = 'Sonde interplanétaire : choisis « fenêtre Jovis » dans le pilote auto pour profiter de l\'assistance gravitationnelle.'; TEMPLATES.push(t); } }
  // les pièces radiales ajoutées doivent avoir leurs ressources : on reconstruit à partir des définitions
  for (const t of TEMPLATES.slice(-3)) for (const p of t.parts) for (const q of p.rad || []) if (q.r && !Object.keys(q.r).length) { const d = PARTS[q.id]; q.r = d ? Object.assign({}, d.r) : {}; }

  /* ---------- 5. Rotation des planètes : jour et nuit au sol ---------- */
  const ROTP = { terra: 1, rubra: 1.03, vespera: 4.2, cendre: 2.6, jovis: 0.42, eolys: 0.7, glacia: 1.6, nevee: 1.9, thalassa: 0.9, nyx: 2.2, erebe: 3.1, keron: 2.4, minara: 1.4 };
  function rotP(b) { if (ROTP[b.id]) return ROTP[b.id] * DAY; if (b.type === 'moon' && b.omega) return TAU / Math.abs(b.omega); let h = 0; for (const c of b.id) h = (h * 31 + c.charCodeAt(0)) % 997; return (0.6 + h / 997 * 2) * DAY; }
  window.rotP = rotP;
  window.rotAngle = b => ((U().t % rotP(b)) / rotP(b)) * TAU;
  function sunAng(b) { const t = U().t, C = bodyAbs(b, t), S = bodyAbs(BODIES[b.sys] || BODIES.helios, t); return Math.atan2(S.y - C.y, S.x - C.x); }
  window.localSun = function (v) { const b = BODIES[v.body]; if (!b || b.type === 'star') return 1; return Math.cos(Math.atan2(v.y, v.x) + rotAngle(b) - sunAng(b)); };
  window.surfRot = function (b, act) { if (!b || b.type === 'star' || b.type === 'gas' || !act) return 0; const alt = Math.hypot(act.x, act.y) - b.R, top = (b.atmo || 0) + 20000, k = act.landed ? 1 : clamp01(1 - alt / top); return k ? -rotAngle(b) * k : 0; };
  const _sf = sunFactor;
  sunFactor = function (v) { if (!v || !(v.landed || v.kind === 'flag') || BODIES[v.body].type === 'star') return _sf(v);
    const t = U().t, P = vAbs(v, t), d = Math.hypot(P.x, P.y), sy = vSys(v), base = (BODIES.terra.orbitR / Math.max(d, 1e9)) ** 2 * (BODIES[sy].mu / BODIES.helios.mu);
    return base * Math.max(0.2, clamp01(localSun(v) * 4)); }; // la nuit, ~20 % (lumière réfléchie et batteries tampon)
  // heure locale dans la barre d'état au sol
  setInterval(() => { try { const v = activeV(), el = document.querySelector('#hudStatus'); if (!v || !el || !inFlightScr() || !v.landed) { const o = document.querySelector('#todChip'); if (o) o.remove(); return; }
    const c = localSun(v), h = ((Math.atan2(Math.sin(Math.atan2(v.y, v.x) + rotAngle(BODIES[v.body]) - sunAng(BODIES[v.body])), c) / TAU * 24 + 12) % 24 + 24) % 24;
    let o = document.querySelector('#todChip'); if (!o) { o = document.createElement('span'); o.id = 'todChip'; o.className = 'st-chip'; el.appendChild(o); } o.textContent = (c > 0.1 ? '☀️ ' : c > -0.1 ? '🌅 ' : '🌙 ') + String(Math.floor(h)).padStart(2, '0') + ' h locales'; } catch (e) { } }, 1000);

  /* ---------- 6. Construction en sortie extravéhiculaire ---------- */
  function nearColony(e) { return U().vessels.find(o => o !== e && !o.dead && o.landed && o.body === e.body && Math.hypot(o.x - e.x, o.y - e.y) < 160 && colonyCand(o)); }
  function donors(v) { const out = []; for (const o of U().vessels) { if (o === v || o.dead || o.kind !== 'ship' || o.body !== v.body || isAst(o) || o.friend) continue; const d = Math.hypot(o.x - v.x, o.y - v.y); if (d > (v.landed && o.landed ? 300 : 60)) continue; const R = {}; for (const k of PROP_KEYS) { const a = resTotal(o, k); if (a > 0.01) R[k] = a; } if (Object.keys(R).length) out.push({ o, d, R }); } return out; }
  window.openEvaBuild = function (e) { const c = nearColony(e); if (!c) { toast('Approche-toi à moins de 150 m d\'une base habitée.'); return; } const S = colStats(c);
    sheet('🔧 Construire sur place · ' + esc(c.name), `<p class="muted" style="font-size:12px">Tu es dehors avec tes outils : choisis un module à monter autour de la base. Il utilise les métaux 🔩 sur place (ou de la science si tu n'en as pas). Tes astronautes bâtisseurs travaillent 2× plus vite que depuis le centre spatial : chaque module construit en sortie rapporte de l'expérience.</p>` +
      Object.keys(COLMODS).map(k => `<div class="apg"><div class="grow">${COLMODS[k].ic} <b>${COLMODS[k].name}</b>${S.c.mods[k] ? ' ×' + S.c.mods[k] : ''}<br><small class="muted">${COLMODS[k].met} t 🔩 · ${COLMODS[k].desc}</small></div><button data-eb="${k}" class="btn-cyan">Monter</button></div>`).join(''),
      B => B.querySelectorAll('[data-eb]').forEach(b => b.onclick = () => { if (colBuild(c, b.dataset.eb)) { const k = crewOf({ crew: e.crew || [] })[0]; if (k) k.xp = (k.xp || 0) + 2; G.stats = G.stats || {}; G.stats.evaBuild = (G.stats.evaBuild || 0) + 1; toast(COLMODS[b.dataset.eb].ic + ' Module monté à la main !', true); openEvaBuild(e); } })); };
  window.openRefuel = function (v) { const D = donors(v); if (!D.length) { toast('Aucun vaisseau avec du carburant à proximité (300 m au sol, 60 m en orbite).'); return; }
    const LBL = { LF: '⛽ Ergol', XE: '🟣 Xénon', LH: '❄️ Hydrogène' };
    sheet('⛽ Faire le plein', `<p class="muted" style="font-size:12px">Un tuyau relie ${esc(v.name)} aux vaisseaux proches : dépôts, raffineries ISRU, citernes. Le carburant passe dans les réservoirs libres.</p>` +
      D.map((x, i) => `<div class="apg"><div class="grow"><b>${esc(x.o.name)}</b> · ${fmtD(x.d)}<br><small class="muted">${Object.keys(x.R).map(k => (LBL[k] || k) + ' ' + fx(x.R[k], 2) + ' t').join(' · ')}</small></div><button data-rf="${i}" class="btn-accent">Transférer</button></div>`).join(''),
      B => B.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { const x = D[+b.dataset.rf]; let moved = 0; for (const k in x.R) { const free = Math.max(0, resCap(v, k) - resTotal(v, k)), amt = Math.min(free, resTotal(x.o, k)); if (amt > 1e-4) { resDraw(x.o, k, amt); resAdd(v, k, amt); moved += amt; } }
        G.stats = G.stats || {}; if (moved > 0.01) { G.stats.refuel = (G.stats.refuel || 0) + 1; if (v.body !== 'terra') G.stats.refuelOff = (G.stats.refuelOff || 0) + 1; logEvent('⛽ ' + v.name + ' fait le plein auprès de ' + x.o.name + ' (' + fx(moved, 2) + ' t)'); }
        toast(moved > 0.01 ? '⛽ ' + fx(moved, 2) + ' t transférées.' : 'Réservoirs déjà pleins.'); save(); openRefuel(v); })); };
  const _rea = renderEvaActs;
  renderEvaActs = function (v) { _rea(v); try { const box = document.querySelector('#evaActs'); if (!box) return; const want = v.landed && !!nearColony(v); let b = box.querySelector('[data-x6="build"]');
    if (want && !b) { b = document.createElement('button'); b.dataset.x6 = 'build'; b.textContent = '🔧 Construire'; b.onclick = () => openEvaBuild(activeV()); box.appendChild(b); } else if (!want && b) b.remove(); } catch (e) { } };
  // bouton ⛽ dans la colonne latérale
  { const side = document.querySelector('#sideBtns'); if (side) { const b = document.createElement('button'); b.id = 'bFuel'; b.className = 'hidden'; b.setAttribute('aria-label', 'Faire le plein'); b.textContent = '⛽'; b.onclick = () => openRefuel(activeV()); side.appendChild(b);
    setInterval(() => { try { const v = activeV(); b.classList.toggle('hidden', !(v && v.kind === 'ship' && inFlightScr() && (donors(v).length || window.TANK49 && TANK49.can(v)))); } catch (e) { } }, 1500); } }

  /* ---------- 8. Équipage : âge, retraite, légendes, histoire de l'agence ---------- */
  function ageOf(k) { if (k.age0 == null) { let h = 0; for (const c of String(k.name || k.id)) h = (h * 33 + c.charCodeAt(0)) % 1000; k.age0 = 26 + Math.floor(h / 1000 * 13); k.t0age = U().t; } return k.age0 + (U().t - (k.t0age || 0)) / YEAR; }
  function fame(k) { return (k.flights || 0) * 2 + Object.keys(k.med || {}).length * 5 + Object.keys(k.bodies || {}).length * 3; }
  const _cmp = completeMission; completeMission = function (id) { const had = G.missions && G.missions[id]; _cmp(id); if (!had && G.missions && G.missions[id]) { const m = MISSIONS.find(x => x.id === id); (G.hist = G.hist || []).push({ t: U().t, txt: '🏆 ' + (m ? m.name : id) }); if (G.hist.length > 300) G.hist.shift(); } };
  window.openHistory = function () { const t = U().t, crew = (G.crew || []).filter(k => k.status !== 'dead');
    let h = '<div class="sec">👩‍🚀 Astronautes</div>' + crew.map(k => { const a = ageOf(k), f = fame(k), leg = f >= 25, busy = U().vessels.some(v => !v.dead && (v.crew || []).includes(k.id));
      return `<div class="apg"><div class="grow"><b>${esc(k.name)}</b>${leg ? ' <span class="tag ok">⭐ Légende</span>' : f >= 12 ? ' <span class="tag">Célèbre</span>' : ''}<br><small class="muted">${fx(a)} ans · ${k.flights || 0} vol(s) · ${Object.keys(k.med || {}).length} médaille(s)${a >= 55 ? ' · peut prendre sa retraite' : ''}</small></div>${a >= 55 && !busy ? `<button data-ret="${k.id}">🎖 Retraite</button>` : ''}</div>`; }).join('');
    if ((G.hall || []).length) h += '<div class="sec">🏛 Temple de la renommée</div>' + G.hall.map(k => `<div class="apg"><div class="grow"><b>${esc(k.name)}</b><br><small class="muted">retraite à ${fx(k.ageR)} ans · ${k.flights || 0} vols · ${esc(k.note || '')}</small></div></div>`).join('');
    h += '<div class="sec">📜 Histoire de l\'agence</div>' + ((G.hist || []).slice().reverse().slice(0, 60).map(e => `<div class="row" style="font-size:12px"><span class="mono muted" style="min-width:86px">${fmtDate(e.t)}</span><span class="grow">${esc(e.txt)}</span></div>`).join('') || '<p class="muted">Les grandes étapes s\'inscriront ici.</p>');
    sheet('🏛 Équipage et histoire', h, B => B.querySelectorAll('[data-ret]').forEach(b => b.onclick = () => { const k = G.crew.find(x => x.id === +b.dataset.ret || x.id === b.dataset.ret); if (!k) return; const f = fame(k), bonus = 20 + f * 2;
      addRep(Math.round(10 + f / 2)); if (usesScience()) G.science += bonus; (G.hall = G.hall || []).push({ name: k.name, ageR: ageOf(k), flights: k.flights || 0, note: f >= 25 ? 'Légende du programme' : 'Carrière honorable' }); G.crew.splice(G.crew.indexOf(k), 1);
      (G.hist = G.hist || []).push({ t: U().t, txt: '🎖 Retraite de ' + k.name }); save(); toast('🎖 ' + esc(k.name) + ' prend sa retraite. Hommage de l\'agence : +' + bonus + ' 🔬 et du prestige.', true); openHistory(); })); };
  setInterval(() => { try { for (const k of G.crew || []) { if (k.status === 'dead') continue; const a = ageOf(k); if (a >= 62 && !k.retNote) { k.retNote = 1; note('🎂 ' + k.name + ' a ' + Math.floor(a) + ' ans : une retraite bien méritée l\'attend (🏛 Équipage et histoire).'); } } } catch (e) { } }, 10000);

  /* ---------- 9. Comètes ---------- */
  function spawnComet() { const p = mkAsteroid('B'), H = BODIES.helios, rp = BODIES.terra.orbitR * (0.45 + Math.random() * 0.7), e = 0.82 + Math.random() * 0.12, ra = rp * (1 + e) / (1 - e), th = Math.random() * TAU, va = Math.sqrt(H.mu * (1 - e) / ra), s = Math.random() < 0.5 ? 1 : -1;
    const nm = ['Halley-Astra', 'Céleste', 'Borée', 'Ithaque', 'Lumen', 'Pégase', 'Aster', 'Sirène'][Math.floor(Math.random() * 8)] + ' ' + (1 + Math.floor(Math.random() * 98));
    const v = newVessel({ name: '☄️ Comète ' + nm, body: 'helios', x: ra * Math.cos(th), y: ra * Math.sin(th), vx: -s * va * Math.sin(th), vy: s * va * Math.cos(th), a: 0, parts: [p], flew: true, t0: U().t, comet: true, astName: 'Comète ' + nm, w: 0.02 }); return v; }
  setInterval(() => { try { if (!G || !U() || !BODIES.helios) return; const n = U().vessels.filter(v => v.comet && !v.dead).length; if (n < 2 && (G.tech && (G.tech.asteroids || G.tech.stations) || G.mode === 'sandbox')) { const c = spawnComet(); note('☄️ Nouvelle comète : ' + esc(c.name.replace(/^[^A-Za-zÀ-ÿ]+/, '')) + '. Elle frôlera le Soleil dans ' + fmtT(Math.PI * Math.sqrt((Math.hypot(c.x, c.y) / 2 * 1.1) ** 3 / BODIES.helios.mu)) + ' environ.'); save(); } } catch (e) { } }, 20000);
  const _ae = availableExps; availableExps = function (v) { const L = _ae(v); for (const it of L) if (it.s && /Comète/.test(it.s.title || '') && !it.s._c) { it.s = Object.assign({}, it.s, { cap: it.s.cap * 3, _c: 1 }); } return L; };
  MISSIONS.push({ id: 'comet1', name: 'Chasseur de comètes', desc: 'Approcher une comète à moins de 1 km.', funds: 120000, sci: 60 }, { id: 'comet2', name: 'Poussière d\'étoile', desc: 'Prélever un échantillon de comète en sortie.', funds: 200000, sci: 120 },
    { id: 'volcano', name: 'Au bord du cratère', desc: 'Se poser près d\'un volcan actif.', funds: 90000, sci: 50 }, { id: 'cave', name: 'Spéléonautes', desc: 'Découvrir une grotte sur un autre monde.', funds: 90000, sci: 50 }, { id: 'refuelOff', name: 'Station-service', desc: 'Faire le plein hors de Terra avec du carburant produit ou stocké sur place.', funds: 150000, sci: 60 });
  // queue de comète dans la vue de vol
  let tail = null;
  function mkTail() { const N = 1400, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.PointsMaterial({ color: 0xbfe6ff, size: 3, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    const P = new THREE.Points(g, m); P.frustumCulled = false; P.userData.seed = Array.from({ length: N }, () => [Math.random(), (Math.random() - 0.5), (Math.random() - 0.5), Math.random()]); return P; }
  setInterval(() => { try { const a = activeV(); let c = null, best = 6e4; if (a && inFlightScr() && GFX.F && GFX.F.sc) for (const o of U().vessels) { if (!o.comet || o.dead || o.body !== a.body || o === a) continue; const s = stateIn(o, U().t, a.pl), d = Math.hypot(s[0] - a.x, s[1] - a.y); if (d < best) { best = d; c = { o, s }; } }
    if (a && c && best < 1000) completeMission('comet1');
    if (!c) { if (tail) tail.visible = false; return; } if (!tail) { tail = mkTail(); GFX.F.sc.add(tail); } tail.visible = true;
    const t = U().t, sun = bodyAbs(BODIES.helios, t), ca = vAbs(c.o, t), ax = ca.x - sun.x, ay = ca.y - sun.y, dl = Math.hypot(ax, ay) || 1, ux = ax / dl, uy = ay / dl, L = 1800 * Math.min(4, BODIES.terra.orbitR / dl), pos = tail.geometry.attributes.position.array, S = tail.userData.seed, ph = (performance.now() / 4000) % 1;
    tail.position.set(c.s[0] - a.x, c.s[1] - a.y, 0); for (let i = 0; i < S.length; i++) { const k = (S[i][0] + ph) % 1, w = 8 + k * L * 0.18; pos[i * 3] = ux * k * L + (-uy) * S[i][1] * w; pos[i * 3 + 1] = uy * k * L + ux * S[i][1] * w; pos[i * 3 + 2] = S[i][2] * w; } tail.geometry.attributes.position.needsUpdate = true;
  } catch (e) { } }, 60);
  const _rx = runExp; runExp = function (v, it) { const r = _rx(v, it); if (!r && it && it.s && /Comète/.test(it.s.title || '')) completeMission('comet2'); return r; };

  /* ---------- 11. Volcans, geysers et grottes ---------- */
  ANOMS.push(
    { id: 'v_rub', body: 'rubra', th: 2.95, z: 0, kind: 'volcano', name: 'Mont Brasier', desc: 'Un volcan encore actif : la lave rougeoie au fond du cratère et un panache de cendres monte dans le ciel pourpre.' },
    { id: 'v_cen', body: 'cendre', th: 4.4, z: 0, kind: 'volcano', name: 'Gueule de Cendre', desc: 'Le plus grand volcan du système, alimenté par la chaleur d\'Hélios toute proche.' },
    { id: 'g_gla', body: 'glacia', th: 0.85, z: 0, kind: 'geyser', name: 'Geysers de Glacia', desc: 'Des jets d\'eau glacée jaillissent de failles dans la banquise : un océan liquide se cache dessous.' },
    { id: 'c_sel', body: 'selene', th: 5.3, z: 0, kind: 'cave', name: 'Tube de lave de Séléné', desc: 'L\'entrée d\'un tunnel de lave effondré : un abri naturel contre les radiations pour une future base.' },
    { id: 'c_rub', body: 'rubra', th: 0.55, z: 0, kind: 'cave', name: 'Grottes de Rubra', desc: 'Un réseau de grottes aux parois couvertes de cristaux bleutés.' });
  ANOM_KIND.volcano = '🌋 Volcan'; ANOM_KIND.cave = '🕳 Grotte';
  setInterval(() => { try { if (!G.anom) return; for (const a of ANOMS) if (G.anom[a.id]) { if (a.kind === 'volcano') completeMission('volcano'); if (a.kind === 'cave') completeMission('cave'); } if ((G.stats || {}).refuelOff) completeMission('refuelOff'); } catch (e) { } }, 3000);

  /* ---------- 10. Grandes missions scénarisées ---------- */
  const anyV = f => U().vessels.some(v => !v.dead && !v.friend && f(v));
  const inOrb = (v, id) => { if (v.body !== id || v.landed || v.kind !== 'ship') return false; const b = BODIES[id], el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu); return el.closed && el.rp > b.R + (b.atmo || b.hmax + 500); };
  const colOn = id => Object.keys(G.col || {}).some(k => { const v = vById(+k); return v && !v.dead && v.body === id; });
  const colPop = id => Math.max(0, ...Object.keys(G.col || {}).map(k => { const v = vById(+k); return v && !v.dead && v.body === id ? (G.col[k].pop || 0) : 0; }));
  const SCEN = [
    { id: 'rubraCol', name: 'Première colonie sur Rubra', who: 'Martine, directrice de vol', reward: { funds: 900000, sci: 400, rep: 60 }, steps: [
      { txt: 'Placer un équipage en orbite de Rubra.', ok: () => anyV(v => v.crew.length && inOrb(v, 'rubra')), say: 'Rubra sous nos pieds ! Les images sont sublimes. Maintenant, posez-vous.' },
      { txt: 'Poser un vaisseau habité sur Rubra.', ok: () => anyV(v => v.kind === 'ship' && v.landed && v.body === 'rubra' && v.crew.length), say: 'Contact ! Premiers pas humains sur Rubra. Il nous faut un abri durable.' },
      { txt: 'Fonder une base (colonie) sur Rubra.', ok: () => colOn('rubra'), say: 'La base est debout. Faites grandir la colonie : serres, oxygène, habitats.' },
      { txt: 'Atteindre 6 colons sur Rubra.', ok: () => colPop('rubra') >= 6, say: 'Six colons ! L\'humanité est désormais une espèce multiplanétaire. Bravo à toute l\'équipe.' }] },
    { id: 'seleneDepot', name: 'Dépôt de carburant sur Séléné', who: 'Karim, ingénieur en chef', reward: { funds: 600000, sci: 250, rep: 40 }, steps: [
      { txt: 'Poser une raffinerie ISRU et une foreuse sur Séléné (modèle « Dépôt de carburant Séléné »).', ok: () => anyV(v => v.landed && v.body === 'selene' && partFlag(v, 'isru') && partFlag(v, 'drill')), say: 'La raffinerie est en place. Laissez-la tourner : il nous faut du carburant local.' },
      { txt: 'Accumuler 1 t d\'ergol produit sur place.', ok: () => !!(G.missions && G.missions.isru) || anyV(v => v.landed && v.body === 'selene' && partFlag(v, 'isru') && resTotal(v, 'LF') >= 1), say: 'Le dépôt est plein. Envoyez un vaisseau faire le plein.' },
      { txt: 'Faire le plein d\'un vaisseau sur Séléné (bouton ⛽).', ok: () => ((G.stats || {}).refuelOff || 0) >= 1, say: 'Première station-service hors de Terra ! Les planètes lointaines sont désormais à portée.' }] },
    { id: 'cometHunt', name: 'Chasseurs de comètes', who: 'Dre Aïcha, planétologue', reward: { funds: 500000, sci: 350, rep: 35 }, steps: [
      { txt: 'Approcher une comète à moins de 1 km (rendez-vous du pilote auto).', ok: () => !!(G.missions && G.missions.comet1), say: 'Regardez cette queue ! Il faut un échantillon : sortez avec un astronaute.' },
      { txt: 'Prélever un échantillon de comète en sortie.', ok: () => !!(G.missions && G.missions.comet2), say: 'De la glace primitive, plus vieille que les planètes. Une découverte historique.' }] },
    { id: 'grandTourG', name: 'Le grand tour des géantes', who: 'Martine, directrice de vol', reward: { funds: 1200000, sci: 600, rep: 70 }, steps: [
      { txt: 'Se placer en orbite de Jovis.', ok: () => anyV(v => inOrb(v, 'jovis')), say: 'Jovis, la reine des planètes. Profitons de sa gravité pour aller plus loin.' },
      { txt: 'Réussir une assistance gravitationnelle.', ok: () => ((G.stats || {}).flyby || 0) >= 1, say: 'Une fronde parfaite ! Cap sur les confins.' },
      { txt: 'Se placer en orbite d\'Éolys ou plus loin.', ok: () => anyV(v => ['eolys', 'orphee', 'nyx', 'erebe'].some(id => inOrb(v, id))), say: 'Aux confins du système ! Personne n\'était jamais allé aussi loin.' }] },
    { id: 'explorer', name: 'Mondes vivants', who: 'Dre Aïcha, planétologue', reward: { funds: 700000, sci: 450, rep: 45 }, steps: [
      { txt: 'Découvrir un volcan actif.', ok: () => !!(G.missions && G.missions.volcano), say: 'Un volcan actif ! Rubra n\'est pas une planète morte.' },
      { txt: 'Découvrir une grotte.', ok: () => !!(G.missions && G.missions.cave), say: 'Ces grottes feraient un abri parfait pour une base.' },
      { txt: 'Découvrir un geyser.', ok: () => !!(G.missions && G.missions.geyser), say: 'De l\'eau liquide sous la glace… et peut-être de la vie.' }] }];
  window.SCEN = SCEN;
  function scenTick() { G.scen = G.scen || {}; for (const S of SCEN) { const st = G.scen[S.id]; if (!st || st.done) continue; const step = S.steps[st.i]; if (!step) continue; let ok = false; try { ok = step.ok(); } catch (e) { }
    if (ok) { st.i++; note('📜 <b>' + esc(S.name) + '</b> — ' + esc(S.who) + ' : « ' + esc(step.say) + ' »', true); try { Hap.tick(25); } catch (e) { }
      if (st.i >= S.steps.length) { st.done = U().t; const R = S.reward; if (usesFunds()) G.funds += R.funds; if (usesScience()) G.science += R.sci; addRep(R.rep); (G.hist = G.hist || []).push({ t: U().t, txt: '📜 Grande mission accomplie : ' + S.name });
        note('🏅 <b>Grande mission accomplie : ' + esc(S.name) + '</b>' + (usesFunds() ? ' · +' + money(R.funds) : '') + (usesScience() ? ' · +' + R.sci + ' 🔬' : ''), true); } save(); } } }
  setInterval(() => { try { if (G && U()) scenTick(); } catch (e) { } }, 2500);
  window.openScenarios = function () { G.scen = G.scen || {};
    let h = `<div class="apg"><div class="grow">🎓 <b>Vol d'entraînement guidé</b><br><small class="muted">Un instructeur te guide en direct jusqu'à ta première orbite, étape par étape.</small></div><button id="scCoach" class="btn-accent">Commencer</button></div>`;
    for (const S of SCEN) { const st = G.scen[S.id]; h += `<div class="sec">${esc(S.name)} ${st && st.done ? '✅' : ''}</div><div class="card" style="padding:8px 10px"><small class="muted">Avec ${esc(S.who)} · récompense ${usesFunds() ? money(S.reward.funds) + ' · ' : ''}${S.reward.sci} 🔬</small>` +
        S.steps.map((x, i) => `<div style="font-size:13px;margin:4px 0;${st && st.i > i ? 'color:#5fe08f' : st && st.i === i ? 'color:#ffd24a;font-weight:600' : 'color:var(--muted)'}">${st && st.i > i ? '✓' : st && st.i === i ? '▶' : '○'} ${esc(x.txt)}</div>`).join('') +
        (st ? (st.done ? '' : `<button data-scx="${S.id}" style="margin-top:6px">Abandonner</button>`) : `<button data-sc="${S.id}" class="btn-cyan" style="margin-top:6px">Accepter la mission</button>`) + '</div>'; }
    sheet('📜 Grandes missions', h, B => { B.querySelector('#scCoach').onclick = () => { closeSheet(); startCoach(); };
      B.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { const S = SCEN.find(x => x.id === b.dataset.sc); G.scen[S.id] = { i: 0, t: U().t }; note('📜 ' + esc(S.who) + ' : « Mission acceptée : ' + esc(S.name) + '. Première étape : ' + esc(S.steps[0].txt) + ' »', true); save(); scenTick(); openScenarios(); });
      B.querySelectorAll('[data-scx]').forEach(b => b.onclick = () => { delete G.scen[b.dataset.scx]; save(); openScenarios(); }); }); };

  /* ---------- 12. Vol d'entraînement guidé ---------- */
  const coach = document.createElement('div'); coach.id = 'coachBox'; coach.className = 'hud hidden';
  coach.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top) + 128px);width:min(86vw,320px);background:rgba(20,30,52,.9);border:1px solid #ffd24a;border-radius:14px;padding:9px 12px;font-size:13px;color:#fff;z-index:7;pointer-events:auto;box-shadow:0 6px 24px rgba(0,0,0,.4)';
  document.body.appendChild(coach);
  const CO = [
    { t: '🚀 Touche <b>ÉTAGE</b> pour allumer les moteurs et décoller. Gaz à fond !', ok: v => !v.landed },
    { t: '⬆️ Monte tout droit jusqu\'à <b>1 km</b>. Laisse le SAS garder le cap.', ok: (v, b, alt) => alt > 1000 },
    { t: '↘️ Maintiens <b>⟳</b> pour pencher doucement vers l\'est, jusqu\'à environ 45° (navball).', ok: (v, b, alt) => Math.abs(angDiff(v.a, Math.atan2(v.y, v.x))) > 0.55 || alt > 12000 },
    { t: '🎯 Touche <b>PRO</b> : la fusée suit sa trajectoire. Garde les gaz jusqu\'à une apoapside de <b>80 km</b> (panneau Ap).', ok: (v, b, alt, el) => el.ra - b.R > 78000 },
    { t: '✋ Coupe les gaz avec <b>0</b>. Tu vas monter en roue libre jusqu\'à l\'apoapside.', ok: v => (v.throttle || 0) < 0.02 },
    { t: '⏩ Accélère le temps (<b>▶▶</b>) jusqu\'à presque l\'apoapside (T→Ap sous 30 s), puis reviens à 1×.', ok: (v, b, alt, el) => alt > el.ra - b.R - 3000 },
    { t: '🔥 Plein gaz en <b>PRO</b> : la périapside remonte. Coupe quand elle dépasse <b>72 km</b>.', ok: (v, b, alt, el) => el.rp - b.R > 72000 },
    { t: '🎉 <b>Bravo, tu es en orbite !</b> Tu sais maintenant voler comme un pro. Le pilote auto 🧭 peut refaire tout ça pour toi.', ok: () => false, end: true }];
  window.startCoach = function () { RT.coach = { i: 0 }; if (screen !== 'flight') { try { HU.design = clone((T0('Orbiteur II') || TEMPLATES[1]).parts.map(p => ({ id: p.id, rad: (p.rad || []).map(q => ({ id: q.id, n: q.n })) }))); } catch (e) { } toast('🎓 Une fusée d\'entraînement est prête au hangar : touche LANCER.'); openHangar(); } renderCoach(); };
  function renderCoach() { const C = RT.coach; if (!C) { coach.classList.add('hidden'); return; } const s = CO[C.i]; coach.innerHTML = `<div style="font-size:11px;color:#ffd24a;margin-bottom:3px">🎓 VOL GUIDÉ · étape ${C.i + 1}/${CO.length}</div>${s.t}<div style="text-align:right;margin-top:4px"><button id="coX" style="font-size:11px;padding:3px 8px">${s.end ? 'Terminer' : 'Quitter'}</button></div>`; coach.querySelector('#coX').onclick = () => { if (s.end) { completeMission('coachDone'); } RT.coach = null; renderCoach(); }; coach.classList.toggle('hidden', !inFlightScr()); }
  MISSIONS.push({ id: 'coachDone', name: 'Diplômé·e de l\'école de vol', desc: 'Terminer le vol d\'entraînement guidé.', funds: 30000, sci: 10 });
  setInterval(() => { try { const C = RT.coach; if (!C) { coach.classList.add('hidden'); return; } coach.classList.toggle('hidden', !inFlightScr()); const v = activeV(); if (!v || !inFlightScr() || v.kind !== 'ship') return; const b = BODIES[v.body], alt = Math.hypot(v.x, v.y) - b.R, el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu);
    if (v.dead) { coach.innerHTML = '💥 Oups ! Ça arrive aux meilleurs. Relance depuis le hangar, je reste avec toi.'; C.i = 0; return; }
    if (CO[C.i].ok(v, b, alt, el)) { C.i = Math.min(CO.length - 1, C.i + 1); try { Snd.blip(); Hap.tick(15); } catch (e) { } renderCoach(); } else if (!coach.innerHTML) renderCoach(); } catch (e) { } }, 400);

  /* ---------- 13. Commandes personnalisables ---------- */
  const css = document.createElement('style'); css.textContent = `
    body.lefty #sideBtns,body.lefty #throttle,body.lefty #thrBtns,body.lefty #bStage{right:auto!important;left:var(--gl,12px)!important}
    body.lefty #sasRow,body.lefty #rotCtl,body.lefty #rcsPad{left:auto!important;right:var(--gr,12px)!important}
    body.lefty #navInfo{right:auto!important;left:calc(var(--gl,12px) + 54px)!important}
    body.bsz-s #sideBtns button,body.bsz-s #sasRow button,body.bsz-s #rotCtl button,body.bsz-s #thrBtns button{transform:scale(.88)}
    body.bsz-l #sideBtns,body.bsz-l #sasRow,body.bsz-l #rotCtl,body.bsz-l #thrBtns,body.bsz-l #bStage{zoom:1.15}`; document.head.appendChild(css);
  function applyCtl() { document.body.classList.toggle('lefty', !!UIP.lefty); document.body.classList.remove('bsz-s', 'bsz-l'); if (UIP.bsz === 's' || UIP.bsz === 'l') document.body.classList.add('bsz-' + UIP.bsz); }
  applyCtl();
  const _po = panelOptions; panelOptions = function () { _po.apply(this, arguments); try { const B = document.querySelector('#pBody'); if (!B) return; const d = document.createElement('div'); d.className = 'card';
    const sg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    d.innerHTML = `<h3>🎮 Commandes</h3><div class="row"><div class="grow"><b>Main dominante</b><div class="muted" style="font-size:12px">Gaucher : la manette des gaz et ÉTAGE passent à gauche.</div></div>${sg('oHand', [['r', 'Droitier'], ['l', 'Gaucher']], UIP.lefty ? 'l' : 'r')}</div><div class="row"><div class="grow"><b>Taille des boutons</b></div>${sg('oBsz', [['s', 'Petits'], ['m', 'Normaux'], ['l', 'Grands']], UIP.bsz || 'm')}</div>`;
    B.appendChild(d); d.querySelectorAll('#oHand button').forEach(b => b.onclick = () => { UIP.lefty = b.dataset.v === 'l'; uipSave(); applyCtl(); panelOptions(); }); d.querySelectorAll('#oBsz button').forEach(b => b.onclick = () => { UIP.bsz = b.dataset.v; uipSave(); applyCtl(); panelOptions(); }); } catch (e) { } };

  /* ---------- 14. Résumés : au retour dans le jeu et après une longue avance rapide ---------- */
  function summary(t0, title) { const L = (G.log || []).filter(e => e.t > t0 + 1).reverse(); if (!L.length) return; const dt = U().t - t0, rov = L.filter(e => /🤖/.test(e.msg)).length;
    const h = `<p class="muted" style="font-size:12px">${fmtT(dt)} se sont écoulés${rov ? ' · ' + rov + ' mesure(s) de rovers' : ''}.</p>` + L.slice(-30).map(e => `<div class="row" style="font-size:12px"><span class="mono muted" style="min-width:80px">${fmtDate(e.t)}</span><span class="grow">${esc(e.msg)}</span></div>`).join('');
    sheet(title, h); }
  setTimeout(() => { try { if (G.lastSeenT != null && U().t - G.lastSeenT >= 0) { const n = (G.log || []).filter(e => e.t > (G.sessT || 0)).length; if (G.sessT != null && n) { const t0 = G.sessT; setTimeout(() => { if (screen === 'center' && !document.querySelector('#sheet:not(.hidden)')) summary(t0, '👋 Bon retour ! Depuis ta dernière session'); }, 1500); } } G.sessT = U().t; } catch (e) { } }, 4000);
  setInterval(() => { try { if (G && U()) { G.lastSeenT = U().t; G.sessT = G.sessT == null ? U().t : G.sessT; } } catch (e) { } }, 5000);
  let wS = null; setInterval(() => { try { const w = RT.warp || 0; if (w > 0 && wS == null) wS = U().t; else if (w === 0 && wS != null) { const t0 = wS; wS = null; if (U().t - t0 > 2 * DAY && (G.log || []).some(e => e.t > t0 + 1)) summary(t0, '⏩ Pendant l\'avance rapide'); } } catch (e) { } }, 500);

  /* ---------- Boutons du centre spatial ---------- */
  const grid = document.querySelector('.hub-grid'), opt = grid && grid.querySelector('[data-go="options"]');
  if (grid) for (const [ic, t, d, fn] of [['📜', 'Grandes missions', 'Récits, vol guidé', () => openScenarios()], ['🏛', 'Équipage et histoire', 'Âges, retraites, légendes', () => openHistory()]]) {
    const b = document.createElement('button'); b.className = 'fac'; b.innerHTML = `<span class="ic" style="display:flex;align-items:center;justify-content:center;font-size:22px">${ic}</span><span class="t">${t}</span><span class="d">${d}</span>`; b.onclick = fn; grid.insertBefore(b, opt || null); }
})();
