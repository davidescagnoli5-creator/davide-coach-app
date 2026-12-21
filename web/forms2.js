/* Questionari evoluti (usato da extra.js): tipi di domanda, condizioni multiple, domande ripetute per ogni voce
   scelta, scale a riempimento/barra/cursore, stelle, faccine, torta, classifica, tabella, foto/file, firma, media
   (foto e video da link, Drive e YouTube compresi) visti dentro l'app. Tutto retrocompatibile: i questionari
   vecchi (t, q, opts, req, cond) funzionano come prima. Campi nuovi per domanda (tutti facoltativi):
   help, media[], min, max, lmin, lmax, disp ('num'|'bar'|'slider'), unit, step, cols[] (tabella), imgs[] (scelta con
   immagini), accept ('img'|'video'|'any'), attach (allegati su qualsiasi domanda), per {qid, ex[]} (ripeti per ogni
   voce scelta in una domanda precedente), conds[] + logic ('all'|'any'). */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};

  const TYPES = {
    text: { l: 'Testo breve', i: '✏️', d: 'Una riga di testo', g: 'Testo' },
    long: { l: 'Testo lungo', i: '📝', d: 'Risposta libera su più righe', g: 'Testo' },
    number: { l: 'Numero', i: '🔢', d: 'Un valore numerico, con unità facoltativa', g: 'Testo' },
    choice: { l: 'Scelta singola', i: '🔘', d: 'Una sola risposta tra le opzioni', g: 'Scelta' },
    multi: { l: 'Scelta multipla', i: '☑️', d: 'Più risposte tra le opzioni', g: 'Scelta' },
    yesno: { l: 'Sì / No', i: '👍', d: 'Due pulsanti grandi', g: 'Scelta' },
    imgchoice: { l: 'Scelta con immagini', i: '🖼️', d: 'Opzioni illustrate da foto', g: 'Scelta' },
    rating: { l: 'Scala numerica', i: '📶', d: 'Da 1 a 10 o come vuoi: numeri, barra o cursore', g: 'Scale' },
    scale: { l: 'Scala 1-5', i: '📊', d: 'Scala breve da 1 a 5', g: 'Scale' },
    stars: { l: 'Stelle', i: '⭐', d: 'Valutazione da 1 a 5 (o 10) stelle', g: 'Scale' },
    emoji: { l: 'Faccine', i: '😊', d: 'Come ti senti: da molto male a benissimo', g: 'Scale' },
    alloc: { l: 'Torta (ripartisci 100%)', i: '🥧', d: 'Il cliente divide il 100% tra le voci, con grafico a torta', g: 'Avanzate' },
    rank: { l: 'Classifica', i: '🏆', d: 'Mette le voci in ordine di importanza', g: 'Avanzate' },
    matrix: { l: 'Tabella', i: '🧮', d: 'Righe e colonne: una scelta per ogni riga', g: 'Avanzate' },
    date: { l: 'Data', i: '📅', d: 'Calendario', g: 'Altro' },
    time: { l: 'Ora', i: '🕒', d: 'Orario', g: 'Altro' },
    file: { l: 'Foto o file', i: '📎', d: 'Il cliente carica foto, video o documenti', g: 'Altro' },
    sign: { l: 'Firma', i: '✍️', d: 'Firma col dito o col mouse', g: 'Altro' },
    contact: { l: 'Contatto', i: '👤', d: 'Schede con nome, telefono ed email: contatti illimitati, anche parziali', g: 'Avanzate' },
    info: { l: 'Testo, foto o video', i: '💡', d: 'Spiegazione o media da guardare, senza risposta', g: 'Altro' }
  };
  const EMO = ['😣', '🙁', '😐', '🙂', '😄'], EMO_L = ['Molto male', 'Male', 'Così così', 'Bene', 'Benissimo'];

  /* ---------- scale numeriche ---------- */
  const numOpts = x => { const o = (x.opts || []).map(s => String(s).trim()); if (o.length < 3 || o.length > 21) return null; const n = o.map(Number); if (n.some(v => !Number.isInteger(v))) return null; for (let i = 1; i < n.length; i++) if (n[i] !== n[i - 1] + 1) return null; return [n[0], n[n.length - 1]]; };
  /* intervallo di una domanda a scala (anche le scelte singole importate fatte di numeri consecutivi, es. 1…10) */
  function range(x) {
    if (x.t === 'rating') { const a = isFinite(+x.min) && x.min !== '' ? +x.min : 1, b = isFinite(+x.max) && x.max !== '' ? +x.max : 10; return [Math.min(a, b), Math.max(a, b)]; }
    if (x.t === 'scale') return [1, 5];
    if (x.t === 'stars') return [1, +x.max === 10 ? 10 : 5];
    if (x.t === 'emoji') return [1, 5];
    if (x.t === 'choice') return numOpts(x);
    return null;
  }
  const isScale = x => !!range(x) && x.t !== 'emoji' && x.t !== 'stars';
  const isNum = x => x.t === 'number' || !!range(x);
  const srcOpts = s => { if (s.t === 'yesno') return ['Sì', 'No']; const r = range(s); if (r) { const o = []; for (let v = r[0]; v <= r[1]; v++) o.push(String(v)); return o; } return ['choice', 'multi', 'imgchoice'].includes(s.t) ? (s.opts || []) : null; };
  const isMultiSrc = s => s.t === 'multi' || s.t === 'imgchoice' && s.many;

  /* ---------- condizioni ---------- */
  const conds = x => Array.isArray(x.conds) && x.conds.length ? x.conds : x.cond ? [x.cond] : [];
  const NUMOPS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'];
  /* valore numerico confrontabile di una risposta: numero/scala, conteggi (scelte, contatti, righe, file), totale torta */
  function numVal(s, v) {
    if (!s || empty(v)) return null;
    if (isNum(s)) { const a = num(v); return isNaN(a) ? null : a; }
    if (isMultiSrc(s)) return (Array.isArray(v) ? v : [v]).length;
    if (s.t === 'alloc') return Math.round(Object.values(v || {}).reduce((a, b) => a + (+b || 0), 0));
    if (s.t === 'contact') return ctNorm(v).length;
    if (s.t === 'matrix') return (s.opts || []).filter(r => !empty((v || {})[r])).length;
    if (s.t === 'file') return (Array.isArray(v) ? v : []).length;
    return null;
  }
  const isNumLike = s => isNum(s) || isMultiSrc(s) || ['alloc', 'contact', 'matrix', 'file'].includes(s.t);
  const condOps = s => isMultiSrc(s) ? ['has', 'hasnt', ...NUMOPS, 'filled'] : isNum(s) ? [...NUMOPS, 'filled'] : s.t === 'date' || s.t === 'time' ? [...NUMOPS, 'filled'] : s.t === 'contact' ? ['txt', ...NUMOPS, 'filled'] : isNumLike(s) ? [...NUMOPS, 'filled'] : s.t === 'text' || s.t === 'long' ? ['txt', 'eq', 'neq', 'filled'] : ['eq', 'neq', 'filled'];
  const opSym = op => ({ eq: '=', neq: '≠', gt: '>', gte: '≥', lt: '<', lte: '≤' })[op] || '';
  const opLab = (op, t) => ({ eq: 'è uguale a (=)', neq: 'è diverso da (≠)', has: 'contiene', hasnt: 'non contiene', txt: 'contiene il testo', filled: 'ha una risposta qualsiasi', gt: t === 'date' || t === 'time' ? 'è dopo (>)' : 'è maggiore di (>)', gte: t === 'date' || t === 'time' ? 'è dal (≥)' : 'è almeno (≥)', lt: t === 'date' || t === 'time' ? 'è prima (<)' : 'è minore di (<)', lte: t === 'date' || t === 'time' ? 'è entro il (≤)' : 'è al massimo (≤)' })[op] || op;
  const num = v => parseFloat(String(v ?? '').replace(',', '.'));
  function empty(v) {
    if (v == null) return true; if (Array.isArray(v)) return !v.length;
    if (typeof v === 'object') return !Object.keys(v).some(k => !empty(v[k]));
    return String(v).trim() === '';
  }
  /* ---------- tipo Contatto: schede ripetibili nome/telefono/email, anche parziali ---------- */
  const CT_F = ['n', 't', 'e'];
  const ctNorm = v => (Array.isArray(v) ? v : []).map(c => { const o = {}; CT_F.forEach(f => { const t = String((c || {})[f] ?? '').trim(); if (t) o[f] = t; }); return o; }).filter(c => Object.keys(c).length);
  const ctRaw = v => (Array.isArray(v) && v.length ? v : [{}]).map(c => ({ n: String((c || {}).n ?? ''), t: String((c || {}).t ?? ''), e: String((c || {}).e ?? '') }));
  const ctEmailOk = t => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t);
  const ctPhoneOk = t => /^\+?[\d\s()./-]+$/.test(t) && t.replace(/\D/g, '').length >= 6 && t.replace(/\D/g, '').length <= 15;
  function ctErrors(v) { const out = []; ctRaw(v).forEach((c, i) => { if (c.t.trim() && !ctPhoneOk(c.t.trim())) out.push({ i, f: 't', msg: `Contatto ${i + 1}: controlla il numero di telefono (solo cifre, spazi e +)` }); if (c.e.trim() && !ctEmailOk(c.e.trim())) out.push({ i, f: 'e', msg: `Contatto ${i + 1}: controlla l'email (formato nome@dominio.it)` }); }); return out; }
  const ctAdd = v => [...ctRaw(v), { n: '', t: '', e: '' }];
  const ctRemove = (v, i) => { const l = ctRaw(v); l.splice(i, 1); return l.length ? l : [{ n: '', t: '', e: '' }]; };
  const ctSet = (v, i, f, val) => { const l = ctRaw(v); while (l.length <= i) l.push({ n: '', t: '', e: '' }); l[i][f] = val; return l; };
  /* formati non validi nelle domande Contatto attive (telefono/email controllati solo se compilati) */
  function validate(qs, ans) { const out = []; active(qs, ans).forEach(x => { if (x.t !== 'contact') return; ctErrors((ans || {})[x.id]).forEach(e => out.push({ id: x.id, ...e })); }); return out; }
  function cmpNum(op, a, b) { return op === 'gt' ? a > b : op === 'gte' ? a >= b : op === 'lt' ? a < b : op === 'lte' ? a <= b : op === 'neq' ? a !== b : a === b; }
  function evalCond(c, s, v) {
    if (!c || !s || empty(v)) return false;
    if (c.op === 'filled') return s.t === 'contact' ? ctNorm(v).length > 0 : true;
    if (s.t === 'contact' && (c.op === 'txt' || ((c.op === 'eq' || c.op === 'neq') && isNaN(num(c.val))))) { const cs = ctNorm(v); if (!cs.length) return false; const hay = cs.flatMap(x => CT_F.map(f => (x[f] || '').toLowerCase())); const val = String(c.val ?? '').toLowerCase(); return c.op === 'neq' ? !hay.includes(val) : c.op === 'eq' ? hay.includes(val) : hay.some(h => h.includes(val)); }
    if (isMultiSrc(s) && (c.op === 'has' || c.op === 'hasnt' || c.op === 'eq' || c.op === 'neq')) { const l = Array.isArray(v) ? v : [v]; return (c.op === 'hasnt' || c.op === 'neq') ? !l.includes(c.val) : l.includes(c.val); }
    if (NUMOPS.includes(c.op)) { const a = numVal(s, v), b = num(c.val); if (a != null && !isNaN(b)) return cmpNum(c.op, a, b); if (isNumLike(s)) return false; }
    if (s.t === 'date' || s.t === 'time') { const a = String(v), b = String(c.val); return c.op === 'gt' ? a > b : c.op === 'gte' ? a >= b : c.op === 'lt' ? a < b : c.op === 'lte' ? a <= b : c.op === 'neq' ? a !== b : a === b; }
    if (c.op === 'txt') return String(v).toLowerCase().includes(String(c.val).toLowerCase());
    return c.op === 'neq' ? String(v) !== String(c.val) : String(v) === String(c.val);
  }
  /* stato di ogni condizione (per anteprima e diagnosi): [{ok, txt}] + esito complessivo */
  function condState(x, ans, byId) {
    const cs = conds(x); const list = cs.map(c => { const s = byId[c.qid]; if (!s) return { ok: true, txt: 'condizione su domanda rimossa' };
      const srcOk = qActive(s, ans, byId, new Set()); const ok = srcOk && evalCond(c, s, (ans || {})[s.id]);
      const cur = (ans || {})[s.id]; const curTxt = empty(cur) ? 'nessuna risposta' : isNumLike(s) && numVal(s, cur) != null && !isNum(s) ? String(numVal(s, cur)) : Array.isArray(cur) ? cur.join(', ') : typeof cur === 'object' ? 'risposta presente' : String(cur);
      return { ok, txt: `«${(s.q || 'domanda precedente').slice(0, 50)}» ${opLab(c.op, s.t)}${c.op === 'filled' ? '' : ` «${c.val}»`} (ora: ${curTxt})` }; });
    const ok = !cs.length ? true : (x.logic === 'any' ? list.some(z => z.ok) : list.every(z => z.ok));
    return { ok, list };
  }
  /* avvisi builder: condizioni che non possono mai valere insieme, o soglie fuori scala */
  function condWarn(x, qs) {
    const cs = conds(x); if (!cs.length) return ''; const out = []; const byId = byIdOf(qs || []);
    const iv = {};
    cs.forEach(c => { const s = byId[c.qid]; if (!s) return;
      if (NUMOPS.includes(c.op) && isNumLike(s)) { const b = num(c.val); if (isNaN(b)) { out.push('una soglia non è un numero'); return; }
        const r = range(s); if (r && (c.op === 'eq' || c.op === 'neq') && (b < r[0] || b > r[1])) out.push(`il valore ${b} è fuori dalla scala ${r[0]}–${r[1]} di «${(s.q || '').slice(0, 40)}»`);
        if (x.logic !== 'any') { const z = iv[c.qid] = iv[c.qid] || { lo: -Infinity, hi: Infinity, eq: null, neq: [] };
          if (c.op === 'gt') z.lo = Math.max(z.lo, b + 1e-9); if (c.op === 'gte') z.lo = Math.max(z.lo, b); if (c.op === 'lt') z.hi = Math.min(z.hi, b - 1e-9); if (c.op === 'lte') z.hi = Math.min(z.hi, b);
          if (c.op === 'eq') { if (z.eq != null && z.eq !== b) out.push('due valori uguali diversi sulla stessa domanda'); z.eq = b; } if (c.op === 'neq') z.neq.push(b); } }
      if ((c.op === 'eq' || c.op === 'has') && x.logic !== 'any') { const same = cs.filter(o => o !== c && o.qid === c.qid && (o.op === 'eq' || o.op === 'has') && String(o.val) !== String(c.val)); if (same.length && !isMultiSrc(s)) out.push('due risposte diverse richieste sulla stessa domanda'); }
    });
    Object.values(iv).forEach(z => { if (z.lo > z.hi) out.push('le soglie sulla stessa domanda si escludono'); if (z.eq != null && (z.eq < z.lo || z.eq > z.hi)) out.push('il valore richiesto è fuori dalle soglie'); if (z.eq != null && z.neq.includes(z.eq)) out.push('lo stesso valore è richiesto ed escluso'); });
    return out.length ? 'Attenzione: ' + [...new Set(out)].join('; ') + '. Con queste condizioni la domanda potrebbe non comparire mai.' : '';
  }
  /* voci per cui ripetere la domanda: le scelte fatte nella domanda indicata in x.per, meno quelle escluse */
  function perItems(x, ans, byId) {
    if (!x.per || !x.per.qid) return null; const s = byId[x.per.qid]; if (!s) return null;
    const v = (ans || {})[s.id]; const l = empty(v) ? [] : Array.isArray(v) ? v : [String(v)]; const ex = x.per.ex || [];
    return l.filter(k => !ex.includes(k));
  }
  function qActive(x, ans, byId, seen) {
    seen = seen || new Set(); if (seen.has(x.id)) return false; seen.add(x.id);
    const cs = conds(x);
    if (cs.length) {
      const res = cs.map(c => { const s = byId[c.qid]; if (!s) return true; return qActive(s, ans, byId, new Set(seen)) && evalCond(c, s, (ans || {})[s.id]); });
      if (!(x.logic === 'any' ? res.some(Boolean) : res.every(Boolean))) return false;
    }
    if (x.per && x.per.qid) { const s = byId[x.per.qid]; if (s) { if (!qActive(s, ans, byId, new Set(seen))) return false; const it = perItems(x, ans, byId); if (!it || !it.length) return false; } }
    return true;
  }
  const byIdOf = qs => { const m = {}; (qs || []).forEach(x => m[x.id] = x); return m; };
  const active = (qs, ans) => { const m = byIdOf(qs); return (qs || []).filter(x => qActive(x, ans || {}, m)); };
  const answerable = x => x.t !== 'info';
  /* risposta completa? per le domande ripetute serve un valore per ogni voce; per la torta il totale 100 */
  function answered(x, v, ans, byId) {
    if (!answerable(x)) return true;
    const it = perItems(x, ans, byId || {});
    if (it) return it.length > 0 && it.every(k => one(x, (v || {})[k]));
    return one(x, v);
  }
  function one(x, v) {
    if (empty(v)) return false;
    if (x.t === 'contact') return ctNorm(v).length > 0;
    if (x.t === 'alloc') return Math.round(Object.values(v || {}).reduce((a, b) => a + (+b || 0), 0)) === 100;
    if (x.t === 'matrix') return (x.opts || []).every(r => !empty((v || {})[r]));
    return true;
  }
  /* testo e operazioni da salvare: solo domande attive, solo le voci correnti delle domande ripetute */
  function payload(qs, ans) {
    const m = byIdOf(qs), out = {};
    active(qs, ans).forEach(x => {
      let v = ans[x.id]; const it = perItems(x, ans, m);
      if (it && v && typeof v === 'object') { const o = {}; it.forEach(k => { if (v[k] !== undefined) o[k] = v[k]; }); v = o; }
      if (x.t === 'contact') { const cs = ctNorm(v); if (cs.length) out[x.id] = cs; }
      else if (v !== undefined) out[x.id] = v;
      if (ans[x.id + ':f'] !== undefined) out[x.id + ':f'] = ans[x.id + ':f'];
    });
    return out;
  }
  /* avanzamento sulle sole domande attive: totale e percentuale si riaggiustano quando una condizionale compare/scompare */
  function progress(qs, ans) { const m = byIdOf(qs); let done = 0, tot = 0; active(qs, ans).filter(answerable).forEach(x => { tot++; if (answered(x, (ans || {})[x.id], ans, m)) done++; }); return { done, tot, pct: tot ? Math.round(done / tot * 100) : 0 }; }
  function cleanConds(qs) {
    let n = 0; (qs || []).forEach((x, i) => {
      const keep = conds(x).filter(c => { const si = qs.findIndex(y => y.id === c.qid); const s = qs[si]; if (!s || si >= i) return false; const so = srcOpts(s);
        if (!condOps(s).includes(c.op)) return false; if (c.op === 'filled') return true;
        if (empty(c.val)) return false;
        /* soglie di confronto: qualsiasi numero è valido (es. ≥6), non deve stare tra le opzioni della scala */
        if (NUMOPS.includes(c.op) && isNumLike(s) && !(s.t === 'contact' && (c.op === 'eq' || c.op === 'neq') && isNaN(num(c.val)))) return !isNaN(num(c.val));
        if (NUMOPS.includes(c.op) && (s.t === 'date' || s.t === 'time')) return true;
        return !(so && !so.includes(String(c.val))); });
      n += conds(x).length - keep.length; setConds(x, keep);
      if (x.per) { const si = qs.findIndex(y => y.id === x.per.qid); const s = qs[si]; if (!s || si >= i || !['multi', 'choice', 'imgchoice'].includes(s.t)) { delete x.per; n++; } }
    });
    return n;
  }
  function setConds(x, cs) { delete x.cond; delete x.conds; if (!cs.length) { delete x.logic; return; } x.cond = cs[0]; if (cs.length > 1) x.conds = cs; else delete x.logic; } // x.cond resta per le versioni vecchie dell'app
  const condTxt = (x, qs) => { const cs = conds(x); if (!cs.length && !x.per) return '';
    const p = cs.map(c => { const s = (qs || []).find(y => y.id === c.qid); if (!s) return ''; return `a «${(s.q || 'domanda precedente').slice(0, 60)}» risponde ${opLab(c.op, s.t)}${c.op === 'filled' ? '' : ` «${c.val}»`}`; }).filter(Boolean);
    let t = p.length ? 'Compare solo se ' + p.join(x.logic === 'any' ? ' oppure se ' : ' e se ') : '';
    if (x.per) { const s = (qs || []).find(y => y.id === x.per.qid); if (s) t += (t ? '. ' : '') + `Si ripete per ogni voce scelta in «${(s.q || '').slice(0, 60)}»`; }
    return t; };

  /* ---------- link, foto e video ---------- */
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m && m[1]; };
  const drId = u => { const m = String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=|thumbnail\?id=)([\w-]{20,})/); return m && m[1]; };
  const isImg = u => /\.(jpe?g|png|webp|gif|avif)(\?|#|$)/i.test(u) || /^media:.*\.(jpe?g|png|webp|gif|avif|heic)$/i.test(u);
  const isVid = u => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u);
  const URLRX = /https?:\/\/[^\s<>"')]+/gi;
  /* separa il testo della domanda dai link: i link diventano anteprime, nel testo resta solo la frase */
  function split(q) {
    const urls = String(q || '').match(URLRX) || [];
    const text = String(q || '').replace(/\s*\(?\s*(?:link|url)?\s*:?\s*https?:\/\/[^\s<>"')]+\)?/gi, '').replace(/\s+([?.!,;:])/g, '$1').trim();
    return { text, urls };
  }
  const signedC = {};
  async function srcOf(ref) {
    if (!/^media:/.test(ref)) return ref; const p = ref.slice(6); const c = signedC[p]; if (c && c.t > Date.now()) return c.u;
    const { data } = await dc().sb.storage.from('media').createSignedUrl(p, 3600); const u = data && data.signedUrl || ''; if (u) signedC[p] = { u, t: Date.now() + 50 * 60e3 }; return u;
  }
  function card(u) {
    const y = ytId(u), d = drId(u);
    const th = y ? `https://i.ytimg.com/vi/${y}/hqdefault.jpg` : d ? `https://drive.google.com/thumbnail?id=${d}&sz=w800` : isImg(u) && !/^media:/.test(u) ? u : '';
    const vid = y || isVid(u); const kind = y || isVid(u) ? 'Guarda il video' : isImg(u) ? 'Apri la foto' : d ? 'Guarda' : 'Apri il link';
    if (!y && !d && !isImg(u) && !isVid(u)) return `<a class="qx-lk" href="${esc(u)}" target="_blank" rel="noopener">🔗 ${esc(u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a>`;
    return `<button type="button" class="qx-md" data-qxv="${esc(u)}" aria-label="${kind}"><span class="qx-th" ${th ? `style="background-image:url('${esc(th)}')"` : ''} ${/^media:/.test(u) ? `data-qxs="${esc(u)}"` : ''}></span><span class="qx-pl">${vid ? '▶' : d ? '▶ Apri' : '🔍'}</span><span class="qx-cap">${kind} qui nell'app</span></button>`;
  }
  const mediaHtml = urls => urls && urls.length ? `<div class="qx-mds">${urls.map(card).join('')}</div>` : '';
  async function hydrate(root) {
    root.querySelectorAll('[data-qxs]').forEach(async el => { const u = await srcOf(el.dataset.qxs); if (u) el.style.backgroundImage = `url("${u}")`; el.removeAttribute('data-qxs'); });
    root.querySelectorAll('img[data-qxi]').forEach(async el => { const u = await srcOf(el.dataset.qxi); if (u) el.src = u; el.removeAttribute('data-qxi'); });
    root.querySelectorAll('[data-qxf]').forEach(async el => { const { data } = await dc().sb.storage.from('files').createSignedUrl(el.dataset.qxf, 3600); const u = data && data.signedUrl; if (!u) return; if (el.tagName === 'IMG') el.src = u; else el.href = u; el.removeAttribute('data-qxf'); });
  }
  /* visore a tutto schermo dentro l'app: YouTube e video diretti partono da soli; Drive usa il suo lettore */
  async function view(u) {
    const o = document.createElement('div'); o.className = 'qx-vw';
    const y = ytId(u), d = drId(u); const src = await srcOf(u);
    const body = y ? `<iframe src="https://www.youtube-nocookie.com/embed/${y}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`
      : d ? `<iframe src="https://drive.google.com/file/d/${d}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        : isVid(u) ? `<video src="${esc(src)}" controls autoplay playsinline></video>` : `<img src="${esc(src)}" alt="">`;
    o.innerHTML = `<div class="qx-vb">${body}</div><button type="button" class="qx-vx" data-close aria-label="Chiudi">✕</button>${d ? '<small class="qx-vn">Se è un video, tocca ▶ al centro per farlo partire</small>' : ''}`;
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) o.remove(); });
    document.body.appendChild(o);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-qxv]'); if (b) { e.preventDefault(); view(b.dataset.qxv); } });

  /* ---------- compilazione (cliente) ---------- */
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const key = (id, k) => `data-qi="${esc(id)}"${k != null ? ` data-qk="${esc(k)}"` : ''}`;
  function ctl(x, v, k) {
    const K = key(x.id, k), r = range(x);
    if (x.t === 'emoji') return `<div class="qx-emo">${EMO.map((e, i) => `<button type="button" ${K} data-qv="${i + 1}" class="${String(v) === String(i + 1) ? 'on' : ''}" aria-label="${EMO_L[i]}"><span>${e}</span><small>${EMO_L[i]}</small></button>`).join('')}</div>`;
    if (x.t === 'stars') return `<div class="qx-st" style="--n:${r[1]}">${Array.from({ length: r[1] }, (_, i) => `<button type="button" ${K} data-qv="${i + 1}" class="${+v >= i + 1 ? 'on' : ''}" aria-label="${i + 1} stelle">★</button>`).join('')}</div>`;
    if (r) {
      const [a, b] = r, n = b - a + 1, cur = num(v), disp = x.t === 'rating' ? (x.disp || 'num') : 'num';
      const lab = (x.lmin || x.lmax) ? `<div class="qx-sl"><span>${esc(x.lmin || '')}</span><span>${esc(x.lmax || '')}</span></div>` : x.t === 'scale' ? '<div class="qx-sl"><span>per niente</span><span>moltissimo</span></div>' : '';
      if (disp === 'slider') return `<div class="qx-rg"><input type="range" ${K} data-qr min="${a}" max="${b}" step="${x.step || 1}" value="${isNaN(cur) ? Math.round((a + b) / 2) : cur}" class="${isNaN(cur) ? 'unset' : ''}"><output>${(isNaN(cur) ? Math.round((a + b) / 2) : esc(cur)) + (x.unit ? ' ' + esc(x.unit) : ' / ' + b)}${isNaN(cur) ? '<small>trascina</small>' : ''}</output></div>${lab}`;
      const cells = []; for (let i = 0; i < n; i++) { const val = a + i; const on = !isNaN(cur) && val <= cur; cells.push(`<button type="button" ${K} data-qv="${val}" class="${on ? 'on' : ''}${val === cur ? ' cur' : ''}" style="--k:${n > 1 ? i / (n - 1) : 1}" aria-label="${val}">${disp === 'bar' ? '' : val}</button>`); }
      return `<div class="qx-sc ${disp === 'bar' ? 'bar' : ''}" style="--n:${n}">${cells.join('')}</div>${disp === 'bar' ? `<div class="qx-sv">${isNaN(cur) ? 'Tocca la barra' : `<b>${esc(cur)}</b> su ${b}`}</div>` : ''}${lab}`;
    }
    if (x.t === 'yesno' || x.t === 'choice') { const op = x.t === 'yesno' ? ['Sì', 'No'] : x.opts || []; return `<div class="xopt ${x.t === 'yesno' ? 'qx-yn' : ''}">${op.map(p => `<button type="button" ${K} data-qv="${esc(p)}" class="${String(v) === p ? 'on' : ''}">${esc(p)}</button>`).join('')}</div>`; }
    if (x.t === 'multi') return `<div class="xopt">${(x.opts || []).map(p => `<button type="button" ${K} data-qm="${esc(p)}" class="${(v || []).includes(p) ? 'on' : ''}">${esc(p)}</button>`).join('')}</div>`;
    if (x.t === 'imgchoice') return `<div class="qx-ic">${(x.opts || []).map((p, i) => { const im = (x.imgs || [])[i] || ''; const on = x.many ? (v || []).includes(p) : String(v) === p;
      return `<button type="button" ${K} ${x.many ? `data-qm="${esc(p)}"` : `data-qv="${esc(p)}"`} class="${on ? 'on' : ''}"><span class="qx-th" ${im && !/^media:/.test(im) ? `style="background-image:url('${esc(drId(im) ? `https://drive.google.com/thumbnail?id=${drId(im)}&sz=w600` : im)}')"` : ''} ${/^media:/.test(im) ? `data-qxs="${esc(im)}"` : ''}></span><b>${esc(p)}</b></button>`; }).join('')}</div>`;
    if (x.t === 'alloc') { const o = v || {}; const tot = Math.round(Object.values(o).reduce((s, y) => s + (+y || 0), 0));
      return `<div class="qx-al"><div class="qx-pie" style="background:${pie(x.opts || [], o)}"><span>${tot}%</span></div><div class="qx-alr">${(x.opts || []).map((p, i) => `<label><span><i style="background:${COL[i % COL.length]}"></i>${esc(p)} <b>${+o[p] || 0}%</b></span><input type="range" min="0" max="100" step="5" ${key(x.id, k)} data-qa="${esc(p)}" value="${+o[p] || 0}"></label>`).join('')}</div></div><div class="qx-sv ${tot === 100 ? 'ok' : ''}">${tot === 100 ? 'Perfetto: hai distribuito il 100%' : tot > 100 ? `Hai superato di ${tot - 100}%` : `Restano da distribuire ${100 - tot}%`}</div>`; }
    if (x.t === 'rank') { const l = Array.isArray(v) && v.length ? v : (x.opts || []); return `<ol class="qx-rk">${l.map((p, i) => `<li><b>${i + 1}</b><span>${esc(p)}</span><button type="button" ${K} data-qo="${i}|-1" ${i ? '' : 'disabled'} aria-label="Su">▲</button><button type="button" ${K} data-qo="${i}|1" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Giù">▼</button></li>`).join('')}</ol>${Array.isArray(v) && v.length ? '<small class="note">Ordine salvato</small>' : `<button type="button" class="chip" ${K} data-qok>L'ordine va bene così</button>`}`; }
    if (x.t === 'matrix') { const o = v || {}; return `<div class="qx-mx">${(x.opts || []).map(r => `<div class="qx-mr"><b>${esc(r)}</b><div class="xopt">${(x.cols || []).map(c => `<button type="button" ${K} data-qrow="${esc(r)}" data-qv="${esc(c)}" class="${o[r] === c ? 'on' : ''}">${esc(c)}</button>`).join('')}</div></div>`).join('')}</div>`; }
    if (x.t === 'file') return files(x, v, K, x.accept);
    if (x.t === 'sign') return `<div class="qx-sg"><canvas ${K} data-qsg width="600" height="200"></canvas>${v ? `<img src="${esc(v)}" alt="Firma" class="qx-sgi">` : '<small class="note">Firma qui sopra col dito</small>'}<button type="button" class="chip" ${K} data-qsgx>Cancella firma</button></div>`;
    if (x.t === 'contact') { const cs = ctRaw(v); const errs = ctErrors(cs);
      const errOf = (i, f) => { const e = errs.find(y => y.i === i && y.f === f); return `<small class="qx-ce" data-qce="${i}|${f}" ${e ? '' : 'hidden'}>${e ? esc(e.msg) : ''}</small>`; };
      return `<div class="qx-ct">${cs.map((c, i) => `<div class="qx-cc"><div class="qx-ch"><b>Contatto ${i + 1}</b>${cs.length > 1 || c.n || c.t || c.e ? `<button type="button" class="chip" ${K} data-qcx="${i}">Rimuovi</button>` : ''}</div>
        <label>Nome e Cognome<input ${K} data-qc="${i}|n" type="text" autocomplete="name" value="${esc(c.n)}" placeholder="es. Mario Rossi"></label>
        <label>Numero di Telefono<input ${K} data-qc="${i}|t" type="tel" inputmode="tel" autocomplete="tel" value="${esc(c.t)}" placeholder="es. +39 333 1234567"></label>${errOf(i, 't')}
        <label>Email<input ${K} data-qc="${i}|e" type="email" inputmode="email" autocomplete="email" value="${esc(c.e)}" placeholder="es. mario.rossi@email.it"></label>${errOf(i, 'e')}</div>`).join('')}
      <button type="button" class="qx-up" ${K} data-qca>＋ Aggiungi contatto</button>
      <small class="note" style="display:block;margin-top:4px">Puoi compilare anche un solo campo per contatto; le schede vuote non vengono salvate.</small></div>`; }
    if (x.t === 'long') return `<textarea ${K} data-qt rows="3">${esc(v)}</textarea>`;
    const ty = x.t === 'date' ? 'date' : x.t === 'time' ? 'time' : 'text';
    return `<div class="qx-in"><input ${K} data-qt type="${ty}" ${x.t === 'number' ? 'inputmode="decimal"' : ''} value="${esc(v)}">${x.unit && x.t === 'number' ? `<span>${esc(x.unit)}</span>` : ''}</div>`;
  }
  function files(x, v, K, accept) {
    const l = Array.isArray(v) ? v : [];
    const acc = accept === 'img' ? 'image/*' : accept === 'video' ? 'video/*' : 'image/*,video/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt';
    return `<div class="qx-fl">${l.map((f, i) => `<span class="qx-f">${/^image\//.test(f.type || '') ? `<img data-qxf="${esc(f.path)}" alt="">` : `<span>${/^video\//.test(f.type || '') ? '🎬' : '📄'}</span>`}<small>${esc(f.name)}</small><button type="button" ${K} data-qfx="${i}" aria-label="Togli">✕</button></span>`).join('')}
      <label class="qx-up">＋ ${accept === 'img' ? 'Aggiungi foto' : accept === 'video' ? 'Aggiungi video' : 'Aggiungi foto o file'}<input type="file" ${K} data-qf accept="${acc}" multiple hidden></label></div>`;
  }
  const COL = ['#1572e8', '#5fb4ff', '#0b4fb0', '#8cc0ff', '#0b0d12', '#2f9e7a', '#f2a93b', '#c2410c', '#7c3aed', '#94a3b8'];
  function pie(opts, o) { let a = 0; const seg = opts.map((p, i) => { const v = Math.max(0, +o[p] || 0); const s = `${COL[i % COL.length]} ${a}% ${a + v}%`; a += v; return s; }); if (a < 100) seg.push(`var(--ice) ${a}% 100%`); return `conic-gradient(${seg.join(',')})`; }

  /* corpo della domanda: testo pulito, aiuto, media, controllo (ripetuto per ogni voce se x.per) e allegati */
  function body(x, ans, byId, ro) {
    const { urls } = split(x.q); const med = [...urls, ...(x.media || [])];
    let h = (x.help ? `<p class="qx-hp">${esc(x.help)}</p>` : '') + mediaHtml(med);
    if (!answerable(x)) return h;
    if (ro) return h + `<div class="xans">${fmt(x, ans[x.id], ans)}</div>`;
    const it = perItems(x, ans, byId);
    if (it) h += it.length ? `<div class="qx-per">${it.map(k => `<div class="qx-pi"><div class="qx-pk">${esc(k)}</div>${ctl(x, (ans[x.id] || {})[k], k)}</div>`).join('')}</div>` : '';
    else h += ctl(x, ans[x.id]);
    if (x.attach) h += `<div class="qx-att">${files(x, ans[x.id + ':f'], key(x.id + ':f'), 'any')}</div>`;
    return h;
  }
  const title = x => esc(split(x.q).text || x.q);

  /* gestione eventi della compilazione: aggiorna ans e ridisegna la sola domanda toccata */
  function bind(root, ans, ctx) {
    const qs = ctx.qs; const byId = byIdOf(qs);
    const get = (id, k) => k != null ? ((ans[id] || {})[k]) : ans[id];
    const set = (id, k, v) => { if (k != null) { const o = ans[id] = (ans[id] && typeof ans[id] === 'object' && !Array.isArray(ans[id])) ? ans[id] : {}; if (empty(v)) delete o[k]; else o[k] = v; } else ans[id] = v; };
    const qOf = id => byId[String(id).replace(/:f$/, '')];
    const redraw = id => { const x = qOf(id); const el = root.querySelector(`[data-qid="${CSS.escape(x.id)}"] .qx-b`); if (el) { el.innerHTML = body(x, ans, byId, false); hydrate(el); } };
    const changed = id => { redraw(id); ctx.onChange && ctx.onChange(); };
    root.addEventListener('click', e => {
      const t = e.target.closest('[data-qi]'); if (!t || t.tagName === 'INPUT' || t.tagName === 'CANVAS') return; const id = t.dataset.qi, k = t.dataset.qk; const x = qOf(id); if (!x) return;
      if (t.dataset.qrow) { const o = Object.assign({}, get(id, k) || {}); o[t.dataset.qrow] = o[t.dataset.qrow] === t.dataset.qv ? undefined : t.dataset.qv; if (o[t.dataset.qrow] === undefined) delete o[t.dataset.qrow]; set(id, k, o); return changed(id); }
      if (t.dataset.qv != null) { const cur = get(id, k); set(id, k, String(cur) === t.dataset.qv && x.t !== 'yesno' && !range(x) ? '' : t.dataset.qv); return changed(id); }
      if (t.dataset.qm != null) { const l = (get(id, k) || []).slice(); const i = l.indexOf(t.dataset.qm); i < 0 ? l.push(t.dataset.qm) : l.splice(i, 1); set(id, k, l); return changed(id); }
      if (t.dataset.qo) { const [i, d] = t.dataset.qo.split('|').map(Number); const l = (Array.isArray(get(id, k)) && get(id, k).length ? get(id, k) : (x.opts || [])).slice(); const y = l.splice(i, 1)[0]; l.splice(i + d, 0, y); set(id, k, l); return changed(id); }
      if (t.dataset.qok != null) { set(id, k, (x.opts || []).slice()); return changed(id); }
      if (t.dataset.qca != null) { set(id, k, ctAdd(get(id, k))); return changed(id); }
      if (t.dataset.qcx != null) { set(id, k, ctRemove(get(id, k), +t.dataset.qcx)); return changed(id); }
      if (t.dataset.qfx != null) { const l = (get(id, k) || []).slice(); l.splice(+t.dataset.qfx, 1); set(id, k, l); return changed(id); }
      if (t.dataset.qsgx != null) { set(id, k, ''); return changed(id); }
    });
    root.addEventListener('input', e => { const t = e.target; if (!t.dataset || t.dataset.qi == null) return; const id = t.dataset.qi, k = t.dataset.qk;
      if (t.dataset.qc != null) { const [ci, cf] = t.dataset.qc.split('|'); const nv = ctSet(get(id, k), +ci, cf, t.value); set(id, k, nv);
        const wrap = t.closest('.qx-ct'); if (wrap) { const errs = ctErrors(nv); wrap.querySelectorAll('[data-qce]').forEach(el => { const [ei, ef] = el.dataset.qce.split('|'); const er = errs.find(y => y.i === +ei && y.f === ef); el.textContent = er ? er.msg : ''; el.hidden = !er; }); }
        ctx.onChange && ctx.onChange(); return; }
      if (t.dataset.qt != null) { set(id, k, t.value); ctx.onChange && ctx.onChange(); return; }
      if (t.dataset.qr != null) { set(id, k, t.value); t.classList.remove('unset'); const x = qOf(id); t.nextElementSibling.textContent = t.value + (x.unit ? ' ' + x.unit : ''); ctx.onChange && ctx.onChange(); return; }
      if (t.dataset.qa != null) { const o = Object.assign({}, get(id, k) || {}); o[t.dataset.qa] = +t.value; set(id, k, o); const x = qOf(id);
        const wrap = t.closest('.qx-al'); wrap.querySelector('.qx-pie').style.background = pie(x.opts || [], o); const tot = Math.round(Object.values(o).reduce((s, y) => s + (+y || 0), 0)); wrap.querySelector('.qx-pie span').textContent = tot + '%'; t.previousElementSibling.querySelector('b').textContent = t.value + '%';
        const sv = wrap.nextElementSibling; sv.className = 'qx-sv' + (tot === 100 ? ' ok' : ''); sv.textContent = tot === 100 ? 'Perfetto: hai distribuito il 100%' : tot > 100 ? `Hai superato di ${tot - 100}%` : `Restano da distribuire ${100 - tot}%`; ctx.onChange && ctx.onChange(); } });
    root.addEventListener('change', async e => { const t = e.target; if (!t.dataset || t.dataset.qf == null) return; const id = t.dataset.qi, k = t.dataset.qk; const fl = [...t.files]; if (!fl.length) return;
      if (!ctx.upload) { window.alert && null; return; }
      const lab = t.closest('.qx-up'); if (lab) lab.firstChild.textContent = 'Caricamento… ';
      try { const l = (get(id, k) || []).slice(); for (const f of fl) l.push(await ctx.upload(f)); set(id, k, l); } catch (x) { ctx.toast && ctx.toast('Caricamento non riuscito: ' + (x.message || x)); }
      changed(id); });
    /* firma: disegno con dito/mouse, salvata come immagine PNG nella risposta */
    root.addEventListener('pointerdown', e => { const c = e.target.closest('canvas[data-qsg]'); if (!c) return; e.preventDefault(); const g = c.getContext('2d'); const r = c.getBoundingClientRect(); const sx = c.width / r.width, sy = c.height / r.height;
      g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0b0d12'; g.beginPath(); g.moveTo((e.clientX - r.left) * sx, (e.clientY - r.top) * sy); c.setPointerCapture(e.pointerId); c._d = true;
      c.onpointermove = ev => { if (!c._d) return; g.lineTo((ev.clientX - r.left) * sx, (ev.clientY - r.top) * sy); g.stroke(); };
      c.onpointerup = () => { c._d = false; set(c.dataset.qi, c.dataset.qk, c.toDataURL('image/png')); const n = c.parentNode.querySelector('.note'); if (n) n.textContent = 'Firma acquisita'; ctx.onChange && ctx.onChange(); }; });
    return { refreshPer: () => qs.forEach(x => { if (!x.per) return; const el = root.querySelector(`[data-qid="${CSS.escape(x.id)}"]`); if (!el) return; const sig = JSON.stringify(perItems(x, ans, byId)); if (el.dataset.ps !== sig) { el.dataset.ps = sig; redraw(x.id); } }) };
  }

  /* ---------- risposte lette dal coach ---------- */
  function fmt(x, v, ans) {
    const none = '<span class="note">nessuna risposta</span>';
    const it = x.per && v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : null;
    let h;
    if (it) h = it.length ? `<div class="qx-fp">${it.map(k => `<div><span>${esc(k)}</span>${fmt1(x, v[k])}</div>`).join('')}</div>` : none;
    else h = fmt1(x, v);
    const fl = ans && ans[x.id + ':f']; if (Array.isArray(fl) && fl.length) h += fmtFiles(fl);
    return h;
  }
  function fmt1(x, v) {
    if (empty(v)) return '<span class="note">nessuna risposta</span>';
    const r = range(x);
    if (x.t === 'emoji') return `${EMO[+v - 1] || ''} ${esc(EMO_L[+v - 1] || v)}`;
    if (x.t === 'stars') return `<span class="qx-fs">${'★'.repeat(+v)}<i>${'★'.repeat(Math.max(0, r[1] - +v))}</i></span> ${esc(v)}/${r[1]}`;
    if (r) { const p = Math.max(0, Math.min(100, (num(v) - r[0]) / Math.max(1, r[1] - r[0]) * 100)); return `<span class="qx-fv"><span class="qx-fb"><i style="width:${p}%"></i></span> <b>${esc(v)}</b>/${r[1]}${x.unit ? ' ' + esc(x.unit) : ''}</span>`; }
    if (x.t === 'alloc') return `<div class="qx-fa"><span class="qx-pie sm" style="background:${pie(x.opts || [], v)}"></span><span>${(x.opts || []).filter(p => +v[p]).map(p => `${esc(p)} <b>${+v[p]}%</b>`).join('<br>')}</span></div>`;
    if (x.t === 'rank') return `<ol class="qx-fo">${(v || []).map(p => `<li>${esc(p)}</li>`).join('')}</ol>`;
    if (x.t === 'matrix') return (x.opts || []).map(r2 => `${esc(r2)}: <b>${esc((v || {})[r2] || '—')}</b>`).join('<br>');
    if (x.t === 'contact') { const cs = ctNorm(v); if (!cs.length) return '<span class="note">nessuna risposta</span>';
      return `<div class="qx-cf">${cs.map(c => `<div class="qx-cfr">${c.n ? `<b>${esc(c.n)}</b>` : ''}${c.t ? `<a href="tel:${esc(c.t.replace(/[\s()./-]/g, ''))}">📞 ${esc(c.t)}</a>` : ''}${c.e ? `<a href="mailto:${esc(c.e)}">✉️ ${esc(c.e)}</a>` : ''}</div>`).join('')}</div>`; }
    if (x.t === 'file') return fmtFiles(v);
    if (x.t === 'sign') return `<img src="${esc(v)}" alt="Firma" class="qx-sgi">`;
    if (Array.isArray(v)) return esc(v.join(', '));
    if (x.t === 'date') return esc(fmtD(v));
    if (x.t === 'number' && x.unit) return esc(v + ' ' + x.unit);
    return esc(v);
  }
  const fmtFiles = l => `<div class="qx-fl">${(l || []).map(f => `<a class="qx-f" data-qxf="${esc(f.path)}" target="_blank" rel="noopener">${/^image\//.test(f.type || '') ? `<img data-qxf="${esc(f.path)}" alt="">` : `<span>${/^video\//.test(f.type || '') ? '🎬' : '📄'}</span>`}<small>${esc(f.name)}</small></a>`).join('')}</div>`;

  /* ---------- editor: campi in più per tipo ---------- */
  function typeSelect(x, i) {
    const groups = {}; Object.keys(TYPES).forEach(t => (groups[TYPES[t].g] = groups[TYPES[t].g] || []).push(t));
    return `<select data-qt="${i}">${Object.keys(groups).map(g => `<optgroup label="${g}">${groups[g].map(t => `<option value="${t}" ${x.t === t ? 'selected' : ''}>${TYPES[t].i} ${TYPES[t].l}</option>`).join('')}</optgroup>`).join('')}</select>`;
  }
  const F = (i, f, v, ph, extra) => `<input data-qf2="${i}|${f}" value="${esc(v ?? '')}" placeholder="${esc(ph)}" ${extra || ''}>`;
  function editorExtra(x, i, qs) {
    let h = '';
    if (['choice', 'multi', 'alloc', 'rank', 'matrix'].includes(x.t)) h += `<label class="full qx-el">${x.t === 'matrix' ? 'Righe della tabella' : 'Opzioni'} (una per riga)<textarea data-qf2="${i}|opts" rows="${Math.min(8, Math.max(3, (x.opts || []).length + 1))}">${esc((x.opts || []).join('\n'))}</textarea></label>`;
    if (x.t === 'matrix') h += `<label class="full qx-el">Colonne (una per riga, es. Mai / A volte / Spesso)<textarea data-qf2="${i}|cols" rows="3">${esc((x.cols || []).join('\n'))}</textarea></label>`;
    if (x.t === 'imgchoice') h += `<label class="full qx-el">Opzioni con immagine: una per riga, «Etichetta | link della foto» (va bene anche un link Drive)<textarea data-qf2="${i}|imgopts" rows="4">${esc((x.opts || []).map((o, j) => o + ((x.imgs || [])[j] ? ' | ' + x.imgs[j] : '')).join('\n'))}</textarea></label><label class="full qx-chk"><input type="checkbox" data-qf2="${i}|many" ${x.many ? 'checked' : ''}> Più risposte possibili</label>`;
    if (x.t === 'rating') h += `<div class="full qx-er"><label>Da ${F(i, 'min', x.min ?? 1, '1', 'inputmode="numeric"')}</label><label>A ${F(i, 'max', x.max ?? 10, '10', 'inputmode="numeric"')}</label><label>Etichetta minimo ${F(i, 'lmin', x.lmin, 'es. nessun disagio')}</label><label>Etichetta massimo ${F(i, 'lmax', x.lmax, 'es. insopportabile')}</label>
      <label>Aspetto <select data-qf2="${i}|disp">${[['num', 'Numeri che si riempiono'], ['bar', 'Barra a livelli'], ['slider', 'Cursore']].map(([k, l]) => `<option value="${k}" ${(x.disp || 'num') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${x.disp === 'slider' ? `<label>Passo ${F(i, 'step', x.step || 1, '1', 'inputmode="decimal"')}</label><label>Unità ${F(i, 'unit', x.unit, 'es. ore')}</label>` : ''}</div>`;
    if (x.t === 'choice' && numOpts(x)) h += `<small class="full note">Le opzioni sono numeri in sequenza: il cliente le vede come scala che si riempie. Per sceglierne l'aspetto (barra, cursore) usa il tipo «Scala numerica».</small>`;
    if (x.t === 'stars') h += `<label class="full qx-el">Numero di stelle <select data-qf2="${i}|max"><option value="5" ${+x.max !== 10 ? 'selected' : ''}>5</option><option value="10" ${+x.max === 10 ? 'selected' : ''}>10</option></select></label>`;
    if (x.t === 'number') h += `<label class="full qx-el">Unità di misura (facoltativa) ${F(i, 'unit', x.unit, 'es. kg, ore, passi')}</label>`;
    if (x.t === 'contact') h += '<small class="full note">Il cliente aggiunge schede con Nome e Cognome, Numero di Telefono ed Email (contatti illimitati). Ogni campo è facoltativo: basta un campo compilato in un contatto; se la domanda è obbligatoria serve almeno un campo in almeno un contatto. Telefono ed email vengono controllati solo se compilati.</small>';
    if (x.t === 'file') h += `<label class="full qx-el">Cosa può caricare <select data-qf2="${i}|accept">${[['any', 'Foto, video o documenti'], ['img', 'Solo foto'], ['video', 'Solo video']].map(([k, l]) => `<option value="${k}" ${(x.accept || 'any') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    // ripeti per ogni voce scelta
    const srcs = qs.slice(0, i).filter(s => ['multi', 'choice', 'imgchoice'].includes(s.t) && !numOpts(s));
    if (answerable(x) && !['multi', 'imgchoice', 'matrix', 'alloc', 'rank', 'file', 'sign', 'contact'].includes(x.t) && srcs.length) {
      const s = x.per ? qs.find(y => y.id === x.per.qid) : null;
      h += `<div class="full qx-ep"><label>Una risposta per ogni voce scelta in <select data-qper="${i}"><option value="">— no, una risposta sola —</option>${srcs.map(p => `<option value="${p.id}" ${x.per && x.per.qid === p.id ? 'selected' : ''}>${esc((split(p.q).text || p.q).slice(0, 60))}</option>`).join('')}</select></label>
        ${s ? `<small class="note">Voci incluse (tocca per escludere, es. «nessun disturbo»):</small><div class="xopt">${(s.opts || []).map(o => `<button type="button" data-qex="${i}" data-v="${esc(o)}" class="${(x.per.ex || []).includes(o) ? '' : 'on'}">${esc(o)}</button>`).join('')}</div>` : ''}</div>`;
    }
    // media, aiuto, allegati
    const { urls } = split(x.q);
    h += `<details class="full qx-ed" ${x.help || (x.media || []).length || x.attach || urls.length ? 'open' : ''}><summary>Spiegazione, foto/video, allegati</summary>
      <label>Spiegazione sotto la domanda ${F(i, 'help', x.help, 'es. Guarda l\'immagine e scegli il numero più simile')}</label>
      <label>Foto o video da mostrare (link: Drive, YouTube, immagine; uno per riga)<textarea data-qf2="${i}|media" rows="2" placeholder="https://drive.google.com/file/d/…">${esc((x.media || []).filter(u => !/^media:/.test(u)).join('\n'))}</textarea></label>
      ${(x.media || []).filter(u => /^media:/.test(u)).map(u => `<span class="xtag" style="margin-right:6px">📷 caricata <button type="button" class="chip" data-qmrm="${i}" data-v="${esc(u)}" style="padding:0 6px;min-height:0">✕</button></span>`).join('')}
      <label class="qx-up" style="display:inline-flex">＋ Carica foto o video<input type="file" data-qmup="${i}" accept="image/*,video/*" hidden></label>
      ${urls.length ? `<small class="note" style="display:block">Link trovati nel testo: il cliente li vede già come anteprima dentro l'app.</small>${mediaHtml(urls)}` : ''}
      ${['text', 'long', 'choice', 'multi', 'yesno', 'number'].includes(x.t) ? `<label class="qx-chk"><input type="checkbox" data-qf2="${i}|attach" ${x.attach ? 'checked' : ''}> Il cliente può allegare foto o file a questa risposta</label>` : ''}</details>`;
    return h;
  }
  /* applica un campo dell'editor alla domanda */
  function editorSet(x, f, el) {
    const lines = s => String(s).split(/\n|,(?=\s*[^\d\s])/).map(s => s.trim()).filter(Boolean);
    if (f === 'opts') x.opts = String(el.value).split('\n').map(s => s.trim()).filter(Boolean);
    else if (f === 'cols') x.cols = String(el.value).split('\n').map(s => s.trim()).filter(Boolean);
    else if (f === 'imgopts') { const l = String(el.value).split('\n').map(s => s.trim()).filter(Boolean).map(s => s.split('|').map(y => y.trim())); x.opts = l.map(p => p[0]); x.imgs = l.map(p => p[1] || ''); }
    else if (f === 'media') { const up = (x.media || []).filter(u => /^media:/.test(u)); x.media = [...String(el.value).split('\n').map(s => s.trim()).filter(Boolean), ...up]; if (!x.media.length) delete x.media; }
    else if (el.type === 'checkbox') { if (el.checked) x[f] = true; else delete x[f]; }
    else { const v = el.value.trim(); if (v === '') delete x[f]; else x[f] = ['min', 'max', 'step'].includes(f) ? num(v) : v; }
    void lines;
  }

  const css = document.createElement('style');
  css.textContent = `
.qx-b{margin-top:6px}.qx-hp{margin:4px 0 6px;color:var(--mut);font-size:14px}
.qx-sc{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:4px;margin-top:10px}
.qx-sc button{aspect-ratio:1;max-height:46px;min-width:0;border:1.5px solid var(--line);background:var(--bg);border-radius:12px;font:inherit;font-weight:700;font-size:clamp(12px,3.6vw,16px);color:inherit;cursor:pointer;padding:0;transition:background .18s,transform .12s,border-color .18s}
.qx-sc button.on{background:color-mix(in srgb,var(--blu) calc(35% + var(--k)*65%),var(--cry));border-color:transparent;color:var(--tx-onacc,#fff)}
.qx-sc button.cur{transform:scale(1.1);box-shadow:0 4px 12px color-mix(in srgb,var(--blu) 40%,transparent)}
.qx-sc.bar{gap:0;border-radius:99px;overflow:hidden;border:1.5px solid var(--line)}.qx-sc.bar button{aspect-ratio:auto;height:30px;border:0;border-radius:0;border-right:1px solid var(--line);background:var(--ice2)}.qx-sc.bar button:last-child{border-right:0}
.qx-sc.bar button.on{border-right-color:transparent;background:color-mix(in srgb,var(--blu) calc(35% + var(--k)*65%),var(--cry))}.qx-sc.bar button.cur{transform:none;box-shadow:none}
.qx-sv{font-size:14px;color:var(--mut);margin-top:6px}.qx-sv b{color:var(--blu);font-size:18px}.qx-sv.ok{color:var(--tx-ok,#1b7f3a);font-weight:700}
.qx-sl{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--mut);margin-top:4px}
.qx-rg{display:flex;align-items:center;gap:12px;margin-top:10px}.qx-rg input{flex:1;accent-color:var(--blu);height:28px}.qx-rg input.unset{opacity:.55}.qx-rg output{min-width:84px;text-align:center;font-weight:900;font-size:19px;color:var(--blu);background:var(--ice);border:1.5px solid var(--blu);border-radius:10px;padding:6px 8px}.qx-rg output small{display:block;font-size:11px;font-weight:700;color:var(--mut)}
.qx-st{display:flex;gap:2px;margin-top:8px;flex-wrap:wrap}.qx-st button{border:0;background:none;font-size:clamp(26px,8vw,36px);color:var(--line);cursor:pointer;padding:0 2px;line-height:1;transition:color .15s,transform .12s}.qx-st button.on{color:var(--tx-warn,#f2a93b)}.qx-st button:active{transform:scale(1.2)}
.qx-emo{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:8px}.qx-emo button{border:1.5px solid var(--line);background:var(--bg);border-radius:14px;padding:8px 2px;cursor:pointer;color:inherit;font:inherit;display:grid;gap:2px;justify-items:center;filter:grayscale(.7);transition:filter .15s,transform .12s}.qx-emo span{font-size:28px}.qx-emo small{font-size:11px;color:var(--mut)}.qx-emo button.on{filter:none;border-color:var(--blu);background:var(--ice);transform:scale(1.05)}
.qx-yn button{min-width:90px;justify-content:center}
.qx-ic{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:8px}.qx-ic button{border:2px solid var(--line);background:var(--bg);border-radius:14px;padding:6px;cursor:pointer;color:inherit;font:inherit;text-align:center}.qx-ic .qx-th{display:block;aspect-ratio:4/3;border-radius:10px;background:var(--ice) center/cover no-repeat;margin-bottom:6px}.qx-ic button.on{border-color:var(--blu);box-shadow:0 0 0 3px color-mix(in srgb,var(--blu) 25%,transparent)}
.qx-al{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:8px}.qx-pie{width:120px;height:120px;border-radius:50%;display:grid;place-items:center;flex:none;transition:background .2s}.qx-pie span{width:64px;height:64px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-weight:800}.qx-pie.sm{width:46px;height:46px}
.qx-alr{flex:1;min-width:200px;display:grid;gap:4px}.qx-alr label{display:grid;margin:0;font-weight:600;font-size:14px}.qx-alr label span{display:flex;gap:6px;align-items:center}.qx-alr i{width:10px;height:10px;border-radius:3px;display:inline-block}.qx-alr b{margin-left:auto;color:var(--blu)}.qx-alr input{accent-color:var(--blu)}
.qx-rk{list-style:none;padding:0;margin:8px 0;display:grid;gap:6px}.qx-rk li{display:flex;gap:8px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:6px 8px;background:var(--ice2)}.qx-rk li b{width:26px;height:26px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-size:13px;flex:none}.qx-rk li span{flex:1}.qx-rk button{border:1px solid var(--line);background:var(--bg);border-radius:8px;width:36px;height:34px;cursor:pointer;color:inherit}.qx-rk button:disabled{opacity:.3}
.qx-mx{display:grid;gap:10px;margin-top:8px}.qx-mr{border-top:1px dashed var(--line);padding-top:8px}.qx-mr .xopt{margin-top:4px}
.qx-per{display:grid;gap:10px;margin-top:8px}.qx-pi{background:var(--ice2);border-radius:12px;padding:10px}.qx-pk{font-weight:700;font-size:14px;color:var(--blu2)}.qx-pi .qx-sc{margin-top:6px}
.qx-mds{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0}.qx-md{position:relative;border:1px solid var(--line);border-radius:14px;overflow:hidden;padding:0;background:var(--blk,#0b0d12);cursor:pointer;color:var(--tx-onacc,#fff);font:inherit;aspect-ratio:16/10}
.qx-md .qx-th{position:absolute;inset:0;background:#0b0d12 center/cover no-repeat;opacity:.85}.qx-md .qx-pl{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);background:color-mix(in srgb,var(--bg) 92%,transparent);color:var(--tx-body,var(--ink));border-radius:99px;padding:8px 14px;font-weight:800;font-size:15px;white-space:nowrap}
.qx-md .qx-cap{position:absolute;left:0;right:0;bottom:0;padding:6px 8px;font-size:12px;font-weight:700;background:linear-gradient(transparent,rgba(0,0,0,.7));text-align:left}
.qx-lk{display:inline-block;margin:6px 0;word-break:break-all}
.qx-vw{position:fixed;inset:0;z-index:90;background:rgba(5,7,10,.94);display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 52px) 10px calc(var(--sab) + 40px)}
.qx-vb{width:100%;max-width:1000px;height:100%;display:flex;align-items:center;justify-content:center}.qx-vb iframe{width:100%;height:100%;max-height:80vh;border:0;border-radius:12px;background:#000}.qx-vb img,.qx-vb video{max-width:100%;max-height:100%;border-radius:12px;object-fit:contain;touch-action:pinch-zoom}
.qx-vx{position:absolute;top:calc(env(safe-area-inset-top) + 8px);right:12px;width:42px;height:42px;border-radius:50%;border:0;background:var(--bg);color:var(--tx-body,var(--ink));font-size:18px;cursor:pointer}.qx-vn{position:absolute;bottom:calc(var(--sab) + 10px);left:0;right:0;text-align:center;color:var(--tx-onacc,#cfd8e6)}
.qx-fl{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center}.qx-f{position:relative;display:grid;justify-items:center;gap:2px;width:88px;font-size:11px;color:inherit;text-decoration:none}.qx-f img,.qx-f>span{width:88px;height:88px;border-radius:10px;object-fit:cover;background:var(--ice);display:grid;place-items:center;font-size:28px}.qx-f small{max-width:88px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.qx-f button{position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:50%;border:0;background:#0b0d12;color:var(--tx-onacc,#fff);cursor:pointer;font-size:12px}
.qx-up{display:inline-flex;align-items:center;gap:4px;border:1.5px dashed var(--blu);color:var(--blu);border-radius:12px;padding:10px 14px;font-weight:700;font-size:14px;cursor:pointer;margin:0}
.qx-att{margin-top:6px}.qx-att .qx-up{padding:6px 10px;font-size:13px}
.qx-sg canvas{width:100%;height:150px;border:1.5px dashed var(--line);border-radius:12px;background:#fff;touch-action:none;display:block;margin-top:8px}.qx-sgi{max-width:260px;background:#fff;border-radius:8px;display:block;margin:6px 0}.qx-sg .chip{margin:6px 0 0 8px}
.qx-in{display:flex;gap:8px;align-items:center}.qx-in span{font-weight:700;color:var(--mut)}
.qx-fb{display:inline-block;width:90px;height:8px;border-radius:99px;background:var(--ice);vertical-align:middle;overflow:hidden}.qx-fb i{display:block;height:100%;background:var(--blu)}
.qx-fs{color:var(--tx-warn,#f2a93b);letter-spacing:1px}.qx-fs i{color:var(--line);font-style:normal}.qx-fa{display:flex;gap:10px;align-items:center}.qx-fo{margin:0;padding-left:20px}
.qx-fv{white-space:nowrap}.xans .qx-fp,.xans .qx-fa,.xans .qx-fl,.xans .qx-fo{white-space:normal}.qx-fp{display:grid;gap:6px}.qx-fp>div{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.qx-fp>div>span:first-child{min-width:140px;color:var(--mut)}
.qx-el{grid-column:1/-1}.qx-er{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;grid-column:1/-1}.qx-er label{margin:0}
.qx-ep{grid-column:1/-1;background:var(--ice2);border-radius:10px;padding:8px}.qx-ep label{margin:0}.qx-ed{grid-column:1/-1}.qx-ed summary{cursor:pointer;font-weight:700;font-size:13px;color:var(--blu)}.qx-chk{display:flex!important;gap:6px;align-items:center;font-weight:600}.qx-chk input{width:auto!important}
.qx-tp{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0}.qx-tp button{border:1.5px solid var(--line);background:var(--bg);border-radius:14px;padding:10px;text-align:left;cursor:pointer;color:inherit;font:inherit;display:grid;gap:2px;transition:border-color .15s,transform .1s}.qx-tp button:hover{border-color:var(--blu)}.qx-tp button:active{transform:scale(.98)}.qx-tp b{font-size:14px}.qx-tp i{font-style:normal;font-size:22px;line-height:1.2}.qx-tp small{color:var(--mut);font-size:12px}
.qx-ct{display:grid;gap:10px;margin-top:8px}.qx-cc{border:1px solid var(--line);border-radius:14px;padding:10px;background:var(--ice2);display:grid;gap:6px}.qx-ch{display:flex;justify-content:space-between;align-items:center}.qx-cc label{display:grid;gap:2px;margin:0;font-weight:600;font-size:13px}.qx-ce{color:var(--tx-err,#c62828);font-weight:600}.qx-cf{display:grid;gap:6px}.qx-cfr{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.qx-cfr a{color:var(--blu);font-weight:700;text-decoration:none}
.qx-cr{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.qx-tag{display:inline-block;font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--ice);color:var(--blu);margin-left:6px;vertical-align:middle}`;
  document.head.appendChild(css);

  window.QX = { TYPES, range, isScale, numOpts, srcOpts, conds, setConds, condOps, opLab, opSym, evalCond, condState, condWarn, numVal, isNumLike, progress, empty, active, answered, payload, cleanConds, condTxt, perItems, byIdOf,
    split, mediaHtml, hydrate, view, body, title, bind, fmt, typeSelect, editorExtra, editorSet, answerable, ytId, drId, validate, contactNorm: ctNorm, contactErrors: ctErrors, contactAdd: ctAdd, contactRemove: ctRemove, contactSet: ctSet };
})();
