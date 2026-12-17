'use strict';
/* ======================================================================
   SAUVEGARDE LONG TERME
   - Nuage : quand le jeu est ouvert depuis claude.ai, la partie est
     copiée dans l'espace privé du joueur (capacité « db » de l'artefact).
     Elle le suit d'un appareil à l'autre et ne dépend plus du stockage
     du navigateur, que iOS peut vider.
   - Fichier : export / import d'un fichier .json, partout.
   ====================================================================== */
const CLOUD = { db: null, uid: null, dl: null, state: 'off', lastUp: 0, busy: false, remote: null, hold: false, err: '' };
const CHUNK = 180000;
CLOUD.bootT = G.savedAt || 0; // âge de la partie trouvée sur l'appareil au démarrage

async function packSave(obj) {
  const txt = JSON.stringify(obj);
  if (typeof CompressionStream === 'undefined') return { enc: 'json', z: txt };
  const st = new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(st).arrayBuffer()); let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return { enc: 'gz64', z: btoa(bin) };
}
async function unpackSave(enc, z) {
  if (enc === 'json') return JSON.parse(z);
  const bin = atob(z), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(st).text());
}
function cloudRef(k) { return CLOUD.db.doc('data/users/' + CLOUD.uid + '/astra' + (k == null ? '' : '_b' + k)); }
function bkIndexRef() { return CLOUD.db.doc('data/users/' + CLOUD.uid + '/astra_bk'); }
/* ---- Copies de secours : 5 emplacements tournants dans le nuage ---- */
const BK_N = 5;
async function bkList() { try { const s = await bkIndexRef().get(); return s.exists ? (s.data().slots || []).slice() : []; } catch (e) { return null; } }
async function writeSlot(ref, meta, z) { const n = Math.ceil(z.length / CHUNK);
  for (let i = 0; i < n; i++) await ref.collection('chunks').doc('c' + i).set({ t: meta.t, z: z.slice(i * CHUNK, (i + 1) * CHUNK) });
  await ref.set(Object.assign({}, meta, { n, size: z.length })); }
async function readSlot(ref) { const m = (await ref.get()).data(); if (!m) return null; let z = '';
  for (let i = 0; i < m.n; i++) { const c = (await ref.collection('chunks').doc('c' + i).get()).data(); if (!c || c.t !== m.t) throw new Error('sauvegarde incomplète'); z += c.z; } return { m, z }; }
async function bkWrite(meta, z, why) {
  const L = await bkList(); if (!L) return false; if (L.some(x => x.t === meta.t)) return true;
  let k = 0; if (L.length >= BK_N) { const old = L.slice().sort((a, b) => a.at - b.at)[0]; k = old.k; } else { const used = new Set(L.map(x => x.k)); while (used.has(k)) k++; }
  await writeSlot(cloudRef(k), meta, z);
  const e = { k, t: meta.t, at: Date.now(), why, day: meta.day, funds: meta.funds, sci: meta.sci, ves: meta.ves, mode: meta.mode || '' };
  const N = L.filter(x => x.k !== k); N.push(e); await bkIndexRef().set({ slots: N }); CLOUD.bk = N; return true; }
/* Copie la sauvegarde actuelle du nuage (avant qu'elle soit remplacée). */
async function bkFromRemote(why) { try { const r = await readSlot(cloudRef()); if (r) await bkWrite(r.m, r.z, why); return true; } catch (e) { return false; } }
/* La partie locale est-elle nettement « plus petite » que celle du nuage ? */
function looksSmaller(L, r) { return !!r && (r.day > L.day + 2 || r.sci > L.sci + 30 || r.ves > L.ves + 1); }
function saveSummary(o) { const u = o.u || {}; return { day: Math.floor((u.t || 0) / 86400) + 1, funds: Math.round(o.funds || 0), sci: Math.round(o.science || 0), ves: (u.vessels || []).filter(v => v.kind !== 'flag' && !(typeof isAst === 'function' && isAst(v))).length }; }

