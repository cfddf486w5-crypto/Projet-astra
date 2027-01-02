'use strict';
/* =====================================================================
   v20 — Pilotage assisté, exploration (anomalies, geysers, Kuiper),
   sous-assemblages, piste et avions spatiaux, colonies, logistique,
   équipage (traits, moral, médailles, recrutement, formation),
   tutoriel, haptique, musique, mode photo, défis chronométrés.
   ===================================================================== */
const RWY_TH0 = PAD_TH - 0.0039, RWY_LEN = 1600;
const hasTr = (k, t) => !!(k && k.tr && k.tr.includes(t));
function navExtra() { return ''; }

(function () {
  const PI = Math.PI;
  /* ================= utilitaires ================= */
  const Hap = { el: null,
    init() { try { const l = document.createElement('label'); l.setAttribute('aria-hidden', 'true'); l.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; l.appendChild(i); document.body.appendChild(l); this.el = l; } catch (e) { } },
    tick(ms) { if (UIP.hap === false) return; try { if (navigator.vibrate) navigator.vibrate(ms || 12); else if (this.el) this.el.click(); } catch (e) { } } };
  window.Hap = Hap;
  function fmtTime(s) { if (!isFinite(s)) return '—'; if (s < 3600) return Math.floor(s / 60) + ' min ' + String(Math.floor(s % 60)).padStart(2, '0') + ' s'; if (s < DAY) return Math.floor(s / 3600) + ' h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0'); return (s / DAY).toFixed(1) + ' j'; }
  function shipsAll() { return U().vessels.filter(v => !v.dead && v.kind === 'ship' && !isAst(v)); }
  function vesselOfCrew(k) { return U().vessels.find(v => !v.dead && v.crew && v.crew.includes(k.id)) || null; }
  function gearOk(v) { let g = false; forEachInst(v.parts, (p, d) => { if (d.wheel || p.id === 'gear') g = true; }); return g; }
  function rwyClear(parts) { let w = 0; for (const p of parts) w = Math.max(w, (PARTS[p.id].w || 1) / 2); return w + 0.95; }
  function stationLike(v) { return v.parts.some(p => ['stationCore', 'stationHab', 'baseHab'].includes(p.id)) || (v.docks && v.docks.length) || (typeof hasBranches === 'function' && hasBranches(v)); }

  /* ================= 1. PILOTAGE ================= */
  // --- approche assistée : arrêt à 50 m de la cible ---
  const _apBuild = apBuild;
  apBuild = function (v, goal) {
    if (goal.type !== 'near') return _apBuild(v, goal);
    const T = vById(goal.vid); let S;
    if (T && T.body === v.body && !v.landed && inStableOrbit(v) && Math.hypot(T.x - v.x, T.y - v.y) < 30000) S = [];
    else S = _apBuild(v, Object.assign({}, goal, { type: 'rdv' })).filter(s => s.k !== 'approach');
    S.push({ k: 'approach', vid: goal.vid, hold: true, dist: goal.dist || 50 }); return S;
  };
  const _appr = STEP.approach;
  STEP.approach = function (v, st) {
    if (!st.hold) return _appr(v, st);
    const T = vById(st.vid), t = U().t; if (!T || T.dead) { apFail(v, 'cible disparue.'); return false; }
    if (T.body !== v.body) { apFail(v, 'la cible n\'est plus autour du même astre.'); return false; }
    const q = stateIn(T, t, v.pl), dx = q[0] - v.x, dy = q[1] - v.y, d = Math.hypot(dx, dy), rvx = v.vx - q[2], rvy = v.vy - q[3], rv = Math.hypot(rvx, rvy), HOLD = st.dist || 50;
    if (d < HOLD + 30 && rv < 0.3) { v.throttle = 0; RT.rcsOn = false; RT.rcs = [0, 0]; v.tgtV = T.id; return true; }
    const { F, m } = apThrust(v), k = rcsPower(v), ux = dx / (d || 1), uy = dy / (d || 1);
    const gap = d - HOLD, vdes = gap > 0 ? clamp(gap / 25, 0, 60) * (gap < 200 ? 0.55 : 1) : -0.3;
    const ex = ux * vdes - rvx, ey = uy * vdes - rvy, e = Math.hypot(ex, ey);
    if (d < 450 && k > 0 && e < 3 && resTotal(v, 'LF') > 1e-4) { if (RT.warp) setWarp(0, true); RT.rcsOn = true; apPoint(v, Math.atan2(dy, dx)); const fx = Math.cos(v.a), fy = Math.sin(v.a), f = ex * fx + ey * fy, sd = ex * -fy + ey * fx;
      RT.rcs = [Math.abs(sd) > 0.04 ? Math.sign(sd) : 0, Math.abs(f) > 0.04 ? Math.sign(f) : 0]; v.throttle = 0; return false; }
    RT.rcsOn = false; RT.rcs = [0, 0];
    if (F <= 0) { const p = stagePlan(v)[0]; if (p && p.t !== 'chute') { doStage(v); return false; } apFail(v, 'plus de carburant.'); return false; }
    if (e > 0.25) { const ta = Math.atan2(ey, ex); apPoint(v, ta); v.throttle = Math.abs(angDiff(ta, v.a)) < 0.12 ? clamp(e / (F / m) / 1.2, 0.02, 1) : 0; } else v.throttle = 0;
    if (v.throttle === 0 && d > 3000) { if (RT.warp !== PHYS_MAX) setWarp(PHYS_MAX, true); } else if (RT.warp) setWarp(0, true);
    return false;
  };
  if (typeof AP_LABEL === 'object') AP_LABEL.approach = 'Approche';
  // options supplémentaires du pilote automatique
  const _apSheet = apSheet;
  apSheet = function (v) {
    _apSheet(v); const B = $('#sheetB'); if (!B) return; let h = '';
    const near = U().vessels.filter(o => o !== v && !o.dead && o.kind === 'ship' && !o.landed && o.body === v.body);
    if (near.length && !v.landed) { h += '<div class="sec">Approche assistée (arrêt à 50 m, amarrage à la main)</div>';
      near.slice(0, 8).forEach(o => { const d = Math.hypot(o.x - v.x, o.y - v.y); h += `<div class="apg"><div class="grow">${isAst(o) ? '☄ ' : '🛰 '}${esc(o.name)}<br><small class="muted">à ${fmtD(d)}</small></div><button class="btn-cyan" data-f20n="${o.id}">Approcher</button></div>`; }); }
    const an = ANOMS.filter(a => anomKnown(a) && !(v.body === a.body && v.landed && anomDist(v, a) < 500));
    if (an.length) { h += '<div class="sec">Se poser près d\'une anomalie</div>';
      an.forEach(a => { let est = 0; const goal = { type: 'land', body: a.body, near: { body: a.body, th: a.th, name: a.name }, label: 'posé près de ' + a.name }; try { est = apEstimate(v, apBuild(v, goal)); } catch (e) { }
        h += `<div class="apg"><div class="grow">${ANOM_KIND[a.kind].split(' ')[0]} ${esc(a.name)} · ${BODIES[a.body].name}<br><small class="muted">Δv ≈ ${est.toFixed(0)} m/s${G.anom && G.anom[a.id] ? ' · déjà découverte' : ''}</small></div><button data-f20a="${a.id}">${v.landed ? '🚀 Décoller' : 'Y aller'}</button></div>`; }); }
    if (!h) return; const d = document.createElement('div'); d.innerHTML = h; B.insertBefore(d, B.children[1] || null);
    d.querySelectorAll('[data-f20n]').forEach(e => e.onclick = () => { const o = vById(+e.dataset.f20n); const err = apStart(v, { type: 'near', body: v.body, vid: o.id, label: 'à 50 m de ' + o.name }); if (err) { toast(err); return; } v.tgtV = o.id; closeSheet(); toast('🧭 Approche assistée : ' + esc(o.name), true); updateHud(); });
    d.querySelectorAll('[data-f20a]').forEach(e => e.onclick = () => { const a = ANOMS.find(x => x.id === e.dataset.f20a), err = apStart(v, { type: 'land', body: a.body, near: { body: a.body, th: a.th, name: a.name }, label: 'posé près de ' + a.name }); if (err) { toast(err); return; } closeSheet(); toast('🧭 Pilote auto : ' + esc(a.name), true); updateHud(); });
  };
  // --- infos de navigation : couloir de rentrée, atterrissage propulsé, anomalies ---
  navExtra = function (v, T, mode, cell) {
    if (!v || v.kind !== 'ship') return ''; let h = ''; const b = BODIES[v.body], r = Math.hypot(v.x, v.y); RT.sbWarn = false;
    if (v.rwy && v.landed) h += cell('V sol', fmtV(Math.abs(v.gs || 0))) + cell('Portance', ((RT.lift || 0) / (b.mu / (r * r)) * 100).toFixed(0) + ' %', (RT.lift || 0) > b.mu / (r * r) * 0.8 ? 'ok' : '');
    if (b.atmo && !v.landed) { const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu), pe = el.rp - b.R, alt = r - b.R;
      if (pe < b.atmo && alt > b.atmo * 0.25) { const f = pe / b.atmo; let txt, cls;
        if (f < 0.12) { txt = 'trop raide 🔥'; cls = 'bad'; } else if (f < 0.24) { txt = 'raide'; cls = 'wa'; } else if (f <= 0.6) { txt = 'idéal ✓'; cls = 'ok'; } else { txt = el.closed && el.ra < (b.soi || Infinity) ? 'aérofreinage' : 'rebond ⤴'; cls = 'wa'; }
        h += `<div class="nsec">☄ Rentrée</div>` + cell('Couloir', txt, cls) + cell('Pe / atmo', Math.round(Math.max(0, f) * 100) + ' %', cls) + cell('Visée', fmtD(b.atmo * 0.25) + '–' + fmtD(b.atmo * 0.6));
        if ((v.heat || 0) > 0.03) h += cell('Bouclier', Math.round(v.heat * 100) + ' %', v.heat > 0.7 ? 'bad' : v.heat > 0.4 ? 'wa' : ''); }
      else if ((v.heat || 0) > 0.03 && alt < b.atmo) h += cell('Échauffement', Math.round(v.heat * 100) + ' %', v.heat > 0.7 ? 'bad' : v.heat > 0.4 ? 'wa' : ''); }
    if (mode === 'surf' && !v.landed) { const vr = (v.x * v.vx + v.y * v.vy) / r, sp = Math.hypot(v.vx, v.vy), agl = aglOf(v);
      if (vr < -2 && agl < 40000 && (!b.atmo || nChutes(v) === 0 || r - b.R > b.atmo)) { const { F, m } = apThrust(v), g = b.mu / (r * r), a = F / m - g;
        if (F <= 0) h += `<div class="nsec">🔥 Freinage</div>` + cell('Moteur', 'aucun', 'bad');
        else if (a <= 0.05) h += `<div class="nsec">🔥 Freinage</div>` + cell('Poussée', 'trop faible', 'bad');
        else { const d = sp * sp / (2 * a), marg = agl - d * 1.08 - 15, now = marg <= 0, cls = now ? 'bad' : marg < d * 0.3 + 60 ? 'wa' : 'ok';
          h += `<div class="nsec">🔥 Atterrissage propulsé</div>` + cell('Arrêt en', fmtD(d)) + cell('Allumage', now ? 'MAINTENANT' : 'dans ' + fmtT(marg / Math.max(1, -vr)), cls) + cell('Durée', fmtT(sp / a));
          RT.sbWarn = now && v.throttle < 0.5; } } }
    if (mode === 'surf' || v.landed) { const a = nearestAnom(v); if (a && a.d < 60000 && (anomKnown(a.a) || a.d < 6000)) h += cell((G.anom && G.anom[a.a.id] ? '✓ ' : '👽 ') + esc(a.a.name).slice(0, 18), fmtD(a.d) + ' ' + (angDiff(a.a.th, Math.atan2(v.y, v.x)) > 0 ? '→' : '←')); }
    if (mode === 'tgt' && T && T.d > 400 && !v.ap) h += `<div class="nhint">🧭 Pilote auto › « Approche assistée » amène à 50 m.</div>`;
    return h;
  };
  // --- récupération des premiers étages ---
  const _decouple = decouple;
  decouple = function (v) {
    const n0 = RT.debris.length, sp = Math.hypot(v.vx, v.vy), th = Math.atan2(v.y, v.x), alt = altOf(v); _decouple(v);
    if (v.body !== 'terra' || RT.debris.length <= n0 || v.noRet48) return; const d = RT.debris[RT.debris.length - 1];
    let ch = 0, legs = false, eng = false, fuel = 0, val = 0; forEachInst(d.parts, (p, dd) => { val += (dd.cost || 0) * (p.n || 1); if (dd.chute) ch++; if (dd.legs) legs = true; if (dd.thrust && !(dd.r && dd.r.SF)) eng = true; fuel += (p.r && p.r.LF) || 0; });
    if (!ch && !(legs && eng && fuel > 0.05)) return;
    let f = ch ? 0.72 : 0.88; if (sp > 2600 || alt > 160000) f *= 0.35; else if (sp > 1800) f *= 0.7;
    f *= 1 - Math.min(0.3, Math.abs(angDiff(th, PAD_TH)) * BODIES.terra.R / 2e6); const ret = Math.round(val * f);
    if (ret < 50) return; G.recovQ = G.recovQ || []; G.recovQ.push({ t: U().t + 480, val: ret, name: v.name, how: ch ? 'sous parachutes' : 'au moteur' });
    note('♻ Étage ' + (ch ? 'sous parachutes' : 'propulsé') + ' : il redescend seul, ' + (window.FLT49 ? FLT49.txt(ret, '8 min') : '~' + money(ret) + ' récupérés dans 8 min') + '.'); };

  /* ================= 2. EXPLORATION ================= */
  function anomFix() { for (const a of ANOMS) { const b = BODIES[a.body]; if (!b.sea) continue; let th = a.th; for (let i = 0; i < 400 && surfaceAt(b, th).water; i++) th += 0.004; a.th = th; } }
  anomFix();
  function anomKnown(a) { return !!((G.anom && G.anom[a.id]) || (G.scanned && G.scanned[a.body]) || (G.anomSeen && G.anomSeen[a.id])); }
  function anomDist(v, a) { return Math.abs(angDiff(Math.atan2(v.y, v.x), a.th)) * BODIES[a.body].R; }
  function nearestAnom(v) { let best = null; for (const a of ANOMS) { if (a.body !== v.body) continue; const d = anomDist(v, a); if (!best || d < best.d) best = { a, d }; } return best; }
  function discover(a, v) {
    G.anom = G.anom || {}; if (G.anom[a.id]) return; G.anom[a.id] = U().t; const b = BODIES[a.body], crew = crewOf(v.kind === 'eva' ? { crew: v.crew || [] } : v);
    let sci = Math.round(10 + 9 * b.xp); if (crew.some(k => hasTr(k, 'curieux'))) sci = Math.round(sci * 1.5); const funds = 12000 * b.xp;
    if (usesScience()) G.science += sci; if (usesFunds()) G.funds += funds; addRep(4); for (const k of crew) k.anomD = true;
    note('👽 <b>Anomalie : ' + esc(a.name) + '</b> — ' + esc(a.desc) + (usesScience() ? ' · +' + sci + ' 🔬' : '') + (usesFunds() ? ' · +' + money(funds) : ''), true); logEvent('Anomalie découverte : ' + a.name + ' (' + b.name + ')'); Hap.tick(30);
    completeMission('anom1'); if (Object.keys(G.anom).length >= 5) completeMission('anom5'); if (a.kind === 'geyser') completeMission('geyser'); save(); }
  function anomTick() {
    for (const v of U().vessels) { if (v.dead || !(v.kind === 'ship' || v.kind === 'eva') || isAst(v)) continue; const near = ANOMS.filter(a => a.body === v.body); if (!near.length) continue;
      const surf = v.landed || (v.kind === 'eva' ? aglOf(v) < 80 : aglOf(v) < 350); for (const a of near) { const d = anomDist(v, a);
        if (surf && d < 250 && !(G.anom && G.anom[a.id])) discover(a, v);
        else if (v.id === U().active && d < 6000 && aglOf(v) < 20000 && !anomKnown(a)) { G.anomSeen = G.anomSeen || {}; G.anomSeen[a.id] = 1; note('📡 Signal inhabituel à ' + fmtD(d) + ' : ' + ANOM_KIND[a.kind] + '. Approche-toi à moins de 250 m.', true); } } } }
  // ceinture de Kuiper
  const _ensureAst = ensureAsteroids;
  ensureAsteroids = function () { _ensureAst(); const n = U().vessels.filter(v => isAst(v) && v.astZone === 'kuiper').length;
    for (let i = n; i < 3; i++) { const cls = ['A', 'B', 'B', 'C', 'D', 'D'][Math.floor(Math.random() * 6)], p = mkAsteroid(cls), r = 115e9 + Math.random() * 45e9, th = Math.random() * TAU, mu = BODIES.helios.mu, e = Math.random() * 0.1, sp = Math.sqrt(mu / r) * (1 + e * 0.5);
      p.r.ICE = Math.round((p.r.ORE || 0) * 0.6); newVessel({ name: astName() + ' (Kuiper ' + cls + ')', body: 'helios', x: r * Math.cos(th), y: r * Math.sin(th), vx: -sp * Math.sin(th), vy: sp * Math.cos(th), a: Math.random() * TAU, parts: [p], flew: true, t0: U().t, astZone: 'kuiper', w: 0 }); } };
  // jalons : retour d'échantillons, réutilisable, station permanente
  const _recover = recoverVessel;
  recoverVessel = function (v) {
    if (!v) return _recover(v);
    const crew = crewOf(v), xp0 = new Map(crew.map(k => [k.id, k.xp])), visits = Object.assign({}, v.visits || {}), flags = Object.assign({}, v.flags || {}), days = Math.max(0, (U().t - (v.launchT || U().t)) / DAY), name = v.name;
    const sample = (v.data || []).some(d => { const s = String(d.sub || ''); return /sol|eau/.test(s) && !/terra/i.test(s); }) || Object.keys(visits).some(id => id !== 'terra' && visits[id].land && (v.data || []).length);
    const res = _recover(v); if (!res) return res;
    if (sample) completeMission('sampleReturn');
    for (const k of crew) { const gain = k.xp - (xp0.get(k.id) || 0); let extra = 0; if (hasTr(k, 'ambit')) extra += gain * 0.25; if ((k.mor ?? 70) < 30) extra -= gain * 0.2; k.xp = Math.round((k.xp + extra) * 10) / 10;
      if (hasTr(k, 'robuste') && k.status === 'rest' && k.restUntil) { k.restUntil = U().t + (k.restUntil - U().t) / 2; k.restDays = Math.ceil((k.restDays || 0) / 2); }
      k.days = (k.days || 0) + days; k.bodies = k.bodies || {}; for (const id in visits) if (visits[id].soi || visits[id].land || visits[id].orbit) k.bodies[id] = 1; if (flags.orbit) k.orb = true;
      if (Object.keys(visits).some(id => id !== 'terra' && visits[id].land)) k.landOther = true; if (Object.keys(visits).some(id => ['jovis', 'thalassa', 'glacia', 'nevee', 'eolys', 'nyx', 'erebe'].includes(id))) k.deep = true;
      k.mor = clamp((k.mor ?? 70) + 20, 0, 100); (k.hist = k.hist || []).unshift({ t: U().t, msg: 'Vol « ' + name + ' » · ' + Object.keys(visits).map(id => BODIES[id].name).join(', ') + ' · ' + days.toFixed(1) + ' j' }); if (k.hist.length > 20) k.hist.length = 20;
      awardMedals(k); }
    save(); return res; };
  // vers Glacia, Névée, Nyx : missions SOI déjà gérées dans sim.js

  /* ================= 3. CONSTRUCTION ================= */
  // --- sous-assemblages ---
  const _buildPalette = buildPalette;
  buildPalette = function () {
    _buildPalette(); const cats = $('#hCats'), sb = document.createElement('button'); sb.textContent = '🧩 Sous-ass.'; if (HU.cat === 'subs') sb.className = 'on';
    sb.onclick = () => { HU.cat = 'subs'; buildPalette(); }; cats.insertBefore(sb, cats.children[1] || null);
    if (HU.cat !== 'subs') return; const pal = $('#hPal'); pal.innerHTML = ''; const L = G.subs || [];
    if (!L.length) { pal.innerHTML = '<p class="muted" style="padding:12px;font-size:12.5px">Aucun sous-assemblage. Touche une pièce de la fusée, puis « 🧩 Enregistrer » pour garder un étage ou un module et le réutiliser.</p>'; return; }
    L.forEach((s, i) => { const el = document.createElement('div'); el.className = 'pcard sub'; el.innerHTML = `<span class="rd">${s.where === 'top' ? 'HAUT' : 'BAS'}</span><img alt="" src="${GFX.thumb(s.parts[Math.floor(s.parts.length / 2)].id)}"><div class="nm">${esc(s.name)}</div><div class="pr">${s.parts.length} pièce(s)${usesFunds() ? ' · ' + designCost(s.parts).toLocaleString('fr-CA') + ' $' : ''}</div>`;
      el.onclick = () => subMenu(i); pal.appendChild(el); }); };
  function subMenu(i) { const s = G.subs[i];
    modal(`<h2>🧩 ${esc(s.name)}</h2><p class="muted">${s.parts.map(e => PARTS[e.id].name).join(' · ')}</p>`, [{ label: 'Supprimer', cls: 'btn-danger', fn: () => { G.subs.splice(i, 1); save(); buildPalette(); } }, { label: 'Ajouter en bas', fn: () => subInsert(s, 'bot') }, { label: 'Ajouter en haut', cls: 'btn-accent', fn: () => subInsert(s, 'top') }]); }
  function subInsert(s, where) { if (s.parts.some(e => !partUnlocked(e.id) || (e.rad || []).some(g => !partUnlocked(g.id)))) { toast('🔒 Ce sous-assemblage contient des pièces pas encore débloquées.'); return; }
    hSnap(); const P = JSON.parse(JSON.stringify(s.parts)); HU.design = where === 'top' ? P.concat(HU.design) : HU.design.concat(P); HU.sel = null; closeSheet(); hangarRefresh(); toast('🧩 « ' + esc(s.name) + ' » ajouté ' + (where === 'top' ? 'en haut' : 'en bas') + '.'); }
  const _hPartSheet = hPartSheet;
  hPartSheet = function () { _hPartSheet(); const S = HU.sel; if (!S || S.j !== undefined || !HU.design[S.i]) return; const B = $('#sheetB'), pfa = B && B.querySelector('.pfa'); if (!pfa) return;
    const a = document.createElement('div'); a.className = 'pfa'; a.style.marginTop = '6px'; a.innerHTML = '<button data-sub="top">🧩 Enregistrer : haut → ici</button><button data-sub="bot">🧩 Enregistrer : ici → bas</button>'; pfa.after(a);
    a.querySelectorAll('[data-sub]').forEach(e => e.onclick = () => { const where = e.dataset.sub, i = HU.sel.i, parts = where === 'top' ? HU.design.slice(0, i + 1) : HU.design.slice(i);
      modal(`<h2>🧩 Nouveau sous-assemblage</h2><p class="muted">${parts.length} pièce(s) : ${esc(parts.map(x => PARTS[x.id].name).join(', ')).slice(0, 160)}</p><input id="subName" maxlength="28" style="width:100%" value="${esc(PARTS[parts[where === 'top' ? parts.length - 1 : 0].id].name)}">`,
        [{ label: 'Annuler' }, { label: 'Enregistrer', cls: 'btn-accent', fn: () => { const n = ($('#subName') && $('#subName').value.trim()) || 'Sous-assemblage'; G.subs = G.subs || []; G.subs.push({ name: n, where, parts: JSON.parse(JSON.stringify(parts)) }); save(); toast('🧩 « ' + esc(n) + ' » enregistré : onglet 🧩 de la palette.', true); } }]); }); };
  // --- piste et avions spatiaux ---
  const _doLaunch = doLaunch;
  doLaunch = function (D, name, crew, cost) {
    let wings = 0, gear = false; for (const e of D) { if (PARTS[e.id].wing) wings++; for (const g of e.rad || []) { if (PARTS[g.id].wing) wings++; if (PARTS[g.id].wheel || g.id === 'gear') gear = true; } }
    if (!wings || !gear) return _doLaunch(D, name, crew, cost);
    modal('<h2>Site de lancement</h2><p>Ton engin a des ailes et un train : il peut décoller de la <b>piste</b> comme un avion. Pousse les gaz, laisse-le accélérer, puis lève le nez (⟲ ⟳) vers 15° pour décoller.</p>',
      [{ label: '🚀 Rampe verticale', fn: () => _doLaunch(D, name, crew, cost) }, { label: '✈ Piste', cls: 'btn-accent', fn: () => { RT.rwyNext = true; _doLaunch(D, name, crew, cost); } }]); };
  const _launch = launchVessel;
  launchVessel = function (design, name, crewIds, cost) { const v = _launch(design, name, crewIds, cost); v.launchT = U().t; v.chd = {};
    if (RT.rwyNext) { RT.rwyNext = false; const b = BODIES.terra, h0 = rwyClear(v.parts), r = b.R + PAD_H + h0, th = RWY_TH0; v.x = Math.cos(th) * r; v.y = Math.sin(th) * r; v.a = th + PI / 2; v.sasT = v.a; v.rwy = true; v.gs = 0; v.rwyH = h0; v.throttle = 0; v.landed = true; v.sas = 'off'; note('✈ En bout de piste. ÉTAGE pour allumer, gaz à fond, puis lève le nez vers 15°.', true); }
    save(); return v; };
  function rwyStep(v, dt, isActive) {
    const b = BODIES[v.body], gm = geom(v.parts), r = Math.hypot(v.x, v.y), th = Math.atan2(v.y, v.x), m = gm.M, g = b.mu / (r * r), alt = r - b.R;
    let rho = 0; if (b.atmo && alt < b.atmo) rho = b.rho0 * Math.exp(-alt / b.H); const pf = b.atmo ? Math.min(1, rho / Math.max(b.rho0, 1)) : 0;
    const ctl = isActive && controllable(v), on = RT.engOn[v.id] || (RT.engOn[v.id] = []), thr = burnEngines(v, dt, pf, ctl ? v.throttle : 0, on);
    if (isActive) { RT.thrNow = thr; RT.pf = pf; RT.flux = 0; RT.fluxV = 0; RT.gforce = 1; }
    const gs = v.gs || 0; rotateStep(v, dt, thr, gm, rho, Math.abs(gs), ctl);
    const s = Math.cos(v.a - (th + PI / 2)) >= 0 ? 1 : -1, ta = th + s * PI / 2; let pu = -s * angDiff(v.a, ta);
    if (pu < -0.02) { pu = -0.02; v.w = 0; } if (pu > 0.32) { pu = 0.32; v.w = 0; } v.a = angN(ta - s * pu);
    const at = thr / m * Math.cos(v.a - (th + PI / 2)), ar = thr / m * Math.cos(v.a - th), S = wingArea(v);
    const fric = (v.throttle < 0.02 ? 0.25 : 0.02) * g, drag = 0.5 * rho * gs * gs * 0.3 * gm.wmax * gm.wmax * (gm.aero || 1) / 1000 / m;
    let ngs = gs + at * dt; const dec = (fric + drag) * dt; if (Math.abs(ngs) <= dec) ngs = Math.abs(at) > fric ? ngs : 0; else ngs -= Math.sign(ngs) * dec;
    const cl = 1.1 * Math.sin(2 * clamp(pu + 0.05, -0.7, 0.7)), L = 0.5 * rho * ngs * ngs * S * cl / 1000 / m; if (isActive) RT.lift = L;
    if ((L + ar > g * 1.0 && Math.abs(ngs) > 12) || ar > g * 1.05) {
      const ux = Math.cos(th), uy = Math.sin(th); v.landed = false; v.rwy = false; v.flew = true; v.vx = -uy * ngs + ux * 1.5; v.vy = ux * ngs + uy * 1.5; v.gs = 0; v.x += ux * 0.5; v.y += uy * 0.5;
      if (v.body === 'terra' && Math.abs(angDiff(th, PAD_TH)) < 0.02) completeMission('runway1'); note('✈ Décollage !', true); Hap.tick(25); systemsStep(v, dt, 0); return; }
    const th2 = th + ngs * dt / r, sf = surfaceAt(b, th2, v.pl);
    if (sf.water) { v.gs = 0; if (isActive) RT.roverMsg = 'eau'; systemsStep(v, dt, 0); return; }
    const rr = sf.r + (v.rwyH || rwyClear(v.parts)); v.x = Math.cos(th2) * rr; v.y = Math.sin(th2) * rr; v.a = angN(v.a + (th2 - th)); v.gs = ngs; v.vx = v.vy = 0;
    if (Math.abs(ngs) > 0.2) v.odo = (v.odo || 0) + Math.abs(ngs) * dt; systemsStep(v, dt, 0);
  }
  const _phys = physStep;
  physStep = function (v, dt, isActive) { if (v.rwy && v.landed && v.kind === 'ship' && !v.dead) return rwyStep(v, dt, isActive); if (v.rwy && !v.landed) v.rwy = false; return _phys(v, dt, isActive); };
  const _ground = groundCheck;
  groundCheck = function (v, gm) {
    if (!v.landed && v.kind === 'ship' && !v.dead && wingArea(v) > 0 && gearOk(v)) { const b = BODIES[v.body];
      if (b.type !== 'gas' && b.type !== 'star') { const r = Math.hypot(v.x, v.y), th = Math.atan2(v.y, v.x), sf = surfaceAt(b, th, v.pl), h0 = rwyClear(v.parts);
        if (!sf.water && r - sf.r < h0 + 0.4) { const ux = v.x / r, uy = v.y / r, vr = v.vx * ux + v.vy * uy, vt = -v.vx * uy + v.vy * ux, s = Math.cos(v.a - (th + PI / 2)) >= 0 ? 1 : -1, pu = -s * angDiff(v.a, th + s * PI / 2);
          if (Math.abs(pu) < 0.4 && vr > -legTol(v) && (Math.sign(vt) === s || Math.abs(vt) < 5) && Math.abs(vt) < 220) {
            v.landed = true; v.rwy = true; v.gs = vt; v.rwyH = h0; v.vx = v.vy = 0; v.w = 0; v.x = ux * (sf.r + h0); v.y = uy * (sf.r + h0); v.a = angN(th + s * PI / 2 - s * clamp(pu, 0, 0.3));
            onLanded(v); if (v.body === 'terra' && v.flew) completeMission('runway2'); Hap.tick(25); return; } } } }
    return _ground(v, gm); };
  // --- colonies ---
  function colOf(v) { G.col = G.col || {}; return G.col[v.id] || (G.col[v.id] = { mods: {}, pop: 0, grow: 0, t: U().t }); }
  function colonyCand(v) { return v && !v.dead && v.kind === 'ship' && v.landed && v.body !== 'terra' && (v.parts.some(p => p.id === 'baseHab') || (v.crew.length && seats(v) >= 3)); }
  function colStats(v) { const c = colOf(v), M = c.mods, crew = v.crew.length; return { c, cap: seats(v) + 4 * (M.hab || 0), res: crew + c.pop, food: 3 * (M.serre || 0) + (v.body === 'eden' ? 4 : 0), air: v.body === 'eden' || BODIES[v.body].breathable ? 99 : 4 * (M.o2 || 0) + (c.ice42 ? 2 * (M.hab || 0) : 0) }; }
  function colTick(dtDays) {
    if (!G.col) return; for (const id in G.col) { const v = vById(+id); if (!v || v.dead || !v.landed) { if (!v || v.dead) delete G.col[id]; continue; } const S = colStats(v), c = S.c, M = c.mods;
      if (c.pop > 0 && (S.food < c.pop || S.air < c.pop)) { c.grow -= dtDays / 10; if (c.grow <= -1) { c.grow = 0; c.pop--; note('⚠ Colonie de ' + v.name + ' : un·e habitant·e repart (vivres ou air insuffisants).'); } }
      else if (S.food >= c.pop + 1 && S.air >= c.pop + 1 && S.cap > S.res && v.crew.length) { c.grow += dtDays / 20 * (window.GROW42 ? GROW42(v, c) : 1); if (c.grow >= 1) { c.grow = 0; c.pop++; note('👶 La colonie de ' + v.name + ' grandit : ' + (v.crew.length + c.pop) + ' habitants.', true); logEvent('Colonie ' + v.name + ' : ' + (v.crew.length + c.pop) + ' habitants'); } }
      else c.grow = Math.max(0, c.grow);
      const inc = c.pop * 600 + (M.atelier || 0) * 1500, sci = (M.labo || 0) * 2 + (M.atelier || 0) * 0.5 + c.pop * 0.1;
      if (usesFunds()) G.funds += inc * dtDays; if (usesScience()) G.science += sci * dtDays; if (v.crew.length + c.pop >= 6) completeMission('colony1'); } }
  window.colBuild = (v, k) => colBuild(v, k); window.colStats = v => colStats(v); window.colonyCand = v => colonyCand(v);
  function colBuild(v, k) { const md = COLMODS[k], S = colStats(v);
    if (k === 'hab' || true) { const metHave = resTotal(v, 'MET');
      if (metHave >= md.met) { resDraw(v, 'MET', md.met); }
      else if (sandbox()) { }
      else if (usesFunds()) { const c = md.met * 60000; if (G.funds < c) { toast('Il faut ' + md.met + ' t de métaux sur place, ou ' + money(c) + ' pour une livraison depuis Terra.'); return false; } G.funds -= c; }
      else { const c = md.met * 12; if (G.science < c) { toast('Il faut ' + md.met + ' t de métaux sur place, ou ' + c + ' 🔬.'); return false; } G.science -= c; } }
    S.c.mods[k] = (S.c.mods[k] || 0) + 1; logEvent(v.name + ' : ' + md.name + ' construit·e'); Hap.tick(15); save(); return true; }
  // --- routes logistiques ---
  const ROUTE_RES = ['LS', 'O2', 'LF', 'MET', 'ORE', 'ICE', 'XE', 'LH', 'EC'], BUY = { LS: 300, O2: 40, LF: 1500, XE: 25000, LH: 3500, EC: 2, MET: 12000, ORE: 2000, ICE: 900 };
  function routeFee(from, to) { if (!usesFunds()) return 0; const tb = to.body, fb = from ? from.body : 'terra'; if (tb === fb) return tb === 'terra' ? 3000 : 2500; return Math.round(6000 + 9000 * (BODIES[tb].xp || 1)); }
  function routeTick() {
    if (!G.routes || !G.routes.length) return; const t = U().t;
    for (const R of G.routes) { if (t < R.next) continue; R.next = t + R.every * DAY; const to = vById(R.to), from = R.from === 'terra' ? null : vById(R.from);
      if (!to || to.dead || (R.from !== 'terra' && (!from || from.dead))) { R.err = 'vaisseau introuvable'; continue; }
      const free = Math.max(0, resCap(to, R.res) - resTotal(to, R.res)); let amt = Math.min(R.amt, free); if (from) amt = Math.min(amt, resTotal(from, R.res));
      const fee = routeFee(from, to) + (from ? 0 : Math.round(amt * (BUY[R.res] || 1000)));
      if (amt < 1e-3) { R.err = free < 1e-3 ? 'destination pleine' : 'source vide'; continue; } if (usesFunds() && G.funds < fee) { R.err = 'fonds insuffisants'; continue; }
      if (from) resDraw(from, R.res, amt); resAdd(to, R.res, amt); if (usesFunds()) G.funds -= fee; R.err = null; R.n = (R.n || 0) + 1;
      const lb = RES_LBL[R.res] || ['', R.res, '']; note('🚚 Livraison : ' + amt.toFixed(amt < 10 ? 2 : 0) + ' ' + lb[2] + ' ' + lb[1] + ' → ' + to.name + (fee ? ' (' + money(fee) + ')' : '')); completeMission('route1'); } }

  /* ================= 4. ÉQUIPAGE ================= */
  const TR_IDS = Object.keys(TRAITS);
  function seedTraits(k) { if (k.tr) return; const h = (k.id * 7919 + (k.name || '').length * 31) % 1000, a = TR_IDS[h % TR_IDS.length], b = TR_IDS[(h * 13 + 5) % TR_IDS.length]; k.tr = h % 3 === 0 && a !== b ? [a, b] : [a]; if (k.mor == null) k.mor = 72; }
  function ensureCrew() { for (const k of G.crew) seedTraits(k); }
  function moraleTick(dtDays) {
    for (const k of G.crew) { if (k.status === 'dead') continue; seedTraits(k);
      if (k.status === 'flight') { const v = vesselOfCrew(k); let dec = 0.8; if (v && v.kind === 'ship') { if (stationLike(v) || seats(v) >= 4) dec = 0.35; if (G.col && G.col[v.id] && G.col[v.id].mods.serre) dec = 0.2; if (crewOf(v).some(o => o !== k && hasTr(o, 'social'))) dec -= 0.4; if (sleepers && sleepers(v).some(x => x === k || x === k.id || (x && x.id === k.id))) dec = 0; }
        if (hasTr(k, 'calme')) dec *= 0.6; if (hasTr(k, 'anxieux')) dec *= 1.6; k.mor = clamp((k.mor ?? 70) - dec * dtDays, hasTr(k, 'brave') ? 40 : 0, 100); }
      else if (k.status === 'ok' || k.status === 'rest') k.mor = clamp((k.mor ?? 70) + 1.5 * dtDays, 0, Math.max(k.mor ?? 70, 80));
      if (k.status === 'train' && U().t >= (k.trainUntil || 0)) { k.status = 'ok'; k.xp = Math.round((k.xp + (k.trainXp || 0)) * 10) / 10; k.mor = clamp((k.mor ?? 70) + (k.trainMor || 5), 0, 100); note('🎓 ' + k.name + ' a terminé sa formation (+' + k.trainXp + ' XP).', true); logEvent(k.name + ' : formation terminée'); k.trainXp = 0; } } }
  function awardMedals(k) { k.med = k.med || {}; const have = { first: k.flights >= 1, orbit: !!k.orb, eva: (k.evas || 0) >= 1, other: !!k.landOther, explo: Object.keys(k.bodies || {}).length >= 3, vet: k.flights >= 5, long: (k.days || 0) >= 30, anom: !!k.anomD, deep: !!k.deep };
    for (const M of MEDALS) if (have[M.id] && !k.med[M.id]) { k.med[M.id] = U().t; k.mor = clamp((k.mor ?? 70) + 5, 0, 100); note(M.ic + ' ' + k.name + ' reçoit la médaille « ' + M.name + ' » !', true); logEvent(k.name + ' : médaille ' + M.name); } }
  const _crewEq = crewEq; crewEq = function (v) { const e = _crewEq(v); if (!v || !v.crew || !v.crew.length) return e; const fr = crewOf(v).filter(k => hasTr(k, 'frugal')).length; return Math.max(0, e - fr * 0.15); };
  const _sciBonus = sciBonus; sciBonus = function (v) { let s = _sciBonus(v); const c = v && v.crew ? crewOf(v) : []; if (!c.length) return s;
    if (c.some(k => hasTr(k, 'genie'))) s *= 1.1; if (c.some(k => hasTr(k, 'anxieux'))) s *= 1.1; const mo = c.reduce((a, k) => a + (k.mor ?? 70), 0) / c.length; if (mo < 30) s *= 0.85; else if (mo > 80) s *= 1.05; return s; };
  const _startEVA = startEVA; startEVA = function (v, crewId) { const r = _startEVA(v, crewId); const k = G.crew.find(x => x.id === crewId); if (k && r !== false && r !== null && r !== undefined) { k.evas = (k.evas || 0) + 1; } return r; };
  function moraleBar(k) { const m = Math.round(k.mor ?? 70), c = m < 30 ? 'var(--bad)' : m < 55 ? 'var(--warn)' : 'var(--good,#7dd87d)'; return `<div class="mor"><span>Moral ${m < 30 ? '😟' : m < 55 ? '😐' : m < 85 ? '🙂' : '😄'}</span><i><b style="width:${m}%;background:${c}"></b></i></div>`; }
  const _crewCard = crewCard;
  crewCard = function (k, extra) { seedTraits(k); let h = _crewCard(k, extra);
    if (k.status === 'train') h = h.replace('<span class="tag ok">Disponible</span>', '<span class="tag go">🎓 Formation · ' + Math.max(1, Math.ceil(((k.trainUntil || 0) - U().t) / DAY)) + ' j</span>');
    const med = MEDALS.filter(M => k.med && k.med[M.id]).map(M => M.ic).join('');
    const add = `<div class="trs">${(k.tr || []).map(t => `<span class="trt" title="${esc(TRAITS[t].desc)}">${TRAITS[t].ic} ${TRAITS[t].name}</span>`).join('')}${med ? '<span class="meds">' + med + '</span>' : ''}</div>${k.status !== 'dead' ? moraleBar(k) : ''}<div class="kbt"><button data-kfiche="${k.id}">📋 Fiche</button>${k.status === 'ok' && !extra ? `<button data-ktrain="${k.id}" class="btn-cyan">🎓 Former</button>` : ''}</div>`;
    const i = h.lastIndexOf('</div>'); return h.slice(0, i) + add + h.slice(i); };
  const _panelCrew = panelCrew;
  panelCrew = function () { ensureCrew(); _panelCrew(); $('#cHire').onclick = openRecruit;
    $$('[data-kfiche]').forEach(b => b.onclick = () => crewSheet(G.crew.find(k => k.id === +b.dataset.kfiche)));
    $$('[data-ktrain]').forEach(b => b.onclick = () => trainMenu(G.crew.find(k => k.id === +b.dataset.ktrain))); };
  function crewSheet(k) { if (!k) return; seedTraits(k); const s = stars(k.xp);
    modal(`<div style="display:flex;gap:12px;align-items:center">${avatar(k, 64)}<div><h2 style="margin:0">${esc(k.name)}</h2><div class="muted">${ROLES[k.role]} · <span class="stars">${'★'.repeat(s)}${'☆'.repeat(5 - s)}</span> · ${k.xp} XP</div></div></div>
      ${moraleBar(k)}<div class="sec">Traits</div>${(k.tr || []).map(t => `<div style="font-size:13px">${TRAITS[t].ic} <b>${TRAITS[t].name}</b> — <span class="muted">${TRAITS[t].desc}</span></div>`).join('')}
      <div class="sec">Carrière</div><div class="mono" style="font-size:12px">${k.flights} vol(s) · ${(k.days || 0).toFixed(1)} j dans l'espace · ${k.evas || 0} sortie(s)<br>Astres : ${Object.keys(k.bodies || {}).map(id => BODIES[id].name).join(', ') || '—'}</div>
      <div class="sec">Médailles</div><div class="medg">${MEDALS.map(M => `<div class="med ${k.med && k.med[M.id] ? 'on' : ''}" title="${esc(M.desc)}"><span>${M.ic}</span><small>${M.name}</small></div>`).join('')}</div>
      ${(k.hist || []).length ? '<div class="sec">Journal</div>' + k.hist.slice(0, 8).map(e => `<div style="font-size:12px"><span class="mono muted">${fmtDate(e.t).split(' · ').slice(0, 2).join(' · ')}</span> ${esc(e.msg)}</div>`).join('') : ''}`); }
  const TRAIN = [{ id: 'sim', name: 'Simulateur de vol', xp: 3, days: 5, cost: 5000, mor: 3 }, { id: 'surv', name: 'Stage de survie', xp: 2, days: 3, cost: 3000, mor: 12 }, { id: 'cent', name: 'Centrifugeuse et piscine EVA', xp: 5, days: 10, cost: 12000, mor: 0 }];
  function trainMenu(k) { if (!k || k.status !== 'ok') return; const cap = k.xp >= 16;
    modal(`<h2>🎓 Former ${esc(k.name)}</h2><p class="muted">La formation au sol fait gagner de l'expérience sans risque, jusqu'à 3 ★ (16 XP). Au-delà, il faut voler.</p>${cap ? '<p class="tag wa">Déjà 3 ★ : plus rien à apprendre au sol.</p>' : ''}`,
      [{ label: 'Annuler' }, ...(cap ? [] : TRAIN.map(P => ({ label: P.name + ' · ' + P.days + ' j' + (usesFunds() ? ' · ' + money(P.cost) : ''), cls: 'btn-cyan', fn: () => { if (usesFunds() && G.funds < P.cost) { toast('Fonds insuffisants.'); return; } if (usesFunds()) G.funds -= P.cost; k.status = 'train'; k.trainUntil = U().t + P.days * DAY; k.trainXp = Math.min(P.xp, 16 - k.xp); k.trainMor = P.mor; logEvent(k.name + ' : ' + P.name); save(); toast('🎓 ' + k.name + ' part en formation (' + P.days + ' j). Avance le temps à la station de suivi.'); if (screen === 'panel' && panelKind === 'crew') panelCrew(); } })))]); }
  function mkCand() { const role = rnd(Object.keys(ROLES)), vet = Math.random() < 0.25, n1 = TR_IDS[Math.floor(Math.random() * TR_IDS.length)], n2 = TR_IDS[Math.floor(Math.random() * TR_IDS.length)];
    return { name: rnd(FN.concat(FN2)) + ' ' + rnd(LN.concat(LN2)), role, tr: Math.random() < 0.4 && n1 !== n2 ? [n1, n2] : [n1], xp: vet ? 4 + Math.floor(Math.random() * 6) : Math.floor(Math.random() * 2), suit: Math.floor(Math.random() * 6) }; }
  function candCost(c) { return Math.round(HIRE_COST * (1 + c.xp / 4) / 500) * 500; }
  function openRecruit() { if (!G.cands || !G.cands.list || U().t - G.cands.t > 20 * DAY) G.cands = { t: U().t, list: [mkCand(), mkCand(), mkCand()] };
    const L = G.cands.list; modal(`<h2>Recrutement</h2><p class="muted">Candidat·e·s de la promotion. Nouvelle promotion tous les 20 jours.</p>${L.map((c, i) => `<div class="row" style="align-items:flex-start">${avatar(Object.assign({ status: 'ok' }, c), 44)}<div class="grow"><b>${esc(c.name)}</b><div class="muted" style="font-size:12px">${ROLES[c.role]} · <span class="stars">${'★'.repeat(stars(c.xp))}</span> ${c.xp} XP</div><div style="font-size:12px">${c.tr.map(t => TRAITS[t].ic + ' ' + TRAITS[t].name).join(' · ')}</div></div><button class="btn-accent" data-cand="${i}">${usesFunds() ? money(candCost(c)) : 'Engager'}</button></div>`).join('') || '<p>Plus de candidat·e·s : reviens plus tard.</p>'}`,
      [{ label: 'Fermer' }, ...(usesFunds() ? [{ label: 'Nouvelle promotion · ' + money(2000), fn: () => { if (G.funds < 2000) { toast('Fonds insuffisants.'); return; } G.funds -= 2000; G.cands = null; openRecruit(); } }] : [])],
      { onOpen: B => B.querySelectorAll('[data-cand]').forEach(e => e.onclick = () => { const c = L[+e.dataset.cand], cost = candCost(c);
        if (G.crew.filter(k => k.status !== 'dead').length >= lim('roster')) { toast('Effectif maximum atteint : améliore le Centre des astronautes.'); return; }
        if (usesFunds() && G.funds < cost) { toast('Fonds insuffisants.'); return; } if (usesFunds()) G.funds -= cost;
        const k = { id: G.nextCrewId++, name: c.name, role: c.role, suit: c.suit, xp: c.xp, status: 'ok', flights: 0, tr: c.tr, mor: 80 }; G.crew.push(k); L.splice(+e.dataset.cand, 1); logEvent(k.name + ' rejoint le corps des astronautes'); save(); closeModal(); toast('👋 Bienvenue à ' + esc(k.name) + ' !', true); Hap.tick(15); if (screen === 'panel' && panelKind === 'crew') panelCrew(); }) }); }

  /* ================= 5. EXPÉRIENCE ================= */
  // --- défis chronométrés ---
  function defiCheck(v) { if (!v || v.dead || v.kind !== 'ship' || !v.launchT || !v.chd) return; const el = U().t - v.launchT, b = v.body, alt = altOf(v);
    const ok = { d_alt: b === 'terra' && alt > 10000, d_space: b === 'terra' && alt > 70000, d_orbit: b === 'terra' && inStableOrbit(v), d_back: b === 'terra' && v.landed && v.flags.space, d_pad: b === 'terra' && v.landed && v.flags.alt10 && Math.abs(angDiff(Math.atan2(v.y, v.x), PAD_TH)) * BODIES.terra.R < 500, d_mland: b === 'selene' && v.landed && v.flew, d_dock: !!((v.docks && v.docks.length) || (typeof hasBranches === 'function' && hasBranches(v))) };
    for (const D of DEFIS) { if (v.chd[D.id] || !ok[D.id]) continue; v.chd[D.id] = el; G.best = G.best || {}; const prev = G.best[D.id], md = el <= D.gold ? '🥇' : el <= D.silver ? '🥈' : el <= D.bronze ? '🥉' : '';
      if (!prev || el < prev) { G.best[D.id] = el; try { const L = JSON.parse(localStorage.getItem('astra_best') || '{}'); if (!L[D.id] || el < L[D.id]) { L[D.id] = el; localStorage.setItem('astra_best', JSON.stringify(L)); } } catch (e) { } toast('⏱ ' + (prev ? 'Nouveau record' : 'Défi') + ' « ' + D.name + ' » : ' + fmtTime(el) + ' ' + md, true); Hap.tick(20); } } }
  // --- musique d'ambiance procédurale ---
  const Mus = { g: null, next: 0, mood: '', chord: 0,
    MOODS: { center: { root: 57, sc: [0, 2, 4, 6, 7, 9, 11], tempo: 3.6, prog: [0, 3, 5, 4] }, hangar: { root: 60, sc: [0, 2, 4, 7, 9], tempo: 3.2, prog: [0, 2, 3, 1] }, launch: { root: 50, sc: [0, 2, 3, 5, 7, 9, 10], tempo: 2.4, prog: [0, 4, 3, 4] },
      orbit: { root: 52, sc: [0, 2, 4, 6, 7, 9, 11], tempo: 4.4, prog: [0, 1, 4, 2] }, deep: { root: 45, sc: [0, 1, 3, 5, 7, 8, 10], tempo: 5.2, prog: [0, 5, 3, 6] }, surface: { root: 55, sc: [0, 2, 4, 7, 9], tempo: 4, prog: [0, 3, 1, 4] }, reentry: { root: 41, sc: [0, 1, 3, 6, 7, 10], tempo: 1.8, prog: [0, 1, 0, 3] } },
    init() { const c = Snd.ctx; if (!c || this.g) return; try { this.g = c.createGain(); this.g.gain.value = 0; const d = c.createDelay(2), fb = c.createGain(), lp = c.createBiquadFilter(); d.delayTime.value = 0.47; fb.gain.value = 0.42; lp.type = 'lowpass'; lp.frequency.value = 1600;
      this.g.connect(c.destination); this.g.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); const wet = c.createGain(); wet.gain.value = 0.55; lp.connect(wet); wet.connect(c.destination); this.next = c.currentTime + 0.5; } catch (e) { this.g = null; } },
    pick() { if (screen === 'hangar') return 'hangar'; if (screen !== 'flight') return 'center'; const v = activeV(); if (!v || v.dead) return 'center'; const b = BODIES[v.body];
      if ((RT.fluxV || RT.flux || 0) > 0.004) return 'reentry'; if (v.landed && v.body !== 'terra') return 'surface'; if (['terra', 'selene', 'minara'].includes(v.body) || v.body === 'helios' && Math.hypot(v.x, v.y) < BODIES.terra.orbitR * 1.3) { if (b.atmo && altOf(v) < b.atmo) return 'launch'; return 'orbit'; } return 'deep'; },
    note(f, t0, dur, vol, type) { const c = Snd.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + Math.min(1.4, dur * 0.35)); g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur); o.connect(g); g.connect(this.g); o.start(t0); o.stop(t0 + dur + 0.05); },
    bell(f, t0, vol) { const c = Snd.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 2.6); o.connect(g); g.connect(this.g); o.start(t0); o.stop(t0 + 2.7); },
    tick() { const c = Snd.ctx; if (!c) return; if (!this.g) this.init(); if (!this.g) return; const on = G.sound && UIP.music !== false && c.state === 'running';
      this.g.gain.setTargetAtTime(on ? 0.5 * (UIP.musVol ?? 0.6) : 0, c.currentTime, 0.8); if (!on) { this.next = c.currentTime + 0.5; return; }
      const mood = this.pick(); if (mood !== this.mood) { this.mood = mood; this.chord = 0; } if (c.currentTime < this.next - 0.15) return;
      const M = this.MOODS[mood], t0 = Math.max(c.currentTime, this.next), sc = M.sc, deg = M.prog[this.chord++ % M.prog.length], hz = n => 440 * Math.pow(2, (n - 69) / 12), stp = i => M.root + sc[i % sc.length] + 12 * Math.floor(i / sc.length);
      for (const [i, oct] of [[deg, 0], [deg + 2, 0], [deg + 4, 0], [deg, -1]]) this.note(hz(stp(i) + oct * 12), t0, M.tempo * 1.9, oct < 0 ? 0.028 : 0.022, oct < 0 ? 'sine' : 'triangle');
      const nb = mood === 'reentry' ? 0 : Math.floor(Math.random() * 3); for (let j = 0; j < nb; j++) this.bell(hz(stp(Math.floor(Math.random() * sc.length * 2)) + 12), t0 + Math.random() * M.tempo, 0.018);
      if (mood === 'launch' || mood === 'reentry') this.note(hz(M.root - 12), t0, M.tempo * 1.1, 0.03, 'sawtooth');
      this.next = t0 + M.tempo; } };
  window.Mus = Mus;
  // --- mode photo ---
  const FILTERS = [['Normal', ''], ['Cinéma', 'contrast(1.15) saturate(1.2) brightness(0.95)'], ['N&B', 'grayscale(1) contrast(1.2)'], ['Rétro', 'sepia(0.6) contrast(1.1) saturate(1.2)'], ['Chaud', 'saturate(1.3) hue-rotate(-12deg) brightness(1.05)'], ['Froid', 'saturate(1.1) hue-rotate(18deg) brightness(1.02)'], ['Nuit', 'brightness(0.75) contrast(1.35) saturate(0.7) hue-rotate(190deg)'], ['Rêve', 'saturate(1.6) contrast(0.9) brightness(1.08) blur(0.4px)']];
  function photoOn(on) { RT.photo = !!on; document.documentElement.classList.toggle('photo', RT.photo); const bar = $('#photoBar'); bar.classList.toggle('hidden', !RT.photo); if (!RT.photo) { $('#gl').style.filter = ''; camPadShow(false); bar.classList.remove('min'); }
    else { if (RT.map) toggleMap(false); closeSheet(); RT.photoF = RT.photoF || 0; photoBar(); } }
  function photoBar() { const bar = $('#photoBar'); bar.innerHTML = `<div class="pf">${FILTERS.map((f, i) => `<button data-pf="${i}" class="${i === RT.photoF ? 'on' : ''}">${f[0]}</button>`).join('')}</div><div class="pb"><button id="phCam">🎥 Caméra</button><button id="phMin">◐ Interface</button><button id="phShot" class="btn-accent">📸 Capturer</button><button id="phX">✕</button></div>`;
    $('#gl').style.filter = FILTERS[RT.photoF][1]; bar.querySelectorAll('[data-pf]').forEach(e => e.onclick = () => { RT.photoF = +e.dataset.pf; photoBar(); });
    $('#phCam').onclick = () => camPadShow(!RT.camPad); $('#phMin').onclick = () => bar.classList.toggle('min'); $('#phX').onclick = () => photoOn(false); $('#phShot').onclick = photoShot; }
  function photoShot() { try { const cv = $('#gl'); GFX.renderFlight(0); const url = cv.toDataURL('image/png'), img = new Image(); Snd.clack(); Hap.tick(20);
      img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); if ('filter' in x) x.filter = FILTERS[RT.photoF][1] || 'none'; x.drawImage(img, 0, 0); x.filter = 'none';
        const s = Math.max(14, Math.round(c.width / 60)); x.font = '600 ' + s + 'px "Chakra Petch", sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)'; x.textAlign = 'right'; const v = activeV(); x.fillText('PROGRAMME ASTRA · ' + (v ? v.name + ' · ' + BODIES[v.body].name : '') + ' · ' + fmtDate(U().t).split(' · ').slice(0, 2).join(' · '), c.width - s, c.height - s);
        const out = c.toDataURL('image/jpeg', 0.92); const nm = 'astra-' + Date.now() + '.jpg'; if (window.ALB48) ALB48.addManual(out);
        modal(`<h2>📸 Photo</h2><img src="${out}" style="width:100%;border-radius:10px" alt="Capture"><p class="muted" style="font-size:12px">Sur iPhone : appui long sur l'image › « Ajouter à Photos ».</p>`, [{ label: 'Fermer' }, { label: 'Partager / enregistrer', cls: 'btn-accent', keep: true, fn: () => photoSave(out, nm) }]); };
      img.src = url; } catch (e) { toast('Capture impossible : ' + e.message); } }
  async function photoSave(dataUrl, nm) { try { const blob = await (await fetch(dataUrl)).blob(), f = new File([blob], nm, { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Programme Astra' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { const a = document.createElement('a'); a.href = dataUrl; a.download = nm; document.body.appendChild(a); a.click(); a.remove(); toast('Image enregistrée.'); } catch (e) { toast('Fais un appui long sur l\'image pour l\'enregistrer.'); } }
  const _advance = advance; advance = function (T) { if (RT.photo) return; return _advance(T); };
  // --- tutoriel ---
  const TUT = [
    { scr: 'center', sel: '.fac[data-go="hangar"]', txt: 'Bienvenue, directeur·rice ! Ouvre le <b>hangar d\'assemblage</b> pour construire ta première fusée.', done: () => screen === 'hangar' },
    { scr: 'hangar', sel: '#hStats', txt: 'Une fusée simple est déjà prête. Ici : sa <b>masse</b>, son <b>Δv</b> (jusqu\'où elle peut aller) et son rapport poussée/poids (au-dessus de 1, elle décolle).', next: true },
    { scr: 'hangar', sel: '#hPal', txt: 'La <b>palette</b> : glisse une pièce vers la fusée pour l\'ajouter, ou touche une pièce de la fusée pour la modifier. 📂 charge des modèles prêts à voler.', next: true },
    { scr: 'hangar', sel: '#hLaunch', txt: 'Prêt ? Touche <b>LANCER</b>, choisis l\'équipage puis « Vers la rampe ».', done: () => screen === 'flight' },
    { scr: 'flight', sel: '#bStage', txt: '<b>ÉTAGE</b> allume les moteurs et sépare les étages. Touche-le pour décoller !', done: () => { const v = activeV(); return v && !v.landed; } },
    { scr: 'flight', sel: '#sasRow', txt: 'Le <b>SAS</b> garde le cap. Vers 1 km, penche doucement vers l\'est (⟳) pour un virage gravitationnel, puis <b>PRO</b> suit ta trajectoire.', next: true },
    { scr: 'flight', sel: '#dial', txt: 'La <b>navball</b> : le rond jaune est ta trajectoire. Touche-la pour passer en mode orbite, surface ou cible. Le panneau à côté donne les détails.', next: true },
    { scr: 'flight', sel: '#bMap', txt: 'La <b>carte 🗺</b> montre ton orbite : vise une apoapside à 80 km, puis allume à l\'apoapside pour remonter la périapside.', done: () => RT.map },
    { scr: 'flight', sel: '#bAp', txt: 'Le <b>pilote automatique 🧭</b> peut faire tout le vol à ta place : orbite, transferts, atterrissage, rendez-vous ou approche à 50 m.', next: true },
    { scr: null, sel: null, txt: 'Bravo ! Contrats, science, stations, colonies… tout est expliqué dans le <b>Manuel de vol</b> du centre spatial. Bon vol !', next: true, last: true },
  ];
  function tutStart() { UIP.tut = 0; uipSave(); tutRender(); }
  function tutEnd() { UIP.tut = -1; uipSave(); tutRender(); }
  function tutRender() { const box = $('#tutBox'), ring = $('#tutRing'), i = UIP.tut; if (i == null || i < 0 || i >= TUT.length || RT.photo) { box.classList.add('hidden'); ring.classList.add('hidden'); return; }
    const S = TUT[i]; if (S.scr && S.scr !== screen) { box.classList.add('hidden'); ring.classList.add('hidden'); return; }
    if (S.done && S.done()) { UIP.tut = i + 1; uipSave(); Hap.tick(10); return tutRender(); }
    const el = S.sel ? $(S.sel) : null, rc = el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
    box.classList.remove('hidden'); const key = i + ':' + S.txt.length; if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = `<div class="tt">Tutoriel · ${i + 1}/${TUT.length}</div><div>${S.txt}</div><div class="tb"><button id="tutSkip">Quitter</button>${S.next ? `<button id="tutNext" class="btn-accent">${S.last ? 'Terminer' : 'Suivant'}</button>` : ''}</div>`;
      $('#tutSkip').onclick = tutEnd; if (S.next) $('#tutNext').onclick = () => { UIP.tut = S.last ? -1 : i + 1; uipSave(); tutRender(); }; }
    if (rc && rc.width) { ring.classList.remove('hidden'); ring.style.left = (rc.left - 6) + 'px'; ring.style.top = (rc.top - 6) + 'px'; ring.style.width = (rc.width + 12) + 'px'; ring.style.height = (rc.height + 12) + 'px';
      const H = innerHeight, below = rc.top + rc.height / 2 < H / 2; box.style.top = below ? Math.min(H - 190, rc.bottom + 18) + 'px' : ''; box.style.bottom = below ? '' : Math.min(H - 190, H - rc.top + 18) + 'px'; ring.dataset.dir = below ? 'up' : 'down'; }
    else { ring.classList.add('hidden'); box.style.top = ''; box.style.bottom = 'calc(var(--sab, 0px) + 90px)'; } }
  window.tutStart = tutStart;

  /* ================= Panneaux : chronologie, défis, anomalies, colonies, routes ================= */
  const _openPanel = openPanel;
  openPanel = function (kind) { if (kind === 'chrono' || kind === 'colonies') { panelKind = kind; show('panel'); $('#pRight').innerHTML = ''; (kind === 'chrono' ? panelChrono : panelColonies)(); $('#pBody').scrollTop = 0; return; } return _openPanel(kind); };
  function panelChrono(tab) { tab = tab || RT.chronoTab || 'chrono'; RT.chronoTab = tab; $('#pTitle').textContent = 'Chronologie & défis';
    let h = `<div class="tabs">${[['chrono', '📜 Histoire'], ['defis', '⏱ Défis'], ['anoms', '👽 Anomalies']].map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (tab === 'chrono') { const nx = ERAS.flatMap(E => E.ms).find(id => !G.missions[id]), M = id => MISSIONS.find(m => m.id === id);
      h += `<p class="muted prose" style="margin-top:0">Rejoue la grande histoire de l'exploration spatiale, ère par ère. Chaque ère complétée rapporte une prime.${nx && M(nx) ? `<br>➡ Prochaine étape : <b>${M(nx).name}</b> — ${M(nx).desc}` : ''}</p>`;
      for (const E of ERAS) { const n = E.ms.filter(id => G.missions[id]).length, done = n === E.ms.length;
        h += `<div class="card era ${done ? 'done' : ''}"><div style="display:flex;align-items:center;gap:10px"><span style="font-size:26px">${E.ic}</span><b style="font-family:var(--f-display);font-size:16px;flex:1">${E.name}</b><span class="mono">${n}/${E.ms.length}</span></div><div class="fuelbar"><i style="width:${n / E.ms.length * 100}%"></i></div>
          <div class="tml">${E.ms.map(id => { const m = M(id); if (!m) return ''; const t = G.missions[id]; return `<div class="tmi ${t ? 'on' : ''}"><span class="dot"></span><div><b>${m.name}</b>${t ? ' <span class="mono muted">' + fmtDate(t).split(' · ').slice(0, 2).join(' · ') + '</span>' : ''}<div class="muted" style="font-size:12px">${m.desc}</div></div></div>`; }).join('')}</div>
          <div class="muted" style="font-size:12px">Prime d'ère : ${usesFunds() ? money(E.bonus) + ' · ' : ''}${E.sci} 🔬 ${G.eras && G.eras[E.id] ? '✓ versée' : ''}</div></div>`; } }
    else if (tab === 'defis') { let L = {}; try { L = JSON.parse(localStorage.getItem('astra_best') || '{}'); } catch (e) { }
      h += `<p class="muted prose" style="margin-top:0">Le chrono part au lancement (temps de jeu, donc l'accélération du temps compte !). Bats tes records : 🥇 🥈 🥉.</p><div class="cards">` + DEFIS.map(D => { const b = (G.best && G.best[D.id]) || L[D.id], md = !b ? '' : b <= D.gold ? '🥇' : b <= D.silver ? '🥈' : b <= D.bronze ? '🥉' : '🏁';
        return `<div class="card"><div style="display:flex;gap:10px;align-items:center"><span style="font-size:26px">${md || '⏱'}</span><div class="grow"><b style="font-family:var(--f-display)">${D.name}</b><div class="muted" style="font-size:12px">${D.desc}</div></div><b class="mono">${b ? fmtTime(b) : '—'}</b></div><div class="muted mono" style="font-size:11px">🥇 ${fmtTime(D.gold)} · 🥈 ${fmtTime(D.silver)} · 🥉 ${fmtTime(D.bronze)}</div></div>`; }).join('') + '</div>'; }
    else { const nD = Object.keys(G.anom || {}).length; h += `<p class="muted prose" style="margin-top:0">${nD} / ${ANOMS.length} découvertes. Un <b>scanner</b> en orbite d'un astre révèle ses anomalies ; elles apparaissent alors dans le pilote auto (« Se poser près d'une anomalie ») et une balise lumineuse les signale. Approche-toi à moins de 250 m, posé, en rover ou en sortie.</p><div class="cards">`
      + ANOMS.map(a => { const d = G.anom && G.anom[a.id], k = anomKnown(a); return `<div class="card ${d ? '' : 'dim'}"><div style="display:flex;gap:10px;align-items:center"><span style="font-size:22px">${d || k ? ANOM_KIND[a.kind].split(' ')[0] : '❔'}</span><div class="grow"><b>${d || k ? esc(a.name) : 'Signal inconnu'}</b><div class="muted" style="font-size:12px">${BODIES[a.body].name}${d ? ' · découverte ' + fmtDate(d).split(' · ').slice(0, 2).join(' · ') : k ? ' · repérée, pas encore visitée' : ''}</div></div></div>${d ? `<div style="font-size:12.5px">${esc(a.desc)}</div>` : ''}</div>`; }).join('') + '</div>'; }
    $('#pBody').innerHTML = h; $$('[data-tab]').forEach(b => b.onclick = () => panelChrono(b.dataset.tab)); }
  function panelColonies() { $('#pTitle').textContent = 'Colonies & logistique';
    const bases = shipsAll().filter(colonyCand), st = shipsAll();
    let h = `<p class="muted prose" style="margin-top:0">Une base posée hors de Terra avec un équipage (ou un module d'habitat de base) peut devenir une <b>colonie</b> : construis des modules avec des <b>métaux 🔩</b> extraits sur place (ou livrés à prix fort). Les habitants arrivent si la nourriture, l'air et les places suffisent, et rapportent fonds et science.</p><div class="cards">`;
    if (!bases.length) h += '<div class="card"><p class="muted">Aucune base pour l\'instant. Pose un vaisseau habité (3 places ou plus) ou un module d\'habitat de base sur un autre monde.</p></div>';
    for (const v of bases) { const S = colStats(v), c = S.c; h += `<div class="card"><div style="display:flex;gap:10px;align-items:center"><span style="font-size:26px">🏕</span><div class="grow"><b style="font-family:var(--f-display);font-size:15px">${esc(v.name)}</b><div class="muted" style="font-size:12px">${BODIES[v.body].name} · ${S.res} habitant(s) / ${S.cap} places · 🔩 ${resTotal(v, 'MET').toFixed(1)} t sur place</div></div></div>
      <div class="mono" style="font-size:12px">🌱 nourriture ${S.food} · 🫧 air ${S.air} · colons ${c.pop}${c.grow > 0.01 ? ' · croissance ' + Math.round(c.grow * 100) + ' %' : c.grow < -0.01 ? ' · ⚠ déclin' : ''}</div>
      <div class="cmods">${Object.keys(COLMODS).map(k => `<button data-cb="${v.id}:${k}" title="${esc(COLMODS[k].desc)}">${COLMODS[k].ic} ${COLMODS[k].name}${c.mods[k] ? ' ×' + c.mods[k] : ''}<small>${COLMODS[k].met} t 🔩 · ${COLMODS[k].desc}</small></button>`).join('')}</div></div>`; }
    h += '</div><div class="sec">🚚 Routes logistiques</div><p class="muted prose" style="margin-top:0">Des cargos automatiques livrent une ressource à intervalle régulier, depuis Terra (achat) ou depuis un de tes vaisseaux, vers une station ou une base.' + (G.missions.dock ? '' : ' <b>Débloqué après ton premier amarrage.</b>') + '</p><div class="cards">';
    for (const [i, R] of (G.routes || []).entries()) { const to = vById(R.to), fr = R.from === 'terra' ? null : vById(R.from), lb = RES_LBL[R.res] || ['', R.res, ''];
      h += `<div class="card"><div style="display:flex;gap:8px;align-items:center"><div class="grow"><b>${fr ? esc(fr.name) : '🌍 Terra'} → ${to ? esc(to.name) : '?'}</b><div class="muted" style="font-size:12px">${lb[0]} ${R.amt} ${lb[2]} ${lb[1]} tous les ${R.every} j · prochaine dans ${fmtT(Math.max(0, R.next - U().t))} · ${R.n || 0} livraison(s)${R.err ? ' · ⚠ ' + R.err : ''}</div></div><button class="btn-danger" data-rdel="${i}">✕</button></div></div>`; }
    if (G.missions.dock && st.length) h += `<div class="card"><b>Nouvelle route</b><div class="rform"><label>De <select id="rFrom"><option value="terra">🌍 Terra (achat)</option>${st.map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select></label><label>Vers <select id="rTo">${st.map(v => `<option value="${v.id}">${esc(v.name)} · ${BODIES[v.body].name}</option>`).join('')}</select></label>
      <label>Ressource <select id="rRes">${ROUTE_RES.map(k => `<option value="${k}">${(RES_LBL[k] || ['', k])[0]} ${(RES_LBL[k] || ['', k])[1]}</option>`).join('')}</select></label><label>Quantité <input id="rAmt" type="number" min="0.1" step="0.1" value="2"></label><label>Tous les <select id="rEv"><option>2</option><option selected>5</option><option>10</option><option>30</option></select> j</label></div><button class="btn-accent" id="rAdd">Créer la route</button></div>`;
    h += '</div>'; $('#pBody').innerHTML = h;
    $$('[data-cb]').forEach(b => b.onclick = () => { const [id, k] = b.dataset.cb.split(':'), v = vById(+id); if (v && colBuild(v, k)) { toast(COLMODS[k].ic + ' ' + COLMODS[k].name + ' construit·e !', true); panelColonies(); } });
    $$('[data-rdel]').forEach(b => b.onclick = () => { G.routes.splice(+b.dataset.rdel, 1); save(); panelColonies(); });
    const add = $('#rAdd'); if (add) add.onclick = () => { const from = $('#rFrom').value, to = +$('#rTo').value, res = $('#rRes').value, amt = Math.max(0.1, +$('#rAmt').value || 1), every = +$('#rEv').value;
      if (String(to) === from) { toast('La source et la destination doivent être différentes.'); return; } const tv = vById(to); if (resCap(tv, res) <= 0) { toast(tv.name + ' n\'a pas de réservoir pour cette ressource.'); return; }
      G.routes = G.routes || []; G.routes.push({ from: from === 'terra' ? 'terra' : +from, to, res, amt, every, next: U().t + every * DAY }); save(); toast('🚚 Route créée. Frais par livraison : ' + (usesFunds() ? money(routeFee(from === 'terra' ? null : vById(+from), tv)) + (from === 'terra' ? ' + achat' : '') : 'aucun') + '.'); panelColonies(); }; }
  // options et manuel
  const _panelOptions = panelOptions;
  panelOptions = function () { _panelOptions(); const d = document.createElement('div'); d.className = 'card'; d.style.marginTop = '12px';
    d.innerHTML = `<b style="font-family:var(--f-display)">Expérience (v20)</b><div class="row"><div class="grow">Retour haptique (vibrations)</div><button id="oHap">${UIP.hap === false ? 'Non' : 'Oui'}</button></div><div class="row"><div class="grow">Musique d'ambiance</div><button id="oMus">${UIP.music === false ? 'Non' : 'Oui'}</button></div><div class="row"><div class="grow">Volume de la musique</div><input id="oMusV" type="range" min="0" max="1" step="0.05" value="${UIP.musVol ?? 0.6}"></div><div class="row"><div class="grow">Tutoriel du premier vol</div><button id="oTut" class="btn-cyan">Relancer</button></div>`;
    $('#pBody').appendChild(d); $('#oHap').onclick = () => { UIP.hap = UIP.hap === false; uipSave(); Hap.tick(20); panelOptions(); }; $('#oMus').onclick = () => { UIP.music = UIP.music === false; uipSave(); panelOptions(); };
    $('#oMusV').oninput = e => { UIP.musVol = +e.target.value; uipSave(); }; $('#oTut').onclick = () => { tutStart(); show('center'); tutRender(); }; };
  const _panelHelp = panelHelp;
  panelHelp = function () { _panelHelp(); const p = $('#pBody .prose'); if (!p) return; p.insertAdjacentHTML('beforeend', `
    <h3>28. Pilotage assisté</h3><p><b>Approche assistée</b> : 🧭 › « Approche assistée » amène ton vaisseau à <b>50 m</b> de la cible et s'arrête : l'amarrage final reste à toi (SAS CIBLE, RCS). <b>Rentrée</b> : le panneau de navigation affiche le <b>couloir</b> — visée idéale : périapside entre 25 et 60 % de la hauteur de l'atmosphère. Trop bas = surchauffe, trop haut = rebond. <b>Atterrissage propulsé</b> : en mode surface, la distance d'arrêt et le moment d'allumer s'affichent ; un gros « ALLUME ! » clignote quand il est temps.</p>
    <p><b>Étages réutilisables</b> : un étage largué au-dessus de Terra avec des <b>parachutes</b>, ou des <b>jambes + moteur + carburant</b>, redescend seul et te rembourse une partie de son prix quelques minutes plus tard (moins s'il a été largué très vite ou très haut).</p>
    <h3>29. Nouveaux mondes et anomalies</h3><p><b>Névée</b> (lune de Jovis) crache des geysers d'eau ; <b>Nyx</b> et sa lune <b>Érèbe</b> sont aux confins, dans la <b>ceinture de Kuiper</b> (astéroïdes glacés). Partout, des <b>anomalies</b> attendent : monolithes, épaves de vieilles sondes, cristaux, arches, cratères et falaises. Un <b>scanner</b> en orbite les révèle ; approche-toi à moins de 250 m pour les découvrir (science, fonds, réputation). Les rovers sont parfaits pour ça.</p>
    <h3>30. Sous-assemblages et piste</h3><p>Au hangar, touche une pièce puis <b>🧩 Enregistrer</b> : la partie haute (jusqu'à cette pièce) ou basse (à partir d'elle) est gardée dans l'onglet <b>🧩</b> de la palette, prête à être ajoutée à une autre fusée. Un engin avec <b>ailes et train</b> peut partir de la <b>piste</b> : gaz à fond, puis lève le nez vers 15° quand la portance approche 100 %. Pour se poser, arrive à plat, nez légèrement levé, vitesse verticale faible.</p>
    <h3>31. Colonies et logistique</h3><p>Centre spatial › <b>Colonies & logistique</b>. Une base habitée hors de Terra accueille des modules (serre, usine à oxygène, habitat, atelier, labo) construits avec des métaux. Si nourriture, air et places suffisent, des colons arrivent et rapportent chaque jour. Les <b>routes logistiques</b> livrent automatiquement vivres, oxygène, ergols ou métaux entre Terra, tes stations et tes bases.</p>
    <h3>32. Équipage</h3><p>Chaque astronaute a des <b>traits</b> (génie, frugal·e, calme, ambitieux·se…), un <b>moral</b> qui baisse lors des longues missions (moins dans une station ou une colonie avec serre) et remonte au retour, une <b>fiche de carrière</b> et des <b>médailles</b>. Le recrutement propose des candidat·e·s, parfois expérimenté·e·s. La <b>formation</b> au sol fait gagner de l'XP jusqu'à 3 ★.</p>
    <h3>33. Photo, musique, défis</h3><p>📸 en vol : mode photo (temps figé, interface cachée, filtres, caméra libre, enregistrement ou partage). La musique d'ambiance change selon la situation (Options). Centre spatial › <b>Chronologie & défis</b> : l'histoire de l'exploration ère par ère, et des défis chronométrés avec records.</p>
    <h3>34. Boosters : retour, pilotage et réutilisation</h3><p>Un premier étage avec <b>pieds, moteur et carburant</b> revient se poser au sol ou sur la barge ; un étage <b>sans pieds</b> peut être attrapé par la <b>tour</b> (Centre spatial › Bâtir › Bases et infrastructures). En vol, touche 🎮 près du sol pour le <b>poser toi-même</b>. L'étage récupéré rejoint la <b>Flotte réutilisable</b> : il s'use, passe à l'inspection, puis remplace un étage neuf identique au lancement (touche le coût, au hangar, pour choisir lequel).</p>
    <h3>35. Phénix : une fusée qui revient en entier</h3><p>Modèle <b>Phénix</b>, avec la tour d'attrapage. Une fois en orbite autour de Terra, près de l'équateur, garde au moins <b>420 m/s</b> et touche 🗼 : le vaisseau choisit son moment, rentre à plat ventre, bascule et se fait attraper. Dans la dernière descente, touche 🎮 pour le <b>piloter toi-même</b> : les volets en chute, la bascule au bon moment, puis les moteurs jusqu'aux bras.</p>
    <h3>35 bis. Le port de Rubra</h3><p>Après un premier atterrissage sur Rubra, le centre spatial peut y livrer une <b>tour</b> et une <b>usine</b>. L'usine fabrique l'ergol avec l'air de Rubra et la glace du sol ; trois niveaux la rendent plus rapide. Un Phénix attrapé là-bas fait le plein, puis repart se faire attraper sur Terra.</p>
    <h3>36. Ravitaillement en orbite</h3><p>En orbite autour de Terra, ⛽ commande des <b>citernes</b> : chacune livre environ 9 tonnes et redonne tout son Δv au vaisseau. Le <b>dépôt Oasis</b>, lancé vide, garde le plein pour plus tard ; approche-toi à moins de 300 m pour t'y servir. Avec la tour, les citernes reviennent et coûtent bien moins cher. Tu peux aussi <b>suivre une citerne</b> du décollage à l'amarrage, ou faire l'amarrage à la main.</p>
    <h3>37. Saison de défis et classement</h3><p><b>Saison de défis</b> : cinq épreuves par semaine, les mêmes pour tout le monde, du lundi au dimanche. Booster, alunissage sur Séléné, amarrage, rentrée de précision et Phénix : l'ordre et les conditions changent chaque semaine, et chaque épreuve peut se répéter dans l'école de pilotage 🎮. Le meilleur essai compte ; 220, 320 et 400 points donnent le bronze, l'argent et l'or. <b>Partager</b> copie un code que tes amis collent chez eux : aucun compte, aucun serveur.</p>
    <h3>38. Journal de mission</h3><p>Le jeu photographie les moments forts et en garde un <b>court clip</b>. 📖 ouvre l'album : légendes, affiche, export complet, clip en GIF. <b>🎬 Film de la mission</b> monte tes meilleurs moments sur une musique composée pour l'occasion : quatre ambiances, trois longueurs, trois formats, et une vidéo à partager. Tout reste sur ton appareil. Les favorites ⭐ ne sont jamais effacées automatiquement.</p>`); };

  /* ================= Rendu 3D : anomalies, geysers, piste, traînée de plasma ================= */
  const AM = new Map(); let RWY = null, TRAIL = null;
  let PUFF = null; function puffTex() { if (PUFF) return PUFF; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); PUFF = new THREE.CanvasTexture(cv); return PUFF; }
  function mat(c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, metalness: 0.05 }, o || {})); }
  function buildAnom(a) {
    const g = new THREE.Group(), k = a.kind;
    if (k === 'monolith') { const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.8, 0.55), mat(0x060608, { roughness: 0.12, metalness: 0.85 })); m.position.y = 4.1; m.castShadow = true; g.add(m); }
    else if (k === 'pyramid') { const m = new THREE.Mesh(new THREE.ConeGeometry(16, 20, 4), mat(a.body === 'thalassa' ? 0x4a4a44 : 0x2a2522, { roughness: 0.95 })); m.position.y = 8.5; m.rotation.y = PI / 4; m.castShadow = true; g.add(m);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.3), mat(0xffd27a, { emissive: 0xffb040, emissiveIntensity: 1.6 })); cap.position.y = 20; g.add(cap); g.userData.spin = cap; }
    else if (k === 'probe') { try { const o = GFX.buildVessel(mkParts([{ id: 'antFalcon' }, { id: 'probe', rad: [{ id: 'solar', n: 2 }] }]), { noFx: true }); o.rotation.z = 1.15; o.position.y = 0.5; g.add(o); } catch (e) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat(0xb0b0b0, { metalness: 0.6 })); m.position.y = 0.6; g.add(m); } }
    else if (k === 'arch') { const m = new THREE.Mesh(new THREE.TorusGeometry(11, 2.4, 10, 28, PI), mat(a.body === 'nyx' ? 0x7a3a2c : 0x9fd4ff, { roughness: 0.3, transparent: a.body !== 'nyx', opacity: 0.9 })); m.position.y = -1; g.add(m); }
    else if (k === 'crystal') { const col = a.body === 'cendre' ? 0x18181e : a.body === 'nyx' ? 0xc8ecff : 0xb070ff;
      for (let i = 0; i < 9; i++) { const h = 6 + ((i * 37) % 11) * 2.2, m = new THREE.Mesh(new THREE.ConeGeometry(1.2 + (i % 3) * 0.5, h, 6), mat(col, { roughness: 0.1, metalness: 0.3, emissive: col, emissiveIntensity: a.body === 'cendre' ? 0.05 : 0.4, transparent: true, opacity: 0.9 })); const an = i * 2.4, rr = i ? 3 + (i % 4) * 1.6 : 0; m.position.set(Math.cos(an) * rr, h / 2 - 0.5, Math.sin(an) * rr); m.rotation.set(Math.sin(i) * 0.3, 0, Math.cos(i * 1.7) * 0.3); g.add(m); } }
    else if (k === 'rock') { for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(3 + (i % 4) * 1.6, 0), mat(0x8a4a30, { roughness: 1 })); const an = i * 1.9; m.position.set(Math.cos(an) * (i ? 6 + i : 0), 1.5 + (i % 3), Math.sin(an) * (i ? 6 + i : 0)); m.rotation.set(i, i * 2, 0); m.castShadow = true; g.add(m); } }
    else if (k === 'geyser') { const vent = new THREE.Mesh(new THREE.TorusGeometry(4, 1.2, 8, 20), mat(0x3a4a58, { roughness: 1 })); vent.rotation.x = PI / 2; g.add(vent);
      const N = 900, pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe6f4ff, size: 70, map: puffTex(), alphaTest: 0.01, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; g.add(pts);
      g.userData.plume = { pts, N, seed: Array.from({ length: N }, (_, i) => [Math.random(), Math.random() * TAU, Math.random(), 0.7 + Math.random() * 0.6]) }; }
    else if (k === 'volcano') { const lav = 0xff5a1a, cone = new THREE.Mesh(new THREE.CylinderGeometry(22, 120, 90, 32, 1, true), mat(0x4a2c22, { roughness: 1, side: THREE.DoubleSide })); cone.position.y = 35; cone.castShadow = true; g.add(cone);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(21, 24), mat(lav, { emissive: lav, emissiveIntensity: 2.2 })); pool.rotation.x = -PI / 2; pool.position.y = 74; g.add(pool); g.userData.lava = [pool];
      for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, st = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 80), mat(lav, { emissive: lav, emissiveIntensity: 1.4 })); st.position.set(Math.cos(a) * 66, 38, Math.sin(a) * 66); st.lookAt(0, 80, 0); g.add(st); g.userData.lava.push(st); }
      const lt = new THREE.PointLight(0xff7a30, 3, 900, 2); lt.position.y = 84; g.add(lt); g.scale.setScalar(3);
      const N = 600, pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x5a5250, size: 90, map: puffTex(), alphaTest: 0.01, transparent: true, opacity: 0.5, depthWrite: false })); pts.frustumCulled = false; pts.position.y = 76; g.add(pts);
      g.userData.plume = { pts, N, seed: Array.from({ length: N }, (_, i) => [Math.random(), Math.random() * TAU, Math.random(), 0.7 + Math.random() * 0.6]) }; }
    else if (k === 'cave') { const rockC = a.body === 'rubra' ? 0x7a3c28 : 0x77777a, arch = new THREE.Mesh(new THREE.TorusGeometry(9, 4.5, 10, 24, PI), mat(rockC, { roughness: 1 })); arch.position.y = -1; g.add(arch);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(8.6, 24, 0, PI), mat(0x020203, { roughness: 1 })); hole.position.set(0, -1, -0.5); g.add(hole);
      const mound = new THREE.Mesh(new THREE.SphereGeometry(16, 18, 10, 0, TAU, 0, PI / 2), mat(rockC, { roughness: 1 })); mound.position.set(0, -3, -12); mound.scale.set(1.2, 0.8, 1.3); g.add(mound);
      for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3 + i % 3, 6), mat(0x9fd4ff, { emissive: 0x4aa0ff, emissiveIntensity: 0.8 })); c.position.set((i - 2.5) * 2.2, 0.8, -3); g.add(c); } }
    else { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), mat(0xdddddd, { metalness: 0.6 })); pole.position.y = 2; g.add(pole); const fl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.03), mat(0xff8a3d, { emissive: 0xff6a20, emissiveIntensity: 0.6 })); fl.position.set(0.6, 3.6, 0); g.add(fl); }
    const bc = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 700, 8, 1, true), new THREE.MeshBasicMaterial({ color: k === 'geyser' ? 0x9fe8ff : 0x8fffc0, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    bc.position.y = 350; g.add(bc); g.userData.beacon = bc; return g; }
  function anomPos(a, b) { if (a._p && a._pb === b.id) return a._p; const lat = (a.z || 0) / b.R, h = b.sea && terrain3(b, a.th, lat) < 0 ? 0 : terrain3(b, a.th, lat), r = b.R + h - 0.6, cl = Math.cos(lat);
    const up = new THREE.Vector3(cl * Math.cos(a.th), cl * Math.sin(a.th), Math.sin(lat)).normalize(); a._p = { x: r * cl * Math.cos(a.th), y: r * cl * Math.sin(a.th), z: r * Math.sin(lat), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up) }; a._pb = b.id; return a._p; }
  function buildRunway() { const g = new THREE.Group(), L = RWY_LEN, W = 42;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(L, 0.4, W), mat(0x2e3238, { roughness: 0.9 })); deck.receiveShadow = true; g.add(deck);
    const wm = mat(0xf2f2f2, { roughness: 0.6, emissive: 0x222222 }); for (let x = -L / 2 + 60; x < L / 2 - 60; x += 50) { const s = new THREE.Mesh(new THREE.BoxGeometry(26, 0.05, 0.9), wm); s.position.set(x, 0.22, 0); g.add(s); }
    for (const e of [-1, 1]) { for (let i = -3; i <= 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(30, 0.05, 1.8), wm); s.position.set(e * (L / 2 - 25), 0.22, i * 4.6); g.add(s); } const ln = new THREE.Mesh(new THREE.BoxGeometry(L, 0.05, 0.5), wm); ln.position.set(0, 0.22, e * (W / 2 - 1.2)); g.add(ln); }
    const lm = mat(0x9fd8ff, { emissive: 0x5fb8ff, emissiveIntensity: 2 }), lg = new THREE.SphereGeometry(0.35, 8, 6); for (let x = -L / 2; x <= L / 2; x += 80) for (const e of [-1, 1]) { const l = new THREE.Mesh(lg, lm); l.position.set(x, 0.5, e * (W / 2 + 1.5)); g.add(l); }
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3, 22, 10), mat(0xd8d8d0)); tw.position.set(0, 11, -W / 2 - 40); g.add(tw); const cab = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.4, 4, 10), mat(0x3a6a8a, { metalness: 0.5, roughness: 0.2 })); cab.position.set(0, 24, -W / 2 - 40); g.add(cab);
    return g; }
  GFX.extra = function (F, act, b, t, dt) {
    // piste
    if (b.id === 'terra') { const thc = RWY_TH0 + (RWY_LEN / 2 - 60) / b.R, r = b.R + PAD_H - 0.2, px = Math.cos(thc) * r - act.x, py = Math.sin(thc) * r - act.y;
      if (Math.hypot(px, py) < 60000) { if (!RWY) { RWY = buildRunway(); F.sc.add(RWY); } RWY.visible = true; RWY.position.set(px, py, 0); const X = new THREE.Vector3(-Math.sin(thc), Math.cos(thc), 0), Y = new THREE.Vector3(Math.cos(thc), Math.sin(thc), 0), Z = new THREE.Vector3().crossVectors(X, Y); RWY.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); }
      else if (RWY) RWY.visible = false; } else if (RWY) RWY.visible = false;
    // anomalies
    for (const a of ANOMS) { let o = AM.get(a.id); if (a.body !== b.id) { if (o) o.visible = false; continue; } const p = anomPos(a, b), dx = p.x - act.x, dy = p.y - act.y, d = Math.hypot(dx, dy, p.z);
      if (d > 40000) { if (o) o.visible = false; continue; } if (!o) { o = buildAnom(a); F.sc.add(o); AM.set(a.id, o); }
      o.visible = true; o.position.set(dx, dy, p.z); o.quaternion.copy(p.q); const U2 = o.userData; U2.beacon.visible = anomKnown(a) && d > 120; if (U2.beacon.visible) U2.beacon.material.opacity = 0.12 + 0.1 * Math.sin(F.t * 2);
      if (U2.spin) U2.spin.rotation.y = F.t * 0.8;
      if (U2.lava && d < 20000) U2.lava.forEach((m, i) => { m.material.emissiveIntensity = (i ? 1.2 : 2) + 0.6 * Math.sin(F.t * (1.3 + i * 0.37) + i * 2); if (i) m.material.color.setHSL(0.04 + 0.02 * Math.sin(F.t * 0.5 + i), 1, 0.5); });
      if (U2.plume && d < 25000) { const P = U2.plume, arr = P.pts.geometry.attributes.position.array, pulse = a.id === 'a_nev3' ? 0.55 + 0.45 * Math.sin(F.t * 0.4) : 1, H = 900 * pulse;
        for (let i = 0; i < P.N; i++) { const s = P.seed[i], age = (F.t * 0.09 * s[3] + s[0]) % 1, y = H * (1 - (1 - age) * (1 - age)), rr = 3 + age * 220 * s[2] * s[2]; arr[i * 3] = Math.cos(s[1]) * rr; arr[i * 3 + 1] = y; arr[i * 3 + 2] = Math.sin(s[1]) * rr; }
        P.pts.geometry.attributes.position.needsUpdate = true; } } };
  GFX.plasmaTrail = function (F, act, gm, k) {
    if (!act) { if (TRAIL) TRAIL.visible = false; return; }
    if (!TRAIL) { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,240,220,1)'); gr.addColorStop(0.25, 'rgba(255,150,70,.85)'); gr.addColorStop(0.6, 'rgba(255,80,140,.35)'); gr.addColorStop(1, 'rgba(120,60,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 4, 128);
      const tex = new THREE.CanvasTexture(cv); TRAIL = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.15, 1, 20, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); TRAIL.frustumCulled = false; F.sc.add(TRAIL); }
    const sp = Math.hypot(act.vx, act.vy) || 1, ux = act.vx / sp, uy = act.vy / sp, L = gm.H * (1.2 + k * 5) * (0.9 + 0.1 * Math.sin(F.t * 23)), w = gm.wmax * (0.7 + k * 0.4);
    TRAIL.visible = k > 0.05; TRAIL.material.opacity = clamp(k * 1.3, 0, 0.95); TRAIL.scale.set(w, L, w); const tl = (window.leadPt && !leadPt(act).nose ? gm.comT : gm.comB) * 0.85; TRAIL.position.set(-ux * (L / 2 + tl), -uy * (L / 2 + tl), 0); TRAIL.rotation.set(0, 0, Math.atan2(uy, ux) + PI / 2); };

  /* ================= crochets divers ================= */
  const _doStage = doStage; doStage = function (v) { Hap.tick(14); return _doStage(v); };
  const _note = note; note = function (msg, big) { if (big) Hap.tick(18); return _note(msg, big); };
  // missions de station permanente et primes d'ère
  function eraTick() { G.eras = G.eras || {}; for (const E of ERAS) if (!G.eras[E.id] && E.ms.every(id => G.missions[id])) { G.eras[E.id] = U().t; if (usesFunds()) G.funds += E.bonus; if (usesScience()) G.science += E.sci; addRep(15); note('📜 Ère accomplie : <b>' + E.name + '</b> ' + E.ic + (usesFunds() ? ' · +' + money(E.bonus) : '') + ' · +' + E.sci + ' 🔬', true); logEvent('Ère accomplie : ' + E.name); save(); } }
  function stationTick(dtDays) { for (const v of shipsAll()) { if (v.landed || !v.crew.length || !stationLike(v)) { continue; } v.stDays = (v.stDays || 0) + dtDays; if (v.stDays >= 30) completeMission('permStation'); } }
  function recovTick() { if (!G.recovQ || !G.recovQ.length) return; const t = U().t; for (let i = G.recovQ.length - 1; i >= 0; i--) { const q = G.recovQ[i]; if (t < q.t) continue; G.recovQ.splice(i, 1); if (window.FLT49 && FLT49.land(q)) { save(); continue; } if (usesFunds()) G.funds += q.val; note('♻ Étage de ' + q.name + ' récupéré ' + q.how + ' : +' + money(q.val), true); logEvent('Étage récupéré (' + q.name + ') : ' + money(q.val)); completeMission('stageRecov'); } }

  /* ================= boucle v20 ================= */
  let lastT = null, uiT = 0, slowT = 0;
  function loop(ts) { requestAnimationFrame(loop);
    try { if (!document.getElementById('scr-center')) return; const t = U().t; if (lastT == null || t < lastT || t - lastT > 400 * DAY) lastT = t; const dG = t - lastT;
      if (dG > 0) { lastT = t; const dd = dG / DAY; moraleTick(dd); colTick(dd); stationTick(dd); recovTick(); routeTick(); }
      const v = activeV(); if (screen === 'flight' && v) defiCheck(v);
      uiT += 1; if (uiT % 6 === 0) { const w = $('#sbWarn'); if (w) w.classList.toggle('hidden', !(screen === 'flight' && RT.sbWarn && !RT.map && !RT.photo)); const pb = $('#bPhoto'); if (pb) pb.classList.toggle('hidden', !!RT.map); tutRender(); }
      if (++slowT % 20 === 0) { anomTick(); eraTick(); Mus.tick(); } } catch (e) { console.error(e); } }

  /* ================= interface : boutons et calques ================= */
  function initUI() { Hap.init(); ensureCrew();
    const grid = document.querySelector('.hub-grid'), mk = (go, ic, t, d, id) => { const b = document.createElement('button'); b.className = 'fac'; b.dataset.go = go; b.innerHTML = `<span class="ic">${ic}</span><span class="t">${t}</span><span class="d" id="${id}">${d}</span>`; b.onclick = () => openPanel(go); return b; };
    const ref = grid.querySelector('[data-go="archives"]'); grid.insertBefore(mk('chrono', '📜', 'Chronologie & défis', 'Histoire, records, anomalies', 'facChrono'), ref); grid.insertBefore(mk('colonies', '🏕', 'Colonies & logistique', 'Bases, modules, routes', 'facCol'), ref);
    const side = $('#sideBtns'), pb = document.createElement('button'); pb.id = 'bPhoto'; pb.setAttribute('aria-label', 'Mode photo'); pb.textContent = '📸'; pb.onclick = () => photoOn(true); side.appendChild(pb);
    const sb = document.createElement('div'); sb.id = 'sbWarn'; sb.className = 'hud hidden'; sb.textContent = '🔥 ALLUME LE MOTEUR !'; $('#scr-flight').appendChild(sb);
    const bar = document.createElement('div'); bar.id = 'photoBar'; bar.className = 'hidden'; document.body.appendChild(bar);
    const tb = document.createElement('div'); tb.id = 'tutBox'; tb.className = 'hidden'; document.body.appendChild(tb); const tr = document.createElement('div'); tr.id = 'tutRing'; tr.className = 'hidden'; document.body.appendChild(tr);
    $$('#sasRow button').forEach(b => b.addEventListener('click', () => Hap.tick(8)));
    const _refresh = refreshHub; refreshHub = function () { _refresh(); const n = ERAS.filter(E => G.eras && G.eras[E.id]).length, c = Object.keys(G.col || {}).length, r = (G.routes || []).length;
      const a = $('#facChrono'); if (a) a.textContent = n + ' / ' + ERAS.length + ' ères · ' + Object.keys(G.anom || {}).length + ' anomalie(s)'; const b = $('#facCol'); if (b) b.textContent = (c ? c + ' colonie(s)' : 'Aucune colonie') + (r ? ' · ' + r + ' route(s)' : '');
      if (UIP.tut == null && !G.missions.launch && !G.tutAsked) { G.tutAsked = true; save(); setTimeout(() => modal('<h2>Premier vol guidé ?</h2><p>Un court tutoriel te montre, flèche à l\'appui, comment assembler, lancer et piloter ta première fusée.</p>', [{ label: 'Plus tard', fn: () => { UIP.tut = -1; uipSave(); } }, { label: 'C\'est parti !', cls: 'btn-accent', fn: tutStart }]), 600); } };
    if (screen === 'center') refreshHub();
    requestAnimationFrame(loop); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI); else initUI();
  window.__f20 = { discover, anomKnown, colBuild, colStats, routeTick, rwyStep, Mus, photoOn, tutStart, TUT, defiCheck, openRecruit, awardMedals, moraleTick, colTick };
})();
