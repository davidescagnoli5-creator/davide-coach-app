/* Modelli di allenamento del coach (tabella workout_templates): programmi a settimane e singoli workout.
   Si vedono in Modelli > Allenamento. Assegna = crea le schede nel profilo dei clienti scelti. window.WTPL */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const dc = () => window.DC || {};
  const nextMonday = () => (window.PROG && PROG.nextMonday) ? PROG.nextMonday() : new Date().toISOString().slice(0, 10);
  let T = null, qy = '', kind = 'all', open = null, EXN = {};

  async function load() {
    const { sb, me } = dc();
    const r = await sb.from('workout_templates').select('*').eq('pro_id', me.id).order('folder').order('name');
    if (r.error) { T = null; return r.error.message; }
    T = r.data || [];
    const ids = [...new Set(T.flatMap(t => itemsOf(t).map(i => i.ex)))].filter(Boolean).filter(id => !EXN[id]);
    for (let i = 0; i < ids.length; i += 300) { const e = await sb.from('exercises').select('id,name').in('id', ids.slice(i, i + 300)); (e.data || []).forEach(x => EXN[x.id] = x.name); }
    return '';
  }
  const itemsOf = t => t.kind === 'workout' ? ((t.data || {}).items || []) : ((t.data || {}).workouts || []).flatMap(w => w.items || []);
  const desc = t => { const d = t.data || {}; return t.kind === 'program' ? `Programma · ${d.weeks || 1} settimane · ${(d.workouts || []).length} sedute${t.level ? ' · ' + esc(t.level) : ''}` : `Workout · ${(d.items || []).length} esercizi${t.level ? ' · ' + esc(t.level) : ''}`; };
  const exList = items => (items || []).map((i, k) => `<li>${k + 1}. ${esc(EXN[i.ex] || 'Esercizio')} <small>${esc(i.sets)}×${esc(i.reps)}${i.rest ? ' · rec. ' + esc(i.rest) + '"' : ''}${i.rir ? ' · RIR ' + esc(i.rir) : ''}${i.note ? ' · ' + esc(i.note) : ''}</small></li>`).join('');
  function detail(t) {
    const d = t.data || {};
    if (t.kind === 'workout') return `<ol class="wtL">${exList(d.items)}</ol>`;
    return (d.note ? `<p class="note" style="white-space:pre-wrap">${esc(d.note)}</p>` : '') + (d.workouts || []).map(w => `<p style="margin:8px 0 2px"><b>${esc(w.name)}</b></p><ol class="wtL">${exList(w.items)}</ol>`).join('');
  }

  async function draw(box, api) {
    box.innerHTML = '<p class="note">Carico i modelli…</p>';
    const err = await load();
    if (T === null) { box.innerHTML = `<p class="note" style="color:#c62828">Modelli di allenamento non ancora attivi (manca l'aggiornamento del database step 17b). ${esc(err)}</p>`; return; }
    let list = T.filter(t => kind === 'all' || t.kind === kind);
    if (qy.trim()) list = window.SMART ? SMART.filter(list, qy, t => [t.name, t.folder, t.level, ((t.data || {}).workouts || []).map(w => w.name).join(' '), itemsOf(t).map(i => EXN[i.ex] || '').join(' ')].join(' '), t => t.name) : list.filter(t => t.name.toLowerCase().includes(qy.toLowerCase()));
    const folders = [...new Set(list.map(t => t.folder || ''))];
    box.innerHTML = `<style>.wtL{margin:4px 0 8px;padding-left:18px}.wtL li{margin:2px 0;font-size:14px}.wtL small{color:#5b6472}</style>
      <div class="cpRow"><input id="wtQ" type="search" placeholder="Cerca un modello o un esercizio" value="${esc(qy)}" style="flex:1;min-width:200px">
        <select id="wtK" style="max-width:200px"><option value="all">Tutti</option><option value="program" ${kind === 'program' ? 'selected' : ''}>Programmi</option><option value="workout" ${kind === 'workout' ? 'selected' : ''}>Workout</option></select></div>
      <div class="cpRow"><button class="btn" data-w="from">+ Salva la scheda di un cliente come modello</button></div>
      ${folders.map(f => `<h2 style="font-size:16px;margin:14px 0 6px">${f ? '📁 ' + esc(f) : 'Senza cartella'}</h2><div class="cpL">${list.filter(t => (t.folder || '') === f).map(t => `<div class="cpI" style="flex-wrap:wrap"><div class="g"><b>${esc(t.name)}</b><small>${desc(t)}</small></div><div class="ac">
        <button class="btn" data-w="use:${t.id}">Assegna</button><button class="chip" data-w="see:${t.id}">${open === t.id ? 'Chiudi' : 'Vedi'}</button><button class="chip" data-w="del:${t.id}">Elimina</button></div>
        ${open === t.id ? `<div style="flex-basis:100%">${detail(t)}</div>` : ''}</div>`).join('')}</div>`).join('') || `<p class="note">${T.length ? 'Nessun modello trovato.' : 'Nessun modello di allenamento ancora.'}</p>`}`;
    const q = box.querySelector('#wtQ'); let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { qy = q.value; draw(box, api).then(() => { const n = box.querySelector('#wtQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 250); };
    box.querySelector('#wtK').onchange = e => { kind = e.target.value; draw(box, api); };
    box.onclick = async e => {
      const b = e.target.closest('[data-w]'); if (!b) return; const [a, x] = b.dataset.w.split(':'); const t = T.find(z => z.id === +x);
      if (a === 'see') { open = open === t.id ? null : t.id; return draw(box, api); }
      if (a === 'del') { if (!confirm('Eliminare il modello? Le schede già assegnate restano.')) return; const r = await dc().sb.from('workout_templates').delete().eq('id', t.id); if (r.error) return toast(r.error.message); return draw(box, api); }
      if (a === 'use') return assign(t, api);
      if (a === 'from') return fromClient(box, api);
    };
  }

  function assign(t, api) {
    const { sb, me } = dc();
    api.pickClients('Assegna «' + t.name + '»', async (ids, chat) => {
      const start = nextMonday(); const d = t.data || {};
      const ws = t.kind === 'program' ? (d.workouts || []).map(w => ({ name: t.name + ' · ' + w.name, items: w.items || [], weeks: d.weeks || 1, note: d.note || '' })) : [{ name: t.name, items: d.items || [], weeks: 1, note: '' }];
      for (const id of ids) {
        const rows = ws.map((w, k) => ({ pro_id: me.id, client_id: id, name: w.name.slice(0, 200), note: w.note, items: w.items, weeks: Math.max(1, w.weeks | 0), start_date: start, pos: k }));
        const r = await sb.from('workouts').insert(rows); if (r.error) throw r.error;
        if (chat && api.sendMsg) await api.sendMsg(id, `Ti ho preparato ${rows.length === 1 ? 'una nuova scheda' : rows.length + ' nuove schede'} (${t.name}): le trovi in Allenamento.`);
      }
      toast(`Assegnato a ${ids.length} ${ids.length === 1 ? 'cliente' : 'clienti'}`);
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
