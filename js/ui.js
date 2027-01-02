'use strict';
/* =====================================================================
   Interface : écrans, menus, hangar, HUD de vol, carte, boucle.
   ===================================================================== */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let screen = 'boot', modalOpen = false;

/* ---------------- Son ---------------- */
const Snd = { ctx: null, g: null, f: null, unlock() { if (!G.sound) return; try { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C();
  const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; }
  this.buf = buf; const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; this.f = this.ctx.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 500; this.g = this.ctx.createGain(); this.g.gain.value = 0; src.connect(this.f); this.f.connect(this.g); this.g.connect(this.ctx.destination); src.start(); }
  if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) { } },
  engine(v, air) { if (!this.g) return; const t = this.ctx.currentTime; this.g.gain.setTargetAtTime(G.sound ? v : 0, t, 0.06); this.f.frequency.setTargetAtTime(air ? 650 : 260, t, 0.2); },
  burst(dur, vol, freq) { if (!this.ctx || !G.sound) return; try { const s = this.ctx.createBufferSource(); s.buffer = this.buf; const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; const g = this.ctx.createGain(); const t = this.ctx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(this.ctx.destination); s.start(t, Math.random()); s.stop(t + dur); } catch (e) { } },
  boom() { this.burst(1.6, 1.2, 900); }, clack() { this.burst(0.12, 0.5, 2500); }, blip() { if (!this.ctx || !G.sound) return; try { const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime; o.frequency.value = 880; g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.16); } catch (e) { } } };
addEventListener('pointerdown', () => Snd.unlock(), { capture: true });

/* ---------------- Utilitaires d'interface ---------------- */
// Copie fiable : presse-papiers moderne, sinon ancienne méthode (iOS en page intégrée)
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { } try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); const ok = document.execCommand('copy'); a.remove(); return ok; } catch (e) { return false; } }
function toast(msg, big, ms) { const box = $('#toasts'); while (box.children.length >= 3) box.firstChild.remove(); const el = document.createElement('div'); el.className = 'toast' + (big ? ' big' : ''); el.innerHTML = msg; box.appendChild(el); setTimeout(() => el.remove(), ms || (big ? 4200 : 2600)); }
function modal(html, btns, opts) {
  $('#modalBody').innerHTML = html; const b = $('#modalBtns'); b.innerHTML = '';
  (btns || [{ label: 'OK' }]).forEach(x => { const e = document.createElement('button'); e.textContent = x.label; if (x.cls) e.className = x.cls; e.onclick = () => { if (!x.keep) closeModal(); x.fn && x.fn(); }; b.appendChild(e); });
  $('#modal').classList.remove('hidden'); modalOpen = true; if (opts && opts.onOpen) opts.onOpen($('#modalBody'));
}
function closeModal() { $('#modal').classList.add('hidden'); modalOpen = false; }
function sheet(title, html, onOpen) { $('#sheet').classList.remove('pl'); $('#sheetT').textContent = title; $('#sheetB').innerHTML = html; $('#sheet').classList.remove('hidden'); if (onOpen) onOpen($('#sheetB')); }
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheet').classList.remove('pl'); if (RT.sheet === 'part') GFX.flightSelect(null); RT.sheet = null; RT.partSel = null; }
$('#sheetX').onclick = closeSheet; $('#sheet').addEventListener('pointerdown', () => { RT.sheetDown = true; }); addEventListener('pointerup', () => setTimeout(() => { RT.sheetDown = false; }, 50), true); addEventListener('pointercancel', () => { RT.sheetDown = false; }, true); $('#sheet').addEventListener('pointerdown', e => { if (e.target.id === 'sheet') closeSheet(); });
const ICONS = {
  hangar: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 28V12l13-8 13 8v16"/><path d="M10 28V17h12v11"/><path d="M16 9c2 2 2.5 5 2.5 8h-5c0-3 .5-6 2.5-8z"/></svg>',
  radar: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 10a12 12 0 0 0 16 16z"/><path d="M14 18l8-8"/><circle cx="23" cy="9" r="2"/><path d="M12 26l-3 3h12l-3-3"/></svg>',
  atom: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="16" cy="16" rx="13" ry="5"/><ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(60 16 16)"/><ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(120 16 16)"/><circle cx="16" cy="16" r="2" fill="currentColor"/></svg>',
  crew: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="16" cy="13" r="9"/><path d="M10 12a6 4 0 0 1 12 0v2a6 4 0 0 1-12 0z" fill="currentColor" opacity=".35"/><path d="M6 29c1-5 5-7 10-7s9 2 10 7"/></svg>',
  flag: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 29V4"/><path d="M7 5h17l-4 5 4 5H7"/></svg>',
  book: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 6h8a3 3 0 0 1 3 3v18a3 3 0 0 0-3-3H5z"/><path d="M27 6h-8a3 3 0 0 0-3 3v18a3 3 0 0 1 3-3h8z"/></svg>',
  help: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="16" cy="16" r="12"/><path d="M12.5 12.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.3-1.5 2.3v1"/><circle cx="16" cy="23" r=".8" fill="currentColor"/></svg>',
  build: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 28h24"/><path d="M7 28V14l6-4v18"/><path d="M13 16h12v12"/><path d="M17 20h4M17 24h4"/><path d="M20 4l6 3-6 3z"/></svg>',
  gear: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="16" cy="16" r="4"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8"/></svg>',
};
$$('[data-ic]').forEach(e => e.innerHTML = ICONS[e.dataset.ic] || '');
const SUITC = ['#ff8a3d', '#57c7ff', '#7dd87d', '#d889ff', '#ffd34d', '#ff6b8a'];
function avatar(k, size) { const c = SUITC[k.suit % SUITC.length], dead = k.status === 'dead';
  return `<svg class="avatar" style="width:${size || 52}px;height:${size || 52}px" viewBox="0 0 52 52"><defs><linearGradient id="vz${k.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".5" stop-color="#d69a2c"/><stop offset="1" stop-color="#6b4210"/></linearGradient></defs>
  <circle cx="26" cy="26" r="25" fill="${dead ? '#2a2a30' : '#152039'}"/><path d="M8 50c2-9 9-13 18-13s16 4 18 13" fill="#e9edf3"/><rect x="21" y="38" width="10" height="5" rx="2" fill="${c}"/>
  <circle cx="26" cy="22" r="14" fill="#f1f4f8"/><path d="M15 21c0-6 5-9 11-9s11 3 11 9c0 5-5 8-11 8s-11-3-11-8z" fill="url(#vz${k.id})" ${dead ? 'opacity=".35"' : ''}/>
  <path d="M18 17c3-3 8-3 11-2" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="26" cy="22" r="14" fill="none" stroke="${c}" stroke-width="2.5"/></svg>`; }

/* ---------------- Écrans ---------------- */
function show(id) { document.documentElement.dataset.scr = id;
  for (const s of ['center', 'panel', 'hangar', 'flight', 'track']) $('#scr-' + s).classList.toggle('hidden', s !== id);
  screen = id; $('#mapLabels').classList.toggle('hidden', !((id === 'flight' && RT.map) || id === 'track')); closeSheet(); camPadShow(false);
  if (id === 'center') refreshHub();
  if (id !== 'flight') Snd.engine(0);
}

/* ======================================================================
   CENTRE SPATIAL
   ====================================================================== */
function refreshHub() {
  $('#cFunds').textContent = usesFunds() ? money(G.funds) : (sandbox() ? 'Illimités' : 'Sans argent');
  $('#cSci').textContent = usesScience() ? G.science.toFixed(0) + ' 🔬' : '—';
  $('#cDate').textContent = fmtDate(U().t); $('#cRep').textContent = (G.rep || 0).toFixed(0) + ' ★';
  refreshOffers(); checkContracts(); ensureAsteroids();
  $('#facFac').textContent = G.mode === 'career' ? 'Niveaux ' + Object.keys(FACS).map(k => facLevel(k)).join('·') : 'Tout au maximum';
  const vs = U().vessels.filter(v => !v.dead && v.kind !== 'flag' && !isAst(v) && !v.comet && !v.friend);
  $('#facTrack').textContent = vs.length ? vs.length + ' vaisseau' + (vs.length > 1 ? 'x' : '') + ' en mission' : 'Aucun vaisseau en vol';
  const avail = TECH.filter(t => !G.tech[t.id] && t.req.every(r => G.tech[r]) && t.cost <= G.science).length;
  $('#facRd').textContent = sandbox() ? 'Tout est débloqué' : (TECH.filter(t => G.tech[t.id]).length + ' / ' + TECH.length + ' technologies' + (avail ? ' · ' + avail + ' disponible' + (avail > 1 ? 's' : '') : ''));
  $('#facCrew').textContent = G.crew.filter(k => k.status !== 'dead').length + ' astronautes';
  $('#facMis').textContent = (G.mode === 'career' ? G.contracts.active.length + ' contrat(s) actif(s) · ' : '') + MISSIONS.filter(m => G.missions[m.id]).length + ' / ' + MISSIONS.length + ' jalons';
  $('#facArch').textContent = Object.keys(G.subjects).length + ' sujets étudiés';
  const act = activeV(), last = act && !act.dead ? act : null;
  $('#hubResume').innerHTML = last ? `<button class="resume" id="hubRes"><span style="font-size:24px">▶</span><span class="grow"><b style="font-family:var(--f-display);font-size:15px">Reprendre : ${esc(last.name)}</b><br><span class="muted" style="font-size:12px">${BODIES[last.body].name} · ${SITS[situation(last)]}</span></span></button>` : '';
  if (last) $('#hubRes').onclick = () => enterFlight();
  $('#hubLog').innerHTML = G.log.slice(0, 6).map(l => `<div class="it"><span class="mono">${fmtDate(l.t).split(' · ').slice(0, 2).join(' · ')}</span><span>${esc(l.msg)}</span></div>`).join('') || '<div class="it muted">Bienvenue, directeur·rice. Commence par assembler une fusée au hangar.</div>';
}
$$('.fac').forEach(b => b.onclick = () => { const g = b.dataset.go; if (g === 'hangar') openHangar(); else if (g === 'track') openTracking(); else openPanel(g); });

/* ======================================================================
   PANNEAUX
   ====================================================================== */
let panelKind = null;
$('#pBack').onclick = () => show('center');
function openPanel(kind) { panelKind = kind; show('panel'); $('#pRight').innerHTML = ''; ({ facilities: panelFacilities, rd: panelRD, crew: panelCrew, missions: panelMissions, archives: panelArchives, options: panelOptions, help: panelHelp })[kind](); $('#pBody').scrollTop = 0; }
function panelFacilities() {
  $('#pTitle').textContent = 'Installations'; $('#pRight').innerHTML = `<div class="chip"><span class="label">Fonds</span><b>${money(G.funds)}</b></div>`;
  if (G.mode !== 'career') { $('#pBody').innerHTML = '<p class="muted">Hors du mode carrière, toutes les installations sont au niveau maximum.</p>'; return; }
  $('#pBody').innerHTML = '<p class="muted prose" style="margin-top:0">Comme dans un vrai programme spatial, chaque bâtiment limite ce que tu peux faire. Améliore-les avec les fonds gagnés par les contrats et les jalons.</p><div class="cards">' + Object.keys(FACS).map(k => { const F = FACS[k], L = facLevel(k);
    return `<div class="card"><div style="display:flex;gap:10px;align-items:center"><span style="width:28px;height:28px;color:var(--cyan)">${ICONS[F.ic]}</span><b style="font-family:var(--f-display);font-size:15px;flex:1">${F.name}</b><span class="lvl">${[1, 2, 3].map(i => `<i class="${i <= L ? 'on' : ''}"></i>`).join('')}</span></div>
      ${F.eff.map((e, i) => `<div style="font-size:12px;${i + 1 === L ? '' : 'opacity:.5'}">${i + 1 === L ? '▶' : '·'} Niv. ${i + 1} : ${e}</div>`).join('')}
      ${L < 3 ? `<button class="btn-accent" data-up="${k}">Améliorer · ${F.costs[L].toLocaleString('fr-CA')} $</button>` : '<span class="tag ok">Niveau maximum</span>'}</div>`; }).join('') + '</div>';
  $$('[data-up]').forEach(b => b.onclick = () => { const e = upgradeFac(b.dataset.up); if (e) toast(e); else { Snd.blip(); toast('🏗 ' + FACS[b.dataset.up].name + ' amélioré !', true); } panelFacilities(); });
}
function panelRD() {
  $('#pTitle').textContent = 'Recherche & Développement';
  $('#pRight').innerHTML = `<div class="chip"><span class="label">Science</span><b>${usesScience() ? G.science.toFixed(1) + ' 🔬' : '—'}</b></div>`;
  const cw = 190, rh = 112, cols = 1 + Math.max(...TECH.map(t => t.col)), rows = 1 + Math.max(...TECH.map(t => t.row));
  let svg = `<svg width="${cols * cw}" height="${rows * rh}">`, nodes = '';
  for (const t of TECH) for (const r of t.req) { const a = TECH.find(x => x.id === r); const x1 = a.col * cw + 158, y1 = a.row * rh + 40, x2 = t.col * cw, y2 = t.row * rh + 40, on = G.tech[r] || sandbox();
    svg += `<path d="M${x1} ${y1} C ${x1 + 20} ${y1}, ${x2 - 20} ${y2}, ${x2} ${y2}" stroke="${on ? 'rgba(87,199,255,.7)' : 'rgba(170,195,255,.18)'}" stroke-width="2" fill="none"/>`; }
  svg += '</svg>';
  for (const t of TECH) { const done = sandbox() || G.tech[t.id], avail = !done && t.req.every(r => G.tech[r]);
    nodes += `<button class="tnode ${done ? 'done' : avail ? 'avail' : 'lock'}" data-t="${t.id}" style="left:${t.col * cw}px;top:${t.row * rh}px"><span class="n">${t.name}</span><span class="c">${done ? '✓ Acquise' : t.cost + ' 🔬'}</span><span class="ps">${t.parts.slice(0, 6).map(p => `<img alt="" src="${GFX.thumb(p)}">`).join('')}</span></button>`; }
  $('#pBody').innerHTML = `<p class="muted" style="margin:0 0 12px;max-width:60ch">Dépense tes points de science pour débloquer de nouvelles pièces. Une technologie n'est disponible que si celles qui la précèdent sont acquises.</p>
    <div style="overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:10px"><div class="tree" style="width:${cols * cw}px;height:${rows * rh}px">${svg}${nodes}</div></div><div id="tDetail"></div>`;
  $$('.tnode').forEach(b => b.onclick = () => techDetail(b.dataset.t));
}
function techDetail(id) {
  const t = TECH.find(x => x.id === id), done = sandbox() || G.tech[id], avail = !done && t.req.every(r => G.tech[r]), afford = G.science >= t.cost;
  $('#tDetail').innerHTML = `<div class="card tdetail"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h3 style="font-size:17px">${t.name}</h3>${done ? '<span class="tag ok">Acquise</span>' : avail ? `<button class="btn-cyan" id="tBuy" ${afford ? '' : 'disabled'}>Rechercher · ${t.cost} 🔬</button>` : '<span class="tag">Prérequis : ' + t.req.map(r => TECH.find(x => x.id === r).name).join(', ') + '</span>'}</div>
    ${t.desc ? `<p class="muted" style="font-size:13px;margin:6px 0">${t.desc}</p>` : ''}${t.parts.map(p => { const d = PARTS[p]; return `<div class="row"><img alt="" src="${GFX.thumb(p)}" style="width:44px;height:44px"><div class="grow"><b>${d.name}</b><div class="muted" style="font-size:12px">${d.desc || ''}</div></div><span class="mono muted" style="font-size:11px">${d.cost.toLocaleString('fr-CA')} $</span></div>`; }).join('')}</div>`;
  const b = $('#tBuy'); if (b && t.cost > lim('tech')) { b.disabled = true; b.textContent = 'R&D niveau ' + (facLevel('rd') + 1) + ' requis'; }
  if (b) b.onclick = () => { if (G.science < t.cost || t.cost > lim('tech')) return; G.science -= t.cost; G.tech[id] = true; logEvent('Technologie acquise : ' + t.name); save(); Snd.blip(); toast('🔓 ' + t.name + ' : nouvelles pièces au hangar !', true); panelRD(); techDetail(id); };
  $('#tDetail').scrollIntoView({ behavior: 'smooth', block: 'end' });
}
function crewCard(k, extra) {
  const st = k.status === 'rest' ? '<span class="tag wa">Repos · ' + Math.max(1, Math.ceil(((k.restUntil || 0) - U().t) / DAY)) + ' j</span>' : k.status === 'stranded' ? '<span class="tag wa">En détresse</span>' : k.status === 'dead' ? '<span class="tag ko">Disparu·e</span>' : k.status === 'flight' ? '<span class="tag go">En mission</span>' : '<span class="tag ok">Disponible</span>', s = stars(k.xp);
  const perk = k.role === 'pilote' ? ['SAS stabilisation', 'Prograde / rétrograde', 'Radial', 'Nœud de manœuvre', 'Nœud de manœuvre', 'Nœud de manœuvre'][s] : k.role === 'scientifique' ? '+' + (5 * (s + 1)) + ' % de science, réinitialise les expériences' : '−' + Math.min(40, 8 * (s + 1)) + ' % de consommation de vivres';
  return `<div class="card"><div style="display:flex;gap:12px;align-items:center">${avatar(k)}<div style="min-width:0;flex:1"><b style="font-family:var(--f-display);font-size:15px">${esc(k.name)}</b><div class="muted" style="font-size:12px">${ROLES[k.role]} · <span class="stars">${'★'.repeat(s)}${'☆'.repeat(5 - s)}</span></div></div>${extra || st}</div>
    <div style="font-size:12px" class="muted">${k.xp} XP · ${k.flights} vol(s)${(k.dose || k.doseLife) ? ' · ☢ ' + Math.round(((k.dose || 0) + (k.doseLife || 0)) * 1000) + ' mSv cumulés' : ''}</div><div style="font-size:12px">${perk}</div></div>`;
}
function panelCrew() {
  $('#pTitle').textContent = 'Centre des astronautes';
  $('#pRight').innerHTML = `<button class="btn-accent" id="cHire">Recruter</button>`;
  const alive = G.crew.filter(k => k.status !== 'dead'), dead = G.crew.filter(k => k.status === 'dead');
  $('#pBody').innerHTML = `<p class="muted prose" style="margin-top:0">Trois spécialités. Les <b>pilotes</b> débloquent les modes du pilote automatique avec l'expérience. Les <b>scientifiques</b> augmentent la science obtenue et peuvent réinitialiser les expériences. Les <b>ingénieur·e·s</b> réduisent la consommation de vivres. L'expérience se gagne en revenant sur Terra.</p>
    <div class="cards">${alive.map(k => crewCard(k)).join('')}</div>${dead.length ? '<div class="sec">Mémorial</div><div class="cards">' + dead.map(k => crewCard(k)).join('') + '</div>' : ''}`;
  $('#cHire').onclick = () => modal(`<h2>Recruter</h2><p>Coût : ${usesFunds() ? HIRE_COST.toLocaleString('fr-CA') + ' $' : 'gratuit'}. Choisis une spécialité.</p>`,
    [{ label: 'Annuler' }, ...Object.keys(ROLES).map(r => ({ label: ROLES[r], cls: 'btn-cyan', fn: () => hire(r) }))]);
}
const FN = ['Amina', 'Lucas', 'Chloé', 'Mateo', 'Inès', 'Noah', 'Zoé', 'Hugo', 'Aïcha', 'Kenji', 'Sofia', 'Raphaël', 'Maya', 'Elias', 'Nora', 'Tomás', 'Leïla', 'Arjun', 'Camille', 'Olu', 'Gabrielle', 'Félix', 'Rosalie', 'Malik', 'Éloïse', 'Idris'];
const LN = ['Dubois', 'Nguyen', 'Okafor', 'Rossi', 'Kowalski', 'Silva', 'Lefebvre', 'Ivanova', 'Mensah', 'Garcia', 'Fontaine', 'Sato', 'Bergström', 'Roy', 'Gagnon', 'Côté', 'Pelletier', 'Bouchard', 'Lavoie', 'Diallo', 'Morin', 'Hakimi', 'Beaulieu'];
function hire(role) {
  if (G.crew.filter(k => k.status !== 'dead').length >= lim('roster')) { toast('Effectif maximum atteint : améliore le Centre des astronautes.'); return; }
  if (usesFunds() && G.funds < HIRE_COST) { toast('Fonds insuffisants pour recruter.'); return; } if (usesFunds()) G.funds -= HIRE_COST;
  const r = a => a[Math.floor(Math.random() * a.length)];
  const k = { id: G.nextCrewId++, name: r(FN) + ' ' + r(LN), role, suit: Math.floor(Math.random() * 6), xp: 0, status: 'ok', flights: 0 }; G.crew.push(k); logEvent(k.name + ' rejoint le corps des astronautes'); save(); toast(k.name + ' rejoint le programme !'); panelCrew();
}
function contractRow(c, active) { const left = active ? c.accT + c.dur - U().t : null;
  return `<div class="row ctr ${active ? 'act' : ''}"><div class="grow"><b>${esc(c.title)}</b><div class="muted" style="font-size:12px">${esc(c.desc)}</div><div class="mono muted" style="font-size:10.5px">${active ? 'Reste ' + fmtT(left) : 'Durée ' + Math.round(c.dur / DAY) + ' j'} · ${BODIES[c.body].name}</div></div>
    <div style="text-align:right;font-size:11.5px;display:flex;flex-direction:column;gap:4px;align-items:flex-end" class="mono"><span style="color:var(--warn)">${c.adv ? c.adv.toLocaleString('fr-CA') + ' $ + ' : ''}${c.funds.toLocaleString('fr-CA')} $</span>${c.sci ? '<span style="color:var(--cyan)">+' + c.sci + ' 🔬</span>' : ''}<span>+${c.rep} ★</span>
    ${active ? '' : `<span style="display:flex;gap:4px"><button data-ac="${c.id}" class="btn-cyan" style="padding:6px 10px">Accepter</button><button data-dc="${c.id}" style="padding:6px 8px" aria-label="Refuser">✕</button></span>`}</div></div>`; }
function panelMissions() {
  $('#pTitle').textContent = 'Contrôle de mission';
  const done = MISSIONS.filter(m => G.missions[m.id]).length; let ch = '';
  if (G.mode === 'career') { refreshOffers(); checkContracts(); const C = G.contracts;
    ch = `<div class="sec">Contrats actifs · ${C.active.length} / ${isFinite(lim('contracts')) ? lim('contracts') : '∞'}</div>` + (C.active.map(c => contractRow(c, true)).join('') || '<p class="muted">Aucun contrat en cours.</p>') +
      `<div class="sec">Offres</div><p class="muted" style="font-size:12px;margin:0 0 6px">Une avance est versée à l'acceptation. Un contrat échoué coûte l'avance et de la réputation ; la réputation augmente les récompenses futures.</p>` + (C.offers.map(c => contractRow(c, false)).join('') || '<p class="muted">Aucune offre pour le moment.</p>') + '<div class="sec">Jalons du programme</div>'; }
  ch = tripsHtml() + ch;
  $('#pBody').innerHTML = ch + `<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><div class="bar g" style="flex:1"><i style="width:${done / MISSIONS.length * 100}%"></i></div><span class="mono">${done}/${MISSIONS.length}</span></div>` +
    MISSIONS.map(m => { const ok = G.missions[m.id];  return `<div class="row"><div style="font-size:22px;width:30px;text-align:center">${ok ? '✅' : '◻️'}</div><div class="grow"><b>${m.name}</b><div class="muted" style="font-size:12px">${m.desc}</div>${ok ? `<div class="mono muted" style="font-size:10.5px">${fmtDate(ok)}</div>` : ''}</div><div style="text-align:right;font-size:11.5px" class="mono">${usesFunds() ? '<div style="color:var(--warn)">+' + m.funds.toLocaleString('fr-CA') + ' $</div>' : ''}${usesScience() ? '<div style="color:var(--cyan)">+' + m.sci + ' 🔬</div>' : ''}</div></div>`; }).join('');
  wireContracts();
}
function tripsHtml() {
  const open = G.tripsOpen !== false;
  let h = `<details class="trips" ${open ? 'open' : ''}><summary class="sec" style="cursor:pointer">🧭 Voyages pour débuter</summary><p class="muted" style="font-size:12px;margin:0 0 6px">Des vols faisables avec les premières technologies, dans l'ordre. Chaque voyage a un modèle prêt à charger au hangar.</p>`;
  TRIPS.forEach((t, i) => { const n = t.mis.filter(id => G.missions[id]).length, done = n === t.mis.length, tp = TEMPLATES.find(x => x.name === t.tpl), lk = !tp || tp.parts.some(e => !partUnlocked(e.id) || (e.rad || []).some(g => !partUnlocked(g.id)));
    h += `<div class="row trip"><div style="font-size:22px;width:30px;text-align:center">${done ? '✅' : t.ic}</div><div class="grow"><b>${t.name}</b> <span class="mono muted" style="font-size:10.5px">${n}/${t.mis.length}</span><div class="muted" style="font-size:12px">${t.how}</div><div class="mono muted" style="font-size:10.5px">Δv ${t.dv} · ${t.dur} · modèle « ${esc(t.tpl)} »</div></div>${lk ? '<span class="tag">🔒</span>' : `<button data-trip="${i}" class="btn-cyan" style="padding:6px 10px">Hangar</button>`}</div>`; });
  return h + '</details>';
}
function wireContracts() {
  $$('[data-trip]').forEach(b => b.onclick = () => { const t = TRIPS[+b.dataset.trip], tp = TEMPLATES.find(x => x.name === t.tpl); if (!tp) return; closeSheet(); openHangar(); loadDesign(tp); hangarRefresh(); toast('🛠 Modèle « ' + esc(tp.name) + ' » chargé.'); });
  const dt = $('details.trips'); if (dt) dt.ontoggle = () => { G.tripsOpen = dt.open; }; $$('[data-ac]').forEach(b => b.onclick = () => { const e = acceptContract(b.dataset.ac); if (e) toast(e); else { Snd.blip(); toast('📋 Contrat accepté.'); } panelMissions(); }); $$('[data-dc]').forEach(b => b.onclick = () => { declineContract(b.dataset.dc); panelMissions(); }); }
