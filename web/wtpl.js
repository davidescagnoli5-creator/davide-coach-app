/* Modelli di allenamento del coach (tabella workout_templates): programmi a settimane e singoli workout.
   Si vedono in Modelli > Allenamento. Assegna = crea le schede nel profilo dei clienti scelti. window.WTPL */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const dc = () => window.DC || {};
  const nextMonday = () => (window.PROG && PROG.nextMonday) ? PROG.nextMonday() : new Date().toISOString().slice(0, 10);
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  let T = null, qy = '', kind = 'all', open = null, EXN = {};

  async function load() {
    const { sb, me } = dc();
    const r = await sb.from('workout_templates').select('*').eq('pro_id', me.id).order('folder').order('name');
    if (r.error) { T = null; return r.error.message; }
    T = (r.data || []).filter(t => !(t.data && t.data.cyc)); // le strutture di periodizzazione vivono in Allenamento > Periodizzazione
    const ids = [...new Set(T.flatMap(t => itemsOf(t).map(i => i.ex)))].filter(Boolean).filter(id => !EXN[id]);
    for (let i = 0; i < ids.length; i += 300) { const e = await sb.from('exercises').select('id,name').in('id', ids.slice(i, i + 300)); (e.data || []).forEach(x => EXN[x.id] = x.name); }
    return '';
  }
  const itemsOf = t => t.kind === 'workout' ? ((t.data || {}).items || []) : ((t.data || {}).workouts || []).flatMap(w => w.items || []);
  const desc = t => { const d = t.data || {}; return t.kind === 'program' ? `Programma · ${d.weeks || 1} settimane · ${(d.workouts || []).length} sedute${t.level ? ' · ' + esc(t.level) : ''}` : `${d.block ? 'Blocco' : 'Workout'} · ${(d.items || []).length} ${(d.items || []).length === 1 ? 'esercizio' : 'esercizi'}${t.level ? ' · ' + esc(t.level) : ''}`; };
  const exList = (items, H = window.BLK ? BLK.heads(items) : []) => (items || []).map((i, k) => `${H[k] && H[k].b ? `<li style="list-style:none;margin:8px 0 2px -18px"><b>${esc(H[k].b.n)}</b> <small>${BLK.nEx(H[k].n)}</small></li>` : ''}<li>${k + 1}. ${esc(EXN[i.ex] || 'Esercizio')} <small>${esc(i.sets)}×${esc(i.reps)}${i.rest ? ' · rec. ' + esc(i.rest) + '"' : ''}${i.rir ? ' · RIR ' + esc(i.rir) : ''}${i.note ? ' · ' + esc(i.note) : ''}</small></li>`).join('');
  function detail(t) {
    const d = t.data || {};
    if (t.kind === 'workout') return `${d.block && d.block.d ? `<p class="note" style="white-space:pre-wrap">${esc(d.block.d)}</p>` : ''}<ol class="wtL">${exList(d.items)}</ol>`;
    return (d.note ? `<p class="note" style="white-space:pre-wrap">${esc(d.note)}</p>` : '') + (d.workouts || []).map(w => `<p style="margin:8px 0 2px"><b>${esc(w.name)}</b></p><ol class="wtL">${exList(w.items)}</ol>`).join('');
  }

  async function draw(box, api) {
    box.innerHTML = '<p class="note">Carico i modelli…</p>';
    const err = await load();
    if (T === null) { box.innerHTML = `<p class="note" style="color:var(--tx-err,#c62828)">Modelli di allenamento non ancora attivi (manca l'aggiornamento del database step 17b). ${esc(err)}</p>`; return; }
    let list = T.filter(t => kind === 'all' || (kind === 'block' ? !!(t.data || {}).block : t.kind === kind && !(t.data || {}).block));
    if (qy.trim()) list = window.SMART ? SMART.filter(list, qy, t => [t.name, t.folder, t.level, ((t.data || {}).workouts || []).map(w => w.name).join(' '), itemsOf(t).map(i => EXN[i.ex] || '').join(' ')].join(' '), t => t.name) : list.filter(t => t.name.toLowerCase().includes(qy.toLowerCase()));
    const folders = [...new Set(list.map(t => t.folder || ''))];
    box.innerHTML = `<style>.wtL{margin:4px 0 8px;padding-left:18px}.wtL li{margin:2px 0;font-size:14px}.wtL small{color:var(--tx-mut,#5b6472)}</style>
      <div class="cpRow"><input id="wtQ" type="search" placeholder="Cerca un modello o un esercizio" value="${esc(qy)}" style="flex:1;min-width:200px">
        <select id="wtK" style="max-width:200px"><option value="all">Tutti</option><option value="program" ${kind === 'program' ? 'selected' : ''}>Programmi</option><option value="workout" ${kind === 'workout' ? 'selected' : ''}>Workout</option>${T.some(t => (t.data || {}).block) || kind === 'block' ? `<option value="block" ${kind === 'block' ? 'selected' : ''}>Blocchi</option>` : ''}</select></div>
      <div class="cpRow"><button class="btn" data-w="from">+ Salva la scheda di un cliente come modello</button></div>
      ${folders.map(f => `<h2 style="font-size:16px;margin:14px 0 6px">${f ? '📁 ' + esc(f) : 'Senza cartella'}</h2><div class="cpL">${list.filter(t => (t.folder || '') === f).map(t => `<div class="cpI" style="flex-wrap:wrap"><div class="g"><b>${esc(t.name)}</b><small>${desc(t)}</small></div><div class="ac">
        <button class="btn" data-w="use:${t.id}">Assegna</button><button class="chip" data-w="see:${t.id}">${open === t.id ? 'Chiudi' : 'Vedi'}</button><button class="chip" data-w="del:${t.id}">Elimina</button></div>
        ${open === t.id ? `<div style="flex-basis:100%">${detail(t)}</div>` : ''}</div>`).join('')}</div>`).join('') || `<p class="note">${T.length ? 'Nessun modello trovato.' : 'Nessun modello di allenamento ancora.'}</p>`}`;
    const q = box.querySelector('#wtQ'); let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { qy = q.value; draw(box, api).then(() => { const n = box.querySelector('#wtQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 250); };
    box.querySelector('#wtK').onchange = e => { kind = e.target.value; draw(box, api); };
    box.onclick = async e => {
      const b = e.target.closest('[data-w]'); if (!b) return; const [a, x] = b.dataset.w.split(':'); const t = T.find(z => z.id === +x);
      if (a === 'see') { open = open === t.id ? null : t.id; return draw(box, api); }
      if (a === 'del') { const ok = await new Promise(res => { const o = document.createElement('div'); o.className = 'pshO'; o.innerHTML = `<div class="bx" role="alertdialog" aria-label="Eliminare il modello"><b>Eliminare il modello?</b><p class="note">Le schede già assegnate restano.</p><div class="caA"><button class="btn" data-x="ok">Elimina</button><button class="btn ghost" data-x="no">Annulla</button></div></div>`; document.body.appendChild(o); o.onclick = e => { if (e.target === o || e.target.dataset.x === 'no') { o.remove(); return res(false); } if (e.target.dataset.x !== 'ok') return; o.remove(); res(true); }; }); if (!ok) return; const r = await dc().sb.from('workout_templates').delete().eq('id', t.id); if (r.error) return toast(r.error.message); return draw(box, api); }
      if (a === 'use') return assign(t, api);
      if (a === 'from') return fromClient(box, api);
    };
  }

  /* api facoltativo (scheda cliente, plans.js assignTo): draft = crea il programma in Bozza da rivedere, il cliente non lo vede;
     chatAsk = chiede se avvisare in chat; done(id cliente, id schede). Nei programmi copiati (t.copy) ogni seduta tiene
     durata (w.weeks), giorni di distanza dall'inizio (w.off) e impostazioni (w.cycle). */
  function assign(t, api) {
    const { sb, me } = dc();
    return api.pickClients('Assegna «' + t.name + '»', async (ids, chat) => {
      const d = t.data || {}, W0 = t.kind === 'program' ? Math.max(1, +d.weeks || 1) : 1;
      const when = await new Promise(res => { // data di inizio, durata e destino delle schede precedenti: scelta del coach
        const o = document.createElement('div'); o.className = 'pshO'; o.style.zIndex = 97; // sopra la finestra dell'elenco (.plO)
        o.innerHTML = `<div class="bx" role="dialog" aria-label="Quando parte"><b>Quando parte?</b>
          <p class="note">${api.draft ? 'Nasce in bozza: lo modifichi con calma e il cliente non vede nulla finché non tocchi «Invia al cliente».' : `Il cliente vede subito ${t.kind === 'program' ? 'il programma' : 'la scheda'} come programmato, con data e fasi.`}</p>
          <label class="note">Data di inizio<input type="date" data-d value="${nextMonday()}"></label>
          ${t.copy ? `<p class="note">Durata: ${W0} ${W0 === 1 ? 'settimana' : 'settimane'}, come l'originale.</p><input type="hidden" data-w value="${W0}">` : `<label class="note">Durata (settimane)<input type="number" data-w min="1" max="52" value="${W0}"></label>`}
          ${api.chatAsk && !api.draft ? '<label style="display:flex;gap:9px;align-items:flex-start;font-size:14px;margin-bottom:8px"><input type="checkbox" data-chat checked style="width:20px;height:20px;min-width:20px;accent-color:var(--blu)"> Avvisa il cliente in chat</label>' : ''}
          <label ${api.draft ? 'hidden ' : ''}style="display:${api.draft ? 'none' : 'flex'};gap:9px;align-items:flex-start;font-size:14px"><input type="checkbox" data-arch ${t.kind === 'program' ? 'checked' : ''} style="width:20px;height:20px;min-width:20px;accent-color:var(--blu)"> Archivia le schede precedenti del cliente (restano nello storico, non più attive)</label>
          <div class="caA"><button class="btn" data-x="ok">${api.draft ? 'Continua e modifica' : 'Assegna'}</button><button class="btn ghost" data-x="no">Annulla</button></div></div>`;
        document.body.appendChild(o);
        o.onclick = e => { if (e.target === o || e.target.dataset.x === 'no') { o.remove(); return res(null); } if (e.target.dataset.x !== 'ok') return; const r = { start: o.querySelector('[data-d]').value || nextMonday(), weeks: Math.min(52, Math.max(1, +o.querySelector('[data-w]').value || W0)), arch: !api.draft && o.querySelector('[data-arch]').checked, chat: !!(o.querySelector('[data-chat]') || {}).checked }; o.remove(); res(r); };
      });
      if (!when) return false; if (api.chatAsk) chat = when.chat;
      const ws = t.kind === 'program' ? (d.workouts || []).map(w => ({ name: t.name + ' · ' + w.name, items: w.items || [], note: t.copy ? w.note || '' : d.note || '', w })) : [{ name: t.name, items: d.items || [], note: '' }];
      const itemsFor = L => { const its = JSON.parse(JSON.stringify(L || [])); if (when.weeks !== W0 && window.PROG) its.forEach(it => { if (it.prog) { const old = it.weeks || []; it.weeks = PROG.applyEx(it, PROG.rule ? PROG.rule(it.prog) : {}, when.weeks); it.weeks.forEach((w, k) => { if (old[k] && old[k].man) Object.assign(w, old[k]); }); } }); return its; };
      for (const id of ids) {
        const rows = ws.map((w, k) => ({ pro_id: me.id, client_id: id, name: w.name.slice(0, 200), note: w.note, items: itemsFor(w.items), weeks: t.copy ? w.w.weeks || 1 : when.weeks, start_date: t.copy && w.w.off ? addD(when.start, w.w.off) : when.start, pos: k }));
        rows.forEach((x, k) => { const c = ws[k].w && ws[k].w.cycle; if (c) x.cycle = JSON.parse(JSON.stringify(c)); if (api.draft) { x.archived = true; x.cycle = Object.assign({}, x.cycle, { prog: t.name, st: 'draft', by: 'coach', stAt: new Date().toISOString() }); } });
        const r = await sb.from('workouts').insert(rows).select('id'); if (r.error) throw r.error;
        const nid = (Array.isArray(r.data) ? r.data : [r.data]).filter(Boolean).map(x => x.id);
        // prima si creano le schede nuove, poi le vecchie passano in archivio: se qualcosa va storto il cliente non resta senza programma.
        // st 'arch' (planmsg.js): senza, un programma «Approvato e inviato» archiviato sparirebbe anche dall'archivio del cliente
        if (when.arch && nid.length) { if (window.PLANMSG && PLANMSG.archivePrev) await PLANMSG.archivePrev(id, nid);
          else { const a = await sb.from('workouts').update({ archived: true }).eq('client_id', id).eq('pro_id', me.id).or('archived.is.null,archived.eq.false').not('id', 'in', `(${nid.join(',')})`); if (a.error) throw a.error; } }
        if (api.done) api.done(id, nid);
        if (chat && api.sendMsg) await api.sendMsg(id, `Ti ho preparato ${rows.length === 1 ? 'una nuova scheda' : rows.length + ' nuove schede'} (${t.name}): ${when.start > new Date().toISOString().slice(0, 10) ? 'parte il ' + new Date(when.start + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : 'le trovi in Allenamento'}.`);
      }
      if (api.draft) toast('Programma in bozza: modificalo e poi invialo');
      else toast(`Assegnato a ${ids.length} ${ids.length === 1 ? 'cliente' : 'clienti'}: parte ${new Date(when.start + 'T12:00').toLocaleDateString('it-IT')}`);
      dispatchEvent(new CustomEvent('dc-plan')); return true;
    });
  }

  async function fromClient(box, api) {
    const { sb, me } = dc();
    const cl = await sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name');
    const o = document.createElement('div'); o.className = 'pshO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Nuovo modello di allenamento"><b>Nuovo modello dalla scheda di un cliente</b>
      <label class="note">Cliente<select data-f="c">${(cl.data || []).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <label class="note">Scheda<select data-f="w"></select></label>
      <label class="note">Nome del modello<input data-f="n" maxlength="200"></label><label class="note">Cartella<input data-f="fo" maxlength="60"></label>
      <div class="caA"><button class="btn" data-x="ok">Salva modello</button><button class="btn ghost" data-x="no">Annulla</button></div></div>`;
    document.body.appendChild(o); const f = k => o.querySelector(`[data-f="${k}"]`); let W = [];
    const pull = async () => { const r = await sb.from('workouts').select('id,name,items,weeks,note').eq('client_id', f('c').value).eq('pro_id', me.id).order('pos'); W = r.data || []; f('w').innerHTML = W.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('') || '<option value="">Nessuna scheda</option>'; f('n').value = (W[0] || {}).name || ''; };
    f('c').onchange = pull; f('w').onchange = () => { f('n').value = (W.find(w => w.id === +f('w').value) || {}).name || ''; }; pull();
    o.onclick = async e => {
      if (e.target === o || e.target.dataset.x === 'no') return o.remove(); if (e.target.dataset.x !== 'ok') return;
      const w = W.find(x => x.id === +f('w').value); if (!w) return toast('Scegli una scheda'); const name = f('n').value.trim(); if (!name) return toast('Dai un nome al modello');
      const r = await sb.from('workout_templates').insert({ pro_id: me.id, kind: (w.weeks || 1) > 1 ? 'program' : 'workout', name, folder: f('fo').value.trim(), data: (w.weeks || 1) > 1 ? { weeks: w.weeks, note: w.note || '', workouts: [{ name: w.name, items: w.items || [] }] } : { items: w.items || [] } });
      if (r.error) return toast('Non salvato: ' + r.error.message); o.remove(); toast('Modello salvato'); draw(box, api);
    };
  }
  window.WTPL = { draw, assign };
})();
