/* r213/r256 — Ogni notifica porta dentro quello che rappresenta (Davide 19/12, ribadito 21/12: mai sezione generica).
   L'indirizzo della notifica (push web, app Android, campanella) arriva come #sezione?n=TAG (o ?ref=REF per le notifiche
   salvate prima di r213). theme.js lo ripulisce in #sezione e lascia in sessionStorage 'nlGo' {sec, n, ref}; qui si apre
   l'elemento preciso appena l'accesso è pronto:
     wl-ID   allenamento completato → la finestra di quell'allenamento (coach)
     en-ID   nota su un esercizio → le note di quell'esercizio (coach) / la scheda e la nota (cliente)
     chat-ID messaggio → la conversazione con quella persona
     formdone-ID / form-ID questionario → le risposte / il questionario da compilare
     fb-ID   idea o segnalazione → quella segnalazione
     nc-ID, fd-CLIENTE-GIORNO, pe-CLIENTE, act-ID → scheda del cliente (Riepilogo, Diario, Progressi)
     map-ID  nota sulla mappa → la mappa di quel cliente
     wk-ID   nuova scheda (cliente) → quella scheda; per il coach → il programma che la contiene, anche in bozza
     cl-CLIENTE → gli allenamenti di quel cliente (coach)
   Tutto il resto resta sulla sezione giusta (agenda, community, bacheca, abbonamento…). */
