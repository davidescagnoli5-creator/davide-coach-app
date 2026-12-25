/* Caricamento di foto e video nel bucket «files» (note esercizio, allenamento, allenamento già chiuso).
   Nicolò Tadiello 22/12: sceglieva i video e non vedeva nulla, e nessun file arrivava al server. Qui ogni caricamento ha
   percentuale, nuovi tentativi se cade la rete, motivo dell'errore e «Riprova», e non dipende dalla schermata aperta.
   VIDUP.send(cId, proId, file, onState) -> { path, file }     caricamento singolo
   VIDUP.add(files, ctx) / list(key, k) / retry(id) / drop(id) coda, un file alla volta; ctx = { key, k, cId, proId, done(path, file, job) }
   Evento «dc-vidup» a ogni cambio di stato. */
(() => {
const MB = 1024 * 1024, LIMIT = 50 * MB;
const EXT = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', '3gp': 'video/3gpp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif', pdf: 'application/pdf', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav' };
const typeOf = f => { const t = String(f.type || '').split(';')[0]; if (t && t !== 'application/octet-stream') return t; return EXT[String(f.name || '').split('.').pop().toLowerCase()] || t || 'application/octet-stream'; };
const safe = n => String(n || 'file').normalize('NFD').replace(/[^\w.\-]+/g, '_').slice(-80);
const wait = ms => new Promise(r => setTimeout(r, ms));
const final = m => Object.assign(new Error(m), { final: true });
const sbc = () => window.DC && window.DC.sb;

/* schermo acceso mentre lavora: a schermo spento il telefono ferma la riduzione del video */
let lock = null, active = new Map(), seq = 0;
async function wake() { try { if (active.size && !lock && !document.hidden && navigator.wakeLock) { const l = await navigator.wakeLock.request('screen'); if (!active.size) return l.release(); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
addEventListener('beforeunload', e => { if (active.size) { e.preventDefault(); e.returnValue = ''; } });

const label = s => s.st === 'shrink' ? `Riduco il video ${s.pc || 0}%` : s.st === 'up' ? `Carico ${s.pc || 0}%` : s.st === 'net' ? 'Rete assente, riprovo…' : s.st === 'err' ? 'Non caricato' : 'In attesa…';
let pill = null;
function paintPill() {
  const L = [...active.values()], wait_ = jobs.filter(j => j.st === 'q').length;
  const seen = [...document.querySelectorAll('[data-upj],[data-upst]')].some(x => { const r = x.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
  if (!L.length || seen) { if (pill) pill.hidden = true; return; }
  if (!pill) { pill = document.createElement('div'); pill.id = 'vidupPill'; pill.setAttribute('role', 'status'); pill.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--tabh,0px) + 64px);z-index:49;pointer-events:none;background:#0b0d12;color:#fff;font-size:13px;font-weight:700;padding:8px 14px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.3);max-width:92vw;white-space:nowrap'; document.body.appendChild(pill); }
  pill.hidden = false; pill.textContent = '📹 ' + label(L[0]) + (L.length + wait_ > 1 ? ` · altri ${L.length + wait_ - 1}` : '') + ' · tieni aperta l\'app';
}
setInterval(() => { if (active.size || (pill && !pill.hidden)) paintPill(); }, 1000);

function xhrUp(url, headers, body, onPc, ctl) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); let last = Date.now(); ctl.abort = () => x.abort();
    const t = setInterval(() => { if (Date.now() - last > 60000) { x._stall = 1; x.abort(); } }, 5000);
    const end = f => v => { clearInterval(t); f(v); };
    x.open('POST', url); Object.entries(headers).forEach(([k, v]) => x.setRequestHeader(k, v));
    x.upload.onprogress = e => { last = Date.now(); if (e.lengthComputable) onPc(Math.min(99, Math.round(e.loaded / e.total * 100))); };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} end(res)({ status: +j.statusCode || x.status, ok: x.status >= 200 && x.status < 300, msg: j.message || j.error || '' }); };
    x.onerror = () => end(rej)(new Error('rete')); x.onabort = () => end(rej)(x._stall ? new Error('rete') : final('annullato')); x.send(body);
  });
}
async function put(path, file, type, set, ctl, bucket) {
  const sb = sbc(); if (!sb) throw final('sessione non pronta, riapri l\'app');
  if (window.VIEWAS && window.VIEWAS.frame) { const { error } = await sb.storage.from(bucket).upload(path, file, { contentType: type }); if (error) throw final(error.message); return; }
  for (let n = 0; ; n++) {
    let r = null;
    try {
      const { data } = await sb.auth.getSession(); const tok = data && data.session && data.session.access_token; if (!tok) throw final('la sessione è scaduta: esci e rientra nell\'app');
      const fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', new File([file], safe(file.name), { type }));
      set('up', 0);
      r = await xhrUp(`${String(sb.supabaseUrl).replace(/\/$/, '')}/storage/v1/object/${bucket}/${path}`, { authorization: 'Bearer ' + tok, apikey: sb.supabaseKey, 'x-upsert': 'false' }, fd, pc => set('up', pc), ctl);
    } catch (e) { if (e.final) throw e; }
    if (ctl.off) throw final('annullato');
    if (r && r.ok) return;
    if (r && r.status === 409 && n) return; // il tentativo prima era arrivato, si era persa solo la risposta
    if (r && r.status === 413) throw final('il file è troppo grande (massimo 50 MB)');
    if (r && r.status < 500 && ![401, 408, 429].includes(r.status)) throw final(r.msg || 'il server ha rifiutato il file (' + r.status + ')');
    if (n >= 4) throw final(r ? 'il server non risponde, riprova tra poco' : 'connessione assente o instabile');
    set('net', 0); await wait([1500, 4000, 8000, 15000][n]);
    if (ctl.off) throw final('annullato');
  }
}
async function send(cId, proId, file, onState, ctl, bucket) { // cartella/sottocartella nel bucket «files» (predefinito) o «community»
  ctl = ctl || {}; const id = ++seq, s = { st: 'q', pc: 0 }; active.set(id, s); wake();
  const set = (st, pc) => { s.st = st; s.pc = pc || 0; if (onState) onState(s, label(s)); };
  try {
    set('q'); let type = typeOf(file);
    try { await file.slice(0, 1024).arrayBuffer(); } catch (e) { throw final('il telefono non lascia leggere questo file. Se è solo su Google Foto o iCloud, scaricalo prima sul telefono'); }
    if (!file.size) throw final('il file è vuoto');
    if (/^video\//.test(type) && window.VIDSHRINK) { file = await VIDSHRINK.smart(file, { onProgress: pc => set('shrink', pc), cancelled: () => ctl.off }); type = typeOf(file); } // sempre, non solo oltre 50 MB
    if (file.size > LIMIT) throw final('il file supera 50 MB');
    if (ctl.off) throw final('annullato');
    const path = `${cId}/${proId}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${safe(file.name)}`;
    await put(path, file, type, set, ctl, bucket || 'files');
    return { path, file, name: file.name, type };
  } finally { active.delete(id); if (!active.size && lock) { lock.release().catch(() => {}); lock = null; } paintPill(); }
}

// compressione per i caricamenti che non passano da send(): stesso avviso in basso, stesso schermo acceso
let turn = Promise.resolve(); // un video alla volta: due insieme bloccano i telefoni meno potenti
function shrink(file) {
  const job = async () => { const id = ++seq, s = { st: 'shrink', pc: 0 }; active.set(id, s); wake(); paintPill();
    try { return await VIDSHRINK.smart(file, { onProgress: pc => { s.pc = pc; } }); }
    finally { active.delete(id); if (!active.size && lock) { lock.release().catch(() => {}); lock = null; } paintPill(); } };
  const r = turn.then(job); turn = r.catch(() => {}); return r;
}

/* ---- coda, un file alla volta. I nomi restano in localStorage: se l'app viene chiusa a metà, al ritorno si vede cosa manca ---- */
let jobs = [], running = false; const LS = 'dcVidUp';
const readLost = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } };
const keep = () => { try { const mine = new Set(jobs.map(j => j.id)); const L = readLost().filter(x => !mine.has(x.id) && !gone.has(x.id) && Date.now() - x.t < 7 * 864e5).concat(jobs.map(j => ({ id: j.id, key: j.key, k: j.k, name: j.name, type: j.type, t: j.t }))); L.length ? localStorage.setItem(LS, JSON.stringify(L)) : localStorage.removeItem(LS); } catch (e) {} };
const gone = new Set();
const fire = j => { dispatchEvent(new CustomEvent('dc-vidup', { detail: { key: j.key, k: j.k } })); paintPill(); };
function add(files, ctx) {
  const L = files.map(f => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), key: ctx.key, k: ctx.k, ctx, file: f, name: f.name, type: typeOf(f), st: 'q', pc: 0, t: Date.now(), ctl: {} }));
  jobs.push(...L); keep(); L.forEach(fire); run(); return L;
}
async function run() {
  if (running) return; running = true;
  try { let j; while ((j = jobs.find(x => x.st === 'q'))) {
    try {
      const upd = s => { j.st = s.st === 'q' ? 'wait' : s.st; j.pc = s.pc; const el = document.querySelector(`[data-upj="${j.id}"] [data-upl]`); if (el) el.textContent = label(j); };
      if (!j.res) j.res = await send(j.ctx.cId, j.ctx.proId, j.file, upd, j.ctl);
      if (j.ctl.off) { sbc().storage.from('files').remove([j.res.path]).catch(() => {}); continue; }
      await j.ctx.done(j.res.path, j.res, j);
      jobs = jobs.filter(x => x !== j); gone.add(j.id); keep(); fire(j);
    } catch (e) { if (j.ctl.off) continue; j.st = 'err'; j.err = window.ERRIT ? ERRIT(e) : (e.message || String(e)); console.warn('[vidup]', e); fire(j); }
  } } finally { running = false; }
}
const list = (key, k) => { const mine = new Set(jobs.map(j => j.id)); return jobs.filter(j => j.key === key && j.k === k).concat(readLost().filter(x => x.key === key && x.k === k && !mine.has(x.id) && !gone.has(x.id)).map(x => Object.assign({ st: 'err', lost: true, err: 'l\'app si è chiusa prima della fine' }, x))); };
const drop = id => { const j = jobs.find(x => x.id === id); gone.add(id); if (j) { j.ctl.off = true; if (j.ctl.abort) j.ctl.abort(); } const x = j || readLost().find(y => y.id === id); jobs = jobs.filter(y => y.id !== id); keep(); if (x) fire(x); };
const retry = id => { const j = jobs.find(x => x.id === id); if (!j || j.st !== 'err') return false; j.st = 'q'; j.err = ''; fire(j); run(); return true; };
const pending = key => jobs.filter(j => j.key === key && j.st !== 'err').length;
const rekey = (a, b) => { const L = readLost(); jobs.forEach(j => { if (j.key === a) j.key = b; }); L.forEach(x => { if (x.key === a) x.key = b; }); try { if (L.length) localStorage.setItem(LS, JSON.stringify(L)); } catch (e) {} };
window.VIDUP = { send, shrink, add, rekey, list, drop, retry, pending, label, typeOf, get busy() { return active.size; } };
})();
