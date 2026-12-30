/* Password dimenticata e «Entra con un tocco» (Davide 30/12). Server: Edge Function "accesso", SQL step 80.
   - «Password dimenticata?» (modulo di accesso e finestra account): email o numero di telefono → codice di 6 cifre → nuova password.
   - ?recupera=TOKEN: link dentro l'email, si sceglie subito la nuova password.
   - ?entra=TOKEN: link monouso creato dal coach. Si consuma solo toccando «Entra»: l'anteprima di WhatsApp non lo brucia.
   Finestra a sé, non dipende dalla chat: funziona anche se Messaggi non si apre. */
(() => {
  if (window.RECUPERA) return;
  const SBU = 'https://cprxonxsgbtfdvszyais.supabase.co', KEY = 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ', SBK = 'sb-cprxonxsgbtfdvszyais-auth-token';
  const q = new URLSearchParams(location.search), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NET = 'La rete non risponde. Riprova tra poco.';
  async function post(url, body) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 25000); let r, d;
    try { r = await fetch(SBU + url, { method: 'POST', signal: ac.signal, headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json().catch(() => ({})); }
    catch (e) { throw new Error(NET); } finally { clearTimeout(tm); }
    if (!r.ok) throw new Error((typeof d.error === 'string' && /accesso$/.test(url) && d.error) || (r.status === 404 ? 'Funzione in attivazione: per ora chiedi il link al tuo coach.' : NET));
    return d;
  }
  const api = b => post('/functions/v1/accesso', b);
  const stored = () => { try { const o = JSON.parse(localStorage.getItem(SBK) || 'null'); return (o && (o.currentSession || o).user) || null; } catch (e) { return null; } };
  const clean = () => { try { const u = new URL(location.href); ['entra', 'recupera'].forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) {} };
  function enter(s) { // stessa strada della finestra Accedi (account.js): sessione salvata e ripartenza pulita
    if (!s.expires_at) s.expires_at = Math.floor(Date.now() / 1000) + (s.expires_in || 3600);
    localStorage.setItem(SBK, JSON.stringify(s)); try { localStorage.setItem('dcSignedIn', '1'); } catch (e) {}
    location.replace(location.origin + '/#oggi'); setTimeout(() => location.reload(), 200);
  }

  const st = document.createElement('style');
  st.textContent = `#rcO{position:fixed;inset:0;z-index:100000;background:#eef3fb;color:#0b0d12;overflow:auto;display:flex;padding:calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom));font-size:16px;line-height:1.45}
#rcO form{margin:auto;width:100%;max-width:420px;background:#fff;color:#0b0d12;border-radius:20px;padding:22px 18px;box-shadow:0 10px 40px rgba(11,13,18,.14);box-sizing:border-box}
#rcO .rcH{font-weight:800;margin:0 0 6px;font-size:22px;color:#0b0d12}#rcO p{margin:0 0 12px;color:#3d4654}#rcO label{display:block;font-weight:700;font-size:14px;margin:0 0 12px;color:#0b0d12}
#rcO input{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:12px;border:1.5px solid #cbd5e1;border-radius:12px;font:inherit;font-size:16px;font-weight:400;background:#fff;color:#0b0d12}
#rcO input[name=code]{font-size:24px;letter-spacing:8px;font-weight:700;text-align:center}
#rcO .rcB{display:block;width:100%;min-height:48px;border:0;border-radius:12px;font:inherit;font-weight:700;cursor:pointer;background:#1a73e8;color:#fff;margin-top:6px}
#rcO .rcG{background:#e7f1fd;color:#0b4fb3;margin-top:10px}#rcO .rcB:disabled{opacity:.6}#rcO .rcE{color:#b91c1c;font-weight:600;min-height:1.4em;margin:4px 0}`;
  let O = null;
  const close = () => { if (O) O.remove(); O = null; };
  /* finestra: html del modulo, azioni sui pulsanti data-r, invio */
  function win(html, on = {}) {
    if (!st.isConnected) document.head.appendChild(st);
    close(); O = document.createElement('div'); O.id = 'rcO'; // niente data-bn-overlay: backnav la chiuderebbe quando l'app va da sola su Messaggi
    O.setAttribute('data-keep-open', '');
    O.innerHTML = `<form role="dialog" aria-modal="true" novalidate>${html}</form>`;
    const f = O.querySelector('form'), er = O.querySelector('.rcE'), me = O;
    f.onsubmit = async e => { e.preventDefault(); if (!on.go) return; const b = f.querySelector('[type=submit]'), t = b.textContent; if (b.disabled) return; b.disabled = true; er.textContent = '';
      try { b.textContent = 'Un attimo…'; await on.go(f); } catch (x) { if (O === me) { er.textContent = x.message; } }
      if (O === me) { b.disabled = false; b.textContent = t; } };
    O.onclick = e => { const b = e.target.closest('[data-r]'); if (b) (on[b.dataset.r] || close)(f); };
    document.body.appendChild(O); const i = f.querySelector('input:not([type=hidden])'); if (i && !i.value) setTimeout(() => { try { i.focus(); } catch (e) {} }, 60);
    return f;
  }
  const X = (t = 'Chiudi') => `<button type="button" class="rcB rcG" data-r="x">${t}</button>`, ERR = '<div class="rcE" role="alert"></div>';
  const PW = '<label>Nuova password (almeno 8 caratteri)<input name="pw" type="password" autocomplete="new-password" minlength="8"></label><label>Ripetila<input name="pw2" type="password" autocomplete="new-password"></label>';

  function ask(pre = '') {
    win(`<div class="rcH" role="heading" aria-level="2">Password dimenticata?</div><p>Scrivi l'email con cui entri, oppure il numero di telefono che ha il tuo coach. Ti arriva un codice per scegliere una nuova password.</p>
      <label>Email o numero di telefono<input name="id" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="mario@email.it oppure 340 1234567" value="${esc(pre)}"></label>${ERR}
      <button type="submit" class="rcB">Mandami il codice</button>${X()}`, { go: async f => { const id = f.querySelector('[name=id]').value.trim(); if (!id) throw new Error('Scrivi la tua email o il tuo numero di telefono.'); await request(id); } });
  }
  async function request(id) {
    const d = await api({ action: 'request', id });
    if (d.via === 'coach') return win(`<div class="rcH" role="heading" aria-level="2">Ho avvisato il tuo coach</div><p>Se ${id.includes('@') ? 'l\'email è quella' : 'il numero è quello'} del tuo account, il tuo coach ha appena ricevuto la richiesta e ti manda un link per entrare.</p><p>Se non si fa vivo, scrivigli tu.</p>${ERR}${X('Ho capito')}`);
    code(id, d);
  }
  function code(id, d) {
    win(`<div class="rcH" role="heading" aria-level="2">Scrivi il codice</div><p>${d.via === 'email' ? `Se ${esc(id)} è l'email del tuo account, ti è arrivato un codice di 6 cifre. Guarda anche nello spam.` : `Se ${esc(id)} è il numero che ha il tuo coach, ti è arrivato un messaggio con un codice di 6 cifre.`} Vale 30 minuti.</p>
      <label>Codice<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></label>${PW}${ERR}
      <button type="submit" class="rcB">Cambia password ed entra</button><button type="button" class="rcB rcG" data-r="again">Non è arrivato, cambia email o numero</button>${X()}`,
    { go: f => setPw(f, { rid: d.rid, code: f.querySelector('[name=code]').value.replace(/\D/g, '') }), again: () => ask(id) });
  }
  async function setPw(f, who) {
    const pw = f.querySelector('[name=pw]').value;
    if ('code' in who && who.code.length !== 6) throw new Error('Scrivi il codice di 6 cifre.');
    if (pw.length < 8) throw new Error('La password deve avere almeno 8 caratteri.');
    if (pw !== f.querySelector('[name=pw2]').value) throw new Error('Le due password non coincidono.');
    const { email } = await api(Object.assign({ action: 'reset', password: pw }, who)); clean();
    const u = stored(); // qui è già aperto un account: la password è cambiata, la sessione aperta resta quella
    if (u) return win(`<div class="rcH" role="heading" aria-level="2">Password cambiata</div><p>Da ora ${esc(email)} entra con la nuova password.${u.email === email ? '' : ` Su questo dispositivo resta aperto l'account ${esc(u.email || '')}.`}</p>${ERR}${X('Continua')}`);
    try { enter(await post('/auth/v1/token?grant_type=password', { email, password: pw })); }
    catch (e) { win(`<div class="rcH" role="heading" aria-level="2">Password cambiata</div><p>Adesso entra con ${esc(email)} e la nuova password.</p>${ERR}${X('Vai ad Accedi')}`); }
  }
  function fromMail(token) {
    win(`<div class="rcH" role="heading" aria-level="2">Scegli la nuova password</div><p>La userai da ora in poi per entrare in Meridian.</p>${PW}${ERR}<button type="submit" class="rcB">Cambia password ed entra</button><button type="button" class="rcB rcG" data-r="again">Chiedi un altro codice</button>${X()}`,
      { go: f => setPw(f, { token }), again: () => { clean(); ask(); }, x: () => { clean(); close(); } });
  }
  async function tap(token) {
    const bye = () => { clean(); close(); };
    win(`<div class="rcH" role="heading" aria-level="2">Entra in Meridian</div><p>Controllo il link…</p>${ERR}`);
    let i; try { i = await api({ action: 'info', token }); }
    catch (e) { return win(`<div class="rcH" role="heading" aria-level="2">Link non valido</div><p>${esc(e.message)}</p>${ERR}<button type="button" class="rcB" data-r="retry">Riprova</button>${stored() ? X('Continua') : `<button type="button" class="rcB rcG" data-r="lost">Ho un account ma non ricordo la password</button>${X()}`}`, { retry: () => tap(token), lost: () => { clean(); ask(); }, x: bye }); }
    const u = stored(), n = esc((i.name || '').split(' ')[0]);
    if (u && u.id === i.user_id) return bye(); // è già dentro: il link resta buono
    if (u) return win(`<div class="rcH" role="heading" aria-level="2">Link di ${esc(i.name)}</div><p>Su questo dispositivo è aperto l'account ${esc(u.email || '')}. Il link non è stato usato: per provarlo esci da questo account e riaprilo, oppure mandalo a ${n}.</p>${ERR}${X('Continua')}`, { x: bye });
    win(`<div class="rcH" role="heading" aria-level="2">Ciao ${n}</div><p>${i.coach ? esc(i.coach) + ' ti ha mandato questo link. ' : ''}Tocca Entra: non serve nessuna password.</p>${ERR}<button type="submit" class="rcB">Entra</button>${X()}`,
      { go: async () => { const d = await api({ action: 'tap', token }); clean(); enter(d.session); }, x: bye });
  }
  window.RECUPERA = { ask };
  const start = () => { if (window.VIEWAS && window.VIEWAS.frame) return; const t = (q.get('entra') || '').trim(), r = (q.get('recupera') || '').trim(); if (r) fromMail(r); else if (t) tap(t); };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
