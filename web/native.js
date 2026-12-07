/* Ponte con l'app Android (build 9+): condivisione verso Instagram/WhatsApp e calendario del telefono.
   window.NATIVE.has('share'|'cal'), call(tipo, dati) → Promise, shareText({title,text,url}), shareImage(dataUrl, nome). */
(() => {
  const N = () => window.__NATIVE_APP || null;
  const has = f => { const n = N(); return !!(n && n[f] && (+n.build || 0) >= 9 && window.ReactNativeWebView); };
  const inApp = () => !!(N() && window.ReactNativeWebView);
  const wait = {}; let seq = 0;
  const prev = window.__nativeReply;
  window.__nativeReply = r => { const w = r && wait[r.id]; if (w) { delete wait[r.id]; clearTimeout(w.t); r.ok === false ? w.no(new Error(r.error || 'Non riuscito')) : w.ok(r); } else if (prev) prev(r); };
  function call(t, data, ms) {
    return new Promise((ok, no) => {
      if (!window.ReactNativeWebView) return no(new Error('Solo nell\'app'));
      const id = 'n' + Date.now().toString(36) + (++seq);
      wait[id] = { ok, no, t: setTimeout(() => { delete wait[id]; no(new Error('Il telefono non ha risposto')); }, ms || 120000) };
      window.ReactNativeWebView.postMessage(JSON.stringify({ ...data, t, id }));
    });
  }
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3600); } };
  const OLD = 'Aggiorna l\'app all\'ultima versione per condividere direttamente su Instagram e WhatsApp';
  async function shareText(o) {
    const text = [o.title && !o.text ? o.title : '', o.text || ''].filter(Boolean).join('\n');
    if (has('share')) { await call('share-text', { text, url: o.url || '' }); return 'native'; }
    if (navigator.share && !inApp()) { try { await navigator.share({ title: o.title, text: o.text, url: o.url }); return 'web'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; } }
    const all = [text, o.url].filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(all); toast(inApp() ? 'Copiato: incollalo dove vuoi. ' + OLD : 'Copiato: incollalo dove vuoi'); } catch (e) { prompt('Copia il testo', all); }
    return 'copy';
  }
  async function shareImage(dataUrl, name, text) {
    if (has('share')) { await call('share-file', { data: dataUrl, name, mime: /^data:image\/png/.test(dataUrl) ? 'image/png' : 'image/jpeg', text: text || 'Condividi' }); return 'native'; }
    if (inApp()) { toast(OLD); return 'old'; }
    return 'none';
  }
  window.NATIVE = { has, inApp, call, shareText, shareImage, OLD };
})();
