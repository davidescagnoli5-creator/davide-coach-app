/* Community dei clienti di un coach, a spazi come le community di WhatsApp.
   Spazi e sottospazi creati dal coach (tabella com_spaces, step 19): chi li vede (tutti, gruppi, clienti scelti), visibili o nascosti,
   scrivono tutti o solo il coach, commenti sì/no, bloccati (leggono ma non scrivono), blocco totale di un cliente (coach_clients.com_ban).
   Lo spazio "Generale" tiene i post di prima (space_id vuoto) con la scelta del gruppo come prima.
   Partecipazione a scelta (profiles.prefs.community). Post con foto/video (bucket 'community'), commenti, reazioni, post fissati. */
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
  const FREE = [['Community libera', '🌍', 'Lo spazio di tutti: presentati, racconta, chiedi.'], ['Ricette', '🥗', 'Le vostre ricette e idee per i pasti.'], ['Progressi', '📈', 'Foto e traguardi: festeggiamoli insieme.'], ['Allenamenti', '🏋️', 'Video, esecuzioni e consigli tra voi.'], ['Domande', '❓', 'Chiedi qualsiasi cosa al coach e agli altri.']];

  const st = document.createElement('style');
  st.textContent = `#cmBox{max-width:1100px}
#cmBox .cmW{display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;align-items:start}
#cmBox .cmS{border:1px solid var(--line);border-radius:18px;background:var(--bg);padding:8px;position:sticky;top:12px;display:grid;gap:2px;align-content:start}
#cmBox .cmS .hd{display:flex;gap:6px;align-items:center;justify-content:space-between;padding:4px 6px 8px;font-weight:800}
#cmBox .cmS a{display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:12px;color:inherit;text-decoration:none;cursor:pointer;min-height:44px;box-sizing:border-box}
#cmBox .cmS a.cmSub{padding-left:28px}#cmBox .cmS a:hover{background:var(--ice)}#cmBox .cmS a.on{background:var(--blu);color:#fff}#cmBox .cmS a.on small{color:#fff}
#cmBox .cmS a .ic{width:32px;height:32px;border-radius:10px;background:var(--ice);display:grid;place-items:center;font-size:17px;flex:none}#cmBox .cmS a.cmSub .ic{width:26px;height:26px;font-size:14px}
#cmBox .cmS a .tx{flex:1;min-width:0;display:grid}#cmBox .cmS a .tx b{font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cmBox .cmS a small{color:var(--mut);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cmBox .cmS a .nb{background:#22a06b;color:#fff;border-radius:999px;font-size:11px;font-weight:800;padding:1px 7px}
#cmBox .cmS .tools{display:flex;gap:6px;flex-wrap:wrap;padding:8px 6px 4px;border-top:1px solid var(--line);margin-top:6px}
#cmBox .cmSH{display:flex;gap:10px;align-items:center;margin-bottom:10px}#cmBox .cmSH .ic{font-size:26px}#cmBox .cmSH h2{margin:0;font-size:20px}#cmBox .cmSH p{margin:2px 0 0;color:var(--mut);font-size:13px}
#cmBox .cmBack{display:none}
#cmBox .cmInfo{background:var(--ice);border-radius:12px;padding:8px 12px;font-size:13px;margin-bottom:12px}
#cmBox .cmC{border:1px solid var(--line);border-radius:18px;padding:14px 16px;background:var(--bg);margin-bottom:12px}
#cmBox .cmC.new{border-left:4px solid var(--blu)}#cmBox .cmC.pin{border-color:var(--blu)}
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
#cmBox textarea{width:100%;box-sizing:border-box}
#cmBox .cmX{border:0;background:none;cursor:pointer;color:var(--mut);font-size:17px;min-width:34px;min-height:34px}
.cmE .bx{max-height:88vh;overflow:auto}.cmE label{font-size:13px;color:var(--mut);display:grid;gap:4px}
.cmE :is(input:not([type=checkbox]):not([type=radio]),select,textarea){border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;background:var(--bg);color:inherit;font:inherit;font-size:16px;box-sizing:border-box;width:100%}
.cmE .row{display:grid;grid-template-columns:80px 1fr;gap:8px}.cmE fieldset{border:1.5px solid var(--line);border-radius:12px;padding:8px 10px;display:grid;gap:6px;margin:0}
.cmE legend{font-size:13px;font-weight:700;padding:0 4px}.cmE label.ck{display:flex;gap:8px;align-items:center;color:var(--ink);font-size:14.5px}
.cmE .ck input{width:20px;height:20px;accent-color:var(--blu);flex:none}.cmE .lst{display:grid;gap:4px;max-height:170px;overflow:auto;padding-left:4px}
@media(max-width:899px){#cmBox .cmW{grid-template-columns:1fr}#cmBox .cmW.feed .cmS{display:none}#cmBox .cmW.list .cmF{display:none}#cmBox .cmS{position:static}#cmBox .cmBack{display:inline-flex}}`;
  document.head.appendChild(st);

  let me = null, prof = null, posts = [], coms = [], reacts = [], groups = [], spaces = null, clients = [], bans = {}, err = '', chan = null, files = [], grp = null, started = null;
  let cur = null, mView = 'list';
  const owner = () => isPro() ? me.id : prof.pro_id;
  const on = () => isPro() || !!((prof.prefs || {}).community);
  const sKey = s => s == null ? 'g' : String(s);
  const seenGet = () => { try { return JSON.parse(localStorage.getItem('comSeen2:' + me.id) || '{}'); } catch (e) { return {}; } };
  const seenOf = k => seenGet()[k] || (k === 'g' ? localStorage.getItem('comSeen:' + me.id) || '' : '');
  const signedC = {};
  async function signed(p) { if (signedC[p]) return signedC[p]; const r = await dc().sb.storage.from('community').createSignedUrl(p, 3600); const u = r.data && r.data.signedUrl || ''; if (u) signedC[p] = u; return u; }
  const spOf = p => p.space_id == null ? null : p.space_id;
  const unread = k => { const s = seenOf(k); return posts.filter(p => sKey(spOf(p)) === k && p.author !== me.id && p.created_at > s).length; };
  function badge() {
    const n = on() && me ? posts.filter(p => p.author !== me.id && p.created_at > seenOf(sKey(spOf(p)))).length : 0;
    document.querySelectorAll('[data-k="community"]').forEach(a => { let b = a.querySelector('.cm-nb'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge cm-nb'; a.appendChild(b); } b.textContent = n; });
  }
  const space = id => (spaces || []).find(s => s.id === id);
  const canWrite = () => cur == null ? (isPro() || !bans.me) : (isPro() || !!(space(cur) || {}).can_write);
  const canComment = p => p.space_id == null ? (isPro() || !bans.me) : (isPro() || !!(space(p.space_id) || {}).can_comment);

  async function load() {
    const sb = dc().sb; if (!owner() || !on()) { posts = []; badge(); return; }
    const r = await sb.from('com_posts').select('*').eq('pro_id', owner()).order('created_at', { ascending: false }).limit(200);
    if (r.error) { err = r.error.message; posts = []; return; } err = ''; posts = r.data || [];
    const ids = posts.map(p => p.id);
    if (ids.length) { const [c, x] = await Promise.all([sb.from('com_comments').select('*').in('post_id', ids).order('created_at'), sb.from('com_reactions').select('*').in('post_id', ids)]); coms = c.data || []; reacts = x.data || []; } else { coms = []; reacts = []; }
    if (isPro()) {
      const [g, s, c, cc] = await Promise.all([sb.from('client_groups').select('id,name,parent_id').eq('pro_id', me.id).order('name'), sb.from('com_spaces').select('*').eq('pro_id', me.id).order('sort').order('id'),
        sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'), sb.from('coach_clients').select('client_id,com_ban').eq('pro_id', me.id)]);
      groups = g.data || []; spaces = s.error ? null : (s.data || []).map(x => Object.assign(x, { can_write: true, can_comment: true })); clients = c.data || [];
      bans = {}; (cc.data || []).forEach(x => { if (x.com_ban) bans[x.client_id] = true; });
    } else {
      try { const g = await sb.rpc('my_groups'); groups = Array.isArray(g.data) ? g.data : []; } catch (e) { groups = []; }
      try { const s = await sb.rpc('my_spaces'); spaces = s.error || !Array.isArray(s.data) ? null : s.data; } catch (e) { spaces = null; }
      // blocco totale: il cliente lo deduce dal fatto che non può scrivere in nessuno spazio aperto
      bans = {}; const open = (spaces || []).filter(x => x.mode === 'open'); if (open.length && open.every(x => !x.can_write)) bans.me = true;
    }
    if (cur != null && !space(cur)) cur = null;
    badge();
  }
  const gName = id => id == null ? 'Tutti' : ((groups.find(g => g.id === id) || {}).name || 'Gruppo');
  const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const roots = () => (spaces || []).filter(s => !s.parent_id || !space(s.parent_id));
  const kids = id => (spaces || []).filter(s => s.parent_id === id);
  function spTags(s) {
    if (!isPro()) return s.mode === 'read' ? 'Solo il coach scrive' : (s.can_write ? '' : 'Puoi solo leggere');
    const t = []; if (s.visible === false) t.push('nascosto'); if (s.mode === 'read') t.push('solo tu scrivi');
    t.push(!s.audience || s.audience === 'all' ? 'tutti' : s.audience === 'groups' ? (s.groups || []).map(gName).join(', ') || 'nessun gruppo' : (s.clients || []).length + ' clienti');
    const nb = (s.blocked_users || []).length + (s.blocked_groups || []).length; if (nb) t.push('bloccati ' + nb); return t.join(' · ');
  }
  function lastTxt(k) { const p = posts.find(x => sKey(spOf(x)) === k); return p ? (p.author_name || '') + ': ' + (p.body || '📷').slice(0, 40) : ''; }
  function item(s, sub) {
    const k = sKey(s ? s.id : null), n = unread(k), tg = s ? spTags(s) : '', lt = lastTxt(k);
    const small = isPro() && s ? tg : (lt || tg || (s ? s.descr : 'Post di tutta la community'));
    return `<a data-sp="${k}" class="${sub ? 'cmSub' : ''} ${sKey(cur) === k ? 'on' : ''}" role="button" tabindex="0"><span class="ic">${s ? esc(s.icon || '💬') : '💬'}</span><span class="tx"><b>${s ? esc(s.name) : 'Generale'}</b><small>${esc(small)}</small></span>${n ? `<span class="nb">${n}</span>` : ''}</a>`;
  }
  function listHtml() {
    let h = `<div class="hd"><span>Spazi</span></div>` + item(null);
    roots().forEach(s => { h += item(s); kids(s.id).forEach(c => { h += item(c, true); }); });
    if (isPro()) h += `<div class="tools">${spaces === null ? '<span class="note">Gli spazi si attivano con l\'aggiornamento del database (step 19).</span>' : `<button class="btn ghost" data-cm="new">+ Spazio</button>${spaces.some(s => s.name === FREE[0][0]) ? '' : '<button class="chip" data-cm="free">Crea la community libera</button>'}<button class="chip" data-cm="people">Persone e blocchi</button>`}</div>`;
    return h;
  }

  function draw() {
    if (!me) { box.innerHTML = '<p class="sub">Accedi dalla sezione Messaggi per entrare nella community.</p>'; return; }
    if (!isPro() && !prof.pro_id) { box.innerHTML = '<p class="sub">Collegati al tuo coach per entrare nella sua community.</p>'; return; }
    if (!on()) {
      box.innerHTML = `<div class="cmC"><h3 style="margin:0 0 6px">Vuoi partecipare?</h3><p class="note" style="margin:0 0 10px">Nella community vedi i post del coach e degli altri clienti che hanno scelto di partecipare, e loro vedono i tuoi post con il tuo nome. I tuoi dati (peso, misure, wearable) restano privati: si vede solo quello che pubblichi tu.</p><button class="btn" id="cmJoin" type="button">Partecipa alla community</button></div>`;
      $('cmJoin').onclick = () => setOn(true); return;
    }
    const hasSp = (spaces || []).length > 0 || isPro();
    const S = cur == null ? null : space(cur), k = sKey(cur), seen = seenOf(k);
    const mine = (pid, e) => reacts.some(r => r.post_id === pid && r.user_id === me.id && r.emoji === e);
    const P = posts.filter(p => sKey(spOf(p)) === k).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.created_at < b.created_at ? 1 : -1));
    const info = S ? (S.mode === 'read' ? (isPro() ? 'Spazio di annunci: solo tu pubblichi' + (S.comments ? ', i clienti possono commentare.' : ', i clienti leggono soltanto.') : 'Qui pubblica solo il coach' + (S.can_comment ? ': puoi commentare.' : '.')) : (!S.can_write ? 'Puoi leggere ma non scrivere in questo spazio.' : '')) : (!canWrite() ? 'Puoi leggere ma non scrivere nella community.' : '');
    const feed = `${err ? `<p class="note" style="color:#c62828">Community non ancora attiva: manca l'aggiornamento del database. ${esc(err)}</p>` : ''}
      <div class="cmSH">${hasSp ? '<button class="chip cmBack" data-cm="list" aria-label="Torna agli spazi">‹ Spazi</button>' : ''}<span class="ic">${S ? esc(S.icon) : '💬'}</span><div style="flex:1"><h2>${S ? esc(S.name) : 'Generale'}</h2><p>${esc(S ? S.descr : 'Lo spazio di tutta la community')}</p></div>${posts.some(p => sKey(spOf(p)) === k && p.author !== me.id) ? '<button class="chip" data-cm="unr" title="La notifica torna finché non riapri lo spazio">Segna non letto</button>' : ''}${S && isPro() ? `<button class="chip" data-cm="edit:${S.id}">Modifica</button>` : ''}</div>
      ${info ? `<div class="cmInfo">${esc(info)}</div>` : ''}
      ${canWrite() ? `<div class="cmC"><textarea id="cmTxt" rows="3" placeholder="${isPro() ? 'Scrivi ai tuoi clienti: sfida della settimana, consiglio, domanda…' : 'Racconta un progresso, fai una domanda, condividi una ricetta…'}"></textarea>
        <div class="cmT"><label class="chip" style="cursor:pointer;margin:0">📷 Foto o video<input type="file" id="cmF" accept="image/*,video/*" hidden></label><span class="note" id="cmFn">${esc(files.map(f => f.name).join(', '))}</span></div>
        ${cur == null && groups.length ? `<div class="cmT"><span class="note">Chi lo vede:</span><button type="button" data-g="" class="${grp == null ? 'on' : ''}">${isPro() ? 'Tutti' : 'Tutta la community'}</button>${groups.map(g => `<button type="button" data-g="${g.id}" class="${grp === g.id ? 'on' : ''}">${g.parent_id ? '↳ ' : ''}${esc(g.name)}</button>`).join('')}</div>` : ''}
        <div class="cmT" style="justify-content:space-between">${isPro() ? '<span></span>' : '<button type="button" id="cmOff" style="font-weight:600">Esci dalla community</button>'}<button class="btn" id="cmGo" type="button">Pubblica</button></div></div>` : (isPro() ? '' : '<div class="cmT" style="justify-content:flex-start;margin:0 0 12px"><button type="button" id="cmOff" style="font-weight:600">Esci dalla community</button></div>')}
      ${P.map(p => { const K = coms.filter(c => c.post_id === p.id), isNew = p.author !== me.id && p.created_at > seen;
        return `<article class="cmC ${isNew ? 'new' : ''} ${p.pinned ? 'pin' : ''}" data-p="${p.id}"><div class="cmH"><span class="av">${esc(ini(p.author_name))}</span><div style="flex:1"><b>${esc(p.author_name || 'Utente')}${p.author === p.pro_id ? ' · coach' : ''}</b><small>${p.pinned ? '📌 Fissato · ' : ''}${fmt(p.created_at)}${p.space_id == null && (isPro() || p.group_id != null) ? ' · ' + esc(gName(p.group_id)) : ''}</small></div>
          ${isPro() && spaces !== null ? `<button type="button" class="cmX" data-pin title="${p.pinned ? 'Togli dai fissati' : 'Fissa in alto'}" aria-label="${p.pinned ? 'Togli dai fissati' : 'Fissa in alto'}">📌</button>` : ''}${p.author === me.id || isPro() ? '<button type="button" class="cmX" data-rm title="Elimina" aria-label="Elimina">🗑</button>' : ''}</div>
          ${p.body ? `<div class="cmB">${esc(p.body)}</div>` : ''}
          ${p.media_path ? `<div class="cmM">${/^video\//.test(p.media_type || '') ? `<video controls playsinline preload="metadata" data-m="${esc(p.media_path)}"></video>` : `<img alt="" data-m="${esc(p.media_path)}">`}</div>` : ''}
          <div class="cmR">${EMO.map(e => { const n = reacts.filter(r => r.post_id === p.id && r.emoji === e).length; return `<button type="button" data-e="${e}" class="${mine(p.id, e) ? 'on' : ''}">${e}${n ? ' ' + n : ''}</button>`; }).join('')}</div>
          <div class="cmK">${K.map(c => `<div class="k"><b>${esc(c.author_name || 'Utente')}</b>${esc(c.body)}<small>${fmt(c.created_at)}</small>${c.author === me.id || isPro() ? ` <button type="button" data-rc="${c.id}" style="border:0;background:none;cursor:pointer;color:var(--mut)" aria-label="Elimina commento">×</button>` : ''}</div>`).join('')}
          ${canComment(p) ? '<form data-c><input placeholder="Scrivi un commento" aria-label="Commento"><button class="btn lt" type="submit">Invia</button></form>' : ''}</div></article>`; }).join('') || `<p class="note">${canWrite() ? 'Ancora nessun post. Inizia tu.' : 'Ancora nessun post qui.'}</p>`}`;
    box.innerHTML = hasSp ? `<div class="cmW ${mView}"><nav class="cmS" aria-label="Spazi della community">${listHtml()}</nav><div class="cmF">${feed}</div></div>` : feed;
    box.querySelectorAll('[data-m]').forEach(async el => { const u = await signed(el.dataset.m); if (u) { el.src = u; if (el.tagName === 'IMG') el.onclick = () => window.open(u, '_blank'); } });
    const fi = $('cmF'); if (fi) fi.onchange = e => { files = [...e.target.files].slice(0, 1); $('cmFn').textContent = files.map(f => f.name).join(', '); };
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { grp = b.dataset.g ? +b.dataset.g : null; box.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('on', x === b)); });
    const off = $('cmOff'); if (off) off.onclick = () => setOn(false);
    const go = $('cmGo'); if (go) go.onclick = publish;
  }
  function openSpace(k) { keepC.delete(String(k)); cur = k === 'g' ? null : +k; mView = 'feed'; files = []; draw(); markSeen(); if (innerWidth < 900) scrollTo({ top: 0 }); }
  box.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-sp]')) { e.preventDefault(); openSpace(e.target.dataset.sp); } });
  box.addEventListener('click', async e => {
    const sp = e.target.closest('[data-sp]'); if (sp) { openSpace(sp.dataset.sp); return; }
    const cm = e.target.closest('[data-cm]'); if (cm) { const [a, id] = cm.dataset.cm.split(':');
      if (a === 'list') { mView = 'list'; draw(); } if (a === 'unr') markUnread(); if (a === 'new') editSpace({}); if (a === 'edit') editSpace(space(+id)); if (a === 'free') makeFree(); if (a === 'people') people(); return; }
    const art = e.target.closest('[data-p]'); if (!art) return; const pid = +art.dataset.p, sb = dc().sb;
    const em = e.target.closest('[data-e]');
    if (em) { const x = em.dataset.e, had = reacts.some(r => r.post_id === pid && r.user_id === me.id && r.emoji === x);
      const r = had ? await sb.from('com_reactions').delete().eq('post_id', pid).eq('user_id', me.id).eq('emoji', x) : await sb.from('com_reactions').insert({ post_id: pid, user_id: me.id, emoji: x });
      if (r.error) return toast(r.error.message);
      reacts = had ? reacts.filter(r => !(r.post_id === pid && r.user_id === me.id && r.emoji === x)) : reacts.concat({ post_id: pid, user_id: me.id, emoji: x }); draw(); return; }
    if (e.target.closest('[data-pin]')) { const p = posts.find(x => x.id === pid), nv = !p.pinned; const r = await sb.from('com_posts').update({ pinned: nv }).eq('id', pid); if (r.error) return toast(r.error.message); p.pinned = nv; toast(nv ? 'Fissato in alto' : 'Tolto dai fissati'); draw(); return; }
    if (e.target.closest('[data-rm]')) { if (!confirm('Eliminare il post?')) return; const r = await sb.from('com_posts').delete().eq('id', pid); if (r.error) return toast(r.error.message); posts = posts.filter(p => p.id !== pid); draw(); return; }
    const rc = e.target.closest('[data-rc]'); if (rc) { const r = await sb.from('com_comments').delete().eq('id', +rc.dataset.rc); if (r.error) return toast(r.error.message); coms = coms.filter(c => c.id !== +rc.dataset.rc); draw(); }
  });
  box.addEventListener('submit', async e => {
    const f = e.target.closest('[data-c]'); if (!f) return; e.preventDefault();
    const pid = +f.closest('[data-p]').dataset.p, inp = f.querySelector('input'), body = inp.value.trim(); if (!body) return;
    const r = await dc().sb.from('com_comments').insert({ post_id: pid, author: me.id, author_name: prof.name || '', body }).select('*').single();
    if (r.error) return toast('Non inviato: ' + (/row-level/.test(r.error.message) ? 'qui non puoi commentare' : r.error.message));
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
      const row = { pro_id: owner(), author: me.id, author_name: prof.name || '', group_id: cur == null ? grp : null, body, media_path, media_type };
      if (cur != null) row.space_id = cur;
      const r = await sb.from('com_posts').insert(row).select('*').single();
      if (r.error) throw (/row-level/.test(r.error.message) ? new Error('qui non puoi pubblicare') : r.error);
      posts.unshift(r.data); files = []; draw(); toast('Pubblicato');
      if (window.DCPOINTS && !isPro()) window.DCPOINTS.award('community', 'p' + r.data.id, 5);
    } catch (x) { b.disabled = false; b.textContent = 'Pubblica'; toast('Non pubblicato: ' + (x.message || x)); }
  }

  /* ---------------- coach: spazi, community libera, blocchi ---------------- */
  function modal(html, onClick) {
    const o = document.createElement('div'); o.className = 'pshO cmE'; o.innerHTML = `<div class="bx" role="dialog">${html}</div>`; document.body.appendChild(o);
    o.addEventListener('click', e => { if (e.target === o || (e.target.dataset && e.target.dataset.x === 'no')) return o.remove(); onClick(e, o); }); return o;
  }
  const ckList = (name, items, sel) => `<div class="lst">${items.map(i => `<label class="ck"><input type="checkbox" name="${name}" value="${esc(i.id)}" ${sel.includes(i.id) ? 'checked' : ''}> ${i.parent_id ? '↳ ' : ''}${esc(i.name)}</label>`).join('') || '<span class="note">Nessuno</span>'}</div>`;
  function editSpace(s) {
    s = Object.assign({ name: '', icon: '💬', descr: '', parent_id: null, audience: 'all', groups: [], clients: [], mode: 'open', comments: true, visible: true, blocked_users: [], blocked_groups: [], sort: (spaces || []).length }, s || {});
    const par = roots().filter(x => x.id !== s.id);
    modal(`<b>${s.id ? 'Modifica spazio' : 'Nuovo spazio'}</b>
      <div class="row"><label>Icona<input data-f="icon" value="${esc(s.icon)}" maxlength="4"></label><label>Nome<input data-f="name" value="${esc(s.name)}" maxlength="80" placeholder="es. Ricette, Gruppo agonisti"></label></div>
      <label>Descrizione<input data-f="descr" value="${esc(s.descr)}" maxlength="500"></label>
      <label>Dentro a<select data-f="parent_id"><option value="">Nessuno (spazio principale)</option>${par.map(p => `<option value="${p.id}" ${p.id === s.parent_id ? 'selected' : ''}>${esc(p.icon + ' ' + p.name)}</option>`).join('')}</select></label>
      <fieldset><legend>Chi lo vede</legend>${[['all', 'Tutti i clienti nella community'], ['groups', 'Solo alcuni gruppi'], ['clients', 'Solo alcuni clienti']].map(([v, l]) => `<label class="ck"><input type="radio" name="aud" value="${v}" ${s.audience === v ? 'checked' : ''}> ${l}</label>`).join('')}
        <div data-aud="groups" ${s.audience === 'groups' ? '' : 'hidden'}>${ckList('g', groups, s.groups || [])}</div><div data-aud="clients" ${s.audience === 'clients' ? '' : 'hidden'}>${ckList('c', clients, s.clients || [])}</div>
        <label class="ck"><input type="checkbox" data-f="visible" ${s.visible ? 'checked' : ''}> Visibile ai clienti (togli la spunta per prepararlo in privato)</label>${s.parent_id ? '<span class="note">Se lo spazio principale è nascosto o ristretto, vale anche per questo.</span>' : ''}</fieldset>
      <fieldset><legend>Chi scrive</legend><label class="ck"><input type="radio" name="mode" value="open" ${s.mode === 'open' ? 'checked' : ''}> Tutti (comunicazione attiva)</label><label class="ck"><input type="radio" name="mode" value="read" ${s.mode === 'read' ? 'checked' : ''}> Solo io (annunci, sola lettura)</label>
        <label class="ck"><input type="checkbox" data-f="comments" ${s.comments ? 'checked' : ''}> I clienti possono commentare</label></fieldset>
      <fieldset><legend>Bloccati: leggono ma non scrivono né commentano</legend><span class="note">Clienti</span>${ckList('bu', clients, s.blocked_users || [])}<span class="note">Gruppi</span>${ckList('bg', groups, s.blocked_groups || [])}</fieldset>
      <label>Ordine<input type="number" data-f="sort" value="${+s.sort || 0}" min="0" max="999"></label>
      <div class="caA"><button class="btn" data-x="ok">Salva</button>${s.id ? '<button class="btn ghost" data-x="del">Elimina</button>' : ''}<button class="btn ghost" data-x="no">Annulla</button></div>`, async (e, o) => {
      const x = e.target.dataset && e.target.dataset.x;
      if (e.target.name === 'aud') o.querySelectorAll('[data-aud]').forEach(d => d.hidden = d.dataset.aud !== e.target.value);
      const sb = dc().sb;
      if (x === 'del') { if (!confirm(`Eliminare «${s.name}», i suoi sottospazi e tutti i loro post?`)) return; const r = await sb.from('com_spaces').delete().eq('id', s.id); if (r.error) return toast(r.error.message); o.remove(); cur = null; await load(); draw(); toast('Spazio eliminato'); }
      if (x !== 'ok') return;
      const v = f => o.querySelector(`[data-f="${f}"]`); const ck = n => [...o.querySelectorAll(`input[name="${n}"]:checked`)].map(i => i.value);
      const row = { name: v('name').value.trim(), icon: v('icon').value.trim() || '💬', descr: v('descr').value.trim(), parent_id: v('parent_id').value ? +v('parent_id').value : null,
        audience: (o.querySelector('input[name=aud]:checked') || {}).value || 'all', groups: ck('g').map(Number), clients: ck('c'), mode: (o.querySelector('input[name=mode]:checked') || {}).value || 'open',
        comments: v('comments').checked, visible: v('visible').checked, blocked_users: ck('bu'), blocked_groups: ck('bg').map(Number), sort: +v('sort').value || 0, updated_at: new Date().toISOString() };
      if (!row.name) return toast('Dai un nome allo spazio');
      if (row.audience === 'groups' && !row.groups.length) return toast('Scegli almeno un gruppo');
      if (row.audience === 'clients' && !row.clients.length) return toast('Scegli almeno un cliente');
      if (s.id && kids(s.id).length && row.parent_id) return toast('Questo spazio ha dei sottospazi: non può stare dentro un altro');
      e.target.disabled = true;
      const r = s.id ? await sb.from('com_spaces').update(row).eq('id', s.id).select().single() : await sb.from('com_spaces').insert(Object.assign({ pro_id: me.id }, row)).select().single();
      if (r.error) { e.target.disabled = false; return toast('Non salvato: ' + r.error.message); }
      o.remove(); await load(); cur = r.data.id; mView = 'feed'; draw(); toast('Spazio salvato');
    });
  }
  async function makeFree() {
    const sb = dc().sb; const base = (spaces || []).length;
    const p = await sb.from('com_spaces').insert({ pro_id: me.id, name: FREE[0][0], icon: FREE[0][1], descr: FREE[0][2], sort: base, audience: 'all', mode: 'open', comments: true, visible: true }).select().single();
    if (p.error) return toast('Non creato: ' + p.error.message);
    const r = await sb.from('com_spaces').insert(FREE.slice(1).map((f, i) => ({ pro_id: me.id, parent_id: p.data.id, name: f[0], icon: f[1], descr: f[2], sort: i, audience: 'all', mode: 'open', comments: true, visible: true }))).select();
    if (r.error) toast('Sottospazi non creati: ' + r.error.message); else toast('Community libera creata: rinomina o aggiungi sezioni da Modifica');
    await load(); cur = p.data.id; mView = 'feed'; draw();
  }
  function people() {
    modal(`<b>Persone e blocchi</b><p class="note" style="margin:0">Un cliente bloccato in tutta la community legge ma non può pubblicare né commentare da nessuna parte. Per bloccarlo solo in uno spazio usa Modifica su quello spazio.</p>
      <div class="lst" style="max-height:50vh">${clients.map(c => `<label class="ck"><input type="checkbox" data-ban="${c.id}" ${bans[c.id] ? 'checked' : ''}> ${esc(c.name)}</label>`).join('') || '<span class="note">Nessun cliente.</span>'}</div>
      <div class="caA"><button class="btn ghost" data-x="no">Chiudi</button></div>`, async e => {
      const b = e.target.dataset && e.target.dataset.ban; if (!b) return;
      const v = e.target.checked; const r = await dc().sb.from('coach_clients').upsert({ client_id: b, pro_id: me.id, com_ban: v }, { onConflict: 'client_id' });
      if (r.error) { e.target.checked = !v; return toast('Non salvato: ' + r.error.message); } if (v) bans[b] = true; else delete bans[b]; toast(v ? 'Bloccato nella community' : 'Sbloccato');
    });
  }

  async function setOn(v) {
    const sb = dc().sb; const prefs = Object.assign({}, prof.prefs || {}, { community: v });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return; }
    prof.prefs = prefs; if (v) { await load(); toast('Benvenuto nella community'); } else { posts = []; toast('Sei uscito dalla community'); }
    badge(); draw(); sub();
  }
  // "segna non letto": l'ultimo post degli altri in questo spazio torna da leggere, finché non riapri lo spazio
  const keepC = new Set();
  addEventListener('hashchange', () => { if (location.hash === '#community') keepC.clear(); });
  function markUnread() {
    const k = sKey(cur), L = posts.filter(p => sKey(spOf(p)) === k && p.author !== me.id); if (!L.length) return;
    const m = L.reduce((a, p) => p.created_at > a ? p.created_at : a, '');
    const s = seenGet(); s[k] = new Date(Date.parse(m) - 1).toISOString(); try { localStorage.setItem('comSeen2:' + me.id, JSON.stringify(s)); } catch (e) {}
    keepC.add(k); if (innerWidth < 900) mView = 'list'; badge(); draw(); toast('Segnato come non letto');
  }
  function markSeen() {
    if (!me) return; const k = sKey(cur); if (keepC.has(k)) return; const m = posts.filter(p => sKey(spOf(p)) === k).reduce((a, p) => p.created_at > a ? p.created_at : a, ''); if (!m) return;
    setTimeout(() => { if (location.hash === '#community' && sKey(cur) === k && !keepC.has(k) && (mView === 'feed' || innerWidth >= 900 || !((spaces || []).length > 0 || isPro()))) { const s = seenGet(); s[k] = m; localStorage.setItem('comSeen2:' + me.id, JSON.stringify(s)); badge(); box.querySelectorAll(`[data-sp="${k}"] .nb`).forEach(x => x.remove()); } }, 3000);
  }
  function sub() {
    const sb = dc().sb; if (chan) { sb.removeChannel(chan); chan = null; } if (!owner() || !on()) return;
    chan = sb.channel('com-' + me.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'com_posts', filter: `pro_id=eq.${owner()}` }, async ({ new: n }) => { if (n.author === me.id) return; await load(); if (!posts.some(p => p.id === n.id)) return; const s = n.space_id != null ? space(n.space_id) : null; toast(`${n.author_name || 'Nuovo post'} ha pubblicato in ${s ? s.name : 'community'}`); if (location.hash === '#community') { draw(); markSeen(); } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'com_comments' }, async ({ new: n }) => { if (n.author === me.id || !posts.some(p => p.id === n.post_id)) return; coms.push(n); if (posts.some(p => p.id === n.post_id && p.author === me.id)) toast(`${n.author_name || 'Qualcuno'} ha commentato il tuo post`); if (location.hash === '#community') draw(); })
      .subscribe();
  }
  async function start() {
    const d = dc(); me = d.me; prof = d.prof; if (!me || !prof) { draw(); return; }
    if (started === me.id) return; started = me.id; cur = null; mView = 'list';
    await load(); sub(); if (location.hash === '#community') { draw(); markSeen(); }
  }
  addEventListener('hashchange', () => { if (location.hash === '#community') { if (me) load().then(() => { draw(); markSeen(); }); else draw(); } });
  addEventListener('dc-auth', () => { started = null; start(); });
  if (window.DC) start(); else draw();
})();
