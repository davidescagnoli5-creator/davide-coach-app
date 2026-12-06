/* Chat cliente <-> professionista (Supabase: auth + Postgres + realtime) */
(() => {
const CFG = { url: 'https://cprxonxsgbtfdvszyais.supabase.co', key: 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ' }; // URL e chiave pubblica (publishable) del progetto Supabase
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = $('chat');
if (!root) return;

const q = new URLSearchParams(location.search);
if (q.get('coach')) { try { localStorage.setItem('coachCode', q.get('coach').toUpperCase()); } catch (e) {} if (!location.hash) location.hash = '#messaggi'; }
const coachCode = () => { try { return localStorage.getItem('coachCode') || ''; } catch (e) { return ''; } };

let sb, me = null, prof = null, peers = [], cur = null, msgs = [], chan = null, mode = coachCode() ? 'up' : 'in', upRole = 'client', mobileList = true;
if (q.get('ruolo') === 'pro') { mode = 'up'; upRole = 'pro'; if (!location.hash) location.hash = '#messaggi'; }
if (q.get('ruolo') === 'cliente') { mode = 'up'; upRole = 'client'; if (!location.hash) location.hash = '#messaggi'; }

const st = document.createElement('style');
st.textContent = `
#chat{--r:16px}
.ch-auth{max-width:440px}
.ch-seg{display:inline-flex;background:var(--ice);border-radius:12px;padding:4px;margin-bottom:14px}
.ch-seg button{border:0;background:transparent;padding:9px 16px;border-radius:9px;font-weight:700;min-height:40px;cursor:pointer;color:inherit}
.ch-seg button.on{background:#1572e8;color:#fff}
.ch-role{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.ch-role button{border:1.5px solid var(--line);background:var(--bg);border-radius:14px;padding:14px 10px;text-align:left;cursor:pointer;color:inherit}
.ch-role button b{display:block;font-size:15px}.ch-role button span{font-size:13px;opacity:.7}
.ch-role button.on{border-color:#1572e8;box-shadow:0 0 0 3px rgba(21,114,232,.15)}
.ch-f label{display:block;margin:0 0 10px;font-weight:600;font-size:14px}
.ch-f input{width:100%;margin-top:4px}
.ch-err{color:#c62828;font-size:14px;min-height:20px;margin:6px 0}
.ch-ok{color:#1572e8;font-size:14px}
.ch-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.ch-inv{background:var(--ice);border-radius:12px;padding:10px 12px;font-size:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.ch-inv code{font-weight:800;font-size:16px;letter-spacing:.08em}
.ch-wrap{display:grid;grid-template-columns:280px 1fr;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;height:calc(100vh - 260px);min-height:440px;background:var(--bg)}
.ch-list{border-right:1px solid var(--line);overflow-y:auto}
.ch-list button{display:flex;width:100%;gap:10px;align-items:center;padding:12px 14px;border:0;border-bottom:1px solid var(--line);background:transparent;text-align:left;cursor:pointer;color:inherit;min-height:60px}
.ch-list button.on{background:var(--ice)}
.ch-av{width:38px;height:38px;border-radius:50%;background:#1572e8;color:#fff;display:grid;place-items:center;font-weight:800;flex:none}
.ch-list .nm{font-weight:700}.ch-list .lm{font-size:13px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}
.ch-badge{margin-left:auto;background:#1572e8;color:#fff;border-radius:99px;font-size:12px;font-weight:800;padding:2px 8px}
.ch-th{display:flex;flex-direction:column;min-width:0}
.ch-hd{padding:12px 14px;border-bottom:1px solid var(--line);display:flex;gap:10px;align-items:center;font-weight:700}
.ch-back{display:none;border:0;background:transparent;font-size:22px;cursor:pointer;color:inherit;padding:0 6px}
.ch-ms{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:6px;background:linear-gradient(#f6f9fe,#fff)}
.ch-m{max-width:78%;padding:9px 12px;border-radius:16px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word;font-size:15px}
.ch-m small{display:block;font-size:11px;opacity:.65;margin-top:3px;text-align:right}
.ch-m.in{align-self:flex-start;background:#fff;border:1px solid var(--line);border-bottom-left-radius:4px}
.ch-m.out{align-self:flex-end;background:#1572e8;color:#fff;border-bottom-right-radius:4px}
.ch-day{align-self:center;font-size:12px;opacity:.6;margin:8px 0}
.ch-in{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line)}
.ch-in textarea{flex:1;resize:none;border:1.5px solid var(--line);border-radius:12px;padding:10px;font:inherit;min-height:44px;max-height:140px}
.ch-mic{width:46px;min-width:46px;height:46px;border-radius:50%;border:1.5px solid var(--line);background:var(--bg);cursor:pointer;display:grid;place-items:center;color:#1572e8}
.ch-mic svg{width:22px;height:22px}
.ch-rec{flex:1;display:flex;align-items:center;gap:10px;font-weight:700;font-variant-numeric:tabular-nums}
.ch-rec i{width:12px;height:12px;border-radius:50%;background:#e53935;animation:chp 1s infinite}
@keyframes chp{50%{opacity:.3}}
.ch-m audio{display:block;width:240px;max-width:100%;height:40px;margin-top:2px}
.ch-m.au{padding:6px 8px}
.ch-empty{margin:auto;text-align:center;opacity:.65;padding:20px;max-width:320px}
@media(max-width:900px){.ch-wrap{grid-template-columns:1fr;height:calc(100vh - 250px)}.ch-wrap.th .ch-list{display:none}.ch-wrap:not(.th) .ch-th{display:none}.ch-back{display:block}.ch-wrap.solo .ch-back{display:none}}
`;
document.head.appendChild(st);

const ini = n => (String(n || '?').trim()[0] || '?').toUpperCase();
const tm = d => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const dy = d => new Date(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const itErr = m => /Invalid login/i.test(m) ? 'Email o password sbagliate.' : /already registered/i.test(m) ? 'Questa email è già registrata: accedi.' : /Password should/i.test(m) ? 'La password deve avere almeno 6 caratteri.' : /Email not confirmed/i.test(m) ? 'Devi prima confermare l\'email: apri il link che ti è arrivato.' : /rate limit/i.test(m) ? 'Troppi tentativi, riprova tra qualche minuto.' : m;

async function init() {
  if (!CFG.url) { try { const r = await fetch('/api/config'); if (r.ok) Object.assign(CFG, await r.json()); } catch (e) {} }
  if (!CFG.url || !CFG.key || !window.supabase) { root.innerHTML = '<div class="c"><p>La chat si sta attivando: manca solo il collegamento al database.</p></div>'; return; }
  sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  sb.auth.onAuthStateChange((ev, s) => { const u = s && s.user; if ((u && u.id) !== (me && me.id)) { me = u || null; boot(); } });
  const { data } = await sb.auth.getSession();
  me = data.session ? data.session.user : null;
  boot();
}

async function boot() {
  if (chan) { sb.removeChannel(chan); chan = null; }
  prof = null; peers = []; cur = null; msgs = [];
  if (!me) return authView();
  let p = null;
  for (let i = 0; i < 4 && !p; i++) { const r = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle(); p = r.data; if (!p) await new Promise(r => setTimeout(r, 600)); }
  if (!p) { root.innerHTML = '<div class="c"><p>Profilo non trovato.</p><button class="btn" id="chOut">Esci</button></div>'; $('chOut').onclick = () => sb.auth.signOut(); return; }
  prof = p;
  if (prof.role === 'client' && !prof.pro_id && coachCode()) { try { await sb.rpc('join_coach', { code_in: coachCode() }); const r = await sb.from('profiles').select('*').eq('id', me.id).single(); prof = r.data; } catch (e) {} }
  await loadPeers();
  subscribe();
  if (prof.role === 'client' && peers[0]) { cur = peers[0].id; await loadMsgs(); }
  render();
}

function authView() {
  const cc = coachCode();
  root.innerHTML = `<div class="c ch-auth">
    <div class="ch-seg"><button type="button" data-m="in" class="${mode === 'in' ? 'on' : ''}">Accedi</button><button type="button" data-m="up" class="${mode === 'up' ? 'on' : ''}">Registrati</button></div>
    <form class="ch-f" id="chF" autocomplete="on">
    ${mode === 'up' ? `<div class="ch-role"><button type="button" data-r="client" class="${upRole === 'client' ? 'on' : ''}"><b>Sono un cliente</b><span>Seguo un percorso con un coach</span></button><button type="button" data-r="pro" class="${upRole === 'pro' ? 'on' : ''}"><b>Sono un professionista</b><span>Coach, nutrizionista, trainer</span></button></div>
    <label>Nome e cognome<input id="chN" required autocomplete="name"></label>` : ''}
    <label>Email<input id="chE" type="email" required autocomplete="email"></label>
    <label>Password<input id="chP" type="password" required minlength="6" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}"></label>
    ${mode === 'up' && upRole === 'client' ? `<label>Codice del tuo coach<input id="chC" value="${esc(cc)}" placeholder="es. 4F9A2C" style="text-transform:uppercase"></label>` : ''}
    <div class="ch-err" id="chErr" role="alert"></div>
    <button class="btn" style="width:100%" id="chGo">${mode === 'up' ? 'Crea account' : 'Entra'}</button>
    </form></div>`;
  root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; authView(); });
  root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { upRole = b.dataset.r; authView(); });
  $('chF').onsubmit = async e => {
    e.preventDefault(); const err = $('chErr'); err.textContent = ''; $('chGo').disabled = true;
    const email = $('chE').value.trim(), password = $('chP').value;
    try {
      if (mode === 'in') {
        const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error;
      } else {
        const coach = upRole === 'client' ? ($('chC').value || '').trim().toUpperCase() : '';
        if (coach) try { localStorage.setItem('coachCode', coach); } catch (e) {}
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { role: upRole, name: $('chN').value.trim(), coach }, emailRedirectTo: location.origin + '/#messaggi' } });
        if (error) throw error;
        if (!data.session) { const r2 = await sb.auth.signInWithPassword({ email, password }); if (!r2.error) return; }
        if (!data.session) { err.className = 'ch-ok'; err.textContent = 'Account creato. Ti ho mandato una mail: apri il link per confermarla, poi torna qui e accedi.'; mode = 'in'; }
      }
    } catch (x) { err.className = 'ch-err'; err.textContent = itErr(x.message || String(x)); }
    $('chGo') && ($('chGo').disabled = false);
  };
}

