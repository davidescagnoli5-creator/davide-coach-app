/* Calendario personale ↔ app (step 21, /api/ical). In Appuntamenti (cliente e coach):
   1) link segreto da aggiungere a Google, Apple o Outlook: appuntamenti, spesa, pasti, integratori, allenamenti fatti;
   2) indirizzo iCal del calendario personale: i suoi impegni compaiono nell'app (prossimi giorni, spesa, prenotazioni).
   window.CALSYNC: events(), dayEvents(data), linked(), freeSlot(data, eventi, minuti). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const hm = d => d.toTimeString().slice(0, 5);
  document.head.insertAdjacentHTML('beforeend', `<style>
#csBox{display:grid;gap:12px;margin:18px 0}#csBox h2{font-size:18px;margin:0}
#csBox .cg{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
#csBox .cc{border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);display:grid;gap:9px;align-content:start}
#csBox .cc h3{margin:0;font-size:16px}#csBox small,#csBox .note{color:var(--mut)}
#csBox .bt{display:flex;gap:6px;flex-wrap:wrap}#csBox .bt a,#csBox .bt button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:10px;padding:8px 12px;font-weight:700;text-decoration:none;font-size:14px;cursor:pointer;min-height:40px;display:inline-flex;align-items:center}
#csBox .bt a.p{background:var(--blu);border-color:var(--blu);color:#fff}
#csBox input[type=url]{border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font-size:16px;min-height:44px;width:100%;box-sizing:border-box;background:var(--bg);color:inherit}
#csBox label.o{display:flex;gap:8px;align-items:center;font-size:14px}#csBox label.o input{width:auto;min-height:0}
#csBox details{font-size:14px}#csBox details summary{cursor:pointer;font-weight:700}#csBox details ol{margin:6px 0 0;padding-left:20px;display:grid;gap:3px}
.csWk{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.csD{border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--bg);min-height:70px}.csD.csT{border-color:var(--blu);box-shadow:0 0 0 1px var(--blu)}
.csD b{display:block;font-size:13px;margin-bottom:4px;text-transform:capitalize}.csE{font-size:12.5px;line-height:1.3;padding:3px 6px;border-radius:7px;margin-top:3px;background:var(--ice);overflow:hidden;text-overflow:ellipsis}
.csE.me{background:#eef0f3}.csE.sh{background:#e9f8ef}.csE.ap{background:var(--blu);color:#fff}
[data-slot].csBusy{opacity:.45;text-decoration:line-through}
</style>`);

  let FEED = null, EV = null, EVat = 0, EVerr = '', EVname = '', loading = null;
  const evKey = () => 'csEv:' + ((dc().me || {}).id || '');
  /* app Android (build 9+): calendario del telefono letto e scritto direttamente, senza link */
  const nat = () => !!(window.NATIVE && NATIVE.has('cal'));
  const natKey = () => 'csNat:' + ((dc().me || {}).id || '');
  const natOn = () => nat() && localStorage.getItem(natKey()) === '1';
  let pushing = null;
  async function natPush(force) { // eventi dell'app → calendario "App salute" del telefono, solo se cambiati
    if (!natOn() || pushing) return pushing; const { me } = dc(); if (!me) return;
    pushing = (async () => {
      try { const f = await feedRow(); const r = await fetch(`/api/ical?t=${f.token}&f=native`); if (!r.ok) return; const L = (await r.json()).events || [];
        const h = JSON.stringify(L).length + ':' + [...JSON.stringify(L)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7), k = 'csPush:' + me.id;
        if (!force && localStorage.getItem(k) === h) return;
        const res = await NATIVE.call('cal-push', { events: L }); if (res.denied) { EVerr = 'Permesso calendario negato: attivalo dalle impostazioni del telefono'; return; }
        localStorage.setItem(k, h); localStorage.setItem(k + ':at', String(Date.now()));
      } catch (e) {} finally { pushing = null; }
    })(); return pushing;
  }
  // coach: gli impegni del telefono/tablet diventano "occupato" per le prenotazioni dei clienti (gcal_busy, gid dev:…)
  async function busySync(L) {
    const { sb, me } = dc(); if (!sb || !me) return;
    const now = Date.now(), rows = L.filter(e => !e.free && Date.parse(e.e) > now - 864e5 && Date.parse(e.s) < now + 60 * 864e5).slice(0, 400)
      .map((e, i) => ({ pro_id: me.id, gid: 'dev:' + Date.parse(e.s).toString(36) + ':' + i, starts_at: e.s, ends_at: e.e, summary: String(e.t || 'Occupato').slice(0, 200), all_day: !!e.allDay }));
    const h = 'csBusy:' + me.id, sig = String(rows.length) + JSON.stringify(rows.map(r => [r.starts_at, r.ends_at, r.summary])).length + rows.map(r => r.starts_at + r.summary).join('').split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    if (localStorage.getItem(h) === sig) return;
    const d = await sb.from('gcal_busy').delete().eq('pro_id', me.id).like('gid', 'dev:%'); if (d.error) return;
    if (rows.length) { const r = await sb.from('gcal_busy').insert(rows); if (r.error) return; }
    localStorage.setItem(h, sig); dispatchEvent(new Event('dc-busy'));
  }
  async function feedRow() {
    const { sb, me } = dc(); if (!sb || !me) return null; if (FEED && FEED.user_id === me.id) return FEED;
    let r = await sb.from('cal_feeds').select('*').eq('user_id', me.id).maybeSingle();
    if (!r.error && !r.data) r = await sb.from('cal_feeds').insert({ user_id: me.id, opts: { shop: true, workouts: true, meals: false, supps: false } }).select().single();
    if (r.error) throw r.error; FEED = r.data; return FEED;
  }
  async function events(force) {
    const { sb, me } = dc(); if (!sb || !me) return [];
    if (!force && EV && Date.now() - EVat < 5 * 6e4) return EV;
    if (!force && !EV) { try { const c = JSON.parse(localStorage.getItem(evKey()) || 'null'); if (c && Date.now() - c.at < 30 * 6e4) { EV = c.ev; EVat = c.at; EVname = c.name || ''; return EV; } } catch (e) {} }
    if (loading) return loading;
    loading = (async () => {
      try {
        if (natOn()) { const r = await NATIVE.call('cal-read', { ask: false, days: 60 }); EVerr = r.denied ? 'Permesso calendario negato: attivalo dalle impostazioni del telefono' : ''; EVname = 'calendario del telefono'; EV = r.events || []; EVat = Date.now(); try { localStorage.setItem(evKey(), JSON.stringify({ at: EVat, ev: EV, name: EVname })); } catch (e) {} if (isPro()) busySync(EV); return EV; }
        if (gOn()) { // Google Calendar collegato con un clic: impegni di tutti i calendari visibili
          const r = await GCAL.fn('g_read', { from: new Date(Date.now() - 864e5).toISOString(), to: new Date(Date.now() + 60 * 864e5).toISOString() });
          EVerr = ''; EVname = 'Google Calendar' + (r.email ? ' · ' + r.email : ''); EV = (r.events || []).map(e => ({ s: e.allDay ? e.s + 'T00:00:00Z' : e.s, e: e.allDay ? e.e + 'T00:00:00Z' : e.e, t: e.t, loc: e.loc, allDay: e.allDay, free: e.free }));
          EVat = Date.now(); try { localStorage.setItem(evKey(), JSON.stringify({ at: EVat, ev: EV, name: EVname })); } catch (e) {} return EV;
        }
        const f = await feedRow(); if (!f || !f.import_url) { EV = []; EVerr = ''; return EV; }
        const s = (await sb.auth.getSession()).data.session; const r = await fetch('/api/ical?a=imp', { headers: { authorization: 'Bearer ' + (s ? s.access_token : '') } });
        const j = await r.json(); EVerr = j.error || ''; EVname = j.name || ''; EV = (j.events || []); EVat = Date.now();
        try { localStorage.setItem(evKey(), JSON.stringify({ at: EVat, ev: EV, name: EVname })); } catch (e) {}
      } catch (e) { EVerr = 'Calendario non raggiungibile in questo momento'; EV = EV || []; }
      finally { loading = null; }
      dispatchEvent(new Event('dc-cal')); return EV;
    })();
    return loading;
  }
  const loc = (iso, allDay) => allDay ? new Date(String(iso).slice(0, 10) + 'T00:00:00') : new Date(iso); // i giorni interi arrivano a mezzanotte UTC
  const toDates = L => L.map(e => ({ ...e, s: loc(e.s, e.allDay), e: loc(e.e, e.allDay) }));
  async function dayEvents(day) {
    const d0 = new Date(day); d0.setHours(0, 0, 0, 0); const d1 = new Date(d0); d1.setDate(d0.getDate() + 1);
    return toDates(await events()).filter(e => e.s < d1 && e.e > d0 && !e.free).sort((a, b) => a.s - b.s);
  }
  function freeSlot(day, ev, dur) { // primo orario libero tra 8 e 21, partendo dall'ora scelta
    const want = new Date(day), d0 = new Date(day); d0.setHours(8, 0, 0, 0); const end = new Date(day); end.setHours(21, 0, 0, 0);
    const busy = ev.filter(e => !e.allDay); const ok = t => { const t2 = new Date(+t + dur * 6e4); return t2 <= end && !busy.some(e => e.s < t2 && e.e > t); };
    if (want >= d0 && ok(want)) return hm(want);
    for (let k = 0; k < 2; k++) for (let t = new Date(k ? d0 : want); t < end; t = new Date(+t + 15 * 6e4)) if (t >= d0 && ok(t)) return hm(t);
    return null;
  }
  const gOn = () => !natOn() && !!(window.GCAL && GCAL.on());
  const linked = () => natOn() || gOn() || !!(FEED && FEED.import_url);

  /* ---------- interfaccia in Appuntamenti ---------- */
  const feedUrl = f => `${location.origin}/api/ical?t=${f.token}`;
  async function weekHtml() {
    const { sb, me } = dc(); const ev = toDates(await events()); const d0 = new Date(); d0.setHours(0, 0, 0, 0); const d7 = new Date(+d0 + 7 * 864e5);
    const ap = (await sb.from('appointments').select('title,kind,starts_at,ends_at,status').or(`client_id.eq.${me.id},pro_id.eq.${me.id}`).neq('status', 'cancelled').gte('starts_at', d0.toISOString()).lt('starts_at', d7.toISOString())).data || [];
    let shop = []; try { const r = await sb.from('shop_lists').select('data').eq('user_id', me.id).maybeSingle(); const T = r.data && r.data.data && r.data.data.trip; if (T && window.SHOP) shop = window.SHOP.nextTrips(T, 3).map(s => ({ s, e: new Date(+s + (+T.dur || 60) * 6e4), t: 'Spesa', k: 'sh' })); } catch (e) {}
    const all = [...ev.filter(e => e.e > d0 && e.s < d7).map(e => ({ ...e, k: 'me' })), ...ap.map(a => ({ s: new Date(a.starts_at), e: new Date(a.ends_at), t: a.title || a.kind, k: 'ap' })), ...shop.filter(s => s.s < d7)];
    return `<div class="csWk">${[...Array(7).keys()].map(k => { const d = new Date(+d0 + k * 864e5), n = new Date(+d + 864e5); const L = all.filter(e => e.s < n && e.e > d).sort((a, b) => a.s - b.s);
      return `<div class="csD ${k ? '' : 'csT'}"><b>${k ? d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) : 'Oggi'}</b>${L.map(e => `<div class="csE ${e.k}" title="${esc(e.t)}">${e.allDay ? '' : hm(e.s) + ' '}${esc(e.t)}</div>`).join('') || '<small>Libero</small>'}</div>`; }).join('')}</div>`;
  }
  async function draw(host) {
    const { me } = dc(); if (!me) return;
    let box = $('csBox'); if (!box) { box = document.createElement('div'); box.id = 'csBox'; const a = isPro() && host.querySelector('.cpRow'); if (a) a.after(box); else host.appendChild(box); }
    let f; try { f = await feedRow(); } catch (e) { box.innerHTML = `<p class="note">Calendario non disponibile: ${esc(e.message || e)}</p>`; return; }
    const url = feedUrl(f), web = url.replace(/^https?:/, 'webcal:'), o = f.opts || {};
    const opts = isPro() ? '' : `<div><b style="font-size:14px">Cosa mettere nel calendario</b>
            <label class="o"><input type="checkbox" data-co="shop" ${o.shop !== false ? 'checked' : ''}> Giorni della spesa</label>
            <label class="o"><input type="checkbox" data-co="meals" ${o.meals ? 'checked' : ''}> Orari dei pasti del piano</label>
            <label class="o"><input type="checkbox" data-co="supps" ${o.supps ? 'checked' : ''}> Orari degli integratori</label>
            <label class="o"><input type="checkbox" data-co="workouts" ${o.workouts !== false ? 'checked' : ''}> Allenamenti fatti</label></div>`;
    const on = natOn(), pAt = +localStorage.getItem('csPush:' + me.id + ':at') || 0;
    const natCard = nat() ? `<div class="cc" style="border-color:var(--blu)"><h3>Calendario di questo dispositivo</h3>${on
      ? `<small id="csSt">${EVerr ? '⚠ ' + esc(EVerr) : `Collegato · ${(EV || []).length} impegni letti nei prossimi 60 giorni`}${pAt ? ' · aggiornato ' + new Date(pAt).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</small>
         <small>${isPro() ? 'Gli appuntamenti con i clienti' : 'Appuntamenti, spesa e quello che scegli qui sotto'} sono nel calendario del telefono (il tuo Google Calendar, se l'account è sul telefono), con i promemoria. ${isPro() ? 'I tuoi impegni compaiono nei giorni dell\'agenda come "occupato" e i clienti non possono prenotare in quegli orari.' : 'I tuoi impegni compaiono qui sotto e l\'app li usa per proporti l\'orario della spesa.'}</small>${opts}
         <div class="bt"><button type="button" data-cs="nsync">Aggiorna ora</button><button type="button" data-cs="noff">Scollega</button></div>`
      : `<small>Un tocco e basta: l'app legge i tuoi impegni${isPro() ? ' (i clienti non prenotano quando sei occupato)' : ''} e mette ${isPro() ? 'gli appuntamenti' : 'appuntamenti, spesa, pasti e integratori'} nel calendario del ${isPro() ? 'dispositivo' : 'telefono'}, con i promemoria. Ti viene chiesto solo il permesso.</small>
         <div class="bt"><button type="button" data-cs="non" style="background:var(--blu);color:#fff;border-color:var(--blu)">Collega il calendario del telefono</button></div>`}</div>` : '';
    const gs = window.GCAL ? await GCAL.status() : null, gConn = !!(gs && gs.connected), inApp = !!(window.NATIVE && NATIVE.inApp());
    // Google Calendar con un clic (OAuth): sul computer e nel browser del telefono. Nell'app Android Google non permette il login dentro l'app: lì c'è il calendario del telefono.
    const gCard = !gs || gs.unreachable || (!gs.configured && !gConn) || (inApp && !gConn) ? '' : `<div class="cc" style="border-color:var(--blu)"><h3>Google Calendar</h3>${gConn
      ? `<small id="${on ? 'csGSt' : 'csSt'}">${gs.error ? '⚠ ' + esc(gs.error) : 'Collegato' + (gs.email ? ' · ' + esc(gs.email) : '')}. Il calendario qui sotto è il tuo Google Calendar: crei, sposti, modifichi ed elimini gli eventi qui o su Google, e si aggiornano tutti e due. Colori uguali a Google.</small>
         <div class="bt"><button type="button" data-cs="gsync">Aggiorna ora</button><button type="button" data-cs="goff">Scollega</button></div>`
      : `<small>Un clic, accedi con Google e hai finito: vedi qui tutti i tuoi calendari con i loro colori, e quello che crei, sposti o elimini qui cambia anche su Google (e viceversa).</small>
         <div class="bt"><button type="button" data-cs="gon" style="background:var(--blu);color:#fff;border-color:var(--blu)">Collega Google Calendar</button></div>`}</div>`;
    const oldApp = !nat() && window.NATIVE && NATIVE.inApp() ? '<p class="note">Aggiorna l\'app all\'ultima versione: il calendario del telefono si collega con un tocco, senza link.</p>' : '';
    const fold = nat() || gConn;
    box.innerHTML = `<h2>Il tuo calendario</h2>${oldApp}${natCard}${gCard}${fold ? `<details><summary>Altri modi: ${gConn ? 'Apple, Outlook e link iCal' : 'link per Google, Apple e Outlook'}</summary>` : ''}
      <div class="cg">
        <div class="cc"><h3>L'app nel tuo calendario</h3><small>${isPro() ? 'Gli appuntamenti con i clienti' : 'Appuntamenti con il coach, giorni della spesa e allenamenti fatti'} compaiono nel calendario che usi già, con i promemoria. Si aggiorna da solo.</small>
          <div class="bt"><a class="p" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(web)}" target="_blank" rel="noopener">Google Calendar</a><a href="${esc(web)}">iPhone, iPad, Mac</a><a href="https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=${encodeURIComponent('App salute')}" target="_blank" rel="noopener">Outlook</a><button type="button" data-cs="copy">Copia link</button></div>
          ${on ? '' : opts}
          <small>Il link è personale: chi lo ha vede ${isPro() ? 'i tuoi appuntamenti' : 'questi dati'}. Non condividerlo. Se pensi che sia finito in mani sbagliate, rigeneralo: quello vecchio smette di funzionare.</small>
          <div class="bt"><button type="button" data-cs="regen">Rigenera link</button></div></div>
        <div class="cc"><h3>Il tuo calendario nell'app</h3><small>Incolla l'indirizzo iCal privato del tuo calendario: vedi qui i tuoi impegni${isPro() ? '' : ', l\'app ti propone l\'orario libero per la spesa e ti segnala gli orari di prenotazione che si sovrappongono'}.</small>
          <input type="url" id="csUrl" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value="${esc(f.import_url || '')}" autocomplete="off">
          <div class="bt"><button type="button" data-cs="save" style="background:var(--blu);color:#fff;border-color:var(--blu)">${f.import_url ? 'Aggiorna' : 'Collega'}</button>${f.import_url ? '<button type="button" data-cs="sync">Ricarica impegni</button><button type="button" data-cs="off">Scollega</button>' : ''}</div>
          <small${on ? '' : ' id="csSt"'}>${f.import_url ? (EVerr ? '⚠ ' + esc(EVerr) : EV ? `Collegato${EVname ? ': ' + esc(EVname) : ''} · ${EV.length} impegni nei prossimi 60 giorni` : 'Leggo il calendario…') : ''}</small>
          <details><summary>Dove trovo l'indirizzo iCal?</summary><ol>
            <li><b>Google Calendar</b> (da computer): Impostazioni → clicca il tuo calendario a sinistra → "Indirizzo segreto in formato iCal" → copia.</li>
            <li><b>iPhone / iCloud</b>: app Calendario → (i) accanto al calendario → attiva "Calendario pubblico" → Condividi link → copia.</li>
            <li><b>Outlook</b>: Impostazioni → Calendario → Calendari condivisi → Pubblica un calendario → copia il link ICS.</li></ol></details></div>
      </div>${fold ? '</details>' : ''}
      <div id="cvHost"></div>`;
    if (window.CALVIEW) CALVIEW.mount($('cvHost'));
    markSlots();
  }
  async function markSlots() { // orari di prenotazione che si sovrappongono a un impegno personale
    if (!linked()) return; const ev = toDates(await events()).filter(e => !e.free);
    document.querySelectorAll('#cp-agenda [data-slot]').forEach(b => { const s = new Date(+b.dataset.slot), e = new Date(+s + 60 * 6e4); const hit = ev.find(x => x.s < e && x.e > s && !x.allDay);
      b.classList.toggle('csBusy', !!hit); if (hit) b.title = 'Hai un impegno: ' + hit.t; });
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('#csBox [data-cs]'); if (!b) return; const a = b.dataset.cs, { sb, me } = dc(); const f = FEED;
    if (a === 'non') { b.disabled = true; b.textContent = 'Attendo il permesso…';
      try { const r = await NATIVE.call('cal-read', { ask: true, days: 60 }); if (r.denied) { toast('Serve il permesso al calendario: riprova e tocca Consenti'); return redraw(); }
        localStorage.setItem(natKey(), '1'); EV = null; localStorage.removeItem(evKey()); await events(true); await natPush(true);
        toast(`Calendario collegato: ${(EV || []).length} impegni letti, ${isPro() ? 'appuntamenti' : 'appuntamenti e spesa'} nel tuo calendario`); } catch (er) { toast('Non collegato: ' + er.message); }
      return redraw(); }
    if (a === 'gon') { b.disabled = true; b.textContent = 'Apro Google…'; try { await GCAL.connect(); } catch (er) { b.disabled = false; toast('Non riuscito: ' + er.message); } return; }
    if (a === 'gsync') { b.disabled = true; try { await GCAL.fn('sync'); } catch (er) {} GCAL.reset(); await GCAL.status(true); EV = null; localStorage.removeItem(evKey()); await events(true); if (window.CALVIEW) CALVIEW.reload(); toast('Calendario aggiornato'); return redraw(); }
    if (a === 'goff') { if (!confirm('Scollegare Google Calendar? Gli eventi restano su Google, qui non li vedi più.')) return; b.disabled = true;
      try { await GCAL.fn('disconnect'); } catch (er) { b.disabled = false; return toast('Non riuscito: ' + er.message); }
      GCAL.reset(); await GCAL.status(true); EV = null; localStorage.removeItem(evKey()); dispatchEvent(new Event('dc-busy')); toast('Google Calendar scollegato'); return redraw(); }
    if (a === 'nsync') { b.disabled = true; await events(true); await natPush(true); toast('Calendario aggiornato'); return redraw(); }
    if (a === 'noff') { if (!confirm('Tolgo dal telefono gli eventi dell\'app e smetto di leggere i tuoi impegni?')) return; try { await NATIVE.call('cal-push', { events: [] }); } catch (er) {}
      if (isPro()) { await sb.from('gcal_busy').delete().eq('pro_id', me.id).like('gid', 'dev:%'); localStorage.removeItem('csBusy:' + me.id); dispatchEvent(new Event('dc-busy')); }
      localStorage.removeItem(natKey()); localStorage.removeItem('csPush:' + me.id); EV = null; localStorage.removeItem(evKey()); toast('Calendario del telefono scollegato'); return redraw(); }
    if (a === 'copy') { try { await navigator.clipboard.writeText(feedUrl(f)); toast('Link copiato'); } catch (er) { prompt('Copia il link', feedUrl(f)); } return; }
    if (a === 'regen') { if (!confirm('Il link vecchio smette di funzionare: dovrai aggiungere di nuovo il calendario. Procedo?')) return;
      const tok = [...crypto.getRandomValues(new Uint8Array(18))].map(x => x.toString(16).padStart(2, '0')).join('');
      const r = await sb.from('cal_feeds').update({ token: tok }).eq('user_id', me.id).select().single(); if (r.error) return toast('Non riuscito: ' + r.error.message); FEED = r.data; toast('Link nuovo pronto: aggiungilo di nuovo al calendario'); return redraw(); }
    if (a === 'save' || a === 'off') { const v = a === 'off' ? '' : ($('csUrl').value || '').trim();
      if (v && !/^(https|webcals?):\/\//i.test(v)) return toast('L\'indirizzo deve iniziare con https:// o webcal://');
      const r = await sb.from('cal_feeds').update({ import_url: v }).eq('user_id', me.id).select().single(); if (r.error) return toast('Non salvato: ' + r.error.message);
      FEED = r.data; EV = null; localStorage.removeItem(evKey()); if (v) { b.disabled = true; await events(true); toast(EVerr ? EVerr : `Calendario collegato: ${EV.length} impegni`); } else toast('Calendario scollegato'); return redraw(); }
    if (a === 'sync') { b.disabled = true; await events(true); return redraw(); }
  });
  document.addEventListener('change', async e => { const c = e.target.closest('#csBox [data-co]'); if (!c) return; const { sb, me } = dc();
    const opts = Object.assign({}, FEED.opts || {}, { [c.dataset.co]: c.checked }); const r = await sb.from('cal_feeds').update({ opts }).eq('user_id', me.id).select().single();
    if (r.error) return toast('Non salvato: ' + r.error.message); FEED = r.data; if (natOn()) { await natPush(true); toast('Fatto: calendario del telefono aggiornato'); } else toast('Fatto: il calendario si aggiorna entro un\'ora'); });
  const host = () => $('cp-agenda');
  function redraw() { const h = host(); if (h && location.hash === '#agenda' && dc().me) draw(h); }
  // la sezione Appuntamenti viene ridisegnata da coachpro.js: rimetto il riquadro in fondo quando sparisce
  let mo = null;
  function watch() { const h = host(); if (!h || mo) return; mo = new MutationObserver(() => { if (location.hash !== '#agenda' || !dc().me) return; if (!$('csBox') && h.querySelector('h1')) draw(h); else markSlots(); clearTimeout(watch._p); watch._p = setTimeout(() => natTick(true), 3000); }); mo.observe(h, { childList: true }); }
  addEventListener('hashchange', () => { if (location.hash === '#agenda') { watch(); setTimeout(redraw, 80); } });
  // app: rimette in pari il calendario del telefono all'avvio, quando torni nell'app e dopo una prenotazione
  let lastP = 0; const natTick = force => { if (!natOn() || !dc().me) return; if (!force && Date.now() - lastP < 5 * 6e4) return; lastP = Date.now(); natPush(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { EV = null; natTick(); } });
  addEventListener('dc-shop', () => natTick(true)); addEventListener('dc-appt', () => natTick(true));
  addEventListener('dc-auth', () => { setTimeout(() => natTick(true), 4000); FEED = null; EV = null; if (location.hash === '#agenda') { watch(); setTimeout(redraw, 300); } else if (dc().me) events(); });
  addEventListener('dc-gcal', () => { if (gOn()) { EV = null; events(true); } if (location.hash === '#agenda') redraw(); });
  addEventListener('dc-cal', () => { const s = $('csSt'); if (s && (natOn() || FEED && FEED.import_url)) s.innerHTML = EVerr ? '⚠ ' + esc(EVerr) : `Collegato${EVname ? ': ' + esc(EVname) : ''} · ${(EV || []).length} impegni nei prossimi 60 giorni`; markSlots(); });
  window.CALSYNC = { google: () => gOn(), events: async () => toDates(await events()), dayEvents, freeSlot, linked: () => linked(), feedRow, natPush, sync: () => natTick(true), native: () => natOn(), reload: () => events(true) };
})();
