/* Bozze e Approvati (Davide 16/12): stato di programmi di allenamento, piani alimentari e di integrazione.
   Bozza = preparato dall'AI (Dave, Claude) o dal coach e ancora da rivedere: il cliente NON lo vede e non riceve avvisi.
   Approvato = rivisto dal coach. Finché non lo invii resta nascosto al cliente; «Invia al cliente» lo rende visibile.
   Allenamento: schede con archived = true e cycle.st = 'draft' | 'ok' (niente SQL; il cliente legge solo le non archiviate).
   Piani alimentari e integrazione: tabella plan_drafts (step 59), letta solo dal coach. Il piano attuale del cliente non cambia
   finché la bozza non viene inviata. Generico per tutti i coach. */
(function () {
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BY = { ai: 'creata dall\'AI', claude: 'creata da Claude', coach: 'creata da te' };

  /* ---------- allenamento ---------- */
  const st = w => { const s = w && ((w.cycle && w.cycle.st) || w.st); return s === 'draft' || s === 'ok' ? s : ''; };
  const hidden = w => !!(w && w.archived && st(w)); // bozza o approvato non ancora inviato: il coach la vede, il cliente no
  // stato di un programma (gruppo di schede): draft | ok (approvato, da inviare) | sent (approvato e inviato) | ''
  function wkState(ws) {
    ws = ws || [];
    if (ws.some(w => !w.archived)) return ws.some(w => !w.archived && st(w) === 'ok') ? 'sent' : '';
    const H = ws.filter(hidden); return !H.length ? '' : H.some(w => st(w) === 'draft') ? 'draft' : 'ok';
  }
  const byOf = x => (x && x.cycle && x.cycle.by) || (x && x.by) || '';
  const wkBy = ws => { const w = (ws || []).find(byOf); return w ? byOf(w) : ''; };
  // segna le schede: st 'draft' | 'ok'; send true = visibili al cliente
  async function setWk(ws, s, send) {
    const { sb } = dc(); const now = new Date().toISOString(); const out = [];
    for (const w of ws) {
      const c = Object.assign({}, w.cycle || {}, { st: s, stAt: now }); if (send) c.sentAt = now;
      const patch = { cycle: c }; if (send) patch.archived = false; else if (s === 'draft') patch.archived = true;
      const r = await sb.from('workouts').update(patch).eq('id', w.id).select('id,cycle,archived').single();
      if (r.error) throw r.error; Object.assign(w, r.data || patch); out.push(w);
    }
    return out;
  }
  const tag = (s, by) => s === 'draft' ? `<span class="psTag dr" title="${esc(BY[by] || 'da rivedere')}: il cliente non la vede">Bozza</span>`
    : s === 'ok' ? '<span class="psTag ok" title="Rivista da te: il cliente la vede solo quando la invii">Approvato · da inviare</span>'
      : s === 'sent' ? '<span class="psTag ok sent" title="Rivista da te e inviata al cliente">Approvato</span>' : '';

  /* ---------- piani alimentari e integrazione (plan_drafts) ---------- */
  let D = null, Dok = null; // cache: elenco bozze del coach; Dok = false se la tabella non esiste ancora
  async function drafts(force) {
    const { sb, me } = dc(); if (!sb || !me) return [];
    if (D && !force) return D;
    const r = await sb.from('plan_drafts').select('id,client_id,kind,name,plan,status,made_by,sent_at,created_at,updated_at').eq('pro_id', me.id).order('updated_at', { ascending: false }).limit(500);
    if (r.error) { Dok = false; D = []; return D; }
    Dok = true; D = r.data || []; return D;
  }
  const ready = () => Dok !== false;
  async function saveDraft(kind, cid, plan, o) {
    const { sb, me } = dc(); o = o || {}; const now = new Date().toISOString();
    const row = { pro_id: me.id, client_id: cid || null, kind, name: (plan && plan.name) || o.name || null, plan, updated_at: now };
    if (o.status) row.status = o.status; if (o.by) row.made_by = o.by;
    if (!o.id && o.idem && row.name) { const ex = await sb.from('plan_drafts').select('*').eq('pro_id', me.id).eq('client_id', cid).eq('kind', kind).eq('name', row.name).is('sent_at', null).limit(1); if (!ex.error && ex.data && ex.data[0]) { if (D && !D.some(x => x.id === ex.data[0].id)) D.unshift(ex.data[0]); return ex.data[0]; } }
    const r = o.id ? await sb.from('plan_drafts').update(row).eq('id', o.id).select().single() : await sb.from('plan_drafts').insert(row).select().single();
    if (r.error) throw new Error(/plan_drafts/.test(r.error.message || '') ? 'le bozze dei piani si attivano con l\'aggiornamento del database (step 59)' : r.error.message);
    if (D) { D = D.filter(x => x.id !== r.data.id); D.unshift(r.data); }
    dispatchEvent(new CustomEvent('dc-drafts', { detail: { kind, client_id: cid } }));
    return r.data;
  }
  async function markDraft(id, patch) {
    const { sb } = dc(); const r = await sb.from('plan_drafts').update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq('id', id).select().single();
    if (r.error) throw r.error; if (D) D = D.map(x => x.id === id ? r.data : x);
    dispatchEvent(new CustomEvent('dc-drafts', { detail: { kind: r.data.kind, client_id: r.data.client_id } })); return r.data;
  }
  async function delDraft(id) {
    const { sb } = dc(); const r = await sb.from('plan_drafts').delete().eq('id', id); if (r.error) throw r.error;
    if (D) D = D.filter(x => x.id !== id); dispatchEvent(new CustomEvent('dc-drafts', {}));
  }
  const dState = d => d.sent_at ? 'sent' : d.status === 'ok' ? 'ok' : 'draft';

  const css = document.createElement('style');
  css.textContent = `.psTag{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;border-radius:999px;padding:1px 9px;white-space:nowrap;line-height:1.6}
.psTag.dr{background:#FFF4D6;color:#8A5A00;border:1px solid #F0C463}.psTag.ok{background:#E3F6EA;color:#1D6B3A;border:1px solid #8FD3A7}.psTag.sent{background:transparent}
.psAct{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px;padding:8px 10px;border-radius:12px;background:color-mix(in srgb,#F0C463 14%,transparent);border:1px dashed #F0C463;align-items:center}
.psAct.ok{background:color-mix(in srgb,#8FD3A7 14%,transparent);border-color:#8FD3A7}.psAct p{margin:0;flex:1 1 220px;font-size:13px}
.cyM.psFlash>summary{box-shadow:0 0 0 3px #F0C463;border-radius:12px;transition:box-shadow .3s}`;
  document.head.appendChild(css);

  window.PSTATE = { list: () => D || [], st, hidden, wkState, wkBy, setWk, tag, drafts, ready, saveDraft, markDraft, delDraft, dState, BY, _reset: () => { D = null; Dok = null; } };
})();