function panelArchives() {
  $('#pTitle').textContent = 'Archives scientifiques';
  const subs = Object.entries(G.subjects).sort((a, b) => b[1] - a[1]), byBody = {};
  for (const [s, f] of subs) { const b = s.split('@')[1].split('.')[0]; (byBody[b] = byBody[b] || []).push([s, f]); }
  let h = `<p class="muted prose" style="margin-top:0">Chaque expérience menée dans une nouvelle situation (au sol, en vol, en orbite) et un nouveau biome rapporte de la science. Répéter la même étude rapporte de moins en moins.</p>`;
  if (!subs.length) h += '<p>Aucune donnée pour l\'instant. Lance une fusée avec un thermomètre, ouvre 🔬 en vol et mène l\'expérience.</p>';
  for (const id of BODY_ORDER) { const L = byBody[id]; if (!L) continue; h += `<div class="sec">${BODIES[id].name}</div>`;
    for (const [s, f] of L) { const [e, rest] = s.split('@'), parts = rest.split('.'), sit = parts[1], bio = parts.slice(2).join('.');
      h += `<div class="row"><div class="grow"><b style="font-size:13px">${EXPS[e] ? EXPS[e].name : e}</b> <span class="muted" style="font-size:12px">${SITS[sit] || sit}${bio ? ' · ' + bio : ''}</span><div class="bar" style="margin-top:5px"><i style="width:${f * 100}%"></i></div></div><span class="mono" style="font-size:11px">${Math.round(f * 100)} %</span></div>`; } }
  $('#pBody').innerHTML = h;
}
function panelOptions() {
  $('#pTitle').textContent = 'Options';
  const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  $('#pBody').innerHTML = `<div class="prose">
   <div class="row"><div class="grow"><b>Mode de jeu</b><div class="muted" style="font-size:12px">Carrière : fonds, science et technologies. Science : pas d'argent. Bac à sable : tout est débloqué.</div></div>${seg('oMode', [['career', 'Carrière'], ['science', 'Science'], ['sandbox', 'Bac à sable']], G.mode)}</div>
   <div class="row"><div class="grow"><b>Liaison radio obligatoire</b><div class="muted" style="font-size:12px">Les sondes sans liaison avec Terra ne répondent plus aux commandes.</div></div>${seg('oComm', [['1', 'Oui'], ['0', 'Non']], G.commReq ? '1' : '0')}</div>
   <div class="row"><div class="grow"><b>Qualité graphique</b><div class="muted" style="font-size:12px">Économie : sans effets ni ombres (batterie). Élevé : halo lumineux, ciel dynamique, eau, forêts. Ultra : plus de détails, anticrénelage fin, reflets d'objectif renforcés (iPhone récent). Recharge le jeu.</div></div>${seg('oQ', [['low', 'Économie'], ['high', 'Élevé'], ['ultra', 'Ultra']], G.quality)}</div>
   <div class="row"><div class="grow"><b>Déploiement automatique</b><div class="muted" style="font-size:12px">Déplie antennes, panneaux et voiles en sortant de l'atmosphère. Pense à les replier (📡) avant de rentrer : ils seraient arrachés.</div></div>${seg('oDep', [['on', 'Oui'], ['off', 'Non']], UIP.autoDep === false ? 'off' : 'on')}</div>
   <div class="row"><div class="grow"><b>Images par seconde</b><div class="muted" style="font-size:12px">Auto : 60 en vol et au hangar, 30 dans les menus, la carte et en accélération du temps. Batterie : 30 partout, l'iPhone chauffe et se vide moins vite.</div></div>${seg('oFps', [['auto', 'Auto'], ['30', 'Batterie'], ['60', 'Toujours 60']], UIP.fps || 'auto')}</div>
   <div class="row"><div class="grow"><b>Son</b></div>${seg('oSnd', [['1', 'Activé'], ['0', 'Coupé']], G.sound ? '1' : '0')}</div>
   <div class="row"><div class="grow"><b>Marge du haut</b><div class="muted" style="font-size:12px">Descend l'interface sous la zone floue du haut (barre d'état d'iOS 26 ou barre de l'app Claude). Auto : activée dans l'app installée et dans l'app Claude${EMBED || STANDALONE ? ' (c\'est le cas ici)' : ''}.</div></div>${seg('oTop', [['auto', 'Auto'], ['on', 'Oui'], ['off', 'Non']], UIP.topPad || 'auto')}</div>
   <div class="sec">Sauvegarde</div>
   <div class="row"><div class="grow"><b>☁ Nuage (compte Claude)</b><div class="muted" style="font-size:12px" id="oCloudSt">${cloudStatus()}</div></div></div>
   ${CLOUD.db ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px"><button id="oCUp">⬆ Envoyer maintenant</button><button id="oCDown">⬇ Reprendre la partie du nuage</button></div><div class="row"><div class="grow"><b>🗂 Copies de secours</b><div class="muted" style="font-size:12px">5 copies tournantes : une par jour de jeu réel, et une avant chaque remplacement d'une partie plus avancée.</div><div id="oBk" class="muted" style="font-size:12px;margin-top:6px">Lecture…</div></div></div>` : ''}
   <div class="row"><div class="grow"><b>📄 Fichier de sauvegarde</b><div class="muted" style="font-size:12px">Copie de sécurité à garder dans Fichiers, iCloud Drive ou un courriel. Fonctionne partout, même hors ligne.</div></div></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px"><button id="oFile">⬇ Exporter un fichier</button><button id="oOpen">⬆ Importer un fichier</button></div>
   <details><summary class="muted" style="font-size:12px;cursor:pointer">Texte de sauvegarde (copier-coller)</summary>
   <textarea id="oSave" aria-label="Sauvegarde"></textarea>
   <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button id="oCopy">Copier</button><button id="oImport">Importer le texte collé</button></div></details>
   <div style="margin-top:14px"><button id="oReset" class="btn-danger">Nouvelle partie</button></div></div>`;
  $('#oSave').value = JSON.stringify(G);
  const wire = (id, fn) => $$('#' + id + ' button').forEach(b => b.onclick = () => { fn(b.dataset.v); panelOptions(); });
  wire('oMode', v => { G.mode = v; save(); }); wire('oComm', v => { G.commReq = v === '1'; save(); }); wire('oSnd', v => { G.sound = v === '1'; save(); if (G.sound) Snd.unlock(); else Snd.engine(0); });
  wire('oTop', v => { UIP.topPad = v; uipSave(); applyInsets(); }); wire('oFps', v => { UIP.fps = v; uipSave(); }); wire('oDep', v => { UIP.autoDep = v === 'on'; uipSave(); }); wire('oQ', v => { if (G.quality !== v) { G.quality = v; save(); location.reload(); } });
  $('#oCopy').onclick = async () => { const t = $('#oSave'), ok = await copyText(t.value); if (!ok) t.select(); toast(ok ? '📋 Sauvegarde copiée.' : 'Sélectionne le texte et copie-le.'); };
  $('#oImport').onclick = () => { try { const o = JSON.parse($('#oSave').value); if (o.v !== 2) throw 0; G = Object.assign(defaultState(), migrateTerrain(o)); save(); toast('Partie importée.'); show('center'); } catch (e) { toast('Ce texte n\'est pas une sauvegarde valide.'); } };
  $('#oFile').onclick = () => exportFile(); $('#oOpen').onclick = () => importFile();
  if (CLOUD.db) { $('#oCUp').onclick = async () => { save(); $('#oCloudSt').textContent = 'Envoi…'; const ok = await cloudUpload(true); toast(ok ? '☁ Partie envoyée dans le nuage.' : '☁ Envoi impossible : ' + (CLOUD.err || 'réessaie plus tard')); if ($('#oCloudSt')) $('#oCloudSt').textContent = cloudStatus(); };
    bkList().then(L => { const el = $('#oBk'); if (!el) return; if (!L) { el.textContent = 'Indisponible pour l\'instant.'; return; } if (!L.length) { el.textContent = 'Aucune copie pour l\'instant (la première se fait au prochain envoi).'; return; }
      el.innerHTML = L.sort((a, b) => b.t - a.t).map(x => `<div class="row" style="padding:6px 8px"><div class="grow"><b style="font-size:12.5px">Jour ${x.day} · ${(x.funds || 0).toLocaleString('fr-CA')} $ · ${x.sci} 🔬 · ${x.ves} vaisseau(x)</b><div class="muted" style="font-size:11px">${new Date(x.t).toLocaleString('fr-CA')}${x.why && x.why !== 'auto' ? ' · ' + esc(x.why) : ''}</div></div><button data-bk="${x.k}">Restaurer</button></div>`).join('');
      el.querySelectorAll('[data-bk]').forEach(b => b.onclick = () => modal('<h2>Restaurer cette copie ?</h2><p>La partie actuelle sera d\'abord mise de côté dans les copies de secours, puis remplacée.</p>', [{ label: 'Annuler' }, { label: 'Restaurer', cls: 'btn-accent', fn: () => bkRestore(+b.dataset.bk) }])); });
    $('#oCDown').onclick = () => modal('<h2>Reprendre la partie du nuage ?</h2><p>La partie de cet appareil sera remplacée par celle du nuage' + (CLOUD.remote ? ' (jour ' + CLOUD.remote.day + ', ' + new Date(CLOUD.remote.t).toLocaleString('fr-CA') + ')' : '') + '.</p>', [{ label: 'Annuler' }, { label: 'Reprendre', cls: 'btn-accent', fn: () => cloudDownload() }]); }
  $('#oReset').onclick = () => modal('<h2>Tout effacer ?</h2><p>Fonds, science, technologies, astronautes, vaisseaux et fusées enregistrées seront supprimés.</p>', [{ label: 'Annuler' }, { label: 'Effacer', cls: 'btn-danger', fn: () => { G = defaultState(); save(); CLOUD.hold = false; toast('Nouvelle partie.'); show('center'); } }]);
}
function panelHelp() {
  $('#pTitle').textContent = 'Manuel de vol';
  $('#pBody').innerHTML = `<div class="prose">
  <h3>1. Assembler</h3><p>Au hangar, <b>glisse</b> une pièce de la palette vers la fusée : un anneau bleu montre où elle s'insère. Les pièces de pile (capsules, réservoirs, moteurs) s'empilent ; les pièces <b>radiales</b> (boosters, panneaux, antennes, expériences, jambes) se fixent sur le flanc de la pièce visée, en symétrie (bouton ×2 / ×3…). Glisse une pièce de la fusée vers la palette pour la retirer. Touche une pièce pour la sélectionner ; fais pivoter la vue en glissant dans le vide. Une <b>soute scientifique</b> se place dans la pile et loge des instruments débloqués : 0,625 m → 3 petits, 1,25 m → 5 petits ou moyens, 2,5 m → 9 de toutes tailles. Sélectionne-la puis ⚙ pour choisir son contenu. Les <b>modules de recherche</b> font de même pour les expériences habitées. Ses portes s'ouvrent pour mener les expériences (🔬). Le bouton <b>📋</b> ouvre la <b>liste des pièces</b> : touche une ligne pour la sélectionner, ▲ ▼ pour la déplacer, 🗑 pour la retirer, ou passe en <b>sélection multiple</b> pour en retirer plusieurs d'un coup.</p>
  <p><b>Types d'expériences</b> : les instruments sont <b>petits, moyens ou grands</b>. Certains marchent partout (sondes et satellites), d'autres seulement <b>posés</b> (rovers : roches, carottes, météo), d'autres demandent un <b>équipage</b> (physiologie, plantes, cristaux…). Les expériences longues (⏳) se lancent puis livrent leurs données après quelques jours : accélère le temps. Les caméras, radars et spectromètres en orbite basse donnent une valeur pour <b>chaque région survolée</b>.</p>
  <p><b>Énergie et chaleur</b> : réacteurs, foreuses, raffinerie et laboratoire produisent de la chaleur. Sans assez de <b>radiateurs</b>, ils ralentissent (⚡ Systèmes). Au-delà de Rubra, les instruments d'une sonde sans équipage gèlent : ajoute une résistance chauffante, une couverture isolante, des persiennes ou un RTG.</p>
  <p><b>Rovers</b> : au moins deux roues, de l'électricité, puis ⟲ ⟳ une fois posé pour rouler d'une région à l'autre. <b>Ailes</b> : dans l'atmosphère, lève le nez de 10 à 30° pour planer et ralentir la descente. Les <b>tuiles thermiques</b> protègent quelle que soit l'orientation.</p>
  <p><b>Sauvegarde longue durée</b> : ouvert depuis claude.ai, le jeu copie ta partie dans le nuage de ton compte et la retrouve sur un autre appareil. Exporte aussi un fichier de temps en temps (Options › Sauvegarde).</p>
  <p><b>Δv</b> : réserve de vitesse de chaque étage. Il faut environ 3 400 m/s pour l'orbite de Terra, 6 000 m/s pour un aller-retour vers Séléné. <b>TWR</b> : poussée ÷ poids, plus de 1,2 pour décoller.</p>
  <h3>2. Atteindre l'orbite</h3><p>Touche <b>ÉTAGE</b>, monte droit jusqu'à 8 km puis incline progressivement vers la droite (⟳). Vise 45° vers 15 km. Coupe quand l'apoapside atteint 80 km. Près de l'apoapside, SAS <b>PRO</b> et pousse jusqu'à ce que la périapside dépasse 70 km.</p>
  <h3>3. Science</h3><p>Ouvre <b>🔬</b> en vol pour mener les expériences. Chaque situation (au sol, en vol bas, en haute atmosphère, en espace proche ou lointain) et chaque biome donne de nouveaux résultats. Transmets-les par radio (une partie de la valeur) ou rapporte-les sur Terra (valeur complète). Dépense la science au laboratoire R&D.</p>
  <h3>4. Électricité et communications</h3><p>Les sondes ont besoin d'<b>électricité</b> (batteries, panneaux solaires, RTG) et d'une <b>liaison radio</b> avec Terra. L'antenne Écho suffit dans le système Terra–Séléné, mais une planète ou une lune peut bloquer le signal. Pour les mondes lointains, place des <b>satellites relais</b> (Héron, puis Aigle) : le signal rebondit de relais en relais. La carte trace la liaison en vert.</p>
  <h3>5. Survie</h3><p>Chaque astronaute consomme un jour de vivres par jour. Une capsule n'en contient que quelques jours. Pour les longs voyages, ajoute des habitats, des caisses de vivres, un recycleur (−55 %) ou une serre (−80 %), qui consomment de l'électricité. À court de vivres, l'équipage ne survit que 6 heures.</p>
  <p><b>Oxygène 🫧</b> : l'air est compté à part, en jours-personne. Une capsule n'en emporte que 2 à 6 jours. Dès la technologie <b>Survie</b> (10 🔬), le <b>générateur d'oxygène Élektron</b> fabrique l'oxygène d'une personne par électrolyse (0,05 ⚡/s et un peu d'eau) : ajoute des panneaux <b>Pétale</b>. Les cartouches et réservoirs O-20 font des réserves ; l'épurateur Sabatier (−40 %), l'électrolyseur OGS, les algues et la serre prennent le relais pour les stations, et MOXIE extrait l'oxygène de l'atmosphère de Rubra. Sans oxygène, l'équipage tient 30 minutes. En sortie, la combinaison a 6 h d'air (12 h avec la réserve), prélevées dans le vaisseau.</p>
  <p><b>Radiations ☢</b> : hors de l'atmosphère, l'équipage reçoit une dose (0,5 mSv/j en orbite basse, 1,2 près de Séléné, 1,8 entre les planètes, 50 autour de Jovis). Des <b>tempêtes solaires</b> la multiplient par 30 pendant quelques heures loin de Terra : abri anti-radiations, gilets, habitats et serres protègent. Au-delà de 100 mSv, l'astronaute se repose au retour (1 jour par 10 mSv) ; au-delà de 4 Sv, c'est fatal. Le dosimètre prévient 2 h avant une éruption.</p>
  <h3>6. Carte et nœuds de manœuvre</h3><p>Dans la carte 🗺, <b>＋ Nœud</b> place une manœuvre à l'apoapside. Règle la poussée prograde et radiale et le moment : la trajectoire orange montre le résultat, avec les rencontres et périapsides. En vol, SAS <b>NŒUD</b> oriente la fusée et le moteur se coupe tout seul quand la manœuvre est faite. <b>🎯 Cible</b> affiche l'approche minimale d'un corps.</p>
  <h3>7. Vers Séléné et au-delà</h3><p>Séléné : depuis une orbite basse, pousse en prograde quand Séléné est environ 110° devant toi (≈ 880 m/s). Rubra : quitte Terra avec ~1 100 m/s quand Rubra a environ 45° d'avance sur Terra (première fenêtre vers le jour 40). Prévois vivres, électricité et un relais Aigle.</p>
  <h3>8. Sortie extravéhiculaire</h3><p><b>🧑‍🚀</b> fait sortir un astronaute. Les flèches activent le réacteur dorsal (ou font marcher au sol). Au sol : rapport de sortie, échantillon de surface et drapeau. Rapproche-toi du vaisseau pour remonter à bord.</p>
  <h3>9. Caméra et fiches</h3><p>Glisse un doigt pour tourner autour de la fusée, pince pour zoomer, glisse <b>deux doigts</b> pour déplacer la vue. <b>Touche deux fois</b> le vide pour recentrer. <b>Touche une pièce</b> pour ouvrir sa fiche : au hangar (monter, descendre, dupliquer, quantité, soute, retirer) comme en vol (état, contenu, parachute, expériences, EVA, labo, désamarrage). Touche le bandeau des mesures pour afficher apoapside, périapside et temps ; touche la carte d'étage pour voir les étages suivants.</p><p><b>Touche une pièce</b> du vaisseau en vol : elle s'entoure de bleu et sa fiche s'ouvre (caractéristiques, contenu des réservoirs, état du moteur ou du parachute, équipage, soute, laboratoire). Tu peux continuer à tourner la vue pendant que la fiche est ouverte. Touche un autre vaisseau proche pour le cibler ou basculer dessus.</p>
  <h3>10. Parachute d'astronaute</h3><p>Chaque combinaison a un parachute personnel. En chute dans une atmosphère, touche <b>🪂 Parachute</b> pendant la sortie : la descente ralentit à environ 6 m/s. Sans lui, un astronaute meurt au-delà de 18 m/s.</p>
  <h3>11. Construction avancée</h3><p>Les <b>ailerons</b> placés en bas gardent la fusée pointée dans le sens du vol. Les <b>réservoirs latéraux</b> et le <b>moteur Colibri</b> se fixent sur le flanc et alimentent l'étage. La <b>pile à combustible</b> produit de l'électricité avec un peu d'ergol. Le <b>moteur ionique</b> consomme beaucoup d'électricité : associe-le aux panneaux géants. Le <b>laboratoire</b> ajoute 25 % de science avec un équipage. Le bouton <b>↶</b> annule la dernière modification.</p>
  <h3>12. Stations orbitales</h3><p>Une station s'assemble en plusieurs lancements. Mets un <b>port d'amarrage</b> tout en haut (ou tout en bas) de chaque module. En orbite, cible le module avec <b>🎯 Cible</b> (carte) ou <b>⇄</b> : la carte montre l'approche la plus proche. Une fois à quelques centaines de mètres, active le <b>RCS</b> (blocs RCS requis) : les flèches déplacent le vaisseau sans le tourner. Les ports s'amarrent seuls à moins de 1,5 m, face à face, sous 1,2 m/s. Le pastille 🎯 indique la distance des ports et leur alignement. <b>⚡ Systèmes</b> permet de désamarrer ou de transférer l'ergol vers l'étage actif. Modules : cœur de station, habitat, coupole, anneau de gravité, stockage.</p>
  <p><b>Stations en croix</b> : un <b>nœud de jonction</b> se place dans la pile comme n'importe quelle pièce et porte un port d'amarrage sur chaque flanc. Amarre un module, par son port du haut ou du bas, contre un flanc : il devient une <b>branche</b> perpendiculaire. Avec des modules des deux côtés, la station prend une forme de croix. Une branche dont l'extrémité est un port peut encore s'allonger. Plusieurs nœuds sur l'axe donnent des formes en H ou en peigne. <b>⚡ Systèmes</b> permet de détacher une branche.</p>
  <h3>13. Bases planétaires</h3><p>Pose un <b>module de base</b> (4 places) sur une autre planète. Plusieurs modules posés à moins de 120 m avec un <b>câble de liaison</b> forment une base qui partage vivres, électricité et ergol. Une <b>foreuse</b> et une <b>raffinerie ISRU</b> produisent de l'ergol sur place pour refaire le plein ; une <b>serre de surface</b> produit des vivres. Elles ont besoin d'électricité : panneaux, RTG ou pile à combustible. Pour rejoindre un autre module, sors en EVA et monte à bord.</p>
  <h3>14. Carrière</h3><p><b>Installations</b> : chaque bâtiment a 3 niveaux. Le pas de tir limite la masse (18 t puis 140 t), le hangar le nombre de pièces (30 puis 255). La station de suivi débloque les nœuds de manœuvre et la prédiction des rencontres, et renforce le réseau radio au sol. Le centre des astronautes autorise les sorties hors de Terra et les drapeaux. La R&D débloque les technologies chères, le contrôle de mission permet plus de contrats.</p>
  <p><b>Contrats</b> : le Contrôle de mission propose des contrats générés selon ta progression (altitude, orbite, satellite, survol, atterrissage, science, essai de pièce, sauvetage, station, base). Une avance est versée à l'acceptation. La <b>réputation</b> augmente avec les réussites et baisse avec les échecs et les pertes humaines ; elle augmente les récompenses.</p>
  <p><b>Hangar</b> : <b>⚠ Ingénieur</b> signale les problèmes de conception. Le bouton <b>Δv</b> calcule le TWR et le Δv pour la gravité et l'atmosphère de chaque corps.</p>
  <p><b>Laboratoire</b> : avec un laboratoire habité, 🧪 confie les données au labo : il en tire 2,5 fois leur valeur au fil des jours (beaucoup plus vite avec des scientifiques, plusieurs labos ou le labo Hypatie). Chaque appareil identique à bord mène sa propre expérience.</p>
  <p><b>Nouveaux mondes</b> : Minara (seconde lune de Terra, très faible gravité), Cendre (tout près d'Hélios), Thalassa (lune océanique de Jovis avec atmosphère), Éolys (planète naine aux confins).</p>
  <h3>15. Pilote automatique</h3><p>Touche <b>🧭</b> en vol (même sur la rampe) et choisis une destination : orbite d'un astre, atterrissage, atterrissage près d'une base ou d'un drapeau, rendez-vous avec un vaisseau ou un astéroïde. Le pilote calcule l'itinéraire complet : montée et mise en orbite, transfert avec nœuds de manœuvre, attente de la fenêtre de tir, correction en route, capture, descente propulsée ou rentrée sous parachute. Pour un rendez-vous, il s'arrête à moins de 150 m ; avec un port d'amarrage au sommet et des RCS, il s'amarre seul ; avec un grappin au sommet, il agrippe l'astéroïde. Retouche 🧭 pour l'arrêter. Le Δv estimé s'affiche pour chaque destination.</p>
  <h3>16. Astéroïdes</h3><p>Des astéroïdes de classe A à D (100 à 5 000 t) circulent autour de Terra, près de l'orbite de Terra et dans une ceinture entre Rubra et Jovis (☄ dans la station de suivi). Place un <b>grappin</b> au sommet de ta fusée, rejoins l'astéroïde (pilote auto : rendez-vous) et touche-le doucement : il fait alors partie du vaisseau. Avec des <b>foreuses</b> et une <b>raffinerie</b>, son minerai devient de l'ergol ; avec des <b>conteneurs</b>, tu rapportes le minerai sur Terra (1 500 $/t). Pousse-le avec tes moteurs pour le déplacer, et amarre des modules à l'autre bout (ports, nœud de jonction) pour en faire une station. <b>⚡ Systèmes</b> permet de le lâcher. En EVA près d'un astéroïde : échantillon d'astéroïde.</p>
  <h3>17. Réseau Netcom</h3><p>La station de suivi affiche tout le <b>réseau</b> : traits verts = liaison forte, rouges = faible. Le bouton <b>📡</b> ouvre le panneau Netcom : portées, relais, écarts entre satellites, constellation conseillée et couverture (face cachée de Séléné, Minara…). Le <b>Relais Pinson</b> (technologie Réseau Netcom, 20 🔬) est un petit relais bon marché : 3 sur la même orbite, à 120° l'un de l'autre, suffisent. Plus le signal est faible, plus transmettre coûte d'électricité.</p>
  <h3>18. Voyages pour débuter</h3><p>Dans le <b>Contrôle de mission</b>, la liste « Voyages pour débuter » propose 7 vols dans l'ordre (saut suborbital, première orbite de 24 h, constellation Netcom, tour de Séléné, équipage autour de Séléné, face cachée, Minara), chacun avec un modèle à charger d'un geste.</p>
  <h3>19. Laboratoires</h3><p>Dès la technologie <b>Laboratoires</b> (12 🔬), le <b>mini-labo Curio</b> (automatique) et le <b>laboratoire de terrain</b> (1 astronaute) produisent de la science en continu. Le rendement dépend du lieu : ×0,3 au sol de Terra, ×1 en orbite de Terra, ×2 à ×7 sur et autour des autres mondes. Chaque lieu (astre, situation, biome) a un <b>potentiel</b> limité qui se régénère lentement : déplace tes labos pour récolter ailleurs. Les résultats se transmettent (🔬 → Transmettre) ou se rapportent sur Terra. Puis viennent le Laboratoire Mobile, le module Kibo pour les stations et le labo Atlas pour les bases.</p>
  <h3>20. Ressources et commerce</h3><p>Terra est protégée : on extrait ailleurs. Chaque astre a ses ressources (🪨 minerai, 🧊 glace, 🔩 métaux rares, 💨 gaz, ⚛ hélium-3) et chaque biome sa richesse : le <b>scanner Orbis</b> en orbite cartographie tout. Une foreuse remplit les conteneurs présents à bord ; un <b>collecteur</b> aspire le gaz en volant (ou posé) dans l'atmosphère. Les usines transforment : glace → eau et oxygène, minerai → oxygène, minerai → métaux (fonderie), gaz → ergol (Sabatier). Tout ce qui est rapporté sur Terra est vendu : minerai 1 500 $/t, glace 600, gaz 2 500, métaux 9 000, hélium-3 90 000 $/t.</p>
  <h3>22. Relief des astres</h3><p>Chaque astre a maintenant un vrai relief : collines, crêtes, versants rocheux, petits cratères sur les lunes et sur Rubra, cailloux et rochers autour du vaisseau. Le relief compte pour l'atterrissage : une pente moyenne de 5 à 10° est courante, et certains flancs de cratère dépassent 20°. Avant de te poser, regarde le sol et vise une zone plane, avec des jambes d'atterrissage. Les vaisseaux déjà posés dans une ancienne partie ont été recalés sur le nouveau sol.</p><h3>23. Propulsion électrique</h3><p>Nouvel onglet <b>Électrique</b> au hangar. Les moteurs à effet Hall, ioniques et plasma (MPD) brûlent du <b>xénon</b> 🟣 et beaucoup d'électricité : poussée minuscule, mais Isp de 1 800 à 5 000 s. Dans le vide, avec seulement des moteurs électriques allumés, tu peux <b>accélérer le temps jusqu'à ×1 000 pendant la poussée</b> : le SAS garde le cap (prograde pour agrandir l'orbite en spirale). La <b>voile solaire</b> ne consomme rien : sa poussée dépend de la lumière (×4 à mi-chemin d'Hélios, presque rien vers Jovis). Le séparateur de gaz rares tire du xénon des atmosphères étrangères.</p><h3>24. Ergols cryogéniques et hibernation</h3><p>Les réservoirs cryogéniques (orange) contiennent hydrogène et oxygène liquides ❄ : très légers et Isp 445-455 s, mais 1 % s'évapore chaque jour sans <b>cryo-refroidisseur</b> (une couverture isolante divise la perte par deux). L'électrolyseur Hydra fabrique ces ergols à partir de glace. Les <b>modules d'hibernation</b> endorment les passagers (touche le module ou ⚡ Systèmes) : un dormeur consomme 10 % des vivres et de l'oxygène et reçoit moitié moins de radiations, mais il ne peut pas piloter. Le contrôle de stase automatique les réveille à l'arrivée près d'un nouvel astre.</p><h3>25. Coiffes d'interétage</h3><p>Un découpleur habille automatiquement le moteur de l'étage du dessus d'une coiffe (transparente au hangar). Elle part avec l'étage largué et découvre le moteur au moment de la séparation.</p><h3>26. Navball et amarrage</h3><p>La navball est plus grande. <b>Touche-la</b> pour changer de mode : automatique (A), <b>Orbite</b> (apoapside, périapside, temps avant chacune, période), <b>Surface</b> (altitude sol, vitesses verticale et horizontale, temps avant impact, pression dynamique) ou <b>Cible</b>. Touche le panneau de détails pour en voir plus. Marqueurs : ⊕ vert prograde, ⊗ jaune rétrograde, bleu ciel radial, bleu nœud, magenta cible et vitesse relative.</p><p>Avec une cible 🎯, le mode Cible donne la distance, la vitesse relative, la vitesse de rapprochement et l’approche minimale. Sous 400 m s’ajoutent l’écart entre ports, l’alignement, le décalage latéral et la compatibilité des tailles, avec un conseil. Trois SAS apparaissent : <b>CIBLE</b> (pointe vers la cible), <b>ANTI-C</b> et <b>−V REL</b> (pointe contre la vitesse relative pour freiner). Visez moins de 1,2 m/s (0,6 m/s pour un CBM).</p><h3>27. Pièces latérales</h3><p>Les pièces radiales épousent la coque, même sur une capsule conique. Plusieurs groupes sur une même pièce s’étagent : jambes et ailerons en bas, parachutes en haut. Les boosters et réservoirs latéraux ont des pylônes. Dans la fiche d’une pièce radiale, <b>▲ ▼</b> la font glisser le long de sa pièce (puis passer à la voisine) et <b>⟳</b> la fait pivoter de 15°. Le hangar n’affiche que les pièces débloquées.</p><h3>21. Amarrage par taille et contrats de construction</h3><p>Un port ne s'amarre qu'à un port de <b>même taille</b> : Junior 0,625 m (dès 15 🔬), 1,25 m (Commandement), 2,5 m (Amarrage) et le CBM 2,5 m, qui capture jusqu'à 3 m. Les nœuds de jonction prennent la taille de leurs flancs. Le Contrôle de mission propose des contrats pour <b>agrandir une station</b> (labo, habitat, énergie, nœud, serre…), <b>équiper une base</b>, garder un équipage à bord plusieurs jours, ravitailler, extraire des ressources, livrer sur Terra ou produire de la recherche.</p>
  <h3>Clavier</h3><p class="muted">Espace : étage · A/D : rotation · Maj/Ctrl : gaz · Z/X : plein gaz / coupure · T : SAS · M : carte · , et . : temps · I J K L : déplacer la caméra · U / O : avancer / reculer</p></div>`;
}

/* ======================================================================
   HANGAR
   ====================================================================== */
const HU = { design: [], sel: null, cat: 'all', sym: 2, drag: null };
function openHangar() { const d = G.lastDesign || TEMPLATES[0]; loadDesign(d); show('hangar'); camPadShow(false); buildPalette(); hangarRefresh(); }
function loadDesign(d) { if (HU.design && HU.design.length) hSnap(); HU.design = JSON.parse(JSON.stringify(d.parts)); HU.sel = null; $('#hName').value = d.name; }
function buildPalette() {
  const cats = $('#hCats'); cats.innerHTML = '';
  for (const [k, l] of CATS) { if (k !== 'all' && !Object.keys(PARTS).some(id => PARTS[id].cat === k && !PARTS[id].hidden && partUnlocked(id))) { if (HU.cat === k) HU.cat = 'all'; continue; } const b = document.createElement('button'); b.textContent = l; if (HU.cat === k) b.className = 'on'; b.onclick = () => { HU.cat = k; buildPalette(); }; cats.appendChild(b); }
  const eb = document.createElement('button'); eb.className = 'engb'; eb.textContent = '⚠ Ingénieur'; eb.onclick = () => showEngineer(); cats.appendChild(eb);
  const dv = document.createElement('button'); dv.className = 'dvb'; const DVL = ['terra', 'vac', 'selene', 'minara', 'rubra', 'vespera', 'thalassa', 'cendre', 'keron', 'glacia', 'nevee', 'eolys', 'nyx', 'erebe'];
  dv.textContent = 'Δv : ' + (HU.dvBody === 'vac' ? 'vide' : BODIES[HU.dvBody || 'terra'].name); dv.onclick = () => { HU.dvBody = DVL[(DVL.indexOf(HU.dvBody || 'terra') + 1) % DVL.length]; buildPalette(); hangarRefresh(); }; cats.appendChild(dv);
  const sy = document.createElement('button'); sy.className = 'sym'; sy.textContent = 'Symétrie ×' + HU.sym; sy.onclick = () => { const o = [1, 2, 3, 4, 6]; HU.sym = o[(o.indexOf(HU.sym) + 1) % o.length]; buildPalette(); }; cats.appendChild(sy);
  const pal = $('#hPal'); pal.innerHTML = '';
  let nLock = 0; for (const id in PARTS) { const d = PARTS[id]; if (d.hidden || (HU.cat !== 'all' && d.cat !== HU.cat)) continue; const lk = !partUnlocked(id); if (lk) { nLock++; continue; }
    const el = document.createElement('div'); el.className = 'pcard' + (lk ? ' locked' : ''); el.dataset.id = id;
    el.innerHTML = `${d.radial ? '<span class="rd">RADIAL</span>' : ''}<img alt="" src="${GFX.thumb(id)}"><div class="nm">${d.name}</div><div class="pr">${usesFunds() ? d.cost.toLocaleString('fr-CA') + ' $' : ''}</div>`;
    pal.appendChild(el); }
  if (!pal.children.length) pal.innerHTML = '<p class="muted" style="padding:12px;font-size:12.5px">Aucune pièce débloquée dans cette catégorie.</p>';
  if (nLock) { const el = document.createElement('div'); el.className = 'pcard lockinfo'; el.innerHTML = `<div style="font-size:22px">🔒</div><div class="nm">${nLock} pièce${nLock > 1 ? 's' : ''} à débloquer</div><div class="pr">R&amp;D</div>`; el.onclick = () => toast('🔒 ' + nLock + ' pièce(s) de cette catégorie restent à rechercher : centre spatial → R&D.'); pal.appendChild(el); }
}
function hParts() { return mkParts(HU.design); }
function engineerReport(parts, gm, stA, stV) {
  const W = [], has = k => { let f = false; forEachInst(parts, (p, d) => { if (d[k]) f = true; }); return f; }, st = seats({ parts }), probe = probeLevel({ parts }) > 0, dvT = stV.reduce((s, x) => s + x.dv, 0);
  if (!parts.length) return W;
  if (!st && !probe) W.push('⛔ Ni capsule ni sonde : la fusée ne pourra pas être pilotée.');
  if (gm.M > lim('mass')) W.push('🏗 Trop lourde pour le pas de tir (' + gm.M.toFixed(1) + ' t > ' + lim('mass') + ' t) : améliore le pas de tir.');
  if (partCount(HU.design) > lim('parts')) W.push('🏗 Trop de pièces (' + partCount(HU.design) + ' > ' + lim('parts') + ') : améliore le hangar.');
  const sa = stageStats(parts, 1); if (sa[0] && sa[0].eng && sa[0].twr < 1) W.push('🐢 TWR au décollage de Terra ' + sa[0].twr.toFixed(2) + ' : la fusée ne quittera pas le sol.');
  if (sa[0] && !sa[0].eng && parts.length > 1) W.push('🔥 Le premier étage n\'a pas de moteur.');
  if (st && !has('chute')) W.push('☂ Pas de parachute : l\'équipage ne pourra pas se poser sur Terra.');
  if (st && !has('shield') && dvT > 3800) W.push('🔥 Pas de bouclier thermique : une rentrée depuis Séléné ou plus loin sera fatale.');
  if (probe && !st) { let ant = 0; forEachInst(parts, (p, d) => { if (d.ant && !d.probe) ant = Math.max(ant, d.ant); }); if (!ant) W.push('📡 Sonde sans antenne : liaison limitée à ' + fmtD(Math.sqrt(5e3 * dsnPower())) + ' de Terra.'); else if (Math.sqrt(ant * dsnPower()) < 2e8) W.push('📡 Portée radio directe ' + fmtD(Math.sqrt(ant * dsnPower())) + ' : prévois des relais pour aller plus loin.');
    if (!has('solar') && !has('rtg') && !has('fuelCell')) W.push('⚡ Aucune production d\'électricité : la sonde s\'éteindra quand ses batteries seront vides.'); }
  parts.forEach((p, i) => { if (PARTS[p.id].dock && i > 0 && i < parts.length - 1) W.push('🔗 « ' + PARTS[p.id].name + ' » est au milieu de la pile : il ne pourra pas s\'amarrer.'); });
  if (st) { let ls = 0; forEachInst(parts, (p, d) => { if (d.r.LS) ls += d.r.LS * p.n; }); if (ls / st < 3) W.push('🫁 ' + (ls / st).toFixed(1) + ' jours de vivres par personne : suffisant seulement pour un vol court.'); }
  if (st) { let o2 = 0, gen = 0, pw = false; forEachInst(parts, (p, d) => { if (d.r.O2) o2 += d.r.O2 * p.n; if (d.o2Gen) gen += d.o2Gen * p.n; if (d.solar || d.rtg || d.reactor || d.fuelCell) pw = true; });
    if (gen < st && o2 / st < 3) W.push('🫧 ' + (o2 / st).toFixed(1) + ' jours d\'oxygène par personne' + (gen ? ' et un générateur pour ' + gen + ' pers.' : '') + ' : ajoute un générateur Élektron (Survie) ou des cartouches pour un vol de plus d\'un jour.');
    if (gen && !pw) W.push('🫧 Générateur d\'oxygène sans source d\'électricité : ajoute des panneaux (Pétale, SP-1…).'); }
  if (st > G.crew.filter(k => k.status === 'ok').length) W.push('👩‍🚀 ' + st + ' places mais seulement ' + G.crew.filter(k => k.status === 'ok').length + ' astronautes disponibles.');
  { let ht = 0, cl = 4, cm = 1; forEachInst(parts, (p, d) => { if (d.heat) ht += d.heat * p.n; if (d.cool) cl += d.cool * p.n; if (d.coolMul) cm = Math.max(cm, d.coolMul); }); if (ht > cl * cm * 1.02) W.push('🌡 ' + ht.toFixed(0) + ' kW de chaleur pour ' + (cl * cm).toFixed(0) + ' kW évacués : ajoute des radiateurs, sinon les réacteurs tourneront à ' + Math.round(cl * cm / ht * 100) + ' %.'); }
  { let wn = 0; forEachInst(parts, (p, d) => { if (d.wheel) wn += p.n; }); if (wn === 1) W.push('🚙 Une seule roue : il en faut au moins deux pour rouler.'); }
  { let shade = has('shade'), needS = false, crewX = false; forEachInst(parts, (p, d) => { if (d.exp && EXPS[d.exp].needShade) needS = true; if (d.exp && EXPS[d.exp].kind === 'crew') crewX = true; });
    parts.forEach(p => { if (PARTS[p.id].bay) for (const x of bayContents(p.id, p.cfg)) { if (EXPS[x].needShade) needS = true; } });
    if (needS && !shade) W.push('🔭 Instrument infrarouge sans pare-soleil ni cryo-refroidisseur : il ne mesurera rien.'); if (crewX && !st) W.push('👩‍🔬 Expériences habitées sans place pour un équipage.'); }
  if (has('ion') && !has('reactor') && !has('solar') && !has('rtg')) W.push('⚡ Moteur électrique sans source d\'énergie.');
  { let ion = 0, pw = 0; forEachInst(parts, (p, d) => { if (d.ion) ion += d.ion * p.n; if (d.solar) pw += d.solar * p.n; if (d.reactor) pw += d.reactor * p.n; if (d.rtg) pw += d.rtg * p.n; });
    if (ion && pw && pw < ion * 0.5) W.push('⚡ Les moteurs électriques demandent ' + ion + ' ⚡/s pour ' + pw.toFixed(1) + ' ⚡/s produits : ils pousseront par à-coups.'); }
  { const need = new Set(); forEachInst(parts, (p, d) => { if (d.thrust && d.prop && d.prop !== 'none' && !d.propAlt) need.add(d.prop); if (d.propAlt) need.add(d.prop + '|' + d.propAlt); });
    for (const k of need) { const ks = k.split('|'); let c = false; forEachInst(parts, (p, d) => { for (const x of ks) if (d.r[x]) c = true; }); if (!c) W.push(ks[0] === 'XE' ? '🟣 Moteur électrique sans réservoir de xénon.' : '❄ Moteur cryogénique sans réservoir cryogénique (C-25, C-60, C-500).'); } }
  if (has('cryo') && !st) W.push('😴 Caissons d\'hibernation sans astronautes.');
  { let lh = 0, stop = 0; forEachInst(parts, (p, d) => { if (d.r.LH) lh += d.r.LH * p.n; if (d.boilStop) stop += d.boilStop * p.n; }); if (lh > 0 && stop < lh && dvT > 4000) W.push('❄ ' + lh.toFixed(1) + ' t d\'ergols cryogéniques sans assez de cryo-refroidisseurs : 1 % s\'évapore chaque jour.'); }
  if (has('isru') && !has('drill')) W.push('⛏ Raffinerie sans foreuse : elle ne produira rien.');
  if (has('drill') && !has('isru')) { let c = 0; forEachInst(parts, (p, d) => { if (d.r.ORE || d.r.ICE || d.r.MET) c++; }); if (!c) W.push('⛏ Foreuse sans conteneur (minerai, glace ou métaux) ni raffinerie : rien ne sera stocké.'); }
  if (has('scoop')) { let c = 0; forEachInst(parts, (p, d) => { if (d.r.GAS || d.r.HE3) c++; }); if (!c) W.push('💨 Collecteur sans réservoir de gaz ou d\'hélium-3.'); }
  { const ins = new Set(); forEachInst(parts, (p, d) => { if (d.conv) for (const k in d.conv.in) ins.add(k); }); for (const k of ins) { let c = 0; forEachInst(parts, (p, d) => { if (d.r[k]) c++; }); if (!c) W.push('🏭 Transformateur sans réserve de ' + RES_INFO[k].name.toLowerCase() + ' à bord.'); } }
  if (has('lab') && !st && !has('solar') && !has('rtg')) { let auto = false; forEachInst(parts, (p, d) => { if (d.lab && d.lab.auto) auto = true; }); if (!auto) W.push('🧪 Laboratoire sans place pour un équipage : il ne produira rien.'); }
  { const sz = new Set(); parts.forEach((p, i) => { if (PARTS[p.id].dock && (i === 0 || i === parts.length - 1)) sz.add(PARTS[p.id].w); }); if (sz.size > 1) W.push('🔗 Ports de tailles différentes aux deux bouts : chacun ne s\'amarre qu\'à un port de sa taille.'); }
  return W;
}
function showEngineer() { const W = HU.eng || []; sheet('🛠 Rapport d\'ingénieur', W.length ? W.map(w => `<div class="eng">${w}</div>`).join('') : '<p>Aucun problème détecté. Bon vol !</p>'); }
function hSnap() { HU.hist = HU.hist || []; const j = JSON.stringify(HU.design); if (HU.hist[HU.hist.length - 1] === j) return; HU.hist.push(j); if (HU.hist.length > 40) HU.hist.shift(); }
$('#hUndo').onclick = () => { if (!HU.hist || !HU.hist.length) { toast('Rien à annuler.'); return; } HU.design = JSON.parse(HU.hist.pop()); HU.sel = null; Snd.clack(); hangarRefresh(); };
function hangarRefresh() {
  const parts = hParts(), gm = geom(parts), DB = BODIES[HU.dvBody || 'terra'], pfB = HU.dvBody === 'vac' ? 0 : DB && DB.atmo ? Math.min(1, DB.rho0 / Math.max(DB.rho0, 1)) : 0, gB = HU.dvBody === 'vac' ? G0 : DB.mu / (DB.R * DB.R);
  const stA = stageStats(parts, pfB).map(x => Object.assign(x, { twr: x.twr * G0 / gB })), stV = stageStats(parts, 0);
  GFX.hangarSetRocket(parts, HU.sel ? HU.sel.i : -1, HU.sel ? HU.sel.j : undefined);
  const cost = designCost(HU.design), st = seats({ parts }), dvT = stV.reduce((s, x) => s + x.dv, 0);
  let ec = 0, ls = 0; forEachInst(parts, (p, d) => { if (d.r.EC) ec += d.r.EC * p.n; if (d.r.LS) ls += d.r.LS * p.n; });
  $('#hStats').innerHTML = `<div class="chip"><span class="label">Coût</span><b>${usesFunds() ? cost.toLocaleString('fr-CA') + ' $' : '—'}</b></div><div class="chip"><span class="label">Masse · pièces</span><b style="${gm.M > lim('mass') || partCount(HU.design) > lim('parts') ? 'color:var(--bad)' : ''}">${gm.M.toFixed(1)}${isFinite(lim('mass')) ? '/' + lim('mass') : ''} t · ${partCount(HU.design)}${isFinite(lim('parts')) ? '/' + lim('parts') : ''}</b></div>
    <div class="chip"><span class="label">Δv (vide)</span><b>${dvT.toFixed(0)} m/s</b></div><div class="chip"><span class="label">${st ? 'Équipage · vivres' : 'Électricité'}</span><b>${st ? st + ' · ' + (ls / st).toFixed(0) + ' j' : ec.toFixed(0) + ' ⚡'}</b></div>`;
  const secs = sectionsOf(parts); let h = '';
  for (let k = 0; k < secs.length; k++) { const a = stA[k], v = stV[k];
    if (!a.eng) { if (k === secs.length - 1 && secs.length > 1) continue; if (k < secs.length - 1) { h += `<div class="stg alt"><div class="n">Étage ${k + 1}</div><span class="muted">Séparation</span></div>`; continue; } h += `<div class="stg bad"><div class="n">Étage ${k + 1}</div>Aucun moteur</div>`; continue; }
    h += `<div class="stg${k === 0 && a.twr < 1 ? ' bad' : ''}"><div class="n">Étage ${k + 1}</div>Δv ${v.dv.toFixed(0)} m/s<br>TWR ${(k === 0 ? a.twr : v.twr).toFixed(2)}${k === 0 ? (HU.dvBody === 'vac' ? ' (vide)' : ' (' + (DB ? DB.name : 'Terra') + ')') : ' (vide)'}</div>`; }
  $('#hStages').innerHTML = h; $('#hHint').classList.toggle('hidden', HU.design.length > 2 || RT.camPad);
  HU.eng = engineerReport(parts, gm, stA, stV); const eb = $('#hCats .engb'); if (eb) { eb.textContent = HU.eng.length ? '⚠ Ingénieur · ' + HU.eng.length : '✓ Ingénieur'; eb.classList.toggle('warn', HU.eng.length > 0); }
  const sel = $('#hSel'), S = HU.sel;
  if (S && HU.design[S.i] && (S.j === undefined || (HU.design[S.i].rad || [])[S.j])) {
    const g = S.j === undefined ? HU.design[S.i] : HU.design[S.i].rad[S.j], d = PARTS[g.id], n = g.n || 1;
    const spec = partSpec(g, d, n);
    sel.innerHTML = `<div class="info"><b>${d.name}${n > 1 ? ' ×' + n : ''}</b><div class="muted">${spec}</div></div>` + (S.j === undefined ? `<button id="sUp" aria-label="Monter">▲</button><button id="sDn" aria-label="Descendre">▼</button><button id="sDup" aria-label="Dupliquer">⧉</button>` : `<button id="sUp" aria-label="Monter">▲</button><button id="sDn" aria-label="Descendre">▼</button><button id="sRot" aria-label="Pivoter">⟳</button><button id="sSm" aria-label="Moins">−</button><button id="sSp" aria-label="Plus">＋</button>`) + (S.j === undefined && d.bay ? '<button id="sCfg" aria-label="Contenu de la soute">⚙</button>' : '') + `<button id="sDel" class="btn-danger" aria-label="Retirer">🗑</button><button class="sList" aria-label="Liste des pièces">📋</button>`;
    const D = HU.design; $$('#hSel button:not(.sList)').forEach(b => b.addEventListener('pointerdown', hSnap));
    if (S.j === undefined) { $('#sUp').onclick = () => { if (S.i > 0) { [D[S.i - 1], D[S.i]] = [D[S.i], D[S.i - 1]]; S.i--; hangarRefresh(); } }; $('#sDn').onclick = () => { if (S.i < D.length - 1) { [D[S.i + 1], D[S.i]] = [D[S.i], D[S.i + 1]]; S.i++; hangarRefresh(); } }; $('#sDup').onclick = () => { D.splice(S.i + 1, 0, JSON.parse(JSON.stringify(D[S.i]))); S.i++; hangarRefresh(); }; }
    else { $('#sUp').onclick = () => hSlide(S, -1); $('#sDn').onclick = () => hSlide(S, 1); $('#sRot') && ($('#sRot').onclick = () => { const gg = D[S.i].rad[S.j]; gg.a = ((gg.a || 0) + Math.PI / 12) % (TAU / (gg.n || 1)); if (gg.a < 1e-3) delete gg.a; hangarRefresh(); }); const o = [1, 2, 3, 4, 6, 8]; $('#sSm').onclick = () => { const i = o.indexOf(g.n); g.n = o[Math.max(0, i - 1)]; hangarRefresh(); }; $('#sSp').onclick = () => { const i = o.indexOf(g.n); g.n = o[Math.min(o.length - 1, i + 1)]; hangarRefresh(); }; }
    $('#sDel').onclick = () => hDelete([S]); const cf = $('#sCfg'); if (cf) cf.onclick = () => bayConfig(S.i);
  } else { HU.sel = null; sel.innerHTML = `<div class="info muted">${HU.design.length ? 'Touche une pièce pour la modifier, ou choisis-la dans la liste 📋.' : 'Glisse une capsule ou une sonde depuis la palette pour commencer.'}</div>` + (HU.design.length ? '<button class="sList">📋 Pièces</button>' : ''); }
  const lb = $('#hSel .sList'); if (lb) lb.onclick = () => openPartList();
  if (RT.sheet === 'parts') renderPartList();
  if (RT.sheet === 'hpart') { if (HU.sel) hPartSheet(); else closeSheet(); }
}
/* Fiche d'une pièce au hangar : touche une pièce de la fusée pour l'ouvrir. */
function hPartSheet() {
  const S = HU.sel; if (!S || !HU.design[S.i]) return; const stack = S.j === undefined, g = stack ? HU.design[S.i] : (HU.design[S.i].rad || [])[S.j]; if (!g) return;
  const d = PARTS[g.id], n = g.n || 1, cost = (d.cost || 0) * n;
  let h = `<div style="display:flex;gap:12px;align-items:center"><img alt="" src="${GFX.thumb(g.id)}" style="width:64px;height:64px;flex:none"><div class="grow"><div class="muted" style="font-size:12.5px">${d.desc || ''}</div><div class="mono" style="font-size:11px;margin-top:4px;color:var(--cyan)">${partSpec(g, d, n)}</div></div></div>`;
  h += `<div class="muted" style="font-size:11.5px;margin:8px 0 2px">${stack ? 'Pile · position ' + (S.i + 1) + ' / ' + HU.design.length : 'Montage radial ×' + n + ' sur ' + PARTS[HU.design[S.i].id].name}${usesFunds() ? ' · ' + cost.toLocaleString('fr-CA') + ' $' : ''} · ${((d.m || 0) * n).toFixed(2)} t</div>`;
  if (d.bay) { const B = bayContents(g.id, g.cfg); h += '<div class="sec">Soute</div>' + (B.length ? B.map(x => `<div class="row" style="padding:5px 8px"><div class="grow" style="font-size:12.5px">${EXPS[x] ? EXPS[x].name : x}</div></div>`).join('') : '<p class="muted">Vide.</p>'); }
  const b = [`<button data-ha="sUp">▲ Monter</button>`, `<button data-ha="sDn">▼ Descendre</button>`]; if (!stack) b.push(`<button data-ha="sRot">⟳ Pivoter 15°</button>`);
  if (stack) b.push(`<button data-ha="sDup">⧉ Dupliquer</button>`); else b.push(`<button data-ha="sSm">− Moins</button>`, `<button data-ha="sSp">＋ Plus</button>`);
  if (stack && d.bay) b.push(`<button data-ha="sCfg" class="btn-cyan">⚙ Contenu de la soute</button>`);
  b.push(`<button data-ha="sDel" class="btn-danger">🗑 Retirer</button>`);
  h += `<div class="pfa">${b.join('')}</div><p class="muted" style="font-size:11px;margin:10px 0 0">Touche une autre pièce pour changer · glisse une pièce pour la déplacer · glisse le fond pour tourner.</p>`;
  const title = d.name + (n > 1 ? ' ×' + n : ''), wire = B => B.querySelectorAll('[data-ha]').forEach(e => e.onclick = () => { const t = $('#' + e.dataset.ha); if (!t) return; if (e.dataset.ha === 'sCfg') RT.sheet = 'bay'; else hSnap(); t.onclick(); });
  if (RT.sheet === 'hpart' && !$('#sheet').classList.contains('hidden')) { $('#sheetT').textContent = title; const B = $('#sheetB'), sc = B.scrollTop; B.innerHTML = h; B.scrollTop = sc; wire(B); return; }
  RT.sheet = 'hpart'; sheet(title, h, wire); $('#sheet').classList.add('pl'); }
/* ---- Liste des pièces : sélection, déplacement, suppression ---- */
function bayConfig(i) {
  const e = HU.design[i], d = PARTS[e.id], F = bayFits(e.id);
  const render = () => { const cur = bayContents(e.id, e.cfg);
    let h = `<p class="muted" style="font-size:12px">${d.bay.cap} emplacements · instruments ${['petits', 'petits et moyens', 'de toutes tailles'][d.bay.sz]}${d.bay.kind === 'crew' ? ' (expériences habitées)' : ''}. Coche ceux à embarquer.</p>`;
    if (!F.length) h += '<p>Aucun instrument compatible débloqué. Recherche-les en R&D.</p>';
    for (const x of F) { const on = cur.includes(x), E = EXPS[x], pd = PARTS[EXP_PART[x]];
      h += `<div class="prow${on ? ' on' : ''}" data-x="${x}"><div class="check ${on ? 'on' : ''}">${on ? '✓' : ''}</div><img alt="" src="${GFX.thumb(pd.id)}"><div class="grow"><b>${pd.name}</b><div class="muted">${E.name} · ${['petit', 'moyen', 'grand'][E.sz]} · ${E.base} 🔬 de base${E.dur ? ' · ' + E.dur + ' j' : ''}</div></div></div>`; }
    h += '<div style="display:flex;gap:8px;margin-top:8px"><button id="cfAuto">Remplissage auto</button></div>';
    sheet('⚙ ' + d.name + ' · ' + cur.length + '/' + d.bay.cap, h, B => {
      B.querySelectorAll('.prow').forEach(r => r.onclick = () => { hSnap(); const c = bayContents(e.id, e.cfg), x = r.dataset.x; if (c.includes(x)) e.cfg = c.filter(y => y !== x); else { if (c.length >= d.bay.cap) { toast('Soute pleine : décoche un instrument.'); return; } e.cfg = c.concat(x); } hangarRefresh(); render(); });
      B.querySelector('#cfAuto').onclick = () => { hSnap(); delete e.cfg; hangarRefresh(); render(); }; }); };
  render();
}
function hKey(s) { return s.j === undefined ? String(s.i) : s.i + '.' + s.j; }
/* Pièce radiale : la faire glisser le long de sa pièce porteuse, puis passer à la pièce voisine. */
function hSlide(S, dir) {
  const g = HU.design[S.i] && HU.design[S.i].rad && HU.design[S.i].rad[S.j]; if (!g) return; const ny = Math.round(((g.y || 0) - dir * 0.15) * 100) / 100;
  if (Math.abs(ny) > 0.5) { delete g.y; hMove(S, dir); return; } hSnap(); if (Math.abs(ny) < 1e-3) delete g.y; else g.y = ny; Snd.clack(); hangarRefresh(); }
function hMove(S, dir) {
  const D = HU.design; hSnap();
  if (S.j === undefined) { const k = S.i + dir; if (k < 0 || k >= D.length) return; [D[k], D[S.i]] = [D[S.i], D[k]]; HU.sel = { i: k }; }
  else { const k = S.i + dir; if (k < 0 || k >= D.length) { toast('Aucune pièce de pile ' + (dir < 0 ? 'au-dessus.' : 'en dessous.')); return; } const g = D[S.i].rad.splice(S.j, 1)[0]; (D[k].rad = D[k].rad || []).push(g); HU.sel = { i: k, j: D[k].rad.length - 1 }; }
  Snd.clack(); hangarRefresh();
}
function hDelete(list) {
  const D = HU.design; if (!list.length) return; hSnap();
  const rad = list.filter(s => s.j !== undefined).sort((a, b) => b.j - a.j), stk = list.filter(s => s.j === undefined).map(s => s.i).sort((a, b) => b - a);
  for (const s of rad) if (D[s.i] && D[s.i].rad) D[s.i].rad.splice(s.j, 1);
  for (const i of stk) D.splice(i, 1);
  HU.sel = null; HU.multi = null; Snd.clack(); hangarRefresh(); toast('🗑 ' + list.length + ' élément' + (list.length > 1 ? 's retirés.' : ' retiré.'));
}
function partSpec(g, d, n) {
  let spec = `${(d.m * n).toFixed(3).replace(/\.?0+$/, '')} t`; if (d.thrust) spec += ` · ${d.thrust * n} kN · Isp ${d.ispA}/${d.ispV} s`; for (const k in d.r) spec += ` · ${d.r[k] * n} ${({ LF: 't ergol', SF: 't poudre', EC: '⚡', LS: 'j vivres', O2: 'j O₂', ORE: 't minerai', ICE: 't glace', MET: 't métaux', GAS: 't gaz', HE3: 't hélium-3', XE: 't xénon', LH: 't cryo', SC: 't ergol' })[k]}`; if (d.lab) spec += ` · labo ${d.lab.rate} 🔬/j${d.lab.auto ? ' auto' : ''}`; if (d.dock) spec += ` · port ${String(d.w).replace('.', ',')} m`; if (d.drill) spec += ` · foreuse ×${d.drill}`; if (d.conv) spec += ' · ' + Object.keys(d.conv.in).join('+') + ' → ' + Object.keys(d.conv.out).join('+'); if (d.o2Gen) spec += ` · O₂ pour ${d.o2Gen * n} pers.`; if (d.radShield) spec += ` · blindage ${Math.round(d.radShield * 100)} %`; if (d.relay) spec += ' · relais';
    if (d.crew) spec += ` · ${d.crew} place(s)`; if (d.bay) { const L = bayContents(g.id, g.cfg); spec += ` · ${L.length}/${d.bay.cap} ${d.bay.kind === 'crew' ? 'expériences habitées' : 'instruments'}` + (L.length ? ' · ⚙ pour choisir' : ' (débloque-les en R&D)'); }
    if (d.ion) spec += ` · ${d.ion * n} ⚡/s`; if (d.prop === 'XE') spec += ' · xénon'; if (d.prop === 'LH') spec += ' · cryogénique'; if (d.sail) spec = `${(d.m * n).toFixed(2)} t · voile ${d.sail} m · ${d.thrust} kN près de Terra · sans carburant`; if (d.cryo) spec += ` · ${d.cryo} caisson(s) de stase`; if (d.boilStop) spec += ` · refroidit ${d.boilStop} t d'ergols cryo`;
    if (d.reactor) spec += ` · ${d.reactor} ⚡/s`; if (d.heat) spec += ` · chaleur ${d.heat} kW`; if (d.cool) spec += ` · évacue ${d.cool * n} kW`; if (d.wheel) spec += ` · ${d.wheel} m/s`; if (d.wing) spec += ` · aile ${d.wing * n} m²`;
    if (d.exp) { const E = EXPS[d.exp]; spec += ' · ' + ['petit', 'moyen', 'grand'][E.sz] + ' instrument' + (E.kind === 'crew' ? ' habité' : E.kind === 'rover' ? ' de surface' : '') + (E.dur ? ', ' + E.dur + ' j' : ''); } if (d.ant) spec += ` · antenne ${fmtD(Math.sqrt(d.ant * dsnPower()))}`; if (d.solar) spec += ` · ${d.solar * n} ⚡/s`;
  return spec; }
