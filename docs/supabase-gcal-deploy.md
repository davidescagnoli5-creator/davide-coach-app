# Deploy Google Calendar completo (Edge Function gcal + gcal2.sql)

La parte web è già live. Per attivare la modifica bidirezionale completa servono due passi su Supabase (una volta sola):

## 1. Deploy della Edge Function
Da un computer con la CLI Supabase:
```
supabase login
supabase functions deploy gcal --project-ref cprxonxsgbtfdvszyais --no-verify-jwt
```
(la funzione è in supabase/functions/gcal/index.ts; verify_jwt resta false come prima)

## 2. Schema
Nel SQL Editor di Supabase incolla ed esegui supabase/gcal2.sql (idempotente, si può rilanciare).
Oppure: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/gcal2.sql`

## Alternativa a un click (GitHub Actions)
Crea il file .github/workflows/supabase-gcal.yml con questo contenuto, aggiungi i segreti
SUPABASE_ACCESS_TOKEN e SUPABASE_DB_URL in Settings → Secrets → Actions, poi Actions → Run workflow:

```yaml
# Deploy manuale della Edge Function "gcal" + schema gcal2.sql.
# Una volta sola: GitHub → repo → Settings → Secrets and variables → Actions, aggiungi
#   SUPABASE_ACCESS_TOKEN  (Supabase → Account → Access Tokens)
#   SUPABASE_DB_URL        (Supabase → Project Settings → Database → Connection string URI, con password)
# Poi: Actions → "Supabase gcal" → Run workflow. Idempotente: si può rilanciare.
name: Supabase gcal
on:
  workflow_dispatch:
jobs:
  deploy:
    runs-on: ubuntu-latest
    env:
      SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
      PROJECT_REF: cprxonxsgbtfdvszyais
    steps:
      - uses: actions/checkout@v4
      - uses: supabase/setup-cli@v1
        with:
          version: latest
      - name: Deploy Edge Function gcal
        run: supabase functions deploy gcal --project-ref "$PROJECT_REF" --no-verify-jwt
      - name: Applica schema gcal2.sql
        env:
          SUPABASE_DB_URL: ${{ secrets.SUPABASE_DB_URL }}
        run: |
          if [ -n "$SUPABASE_DB_URL" ]; then
            psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/gcal2.sql
          else
            echo "SUPABASE_DB_URL non impostato: applica supabase/gcal2.sql dal SQL Editor di Supabase"
          fi
```

## Verifica
Nell'app, Agenda: il riquadro Google mostra "collegato"; nel calendario compaiono tutti i calendari
con i colori Google e il pulsante "↻ Google". Crea un evento di prova dall'app e controlla che
appaia in Google Calendar; modifica un evento su Google e ricarica l'app: deve cambiare anche lì.
