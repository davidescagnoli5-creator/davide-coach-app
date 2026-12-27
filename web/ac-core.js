/* AC core: logica pura registrazione/inviti (testabile, senza DOM).
   AM: link personale clienti esistenti + link generico + cliente solo nome. */
(() => {
  const normCode = c => String(c || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());

  /* Normalizzazione nome per il riconoscimento (specchia _am_norm_name in SQL):
     minuscole, accenti rimossi, spazi compattati. */
  const ACC = { 'à':'a','á':'a','â':'a','ã':'a','ä':'a','å':'a','è':'e','é':'e','ê':'e','ë':'e','ì':'i','í':'i','î':'i','ï':'i','ò':'o','ó':'o','ô':'o','õ':'o','ö':'o','ù':'u','ú':'u','û':'u','ü':'u','ý':'y','ÿ':'y','ñ':'n','ç':'c','š':'s','ž':'z' };
  const normName = n => String(n || '').toLowerCase().replace(/[àáâãäåèéêëìíîïòóôõöùúûüýÿñçšž]/g, c => ACC[c] || c).replace(/\s+/g, ' ').trim();

  /* RPC AM non ancora attiva (SQL non eseguito): mai errori grezzi all'utente */
  const isMissingFn = m => /Could not find the function|PGRST202|schema cache/i.test(String(m || ''));

  /* Messaggi utente sempre in italiano: mai errori grezzi del database */
  function errIt(m) {
    const s = String(m || '');
    if (/Invalid login/i.test(s)) return 'Email o password sbagliate.';
    if (/already registered|already exists|User already/i.test(s)) return 'Questa email è già registrata: usa «Accedi». Se il tuo coach ti ha iscritto lui, apri il link personale che ti ha mandato («Primo accesso con link personale»).';
    if (/Password should|password.*(short|weak|least)/i.test(s)) return 'La password deve avere almeno 8 caratteri.';
    if (/Email not confirmed/i.test(s)) return 'Devi prima confermare l\'email: apri il link che ti è arrivato.';
    if (/rate limit|too many/i.test(s)) return 'Troppi tentativi: riprova tra qualche minuto.';
    if (/Database error|database|trigger|constraint|violates|duplicate key|null value/i.test(s)) return 'Registrazione non riuscita per un problema tecnico del server. Riprova tra qualche minuto: se continua, scrivi al tuo coach e digli l\'email usata.';
    if (/fetch|network|Failed to fetch/i.test(s)) return 'Connessione assente o instabile: controlla la rete e riprova.';
    if (/Codice coach non valido/i.test(s)) return 'Il codice coach non risulta valido: controlla di averlo copiato bene (6 caratteri) oppure registrati senza codice e collegati dopo.';
    if (isMissingFn(s)) return 'Funzione in attivazione: riprova tra poco. Nel frattempo puoi usare «Accedi» con email e password.';
    if (/Dati non riconosciuti|Nome ambiguo|Troppi tentativi/i.test(s)) return s;
    return s || 'Qualcosa non ha funzionato: riprova.';
  }

  /* Validazione pre-invio registrazione.
     coachCheck: risultato RPC coach_code_check (null = non verificato, {ok:false}, {ok:true,name}) */
  function validateSignup({ role, name, email, password, coach, coachCheck }) {
    if (!String(name || '').trim()) return 'Scrivi nome e cognome.';
    if (!validEmail(email)) return 'Scrivi un\'email valida.';
    if (!password || password.length < 8) return 'La password deve avere almeno 8 caratteri.';
    if (role === 'client') {
      const c = normCode(coach);
      if (c && coachCheck && coachCheck.ok === false) return 'Codice coach non valido';
      if (c && c.length < 4) return 'Il codice coach sembra incompleto: controllalo oppure lascialo vuoto per entrare in modalità autonoma.';
    }
    return '';
  }

  const inviteLink = (origin, token) => origin + '/?primo=' + encodeURIComponent(token);
  const coachLink = (origin, code) => origin + '/?coach=' + encodeURIComponent(normCode(code));
  /* Link generico per i clienti gia creati: un unico link del coach */
  const genericLink = (origin, code) => origin + '/?coach=' + encodeURIComponent(normCode(code)) + '&accesso=1';

  /* Validazione pre-invio accesso generico (nome + email + password) */
  function validateGeneric({ name, email, password }) {
    if (!String(name || '').trim()) return 'Scrivi nome e cognome.';
    if (!validEmail(email)) return 'Scrivi un\'email valida.';
    if (!password || password.length < 8) return 'La password deve avere almeno 8 caratteri.';
    return '';
  }

  /* Stato link personale mostrato al professionista (AM) */
  function personalState(r, now) {
    if (!r) return 'nessun link';
    if (r.signed_in === true) return 'entrato';
    if (r.signed_in === false && !r.link_at) return 'mai entrato';
    if (r.kind === 'generico' && !r.activated) return 'da attivare';
    if (r.activated && r.kind === 'generico') return 'attivato';
    if (r.used_at) return 'Usato';
    const exp = r.expires_at ? new Date(r.expires_at).getTime() : 0;
    if (exp && exp < (now || Date.now())) return 'Scaduto';
    if (r.link_at) return 'Link attivo fino al ' + new Date(r.expires_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
    return r.activated ? 'attivo' : 'da attivare';
  }

  /* Decisione di riconoscimento generico (specchia ac_generic_claim in SQL).
     input: {coachOk, tries, auth:{role,ownerOk,name,pendingInvite,signedIn}|null, placeholders:int}
     ownerOk: true se profilo di questo coach o autonomo; name: nome profilo. */
  function genericDecision({ coachOk, tries, name, auth, placeholders }) {
    if (tries >= 5) return { error: 'Troppi tentativi: riprova tra qualche minuto oppure usa il link personale del tuo coach.' };
    if (!coachOk) return { error: 'Dati non riconosciuti: controlla nome, email e coach.' };
    const norm = normName(name);
    if (auth) {
      if (auth.role === 'pro') return { error: 'Dati non riconosciuti: controlla nome, email e coach.' };
      if (auth.role == null) {
        if (placeholders > 1) return { error: 'Nome ambiguo: usa il link personale del tuo coach.' };
        if (placeholders === 0) return { error: 'Dati non riconosciuti: controlla nome, email e coach.' };
        return { mode: 'signin' };
      }
      if (!auth.ownerOk) return { error: 'Dati non riconosciuti: controlla nome, email e coach.' };
      if (auth.signedIn === false) return { mode: 'personal' }; // mai entrato: password solo dal link personale
      if (normName(auth.name) !== norm) return { error: 'Dati non riconosciuti: controlla nome, email e coach.' };
      return { mode: auth.pendingInvite ? 'created' : 'signin' };
    }
    if (placeholders > 1) return { error: 'Nome ambiguo: usa il link personale del tuo coach.' };
    if (placeholders === 0) return { error: 'Dati non riconosciuti: controlla nome, email e coach.' };
    return { mode: 'created' };
  }

  /* Stato invito mostrato al professionista */
  function inviteState(inv, now) {
    if (!inv) return 'attivo';
    if (inv.used_at) return 'primo accesso completato';
    const exp = inv.expires_at ? new Date(inv.expires_at).getTime() : 0;
    if (exp && exp < (now || Date.now())) return 'link scaduto';
    return inv.link_at ? 'invitato · primo accesso da fare' : 'invitato';
  }

  /* Rigenerare il link invalida il precedente: solo l'ultimo token è valido */
  function tokenValid(inv, token, now) {
    if (!inv || !token || inv.used_at) return false;
    if (inv.token !== token) return false;
    const exp = inv.expires_at ? new Date(inv.expires_at).getTime() : 0;
    return !exp || exp >= (now || Date.now());
  }

  const api = { normCode, validEmail, errIt, validateSignup, inviteLink, coachLink, inviteState, tokenValid, normName, isMissingFn, genericLink, validateGeneric, personalState, genericDecision };
  if (typeof window !== 'undefined') window.ACCORE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