function openPartList() { RT.sheet = 'parts'; sheet('📋 Pièces de la fusée', '<div id="plist"></div>'); $('#sheet').classList.add('pl'); renderPartList(); }
function renderPartList() {
  const box = $('#plist'); if (!box) return; const D = HU.design, M = HU.multi, S = HU.sel;
  if (!D.length) { box.innerHTML = '<p class="muted">La fusée est vide. Glisse une pièce depuis la palette.</p>'; return; }
  const row = (s, g, lvl) => { const d = PARTS[g.id], k = hKey(s), on = M ? M.has(k) : S && hKey(S) === k;
    const btns = M ? '' : s.j === undefined
      ? `<button data-a="up" aria-label="Monter">▲</button><button data-a="dn" aria-label="Descendre">▼</button><button data-a="del" class="btn-danger" aria-label="Retirer">🗑</button>`
      : `<button data-a="up" aria-label="Vers la pièce du dessus">▲</button><button data-a="dn" aria-label="Vers la pièce du dessous">▼</button><button data-a="del" class="btn-danger" aria-label="Retirer">🗑</button>`;
    return `<div class="prow${lvl ? ' rad' : ''}${on ? ' on' : ''}" data-k="${k}">${M ? `<div class="check ${on ? 'on' : ''}">${on ? '✓' : ''}</div>` : ''}<img alt="" src="${GFX.thumb(g.id)}"><div class="grow"><b>${d.name}${g.n > 1 ? ' ×' + g.n : ''}</b><div class="muted">${lvl ? 'radial · sur ' + PARTS[D[s.i].id].name : (s.i + 1) + ' / ' + D.length}</div></div>${btns}</div>`; };
  let h = `<div class="plbar"><button id="plMulti" class="${M ? 'on' : ''}">${M ? '✓ Sélection multiple' : '☐ Sélection multiple'}</button>${M ? `<button id="plAll">Tout</button><button id="plDel" class="btn-danger" ${M.size ? '' : 'disabled'}>🗑 Retirer (${M.size})</button>` : ''}</div>`;
  h += '<p class="muted" style="font-size:12px;margin:4px 0 8px">Du haut vers le bas. Touche une ligne pour sélectionner la pièce dans la vue 3D. ▲ ▼ déplacent une pièce de pile ; pour une pièce radiale, ils la font passer sur la pièce du dessus ou du dessous.</p>';
  D.forEach((e, i) => { h += row({ i }, e, 0); (e.rad || []).forEach((g, j) => { h += row({ i, j }, g, 1); }); });
  box.innerHTML = h;
  $('#plMulti').onclick = () => { HU.multi = M ? null : new Set(); renderPartList(); };
  if (M) { $('#plAll').onclick = () => { D.forEach((e, i) => { M.add(String(i)); (e.rad || []).forEach((g, j) => M.add(i + '.' + j)); }); renderPartList(); };
    $('#plDel').onclick = () => { const L = [...M].map(k => { const [i, j] = k.split('.'); return j === undefined ? { i: +i } : { i: +i, j: +j }; }).filter(s => s.j === undefined || !M.has(String(s.i))); hDelete(L); }; }
  box.querySelectorAll('.prow').forEach(r => { const [i, j] = r.dataset.k.split('.'), s = j === undefined ? { i: +i } : { i: +i, j: +j };
    r.onclick = e => { const a = e.target.closest('button'); if (a) { e.stopPropagation(); if (a.dataset.a === 'up') hMove(s, -1); else if (a.dataset.a === 'dn') hMove(s, 1); else hDelete([s]); return; }
      if (M) { const k = r.dataset.k; if (M.has(k)) M.delete(k); else M.add(k); renderPartList(); return; }
      HU.sel = S && hKey(S) === r.dataset.k ? null : s; hangarRefresh(); }; });
  const cur = box.querySelector('.prow.on'); if (cur && !M) cur.scrollIntoView({ block: 'nearest' });
}
function addPart(id, target) {
  const d = PARTS[id]; if (partUnlocked(id)) hSnap(); if (!partUnlocked(id)) { toast('🔒 ' + d.name + ' : à débloquer en R&D (' + TECH.find(t => t.id === PART_TECH[id]).name + ').'); return; }
  if (d.radial) { if (!HU.design.length) { toast('Une pièce radiale se fixe sur une pièce de la pile.'); return; } const i = target && target.rad != null ? target.rad : (HU.sel ? HU.sel.i : HU.design.length - 1); const n = d.legs ? Math.max(3, HU.sym) : HU.sym;
    (HU.design[i].rad = HU.design[i].rad || []).push({ id, n }); HU.sel = { i, j: HU.design[i].rad.length - 1 }; }
  else { const at = target && target.stack != null ? target.stack : (HU.sel ? HU.sel.i + 1 : HU.design.length); HU.design.splice(at, 0, { id, rad: [] }); HU.sel = { i: at }; }
  Snd.clack(); hangarRefresh();
}
function dropTarget(x, y, radial) {
  const hb = $('#hBottom').getBoundingClientRect(); if (y > hb.top) return { trash: true };
  const B = GFX.hangarBounds(); if (!B) return radial ? null : { stack: 0, y: 0 };
  if (radial) { let best = -1, bd = 1e9; for (let i = 0; i < B.ys.length - 1; i++) { const a = B.ys[i], b = B.ys[i + 1], dd = y >= a && y <= b ? 0 : Math.min(Math.abs(y - a), Math.abs(y - b)); if (dd < bd) { bd = dd; best = i; } } return bd < 90 ? { rad: best } : null; }
  let best = 0, bd = 1e9; for (let i = 0; i < B.ys.length; i++) { const dd = Math.abs(y - B.ys[i]); if (dd < bd) { bd = dd; best = i; } } return { stack: best };
}
function startDrag(d, e) {
  d.started = true; const id = d.kind === 'new' ? d.id : d.kind === 'stack' ? HU.design[d.i].id : HU.design[d.i].rad[d.j].id; d.pid = id;
  const g = $('#ghost'); g.classList.remove('hidden', 'del'); g.querySelector('img').src = GFX.thumb(id); g.querySelector('span').textContent = PARTS[id].name;
}
function moveDrag(d, e) {
  const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
  const t = dropTarget(e.clientX, e.clientY, PARTS[d.pid].radial); d.target = t;
  const del = t && t.trash && d.kind !== 'new'; g.classList.toggle('del', del); $('#hBottom').classList.toggle('trash', del); g.querySelector('span').textContent = del ? 'Retirer ' + PARTS[d.pid].name : PARTS[d.pid].name;
  if (t && t.stack != null) GFX.hangarMarker(t.stack, true); else GFX.hangarMarker(0, false);
  if (t && t.rad != null) { HU.hoverRad = t.rad; } else HU.hoverRad = null;
}
function endDrag(d) {
  $('#ghost').classList.add('hidden'); $('#hBottom').classList.remove('trash'); GFX.hangarMarker(0, false); const t = d.target;
  if (d.kind === 'new') { if (t && !t.trash) addPart(d.id, t); return; }
  if (!t) return; const D = HU.design; hSnap();
  if (d.kind === 'stack') { const item = D[d.i]; if (t.trash) { D.splice(d.i, 1); HU.sel = null; Snd.clack(); hangarRefresh(); return; } if (t.stack == null) return; D.splice(d.i, 1); const at = t.stack > d.i ? t.stack - 1 : t.stack; D.splice(at, 0, item); HU.sel = { i: at }; }
  else { const item = D[d.i].rad[d.j]; D[d.i].rad.splice(d.j, 1); if (t.trash) { HU.sel = null; Snd.clack(); hangarRefresh(); return; } if (t.rad == null) { D[d.i].rad.splice(d.j, 0, item); return; } (D[t.rad].rad = D[t.rad].rad || []).push(item); HU.sel = { i: t.rad, j: D[t.rad].rad.length - 1 }; }
  Snd.clack(); hangarRefresh();
}
$('#hPal').addEventListener('pointerdown', e => { const c = e.target.closest('.pcard'); if (!c || !c.dataset.id) return; HU.drag = { kind: 'new', id: c.dataset.id, x0: e.clientX, y0: e.clientY, started: false }; });
addEventListener('pointermove', e => { const d = HU.drag; if (!d || screen !== 'hangar') return; const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
  if (!d.started) { if (d.kind === 'new') { if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.2) { HU.drag = null; return; } if (Math.abs(dy) > 14) startDrag(d, e); } else if (Math.hypot(dx, dy) > 10) startDrag(d, e); }
  if (d.started) { e.preventDefault(); moveDrag(d, e); } }, { passive: false });
