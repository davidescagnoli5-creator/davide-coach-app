/* Avviso aggiornamento dell'app Android: la parte web si aggiorna da sola, la parte nativa solo con una nuova APK. */
(function () {
  const N = window.__NATIVE_APP; if (!N || N.os !== 'android') return;
  const mine = +N.build || 1;
  fetch('/app-version.json', { cache: 'no-store' }).then(r => r.json()).then(v => {
    if (!v || !(+v.android > mine)) return;
    if (sessionStorage.getItem('updLater') === String(v.android)) return;
    const st = document.createElement('style');
    st.textContent = '.upd{position:fixed;left:12px;right:12px;bottom:calc(84px + var(--sab));z-index:60;background:var(--blk);color:var(--tx-onacc,#fff);border-radius:14px;padding:14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 24px rgba(11,13,18,.3);font-size:14px}.upd b{display:block}.upd a{background:var(--blu);color:var(--tx-onacc,#fff);border-radius:10px;padding:10px 14px;text-decoration:none;font-weight:700;white-space:nowrap}.upd button{background:none;border:0;color:var(--tx-onacc,color-mix(in srgb,var(--blk) 38%,white));font:inherit;cursor:pointer;padding:8px}';
    document.head.appendChild(st);
    const d = document.createElement('div'); d.className = 'upd';
    d.innerHTML = `<span style="flex:1"><b>Nuova versione dell'app</b>${v.note ? String(v.note).replace(/[<>&]/g, '') : 'Scaricala e installala sopra quella che hai.'}</span><a href="${v.apk}">Aggiorna</a><button type="button" aria-label="Più tardi">Più tardi</button>`;
    d.querySelector('button').onclick = () => { sessionStorage.setItem('updLater', String(v.android)); d.remove(); };
    document.body.appendChild(d);
  }).catch(() => {});
})();