async function loadPeers() {
  if (prof.role === 'pro') {
    const { data } = await sb.from('profiles').select('id,name,created_at').eq('pro_id', me.id).order('created_at');
    peers = data || [];
    const { data: m } = await sb.from('messages').select('client_id,sender,body,kind,created_at,read_at').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(500);
    peers.forEach(p => { const mm = (m || []).filter(x => x.client_id === p.id); p.last = mm[0]; p.unread = mm.filter(x => x.sender !== me.id && !x.read_at).length; });
    peers.sort((a, b) => ((b.last && b.last.created_at) || b.created_at).localeCompare((a.last && a.last.created_at) || a.created_at));
  } else if (prof.pro_id) {
    const { data } = await sb.from('profiles').select('id,name').eq('id', prof.pro_id).maybeSingle();
    peers = data ? [data] : [];
  } else peers = [];
}

const pair = () => prof.role === 'pro' ? { client_id: cur, pro_id: me.id } : { client_id: me.id, pro_id: cur };

async function loadMsgs() {
  const p = pair();
  const { data } = await sb.from('messages').select('*').eq('client_id', p.client_id).eq('pro_id', p.pro_id).order('created_at').limit(500);
  msgs = data || [];
  markRead();
}

async function markRead() {
  const ids = msgs.filter(m => m.sender !== me.id && !m.read_at).map(m => m.id);
  if (!ids.length) return;
  const now = new Date().toISOString();
  msgs.forEach(m => { if (ids.includes(m.id)) m.read_at = now; });
  const pe = peers.find(x => x.id === cur); if (pe) pe.unread = 0;
  await sb.from('messages').update({ read_at: now }).in('id', ids);
  badge();
}