addEventListener('pointerup', e => { const d = HU.drag; if (!d || screen !== 'hangar') return; HU.drag = null;
  if (d.started) endDrag(d); else if (d.kind === 'new') addPart(d.id, null); else { const same = HU.sel && HU.sel.i === d.i && HU.sel.j === d.j; HU.sel = same ? null : { i: d.i, j: d.j }; if (HU.sel && RT.sheet !== 'parts') RT.sheet = 'hpart'; hangarRefresh(); if (HU.sel && RT.sheet === 'hpart') hPartSheet(); } });
addEventListener('pointercancel', () => { const d = HU.drag; if (d && d.started) { $('#ghost').classList.add('hidden'); GFX.hangarMarker(0, false); $('#hBottom').classList.remove('trash'); } HU.drag = null; });
$('#hBack').onclick = () => { if (RT.sheet === 'parts' || RT.sheet === 'hpart') closeSheet(); G.lastDesign = { name: $('#hName').value, parts: JSON.parse(JSON.stringify(HU.design)) }; save(); show('center'); };
$('#hNew').onclick = () => { hSnap(); HU.design = []; HU.sel = null; $('#hName').value = 'Nouvelle fusée'; hangarRefresh(); };
$('#hSave').onclick = () => { const n = $('#hName').value.trim() || 'Sans nom'; G.designs[n] = JSON.parse(JSON.stringify(HU.design)); G.lastDesign = { name: n, parts: G.designs[n] }; save(); toast('💾 « ' + esc(n) + ' » enregistrée.'); };
$('#hLoad').onclick = () => {
  let h = '<h2>Charger une fusée</h2><h3>Modèles de l\'agence</h3>';
  TEMPLATES.forEach((t, i) => { const lk = t.parts.some(e => !partUnlocked(e.id) || (e.rad || []).some(g => !partUnlocked(g.id)));
    h += `<div class="row"><div class="grow"><b>${t.name}</b><div class="muted" style="font-size:12px">${t.note}</div></div>${lk ? '<span class="tag">🔒 Technologies requises</span>' : `<button data-t="${i}">Charger</button>`}</div>`; });
  const names = Object.keys(G.designs);
  h += '<h3>Mes fusées</h3>' + (names.length ? names.map(n => `<div class="row"><div class="grow"><b>${esc(n)}</b><div class="muted" style="font-size:12px">${G.designs[n].length} pièces</div></div><button data-d="${encodeURIComponent(n)}">Charger</button><button data-x="${encodeURIComponent(n)}" class="btn-danger" aria-label="Supprimer">🗑</button></div>`).join('') : '<p class="muted">Aucune fusée enregistrée. Utilise 💾 pour sauvegarder.</p>');
  modal(h, [{ label: 'Fermer' }], { onOpen: b => {
    b.querySelectorAll('[data-t]').forEach(e => e.onclick = () => { loadDesign(TEMPLATES[+e.dataset.t]); closeModal(); hangarRefresh(); });
    b.querySelectorAll('[data-d]').forEach(e => e.onclick = () => { const n = decodeURIComponent(e.dataset.d); loadDesign({ name: n, parts: G.designs[n] }); closeModal(); hangarRefresh(); });
    b.querySelectorAll('[data-x]').forEach(e => e.onclick = () => { delete G.designs[decodeURIComponent(e.dataset.x)]; save(); closeModal(); $('#hLoad').onclick(); }); } });
};
$('#hLaunch').onclick = () => {
  const D = HU.design; if (!D.length) { toast('Ajoute des pièces avant de lancer.'); return; }
  if (D.some(e => !partUnlocked(e.id) || (e.rad || []).some(g => !partUnlocked(g.id)))) { toast('Cette fusée contient des pièces verrouillées.'); return; }
  const parts = hParts(), st = seats({ parts }), probe = probeLevel({ parts }) > 0;
  if (!st && !probe) { toast('Il faut une capsule ou une sonde pour piloter.'); return; }
  { const gmL = geom(parts); if (gmL.M > lim('mass')) { toast('🏗 ' + gmL.M.toFixed(1) + ' t : le pas de tir accepte ' + lim('mass') + ' t au maximum. Améliore-le dans Installations.'); return; } if (partCount(D) > lim('parts')) { toast('🏗 ' + partCount(D) + ' pièces : le hangar en accepte ' + lim('parts') + '. Améliore-le dans Installations.'); return; } }
  const cost = window.FLT49 ? FLT49.netCost(D) : designCost(D); if (usesFunds() && G.funds < cost) { toast('Fonds insuffisants : il faut ' + cost.toLocaleString('fr-CA') + ' $.'); return; }
  const occ = U().vessels.find(v => v.body === 'terra' && v.landed && v.kind !== 'flag' && Math.abs(angDiff(Math.atan2(v.y, v.x), PAD_TH)) * BODIES.terra.R < 150);
  if (occ) { modal(`<h2>Rampe occupée</h2><p>« ${esc(occ.name)} » est encore sur la rampe de lancement.</p>`, [{ label: 'Annuler' }, { label: 'Récupérer et lancer', cls: 'btn-accent', fn: () => { recoverVessel(occ); $('#hLaunch').onclick(); } }]); return; }
  const name = $('#hName').value.trim() || 'Fusée';
  if (!st) { doLaunch(D, name, [], cost); return; }
  const avail = G.crew.filter(k => k.status === 'ok'), chosen = new Set(avail.slice(0, st).map(k => k.id));
  const render = b => { b.querySelector('#crewList').innerHTML = avail.map(k => `<div class="row" data-k="${k.id}" style="cursor:pointer"><div class="check ${chosen.has(k.id) ? 'on' : ''}">${chosen.has(k.id) ? '✓' : ''}</div>${avatar(k, 40)}<div class="grow"><b>${esc(k.name)}</b><div class="muted" style="font-size:12px">${ROLES[k.role]} · <span class="stars">${'★'.repeat(stars(k.xp))}</span> ${k.xp} XP</div></div></div>`).join('') || '<p>Aucun astronaute disponible.</p>';
    b.querySelectorAll('[data-k]').forEach(e => e.onclick = () => { const id = +e.dataset.k; if (chosen.has(id)) chosen.delete(id); else if (chosen.size < st) chosen.add(id); render(b); }); };
  modal(`<h2>Équipage</h2><p class="muted">${st} place(s) · coût ${usesFunds() ? cost.toLocaleString('fr-CA') + ' $' : 'gratuit'}.</p><div id="crewList"></div>`,
    [{ label: 'Annuler' }, { label: '🚀 Vers la rampe', cls: 'btn-accent', fn: () => { if (!chosen.size && !probe) { toast('Une capsule sans équipage ne peut pas être pilotée.'); return; } doLaunch(D, name, [...chosen], cost); } }], { onOpen: render });
};
function doLaunch(D, name, crew, cost) { launchVessel(JSON.parse(JSON.stringify(D)), name, crew, usesFunds() ? cost : 0); enterFlight(true); }

/* ======================================================================
   VOL
   ====================================================================== */
function enterFlight(fresh) {
  closeModal(); Object.assign(RT, { warp: 0, rot: 0, eva: [0, 0], debris: [], ev: [], engOn: {}, map: false, lost: null, lostShown: false, pred: null, predT: 0, warpTo: null, hudT: 0, missT: 0, saveT: 0, commT: 1 });
  GFX.F.lastPatch = null; GFX.flightCamReset(); show('flight'); updateWarpHud(); applyModeUI();
  const v = activeV(); if (fresh && v && roverSpeed(v)) toast('🚙 ' + esc(v.name) + ' est prêt. Maintiens <b>⟲</b> ou <b>⟳</b> pour rouler, puis 🔬 pour étudier chaque région.', true, 5200); else if (fresh && v) toast('🚀 ' + esc(v.name) + ' sur la rampe. <b>ÉTAGE</b> pour piloter toi-même, ou <b>🧭</b> pour choisir une destination en pilote automatique.', true, 5200);
}
function onWarpChange() { updateWarpHud(); }
function updateWarpHud() { const t = WARPS[RT.warp].toLocaleString('fr-CA') + '×'; $('#hudWarp').textContent = t; $('#trkWarp').textContent = t; for (const id of ['#bWarp1', '#tWarp1']) $(id).classList.toggle('hidden', !RT.warp); }
function applyModeUI() {
  const v = activeV(), eva = v && v.kind === 'eva', flag = v && v.kind === 'flag', map = RT.map;
  $$('.ctl-ship').forEach(e => e.classList.toggle('hidden', eva || flag || map));
  $('#evaCtl').classList.toggle('hidden', !eva || map); $('#mapTools').classList.toggle('hidden', !map || eva || flag);
  $('#mapLabels').classList.toggle('hidden', !map); if (!map) $('#nodeEd').classList.add('hidden'); else renderNodeEd();
  $('#bZin').textContent = '＋'; $('#bEva').classList.toggle('hidden', !(v && v.kind === 'ship' && v.crew.length));
  const rc = v && v.kind === 'ship' && rcsPower(v) > 0; $('#bRcs').classList.toggle('hidden', !rc); if (!rc) RT.rcsOn = false; $('#bRcs').classList.toggle('on', !!RT.rcsOn); $('#rcsPad').classList.toggle('hidden', !RT.rcsOn || map);
}
/* Interface compacte : les blocs se placent les uns sous les autres selon leur taille réelle. */
const UIP = (() => { try { return JSON.parse(localStorage.getItem('astra_ui') || '{}'); } catch (e) { return {}; } })();
function uipSave() { try { localStorage.setItem('astra_ui', JSON.stringify(UIP)); } catch (e) { } }
/* Dans l'app Claude, une barre floue recouvre le haut de la page : on descend l'interface (réglable dans Options). */
const EMBED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })(), STANDALONE = !!navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || (window.matchMedia && matchMedia('(display-mode: fullscreen)').matches);
function applyInsets() { const m = UIP.topPad || 'auto', on = m === 'on' || (m === 'auto' && (EMBED || STANDALONE)); document.documentElement.classList.toggle('emb', on); if (GFX.ready) try { GFX.resize(); } catch (e) { } }
applyInsets();
function hudLayout() { const t = $('#hudTele'), y0 = t.offsetTop + t.offsetHeight + 5, st = $('#hudStatus'); st.style.top = y0 + 'px';
  $('#hudStages').style.top = (y0 + (st.offsetHeight ? st.offsetHeight + 4 : 0)) + 'px'; $('#sideBtns').style.top = (y0 + 2) + 'px'; $('#heatWrap').style.top = (y0 + st.offsetHeight + 4) + 'px'; }
$('#hudTele').classList.toggle('full', !!UIP.tele);
$('#hudTele').addEventListener('click', () => { UIP.tele = !UIP.tele; $('#hudTele').classList.toggle('full', UIP.tele); uipSave(); updateHud(); });
$('#hudStages').addEventListener('click', () => { UIP.stages = !UIP.stages; uipSave(); updateHud(); });
function updateHud() {
  const v = activeV(); if (!v) return; const b = BODIES[v.body], r = Math.hypot(v.x, v.y), alt = r - b.R, agl = aglOf(v), sp = Math.hypot(v.vx, v.vy), vv = (v.x * v.vx + v.y * v.vy) / r, sit = situation(v);
  const bio = biomeOf(b, Math.atan2(v.y, v.x), v.pl);
  $('#hudBody').textContent = b.name + ' · ' + SITS[sit];
  const incD = v.landed || v.kind === 'flag' || Math.abs(v.x * v.vy - v.y * v.vx) / r < 80 ? 0 : inclOf(v.pl, [v.x, v.y, v.vx, v.vy]) * 180 / Math.PI;
  $('#hudTime').textContent = fmtDate(U().t) + (bio && (sit === 'sol' || sit === 'basse' || sit === 'eau') ? ' · ' + bio : '') + (incD > 0.5 ? ' · Inc ' + incD.toFixed(1) + '°' : '');
  const low = agl < 3000 && !v.landed && b.type !== 'gas'; $('#tAk').textContent = low ? 'Alt. sol' : 'Altitude'; $('#tAlt').textContent = fmtD(low ? agl : alt);
  $('#tVel').textContent = fmtV(sp); $('#tVv').textContent = (vv >= 0 ? '+' : '') + fmtV(vv);
  if (v.landed || v.kind === 'flag') { $('#tAp').textContent = '—'; $('#tPe').textContent = '—'; $('#tTa').textContent = '—'; $('#tPe').style.color = ''; }
  else { const el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu), at = apsisTimes(el, b.mu);
    $('#tAp').textContent = el.closed && el.ra < b.soi ? fmtD(el.ra - b.R) : 'Évasion'; $('#tPe').textContent = fmtD(el.rp - b.R);
    const toAp = el.closed && vv > 0; $('#tTk').textContent = toAp ? 'Temps → Ap' : 'Temps → Pe'; $('#tTa').textContent = fmtT(toAp ? at.tAp : at.tPe);
    $('#tPe').style.color = el.rp - b.R > (b.atmo || b.hmax) ? 'var(--good)' : ''; }
  { const vert = v.landed || v.kind === 'flag' || v.kind === 'eva' || (low && Math.abs(vv) > 0.5); $('#tOk').textContent = vert ? 'V. verticale' : 'Ap · Pe'; $('#tOrb').textContent = vert ? $('#tVv').textContent : $('#tAp').textContent.replace(' km', '') + ' · ' + $('#tPe').textContent; $('#tOrb').style.color = vert ? '' : $('#tPe').style.color; }
  // état
  let ch = '';
  if (v.kind === 'ship' || v.kind === 'eva') {
    const ap = antPower(v).p; ch += `<span class="st-chip ${v.signal ? (v.sigQ < 0.25 ? 'wa' : 'ok') : 'bad'}">📡 ${v.signal ? Math.round((v.sigQ == null ? 1 : v.sigQ) * 100) + ' %' + (RT.commPath && RT.commPath.length > 2 ? ' · ' + (RT.commPath.length - 2) + ' relais' : '') : ap ? 'Pas de liaison' : 'Sans antenne'}</span>`;
    if (v.kind === 'ship') { const ec = resTotal(v, 'EC'), cap = resCap(v, 'EC'); if (cap > 0) ch += `<span class="st-chip ${ec < cap * 0.1 ? 'bad' : ec < cap * 0.3 ? 'wa' : ''}">⚡ ${Math.round(ec / cap * 100)} %${v._ecNet != null ? (v._ecNet >= 0 ? ' ▲' : ' ▼') : ''}</span>`;
      if (v.crew.length) { const ls = resTotal(v, 'LS'), rate = v._lsRate || v.crew.length / DAY, days = ls / (rate * DAY); ch += `<span class="st-chip ${v.lsCrit > 0 ? 'bad' : days < 1 ? 'wa' : ''}">🫁 ${v.lsCrit > 0 ? 'CRITIQUE ' + fmtT(6 * 3600 - v.lsCrit) : days.toFixed(1) + ' j'}</span>`;
        const od = o2Days(v); if (od != null) ch += `<span class="st-chip ${v.o2Crit > 0 ? 'bad' : od < 0.5 ? 'bad' : od < 1.5 ? 'wa' : ''}">🫧 ${v.o2Crit > 0 ? 'ASPHYXIE ' + fmtT(1800 - v.o2Crit) : od === Infinity ? 'O₂ ∞' : 'O₂ ' + (od < 1 ? fmtT(od * DAY) : od.toFixed(1) + ' j')}</span>`;
        const rr = v.o2 ? radRate(v) : 0; if (rr > 0.0009) { const mx = Math.max(...crewOf(v).map(k => k.dose || 0)); ch += `<span class="st-chip ${G.storm && stormExposed(v) && U().t >= G.storm.t0 ? 'bad' : mx > RAD.sick ? 'wa' : ''}">☢ ${G.storm && stormExposed(v) && U().t >= G.storm.t0 ? 'TEMPÊTE · ' : ''}${(rr * 1000).toFixed(1)} mSv/j</span>`; } } }
    if (v.kind === 'eva') { ch += `<span class="st-chip">🎒 ${Math.round(v.eva.fuel / 60 * 100)} %</span>`; if (v.eva.o2 != null) ch += `<span class="st-chip ${v.eva.o2 < 1800 ? 'bad' : v.eva.o2 < 3600 ? 'wa' : ''}">🫧 ${breathesAir(v) ? 'air libre' : fmtT(v.eva.o2)}</span>`; }
    if (v.kind === 'ship' && sleepers(v).length) ch += `<span class="st-chip ok">😴 ${sleepers(v).length}</span>`;
    if (RT.elecFast) ch += `<span class="st-chip ok">⚡ Poussée ×${WARPS[RT.warp]}</span>`;
    if (v.kind === 'ship' && v._boil > 1e-6) ch += `<span class="st-chip wa">❄ −${(v._boil * 1000).toFixed(0)} kg/j</span>`;
    if (v.data.length) ch += `<span class="st-chip">🔬 ${v.data.length}</span>`;
    if (v._labRate > 0) ch += `<span class="st-chip ok">🧪 ${v._labRate.toFixed(1)}/j</span>`; else if (v.kind === 'ship' && labParts(v).length && (v.labSci || 0) >= labCap(v) - 0.01) ch += `<span class="st-chip wa">🧪 plein</span>`;
    if (!controllable(v)) ch += `<span class="st-chip bad">⛔ Aucun contrôle</span>`;
    if (v.ap) ch += `<span class="st-chip ok">🧭 ${esc(apLabel(v))}</span>`;
    const tg = v.tgtV ? vById(v.tgtV) : null; if (tg && tg.body === v.body && !tg.dead) { const s2 = stateIn(tg, U().t, v.pl), dd = Math.hypot(s2[0] - v.x, s2[1] - v.y), rv = Math.hypot(s2[2] - v.vx, s2[3] - v.vy), ds = dd < 300 ? dockStatus(v, Object.assign({}, tg, { x: s2[0], y: s2[1], vx: s2[2], vy: s2[3] })) : null;
      ch += `<span class="st-chip ${ds && ds.ok ? 'ok' : ''}">🎯 ${esc(tg.name)} · ${fmtD(dd)} · ${fmtV(rv)}${ds ? ' · ports ' + (ds.match === false ? '✗ tailles ' + ds.A.sz + ' / ' + ds.B.sz + ' m · ' : '') + ds.d.toFixed(1) + ' m ' + (ds.face < -0.94 ? '✓ alignés' : '✗ ' + Math.round(Math.acos(clamp(-ds.face, -1, 1)) * 180 / Math.PI) + '°') : ''}</span>`; }
    if (tg && isAst(tg) && clawEnds(v).length && tg.body === v.body) { const gs = grabStatus(v, Object.assign({}, tg, (() => { const q = stateIn(tg, U().t, v.pl); return { x: q[0], y: q[1], vx: q[2], vy: q[3] }; })())); if (gs && gs.gap < 300) ch += `<span class="st-chip ${gs.ok ? 'ok' : ''}">🪝 grappin ${gs.gap.toFixed(1)} m ${gs.face > 0.6 ? '✓ face' : '✗ oriente le grappin'}</span>`; }
    if (v.baseSize > 1) ch += `<span class="st-chip ok">🏕 Base · ${v.baseSize} modules</span>`;
  }
  $('#hudStatus').innerHTML = ch;
  if (v.kind === 'ship') {
    const plan = stagePlan(v), s0 = sectionsOf(v.parts)[0]; let fr = 0, cap = 0;
    for (const i of s0) { const p = v.parts[i]; for (const q of [p, ...(p.rad || [])]) { const d = PARTS[q.id]; for (const k of ['LF', 'SF', 'XE', 'LH', 'SC']) if (d.r[k]) { fr += q.r[k]; cap += d.r[k] * q.n; } } }
    const stt = stageStats(v.parts, RT.pf || 0)[0];
    const full = UIP.stages; let h = `<div class="st cur"><b>Δv ${stt.dv.toFixed(0)}</b> m/s · TWR ${stt.twr.toFixed(1)}<div class="fuelbar"><i style="width:${cap ? fr / cap * 100 : 0}%"></i></div>${plan[0] ? `<div class="nx">▸ ${plan[0].label}</div>` : ''}</div>`;
    if (full) plan.slice(1, 4).forEach(p => { h += `<div class="st">${p.label}</div>`; });
    $('#hudStages').innerHTML = h;
  } else $('#hudStages').innerHTML = v.kind === 'eva' ? `<div class="st cur"><b>${esc(v.name)}</b><br>Sortie extravéhiculaire</div>` : `<div class="st cur"><b>${esc(v.name)}</b></div>`;
  hudLayout();
  $('#heatWrap').classList.toggle('hidden', v.heat < 0.08); $('#heatBar').style.width = clamp(v.heat * 100, 0, 100) + '%';
  $('#bRecover').classList.toggle('hidden', !(v.landed && v.body === 'terra' && v.flew && !v.dead && v.kind !== 'flag'));
  $('#thrFill').style.height = v.throttle * 100 + '%'; $('#thrTxt').textContent = Math.round(v.throttle * 100) + '%';
  $$('#sasRow button').forEach(bt => { const m = bt.dataset.sas; bt.classList.toggle('on', v.sas === m && m !== 'off'); bt.classList.toggle('lock', !sasAllowed(v, m)); }); $('#sasRow').classList.toggle('hasT', !!navTgt(v));
  $('#bEva').classList.toggle('hidden', !(v.kind === 'ship' && v.crew.length));
  $('#bAp').classList.toggle('on', !!v.ap); $('#bAp').classList.toggle('hidden', v.kind !== 'ship');
  hudSync();
  if (v.kind === 'eva') renderEvaActs(v);
}
function renderEvaActs(v) {
  const bt = boardTarget(v), bb = BODIES[v.body], acts = [!v.landed && bb.atmo && altOf(v) < bb.atmo && v.eva.chute !== 'open' && ['chute', '🪂 Parachute'], ['rep', '📋 Rapport de sortie'], v.landed && ['smp', '🪨 Échantillon'], v.landed && !v.flagged && facLevel('crew') >= 2 && ['flag', '🚩 Planter un drapeau'], bt && ['board', '🚪 Monter à bord']].filter(Boolean);
  const key = acts.map(a => a[0]).join(); if (RT.evaKey === key) return; RT.evaKey = key;
  $('#evaActs').innerHTML = acts.map(([k, l]) => `<button data-ea="${k}">${l}</button>`).join('');
  $$('#evaActs button').forEach(b => b.onclick = () => { const e = activeV(); if (!e) return; const k = b.dataset.ea;
    if (k === 'rep' || k === 'smp') { const it = availableExps(e).find(x => x.exp === (k === 'rep' ? 'eva' : 'sample')); const err = it ? runExp(e, it) : 'Impossible ici.'; toast(err || '🔬 ' + it.s.title + ' : données enregistrées.'); }
    else if (k === 'flag') { plantFlag(e); e.flagged = true; RT.evaKey = null; }
    else if (k === 'chute') { const err = evaChute(e); toast(err || '🪂 Parachute ouvert !'); RT.evaKey = null; }
    else if (k === 'board') { if (board(e)) { toast('🚪 De retour à bord.'); RT.evaKey = null; applyModeUI(); } } });
}
/* Navball : modes Orbite / Surface / Cible (touche pour changer) + panneau de détails. */
const dialCv = $('#dial'), dialCtx = dialCv.getContext('2d'); let navInfoT = 0;
const NAVM = ['auto', 'orb', 'surf', 'tgt'], NAVL = { orb: 'ORBITE', surf: 'SURFACE', tgt: 'CIBLE' };
function navTgt(v) { const tg = v.tgtV ? vById(v.tgtV) : null; if (!tg || tg.dead || tg.body !== v.body) return null; const s2 = stateIn(tg, U().t, v.pl); return { v: tg, x: s2[0], y: s2[1], vx: s2[2], vy: s2[3], d: Math.hypot(s2[0] - v.x, s2[1] - v.y) }; }
function navMode(v, T) { let m = UIP.nav || 'auto'; if (m === 'tgt' && !T) m = 'auto';
  if (m !== 'auto') return m; if (T && T.d < 5000) return 'tgt'; const b = BODIES[v.body], alt = altOf(v);
  return v.landed || (b.atmo ? alt < b.atmo * 0.7 : alt < (b.hmax || 0) + 8000) ? 'surf' : 'orb'; }
