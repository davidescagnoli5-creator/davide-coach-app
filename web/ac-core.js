/* AC core: logica pura registrazione/inviti (testabile, senza DOM) */
(() => {
  const normCode = c => String(c || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());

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

  const api = { normCode, validEmail, errIt, validateSignup, inviteLink, coachLink, inviteState, tokenValid };
  if (typeof window !== 'undefined') window.ACCORE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
