/* Report del giorno (step 56, 15/12). window.DAYREP.
   Coach: ogni mattina il server (Edge dayreport) mette nella chat di Dave il report con considerazioni e indicazioni per oggi.
   Nella chat: "sì" (o il tasto) manda le indicazioni ai clienti, "no" non manda niente, qualsiasi altra frase modifica il report.
   Impostazioni per coach (ora, clienti esclusi, regole): sono del singolo professionista, ognuno ha le sue.
   Cliente: in Oggi vede "Indicazioni del coach per oggi" solo dopo il sì del coach; può segnarle viste e rispondere al coach. */
(() => {
  const dc = () => window.DC || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3500); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/dayreport';
  const YES = /^\s*(sì|si|sí|ok|okay|va bene|vai|procedi|manda|mandale|invia|inviale|confermo|conferma|perfetto|approvo|approvato)\s*[.!]*\s*$/i;
  const NO = /^\s*(no|annulla|non mandare niente|non inviare niente|niente|lascia stare|oggi niente)\s*[.!]*\s*$/i;
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

  document.head.insertAdjacentHTML('beforeend', `<style>
.drBt{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.drBt button{border:1.5px solid var(--blu,#1572e8);background:var(--bg,#fff);color:var(--blu,#1572e8);border-radius:999px;padding:6px 14px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;min-height:36px}
.drBt button.ok{background:var(--blu,#1572e8);color:var(--tx-onacc,#fff)}.drBt small{flex-basis:100%;color:var(--mut,#566173)}
.drOv{position:fixed;inset:0;background:rgba(10,20,40,.45);z-index:9999;display:grid;place-items:center;padding:14px}
.drSh{background:var(--bg,#fff);color:var(--ink,#111);border-radius:18px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:18px;display:grid;gap:12px;box-shadow:0 18px 50px rgba(0,0,0,.25)}
.drSh h3{margin:0}.drSh label{display:grid;gap:6px;font-weight:700;font-size:14px}.drSh label.c{display:flex;gap:8px;align-items:flex-start;font-weight:600}.drSh label.c input{width:auto;min-height:0;margin-top:3px}
.drSh textarea{min-height:90px;border:1.5px solid var(--line,#d6e3f5);border-radius:12px;padding:10px;font:inherit}.drSh select{min-height:42px;border-radius:12px}
.drCl{max-height:220px;overflow:auto;border:1px solid var(--line,#d6e3f5);border-radius:12px;padding:8px;display:grid;gap:4px}.drCl label{font-weight:500}
.drSh .note{color:var(--mut,#566173);font-size:13px;font-weight:400;margin:0}
#drOggi .drI{border-left:3px solid var(--blu,#1572e8);padding:3px 0 3px 9px;margin-top:8px;line-height:1.4}#drOggi .drI b{display:block}#drOggi .drI.drPast{opacity:.6;border-left-color:var(--line,#ccd)}
#drOggi .drR{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}#drOggi .drR input{flex:1;min-width:160px}
#drDash .drD{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}
</style>`);

  /* ---------- dati del report ---------- */
  const REP = new Map(); const FAILED = new Map();
  async function row(id, force) {
    const c = REP.get(id); if (c && !force && Date.now() - c.at < 30000) return c.r;
    const { sb } = dc(); if (!sb) return null;
    const r = await sb.from('day_reports').select('id,day,status,sent,data,revisions,text').eq('id', id).maybeSingle();
    if (r.error) return null; REP.set(id, { at: Date.now(), r: r.data }); return r.data;
  }
  const idOf = t => String(t && t.id || '').replace(/^rep-/, '');
  const owns = t => !!t && /^rep-[0-9a-f-]{36}$/.test(String(t.id || ''));

  async function decide(t, ok) {
    const id = idOf(t), { sb } = dc();
    if (ok && FAILED.has(id) && !FAILED.get(id).confirmed) { FAILED.get(id).confirmed = true; ASSIST._push(t.id, { r: 's', x: 'Attenzione: le ultime modifiche NON sono state applicate. Se rispondi di nuovo sì, mando il report originale senza quelle correzioni.' }); ASSIST._repaint(); return; }
    const r = await sb.rpc('day_report_decide', { p_report: id, p_ok: ok });
    if (r.error) { ASSIST._push(t.id, { r: 's', x: 'Non riuscito: ' + r.error.message }); return; }
    const o = r.data || {}; REP.delete(id); FAILED.delete(id);
    if (!o.ok) ASSIST._push(t.id, { r: 's', x: o.status === 'approved' ? `Questo report era già stato inviato (${o.sent || 0} clienti).` : 'Questo report non si può più inviare.' });
    else if (o.status === 'dismissed') ASSIST._push(t.id, { r: 's', x: 'Ok, oggi non mando niente ai clienti. Il report resta qui.' });
    else ASSIST._push(t.id, { r: 's', x: o.sent ? `Fatto: indicazioni inviate a ${o.sent} ${o.sent === 1 ? 'cliente' : 'clienti'}. Le trovano in Oggi e hanno ricevuto una notifica. Da qui puoi continuare a chiedermi qualsiasi cosa.` : 'Fatto. Non c\'erano indicazioni da mandare ai clienti.' });
    ASSIST._repaint();
  }
  async function revise(t, text) {
    const id = idOf(t), { sb } = dc();
    ASSIST._busy(t.id, 1, 'Modifico il report…');
    const before = await row(id, true); const rev0 = before ? before.revisions : null;
    try {
      const s = (await sb.auth.getSession()).data.session;
      const ctl = new AbortController(); const wd = setTimeout(() => ctl.abort(), 90000);
      let r; try { r = await fetch(FN, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (s ? s.access_token : '') }, body: JSON.stringify({ action: 'revise', report_id: id, instruction: text }) }); } finally { clearTimeout(wd); }
      const j = await r.json().catch(() => ({}));
      ASSIST._busy(t.id, 0);
      if (!j.ok) { FAILED.set(id, { text, confirmed: false }); ASSIST._push(t.id, { r: 's', x: (j.error || 'Modifiche non applicate: riprova.') + ' Il report originale NON è stato modificato.' }); return; }
      FAILED.delete(id); REP.delete(id); ASSIST._push(t.id, { r: 'a', x: j.text, rep: id });
    } catch (e) {
      ASSIST._busy(t.id, 0);
      const after = await row(id, true).catch(() => null);
      if (after && rev0 != null && after.revisions > rev0 && after.text) { FAILED.delete(id); REP.delete(id); ASSIST._push(t.id, { r: 'a', x: after.text, rep: id }); return; }
      FAILED.set(id, { text, confirmed: false });
      ASSIST._push(t.id, { r: 's', x: 'Connessione interrotta: modifiche NON applicate e report originale invariato. Riprova con le stesse modifiche; non rispondere sì se non vuoi inviare l’originale.' });
    }
  }
  // true = gestito qui; false = lascia la frase a Dave (report già inviato o scartato)
  async function intercept(t, text) {
    const r = await row(idOf(t), true); if (!r || r.status !== 'ready') return false;
    ASSIST._push(t.id, { r: 'u', x: text });
    if (YES.test(text)) await decide(t, true); else if (NO.test(text)) await decide(t, false); else await revise(t, text);
    return true;
  }
  // tasti sotto l'ultimo messaggio del report, finché il coach non ha deciso
  function decorate(d, m, t) {
    const last = [...t.msgs].reverse().find(x => x.rep); if (last !== m) return;
    const id = idOf(t), c = REP.get(id);
    if (!c) { row(id).then(() => ASSIST._repaint()); return; }
    const r = c.r; const bx = document.createElement('div'); bx.className = 'drBt';
    if (r && r.status === 'ready') bx.innerHTML = '<button type="button" class="ok" data-dr="yes">Sì, manda</button><button type="button" data-dr="no">Non mandare niente</button><button type="button" data-dr="cfg">Impostazioni report</button><small>Oppure scrivi qui sotto cosa cambiare.</small>';
    else if (r) bx.innerHTML = `<small>${r.status === 'approved' ? `Inviato a ${r.sent || 0} ${r.sent === 1 ? 'cliente' : 'clienti'}.` : r.status === 'dismissed' ? 'Non inviato.' : ''}</small><button type="button" data-dr="cfg">Impostazioni report</button>`;
    else return;
    bx.addEventListener('click', e => { const b = e.target.closest('[data-dr]'); if (!b) return; e.stopPropagation();
      if (b.dataset.dr === 'cfg') return settings();
      b.disabled = true; ASSIST._push(t.id, { r: 'u', x: b.dataset.dr === 'yes' ? 'Sì' : 'Non mandare niente' }); decide(t, b.dataset.dr === 'yes'); });
    d.appendChild(bx);
  }

  /* ---------- aprire il report (notifica /#dave-report) ---------- */
  async function openLatest() {
    if (!window.ASSIST || !isPro()) return;
    try { await ASSIST._sync(); } catch (e) {}
    const L = (ASSIST._tasks() || []).filter(owns).sort((a, b) => (b.at || 0) - (a.at || 0));
    if (!L.length) { toast('Il report di oggi non è ancora pronto.'); return; }
    ASSIST._select(L[0].id); ASSIST.open();
  }
  function hashCheck() {
    if (!/^#dave-report/.test(location.hash)) return;
    if (!dc().me) return; history.replaceState(null, '', '#dashboard'); dispatchEvent(new HashChangeEvent('hashchange'));
    setTimeout(openLatest, 600);
  }
  addEventListener('hashchange', hashCheck);

  /* ---------- impostazioni del coach (solo le sue) ---------- */
  async function settings() {
    const { sb, me } = dc(); if (!sb || !me) return;
    const r = await sb.from('day_report_cfg').select('*').eq('pro_id', me.id).maybeSingle();
    if (r.error) { toast('Impostazioni non disponibili: ' + r.error.message); return; }
    const c = r.data || { enabled: false, at_hour: 7, excluded: [], rules: '' };
    const cl = await sb.from('coach_clients').select('client_id,active').eq('pro_id', me.id).eq('active', true).limit(2000);
    const ids = ((cl.data || []).map(x => x.client_id));
    const pr = ids.length ? await sb.from('profiles').select('id,name').in('id', ids.slice(0, 500)) : { data: [] };
    const L = (pr.data || []).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const ex = new Set(c.excluded || []);
    const ov = document.createElement('div'); ov.className = 'drOv';
    ov.innerHTML = `<div class="drSh" role="dialog" aria-label="Impostazioni del report del giorno"><h3>Report del giorno</h3>
      <p class="note">Ogni mattina leggo sonno, recupero, HRV, passi, peso, allenamenti, check-in e calendario condiviso dei tuoi clienti e ti lascio nella chat di ${esc((ASSIST.who && ASSIST.who().nome) || 'Dave')} considerazioni e indicazioni per oggi. Ai clienti parte qualcosa solo quando rispondi "sì". Gira sulla tua AI collegata; senza AI uso regole fisse.</p>
      <label class="c"><input type="checkbox" id="drOn" ${c.enabled ? 'checked' : ''}><span>Report attivo</span></label>
      <label>Ora del report<select id="drH">${[5, 6, 7, 8, 9, 10, 11].map(h => `<option value="${h}" ${+c.at_hour === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select></label>
      <label>Regole per l'AI (le rispetta in ogni report)<textarea id="drRu" maxlength="1500" placeholder="Es. tono diretto e motivante; con readiness sotto 60 proponi sempre riposo attivo; non scrivere ai clienti il sabato">${esc(c.rules || '')}</textarea></label>
      <div><b style="font-size:14px">Clienti nel report</b><p class="note">Togli la spunta a chi non vuoi nel report.</p><div class="drCl">${L.map(p => `<label class="c"><input type="checkbox" data-drc="${p.id}" ${ex.has(p.id) ? '' : 'checked'}><span>${esc(p.name || 'Cliente')}</span></label>`).join('') || '<small>Nessun cliente attivo.</small>'}</div></div>
      <div class="drBt"><button type="button" class="ok" data-drs="save">Salva</button><button type="button" data-drs="now">Fammi il report adesso</button><button type="button" data-drs="x">Chiudi</button></div></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', async e => {
      if (e.target === ov) return ov.remove(); const b = e.target.closest('[data-drs]'); if (!b) return;
      if (b.dataset.drs === 'x') return ov.remove();
      const p = { pro_id: me.id, enabled: $('drOn').checked, at_hour: +$('drH').value, rules: $('drRu').value.trim().slice(0, 1500), excluded: [...ov.querySelectorAll('[data-drc]')].filter(i => !i.checked).map(i => i.dataset.drc), updated_at: new Date().toISOString() };
      b.disabled = true;
      const w = await sb.from('day_report_cfg').upsert(p, { onConflict: 'pro_id' }); b.disabled = false;
      if (w.error) return toast('Non salvato: ' + w.error.message);
      if (b.dataset.drs === 'save') { toast(p.enabled ? `Salvato: il report arriva ogni mattina alle ${String(p.at_hour).padStart(2, '0')}:00` : 'Salvato: report spento'); ov.remove(); paintDash(true); return; }
      const n = await sb.rpc('day_report_run_now'); if (n.error) return toast(n.error.message);
      ov.remove(); toast('Preparo il report: tra 1-2 minuti lo trovi nella chat dell\'assistente'); waitNew();
    });
  }
  function waitNew() { let k = 0; const t = setInterval(async () => { k++; try { await ASSIST._sync(); } catch (e) {} const L = (ASSIST._tasks() || []).filter(owns).sort((a, b) => (b.at || 0) - (a.at || 0)); if (L[0] && Date.now() - (L[0].at || 0) < 10 * 6e4) { clearInterval(t); ASSIST._select(L[0].id); ASSIST.open(); } else if (k > 12) clearInterval(t); }, 15000); }

  /* ---------- coach: riquadro in Dashboard ---------- */
  let dashAt = 0, dashRow = null, dashCfg = null;
  async function paintDash(force) {
    if (!isPro()) return; const v = $('v-dashboard'); if (!v) return;
    const { sb, me } = dc(); if (!sb || !me) return;
    if (force || Date.now() - dashAt > 5 * 6e4) {
      dashAt = Date.now();
      const [a, b] = await Promise.all([sb.from('day_reports').select('id,day,status,sent,created_at').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(1), sb.from('day_report_cfg').select('enabled,at_hour').eq('pro_id', me.id).maybeSingle()]);
      if (a.error && /day_reports|schema cache|PGRST205/.test(a.error.message || '')) return;
      dashRow = (a.data || [])[0] || null; dashCfg = b.data || null;
    }
    let el = $('drDash');
    if (!el) { el = document.createElement('div'); el.id = 'drDash'; el.className = 'c'; const h = v.querySelector('h1'); if (h) h.after(el); else v.prepend(el); }
    const r = dashRow, isToday = r && r.day === today();
    const st = !dashCfg || !dashCfg.enabled ? 'Spento: accendilo dalle impostazioni.' : !isToday ? `Il prossimo arriva alle ${String(dashCfg.at_hour).padStart(2, '0')}:00.` : r.status === 'ready' ? 'Pronto: aspetta il tuo "sì".' : r.status === 'approved' ? `Inviato a ${r.sent} ${r.sent === 1 ? 'cliente' : 'clienti'}.` : r.status === 'dismissed' ? 'Oggi non hai mandato niente.' : r.status === 'failed' ? 'Non riuscito: riprova con "Fammi il report adesso".' : 'In preparazione…';
    const html = `<div class="drD"><div><b>Report del giorno</b><br><small>${esc(st)}</small></div><div class="drBt" style="margin:0">${r ? '<button type="button" class="ok" data-drd="open">Apri</button>' : ''}<button type="button" data-drd="cfg">Impostazioni</button></div></div>`;
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-drd]'); if (!b) return; if (b.dataset.drd === 'cfg') settings(); else openLatest(); });

  /* ---------- cliente: indicazioni del coach in Oggi ---------- */
  let ogAt = 0, ogRow = null, ogBusy = false;
  // indicazione con orari tutti già passati (es. arrivata dopo pranzo per un impegno delle 10): la mostro attenuata, non come cosa da fare
  const isPast = t => { const x = [...String(t).matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g)].map(m => +m[1] * 60 + +m[2]); if (!x.length) return false; const d = new Date(); return Math.max(...x) < d.getHours() * 60 + d.getMinutes() - 10; };
  async function paintOggi(force) {
    if (isPro() || ogBusy) return; const v = $('v-oggi'); const { sb, me } = dc(); if (!v || !sb || !me) return;
    ogBusy = true;
    try {
      if (force || Date.now() - ogAt > 3 * 6e4) {
        ogAt = Date.now();
        const r = await sb.from('day_adjust').select('id,day,items,seen_at,reply').eq('client_id', me.id).eq('status', 'sent').eq('day', today()).order('sent_at', { ascending: false }).limit(1);
        if (r.error) return; ogRow = (r.data || [])[0] || null;
      }
      let el = $('drOggi');
      if (!ogRow || !(ogRow.items || []).length) { if (el) el.remove(); return; }
      if (!el) { el = document.createElement('div'); el.id = 'drOggi'; el.className = 'c'; el.dataset.sec = 'droggi'; el.dataset.secL = 'Indicazioni del coach'; const ref = v.querySelector('.sub') || v.firstElementChild; if (ref) ref.after(el); else v.prepend(el); }
      const o = ogRow;
      const html = `<div data-nosearch><b>Indicazioni del coach per oggi</b><br><small>Si aggiungono al tuo piano per oggi, in base a sonno, recupero, allenamenti e impegni.</small>
        ${o.items.map(i => { const past = isPast((i.titolo || '') + ' ' + (i.testo || i.text || '')); return `<div class="drI${past ? ' drPast' : ''}"><b>${esc(i.titolo || i.title || 'Per oggi')}</b>${esc(i.testo || i.text || '')}${past ? '<small style="display:block">Orario già passato: vale come promemoria per la prossima volta.</small>' : ''}</div>`; }).join('')}
        ${o.reply ? `<small style="display:block;margin-top:8px">Hai risposto: ${esc(o.reply)}</small>` : `<div class="drR"><input type="text" id="drRp" maxlength="300" placeholder="Rispondi al coach (facoltativo)"><button type="button" class="btn" data-dro="ok">${o.seen_at ? 'Invia' : 'Ok, visto'}</button></div>`}</div>`;
      if (el._h !== html) { el._h = html; el.innerHTML = html; }
    } finally { ogBusy = false; }
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-dro]'); if (!b || !ogRow) return; const { sb, me, prof } = dc();
    const txt = ($('drRp') || {}).value ? $('drRp').value.trim() : '';
    b.disabled = true;
    const r = await sb.rpc('day_adjust_seen', { p_id: ogRow.id, p_reply: txt || null });
    if (r.error) { b.disabled = false; return toast('Non salvato: ' + r.error.message); }
    if (txt && prof && prof.pro_id) await sb.from('messages').insert({ client_id: me.id, pro_id: prof.pro_id, sender: me.id, body: 'Sulle indicazioni di oggi: ' + txt }).then(() => {}, () => {});
    toast(txt ? 'Risposta inviata al coach' : 'Segnato come visto'); paintOggi(true);
  });

  const onView = () => { const h = location.hash || '#'; if (h === '#oggi' || h === '#' || h === '') setTimeout(() => paintOggi(false), 300); if (h === '#dashboard') setTimeout(() => paintDash(false), 300); };
  addEventListener('hashchange', onView);
  addEventListener('dc-auth', () => { dashAt = 0; ogAt = 0; setTimeout(() => { hashCheck(); onView(); if (isPro() && window.ASSIST) ASSIST._sync().catch(() => {}); }, 1800); });
  // la Dashboard e Oggi si ridisegnano da sole: rimetto il riquadro se sparisce (solo se manca: niente ridisegni continui)
  new MutationObserver(() => {
    const d = $('v-dashboard'); if (d && isPro() && d.classList.contains('on') && !$('drDash') && dashAt) paintDash(false);
    const o = $('v-oggi'); if (o && !isPro() && o.classList.contains('on') && !$('drOggi') && ogRow && (ogRow.items || []).length) paintOggi(false);
  }).observe(document.body, { childList: true, subtree: true });
  setInterval(() => { if (!document.hidden && dc().me && isPro() && window.ASSIST) ASSIST._sync().catch(() => {}); }, 10 * 6e4);

  window.DAYREP = { owns, intercept, decorate, settings, openLatest, paintOggi, paintDash, _yes: YES, _no: NO };
})();