$('#dial').addEventListener('click', () => { const i = NAVM.indexOf(UIP.nav || 'auto'); UIP.nav = NAVM[(i + 1) % NAVM.length]; uipSave(); const v = activeV(), T = v && navTgt(v);
  toast('Navball : ' + (UIP.nav === 'auto' ? 'automatique' : NAVL[UIP.nav].toLowerCase()) + (UIP.nav === 'tgt' && !T ? ' (choisis une cible 🎯 d\'abord)' : '')); navInfoT = 0; });
$('#navInfo').addEventListener('click', () => { UIP.navFull = !UIP.navFull; uipSave(); navInfoT = 0; });
function drawDial() {
  const v = activeV(); if (!v || v.kind !== 'ship') return; const c = dialCtx, W = dialCv.width, K = W / 120, s = GFX.ctlSign();
  const T = navTgt(v), mode = navMode(v, T), R = 44;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W); c.setTransform(K, 0, 0, K, 0, 0); c.save(); c.translate(60, 60);
  const ths = Math.atan2(v.y, v.x), toScr = a => Math.PI / 2 + s * angDiff(a, ths), mk = (a, r) => [Math.cos(toScr(a)) * r, -Math.sin(toScr(a)) * r];
  // lunette
  c.fillStyle = 'rgba(8,14,26,.82)'; c.beginPath(); c.arc(0, 0, 59, 0, TAU); c.fill(); c.strokeStyle = 'rgba(120,170,230,.45)'; c.lineWidth = 1; c.stroke();
  // boule (ciel / sol) tournée selon le cap : le « haut » local reste en haut
  c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
  const gS = c.createLinearGradient(0, -R, 0, 0); gS.addColorStop(0, '#1d4f8f'); gS.addColorStop(1, '#3d7cc4'); c.fillStyle = gS; c.fillRect(-R, -R, 2 * R, R);
  const gG = c.createLinearGradient(0, 0, 0, R); gG.addColorStop(0, '#8a6038'); gG.addColorStop(1, '#4e3520'); c.fillStyle = gG; c.fillRect(-R, 0, 2 * R, R);
  c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-R, 0); c.lineTo(R, 0); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '600 5px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const dg of [30, 60]) for (const sg of [1, -1]) { const y = -sg * R * dg / 90; c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-R * 0.22, y); c.lineTo(R * 0.22, y); c.stroke(); c.fillText((sg * dg) + '', R * 0.34, y); }
  const sh = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = sh; c.fillRect(-R, -R, 2 * R, 2 * R);
  c.restore();
  // graduations du cap
  c.strokeStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 24; k++) { const a = k * TAU / 24, r1 = k % 6 ? 46.5 : 45.5; c.lineWidth = k % 6 ? 0.6 : 1.2; c.beginPath(); c.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineTo(Math.cos(a) * 49, Math.sin(a) * 49); c.stroke(); }
  // marqueurs
  const ring = R * 0.7, rv = T && mode === 'tgt' ? [v.vx - T.vx, v.vy - T.vy] : [v.vx, v.vy], sp = Math.hypot(rv[0], rv[1]);
  const pro = (x, y, col) => { c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.moveTo(x, y - 4.5); c.lineTo(x, y - 8); c.moveTo(x - 4.5, y); c.lineTo(x - 8, y); c.moveTo(x + 4.5, y); c.lineTo(x + 8, y); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(x, y, 1.1, 0, TAU); c.fill(); };
  const retro = (x, y, col) => { c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.moveTo(x - 3.2, y - 3.2); c.lineTo(x + 3.2, y + 3.2); c.moveTo(x + 3.2, y - 3.2); c.lineTo(x - 3.2, y + 3.2); c.moveTo(x, y - 4.5); c.lineTo(x, y - 8); c.stroke(); };
  const radM = (x, y, inw) => { c.strokeStyle = '#4fd6ff'; c.lineWidth = 1.3; c.beginPath(); c.arc(x, y, 3.6, 0, TAU); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; c.moveTo(x + Math.cos(a) * (inw ? 1 : 3.6), y + Math.sin(a) * (inw ? 1 : 3.6)); c.lineTo(x + Math.cos(a) * (inw ? 3.6 : 6.5), y + Math.sin(a) * (inw ? 3.6 : 6.5)); } c.stroke(); };
  if (mode !== 'tgt') { const [ux, uy] = mk(ths, ring), [dx, dy] = mk(ths + Math.PI, ring); radM(ux, uy, false); radM(dx, dy, true); }
  if (sp > 0.05) { const va = Math.atan2(rv[1], rv[0]), col = mode === 'tgt' ? '#d68bff' : '#7dff9a'; const [px, py] = mk(va, ring); pro(px, py, col); const [qx, qy] = mk(va + Math.PI, ring); retro(qx, qy, mode === 'tgt' ? '#d68bff' : '#ffd34d'); }
  if (T) { const ta = Math.atan2(T.y - v.y, T.x - v.x), [tx, ty] = mk(ta, ring), [ax2, ay2] = mk(ta + Math.PI, ring); c.strokeStyle = '#ff5fd2'; c.lineWidth = 1.6; c.beginPath(); c.arc(tx, ty, 5, 0, TAU); c.moveTo(tx - 7.5, ty); c.lineTo(tx - 3, ty); c.moveTo(tx + 3, ty); c.lineTo(tx + 7.5, ty); c.moveTo(tx, ty - 7.5); c.lineTo(tx, ty - 3); c.stroke(); c.fillStyle = '#ff5fd2'; c.beginPath(); c.arc(tx, ty, 1.3, 0, TAU); c.fill();
    c.beginPath(); c.arc(ax2, ay2, 4, 0, TAU); c.moveTo(ax2 - 2.8, ay2 - 2.8); c.lineTo(ax2 + 2.8, ay2 + 2.8); c.moveTo(ax2 + 2.8, ay2 - 2.8); c.lineTo(ax2 - 2.8, ay2 + 2.8); c.stroke(); }
  if (v.node && v.node.rem) { const [nx, ny] = mk(Math.atan2(v.node.rem[1], v.node.rem[0]), ring); c.strokeStyle = '#5aa9ff'; c.fillStyle = 'rgba(90,169,255,.35)'; c.lineWidth = 1.6; c.beginPath(); c.arc(nx, ny, 5.5, 0, TAU); c.fill(); c.stroke(); }
  // cap du vaisseau
  const [ax, ay] = mk(v.a, R * 0.92); c.strokeStyle = '#ff8a3d'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-ax * 0.25, -ay * 0.25); c.lineTo(ax, ay); c.stroke(); c.fillStyle = '#ff8a3d'; c.beginPath(); c.arc(ax, ay, 3, 0, TAU); c.fill();
  c.fillStyle = '#ffb27a'; c.beginPath(); c.arc(0, 0, 1.8, 0, TAU); c.fill(); c.lineCap = 'butt';
  // SAS : cible visée
  const st = sasTarget(v); if (st != null && v.sas !== 'off' && v.sas !== 'stab') { const [sx, sy] = mk(st, 49); c.fillStyle = '#5ff0ff'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx * 1.12 - sy * 0.06, sy * 1.12 + sx * 0.06); c.lineTo(sx * 1.12 + sy * 0.06, sy * 1.12 - sx * 0.06); c.fill(); }
  // textes de la lunette
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 6.2px system-ui'; c.fillStyle = mode === 'tgt' ? '#ff9be6' : mode === 'surf' ? '#ffd08a' : '#8fe3ff';
  c.fillText(NAVL[mode] + ((UIP.nav || 'auto') === 'auto' ? ' · A' : ''), 0, -53.5);
  c.font = '700 7px ui-monospace,monospace'; c.fillStyle = '#fff'; c.fillText(fmtV(sp), 0, 54);
  const pitch = 90 - Math.abs(angDiff(v.a, ths)) * 180 / Math.PI; c.restore(); void pitch;
  if (performance.now() - navInfoT > 250) { navInfoT = performance.now(); navInfo(v, T, mode); }
}
function navInfo(v, T, mode) {
  const el = $('#navInfo'), b = BODIES[v.body], cell = (k, val, cls) => `<div class="ni${cls ? ' ' + cls : ''}"><span>${k}</span><b>${val}</b></div>`; let h = '';
  if (mode === 'tgt' && T) {
    const rx = T.x - v.x, ry = T.y - v.y, rvx = T.vx - v.vx, rvy = T.vy - v.vy, rv = Math.hypot(rvx, rvy), clos = -(rx * rvx + ry * rvy) / Math.max(1e-6, T.d);
    const tca = rv > 1e-3 ? Math.max(0, -(rx * rvx + ry * rvy) / (rv * rv)) : 0, ca = Math.hypot(rx + rvx * tca, ry + rvy * tca);
    h += cell('Distance', fmtD(T.d)) + cell('V rel.', fmtV(rv), rv < 1.2 && T.d < 300 ? 'ok' : rv > 10 && T.d < 500 ? 'bad' : '') + cell(clos >= 0 ? 'Rapproche' : 'S\'éloigne', fmtV(Math.abs(clos)), clos < 0 ? 'wa' : '') + cell('Approche min.', fmtD(ca) + (tca > 0 && tca < 1e6 ? ' · ' + fmtT(tca) : ''));
    if (T.d < 400 && T.v.kind === 'ship') { const ds = dockStatus(v, Object.assign({}, T.v, { x: T.x, y: T.y, vx: T.vx, vy: T.vy }));
      if (ds) { const ang = Math.round(Math.acos(clamp(-ds.face, -1, 1)) * 180 / Math.PI), dx = ds.B.x - ds.A.x, dy = ds.B.y - ds.A.y, lat = Math.abs(dx * ds.A.fy - dy * ds.A.fx), lim = (ds.A.cbm || ds.B.cbm) ? 3 : 1.5, vlim = (ds.A.cbm || ds.B.cbm) ? 0.6 : 1.2;
        h += `<div class="nsec">🔗 Amarrage ${ds.ok ? '<i class="ok">PRÊT</i>' : ''}</div>` + cell('Ports', ds.d.toFixed(1) + ' m', ds.d < lim ? 'ok' : '') + cell('Alignement', ang + '°', ds.face < -0.94 ? 'ok' : 'bad') + cell('Décalage lat.', lat.toFixed(1) + ' m', lat < lim * 0.7 ? 'ok' : 'wa') + cell('Tailles', ds.match ? '✓ ' + ds.A.sz + ' m' : '✗ ' + ds.A.sz + '/' + ds.B.sz, ds.match ? 'ok' : 'bad');
        if (!ds.ok) h += `<div class="nhint">${!ds.match ? 'Ports de tailles différentes.' : ds.face >= -0.94 ? 'Oriente le port vers la cible (SAS CIBLE).' : ds.rv >= vlim ? 'Trop rapide : vise ≤ ' + vlim + ' m/s (SAS −V REL).' : 'Approche doucement les ports.'}</div>`; }
      else h += `<div class="nhint">Aucun port d'amarrage libre en bout de vaisseau.</div>`; }
  } else if (mode === 'surf') {
    const r = Math.hypot(v.x, v.y), vr = (v.x * v.vx + v.y * v.vy) / r, vh = Math.abs(v.x * v.vy - v.y * v.vx) / r, agl = aglOf(v);
    h += cell('Alt. sol', fmtD(Math.max(0, agl))) + cell('V verticale', (vr >= 0 ? '+' : '') + fmtV(vr), vr < -8 && agl < 2000 ? 'bad' : '') + cell('V horiz.', fmtV(vh)) + cell(vr < -0.5 && !v.landed ? 'Impact ~' : 'Assiette', vr < -0.5 && !v.landed ? fmtT(agl / -vr) : Math.round(90 - Math.abs(angDiff(v.a, Math.atan2(v.y, v.x))) * 180 / Math.PI) + '°');
    if (b.atmo && altOf(v) < b.atmo) { const rho = b.rho0 * Math.exp(-Math.max(0, altOf(v)) / b.H), q = 0.5 * rho * (v.vx * v.vx + v.vy * v.vy) / 1000; h += cell('Pression dyn.', q.toFixed(1) + ' kPa', q > 40 ? 'wa' : '') + cell('Atmosphère', (altOf(v) / b.atmo * 100).toFixed(0) + ' %'); }
  } else {
    const el2 = orbitElems(v.x, v.y, v.vx, v.vy, b.mu), at = apsisTimes(el2, b.mu), soi = b.soi || Infinity, esc = !el2.closed || el2.ra > soi;
    h += cell('Apoapside', esc ? (el2.closed ? 'hors SOI' : 'évasion') : fmtD(el2.ra - b.R), esc ? 'wa' : '') + cell('T → Ap', esc ? '—' : fmtT(at.tAp)) + cell('Périapside', fmtD(el2.rp - b.R), el2.rp - b.R < (b.atmo || b.hmax || 0) ? 'bad' : 'ok') + cell('T → Pe', at.tPe > 0 && isFinite(at.tPe) ? fmtT(at.tPe) : '—');
    if (UIP.navFull) h += cell('Période', esc ? '—' : fmtT(at.P)) + cell('Excentricité', el2.e.toFixed(3)) + cell('Sens', el2.dir > 0 ? '⟲ direct' : '⟳ rétrograde') + cell('SOI', isFinite(soi) ? fmtD(soi - Math.hypot(v.x, v.y)) + ' restants' : '—');
    if (T) h += cell('🎯 ' + esc_(T.v.name), fmtD(T.d));
  }
  if (typeof navExtra === 'function') h += navExtra(v, T, mode, cell);
  if (v.node && v.node.rem && mode !== 'surf') { const dv = Math.hypot(v.node.rem[0], v.node.rem[1]); h += cell('Nœud Δv', fmtV(dv)) + cell('Nœud dans', fmtT(Math.max(0, v.node.t - U().t))); }
  if (el.innerHTML !== h) el.innerHTML = h; el.className = 'hud ctl-ship m-' + mode + (UIP.navFull ? ' full' : '');
}
function esc_(s) { return esc(s).slice(0, 14); }
/* Contrôles */
function hold(el, on, off) { el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { } on(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, off)); }
hold($('#bRotL'), () => RT.rot = -GFX.ctlSign(), () => RT.rot = 0);
hold($('#bRotR'), () => RT.rot = GFX.ctlSign(), () => RT.rot = 0);
for (const b of $$('#evaCtl [data-ev]')) { const k = b.dataset.ev; hold(b, () => { const s = GFX.ctlSign(); RT.eva = k === 'up' ? [0, 1] : k === 'down' ? [0, -1] : k === 'left' ? [-s, 0] : [s, 0]; }, () => RT.eva = [0, 0]); }
$('#bStage').addEventListener('pointerdown', e => { e.preventDefault(); doStage(activeV()); });
$('#bThrMax').onclick = () => { const v = activeV(); if (v) v.throttle = 1; }; $('#bThrCut').onclick = () => { const v = activeV(); if (v) v.throttle = 0; };
(() => { const el = $('#throttle'); let act = false; const set = e => { const v = activeV(); if (!v) return; const r = el.getBoundingClientRect(); v.throttle = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); if (v.throttle < 0.03) v.throttle = 0; if (v.throttle > 0.97) v.throttle = 1; };
  el.addEventListener('pointerdown', e => { act = true; el.setPointerCapture(e.pointerId); set(e); }); el.addEventListener('pointermove', e => { if (act) set(e); }); ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, () => act = false)); })();
$$('#sasRow button').forEach(b => b.onclick = () => { const v = activeV(); if (!v) return; const m = b.dataset.sas;
  if (!sasAllowed(v, m)) { const l = sasLevel(v); toast(l < 1 ? 'Aucun contrôle : il faut un équipage, ou une sonde avec électricité et liaison radio.' : ({ pro: 'PRO/RÉTRO : pilote ★ ou sonde requis.', retro: 'PRO/RÉTRO : pilote ★ ou sonde requis.', nrm: 'NORMAL : pilote ★ ou sonde requis.', anrm: 'ANTI-NORMAL : pilote ★ ou sonde requis.', up: 'HAUT : pilote ★★ ou Sonde Orbis II requis.', node: 'NŒUD : pilote ★★★ ou Sonde Orbis II requis.' })[m]); return; }
  if (m === 'node' && !v.node) { toast('Aucun nœud de manœuvre : crée-en un dans la carte 🗺.'); return; }
  if (['tgt', 'atgt', 'rvr'].includes(m) && !navTgt(v)) { toast('Choisis d\'abord une cible 🎯 (vaisseau dans la même sphère d\'influence).'); return; }
  v.sas = (v.sas === m && m !== 'off') ? 'off' : m; v.sasT = v.a; updateHud(); });
$('#bWarpUp').onclick = () => setWarp(RT.warp + 1); $('#bWarpDn').onclick = () => { RT.warpTo = null; setWarp(RT.warp - 1); };
$('#tWarpUp').onclick = () => setWarp(RT.warp + 1); $('#tWarpDn').onclick = () => setWarp(RT.warp - 1);
// ▶ : retour immédiat au temps réel (annule aussi l'avance vers un nœud)
$('#bWarp1').onclick = $('#tWarp1').onclick = () => { RT.warpTo = null; setWarp(0, true); updateWarpHud(); toast('▶ Temps réel'); };
$('#bGear').onclick = () => { const v = activeV(); if (v && v.kind === 'ship') { setGear(v, !gearOn(v)); hudSync(); } };
$('#bDep').onclick = () => { const v = activeV(); if (v && v.kind === 'ship') { setDeploy(v, !depOn(v)); hudSync(); } };
$('#bJump').onclick = () => { const v = activeV(); if (!v) return; const c = canJump(v); if (!c.ok) { note('🌀 ' + c.why, true); return; }
  const D = jumpDests(v); if (D.length > 1 && !D.includes(RT.jumpTo)) { sheet('🌀 Destination du saut', D.map(s => `<div class="apg"><div class="grow">${JUMP_NAME[s]}<br><small class="muted">${gateIn(s) ? '🌀 arrivée à côté de la porte' : 'arrivée près de ' + BODIES[JUMP_HOME[s]].name}</small></div><button data-js="${s}" class="btn-accent">Choisir</button></div>`).join(''), B => B.querySelectorAll('[data-js]').forEach(e => e.onclick = () => { RT.jumpTo = e.dataset.js; closeSheet(); RT.jumpArm = performance.now(); toast('🌀 Cap sur ' + JUMP_NAME[RT.jumpTo] + '. Touche encore 🌀 pour sauter.'); })); return; }
  const dest = JUMP_NAME[jumpDest(v)];
  if (!RT.jumpArm || performance.now() - RT.jumpArm > 5000) { RT.jumpArm = performance.now(); toast('🌀 ' + (c.gate ? 'Porte ouverte' : 'Moteur chargé') + ' (' + c.need.toLocaleString('fr-CA') + ' ⚡). Touche encore 🌀 pour ' + (c.gate ? 'traverser vers ' : 'sauter vers ') + dest + '.'); return; }
  RT.jumpArm = 0; if (doJump(v)) { jumpFlash(); hudSync(); } };
