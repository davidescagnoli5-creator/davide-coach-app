/* Community dei clienti di un coach: post con foto/video, commenti, reazioni. Partecipazione a scelta (profiles.prefs.community),
   il coach può pubblicare per gruppo/sottogruppo. Tabelle com_posts, com_comments, com_reactions; file nel bucket 'community'. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._c); t._c = setTimeout(() => t.hidden = true, 3500); } };
  const fmt = d => new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const safe = n => String(n || 'file').normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80);
  const box = $('cmBox'); if (!box) return;
  const EMO = ['👍', '❤️', '🔥', '💪', '👏'];

  const st = document.createElement('style');
  st.textContent = `#cmBox{max-width:720px}
#cmBox .cmC{border:1px solid var(--line);border-radius:18px;padding:14px 16px;background:var(--bg);margin-bottom:12px}
#cmBox .cmC.new{border-left:4px solid var(--blu)}
#cmBox .cmH{display:flex;gap:10px;align-items:center;margin-bottom:8px}#cmBox .cmH .av{width:38px;height:38px;border-radius:50%;background:var(--ice);display:grid;place-items:center;font-weight:800;color:var(--blu2);flex:none}
#cmBox .cmH small{display:block;color:var(--mut);font-size:12px}
#cmBox .cmB{white-space:pre-wrap;line-height:1.45}
#cmBox .cmM img,#cmBox .cmM video{max-width:100%;border-radius:14px;margin-top:8px;display:block;max-height:460px}
#cmBox .cmR{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#cmBox .cmR button,#cmBox .cmT button:not(.btn){border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 10px;cursor:pointer;font-weight:700;min-height:34px}
#cmBox .cmR button.on{border-color:var(--blu);background:var(--ice)}
#cmBox .cmK{margin-top:10px;border-top:1px solid var(--line);padding-top:8px}
#cmBox .cmK .k{font-size:14px;padding:6px 0}#cmBox .cmK .k b{margin-right:6px}#cmBox .cmK .k small{color:var(--mut);margin-left:6px}
#cmBox .cmK form{display:flex;gap:6px;margin-top:6px}#cmBox .cmK input{flex:1}
#cmBox .cmT{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}#cmBox .cmT button:not(.btn).on{background:var(--blu);color:#fff;border-color:var(--blu)}
#cmBox textarea{width:100%;box-sizing:border-box}`;
  document.head.appendChild(st);

  let me = null, prof = null, posts = [], coms = [], reacts = [], groups = [], err = '', chan = null, files = [], grp = null, cur = null;
  const owner = () => isPro() ? me.id : prof.pro_id;
  const on = () => isPro() || !!((prof.prefs || {}).community);
  const seenKey = () => 'comSeen:' + (me ? me.id : '');
  const signedC = {};
  async function signed(p) { if (signedC[p]) return signedC[p]; const r = await dc().sb.storage.from('community').createSignedUrl(p, 3600); const u = r.data && r.data.signedUrl || ''; if (u) signedC[p] = u; return u; }
  function badge() {
    const s = localStorage.getItem(seenKey()) || ''; const n = on() ? posts.filter(p => p.author !== me.id && p.created_at > s).length : 0;
    document.querySelectorAll('[data-k="community"]').forEach(a => { let b = a.querySelector('.cm-nb'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge cm-nb'; a.appendChild(b); } b.textContent = n; });
  }

  async function load() {
    const sb = dc().sb; if (!owner() || !on()) { posts = []; badge(); return; }
    const r = await sb.from('com_posts').select('*').eq('pro_id', owner()).order('created_at', { ascending: false }).limit(60);
    if (r.error) { err = r.error.message; posts = []; return; } err = ''; posts = r.data || [];
    const ids = posts.map(p => p.id);
    if (ids.length) { const [c, x] = await Promise.all([sb.from('com_comments').select('*').in('post_id', ids).order('created_at'), sb.from('com_reactions').select('*').in('post_id', ids)]); coms = c.data || []; reacts = x.data || []; } else { coms = []; reacts = []; }
    if (!groups.length) {
      if (isPro()) { const g = await sb.from('client_groups').select('id,name,parent_id').eq('pro_id', me.id).order('name'); groups = g.data || []; }
      else { try { const g = await sb.rpc('my_groups'); groups = Array.isArray(g.data) ? g.data : []; } catch (e) { groups = []; } }
    }
    badge();
  }
  const gName = id => id == null ? 'Tutti' : ((groups.find(g => g.id === id) || {}).name || 'Gruppo');
  const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

  function draw() {
    if (!me) { box.innerHTML = '<p class="sub">Accedi dalla sezione Messaggi per entrare nella community.</p>'; return; }
    if (!isPro() && !prof.pro_id) { box.innerHTML = '<p class="sub">Collegati al tuo coach per entrare nella sua community.</p>'; return; }
    if (!on()) {
      box.innerHTML = `<div class="cmC"><h3 style="margin:0 0 6px">Vuoi partecipare?</h3><p class="note" style="margin:0 0 10px">Nella community vedi i post del coach e degli altri clienti che hanno scelto di partecipare, e loro vedono i tuoi post con il tuo nome. I tuoi dati (peso, misure, wearable) restano privati: si vede solo quello che pubblichi tu.</p><button class="btn" id="cmJoin" type="button">Partecipa alla community</button></div>`;
      $('cmJoin').onclick = () => setOn(true); return;
    }
    const seen = localStorage.getItem(seenKey()) || '';
    const mine = (pid, e) => reacts.some(r => r.post_id === pid && r.user_id === me.id && r.emoji === e);
    box.innerHTML = `${err ? `<p class="note" style="color:#c62828">Community non ancora attiva: manca l'aggiornamento del database (supabase-step8.sql). ${esc(err)}</p>` : ''}
      <div class="cmC"><textarea id="cmTxt" rows="3" placeholder="${isPro() ? 'Scrivi ai tuoi clienti: sfida della settimana, consiglio, domanda…' : 'Racconta un progresso, fai una domanda, condividi una ricetta…'}"></textarea>
        <div class="cmT"><label class="chip" style="cursor:pointer;margin:0">📷 Foto o video<input type="file" id="cmF" accept="image/*,video/*" hidden></label><span class="note" id="cmFn">${esc(files.map(f => f.name).join(', '))}</span></div>
        ${groups.length ? `<div class="cmT"><span class="note">Chi lo vede:</span><button type="button" data-g="" class="${grp == null ? 'on' : ''}">${isPro() ? 'Tutti' : 'Tutta la community'}</button>${groups.map(g => `<button type="button" data-g="${g.id}" class="${grp === g.id ? 'on' : ''}">${g.parent_id ? '↳ ' : ''}${esc(g.name)}</button>`).join('')}</div>` : ''}
        <div class="cmT" style="justify-content:space-between">${isPro() ? '<span></span>' : '<button type="button" id="cmOff" style="font-weight:600">Esci dalla community</button>'}<button class="btn" id="cmGo" type="button">Pubblica</button></div></div>
      ${posts.map(p => { const K = coms.filter(c => c.post_id === p.id), isNew = p.author !== me.id && p.created_at > seen;
        return `<article class="cmC ${isNew ? 'new' : ''}" data-p="${p.id}"><div class="cmH"><span class="av">${esc(ini(p.author_name))}</span><div style="flex:1"><b>${esc(p.author_name || 'Utente')}${p.author === p.pro_id ? ' · coach' : ''}</b><small>${fmt(p.created_at)}${isPro() || p.group_id != null ? ' · ' + esc(gName(p.group_id)) : ''}</small></div>
          ${p.author === me.id || isPro() ? '<button type="button" data-rm title="Elimina" style="border:0;background:none;cursor:pointer;color:var(--mut);font-size:18px">🗑</button>' : ''}</div>
          ${p.body ? `<div class="cmB">${esc(p.body)}</div>` : ''}
          ${p.media_path ? `<div class="cmM">${/^video\//.test(p.media_type || '') ? `<video controls playsinline preload="metadata" data-m="${esc(p.media_path)}"></video>` : `<img alt="" data-m="${esc(p.media_path)}">`}</div>` : ''}
          <div class="cmR">${EMO.map(e => { const n = reacts.filter(r => r.post_id === p.id && r.emoji === e).length; return `<button type="button" data-e="${e}" class="${mine(p.id, e) ? 'on' : ''}">${e}${n ? ' ' + n : ''}</button>`; }).join('')}</div>
          <div class="cmK">${K.map(c => `<div class="k"><b>${esc(c.author_name || 'Utente')}</b>${esc(c.body)}<small>${fmt(c.created_at)}</small>${c.author === me.id || isPro() ? ` <button type="button" data-rc="${c.id}" style="border:0;background:none;cursor:pointer;color:var(--mut)">×</button>` : ''}</div>`).join('')}
          <form data-c><input placeholder="Scrivi un commento" aria-label="Commento"><button class="btn lt" type="submit">Invia</button></form></div></article>`; }).join('') || '<p class="note">Ancora nessun post. Inizia tu.</p>'}`;
    box.querySelectorAll('[data-m]').forEach(async el => { const u = await signed(el.dataset.m); if (u) { el.src = u; if (el.tagName === 'IMG') el.onclick = () => window.open(u, '_blank'); } });
    $('cmF').onchange = e => { files = [...e.target.files].slice(0, 1); $('cmFn').textContent = files.map(f => f.name).join(', '); };
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { grp = b.dataset.g ? +b.dataset.g : null; box.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('on', x === b)); });
    const off = $('cmOff'); if (off) off.onclick = () => setOn(false);
    $('cmGo').onclick = publish;
  }
  box.addEventListener('click', async e => {
    const art = e.target.closest('[data-p]'); if (!art) return; const pid = +art.dataset.p, sb = dc().sb;
    const em = e.target.closest('[data-e]');
    if (em) { const x = em.dataset.e, had = reacts.some(r => r.post_id === pid && r.user_id === me.id && r.emoji === x);
      const r = had ? await sb.from('com_reactions').delete().eq('post_id', pid).eq('user_id', me.id).eq('emoji', x) : await sb.from('com_reactions').insert({ post_id: pid, user_id: me.id, emoji: x });
      if (r.error) return toast(r.error.message);
      reacts = had ? reacts.filter(r => !(r.post_id === pid && r.user_id === me.id && r.emoji === x)) : reacts.concat({ post_id: pid, user_id: me.id, emoji: x }); draw(); return; }
    if (e.target.closest('[data-rm]')) { if (!confirm('Eliminare il post?')) return; const r = await sb.from('com_posts').delete().eq('id', pid); if (r.error) return toast(r.error.message); posts = posts.filter(p => p.id !== pid); draw(); return; }
    const rc = e.target.closest('[data-rc]'); if (rc) { const r = await sb.from('com_comments').delete().eq('id', +rc.dataset.rc); if (r.error) return toast(r.error.message); coms = coms.filter(c => c.id !== +rc.dataset.rc); draw(); }
  });
  box.addEventListener('submit', async e => {
    const f = e.target.closest('[data-c]'); if (!f) return; e.preventDefault();
    const pid = +f.closest('[data-p]').dataset.p, inp = f.querySelector('input'), body = inp.value.trim(); if (!body) return;
    const r = await dc().sb.from('com_comments').insert({ post_id: pid, author: me.id, author_name: prof.name || '', body }).select('*').single();
    if (r.error) return toast('Non inviato: ' + r.error.message);
    coms.push(r.data); draw(); if (window.DCPOINTS && !isPro()) window.DCPOINTS.award('community', 'c' + r.data.id, 2);
  });
  async function publish() {
    const body = $('cmTxt').value.trim(); if (!body && !files.length) { toast('Scrivi qualcosa o aggiungi una foto'); return; }
    const b = $('cmGo'); b.disabled = true; b.textContent = 'Pubblico…'; const sb = dc().sb;
    try {
      let media_path = null, media_type = null;
      if (files[0]) { const f = files[0]; if (f.size > 50 * 1024 * 1024) throw new Error('il file supera 50 MB');
        media_path = `${owner()}/${me.id}/${Date.now()}-${safe(f.name)}`; media_type = f.type || 'application/octet-stream';
        const u = await sb.storage.from('community').upload(media_path, f, { contentType: media_type }); if (u.error) throw u.error; }
      const r = await sb.from('com_posts').insert({ pro_id: owner(), author: me.id, author_name: prof.name || '', group_id: grp, body, media_path, media_type }).select('*').single();
      if (r.error) throw r.error;
      posts.unshift(r.data); files = []; draw(); toast('Pubblicato');
      if (window.DCPOINTS && !isPro()) window.DCPOINTS.award('community', 'p' + r.data.id, 5);
    } catch (x) { b.disabled = false; b.textContent = 'Pubblica'; toast('Non pubblicato: ' + (x.message || x)); }
  }
  async function setOn(v) {
    const sb = dc().sb; const prefs = Object.assign({}, prof.prefs || {}, { community: v });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return; }
    prof.prefs = prefs; if (v) { await load(); toast('Benvenuto nella community'); } else { posts = []; toast('Sei uscito dalla community'); }
    badge(); draw(); sub();
  }
  function markSeen() { if (!me || !posts[0]) return; const m = posts.reduce((a, p) => p.created_at > a ? p.created_at : a, ''); setTimeout(() => { if (location.hash === '#community') { localStorage.setItem(seenKey(), m); badge(); } }, 3000); }
  function sub() {
    const sb = dc().sb; if (chan) { sb.removeChannel(chan); chan = null; } if (!owner() || !on()) return;
    chan = sb.channel('com-' + me.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'com_posts', filter: `pro_id=eq.${owner()}` }, async ({ new: n }) => { if (n.author === me.id) return; await load(); toast(`${n.author_name || 'Nuovo post'} ha pubblicato nella community`); if (location.hash === '#community') { draw(); markSeen(); } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'com_comments' }, async ({ new: n }) => { if (n.author === me.id || !posts.some(p => p.id === n.post_id)) return; coms.push(n); if (posts.some(p => p.id === n.post_id && p.author === me.id)) toast(`${n.author_name || 'Qualcuno'} ha commentato il tuo post`); if (location.hash === '#community') draw(); })
      .subscribe();
  }
  async function start() {
    const d = dc(); me = d.me; prof = d.prof; if (!me || !prof) { draw(); return; }
    if (cur === me.id) return; cur = me.id;
    await load(); sub(); if (location.hash === '#community') { draw(); markSeen(); }
  }
  addEventListener('hashchange', () => { if (location.hash === '#community') { if (me) load().then(() => { draw(); markSeen(); }); else draw(); } });
  addEventListener('dc-auth', () => { cur = null; start(); });
  if (window.DC) start(); else draw();
})();
