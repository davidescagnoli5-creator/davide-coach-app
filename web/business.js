/* Listino a moduli, collaboratori, logo del coach, "Trova il tuo coach" (step 24 = supabase/business.sql).
   window.PLAN: PLAN.has('training' | 'nutrition') dice se il modulo è attivo per il professionista o per il coach del cliente.
   Senza Nutrizione spariscono menu, pulsanti e schede di nutrizione e integrazione; senza Allenamento quelli dell'allenamento.
   Sezioni nuove: Collaboratori (coach), Trova il tuo coach (cliente senza coach). In Abbonamento: piano a moduli, logo, elenco pubblico, admin. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3600); } };
  const eur = v => Number(v || 0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
  const errTxt = e => String((e && (e.message || e.details)) || e || 'errore').replace(/^.*?ERROR:\s*/, '');
  const MOD = { training: 'Allenamento', nutrition: 'Nutrizione' };
  const NUT_KEYS = ['nutrizione', 'integrazione', 'piani', 'adattivi'];
  const TRAIN_KEYS = ['allenamento', 'esecuzioni'];
  const DECL = [['biologo', 'Biologo nutrizionista'], ['dietista', 'Dietista'], ['medico', 'Medico'], ['firmati', 'Uso piani firmati da un professionista abilitato']];

  document.head.insertAdjacentHTML('beforeend', `<style>
body.noNut :is([data-a^="meal:"],[data-a^="supp:"],.c[data-sec="pa"],.c[data-sec="in"],.caSeg button[data-t="dia"],.caSeg button[data-t="meal"],.caSeg button[data-t="supp"],[data-mt="plan"],[data-mt="day"],[data-mt="supp"],[data-mt="advice"],a[href="#nutrizione"],a[href="#integrazione"],a[href="#piani"],a[href="#adattivi"],[data-mod="nutrition"]){display:none!important}
body.soloRO [data-solo-create]{display:none!important}
body.noTrain :is([data-a^="wk:"],.c[data-sec="al"],[data-mt="wk"],a[href="#allenamento"],a[href="#esecuzioni"],[data-mod="training"]){display:none!important}
.bzG{display:grid;gap:14px}.bzC{border:1px solid var(--line);border-radius:16px;padding:16px;background:var(--bg);display:grid;gap:10px}
.bzC h2{font-size:18px;margin:0}.bzC h3{font-size:16px;margin:0}.bzC p{margin:0}
.bzC label{display:grid;gap:4px;font-size:13.5px;font-weight:600;color:var(--mut)}
.bzC :is(input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=color]),select,textarea){border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font-size:16px;min-height:44px;width:100%;box-sizing:border-box;background:var(--bg);color:inherit;font-family:inherit}
.bzRow{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.bzRow>*{flex:1 1 170px}.bzRow>.btn{flex:0 0 auto}
.bzT{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.bzT button{all:unset;cursor:pointer;border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;display:grid;gap:2px;background:var(--bg)}
.bzT button:focus-visible{outline:3px solid var(--blu)}.bzT button.on{border-color:var(--blu);background:var(--ice)}
.bzT b{font-size:16px}.bzT small{color:var(--mut);font-size:13px}.bzT .pr{font-size:18px;font-weight:800;color:var(--blu)}
.bzCk{display:flex!important;gap:10px;align-items:flex-start;font-size:15px!important;color:inherit!important;font-weight:500!important;cursor:pointer}
.bzCk input{width:22px;height:22px;flex:none;margin:1px 0 0}
.bzTot{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap;background:var(--ice);border-radius:14px;padding:12px 14px}.bzTot b{font-size:26px}.bzTot span{color:var(--mut)}
.bzW{color:var(--warn);font-weight:600}.bzOk{color:var(--ok);font-weight:700}
.bzM{border:1px solid var(--line);border-radius:14px;padding:12px;display:grid;gap:8px}.bzM .hd{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.bzM .hd b{flex:1 1 160px}
.bzTag{font-size:12.5px;font-weight:700;border-radius:999px;padding:3px 10px;background:var(--ice);color:var(--blu)}.bzTag.off{background:#f3f3f3;color:var(--mut)}
.bzA{display:flex;gap:8px;flex-wrap:wrap}.bzA .btn{font-size:14px;padding:8px 14px}
.bzLogo{width:64px;height:64px;border-radius:16px;object-fit:contain;background:var(--ice);border:1px solid var(--line)}
.bzDir{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.bzDir a{display:grid;gap:6px;border:1px solid var(--line);border-radius:16px;padding:14px;text-decoration:none;color:inherit;background:var(--bg)}
.bzDir a.ft{border:2px solid var(--blu)}.bzDir img{width:64px;height:64px;border-radius:16px;object-fit:cover;background:var(--ice)}
.bzDir small{color:var(--mut)}.bzBadge{justify-self:start;background:var(--blu);color:var(--tx-onacc,#fff);border-radius:999px;font-size:12px;font-weight:800;padding:3px 10px}
.bzSh{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:80;display:grid;place-items:center;padding:16px}
.bzSh .bx{background:var(--bg);border-radius:20px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:20px;display:grid;gap:12px}
.bzAd table{width:100%;border-collapse:collapse;font-size:14px}.bzAd td,.bzAd th{padding:7px 6px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
.bzKpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.bzKpi{border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--bg)}.bzKpi b{font-size:24px;display:block}.bzKpi small{color:var(--mut)}
.bzTabs{display:flex;gap:6px;flex-wrap:wrap}.bzTabs button{border:1.5px solid var(--line);background:var(--bg);border-radius:999px;padding:8px 14px;font:inherit;font-weight:700;cursor:pointer;color:inherit}.bzTabs button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.bzAd input{min-height:36px!important;padding:5px 8px!important;width:90px!important}

.scGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.scCard{all:unset;cursor:pointer;display:flex;flex-direction:column;border:1.5px solid var(--line);border-radius:20px;overflow:hidden;background:var(--bg);text-align:left;box-sizing:border-box}
.scCard:focus-visible{outline:3px solid var(--blu)}
.scCard.on{border-color:var(--blu);box-shadow:0 0 0 2px var(--ice)}
.scCard.wide{grid-column:1/-1}
.scIll{background:linear-gradient(160deg,var(--ice),var(--bg));display:grid;place-items:center;padding:14px 10px 6px}
.scIll svg{width:100%;max-width:300px;height:auto;display:block}
.scBody{display:flex;flex-direction:column;gap:6px;padding:12px 16px 16px;flex:1}
.scBody h4{margin:0;font-size:17px}.scSub{color:var(--mut);font-size:13.5px;margin:0}
.scPrice{font-size:24px;font-weight:800;color:var(--blu);margin:2px 0 0}.scPrice small{font-size:13px;color:var(--mut);font-weight:600}
.scBul{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:5px;font-size:14px}
.scBul li{display:flex;gap:8px;align-items:flex-start}.scBul li svg{flex:none;margin-top:2px}
.scChip{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:3px 10px;background:var(--ice);color:var(--blu)}
.scChip.ok{background:var(--ok);color:#fff}.scChip.off{background:var(--line);color:var(--mut)}.scChip.soon{background:var(--warn);color:#fff}
.scFoot{margin-top:auto;padding-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.scCta{display:inline-flex;align-items:center;gap:8px;background:var(--blu);color:var(--tx-onacc,#fff);border-radius:999px;padding:9px 16px;font-weight:700;font-size:14px;cursor:pointer;border:0;font-family:inherit}
.scCta.ghost{background:var(--bg);color:var(--blu);border:1.5px solid var(--blu)}
.scCta input{width:18px;height:18px;accent-color:var(--blu)}
.scCta.dis{opacity:.65;cursor:default}
label.scCta{color:var(--tx-onacc,#fff);margin:0}label.scCta.ghost{color:var(--blu)} /* r100: la regola generale delle label rendeva grigio il testo sul pulsante blu */
.scPrev{border:1px dashed var(--line);border-radius:14px;padding:10px 12px;background:var(--bg);font-size:13px;display:grid;gap:4px}
.scPrev b{font-size:13px}
.brand img.bzL{width:28px;height:28px;border-radius:8px;object-fit:contain;background:#fff;margin-right:8px;vertical-align:middle}
</style>`);

  /* ---------------- dati ---------------- */
  let P = null, PRICES = null, loading = null;
  async function loadPrices() {
    if (PRICES) return PRICES; const { sb } = dc();
    const r = await sb.from('price_list').select('k,v'); const m = {}; (r.data || []).forEach(x => m[x.k] = x.v);
    const cp = m.client_plans || {}; const cplans = (Array.isArray(cp.plans) && cp.plans.length) ? cp.plans : [{ id: 'base', name: 'Autonomo Base', month: 4.99, year: 49, ai: false }, { id: 'plus', name: 'Autonomo Plus', month: 9.99, year: 99, ai: true }]; // riserva sicura: i prezzi clienti non restano mai vuoti
    PRICES = { tiers: m.tiers || [], extras: m.extras || {}, client: { trial_days: cp.trial_days == null ? 14 : cp.trial_days, plans: cplans }, enterprise: m.enterprise || { base_month: 149, base_year: 1490, seat_month: 19.9, seat_year: 199, features: [] }, byok: m.byok || { pro_addon_month: 9.9, pro_addon_year: 99, client_addon_month: 4.99, client_addon_year: 49 } }; return PRICES;
  }
  async function load(force) {
    const { sb, me } = dc(); if (!sb || !me) { P = null; return null; }
    if (P && !force) return P; if (loading) return loading;
    loading = (async () => { try { const r = await sb.rpc('my_plan'); P = r.error ? { off: true } : (r.data || {}); } catch (e) { P = { off: true } } loading = null; return P; })();
    return loading;
  }
  const mods = () => (isOwner() ? ['training', 'nutrition'] : (P && Array.isArray(P.modules) ? P.modules : ['training', 'nutrition']));
  // Area Owner: solo il proprietario in persona (account professionista di Davide).
  // P.owner arriva da my_plan (solo is_owner del proprio profilo); qui si aggiunge il ruolo pro come seconda serratura:
  // un cliente non deve mai vedere elementi owner, nemmeno se il suo coach è il proprietario.
  const isOwner = () => !!(P && P.owner) && isPro();
  const PLAN = window.PLAN = {
    has: m => mods().includes(m), get data() { return P; }, get owner() { return isOwner(); },
    get accountType() { return (P && P.account_type) || 'singolo'; },
    get enterprise() { return PLAN.accountType === 'enterprise'; },
    get company() { return (P && P.company) || null; },
    get mode() { return P && P.mode ? P.mode : (dc().prof && dc().prof.pro_id ? 'coach' : 'solo'); },
    get cplan() { return (P && P.cplan) || (PLAN.mode === 'coach' ? 'coach' : 'none'); },
    get solo() { return !isPro() && PLAN.mode === 'solo'; },
    get soloRO() { return PLAN.solo && ['grace', 'none'].includes(PLAN.cplan); },
    ai: () => { if (isOwner()) return true; if (!isPro()) return !!(P && P.cai); const S = (P && P.sub) || {}; return S.status === 'active' && (!S.current_end || new Date(S.current_end) > new Date()) && (['pro', 'studio', 'team'].includes(S.tier) || (S.addons || []).includes('ai')); },
    reload: async () => { await load(true); apply(); return P; }
  };

  /* ---------------- menu e sezioni ---------------- */
  const ICON = {
    collaboratori: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3 3 0 010 6M18 14c1.9.6 3 2.6 3 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    trova: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    owner: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  const LAB = { collaboratori: 'Collaboratori', trova: 'Trova il tuo coach', owner: 'Area Owner' };
  const main = document.querySelector('main') || (document.querySelector('.view') || {}).parentNode;
  if (main) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-collaboratori"><div id="bzTeam" class="bzG"></div></section><section class="view" id="v-trova"><div id="bzFind" class="bzG"></div></section><section class="view" id="v-owner"><div id="bzOwner" class="bzG"></div></section>');
  function addNav() {
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav) return;
      Object.keys(LAB).forEach(k => {
        if (k === 'owner' && P && !isOwner()) return; // non-owner: la voce Area Owner non esiste proprio
        if (nav.querySelector(`a[data-k="${k}"]`)) return;
        const a = document.createElement('a'); a.href = '#' + k; a.dataset.k = k; a.innerHTML = ICON[k] + LAB[k]; a.hidden = true;
        const ref = nav.querySelector(k === 'collaboratori' ? 'a[data-k="abbonamento"]' : 'a[data-k="idee"]');
        if (ref) ref.after(a); else { const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a); }
      });
    });
  }
  function hideNav() {
    const { me, prof } = dc(); const pro = isPro();
    const off = [...(PLAN.has('nutrition') ? [] : NUT_KEYS), ...(PLAN.has('training') ? [] : TRAIN_KEYS)];
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav) return;
      off.forEach(k => nav.querySelectorAll(`a[data-k="${k}"]`).forEach(a => a.hidden = true));
      nav.querySelectorAll('a[data-k="collaboratori"]').forEach(a => a.hidden = !(me && pro));
      nav.querySelectorAll('a[data-k="trova"]').forEach(a => a.hidden = !(me && !pro && prof && !prof.pro_id));
      // Area Owner: per chi non è il proprietario la voce viene rimossa dal DOM (nessun riferimento visibile o disabilitato)
      if (me && P && !isOwner()) nav.querySelectorAll('a[data-k="owner"]').forEach(a => a.remove());
      else nav.querySelectorAll('a[data-k="owner"]').forEach(a => a.hidden = !(me && isOwner()));
      nav.querySelectorAll('a[data-k="checkin"]').forEach(a => a.hidden = !!(me && !pro && PLAN.solo));
    });
  }
  function apply() {
    const b = document.body; if (!b) return;
    b.classList.toggle('noNut', !!dc().me && !PLAN.has('nutrition'));
    b.classList.toggle('noTrain', !!dc().me && !PLAN.has('training'));
    b.classList.toggle('soloRO', !!dc().me && PLAN.soloRO);
    soloBanner();
    if (P && !isOwner()) { const s = $('v-owner'); if (s) s.remove(); } // sezione Area Owner assente per i non-owner
    addNav(); hideNav(); brandApply();
    if (window.COACHPRO && window.COACHPRO.nav && !window.COACHPRO.nav.bz) { const o = window.COACHPRO.nav; window.COACHPRO.nav = function () { hideNav(); return o.apply(this, arguments); }; window.COACHPRO.nav.bz = true; }
    if (window.COACHPRO && window.COACHPRO.nav) window.COACHPRO.nav();
    guard();
  }
  function guard() {
    const k = location.hash.slice(1); if (!dc().me || !P) return;
    const off = [...(PLAN.has('nutrition') ? [] : NUT_KEYS), ...(PLAN.has('training') ? [] : TRAIN_KEYS)];
    if (off.includes(k)) location.replace(isPro() ? '#dashboard' : '#oggi');
    // rotta #owner: chi non è il proprietario viene rimandato alla sua home senza vedere nulla dell'area
    if (k === 'owner' && !isOwner()) { location.replace(isPro() ? '#dashboard' : '#oggi'); return; }
  }

  /* ---------------- logo del coach nell'app dei clienti ---------------- */
  let brandDone = '';
  function brandApply() {
    const B = P && P.brand && P.brand.on ? P.brand : null; const key = B ? JSON.stringify([B.name, B.color, (B.logo || '').length, P.code]) : '';
    if (key === brandDone) return; brandDone = key;
    const el = document.querySelector('#side .brand');
    if (el) { if (!el.dataset.orig) el.dataset.orig = el.innerHTML; el.innerHTML = B ? (B.logo ? `<img class="bzL" src="${esc(B.logo)}" alt="">` : '<i></i>') + esc(B.name || 'Il tuo coach') : el.dataset.orig; }
    const root = document.documentElement;
    if (B && B.color) root.style.setProperty('--blu', B.color); else root.style.removeProperty('--blu');
    const man = document.querySelector('link[rel="manifest"]'), ati = document.querySelector('link[rel="apple-touch-icon"]');
    if (man) { if (!man.dataset.orig) man.dataset.orig = man.getAttribute('href'); man.setAttribute('href', B && P.code ? '/api/brand?f=manifest&c=' + encodeURIComponent(P.code) : man.dataset.orig); }
    if (ati) { if (!ati.dataset.orig) ati.dataset.orig = ati.getAttribute('href'); ati.setAttribute('href', B && B.logo && P.code ? '/api/brand?f=icon&c=' + encodeURIComponent(P.code) : ati.dataset.orig); }
    if (B && B.name) document.title = B.name;
  }

  /* ---------------- cliente autonomo: banner e collegamento coach ---------------- */
  function soloBanner() {
    let el = $('bzSoloBan'); const { me } = dc();
    const show = me && PLAN.solo && P;
    if (!show) { if (el) el.remove(); return; }
    const S = P.csub || {}; const cp = PLAN.cplan;
    const txt = cp === 'trial' || cp === 'plus' || cp === 'base'
      ? (S.status === 'trial' ? `Modalità autonoma · prova ${cp === 'plus' ? 'Plus' : 'Base'} fino al ${fmtD(S.trial_end)}` : `Modalità autonoma · piano ${cp === 'plus' ? 'Plus' : 'Base'} attivo${S.current_end ? ' fino al ' + fmtD(S.current_end) : ''}`)
      : cp === 'grace' ? `Modalità autonoma · periodo di grazia fino al ${fmtD(S.grace_until)}: i tuoi dati restano leggibili, attiva un piano o collegati a un coach per continuare a creare`
      : S.status === 'pending' ? 'Modalità autonoma · richiesta di attivazione inviata: te la conferma Davide'
      : 'Modalità autonoma · nessun piano attivo: i tuoi dati restano leggibili, attiva un piano o collegati a un coach per continuare a creare';
    if (!el) { el = document.createElement('div'); el.id = 'bzSoloBan'; el.className = 'c ice'; el.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 14px;margin:0 0 12px'; const m = document.querySelector('main'); if (m) m.prepend(el); }
    el.innerHTML = `<b>${esc(txt)}</b><span style="margin-left:auto"><a class="chip" href="#abbonamento">Piani e coach</a></span>`;
  }
  function bzConfirm(title, body, okLabel) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'bzSh';
      o.innerHTML = `<div class="bx" role="alertdialog" aria-label="${esc(title)}"><h2 style="margin:0">${esc(title)}</h2><p class="note" style="margin:0">${esc(body)}</p>
        <button class="btn" type="button" data-cf="ok">${esc(okLabel)}</button><button class="btn ghost" type="button" data-cf="no">Annulla</button></div>`;
      document.body.appendChild(o);
      o.onclick = e => { const b = e.target.closest('[data-cf]'); if (e.target === o) { o.remove(); return res(false); } if (!b) return; o.remove(); res(b.dataset.cf === 'ok'); };
    });
  }
  async function askLinkCoach(code) {
    const { sb } = dc(); const c = String(code || '').trim().toUpperCase(); if (!c) return false;
    const r = await sb.rpc('coach_by_code', { code_in: c });
    if (r.error || !r.data) { toast('Codice non valido'); return false; }
    const cur = P && P.coach && P.coach.name;
    const ok = await bzConfirm(`Collegarti a ${r.data.name || 'questo coach'}?`,
      cur ? `Da ora il tuo coach sarà ${r.data.name || 'il nuovo coach'}. ${cur} non potrà più vedere i tuoi dati; i tuoi dati restano tuoi e non perdi nulla.` : `Da ora ${r.data.name || 'il coach'} potrà vedere i tuoi dati in app (piani, diario, progressi) per seguirti nel percorso. Puoi scollegarti quando vuoi.`,
      'Collegami');
    if (!ok) return false;
    const r2 = await sb.rpc('link_coach', { code_in: c });
    if (r2.error) { toast(errTxt(r2.error)); return false; }
    try { localStorage.removeItem('coachCode'); } catch (e) {}
    toast(`Collegato a ${r.data.name || 'il tuo coach'}`); setTimeout(() => location.reload(), 600); return true;
  }
  async function pendingCoachLink() {
    let code = null; try { code = localStorage.getItem('coachCode'); } catch (e) {}
    if (!code || !dc().me || isPro()) return;
    const r = await dc().sb.rpc('coach_by_code', { code_in: code });
    if (r.error || !r.data) { try { localStorage.removeItem('coachCode'); } catch (e) {} return; }
    if (dc().prof && dc().prof.pro_id === r.data.id) { try { localStorage.removeItem('coachCode'); } catch (e) {} return; }
    await askLinkCoach(code);
  }

  /* ---------------- invito collaboratore dal link ---------------- */
  try { const t = new URLSearchParams(location.search).get('team'); if (t) localStorage.setItem('teamCode', t.toUpperCase()); } catch (e) {}
  async function pendingInvite() {
    let code = null; try { code = localStorage.getItem('teamCode'); } catch (e) {}
    if (!code || !dc().me) return;
    if (!isPro()) { toast('Per entrare in uno studio serve un account da professionista.'); try { localStorage.removeItem('teamCode'); } catch (e) {} return; }
    const r = await dc().sb.rpc('team_accept', { p_code: code });
    try { localStorage.removeItem('teamCode'); } catch (e) {}
    if (r.error) toast('Invito: ' + errTxt(r.error)); else toast(`Sei entrato nello studio di ${r.data.owner || 'un collega'}.`);
  }

  /* ---------------- prezzi ---------------- */
  function priceOf(sel, team) {
    const X = PRICES.extras || {};
    if (sel.accountType === 'enterprise') {
      const E = PRICES.enterprise || {}; const seats = (team || []).filter(t => t.status === 'active').length;
      const rows = [['Canone azienda', E.base_month || 0]]; let m = E.base_month || 0;
      if (seats) { rows.push([seats + (seats === 1 ? ' collaboratore attivo' : ' collaboratori attivi'), seats * (E.seat_month || 0)]); m += seats * (E.seat_month || 0); }
      if (sel.addons.includes('featured')) { rows.push(['In evidenza', X.featured]); m += X.featured || 0; }
      const once = sel.addons.includes('launch') ? (X.launch || 0) : 0;
      const year = (E.base_year || m * 10) + seats * (E.seat_year || 0) + (sel.addons.includes('featured') ? (X.featured || 0) * (X.year_months || 10) : 0);
      return { T: { id: 'enterprise', name: 'Enterprise', clients: 0, seats, ai: 0, brand: true }, rows, month: Math.round(m * 100) / 100, year: Math.round(year * 100) / 100, once, enterprise: true, seats };
    }
    const T = (PRICES.tiers || []).find(t => t.id === sel.tier) || PRICES.tiers[0] || {};
    const two = sel.modules.length > 1; let m = two ? (T.both == null ? T.one * 2 : T.both) : T.one; const rows = [[two ? 'Allenamento + Nutrizione' : MOD[sel.modules[0]], m]];
    if (sel.addons.includes('ai') && T.ai) { rows.push(['Assistente AI', T.ai]); m += T.ai; }
    const byokIncl = ['pro', 'studio', 'team'].includes(T.id);
    if (sel.addons.includes('byok') && !byokIncl) { const bp = (PRICES.byok || {}).pro_addon_month || 0; rows.push(['Collega la tua AI', bp]); m += bp; }
    if (sel.addons.includes('brand') && !T.brand) { rows.push(['App con il tuo logo', X.brand]); m += X.brand || 0; }
    if (sel.addons.includes('featured')) { rows.push(['In evidenza', X.featured]); m += X.featured || 0; }
    const paid = (team || []).filter(t => t.billing === 'owner' && t.status !== 'paused').length, extra = Math.max(0, paid - (T.seats || 0));
    if (extra) { rows.push([`${extra} ${extra === 1 ? 'posto collaboratore' : 'posti collaboratore'} in più`, extra * (X.seat_owner || 0)]); m += extra * (X.seat_owner || 0); }
    const once = sel.addons.includes('launch') ? (X.launch || 0) : 0;
    return { T, rows, month: Math.round(m * 100) / 100, year: Math.round(m * (X.year_months || 10) * 100) / 100, once };
  }

  /* ---------------- scelta dei moduli (primo accesso del professionista) ---------------- */
  function declHtml(cur) {
    return `<div data-mod-decl class="bzG" style="gap:6px"><p class="note">In Italia la dieta la prescrive solo chi è abilitato. Per attivare Nutrizione dichiara il tuo caso:</p>
      ${DECL.map(d => `<label class="bzCk"><input type="radio" name="bzDecl" value="${d[0]}" ${cur && cur.kind === d[0] ? 'checked' : ''}> ${d[1]}</label>`).join('')}
      <label>Numero di iscrizione all'albo (facoltativo)<input id="bzAlbo" value="${esc((cur && cur.albo) || '')}" maxlength="40"></label></div>`;
  }
  function readDecl(root) { const r = root.querySelector('input[name="bzDecl"]:checked'); return r ? { kind: r.value, albo: (root.querySelector('#bzAlbo') || {}).value || '' } : null; }
  function chooser() {
    if (document.querySelector('.bzSh')) return;
    const o = document.createElement('div'); o.className = 'bzSh';
    let pick = ['training']; let atype = (P && P.account_type) || 'singolo';
    const draw = () => {
      o.innerHTML = `<div class="bx" role="dialog" aria-label="Di cosa ti occupi"><h2 style="margin:0">Chi sei?</h2>
        <div class="bzT">${[['singolo', 'Professionista singolo', 'La vetrina presenta te: nome, foto, bio, recensioni e i tuoi servizi'], ['enterprise', 'Azienda / studio', 'La vetrina presenta la tua azienda, con brand, servizi e il team dei professionisti']].map(x => `<button type="button" data-at="${x[0]}" class="${atype === x[0] ? 'on' : ''}"><b>${x[1]}</b><small>${x[2]}</small></button>`).join('')}</div>
        ${atype === 'enterprise' ? `<label>Nome dell'azienda<input id="bzCoName" maxlength="80" value="${esc((P && P.company && P.company.name) || '')}" placeholder="es. Studio Forma"></label><p class="note">Logo, descrizione e sito li completi da Abbonamento e Vetrina. I costi enterprise li vedi in Abbonamento.</p>` : ''}
        <h2 style="margin:0">Di cosa ti occupi?</h2>
        <p class="note">Ti mostro solo le sezioni che ti servono. Puoi cambiarlo quando vuoi da Abbonamento.</p>
        <div class="bzT">${[['training', 'Allenamento', 'Schede, esercizi, esecuzioni'], ['nutrition', 'Nutrizione', 'Piani alimentari, integrazione, diario'], ['both', 'Entrambi', 'Tutte le sezioni']].map(x => {
          const on = x[0] === 'both' ? pick.length === 2 : pick.length === 1 && pick[0] === x[0];
          return `<button type="button" data-pk="${x[0]}" class="${on ? 'on' : ''}"><b>${x[1]}</b><small>${x[2]}</small></button>`; }).join('')}</div>
        ${pick.includes('nutrition') ? declHtml(P && P.sub && P.sub.nut_decl) : ''}
        <div class="ch-err" id="bzChErr" role="alert"></div>
        <button class="btn" type="button" data-pk="save">Continua</button></div>`;
    };
    draw(); document.body.appendChild(o);
    o.addEventListener('click', async e => {
      const ab = e.target.closest('[data-at]'); if (ab) { atype = ab.dataset.at; return draw(); }
      const b = e.target.closest('[data-pk]'); if (!b) return; const k = b.dataset.pk;
      if (k !== 'save') { pick = k === 'both' ? ['training', 'nutrition'] : [k]; return draw(); }
      const decl = pick.includes('nutrition') ? readDecl(o) : null;
      if (pick.includes('nutrition') && !decl && !(P.sub && P.sub.nut_decl)) { $('bzChErr').textContent = 'Scegli una delle voci per attivare Nutrizione.'; return; }
      b.disabled = true;
      const co = atype === 'enterprise' ? { name: (o.querySelector('#bzCoName') || {}).value || '' } : {};
      const ra = await dc().sb.rpc('set_account_type', { p_type: atype, p_company: co });
      if (ra.error) { b.disabled = false; $('bzChErr').textContent = errTxt(ra.error); return; }
      const r = await dc().sb.rpc('set_my_plan', { p_modules: pick, p_tier: atype === 'enterprise' ? 'team' : (P.sub && P.sub.tier) || 'start', p_addons: (P.sub && P.sub.addons) || [], p_decl: decl });
      if (r.error) { b.disabled = false; $('bzChErr').textContent = errTxt(r.error); return; }
      P = r.data; o.remove(); apply(); toast('Fatto: vedi solo le sezioni che usi.');
    });
  }


  /* ---------------- Card Abbonamenti (r19-B): illustrazioni SVG originali DS Multiverse ---------------- */
  const SC_C = { blu: 'var(--blu)', ice: 'var(--ice)', ok: 'var(--ok)', warn: 'var(--warn)', line: 'var(--line)', mut: 'var(--mut)' };
  const scCheck = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="var(--ok)"/><path d="M5 8.2l2 2 4-4.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const scChip = (txt, cls) => `<span class="scChip ${cls || ''}">${esc(txt)}</span>`;
  const scBul = items => `<ul class="scBul">${(items || []).map(i => `<li>${scCheck}<span>${i}</span></li>`).join('')}</ul>`;
  function scHub() { // hub AI originale: nucleo centrale + 4 nodi AI generici collegati
    const node = (x, y, label, glyph) => `<g><rect x="${x}" y="${y}" width="52" height="40" rx="12" fill="#fff" stroke="var(--line)"/><text x="${x + 26}" y="${y + 19}" text-anchor="middle" font-size="15" fill="var(--blu)">${glyph}</text><text x="${x + 26}" y="${y + 33}" text-anchor="middle" font-size="8.5" fill="var(--mut)">${label}</text></g>`;
    return `<svg viewBox="0 0 320 170" role="img" data-noinfo="1" aria-label="La tua AI collegata all'app"><ellipse cx="160" cy="152" rx="105" ry="9" fill="var(--line)" opacity=".45"/><path d="M160 85C120 60 96 52 66 44M160 85c40-25 64-33 94-41M160 85c-42 22-66 32-92 40M160 85c42 22 66 32 92 40" fill="none" stroke="var(--blu)" stroke-width="3" stroke-linecap="round" opacity=".55"/><rect x="122" y="52" width="76" height="66" rx="18" fill="var(--blu)"/><text x="160" y="84" text-anchor="middle" font-size="21" font-weight="800" fill="#fff">AI</text><text x="160" y="102" text-anchor="middle" font-size="9.5" fill="#fff">Meridian</text>${node(14, 14, 'Claude', '✦')}${node(254, 14, 'ChatGPT', '◎')}${node(14, 112, 'Gemini', '✧')}${node(254, 112, 'Grok', '⚡')}</svg>`;
  }
  function scIll(kind) {
    const wrap = inner => `<svg viewBox="0 0 320 170" role="img" data-noinfo="1" aria-hidden="true"><ellipse cx="160" cy="152" rx="100" ry="9" fill="var(--line)" opacity=".45"/>${inner}</svg>`;
    const box = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${fill}"/>`;
    if (kind === 'ai') return scHub();
    if (kind === 'training') return wrap(`${box(96, 62, 128, 46, 'var(--blu)')}<rect x="66" y="74" width="22" height="22" rx="7" fill="var(--ok)"/><rect x="232" y="74" width="22" height="22" rx="7" fill="var(--ok)"/><rect x="44" y="80" width="14" height="10" rx="4" fill="var(--mut)"/><rect x="262" y="80" width="14" height="10" rx="4" fill="var(--mut)"/><path d="M120 62c8-16 24-24 40-24s32 8 40 24" fill="none" stroke="var(--blu)" stroke-width="6" stroke-linecap="round" opacity=".5"/>`);
    if (kind === 'nutrition') return wrap(`<path d="M92 84h136c0 34-28 54-68 54S92 118 92 84z" fill="var(--blu)"/><path d="M104 84c6-20 26-30 56-30s50 10 56 30" fill="var(--ok)"/><circle cx="138" cy="70" r="9" fill="#fff" opacity=".85"/><circle cx="168" cy="64" r="7" fill="#fff" opacity=".7"/><circle cx="190" cy="72" r="8" fill="#fff" opacity=".8"/>`);
    if (kind === 'brand') return wrap(`${box(112, 34, 96, 104, 'var(--blu)')}<circle cx="160" cy="74" r="20" fill="#fff"/><text x="160" y="82" text-anchor="middle" font-size="17" font-weight="800" fill="var(--blu)">D</text><rect x="132" y="106" width="56" height="9" rx="4.5" fill="#fff" opacity=".75"/>`);
    if (kind === 'featured') return wrap(`<path d="M160 26l17 36 39 5-28 27 7 39-35-19-35 19 7-39-28-27 39-5z" fill="var(--warn)"/><circle cx="160" cy="86" r="13" fill="#fff"/>`);
    if (kind === 'launch') return wrap(`<path d="M160 22c26 18 36 44 32 76l-32 22-32-22c-4-32 6-58 32-76z" fill="var(--blu)"/><circle cx="160" cy="66" r="13" fill="#fff"/><path d="M128 112l-16 26 24-8M192 112l16 26-24-8" fill="var(--warn)"/><path d="M152 128h16l-8 18z" fill="var(--ok)"/>`);
    if (kind === 'year') return wrap(`${box(92, 36, 136, 104, '#fff')}<rect x="92" y="36" width="136" height="28" rx="16" fill="var(--blu)"/><g fill="var(--ice)"><rect x="108" y="78" width="22" height="16" rx="5"/><rect x="140" y="78" width="22" height="16" rx="5"/><rect x="172" y="78" width="22" height="16" rx="5"/><rect x="204" y="78" width="14" height="16" rx="5"/></g><path d="M122 122l10 10 18-20" fill="none" stroke="var(--ok)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (kind === 'coach') return wrap(`<circle cx="126" cy="66" r="24" fill="var(--blu)"/><circle cx="196" cy="66" r="24" fill="var(--ok)"/><path d="M92 138c4-24 18-36 34-36s30 12 34 36M162 138c4-24 18-36 34-36s30 12 34 36" fill="var(--ice)"/>`);
    if (kind === 'plus') return wrap(`<path d="M66 128c40-8 62-30 78-58 12-21 30-36 56-44" fill="none" stroke="var(--blu)" stroke-width="8" stroke-linecap="round"/><path d="M182 22h30v30" fill="none" stroke="var(--ok)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="84" cy="122" r="12" fill="var(--warn)"/><circle cx="146" cy="78" r="12" fill="var(--blu)"/>`);
    if (kind === 'enterprise') return wrap(`${box(104, 52, 52, 88, 'var(--blu)')}${box(166, 30, 52, 110, 'var(--ok)')}<g fill="#fff" opacity=".85"><rect x="116" y="66" width="12" height="10" rx="3"/><rect x="134" y="66" width="12" height="10" rx="3"/><rect x="178" y="46" width="12" height="10" rx="3"/><rect x="196" y="46" width="12" height="10" rx="3"/><rect x="178" y="66" width="12" height="10" rx="3"/><rect x="196" y="66" width="12" height="10" rx="3"/></g>`);
    // tier generico: gradini crescenti
    return wrap(`<rect x="70" y="112" width="44" height="28" rx="8" fill="var(--ice)"/><rect x="122" y="88" width="44" height="52" rx="8" fill="var(--blu)" opacity=".65"/><rect x="174" y="62" width="44" height="78" rx="8" fill="var(--blu)"/><path d="M84 100l52-24 52-26" fill="none" stroke="var(--ok)" stroke-width="6" stroke-linecap="round"/><path d="M172 44h20v20" fill="none" stroke="var(--ok)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  function scTierBullets(t) {
    const b = [`Fino a <b>${t.clients}</b> clienti`];
    if (t.seats) b.push(`${t.seats} ${t.seats === 1 ? 'collaboratore incluso' : 'collaboratori inclusi'}`);
    b.push(t.ai === 0 ? 'Assistente AI <b>incluso</b>' : t.ai == null ? 'Assistente AI non disponibile in questo piano' : `Assistente AI a ${eur(t.ai)}/mese`);
    if (t.brand) b.push('App con il tuo logo <b>inclusa</b>');
    return b;
  }
  function scAiPreview() {
    return `<div class="scPrev"><b>Come lavorerà la triangolazione</b><span>Esempio: la tua AI legge sonno Oura, diario e note della consulenza e propone l'aggiornamento della settimana; tu approvi prima che il cliente lo veda.</span><span>${scChip('Esempio illustrativo', 'off')} ${scChip('Triangolazione in arrivo', 'soon')}</span></div>`;
  }

  /* ---------------- Abbonamento: piano a moduli ---------------- */
  let SEL = null, TEAM = null;
  async function planBox(box) {
    const { sb } = dc(); await Promise.all([load(), loadPrices()]);
    if (!P || P.off) { box.innerHTML = '<h2 style="font-size:18px;margin-top:0">Il tuo piano</h2><p class="note">Il listino a moduli si attiva con il prossimo aggiornamento del database.</p>'; return; }
    const S = P.sub || {};
    if (isOwner()) { // l'owner vede e può cambiare il tipo di account come ogni professionista (resta tutto incluso e gratuito)
      if (!SEL) SEL = { modules: ['training', 'nutrition'], tier: 'team', addons: [], accountType: P.account_type || 'singolo', company: Object.assign({ name: '', logo: '', desc: '', site: '' }, P.company || {}) };
      const E = PRICES.enterprise || {}; const ent = SEL.accountType === 'enterprise'; const changed = (SEL.accountType || 'singolo') !== (P.account_type || 'singolo');
      box.innerHTML = `<h2 style="font-size:18px;margin-top:0">Il tuo piano</h2><p><span class="bzOk">Account proprietario</span>: tutto incluso e gratuito, moduli Allenamento e Nutrizione, assistente AI senza limiti, logo e collaboratori.</p>
      <h3 style="font-size:15px;margin:6px 0 0">Tipo di account</h3>
      <div class="bzT">
        <button type="button" data-bz="atype:singolo" class="${!ent ? 'on' : ''}"><b>Professionista singolo</b><small>La vetrina presenta te: nome, foto, bio, recensioni, servizi</small><span class="pr">per te: gratuito</span></button>
        <button type="button" data-bz="atype:enterprise" class="${ent ? 'on' : ''}"><b>Azienda / Enterprise</b><small>Vetrina aziendale: brand, servizi, team, recensioni aggregate, lead smistati</small><span class="pr">listino ${eur(E.base_month)}/mese + ${eur(E.seat_month)} a collaboratore · per te: gratuito</span></button>
      </div>
      ${ent ? `<div class="bzM"><div class="hd"><b>Dati azienda</b><span class="bzTag">vetrina aziendale</span></div>
        <div class="bzRow"><img class="bzLogo" id="bzCoI" src="${esc(SEL.company.logo)}" alt="" ${SEL.company.logo ? '' : 'hidden'}><label>Logo azienda<input type="file" id="bzCoF" accept="image/png,image/jpeg,image/webp"></label></div>
        <label>Nome azienda<input id="bzCoN" maxlength="80" value="${esc(SEL.company.name)}" placeholder="es. Studio Forma"></label>
        <label>Descrizione azienda<textarea id="bzCoD" rows="3" maxlength="2000" placeholder="Chi siete, cosa fate, per chi">${esc(SEL.company.desc)}</textarea></label>
        <label>Sito o contatto<input id="bzCoS" maxlength="200" value="${esc(SEL.company.site)}" placeholder="es. studioforma.it"></label>
        <p class="note">Nella vetrina aziendale compaiono i collaboratori attivi con la loro scheda. Li gestisci da <a href="#collaboratori">Collaboratori</a>.</p></div>` : ''}
      <p class="note">Tipo attuale: <b>${(P.account_type || 'singolo') === 'enterprise' ? 'Azienda / Enterprise' : 'Professionista singolo'}</b>. Il cambio avviene solo quando salvi e confermi; clienti e dati non cambiano.</p>
      <div class="ch-err" id="bzPlErr" role="alert"></div>
      <div class="bzA"><button class="btn" type="button" data-bz="save">${changed ? 'Salva il tipo di account' : 'Salva'}</button><a class="btn ghost" href="#owner">Apri l'Area Owner</a></div>`;
      const cf = $('bzCoF'); if (cf) cf.onchange = async e => { const f = e.target.files[0]; if (!f) return; const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(f); }); const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const sc = Math.min(256 / img.width, 256 / img.height); x.drawImage(img, (256 - img.width * sc) / 2, (256 - img.height * sc) / 2, img.width * sc, img.height * sc); SEL.company.logo = c.toDataURL('image/png'); const im = $('bzCoI'); im.src = SEL.company.logo; im.hidden = false; };
      return;
    }
    if (P.team) { box.innerHTML = `<h2 style="font-size:18px;margin-top:0">Il tuo piano</h2><p>Fai parte dello studio di <b>${esc(P.team.owner)}</b>. ${P.team.billing === 'self' ? 'Il tuo posto lo paghi tu: ' + eur((PRICES.extras || {}).seat_self) + ' al mese.' : 'Il tuo posto lo paga lo studio.'}</p><p class="note">Moduli attivi: ${mods().map(m => MOD[m]).join(' e ')}. Li decide lo studio.</p><a class="btn ghost" href="#collaboratori">Vedi studio</a>`; return; }
    if (!TEAM) { const t = await sb.rpc('team_list'); TEAM = t.error ? [] : (t.data || []); }
    if (!SEL) SEL = { modules: (S.modules || ['training', 'nutrition']).slice(), tier: S.tier || 'start', addons: (S.addons || []).slice(), accountType: P.account_type || 'singolo', company: Object.assign({ name: '', logo: '', desc: '', site: '' }, P.company || {}) };
    const pr = priceOf(SEL, TEAM), T = pr.T, X = PRICES.extras || {};
    const left = S.trial_end ? Math.ceil((new Date(S.trial_end) - Date.now()) / 864e5) : 0;
    const st = S.status === 'active' ? `<span class="bzOk">Attivo${S.current_end ? ' fino al ' + fmtD(S.current_end) : ''}</span>` : S.status === 'expired' ? '<span class="bzW">Scaduto</span>' : left > 0 ? `Prova gratuita: ${left === 1 ? 'manca 1 giorno' : 'mancano ' + left + ' giorni'}` : '<span class="bzW">Prova terminata</span>';
    const over = T.clients && S.clients > T.clients;
    const E = PRICES.enterprise || {}; const ent = SEL.accountType === 'enterprise';
    const acctCard = `<h3 style="font-size:15px;margin:6px 0 0">Tipo di account</h3>
      <div class="scGrid">
        <button type="button" data-bz="atype:singolo" class="scCard ${!ent ? 'on' : ''}"><span class="scIll">${scIll('coach')}</span><span class="scBody"><h4>Professionista singolo</h4><p class="scSub">La vetrina presenta te: nome, foto, bio, recensioni, servizi</p><p class="scPrice">da ${eur(((PRICES.tiers.find(t => t.id === 'start') || {}).one) || 0)}<small>/mese</small></p><span class="scFoot">${(P.account_type || 'singolo') !== 'enterprise' ? scChip('Tipo attuale', 'ok') : scChip('Non attivo', 'off')}${!ent ? scChip('Selezionato') : ''}</span></span></button>
        <button type="button" data-bz="atype:enterprise" class="scCard ${ent ? 'on' : ''}"><span class="scIll">${scIll('enterprise')}</span><span class="scBody"><h4>Azienda / Enterprise</h4><p class="scSub">Vetrina aziendale: brand, servizi, team, recensioni aggregate, lead smistati</p><p class="scPrice">${eur(E.base_month)}<small>/mese + ${eur(E.seat_month)} a collaboratore</small></p><span class="scFoot">${(P.account_type || 'singolo') === 'enterprise' ? scChip('Tipo attuale', 'ok') : scChip('Non attivo', 'off')}${ent ? scChip('Selezionato') : ''}</span></span></button>
      </div>
      ${ent ? `<div class="bzM"><div class="hd"><b>Dati azienda</b><span class="bzTag">vetrina aziendale</span></div>
        <div class="bzRow"><img class="bzLogo" id="bzCoI" src="${esc(SEL.company.logo)}" alt="" ${SEL.company.logo ? '' : 'hidden'}><label>Logo azienda<input type="file" id="bzCoF" accept="image/png,image/jpeg,image/webp"></label></div>
        <label>Nome azienda<input id="bzCoN" maxlength="80" value="${esc(SEL.company.name)}" placeholder="es. Studio Forma"></label>
        <label>Descrizione azienda<textarea id="bzCoD" rows="3" maxlength="2000" placeholder="Chi siete, cosa fate, per chi">${esc(SEL.company.desc)}</textarea></label>
        <label>Sito o contatto<input id="bzCoS" maxlength="200" value="${esc(SEL.company.site)}" placeholder="es. studioforma.it"></label>
        <p class="note">Nella vetrina aziendale compaiono i collaboratori attivi con la loro scheda. Li gestisci da <a href="#collaboratori">Collaboratori</a>.</p></div>` : ''}`;
    const tierBlock = ent ? `<h3 style="font-size:15px;margin:6px 0 0">Canone azienda</h3>
      <div class="bzM"><div class="hd"><b>Enterprise</b><span class="bzTag">${pr.seats} ${pr.seats === 1 ? 'collaboratore attivo' : 'collaboratori attivi'}</span></div>
      <p class="note">${(E.features || []).map(esc).join(' · ')}</p>
      <p class="note">Canone ${eur(E.base_month)} al mese (${eur(E.base_year)} all'anno) + ${eur(E.seat_month)} al mese per collaboratore attivo (${eur(E.seat_year)} all'anno). Assistente AI e app con il logo inclusi.</p></div>` : `<h3 style="font-size:15px;margin:6px 0 0">Clienti</h3>
      <div class="scGrid">${PRICES.tiers.map(t => `<button type="button" data-bz="tier:${t.id}" class="scCard ${SEL.tier === t.id ? 'on' : ''}"><span class="scIll">${scIll('tier')}</span><span class="scBody"><h4>${esc(t.name)}</h4><p class="scSub">Fascia clienti e funzioni del piano</p>${t.one ? `<p class="scPrice">${eur(SEL.modules.length > 1 ? (t.both == null ? t.one * 2 : t.both) : t.one)}<small>/mese${SEL.modules.length > 1 ? ' · 2 moduli' : ' · 1 modulo'}</small></p><p class="scSub">Da ${eur(t.one)}/mese con un modulo</p>` : `<p class="scPrice">Gratis<small> · un solo modulo</small></p>`}${scBul(scTierBullets(t))}<span class="scFoot">${S.tier === t.id ? scChip('Piano attuale', 'ok') : scChip('Non attivo', 'off')}${SEL.tier === t.id ? scChip('Selezionato') : ''}</span></span></button>`).join('')}</div>
      ${over ? `<p class="bzW">Hai ${S.clients} clienti: la fascia ${esc(T.name)} ne copre ${T.clients}.</p>` : ''}`;
    box.innerHTML = `<h2 style="font-size:18px;margin-top:0">Il tuo piano</h2>
      <p>${st} · ${S.clients || 0} clienti attivi${ent ? ' · <span class="bzTag">Azienda</span>' : ''}</p>
      ${acctCard}
      <h3 style="font-size:15px;margin:6px 0 0">Moduli</h3>
      <div class="scGrid">${Object.entries(MOD).map(([k, l]) => `<button type="button" data-bz="mod:${k}" class="scCard ${SEL.modules.includes(k) ? 'on' : ''}" aria-pressed="${SEL.modules.includes(k)}"><span class="scIll">${scIll(k)}</span><span class="scBody"><h4>${l}</h4>${scBul(k === 'training' ? ['Schede ed esercizi', 'Esecuzioni e modelli'] : ['Piani alimentari e integrazione', 'Diario e ricettario'])}<span class="scFoot">${SEL.modules.includes(k) ? scChip('Attivo', 'ok') : scChip('Non attivo', 'off')}</span></span></button>`).join('')}</div>
      ${SEL.modules.includes('nutrition') && !S.nut_decl ? declHtml(null) : ''}
      <p class="note">Presi insieme costano circa il 20% in meno. Il modulo che non prendi sparisce, per te e per i tuoi clienti.</p>
      ${tierBlock}
      <h3 style="font-size:15px;margin:6px 0 0">Servizi extra</h3>
      ${(() => { const byokIncl = ['pro', 'studio', 'team'].includes(T.id) || ent; const byokOn = SEL.addons.includes('byok') || byokIncl; const bp = (PRICES.byok || {}).pro_addon_month; const bpy = (PRICES.byok || {}).pro_addon_year;
        const card = (ill, title, sub, priceHtml, bullets, foot, wide) => `<div class="scCard ${wide ? 'wide' : ''}" style="cursor:default"><span class="scIll">${scIll(ill)}</span><span class="scBody"><h4>${title}</h4><p class="scSub">${sub}</p>${priceHtml}${scBul(bullets)}<span class="scFoot">${foot}</span></span></div>`;
        const tog = (key, on, dis, label) => `<label class="scCta ${dis ? 'dis' : ''}"><input type="checkbox" data-bz="add:${key}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}> ${label}</label>`;
        return `<div class="scGrid">
        ${card('ai', 'La tua AI', 'Claude, ChatGPT, Gemini e Grok collegati a Meridian', byokIncl ? `<p class="scPrice">Inclusa<small> nel tuo piano</small></p>` : `<p class="scPrice">${eur(bp)}<small>/mese${bpy ? ' · ' + eur(bpy) + '/anno' : ''}</small></p>`, ['Assistente, Coach AI e generazioni con la <b>tua chiave</b> e il tuo modello', 'Collegamento guidato con <b>Prova connessione</b> in Aspetto → La tua AI', 'Triangolazione di CRM, consulenze, WhatsApp e dati app per aggiornare il percorso ' + scChip('In arrivo', 'soon')], (byokIncl ? scChip('Inclusa', 'ok') : byokOn ? scChip('Attiva', 'ok') : scChip('Non attiva', 'off')) + (byokIncl ? '<button class="scCta ghost" type="button" data-bz="byokopen">Gestisci la tua AI</button>' : tog('byok', byokOn, false, byokOn ? 'Attiva — tocca per disattivare' : 'Attiva la tua AI')), true)}
        ${scAiPreview()}
        ${card('ai', 'Assistente AI per i tuoi clienti', 'Messaggio del mattino, Coach AI in chat e generazioni', T.ai === 0 ? '<p class="scPrice">Incluso<small> nel piano</small></p>' : T.ai == null ? '<p class="scPrice">—<small> non nel piano gratis</small></p>' : `<p class="scPrice">${eur(T.ai)}<small>/mese</small></p>`, ['Messaggi e generazioni per i tuoi clienti', 'Si attiva sul piano che scegli qui sopra'], (T.ai === 0 ? scChip('Incluso', 'ok') : SEL.addons.includes('ai') ? scChip('Attivo', 'ok') : scChip('Non attivo', 'off')) + tog('ai', SEL.addons.includes('ai') || T.ai === 0, T.ai === 0 || T.ai == null, T.ai === 0 ? 'Incluso' : T.ai == null ? 'Non disponibile' : SEL.addons.includes('ai') ? 'Attivo' : 'Attiva'))}
        ${card('brand', 'App con il tuo logo', 'Logo, nome e colore tuoi nell’app dei clienti', T.brand ? '<p class="scPrice">Inclusa<small> nel piano</small></p>' : `<p class="scPrice">${eur(X.brand)}<small>/mese</small></p>`, ['Icona e intestazione con il tuo brand', 'Vale anche per i clienti dei collaboratori'], (T.brand ? scChip('Inclusa', 'ok') : SEL.addons.includes('brand') ? scChip('Attiva', 'ok') : scChip('Non attiva', 'off')) + tog('brand', SEL.addons.includes('brand') || T.brand, !!T.brand, T.brand ? 'Inclusa' : SEL.addons.includes('brand') ? 'Attiva' : 'Attiva'))}
        ${card('featured', 'In evidenza in “Trova il tuo coach”', 'Più visibilità per chi cerca un professionista', `<p class="scPrice">${eur(X.featured)}<small>/mese</small></p>`, ['Profilo in evidenza nell’elenco pubblico', S.featured_until && new Date(S.featured_until) > new Date() ? 'Attivo fino al ' + fmtD(S.featured_until) : 'Si attiva con il salvataggio del piano'], (SEL.addons.includes('featured') ? scChip('Attivo', 'ok') : scChip('Non attivo', 'off')) + tog('featured', SEL.addons.includes('featured'), false, SEL.addons.includes('featured') ? 'Attivo' : 'Attiva'))}
        ${card('launch', 'Pacchetto lancio', 'Per partire con visibilità', `<p class="scPrice">${eur(X.launch)}<small> una volta</small></p>`, ['30 giorni in evidenza', '3 storie Instagram e richiesta recensioni'], (SEL.addons.includes('launch') ? scChip('Selezionato', 'ok') : scChip('Non attivo', 'off')) + tog('launch', SEL.addons.includes('launch'), false, SEL.addons.includes('launch') ? 'Selezionato' : 'Aggiungi'))}
        ${card('year', 'Pagamento annuale', 'Un solo pagamento per tutto l’anno', ent ? `<p class="scPrice">${eur(E.base_year)}<small>/anno + ${eur(E.seat_year)} a collaboratore</small></p>` : `<p class="scPrice">${eur(pr.year)}<small>/anno invece di ${eur(pr.month * 12)}</small></p>`, [ent ? 'Canone azienda annuale' : `Paghi ${(X.year_months || 10)} mesi su 12`, ent ? '' : `Risparmi ${eur(Math.max(0, pr.month * 12 - pr.year))} all’anno`].filter(Boolean), (SEL.addons.includes('year') ? scChip('Annuale attivo', 'ok') : scChip('Mensile', 'off')) + tog('year', SEL.addons.includes('year'), false, SEL.addons.includes('year') ? 'Annuale' : 'Passa all’annuale'))}
        </div>`; })()}
      <div class="bzTot"><b>${eur(SEL.addons.includes('year') ? pr.year : pr.month)}</b><span>${SEL.addons.includes('year') ? "all'anno" : 'al mese'}${pr.once ? ' + ' + eur(pr.once) + ' una volta' : ''}${pr.rows.length > 1 ? ' · ' + pr.rows.map(r => esc(r[0]) + ' ' + eur(r[1])).join(' + ') : ''}</span></div>
      <div class="ch-err" id="bzPlErr" role="alert"></div>
      <div class="bzA"><button class="btn" type="button" data-bz="save">${S.requested_at ? 'Aggiorna la richiesta' : 'Scegli questo piano'}</button></div>
      <p class="note">I pagamenti online non sono ancora attivi: la scelta cambia subito i moduli che vedi, l'attivazione a pagamento te la conferma Davide.${S.requested_at ? ' Ultima richiesta: ' + fmtD(S.requested_at) + '.' : ''}</p>`;
    const cf = $('bzCoF'); if (cf) cf.onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(f); });
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const sc = Math.min(256 / img.width, 256 / img.height);
      x.drawImage(img, (256 - img.width * sc) / 2, (256 - img.height * sc) / 2, img.width * sc, img.height * sc);
      SEL.company.logo = c.toDataURL('image/png'); const im = $('bzCoI'); im.src = SEL.company.logo; im.hidden = false;
    };
  }
  async function planClick(e, box) {
    const b = e.target.closest('[data-bz]'); if (!b || !box.contains(b)) return; const [a, v] = b.dataset.bz.split(':');
    if (a === 'mod') { const i = SEL.modules.indexOf(v); if (i >= 0) { if (SEL.modules.length > 1) SEL.modules.splice(i, 1); } else SEL.modules.push(v); SEL.modules.sort((x, y) => x === 'training' ? -1 : 1); return planBox(box); }
    if (a === 'tier') { SEL.tier = v; return planBox(box); }
    if (a === 'atype') { SEL.accountType = v; if (v === 'enterprise') SEL.tier = 'team'; return planBox(box); }
    if (a === 'byokopen') { const t = document.querySelector('[data-xth]'); if (t) t.click(); else toast('Apri Aspetto dal menu account: sezione La tua AI.'); return; }
    if (a === 'add') { SEL.addons = b.checked ? [...new Set([...SEL.addons, v])] : SEL.addons.filter(x => x !== v); return planBox(box); }
    if (a === 'save') {
      if (isOwner()) { // owner: cambia solo il tipo di account, il piano resta tutto incluso e gratuito
        const typeChanged = (SEL.accountType || 'singolo') !== (P.account_type || 'singolo');
        if (typeChanged && !(await bzConfirm(SEL.accountType === 'enterprise' ? 'Passare ad account Azienda?' : 'Tornare a professionista singolo?', SEL.accountType === 'enterprise' ? 'La tua vetrina pubblica diventa aziendale: brand azienda in testa, servizi e team dei professionisti. I tuoi clienti e i tuoi dati non cambiano.' : 'La vetrina pubblica torna personale e il team non compare più. I collaboratori restano nel tuo studio e i dati non cambiano.', 'Conferma'))) return;
        const co = { name: ($('bzCoN') || {}).value != null ? $('bzCoN').value.trim() : SEL.company.name, logo: SEL.company.logo || '', desc: ($('bzCoD') || {}).value != null ? $('bzCoD').value.trim() : SEL.company.desc, site: ($('bzCoS') || {}).value != null ? $('bzCoS').value.trim() : SEL.company.site };
        if (SEL.accountType === 'enterprise' && co.name.length < 2) { $('bzPlErr').textContent = 'Per l\'account azienda serve il nome dell\'azienda.'; return; }
        b.disabled = true;
        const ra = await dc().sb.rpc('set_account_type', { p_type: SEL.accountType || 'singolo', p_company: co });
        if (ra.error) { b.disabled = false; $('bzPlErr').textContent = errTxt(ra.error); return; }
        P = null; SEL = null; await load(); apply(); toast('Tipo di account salvato.'); return planBox(box);
      }
      const decl = SEL.modules.includes('nutrition') && !(P.sub && P.sub.nut_decl) ? readDecl(box) : null;
      if (SEL.modules.includes('nutrition') && !decl && !(P.sub && P.sub.nut_decl)) { $('bzPlErr').textContent = 'Per Nutrizione scegli una delle voci della dichiarazione.'; return; }
      if (SEL.tier === 'free' && SEL.modules.length > 1) { $('bzPlErr').textContent = 'Il piano gratis ha un solo modulo.'; return; }
      const typeChanged = (SEL.accountType || 'singolo') !== (P.account_type || 'singolo');
      if (typeChanged && !(await bzConfirm(SEL.accountType === 'enterprise' ? 'Passare ad account Azienda?' : 'Tornare a professionista singolo?', SEL.accountType === 'enterprise' ? 'La tua vetrina pubblica diventa aziendale: brand azienda in testa, servizi e team dei professionisti. I tuoi clienti e i tuoi dati non cambiano.' : 'La vetrina pubblica torna personale e il team non compare più. I collaboratori restano nel tuo studio e i dati non cambiano.', 'Conferma'))) return;
      const co = { name: ($('bzCoN') || {}).value != null ? $('bzCoN').value.trim() : SEL.company.name, logo: SEL.company.logo || '', desc: ($('bzCoD') || {}).value != null ? $('bzCoD').value.trim() : SEL.company.desc, site: ($('bzCoS') || {}).value != null ? $('bzCoS').value.trim() : SEL.company.site };
      if (SEL.accountType === 'enterprise' && co.name.length < 2) { $('bzPlErr').textContent = 'Per l\'account azienda serve il nome dell\'azienda.'; return; }
      b.disabled = true;
      const ra = await dc().sb.rpc('set_account_type', { p_type: SEL.accountType || 'singolo', p_company: co });
      if (ra.error) { b.disabled = false; $('bzPlErr').textContent = errTxt(ra.error); return; }
      const r = await dc().sb.rpc('set_my_plan', { p_modules: SEL.modules, p_tier: SEL.accountType === 'enterprise' ? 'team' : SEL.tier, p_addons: SEL.addons, p_decl: decl });
      if (r.error) { b.disabled = false; $('bzPlErr').textContent = errTxt(r.error); return; }
      P = r.data; SEL = null; apply(); toast('Piano salvato: le sezioni sono già aggiornate.'); planBox(box);
    }
  }

  /* ---------------- Abbonamento: logo ed elenco pubblico ---------------- */
  async function brandBox(box) {
    const { sb, me } = dc(); await load(); const B = Object.assign({ on: false, name: '', logo: '', color: '#1572e8' }, (P && P.sub && P.sub.brand) || {});
    const sh = await sb.from('showcase').select('slug,published,data').eq('pro_id', me.id).maybeSingle(); const V = sh.data; const D = (V && V.data) || {};
    box.innerHTML = `<h2>App con il tuo logo</h2>
      <p class="note">I tuoi clienti (e quelli dei tuoi collaboratori) vedono il tuo logo, il tuo nome e il tuo colore nell'app e nell'icona quando la installano sul telefono.</p>
      <div class="bzRow"><img class="bzLogo" id="bzLgI" src="${esc(B.logo)}" alt="" ${B.logo ? '' : 'hidden'}><label>Logo (PNG o JPG, quadrato)<input type="file" id="bzLgF" accept="image/png,image/jpeg,image/webp"></label></div>
      <div class="bzRow"><label>Nome dell'app<input id="bzLgN" maxlength="40" value="${esc(B.name)}" placeholder="es. Anna Fit"></label><label style="flex:0 0 130px">Colore<input type="color" id="bzLgC" value="${esc(B.color || '#1572e8')}" style="width:100%;height:44px"></label></div>
      <label class="bzCk"><input type="checkbox" id="bzLgOn" ${B.on ? 'checked' : ''}> Mostra il mio marchio ai clienti</label>
      <div class="bzA"><button class="btn" type="button" data-bz="brand">Salva marchio</button></div>
      <h2 style="margin-top:8px">Trova il tuo coach</h2>
      ${V && V.published ? `<p class="note">La tua vetrina compare nell'elenco pubblico <a href="/trova" target="_blank" rel="noopener">${esc(location.host)}/trova</a>. Chi è In evidenza sta in cima con il bollino Consigliato.</p>
      <div class="bzRow"><label>Città<input id="bzCity" maxlength="40" value="${esc(D.city || '')}" placeholder="es. Milano"></label></div>
      <label class="bzCk"><input type="checkbox" id="bzOnline" ${D.online ? 'checked' : ''}> Seguo anche clienti online</label>
      <label class="bzCk"><input type="checkbox" id="bzListed" ${D.listed === false ? '' : 'checked'}> Mostra la mia vetrina nell'elenco</label>
      <div class="bzA"><button class="btn" type="button" data-bz="dir">Salva</button></div>` : '<p class="note">Per comparire nell\'elenco pubblico prima pubblica la tua <a href="#vetrina">Vetrina</a>.</p>'}`;
    let logo = B.logo;
    $('bzLgF').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(f); });
      const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'); const s = Math.min(192 / img.width, 192 / img.height);
      x.drawImage(img, (192 - img.width * s) / 2, (192 - img.height * s) / 2, img.width * s, img.height * s);
      logo = c.toDataURL('image/png'); $('bzLgI').src = logo; $('bzLgI').hidden = false;
    };
    box.onclick = async e => {
      const b = e.target.closest('[data-bz]'); if (!b) return;
      if (b.dataset.bz === 'brand') {
        const r = await sb.rpc('set_my_brand', { p: { on: $('bzLgOn').checked, name: $('bzLgN').value.trim(), color: $('bzLgC').value, logo } });
        if (r.error) return toast(errTxt(r.error)); toast('Marchio salvato'); await PLAN.reload();
      }
      if (b.dataset.bz === 'dir') {
        const data = Object.assign({}, D, { city: $('bzCity').value.trim(), online: $('bzOnline').checked, listed: $('bzListed').checked });
        const r = await sb.from('showcase').update({ data }).eq('pro_id', me.id); if (r.error) return toast(errTxt(r.error)); toast('Elenco aggiornato');
      }
    };
  }

  /* ---------------- Admin (Davide): professionisti e listino ---------------- */
  async function adminBox(box) {
    const { sb } = dc(); await load(); if (!isOwner()) { box.remove(); return; } // listino admin: solo proprietario, nessun riferimento per gli altri
    const a = await sb.rpc('is_admin'); if (a.error || a.data !== true) { box.remove(); return; }
    await loadPrices(); const r = await sb.rpc('admin_pros'); const L = r.data || [];
    const X = PRICES.extras || {};
    box.innerHTML = `<h2>Area Owner</h2><p class="note">${L.length} professionisti registrati. Utenti, attivazioni e fatturazione stanno nell'area dedicata.</p><div class="bzA"><a class="btn" href="#owner">Apri l'Area Owner</a></div>
      <h2 style="margin-top:10px">Admin: listino</h2>
      <div style="overflow-x:auto"><table><tr><th>Fascia</th><th>Clienti</th><th>Un modulo €</th><th>Entrambi €</th><th>AI €</th><th>Collaboratori</th></tr>${PRICES.tiers.map((t, i) => `<tr><td>${esc(t.name)}</td>${['clients', 'one', 'both', 'ai', 'seats'].map(f => `<td><input type="number" step="0.1" min="0" data-tp="${i}:${f}" value="${t[f] == null ? '' : t[f]}"></td>`).join('')}</tr>`).join('')}</table></div>
      <div class="bzRow">${[['seat_owner', 'Posto pagato dallo studio €'], ['seat_self', 'Collaboratore che paga lui €'], ['brand', 'Logo €'], ['featured', 'In evidenza €'], ['launch', 'Pacchetto lancio €'], ['year_months', 'Mesi pagati con l\'annuale']].map(x => `<label>${x[1]}<input type="number" step="0.1" min="0" data-xp="${x[0]}" value="${X[x[0]] == null ? '' : X[x[0]]}"></label>`).join('')}</div>
      <h2 style="margin-top:10px">Admin: listino Enterprise / Azienda</h2>
      <div class="bzRow">${[['base_month', 'Canone azienda €/mese'], ['base_year', 'Canone azienda €/anno'], ['seat_month', 'Collaboratore attivo €/mese'], ['seat_year', 'Collaboratore attivo €/anno']].map(x => `<label>${x[1]}<input type="number" step="0.01" min="0" data-ep="${x[0]}" value="${(PRICES.enterprise || {})[x[0]] == null ? '' : PRICES.enterprise[x[0]]}"></label>`).join('')}</div>
      <p class="note">Proposta di partenza: canone 149 €/mese (1.490 €/anno) + 19,90 €/mese per collaboratore attivo (199 €/anno). Modificabile qui.</p>
      <h2 style="margin-top:10px">Admin: listino clienti autonomi</h2>
      <div style="overflow-x:auto"><table><tr><th>Piano cliente</th><th>Mensile €</th><th>Annuale €</th><th>AI</th></tr>${((PRICES.client || {}).plans || []).map((pl, i) => `<tr><td>${esc(pl.name)}</td><td><input type="number" step="0.01" min="0" data-cp="${i}:month" value="${pl.month == null ? '' : pl.month}"></td><td><input type="number" step="0.01" min="0" data-cp="${i}:year" value="${pl.year == null ? '' : pl.year}"></td><td>${pl.ai ? 'sì' : 'no'}</td></tr>`).join('')}</table></div>
      <div class="bzRow"><label>Giorni di prova gratuita<input type="number" step="1" min="0" data-cp="trial" value="${(PRICES.client || {}).trial_days == null ? 14 : PRICES.client.trial_days}"></label></div>
      <h2 style="margin-top:10px">Admin: listino Collega la tua AI</h2>
      <div class="bzRow">${[['pro_addon_month', 'Add-on professionisti €/mese (Start)'], ['pro_addon_year', 'Add-on professionisti €/anno'], ['client_addon_month', 'Add-on clienti €/mese'], ['client_addon_year', 'Add-on clienti €/anno']].map(x => `<label>${x[1]}<input type="number" step="0.01" min="0" data-bp="${x[0]}" value="${(PRICES.byok || {})[x[0]] == null ? '' : PRICES.byok[x[0]]}"></label>`).join('')}</div>
      <p class="note">Inclusa da Pro in su e per i clienti Plus. Proposta di partenza: professionisti Start 9,90 €/mese, clienti 4,99 €/mese.</p>
      <div class="bzA"><button class="btn" data-ad="prices">Salva listino</button></div>`;
    box.onclick = async e => {
      const b = e.target.closest('[data-ad]'); if (!b) return; const [act, id] = b.dataset.ad.split(':');
      if (act === 'prices') {
        const tiers = PRICES.tiers.map(t => Object.assign({}, t)); box.querySelectorAll('[data-tp]').forEach(i => { const [n, f] = i.dataset.tp.split(':'); tiers[+n][f] = i.value === '' ? null : Number(i.value); });
        const extras = Object.assign({}, X); box.querySelectorAll('[data-xp]').forEach(i => extras[i.dataset.xp] = Number(i.value || 0));
        const cplans = ((PRICES.client || {}).plans || []).map(pl => Object.assign({}, pl)); let ctrial = (PRICES.client || {}).trial_days;
        box.querySelectorAll('[data-cp]').forEach(i => { const [n, f] = i.dataset.cp.split(':'); if (n === 'trial') ctrial = Number(i.value || 0); else if (cplans[+n]) cplans[+n][f] = i.value === '' ? null : Number(i.value); });
        const ent = Object.assign({}, PRICES.enterprise || {}); box.querySelectorAll('[data-ep]').forEach(i => ent[i.dataset.ep] = Number(i.value || 0));
        const byok = Object.assign({}, PRICES.byok || {}); box.querySelectorAll('[data-bp]').forEach(i => byok[i.dataset.bp] = Number(i.value || 0));
        const r1 = await sb.from('price_list').upsert([{ k: 'tiers', v: tiers, updated_at: new Date().toISOString() }, { k: 'extras', v: extras, updated_at: new Date().toISOString() }, { k: 'enterprise', v: ent, updated_at: new Date().toISOString() }, { k: 'client_plans', v: { trial_days: ctrial, plans: cplans }, updated_at: new Date().toISOString() }, { k: 'byok', v: byok, updated_at: new Date().toISOString() }]);
        if (r1.error) return toast(errTxt(r1.error)); PRICES = null; toast('Listino salvato'); return adminBox(box);
      }
      const r2 = await sb.rpc('admin_set_pro', { p_pro: id, p_action: act, p_days: 30 }); if (r2.error) return toast(errTxt(r2.error)); toast('Fatto'); adminBox(box);
    };
  }

  /* ---------------- codice coach del professionista ---------------- */
  async function codeBox(box) {
    const { me, prof } = dc(); await load();
    const code = (prof && prof.code) || (P && P.code) || '';
    const link = code ? location.origin + '/?coach=' + code : '';
    box.innerHTML = `<h2>Il tuo codice coach</h2>
      <p class="note">I clienti si collegano a te con questo codice o con il link: in registrazione, oppure da Abbonamento se usano già l'app (anche cambiando coach). Da quel momento vedi i loro dati; se si scollegano, perdi l'accesso e i dati restano loro.</p>
      <div class="bzRow"><label>Codice<input readonly value="${esc(code)}" style="font-weight:800;letter-spacing:2px"></label><label>Link di invito<input readonly value="${esc(link)}"></label></div>
      <div class="bzA"><button class="btn" type="button" data-cd="copy">Copia link</button><button class="btn ghost" type="button" data-cd="copycode">Copia codice</button><button class="btn ghost" type="button" data-cd="regen">Rigenera codice</button></div>
      <p class="note">Rigenerando, il vecchio codice e il vecchio link smettono di funzionare subito. I clienti già collegati restano collegati.</p>`;
    box.onclick = async e => {
      const b = e.target.closest('[data-cd]'); if (!b) return; const { sb } = dc();
      if (b.dataset.cd === 'copy' || b.dataset.cd === 'copycode') { try { await navigator.clipboard.writeText(b.dataset.cd === 'copy' ? link : code); toast('Copiato'); } catch (er) { toast(b.dataset.cd === 'copy' ? link : code); } return; }
      if (b.dataset.cd === 'regen') {
        if (!await bzConfirm('Rigenerare il codice?', 'Il vecchio codice e il vecchio link smettono di funzionare subito. I clienti già collegati restano collegati.', 'Rigenera')) return;
        const r = await sb.rpc('regen_my_code'); if (r.error) return toast(errTxt(r.error));
        if (dc().prof) dc().prof.code = r.data; toast('Nuovo codice: ' + r.data); codeBox(box);
      }
    };
  }

  /* ---------------- Abbonamento cliente: modalità, piani autonomi, coach ---------------- */
  let cPer = 'mese';
  async function clientBox(box) {
    const { sb } = dc(); await Promise.all([load(true), loadPrices()]);
    if (!P || P.off) { box.innerHTML = '<h2 style="font-size:18px;margin-top:0">Il tuo percorso</h2><p class="note">Le modalità cliente si attivano con il prossimo aggiornamento del database.</p>'; return; }
    const CP = PRICES.client || { trial_days: 14, plans: [] }; const S = P.csub || {}; const cp = PLAN.cplan;
    const coachCard = `<div class="scCard" style="cursor:default;margin:0"><span class="scIll">${scIll('coach')}</span><span class="scBody"><h4>Con il tuo coach</h4><p class="scSub">Accesso incluso tramite il professionista${P.coach && P.coach.name ? ': ' + esc(P.coach.name) : ''}</p><p class="scPrice">Incluso<small> nel percorso</small></p>${scBul(['Nessun costo aggiuntivo in app per te', 'Chat, check-in e piani seguiti dal coach', 'Funzioni secondo i moduli del tuo coach'])}<span class="scFoot">${PLAN.mode === 'coach' ? scChip('Modalità attiva', 'ok') : scChip('Non attiva', 'off')}</span></span></div>`;
    const aiCardC = (() => { const bp = (PRICES.byok || {}).client_addon_month, bpy = (PRICES.byok || {}).client_addon_year; const incl = cp === 'plus';
      return `<div class="scCard wide" style="cursor:default;margin:0"><span class="scIll">${scIll('ai')}</span><span class="scBody"><h4>La tua AI</h4><p class="scSub">Claude, ChatGPT, Gemini e Grok collegati al tuo percorso</p>${incl ? '<p class="scPrice">Inclusa<small> nel piano Plus</small></p>' : `<p class="scPrice">${eur(bp)}<small>/mese${bpy ? ' · ' + eur(bpy) + '/anno' : ''}</small></p>`}${scBul(['Coach AI e generazioni con la <b>tua chiave</b>', 'Collegamento guidato con <b>Prova connessione</b> in Aspetto → La tua AI', 'Triangolazione di dati app, consulenze e conversazioni per aggiornare il percorso ' + scChip('In arrivo', 'soon')])}${scAiPreview()}<span class="scFoot">${incl ? scChip('Inclusa', 'ok') : scChip('Add-on', 'off')}<button class="scCta ${incl ? 'ghost' : ''}" type="button" data-cl="byokopen">${incl ? 'Gestisci la tua AI' : 'Attiva la tua AI'}</button></span></span></div>`; })();
    const planCard = pl => {
      const pr = cPer === 'anno' ? pl.year : pl.month; const cur = cp === pl.id;
      const st = cur ? (S.status === 'trial' ? `<span class="bzOk">Prova attiva fino al ${fmtD(S.trial_end)}</span>` : `<span class="bzOk">Attivo${S.current_end ? ' fino al ' + fmtD(S.current_end) : ''}</span>`)
        : S.status === 'pending' && S.plan === pl.id ? '<span class="bzW">Richiesta inviata: te la conferma Davide</span>' : '';
      const feats = (pl.features && pl.features.length) ? pl.features.map(esc) : ['Schede e piani in autonomia', pl.ai ? 'Assistente AI <b>incluso</b>' : 'Dati salute e progressi sempre con te'];
      const save = (pl.month && pl.year && pl.month * 12 > pl.year) ? Math.round((1 - pl.year / (pl.month * 12)) * 100) : 0;
      return `<div class="scCard ${cur ? 'on' : ''}" style="cursor:default;margin:0"><span class="scIll">${scIll(pl.ai || pl.id === 'plus' ? 'plus' : 'tier')}</span><span class="scBody"><h4>${esc(pl.name)}</h4><p class="scSub">${pl.ai || pl.id === 'plus' ? 'Autonomia completa con assistente AI' : 'Per usare l’app da solo, con i tuoi dati sempre leggibili'}</p><p class="scPrice">${eur(pr)}<small>${cPer === 'anno' ? '/anno' : '/mese'}</small></p>${cPer === 'anno' && save ? `<p class="scSub">${scChip('Annuale: −' + save + '% vs mensile', 'ok')}</p>` : ''}${scBul(feats)}<span class="scFoot">${cur ? scChip(S.status === 'trial' ? 'Prova attiva' : 'Attivo', 'ok') : S.status === 'pending' && S.plan === pl.id ? scChip('Richiesta inviata', 'soon') : scChip('Non attivo', 'off')}${st}${cur ? '' : `<button class="scCta" type="button" data-cl="plan:${pl.id}">${S.trial_used ? 'Richiedi attivazione' : 'Prova gratis ' + (CP.trial_days || 14) + ' giorni'}</button>`}</span></span></div>`;
    };
    if (PLAN.mode === 'coach') {
      box.innerHTML = `<h2 style="font-size:18px;margin-top:0">Il tuo percorso</h2>
        <p>Il tuo coach: <b>${esc((P.coach && P.coach.name) || '–')}</b> · modalità <b>con coach</b></p>
        ${coachCard}
        ${aiCardC}
        <h3 style="font-size:15px;margin:6px 0 0">Cambia coach</h3>
        <div class="bzRow"><label>Codice del nuovo coach<input id="bzCC" maxlength="12" style="text-transform:uppercase" placeholder="es. 4F9A2C"></label><button class="btn" type="button" data-cl="link">Collegami</button></div>
        <h3 style="font-size:15px;margin:6px 0 0">Usa l'app in autonomia</h3>
        <p class="note">Se non continui il percorso, puoi usare l'app da solo a costo ridotto (Autonomo Base ${eur(((CP.plans || [])[0] || {}).month)}/mese, Plus ${eur(((CP.plans || [])[1] || {}).month)}/mese, prova gratuita ${CP.trial_days || 14} giorni). Scollegandoti, il coach non vedrà più i tuoi dati; i tuoi dati restano tuoi e hai 30 giorni di grazia per decidere.</p>
        <div class="bzA"><button class="btn ghost" type="button" data-cl="unlink">Scollegati e passa ad autonomo</button></div>
        <div class="ch-err" id="bzCE" role="alert"></div>`;
    } else {
      const stTxt = cp === 'grace' ? `<span class="bzW">Periodo di grazia fino al ${fmtD(S.grace_until)}</span>: i tuoi dati restano leggibili; attiva un piano o collegati a un coach per continuare a creare.`
        : cp === 'none' ? (S.status === 'pending' ? '<span class="bzW">Richiesta di attivazione inviata</span>: te la conferma Davide.' : 'Nessun piano attivo: i tuoi dati restano leggibili. Attiva un piano per continuare a creare schede e usare le funzioni.')
        : S.status === 'trial' ? `Prova gratuita attiva fino al ${fmtD(S.trial_end)}.` : `Piano attivo${S.current_end ? ' fino al ' + fmtD(S.current_end) : ''}.`;
      box.innerHTML = `<h2 style="font-size:18px;margin-top:0">Il tuo percorso</h2>
        <p>Modalità <b>autonoma</b> (senza coach). ${stTxt}</p>
        <h3 style="font-size:15px;margin:6px 0 0">Piani per chi usa l'app da solo</h3>
        <div class="bzTabs"><button type="button" data-cl="per:mese" class="${cPer === 'mese' ? 'on' : ''}">Mensile</button><button type="button" data-cl="per:anno" class="${cPer === 'anno' ? 'on' : ''}">Annuale</button></div>
        <div class="scGrid">${(CP.plans || []).map(planCard).join('')}</div>
        ${aiCardC}
        <p class="note">Prova gratuita di ${CP.trial_days || 14} giorni su entrambi. I pagamenti online non sono ancora attivi: dopo la prova l'attivazione te la conferma Davide. Senza piano attivo puoi comunque leggere tutti i tuoi dati storici.</p>
        ${coachCard}
        <h3 style="font-size:15px;margin:6px 0 0">Hai un coach?</h3>
        <div class="bzRow"><label>Codice del tuo coach<input id="bzCC" maxlength="12" style="text-transform:uppercase" placeholder="es. 4F9A2C"></label><button class="btn" type="button" data-cl="link">Collegami</button></div>
        <p class="note">Oppure cerca un professionista in <a href="#trova">Trova il tuo coach</a>. Collegandoti, il coach potrà vedere i tuoi dati in app per seguirti; puoi scollegarti quando vuoi.</p>
        <div class="ch-err" id="bzCE" role="alert"></div>`;
    }
    box.onclick = async e => {
      const b = e.target.closest('[data-cl]'); if (!b) return; const [a, v] = b.dataset.cl.split(':');
      if (a === 'per') { cPer = v; return clientBox(box); }
      if (a === 'byokopen') { const t = document.querySelector('[data-xth]'); if (t) t.click(); else toast('Apri Aspetto dal menu account: sezione La tua AI.'); return; }
      if (a === 'link') { const ok = await askLinkCoach(($('bzCC') || {}).value); if (!ok && $('bzCE')) $('bzCE').textContent = ''; return; }
      if (a === 'unlink') {
        if (!await bzConfirm('Passare alla modalità autonoma?', `Il tuo coach ${(P.coach && P.coach.name) || ''} non potrà più vedere i tuoi dati da questo momento. I tuoi dati restano tuoi, non perdi nulla: hai 30 giorni di grazia per collegarti a un altro coach o attivare un piano autonomo.`, 'Scollegati')) return;
        const r = await sb.rpc('unlink_coach'); if (r.error) return toast(errTxt(r.error));
        toast('Modalità autonoma attiva'); setTimeout(() => location.reload(), 600); return;
      }
      if (a === 'plan') {
        b.disabled = true; const r = await sb.rpc('set_client_plan', { p_plan: v, p_period: cPer });
        if (r.error) { b.disabled = false; if ($('bzCE')) $('bzCE').textContent = errTxt(r.error); return; }
        toast(r.data && r.data.plan && r.data.plan !== 'none' ? 'Prova gratuita attivata' : 'Richiesta inviata'); await PLAN.reload(); clientBox(box);
      }
    };
  }
  let clObs = null;
  function hookClientSub() {
    const host = $('caSub'); if (!host || clObs) return;
    clObs = new MutationObserver(() => {
      if (isPro() || !dc().me || host.querySelector('#bzClient')) return;
      const h = host.querySelector('h1'); if (!h) return;
      const card = document.createElement('div'); card.id = 'bzClient'; card.className = 'c bzC'; card.style.marginBottom = '16px';
      card.innerHTML = '<p class="note">Carico il tuo percorso…</p>'; h.after(card); clientBox(card);
    });
    clObs.observe(host, { childList: true, subtree: true });
  }

  /* inserisce i riquadri dentro Abbonamento (disegnato da coachapp.js) al posto del vecchio "Il tuo piano" */
  let subObs = null;
  function hookSub() {
    const host = $('caSub'); if (!host || subObs) return;
    subObs = new MutationObserver(() => {
      if (!isPro() || host.querySelector('#bzPlan')) return;
      const h = [...host.querySelectorAll('h2')].find(x => /Il tuo piano/.test(x.textContent)); if (!h) return;
      const card = h.closest('.c'); if (!card) return;
      card.id = 'bzPlan'; card.classList.add('bzC'); card.innerHTML = '<p class="note">Carico il piano…</p>';
      card.addEventListener('click', e => planClick(e, card)); planBox(card);
      const br = document.createElement('div'); br.className = 'c bzC'; br.style.marginBottom = '16px'; card.after(br); brandBox(br);
      const cd = document.createElement('div'); cd.className = 'c bzC'; cd.style.marginBottom = '16px'; br.after(cd); codeBox(cd);
      const ad = document.createElement('div'); ad.className = 'c bzC bzAd'; ad.style.marginBottom = '16px'; cd.after(ad); adminBox(ad);
    });
    subObs.observe(host, { childList: true, subtree: true });
  }

  /* ---------------- Collaboratori ---------------- */
  let TL = null, MYCL = null, editId = null;
  async function drawTeam() {
    const box = $('bzTeam'); const { sb, me } = dc();
    if (!me || !isPro()) { box.innerHTML = '<h1>Collaboratori</h1><p class="sub">Entra come professionista per gestire il tuo studio.</p>'; return; }
    box.innerHTML = '<h1>Collaboratori</h1><p class="note">Carico…</p>';
    await Promise.all([load(true), loadPrices()]); const X = PRICES.extras || {};
    if (P.team) {
      box.innerHTML = `<h1>Collaboratori</h1><div class="bzC"><h2>Fai parte dello studio di ${esc(P.team.owner)}</h2>
        <p>${P.team.billing === 'self' ? `Paghi tu il tuo posto: ${eur(X.seat_self)} al mese, con fino a ${X.seat_self_clients || 20} clienti tuoi.` : 'Il tuo posto lo paga lo studio.'}</p>
        <p class="note">Usi i moduli dello studio (${mods().map(m => MOD[m]).join(' e ')}). Vedi solo i tuoi clienti; il titolare non legge le tue chat né i dati dei tuoi clienti.</p>
        <div class="bzA"><button class="btn ghost" type="button" data-tm="leave">Lascia lo studio</button></div></div>`;
      box.onclick = async e => { const b = e.target.closest('[data-tm="leave"]'); if (!b) return; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tocca di nuovo per confermare'; return; } const r = await sb.rpc('team_leave'); if (r.error) return toast(errTxt(r.error)); toast('Hai lasciato lo studio'); await PLAN.reload(); drawTeam(); };
      return;
    }
    const [t, c] = await Promise.all([sb.rpc('team_list'), sb.from('profiles').select('id,name').eq('pro_id', me.id).eq('role', 'client').order('name')]);
    if (t.error) { box.innerHTML = '<h1>Collaboratori</h1><p class="note">La sezione si attiva con il prossimo aggiornamento del database.</p>'; return; }
    TL = t.data || []; TEAM = TL; MYCL = c.data || [];
    const T = (PRICES.tiers || []).find(x => x.id === ((P.sub || {}).tier || 'start')) || {};
    const paid = TL.filter(x => x.billing === 'owner' && x.status !== 'paused').length;
    const studioMods = (P.sub && P.sub.modules) || mods();
    const link = code => location.origin + '/?ruolo=pro&team=' + code;
    box.innerHTML = `<h1>Collaboratori</h1>
      <p class="sub">Invita chi lavora con te. Ognuno ha il suo accesso e vede solo i clienti che gli assegni.</p>
      <div class="bzC"><p>Il tuo piano ${esc(T.name || '')} include ${T.seats || 0} ${T.seats === 1 ? 'posto' : 'posti'}. Ne usi ${paid} pagati dallo studio${paid > (T.seats || 0) ? `: ${paid - (T.seats || 0)} in più a ${eur(X.seat_owner)} al mese l'uno` : ''}.</p>
        <p class="note">Collaboratore autonomo: paga lui ${eur(X.seat_self)} al mese, ha fino a ${X.seat_self_clients || 20} clienti suoi e non pesa sul tuo piano.</p></div>
      <div class="bzC" id="bzInv"><h2>Invita un collaboratore</h2>
        <div class="bzRow"><label>Nome<input id="bzIN" maxlength="80"></label><label>Email<input id="bzIE" type="email" maxlength="120"></label><label>Ruolo<input id="bzIR" maxlength="60" placeholder="es. Preparatore atletico"></label></div>
        <div class="bzRow"><label>Chi paga il posto<select id="bzIB"><option value="owner">Lo studio (io)</option><option value="self">Il collaboratore</option></select></label></div>
        <p class="note" style="margin:0">Moduli che può usare</p>
        ${studioMods.map(m => `<label class="bzCk"><input type="checkbox" data-im="${m}" checked> ${MOD[m]}</label>`).join('')}
        <div class="bzA"><button class="btn" type="button" data-tm="invite">Crea invito</button></div></div>
      ${TL.length ? TL.map(m => `<div class="bzM"><div class="hd"><b>${esc(m.name || m.email || 'Collaboratore')}${m.role_label ? ' · <small>' + esc(m.role_label) + '</small>' : ''}</b>
          <span class="bzTag ${m.status === 'active' ? '' : 'off'}">${{ invited: 'Invitato', active: 'Attivo', paused: 'In pausa' }[m.status] || esc(m.status)}</span>
          <span class="bzTag">${m.billing === 'self' ? 'paga lui' : 'paga lo studio'}</span></div>
        <small class="note">${(m.modules || studioMods).filter(x => studioMods.includes(x)).map(x => MOD[x]).join(' e ') || 'nessun modulo'}${m.status !== 'invited' ? ` · ${m.clients} clienti` : ''}${m.email ? ' · ' + esc(m.email) : ''}</small>
        ${m.status === 'invited' ? `<p class="note">Mandagli questo link: si registra come professionista ed entra nel tuo studio. Codice <b>${esc(m.code)}</b>.</p><div class="bzRow"><input readonly value="${esc(link(m.code))}"><button class="btn ghost" type="button" data-tm="copy:${m.id}">Copia link</button></div>` : ''}
        ${editId === m.id ? `<div class="bzG" style="gap:6px">${studioMods.map(x => `<label class="bzCk"><input type="checkbox" data-em="${x}" ${(m.modules || studioMods).includes(x) ? 'checked' : ''}> ${MOD[x]}</label>`).join('')}
          <label>Chi paga<select data-eb><option value="owner" ${m.billing === 'owner' ? 'selected' : ''}>Lo studio</option><option value="self" ${m.billing === 'self' ? 'selected' : ''}>Il collaboratore</option></select></label>
          <div class="bzA"><button class="btn" type="button" data-tm="esave:${m.id}">Salva</button><button class="btn ghost" type="button" data-tm="ecancel">Annulla</button></div></div>` : ''}
        ${m.status === 'active' ? `<div class="bzRow"><label>Assegna un tuo cliente<select data-mv="${m.member_id}"><option value="">Scegli…</option>${MYCL.map(x => `<option value="${x.id}">${esc(x.name || 'Senza nome')}</option>`).join('')}</select></label>
          ${(m.client_list || []).length ? `<label>Riprendi un suo cliente<select data-back="1"><option value="">Scegli…</option>${m.client_list.map(x => `<option value="${x.id}">${esc(x.name || 'Senza nome')}</option>`).join('')}</select></label>` : ''}</div>` : ''}
        <div class="bzA"><button class="btn ghost" type="button" data-tm="edit:${m.id}">Modifica</button>${m.status === 'active' ? `<button class="btn ghost" type="button" data-tm="pause:${m.id}">Metti in pausa</button>` : m.status === 'paused' ? `<button class="btn ghost" type="button" data-tm="resume:${m.id}">Riattiva</button>` : ''}<button class="btn ghost" type="button" data-tm="remove:${m.id}" style="color:var(--warn)">Rimuovi</button></div></div>`).join('') : '<p class="note">Nessun collaboratore per ora.</p>'}
      <p class="note">Spostando un cliente, chat, piani e schede già scritti restano a chi li ha creati; da quel momento il cliente parla con il nuovo professionista. In pausa il posto non è pagato dallo studio e il collaboratore torna sul suo piano personale.</p>`;
    box.onclick = teamClick; box.onchange = teamChange;
  }
  async function teamClick(e) {
    const b = e.target.closest('[data-tm]'); if (!b) return; const { sb, me } = dc(); const [a, id] = b.dataset.tm.split(':'); const M = TL && TL.find(x => String(x.id) === id);
    if (a === 'invite') {
      const ms = [...document.querySelectorAll('#bzInv [data-im]')].filter(i => i.checked).map(i => i.dataset.im); if (!ms.length) return toast('Scegli almeno un modulo');
      const all = ms.length === ((P.sub && P.sub.modules) || mods()).length;
      const r = await sb.from('team_members').insert({ owner_id: me.id, name: $('bzIN').value.trim(), email: $('bzIE').value.trim(), role_label: $('bzIR').value.trim(), billing: $('bzIB').value, modules: all ? null : ms });
      if (r.error) return toast(errTxt(r.error)); toast('Invito creato: copia il link e mandalo'); return drawTeam();
    }
    if (a === 'copy' && M) { const u = location.origin + '/?ruolo=pro&team=' + M.code; try { await navigator.clipboard.writeText(u); toast('Link copiato'); } catch (er) { toast(u); } return; }
    if (a === 'edit') { editId = M ? M.id : null; return drawTeam(); }
    if (a === 'ecancel') { editId = null; return drawTeam(); }
    if (a === 'esave' && M) {
      const card = b.closest('.bzM'); const ms = [...card.querySelectorAll('[data-em]')].filter(i => i.checked).map(i => i.dataset.em); if (!ms.length) return toast('Scegli almeno un modulo');
      const all = ms.length === ((P.sub && P.sub.modules) || mods()).length;
      const r = await sb.from('team_members').update({ modules: all ? null : ms, billing: card.querySelector('[data-eb]').value }).eq('id', M.id); if (r.error) return toast(errTxt(r.error)); editId = null; toast('Salvato'); return drawTeam();
    }
    if ((a === 'pause' || a === 'resume') && M) { const r = await sb.from('team_members').update({ status: a === 'pause' ? 'paused' : 'active' }).eq('id', M.id); if (r.error) return toast(errTxt(r.error)); return drawTeam(); }
    if (a === 'remove' && M) {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = M.clients ? `Ha ${M.clients} clienti: riprendili prima. Tocca per rimuovere` : 'Tocca di nuovo per rimuovere'; return; }
      const r = await sb.from('team_members').update({ status: 'removed' }).eq('id', M.id); if (r.error) return toast(errTxt(r.error)); toast('Rimosso'); return drawTeam();
    }
  }
  async function teamChange(e) {
    const s = e.target; if (!s.value) return; const { sb, me } = dc();
    const to = s.dataset.mv ? s.dataset.mv : s.dataset.back ? me.id : null; if (!to) return;
    s.disabled = true; const r = await sb.rpc('team_move_client', { p_client: s.value, p_to: to });
    if (r.error) { s.disabled = false; return toast(errTxt(r.error)); } toast('Cliente spostato'); if (window.COACHPRO && COACHPRO.load) COACHPRO.load(); drawTeam();
  }


  /* ---------------- Area Owner: utenti e fatturazione ---------------- */
  let OWN = null, ownTab = 'bill', ownDays = 30, ownTmr = null;
  const ST_LAB = { active: 'Attivo', trial: 'Prova', expired: 'Scaduto', canceled: 'Disdetto', pending: 'In attesa', paused: 'In pausa', ended: 'Terminato' };
  async function drawOwner() {
    const box = $('bzOwner'); if (!box) return; const { sb } = dc(); await load();
    if (!isOwner()) { box.innerHTML = ''; location.replace(isPro() ? '#dashboard' : '#oggi'); return; }
    if (!OWN) box.innerHTML = '<h1>Area Owner</h1><p class="note">Carico utenti e fatturazione…</p>';
    const [u, b] = await Promise.all([sb.rpc('owner_users'), sb.rpc('owner_billing', { p_days: ownDays })]);
    if (u.error) { box.innerHTML = `<h1>Area Owner</h1><p class="sub">Dati non disponibili: ${esc(errTxt(u.error))}. Se hai appena aggiornato il database, ricarica tra poco.</p>`; return; }
    // se la fatturazione fallisce, gli utenti restano visibili e l'errore è segnalato nella sua scheda
    OWN = { users: u.data, bill: b.error ? null : b.data, billErr: b.error ? errTxt(b.error) : '' }; ownRender();
    clearInterval(ownTmr); ownTmr = setInterval(() => { if (location.hash === '#owner') drawOwner(); else clearInterval(ownTmr); }, 60000);
  }
  function ownRender() {
    const box = $('bzOwner'); const U = OWN.users, B = OWN.bill;
    const kpi = (v, l, sub) => `<div class="bzKpi"><b>${v}</b><small>${l}${sub ? '<br>' + sub : ''}</small></div>`;
    const dPct = B && B.revenue_prev > 0 ? Math.round((B.revenue - B.revenue_prev) / B.revenue_prev * 100) : null;
    const bill = !B ? `<div class="bzC"><h3>Fatturazione non disponibile</h3><p class="note">Il calcolo della fatturazione ha risposto con un errore: ${esc(OWN.billErr || '')}. Utenti e abbonamenti qui sotto restano aggiornati; riprova con Aggiorna ora tra poco.</p><div class="bzA"><button type="button" class="btn ghost" data-ow="refresh">Aggiorna ora</button></div></div>` : `<div class="bzRow" style="align-items:center"><div class="bzTabs">${[[30, 'Mese'], [90, 'Trimestre'], [365, 'Anno']].map(([d, l]) => `<button type="button" data-ow="days:${d}" class="${ownDays === d ? 'on' : ''}">${l}</button>`).join('')}</div><span style="flex:1"></span><small class="note">Aggiornato alle ${new Date(B.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · si aggiorna da solo ogni minuto</small><button type="button" class="chip" data-ow="refresh">Aggiorna ora</button></div>
      <div class="bzKpis">${kpi(eur(B.mrr), 'MRR (ricavo mensile ricorrente)', B.active_subs + ' abbonamenti attivi')}${kpi(eur(B.revenue), 'Entrate nel periodo', dPct == null ? 'periodo precedente: ' + eur(B.revenue_prev) : (dPct >= 0 ? '+' : '') + dPct + '% vs periodo precedente')}${kpi(B.new_pros + B.new_clients, 'Nuovi iscritti nel periodo', B.new_pros + ' professionisti · ' + B.new_clients + ' clienti')}${kpi(B.churn, 'Disdette/scaduti nel periodo', B.expiring_7d + ' in scadenza entro 7 giorni')}${kpi(B.trial_subs, 'Prove gratuite in corso')}${kpi(eur(B.client_packages.monthly_equiv), 'Pacchetti coach→clienti (equivalente mensile)', B.client_packages.active + ' pacchetti attivi')}${B.clients ? kpi(eur(B.mrr_clients || 0), 'MRR clienti autonomi', B.clients.solo + ' autonomi · ' + B.clients.with_coach + ' con coach') : ''}${kpi(eur(B.mrr_singoli || 0), 'MRR professionisti singoli')}${kpi(eur(B.mrr_enterprise || 0), 'MRR Enterprise / Aziende', ((B.enterprise || {}).active || 0) + ' aziende attive · ' + ((B.enterprise || {}).collaborators || 0) + ' collaboratori')}</div>
      ${B.clients ? `<div class="bzC"><h3>Abbonamenti clienti autonomi</h3><p class="note">${B.clients.with_coach} clienti con coach · ${B.clients.solo} autonomi${B.clients.pending ? ' · ' + B.clients.pending + ' richieste da attivare' : ''}${B.clients.grace ? ' · ' + B.clients.grace + ' in periodo di grazia' : ''}. MRR totale ${eur(B.mrr)} = professionisti ${eur(B.mrr_pros || 0)} + clienti autonomi paganti ${eur(B.mrr_clients || 0)}${B.clients.coach_included ? ' (esclusi ' + B.clients.coach_included + ' abbonamenti di clienti con coach: accesso incluso nel percorso, non paganti autonomi)' : ''}.</p>${(B.clients.by_plan || []).length ? `<div style="overflow-x:auto"><table><tr><th>Piano cliente</th><th>Abbonamenti</th><th>Di cui in prova</th><th>MRR</th></tr>${B.clients.by_plan.map(t => `<tr><td>${esc(t.plan)}</td><td>${t.n}</td><td>${t.trial}</td><td>${eur(t.mrr)}</td></tr>`).join('')}</table></div>` : '<p class="note">Nessun abbonamento cliente autonomo attivo.</p>'}</div>` : ''}
      <div class="bzC"><h3>Singoli ed Enterprise</h3><p class="note">MRR professionisti ${eur(B.mrr_pros || 0)} = singoli ${eur(B.mrr_singoli || 0)} + enterprise ${eur(B.mrr_enterprise || 0)}. Account azienda registrati: ${(B.enterprise || {}).accounts || 0} · attivi ${(B.enterprise || {}).active || 0} · collaboratori attivi nelle aziende: ${(B.enterprise || {}).collaborators || 0}.</p></div>
      <div class="bzC"><h3>Abbonamenti attivi per piano</h3>${B.by_tier.length ? `<div style="overflow-x:auto"><table><tr><th>Piano</th><th>Abbonamenti</th><th>MRR</th></tr>${B.by_tier.map(t => `<tr><td>${esc(t.tier)}</td><td>${t.n}</td><td>${eur(t.mrr)}</td></tr>`).join('')}</table></div>` : '<p class="note">Nessun abbonamento a pagamento attivo: il MRR parte con le prime attivazioni.</p>'}</div>
      <div class="bzC"><h3>Pagamenti recenti</h3>${B.payments.length ? `<div style="overflow-x:auto"><table><tr><th>Data</th><th>Professionista</th><th>Importo</th><th>Stato</th><th>Dettaglio</th></tr>${B.payments.map(p => `<tr><td>${fmtD(p.paid_at)}</td><td>${esc(p.pro_name || '–')}</td><td>${eur(p.amount)}</td><td>${esc(p.status)}${p.source === 'stripe' ? ' · Stripe' : ''}</td><td><small>${esc(p.note || '')}</small></td></tr>`).join('')}</table></div>` : '<p class="note">Nessun pagamento registrato. Le attivazioni manuali (+30 giorni) registrano qui il pagamento di listino; per i pagamenti automatici serve collegare Stripe (chiavi da inserire nei secret, non in chat).</p>'}</div>`;
    const stSel = `<select data-owf="st"><option value="">Tutti gli stati</option>${['active', 'trial', 'expired', 'canceled'].map(x => `<option value="${x}">${ST_LAB[x]}</option>`).join('')}</select>`;
    const pros = `<div class="bzRow"><input data-owf="q" placeholder="Cerca nome o email" style="flex:2 1 200px">${stSel}<select data-owf="tier"><option value="">Tutti i piani</option>${['free', 'start', 'pro', 'studio', 'team'].map(x => `<option value="${x}">${x}</option>`).join('')}</select><select data-owf="atype"><option value="">Singoli e aziende</option><option value="singolo">Professionisti singoli</option><option value="enterprise">Enterprise / Aziende</option></select></div>
      <div style="overflow-x:auto"><table><tr><th>Professionista</th><th>Tipo</th><th>Registrato</th><th>Ultimo accesso</th><th>Piano</th><th>Stato</th><th>Clienti</th><th></th></tr>
      ${U.pros.map(p => `<tr data-owr="${esc(((p.name || '') + ' ' + (p.email || '') + ' ' + (p.company_name || '')).toLowerCase())}" data-ows="${esc(p.status || '')}" data-owt="${esc(p.tier || '')}" data-owa="${esc(p.account_type || 'singolo')}"><td><b>${esc(p.name || '–')}</b>${p.owner ? ' <span class="bzTag">owner</span>' : ''}<br><small>${esc(p.email || '')}</small>${p.team_of ? '<br><small>studio di ' + esc(p.team_of) + '</small>' : ''}</td>
        <td>${(p.account_type || 'singolo') === 'enterprise' ? '<span class="bzTag">Azienda</span><br><small>' + esc(p.company_name || '') + '<br>' + (p.seats || 0) + ((p.seats || 0) === 1 ? ' collaboratore' : ' collaboratori') + '</small>' : '<span class="bzTag off">Singolo</span>'}</td>
        <td>${fmtD(p.created_at)}</td><td>${p.last_sign_in_at ? fmtD(p.last_sign_in_at) : 'mai'}</td>
        <td>${esc(p.tier || '–')} · ${(p.modules || []).map(m => MOD[m] || m).join(' + ')}${p.monthly ? '<br><small>' + eur(p.monthly) + '/mese</small>' : ''}</td>
        <td>${ST_LAB[p.status] || esc(p.status || '–')}${p.current_end ? '<br><small>fino al ' + fmtD(p.current_end) + '</small>' : p.trial_end ? '<br><small>prova fino al ' + fmtD(p.trial_end) + '</small>' : ''}${p.requested_at ? '<br><small>richiesta ' + fmtD(p.requested_at) + '</small>' : ''}</td>
        <td>${p.clients}</td><td>${p.owner ? '' : `<div class="bzA"><button class="btn ghost" data-ow="activate:${p.id}">+30 giorni</button><button class="btn ghost" data-ow="feature:${p.id}">In evidenza</button><button class="btn ghost" data-ow="expire:${p.id}">Scadi</button></div>`}</td></tr>`).join('')}</table></div>`;
    const nCoach = U.clients.filter(c => c.mode === 'coach').length, nSolo = U.clients.length - nCoach;
    const CPL = { coach: 'Con coach', base: 'Autonomo Base', plus: 'Autonomo Plus', grace: 'Autonomo (grazia)', none: 'Autonomo (senza piano)' };
    const clients = `<div class="bzRow"><input data-owf="q" placeholder="Cerca nome o email" style="flex:2 1 200px"><select data-owf="mode"><option value="">Tutti (${U.clients.length})</option><option value="coach">Con coach (${nCoach})</option><option value="solo">Autonomi (${nSolo})</option></select><select data-owf="cplan"><option value="">Tutti i piani</option>${['coach', 'base', 'plus', 'grace', 'none'].map(x => `<option value="${x}">${CPL[x]}</option>`).join('')}</select></div>
      <div style="overflow-x:auto"><table><tr><th>Cliente</th><th>Registrato</th><th>Ultimo accesso</th><th>Modalità</th><th>Coach / Piano autonomo</th><th>Pacchetto coach</th><th></th></tr>
      ${U.clients.map(c => `<tr data-owr="${esc(((c.name || '') + ' ' + (c.email || '')).toLowerCase())}" data-owm="${esc(c.mode || 'solo')}" data-owp="${esc(c.cplan || 'none')}"><td><b>${esc(c.name || '–')}</b><br><small>${esc(c.email || '')}</small></td><td>${fmtD(c.created_at)}</td><td>${c.last_sign_in_at ? fmtD(c.last_sign_in_at) : 'mai'}</td>
        <td>${c.mode === 'coach' ? '<span class="bzTag">con coach</span>' : '<span class="bzTag off">autonomo</span>'}</td>
        <td>${c.mode === 'coach' ? esc(c.pro_name || '–') : `<b>${CPL[c.cplan] || esc(c.cplan || '–')}</b>${c.csub ? '<br><small>' + (ST_LAB[c.csub.status] || esc(c.csub.status)) + (c.csub.status === 'trial' && c.csub.trial_end ? ' fino al ' + fmtD(c.csub.trial_end) : c.csub.current_end ? ' fino al ' + fmtD(c.csub.current_end) : '') + (c.csub.requested_at && c.csub.status === 'pending' ? ' · richiesta ' + fmtD(c.csub.requested_at) : '') + '</small>' : '<br><small>nessun piano</small>'}`}</td>
        <td>${c.sub ? esc(c.sub.name || 'Pacchetto') + (c.sub.price ? ' · ' + eur(c.sub.price) + '/' + esc(c.sub.period) : '') + '<br><small>' + (ST_LAB[c.sub.status] || esc(c.sub.status)) + (c.sub.end_date ? ' fino al ' + fmtD(c.sub.end_date) : '') + '</small>' : '<small>nessun pacchetto</small>'}</td>
        <td>${c.mode === 'coach' ? '' : `<div class="bzA"><button class="btn ghost" data-ow="cactivate:${c.id}">+30 giorni</button><button class="btn ghost" data-ow="cactivate365:${c.id}">+1 anno</button><button class="btn ghost" data-ow="cexpire:${c.id}">Scadi</button></div>`}</td></tr>`).join('')}</table></div>`;
    box.innerHTML = `<h1 style="margin-bottom:4px">Area Owner</h1><p class="sub" style="margin:0">Tutti gli utenti e la fatturazione dell'app, calcolati dal database a ogni apertura. Il tuo account ha tutto incluso e gratuito.</p>
      <div class="bzTabs">${[['bill', 'Fatturazione'], ['pros', 'Professionisti (' + U.pros.length + ')'], ['clients', 'Clienti (' + U.clients.length + ')']].map(([k, l]) => `<button type="button" data-ow="tab:${k}" class="${ownTab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="bzC bzAd" style="display:grid;gap:12px">${ownTab === 'bill' ? bill : ownTab === 'pros' ? pros : clients}</div>`;
    box.querySelectorAll('[data-owf]').forEach(el => el.oninput = el.onchange = () => {
      const q = (box.querySelector('[data-owf="q"]') || {}).value || '', st = (box.querySelector('[data-owf="st"]') || {}).value || '', ti = (box.querySelector('[data-owf="tier"]') || {}).value || '', md = (box.querySelector('[data-owf="mode"]') || {}).value || '', cp = (box.querySelector('[data-owf="cplan"]') || {}).value || '', at = (box.querySelector('[data-owf="atype"]') || {}).value || '';
      box.querySelectorAll('[data-owr]').forEach(r => { r.style.display = (!q || r.dataset.owr.includes(q.trim().toLowerCase())) && (!st || r.dataset.ows === st) && (!ti || r.dataset.owt === ti) && (!md || r.dataset.owm === md) && (!cp || r.dataset.owp === cp) && (!at || r.dataset.owa === at) ? '' : 'none'; }); });
    box.onclick = async e => { const b = e.target.closest('[data-ow]'); if (!b) return; const [a, v] = b.dataset.ow.split(':'); const { sb } = dc();
      if (a === 'tab') { ownTab = v; return ownRender(); }
      if (a === 'days') { ownDays = +v; return drawOwner(); }
      if (a === 'refresh') return drawOwner();
      if (['activate', 'feature', 'expire'].includes(a)) { b.disabled = true; const r = await sb.rpc('admin_set_pro', { p_pro: v, p_action: a, p_days: 30 }); if (r.error) { b.disabled = false; return toast(errTxt(r.error)); } toast(a === 'activate' ? 'Attivato: pagamento di listino registrato' : 'Fatto'); return drawOwner(); }
      if (['cactivate', 'cactivate365', 'cexpire'].includes(a)) { b.disabled = true; const r = await sb.rpc('admin_set_client', { p_client: v, p_action: a === 'cexpire' ? 'expire' : 'activate', p_days: a === 'cactivate365' ? 365 : 30 }); if (r.error) { b.disabled = false; return toast(errTxt(r.error)); } toast(a === 'cexpire' ? 'Piano cliente scaduto' : 'Piano cliente attivato: pagamento di listino registrato'); return drawOwner(); } };
  }

  /* ---------------- Trova il tuo coach (in app) ---------------- */
  const dirCard = c => { const ent = c.account_type === 'enterprise' && c.company; const nm = ent ? (c.company.name || c.name || 'Azienda') : (c.title || c.name || 'Coach'); const im = ent ? (c.company.logo || c.photo) : c.photo;
    return `<a href="/c/${encodeURIComponent(c.slug)}" class="${c.featured ? 'ft' : ''}" target="_blank" rel="noopener">${c.featured ? '<span class="bzBadge">Consigliato</span>' : ''}${ent ? '<span class="bzTag">Azienda</span>' : ''}
    ${im ? `<img src="${esc(im)}" alt="">` : ''}<b>${esc(nm)}</b><small>${esc(c.tagline || '')}</small>${ent ? `<small>Team di professionisti · titolare ${esc(c.name || '')}</small>` : ''}`; };
  const dirCard2 = c => dirCard(c) + `
    <small>${[c.city, c.online ? 'anche online' : ''].filter(Boolean).map(esc).join(' · ')}${(c.specs || []).length ? ' · ' + c.specs.map(x => MOD[x] || x).join(' e ') : ''}</small>
    ${c.stars ? `<small>★ ${esc(c.stars.avg)} (${esc(c.stars.n)} recensioni)</small>` : ''}</a>`;
  async function drawFind() {
    const box = $('bzFind'); const { sb } = dc(); if (!sb) return;
    box.innerHTML = `<h1>Trova il tuo coach</h1><p class="sub">Professionisti che usano l'app. Apri la vetrina e chiedi informazioni; quando ti iscrivi con il suo codice, il coach vede i tuoi dati.</p>
      <div class="bzC"><div class="bzRow"><label>Città<input id="bzFC" placeholder="es. Milano, oppure online"></label><label>Cerchi<select id="bzFS"><option value="">Tutto</option><option value="training">Allenamento</option><option value="nutrition">Nutrizione</option></select></label><button class="btn" type="button" id="bzFGo">Cerca</button></div></div><div class="bzDir" id="bzFL"><p class="note">Carico…</p></div>`;
    const go = async () => { const r = await sb.rpc('coach_directory', { p_city: $('bzFC').value.trim() || null, p_spec: $('bzFS').value || null }); const L = r.data || []; $('bzFL').innerHTML = L.length ? L.map(dirCard2).join('') : '<p class="note">Nessun coach trovato con questi filtri.</p>'; };
    $('bzFGo').onclick = go; $('bzFC').onkeydown = e => { if (e.key === 'Enter') go(); }; go();
  }

  /* ---------------- routing ---------------- */
  function show() {
    const k = location.hash.slice(1); if (k !== 'collaboratori' && k !== 'trova' && k !== 'owner') return;
    if (k === 'owner' && P && !isOwner()) { location.replace(isPro() ? '#dashboard' : '#oggi'); return; }
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + k));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === k));
    if (k === 'collaboratori') drawTeam(); else if (k === 'owner') drawOwner(); else drawFind();
  }
  addEventListener('hashchange', () => { guard(); show(); });
  addEventListener('dc-auth', async () => {
    P = null; SEL = null; TEAM = null; brandDone = '-';
    if (dc().me && isPro()) await pendingInvite();
    await load(true); apply(); hookSub(); hookClientSub(); show(); if (dc().me && !isPro()) await pendingCoachLink();
    if (dc().me && isPro() && P && P.sub && P.sub.modules_set === false && !P.team) chooser();
  });
  addNav(); hookSub(); hookClientSub();
})();