function jumpFlash() { let el = document.getElementById('jumpFlash'); if (!el) { el = document.createElement('div'); el.id = 'jumpFlash'; document.body.appendChild(el); }
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
function hudSync() { const v = activeV(), sh = v && v.kind === 'ship' && !RT.map; $('#bGear').classList.toggle('hidden', !(sh && hasLegs(v))); $('#bDep').classList.toggle('hidden', !(sh && hasDep(v)));
  const jv = sh && (jumpNeed(v) > 0 || !!gateNear(v)); $('#bJump').classList.toggle('hidden', !jv); if (jv) $('#bJump').classList.toggle('on', canJump(v).ok);
  if (sh) { $('#bGear').classList.toggle('on', gearOn(v)); $('#bDep').classList.toggle('on', depOn(v)); } }
$('#bMap').onclick = () => toggleMap();
function toggleMap(on) {
  const v = activeV(); if (!v) return; RT.map = on != null ? on : !RT.map;
  if (RT.map) { GFX.mapFocusOn({ kind: 'vessel', id: v.id }, GFX.mapDefaultDist(v.body)); const el = orbitElems(v.x, v.y, v.vx, v.vy, BODIES[v.body].mu); if (el.closed && el.ra < BODIES[v.body].soi) { GFX.mapFocusOn({ kind: 'body', id: v.body }); GFX.MP.dist = Math.max(el.ra * 3.4e-3, BODIES[v.body].R * 4e-3); } RT.pred = null; RT.commT = 1; }
  applyModeUI();
}
$('#bZin').onclick = () => RT.map ? GFX.mapZoom(1.6) : GFX.flightZoom(1 / 1.5); $('#bZout').onclick = () => RT.map ? GFX.mapZoom(1 / 1.6) : GFX.flightZoom(1.5);
$('#bCam').onclick = () => camPadShow(!RT.camPad);
$('#bAp').onclick = () => { const v = activeV(); if (!v) return; if (v.ap) { apFail(v, 'arrêté à ta demande.'); updateHud(); return; } apSheet(v); };
function apSheet(v) {
  const opts = [], t = U().t, here = v.body;
  const SYS = vSys(v); for (const id of BODY_ORDER) { const b = BODIES[id]; if (b.type === 'star' || b.sys !== SYS) continue; opts.push({ g: 'Se placer en orbite', label: 'Orbite basse de ' + b.name + ' (' + fmtD(lowAlt(b)) + ')', goal: { type: 'orbit', body: id, label: 'orbite de ' + b.name } }); }
  { const b = BODIES[here]; if (b.type !== 'star') for (const [deg, nm] of [[90, 'polaire'], [45, 'inclinée 45°'], [0, 'équatoriale']]) { if (deg === 0 && !v.pl) continue; opts.push({ g: 'Orbite inclinée (' + b.name + ')', label: 'Orbite ' + nm + ' de ' + b.name + ' · survol ' + (deg === 90 ? 'des pôles' : deg ? 'des latitudes ±45°' : 'de l\'équateur'), goal: { type: 'orbit', body: here, inc: deg, label: 'orbite ' + nm + ' de ' + b.name } }); } }
  for (const id of BODY_ORDER) { const b = BODIES[id]; if (b.type === 'star' || b.type === 'gas' || b.sys !== SYS) continue; opts.push({ g: 'Atterrir', label: id === 'terra' ? 'Retour et atterrissage sur Terra' : 'Se poser sur ' + b.name, goal: { type: 'land', body: id, label: 'posé sur ' + b.name } }); }
  for (const o of U().vessels) { if (o === v || o.dead || !o.landed || isAst(o)) continue; if (!(o.kind === 'ship' || o.kind === 'flag')) continue; const th = Math.atan2(o.y, o.x);
    opts.push({ g: 'Se poser près de', label: (o.kind === 'flag' ? '🚩 ' : '🏕 ') + o.name + ' · ' + BODIES[o.body].name, goal: { type: 'land', body: o.body, near: { body: o.body, th, name: o.name }, label: 'posé près de ' + o.name } }); }
  for (const o of U().vessels) { if (o === v || o.dead || o.landed || o.kind !== 'ship') continue; opts.push({ g: 'Rendez-vous', label: (isAst(o) ? '☄ ' : '🛰 ') + o.name + ' · ' + BODIES[o.body].name, goal: { type: 'rdv', body: o.body, vid: o.id, label: 'rendez-vous avec ' + o.name } }); }
  try { if (window.apExtraOpts) opts.push(...apExtraOpts(v)); } catch (e) { console.error(e); }
  const avail = stageStats(v.parts, 0).reduce((s, x) => s + x.dv, 0); let h = `<p class="muted" style="font-size:12px;margin:4px 0 8px">Choisis une destination : le pilote auto décolle, met en orbite, calcule les transferts et les fenêtres de tir, se capture, puis se pose ou rejoint la cible. Δv disponible : <b class="mono">${avail.toFixed(0)} m/s</b>. Le Δv estimé est approximatif ; garde une marge.</p>`;
  h += `<label class="apg" style="cursor:pointer"><div class="grow">⚡ <b>Départ rapide</b><br><small class="muted">Pour les planètes : part dans les prochains jours sur une trajectoire plus directe au lieu d'attendre la fenêtre idéale (jusqu'à des mois), si ton Δv le permet.</small></div><input type="checkbox" id="apFast" ${UIP.apFast !== false ? 'checked' : ''} style="width:22px;height:22px"></label>`;
  let g0 = ''; opts.forEach((o, i) => { if (o.g !== g0) { h += `<div class="sec">${o.g}</div>`; g0 = o.g; } let est = 0; try { est = apEstimate(v, apBuild(v, o.goal)); if (window.apExtraEst) est = apExtraEst(v, o, est); } catch (e) { }
    const ok = est <= avail * 1.02; h += `<div class="apg"><div class="grow">${esc(o.label)}<br><small style="color:${ok ? 'var(--muted)' : 'var(--bad)'}">Δv ≈ ${est.toFixed(0)} m/s${ok ? '' : ' · insuffisant'}</small></div><button data-ap="${i}" class="${ok ? 'btn-accent' : ''}">${v.landed ? '🚀 Décoller' : 'Y aller'}</button></div>`; });
  sheet('🧭 Pilote automatique', h, B => { const cf = B.querySelector('#apFast'); if (cf) cf.onchange = () => { UIP.apFast = cf.checked; try { uipSave(); } catch (e) { } }; B.querySelectorAll('[data-ap]').forEach(e => e.onclick = () => { const o = opts[+e.dataset.ap], err = apStart(v, o.goal); if (err) { toast(err); return; } closeSheet(); toast('🧭 Pilote auto : ' + esc(o.goal.label), true); updateHud(); }); });
}
$('#bRcs').onclick = () => { RT.rcsOn = !RT.rcsOn; RT.rcs = [0, 0]; $('#bRcs').classList.toggle('on', RT.rcsOn); $('#rcsPad').classList.toggle('hidden', !RT.rcsOn || RT.map); toast(RT.rcsOn ? 'RCS activé : les flèches déplacent le vaisseau sans le tourner.' : 'RCS coupé.'); };
for (const b of $$('#rcsPad [data-rc]')) { const k = b.dataset.rc; hold(b, () => { const s = GFX.ctlSign(); RT.rcs = k === 'fwd' ? [0, 1] : k === 'back' ? [0, -1] : k === 'left' ? [-s, 0] : [s, 0]; }, () => RT.rcs = [0, 0]); }
$('#tCam').onclick = () => camPadShow(!RT.camPad);
function camPadShow(on) { RT.camPad = on; RT.cam = [0, 0, 0, 0]; const p = $('#camPad'); p.classList.toggle('hidden', !on); p.classList.toggle('hg', screen === 'hangar'); $('#bCam').classList.toggle('on', on); $('#tCam').classList.toggle('on', on); }
function camReset() { if (screen === 'hangar') { GFX.HG3.autoFit = true; hangarRefresh(); } else if (screen === 'track' || RT.map) { const f = GFX.MP.focus; GFX.mapFocusOn(f); } else GFX.flightCamReset(); }
for (const b of $$('#camPad [data-cam]')) { const k = b.dataset.cam; if (k === 'reset') { b.onclick = camReset; continue; }
  hold(b, () => { RT.cam = ({ left: [-1, 0, 0, 0], right: [1, 0, 0, 0], up: [0, 1, 0, 0], down: [0, -1, 0, 0], fwd: [0, 0, 1, 0], back: [0, 0, -1, 0], rotl: [0, 0, 0, -1], rotr: [0, 0, 0, 1] })[k]; }, () => RT.cam = [0, 0, 0, 0]); }
function camStep(dt) { const c = RT.cam; if (!c || !(c[0] || c[1] || c[2] || c[3])) return;
  if (screen === 'hangar') { GFX.hangarMove(c[0] * 0.45 * dt, c[1] * 0.45 * dt, c[2] * 0.45 * dt); if (c[3]) GFX.hangarOrbit(-c[3] * 220 * dt, 0); return; }
  if (c[3]) { if (screen === 'track' || RT.map) GFX.mapOrbit(c[3] * 220 * dt, 0); else GFX.flightOrbit(c[3] * 220 * dt, 0); }
  else if (screen === 'track' || (screen === 'flight' && RT.map)) { GFX.mapPanBy(c[0] * 0.5 * dt, c[1] * 0.5 * dt); if (c[2]) GFX.mapZoom(Math.exp(c[2] * 1.4 * dt)); }
  else if (screen === 'flight') { GFX.flightPanBy(c[0] * 0.9 * dt, c[1] * 0.9 * dt); if (c[2]) GFX.flightZoom(Math.exp(-c[2] * 1.4 * dt)); } }
$('#bRecover').onclick = () => { const v = activeV(); const r = recoverVessel(v); if (!r) return; showRecovery(v, r); };
function showRecovery(v, r) {
  show('center'); modal(`<h2>${esc(v.name)} récupéré</h2>${usesFunds() ? `<p>Pièces récupérées : <b class="mono">+${r.val.toLocaleString('fr-CA')} $</b></p>` : ''}${r.sales && r.sales.L.length ? '<h3>Vente des ressources</h3>' + r.sales.L.map(l => `<div class="row" style="padding:6px 8px"><div class="grow">${RES_INFO[l.k].ic} ${RES_INFO[l.k].name} · ${l.q.toFixed(2)} t</div><span class="mono">${usesFunds() ? '+' + l.x.toLocaleString('fr-CA') + ' $' : ''}</span></div>`).join('') : ''}${usesScience() && r.sci > 0 ? `<p>Science des données rapportées : <b class="mono">+${r.sci.toFixed(1)} 🔬</b></p>` : ''}
    ${r.crew.length ? '<h3>Équipage</h3>' + r.crew.map(k => `<div class="row">${avatar(k, 40)}<div class="grow"><b>${esc(k.name)}</b><div class="muted" style="font-size:12px">${ROLES[k.role]} · <span class="stars">${'★'.repeat(stars(k.xp))}</span></div></div><span class="tag ok">+${r.xp} XP</span></div>`).join('') : ''}`, [{ label: 'Centre spatial', cls: 'btn-accent' }]);
}
$('#bMenu').onclick = () => { const v = activeV(); if (!v) return;
  const onTerra = v.landed && v.body === 'terra', btns = [{ label: 'Reprendre', cls: 'btn-accent' }, { label: 'Centre spatial', fn: () => { save(); show('center'); } }, { label: 'Station de suivi', fn: () => openTracking() }];
  if (G.revert) btns.push({ label: '↺ Revenir au lancement', fn: () => modal('<h2>Annuler le vol ?</h2><p>Retour avant le lancement : fusée remboursée, missions et science de ce vol annulées.</p>', [{ label: 'Non' }, { label: 'Oui, revenir', cls: 'btn-accent', fn: doRevert }]) });
  btns.push({ label: onTerra ? 'Récupérer' : 'Terminer le vol', cls: 'btn-danger', fn: () => onTerra ? $('#bRecover').onclick() : modal(`<h2>Terminer le vol ?</h2><p>« ${esc(v.name)} » sera supprimé${v.crew.length ? ' et son équipage porté disparu' : ''}.</p>`, [{ label: 'Non' }, { label: 'Confirmer', cls: 'btn-danger', fn: () => { terminateVessel(v); show('center'); } }]) });
  modal(`<h2>${esc(v.name)}</h2><p class="muted">${BODIES[v.body].name} · ${SITS[situation(v)]} · ${crewOf(v).map(k => esc(k.name)).join(', ') || 'sans équipage'}</p>`, btns); };
function doRevert() { const d = revertFlight(); if (!d) return; RT.lost = null; loadDesign(d); show('hangar'); buildPalette(); hangarRefresh(); toast('↺ Vol annulé, fusée remboursée.'); }
/* Feuilles : science, systèmes, vaisseaux, EVA, cible */
$('#bSci').onclick = () => { RT.sheet = 'sci'; sciSheet(); };
function sciSheet() {
  const v = activeV(); if (!v) return; const items = availableExps(v), b = sciBonus(v);
  let h = `<div class="muted" style="font-size:12px;margin:4px 0 8px">${BODIES[v.body].name} · ${SITS[situation(v)]}${biomeOf(BODIES[v.body], Math.atan2(v.y, v.x), v.pl) ? ' · ' + biomeOf(BODIES[v.body], Math.atan2(v.y, v.x), v.pl) : ''}</div>`;
  if (v.kind === 'ship' && doorParts(v).length) { const op = bayOpen(v); h += `<div class="row"><div class="grow"><b>🚪 Soute scientifique</b><div class="muted" style="font-size:12px">${op ? 'Portes ouvertes : instruments exposés.' : 'Portes fermées : les instruments sont protégés. Elles s\'ouvrent toutes seules quand tu mènes une expérience de la soute.'}</div></div><button id="sciBayT">${op ? 'Fermer' : 'Ouvrir'}</button></div>`; }
  if (!items.length) h += '<p class="muted">Aucune expérience à bord. Ajoute un thermomètre, un baromètre… au hangar, ou emmène un équipage (rapport d\'équipage).</p>';
  for (const [i, it] of items.entries()) { const E = EXPS[it.exp], ok = !!it.s, val = ok ? sciPreview(it.s.sub, it.s.cap, 1) * b : 0, stored = ok && v.data.some(d => d.sub === it.s.sub);
    const run = ok && (v.runs || []).some(r => r.sub === it.s.sub), sz = ['petit', 'moyen', 'grand'][E.sz];
    h += `<div class="row"><div class="grow"><b>${E.name}</b>${it.n > 1 ? ' <span class="tag">appareil ' + it.k + '/' + it.n + '</span>' : ''}${it.bay ? ' <span class="tag">' + (PARTS[it.bay.id].bay.kind === 'crew' ? 'module' : 'soute') + '</span>' : ''}<div class="muted" style="font-size:12px">${ok ? (run ? 'En cours…' : it.src && it.src.used ? 'Données en attente dans l\'instrument' : stored ? 'Déjà à bord' : 'Valeur ' + val.toFixed(1) + ' 🔬 · transmission ' + Math.round(E.tx * 100) + ' %' + (E.dur ? ' · durée ' + E.dur + ' j' : '')) : it.why || 'Inutilisable'} · ${sz}${E.kind === 'crew' ? ' · habité' : E.kind === 'rover' ? ' · au sol' : ''}</div></div><button data-run="${i}" ${ok && !stored && !run && !(it.src && it.src.used) ? '' : 'disabled'}>${E.dur ? 'Lancer' : 'Mener'}</button></div>`; }
  if (v.runs && v.runs.length) { h += '<div class="sec">Expériences en cours</div>'; for (const r of v.runs) { const f = clamp((U().t - r.t0) / (r.end - r.t0), 0, 1); h += `<div class="row"><div class="grow"><b style="font-size:13px">${esc(r.title)}</b><div class="bar g" style="margin-top:5px"><i style="width:${f * 100}%"></i></div></div><span class="mono" style="font-size:11px">${fmtT(Math.max(0, r.end - U().t))}</span></div>`; }
    h += '<p class="muted" style="font-size:12px">Accélère le temps : les données arrivent à la fin si le vaisseau reste dans la même situation (et l\'équipage à bord).</p>'; }
  if (v.data.length) { h += '<div class="sec">Données à bord</div>';
    v.data.forEach((d, i) => { const tv = sciPreview(d.sub, d.cap, d.tx) * b, rv = sciPreview(d.sub, d.cap, 1) * b;
      h += `<div class="row"><div class="grow"><b style="font-size:13px">${esc(d.title)}</b><div class="muted" style="font-size:12px">Transmettre : ${tv.toFixed(1)} 🔬${v.kind === 'ship' ? ' (' + txCost(v) + ' ⚡)' : ''} · Rapporter : ${rv.toFixed(1)} 🔬</div></div>${labOn(v) ? `<button data-lab="${i}" aria-label="Analyser au laboratoire">🧪</button>` : ''}<button data-tx="${i}" class="btn-cyan">📡</button><button data-dx="${i}" class="btn-danger" aria-label="Jeter">🗑</button></div>`; }); }
  if (v.kind === 'ship' && crewOf(v).some(k => k.role === 'scientifique')) h += '<div style="margin-top:10px"><button id="sciReset">♻ Réinitialiser les instruments (scientifique)</button></div>';
  if (v.kind === 'ship' && labParts(v).length) { const L = labLoc(v), P = labPool(L), cap = labCap(v), r = labRateOf(v) * L.mult;
    h += `<div class="sec">🧪 Laboratoire</div><div class="row"><div class="grow"><div class="muted" style="font-size:12px">${esc(L.label)} · ×${L.mult.toFixed(2)}</div><div class="bar g" style="margin:6px 0"><i style="width:${Math.min(100, (v.labSci || 0) / Math.max(1, cap) * 100)}%"></i></div><div style="font-size:12.5px">Résultats : <b class="mono">${(v.labSci || 0).toFixed(1)} / ${cap} 🔬</b> · ${r > 0 ? r.toFixed(2) + ' 🔬/jour' : labParts(v).some(x => x.d.lab.auto) ? 'à l\'arrêt (électricité ?)' : 'il faut un équipage à bord'}</div><div class="muted" style="font-size:11.5px">Potentiel de ce lieu : ${P.left.toFixed(1)} / ${L.max.toFixed(0)} 🔬 (se régénère lentement : déplace le labo pour récolter ailleurs)${(v.labPts || 0) > 0 ? ' · analyse de données : ' + v.labPts.toFixed(1) + ' pts' : ''}</div></div><button id="labTx" class="btn-cyan">📡 Transmettre</button></div>`; }
  sheet('🔬 Science', h, B => {
    B.querySelectorAll('[data-run]').forEach(e => e.onclick = () => { const err = runExp(v, items[+e.dataset.run]); toast(err || (EXPS[items[+e.dataset.run].exp].dur ? '⏳ Expérience lancée.' : '🔬 Données enregistrées.')); Snd.blip(); sciSheet(); });
    B.querySelectorAll('[data-tx]').forEach(e => e.onclick = () => { const r = transmit(v, v.data[+e.dataset.tx]); if (typeof r === 'string') toast(r); else { toast('📡 Transmis : +' + r.toFixed(1) + ' 🔬'); Snd.blip(); } sciSheet(); });
    B.querySelectorAll('[data-dx]').forEach(e => e.onclick = () => { const d = v.data[+e.dataset.dx]; v.data.splice(+e.dataset.dx, 1); freeExpFor(v, d); sciSheet(); });
    const bt = B.querySelector('#sciBayT'); if (bt) bt.onclick = () => { baySet(v, !bayOpen(v)); Snd.clack(); sciSheet(); };
    const rs = B.querySelector('#sciReset'); if (rs) rs.onclick = () => { resetExps(v); toast('Instruments réinitialisés.'); sciSheet(); };
    B.querySelectorAll('[data-lab]').forEach(e => e.onclick = () => { const r = labAnalyze(v, v.data[+e.dataset.lab]); toast(r || '🧪 Données confiées au laboratoire.'); sciSheet(); });
    const lt = B.querySelector('#labTx'); if (lt) lt.onclick = () => { const r = labTransmit(v); toast(typeof r === 'string' ? r : '📡 Recherche transmise : +' + r.toFixed(1) + ' 🔬'); sciSheet(); }; });
}
$('#bSys').onclick = () => sysSheet();
function sysSheet() {
  const v = activeV(); if (!v) return; let h = '';
  if (v.kind === 'ship') { const ec = resTotal(v, 'EC'), cap = resCap(v, 'EC'), net = v._ecNet || 0;
    h += `<div class="row"><div class="grow"><b>⚡ Électricité</b><div class="bar" style="margin-top:6px"><i style="width:${cap ? ec / cap * 100 : 0}%"></i></div></div><span class="mono" style="font-size:12px">${ec.toFixed(0)} / ${cap.toFixed(0)}<br>${net >= 0 ? '+' : ''}${net.toFixed(2)}/s</span></div>`;
    if (sunFactor(v) === 0) h += '<p class="muted" style="font-size:12px">Dans l\'ombre : les panneaux solaires ne produisent rien.</p>';
    if (v.crew.length) { const ls = resTotal(v, 'LS'), lc = resCap(v, 'LS'), rate = v._lsRate || v.crew.length / DAY;
      h += `<div class="row"><div class="grow"><b>🫁 Vivres (air, eau, nourriture)</b><div class="bar g" style="margin-top:6px"><i style="width:${lc ? ls / lc * 100 : 0}%"></i></div></div><span class="mono" style="font-size:12px">${(ls / (rate * DAY)).toFixed(1)} jours<br>${(rate * DAY).toFixed(2)} j-p/jour</span></div>`; }
    const lf = resTotal(v, 'LF'), lfc = resCap(v, 'LF'); if (lfc) h += `<div class="row"><div class="grow"><b>⛽ Ergols</b><div class="bar o" style="margin-top:6px"><i style="width:${lf / lfc * 100}%"></i></div></div><span class="mono" style="font-size:12px">${lf.toFixed(2)} t</span></div>`;
    const xe = resTotal(v, 'XE'), xec = resCap(v, 'XE'); if (xec) h += `<div class="row"><div class="grow"><b>🟣 Xénon</b><div class="bar" style="margin-top:6px"><i style="width:${xe / xec * 100}%"></i></div><div class="muted" style="font-size:11.5px">Propulsion électrique : accélère le temps pendant la poussée (jusqu'à ×1 000 dans le vide).</div></div><span class="mono" style="font-size:12px">${(xe * 1000).toFixed(0)} kg</span></div>`;
    const lh = resTotal(v, 'LH'), lhc = resCap(v, 'LH'); if (lhc) h += `<div class="row"><div class="grow"><b>❄ Ergols cryogéniques</b><div class="bar o" style="margin-top:6px"><i style="width:${lh / lhc * 100}%"></i></div><div class="muted" style="font-size:11.5px">${v._boil > 1e-6 ? '<span style="color:var(--warn)">Évaporation : −' + (v._boil * 1000).toFixed(1) + ' kg/jour</span> · ajoute un cryo-refroidisseur' : 'Pas d\'évaporation' + (partFlag(v, 'boilStop') ? ' (cryo-refroidisseur actif)' : '')}</div></div><span class="mono" style="font-size:12px">${lh.toFixed(2)} t</span></div>`;
    if (cryoCap(v)) { const zz = sleepers(v); h += `<div class="row"><div class="grow"><b>😴 Hibernation</b><div class="muted" style="font-size:12px">${zz.length ? zz.length + ' dormeur(s) : ' + zz.map(id => esc((G.crew.find(k => k.id === id) || { name: '?' }).name.split(' ')[0])).join(', ') + ' · ' + (v.sleepDays || 0).toFixed(1) + ' j' : 'Personne ne dort'} · ${cryoCap(v)} caisson(s)</div></div><button id="sSleep">${zz.length ? '⏰ Réveiller' : '😴 Endormir'}</button></div>`; }
    const stv = stageStats(v.parts, 0); h += `<div class="row"><div class="grow"><b>Δv restant (vide)</b></div><span class="mono">${stv.reduce((s, x) => s + x.dv, 0).toFixed(0)} m/s</span></div>`; }
  if (v.kind === 'ship') { const acts = [];
    if (v.docks && v.docks.length) acts.push('<button id="sUndock">🔓 Désamarrer le dernier module</button>');
    v.parts.forEach((p, i) => { if (p.branches) for (const sd in p.branches) if (p.branches[sd].parts.length) acts.push(`<button data-ub="${i}:${sd}">🔓 Détacher la branche ${sd === 'L' ? 'gauche' : 'droite'} (${p.branches[sd].parts.length} pièces)</button>`); });
    if (v.parts.length > 1) acts.push('<button id="sFuel">⛽ Transférer l\'ergol vers l\'étage actif</button>');
    const AP_ = astPart(v); if (AP_ && v.parts.length > 1) acts.push('<button id="sAst">🪨 Lâcher l\'astéroïde</button>');
    if (AP_) h += `<p class="muted" style="font-size:12px">🪨 ${esc(AP_.astName || 'Astéroïde')} · classe ${AP_.ast.cls} · ${Math.round(AP_.ast.rock + AP_.r.ORE)} t · minerai ${AP_.r.ORE.toFixed(1)} t${partFlag(v, 'drill') ? (partFlag(v, 'isru') ? ' · raffinage en ergol' : resCap(v, 'ORE') ? ' · extraction vers les conteneurs' : ' · ajoute une raffinerie ou un conteneur') : ' · ajoute une foreuse pour miner'}</p>`;
    if (resCap(v, 'ORE') > 0) h += `<p class="muted" style="font-size:12px">Conteneurs : ${resTotal(v, 'ORE').toFixed(2)} / ${resCap(v, 'ORE')} t de minerai (revendu 1 500 $/t sur Terra).</p>`;
    if (acts.length) h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">' + acts.join('') + '</div>';
    if ((v.docks && v.docks.length) || hasBranches(v)) { let nb = 0; v.parts.forEach(p => { if (p.branches) for (const sd in p.branches) if (p.branches[sd].parts.length) nb++; }); h += `<p class="muted" style="font-size:12px">Station : ${(v.docks || []).length + 1} modules sur l'axe principal${nb ? ' · ' + nb + ' branche' + (nb > 1 ? 's' : '') : ''} · ${seats(v)} places.</p>`; }
    const hs = hubSides(v); if (hs.length) h += `<p class="muted" style="font-size:12px">🔗 ${hs.length} port${hs.length > 1 ? 's' : ''} latéra${hs.length > 1 ? 'ux' : 'l'} libre${hs.length > 1 ? 's' : ''} sur les nœuds de jonction.</p>`;
    if (v.baseSize > 1) h += `<p class="muted" style="font-size:12px">Base : ${v.baseSize} modules reliés, ressources partagées.</p>`;
    if (partFlag(v, 'isru')) h += `<p class="muted" style="font-size:12px">Raffinerie ISRU : ${(v.landed || astPart(v)) && partFlag(v, 'drill') ? (resTotal(v, 'EC') > 1 ? 'en production' + (astPart(v) ? ' (astéroïde)' : '') : 'en attente d\'électricité') : 'doit être posée au sol ou ancrée à un astéroïde, avec une foreuse'} · ${(G.isruMade || 0).toFixed(2)} t produites hors de Terra.</p>`; }
  if (v.kind === 'ship' && (v._heat > 0 || partFlag(v, 'cool'))) { const eff = v._heatEff == null ? 1 : v._heatEff;
    h += `<div class="row"><div class="grow"><b>🌡 Chaleur</b><div class="bar ${eff < 1 ? 'o' : 'g'}" style="margin-top:6px"><i style="width:${Math.min(100, (v._heat || 0) / Math.max(1, v._cool || 4) * 100)}%"></i></div><div class="muted" style="font-size:12px">${eff < 1 ? '⚠ Surchauffe : réacteurs, foreuses et laboratoire tournent à ' + Math.round(eff * 100) + ' %. Ajoute des radiateurs.' : 'Température maîtrisée.'}</div></div><span class="mono" style="font-size:12px">${(v._heat || 0).toFixed(0)} kW produits<br>${(v._cool || 4).toFixed(0)} kW évacués</span></div>`; }
  if (v.kind === 'ship' && roverSpeed(v)) h += `<p class="muted" style="font-size:12px">🚙 Rover : ${roverSpeed(v).s} m/s, ${roverSpeed(v).ec.toFixed(2)} ⚡/s en roulant. Posé, utilise ⟲ ⟳ pour rouler. Distance parcourue : ${fmtD(v.odo || 0)}.</p>`;
  if (v.kind === 'ship' && wingArea(v)) h += `<p class="muted" style="font-size:12px">✈ Ailes : ${wingArea(v)} m². Dans l'atmosphère, lève le nez de 10 à 30° au-dessus de la trajectoire pour planer.</p>`;
  if (v.kind === 'ship' && coldFor(v)) h += '<p class="muted" style="font-size:12px;color:var(--bad)">❄ Loin d\'Hélios, les instruments sans chauffage ont gelé.</p>';
  if (v.kind === 'ship' && v.crew.length && v.o2) { const od = o2Days(v), tot = resTotal(v, 'O2'), cap = resCap(v, 'O2');
    h += `<div class="row"><div class="grow"><b>🫧 Oxygène</b><div class="bar ${od < 1 ? 'o' : 'g'}" style="margin-top:6px"><i style="width:${cap ? Math.min(100, tot / cap * 100) : 0}%"></i></div><div class="muted" style="font-size:12px">${tot.toFixed(2)} / ${cap} jours-personne · ${breathesAir(v) ? 'air de Terra respiré directement' : 'besoin ' + (v._o2Need || 0).toFixed(2) + ' pers., production ' + (v._o2Prod || 0).toFixed(2) + ' pers.'} · ${od === Infinity ? 'autonome' : od == null ? '—' : 'reste ' + (od < 1 ? fmtT(od * DAY) : od.toFixed(1) + ' j')}${partFlag(v, 'o2Gen') && resTotal(v, 'EC') < 0.5 ? '<br>⚠ Générateur à l\'arrêt : plus d\'électricité.' : ''}</div></div></div>`;
    const rr = radRate(v), sh = radShieldOf(v), st = G.storm && U().t >= G.storm.t0 && stormExposed(v);
    h += `<div class="row"><div class="grow"><b>☢ Radiations</b><div class="muted" style="font-size:12px">${(rr * 1000).toFixed(2)} mSv/j${st ? ' · <b style="color:var(--bad)">tempête solaire en cours</b>' : ''} · blindage ${Math.round(sh * 100)} %<br>${crewOf(v).map(k => esc(k.name.split(' ')[0]) + ' ' + ((k.dose || 0) * 1000).toFixed(0) + ' mSv').join(' · ')}${partFlag(v, 'dosi') && G.nextStorm ? '<br>Prochaine éruption prévue dans ' + fmtT(Math.max(0, G.nextStorm - U().t)) : ''}</div></div></div>`; }
  if (v.kind === 'ship') { const rs = MINED.filter(k => resCap(v, k) > 0), conv = [], b = BODIES[v.body]; forEachInst(v.parts, (p, d) => { if (d.conv || d.drill || d.scoop || d.isru) conv.push(d.name); });
    const known = (G.scanned && G.scanned[v.body]) || (v.landed && partFlag(v, 'drill'));
    if (rs.length || conv.length || known) { h += '<div class="sec">⛏ Ressources et industrie</div>';
      h += rs.map(k => `<div class="row" style="padding:6px 8px"><div style="width:22px">${RES_INFO[k].ic}</div><div class="grow" style="font-size:12.5px">${RES_INFO[k].name}<div class="bar g" style="margin-top:4px"><i style="width:${resTotal(v, k) / resCap(v, k) * 100}%"></i></div></div><span class="mono" style="font-size:11px">${resTotal(v, k).toFixed(2)} / ${resCap(v, k)} t</span></div>`).join('');
      if (conv.length) h += `<p class="muted" style="font-size:12px">Équipements : ${[...new Set(conv)].map(esc).join(', ')}.${v.body === 'terra' ? ' Terra : zones protégées, aucune extraction.' : ''}</p>`;
      if (known && v.body !== 'terra') { const loc = v.landed ? MINED.filter(k => resAb(v, k) > 0).map(k => RES_INFO[k].ic + ' ' + Math.round(resAb(v, k) * 100) + ' %').join(' · ') : '';
        h += `<p style="font-size:12px">${v.landed ? 'Ici : ' + (loc || 'rien d\'exploitable') : ''}</p>` + (G.scanned && G.scanned[v.body] ? biomeAbund(v.body).map(x => `<div class="mono muted" style="font-size:11px">${esc(x.bi || b.name)} : ${Object.keys(x.ab).map(k => RES_INFO[k].ic + Math.round(x.ab[k] * 100) + '%').join(' ') || '—'}</div>`).join('') : ''); }
      else if (v.body !== 'terra' && b.type !== 'star') h += '<p class="muted" style="font-size:12px">Ressources de cet astre inconnues : scanner Orbis en orbite, ou foreuse posée.</p>'; } }
  const ap = antPower(v);
  h += `<div class="row"><div class="grow"><b>📡 Communications</b><div class="muted" style="font-size:12px">${ap.p ? 'Puissance ' + fmtD(Math.sqrt(ap.p * dsnPower())) + ' vers Terra' + (ap.relay ? ' · relais' : '') : 'Aucune antenne'}<br>${v.signal ? 'Liaison établie' + (RT.commPath && RT.commPath.length > 2 ? ' via ' + (RT.commPath.length - 2) + ' relais' : ' en direct') + ' · signal ' + Math.round((v.sigQ == null ? 1 : v.sigQ) * 100) + ' % · transmission ' + txCost(v) + ' ⚡' : 'Pas de liaison avec Terra'}</div></div></div>`;
  if (v.crew.length) h += '<div class="sec">Équipage</div>' + crewOf(v).map(k => `<div class="row">${avatar(k, 36)}<div class="grow"><b>${esc(k.name)}</b><div class="muted" style="font-size:12px">${ROLES[k.role]} · <span class="stars">${'★'.repeat(stars(k.xp))}</span></div></div></div>`).join('');
  sheet('⚡ Systèmes', h, B => { const zs = B.querySelector('#sSleep'); if (zs) zs.onclick = () => { if (sleepers(v).length) wakeCrew(v); else { const e = sleepCrew(v); if (e) toast(e); else toast('😴 Équipage en hibernation.'); } sysSheet(); };
    const u = B.querySelector('#sUndock'); if (u) u.onclick = () => { undock(v); closeSheet(); GFX.flightCamReset(); };
    B.querySelectorAll('[data-ub]').forEach(e => e.onclick = () => { const [i, sd] = e.dataset.ub.split(':'); undockBranch(v, +i, sd); closeSheet(); });
    const sa = B.querySelector('#sAst'); if (sa) sa.onclick = () => { releaseAst(v); closeSheet(); };
    const f = B.querySelector('#sFuel'); if (f) f.onclick = () => { const a = transferFuel(v); toast(a > 0 ? '⛽ ' + a.toFixed(2) + ' t transférées.' : 'Aucun ergol à transférer.'); sysSheet(); }; });
}
$('#bVes').onclick = () => { const v = activeV(); if (!v) return; const L = loadedSet(v).filter(o => o !== v);
  sheet('⇄ Vaisseaux proches', (L.length ? L.map(o => `<div class="row"><div class="grow"><b>${esc(o.name)}</b><div class="muted" style="font-size:12px">${o.kind === 'eva' ? 'Astronaute' : o.kind === 'flag' ? 'Drapeau' : crewOf(o).length + ' à bord'} · ${fmtD(Math.hypot(o.x - v.x, o.y - v.y))}</div></div>${o.kind === 'ship' ? `<button data-tv="${o.id}" aria-label="Cibler">🎯</button>` : ''}<button data-sw="${o.id}">Basculer</button></div>`).join('') : '<p class="muted">Aucun vaisseau à moins de 2,5 km.</p>') + '<div style="margin-top:10px"><button id="toTrk">📡 Station de suivi</button></div>',
    B => { B.querySelectorAll('[data-tv]').forEach(e => e.onclick = () => { v.tgtV = +e.dataset.tv; closeSheet(); toast('🎯 Cible : ' + esc(vById(v.tgtV).name)); }); B.querySelectorAll('[data-sw]').forEach(e => e.onclick = () => { U().active = +e.dataset.sw; closeSheet(); RT.evaKey = null; GFX.flightCamReset(); applyModeUI(); }); B.querySelector('#toTrk').onclick = () => openTracking(); }); };
$('#bEva').onclick = () => { const v = activeV(); if (!v || v.kind !== 'ship' || !v.crew.length) return;
  if (facLevel('crew') < 2 && !(v.landed && v.body === 'terra') && !crewOf(v).some(k => k.status === 'stranded')) { toast('Sortie hors du sol de Terra : améliore le Centre des astronautes (niveau 2).'); return; }
  const go = id => { const e = startEVA(v, id); if (e) { closeSheet(); RT.evaKey = null; GFX.flightCamReset(); GFX.flightZoom(1); applyModeUI(); toast('🧑‍🚀 ' + esc(e.name) + ' sort du vaisseau.'); } };
  if (v.crew.length === 1) go(v.crew[0]); else sheet('🧑‍🚀 Sortie extravéhiculaire', crewOf(v).map(k => `<div class="row">${avatar(k, 36)}<div class="grow"><b>${esc(k.name)}</b></div><button data-ev="${k.id}">Sortir</button></div>`).join(''), B => B.querySelectorAll('[data-ev]').forEach(e => e.onclick = () => go(+e.dataset.ev))); };
$('#bTarget').onclick = () => { const v = activeV(); if (!v) return;
  const ves = U().vessels.filter(o => o !== v && !o.dead && o.kind === 'ship' && o.body === v.body);
  sheet('🎯 Cible', `<p class="muted" style="font-size:12px">La carte affiche l'approche minimale de la cible. Cible un vaisseau pour un rendez-vous et un amarrage.</p>` + (ves.length ? '<div class="sec">Vaisseaux autour de ' + BODIES[v.body].name + '</div>' + ves.map(o => `<div class="row"><div class="grow"><b>${esc(o.name)}</b><div class="muted" style="font-size:12px">${portList(o).length ? '🔗 ' + portList(o).length + ' port(s) libre(s) · ' : ''}${SITS[situation(o)]}</div></div><button data-tv="${o.id}" class="${v.tgtV === o.id ? 'btn-cyan' : ''}">${v.tgtV === o.id ? 'Ciblé' : 'Cibler'}</button></div>`).join('') + '<div class="sec">Corps célestes</div>' : '') + BODY_ORDER.filter(id => id !== 'helios' && id !== v.body).map(id => `<div class="row"><div class="grow"><b>${BODIES[id].name}</b><div class="muted" style="font-size:12px">${BODIES[id].desc}</div></div><button data-tg="${id}" class="${v.target === id ? 'btn-cyan' : ''}">${v.target === id ? 'Ciblé' : 'Cibler'}</button></div>`).join('') + (v.target || v.tgtV ? '<button id="tgOff">Retirer la cible</button>' : ''),
    B => { B.querySelectorAll('[data-tv]').forEach(e => e.onclick = () => { v.tgtV = +e.dataset.tv; RT.pred = null; closeSheet(); toast('🎯 Cible : ' + esc(vById(v.tgtV).name)); }); B.querySelectorAll('[data-tg]').forEach(e => e.onclick = () => { v.target = e.dataset.tg; RT.pred = null; closeSheet(); }); const o = B.querySelector('#tgOff'); if (o) o.onclick = () => { v.target = null; v.tgtV = null; RT.pred = null; closeSheet(); }; }); };
$('#bFocus').onclick = () => { const v = activeV(); if (v) GFX.mapFocusOn({ kind: 'vessel', id: v.id }); };
/* Nœuds de manœuvre */
$('#bNode').onclick = () => { const v = activeV(); if (!v || v.kind !== 'ship') return; if (facLevel('track') < 2) { toast('Nœuds de manœuvre : améliore la Station de suivi (niveau 2).'); return; } if (v.landed) { toast('Décolle d\'abord : un nœud se place sur une orbite.'); return; }
  const b = BODIES[v.body], el = orbitElems(v.x, v.y, v.vx, v.vy, b.mu), at = apsisTimes(el, b.mu); const dt = el.closed && el.ra < b.soi ? (at.tAp > 60 ? at.tAp : at.tAp + el.period) : 600;
  setNode(v, U().t + dt, 0, 0); RT.pred = null; $('#nodeEd').dataset.built = ''; renderNodeEd(); };
function renderNodeEd() {
  const v = activeV(), ed = $('#nodeEd'); if (!v || !v.node || !RT.map) { ed.classList.add('hidden'); ed.dataset.built = ''; $('#mapTools').classList.remove('up'); return; } ed.classList.remove('hidden');
  if (ed.dataset.built !== '1') {
    const row = (k, lab) => `<div class="nr"><span class="k">${lab}</span>${[-100, -10, -1].map(s => `<button data-n="${k}" data-s="${s}">${s}</button>`).join('')}<span class="nv" id="nv-${k}" style="width:64px;text-align:center">0</span>${[1, 10, 100].map(s => `<button data-n="${k}" data-s="${s}">+${s}</button>`).join('')}</div>`;
    ed.innerHTML = row('pro', 'Prograde') + row('rad', 'Radial') + row('nrm', 'Normal') +
      `<div class="nr"><span class="k">Moment</span><button data-t="-10">◀◀</button><button data-t="-1">◀</button><span class="nv" id="nv-t" style="flex:2;text-align:center">—</span><button data-t="1">▶</button><button data-t="10">▶▶</button></div>
      <div class="ni" id="nv-info"></div><div class="nr"><button id="nWarp" style="flex:2">⏩ Aller au nœud</button><button id="nDel" class="btn-danger" style="flex:1">Supprimer</button></div>`;
    ed.dataset.built = '1';
    ed.querySelectorAll('[data-n]').forEach(e => e.onclick = () => { const v = activeV(), n = v && v.node; if (!n) return; const k = e.dataset.n, s = +e.dataset.s; setNode(v, n.t, k === 'pro' ? n.pro + s : n.pro, k === 'rad' ? n.rad + s : n.rad, k === 'nrm' ? (n.nrm || 0) + s : n.nrm); RT.pred = null; updateNodeEd(); });
    ed.querySelectorAll('[data-t]').forEach(e => e.onclick = () => { const v = activeV(), n = v && v.node; if (!n) return; const el = orbitElems(v.x, v.y, v.vx, v.vy, BODIES[v.body].mu), step = clamp((el.closed ? el.period : 3600) / 360, 5, 1e6); setNode(v, Math.max(U().t + 10, n.t + (+e.dataset.t) * step), n.pro, n.rad, n.nrm); RT.pred = null; updateNodeEd(); });
    $('#nDel').onclick = () => { const v = activeV(); if (!v) return; v.node = null; if (v.sas === 'node') v.sas = 'stab'; RT.pred = null; renderNodeEd(); };
    $('#nWarp').onclick = () => { const v = activeV(), n = v && v.node; if (!n) return; const st = stageStats(v.parts, 0)[0], burn = st.thrust > 0 ? Math.hypot(n.pro, n.rad, n.nrm || 0) * geom(v.parts).M / st.thrust : 0; RT.warpTo = n.t - burn / 2 - 20; toast('⏩ Accélération jusqu\'au nœud.'); };
  }
  updateNodeEd();
}
function updateNodeEd() {
  $('#mapTools').classList.toggle('up', !$('#nodeEd').classList.contains('hidden'));
  const v = activeV(); if (!v || !v.node) return; const n = v.node;
  const dv = Math.hypot(n.pro, n.rad, n.nrm || 0), rem = Math.hypot(n.rem[0], n.rem[1], n.remN || 0), st = stageStats(v.parts, 0)[0], m = geom(v.parts).M, burn = st.thrust > 0 ? dv * m / st.thrust : Infinity;
  $('#nv-pro').textContent = n.pro.toFixed(0); $('#nv-rad').textContent = n.rad.toFixed(0); $('#nv-nrm').textContent = (n.nrm || 0).toFixed(0); $('#nv-t').textContent = fmtT(n.t - U().t, 'T−');
  const aft = RT.pred && RT.pred.after;
  $('#nv-info').innerHTML = `Δv <b>${dv.toFixed(1)} m/s</b>${rem < dv - 0.5 ? ' · reste <b>' + rem.toFixed(1) + '</b>' : ''} · durée ≈ <b>${isFinite(burn) ? burn.toFixed(0) + ' s' : '—'}</b> · ${st.dv >= dv ? 'Δv étage suffisant' : '<span style="color:var(--bad)">Δv étage insuffisant (' + st.dv.toFixed(0) + ')</span>'}${aft ? '<br>Après : ' + aft : ''}`;
}
/* ---------------- Prédiction & libellés de carte ---------------- */
const SEGC = ['#57c7ff', '#ffb347', '#b58cff', '#7dffb0'], NODEC = ['#ff8a3d', '#ffd34d', '#ff7bd5', '#ffffff'];
const MSEG = () => facLevel('track') >= 2 ? 4 : 1;
function predFor(v) {
  const t = U().t, out = { paths: [], marks: [], after: null, nodeAbs: null }; if (!v || v.landed || v.kind === 'flag') return out;
  const anchorFor = (sg) => (sg.body === v.body || isAncestor(sg.body, v.body)) ? { body: sg.body, t: null } : { body: sg.body, t: sg.t0 };
  const addChain = (segs, cols, tag) => { segs.forEach((sg, i) => { const an = anchorFor(sg), P3 = (x, y) => to3(sg.pl, x, y), pts = sg.pl ? sg.pts.map(q => P3(q[0], q[1])) : sg.pts; out.paths.push({ pts, anchor: an, color: cols[Math.min(i, cols.length - 1)] });
    const mk = (x, y, o) => { const q = P3(x, y); o.x = q[0]; o.y = q[1]; o.z = q[2]; out.marks.push(o); };
    for (const m of sg.marks) mk(m.x, m.y, { an, text: m.label, cls: m.kind });
    if (sg.pl && !sg.end && sg.el && sg.el.closed) { const N = from3(sg.pl, Math.cos(sg.pl[1]), Math.sin(sg.pl[1]), 0), th = Math.atan2(N[1], N[0]), e = sg.el, ri = a => e.p / (1 + e.e * Math.cos(e.dir * (a - e.argp))), deg = (inclOf(sg.pl, sg.s0) * 180 / Math.PI).toFixed(1);
      for (const [a, nm] of [[th, 'NA'], [th + Math.PI, 'ND']]) { const r = ri(a); if (r > 0 && isFinite(r)) mk(r * Math.cos(a), r * Math.sin(a), { an, text: nm + ' · ' + deg + '°', cls: 'enc' }); } }
    const last = sg.pts[sg.pts.length - 1];
    if (last && sg.end === 'enter') { const nx = segs[i + 1]; mk(last[0], last[1], { an, text: 'Rencontre ' + (nx ? BODIES[nx.body].name : ''), cls: 'enc' }); }
    if (last && sg.end === 'impact') mk(last[0], last[1], { an, text: 'Impact ' + BODIES[sg.body].name, cls: 'imp' });
    if (last && sg.end === 'exit' && i === segs.length - 1) mk(last[0], last[1], { an, text: 'Sortie de ' + BODIES[sg.body].name, cls: 'enc' });
    if (sg.closest && v.target && !segs.some(s => s.body === v.target)) mk(sg.closest.x, sg.closest.y, { an: { body: sg.body, t: null }, text: 'Approche ' + fmtD(sg.closest.d) + ' · ' + fmtT(sg.closest.t - t, 'T+'), cls: 'ca', fixedT: sg.closest.t }); }); };
  if (v.node && v.node.t > t) {
    const A = predictChain(stateAt(v, t), v.body, t, { maxSeg: MSEG(), target: v.target, tEnd: v.node.t, pl: v.pl }); addChain(A, SEGC);
    const ns = chainStateAt(A, v.node.t);
    if (ns) { const aft = nodeApply(ns, v.node, v), B = predictChain(aft.s, ns.body, v.node.t, { maxSeg: MSEG(), target: v.target, pl: aft.pl }); addChain(B, NODEC);
      const an = anchorFor({ body: ns.body, t0: v.node.t }), ap = an.body === 'helios' ? { x: 0, y: 0 } : bodyAbs(BODIES[an.body], an.t != null ? an.t : t), n3 = to3(ns.pl, ns.s[0], ns.s[1]); out.nodeAbs = { x: ap.x + n3[0], y: ap.y + n3[1], z: n3[2], an, rx: ns.s[0], ry: ns.s[1] };
      const e2 = B[0] && B[0].el, bb = B[0] && BODIES[B[0].body]; if (e2) out.after = 'Pe <b>' + fmtD(e2.rp - bb.R) + '</b> · Ap <b>' + (e2.closed && e2.ra < bb.soi ? fmtD(e2.ra - bb.R) : 'évasion') + '</b>' + (B.length > 1 && B[0].end === 'enter' ? ' · rencontre <b>' + BODIES[B[1].body].name + '</b>' : '');
      out.marks.push({ an, x: n3[0], y: n3[1], z: n3[2], text: 'Nœud · ' + Math.hypot(v.node.pro, v.node.rad, v.node.nrm || 0).toFixed(0) + ' m/s', cls: 'node' }); }
  } else {
    addChain(predictChain(stateAt(v, t), v.body, t, { maxSeg: MSEG(), target: v.target, pl: v.pl }), SEGC);
    if (v.node && v.node.rem) { const aft = nodeApply({ s: stateAt(v, t), pl: v.pl }, { vec: v.node.rem, nrm: v.node.remN || 0 }, v); addChain(predictChain(aft.s, v.body, t, { maxSeg: 3, target: v.target, pl: aft.pl }), NODEC); }
  }
  const tg = v.tgtV ? vById(v.tgtV) : null;
  if (tg && tg.body === v.body && !tg.dead && !tg.landed) { const b = BODIES[v.body], s0 = stateAt(v, t), q0 = stateIn(tg, t, v.pl), e1 = orbitElems(...s0, b.mu), e2 = orbitElems(...q0, b.mu), T = Math.min(Math.max(e1.period, e2.period), 4 * DAY) || 3600; let best = null;
    for (let i = 1; i <= 360; i++) { const tt = T * i / 360, a = kepler(...s0, tt, b.mu), c = kepler(...q0, tt, b.mu), d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (!best || d < best.d) best = { d, tt, a, c }; }
    if (best) { const an = { body: v.body, t: null }; out.marks.push({ an, x: best.a[0], y: best.a[1], text: 'Approche ' + fmtD(best.d) + ' · ' + fmtT(best.tt, 'T+'), cls: 'ca' }); out.marks.push({ an, x: best.c[0], y: best.c[1], text: '◌ ' + tg.name, cls: 'ca' }); } }
  return out;
}
const LBL = new Map();
function setLabels(list) {
  const box = $('#mapLabels'), keep = new Set();
  for (const it of list) { let el = LBL.get(it.key); if (!el) { el = document.createElement('div'); box.appendChild(el); LBL.set(it.key, el); if (it.tap) el.addEventListener('pointerup', e => { e.stopPropagation(); const f = el._tap; f && f(); }); }
    el._tap = it.tap; el.className = 'ml ' + it.cls; el.textContent = it.text; el.style.left = it.x + 'px'; el.style.top = it.y + 'px'; keep.add(it.key); }
  for (const [k, el] of LBL) if (!keep.has(k)) { el.remove(); LBL.delete(k); }
}
function mapLabels(sel, onVessel) {
  const t = U().t, L = [], P = (x, y, z) => GFX.mapProject(x, y, z), [W, H] = appSize(), on = p => p.vis && p.x > -40 && p.y > -40 && p.x < W + 40 && p.y < H + 40;
  const LSY = activeV() ? vSys(activeV()) : 'helios';
  for (const id of BODY_ORDER) { const b = BODIES[id]; if (b.sys !== LSY) continue; const a = bodyAbs(b, t), p = P(a.x, a.y); if (!on(p)) continue;
    if (b.parent && b.type === 'moon') { const pa = bodyAbs(BODIES[b.parent], t), pp = P(pa.x, pa.y); if (Math.hypot(pp.x - p.x, pp.y - p.y) < 26) continue; }
    L.push({ key: 'b' + id, x: p.x, y: p.y + 14, text: b.name, cls: 'body' + (sel && sel.target === id ? ' tgt' : ''), tap: () => { GFX.mapFocusOn({ kind: 'body', id }, GFX.mapDefaultDist(id)); } }); }
  for (const v of U().vessels) { if (v.dead || vSys(v) !== LSY) continue; const a = vAbs(v, t), p = P(a.x, a.y, a.z); if (!on(p)) continue; const me = sel && v.id === sel.id;
    if (!me && v.kind === 'flag' && GFX.MP.dist > 3000) continue;
    L.push({ key: 'v' + v.id, x: p.x, y: p.y - 12, text: v.kind === 'flag' ? '🚩' : v.name, cls: 'ves' + (me ? ' me' : ''), tap: () => onVessel(v) }); }
  const pr = RT.pred; if (pr) pr.marks.forEach((m, i) => { const ab = m.an.body === 'helios' ? { x: 0, y: 0 } : bodyAbs(BODIES[m.an.body], m.an.t != null ? m.an.t : (m.fixedT != null ? m.fixedT : t)); const p = P(ab.x + m.x, ab.y + m.y, m.z); if (on(p)) L.push({ key: 'm' + i + m.cls, x: p.x, y: p.y + (({ node: -30, pe: 14, ap: -14, enc: -16, imp: 14, ca: 16 })[m.cls] || 0), text: m.text, cls: m.cls }); });
  setLabels(L);
}
function pushPaths(pr) { GFX.mapSetPaths(pr.paths); }

/* ======================================================================
   STATION DE SUIVI
   ====================================================================== */
const TRK = { sel: null };
function openTracking() {
  closeModal(); closeSheet(); U().active = null; RT.map = false; RT.warp = 0; RT.debris.length = 0; RT.pred = null; updateWarpHud(); save();
  show('track'); $('#mapLabels').classList.remove('hidden'); GFX.mapFocusOn({ kind: 'body', id: 'terra' }, GFX.mapDefaultDist('terra')); TRK.sel = null; renderTrkList();
}
function renderTrkList() {
  const vs = U().vessels.filter(v => !v.dead); const t = U().t;
  const icon = v => isAst(v) ? '☄' : v.kind === 'flag' ? '🚩' : v.kind === 'eva' ? '🧑‍🚀' : v.landed && v.parts.some(p => p.id === 'baseHab') ? '🏕' : v.docks && v.docks.length ? '🛸' : v.crew.length ? '👩‍🚀' : antPower(v).relay ? '📡' : '🛰';
  let h = vs.length ? '' : '<p class="muted">Aucun vaisseau en vol. Lance une fusée depuis le hangar.</p>';
  for (const v of vs) { const sel = TRK.sel === v.id, el = v.landed ? null : orbitElems(...stateAt(v, t), BODIES[v.body].mu);
    h += `<div class="row${sel ? ' sel' : ''}" data-v="${v.id}"><div style="font-size:20px;width:26px;text-align:center">${icon(v)}</div><div class="grow"><b>${esc(v.name)}</b><div class="muted" style="font-size:12px">${BODIES[v.body].name} · ${v.kind === 'flag' ? 'drapeau' : SITS[situation(v)]}${el && el.closed ? ' · Pe ' + fmtD(el.rp - BODIES[v.body].R) : ''}${v.crew.length ? ' · ' + v.crew.length + ' à bord' : ''}</div></div>
      ${sel ? `${v.kind !== 'flag' ? `<button class="btn-accent" data-fly="${v.id}">Piloter</button>` : ''}<button class="btn-danger" data-del="${v.id}" aria-label="Terminer">✕</button>` : ''}</div>`; }
  $('#trkList').innerHTML = h;
  $$('#trkList [data-v]').forEach(e => e.onclick = ev => { if (ev.target.closest('button')) return; trkSelect(+e.dataset.v); });
  $$('#trkList [data-fly]').forEach(e => e.onclick = () => { U().active = +e.dataset.fly; enterFlight(); });
  $$('#trkList [data-del]').forEach(e => e.onclick = () => { const v = vById(+e.dataset.del); if (!v) return; const onT = v.landed && v.body === 'terra';
    modal(`<h2>${onT ? 'Récupérer' : 'Terminer'} « ${esc(v.name)} » ?</h2><p>${onT ? 'Le vaisseau est posé sur Terra : il sera récupéré.' : v.crew.length ? 'L\'équipage à bord sera porté disparu.' : 'Le vaisseau sera supprimé.'}</p>`, [{ label: 'Non' }, { label: 'Confirmer', cls: 'btn-danger', fn: () => { if (onT) { const r = recoverVessel(v); if (r) showRecovery(v, r); return; } terminateVessel(v); TRK.sel = null; renderTrkList(); } }]); });
}
TRK.net = true;
function netcomPanel() {
  const t = U().t, rel = U().vessels.filter(v => v.kind === 'ship' && !v.dead && antPower(v).relay), dsn = dsnPower();
  let h = `<h2>📡 Réseau Netcom</h2><p class="muted" style="font-size:12px">Station au sol (DSN) niveau ${facLevel('track')} : puissance ${dsn.toExponential(0)}. Portée d'une liaison = √(P₁ × P₂). La qualité baisse avec la distance : plus elle est faible, plus la transmission coûte d'électricité.</p>`;
  h += '<div class="sec">Portées utiles</div>' + [['Capsule ↔ DSN', 5e3, dsn], ['Écho ↔ DSN', 5e5, dsn], ['Pinson ↔ DSN', 1e9, dsn], ['Héron ↔ DSN', 2e9, dsn], ['Capsule ↔ Pinson', 5e3, 1e9], ['Écho ↔ Pinson', 5e5, 1e9], ['Pinson ↔ Pinson', 1e9, 1e9]].map(([n, a, b]) => `<div class="row" style="padding:4px 8px"><div class="grow" style="font-size:12.5px">${n}</div><span class="mono">${fmtD(Math.sqrt(a * b))}</span></div>`).join('');
  h += `<div class="sec">Relais en service · ${rel.length}</div>`;
  if (!rel.length) h += '<p class="muted" style="font-size:12px">Aucun relais. Débloque « Réseau Netcom » (20 🔬) et lance le modèle « Relais Pinson ».</p>';
  const byBody = {}; for (const v of rel) (byBody[v.body] = byBody[v.body] || []).push(v);
  for (const b in byBody) { const B = BODIES[b], L = byBody[b].map(v => { const s = stateAt(v, t), el = v.landed ? null : orbitElems(...s, B.mu); if (el && el.closed) el.T = TAU * Math.sqrt(el.a ** 3 / B.mu); return { v, ang: Math.atan2(s[1], s[0]), el, c: commSolve(v) }; }).sort((a, c) => a.ang - c.ang);
    h += `<h3>${B.name}</h3>`;
    L.forEach((o, i) => { const nx = L[(i + 1) % L.length], gap = L.length > 1 ? ((nx.ang - o.ang + TAU) % TAU) * 180 / Math.PI : null;
      h += `<div class="row" style="padding:6px 8px"><div style="width:22px">${o.c.ok ? '🟢' : '🔴'}</div><div class="grow"><b style="font-size:13px">${esc(o.v.name)}</b><div class="mono muted" style="font-size:10.5px">${o.el && o.el.closed ? 'alt. ' + fmtD((o.el.rp + o.el.ra) / 2 - B.R) + ' · période ' + fmtT(o.el.T) + ' · exc. ' + o.el.e.toFixed(3) : 'posé ou trajectoire ouverte'}${gap != null ? ' · écart ' + gap.toFixed(0) + '°' : ''}</div></div><span class="mono" style="font-size:11px">${o.c.ok ? Math.round(o.c.q * 100) + ' %' : '—'}</span></div>`; });
    if (L.length >= 2) { const Ts = L.map(o => o.el && o.el.closed ? o.el.T : 0).filter(x => x), dT = Ts.length > 1 ? (Math.max(...Ts) - Math.min(...Ts)) / Math.max(...Ts) : 0;
      if (dT > 0.01) h += `<p class="muted" style="font-size:12px;color:var(--warn)">⚠ Périodes différentes de ${(dT * 100).toFixed(1)} % : les relais vont dériver. Ajuste-les à la même période.</p>`; } }
  const rT = BODIES.terra.R, rS = BODIES.selene.R;
  h += `<div class="sec">Constellation conseillée</div><p style="font-size:12.5px">Pour que <b>n</b> relais sur une même orbite se voient par-dessus l'astre : rayon ≥ R / cos(180°/n). Avec 3 relais espacés de <b>120°</b> : altitude ≥ R.</p>
    <div class="row" style="padding:6px 8px"><div class="grow" style="font-size:12.5px">Terra · 3 relais (Minara, orbites hautes)</div><span class="mono">≥ ${fmtD(rT)} · idéal 25 000–35 000 km</span></div>
    <div class="row" style="padding:6px 8px"><div class="grow" style="font-size:12.5px">Séléné · 3 relais (face cachée)</div><span class="mono">≥ ${fmtD(rS)}</span></div>
    <div class="row" style="padding:6px 8px"><div class="grow" style="font-size:12.5px">Séléné · 4 relais</div><span class="mono">≥ ${fmtD(rS / Math.cos(Math.PI / 4) - rS)}</span></div>
    <p class="muted" style="font-size:12px">Astuce : place le premier relais, puis lance les suivants sur une orbite de transfert dont la période vaut 2/3 ou 4/3 de la période finale : à chaque passage, l'écart grandit de 120°.</p>`;
  h += '<div class="sec">Couverture actuelle</div>' + netCoverage().map(c => `<div class="row" style="padding:6px 8px"><div style="width:22px">${c.pct >= 0.99 ? '🟢' : c.pct > 0 ? '🟡' : '🔴'}</div><div class="grow" style="font-size:12.5px">${c.name}</div><span class="mono" style="font-size:11px">${Math.round(c.pct * 100)} %${c.pct ? ' · ' + Math.round(c.q * 100) + ' % sig.' : ''}</span></div>`).join('');
  modal(h, [{ label: TRK.net ? 'Masquer le réseau' : 'Afficher le réseau', fn: () => { TRK.net = !TRK.net; RT.pred = null; } }, { label: 'Fermer', cls: 'btn-accent' }]);
}
$('#tNet').onclick = netcomPanel;
function trkSelect(id) { TRK.sel = id; const v = vById(id); if (v) { GFX.mapFocusOn({ kind: 'vessel', id }, Math.max(GFX.mapDefaultDist(v.body) * 0.4, 50)); RT.pred = null; } renderTrkList(); }
$('#tBack').onclick = () => { GFX.mapSetNet(null); show('center'); };

/* ======================================================================
   GESTES SUR LE CANVAS 3D
   ====================================================================== */
(() => {
  const gl = $('#gl'), pts = new Map(); let d0 = 0, last = null, moved = 0, mid = null, t0 = 0, multi = false;
  // Les écrans (vol, carte, hangar) sont posés au-dessus du canevas : un toucher dans le vide les vise, on le relaie à la vue 3D.
  const zones = [gl, $('#scr-flight'), $('#scr-hangar'), $('#scr-track')];
  const on = (t, fn) => zones.forEach(z => z.addEventListener(t, e => { if (e.currentTarget !== gl && e.target !== e.currentTarget && !pts.has(e.pointerId)) return; fn(e); }, t === 'wheel' ? { passive: false } : undefined));
  on('pointerdown', e => { if (!pts.size) { t0 = performance.now(); multi = false; } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { gl.setPointerCapture(e.pointerId); } catch (x) { } last = { x: e.clientX, y: e.clientY }; moved = 0;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); HU.drag = null; multi = true; }
    if (screen === 'hangar' && pts.size === 1) { const hit = GFX.hangarPick(e.clientX, e.clientY); if (hit) HU.drag = { kind: hit.rad !== undefined ? 'rad' : 'stack', i: hit.idx, j: hit.rad, x0: e.clientX, y0: e.clientY, started: false }; } });
  on('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (mid) { const mx = (m.x - mid.x) / innerHeight, my = (m.y - mid.y) / innerHeight; if (screen === 'hangar') GFX.hangarMove(-mx * 0.9, my * 0.9, 0); else if (screen === 'track' || RT.map) GFX.mapPanBy(-mx * 1.2, my * 1.2); else if (screen === 'flight') GFX.flightPanBy(-mx * 2, my * 2); } mid = m;
      if (d0 > 0 && d > 16) { const f = clamp(d / d0, 0.5, 2); d0 = d; if (screen === 'hangar') GFX.hangarZoom(f); else if (screen === 'track' || RT.map) GFX.mapZoom(f); else GFX.flightZoom(1 / f); } return; }
    if (!last) return; const dx = e.clientX - last.x, dy = e.clientY - last.y; last = { x: e.clientX, y: e.clientY }; moved += Math.abs(dx) + Math.abs(dy);
    if (screen === 'hangar') { if (HU.drag) return; GFX.hangarOrbit(dx, dy); }
    else if (screen === 'track' || (screen === 'flight' && RT.map)) GFX.mapOrbit(dx, dy);
    else if (screen === 'flight') GFX.flightOrbit(dx, dy); });
  const up = e => { if (!pts.has(e.pointerId)) return; const tap = e.type === 'pointerup' && pts.size === 1 && !multi && moved < 10 && performance.now() - t0 < 450; pts.delete(e.pointerId); if (pts.size < 2) { d0 = 0; mid = null; } if (!pts.size) last = null;
    if (!tap) return; const now = performance.now();
    if (t0 - lastTap < 350 && Math.hypot(e.clientX - lastXY[0], e.clientY - lastXY[1]) < 40) { lastTap = 0; camReset(); toast('◎ Vue recentrée'); return; }
    lastTap = now; lastXY = [e.clientX, e.clientY];
    if (screen === 'flight' && !RT.map && !modalOpen) partTap(e.clientX, e.clientY); };
  let lastTap = 0, lastXY = [0, 0];
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  on('wheel', e => { e.preventDefault(); const f = e.deltaY < 0 ? 1.15 : 1 / 1.15; if (screen === 'hangar') { if (e.shiftKey) GFX.hangarPan(e.deltaY); else GFX.hangarZoom(f); } else if (screen === 'track' || RT.map) GFX.mapZoom(f); else if (screen === 'flight') GFX.flightZoom(1 / f); });
})();

