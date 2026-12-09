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
.bzAd input{min-height:36px!important;padding:5px 8px!important;width:90px!important}
.brand img.bzL{width:28px;height:28px;border-radius:8px;object-fit:contain;background:#fff;margin-right:8px;vertical-align:middle}
</style>`);

  /* ---------------- dati ---------------- */
  let P = null, PRICES = null, loading = null;
  async function loadPrices() {
    if (PRICES) return PRICES; const { sb } = dc();
    const r = await sb.from('price_list').select('k,v'); const m = {}; (r.data || []).forEach(x => m[x.k] = x.v);
    PRICES = { tiers: m.tiers || [], extras: m.extras || {} }; return PRICES;
  }
  async function load(force) {
    const { sb, me } = dc(); if (!sb || !me) { P = null; return null; }
    if (P && !force) return P; if (loading) return loading;
    loading = (async () => { try { const r = await sb.rpc('my_plan'); P = r.error ? { off: true } : (r.data || {}); } catch (e) { P = { off: true } } loading = null; return P; })();
    return loading;
  }
  const mods = () => (P && Array.isArray(P.modules) ? P.modules : ['training', 'nutrition']);
  const PLAN = window.PLAN = {
    has: m => mods().includes(m), get data() { return P; }, reload: async () => { await load(true); apply(); return P; }
  };

  /* ---------------- menu e sezioni ---------------- */
  const ICON = {
    collaboratori: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3 3 0 010 6M18 14c1.9.6 3 2.6 3 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    trova: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  const LAB = { collaboratori: 'Collaboratori', trova: 'Trova il tuo coach' };
  const main = document.querySelector('main') || (document.querySelector('.view') || {}).parentNode;
  if (main) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-collaboratori"><div id="bzTeam" class="bzG"></div></section><section class="view" id="v-trova"><div id="bzFind" class="bzG"></div></section>');
  function addNav() {
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav) return;
      Object.keys(LAB).forEach(k => {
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
    });
  }
  function apply() {
    const b = document.body; if (!b) return;
    b.classList.toggle('noNut', !!dc().me && !PLAN.has('nutrition'));
    b.classList.toggle('noTrain', !!dc().me && !PLAN.has('training'));
    addNav(); hideNav(); brandApply();
    if (window.COACHPRO && window.COACHPRO.nav && !window.COACHPRO.nav.bz) { const o = window.COACHPRO.nav; window.COACHPRO.nav = function () { hideNav(); return o.apply(this, arguments); }; window.COACHPRO.nav.bz = true; }
    if (window.COACHPRO && window.COACHPRO.nav) window.COACHPRO.nav();
    guard();
  }
  function guard() {
    const k = location.hash.slice(1); if (!dc().me || !P) return;
    const off = [...(PLAN.has('nutrition') ? [] : NUT_KEYS), ...(PLAN.has('training') ? [] : TRAIN_KEYS)];
    if (off.includes(k)) location.replace(isPro() ? '#dashboard' : '#oggi');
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
    const T = (PRICES.tiers || []).find(t => t.id === sel.tier) || PRICES.tiers[0] || {}; const X = PRICES.extras || {};
    const two = sel.modules.length > 1; let m = two ? (T.both == null ? T.one * 2 : T.both) : T.one; const rows = [[two ? 'Allenamento + Nutrizione' : MOD[sel.modules[0]], m]];
    if (sel.addons.includes('ai') && T.ai) { rows.push(['Assistente AI', T.ai]); m += T.ai; }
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
    let pick = ['training'];
    const draw = () => {
      o.innerHTML = `<div class="bx" role="dialog" aria-label="Di cosa ti occupi"><h2 style="margin:0">Di cosa ti occupi?</h2>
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
      const b = e.target.closest('[data-pk]'); if (!b) return; const k = b.dataset.pk;
      if (k !== 'save') { pick = k === 'both' ? ['training', 'nutrition'] : [k]; return draw(); }
      const decl = pick.includes('nutrition') ? readDecl(o) : null;
      if (pick.includes('nutrition') && !decl && !(P.sub && P.sub.nut_decl)) { $('bzChErr').textContent = 'Scegli una delle voci per attivare Nutrizione.'; return; }
      b.disabled = true;
      const r = await dc().sb.rpc('set_my_plan', { p_modules: pick, p_tier: (P.sub && P.sub.tier) || 'start', p_addons: (P.sub && P.sub.addons) || [], p_decl: decl });
      if (r.error) { b.disabled = false; $('bzChErr').textContent = errTxt(r.error); return; }
      P = r.data; o.remove(); apply(); toast('Fatto: vedi solo le sezioni che usi.');
    });
  }

  /* ---------------- Abbonamento: piano a moduli ---------------- */
  let SEL = null, TEAM = null;
  async function planBox(box) {
    const { sb } = dc(); await Promise.all([load(), loadPrices()]);
    if (!P || P.off) { box.innerHTML = '<h2 style="font-size:18px;margin-top:0">Il tuo piano</h2><p class="note">Il listino a moduli si attiva con il prossimo aggiornamento del database.</p>'; return; }
    const S = P.sub || {}; if (P.team) { box.innerHTML = `<h2 style="font-size:18px;margin-top:0">Il tuo piano</h2><p>Fai parte dello studio di <b>${esc(P.team.owner)}</b>. ${P.team.billing === 'self' ? 'Il tuo posto lo paghi tu: ' + eur((PRICES.extras || {}).seat_self) + ' al mese.' : 'Il tuo posto lo paga lo studio.'}</p><p class="note">Moduli attivi: ${mods().map(m => MOD[m]).join(' e ')}. Li decide lo studio.</p><a class="btn ghost" href="#collaboratori">Vedi studio</a>`; return; }
    if (!TEAM) { const t = await sb.rpc('team_list'); TEAM = t.error ? [] : (t.data || []); }
    if (!SEL) SEL = { modules: (S.modules || ['training', 'nutrition']).slice(), tier: S.tier || 'start', addons: (S.addons || []).slice() };
    const pr = priceOf(SEL, TEAM), T = pr.T, X = PRICES.extras || {};
    const left = S.trial_end ? Math.ceil((new Date(S.trial_end) - Date.now()) / 864e5) : 0;
    const st = S.status === 'active' ? `<span class="bzOk">Attivo${S.current_end ? ' fino al ' + fmtD(S.current_end) : ''}</span>` : S.status === 'expired' ? '<span class="bzW">Scaduto</span>' : left > 0 ? `Prova gratuita: ${left === 1 ? 'manca 1 giorno' : 'mancano ' + left + ' giorni'}` : '<span class="bzW">Prova terminata</span>';
    const over = T.clients && S.clients > T.clients;
    box.innerHTML = `<h2 style="font-size:18px;margin-top:0">Il tuo piano</h2>
      <p>${st} · ${S.clients || 0} clienti attivi</p>
      <h3 style="font-size:15px;margin:6px 0 0">Moduli</h3>
      <div class="bzT">${Object.entries(MOD).map(([k, l]) => `<button type="button" data-bz="mod:${k}" class="${SEL.modules.includes(k) ? 'on' : ''}" aria-pressed="${SEL.modules.includes(k)}"><b>${l}</b><small>${k === 'training' ? 'Schede, esercizi, esecuzioni, modelli' : 'Piani alimentari, integrazione, diario, ricettario'}</small></button>`).join('')}</div>
      ${SEL.modules.includes('nutrition') && !S.nut_decl ? declHtml(null) : ''}
      <p class="note">Presi insieme costano circa il 20% in meno. Il modulo che non prendi sparisce, per te e per i tuoi clienti.</p>
      <h3 style="font-size:15px;margin:6px 0 0">Clienti</h3>
      <div class="bzT">${PRICES.tiers.map(t => `<button type="button" data-bz="tier:${t.id}" class="${SEL.tier === t.id ? 'on' : ''}"><b>${esc(t.name)}</b><small>fino a ${t.clients} clienti${t.seats ? ' · ' + t.seats + (t.seats === 1 ? ' collaboratore' : ' collaboratori') : ''}</small><span class="pr">${t.one ? eur(SEL.modules.length > 1 ? (t.both == null ? t.one * 2 : t.both) : t.one) : (SEL.modules.length > 1 ? 'un solo modulo' : 'gratis')}</span></button>`).join('')}</div>
      ${over ? `<p class="bzW">Hai ${S.clients} clienti: la fascia ${esc(T.name)} ne copre ${T.clients}.</p>` : ''}
      <h3 style="font-size:15px;margin:6px 0 0">Extra</h3>
      <label class="bzCk"><input type="checkbox" data-bz="add:ai" ${SEL.addons.includes('ai') || T.ai === 0 ? 'checked' : ''} ${T.ai === 0 || T.ai == null ? 'disabled' : ''}> Assistente AI per i tuoi clienti ${T.ai === 0 ? '(incluso)' : T.ai == null ? '(non nel piano gratis)' : eur(T.ai) + ' al mese'}</label>
      <label class="bzCk"><input type="checkbox" data-bz="add:brand" ${SEL.addons.includes('brand') || T.brand ? 'checked' : ''} ${T.brand ? 'disabled' : ''}> App con il tuo logo ${T.brand ? '(inclusa)' : eur(X.brand) + ' al mese'}</label>
      <label class="bzCk"><input type="checkbox" data-bz="add:featured" ${SEL.addons.includes('featured') ? 'checked' : ''}> In evidenza in "Trova il tuo coach" ${eur(X.featured)} al mese${S.featured_until && new Date(S.featured_until) > new Date() ? ' · <span class="bzOk">attivo fino al ' + fmtD(S.featured_until) + '</span>' : ''}</label>
      <label class="bzCk"><input type="checkbox" data-bz="add:launch" ${SEL.addons.includes('launch') ? 'checked' : ''}> Pacchetto lancio: 30 giorni in evidenza, 3 storie Instagram, richiesta recensioni ${eur(X.launch)} una volta</label>
      <label class="bzCk"><input type="checkbox" data-bz="add:year" ${SEL.addons.includes('year') ? 'checked' : ''}> Pagamento annuale: ${X.year_months || 10} mesi su 12</label>
      <div class="bzTot"><b>${eur(SEL.addons.includes('year') ? pr.year : pr.month)}</b><span>${SEL.addons.includes('year') ? "all'anno" : 'al mese'}${pr.once ? ' + ' + eur(pr.once) + ' una volta' : ''}${pr.rows.length > 1 ? ' · ' + pr.rows.map(r => esc(r[0]) + ' ' + eur(r[1])).join(' + ') : ''}</span></div>
      <div class="ch-err" id="bzPlErr" role="alert"></div>
      <div class="bzA"><button class="btn" type="button" data-bz="save">${S.requested_at ? 'Aggiorna la richiesta' : 'Scegli questo piano'}</button></div>
      <p class="note">I pagamenti online non sono ancora attivi: la scelta cambia subito i moduli che vedi, l'attivazione a pagamento te la conferma Davide.${S.requested_at ? ' Ultima richiesta: ' + fmtD(S.requested_at) + '.' : ''}</p>`;
  }
  async function planClick(e, box) {
    const b = e.target.closest('[data-bz]'); if (!b || !box.contains(b)) return; const [a, v] = b.dataset.bz.split(':');
    if (a === 'mod') { const i = SEL.modules.indexOf(v); if (i >= 0) { if (SEL.modules.length > 1) SEL.modules.splice(i, 1); } else SEL.modules.push(v); SEL.modules.sort((x, y) => x === 'training' ? -1 : 1); return planBox(box); }
    if (a === 'tier') { SEL.tier = v; return planBox(box); }
    if (a === 'add') { SEL.addons = b.checked ? [...new Set([...SEL.addons, v])] : SEL.addons.filter(x => x !== v); return planBox(box); }
    if (a === 'save') {
      const decl = SEL.modules.includes('nutrition') && !(P.sub && P.sub.nut_decl) ? readDecl(box) : null;
      if (SEL.modules.includes('nutrition') && !decl && !(P.sub && P.sub.nut_decl)) { $('bzPlErr').textContent = 'Per Nutrizione scegli una delle voci della dichiarazione.'; return; }
      if (SEL.tier === 'free' && SEL.modules.length > 1) { $('bzPlErr').textContent = 'Il piano gratis ha un solo modulo.'; return; }
      b.disabled = true; const r = await dc().sb.rpc('set_my_plan', { p_modules: SEL.modules, p_tier: SEL.tier, p_addons: SEL.addons, p_decl: decl });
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
    const { sb } = dc(); const a = await sb.rpc('is_admin'); if (a.error || a.data !== true) { box.remove(); return; }
    await loadPrices(); const r = await sb.rpc('admin_pros'); const L = r.data || [];
    const X = PRICES.extras || {};
    box.innerHTML = `<h2>Admin: professionisti</h2>
      <div style="overflow-x:auto"><table><tr><th>Professionista</th><th>Piano richiesto</th><th>Stato</th><th></th></tr>${L.map(p => `<tr><td><b>${esc(p.name || '–')}</b><br><small>${esc(p.email || '')}</small>${p.team_of ? '<br><small>studio di ' + esc(p.team_of) + '</small>' : ''}</td>
        <td>${esc(p.tier || '')} · ${(p.modules || []).map(m => MOD[m] || m).join(' + ')}${(p.addons || []).length ? '<br><small>' + p.addons.map(esc).join(', ') + '</small>' : ''}<br><small>${p.clients} clienti · ${p.seats} collaboratori${p.nut_decl ? ' · nutrizione: ' + esc(p.nut_decl.kind) + (p.nut_decl.albo ? ' ' + esc(p.nut_decl.albo) : '') : ''}</small></td>
        <td>${esc(p.status || '')}${p.current_end ? '<br><small>fino al ' + fmtD(p.current_end) + '</small>' : p.trial_end ? '<br><small>prova fino al ' + fmtD(p.trial_end) + '</small>' : ''}${p.featured_until && new Date(p.featured_until) > new Date() ? '<br><small>in evidenza fino al ' + fmtD(p.featured_until) + '</small>' : ''}</td>
        <td><div class="bzA"><button class="btn ghost" data-ad="activate:${p.id}">+30 giorni</button><button class="btn ghost" data-ad="feature:${p.id}">In evidenza 30 g</button>${p.featured_until ? `<button class="btn ghost" data-ad="unfeature:${p.id}">Togli evidenza</button>` : ''}</div></td></tr>`).join('')}</table></div>
      <h2 style="margin-top:10px">Admin: listino</h2>
      <div style="overflow-x:auto"><table><tr><th>Fascia</th><th>Clienti</th><th>Un modulo €</th><th>Entrambi €</th><th>AI €</th><th>Collaboratori</th></tr>${PRICES.tiers.map((t, i) => `<tr><td>${esc(t.name)}</td>${['clients', 'one', 'both', 'ai', 'seats'].map(f => `<td><input type="number" step="0.1" min="0" data-tp="${i}:${f}" value="${t[f] == null ? '' : t[f]}"></td>`).join('')}</tr>`).join('')}</table></div>
      <div class="bzRow">${[['seat_owner', 'Posto pagato dallo studio €'], ['seat_self', 'Collaboratore che paga lui €'], ['brand', 'Logo €'], ['featured', 'In evidenza €'], ['launch', 'Pacchetto lancio €'], ['year_months', 'Mesi pagati con l\'annuale']].map(x => `<label>${x[1]}<input type="number" step="0.1" min="0" data-xp="${x[0]}" value="${X[x[0]] == null ? '' : X[x[0]]}"></label>`).join('')}</div>
      <div class="bzA"><button class="btn" data-ad="prices">Salva listino</button></div>`;
    box.onclick = async e => {
      const b = e.target.closest('[data-ad]'); if (!b) return; const [act, id] = b.dataset.ad.split(':');
      if (act === 'prices') {
        const tiers = PRICES.tiers.map(t => Object.assign({}, t)); box.querySelectorAll('[data-tp]').forEach(i => { const [n, f] = i.dataset.tp.split(':'); tiers[+n][f] = i.value === '' ? null : Number(i.value); });
        const extras = Object.assign({}, X); box.querySelectorAll('[data-xp]').forEach(i => extras[i.dataset.xp] = Number(i.value || 0));
        const r1 = await sb.from('price_list').upsert([{ k: 'tiers', v: tiers, updated_at: new Date().toISOString() }, { k: 'extras', v: extras, updated_at: new Date().toISOString() }]);
        if (r1.error) return toast(errTxt(r1.error)); PRICES = null; toast('Listino salvato'); return adminBox(box);
      }
      const r2 = await sb.rpc('admin_set_pro', { p_pro: id, p_action: act, p_days: 30 }); if (r2.error) return toast(errTxt(r2.error)); toast('Fatto'); adminBox(box);
    };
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
      const ad = document.createElement('div'); ad.className = 'c bzC bzAd'; ad.style.marginBottom = '16px'; br.after(ad); adminBox(ad);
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

  /* ---------------- Trova il tuo coach (in app) ---------------- */
  const dirCard = c => `<a href="/c/${encodeURIComponent(c.slug)}" class="${c.featured ? 'ft' : ''}" target="_blank" rel="noopener">${c.featured ? '<span class="bzBadge">Consigliato</span>' : ''}
    ${c.photo ? `<img src="${esc(c.photo)}" alt="">` : ''}<b>${esc(c.title || c.name || 'Coach')}</b><small>${esc(c.tagline || '')}</small>
    <small>${[c.city, c.online ? 'anche online' : ''].filter(Boolean).map(esc).join(' · ')}${(c.specs || []).length ? ' · ' + c.specs.map(x => MOD[x] || x).join(' e ') : ''}</small>
    ${c.stars ? `<small>★ ${esc(c.stars.avg)} (${esc(c.stars.n)} recensioni)</small>` : ''}</a>`;
  async function drawFind() {
    const box = $('bzFind'); const { sb } = dc(); if (!sb) return;
    box.innerHTML = `<h1>Trova il tuo coach</h1><p class="sub">Professionisti che usano l'app. Apri la vetrina e chiedi informazioni; quando ti iscrivi con il suo codice, il coach vede i tuoi dati.</p>
      <div class="bzC"><div class="bzRow"><label>Città<input id="bzFC" placeholder="es. Milano, oppure online"></label><label>Cerchi<select id="bzFS"><option value="">Tutto</option><option value="training">Allenamento</option><option value="nutrition">Nutrizione</option></select></label><button class="btn" type="button" id="bzFGo">Cerca</button></div></div><div class="bzDir" id="bzFL"><p class="note">Carico…</p></div>`;
    const go = async () => { const r = await sb.rpc('coach_directory', { p_city: $('bzFC').value.trim() || null, p_spec: $('bzFS').value || null }); const L = r.data || []; $('bzFL').innerHTML = L.length ? L.map(dirCard).join('') : '<p class="note">Nessun coach trovato con questi filtri.</p>'; };
    $('bzFGo').onclick = go; $('bzFC').onkeydown = e => { if (e.key === 'Enter') go(); }; go();
  }

  /* ---------------- routing ---------------- */
  function show() {
    const k = location.hash.slice(1); if (k !== 'collaboratori' && k !== 'trova') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + k));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === k));
    if (k === 'collaboratori') drawTeam(); else drawFind();
  }
  addEventListener('hashchange', () => { guard(); show(); });
  addEventListener('dc-auth', async () => {
    P = null; SEL = null; TEAM = null; brandDone = '-';
    if (dc().me && isPro()) await pendingInvite();
    await load(true); apply(); hookSub(); show();
    if (dc().me && isPro() && P && P.sub && P.sub.modules_set === false && !P.team) chooser();
  });
  addNav(); hookSub();
})();
