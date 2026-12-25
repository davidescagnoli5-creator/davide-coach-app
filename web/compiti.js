/* Compiti: cosa è assegnato da fare e cosa è completato, per contesto (questionari, check-in, allenamenti, diario alimentare).
   Un solo calcolo (COMPITI.build, funzione pura testata in test-compiti.mjs) usato in tre posti:
   - cliente: riquadro "Da fare e completati" in Oggi;
   - coach, scheda del cliente: riquadro nel Riepilogo;
   - coach, Dashboard: tabella "Compiti dei clienti" con stato e date per tutti.
   Regola dei conteggi: un check-in di un periodo passato non compilato NON è "da fare" (è "non compilato"),
   così i numeri coincidono con la lista Questionari, che mostra solo i questionari non periodici. */
(function () {
  const DAY = 864e5;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const noon = s => new Date(String(s).slice(0, 10) + 'T12:00:00');
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '';
  const fmtDW = d => d ? new Date(d).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) : '';

  /* ---------- logica pura ---------- */
  function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
  function periodKey(cadence, d) {
    if (typeof window !== 'undefined' && window.CHECKIN && window.CHECKIN.periodOf) return window.CHECKIN.periodOf(cadence || 'weekly', d).key;
    if (cadence === 'daily') return 'D:' + ymd(d);
    if (cadence === 'monthly') return 'M:' + ymd(new Date(d.getFullYear(), d.getMonth(), 1)).slice(0, 7);
    return 'W:' + ymd(mondayOf(d));
  }
  const cadOf = a => a.cadence || (String(a.period_key).startsWith('D:') ? 'daily' : String(a.period_key).startsWith('M:') ? 'monthly' : 'weekly');
  /* un'assegnazione conta come "da fare" solo se non è chiusa e, se periodica, è del periodo in corso */
  function isPending(a, now) {
    if (!a || a.status === 'done') return false;
    if (!a.period_key) return true;
    return a.period_key === periodKey(cadOf(a), now || new Date());
  }
  const FKIND = { anamnesi: 'Anamnesi', check: 'Check', questionario: 'Questionario', profilo_alim: 'Screening profilo alimentare' };

  function buildForms(F, now, pro) {
    const plain = F.filter(a => !a.period_key), per = F.filter(a => a.period_key);
    const today = ymd(now);
    const q = plain.map(a => {
      const late = a.status !== 'done' && a.due_date && String(a.due_date).slice(0, 10) < today;
      const st = a.status === 'done' ? 'done' : late ? 'late' : a.status === 'draft' ? 'draft' : 'todo';
      const kind = FKIND[a.kind] || '';
      const sub = a.status === 'done' ? `Compilato ${fmtD(a.done_at)}` + (pro && !a.seen_at ? ' · da leggere' : '')
        : `Assegnato ${fmtD(a.created_at)}` + (a.due_date ? ' · entro ' + fmtD(a.due_date) : '');
      return { st, t: a.title || kind || 'Questionario', sub: (kind && kind !== a.title ? kind + ' · ' : '') + sub, date: a.done_at || a.created_at, id: a.id, kind: 'form', unread: pro && a.status === 'done' && !a.seen_at };
    });
    const ck = per.map(a => {
      const cur = a.period_key === periodKey(cadOf(a), now);
      const st = a.status === 'done' ? 'done' : cur ? (a.status === 'draft' ? 'draft' : 'todo') : 'miss';
      const lbl = (typeof window !== 'undefined' && window.CHECKIN && window.CHECKIN.periodLabel) ? window.CHECKIN.periodLabel(a) : 'Check-in ' + String(a.period_key).slice(2);
      return { st, t: lbl, sub: a.status === 'done' ? `Compilato ${fmtD(a.done_at)}` + (pro && !a.seen_at ? ' · da leggere' : '') : cur ? 'Periodo in corso' : 'Periodo chiuso, non compilato', date: a.done_at || a.created_at, id: a.id, kind: 'check', unread: pro && a.status === 'done' && !a.seen_at };
    }).sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 8);
    return { q, ck };
  }

  /* allenamenti: per ogni programma in corso, il microciclo (settimana) attuale; una scheda è fatta se ha un registro in quella settimana */
  function buildTrain(W, L, now) {
    const t0 = new Date(now); t0.setHours(12, 0, 0, 0);
    const cur = [];
    (W || []).filter(w => !w.archived).forEach(w => {
      const n = Math.max(1, w.weeks | 0);
      let ws;
      if (w.start_date) { const s = noon(w.start_date), days = Math.floor((t0 - s) / DAY); if (days < 0 || Math.floor(days / 7) >= n) return; ws = new Date(s.getTime() + Math.floor(days / 7) * 7 * DAY); }
      else ws = new Date(mondayOf(t0).getTime() + 12 * 36e5);
      ws.setHours(0, 0, 0, 0);
      const k = String(w.name || '').trim().toLowerCase();
      if (cur.some(x => x.k === k)) return; // stesso allenamento in due programmi sovrapposti: una volta sola
      cur.push({ w, k, ws, we: new Date(ws.getTime() + 7 * DAY), wk: w.start_date ? Math.floor((t0 - noon(w.start_date)) / DAY / 7) + 1 : 0, n });
    });
    const logs = (L || []).slice().sort((a, b) => String(b.done_at).localeCompare(String(a.done_at)));
    const items = cur.map(c => {
      const lg = logs.find(l => new Date(l.done_at) >= c.ws && (l.workout_id === c.w.id || String(l.name || '').trim().toLowerCase() === c.k));
      return lg ? { st: 'done', t: c.w.name || 'Allenamento', sub: 'Fatto ' + fmtDW(lg.done_at) + (lg.feeling ? ' · sensazione ' + lg.feeling + '/5' : ''), date: lg.done_at, id: lg.id, wid: c.w.id, kind: 'log' }
        : { st: 'todo', t: c.w.name || 'Allenamento', sub: (c.n > 1 && c.wk ? `Settimana ${c.wk} di ${c.n} · ` : '') + 'entro ' + fmtDW(new Date(c.we.getTime() - DAY)), date: null, wid: c.w.id, kind: 'wk' };
    });
    // allenamenti fatti negli ultimi 7 giorni che non sono nelle schede in corso (extra, schede vecchie): completati comunque
    const used = new Set(items.filter(i => i.st === 'done').map(i => i.id));
    logs.filter(l => !used.has(l.id) && now - new Date(l.done_at) < 7 * DAY).forEach(l => items.push({ st: 'done', t: l.name || 'Allenamento', sub: 'Fatto ' + fmtDW(l.done_at) + (l.feeling ? ' · sensazione ' + l.feeling + '/5' : ''), date: l.done_at, id: l.id, kind: 'log' }));
    const planned = cur.length, doneCur = items.filter(i => i.st === 'done' && i.wid).length;
    const last = logs[0] ? logs[0].done_at : null;
    return { items, planned, doneCur, done7: logs.filter(l => now - new Date(l.done_at) < 7 * DAY).length, last };
  }

  /* diario alimentare: ultimi 7 giorni (oggi compreso) */
  function buildDiary(Dy, now) {
    const set = new Set((Dy || []).map(r => String(r.day).slice(0, 10)));
    const days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i); const k = ymd(d); days.push({ k, d, ok: set.has(k), today: i === 0 }); }
    const items = days.slice().reverse().map(x => ({ st: x.ok ? 'done' : x.today ? 'todo' : 'miss', t: x.today ? 'Diario di oggi' : 'Diario di ' + x.d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'short' }), sub: x.ok ? 'Compilato' : x.today ? 'Da compilare' : 'Non compilato', date: x.k, kind: 'dia' }));
    return { days, items, filled: days.filter(x => x.ok).length, today: days[6].ok };
  }

  function build(data, nowIn, opt) {
    const now = nowIn ? new Date(nowIn) : new Date(), pro = !!(opt && opt.pro);
    const F = data.forms || [];
    const { q, ck } = buildForms(F, now, pro);
    const tr = buildTrain(data.wk, data.logs, now);
    const di = buildDiary(data.diary, now);
    const open = l => l.filter(i => i.st === 'todo' || i.st === 'late' || i.st === 'draft');
    const groups = [
      { k: 'q', t: 'Questionari', ic: '📝', items: q, todo: open(q).length, done: q.filter(i => i.st === 'done').length, late: q.filter(i => i.st === 'late').length, unread: q.filter(i => i.unread).length },
      { k: 'ck', t: 'Check-in', ic: '✅', items: ck, todo: open(ck).length, done: ck.filter(i => i.st === 'done').length, miss: ck.filter(i => i.st === 'miss').length, unread: ck.filter(i => i.unread).length },
      { k: 'al', t: 'Allenamenti della settimana', ic: '🏋️', items: tr.items, todo: open(tr.items).length, done: tr.items.filter(i => i.st === 'done').length, planned: tr.planned, doneCur: tr.doneCur, last: tr.last },
      { k: 'di', t: 'Diario alimentare', ic: '🍽️', items: di.items, days: di.days, todo: di.today ? 0 : 1, done: di.filled, filled: di.filled, today: di.today }
    ];
    // check-in del periodo in corso (se esiste una riga): stato chiaro per la tabella del coach
    const curCk = F.filter(a => a.period_key && a.period_key === periodKey(cadOf(a), now))[0] || null;
    groups[1].cur = curCk ? (curCk.status === 'done' ? 'done' : curCk.status === 'draft' ? 'draft' : 'todo') : null;
    const lastDone = [...q, ...ck, ...tr.items].filter(i => i.st === 'done' && i.date).map(i => i.date).sort().pop() || null;
    return { groups, todo: groups.reduce((a, g) => a + g.todo, 0), todoA: groups[0].todo + groups[1].todo + groups[2].todo, late: groups[0].late, lastDone }; // todoA: solo cose assegnate (senza il diario di oggi)
  }

  /* ---------- dati ---------- */
  const FSEL = 'id,client_id,title,kind,status,due_date,created_at,done_at,seen_at,period_key,cadence';
  async function load(sb, by, id) {
    let bad = 0; const safe = p => Promise.resolve(p).then(r => { if (!r || r.error) bad++; return (r && !r.error ? r.data : null) || []; }, () => { bad++; return []; });
    const since = new Date(Date.now() - 35 * DAY).toISOString(), d8 = ymd(new Date(Date.now() - 7 * DAY));
    const [forms, wk, logs, diary] = await Promise.all([
      safe(sb.from('form_assign').select(FSEL).eq(by, id).order('created_at', { ascending: false }).limit(by === 'pro_id' ? 3000 : 300)),
      safe(sb.from('workouts').select('id,client_id,name,archived,weeks,start_date,pos').eq(by, id).eq('archived', false).order('pos')),
      safe(sb.from('workout_logs').select('id,client_id,workout_id,name,done_at,feeling').eq(by, id).gte('done_at', since).order('done_at', { ascending: false }).limit(by === 'pro_id' ? 3000 : 200)),
      safe(sb.from('food_diary').select('client_id,day').eq(by, id).gte('day', d8).limit(by === 'pro_id' ? 20000 : 2000))
    ]);
    return bad ? { forms, wk, logs, diary, bad } : { forms, wk, logs, diary };
  }
  const split = (all, cid) => ({ forms: all.forms.filter(x => x.client_id === cid), wk: all.wk.filter(x => x.client_id === cid), logs: all.logs.filter(x => x.client_id === cid), diary: all.diary.filter(x => x.client_id === cid) });

  /* ---------- aspetto ---------- */
  const TAG = { todo: ['Da fare', 'cm-todo'], late: ['In ritardo', 'cm-late'], draft: ['Iniziato', 'cm-todo'], done: ['Completato', 'cm-done'], miss: ['Non fatto', 'cm-miss'] };
  if (typeof document !== 'undefined' && !document.getElementById('cmpCss')) {
    const st = document.createElement('style'); st.id = 'cmpCss';
    st.textContent = `.cm-box h2{font-size:18px;margin:0 0 4px}.cm-box>p.note{margin:0 0 10px}
.cm-sum{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.cm-sum span,.cm-sum button{border-radius:99px;padding:6px 12px;font-weight:800;font-size:13px;border:0;font-family:inherit}.cm-sum button{cursor:pointer;min-height:32px}.cm-flash{outline:2px solid var(--blu);outline-offset:2px;border-radius:10px}
.cm-sum .a{background:var(--blu);color:var(--tx-onacc,#fff)}.cm-sum .b{background:#e6f4ea;color:var(--tx-ok,#1b7f3a)}.cm-sum .c{background:#fdecea;color:#b3261e}
.cm-g{border:1px solid var(--line);border-radius:14px;margin:0 0 8px;background:var(--bg)}.cm-g>summary{list-style:none;display:flex;align-items:center;gap:10px;padding:11px 14px;cursor:pointer;font-weight:800}
.cm-g>summary::-webkit-details-marker{display:none}.cm-g>summary .grow{flex:1;min-width:0}.cm-g>summary small{display:block;font-weight:600;color:var(--mut);font-size:12.5px}
.cm-g>summary::after{content:'›';font-size:20px;color:var(--mut);transition:transform .15s}.cm-g[open]>summary::after{transform:rotate(90deg)}
.cm-l{padding:0 10px 10px}.cm-h{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);margin:8px 4px 4px}
.cm-i{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;border-top:1px solid var(--line);background:none;color:inherit;padding:9px 4px;font:inherit;cursor:pointer}
.cm-i:first-of-type{border-top:0}.cm-i .grow{flex:1;min-width:0}.cm-i b{display:block;font-size:14.5px;overflow-wrap:anywhere}.cm-i small{color:var(--mut);font-size:12.5px}
.cm-i .ck{width:26px;height:26px;border-radius:99px;display:grid;place-items:center;flex:none;font-size:14px;font-weight:900;border:2px solid var(--blu);color:var(--blu)}
.cm-i.done .ck{background:var(--tx-ok,#1b7f3a);border-color:var(--tx-ok,#1b7f3a);color:#fff}.cm-i.late .ck{border-color:#b3261e;color:#b3261e}.cm-i.miss .ck{border-color:var(--line);color:var(--mut)}
.cm-t{font-size:11.5px;font-weight:800;border-radius:99px;padding:3px 9px;white-space:nowrap;flex:none}
.cm-todo{background:var(--ice);color:var(--blu)}.cm-done{background:#e6f4ea;color:var(--tx-ok,#1b7f3a)}.cm-late{background:#fdecea;color:#b3261e}.cm-miss{background:transparent;color:var(--mut);border:1px solid var(--line)}
.cm-n{min-width:24px;height:24px;border-radius:99px;display:grid;place-items:center;font-size:12.5px;font-weight:800;padding:0 7px}
.cm-dots{display:flex;gap:5px;padding:2px 4px 8px}.cm-dots i{flex:1;max-width:44px;text-align:center;font-style:normal;font-size:11px;color:var(--mut)}
.cm-dots i b{display:block;height:10px;border-radius:99px;background:var(--line);margin-bottom:3px}.cm-dots i.ok b{background:var(--tx-ok,#1b7f3a)}.cm-dots i.td b{background:var(--blu);opacity:.35}
.cm-tbl{overflow-x:auto}.cm-tbl table{width:100%;border-collapse:collapse;font-size:14px}.cm-tbl th{text-align:left;font-size:12px;color:var(--mut);font-weight:800;padding:8px 10px;white-space:nowrap}
.cm-tbl td{padding:9px 10px;border-top:1px solid var(--line);white-space:nowrap}.cm-tbl tr[data-c]{cursor:pointer}.cm-tbl tr[data-c]:hover td{background:var(--ice)}
.cm-f{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.cm-f button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font-weight:700;cursor:pointer}.cm-f button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
@media(prefers-color-scheme:dark){.cm-done,.cm-sum .b{background:rgba(46,160,67,.18)}.cm-late,.cm-sum .c{background:rgba(179,38,30,.2)}}`;
    document.head.appendChild(st);
  }
  const groupHead = g => {
    let sub;
    if (g.k === 'al') sub = g.planned ? `${g.doneCur} di ${g.planned} fatti in questa settimana` : g.done ? `${g.done} fatti negli ultimi 7 giorni` : 'Nessuna scheda in corso';
    else if (g.k === 'di') sub = `${g.filled} giorni su 7 · oggi ${g.today ? 'compilato' : 'da compilare'}`;
    else if (g.k === 'ck') sub = !g.items.length ? 'Nessun check-in ancora' : g.cur === 'done' ? 'Periodo in corso: compilato' : g.cur ? 'Periodo in corso: da compilare' : `${g.done} compilati`;
    else sub = !g.items.length ? 'Nessuno assegnato' : `${g.todo} da fare · ${g.done} completati${g.late ? ' · ' + g.late + ' in ritardo' : ''}`;
    const n = g.todo ? `<span class="cm-n cm-todo">${g.todo}</span>` : g.items.length ? '<span class="cm-n cm-done">✓</span>' : '';
    return `<span>${g.ic}</span><span class="grow">${g.t}<small>${esc(sub)}</small></span>${n}`;
  };
  const itemHtml = (i, pro, cid) => {
    const tg = TAG[i.st] || TAG.todo;
    const act = i.kind === 'form' || i.kind === 'check' ? `data-cmf="${i.id}"` : i.kind === 'log' ? (pro ? `data-a="log:${cid}:${i.id}"` : `data-cmh="allenamento" data-cml="${i.id}"`) : i.kind === 'wk' ? (pro ? `data-a="wk:${cid}"` : 'data-cmh="allenamento"') : i.kind === 'msg' ? 'data-cmh="messaggi"' : i.kind === 'adj' ? 'data-cmadj="1"' : 'data-cmd="1"';
    return `<button type="button" class="cm-i ${i.st}" ${act}><span class="ck">${i.st === 'done' ? '✓' : i.st === 'late' ? '!' : i.st === 'miss' ? '–' : ''}</span><span class="grow"><b>${esc(i.t)}</b><small>${esc(i.sub)}</small></span>${i.unread ? '<span class="cm-t cm-todo">Da leggere</span>' : ''}<span class="cm-t ${tg[1]}">${tg[0]}</span></button>`;
  };
  function groupBody(g, pro, cid) {
    if (g.k === 'di') {
      const dots = `<div class="cm-dots">${g.days.map(x => `<i class="${x.ok ? 'ok' : x.today ? 'td' : ''}" title="${esc(x.k)}"><b></b>${x.d.toLocaleDateString('it-IT', { weekday: 'narrow' })}</i>`).join('')}</div>`;
      return dots + `<div class="cm-l">${g.items.map(i => itemHtml(i, pro, cid)).join('')}</div>`;
    }
    if (!g.items.length) return `<div class="cm-l"><p class="note" style="margin:4px">${g.k === 'al' ? 'Nessuna scheda in corso questa settimana.' : 'Niente assegnato per ora.'}</p></div>`;
    const todo = g.items.filter(i => i.st === 'todo' || i.st === 'late' || i.st === 'draft'), done = g.items.filter(i => i.st === 'done'), miss = g.items.filter(i => i.st === 'miss');
    return `<div class="cm-l">${todo.length ? `<div class="cm-h">Da fare</div>${todo.map(i => itemHtml(i, pro, cid)).join('')}` : ''}${done.length ? `<div class="cm-h">Completati</div>${done.map(i => itemHtml(i, pro, cid)).join('')}` : ''}${miss.length ? `<div class="cm-h">Non fatti</div>${miss.map(i => itemHtml(i, pro, cid)).join('')}` : ''}</div>`;
  }
  function html(m, opt) {
    const pro = !!opt.pro, cid = opt.cid || '';
    const doneAll = m.groups.reduce((a, g) => a + (g.k === 'di' ? 0 : g.done), 0);
    const tot = m.todo + (opt.extra || 0);
    return `<div class="cm-sum">${tot ? `<button type="button" class="a" data-cmgo="todo">${tot} da fare</button>` : '<span class="b">Niente in sospeso</span>'}${m.late ? `<button type="button" class="c" data-cmgo="late">${m.late} in ritardo</button>` : ''}<button type="button" class="b" data-cmgo="done">${doneAll} completati</button></div>
      ${m.groups.map(g => `<details class="cm-g" data-cmg="${g.k}" ${g.todo || g.unread ? 'open' : ''}><summary>${groupHead(g)}</summary>${groupBody(g, pro, cid)}</details>`).join('')}`;
  }
  const keepOpen = (el, fn) => { const o = new Set([...el.querySelectorAll('details[data-cmg]')].filter(d => d.open).map(d => d.dataset.cmg)), had = el.querySelector('details[data-cmg]'); fn(); if (had) el.querySelectorAll('details[data-cmg]').forEach(d => { d.open = o.has(d.dataset.cmg); }); };

  /* cose a cui rispondere (Tiziano 16/12): messaggi del coach non letti e indicazioni di oggi non ancora viste.
     Solo nel riquadro del cliente; i conteggi dei compiti (coach, Dashboard) non cambiano. */
  async function extrasClient(sb, me) {
    const out = [], today = ymd(new Date());
    try { const r = await sb.from('messages').select('id').eq('client_id', me.id).neq('sender', me.id).is('read_at', null).limit(99); const n = (!r.error && r.data) ? r.data.length : 0;
      if (n) out.push({ st: 'todo', t: n === 1 ? 'Un messaggio del coach da leggere' : n + ' messaggi del coach da leggere', sub: 'Apri la chat e rispondi', kind: 'msg' }); } catch (e) {}
    try { const r = await sb.from('day_adjust').select('id').eq('client_id', me.id).eq('status', 'sent').eq('day', today).is('seen_at', null).limit(1);
      if (!r.error && r.data && r.data.length) out.push({ st: 'todo', t: 'Indicazioni del coach per oggi', sub: 'Leggile e segna «Ok, visto» o rispondi', kind: 'adj' }); } catch (e) {}
    return out;
  }
  /* ---------- cliente: riquadro in Oggi ---------- */
  let cBusy = false, cData = null;
  async function drawClient() {
    const D = window.DC || {}, { sb, me, prof } = D;
    let box = document.getElementById('cmpBox');
    if (!sb || !me || !prof || prof.role === 'pro' || !prof.pro_id) { if (box) box.hidden = true; return; }
    const view = document.getElementById('v-oggi'); if (!view) return;
    if (!box) { box = document.createElement('div'); box.id = 'cmpBox'; box.className = 'c cm-box'; box.setAttribute('data-sec', 'compiti'); box.setAttribute('data-sec-l', 'Da fare e completati'); box.style.margin = '0 0 18px'; box.hidden = true; /* vuoto finché non ci sono i dati (Federica #23) */ }
    // posto: se c'è qualcosa da fare va in cima a Oggi (subito sotto le indicazioni del coach), altrimenti dopo la panoramica
    const place = top => {
      if (top) { const ref = document.getElementById('drOggi') || view.querySelector('p.sub') || view.firstElementChild; if (ref && ref !== box && box.previousElementSibling !== ref) ref.after(box); return; }
      const anchor = view.querySelector('.hero.hmIn') || document.getElementById('hmBox');
      if (anchor && box.previousElementSibling !== anchor) anchor.after(box); else if (!box.parentNode) (view.querySelector('p.sub') || view.firstElementChild).after(box);
    };
    if (!box.parentNode) place(false);
    if (cBusy) return; cBusy = true;
    try {
      const [d, ex] = await Promise.all([load(sb, 'client_id', me.id), extrasClient(sb, me)]);
      cData = d;
      const m = build(cData, new Date());
      // 19/12 Davide: al cliente le sedute col solo nome (senza il nome del programma davanti), come in Allenamento
      if (window.PNAME) m.groups.forEach(g => g.items.forEach(i => { if ((i.kind === 'wk' || i.kind === 'log') && i.t) i.t = PNAME.sess({ name: i.t }, [{ name: i.t }]); }));
      const now = [...ex, ...m.groups.flatMap(g => g.items.filter(i => i.st === 'late' || i.st === 'todo' || i.st === 'draft'))];
      keepOpen(box, () => { box.innerHTML = `<h2>Da fare ancora${now.length ? ` <span class="cm-cnt" aria-label="${now.length} da fare">${now.length}</span>` : ' <small class="cm-ok">tutto fatto</small>'}</h2><p class="note">${now.length ? 'Tocca una voce per farla subito. Sotto trovi tutto quello che ti ha assegnato il coach.' : 'Quello che ti ha assegnato il coach: questionari, check-in, allenamenti della settimana e diario alimentare.'}</p>${now.length ? `<div class="cm-l cm-now" style="padding:0 0 8px">${now.map(i => itemHtml(i, false, '')).join('')}</div>` : ''}${html(m, { pro: false, extra: ex.length })}`; });
      place(now.length > 0);
      box.hidden = false;
    } finally { cBusy = false; }
  }
  /* 19/12 Davide: «Da fare ancora» parte chiuso ogni volta che il cliente entra nella Dashboard (numeretto nel titolo),
     si apre toccando il titolo e resta aperto finché non esce dalla Dashboard. Usa fold.js (chiave della sezione data-sec="compiti"). */
  const CMP_FOLD = 'fold:v1:v-oggi::cmpBox'; // fold.js usa l'id del riquadro come chiave
  const shutOnEntry = () => { try { localStorage.setItem(CMP_FOLD, '1'); } catch (e) {} if (window.FOLD) window.FOLD.scan(); };
  if (typeof document !== 'undefined') {
    if (!document.getElementById('cmCntCss')) { const st = document.createElement('style'); st.id = 'cmCntCss'; st.textContent = '#cmpBox h2 .cm-cnt{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 7px;margin-left:8px;border-radius:12px;background:#e5484d;color:#fff;font-size:14px;font-weight:700;vertical-align:middle;line-height:1}#cmpBox h2 .cm-ok{font-size:13px;font-weight:500;opacity:.6;margin-left:6px}'; document.head.appendChild(st); }
    shutOnEntry();
    let wasOggi = location.hash.startsWith('#oggi') || location.hash === '' || location.hash === '#';
    addEventListener('hashchange', () => { const isOggi = location.hash.startsWith('#oggi') || location.hash === '' || location.hash === '#'; if (isOggi && !wasOggi) shutOnEntry(); wasOggi = isOggi; });
  }
  // conteggi in alto («N da fare», «in ritardo», «completati»): toccandoli si aprono i gruppi giusti e si arriva alla prima voce
  if (typeof document !== 'undefined') document.addEventListener('click', e => {
    const go = e.target.closest('[data-cmgo]'); if (!go) return;
    const box = go.closest('#cmpBox,#caCmp,.cm-box') || go.parentElement.parentElement;
    const k = go.dataset.cmgo, sel = k === 'done' ? '.cm-i.done' : k === 'late' ? '.cm-i.late' : '.cm-i.todo,.cm-i.late,.cm-i.draft';
    box.querySelectorAll('details[data-cmg]').forEach(dt => { if (dt.querySelector(sel)) dt.open = true; });
    const first = [...box.querySelectorAll(sel)].find(x => x.offsetParent);
    if (first) { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); first.classList.add('cm-flash'); setTimeout(() => first.classList.remove('cm-flash'), 1800); }
  });
  if (typeof document !== 'undefined') document.addEventListener('click', async e => {
    const box = e.target.closest('#cmpBox'); if (!box) return;
    const f = e.target.closest('[data-cmf]'), h = e.target.closest('[data-cmh]'), d = e.target.closest('[data-cmd]');
    if (f) {
      const D = window.DC || {}; const r = await D.sb.from('form_assign').select('*').eq('id', +f.dataset.cmf).maybeSingle().then(x => x, () => ({}));
      const isPro = ((D.prof || {}).role === 'pro'); // r209: il professionista apre le risposte; #checkin è solo del cliente (per il pro era una pagina vuota)
      if (isPro && window.XFORMS && XFORMS.open) { if (await XFORMS.open(+f.dataset.cmf)) return; try { sessionStorage.setItem('xfOpen', f.dataset.cmf); } catch (x) {} location.hash = '#anamnesi'; return; }
      if (r && r.data && window.XFORMS) return window.XFORMS.fill(r.data);
      location.hash = r && r.data && r.data.period_key && !isPro ? '#checkin' : '#anamnesi'; return;
    }
    if (h) { if (h.dataset.cml) try { sessionStorage.setItem('trOpenLog', h.dataset.cml); } catch (x) {} location.hash = '#' + h.dataset.cmh; if (h.dataset.cml) setTimeout(() => dispatchEvent(new CustomEvent('dc-trfocus')), 60); return; } // allenamento completato: si apre quello, modificabile
    if (e.target.closest('[data-cmadj]')) { const t = document.getElementById('drOggi'); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); t.classList.add('cm-flash'); setTimeout(() => t.classList.remove('cm-flash'), 1800); const i = t.querySelector('#drRp'); if (i) setTimeout(() => i.focus({ preventScroll: true }), 500); } return; }

    if (d) { location.hash = '#nutrizione'; setTimeout(() => { const b = document.querySelector('#nSeg button[data-n="dia"]'); if (b) b.click(); }, 120); }
  });

  /* ---------- coach: scheda del cliente ---------- */
  async function mountClient(el, cid) {
    const D = window.DC || {}; if (!el || !D.sb) return;
    // ultima versione vista subito (IndexedDB), poi i dati aggiornati; se il server non risponde resta quella
    const ck = 'cmpC:' + cid, S = typeof window !== 'undefined' && window.SWR;
    let data = S ? await S.get(ck).catch(() => null) : null;
    const paint = d => { if (!el.isConnected) return; const m = build(d, new Date(), { pro: true }); el.innerHTML = `<h3>Da fare e completati</h3><p class="note" style="margin:0 0 8px">${m.lastDone ? 'Ultima cosa completata: ' + fmtDW(m.lastDone) : 'Ancora niente completato.'}</p>${html(m, { pro: true, cid })}`; };
    if (data) paint(data); else el.innerHTML = '<h3>Da fare e completati</h3><p class="note">Carico…</p>';
    const fresh = await load(D.sb, 'client_id', cid);
    if (fresh.bad && data) return;
    if (S) S.set(ck, fresh);
    if (!data || !S.same(data, fresh)) paint(fresh);
  }
  if (typeof document !== 'undefined') document.addEventListener('click', e => {
    const el = e.target.closest('#caCmp,#caCmpAll'); if (!el) return;
    { const cf = e.target.closest('[data-cmf]'); if (cf) { if (window.XFORMS && XFORMS.open) { XFORMS.open(+cf.dataset.cmf).then(ok => { if (!ok) location.hash = '#anamnesi'; }); return; } location.hash = '#anamnesi'; return; } } // r209: il questionario di quel cliente
    if (e.target.closest('[data-cmd]')) { const b = document.querySelector('#caCl .caSeg [data-t="dia"]'); if (b) b.click(); return; }
    const f = e.target.closest('[data-cmfl]'); if (f) { A.f = f.dataset.cmfl; drawAll(el); }
  });

  /* ---------- coach: tutti i clienti (Dashboard) ---------- */
  const A = { f: 'all', data: null, at: 0 };
  async function mountAll(el, clients) {
    const D = window.DC || {}; if (!el || !D.sb || !D.me) return;
    A.clients = (clients || []).map(c => ({ id: c.id, name: c.name }));
    if (A.data && Date.now() - A.at < 60e3) return drawAll(el);
    const ck = 'cmpA:' + D.me.id, S = window.SWR;
    if (!A.data && S) { A.data = await S.get(ck).catch(() => null); if (A.data && el.isConnected) drawAll(el); }
    if (!A.data && !el.innerHTML) el.innerHTML = '<h2 style="font-size:18px">Compiti dei clienti</h2><p class="note">Carico…</p>';
    const fresh = await load(D.sb, 'pro_id', D.me.id);
    if (fresh.bad && A.data) return; // server lento o in errore: resta l'ultima tabella vista
    const same = A.data && S && S.same(A.data, fresh);
    A.data = fresh; A.at = Date.now(); if (S) S.set(ck, fresh);
    if (el.isConnected && !same) drawAll(el);
  }
  const cell = (n, cls) => `<span class="cm-t ${cls}">${n}</span>`;
  function drawAll(el) {
    const now = new Date();
    const rows = (A.clients || []).map(c => ({ c, m: build(split(A.data, c.id), now, { pro: true }) }));
    const shown = rows.filter(r => A.f === 'all' ? true : A.f === 'todo' ? r.m.todoA > 0 : A.f === 'late' ? r.m.late > 0 || r.m.groups[1].cur === 'todo' : r.m.todoA === 0);
    const tot = rows.reduce((a, r) => a + r.m.todoA, 0);
    const f = (k, l) => `<button type="button" data-cmfl="${k}" class="${A.f === k ? 'on' : ''}">${l}</button>`;
    el.innerHTML = `<h2 style="font-size:18px">Compiti dei clienti</h2><p class="note" style="margin:0 0 8px">Per ogni cliente: cosa ha da fare e cosa ha completato. ${tot} cose assegnate ancora da fare in tutto. Tocca un cliente per aprire la sua scheda.</p>
      <div class="cm-f">${f('all', 'Tutti')}${f('todo', 'Con cose da fare')}${f('late', 'In ritardo o check-in mancante')}${f('ok', 'Tutto fatto')}</div>
      ${shown.length ? `<div class="c cm-tbl" style="padding:6px 8px"><table><tr><th>Cliente</th><th>Questionari</th><th>Check-in</th><th>Allenamenti settimana</th><th>Diario 7 gg</th><th>Ultimo completato</th></tr>
      ${shown.map(({ c, m }) => { const [q, ck, al, di] = m.groups;
        return `<tr data-c="${c.id}"><td><b>${esc(c.name || 'Senza nome')}</b></td>
        <td>${q.items.length ? (q.todo ? cell(q.todo + ' da fare', q.late ? 'cm-late' : 'cm-todo') + ' ' : '') + cell(q.done + ' fatti', 'cm-done') + (q.unread ? ' ' + cell(q.unread + ' da leggere', 'cm-todo') : '') : '<span class="note">–</span>'}</td>
        <td>${ck.cur === 'done' ? cell('Compilato', 'cm-done') : ck.cur ? cell('Da compilare', 'cm-todo') : ck.items.length ? cell('Nessuno aperto', 'cm-miss') : '<span class="note">–</span>'}</td>
        <td>${al.planned ? cell(al.doneCur + ' / ' + al.planned, al.doneCur >= al.planned ? 'cm-done' : 'cm-todo') : al.done ? cell(al.done + ' fatti', 'cm-done') : '<span class="note">–</span>'}</td>
        <td>${cell(di.filled + ' / 7', di.filled >= 5 ? 'cm-done' : di.filled ? 'cm-todo' : 'cm-miss')}</td>
        <td>${m.lastDone ? fmtDW(m.lastDone) : '<span class="note">mai</span>'}</td></tr>`; }).join('')}</table></div>` : '<p class="note">Nessun cliente con questo filtro.</p>'}`;
  }

  const api = { build, isPending, periodKey, load, split, html, drawClient, mountClient, mountAll };
  if (typeof window !== 'undefined') {
    window.COMPITI = api;
    addEventListener('dc-auth', drawClient);
    addEventListener('dc-forms', () => drawClient()); // r145: questionario appena inviato
    addEventListener('hashchange', () => { if (location.hash === '#oggi' || location.hash === '') drawClient(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && (location.hash === '#oggi' || location.hash === '')) drawClient(); });
    if (window.DC) drawClient();
  }
  if (typeof module !== 'undefined') module.exports = api;
})();