/* ======================================================================
   TOUCHER UNE PIÈCE EN VOL : fiche d'information
   ====================================================================== */
function instAt(v, path) { let parts = v.parts, p = null; for (const e of path) { p = parts[e.i]; if (!p) return null; if (e.side) { const br = p.branches && p.branches[e.side]; if (!br) return null; parts = br.parts; } else if (e.j !== undefined) { p = (p.rad || [])[e.j]; if (!p) return null; } } return p; }
function partTap(x, y) {
  const h = GFX.flightPick(x, y); if (!h) { if (RT.sheet === 'part') closeSheet(); return; }
  const v = vById(h.vid); if (!v) return; Snd.click && Snd.click();
  RT.partSel = { vid: h.vid, path: h.path, obj: h.obj }; GFX.flightSelect(h.obj); RT.sheet = 'part'; partSheet(); }
const RES_LBL = { LF: ['🛢', 'Ergol', 't'], SF: ['🧨', 'Poudre', 't'], EC: ['⚡', 'Électricité', ''], LS: ['🥫', 'Vivres et eau', 'j'], O2: ['🫧', 'Oxygène', 'j'], ORE: ['🪨', 'Minerai', 't'], ICE: ['🧊', 'Glace', 't'], MET: ['🔩', 'Métaux', 't'], GAS: ['💨', 'Gaz', 't'], HE3: ['✨', 'Hélium-3', 't'], XE: ['🟣', 'Xénon', 't'], LH: ['❄', 'Ergols cryogéniques', 't'], PRT: ['⚙', 'Pièces fabriquées', 't'], CRY: ['💎', 'Cristaux d\'Astrée', 't'], BGZ: ['🔷', 'Gaz bleu', 't'] };
function partSheet(refresh) {
  const S = RT.partSel; if (!S) return; const v = vById(S.vid); if (!v || v.dead) { closeSheet(); return; }
  const act = activeV(), mine = act && act.id === v.id, far = act && !mine ? Math.hypot(v.x - act.x, v.y - act.y) : 0;
  let title, h = '';
  if (v.kind === 'eva') { const k = crewOf(v)[0]; title = '👩‍🚀 ' + (k ? k.name : 'Astronaute');
    h += `<p class="muted" style="margin-top:0">En sortie extravéhiculaire${far ? ' · à ' + fmtD(far) : ''}${k ? ' · ' + ROLES[k.role] + ' · ' + '★'.repeat(stars(k.xp)) : ''}</p>`;
    if (v.eva) h += `<div class="row"><div class="grow">🎒 Propulseur dorsal</div><span class="mono">${Math.round(v.eva.fuel / 60 * 100)} %</span></div>` + (v.eva.o2 != null ? `<div class="row"><div class="grow">🫧 Air de la combinaison</div><span class="mono">${breathesAir(v) ? 'air libre' : fmtT(v.eva.o2)}</span></div>` : '') + (k && k.dose ? `<div class="row"><div class="grow">☢ Dose reçue</div><span class="mono">${(k.dose * 1000).toFixed(0)} mSv</span></div>` : '');
  } else if (v.kind === 'flag') { title = '🚩 Drapeau'; h += `<p>${esc(v.name)}${far ? ' · à ' + fmtD(far) : ''}</p>`; }
  else { const p = S.path ? instAt(v, S.path) : null; if (!p) { closeSheet(); return; } const d = PARTS[p.id], n = p.n || 1;
    title = d.name + (n > 1 ? ' ×' + n : '');
    h += `<div style="display:flex;gap:12px;align-items:center"><img alt="" src="${GFX.thumb(p.id)}" style="width:64px;height:64px;flex:none"><div class="grow"><div class="muted" style="font-size:12.5px">${d.desc || ''}</div><div class="mono" style="font-size:11px;margin-top:4px;color:var(--cyan)">${partSpec(p, d, n)}</div></div></div>`;
    h += `<div class="muted" style="font-size:11.5px;margin:8px 0 2px">Sur « ${esc(v.name)} »${far ? ' · à ' + fmtD(far) : mine ? ' · vaisseau actif' : ''}</div>`;
    // état
    const st = []; const on = (RT.engOn[v.id] || []).includes(p);
    if (d.thrust) st.push(on ? '<span class="tag ok">🔥 Moteur allumé</span>' : '<span class="tag">Moteur éteint</span>');
    if (d.chute) st.push('<span class="tag' + (v.chute === 'stowed' ? '' : ' ok') + '">🪂 ' + ({ stowed: 'Replié', armed: 'Armé', semi: 'Semi-déployé', full: 'Déployé', cut: 'Largué' }[v.chute] || v.chute) + '</span>');
    if (d.exp) st.push(p.used ? '<span class="tag ok">🔬 Données recueillies</span>' : '<span class="tag">🔬 Prête</span>');
    if (d.dock) st.push('<span class="tag">🔗 Port ' + String(d.w).replace('.', ',') + ' m' + (d.cbm ? ' · CBM' : '') + '</span>');
    if (d.crew) { const C = crewOf(v); st.push('<span class="tag">👩‍🚀 ' + C.length + ' à bord du vaisseau</span>'); }
    if (p.ast) st.push('<span class="tag wa">☄ Astéroïde agrippé</span>');
    if (d.cryo) { const zz = sleepers(v); st.push('<span class="tag' + (zz.length ? ' ok' : '') + '">😴 ' + (zz.length ? zz.length + ' en hibernation · ' + (v.sleepDays || 0).toFixed(1) + ' j' : 'caissons vides') + '</span>'); }
    if (d.r.LH && v._boil > 1e-6) st.push('<span class="tag wa">❄ évaporation −' + (v._boil * 1000).toFixed(1) + ' kg/j</span>');
    if (d.sail) { const b = BODIES[v.body], open = !v.landed && depOn(v) && (!b.atmo || altOf(v) > b.atmo), f = open ? (v._sailF != null ? v._sailF : sunFactor(v)) : 0, cs = v._sailCos != null ? v._sailCos : 1, inc = Math.round(cs * cs * 100);
      st.push('<span class="tag' + (open ? ' ok' : '') + '">⛵ ' + (open ? 'Voile déployée · ' + (d.thrust * Math.min(f, 25) * cs * cs).toFixed(2) + ' kN · face au soleil ' + inc + ' %' + (v.sailDv ? ' · ' + v.sailDv.toFixed(0) + ' m/s gagnés' : '') : !depOn(v) ? 'Repliée : touche 📡 pour la déployer (dans le vide)' : 'Repliée (se déploie dans le vide)') + '</span>');
      if (open) st.push('<span class="tag">☀ La lumière pousse à l\'opposé du soleil. Incline la voile à ~35° pour accélérer sur ton orbite (spirale vers l\'extérieur) ou dans l\'autre sens pour descendre vers Hélios.</span>'); }
    if (d.ion && !d.sail) st.push('<span class="tag">⚡ ' + (d.ion * n) + ' ⚡/s à plein régime</span>');
    if (st.length) h += `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${st.join('')}</div>`;
    // contenu
    const R = Object.keys(p.r || {}).filter(k => (d.r[k] || 0) > 0);
    if (R.length) { h += '<div class="sec">Contenu</div>'; for (const k of R) { const cap = d.r[k] * n, q = p.r[k] || 0, f = cap > 0 ? q / cap : 0, L = RES_LBL[k] || [k, k, ''];
      h += `<div class="row" style="padding:6px 8px"><div class="grow">${L[0]} ${L[1]}<div class="bar${f < 0.15 ? ' r' : ''}" style="margin-top:5px"><i style="width:${(f * 100).toFixed(1)}%"></i></div></div><span class="mono" style="font-size:11px;min-width:92px;text-align:right">${q.toFixed(q < 10 ? 2 : 1)} / ${+cap.toFixed(2)} ${L[2]}</span></div>`; } }
    if (d.crew && crewOf(v).length) h += '<div class="sec">Équipage</div>' + crewOf(v).map(k => `<div class="row" style="padding:6px 8px">${avatar(k, 32)}<div class="grow"><b style="font-size:13px">${esc(k.name)}</b><div class="muted" style="font-size:11.5px">${ROLES[k.role]}${k.dose ? ' · ☢ ' + (k.dose * 1000).toFixed(0) + ' mSv' : ''}</div></div></div>`).join('');
    if (d.bay) { const B = bayContents(p.id, p.cfg); h += '<div class="sec">Soute</div>' + (B.length ? B.map(x => `<div class="row" style="padding:5px 8px"><div class="grow" style="font-size:12.5px">${EXPS[x] ? EXPS[x].name : x}</div></div>`).join('') : '<p class="muted">Vide.</p>'); }
    if (d.lab && v.kind === 'ship') h += `<div class="sec">Laboratoire</div><div class="row" style="padding:6px 8px"><div class="grow">🧪 Résultats<div class="bar" style="margin-top:5px"><i style="width:${Math.min(100, (v.labSci || 0) / Math.max(1e-9, labCap(v)) * 100).toFixed(1)}%"></i></div></div><span class="mono" style="font-size:11px">${(v.labSci || 0).toFixed(1)} / ${labCap(v).toFixed(0)} 🔬${v._labRate ? ' · ' + v._labRate.toFixed(2) + '/j' : ''}</span></div>`;
  }
  const btns = [];
  if (!mine && v.kind !== 'flag') btns.push(`<button data-pa="sw" class="btn-cyan">Basculer sur ce vaisseau</button>`);
  if (!mine && v.kind === 'ship' && act) btns.push(`<button data-pa="tg">🎯 Cibler</button>`);
  if (mine && v.kind === 'ship') { const p = S.path ? instAt(v, S.path) : null, d = p && PARTS[p.id];
    if (d) { if (d.chute && v.chute === 'stowed') btns.push(`<button data-pa="chute" class="btn-cyan">☂ Armer le parachute</button>`);
      const its = availableExps(v).map((it, i) => ({ it, i })).filter(o => o.it.src === p || o.it.part === p || o.it.bay === p);
      its.forEach(o => btns.push(`<button data-pa="exp" data-ix="${o.i}"${o.it.s && !(o.it.src && o.it.src.used) ? ' class="btn-cyan"' : ' disabled'}>🔬 ${esc(EXPS[o.it.exp] ? EXPS[o.it.exp].name : o.it.exp)}</button>`));
      if (d.crew && v.crew.length) btns.push(`<button data-pa="eva">🧑‍🚀 Sortie EVA</button>`);
      if (d.lab && (v.labSci || 0) >= 0.1) btns.push(`<button data-pa="lab">📡 Transmettre ${(v.labSci || 0).toFixed(1)} 🔬</button>`);
      if (d.dock && v.docks && v.docks.length) btns.push(`<button data-pa="undock" class="btn-danger">🔓 Désamarrer</button>`);
      if (d.cryo) { if (sleepers(v).length) btns.push(`<button data-pa="wake" class="btn-cyan">⏰ Réveiller l'équipage</button>`); else { btns.push(`<button data-pa="sleep" class="btn-cyan">😴 Endormir les passagers</button>`); if (probeLevel(v) > 0) btns.push(`<button data-pa="sleepAll">😴 Tout le monde</button>`); } } }
    btns.push(`<button data-pa="sys">⚡ Systèmes</button>`, `<button data-pa="sci">🔬 Science</button>`); }
  h += btns.length ? `<div class="pfa">${btns.join('')}</div>` : '';
  h += '<p class="muted" style="font-size:11px;margin:10px 0 0">Touche une autre pièce pour changer · glisse pour tourner la vue · pince pour zoomer.</p>';
  if (refresh) { if ($('#sheet').classList.contains('hidden') || RT.sheetDown || h === RT.partH) return; RT.partH = h; $('#sheetT').textContent = title; const B = $('#sheetB'), sc = B.scrollTop; B.innerHTML = h; B.scrollTop = sc; partBtns(B, v); return; }
  RT.partH = h; sheet(title, h, B => partBtns(B, v)); $('#sheet').classList.add('pl'); }
