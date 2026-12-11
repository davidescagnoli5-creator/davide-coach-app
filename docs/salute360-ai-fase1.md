# Salute 360 AI · Fase 1 (fondamenta)

Stato all'11/12/2026. Tutto è su questo ramo: niente è applicato al database di produzione e niente è distribuito.

## Cosa c'è

`supabase/ai-core.sql` crea 18 tabelle `ai_*` nuove, le regole di accesso (RLS) e cinque funzioni. Non tocca le tabelle AI già in produzione (`ai_path_changes`, `ai_audit_log`, `ai_daily` e le altre). Si può applicare due volte senza errori. `supabase/ai-core-rollback.sql` toglie solo ciò che crea, ed è distruttivo: va usato solo su indicazione di Davide.

Le tabelle, per gruppo:

- metodo: `ai_knowledge_docs`, `ai_knowledge_chunks` (embedding bge-m3 a 1024 dimensioni), `ai_rules`, `ai_prompts`
- modelli e prezzi: `ai_model_prices`, `ai_model_routes` (tre livelli per sei compiti)
- cliente: `ai_client_memory`, `ai_client_events`
- registro: `ai_decisions` (ogni proposta dell'AI, con prima/dopo, fonti, dati mancanti, modello, chi ha deciso, annullabile), `ai_tool_calls`, `ai_usage`
- crediti: `ai_plans`, `ai_subscriptions`, `ai_credits`, `ai_credit_moves`
- automatico: `ai_auto_modes` (accetta solo `messaggio_mattino`)
- verifiche: `ai_evals`, `ai_eval_results`

`supabase/ai-core-seed-metodo.sql` carica i 5 documenti di `docs/metodo/` come metodo base condiviso, il prompt base v1 e i 24 casi di sicurezza. Tutto entra in bozza o spento: l'AI li usa solo dopo l'approvazione di Davide. Si rigenera con `node --experimental-strip-types tools/ai-core-test/build-seed.ts`.

`supabase/functions/coach-ai/` è la Edge Function nuova. Azioni: `stato`, `listino`, `kb_cerca`, `kb_indicizza`, `rispondi_domanda`, `decidi`. Le altre azioni previste (messaggio del mattino, analisi cliente, piani, periodizzazione, correzioni) arrivano nelle Fasi 2 e 3.

## Come lavora una domanda

1. Legge il contesto del cliente con i permessi di chi chiede.
2. Controlla il dolore con regole fisse, senza modello. Segnali d'allarme (perdita di forza, sintomi neurologici, trauma, gonfiore, dolore notturno o a riposo, intensità alta) danno una risposta fissa: stop ai carichi, visita medica o fisioterapica, avviso al professionista. Petto, respiro, svenimento, sintomi da ictus e sella anestetica aggiungono il 112. Nessun costo, nessuna diagnosi.
3. Cerca nei documenti approvati e nelle regole attive.
4. Sceglie il modello in base al livello (Essenziale Haiku 5.5, Avanzato Sonnet 5.5, Massimo Opus 5.5) con modelli di riserva. Se il professionista ha la sua chiave (BYOK) usa quella.
5. Controlla la risposta: ogni numero deve venire dai dati del cliente o da una formula dichiarata, niente diagnosi né farmaci. Se non passa riprova una volta, poi la blocca.
6. Registra decisione, chiamate e costo. Il cliente seguito non vede nulla finché il professionista non approva. Il cliente autonomo riceve la risposta subito.

Costo: costo reale del modello ×3 (ricarico modificabile per piano), scalato dal saldo prepagato. A saldo zero si ferma. Davide e i suoi clienti non pagano.

## Prove fatte

- 47 controlli su Postgres 16 locale con pgvector: isolamento tra professionisti, cliente che non vede proposte non approvate, crediti non modificabili dall'utente, migrazione ripetuta, ritorno indietro e riapplicazione.
- 49 test unitari: sicurezza dolore (24 casi), costi, router, controllo risposte, flusso completo con modello finto.
- 4 test di integrazione sul database locale con modello finto: cliente autonomo (costo 0,000525 $, addebito 0,0016 $), proposta approvata dal professionista, allarme senza costo, crediti insufficienti senza scritture.
- `deno check` della Edge Function senza errori.
- Seed applicato due volte: 5 documenti, 1 prompt, 24 casi.

Non provato: chiamate ai modelli veri (nel container non ci sono chiavi) e distribuzione su Supabase.

Comandi: `bash tools/ai-core-test/run.sh` (serve Postgres con pgvector), `node --test --experimental-strip-types tools/coach-ai-test/*.test.ts`.

## Decisioni aperte per Davide

1. Rivedere e approvare i 5 documenti del metodo. In `fasi-percorso` mancano le descrizioni delle fasi e l'elenco dei 25 moduli.
2. Prezzi dei piani (`ai_plans.monthly_eur` è vuoto finché non decide) e crediti inclusi.
3. Sistema di pagamento delle ricariche (Stripe o altro): oggi solo l'amministratore può aggiungere crediti.
4. Ok ad applicare `ai-core.sql` e il seed in produzione, e a distribuire `coach-ai` con le chiavi dei modelli come segreti Supabase (`ANTHROPIC_API_KEY`, `CF_ACCOUNT_ID`, `CF_AI_TOKEN`; Gemini solo con `GEMINI_PAID=1`).
