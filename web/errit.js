/* Errori in italiano comprensibile (window.ERRIT).
   ERRIT(e) trasforma un errore tecnico (Supabase, rete, storage, Postgres) in una frase per chi usa l'app.
   In più osserva l'avviso in basso (#toast): qualunque modulo ci scriva un testo tecnico in inglese,
   viene riscritto in italiano mantenendo l'eventuale inizio già in italiano ("Foto non caricata: ...").
   Il testo originale resta nella console per il debug. */
(function () {
  const R = [
    [/row-level security|row level security|permission denied|not authori[sz]ed|unauthori[sz]ed|(status|code|error)\s*:?\s*403/i, 'questo account non ha il permesso di farlo. Se ti sembra un errore, mandaci una segnalazione'],
    [/jwt expired|invalid jwt|refresh token|session.*(expired|missing|not found)|auth session missing/i, 'la sessione è scaduta: esci e rientra nell\'app'],
    [/failed to fetch|networkerror|network request failed|load failed|err_internet|fetch failed|network error|offline/i, 'connessione assente o instabile, riprova tra poco'],
    [/payload too large|maximum allowed size|entity too large|exceeded.*size|file size|too large|(status|code|error)\s*:?\s*413/i, 'il file è troppo grande'],
    [/mime type|content type|invalid_mime|not supported.*type|unsupported.*(type|format)/i, 'formato del file non supportato (usa una foto JPG, PNG o WebP)'],
    [/bucket not found/i, 'lo spazio per i file non è ancora attivo'],
    [/duplicate key|already exists|resource already exists|unique constraint/i, 'esiste già un elemento uguale'],
    [/foreign key/i, 'è collegato a dati che non esistono più: ricarica la pagina e riprova'],
    [/null value in column|not-null constraint|violates check constraint/i, 'manca un dato obbligatorio o un valore non è valido'],
    [/invalid input syntax|invalid input value|out of range/i, 'un valore inserito non è valido'],
    [/column .* does not exist|relation .* does not exist|could not find the .* (column|table|function)|schema cache|function .* does not exist/i, 'manca un aggiornamento del database per questa funzione'],
    [/timeout|timed out|canceling statement|aborterror|signal is aborted|the user aborted a request/i, 'operazione interrotta per rete lenta, riprova'],
    [/rate limit|too many requests|(status|code|error)\s*:?\s*429/i, 'troppe richieste di fila: aspetta un momento e riprova'],
    [/internal server error|(status|code|error)\s*:?\s*50[0-4]|bad gateway|service unavailable/i, 'il server non risponde in questo momento, riprova tra poco'],
    [/invalid key|invalid path|invalid object name/i, 'il nome del file contiene caratteri non validi: rinominalo e riprova'],
    [/object not found|not found/i, 'elemento non trovato: forse è stato eliminato, ricarica la pagina'],
  ];
  // Testo che sembra tecnico/inglese e non ha una regola: frase generica.
  const EN = /\b(the|of|for|is|not|to|with|violates|error|failed|invalid|unexpected|cannot|unable|undefined|null|object|request|response|status|code)\b/i;
  const IT = /\b(non|il|la|di|che|per|un|una|questo|questa|riprova|salvato|caricat)/i;

  function tech(s) {
    s = String(s || '').replace(/^.*?ERROR:\s*/, '').trim();
    for (const [re, it] of R) if (re.test(s)) return it;
    if (EN.test(s) && !IT.test(s)) return 'qualcosa non ha funzionato, riprova. Se si ripete, mandaci una segnalazione';
    return null;
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // ERRIT(e): frase in italiano (senza prefisso) per un errore o un testo d'errore.
  function ERRIT(e) {
    const s = typeof e === 'string' ? e : (e && (e.message || e.error_description || e.error || e.msg || e.details)) || String(e || '');
    const t = tech(s);
    if (t && t !== s) console.warn('[errore originale]', s);
    return t || s;
  }
  // Riscrive un messaggio intero: tiene il prefisso italiano prima dei due punti, traduce il resto.
  function fix(msg) {
    msg = String(msg || ''); if (!msg) return msg;
    const i = msg.indexOf(': ');
    if (i > 0 && i < 60) { const head = msg.slice(0, i), rest = msg.slice(i + 2); const t = tech(rest); if (t) { console.warn('[errore originale]', msg); return head + ': ' + t; } return msg; }
    const t = tech(msg); if (t) { console.warn('[errore originale]', msg); return cap(t); }
    return msg;
  }
  window.ERRIT = ERRIT; window.ERRIT.fix = fix;

  function watch() {
    const el = document.getElementById('toast'); if (!el || el._errit) return; el._errit = 1;
    new MutationObserver(() => { const m = el.textContent, f = fix(m); if (f !== m) el.textContent = f; })
      .observe(el, { childList: true, characterData: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); watch();
})();
