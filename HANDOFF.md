# HANDOFF: presa in carico di Meridian, Quasar e Orbita

Stai prendendo in carico lo sviluppo di tre prodotti di Davide, coach di nutrizione e allenamento italiano. Tutti e tre sono in questo repository (`davidescagnoli5-creator/davide-coach-app`): Meridian, l'app di coaching (`web/`); Quasar, l'AI di coaching a voce (`quasar/`); Orbita, l'audit giornaliero dell'azienda (`orbita/`). Sono tre prodotti con deploy separati. Davide non è uno sviluppatore: scrive in italiano, vuole risultati verificati e nessun passaggio tecnico a suo carico. Tutto il testo dell'interfaccia, i commit e i messaggi a lui sono in italiano.

Stato al 20/12/2026, `main` = `45df6f0` (Merge PR #389), build web `20261220r247qa`, app Android build 19.

## 1. Panoramica e stack tecnologico

### Meridian (cartella `web/`, nome tecnico storico "app-salute" / "Davide Coach")
App per coach e clienti che sostituisce Coach Plus (DVTech): clienti, piani di allenamento (programmi, mesocicli, microcicli, sedute, progressioni), piani alimentari e di integrazione, ricettario, diario pasti, check-in e questionari, chat stile WhatsApp con vocali, community con spazi riservati, gamification, mappa strategica del cliente (timeline 3D), calendario bidirezionale col Google Calendar del cliente, wearable, notifiche push, assistente AI "Dave" in ogni sezione. Due ruoli: professionista (pro, con `is_owner` per i titolari) e cliente. Pensata per Davide e poi per altri coach (SaaS): i dati e le personalizzazioni del profilo di Davide non vanno mai copiati negli altri profili.

- Frontend: HTML + JavaScript vanilla, nessun framework e nessun bundler. `web/index.html` carica decine di script globali (`web/*.js`), ognuno espone un oggetto globale (`COACHAPP`, `XFORMS`, `ASSIST`, ecc.). PWA con service worker (`web/sw.js`). Icone in `web/icons.js`. Three.js per mappa 3D e avatar.
- Build: `web/stamp-versions.mjs` (buildCommand Vercel) minifica solo spazi e sintassi, mai i nomi, e aggiunge `?v=<impronta contenuto>` a ogni file locale nelle pagine HTML. I file con `?v=` sono serviti `immutable` (vedi `web/vercel.json`).
- API serverless: `web/api/*.mjs` su Vercel (Node 22, regione `fra1`). Moduli interni con prefisso `_` (`_ai.mjs`, `_assist.mjs`, `_live.mjs`, `_quasar.mjs`, `_science.mjs`, `_byok.mjs`, `_safety.mjs`, `_dsmeal.mjs`, `_plan.mjs` in PR aperta). Dipendenze: `ai` (Vercel AI SDK), `@gradio/client`, `esbuild` (dev).
- Database e auth: Supabase progetto `davide-coach` (ref `cprxonxsgbtfdvszyais`, UE). Auth email/password di Supabase, RLS su tutte le tabelle, molta logica in RPC SQL. Storage bucket (`voice`, `sfondi`, foto, video esercizi).
- Edge Functions Supabase (Deno) in `supabase/functions/`: `account`, `ai` (BYOK e router modelli), `cpfiles` (import Coach Plus), `dayreport`, `exlib`, `flows` (automazioni), `gcal`, `greviews`, `mapauto`, `mcp` (Meridian come connettore MCP per Claude, OAuth), `notify`, `push`, `viewas`, `wearables`.
- AI: Cloudflare Workers AI (Gemma per testo, Whisper large v3 turbo per voce, llama-4-scout per immagini), OpenRouter (crediti di Davide, attualmente finiti: vedi bug noti), Vercel AI Gateway (free tier del team), Gemini per immagini/avatar. PubMed ed Europe PMC per le citazioni scientifiche (`_science.mjs`).
- Integrazioni: Oura, Whoop, Withings, Garmin (PKCE + webhook), Google Health/Calendar, Health Connect e Apple Salute tramite l'app mobile, Notion (import), Google Places/Business Profile (recensioni), Web Push VAPID + Firebase per Android, Telegram/WhatsApp/email per avvisi.
- App mobile: `mobile/` è Expo (React Native) con `react-native-webview` che apre l'app web e le passa dati di Health Connect / HealthKit, calendario, notifiche, dettatura. L'APK si costruisce in GitHub Actions (`.github/workflows/android.yml`) e finisce nella release `android`. Store iOS/Android: obiettivo a fine sviluppo, non ancora fatto.
- Deploy: Vercel, team `davidescagnoli5-creator` (`team_zc7k3HyBJ35lP2WRiNJBZBhb`), progetto `app-salute-davide` (`prj_p3QBNLpYSVZiNtbzGarHJ3i7pgt5`), produzione https://app-salute-davide.vercel.app, deploy da `main` con root `web/`. Piano Hobby: massimo 12 funzioni serverless, ce ne sono già 13 file non `_` in `web/api` (uno è config): non aggiungere funzioni nuove, aggiungi rami dentro `coach.mjs` (es. `?live=1`, `?ping=...`) o moduli `_*.mjs`.

### Quasar (cartella `quasar/`)
AI di coaching "a 5 universi" (Corporeo, Nutrizionale, Identitario, Sistemico, Ambientale; metodo DS Multiverse di Davide) con chat e conversazione a voce dal vivo. Livelli commerciali Nova/Pulsar/Quasar (in DB anche `magnetar`) attivabili dentro Meridian (`web/quasar.js`, RPC `quasar_status/quasar_request/quasar_activate` su `user_addons`).
- Frontend PWA statica: `quasar/index.html`, `app.js`, `voice.js` (getUserMedia con AEC, VAD a ScriptProcessor, barge-in, TTS frase per frase, pannello voci in localStorage `quasar-voce`), `copymsg.js`, `style.css`. `quasar/sw.js` è volutamente vuoto.
- API: `quasar/api/coach.mjs`, `foto.mjs`, `_lib.mjs` (verifica token Supabase e `is_owner`). Voce dal vivo: POST `https://app-salute-davide.vercel.app/api/coach?live=1` → `web/api/_live.mjs` (WAV 16 kHz → Whisper → Gemma in streaming SSE con eventi `heard/switch/coach/redo/risk/d/end/err`). Accesso: titolare o ruolo pro. Correzioni del titolare in `ai_evals` (category `feedback`), degli altri pro in `quasar_rules`.
- Usa lo stesso Supabase di Meridian. Deploy: Vercel progetto `quasar-ai` (`prj_jxyw28T51lV6QlSy9fa8tkAtFxHj`), rootDirectory `quasar`, https://quasar-ai-chi.vercel.app. Con r247 (PR #389) Quasar è su `main` come app autonoma; prima veniva pubblicato da rami `claude/project-thread-*-quasar`. Controlla su Vercel da quale ramo parte la produzione prima di pubblicare.
- Esiste anche la Edge Function `coach-ai` (v3, azioni `prova_scenari/prova`, ponte DB `quasar_ai_start/result` via pg_net) dalla PR #110, mai unita: il codice è sul ramo `claude/project-thread-kposdg`, non su `main`.

### Orbita (cartella `orbita/`)
"Satellite" che fa audit e report giornaliero dell'azienda di coaching di Davide (vendite, setting, rinnovi, social), da rendere multi-azienda e vendibile.
- Sorgente: `orbita/` (aggiunta al repository il 20/12, prima esisteva solo fuori da git, quindi non ha storia precedente): `index.html` statico, `drone.js` (vista 2D), `fly3d.js` (three 0.160 via importmap da jsdelivr, bloom), `presidio.js` (tab Classifica e Canali), `api/yt.js` (funzione Vercel che legge canale YouTube + RSS), `sw.js`, `manifest.webmanifest`, `engine/audit.py` (JSON metriche → SQL di audit, classifica urgenze), `engine/audit_v1.py`, `engine/mock-dashboard.json` (dati per i test locali), `schema.sql` (schema del DB estratto dalla produzione), `README.md`. Le metriche reali e la chiave d'accesso dell'azienda di Davide restano fuori dal repository e non vanno mai aggiunte.
- Database: Supabase separato `orbita` (ref `rmlwgkcnaypvxyeolmkx`, eu-central-1). Tabelle `companies, sources, snapshots, audits, daily_reports, action_status, channels`, RLS senza policy: accesso solo via RPC (`orbita_dashboard(p_key)`, `orbita_toggle_action`, `orbita_new_company`, `orbita_code_login`, `orbita_my_code`, `orbita_save_channel`). Niente login: link privato `?k=<access_key>` o codice breve a 8 caratteri.
- Deploy: Vercel progetto `prj_4CXhR6kMHppvv1a5XoumLnCMFiaa`, https://orbita-satellite.vercel.app, pubblicato con deploy a file (non da git). Report quotidiano generato da un task pianificato Claude alle 7:35 ora di Roma (lunedì audit completo) che legge Squad CRM, Google Calendar e i canali.
- Orbita non ha ancora test automatici né deploy da git: il progetto Vercel va collegato al repository con Root Directory `orbita` (vedi Prossimi passi).

## 2. Architettura e mappa dei file chiave

```
web/                  Meridian (root del deploy Vercel)
  index.html          entry point unico (541 righe): shell, menu, ordine di caricamento degli script
  app.js              router a hash (#sezione?param), viste cliente
  coachpro.js         menu e sezioni del professionista, gruppi del menu per ruolo
  supabase.js         client Supabase (bundle)
  perf.js             cache istantanea: copie salvate delle pagine (.dcSnap), gate delle richieste, token nelle REST
  pagetop.js          riga unica in alto (sposta barre sorelle; zone escluse con [data-pt-keep], .tr-ex, .tr-tiles)
  account.js/accpop.js/mobtop.js   accesso, Esci, barre in alto su telefono
  train.js/cycles.js/microcp.js/exswap.js/exlib.js/exvid.js   allenamento, programmi, libreria esercizi
  plans.js/pstate.js/plancat.js/planmsg.js/pname.js           piani, Bozze/Approvati, categorie, invio
  diary.js/mealtrack.js/addmeal.js/shop.js/ricettario/        alimentazione
  chat.js/fchat.js/cnlink.js/copymsg.js/msglink.js            messaggi, chat flottanti
  community.js/gami.js           community e gamification
  extra.js/forms2.js/checkin.js  questionari, check-in, screening
  assist.js/coachgen.js          Dave (assistente AI) e generazione piani
  notif.js/notiflink.js/push.js/signals.js   notifiche e segnali
  back.js/backnav.js             tasto indietro (telefono e in alto a sinistra)
  globalhist.js                  Annulla/Ripeti generale del pro
  mapai.js/mapviews.js/mapzoom.js/mapsync.js      mappa strategica
  devices.js/wearadmin.js/bilancia.js             wearable e bilance
  quasar.js                      sezione Quasar dentro Meridian
  sw.js                          service worker, costante BUILD
  app-version.json               versione web + link APK Android
  stamp-versions.mjs             build Vercel
  vercel.json                    rewrite (MCP, OAuth, /c/:slug vetrina, /trova), header cache, maxDuration
  api/                           funzioni Vercel (coach.mjs è il punto d'ingresso AI, wear.js wearable OAuth)
quasar/               app Quasar (root del progetto Vercel quasar-ai)
orbita/               app Orbita (index.html, drone.js, fly3d.js, presidio.js, api/yt.js, engine/audit.py, schema.sql)
supabase/             file .sql (schema, step NN, fix) e functions/ (Edge Functions Deno)
mobile/               app Expo che incapsula la web app
tools/
  guard.sh            protezioni: guard-static.mjs + test browser in tools/screens/
  guard-static.mjs    controlli statici sul codice delle funzioni protette
  guard-tests.txt     elenco dei test protetti (81 righe)
  screens/            test Playwright con Supabase finto (mock.js, DELAY=ms per rete lenta), screenshot in out/
  test-*.mjs          test di logica e integrazione storici
  coachplus/ ...      strumenti di import da Coach Plus
docs/FUNZIONI-PROTETTE.md   elenco delle funzioni che non si possono togliere, con file e test
.github/workflows/    guard.yml (check obbligatorio "Protezioni Meridian"), android.yml, android-avvio.yml, shortcut-sign.yml
```

Flusso dei dati: il browser parla direttamente con Supabase (REST/RPC/Realtime/Storage) usando la chiave publishable e il JWT dell'utente, protetto da RLS. Le operazioni con segreti (AI, wearable OAuth, push, Google, MCP) passano da `web/api/*` su Vercel o dalle Edge Functions, che usano la service role lato server. Le automazioni pianificate girano con pg_cron sul DB (cron sfalsati per non saturare il Disk IO) e chiamano Edge Functions (`notify`, `mapauto`, `dayreport`, `push`). L'app Android carica la web app in una WebView e inietta i dati salute.

Logiche critiche: Dave = `web/assist.js` (client) + `web/api/_assist.mjs` (azioni: generate, send_plan, map_extend...) + Edge `ai` (scelta modello, BYOK); voce dal vivo = `web/api/_live.mjs`; citazioni scientifiche = `web/api/_science.mjs`; sicurezza contenuti salute = `web/api/_safety.mjs` (copia esbuild di `safety.ts`); cache e velocità = `web/perf.js` + `web/sw.js`; permessi = RLS e RPC in `supabase/*.sql`.

## 3. Regole, convenzioni e vincoli

Regole rigide (da `CLAUDE.md`, `AGENTS.md`, `docs/FUNZIONI-PROTETTE.md` e da Davide):
1. Prima di unire su `main` o pubblicare su Vercel esegui `bash tools/guard.sh`. Se fallisce non unisci e non pubblichi. Il check "Protezioni Meridian" è obbligatorio su `main` (branch protection attiva).
2. Non togliere, nascondere o spostare funzioni esistenti. Le novità si aggiungono. Se un test protetto fallisce correggi il codice, non il test. Un test si cambia solo se Davide ha chiesto esplicitamente di cambiare quella funzione, e nel commit scrivi dove l'ha chiesto.
3. Ogni funzione nuova chiesta da Davide ha un test in `tools/screens/`, una riga in `tools/guard-tests.txt` e una riga in `docs/FUNZIONI-PROTETTE.md`.
4. A ogni pubblicazione alza la build in due posti: `web/sw.js` (`const BUILD = 'AAAAMMGGrNNNxx'`) e `web/app-version.json` (campo `web`). Formato: data + `r` + numero progressivo + due lettere che richiamano la modifica (es. `20261220r247qa`). Prima di pubblicare fai fetch e merge di `main` e usa un numero sopra l'ultimo presente: più agenti lavorano in parallelo.
5. Mai eseguire SQL che modifica o cancella dati senza il sì esplicito di Davide. Le migrazioni nuove vanno in `supabase/<nome>.sql` (o `supabase-stepNN-*.sql`). Se una migrazione contiene DROP o DELETE, preparala come file da far eseguire a Davide nell'SQL Editor (https://supabase.com/dashboard/project/cprxonxsgbtfdvszyais/sql/new) e poi verifica tu il risultato con una SELECT. Non chiedergli passaggi tecnici del tipo "guarda l'ultima riga".
6. Non eseguire `supabase/omino-video.sql`: sostituirebbe i link video reali degli esercizi.
7. Segreti solo nelle variabili d'ambiente di Vercel e nei secret di Supabase, mai nel repository. La chiave publishable/anon nei file client è prevista.
8. Dati privati: nessun dato reale dei clienti (nomi, misure, chat) in test, screenshot, commit o file pubblici. I test usano `tools/screens/mock.js` con dati finti.
9. Profilo di Davide separato dai coach futuri: categorie, clienti, import Coach Plus, riscaldamenti e modelli di Davide (`_dsmeal`, template 59-64) restano suoi.
10. Bozze: il cliente non vede mai bozze (`pstate.js`, tabella `plan_drafts`). Dave non invia nulla al cliente se non richiesto esplicitamente.
11. Dave non chiede mai dati o chiavi all'utente e usa solo esercizi con video (`exvid.js`).
12. Script che spostano o cancellano elementi del DOM in modo generico (come `pagetop.js`) devono escludere le zone elencate in `docs/FUNZIONI-PROTETTE.md`.

Convenzioni di codice:
- JavaScript vanilla ES2020+, un file per funzione d'interfaccia, oggetti globali MAIUSCOLI, niente dipendenze npm nel client (librerie in `web/vendor/`). Nomi file corti in minuscolo (`holdmic.js`, `outclose.js`). Funzioni di comportamento trasversale come regole generali agganciate a attributi (`data-lp`, `data-noelcolor`, `data-pt-keep`, `data-mi` solo sulle spiegazioni parametro).
- Testi dell'interfaccia in italiano, virgolette «» nei messaggi, niente gergo tecnico per l'utente.
- Leggibilità obbligatoria su telefono 390 px, tablet e PC 1440 px (regole r100, controllo `tools/screens/audit.js`); rispetta `--sab` (safe area Android) senza contarla due volte.
- Commit in italiano con il numero di build: `r247: descrizione breve`. Merge con `Merge PR #N: ...`. Rami: `claude/project-thread-*` (Claude), `muse/*`, `fix-rNNN`/`feat-rNNN` (altri agenti).
- Palette: blu cristallo `#1572E8`, bianco, ghiaccio `#E7F1FD`, nero `#0B0D12` per gli accenti.
- Scelte già deliberate da rispettare: AI gratuita o a costo minimo dove possibile (Gemma su Cloudflare, Whisper CF); accesso con "account AI" = OpenRouter; Clone 3D con Gemini a pagamento solo dove già previsto; nessun login con password per social o servizi terzi (si usano export CSV/XLSX o API ufficiali); voce Quasar per tutti i professionisti, non solo per Davide; novità grafiche introdotte da Muse il 18/12 da tenere (barra superiore e menu ☰ del pro su telefono, barra laterale desktop col solo nome, riga unica in alto, cache istantanea).

## 4. Stato attuale del progetto

### Completato e in produzione (Meridian)
Clienti con gruppi, colonne, avatar e chat accanto ai nomi; scheda cliente con dispositivi, questionari, storico pesi con grafico, «Vedi come il cliente» in sola lettura; editor programmi con periodizzazione (micro/meso/macrocicli), + Seduta, Copia microciclo, sostituzione esercizio solo in alcuni microcicli, riscaldamenti automatici, vista completa del programma, Bozze/Approvati, Annulla/Ripeti; piani alimentari con alimenti CREA, ricette, varianti, scelta pasto salvata nel Diario, lista spesa; integrazione per marca; questionari evoluti e check-in settimanale; screening profilo alimentare e circadiano con esito AI; chat stile WhatsApp con vocali, foto, Copia, chat flottanti; community multiple, spazi riservati, media nei post; gamification a 50 livelli; mappa strategica con aggiornamento automatico lato server; calendario del cliente nei due sensi; notifiche push web e Android con link all'elemento preciso, segnali, mini notifiche; wearable Oura/Whoop/Withings/Garmin, bilance via Health Connect/Salute; Dave in ogni sezione con vocali e allegati; connettore MCP per Claude; GDPR (consensi, export, cancellazione); apertura istantanea (cache file con impronta, riapertura ~0,3 s); messaggio del mattino; citazioni scientifiche validate (PubMed/Europe PMC). Ultimi merge del 20/12: r237-r247 (barra cliente semplice, pulsanti Diario, note esercizio con Invio, calendario bidirezionale e condivisione su Android, Quasar answer-first, citazioni canoniche).

### Completato (Quasar)
Chat con Gemma, correzioni di Davide che entrano subito nel prompt, foto pasti (llama-4-scout), voce dal vivo Whisper + Gemma in streaming con voci regolabili, modalità Cliente/Coach, sezione Quasar in Meridian con attivazione dei livelli. Ultimo lavoro: r244-r247 risposta "answer-first" e app autonoma su `main`.

### Completato (Orbita)
PWA installabile, dashboard con drone 2D e volo 3D, classifica urgenze, tab Canali con YouTube automatico e import export social, audit con salute azienda e punto debole, report quotidiano pianificato.

### Lavori in corso (PR aperte su GitHub, nessuna modifica locale non committata)
- #385 `claude/project-thread-8l5xw0`: Dave più intelligente (`web/api/_plan.mjs` intent/planText/enforce, macrociclo a blocchi in Bozze, avviso «✅ Pronto», `noFree` nel BYOK, Edge `ai` con `no_free` e limite 80.000 caratteri). La Edge Function `ai` aggiornata NON è ancora pubblicata su Supabase. Banco di prova: `GET /api/coach?ping=assistbench&model=<id>&only=a,b&raw=1`.
- #386 `claude/project-thread-k2oyjx`: volume e lavoro per gruppo muscolare nel builder programmi (`volume.js`, r246vl).
- #387 `claude/project-thread-87qtfy`: Schema motorio da elenco, % muscoli per esercizio (step 70, backup `exercises_backup_20261220`), riduzione video oltre 50 MB (`vidshrink.js`).
- #348 scheda cliente r215, #259 e #260 (richieste di un cliente: aggiungi pasto nel Piano, Mostra password, togli alimento, Mangiato oggi, microfono app Android), #205 policy vocali, #157 connettore MCP riassunto, #178 avviso PWA Salute: da verificare se ancora utili o già assorbite da `main`.
- #110 `claude/project-thread-kposdg`: fondamenta "Salute 360 AI" (18 tabelle `ai_*` già in produzione, Edge `coach-ai`, tab "AI coaching" in `web/coachai.js`, presente solo su quel ramo e mai pubblicata).
- Molte PR vecchie di altri agenti (muse/r202-r209, fix-r187, r221/r222, r225/r226, r240-r243 citazioni/answer-first duplicate): in gran parte superate dai merge r244-r247. Non unirle senza confronto con `main` e senza `guard.sh`.

### Bug noti, workaround e debito tecnico
- Crediti OpenRouter di Davide finiti: la Edge `ai` ripiegava su un modello gratuito casuale dichiarando un altro nome. La PR #385 lo blocca (`noFree`). Il team Vercel AI Gateway è su free tier: Claude, DeepSeek ecc. rispondono "Free tier users do not have access". Gemma su Gateway ha un limite di 5 richieste al minuto.
- Il merge su `main` a volte non avvia il deploy Vercel: controlla che il deploy di produzione corrisponda all'ultimo commit e, se serve, rilancialo (esiste `tools/deploy-vercel.py` per il deploy via connettore).
- Disk IO di Supabase al limite (avviso 16/12): `work_mem` 8/16 MB, indici aggiunti, cron sfalsati. Evita query pesanti nei cron e letture ripetute dal client (`perf.js` ha un gate di richieste).
- Test protetti che si erano rotti dopo i merge di Muse del 17-18/12 e da ricontrollare su `main` attuale: `chattools`, `fchat`, `elcolor-modo`, `elcolor-blocco`, `bell`, `exswap`, `progview`, `invio`, `outclose-dirty`. Se compaiono in `guard-tests.txt` devono passare.
- «Accedi» muto nell'app Android: causa trovata in `sb.auth.getSession` che resta appeso; workaround race di 5 s in `account.js`/`chat.js`. Se ricapita, chiedi a Davide uno screenshot dopo il tocco.
- Collisione di classi CSS già capitata (`.pvO` varianti pasto con privacy, `data-mi` sui pasti): controlla i nomi prima di introdurne di nuovi.
- Ridisegni ritardati che svuotano pannelli (report fine sessione, Segnali in loop su PC, pagina Notifiche che sale e scende): ogni ridisegno periodico deve controllare se il contenuto è cambiato.
- Quasar: Whisper su voce reale e flusso col login non sono mai stati provati da test automatici; `quasar/sw.js` vuoto; gli unici pro reali oggi sono gli account titolari; la funzione `coach-ai` resta v3 fuori da `main`.
- Orbita: niente test in CI e deploy finora a file, non da git; il task pianificato a volte risulta "succeeded" senza aver scritto la riga del giorno in `daily_reports` (va rifatto); `/api/yt` a volte non restituisce gli short o la ripartizione per giorno della settimana (unire con la riga precedente); mai pubblicare un `index.html` segnaposto in produzione (è successo due volte).
- Debito: centinaia di script globali senza moduli, nessun type check né lint, molti `test-*.mjs` storici nella root non più nel guard, file SQL numerati a mano in `supabase/` senza tabella delle migrazioni applicate (verifica in DB prima di dare per applicato uno step), clone git del container può essere parziale.

## 5. Comandi e ambiente

Requisiti: Node 22, Playwright 1.x con Chromium, Python 3 (solo per alcuni strumenti), Deno (solo per Edge Functions), Supabase CLI opzionale.

```bash
# Avvio locale di Meridian (statico, le API puntano a Supabase di produzione: usa account di prova)
cd web && npx serve -l 3000 .        # oppure: python3 -m http.server 3000
# Con le API Vercel in locale
cd web && npx vercel dev

# Build come su Vercel (impronte ?v= e minificazione leggera)
cd web && node stamp-versions.mjs

# Protezioni (obbligatorie prima di merge e pubblicazione)
bash tools/guard.sh
GUARD_TESTS="autovideo esci" bash tools/guard.sh   # solo alcuni test
GUARD_JOBS=2 bash tools/guard.sh                    # meno test in parallelo
node tools/guard-static.mjs                         # solo controlli statici
# In CI Playwright è installato in /tmp/pw e passato con NODE_PATH=/tmp/pw/node_modules

# Screenshot e sovrapposizioni con Supabase finto
node tools/screens/all.js pro 1440 tag
node tools/screens/all.js client 390 tag oggi,mappa
DARK=1 node tools/screens/all.js pro 1440 dk
DELAY=800 node tools/screens/<test>.js              # rete lenta
node tools/test-live.mjs                            # voce dal vivo

# App mobile
cd mobile && npm ci && npx expo start
cd mobile && npx expo prebuild -p android --no-install && cd android && ./gradlew assembleRelease

# Quasar in locale
cd quasar && npx serve -l 3001 .

# Orbita in locale e motore audit
npx serve -l 3002 orbita
python3 orbita/engine/audit.py <metriche.json> > /tmp/out.sql   # genera SQL, non eseguirlo in produzione senza il sì di Davide
```

Non esiste un comando di lint o di type check nel progetto. Il controllo di qualità è `tools/guard.sh`.

Variabili d'ambiente (solo nomi; i valori sono in Vercel e nei secret di Supabase, non chiederli e non scriverli mai nel repository):
- Supabase: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- AI: `CF_AI_TOKEN`, `CF_ACCOUNT_ID`, `CF_MODEL`, `CF_LIVE_MODEL`, `CF_VISION`, `CF_CLONE_MODEL`, `FLOWS_AI_KEY`, `AI_GATEWAY_API_KEY`, `VERCEL_OIDC_TOKEN`, `GEMINI_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `GOOGLE_API_KEY`, `GEMINI_VIDEO_MODEL`, `GEMINI_PAID`, `OPENROUTER_IMAGE_MODEL`, `OPENROUTER_VIDEO_MODEL`, `QUASAR_VISION`, `HF_TOKEN`, `AVATAR_SPACES`, `AVATAR_NORM_SPACES`, `APP_AI_MODEL` (opzionale, PR #385)
- Letteratura scientifica: `NCBI_API_KEY`, `SCIENCE_CONTACT_EMAIL`
- Wearable e Google: `WEAR_ENC_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_HEALTH_CLIENT_ID`, `GOOGLE_HEALTH_CLIENT_SECRET`, `GOOGLE_OAUTH_TOKEN`, più client ID/secret di Oura, Whoop, Withings, Garmin (vedi `web/api/wear.js` e `docs/wearables-oauth.md`)
- Push: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- Recensioni e luoghi: `PLACES_KEY`, `PLACES_API`, `GBP_V4_API`, `GBP_INFO_API`, `GBP_ACC_API`, `GREVIEWS_FN_URL`
- Altro: `NOTION_TOKEN`, `SESSION_SECRET`, `MCP_PUBLIC_BASE`
- Alcune chiavi (es. `flows_ai_key`, chiavi push) stanno nella tabella `push_cfg` del DB e non nelle env: non leggerle né spostarle.

## 6. Prossimi passi operativi

1. Ricostruisci il contesto: leggi `CLAUDE.md`, `docs/FUNZIONI-PROTETTE.md`, `tools/guard-tests.txt`, `web/index.html` e i file citati nella sezione 2; esegui `bash tools/guard.sh` su `main` e annota quali test passano.
2. Porta a termine le PR #385 (Dave intelligente), #386 (volume per gruppo muscolare) e #387 (Schema motorio e % muscoli): aggiorna ciascuna su `main`, rialza la build sopra `r247`, fai passare `guard.sh`, poi chiedi a Davide il via per unire e pubblicare. Per #385 serve anche la pubblicazione della Edge Function `ai` su Supabase, sempre con il suo sì.
3. Ricontrolla i test protetti indicati nei bug noti e correggi il codice dove falliscono.
4. Verifica che la produzione Vercel di Meridian e di Quasar corrisponda a `main` dopo ogni merge.
5. Fai pulizia delle PR obsolete: proponi a Davide un elenco di quelle da chiudere perché superate (non chiuderle da solo).
6. Aperti da chiedere a Davide: nomi dei clienti con reverse diet, approvazione dei documenti del metodo DS Multiverse e dei prezzi dei livelli Quasar, sistema di pagamento delle ricariche crediti AI, ricarica dei crediti OpenRouter o credito Vercel AI Gateway per modelli migliori di Gemma.
7. Orbita: aggiungi un test Playwright con `orbita/engine/mock-dashboard.json`; proponi a Davide di collegare il progetto Vercel di Orbita a questo repository (Root Directory `orbita`) così si pubblica da `main` come le altre due; controlla che ogni mattina il report del giorno sia stato scritto in `daily_reports`.

## 7. Creare i piani dei clienti (allenamento, alimentazione, integrazione)

Leggi questa sezione prima di scrivere qualsiasi piano nel database. Nasce dalla revisione del 24/12/2026 di un percorso di oltre un anno generato da un agente: l'impostazione delle fasi era giusta, il dettaglio settimanale quasi del tutto assente. Il metodo completo di Davide è nel campo `profiles.ai.progr` del suo profilo pro: leggilo per intero.

### Prima di scrivere

1. Leggi lo storico del cliente: schede e piani dell'ultimo anno, carichi e reps svolti, peso, note sugli esercizi, questionari, infortuni, orari, esercizi sgraditi.
2. Confronta le nuove fasi con quello che ha già fatto: volume, frequenza, kcal di partenza. La kcal iniziale di una fase riparte da quella finale della fase precedente.
3. Controlla se esiste già una bozza per lo stesso periodo. Se c'è, completala. Non crearne una seconda.

### Allenamento (`workouts`)

- Bozza: `archived` true e `cycle.st` "draft". Un inserimento con `archived` false manda una notifica al cliente.
- `items[].weeks` ha tanti elementi quante sono le settimane della scheda (`weeks`). Le settimane non possono essere tutte uguali: serie, reps, RIR e indicazione del carico cambiano in base alla fase.
- Settimane scritte a mano: ogni elemento ha `man: true` e l'esercizio ha `prog: null`, altrimenti l'editor le ricalcola dalla progressione. Lo scarico ha `deload: true`.
- Schemi usati da Davide: onde 12-10-8, accumulo di serie e reps, intensificazione con reps in calo, realizzazione con test, densità con recuperi più corti. Nei blocchi lunghi l'ultima settimana è di scarico.
- Intensità in RIR, una cifra per serie ("RIR 2-1-1"), mai in RPE. Carico rispetto a una settimana precisa ("+ della S precedente", "+ della S1").
- Il RIR va nella nota della settimana. Se lo scrivi anche in `items[].rir` il cliente lo legge due volte.
- Recuperi: 90, 120-150 o 180 s per i multiarticolari, 60 s per gli isolamenti, 0 s fra gli esercizi di una superserie.
- Carichi alti, tante serie (per esempio 5x12) ed esercizi poco graditi non sono vietati, nemmeno su una zona delicata come la lombare. Una progressione ben costruita serve proprio a portare il cliente a quel livello. Valgono tre condizioni: ci si arriva a gradini nei blocchi precedenti, durano poco e sono voluti, il motivo è scritto nella nota.
- Una percentuale alta di 1RM ha prima un test da cui stimarla, una regola per fermarsi scritta al cliente (tecnica, fastidio) e uno scarico dopo.
- Quando rivedi un piano, una percentuale alta senza rampa si corregge aggiungendo la rampa. Non si toglie il carico alto e non si elimina l'esercizio.
- Solo esercizi con video, presi dalla libreria del coach. Di norma 6-8 per seduta e durata sotto gli 80 minuti, riscaldamento compreso.
- Anche la corsa progredisce settimana per settimana. La durata va in minuti, non in reps.

### Alimentazione (`plan_drafts`, `kind` "meal")

- La progressione va collegata: `plan.prog` (id in `progressions`), `plan.nweeks` e `plan.weeks[]`. Scrivere "+50 kcal a settimana" nelle note non cambia nessun alimento.
- Le grammature di ogni settimana devono dare le kcal dichiarate nel nome e nell'obiettivo. Ricalcolale dagli alimenti e confrontale.
- Una giornata "variante" ha pasti davvero diversi dalla giornata base, con le stesse kcal.
- Ogni alimento principale ha le alternative già pesate.
- Un mini cut resta a kcal fisse. La reverse sale a scalini fino alle kcal con cui parte la massa.

### Integrazione (`plan_drafts`, `kind` "supp")

- Per ogni prodotto: dose, momento della giornata, motivo, link, codice sconto e immagine.
- Ingressi e sospensioni graduali, coerenti con la fase alimentare dello stesso periodo.
- Controlla che la dose giornaliera sommata fra prodotti diversi non superi quella prevista (caffeina, vitamina D, magnesio).

### Controllo finale, obbligatorio

- Le date di inizio e fine coincidono fra allenamento, alimentazione e integrazione, senza buchi né sovrapposizioni fra le fasi.
- Il numero della fase, il nome, la nota e il contenuto dicono la stessa cosa.
- Nessun nome o nota di un altro cliente rimasto da una copia.
- Una query conta gli esercizi con settimane tutte uguali, con `weeks` di lunghezza sbagliata, senza video. Il risultato atteso è zero, salvo eccezioni che sai spiegare.
- Apri i piani nella vista tabella e nell'editor: devono aprirsi senza errori e risultare "Tutto salvato".
- Prima di modificare righe esistenti salva una copia intera delle righe in una tabella con RLS attiva e senza permessi per `anon` e `authenticated`. Dopo, verifica che gli altri clienti siano invariati.
- Tutto resta in bozza. Invia Davide, non tu.
- Nel resoconto a Davide scrivi cosa hai controllato e con quale risultato. "Progressione impostata" si può dire solo se le settimane cambiano davvero.

## Primo avvio (fallo da solo, senza chiedere passaggi a Davide)

1. Se non hai già il progetto aperto: `git clone https://github.com/davidescagnoli5-creator/davide-coach-app.git && cd davide-coach-app`. Lavora su un ramo tuo (`git checkout -b antigravity/<argomento>`), mai direttamente su `main`.
2. Controlla gli strumenti: `node -v` (serve 22.x), `python3 --version`. Se manca Node 22 installalo con il gestore che hai (nvm, fnm, volta).
3. Installa Playwright per le protezioni, fuori dal repository: `mkdir -p /tmp/pw && cd /tmp/pw && npm init -y && npm i playwright@1 && npx playwright install --with-deps chromium && cd -` e poi `export NODE_PATH=/tmp/pw/node_modules`.
4. Installa le dipendenze delle API: `cd web && npm install && cd ..` (non serve per il frontend, che è statico).
5. Esegui `bash tools/guard.sh` su `main` e salva l'elenco dei test OK e FAIL: è il punto di partenza, ogni tuo cambiamento non deve aumentare i FAIL.
6. Avvia le tre app in locale (`npx serve -l 3000 web`, `npx serve -l 3001 quasar`, `npx serve -l 3002 orbita`) e aprile nel browser per vedere che si caricano. Usano i database di produzione: non creare né modificare dati veri.
7. Leggi `git log -n 20 --oneline` e l'elenco delle PR aperte (sezione 4) prima di iniziare qualsiasi lavoro.
8. Per pubblicare: apri una PR verso `main`, aspetta che il check «Protezioni Meridian» sia verde, poi chiedi a Davide il via. Meridian e Quasar si pubblicano da `main` su Vercel; dopo il merge verifica che il deploy di produzione corrisponda all'ultimo commit.
9. Non hai accesso alle chiavi: se un lavoro richiede una variabile d'ambiente nuova o un SQL che modifica dati, preparalo e spiega a Davide in una frase cosa deve approvare, con il link diretto.

Modo di lavorare con Davide: a ogni richiesta completata avvisalo, e prima di dire che è pronto verifica che funzioni davvero (test reali, sull'app pubblicata quando possibile, non solo mock), dicendo chiaramente cosa non hai potuto provare. Ogni correzione deve aggiungere, mai far perdere dati o funzioni. Dagli link diretti (PR, app, SQL Editor) e zero istruzioni tecniche.

Prima di scrivere qualsiasi riga di codice, conferma di aver letto la struttura del progetto, verifica i file chiave citati e dimmi se hai bisogno di chiarimenti prima di procedere.
