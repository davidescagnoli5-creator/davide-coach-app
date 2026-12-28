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
  // grassetto: **parole** (pulsante B o dettatura «scrivi in grassetto … fine grassetto») → <b>parole</b> per il cliente
  // indirizzi https cliccabili (r337lk, 27/12: il link per prenotare la call era solo testo). Quelli di Meridian si aprono qui, gli altri in una scheda nuova
  const link = h => h.replace(/https?:\/\/(?:(?!&(?:quot|#39|lt|gt);)[^\s<*])+/g, u => { const end = (/[.,;:!?)\]»”]+$/.exec(u) || [''])[0], a = end ? u.slice(0, -end.length) : u;
    return `<a href="${a}" style="color:inherit;text-decoration:underline;overflow-wrap:anywhere"${a.startsWith(location.origin + '/') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${a}</a>${end}`; });
  const fmt = s => link(esc(s)).replace(/\*\*(?=\S)([^*\n]+?)\*\*/g, '<b>$1</b>');
  const plain = s => String(s ?? '').replace(/\*\*(?=\S)([^*\n]+?)\*\*/g, '$1');
  const toast = m => (window.toast ? window.toast(m) : alert(m));
  const KINDS = [
    { k: 'wk', ic: '🏋️', l: 'Allenamento', the: 'il programma di allenamento', url: '#allenamento', open: 'Apri l\'allenamento' },
    { k: 'meal', ic: '🍽️', l: 'Alimentazione', the: 'il piano alimentare', url: '#nutrizione', open: 'Apri il piano alimentare' },
    { k: 'supp', ic: '💊', l: 'Integrazione', the: 'il protocollo di integrazione', url: '#integrazione', open: 'Apri l\'integrazione' },
    { k: 'roadmap', ic: '🗺️', l: 'Roadmap', the: 'la roadmap del percorso', url: '#mappa', open: 'Apri la Roadmap (Percorso 3D)' },
    { k: 'atp', ic: '🚴', l: 'Attività guidate', the: 'un programma di attività', url: '#guidate', open: 'Apri il programma' },
    { k: 'altro', ic: '✨', l: 'Novità', the: 'una novità nel tuo percorso', url: '#oggi', open: 'Apri Meridian' }]; // r305cs: ogni modifica (piani, roadmap, altro) = messaggio Davide con link diretto
  const K = k => KINDS.find(x => x.k === k);
  const kindsOf = ft => { const m = /^plan\/(.*)$/.exec(String(ft || '')); return m ? m[1].split(',').filter(K) : null; };
  const order = L => KINDS.map(x => x.k).filter(k => L.includes(k));
  const what = L => { L = order(L); return L.length === 1 ? K(L[0]).the : L.length === 3 ? 'i nuovi piani: allenamento, alimentazione e integrazione' : 'i nuovi piani: ' + L.map(k => K(k).l.toLowerCase()).join(' e '); };

  const css = `.pmOv{z-index:120!important}.pmBx{max-width:560px;width:100%}
.pmK{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px}.pmK label{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:6px;white-space:nowrap;margin:0!important;font-weight:600;color:var(--tx,#14213d)!important;border:1px solid var(--line,#d6e2f0);border-radius:999px;padding:6px 12px;font-size:14px;cursor:pointer;background:var(--card,#fff)}
.pmK label.on{border-color:var(--acc,#1e6fd9);background:color-mix(in srgb,var(--acc,#1e6fd9) 10%,var(--card,#fff))}.pmK label.off{opacity:.5;cursor:default}.pmK input{width:auto!important;min-height:0!important;height:auto!important;margin:0!important;flex:none}
.pmTb{display:flex;align-items:center;gap:8px;margin:0 0 6px;flex-wrap:wrap}.pmTb button.pmB{width:38px;height:38px;min-height:38px!important;padding:0!important;border-radius:10px!important;border:1.5px solid var(--line,#d6e2f0)!important;background:var(--card,#fff)!important;color:var(--tx,#14213d)!important;font:800 17px/1 Georgia,serif;cursor:pointer;flex:none}.pmTb button.pmB:active{background:color-mix(in srgb,var(--acc,#1e6fd9) 14%,var(--card,#fff))!important}.pmTb small{color:var(--mut,#5b6b82);font-size:12.5px;line-height:1.35;flex:1;min-width:180px}
.pmPv{white-space:pre-wrap;font-size:14.5px;line-height:1.5;background:color-mix(in srgb,var(--acc,#1e6fd9) 7%,var(--card,#fff));border-radius:12px;padding:10px 12px;margin:8px 0 0;max-height:180px;overflow:auto}.pmPv>i{display:block;font-style:normal;font-size:12px;color:var(--mut,#5b6b82);margin-bottom:4px}
.pmAr{display:flex!important;flex-direction:row!important;gap:10px;align-items:flex-start;margin:10px 0 0!important;padding:10px 12px;border:1px solid var(--line,#d6e2f0);border-radius:12px;cursor:pointer;font-weight:400!important;color:var(--tx,#14213d)!important}.pmAr input{width:auto!important;min-height:0!important;height:auto!important;margin:3px 0 0!important;flex:none}.pmAr b{display:block;font-size:14.5px}.pmAr small{display:block;color:var(--mut,#5b6b82);font-size:12.5px;line-height:1.35;margin-top:2px}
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
    const { sb } = dc(); const out = { wk: false, meal: false, supp: false, roadmap: true, altro: true };
    try {
      const [m, s, w] = await Promise.all([sb.from('meal_plans').select('client_id').eq('client_id', cid).maybeSingle(), sb.from('supp_plans').select('client_id').eq('client_id', cid).maybeSingle(),
        sb.from('workouts').select('id').eq('client_id', cid).or('archived.is.null,archived.eq.false').limit(1)]);
      out.meal = !!m.data; out.supp = !!s.data; out.wk = !!(w.data || []).length;
    } catch (e) {}
    return out;
  }
  // nomi generali dei piani inviati (pname.js): salvati nel messaggio (file_name, JSON) per la scheda del cliente e la notifica
  async function names(cid, L, wkIds) {
    const { sb } = dc(), P = window.PNAME, out = {}; if (!P) return out;
    try {
      if (L.includes('wk')) { const r = await sb.from('workouts').select('id,client_id,name,weeks,start_date,archived,cycle').eq('client_id', cid).or('archived.is.null,archived.eq.false');
        const W = r.data || []; const td = new Date().toISOString().slice(0, 10), end = w => { const d = new Date((w.start_date || td) + 'T12:00:00'); d.setDate(d.getDate() + (+w.weeks || 1) * 7 - 1); return d.toISOString().slice(0, 10); };
        const cur = W.filter(w => (!w.start_date || w.start_date <= td) && end(w) >= td), fut = W.filter(w => w.start_date && w.start_date > td).sort((a, b) => a.start_date.localeCompare(b.start_date));
        const sent = wkIds && wkIds.length ? W.find(w => wkIds.includes(w.id)) : null; // il programma appena inviato, non quello in corso
        const pick = sent || cur.sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')))[0] || fut[0] || W.slice().sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')))[0];
        if (pick) out.wk = P.wk(P.group(W, pick)); }
      if (L.includes('meal')) { const r = await sb.from('meal_plans').select('plan').eq('client_id', cid).maybeSingle(); if (r.data) out.meal = P.meal(r.data.plan); }
      if (L.includes('supp')) { const r = await sb.from('supp_plans').select('plan').eq('client_id', cid).maybeSingle(); if (r.data) out.supp = P.supp(r.data.plan); }
    } catch (e) {}
    Object.keys(out).forEach(k => { out[k] = String(out[k] || '').slice(0, 200); if (!out[k]) delete out[k]; });
    if (L.includes('wk') && wkIds && wkIds.length) out.ids = wkIds.slice(0, 60); // il pulsante del messaggio apre proprio questo programma
    return out;
  }
  const namesOf = m => { try { const o = JSON.parse(m && m.file_name || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  /* Archivio dei programmi precedenti (Davide 16/12): all'invio di un nuovo programma gli altri programmi visibili al cliente
     passano in archivio (archived = true, cycle.st = 'arch'). Il cliente li ritrova in Allenamento › Archivio e restano nella
     mappa strategica; tra i suoi programmi attivi vede solo quello nuovo. st 'arch' serve perché un programma «Approvato e inviato»
     (st 'ok') archiviato senza cambiare st verrebbe scambiato per una bozza e nascosto anche dall'archivio (step 59). */
  async function prevWk(cid, keep) {
    const { sb } = dc(); try { const r = await sb.from('workouts').select('id,name,cycle,start_date,weeks,archived').eq('client_id', cid).or('archived.is.null,archived.eq.false'); return (r.data || []).filter(w => !w.archived && !keep.includes(w.id)); } catch (e) { return []; }
  }
  async function archivePrev(cid, keep) {
    const { sb } = dc(); const L = await prevWk(cid, keep), now = new Date().toISOString(); let n = 0;
    for (const w of L) { const c = Object.assign({}, w.cycle && typeof w.cycle === 'object' ? w.cycle : {}, { st: 'arch', archAt: now });
      const r = await sb.from('workouts').update({ archived: true, cycle: c }).eq('id', w.id); if (!r.error) n++; }
    return n;
  }
  const progCount = L => { const k = new Set(L.map(w => (w.start_date || '') + '|' + (w.weeks || 1) + '|' + (w.cycle && w.cycle.macro ? w.cycle.macro.id : ''))); return k.size; };
  function compose(opts) {
    opts = opts || {}; const { sb, me } = dc(); if (!sb || !me || !opts.cid) return Promise.resolve(false);
    addCss();
    return new Promise(async done => {
      const sel = new Set(opts.kinds || []); let H = { wk: true, meal: true, supp: true }; let busy = false;
      const keep = (opts.wkIds || []).map(Number); let PV = [], arch = opts.archivePrev !== false; // archivio dei precedenti: attivo di default
      const lastKey = 'pmLast:' + me.id; let last = ''; try { last = localStorage.getItem(lastKey) || ''; } catch (e) {}
      const o = document.createElement('div'); o.className = 'tr-ov pmOv'; document.body.appendChild(o);
      const close = v => { o.remove(); done(v); };
      o.__ocGuard = () => !!(o.querySelector('#pmT') || {}).value; // tocco fuori con testo scritto: chiede conferma (outclose.js)
      const draw = txt => {
        o.innerHTML = `<div class="tr-bx pmBx" data-nosearch><h2>Invia al cliente${opts.cname ? ' · ' + esc(opts.cname) : ''}</h2>
          <p class="note" style="margin-top:0">Scrivi il messaggio che accompagna l'invio. ${esc(opts.cname ? opts.cname.split(' ')[0] : 'Il cliente')} lo vede per primo, a schermo intero, quando apre l'app dalla notifica. Se invii più piani insieme il messaggio è uno solo.</p>
          <label style="font-size:13px;color:var(--mut)">Cosa invii</label>
          <div class="pmK">${KINDS.filter(x=>['wk','meal','supp'].includes(x.k)).map(x => { const ok = H[x.k] || sel.has(x.k); return `<label class="${sel.has(x.k) ? 'on' : ''} ${ok ? '' : 'off'}" title="${ok ? '' : 'Non c\'è ancora: crealo prima'}"><input type="checkbox" data-pk="${x.k}" ${sel.has(x.k) ? 'checked' : ''} ${ok ? '' : 'disabled'}> ${x.ic} ${x.l}</label>`; }).join('')}</div>
          <div class="pmTb"><button type="button" class="pmB" id="pmB" title="Grassetto: seleziona le parole e tocca B" aria-label="Grassetto">B</button><small>Seleziona le parole e tocca <b>B</b> per il grassetto. A voce: «a capo», «nuovo paragrafo», «scrivi in grassetto … fine grassetto».</small></div>
          <textarea id="pmT" data-mvars data-dict data-dictfmt placeholder="Es. Ciao {nome}, ecco il nuovo programma: cosa cambia, come iniziare, a cosa fare attenzione…">${esc(txt || '')}</textarea>
          <div class="pmPv" id="pmPv" hidden></div>
          ${PV.length ? `<label class="pmAr"><input type="checkbox" id="pmAr" ${arch ? 'checked' : ''}> <span><b>Metti in archivio i programmi precedenti</b><small>${PV.length === 1 ? '1 allenamento' : PV.length + ' allenamenti'} di ${progCount(PV) === 1 ? '1 programma' : progCount(PV) + ' programmi'}: ${esc(opts.cname ? opts.cname.split(' ')[0] : 'il cliente')} vede solo il nuovo, i vecchi li ritrova in Allenamento › Archivio e nella mappa strategica.</small></span></label>` : ''}
          ${last && !txt ? '<button type="button" class="lnk" id="pmL" style="margin-top:4px">Riusa l\'ultimo messaggio inviato</button>' : ''}
          <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" id="pmX">Annulla</button><button type="button" class="btn" id="pmS">${opts.save ? 'Salva e invia' : 'Invia'}</button></div></div>`;
        if (window.MVARS && MVARS.attach) try { MVARS.attach(o.querySelector('#pmT')); } catch (e) {}
        if (window.DICT && DICT.attach) try { DICT.attach(o.querySelector('#pmT')); } catch (e) {}
        const ta = o.querySelector('#pmT'); ta.addEventListener('input', pv); pv();
        const bb = o.querySelector('#pmB'); bb.addEventListener('mousedown', e => e.preventDefault()); bb.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') sl = [ta.selectionStart, ta.selectionEnd]; });
      };
      let sl = null; // selezione del campo al momento del tocco su B (sul telefono il tocco può toglierla)
      // anteprima come la vede il cliente: compare solo quando c'è del grassetto
      const pv = () => { const ta = o.querySelector('#pmT'), p = o.querySelector('#pmPv'); if (!ta || !p) return; const v = ta.value; const on = /\*\*(?=\S)[^*\n]+?\*\*/.test(v);
        p.hidden = !on; if (on) p.innerHTML = '<i>Come lo vede ' + esc(opts.cname ? opts.cname.split(' ')[0] : 'il cliente') + '</i>' + fmt(v); };
      // pulsante B: mette (o toglie) ** intorno alle parole selezionate; senza selezione apre il grassetto dove sei
      const bold = () => { const ta = o.querySelector('#pmT'); let [a, b] = sl || [ta.selectionStart, ta.selectionEnd]; sl = null; const v = ta.value;
        while (a < b && /\s/.test(v[a])) a++; while (b > a && /\s/.test(v[b - 1])) b--;
        let nv, na, nb;
        if (v.slice(a - 2, a) === '**' && v.slice(b, b + 2) === '**') { nv = v.slice(0, a - 2) + v.slice(a, b) + v.slice(b + 2); na = a - 2; nb = b - 2; }
        else if (a === b) { nv = v.slice(0, a) + '****' + v.slice(a); na = nb = a + 2; }
        else { const sel = v.slice(a, b); if (/^\*\*[\s\S]*\*\*$/.test(sel) && sel.length >= 4) { nv = v.slice(0, a) + sel.slice(2, -2) + v.slice(b); na = a; nb = b - 4; } else { nv = v.slice(0, a) + '**' + sel + '**' + v.slice(b); na = a + 2; nb = b + 2; } }
        ta.value = nv; ta.dispatchEvent(new Event('input', { bubbles: true })); try { ta.focus({ preventScroll: true }); ta.setSelectionRange(na, nb); } catch (e) {} };
      draw(''); setTimeout(() => { const t = o.querySelector('#pmT'); if (t) t.focus(); }, 50);
      Promise.all([have(opts.cid), keep.length ? prevWk(opts.cid, keep) : []]).then(([h, pv]) => { H = h; PV = pv; const go = () => { if (busy) return; const t = (o.querySelector('#pmT') || {}).value || ''; draw(t); };
        // r306: ridisegnare mentre il dito è su «Invia» faceva perdere il tocco: si aspetta che lo alzi
        if (down) later = go; else go(); });
      let down = false, later = null; const up = () => { down = false; if (later) setTimeout(later, 0); later = null; };
      o.addEventListener('pointerdown', () => { down = true; }); o.addEventListener('pointerup', up); o.addEventListener('pointercancel', up);
      o.addEventListener('click', async e => {
        if (e.target === o) return; const t = e.target;
        if (t.id === 'pmX') return close(false);
        if (t.id === 'pmB') return bold();
        if (t.id === 'pmAr') { arch = t.checked; return; }
        if (t.id === 'pmL') { const ta = o.querySelector('#pmT'); ta.value = last; t.remove(); ta.focus(); return; }
        if (t.dataset && t.dataset.pk) { if (t.checked) sel.add(t.dataset.pk); else sel.delete(t.dataset.pk); t.closest('label').classList.toggle('on', t.checked); return; }
        if (t.id === 'pmS') {
          if (busy) return; const body = (o.querySelector('#pmT').value || '').trim(), L = order([...sel]);
          if (!L.length) return toast('Scegli almeno un piano da inviare');
          if (!body) { toast('Scrivi il messaggio per il cliente'); return o.querySelector('#pmT').focus(); }
          busy = true; t.disabled = true; t.textContent = 'Invio…';
          try {
            if (opts.save) await opts.save();
            let na = 0; if (L.includes('wk') && keep.length && arch && PV.length) na = await archivePrev(opts.cid, keep);
            const N = await names(opts.cid, L, L.includes('wk') ? keep : null);
            const r = await sb.from('messages').insert({ client_id: opts.cid, pro_id: me.id, sender: me.id, body: body.slice(0, 4000), file_type: 'plan/' + L.join(','), ...(Object.keys(N).length ? { file_name: JSON.stringify(N) } : {}) });
            if (r.error) throw new Error(r.error.message);
            try { localStorage.setItem(lastKey, body); } catch (e) {}
            toast(`Inviato${opts.cname ? ' a ' + opts.cname : ''}: ${L.map(k => K(k).l.toLowerCase()).join(' + ')} con il tuo messaggio${na ? ` · ${na === 1 ? '1 allenamento precedente' : na + ' allenamenti precedenti'} in archivio` : ''}`);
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
    // r305cs: chiudere/cliccare il popup segna letto SEMPRE (prima, se prefs era già avanti, read_at restava null e il badge non spariva)
    if (!m.read_at) { try { const r = await sb.from('messages').update({ read_at: new Date().toISOString() }).eq('id', m.id); if (!r.error) m.read_at = new Date().toISOString(); } catch (e) {} }
    if ((+((prof.prefs || {}).planMsgSeen) || 0) < m.id) {
      const prefs = Object.assign({}, prof.prefs || {}, { planMsgSeen: m.id }); prof.prefs = prefs;
      try { await sb.from('profiles').update({ prefs }).eq('id', me.id); } catch (e) {}
    }
    try { if (window.NB && NB.msgSync) NB.msgSync(); } catch (e) {}
    dispatchEvent(new CustomEvent('dc-msg-read', { detail: { id: m.id } }));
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
      <div class="pmTx">${fmt(m.body)}</div>
      <div class="pmBt">${order(L).map(k => `<button type="button" class="btn" data-go="${k}">${K(k).ic} ${NM[k] ? 'Apri «' + esc(NM[k]) + '»' : K(k).open}</button>`).join('')}<button type="button" class="chip" data-go="" data-close>${opts && opts.again ? 'Chiudi' : 'Ho letto, chiudi'}</button></div></div>`;
    document.body.appendChild(o); showing = true; let fin; const closed = new Promise(r => { fin = r; });
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      o.remove(); showing = false; markSeen(m); fin(b.dataset.go);
      const k = b.dataset.go; if (k === 'wk' && Array.isArray(NM.ids)) try { sessionStorage.setItem('trFocusWk', JSON.stringify(NM.ids)); } catch (e) {}
      if (k === 'atp' && window.GUIDATE) { GUIDATE.go(NM.atpId || ''); return; } // proprio quel programma, con la seduta da fare aperta
      if (k && location.hash !== K(k).url) location.hash = K(k).url; else if (k === 'wk') dispatchEvent(new CustomEvent('dc-trfocus'));
    });
    return closed;
  }
  async function latest() {
    const { sb, me } = dc();
    const r = await sb.from('messages').select('id,body,created_at,file_type,file_name,read_at').eq('client_id', me.id).like('file_type', 'plan/%').order('id', { ascending: false }).limit(1);
    return (r.data || [])[0] || null;
  }
  async function unseen() {
    const { sb, me } = dc(); const s0 = seenId();
    const r = await sb.from('messages').select('id,body,created_at,file_type,file_name,read_at').eq('client_id', me.id).like('file_type', 'plan/%').gt('id', s0).gt('id', -1).order('id', { ascending: false }).limit(5);
    const L = r.data || []; if (!L.length) return L; const t0 = new Date(L[0].created_at).getTime() - 30 * 60000; // solo quelli dello stesso invio (30 minuti), non lo storico
    return L.filter(m => new Date(m.created_at).getTime() >= t0).reverse();
  }
  async function check() {
    const { sb, me, prof } = dc(); if (!sb || !me || !prof || prof.role !== 'client' || !prof.pro_id || showing || checking) return;
    if (document.querySelector('.pmC')) return; checking = true;
    /* r325 (Davide 25/12): prima il pop-up degli aggiornamenti, appena chiuso il messaggio del coach */
    try { while (window.DCNEWS ? DCNEWS.busy() : document.readyState === 'loading') await new Promise(r => setTimeout(r, 200)); } catch (e) {}
    /* più messaggi non ancora visti (Davide 16/12: Dave invia un messaggio per il programma e uno per il piano): uno dopo l'altro,
       dal più vecchio, così il cliente li legge tutti; il seguente compare quando chiude o apre il piano del precedente */
    try { const L = (await unseen()).filter(m => m.id > seenId()); for (const m of L) { if (showing || document.querySelector('.pmC')) break; await show(m); await new Promise(r => setTimeout(r, 350)); } }
    catch (e) { console.warn('[planmsg]', e); } finally { checking = false; }
  }
  async function again() { const { me } = dc(); if (!me) return; try { const m = await latest(); if (m) show(m, { again: true }); else toast('Nessun messaggio del coach sui piani'); } catch (e) {} }

  /* r305cs: invio diretto messaggio-modifica di Davide (piani/roadmap/altro): resta in chat,
     contiene il link diretto alla sezione, popup prima cosa alla prossima apertura del cliente,
     chiusura/clic = letto e badge azzerato per quel messaggio. Solo messaggi con file_type plan/* fanno popup:
     la chat ordinaria non viene interrotta. */
  async function sendUpdate(cid, kinds, body) {
    const { sb, me, prof } = dc(); if (!sb || !me || !prof || prof.role !== 'pro' || !cid) throw new Error('sendUpdate: serve professionista e cliente');
    const L = order((kinds && kinds.length ? kinds : ['altro']).filter(K)); if (!L.length) throw new Error('sendUpdate: tipo non valido');
    let text = String(body || '').trim(); if (!text) throw new Error('sendUpdate: messaggio vuoto');
    const links = L.map(k => 'https://app-salute-davide.vercel.app/' + K(k).url);
    links.forEach(u => { if (!text.includes(u)) text += '\n' + u; });
    const r = await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: text.slice(0, 4000), file_type: 'plan/' + L.join(',') }).select('id,body,created_at,file_type,read_at').single();
    if (r.error) throw new Error(r.error.message);
    return r.data;
  }
  window.PLANMSG = { fmt, plain, archivePrev, compose, check, show, again, kindsOf, what, KINDS, names, namesOf, sendUpdate, markSeen, busy: () => showing || checking };
  addEventListener('dc-auth', () => setTimeout(check, 300));
  addEventListener('hashchange', () => { if (/^#(allenamento|nutrizione|integrazione|mappa|oggi|messaggi)?$/.test(location.hash)) check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  if (window.DC) setTimeout(check, 300);
})();
