/* Calendario del cliente condiviso con il coach e usato dall'AI (step 42, tabella client_cal). window.CALCLI.
   Cliente: in Appuntamenti (dentro #csBox di calsync.js) sceglie cosa condividere: niente, solo occupato (orari senza
   titoli: il database li toglie comunque) o tutto; a parte, se l'AI può usarlo (serve anche il consenso AI).
   Gli impegni da 7 giorni fa a 21 avanti si caricano da soli ogni volta che l'app rilegge il calendario.
   In Oggi vede "La tua giornata": pasti, allenamento, integratori e spesa adattati agli impegni del giorno.
   Coach: tab "Calendario" nella scheda cliente, settimana per settimana, con gli stessi adattamenti per giorno
   e un tasto che chiede a Dave di proporre le modifiche ai piani (Dave lo riceve solo con il consenso AI).
   Il motore (CALCLI.plan / week) è puro e senza DOM: gira anche in Node per i test. */
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const DAY = 864e5;
  const pad = n => String(n).padStart(2, '0');
  const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const toMin = s => { const m = /(\d{1,2})[:.](\d{2})/.exec(String(s || '')); return m ? Math.min(1439, +m[1] * 60 + +m[2]) : null; };
  const fmt = m => pad(Math.floor(m / 60) % 24) + ':' + pad(Math.round(m % 60));
  const isoDay = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const minOf = (d, d0) => Math.round((d - d0) / 6e4);
  const asDate = (v, allDay) => v instanceof Date ? v : allDay ? new Date(String(v).slice(0, 10) + 'T00:00:00') : new Date(v);

  /* ======================= MOTORE ======================= */
  const OUT = /ristorante|cena fuori|pranzo fuori|aperitivo|festa|compleanno|matrimonio|battesimo|comunione|cena con|pranzo con|sushi|pizza/i;
  const TRAVEL = /volo|aereo|aeroporto|viaggio|trasferta|treno|hotel|check.?in|vacanza|ferie|partenza|rientro/i;
  const SPORT = /palestra|allenamento|corsa|calcio|padel|tennis|nuoto|piscina|crossfit|yoga|pilates|bici|spinning|partita|gara/i;
  const MEDIC = /esami? del sangue|prelievo|analisi|digiuno|visita/i;
  const mealName = (m, i) => m.n || m.name || m.nome || 'Pasto ' + (i + 1);

  // impegni di un giorno → blocchi occupati in minuti dalla mezzanotte (0-1440), uniti se si sovrappongono
  function blocks(evs, day) {
    const d0 = new Date(day); d0.setHours(0, 0, 0, 0); const d1 = new Date(+d0 + DAY);
    const L = [], all = [];
    (evs || []).forEach(e => {
      if (!e || e.free) return; const s = asDate(e.s, e.allDay); let en = asDate(e.e || e.s, e.allDay); if (e.allDay && en <= s) en = new Date(+s + DAY);
      if (!(s < d1 && en > d0)) return;
      if (e.allDay || (en - s) >= 20 * 36e5) { all.push(e); return; }
      L.push({ a: Math.max(0, minOf(s, d0)), b: Math.min(1440, minOf(en, d0)), t: e.t || '', loc: e.loc || '' });
    });
    L.sort((x, y) => x.a - y.a);
    const M = []; L.forEach(x => { const p = M[M.length - 1]; if (p && x.a <= p.b) { p.b = Math.max(p.b, x.b); p.t = [p.t, x.t].filter(Boolean).join(' + '); } else M.push({ ...x }); });
    return { list: L, merged: M, allDay: all };
  }
  function gaps(M, from, to) {
    const G = []; let t = from;
    M.forEach(x => { if (x.b <= from || x.a >= to) return; if (x.a > t) G.push({ a: t, b: Math.min(x.a, to) }); t = Math.max(t, x.b); });
    if (t < to) G.push({ a: t, b: to }); return G.filter(g => g.b - g.a >= 15);
  }
  const busyAt = (M, m, pad0 = 0) => M.find(x => m >= x.a - pad0 && m < x.b + pad0);
  // primo orario libero vicino a "want" per "dur" minuti, entro ±maxShift, nella finestra sveglia-letto
  function nearFree(M, want, dur, maxShift, from, to) {
    for (let d = 0; d <= maxShift; d += 5) for (const s of d ? [want - d, want + d] : [want]) {
      if (s < from || s + dur > to) continue;
      if (!M.some(x => x.a < s + dur && x.b > s)) return s;
    }
    return null;
  }

  /* ctx: { meals:[{n,t}], supps:[{name,timing}], train:{from,to}|null, trainDur, wake:'07:00', bed:'23:00',
           shopTrip: Date|null, shopDur, titles: bool (false = il coach vede solo occupato) } */
  function plan(evs, day, ctx = {}) {
    const B = blocks(evs, day), M = B.merged, titles = ctx.titles !== false;
    const wake = toMin(ctx.wake) ?? 420, bed = toMin(ctx.bed) ?? 1380, dur = +ctx.trainDur || 60;
    const busyMin = M.reduce((a, x) => a + Math.max(0, Math.min(x.b, bed) - Math.max(x.a, wake)), 0);
    const free = gaps(M, wake, bed);
    const items = [], tags = [];
    const T = s => titles ? s : '';
    const txt = [...B.list.map(x => x.t + ' ' + x.loc), ...B.allDay.map(e => (e.t || '') + ' ' + (e.loc || ''))].join(' | ');
    if (titles && TRAVEL.test(txt)) tags.push('viaggio');
    if (busyMin >= 8 * 60) tags.push('giornata piena');
    else if (!M.length && !B.allDay.length) tags.push('giornata libera');
    const first = M[0], last = M[M.length - 1];

    // allenamento: la fascia libera più adatta (dentro la finestra del ritmo circadiano se c'è)
    const tw = ctx.train ? { a: toMin(ctx.train.from), b: toMin(ctx.train.to) } : null;
    const sportEv = titles ? B.list.find(x => SPORT.test(x.t)) : null;
    let tr = null;
    if (sportEv) { tr = { a: sportEv.a, b: sportEv.b, own: true }; items.push({ k: 'train', title: 'Allenamento già in calendario', text: `${fmt(sportEv.a)}-${fmt(sportEv.b)} ${sportEv.t}: conta come sessione del giorno, regola il carico della scheda di conseguenza.`, a: sportEv.a, b: sportEv.b }); }
    else {
      const tfree = gaps(M, Math.max(wake, 330), bed - 60); // niente allenamento nell'ultima ora prima di dormire
      const ok = tfree.filter(g => g.b - g.a >= dur + 15);
      const score = g => { const mid = (g.a + g.b) / 2; let s = 0; if (tw && tw.a != null) { const ov = Math.min(g.b, tw.b) - Math.max(g.a, tw.a); s += ov >= dur ? 1000 : ov > 0 ? 500 + ov : -Math.min(Math.abs(mid - tw.a), Math.abs(mid - tw.b)); } else s += mid >= 960 && mid <= 1200 ? 300 : mid >= 600 && mid <= 780 ? 150 : 0; if (g.a < 360 || g.b > 1350) s -= 400; return s; };
      const g = ok.sort((x, y) => score(y) - score(x))[0];
      if (g) {
        let a = g.a + 10; if (tw && tw.a != null && Math.min(g.b, tw.b) - Math.max(g.a, tw.a) >= dur) a = Math.max(g.a + 10, tw.a);
        a = Math.min(a, g.b - dur - 5); tr = { a, b: a + dur };
        items.push({ k: 'train', title: 'Finestra per allenarti', text: `${fmt(tr.a)}-${fmt(tr.b)}${tw && tw.a != null && tr.a >= tw.a && tr.b <= tw.b + 15 ? ', dentro la tua fascia migliore' : ''}${(g.b - g.a) >= dur + 60 ? ` (libero dalle ${fmt(g.a)} alle ${fmt(g.b)})` : ''}.`, a: tr.a, b: tr.b });
      } else {
        const g2 = tfree.filter(x => x.b - x.a >= 35).sort((x, y) => (y.b - y.a) - (x.b - x.a))[0];
        if (g2) { tr = { a: g2.a + 5, b: g2.a + 5 + Math.min(45, g2.b - g2.a - 10) }; items.push({ k: 'train', title: 'Giornata stretta: versione breve', text: `Solo ${tr.b - tr.a} minuti liberi (${fmt(tr.a)}-${fmt(tr.b)}): esercizi principali, 2 serie di qualità, niente accessori.`, a: tr.a, b: tr.b }); }
        else items.push({ k: 'train', title: 'Niente spazio per allenarti', text: 'Sposta la sessione al primo giorno libero e oggi fai 10-15 minuti di camminata o mobilità tra un impegno e l\'altro.' });
      }
    }

    // pasti: quelli che cadono dentro un impegno si spostano nel buco libero più vicino
    const meals = (ctx.meals || []).map((m, i) => ({ n: mealName(m, i), t: toMin(m.t ?? m.time ?? m.ora) })).filter(m => m.t != null);
    meals.forEach(m => {
      const b = busyAt(M, m.t, 5); if (!b) return;
      const s = nearFree(M, m.t, 20, 150, wake, bed);
      const who = T(b.t) ? ` (${b.t})` : '';
      if (s != null) items.push({ k: 'meal', title: `${m.n}: ${fmt(m.t)} → ${fmt(s)}`, text: `Alle ${fmt(m.t)} sei impegnato dalle ${fmt(b.a)} alle ${fmt(b.b)}${who}. ${s < m.t ? 'Anticipa' : 'Sposta'} alle ${fmt(s)}, stesse quantità.`, a: s, b: s + 20, meal: m.n, from: m.t, to: s });
      else items.push({ k: 'meal', title: `${m.n}: da portare con te`, text: `Alle ${fmt(m.t)} sei impegnato e non c'è un buco vicino: prepara il pasto in un contenitore o usa un'alternativa pronta (yogurt greco e frutta, panino integrale con proteine).`, a: m.t, meal: m.n, carry: true });
    });
    if (tr && meals.length) {
      const post = meals.filter(m => m.t >= tr.b - 15).sort((a, b) => a.t - b.t)[0];
      if (post && post.t - tr.b <= 150) items.push({ k: 'meal', title: `${post.n} dopo l'allenamento`, text: `È il pasto dopo la sessione: lì vanno la quota più alta di carboidrati e 25-40 g di proteine.`, a: post.t, b: post.t + 30, meal: post.n });
      else if (!post || post.t - tr.b > 150) { const st2 = Math.min(bed - 30, tr.b + 30); items.push({ k: 'meal', title: 'Spuntino dopo l\'allenamento', text: `Il pasto successivo arriva tardi: alle ${fmt(st2)} uno spuntino con proteine e carboidrati.`, a: st2, b: st2 + 15, meal: 'Spuntino' }); }
    }
    if (titles && OUT.test(txt)) { const ev = B.list.find(x => OUT.test(x.t)); items.push({ k: 'meal', title: 'Pasto fuori casa', a: ev ? ev.a : 1200, b: ev ? ev.b : 1260, text: `${ev ? fmt(ev.a) + ' ' + ev.t + ': ' : ''}scegli una porzione di proteine e verdure, un solo piatto di carboidrati, tieni più leggeri gli altri pasti del giorno.` }); }
    if (titles && MEDIC.test(txt)) items.push({ k: 'info', title: 'Esami o visita', a: first ? first.a : wake, b: first ? first.b : wake + 30, text: 'Se servono a digiuno, salta colazione e integratori del mattino e spostali subito dopo.' });

    // integratori: legati all'allenamento, alla sera o a un orario che cade in un impegno
    (ctx.supps || []).forEach(s => {
      const w = String(s.timing || s.when || ''), nm = s.name || s.n || 'Integratore';
      if (/pre.?(work|allen)|prima dell.?allen/i.test(w) && tr) items.push({ k: 'supp', title: `${nm} alle ${fmt(Math.max(wake, tr.a - 30))}`, text: `Va preso prima dell'allenamento, che oggi è alle ${fmt(tr.a)}.`, a: tr.a - 30 });
      else if (/post.?(work|allen)|dopo l.?allen/i.test(w) && tr) items.push({ k: 'supp', title: `${nm} alle ${fmt(tr.b + 10)}`, text: 'Subito dopo la sessione di oggi.', a: tr.b + 10 });
      else { const t = toMin(w); const b = t != null && busyAt(M, t, 0); if (b) { const s2 = nearFree(M, t, 5, 120, wake, bed); if (s2 != null) items.push({ k: 'supp', title: `${nm}: ${fmt(t)} → ${fmt(s2)}`, text: `Alle ${fmt(t)} sei impegnato: prendilo alle ${fmt(s2)}.`, a: s2 }); } }
    });

    // carico della giornata
    if (first && first.a < wake + 30) items.push({ k: 'info', title: `Si parte presto (${fmt(first.a)})`, a: Math.max(wake - 30, first.a - 45), b: first.a, text: 'Colazione già pronta dalla sera prima, o uno shake con frutta da bere in viaggio.' });
    if (last && last.b > 1260) items.push({ k: 'info', title: `Impegno serale fino alle ${fmt(last.b)}`, a: Math.max(wake, last.a - 60), b: last.a, text: 'Cena prima dell\'impegno o leggera dopo, niente caffeina dopo le 15, luci basse appena rientri.' });
    if (busyMin >= 8 * 60) items.push({ k: 'info', title: 'Giornata piena: prepara pasti e spuntino', a: Math.max(360, wake - 30), b: wake, text: `${Math.floor(busyMin / 60)} ore di impegni: pasti preparati la sera prima, una borraccia sempre con te, uno spuntino proteico in borsa.` });
    if (tags.includes('viaggio')) items.push({ k: 'info', title: 'Giorno di viaggio: acqua e spuntino proteico', a: first ? Math.max(360, first.a - 30) : wake, b: first ? first.a : wake + 15, text: 'Acqua e uno spuntino proteico con te, cammina 5 minuti ogni ora seduto, allenamento leggero o recupero.' });

    // spesa programmata che cade in un impegno
    if (ctx.shopTrip) { const st = new Date(ctx.shopTrip); if (isoDay(st) === isoDay(day)) { const t = st.getHours() * 60 + st.getMinutes(), sd = +ctx.shopDur || 60; if (M.some(x => x.a < t + sd && x.b > t)) { const s = nearFree(M, t, sd, 240, wake, bed); items.push({ k: 'shop', title: s != null ? `Spesa: ${fmt(t)} → ${fmt(s)}` : 'Spesa da spostare', text: s != null ? `Alle ${fmt(t)} sei impegnato: alle ${fmt(s)} hai ${sd} minuti liberi.` : 'Oggi non c\'è un buco abbastanza lungo: spostala a domani o ordinala online.', a: s }); } } }

    const order = { train: 1, meal: 2, supp: 3, shop: 4, info: 5 };
    items.sort((x, y) => (order[x.k] - order[y.k]) || ((x.a ?? 9999) - (y.a ?? 9999)));
    return { day: isoDay(day), busy: B.list.map(x => ({ a: x.a, b: x.b, t: titles ? x.t : '' })), allDay: B.allDay.map(e => titles ? (e.t || 'Tutto il giorno') : 'Tutto il giorno'), busyMin, free, tags, train: tr, items };
  }

  // settimana: giorno migliore per spesa e preparazione pasti, pasti da portare → proposte per la lista spesa
  function week(evs, from, ctx = {}, n = 7) {
    const days = [...Array(n).keys()].map(k => { const d = new Date(from); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + k); return plan(evs, d, ctx); });
    const out = [];
    const ev = days.map(p => ({ p, ev: (p.free.reduce((a, g) => a + Math.max(0, g.b - Math.max(g.a, 990)), 0)) }));
    const best = ev.filter(x => x.ev >= 90).sort((a, b) => b.ev - a.ev)[0];
    if (best) { const d = new Date(best.p.day + 'T12:00:00'); out.push({ k: 'shop', title: 'Spesa e preparazione pasti', text: `${d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' })} è la sera più libera (${Math.round(best.ev / 60 * 10) / 10} h dopo le 16:30): spesa e cucina per i 2-3 giorni dopo.`, day: best.p.day }); }
    const carry = days.filter(p => p.items.some(i => i.carry) || p.tags.includes('giornata piena'));
    const shop = [];
    if (carry.length) { shop.push(['Yogurt greco', carry.length, 'vasetti'], ['Frutta da portare', carry.length * 2, 'pz'], ['Gallette o pane integrale', 1, 'conf.'], ['Tonno o legumi in scatola', carry.length, 'scatole']);
      out.push({ k: 'shop', title: `${carry.length} ${carry.length === 1 ? 'giorno' : 'giorni'} con pasti fuori o di corsa`, text: `${carry.map(p => new Date(p.day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' })).join(', ')}: in lista spesa alimenti da portare con te e contenitori.` }); }
    const trav = days.filter(p => p.tags.includes('viaggio'));
    if (trav.length) { shop.push(['Barrette proteiche', trav.length * 2, 'pz'], ['Frutta secca', 1, 'busta']); out.push({ k: 'info', title: 'Viaggi in settimana', text: `${trav.map(p => new Date(p.day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' })).join(', ')}: snack proteici da viaggio e allenamento leggero quel giorno.` }); }
    const noTrain = days.filter(p => p.items.some(i => i.k === 'train' && /Niente spazio/.test(i.title))).length;
    if (noTrain >= 2) out.push({ k: 'train', title: `${noTrain} giorni senza spazio per allenarti`, text: 'Conviene ridurre le sessioni della settimana o passare a sedute più brevi (35-45 min).' });
    return { days, out, shop };
  }

  // riassunto per l'AI: niente nomi propri se il cliente condivide solo gli orari
  function aiView(evs, ctx, titles) {
    const W = week(evs, new Date(), { ...ctx, titles }, 7);
    return { nota: 'Calendario del cliente condiviso con il suo consenso. Usalo per adattare orari di pasti, allenamento, integratori, spesa e carico della settimana; ogni modifica ai piani passa dal professionista.' + (titles ? '' : ' Il cliente condivide solo gli orari, non i titoli.'),
      giorni: W.days.map(p => ({ giorno: new Date(p.day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'short' }), occupato: p.busy.map(b => fmt(b.a) + '-' + fmt(b.b) + (b.t ? ' ' + b.t.slice(0, 60) : '')), tutto_il_giorno: p.allDay, ore_occupate: Math.round(p.busyMin / 6) / 10, etichette: p.tags, adattamenti: p.items.map(i => i.title + ': ' + i.text) })),
      settimana: W.out.map(i => i.title + ': ' + i.text) };
  }

  // r241: dal piano del giorno agli impegni da mettere nel calendario (solo quelli con un orario preciso)
  // → [{ k, title, a, b, note }] in minuti dalla mezzanotte; "existing" = impegni già in calendario quel giorno (niente doppioni)
  function proposals(p, existing, ctx = {}) {
    const out = [], have = (existing || []).map(e => String(e.t || e.title || '').toLowerCase());
    const push = (k, title, a, b, note) => { if (a == null || !(b > a)) return; a = Math.max(0, Math.round(a)); b = Math.min(1439, Math.round(b)); if (b <= a) return;
      if (have.some(h => h && h === title.toLowerCase())) return; if (out.some(o => o.title === title && o.a === a)) return; out.push({ k, title, a, b, note: note || '' }); };
    (p.items || []).forEach(i => {
      if (i.k === 'train' && /già in calendario/i.test(i.title)) return;
      if (i.k === 'train' && i.a != null) push('train', /breve/i.test(i.title) ? 'Allenamento (versione breve)' : 'Allenamento', i.a, i.b, i.text);
      else if (i.k === 'meal' && i.to != null) push('meal', `${i.meal} (spostato dalle ${fmt(i.from)})`, i.to, i.to + 30, i.text);
      else if (i.k === 'meal' && i.carry) push('meal', `${i.meal}: da portare con te`, i.a, i.a + 15, i.text);
      else if (i.k === 'supp' && i.a != null) push('supp', i.title.replace(/: \d\d:\d\d → /, ' alle ').replace(/^(.*?) alle (\d\d:\d\d)$/, '$1'), i.a, i.a + 10, i.text);
      else if (i.k === 'shop' && i.a != null) push('shop', 'Spesa', i.a, i.a + 60, i.text);
      else if (i.a != null) push(i.k, i.title.replace(/: \d\d:\d\d → \d\d:\d\d$/, '').replace(/ fino alle \d\d:\d\d$/, ''), i.a, i.b || i.a + 15, i.text);
    });
    // r268: inseribili anche pasti e integratori normali del piano, non solo quelli spostati: sceglie l'utente con le spunte
    (ctx.meals || []).forEach((m, i) => { const t = toMin(m.t ?? m.time ?? m.ora), nm = mealName(m, i); if (t == null || out.some(o => o.k === 'meal' && o.title.toLowerCase().startsWith(nm.toLowerCase()))) return;
      push('meal', nm, t, t + 30, 'Pasto del piano alimentare, quantità come da piano.'); });
    (ctx.supps || []).forEach(s2 => { const nm = s2.name || s2.n || 'Integratore'; if (out.some(o => o.k === 'supp' && o.title.toLowerCase().startsWith(nm.toLowerCase()))) return;
      const w = String(s2.timing || s2.when || ''); let t = toMin(w);
      if (t == null) t = /sera|prima di dormire|notte/i.test(w) ? 1320 : /mattina|colazione|risveglio/i.test(w) ? 480 : /pranzo/i.test(w) ? 780 : /cena/i.test(w) ? 1200 : null;
      if (t != null) push('supp', nm, t, t + 10, (s2.dose ? s2.dose + ' · ' : '') + (w || 'Come da piano integrazione.')); });
    return out.sort((x, y) => x.a - y.a);
  }

  const ENGINE = { plan, week, aiView, blocks, gaps, toMin, fmt, proposals };
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
  if (typeof document === 'undefined') { root.CALCLI = ENGINE; return; }

  /* ======================= APP ======================= */
  const $ = id => document.getElementById(id);
  const dc = () => root.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const LV = { off: 'Non condiviso', busy: 'Solo orari', full: 'Tutto' };
  document.head.insertAdjacentHTML('beforeend', `<style>
.ccx{display:grid;gap:10px}.ccx h3{margin:0;font-size:16px}.ccx .note,.ccx small{color:var(--mut)}
.ccx .ccOpt{display:grid;gap:6px}.ccx label.o{display:flex;gap:8px;align-items:flex-start;font-size:14px;line-height:1.35}.ccx label.o input{width:auto;min-height:0;margin-top:3px}
.ccWk{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.ccD{border:1px solid var(--line);border-radius:14px;padding:10px;background:var(--bg);display:grid;gap:6px;align-content:start}.ccD.t{border-color:var(--blu);box-shadow:0 0 0 1px var(--blu)}
.ccD>b{font-size:14px;text-transform:capitalize;display:flex;justify-content:space-between;gap:6px}.ccD>b span{font-weight:600;color:var(--mut);font-size:12px;text-transform:none}
.ccB{font-size:12.5px;padding:3px 7px;border-radius:7px;background:#eef0f3;color:#2a2f38;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ccB.ad{background:var(--ice)}
.ccI{font-size:13px;line-height:1.35;border-left:3px solid var(--blu);padding:2px 0 2px 8px}.ccI b{display:block;font-size:13px}
.ccI.k-meal{border-color:#1f9d6b}.ccI.k-supp{border-color:#8b5cf6}.ccI.k-shop{border-color:#e8772e}.ccI.k-info{border-color:#9aa3af}
.ccTag{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:99px;background:var(--ice);margin-right:4px}
.ccNav{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.ccNav button{min-height:36px}
#ccOggi .ccI{margin-top:6px}
.ccG{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--ice);display:grid;gap:6px}.ccG.on{background:var(--bg);border-color:#22a06b}.ccG .btn{min-height:40px}
.ccAdd{font-size:12.5px;min-height:32px;padding:4px 10px;margin-top:4px}.ccI .ccAdd{display:inline-flex}
.ccPr{display:grid;gap:8px}.ccPr label{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--bg);font-size:14px;line-height:1.35}.ccPr label input{width:auto;min-height:0;margin-top:3px}.ccPr label b{display:block}
.ccMine{display:grid;gap:6px}.ccMine div{display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:13.5px;border-left:3px solid #7c5cff;padding:2px 0 2px 8px}
#ccGv{margin-top:4px}
.ccHead{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap}
.ccTrack{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;border-radius:14px}
.ccTrack::-webkit-scrollbar{display:none}
.ccSlide{flex:0 0 100%;scroll-snap-align:start;scroll-snap-stop:always;box-sizing:border-box;padding:2px}
.ccSlide .ccD{min-height:100%}
.ccDots{display:flex;gap:6px;justify-content:center;align-items:center;flex-wrap:wrap}
.ccDots button{width:28px;height:28px;min-height:28px;padding:0;border-radius:99px;font-size:11px;font-weight:700}
.ccDots button.on{background:var(--blu);color:var(--tx-onacc,#fff)}
.ccUpd{font-size:12px;color:var(--mut)}
</style>`);

  let ROW = null, ROWat = 0, MISSING = false;
  const myKey = () => 'ccRow:' + ((dc().me || {}).id || '');
  async function myRow(force) {
    const { sb, me } = dc(); if (!sb || !me) return null;
    if (!force && ROW && ROW.client_id === me.id && Date.now() - ROWat < 10 * 6e4) return ROW;
    const r = await sb.from('client_cal').select('*').eq('client_id', me.id).maybeSingle(); // '*': coach_edit (step 69) può non esserci ancora
    if (r.error) { MISSING = /client_cal|does not exist|schema cache|PGRST205/i.test(r.error.message || ''); return null; }
    MISSING = false; ROW = r.data ? { ...r.data, events: undefined } : { client_id: me.id, level: 'off', ai: false, coach_edit: false }; ROWat = Date.now();
    try { localStorage.setItem(myKey(), JSON.stringify({ level: ROW.level, ai: ROW.ai })); } catch (e) {}
    return ROW;
  }
  const cachedRow = () => { try { return JSON.parse(localStorage.getItem(myKey()) || 'null'); } catch (e) { return null; } };

  // impegni dal calendario collegato (telefono o iCal) → client_cal, solo se condiviso e solo se cambiati
  let upl = null;
  async function upload(force) {
    const { sb, me } = dc(); if (!sb || !me || isPro() || upl) return upl;
    const CS = root.CALSYNC; if (!CS || !CS.events) return;
    upl = (async () => {
      try {
        const row = await myRow(); if (!row || row.level === 'off') return;
        const ev = await CS.events(); if (!CS.linked()) return; const t0 = Date.now() - 7 * DAY, t1 = Date.now() + 21 * DAY;
        const L = (ev || []).filter(e => !e.free).map(e => { const s = asDate(e.s, e.allDay), en = asDate(e.e || e.s, e.allDay); return { s, en, e }; })
          .filter(x => x.en > t0 && x.s < t1).sort((a, b) => a.s - b.s).slice(0, 400)
          .map(({ s, en, e }) => { const o = { s: s.toISOString(), e: en.toISOString() }; if (e.allDay) o.allDay = true; if (row.level === 'full') { if (e.t) o.t = String(e.t).slice(0, 120); if (e.loc) o.loc = String(e.loc).slice(0, 120); } return o; });
        const sig = row.level + ':' + JSON.stringify(L).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7), k = 'ccSig:' + me.id;
        const at = +localStorage.getItem(k + ':at') || 0;
        if (!force && localStorage.getItem(k) === sig && Date.now() - at < 6 * 36e5) return;
        const r = await sb.from('client_cal').update({ events: L, synced_at: new Date().toISOString() }).eq('client_id', me.id);
        if (r.error) return;
        localStorage.setItem(k, sig); localStorage.setItem(k + ':at', String(Date.now()));
      } catch (e) {} finally { upl = null; }
    })(); return upl;
  }
  async function setShare(patch) {
    const { sb, me } = dc(); const cur = (await myRow(true)) || { level: 'off', ai: false };
    const next = { client_id: me.id, level: patch.level ?? cur.level, ai: patch.ai ?? cur.ai };
    if (next.level === 'off') next.ai = false;
    if ('coach_edit' in patch || ('coach_edit' in cur && next.level !== 'full' && cur.coach_edit)) next.coach_edit = next.level === 'full' && !!(patch.coach_edit ?? cur.coach_edit);
    const r = await sb.from('client_cal').upsert(next, { onConflict: 'client_id' }); if (r.error) throw r.error;
    ROW = { ...cur, ...next }; ROWat = Date.now(); localStorage.removeItem('ccSig:' + me.id);
    try { localStorage.setItem(myKey(), JSON.stringify({ level: ROW.level, ai: ROW.ai })); } catch (e) {}
    if (next.level !== 'off') await upload(true);
    if (next.level !== 'off') { try { if (await myGoogle()) await GCAL.sync(); } catch (e) {} } // r241: con Google gli impegni li manda il server, subito
  }
  // r241: Google Calendar del cliente stesso (collegato da qui: un tocco, nei due sensi)
  async function myGoogle() { try { if (!root.GCAL) return null; const st = await GCAL.status(); return st && st.connected && st.configured ? st : null; } catch (e) { return null; } }

  // contesto del cliente per il motore: pasti di oggi, integratori, finestra di allenamento, spesa
  async function ctxFor(cid, self) {
    const { sb } = dc(); const ctx = { meals: [], supps: [], train: null };
    try {
      if (self && root.NUTRI && NUTRI.meals) ctx.meals = NUTRI.meals() || [];
      const [m, s, c, sh] = await Promise.all([
        self && ctx.meals.length ? null : sb.from('meal_plans').select('plan').eq('client_id', cid).maybeSingle(),
        sb.from('supp_plans').select('plan').eq('client_id', cid).maybeSingle(),
        sb.from('circ_profiles').select('cfg').eq('client_id', cid).maybeSingle(),
        self ? sb.from('shop_lists').select('data').eq('user_id', cid).maybeSingle() : null]);
      if (m && m.data && m.data.plan) { const P = m.data.plan; ctx.meals = P.meals || (Array.isArray(P.days) && P.days[0] && P.days[0].meals) || []; }
      if (s && s.data && s.data.plan) ctx.supps = s.data.plan.items || [];
      if (c && c.data && c.data.cfg && c.data.cfg.train) ctx.train = c.data.cfg.train;
      const T = sh && sh.data && sh.data.data && sh.data.data.trip; if (T && root.SHOP) { ctx.shopTrip = (SHOP.nextTrips(T, 1) || [])[0] || null; ctx.shopDur = +T.dur || 60; }
    } catch (e) {}
    return ctx;
  }

  const dayLabel = (iso, today) => iso === today ? 'Oggi' : new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  function dayHtml(p, today, org) {
    const bl = [...p.allDay.map(t => `<div class="ccB ad" title="${esc(t)}">${esc(t)}</div>`), ...p.busy.map(b => `<div class="ccB" title="${esc(b.t)}">${fmt(b.a)}-${fmt(b.b)} ${esc(b.t || 'Occupato')}</div>`)].join('') || '<small>Nessun impegno</small>';
    return `<div class="ccD ${p.day === today ? 't' : ''}"><b>${dayLabel(p.day, today)}<span>${p.busyMin ? Math.round(p.busyMin / 6) / 10 + ' h impegnate' : 'libero'}</span></b>${p.tags.length ? `<div>${p.tags.map(t => `<span class="ccTag">${esc(t)}</span>`).join('')}</div>` : ''}${bl}${p.items.map(i => `<div class="ccI k-${i.k}"><b>${esc(i.title)}</b>${esc(i.text)}</div>`).join('')}${org && p.day >= today ? `<button type="button" class="chip ccAdd" data-ccb="org:${p.day}">Organizza nel suo calendario</button>` : ''}</div>`;
  }

  /* ---------- cliente: scelta di condivisione in Appuntamenti ---------- */
  async function shareCard(box) {
    if (isPro() || box.querySelector('#ccShare')) return;
    const card = document.createElement('div'); card.className = 'cc ccx'; card.id = 'ccShare'; card.innerHTML = '<small>Carico la condivisione con il coach…</small>';
    // r244: nell'app Android il riquadro .cg sta dentro «Altri modi» (chiuso): la scelta di condivisione va fuori, sempre visibile
    const cg = box.querySelector('.cg'), det = cg && cg.closest('details');
    if (det && box.contains(det)) det.before(card); else (cg || box).appendChild(card);
    const row = await myRow(true);
    if (MISSING) { card.remove(); return; }
    const gst = root.GCAL ? await GCAL.status().catch(() => null) : null, gOn = !!(gst && gst.connected), gCan = !!(gst && gst.configured && !gst.unreachable);
    const linked = (root.CALSYNC && CALSYNC.linked && CALSYNC.linked()) || gOn;
    let aiOk = false; try { if (root.PRIVACY) { const st = (PRIVACY.state && PRIVACY.state()) || (PRIVACY.load && await PRIVACY.load()); aiOk = !!(st && st.ai && st.ai.granted && st.health && st.health.granted); } } catch (e) {}
    const lv = (row && row.level) || 'off';
    const gHtml = gOn ? `<div class="ccG on"><b>Google Calendar collegato</b>${gst.email ? ' · ' + esc(gst.email) : ''}<br><small>Il tuo calendario vero è nell'app, nei due sensi: quello che cambi qui va su Google, quello che cambi su Google arriva qui. ${gst.error ? esc(gst.error) : ''}</small></div>`
      : gCan ? `<div class="ccG"><b>Collega Google Calendar</b><br><small>Un tocco e il tuo calendario è nell'app nei due sensi: il coach vede i tuoi impegni aggiornati e, se glielo permetti, sistema la tua giornata direttamente nel tuo calendario.</small><div><button type="button" class="btn" data-ccb="gconn">Collega Google Calendar</button></div></div>` : '';
    const ce = !!(row && row.coach_edit), ceCol = row && 'coach_edit' in row;
    card.innerHTML = `${gHtml}<h3>Condividi il calendario con il coach</h3>
      <small>${linked ? 'Il coach vede i tuoi impegni dei prossimi 21 giorni (e degli ultimi 7) e adatta orari di pasti, allenamento, integratori e spesa alla tua settimana. Puoi cambiare idea quando vuoi: con "Non condividere" il coach non vede più nulla.' : 'Collega prima il tuo calendario qui sopra: poi puoi condividerlo con il coach.'}</small>
      <div class="ccOpt">${['off', 'busy', 'full'].map(k => `<label class="o"><input type="radio" name="ccLv" data-cc="lv:${k}" ${lv === k ? 'checked' : ''} ${!linked && k !== 'off' ? 'disabled' : ''}><span><b>${{ off: 'Non condividere', busy: 'Solo gli orari', full: 'Orari e titoli' }[k]}</b><br><small>${{ off: 'Il coach non vede il tuo calendario.', busy: 'Il coach vede quando sei occupato, mai cosa fai.', full: 'Il coach vede anche titolo e luogo degli impegni (es. "cena fuori", "volo per Milano") e i consigli diventano più precisi.' }[k]}</small></span></label>`).join('')}</div>
      <label class="o"><input type="checkbox" data-cc="ai" ${row && row.ai ? 'checked' : ''} ${lv === 'off' || !aiOk ? 'disabled' : ''}><span>Anche l'assistente AI del coach e il messaggio del mattino possono usarlo<br><small>${aiOk ? 'Senza il tuo nome, solo per proporre gli adattamenti al coach.' : 'Serve il consenso all\'intelligenza artificiale: lo trovi in Account → Privacy e dati.'}</small></span></label>
      ${ceCol ? `<label class="o"><input type="checkbox" data-cc="edit" ${ce ? 'checked' : ''} ${lv !== 'full' ? 'disabled' : ''}><span><b>Il coach può aggiungere e spostare impegni nel mio calendario</b><br><small>${lv !== 'full' ? 'Serve "Orari e titoli".' : gOn ? 'Allenamento, pasti spostati, integratori e spesa finiscono nel tuo Google Calendar (anche le proposte dell\'AI, sempre confermate dal coach). Puoi anche fargli spostare i tuoi impegni. Ti arriva un avviso a ogni modifica.' : 'Gli impegni che il coach (o l\'AI, con il suo ok) mette nella tua giornata compaiono nell\'app, nel calendario del telefono e nel link per Google, Apple e Outlook. Ti arriva un avviso a ogni modifica. Con Google collegato può anche spostare i tuoi impegni.'}</small></span></label>` : ''}
      ${row && row.synced_at && lv !== 'off' ? `<small>Ultimo invio al coach: ${new Date(row.synced_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>` : ''}`;
  }
  document.addEventListener('change', async e => {
    const el = e.target.closest('[data-cc]'); if (!el) return; const [a, v] = el.dataset.cc.split(':');
    try {
      if (a === 'lv') { await setShare({ level: v }); toast(v === 'off' ? 'Calendario non più condiviso: il coach non vede nulla' : v === 'busy' ? 'Il coach vede solo gli orari dei tuoi impegni' : 'Calendario condiviso con il coach'); }
      if (a === 'ai') { await setShare({ ai: el.checked }); toast(el.checked ? 'L\'AI può usare il tuo calendario' : 'L\'AI non usa più il tuo calendario'); }
      if (a === 'edit') { await setShare({ coach_edit: el.checked }); toast(el.checked ? 'Il coach può sistemare la tua giornata nel calendario' : 'Il coach non modifica più il tuo calendario'); }
      const c = $('ccShare'); if (c) { const box = c.parentElement; c.remove(); shareCard(box.closest('#csBox') || box); }
    } catch (er) { toast('Non salvato: ' + (er.message || er)); el.checked = !el.checked; }
  });
  new MutationObserver(() => { const b = $('csBox'); if (b && !isPro() && dc().me && !b.querySelector('#ccShare') && (b.querySelector('.cc') || b.querySelector('.cg'))) shareCard(b); }).observe(document.body, { childList: true, subtree: true });

  /* ---------- cliente: "La tua giornata" in Oggi: oggi, domani e tutta la settimana, swipe ---------- */
  let oggiBusy = false, oggiAt = 0;
  async function freshEvents(force) {
    const CS = root.CALSYNC; let ev = [];
    if (CS && CS.events) { if (force && CS.reload) { try { await CS.reload(); } catch (e) {} } ev = await CS.events(); }
    // Google collegato: eventi veri in tempo reale, uniti senza doppioni
    try {
      if (await myGoogle()) {
        const d0 = new Date(); d0.setHours(0, 0, 0, 0);
        const g = await GCAL.events(d0.toISOString(), new Date(+d0 + 8 * DAY).toISOString(), !!force);
        const seen = new Set(ev.map(e => [new Date(e.s).getTime(), new Date(e.e || e.s).getTime(), e.t || ''].join('|')));
        (g.events || []).forEach(e => { const o = { s: e.start, e: e.end, t: e.summary, allDay: e.allDay }; const k = [new Date(o.s).getTime(), new Date(o.e || o.s).getTime(), o.t || ''].join('|'); if (!seen.has(k)) { seen.add(k); ev.push(o); } });
      }
    } catch (e) {}
    return ev;
  }
  async function oggi(force) {
    if (isPro() || oggiBusy) return; const v = $('v-oggi'); if (!v || !dc().me) return;
    const CS = root.CALSYNC, uid = dc().me.id;
    let maybe = CS && CS.events && ((CS.linked && CS.linked()) || localStorage.getItem('csEv:' + uid) || localStorage.getItem('csNat:' + uid) === '1');
    if (!maybe) maybe = !!(await myGoogle().catch(() => null));
    if (!maybe) { const o = $('ccOggi'); if (o) o.remove(); return; }
    oggiBusy = true;
    try {
      const ev = await freshEvents(force);
      if (CS && CS.events && !CS.linked() && !(await myGoogle().catch(() => null))) { const o = $('ccOggi'); if (o) o.remove(); return; }
      const ctx = await ctxFor(dc().me.id, true);
      const W = week(ev, new Date(), ctx, 7);
      const today = isoDay(new Date());
      let el = $('ccOggi'); if (!el) { el = document.createElement('div'); el.id = 'ccOggi'; el.className = 'c'; el.dataset.sec = 'ccoggi'; el.dataset.secL = 'La tua giornata'; const ref = $('mnCard') || v.querySelector('.sub'); if (ref) ref.after(el); else v.prepend(el); }
      const idx = Math.min(el._idx || 0, W.days.length);
      const shopBtn = W.shop.length ? `<button type="button" class="chip" data-ccb="shop" style="margin-top:8px">Aggiungi ${W.shop.length} alimenti da portare alla lista spesa</button>` : '';
      const slides = W.days.map((p, i) => {
        const d = new Date(p.day + 'T12:00:00');
        const name = i === 0 ? 'Oggi' : i === 1 ? 'Domani' : d.toLocaleDateString('it-IT', { weekday: 'long' });
        const pr = proposals(p, (ev || []).filter(e => isoDay(new Date(e.s)) === p.day), ctx);
        const busy = [...p.allDay.map(t => `<div class="ccB ad">${esc(t)}</div>`), ...p.busy.slice(0, 5).map(b => `<div class="ccB">${fmt(b.a)}-${fmt(b.b)} ${esc(b.t || 'Occupato')}</div>`)].join('');
        return `<section class="ccSlide" aria-label="${esc(name)}"><div class="ccD ${i === 0 ? 't' : ''}"><b style="text-transform:capitalize">${esc(name)} ${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}<span>${p.busyMin ? Math.round(p.busyMin / 6) / 10 + ' h impegni' : 'libero'}</span></b>
          ${p.tags.length ? `<div>${p.tags.map(t => `<span class="ccTag">${esc(t)}</span>`).join('')}</div>` : ''}${busy}
          ${p.items.slice(0, 8).map(x => `<div class="ccI k-${x.k}"><b>${esc(x.title)}</b>${esc(x.text)}</div>`).join('') || '<small>Nessuna modifica: segui il piano come è.</small>'}
          ${pr.length ? `<button type="button" class="chip ccAdd" data-ccb="put:${p.day}">Scegli cosa mettere nel calendario (${pr.length}: allenamento, pasti, integratori…)</button>` : ''}</div></section>`;
      });
      if (W.out.length || W.shop.length) slides.push(`<section class="ccSlide" aria-label="Questa settimana"><div class="ccD"><b>Questa settimana<span>spesa e carico</span></b>${W.out.map(x => `<div class="ccI k-${x.k}"><b>${esc(x.title)}</b>${esc(x.text)}</div>`).join('') || '<small>Settimana regolare: nessun adattamento extra.</small>'}${shopBtn}</div></section>`);
      oggiAt = Date.now();
      el.innerHTML = `<div class="ccx" data-nosearch>
        <div class="ccHead"><div><b>La tua giornata, adattata al calendario</b><br><small>Scorri a sinistra per domani e tutta la settimana: allenamento, alimentazione, integrazione e calendario si modulano sugli impegni.</small><br><span class="ccUpd">Aggiornato alle ${new Date(oggiAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} · si aggiorna a ogni ingresso nell'app</span></div>
        <div class="ccNav"><button type="button" class="chip" data-ccb="ccprev" aria-label="Giorno prima">‹</button><button type="button" class="chip" data-ccb="ccnext" aria-label="Giorno dopo">›</button><button type="button" class="chip" data-ccb="ccrefresh">Aggiorna ora</button></div></div>
        <div class="ccTrack" id="ccTrack" tabindex="0">${slides.join('')}</div>
        <div class="ccDots">${slides.map((_, i) => `<button type="button" class="chip ${i === idx ? 'on' : ''}" data-ccb="ccgo:${i}" aria-label="Vai a ${i < 7 ? W.days[i].day : 'settimana'}">${i === 0 ? 'Oggi' : i === 1 ? 'Dom' : i < 7 ? new Date(W.days[i].day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'narrow' }) : 'Sett'}</button>`).join('')}</div></div>`;
      el._shop = W.shop; el._idx = idx;
      const tr = el.querySelector('#ccTrack');
      if (tr) {
        tr.scrollLeft = idx * tr.clientWidth;
        let raf = 0;
        tr.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); if (i !== el._idx) { el._idx = i; el.querySelectorAll('.ccDots button').forEach((b, j) => b.classList.toggle('on', j === i)); } }); }, { passive: true });
      }
      upload(false); // coach/AI vedono gli stessi impegni aggiornati
    } catch (e) {} finally { oggiBusy = false; }
  }
  function ccGo(el, i) { const tr = el && el.querySelector('#ccTrack'); if (!tr) return; const n = tr.children.length; i = Math.max(0, Math.min(n - 1, i)); el._idx = i; tr.scrollTo({ left: i * tr.clientWidth, behavior: 'smooth' }); el.querySelectorAll('.ccDots button').forEach((b, j) => b.classList.toggle('on', j === i)); }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-ccb]'); if (!b) return;
    if (b.dataset.ccb.startsWith('ccgo:')) { ccGo($('ccOggi'), +b.dataset.ccb.slice(5)); return; }
    if (b.dataset.ccb === 'ccprev' || b.dataset.ccb === 'ccnext') { const el = $('ccOggi'); ccGo(el, (el._idx || 0) + (b.dataset.ccb === 'ccnext' ? 1 : -1)); return; }
    if (b.dataset.ccb === 'ccrefresh') { b.disabled = true; b.textContent = 'Aggiorno…'; await oggi(true); return; }
    if (b.dataset.ccb === 'shop') {
      const L = ($('ccOggi') || {})._shop || []; const { sb, me } = dc(); if (!L.length) return;
      try {
        const r = await sb.from('shop_lists').select('data').eq('user_id', me.id).maybeSingle(); if (r.error) throw r.error;
        const D = Object.assign({ items: [] }, (r.data && r.data.data) || {}); D.items = D.items || [];
        const norm = s => String(s).toLowerCase().trim(); let n = 0;
        L.forEach(([nm, q, u], j) => { if (D.items.some(i => norm(i.n) === norm(nm) && !i.done)) return; D.items.push({ id: 'c' + Date.now().toString(36) + j, n: nm, q, u, cat: root.SHOP && SHOP.catOf ? SHOP.catOf(nm) : '', done: false, src: 'man' }); n++; });
        const w = await sb.from('shop_lists').upsert({ user_id: me.id, data: D, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }); if (w.error) throw w.error;
        toast(n ? `${n} alimenti aggiunti alla lista della spesa` : 'Erano già tutti in lista'); b.disabled = true;
      } catch (er) { toast('Lista non aggiornata: ' + (er.message || er)); }
    }
    if (b.dataset.ccb === 'dave' && root.ASSIST) { ASSIST.open && ASSIST.open(); ASSIST.ask('Guarda il calendario condiviso di questo cliente per i prossimi 7 giorni e proponi gli adattamenti concreti di alimentazione, allenamento e integrazione (orari, carico, pasti da portare, spesa). Prima spiegami cosa cambieresti, poi prepara le modifiche da applicare.'); }
    if (b.dataset.ccb && b.dataset.ccb.startsWith('wk:')) { const host = b.closest('[data-cc-cid]'); if (host) { host._off = (host._off || 0) + (+b.dataset.ccb.slice(3)); paintCoach(host); } }
  });

  /* ---------- coach: tab "Calendario" nella scheda cliente ---------- */
  const CC = new Map();
  async function coachLoad(cid, force) {
    const c = CC.get(cid); if (!force && c && Date.now() - c.at < 2 * 6e4) return c;
    const { sb } = dc();
    const r = await sb.from('client_cal').select('*').eq('client_id', cid).maybeSingle();
    if (r.error) { const missing = /client_cal|does not exist|schema cache|PGRST205/i.test(r.error.message || ''); return { missing, err: r.error.message }; }
    let name = ''; try { const pr = await sb.from('profiles').select('name').eq('id', cid).maybeSingle(); name = (pr.data && pr.data.name) || ''; } catch (e) {}
    const o = { at: Date.now(), row: r.data, ctx: await ctxFor(cid, false), name }; CC.set(cid, o); return o;
  }
  async function panel(b, cid) {
    b.dataset.ccCid = cid; b._off = 0; b.innerHTML = '<p class="note">Carico l\'agenda del cliente…</p>';
    try { b._o = await coachLoad(cid, true); paintCoach(b); } catch (e) { b.innerHTML = `<p class="note">Errore: ${esc(e.message || e)}</p>`; }
  }
  function paintCoach(b) {
    const o = b._o || {}; const today = isoDay(new Date());
    if (o.missing) { b.innerHTML = '<div class="cpBox"><h3>Agenda del cliente</h3><p class="note">Manca l\'aggiornamento del database (step 42): appena è fatto, qui compare il calendario del cliente.</p></div>'; return; }
    if (o.err) { b.innerHTML = `<p class="note">Errore: ${esc(o.err)}</p>`; return; }
    const row = o.row;
    if (!row || row.level === 'off') { const collegato = !!(row && (row.src || row.synced_at || row.consent_at)); b.innerHTML = `<div class="cpBox ccx"><h3>Agenda del cliente</h3><p class="note"><b>${collegato ? 'Calendario collegato, ma non condiviso con il coach.' : 'Calendario non collegato o non condiviso.'}</b> ${collegato ? 'Il cliente ha collegato il calendario ma non lo condivide: qui non si vede nulla finché non attiva la condivisione.' : 'Il cliente non l\'ha ancora collegato, oppure l\'ha collegato ma non ha scelto di condividerlo (collegare e condividere sono due scelte separate, per la privacy).'} Si fa da Appuntamenti → "Condividi il calendario con il coach": "Orari e titoli" (calendario del telefono, Google, Apple o Outlook). La scelta è sua e la può revocare quando vuole.</p><button type="button" class="chip" data-ccb="askshare">Chiedigli di condividerlo</button></div>`; return; }
    const ev = (row.events || []).map(e => ({ ...e }));
    const titles = row.level === 'full';
    const from = new Date(); from.setHours(12, 0, 0, 0); from.setDate(from.getDate() + 7 * (b._off || 0));
    const W = week(ev, from, { ...o.ctx, titles }, 7);
    const stale = row.synced_at && Date.now() - Date.parse(row.synced_at) > 3 * DAY && row.src !== 'google';
    const canEd = !!row.coach_edit, ceCol = 'coach_edit' in row;
    b.innerHTML = `<div class="cpBox ccx" ${row.ai ? '' : 'data-noai'}>
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start"><div><h3>Agenda del cliente</h3>
        <small>Condivisione: <b>${LV[row.level]}</b>${titles ? '' : ' (vedi quando è occupato, non cosa fa)'} · AI: ${row.ai ? 'sì, con il suo consenso' : 'no'} · ${row.synced_at ? 'aggiornato ' + new Date(row.synced_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'in attesa del primo invio'}${stale ? ' ⚠ da più di 3 giorni: si aggiorna quando il cliente apre l\'app' : ''}${row.src === 'google' ? ' · Google Calendar, sempre aggiornato' : ''}${ceCol ? ' · Modifiche: ' + (canEd ? '<b>permesse</b>' : 'non permesse') : ''}</small></div>
        <div class="ccNav"><button type="button" class="chip" data-ccb="wk:-1" ${b._off <= -1 ? 'disabled' : ''}>‹ Settimana prima</button><button type="button" class="chip" data-ccb="wk:1" ${b._off >= 2 ? 'disabled' : ''}>Settimana dopo ›</button>${row.ai && root.ASSIST ? '<button type="button" class="btn" data-ccb="dave" style="min-height:36px;padding:6px 14px">Chiedi all\'AI di adattare i piani</button>' : ''}</div></div>
      ${W.out.length ? `<div>${W.out.map(i => `<div class="ccI k-${i.k}"><b>${esc(i.title)}</b>${esc(i.text)}</div>`).join('')}</div>` : ''}
      ${canEd ? '<div class="ccEd" data-cced><small>Carico il suo calendario modificabile…</small></div>' : ceCol && titles ? '<p class="note" style="margin:0">Per mettere tu allenamento, pasti e integratori nella sua giornata serve il suo permesso: in Appuntamenti attiva «Il coach può aggiungere e spostare impegni». <button type="button" class="chip" data-ccb="askedit">Chiediglielo in chat</button></p>' : ''}
      <div class="ccWk">${W.days.map(p => dayHtml(p, today, canEd)).join('')}</div>
      <small>Gli adattamenti sono calcolati da impegni, piano alimentare, integrazione e finestra di allenamento del ritmo circadiano. Non cambiano nulla da soli: sono proposte per te${row.ai ? ' e per l\'AI' : ''}${canEd ? '. Con «Organizza nel suo calendario» scegli quali mettere nella sua giornata: riceve un avviso' : ''}.</small></div>`;
    if (canEd) editArea(b, b.dataset.ccCid);
  }

  /* ---------- r241: calendario del cliente nei due sensi ---------- */
  const nameOf = cid => ((CC.get(cid) || {}).name || '').split(' ')[0] || '';
  const GS = new Map(); // stato Google del cliente per il coach (2 minuti)
  async function gStatus(cid, force) { const c = GS.get(cid); if (!force && c && Date.now() - c.at < 12e4) return c.st; let st = null; try { st = root.GCAL && GCAL.for ? await GCAL.for(cid).status() : null; } catch (e) { st = { error: e.message }; } GS.set(cid, { at: Date.now(), st }); return st; }
  async function editArea(b, cid) {
    const box = b.querySelector('[data-cced]'); if (!box) return;
    const st = await gStatus(cid);
    if (!box.isConnected) return;
    if (st && st.connected && st.allowed) {
      box.innerHTML = `<b style="font-size:14px">Il suo Google Calendar</b><div id="ccGv"></div>`;
      if (root.CALVIEW && CALVIEW.mountFor) CALVIEW.mountFor(box.querySelector('#ccGv'), cid, nameOf(cid));
      return;
    }
    const { sb } = dc(); let L = [];
    try { L = (await sb.from('client_cal_adds').select('id,title,starts_at,ends_at,made_by').eq('client_id', cid).eq('status', 'active').is('gcal_id', null).gte('ends_at', new Date().toISOString()).order('starts_at').limit(30)).data || []; } catch (e) {}
    box.innerHTML = `<b style="font-size:14px">Impegni messi da te nella sua giornata</b><small>Non ha Google Calendar collegato: quello che aggiungi compare nell'app, nel calendario del suo telefono e nel suo link iCal (Apple, Outlook, Google). I suoi impegni li vedi qui sotto ma non li puoi spostare.</small>
      <div class="ccMine">${L.map(a => `<div><span>${new Date(a.starts_at).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${esc(a.title)}${a.made_by === 'ai' ? ' <small>(AI)</small>' : ''}</span><button type="button" class="chip" data-ccb="adel:${a.id}">Togli</button></div>`).join('') || '<small>Ancora nessuno. Usa «Organizza nel suo calendario» su un giorno.</small>'}</div>`;
  }

  // impegni nel calendario: del cliente stesso (self) o del cliente del coach (con il suo permesso). Google se c'è, altrimenti Meridian.
  async function addFor(cid, list, by, day) {
    const { sb, me } = dc(); if (!sb || !me || !list.length) return 0;
    const self = cid === me.id, at = m => { const d = new Date(String(day).slice(0, 10) + 'T00:00:00'); d.setMinutes(m); return d.toISOString(); };
    const evs = list.map(x => ({ title: String(x.title).slice(0, 200), s: x.s || at(x.a), e: x.e || at(x.b), note: String(x.note || '').slice(0, 1500), kind: x.k || 'other' }));
    let api = null;
    if (self) { if (await myGoogle()) api = GCAL; }
    else { const st = await gStatus(cid, true); if (!st || !st.allowed) throw new Error('il cliente non ha dato il permesso di modificare il suo calendario'); if (st.connected) api = GCAL.for(cid, by === 'ai' ? 'ai' : ''); }
    let n = 0;
    if (api) {
      const cr = await api.calendars(); const cal = cr.primaryId || 'primary';
      for (const e of evs) { await api.create(cal, { summary: e.title, description: e.note + (e.note ? '\n\n' : '') + 'Messo da Meridian.', start: e.s, end: e.e, timeZone: 'Europe/Rome' }, e.kind); n++; }
    } else {
      const rows = evs.map(e => ({ client_id: cid, pro_id: self ? null : me.id, made_by: self ? 'client' : (by === 'ai' ? 'ai' : 'coach'), kind: ['train', 'meal', 'supp', 'shop', 'info'].includes(e.kind) ? e.kind : 'other', title: e.title, note: e.note, starts_at: e.s, ends_at: e.e }));
      const r = await sb.from('client_cal_adds').insert(rows); if (r.error) throw new Error(r.error.message); n = rows.length;
      if (self && root.CALSYNC && CALSYNC.natPush) CALSYNC.natPush(true).catch(() => {});
    }
    try { dispatchEvent(new CustomEvent('dc-ccal', { detail: cid })); } catch (e) {}
    return n;
  }

  // finestra di scelta: quali impegni della giornata mettere nel calendario
  function propDialog(cid, day, list, who) {
    const o = document.createElement('div'); o.className = 'cvO ccPO'; o.style.zIndex = '9999';
    const dl = new Date(day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    const KIND = { train: 'Allenamento', meal: 'Pasti', supp: 'Integrazione', shop: 'Spesa', info: 'Altro' };
    o.innerHTML = `<div class="cvF ccx"><h2 style="margin:0">Organizza ${esc(dl)}</h2><small>${who ? 'Scegli con le spunte cosa mettere nel calendario di ' + esc(who) + ': lo trova nel suo calendario con un avviso.' : 'Scegli con le spunte cosa mettere nel tuo calendario: allenamento, pasti, integrazione, spesa e altro.'} Orari calcolati dagli impegni, dal piano alimentare e di integrazione e dalla finestra di allenamento.</small>
      <div class="ccNav"><button type="button" class="chip" data-pall="1">Seleziona tutto</button><button type="button" class="chip" data-pall="0">Nessuno</button><small data-pcount></small></div>
      <div class="ccPr">${list.map((x, i) => `<label><input type="checkbox" data-pi="${i}" checked><span><b>${fmt(x.a)}-${fmt(x.b)} · ${esc(x.title)}</b><small>${KIND[x.k] || 'Altro'}${x.note ? ' · ' + esc(x.note) : ''}</small></span></label>`).join('')}</div>
      <div class="bt"><button type="button" class="btn ghost" data-px>Annulla</button><button type="button" class="btn" data-pok>Metti nel calendario</button></div></div>`;
    const count = () => { const n = o.querySelectorAll('[data-pi]:checked').length; o.querySelector('[data-pcount]').textContent = n + ' di ' + list.length + ' selezionati'; o.querySelector('[data-pok]').textContent = n ? `Metti nel calendario (${n})` : 'Metti nel calendario'; };
    o.addEventListener('change', count); count();
    document.body.appendChild(o);
    o.addEventListener('click', async ev => {
      if (ev.target === o || ev.target.closest('[data-px]')) return o.remove();
      const all = ev.target.closest('[data-pall]'); if (all) { o.querySelectorAll('[data-pi]').forEach(c => c.checked = all.dataset.pall === '1'); count(); return; }
      const ok = ev.target.closest('[data-pok]'); if (!ok) return;
      const pick = [...o.querySelectorAll('[data-pi]')].filter(c => c.checked).map(c => list[+c.dataset.pi]); if (!pick.length) return toast('Scegli almeno un impegno');
      ok.disabled = true; ok.textContent = 'Inserisco…';
      try { const n = await addFor(cid, pick, who ? 'ai' : 'client', day); o.remove(); toast(n === 1 ? 'Impegno messo nel calendario' : n + ' impegni messi nel calendario'); }
      catch (er) { ok.disabled = false; ok.textContent = 'Metti nel calendario'; toast('Non inserito: ' + (er.message || er)); }
    });
    return o;
  }
  async function organize(cid, day, self) {
    let ev, ctx;
    if (self) { ev = root.CALSYNC ? await CALSYNC.events() : []; if (await myGoogle()) { try { const g = await GCAL.events(day + 'T00:00:00Z', new Date(Date.parse(day) + 2 * DAY).toISOString()); ev = ev.concat((g.events || []).map(e => ({ s: e.start, e: e.end, t: e.summary, allDay: e.allDay }))); } catch (e) {} } ctx = await ctxFor(cid, true); }
    else { const o = await coachLoad(cid, true); ev = (o.row && o.row.events) || []; ctx = o.ctx;
      const st = await gStatus(cid); if (st && st.connected && st.allowed) { try { const g = await GCAL.for(cid).events(day + 'T00:00:00Z', new Date(Date.parse(day) + 2 * DAY).toISOString()); ev = (g.events || []).map(e => ({ s: e.start, e: e.end, t: e.summary, allDay: e.allDay })); } catch (e) {} } }
    const p = plan(ev, new Date(day + 'T12:00:00'), { ...ctx, titles: true });
    const d0 = new Date(day + 'T00:00:00'), d1 = new Date(+d0 + DAY);
    const same = ev.filter(e => { const s = new Date(e.s); return s >= d0 && s < d1; });
    const list = proposals(p, same, ctx);
    if (!list.length) return toast('Niente da aggiungere: la giornata è già a posto');
    propDialog(cid, day, list, self ? '' : nameOf(cid) || 'il cliente');
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-ccb]'); if (!b) return; const a = b.dataset.ccb;
    if (a === 'gconn') { b.disabled = true; try { await GCAL.connect(); } catch (er) { b.disabled = false; toast('Non collegato: ' + (er.message || er)); } return; }
    if (a.startsWith('org:')) { const host = b.closest('[data-cc-cid]'); if (!host) return; b.disabled = true; try { await organize(host.dataset.ccCid, a.slice(4), false); } catch (er) { toast('Non riuscito: ' + (er.message || er)); } finally { b.disabled = false; } return; }
    if (a === 'put' || a.startsWith('put:')) { b.disabled = true; try { await organize(dc().me.id, a.startsWith('put:') ? a.slice(4) : isoDay(new Date()), true); } catch (er) { toast('Non riuscito: ' + (er.message || er)); } finally { b.disabled = false; } return; }
    if (a.startsWith('adel:')) { const r = await dc().sb.from('client_cal_adds').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', +a.slice(5)); if (r.error) return toast('Non tolto: ' + r.error.message); toast('Tolto dal suo calendario: riceve un avviso'); const host = b.closest('[data-cc-cid]'); if (host) editArea(host, host.dataset.ccCid); return; }
    if (a === 'askshare') { const host = b.closest('[data-cc-cid]'); if (!host) return; const { sb, me } = dc(); b.disabled = true;
      const r = await sb.from('messages').insert({ client_id: host.dataset.ccCid, pro_id: me.id, sender: me.id, body: 'Per adattare pasti, allenamento e integratori ai tuoi impegni mi serve vedere il tuo calendario: in Appuntamenti, sotto «Condividi il calendario con il coach», scegli «Orari e titoli» (se non l\'hai ancora collegato, prima collega Google Calendar o il calendario del telefono). Puoi revocarlo quando vuoi.' });
      if (r.error) { b.disabled = false; return toast('Non inviato: ' + r.error.message); } b.textContent = 'Richiesta inviata'; return; }
    if (a === 'askedit') { const host = b.closest('[data-cc-cid]'); if (!host) return; const { sb, me } = dc(); b.disabled = true;
      const r = await sb.from('messages').insert({ client_id: host.dataset.ccCid, pro_id: me.id, sender: me.id, body: 'Per sistemarti la giornata direttamente nel calendario (allenamento, pasti e integratori negli orari liberi) mi serve il tuo ok: in Appuntamenti attiva «Il coach può aggiungere e spostare impegni nel mio calendario». Se colleghi anche Google Calendar posso spostare i tuoi impegni. Ti arriva sempre un avviso a ogni modifica.' });
      if (r.error) { b.disabled = false; return toast('Non inviato: ' + r.error.message); } b.textContent = 'Richiesta inviata'; return; }
  });
  addEventListener('dc-ccal', ev => { const cid = ev.detail; document.querySelectorAll('[data-cc-cid]').forEach(h => { if (h.dataset.ccCid === cid && !h.querySelector('#ccGv')) editArea(h, cid); }); });
  const hook = () => {
    const CP = root.COACHPRO; if (!CP || CP._ccHook) return !!(CP && CP._ccHook);
    CP._ccHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'ccal')) { const k = CP.tabs.findIndex(t => t[0] === 'circ'); const j = k >= 0 ? k + 1 : CP.tabs.findIndex(t => t[0] === 'note'); CP.tabs.splice(j >= 0 ? j : CP.tabs.length, 0, ['ccal', 'Agenda']); }
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'ccal' ? panel(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }

  // per Dave (assist.js): solo se il cliente ha scelto "AI" e ha il consenso AI (controllato da assist.js con ai_allowed)
  async function aiSummary(cid) {
    const o = await coachLoad(cid, false); if (!o || !o.row || o.row.level === 'off' || !o.row.ai) return null;
    const v = aiView(o.row.events || [], o.ctx, o.row.level === 'full');
    if (o.row.coach_edit) v.modifica = 'Il cliente permette di aggiungere impegni nel suo calendario: per mettere allenamento, pasti spostati o integratori in un giorno usa l\'azione client_cal_add (orari liberi dalla lista "occupato").';
    return v;
  }
  // per il messaggio del mattino del cliente (morning.js, sincrono): impegni di oggi senza titoli, solo se ha scelto "AI"
  function todayFact() {
    const r = cachedRow(); if (!r || !r.ai || r.level === 'off') return null;
    let ev = null; try { const c = JSON.parse(localStorage.getItem('csEv:' + ((dc().me || {}).id || '')) || 'null'); ev = c && c.ev; } catch (e) {}
    if (!ev) return null;
    const meals = root.NUTRI && NUTRI.meals ? NUTRI.meals() : [];
    const p = plan(ev, new Date(), { meals, titles: false });
    const occ = p.busy.length ? 'impegni ' + p.busy.map(b => fmt(b.a) + '-' + fmt(b.b)).join(', ') : 'nessun impegno';
    return `Calendario di oggi: ${occ}${p.tags.length ? ' (' + p.tags.join(', ') + ')' : ''}. ${p.items.slice(0, 3).map(i => i.title).join('; ')}.`;
  }

  // r241b: appena il cliente collega un calendario gli chiedo subito se condividerlo (prima restava "Non condividere" in silenzio
  // e il coach vedeva "non collegato"). Una sola volta: qualunque risposta crea la riga con consent_at.
  let asking = false;
  async function askShare() {
    if (asking || isPro() || !dc().me || $('ccAsk') || document.hidden) return; asking = true;
    try {
      const me = dc().me, k = 'ccAsk:' + me.id; if (localStorage.getItem(k)) return;
      const CS = root.CALSYNC; const linked = (CS && CS.linked && CS.linked()) || !!(await myGoogle()); if (!linked) return;
      const row = await myRow(true); if (MISSING || !row || row.consent_at || row.level !== 'off') return;
      const o = document.createElement('div'); o.className = 'cvO'; o.id = 'ccAsk'; o.style.zIndex = '9999';
      o.innerHTML = `<div class="cvF ccx"><h2 style="margin:0">Calendario collegato</h2><p style="margin:0">Lo condividi con il tuo coach? Così adatta orari di pasti, allenamento, integratori e spesa ai tuoi impegni. Puoi cambiare idea quando vuoi in Appuntamenti.</p>
        <div class="ccPr"><button type="button" class="btn" data-ask="full">Sì, orari e titoli</button><button type="button" class="btn ghost" data-ask="busy">Solo gli orari (non cosa fai)</button><button type="button" class="btn ghost" data-ask="off">Non ora</button></div></div>`;
      document.body.appendChild(o);
      o.addEventListener('click', async ev => { const b = ev.target.closest('[data-ask]'); if (!b && ev.target !== o) return; const lv = b ? b.dataset.ask : 'off';
        o.querySelectorAll('button').forEach(x => x.disabled = true);
        try { await setShare({ level: lv }); localStorage.setItem(k, '1'); o.remove(); toast(lv === 'off' ? 'Va bene: il coach non vede il tuo calendario' : lv === 'busy' ? 'Il coach vede solo gli orari dei tuoi impegni' : 'Calendario condiviso con il coach');
          const c = $('ccShare'); if (c) { const box = c.parentElement; c.remove(); shareCard(box.closest('#csBox') || box); } }
        catch (er) { o.querySelectorAll('button').forEach(x => x.disabled = false); toast('Non salvato: ' + (er.message || er)); } });
    } catch (e) {} finally { asking = false; }
  }
  addEventListener('dc-cal', () => { setTimeout(askShare, 1200); });
  // r268: a ogni ingresso nell'app (auth, ritorno in primo piano, focus, rientro in Oggi) gli spunti si
  // ricalcolano sugli impegni veri di adesso. dc-cal arriva anche dal reload: lì si ridisegna senza forzare (niente loop).
  const inOggi = () => ($('v-oggi') || {}).classList && $('v-oggi').classList.contains('on');
  addEventListener('dc-cal', () => { upload(false); if (inOggi() && Date.now() - oggiAt > 3000) oggi(false); });
  addEventListener('dc-auth', () => { ROW = null; CC.clear(); setTimeout(() => { if (isPro() || !dc().me) return; myRow(true).then(r => { if (r && r.level !== 'off') upload(true); }).catch(() => {}); oggi(true); }, 800); });
  addEventListener('hashchange', () => { if (location.hash === '#oggi' || location.hash === '' || location.hash === '#dashboard') setTimeout(() => oggi(true), 80); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dc().me && !isPro()) { upload(true); if (inOggi()) oggi(true); } });
  addEventListener('focus', () => { if (dc().me && !isPro() && inOggi() && Date.now() - oggiAt > 15000) oggi(true); });
  setInterval(() => { if (!document.hidden && dc().me && !isPro()) { upload(false); if (inOggi()) oggi(true); } }, 10 * 6e4);

  root.CALCLI = { ...ENGINE, panel, upload, setShare, myRow, aiSummary, todayFact, oggi, ctxFor, addFor, organize, gStatus };
})();