function subscribe() {
  const col = prof.role === 'pro' ? 'pro_id' : 'client_id';
  chan = sb.channel('msg-' + me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `${col}=eq.${me.id}` }, async ({ new: m }) => {
    const other = prof.role === 'pro' ? m.client_id : m.pro_id;
    if (prof.role === 'pro' && !peers.find(p => p.id === other)) await loadPeers();
    const pe = peers.find(p => p.id === other);
    if (pe) { pe.last = m; if (m.sender !== me.id && !(other === cur && visible())) pe.unread = (pe.unread || 0) + 1; }
    if (other === cur && !msgs.find(x => x.id === m.id)) { msgs.push(m); if (visible()) markRead(); }
    if (prof.role === 'pro') peers.sort((a, b) => ((b.last && b.last.created_at) || '').localeCompare((a.last && a.last.created_at) || ''));
    render(true);
  }).subscribe();
}

const visible = () => location.hash === '#messaggi' && !document.hidden;
document.addEventListener('visibilitychange', () => { if (visible() && cur) markRead(); });
addEventListener('hashchange', () => { if (visible() && cur) { markRead(); render(true); } });

function badge() {
  const n = peers.reduce((s, p) => s + (p.unread || 0), 0);
  document.querySelectorAll('[data-k="messaggi"]').forEach(a => { let b = a.querySelector('.ch-nb'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge ch-nb'; a.appendChild(b); } b.textContent = n; });
}

function msgsHtml() {
  if (!msgs.length) return `<div class="ch-empty">${prof.role === 'pro' ? 'Nessun messaggio ancora. Scrivi tu per primo.' : 'Scrivi al tuo coach: domande sul piano, dubbi, come ti senti. Ti risponde qui.'}</div>`;
  let last = '', h = '';
  msgs.forEach(m => { const d = dy(m.created_at); if (d !== last) { h += `<div class="ch-day">${d}</div>`; last = d; }
    const out = m.sender === me.id; h += `<div class="ch-m ${out ? 'out' : 'in'}${m.kind === 'audio' ? ' au' : ''}">${m.kind === 'audio' ? `<audio controls preload="metadata" data-a="${esc(m.audio_path)}"${AU[m.audio_path] ? ` src="${esc(AU[m.audio_path])}"` : ''}></audio>` : esc(m.body)}<small>${m.kind === 'audio' && m.duration ? fmt(m.duration) + ' · ' : ''}${tm(m.created_at)}${out && m.read_at ? ' · letto' : ''}</small></div>`; });
  return h;
}

function render(soft) {
  if (!prof) return;
  badge();
  const peer = peers.find(p => p.id === cur);
  if (soft && $('chMs') && (prof.role === 'pro' ? $('chL') : true)) {
    const playing = [...$('chMs').querySelectorAll('audio')].find(a => !a.paused);
    if (playing) { playing.addEventListener('ended', () => render(true), { once: true }); if ($('chL')) $('chL').innerHTML = listHtml(); return; }
    $('chMs').innerHTML = msgsHtml(); $('chMs').scrollTop = 1e9; loadAudio();
    if ($('chL')) $('chL').innerHTML = listHtml();
    return;
  }
  const link = prof.code ? `${location.origin}/?coach=${prof.code}` : '';
  let body;
  if (prof.role === 'client' && !prof.pro_id) {
    body = `<div class="c ch-auth"><h2>Collegati al tuo coach</h2><p class="note">Inserisci il codice che ti ha dato il tuo coach.</p>
      <form class="ch-f" id="chJ"><label>Codice<input id="chJC" value="${esc(coachCode())}" required style="text-transform:uppercase"></label><div class="ch-err" id="chJE"></div><button class="btn">Collega</button></form></div>`;
  } else {
    const solo = prof.role === 'client';
    body = `<div class="ch-wrap ${cur ? 'th' : ''} ${solo ? 'solo' : ''}" id="chW" style="${solo ? 'grid-template-columns:1fr' : ''}">
      ${solo ? '' : `<div class="ch-list" id="chL">${listHtml()}</div>`}
      <div class="ch-th">${peer ? `<div class="ch-hd"><button class="ch-back" id="chBk" aria-label="Indietro">‹</button><span class="ch-av">${esc(ini(peer.name))}</span>${esc(peer.name || 'Senza nome')}${solo ? '<span class="note" style="margin-left:auto;font-weight:500">il tuo coach</span>' : ''}</div>
        <div class="ch-ms" id="chMs">${msgsHtml()}</div>
        <form class="ch-in" id="chS"><textarea id="chT" rows="1" placeholder="Scrivi un messaggio" aria-label="Messaggio"></textarea>${canRec() ? `<button type="button" class="ch-mic" id="chMic" aria-label="Registra un vocale" title="Messaggio vocale"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button>` : ''}<button class="btn" id="chSend">Invia</button></form>
        <div class="ch-in" id="chR" hidden><div class="ch-rec"><i></i><span id="chRt">0:00</span><span class="note" style="font-weight:500">Sto registrando…</span></div><button type="button" class="chip" id="chRx">Annulla</button><button type="button" class="btn" id="chRs">Invia</button></div>`
        : `<div class="ch-empty">${peers.length ? 'Scegli un cliente a sinistra.' : 'Nessun cliente ancora. Manda il tuo link invito: chi si registra da lì finisce qui.'}</div>`}</div></div>`;
  }
  root.innerHTML = `<div class="ch-top"><div><b>${esc(prof.name || me.email)}</b> <span class="note">· ${prof.role === 'pro' ? 'professionista' : 'cliente'}</span></div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${prof.role === 'pro' ? `<div class="ch-inv">Codice invito <code>${esc(prof.code)}</code><button class="chip" id="chCp">Copia link</button></div>` : ''}<button class="chip" id="chOut">Esci</button></div></div>${body}`;
  $('chOut').onclick = () => sb.auth.signOut();
  if ($('chCp')) $('chCp').onclick = async () => { try { await navigator.clipboard.writeText(link); $('chCp').textContent = 'Copiato'; } catch (e) { prompt('Link invito', link); } };
  if ($('chL')) $('chL').onclick = async e => { const b = e.target.closest('[data-p]'); if (!b) return; cur = b.dataset.p; msgs = []; render(); await loadMsgs(); render(); };
  if ($('chBk')) $('chBk').onclick = () => { cur = null; render(); };
  if ($('chMs')) { $('chMs').scrollTop = 1e9; loadAudio(); }
  if ($('chJ')) $('chJ').onsubmit = async e => { e.preventDefault(); const { error } = await sb.rpc('join_coach', { code_in: $('chJC').value }); if (error) { $('chJE').textContent = /Codice/.test(error.message) ? 'Codice non valido.' : error.message; return; } try { localStorage.setItem('coachCode', $('chJC').value.toUpperCase()); } catch (x) {} boot(); };
  if ($('chS')) {
    const t = $('chT');
    t.oninput = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; };
    t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('chS').requestSubmit(); } };
    $('chS').onsubmit = async e => {
      e.preventDefault(); const body = t.value.trim(); if (!body) return;
      t.value = ''; t.style.height = 'auto'; $('chSend').disabled = true;
      const { data, error } = await sb.from('messages').insert({ ...pair(), sender: me.id, body }).select().single();
      $('chSend').disabled = false;
      if (error) { t.value = body; alertBox(error.message); return; }
      if (!msgs.find(x => x.id === data.id)) msgs.push(data);
      const pe = peers.find(p => p.id === cur); if (pe) pe.last = data;
      render(true); t.focus();
    };
    if ($('chMic')) $('chMic').onclick = startRec;
    $('chRx').onclick = () => stopRec(false);
    $('chRs').onclick = () => stopRec(true);
  }
}

