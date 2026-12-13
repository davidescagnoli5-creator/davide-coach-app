// Quasar, app di prova dell'AI di coaching, per il titolare e per tutti i professionisti. Voce e risposte dal vivo: /api/coach?live=1 dell'app coach.
// Il titolare in chat scritta usa anche la Edge Function coach-ai (azioni prova_scenari e prova)
// e salva le correzioni di Davide in ai_evals (categoria feedback): le correzioni attive entrano nelle risposte successive.
(() => {
  const SB = 'https://cprxonxsgbtfdvszyais.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwcnhvbnhzZ2J0ZmR2c3p5YWlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MDU0OTQsImV4cCI6MjExMjA4MTQ5NH0.PFdaBMAStRMwcnJrMS8aPCINSiyFIQgDU9BZWQZpzAA';
  const KEY = 'quasar-sess', LV = { essenziale: 'Nova', avanzato: 'Pulsar', massimo: 'Magnetar' };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let toastT; const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 4200); };

  // ── sfondo: stelle che brillano piano ──
  const sky = $('sky'), cx = sky.getContext('2d'); let stars = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() { const d = devicePixelRatio || 1; sky.width = innerWidth * d; sky.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0);
    stars = Array.from({ length: Math.round(innerWidth * innerHeight / 2600) }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: Math.random() * 1.3 + .2, p: Math.random() * 6.28, s: .4 + Math.random() * 1.2 })); }
  function draw(t) { cx.clearRect(0, 0, innerWidth, innerHeight);
    for (const s of stars) { const a = .35 + .45 * (still ? .5 : (Math.sin(s.p + t / 1000 * s.s) + 1) / 2); cx.fillStyle = `rgba(230,240,255,${a})`; cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 6.283); cx.fill(); }
    if (!still) requestAnimationFrame(draw); }
  addEventListener('resize', () => { resize(); if (still) draw(0); }); resize(); requestAnimationFrame(draw);

  // ── sessione (Supabase Auth via REST, nessuna libreria) ──
  let sess = null; try { sess = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { sess = null; }
  const save = s => { sess = s; if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); };
  async function auth(path, body) {
    const r = await fetch(SB + '/auth/v1/' + path, { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error_description || j.msg || j.message || 'Accesso non riuscito');
    return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user };
  }
  async function token() {
    if (!sess) return '';
    if (sess.expires_at * 1000 - Date.now() < 60000) { try { save(await auth('token?grant_type=refresh_token', { refresh_token: sess.refresh_token })); } catch (e) { save(null); show(); return ''; } }
    return sess.access_token;
  }
  async function fn(body) {
    const t = await token(); if (!t) return { error: 'Sessione scaduta: entra di nuovo.' };
    try { const r = await fetch(SB + '/functions/v1/coach-ai', { method: 'POST', headers: { apikey: ANON, authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({})); if (!r.ok && !j.error) j.error = 'Errore del server (' + r.status + ')'; return j;
    } catch (e) { return { error: 'Connessione non disponibile: riprova.' }; }
  }
  async function rest(path, opt = {}) {
    const t = await token(); if (!t) throw new Error('Sessione scaduta');
    const r = await fetch(SB + '/rest/v1/' + path, { ...opt, headers: { apikey: ANON, authorization: 'Bearer ' + t, 'content-type': 'application/json', prefer: 'return=representation', ...(opt.headers || {}) } });
    const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || 'Errore ' + r.status); return j;
  }

  async function api(path, body) {
    const t = await token(); if (!t) return { error: 'Sessione scaduta: entra di nuovo.' };
    try { const r = await fetch(path, { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({})); if (!r.ok && !j.error) j.error = 'Errore del server (' + r.status + ')'; return j;
    } catch (e) { return { error: 'Connessione non disponibile: riprova.' }; }
  }

  // ── stato della conversazione ──
  let scenari = [], storia = [], dialogo = [], busy = false, chi = 'cliente', isOwner = false;
  // clienti di prova anche per i professionisti (la Edge Function della fase di prova risponde solo al titolare)
  const SCN_LOCAL = [
    { id: 'marco', nome: 'Marco, 47 anni, manager', descrizione: 'Dorme poco, fame serale, allena 2 volte a settimana. Universo che cede: Sistemico.' },
    { id: 'giulia', nome: 'Giulia, 34 anni, due figli piccoli', descrizione: 'Poco tempo, cene fuori il weekend, salta la colazione. Cedono Ambientale e Nutrizionale.' },
    { id: 'luca', nome: 'Luca, 29 anni, si allena forte', descrizione: 'Quattro sedute a settimana, fastidio noto al ginocchio destro. Universo: Corporeo.' },
    { id: 'sara', nome: 'Sara, 41 anni, stallo e weekend', descrizione: 'Peso fermo da 6 settimane, si "lascia andare" il weekend e si giudica. Universo: Identitario.' },
    { id: 'libero', nome: 'Persona senza dati', descrizione: 'Nessun dato: serve a vedere come chiede le informazioni che mancano.' }];
  const st = () => ({ scenario: $('scn').value, livello: $('lvl').value });

  async function show() {
    $('login').hidden = !!sess; $('chat').hidden = !sess;
    if (!sess) return;
    try { const me = await rest('profiles?id=eq.' + encodeURIComponent(sess.user && sess.user.id) + '&select=role,is_owner'); isOwner = !!(me[0] && me[0].is_owner);
      if (!isOwner && !(me[0] && me[0].role === 'pro')) { $('msgs').innerHTML = '<div class="m a al">Quasar è per i professionisti: entra con il tuo account da coach.</div>'; return; } } catch (e) {}
    const j = isOwner ? await fn({ action: 'prova_scenari' }) : { scenari: SCN_LOCAL };
    scenari = (j.scenari && j.scenari.length) ? j.scenari : SCN_LOCAL;
    const last = localStorage.getItem('quasar-scn');
    $('scn').innerHTML = scenari.map(s => `<option value="${esc(s.id)}" ${s.id === last ? 'selected' : ''}>${esc(s.nome)}</option>`).join('');
    $('lvl').value = localStorage.getItem('quasar-lvl') || 'essenziale';
    onScn(); loadNotes();
  }
  function onScn() {
    const s = scenari.find(x => x.id === $('scn').value); $('scnD').textContent = s ? s.descrizione + ' Scrivi come se fossi questa persona.' : '';
    $('lvlLbl').textContent = LV[$('lvl').value] || 'Nova';
    localStorage.setItem('quasar-scn', $('scn').value); localStorage.setItem('quasar-lvl', $('lvl').value);
  }
  function reset() { storia = []; dialogo = []; $('msgs').innerHTML = `<div class="m a">Sono Quasar. Scrivimi o parlami come farebbe il cliente di prova. Quando vuoi correggermi o chiedermi qualcosa da coach, passa a "Coach" oppure inizia la frase con "Quasar" o "Correzione": salvo la regola e rifaccio subito la risposta.</div>`; }

  function aiHtml(j) {
    const tags = [];
    if (j.risk === 'allarme') tags.push('<span class="tag r">segnale d\'allarme: regole fisse</span>');
    else if (j.risk === 'dolore_nuovo') tags.push('<span class="tag w">dolore nuovo</span>');
    else if (j.risk === 'dolore_noto') tags.push('<span class="tag">dolore già noto</span>');
    if (j.status === 'bloccata') tags.push('<span class="tag r">scartata dai controlli</span>');
    const miss = (j.dati_mancanti || []).length ? '<ul>' + j.dati_mancanti.map(d => `<li>Manca: ${esc(d.dato)}${d.dove ? ' → ' + esc(d.dove) : ''}</li>`).join('') + '</ul>' : '';
    const prob = j.status === 'bloccata' && (j.problemi || []).length ? `<span class="meta">Motivo: ${esc(j.problemi.join('; '))}</span>` : '';
    const testo = j.testo || (j.status === 'bloccata' ? 'La risposta non ha passato i controlli (numeri senza fonte, diagnosi o carichi non ammessi), quindi non la mostro al cliente.' : '');
    return `${esc(testo)}${miss}${prob}<span class="meta">${tags.join('')}${esc(LV[$('lvl').value] || '')} · ${esc(j.modello || '')}${j.indicazioni_attive ? ' · ' + j.indicazioni_attive + ' correzioni attive' : ''}</span>`;
  }
  function addMsg(role, html, extraCls = '') { const d = document.createElement('div'); d.className = 'm ' + role + (extraCls ? ' ' + extraCls : ''); d.innerHTML = html; $('msgs').appendChild(d); $('msgs').scrollTop = $('msgs').scrollHeight; return d; }

  // gen: numero del turno. Se riprendi a parlare mentre Quasar pensa, il turno si annulla (cancel) e la risposta in arrivo si scarta.
  let gen = 0;
  const cancel = () => { gen++; busy = false; $('send').disabled = false; document.querySelectorAll('#msgs .typing').forEach(x => x.remove()); };
  async function send(text, opt = {}) {
    if (busy || !text.trim()) return null; busy = true; $('send').disabled = true; const g = ++gen;
    if (window.QVOICE) QVOICE.stopSpeak();
    const ub = (!opt.rifai && !opt.giaMostrato) ? addMsg('u', opt.nota ? `<span class="vn">Nota vocale${opt.durata ? ' · ' + esc(opt.durata) : ''}</span>${esc(text)}` : esc(text), opt.voce ? 'vo' : '') : null;
    const typing = addMsg('typing', '<i></i><i></i><i></i>');
    const { scenario, livello } = st();
    const j = await fn({ action: 'prova', scenario, livello, messaggio: text, storia });
    if (g !== gen) { typing.remove(); if (ub) ub.remove(); return { annullata: true }; }
    typing.remove();
    if (j.error) { addMsg('a', esc(j.error), 'al'); }
    else {
      const d = addMsg('a', (opt.rifai ? '<span class="vn re">Risposta rifatta con la tua correzione</span>' : '') + aiHtml(j), j.risk === 'allarme' ? 'al' : '');
      const ctx = { scenario, livello, storia: storia.slice(), messaggio: text, risposta: j.testo || '', modello: j.modello, rischio: j.risk, stato: j.status };
      storia.push({ role: 'persona', text }); if (j.testo) storia.push({ role: 'ai', text: j.testo });
      const fb = document.createElement('div'); fb.className = 'fb';
      fb.innerHTML = '<button class="btn ghost sm" data-f="ok" type="button">Va bene così</button><button class="btn ghost sm" data-f="no" type="button">Da correggere</button>';
      d.appendChild(fb); fb._ctx = ctx;
      if (j.testo && window.QVOICE) QVOICE.addListen(d, j.testo);
    }
    busy = false; $('send').disabled = false; if (!opt.voce) $('ci').focus();
    return j;
  }

  // ── Davide da coach: correzioni e domande a Quasar nella stessa conversazione ──
  // esplicito: inizia con "Quasar"/"Correzione" o tasto Coach -> sicuramente per Quasar
  const COACH = /^\s*(quasar|correzione|correggi|correggiti|coach|nota per quasar|attenzione quasar|ehi quasar)\b[\s,.:;!?-]*/i;
  // implicito: parole tipiche di una correzione -> decide il modello se è correzione, domanda o cliente
  const CUE = /(^\s*(no|non così|non cosi|sbagliato|hai sbagliato|aspetta)\b)|\b(devi|dovevi|dovresti|non devi|non dovevi|non dire|non chiedere|non fare|non ripetere|correggi|ricordati|d'ora in poi|da ora in poi|da adesso|la prossima volta|troppo (lung|proliss|tecnic|formal|freddo|fredda|vago|vaga)\w*|più (breve|brevi|cort[oaie]|sintetic\w*|diretto|diretta|semplice|caldo|calda)|meno (domande|parole|lungo|lunga)|una domanda alla volta|parli troppo|rispondi (così|cosi|meglio|più)|il tono|tono più|sii più|evita|perché (hai|gli hai|le hai) (detto|chiesto|risposto|parlato|consigliato)|perche (hai|gli hai|le hai))\b/i;
  const TO_COACH = /^\s*(modalit[aà] coach|parlo da coach|faccio il coach|adesso (sono il|da) coach)\W*$/i;
  const TO_CLIENT = /^\s*(modalit[aà] cliente|torno (il )?cliente|faccio il cliente|adesso (sono il|da) cliente|torna(re)? cliente)\W*$/i;
  const SAY_COACH = /^\s*(correzione|coach|per te|era per te|è per te|e per te|a te|tu|sì,? (correzione|per te))\b/i, SAY_CLIENT = /^\s*(cliente|il cliente|parla il cliente|rispondi(gli|le)?|al cliente)\b/i;
  let dubbio = null; // messaggio ambiguo in attesa di "correzione" o "cliente"
  function setChi(v, quiet) { chi = v; document.querySelectorAll('[data-chi]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.chi === v)));
    $('ci').placeholder = v === 'coach' ? 'Correggi Quasar o fagli una domanda da coach…' : 'Scrivi come il cliente (le correzioni le riconosce da solo)…'; document.body.dataset.chi = v;
    if (!quiet) toast(v === 'coach' ? 'Parli da coach: correzioni e domande a Quasar.' : 'Parli da cliente.'); }
  async function coach(text, opt = {}) {
    if (busy) return null; busy = true; $('send').disabled = true; const g = ++gen;
    if (window.QVOICE) QVOICE.stopSpeak();
    const ub = addMsg('u', `<span class="vn">${opt.forza ? 'Tu da coach' : 'Tu'}${opt.nota ? ' · nota vocale' : ''}</span>${esc(text)}`, opt.forza ? 'co' : '');
    const typing = addMsg('typing', '<i></i><i></i><i></i>');
    const { scenario, livello } = st();
    const sc = scenari.find(x => x.id === scenario);
    const j = await api('/api/coach', { scenario, scenario_nome: sc ? sc.nome + ' (' + sc.descrizione + ')' : scenario, livello, storia, dialogo, messaggio: text, fonte: opt.voce || opt.nota ? 'voce' : 'chat', forza: opt.forza ? 'coach' : '' });
    if (g !== gen) { typing.remove(); ub.remove(); return { annullata: true }; }
    typing.remove(); busy = false; $('send').disabled = false;
    if (j.error) { addMsg('a', esc(j.error), 'al'); return { say: j.error }; }
    if (j.tipo === 'cliente') { // era il cliente: la bolla resta sua e risponde Quasar come coach del cliente
      ub.classList.remove('co'); const l = ub.querySelector('.vn'); if (l && !opt.nota) l.remove();
      const r = await send(text, { ...opt, giaMostrato: true }); if (!r || r.annullata) return r;
      return { say: r.error || r.testo || '' };
    }
    ub.classList.add('co'); const lab = ub.querySelector('.vn'); if (lab) lab.textContent = 'Tu da coach' + (opt.nota ? ' · nota vocale' : '');
    if (j.tipo === 'ambiguo') { dubbio = { text, opt }; addMsg('a', `<span class="vn">Quasar a te</span>${esc(j.risposta)}`, 'co'); return { say: j.risposta }; }
    dialogo.push({ role: 'persona', text }, { role: 'ai', text: j.risposta });
    const d = addMsg('a', `<span class="vn">Quasar a te</span>${esc(j.risposta)}${j.tipo === 'correzione' ? `<span class="meta"><span class="tag">regola salvata e attiva</span>${esc(j.regola)}</span>` : ''}`, 'co');
    if (window.QVOICE) QVOICE.addListen(d, j.risposta);
    if (j.tipo === 'correzione') loadNotes();
    let then = null;
    if (j.tipo === 'correzione' && j.rifai) {
      const i = storia.map(t => t.role).lastIndexOf('persona');
      if (i >= 0) { const last = storia[i].text; storia = storia.slice(0, i);
        const olds = [...document.querySelectorAll('#msgs .m.a:not(.co)')]; const old = olds[olds.length - 1]; if (old) old.classList.add('old');
        then = send(last, { rifai: true, voce: opt.voce }).then(r => r && !r.annullata && (r.testo || r.error) ? r.testo || r.error : ''); }
    }
    if (!opt.voce && then) await then;
    return { say: j.risposta, then };
  }
  // ── Quasar dal vivo: una richiesta sola (voce -> testo -> risposta in streaming), per titolare e professionisti ──
  // hooks.onHeard(testo) -> false per scartare (eco); hooks.onDelta(pezzo); risultato { say, annullata, vuoto, switch }
  const LIVE = (location.hostname === 'localhost' ? '' : 'https://app-salute-davide.vercel.app') + '/api/coach?live=1';
  let liveCtl = null;
  async function live(input, hooks = {}) {
    if (busy) return null; busy = true; $('send').disabled = true; const g = ++gen;
    if (!input.voce && window.QVOICE) QVOICE.stopSpeak();
    const ctl = liveCtl = new AbortController();
    const finish = r => { if (liveCtl === ctl) liveCtl = null; if (g === gen) { busy = false; $('send').disabled = false; } typing && typing.remove(); return r; };
    let typing = null, ub = null, ad = null, full = '', heard = input.testo || '', coachEv = null, redo = false, risk = 'nessuno', model = '';
    const userBubble = t => { ub = addMsg('u', input.nota ? `<span class="vn">Nota vocale${input.durata ? ' · ' + esc(input.durata) : ''}</span>${esc(t)}` : esc(t), input.voce ? 'vo' : ''); };
    if (input.testo) { userBubble(input.testo); typing = addMsg('typing', '<i></i><i></i><i></i>'); }
    const t = await token(); if (!t) return finish({ error: 'Sessione scaduta: entra di nuovo.', say: 'Sessione scaduta: entra di nuovo.' });
    const { scenario } = st();
    let r;
    try { r = await fetch(LIVE, { method: 'POST', signal: ctl.signal, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' },
      body: JSON.stringify({ audio: input.audio, testo: input.testo, voce: input.voce !== false, scenario, storia, dialogo, chi, dubbio: dubbio ? dubbio.text : '' }) }); }
    catch (e) { if (g !== gen) return finish({ annullata: true }); return finish({ error: 'Connessione non disponibile', say: 'Non riesco a collegarmi, riprova tra un attimo.' }); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); const m = j.error || ('Errore del server (' + r.status + ')'); addMsg('a', esc(m), 'al'); return finish({ error: m, say: m }); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    const aiBubble = () => { if (ad) return; typing && typing.remove(); typing = null;
      ad = addMsg('a', (redo ? '<span class="vn re">Risposta rifatta con la tua correzione</span>' : '') + '<span class="tx"></span>'); };
    const onEv = ev => {
      if (ev.t === 'heard') { heard = ev.text || '';
        if (!heard) return 'stop';
        if (hooks.onHeard && hooks.onHeard(heard) === false) return 'echo';
        if (!input.testo) { userBubble(heard); typing = addMsg('typing', '<i></i><i></i><i></i>'); } }
      else if (ev.t === 'switch') { setChi(ev.chi, true); typing && typing.remove(); addMsg('a', ev.chi === 'coach' ? 'Ok, parli da coach. Di\' "torno cliente" per riprendere.' : 'Ok, riprendiamo con il cliente.', 'co'); full = ev.say; return 'switch'; }
      else if (ev.t === 'coach') { coachEv = ev; dubbio = null; typing && typing.remove(); typing = null;
        if (ub) { ub.classList.add('co'); ub.insertAdjacentHTML('afterbegin', '<span class="vn">Tu da coach</span>'); }
        if (ev.tipo === 'ambiguo') { dubbio = { text: ev.testo }; addMsg('a', `<span class="vn">Quasar a te</span>${esc(ev.risposta)}`, 'co'); }
        else { dialogo.push({ role: 'persona', text: ev.testo }, { role: 'ai', text: ev.risposta });
          const d = addMsg('a', `<span class="vn">Quasar a te</span>${esc(ev.risposta)}${ev.tipo === 'correzione' ? `<span class="meta"><span class="tag">${ev.saved ? 'regola salvata e attiva' : 'regola non salvata'}</span>${esc(ev.regola)}</span>` : ''}`, 'co');
          if (window.QVOICE) QVOICE.addListen(d, ev.risposta); if (ev.tipo === 'correzione') loadNotes(); }
        hooks.onCoach && hooks.onCoach(ev.risposta); }
      else if (ev.t === 'redo') { redo = true; const i = storia.map(x => x.role).lastIndexOf('persona'); if (i >= 0) storia = storia.slice(0, i);
        const olds = [...document.querySelectorAll('#msgs .m.a:not(.co)')]; const old = olds[olds.length - 1]; if (old) old.classList.add('old'); heard = ev.testo; }
      else if (ev.t === 'risk') risk = ev.risk;
      else if (ev.t === 'd') { aiBubble(); full += ev.x; ad.querySelector('.tx').textContent = full; $('msgs').scrollTop = $('msgs').scrollHeight; hooks.onDelta && hooks.onDelta(ev.x); }
      else if (ev.t === 'end') { model = ev.model || ''; if (ev.text) full = ev.text; }
      else if (ev.t === 'err') { typing && typing.remove(); typing = null; addMsg('a', esc(ev.error), 'al'); full = full || 'Non riesco a rispondere ora, riprova.'; return 'err'; }
    };
    let stop = '';
    try { outer: while (true) { const { value, done } = await rd.read(); if (done) break; if (g !== gen) { ctl.abort(); break; }
      buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 2); if (!line.startsWith('data:')) continue;
        let ev; try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
        stop = onEv(ev) || ''; if (stop === 'stop' || stop === 'echo') { ctl.abort(); break outer; } } } }
    catch (e) { if (g !== gen) { if (ub) ub.remove(); return finish({ annullata: true }); } }
    if (g !== gen) { if (ub && !full) ub.remove(); if (ad && !full) ad.remove(); return finish({ annullata: true }); }
    if (stop === 'stop') return finish({ vuoto: true });
    if (stop === 'echo') return finish({ eco: true });
    if (stop === 'switch') return finish({ say: full, switch: true });
    if (coachEv && !redo) return finish({ say: coachEv.risposta, coach: true });
    if (ad && full) {
      const tags = risk === 'allarme' ? '<span class="tag r">segnale d\'allarme: regole fisse</span>' : risk === 'dolore_nuovo' ? '<span class="tag w">dolore nuovo</span>' : risk === 'dolore_noto' ? '<span class="tag">dolore già noto</span>' : '';
      ad.querySelector('.tx').textContent = full; ad.insertAdjacentHTML('beforeend', `<span class="meta">${tags}dal vivo · ${esc(model)}</span>`);
      if (risk === 'allarme') ad.classList.add('al');
      const ctx = { scenario, livello: st().livello, storia: storia.slice(), messaggio: heard, risposta: full, modello: model, rischio: risk, stato: 'dal_vivo' };
      storia.push({ role: 'persona', text: heard }, { role: 'ai', text: full });
      const fb = document.createElement('div'); fb.className = 'fb';
      fb.innerHTML = '<button class="btn ghost sm" data-f="ok" type="button">Va bene così</button><button class="btn ghost sm" data-f="no" type="button">Da correggere</button>';
      ad.appendChild(fb); fb._ctx = ctx; if (window.QVOICE) QVOICE.addListen(ad, full);
    }
    if (!input.voce) $('ci').focus();
    return finish({ say: full, testo: full, coach: !!coachEv, heard });
  }
  const liveCancel = () => { if (liveCtl) try { liveCtl.abort(); } catch (e) {} cancel(); };

  // tutto passa da qui: testo, nota vocale, conversazione a voce
  async function handle(text, opt = {}) {
    text = String(text || '').trim(); if (!text || busy) return null;
    if (!isOwner) return live({ testo: text, voce: !!opt.voce, nota: opt.nota, durata: opt.durata });
    if (dubbio) { const p = dubbio; dubbio = null;
      if (SAY_COACH.test(text)) return coach(p.text, { ...opt, forza: true });
      if (SAY_CLIENT.test(text)) { const r = await send(p.text, opt); return r && !r.annullata ? { say: r.error || r.testo || '' } : r; } }
    if (TO_COACH.test(text)) { setChi('coach', true); addMsg('a', 'Ok, parli da coach. Di\' "torno cliente" per riprendere.', 'co'); return { say: 'Ok, ti ascolto da coach.' }; }
    if (TO_CLIENT.test(text)) { setChi('cliente', true); addMsg('a', 'Ok, riprendiamo con il cliente.', 'co'); return { say: 'Ok, riprendiamo.' }; }
    if (chi === 'coach' || COACH.test(text)) return coach(text, { ...opt, forza: true });
    if (CUE.test(text) && storia.length) return coach(text, opt);
    const j = await send(text, opt); if (!j || j.annullata) return j;
    return { say: j.error || j.testo || (j.status === 'bloccata' ? 'Questa risposta non ha passato i controlli, la vedi in chat.' : '') };
  }

  // ── foto del pasto: stima approssimativa, poi Quasar la commenta come farebbe con il cliente ──
  function shrink(file) { return new Promise((ok, ko) => { const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 896 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Immagine non leggibile')); }; img.src = url; }); }
  const kc = v => v == null ? '?' : Math.round(v);
  function fotoHtml(f) {
    if (!f.e_cibo) return '<span class="meta">Nella foto non vedo un pasto.</span>';
    const rows = (f.alimenti || []).map(x => `<li>${esc(x.nome)}${x.porzione ? ' · ' + esc(x.porzione) : ''}${x.kcal != null ? ' · ~' + kc(x.kcal) + ' kcal' : ''}</li>`).join('');
    return `<div class="est"><b>${esc(f.piatto)}</b> · circa ${kc(f.kcal_stima)} kcal <small>(da ${kc(f.kcal_min)} a ${kc(f.kcal_max)})</small>
      <small>P ${kc(f.proteine_g)} g · C ${kc(f.carboidrati_g)} g · G ${kc(f.grassi_g)} g · affidabilità ${esc(f.affidabilita)}</small><ul>${rows}</ul>${f.dubbi ? `<small>Non si vede bene: ${esc(f.dubbi)}</small>` : ''}</div>`;
  }
  async function foto(file) {
    if (busy) return toast('Aspetta la risposta in corso.'); if (!file) return;
    let data; try { data = await shrink(file); } catch (e) { return toast(e.message); }
    const nota = $('ci').value.trim(); $('ci').value = '';
    busy = true; $('send').disabled = true;
    const d = addMsg('u', `<img class="ph" src="${data}" alt="Foto del pasto">${nota ? esc(nota) : ''}<span class="est wait">Stimo il pasto…</span>`);
    const j = await api('/api/foto', { image: data.split(',')[1], mime: 'image/jpeg', nota });
    busy = false; $('send').disabled = false; d.querySelector('.est.wait').remove();
    if (j.error) { d.insertAdjacentHTML('beforeend', `<span class="meta">Non sono riuscito a leggere la foto. Riprova, oppure descrivi il pasto a parole: cosa c'era e quanto, più o meno.</span>`); $('ci').focus(); return; }
    d.insertAdjacentHTML('beforeend', fotoHtml(j)); $('msgs').scrollTop = $('msgs').scrollHeight;
    if (!j.e_cibo) return;
    const msg = (nota ? nota + ' ' : '') + `(Foto del pasto: ${j.piatto}. Stima dalla foto, non misurata: circa ${kc(j.kcal_stima)} kcal, tra ${kc(j.kcal_min)} e ${kc(j.kcal_max)}; proteine ${kc(j.proteine_g)} g, carboidrati ${kc(j.carboidrati_g)} g, grassi ${kc(j.grassi_g)} g. Alimenti: ${(j.alimenti || []).map(x => x.nome + (x.porzione ? ' ' + x.porzione : '')).join(', ')}.${j.dubbi ? ' Non si vede bene: ' + j.dubbi + '.' : ''} Se citi questi numeri dichiarali come stima dalla foto.)`;
    send(msg, { giaMostrato: true });
  }
  $('cam').onclick = () => $('camIn').click();
  $('camIn').onchange = e => { const f = e.target.files[0]; e.target.value = ''; foto(f); };
  document.querySelectorAll('[data-chi]').forEach(b => b.onclick = () => setChi(b.dataset.chi));
  setChi('cliente', true);
  window.QAPP = { send, handle, live, liveCancel, owner: () => isOwner, cancel, foto, setChi, chi: () => chi, busy: () => busy, toast, ready: () => !!sess && !$('chat').hidden };

  async function saveFb(fb, valutazione, correzione) {
    const c = fb._ctx;
    if (!isOwner) { // professionista: le sue correzioni personali
      if (valutazione === 'ok') { fb.innerHTML = '<span class="done">Segnata come buona.</span>'; return; }
      try { await rest('quasar_rules', { method: 'POST', body: JSON.stringify({ regola: correzione, detto: correzione, scenario: c.scenario, fonte: 'chat' }) }); fb.innerHTML = '<span class="done">Correzione salvata: vale dalla prossima risposta.</span>'; loadNotes(); }
      catch (e) { toast('Non salvata: ' + e.message); } return; }
    const row = { code: 'fb-' + Date.now(), category: 'feedback', title: (c.scenario + ' · ' + c.messaggio).slice(0, 120),
      input: { scenario: c.scenario, livello: c.livello, storia: c.storia, messaggio: c.messaggio },
      expected: { valutazione, correzione: correzione || '', risposta_ai: c.risposta, modello: c.modello, rischio: c.rischio, stato: c.stato },
      must_pass: false, active: valutazione === 'da_correggere' };
    try { await rest('ai_evals', { method: 'POST', body: JSON.stringify(row) }); fb.innerHTML = `<span class="done">${valutazione === 'ok' ? 'Segnata come buona.' : 'Correzione salvata: vale dalla prossima risposta.'}</span>`; loadNotes(); }
    catch (e) { toast('Non salvata: ' + e.message); }
  }

  async function loadNotes() {
    if (!isOwner) { try { const rows = await rest('quasar_rules?select=id,regola,scenario,active,created_at&order=created_at.desc&limit=100');
        $('nN').textContent = rows.filter(r => r.active).length;
        $('nl').innerHTML = rows.map(r => `<div class="note"><small>${esc(new Date(r.created_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}${r.scenario ? ' · ' + esc(r.scenario) : ''}</small>${esc(r.regola)}<label><input type="checkbox" data-n="${esc(r.id)}" ${r.active ? 'checked' : ''}> Attiva</label></div>`).join('') || '<p class="muted">Ancora nessuna correzione tua. Quasar segue già quelle del metodo DS Multiverse.</p>';
      } catch (e) { $('nl').innerHTML = `<p class="err">${esc(e.message)}</p>`; } return; }
    try { const rows = await rest('ai_evals?category=eq.feedback&expected->>valutazione=eq.da_correggere&select=id,title,expected,active,created_at&order=created_at.desc&limit=100');
      $('nN').textContent = rows.filter(r => r.active).length;
      $('nl').innerHTML = rows.map(r => `<div class="note"><small>${esc(new Date(r.created_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${esc(r.title)}</small>${esc(r.expected.correzione)}<label><input type="checkbox" data-n="${esc(r.id)}" ${r.active ? 'checked' : ''}> Attiva</label></div>`).join('') || '<p class="muted">Ancora nessuna correzione.</p>';
    } catch (e) { $('nl').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  }

  // ── eventi ──
  $('lf').addEventListener('submit', async e => { e.preventDefault(); $('lerr').textContent = '';
    try { save(await auth('token?grant_type=password', { email: $('le').value.trim(), password: $('lp').value })); $('lp').value = ''; reset(); show(); }
    catch (err) { $('lerr').textContent = /invalid/i.test(err.message) ? 'Email o password non corrette.' : err.message; } });
  $('out').onclick = () => { save(null); show(); };
  $('scn').onchange = () => { onScn(); reset(); toast('Nuovo cliente di prova: conversazione ripartita.'); };
  $('lvl').onchange = onScn;
  $('newc').onclick = reset;
  $('cf').addEventListener('submit', e => { e.preventDefault(); const t = $('ci').value; $('ci').value = ''; $('ci').style.height = ''; handle(t); });
  $('ci').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); $('cf').requestSubmit(); } });
  $('ci').addEventListener('input', () => { if (window.QVOICE) QVOICE.stopSpeak(); $('ci').style.height = ''; $('ci').style.height = Math.min($('ci').scrollHeight, innerHeight * .4) + 'px'; });
  $('msgs').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return; const fb = b.closest('.fb');
    if (b.dataset.f === 'ok') return saveFb(fb, 'ok');
    if (b.dataset.f === 'no') { fb.innerHTML = '<textarea placeholder="Come avrebbe dovuto rispondere? Scrivi la regola o la risposta giusta."></textarea><button class="btn sm" data-f="save" type="button">Salva correzione</button>'; fb.querySelector('textarea').focus(); return; }
    if (b.dataset.f === 'save') { const v = fb.querySelector('textarea').value.trim(); if (!v) return toast('Scrivi prima la correzione.'); saveFb(fb, 'da_correggere', v); }
  });
  $('notesBtn').onclick = () => { $('notes').hidden = false; loadNotes(); };
  $('notesX').onclick = () => { $('notes').hidden = true; };
  $('nl').addEventListener('change', async e => { const c = e.target.closest('[data-n]'); if (!c) return;
    try { await rest((isOwner ? 'ai_evals' : 'quasar_rules') + '?id=eq.' + encodeURIComponent(c.dataset.n), { method: 'PATCH', body: JSON.stringify({ active: c.checked }) }); loadNotes(); toast(c.checked ? 'Correzione attiva' : 'Correzione spenta'); }
    catch (err) { c.checked = !c.checked; toast('Non salvato: ' + err.message); } });

  // ── installazione ──
  let deferred = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('inst').hidden = false; });
  $('inst').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; $('inst').hidden = true; };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone) { $('inst').hidden = false; $('inst').onclick = () => toast('Su iPhone e iPad: tocca Condividi, poi "Aggiungi alla schermata Home".'); }
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

  reset(); show();
})();