async function cloudInit() {
  if (!(typeof window.claude === 'object' && window.claude && typeof window.claude.use === 'function')) return;
  CLOUD.state = 'connecting';
  try {
    window.claude.use('downloads').then(d => { CLOUD.dl = d; }).catch(() => { });
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const uid = user ? await user.id() : null;
    if (!db || !uid) { CLOUD.state = 'off'; return; }
    CLOUD.db = db; CLOUD.uid = uid; await cloudCheck(true);
  } catch (e) { CLOUD.state = 'error'; CLOUD.err = String(e && (e.code || e.message) || e); }
}
/* Lit la sauvegarde du nuage et compare avec celle de l'appareil. */
async function cloudCheck(boot) {
  if (!CLOUD.db) return;
  let snap; try { snap = await cloudRef().get(); } catch (e) { CLOUD.state = 'error'; CLOUD.err = String(e.code || e.message || e); setTimeout(() => cloudCheck(boot), 20000); return; }
  if (!snap.exists && snap.metadata && snap.metadata.fromCache) { CLOUD.state = 'connecting'; setTimeout(() => cloudCheck(boot), 15000); return; }
  CLOUD.remote = snap.exists ? snap.data() : null; CLOUD.state = 'on';
  const r = CLOUD.remote, localT = boot ? CLOUD.bootT : (G.savedAt || 0);
  if (r && boot && !CLOUD.bootT) { CLOUD.hold = true; if (screen === 'center' || screen === 'panel') cloudDownload(); else toast('☁ Ta partie est dans le nuage : Options › Sauvegarde pour la charger.', true); return; } // appareil neuf ou stockage vidé : reprendre la partie du nuage
  if (r && r.t > localT + 5000) {
    CLOUD.hold = true; // ne pas écraser une partie plus récente avant que le joueur choisisse
    if (boot && (screen === 'center' || screen === 'panel')) cloudAsk(); else toast('☁ Une sauvegarde plus récente est dans le nuage : Options › Sauvegarde.', true);
  } else if (r && r.t !== G.cloudT && looksSmaller(saveSummary(G), r)) { CLOUD.hold = true; if (screen === 'center' || screen === 'panel') cloudAsk(); else toast('☁ Le nuage contient une partie plus avancée : Options › Sauvegarde.', true); }
  else { CLOUD.lastUp = r ? r.t : 0; if (!r || localT > r.t) cloudUpload(); }
}
function cloudAsk() {
  const r = CLOUD.remote; if (!r) return;
  const L = saveSummary(G);
  modal(`<h2>☁ Sauvegarde dans le nuage</h2><p>Une partie plus récente a été enregistrée depuis un autre appareil ou un autre navigateur.</p>
    <div class="row"><div class="grow"><b>Nuage</b><div class="muted" style="font-size:12px">${new Date(r.t).toLocaleString('fr-CA')} · jour ${r.day} · ${(r.funds || 0).toLocaleString('fr-CA')} $ · ${r.ves} vaisseau(x)</div></div></div>
    <div class="row"><div class="grow"><b>Cet appareil</b><div class="muted" style="font-size:12px">${G.savedAt ? new Date(G.savedAt).toLocaleString('fr-CA') : '—'} · jour ${L.day} · ${L.funds.toLocaleString('fr-CA')} $ · ${L.ves} vaisseau(x)</div></div></div>`,
    + (looksSmaller(L, r) ? '<p class="muted" style="font-size:12px">⚠ La partie du nuage est plus avancée. Si tu gardes cet appareil, elle sera d\'abord mise de côté dans les copies de secours.</p>' : ''),
    [{ label: 'Garder cet appareil', fn: () => { CLOUD.hold = false; cloudUpload(true); } }, { label: 'Charger le nuage', cls: 'btn-accent', fn: () => cloudDownload() }]);
}
async function cloudUpload(force) {
  if (!CLOUD.db || CLOUD.busy || CLOUD.state !== 'on') return false;
  if (CLOUD.hold && !force) return false;
  CLOUD.busy = true;
  try {
    if (!G.savedAt) G.savedAt = Date.now();
    const t = G.savedAt, L = saveSummary(G), R = CLOUD.remote;
    // Garde-fou : une partie neuve ou plus petite ne remplace pas en silence une grosse partie du nuage.
    if (!force && R && R.t !== G.cloudT && looksSmaller(L, R)) { CLOUD.hold = true; CLOUD.busy = false; toast('☁ Le nuage contient une partie plus avancée (jour ' + R.day + ') : Options › Sauvegarde.', true); return false; }
    // Avant de remplacer une partie plus avancée, on la met de côté.
    if (R && looksSmaller(L, R)) await bkFromRemote('remplacée');
    const p = await packSave(G), ref = cloudRef();
    const meta = Object.assign({ v: 2, t, enc: p.enc, mode: G.mode }, L);
    await writeSlot(ref, meta, p.z); meta.n = Math.ceil(p.z.length / CHUNK); meta.size = p.z.length;
    // Copie de secours régulière : une fois par 20 h, ou tous les 5 jours de jeu.
    const B = CLOUD.bk || await bkList(); if (B) { CLOUD.bk = B; const last = B.filter(x => x.why === 'auto').sort((a, b) => b.at - a.at)[0];
      if (!last || Date.now() - last.at > 20 * 3600e3 || Math.abs(L.day - last.day) >= 5) await bkWrite(meta, p.z, 'auto'); }
    CLOUD.remote = meta; CLOUD.lastUp = t; G.cloudT = t; CLOUD.hold = false; CLOUD.err = ''; return true;
  } catch (e) { CLOUD.err = String(e && (e.code || e.message) || e); if (/not_granted|permission|invalid_argument/.test(CLOUD.err)) CLOUD.state = 'readonly'; return false; }
  finally { CLOUD.busy = false; }
}
async function cloudDownload() {
  if (!CLOUD.db) return;
  try {
    const r = await readSlot(cloudRef()); if (!r) { toast('Aucune sauvegarde dans le nuage.'); return; } const m = r.m;
    const o = await unpackSave(m.enc, r.z); if (!o || o.v !== 2) throw new Error('format inconnu');
    G = Object.assign(defaultState(), migrateTerrain(o)); G.savedAt = m.t; G.cloudT = m.t; try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { }
    CLOUD.hold = false; CLOUD.lastUp = m.t; CLOUD.remote = m; toast('☁ Partie du nuage chargée.', true); show('center');
  } catch (e) { toast('☁ Échec du chargement : ' + esc(String(e.message || e))); }
}
async function bkRestore(k) {
  try { const r = await readSlot(cloudRef(k)); if (!r) throw new Error('copie introuvable'); const o = await unpackSave(r.m.enc, r.z); if (!o || o.v !== 2) throw new Error('format inconnu');
    const L = saveSummary(G); if (G.savedAt && L.day > 1) { const p = await packSave(G); await bkWrite(Object.assign({ v: 2, t: G.savedAt, enc: p.enc, mode: G.mode }, L), p.z, 'avant restauration'); }
    G = Object.assign(defaultState(), migrateTerrain(o)); G.savedAt = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { }
    CLOUD.hold = false; await cloudUpload(true); toast('☁ Copie de secours restaurée (jour ' + saveSummary(G).day + ').', true); show('center');
  } catch (e) { toast('☁ Échec de la restauration : ' + esc(String(e.message || e))); } }
