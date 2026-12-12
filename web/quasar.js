/* Sezione Quasar in Meridian: cos'è, i tre livelli (Nova, Pulsar, Magnetar), richiesta del livello e accesso all'app Quasar.
   Pagamenti online non ancora attivi: la richiesta resta "in attesa" finché il titolare non la attiva (30 giorni).
   SQL: supabase/quasar-meridian.sql (quasar_status, quasar_request, quasar_activate). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3600); } };
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const errTxt = e => String((e && (e.message || e.details)) || e || 'errore').replace(/^.*?ERROR:\s*/, '');
  const URL_Q = 'https://quasar-ai-chi.vercel.app';
  const LIV = [
    { id: 'nova', nome: 'Nova', sub: 'Essenziale', txt: 'Risposte rapide per l\'uso di tutti i giorni: domande dei clienti, messaggio del mattino, promemoria.' },
    { id: 'pulsar', nome: 'Pulsar', sub: 'Avanzato', txt: 'Analisi più profonde sui 5 universi, proposte di piano e correzioni del percorso da approvare.' },
    { id: 'magnetar', nome: 'Magnetar', sub: 'Massimo', txt: 'Il ragionamento migliore per casi complessi, periodizzazioni e revisioni complete.' }
  ];
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.6" fill="currentColor"/><ellipse cx="12" cy="12" rx="9.5" ry="3.6" fill="none" stroke="currentColor" stroke-width="1.7" transform="rotate(-24 12 12)"/><path d="M12 2.5v4M12 17.5v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

  document.head.insertAdjacentHTML('beforeend', `<style>
#qzBox{display:grid;gap:14px}
.qzHero{border-radius:20px;padding:22px;color:#EAF2FF;background:radial-gradient(120% 140% at 85% 0%,#2B5BD7 0%,#14204A 45%,#070A18 100%);position:relative;overflow:hidden;display:grid;gap:10px}
.qzHero::after{content:"";position:absolute;inset:0;background-image:radial-gradient(1.2px 1.2px at 12% 30%,#fff8,transparent),radial-gradient(1px 1px at 70% 20%,#fff9,transparent),radial-gradient(1.4px 1.4px at 40% 80%,#fff7,transparent),radial-gradient(1px 1px at 88% 70%,#fff8,transparent),radial-gradient(1px 1px at 25% 65%,#fff6,transparent);pointer-events:none}
.qzHero h1{margin:0;font-size:28px;color:#fff;display:flex;align-items:center;gap:10px}.qzHero h1 svg{width:30px;height:30px}
.qzHero p{margin:0;max-width:62ch;line-height:1.45;color:#D4E2FF}
.qzHero .qzAct{display:flex;gap:8px;flex-wrap:wrap;position:relative;z-index:1}
.qzBtn{all:unset;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:12px;font-weight:700;background:#fff;color:#0B1A44;text-decoration:none}
.qzBtn.gh{background:transparent;color:#fff;border:1.5px solid #ffffff80}.qzBtn:focus-visible{outline:3px solid #8FB6FF}
.qzChip{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:#ffffff1f;color:#fff;width:max-content}
.qzC{border:1px solid var(--line);border-radius:16px;padding:16px;background:var(--bg);display:grid;gap:10px}
.qzC h2{font-size:18px;margin:0}.qzC p{margin:0}
.qzWhat{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.qzWhat div{border-radius:12px;background:var(--ice);padding:12px;line-height:1.4;font-size:14.5px}.qzWhat b{display:block;margin-bottom:2px}
.qzLv{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}
.qzL{border:1.5px solid var(--line);border-radius:14px;padding:14px;display:grid;gap:8px;align-content:start}
.qzL.on{border-color:var(--blu);background:var(--ice)}
.qzL h3{margin:0;font-size:18px}.qzL small{color:var(--mut);font-weight:600}
.qzL .btn{justify-self:start}
.qzSt{font-size:13px;font-weight:700;color:var(--blu)}
.qzReq{display:grid;gap:8px}.qzReq>div{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:8px}
.qzReq span{flex:1 1 180px}
</style>`);

  const main = document.querySelector('main') || (document.querySelector('.view') || {}).parentNode;
  if (main && !$('v-quasar')) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-quasar"><div id="qzBox"></div></section>');

  function addNav() {
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav || nav.querySelector('a[data-k="quasar"]')) return;
      const a = document.createElement('a'); a.href = '#quasar'; a.dataset.k = 'quasar';
      a.innerHTML = ICON + (nav.id === 'tabs' ? '<span class="tabL">Quasar</span>' : 'Quasar');
      const ref = nav.querySelector('a[data-k="coach"]');
      if (ref) ref.after(a); else { const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a); }
    });
    syncNav();
  }
  function syncNav() { document.querySelectorAll('a[data-k="quasar"]').forEach(a => a.hidden = !dc().me); }

  let ST = null;
  async function load() {
    const { sb } = dc(); if (!sb || !dc().me) { ST = null; return; }
    const r = await sb.rpc('quasar_status'); ST = r.error ? { errore: errTxt(r.error) } : (r.data || {});
  }

  function draw() {
    const box = $('qzBox'); if (!box) return;
    if (!dc().me) { box.innerHTML = '<h1>Quasar</h1><p class="sub">Entra con il tuo account per usare Quasar.</p>'; return; }
    if (!ST) { box.innerHTML = '<h1>Quasar</h1><p class="sub">Carico…</p>'; return; }
    if (ST.errore) { box.innerHTML = '<h1>Quasar</h1><p class="note">La sezione si attiva tra poco. Riprova tra qualche minuto.</p>'; return; }
    const mio = ST.mio || null, attivo = mio && mio.stato === 'active', titolare = !!ST.titolare;
    const puoAprire = titolare || attivo;
    const chip = titolare ? 'Accesso completo (titolare)' : attivo ? `${esc(cap(mio.livello))} attivo fino al ${fmtD(mio.scade)}` : mio ? `${esc(cap(mio.livello))} richiesto, in attesa di attivazione` : 'Non attivo';
    box.innerHTML = `
      <div class="qzHero">
        <span class="qzChip">${chip}</span>
        <h1>${ICON}Quasar</h1>
        <p>L'AI di coaching sui 5 universi del metodo DS Multiverse: corporeo, nutrizionale, identitario, sistemico, ambientale. Risponde con il metodo del coach, propone e prepara, ma non manda nulla ai clienti senza approvazione.</p>
        <div class="qzAct">${puoAprire ? `<a class="qzBtn" href="${URL_Q}" target="_blank" rel="noopener" data-qz="open">Apri Quasar</a>` : ''}<button class="qzBtn ${puoAprire ? 'gh' : ''}" type="button" data-qz="livelli">${attivo || titolare ? 'Vedi i livelli' : 'Scegli un livello'}</button></div>
      </div>
      <div class="qzC"><h2>Cosa fa</h2>
        <div class="qzWhat">
          <div><b>Chat e voce</b>Ci parli a voce come in una chiamata: si ferma quando parli e risponde in poche frasi.</div>
          <div><b>Impara dalle correzioni</b>In modalità coach ogni tua indicazione diventa una regola salvata, e rifà subito la risposta.</div>
          <div><b>Foto dei pasti</b>Dalla foto stima alimenti e calorie, dichiarandole sempre come stima.</div>
          <div><b>Sicurezza</b>Regole fisse su dolore e sintomi, niente numeri inventati, ogni proposta resta da approvare.</div>
        </div>
        ${puoAprire ? '<p class="note">Quasar si apre in una pagina a parte con lo stesso account di Meridian. Sul telefono puoi installarla dal menu del browser con "Aggiungi a schermata Home".</p>' : ''}
      </div>
      <div class="qzC" id="qzLiv"><h2>Livelli</h2>
        <div class="qzLv">${LIV.map(l => { const sel = mio && mio.livello === l.id; return `<div class="qzL${sel ? ' on' : ''}">
          <h3>${l.nome} <small>${l.sub}</small></h3><p>${l.txt}</p>
          ${sel ? `<span class="qzSt">${attivo ? 'Attivo fino al ' + fmtD(mio.scade) : 'Richiesto, in attesa di attivazione'}</span>` : ''}
          ${titolare ? '' : sel ? '' : `<button class="btn" type="button" data-qz-req="${l.id}">${mio ? 'Passa a ' + l.nome : 'Richiedi ' + l.nome}</button>`}
        </div>`; }).join('')}</div>
        <p class="note">Si paga in base all'uso. I pagamenti online non sono ancora attivi: dopo la richiesta, prezzo e attivazione te li conferma Davide.</p>
      </div>
      ${titolare ? ownerHtml(ST.richieste || []) : ''}`;
    box.querySelector('[data-qz="livelli"]').onclick = () => $('qzLiv').scrollIntoView({ behavior: 'smooth', block: 'start' });
    box.querySelectorAll('[data-qz-req]').forEach(b => b.onclick = () => request(b.dataset.qzReq, b));
    box.querySelectorAll('[data-qz-act]').forEach(b => b.onclick = () => activate(b.dataset.u, b.dataset.l, b.dataset.qzAct === 'on', b));
  }
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  function ownerHtml(L) {
    return `<div class="qzC"><h2>Richieste e accessi</h2>
      ${L.length ? `<div class="qzReq">${L.map(r => `<div><span><b>${esc(r.nome)}</b> · ${r.ruolo === 'pro' ? 'professionista' : 'cliente'} · ${esc(cap(r.livello))} · ${r.stato === 'active' ? 'attivo fino al ' + fmtD(r.scade) : 'richiesto il ' + fmtD(r.richiesto)}</span>
        <button class="btn" type="button" data-qz-act="on" data-u="${esc(r.user_id)}" data-l="${esc(r.livello)}">${r.stato === 'active' ? 'Rinnova 30 giorni' : 'Attiva 30 giorni'}</button>
        <button class="btn ghost" type="button" data-qz-act="off" data-u="${esc(r.user_id)}" data-l="${esc(r.livello)}">${r.stato === 'active' ? 'Disattiva' : 'Rifiuta'}</button></div>`).join('')}</div>` : '<p class="note">Nessuna richiesta per ora.</p>'}
      <p class="note">Attiva dopo aver ricevuto il pagamento. L'accesso scade da solo dopo 30 giorni se non lo rinnovi.</p></div>`;
  }
  async function request(lv, btn) {
    btn.disabled = true;
    const r = await dc().sb.rpc('quasar_request', { p_level: lv });
    if (r.error) { btn.disabled = false; return toast(errTxt(r.error)); }
    ST = r.data; draw(); toast('Richiesta inviata: Davide ti conferma prezzo e attivazione');
  }
  async function activate(u, lv, on, btn) {
    btn.disabled = true;
    const r = await dc().sb.rpc('quasar_activate', { p_user: u, p_level: lv, p_on: on });
    if (r.error) { btn.disabled = false; return toast(errTxt(r.error)); }
    ST = r.data; draw(); toast(on ? 'Accesso attivo per 30 giorni' : 'Accesso tolto');
  }

  async function show() {
    if (location.hash.slice(1).split('&')[0] !== 'quasar') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-quasar'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'quasar'));
    draw(); await load(); draw();
  }
  addNav();
  addEventListener('hashchange', show);
  addEventListener('dc-route', () => setTimeout(show));
  addEventListener('dc-auth', () => { ST = null; addNav(); syncNav(); show(); });
  show();
  window.QUASAR_SEC = { show, load, draw };
})();
