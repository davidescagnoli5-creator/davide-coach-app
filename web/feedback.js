/* Idee e segnalazioni (sezione #idee, per clienti e coach): Proposte, Implementazioni (nuove funzioni), Correzioni e bug.
   Ogni segnalazione può avere testo, foto, video con audio, note vocali registrate e file audio, e dentro ha una conversazione
   tra chi l'ha aperta e l'amministratore (push_cfg.admin_id). Notifiche push: nuova segnalazione e messaggi dell'utente → amministratore;
   stato, risposta e messaggi dell'amministratore → autore. Tabelle feedback, feedback_msgs; allegati nel bucket privato "feedback". */
(() => {
  const $ = id => document.getElementById(id);
  const box = $('fbBox'); if (!box) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._d); t._d = setTimeout(() => t.hidden = true, 3500); } };
  const K = [['idea', 'Proposte', 'Un\'idea per migliorare qualcosa che c\'è già'], ['feature', 'Implementazioni', 'Una funzione nuova che manca'], ['bug', 'Correzioni e bug', 'Qualcosa che non funziona o funziona male']];
  const KL = { idea: 'Proposta', feature: 'Implementazione', bug: 'Correzione / bug' };
  const ST = [['new', 'Ricevuta'], ['planned', 'In programma'], ['doing', 'In lavorazione'], ['done', 'Fatta'], ['rejected', 'Non prevista']];
  const STL = Object.fromEntries(ST);
  const MAXF = 50 * 1024 * 1024, MAXN = 6;
  const fmt = d => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  let tab = localStorage.getItem('fbTab') || 'all', rows = [], msgs = {}, admin = false, err = '', msgErr = false, stF = 'open', lastPage = '', urls = {};
  const seen = id => +(localStorage.getItem('fbSeen:' + ((dc().me || {}).id) + ':' + id) || 0);
  const unread = x => (msgs[x.id] || []).filter(m => m.sender !== (dc().me || {}).id && Date.parse(m.created_at) > seen(x.id)).length;

  addEventListener('hashchange', e => { try { const o = new URL(e.oldURL).hash; if (o && o !== '#idee') lastPage = o.slice(1); } catch (er) {} });

  async function sign(paths) {
    const need = [...new Set(paths)].filter(p => p && !urls[p]); if (!need.length) return;
    const s = await dc().sb.storage.from('feedback').createSignedUrls(need, 3600); (s.data || []).forEach(x => { if (x.signedUrl) urls[x.path] = x.signedUrl; });
  }
  async function load() {
    const { sb, me } = dc(); err = ''; rows = []; msgs = {}; if (!me || !sb) return;
    const a = await sb.rpc('is_admin'); admin = !a.error && a.data === true;
    const r = await sb.from('feedback').select('*').order('created_at', { ascending: false }).limit(500);
    if (r.error) { err = r.error.message; return; } rows = r.data || [];
    const m = await sb.from('feedback_msgs').select('*').order('created_at').limit(5000); msgErr = !!m.error;
    (m.data || []).forEach(x => (msgs[x.feedback_id] = msgs[x.feedback_id] || []).push(x));
    await sign(rows.flatMap(x => (x.files || []).map(f => f.path)).concat((m.data || []).flatMap(x => (x.files || []).map(f => f.path))));
  }

  /* ---------- allegati ---------- */
  const media = L => (L || []).length ? `<div class="fbF">${L.map(f => { const u = urls[f.path]; if (!u) return `<span class="fbX">${esc(f.name || 'allegato')}</span>`; const t = f.type || '';
    return t.startsWith('image/') ? `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(f.name || 'foto')}"></a>`
      : t.startsWith('video/') ? `<video src="${esc(u)}" controls playsinline preload="metadata"></video>`
      : t.startsWith('audio/') ? `<div class="fbAu"><small>${f.voice ? 'Nota vocale' : esc(f.name || 'audio')}${f.dur ? ' · ' + f.dur + ' s' : ''}</small><audio src="${esc(u)}" controls preload="metadata"></audio></div>`
      : `<a class="fbX" href="${esc(u)}" target="_blank" rel="noopener">${esc(f.name || 'file')}</a>`; }).join('')}</div>` : '';
  // compositore allegati: foto/video, nota vocale registrata, file audio
  function picker(host, init) {
    const P = { files: init || [] }; let rec = null;
    const paint = () => {
      host.innerHTML = `<div class="fbAt"><label class="chip">📷 Foto o video<input type="file" accept="image/*,video/*" multiple hidden data-in></label>
        <button type="button" class="chip ${rec ? 'rec' : ''}" data-rec>${rec ? '■ Ferma (' + rec.s + ' s)' : '🎙 Nota vocale'}</button>
        <label class="chip">🎧 File audio<input type="file" accept="audio/*" multiple hidden data-in></label></div>
        ${P.files.length ? `<div class="fbPv">${P.files.map((f, i) => { const u = f._u || (f._u = URL.createObjectURL(f)), t = f.type || '';
          return `<div class="fbPi">${t.startsWith('image/') ? `<img src="${u}" alt="">` : t.startsWith('video/') ? `<video src="${u}" muted playsinline preload="metadata"></video>` : `<audio src="${u}" controls></audio>`}<button type="button" data-rm="${i}" aria-label="Togli">×</button></div>`; }).join('')}</div>` : ''}`;
      host.querySelectorAll('[data-in]').forEach(inp => inp.onchange = () => { [...inp.files].forEach(add); paint(); });
    };
    const add = f => { if (P.files.length >= MAXN) return toast('Massimo ' + MAXN + ' allegati'); if (f.size > MAXF) return toast(f.name + ' supera 50 MB'); P.files.push(f); };
    host.addEventListener('click', async e => {
      const rm = e.target.closest('[data-rm]'); if (rm) { P.files.splice(+rm.dataset.rm, 1); return paint(); }
      if (!e.target.closest('[data-rec]')) return;
      if (rec) { rec.stop(); return; }
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return toast('Qui non si può registrare: carica un file audio');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
        const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined), parts = [], t0 = Date.now();
        rec = { s: 0, stop: () => mr.state !== 'inactive' && mr.stop() };
        const tick = setInterval(() => { if (!rec) return; rec.s = Math.round((Date.now() - t0) / 1000); const b = host.querySelector('[data-rec]'); if (b) b.textContent = '■ Ferma (' + rec.s + ' s)'; if (rec.s >= 600) rec.stop(); }, 500);
        mr.ondataavailable = ev => ev.data.size && parts.push(ev.data);
        mr.onstop = () => { clearInterval(tick); stream.getTracks().forEach(t => t.stop()); const mt = (mr.mimeType || type || 'audio/webm').split(';')[0];
          const f = new File(parts, `nota-vocale-${new Date().toISOString().slice(0, 16).replace(/\D/g, '')}.${/mp4/.test(mt) ? 'm4a' : /ogg/.test(mt) ? 'ogg' : 'webm'}`, { type: mt }); f._voice = 1; f._dur = Math.round((Date.now() - t0) / 1000);
          rec = null; if (f.size) add(f); paint(); };
        mr.start(1000); paint();
      } catch (er) { rec = null; toast(/NotAllowed|Permission/i.test(String(er && (er.name || er.message))) ? 'Serve il permesso del microfono' : 'Microfono non disponibile'); paint(); }
    });
    paint(); P.busy = () => !!rec; return P;
  }
  async function upload(list, say) {
    const { sb, me } = dc(), out = [];
    for (let i = 0; i < list.length; i++) { const f = list[i]; if (say) say(`Carico ${i + 1} di ${list.length}…`);
      const path = `${me.id}/${Date.now()}-${(f.name || 'file').replace(/[^\w.-]+/g, '_').slice(-60)}`;
      const r = await sb.storage.from('feedback').upload(path, f, { contentType: f.type || undefined });
      if (!r.error) out.push(Object.assign({ path, name: f.name, type: f.type, size: f.size }, f._voice ? { voice: 1, dur: f._dur } : {})); }
    return out;
  }

  /* ---------- elenco ---------- */
  function draw() {
    const { me } = dc();
    if (!me) { box.innerHTML = `<h1>Idee e segnalazioni</h1><p class="sub">Entra con il tuo account per mandare proposte, richieste di nuove funzioni o segnalare un errore.</p>`; return; }
    if (err) { box.innerHTML = `<h1>Idee e segnalazioni</h1><p class="note" style="color:#c62828">Sezione non ancora attiva: manca l'aggiornamento del database.</p>`; return; }
    const L = rows.filter(x => (tab === 'all' || x.kind === tab) && (!admin || stF === 'all' || (stF === 'open' ? !['done', 'rejected'].includes(x.status) || unread(x) : x.status === stF)));
    const cnt = k => rows.filter(x => (k === 'all' || x.kind === k) && (!admin || !['done', 'rejected'].includes(x.status))).length;
    box.innerHTML = `<h1>Idee e segnalazioni</h1>
      <p class="sub">${admin ? 'Tutte le segnalazioni di clienti e coach. Apri una segnalazione per rispondere, chiedere chiarimenti o cambiare lo stato: chi ha scritto riceve una notifica.' : 'Scrivi qui proposte, funzioni che vorresti o errori che trovi, anche con foto, video o un messaggio vocale. Arrivano subito a Davide, e dentro ogni segnalazione potete scrivervi.'}</p>
      <div class="fbK">${[['all', 'Tutte']].concat(K).map(k => `<button type="button" data-k="${k[0]}" class="${tab === k[0] ? 'on' : ''}">${k[1]}${cnt(k[0]) ? ` <span>${cnt(k[0])}</span>` : ''}</button>`).join('')}</div>
      <div class="fbBar"><button type="button" class="btn" data-new>+ ${tab === 'bug' ? 'Segnala un errore' : tab === 'feature' ? 'Chiedi una funzione' : tab === 'idea' ? 'Nuova proposta' : 'Nuova segnalazione'}</button>
        ${admin ? `<select id="fbSt" style="width:auto">${[['open', 'Da gestire'], ['all', 'Tutti gli stati']].concat(ST).map(s => `<option value="${s[0]}" ${stF === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>` : ''}</div>
      <div class="fbL">${L.map(card).join('') || `<p class="note">${admin ? 'Niente da gestire qui.' : 'Non hai ancora mandato niente in questa categoria.'}</p>`}</div>`;
    const on = box.querySelector('.fbK .on'); if (on && on.parentNode.scrollTo) on.parentNode.scrollTo({ left: on.offsetLeft - 20 });
  }
  const head = x => `<div class="fbH"><span class="fbT k-${x.kind}">${KL[x.kind]}</span><span class="fbS">${STL[x.status] || x.status}</span>${x.prio ? `<span class="fbP">priorità ${esc(x.prio)}</span>` : ''}<small>${fmt(x.created_at)}</small></div>`;
  function card(x) {
    const M = msgs[x.id] || [], u = unread(x), nf = (x.files || []).length;
    return `<button type="button" class="fbC st-${x.status}${u ? ' fbU' : ''}" data-open="${x.id}">${head(x)}
      <b class="fbTi">${esc(x.title)}</b>${x.body ? `<span class="fbB">${esc(x.body.length > 180 ? x.body.slice(0, 179) + '…' : x.body)}</span>` : ''}
      <small class="fbM">${admin ? `Da ${esc(x.name || 'utente')} (${x.role === 'pro' ? 'coach' : 'cliente'}) · ` : ''}${nf ? nf + (nf === 1 ? ' allegato · ' : ' allegati · ') : ''}${M.length ? M.length + (M.length === 1 ? ' messaggio' : ' messaggi') : 'nessun messaggio'}${u ? ` · <b>${u} ${u === 1 ? 'nuovo' : 'nuovi'}</b>` : ''}</small></button>`;
  }

  /* ---------- dettaglio con conversazione ---------- */
  function detail(id) {
    const x = rows.find(y => String(y.id) === String(id)); if (!x) return;
    const me = dc().me, mine = x.user_id === me.id;
    const o = document.createElement('div'); o.className = 'fbO'; document.body.appendChild(o);
    const close = () => { o.remove(); draw(); };
    let P = null;
    const paint = () => {
      const M = msgs[x.id] || []; if (M.length) localStorage.setItem('fbSeen:' + me.id + ':' + x.id, Date.parse(M[M.length - 1].created_at));
      o.innerHTML = `<div class="bx"><div class="hd"><h2>${esc(KL[x.kind])}</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        ${head(x)}<b class="fbTi">${esc(x.title)}</b>${x.body ? `<p>${esc(x.body).replace(/\n/g, '<br>')}</p>` : ''}${media(x.files)}
        <small class="fbM">${admin ? `Da ${esc(x.name || 'utente')} (${x.role === 'pro' ? 'coach' : 'cliente'})` : ''}${x.page ? `${admin ? ' · ' : ''}sezione ${esc(x.page)}` : ''}${admin && x.device ? ' · ' + esc(x.device) : ''}</small>
        ${x.reply ? `<div class="fbR"><small>Risposta di Davide${x.replied_at ? ' · ' + fmt(x.replied_at) : ''}</small>${esc(x.reply).replace(/\n/g, '<br>')}</div>` : ''}
        ${admin ? `<div class="fbA"><label>Stato</label><select data-st>${ST.map(s => `<option value="${s[0]}" ${x.status === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select></div>` : ''}
        <h3 class="fbCh">Conversazione</h3>
        <div class="fbTh">${M.map(m => { const own = m.sender === me.id; return `<div class="fbMsg ${own ? 'me' : ''}"><small>${own ? 'Tu' : m.sender === x.user_id ? esc(x.name || 'Utente') : 'Davide'} · ${fmt(m.created_at)}</small>${m.body ? `<div>${esc(m.body).replace(/\n/g, '<br>')}</div>` : ''}${media(m.files)}</div>`; }).join('') || `<p class="note">${admin ? 'Scrivi per chiedere chiarimenti o per dire come la risolvi.' : 'Qui puoi aggiungere dettagli e rispondere alle domande di Davide.'}</p>`}</div>
        ${msgErr ? '<p class="note">La conversazione si attiva con il prossimo aggiornamento del database.</p>' : `<div class="fbW"><textarea id="fbMsg" rows="3" placeholder="${admin ? 'Scrivi a ' + esc(x.name || 'chi l\'ha inviata') : 'Aggiungi un dettaglio o rispondi'}"></textarea><div id="fbAtt"></div>
          <button type="button" class="btn" data-send style="width:100%;margin-top:8px">Invia${admin ? '' : ' a Davide'}</button></div>`}
        ${mine && x.status === 'new' && !M.length ? `<button type="button" class="lnk" data-del style="margin-top:12px">Ritira la segnalazione</button>` : ''}</div>`;
      const at = o.querySelector('#fbAtt'); if (at) P = picker(at);
      const th = o.querySelector('.fbTh'); if (th && M.length) th.scrollTop = th.scrollHeight;
    };
    paint();
    o.addEventListener('change', async e => { if (!e.target.matches('[data-st]')) return;
      const r = await dc().sb.from('feedback').update({ status: e.target.value, updated_at: new Date().toISOString() }).eq('id', x.id); if (r.error) return toast(r.error.message);
      x.status = e.target.value; toast('Stato aggiornato' + (mine ? '' : ': chi l\'ha scritta riceve una notifica')); paint(); });
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return close();
      if (e.target.closest('[data-del]')) { if (!confirm('Ritirare questa segnalazione?')) return; const r = await dc().sb.from('feedback').delete().eq('id', x.id); if (r.error) return toast(r.error.message); rows = rows.filter(y => y !== x); return close(); }
      const s = e.target.closest('[data-send]'); if (!s) return;
      const body = o.querySelector('#fbMsg').value.trim(); if (P && P.busy()) return toast('Ferma prima la registrazione');
      if (!body && !(P && P.files.length)) return o.querySelector('#fbMsg').focus();
      s.disabled = true; const files = P && P.files.length ? await upload(P.files, t => s.textContent = t) : [];
      const r = await dc().sb.from('feedback_msgs').insert({ feedback_id: x.id, sender: me.id, name: (dc().prof || {}).name || null, body: body || null, files }).select('*').single();
      s.disabled = false; if (r.error) { s.textContent = 'Invia'; return toast('Non inviato: ' + r.error.message); }
      const lost = P && files.length < P.files.length;
      (msgs[x.id] = msgs[x.id] || []).push(r.data); await sign(files.map(f => f.path)); paint();
      toast(lost ? 'Inviato, ma qualche allegato non è stato caricato' : admin && !mine ? 'Inviato: riceve una notifica' : 'Inviato a Davide');
    });
  }

  /* ---------- nuova segnalazione ---------- */
  function form() {
    const { sb, me, prof } = dc(); let kind = tab === 'all' ? 'idea' : tab, prio = null, P = null, keep = { t: '', b: '' };
    const o = document.createElement('div'); o.className = 'fbO'; document.body.appendChild(o);
    const close = () => o.remove();
    const paint = () => {
      const old = P ? P.files : [];
      o.innerHTML = `<div class="bx"><div class="hd"><h2>Nuova segnalazione</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        <div class="fbK">${K.map(k => `<button type="button" data-fk="${k[0]}" class="${kind === k[0] ? 'on' : ''}">${k[1]}</button>`).join('')}</div>
        <p class="note" style="margin:4px 0 0">${K.find(k => k[0] === kind)[2]}.</p>
        <label>Titolo</label><input id="fbTi" maxlength="140" value="${esc(keep.t)}" placeholder="${kind === 'bug' ? 'Es. il diario non salva la cena' : kind === 'feature' ? 'Es. promemoria per bere acqua' : 'Es. grafici più grandi su tablet'}">
        <label>${kind === 'bug' ? 'Cosa succede e cosa ti aspettavi' : 'Spiega come preferisci'}</label><textarea id="fbBo" rows="5" placeholder="${kind === 'bug' ? 'Cosa stavi facendo, cosa è successo, su quale telefono o computer' : 'Scrivi, oppure aggiungi foto, un video o una nota vocale qui sotto'}">${esc(keep.b)}</textarea>
        ${kind === 'bug' ? `<label>Quanto ti blocca?</label><div class="fbK">${['bassa', 'media', 'alta'].map(p => `<button type="button" data-pr="${p}" class="${prio === p ? 'on' : ''}">${p === 'bassa' ? 'Poco' : p === 'media' ? 'Abbastanza' : 'Non riesco a usare l\'app'}</button>`).join('')}</div>` : ''}
        <label>Allegati (facoltativi): foto, video con audio, nota vocale, file audio</label><div id="fbAtt"></div>
        <button type="button" class="btn" id="fbGo" style="width:100%;margin-top:14px">Invia a Davide</button></div>`;
      P = picker(o.querySelector('#fbAtt'), old);
    };
    paint();
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return close();
      const fk = e.target.closest('[data-fk]'); if (fk) { if (P.busy()) return toast('Ferma prima la registrazione'); keep = { t: o.querySelector('#fbTi').value, b: o.querySelector('#fbBo').value }; kind = fk.dataset.fk; prio = null; return paint(); }
      const pr = e.target.closest('[data-pr]'); if (pr) { prio = pr.dataset.pr; o.querySelectorAll('[data-pr]').forEach(x => x.classList.toggle('on', x === pr)); return; }
      if (e.target.id !== 'fbGo') return;
      const title = o.querySelector('#fbTi').value.trim(), body = o.querySelector('#fbBo').value.trim(); if (!title) return o.querySelector('#fbTi').focus();
      if (P.busy()) return toast('Ferma prima la registrazione');
      const go = e.target; go.disabled = true; go.textContent = 'Invio…';
      const up = await upload(P.files, t => go.textContent = t);
      const N = window.__NATIVE_APP, dev = (N ? 'app ' + (N.platform || 'telefono') + ' build ' + (N.build || '?') + ' · ' : '') + (/(iPhone|iPad|Android[^;)]*|Windows NT|Mac OS X|Linux)/.exec(navigator.userAgent) || [''])[0] + ' · ' + innerWidth + 'px';
      const r = await sb.from('feedback').insert({ user_id: me.id, role: prof && prof.role, name: prof && prof.name, kind, status: 'new', title, body: body || null, prio, files: up, page: lastPage || null, device: dev }).select('*').single();
      if (r.error) { go.disabled = false; go.textContent = 'Invia a Davide'; return toast('Non inviata: ' + r.error.message); }
      close(); toast(up.length < P.files.length ? 'Inviata, ma qualche allegato non è stato caricato' : 'Inviata. Davide riceve subito una notifica.');
      tab = kind; localStorage.setItem('fbTab', tab); await load(); draw();
    });
  }

  box.addEventListener('click', e => {
    const k = e.target.closest('[data-k]'); if (k) { tab = k.dataset.k; localStorage.setItem('fbTab', tab); return draw(); }
    if (e.target.closest('[data-new]')) return form();
    const c = e.target.closest('[data-open]'); if (c) return detail(c.dataset.open);
  });
  box.addEventListener('change', e => { if (e.target.id === 'fbSt') { stF = e.target.value; draw(); } });

  const st = document.createElement('style');
  st.textContent = `.fbK{display:flex;gap:6px;overflow-x:auto;padding:6px 0;scrollbar-width:none}.fbK::-webkit-scrollbar{display:none}
.fbK button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 13px;font-weight:700;cursor:pointer;min-height:38px;white-space:nowrap;flex:none}
.fbK button.on{background:var(--blu);color:#fff;border-color:var(--blu)}.fbK button span{display:inline-block;min-width:18px;padding:0 5px;border-radius:99px;background:var(--ice);color:var(--blk);font-size:12px;margin-left:2px}
.fbBar{display:flex;gap:8px;align-items:center;margin:8px 0 12px;flex-wrap:wrap}
.fbL{display:grid;gap:10px}.fbC{display:block;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer;border:1px solid var(--line);border-radius:16px;padding:12px 14px;background:var(--bg)}.fbC.st-done,.fbC.st-rejected{opacity:.75}.fbC.fbU{border-color:var(--blu);box-shadow:0 0 0 1px var(--blu)}
.fbH{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.fbH small{margin-left:auto;color:var(--mut);font-size:12px}
.fbT,.fbS,.fbP{font-size:12px;font-weight:700;border-radius:99px;padding:3px 9px;background:var(--ice)}.fbT.k-bug{background:#fde3e3;color:#a11}.fbT.k-feature{background:var(--blu);color:#fff}
.fbS{border:1px solid var(--line);background:none}.st-done .fbS{background:#e3f6e8;color:#1b7a3a;border-color:#bfe5cb}.fbP{background:none;color:var(--mut)}
.fbTi{display:block;font-size:16px}.fbB{display:block;margin:4px 0;color:var(--mut);font-size:14px}.fbM{display:block;color:var(--mut);font-size:12px;margin-top:4px}
.fbR{margin-top:8px;background:var(--ice);border-radius:12px;padding:8px 10px;font-size:14px}.fbR small{display:block;color:var(--blu2);font-weight:700;font-size:12px;margin-bottom:2px}
.fbF{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.fbF img{width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}.fbF video{width:100%;max-width:360px;max-height:320px;border-radius:10px;background:#000}
.fbAu{width:100%;max-width:360px}.fbAu small{display:block;font-size:12px;opacity:.8}.fbAu audio{width:100%}.fbX{font-size:13px;text-decoration:underline;color:inherit}
.fbA{display:flex;gap:8px;align-items:center;margin-top:10px}.fbA label{font-weight:700;font-size:13px;margin:0}.fbA select{width:auto}
.fbCh{font-size:15px;margin:16px 0 6px}.fbTh{display:flex;flex-direction:column;gap:8px;max-height:46vh;overflow:auto;padding:2px}
.fbMsg{align-self:flex-start;max-width:88%;background:var(--ice);border-radius:14px 14px 14px 4px;padding:8px 11px;font-size:14px}.fbMsg.me{align-self:flex-end;background:var(--blu);color:#fff;border-radius:14px 14px 4px 14px}
.fbMsg small{display:block;font-size:11px;opacity:.75;margin-bottom:2px}.fbMsg.me .fbX{color:#fff}
.fbW{margin-top:10px;border-top:1px solid var(--line);padding-top:10px}
.fbAt{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.fbAt .chip{cursor:pointer;display:inline-flex;align-items:center;gap:4px;font-weight:700}.fbAt .chip.rec{background:#e53935;color:#fff;border-color:#e53935}
.fbPv{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.fbPi{position:relative}.fbPi img,.fbPi video{width:84px;height:84px;object-fit:cover;border-radius:10px;border:1px solid var(--line);display:block;background:#000}.fbPi audio{width:220px;display:block}
.fbPi button{position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:99px;border:0;background:var(--blk);color:#fff;cursor:pointer;line-height:1}
.fbO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:75;display:flex;align-items:flex-end;justify-content:center}
.fbO .bx{background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:640px;max-height:94vh;overflow:auto;padding:16px 16px 24px}
@media(min-width:700px){.fbO{align-items:center}.fbO .bx{border-radius:20px}}
.fbO .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.fbO h2{margin:0;font-size:19px}.fbO .x{border:0;background:var(--ice);border-radius:99px;width:36px;height:36px;font-size:18px;cursor:pointer;color:inherit}
.fbO label{display:block;font-size:13px;font-weight:700;margin:12px 0 4px}.fbO .fbAt label{margin:0;font-size:14px}.fbO input,.fbO textarea{width:100%;box-sizing:border-box}`;
  document.head.appendChild(st);

  const show = async () => { if (location.hash !== '#idee') return; if (box.dataset.ok) draw(); else box.innerHTML = '<h1>Idee e segnalazioni</h1><p class="note">Carico…</p>'; await load(); if (!(window.SWR && window.SWR.busy(box))) draw(); box.dataset.ok = 1; };
  addEventListener('hashchange', show); addEventListener('dc-auth', show); show();
  window.FEEDBACK = { open: form };
})();
