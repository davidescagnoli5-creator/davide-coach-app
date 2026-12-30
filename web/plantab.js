/* Vista a tabella dei piani (Davide 24/12): ogni programma di allenamento, piano alimentare e integrazione come schema tabellare.
   - Professionista: tutto quello che ha preparato per il cliente (in corso, programmati, bozze, approvati da inviare, precedenti).
   - Cliente: solo quello che segue adesso e i precedenti. Mai bozze, mai piani non inviati, mai programmi con inizio futuro.
   Sola lettura: qui non si scrive nulla. «Modifica» apre gli editor che esistono già.
   Leggero anche con 100+ schede: prima l'elenco senza contenuto, poi solo il programma scelto, al massimo 8 settimane per volta.
   window.PLANTAB: sw(el, opts) = tasto «Elenco | Tabella» sopra una vista esistente; open(cid, nome, tipo) = finestra; mount(el, opts).
   Piani precedenti (alimentazione, integrazione): funzione plan_past, supabase/step72-piani-precedenti.sql. */
(function () {
  if (typeof window === 'undefined' || window.PLANTAB) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {}, isPro = () => (dc().prof || {}).role === 'pro';
  const has = v => v !== '' && v != null, R = v => Math.round(+v || 0), it = v => String(v).replace('.', ',');
  const dN = s => s ? new Date(/^\d{4}-\d\d-\d\d$/.test(s) ? s + 'T12:00:00' : s) : null;
  const addD = (s, n) => { const d = dN(s); d.setDate(d.getDate() + n); return d; };
  const fS = d => d ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '', fL = d => d ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const KL = { wk: ['Allenamento', 'Tutti i programmi', 'Nessun programma', 'Programma'], meal: ['Alimentazione', 'Tutti i piani', 'Nessun piano alimentare', 'Piano'], supp: ['Integrazione', 'Tutti i protocolli', 'Nessuna integrazione', 'Protocollo'] };
  const ST = { now: 'In corso', future: 'Programmato', ok: 'Approvato, da inviare', draft: 'Bozza', past: 'Precedente' }, ORD = ['now', 'future', 'ok', 'draft', 'past'];
  const STEP = 8;

  const css = document.createElement('style'); css.id = 'ptCss';
  css.textContent = `.ptSw{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px;grid-column:1/-1}.ptHost{grid-column:1/-1;min-width:0}
.ptSw button,.ptSeg button,.ptRg button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;min-height:38px;padding:5px 14px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.ptSw button.on,.ptSeg button.on,.ptRg button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.ptBk{display:inline-block;margin:0 0 5px;padding:3px 9px;border-left:3px solid var(--blu);border-radius:3px 9px 9px 3px;background:var(--ice,#eef5ff);font-size:12.5px;font-weight:700}.ptOpen{float:right;margin:0 0 4px 8px;border:1.5px solid var(--blu);background:var(--bg);color:var(--blu);border-radius:999px;min-height:36px;padding:4px 14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}.pt{min-width:0}.ptBar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}.ptBar select{flex:1 1 240px;min-width:0;max-width:520px;min-height:42px;font-size:16px;text-overflow:ellipsis}
.ptSeg{display:flex;gap:6px;flex-wrap:wrap}.ptRg{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:thin}.ptRg button{flex:none;min-height:36px;padding:4px 12px;font-size:13px}
.ptT{margin:0 0 2px;font-size:17px;line-height:1.3;overflow-wrap:anywhere}.ptS{margin:0 0 10px;font-size:13.5px;color:var(--mut,#666)}
.ptW{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:14px;background:var(--bg);margin:0 0 12px;max-width:100%}
.ptW table{border-collapse:separate;border-spacing:0;width:100%;font-size:14px;line-height:1.35}
.ptW th,.ptW td{padding:8px 10px;border-bottom:1px solid var(--line);border-right:1px solid var(--line);text-align:left;vertical-align:top;min-width:92px;background:var(--bg);color:inherit}
.ptW tr>:last-child{border-right:0}.ptW tbody tr:last-child>*{border-bottom:0}
.ptW tr>:first-child{position:sticky;left:0;z-index:2;min-width:124px;max-width:210px;width:180px;overflow-wrap:anywhere;font-weight:600}
.ptW .hd>*{background:var(--ice,#eef5ff);font-weight:700}.ptW .hd small{font-weight:500}
.ptW th.now{box-shadow:inset 0 3px 0 var(--blu)}.ptW td.now{background:color-mix(in srgb,var(--blu) 7%,var(--bg))}.ptBar .btn{min-height:38px;padding:5px 14px;font-size:14px}.ptW td.de,.ptW th.de{background:color-mix(in srgb,var(--line) 35%,var(--bg))}
.ptW small{display:block;font-size:12.5px;color:var(--mut,#666);font-weight:500}.ptW b{font-weight:700}
.ptW .wide>*{min-width:172px}.ptW .wide>:first-child{min-width:104px;width:116px}
.ptF{padding:2px 0}.ptX{border:0;background:none;color:var(--blu);font:inherit;font-size:12.5px;font-weight:700;padding:5px 0;min-height:30px;cursor:pointer;text-align:left;display:block}
.ptXb{border-left:3px solid var(--line);padding:2px 0 2px 8px;margin:0 0 4px;font-weight:400;font-size:13px;overflow-wrap:anywhere}
.ptGo{border:0;background:none;color:inherit;font:inherit;font-weight:700;padding:2px 0;min-height:36px;text-align:left;cursor:pointer;width:100%;overflow-wrap:anywhere}
.ptTag{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:1px 9px;border:1px solid var(--line);white-space:nowrap}.ptTag.now{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff);box-shadow:none}
.ptTag.draft{background:#FFF4D6;color:#8A5A00;border-color:#F0C463}.ptTag.ok{background:#E3F6EA;color:#1D6B3A;border-color:#8FD3A7}
.plB.ptO{max-width:1300px;width:100%}
@media(max-width:600px){.ptO>.ptSw button{padding:5px 10px;font-size:13px}.ptW table{font-size:13.5px}.ptW th,.ptW td{padding:7px 8px;min-width:84px}.ptW tr>:first-child{min-width:112px;width:112px;max-width:112px}.ptW .wide>*{min-width:150px}.ptW .wide>:first-child{min-width:86px;width:86px;max-width:86px}.ptBar select{flex-basis:100%}}`;
  document.head.appendChild(css);

  /* ---------- dati ---------- */
  const need = async q => { const r = await q; if (r.error) throw r.error; return r.data; };
  const C = {}; // cid|tipo → { at, ver, L (elenco), D (contenuti), sel, all, mode, from, wk }
  const slot = (cid, kind) => C[cid + '|' + kind] || (C[cid + '|' + kind] = { D: {} });
  const stale = cid => Object.keys(C).forEach(k => { if (!cid || k.startsWith(cid + '|')) { C[k].at = 0; C[k].D = {}; } });
  const stOf = (start, n) => { const s = window.PROG && start ? PROG.planInfo(start, n || 1).state : 'now'; return s === 'done' ? 'past' : s; };

  // pezzi dello stesso programma importato da Coach Plus (nome uguale, distanza massima 14 giorni) tornano un programma solo
  function join(ms) {
    const by = {}, out = [];
    ms.forEach(g => { const w = g.W[0], i = String(w.name || '').indexOf(' · '); const p = w.src === 'coachplus' && g.start && !(g.cyc && g.cyc.macro) && i > 0 ? w.name.slice(0, i).trim() : ''; if (!p) return out.push([g]);
      const e = +addD(g.start, g.weeks * 7), c = by[p]; if (c && +dN(g.start) <= c.end + 14 * 864e5) { c.L.push(g); c.end = Math.max(c.end, e); } else { by[p] = { L: [g], end: e }; out.push(by[p].L); } });
    return out.flatMap(L => L.length > 1 && CYC.joinCP ? CYC.joinCP(L) : L);
  }
  async function listWk(cid, pro) {
    const { sb } = dc(); let q = sb.from('workouts').select('id,client_id,pro_id,name,weeks,start_date,pos,archived,created_at,src,macro:cycle->macro,meso:cycle->meso,prog:cycle->>prog,st:cycle->>st,by:cycle->>by').eq('client_id', cid);
    if (pro) q = q.eq('pro_id', dc().me.id);
    let W = (await need(q.order('pos').order('created_at').limit(1000)) || []).map(w => Object.assign({}, w, { cycle: w.cycle || { macro: w.macro || undefined, meso: w.meso || undefined, prog: w.prog || undefined, st: w.st || undefined, by: w.by || undefined } }));
    const hid = w => !!w.archived && /^(draft|ok)$/.test(w.cycle.st || '');
    if (!pro) W = W.filter(w => !hid(w));
    const G = (rows, arch) => rows.length ? join(CYC.groups(rows.map(w => Object.assign({}, w, { archived: arch ? false : w.archived }))).flatMap(m => m.mesos)).map(g => ({ g, arch })) : [];
    const L = G(W.filter(w => !w.archived || hid(w)), false).concat(G(W.filter(w => w.archived && !hid(w)), true));
    return L.map(({ g, arch }) => { const h = hid(g.W[0]), c = g.cyc || {}; const nm = (c.macro && c.macro.name ? c.macro.name + (c.meso && c.meso.name ? ' · ' + c.meso.name : '') : window.PNAME ? PNAME.wk(g.W) : g.W[0].name) || 'Programma';
      const when = stOf(g.start, g.weeks);
      return { key: 'w' + g.W.map(w => w.id).sort((a, b) => a - b)[0], name: nm, st: h ? (g.W.some(w => w.cycle.st === 'draft') ? 'draft' : 'ok') : when === 'future' ? 'future' : arch ? 'past' : when, when, start: g.start, weeks: g.weeks, end: g.start ? addD(g.start, g.weeks * 7 - 1) : null, info: pl(new Set(g.W.map(w => w.name)).size, 'allenamento', 'allenamenti'), ids: g.W.map(w => w.id), g, edit: !arch }; });
  }
  async function listPlan(cid, kind, pro) {
    const { sb } = dc(), meal = kind === 'meal', L = []; let warn = '';
    const inf = P => meal ? [has(P.kcal) && shown(P, 'kcal') ? R(P.kcal) + ' kcal' : '', has(P.p) && shown(P, 'macros') ? `P ${R(P.p)} C ${R(P.c)} G ${R(P.f)}` : ''].filter(Boolean).join(' · ') : pl((P.items || []).length, 'integratore', 'integratori');
    const add = (key, P, o) => L.push(Object.assign({ key, name: String(P.name || '').trim() || KL[kind][3] + ' senza titolo', start: P.start || null, weeks: Math.max(1, P.nweeks | 0), end: P.start ? addD(P.start, Math.max(1, P.nweeks | 0) * 7 - 1) : null, info: inf(P), plan: P }, o));
    const [cur, past, dr] = await Promise.all([need(sb.from(meal ? 'meal_plans' : 'supp_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle()),
      Promise.resolve(sb.rpc('plan_past', { p_client: cid, p_kind: kind })).then(r => { if (r.error) throw r.error; return r.data || []; }).catch(() => { warn = 'Non riesco a leggere i piani precedenti adesso: riprova tra poco.'; return []; }),
      pro && window.PSTATE ? PSTATE.drafts(true).catch(() => []) : []]);
    if (cur && cur.plan && !cur.plan.deleted) add('cur', cur.plan, { st: cur.plan.off ? 'past' : stOf(cur.plan.start, cur.plan.nweeks), edit: true, cur: true });
    dr.filter(d => d.kind === kind && d.client_id === cid && !d.sent_at).forEach(d => add('d' + d.id, d.plan || {}, { name: (d.plan || {}).name || d.name || KL[kind][3], st: d.status === 'ok' ? 'ok' : 'draft', edit: true, draft: d }));
    past.forEach(x => L.push({ key: 'h' + x.id, hid: x.id, name: String(x.name || '').trim() || KL[kind][3] + ' senza titolo', st: 'past', start: x.start_on || String(x.from_at || '').slice(0, 10), weeks: x.nweeks || 1, end: dN(x.ended_at), info: meal ? inf(x) : '' }));
    L.warn = warn; return L;
  }
  async function load(cid, kind, pro) {
    let L = kind === 'wk' ? await listWk(cid, pro) : await listPlan(cid, kind, pro); const warn = L.warn || '';
    const next = pro ? [] : L.filter(x => x.st === 'future'); if (!pro) L = L.filter(x => x.st === 'now' || x.st === 'past'); // il cliente: solo attuali e passati
    L.sort((a, b) => ORD.indexOf(a.st) - ORD.indexOf(b.st) || String(b.start || '').localeCompare(String(a.start || ''))); return { L, warn, next };
  }
  async function detail(x, cid, kind) {
    const { sb } = dc();
    if (kind !== 'wk') { if (x.plan) return x.plan; const d = await need(sb.rpc('plan_past', { p_client: cid, p_kind: kind, p_id: x.hid })); const r = (d || [])[0]; if (!r || !r.plan) throw new Error('piano non trovato'); return r.plan; }
    const W = await need(sb.from('workouts').select('id,name,note,items,weeks,start_date,pos,archived,cycle,src').in('id', x.ids)) || [], M = new Map(W.map(w => [+w.id, w]));
    const g = Object.assign({}, x.g, { W: x.g.W.map(w => M.get(+w.id)).filter(Boolean) }); if (!g.W.length) throw new Error('programma non trovato'); g.cyc = g.W[0].cycle || null;
    const ids = new Set(); g.W.forEach(w => (w.items || []).forEach(i => { if (+i.ex) ids.add(+i.ex); Object.values(i.exw || {}).forEach(v => +v && ids.add(+v)); }));
    const E = ids.size ? await need(sb.from('exercises').select('id,name').in('id', [...ids])) || [] : []; g.EX = new Map(E.map(e => [+e.id, e.name])); return g;
  }

  /* ---------- tabelle ---------- */
  const shown = (P, k) => isPro() || P['show_' + k] !== false;
  const tb = rows => `<div class="ptW" tabindex="0" role="region" aria-label="Tabella, scorri di lato"><table>${rows}</table></div>`;
  const more = (S, label, fn) => { S.X.push(fn); return `<button type="button" class="ptX" data-ptx="${S.X.length - 1}" aria-expanded="false">${esc(label)} ▾</button><div class="ptXb" hidden></div>`; };
  const note = (S, t, l) => String(t || '').trim() ? more(S, l || 'Nota', () => esc(String(t).trim()).replace(/\n/g, '<br>')) : '';
  function ranges(n, S, now, pre) { // settimane a gruppi di 8
    if (S.from == null || S.from >= n) S.from = now >= 0 && now < n ? Math.floor(now / STEP) * STEP : 0;
    return n > STEP ? `<div class="ptRg" data-tabbar role="group" aria-label="Settimane">${Array.from({ length: Math.ceil(n / STEP) }, (_, j) => { const a = j * STEP, b = Math.min(n, a + STEP); return `<button type="button" data-ptr="${a}" class="${a === S.from ? 'on' : ''}">${pre} ${a + 1}${b > a + 1 ? '–' + b : ''}</button>`; }).join('')}</div>` : '';
  }
  const ks = (n, S) => Array.from({ length: Math.min(STEP, n - S.from) }, (_, j) => S.from + j);
  const wkNow = x => x.start && x.st === 'now' && window.PROG ? PROG.planInfo(x.start, x.weeks).wk : -1;
  const wkD = (x, k) => x.start && !x.hid ? fS(addD(x.start, k * 7)) : '';

  const at = (w, i, k) => { const x = (w.weeks > 1 && i.weeks && i.weeks[k]) || {}; return Object.assign({}, i, Object.fromEntries(Object.entries(x).filter(([a, v]) => has(v) || a === 'load' || a === 'rpe')), { note: x.note && x.note !== 'Scarico' ? x.note : '' }); };
  const big = x => [x.sets, x.reps].filter(has).map(it).join(' × ') || '–';
  const sub = (x, rest) => [has(x.pct) && it(x.pct) + '% 1RM', has(x.load) && it(x.load) + (isNaN(+String(x.load).replace(',', '.')) ? '' : ' kg'), has(x.rpe) && 'RPE ' + it(x.rpe), has(x.rir) && 'RIR ' + it(x.rir), has(x.tut) && 'TUT ' + x.tut, has(x.time) && 'tempo ' + x.time, has(x.dist) && 'dist. ' + x.dist, has(x.hr) && 'FC ' + x.hr, has(x.vel) && 'vel. ' + x.vel, rest && has(x.rest) && 'rec. ' + x.rest + (isNaN(+x.rest) ? '' : ' s')].filter(Boolean);
  function wkTable(x, g, S) {
    const H = new Map(), hd = w => { if (!H.has(w)) H.set(w, window.BLK ? BLK.heads(w.items) : []); return H.get(w); }; // blocchi con nome
    const n = g.weeks, now = wkNow(x), nm = id => g.EX.get(+id) || 'Esercizio', sn = w => window.PNAME ? PNAME.sess(w, g.W) : w.name, lt = j => String.fromCharCode(65 + j % 26);
    const on = (w, k) => CYC.gOn(g, w, k), lk = (w, k) => CYC.gLk ? CYC.gLk(g, w, k) : k, exAt = (w, i, k) => window.EXSWAP && w.weeks > 1 ? EXSWAP.at(i, k) : +i.ex;
    const de = k => { const m = g.cyc && g.cyc.micro && g.cyc.micro[k]; return m ? !!m.deload : g.W.some(w => on(w, k) && (w.items || []).some(i => i.weeks && i.weeks[lk(w, k)] && i.weeks[lk(w, k)].deload)); };
    const cls = k => [k === now ? 'now' : '', de(k) ? 'de' : ''].filter(Boolean).join(' '), W = g.W.filter(w => (w.items || []).length || g.W.every(z => !(z.items || []).length));
    if (!S.mode || n === 1) S.mode = n > 1 ? 'prog' : 'week';
    const seg = n > 1 ? `<div class="ptSeg" style="margin-bottom:10px" role="group" aria-label="Come leggere la tabella"><button type="button" data-ptm="prog" class="${S.mode === 'prog' ? 'on' : ''}">Settimane a confronto</button><button type="button" data-ptm="week" class="${S.mode === 'week' ? 'on' : ''}">Una settimana</button></div>` : '';
    if (S.mode === 'prog') {
      const bar = ranges(n, S, now, 'Sett.'), K = ks(n, S);
      const body = W.map(w => { const j = g.W.indexOf(w), k = K.filter(q => on(w, q)); if (!k.length) return '';
        return `<tr class="hd"><th scope="row">${lt(j)} · ${esc(sn(w))}</th>${K.map(q => `<th class="${cls(q)}" scope="col">Sett. ${q + 1}<small>${[wkD(x, q), q === now ? 'ora' : '', de(q) ? 'scarico' : ''].filter(Boolean).join(' · ')}</small></th>`).join('')}</tr>`
          + ((w.items || []).map((i, r) => `${hd(w)[r] && hd(w)[r].b ? `<tr class="blkRow"><td>${esc(hd(w)[r].b.n)}<small>${BLK.nEx(hd(w)[r].n)}</small></td><td colspan="${K.length}"></td></tr>` : ''}<tr><td>${esc(nm(i.ex))}${note(S, i.note)}</td>${K.map(q => { if (!on(w, q)) return `<td class="${cls(q)}">–</td>`; const l = lk(w, q), v = at(w, i, l), e = exAt(w, i, l); return `<td class="${cls(q)}">${e && +e !== +i.ex ? `<small><b>${esc(nm(e))}</b></small>` : ''}<b>${esc(big(v))}</b>${sub(v).map(t => `<small>${esc(t)}</small>`).join('')}${v.note ? `<small>${esc(v.note)}</small>` : ''}</td>`; }).join('')}</tr>`).join('') || `<tr><td>Nessun esercizio</td>${K.map(() => '<td>–</td>').join('')}</tr>`); }).join('');
      return seg + bar + tb(body);
    }
    if (S.wk == null || S.wk >= n) S.wk = now >= 0 ? now : 0; const k = S.wk, V = W.filter(w => on(w, k)), rows = Math.max(0, ...V.map(w => (w.items || []).length));
    const bar = n > 1 ? `<div class="ptRg" data-tabbar role="group" aria-label="Settimana">${Array.from({ length: n }, (_, q) => `<button type="button" data-ptw="${q}" class="${q === k ? 'on' : ''}">Sett. ${q + 1}${q === now ? ' · ora' : ''}</button>`).join('')}</div>` : '';
    if (!V.length) return seg + bar + '<p class="note">Nessun allenamento in questa settimana.</p>';
    const warm = V.map(w => window.WARM ? WARM.get(w, lk(w, k)) : null);
    return seg + bar + tb(`<tr class="hd wide"><th scope="col">${n > 1 ? 'Sett. ' + (k + 1) : 'Esercizio'}<small>${[wkD(x, k), de(k) ? 'scarico' : ''].filter(Boolean).join(' · ')}</small></th>${V.map(w => `<th scope="col">${lt(g.W.indexOf(w))} · ${esc(sn(w))}</th>`).join('')}</tr>`
      + (warm.some(Boolean) ? `<tr class="wide"><td>Riscaldamento</td>${warm.map(m => `<td>${m ? more(S, m.items.length ? pl(m.items.length, 'esercizio', 'esercizi') : 'Vedi', () => m.items.map(q => esc([q.t, q.d, q.n].filter(Boolean).join(' · '))).concat(m.note ? esc(m.note) : []).join('<br>')) : '–'}</td>`).join('')}</tr>` : '')
      + Array.from({ length: rows }, (_, r) => `<tr class="wide"><td>${r + 1}</td>${V.map(w => { const i = (w.items || [])[r]; if (!i) return '<td></td>'; const l = lk(w, k), v = at(w, i, l); const h = hd(w)[r]; return `<td>${h && h.b ? `<div class="ptBk">${esc(h.b.n)} · ${BLK.nEx(h.n)}</div>` : ''}<b>${esc(nm(exAt(w, i, l) || i.ex))}</b><div>${esc(big(v))}</div>${sub(v, true).length ? `<small>${esc(sub(v, true).join(' · '))}</small>` : ''}${note(S, [i.note, v.note].filter(Boolean).join('\n'))}</td>`; }).join('')}</tr>`).join(''));
  }

  function mealTable(x, P0, S) {
    const PL = window.PLANS, N = window.NUTRI, kc = shown(P0, 'kcal'), mc = shown(P0, 'macros'), n = x.weeks, now = wkNow(x), hasW = n > 1 && Array.isArray(P0.weeks) && P0.weeks.length > 0;
    if (S.wk == null || S.wk >= n) S.wk = now >= 0 ? now : 0; const k = hasW ? S.wk : 0;
    const D = Array.isArray(P0.days) && P0.days.length > 1 ? P0.days.map((d, j) => j) : [null];
    const V = D.map(j => { let P = PL.dayAt(P0, j); if (!Array.isArray(P.meals)) P = Object.assign({}, P, { meals: [] }); if (hasW && N) P = N.eff(P, k); return { n: j == null ? 'Ogni giorno' : P0.days[j].n || 'Giornata ' + (j + 1), note: j == null ? '' : P0.days[j].note, P, M: P0.mode === 'macros' ? [] : N && P.meals.length ? N.fill(P) : P.meals }; });
    const nums = o => [kc && has(o.kcal) ? R(o.kcal) + ' kcal' : '', mc && has(o.p) ? `P ${R(o.p)} · C ${R(o.c)} · G ${R(o.f)}` : ''].filter(Boolean);
    const bar = hasW ? `<div class="ptRg" data-tabbar role="group" aria-label="Settimana">${P0.weeks.slice(0, n).map((w, q) => `<button type="button" data-ptw="${q}" class="${q === k ? 'on' : ''}">Sett. ${q + 1}${q === now ? ' · ora' : ''}</button>`).join('')}</div>` : '';
    // stesso pasto sulla stessa riga in tutte le giornate (nome + quante volte è già comparso)
    const rows = [], key = {}; V.forEach((v, j) => { const c = {}; let last = -1; v.M.forEach(m => { const a = String(m.n || 'Pasto').trim().toLowerCase(), id = a + '#' + (c[a] = (c[a] || 0) + 1); let r = key[id]; if (!r) { r = key[id] = { n: m.n || 'Pasto', c: [] }; rows.splice(last + 1, 0, r); } r.c[j] = m; last = rows.indexOf(r); }); });
    const food = (F, r) => F.map(f => `<div class="ptF"><b>${esc(f.name || f.n || '')}</b> ${esc(PL.qty(f, r))}${f.brand ? ` <small>${esc(f.brand)}</small>` : ''}${(f.alts || []).length ? more(S, pl(f.alts.length, 'alternativa', 'alternative'), () => f.alts.map(y => esc([y.name || y.n, y.brand, PL.qty(y, r)].filter(Boolean).join(' · '))).join('<br>')) : ''}</div>`).join('');
    const cell = m => { if (!m) return '–'; const r = m.fk && m.kcal && Math.abs(m.kcal / m.fk - 1) > .02 ? m.kcal / m.fk : 1;
      return `${m.t ? `<small>${esc(m.t)}</small>` : ''}${nums(m).map(t => `<small>${t}</small>`).join('')}${food(PL.foodsOf(m), r)}${(m.opts || []).map((o, q) => more(S, 'Opzione ' + ('BCDEFGH'[q] || q + 2) + (o.n ? ': ' + o.n : ''), () => food(PL.foodsOf(o), r) + (o.note ? `<small>${esc(o.note)}</small>` : ''))).join('')}${note(S, m.note)}`; };
    const head = `<tr class="hd wide"><th scope="col">Pasto</th>${V.map(v => `<th scope="col">${esc(v.n)}${nums(v.P).map(t => `<small>${t}</small>`).join('')}${note(S, v.note)}</th>`).join('')}</tr>`;
    const body = rows.length ? rows.map(r => `<tr class="wide"><td>${esc(r.n)}</td>${V.map((v, j) => `<td>${cell(r.c[j])}</td>`).join('')}</tr>`).join('') : `<tr class="wide"><td>Pasti</td>${V.map(() => `<td>${P0.mode === 'macros' ? 'Pasti liberi: valgono i totali del giorno' : '–'}</td>`).join('')}</tr>`;
    const wk = hasW && (kc || mc) ? `<h4 style="margin:14px 0 6px">Settimane</h4>` + tb(`<tr class="hd"><th scope="col">Settimana</th>${kc ? '<th scope="col">Kcal</th>' : ''}${mc ? '<th scope="col">Proteine</th><th scope="col">Carboidrati</th><th scope="col">Grassi</th>' : ''}</tr>` + P0.weeks.slice(0, n).map((w, q) => `<tr><td>${q + 1}${q === now ? ' · ora' : ''}<small>${[wkD(x, q), w.brk ? 'pausa' : ''].filter(Boolean).join(' · ')}</small></td>${kc ? `<td>${R(w.kcal)}</td>` : ''}${mc ? `<td>${R(w.p)} g</td><td>${R(w.c)} g</td><td>${R(w.f)} g</td>` : ''}</tr>`).join('')) : '';
    return bar + (P0.note ? `<div style="margin-bottom:6px">${note(S, P0.note, 'Note del piano')}</div>` : '') + tb(head + body) + wk;
  }

  function suppTable(x, P, S) {
    const I = P.items || [], n = x.weeks, now = wkNow(x), byW = n > 1 && I.some(i => Array.isArray(i.weeks) && i.weeks.some(w => w && w.dose !== (i.weeks[0] || {}).dose)); if (!I.length) return '<p class="note">Protocollo vuoto.</p>';
    const bar = byW ? ranges(n, S, now, 'Sett.') : '', K = byW ? ks(n, S) : [];
    const txt = i => String(i.why || '').replace(/(Link:\s*)?https?:\/\/[^\s"<>]+/g, '').trim(), lnk = i => { const u = i.link || (String(i.why || '').match(/https?:\/\/[^\s"<>]+/) || [])[0] || ''; return /^https?:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">Vedi il prodotto</a>` : ''; };
    const w0 = i => (Array.isArray(i.weeks) && i.weeks[Math.max(0, now)]) || i;
    return bar + (P.note ? `<div style="margin-bottom:6px">${note(S, P.note, 'Note del protocollo')}</div>` : '') + tb(`<tr class="hd"><th scope="col">Integratore</th><th scope="col">Quando</th>${byW ? K.map(q => `<th scope="col" class="${q === now ? 'now' : ''}">Sett. ${q + 1}<small>${[wkD(x, q), q === now ? 'ora' : ''].filter(Boolean).join(' · ')}</small></th>`).join('') : '<th scope="col">Dose</th>'}<th scope="col" style="min-width:150px">A cosa serve</th></tr>`
      + I.map(i => `<tr><td>${esc(i.name)}${[i.brand, i.variant].filter(Boolean).length ? `<small>${esc([i.brand, i.variant].filter(Boolean).join(' · '))}</small>` : ''}${(i.alts || []).length ? more(S, pl(i.alts.length, 'alternativa', 'alternative'), () => i.alts.map(y => esc([y.name, y.brand, y.dose].filter(Boolean).join(' · '))).join('<br>')) : ''}</td><td>${esc(w0(i).timing || i.timing || '–')}</td>${byW ? K.map(q => `<td class="${q === now ? 'now' : ''}">${esc(((i.weeks || [])[q] || i).dose || '–')}</td>`).join('') : `<td><b>${esc(w0(i).dose || i.dose || '–')}</b></td>`}<td>${esc(txt(i)) || (lnk(i) ? '' : '–')}${lnk(i) ? `<div>${lnk(i)}</div>` : ''}</td></tr>`).join(''));
  }

  const dates = x => x.hid ? `${fL(dN(x.start))} – ${fL(x.end)}` : x.start ? `${fL(dN(x.start))} – ${fL(x.end)}` : '';
  const allTable = (L, kind) => tb(`<tr class="hd"><th scope="col">${KL[kind][3]}</th><th scope="col">Stato</th><th scope="col">Inizio</th><th scope="col">Fine</th><th scope="col">Durata</th><th scope="col">Contenuto</th></tr>` + L.map(x => `<tr><td><button type="button" class="ptGo" data-pto="${esc(x.key)}">${esc(x.name)} ›</button></td><td><span class="ptTag ${x.st}">${ST[x.st]}</span></td><td>${x.start ? fL(dN(x.start)) : 'senza data'}</td><td>${x.start && x.end ? fL(x.end) : '–'}</td><td>${x.hid && x.weeks < 2 ? '–' : pl(x.weeks, 'settimana', 'settimane')}</td><td>${esc(x.info || '–')}</td></tr>`).join(''));

  /* ---------- montaggio ---------- */
  function mount(el, o) { // o: { cid, name, kind, ids (schede del programma da aprire), ver, close() }
    const pro = isPro(), S = slot(o.cid, o.kind), kind = o.kind, was = el._pt; if (!was || was.cid !== o.cid || was.kind !== kind) { S.sel = null; S.all = false; } /* si riparte sempre da quello in corso */ el._pt = o; el.classList.add('pt'); el.setAttribute('data-nosearch', ''); el.setAttribute('data-pt-keep', '');
    if (o.ver != null && S.ver !== o.ver) { S.ver = o.ver; S.at = 0; S.D = {}; }
    if (o.ids && o.ids.join() !== S.ids) { S.ids = o.ids.join(); S.want = o.ids; }
    const alive = () => el.isConnected && el._pt === o, L = () => S.L || [], cur = () => L().find(x => x.key === S.sel);
    const fail = (h, e) => { h.innerHTML = `<p class="note">Non riesco a caricare adesso${e && e.message ? ': ' + esc(e.message) : ''}.</p><button type="button" class="btn" data-ptretry>Riprova</button>`; };
    const pick = () => { const l = L(); if (S.want) { const w = l.find(x => x.ids && x.ids.some(i => S.want.includes(+i))); S.want = null; if (w) { S.sel = w.key; S.all = false; } } if (!cur()) { S.sel = (l[0] || {}).key; S.wk = S.from = null; S.mode = null; } };
    const go = key => { S.sel = key; S.all = false; S.wk = S.from = null; S.mode = null; draw(); };
    function draw() {
      pick(); const x = cur(), l = L(); S.X = [];
      const fut = S.next && S.next.length ? `<p class="note">${kind === 'wk' ? 'Il prossimo programma' : 'Il nuovo piano'} inizia il ${fL(dN(S.next[0].start))}: qui compare da quel giorno.</p>` : '', warn = S.warn ? `<p class="note">${esc(S.warn)}</p>` : '';
      if (!x) { el.innerHTML = `<p class="note">${KL[kind][2]} da mostrare in tabella.</p>${fut}${warn}`; return; }
      const opt = ORD.map(s => { const a = l.filter(y => y.st === s); return a.length ? `<optgroup label="${esc({ now: 'In corso', future: 'Programmati', ok: 'Approvati, da inviare', draft: 'Bozze', past: 'Precedenti' }[s])}">${a.map(y => `<option value="${esc(y.key)}"${y === x ? ' selected' : ''}>${esc(y.name)}${y.start ? ' · ' + fS(dN(y.start)) : ''}</option>`).join('')}</optgroup>` : ''; }).join('');
      el.innerHTML = `<div class="ptBar">${l.length > 1 ? `<select data-pts aria-label="Scegli ${KL[kind][3].toLowerCase()}">${opt}</select><div class="ptSeg"><button type="button" data-pta="0" class="${S.all ? '' : 'on'}">Contenuto</button><button type="button" data-pta="1" class="${S.all ? 'on' : ''}">${KL[kind][1]} (${l.length})</button></div>` : ''}${pro && x.edit && !S.all ? '<button type="button" class="btn ghost" data-pte>Modifica</button>' : ''}${kind === 'wk' && !S.all && window.PGPDF ? '<button type="button" class="btn ghost" data-ptpdf title="Scarica questo programma in PDF">PDF</button>' : ''}</div>${fut}${warn}
        ${S.all ? allTable(l, kind) : `<h3 class="ptT">${esc(x.name)}</h3><p class="ptS"><span class="ptTag ${x.st}">${ST[x.st]}</span> ${esc([dates(x), x.hid && x.weeks < 2 ? '' : pl(x.weeks, 'settimana', 'settimane'), x.info].filter(Boolean).join(' · '))}</p><div data-ptb><p class="note">Carico la tabella…</p></div>`}`;
      if (!S.all) body(x);
    }
    async function body(x) {
      const h = () => el.querySelector('[data-ptb]');
      let d = S.D[x.key]; try { if (!d) { const D = S.D; d = await detail(x, o.cid, kind); D[x.key] = d; if (!alive() || S.all || S.sel !== x.key) return; } /* per chiave: l'elenco può essere stato ricaricato nel frattempo */ if (h()) h().innerHTML = (kind === 'wk' ? wkTable : kind === 'meal' ? mealTable : suppTable)(x, d, S); }
      catch (e) { if (alive() && h()) fail(h(), e); }
    }
    async function start(force) {
      if (S.L && !force && Date.now() - S.at < 60000) return draw();
      if (S.L) draw(); else el.innerHTML = '<p class="note">Carico la tabella…</p>';
      try { const r = await load(o.cid, kind, pro); if (!alive()) return; const same = S.L && JSON.stringify(S.L) === JSON.stringify(r.L) && S.warn === r.warn; if (!same) S.D = {}; Object.assign(S, r, { at: Date.now() }); if (alive() && !(same && el.querySelector('table'))) draw(); }
      catch (e) { if (alive() && !S.L) fail(el, e); }
    }
    el._ptGo = start;
    el.onchange = e => { if (e.target.matches('[data-pts]')) go(e.target.value); };
    el.onclick = e => { const b = e.target.closest('button'); if (!b || !el.contains(b)) return; const d = b.dataset;
      if (d.ptx != null) { const n = b.nextElementSibling, open = n.hidden; if (open && !n.innerHTML) n.innerHTML = S.X[+d.ptx](); n.hidden = !open; b.setAttribute('aria-expanded', open); b.textContent = b.textContent.replace(/[▾▴]$/, open ? '▴' : '▾'); return; }
      if (d.ptpdf != null) { const x = cur(), g = x && S.D[x.key]; if (!g) return; b.disabled = true;
        return PGPDF.open({ name: x.name, client: o.name || '', start: g.start, weeks: g.weeks, W: g.W, ex: id => g.EX.get(+id) || 'Esercizio', title: w => window.PNAME ? PNAME.sess(w, g.W) : w.name, on: (w, k) => CYC.gOn(g, w, k), lk: (w, k) => CYC.gLk ? CYC.gLk(g, w, k) : k }).catch(() => { b.textContent = 'PDF non riuscito, riprova'; }).then(() => { b.disabled = false; }); }
      if (d.pto) return go(d.pto);
      if (d.pta) { S.all = d.pta === '1'; return draw(); }
      if (d.ptretry != null) return start(true);
      if (d.pte != null) return edit(cur());
      const x = cur(), keep = () => { const r = el.querySelector('.ptRg'), l = r && r.scrollLeft; body(x).then(() => { const q = el.querySelector('.ptRg'); if (q && l != null) q.scrollLeft = l; }); }; S.X = [];
      if (d.ptm) { S.mode = d.ptm; return keep(); } if (d.ptw) { S.wk = +d.ptw; return keep(); } if (d.ptr) { S.from = +d.ptr; return keep(); } };
    function edit(x) { if (!x) return; if (o.close) o.close();
      if (kind === 'wk') return window.progOpen && window.progOpen(o.cid, x.ids);
      const E = kind === 'meal' ? window.mealEditor : window.suppEditor, nm = o.name || ''; return x.draft ? E(o.cid, nm, JSON.parse(JSON.stringify(x.plan)), null, { draft: x.draft }) : E(o.cid, nm); }
    start(); MNT.add(el);
  }
  const MNT = new Set();
  const refresh = cid => { stale(cid); MNT.forEach(el => { if (!el.isConnected) return MNT.delete(el); if (el.offsetParent && el._ptGo && (!cid || el._pt.cid === cid)) el._ptGo(true); }); };
  addEventListener('dc-plan', e => refresh((e.detail || {}).client_id)); addEventListener('dc-drafts', e => refresh((e.detail || {}).client_id));

  /* ---------- tasto «Elenco | Tabella» sopra una vista esistente: la vista normale resta com'è, solo nascosta ---------- */
  const mk = k => 'ptView:' + k, get = k => { try { return localStorage.getItem(mk(k)) === 'tab'; } catch (e) { return false; } }, put = (k, v) => { try { localStorage.setItem(mk(k), v ? 'tab' : 'list'); } catch (e) {} };
  function sw(el, o) {
    if (!el || !el.parentNode || !o || !o.cid) return; let b = el._ptB; // tra il tasto e la vista altri moduli possono mettere i loro riquadri (mealtrack.js)
    if (!b || !b.isConnected || b.parentNode !== el.parentNode) { el.parentNode.querySelectorAll(`:scope>[data-ptk="${o.kind}"],:scope>[data-pth="${o.kind}"]`).forEach(x => x.remove()); /* copia del primo fotogramma salvato */ b = document.createElement('div'); b.className = 'ptSw'; b.setAttribute('data-pt-keep', ''); b.setAttribute('data-nosearch', ''); b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Come vedere ' + KL[o.kind][0].toLowerCase()); b.innerHTML = '<button type="button" data-v="0">Elenco</button><button type="button" data-v="1">Tabella</button>'; b.dataset.ptk = o.kind; const h = document.createElement('div'); h.className = 'ptHost'; h.dataset.pth = o.kind; el.before(b, h); el._ptB = b; b._h = h; }
    const h = b._h;
    const paint = () => { const t = get(o.kind); b.querySelectorAll('button').forEach(x => { const on = (x.dataset.v === '1') === t; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); el.style.display = t ? 'none' : ''; h.style.display = t ? '' : 'none';
      if (t) { const p = h._pt; if (!p || p.cid !== o.cid || p.ver !== o.ver || (o.ids || []).join() !== (p.ids || []).join() || !h.firstChild) mount(h, o); } else { h._pt = null; h.innerHTML = ''; } };
    b.onclick = e => { const x = e.target.closest('[data-v]'); if (!x) return; put(o.kind, x.dataset.v === '1'); paint(); }; paint();
  }
  function unsw(el) { const b = el && el._ptB; if (!b) return; b._h.remove(); b.remove(); el._ptB = null; el.style.display = ''; }

  /* ---------- finestra con le tre tabelle di un cliente ---------- */
  function open(cid, name, kind) {
    const o = document.createElement('div'); o.className = 'plO'; o.innerHTML = `<div class="plB ptO" role="dialog" aria-label="Piani in tabella"><div class="plHd"><h2>Piani in tabella${name ? ' · ' + esc(name) : ''}</h2><button type="button" class="plX" data-plx aria-label="Chiudi">×</button></div><div class="ptSw" data-pt-keep>${Object.keys(KL).map(k => `<button type="button" data-k="${k}">${KL[k][0]}</button>`).join('')}</div><div class="ptHost"></div></div>`;
    document.body.appendChild(o); const h = o.querySelector('.ptHost');
    const go = k => { o.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k)); h.innerHTML = ''; mount(h, { cid, name, kind: k, close: () => o.remove() }); };
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-plx]')) return o.remove(); const b = e.target.closest('.ptSw [data-k]'); if (b) go(b.dataset.k); }); go(kind || 'wk'); return o;
  }
  window.PLANTAB = { sw, unsw, open, mount, refresh, isOn: get };
})();
