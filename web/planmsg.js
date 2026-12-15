/* Messaggio di accompagnamento ai piani (come l'invio dei programmi in Coach Plus).
   Coach: prima di inviare allenamento, alimentazione o integrazione (uno, due o tutti e tre insieme) scrive un messaggio unico.
   Il messaggio è una riga di messages (kind 'text') con file_type = 'plan/<tipi>' (es. 'plan/wk,meal'): resta nella chat
   come ogni messaggio, i segnaposto {nome}… li riempie il trigger msg_vars, la push parte dal trigger push_messages.
   Cliente: aprendo l'app (anche dalla notifica) o una sezione dei piani, il messaggio non ancora visto è la prima cosa
   che compare, a schermo intero, con i pulsanti per aprire i piani. Visto = profiles.prefs.planMsgSeen (id più alto).
   Nessuna modifica al database. window.PLANMSG: compose, check, show, kindsOf, KINDS. */
(function () {
  if (typeof window === 'undefined' || window.PLANMSG) return;
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => (window.toast ? window.toast(m) : alert(m));
  const KINDS = [
    { k: 'wk', ic: '🏋️', l: 'Allenamento', the: 'il programma di allenamento', url: '#allenamento', open: 'Apri l\'allenamento' },
    { k: 'meal', ic: '🍽️', l: 'Alimentazione', the: 'il piano alimentare', url: '#nutrizione', open: 'Apri il piano alimentare' },
    { k: 'supp', ic: '💊', l: 'Integrazione', the: 'il protocollo di integrazione', url: '#integrazione', open: 'Apri l\'integrazione' }];
  const K = k => KINDS.find(x => x.k === k);
  const kindsOf = ft => { const m = /^plan\/(.*)$/.exec(String(ft || '')); return m ? m[1].split(',').filter(K) : null; };
  const order = L => KINDS.map(x => x.k).filter(k => L.includes(k));
  const what = L => { L = order(L); return L.length === 1 ? K(L[0]).the : L.length === 3 ? 'i nuovi piani: allenamento, alimentazione e integrazione' : 'i nuovi piani: ' + L.map(k => K(k).l.toLowerCase()).join(' e '); };

  const css = `.pmOv{z-index:120!important}.pmBx{max-width:560px;width:100%}
.pmK{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px}.pmK label{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:6px;white-space:nowrap;margin:0!important;font-weight:600;color:var(--tx,#14213d)!important;border:1px solid var(--line,#d6e2f0);border-radius:999px;padding:6px 12px;font-size:14px;cursor:pointer;background:var(--card,#fff)}
.pmK label.on{border-color:var(--acc,#1e6fd9);background:color-mix(in srgb,var(--acc,#1e6fd9) 10%,var(--card,#fff))}.pmK label.off{opacity:.5;cursor:default}.pmK input{width:auto!important;min-height:0!important;height:auto!important;margin:0!important;flex:none}
.pmBx textarea{width:100%;box-sizing:border-box;min-height:150px;font:inherit;font-size:15px;line-height:1.45;padding:10px;border-radius:10px;border:1px solid var(--line,#d6e2f0);resize:vertical}
.pmC{position:fixed;inset:0;z-index:130;background:rgba(11,13,18,.62);display:flex;align-items:center;justify-content:center;padding:14px}
.pmCard{background:var(--card,#fff);color:var(--tx,#14213d);border-radius:18px;max-width:520px;width:100%;max-height:calc(100dvh - 28px);overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:20px 18px calc(16px + var(--sab,0px))}
.pmH{display:flex;align-items:center;gap:12px;margin-bottom:12px}.pmH img,.pmH .pmA{width:52px;height:52px;border-radius:50%;object-fit:cover;flex:none;background:var(--acc,#1e6fd9);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:20px}
.pmH b{display:block;font-size:17px}.pmH small{color:var(--mut,#5b6b82);font-size:13px}
.pmTx{white-space:pre-wrap;font-size:16px;line-height:1.55;background:color-mix(in srgb,var(--acc,#1e6fd9) 7%,var(--card,#fff));border-radius:14px;padding:14px;margin:0 0 14px}
.pmBt{display:flex;flex-direction:column;gap:8px}.pmBt .btn{width:100%;justify-content:center}`;
  const addCss = () => { if (document.getElementById('pmCss')) return; const s = document.createElement('style'); s.id = 'pmCss'; s.textContent = css; document.head.appendChild(s); };

  /* ---------- coach: scrivi il messaggio e invia ---------- */
  // opts: { cid, cname, kinds:['wk'|'meal'|'supp'], save: async () => {} (salva l'editor aperto), onDone }
  async function have(cid) {
    const { sb } = dc(); const out = { wk: false, meal: false, supp: false };
    try {
      const [m, s, w] = await Promise.all([sb.from('meal_plans').select('client_id').eq('client_id', cid).maybeSingle(), sb.from('supp_plans').select('client_id').eq('client_id', cid).maybeSingle(),
        sb.from('workouts').select('id').eq('client_id', cid).or('archived.is.null,archived.eq.false').limit(1)]);
      out.meal = !!m.data; out.supp = !!s.data; out.wk = !!(w.data || []).length;
    } catch (e) {}
    return out;
  }
  // nomi generali dei piani inviati (pname.js): salvati nel messaggio (file_name, JSON) per la scheda del cliente e la notifica
  async function names(cid, L) {
    const { sb } = dc(), P = window.PNAME, out = {}; if (!P) return out;
    try {
      if (L.includes('wk')) { const r = await sb.from('workouts').select('id,client_id,name,weeks,start_date,archived,cycle').eq('client_id', cid).or('archived.is.null,archived.eq.false');
        const W = r.data || []; const td = new Date().toISOString().slice(0, 10), end = w => { const d = new Date((w.start_date || td) + 'T12:00:00'); d.setDate(d.getDate() + (+w.weeks || 1) * 7 - 1); return d.toISOString().slice(0, 10); };
        const cur = W.filter(w => (!w.start_date || w.start_date <= td) && end(w) >= td), fut = W.filter(w => w.start_date && w.start_date > td).sort((a, b) => a.start_date.localeCompare(b.start_date));
        const pick = cur.sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')))[0] || fut[0] || W.slice().sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')))[0];
        if (pick) out.wk = P.wk(P.group(W, pick)); }
      if (L.includes('meal')) { const r = await sb.from('meal_plans').select('plan').eq('client_id', cid).maybeSingle(); if (r.data) out.meal = P.meal(r.data.plan); }
      if (L.includes('supp')) { const r = await sb.from('supp_plans').select('plan').eq('client_id', cid).maybeSingle(); if (r.data) out.supp = P.supp(r.data.plan); }
    } catch (e) {}
    Object.keys(out).forEach(k => { out[k] = String(out[k] || '').slice(0, 200); if (!out[k]) delete out[k]; });
    return out;
  }
  const namesOf = m => { try { const o = JSON.parse(m && m.file_name || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  function compose(opts) {
    opts = opts || {}; const { sb, me } = dc(); if (!sb || !me || !opts.cid) return Promise.resolve(false);
    addCss();
    return new Promise(async done => {
      const sel = new Set(opts.kinds || []); let H = { wk: true, meal: true, supp: true }; let busy = false;
      const lastKey = 'pmLast:' + me.id; let last = ''; try { last = localStorage.getItem(lastKey) || ''; } catch (e) {}
      const o = document.createElement('div'); o.className = 'tr-ov pmOv'; document.body.appendChild(o);
      const close = v => { o.remove(); done(v); };
      o.__ocGuard = () => !!(o.querySelector('#pmT') || {}).value; // tocco fuori con testo scritto: chiede conferma (outclose.js)
      const draw = txt => {
        o.innerHTML = `<div class="tr-bx pmBx" data-nosearch><h2>Invia al cliente${opts.cname ? ' · ' + esc(opts.cname) : ''}</h2>
          <p class="note" style="margin-top:0">Scrivi il messaggio che accompagna l'invio. ${esc(opts.cname ? opts.cname.split(' ')[0] : 'Il cliente')} lo vede per primo, a schermo intero, quando apre l'app dalla notifica. Se invii più piani insieme il messaggio è uno solo.</p>
          <label style="font-size:13px;color:var(--mut)">Cosa invii</label>
          <div class="pmK">${KINDS.map(x => { const ok = H[x.k] || sel.has(x.k); return `<label class="${sel.has(x.k) ? 'on' : ''} ${ok ? '' : 'off'}" title="${ok ? '' : 'Non c\'è ancora: crealo prima'}"><input type="checkbox" data-pk="${x.k}" ${sel.has(x.k) ? 'checked' : ''} ${ok ? '' : 'disabled'}> ${x.ic} ${x.l}</label>`; }).join('')}</div>
          <textarea id="pmT" data-mvars data-dict placeholder="Es. Ciao {nome}, ecco il nuovo programma: cosa cambia, come iniziare, a cosa fare attenzione…">${esc(txt || '')}</textarea>
          ${last && !txt ? '<button type="button" class="lnk" id="pmL" style="margin-top:4px">Riusa l\'ultimo messaggio inviato</button>' : ''}
          <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" id="pmX">Annulla</button><button type="button" class="btn" id="pmS">${opts.save ? 'Salva e invia' : 'Invia'}</button></div></div>`;
        if (window.MVARS && MVARS.attach) try { MVARS.attach(o.querySelector('#pmT')); } catch (e) {}
        if (window.DICT && DICT.attach) try { DICT.attach(o.querySelector('#pmT')); } catch (e) {}
      };
      draw(''); setTimeout(() => { const t = o.querySelector('#pmT'); if (t) t.focus(); }, 50);
      have(opts.cid).then(h => { H = h; const t = (o.querySelector('#pmT') || {}).value || ''; draw(t); });
      o.addEventListener('click', async e => {
        if (e.target === o) return; const t = e.target;
        if (t.id === 'pmX') return close(false);
        if (t.id === 'pmL') { const ta = o.querySelector('#pmT'); ta.value = last; t.remove(); ta.focus(); return; }
        if (t.dataset && t.dataset.pk) { if (t.checked) sel.add(t.dataset.pk); else sel.delete(t.dataset.pk); t.closest('label').classList.toggle('on', t.checked); return; }
        if (t.id === 'pmS') {
          if (busy) return; const body = (o.querySelector('#pmT').value || '').trim(), L = order([...sel]);
          if (!L.length) return toast('Scegli almeno un piano da inviare');
          if (!body) { toast('Scrivi il messaggio per il cliente'); return o.querySelector('#pmT').focus(); }
          busy = true; t.disabled = true; t.textContent = 'Invio…';
          try {
            if (opts.save) await opts.save();
            const N = await names(opts.cid, L);
            const r = await sb.from('messages').insert({ client_id: opts.cid, pro_id: me.id, sender: me.id, body: body.slice(0, 4000), file_type: 'plan/' + L.join(','), ...(Object.keys(N).length ? { file_name: JSON.stringify(N) } : {}) });
            if (r.error) throw new Error(r.error.message);
            try { localStorage.setItem(lastKey, body); } catch (e) {}
            toast(`Inviato${opts.cname ? ' a ' + opts.cname : ''}: ${L.map(k => K(k).l.toLowerCase()).join(' + ')} con il tuo messaggio`);
            close(true); if (opts.onDone) opts.onDone();
          } catch (x) { busy = false; t.disabled = false; t.textContent = opts.save ? 'Salva e invia' : 'Invia'; toast('Non inviato: ' + (x.message || x)); }
        }
      });
    });
  }

  /* ---------- cliente: il messaggio è la prima cosa che vede ---------- */
  let showing = false, checking = false, coachP = null;
  const seenId = () => { const p = (dc().prof || {}).prefs || {}; let l = 0; try { l = +localStorage.getItem('pmSeen:' + (dc().me || {}).id) || 0; } catch (e) {} return Math.max(+p.planMsgSeen || 0, l); };
  async function markSeen(m) {
    const { sb, me, prof } = dc(); if (!sb || !me || !prof) return;
    try { localStorage.setItem('pmSeen:' + me.id, String(m.id)); } catch (e) {}
    if ((+((prof.prefs || {}).planMsgSeen) || 0) >= m.id) return;
    const prefs = Object.assign({}, prof.prefs || {}, { planMsgSeen: m.id }); prof.prefs = prefs;
    try { await sb.from('profiles').update({ prefs }).eq('id', me.id); } catch (e) {}
    if (!m.read_at) try { await sb.from('messages').update({ read_at: new Date().toISOString() }).eq('id', m.id); } catch (e) {}
  }
  async function coach() {
    const { sb, prof } = dc(); if (coachP && coachP.id === prof.pro_id) return coachP;
    try { const r = await sb.from('profiles').select('id,name,avatar_url,prefs').eq('id', prof.pro_id).maybeSingle(); coachP = r.data || { id: prof.pro_id }; } catch (e) { coachP = { id: prof.pro_id }; }
    return coachP;
  }
  async function show(m, opts) {
    addCss(); const L = kindsOf(m.file_type) || [], NM = namesOf(m); const c = await coach(), nm = (c && c.name) || 'Il tuo coach';
    const av = c ? (c.avatar_url || (c.prefs || {}).avatar_url || '') : '';
    const when = m.created_at ? new Date(m.created_at).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
    const o = document.createElement('div'); o.className = 'pmC'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = `<div class="pmCard"><div class="pmH">${av ? `<img src="${esc(av)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : `<span class="pmA">${esc(nm.trim()[0] || 'C')}</span>`}<span><b>${esc(nm.split(' ')[0])} ti ha inviato ${esc(what(L))}</b><small>${esc(when)}</small></span></div>
      <div class="pmTx">${esc(m.body)}</div>
      <div class="pmBt">${order(L).map(k => `<button type="button" class="btn" data-go="${k}">${K(k).ic} ${NM[k] ? 'Apri «' + esc(NM[k]) + '»' : K(k).open}</button>`).join('')}<button type="button" class="chip" data-go="">${opts && opts.again ? 'Chiudi' : 'Ho letto, chiudi'}</button></div></div>`;
    document.body.appendChild(o); showing = true;
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      o.remove(); showing = false; markSeen(m);
      const k = b.dataset.go; if (k && location.hash !== K(k).url) location.hash = K(k).url;
    });
  }
  async function latest() {
    const { sb, me } = dc();
    const r = await sb.from('messages').select('id,body,created_at,file_type,file_name,read_at').eq('client_id', me.id).like('file_type', 'plan/%').order('id', { ascending: false }).limit(1);
    return (r.data || [])[0] || null;
  }
  async function check() {
    const { sb, me, prof } = dc(); if (!sb || !me || !prof || prof.role !== 'client' || !prof.pro_id || showing || checking) return;
    if (document.querySelector('.pmC')) return; checking = true;
    try { const m = await latest(); if (m && m.id > seenId() && !showing) await show(m); } catch (e) { console.warn('[planmsg]', e); } finally { checking = false; }
  }
  async function again() { const { me } = dc(); if (!me) return; try { const m = await latest(); if (m) show(m, { again: true }); else toast('Nessun messaggio del coach sui piani'); } catch (e) {} }

  window.PLANMSG = { compose, check, show, again, kindsOf, what, KINDS, names, namesOf };
  addEventListener('dc-auth', () => setTimeout(check, 300));
  addEventListener('hashchange', () => { if (/^#(allenamento|nutrizione|integrazione|oggi|messaggi)?$/.test(location.hash)) check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  if (window.DC) setTimeout(check, 300);
})();