(function () {
  const KEY = 'nlGo';
  const dc = () => window.DC || {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ready = async (ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const D = dc(); if (D.sb && D.me && D.prof) return D; await sleep(40); } return null; };
  const fnReady = async (f, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = f(); if (v) return v; } catch (e) {} await sleep(150); } return null; };
  const one = async (t, cols, id) => { try { const r = await dc().sb.from(t).select(cols).eq('id', id).maybeSingle(); return r && r.data || null; } catch (e) { return null; } };
  const go = h => { if (location.hash !== '#' + h) location.hash = '#' + h; };
  const hi = async sel => { for (let i = 0; i < 50; i++) { const el = document.querySelector(sel); if (el) { const old = el.style.outline; el.style.outline = '3px solid var(--blu)'; el.style.outlineOffset = '3px'; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { el.style.outline = old; }, 6000); return true; } await sleep(200); } return false; };
  const escId = v => String(v).replace(/"/g, '\\"');
  /* ref delle notifiche salvate prima di r213 → stesso formato del tag */
  function fromRef(ref) {
    const m = /^([a-z]+):([^:]+)/.exec(ref || ''); if (!m) return '';
    const map = { wl: 'wl', en: 'en', formdone: 'formdone', form: 'form', fb: 'fb', fbc: 'fb', fbm: 'fb', fbst: 'fb', nc: 'nc', act: 'act', map: 'map', mapst: 'map', maprp: 'map', wk: 'wk', ap: 'ap', apst: 'ap', msg: 'msg', pe: 'pe', ph: 'ph', fd: 'fd', com: 'com', comc: 'comc', spreq: 'spreq', spreqok: 'spreq', spreqno: 'spreq', board: 'board', meal: 'meal', supp: 'supp', sub: 'sub', air: 'air', wr: 'wr', wc: 'wc', pt: 'pt' };
    return map[m[1]] ? map[m[1]] + '-' + m[2] : '';
  }
  /* r354 (Davide 28/12): quale pasto. Dall'elenco lo dice la riga (ref fd:ID). La push porta solo cliente e giorno, e sul telefono le push dello stesso
     cliente e giorno si sostituiscono: quella toccata è sempre l'ultima, cioè la riga più recente in Notifiche. */
  async function mealOf(o, tag, cid, day) {
    let id = (/^fd:(\d+)/.exec(o.ref || '') || [])[1];
    if (!id && o.n) try { const r = await dc().sb.from('notifications').select('ref,created_at').eq('user_id', dc().me.id).like('url', '%n=' + encodeURIComponent(tag)).order('created_at', { ascending: false }).limit(1); id = (/^fd:(\d+)/.exec(((r.data || [])[0] || {}).ref || '') || [])[1]; } catch (e) {}
    const f = id ? await one('food_diary', 'id,client_id,day,meal', +id) : null; return f && f.client_id === cid && f.day === day ? f.meal || '' : '';
  }
  async function run(o) {
    const D = await ready(); if (!D) return false;
    const pro = D.prof.role === 'pro';
    let tag = o.n || fromRef(o.ref); if (!tag) return false;
    const m = /^([a-z]+)-(.+)$/.exec(tag); if (!m) return false;
    const k = m[1], v = m[2];
    if (window.NB && NB.markOpened) NB.markOpened(o.n || '', o.ref || '').catch(() => {}); /* r305: aperta = letta, anche se arriva dalla push */
    if (k === 'wl') { const l = await one('workout_logs', 'id,client_id', +v); if (pro && window.trainOpen) { await window.trainOpen(l ? l.client_id : null, +v); return true; } go('allenamento'); return true; }
    if (k === 'en') {
      const n = await one('exercise_notes', 'id,client_id,exercise_id,workout_id', +v); if (!n) { go('allenamento'); return true; }
      if (pro) { if (window.trainOpen) await window.trainOpen(n.client_id); const f = await fnReady(() => window.trainThread); if (f) await f(n.client_id, n.exercise_id); return true; }
      if (window.trainOpenClient) await window.trainOpenClient(n.workout_id, n.exercise_id); return true;
    }
    if (k === 'chat' || k === 'msg') {
      let id = v; if (k === 'msg') { const r = await one('messages', 'id,client_id,sender', +v); id = r ? (pro ? r.client_id : r.sender) : ''; }
      if (id && window.chatOpen && (pro || id === D.prof.pro_id)) { await window.chatOpen(id); return true; } /* r325: anche il cliente entra nella chat col coach */ go('messaggi'); return true;
    }
    if (k === 'formdone' || k === 'form') { /* r209 apre già con xfOpen: qui solo se nessuno l'ha aperto */
      try { if (!sessionStorage.getItem('xfOpen')) sessionStorage.setItem('xfOpen', v); } catch (e) {}
      go('anamnesi'); await sleep(900);
      let left = ''; try { left = sessionStorage.getItem('xfOpen') || ''; } catch (e) {}
      if (left && window.XFORMS) { try { sessionStorage.removeItem('xfOpen'); } catch (e) {} await XFORMS.open(left); }
      return true; }
    if (k === 'ga') { const f = await fnReady(() => window.GUIDATE, 4000); if (f) await f.go(v); else go('guidate'); return true; } /* r355ag: attività guidate, proprio quel programma */
    if (k === 'fb') { if (window.FEEDBACK && FEEDBACK.focus) FEEDBACK.focus(v); else { try { sessionStorage.setItem('fbFocus', v); } catch (e) {} go('idee'); } return true; }
    if (pro && (k === 'nc' || k === 'fd' || k === 'pe' || k === 'act')) {
      let cid = v, tab = k === 'fd' ? 'dia' : k === 'pe' ? 'prog' : 'sum';
      if (k === 'pe' && !o.n) { const e = await one('progress_entries', 'id,client_id', String(v).split(':')[0]); cid = e && e.client_id; } /* dal ref vecchio pe:RIGA; nel tag c'è già il cliente */
      let day = '', meal = ''; if (k === 'fd') { if (/^[0-9a-f-]{36}/i.test(v)) { cid = v.slice(0, 36); day = v.slice(37); } else { const d = await one('food_diary', 'id,client_id,day', +v); cid = d && d.client_id; day = d && d.day; }
        meal = await mealOf(o, tag, cid, day); }
      if (k === 'act') { const a = await one('activities', 'id,client_id', +v); cid = a && a.client_id; }
      if (k === 'act' && cid) tab = 'atv'; /* l'attività si vede nella scheda Attività, non nel Riepilogo */
      if (cid && window.COACHAPP && COACHAPP.open) { if (day && window.DIARY && DIARY.setDay) DIARY.setDay(day); /* r329: il giorno del pasto, non sempre oggi */ if (k === 'fd' && window.DIARY && DIARY.focusMeal) DIARY.focusMeal(cid, day, meal); COACHAPP.open(cid, tab);
        if (k === 'act') { const f = await fnReady(() => window.ATTIVITA && ATTIVITA.openDetail, 1500); if (f) await f(+v, cid); }
        return true; } go('clienti'); return true;
    }
    if (!pro && k === 'act') { go('attivita'); const f = await fnReady(() => window.ATTIVITA && ATTIVITA.openDetail, 4000); if (f) await f(+v); return true; } /* dal messaggio del coach su un'attività, lato cliente */
    if (!pro && (k === 'fd' || k === 'pe')) { go(k === 'fd' ? 'nutrizione' : 'progressi'); return true; }
    if (k === 'map') { const r = await one('map_notes', 'id,client_id', +v); if (pro && r && window.mapOpen) { window.mapOpen(r.client_id); return true; } go('mappa'); return true; }
    if (pro && k === 'cl') { const f = await fnReady(() => window.trainOpen); if (f) await f(v); return true; } /* r320: link diretto agli allenamenti di un cliente, bozze comprese: #allenamento?n=cl-CLIENTE */
    if (pro && k === 'wk') { /* r320: apre l'intero programma che contiene quella scheda: #allenamento?n=wk-ID */
      const w = await one('workouts', 'id,client_id,start_date,cycle', +String(v).split(':')[0]); if (!w) { go('allenamento'); return true; }
      const pr = w.cycle && w.cycle.prog; let ids = [w.id]; try { const r = await D.sb.from('workouts').select('id,start_date,cycle').eq('client_id', w.client_id).eq('start_date', w.start_date); if (pr) ids = (r.data || []).filter(x => x.cycle && x.cycle.prog === pr).map(x => x.id); } catch (e) {}
      if (!ids.length) ids = [w.id]; const f = await fnReady(() => window.progOpen); if (f) await f(w.client_id, ids); return true; }
    if (k === 'wk' && !pro) { if (window.trainOpenClient) await window.trainOpenClient(+String(v).split(':')[0]); return true; }
    if (k === 'ph') { const legacyClient = /^[0-9a-f-]{36}$/i.test(v) ? v : ''; const p = legacyClient ? null : await one('progress_photos', 'id,client_id', +v); const f = await fnReady(() => window.FOTOPROG && FOTOPROG.focus); if (f) await f(p ? p.client_id : legacyClient, p ? p.id : null); else go('foto'); return true; }
    if (k === 'com' || k === 'comc') { let pid = +v; if (k === 'comc') { const c = await one('com_comments', 'id,post_id', +v); pid = c && c.post_id; } go('community'); if (pid) await hi(`[data-p="${escId(pid)}"]`); return true; }
    if (k === 'spreq') { go('community'); await hi(`[data-ok="${escId(v)}"],[data-ko="${escId(v)}"]`); return true; }
    if (k === 'board') { go('bacheca'); await hi(`[data-nlid="board-${escId(v)}"]`); return true; }
    if (k === 'ap') { go('agenda'); await hi(`[data-dck="ap:${escId(v)}"]`); return true; }
    if (k === 'planmsg') { if (v && window.chatOpen) await window.chatOpen(v); else go('oggi'); return true; }
    if (k === 'meal') { go('nutrizione'); return true; }
    if (k === 'supp') { go('integrazione'); return true; }
    if (k === 'sub') { if (pro) { const r = await one('client_subs', 'id,client_id', +v); if (r && window.COACHAPP && COACHAPP.open) { COACHAPP.open(r.client_id, 'sum'); return true; } } go('abbonamento'); return true; }
    if (k === 'air') { go('automazioni'); return true; }
    if (k === 'wr') { if (pro && v && window.COACHAPP && COACHAPP.open) { COACHAPP.open(v.slice(0, 36), 'prog'); return true; } go('progressi'); return true; }
    if (k === 'wc') { go('dispositivi'); return true; }
    if (k === 'pt') { go('mappa'); return true; }
    if (k === 'test') { go('oggi'); return true; }
    return false;
  }
  let busy = false, last = null;
  /* r323: subito dopo una pubblicazione l'app si ricarica da sola in apertura (swr.js) e il link appena toccato andava perso: si rimette in attesa */
  const keep = () => { if (last && Date.now() - last.at < 15000) try { sessionStorage.setItem(KEY, JSON.stringify({ sec: last.sec, n: last.n, ref: last.ref, t: Date.now() })); } catch (e) {} };
  async function check() {
    if (busy) return; let o = null;
    try { o = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!o) return; if (Date.now() - (o.t || 0) > 120000) { try { sessionStorage.removeItem(KEY); } catch (e) {} return; }
    busy = true; last = Object.assign({}, o, { at: Date.now() }); try { sessionStorage.removeItem(KEY); } catch (e) {}
    try { await run(o); } catch (e) {} finally { busy = false; try { if (sessionStorage.getItem(KEY)) setTimeout(check, 0); } catch (e) {} } /* r341: seconda notifica toccata mentre si apriva la prima */
  }
  addEventListener('dc-nlink', check);
  addEventListener('dc-auth', () => setTimeout(check, 50));
  setTimeout(check, 0);
  /* campanella e notifiche dell'app: apri un indirizzo/ref di notifica come farebbe il tocco sulla push */
  function open(url, ref) {
    const raw = String(url || '').split('#')[1] || '', h = raw.split(/[?&]/)[0];
    if (/[?&](n|ref|xf)=/.test(raw)) { location.hash = '#' + raw + (/[?&]n=fd-/.test(raw) && ref && !/[?&]ref=/.test(raw) ? '&ref=' + encodeURIComponent(ref) : ''); return; } /* theme.js ripulisce e lancia dc-nlink */
    if (ref && fromRef(ref)) { try { sessionStorage.setItem(KEY, JSON.stringify({ sec: h, n: '', ref, t: Date.now() })); } catch (e) {} if (h) go(h); setTimeout(check, 0); return; }
    if (h) go(h);
  }
  window.NLINK = { open, run, fromRef, check, keep };
})();
