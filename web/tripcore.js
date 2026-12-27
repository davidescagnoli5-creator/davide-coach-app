/* Viaggi, motore dei calcoli (window.TRIPCORE, provabile in Node: tools/viaggi/core.test.js). Nessun accesso a schermo o database.
   Il viaggio (tabella trips) è { title, kind, starts, ends, status, data }. data = {
     home (fuso di casa), est (giorni stimati finché mancano le date), prep (giorni di preparazione), spare (giorni di scorta), transfers,
     note, stops:[{id,place,country,from,to,tz}], blocks:[{id,type,o,title,on,vis:'all'|'coach', ...campi del tipo}] }
   I blocchi spenti o «solo coach» stanno in trip_private.data.blocks: split() li separa al salvataggio, join() li rimette in ordine.
   Integratori: src 'plan' = legati al protocollo del cliente (nome + marca): dose, momento, link e foto si leggono sempre da lì.
   Le quantità non si salvano mai: si ricalcolano da date, dose e scorta. */
(function (root) {
  const DAY = 864e5;
  const uid = () => 'v' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  const copy = o => JSON.parse(JSON.stringify(o == null ? null : o));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const num = v => { if (v == null || v === '') return null; const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  const pos = v => { const n = num(v); return n != null && n > 0 ? n : null; };
  const t0 = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d || '')); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : null; };
  const addDays = (d, n) => { const t = t0(d); return t == null ? '' : new Date(t + n * DAY).toISOString().slice(0, 10); };
  const between = (a, b) => { const x = t0(a), y = t0(b); return x == null || y == null ? null : Math.round((y - x) / DAY); };
  const key = x => norm(x.name) + '|' + norm(x.brand);

  /* ---------- giorni ---------- */
  // durata: dalle date (primo e ultimo giorno compresi) o, finché mancano, dai giorni stimati
  function days(t) {
    const d = t.data || {}, n = between(t.starts, t.ends);
    if (n != null && n >= 0) return { n: n + 1, est: false };
    const e = pos(d.est); return e ? { n: Math.round(e), est: true } : { n: null, est: false };
  }
  // giornate di trasferimento: quelle scritte dal coach, altrimenti un viaggio per tappa più il ritorno
  function transfers(t) { const d = t.data || {}, x = num(d.transfers); if (x != null && x >= 0) return Math.round(x); const s = (d.stops || []).length; return s ? s + 1 : null; }

  /* ---------- dose scritta a parole → quanto, quante volte, ogni quanto ---------- */
  const UN = [[/capsul|\bcps\b|\bcaps?\b|softgel|perl[ae]/, 'capsule'], [/compress|\bcpr\b|tavolett|pastigli/, 'compresse'], [/bustin|sachet|stick/, 'bustine'], [/misurin|scoop|dosator/, 'misurini'], [/gocc/, 'gocce'], [/fial|flacon|shot/, 'fiale'],
    [/\bml\b|millilitr/, 'ml'], [/porzion/, 'porzioni'], [/barrett/, 'barrette'], [/\bg\b|\bgr\b|gramm/, 'g']];
  const WORDS = { mezza: .5, mezzo: .5, un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6 };
  function parseDose(txt) {
    let s = String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ').trim(); if (!s) return null;
    s = s.replace(/\b(mezza|mezzo|uno|una|un|due|tre|quattro|cinque|sei)\b/g, m => WORDS[m]).replace(/1\/2/g, '0.5');
    let times = 1, mode = 'all', n = null, m;
    if ((m = /(\d+)\s*(?:volt[ae]|x)\s*(?:al(?:la)?|a|per|\/)\s*(settiman|sett)/.exec(s))) { mode = 'week'; n = +m[1]; s = s.replace(m[0], ' '); }
    else if ((m = /(\d+)\s*(?:volt[ae])\s*(?:al|\/|a)?\s*(?:giorno|di|die)?/.exec(s)) || (m = /\bx\s*(\d+)\b(?!\s*(?:g|mg|ml))/.exec(s))) { times = +m[1]; s = s.replace(m[0], ' '); }
    else if ((m = /ogni (\d+) ore/.exec(s))) { times = Math.max(1, Math.round(24 / +m[1])); s = s.replace(m[0], ' '); }
    else if (/mattin\w* e (?:la |alla |di )?sera/.test(s)) times = 2;
    if (/giorni alterni|un giorno si e uno no|1 giorno si/.test(s)) { mode = 'every'; n = 2; s = s.replace(/1 giorno si e 1 no/, ' '); }
    else if ((m = /ogni (\d+) giorni/.exec(s))) { mode = 'every'; n = +m[1]; s = s.replace(m[0], ' '); }
    for (const [re, unit] of UN) { // quantità accanto alla sua unità: «2 capsule», «5g», «15-20 g» (si prende il valore alto)
      const r = new RegExp('(\\d+(?:\\.\\d+)?)(?:\\s*[-–/]\\s*(\\d+(?:\\.\\d+)?))?\\s*(?:' + re.source.replace(/\\b(?=g|ml|gr|cps|cpr|caps)/g, '') + ')').exec(s);
      if (r) { const hi = +(r[2] || r[1]); if (hi > 0) return { per: hi, unit, times, mode, n, range: !!r[2] && +r[2] !== +r[1] }; }
    }
    return null;
  }

  /* ---------- quantità ---------- */
  // il protocollo attivo del cliente e la voce a cui l'integratore è legato
  const planItem = (it, supp) => { if (!supp || !supp.items) return null; const k = key(it); return supp.items.find(x => key(x) === k) || null; };
  const planWeek = (P, date) => { const n = Math.max(1, +P.nweeks || 1), d = date && P.start ? between(P.start, date) : null; return d == null ? 0 : Math.max(0, Math.min(n - 1, Math.floor(d / 7))); };
  const planDose = (x, P, date) => { const w = Array.isArray(x.weeks) && x.weeks[planWeek(P, date)]; return { dose: (w && w.dose) || x.dose || '', timing: (w && w.timing) || x.timing || '' }; };
  const linkOf = x => x.link || (String(x.why || '').match(/https?:\/\/[^\s<>"')]+/) || [''])[0];
  // integratore pronto da mostrare: per quelli del protocollo i dati vengono sempre dal protocollo, mai copiati
  function suppView(it, supp, t) {
    if (it.src !== 'plan') return Object.assign({}, it, { gone: false });
    const x = planItem(it, supp); if (!x) return Object.assign({}, it, { gone: !!supp });
    const d = planDose(x, supp, t && t.starts);
    return Object.assign({}, it, { name: x.name, brand: x.brand || '', img: x.img || it.img || '', link: linkOf(x), dose: d.dose, timing: d.timing, variant: x.variant || '', gone: false, _p: x });
  }
  function count(ph, D, tr) { // giorni di assunzione dentro D giorni
    const n = pos(ph.n);
    if (ph.mode === 'every') return D == null || !n ? null : Math.ceil(D / n);
    if (ph.mode === 'week') return D == null || !n ? null : Math.ceil(D * Math.min(n, 7) / 7);
    if (ph.mode === 'transfer') return tr;
    return D;
  }
  // una fase («before» preparazione, «during» viaggio). Dose scritta nel viaggio se c'è, altrimenti quella del protocollo, settimana per settimana
  function phase(it, which, t, supp) {
    const ph = it[which] || {}; if (!ph.on) return { on: false, need: 0, unit: null };
    const d = t.data || {}, W = days(t), D = which === 'before' ? pos(d.prep) : W.n == null ? null : W.n + (pos(d.spare) || 0), est = which === 'during' && W.est;
    const out = { on: true, need: null, unit: it.unit || null, days: D, est, own: false, why: '' };
    if (ph.mode === 'fixed') { const n = pos(ph.n); return Object.assign(out, { need: n, own: true, why: n ? '' : 'dose', per: null }); }
    const pi = it.src === 'plan' && planItem(it, supp), pd = pi && parseDose(planDose(pi, supp, t.starts).dose);
    if (pi && !it.unit && pd) out.unit = pd.unit;
    if (pos(ph.per) || (ph.mode && pd && (!it.unit || pd.unit === it.unit))) { // frequenza scelta per il viaggio: la quantità per volta, se manca, è quella del protocollo
      const k = count(ph, D, transfers(t)); Object.assign(out, { own: true, per: pos(ph.per) || pd.per, times: pos(ph.times) || (pos(ph.per) ? 1 : pd.times), mode: ph.mode || 'all', n: pos(ph.n) });
      if (k == null) { out.why = ph.mode === 'transfer' ? 'tappe' : D == null ? (which === 'before' ? 'prep' : 'date') : 'dose'; return out; }
      return Object.assign(out, { need: out.per * out.times * k });
    }
    const x = pi; if (!x) return Object.assign(out, { why: it.src === 'plan' && supp ? 'gone' : 'dose' });
    const from = which === 'before' ? (t.starts && D ? addDays(t.starts, -D) : '') : t.starts || '';
    const first = parseDose(planDose(x, supp, from || t.starts).dose);
    if (!first || (it.unit && first.unit !== it.unit)) return Object.assign(out, { why: 'dose' });
    Object.assign(out, { unit: first.unit, per: first.per, times: first.times, mode: first.mode, n: first.n, range: first.range });
    if (D == null) return Object.assign(out, { why: which === 'before' ? 'prep' : 'date' });
    if (first.mode !== 'all' || !from || !Array.isArray(x.weeks) || x.weeks.length < 2) return Object.assign(out, { need: first.per * first.times * count(first, D) });
    let sum = 0; // protocollo a settimane: ogni giorno con la dose della sua settimana
    for (let i = 0; i < D; i++) { const p = parseDose(planDose(x, supp, addDays(from, i)).dose); if (!p || p.unit !== first.unit) return Object.assign(out, { why: 'dose' }); sum += p.per * p.times * (p.mode === 'all' ? 1 : p.mode === 'week' ? Math.min(p.n || 7, 7) / 7 : 1 / (p.n || 1)); }
    return Object.assign(out, { need: sum, varies: true });
  }
  const up = (n, u) => n == null ? null : u === 'g' || u === 'ml' ? Math.ceil(Math.round(n * 10) / 10) : Math.ceil(Math.round(n * 100) / 100);
  // marks = { 'have:<id>': n, 'buy:<id>': n } · quanto serve, quanto c'è, quanto manca, quante confezioni, quanto pesa in valigia
  function qty(it, t, supp, marks) {
    const b = phase(it, 'before', t, supp), u = phase(it, 'during', t, supp), M = marks || {};
    const unit = it.unit || u.unit || b.unit || null, why = (b.on && b.why) || (u.on && u.why) || (!b.on && !u.on ? 'off' : '');
    const clash = b.on && u.on && b.unit && u.unit && b.unit !== u.unit;
    const have = num(M['have:' + it.id]) || 0, bought = num(M['buy:' + it.id]) || 0;
    const need = why || clash ? null : up((b.need || 0) + (u.need || 0), unit), carry = u.on && !u.why ? up(u.need, unit) : null;
    const left = need == null ? null : Math.max(0, need - have - bought), pk = pos(it.pack);
    const w = unit === 'g' ? 1 : pos(it.w);
    return { before: b, during: u, unit, why: clash ? 'dose' : why, need, carry, have, bought, left, packs: left && pk ? Math.ceil(left / pk) : null, pack: pk, est: !!u.est, grams: carry != null && w ? carry * w : null };
  }
  // cibo: porzioni al giorno → porzioni totali; g = grammi per porzione
  function foodQty(it, t, marks) {
    const x = Object.assign({}, it, { src: 'own', unit: it.unit || 'porzioni', w: it.g, before: { on: false }, during: { on: true, per: it.per, times: 1, mode: it.mode || 'all', n: it.n } });
    return qty(x, t, null, marks);
  }
  function weight(blocks, t, supp, marks) { // peso di quello che si porta, con quante voci mancano per saperlo tutto
    let g = 0, miss = 0, n = 0;
    (blocks || []).filter(b => b.on !== false && (b.type === 'supp' || b.type === 'food')).forEach(b => (b.items || []).forEach(i => {
      if (b.type === 'supp' && !(i.during || {}).on) return; n++;
      const q = b.type === 'supp' ? qty(i, t, supp, marks) : foodQty(i, t, marks); if (q.grams == null) miss++; else g += q.grams; }));
    return { kg: g / 1000, miss, n };
  }
  // lista della spesa ricavata da integratori e cibi: mai salvata, quindi mai diversa dalle quantità
  function toBuy(blocks, t, supp, marks) {
    const L = []; (blocks || []).filter(b => b.on !== false && (b.type === 'supp' || b.type === 'food')).forEach(b => (b.items || []).forEach(i => {
      const v = b.type === 'supp' ? suppView(i, supp, t) : i; if (v.gone) return; const q = b.type === 'supp' ? qty(i, t, supp, marks) : foodQty(i, t, marks);
      if (q.need && (q.left > 0 || q.bought > 0)) L.push({ id: i.id, type: b.type, v, q }); }));
    return L;
  }
  // stesso prodotto due volte: si torna a quello che c'è già
  const findDup = (items, x, supp) => (items || []).find(i => key(suppView(i, supp, null)) === key(x)) || null;

  /* ---------- allergie e intolleranze già nel profilo ---------- */
  const SKIP = new Set('nessuna nessuno niente allergia allergie allergico allergica intolleranza intolleranze intollerante sono sappia saputo quanto conosco conosciuta conosciute della delle degli alle agli alla allo sugli mangio evito verso circa molto poco anche solo tutto tutti tutte come quando prodotti alimenti cibo cibi derivati lieve grave leggera forte'.split(' '));
  function allergyWords(txt) { return [...new Set(norm(txt).split(' ').filter(w => w.length > 3 && !SKIP.has(w)))]; }
  const FAM = { lattosio: ['latte', 'whey', 'formaggio', 'yogurt', 'parmigiano', 'grana', 'skyr'], latte: ['whey', 'formaggio', 'yogurt', 'parmigiano', 'grana', 'skyr', 'caseina'], glutine: ['frumento', 'grano', 'pane', 'cracker', 'crackers', 'avena', 'farro', 'orzo', 'fette', 'gallette di farro'], arachidi: ['arachide', 'burro di arachidi', 'peanut'],
    frutta: ['mandorle', 'mandorla', 'noci', 'nocciole', 'anacardi', 'pistacchi'], noci: ['mandorle', 'nocciole', 'anacardi', 'pistacchi'], pesce: ['tonno', 'salmone', 'sgombro', 'omega 3', 'olio di pesce'], uova: ['uovo', 'albume', 'albumi'], soia: ['tofu', 'edamame', 'tempeh'], crostacei: ['gamberi', 'granchio', 'krill'] };
  function allergyHit(name, words) { const n = ' ' + norm(name) + ' ', stem = w => w.length > 4 ? w.slice(0, -1) : w; return (words || []).find(w => n.includes(' ' + stem(w)) || (FAM[w] || []).some(f => n.includes(' ' + stem(f)))) || ''; }

  /* ---------- fusi orari e jet lag ---------- */
  function offset(tz, date) { // ore di differenza da UTC in quel giorno (ora legale compresa)
    try { const d = new Date((t0(date) != null ? t0(date) : Date.now()) + DAY / 2), p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).forEach(x => p[x.type] = +x.value);
      return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - d.getTime()) / 36e5; } catch (e) { return null; }
  }
  function diff(a, b, date) { const x = a && offset(a, date), y = b && offset(b, date); if (x == null || y == null || a === '' || b === '') return null; let d = y - x; if (d > 12) d -= 24; if (d < -12) d += 24; return d; }
  function legs(t) { // gli spostamenti con i due fusi conosciuti, ritorno compreso
    const d = t.data || {}, S = d.stops || [], L = []; let from = { tz: d.home || '', place: 'casa' };
    S.forEach(s => { L.push({ id: s.id, from: from.place, to: s.place || s.country || 'tappa', date: s.from || '', stay: s.from && s.to ? between(s.from, s.to) : null, diff: diff(from.tz, s.tz, s.from || t.starts) }); from = { tz: s.tz || '', place: s.place || s.country || 'tappa' }; });
    if (S.length) L.push({ id: 'back', from: from.place, to: 'casa', date: t.ends || '', stay: null, diff: diff(from.tz, d.home, t.ends) });
    return L;
  }
  const hm = h => { h = ((h % 24) + 24) % 24; let m = Math.round(h * 60 / 15) * 15; if (m >= 1440) m -= 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const toH = s => { const m = /^(\d{1,2})[:.](\d\d)/.exec(String(s || '')); return m ? +m[1] + m[2] / 60 : null; };
  /* Proposta da rivedere: il corpo anticipa di circa 1 ora al giorno e ritarda di circa 1,5; la luce prima del minimo di temperatura
     (circa 3 ore prima del risveglio abituale) ritarda l'orologio, quella dopo lo anticipa. Oltre 9 ore verso est conviene ritardare. */
  function jet(df, bed, wake, stay) {
    const B = toH(bed), W = toH(wake); if (df == null) return null; const a = Math.abs(df);
    if (a < 3) return { easy: true, days: 0, plan: a < .25 ? 'Stesso fuso: mantieni i tuoi orari.' : 'Differenza piccola: dal primo giorno segui gli orari del posto.' };
    if (stay != null && stay <= 2) return { easy: true, days: 0, plan: 'Sosta breve: resta il più possibile sugli orari di prima, senza provare ad adattarti.' };
    const east = df > 0 && df <= 9, sh = east ? df : df > 0 ? 24 - df : a, nd = Math.ceil(sh / (east ? 1 : 1.5));
    const o = { easy: false, east, days: nd };
    o.before = east ? 'Nei 3 giorni prima, se riesci, vai a letto e svegliati ogni giorno 1 ora prima.' : 'Nei 2-3 giorni prima, se riesci, vai a letto e svegliati ogni giorno 1 ora dopo.';
    if (W != null) { // minimo di temperatura del primo giorno, all'ora del posto
      const m = W - 3 + df; o.light = east ? `Primo giorno: occhiali scuri o interni fino alle ${hm(m)}, poi luce all'aperto dalle ${hm(m)} alle ${hm(m + 3)}. Ogni giorno dopo anticipa di 1 ora.` : `Primo giorno: luce all'aperto dalle ${hm(m - 3)} alle ${hm(m)}, poi luci basse. Ogni giorno dopo posticipa di 1,5 ore.`; }
    o.sleep = B != null && W != null ? `A letto alle ${hm(B)}, sveglia alle ${hm(W)}, ora del posto, dal primo giorno.` : 'Gli orari di sempre, ora del posto, dal primo giorno.';
    o.nap = 'Se la sonnolenza è forte, 20-30 minuti, prima delle 15:00.';
    o.caf = B != null ? `Al mattino. Ultima alle ${hm(B - 8)}.` : 'Al mattino. L\'ultima almeno 8 ore prima di dormire.';
    return o;
  }

  /* ---------- blocchi, modelli, parte cliente e parte interna ---------- */
  const hidden = b => b.on === false || b.vis === 'coach';
  function split(data) { const d = copy(data) || {}, B = (d.blocks || []).map((b, i) => Object.assign(b, { o: i })); d.blocks = B.filter(b => !hidden(b)); return { pub: d, priv: { blocks: B.filter(hidden) } }; }
  function join(pub, priv) { const d = copy(pub) || {}; d.blocks = (d.blocks || []).concat(copy((priv && priv.blocks) || [])).sort((a, b) => (a.o || 0) - (b.o || 0)); d.stops = d.stops || []; return d; }
  // identificativi nuovi ovunque, così due viaggi nati dallo stesso modello non condividono nulla
  function reid(data) { const d = copy(data) || {}; const f = L => (L || []).forEach(x => { x.id = uid(); }); f(d.stops); (d.blocks || []).forEach(b => { b.id = uid(); f(b.items); f(b.customs); f(b.fields); }); return d; }
  // da viaggio a modello: via date, tappe, scadenze fisse, orari legati alle tappe e scelte personali; restano blocchi, testi e impostazioni
  function toTemplate(data) {
    const d = reid(data); delete d.log; delete d.transfers; d.stops = []; d.home = '';
    d.blocks.forEach(b => {
      if (b.type === 'limits') b.customs = []; if (b.type === 'train') b.wk = {}; if (b.type === 'sleep') { b.legs = {}; }
      if (b.type === 'check') (b.items || []).forEach(i => { if (i.due) delete i.due; });
    });
    return d;
  }
  const due = (i, t) => i.due || (num(i.off) != null && t.starts ? addDays(t.starts, -num(i.off)) : '');
  // cosa è cambiato, detto al cliente in parole (solo quello che vede)
  function changes(a, b) {
    const L = [], A = a.data || {}, B = b.data || {}, T = d => (d.blocks || []).filter(x => !hidden(x)), body = x => { const y = copy(x); delete y.o; return JSON.stringify(y); };
    if (a.starts !== b.starts || a.ends !== b.ends) L.push('date'); if (JSON.stringify(A.stops || []) !== JSON.stringify(B.stops || [])) L.push('tappe');
    if ((A.note || '') !== (B.note || '')) L.push('note generali'); if (a.title !== b.title) L.push('titolo');
    const mA = new Map(T(A).map(x => [x.id, x])); T(B).forEach(x => { const o = mA.get(x.id); mA.delete(x.id); if (!o || body(o) !== body(x)) L.push(x.title); }); mA.forEach(x => L.push(x.title + ' (tolto)'));
    return L;
  }
  const NEXT = { draft: ['active', 'archived'], active: ['done', 'draft'], done: ['active', 'archived'], archived: ['back'] };

  const api = { uid, copy, norm, num, pos, key, addDays, between, days, transfers, parseDose, planItem, planDose, suppView, linkOf, phase, qty, foodQty, weight, toBuy, findDup, allergyWords, allergyHit, offset, diff, legs, jet, hidden, split, join, reid, toTemplate, due, changes, NEXT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TRIPCORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
