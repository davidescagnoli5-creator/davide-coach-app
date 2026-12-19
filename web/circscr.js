/* Screening circadiano (window.CIRCSCR). Domande, punteggi ed evoluzione in circscrcore.js.
   Professionista: tab "Screening circadiano" nella scheda cliente (accanto a Ritmo circadiano). Invia lo screening
     (questionario 'screen_circ'), legge cronotipo, orari, aree in percentuale, energia nella giornata, segnali; riceve l'esito
     scritto dall'AI (in automatico alla prima apertura), lo modifica e lo invia. Sotto vede come i valori di partenza
     stanno cambiando con le notti di anello/orologio/diario (peso dello screening e dei dati misurati in percentuale).
   Collegamento al Ritmo circadiano: le risposte diventano il questionario del modulo (circ_entries kind 'quest', src 'screening'),
     quindi il cronotipo parte dallo screening e poi lo spostano le notti misurate, giorno dopo giorno. I dati dei wearable restano tutti.
   Cliente: dopo l'invio "il coach analizzerà i risultati"; l'esito arriva nel Profilo (e in Progressi) con "come sta cambiando".
   AI: Dave e Genera piani ricevono il riassunto delle risposte (aiSummary), mai i valori dei dispositivi.
   SQL: supabase/screening-circadiano.sql (circ_scr_profiles, circ_scr_sent). Stili: classi .fpx di foodprof.js. */
