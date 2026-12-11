# AI di coaching · Fasi 2-4 e attivazione

Stato all'11/12/2026 sera. Il nome commerciale non è ancora scelto: nel codice resta "AI di coaching" e l'assistente si chiama Dave (rinominabile). Livelli approvati da Davide: Nova (Essenziale), Pulsar (Avanzato), Quasar (Massimo).

## Cosa è in produzione (con l'ok di Davide dell'11/12)

- Database: le 18 tabelle `ai_*`, le regole di accesso e le funzioni di `ai-core.sql` (migrazioni `s360_ai_core_1..4`), 8 prezzi, 19 percorsi modello, 7 documenti del metodo in bozza, prompt base v1 spento. Solo aggiunte, nessuna tabella esistente toccata.
- Edge Function `coach-ai` (verify_jwt attivo), versione 2. È un unico file `index.js`, generato con esbuild da `supabase/functions/coach-ai/index.ts`:

      esbuild supabase/functions/coach-ai/index.ts --bundle --format=esm --platform=neutral --external:'npm:*' --target=es2022 --minify-whitespace --minify-syntax

- L'app pubblicata NON cambia: la tab "AI coaching" (`web/coachai.js`) è solo su questo ramo.

## Modelli

Nei segreti Supabase non ci sono chiavi Anthropic né Cloudflare. Per questo ogni livello ha come ultima riserva il fornitore `app`: chiama `/api/coach` dell'app su Vercel (Gemma via Cloudflare, la stessa AI dell'assistente) con la chiave condivisa `flows_ai_key` di `push_cfg`. Il proxy taglia la risposta a 1000 token, quindi su questo percorso l'AI riceve l'istruzione di stare sotto le 450 parole. Con `ANTHROPIC_API_KEY` nei segreti si attivano Haiku, Sonnet e Opus. Senza embedding Cloudflare la ricerca nel metodo usa la ricerca testuale (`ai_kb_text_search`).

## Fase 2: analisi del cliente

Azione `compito` con `compito: analizza_cliente`. Legge peso, progressi, dispositivi (14 giorni), allenamenti, diario (7 giorni, sommato per giorno), questionari, profilo circadiano, piani attivi. Produce: stato dei 5 universi con i dati, l'universo che cede per primo e perché, binario SAO solo se i dati lo permettono, al massimo 3 passi con l'effetto sugli altri universi, dati mancanti con la sezione dell'app dove inserirli.

Prova con il modello vero (11/12, Gemma tramite l'app, dati di prova senza nomi): la prima versione arrivava troncata a 1000 token. Dopo il limite di 450 parole la risposta è completa e supera tutti i controlli (numeri con fonte o formula, nessuna diagnosi): stato "proposta".

## Fase 3: compiti e coda di approvazione

Compiti: `analizza_cliente`, `messaggio_mattino`, `genera_piano`, `aggiorna_periodizzazione`, `proponi_correzione`. Ognuno passa da: controllo dolore sui testi del cliente, ricerca nel metodo, modello, validazione (un secondo tentativo), registro di costo e decisione.

Stati: `proposta` → `approvata` (azione `decidi`) → `applicata` (azione `applica`) → `annullata` (azione `annulla`). `bloccata` se la risposta non passa i controlli. `automatica` solo per il messaggio del mattino, solo se il professionista l'ha attivato per quel cliente e solo senza dolori o segnali.

Applicare un'analisi la salva nella memoria del cliente (`ai_client_memory.profile.analisi`) e conserva la versione precedente; annullare la ripristina. Bozze di piano e periodizzazione non modificano mai i piani: il professionista le riporta a mano.

## Fase 4: nell'app (solo sul ramo)

`web/coachai.js` aggiunge la tab "AI coaching" nella scheda cliente del professionista: credito o uso gratuito, scelta del livello, i 5 compiti, l'interruttore del messaggio del mattino automatico per quel cliente, la lista delle proposte con Approva, Scarta, Applica, Annulla. Prova: `node tools/screens/coachai.js` (Supabase finto, 1440 e 390 px).

Da fare: la vista del cliente (risposte e messaggio del mattino approvati), la coda unica di tutte le proposte nella dashboard, la ricarica crediti (manca il sistema di pagamento), l'invio programmato del messaggio del mattino.

## Cosa manca da parte di Davide

- Scegliere il nome.
- Approvare i 7 documenti del metodo (fino ad allora l'AI usa solo il prompt base, che contiene già tono e pilastri). Mancano le descrizioni delle fasi e i 25 moduli (il database Notion "Matrice 25 moduli" risulta vuoto).
- Chiarire cosa sono i "5 step".
- Prezzi dei piani e sistema di pagamento delle ricariche.
- Chiave `ANTHROPIC_API_KEY` (e `CF_*` per gli embedding) nei segreti Supabase per i modelli principali.
- Ok alla pubblicazione della tab "AI coaching", dopo il confronto con la versione online.