/* ---- vocali ---- */
const AU = {};
const fmt = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const canRec = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
let rec = null;
async function loadAudio() {
  const els = [...root.querySelectorAll('audio[data-a]')].filter(a => !a.getAttribute('src'));
  const need = [...new Set(els.map(a => a.dataset.a).filter(p => !AU[p]))];
  if (need.length) { const { data } = await sb.storage.from('voice').createSignedUrls(need, 60 * 60 * 6); (data || []).forEach(d => { if (d.signedUrl) AU[d.path] = d.signedUrl; }); }
  els.forEach(a => { if (!AU[a.dataset.a]) return; a.src = AU[a.dataset.a];
    a.addEventListener('loadedmetadata', () => { if (a.duration === Infinity) { const f = () => { a.removeEventListener('timeupdate', f); a.currentTime = 0; }; a.addEventListener('timeupdate', f); a.currentTime = 1e7; } }, { once: true }); });
}
async function startRec() {
  if (rec) return;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { alertBox('serve il permesso del microfono. Attivalo nelle impostazioni del browser o del telefono.'); return; }
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  const mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined);
  const chunks = []; const t0 = Date.now();
  rec = { mr, stream, chunks, t0, send: false, timer: setInterval(() => { const s = (Date.now() - t0) / 1000; $('chRt') && ($('chRt').textContent = fmt(s)); if (s >= 300) stopRec(true); }, 250) };
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.onstop = () => finishRec();
  mr.start(250);
  $('chS').hidden = true; $('chR').hidden = false; $('chRt').textContent = '0:00';
}
function stopRec(send) { if (!rec) return; rec.send = send; clearInterval(rec.timer); try { rec.mr.stop(); } catch (e) { finishRec(); } rec.stream.getTracks().forEach(t => t.stop()); }
async function finishRec() {
  const r = rec; rec = null; if (!r) return;
  if ($('chS')) { $('chS').hidden = false; $('chR').hidden = true; }
  const dur = (Date.now() - r.t0) / 1000;
  if (!r.send || dur < 0.8 || !r.chunks.length) return;
  const mime = (r.mr.mimeType || r.chunks[0].type || 'audio/webm').split(';')[0];
  const ext = /mp4|aac|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm';
  const blob = new Blob(r.chunks, { type: mime });
  const p = pair(); const path = `${p.client_id}/${p.pro_id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  $('chMic') && ($('chMic').disabled = true);
  const up = await sb.storage.from('voice').upload(path, blob, { contentType: mime === 'audio/m4a' ? 'audio/mp4' : mime, upsert: false });
  if (up.error) { $('chMic') && ($('chMic').disabled = false); alertBox(up.error.message); return; }
  AU[path] = URL.createObjectURL(blob);
  const { data, error } = await sb.from('messages').insert({ ...p, sender: me.id, kind: 'audio', audio_path: path, duration: Math.round(dur * 10) / 10, body: '' }).select().single();
  $('chMic') && ($('chMic').disabled = false);
  if (error) { alertBox(error.message); return; }
  if (!msgs.find(x => x.id === data.id)) msgs.push(data);
  const pe = peers.find(x => x.id === cur); if (pe) pe.last = data;
  render(true);
}

function listHtml() {
  return peers.map(p => `<button type="button" data-p="${p.id}" class="${p.id === cur ? 'on' : ''}"><span class="ch-av">${esc(ini(p.name))}</span><span style="min-width:0"><span class="nm">${esc(p.name || 'Senza nome')}</span><br><span class="lm">${p.last ? esc((p.last.sender === me.id ? 'Tu: ' : '') + (p.last.kind === 'audio' ? '🎤 Messaggio vocale' : p.last.body)) : 'Nuovo cliente'}</span></span>${p.unread ? `<span class="ch-badge">${p.unread}</span>` : ''}</button>`).join('') || '<div class="ch-empty">Nessun cliente ancora.</div>';
}

function alertBox(m) { const t = $('toast'); if (t) { t.textContent = 'Messaggio non inviato: ' + m; t.hidden = false; setTimeout(() => t.hidden = true, 4000); } }

init();
})();
