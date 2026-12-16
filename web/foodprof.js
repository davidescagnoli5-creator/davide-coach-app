/* Screening del profilo alimentare (window.FOODPROF). Domande e punteggi in foodprofcore.js.
   Professionista: tab "Profilo alimentare" nella scheda cliente. Invia lo screening (questionario 'profilo_alim'),
     legge punteggi e tipi, riceve l'esito scritto dall'AI (in automatico alla prima apertura), lo modifica e lo invia.
     Da lì genera il piano alimentare su misura (Genera piani con AI) e rimanda lo screening per aggiornarlo.
   Cliente: dopo l'invio vede "il coach analizzerà i risultati"; quando il coach invia l'esito lo trova nel Profilo
     (e in Progressi), con lo storico delle versioni.
   AI: Dave, Genera piani e la chat del cliente ricevono il riassunto del profilo (aiSummary / ctx).
   SQL: supabase/profilo-alimentare.sql (food_profiles, food_prof_sent). */
(() => {
  const K = () => window.FPCORE;
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { if (window.toast) return window.toast(m); const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3600); } else console.log(m); };
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const MISSING = e => e && /does not exist|42P01|schema cache|PGRST205/i.test((e.message || '') + (e.code || ''));
  const S = {}; // stato per cliente (coach)
  const AIRUN = {}; // generazioni AI in corso per cliente

  const css = document.createElement('style');
  css.textContent = `.fpx{display:block}
.fpx .fpH{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px}.fpx .fpH h3{margin:0;flex:1;min-width:200px}
.fpx .fpG{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px}
.fpx .fpB{border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--card,var(--bg));min-width:0}
.fpx .fpB h4{margin:0 0 8px;font-size:15px}
.fpx .fpTag{display:inline-block;font-size:13px;font-weight:600;border-radius:99px;padding:3px 10px;margin:3px 4px 0 0;background:var(--ice,#e7f1fd);color:var(--blu2,#0b4fb0)}
.fpx .fpTag.k{background:var(--blk,#0b0d12);color:#fff}
.fpx .fpBar{display:grid;grid-template-columns:minmax(120px,1fr) 2fr 34px;gap:8px;align-items:center;font-size:13.5px;margin:5px 0}
.fpx .fpBar i{display:block;height:8px;border-radius:9px;background:var(--line);overflow:hidden}.fpx .fpBar i b{display:block;height:100%;background:var(--blu)}
.fpx .fpBar span:last-child{text-align:right;font-variant-numeric:tabular-nums;opacity:.8}
.fpx .fpFlag{border-radius:12px;padding:9px 12px;margin:6px 0;font-size:14px;background:#fde5e5;color:var(--tx-err,#9b1c1c)}
.fpx .fpFlag.a{background:#fff1dc;color:var(--tx-warn,#8a5200)}
.fpx .fpHint{border:1px solid var(--line);border-radius:12px;padding:9px 12px;margin:6px 0;background:var(--bg)}.fpx .fpHint b{display:block;font-size:14.5px}.fpx .fpHint p{margin:3px 0 0;font-size:14px}
.fpx .fpHint a{font-size:12.5px}
.fpx label.fpL{display:block;margin:10px 0 4px;font-size:14px;font-weight:600}
.fpx input.fpI,.fpx textarea{width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;font-size:16px;background:var(--bg);color:inherit}
.fpx textarea{min-height:90px;resize:vertical}.fpx textarea.big{min-height:170px}
.fpx .fpRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.fpx .fpRow .btn{min-height:40px}
.fpx details{margin-top:12px}.fpx details summary{cursor:pointer;font-weight:600}
.fpx .fpHist div{padding:6px 0;border-top:1px solid var(--line);font-size:14px}
.fpx .fpWait{display:flex;gap:10px;align-items:center;border-radius:14px;padding:12px 14px;background:var(--ice,#e7f1fd)}
.fpx .fpTxt{white-space:pre-wrap;line-height:1.5;margin:6px 0}
.fpx ul.fpS{margin:6px 0 0;padding-left:20px}.fpx ul.fpS li{margin:4px 0}
.fpDone{position:fixed;inset:0;z-index:2100;background:rgba(8,14,24,.45);display:flex;align-items:center;justify-content:center;padding:20px}
.fpDone>div{background:var(--card,#fff);color:var(--ink);border-radius:18px;max-width:460px;width:100%;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.3);text-align:center}
.fpDone h3{margin:6px 0 8px}.fpDone p{margin:0 0 14px;line-height:1.5}
.fpx .fpEq{display:grid;grid-template-columns:minmax(220px,300px) 1fr;gap:14px;align-items:start}
@media (max-width:760px){.fpx .fpEq{grid-template-columns:1fr}}
.fpx .fpRing{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.fpx .fpRing svg{width:100%;max-width:260px;height:auto}
.fpx .fpAr{border-top:1px solid var(--line);padding:8px 0}.fpx .fpAr:first-child{border-top:0;padding-top:0}
.fpx .fpAr .t{display:flex;justify-content:space-between;gap:8px;font-weight:600;font-size:14.5px}
.fpx .fpAr .t span:last-child{font-variant-numeric:tabular-nums}
.fpx .fpAr i{display:block;height:9px;border-radius:9px;background:var(--line);overflow:hidden;margin:5px 0}.fpx .fpAr i b{display:block;height:100%}
.fpx .fpAr small{display:block;opacity:.75;font-size:12.5px}
.fpx .fpAr p{margin:4px 0 0;font-size:14px;line-height:1.45}
.fpx .fpAr textarea{min-height:58px;margin-top:6px;font-size:15px}
.fpx .fpDist{display:flex;height:22px;border-radius:11px;overflow:hidden;margin:8px 0}.fpx .fpDist b{display:block;height:100%}
.fpx .fpLeg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13.5px}.fpx .fpLeg span{display:inline-flex;align-items:center;gap:6px}.fpx .fpLeg i{width:11px;height:11px;border-radius:3px;display:inline-block}
.fpx .fpSec{margin-top:12px}.fpx .fpSec h4{margin:0 0 6px}
.fpx .fpGen{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-radius:14px;padding:12px 14px;background:var(--blk,#0b0d12);color:#fff;margin:0 0 12px}
.fpx .fpGen span{flex:1;min-width:200px}.fpx .fpGen .btn{background:#fff;color:#0b0d12}
.fpOv{position:fixed;inset:0;z-index:58;background:rgba(8,14,24,.45);display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:24px 12px}
.fpOv>div{background:var(--card,#fff);color:var(--ink);border-radius:18px;width:100%;max-width:1100px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.3);position:relative}
.fpOv .fpx .fpH h3{display:none}.fpOv .fpOvH{display:flex;align-items:center;gap:10px;margin:0 0 10px}.fpOv .fpOvH h2{margin:0;flex:1;font-size:19px}
@media (max-width:600px){.fpOv{padding:0}.fpOv>div{border-radius:0;min-height:100%;padding:14px 12px calc(14px + var(--sab,0px))}}`;
  document.head.appendChild(css);

  const TL = k => (K().TYPES[k] || {}).l || k;
  const srcLink = id => { const s = id && K().SOURCES[id]; return s ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">Fonte: ${esc(s.t)}</a>` : ''; };
  const isScreening = a => a && (a.kind === K().KIND || (Array.isArray(a.questions) && a.questions.some(q => q && q.id === 'fp_t1')));

  /* ======================= PROFESSIONISTA ======================= */
  async function load(cid, force) {
    if (S[cid] && !force && Date.now() - S[cid].at < 30e3) return S[cid];
    const { sb } = dc(); if (!sb) return null;
    const q = p => p.then(x => x, e => ({ error: e }));
    const [as, pr, se] = await Promise.all([
      q(sb.from('form_assign').select('id,form_id,title,kind,questions,answers,status,created_at,done_at,seen_at').eq('client_id', cid).eq('kind', K().KIND).order('created_at', { ascending: false }).limit(20)),
      q(sb.from('food_profiles').select('*').eq('client_id', cid).maybeSingle()),
      q(sb.from('food_prof_sent').select('id,result,scores,asg_id,at,seen_at').eq('client_id', cid).order('at', { ascending: false }).limit(30))
    ]);
    const o = S[cid] = { at: Date.now(), cid, A: as.data || [], row: pr.data || null, sent: se.data || [], missing: MISSING(pr.error) || MISSING(se.error) };
    o.done = o.A.find(a => a.status === 'done') || null;
    o.pending = o.A.find(a => a.status !== 'done' && (!o.done || a.created_at > o.done.created_at)) || null;
    o.sc = o.done ? K().score(o.done.answers, o.done.questions) : null;
    return o;
  }

  function bars(sc) {
    const D = K().DIMS;
    return Object.keys(D).filter(k => sc.dims[k] != null).map(k => `<div class="fpBar" title="${esc(D[k].d)}"><span>${esc(D[k].l)}</span><i><b style="width:${sc.dims[k]}%"></b></i><span>${sc.dims[k]}</span></div>`).join('');
  }
  function texBars(sc) {
    const order = Object.entries(sc.texg).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
    return order.map(([g, v]) => `<div class="fpBar"><span>${esc(K().TEXL[g])}</span><i><b style="width:${v}%"></b></i><span>${v}</span></div>`).join('');
  }
  const mouthTxt = sc => { const m = sc.mouth && K().MOUTH.find(x => x[0] === sc.mouth); return m ? `<p style="margin:8px 0 0"><b>${esc(m[1])}</b>: ${esc(m[2])}.</p>` : ''; };

  /* equilibrio per area, radar e distribuzione dei motori (coach e cliente) */
  const AK = ['psico', 'fisio', 'pratica', 'sensoriale', 'organizzazione', 'storia'];
  const DCOL = { fame: '#0b6fd8', pienezza: '#6aa9ee', gusto: '#0b0d12', emozioni: '#c2410c', stimoli: '#8b5cf6', regole: '#64748b' };
  const aCol = v => v == null ? '#b8c2cf' : v >= 70 ? '#15803d' : v >= 50 ? '#b7791f' : '#c62828';
  const critL = c => (K().DIMS[c] || {}).l || (K().CRITL || {})[c] || c;
  function radar(A) {
    const W = 260, C = 130, R = 92, n = AK.length, pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
    const grid = [25, 50, 75, 100].map(g => `<polygon points="${AK.map((k, i) => pt(i, R * g / 100).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-opacity=".14"/>`).join('');
    const ax = AK.map((k, i) => { const [x, y] = pt(i, R); return `<line x1="${C}" y1="${C}" x2="${x}" y2="${y}" stroke="currentColor" stroke-opacity=".14"/>`; }).join('');
    const poly = AK.map((k, i) => pt(i, R * ((A[k] && A[k].v) || 0) / 100).join(',')).join(' ');
    const lab = AK.map((k, i) => { const [x, y] = pt(i, R + 22); const a = A[k] || {}; const l = ({ psico: 'Psiche', fisio: 'Fame', pratica: 'A tavola', sensoriale: 'Gusto', organizzazione: 'Ritmo', storia: 'Storia' })[k] || k; return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="11.5" fill="currentColor">${esc(l)} ${a.v == null ? '–' : a.v + '%'}</text>`; }).join('');
    return `<svg viewBox="-20 0 ${W + 40} ${W}" role="img" aria-label="Equilibrio per area">${grid}${ax}<polygon points="${poly}" fill="#0b6fd8" fill-opacity=".22" stroke="#0b6fd8" stroke-width="2"/>${lab}</svg>`;
  }
  // A = {k:{l,v,crit,c}}; ed = commenti modificabili (coach)
  function eqHtml(A, bal, drv, ed, missBtn) {
    const ring = `<div class="fpRing"><div style="font-size:34px;font-weight:800;color:${aCol(bal)}">${bal == null ? '–' : bal + '%'}</div><div class="note" style="margin-top:-4px">equilibrio complessivo</div>${radar(A)}</div>`;
    const rows = AK.filter(k => A[k]).map(k => { const a = A[k];
      return `<div class="fpAr"><div class="t"><span>${esc(a.l)}</span><span style="color:${aCol(a.v)}">${a.v == null ? 'nessun dato' : a.v + '%'}</span></div><i><b style="width:${a.v || 0}%;background:${aCol(a.v)}"></b></i>
        ${a.crit && a.crit.length ? `<small>Da lavorare: ${esc(a.crit.map(critL).join(', ').toLowerCase())}</small>` : a.v != null ? '<small>Nessuna criticità rilevante</small>' : `<small>Mancano le risposte di quest'area${missBtn ? ': rimanda lo screening aggiornato' : ''}</small>`}
        ${ed ? `<textarea data-fpa="${k}" maxlength="800" aria-label="Commento ${esc(a.l)}" placeholder="Commento per il cliente">${esc(a.c || '')}</textarea>` : a.c ? `<p>${esc(a.c)}</p>` : ''}</div>`; }).join('');
    const dk = Object.keys(drv || {}).filter(k => drv[k] > 0).sort((x, y) => drv[y] - drv[x]);
    const DL = K().DRIVERS || {};
    const dist = dk.length ? `<div class="fpSec"><h4>Cosa ti spinge a mangiare</h4><div class="fpDist">${dk.map(k => `<b style="width:${drv[k]}%;background:${DCOL[k] || '#999'}" title="${esc(DL[k] || k)} ${drv[k]}%"></b>`).join('')}</div><div class="fpLeg">${dk.map(k => `<span><i style="background:${DCOL[k] || '#999'}"></i>${esc(DL[k] || k)} <b>${drv[k]}%</b></span>`).join('')}</div></div>` : '';
    return `<div class="fpEq">${ring}<div>${rows}</div></div>${dist}`;
  }
  const eqRowsEdit = A => AK.filter(k => A[k]).map(k => `<div class="fpAr"><div class="t"><span>${esc(A[k].l)}</span><span style="color:${aCol(A[k].v)}">${A[k].v == null ? 'nessun dato' : A[k].v + '%'}</span></div><textarea data-fpa="${k}" maxlength="800" aria-label="Commento ${esc(A[k].l)}">${esc(A[k].c || '')}</textarea></div>`).join('');
  // esito base calcolato dai punteggi: c'è sempre, anche senza AI
  function baseDraft(sc) {
    const t = sc.types.map(TL);
    const lines = sc.types.map(k => `${TL(k)}: ${(K().TYPES[k] || {}).d || ''}`);
    const tx = sc.texTop.length ? `Le consistenze che ti piacciono di più: ${sc.texTop.map(g => K().TEXL[g].toLowerCase()).join(', ')}.` : '';
    const A = sc.areas || {}, aree = {};
    AK.forEach(k => { const a = A[k]; if (!a) return; aree[k] = a.v == null ? 'Su quest\'area non ho ancora risposte: te le chiederò con il prossimo aggiornamento.' : a.crit.length ? `Equilibrio al ${a.v}%. Il punto da lavorare: ${a.crit.map(critL).join(', ').toLowerCase()}.` : `Equilibrio al ${a.v}%: qui sei messo bene.`; });
    const DL = K().DRIVERS || {}, dr = Object.entries(sc.drivers || {}).sort((x, y) => y[1] - x[1]);
    const low = AK.filter(k => A[k] && A[k].v != null).sort((x, y) => A[x].v - A[y].v).slice(0, 2).map(k => A[k].l.toLowerCase() + ' (' + A[k].v + '%)');
    const partenza = [sc.balance != null ? `Equilibrio complessivo ${sc.balance}%.` : '', dr.length ? `Motori principali: ${dr.slice(0, 3).map(([k, v]) => DL[k].toLowerCase() + ' ' + v + '%').join(', ')}.` : '', low.length ? `Aree più basse: ${low.join(' e ')}.` : '', t.length ? `Tipi prevalenti: ${t.join(', ').toLowerCase()}.` : ''].filter(Boolean).join(' ');
    const operativa = sc.hints.slice(0, 6).map(h => `${h.t}: ${h.x}`).join('\n');
    return { titolo: t.length ? t.slice(0, 2).join(' · ') : 'Il tuo profilo alimentare', testo: [lines.join('\n'), tx].filter(Boolean).join('\n\n'), aree, partenza, operativa, strategie: sc.hints.map(h => `${h.t}: ${h.x}`), nota_coach: '', fonte: 'punteggi', v: 2 };
  }

  async function aiDraft(o) {
    const { sb } = dc(); const { data } = await sb.auth.getSession();
    const ctl = new AbortController(), wd = setTimeout(() => ctl.abort(), 110000);
    try {
      const r = await fetch('/api/coach', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ mode: 'foodprof', client_id: o.cid, profile: K().summary(o.sc) }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'errore ' + r.status);
      return { titolo: String(j.titolo || ''), testo: String(j.testo || ''), aree: j.aree && typeof j.aree === 'object' ? j.aree : {}, partenza: String(j.partenza || ''), operativa: String(j.operativa || ''), strategie: Array.isArray(j.strategie) ? j.strategie.map(String) : [], nota_coach: String(j.nota_coach || ''), fonte: 'ai', model: j.model || '', v: 2 };
    } catch (e) { if (e.name === 'AbortError') throw new Error('l\'AI non ha risposto in 110 secondi'); throw e; } finally { clearTimeout(wd); }
  }

  async function saveRow(o, patch) {
    const { sb, me } = dc();
    const row = Object.assign({ client_id: o.cid, pro_id: me.id, asg_id: o.done && o.done.id, scores: o.sc || {}, ai: (o.row && o.row.ai) || {}, draft: (o.row && o.row.draft) || {} }, patch, { updated_at: new Date().toISOString(), updated_by: me.id });
    const r = await sb.from('food_profiles').upsert(row, { onConflict: 'client_id' }).select().maybeSingle();
    if (r.error) throw r.error; o.row = r.data || row; return o.row;
  }

  // prima apertura dopo un questionario nuovo: punteggi salvati e bozza AI in automatico
  async function ensureAi(o, b, force) {
    if (!o.done || o.missing) return;
    const fresh = o.row && o.row.asg_id === o.done.id && o.row.ai && o.row.ai.testo && (o.row.ai.v || 1) >= 2;
    if (fresh && !force) return;
    if (AIRUN[o.cid]) return AIRUN[o.cid];
    AIRUN[o.cid] = (async () => {
      let ai, err = '';
      try { ai = await aiDraft(o); } catch (e) { err = String(e.message || e); ai = Object.assign(baseDraft(o.sc), { errore: err }); }
      const keepDraft = o.row && o.row.asg_id === o.done.id && o.row.draft && o.row.draft.testo && (o.row.draft.v || 1) >= 2 && !force ? o.row.draft : ai;
      try { await saveRow(o, { asg_id: o.done.id, scores: o.sc, ai, draft: keepDraft }); } catch (e) { if (!o.row) o.row = { ai, draft: keepDraft, asg_id: o.done.id }; err = err || ('non salvato: ' + (e.message || e)); }
      if (err) toast('Esito AI non disponibile (' + err + '): ti ho preparato quello calcolato dai punteggi');
    })().finally(() => { delete AIRUN[o.cid]; });
    await AIRUN[o.cid];
    if (b && b.isConnected) draw(b, o);
  }

  function panelHtml(o) {
    if (o.missing) return `<div class="fpx" data-nosearch><h3>Profilo alimentare</h3><p class="note">Manca l'aggiornamento del database (file supabase-step45-profilo-alimentare.sql). Lo screening si può già inviare e compilare; l'esito da inviare al cliente si attiva dopo l'aggiornamento.</p><div class="fpRow"><button type="button" class="btn" data-fpx="send">${o.A.length ? 'Rimanda lo screening' : 'Invia lo screening al cliente'}</button></div></div>`;
    const last = o.sent[0];
    const head = `<div class="fpH"><h3>Profilo alimentare</h3>${last ? `<span class="fpTag">Inviato al cliente il ${fmtD(last.at)}${last.seen_at ? ' · letto' : ''}</span>` : ''}</div>`;
    if (!o.done) {
      return `<div class="fpx" data-nosearch>${head}
        <div class="fpB"><p style="margin:0 0 8px">Uno screening di 66 domande in 9 sezioni: come mangia (posate, mani, bocconi, velocità, distrazioni), consistenze preferite (croccante, morbido, asciutto e pastoso…), cosa cerca nel cibo (pienezza o gusto), fame e sazietà, emozioni e controllo, voglie, ritmo dei pasti, storia con le diete e vissuto. Le domande delicate si aprono solo se servono.</p>
        <p class="note" style="margin:0">Quando il cliente lo invia: equilibrio in percentuale su 6 aree, cosa lo spinge a mangiare, punteggi su 18 dimensioni, tipi alimentari, consistenze, segnali da valutare col medico e un esito scritto dall'AI che modifichi e invii tu. Il cliente intanto vede "il coach analizzerà i risultati".</p>
        ${o.pending ? `<div class="fpWait" style="margin-top:10px">⏳ <span>Inviato il ${fmtD(o.pending.created_at)}: ${o.pending.status === 'draft' ? 'il cliente l\'ha iniziato e salvato' : 'in attesa che il cliente lo compili'}.</span></div>` : ''}
        <div class="fpRow">${o.pending ? '<button type="button" class="btn ghost" data-fpx="remind">Ricordaglielo in chat</button>' : '<button type="button" class="btn" data-fpx="send">Invia lo screening al cliente</button>'}<button type="button" class="chip" data-fpx="preview">Anteprima delle domande</button></div></div></div>`;
    }
    const sc = o.sc, row = o.row || {}, dr = (row.asg_id === o.done.id && row.draft && (row.draft.testo || row.draft.titolo) && (row.draft.v || 1) >= 2) ? row.draft : null;
    const busy = !!AIRUN[o.cid];
    const newer = last && o.done.done_at && last.asg_id !== o.done.id;
    const A = {}; AK.forEach(k => { const a = (sc.areas || {})[k]; if (a) A[k] = Object.assign({}, a, { c: dr && dr.aree ? dr.aree[k] || '' : '' }); });
    const oldQs = !(o.done.questions || []).some(q => q && q.id === 'fp_h1');
    const D = dr || {};
    return `<div class="fpx" data-nosearch>${head}
      ${o.pending ? `<div class="fpWait" style="margin-bottom:10px">⏳ <span>Aggiornamento inviato il ${fmtD(o.pending.created_at)}: in attesa delle nuove risposte. Qui sotto il profilo dello screening del ${fmtD(o.done.done_at)}.</span></div>` : ''}
      <div class="fpGen"><span>${busy ? 'L\'AI sta generando il profilo alimentare dalle risposte del ' + fmtD(o.done.done_at) + '…' : !last || newer ? `Il cliente ha compilato lo screening il ${fmtD(o.done.done_at)}. Il profilo qui sotto è generato dalle risposte: rivedilo, modificalo e invialo.` : `Profilo inviato il ${fmtD(last.at)}. Puoi modificarlo e rimandarlo quando vuoi.`}</span>
        <button type="button" class="btn" data-fpx="regen" ${busy ? 'disabled' : ''}>${dr ? 'Rigenera il profilo con l\'AI' : 'Genera il profilo alimentare'}</button><button type="button" class="btn ghost" data-fpx="answers" style="background:transparent;color:#fff;border-color:#fff">Leggi le risposte</button></div>
      <div class="fpB"><h4>Equilibrio del profilo alimentare</h4><p class="note" style="margin:0 0 10px">Per ogni area, 100% vuol dire nessuna criticità. Il calcolo usa le risposte; i commenti per area li scrive l'AI e li puoi cambiare qui sotto, nel profilo da inviare.</p>
        ${eqHtml(A, sc.balance, sc.drivers, false, oldQs)}
        ${oldQs ? '<p class="note" style="margin:10px 0 0">Questo screening è della prima versione, senza le domande su storia, diete passate e vissuto. Con "Rimanda lo screening" il cliente riceve la versione completa.</p>' : ''}</div>
      <div class="fpG" style="margin-top:12px">
        <div class="fpB"><h4>Tipi alimentari</h4>${sc.types.map((k, i) => `<span class="fpTag ${i === 0 ? 'k' : ''}">${esc(TL(k))}</span>`).join('')}
          <p class="note" style="margin:8px 0 0">${sc.types.map(k => esc((K().TYPES[k] || {}).d || '')).join(' ')}</p>
          <p class="note" style="margin:6px 0 0">${sc.answered} risposte su ${sc.total} domande (le condizionali si aprono solo se servono).</p></div>
        <div class="fpB"><h4>Consistenze</h4>${texBars(sc) || '<p class="note">Nessuna risposta sulle consistenze.</p>'}${mouthTxt(sc)}
          ${sc.dryIssue >= 1 ? `<p class="note" style="margin:6px 0 0">I cibi asciutti gli restano in gola ${sc.dryIssue === 2 ? 'spesso' : 'a volte'}.</p>` : ''}
          ${sc.ranks.length ? `<p class="note" style="margin:6px 0 0">Sapori cercati: ${esc(sc.ranks.slice(0, 3).join(', '))}.</p>` : ''}</div>
      </div>
      <details style="margin-top:12px"><summary>Tutte le dimensioni (0-100)</summary><div class="fpB" style="margin-top:8px">${bars(sc)}</div></details>
      ${sc.flags.length ? `<div class="fpB" style="margin-top:12px"><h4>Segnali da non ignorare</h4>${sc.flags.map(f => `<div class="fpFlag ${f.lvl === 'medico' ? '' : 'a'}">${esc(f.t)}</div>`).join('')}<p class="note" style="margin:6px 0 0">Lo screening non fa diagnosi: questi punti vanno valutati da un medico o da uno psicologo prima di stringere il piano.</p></div>` : ''}
      <div class="fpB" style="margin-top:12px"><h4>Profilo da inviare al cliente ${busy ? '<span class="fpTag">L\'AI sta scrivendo…</span>' : dr && dr.fonte === 'ai' ? '<span class="fpTag">scritto dall\'AI, modificabile</span>' : dr ? '<span class="fpTag">dai punteggi</span>' : ''}</h4>
        ${busy && !dr ? '<p class="note">Sto scrivendo il profilo con l\'AI dai punteggi e dalle risposte (nome del cliente non inviato). Ci vuole circa mezzo minuto…</p>' : `
        ${dr && dr.errore ? `<p class="note">AI non disponibile (${esc(dr.errore)}): profilo preparato dai punteggi. Puoi riprovare con "Rigenera il profilo con l'AI".</p>` : ''}
        <label class="fpL" for="fpT">Titolo</label><input class="fpI" id="fpT" data-fpf="titolo" value="${esc(D.titolo || '')}" maxlength="120">
        <label class="fpL" for="fpX">Sintesi per il cliente</label><textarea id="fpX" class="big" data-fpf="testo" maxlength="5000">${esc(D.testo || '')}</textarea>
        <label class="fpL">Commento per ogni area</label><div class="fpB" style="padding:10px 12px">${eqRowsEdit(A)}</div>
        <label class="fpL" for="fpP">Situazione di partenza (spiegazione tecnica)</label><textarea id="fpP" class="big" data-fpf="partenza" maxlength="3000">${esc(D.partenza || '')}</textarea>
        <label class="fpL" for="fpO">Modalità operativa per impostare il piano</label><textarea id="fpO" class="big" data-fpf="operativa" maxlength="4000">${esc(D.operativa || '')}</textarea>
        <label class="fpL" for="fpS">Strategie per il cliente (una per riga)</label><textarea id="fpS" data-fpf="strategie" maxlength="5000">${esc((D.strategie || []).join('\n'))}</textarea>
        <label class="fpL" for="fpN">Nota solo per te (il cliente non la vede)</label><textarea id="fpN" data-fpf="nota_coach" maxlength="2000" style="min-height:60px">${esc(D.nota_coach || '')}</textarea>
        <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14.5px"><input type="checkbox" data-fpf="tecnica" ${D.tecnica === false ? '' : 'checked'}> Il cliente vede anche partenza e modalità operativa</label>
        <div class="fpRow"><button type="button" class="btn" data-fpx="publish">${last ? 'Invia la versione aggiornata' : 'Invia al cliente'}</button><button type="button" class="btn ghost" data-fpx="save">Salva bozza</button><button type="button" class="chip" data-fpx="base">Riparti dai punteggi</button></div>`}
      </div>
      <div class="fpB" style="margin-top:12px"><h4>Indicazioni per il piano</h4>${sc.hints.map(h => `<div class="fpHint"><b>${esc(h.t)}</b><p>${esc(h.x)}</p>${srcLink(h.src)}</div>`).join('') || '<p class="note">Nessuna indicazione specifica: profilo equilibrato.</p>'}
        <div class="fpRow"><button type="button" class="btn" data-fpx="plan">Genera il piano alimentare da questo profilo</button><button type="button" class="chip" data-fpx="planedit">Modifica prima la richiesta</button></div><p class="note" data-fpplanst aria-live="polite" hidden></p></div>
      <details><summary>Risposte del cliente</summary><div class="fpRow"><button type="button" class="chip" data-fpx="answers">Apri le risposte complete</button></div></details>
      ${o.sent.length ? `<details ${o.sent.length > 1 ? 'open' : ''}><summary>Versioni inviate (${o.sent.length})</summary><div class="fpHist">${o.sent.map(s => `<div><b>${fmtD(s.at)}</b> · ${esc((s.result && s.result.titolo) || '')}${s.seen_at ? ' · letto il ' + fmtD(s.seen_at) : ''}</div>`).join('')}</div></details>` : ''}
      <div class="fpRow">${o.pending ? '<button type="button" class="btn ghost" data-fpx="remind">Ricorda l\'aggiornamento in chat</button>' : '<button type="button" class="btn ghost" data-fpx="send">Rimanda lo screening (aggiornamento)</button>'}<button type="button" class="chip" data-fpx="sources">Fonti</button></div>
      <div id="fpSrc" hidden class="fpB" style="margin-top:10px"><h4>Fonti dei costrutti</h4><p class="note" style="margin:0 0 6px">Le domande sono scritte per l'app sui costrutti di questi studi e questionari validati (non ne sono la copia, quindi i punteggi non sono confrontabili con le loro norme).</p>${Object.values(K().SOURCES).map(s => `<div style="margin:4px 0;font-size:14px"><a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a></div>`).join('')}</div>
    </div>`;
  }

  function draw(b, o) { b.innerHTML = panelHtml(o); b.dataset.fpcid = o.cid; }

  async function panel(b, cid) {
    b.innerHTML = '<p class="note">Carico il profilo alimentare…</p>';
    try { const o = await load(cid, true); if (!o) return; const pr = o.done ? ensureAi(o, b, false) : null; draw(b, o); if (pr) pr.catch(() => {}); }
    catch (e) { b.innerHTML = `<p class="note">Non caricato: ${esc(e.message || e)}</p>`; }
  }

  // modello nella libreria del coach (lo crea la prima volta), poi assegnazione al cliente
  async function sendScreening(cid) {
    const { sb, me } = dc(); const T = K().template();
    let f = await sb.from('forms').select('id,title,kind,intro,questions').eq('pro_id', me.id).eq('kind', T.kind).order('updated_at', { ascending: false }).limit(1).maybeSingle();
    let form = f.data;
    if (!form) { const r = await sb.from('forms').insert({ pro_id: me.id, title: T.title, kind: T.kind, intro: T.intro, questions: T.questions, updated_at: new Date().toISOString() }).select().single(); if (r.error) throw r.error; form = r.data; }
    let qs = (form.questions && form.questions.some(q => q && q.id === 'fp_t1')) ? form.questions : T.questions;
    const ids = new Set(qs.map(q => q && q.id)), miss = T.questions.filter(q => !ids.has(q.id));
    if (miss.length) { // modello della versione precedente: aggiungo le domande nuove prima di "Per finire"
      const at = qs.findIndex(q => q && q.id === 'fp_s8'); qs = at >= 0 ? [...qs.slice(0, at), ...miss.filter(q => q.id !== 'fp_s8'), ...qs.slice(at)] : [...qs, ...miss];
      await sb.from('forms').update({ questions: qs, updated_at: new Date().toISOString() }).eq('id', form.id);
    }
    const due = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    const ins = await sb.from('form_assign').insert({ form_id: form.id, pro_id: me.id, client_id: cid, title: form.title || T.title, kind: T.kind, intro: form.intro || T.intro, questions: qs, due_date: due }).select().single();
    if (ins.error) throw ins.error;
    await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: 'Ti ho mandato lo screening del profilo alimentare: lo trovi in Anamnesi e questionari. Una ventina di minuti, rispondi di getto. Mi serve per capire come mangi e costruire il piano su misura per te.' });
    return ins.data;
  }

  const readForm = b => { const g = k => { const el = b.querySelector(`[data-fpf="${k}"]`); return el ? el.value.trim() : ''; }; const aree = {}; b.querySelectorAll('[data-fpa]').forEach(t => { aree[t.dataset.fpa] = t.value.trim(); }); const tc = b.querySelector('[data-fpf="tecnica"]');
    return { titolo: g('titolo'), testo: g('testo'), aree, partenza: g('partenza'), operativa: g('operativa'), strategie: g('strategie').split('\n').map(s => s.trim()).filter(Boolean), nota_coach: g('nota_coach'), tecnica: tc ? tc.checked : true, v: 2 }; };

  async function act(a, b) {
    const cid = b.dataset.fpcid; const o = S[cid]; if (!o) return; const { sb, me } = dc();
    if (a === 'send') { await sendScreening(cid); toast('Screening inviato: il cliente lo trova nei questionari'); await load(cid, true); return draw(b, S[cid]); }
    if (a === 'remind') { const r = await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: 'Promemoria: ti aspetta lo screening del profilo alimentare in Anamnesi e questionari. Appena lo invii lo analizzo e ti mando il tuo profilo.' }); if (r.error) throw r.error; return toast('Promemoria inviato in chat'); }
    if (a === 'preview') { if (window.XFORMS) XFORMS.fill(Object.assign({ id: 0, status: 'preview', answers: {} }, K().template())); return; }
    if (a === 'answers') { if (window.XFORMS && o.done) XFORMS.fill(Object.assign({}, o.done, { status: 'done' })); return; }
    if (a === 'sources') { const s = b.querySelector('#fpSrc'); if (s) s.hidden = !s.hidden; return; }
    if (a === 'regen') { const p = ensureAi(o, b, true); draw(b, o); return p; }
    if (a === 'base') { o.row = Object.assign({}, o.row || {}, { draft: baseDraft(o.sc), asg_id: o.done.id }); draw(b, o); return toast('Esito ripreso dai punteggi: salva o invia quando è pronto'); }
    if (a === 'save') { const d = Object.assign({}, (o.row && o.row.draft) || {}, readForm(b)); await saveRow(o, { draft: d }); return toast('Bozza salvata'); }
    if (a === 'publish') {
      const d = Object.assign({}, (o.row && o.row.draft) || {}, readForm(b));
      if (!d.testo) return toast('Scrivi il testo per il cliente prima di inviarlo');
      await saveRow(o, { draft: d });
      const sc = o.sc, DL = K().DRIVERS || {}, aree = {};
      AK.forEach(k => { const a = (sc.areas || {})[k]; if (a) aree[k] = { l: a.l, v: a.v, crit: (a.crit || []).map(critL), c: (d.aree || {})[k] || '' }; });
      const result = { titolo: d.titolo || 'Il tuo profilo alimentare', testo: d.testo, strategie: d.strategie, tipi: sc.types.map(TL), consistenze: sc.texTop.map(g => K().TEXL[g]), bocca: sc.mouth ? (K().MOUTH.find(m => m[0] === sc.mouth) || [])[1] : null,
        equilibrio: sc.balance, aree, motori: sc.drivers || {}, motoriL: Object.fromEntries(Object.keys(sc.drivers || {}).map(k => [k, DL[k]])), partenza: d.tecnica === false ? '' : d.partenza || '', operativa: d.tecnica === false ? '' : d.operativa || '', v: K().VERSION };
      const r = await sb.from('food_prof_sent').insert({ client_id: cid, pro_id: me.id, asg_id: o.done.id, result, scores: sc }).select().single(); if (r.error) throw r.error;
      o.sent.unshift(r.data);
      await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: o.sent.length > 1 ? 'Ho aggiornato il tuo profilo alimentare: lo trovi nel tuo Profilo.' : 'Ho analizzato il tuo screening: il tuo profilo alimentare è pronto e lo trovi nel tuo Profilo. Da qui costruiamo il piano su misura.' });
      draw(b, o); return toast('Esito inviato al cliente');
    }
    if (a === 'plan' || a === 'planedit') {
      const sm = K().summary(o.sc);
      const req = 'Piano alimentare su misura per il profilo alimentare del cliente (screening): ' + [sm.tipi.length ? 'tipi ' + sm.tipi.join(', ') : '', sm.consistenze_preferite.length ? 'consistenze preferite ' + sm.consistenze_preferite.join(', ') : '', sm.consistenze_evitate.length ? 'consistenze da evitare ' + sm.consistenze_evitate.join(', ') : '', o.sc.dryIssue >= 1 ? 'cibi asciutti da rendere morbidi o accompagnare con liquidi' : ''].filter(Boolean).join('; ') + '. Applica queste indicazioni: ' + o.sc.hints.map(h => h.t).join('; ') + '. Scrivi nelle note di ogni pasto alimenti, consistenze e come mangiarli (posate, ordine, durata).';
      // Davide 16/12: il pulsante "non cliccava" perché portava a #coach lasciando sopra la finestra del profilo (fpOv, z 58).
      // Ora genera subito il piano qui (in Bozze, il cliente non lo vede); "Modifica prima la richiesta" chiude la finestra e apre Genera piani.
      if (a === 'planedit' || !(window.COACHGEN && COACHGEN.make)) {
        try { sessionStorage.setItem('cgPre', JSON.stringify({ cid, kind: 'meal', req, at: Date.now() })); } catch (e) {}
        if (window.COACHGEN && COACHGEN.prefill) COACHGEN.prefill(cid, 'meal', req);
        closeOv(b); if (location.hash !== '#coach') location.hash = '#coach'; return;
      }
      const st = b.querySelector('[data-fpplanst]'), say = h => { if (st) { st.hidden = false; st.innerHTML = h; } };
      const bb = b.querySelectorAll('[data-fpx="plan"],[data-fpx="planedit"]'); bb.forEach(x => { x.disabled = true; });
      const btn = b.querySelector('[data-fpx="plan"]'), lbl = btn && btn.textContent; if (btn) btn.textContent = 'Sto generando il piano…';
      say('L\'AI sta creando il piano alimentare dal profilo: di solito ci vuole meno di un minuto. Puoi restare qui.');
      try {
        const w = await COACHGEN.make('meal', cid, req, { send: false });
        const dr = window.PSTATE ? ((await PSTATE.drafts(true).catch(() => PSTATE.list())) || []).find(x => x.kind === 'meal' && x.client_id === cid) : null;
        o.planDraft = dr ? dr.id : null;
        say('Piano creato: ' + esc(w) + (dr ? ' <button type="button" class="chip" data-fpx="opendraft">Apri la bozza</button>' : ''));
        toast('Piano alimentare creato in Bozze');
      } catch (err) { say('Non riuscito: ' + esc(err.message || err) + '. Riprova o usa "Modifica prima la richiesta".'); }
      if (btn) btn.textContent = lbl; bb.forEach(x => { x.disabled = false; });
      return;
    }
    if (a === 'opendraft') {
      const dr = window.PSTATE && (PSTATE.list() || []).find(x => x.id === o.planDraft);
      if (!dr || !window.mealEditor) { closeOv(b); location.hash = '#piani'; return; }
      let nm = ''; try { const r = await sb.from('profiles').select('name').eq('id', cid).maybeSingle(); nm = (r.data && r.data.name) || ''; } catch (e) {}
      closeOv(b); return window.mealEditor(cid, nm, dr.plan, false, { draft: dr });
    }
  }
  function closeOv(b) { const ov = b && b.closest('.fpOv'); if (ov) ov.remove(); }

  // apre il profilo alimentare del cliente da qualsiasi punto (risposte del questionario, notifiche, Questionari)
  function openCoach(cid, name) {
    document.querySelectorAll('.fpOv').forEach(x => x.remove());
    const ov = document.createElement('div'); ov.className = 'fpOv';
    ov.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Profilo alimentare"><div class="fpOvH"><h2>Profilo alimentare${name ? ' · ' + esc(name) : ''}</h2><button type="button" class="chip" data-fpclose>Chiudi</button></div><div class="fpBody"></div></div>`;
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-fpclose]')) ov.remove(); });
    document.body.appendChild(ov);
    panel(ov.querySelector('.fpBody'), cid);
    return ov;
  }

  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-fpx]'); if (!t) return; const b = t.closest('[data-fpcid]'); if (!b) return;
    t.disabled = true;
    try { await act(t.dataset.fpx, b); } catch (err) { toast('Non riuscito: ' + (err.message || err)); }
    if (t.isConnected) t.disabled = false;
  });

  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._fpxHook) return !!(CP && CP._fpxHook);
    CP._fpxHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'alim')) { const k = CP.tabs.findIndex(t => t[0] === 'circ'); const j = k >= 0 ? k + 1 : CP.tabs.findIndex(t => t[0] === 'note'); CP.tabs.splice(j >= 0 ? j : CP.tabs.length, 0, ['alim', 'Profilo alimentare']); }
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'alim' ? panel(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }

  /* ======================= CLIENTE ======================= */
  let me0 = null;
  async function loadMe(force) {
    const { sb, me } = dc(); if (!sb || !me) return null;
    if (me0 && !force && Date.now() - me0.at < 30e3) return me0;
    const q = p => p.then(x => x, e => ({ error: e }));
    const [se, as] = await Promise.all([
      q(sb.from('food_prof_sent').select('id,result,at,seen_at').eq('client_id', me.id).order('at', { ascending: false }).limit(20)),
      q(sb.from('form_assign').select('id,status,created_at,done_at,kind,title,intro,questions,answers,pro_id,due_date').eq('client_id', me.id).eq('kind', K().KIND).order('created_at', { ascending: false }).limit(5))
    ]);
    me0 = { at: Date.now(), sent: se.data || [], A: as.data || [], missing: MISSING(se.error) };
    return me0;
  }

  function clientHtml(m) {
    const last = m.sent[0], done = m.A.find(a => a.status === 'done'), todo = m.A.find(a => a.status !== 'done');
    const waiting = done && (!last || new Date(last.at) < new Date(done.done_at || done.created_at));
    let h = '<div class="fpx" data-nosearch><h2 style="margin:0 0 6px">Il tuo profilo alimentare</h2>';
    if (todo && !waiting) h += `<div class="fpWait" style="margin-bottom:10px">📝 <span>Il tuo coach ti ha mandato lo screening del profilo alimentare${todo.status === 'draft' ? ' (l\'hai iniziato: puoi finirlo quando vuoi)' : ''}.</span></div><div class="fpRow" style="margin:0 0 10px"><button type="button" class="btn" data-fpc="fill:${todo.id}">${todo.status === 'draft' ? 'Continua lo screening' : 'Compila lo screening'}</button></div>`;
    if (waiting) h += `<div class="fpWait" style="margin-bottom:10px">⏳ <span>Hai inviato lo screening il ${fmtD(done.done_at)}. Il tuo coach sta analizzando i risultati: appena ti manda il tuo profilo lo trovi qui.</span></div>`;
    if (last) {
      const r = last.result || {};
      h += `<p class="note" style="margin:0 0 6px">${m.sent.length > 1 ? 'Aggiornato' : 'Ricevuto'} il ${fmtD(last.at)}</p><h3 style="margin:4px 0">${esc(r.titolo || '')}</h3>
        ${(r.tipi || []).map((t, i) => `<span class="fpTag ${i === 0 ? 'k' : ''}">${esc(t)}</span>`).join('')}
        <div class="fpTxt">${esc(r.testo || '')}</div>
        ${r.aree && Object.keys(r.aree).length ? `<div class="fpB" style="margin:10px 0"><h4>Il tuo equilibrio</h4>${eqHtml(r.aree, r.equilibrio, r.motori, false, false)}</div>` : ''}
        ${r.partenza ? `<h4 style="margin:12px 0 4px">Da dove partiamo</h4><div class="fpTxt">${esc(r.partenza)}</div>` : ''}
        ${r.operativa ? `<h4 style="margin:12px 0 4px">Come imposteremo il piano</h4><div class="fpTxt">${esc(r.operativa)}</div>` : ''}
        ${(r.consistenze || []).length ? `<p class="note" style="margin:6px 0">Consistenze che preferisci: ${esc(r.consistenze.join(', ').toLowerCase())}${r.bocca ? ' · in bocca sei un ' + esc(String(r.bocca).toLowerCase()) : ''}.</p>` : ''}
        ${(r.strategie || []).length ? `<h4 style="margin:12px 0 4px">Su cosa lavoriamo</h4><ul class="fpS">${r.strategie.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
        ${m.sent.length > 1 ? `<details><summary>Versioni precedenti (${m.sent.length - 1})</summary><div class="fpHist">${m.sent.slice(1).map(s => `<div><b>${fmtD(s.at)}</b> · ${esc((s.result || {}).titolo || '')}</div>`).join('')}</div></details>` : ''}`;
    } else if (!waiting && !todo) h += '<p class="note" style="margin:0">Quando il tuo coach ti manda lo screening del profilo alimentare e lo analizza, qui trovi come mangi, cosa ti piace e le strategie su misura per te.</p>';
    return h + '</div>';
  }

  async function mountInto(el) {
    if (!el || isPro()) { if (el) el.hidden = true; return; }
    const m = await loadMe(false).catch(() => null); if (!el.isConnected) return;
    if (!m || m.missing) { el.hidden = true; return; }
    const show = m.sent.length || m.A.length; el.hidden = !show; if (!show) return;
    el.innerHTML = clientHtml(m);
    { const l = m.sent[0], td = m.A.find(a => a.status !== 'done'); const x = el.querySelector('.fpx'); if (x && ((l && !l.seen_at) || (td && !m.A.find(a => a.status === 'done' && new Date(a.created_at) > new Date(td.created_at))))) x.setAttribute('data-fold-new', ''); }
    const last = m.sent[0]; if (last && !last.seen_at) { last.seen_at = new Date().toISOString(); dc().sb.from('food_prof_sent').update({ seen_at: last.seen_at }).eq('id', last.id).then(() => {}, () => {}); }
  }
  // Profilo: card dopo il ritmo circadiano. Progressi: riquadro in fondo.
  function mountProfile() { const box = document.getElementById('pfBox'); if (!box || isPro()) return; const grid = box.querySelector('.grid'); if (!grid) return; let el = document.getElementById('pfFoodBox'); if (!el) { el = document.createElement('div'); el.id = 'pfFoodBox'; el.className = 'c s12'; el.hidden = true; const cb = document.getElementById('pfCircBox'); const host = cb && cb.closest('.c'); if (host && host.parentNode === grid) host.after(el); else grid.appendChild(el); } mountInto(el); }
  function mountProgress() { const v = document.getElementById('v-progressi'); if (!v || isPro()) return; let el = document.getElementById('fpProgBox'); if (!el) { el = document.createElement('div'); el.id = 'fpProgBox'; el.className = 'c s12'; el.hidden = true; el.style.marginTop = '14px'; const grid = v.querySelector('.grid'); (grid || v).appendChild(el); } mountInto(el); }
  const onView = () => { if (isPro() || !dc().me) return; const v = document.querySelector('.view.on'); if (!v) return; if (v.id === 'v-profilo') setTimeout(mountProfile, 300); if (v.id === 'v-progressi') mountProgress(); };
  new MutationObserver(() => { if (isPro()) return; const box = document.getElementById('pfBox'); if (box && box.querySelector('.grid') && !document.getElementById('pfFoodBox')) mountProfile(); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', () => setTimeout(onView, 60));
  addEventListener('dc-auth', () => { me0 = null; setTimeout(onView, 700); });

  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-fpc]'); if (!t) return; const [a, id] = t.dataset.fpc.split(':');
    if (a === 'fill') { const m = me0 || await loadMe(true); const asg = m && m.A.find(x => String(x.id) === id); if (asg && window.XFORMS) XFORMS.fill(asg); }
  });

  // dopo l'invio del questionario (extra.js): messaggio "il coach analizzerà i risultati"
  function afterSubmit() {
    me0 = null;
    const ov = document.createElement('div'); ov.className = 'fpDone';
    ov.innerHTML = '<div role="dialog" aria-modal="true"><div style="font-size:34px">🍽️</div><h3>Grazie, screening inviato</h3><p>Il tuo coach analizzerà i risultati e ti manderà il tuo profilo alimentare. Lo troverai nel tuo Profilo, insieme alle strategie su misura per te.</p><button type="button" class="btn" data-fpdone>Ho capito</button></div>';
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-fpdone]')) ov.remove(); });
    document.body.appendChild(ov);
    const el = document.getElementById('pfFoodBox') || document.getElementById('fpProgBox'); if (el) mountInto(el);
  }

  /* ======================= AI ======================= */
  // Dave (assist.js) e Genera piani (coachgen.js): riassunto dell'ultimo profilo (esito inviato o screening compilato)
  async function aiSummary(cid) {
    const { sb } = dc(); if (!sb) return null;
    const [se, as] = await Promise.all([
      sb.from('food_prof_sent').select('result,at').eq('client_id', cid).order('at', { ascending: false }).limit(1).then(x => x, () => ({})),
      sb.from('form_assign').select('id,questions,answers,done_at').eq('client_id', cid).eq('kind', K().KIND).eq('status', 'done').order('done_at', { ascending: false }).limit(1).then(x => x, () => ({}))
    ]);
    const a = as.data && as.data[0], s = se.data && se.data[0];
    if (!a && !s) return null;
    const out = { nota: 'Profilo alimentare del cliente (screening del coach): usalo per scegliere alimenti, consistenze, volumi, struttura dei pasti e strategie comportamentali. Le modifiche ai piani passano dal professionista.' };
    if (a) { out.screening_del = String(a.done_at || '').slice(0, 10); out.profilo = K().summary(K().score(a.answers, a.questions)); }
    if (s) out.esito_inviato_al_cliente = { data: String(s.at).slice(0, 10), titolo: s.result.titolo, testo: String(s.result.testo || '').slice(0, 1500), strategie: (s.result.strategie || []).slice(0, 12), equilibrio: s.result.equilibrio, modalita_operativa: String(s.result.operativa || '').slice(0, 1500) };
    return out;
  }
  // chat del Coach AI lato cliente: solo l'esito che il coach gli ha inviato (testo breve)
  function ctx() {
    const m = me0; const s = m && m.sent && m.sent[0]; if (!s) return '';
    const r = s.result || {};
    return `\nProfilo alimentare del cliente (dal suo coach): ${(r.tipi || []).join(', ')}. ${r.consistenze && r.consistenze.length ? 'Consistenze preferite: ' + r.consistenze.join(', ') + '. ' : ''}Strategie concordate: ${(r.strategie || []).slice(0, 6).map(x => String(x).slice(0, 140)).join(' | ')}. Tienine conto nei consigli.`.slice(0, 900);
  }
  addEventListener('dc-auth', () => { setTimeout(() => { if (!isPro() && dc().me) loadMe(true).catch(() => {}); }, 1200); });

  window.FOODPROF = { panel, openCoach, load, aiSummary, ctx, afterSubmit, isScreening, sendScreening, mountProfile, mountProgress, baseDraft, state: () => ({ S, me0 }) };
})();
