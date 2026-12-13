/* Vetrina con collegamenti automatici (step 35).
   Coach, dentro la sezione Vetrina:
   - Recensioni Google: trova la scheda Google dell'attività (media, totale e 5 recensioni scelte da Google, lette dal vivo)
     oppure collega il profilo Google Business (tutte le recensioni, aggiornate da sole ogni ora). Funzione Supabase "greviews".
   - Risultati dai dati dell'app: sceglie cliente, periodo, misure (peso, grasso, muscolo) e foto progressi; il cliente riceve la richiesta
     e decide se e come comparire (nome, iniziale, anonimo, viso coperto). I numeri si aggiornano da soli con i nuovi dati.
   Cliente: finestra di consenso all'apertura dell'app + riquadro "La tua vetrina" in Progressi per rivedere o revocare. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3600); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const fn = async body => { const { sb } = dc(); const r = await sb.functions.invoke('greviews', { body }); if (r.error) { let m = r.error.message; try { const j = await r.error.context.json(); m = j.error || m; } catch (e) {} throw new Error(m); } return r.data; };
  const num = (v, d = 1) => Number(v).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v));
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const stars = n => '★★★★★'.slice(0, Math.round(n || 0)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n || 0));
  const MET = [['weight', 'Peso'], ['fat', 'Grasso %'], ['muscle', 'Massa muscolare']];
  // frase con i numeri, la stessa che compare nella pagina pubblica
  function summary(n) {
    if (!n) return ''; const p = [];
    if (n.weight) p.push(`${sgn(n.weight.to - n.weight.from)} kg (da ${num(n.weight.from)} a ${num(n.weight.to)})`);
    if (n.fat) p.push(`${sgn(n.fat.to - n.fat.from)} punti di grasso (da ${num(n.fat.from)}% a ${num(n.fat.to)}%)`);
    if (n.muscle) p.push(`${sgn(n.muscle.to - n.muscle.from)} kg di muscolo`);
    return p.length ? p.join(' · ') + (n.weeks ? ` in ${n.weeks} ${n.weeks == 1 ? 'settimana' : 'settimane'}` : '') : '';
  }
  window.VETAUTO_SUMMARY = summary;
  document.head.insertAdjacentHTML('beforeend', `<style>
.vaBox{display:grid;gap:10px;border:1px dashed var(--line);border-radius:12px;padding:12px;background:var(--ice)}
.vaBox h3{margin:0;font-size:15.5px}.vaBox p{margin:0}
.vaList{display:grid;gap:8px}.vaRow{border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--bg);display:grid;gap:6px}
.vaRow .vaH{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.vaRow .vaH b{flex:1 1 140px}
.vaPill{font-size:12.5px;font-weight:700;border-radius:99px;padding:3px 10px;background:var(--line)}.vaPill.ok{background:#dff5e7;color:#13723a}.vaPill.wait{background:#fff4d6;color:var(--tx-warn,#8a5a00)}.vaPill.no{background:#fde4e4;color:var(--tx-err,#a42020)}
.vaRev{display:grid;grid-template-columns:36px 1fr;gap:8px;align-items:start}.vaRev img,.vaRev .av{width:36px;height:36px;border-radius:50%;object-fit:cover;background:var(--line)}
.vaRev small{color:var(--mut)}.vaSt{color:var(--tx-warn,#f5a400);letter-spacing:1px}
.vaPh{display:flex;gap:8px;flex-wrap:wrap}.vaPh button{border:2px solid transparent;border-radius:10px;padding:0;background:none;cursor:pointer;position:relative}
.vaPh img{width:76px;height:100px;object-fit:cover;border-radius:8px;display:block}.vaPh button.b{border-color:#f59e0b}.vaPh button.a{border-color:#16a34a}
.vaPh button i{position:absolute;left:4px;top:4px;font-style:normal;font-size:11px;font-weight:800;background:#fff;border-radius:6px;padding:1px 5px}
.vaChk{display:flex;gap:14px;flex-wrap:wrap}.vaChk label{display:flex!important;gap:6px;align-items:center;font-weight:600;color:inherit!important}
.vaChk input{width:20px;height:20px;min-height:0!important}
.vtC label.vaSw{display:flex;flex:1 1 200px;gap:8px;align-items:center;font-weight:700;color:inherit}.vaSw input{width:22px;height:22px}
.vaBA{display:grid;grid-template-columns:1fr 1fr;gap:6px}.vaBA img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:10px}
.vaOv{position:fixed;inset:0;background:rgba(5,10,20,.55);z-index:1000;display:grid;place-items:center;padding:16px}
.vaDlg{background:var(--bg,#fff);color:var(--ink,#0b0d12);border-radius:20px;max-width:520px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:20px;display:grid;gap:12px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.vaDlg h2{margin:0;font-size:20px}.vaDlg .vaNum{font-weight:800;font-size:17px}
.vaOpt{display:grid;gap:6px}.vaOpt label{display:flex;gap:8px;align-items:center;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}
.vaOpt input{width:20px;height:20px}
.vaBtns{display:flex;gap:8px;flex-wrap:wrap}.vaBtns>*{flex:1 1 140px}
</style>`);

  /* ================= coach: recensioni Google ================= */
  let G = null, gBusy = false;
  async function gLoad() { G = await fn({ a: 'status', live: true }); }
  function revHtml(list, max = 5) {
    return (list || []).slice(0, max).map(r => `<div class="vaRev">${r.photo ? `<img src="${esc(r.photo)}" alt="" referrerpolicy="no-referrer">` : '<span class="av"></span>'}<div><b>${esc(r.author)}</b> <span class="vaSt">${stars(r.stars)}</span><br><small>${esc(r.when || fmtD(r.date))}</small><div>${esc((r.body || '').slice(0, 280))}${(r.body || '').length > 280 ? '…' : ''}</div></div></div>`).join('');
  }
  const gQuery = () => { const t = document.querySelector('[data-d=title]'); return ((dc().prof || {}).name || '') || (t && t.value) || ''; };
  let gAuto = false;
  async function gDraw() {
    const host = $('vtGoo'); if (!host) return;
    if (!G) { host.innerHTML = '<div class="vaBox"><p class="note">Carico il collegamento con Google…</p></div>'; try { await gLoad(); } catch (e) { host.innerHTML = `<div class="vaBox"><h3>Recensioni Google</h3><p class="note">Collegamento non disponibile (${esc(e.message)}).</p></div>`; return; } }
    const g = G.g; let h = '<div class="vaBox"><h3>Recensioni Google, collegate in automatico</h3>';
    if (!G.places && !g?.gbp_loc) {
      const P = 'gen-lang-client-0791782081';
      h += G.admin ? `<p class="note">Un solo passaggio, una volta per tutti i professionisti: Google chiede una chiave Maps (Places API) intestata all'app. Poi ogni coach collega la sua scheda con un tocco e le recensioni compaiono da sole, nuove comprese.</p>
        <ol class="note" style="margin:0;padding-left:20px;display:grid;gap:4px"><li><a href="https://console.cloud.google.com/apis/library/places.googleapis.com?project=${P}" target="_blank" rel="noopener">Apri Places API (New)</a> e premi <b>Attiva</b> (se chiede la fatturazione, scegli il tuo account di fatturazione: le prime 1.000 letture al mese di ogni tipo sono gratis).</li>
        <li><a href="https://console.cloud.google.com/apis/credentials?project=${P}" target="_blank" rel="noopener">Apri Credenziali</a> → <b>Crea credenziali</b> → <b>Chiave API</b> → copia.</li><li>Incollala qui sotto e premi Salva: la provo subito con Google.</li></ol>
        <div class="vtRow"><input id="vaKey" placeholder="AIza…" autocomplete="off"><button type="button" class="btn" data-g="key" style="flex:0 0 auto">Salva chiave</button></div>`
        : '<p class="note">Le recensioni Google si attivano appena l\'amministratore dell\'app completa l\'attivazione con Google. Intanto puoi aggiungere le recensioni a mano qui sotto.</p>';
    } else if (!g?.place_id && !g?.gbp_loc) {
      h += `<p class="note">Cerca la tua attività come la trovi su Google Maps (nome e città). Media, numero di recensioni e le recensioni compaiono da sole nella vetrina.</p>
        <div class="vtRow"><input id="vaQ" value="${esc(gQuery())}" placeholder="Es. Studio Rossi Personal Trainer Milano"><button type="button" class="btn" data-g="find" style="flex:0 0 auto">Cerca</button></div><div id="vaRes" class="vaList"></div>
        <p class="note" style="margin:0">Oppure incolla il link della scheda su Google Maps o il suo Place ID:</p>
        <div class="vtRow"><input id="vaPid" placeholder="https://maps.app.goo.gl/… oppure ChIJ…"><button type="button" class="chip" data-g="setid" style="flex:0 0 auto">Collega</button></div>`;
    } else {
      const live = G.live && !G.live.error ? G.live : null;
      const rating = g.last_sync ? g.rating : live?.rating, total = g.last_sync ? g.total : live?.total;
      h += `<div class="vaRow"><div class="vaH"><b>${esc(g.place_name || g.gbp_title || 'La tua attività')}</b>${rating ? `<span class="vaSt">${stars(rating)}</span><b style="flex:0 0 auto">${num(rating)} · ${total || 0} recensioni</b>` : ''}</div>
        ${g.place_addr ? `<small class="note">${esc(g.place_addr)}</small>` : ''}
        <div class="vtRow" style="gap:6px"><label class="vaSw"><input type="checkbox" data-g="show" ${g.show ? 'checked' : ''}> Mostra nella vetrina</label>${g.gbp_loc ? '' : '<button type="button" class="chip" data-g="refresh" style="flex:0 0 auto">Aggiorna ora</button>'}${G.places ? '<button type="button" class="chip" data-g="change" style="flex:0 0 auto">Cambia scheda</button>' : ''}<button type="button" class="chip" data-g="off" style="flex:0 0 auto">Scollega</button></div></div>`;
      if (g.gbp_loc) {
        h += `<p class="note"><b>Tutte le recensioni sono collegate</b> dal profilo Google Business${g.last_sync ? `: ${g.total ?? 0} recensioni, aggiornate il ${new Date(g.last_sync).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}. Le nuove arrivano da sole ogni ora.</p>
          <div class="vtRow" style="gap:6px"><button type="button" class="chip" data-g="sync" style="flex:0 0 auto">Aggiorna ora</button><button type="button" class="chip" data-g="disc" style="flex:0 0 auto">Scollega il profilo</button></div>`;
      } else if (G.gbp && (G.locs || []).length) {
        h += `<p class="note">Profilo Google collegato. Scegli quale attività mostrare:</p><div class="vaList">${G.locs.map(l => `<div class="vaRow"><div class="vaH"><b>${esc(l.title)}</b><button type="button" class="chip" data-g="pick" data-loc="${esc(l.loc)}" style="flex:0 0 auto">Scegli</button></div>${l.addr ? `<small class="note">${esc(l.addr)}</small>` : ''}</div>`).join('')}</div>`;
      } else {
        const tot = total || 0, gu = g.place_url || live?.url || '';
        h += `<p class="note">Google dà a tutte le app al massimo 5 recensioni per scheda, scelte da Google: in vetrina compaiono queste, dalla più recente, con media e totale sempre aggiornati. Sotto c'è il tasto che apre tutte le ${tot || ''} recensioni sulla tua scheda Google.</p>
          ${gu ? `<a class="btn" href="${esc(gu)}" target="_blank" rel="noopener" style="text-align:center">Vedi tutte le ${tot || ''} recensioni su Google</a>` : ''}
          ${G.gbp_ready && G.oauth ? '<button type="button" class="chip" data-g="gbp">Collega il profilo Google Business (tutte le recensioni dentro la vetrina)</button>' : ''}
          ${G.admin && !G.gbp_ready ? `<p class="note" style="margin:0">Solo per te (amministratore): per avere tutte le recensioni dentro la vetrina serve l'accesso alle API del Profilo dell'attività, che Google approva su richiesta in qualche settimana: <a href="https://support.google.com/business/contact/api_default" target="_blank" rel="noopener">modulo di richiesta</a>. Quando arriva, dimmelo e attivo il collegamento per tutti.</p>` : ''}`;
      }
      if (g.error) h += `<p class="note" style="color:var(--tx-err,#a42020)">${esc(g.error)}</p>`;
      let list = (live?.reviews || []).slice().sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
      if (g.last_sync) { const { sb, me } = dc(); const r = await sb.from('ext_reviews').select('author,author_photo,stars,body,created').eq('pro_id', me.id).order('created', { ascending: false }).limit(5); list = (r.data || []).map(x => ({ author: x.author, photo: x.author_photo, stars: x.stars, body: x.body, date: x.created })); }
      if (list.length) h += `<details><summary style="cursor:pointer;font-weight:700">Recensioni mostrate in vetrina (${list.length})</summary><div class="vaList" style="margin-top:8px">${revHtml(list)}</div></details>`;
      else if (G.live?.error) h += `<p class="note">Google non ha risposto: ${esc(G.live.error)}</p>`;
    }
    host.innerHTML = h + '</div><p class="note" style="margin:4px 0 0">Recensioni aggiunte a mano (per esempio da WhatsApp o email):</p>';
    // la ricerca parte da sola col nome del coach: basta toccare "È la mia attività"
    const fb = host.querySelector('[data-g=find]'); if (fb && !gAuto && ($('vaQ').value || '').trim().length >= 3) { gAuto = true; gClick(fb); }
  }
  async function gClick(b) {
    if (gBusy) return; const k = b.dataset.g; const { sb, me } = dc();
    const run = async (body, msg) => { gBusy = true; b.disabled = true; try { const r = await fn(body); if (msg) toast(msg); return r; } catch (e) { toast(e.message); return null; } finally { gBusy = false; b.disabled = false; } };
    if (k === 'key') { const v = ($('vaKey').value || '').trim(); if (await run({ a: 'setup', key: v }, 'Chiave salvata: ricerca su Google attiva')) { G = null; gDraw(); } return; }
    if (k === 'find') { const q = ($('vaQ').value || '').trim(); const r = await run({ a: 'find', q }); if (!r) return; $('vaRes').innerHTML = r.places.length ? r.places.map(p => `<div class="vaRow"><div class="vaH"><b>${esc(p.name)}</b>${p.rating ? `<span class="vaSt">${stars(p.rating)}</span><small>${num(p.rating)} · ${p.total}</small>` : '<small>nessuna recensione</small>'}<button type="button" class="chip" data-g="set" data-id="${esc(p.id)}" style="flex:0 0 auto">È la mia attività</button></div><small class="note">${esc(p.addr)}</small></div>`).join('') : '<p class="note">Nessuna attività trovata con questo nome: scrivi nome e città come compaiono su Google Maps e premi Cerca.</p>'; return; }
    if (k === 'set') { if (await run({ a: 'set', id: b.dataset.id }, 'Scheda Google collegata alla vetrina')) { G = null; gDraw(); } return; }
    if (k === 'refresh') { G = null; gDraw(); return; }
    if (k === 'setid') { const v = ($('vaPid').value || '').trim(); const m = v.match(/place_id[:=]([\w-]+)/) || v.match(/\b(ChI[\w-]{10,})\b/) || (/^[\w-]{10,300}$/.test(v) ? [null, v] : null);
      if (!m) return toast('Nel link non trovo il Place ID: usa la ricerca per nome qui sopra, oppure incolla il Place ID (inizia con ChIJ)'); if (await run({ a: 'set', id: m[1] }, 'Scheda Google collegata alla vetrina')) { G = null; gDraw(); } return; }
    if (k === 'change') { G.g = Object.assign({}, G.g, { place_id: null, gbp_loc: null }); G.live = null; gDraw(); return; }
    if (k === 'off') { if (!confirm('Togliere le recensioni Google dalla vetrina?')) return; if (await run({ a: 'off' }, 'Recensioni Google scollegate')) { G = null; gDraw(); } return; }
    if (k === 'gbp') { const r = await run({ a: 'gbp_url', origin: location.origin }); if (r?.url) location.href = r.url; return; }
    if (k === 'pick') { if (await run({ a: 'pick', loc: b.dataset.loc }, 'Attività collegata: recensioni importate')) { G = null; gDraw(); } return; }
    if (k === 'sync') { const r = await run({ a: 'sync' }); if (r) { toast(`Aggiornate: ${r.n} recensioni`); G = null; gDraw(); } return; }
    if (k === 'disc') { if (!confirm('Scollegare il profilo Google Business? Resta la scheda con media e 5 recensioni.')) return; if (await run({ a: 'disconnect' }, 'Profilo scollegato')) { G = null; gDraw(); } return; }
  }

  /* ================= coach: risultati dai dati dell'app ================= */
  let RES = null, CL = null, form = null;
  async function rLoad() {
    const { sb, me } = dc();
    const [r, c] = await Promise.all([sb.from('showcase_results').select('*').eq('pro_id', me.id).order('created_at', { ascending: false }), CL ? { data: CL } : sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name')]);
    if (r.error) throw r.error; RES = r.data || []; CL = c.data || [];
    await Promise.all(RES.map(async x => { const p = await sb.rpc('showcase_result_preview', { p_client: x.client_id, p_since: x.since, p_until: x.until, p_metrics: x.metrics }); x.n = p.data; }));
  }
  const ST = { pending: ['In attesa del sì del cliente', 'wait'], ok: ['Pubblicato', 'ok'], no: ['Il cliente ha detto no', 'no'], revoked: ['Consenso ritirato', 'no'] };
  const cname = id => (CL.find(c => c.id === id) || {}).name || 'Cliente';
  async function rDraw() {
    const host = $('vtAuto'); if (!host) return;
    if (!RES) { host.innerHTML = '<div class="vaBox"><p class="note">Carico…</p></div>'; try { await rLoad(); } catch (e) { host.innerHTML = `<div class="vaBox"><h3>Risultati dai dati dell'app</h3><p class="note">Sezione in attivazione (${esc(e.message)}).</p></div>`; return; } }
    let h = `<div class="vaBox"><h3>Risultati presi dai dati dell'app</h3><p class="note">Peso, grasso e muscolo arrivano dal diario e dalle bilance collegate, le foto dai Progressi. Il cliente vede l'anteprima e decide lui se comparire e come (nome, iniziale o anonimo). Una volta approvati, i numeri si aggiornano da soli.</p>`;
    h += `<div class="vaList">${RES.map(x => { const [t, c] = ST[x.status] || ['', '']; return `<div class="vaRow"><div class="vaH"><b>${esc(cname(x.client_id))}</b><span class="vaPill ${c}">${t}</span></div>
      <div>${esc(summary(x.n)) || '<span class="note">Ancora pochi dati nel periodo scelto</span>'}</div>${x.caption ? `<small class="note">“${esc(x.caption)}”</small>` : ''}
      ${x.status === 'ok' && (x.pub_before || x.pub_after) ? `<div class="vaBA" style="max-width:220px">${x.pub_before ? `<img src="${esc(x.pub_before)}" alt="prima">` : '<span></span>'}${x.pub_after ? `<img src="${esc(x.pub_after)}" alt="dopo">` : ''}</div>` : ''}
      <div class="vtRow" style="gap:6px">${x.status !== 'revoked' && x.status !== 'no' ? `<button type="button" class="chip" data-r="edit" data-id="${x.id}" style="flex:0 0 auto">Modifica</button>` : ''}${x.status === 'pending' ? `<button type="button" class="chip" data-r="nudge" data-id="${x.id}" style="flex:0 0 auto">Ricorda al cliente</button>` : ''}<button type="button" class="chip" data-r="del" data-id="${x.id}" style="flex:0 0 auto">Togli</button></div></div>`; }).join('')}</div>`;
    h += form ? await formHtml() : `<button type="button" class="chip" data-r="new">+ Risultato da un cliente</button>`;
    host.innerHTML = h + '</div><p class="note" style="margin:4px 0 0">Risultati caricati a mano:</p>';
    if (form) preview();
  }
  async function formHtml() {
    const f = form; const { sb } = dc();
    if (f.client && !f.photos) { const r = await sb.from('progress_photos').select('id,path,taken_on,angle').eq('client_id', f.client).order('taken_on'); f.photos = r.data || [];
      const urls = f.photos.length ? (await sb.storage.from('files').createSignedUrls(f.photos.map(p => p.path), 3600)).data || [] : []; f.photos.forEach((p, i) => p.url = (urls[i] || {}).signedUrl || ''); }
    return `<div class="vaRow"><b>${f.id ? 'Modifica risultato' : 'Nuovo risultato'}</b>
      <label>Cliente<select data-f="client" ${f.id ? 'disabled' : ''}><option value="">Scegli…</option>${CL.map(c => `<option value="${c.id}" ${c.id === f.client ? 'selected' : ''}>${esc(c.name || 'Cliente')}</option>`).join('')}</select></label>
      <div class="vtRow"><label>Dal (vuoto = primo dato)<input type="date" data-f="since" value="${esc(f.since || '')}"></label><label>Al (vuoto = sempre aggiornato)<input type="date" data-f="until" value="${esc(f.until || '')}"></label></div>
      <div class="vaChk">${MET.map(([k, l]) => `<label><input type="checkbox" data-m="${k}" ${f.metrics.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
      <div id="vaPrev" class="vaNum"></div>
      ${f.client ? `<div><b>Foto prima e dopo</b> <small class="note">(tocca una foto per “prima”, un'altra per “dopo”; di nuovo per toglierla)</small><div class="vaPh">${(f.photos || []).map(p => `<button type="button" data-ph="${p.id}" class="${p.id === f.before ? 'b' : p.id === f.after ? 'a' : ''}">${p.id === f.before ? '<i>prima</i>' : p.id === f.after ? '<i>dopo</i>' : ''}<img src="${esc(p.url)}" alt="${esc(fmtD(p.taken_on))}" title="${esc(fmtD(p.taken_on) + ' · ' + (p.angle || ''))}"></button>`).join('') || '<span class="note">Questo cliente non ha ancora foto progressi.</span>'}</div></div>` : ''}
      <label>Frase (facoltativa)<input data-f="caption" maxlength="160" value="${esc(f.caption || '')}" placeholder="Es. ricomposizione mantenendo i carichi in palestra"></label>
      <div class="vtRow" style="gap:6px"><button type="button" class="btn" data-r="send" style="flex:0 0 auto">${f.id ? 'Salva e richiedi di nuovo il consenso' : 'Chiedi il consenso al cliente'}</button><button type="button" class="chip" data-r="cancel" style="flex:0 0 auto">Annulla</button></div></div>`;
  }
  let pvT = null;
  function preview() {
    clearTimeout(pvT); pvT = setTimeout(async () => { const el = $('vaPrev'); if (!el || !form?.client) { if (el) el.textContent = ''; return; }
      const r = await dc().sb.rpc('showcase_result_preview', { p_client: form.client, p_since: form.since || null, p_until: form.until || null, p_metrics: form.metrics });
      el.textContent = r.error ? r.error.message : (summary(r.data) || 'Nel periodo scelto non ci sono ancora almeno due misure.'); }, 250);
  }
  async function rClick(b) {
    const k = b.dataset.r, id = +b.dataset.id; const { sb, me } = dc();
    if (k === 'new') { form = { client: '', since: '', until: '', metrics: ['weight', 'fat'], caption: '' }; return rDraw(); }
    if (k === 'cancel') { form = null; return rDraw(); }
    if (k === 'edit') { const x = RES.find(r => r.id === id); form = { id, client: x.client_id, since: x.since || '', until: x.until || '', metrics: x.metrics.slice(), caption: x.caption || '', before: x.photo_before, after: x.photo_after }; return rDraw(); }
    if (k === 'del') { if (!confirm('Togliere questo risultato dalla vetrina? Le foto pubblicate vengono cancellate.')) return; try { await fn({ a: 'sr_del', id }); RES = null; toast('Tolto dalla vetrina'); rDraw(); } catch (e) { toast(e.message); } return; }
    if (k === 'nudge') { const x = RES.find(r => r.id === id); await msg(x.client_id); toast('Promemoria inviato in chat'); return; }
    if (k === 'send') {
      const f = form; if (!f.client) return toast('Scegli il cliente'); if (!f.metrics.length && !f.before && !f.after) return toast('Scegli almeno una misura o una foto');
      const row = { since: f.since || null, until: f.until || null, metrics: f.metrics, caption: f.caption.trim() || null, photo_before: f.before || null, photo_after: f.after || null };
      b.disabled = true;
      const r = f.id ? await sb.from('showcase_results').update(row).eq('id', f.id).select().single() : await sb.from('showcase_results').insert({ ...row, pro_id: me.id, client_id: f.client }).select().single();
      b.disabled = false; if (r.error) return toast('Non salvato: ' + r.error.message);
      if (r.data.status === 'pending') await msg(f.client);
      form = null; RES = null; toast(r.data.status === 'pending' ? 'Richiesta inviata: il cliente la vede quando apre l\'app' : 'Salvato'); rDraw();
    }
  }
  const msg = cid => { const { sb, me } = dc(); return sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: '📣 Ti ho chiesto se posso mostrare i tuoi progressi nella mia vetrina. Quando apri l\'app vedi esattamente cosa comparirebbe e scegli tu: con il nome, con l\'iniziale, anonimo, oppure no.' }); };

  /* ================= cliente: consenso ================= */
  let asked = false;
  async function clientCheck(force) {
    const { sb, me } = dc(); if (!me || isPro() || (asked && !force)) return; asked = true;
    const r = await sb.from('showcase_results').select('*').eq('client_id', me.id).eq('status', 'pending').order('created_at').limit(1);
    if (r.error || !r.data?.length) return; if (sessionStorage.getItem('vaLater' + r.data[0].id) && !force) return; ask(r.data[0]);
  }
  async function ask(x) {
    const { sb, me, prof } = dc();
    const [p, ph, co] = await Promise.all([sb.rpc('showcase_result_preview', { p_client: me.id, p_since: x.since, p_until: x.until, p_metrics: x.metrics }),
      sb.from('progress_photos').select('id,path').in('id', [x.photo_before, x.photo_after].filter(Boolean)),
      sb.from('profiles').select('name').eq('id', x.pro_id).maybeSingle()]);
    const photos = ph.data || []; const urls = photos.length ? (await sb.storage.from('files').createSignedUrls(photos.map(q => q.path), 3600)).data || [] : [];
    const url = id => { const i = photos.findIndex(q => q.id === id); return i >= 0 ? (urls[i] || {}).signedUrl : ''; };
    const first = String(prof.name || '').trim().split(/\s+/)[0] || 'Nome', coach = co.data?.name || 'Il tuo coach', hasPh = photos.length > 0;
    const ov = document.createElement('div'); ov.className = 'vaOv';
    ov.innerHTML = `<div class="vaDlg" role="dialog" aria-modal="true" aria-labelledby="vaT"><h2 id="vaT">${esc(coach)} vorrebbe mostrare i tuoi progressi</h2>
      <p>Comparirebbero nella sua <b>vetrina pubblica</b>, una pagina che può vedere chiunque abbia il link. Ecco cosa si vedrebbe:</p>
      <div class="vaRow"><div class="vaNum">${esc(summary(p.data)) || 'Le tue misure nel periodo scelto'}</div>${x.caption ? `<div>“${esc(x.caption)}”</div>` : ''}
        ${hasPh ? `<div class="vaBA">${url(x.photo_before) ? `<img src="${esc(url(x.photo_before))}" alt="prima">` : '<span></span>'}${url(x.photo_after) ? `<img src="${esc(url(x.photo_after))}" alt="dopo">` : ''}</div>` : ''}</div>
      <div><b>Come vuoi comparire?</b><div class="vaOpt" style="margin-top:6px"><label><input type="radio" name="vaN" value="anon" checked> Anonimo (“Cliente”)</label><label><input type="radio" name="vaN" value="initial"> Solo l'iniziale (“${esc(first[0] || 'N')}.”)</label><label><input type="radio" name="vaN" value="name"> Con il nome (“${esc(first)}”)</label></div></div>
      ${hasPh ? `<div class="vaOpt"><label><input type="checkbox" id="vaPh" checked> Mostra le foto</label><label><input type="checkbox" id="vaFace" checked> Copri il viso (sfoca la parte alta delle foto)</label></div>` : ''}
      <p class="note" style="margin:0">I numeri si aggiornano da soli con le tue nuove misure. Puoi ritirare il consenso quando vuoi da Progressi → La tua vetrina: le foto vengono cancellate dalla pagina. Non ricevi nulla in cambio e dire di no non cambia niente nel tuo percorso.</p>
      <div class="vaBtns"><button type="button" class="btn" data-x="ok">Acconsento</button><button type="button" class="chip" data-x="no">No, grazie</button></div>
      <button type="button" class="chip" data-x="later" style="justify-self:center;border:0;background:none">Decido dopo</button></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', async e => { const b = e.target.closest('[data-x]'); if (!b) return; const a = b.dataset.x;
      if (a === 'later') { sessionStorage.setItem('vaLater' + x.id, 1); ov.remove(); return; }
      ov.querySelectorAll('button').forEach(q => q.disabled = true); b.textContent = 'Un momento…';
      try {
        if (a === 'no') { await decide(x, false); toast('Va bene: non compari nella vetrina'); }
        else { const mode = ov.querySelector('input[name=vaN]:checked').value, usePh = hasPh && $('vaPh')?.checked, face = $('vaFace')?.checked;
          const pub = {}; if (usePh) for (const [k, id] of [['before', x.photo_before], ['after', x.photo_after]]) { const q = photos.find(z => z.id === id); if (q) pub[k] = await publish(q.path, face); }
          await decide(x, true, mode, pub.before, pub.after); toast('Grazie! Puoi cambiare idea quando vuoi da Progressi'); }
        ov.remove(); asked = false; clientCheck(); mineDraw();
      } catch (er) { toast('Non riuscito: ' + (er.message || er)); ov.querySelectorAll('button').forEach(q => q.disabled = false); b.textContent = a === 'ok' ? 'Acconsento' : 'No, grazie'; } });
  }
  async function decide(x, ok, mode = 'anon', before = null, after = null) {
    const { sb } = dc(); const r = await sb.rpc('showcase_result_decide', { p_id: x.id, p_ok: ok, p_name_mode: mode, p_before: before, p_after: after }); if (r.error) throw r.error;
    const old = [r.data?.old_before, r.data?.old_after].filter(u => u && u !== before && u !== after).map(u => u.split('/object/public/results/')[1]).filter(Boolean);
    if (old.length) await sb.storage.from('results').remove(old);
  }
  // copia la foto nel bucket pubblico results, ridotta e, se richiesto, con la parte alta (viso) sfocata a quadretti
  async function publish(path, face) {
    const { sb, me } = dc(); const d = await sb.storage.from('files').download(path); if (d.error) throw d.error;
    const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('foto non leggibile')); i.src = URL.createObjectURL(d.data); });
    const s = Math.min(1, 1200 / Math.max(im.width, im.height)), w = Math.round(im.width * s), h = Math.round(im.height * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    if (face) { const fh = Math.round(h * .32), t = document.createElement('canvas'), k = Math.max(6, Math.round(w / 28)); t.width = Math.ceil(w / k); t.height = Math.ceil(fh / k);
      t.getContext('2d').drawImage(c, 0, 0, w, fh, 0, 0, t.width, t.height); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, t.width, t.height, 0, 0, w, fh); }
    const blob = await new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('foto non valida')), 'image/jpeg', .86));
    const p = `${me.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
    const u = await sb.storage.from('results').upload(p, blob, { contentType: 'image/jpeg' }); if (u.error) throw u.error;
    return sb.storage.from('results').getPublicUrl(p).data.publicUrl;
  }
  // riquadro in Progressi: cosa è pubblicato e revoca
  async function mineDraw() {
    const host = $('v-progressi'); const { sb, me } = dc(); if (!host || !me || isPro()) return;
    const r = await sb.from('showcase_results').select('*').eq('client_id', me.id).order('created_at', { ascending: false }); if (r.error) return;
    let el = $('vaMine'); if (!r.data.length) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'vaMine'; host.appendChild(el); }
    el.innerHTML = `<h2 style="font-size:18px;margin-top:22px">La tua vetrina</h2><p class="note">Risultati che il tuo coach ti ha chiesto di mostrare nella sua pagina pubblica.</p><div class="vaList">${r.data.map(x => `<div class="vaRow"><div class="vaH"><b>${x.status === 'ok' ? 'Pubblicato' : x.status === 'pending' ? 'Aspetta la tua risposta' : 'Non pubblicato'}</b>${x.status === 'ok' ? `<small class="note">${x.name_mode === 'name' ? 'con il nome' : x.name_mode === 'initial' ? 'con l\'iniziale' : 'anonimo'}${x.pub_before || x.pub_after ? ', con foto' : ''}</small>` : ''}</div>
      ${x.caption ? `<small class="note">“${esc(x.caption)}”</small>` : ''}<div class="vtRow" style="gap:6px">${x.status === 'ok' ? `<button type="button" class="chip" data-v="rev" data-id="${x.id}" style="flex:0 0 auto">Ritira il consenso</button>` : x.status === 'pending' ? `<button type="button" class="chip" data-v="see" data-id="${x.id}" style="flex:0 0 auto">Rispondi</button>` : ''}</div></div>`).join('')}</div>`;
    el.onclick = async e => { const b = e.target.closest('[data-v]'); if (!b) return; const x = r.data.find(z => z.id === +b.dataset.id);
      if (b.dataset.v === 'see') return ask(x);
      if (!confirm('Ritirare il consenso? Il risultato e le foto spariscono subito dalla vetrina.')) return;
      try { await decide(x, false); toast('Consenso ritirato'); mineDraw(); } catch (er) { toast(er.message); } };
  }

  /* ================= aggancio ================= */
  document.addEventListener('vt-drawn', () => { if (!isPro()) return; gDraw(); rDraw(); });
  document.addEventListener('click', e => { const g = e.target.closest('#vtGoo [data-g]'); if (g && g.tagName === 'BUTTON') return gClick(g); const r = e.target.closest('#vtAuto [data-r]'); if (r) return rClick(r);
    const ph = e.target.closest('#vtAuto [data-ph]'); if (ph && form) { const id = +ph.dataset.ph; if (form.before === id) form.before = null; else if (form.after === id) form.after = null; else if (!form.before) form.before = id; else form.after = id; rDraw(); } });
  document.addEventListener('change', async e => { const t = e.target;
    if (t.matches('#vtGoo [data-g=show]')) { const r = await dc().sb.from('showcase_google').update({ show: t.checked }).eq('pro_id', dc().me.id); if (r.error) { toast(r.error.message); t.checked = !t.checked; } else { G.g.show = t.checked; toast(t.checked ? 'Recensioni Google visibili nella vetrina' : 'Recensioni Google nascoste'); } return; }
    if (!form || !t.closest('#vtAuto')) return;
    if (t.dataset.f === 'client') { form.client = t.value; form.photos = null; form.before = form.after = null; return rDraw(); }
    if (t.dataset.m) { form.metrics = MET.map(m => m[0]).filter(k => k === t.dataset.m ? t.checked : form.metrics.includes(k)); return preview(); }
    if (t.dataset.f) { form[t.dataset.f] = t.value; preview(); } });
  document.addEventListener('input', e => { const t = e.target; if (form && t.dataset.f === 'caption' && t.closest('#vtAuto')) form.caption = t.value; });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'vaQ') { e.preventDefault(); const b = document.querySelector('#vtGoo [data-g=find]'); if (b) gClick(b); } });
  const onAuth = () => { G = null; RES = null; CL = null; form = null; asked = false; if (!isPro()) { setTimeout(clientCheck, 1500); if (location.hash === '#progressi') mineDraw(); } };
  addEventListener('dc-auth', onAuth); if (window.DC && window.DC.me) setTimeout(onAuth, 0);
  addEventListener('hashchange', () => { if (location.hash === '#progressi') mineDraw(); if (location.hash === '#vetrina') { G = null; RES = null; } });
  window.VETAUTO = { clientCheck, mineDraw };
})();
