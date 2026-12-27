/* Archivio clienti del professionista (tabella client_records): attuali, in attenzione, a rischio ed ex clienti,
   con il dossier completo (percorso, consulenze, problemi, pagamenti, rinnovo). Ogni coach vede solo il suo. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const dc = () => window.DC || {};
  const isPro = () => dc().prof && dc().prof.role === 'pro';
  const DAY = 864e5, today = () => new Date(new Date().toISOString().slice(0, 10));
  const fd = d => d ? new Date(d).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
  const eur = v => v == null || v === '' ? '—' : Number(v).toLocaleString('it-IT', { maximumFractionDigits: 0 }) + ' €';
  const ST = { attivo: ['On track', '#1b8a4b'], attenzione: ['Attenzione', '#c98a00'], rischio: ['Rischio drop', '#c62828'], ex: ['Ex cliente', '#6b7280'] };
  const stOf = r => r._end ? ['Terminato', '#6b7280'] : ST[r.status] || ST.attivo;
  let R = null, err = '', F = 'attivi', Q = '', S = 'fine', openId = null, tab = 'pan';

  document.head.insertAdjacentHTML('beforeend', `<style>
  #v-archivio .arK{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:12px 0}
  #v-archivio .arK button{border:1px solid var(--ice,#e7f1fd);background:#fff;border-radius:14px;padding:12px;text-align:left;cursor:pointer;color:inherit}
  #v-archivio .arK button.on{outline:2px solid var(--blu,#1572e8)}
  #v-archivio .arK b{display:block;font-size:24px}#v-archivio .arK small{color:var(--tx-mut,#5b6472)}
  #v-archivio .arL{display:grid;gap:8px}
  #v-archivio .arI{display:flex;gap:12px;align-items:center;border:1px solid #e3e8ef;border-radius:14px;padding:12px;background:#fff;cursor:pointer;text-align:left;width:100%;color:inherit;font:inherit}
  #v-archivio .arD{width:12px;height:12px;border-radius:50%;flex:none}
  #v-archivio .arI .g{flex:1;min-width:0}#v-archivio .arI small{display:block;color:var(--tx-mut,#5b6472);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #v-archivio .arT{font-size:12px;border-radius:99px;padding:3px 9px;color:var(--tx-onacc,#fff);white-space:nowrap}
  .arO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:90;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:16px}
  .arO .bx{background:var(--bg);color:var(--ink);border-radius:18px;max-width:860px;width:100%;padding:18px;margin:auto 0}
  .arO .arTb{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.arO .arTb button{border:0;background:#e7f1fd;border-radius:99px;padding:8px 12px;min-height:40px;cursor:pointer;font-weight:600}
  .arO .arTb button.on{background:#1572e8;color:var(--tx-onacc,#fff)}.arO h3{margin:14px 0 6px;font-size:16px}.arO ul{margin:4px 0;padding-left:18px}.arO li{margin:3px 0}
  .arO .arKv{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}.arO .arKv div{background:#f5f8fc;border-radius:10px;padding:8px}.arO .arKv small{display:block;color:var(--tx-mut,#5b6472)}
  .arO table{border-collapse:collapse;width:100%;font-size:14px}.arO td,.arO th{border-bottom:1px solid #e3e8ef;padding:6px;text-align:left;vertical-align:top}
  .arO .arEd{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}.arO .arEd label{font-size:13px;color:var(--tx-mut,#5b6472)}
  </style>`);

  // sezione e voce di menu (Clienti > Archivio clienti)
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 9v10a1 1 0 001 1h12a1 1 0 001-1V9M10 13h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function mount() {
    const main = document.querySelector('main') || (document.querySelector('.view') || {}).parentNode; if (!main) return;
    if (!$('v-archivio')) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-archivio"><div id="arBox"><h1>Archivio clienti</h1><p class="sub">Entra come professionista per usare questa sezione.</p></div></section>');
    [$('side'), $('tabs')].forEach(nav => { if (!nav || nav.querySelector('a[data-k="archivio"]')) return; const a = document.createElement('a'); a.href = '#archivio'; a.dataset.k = 'archivio'; a.innerHTML = ICON + 'Archivio clienti'; a.hidden = !isPro(); const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a); });
  }
  function route() {
    document.querySelectorAll('a[data-k="archivio"]').forEach(a => a.hidden = !isPro());
    if (location.hash !== '#archivio') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-archivio'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'archivio'));
    draw();
  }

  async function load() {
    const { sb, me } = dc(); const r = await sb.from('client_records').select('*').eq('pro_id', me.id).order('name').limit(2000);
    err = r.error ? r.error.message : ''; R = r.data || [];
    // clienti con l'abbonamento su «Terminato» (Davide 26/12): stanno tra gli ex anche se la loro scheda d'archivio dice altro o non esiste. Nessun dato viene cambiato
    try {
      const [s, p] = await Promise.all([sb.from('client_subs').select('client_id,status').eq('pro_id', me.id), sb.from('profiles').select('id,name').eq('pro_id', me.id)]);
      const by = {}; (s.data || []).forEach(x => (by[x.client_id] = by[x.client_id] || []).push(x.status));
      const nn = n => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
      Object.keys(by).filter(id => by[id].every(x => x === 'ended')).forEach(id => {
        const c = (p.data || []).find(x => x.id === id); if (!c) return;
        const same = R.filter(x => !x.client_id && nn(x.name) === nn(c.name)), rec = R.find(x => x.client_id === id) || (same.length === 1 ? same[0] : null);
        if (rec) { rec._end = true; rec._cid = id; } else R.push({ id: 'c:' + id, name: c.name || 'Senza nome', status: 'ex', client_id: id, dossier: {}, links: {}, _end: true, _only: true });
      });
      R.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    } catch (e) {}
  }
  const dEnd = r => r.end_date ? Math.round((new Date(r.end_date) - today()) / DAY) : null;
  const isEx = r => r._end || r.status === 'ex';
  const FIL = {
    attivi: ['Attivi', r => !isEx(r)],
    rischio: ['Rischio drop', r => !r._end && r.status === 'rischio'],
    attenzione: ['Attenzione', r => !r._end && r.status === 'attenzione'],
    scadenza: ['Fine entro 60 gg', r => !isEx(r) && dEnd(r) != null && dEnd(r) <= 60],
    call: ['Call nei prossimi 7 gg', r => !r._end && r.next_call && new Date(r.next_call) - today() >= 0 && new Date(r.next_call) - today() < 8 * DAY],
    rinnovo: ['Rinnovo probabile', r => !isEx(r) && /alta/i.test(r.renew_prob || '')],
    ex: ['Ex clienti', isEx],
    tutti: ['Tutti', () => true]
  };
  const SORT = { fine: ['Fine percorso', (a, b) => (a.end_date || '9999').localeCompare(b.end_date || '9999')], nome: ['Nome', (a, b) => a.name.localeCompare(b.name)], ltv: ['Valore (LTV)', (a, b) => (+b.ltv || 0) - (+a.ltv || 0)], call: ['Prossima call', (a, b) => (a.next_call || '9999').localeCompare(b.next_call || '9999')] };

  async function draw() {
    const box = $('arBox'); if (!box) return;
    if (!dc().me) return; if (!isPro()) { box.innerHTML = '<h1>Archivio clienti</h1><p class="sub">Questa sezione è per i professionisti.</p>'; return; }
    if (R === null) { box.innerHTML = '<h1>Archivio clienti</h1><p class="note">Carico…</p>'; await load(); }
    if (err) { box.innerHTML = `<h1>Archivio clienti</h1><p class="note" style="color:var(--tx-err,#c62828)">Archivio non ancora attivo (manca l'aggiornamento del database step 17b). ${esc(err)}</p>`; return; }
    let L = R.filter(FIL[F][1]);
    if (Q.trim()) L = window.SMART ? SMART.filter(L, Q, r => [r.name, r.email, r.percorso, r.semaforo, r.sintesi, (r.dossier.categoria || []).join(' ')].join(' '), r => r.name) : L.filter(r => r.name.toLowerCase().includes(Q.toLowerCase()));
    else L.sort(SORT[S][1]);
    const cnt = k => R.filter(FIL[k][1]).length;
    box.innerHTML = `<h1>Archivio clienti</h1><p class="sub">Tutti i tuoi clienti, attuali ed ex, con il loro dossier: percorso, consulenze, problemi, pagamenti e rinnovo.</p>
      <div class="arK">${['attivi', 'rischio', 'attenzione', 'scadenza', 'call', 'ex'].map(k => `<button type="button" data-f="${k}" class="${F === k ? 'on' : ''}"><b>${cnt(k)}</b><small>${FIL[k][0]}</small></button>`).join('')}</div>
      <div class="cpRow" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <input id="arQ" type="search" placeholder="Cerca per nome, email, percorso, tipologia" value="${esc(Q)}" style="flex:1;min-width:200px">
        <select id="arF">${Object.entries(FIL).map(([k, v]) => `<option value="${k}" ${F === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
        <select id="arS">${Object.entries(SORT).map(([k, v]) => `<option value="${k}" ${S === k ? 'selected' : ''}>Ordina: ${v[0]}</option>`).join('')}</select>
        <button class="btn" id="arNew">+ Aggiungi</button><button class="chip" id="arLtv">Classifica valore</button></div>
      <div class="arL">${L.map(r => { const st = stOf(r), de = dEnd(r); return `<button type="button" class="arI" data-r="${r.id}"><span class="arD" style="background:${st[1]}"></span><span class="g"><b>${esc(r.name)}</b><small>${esc([r.percorso, r.durata, isEx(r) ? (r._end ? 'abbonamento terminato' : r.end_date ? 'concluso ' + fd(r.end_date) : '') : de != null ? (de < 0 ? 'scaduto da ' + -de + ' gg' : 'fine tra ' + de + ' gg') : '', r.next_call ? 'call ' + fd(r.next_call) : ''].filter(Boolean).join(' · '))}</small><small>${esc(r.sintesi || '')}</small></span><span class="arT" style="background:${st[1]}">${st[0]}</span></button>`; }).join('') || '<p class="note">Nessun cliente in questo elenco.</p>'}</div>`;
    const q = $('arQ'); let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { Q = q.value; draw().then(() => { const n = $('arQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 250); };
    $('arF').onchange = e => { F = e.target.value; draw(); }; $('arS').onchange = e => { S = e.target.value; draw(); };
    $('arNew').onclick = () => edit(null); $('arLtv').onclick = ltv;
    box.onclick = e => { const f = e.target.closest('[data-f]'); if (f) { F = f.dataset.f; return draw(); } const r = e.target.closest('[data-r]'); if (r) { if (r.dataset.r.startsWith('c:')) { const id = r.dataset.r.slice(2); if (window.COACHAPP && COACHAPP.open) COACHAPP.open(id); return; } openId = +r.dataset.r; tab = 'pan'; card(); } };
  }

  const li = a => (a || []).length ? `<ul>${a.map(x => `<li>${esc(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>` : '<p class="note">Niente da segnalare.</p>';
  const TABS = { pan: 'Panoramica', all: 'Allenamento', ali: 'Alimentazione e integrazione', psi: 'Approccio', con: 'Consulenze', pro: 'Problemi e azioni', pag: 'Pagamenti', rin: 'Rinnovo', not: 'Note' };
  function body(r) {
    const d = r.dossier || {};
    if (tab === 'app') return r.client_id ? '<div id="arPl"><p class="note">Carico…</p></div>' : '<p class="note">Non ha un account nell\'app: lo storico importato è nelle schede Allenamento e Alimentazione.</p>';
    if (tab === 'pan') return `<div class="arKv">${[['Stato', stOf(r)[0] + (r.semaforo ? ' · ' + r.semaforo : '')], ['Percorso', [r.percorso, r.durata].filter(Boolean).join(' · ')], ['Inizio', fd(r.start_date)], ['Fine', fd(r.end_date)], ['Ultimo check', fd(r.last_check)], ['Prossima call', r.next_call ? new Date(r.next_call).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' }) : '—'], ['Email', r.email || '—'], ['Telefono', r.phone || '—'], ['Fonte', r.fonte || '—'], ['Valore (LTV)', d.ltv || eur(r.ltv)], ['Età', d.eta || '—'], ['Tipologia', (d.categoria || []).join(', ') || '—']].map(([k, v]) => `<div><small>${k}</small>${esc(v)}</div>`).join('')}</div>
      ${r.sintesi ? `<h3>Sintesi</h3><p>${esc(r.sintesi)}</p>` : ''}${(d.punti || []).length ? `<h3>Punti chiave</h3>${li(d.punti)}` : ''}${(d.rischi || []).length ? `<h3>Rischi</h3>${li(d.rischi)}` : ''}
      <h3>Collegamenti</h3><p>${r.client_id ? `<button class="btn" data-x="app">Apri nella scheda cliente</button> ` : '<span class="note">Non ha un account nell\'app. </span>'}${Object.entries(r.links || {}).filter(([, v]) => v).map(([k, v]) => `<a class="chip" href="${esc(v)}" target="_blank" rel="noopener">${esc({ notion: 'Notion', coachplus: 'Coach Plus', squadd: 'Squad' }[k] || k)}</a>`).join(' ')}</p>`;
    if (tab === 'all') { const a = d.allen || {}; return (a.attuale ? `<h3>Programma attuale</h3><p><b>${esc(a.attuale.nome)}</b><br>${fd(a.attuale.dal)} → ${fd(a.attuale.al)} · ${esc(a.attuale.fatti)}/${esc(a.attuale.tot)} sedute · ${esc(a.attuale.stato || '')}</p>` : '') + ((a.storico || []).length ? `<h3>Storico</h3><table><tr><th>Programma</th><th>Periodo</th><th>Sedute</th></tr>${a.storico.map(s => `<tr><td>${esc(s.nome)}</td><td>${fd(s.dal)} → ${fd(s.al)}</td><td>${esc(s.fatti)}/${esc(s.tot)}</td></tr>`).join('')}</table>` : '') + (d.allineamento ? `<p class="note">Allineamento: ${esc(d.allineamento)}</p>` : '') || '<p class="note">Nessun dato di allenamento nel dossier.</p>'; }
    if (tab === 'ali') return ((d.alim || []).length ? `<h3>Piani alimentari</h3><table><tr><th>Piano</th><th>Dal</th><th>Kcal</th><th>P/C/G</th></tr>${d.alim.map(p => `<tr><td>${esc(p.titolo)}</td><td>${fd(p.dal)}</td><td>${esc(p.kcal)}</td><td>${esc(p.p)}/${esc(p.c)}/${esc(p.g)}</td></tr>`).join('')}</table>` : '') + (d.integ ? `<h3>Integrazione${d.integ.dal ? ' dal ' + fd(d.integ.dal) : ''}</h3>${li(d.integ.items)}` : '') + ((d.metriche || []).length ? `<h3>Misure</h3><table>${d.metriche.map(m => `<tr><td>${esc(m.n)}</td><td>${esc(m.v)}${m.prev ? ' (prima ' + esc(m.prev) + ')' : ''}</td><td>${fd(m.data)}</td></tr>`).join('')}</table>` : '') || '<p class="note">Nessun dato nel dossier.</p>';
    if (tab === 'psi') { const p = d.psico || {}; return `<h3>Profilo</h3><p>${esc(p.profilo || '—')}</p><h3>Approccio consigliato</h3><p>${esc(p.approccio || '—')}</p>`; }
    if (tab === 'con') return (d.consulenze || []).map(c => `<h3>${fd(c.data)} · ${esc(c.tipo || '')}</h3>${(c.emerso || []).length ? '<b>Emerso</b>' + li(c.emerso) : ''}${(c.decisioni || []).length ? '<b>Decisioni</b>' + li(c.decisioni) : ''}${(c.compiti || []).length ? '<b>Compiti</b>' + li(c.compiti) : ''}${c.programmi ? `<p class="note">Programmi: ${esc(c.programmi)}</p>` : ''}`).join('') || '<p class="note">Nessuna consulenza registrata.</p>';
    if (tab === 'pro') return (d.problemi || []).length ? `<table><tr><th>Problema</th><th>Soluzione</th><th>Azione</th><th>Stato</th></tr>${d.problemi.map(p => `<tr><td>${esc(p.p)}</td><td>${esc(p.s)}</td><td>${esc(p.a)}</td><td>${esc(p.stato)}</td></tr>`).join('')}</table>` : '<p class="note">Nessun problema aperto.</p>';
    if (tab === 'pag') return ((d.pagamenti || []).length ? `<table><tr><th>Data</th><th>Tipo</th><th>Percorso</th><th>Durata</th><th>Valore</th><th>Incassato</th></tr>${d.pagamenti.map(p => `<tr><td>${esc(p.data)}</td><td>${esc(p.tipo)}</td><td>${esc(p.percorso)}</td><td>${esc(p.durata)}</td><td>${esc(p.valore)}</td><td>${esc(p.incassato)}</td></tr>`).join('')}</table>` : '<p class="note">Nessun pagamento registrato.</p>') + (d.residuo ? `<p class="note">Residuo: ${esc(d.residuo)}</p>` : '') + `<p><b>Valore totale (LTV):</b> ${esc(d.ltv || eur(r.ltv))}</p>`;
    if (tab === 'rin') { const n = d.rinnovo || {}; return `<div class="arKv"><div><small>Probabilità</small>${esc(n.prob || r.renew_prob || '—')}</div><div><small>Fase in Squad</small>${esc(n.squadd || '—')}</div></div><h3>Perché</h3><p>${esc(n.motivo || '—')}</p><h3>Leve</h3>${li(n.leve)}`; }
    return `${(d.mancanti || []).length ? `<h3>Dati mancanti</h3>${li(d.mancanti)}` : ''}${(d.feedback || []).length ? `<h3>Feedback</h3>${li(d.feedback)}` : ''}<h3>Le tue note</h3><textarea id="arNote" rows="6" style="width:100%">${esc(d.noteDavide || d.note || '')}</textarea><div class="caA"><button class="btn" data-x="note">Salva note</button></div>`;
  }
  function card() {
    const r = R.find(x => x.id === openId); if (!r) return; document.querySelectorAll('.arO').forEach(x => x.remove());
    const st = stOf(r); const o = document.createElement('div'); o.className = 'arO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="${esc(r.name)}"><div style="display:flex;gap:10px;align-items:center"><span class="arD" style="width:14px;height:14px;border-radius:50%;background:${st[1]}"></span><h2 style="margin:0;flex:1">${esc(r.name)}</h2><button class="chip" data-x="edit">Modifica</button><button class="chip" data-x="close">Chiudi</button></div>
      <div class="arTb">${Object.entries(r.client_id && window.PLANS ? Object.assign({ app: 'Piani e storico' }, TABS) : TABS).map(([k, v]) => `<button type="button" data-t="${k}" class="${tab === k ? 'on' : ''}">${v}</button>`).join('')}</div><div>${body(r)}</div></div>`;
    document.body.appendChild(o);
    if (tab === 'app' && r.client_id && window.PLANS) PLANS.panel(o.querySelector('#arPl'), r.client_id);
    o.onclick = async e => {
      if (e.target === o) return o.remove(); const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; return card(); }
      const x = e.target.closest('[data-x]'); if (!x) return; const a = x.dataset.x;
      if (a === 'close') return o.remove();
      if (a === 'edit') { o.remove(); return edit(r); }
      if (a === 'app') { o.remove(); if (window.COACHAPP && COACHAPP.open) COACHAPP.open(r.client_id); else location.hash = '#clienti'; }
      if (a === 'note') { const dossier = Object.assign({}, r.dossier, { noteDavide: $('arNote').value }); const q = await dc().sb.from('client_records').update({ dossier, updated_at: new Date().toISOString() }).eq('id', r.id); if (q.error) return toast('Non salvato: ' + q.error.message); r.dossier = dossier; toast('Note salvate'); }
    };
  }
  function edit(r) {
    const n = !r; r = r || { name: '', status: 'attivo', dossier: {}, links: {} };
    const o = document.createElement('div'); o.className = 'arO';
    const inp = (k, l, t = 'text', v = r[k]) => `<label>${l}<input data-e="${k}" type="${t}" value="${esc(v == null ? '' : t === 'datetime-local' ? String(v).slice(0, 16) : v)}"></label>`;
    o.innerHTML = `<div class="bx"><h2 style="margin-top:0">${n ? 'Nuovo cliente in archivio' : 'Modifica ' + esc(r.name)}</h2><div class="arEd">
      ${inp('name', 'Nome e cognome')}${inp('email', 'Email', 'email')}${inp('phone', 'Telefono', 'tel')}
      <label>Stato<select data-e="status">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${r.status === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>
      ${inp('percorso', 'Percorso (es. Élite, Advance, Base)')}${inp('durata', 'Durata')}${inp('start_date', 'Inizio', 'date')}${inp('end_date', 'Fine', 'date')}
      ${inp('next_call', 'Prossima call', 'datetime-local')}${inp('last_check', 'Ultimo check', 'date')}${inp('fonte', 'Fonte')}${inp('ltv', 'Valore totale (€)', 'number')}
      <label>Probabilità di rinnovo<select data-e="renew_prob">${['', 'Alta', 'Media', 'Bassa'].map(v => `<option ${r.renew_prob === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      <label style="display:block;margin-top:8px;font-size:13px;color:var(--tx-mut,#5b6472)">Sintesi<textarea data-e="sintesi" rows="3" style="width:100%">${esc(r.sintesi || '')}</textarea></label>
      <div class="caA" style="margin-top:10px">${n ? '' : '<button class="chip" data-x="del" style="color:var(--tx-err,#c62828)">Elimina</button>'}<span style="flex:1"></span><button class="btn ghost" data-x="no">Annulla</button><button class="btn" data-x="ok">Salva</button></div></div>`;
    document.body.appendChild(o);
    o.onclick = async e => {
      if (e.target === o || (e.target.dataset && e.target.dataset.x === 'no')) return o.remove(); const a = e.target.dataset && e.target.dataset.x; if (!a) return;
      const { sb, me } = dc();
      if (a === 'del') { if (!confirm('Eliminare ' + r.name + ' dall\'archivio? Il suo account nell\'app resta.')) return; const q = await sb.from('client_records').delete().eq('id', r.id); if (q.error) return toast(q.error.message); o.remove(); R = null; openId = null; return draw(); }
      const row = {}; o.querySelectorAll('[data-e]').forEach(x => { row[x.dataset.e] = x.value.trim() === '' ? null : x.value.trim(); });
      if (!row.name) return toast('Scrivi il nome'); row.status = row.status || 'attivo'; if (row.next_call) row.next_call = new Date(row.next_call).toISOString(); row.updated_at = new Date().toISOString();
      const q = n ? await sb.from('client_records').insert(Object.assign(row, { pro_id: me.id, rkey: 'm-' + Date.now().toString(36) })) : await sb.from('client_records').update(row).eq('id', r.id);
      if (q.error) return toast('Non salvato: ' + q.error.message); o.remove(); toast('Salvato'); R = null; draw();
    };
  }
  function ltv() {
    const L = R.filter(r => +r.ltv > 0).sort((a, b) => +b.ltv - +a.ltv); const tot = L.reduce((s, r) => s + +r.ltv, 0);
    const o = document.createElement('div'); o.className = 'arO';
    o.innerHTML = `<div class="bx"><div style="display:flex;align-items:center"><h2 style="margin:0;flex:1">Classifica per valore</h2><button class="chip" data-x="c">Chiudi</button></div>
      <p class="note">Totale: ${eur(tot)} su ${L.length} clienti · media ${eur(L.length ? tot / L.length : 0)}</p>
      <table><tr><th>#</th><th>Cliente</th><th>Stato</th><th>Valore</th></tr>${L.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${(ST[r.status] || ST.attivo)[0]}</td><td>${eur(r.ltv)}</td></tr>`).join('')}</table></div>`;
    document.body.appendChild(o); o.onclick = e => { if (e.target === o || e.target.dataset.x === 'c') o.remove(); };
  }

  addEventListener('dc-csub', () => { R = null; if (location.hash === '#archivio') draw(); });
  mount(); addEventListener('hashchange', route); addEventListener('dc-auth', () => { R = null; mount(); route(); }); route();
  window.ARCHIVIO = { reload: () => { R = null; draw(); } };
})();