function partBtns(B, v) { B.querySelectorAll('[data-pa]').forEach(e => e.onclick = () => { const k = e.dataset.pa, act = activeV();
  if (k === 'sw') { closeSheet(); U().active = v.id; RT.evaKey = null; GFX.flightCamReset(); applyModeUI(); }
  else if (k === 'tg' && act) { act.tgtV = v.id; toast('🎯 Cible : ' + esc(v.name)); }
  else if (k === 'chute') { if (v.chute === 'stowed') { v.chute = 'armed'; note('☂ Parachutes armés : ouverture sous 500 m/s dans l\'atmosphère.'); Snd.blip(); } partSheet(true); }
  else if (k === 'exp') { const it = availableExps(v)[+e.dataset.ix]; const err = it ? runExp(v, it) : 'Indisponible.'; toast(err || (EXPS[it.exp].dur ? '⏳ Expérience lancée.' : '🔬 Données enregistrées : ' + it.s.title)); Snd.blip(); partSheet(true); }
  else if (k === 'eva') { closeSheet(); $('#bEva').onclick(); }
  else if (k === 'sleep' || k === 'sleepAll') { const er = sleepCrew(v, k === 'sleepAll'); toast(er || '😴 Équipage en hibernation : 10 % de vivres et d\'oxygène, moitié moins de radiations.'); partSheet(true); }
  else if (k === 'wake') { wakeCrew(v); toast('⏰ Réveil de l\'équipage.'); partSheet(true); }
  else if (k === 'lab') { const r = labTransmit(v); toast(typeof r === 'string' ? r : '📡 Recherche transmise : +' + r.toFixed(1) + ' 🔬'); partSheet(true); }
  else if (k === 'undock') { closeSheet(); undock(v); GFX.flightCamReset(); }
  else if (k === 'sys') { closeSheet(); $('#bSys').onclick(); } else if (k === 'sci') { closeSheet(); $('#bSci').onclick(); } }); }
const keys = {};
addEventListener('keydown', e => { if (screen !== 'flight' || modalOpen || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return; const v = activeV(); if (!v) return; const k = e.key.toLowerCase(); if (keys[k]) return; keys[k] = true; const s = GFX.ctlSign();
  if (k === ' ') { e.preventDefault(); doStage(v); } else if (k === 'a' || k === 'q' || e.key === 'ArrowLeft') { RT.rot = -s; RT.eva = [-s, 0]; } else if (k === 'd' || e.key === 'ArrowRight') { RT.rot = s; RT.eva = [s, 0]; }
  else if (e.key === 'ArrowUp') RT.eva = [0, 1]; else if (e.key === 'ArrowDown') RT.eva = [0, -1];
  else if (k === 'z' || k === 'w') v.throttle = 1; else if (k === 'x') v.throttle = 0; else if (k === 'shift') v.throttle = clamp(v.throttle + 0.1, 0, 1); else if (k === 'control') v.throttle = clamp(v.throttle - 0.1, 0, 1);
  else if (k === 'm') toggleMap(); else if (k === 'g') $('#bGear').onclick(); else if (k === 'p') $('#bDep').onclick(); else if (k === 'enter' || k === '/') $('#bWarp1').onclick(); else if (k === '.') setWarp(RT.warp + 1); else if (k === ',') { RT.warpTo = null; setWarp(RT.warp - 1); }
  else if (k === 't') { if (sasAllowed(v, 'stab')) { v.sas = v.sas === 'off' ? 'stab' : 'off'; v.sasT = v.a; } }
  else if ('ijkluo'.includes(k)) RT.cam = ({ j: [-1, 0, 0], l: [1, 0, 0], i: [0, 1, 0], k: [0, -1, 0], u: [0, 0, 1], o: [0, 0, -1] })[k]; });
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if ('ijkluo'.includes(k) && k) RT.cam = [0, 0, 0]; if (['a', 'q', 'd', 'arrowleft', 'arrowright'].includes(k)) { RT.rot = 0; RT.eva = [0, 0]; } if (['arrowup', 'arrowdown'].includes(k)) RT.eva = [0, 0]; });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); Snd.engine(0); } });
addEventListener('resize', () => setTimeout(() => { GFX.resize(); if (screen === 'hangar') hangarRefresh(); }, 80));

/* ======================================================================
   BOUCLE PRINCIPALE
   ====================================================================== */
let lastTs = performance.now();
/* Économie d'énergie : 30 images/s là où 60 n'apportent rien (menus, carte, suivi, accélération du temps). */
function fpsTarget() {
  const m = UIP.fps || 'auto'; if (m === '60') return 60; if (m === '30') return 30;
  if (screen === 'hangar') return 60;
  if (screen === 'flight') return RT.map || RT.warp > PHYS_MAX ? 30 : 60;
  return 30;
}
function frame(ts) {
  if (ts - lastTs < 1000 / fpsTarget() - 4) { requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
  try {
    if (screen === 'center' || screen === 'panel') GFX.renderMenu(dt);
    else if (screen === 'hangar') GFX.renderHangar();
    else if (screen === 'flight') flightFrame(dt);
    else if (screen === 'track') trackFrame(dt);
  } catch (err) { console.error(err); }
  camStep(dt);
  while (RT.notes.length) { const n = RT.notes.shift(); toast(n.msg, n.big); }
  requestAnimationFrame(frame);
}
function warpToStep() {
  if (RT.warpTo == null) return; const rem = RT.warpTo - U().t; if (rem <= 0) { RT.warpTo = null; setWarp(0, true); toast('⏩ Nœud atteint.'); return; }
  let i = WARPS.length - 1; while (i > 0 && WARPS[i] / 60 * 4 > rem) i--; setWarp(i, true);
}
function flightFrame(dt) {
  const v = activeV(); if (!v) { show('center'); return; }
  if (!modalOpen && !RT.lost) { warpToStep(); if (v.ap) apStep(v); advance(dt * WARPS[RT.warp]); }
  const a = activeV(); if (!a) { show('center'); return; }
  if (a !== v) { RT.evaKey = null; applyModeUI(); }
  RT.commT += dt; if (RT.commT > 0.5) { const c = commSolve(a); a.signal = !!(c && c.ok); a.sigQ = c ? c.q : 0; RT.commPath = c && c.ok ? c.path : null; RT.commT = 0; if (RT.map) { GFX.mapSetComm(RT.commPath); GFX.mapSetNet(null); }
    if (a.signal && a.landed && a.body === 'selene' && c.path.length > 2) completeMission('farSide'); }
  RT.missT += dt; if (RT.missT > 0.4) { RT.missT = 0; checkMissions(a); RT.ctrT = (RT.ctrT || 0) + 1; if (RT.ctrT > 2) { RT.ctrT = 0; checkContracts(); } }
  if (RT.lost && !RT.lostShown) { RT.lostShown = true; const L = RT.lost; Snd.engine(0); setWarp(0, true);
    setTimeout(() => modal(`<h2>Mission perdue</h2><p>${L.msg}</p>${L.crew.length ? `<p>${L.crew.map(esc).join(', ')} ${L.crew.length > 1 ? 'ont' : 'a'} disparu.</p>` : ''}${G.revert ? '<p class="muted">Tu peux revenir au moment du lancement : la fusée est remboursée et l\'équipage est sauf.</p>' : ''}`,
      [{ label: 'Centre spatial', fn: () => { const d = activeV(); if (d) terminateVessel(d); RT.lost = null; show('center'); } }, ...(G.revert ? [{ label: '↺ Revenir au lancement', cls: 'btn-accent', fn: doRevert }] : [])]), 1500); }
  if (RT.map) {
    RT.predT += dt; if (!RT.pred || RT.predT > 0.35) { RT.pred = predFor(a); pushPaths(RT.pred); RT.predT = 0; if (!$('#nodeEd').classList.contains('hidden')) updateNodeEd(); }
    GFX.renderMap(RT.pred && RT.pred.nodeAbs); mapLabels(a, o => GFX.mapFocusOn({ kind: 'vessel', id: o.id }));
  } else { GFX.renderFlight(dt); drawDial(); }
  RT.hudT += dt; if (RT.hudT > 0.1) { RT.hudT = 0; updateHud(); if (RT.sheet === 'part' && (RT.partT = (RT.partT || 0) + 1) >= 8) { RT.partT = 0; partSheet(true); } if (RT.sheet === 'sci' && Math.random() < 0.1) { } }
  const on = RT.engOn[a.id]; Snd.engine(on && on.length && RT.warp <= PHYS_MAX && !a.dead ? clamp(0.12 + RT.thrNow / 1500, 0, 0.45) * ((RT.pf || 0) > 0.01 ? 1 : 0.35) : 0, (RT.pf || 0) > 0.01);
  RT.saveT += dt; if (RT.saveT > 5) { RT.saveT = 0; if (!RT.lost) save(); }
}
function trackFrame(dt) {
  if (!modalOpen) advance(dt * WARPS[RT.warp]);
  $('#trkTime').textContent = fmtDate(U().t);
  RT.predT += dt; if (!RT.pred || RT.predT > 0.5) { const v = TRK.sel ? vById(TRK.sel) : null; RT.pred = v ? predFor(v) : { paths: [], marks: [] }; pushPaths(RT.pred); RT.predT = 0; GFX.mapSetComm(null); GFX.mapSetNet(TRK.net ? netLinks() : null); }
  GFX.renderMap(null); mapLabels(TRK.sel ? { id: TRK.sel } : null, o => trkSelect(o.id));
  RT.saveT += dt; if (RT.saveT > 5) { RT.saveT = 0; checkContracts(); save(); renderTrkList(); }
}

/* ---------------- Démarrage ---------------- */
(async function boot() {
  const bar = $('#bootBar'), txt = $('#bootTxt'), tick = () => new Promise(r => setTimeout(r, 16));
  try {
    txt.textContent = 'Lecture des cartes planétaires…'; const NB = BODY_ORDER.length; await GFX.texPreload(BODY_ORDER, n => { bar.style.width = (n / (NB + 2) * 100) + '%'; });
    let i = 0; for (const id of BODY_ORDER) { i++; if (GFX.texHas(id)) continue; txt.textContent = 'Génération de ' + BODIES[id].name + '… (première ouverture seulement)'; bar.style.width = (i / (NB + 2) * 100) + '%'; await tick(); GFX.planetTexture(BODIES[id]); }
    txt.textContent = 'Préparation du centre spatial…'; await tick();
    GFX.init($('#gl')); bar.style.width = '100%'; await tick();
  } catch (e) { txt.textContent = 'Impossible de démarrer le rendu 3D sur cet appareil : ' + e.message; console.error(e); return; }
  $('#boot').remove();
  // un vol actif sauvegardé reprend au centre spatial
  show('center'); requestAnimationFrame(frame);
  if (!G.log.length) logEvent('Fondation de l\'agence spatiale Astra');
  cloudInit();
  setTimeout(() => { try { GFX.texStore(BODY_ORDER); } catch (e) { } }, 4000); // enregistre les cartes calculées, une fois le jeu affiché
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch (e) { } // demande à iOS de ne pas effacer les sauvegardes
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || window.SW_TEST)) { try { const SW = navigator.serviceWorker, had = !!SW.controller; let last = Date.now();
      SW.register('sw.js').then(reg => { document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); reg.update().catch(() => { }); } }); }).catch(() => { });
      SW.addEventListener('controllerchange', () => { if (had) updateReady(); }); } catch (e) { } }
})();
// Nouvelle version installée en arrière-plan : on propose de recharger, jamais en plein vol
function updateReady() { if ($('#upd49')) return; const b = document.createElement('button'); b.id = 'upd49'; b.textContent = '🆕 Nouvelle version prête · Recharger'; b.onclick = () => { save(); location.reload(); }; document.body.appendChild(b); const vis = () => { b.style.display = screen === 'center' ? '' : 'none'; }; vis(); setInterval(vis, 1000); }
window.__astra = { G: () => G, RT, U, activeV, advance, setWarp, doStage, launchVessel, enterFlight, toggleMap, predFor, GFX, show, openPanel, openHangar, openTracking, setNode, startEVA, board, plantFlag, recoverVessel };
