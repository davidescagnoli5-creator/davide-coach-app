// Quasar, app di prova dell'AI di coaching. Parla con la Edge Function coach-ai (azioni prova_scenari e prova)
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

  // ── stato della conversazione ──
  let scenari = [], storia = [], busy = false;
  const st = () => ({ scenario: $('scn').value, livello: $('lvl').value });

  async function show() {
    $('login').hidden = !!sess; $('chat').hidden = !sess;
    if (!sess) return;
    const j = await fn({ action: 'prova_scenari' });
    if (j.error) { $('msgs').innerHTML = `<div class="m a al">${esc(j.error === 'solo il titolare' ? 'Questa fase di prova è riservata al titolare dell\'app.' : j.error)}</div>`; return; }
    scenari = j.scenari || [];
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
  function reset() { storia = []; $('msgs').innerHTML = `<div class="m a">Sono Quasar. Scegli un cliente di prova e scrivimi come farebbe lui. Ogni risposta la puoi correggere: le tue correzioni guidano le risposte successive.</div>`; }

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

  async function send(text, opt = {}) {
    if (busy || !text.trim()) return null; busy = true; $('send').disabled = true;
    addMsg('u', opt.nota ? `<span class="vn">Nota vocale${opt.durata ? ' · ' + esc(opt.durata) : ''}</span>${esc(text)}` : esc(text), opt.voce ? 'vo' : '');
    const typing = addMsg('typing', '<i></i><i></i><i></i>');
    const { scenario, livello } = st();
    const j = await fn({ action: 'prova', scenario, livello, messaggio: text, storia });
    typing.remove();
    if (j.error) { addMsg('a', esc(j.error), 'al'); }
    else {
      const d = addMsg('a', aiHtml(j), j.risk === 'allarme' ? 'al' : '');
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
  window.QAPP = { send, busy: () => busy, toast, ready: () => !!sess && !$('chat').hidden };

  async function saveFb(fb, valutazione, correzione) {
    const c = fb._ctx;
    const row = { code: 'fb-' + Date.now(), category: 'feedback', title: (c.scenario + ' · ' + c.messaggio).slice(0, 120),
      input: { scenario: c.scenario, livello: c.livello, storia: c.storia, messaggio: c.messaggio },
      expected: { valutazione, correzione: correzione || '', risposta_ai: c.risposta, modello: c.modello, rischio: c.rischio, stato: c.stato },
      must_pass: false, active: valutazione === 'da_correggere' };
    try { await rest('ai_evals', { method: 'POST', body: JSON.stringify(row) }); fb.innerHTML = `<span class="done">${valutazione === 'ok' ? 'Segnata come buona.' : 'Correzione salvata: vale dalla prossima risposta.'}</span>`; loadNotes(); }
    catch (e) { toast('Non salvata: ' + e.message); }
  }

  async function loadNotes() {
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
  $('cf').addEventListener('submit', e => { e.preventDefault(); const t = $('ci').value; $('ci').value = ''; $('ci').style.height = ''; send(t); });
  $('ci').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); $('cf').requestSubmit(); } });
  $('ci').addEventListener('input', () => { $('ci').style.height = ''; $('ci').style.height = Math.min($('ci').scrollHeight, innerHeight * .4) + 'px'; });
  $('msgs').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return; const fb = b.closest('.fb');
    if (b.dataset.f === 'ok') return saveFb(fb, 'ok');
    if (b.dataset.f === 'no') { fb.innerHTML = '<textarea placeholder="Come avrebbe dovuto rispondere? Scrivi la regola o la risposta giusta."></textarea><button class="btn sm" data-f="save" type="button">Salva correzione</button>'; fb.querySelector('textarea').focus(); return; }
    if (b.dataset.f === 'save') { const v = fb.querySelector('textarea').value.trim(); if (!v) return toast('Scrivi prima la correzione.'); saveFb(fb, 'da_correggere', v); }
  });
  $('notesBtn').onclick = () => { $('notes').hidden = false; loadNotes(); };
  $('notesX').onclick = () => { $('notes').hidden = true; };
  $('nl').addEventListener('change', async e => { const c = e.target.closest('[data-n]'); if (!c) return;
    try { await rest('ai_evals?id=eq.' + encodeURIComponent(c.dataset.n), { method: 'PATCH', body: JSON.stringify({ active: c.checked }) }); loadNotes(); toast(c.checked ? 'Correzione attiva' : 'Correzione spenta'); }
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
