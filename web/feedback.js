/* Idee e segnalazioni (sezione #idee, per clienti e coach): Proposte, Implementazioni (nuove funzioni), Correzioni e bug.
   Ogni invio arriva come notifica push all'amministratore (push_cfg.admin_id, trigger push_feedback). L'amministratore vede tutto,
   cambia lo stato e risponde: chi ha scritto riceve la notifica. Tabella feedback, screenshot nel bucket privato "feedback". */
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
  const fmt = d => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  let tab = localStorage.getItem('fbTab') || 'all', rows = [], admin = false, err = '', stF = 'open', lastPage = '', urls = {};

  addEventListener('hashchange', e => { try { const o = new URL(e.oldURL).hash; if (o && o !== '#idee') lastPage = o.slice(1); } catch (er) {} });

  async function load() {
    const { sb, me } = dc(); err = ''; rows = []; if (!me || !sb) return;
    const a = await sb.rpc('is_admin'); admin = !a.error && a.data === true;
    const r = await sb.from('feedback').select('*').order('created_at', { ascending: false }).limit(500);
    if (r.error) { err = r.error.message; return; } rows = r.data || [];
    const paths = rows.flatMap(x => (x.files || []).map(f => f.path)).filter(p => !urls[p]);
    if (paths.length) { const s = await sb.storage.from('feedback').createSignedUrls(paths, 3600); (s.data || []).forEach(x => { if (x.signedUrl) urls[x.path] = x.signedUrl; }); }
  }
  function draw() {
    const { me } = dc();
    if (!me) { box.innerHTML = `<h1>Idee e segnalazioni</h1><p class="sub">Entra con il tuo account per mandare proposte, richieste di nuove funzioni o segnalare un errore.</p>`; return; }
    if (err) { box.innerHTML = `<h1>Idee e segnalazioni</h1><p class="note" style="color:#c62828">Sezione non ancora attiva: manca l'aggiornamento del database (supabase-step13.sql).</p>`; return; }
    const L = rows.filter(x => (tab === 'all' || x.kind === tab) && (!admin || stF === 'all' || (stF === 'open' ? !['done', 'rejected'].includes(x.status) : x.status === stF)));
    const cnt = k => rows.filter(x => (k === 'all' || x.kind === k) && (!admin || !['done', 'rejected'].includes(x.status))).length;
    box.innerHTML = `<h1>Idee e segnalazioni</h1>
      <p class="sub">${admin ? 'Tutte le segnalazioni di clienti e coach. Cambia lo stato o rispondi: chi ha scritto riceve una notifica.' : 'Scrivi qui proposte, funzioni che vorresti o errori che trovi. Arrivano subito a Davide, e quando ti risponde ricevi una notifica.'}</p>
      <div class="fbK">${[['all', 'Tutte']].concat(K).map(k => `<button type="button" data-k="${k[0]}" class="${tab === k[0] ? 'on' : ''}">${k[1]}${cnt(k[0]) ? ` <span>${cnt(k[0])}</span>` : ''}</button>`).join('')}</div>
      <div class="fbBar"><button type="button" class="btn" data-new>+ ${tab === 'bug' ? 'Segnala un errore' : tab === 'feature' ? 'Chiedi una funzione' : tab === 'idea' ? 'Nuova proposta' : 'Nuova segnalazione'}</button>
        ${admin ? `<select id="fbSt" style="width:auto">${[['open', 'Da gestire'], ['all', 'Tutti gli stati']].concat(ST).map(s => `<option value="${s[0]}" ${stF === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>` : ''}</div>
      <div class="fbL">${L.map(card).join('') || `<p class="note">${admin ? 'Niente da gestire qui.' : 'Non hai ancora mandato niente in questa categoria.'}</p>`}</div>`;
    const on = box.querySelector('.fbK .on'); if (on && on.parentNode.scrollTo) on.parentNode.scrollTo({ left: on.offsetLeft - 20 });
  }
  function card(x) {
    const mine = x.user_id === (dc().me || {}).id;
    return `<div class="fbC st-${x.status}" data-id="${x.id}"><div class="fbH"><span class="fbT k-${x.kind}">${KL[x.kind]}</span><span class="fbS">${STL[x.status] || x.status}</span>${x.prio ? `<span class="fbP">priorità ${esc(x.prio)}</span>` : ''}<small>${fmt(x.created_at)}</small></div>
      <b class="fbTi">${esc(x.title)}</b>${x.body ? `<p>${esc(x.body).replace(/\n/g, '<br>')}</p>` : ''}
      ${(x.files || []).length ? `<div class="fbF">${x.files.map(f => urls[f.path] ? `<a href="${esc(urls[f.path])}" target="_blank" rel="noopener"><img src="${esc(urls[f.path])}" alt="${esc(f.name || 'allegato')}"></a>` : '').join('')}</div>` : ''}
      <small class="fbM">${admin ? `Da ${esc(x.name || 'utente')} (${x.role === 'pro' ? 'coach' : 'cliente'})` : ''}${x.page ? `${admin ? ' · ' : ''}sezione ${esc(x.page)}` : ''}${admin && x.device ? ' · ' + esc(x.device) : ''}</small>
      ${x.reply ? `<div class="fbR"><small>Risposta di Davide${x.replied_at ? ' · ' + fmt(x.replied_at) : ''}</small>${esc(x.reply).replace(/\n/g, '<br>')}</div>` : ''}
      ${admin ? `<div class="fbA"><select data-st="${x.id}">${ST.map(s => `<option value="${s[0]}" ${x.status === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>
        <textarea data-rp="${x.id}" rows="2" placeholder="Risposta (facoltativa)">${esc(x.reply || '')}</textarea><button type="button" class="btn" data-save="${x.id}">Salva e avvisa</button></div>`
      : mine && x.status === 'new' ? `<button type="button" class="lnk" data-del="${x.id}">Ritira</button>` : ''}</div>`;
  }
  function form() {
    const { sb, me, prof } = dc(); let kind = tab === 'all' ? 'idea' : tab; const files = [];
    const o = document.createElement('div'); o.className = 'fbO'; document.body.appendChild(o);
    const close = () => o.remove();
    const paint = () => {
      o.innerHTML = `<div class="bx"><div class="hd"><h2>Nuova segnalazione</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        <div class="fbK">${K.map(k => `<button type="button" data-fk="${k[0]}" class="${kind === k[0] ? 'on' : ''}">${k[1]}</button>`).join('')}</div>
        <p class="note" style="margin:4px 0 0">${K.find(k => k[0] === kind)[2]}.</p>
        <label>Titolo</label><input id="fbTi" maxlength="140" placeholder="${kind === 'bug' ? 'Es. il diario non salva la cena' : kind === 'feature' ? 'Es. promemoria per bere acqua' : 'Es. grafici più grandi su tablet'}">
        <label>${kind === 'bug' ? 'Cosa succede e cosa ti aspettavi' : 'Descrivi meglio (facoltativo)'}</label><textarea id="fbBo" rows="5" placeholder="${kind === 'bug' ? 'Cosa stavi facendo, cosa è successo, su quale telefono o computer' : ''}"></textarea>
        ${kind === 'bug' ? `<label>Quanto ti blocca?</label><div class="fbK">${['bassa', 'media', 'alta'].map(p => `<button type="button" data-pr="${p}">${p === 'bassa' ? 'Poco' : p === 'media' ? 'Abbastanza' : 'Non riesco a usare l\'app'}</button>`).join('')}</div>` : ''}
        <label>Screenshot (facoltativi, max 3)</label><input type="file" id="fbFi" accept="image/*" multiple><div class="fbF" id="fbPv"></div>
        <button type="button" class="btn" id="fbGo" style="width:100%;margin-top:14px">Invia a Davide</button></div>`;
      o.querySelector('#fbFi').onchange = e => { [...e.target.files].slice(0, 3 - files.length).forEach(f => files.push(f)); o.querySelector('#fbPv').innerHTML = files.map(f => `<img src="${URL.createObjectURL(f)}" alt="">`).join(''); };
    };
    let prio = null; paint();
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return close();
      const fk = e.target.closest('[data-fk]'); if (fk) { const t = o.querySelector('#fbTi').value, b = o.querySelector('#fbBo').value; kind = fk.dataset.fk; prio = null; paint(); o.querySelector('#fbTi').value = t; o.querySelector('#fbBo').value = b; return; }
      const pr = e.target.closest('[data-pr]'); if (pr) { prio = pr.dataset.pr; o.querySelectorAll('[data-pr]').forEach(x => x.classList.toggle('on', x === pr)); return; }
      if (e.target.id !== 'fbGo') return;
      const title = o.querySelector('#fbTi').value.trim(), body = o.querySelector('#fbBo').value.trim(); if (!title) return o.querySelector('#fbTi').focus();
      const go = e.target; go.disabled = true; go.textContent = 'Invio…';
      const up = [];
      for (const f of files) { if (f.size > 20 * 1024 * 1024) continue; const path = `${me.id}/${Date.now()}-${f.name.replace(/[^\w.-]+/g, '_').slice(-60)}`;
        const r = await sb.storage.from('feedback').upload(path, f, { contentType: f.type }); if (!r.error) up.push({ path, name: f.name, type: f.type }); }
      const N = window.__NATIVE_APP, dev = (N ? 'app ' + (N.platform || 'telefono') + ' build ' + (N.build || '?') + ' · ' : '') + (/(iPhone|iPad|Android[^;)]*|Windows NT|Mac OS X|Linux)/.exec(navigator.userAgent) || [''])[0] + ' · ' + innerWidth + 'px';
      const r = await sb.from('feedback').insert({ user_id: me.id, role: prof && prof.role, name: prof && prof.name, kind, status: 'new', title, body: body || null, prio, files: up, page: lastPage || null, device: dev }).select('*').single();
      if (r.error) { go.disabled = false; go.textContent = 'Invia a Davide'; return toast('Non inviata: ' + r.error.message); }
      close(); toast(up.length < files.length ? 'Inviata, ma qualche immagine non è stata caricata' : 'Inviata. Davide riceve subito una notifica.');
      tab = kind; localStorage.setItem('fbTab', tab); await load(); draw();
    });
  }
  box.addEventListener('click', async e => {
    const k = e.target.closest('[data-k]'); if (k) { tab = k.dataset.k; localStorage.setItem('fbTab', tab); return draw(); }
    if (e.target.closest('[data-new]')) return form();
    const d = e.target.closest('[data-del]'); if (d) { if (!confirm('Ritirare questa segnalazione?')) return; const x = rows.find(y => String(y.id) === d.dataset.del); const r = await dc().sb.from('feedback').delete().eq('id', x.id); if (r.error) return toast(r.error.message); await load(); return draw(); }
    const s = e.target.closest('[data-save]'); if (s) { const id = s.dataset.save, st = box.querySelector(`[data-st="${id}"]`).value, rp = box.querySelector(`[data-rp="${id}"]`).value.trim(), x = rows.find(y => String(y.id) === id);
      const upd = { status: st, updated_at: new Date().toISOString() }; if (rp !== (x.reply || '')) { upd.reply = rp || null; upd.replied_at = rp ? new Date().toISOString() : null; }
      s.disabled = true; const r = await dc().sb.from('feedback').update(upd).eq('id', x.id); s.disabled = false; if (r.error) return toast(r.error.message);
      toast('Salvato. ' + (x.user_id === dc().me.id ? '' : 'Chi l\'ha scritta riceve una notifica.')); await load(); draw(); }
  });
  box.addEventListener('change', e => { if (e.target.id === 'fbSt') { stF = e.target.value; draw(); } });

  const st = document.createElement('style');
  st.textContent = `.fbK{display:flex;gap:6px;overflow-x:auto;padding:6px 0;scrollbar-width:none}.fbK::-webkit-scrollbar{display:none}
.fbK button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 13px;font-weight:700;cursor:pointer;min-height:38px;white-space:nowrap;flex:none}
.fbK button.on{background:var(--blu);color:#fff;border-color:var(--blu)}.fbK button span{display:inline-block;min-width:18px;padding:0 5px;border-radius:99px;background:var(--ice);color:var(--blk);font-size:12px;margin-left:2px}
.fbBar{display:flex;gap:8px;align-items:center;margin:8px 0 12px;flex-wrap:wrap}
.fbL{display:grid;gap:10px}.fbC{border:1px solid var(--line);border-radius:16px;padding:12px 14px;background:var(--bg)}.fbC.st-done,.fbC.st-rejected{opacity:.75}
.fbH{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.fbH small{margin-left:auto;color:var(--mut);font-size:12px}
.fbT,.fbS,.fbP{font-size:12px;font-weight:700;border-radius:99px;padding:3px 9px;background:var(--ice)}.fbT.k-bug{background:#fde3e3;color:#a11}.fbT.k-feature{background:var(--blu);color:#fff}
.fbS{border:1px solid var(--line);background:none}.st-done .fbS{background:#e3f6e8;color:#1b7a3a;border-color:#bfe5cb}.fbP{background:none;color:var(--mut)}
.fbTi{display:block;font-size:16px}.fbC p{margin:6px 0}.fbM{display:block;color:var(--mut);font-size:12px;margin-top:4px}
.fbR{margin-top:8px;background:var(--ice);border-radius:12px;padding:8px 10px;font-size:14px}.fbR small{display:block;color:var(--blu2);font-weight:700;font-size:12px;margin-bottom:2px}
.fbF{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.fbF img{width:84px;height:84px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
.fbA{display:grid;grid-template-columns:auto 1fr auto;gap:6px;margin-top:10px;align-items:start}@media(max-width:640px){.fbA{grid-template-columns:1fr}}.fbA textarea{width:100%;box-sizing:border-box}
.fbO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:75;display:flex;align-items:flex-end;justify-content:center}
.fbO .bx{background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:600px;max-height:92vh;overflow:auto;padding:16px 16px 24px}
@media(min-width:700px){.fbO{align-items:center}.fbO .bx{border-radius:20px}}
.fbO .hd{display:flex;justify-content:space-between;align-items:center}.fbO h2{margin:0;font-size:19px}.fbO .x{border:0;background:var(--ice);border-radius:99px;width:36px;height:36px;font-size:18px;cursor:pointer;color:inherit}
.fbO label{display:block;font-size:13px;font-weight:700;margin:12px 0 4px}.fbO input,.fbO textarea{width:100%;box-sizing:border-box}`;
  document.head.appendChild(st);

  const show = async () => { if (location.hash !== '#idee') return; box.innerHTML = '<h1>Idee e segnalazioni</h1><p class="note">Carico…</p>'; await load(); draw(); };
  addEventListener('hashchange', show); addEventListener('dc-auth', show); if (window.DC) show(); else show();
  window.FEEDBACK = { open: form };
})();
