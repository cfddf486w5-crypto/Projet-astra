/* ==========================================================================
   v41 — CONSTRUIRE SUR PLACE, LOGISTIQUE, INTÉRIEURS, TERRAFORMATION
   A. Chantier 3D : on pose les bâtiments au doigt sur le vrai terrain, on les
      tourne, on trace routes et couloirs, on terrasse, on améliore (niv. 1→3).
   B. Logistique : la foreuse remplit un tas de minerai, les rovers du garage le
      transportent jusqu'au stock. Ils s'usent et tombent en panne (usure,
      jamais au hasard). Lignes de cargo automatiques entre colonies.
   C. Intérieurs façon maquette (habitat, serre, labo, atelier, etc., et
      capsules/stations en orbite) et actions de sortie dans la base.
   D. Terraformation de Rubra (années), puis Glacia et Névée (décennies, comètes).
   E. Compteur d'images/s, allègement automatique, ambiance sonore des bases,
      heure du jour réglable en mode photo.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || !window.BASE) return;
  const inFlight = () => typeof screen !== 'undefined' && screen === 'flight', T = THREE, B = window.BASE, fx = (n, d) => Number(n).toFixed(d == null ? 0 : d), cl01 = x => Math.max(0, Math.min(1, x));
  const live = () => U().vessels.filter(v => !v.dead && !v.friend);
  const colonyV = v => !!(v && G.col && G.col[v.id] && v.landed && !v.dead);
  const grpOf = vid => { const R = GFX.v40 && GFX.v40.ROOTS; if (!R) return null; for (const g of R) if (g.parent && g.userData.u40 && g.userData.u40.hv === vid) return g; return null; };
  const sandboxOn = () => typeof sandbox === 'function' && sandbox();
  window.LANDEV = window.LANDEV || {};

  /* ---------------- styles ---------------- */
  const st = document.createElement('style'); st.textContent = `
  #ch41{position:fixed;left:0;right:0;bottom:0;z-index:14;padding:8px 8px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(rgba(6,9,18,0),rgba(6,9,18,.92) 24%);pointer-events:none}
  #ch41 *{pointer-events:auto} #ch41 .h41{font-size:12px;color:#ffd24a;margin:0 4px 6px;text-shadow:0 1px 4px #000;pointer-events:none}
  #ch41 .r41{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none} #ch41 .r41::-webkit-scrollbar{display:none}
  #ch41 button{flex:0 0 auto;font-size:12px;padding:6px 9px;border-radius:12px;background:rgba(17,26,44,.92);border:1px solid rgba(120,170,230,.35);color:#e8f1ff}
  #ch41 button.on{background:#ff8a3d;border-color:#ffb07a;color:#180c02;font-weight:700} #ch41 button small{display:block;opacity:.7;font-size:10px}
  #ch41 .conf{display:flex;gap:8px;margin-top:6px} #ch41 .conf button{flex:1;font-size:14px;padding:10px}
  #ch41 .s41{font:11px 'JetBrains Mono',monospace;color:#cfe0f5;margin:0 4px 6px;pointer-events:none}
  html.ch41 #hud, html.ch41 .navball, html.ch41 #thrWrap, html.ch41 #bStage, html.ch41 #flightBtns{opacity:.15;pointer-events:none}
  #int41{position:fixed;inset:0;z-index:9000;background:#05070d} #int41 canvas{width:100%;height:100%;display:block;touch-action:none}
  #int41 .top{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top)) 14px 30px;background:linear-gradient(rgba(5,7,13,.92),rgba(5,7,13,0));color:#fff}
  #int41 .top b{font-size:19px} #int41 .top small{display:block;color:#9fc3e8;font-size:12px;margin-top:3px}
  #int41 .x{position:absolute;right:12px;top:calc(10px + env(safe-area-inset-top));font-size:18px;padding:6px 12px;border-radius:12px}
  #int41 .tb41{position:absolute;left:0;right:0;bottom:0;padding:10px 10px calc(10px + env(safe-area-inset-bottom));display:flex;flex-wrap:nowrap;gap:6px;overflow-x:auto;scrollbar-width:none;background:linear-gradient(rgba(5,7,13,0),rgba(5,7,13,.9))}
  #int41 .tb41 button{flex:0 0 auto;white-space:nowrap;font-size:12px;padding:6px 10px;border-radius:12px} #int41 .tb41 button.on{background:#ff8a3d;color:#180c02}
  #fps41{position:fixed;left:6px;top:calc(4px + env(safe-area-inset-top));z-index:99990;font:11px 'JetBrains Mono',monospace;color:#9fffc0;background:rgba(0,0,0,.45);padding:2px 6px;border-radius:6px;pointer-events:none}
  #ph41{display:flex;align-items:center;gap:8px;padding:4px 8px;font-size:12px;color:#fff} #ph41 input{flex:1}
  .bar41{height:8px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden;margin:4px 0} .bar41>i{display:block;height:100%;background:linear-gradient(90deg,#ff8a3d,#6fe08a)}
  .flux41 td{padding:2px 4px;font-size:12px} .flux41 .bad{color:#ff8a6a} .flux41 .ok{color:#8fe8a8}`;
  document.head.appendChild(st);

  /* ======================================================================
     A. CHANTIER 3D SUR PLACE
     ====================================================================== */
  const CH = { on: false, v: null, opt: {}, tool: 'build', k: 'hab', r: 0, sel: null, linkA: null, route: null, drag: null };
  const pieceName = k => { const p = B.pieceOf(k); return p ? p.ic + ' ' + p.n : k; };
  const hudEl = () => document.getElementById('ch41');
  function localHit(cx, cy) { const g = grpOf(CH.v.id), F = GFX.F, cv = document.getElementById('gl'); if (!g || !F || !cv) return null; const r = cv.getBoundingClientRect();
    const ndc = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(ndc, F.cam);
    g.updateMatrixWorld(true); const inv = new T.Matrix4().copy(g.matrixWorld).invert(), ray = rc.ray.clone().applyMatrix4(inv), hAt = g.userData.hAt || (() => 0); if (Math.abs(ray.direction.y) < 1e-4) return null;
    let y = 0, p = null; for (let n = 0; n < 3; n++) { const t = (y - ray.origin.y) / ray.direction.y; if (t < 0) return null; p = ray.origin.clone().addScaledVector(ray.direction, t); y = hAt(p.x); }
    return { i: Math.round(p.x / B.CELL), j: Math.round(p.z / B.CELL), p }; }
  function itemAt(i, j) { const c = B.ensureLayout(CH.v); return c && B.occupied(c, i, j); }
  function refreshGhost() { if (!CH.on) return; const g = grpOf(CH.v.id); if (!g) return;
    if (CH.tool === 'build' && CH.sel) { const ok = B.placeOk(CH.v, CH.k, CH.sel.i, CH.sel.j).ok; GFX.v40.ghost(g, CH.k, 1, CH.sel.i, CH.sel.j, CH.r, ok); }
    else if ((CH.tool === 'link' && CH.linkA) || (CH.tool === 'terr' && CH.sel)) { const s = CH.linkA || CH.sel; GFX.v40.ghost(g, 'route', 1, s.i, s.j, 0, true); }
    else GFX.v40.ghost(null); }
  function hint() { const c = B.ensureLayout(CH.v); if (!c) return ''; const R = B.rates(CH.v, c), BI = B.builderInfo(CH.v);
    return `🔩 ${fx(c.met || 0, 1)}/${B.metCap(c)} t · ⛏ tas ${fx(c.ore || 0, 1)} t · ⚡ ${fx(R.ec, 1)}/s · 🏗 ${c.layout.length} · ${BI ? (BI.who === 'robot' ? '🤖 robots (2,5× plus lent)' : '👷 équipage') : (sandboxOn() ? 'bac à sable' : '⛔ personne pour bâtir')}`; }
  const TOOLS = [['cam', '🎯 Centrer'], ['build', '🏗 Bâtir'], ['route', '🛣 Route'], ['link', '🔗 Couloir'], ['terr', '⛰ Terrasser'], ['up', '⬆ Améliorer'], ['look', '🔍 Inspecter'], ['rot', '🔄 Tourner'], ['del', '🗑 Retirer']];
  const TOOLHINT = { build: 'Choisis une pièce, puis touche le sol pour la placer. Glisse un doigt pour tourner la vue, deux pour zoomer.', route: 'Glisse le doigt sur le sol pour tracer une route (0,2 t par case).', link: 'Touche un premier bâtiment, puis un second : un couloir pressurisé les relie (0,3 t / 10 m). Touche à nouveau deux bâtiments reliés pour retirer le couloir.', terr: 'Touche une case pour l\'aplanir (0,3 t). Les chantiers sur terrain aplani vont 25 % plus vite. Touche encore pour annuler.', up: 'Touche un bâtiment pour le faire passer au niveau suivant : plus de production et un nouveau modèle.', look: 'Touche un bâtiment pour voir sa fiche, entrer dedans ou l\'améliorer.', rot: 'Touche un bâtiment pour le tourner d\'un quart de tour.', del: 'Touche un bâtiment pour le démonter (rend 50 % des métaux).' };
  function drawHud() { let h = hudEl(); if (!CH.on) { if (h) h.remove(); return; } if (!h) { h = document.createElement('div'); h.id = 'ch41'; document.body.appendChild(h); }
    const keys = B.PIECE_KEYS(), p = B.pieceOf(CH.k), ok = CH.sel && CH.tool === 'build' ? B.placeOk(CH.v, CH.k, CH.sel.i, CH.sel.j) : null;
    h.innerHTML = `<div class="s41">${hint()}</div><div class="h41">${CH.tool === 'build' && CH.sel ? (ok.ok ? p.ic + ' ' + esc(p.n) + ' — ' + fx(p.met * (CH.opt.eva ? 0.8 : 1), 1) + ' t · ' + esc(p.d) : '⛔ ' + esc(ok.why)) : esc(TOOLHINT[CH.tool])}</div>
      ${CH.tool === 'build' ? `<div class="r41">${keys.map(k => { const q = B.pieceOf(k); return `<button data-k="${k}" class="${CH.k === k ? 'on' : ''}">${q.ic} ${esc(q.n)}<small>${fx(q.met * (CH.opt.eva ? 0.8 : 1), 1)} t</small></button>`; }).join('')}</div>` : ''}
      <div class="r41">${TOOLS.map(([k, l]) => `<button data-t="${k}" class="${CH.tool === k ? 'on' : ''}">${l}</button>`).join('')}<button data-t="flux">📦 Flux</button><button data-t="plan">🗺 Plan 2D</button><button data-t="quit">✖ Quitter</button></div>
      ${CH.tool === 'build' && CH.sel ? `<div class="conf"><button data-c="rot">🔄 Tourner</button><button data-c="ok" class="btn-accent" ${ok.ok ? '' : 'disabled'}>✅ Construire</button><button data-c="no">Annuler</button></div>` : ''}`;
    h.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { CH.k = b.dataset.k; refreshGhost(); drawHud(); });
    h.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = b.dataset.t; if (t === 'quit') return chantierOff(); if (t === 'flux') return openFlux(); if (t === 'plan') { const v = CH.v, o = CH.opt; chantierOff(); return openBasePlan(v, o); } if (t === 'cam') { CH.focus = !CH.focus; toast(CH.focus ? '🎯 Caméra sur la base' : '🎯 Caméra sur le vaisseau'); return; } CH.tool = t; CH.sel = null; CH.linkA = null; refreshGhost(); drawHud(); });
    h.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const c = b.dataset.c; if (c === 'rot') { CH.r = (CH.r + 1) % 4; refreshGhost(); return; } if (c === 'no') { CH.sel = null; refreshGhost(); drawHud(); return; }
      if (c === 'ok' && CH.sel) { const it = B.place(CH.v, CH.k, CH.sel.i, CH.sel.j, CH.r, CH.opt); if (it) { CH.sel = null; refreshGhost(); } drawHud(); } }); }
  function tap(cx, cy) { const hit = localHit(cx, cy); if (!hit) return; const { i, j } = hit, v = CH.v, at = itemAt(i, j);
    if (Math.abs(i) > B.H || Math.abs(j) > B.H) { toast('Hors du terrain de la base (13 × 13 cases de 10 m).'); return; }
    switch (CH.tool) {
      case 'build': CH.sel = { i, j }; break;
      case 'terr': CH.sel = { i, j }; B.terrace(v, i, j, CH.opt); toast(B.isTerr(B.ensureLayout(v), i, j) ? '⛰ Case aplanie.' : 'Terrassement annulé.'); break;
      case 'up': if (at) B.upgrade(v, at, CH.opt); break;
      case 'rot': if (at) { at.r = ((at.r || 0) + 1) % 4; save(); } break;
      case 'del': if (at) { const p = B.pieceOf(at.k); confirmBox('Démonter ' + p.n + ' ?', () => { B.removeIt(v, at); drawHud(); }); } break;
      case 'look': if (at) openCard(v, at); break;
      case 'link': { const node = at || (i === B.SHIP[0] && j === B.SHIP[1] ? { i, j, k: 'ship' } : null); if (!node) { toast('Touche un bâtiment.'); break; }
        if (!CH.linkA) { CH.linkA = { i: node.i, j: node.j }; toast('🔗 Premier bâtiment choisi : touche le second.'); } else { if (CH.linkA.i !== node.i || CH.linkA.j !== node.j) B.link(v, CH.linkA, node, CH.opt); CH.linkA = null; } break; }
    }
    try { Hap.tick(8); } catch (e) { } refreshGhost(); drawHud(); }
  function confirmBox(msg, ok) { if (typeof modal === 'function') { try { modal('<p>' + esc(msg) + '</p>', [{ label: 'Oui', cls: 'btn-accent', fn: ok }, { label: 'Non' }]); return; } catch (e) { } } if (window.confirm(msg)) ok(); }
  // routes tracées au doigt
  const _orb = GFX.flightOrbit; GFX.flightOrbit = function (dx, dy) { if (CH.on && CH.tool === 'route' && CH.drag) return; return _orb.apply(this, arguments); };
  addEventListener('pointerdown', e => { if (!CH.on || CH.tool !== 'route' || e.target.closest('#ch41')) return; if (e.target.id !== 'gl' && e.target.id !== 'scr-flight') return; CH.drag = { cells: [], id: e.pointerId }; routeAdd(e); }, true);
  addEventListener('pointermove', e => { if (CH.drag && e.pointerId === CH.drag.id) routeAdd(e); }, true);
  addEventListener('pointerup', e => { if (!CH.drag || e.pointerId !== CH.drag.id) return; const cells = CH.drag.cells; CH.drag = null; GFX.v40.ghost(null); if (!cells.length) return;
    let n = 0; for (let q = 0; q < cells.length; q++) { const a = cells[q], b2 = cells[q + 1] || cells[q - 1], r = b2 && b2.i !== a.i ? 1 : 0; if (itemAt(a.i, a.j) || (a.i === B.SHIP[0] && a.j === B.SHIP[1])) continue; const ch = B.placeOk(CH.v, 'route', a.i, a.j); if (!ch.ok) continue;
      const it = B.place(CH.v, 'route', a.i, a.j, r, CH.opt); if (!it) break; n++; } if (n) toast('🛣 ' + n + ' case(s) de route posées.'); drawHud(); }, true);
  function routeAdd(e) { const h = localHit(e.clientX, e.clientY); if (!h) return; const L = CH.drag.cells, last = L[L.length - 1]; if (last && last.i === h.i && last.j === h.j) return;
    if (last) { let { i, j } = last; while (i !== h.i || j !== h.j) { if (i !== h.i) i += Math.sign(h.i - i); else j += Math.sign(h.j - j); L.push({ i, j }); } } else L.push({ i: h.i, j: h.j });
    const g = grpOf(CH.v.id); if (g) GFX.v40.ghost(g, 'route', 1, h.i, h.j, 0, true); }
  // les touchers en vol vont au chantier quand il est ouvert
  const _pt = window.partTap; if (typeof _pt === 'function') window.partTap = function (x, y) { if (CH.on) { if (CH.tool !== 'route') tap(x, y); return; } return _pt.apply(this, arguments); };
  try { if (typeof partTap === 'function' && partTap !== window.partTap) partTap = window.partTap; } catch (e) { }
  function chantierOn(v, opt) { if (!inFlight()) { toast('Le chantier 3D s\'ouvre en vol, près de la base.'); return; } const a = activeV(); if (!a || a.body !== v.body || Math.hypot(a.x - v.x, a.y - v.y) > 300) { toast('Approche-toi à moins de 300 m de la base.'); return; }
    B.ensureLayout(v); Object.assign(CH, { on: true, v, opt: opt || {}, tool: 'build', sel: null, linkA: null, r: 0, focus: true }); closeSheet(); document.documentElement.classList.add('ch41');
    try { GFX.flightCamReset(); GFX.flightZoom(a === v ? 3.6 : 2.8); GFX.flightOrbit(-140, 40); } catch (e) { } drawHud(); toast('🏗 Chantier 3D : touche le sol pour placer un bâtiment.'); }
  function chantierOff() { CH.on = false; CH.sel = null; CH.linkA = null; CH.drag = null; try { GFX.v40.ghost(null); GFX.flightCamReset(); } catch (e) { } document.documentElement.classList.remove('ch41'); drawHud(); }
  window.chantier3D = chantierOn;
  setInterval(() => { if (!CH.on) return; if (!inFlight() || !CH.v || CH.v.dead) return chantierOff(); const g = grpOf(CH.v.id); if (g && CH.sel && (!g.userData.ghostOK)) { g.userData.ghostOK = 1; refreshGhost(); } const s = hudEl() && hudEl().querySelector('.s41'); if (s) s.textContent = hint(); }, 400);
  // fiche d'un bâtiment
  function openCard(v, it) { const p = B.pieceOf(it.k), c = B.ensureLayout(v), lv = it.lv || 1, canUp = !B.NOUP[it.k] && lv < B.LVMAX && !it.b1, inside = INT_KINDS[it.k];
    const st2 = it.b1 ? (it.up ? '⬆ amélioration en cours' : '🚧 en chantier') + ' — prêt dans ' + fmtT(Math.max(0, it.b1 - U().t)) : '✅ en service';
    sheet(p.ic + ' ' + esc(p.n) + (lv > 1 ? ' · niveau ' + lv : ''), `<p style="font-size:13px">${esc(p.d)}</p><p class="muted" style="font-size:12px">${st2}${B.isTerr(c, it.i, it.j) ? ' · terrain aplani' : ''} · case (${it.i}, ${it.j})</p>
      <div style="font-size:12px;margin:6px 0">Niveau : ${'★'.repeat(lv)}${'☆'.repeat(B.NOUP[it.k] ? 0 : B.LVMAX - lv)}${B.NOUP[it.k] ? ' (pas de niveaux)' : ' — chaque niveau ajoute l\'équivalent d\'un bâtiment de plus'}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${inside && !it.b1 ? '<button id="cdIn" class="btn-accent">🚪 Entrer</button>' : ''}${canUp ? `<button id="cdUp" class="btn-cyan">⬆ Niveau ${lv + 1} (${fx(B.upCost(it) * (CH.opt.eva ? 0.8 : 1), 1)} t)</button>` : ''}<button id="cdRot">🔄 Tourner</button><button id="cdDel">🗑 Démonter</button></div>`,
      Bx => { const q = id => Bx.querySelector(id); if (q('#cdIn')) q('#cdIn').onclick = () => { closeSheet(); openInterior(v, it); }; if (q('#cdUp')) q('#cdUp').onclick = () => { B.upgrade(v, it, CH.opt); closeSheet(); drawHud(); };
        q('#cdRot').onclick = () => { it.r = ((it.r || 0) + 1) % 4; save(); closeSheet(); }; q('#cdDel').onclick = () => { closeSheet(); confirmBox('Démonter ' + p.n + ' ?', () => { B.removeIt(v, it); drawHud(); }); }; }); }

  /* ======================================================================
     B. LOGISTIQUE VISIBLE
     ====================================================================== */
  const ROV_T = 0.5, HAND_T = 0.15, WEAR = 0.02, TRANSIT = (a, b) => a.body === b.body ? 0.3 : BODIES[a.body].sys === BODIES[b.body].sys ? 25 : 180;
  const warned = {};
  const LOGI = window.LOGI = {
    tick(v, c, dd, R) { const nG = B.count(c, 'garage'), want = 2 * nG; c.rov = c.rov || []; while (c.rov.length < want) c.rov.push({ w: 0 }); if (c.rov.length > want) c.rov.length = want;
      const mines = B.count(c, 'mine'), oreCap = 5 * mines + 2; if (R.met) c.ore = Math.min(oreCap, (c.ore || 0) + R.met * dd);
      const working = c.rov.filter(r => r.w < 1), hand = (B.builderInfo(v) ? HAND_T : 0), cap = working.length * ROV_T + hand, room = Math.max(0, B.metCap(c) - (c.met || 0)), hauled = Math.min(c.ore || 0, cap * dd, room);
      c.ore = Math.max(0, (c.ore || 0) - hauled); c.met = (c.met || 0) + hauled; const util = cap > 0 ? hauled / (cap * dd) : 0;
      for (const r of working) { const lim = hand > 0 ? hand : 0; r.w = Math.min(1, r.w + WEAR * dd * Math.max(util, lim ? 0.2 : 0.2) * (util > 0 ? 1 : 0.3)); if (r.w >= 1 && !warned[v.id + 'r']) { warned[v.id + 'r'] = 1; note('🚙 Un rover de <b>' + esc(v.name) + '</b> est en panne (usure) : le minerai s\'accumule. Répare-le en sortie, depuis le tableau des flux, ou avec un garage niveau 2.'); logEvent('🚙 ' + v.name + ' : rover en panne'); } }
      if (c.rov.every(r => r.w < 1)) warned[v.id + 'r'] = 0;
      const gl = nG; if (gl >= 2 && c.rov.some(r => r.w >= 1)) { c.fixAcc = (c.fixAcc || 0) + dd; const per = 10 / (gl - 1); if (c.fixAcc >= per) { c.fixAcc = 0; const r = c.rov.find(q => q.w >= 1); if (r) { r.w = 0; note('🔧 Le garage de ' + esc(v.name) + ' a remis un rover en état.'); } } }
      if (c.fixAt && U().t >= c.fixAt) { c.fixAt = 0; c.rov.forEach(r => { if (r.w >= 1) r.w = 0.05; }); note('🤖 Les robots de ' + esc(v.name) + ' ont réparé les rovers.'); }
      c.flow = { ore: R.met || 0, cap, hauled: hauled / Math.max(1e-6, dd), oreCap, broken: c.rov.length - working.length };
      const tf = B.count(c, 'terraf'); if (tf && B.TFOK[v.body]) { G.tf = G.tf || {}; G.tf[v.body] = Math.min(1, (G.tf[v.body] || 0) + TF.rate(v.body) * tf * dd); TF.check(v.body); } },
    repair(v) { const c = B.ensureLayout(v), br = (c.rov || []).filter(r => r.w >= 1); if (!br.length) { toast('Aucun rover en panne.'); return; }
      const crew = window.crewAt ? crewAt(v) : []; if (crew.length || sandboxOn()) { if (!B.payMet(v, c, 0.1 * br.length, false)) return; br.forEach(r => { r.w = 0; }); toast('🔧 ' + br.length + ' rover(s) réparé(s) par l\'équipage.'); logEvent('🔧 ' + v.name + ' : rovers réparés'); save(); return; }
      if (B.builderInfo(v)) { if (!B.payMet(v, c, 0.1 * br.length, false)) return; c.fixAt = U().t + 2.5 * DAY; toast('🤖 Les robots réparent les rovers : 2,5 jours (robots seuls, plus lents).'); save(); return; }
      toast('Personne sur place pour réparer.'); },
    hasPad: v => (B.ensureLayout(v).layout || []).some(it => it.k === 'pad' && !it.b1),
    // v42 : un terminus est une colonie avec aire d'atterrissage, ou une station en orbite avec un port d'amarrage
    ep(v) { if (!v || v.dead) return null; if (colonyV(v)) { const c = B.ensureLayout(v); return { ok: LOGI.hasPad(v), why: 'il faut une aire d\'atterrissage', met: () => c.met || 0, take: a => { c.met = (c.met || 0) - a; }, room: () => Math.max(0, B.metCap(c) - (c.met || 0)), give: a => { c.met = (c.met || 0) + a; }, st: false }; }
      if (!v.landed && window.STN42 && STN42.built(v).length) { const S = STN42; return { ok: S.hasDock(v), why: 'il faut un port d\'amarrage sur la station', met: () => v.stn41m || 0, take: a => { v.stn41m = (v.stn41m || 0) - a; }, room: () => Math.max(0, S.metCap(v) - (v.stn41m || 0)), give: a => { v.stn41m = (v.stn41m || 0) + a; }, st: true }; } return null; },
    lines() { const t = U().t; G.lines41 = G.lines41 || []; G.transit41 = G.transit41 || [];
      for (const L of G.lines41) { if (!L.on) continue; const a = vById(L.a), b = vById(L.b), A = LOGI.ep(a), Bp = LOGI.ep(b); if (!A || !Bp) continue; if (t < (L.next || 0)) continue;
        L.next = Math.max((L.next || t) + L.every * DAY, t + L.every * DAY * 0.5); if (!A.ok || !Bp.ok) { if (!warned['p' + L.id]) { warned['p' + L.id] = 1; note('📦 Ligne ' + esc(a.name) + ' → ' + esc(b.name) + ' : ' + (A.ok ? Bp.why : A.why) + '.'); } continue; }
        const amt = Math.min(L.amt, A.met()); if (amt < 0.1) { L.short = (L.short || 0) + 1; continue; } L.short = 0;
        if (!sandboxOn()) { if (usesFunds()) { const cost = 15000 + 5000 * amt; if (G.funds < cost) { if (!warned['f' + L.id]) { warned['f' + L.id] = 1; note('📦 Ligne ' + esc(a.name) + ' → ' + esc(b.name) + ' en attente : fonds insuffisants.'); } continue; } G.funds -= cost; } else if (usesScience()) { if (G.science < 3) continue; G.science -= 3; } }
        warned['f' + L.id] = 0; A.take(amt); G.transit41.push({ line: L.id, from: a.id, to: b.id, amt, t0: t, t1: t + TRANSIT(a, b) * DAY }); LANDEV[a.id] = performance.now(); logEvent('📦 Cargo ' + a.name + ' → ' + b.name + ' (' + fx(amt, 1) + ' t)'); }
      for (const X of G.transit41.slice()) { if (t < X.t1) continue; G.transit41.splice(G.transit41.indexOf(X), 1); const b = vById(X.to), Bp = LOGI.ep(b); if (!Bp) continue; const put = Math.min(Bp.room(), X.amt);
        Bp.give(put); LANDEV[b.id] = performance.now(); note('📦 Cargo arrivé à <b>' + esc(b.name) + '</b> : +' + fx(put, 1) + ' t' + (put < X.amt - 0.01 ? ' (' + fx(X.amt - put, 1) + ' t perdues : stockage plein)' : '') + '.'); } } };
  setInterval(() => { try { LOGI.lines(); } catch (e) { console.error(e); } }, 3000);
  function colonies() { return live().filter(v => colonyV(v)); }
  function openFlux() { const C = colonies(); G.lines41 = G.lines41 || []; G.transit41 = G.transit41 || [];
    let h = '<p class="muted" style="font-size:12px">La foreuse remplit un tas de minerai ; les rovers du garage (2 par niveau de garage) l\'apportent aux silos. Sans rover, l\'équipage ou les robots en portent un peu à la main. Les rovers s\'usent avec le travail et finissent par tomber en panne : rien n\'est laissé au hasard.</p>';
    if (!C.length) h += '<div class="card"><p class="muted">Aucune colonie pour l\'instant.</p></div>';
    for (const v of C) { const c = B.ensureLayout(v), f = c.flow || {}, S = colStats(v), pop = v.crew.length + (c.pop || 0), lim = f.ore > f.cap + 1e-6;
      h += `<div class="card"><b>${esc(v.name)}</b> · ${esc(BODIES[v.body].name)} <small class="muted">👥 ${pop}</small><table class="flux41" style="width:100%;margin-top:4px">
        <tr><td>⛏ Foreuse</td><td>${fx(f.ore || 0, 2)} t/j</td><td>tas ${fx(c.ore || 0, 1)}/${f.oreCap || 0} t</td></tr>
        <tr><td>🚙 Transport</td><td class="${lim ? 'bad' : 'ok'}">${fx(f.cap || 0, 2)} t/j</td><td>${(c.rov || []).length} rover(s)${f.broken ? ' · <span class="bad">' + f.broken + ' en panne</span>' : ''}${lim ? ' · <span class="bad">goulot</span>' : ''}</td></tr>
        <tr><td>🔩 Stock</td><td>${fx(c.met || 0, 1)} t</td><td>capacité ${B.metCap(c)} t</td></tr>
        <tr><td>🍞 Vivres</td><td class="${S.food >= pop ? 'ok' : 'bad'}">${S.food}</td><td>pour ${pop} hab.</td></tr><tr><td>💨 Air</td><td class="${S.air >= pop ? 'ok' : 'bad'}">${S.air >= 99 ? 'libre' : S.air}</td><td>pour ${pop} hab.</td></tr></table>
        ${(c.rov || []).length ? `<div style="display:flex;gap:4px;margin:4px 0">${c.rov.map(r => `<div title="usure" style="flex:1"><div class="bar41"><i style="width:${fx(Math.min(1, r.w) * 100)}%;background:${r.w >= 1 ? '#ff5a3a' : 'linear-gradient(90deg,#6fe08a,#ffd24a)'}"></i></div></div>`).join('')}</div>` : ''}
        ${f.broken ? `<button data-fix="${v.id}" class="btn-cyan" style="width:100%">🔧 Réparer (${fx(0.1 * f.broken, 1)} t)</button>` : ''}<!--L42:${v.id}--></div>`; }
    h += '<div class="sec">📦 Lignes de cargo</div>';
    h += G.lines41.length ? G.lines41.map((L, n) => { const a = vById(L.a), b = vById(L.b); if (!a || !b) return ''; const tr = G.transit41.filter(x => x.line === L.id);
      return `<div class="apg"><div class="grow"><b>${esc(a.name)} → ${esc(b.name)}</b><br><small class="muted">${fx(L.amt, 1)} t tous les ${L.every} j · trajet ${fmtT(TRANSIT(a, b) * DAY)}${tr.length ? ' · ' + tr.length + ' en route (arrivée ' + fmtT(Math.max(0, tr[0].t1 - U().t)) + ')' : ''}${L.short ? ' · ⚠ stock vide au départ' : ''}</small></div><button data-lt="${n}">${L.on ? '⏸' : '▶'}</button><button data-ld="${n}">🗑</button></div>`; }).join('') : '<p class="muted" style="font-size:12px">Aucune ligne. Il faut deux terminus : des colonies ou avant-postes avec une aire d\'atterrissage, ou une station en orbite avec un port d\'amarrage.</p>';
    const padded = live().filter(v => { const e = LOGI.ep(v); return e && e.ok; });
    if (padded.length >= 2) h += `<div class="card"><b>➕ Nouvelle ligne</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px"><label style="font-size:12px">Départ<select id="lnA">${padded.map(v => `<option value="${v.id}">${esc(v.name)}${LOGI.ep(v).st ? ' 🛰' : ''}</option>`).join('')}</select></label><label style="font-size:12px">Arrivée<select id="lnB">${padded.map((v, i) => `<option value="${v.id}" ${i === 1 ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <label style="font-size:12px">Charge (t)<input id="lnT" type="number" min="0.5" max="10" step="0.5" value="2"></label><label style="font-size:12px">Tous les (jours)<input id="lnE" type="number" min="1" max="120" value="10"></label></div><p class="muted" style="font-size:11px">${usesFunds() ? 'Chaque vol coûte ' + money(15000) + ' + ' + money(5000) + ' par tonne.' : 'Chaque vol coûte 3 🔬.'} Même planète : quelques heures ; même système : 25 jours ; autre système : 180 jours.</p><button id="lnGo" class="btn-accent" style="width:100%">Créer la ligne</button></div>`;
    h += TF.panel(C);
    sheet('📦 Flux des colonies', h, Bx => { Bx.querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { LOGI.repair(vById(+b.dataset.fix)); openFlux(); });
      Bx.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => { const L = G.lines41[+b.dataset.lt]; L.on = !L.on; save(); openFlux(); });
      Bx.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { G.lines41.splice(+b.dataset.ld, 1); save(); openFlux(); });
      Bx.querySelectorAll('[data-comet]').forEach(b => b.onclick = () => { TF.comet(b.dataset.comet); openFlux(); });
      const go = Bx.querySelector('#lnGo'); if (go) go.onclick = () => { const a = +Bx.querySelector('#lnA').value, b = +Bx.querySelector('#lnB').value; if (a === b) { toast('Choisis deux colonies différentes.'); return; }
        G.lines41.push({ id: Date.now() % 1e9, a, b, amt: Math.max(0.5, Math.min(10, +Bx.querySelector('#lnT').value || 2)), every: Math.max(1, Math.min(120, +Bx.querySelector('#lnE').value || 10)), next: U().t, on: true }); logEvent('📦 Nouvelle ligne de cargo'); save(); openFlux(); }; }); }
  window.openFlux41 = openFlux;
  // bouton « Flux » dans la liste des bases
  const _ob = window.openBases; window.openBases = function () { _ob.apply(this, arguments); try { const box = document.querySelector('#sheet .sheet-b, #sheet #sheetB, #sheetBody') || document.querySelector('#sheet'); const fab = box && box.querySelector('#bpFab'); if (fab && !box.querySelector('#bpFlux')) { const b = document.createElement('button'); b.id = 'bpFlux'; b.style.cssText = 'width:100%;margin-top:8px'; b.textContent = '📦 Flux des colonies, cargos et terraformation'; b.onclick = openFlux; fab.parentNode.insertBefore(b, fab); } } catch (e) { } };

  /* ======================================================================
     C. INTÉRIEURS (MAQUETTES) + SORTIE DANS LA BASE
     ====================================================================== */
  const INT_KINDS = { hab: 'Habitat', serre: 'Serre', labo: 'Laboratoire', atelier: 'Atelier', o2: 'Usine à O₂', garage: 'Garage', parc: 'Parc', fission: 'Salle du réacteur', radio: 'Station radio', silo: 'Salle des silos', mine: 'Poste de forage', terraf: 'Usine de terraformation' };
  const INT = { open: false, R: null, raf: 0 };
  const _rf = GFX.renderFlight; GFX.renderFlight = function () { if (INT.open) return; return _rf.apply(this, arguments); };
  function viewTex(b, orbit) { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), col = b.col || [150, 150, 150], SP = (GFX.SKYP || {})[b.id];
    if (orbit) { x.fillStyle = '#020309'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1.3, 1.3); }
      const g = x.createRadialGradient(128, 460, 200, 128, 460, 330); g.addColorStop(0, `rgb(${col[0]},${col[1]},${col[2]})`); g.addColorStop(0.92, `rgb(${col[0] * 0.8 | 0},${col[1] * 0.8 | 0},${col[2] * 0.9 | 0})`); g.addColorStop(0.97, b.atmo ? 'rgba(140,190,255,.9)' : 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
    else { const hx = n => '#' + (n >>> 0).toString(16).padStart(6, '0'), g = x.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, b.atmo && SP ? hx(SP[0]) : '#03040a'); g.addColorStop(1, b.atmo && SP ? hx(SP[1]) : '#0a0c14'); x.fillStyle = g; x.fillRect(0, 0, 256, 150);
      if (!b.atmo) for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random() * 256, Math.random() * 140, 1.2, 1.2); }
      x.fillStyle = `rgb(${col[0] * 0.8 | 0},${col[1] * 0.8 | 0},${col[2] * 0.8 | 0})`; x.beginPath(); x.moveTo(0, 150); for (let i = 0; i <= 256; i += 16) x.lineTo(i, 140 - Math.sin(i * 0.05 + col[0]) * 10 - Math.random() * 6); x.lineTo(256, 256); x.lineTo(0, 256); x.fill();
      const g2 = x.createLinearGradient(0, 150, 0, 256); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = g2; x.fillRect(0, 150, 256, 106); }
    const t = new T.CanvasTexture(c); return t; }
  function buildInterior(kind, b, orbit, nCrew, lv) { const V = GFX.v40, m = V.mats(), put = V.put, sc = new T.Scene(), cyl = (a, c2, h, s) => new T.CylinderGeometry(a, c2, h, s || 24), box = (w, h, d) => new T.BoxGeometry(w, h, d);
    sc.background = new T.Color(0x05070d); const wallM = new T.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.7, side: T.BackSide, map: m.hull.map }), floorM = new T.MeshStandardMaterial({ color: 0x59626e, roughness: 0.8 }), view = new T.MeshBasicMaterial({ map: viewTex(b, orbit) });
    sc.add(new T.HemisphereLight(0xfff4e0, 0x3a4050, 0.75)); const pl = new T.PointLight(0xfff0d8, 1.1, 20, 2); pl.position.set(0, 2.6, 0); sc.add(pl);
    const ST = kind === 'station' || kind.startsWith('st_'), R = ST ? 2.6 : kind === 'capsule' ? 1.5 : 4, Hh = ST ? 8 : kind === 'capsule' ? 2.1 : 3, shell = new T.Mesh(cyl(R, R, Hh, 32), wallM); shell.position.y = Hh / 2; sc.add(shell);
    if (ST) { shell.rotation.z = Math.PI / 2; shell.position.y = R; }
    if (!ST) { put(sc, cyl(R - 0.02, R - 0.02, 0.05, 32), floorM, 0, 0.02, 0); const lamp = new T.Mesh(new T.RingGeometry(R * 0.32, R * 0.42, 32), new T.MeshBasicMaterial({ color: 0xfff2d6 })); lamp.rotation.x = Math.PI / 2; lamp.position.y = Hh - 0.03; sc.add(lamp); }
    const win = (x, y, z, ry, s) => { const w = new T.Mesh(new T.CircleGeometry(s || 0.45, 24), view); w.position.set(x, y, z); w.rotation.y = ry; sc.add(w); const rg = new T.Mesh(new T.TorusGeometry(s || 0.45, 0.06, 6, 24), m.metal); rg.position.copy(w.position); rg.rotation.y = ry; sc.add(rg); };
    const wallWin = (a, y, s) => win(Math.cos(a) * (R - 0.04), y, Math.sin(a) * (R - 0.04), -a - Math.PI / 2, s);
    const crewPos = [];
    if (kind === 'hab') { for (let n = 0; n < 4; n++) { const a = n / 4 * Math.PI * 2 + 0.4; wallWin(a, 1.7, 0.5); } for (let n = 0; n < 3; n++) { const a = Math.PI * 0.9 + n * 0.45; put(sc, box(1.9, 0.35, 0.8), m.hullG, Math.cos(a) * 3.2, 0.5 + (n % 2) * 1.1, Math.sin(a) * 3.2, 0, -a, 0); put(sc, box(1.7, 0.12, 0.7), m.blue, Math.cos(a) * 3.2, 0.72 + (n % 2) * 1.1, Math.sin(a) * 3.2, 0, -a, 0); }
      put(sc, cyl(0.8, 0.8, 0.06, 20), m.metal, 0, 0.8, 0); put(sc, cyl(0.12, 0.2, 0.8, 8), m.dark, 0, 0.4, 0); put(sc, box(1.8, 0.9, 0.6), m.hullG, 0.8, 0.45, -3.3); put(sc, box(0.5, 0.5, 0.4), m.dark, 0.5, 1.2, -3.35); for (let n = 0; n < 3; n++) put(sc, new T.IcosahedronGeometry(0.25, 0), m.plant, 2.4 + n * 0.3, 1.0, 2.2 - n * 0.4);
      crewPos.push([0.9, 0, 0.4, 'sit'], [-0.8, 0, -0.5, 'sit'], [2.2, 0, -1.2, 'walk'], [-2, 0, 1.6, 'stand'], [1.6, 0, 1.8, 'walk']); }
    else if (kind === 'serre') { for (const z of [-1.4, 0, 1.4]) { put(sc, box(6, 0.5, 0.7), m.soil, 0, 0.45, z); for (let n = 0; n < 10; n++) { const s = 0.25 + Math.random() * 0.2; put(sc, new T.IcosahedronGeometry(1, 0), n % 3 ? m.plant : m.plant2, -2.7 + n * 0.6, 0.9 + s * 0.5, z, 0, 0, 0, s, s * 1.5, s); } put(sc, box(6, 0.05, 0.12), m.grow, 0, 2.3, z); }
      const l2 = new T.PointLight(0xff6ad8, 0.9, 10, 2); l2.position.set(0, 2.2, 0); sc.add(l2); wallWin(0, 1.6, 0.6); wallWin(Math.PI, 1.6, 0.6); crewPos.push([0.5, 0, 0.7, 'stand'], [-1.5, 0, -0.7, 'walk']); }
    else if (kind === 'labo') { for (let n = 0; n < 4; n++) { const a = n / 4 * Math.PI * 2; put(sc, box(1.8, 0.9, 0.7), m.hullG, Math.cos(a) * 3.1, 0.45, Math.sin(a) * 3.1, 0, -a + Math.PI / 2, 0); put(sc, box(1.2, 0.7, 0.05), m.lightB, Math.cos(a) * 3.55, 1.5, Math.sin(a) * 3.55, 0, -a + Math.PI / 2, 0); for (let q = 0; q < 4; q++) put(sc, cyl(0.06, 0.06, 0.25, 8), [m.fruit, m.lightG, m.lightB, m.yellow][q], Math.cos(a) * 3.0 + Math.sin(a) * (q - 1.5) * 0.3, 1.02, Math.sin(a) * 3.0 - Math.cos(a) * (q - 1.5) * 0.3); }
      put(sc, cyl(0.5, 0.5, 1.2, 16), m.glass, 0, 0.6, 0); put(sc, new T.IcosahedronGeometry(0.25, 1), m.lightG, 0, 0.7, 0); crewPos.push([1.8, 0, 0.5, 'stand'], [-1.6, 0, -1.2, 'stand'], [0.4, 0, -2, 'walk']); }
    else if (kind === 'atelier' || kind === 'garage' || kind === 'mine') { put(sc, box(2, 0.9, 1), m.hullG, -2.2, 0.45, -2); put(sc, box(1.2, 1.4, 1.2), m.dark, 2.3, 0.7, -2); put(sc, box(1.0, 0.1, 1.0), m.lightB, 2.3, 1.45, -2); for (let n = 0; n < 4; n++) put(sc, box(0.8, 0.8, 0.8), n % 2 ? m.orange : m.yellow, -2.8 + n * 0.3, 0.4 + Math.floor(n / 2) * 0.8, 2.6);
      if (kind === 'garage') { const rv = GFX.v40.roverModel(); rv.position.set(0.3, 0, 0.6); rv.rotation.y = 0.5; sc.add(rv); } else { put(sc, cyl(0.3, 0.4, 1.6, 10), m.yellow, 0.4, 0.8, 0.4); put(sc, box(0.25, 1.4, 0.25), m.yellow, 0.4, 2.0, 0.9, 0.6); }
      wallWin(Math.PI / 2, 1.7, 0.5); crewPos.push([-1.2, 0, -1.2, 'stand'], [1.4, 0, 1.6, 'walk']); }
    else if (ST) { const cy0 = R, ring = (x, a, geo, mt, rr) => { const o = put(sc, geo, mt, x, cy0 + Math.cos(a) * (rr || R - 0.35), Math.sin(a) * (rr || R - 0.35)); o.rotation.x = -a; return o; };
      for (const x of [-Hh / 2 + 0.1, Hh / 2 - 0.1]) { const rg = put(sc, new T.TorusGeometry(R - 0.05, 0.12, 6, 28), m.metal, x, cy0, 0); rg.rotation.y = Math.PI / 2; const hatch = put(sc, new T.CircleGeometry(0.75, 20), m.dark, x * 0.995, cy0, 0); hatch.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; }
      for (let q = -1; q <= 1; q++) { const lp2 = put(sc, box(0.9, 0.05, 0.3), m.lightW, q * 2.4, cy0 + R - 0.12, 0); void lp2; }
      if (kind === 'station') { for (let q = 0; q < 3; q++) { ring(-2.4 + q * 1.6, Math.PI * 0.62, box(1.3, 0.8, 0.5), m.hullG); ring(-2.4 + q * 1.6, Math.PI * 0.62, box(1.0, 0.5, 0.06), q === 1 ? m.lightG : m.lightB, R - 0.62); } win(1.6, cy0 + 0.3, -R + 0.08, 0, 0.75); win(2.9, cy0 + 0.3, -R + 0.08, 0, 0.5); }
      else if (kind === 'st_hab') { for (let q = 0; q < 4; q++) { const a = Math.PI * (q % 2 ? 0.35 : 0.65) + (q < 2 ? 0 : Math.PI); ring(-1.6 + (q % 2) * 3.2, a, box(0.7, 1.9, 0.35), m.hullG); ring(-1.6 + (q % 2) * 3.2, a, box(0.6, 1.7, 0.2), m.blue, R - 0.55); } win(0, cy0 + 0.2, -R + 0.08, 0, 0.55); }
      else if (kind === 'st_labo') { for (let q = 0; q < 4; q++) for (const a of [Math.PI * 0.55, Math.PI * 1.45]) { ring(-2.7 + q * 1.8, a, box(1.5, 1.4, 0.55), m.hullG); ring(-2.7 + q * 1.8, a, box(1.2, 0.3, 0.06), [m.lightB, m.lightG, m.yellow, m.fruit][q], R - 0.7); } }
      else if (kind === 'st_coupole') { for (let q = 0; q < 7; q++) { const a = q / 7 * Math.PI * 2; win(Hh / 2 - 0.9 + Math.cos(a) * 0.9 * 0 , cy0 + Math.cos(a) * (R - 0.05), Math.sin(a) * (R - 0.05), Math.PI / 2, 0.45); } const big = put(sc, new T.CircleGeometry(1.3, 28), new T.MeshBasicMaterial({ map: viewTex(b, true) }), Hh / 2 - 0.16, cy0, 0); big.rotation.y = -Math.PI / 2; }
      else if (kind === 'st_serre') { for (const a of [Math.PI * 0.5, Math.PI * 1.5]) { ring(0, a, box(Hh - 1.2, 0.35, 0.6), m.soil); for (let n = 0; n < 9; n++) { const sS = 0.22 + (n % 3) * 0.05; ring(-3 + n * 0.75, a, new T.IcosahedronGeometry(sS, 0), n % 3 ? m.plant : m.plant2, R - 0.85); } } const l3 = new T.PointLight(0xff6ad8, 0.9, 10, 2); l3.position.set(0, cy0, 0); sc.add(l3); }
      else if (kind === 'st_atelier') { ring(-1.5, Math.PI * 0.6, box(1.4, 1.5, 1.2), m.dark); ring(-1.5, Math.PI * 0.6, box(1.0, 0.1, 1.0), m.lightB, R - 1.3); ring(1.5, Math.PI * 1.4, box(2.2, 1.2, 0.2), m.hullG); for (let n = 0; n < 5; n++) ring(0.7 + n * 0.35, Math.PI * 1.4, box(0.08, 0.6, 0.08), m.yellow, R - 0.5); }
      for (let n = 0; n < 4; n++) crewPos.push([-0.2 + n * 1.15, cy0 + (n % 2 ? 0.7 : -0.6), (n % 2 ? -0.9 : 0.8), 'float']); }
    else if (kind === 'capsule') {
      { put(sc, box(1.6, 0.6, 0.4), m.dark, 0, 1.2, -1.2); put(sc, box(1.2, 0.4, 0.05), m.lightB, 0, 1.3, -1.0); wallWin(-Math.PI / 2, 1.3, 0.35); wallWin(-Math.PI / 2 + 0.9, 1.3, 0.35); }
      for (let n = 0; n < 4; n++) crewPos.push([(n - 1.5) * (kind === 'station' ? 1.0 : 0.5), 1.6, (n % 2 - 0.5) * 0.9, 'float']); }
    else { for (let n = 0; n < 3; n++) { const a = n / 3 * Math.PI * 2; put(sc, box(1.6, 1.1, 0.6), m.hullG, Math.cos(a) * 3.2, 0.55, Math.sin(a) * 3.2, 0, -a + Math.PI / 2, 0); put(sc, box(1.2, 0.5, 0.05), m.lightG, Math.cos(a) * 3.55, 1.5, Math.sin(a) * 3.55, 0, -a + Math.PI / 2, 0); }
      if (kind === 'fission') put(sc, cyl(1.0, 1.0, 2.2, 20), m.radHot, 0, 1.1, 0); else if (kind === 'o2' || kind === 'silo') { put(sc, cyl(0.8, 0.8, 2.4, 20), m.hull, -1, 1.2, 0); put(sc, cyl(0.8, 0.8, 2.4, 20), m.hull, 1, 1.2, 0); } else if (kind === 'parc') { put(sc, cyl(0.15, 0.2, 1.6, 8), m.trunk, 0, 0.8, 0); put(sc, new T.IcosahedronGeometry(1, 1), m.plant, 0, 2, 0); }
      wallWin(Math.PI / 2, 1.6, 0.5); crewPos.push([0.6, 0, 1.6, 'stand'], [-1.2, 0, -0.6, 'walk']); }
    const crew = []; for (let n = 0; n < Math.min(nCrew, crewPos.length); n++) { const w = GFX.v40.walkerModel(), [x, y, z, mode] = crewPos[n]; w.position.set(x, y, z); w.rotation.y = Math.random() * 6.28; w.userData.mode = mode; w.userData.p0 = [x, y, z]; w.userData.ph = n * 1.7; sc.add(w); crew.push(w); }
    if (lv > 1) put(sc, box(0.6, 0.18, 0.05), m.yellow, 0, Hh - 0.4, -R + 0.08);
    return { sc, crew, R, Hh, cy: ST ? R : null, ST }; }
  function openInterior(v, it, orbitKind) { if (INT.open) closeInterior(); const b = BODIES[v.body], orbit = !v.landed, c = G.col && G.col[v.id], L = c && c.layout ? c.layout.filter(x => INT_KINDS[x.k] && (!x.b1 || x.up)) : [];
    const stMods = orbit && window.STN42 ? STN42.built(v).map(x => x.k) : [], kind = orbitKind || (it ? it.k : (orbit ? (stMods.length || (v.crew || []).length > 3 || (v.parts || []).length > 8 ? 'station' : 'capsule') : 'hab')), nCrew = Math.max(1, Math.min(5, (v.crew || []).length + Math.min(3, (c && c.pop) || 0)));
    const el = document.createElement('div'); el.id = 'int41'; document.body.appendChild(el); INT.open = true;
    const STN = { station: '🛰 Poste de commande', st_hab: '🛏 Quartiers', st_labo: '🔬 Laboratoire orbital', st_coupole: '🪟 Coupole', st_serre: '🌱 Serre orbitale', st_atelier: '🛠 Atelier orbital' }, stTabs = ['station'].concat([...new Set(stMods)].map(k => 'st_' + k).filter(k => STN[k]));
    const name = it ? (INT_KINDS[it.k] || B.pieceOf(it.k).n) + ((it.lv || 1) > 1 ? ' · niveau ' + it.lv : '') : STN[kind] || (kind === 'capsule' ? 'Cabine de ' + v.name : 'Habitat');
    el.innerHTML = `<div class="top"><b>🚪 ${esc(name)}</b><small>${esc(v.name)} · ${esc(b.name)}${orbit ? ' · en orbite, en apesanteur' : ''} · glisse pour tourner, pince pour zoomer</small></div><button class="x">✕</button>${orbit && kind !== 'capsule' && stTabs.length > 1 ? `<div class="tb41">${stTabs.map(k => `<button data-s="${k}" class="${k === kind ? 'on' : ''}">${STN[k]}</button>`).join('')}</div>` : ''}${!orbit && L.length > 1 ? `<div class="tb41">${L.map((x, n) => `<button data-n="${n}" class="${x === it ? 'on' : ''}">${B.pieceOf(x.k).ic} ${esc(INT_KINDS[x.k])}${(x.lv || 1) > 1 ? ' ★' + x.lv : ''}</button>`).join('')}</div>` : ''}`;
    el.querySelector('.x').onclick = closeInterior; el.querySelectorAll('[data-n]').forEach(bt => bt.onclick = () => openInterior(v, L[+bt.dataset.n])); el.querySelectorAll('[data-s]').forEach(bt => bt.onclick = () => openInterior(v, null, bt.dataset.s));
    const cv = document.createElement('canvas'); el.prepend(cv); const R = new T.WebGLRenderer({ canvas: cv, antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputEncoding = T.sRGBEncoding; INT.R = R;
    const S = buildInterior(kind, b, orbit, nCrew, it ? it.lv || 1 : 1), cam = new T.PerspectiveCamera(62, 1, 0.05, 60); let yaw = 0.6, pitch = 0.62, dist = S.R * 2.5, px = null, py = null, pinch = 0; const pts = new Map();
    cv.onpointerdown = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (pts.size === 2) { const [a, c2] = [...pts.values()]; pinch = Math.hypot(a[0] - c2[0], a[1] - c2[1]); } px = e.clientX; py = e.clientY; };
    cv.onpointermove = e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, c2] = [...pts.values()], d = Math.hypot(a[0] - c2[0], a[1] - c2[1]); if (pinch) dist = Math.max(0.6, Math.min(S.R * 3.2, dist * pinch / d)); pinch = d; return; } yaw -= (e.clientX - px) * 0.006; pitch = Math.max(-0.2, Math.min(1.35, pitch + (e.clientY - py) * 0.004)); px = e.clientX; py = e.clientY; };
    cv.onpointerup = cv.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; }; cv.onwheel = e => { e.preventDefault(); dist = Math.max(0.6, Math.min(S.R * 3.2, dist * (e.deltaY > 0 ? 1.1 : 0.9))); };
    let t0 = performance.now(); const loop = () => { INT.raf = requestAnimationFrame(loop); const w = el.clientWidth, h = el.clientHeight; if (cv.width !== Math.round(w * R.getPixelRatio())) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      const t = (performance.now() - t0) / 1000; if (!pts.size && !S.ST) yaw += 0.0015; if (S.ST) { const ex = -S.Hh / 2 + 0.45 + (1 - dist / (S.R * 3.2)) * S.Hh * 0.4, yw = yaw + Math.PI / 2 - 0.6, pt = (pitch - 0.62) * 0.8; cam.position.set(ex, S.R, 0); cam.lookAt(ex + Math.cos(pt) * Math.sin(yw), S.R + Math.sin(pt), Math.cos(pt) * Math.cos(yw)); } else { const cy = S.Hh * 0.55; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, cy + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, cy * 0.55, 0); }
      for (const c2 of S.crew) { const u = c2.userData, [x, y, z] = u.p0, L2 = u.legs, A2 = u.arms; if (u.mode === 'walk') { const a = t * 0.35 + u.ph, r = Math.hypot(x, z) || 1.2; c2.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); c2.rotation.y = -a; const s = Math.sin(t * 6 + u.ph) * 0.5; L2[0].rotation.x = s; L2[1].rotation.x = -s; A2[0].rotation.x = -s * 0.6; A2[1].rotation.x = s * 0.6; }
        else if (u.mode === 'sit') { L2[0].rotation.x = L2[1].rotation.x = -1.4; c2.position.y = -0.45; A2[0].rotation.x = -0.6 + Math.sin(t * 1.3 + u.ph) * 0.2; }
        else if (u.mode === 'float') { c2.position.set(x + Math.sin(t * 0.4 + u.ph) * 0.3, y + Math.sin(t * 0.6 + u.ph) * 0.25, z); c2.rotation.set(Math.sin(t * 0.2 + u.ph) * 0.6, t * 0.15 + u.ph, Math.cos(t * 0.25 + u.ph) * 0.5); L2[0].rotation.x = 0.3; L2[1].rotation.x = -0.2; A2[0].rotation.z = 0.6; A2[1].rotation.z = -0.6; }
        else { A2[0].rotation.x = Math.sin(t * 0.8 + u.ph) * 0.3 - 0.3; c2.rotation.y = Math.sin(t * 0.2 + u.ph) * 0.8; } }
      R.render(S.sc, cam); }; loop(); try { Snd.clack(); } catch (e) { } }
  function closeInterior() { INT.open = false; cancelAnimationFrame(INT.raf); const el = document.getElementById('int41'); if (INT.R) { try { INT.R.dispose(); INT.R.forceContextLoss(); } catch (e) { } INT.R = null; } if (el) el.remove(); }
  window.openInterior41 = openInterior;
  // sortie en scaphandre : actions dans la base
  const nearBase = e => live().find(o => o !== e && colonyV(o) && o.body === e.body && Math.hypot(o.x - e.x, o.y - e.y) < 150);
  function evaLocal(base) { const g = grpOf(base.id); if (!g) return null; g.updateMatrixWorld(true); return g.worldToLocal(new T.Vector3(0, 0, 0)); }
  function nearestIt(base, pos, maxD, pred) { const c = B.ensureLayout(base); let best = null, bd = maxD; for (const it of c.layout) { if (pred && !pred(it)) continue; const d = Math.hypot(it.i * B.CELL - pos.x, it.j * B.CELL - pos.z); if (d < bd) { bd = d; best = it; } } return best; }
  if (typeof renderEvaActs === 'function') { const _rea = renderEvaActs; renderEvaActs = function (v) { _rea(v); try { const box = document.querySelector('#evaActs'); if (!box) return; box.querySelectorAll('[data-x41]').forEach(b => b.remove()); if (!v || !v.landed) return; const base = nearBase(v); if (!base) return;
      const c = B.ensureLayout(base), pos = evaLocal(base), add = (k, l, fn) => { const b = document.createElement('button'); b.dataset.x41 = k; b.textContent = l; b.onclick = fn; box.appendChild(b); };
      add('ch', '🏗 Chantier 3D', () => chantierOn(base, { eva: true }));
      if ((c.rov || []).some(r => r.w >= 1)) add('fix', '🔧 Réparer un rover', () => { LOGI.repair(base); renderEvaActs(activeV()); });
      if (pos) { const site = nearestIt(base, pos, 18, it => it.b1 && U().t >= (it.b0 || 0)); if (site) add('help', '🔨 Aider au chantier', () => { const t = U().t; if (site.help && t - site.help < DAY) { toast('Tu as déjà aidé ce chantier aujourd\'hui (temps du jeu).'); return; } site.help = t; const rest = Math.max(0, site.b1 - t); site.b1 = t + rest * 0.85; for (const id of v.crew || []) { const k = G.crew.find(q => q.id === id); if (k) k.xp = (k.xp || 0) + 1; } toast('🔨 Coup de main : −15 % sur le temps restant (' + fmtT(rest * 0.15) + ').'); try { Snd.clack(); Hap.tick(14); } catch (e) { } save(); });
        const bld = nearestIt(base, pos, 14, it => INT_KINDS[it.k] && (!it.b1 || it.up)); if (bld) add('in', '🚪 Entrer : ' + INT_KINDS[bld.k], () => openInterior(base, bld)); } } catch (e) { console.error(e); } }; }

  /* ======================================================================
     D. TERRAFORMATION DE RUBRA
     ====================================================================== */
  const TFC = {
    rubra: { rate: 0.0004, col: [128, 118, 84], colK: 0.75, rho: 0.55, sky: [0x3a6cc0, 0xb9cde4, 0xff8a48], comet: 0.05, stages: ['air plus épais, ciel plus bleu', 'la glace fond, des lacs', 'lichens et herbes', 'air respirable'] },
    glacia: { rate: 0.00004, atmo: 40000, H: 6000, rho: 0.7, col: [118, 136, 146], colK: 0.55, sky: [0x3f6fb8, 0xbcd4ea, 0xffa070], comet: 0.12, stages: ['une atmosphère se forme', 'la glace fond : mers froides et brumes', 'toundra et mousses', 'air respirable'] },
    nevee: { rate: 0.00004, atmo: 30000, H: 5500, rho: 0.6, col: [132, 144, 150], colK: 0.5, sky: [0x4a78c0, 0xc6dcef, 0xff9a78], comet: 0.12, stages: ['une atmosphère se forme', 'la neige fond : lacs et brouillards', 'toundra et mousses', 'air respirable'] } };
  const TF = { base: {}, cfg: TFC, rate: id => (TFC[id] || TFC.rubra).rate, stagesOf: id => (TFC[id] || TFC.rubra).stages.map((n, i) => ({ p: (i + 1) / 4, n })),
    init(id) { const b = BODIES[id]; if (!b || TF.base[id]) return; if (b.atmo0 == null) b.atmo0 = b.atmo || 0; TF.base[id] = { col: b.col.slice(), rho0: b.rho0, atmo: b.atmo || 0, H: b.H, sky: (GFX.SKYP && GFX.SKYP[id]) ? GFX.SKYP[id].slice() : null }; },
    stageOf: p => [0.25, 0.5, 0.75, 1].filter(s => p >= s).length,
    apply(id, quiet) { const C = TFC[id], b = BODIES[id]; if (!C || !b) return; TF.init(id); const B0 = TF.base[id], p = (G.tf && G.tf[id]) || 0, k = TF.stageOf(p) / 4, mix = (a, c2, f) => Math.round(a + (c2 - a) * f);
      b.col = B0.col.map((v0, i) => mix(v0, C.col[i], k * C.colK)); b.tfk = k; b.breathable = p >= 1;
      if (C.atmo) { if (k > 0) { b.atmo = Math.round(C.atmo * (0.5 + 0.5 * k)); b.H = C.H; b.rho0 = C.rho * k; } else { b.atmo = B0.atmo; b.rho0 = B0.rho0; b.H = B0.H; } } else b.rho0 = B0.rho0 + (C.rho - B0.rho0) * k;
      const lerpHex = (h1, h2, f) => { const a = [(h1 >> 16) & 255, (h1 >> 8) & 255, h1 & 255], c2 = [(h2 >> 16) & 255, (h2 >> 8) & 255, h2 & 255]; return (mix(a[0], c2[0], f) << 16) | (mix(a[1], c2[1], f) << 8) | mix(a[2], c2[2], f); };
      if (GFX.SKYP) { if (!GFX.SKYP[id] && k > 0) GFX.SKYP[id] = [0x1a2230, 0x6a7a90, 0xff9a60, 0, 0xffffff, 1 / 30000]; const S = GFX.SKYP[id]; if (S) { const S0 = B0.sky || [0x1a2230, 0x6a7a90, 0xff9a60, 0, 0xffffff, 1 / 30000], f = B0.sky ? k : Math.max(0, (k - 0.25) / 0.75); S[0] = lerpHex(S0[0], C.sky[0], f); S[1] = lerpHex(S0[1], C.sky[1], f); S[2] = lerpHex(S0[2], C.sky[2], f * 0.6); } }
      if (!quiet) { try { GFX.retex(b); GFX.v40.resetLakes(); } catch (e) { } } },
    check(id) { if (!TFC[id]) return; G.tfS = G.tfS || {}; const s = TF.stageOf((G.tf || {})[id] || 0); if (s > (G.tfS[id] || 0)) { G.tfS[id] = s; const S = TF.stagesOf(id)[s - 1];
      note('🌍 Terraformation de ' + esc(BODIES[id].name) + ' — étape ' + s + '/4 : <b>' + S.n + '</b>.', true); logEvent('🌍 ' + BODIES[id].name + ' : ' + S.n); TF.apply(id, false); save(); } },
    // comète dirigée : coût fixe, arrivée à date fixe, gain fixe (aucun hasard)
    cometCost: () => sandboxOn() ? 'gratuit (bac à sable)' : usesFunds() ? money(2500000) : usesScience() ? '60 🔬' : 'gratuit',
    comet(id) { const C = TFC[id]; if (!C) return; if (!sandboxOn()) { if (usesFunds()) { if (G.funds < 2500000) { toast('Fonds insuffisants.'); return; } G.funds -= 2500000; } else if (usesScience()) { if (G.science < 60) { toast('Il faut 60 🔬.'); return; } G.science -= 60; } }
      G.comets42 = G.comets42 || []; const t1 = U().t + 300 * DAY; G.comets42.push({ body: id, t1 }); note('☄ Comète déviée vers <b>' + esc(BODIES[id].name) + '</b> : impact dans ' + fmtT(300 * DAY) + ' (+' + Math.round(C.comet * 100) + ' %).'); logEvent('☄ Comète vers ' + BODIES[id].name); save(); },
    tickComets() { const t = U().t; for (const X of (G.comets42 || []).slice()) { if (t < X.t1) continue; G.comets42.splice(G.comets42.indexOf(X), 1); G.tf = G.tf || {}; G.tf[X.body] = Math.min(1, (G.tf[X.body] || 0) + TFC[X.body].comet);
      note('☄ Impact de comète sur <b>' + esc(BODIES[X.body].name) + '</b> : glace, gaz et eau libérés. Terraformation ' + Math.round(G.tf[X.body] * 100) + ' %.', true); window.IMPACT42 = { body: X.body, at: performance.now() }; TF.check(X.body); save(); } },
    panel(C) { let h = '<div class="sec">🌍 Terraformation</div>'; const ids = Object.keys(TFC).filter(id => ((G.tf || {})[id] || 0) > 0 || C.some(v => v.body === id));
      if (!ids.length) return h + '<p class="muted" style="font-size:12px">Possible sur Rubra, Glacia et Névée : installe une colonie puis des usines de terraformation 🌋.</p>';
      for (const id of ids) { const p = (G.tf || {})[id] || 0, n = C.filter(v => v.body === id).reduce((s2, v) => s2 + B.count(B.ensureLayout(v), 'terraf'), 0), cm = (G.comets42 || []).filter(x => x.body === id), rate = TF.rate(id) * n;
        h += `<div class="card"><b>${esc(BODIES[id].name)}</b> <small class="muted">${fx(p * 100, 1)} %</small><div class="bar41"><i style="width:${fx(p * 100, 1)}%"></i></div><div style="font-size:12px">${TF.stagesOf(id).map(s2 => (p >= s2.p ? '✅ ' : '⬜ ') + s2.n).join(' · ')}</div>
          <p class="muted" style="font-size:12px">${n ? n + ' niveau(x) d\'usine : environ ' + fmtT((1 - p) / rate * DAY) + ' pour finir sans comète.' : 'Aucune usine 🌋 ici pour l\'instant.'}${cm.length ? ' · ☄ ' + cm.length + ' comète(s) en route (prochaine dans ' + fmtT(Math.max(0, cm[0].t1 - U().t)) + ')' : ''}</p>
          ${n && p < 1 ? `<button data-comet="${id}" style="width:100%">☄ Dévier une comète (+${Math.round(TFC[id].comet * 100)} %, ${TF.cometCost()}, 300 jours)</button>` : ''}</div>`; }
      return h; } };
  setInterval(() => { try { TF.tickComets(); } catch (e) { console.error(e); } }, 3000);
  setTimeout(() => { try { for (const id in TFC) if (((G.tfS || {})[id] || 0) > 0) TF.apply(id, false); } catch (e) { console.error(e); } }, 1500);

  /* ======================================================================
     E. PERFORMANCES, SON DES BASES, HEURE EN MODE PHOTO
     ====================================================================== */
  const PF = { fr: 0, acc: 0, ema: 60, low: 0, last: 0, warned: false };
  (function perf(ts) { requestAnimationFrame(perf); const dt = PF.last ? ts - PF.last : 16; PF.last = ts; if (dt <= 0 || dt > 1000) return; PF.ema += (1000 / dt - PF.ema) * 0.05; PF.acc += dt; PF.fr++;
    if (PF.acc >= 500) { const fps = PF.fr * 1000 / PF.acc; PF.acc = 0; PF.fr = 0; let el = document.getElementById('fps41'); if (G.fps41) { if (!el) { el = document.createElement('div'); el.id = 'fps41'; document.body.appendChild(el); } el.textContent = fx(fps) + ' im/s' + (GFX.lite41 ? ' · allégé' : ''); } else if (el) el.remove();
      const near = nearColonyDist(); if (G.lite41Auto !== false && inFlight() && near < 500 && (GFX.QL ? GFX.QL() : 1) > 0 && !document.hidden) { if (fps < 24) PF.low += 0.5; else PF.low = Math.max(0, PF.low - 0.5);
        if (PF.low >= 6 && !GFX.lite41) { GFX.lite41 = true; PF.auto = true; try { GFX.v40.resetLakes(); } catch (e) { } if (!PF.warned) { PF.warned = true; toast('⚙ Colonie allégée automatiquement pour rester fluide (réglable dans Options).'); } } }
      if (PF.auto && GFX.lite41 && near > 3000) { GFX.lite41 = false; PF.auto = false; PF.low = 0; try { GFX.v40.resetLakes(); } catch (e) { } } } })(0);
  function nearColonyDist() { let d = 1e9; const R = GFX.v40 && GFX.v40.ROOTS; if (R) for (const g of R) if (g.parent && g.visible) d = Math.min(d, g.position.length()); return d; }
  if (typeof panelOptions === 'function') { const _po = panelOptions; panelOptions = function () { _po.apply(this, arguments); try { const body = document.querySelector('#pBody .prose') || document.querySelector('#pBody'); if (!body || body.querySelector('#op41')) return; const d = document.createElement('div'); d.id = 'op41'; d.className = 'card'; d.style.marginTop = '12px';
      d.innerHTML = `<h3>Performances des bases</h3><label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="opFps" ${G.fps41 ? 'checked' : ''}> Afficher les images par seconde</label><label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="opLite" ${G.lite41Auto !== false ? 'checked' : ''}> Alléger automatiquement les colonies si ça rame</label><label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="opLiteNow" ${GFX.lite41 ? 'checked' : ''}> Colonies allégées maintenant (sans herbe ni marcheurs)</label><label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="opAmb" ${G.amb41 !== false ? 'checked' : ''}> Ambiance sonore des bases</label>`;
      body.appendChild(d); d.querySelector('#opFps').onchange = e => { G.fps41 = e.target.checked; save(); }; d.querySelector('#opLite').onchange = e => { G.lite41Auto = e.target.checked; save(); }; d.querySelector('#opLiteNow').onchange = e => { GFX.lite41 = e.target.checked; PF.auto = false; try { GFX.v40.resetLakes(); } catch (er) { } }; d.querySelector('#opAmb').onchange = e => { G.amb41 = e.target.checked; save(); }; } catch (e) { console.error(e); } }; }
  // ambiance sonore : vent, machines, bips radio, grue
  const AM = { n: null, nextBip: 0, nextCreak: 0 };
  function ambNodes() { const C = Snd.ctx; if (!C || !Snd.buf) return null; if (AM.n) return AM.n; const out = C.createGain(); out.gain.value = 0.9; out.connect(C.destination);
    const ws = C.createBufferSource(); ws.buffer = Snd.buf; ws.loop = true; const wf = C.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6; const wg = C.createGain(); wg.gain.value = 0; ws.connect(wf); wf.connect(wg); wg.connect(out); ws.start();
    const hg = C.createGain(); hg.gain.value = 0; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.connect(hg); hg.connect(out); for (const f of [55, 110.5, 164]) { const o = C.createOscillator(); o.type = f > 100 ? 'triangle' : 'sawtooth'; o.frequency.value = f; const g = C.createGain(); g.gain.value = f > 100 ? 0.25 : 0.5; o.connect(g); g.connect(lp); o.start(); }
    return AM.n = { out, wg, wf, hg }; }
  function blip(f, t0, dur, vol, type) { const C = Snd.ctx, o = C.createOscillator(), g = C.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); g.connect(AM.n.out); o.start(t0); o.stop(t0 + dur + 0.05); return o; }
  setInterval(() => { try { if (!Snd.ctx) return; const N = ambNodes(); if (!N) return; const C = Snd.ctx, now = C.currentTime, a = activeV(), on = G.sound && G.amb41 !== false && inFlight() && !INT.open && !document.hidden && a && (a.landed || a.kind === 'eva');
      const d = on ? nearColonyDist() : 1e9, near = cl01(1 - d / 300), b = a && BODIES[a.body], air = b && b.atmo ? cl01(b.rho0 * 3 + 0.15) : 0, eva = a && a.kind === 'eva';
      N.wg.gain.setTargetAtTime(on ? air * (eva ? 0.09 : 0.035) * (0.6 + 0.4 * Math.sin(now * 0.3)) : 0, now, 0.8); N.wf.frequency.setTargetAtTime(300 + 260 * (0.5 + 0.5 * Math.sin(now * 0.17)), now, 1.2);
      N.hg.gain.setTargetAtTime(on ? near * (eva ? 0.05 : 0.025) : 0, now, 0.6);
      if (on && near > 0.4 && now > AM.nextBip) { AM.nextBip = now + 6 + (Math.sin(now * 7.1) * 0.5 + 0.5) * 4; blip(1480, now, 0.09, 0.05 * near); blip(1860, now + 0.13, 0.09, 0.04 * near); }
      const g = a && grpOf((nearBase(a) || a).id), sites = g && g.userData.u40 && g.userData.u40.cranes.length; if (on && sites && near > 0.3 && now > AM.nextCreak) { AM.nextCreak = now + 4.5 + (Math.cos(now * 3.3) * 0.5 + 0.5) * 3; const o = blip(210, now, 0.9, 0.025 * near, 'sawtooth'); o.frequency.linearRampToValueAtTime(150, now + 0.9); } } catch (e) { } }, 250);
  // mode photo : heure du jour réglable
  const _sr = window.surfRot; window.surfRot = function (b, act) { const k = _sr ? _sr(b, act) : 0; if (RT.photo && RT.ph41 && b && b.type !== 'star' && b.type !== 'gas') return k + RT.ph41 / 24 * Math.PI * 2; return k; };
  setInterval(() => { const bar = document.getElementById('photoBar'); if (!bar) return; if (!RT.photo) { RT.ph41 = 0; return; } if (bar.querySelector('#ph41')) return; const d = document.createElement('div'); d.id = 'ph41';
    d.innerHTML = `🕒 Heure <input type="range" min="-12" max="12" step="0.25" value="${RT.ph41 || 0}"> <span>${RT.ph41 ? (RT.ph41 > 0 ? '+' : '') + RT.ph41 + ' h' : 'réelle'}</span>`; bar.prepend(d); const inp = d.querySelector('input'), sp = d.querySelector('span');
    inp.oninput = () => { RT.ph41 = +inp.value; sp.textContent = RT.ph41 ? (RT.ph41 > 0 ? '+' : '') + RT.ph41 + ' h' : 'réelle'; }; }, 300);

  /* ---------------- boutons latéraux en vol ---------------- */
  const side = document.querySelector('#sideBtns');
  if (side) { const mk = (id, ic, lab, fn) => { const b = document.createElement('button'); b.id = id; b.className = 'hidden'; b.textContent = ic; b.setAttribute('aria-label', lab); b.onclick = fn; side.appendChild(b); return b; };
    const bC = mk('bCh41', '🏗', 'Chantier 3D', () => { const a = activeV(); const base = colonyV(a) ? a : a && a.kind === 'eva' ? nearBase(a) : live().find(o => colonyV(o) && a && o.body === a.body && Math.hypot(o.x - a.x, o.y - a.y) < 300); if (base) { if (CH.on) chantierOff(); else chantierOn(base, { eva: a.kind === 'eva' }); } });
    const bI = mk('bIn41', '👀', 'Intérieur', () => { const a = activeV(); if (!a) return; openInterior(a, null); });
    setInterval(() => { const a = activeV(), fl = inFlight() && a && !a.dead; const base = fl && (colonyV(a) || (a.kind === 'eva' && nearBase(a)) || (a.landed && live().some(o => colonyV(o) && o.body === a.body && Math.hypot(o.x - a.x, o.y - a.y) < 300)));
      bC.classList.toggle('hidden', !base); bI.classList.toggle('hidden', !(fl && a.kind === 'ship' && (a.crew || []).length)); }, 600); }
  window.BASE41 = { CH, chantierOn, chantierOff, tap, LOGI, openFlux, openInterior, closeInterior, TF, PF };
})();
