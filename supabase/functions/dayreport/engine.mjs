// GENERATO da tools/dayreport/build.mjs da web/calclient.js: non modificare a mano.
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
      if (post && post.t - tr.b <= 150) items.push({ k: 'meal', title: `${post.n} dopo l'allenamento`, text: `È il pasto dopo la sessione: lì vanno la quota più alta di carboidrati e 25-40 g di proteine.` });
      else if (!post || post.t - tr.b > 150) items.push({ k: 'meal', title: 'Spuntino dopo l\'allenamento', text: `Il pasto successivo arriva tardi: alle ${fmt(Math.min(bed - 30, tr.b + 30))} uno spuntino con proteine e carboidrati.` });
    }
    if (titles && OUT.test(txt)) { const ev = B.list.find(x => OUT.test(x.t)); items.push({ k: 'meal', title: 'Pasto fuori casa', text: `${ev ? fmt(ev.a) + ' ' + ev.t + ': ' : ''}scegli una porzione di proteine e verdure, un solo piatto di carboidrati, tieni più leggeri gli altri pasti del giorno.` }); }
    if (titles && MEDIC.test(txt)) items.push({ k: 'info', title: 'Esami o visita', text: 'Se servono a digiuno, salta colazione e integratori del mattino e spostali subito dopo.' });

    // integratori: legati all'allenamento, alla sera o a un orario che cade in un impegno
    (ctx.supps || []).forEach(s => {
      const w = String(s.timing || s.when || ''), nm = s.name || s.n || 'Integratore';
      if (/pre.?(work|allen)|prima dell.?allen/i.test(w) && tr) items.push({ k: 'supp', title: `${nm} alle ${fmt(Math.max(wake, tr.a - 30))}`, text: `Va preso prima dell'allenamento, che oggi è alle ${fmt(tr.a)}.`, a: tr.a - 30 });
      else if (/post.?(work|allen)|dopo l.?allen/i.test(w) && tr) items.push({ k: 'supp', title: `${nm} alle ${fmt(tr.b + 10)}`, text: 'Subito dopo la sessione di oggi.', a: tr.b + 10 });
      else { const t = toMin(w); const b = t != null && busyAt(M, t, 0); if (b) { const s2 = nearFree(M, t, 5, 120, wake, bed); if (s2 != null) items.push({ k: 'supp', title: `${nm}: ${fmt(t)} → ${fmt(s2)}`, text: `Alle ${fmt(t)} sei impegnato: prendilo alle ${fmt(s2)}.`, a: s2 }); } }
    });

    // carico della giornata
    if (first && first.a < wake + 30) items.push({ k: 'info', title: `Si parte presto (${fmt(first.a)})`, text: 'Colazione già pronta dalla sera prima, o uno shake con frutta da bere in viaggio.' });
    if (last && last.b > 1260) items.push({ k: 'info', title: `Impegno serale fino alle ${fmt(last.b)}`, text: 'Cena prima dell\'impegno o leggera dopo, niente caffeina dopo le 15, luci basse appena rientri.' });
    if (busyMin >= 8 * 60) items.push({ k: 'info', title: 'Giornata piena', text: `${Math.floor(busyMin / 60)} ore di impegni: pasti preparati la sera prima, una borraccia sempre con te, uno spuntino proteico in borsa.` });
    if (tags.includes('viaggio')) items.push({ k: 'info', title: 'Giorno di viaggio', text: 'Acqua e uno spuntino proteico con te, cammina 5 minuti ogni ora seduto, allenamento leggero o recupero.' });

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
  function proposals(p, existing) {
    const out = [], have = (existing || []).map(e => String(e.t || e.title || '').toLowerCase());
    const push = (k, title, a, b, note) => { if (a == null || !(b > a)) return; a = Math.max(0, Math.round(a)); b = Math.min(1439, Math.round(b)); if (b <= a) return;
      if (have.some(h => h && h === title.toLowerCase())) return; if (out.some(o => o.title === title)) return; out.push({ k, title, a, b, note: note || '' }); };
    (p.items || []).forEach(i => {
      if (i.k === 'train' && i.a != null && i.b != null && !/già in calendario/i.test(i.title)) push('train', /breve/i.test(i.title) ? 'Allenamento (versione breve)' : 'Allenamento', i.a, i.b, i.text);
      else if (i.k === 'meal' && i.to != null) push('meal', `${i.meal} (spostato dalle ${fmt(i.from)})`, i.to, i.to + 30, i.text);
      else if (i.k === 'meal' && i.carry) push('meal', `${i.meal}: da portare con te`, i.a, i.a + 15, i.text);
      else if (i.k === 'supp' && i.a != null) push('supp', i.title.replace(/: \d\d:\d\d → /, ' alle ').replace(/^(.*?) alle (\d\d:\d\d)$/, '$1'), i.a, i.a + 10, i.text);
      else if (i.k === 'shop' && i.a != null) push('shop', 'Spesa', i.a, i.a + 60, i.text);
    });
    return out.sort((x, y) => x.a - y.a);
  }


export { plan, week, aiView, blocks, gaps, toMin, fmt };
