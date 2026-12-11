# Collegamento AI a un click

In Aspetto → La tua AI il percorso principale è **«Collega con un click»** tramite
OpenRouter: l'utente sceglie il modello (Claude, GPT, Gemini, Grok), preme il pulsante,
autorizza sul sito OpenRouter e torna in app già collegato. La chiave viene creata in
automatico da OpenRouter (OAuth PKCE) e custodita cifrata lato server (Supabase Vault):
l'utente non cerca, non copia e non incolla chiavi.

## Come funziona

1. L'app chiede alla Edge Function `ai` di avviare il collegamento (`oauth_start`).
2. Il server genera `state` anti-CSRF e verifier PKCE, li custodisce lato server
   (stato con scadenza 10 minuti, monouso; verifier in Vault) e restituisce l'URL di
   autorizzazione OpenRouter.
3. L'utente autorizza su `openrouter.ai` e torna in app con un codice monouso.
4. L'app rimanda il codice al server (`oauth_callback`): il server verifica lo stato,
   scambia codice+verifier con la chiave dell'utente, esegue la prova di connessione e
   salva la chiave in Vault. In app compare «Collegato» con modello e ultime 4 cifre.

## Provider diretti

Anthropic, OpenAI, Google e xAI non consentono ad app terze di usare l'abbonamento
chat dell'utente: richiedono un piano API a pagamento separato, con chiave da console.
È una condizione dei provider, dichiarata in app per ciascuno, con percorso guidato in
3 passi e alternativa a un click (OpenRouter) per gli stessi modelli.

## Sicurezza

- Nessuna chiave lato client; verifier PKCE solo lato server.
- Stato anti-CSRF con hash, scadenza 10 minuti, monouso, legato all'utente.
- URL di ritorno limitato all'app (allowlist).
- Scollega: cancella la chiave dal Vault dell'app; la chiave creata su OpenRouter resta
  nell'account OpenRouter dell'utente finché non la elimina da OpenRouter →
  Impostazioni → Chiavi API (nota mostrata in app).
- Gate piani e prezzi invariati: il collegamento richiede che «Collega la tua AI» sia
  incluso nel piano o attivo come add-on; owner/ai_free gratuiti.