/* Envoi automatique : au plus toutes les 60 s, et quand l'appli passe en arrière-plan. */
setInterval(() => { if (CLOUD.state === 'on' && !CLOUD.hold && (G.savedAt || 0) > CLOUD.lastUp && !RT.lost) cloudUpload(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.hidden && CLOUD.state === 'on' && !CLOUD.hold && (G.savedAt || 0) > CLOUD.lastUp) cloudUpload(); });

function cloudStatus() {
  switch (CLOUD.state) {
    case 'on': return CLOUD.hold ? '⚠ Une partie plus récente attend dans le nuage.' : CLOUD.lastUp ? '✓ Synchronisée · dernier envoi ' + new Date(CLOUD.lastUp).toLocaleString('fr-CA') : 'Connectée · aucun envoi pour l\'instant.';
    case 'connecting': return 'Connexion au nuage…';
    case 'readonly': return 'Ce compte ne peut pas écrire dans ce jeu (lien en lecture seule). Utilise l\'export de fichier.';
    case 'error': return 'Nuage injoignable pour l\'instant' + (CLOUD.err ? ' (' + esc(CLOUD.err) + ')' : '') + '.';
    default: return 'Disponible quand le jeu est ouvert depuis claude.ai avec ton compte. Sinon, utilise l\'export de fichier ci-dessous.';
  }
}
/* ---- Fichier ---- */
async function exportFile() {
  const name = 'programme-astra-jour' + saveSummary(G).day + '.json', txt = JSON.stringify(G);
  if (CLOUD.dl) { try { await CLOUD.dl.save({ filename: name, data: txt }); return; } catch (e) { if (e && e.code === 'not_granted') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function importFile() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,text/plain';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; f.text().then(t => { const o = JSON.parse(t); if (!o || o.v !== 2) throw 0;
    modal('<h2>Importer cette partie ?</h2><p>Jour ' + saveSummary(o).day + ' · ' + saveSummary(o).funds.toLocaleString('fr-CA') + ' $. La partie actuelle sera remplacée.</p>', [{ label: 'Annuler' }, { label: 'Importer', cls: 'btn-accent', fn: () => { G = Object.assign(defaultState(), migrateTerrain(o)); save(); CLOUD.hold = false; cloudUpload(true); toast('Partie importée.'); show('center'); } }]);
  }).catch(() => toast('Ce fichier n\'est pas une sauvegarde valide.')); };
  inp.click();
}
