/* ==========================================================================
   v46 — VOIX DU CENTRE DE CONTRÔLE + REPLAY CINÉMA
   C. Annonces radio en français (synthèse vocale de l'appareil, voix fr-CA
      de préférence), tonalités Quindar 2525/2475 Hz (250 ms) avant/après,
      sous-titres, sondage Go/No-Go et compte à rebours T-10, son spatialisé.
   D. Enregistreur de vol (état, pièces, moteurs, événements, booster) et
      montage automatique : carton titre, meilleurs moments avec caméras
      choisies et ralentis, bandeaux « T+01:12 · MAX Q », carton de fin.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof GFX === 'undefined' || typeof THREE === 'undefined') return;
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), cl01 = x => cl(x, 0, 1), now = () => performance.now();
  const UI = typeof UIP !== 'undefined' ? UIP : {}, uiSave = () => { try { uipSave(); } catch (e) { } };
  const inFlight = () => { try { return screen === 'flight'; } catch (e) { return false; } };
  const EV = window.EV46 = window.EV46 || { fns: [], on(f) { this.fns.push(f); }, emit(k, d) { for (const f of this.fns) { try { f(k, d || {}); } catch (e) { console.error(e); } } } };
  const esc2 = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function css() { if (document.querySelector('#css46c')) return; const s = document.createElement('style'); s.id = 'css46c';
    s.textContent = '#radio46{position:fixed;left:50%;transform:translateX(-50%);bottom:max(calc(var(--sab,0px) + 276px),var(--rb49,0px));max-width:86%;z-index:40;pointer-events:none;padding:7px 12px 7px 10px;border-radius:12px;background:rgba(8,14,24,.72);border:1px solid rgba(120,190,255,.35);color:#eaf4ff;font:600 13px/1.3 system-ui;box-shadow:0 4px 18px rgba(0,0,0,.35);opacity:0;transition:opacity .25s}' +
      '#radio46.on{opacity:1}#radio46 .w{display:block;font:800 9.5px/1 system-ui;letter-spacing:.12em;color:#8fd0ff;margin-bottom:3px}#radio46 .w i{display:inline-block;width:7px;height:7px;border-radius:4px;background:#5fe08f;margin-right:5px;vertical-align:0;animation:rec46 .8s infinite}' +
      '#radio46.resp{border-color:rgba(255,200,120,.4)}#radio46.resp .w{color:#ffcf8f}body.film46 #radio46{bottom:23%}' +
      '#cd46{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%);z-index:41;pointer-events:none;text-align:center;color:#fff;font:800 64px/1 ui-monospace,monospace;text-shadow:0 2px 16px rgba(0,0,0,.7);display:none}#cd46 small{display:block;font:700 13px/1.4 system-ui;letter-spacing:.14em;color:#cfe6ff;margin-top:6px}' +
      '#film46{position:fixed;inset:0;z-index:60;pointer-events:auto;display:none}#film46 .fade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .45s;pointer-events:none}#film46 .bar{position:absolute;left:0;right:0;height:9%;background:#000}#film46 .bar.t{top:0}#film46 .bar.b{bottom:0}' +
      '#film46 .lt{position:absolute;left:6%;bottom:13%;color:#fff;font:800 15px/1.2 system-ui;letter-spacing:.06em;text-shadow:0 2px 8px rgba(0,0,0,.8);opacity:0;transition:opacity .4s;border-left:3px solid #ff6a3a;padding-left:9px}#film46 .lt small{display:block;font:600 11px/1.3 ui-monospace,monospace;color:#ffd0b8;letter-spacing:.08em}#film46 .lt.on{opacity:1}' +
      '#film46 .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;opacity:0;transition:opacity .6s;padding:0 8%;background:radial-gradient(ellipse at center,rgba(0,0,0,.56),rgba(0,0,0,.8))}#film46 .card.on{opacity:1}#film46 .card h1{font:900 30px/1.05 system-ui;letter-spacing:.2em;margin:0 0 10px}#film46 .card h2{font:700 15px/1.3 system-ui;letter-spacing:.1em;margin:0 0 8px;color:#ffd7b0}#film46 .card p{font:500 12.5px/1.5 system-ui;margin:2px 0;color:#d8e6f5}' +
      '#film46 .x{position:absolute;right:12px;top:calc(var(--sat,0px) + 12px);width:34px;height:34px;border-radius:17px;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:16px;z-index:3}#film46 .h46{position:absolute;left:0;right:0;bottom:3%;text-align:center;color:rgba(255,255,255,.5);font:600 10.5px system-ui;letter-spacing:.1em}' +
      'body.film46 > *:not(#gl):not(#film46):not(#pip46):not(#radio46){visibility:hidden !important}#pip46.full{left:0 !important;top:0 !important;width:100% !important;height:100% !important;border-radius:0 !important;border:0 !important;z-index:59 !important}';
    document.head.appendChild(s); }

  /* ======================================================================
     C. VOIX
     ====================================================================== */
  const VO = { q: [], busy: false, voice: null, voice2: null, unlocked: false, box: null, hideT: 0, lastK: {}, static: null };
  const voiceOn = () => UI.voice46 !== false, subsOn = () => UI.subs46 !== false;
  function pickVoices() { try { const vs = speechSynthesis.getVoices() || []; const fr = vs.filter(v => /^fr/i.test(v.lang)); const by = l => fr.filter(v => v.lang.replace('_', '-').toLowerCase() === l);
      const ca = by('fr-ca'), ff = by('fr-fr'); VO.voice = ca.find(v => /am[ée]lie/i.test(v.name)) || ca[0] || ff.find(v => /thomas|audrey|aur[ée]lie/i.test(v.name)) || ff[0] || fr[0] || null;
      VO.voice2 = fr.find(v => v !== VO.voice && /thomas|nicolas|daniel|male|homme/i.test(v.name)) || fr.find(v => v !== VO.voice) || VO.voice; } catch (e) { } }
  try { if (window.speechSynthesis) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; } } catch (e) { }
  function unlock() { if (VO.unlocked) return; VO.unlocked = true; try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { } }
  document.addEventListener('touchend', unlock, { passive: true }); document.addEventListener('click', unlock);
  function tone(f, delay, dur, vol) { try { if (!Snd.ctx || !G.sound) return; const c = Snd.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + (delay || 0); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol || 0.08, t + 0.01); g.gain.setValueAtTime(vol || 0.08, t + dur - 0.02); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02); } catch (e) { } }
  function staticBed(on) { try { if (!Snd.ctx || !Snd.buf) return; const c = Snd.ctx; if (!VO.static) { const s = c.createBufferSource(); s.buffer = Snd.buf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(c.destination); s.start(); VO.static = g; }
      VO.static.gain.setTargetAtTime(on && G.sound ? 0.018 : 0, c.currentTime, 0.05); } catch (e) { } }
  function showSub(who, text, resp) { if (!subsOn()) return; css(); let b = VO.box; if (!b || !b.isConnected) { b = document.createElement('div'); b.id = 'radio46'; document.body.appendChild(b); VO.box = b; }
    { const n = document.querySelector('#navInfo'), r = n && n.getBoundingClientRect(); document.documentElement.style.setProperty('--rb49', r && r.height && innerHeight > innerWidth ? Math.round(innerHeight - r.top + 8) + 'px' : '0px'); } // jamais par-dessus les instruments
    b.innerHTML = `<span class="w"><i></i>📻 ${esc2(who)}</span>${esc2(text)}`; b.classList.toggle('resp', !!resp); b.classList.add('on'); clearTimeout(VO.hideT); VO.hideT = setTimeout(() => b.classList.remove('on'), Math.max(2600, text.length * 75)); }
  // file d'attente : une annonce à la fois, encadrée par les tonalités Quindar
  function say(text, o) { o = o || {}; if (o.key) { const t = now(); if (VO.lastK[o.key] && t - VO.lastK[o.key] < (o.cool || 8000)) return; VO.lastK[o.key] = t; }
    if (o.urgent) VO.q.length = 0; VO.q.push({ text, who: o.who || 'CONTRÔLE', resp: !!o.resp, sub: o.sub || text, pitch: o.pitch, rate: o.rate, ut: simT(), rt: now() }); if (VO.q.length > 4) VO.q.splice(0, VO.q.length - 4); pump(); }
  const simT = () => { try { return U().t; } catch (e) { return 0; } };
  // une annonce dépassée par les événements est sautée, dès qu'une plus récente attend
  const stale = m => now() - m.rt > 12000 || Math.abs(simT() - m.ut) > 25;
  function pump() { if (VO.busy || !VO.q.length) return; while (VO.q.length > 1 && stale(VO.q[0])) VO.q.shift(); const m = VO.q.shift(); VO.busy = true; showSub(m.who, m.sub, m.resp); EV.emit('radio', { text: m.sub, who: m.who });
    const canSpeak = voiceOn() && G.sound && window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined';
    tone(2525, 0, 0.25); staticBed(true); let done = false; const fin = () => { if (done) return; done = true; staticBed(false); tone(2475, 0, 0.25); setTimeout(() => { VO.busy = false; pump(); }, 420); };
    if (!canSpeak) { setTimeout(fin, 300 + Math.min(3200, m.sub.length * 55)); return; }
    setTimeout(() => { try { const u = new SpeechSynthesisUtterance(m.text); u.lang = (m.resp ? VO.voice2 : VO.voice) ? (m.resp ? VO.voice2 : VO.voice).lang : 'fr-CA'; const vv = m.resp ? VO.voice2 : VO.voice; if (vv) u.voice = vv; u.rate = m.rate || 1.06; u.pitch = m.pitch || (m.resp ? 0.9 : 1); u.volume = 1;
      u.onend = fin; u.onerror = fin; speechSynthesis.speak(u); setTimeout(fin, 900 + m.text.length * 95); } catch (e) { fin(); } }, 280); }
  window.VO46 = { say, VO, unlock };

  /* ---------- détection des moments du vol ---------- */
  const W = { vid: null, st: {}, t0: null };
  function orbitOK(v) { const b = BODIES[v.body], r = Math.hypot(v.x, v.y), v2 = v.vx * v.vx + v.vy * v.vy, eps = v2 / 2 - b.mu / r; if (eps >= 0) return false; const a = -b.mu / (2 * eps), h = v.x * v.vy - v.y * v.vx, e = Math.sqrt(Math.max(0, 1 + 2 * eps * h * h / (b.mu * b.mu))); return a * (1 - e) > b.R + (b.atmo || 0) + 2000; }
  const clockTxt = t => { const s = Math.max(0, Math.round(t)), m = Math.floor(s / 60); return 'T+' + String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  function mark(k, label, line, o) { REC.ev(k, label, o && o.lbl); if (line) say(line, Object.assign({ key: k, cool: 20000 }, o || {})); }
  function watch(act, b) {
    if (FILM.on || (typeof RP !== 'undefined' && RP.on)) return; if (!act || act.kind !== 'ship') return;
    const S = W.st, eng = !!(RT.engOn[act.id] && RT.engOn[act.id].length), alt = Math.hypot(act.x, act.y) - b.R, sp = Math.hypot(act.vx, act.vy);
    if (W.vid !== act.id) { W.vid = act.id; W.st = { landed: act.landed, eng, pre: act.landed && !act.flew, sepN: 0, half: (typeof FX45 !== 'undefined' && FX45.HALF) ? FX45.HALF.length : 0, fv: 0, dead: act.dead, chute: act.chuteDep || 0, t0: null, engOffT: 0, orb: false, m1: false, mq: false }; return; }
    // décollage
    if (S.pre && !act.landed && eng) { S.pre = false; S.t0 = U().t; REC.t0 = S.t0; mark('liftoff', 'Décollage', 'Décollage ! Nous avons le décollage.', { urgent: true }); }
    if (S.t0 != null && !S.tower && act.body === 'terra' && alt > 160) { S.tower = true; mark('tower', 'Tour dégagée', 'La tour est dégagée.'); }
    if (typeof FX44 !== 'undefined' && FX44.FL && FX44.FL.id === act.id) { if (FX44.FL.m1 && !S.m1) { S.m1 = true; mark('m1', 'Mach 1', 'Vitesse supersonique.'); } if (FX44.FL.mq && !S.mq) { S.mq = true; mark('maxq', 'Max Q', 'Max Q. Pression dynamique maximale.'); } }
    // extinction / rallumage
    if (S.eng && !eng && !act.landed && !act.dead) { S.engOffT = U().t; if (S.t0 != null && !S.meco) { S.meco = true; mark('meco', 'Extinction 1er étage', 'Extinction des moteurs du premier étage.'); } }
    if (!S.eng && eng && !act.landed && S.sepN > 0 && !S.ign2) { S.ign2 = true; mark('ign2', 'Allumage 2e étage', 'Allumage du deuxième étage. Belle flamme.'); }
    S.eng = eng;
    if (typeof FX45 !== 'undefined' && FX45.HALF && FX45.HALF.length > S.half) { if (!S.fair && !act.landed) { S.fair = true; mark('fairing', 'Largage de la coiffe', 'Largage de la coiffe confirmé.'); } } S.half = FX45.HALF ? FX45.HALF.length : 0;
    // orbite
    if (!S.orb && !eng && !act.landed && orbitOK(act) && U().t - S.engOffT > 1.5) { S.orb = true; mark('orbit', 'Orbite', 'Orbite nominale atteinte. Bravo à toute l\'équipe !'); }
    if (S.orb && !orbitOK(act)) S.orb = false;
    // rentrée, perte et acquisition du signal
    const fv = RT.fluxV || 0, vr = (act.x * act.vx + act.y * act.vy) / Math.hypot(act.x, act.y);
    if (b.atmo && vr < 0 && fv > 0.004 && !S.ent && sp > 900) { S.ent = true; mark('reentry', 'Rentrée atmosphérique', 'Début de la rentrée atmosphérique.'); }
    if (S.ent && fv > 0.03 && !S.los) { S.los = true; S.losT = now(); mark('blackout', 'Perte du signal', 'Perte du signal. C\'est normal : le plasma bloque la radio.'); }
    if (S.los && !S.aos && fv < 0.012 && now() - S.losT > 2500) { S.aos = true; mark('aos', 'Acquisition du signal', 'Acquisition du signal ! On vous reçoit cinq sur cinq.'); }
    // parachutes, contact
    const cd = act.chuteDep || 0; if (cd > 0.3 && S.chute <= 0.3) mark('chute', 'Parachutes', 'Parachutes déployés. Belle voilure.'); S.chute = cd;
    if (!S.landed && act.landed && act.flew) { if (act.water) mark('splash', 'Amerrissage', 'Amerrissage confirmé. Bienvenue à la maison !'); else mark('touch', 'Contact', 'Contact ! Atterrissage confirmé.'); }
    S.landed = act.landed;
    if (act.dead && !S.dead) { S.dead = true; mark('loss', 'Perte du véhicule', 'Nous avons perdu le véhicule.', { urgent: true }); }
  }
  // séparations et booster
  try { const _dc = decouple; decouple = function (v) { const n0 = RT.debris.length, r = _dc.apply(this, arguments); try { const a = activeV(); if (v && a && v.id === a.id && !FILM.on) { W.st.sepN = (W.st.sepN || 0) + 1; const d = RT.debris.length > n0 ? RT.debris[RT.debris.length - 1] : null; REC.sep(v, d); mark('sep' + W.st.sepN, 'Séparation', W.st.sepN === 1 ? 'Séparation des étages confirmée.' : 'Séparation confirmée.'); } } catch (e) { console.error(e); } return r; }; } catch (e) { }
  EV.on((k, d) => { if (FILM.on) return; const br = d.mode === 'barge';
    if (k === 'boosterSep') REC.ev('bSep', d.side ? 'Boosters latéraux en retour' : 'Premier étage en retour');
    if (k === 'bBoost') mark('bBoost', 'Allumage de retour', d.side ? 'Allumage de retour des deux boosters.' : 'Allumage de retour du premier étage.', { lbl: d.side ? 'RETOUR DES DEUX BOOSTERS' : null });
    if (k === 'bEntry') mark('bEntry', 'Allumage de rentrée', d.side ? 'Les boosters commencent leur allumage de rentrée.' : 'Le premier étage commence son allumage de rentrée.');
    if (k === 'bLand') mark('bLand', 'Allumage d\'atterrissage', d.mode === 'tower' ? 'Allumage d\'atterrissage. La tour est prête.' : 'Allumage d\'atterrissage.', { lbl: d.mode === 'tower' ? 'LES BRAS DE LA TOUR' : d.side ? 'DEUX ATTERRISSAGES EN MÊME TEMPS' : null });
    if (k === 'bDown' && d.side) { const o = d.B && (d.B.twin || d.B.lead); if (!o || o.ph === 'down' || o.ph === 'done') mark('bDown', 'Boosters latéraux posés', o && !o.crashed ? 'Les deux boosters sont posés, côte à côte !' : 'Le booster est posé !', { urgent: true }); return; }
    if (k === 'bDown' && d.mode === 'tower') { mark('bDown', 'Booster attrapé par la tour', 'Les bras l\'ont attrapé ! Le premier étage est dans la tour !', { urgent: true }); return; }
    if (k === 'bDown') mark('bDown', br ? 'Booster sur la barge' : 'Booster posé', br ? 'Le premier étage est posé sur la barge !' : 'Le premier étage s\'est posé ! La zone d\'atterrissage est à nous !', { urgent: true }); });

  /* ---------- compte à rebours et sondage Go / No-Go ---------- */
  const CD = { on: false, T: [], el: null };
  function cdEl() { css(); if (CD.el && CD.el.isConnected) return CD.el; const d = document.createElement('div'); d.id = 'cd46'; document.body.appendChild(d); CD.el = d; return d; }
  function cdStop(msg) { for (const t of CD.T) clearTimeout(t); CD.T = []; CD.on = false; const e = cdEl(); e.style.display = 'none'; if (msg) say(msg, { urgent: true }); cdBtn(); }
  function countdown() { const v = activeV(); if (!v || !v.landed || v.flew || CD.on) { if (CD.on) cdStop('Arrêt du compte à rebours. On tient à T moins dix.'); return; } unlock(); CD.on = true; cdBtn();
    const wk = window.WX46 && WX46.key(), go = !wk || WX46.go(wk), at = (ms, f) => CD.T.push(setTimeout(() => { if (CD.on) f(); }, ms));
    const lines = [[0, 'Directeur de vol : sondage Go ou No-Go pour le lancement.', 0], [4200, 'Propulsion ?', 0], [5600, 'Go.', 1], [6900, 'Guidage ?', 0], [8200, 'Go.', 1], [9500, 'Météo ?', 0], [10900, go ? 'Go.' : 'No-Go... les critères ne sont pas respectés.', 1], [go ? 12300 : 14300, go ? 'Équipage et charge utile ?' : 'Dérogation accordée par le directeur de vol.', 0], [go ? 13700 : 17700, go ? 'Go.' : 'Équipage et charge utile ?', go ? 1 : 0], ...(go ? [] : [[19100, 'Go.', 1]])];
    for (const [t, s, r] of lines) at(t, () => say(s, { who: r ? 'CONSOLES' : 'DIRECTEUR DE VOL', resp: !!r }));
    const tGo = go ? 15400 : 20800; at(tGo, () => say('Nous sommes Go pour le lancement. T moins dix secondes.', { who: 'DIRECTEUR DE VOL' }));
    const t10 = tGo + 3600, e = cdEl();
    for (let i = 10; i >= 0; i--) at(t10 + (10 - i) * 1000, () => { e.style.display = 'block'; e.innerHTML = (i > 0 ? 'T-' + i : 'T-0') + '<small>' + (i > 3 ? 'COMPTE À REBOURS' : i > 0 ? 'SÉQUENCE D\'ALLUMAGE' : 'ALLUMAGE') + '</small>'; tone(i > 0 ? 880 : 1320, 0, 0.09, 0.05);
      if (i === 5 || i === 3 || i === 2 || i === 1) { try { speechSynthesis && voiceOn() && G.sound && speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(i === 3 ? 'trois, allumage' : String(i)), { lang: VO.voice ? VO.voice.lang : 'fr-CA', voice: VO.voice, rate: 1.15 })); } catch (er) { } }
      if (i === 0) { const a = activeV(); if (a && a.landed && !a.flew) { if (!a.ignited) doStage(a); a.throttle = Math.max(a.throttle || 0, 1); } CD.on = false; cdBtn(); setTimeout(() => { e.style.display = 'none'; }, 1800); } }); }
  function cdBtn() { const side = document.querySelector('#sideBtns'); if (!side) return; let b = document.querySelector('#bCd46'); if (!b) { b = document.createElement('button'); b.id = 'bCd46'; b.setAttribute('aria-label', 'Compte à rebours'); b.onclick = () => countdown(); side.appendChild(b); }
    const v = typeof activeV === 'function' && activeV(); b.textContent = CD.on ? '⏹' : '⏱'; b.style.display = v && inFlight() && v.kind === 'ship' && v.landed && !v.flew && UI.cd46 !== false ? '' : 'none'; }
  // panoramique : le son du moteur suit la fusée à l'écran
  const PAN = { node: null };
  function panStep(F) { try { if (!Snd.ctx || !Snd.g || !Snd.ctx.createStereoPanner) return; if (!PAN.node) { PAN.node = Snd.ctx.createStereoPanner(); try { Snd.g.disconnect(); } catch (e) { } Snd.g.connect(PAN.node); PAN.node.connect(Snd.ctx.destination); }
      const p = new THREE.Vector3(0, 0, 0).project(F.cam), x = p.z < 1 ? cl(p.x * 0.85, -0.9, 0.9) : 0; PAN.node.pan.setTargetAtTime(UI.pan46 === false ? 0 : x, Snd.ctx.currentTime, 0.08); } catch (e) { } }

  /* ======================================================================
     D. ENREGISTREUR
     ====================================================================== */
  const REC = { vid: null, s: [], parts: [], pkey: '', evs: [], bs: [], seps: [], t0: null, name: '', crew: [], max: { alt: 0, sp: 0 }, lastT: -1e9, lastB: -1e9, engKey: '', engIdx: [] };
  REC.reset = function (v) { Object.assign(REC, { vid: v.id, s: [], parts: [], pkey: '', evs: [], bs: [], seps: [], t0: null, name: v.name, crew: (v.crew || []).map(id => { const k = (G.crew || []).find(c => c.id === id); return k ? k.name : ''; }).filter(Boolean), max: { alt: 0, sp: 0 }, lastT: -1e9, lastB: -1e9, engKey: '', bParts: null, bP: {}, man: null }); };
  REC.ev = function (k, label, lbl) { if (REC.vid == null) return; const t = U().t; if (REC.evs.some(e => e.k === k && Math.abs(e.t - t) < 5)) return; REC.evs.push({ k, label, t, lbl: lbl || null }); EV.emit('moment', { k, label }); };
  REC.sep = function (v, d) { if (!d) return; REC.seps.push({ t: U().t, parts: JSON.parse(JSON.stringify(d.parts)), x: d.x, y: d.y, vx: d.vx, vy: d.vy, a: d.a, w: d.w || 0, body: d.body }); };
  function instList(parts) { const L = []; forEachInst(parts, p => L.push(p)); return L; }
  function record(act, b) {
    if (FILM.on || (typeof RP !== 'undefined' && RP.on) || !act || act.kind !== 'ship') return;
    if (REC.vid !== act.id) { if (act.landed && !act.flew) REC.reset(act); else if (REC.vid == null) REC.reset(act); else return; }
    const t = U().t, step = RT.warp > PHYS_MAX ? 5 : 0.25; if (t - REC.lastT < step || REC.s.length > 14000) return; REC.lastT = t;
    const key = act.parts.map(p => p.id + (p.rad || []).map(g => g.id + g.n).join('')).join('|'); if (key !== REC.pkey) { REC.pkey = key; REC.parts.push(JSON.parse(JSON.stringify(act.parts))); }
    const on = RT.engOn[act.id] || [], L = instList(act.parts), ek = on.map(i => L.indexOf(i)).join(','); if (ek !== REC.engKey) { REC.engKey = ek; REC.engIdx = ek ? ek.split(',').map(Number) : []; }
    const alt = Math.hypot(act.x, act.y) - b.R, sp = Math.hypot(act.vx, act.vy); if (!act.landed) { REC.max.alt = Math.max(REC.max.alt, alt); REC.max.sp = Math.max(REC.max.sp, sp); }
    REC.s.push({ t, body: act.body, pl: act.pl, x: act.x, y: act.y, vx: act.vx, vy: act.vy, a: act.a, thr: act.throttle || 0, landed: act.landed, water: act.water, pi: REC.parts.length - 1, e: REC.engIdx, tn: RT.thrNow || 0, pf: RT.pf || 0, fv: RT.fluxV || 0, cd: act.chuteDep || 0, ch: act.chute });
    const B = window.FX46 && FX46.BST; if (B && t - REC.lastB >= 0.25) { REC.lastB = t; const s = FX46.liveState(); if (s) { const P = REC.bP || (REC.bP = {}); P[s.bid] = s.parts; if (s.twin) P[s.twin.bid] = s.twin.parts; REC.bs.push(Object.assign({ t }, s, { parts: undefined, twin: s.twin ? Object.assign({}, s.twin, { parts: undefined }) : undefined })); } if (!REC.bParts) REC.bParts = B.parts; } }

  /* ======================================================================
     D. MONTAGE « REPLAY CINÉMA »
     ====================================================================== */
  const FILM = { on: false, clips: [], ci: 0, ft: 0, el: null, saved: null, ghost: null, mode0: null, T: [], card: 0 };
  const CLIPK = { liftoff: [-2.5, 7, 'sol', 0.7, 'DÉCOLLAGE'], maxq: [-2, 3, 'chase', 0.5, 'MAX Q'], sepL: [-1.4, 5, 'chase', 0.4, 'SÉPARATION DES DEUX BOOSTERS'], sep1: [-1.2, 4, 'chase', 0.35, 'SÉPARATION DES ÉTAGES'], sep2: [-1, 3.5, 'chase', 0.4, 'SÉPARATION'], fairing: [-0.6, 3, 'chase', 0.5, 'LARGAGE DE LA COIFFE'], ign2: [-0.5, 3, 'bord', 0.6, 'ALLUMAGE DU 2e ÉTAGE'],
    bBoost: [-1, 5, 'pip', 1, 'RETOUR DU 1er ÉTAGE'], bEntry: [-1, 6, 'pip', 1, 'ALLUMAGE DE RENTRÉE'], bLand: [-3, 18, 'pip', 0.8, 'ATTERRISSAGE DU BOOSTER'], orbit: [-3, 3, 'chase', 1, 'EN ORBITE'], blackout: [-2, 5, 'chase', 0.8, 'RENTRÉE ATMOSPHÉRIQUE'], reentry: [-1, 5, 'chase', 0.8, 'RENTRÉE ATMOSPHÉRIQUE'], chute: [-1, 5, 'chase', 0.8, 'PARACHUTES'], touch: [-4, 3, 'chase', 0.6, 'CONTACT'], splash: [-4, 3, 'chase', 0.6, 'AMERRISSAGE'] };
  function buildClips() { const S = REC.s; if (S.length < 8) return []; const t0 = S[0].t, t1 = S[S.length - 1].t, out = []; const has = k => REC.evs.some(e => e.k === k);
    for (const e of REC.evs) { let c = CLIPK[e.k]; if (!c) continue; if (e.k === 'reentry' && has('blackout')) continue; if (e.k === 'bBoost' || e.k === 'bEntry') { if (!REC.bs.length) continue; }
      if (c[2] === 'pip' && !REC.bs.length) continue; let a = Math.max(t0, e.t + c[0]), b = Math.min(t1, e.t + c[1]); if (e.k === 'bLand') { const dn = REC.evs.find(q => q.k === 'bDown' && q.t > e.t); if (dn) b = Math.min(REC.bs[REC.bs.length - 1].t, dn.t + 4); }
      if (b - a < 1) continue; out.push({ a, b, cam: c[2], sp: c[3], lbl: e.lbl || c[4], k: e.k, et: e.t }); }
    // booster posé à la main : le clip a sa propre piste de temps (le vol attendait)
    if (REC.man && REC.man.tr.length > 20) { const d = REC.man.tr[REC.man.tr.length - 1].t, st = Math.max(0, d - 19); out.push({ a: REC.man.t0, b: REC.man.t0 + d - st, cam: 'pip', sp: 1, lbl: 'BOOSTER POSÉ À LA MAIN', k: 'man', et: REC.man.t0, man: st }); }
    out.sort((p, q) => p.a - q.a); const m = []; for (const c of out) { const L = m[m.length - 1]; if (L && c.man == null && L.man == null && c.cam === L.cam && c.a < L.b + 0.5) { L.b = Math.max(L.b, c.b); L.sub = (L.sub || []).concat([{ t: c.et, lbl: c.lbl }]); } else m.push(c); }
    if (!m.length) { m.push({ a: t0, b: Math.min(t1, t0 + 12), cam: 'chase', sp: 1, lbl: 'EN VOL', et: t0 }); }
    let tot = 0; const lim = []; for (const c of m) { const d = (c.b - c.a) / c.sp; if (tot + d > (REC.evs.some(e => e.k === 'sepL') ? 125 : 95) && lim.length >= 3) break; tot += d; lim.push(c); } return lim; }
  function sampleAt(t) { const S = REC.s; let lo = 0, hi = S.length - 1; if (t <= S[0].t) return [S[0], S[0], 0]; if (t >= S[hi].t) return [S[hi], S[hi], 0]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m].t <= t) lo = m; else hi = m; } const A = S[lo], B = S[hi]; return [A, B, (t - A.t) / Math.max(1e-6, B.t - A.t)]; }
  function bAt(t, tr) { const S = tr || REC.bs; if (!S.length) return null; let i = 0; while (i < S.length - 1 && S[i + 1].t <= t) i++; const A = S[i], B = S[Math.min(S.length - 1, i + 1)], f = B.t > A.t && B.t - A.t < 30 ? cl01((t - A.t) / (B.t - A.t)) : 0;
    const mixB = (A, B, parts) => { const g = !B || A.bid !== B.bid ? 0 : f, L = k => A[k] + ((B || A)[k] - A[k]) * g; return Object.assign({}, A, { parts, key: 'film' + A.key, s: L('s'), h: L('h'), vh: L('vh'), vv: L('vv'), nx: L('nx'), ny: L('ny'), thr: L('thr'), fins: L('fins'), legs: L('legs'), heat: L('heat'), arm: A.arm == null ? 0 : L('arm'), tp: A.tp, twin: undefined }); }, P = REC.bP || {};
    const o = mixB(A, B, tr ? REC.man.parts : P[A.bid] || REC.bParts); if (!tr && A.twin) o.twin = mixB(A.twin, B.twin, P[A.twin.bid] || REC.bParts); return o; }
  function filmEl() { css(); if (FILM.el && FILM.el.isConnected) return FILM.el; const d = document.createElement('div'); d.id = 'film46';
    d.innerHTML = '<div class="bar t"></div><div class="bar b"></div><div class="lt"><small></small><span></span></div><div class="card"></div><div class="fade"></div><button class="x" aria-label="Quitter">✕</button><div class="h46">TOUCHE POUR PASSER · ✕ POUR QUITTER</div>';
    d.onclick = e => { if (e.target.classList.contains('x')) { filmStop(); return; } filmNext(); }; document.body.appendChild(d); FILM.el = d; return d; }
  function lower(sub, txt) { const l = FILM.el.querySelector('.lt'); l.querySelector('small').textContent = sub; l.querySelector('span').textContent = txt; l.classList.add('on'); clearTimeout(FILM.ltT); FILM.ltT = setTimeout(() => l.classList.remove('on'), 3200); }
  function card(html, ms) { const c = FILM.el.querySelector('.card'); c.innerHTML = html; c.classList.add('on'); FILM.card = now() + ms; }
  function fade(on) { FILM.el.querySelector('.fade').style.opacity = on ? 1 : 0; }
  function filmStart() { const clips = buildClips(); if (!clips.length) { toast('🎬 Pas encore assez de vol enregistré : décolle d\'abord !'); return; } const v = activeV(); if (!v) return; try { closeSheet(); } catch (e) { }
    for (const e of REC.evs) e.said = 0; VO.q.length = 0; if (VO.box) VO.box.classList.remove('on');
    FILM.on = true; FILM.clips = clips; FILM.ci = -1; FILM.vid = v.id; FILM.saved = { parts: v.parts, engOn: RT.engOn[v.id], warp: RT.warp }; FILM.mode0 = typeof FX45 !== 'undefined' && FX45.CAM ? FX45.CAM.mode : null; RT.warp = 0;
    document.body.classList.add('film46'); const d = filmEl(); d.style.display = 'block'; if (window.FX46) FX46.setOver(() => null);
    const crew = REC.crew.length ? REC.crew.join(' · ') : 'Vol automatique', dd = (() => { try { return fmtDate ? fmtDate(REC.s[0].t) : ''; } catch (e) { return ''; } })();
    FILM.ft = clips[0].a; FILM.titleT = now() + 3200; card(`<h2>PROGRAMME ASTRA</h2><h1>${esc2(REC.name || 'MISSION')}</h1><p>${esc2(crew)}</p>${dd ? `<p>${esc2(dd)}</p>` : ''}`, 3000); setTimeout(() => { if (FILM.on) FILM.el.querySelector('.card').classList.remove('on'); }, 3000);
    filmNext(true); }
  function filmNext(first) { if (!FILM.on) return; FILM.ci++; if (FILM.ci >= FILM.clips.length) { endCard(); return; } const c = FILM.clips[FILM.ci]; fade(true);
    setTimeout(() => { if (!FILM.on) return; FILM.ft = c.a; FILM.cur = c; FILM.sub = (c.sub || []).slice(); FILM.lblDone = false; const pipOn = c.cam === 'pip'; const pe = document.querySelector('#pip46'); if (window.FX46) FX46.setOver(!pipOn ? () => null : c.man != null ? () => bAt(FILM.ft - c.a + c.man, REC.man.tr) : () => bAt(FILM.ft));
      if (pe) pe.classList.toggle('full', pipOn); if (!pipOn && typeof FX45 !== 'undefined' && FX45.setMode) { if (c.cam === 'sol') FX45.CAM.anchor = null; FX45.setMode(c.cam); }
      fade(false); }, first ? 50 : 420); }
  function endCard() { FILM.cur = null; if (typeof FX45 !== 'undefined' && FX45.setMode) FX45.setMode('chase'); const pe = document.querySelector('#pip46'); if (pe) pe.classList.remove('full'); if (window.FX46) FX46.setOver(() => null);
    const S = REC.s, dur = S.length ? S[S.length - 1].t - (REC.t0 || S[0].t) : 0, bd = REC.evs.find(e => e.k === 'bDown'), orb = REC.evs.some(e => e.k === 'orbit');
    const fmtA = a => a > 1000 ? (a / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(a) + ' m';
    card(`<h2>FIN DE LA MISSION</h2><h1>${esc2(REC.name || '')}</h1><p>Altitude max : <b>${fmtA(REC.max.alt)}</b> · Vitesse max : <b>${Math.round(REC.max.sp)} m/s</b></p><p>Durée filmée : <b>${clockTxt(dur).slice(2)}</b>${orb ? ' · <b>orbite atteinte</b>' : ''}${bd ? ' · <b>1er étage récupéré</b>' : ''}</p><p style="margin-top:14px;opacity:.7">Centre de contrôle Astra · ${esc2(REC.crew.join(', ') || 'équipe au sol')}</p>`, 6000);
    FILM.endT = setTimeout(filmStop, 6500); }
  function filmStop() { if (!FILM.on) return; FILM.on = false; clearTimeout(FILM.endT); const v = vById ? vById(FILM.vid) : activeV(); if (v && FILM.saved) { v.parts = FILM.saved.parts; RT.engOn[v.id] = FILM.saved.engOn; }
    for (const g of FILM.gs || []) { const gi = RT.debris.indexOf(g); if (gi >= 0) RT.debris.splice(gi, 1); } FILM.gs = [];
    document.body.classList.remove('film46'); if (FILM.el) { FILM.el.style.display = 'none'; FILM.el.querySelector('.card').classList.remove('on'); } const pe = document.querySelector('#pip46'); if (pe) pe.classList.remove('full'); if (window.FX46) FX46.setOver(null);
    if (FILM.mode0 && typeof FX45 !== 'undefined' && FX45.setMode) FX45.setMode(FILM.mode0); }
  // rendu : on pose l'état enregistré, on dessine, on remet l'état réel (les pièces restent celles du film jusqu'à la fin)
  try { const _adv = advance; advance = function () { if (FILM.on) return; return _adv.apply(this, arguments); }; } catch (e) { }
  try { const _sv = save; save = function () { if (FILM.on) return; return _sv.apply(this, arguments); }; } catch (e) { }
  try { const _rf = GFX.renderFlight; GFX.renderFlight = function (dt) {
      if (!FILM.on) return _rf.apply(this, arguments); const v = activeV(); if (!v || v.id !== FILM.vid) { filmStop(); return _rf.apply(this, arguments); }
      const c = FILM.cur; if (c && now() > FILM.titleT - 200) { FILM.ft += Math.min(0.12, FILM.lastN ? (now() - FILM.lastN) / 1000 : 0.016) * c.sp; if (!FILM.lblDone) { FILM.lblDone = true; lower(clockTxt(c.et - (REC.t0 || REC.s[0].t)), c.lbl); }
        if (FILM.sub.length && FILM.ft >= FILM.sub[0].t) { const s = FILM.sub.shift(); lower(clockTxt(s.t - (REC.t0 || REC.s[0].t)), s.lbl); }
        const rv = REC.evs.find(e => !e.said && RADIO[e.k] && Math.abs(e.t + (c.man != null && e.k === 'bDown' ? c.b - c.a - 3 : 0) - FILM.ft) < 0.15); if (rv) { rv.said = 1; say(RADIO[rv.k], { key: 'film' + rv.k, cool: 3000 }); }
        if (FILM.ft >= c.b) { FILM.cur = null; filmNext(); } } FILM.lastN = now(); // temps réel, même si l'appareil ralentit
      const [A, B, f] = sampleAt(FILM.ft), same = A.body === B.body, L = (p, q) => p + (q - p) * f, keys = ['body', 'pl', 'x', 'y', 'vx', 'vy', 'a', 'throttle', 'landed', 'water', 'chuteDep', 'chute', 't0'], sv = {}; for (const k of keys) sv[k] = v[k];
      const P = REC.parts[A.pi]; if (P && v.parts !== P) v.parts = P; const ins = instList(v.parts), eo = RT.engOn[v.id], keep = { tn: RT.thrNow, pf: RT.pf, fv: RT.fluxV, t: U().t }; U().t = FILM.ft; // astres et heure locale du moment filmé
      Object.assign(v, { t0: FILM.ft, body: A.body, pl: A.pl, x: same ? L(A.x, B.x) : A.x, y: same ? L(A.y, B.y) : A.y, vx: A.vx, vy: A.vy, a: A.a + angDiff(B.a, A.a) * f, throttle: A.thr, landed: A.landed, water: A.water, chuteDep: A.cd, chute: A.ch });
      RT.engOn[v.id] = A.e.map(i => ins[i]).filter(Boolean); RT.thrNow = A.tn; RT.pf = A.pf; RT.fluxV = A.fv;
      // étage largué : fantôme qui tombe pendant quelques secondes
      const now8 = REC.seps.filter(s => FILM.ft >= s.t && FILM.ft < s.t + 8 && s.body === A.body).slice(-3); FILM.gs = FILM.gs || []; // un largage peut libérer deux étages à la fois
      for (const g of FILM.gs.slice()) if (!now8.includes(g.src)) { const gi = RT.debris.indexOf(g); if (gi >= 0) RT.debris.splice(gi, 1); FILM.gs.splice(FILM.gs.indexOf(g), 1); }
      for (const sp of now8) { let g = FILM.gs.find(q => q.src === sp); if (!g) { g = { src: sp, parts: sp.parts, body: sp.body, life: 1e9, x: sp.x, y: sp.y, vx: sp.vx, vy: sp.vy, a: sp.a, w: 0 }; FILM.gs.push(g); }
        const dtg = FILM.ft - sp.t, r = Math.hypot(sp.x, sp.y), gg = BODIES[sp.body].mu / (r * r); g.x = sp.x + sp.vx * dtg - sp.x / r * gg * dtg * dtg / 2; g.y = sp.y + sp.vy * dtg - sp.y / r * gg * dtg * dtg / 2; g.a = sp.a + sp.w * dtg; if (!RT.debris.includes(g)) RT.debris.push(g); }
      try { return _rf.apply(this, arguments); } finally { Object.assign(v, sv); RT.engOn[v.id] = eo; RT.thrNow = keep.tn; RT.pf = keep.pf; RT.fluxV = keep.fv; U().t = keep.t; } }; } catch (e) { }
  const RADIO = { liftoff: 'Décollage !', maxq: 'Max Q.', sep1: 'Séparation confirmée.', fairing: 'Largage de la coiffe.', bLand: 'Allumage d\'atterrissage.', bDown: 'Le premier étage s\'est posé !', orbit: 'Orbite nominale.', aos: 'Acquisition du signal !', chute: 'Parachutes déployés.', touch: 'Contact !', splash: 'Amerrissage confirmé.' };

  /* ---------- branchements ---------- */
  const prev = GFX.extra;
  GFX.extra = function (F, act, b, t, dt) { if (prev) prev.apply(this, arguments); try { if (inFlight()) { watch(act, b); record(act, b); panStep(F); } } catch (e) { console.error(e); } };
  function filmBtn() { const side = document.querySelector('#sideBtns'); if (!side) return; let b = document.querySelector('#bFilm46'); if (!b) { b = document.createElement('button'); b.id = 'bFilm46'; b.textContent = '🎬'; b.setAttribute('aria-label', 'Replay cinéma'); b.onclick = () => filmStart(); side.appendChild(b); }
    const v = typeof activeV === 'function' && activeV(); b.style.display = v && inFlight() && REC.vid === v.id && REC.evs.length >= 1 && REC.s.length > 12 && !FILM.on ? '' : 'none'; }
  setInterval(() => { try { if (typeof G !== 'undefined' && G) { cdBtn(); filmBtn(); } } catch (e) { } }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && FILM.on) filmStop(); });
  try { const _po = panelOptions; panelOptions = function () { _po.apply(this, arguments); try { const B = document.querySelector('#pBody'); if (!B) return; const d = document.createElement('div'); d.className = 'card';
      const row = (id, t, sub, on) => `<div class="row" style="margin-top:6px"><div class="grow"><b>${t}</b><div class="muted" style="font-size:12px">${sub}</div></div><div class="seg" id="${id}"><button data-v="1" class="${on ? 'on' : ''}">Oui</button><button data-v="0" class="${on ? '' : 'on'}">Non</button></div></div>`;
      d.innerHTML = '<h3>📻 Centre de contrôle</h3>' + row('o46v', 'Voix du contrôle', 'Annonces parlées en français (voix de l\'appareil), avec les bips Quindar de la NASA.', UI.voice46 !== false) + row('o46s', 'Sous-titres radio', 'Affiche chaque annonce à l\'écran.', UI.subs46 !== false) +
        row('o46c', 'Bouton compte à rebours ⏱', 'Sondage Go/No-Go puis T-10 avant l\'allumage.', UI.cd46 !== false) + row('o46n', 'Son qui suit la fusée', 'Le moteur passe à gauche ou à droite selon sa place à l\'écran (écouteurs).', UI.pan46 !== false);
      B.appendChild(d); for (const [id, kk] of [['o46v', 'voice46'], ['o46s', 'subs46'], ['o46c', 'cd46'], ['o46n', 'pan46']]) d.querySelectorAll('#' + id + ' button').forEach(bt => bt.onclick = () => { UI[kk] = bt.dataset.v === '1'; uiSave(); panelOptions(); }); } catch (e) { } }; } catch (e) { }
  window.CINE46 = { _rec: record, mark, REC, FILM, W, CD, filmStart, filmStop, buildClips, countdown, say, VO };
})();
