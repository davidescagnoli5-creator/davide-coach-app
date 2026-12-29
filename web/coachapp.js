/* App da professionista: menu diverso per cliente e coach, Dashboard gestionale, Clienti (scheda di ogni cliente),
   Piani (alimentari e integrazione per cliente), Abbonamento (prova gratuita del coach, pacchetti e abbonamenti dei clienti).
   Tabelle: profiles, messages, form_assign, workouts, workout_logs, meal_plans, supp_plans, map_notes, food_diary,
   pro_subs, sub_offers, client_subs (supabase/subscriptions.sql). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const DAY = 864e5;
  const ago = d => { if (!d) return '–'; const t = new Date(d), n = Math.floor((Date.now() - t) / DAY); return n <= 0 ? 'oggi' : n === 1 ? 'ieri' : n < 30 ? n + ' giorni fa' : t.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }); };
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
  const eur = v => v == null || v === '' ? 'prezzo da definire' : Number(v).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
  const ini = n => String(n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  document.head.insertAdjacentHTML('beforeend', `<style>
/* r189 Dashboard pro: contatori in UNA riga compatta, etichetta sempre visibile, zero tenue */
.caK{display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:8px;margin:6px 0 10px;padding:2px}
.caK::-webkit-scrollbar{display:none}
.caK button{all:unset;box-sizing:border-box;cursor:pointer;background:var(--ice);border-radius:12px;padding:7px 10px;display:grid;gap:0;flex:1 1 0;min-width:118px}
.caK button:focus-visible{outline:3px solid var(--cry)}.caK b{font-size:20px;line-height:1.15}.caK small{display:block;color:var(--mut);font-size:12px;line-height:1.2}
.caK button.hot{background:var(--blu);color:var(--tx-onacc,#fff)}.caK button.hot small{color:var(--tx-onacc,#fff);opacity:.9}
.caK button.zero{opacity:.72}.caK button.zero b{color:var(--mut)}
.caK button>svg.aicK{top:7px;right:8px;width:16px;height:16px}
@media(max-width:700px){.caK button{flex:none;min-width:104px}}
.caL{display:grid;gap:8px;margin:8px 0 18px}.caI{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--bg);text-align:left;width:100%;color:inherit;font:inherit;cursor:pointer}
.caI .av,.caH .av{width:38px;height:38px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:700;flex:none}
.caI .g{flex:1}.caI small{display:block;color:var(--mut);font-size:13px}.caI .go{color:var(--blu);font-weight:600;font-size:14px;white-space:nowrap}
.caT{width:100%;border-collapse:collapse;font-size:14px}.caT th{text-align:left;color:var(--mut);font-weight:600;font-size:12px;padding:6px 8px;border-bottom:1px solid var(--line)}
.caT td{padding:9px 8px;border-bottom:1px solid var(--line)}.caT tr[data-c]{cursor:pointer}.caT tr[data-c]:hover td{background:var(--ice)}
.caOk{color:var(--ok);font-weight:700}.caNo{color:var(--mut)}.caW{color:var(--warn);font-weight:600}
.caBan{background:var(--ice);border-radius:14px;padding:12px 14px;margin:10px 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.caBan span{flex:1 1 220px}
.caSeg{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 14px}.caSeg button{border:1.5px solid var(--line);background:var(--bg);border-radius:999px;padding:7px 14px;font-weight:600;cursor:pointer}
.caSeg button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.caH{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.caH .av{width:52px;height:52px;font-size:19px}.caH h1{margin:0}
.caClientHead{display:flex!important;align-items:center;gap:8px;flex-wrap:wrap!important;margin:0 0 6px;min-width:0;background:var(--bg);border:1.5px solid var(--line);border-radius:16px;padding:10px 12px}.caClientHead .caH h1{color:var(--ink)!important;text-shadow:none}.caClientHead .caBack{flex:none;margin:0;white-space:nowrap}.caClientHead .caH{flex:1 1 auto;min-width:0;flex-wrap:nowrap;margin:0}.caClientHead .caH>div{min-width:0}.caClientHead .caH h1{font-size:clamp(19px,4vw,30px);white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}.caClientActions .btn.ghost{background:var(--bg)!important;color:var(--blu)!important;border-color:var(--blu)!important}.caClientActions .btn:not(.ghost){background:var(--blu)!important;color:#fff!important}.caClientHead .caH .note{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.caViewAs{flex:none!important;display:inline-flex!important;visibility:visible!important;opacity:1!important;font-weight:800;white-space:nowrap;min-height:38px;align-items:center}@media(max-width:700px){.caClientHead .caH .av{width:40px;height:40px;font-size:15px}.caClientHead .caH .note{display:none}.caViewAs{font-size:13px;padding:7px 10px}.caClientHead .caBack{font-size:13px}}
.caA{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.caA .btn{font-size:14px;padding:8px 14px}
.caClientTabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden;gap:6px;margin:0 0 10px;padding:2px 22px 2px 2px;mask-image:linear-gradient(90deg,#000 92%,transparent);width:100%;max-width:100%;min-width:0;box-sizing:border-box;scroll-padding-inline:14px;touch-action:pan-x pan-y;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch}.caClientTabs::-webkit-scrollbar{display:none}.caClientTabs button{flex:none!important;white-space:nowrap;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;padding:7px 13px;font-weight:700;cursor:pointer;min-height:34px}.caClientTabs button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}#caCl .caG>.c{display:block!important;visibility:visible!important;opacity:1!important}
.caG{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}.caG .c h3{margin:0 0 6px;font-size:16px}
.caP{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:10px 0}
.caP .c{display:grid;gap:6px;align-content:start}.caP .pr{font-size:22px;font-weight:800}.caP .ft{white-space:pre-line;color:var(--mut);font-size:14px}
.caF{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:8px 0}.caF label{font-size:13px;color:var(--mut);display:grid;gap:4px}
.caF textarea{grid-column:1/-1}
.caBack{border:0;background:none;color:var(--blu);font-weight:600;cursor:pointer;padding:0;margin-bottom:8px}
.caSrch{display:block;width:100%;max-width:420px;box-sizing:border-box;margin:8px 0 10px}@media(max-width:700px){.caSrch{max-width:none}}
.acc{flex-wrap:wrap}.acc .t{flex:1 1 120px}
.side{overflow-y:auto;overscroll-behavior:contain}.side .acc{position:sticky;bottom:-22px;background:var(--blk);margin-bottom:-22px;padding-bottom:22px;z-index:2}
.caIn{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--blk);color:var(--tx-onacc,#fff);border-radius:14px;padding:12px 14px;margin-bottom:14px}.caIn span{flex:1 1 220px}.caIn a{background:var(--blu);color:var(--tx-onacc,#fff);border-radius:10px;padding:8px 14px;font-weight:700;text-decoration:none}
@media(max-width:700px){.caT .hide{display:none}}
</style>`);

  /* ---------------- menu per ruolo ---------------- */
  const CLIENT = ['oggi', 'profilo', 'notifiche', 'messaggi', 'agenda', 'bacheca', 'community', 'anamnesi', 'mappa', 'allenamento', 'attivita', 'nutrizione', 'integrazione', 'viaggi', 'progressi', 'foto', 'checkin', 'coach', 'dispositivi', 'abbonamento', 'trova', 'idee']; // C3: Profilo prima voce dopo Dashboard (Davide 2026-12-11)
  const PRO = ['dashboard', 'notifiche', 'segnali', 'agenda', 'clienti', 'foto', 'archivio', 'messaggi', 'anamnesi', 'mappa', 'allenamento', 'piani', 'modelli', 'viaggi', 'community', 'bacheca', 'automazioni', 'vetrina', 'coach', 'dispositivi', 'profilo', 'abbonamento', 'collaboratori', 'idee'];
  const LAB_PRO = { allenamento: 'Allenamenti', coach: 'Genera piani con AI', mappa: 'Mappe clienti' };
  const LAB_CLI = { agenda: 'Appuntamenti', oggi: 'Dashboard' };
  const PRO_ONLY = ['dashboard', 'clienti', 'archivio', 'piani', 'segnali', 'modelli', 'automazioni', 'vetrina', 'collaboratori'];
  const CLIENT_ONLY = ['oggi', 'nutrizione', 'integrazione', 'progressi', 'checkin'];
  const LAB_SHORT = { mappa: 'Mappa', idee: 'Idee', integrazione: 'Integr.', abbonamento: 'Abbonam.', collaboratori: 'Collabor.' }; /* AY r44: etichette corte solo per la barra in basso: «Mappa strategica» (16 caratteri) non entra nella casella da 64px */
  /* r100: ogni etichetta della barra in basso dentro span.tabL, anche quelle aggiunte dai moduli (Archivio clienti, Vetrina, Agenda…):
     senza lo span il testo centrato si tagliava da entrambi i lati («rchivio clien») */
  function wrapTabLabels() {
    const t = document.getElementById('tabs'); if (!t) return;
    t.querySelectorAll('a').forEach(a => { if (a.querySelector('.tabL')) return;
      const n = [...a.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()); if (!n) return;
      const sp = document.createElement('span'); sp.className = 'tabL'; sp.textContent = n.textContent.trim(); a.replaceChild(sp, n); if (!a.title) a.title = sp.textContent; });
  }
  (function watchTabs() { const t = document.getElementById('tabs'); if (!t) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchTabs); return; }
    wrapTabLabels(); new MutationObserver(() => wrapTabLabels()).observe(t, { childList: true, subtree: true, characterData: false }); })();
  function setLabel(a, txt, short) {
    const sp = a.querySelector('.tabL'); /* AY r44: l'etichetta della barra in basso vive in span.tabL (ellipsis sulla sola fine) */
    const t = sp || [...a.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    if (!a.dataset.lab && t) a.dataset.lab = t.textContent;
    const base = txt || a.dataset.lab;
    if (t) t.textContent = short ? (LAB_SHORT[a.dataset.k] || (base === 'Genera piani con AI' ? 'Piani AI' : base === 'Mappe clienti' ? 'Mappe' : base)) : base;
  }
  function loginBar() { // fuori dall'account: invito chiaro ad accedere in cima alla pagina
    const { me } = dc(); document.querySelectorAll('.caIn').forEach(x => x.remove()); if (me) return;
    const v = $('v-oggi'); if (!v) return;
    const d = document.createElement('div'); d.className = 'caIn';
    d.innerHTML = '<span>Stai vedendo la versione dimostrativa con dati di esempio. Entra con il tuo account per i tuoi dati.</span><a href="?#messaggi">Accedi</a>';
    v.prepend(d);
  }
  function paintNav() {
    loginBar();
    const pro = isPro(), list = pro ? PRO : CLIENT;
    document.body.dataset.role = pro ? 'pro' : 'client';
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav) return;
      nav.querySelectorAll('.sep,.who').forEach(x => x.remove());
      const anchor = nav.querySelector('.acc');
      nav.querySelectorAll('a[data-k]').forEach(a => { a.hidden = !list.includes(a.dataset.k); setLabel(a, pro ? LAB_PRO[a.dataset.k] : LAB_CLI[a.dataset.k], nav.id === 'tabs'); }); /* AY r44: etichette corte solo nella barra in basso */
      list.forEach(k => { const a = nav.querySelector(`a[data-k="${k}"]`); if (a) anchor ? nav.insertBefore(a, anchor) : nav.appendChild(a); });
    });
    guard();
    if (window.COACHPRO) window.COACHPRO.nav();
  }
  /* Accesso appena fatto: il modulo di login sta in Messaggi, quindi senza questo il professionista
     (coach o collaboratore) resterebbe sull'elenco chat dei clienti invece di aprire la Dashboard. */
  let wasOut = !!window.DC && !window.DC.me, fresh = false; // la chat può aver già detto "fuori" prima che questo file venisse caricato
  addEventListener('dc-auth', () => { const { me } = dc(); if (!me) { wasOut = true; fresh = false; } else if (wasOut) { wasOut = false; fresh = true; } });
  function guard() {
    const k = location.hash.slice(1).split('?')[0]; const { me } = dc();
    if (k === 'esecuzioni') { try { sessionStorage.setItem('trTab', 'done'); } catch (e) {} location.replace('#allenamento'); return; } // D5: alias storico → Allenamenti · Completati
    if (!me) return; // prima dell'accesso non si sposta nulla
    const justIn = fresh && dc().prof; if (justIn) fresh = false;
    if (isPro() && (!k || CLIENT_ONLY.includes(k) || (justIn && k === 'messaggi'))) location.replace('#dashboard');
    else if (!isPro() && PRO_ONLY.includes(k)) location.replace('#oggi');
  }
  addEventListener('hashchange', () => { guard(); show(); });

  /* ---------------- dati del coach ---------------- */
  let D = null, loading = null, noBg = false, mustFetch = false;
  /* Disegno immediato: se ci sono dati (in memoria o salvati dall'ultima visita) la sezione si vede subito
     e i dati nuovi arrivano in sottofondo; si ridisegna solo se qualcosa è cambiato. "Carico…" solo al primissimo avvio. */
  const withTimeout = (p, ms) => Promise.race([Promise.resolve(p), new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), ms || 10000))]);
  async function prime(box, again, fresh = true) {
    if (noBg) return; const { me } = dc(); if (!me) return;
    if (!D && !mustFetch) { // lista precedente subito da cache (SWR con tetto 1,5 s, poi DCACHE)
      let c = null;
      if (window.SWR) { try { c = await withTimeout(window.SWR.get('ca:' + me.id), 1500); } catch (e) {} }
      if (!c && window.DCACHE) { try { c = window.DCACHE.peek('ca:' + me.id); } catch (e) {} }
      if (c && !D && dc().me && dc().me.id === me.id) D = c;
    }
    if (!D) {
      if (!box.querySelector('h1,h2,h3,.c,.caL,table')) box.innerHTML = '<p class="note">Carico…</p>'; // r182 snapshot resta
      // AT: al primo carico post-login le query fredde (auth appena rinfrescata, istanza lenta)
      // superano spesso i 12 s e l'errore compariva a ogni login, benché Riprova risolvesse in
      // pochi secondi. Ora: un secondo tentativo silenzioso con tetto più largo (30 s) prima di
      // mostrare l'errore. Il comportamento di Riprova resta identico.
      let loaded = false;
      for (const cap of [6000, 10000]) /* r210 mai elenco bloccato decine di secondi */ {
        // load() riusa la promessa in corso: il secondo giro attende lo stesso caricamento
        // (che di solito completa pochi secondi dopo il primo tetto), senza duplicare query.
        try { await withTimeout(load(true), cap); loaded = true; break; }
        catch (e) { if (D) { loaded = true; break; } }
      }
      if (!loaded) { // sblocco UI: errore chiaro + riprova, mai «Carico…» infinito
        if (!D && !box.querySelector('.caL,.c,table')) { box.innerHTML = '<h1>Clienti</h1><p class="note">Caricamento non riuscito: la rete sta impiegando troppo tempo. Controlla la connessione e riprova: i tuoi dati non sono stati toccati.</p><button type="button" class="btn" data-ca-retry="1">Riprova</button>';
          const rb = box.querySelector('[data-ca-retry]'); if (rb) rb.onclick = () => { loading = null; prime(box, again, fresh).then(() => again && again()); }; }
        return;
      }
      mustFetch = false; return;
    }
    if (!fresh) return;
    const was = D, k = location.hash;
    load(true).then(n => { if (!n || n === was || location.hash !== k || window.SWR.same(was, n) || window.SWR.busy(box)) return; noBg = true; Promise.resolve(again()).finally(() => { noBg = false; }); });
  }
  async function q(p) { try { const r = await withTimeout(p, 4000); return r.error ? null : r.data; } catch (e) { return null; } } // nessuna query blocca la lista oltre 10 s
  async function load(force) {
    if (D && !force) return D; if (loading) return loading;
    const { sb, me } = dc(); const since = iso(new Date(Date.now() - 7 * DAY));
    loading = (async () => {
      // Solo i campi del riepilogo: i piani interi (giornate, opzioni, varianti) pesano MB e li apre l'editor.
      const MPSEL = 'client_id,updated_at,pn:plan->>name,mode:plan->>mode,kcal:plan->kcal,p:plan->p,c:plan->c,f:plan->f,nweeks:plan->nweeks,w0k:plan->weeks->0->kcal,w0p:plan->weeks->0->p,w0c:plan->weeks->0->c,w0f:plan->weeks->0->f,' + Array.from({ length: 12 }, (_, k) => `m${k}:plan->meals->${k}->>kcal`).join(',') + ',' + Array.from({ length: 12 }, (_, k) => `n${k}:plan->meals->${k}->>name`).join(',');
      const mpRow = r => { let n = 0; for (let k = 0; k < 12; k++) if (r['m' + k] != null || r['n' + k] != null) n = k + 1; return { client_id: r.client_id, updated_at: r.updated_at, plan: { name: r.pn || '', mode: r.mode, kcal: r.kcal, p: r.p, c: r.c, f: r.f, nweeks: r.nweeks, weeks0: r.w0k != null ? { kcal: r.w0k, p: r.w0p, c: r.w0c, f: r.w0f } : null, meals: new Array(n).fill({}) } }; };
      // riepilogo precalcolato (colonna summ, SQL meal-plans-summ): una sola colonna piccola invece di 37 campi letti dentro piani da 200 KB
      const smRow = r => { const S = r.summ || {}, W = Array.isArray(S.weeks) && S.weeks[0]; return { client_id: r.client_id, updated_at: r.updated_at, plan: { name: S.name || '', wks: Array.isArray(S.weeks) ? S.weeks.map(w => w && !w.brk && w.kcal != null ? +w.kcal : null) : null, mode: S.mode, kcal: S.kcal, p: S.p, c: S.c, f: S.f, nweeks: S.nweeks, weeks0: W && W.kcal != null ? { kcal: W.kcal, p: W.p, c: W.c, f: W.f } : null, meals: new Array(+S.nm || 0).fill({}) } }; };
      const [cl, msg, forms, logs, wk, meals, supps, notes, diary, sub, csubs, offers] = await Promise.all([
        q(sb.from('profiles').select('id,name,created_at,deleted_at').eq('pro_id', me.id).order('name')).then(r => r || q(sb.from('profiles').select('id,name,created_at').eq('pro_id', me.id).order('name'))),
        q(sb.from('messages').select('client_id,sender,created_at,read_at').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(1000)),
        q(sb.from('form_assign').select('id,client_id,title,status,seen_at,done_at,created_at,kind').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(1000)),
        q(sb.from('workout_logs').select('id,client_id,name,done_at,seen_at,feeling').eq('pro_id', me.id).order('done_at', { ascending: false }).limit(300)),
        q(sb.from('workouts').select('id,client_id,name,archived,updated_at,weeks,start_date,pos').eq('pro_id', me.id)),
        q(sb.from('meal_plans').select('client_id,updated_at,summ').eq('pro_id', me.id)).then(r => r && !r.some(x => !x.summ) ? r.map(smRow) : q(sb.from('meal_plans').select(MPSEL).eq('pro_id', me.id)).then(r2 => r2 && r2.map(mpRow))),
        q(sb.from('supp_plans').select('client_id,plan,updated_at').eq('pro_id', me.id)),
        q(sb.from('map_notes').select('id,client_id,kind,status,seen_by_pro,created_at').eq('pro_id', me.id).eq('status', 'open')),
        q(sb.from('food_diary').select('client_id,day').eq('pro_id', me.id).gte('day', since)),
        q(sb.from('pro_subs').select('*').eq('pro_id', me.id).maybeSingle()),
        q(sb.from('client_subs').select('*').eq('pro_id', me.id).order('updated_at', { ascending: false })),
        q(sb.from('sub_offers').select('*').eq('pro_id', me.id).order('pos').order('created_at'))
      ]);
      if (!cl && D) { loading = null; return D; } // rete assente: restano i dati che ci sono
      if (cl && !cl.length && D && D.cl && D.cl.length && !D.__emptyOnce) { D.__emptyOnce = 1; loading = null; setTimeout(() => { load(true).catch(() => {}); }, 4000); return D; } // r211: elenco vuoto improvviso (sessione in rinnovo): tengo la lista e riprovo; vuoto solo se confermato
      // una query andata in timeout non deve cancellare i dati già caricati (e finire in cache come "Nessun piano")
      const P0 = D || {}, keep = (v, k) => v || P0[k] || [];
      /* r210: risposta vuota transitoria (auth/RLS) non cancella elenco buono né cache: resta banner+elenco */
      const clOk = cl && cl.length ? cl : (P0.cl && P0.cl.length ? null : cl);
      D = { cl: clOk ? clOk.filter(c => !c.deleted_at) : (P0.cl || []), archived: clOk ? clOk.filter(c => c.deleted_at) : (P0.archived || []), msg: keep(msg, 'msg'), forms: keep(forms, 'forms'), logs: keep(logs, 'logs'), wk: keep(wk, 'wk'), meals: keep(meals, 'meals'), mealsOk: meals !== null || !!P0.mealsOk, supps: keep(supps, 'supps'), notes: notes || [], diary: diary || [], sub, subsOk: csubs !== null, csubs: csubs || [], offers: offers || [] };
      loading = null; if (window.SWR && dc().me && dc().me.id === me.id) window.SWR.set('ca:' + me.id, D); return D;
    })();
    return loading;
  }
  const by = (arr, k = 'client_id') => arr.reduce((m, x) => ((m[x[k]] = m[x[k]] || []).push(x), m), {});
  /*G-wk*/ const WK_VOL = new Set(['id', 'ex', 'pos', 'created_at', 'updated_at', 'uid', 'key', 'done', 'seen_at']);
  const wkCanon = v => { if (Array.isArray(v)) return '[' + v.map(wkCanon).join(',') + ']'; if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => !WK_VOL.has(k)).map(k => JSON.stringify(k) + ':' + wkCanon(v[k])).join(',') + '}'; if (typeof v === 'string') return JSON.stringify(v.trim().replace(/\s+/g, ' ')); return JSON.stringify(v == null ? null : v); };
  const wkSig = w => wkCanon({ n: String(w.name || '').trim().toLowerCase(), items: w.items || [], weeks: w.weeks == null ? null : w.weeks });
  const wkProgKey = w => (w.start_date || '') + '|' + (w.weeks == null ? '' : w.weeks);
  /* Raggruppa le schede per programma (inizio+settimane), deduplica per id e per contenuto
     canonico (nome+esercizi senza id/pos/timestamp), poi fonde i programmi con elenco identico:
     l'elenco si mostra una volta sola, con nota sul numero di programmi uguali. */
  const wkGroups = list => {
    const seenId = new Set(), byProg = new Map(); let total = 0;
    (list || []).forEach(w => { if (!w || w.archived) return; const idk = w.id != null ? 'id:' + w.id : null; if (idk && seenId.has(idk)) return; if (idk) seenId.add(idk); total++;
      const pk = wkProgKey(w); if (!byProg.has(pk)) byProg.set(pk, { key: pk, start: w.start_date || '', weeks: w.weeks, sigs: new Map() });
      const g = byProg.get(pk), sg = wkSig(w); if (!g.sigs.has(sg)) g.sigs.set(sg, w); });
    const merged = new Map();
    byProg.forEach(g => { const lk = [...g.sigs.keys()].join('\u00a7'); if (!merged.has(lk)) merged.set(lk, { list: [...g.sigs.values()], progs: [] }); merged.get(lk).progs.push(g); });
    const groups = [...merged.values()].map(m => { const g0 = m.progs[0];
      const base = 'Programma' + (g0.start ? ' dal ' + fmtD(g0.start) : '') + (g0.weeks > 1 ? ' \u00b7 ' + g0.weeks + ' settimane' : '');
      return { list: m.list, n: m.progs.length, label: m.progs.length > 1 ? base + ' \u00b7 ' + m.progs.length + ' programmi con le stesse schede' : base }; });
    const unique = groups.reduce((a, g) => a + g.list.length, 0);
    return { groups, total, unique, progs: byProg.size };
  };
  const wkNamesHtml = list => { const G = wkGroups(list); if (!G.unique) return '';
    const names = [...new Set(G.groups.flatMap(g => g.list.map(w => String(w.name || '').trim())))];
    return names.map(n => esc(n)).join(', ') + (G.total > G.unique ? ` <span class="note">(${G.unique} schede diverse \u00b7 ${G.total} schede in ${G.progs} programmi nel profilo)</span>` : ''); };
  /*/G-wk*/
  /*G-msg*/ const msgCollapse = (msgs, txtOf) => { const out = [], ix = new Map();
    (msgs || []).forEach(m => { const t = String(txtOf(m) || '').trim().replace(/\s+/g, ' '); const k = t ? m.sender + '|' + m.kind + '|' + t : null;
      if (k && ix.has(k)) { const e = out[ix.get(k)]; e.n++; e.created_at = m.created_at; out.splice(ix.get(k), 1); out.push(e); out.forEach((x, j) => { if (x._k) ix.set(x._k, j); }); }
      else { const e = { sender: m.sender, kind: m.kind, txt: t, created_at: m.created_at, n: 1, _k: k }; out.push(e); if (k) ix.set(k, out.length - 1); } });
    return out; }; /*/G-msg*/

  // Anteprima "Vedi come cliente": sola lettura, con i dati che il professionista già può leggere (RLS invariate).
  async function asClient(cid) {
    const c = D.cl.find(z => z.id === cid); if (!c) return; const i = info(c); const { sb, me } = dc();
    const o = document.createElement('div'); o.className = 'plO';
    o.innerHTML = `<div class="plB" style="max-width:760px"><div class="plHd"><h2>👁 Come vede l'app ${esc(c.name || 'il cliente')}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div><p class="note">Anteprima in sola lettura: nessun dato viene modificato. Mostra Dati salute per categorie, piano, schede, diario, ultimi messaggi e abbonamento dal punto di vista del cliente.</p><div id="caAsC"><p class="note">Carico…</p></div></div>`;
    document.body.appendChild(o);
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-plx]')) o.remove(); });
    const P = i.meal && i.meal.plan, S = i.supp && i.supp.plan;
    /* D.meals/D.wk di load() sono riepiloghi leggeri per i conteggi (pasti vuoti creati da
       mpRow, schede senza items): per l'anteprima servono piano e schede completi del cliente. */
    let fullP = null, fullWk = null, health = '';
    try {
      const [mp, wkR] = await Promise.all([
        sb.from('meal_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle(),
        sb.from('workouts').select('id,name,items,weeks,start_date,archived,pos,updated_at').eq('client_id', cid).order('archived').order('pos').order('created_at')
      ]);
      if (mp && !mp.error && mp.data) fullP = mp.data.plan;
      if (wkR && !wkR.error) fullWk = wkR.data || [];
    } catch (e) {}
    try { // Dati salute per categorie: stessa fusione multi-sorgente e stesso rendering di preview.js
      if (window.STATS && window.CLIENTPREVIEW_HEALTH) {
        const D2 = await window.STATS.data(cid, true);
        const days = Object.values(D2.H || {}).sort((a, b) => a.day < b.day ? -1 : 1);
        health = window.CLIENTPREVIEW_HEALTH(days);
      }
    } catch (e) {}
    const PE = fullP || P;
    const mealLi = (m, ix) => {
      const F = window.PLANS && window.PLANS.foodsOf ? window.PLANS.foodsOf(m) : (m.foods || []);
      const nm = String(m.n || m.name || '').trim() || ('Pasto ' + (ix + 1));
      const qty = f => window.PLANS && window.PLANS.qty ? window.PLANS.qty(f) : (f.g ? f.g + ' g' : '');
      return `<li><b>${esc(m.t ? m.t + ' · ' : '')}${esc(nm)}</b>${F.length ? ': ' + F.map(f => esc(f.name || f.n || '') + (qty(f) ? ' ' + esc(qty(f)) : '')).join(', ') : ''}</li>`;
    };
    /* Giornate multiple (allenamento/riposo): tutte le giornate con i loro pasti reali,
       come in mealHtml; giornata singola: i pasti del piano. */
    const meals = PE ? (Array.isArray(PE.days) && PE.days.length > 1
      ? PE.days.map(d => `<li style="list-style:none;margin-top:6px"><b>${esc(d.n || 'Giornata')}</b></li>` + (d.meals || []).map(mealLi).join('')).join('')
      : (PE.meals || []).map(mealLi).join('')) : '';
    const supps = S ? ((S.items || []).map(x => `<li><b>${esc(x.name)}</b>${x.dose ? ' · ' + esc(x.dose) : ''}${x.timing ? ' · ' + esc(x.timing) : ''}</li>`).join('')) : '';
    /* Schede: raggruppate per programma e deduplicate per contenuto canonico (wkGroups):
       i programmi con le stesse schede si mostrano una volta sola, con intestazione. */
    const wkG = wkGroups(fullWk || i.wk);
    const wkHtml = wkG.unique ? wkG.groups.map(g => `${wkG.groups.length > 1 || g.n > 1 ? `<p style="margin:8px 0 2px"><b>${esc(g.label)}</b></p>` : ''}${g.list.map(w => `<p><b>${esc(w.name)}</b> · ${(w.items || []).length} esercizi</p>`).join('')}`).join('') : '<p class="note">Il cliente non vede nessuna scheda.</p>';
    let msgs = [], diary = [];
    try { const r = await sb.from('messages').select('sender,kind,body,transcript,created_at').eq('client_id', cid).order('created_at', { ascending: false }).limit(8); msgs = r.data || []; } catch (e) {}
    /* Messaggi identici (stesso mittente, tipo e testo normalizzato) mostrati una volta sola
       con conteggio xN, anche se non consecutivi o con timestamp diversi (msgCollapse). */
    const msgTxt = m => m.kind === 'audio' ? '🎙️ ' + (m.transcript || 'vocale') : (m.body || '');
    const msgsC = msgCollapse(msgs.slice().reverse(), msgTxt);
    const msgsHtml = msgsC.length ? msgsC.map(m => `<p><b>${m.sender === me.id ? 'Tu (coach)' : esc((c.name || 'Cliente').split(' ')[0])}:</b> ${esc(m.txt)}${m.n > 1 ? ' <small class="note">×' + m.n + '</small>' : ''} <small class="note">${ago(m.created_at)}</small></p>`).join('') : '<p class="note">Nessun messaggio.</p>';
    try { const r = await sb.from('food_diary').select('day').eq('client_id', cid).order('day', { ascending: false }).limit(14); diary = [...new Set((r.data || []).map(x => x.day))]; } catch (e) {}
    const box = o.querySelector('#caAsC'); if (!box) return;
    box.innerHTML = `
      <div class="caG">
        <div class="c" style="grid-column:1/-1"><h3>❤️ Dati salute</h3>${health || '<p class="note">Dati salute non disponibili in anteprima.</p>'}</div>
        <div class="c"><h3>🍽️ Piano alimentare</h3>${PE ? `<p>${esc(PE.name || 'Piano attuale')} · ${esc(PE.kcal)} kcal · P ${esc(PE.p)} C ${esc(PE.c)} G ${esc(PE.f)}</p>${meals ? '<ul>' + meals + '</ul>' : ''}` : '<p class="note">Il cliente non vede nessun piano alimentare.</p>'}</div>
        <div class="c"><h3>💊 Integrazione</h3>${S ? (supps ? '<ul>' + supps + '</ul>' : '<p class="note">Protocollo vuoto.</p>') : '<p class="note">Il cliente non vede nessun protocollo.</p>'}</div>
        <div class="c"><h3>📋 Schede allenamento</h3>${wkHtml}<p class="note">${i.logs.length ? 'Ultimo allenamento completato: ' + esc(i.logs[0].name || '') + ', ' + ago(i.logs[0].done_at) : 'Nessun allenamento completato.'}</p></div>
        <div class="c"><h3>📔 Diario alimentare</h3><p>Compilato ${i.diaryDays} giorni su 7.${diary.length ? '<br>Ultimi giorni: ' + diary.slice(0, 7).map(d => fmtD(d)).join(', ') : ''}</p></div>
        <div class="c"><h3>💬 Ultimi messaggi in chat</h3>${msgsHtml}</div>
        <div class="c"><h3>⭐ Abbonamento</h3>${i.sub ? `<p>${esc(i.sub.name || 'Pacchetto attivo')} · stato: ${esc(i.sub.status || '')}${i.sub.current_end ? ' · fino al ' + fmtD(i.sub.current_end) : ''}</p>` : '<p class="note">Nessun pacchetto attivo: il cliente vede l\u2019invito ad attivare un percorso.</p>'}<p class="note">Modalità: ${c.mode === 'solo' ? 'autonomo (senza coach)' : 'con il tuo coach'}.</p></div>
      </div>`;
  }
  // abbonamento messo su «Terminato» e nessun altro aperto: cliente passato (Davide 26/12). Chi non ha abbonamenti segnati resta tra gli attivi
  const pastSub = id => { const L = ((D && D.csubs) || []).filter(s => s.client_id === id); return L.length > 0 && L.every(s => s.status === 'ended'); };
  function info(c) {
    const me = dc().me; const M = by(D.msg)[c.id] || [];
    return {
      unread: M.filter(m => m.sender !== me.id && !m.read_at).length, lastMsg: M[0] && M[0].created_at,
      logs: (by(D.logs)[c.id] || []), forms: by(D.forms)[c.id] || [],
      wk: (by(D.wk)[c.id] || []).filter(w => !w.archived), meal: D.meals.find(m => m.client_id === c.id), supp: D.supps.find(m => m.client_id === c.id),
      notes: by(D.notes)[c.id] || [], diaryDays: new Set((by(D.diary)[c.id] || []).map(r => r.day)).size,
      sub: D.csubs.find(s => s.client_id === c.id && s.status !== 'ended')
    };
  }
  function trialTxt() {
    const s = D && D.sub; if (!s) return null;
    if (s.status === 'active') return { ok: true, t: 'Abbonamento attivo' + (s.current_end ? ' fino al ' + fmtD(s.current_end) : '') };
    const left = Math.ceil((new Date(s.trial_end) - Date.now()) / DAY);
    return left > 0 ? { ok: left > 5, t: `Prova gratuita: ${left === 1 ? 'manca 1 giorno' : 'mancano ' + left + ' giorni'} (fino al ${fmtD(s.trial_end)})` } : { ok: false, t: 'Prova gratuita terminata' };
  }

  /* ---------------- Dashboard ---------------- */
  async function drawDash() {
    const box = $('caDash'); const { prof } = dc();
    await prime(box, drawDash);
    const C = D.cl.map(c => ({ c, i: info(c) }));
    const unread = C.reduce((a, x) => a + x.i.unread, 0);
    const formsNew = D.forms.filter(f => f.status === 'done' && !f.seen_at);
    const logsNew = D.logs.filter(l => !l.seen_at);
    const props = D.notes.filter(n => n.kind === 'proposal');
    const noMeal = D.mealsOk ? C.filter(x => !x.i.meal) : [], noWk = C.filter(x => !x.i.wk.length);
    const pend = D.csubs.filter(s => s.status === 'pending');
    const week = D.logs.filter(l => Date.now() - new Date(l.done_at) < 7 * DAY).length;
    const tr = trialTxt(); const h = new Date().getHours();
    const todo = [
      ...C.filter(x => x.i.unread).map(x => ({ t: `Rispondi a ${x.c.name || 'cliente'}`, s: `${x.i.unread} ${x.i.unread === 1 ? 'messaggio' : 'messaggi'} da leggere`, a: `chat:${x.c.id}`, av: x.c.name })),
      ...formsNew.map(f => ({ t: `Leggi «${f.title}»`, s: `${nm(f.client_id)} · compilato ${ago(f.done_at || f.created_at)}`, a: 'go:anamnesi', av: nm(f.client_id) })),
      ...logsNew.slice(0, 8).map(l => ({ t: `${nm(l.client_id)} ha completato ${l.name || 'un allenamento'}`, s: ago(l.done_at) + (l.feeling ? ' · sensazione ' + l.feeling + '/5' : ''), a: `log:${l.client_id}:${l.id}`, av: nm(l.client_id) })),
      ...props.map(n => ({ t: `Proposta sulla mappa di ${nm(n.client_id)}`, s: 'da approvare o no · ' + ago(n.created_at), a: `map:${n.client_id}`, av: nm(n.client_id) })),
      ...pend.map(s => ({ t: `${nm(s.client_id)} chiede il pacchetto «${s.name}»`, s: 'richiesta di abbonamento · ' + ago(s.created_at), a: 'go:abbonamento', av: nm(s.client_id) })),
      ...noMeal.slice(0, 5).map(x => ({ t: `Crea il piano alimentare di ${x.c.name || 'cliente'}`, s: 'nessun piano assegnato', a: `meal:${x.c.id}`, av: x.c.name })),
      ...noWk.slice(0, 5).map(x => ({ t: `Crea la scheda di ${x.c.name || 'cliente'}`, s: 'nessuna scheda di allenamento', a: `wk:${x.c.id}`, av: x.c.name }))
    ];
    box.innerHTML = `<h1 class="dc-greet">${h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera'}${prof.name ? ', ' + esc(prof.name.split(' ')[0]) : ''}</h1>
      <p class="sub dc-greet-sub">${new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })} · ${D.cl.length} ${D.cl.length === 1 ? 'cliente' : 'clienti'} · ${week} allenamenti completati negli ultimi 7 giorni</p>
      <div id="caFb"></div>
      ${tr && !tr.ok ? `<div class="caBan"><span>${esc(tr.t)}.</span><a class="btn" href="#abbonamento">Vedi abbonamento</a></div>` : ''}
      <div class="caK" data-sec="kpi" data-sec-l="Contatori" role="group" aria-label="Contatori da seguire">
        ${kpi('Messaggi da leggere', unread, 'go:messaggi')}
        ${kpi('Questionari da leggere', formsNew.length, 'go:anamnesi')}
        ${kpi('Allenamenti da rivedere', logsNew.length, 'go:allenamento')}
        ${kpi('Proposte mappa', props.length, 'go:mappa')}
        ${kpi('Senza piano alimentare', noMeal.length, 'go:piani')}
        ${kpi('Senza scheda allenamento', noWk.length, 'go:allenamento')}
      </div>
      <div data-sec="todo" data-sec-l="Da fare"><h2 style="font-size:18px;margin:4px 0 8px">Da fare</h2>
      ${todo.length ? `<div class="caL">${todo.slice(0, 14).map(x => item(x.av, x.t, x.s, x.a)).join('')}</div>` : '<p class="note">Niente in sospeso. Tutti i clienti sono seguiti.</p>'}</div>
      <div id="cpDashX" data-sec="cp" data-sec-l="Segnali, agenda e foto"></div>
      <div data-sec="foto" data-sec-l="Foto progressi" id="caFoto"></div>
      <div data-sec="compiti" data-sec-l="Compiti dei clienti" id="caCmpAll"></div>
      <div data-sec="cl" data-sec-l="Tabella clienti"><h2 style="font-size:18px">Clienti</h2>
      ${window.CLX && C.length ? window.CLX.bar('dash') + window.CLX.table(C.filter(x => window.CLX.match(x.c, 'dash'))) : clientTable(C)}</div>`;
    if (window.COACHPRO) window.COACHPRO.dash($('cpDashX'));
    if (window.COMPITI) window.COMPITI.mountAll($('caCmpAll'), D.cl); // da fare / completati di tutti i clienti
    if (window.FOTOPROG) window.FOTOPROG.dash($('caFoto')); // foto progressi dei clienti: con Personalizza o «Metti come prima cosa» va in cima
  }
  // le notifiche push funzionano con Web Push standard su telefono, tablet e desktop: nessun servizio esterno da collegare
  const nm = id => ((D.cl.find(c => c.id === id) || {}).name) || 'Cliente';
  const kpi = (l, n, a) => `<button type="button" data-a="${a}" class="${n ? 'hot' : 'zero'}" title="${l}: ${n}" aria-label="${l}: ${n}"><b>${n}</b><small>${l}</small></button>`;
  const item = (av, t, s, a, go = 'Apri') => { const cid = String(a).split(':')[1] || ''; return `<button type="button" class="caI" data-a="${a}"><span class="av"${/^[0-9a-f-]{36}$/i.test(cid) ? ` data-cid="${cid}"` : ''}>${esc(ini(av))}</span><span class="g"><b>${esc(t)}</b><small>${esc(s)}</small></span><span class="go">${go} ›</span></button>`; };
  function clientTable(C) {
    if (!C.length) return `<p class="note">Nessun cliente ancora. ${invite()}</p>`;
    return `<div class="c" style="overflow-x:auto;padding:6px 8px"><table class="caT"><tr><th>Cliente</th><th>Ultimo allenamento</th><th class="hide">Diario 7 gg</th><th class="hide">Ultimo messaggio</th><th>Piano</th><th>Scheda</th><th class="hide">Abbonamento</th></tr>
      ${C.map(({ c, i }) => `<tr data-c="${c.id}"><td><b>${esc(c.name || 'Senza nome')}</b>${i.unread ? ` <span class="caW">· ${i.unread} nuovi</span>` : ''}</td><td>${ago(i.logs[0] && i.logs[0].done_at)}</td><td class="hide">${i.diaryDays}/7</td><td class="hide">${ago(i.lastMsg)}</td>
        <td>${i.meal ? '<span class="caOk">✓</span>' : '<span class="caNo">–</span>'}</td><td>${i.wk.length ? '<span class="caOk">✓</span>' : '<span class="caNo">–</span>'}</td><td class="hide">${i.sub ? esc(i.sub.status === 'active' ? i.sub.name || 'Attivo' : i.sub.status === 'pending' ? 'Richiesta' : 'In pausa') : '<span class="caNo">–</span>'}</td></tr>`).join('')}</table></div>`;
  }
  function invite() {
    const { prof } = dc(); if (!prof || !prof.code) return '';
    return `<details class="ptInv"><summary class="chip">🔗 Invito</summary><div class="ptInvBody">Link universale per i clienti nuovi (il profilo si crea e si collega a te; chi hai già iscritto entra la prima volta dal suo link personale, in Nuovo cliente): <code>${esc(location.origin + '/?coach=' + prof.code + '&accesso=1')}</code> <button type="button" class="chip" data-a="copy">Copia link</button> <button type="button" class="chip" data-a="regen">Rigenera codice</button></div></details>`;
  }

  /* ---------------- Clienti ---------------- */
  let selC = null, cTab = 'sum', srch = '', cF = 'all', archView = false;
  const routeState=()=>{try{const q=new URLSearchParams((location.hash.split('?')[1]||''));const s=JSON.parse(sessionStorage.getItem('caRoute')||'null');const v=q.get('c')||(s&&s.c);if(v){selC=v;cTab=q.get('t')||(s&&s.t)||'sum';cF=q.get('f')||(s&&s.f)||'all';srch=q.get('q')||(s&&s.q)||'';archView=!!(q.get('a')||(s&&s.a));}}catch(e){}};
  const saveRoute=()=>{try{sessionStorage.setItem('caRoute',JSON.stringify({c:selC,t:cTab,f:cF,q:srch,a:archView?1:0}));if(location.hash.startsWith('#clienti')){const q=new URLSearchParams();if(selC)q.set('c',selC);if(cTab&&cTab!=='sum')q.set('t',cTab);if(cF&&cF!=='all')q.set('f',cF);if(srch)q.set('q',srch);if(archView)q.set('a','1');history.replaceState(null,'','#clienti'+(q.toString()?'?'+q:''));}}catch(e){}};
  routeState();
  /* AW: archivio utenti eliminati (30 giorni) */
  const AW_ARCHIVE_DAYS = 30;
  const awDaysLeft = deletedAt => { const t = new Date(deletedAt).getTime(); if (!isFinite(t)) return AW_ARCHIVE_DAYS; return Math.max(0, AW_ARCHIVE_DAYS - Math.floor((Date.now() - t) / 86400000)); };
  const awActiveOnly = list => (list || []).filter(c => !c.deleted_at);
  window.__AW = { daysLeft: awDaysLeft, activeOnly: awActiveOnly, ARCHIVE_DAYS: AW_ARCHIVE_DAYS };
  let listY = null; // posizione nella lista Clienti: aprendo una scheda si salva, tornando si ripristina (anche dopo ridisegno async)
  const saveListY = () => { if (location.hash !== '#clienti') return; listY = window.scrollY || 0; if (window.BACKNAV && BACKNAV.saveViewScroll) BACKNAV.saveViewScroll('clienti-list'); };
  const restoreListY = () => { if (listY == null) return; const y = listY; listY = null; if (window.BACKNAV && BACKNAV.scrollRestore) BACKNAV.scrollRestore(y); else window.scrollTo(0, y); };
  const homes = {}, borrowed = {};
  function borrow(id, into) { // sposta diario/statistiche dentro la scheda cliente
    /* il riferimento resta salvato: i re-render della scheda (innerHTML) scollegano il nodo
       dal documento e getElementById non lo troverebbe più (area Statistiche vuota al rientro) */
    const n = $(id) || borrowed[id]; if (!n) return; borrowed[id] = n;
    if (!homes[id] && n.parentNode) homes[id] = { p: n.parentNode, next: n.nextSibling };
    into.appendChild(n); n.hidden = false;
  }
  function giveBack() { Object.entries(homes).forEach(([id, h]) => { const n = $(id) || borrowed[id]; if (n && n.parentNode !== h.p) { h.p.insertBefore(n, h.next); if (id === 'nDia') n.hidden = true; } }); }

  /* r215: apre il questionario preciso dalla scheda cliente (screening alimentare/circadiano con le loro schede) */
  async function openForm(id, kind, cid) {
    if (kind === 'profilo_alim' && window.FOODPROF && FOODPROF.openCoach && cid) return FOODPROF.openCoach(cid, nm(cid));
    if (kind === 'screen_circ' && window.CIRCSCR && CIRCSCR.openCoach && cid) return CIRCSCR.openCoach(cid, nm(cid));
    if (window.XFORMS && XFORMS.open) { try { if (await XFORMS.open(id)) { const f = (D && D.forms || []).find(z => z.id === id); if (f && f.status === 'done' && !f.seen_at) f.seen_at = new Date().toISOString(); return; } } catch (er) {} }
    try { sessionStorage.setItem('xfOpen', String(id)); } catch (er) {} location.hash = '#anamnesi';
  }
  const tabBtn = (k, id) => window.PLANTAB ? `<button type="button" class="ptOpen" data-pt-keep data-a="ptab:${id}:${k}" aria-label="Vedi in tabella">Tabella</button>` : ''; // plantab.js, accanto al titolo: il riquadro resta compatto
  const asgBtn = (k, id) => ` <button type="button" class="btn ghost caAsg" data-a="asg:${id}:${k}">${{ wk: 'Assegna nuovo programma', meal: 'Assegna nuovo piano', supp: 'Assegna nuova integrazione' }[k]}</button>`; // plans.js assignTo
  async function clientSection(tab, c, i, b) {
    const { sb } = dc();
    if (tab === 'wk') { b.innerHTML = `<div class="c">${tabBtn('wk', c.id)}<h3>Allenamento</h3>${i.wk.length ? `<p>${wkNamesHtml(i.wk)}</p>` : '<p class="note">Nessuna scheda.</p>'}<p class="note">${i.logs.length ? 'Ultimo: ' + esc(i.logs[0].name || 'allenamento') + ', ' + ago(i.logs[0].done_at) : 'Nessun allenamento completato.'}</p><p class="note" data-wkdr hidden></p><button class="btn" data-a="wk:${c.id}">Apri schede allenamento</button> <button type="button" class="btn ghost" data-t="tst">📈 Andamento nel tempo</button>${asgBtn('wk', c.id)}</div>`;
      // programmi in bozza: senza questa riga «Nessuna scheda» fa credere che non ci sia nulla di pronto
      if (window.PLANS && PLANS.wkDrafts) PLANS.wkDrafts(c.id).then(D0 => { const x = b.querySelector('[data-wkdr]'); if (!x || !D0.length) return; x.hidden = false; x.innerHTML = `${D0.length === 1 ? '1 programma in bozza' : D0.length + ' programmi in bozza'}, il cliente non ${D0.length === 1 ? 'lo' : 'li'} vede. <button type="button" class="chip" data-a="asg:${c.id}:wk-draft">Vedi le bozze</button>`; }).catch(() => {});
      return; }
    if (tab === 'meal') {
      b.innerHTML = '<div class="c"><h3>Alimentazione</h3><p class="note">Carico il piano…</p></div>';
      let PE = i.meal && i.meal.plan;
      try { const r = await sb.from('meal_plans').select('plan,updated_at').eq('client_id', c.id).maybeSingle(); if (r && !r.error && r.data) PE = r.data.plan; } catch (e) {}
      if (!b.isConnected) return;
      if (!window.PLANS) { setTimeout(() => { if (b.isConnected) clientSection(tab, c, i, b); }, 200); return; }
      /* Davide 23/12: qui solo titolo e specifiche brevi; il piano completo e i precedenti stanno nella finestrella (plans.js mealWindow) */
      b.innerHTML = `<div class="c" data-nosearch>${tabBtn('meal', c.id)}<h3>Alimentazione</h3>${PE ? window.PLANS.mealCard(PE, nm(c.id)) : '<p class="note">Nessun piano alimentare attivo.</p>'}<button class="btn" data-a="meal:${c.id}">${PE ? 'Modifica piano alimentare' : 'Crea piano alimentare'}</button>${PE ? '' : ' <button type="button" class="btn ghost" data-mealwin>Piani precedenti</button>'}${asgBtn('meal', c.id)}</div>`;
      b.querySelector('[data-mealwin]').onclick = () => window.PLANS.mealWindow(c.id, nm(c.id)); return;
    }
    if (tab === 'supp') {
      let S = i.supp && i.supp.plan;
      try { const r = await sb.from('supp_plans').select('plan,updated_at').eq('client_id', c.id).maybeSingle(); if (r && !r.error && r.data) S = r.data.plan; } catch (e) {}
      if (!b.isConnected) return;
      const items = S ? (S.items || []).map(x => `<li><b>${esc(x.name || '')}</b>${x.dose ? ' · ' + esc(x.dose) : ''}${x.qty != null ? ' · ' + esc(x.qty) + (x.unit ? ' ' + esc(x.unit) : '') : ''}${x.timing ? ' · ' + esc(x.timing) : ''}${x.note ? ' · ' + esc(x.note) : ''}</li>`).join('') : '';
      b.innerHTML = `<div class="c">${tabBtn('supp', c.id)}<h3>Integrazione</h3>${S ? (items ? '<ul>' + items + '</ul>' : '<p class="note">Protocollo vuoto.</p>') : '<p class="note">Nessun protocollo.</p>'}<button class="btn" data-a="supp:${c.id}">${S ? 'Modifica integrazione' : 'Crea protocollo'}</button>${asgBtn('supp', c.id)}</div>`; return;
    }
    if (tab === 'dev') {
      /* r215 (Davide 19/12): i collegamenti stanno in user_id (patient_id è vuoto per Garmin/Oura): prima la query su patient_id
         non trovava nulla e diceva sempre «nessun dispositivo». Ora: collegamenti + ultimi dati ricevuti per fonte. */
      b.innerHTML = '<div class="c"><h3>Dispositivi</h3><p class="note">Carico i collegamenti…</p></div>';
      const DEVL = { garmin: 'Garmin', oura: 'Oura Ring', whoop: 'Whoop', withings: 'Withings', polar: 'Polar', fitbit: 'Fitbit', suunto: 'Suunto', coros: 'Coros', apple: 'Apple Salute', healthkit: 'Apple Salute', hc: 'Health Connect', health_connect: 'Health Connect', google: 'Google Fit' };
      const lab = p => DEVL[String(p || '').toLowerCase()] || String(p || 'Dispositivo');
      const tmo = (pr, ms) => Promise.race([pr, new Promise(r => setTimeout(() => r({ data: null, error: { message: 'timeout' } }), ms))]);
      const since = new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10);
      let rows = null, met = [], hd = [];
      try {
        const [r1, r2, r3] = await Promise.all([
          tmo(sb.from('wearable_connections').select('provider,status,last_sync,last_sync_at,last_error,created_at').eq('user_id', c.id), 10000),
          tmo(sb.from('wearable_metrics').select('provider,day,created_at').eq('user_id', c.id).gte('day', since).order('created_at', { ascending: false }).limit(300), 10000),
          tmo(sb.from('health_days').select('day,updated_at').eq('client_id', c.id).gte('day', since).order('updated_at', { ascending: false }).limit(1), 10000)]);
        if (r1 && !r1.error) rows = r1.data || [];
        if (r2 && !r2.error) met = r2.data || [];
        if (r3 && !r3.error) hd = r3.data || [];
      } catch (e) {}
      if (!b.isConnected) return;
      const lastBy = {}; met.forEach(m => { const k = String(m.provider || '').toLowerCase(); if (!lastBy[k]) lastBy[k] = { at: m.created_at, days: new Set() }; lastBy[k].days.add(m.day); });
      const on = (rows || []).filter(x => !/disconn|revok|scolleg/i.test(x.status || ''));
      const off = (rows || []).filter(x => /disconn|revok|scolleg/i.test(x.status || ''));
      const devRow = x => { const k = String(x.provider || '').toLowerCase(), L = lastBy[k], sy = x.last_sync_at || x.last_sync;
        return `<div class="cpI caDevI" data-dev="${esc(k)}"><div class="g"><b>${esc(lab(x.provider))}</b> <span class="cpTag" style="background:#e3f6ea;color:#1b6b3a">collegato</span><small>Collegato il ${fmtD(x.created_at)}${sy ? ' · ultimo aggiornamento ' + ago(sy) : ''}${L ? ' · dati di ' + L.days.size + (L.days.size === 1 ? ' giorno' : ' giorni') + ' negli ultimi 30' : ' · nessun dato ricevuto negli ultimi 30 giorni'}${x.last_error ? ' · errore: ' + esc(x.last_error) : ''}</small></div></div>`; };
      const extra = Object.keys(lastBy).filter(k => !(rows || []).some(x => String(x.provider || '').toLowerCase() === k));
      const body = rows === null ? '<p class="note">Non riesco a leggere i collegamenti adesso. Riprova tra poco.</p>'
        : on.length || extra.length ? `<div class="cpL caDevL">${on.map(devRow).join('')}${extra.map(k => `<div class="cpI caDevI" data-dev="${esc(k)}"><div class="g"><b>${esc(lab(k))}</b><small>dati ricevuti ${ago(lastBy[k].at)} (collegamento non più attivo)</small></div></div>`).join('')}</div>`
        : '<p class="caDevNone"><b>Nessun dispositivo collegato</b></p>';
      b.innerHTML = `<div class="c"><h3>Dispositivi</h3>${body}${off.length ? `<p class="note">Scollegati: ${off.map(x => esc(lab(x.provider))).join(', ')}</p>` : ''}${hd.length ? `<p class="note">Dati salute dal telefono o da file (Salute, Health Connect, bilancia): ultimo invio ${ago(hd[0].updated_at)}.</p>` : ''}<button class="btn ghost" data-t="st">Vedi i dati in Statistiche</button> <button class="btn ghost" data-a="go:dispositivi">Apri Dispositivi</button></div>`; if (window.STARFIT) STARFIT.coach(b.querySelector('.c'), c.id); return;
    }
    if (tab === 'forms') { /* r219 (Davide 19/12): nella pagina del cliente, i SUOI questionari recenti e storici, ognuno cliccabile subito
         sulle sue risposte. Caricamento diretto per questo cliente (non dipende dal limite globale di 1000 assegnazioni). */
      const st = f => f.status === 'done' ? (f.seen_at ? 'letto' : '<b>da leggere</b>') : f.status === 'draft' ? 'iniziato, non inviato' : 'da compilare';
      const paint = L => { if (!b.isConnected) return; b.innerHTML = `<div class="c"><h3>Questionari</h3>${L.length ? `<div class="cpL caFormL">${L.map(f => `<button type="button" class="cpI caFormI" data-a="xf:${f.id}:${esc(f.kind || '')}" title="Apri questo questionario"><div class="g"><b>${esc(f.title)}</b><small>${st(f)}${f.done_at ? ' · compilato il ' + fmtD(f.done_at) : f.created_at ? ' · inviato il ' + fmtD(f.created_at) : ''}</small></div><span class="caFormGo" aria-hidden="true">Apri ›</span></button>`).join('')}</div>` : '<p class="note">Nessun questionario inviato.</p>'}<button class="btn" data-a="go:anamnesi">Apri Questionari</button></div>`; };
      paint(i.forms || []);
      try { const me = dc().me; if (me) { const r = await sb.from('form_assign').select('id,client_id,title,status,seen_at,done_at,created_at,kind').eq('pro_id', me.id).eq('client_id', c.id).order('created_at', { ascending: false }).limit(500);
        if (r && !r.error && Array.isArray(r.data)) { const seen = new Set(r.data.map(f => f.id)); const all = r.data.concat((i.forms || []).filter(f => !seen.has(f.id)));
          if (D && Array.isArray(D.forms)) { const ids = new Set(D.forms.map(f => f.id)); r.data.forEach(f => { if (!ids.has(f.id)) D.forms.push(f); }); }
          paint(all); } } } catch (e) {}
      return; }
    if (tab === 'prog') { b.innerHTML = `<div class="caG"><div class="c"><h3>Progressi</h3><p>Diario compilato ${i.diaryDays} giorni su 7.</p><p class="note">${i.logs.length ? i.logs.length + ' allenamenti completati registrati, ultimo ' + ago(i.logs[0].done_at) : 'Nessun allenamento completato.'}</p><button class="btn ghost" data-t="pesi">Storico pesi e carichi</button> <button class="btn ghost" data-t="foto">Foto progressi</button> <button class="btn ghost" data-t="obj">Obiettivi</button></div></div>`; return; }
  }
  const DEVL2 = { garmin: 'Garmin', oura: 'Oura Ring', whoop: 'Whoop', withings: 'Withings', polar: 'Polar', fitbit: 'Fitbit', suunto: 'Suunto', coros: 'Coros', apple: 'Apple Salute', healthkit: 'Apple Salute', hc: 'Health Connect', health_connect: 'Health Connect', google: 'Google Fit' };
  async function devStrip(c) {
    const el = $('caDevStrip'); const sb = dc().sb; if (!el || !sb) return;
    try {
      const [r1, r2] = await Promise.all([
        sb.from('wearable_connections').select('provider,status,last_sync,last_sync_at,last_error').eq('user_id', c.id),
        sb.from('wearable_daily').select('provider,day,updated_at').eq('patient_id', c.id).order('updated_at', { ascending: false }).limit(20).then(x => x, () => ({ data: [] }))]);
      if (!el.isConnected) return;
      const rows = (r1 && !r1.error && r1.data) || [];
      const on = rows.filter(x => !/disconn|revok|scolleg/i.test(x.status || ''));
      const lastDaily = {}; ((r2 && r2.data) || []).forEach(x => { const k = String(x.provider || '').toLowerCase(); if (!lastDaily[k]) lastDaily[k] = x; });
      if (!on.length && !Object.keys(lastDaily).length) { el.innerHTML = '<small><b>Dispositivo:</b> Nessun dispositivo collegato</small>'; return; }
      const parts = on.map(x => { const k = String(x.provider || '').toLowerCase(), sy = x.last_sync_at || x.last_sync || (lastDaily[k] && lastDaily[k].updated_at);
        const stale = sy && Date.now() - new Date(sy) > 48 * 3600e3;
        return `<b>${esc(DEVL2[k] || x.provider)}</b> · ${/error|errore/i.test(x.status || '') || x.last_error ? 'errore' : 'collegato'}${sy ? ' · ultima sincronizzazione ' + fmtD(sy) + ' ' + new Date(sy).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + (stale ? ' (da più di 48 ore)' : '') : ' · ultima sincronizzazione non registrata'}`; });
      Object.keys(lastDaily).filter(k => !on.some(x => String(x.provider || '').toLowerCase() === k)).forEach(k => parts.push(`<b>${esc(DEVL2[k] || k)}</b> · dati ricevuti, collegamento non attivo · ultimo dato ${fmtD(lastDaily[k].day)}`));
      el.innerHTML = '<small>Dispositivo collegato: ' + parts.join(' &nbsp;·&nbsp; ') + '</small>';
    } catch (e) { if (el.isConnected) el.innerHTML = '<small>Dispositivo collegato: non riesco a leggerlo adesso</small>'; }
  }
  async function drawClients() { routeState(); saveRoute();
    const box = $('caCl'); await prime(box, drawClients, !selC); if (!D) return; /* r210 prime in errore/timeout: niente crash, Riprova/snapshot restano */
    if (selC && !D.cl.find(c => c.id === selC)) selC = null;
    if (!selC) {
      const CP = window.COACHPRO; if (CP && !CP.ready()) await withTimeout(CP.load('cache'), 1500).catch(() => {}); /* r210 elenco mai bloccato da meta coachpro */
      if (selC) return; /* r354: durante l'attesa una notifica ha aperto la scheda di un cliente: l'elenco non la copre più (app avviata dalla push, si restava sull'elenco) */
      const mt = id => CP ? CP.meta(id) : { ctype: '', active: true };
      const types = CP ? CP.types() : [];
      const CX = window.CLX;
      /* r320: la ricerca aggiorna SOLO l'elenco, mai l'intera pagina: l'input non viene
         distrutto a ogni tasto, focus e cursore restano dove sono e si scrive la parola intera. */
      const renderList = () => {
        const C = (srch ? SMART.filter(D.cl, srch, c => (c.name || '') + ' ' + (c.email || ''), c => c.name) : D.cl).filter(c => { if (CX) return CX.match(c, 'cl'); const m = mt(c.id); return cF === 'all' ? true : cF === 'on' ? m.active !== false : cF === 'off' ? m.active === false : m.ctype === cF; }).map(c => ({ c, i: info(c) }));
        const listHtml = `<div class="caL">${C.map(({ c, i }) => item(c.name, (c.name || 'Senza nome') + (mt(c.id).ctype ? ' · ' + mt(c.id).ctype : '') + (mt(c.id).active === false ? ' (disattivato)' : '') + (pastSub(c.id) ? ' · terminato' : ''), [CX && CX.groupsOf(c.id).length ? CX.groupsOf(c.id).map(g => g.name).join(', ') : null, (CX ? CX.openTasks(c.id) : CP && CP.openTasks(c.id)) ? (CX ? CX.openTasks(c.id) : CP.openTasks(c.id)) + ' task da fare' : null, i.unread ? i.unread + ' messaggi da leggere' : null, 'ultimo allenamento ' + ago(i.logs[0] && i.logs[0].done_at), i.meal || !D.mealsOk ? null : 'senza piano', i.wk.length ? null : 'senza scheda'].filter(Boolean).join(' · '), 'cl:' + c.id, 'Scheda')).join('')}</div>`;
        // chi non si vede col filtro «Attivi»: lo si dice, con un tocco per vederli
        const inC = new Set(C.map(x => x.c.id)), out = CX && CX.filter && CX.filter() === 'on' ? (srch ? SMART.filter(D.cl, srch, c => (c.name || '') + ' ' + (c.email || ''), c => c.name) : D.cl).filter(c => !inC.has(c.id)) : [];
        const foot = out.length ? `<p class="note" id="caPast" style="margin-top:12px">${srch ? (out.length === 1 ? 'Un altro risultato' : out.length + ' altri risultati') + ' tra i clienti passati o disattivati.' : (out.length === 1 ? 'Un cliente passato o disattivato non è in elenco.' : out.length + ' clienti passati o disattivati non sono in elenco.')} <button type="button" class="chip" data-clxf="cl|all">Vedi tutti</button> <a class="chip" href="#archivio">Archivio clienti</a></p>` : '';
        return (CX ? CX.body(C, listHtml) : listHtml) + foot;
      };
      if (archView) {
        const arch = (D.archived || []).slice().sort((a, b) => new Date(b.deleted_at) - new Date(a.deleted_at));
        box.innerHTML = `<button type="button" class="caBack" data-a="archback">‹ Tutti i clienti</button><h1>Archivio utenti eliminati</h1><p class="sub">Gli utenti eliminati restano qui per 30 giorni: puoi ripristinarli con tutti i loro dati. Dopo 30 giorni l'eliminazione diventa definitiva e l'email torna libera per una nuova registrazione.</p>
          ${arch.length ? `<div class="caL">${arch.map(c => `<div class="caI"><div><b>${esc(c.name || 'Senza nome')}</b><p class="note" style="margin:2px 0">Eliminato il ${fmtD(c.deleted_at)} · restano ${awDaysLeft(c.deleted_at)} giorni</p></div><button type="button" class="btn ghost" data-a="restore:${c.id}">Ripristina</button></div>`).join('')}</div>` : '<p class="note">Nessun utente in archivio.</p>'}`;
        return;
      }
      box.innerHTML = `<h1>Clienti</h1><div class="ptLine"><button type="button" class="btn" data-a="newclient">+ Nuovo cliente</button><button type="button" class="btn ghost" data-a="archive">Archivio${(D.archived || []).length ? ' (' + D.archived.length + ')' : ''}</button>
        ${invite()}
        ${CX ? CX.modes() + CX.bar('cl') : CP && CP.ready() ? `<div class="caSeg" data-cf="1">${[['all', 'Tutti'], ['on', 'Attivi'], ['off', 'Disattivati'], ...types.map(t => [t, t])].map(t => `<button type="button" data-cf="${esc(t[0])}" class="${cF === t[0] ? 'on' : ''}">${esc(t[1])}</button>`).join('')}</div>` : ''}</div>
        ${D.cl.length > 6 ? `<div data-pt-keep><input class="caSrch" id="caQ" type="search" autocomplete="off" placeholder="Cerca un cliente" aria-label="Cerca un cliente" value="${esc(srch)}"></div>` : ''}
        <div id="caClBody">${renderList()}</div>`;
      const qn = $('caQ'); if (qn) qn.oninput = () => { srch = qn.value; const b = $('caClBody'); if (b) b.innerHTML = renderList(); clearTimeout(qn._srchT); qn._srchT = setTimeout(saveRoute, 250); };
      restoreListY(); // ritorno dalla scheda: stessa posizione nella lista, anche se il ridisegno è arrivato dopo i dati
      return;
    }
    const c = D.cl.find(x => x.id === selC), i = info(c), P = i.meal && i.meal.plan;
    giveBack(); // diario/statistiche tornano a casa prima del re-render, così non vengono distrutti
    box.innerHTML = `<div class="caClientHead"><button type="button" class="caBack" data-a="back">‹ Clienti</button>
      <div class="caH"><span class="av" data-cid="${c.id}" title="Cambia avatar" style="cursor:pointer">${esc(ini(c.name))}</span><div><h1>${esc(c.name || 'Senza nome')}</h1><p class="note" style="margin:0">Cliente dal ${fmtD(c.created_at)}${i.sub && i.sub.status === 'active' ? ' · ' + esc(i.sub.name || 'abbonamento attivo') : pastSub(c.id) ? ' · abbonamento terminato' : ''}${window.CLX && window.CLX.groupsOf(c.id).length ? ' · ' + window.CLX.groupsOf(c.id).map(g => esc(g.name)).join(', ') : ''}</p></div></div>
      <button type="button" class="btn caViewAs" data-a="viewas:${c.id}" title="Vedi esattamente le sue schermate, i suoi piani e i suoi dati, in sola lettura">👁 Vedi come cliente</button></div>
      <div class="caDevStrip" id="caDevStrip" style="margin:0 0 10px;padding:8px 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg)"><small>Dispositivo collegato: carico…</small></div>
      <div class="caClientTabs" role="tablist" aria-label="Sezioni scheda cliente">${[['sum', 'Riepilogo'], ['wk', 'Allenamento'], ['meal', 'Alimentazione'], ['supp', 'Integrazione'], ['dia', 'Diario'], ['dev', 'Dispositivi'], ['forms', 'Questionari'], ['prog', 'Progressi'], ['st', 'Statistiche'], ['tst', 'Andamento allenamento'], ...((window.COACHPRO && window.COACHPRO.tabs) || [])].map(t => `<button type="button" role="tab" data-t="${t[0]}" class="${cTab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>
      <div class="caA caClientActions"><button class="btn" data-a="chat:${c.id}">Chat${i.unread ? ' (' + i.unread + ')' : ''}</button><button class="btn ghost" data-a="map:${c.id}">Mappa</button><button class="btn ghost" data-a="csub:${c.id}">Abbonamento</button><button class="btn ghost" data-a="asclient:${c.id}">📋 Riepilogo come lo vede</button>${window.CLX ? `<button class="btn ghost" data-clx="grp-for:${c.id}">Gruppi</button><button class="btn ghost" data-clx="task-for:${c.id}">Nuovo task</button>` : ''}<button class="btn ghost" data-a="deluser:${c.id}" style="color:#c62828;border-color:#c62828">Elimina utente</button></div>
      <div id="caCB"></div>`;
    const b = $('caCB'); devStrip(c);
    const tabsEl = box.querySelector('.caClientTabs'), onTab = tabsEl && tabsEl.querySelector('button.on'); if (tabsEl && onTab) tabsEl.scrollLeft = Math.max(0, Math.min(Math.max(0, tabsEl.scrollWidth - tabsEl.clientWidth), onTab.offsetLeft - (tabsEl.clientWidth - onTab.offsetWidth) / 2));
    if (['wk', 'meal', 'supp', 'dev', 'forms', 'prog'].includes(cTab)) clientSection(cTab, c, i, b);
    else if (cTab === 'sum') {
      b.innerHTML = `<div class="caG" data-lay="ccard" data-lay-l="Scheda cliente">
        <div class="c" data-sec="pa" data-sec-l="Piano alimentare"><h3>Piano alimentare</h3>${P ? `<p>${P.mode === 'macros' ? 'Solo macro' : (P.meals || []).length + ' pasti'}${P.kcal != null ? ' · ' + esc(P.kcal) + ' kcal' : ''}${P.p != null ? ' · P ' + esc(P.p) + ' C ' + esc(P.c) + ' G ' + esc(P.f) : ''}${P.nweeks > 1 ? ' · ' + P.nweeks + ' settimane' : ''}${wk1Txt(P)}</p><p class="note">Aggiornato ${ago(i.meal.updated_at)}</p>` : `<p class="note">${D.mealsOk ? 'Nessun piano.' : 'Carico il piano…'}</p>`}<button class="btn ghost" data-a="meal:${c.id}">${P ? 'Modifica' : 'Crea piano'}</button></div>
        <div class="c" data-sec="al" data-sec-l="Allenamento"><h3>Allenamento</h3>${i.wk.length ? `<p>${wkNamesHtml(i.wk)}</p>` : '<p class="note">Nessuna scheda.</p>'}<p class="note">${i.logs.length ? 'Ultimo: ' + esc(i.logs[0].name || 'allenamento') + ', ' + ago(i.logs[0].done_at) + ' · ' + i.logs.filter(l => Date.now() - new Date(l.done_at) < 7 * DAY).length + ' negli ultimi 7 giorni' : 'Nessun allenamento completato.'}</p><button class="btn ghost" data-a="wk:${c.id}">Apri schede</button></div>
        <div class="c" data-sec="in" data-sec-l="Integrazione"><h3>Integrazione</h3>${i.supp ? `<p>${((i.supp.plan || {}).items || []).map(x => esc(x.name)).join(', ') || 'Protocollo vuoto'}</p><p class="note">Aggiornato ${ago(i.supp.updated_at)}</p>` : '<p class="note">Nessun protocollo.</p>'}<button class="btn ghost" data-a="supp:${c.id}">${i.supp ? 'Modifica' : 'Crea protocollo'}</button></div>
        <div class="c" data-sec="qu" data-sec-l="Questionari"><h3>Questionari</h3>${i.forms.length ? `<p>${i.forms.slice(0, 4).map(f => `<a href="#anamnesi" class="caFormA" data-a="xf:${f.id}:${esc(f.kind || '')}">${esc(f.title)}</a>: ${f.status === 'done' ? (f.seen_at ? 'letto' : '<b>da leggere</b>') : 'da compilare'}`).join('<br>')}</p>` : '<p class="note">Nessun questionario inviato.</p>'}<button class="btn ghost" data-a="go:anamnesi">Questionari</button></div>
        <div class="c" data-sec="dm" data-sec-l="Diario e mappa"><h3>Diario e mappa</h3><p>Diario compilato ${i.diaryDays} giorni su 7.</p><p class="note">${i.notes.length ? i.notes.length + ' commenti o proposte aperti sulla mappa.' : 'Nessuna proposta aperta sulla mappa.'}</p><button class="btn ghost" data-a="map:${c.id}">Apri mappa</button></div>
        <div class="c" id="caCmp" data-sec="cmp" data-sec-l="Da fare e completati" style="grid-column:1/-1"></div>
      </div>`;
      if (window.COMPITI) window.COMPITI.mountClient($('caCmp'), c.id); // compiti assegnati: da fare / completati con date (web/compiti.js)
    } else if (cTab === 'dia') { borrow('nDia', b); dispatchEvent(new CustomEvent('dc-diawho', { detail: c.id })); if (window.REMOCC) { const x = document.createElement('div'); x.className = 'caRem'; x.style.marginTop = '14px'; b.appendChild(x); REMOCC.mount(x, c.id, false); } /* promemoria acqua e integratori: stato di oggi, scaduti, storico */ }
    else if (cTab === 'tst') { b.innerHTML = '<div class="c"><h2 style="margin:0 0 10px;font-size:19px">Andamento allenamento</h2><div data-tst data-pt-keep></div></div>'; if (window.TSTAT) TSTAT.mount(b.querySelector('[data-tst]'), { cid: c.id, name: c.name || '' }); }
    else if (cTab === 'st') { b.innerHTML = '<p style="margin:0 0 10px"><button type="button" class="btn ghost" data-t="tst">📈 Andamento allenamento: volume, intensità e densità per muscolo</button></p>'; borrow('stBox', b); dispatchEvent(new CustomEvent('dc-stats', { detail: { who: c.id } })); }
    else if (window.COACHPRO) { b.innerHTML = '<p class="note">Carico…</p>'; window.COACHPRO.clientTab(cTab, c.id, b); }
  }

  const wk1Txt = P => { const W = P && P.weeks0; return W && (+W.kcal !== +P.kcal || +W.p !== +P.p || +W.c !== +P.c || +W.f !== +P.f) ? ` · settimana 1 (vista cliente): ${esc(W.kcal)} kcal · P ${esc(W.p)} C ${esc(W.c)} G ${esc(W.f)}` : ''; };
  /* ---------------- Piani ---------------- */
  let pTab = 'meal', pView = 'cli', pCli = '', pQ = '', pRows = [], pSt = 'all';
  async function drawPiani() {
    const box = $('caPiani'); await prime(box, drawPiani);
    if (window.PSTATE) await PSTATE.drafts().catch(() => []); if (window.PLANSCHED) await PLANSCHED.list().catch(() => []); // Bozze e Approvati dei piani (pstate.js, tabella plan_drafts)
    const rows = D.cl.map(c => ({ c, m: D.meals.find(x => x.client_id === c.id), s: D.supps.find(x => x.client_id === c.id) }));
    box.innerHTML = `<h1>Piani dei clienti</h1><p class="sub">Un piano per cliente. Ogni modifica arriva subito al cliente, con un messaggio in chat se lo scegli.</p>
      <div class="caSeg"><button type="button" data-t="meal" class="${pTab === 'meal' ? 'on' : ''}">Piani alimentari</button><button type="button" data-t="supp" class="${pTab === 'supp' ? 'on' : ''}">Integrazione</button><button type="button" data-a="foods">Alimenti e ricette</button></div>
      <div class="caNew" style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0"><button type="button" class="btn" data-a="np:meal">+ Nuovo piano alimentare</button><button type="button" class="btn" data-a="np:supp">+ Nuovo piano di integrazione</button><button type="button" class="btn ghost" data-a="cb">🔗 Progressione integrata</button><button type="button" class="btn ghost" data-a="na:${pTab}">Assegna un modello ${pTab === 'meal' ? 'alimentare' : 'di integrazione'}</button></div>
      <div id="caSched"></div>
      <div class="caSeg" data-pv><button type="button" data-pv="cli" class="${pView === 'cli' ? 'on' : ''}">Per cliente</button><button type="button" data-pv="tpl" class="${pView === 'tpl' ? 'on' : ''}">Modelli ${pTab === 'meal' ? 'alimentari' : 'di integrazione'}</button>${window.PLANTAB ? `<button type="button" data-pv="tab" class="${pView === 'tab' ? 'on' : ''}">Tabella</button>` : ''}</div>
      ${pView === 'tab' && rows.length ? ptabHtml(rows) : pView === 'tpl' ? '<div id="caTpl"><p class="note">Carico…</p></div>' : !rows.length ? `<p class="note">Nessun cliente ancora. ${invite()}</p>` : window.PCAT ? pcatList(rows) : `<div class="caL">${rows.map(({ c, m, s }) => {
        if (pTab === 'meal') { const P = m && m.plan; return item(c.name, c.name || 'Senza nome', P ? `${P.mode === 'macros' ? 'solo macro' : (P.meals || []).length + ' pasti'}${P.kcal != null ? ' · ' + P.kcal + ' kcal' : ''}${P.p != null ? ' · P ' + P.p + ' C ' + P.c + ' G ' + P.f : ''}${P.nweeks > 1 ? ' · ' + P.nweeks + ' settimane' : ''}${wk1Txt(P)} · aggiornato ${ago(m.updated_at)}` : 'nessun piano alimentare', 'meal:' + c.id, P ? 'Modifica' : 'Crea'); }
        const I = s && s.plan; return item(c.name, c.name || 'Senza nome', I ? `${(I.items || []).length} ${(I.items || []).length === 1 ? 'integratore' : 'integratori'}${I.nweeks > 1 ? ' · ' + I.nweeks + ' settimane' : ''} · aggiornato ${ago(s.updated_at)}` : 'nessun protocollo di integrazione', 'supp:' + c.id, I ? 'Modifica' : 'Crea');
      }).join('')}</div>`}`;
    if (window.PLANSCHED) PLANSCHED.panel($('caSched'), nm); // invii programmati (plansched.js)
    const tb = $('caTpl'); if (tb) window.PLANS ? window.PLANS.tplList(tb, pTab) : (tb.innerHTML = '<p class="note">Modelli non disponibili.</p>');
    if (pView === 'tab') ptabMount();
    if (window.PCAT && pView === 'cli') window.PCAT.bind(box, () => drawPiani(), (kind, ref) => pcatInfo(kind, ref.slice(2)));
  }
  // Tabella: un cliente alla volta, stesso schema della sua scheda (web/plantab.js)
  let pTabC = '';
  function ptabHtml(rows) {
    const L = rows.map(r => r.c).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'it')); if (!L.some(c => c.id === pTabC)) pTabC = pCli && L.some(c => c.id === pCli) ? pCli : L[0].id;
    return `<div class="pcBar" data-nosearch><label>Cliente <select data-ptabc>${L.map(c => `<option value="${esc(c.id)}" ${pTabC === c.id ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label></div><div id="caPTab"></div>`;
  }
  function ptabMount() { const h = $('caPTab'); if (!h || !window.PLANTAB) return; PLANTAB.mount(h, { cid: pTabC, name: nm(pTabC), kind: pTab === 'supp' ? 'supp' : 'meal' }); const s = document.querySelector('[data-ptabc]'); if (s) s.onchange = () => { pTabC = s.value; h.innerHTML = ''; ptabMount(); }; }
  /* Piani per cliente con «Raggruppa per» (più recenti, meno recenti, cliente A-Z, categoria) e categoria su ogni piano (web/plancat.js) */
  function pcatInfo(kind, cid) {
    if (kind === 'meal') { const m = D.meals.find(x => x.client_id === cid), P = m && m.plan; return P ? { name: P.name || '', wks: P.wks || null } : null; }
    const s = D.supps.find(x => x.client_id === cid), I = s && s.plan; return I ? { name: I.name || '', items: (I.items || []).map(x => x && (x.name || x.n)).filter(Boolean) } : null;
  }
  // filtro cliente (Tutti i clienti o uno) e ricerca per nome del piano, cliente o categoria: ridisegna solo l'elenco, il campo resta attivo
  function pcatList(rows) {
    const kind = pTab === 'meal' ? 'meal' : 'supp'; pRows = rows;
    const CLs = rows.map(r => r.c).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'it'));
    const ctl = `<label>Cliente <select data-pcli><option value="">Tutti i clienti</option>${CLs.map(c => `<option value="${esc(c.id)}" ${pCli === c.id ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label><input data-pq type="search" class="pcQ" value="${esc(pQ)}" placeholder="Cerca piano, cliente o categoria" autocomplete="off" aria-label="Cerca un piano">`;
    return window.PCAT.bar(kind, { kind, def: 'new', extra: ctl + pstSel(rows) }) + `<div id="caPLb">${pcatBody(rows)}</div>`;
  }
  /* Mostra: Tutti, In corso, Conclusi (piano sospeso), Bozze, Approvati (Davide 16/12). Le bozze stanno in plan_drafts: il cliente non le vede. */
  const PST = [['all', 'Tutti'], ['on', 'In corso'], ['off', 'Conclusi'], ['draft', 'Bozze'], ['ok', 'Approvati']];
  const pPlan = (kind, r) => { const x = kind === 'meal' ? r.m : r.s; return x && x.plan && !x.plan.deleted ? x.plan : null; };
  const pDr = kind => (window.PSTATE ? PSTATE.list() : []).filter(d => d.kind === kind);
  function pstCount(kind, rows, k) {
    if (k === 'draft' || k === 'ok') return pDr(kind).filter(d => PSTATE.dState(d) === k || (k === 'ok' && PSTATE.dState(d) === 'sent')).length;
    return rows.filter(r => { const P = pPlan(kind, r); return k === 'all' ? true : k === 'on' ? P && !P.off : P && P.off; }).length;
  }
  function pstSel(rows) {
    if (!window.PSTATE) return ''; const kind = pTab === 'meal' ? 'meal' : 'supp';
    return `<label>Mostra <select data-pst>${PST.map(([k, l]) => `<option value="${k}" ${pSt === k ? 'selected' : ''}>${l} (${pstCount(kind, rows, k)})</option>`).join('')}</select></label>`;
  }
  function draftRows(kind, list) {
    const PC = window.PCAT; let L = list.filter(d => !pCli || d.client_id === pCli);
    if (pQ.trim()) L = (PC.smartFind || ((l, q, t) => l.filter(x => PC.smartOk(q, t(x)))))(L, pQ, d => [nm(d.client_id), d.name, kind === 'supp' ? ((d.plan || {}).items || []).map(x => x && (x.name || x.n)).join(' ') : ''].filter(Boolean).join(' '));
    return L.map(d => { const P = d.plan || {}, s = PSTATE.dState(d), who = nm(d.client_id) || 'Senza cliente';
      const sub = kind === 'meal' ? `${P.kcal != null ? P.kcal + ' kcal' : ''}${P.p != null ? ' · P ' + P.p + ' C ' + P.c + ' G ' + P.f : ''}${P.nweeks > 1 ? ' · ' + P.nweeks + ' settimane' : ''}` : `${(P.items || []).length} ${(P.items || []).length === 1 ? 'integratore' : 'integratori'}${P.nweeks > 1 ? ' · ' + P.nweeks + ' settimane' : ''}`;
      return { ref: 'd:' + d.id, info: null, date: d.updated_at, who,
        html: `<button type="button" class="caI" data-a="pd:${d.id}"><span class="av" data-cid="${esc(d.client_id || '')}">${esc(ini(who))}</span><span class="g"><b>${esc(P.name || d.name || (kind === 'meal' ? 'Piano alimentare' : 'Integrazione'))}</b><small>${esc(who)} · ${esc(sub)} · ${esc(PSTATE.BY[d.made_by] || '')}${s === 'sent' ? ' · inviato ' + esc(ago(d.sent_at)) : ' · aggiornata ' + esc(ago(d.updated_at))}</small></span><span class="go">${window.PLANSCHED && s !== 'sent' ? PLANSCHED.tag(PLANSCHED.forDraft(d.id)) + ' ' : ''}${PSTATE.tag(s, d.made_by)} ›</span></button>` }; });
  }
  function pcatBody(rows) {
    const kind = pTab === 'meal' ? 'meal' : 'supp', PC = window.PCAT, hasQ = !!pQ.trim();
    if (window.PSTATE && (pSt === 'draft' || pSt === 'ok')) {
      const R = draftRows(kind, pDr(kind).filter(d => pSt === 'draft' ? PSTATE.dState(d) === 'draft' : PSTATE.dState(d) !== 'draft'));
      if (!PSTATE.ready()) return '<p class="note">Le bozze dei piani si attivano con l\'aggiornamento del database (step 59).</p>';
      return R.length ? PC.group(kind, R, PC.sortOf(kind, 'new'), {}) : `<p class="note">${pSt === 'draft' ? 'Nessuna bozza da rivedere' : 'Nessun piano approvato'}${pQ ? ' per «' + esc(pQ) + '»' : ''}. Le bozze arrivano dall'AI (Dave, Claude) o da «Salva come bozza» nell'editor del piano: il cliente non le vede finché non le invii.</p>`;
    }
    if (pSt === 'on' || pSt === 'off') rows = rows.filter(r => { const P = pPlan(kind, r); return pSt === 'on' ? P && !P.off : P && P.off; });
    const pend = window.PSTATE && pSt === 'all' ? draftRows(kind, pDr(kind).filter(d => PSTATE.dState(d) !== 'sent')) : [];
    const pendH = pend.length ? `<h3 class="pcH" style="margin-top:6px">Bozze e approvati da inviare <small>${pend.length}</small></h3><div class="caL">${pend.map(r => r.html).join('')}</div><h3 class="pcH">Piani dei clienti</h3>` : '';
    rows = rows.filter(({ c }) => !pCli || c.id === pCli);
    if (hasQ) rows = (PC.smartFind || ((l, q, t) => l.filter(x => PC.smartOk(q, t(x)))))(rows, pQ, ({ c, m, s }) => {
      const P = kind === 'meal' ? m && m.plan : s && s.plan, info = pcatInfo(kind, c.id), cat = P ? PC.of(kind, 'c:' + c.id, info || {}).cat : null;
      return [c.name, P && P.name, cat && PC.cpath(kind, cat), kind === 'supp' && P ? (P.items || []).map(x => x && (x.name || x.n)).join(' ') : ''].filter(Boolean).join(' '); });
    if (!rows.length) return pendH + `<p class="note">Nessun piano trovato${pQ ? ' per «' + esc(pQ) + '»' : ''}.</p>`;
    const R = rows.map(({ c, m, s }) => {
      const info = pcatInfo(kind, c.id), P = m && m.plan, I = s && s.plan;
      const sub = kind === 'meal'
        ? (P ? `${P.name ? P.name + ' · ' : ''}${P.mode === 'macros' ? 'solo macro' : (P.meals || []).length + ' pasti'}${P.kcal != null ? ' · ' + P.kcal + ' kcal' : ''}${P.p != null ? ' · P ' + P.p + ' C ' + P.c + ' G ' + P.f : ''}${P.nweeks > 1 ? ' · ' + P.nweeks + ' settimane' : ''}${wk1Txt(P)} · aggiornato ${ago(m.updated_at)}` : 'nessun piano alimentare')
        : (I ? `${I.name ? I.name + ' · ' : ''}${(I.items || []).length} ${(I.items || []).length === 1 ? 'integratore' : 'integratori'}${I.nweeks > 1 ? ' · ' + I.nweeks + ' settimane' : ''} · aggiornato ${ago(s.updated_at)}` : 'nessun protocollo di integrazione');
      const has = kind === 'meal' ? !!P : !!I;
      return { ref: 'c:' + c.id, info: has ? info || {} : null, date: has ? (kind === 'meal' ? m.updated_at : s.updated_at) : null, who: c.name || 'Senza nome',
        html: item(c.name, c.name || 'Senza nome', sub, (kind === 'meal' ? 'meal:' : 'supp:') + c.id, has ? 'Modifica' : 'Crea') };
    });
    const mode = window.PCAT.sortOf(kind, 'new');
    return pendH + window.PCAT.group(kind, R, mode, { noneLabel: kind === 'meal' ? 'Senza piano alimentare' : 'Senza protocollo di integrazione' });
  }

  /* ---------------- Abbonamento ---------------- */
  const PERIODS = ['mese', 'trimestre', 'semestre', 'anno', 'una tantum'];
  const ST = { pending: 'Richiesta', active: 'Attivo', paused: 'In pausa', ended: 'Terminato' };
  let editOffer = null;
  async function drawSub() {
    const box = $('caSub'); const { sb, me, prof } = dc();
    if (!me) { box.innerHTML = '<h1>Abbonamento</h1><p class="sub">Entra con il tuo account per vedere il tuo abbonamento.</p>'; return; }
    if (!isPro() || !D) box.innerHTML = '<p class="note">Carico…</p>';
    if (isPro()) {
      await prime(box, drawSub); const tr = trialTxt();
      const off = D.offers, cs = D.csubs;
      box.innerHTML = `<h1>Abbonamento</h1>
        <div class="c" style="margin-bottom:16px"><h2 style="font-size:18px;margin-top:0">Il tuo piano Meridian</h2>
          ${D.sub ? `<p><b>${esc(tr.t)}</b></p><p class="note">Durante la prova hai tutte le funzioni. Piani e prezzi a pagamento sono in definizione: quando saranno pronti li attivi da qui, senza perdere dati.</p>`
          : `<p class="note">${D.subsOk ? 'Prova gratuita in attivazione.' : 'La sezione abbonamenti si attiva con il prossimo aggiornamento del database.'}</p>`}
          <div class="caP">${[['Prova', 'Gratis 30 giorni', 'Tutte le funzioni\nClienti illimitati'], ['Coach', 'Prezzo da definire', 'Tutte le funzioni\nAssistente AI\nNotifiche e app'], ['Studio', 'Prezzo da definire', 'Più professionisti\nGestione team']].map(p => `<div class="c"><b>${p[0]}</b><span class="pr">${p[1]}</span><span class="ft">${p[2]}</span>${p[0] === 'Prova' ? '<span class="tag">Attuale</span>' : '<button class="btn ghost" disabled>Pagamento in arrivo</button>'}</div>`).join('')}</div></div>
        <h2 style="font-size:18px">Pacchetti per i tuoi clienti</h2><p class="note">I clienti li vedono nella loro sezione Abbonamento e possono chiederli. Il pagamento oggi lo gestisci tu (bonifico, contanti, POS); qui segni chi è attivo.</p>
        ${!D.subsOk ? '<p class="note">Si attivano con il prossimo aggiornamento del database.</p>' : `<div class="caP">${off.map(o => `<div class="c"><b>${esc(o.name)}${o.active ? '' : ' (nascosto)'}</b><span class="pr">${eur(o.price)}<small style="font-size:13px;font-weight:600;color:var(--mut)"> / ${esc(o.period)}</small></span><span class="ft">${esc(o.features)}</span><button class="btn ghost" data-a="offer:${o.id}">Modifica</button></div>`).join('')}
          <div class="c"><b>Nuovo pacchetto</b><span class="ft">Es. Percorso base: piano alimentare, scheda, check mensile.</span><button class="btn" data-a="offer:new">+ Aggiungi</button></div></div>
          ${editOffer ? offerForm(editOffer === 'new' ? { name: '', price: '', period: 'mese', features: '', active: true } : off.find(o => o.id === editOffer)) : ''}
          <h2 style="font-size:18px">Abbonamenti dei clienti</h2>
          ${D.cl.length ? `<div class="c" style="overflow-x:auto;padding:6px 8px"><table class="caT"><tr><th>Cliente</th><th>Pacchetto</th><th>Stato</th><th class="hide">Dal</th><th class="hide">Al</th></tr>${D.cl.map(c => { const s = cs.find(x => x.client_id === c.id && x.status !== 'ended') || cs.find(x => x.client_id === c.id); return `<tr data-a="csub:${c.id}" style="cursor:pointer"><td><b>${esc(c.name || 'Senza nome')}</b></td><td>${s ? esc(s.name) + (s.price != null ? ' · ' + eur(s.price) : '') : '<span class="caNo">–</span>'}</td><td>${s ? `<span class="${s.status === 'pending' ? 'caW' : s.status === 'active' ? 'caOk' : 'caNo'}">${ST[s.status]}</span>` : '<span class="caNo">Nessuno</span>'}</td><td class="hide">${s && s.start_date ? fmtD(s.start_date) : '–'}</td><td class="hide">${s && s.end_date ? fmtD(s.end_date) : '–'}</td></tr>`; }).join('')}</table></div>` : '<p class="note">Nessun cliente ancora.</p>'}`}`;
      return;
    }
    // cliente
    const [mine, offers] = await Promise.all([q(sb.from('client_subs').select('*').eq('client_id', me.id).order('updated_at', { ascending: false })), q(sb.from('sub_offers').select('*').eq('active', true).order('pos').order('created_at'))]);
    const cur = (mine || []).find(s => s.status !== 'ended');
    box.innerHTML = `<h1>Abbonamento</h1>
      ${!prof.pro_id ? '<p class="sub">Collegati al tuo coach per vedere i suoi pacchetti.</p>' : mine === null ? '<p class="sub">La sezione abbonamenti si attiva a breve.</p>' : `
      <div class="c" style="margin-bottom:16px"><h2 style="font-size:18px;margin-top:0">Il tuo abbonamento</h2>
        ${cur ? `<p><b>${esc(cur.name)}</b> · <span class="${cur.status === 'active' ? 'caOk' : 'caW'}">${ST[cur.status]}</span>${cur.price != null ? ' · ' + eur(cur.price) + ' / ' + esc(cur.period) : ''}</p><p class="note">${cur.start_date ? 'Dal ' + fmtD(cur.start_date) : ''}${cur.end_date ? ' al ' + fmtD(cur.end_date) : ''}${cur.status === 'pending' ? 'Il coach ha ricevuto la tua richiesta e ti risponde in chat.' : ''}${cur.note ? ' · ' + esc(cur.note) : ''}</p>` : '<p class="note">Nessun abbonamento attivo. Scegli un pacchetto qui sotto o scrivi al coach.</p>'}</div>
      <h2 style="font-size:18px">Pacchetti del tuo coach</h2>
      ${(offers || []).length ? `<div class="caP">${offers.map(o => `<div class="c"><b>${esc(o.name)}</b><span class="pr">${eur(o.price)}<small style="font-size:13px;font-weight:600;color:var(--mut)"> / ${esc(o.period)}</small></span><span class="ft">${esc(o.features)}</span>${cur && cur.offer_id === o.id ? '<span class="tag">Il tuo</span>' : `<button class="btn ghost" data-a="ask:${o.id}" ${cur && cur.status === 'pending' ? 'disabled' : ''}>Lo voglio</button>`}${o.pay_url && /^https:\/\//.test(o.pay_url) ? `<a class="btn" href="${esc(o.pay_url)}" target="_blank" rel="noopener">Paga online</a>` : ''}</div>`).join('')}</div>` : '<p class="note">Il coach non ha ancora pubblicato pacchetti.</p>'}`}`;
    box._offers = offers || [];
  }
  function offerForm(o) {
    return `<div class="c" id="caOF" style="margin:10px 0 18px"><b>${o.id ? 'Modifica pacchetto' : 'Nuovo pacchetto'}</b>
      <div class="caF"><label>Nome<input data-f="name" value="${esc(o.name)}" maxlength="80"></label><label>Prezzo (€)<input data-f="price" value="${o.price == null ? '' : esc(o.price)}" inputmode="decimal" placeholder="da definire"></label>
      <label>Durata<select data-f="period">${PERIODS.map(p => `<option ${o.period === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label><label style="align-self:end;flex-direction:row;display:flex;gap:6px;align-items:center"><input type="checkbox" data-f="active" ${o.active ? 'checked' : ''}> Visibile ai clienti</label>
      <label style="grid-column:1/-1">Link di pagamento online (facoltativo: Stripe Payment Link, PayPal.me, Satispay)<input data-f="pay_url" value="${esc(o.pay_url || '')}" placeholder="https://buy.stripe.com/…" inputmode="url"></label>
      <label style="grid-column:1/-1">Cosa include (una voce per riga)<textarea data-f="features" rows="4">${esc(o.features)}</textarea></label></div>
      <div class="caA"><button class="btn" data-a="osave:${o.id || 'new'}">Salva</button><button class="btn ghost" data-a="ocancel">Annulla</button>${o.id ? `<button class="btn ghost" data-a="odel:${o.id}" style="color:var(--tx-err,#c62828)">Elimina</button>` : ''}</div></div>`;
  }
  function csubForm(cid) {
    const c = D.cl.find(x => x.id === cid); if (!c) return;
    const s = D.csubs.find(x => x.client_id === cid && x.status !== 'ended') || { client_id: cid, name: '', price: null, period: 'mese', status: 'active', start_date: iso(new Date()), end_date: '', note: '' };
    const o = document.createElement('div'); o.className = 'pshO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Abbonamento"><b>Abbonamento di ${esc(c.name || 'cliente')}</b>
      ${D.offers.length ? `<label class="note">Pacchetto<select data-f="offer"><option value="">Personalizzato</option>${D.offers.map(x => `<option value="${x.id}" ${s.offer_id === x.id ? 'selected' : ''}>${esc(x.name)} · ${eur(x.price)}</option>`).join('')}</select></label>` : ''}
      <div class="caF"><label>Nome<input data-f="name" value="${esc(s.name)}"></label><label>Prezzo (€)<input data-f="price" value="${s.price == null ? '' : esc(s.price)}" inputmode="decimal"></label>
      <label>Durata<select data-f="period">${PERIODS.map(p => `<option ${s.period === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
      <label>Stato<select data-f="status">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${s.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Dal<input type="date" data-f="start_date" value="${esc(s.start_date || '')}"></label><label>Al<input type="date" data-f="end_date" value="${esc(s.end_date || '')}"></label>
      <label style="grid-column:1/-1">Nota (es. pagato con bonifico)<input data-f="note" value="${esc(s.note || '')}"></label></div>
      <p class="note" id="caSE"></p><button class="btn" data-x="save">Salva</button><button class="btn ghost" data-x="close">Chiudi</button></div>`;
    document.body.appendChild(o);
    const f = k => o.querySelector(`[data-f="${k}"]`);
    if (f('offer')) f('offer').onchange = () => { const x = D.offers.find(y => y.id === +f('offer').value); if (x) { f('name').value = x.name; f('price').value = x.price == null ? '' : x.price; f('period').value = x.period; } };
    o.onclick = async e => {
      if (e.target === o || (e.target.dataset && e.target.dataset.x === 'close')) return o.remove();
      if (!e.target.dataset || e.target.dataset.x !== 'save') return;
      const { sb, me } = dc(); const pr = f('price').value.trim().replace(',', '.');
      const row = { client_id: cid, pro_id: me.id, offer_id: f('offer') && f('offer').value ? +f('offer').value : null, name: f('name').value.trim() || 'Abbonamento', price: pr === '' ? null : +pr, period: f('period').value, status: f('status').value, start_date: f('start_date').value || null, end_date: f('end_date').value || null, note: f('note').value.trim(), updated_at: new Date().toISOString() };
      if (pr !== '' && !isFinite(row.price)) { o.querySelector('#caSE').textContent = 'Prezzo non valido'; return; }
      const r = s.id ? await sb.from('client_subs').update(row).eq('id', s.id) : await sb.from('client_subs').insert(row);
      if (r.error) { o.querySelector('#caSE').textContent = 'Non salvato: ' + r.error.message; return; }
      o.remove(); toast(row.status === 'ended' ? 'Abbonamento terminato: lo trovi in Archivio clienti' : 'Abbonamento salvato'); await load(true).catch(() => {}); dispatchEvent(new Event('dc-csub')); show();
    };
  }

  /* ---------------- azioni ---------------- */
  document.addEventListener('input', e => { const q = e.target.closest('#caPiani [data-pq]'); if (!q) return; pQ = q.value; clearTimeout(q._t); q._t = setTimeout(() => { const b = document.getElementById('caPLb'); if (b) b.innerHTML = pcatBody(pRows); }, 150); });
  document.addEventListener('change', e => { const t = e.target.closest('#caPiani [data-pst]'); if (!t) return; pSt = t.value; const b = document.getElementById('caPLb'); if (b) b.innerHTML = pcatBody(pRows); });
  addEventListener('dc-plan-schedule', () => { const box = document.getElementById('caPiani'); if (box && box.offsetParent && pView === 'cli') drawPiani(); });
  addEventListener('dc-drafts', () => { const box = document.getElementById('caPiani'); if (box && box.offsetParent && pView === 'cli') drawPiani(); });
  document.addEventListener('change', e => { const c = e.target.closest('#caPiani [data-pcli]'); if (!c) return; pCli = c.value; const b = document.getElementById('caPLb'); if (b) b.innerHTML = pcatBody(pRows); });
  document.addEventListener('click', async e => {
    const host = e.target.closest('#caDash,#caCl,#caPiani,#caSub'); if (!host) return;
    const seg = e.target.closest('.caSeg [data-t],.caClientTabs [data-t],#caCB [data-t]');
    if (seg) { if (host.id === 'caCl') { cTab = seg.dataset.t; saveRoute(); } else pTab = seg.dataset.t; return show(); }
    const pv = e.target.closest('[data-pv] [data-pv]'); if (pv) { pView = pv.dataset.pv; return show(); }
    const cf = e.target.closest('[data-cf] [data-cf]'); if (cf) { cF = cf.dataset.cf; return show(); }
    const tr = e.target.closest('tr[data-c]'); if (tr) { saveListY(); selC = tr.dataset.c; cTab = 'sum'; return location.hash === '#clienti' ? show() : (location.hash = '#clienti'); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const [a, x, y] = b.dataset.a.split(':'); const name = id => nm(id);
    if (a === 'go') location.hash = '#' + x;
    else if (a === 'xf') { e.preventDefault(); openForm(+x, y, selC); }
    else if (a === 'newclient') { const b = document.getElementById('ciBox'); if (b) { b.dataset.ptOpen = '1'; b.classList.remove('ptHide'); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); const n = document.getElementById('ciName'); if (n) n.focus(); } else if (window.CLIENTINVITE) window.CLIENTINVITE.reload(); }
    else if (a === 'cl') { saveListY(); selC = x; cTab = 'sum'; location.hash === '#clienti' ? show() : (location.hash = '#clienti'); }
    else if (a === 'back') { selC = null; cTab='sum'; saveRoute(); giveBack(); show(); }
    else if (a === 'archive') { archView = true; show(); }
    else if (a === 'archback') { archView = false; show(); }
    else if (a === 'deluser') {
      const nm2 = nm(x); const ok = window.chConfirm ? await window.chConfirm(`Eliminare l'utente «${nm2}»? Non è definitivo: resta in archivio per 30 giorni e puoi ripristinarlo con tutti i dati. Dopo 30 giorni l'eliminazione diventa definitiva.`) : confirm(`Eliminare l'utente «${nm2}»? Resta in archivio per 30 giorni.`);
      if (!ok) return;
      const r = await dc().sb.rpc('pro_delete_user', { p_client: x });
      if (r.error) return toast(/pro_delete_user|schema cache|Could not find/i.test(r.error.message || '') ? 'Eliminazione non ancora attiva: va eseguito lo SQL «utenti-archivio.sql».' : ('Eliminazione non riuscita: ' + r.error.message));
      selC = null; toast(`Utente «${nm2}» eliminato: lo trovi in Archivio per 30 giorni.`); COACHAPP.soft();
    }
    else if (a === 'restore') {
      const r = await dc().sb.rpc('pro_restore_user', { p_client: x });
      if (r.error) return toast('Ripristino non riuscito: ' + r.error.message);
      toast('Utente ripristinato: è di nuovo tra i tuoi clienti.'); COACHAPP.soft();
    }
    else if (a === 'chat') window.chatOpen ? window.chatOpen(x) : (location.hash = '#messaggi');
    else if (a === 'preview') window.CLIENTPREVIEW && window.CLIENTPREVIEW(x, name(x));
    else if (a === 'cb') window.COMBO && COMBO.apply(null);
    else if (a === 'pd' && window.PSTATE && window.PLANS) { const d = PSTATE.list().find(z => z.id === +x); if (d) (d.kind === 'meal' ? PLANS.mealEditor : PLANS.suppEditor)(d.client_id, name(d.client_id), d.plan, null, { draft: d }); }
    else if (a === 'meal') window.mealEditor && window.mealEditor(x, name(x));
    else if (a === 'supp') window.suppEditor && window.suppEditor(x, name(x));
    else if (a === 'ptab') window.PLANTAB && PLANTAB.open(x, name(x), y);
    else if (a === 'asg') { const [k, t] = y.split('-'); window.PLANS && PLANS.assignTo(k, x, name(x), t); }
    else if (a === 'wk') window.trainOpen ? window.trainOpen(x) : (location.hash = '#allenamento');
    else if (a === 'log') window.trainOpen ? window.trainOpen(x, +y) : (location.hash = '#allenamento');
    else if (a === 'map') window.mapOpen ? window.mapOpen(x) : (location.hash = '#mappa');
    else if (a === 'csub') csubForm(x);
    else if (a === 'asclient') asClient(x);
    else if (a === 'viewas') window.VIEWAS_OPEN ? window.VIEWAS_OPEN(x, name(x), () => asClient(x)) : asClient(x);
    else if (a === 'na') window.PLANS && window.PLANS.assignFrom(x);
    else if (a === 'np') window.PLANS ? window.PLANS.newPlan(x) : (x === 'meal' ? window.mealEditor : window.suppEditor);
    else if (a === 'foods') window.FOODS && window.FOODS.open();
    else if (a === 'fb') window.DCPUSH && window.DCPUSH.firebase();
    else if (a === 'copy') { const { prof } = dc(); try { await navigator.clipboard.writeText(location.origin + '/?coach=' + prof.code + '&accesso=1'); toast('Link copiato'); } catch (er) { toast('Copia non riuscita'); } }
    else if (a === 'regen') { if (e.target.dataset.sure !== '1') { e.target.dataset.sure = '1'; e.target.textContent = 'Il vecchio link smette di funzionare: tocca di nuovo'; return; } const r = await dc().sb.rpc('regen_my_code'); if (r.error) return toast(r.error.message); dc().prof.code = r.data; toast('Nuovo codice: ' + r.data); drawSub(); }
    else if (a === 'offer') { editOffer = x === 'new' ? 'new' : +x; drawSub().then(() => { const f = $('caOF'); f && f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); }
    else if (a === 'ocancel') { editOffer = null; drawSub(); }
    else if (a === 'osave' || a === 'odel') {
      const { sb, me } = dc(); const F = $('caOF'); const g = k => F.querySelector(`[data-f="${k}"]`);
      let r;
      if (a === 'odel') { if (!confirm('Eliminare il pacchetto? Gli abbonamenti già assegnati restano.')) return; r = await sb.from('sub_offers').delete().eq('id', +x); }
      else {
        const pr = g('price').value.trim().replace(',', '.');
        const pu = g('pay_url') ? g('pay_url').value.trim() : ''; if (pu && !/^https:\/\/\S+$/.test(pu)) return toast('Il link di pagamento deve iniziare con https://');
        const row = { pro_id: me.id, ...(g('pay_url') && (pu || D.offers.some(z => 'pay_url' in z)) ? { pay_url: pu } : {}), name: g('name').value.trim(), price: pr === '' ? null : +pr, period: g('period').value, features: g('features').value.trim(), active: g('active').checked };
        if (!row.name) return toast('Scrivi il nome del pacchetto'); if (pr !== '' && !isFinite(row.price)) return toast('Prezzo non valido');
        r = x === 'new' ? await sb.from('sub_offers').insert(row) : await sb.from('sub_offers').update(row).eq('id', +x);
      }
      if (r.error) return toast('Non salvato: ' + r.error.message);
      editOffer = null; toast(a === 'odel' ? 'Pacchetto eliminato' : 'Pacchetto salvato'); drawSub();
    }
    else if (a === 'ask') {
      const { sb, me, prof } = dc(); const o = (host._offers || []).find(z => z.id === +x); if (!o) return;
      const r = await sb.from('client_subs').insert({ client_id: me.id, pro_id: prof.pro_id, offer_id: o.id, name: o.name, price: o.price, period: o.period, status: 'pending' });
      if (r.error) return toast('Richiesta non inviata: ' + r.error.message);
      await sb.from('messages').insert({ client_id: me.id, pro_id: prof.pro_id, sender: me.id, body: `Vorrei attivare il pacchetto «${o.name}» (${eur(o.price)} / ${o.period}).` });
      toast('Richiesta inviata al coach'); drawSub();
    }
  });

  function show(force) {
    const k = location.hash.slice(1).split('?')[0];
    if (k !== 'clienti') giveBack(); else routeState();
    if (!dc().me) { if (k === 'abbonamento') drawSub(); return; }
    if (force) { D = null; mustFetch = true; }
    if (isPro()) { if (k === 'dashboard') drawDash(); else if (k === 'clienti') drawClients(); else if (k === 'piani') drawPiani(); else if (k === 'abbonamento') drawSub(); }
    else if (k === 'abbonamento') drawSub();
  }
  addEventListener('dc-plan', () => { D = null; mustFetch = true; show(); });
  let lastUid = null;
  addEventListener('dc-auth', () => { const uid = dc().me && dc().me.id; if (uid !== lastUid) { D = null; loading = null; lastUid = uid; } /* r210 refresh auth stesso utente: elenco resta, niente Carico/banner soli */
    if(location.hash.startsWith('#clienti')) routeState(); else selC = null; giveBack(); paintNav(); show(); });
  paintNav(); if (window.DC) show();
  window.COACHAPP = { past: pastSub, reload: () => show(true), soft: () => { (loading ? loading.catch(() => {}).then(() => load(true)) : load(true)).then(() => { noBg = true; Promise.resolve(show()).catch(() => {}).finally(() => { noBg = false; }); }); }, paint: () => paintNav(), redraw: () => show(), csub: id => csubForm(id), open: (id, tab) => { if (location.hash === '#clienti' && !selC) saveListY(); selC = id; cTab = tab || 'sum'; saveRoute(); /* r215: dentro una scheda l'hash è #clienti?c=…: prima si riapriva il cliente di prima */ location.hash.startsWith('#clienti') ? show() : (location.hash = '#clienti'); } };
})();
