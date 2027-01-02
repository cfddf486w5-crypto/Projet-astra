/* ==========================================================================
   v39 — Centre spatial en onglets, R&D plus rapide et plus agréable,
   cœur IA autonome (mission sans liaison : aller, science, retour, récupération).
   ========================================================================== */
(function () {
  const esc2 = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /* ======================= 1. Arbre technologique ======================= */
  // progression plus rapide : toutes les technologies coûtent 40 % de moins
  for (const t of TECH) if (t.cost > 0 && !t._v39) { t.cost = Math.max(2, Math.round(t.cost * 0.6)); t._v39 = true; }

  // pièce et technologie : IA de bord
  PARTS.aiCore = { id: 'aiCore', name: 'Cœur IA Cortex', cat: 'cmd', cost: 32000, m: 0.14, h: 0.45, w: 1.25, shape: 'probe', torque: 3, probe: 2, ai: true, ant: 5e3, ecUse: 0.03, r: { EC: 80 },
    desc: 'Intelligence artificielle de bord. Pilote seule, même sans liaison radio : Mission IA dans le pilote automatique (aller, expériences, échantillon, retour et récupération sur Terra).' };
  TECH.push({ id: 'aiPilot', name: 'IA de bord autonome', col: 5, row: 10, cost: 270, req: ['deepComms', 'rovers'], parts: ['aiCore'], _v39: true,
    desc: 'Une sonde qui réfléchit seule : elle vole sans réseau, choisit le moment de ses mesures et rentre à la maison toute seule. Plus lente qu\'un équipage (escale 2,5× plus longue).' });
  PART_TECH.aiCore = 'aiPilot';

  /* modèle 3D unique du cœur IA */
  if (typeof GFX !== 'undefined' && GFX.MK && GFX.partModel) {
    const { C, B, S, Tor, around, stencil } = GFX.MK;
    GFX.partModel.aiCore = (g, d) => { const r = d.w / 2, h = d.h, hh = h / 2;
      C(g, r * 1.01, r * 1.01, h * 0.66, 'gun', -h * 0.02, 0, 0, 6);
      C(g, r * 1.02, r * 1.02, h * 0.07, 'blueAnod', h * 0.13, 0, 0, 6); C(g, r * 1.02, r * 1.02, h * 0.07, 'blueAnod', -h * 0.17, 0, 0, 6);
      around(6, (a, c, s) => B(g, 0.05, h * 0.16, 0.02, 'glowB', c * r * 0.9, -h * 0.02, s * r * 0.9, -a + Math.PI / 2), Math.PI / 6);
      C(g, r * 0.32, r * 0.5, h * 0.16, 'steel', hh * 0.62, 0, 0, 16);
      S(g, r * 0.26, 'glowB', 0, hh * 0.78, 0, 0.7);
      for (const s of [-1, 1]) { C(g, 0.012, 0.012, h * 0.6, 'silver', hh + h * 0.25, s * r * 0.55, 0, 6); S(g, 0.035, 'glowB', s * r * 0.55, hh + h * 0.56, 0); }
      stencil(g, 'CORTEX', r * 1.025, -h * 0.02, h * 0.12, { col: '#9fe6ff', bg: 'rgba(0,0,0,0)' }); };
  }

  const branchName = {};
  for (const [k, n] of CATS) branchName[k] = n;
  const BR_IC = { eng: '🔥', fuel: '⛽', struct: '🏗', cmd: '🛰', power: '⚡', comm: '📡', sci: '🔬', life: '🌱', station: '🏠', util: '🧰' };
  function branchOf(t) { const c = {}; for (const p of t.parts) { const d = PARTS[p]; if (d) c[d.cat] = (c[d.cat] || 0) + 1; }
    let best = 'sci', n = 0; for (const k in c) if (c[k] > n) { n = c[k]; best = k; } return best; }
  const availTechs = () => TECH.filter(t => !G.tech[t.id] && t.req.every(r => G.tech[r])).sort((a, b) => a.cost - b.cost);
  const readyCount = () => sandbox() || !usesScience() ? 0 : availTechs().filter(t => t.cost <= G.science && t.cost <= lim('tech')).length;
  window.rdReady = readyCount;

  function buyTech(id) {
    const t = TECH.find(x => x.id === id); if (!t || G.tech[id]) return;
    if (t.cost > lim('tech')) { toast('R&D niveau ' + (facLevel('rd') + 1) + ' requis (Installations).'); return; }
    if (G.science < t.cost) { toast('Il manque ' + Math.ceil(t.cost - G.science) + ' 🔬.'); return; }
    G.science -= t.cost; G.tech[id] = true; logEvent('Technologie acquise : ' + t.name); save(); try { Snd.blip(); } catch (e) { }
    try { if (navigator.vibrate) navigator.vibrate([20, 40, 30]); } catch (e) { }
    celebrate(t); const sc = $('#pBody') && $('#pBody').scrollTop; panelRD(); if ($('#pBody')) $('#pBody').scrollTop = sc;
  }
  window.buyTech = buyTech;
  function celebrate(t) {
    const el = document.createElement('div'); el.className = 'unlock39';
    el.innerHTML = `<div class="u-in"><div class="u-k">🔓 Technologie acquise</div><div class="u-n">${esc2(t.name)}</div><div class="u-ps">${t.parts.slice(0, 6).map((p, i) => `<img alt="" style="animation-delay:${0.15 + i * 0.07}s" src="${GFX.thumb(p)}">`).join('')}</div>${t.parts.length ? `<div class="u-d">${t.parts.length} nouvelle${t.parts.length > 1 ? 's' : ''} pièce${t.parts.length > 1 ? 's' : ''} au hangar</div>` : ''}</div>`;
    document.body.appendChild(el); el.onclick = () => el.remove(); setTimeout(() => el.classList.add('out'), 1700); setTimeout(() => el.remove(), 2200);
  }

  const _panelRD = panelRD;
  panelRD = function () {
    if (sandbox() || !usesScience()) { _panelRD(); return; }
    const view = UIP.rdView || 'tree', av = availTechs(), done = TECH.filter(t => G.tech[t.id]).length, cap = lim('tech');
    const card = (t, i) => { const can = t.cost <= G.science, capped = t.cost > cap;
      return `<div class="rdc ${can && !capped ? 'ok' : ''}" data-t="${t.id}">${i === 0 && can && !capped ? '<span class="rec">⭐ Conseillée</span>' : ''}<div class="n">${BR_IC[branchOf(t)] || '🔬'} ${esc2(t.name)}</div>
        <div class="ps">${t.parts.slice(0, 5).map(p => `<img alt="" src="${GFX.thumb(p)}">`).join('') || '<span class="muted" style="font-size:11px">Bonus de science</span>'}</div>
        <button class="${can && !capped ? 'btn-cyan' : ''}" data-buy="${t.id}">${capped ? 'R&D niv. ' + (facLevel('rd') + 1) : can ? 'Rechercher · ' + t.cost + ' 🔬' : 'Il manque ' + Math.ceil(t.cost - G.science) + ' 🔬'}</button></div>`; };
    const head = `<div class="rd39"><div class="rdprog"><div><b>${done}</b> / ${TECH.length} technologies</div><div class="bar"><i style="width:${(done / TECH.length * 100).toFixed(1)}%"></i></div></div>
      ${av.length ? `<div class="sec39">⚡ Prêtes à rechercher <span class="muted">(${av.length})</span></div><div class="rdrow">${av.map(card).join('')}</div>` : ''}
      <div class="seg39"><button data-v="tree" class="${view === 'tree' ? 'on' : ''}">🌳 Arbre</button><button data-v="list" class="${view === 'list' ? 'on' : ''}">📚 Par branche</button></div></div>`;
    if (view === 'tree') {
      _panelRD(); const B = $('#pBody'), p = B.querySelector('p.muted'); if (p) p.remove();
      B.insertAdjacentHTML('afterbegin', head);
      // place l'arbre sur la frontière de recherche
      const sc = B.querySelector('.tree') && B.querySelector('.tree').parentElement; if (sc && av.length) sc.scrollLeft = Math.max(0, Math.min(...av.map(t => t.col)) * 190 - 30);
    } else {
      $('#pTitle').textContent = 'Recherche & Développement';
      $('#pRight').innerHTML = `<div class="chip"><span class="label">Science</span><b>${G.science.toFixed(1)} 🔬</b></div>`;
      const groups = {}; for (const t of TECH) (groups[branchOf(t)] = groups[branchOf(t)] || []).push(t);
      let h = ''; for (const k of Object.keys(groups)) { const L = groups[k].sort((a, b) => a.cost - b.cost), dn = L.filter(t => G.tech[t.id]).length;
        h += `<details class="br39" ${L.some(t => !G.tech[t.id] && t.req.every(r => G.tech[r])) ? 'open' : ''}><summary>${BR_IC[k] || '🔬'} ${esc2(branchName[k] || k)} <span class="muted">${dn} / ${L.length}</span></summary>` +
          L.map(t => { const ok = G.tech[t.id], a = !ok && t.req.every(r => G.tech[r]); return `<button class="trow ${ok ? 'done' : a ? 'avail' : 'lock'}" data-t="${t.id}"><span class="st">${ok ? '✓' : a ? '●' : '🔒'}</span><span class="grow">${esc2(t.name)}</span><span class="ps">${t.parts.slice(0, 3).map(p => `<img alt="" src="${GFX.thumb(p)}">`).join('')}</span><span class="mono">${ok ? '' : t.cost + ' 🔬'}</span></button>`; }).join('') + '</details>'; }
      $('#pBody').innerHTML = head + h + '<div id="tDetail"></div>';
      $$('.trow').forEach(b => b.onclick = () => techDetail(b.dataset.t));
    }
    const B = $('#pBody');
    B.querySelectorAll('[data-buy]').forEach(b => b.onclick = e => { e.stopPropagation(); buyTech(b.dataset.buy); });
    B.querySelectorAll('.rdc').forEach(c => c.onclick = () => techDetail(c.dataset.t));
    B.querySelectorAll('.seg39 button').forEach(b => b.onclick = () => { UIP.rdView = b.dataset.v; try { uipSave(); } catch (e) { } panelRD(); });
  };
  // la fenêtre de détail célèbre aussi l'achat
  const _techDetail = techDetail;
  techDetail = function (id) { _techDetail(id); const b = $('#tBuy'); if (b && !b.disabled) b.onclick = () => { buyTech(id); if ($('#tDetail')) techDetail(id); }; };

  /* ======================= 2. Centre spatial en onglets ======================= */
  const TABS = [['mis', '🚀', 'Missions'], ['sci', '🔬', 'Science'], ['build', '🏗', 'Bâtir'], ['agency', '🏢', 'Agence']];
  const RULES = [['sci', /Recherche|Archives|robotique|Chronologie/], ['build', /Colonies|Bases et|^Stations|Usines|Ceinture|Installations|^Flotte|^Ravitaillement/], ['mis', /Contrôle de mission|Grandes missions|Tableau des missions|Fenêtres|Météo|^Défis|Campagne|^Atterrir|^Journal|^Saison/]];
  function setupHub() {
    const body = document.querySelector('#scr-center .hub-body'); if (!body || body.dataset.v39) return; body.dataset.v39 = '1';
    const grid = body.querySelector('.hub-grid'), log = body.querySelector('.hub-log');
    const hero = document.createElement('div'); hero.id = 'hub39'; hero.innerHTML = `<button id="nextObj" class="obj39"></button><div class="hero39"></div>`;
    grid.before(hero);
    const bar = document.createElement('div'); bar.className = 'tabs39'; bar.innerHTML = TABS.map(([k, ic, n]) => `<button data-tab="${k}"><span class="i">${ic}</span><span>${n}</span><b class="bdg hidden"></b></button>`).join('');
    hero.after(bar);
    for (const [k] of TABS) { const p = document.createElement('div'); p.className = 'hub-grid tabp39'; p.dataset.tab = k; bar.parentNode.insertBefore(p, grid); }
    grid.classList.add('hidden'); grid.classList.remove('hub-grid'); grid.classList.add('hub-grid-old');
    if (log) { log.classList.add('tablog39'); body.querySelector('.tabp39[data-tab="agency"]').after(log); }
    bar.querySelectorAll('button').forEach(b => b.onclick = () => { UIP.hubTab = b.dataset.tab; try { uipSave(); } catch (e) { } showTab(); });
    $('#nextObj').onclick = () => openPanel('missions');
  }
  function placeTiles() {
    const hero = document.querySelector('#hub39 .hero39'); if (!hero) return;
    for (const b of document.querySelectorAll('#scr-center .fac')) {
      const g = b.dataset.go, tt = (b.querySelector('.t') || b).textContent.trim();
      let dest;
      if (g === 'hangar' || g === 'track') dest = hero;
      else { let k = 'agency'; for (const [tab, re] of RULES) if (re.test(tt)) { k = tab; break; } dest = document.querySelector('.tabp39[data-tab="' + k + '"]'); }
      if (b.parentNode !== dest) dest.appendChild(b);
      if (g === 'rd') b.dataset.k39 = 'rd';
    }
    const hg = hero.querySelector('[data-go="hangar"]'); if (hg && hero.firstChild !== hg) hero.prepend(hg);
    const opt = document.querySelector('.tabp39 [data-go="options"]'); if (opt) opt.parentNode.appendChild(opt);
  }
  function showTab() {
    const k = UIP.hubTab || 'mis';
    document.querySelectorAll('.tabs39 button').forEach(b => b.classList.toggle('on', b.dataset.tab === k));
    document.querySelectorAll('.tabp39').forEach(p => p.classList.toggle('hidden', p.dataset.tab !== k));
    const lg = document.querySelector('.tablog39'); if (lg) lg.classList.toggle('hidden', k !== 'agency');
  }
  function badges() {
    const n = readyCount(), set = (tab, v) => { const b = document.querySelector('.tabs39 [data-tab="' + tab + '"] .bdg'); if (b) { b.textContent = v; b.classList.toggle('hidden', !v); } };
    set('sci', n || '');
    const rd = document.querySelector('.fac[data-go="rd"]'); if (rd) { let bd = rd.querySelector('.bdg'); if (!bd) { bd = document.createElement('b'); bd.className = 'bdg'; rd.appendChild(bd); } bd.textContent = n; bd.classList.toggle('hidden', !n); }
    let off = 0; try { off = G.mode === 'career' ? (G.contracts.offers || []).length : 0; } catch (e) { } set('mis', off ? off : '');
    // prochaine étape
    const el = $('#nextObj'); if (!el) return; const m = MISSIONS.find(x => !G.missions[x.id]);
    if (!m) { el.innerHTML = '<span class="k">🏁 Tous les jalons sont accomplis</span><span class="d">Explore, bâtis et vise les autres galaxies !</span>'; return; }
    const rw = [usesFunds() && m.funds ? '+' + money(m.funds) : '', usesScience() && m.sci ? '+' + m.sci + ' 🔬' : ''].filter(Boolean).join(' · ');
    el.innerHTML = `<span class="k">🎯 Prochain objectif</span><span class="n">${esc2(m.name)}</span><span class="d">${esc2(m.desc || '')}</span>${rw ? `<span class="rw">${rw}</span>` : ''}`;
  }
  const _rh = refreshHub;
  refreshHub = function () { _rh(); try { setupHub(); placeTiles(); showTab(); badges(); } catch (e) { console.error(e); } };

  /* ======================= 3. Cœur IA : vol sans liaison ======================= */
  const aiOn = v => !!(v && !v.dead && !v.friend && v.kind === 'ship' && partFlag(v, 'ai') && resTotal(v, 'EC') > 0.01);
  window.aiOn = aiOn;
  const _ctl = controllable; controllable = function (v) { return _ctl(v) || aiOn(v); };
  const _sas = sasLevel; sasLevel = function (v) { const l = _sas(v); return aiOn(v) ? Math.max(l, 4) : l; };

  // missions IA proposées dans le pilote automatique
  const _opts = window.apExtraOpts;
  window.apExtraOpts = function (v) {
    const base = _opts ? _opts(v) : []; if (!aiOn(v)) return base;
    const out = [], SYS = vSys(v), here = v.body;
    const landable = id => { const b = BODIES[id]; return b && b.type !== 'star' && b.type !== 'gas'; };
    const leg = (id, last) => { const b = BODIES[id], land = landable(id); return { type: land ? 'land' : 'orbit', body: id, ai: true, stay: 1.25, label: (land ? 'IA : posé sur ' : 'IA : orbite de ') + b.name, then: last }; };
    const home = { type: 'land', body: 'terra', ai: true, label: 'IA : retour et atterrissage sur Terra' };
    for (const id of BODY_ORDER) { const b = BODIES[id]; if (!b || b.type === 'star' || b.sys !== SYS || id === 'terra' || id === here) continue;
      out.push({ g: '🧠 Mission IA autonome (sans liaison)', label: (landable(id) ? 'Se poser sur ' : 'Orbiter ') + b.name + ', récolter la science, revenir seule sur Terra', rt: true, goal: leg(id, home) }); }
    // tournée des lunes d'une planète (toutes posées, puis retour)
    for (const id of BODY_ORDER) { const b = BODIES[id]; if (!b || b.sys !== SYS || b.type === 'star' || id === 'terra') continue;
      const moons = (b.children || []).filter(m => BODIES[m] && landable(m) && m !== here); if (moons.length < 2) continue;
      let g = home; for (let i = moons.length - 1; i >= 0; i--) g = leg(moons[i], g);
      out.push({ g: '🧠 Tournée IA des lunes', label: 'Se poser sur les ' + moons.length + ' lunes de ' + b.name + ' (' + moons.map(m => BODIES[m].name).join(', ') + '), puis retour sur Terra', goal: g }); }
    return out.concat(base);
  };

  if (typeof STEP !== 'undefined' && STEP.wait) { const _w = STEP.wait; STEP.wait = function (v, st) {
    if (st.land && !st.until && !v.landed) { st.w0 = st.w0 || U().t; if (U().t - st.w0 < 900) { v.throttle = 0; return false; } } return _w(v, st); }; }
  function takeSample(v) { let c = null; forEachInst(v.parts, (p, d) => { if (d.sampleCap && (p.smp || []).length < d.sampleCap * (p.n || 1) && !c) c = p; }); if (!c) return false;
    const b = BODIES[v.body]; (c.smp = c.smp || []).push({ b: v.body, bi: biomeOf(b, Math.atan2(v.y, v.x), v.pl) || b.name, t: U().t }); return true; }
  const _apDone = apDone;
  apDone = function (v) {
    const g = v.ap && v.ap.goal;
    if (g && g.ai && !v.dead && v.body !== 'terra' && (v.landed || g.type === 'orbit')) {
      v.aiLog = v.aiLog || []; let s = false; if (v.landed) try { s = takeSample(v); } catch (e) { }
      v.aiLog.push(BODIES[v.body].name); note('🧠 ' + esc2(v.name) + ' : arrivée ' + (v.landed ? 'sur ' : 'autour de ') + BODIES[v.body].name + (s ? ', échantillon prélevé' : '') + '. Mesures en cours…', true);
      logEvent('🧠 Mission IA : ' + v.name + ' ' + (v.landed ? 'posée sur ' : 'en orbite de ') + BODIES[v.body].name);
    }
    _apDone(v);
    // escale après un atterrissage : attendre d'être bien posé avant de lancer les expériences
    if (g && g.type === 'land' && v.ap && v.ap.steps[0] && v.ap.steps[0].k === 'wait') v.ap.steps[0].land = true;
    if (g && g.ai && !g.then && !v.dead && v.landed && v.body === 'terra') {
      note('🧠 ' + esc2(v.name) + ' est rentrée seule sur Terra' + (v.aiLog && v.aiLog.length ? ' (' + v.aiLog.join(', ') + ')' : '') + '. Récupération automatique…', true);
      logEvent('🧠 Mission IA réussie : ' + v.name);
      setTimeout(() => { try { if (v.dead || !v.landed || v.body !== 'terra') return; const r = recoverVessel(v); if (r) showRecovery(v, r); } catch (e) { console.error(e); } }, 900);
    }
  };
})();
