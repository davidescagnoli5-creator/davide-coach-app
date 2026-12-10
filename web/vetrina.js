/* Vetrina pubblica del coach (step 21). Sezione "Vetrina" nel menu coach (gruppo Comunicazione):
   indirizzo /c/<nome>, foto, presentazione, servizi e prezzi, risultati dei clienti, recensioni, contatti, modulo "richiedi informazioni".
   Le richieste arrivano in showcase_leads e si leggono qui. La pagina pubblica è c.html. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const slugify = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const main = document.querySelector('main') || document.querySelector('.view')?.parentNode;
  if (!main) return;
  main.insertAdjacentHTML('beforeend', '<section class="view" id="v-vetrina"><div id="vtBox"><h1>Vetrina</h1><p class="sub">Entra come professionista per costruire la tua vetrina.</p></div></section>');
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  [$('side'), $('tabs')].forEach(nav => { if (!nav || nav.querySelector('a[data-k="vetrina"]')) return; const a = document.createElement('a'); a.href = '#vetrina'; a.dataset.k = 'vetrina'; a.innerHTML = ICON + 'Vetrina'; a.hidden = true; const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a); });
  document.head.insertAdjacentHTML('beforeend', `<style>
#vtBox{display:grid;gap:14px}#vtBox h2{font-size:18px;margin:0}
.vtG{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}@media(max-width:900px){.vtG{grid-template-columns:1fr}}
.vtC{border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);display:grid;gap:10px}
.vtC label{display:grid;gap:4px;font-size:13.5px;font-weight:600;color:var(--mut)}
.vtC :is(input:not([type=checkbox]):not([type=file]):not([type=color]),textarea,select){border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font-size:16px;min-height:44px;width:100%;box-sizing:border-box;background:var(--bg);color:var(--ink,inherit);font-weight:400}
.vtC textarea{min-height:96px;resize:vertical;font-family:inherit}
.vtRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.vtRow>*{flex:1 1 160px}
.vtIt{border:1px solid var(--line);border-radius:12px;padding:10px;display:grid;gap:8px;position:relative}.vtIt .x{position:absolute;top:6px;right:6px;border:0;background:none;font-size:20px;cursor:pointer;color:var(--mut)}
.vtPh{display:flex;gap:10px;align-items:center}.vtPh img{width:72px;height:72px;object-fit:cover;border-radius:14px;background:var(--ice)}.vtPh.cv img{width:140px;height:72px}
.vtSt{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--ice);border-radius:14px;padding:12px 14px}.vtSt b{flex:1 1 220px}.vtSt a{font-weight:700;word-break:break-all}
.vtSw{display:flex;gap:8px;align-items:center;font-weight:700}.vtSw input{width:22px;height:22px}
.vtL{display:grid;gap:8px}.vtLe{border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:4px}.vtLe.new{border-color:var(--blu);background:var(--ice)}.vtLe small{color:var(--mut)}
.vtLe .vtRow>*{flex:0 0 auto}
iframe.vtPv{width:100%;height:760px;border:1px solid var(--line);border-radius:16px;background:#fff}
</style>`);
  let S = null, LEADS = [], dirty = false, tmr = null;
  let ACCT = { type: 'singolo', company: { name: '', logo: '', desc: '', site: '' }, team: [], stats: null };
  const DEF = () => ({ title: '', tagline: '', bio: '', photo: '', cover: '', color: '#0b5cff', services: [], results: [], reviews: [], links: {}, cta: 'Inizia il percorso', leads: true, method: '' });
  async function load() {
    const { sb, me, prof } = dc();
    const [r, l] = await Promise.all([sb.from('showcase').select('*').eq('pro_id', me.id).maybeSingle(), sb.from('showcase_leads').select('*').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(200)]);
    if (r.error) throw r.error; LEADS = l.data || [];
    S = r.data || { pro_id: me.id, slug: slugify(prof.name) || null, published: false, data: DEF(), views: 0 };
    S.data = Object.assign(DEF(), S.data || {}); S.data.links = S.data.links || {};
    // tipo account (singolo/azienda), team e statistiche: se l'SQL enterprise non è ancora attivo si resta in singolo
    try {
      const mp = await sb.rpc('my_plan');
      if (mp.data) { ACCT.type = mp.data.account_type || 'singolo'; ACCT.company = Object.assign({ name: '', logo: '', desc: '', site: '' }, mp.data.company || {}); }
      if (ACCT.type === 'enterprise') {
        const [tl, st] = await Promise.all([sb.rpc('team_list'), sb.rpc('showcase_stats')]);
        ACCT.team = tl.data || []; ACCT.stats = st.data || null;
      }
    } catch (e) {}
  }
  const pubUrl = () => S.slug ? `${location.origin}/c/${S.slug}` : '';
  async function save(quiet) {
    const { sb } = dc(); clearTimeout(tmr);
    if (S.slug && !/^[a-z0-9][a-z0-9-]{2,39}$/.test(S.slug)) { toast('Indirizzo: almeno 3 caratteri, solo lettere minuscole, numeri e trattini'); return false; }
    const r = await sb.from('showcase').upsert({ pro_id: S.pro_id, slug: S.slug || null, published: S.published && !!S.slug, data: S.data, updated_at: new Date().toISOString() }).select().single();
    if (r.error) { toast(/duplicate|unique/i.test(r.error.message) ? 'Questo indirizzo è già usato da un altro coach: scegline un altro' : 'Non salvato: ' + (window.ERRIT ? ERRIT(r.error) : r.error.message)); return false; }
    S = Object.assign(S, { views: r.data.views }); dirty = false; if (!quiet) toast(S.published ? 'Salvato e pubblicato' : 'Salvato'); postPreview(); return true;
  }
  const later = () => { dirty = true; clearTimeout(tmr); tmr = setTimeout(() => save(true), 1500); clearTimeout(pvTmr); pvTmr = setTimeout(postPreview, 250); };
  let pvTmr = null;
  const postPreview = () => { const pv = $('vtPv'); if (!pv || !pv.contentWindow || !S) return;
    const team = ACCT.type === 'enterprise' ? [{ name: (dc().prof || {}).name || '', role: 'Titolare', owner: true, photo: S.data.photo, slug: S.slug, specs: [], stars: null },
      ...ACCT.team.filter(t => t.status === 'active' && t.show_in_showcase !== false).map(t => ({ name: t.name, role: t.role_label || 'Professionista', owner: false, photo: t.photo || '', slug: t.slug || null, specs: [], stars: t.stars || null }))] : [];
    try { pv.contentWindow.postMessage({ type: 'vt-preview', data: JSON.parse(JSON.stringify(S.data)), name: (dc().prof || {}).name || '', code: (dc().prof || {}).code || '', account_type: ACCT.type, company: JSON.parse(JSON.stringify(ACCT.company)), team, stars: (ACCT.stats && ACCT.stats.stars) || null }, location.origin); } catch (e) {} };
  addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.type === 'vt-preview-ready') postPreview(); });
  async function upload(file, kind) {
    const { sb, me } = dc(); const blob = await shrink(file, kind === 'cover' ? 1800 : 1200); const path = `${me.id}/${kind}-${Date.now()}.jpg`;
    const r = await sb.storage.from('showcase').upload(path, blob, { contentType: 'image/jpeg', upsert: true }); if (r.error) throw r.error;
    return sb.storage.from('showcase').getPublicUrl(path).data.publicUrl;
  }
  function shrink(f, max) { return new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : ko(new Error('immagine non valida')), 'image/jpeg', .86); }; im.onerror = () => ko(new Error('immagine non valida')); im.src = URL.createObjectURL(f); }); }
  const LINKS = [['ig', 'Instagram (nome utente o link)'], ['wa', 'WhatsApp (numero con prefisso, es. 393401234567)'], ['email', 'Email'], ['site', 'Sito'], ['yt', 'YouTube'], ['tt', 'TikTok']];
  function draw() {
    const box = $('vtBox'), D = S.data, nNew = LEADS.filter(l => !l.seen).length;
    const ENT = ACCT.type === 'enterprise'; const CO = ACCT.company; const ST = ACCT.stats || {};
    const memberName = id => { const m = (ST.team || []).find(t => t.id === id) || ACCT.team.find(t => (t.member_id || t.id) === id); return m ? m.name : ''; };
    const entCards = ENT ? `<div class="vtC"><h2>Vetrina aziendale</h2>
        <p class="note" style="margin:0">Account <b>Azienda</b>: la pagina pubblica presenta l'azienda, i servizi e il team. Il tipo di account e i costi li cambi da <a href="#abbonamento">Abbonamento</a>.</p>
        <div class="vtRow"><div class="vtPh"><img src="${esc(CO.logo || '')}" alt="" ${CO.logo ? '' : 'style="visibility:hidden"'}><label>Logo azienda<input type="file" accept="image/*" data-co="logo"></label></div></div>
        <label>Nome azienda<input data-co="name" value="${esc(CO.name)}" maxlength="80"></label>
        <label>Descrizione azienda<textarea data-co="desc" maxlength="2000" placeholder="Chi siete, cosa fate, per chi">${esc(CO.desc)}</textarea></label>
        <label>Sito o contatto<input data-co="site" value="${esc(CO.site)}" maxlength="200" placeholder="es. studioforma.it"></label>
        <button type="button" class="btn" data-a="cosave">Salva dati azienda</button></div>
      <div class="vtC"><h2>Il team nella vetrina</h2>
        <p class="note" style="margin:0">I collaboratori attivi compaiono con la loro scheda; chi ha pubblicato la sua vetrina personale è raggiungibile da qui. Gestisci inviti e ruoli da <a href="#collaboratori">Collaboratori</a>.</p>
        ${ACCT.team.filter(t => t.status === 'active').map(t => `<div class="vtIt"><div class="vtRow"><b style="flex:1 1 160px">${esc(t.name)}${t.role_label ? ' · ' + esc(t.role_label) : ''}</b><label class="vtSw" style="font-weight:600;color:inherit"><input type="checkbox" data-sh="${esc(t.id)}" ${t.show_in_showcase === false ? '' : 'checked'}> Mostra nella vetrina</label></div></div>`).join('') || '<p class="note" style="margin:0">Nessun collaboratore attivo: invita il primo da Collaboratori.</p>'}</div>
      <div class="vtC"><h2>Statistiche vetrina</h2>
        <p style="margin:0"><b>${ST.views || 0}</b> visite · <b>${ST.leads_total || 0}</b> richieste (${ST.leads_new || 0} nuove, ${ST.leads_30d || 0} negli ultimi 30 giorni)</p>
        ${(ST.team || []).length ? `<div>${ST.team.map(t => `<div class="vtRow"><span style="flex:1 1 160px">${esc(t.name)}${t.owner ? ' (titolare)' : ''}</span><span>${t.views || 0} visite · ${t.leads || 0} richieste</span></div>`).join('')}</div>` : ''}</div>`
      : `<div class="vtC"><h2>Statistiche vetrina</h2><p style="margin:0"><b>${S.views || 0}</b> visite · <b>${LEADS.length}</b> richieste (${nNew} nuove)</p>
        <p class="note" style="margin:0">Vetrina personale da professionista singolo. Per presentare un'azienda con il suo team, passa ad account Azienda da <a href="#abbonamento">Abbonamento</a>.</p></div>`;
    box.innerHTML = `<div><h1 style="margin-bottom:4px">La tua vetrina</h1><p class="sub" style="margin:0">Una pagina pubblica, visibile a chiunque abbia il link, anche senza l'app: mettila nella bio di Instagram, su WhatsApp, nei biglietti da visita. Chi la visita può chiederti informazioni e iscriversi con il tuo codice.</p></div>
      <div class="vtSt"><b>${S.published && S.slug ? `Online: <a href="${esc(pubUrl())}" target="_blank" rel="noopener">${esc(pubUrl().replace(/^https?:\/\//, ''))}</a> · ${S.views || 0} visite` : 'Non ancora pubblicata'}</b>
        <label class="vtSw"><input type="checkbox" data-v="published" ${S.published ? 'checked' : ''}> Pubblica</label>
        ${S.published && S.slug ? '<button type="button" class="chip" data-a="copy">Copia link</button><button type="button" class="chip" data-a="share">Condividi</button>' : ''}<button type="button" class="btn" data-a="save">Salva</button></div>
      <div class="vtG"><div style="display:grid;gap:14px">
        ${entCards}
        <div class="vtC"><h2>Indirizzo e intestazione</h2>
          <label>Indirizzo della pagina<div class="vtRow"><span style="flex:0 0 auto;color:var(--mut)">${esc(location.host)}/c/</span><input data-v="slug" value="${esc(S.slug || '')}" placeholder="nome-cognome" autocapitalize="off"></div></label>
          <label>${ENT ? 'Titolo (sotto il nome azienda)' : 'Titolo'}<input data-d="title" value="${esc(D.title)}" placeholder="${ENT ? 'es. Allenamento e nutrizione per professionisti' : esc((dc().prof || {}).name || 'Nome Cognome') + ', coach di ricomposizione corporea'}"></label>
          <label>Frase sotto il titolo<input data-d="tagline" value="${esc(D.tagline)}" placeholder="Perdi grasso senza perdere forza, con un metodo misurabile"></label>
          <div class="vtRow"><div class="vtPh"><img src="${esc(D.photo || '')}" alt="" ${D.photo ? '' : 'style="visibility:hidden"'}><label>Foto profilo<input type="file" accept="image/*" data-up="photo"></label></div>
            <div class="vtPh cv"><img src="${esc(D.cover || '')}" alt="" ${D.cover ? '' : 'style="visibility:hidden"'}><label>Copertina<input type="file" accept="image/*" data-up="cover"></label></div></div>
          <label>Colore principale<input type="color" data-d="color" value="${esc(D.color || '#0b5cff')}" style="width:80px;height:44px;border:0;background:none"></label></div>
        <div class="vtC"><h2>${ENT ? 'Il titolare e come lavorate' : 'Chi sei e come lavori'}</h2>
          <label>${ENT ? 'Presentazione del titolare' : 'Presentazione'}<textarea data-d="bio" placeholder="Chi sei, che esperienza hai, per chi lavori">${esc(D.bio)}</textarea></label>
          <label>Il metodo<textarea data-d="method" placeholder="Come si svolge il percorso: prima visita, test, piano, check-in…">${esc(D.method)}</textarea></label></div>
        <div class="vtC"><h2>${ENT ? 'Servizi aziendali e prezzi' : 'Servizi e prezzi'}</h2>${D.services.map((s, i) => `<div class="vtIt"><button type="button" class="x" data-a="rm:services:${i}" aria-label="Togli">×</button><div class="vtRow"><input data-l="services:${i}:n" value="${esc(s.n)}" placeholder="Nome (es. Percorso 3 mesi)"><input data-l="services:${i}:price" value="${esc(s.price)}" placeholder="Prezzo (es. 290 €)" style="flex:0 1 140px"></div><textarea data-l="services:${i}:d" placeholder="Cosa comprende" style="min-height:60px">${esc(s.d)}</textarea></div>`).join('')}
          <button type="button" class="chip" data-a="add:services">+ Servizio</button></div>
      </div><div style="display:grid;gap:14px">
        <div class="vtC"><h2>Risultati dei clienti</h2><div id="vtAuto"></div><p class="note" style="margin:0">Pubblica solo foto e storie dei clienti che ti hanno dato il consenso scritto.</p>${D.results.map((s, i) => `<div class="vtIt"><button type="button" class="x" data-a="rm:results:${i}" aria-label="Togli">×</button><div class="vtPh cv"><img src="${esc(s.img || '')}" alt="" ${s.img ? '' : 'style="visibility:hidden"'}><label>Foto (anche prima/dopo affiancate)<input type="file" accept="image/*" data-up="results:${i}"></label></div><input data-l="results:${i}:t" value="${esc(s.t)}" placeholder="Es. Marco, −8 kg in 16 settimane mantenendo i carichi"></div>`).join('')}
          <button type="button" class="chip" data-a="add:results">+ Risultato</button></div>
        <div class="vtC"><h2>Recensioni</h2><div id="vtGoo"></div>${D.reviews.map((s, i) => `<div class="vtIt"><button type="button" class="x" data-a="rm:reviews:${i}" aria-label="Togli">×</button><input data-l="reviews:${i}:n" value="${esc(s.n)}" placeholder="Nome"><textarea data-l="reviews:${i}:t" placeholder="Cosa dice" style="min-height:60px">${esc(s.t)}</textarea></div>`).join('')}
          <button type="button" class="chip" data-a="add:reviews">+ Recensione</button></div>
        <div class="vtC"><h2>Contatti</h2>${LINKS.map(([k, l]) => `<label>${l}<input data-k="${k}" value="${esc(D.links[k] || '')}"></label>`).join('')}
          <label>Testo del pulsante principale<input data-d="cta" value="${esc(D.cta)}"></label>
          <label class="vtSw" style="font-weight:600;color:inherit"><input type="checkbox" data-d="leads" ${D.leads !== false ? 'checked' : ''}> Modulo "Richiedi informazioni" (le richieste arrivano qui sotto)</label></div>
        <div class="vtC"><h2>Richieste ricevute${nNew ? ` <span class="cpTag">${nNew} nuove</span>` : ''}</h2><div class="vtL">${LEADS.map(l => `<div class="vtLe ${l.seen ? '' : 'new'}"><b>${esc(l.name)}</b><small>${new Date(l.created_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(l.contact)}${l.assigned_to ? ' · assegnata a ' + esc(memberName(l.assigned_to) || 'un collaboratore') : ENT ? ' · all\'azienda' : ''}</small>${l.msg ? `<div>${esc(l.msg)}</div>` : ''}
          <div class="vtRow">${contactLinks(l)}${ENT ? `<label style="font-size:13px">Assegna a <select data-asg="${l.id}"><option value="">Azienda / titolare</option>${ACCT.team.filter(t => t.status === 'active').map(t => `<option value="${esc(t.member_id || '')}" ${l.assigned_to === t.member_id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>` : ''}${l.seen ? '' : `<button type="button" class="chip" data-a="seen:${l.id}">Segna come letta</button>`}<button type="button" class="chip" data-a="dl:${l.id}">Elimina</button></div></div>`).join('') || '<p class="note" style="margin:0">Nessuna richiesta per ora.</p>'}</div></div>
      </div></div>
      <div class="vtC"><h2>Anteprima</h2><p class="note" style="margin:0">Esattamente come la vedono i clienti: si aggiorna mentre scrivi, anche prima del salvataggio.${S.published && S.slug ? '' : ' La pagina non è ancora pubblica: qui vedi come apparirà quando la pubblichi.'}</p><iframe class="vtPv" id="vtPv" src="${S.slug ? esc(pubUrl()) : '/c.html'}?pv=1" title="Anteprima vetrina"></iframe></div>`;
    const pvEl = $('vtPv'); if (pvEl) pvEl.onload = postPreview;
    document.dispatchEvent(new Event('vt-drawn')); // collegamenti automatici (vetauto.js)
  }
  function contactLinks(l) { const c = l.contact.trim(); if (/@/.test(c)) return `<a class="chip" href="mailto:${esc(c)}">Scrivi email</a>`; const n = c.replace(/[^\d+]/g, ''); if (n.length >= 8) return `<a class="chip" href="https://wa.me/${esc(n.replace(/^\+/, '').replace(/^(3\d{9})$/, '39$1'))}" target="_blank" rel="noopener">WhatsApp</a><a class="chip" href="tel:${esc(n)}">Chiama</a>`; return ''; }
  async function show() {
    if (location.hash !== '#vetrina') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-vetrina'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'vetrina'));
    const box = $('vtBox'); if (!dc().me) return; if (!isPro()) { box.innerHTML = '<h1>Vetrina</h1><p class="sub">Questa sezione è per i professionisti.</p>'; return; }
    if (!box.dataset.ok) box.innerHTML = '<p class="note">Carico…</p>'; else try { draw(); } catch (e) {} try { await load(); if (!(window.SWR && window.SWR.busy(box))) draw(); box.dataset.ok = 1; } catch (e) { box.innerHTML = `<h1>Vetrina</h1><p class="sub">La sezione non si è caricata: ${esc(window.ERRIT ? ERRIT(e) : (e.message || e))}. Riprova tra poco.</p>`; }
  }
  const box = $('vtBox');
  box.addEventListener('input', e => { const t = e.target; if (!S) return;
    if (t.dataset.v === 'slug') { const v = slugify(t.value); S.slug = v || null; return later(); }
    if (t.dataset.d && t.type !== 'checkbox') { S.data[t.dataset.d] = t.value; return later(); }
    if (t.dataset.k) { S.data.links[t.dataset.k] = t.value.trim(); return later(); }
    if (t.dataset.l) { const [arr, i, f] = t.dataset.l.split(':'); S.data[arr][+i][f] = t.value; return later(); }
    if (t.dataset.co) { ACCT.company[t.dataset.co] = t.value; clearTimeout(pvTmr); pvTmr = setTimeout(postPreview, 250); return; } });
  box.addEventListener('change', async e => { const t = e.target; if (!S) return;
    if (t.dataset.co === 'logo' && t.files[0]) { t.disabled = true; try { ACCT.company.logo = await upload(t.files[0], 'company'); const r = await dc().sb.rpc('set_account_type', { p_type: 'enterprise', p_company: ACCT.company }); if (r.error) throw r.error; toast('Logo azienda salvato'); draw(); } catch (er) { toast('Logo non salvato: ' + (window.ERRIT ? ERRIT(er) : (er.message || er))); t.disabled = false; } return; }
    if (t.dataset.sh) { const r = await dc().sb.from('team_members').update({ show_in_showcase: t.checked }).eq('id', t.dataset.sh); if (r.error) { toast(r.error.message); t.checked = !t.checked; return; } const m = ACCT.team.find(x => x.id === t.dataset.sh); if (m) m.show_in_showcase = t.checked; return postPreview(); }
    if (t.dataset.asg) { const r = await dc().sb.rpc('lead_assign', { p_lead: +t.dataset.asg, p_member: t.value || null }); if (r.error) return toast(r.error.message); const l = LEADS.find(x => x.id === +t.dataset.asg); if (l) l.assigned_to = t.value || null; toast('Richiesta assegnata'); return draw(); }
    if (t.dataset.v === 'slug') { t.value = S.slug || ''; return; }
    if (t.dataset.v === 'published') { if (t.checked && !S.slug) { t.checked = false; return toast('Scegli prima l\'indirizzo della pagina'); } S.published = t.checked; if (await save()) draw(); return; }
    if (t.dataset.d === 'leads') { S.data.leads = t.checked; return later(); }
    if (t.dataset.up && t.files[0]) { const k = t.dataset.up; t.disabled = true; try { const u = await upload(t.files[0], k.split(':')[0]); if (k.includes(':')) { const [a, i] = k.split(':'); S.data[a][+i].img = u; } else S.data[k] = u; await save(true); draw(); toast('Foto caricata'); } catch (er) { toast('Foto non caricata: ' + (window.ERRIT ? ERRIT(er) : (er.message || er))); t.disabled = false; } } });
  box.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || !S) return; const [a, x, y] = b.dataset.a.split(':'); const { sb } = dc();
    if (a === 'save') { if (await save()) draw(); return; }
    if (a === 'cosave') { b.disabled = true; const r = await sb.rpc('set_account_type', { p_type: 'enterprise', p_company: ACCT.company }); b.disabled = false; if (r.error) return toast(r.error.message); toast('Dati azienda salvati: la vetrina pubblica è già aggiornata'); return postPreview(); }
    if (a === 'copy') { try { await navigator.clipboard.writeText(pubUrl()); toast('Link copiato'); } catch (er) { prompt('Copia il link', pubUrl()); } return; }
    if (a === 'share') { try { if (window.NATIVE) await NATIVE.shareText({ title: S.data.title || 'La mia vetrina', url: pubUrl() }); else if (navigator.share) await navigator.share({ title: S.data.title || 'La mia vetrina', url: pubUrl() }); else { await navigator.clipboard.writeText(pubUrl()); toast('Link copiato'); } } catch (er) {} return; }
    if (a === 'add') { S.data[x].push(x === 'services' ? { n: '', price: '', d: '' } : x === 'results' ? { img: '', t: '' } : { n: '', t: '' }); draw(); return later(); }
    if (a === 'rm') { S.data[x].splice(+y, 1); draw(); return later(); }
    if (a === 'seen') { const r = await sb.from('showcase_leads').update({ seen: true }).eq('id', +x); if (r.error) return toast(r.error.message); LEADS.find(l => l.id === +x).seen = true; return draw(); }
    if (a === 'dl') { if (!confirm('Eliminare questa richiesta?')) return; const r = await sb.from('showcase_leads').delete().eq('id', +x); if (r.error) return toast(r.error.message); LEADS = LEADS.filter(l => l.id !== +x); return draw(); } });
  addEventListener('beforeunload', () => { if (dirty) save(true); });
  addEventListener('hashchange', show); addEventListener('dc-auth', () => { const a = document.querySelectorAll('a[data-k="vetrina"]'); a.forEach(x => x.hidden = !isPro()); show(); });
  window.VETRINA = { show };
})();
