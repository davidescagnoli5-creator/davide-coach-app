/* Risposta rapida dalla notifica (Davide 25/12, step 75).
   Android e computer rispondono già dalla finestrella (app nativa e sw.js). Dove i tasti non ci sono (iPhone, o il browser che apre
   l'app invece di far scrivere) il tocco sulla notifica apre l'elemento e qui sotto compare una barra con emoji, frasi pronte e
   testo libero: un tocco e la persona riceve la risposta. Parte solo quello che si tocca.
   sw.js lascia l'ultima notifica toccata nella cache 'dc-quick' ({q, title, body, url, at}); vale 5 minuti, una volta sola. */
(() => {
  const dc = () => window.DC || {}, FRESH = 5 * 60000;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
  const css = `.qrB{position:fixed;left:50%;transform:translateX(-50%);bottom:var(--qrb,84px);z-index:1250;width:min(520px,calc(100vw - 20px));box-sizing:border-box;background:var(--card,#fff);color:var(--ink,#0b0d12);border:1.5px solid var(--line,#dfe6f0);border-radius:18px;box-shadow:0 10px 34px rgba(11,13,18,.24);padding:10px 12px 12px;display:grid;gap:8px}
.qrH{display:flex;align-items:flex-start;gap:8px}.qrH span{flex:1;min-width:0;font-size:13px;color:var(--mut,#5b6b82);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.qrH b{display:block;color:var(--ink,#0b0d12);font-size:14.5px}
.qrH button{border:0;background:var(--ice,#eef4fb);color:inherit;border-radius:999px;width:36px;height:36px;flex:none;font-size:16px;cursor:pointer}
.qrR{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -12px;padding:0 12px}.qrR::-webkit-scrollbar{display:none}
.qrR button{flex:none;min-height:42px;border-radius:999px;border:1.5px solid var(--line,#dfe6f0);background:var(--ice,#eef4fb);color:var(--ink,#0b0d12);font:inherit;font-size:14.5px;font-weight:600;padding:6px 14px;cursor:pointer;white-space:nowrap}
.qrR.qrE button{font-size:23px;width:48px;padding:0;line-height:1}
.qrF{display:flex;gap:8px;margin:0}.qrF input{flex:1;min-width:0;min-height:44px;border-radius:12px;border:1.5px solid var(--line,#dfe6f0);background:var(--bg,#fff);color:inherit;font:inherit;font-size:16px;padding:8px 12px;box-sizing:border-box}.qrF .btn{min-height:44px}
.qrB[data-busy] button,.qrB[data-busy] input{opacity:.55;pointer-events:none}.qrM{margin:0;font-size:14px;font-weight:600}.qrM.bad{color:#b3261e}
.qrB.qrIn{position:static;transform:none;width:auto;margin:0;border-width:1.5px 0 0;border-radius:0;box-shadow:none;padding:8px 12px 4px;flex:none}
body:has(.pmC,.mpuO) .qrB{display:none}
.qrB.qrNote{position:static;transform:none;width:auto;box-shadow:none;border-width:1.5px;border-radius:14px;margin:10px 0;padding:10px 12px}.qrB.qrNote .qrF{display:none}
body.qrFix{--qrs:calc(var(--qrb,84px) + var(--qrh,240px) + 10px)}body.qrFix main{padding-bottom:var(--qrs)!important}
body.qrFix .tr-ov{padding-bottom:var(--qrs)}body.qrFix .tr-ov>.tr-bx{max-height:100%}
body:has(.qrB) :is(#asFab,#fcBtn,.ghBar){visibility:hidden!important}`;
  let bar = null, chatBar = false, kind = '', mo = null, key = '', keyT = '';
  const close = () => { document.body.classList.remove('qrFix'); if (mo) { mo.disconnect(); mo = null; } if (bar) { bar.remove(); bar = null; } };
  // sopra la riga di scrittura della chat, oppure sopra la barra in basso
  function place() {
    if (!bar) return; let b = 12;
    // nota di un esercizio (lo screenshot di Mirko): la finestra ha già il suo campo per scrivere, qui entrano emoji e frasi, sotto le note
    const th = kind === 'en' && [...document.querySelectorAll('#trTh')].pop();
    if (th) { if (th.nextElementSibling !== bar) { th.after(bar); bar.classList.remove('qrIn'); bar.classList.add('qrNote'); document.body.classList.remove('qrFix'); }
      const m = [...th.querySelectorAll('.tr-msg.ot')].pop(); if (m && !bar.__seen) { bar.__seen = 1; m.scrollIntoView({ block: m.offsetHeight > innerHeight * .4 ? 'start' : 'center' }); } return; }
    if (bar.classList.contains('qrNote')) return close(); // finestra delle note chiusa
    // in chat la barra sta sopra la riga di scrittura e accorcia l'elenco: il messaggio a cui si risponde resta tutto visibile (Mirko 28/12)
    if (chatBar) { const inp = ['chS', 'gS'].map(i => document.getElementById(i)).find(x => x && x.offsetParent);
      if (inp) { if (inp.previousElementSibling !== bar) { const ms = document.getElementById(inp.id === 'chS' ? 'chMs' : 'gMs'), end = ms && ms.scrollHeight - ms.scrollTop - ms.clientHeight < 90; inp.before(bar); bar.classList.add('qrIn'); document.body.classList.remove('qrFix'); if (end) ms.scrollTop = 1e9; } return; }
      if (bar.classList.contains('qrIn') || !bar.isConnected) { bar.classList.remove('qrIn'); document.body.appendChild(bar); } }
    ['.ch-in', '#tabs'].forEach(s => { const el = document.querySelector(s); if (!el) return; const r = el.getBoundingClientRect(); if (r.width > innerWidth * .4 && r.height && r.top > innerHeight * .5 && r.top < innerHeight) b = Math.max(b, innerHeight - r.top + 8); });
    document.body.classList.add('qrFix'); [['--qrb', b], ['--qrh', bar.offsetHeight]].forEach(v => { const n = v[1] + 'px'; if (document.body.style.getPropertyValue(v[0]) !== n) document.body.style.setProperty(v[0], n); }); // pagina e finestre finiscono sopra la barra
  }
  const ERR = { scaduto: 'Sono passati più di 7 giorni: scrivi dalla chat.', scollegato: 'Non siete più collegati in Meridian.', eliminato: 'Questo elemento non c\'è più.', troppe: 'Hai già risposto molte volte da questa notifica: continua dalla chat.' };
  async function send(q, text) {
    text = String(text || '').trim(); if (!text || !bar || bar.dataset.busy) return;
    if (text !== keyT) { key = uuid(); keyT = text; } // ritentando lo stesso testo non parte due volte
    bar.dataset.busy = 1; let r = null;
    try { r = await dc().sb.rpc('push_reply', { p_tok: q.tok, p_text: text, p_key: key }); } catch (e) { r = { error: e }; }
    if (!bar) return; delete bar.dataset.busy;
    const m = bar.querySelector('.qrM'), d = r && r.data;
    if (d && d.ok) { bar.querySelectorAll('.qrR,.qrF').forEach(x => x.remove()); m.className = 'qrM'; m.hidden = false; m.textContent = 'Inviato: ' + text; const b = bar; setTimeout(() => { if (bar === b) close(); }, 2200); return; }
    m.className = 'qrM bad'; m.hidden = false; m.textContent = d && d.err ? ERR[d.err] || 'Non inviato, riprova.' : 'Non inviato: controlla la connessione e riprova.';
  }
  function show(o) {
    close(); const q = o.q, chat = chatBar = q.k === 'msg'; kind = q.k;
    if (!document.getElementById('qrCss')) { const s = document.createElement('style'); s.id = 'qrCss'; s.textContent = css; document.head.appendChild(s); }
    bar = document.createElement('div'); bar.className = 'qrB'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Risposta rapida'); bar.dataset.noelcolor = ''; bar.dataset.nosearch = ''; bar.dataset.nocn = '';
    bar.innerHTML = `<div class="qrH"><span><b>${esc(o.title || 'Rispondi')}</b>${esc(o.body || '')}</span><button type="button" data-x aria-label="Chiudi">✕</button></div>
      <div class="qrR qrE">${(q.emo || []).map(e => `<button type="button" data-s="${esc(e)}" aria-label="Manda ${esc(e)}">${esc(e)}</button>`).join('')}</div>
      ${(q.fra || []).length ? `<div class="qrR">${q.fra.map(f => `<button type="button" data-s="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
      ${chat ? '' : '<form class="qrF"><input type="text" maxlength="2000" placeholder="Scrivi un messaggio" aria-label="Scrivi un messaggio" enterkeyhint="send"><button class="btn">Invia</button></form>'}
      <p class="qrM" role="status" hidden></p>`;
    bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.x != null) return close(); if (b.dataset.s) send(q, b.dataset.s); };
    const f = bar.querySelector('form'); if (f) f.onsubmit = e => { e.preventDefault(); send(q, f.querySelector('input').value); };
    document.body.appendChild(bar); place(); mo = new MutationObserver(() => { if (bar && (!bar.isConnected || (kind === 'en' && (!bar.__seen || !bar.classList.contains('qrNote'))) || (chat && !bar.classList.contains('qrIn')))) place(); }); mo.observe(document.body, { childList: true, subtree: true }); // la chat si ridisegna o si apre la nota: la barra va al suo posto
    [400, 1200, 2500, 5000].forEach(t => setTimeout(place, t));
  }
  let busy = false;
  async function check() {
    if (busy || !('caches' in window) || !dc().me || !dc().prof) return; busy = true;
    try { const c = await caches.open('dc-quick'), r = await c.match('/dc-quick'); if (!r) return; const o = await r.json(); await c.delete('/dc-quick');
      if (o && o.q && o.q.tok && Date.now() - o.at < FRESH) show(o); } catch (e) {} finally { busy = false; }
  }
  addEventListener('dc-auth', () => setTimeout(check, 300)); addEventListener('dc-nlink', () => setTimeout(check, 300)); addEventListener('resize', place);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(check, 300); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.t === 'quick') setTimeout(check, 100); });
  setTimeout(check, 600);
  window.QUICKREPLY = { show, close, check };
})();
