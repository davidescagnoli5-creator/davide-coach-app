# Notifiche push — setup e manutenzione

Sistema di notifiche per Davide Coach: **Web Push** (desktop e browser del telefono), **Expo Push** (app Android/iOS), **FCM diretto** (Android, percorso storico) e **centro notifiche in-app** sempre attivo, anche senza push.

## Come funziona

1. Un evento nel database (trigger `push_event`) o il job giornaliero (`notifications_daily`, pg_cron 05:30 UTC) chiama la Edge Function `push`.
2. La funzione crea una riga in `public.notifications` per ogni destinatario (anti-doppioni su `ref`) e invia la push ai dispositivi iscritti in `public.push_subs`.
3. Preferenze: `profiles.prefs.push` (interruttore generale) e `profiles.prefs.pushCats` (categorie `piani`, `checkin`, `messaggi`, `promemoria`, `community`). Il centro notifiche registra sempre; la push parte solo se generale e categoria sono attive.
4. Il numero sull'icona = notifiche non lette nel centro; aprendo l'app si azzera (`push_seen`).
5. I testi push sono **generici**: nessun dettaglio sanitario, nessun testo dei messaggi. I contenuti si leggono solo dentro l'app, dopo l'accesso.

### Eventi coperti

| Destinatario | Eventi |
|---|---|
| Cliente | nuovo piano alimentare / integrazione / scheda (anche programmato), piano in partenza domani/oggi, nuova settimana di progressione, risposta del coach (messaggi, mappa, note su esercizi), questionario o check-in assegnato, scadenza questionario/check-in, punti bonus, community e bacheca |
| Professionista | allenamento completato, segnalazione di disagio (parole chiave di dolore nelle note o feeling ≤ 2), nota del cliente su un esercizio, questionario compilato, messaggi, commenti community, segnalazioni Idee |

## Setup (una tantum, in ordine)

1. **Database**: eseguire in Supabase SQL Editor, in quest'ordine: `supabase/push.sql` (se non già eseguito) e poi `supabase/notifications.sql`.
2. **Edge Function**: deploy di `supabase/functions/push` (`supabase functions deploy push`, con `verify_jwt: false` come già configurato).
3. **Chiavi VAPID** (Web Push). Generarle una sola volta, per esempio:
   `npx web-push generate-vapid-keys`
   - La chiave **pubblica** è in `web/push.js` (costante `VAPID`): se la rigeneri, aggiornala lì e ri-deploya il web. Le iscrizioni esistenti con la vecchia chiave vengono sostituite automaticamente al login.
   - La chiave **privata** NON va nel repo. Impostala come secret Supabase: `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:tua@email` (in alternativa resta valida la tabella `push_cfg` con `vapid_public`/`vapid_private`/`vapid_subject`, leggibile solo con service role).
4. **Mobile (Expo)**:
   - Serve un progetto EAS: `cd mobile && npx eas init` (scrive `extra.eas.projectId` in `app.json`). Senza projectId l'app Android ripiega su FCM diretto se presente `google-services.json`; su iOS le push restano inattive.
   - Credenziali: `npx eas credentials` — Android: chiave FCM (o `google-services.json` dal workflow esistente); iOS: chiave APNs (serve account Apple Developer).
   - Nuova build: `npx eas build -p android` / `-p ios` (oppure il workflow APK esistente). La build nativa è la **13**: aggiornare `web/app-version.json` è già fatto nel repo.
5. **Verifica rapida**: `GET https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push` restituisce `{vapid, fcm, gs, subs, expo_subs, center}` senza dati personali.

## Verifica per l'utente

- **Desktop**: aprire l'app, menu account → 🔔 Notifiche → attiva l'interruttore e consenti nel browser → "Manda una notifica di prova". La prova compare anche nel centro notifiche.
- **Telefono (browser)**: stessa procedura; su iPhone serve prima "Aggiungi alla schermata Home" da Safari.
- **App Android/iOS**: aggiornare all'ultima build, aprire 🔔 Notifiche, attivare, consentire il permesso di sistema, inviare la prova. Toccare la notifica deve aprire la sezione giusta (deep link via `data.url`).
- **Eventi reali**: il coach assegna un piano → il cliente riceve "Hai un nuovo piano…"; il cliente completa un allenamento → il coach riceve l'avviso; un piano con inizio domani genera il promemoria la mattina stessa (job 05:30 UTC).

## Privacy e GDPR

- Token push e subscription sono dati personali: salvati in `push_subs` legati all'utente, rimossi alla disattivazione e al logout di quel dispositivo, cancellati in automatico dopo 180 giorni di inutilizzo; le notifiche del centro si cancellano dopo 180 giorni.
- Nei testi push non compaiono contenuti sanitari né testi dei messaggi: solo titoli generici (es. "Hai un nuovo piano alimentare").
- Da aggiungere all'informativa privacy (testo pronto):

> *Notifiche push.* Se attivi le notifiche, trattiamo l'identificativo tecnico del tuo dispositivo (token push) per inviarti avvisi su piani, risposte del coach, check-in e promemoria. Le notifiche non contengono dati sanitari. Puoi disattivarle in qualsiasi momento da Notifiche nel menu account o dalle impostazioni del dispositivo; alla disattivazione e al logout l'identificativo del dispositivo viene cancellato. Fornitori coinvolti: Supabase (database), Expo e Apple/Google (consegna push mobile), servizi push dei browser (Web Push).

- Base giuridica: consenso (attivazione esplicita dell'utente). Nessun tracciamento pubblicitario.

## Manutenzione

- Subscription scadute: la funzione le rimuove da sola (Web Push 404/410, Expo `DeviceNotRegistered`, FCM `UNREGISTERED`).
- Diagnosi: la GET sopra; log della funzione in Supabase → Edge Functions → push → Logs.
- Se il centro notifiche è vuoto ma le push arrivano: manca `supabase/notifications.sql` (la funzione degrada con grazia e invia comunque le push).
- Aggiungere un evento: trigger in SQL (`push_event`) + ramo in `plan()` nella Edge Function con categoria e testi generici + tabella nella allowlist `ALLOWED`.
- Test logici: `node tools/test-push-logic.mjs` (rilevamento disagio, preferenze per categoria, payload Expo).