(() => {
  const K = () => window.CSCORE, CC = () => window.CIRCCORE;
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { if (window.toast) return window.toast(m); const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3600); } else console.log(m); };
  const fmtD = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const MISSING = e => e && /does not exist|42P01|schema cache|PGRST205/i.test((e.message || '') + (e.code || ''));
  const DAY = 864e5;
  const S = {}, AIRUN = {};

  const css = document.createElement('style');
  css.textContent = `.csx table.csEv{width:100%;border-collapse:collapse;font-size:14px}.csx table.csEv th{text-align:left;font-size:12.5px;opacity:.75;font-weight:600;padding:4px}
.csx table.csEv td{padding:6px 4px;border-top:1px solid var(--line);vertical-align:top}.csx table.csEv td.n{white-space:nowrap;font-variant-numeric:tabular-nums}
.csx .csUp{color:#15803d}.csx .csDn{color:#c62828}
.csx .csMix{display:flex;height:14px;border-radius:8px;overflow:hidden;margin:6px 0}.csx .csMix b{display:block;height:100%}
.csx .csSpark svg{width:100%;max-width:620px;height:auto;display:block}
.fpx input.fpI{aspect-ratio:auto;cursor:text;overflow:visible} /* fotoprog.js usa .fpI per le miniature (3:4): il campo Titolo dei due screening diventava altissimo */
.csx .csK{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}.csx .csK div{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:8px 10px}
.csx .csK small{display:block;font-size:12px;opacity:.75}.csx .csK b{font-size:17px}
@media (max-width:600px){.csx table.csEv{font-size:13px}.csx table.csEv td:first-child{max-width:130px}}`;
  document.head.appendChild(css);

  const TL = k => (K().TYPES[k] || {}).l || k;
  const F = m => CC().fmt(m), FD = m => CC().fmtDur(m);
  const isScreening = a => a && (a.kind === K().KIND || (Array.isArray(a.questions) && a.questions.some(q => q && q.id === 'cs_a2')));
  const srcLink = id => { const s = id && K().SOURCES[id]; return s ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">Fonte: ${esc(s.t)}</a>` : ''; };
  const AK = () => Object.keys(K().AREAS);
  const ASHORT = { allineamento: 'Orologio', sonno: 'Sonno', energia: 'Energia', luce: 'Luce', abitudini: 'Serate', pasti: 'Pasti', mente: 'Mente' };
  const aCol = v => v == null ? '#b8c2cf' : v >= 70 ? '#15803d' : v >= 50 ? '#b7791f' : '#c62828';
  const SCOL = ['#e2b23a', '#f0c75e', '#3d9be9', '#1572e8', '#5b5fc7', '#33307a'];
  const critL = c => K().critL(c);
  const val = (x, v) => v == null ? '–' : x.kind === 'time' ? F(v) : x.kind === 'dur' ? FD(v) : v + '%';

  function radar(A) {
    const ks = AK(), W = 260, C = 130, R = 90, n = ks.length, pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
    const grid = [25, 50, 75, 100].map(g => `<polygon points="${ks.map((k, i) => pt(i, R * g / 100).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-opacity=".14"/>`).join('');
    const poly = ks.map((k, i) => pt(i, R * ((A[k] && A[k].v) || 0) / 100).join(',')).join(' ');
    const lab = ks.map((k, i) => { const [x, y] = pt(i, R + 22); const a = A[k] || {}; return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="11.5" fill="currentColor">${esc(ASHORT[k] || k)} ${a.v == null ? '–' : a.v + '%'}</text>`; }).join('');
    return `<svg viewBox="-24 0 ${W + 48} ${W}" role="img" aria-label="Equilibrio per area">${grid}<polygon points="${poly}" fill="#1572e8" fill-opacity=".22" stroke="#1572e8" stroke-width="2"/>${lab}</svg>`;
  }
  function energyHtml(en, coach) {
    const ks = Object.keys(en || {}); if (!ks.length) return '';
    const L = K().SLOTS;
    return `<div class="fpSec"><h4>${coach ? 'Come si distribuisce l\'energia nella giornata' : 'Come si distribuisce la tua energia nella giornata'}</h4><div class="fpDist">${ks.map(i => `<b style="width:${en[i]}%;background:${SCOL[i]}" title="${esc(L[i])} ${en[i]}%"></b>`).join('')}</div><div class="fpLeg">${ks.map(i => `<span><i style="background:${SCOL[i]}"></i>${esc(L[i])} <b>${en[i]}%</b></span>`).join('')}</div></div>`;
  }
  // A = {k:{l,v,crit,c}}
  function eqHtml(A, bal, en, ed, coach) {
    const ring = `<div class="fpRing"><div style="font-size:34px;font-weight:800;color:${aCol(bal)}">${bal == null ? '–' : bal + '%'}</div><div class="note" style="margin-top:-4px">equilibrio del ritmo</div>${radar(A)}</div>`;
    const rows = AK().filter(k => A[k]).map(k => { const a = A[k];
      return `<div class="fpAr"><div class="t"><span>${esc(a.l)}</span><span style="color:${aCol(a.v)}">${a.v == null ? 'nessun dato' : a.v + '%'}</span></div><i><b style="width:${a.v || 0}%;background:${aCol(a.v)}"></b></i>
        ${a.crit && a.crit.length ? `<small>Da lavorare: ${esc(a.crit.map(critL).join(', ').toLowerCase())}</small>` : a.v != null ? '<small>Nessuna criticità rilevante</small>' : '<small>Mancano le risposte di quest\'area</small>'}
        ${ed ? `<textarea data-csa="${k}" maxlength="800" aria-label="Commento ${esc(a.l)}" placeholder="Commento per il cliente">${esc(a.c || '')}</textarea>` : a.c ? `<p>${esc(a.c)}</p>` : ''}</div>`; }).join('');
    return `<div class="fpEq">${ring}<div>${rows}</div></div>${energyHtml(en, coach)}`;
  }
  const orariHtml = sc => { const m = sc.mctq; if (!m) return '<p class="note">Orari di sonno non compilati.</p>';
    return `<div class="csK"><div><small>Addormentamento lavoro</small><b>${F(m.onW)}</b></div><div><small>Risveglio lavoro</small><b>${F(m.wakeW)}</b></div><div><small>Addormentamento liberi</small><b>${F(m.onF)}</b></div><div><small>Risveglio liberi</small><b>${F(m.wakeF)}</b></div>
      <div><small>Sonno nei giorni di lavoro</small><b>${FD(m.sdw)}</b></div><div><small>Sonno nei giorni liberi</small><b>${FD(m.sdf)}</b></div><div><small>Jet lag sociale</small><b>${FD(m.sjl)}</b></div><div><small>Metà sonno libero (cronotipo)</small><b>${F(sc.msfsc)}</b></div></div>`; };
  function bars(sc) { const D = K().DIMS; return Object.keys(D).filter(k => sc.dims[k] != null).map(k => `<div class="fpBar" title="${esc(D[k].d)}"><span>${esc(D[k].l)}</span><i><b style="width:${sc.dims[k]}%"></b></i><span>${sc.dims[k]}</span></div>`).join(''); }

  /* ---------- evoluzione con i dispositivi ---------- */
  function spark(tl) {
    const pts = tl.filter(x => x.balance != null); if (pts.length < 2) return '';
    const W = 560, H = 120, P = 26, xs = i => P + i * (W - 2 * P) / (pts.length - 1), ys = v => H - 22 - (v / 100) * (H - 40);
    const line = pts.map((p, i) => `${xs(i)},${ys(p.balance)}`).join(' ');
    const lab = [0, pts.length - 1].map(i => `<text x="${xs(i)}" y="${H - 4}" font-size="11" text-anchor="${i ? 'end' : 'start'}" fill="currentColor" opacity=".7">${esc(fmtD(pts[i].day))}</text>`).join('');
    const dots = pts.map((p, i) => `<circle cx="${xs(i)}" cy="${ys(p.balance)}" r="3.5" fill="#1572e8"><title>${esc(fmtD(p.day))}: equilibrio ${p.balance}% · dati misurati ${p.w}%</title></circle>`).join('');
    return `<div class="csSpark"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento dell'equilibrio"><line x1="${P}" x2="${W - P}" y1="${ys(70)}" y2="${ys(70)}" stroke="#15803d" stroke-opacity=".35" stroke-dasharray="4 4"/><polyline points="${line}" fill="none" stroke="#1572e8" stroke-width="2.5"/>${dots}${lab}<text x="${W - P}" y="${ys(pts[pts.length - 1].balance) - 8}" font-size="12" text-anchor="end" fill="currentColor">${pts[pts.length - 1].balance}%</text></svg></div>`;
  }
  function evoHtml(ev, tl, client) {
    if (!ev) return '';
    if (!ev.n) return `<p class="note" style="margin:0">Per ora i valori sono quelli dello screening. Appena ${client ? 'colleghi anello o orologio (Dispositivi) o segni le notti nel diario del sonno' : 'il cliente collega anello o orologio o segna le notti nel diario del sonno'}, qui vedi come cambiano giorno dopo giorno.</p>`;
    const rows = ev.rows.filter(x => x.base != null || x.dev != null).map(x => {
      const dl = x.delta, good = dl == null || !x.better || !dl ? '' : (x.better === 'up') === (dl > 0) ? 'csUp' : 'csDn';
      const dtxt = dl == null || !dl ? '' : x.kind === 'time' ? (dl > 0 ? '+' : '−') + FD(Math.abs(dl)) : x.kind === 'dur' ? (dl > 0 ? '+' : '−') + FD(Math.abs(dl)) : (dl > 0 ? '+' : '') + dl + '%';
      return `<tr><td>${esc(x.l)}</td><td class="n">${val(x, x.base)}</td><td class="n">${val(x, x.dev)}</td><td class="n"><b>${val(x, x.now)}</b>${dtxt ? ` <small class="${good}">${dtxt}</small>` : ''}</td></tr>`; }).join('');
    return `<p class="note" style="margin:0 0 4px">${ev.n} notti misurate${ev.nDev ? ` (${ev.nDev} da dispositivo)` : ''}. Oggi i valori pesano per il <b>${ev.screenPct}%</b> sullo screening e per il <b>${ev.w}%</b> sui dati misurati: più notti arrivano, più contano i dati veri.</p>
      <div class="csMix"><b style="width:${ev.screenPct}%;background:#9ec5f4" title="Screening ${ev.screenPct}%"></b><b style="width:${ev.w}%;background:#1572e8" title="Dati misurati ${ev.w}%"></b></div>
      <div class="fpLeg" style="margin-bottom:8px"><span><i style="background:#9ec5f4"></i>Screening ${ev.screenPct}%</span><span><i style="background:#1572e8"></i>Dispositivi e diario ${ev.w}%</span></div>
      <div style="overflow-x:auto"><table class="csEv"><thead><tr><th>Valore</th><th>Partenza (screening)</th><th>Misurato</th><th>Oggi</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${ev.typeChanged ? `<p style="margin:8px 0 0"><b>Cronotipo:</b> partito da ${esc(TL(ev.type0))}, con i dati misurati oggi risulta ${esc(TL(ev.type))}.</p>` : ev.type ? `<p class="note" style="margin:8px 0 0">Cronotipo confermato dai dati: ${esc(TL(ev.type))}.</p>` : ''}
      <p style="margin:8px 0 0"><b>Equilibrio:</b> ${ev.balance0 == null ? '–' : ev.balance0 + '%'} alla partenza, ${ev.balance == null ? '–' : ev.balance + '%'} oggi.</p>
      ${tl && tl.length > 1 ? `<div class="fpSec"><h4>Andamento settimanale</h4>${spark(tl)}</div>` : ''}`;
  }
  function evolution(sc, C, from) {
    if (!sc || !C || !CC()) return { ev: null, tl: [] };
    const P = C.auto || CC().profile({ H: C.H, E: C.E, L: C.L, cfg: C.cfg });
    let tl = []; try { tl = K().timeline(sc, { H: C.H, E: C.E, cfg: C.cfg }, from); } catch (e) {}
    return { ev: K().evolve(sc, P), tl };
  }

  /* ======================= PROFESSIONISTA ======================= */
  async function load(cid, force) {
    if (S[cid] && !force && Date.now() - S[cid].at < 30e3) return S[cid];
    const { sb } = dc(); if (!sb) return null;
    const q = p => p.then(x => x, e => ({ error: e }));
    const [as, pr, se, ci] = await Promise.all([
      q(sb.from('form_assign').select('id,form_id,title,kind,questions,answers,status,created_at,done_at,seen_at').eq('client_id', cid).eq('kind', K().KIND).order('created_at', { ascending: false }).limit(20)),
      q(sb.from('circ_scr_profiles').select('*').eq('client_id', cid).maybeSingle()),
      q(sb.from('circ_scr_sent').select('id,result,scores,asg_id,at,seen_at').eq('client_id', cid).order('at', { ascending: false }).limit(30)),
      window.CIRC && CIRC.load ? Promise.resolve(CIRC.load(cid, !!force)).then(x => x, () => null) : Promise.resolve(null)
    ]);
    const o = S[cid] = { at: Date.now(), cid, A: as.data || [], row: pr.data || null, sent: se.data || [], missing: MISSING(pr.error) || MISSING(se.error), circ: ci && !ci.missing ? ci : null };
    o.done = o.A.find(a => a.status === 'done') || null;
    o.pending = o.A.find(a => a.status !== 'done' && (!o.done || a.created_at > o.done.created_at)) || null;
    o.sc = o.done ? K().score(o.done.answers, o.done.questions) : null;
    if (o.done) syncQuest(cid, o.done, true, o.circ).catch(() => {});
    const e = evolution(o.sc, o.circ, o.done && o.done.done_at); o.ev = e.ev; o.tl = e.tl;
    return o;
  }

  // lo screening diventa il questionario del Ritmo circadiano (una sola volta per screening): punto di partenza del cronotipo
  async function syncQuest(cid, asg, byPro, circ) {
    const { sb } = dc(); if (!sb || !asg || !asg.done_at) return false;
    const data = K().questEntry(asg.answers, asg.questions, asg.id); if (!data) return false;
    const E = circ && circ.E;
    if (E && E.some(e => e.kind === 'quest' && e.data && e.data.src === 'screening' && e.data.asg === asg.id)) return false;
    const day = CC().isoDay(new Date(asg.done_at).getTime());
    let prev = E ? (E.find(e => e.kind === 'quest' && e.day === day) || {}).data : null;
    if (!E) { const r = await sb.from('circ_entries').select('data').eq('client_id', cid).eq('kind', 'quest').eq('day', day).maybeSingle(); if (r.error) return false; prev = r.data && r.data.data; if (prev && prev.src === 'screening' && prev.asg === asg.id) return false; }
    const r = await sb.from('circ_entries').upsert({ client_id: cid, kind: 'quest', day, data: Object.assign({}, prev || {}, data), by_pro: !!byPro }, { onConflict: 'client_id,kind,day' });
    if (r.error) return false;
    if (byPro && window.CIRC && CIRC.load) { try { await CIRC.load(cid, true); } catch (e) {} }
    return true;
  }

  async function aiDraft(o) {
    const { sb } = dc(); const { data } = await sb.auth.getSession();
    const ctl = new AbortController(), wd = setTimeout(() => ctl.abort(), 110000);
    try {
      const r = await fetch('/api/coach', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ mode: 'circscr', client_id: o.cid, profile: K().summary(o.sc) }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'errore ' + r.status);
      return { titolo: String(j.titolo || ''), testo: String(j.testo || ''), aree: j.aree && typeof j.aree === 'object' ? j.aree : {}, partenza: String(j.partenza || ''), operativa: String(j.operativa || ''), strategie: Array.isArray(j.strategie) ? j.strategie.map(String) : [], nota_coach: String(j.nota_coach || ''), fonte: 'ai', model: j.model || '', v: 1 };
    } catch (e) { if (e.name === 'AbortError') throw new Error('l\'AI non ha risposto in 110 secondi'); throw e; } finally { clearTimeout(wd); }
  }
  function baseDraft(sc) {
    const A = sc.areas || {}, aree = {};
    AK().forEach(k => { const a = A[k]; if (!a) return; aree[k] = a.v == null ? 'Su quest\'area mancano risposte: le aggiungiamo con il prossimo aggiornamento.' : a.crit.length ? `Equilibrio al ${a.v}%. Da lavorare: ${a.crit.map(critL).join(', ').toLowerCase()}.` : `Equilibrio al ${a.v}%: qui sei messo bene.`; });
    const m = sc.mctq, low = AK().filter(k => A[k] && A[k].v != null).sort((x, y) => A[x].v - A[y].v).slice(0, 2).map(k => A[k].l.toLowerCase() + ' (' + A[k].v + '%)');
    const testo = [sc.type ? `${TL(sc.type)}: ${(K().TYPES[sc.type] || {}).d}` : '', m ? `Nei giorni di lavoro dormi circa ${FD(m.sdw)} (dalle ${F(m.onW)} alle ${F(m.wakeW)}), nei giorni liberi ${FD(m.sdf)}. Tra i due c'è un jet lag sociale di ${FD(m.sjl)}.` : '', sc.peak ? `Il momento in cui hai più energia: ${sc.peak.toLowerCase()}.` : ''].filter(Boolean).join('\n\n');
    const partenza = [sc.balance != null ? `Equilibrio del ritmo ${sc.balance}%.` : '', low.length ? `Aree più basse: ${low.join(' e ')}.` : '', sc.rmeq ? `rMEQ ${sc.rmeq.score}/25.` : '', sc.msfsc != null ? `Metà del sonno nei liberi corretta ${F(sc.msfsc)}.` : ''].filter(Boolean).join(' ');
    return { titolo: sc.types.length ? sc.types.slice(0, 2).map(TL).join(' · ') : 'Il tuo ritmo circadiano', testo, aree, partenza, operativa: sc.hints.slice(0, 6).map(h => `${h.t}: ${h.x}`).join('\n'), strategie: sc.hints.map(h => `${h.t}: ${h.x}`), nota_coach: sc.flags.map(f => f.t).join('\n'), fonte: 'punteggi', v: 1 };
  }

  async function saveRow(o, patch) {
    const { sb, me } = dc();
    const row = Object.assign({ client_id: o.cid, pro_id: me.id, asg_id: o.done && o.done.id, scores: o.sc || {}, ai: (o.row && o.row.ai) || {}, draft: (o.row && o.row.draft) || {} }, patch, { updated_at: new Date().toISOString(), updated_by: me.id });
    const r = await sb.from('circ_scr_profiles').upsert(row, { onConflict: 'client_id' }).select().maybeSingle();
    if (r.error) throw r.error; o.row = r.data || row; return o.row;
  }
  async function ensureAi(o, b, force) {
    if (!o.done || o.missing) return;
    const fresh = o.row && o.row.asg_id === o.done.id && o.row.ai && o.row.ai.testo;
    if (fresh && !force) return;
    if (AIRUN[o.cid]) return AIRUN[o.cid];
    AIRUN[o.cid] = (async () => {
      let ai, err = '';
      try { ai = await aiDraft(o); } catch (e) { err = String(e.message || e); ai = Object.assign(baseDraft(o.sc), { errore: err }); }
      const keep = o.row && o.row.asg_id === o.done.id && o.row.draft && o.row.draft.testo && !force ? o.row.draft : ai;
      try { await saveRow(o, { asg_id: o.done.id, scores: o.sc, ai, draft: keep }); } catch (e) { if (!o.row) o.row = { ai, draft: keep, asg_id: o.done.id }; err = err || ('non salvato: ' + (e.message || e)); }
      if (err) toast('Esito AI non disponibile (' + err + '): ti ho preparato quello calcolato dalle risposte');
    })().finally(() => { delete AIRUN[o.cid]; });
    await AIRUN[o.cid];
    if (b && b.isConnected) draw(b, o);
  }

  const eqRowsEdit = A => AK().filter(k => A[k]).map(k => `<div class="fpAr"><div class="t"><span>${esc(A[k].l)}</span><span style="color:${aCol(A[k].v)}">${A[k].v == null ? 'nessun dato' : A[k].v + '%'}</span></div><textarea data-csa="${k}" maxlength="800" aria-label="Commento ${esc(A[k].l)}">${esc(A[k].c || '')}</textarea></div>`).join('');

  function panelHtml(o) {
    const NQ = K().questions().filter(q => q.t !== 'info').length;
    if (o.missing) return `<div class="fpx csx" data-nosearch><h3>Screening circadiano</h3><p class="note">Manca l'aggiornamento del database (file supabase-step54-screening-circadiano.sql). Lo screening si può già inviare e compilare, e le risposte entrano subito nel Ritmo circadiano; l'esito da inviare al cliente si attiva dopo l'aggiornamento.</p><div class="fpRow"><button type="button" class="btn" data-csx="send">${o.A.length ? 'Rimanda lo screening' : 'Invia lo screening al cliente'}</button>${o.done ? '<button type="button" class="chip" data-csx="answers">Leggi le risposte</button>' : ''}</div></div>`;
    const last = o.sent[0];
    const head = `<div class="fpH"><h3>Screening circadiano</h3>${last ? `<span class="fpTag">Inviato al cliente il ${fmtD(last.at)}${last.seen_at ? ' · letto' : ''}</span>` : ''}</div>`;
    if (!o.done) {
      return `<div class="fpx csx" data-nosearch>${head}
        <div class="fpB"><p style="margin:0 0 8px">Uno screening di ${NQ} domande in 13 sezioni: orari di sonno nei giorni di lavoro e liberi (MCTQ), mattutino o serotino (MEQ, rMEQ), qualità del sonno (PSQI), energia e sonnolenza di giorno, respiro e gambe, luce e schermi, caffeina e alcol, orari dei pasti, allenamento, stress. Le domande di approfondimento si aprono solo se servono.</p>
        <p class="note" style="margin:0">Quando il cliente lo invia: cronotipo, orari, jet lag sociale, equilibrio in percentuale su 7 aree, distribuzione dell'energia nella giornata, segnali da far valutare al medico e un esito scritto dall'AI che modifichi e invii tu. Le risposte diventano il punto di partenza del Ritmo circadiano: poi le notti di anello, orologio e diario lo aggiornano giorno per giorno. Il cliente intanto vede "il coach analizzerà i risultati".</p>
        ${o.pending ? `<div class="fpWait" style="margin-top:10px">⏳ <span>Inviato il ${fmtD(o.pending.created_at)}: ${o.pending.status === 'draft' ? 'il cliente l\'ha iniziato e salvato' : 'in attesa che il cliente lo compili'}.</span></div>` : ''}
        <div class="fpRow">${o.pending ? '<button type="button" class="btn ghost" data-csx="remind">Ricordaglielo in chat</button>' : '<button type="button" class="btn" data-csx="send">Invia lo screening al cliente</button>'}<button type="button" class="chip" data-csx="preview">Anteprima delle domande</button></div></div></div>`;
    }
    const sc = o.sc, row = o.row || {}, dr = (row.asg_id === o.done.id && row.draft && (row.draft.testo || row.draft.titolo)) ? row.draft : null;
    const busy = !!AIRUN[o.cid], newer = last && last.asg_id !== o.done.id, D = dr || {};
    const A = {}; AK().forEach(k => { const a = sc.areas[k]; if (a) A[k] = Object.assign({}, a, { c: dr && dr.aree ? dr.aree[k] || '' : '' }); });
    return `<div class="fpx csx" data-nosearch>${head}
      ${o.pending ? `<div class="fpWait" style="margin-bottom:10px">⏳ <span>Aggiornamento inviato il ${fmtD(o.pending.created_at)}: in attesa delle nuove risposte. Qui sotto lo screening del ${fmtD(o.done.done_at)}.</span></div>` : ''}
      <div class="fpGen"><span>${busy ? 'L\'AI sta scrivendo l\'esito dalle risposte del ' + fmtD(o.done.done_at) + '…' : !last || newer ? `Il cliente ha compilato lo screening il ${fmtD(o.done.done_at)}. L'esito qui sotto è generato dalle risposte: rivedilo, modificalo e invialo.` : `Esito inviato il ${fmtD(last.at)}. Puoi modificarlo e rimandarlo quando vuoi.`}</span>
        <button type="button" class="btn" data-csx="regen" ${busy ? 'disabled' : ''}>${dr ? 'Rigenera con l\'AI' : 'Genera l\'esito'}</button><button type="button" class="btn ghost" data-csx="answers" style="background:transparent;color:#fff;border-color:#fff">Leggi le risposte</button></div>
      <div class="fpG">
        <div class="fpB"><h4>Cronotipo e profilo</h4>${sc.types.map((k, i) => `<span class="fpTag ${i === 0 ? 'k' : ''}">${esc(TL(k))}</span>`).join('')}
          <p class="note" style="margin:8px 0 0">${sc.types.map(k => esc((K().TYPES[k] || {}).d || '')).join(' ')}</p>
          <p class="note" style="margin:6px 0 0">${sc.rmeq ? `rMEQ ${sc.rmeq.score}/25 · ` : ''}${sc.work ? esc(sc.work) + (sc.workStart ? ', inizio alle ' + esc(sc.workStart) : '') + ' · ' : ''}${sc.answered} risposte su ${sc.total} domande.</p></div>
        <div class="fpB"><h4>Orari dichiarati</h4>${orariHtml(sc)}</div>
      </div>
      <div class="fpB" style="margin-top:12px"><h4>Equilibrio del ritmo (partenza)</h4><p class="note" style="margin:0 0 10px">Per ogni area, 100% vuol dire nessuna criticità. Il calcolo usa le risposte; i commenti per area li scrive l'AI e li cambi qui sotto, nell'esito da inviare.</p>${eqHtml(A, sc.balance, sc.energy, false, true)}</div>
      <div class="fpB" style="margin-top:12px" data-noai><h4>Come sta cambiando con i dati misurati</h4>${evoHtml(o.ev, o.tl, false)}<p class="note" style="margin:8px 0 0">Il dettaglio di notti, calendario e allenamenti è nel tab Ritmo circadiano: lo screening ne è la fonte "Questionario".</p></div>
      ${sc.flags.length ? `<div class="fpB" style="margin-top:12px"><h4>Segnali da non ignorare</h4>${sc.flags.map(f => `<div class="fpFlag ${f.lvl === 'medico' ? '' : 'a'}">${esc(f.t)}</div>`).join('')}<p class="note" style="margin:6px 0 0">Lo screening non fa diagnosi: questi punti vanno valutati da un medico prima di intervenire su sonno e integrazione.</p></div>` : ''}
      <details style="margin-top:12px"><summary>Tutte le criticità (0-100)</summary><div class="fpB" style="margin-top:8px">${bars(sc)}</div></details>
      <div class="fpB" style="margin-top:12px"><h4>Esito da inviare al cliente ${busy ? '<span class="fpTag">L\'AI sta scrivendo…</span>' : dr && dr.fonte === 'ai' ? '<span class="fpTag">scritto dall\'AI, modificabile</span>' : dr ? '<span class="fpTag">dalle risposte</span>' : ''}</h4>
        ${busy && !dr ? '<p class="note">Sto scrivendo l\'esito con l\'AI dalle risposte (nome del cliente e dati dei dispositivi non inviati). Circa mezzo minuto…</p>' : `
        ${dr && dr.errore ? `<p class="note">AI non disponibile (${esc(dr.errore)}): esito preparato dalle risposte. Puoi riprovare con "Rigenera con l'AI".</p>` : ''}
        <label class="fpL" for="csT">Titolo</label><input class="fpI" id="csT" data-csf="titolo" value="${esc(D.titolo || '')}" maxlength="120">
        <label class="fpL" for="csX">Sintesi per il cliente</label><textarea id="csX" class="big" data-csf="testo" maxlength="5000">${esc(D.testo || '')}</textarea>
        <label class="fpL">Commento per ogni area</label><div class="fpB" style="padding:10px 12px">${eqRowsEdit(A)}</div>
        <label class="fpL" for="csP">Situazione di partenza (spiegazione tecnica)</label><textarea id="csP" class="big" data-csf="partenza" maxlength="3000">${esc(D.partenza || '')}</textarea>
        <label class="fpL" for="csO">Come imposteremo orari, luce, pasti e allenamento</label><textarea id="csO" class="big" data-csf="operativa" maxlength="4000">${esc(D.operativa || '')}</textarea>
        <label class="fpL" for="csS">Strategie per il cliente (una per riga)</label><textarea id="csS" data-csf="strategie" maxlength="5000">${esc((D.strategie || []).join('\n'))}</textarea>
        <label class="fpL" for="csN">Nota solo per te (il cliente non la vede)</label><textarea id="csN" data-csf="nota_coach" maxlength="2000" style="min-height:60px">${esc(D.nota_coach || '')}</textarea>
        <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14.5px"><input type="checkbox" data-csf="tecnica" ${D.tecnica === false ? '' : 'checked'}> Il cliente vede anche partenza e piano operativo</label>
        <div class="fpRow"><button type="button" class="btn" data-csx="publish">${last ? 'Invia la versione aggiornata' : 'Invia al cliente'}</button><button type="button" class="btn ghost" data-csx="save">Salva bozza</button><button type="button" class="chip" data-csx="base">Riparti dalle risposte</button></div>`}
      </div>
      <div class="fpB" style="margin-top:12px"><h4>Indicazioni per il piano</h4>${sc.hints.map(h => `<div class="fpHint"><b>${esc(h.t)}</b><p>${esc(h.x)}</p>${srcLink(h.src)}</div>`).join('') || '<p class="note">Nessuna indicazione specifica.</p>'}
        <div class="fpRow"><button type="button" class="btn ghost" data-csx="ritmo">Apri il Ritmo circadiano (suggerimenti da applicare ai piani)</button></div></div>
      ${o.sent.length ? `<details ${o.sent.length > 1 ? 'open' : ''}><summary>Versioni inviate (${o.sent.length})</summary><div class="fpHist">${o.sent.map(s => `<div><b>${fmtD(s.at)}</b> · ${esc((s.result && s.result.titolo) || '')}${s.seen_at ? ' · letto il ' + fmtD(s.seen_at) : ''}</div>`).join('')}</div></details>` : ''}
      <div class="fpRow">${o.pending ? '<button type="button" class="btn ghost" data-csx="remind">Ricorda l\'aggiornamento in chat</button>' : '<button type="button" class="btn ghost" data-csx="send">Rimanda lo screening (aggiornamento)</button>'}<button type="button" class="chip" data-csx="sources">Fonti</button></div>
      <div id="csSrc" hidden class="fpB" style="margin-top:10px"><h4>Fonti</h4><p class="note" style="margin:0 0 6px">Le domande sono scritte per l'app sui costrutti di questi questionari e studi (non ne sono la copia: i punteggi non sono confrontabili con le loro norme). Le 5 domande rMEQ hanno il punteggio originale.</p>${Object.values(K().SOURCES).map(s => `<div style="margin:4px 0;font-size:14px"><a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a></div>`).join('')}</div>
    </div>`;
  }
  function draw(b, o) { b.innerHTML = panelHtml(o); b.dataset.cscid = o.cid; }
  async function panel(b, cid) {
    b.innerHTML = '<p class="note">Carico lo screening circadiano…</p>';
    try { const o = await load(cid, true); if (!o) return; const pr = o.done ? ensureAi(o, b, false) : null; draw(b, o); if (pr) pr.catch(() => {}); }
    catch (e) { b.innerHTML = `<p class="note">Non caricato: ${esc(e.message || e)}</p>`; }
  }

  async function sendScreening(cid) {
    const { sb, me } = dc(); const T = K().template();
    const f = await sb.from('forms').select('id,title,kind,intro,questions').eq('pro_id', me.id).eq('kind', T.kind).order('updated_at', { ascending: false }).limit(1).maybeSingle();
    let form = f.data;
    if (!form) { const r = await sb.from('forms').insert({ pro_id: me.id, title: T.title, kind: T.kind, intro: T.intro, questions: T.questions, updated_at: new Date().toISOString() }).select().single(); if (r.error) throw r.error; form = r.data; }
    let qs = form.questions && form.questions.some(q => q && q.id === 'cs_a2') ? form.questions : T.questions;
    const ids = new Set(qs.map(q => q && q.id)), miss = T.questions.filter(q => !ids.has(q.id));
    if (miss.length) { const at = qs.findIndex(q => q && q.id === 'cs_s13'); qs = at >= 0 ? [...qs.slice(0, at), ...miss.filter(q => q.id !== 'cs_s13'), ...qs.slice(at)] : [...qs, ...miss]; await sb.from('forms').update({ questions: qs, updated_at: new Date().toISOString() }).eq('id', form.id); }
    const due = new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10);
    const ins = await sb.from('form_assign').insert({ form_id: form.id, pro_id: me.id, client_id: cid, title: form.title || T.title, kind: T.kind, intro: form.intro || T.intro, questions: qs, due_date: due }).select().single();
    if (ins.error) throw ins.error;
    await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: 'Ti ho mandato lo screening circadiano: lo trovi in Anamnesi e questionari. Un quarto d\'ora, pensa alle ultime 4 settimane. Mi serve per capire il tuo orologio biologico e sistemare orari di sonno, pasti e allenamento.' });
    return ins.data;
  }

  const readForm = b => { const g = k => { const el = b.querySelector(`[data-csf="${k}"]`); return el ? el.value.trim() : ''; }; const aree = {}; b.querySelectorAll('[data-csa]').forEach(t => { aree[t.dataset.csa] = t.value.trim(); }); const tc = b.querySelector('[data-csf="tecnica"]');
    return { titolo: g('titolo'), testo: g('testo'), aree, partenza: g('partenza'), operativa: g('operativa'), strategie: g('strategie').split('\n').map(s => s.trim()).filter(Boolean), nota_coach: g('nota_coach'), tecnica: tc ? tc.checked : true, v: 1 }; };

  async function act(a, b) {
    const cid = b.dataset.cscid; const o = S[cid]; if (!o) return; const { sb, me } = dc();
    if (a === 'send') { await sendScreening(cid); toast('Screening inviato: il cliente lo trova nei questionari'); await load(cid, true); return draw(b, S[cid]); }
    if (a === 'remind') { const r = await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: 'Promemoria: ti aspetta lo screening circadiano in Anamnesi e questionari. Appena lo invii lo analizzo e ti mando il tuo profilo del ritmo sonno-veglia.' }); if (r.error) throw r.error; return toast('Promemoria inviato in chat'); }
    if (a === 'preview') { if (window.XFORMS) XFORMS.fill(Object.assign({ id: 0, status: 'preview', answers: {} }, K().template())); return; }
    if (a === 'answers') { if (window.XFORMS && o.done) XFORMS.fill(Object.assign({}, o.done, { status: 'done' })); return; }
    if (a === 'sources') { const s = b.querySelector('#csSrc'); if (s) s.hidden = !s.hidden; return; }
    if (a === 'ritmo') { const t = document.querySelector('.caSeg [data-t="circ"]'); if (t) t.click(); else toast('Apri il tab Ritmo circadiano della scheda cliente'); return; }
    if (a === 'regen') { const p = ensureAi(o, b, true); draw(b, o); return p; }
    if (a === 'base') { o.row = Object.assign({}, o.row || {}, { draft: baseDraft(o.sc), asg_id: o.done.id }); draw(b, o); return toast('Esito ripreso dalle risposte: salva o invia quando è pronto'); }
    if (a === 'save') { const d = Object.assign({}, (o.row && o.row.draft) || {}, readForm(b)); await saveRow(o, { draft: d }); return toast('Bozza salvata'); }
    if (a === 'publish') {
      const d = Object.assign({}, (o.row && o.row.draft) || {}, readForm(b));
      if (!d.testo) return toast('Scrivi il testo per il cliente prima di inviarlo');
      await saveRow(o, { draft: d });
      const sc = o.sc, aree = {};
      AK().forEach(k => { const x = sc.areas[k]; if (x) aree[k] = { l: x.l, v: x.v, crit: x.crit.map(critL), c: (d.aree || {})[k] || '' }; });
      const m = sc.mctq;
      const result = { titolo: d.titolo || 'Il tuo ritmo circadiano', testo: d.testo, strategie: d.strategie, tipi: sc.types.map(TL), tipo: sc.type, equilibrio: sc.balance, aree, energia: sc.energy, picco: sc.peak,
        orari: m ? { onW: m.onW, wakeW: m.wakeW, onF: m.onF, wakeF: m.wakeF, sdw: m.sdw, sdf: m.sdf, sjl: m.sjl, msfsc: sc.msfsc } : null,
        partenza: d.tecnica === false ? '' : d.partenza || '', operativa: d.tecnica === false ? '' : d.operativa || '', asg_done: o.done.done_at, v: K().VERSION };
      const r = await sb.from('circ_scr_sent').insert({ client_id: cid, pro_id: me.id, asg_id: o.done.id, result, scores: sc }).select().single(); if (r.error) throw r.error;
      o.sent.unshift(r.data);
      await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: o.sent.length > 1 ? 'Ho aggiornato il profilo del tuo ritmo circadiano: lo trovi nel tuo Profilo.' : 'Ho analizzato il tuo screening circadiano: il profilo del tuo ritmo sonno-veglia è pronto nel tuo Profilo. Da lì vedrai anche come cambia con i dati di anello o orologio.' });
      draw(b, o); return toast('Esito inviato al cliente');
    }
  }

  function openCoach(cid, name) {
    document.querySelectorAll('.fpOv.csOv').forEach(x => x.remove());
    const ov = document.createElement('div'); ov.className = 'fpOv csOv';
    ov.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Screening circadiano"><div class="fpOvH"><h2>Screening circadiano${name ? ' · ' + esc(name) : ''}</h2><button type="button" class="chip" data-csclose>Chiudi</button></div><div class="csBody"></div></div>`;
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-csclose]')) ov.remove(); });
    document.body.appendChild(ov);
    panel(ov.querySelector('.csBody'), cid);
    return ov;
  }

  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-csx]'); if (!t) return; const b = t.closest('[data-cscid]'); if (!b) return;
    t.disabled = true;
    try { await act(t.dataset.csx, b); } catch (err) { toast('Non riuscito: ' + (err.message || err)); }
    if (t.isConnected) t.disabled = false;
  });

  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._csxHook) return !!(CP && CP._csxHook);
    if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'circ')) return false; // aspetto che circ.js aggiunga il suo tab
    CP._csxHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'circs')) { const k = CP.tabs.findIndex(t => t[0] === 'circ'); CP.tabs.splice(k >= 0 ? k + 1 : CP.tabs.length, 0, ['circs', 'Screening circadiano']); }
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'circs' ? panel(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }

  /* ======================= CLIENTE ======================= */
  let me0 = null;
  async function loadMe(force) {
    const { sb, me } = dc(); if (!sb || !me) return null;
    if (me0 && !force && Date.now() - me0.at < 30e3) return me0;
    const q = p => p.then(x => x, e => ({ error: e }));
    const [se, as] = await Promise.all([
      q(sb.from('circ_scr_sent').select('id,result,at,seen_at').eq('client_id', me.id).order('at', { ascending: false }).limit(20)),
      q(sb.from('form_assign').select('id,status,created_at,done_at,kind,title,intro,questions,answers,pro_id,due_date').eq('client_id', me.id).eq('kind', K().KIND).order('created_at', { ascending: false }).limit(20))
    ]);
    me0 = { at: Date.now(), sent: se.data || [], A: as.data || [], missing: MISSING(se.error) };
    const done = me0.A.find(a => a.status === 'done');
    if (done) syncQuest(me.id, done, false, null).catch(() => {});
    if (done) { // statistiche dalle risposte anche prima dell'esito del coach; evoluzione coi propri dati
      const since = CC().isoDay(Date.now() - 200 * DAY);
      const [hd, en, cp] = await Promise.all([
        q(sb.from('health_days').select('day,data').eq('client_id', me.id).gte('day', since).order('day', { ascending: false }).limit(220)),
        q(sb.from('circ_entries').select('day,kind,data').eq('client_id', me.id).order('day', { ascending: false }).limit(1000)),
        q(sb.from('circ_profiles').select('cfg').eq('client_id', me.id).maybeSingle())
      ]);
      const C = { H: (hd.data || []).slice().reverse(), E: en.data || [], L: [], cfg: Object.assign({ wdays: [1, 2, 3, 4, 5] }, (cp.data && cp.data.cfg) || {}) };
      me0.sc = K().score(done.answers, done.questions);
      const e = evolution(me0.sc, C, done.done_at); me0.ev = e.ev; me0.tl = e.tl;
    }
    return me0;
  }

  function clientHtml(m) {
    const last = m.sent[0], done = m.A.find(a => a.status === 'done'), todo = m.A.find(a => a.status !== 'done');
    const waiting = done && (!last || new Date(last.at) < new Date(done.done_at || done.created_at));
    let h = '<div class="fpx csx" data-nosearch><h2 style="margin:0 0 6px">Il tuo screening circadiano</h2>';
    if (todo && !waiting) h += `<div class="fpWait" style="margin-bottom:10px">📝 <span>Il tuo coach ti ha mandato lo screening circadiano${todo.status === 'draft' ? ' (l\'hai iniziato: puoi finirlo quando vuoi)' : ''}.</span></div><div class="fpRow" style="margin:0 0 10px"><button type="button" class="btn" data-csc="fill:${todo.id}">${todo.status === 'draft' ? 'Continua lo screening' : 'Compila lo screening'}</button></div>`;
    if (waiting) h += `<div class="fpWait" style="margin-bottom:10px">⏳ <span>Hai inviato lo screening il ${fmtD(done.done_at)}. Qui sotto vedi già le tue statistiche; il profilo scritto dal coach arriva appena lo manda.</span></div>`;
    if (!done && !todo) h += '<p class="note">Non hai ancora compilato lo screening circadiano. Quando il coach te lo manda, qui vedrai statistiche e risultati; dopo la prima compilazione potrai aggiornarlo senza ripartire da vuoto.</p>';
    if (done) { const sc = m.sc || K().score(done.answers, done.questions); const A = {}; AK().forEach(k => { if (sc.areas && sc.areas[k]) A[k] = sc.areas[k]; });
      h += `<div class="fpB" style="margin:10px 0"><h4>Statistiche dello screening compilato il ${fmtD(done.done_at)}</h4>
        ${(sc.types||[]).map((k,i)=>`<span class="fpTag ${i===0?'k':''}">${esc(TL(k))}</span>`).join('')}
        <p class="note">${sc.rmeq ? 'rMEQ ' + sc.rmeq.score + '/25 · ' : ''}${sc.answered} risposte su ${sc.total} domande.</p>${orariHtml(sc)}${eqHtml(A, sc.balance, sc.energy, false)}
        ${m.ev ? `<h4>Come sta cambiando</h4>${evoHtml(m.ev, m.tl, true)}` : ''}
        ${!todo ? '<div class="fpRow"><button type="button" class="btn ghost" data-csc="update">Aggiorna screening</button><span class="note">Parte dalle risposte precedenti: cambia solo ciò che è cambiato. La versione precedente resta nello storico.</span></div>' : ''}
        ${m.A.filter(a=>a.status==='done').length>1 ? `<details><summary>Versioni compilate precedenti (${m.A.filter(a=>a.status==='done').length-1})</summary><div class="fpHist">${m.A.filter(a=>a.status==='done').slice(1).map(a=>`<div><b>${fmtD(a.done_at)}</b> · screening compilato</div>`).join('')}</div></details>` : ''}
      </div>`; }
    if (last) {
      const r = last.result || {}, o = r.orari;
      h += `<p class="note" style="margin:0 0 6px">${m.sent.length > 1 ? 'Aggiornato' : 'Ricevuto'} il ${fmtD(last.at)}</p><h3 style="margin:4px 0">${esc(r.titolo || '')}</h3>
        ${(r.tipi || []).map((t, i) => `<span class="fpTag ${i === 0 ? 'k' : ''}">${esc(t)}</span>`).join('')}
        <div class="fpTxt">${esc(r.testo || '')}</div>
        ${o ? `<div class="csK" style="margin:10px 0"><div><small>Dormi nei giorni di lavoro</small><b>${F(o.onW)}–${F(o.wakeW)}</b></div><div><small>Nei giorni liberi</small><b>${F(o.onF)}–${F(o.wakeF)}</b></div><div><small>Ore di sonno (lavoro / liberi)</small><b>${FD(o.sdw)} / ${FD(o.sdf)}</b></div><div><small>Jet lag sociale</small><b>${FD(o.sjl)}</b></div></div>` : ''}
        ${r.aree && Object.keys(r.aree).length ? `<div class="fpB" style="margin:10px 0"><h4>Il tuo equilibrio di partenza</h4>${eqHtml(r.aree, r.equilibrio, r.energia, false)}</div>` : ''}
        ${m.ev ? `<div class="fpB" style="margin:10px 0" data-noai><h4>Come sta cambiando</h4>${evoHtml(m.ev, m.tl, true)}</div>` : ''}
        ${r.partenza ? `<h4 style="margin:12px 0 4px">Da dove partiamo</h4><div class="fpTxt">${esc(r.partenza)}</div>` : ''}
        ${r.operativa ? `<h4 style="margin:12px 0 4px">Come imposteremo orari, luce, pasti e allenamento</h4><div class="fpTxt">${esc(r.operativa)}</div>` : ''}
        ${(r.strategie || []).length ? `<h4 style="margin:12px 0 4px">Su cosa lavoriamo</h4><ul class="fpS">${r.strategie.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
        ${m.sent.length > 1 ? `<details><summary>Versioni precedenti (${m.sent.length - 1})</summary><div class="fpHist">${m.sent.slice(1).map(s => `<div><b>${fmtD(s.at)}</b> · ${esc((s.result || {}).titolo || '')}</div>`).join('')}</div></details>` : ''}`;
    }
    return h + '</div>';
  }
  async function mountInto(el) {
    if (!el || isPro()) { if (el) el.hidden = true; return; }
    const m = await loadMe(false).catch(() => null); if (!el.isConnected) return;
    if (!m || m.missing) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = clientHtml(m);
    { const l = m.sent[0], td = m.A.find(a => a.status !== 'done'); const x = el.querySelector('.fpx'); if (x && ((l && !l.seen_at) || (td && !m.A.find(a => a.status === 'done' && new Date(a.created_at) > new Date(td.created_at))))) x.setAttribute('data-fold-new', ''); }
    const last = m.sent[0]; if (last && !last.seen_at) { last.seen_at = new Date().toISOString(); dc().sb.from('circ_scr_sent').update({ seen_at: last.seen_at }).eq('id', last.id).then(() => {}, () => {}); }
  }
  // Profilo: card subito dopo il Ritmo circadiano. Progressi: riquadro in fondo.
  function mountProfile() { const box = document.getElementById('pfBox'); if (!box || isPro()) return; const grid = box.querySelector('.grid'); if (!grid) return; let el = document.getElementById('pfCircScrBox'); if (!el) { el = document.createElement('div'); el.id = 'pfCircScrBox'; el.className = 'c s12'; el.hidden = true; const cb = document.getElementById('pfCircBox'); const host = cb && cb.closest('.c'); if (host && host.parentNode === grid) host.after(el); else grid.appendChild(el); } mountInto(el); }
  function mountProgress() { const v = document.getElementById('v-progressi'); if (!v || isPro()) return; let el = document.getElementById('csProgBox'); if (!el) { el = document.createElement('div'); el.id = 'csProgBox'; el.className = 'c s12'; el.hidden = true; el.style.marginTop = '14px'; const grid = v.querySelector('.grid'); (grid || v).appendChild(el); } mountInto(el); }
  const onView = () => { if (isPro() || !dc().me) return; const v = document.querySelector('.view.on'); if (!v) return; if (v.id === 'v-profilo') setTimeout(mountProfile, 300); if (v.id === 'v-progressi') mountProgress(); };
  new MutationObserver(() => { if (isPro()) return; const box = document.getElementById('pfBox'); if (box && box.querySelector('.grid') && !document.getElementById('pfCircScrBox')) mountProfile(); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', () => setTimeout(onView, 60));
  addEventListener('dc-auth', () => { me0 = null; setTimeout(onView, 700); });

  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-csc]'); if (!t) return; const [a, id] = t.dataset.csc.split(':');
    if (a === 'fill') { const m = me0 || await loadMe(true); const asg = m && m.A.find(x => String(x.id) === id); if (asg && window.XFORMS) XFORMS.fill(asg); }
    if (a === 'update') { t.disabled = true; const r = await dc().sb.rpc('ensure_circscr_update'); if (r.error) { t.disabled = false; toast('Aggiornamento non ancora attivo: manca SQL supabase/screening-update-r220.sql (' + r.error.message + ')'); return; } me0 = null; const m = await loadMe(true); const asg = m && m.A.find(x => String(x.id) === String(r.data)); if (asg && window.XFORMS) XFORMS.fill(asg); }
  });

  // dopo l'invio (extra.js): le risposte entrano subito nel Ritmo circadiano e il cliente vede "il coach analizzerà i risultati"
  function afterSubmit(asg) {
    me0 = null;
    const { me } = dc(); if (asg && me) syncQuest(me.id, Object.assign({}, asg, { done_at: asg.done_at || new Date().toISOString() }), false, null).catch(() => {});
    const ov = document.createElement('div'); ov.className = 'fpDone';
    ov.innerHTML = '<div role="dialog" aria-modal="true"><div style="font-size:34px">🌙</div><h3>Grazie, screening inviato</h3><p>Il tuo coach analizzerà i risultati e ti manderà il profilo del tuo ritmo sonno-veglia. Lo troverai nel tuo Profilo, e da lì vedrai come cambia con i dati di anello o orologio.</p><button type="button" class="btn" data-csdone>Ho capito</button></div>';
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-csdone]')) ov.remove(); });
    document.body.appendChild(ov);
    const el = document.getElementById('pfCircScrBox') || document.getElementById('csProgBox'); if (el) mountInto(el);
  }

  /* ======================= AI ======================= */
  // Dave e Genera piani: solo le risposte dello screening e l'esito inviato (mai i valori dei dispositivi)
  async function aiSummary(cid) {
    const { sb } = dc(); if (!sb) return null;
    const [se, as] = await Promise.all([
      sb.from('circ_scr_sent').select('result,at').eq('client_id', cid).order('at', { ascending: false }).limit(1).then(x => x, () => ({})),
      sb.from('form_assign').select('id,questions,answers,done_at').eq('client_id', cid).eq('kind', K().KIND).eq('status', 'done').order('done_at', { ascending: false }).limit(1).then(x => x, () => ({}))
    ]);
    const a = as.data && as.data[0], s = se.data && se.data[0];
    if (!a && !s) return null;
    const out = { nota: 'Screening circadiano del cliente (punto di partenza dichiarato dal cliente): usalo per orari di sonno, pasti, luce, caffeina e allenamento. Le modifiche ai piani passano dal professionista.' };
    if (a) { out.screening_del = String(a.done_at || '').slice(0, 10); out.profilo = K().summary(K().score(a.answers, a.questions)); }
    if (s) out.esito_inviato_al_cliente = { data: String(s.at).slice(0, 10), titolo: s.result.titolo, testo: String(s.result.testo || '').slice(0, 1500), strategie: (s.result.strategie || []).slice(0, 12), equilibrio: s.result.equilibrio };
    return out;
  }
  function ctx() {
    const s = me0 && me0.sent && me0.sent[0]; if (!s) return '';
    const r = s.result || {};
    return `\nRitmo circadiano del cliente (dal suo coach): ${(r.tipi || []).join(', ')}. Strategie concordate: ${(r.strategie || []).slice(0, 6).map(x => String(x).slice(0, 140)).join(' | ')}. Tienine conto nei consigli.`.slice(0, 900);
  }
  addEventListener('dc-auth', () => { setTimeout(() => { if (!isPro() && dc().me) loadMe(true).catch(() => {}); }, 1400); });

  window.CIRCSCR = { panel, openCoach, load, aiSummary, ctx, afterSubmit, isScreening, sendScreening, mountProfile, mountProgress, baseDraft, syncQuest, state: () => ({ S, me0 }) };
})();
