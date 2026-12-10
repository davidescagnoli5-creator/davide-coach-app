# Snapshot Muse 2026-12-10

Ramo: `muse-20261210`, creato da `main` (`54a58cc3823dbc5161e713e7d520cd873b8b33f3`).
Contenuto: copia locale di Muse del 2026-12-10 sera applicata sopra `main`, senza merge su `main` e senza deploy su Vercel o Supabase.

## Codice funzioni Supabase

- `supabase/functions/wearables/index.ts`: versione repo/OAuth app-to-app presente nella copia locale.
- `supabase/functions/wearables/production-2026-12-10.ts`: codice esatto della funzione `wearables` in produzione al momento dello snapshot, estratto in sola lettura dal dashboard Supabase e aggiunto su questo ramo appena l'estrazione è completa. Se contiene valori segreti letterali, sono sostituiti con `<redacted>`; restano nomi di variabili e riferimenti a secret/env.
- Le altre funzioni presenti nella copia locale (`ai`, `notify`, `push`, `flows`, `gcal`, `account`, `greviews`, `exlib`) sono incluse nel ramo; quelle già identiche a `main` arrivano dalla base del ramo.

## SQL eseguiti il 2026-12-10

Già presenti in `main` o inclusi in questo snapshot:

- `supabase/recipes-media.sql`
- `supabase/prog-scope.sql` (versione corretta nella copia locale)
- `supabase/prog-import-coachplus.sql`
- `supabase/push.sql`
- `supabase/wearables.sql`
- `supabase/owner-guard.sql`
- `supabase/notifications.sql`
- `supabase/notifiche-catalogo.sql`
- `supabase/ai-byok.sql`
- `supabase/owner-billing-fix6.sql`
- `supabase/wearable-daily-coach-rls.sql`
- `supabase/wearable-daily-readiness.sql`
- `supabase/wearables-prod-sql-2026-12-10.sql` (allineamento schema wearable, colonne fasi/readiness/temp_dev, stati OAuth, completamento `wearable_connections`, nomi chiave Oura in `push_cfg` senza valori segreti)

## Note

- Gli asset binari già presenti e invariati in `main` restano nel ramo dalla base; lo snapshot aggiorna i file testuali cambiati nella copia locale.
- Nessun merge su `main`, nessun deploy Vercel, nessuna modifica Supabase sono stati eseguiti per creare questo ramo.
