/* ==========================================================================
   v42 — VIE DE COLONIE, STATIONS MODULAIRES, AVANT-POSTES, BASES SOUS LA GLACE
   A. Caméra du chantier 3D centrée sur la base (bouton 🎯 pour revenir au vaisseau).
   B. Colons : métiers (mineur, fermier, chercheur, technicien, mécanicien),
      journée de travail, retour à l'habitat la nuit (dans render40), besoins
      (confort, loisirs, emploi) qui règlent la croissance. Tout est calculé.
   C. Station orbitale construite module par module, visible en 3D autour du
      vaisseau ; port d'amarrage = terminus des lignes de cargo.
   D. Avant-postes robotisés et réseau des lignes ; bases creusées sous la glace.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || !window.BASE || !window.BASE41) return;
  const T = THREE, B = window.BASE, B41 = window.BASE41, fx = (n, d) => Number(n).toFixed(d == null ? 0 : d), cl01 = x => Math.max(0, Math.min(1, x));
  const inFlight = () => typeof screen !== 'undefined' && screen === 'flight', sandboxOn = () => typeof sandbox === 'function' && sandbox();
  const live = () => U().vessels.filter(v => !v.dead && !v.friend), colonyV = v => !!(v && G.col && G.col[v.id] && v.landed && !v.dead);
  const grpOf = vid => { const R = GFX.v40 && GFX.v40.ROOTS; if (!R) return null; for (const g of R) if (g.parent && g.userData.u40 && g.userData.u40.hv === vid) return g; return null; };

  const st = document.createElement('style'); st.textContent = `
  .job42{display:inline-flex;align-items:center;gap:4px;font-size:12px;margin:2px 8px 2px 0} .job42 i{width:9px;height:9px;border-radius:50%;display:inline-block}
  .net42 svg{width:100%;height:auto;background:rgba(6,10,20,.6);border-radius:12px} .net42 text{font:10px system-ui;fill:#cfe0f5}
  @keyframes dash42{to{stroke-dashoffset:-20}} .net42 .mv{animation:dash42 1.2s linear infinite}
  .stm42{display:grid;grid-template-columns:1fr 1fr;gap:6px} .stm42 button{font-size:12px;text-align:left;padding:8px} .stm42 small{display:block;opacity:.7}`;
  document.head.appendChild(st);

  /* ======================================================================
     A. CAMÉRA DU CHANTIER CENTRÉE SUR LA BASE
     ====================================================================== */
  const _foc = new T.Vector3(), _tmp = new T.Vector3();
  function baseCenter(v) { const g = grpOf(v.id), c = G.col && G.col[v.id]; if (!g || !c || !c.layout || !c.layout.length) return null; let x = 0, z = 0, n = 0; for (const it of c.layout) { x += it.i * B.CELL; z += it.j * B.CELL; n++; } x /= n; z /= n; const hAt = g.userData.hAt || (() => 0); g.updateMatrixWorld(true); return g.localToWorld(_tmp.set(x, hAt(x) + 2, z)); }
  const prevX = GFX.extra; GFX.extra = function (F, act, b, t, dt) { if (prevX) prevX.apply(this, arguments);
    try { const CH = B41.CH; if (!F.focus41) F.focus41 = new T.Vector3(); let want = null; if (CH.on && CH.focus && CH.v) want = baseCenter(CH.v);
      if (want) F.focus41.lerp(want, 0.12); else { F.focus41.multiplyScalar(0.85); if (F.focus41.lengthSq() < 0.01) F.focus41.set(0, 0, 0); }
      stationTick(F); impactTick(F, act, b); } catch (e) { console.error(e); } };

  /* ======================================================================
     B. VIE DE COLONIE
     ====================================================================== */
  const JOBS = { mine: ['⛏', 'Mineur·se', '#ff8a2a'], serre: ['🌱', 'Fermier·ère', '#5fd35f'], labo: ['🔬', 'Chercheur·se', '#4aa8ff'], atelier: ['🛠', 'Technicien·ne', '#ffd24a'], garage: ['🚙', 'Mécanicien·ne', '#ff4a4a'], o2: ['🫧', 'Opérateur·rice O₂', '#9ad8ff'], silo: ['📦', 'Magasinier·ère', '#c0a0ff'] };
  const LIFE = {
    stats(v, c) { c = c || B.ensureLayout(v); const people = (v.crew || []).length + (c.pop || 0), lv = k => B.count(c, k), slots = {}; let tot = 0;
      for (const k in JOBS) { const n = lv(k) * 3; if (n) { slots[k] = n; tot += n; } }
      const workers = Math.min(people, tot), jobs = {}; let left = workers; const ks = Object.keys(slots); ks.forEach((k, i) => { const n = i === ks.length - 1 ? left : Math.min(left, Math.round(workers * slots[k] / Math.max(1, tot))); jobs[k] = n; left -= n; });
      const habs = (c.layout || []).filter(it => it.k === 'hab' && (!it.b1 || it.up)), comfort = habs.length ? habs.reduce((s, it) => s + (it.lv || 1), 0) / habs.length : 1;
      const leisure = people ? cl01(lv('parc') * 8 / people) : 1, employ = people ? cl01(tot / people) : 1, cN = cl01((comfort - 1) / 2 * 0.7 + 0.3);
      const sat = 0.35 * leisure + 0.35 * cN + 0.3 * employ; return { people, jobs, tot, workers, idle: people - workers, comfort, leisure, employ, sat, grow: 0.5 + 1.5 * sat }; },
    card(v, c) { const S = LIFE.stats(v, c), bar = (x, col) => `<div class="bar41"><i style="width:${fx(x * 100)}%;background:${col || ''}"></i></div>`;
      return `<div style="margin-top:6px;font-size:12px"><b>👥 Vie de la colonie</b> · croissance ×${fx(S.grow, 2)}<div>${Object.keys(S.jobs).map(k => `<span class="job42"><i style="background:${JOBS[k][2]}"></i>${JOBS[k][0]} ${S.jobs[k]}</span>`).join('') || '<span class="muted">aucun poste de travail</span>'}${S.idle > 0 ? `<span class="job42">😴 ${S.idle} sans poste</span>` : ''}</div>
        <div style="display:grid;grid-template-columns:auto 1fr;gap:2px 8px;align-items:center"><span>🛋 Confort</span>${bar(cl01((S.comfort - 1) / 2 * 0.7 + 0.3))}<span>🌳 Loisirs</span>${bar(S.leisure)}<span>💼 Emploi</span>${bar(S.employ)}</div>
        <div class="muted" style="font-size:11px">Confort : améliore les habitats. Loisirs : un niveau de parc pour 8 habitants. Emploi : 3 postes par niveau de foreuse, serre, labo, atelier, garage, usine à O₂ ou silo. Le jour, les colons vont à leur poste (couleur du brassard) ; la nuit, ils rentrent dormir.</div></div>`; } };
  window.LIFE42 = LIFE; window.GROW42 = (v, c) => { try { return LIFE.stats(v, B.ensureLayout(v)).grow; } catch (e) { return 1; } };

  /* ======================================================================
     C. STATION ORBITALE MODULAIRE
     ====================================================================== */
  const MODS = {
    hab: { ic: '🛏', n: 'Quartiers', met: 4, d: '+4 couchettes et du confort pour l\'équipage.' },
    labo: { ic: '🔬', n: 'Laboratoire orbital', met: 5, d: '+1 🔬 par jour (+2 avec équipage à bord).' },
    sol: { ic: '☀', n: 'Ailes solaires', met: 2, d: '+2 ⚡/s pour la station.' },
    dock: { ic: '⚓', n: 'Port d\'amarrage', met: 3, d: 'Terminus pour les lignes de cargo, stockage de 20 t de métaux.' },
    coupole: { ic: '🪟', n: 'Coupole', met: 2, d: 'Grande vue sur la planète : moral de l\'équipage.' },
    serre: { ic: '🌱', n: 'Serre orbitale', met: 4, d: 'Produit des vivres à bord.' },
    atelier: { ic: '🛠', n: 'Atelier orbital', met: 4, d: 'Les modules suivants se montent 25 % plus vite.' } };
  const STN = {
    MODS, list: v => v.stn41 || (v.stn41 = []), built: v => (v.stn41 || []).filter(m => !m.b1), hasDock: v => STN.built(v).some(m => m.k === 'dock'),
    metCap: v => 5 + 20 * STN.built(v).filter(m => m.k === 'dock').length,
    can(v) { if (!v || v.dead || v.landed || v.kind !== 'ship') return 'Il faut un vaisseau en orbite.'; const b = BODIES[v.body], alt = Math.hypot(v.x, v.y) - b.R; if (alt < Math.max(b.atmo || 0, 8000)) return 'Monte au-dessus de l\'atmosphère (orbite stable).'; if (!B.builderInfo(v) && !sandboxOn()) return 'Il faut un équipage ou des robots constructeurs à bord.'; return ''; },
    time(v, k) { const BI = B.builderInfo(v), f = BI ? BI.f : 1, at = STN.built(v).some(m => m.k === 'atelier') ? 0.75 : 1; return MODS[k].met * 0.5 * f * at * DAY; },
    pay(v, met) { if (sandboxOn()) return true; const fromStore = Math.min(v.stn41m || 0, met); let rest = met - fromStore; const vm = typeof resTotal === 'function' ? Math.min(resTotal(v, 'MET') || 0, rest) : 0; rest -= vm;
      if (rest > 1e-6) { if (usesFunds()) { const cost = Math.ceil(rest * 40000); if (G.funds < cost) { toast('Pas assez de métaux ni de fonds (' + money(cost) + ').'); return false; } G.funds -= cost; } else if (usesScience()) { const cost = Math.ceil(rest); if (G.science < cost) { toast('Pas assez de métaux ni de 🔬 (' + cost + ').'); return false; } G.science -= cost; } }
      v.stn41m = (v.stn41m || 0) - fromStore; if (vm > 0 && typeof resDraw === 'function') resDraw(v, 'MET', vm); return true; },
    add(v, k) { const why = STN.can(v); if (why) { toast(why); return; } const L = STN.list(v); if (L.length >= 12) { toast('12 modules au maximum.'); return; } if (!STN.pay(v, MODS[k].met)) return;
      const t = U().t, dur = sandboxOn() ? 0 : STN.time(v, k); L.push({ k, s: L.length, b0: t, b1: dur ? t + dur : 0 }); logEvent('🛰 ' + v.name + ' : module ' + MODS[k].n + (dur ? ' en montage' : ' ajouté')); toast(MODS[k].ic + ' ' + MODS[k].n + (dur ? ' : montage ' + fmtT(dur) : ' ajouté')); save(); },
    tick() { const t = U().t; for (const v of live()) { if (!v.stn41 || !v.stn41.length) continue; for (const m of v.stn41) if (m.b1 && t >= m.b1) { m.b1 = 0; note('🛰 Station <b>' + esc(v.name) + '</b> : ' + MODS[m.k].ic + ' ' + MODS[m.k].n + ' terminé.'); save(); }
        const last = v.stn41t || t, dd = (t - last) / DAY; v.stn41t = t; if (dd <= 0 || dd > 400) continue; const bl = STN.built(v), n = k => bl.filter(m => m.k === k).length;
        if (n('labo') && usesScience()) { v.stn41sci = (v.stn41sci || 0) + n('labo') * ((v.crew || []).length ? 2 : 1) * dd; const w = Math.floor(v.stn41sci); if (w >= 1) { v.stn41sci -= w; G.science += w; } }
        if (n('sol') && typeof resAdd === 'function') resAdd(v, 'EC', n('sol') * 2 * dd * DAY); } } };
  window.STN42 = STN; setInterval(() => { try { STN.tick(); } catch (e) { console.error(e); } }, 2000);
  // rendu 3D des modules autour du vaisseau
  function localBox(obj) { obj.updateMatrixWorld(true); const inv = obj.matrixWorld.clone().invert(), bx = new T.Box3(), tb = new T.Box3(), M4 = new T.Matrix4();
    obj.traverse(o => { if (!o.isMesh || o.userData.stn42 || (o.parent && o.parent.userData.stn42)) return; let p = o; while (p && p !== obj) { if (p.userData.stn42) return; p = p.parent; } if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); tb.copy(o.geometry.boundingBox).applyMatrix4(M4.multiplyMatrices(inv, o.matrixWorld)); bx.union(tb); }); return bx; }
  let SPK = null; function stationTick(F) { if (!F.vmeshes) return; for (const [id, e] of F.vmeshes) { const v = vById(id); if (!v || !v.stn41 || !v.stn41.length || !e.obj.visible) continue; const key = JSON.stringify(v.stn41.map(m => [m.k, m.b1 ? 1 : 0]));
      let g = e.obj.userData.stn42g; if (!g || g.userData.key !== key || g.parent !== e.obj) { if (g && g.parent) g.parent.remove(g); g = buildStation(e.obj, v); g.userData.key = key; e.obj.userData.stn42g = g; }
      const tt = performance.now() / 1000; for (const s of g.userData.blink) s.visible = Math.sin(tt * 9 + s.userData.ph) > 0.2; for (const r of g.userData.spin42) r.rotation.x = tt * 0.15; } }
  function buildStation(obj, v) { const m = GFX.v40.mats(), put = GFX.v40.put, g = new T.Group(); g.userData.stn42 = 1; g.userData.blink = []; g.userData.spin42 = [];
    const bx = localBox(obj), c = bx.isEmpty() ? new T.Vector3() : bx.getCenter(new T.Vector3()), sz = bx.isEmpty() ? new T.Vector3(2, 4, 2) : bx.getSize(new T.Vector3()), w = Math.max(sz.x, sz.z), sc = Math.max(0.45, Math.min(1.6, w / 2.4));
    g.position.copy(c); g.scale.setScalar(sc); obj.add(g); const L = v.stn41, half = w / 2 / sc + 1.2; let ext = 0;
    const wire = new T.MeshBasicMaterial({ color: 0x7fd4ff, wireframe: true, transparent: true, opacity: 0.55 }), spark = new T.MeshBasicMaterial({ color: 0xfff0b0 });
    L.forEach((md, i) => { const side = i % 2 ? 1 : -1, n = Math.floor(i / 2), x = side * (half + 2.1 + n * 4.3); ext = Math.max(ext, Math.abs(x) + 2); const mg = new T.Group(); mg.position.set(x, 0, 0); g.add(mg); const wip = !!md.b1;
      const mt = k => wip ? wire : m[k], cylX = (r, l, mat, ox) => { const o = put(mg, new T.CylinderGeometry(r, r, l, 20), mat, ox || 0, 0, 0); o.rotation.z = Math.PI / 2; return o; };
      if (md.k === 'sol') { put(mg, new T.BoxGeometry(3.6, 0.25, 0.25), mt('lat'), 0, 0, 0); for (const s2 of [-1, 1]) { const p = put(mg, new T.BoxGeometry(3.2, 0.06, 2.6), mt('solar'), 0, 0, s2 * 1.6); g.userData.spin42.push(p); } }
      else { cylX(1.25, 3.4, mt(md.k === 'hab' || md.k === 'coupole' ? 'hull' : md.k === 'serre' ? 'hullG' : 'hull'));
        if (!wip) { for (const s2 of [-1, 1]) { const r = put(mg, new T.TorusGeometry(1.27, 0.09, 6, 20), m.metal, s2 * 1.55, 0, 0); r.rotation.y = Math.PI / 2; }
          if (md.k === 'hab') for (let q = 0; q < 4; q++) put(mg, new T.BoxGeometry(0.4, 0.2, 0.05), m.winB, -1 + q * 0.66, 0.4, 1.24);
          if (md.k === 'labo') { put(mg, new T.CylinderGeometry(0.05, 0.05, 1.2, 6), m.metal, 0, 1.8, 0); const d = put(mg, new T.SphereGeometry(0.7, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), m.hull, 0, 2.5, 0); d.rotation.x = -0.7; }
          if (md.k === 'dock') { const rg = put(mg, new T.TorusGeometry(0.8, 0.14, 8, 20), m.yellow, side * 1.9, 0, 0); rg.rotation.y = Math.PI / 2; const cn = put(mg, new T.CylinderGeometry(0.8, 1.2, 0.6, 18), m.hullG, side * 1.75, 0, 0); cn.rotation.z = side * Math.PI / 2; }
          if (md.k === 'coupole') put(mg, new T.SphereGeometry(1.0, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, 0, 1.15, 0);
          if (md.k === 'serre') for (let q = 0; q < 3; q++) put(mg, new T.BoxGeometry(0.7, 0.3, 0.05), m.grow, -0.9 + q * 0.9, 0.2, 1.24);
          if (md.k === 'atelier') { put(mg, new T.BoxGeometry(0.2, 1.6, 0.2), m.yellow, 0.6, 1.9, 0, 0, 0, 0.5); put(mg, new T.BoxGeometry(0.16, 1.2, 0.16), m.yellow, 1.2, 2.7, 0, 0, 0, -0.6); }
          const bl = put(mg, new T.SphereGeometry(0.1, 6, 4), m.beacon, 0, 1.35, 0); bl.userData.ph = i; g.userData.blink.push(bl); }
        else for (let q = 0; q < 4; q++) { const sp = put(mg, new T.SphereGeometry(0.09, 6, 4), spark, -1 + q * 0.7, 1.2, 0.4); sp.userData.ph = q * 1.7 + i; g.userData.blink.push(sp); } } });
    if (ext) { put(g, new T.BoxGeometry(ext * 2, 0.35, 0.35), m.lat, 0, 0, 0); put(g, new T.BoxGeometry(ext * 2, 0.35, 0.35), m.lat, 0, 0, 0.0).rotation.x = Math.PI / 4; }
    return g; }
  function openStation(v) { const L = STN.list(v), why = STN.can(v), t = U().t, bl = STN.built(v), BI = B.builderInfo(v);
    let h = `<p class="muted" style="font-size:12px">Ajoute des modules un par un autour de ton vaisseau : ils apparaissent en 3D sur une poutre. ${BI ? esc(BI.txt) : sandboxOn() ? 'Bac à sable : montage instantané.' : ''}</p>`;
    h += `<div class="card" style="font-size:12px">🔩 Stock de la station : ${fx(v.stn41m || 0, 1)} / ${STN.metCap(v)} t · ${bl.length} module(s)${STN.hasDock(v) ? ' · ⚓ terminus de cargo' : ''}<br><span class="muted">Payé d'abord avec ce stock, puis avec le métal à bord, puis ${usesFunds() ? 'en fonds (' + money(40000) + '/t)' : usesScience() ? 'en 🔬 (1/t)' : 'gratuitement'}.</span></div>`;
    if (L.length) h += '<div class="card">' + L.map(md => `<div style="font-size:13px;margin:3px 0">${MODS[md.k].ic} ${esc(MODS[md.k].n)} ${md.b1 ? '<span class="muted">— montage, prêt dans ' + fmtT(Math.max(0, md.b1 - t)) + '</span>' : '✅'}</div>`).join('') + '</div>';
    h += why ? `<p style="color:#ff8a6a;font-size:13px">⛔ ${esc(why)}</p>` : `<div class="stm42">${Object.keys(MODS).map(k => `<button data-m="${k}">${MODS[k].ic} ${esc(MODS[k].n)}<small>${MODS[k].met} t · ${sandboxOn() ? 'instantané' : fmtT(STN.time(v, k))}</small><small>${esc(MODS[k].d)}</small></button>`).join('')}</div>`;
    h += `<button id="stIn" class="btn-accent" style="width:100%;margin-top:8px">👀 Visiter la station</button>`;
    sheet('🛰 Station ' + esc(v.name), h, Bx => { Bx.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { STN.add(v, b.dataset.m); openStation(v); }); Bx.querySelector('#stIn').onclick = () => { closeSheet(); B41.openInterior(v, null); }; }); }
  window.openStation42 = openStation;

  /* ======================================================================
     D. AVANT-POSTES, RÉSEAU, BASES SOUS LA GLACE
     ====================================================================== */
  const isOutpost = v => colonyV(v) && !(v.crew || []).length && !(G.col[v.id].pop > 0);
  function linkNearest(v) { const cands = live().filter(o => o !== v && colonyV(o) && !isOutpost(o) && B41.LOGI.ep(o) && B41.LOGI.ep(o).ok); if (!B41.LOGI.ep(v).ok) { toast('Il faut d\'abord une aire d\'atterrissage à l\'avant-poste.'); return; } if (!cands.length) { toast('Aucune colonie habitée avec une aire d\'atterrissage.'); return; }
    const d = o => (o.body === v.body ? 0 : BODIES[o.body].sys === BODIES[v.body].sys ? 1e6 : 1e9) + Math.hypot(o.x - v.x, o.y - v.y), best = cands.sort((a, b) => d(a) - d(b))[0];
    G.lines41 = G.lines41 || []; G.lines41.push({ id: Date.now() % 1e9, a: v.id, b: best.id, amt: 2, every: 10, next: U().t, on: true }); note('🔗 Avant-poste <b>' + esc(v.name) + '</b> relié à <b>' + esc(best.name) + '</b> : 2 t tous les 10 jours.'); save(); }
  function digIce(v) { const c = B.ensureLayout(v); if (c.ice42 || c.iceAt) return; const BI = B.builderInfo(v); if (!BI && !sandboxOn()) { toast('Il faut un équipage ou des robots sur place.'); return; } if (!B.payMet(v, c, 10, false)) return; c.iceAt = U().t + (sandboxOn() ? 0 : 5 * DAY * (BI ? BI.f : 1)); toast('🧊 Creusement sous la glace lancé.'); save(); }
  setInterval(() => { try { const t = U().t; for (const id in (G.col || {})) { const c = G.col[id]; if (c.iceAt && t >= c.iceAt) { c.iceAt = 0; c.ice42 = 1; const v = vById(+id); note('🧊 <b>' + esc(v ? v.name : 'Base') + '</b> est maintenant sous la glace : abri, tunnels éclairés, et la glace fondue donne de l\'oxygène (+2 air par habitat).'); save(); } } } catch (e) { console.error(e); } }, 2500);
  function network() { const nodes = live().filter(v => { const e = B41.LOGI.ep(v); return e; }), L = G.lines41 || [], tr = G.transit41 || []; if (!nodes.length) return '<p class="muted" style="font-size:12px">Aucun terminus pour l\'instant.</p>';
    const bodies = [...new Set(nodes.map(v => v.body))], W = 320, rowH = 46, H = bodies.length * rowH + 16, pos = {};
    bodies.forEach((bid, r) => { const ns = nodes.filter(v => v.body === bid); ns.forEach((v, k) => { pos[v.id] = [110 + (k + 0.5) * (W - 120) / ns.length, 16 + r * rowH + rowH / 2]; }); });
    let svg = `<svg viewBox="0 0 ${W} ${H}">`; bodies.forEach((bid, r) => { svg += `<text x="8" y="${20 + r * rowH + rowH / 2}">${esc(BODIES[bid].name)}</text><line x1="100" x2="${W - 6}" y1="${16 + r * rowH + rowH / 2}" y2="${16 + r * rowH + rowH / 2}" stroke="rgba(255,255,255,.08)"/>`; });
    for (const l of L) { const a = pos[l.a], b = pos[l.b]; if (!a || !b) continue; const mv = tr.some(x => x.line === l.id), mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - 18; svg += `<path d="M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}" fill="none" stroke="${l.on ? '#ff8a3d' : '#556'}" stroke-width="2" stroke-dasharray="${mv ? '6 4' : 'none'}" class="${mv ? 'mv' : ''}"/>`; }
    for (const v of nodes) { const p = pos[v.id], e = B41.LOGI.ep(v), col = e.st ? '#7fd4ff' : isOutpost(v) ? '#c0a0ff' : '#8fe8a8'; svg += `<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="${col}" stroke="${e.ok ? '#fff' : '#f55'}" stroke-width="1.5"/><text x="${p[0]}" y="${p[1] + 17}" text-anchor="middle">${esc(v.name.slice(0, 14))}</text>`; }
    return `<div class="net42">${svg}</svg><div class="muted" style="font-size:11px">🟢 colonie · 🟣 avant-poste robotisé · 🔵 station · contour rouge : terminus incomplet · pointillés animés : cargo en route</div></div>`; }
  // enrichit le tableau des flux
  const _sheet = window.sheet; window.sheet = function (title, html, fn) { if (typeof title === 'string' && title.indexOf('Flux des colonies') >= 0) { try { html = enrichFlux(html); const f0 = fn; fn = Bx => { if (f0) f0(Bx); Bx.querySelectorAll('[data-ol]').forEach(b => b.onclick = () => { linkNearest(vById(+b.dataset.ol)); B41.openFlux(); }); Bx.querySelectorAll('[data-ice]').forEach(b => b.onclick = () => { digIce(vById(+b.dataset.ice)); B41.openFlux(); }); }; } catch (e) { console.error(e); } } return _sheet.call(this, title, html, fn); };
  try { if (typeof sheet === 'function' && sheet !== window.sheet) sheet = window.sheet; } catch (e) { }
  function enrichFlux(h) { for (const v of live().filter(colonyV)) { const c = B.ensureLayout(v), tag = `<b>${esc(v.name)}</b>`, mk = `<!--L42:${v.id}-->`, j = h.indexOf(mk); if (j < 0) continue;
      let add = LIFE.card(v, c); if (isOutpost(v)) add += `<div style="margin-top:6px;font-size:12px">🤖 <b>Avant-poste robotisé</b> (personne à bord)</div><button data-ol="${v.id}" style="width:100%;margin-top:4px">🔗 Relier à la colonie la plus proche</button>`;
      if ({ glacia: 1, nevee: 1 }[v.body]) add += c.ice42 ? '<div style="font-size:12px;margin-top:6px">🧊 Base sous la glace : +2 air par habitat</div>' : c.iceAt ? `<div style="font-size:12px;margin-top:6px">🧊 Creusement en cours : ${fmtT(Math.max(0, c.iceAt - U().t))}</div>` : `<button data-ice="${v.id}" style="width:100%;margin-top:6px">🧊 Creuser sous la glace (10 t, 5 jours) : abri, tunnels, +2 air par habitat</button>`;
      if (isOutpost(v)) h = h.replace(tag, tag + ' <small>🤖</small>'); h = h.slice(0, j) + add + h.slice(j); }
    const k = h.indexOf('<div class="sec">📦 Lignes de cargo</div>'); if (k >= 0) h = h.slice(0, k) + '<div class="sec">🗺 Réseau</div>' + network() + h.slice(k); return h; }

  /* impact de comète : éclair si on est sur place */
  function impactTick(F, act, b) { const I = window.IMPACT42; if (!I || !act || act.body !== I.body) return; const k = (performance.now() - I.at) / 1000; if (k > 4) { window.IMPACT42 = null; return; } F.amb.intensity += Math.max(0, 1.6 * (1 - k / 4)); if (k < 0.1) try { toast('☄ Impact de comète à l\'horizon !'); Hap.tick(40); } catch (e) { } }

  /* bouton station en vol */
  const side = document.querySelector('#sideBtns');
  if (side) { const b = document.createElement('button'); b.id = 'bSt42'; b.className = 'hidden'; b.textContent = '🛰'; b.setAttribute('aria-label', 'Station'); b.onclick = () => { const a = activeV(); if (a) openStation(a); }; side.appendChild(b);
    setInterval(() => { const a = activeV(); b.classList.toggle('hidden', !(inFlight() && a && a.kind === 'ship' && !a.landed && !a.dead && (B.builderInfo(a) || (a.stn41 && a.stn41.length) || sandboxOn()))); }, 700); }
  window.LIFE42API = { LIFE, STN, openStation, network, linkNearest, digIce, isOutpost };
})();
