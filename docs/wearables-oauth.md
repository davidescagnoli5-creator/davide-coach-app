# Wearable: collegamento OAuth app-to-app

Flusso: tap "Collega con <provider>" in Dispositivi -> Edge Function `wearables` (action `oauth_start`, utente verificato dal JWT) -> URL di autorizzazione del provider nella stessa scheda (su mobile con l'app del provider installata, l'URL universale Oura apre il consenso dentro l'app) -> il provider rimanda il browser alla callback -> la funzione scambia il codice, salva access+refresh token cifrati (AES-256-GCM in `wearable_tokens`), importa 60 giorni e rimanda a `https://app-salute-davide.vercel.app/?ruolo=<pro|client>&wear=ok|error&provider=<provider>#dispositivi`. Sync automatica ogni 15 minuti (pg_cron `tick`), refresh token con rotazione; refresh fallito -> connessione "da ricollegare".

## Redirect URI da registrare (esatte, una per provider)

Forma in produzione (usata da `oauth_start` e dallo scambio token): `?provider=<provider>` sulla URL della funzione. La forma legacy `/oauth/callback/<provider>` resta accettata dalla callback per i consensi già in volo, con `redirect_uri` coerente in scambio token.

- Oura (registrate entrambe nell'app Oura "Davide Coach", 2026-12-10):
  - `https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables?provider=oura`
  - `https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables/oauth/callback/oura`
- Fitbit: `https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables?provider=fitbit`
- Withings: `https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables?provider=withings`
- Polar: `https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables?provider=polar`
- Whoop: `https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables?provider=whoop`

## Risposta `status`

Ogni provider: `provider`, `name`, `configured` (credenziali presenti), `oauth` (alias di `configured`, letto dal frontend pubblicato), `connected` (true se esiste una connessione con status `connected`), `connection` (riga connessione o null).

## Provider: endpoint, scope, portali

| Provider | Authorize | Token | Scope richiesti | Portale app |
|---|---|---|---|---|
| Oura | `https://developer.ouraring.com/authorize` (URL universale: apre il consenso nell'app Oura; equivalente web `https://cloud.ouraring.com/oauth/authorize`) | `https://api.ouraring.com/oauth/token` | richiesti in authorize: `email personal daily heartrate workout tag session spo2`; nell'app Oura registrata è attivo anche lo scope Ring Configuration (2026-12-10, non richiesto in authorize) | developer.ouraring.com (app "Davide Coach", stato Development max 10 utenti) |
| Fitbit | `https://www.fitbit.com/oauth2/authorize` | `https://api.fitbit.com/oauth2/token` (Basic auth + client_id nel body) | `activity heartrate sleep profile oxygen_saturation respiratory_rate temperature` | dev.fitbit.com |
| Withings | `https://account.withings.com/oauth2_user/authorize2` | `https://wbsapi.withings.net/v2/oauth2` (`action=requesttoken`) | `user.info,user.metrics,user.activity` | developer.withings.com/dashboard |
| Polar | `https://flow.polar.com/oauth2/authorization` | `https://polarremote.com/v2/oauth2/token` (Basic auth) | `accesslink.read_all` | admin.polaraccesslink.com |
| Whoop | `https://api.prod.whoop.com/oauth/oauth2/auth` | `https://api.prod.whoop.com/oauth/oauth2/token` | `offline read:recovery read:cycles read:sleep read:workout read:body_measurement read:profile` (`offline` obbligatorio per i refresh token) | developer-dashboard.whoop.com |

Garmin: attivo dal 17/12/2026 (Connect Developer Program, webhook sulla funzione `wearables`). In https://apis.garmin.com/tools/endpoints vanno abilitati anche `Activity Details` e `Activity Files` (dopo la pubblicazione della funzione): senza, il dettaglio di un'attività mostra solo i totali. La funzione salva in `activity_details` totali, serie ridotta a 240 punti, parziali, giri e i dati del file FIT; del percorso solo la forma, senza coordinate. Apple Salute / Health Connect: non leggibili da PWA, restano dichiarati in app.

## Credenziali lato server (mai nel browser)

Per ogni provider, Client ID e Secret vanno in uno di questi due posti (la funzione li cerca in quest'ordine; in produzione Oura li ha in entrambi, sincronizzati):

1. Secret della Edge Function: `OURA_CLIENT_ID` / `OURA_CLIENT_SECRET` (idem `FITBIT_*`, `WITHINGS_*`, `POLAR_*`, `WHOOP_*`).
2. Tabella `push_cfg`: chiavi `wear_<provider>_id` / `wear_<provider>_secret`.

Senza credenziali il pulsante mostra "In attivazione" e `oauth_start` risponde con errore pulito: nessun collegamento rotto.

## Deploy della Edge Function

- Funzione: `wearables`, Verify JWT **OFF** (la callback è pubblica; `oauth_start`/`sync` verificano il JWT utente dentro la funzione).
- Codice: `supabase/functions/wearables/index.ts`.
- Editor dashboard: https://supabase.com/dashboard/project/cprxonxsgbtfdvszyais/functions/wearables/code

## Test

`node tools/test-wearables.mjs` — mapper dati, dedup, guardie token, SQL, state HMAC (firma/nonce/scadenza/manomissione), URL di autorizzazione per provider, redirect URI, UI senza incolla token, Dispositivi nel menu professionista.
