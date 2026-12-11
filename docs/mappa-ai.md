# Mappa strategica con la AI del professionista (patch AF)

Stato: **codice pronto in locale** (nessun push, nessun SQL eseguito). BYOK multi-provider e
prova connessione sono già attivi in produzione (r22); questa patch aggiunge generazione,
modifica e registro della mappa sopra quel routing.

## Flusso (lato professionista, sezione Mappa strategica)

1. **Scegli il cliente** (selettore esistente): compare la card «Mappa con la tua AI».
2. **Prepara informazioni**: il pannello si auto-compila dai dati del cliente. Ogni campo
   mostra la fonte; i mancanti mostrano cosa serve per averli (mai vuoti muti). I valori
   numerici chiave (peso, massa grassa, altezza, età, passi, sonno) sono correggibili.
3. **Struttura fasi**: editor con aggiungi/rimuovi/riordina (frecce ↑↓), nome, durata in
   settimane, note/obiettivi per fase. Modelli base per obiettivo + modelli salvati dal coach.
   Campi «Informazioni specifiche per la persona» e «Indicazioni per l’AI» (prompt libero).
4. **Genera mappa**: l’Edge Function `ai` (azione `map`) assembla il contesto lato server,
   chiama la AI collegata del professionista (BYOK «Usa la mia AI»; fallback AI app solo se il
   piano la include; account owner gratuiti via gate esistenti) e valida l’output: numero,
   nomi, durate e ordine delle fasi devono coincidere con la struttura, altrimenti la proposta
   viene rifiutata con motivo chiaro e nessuna mappa viene salvata.
5. **Anteprima**: differenze testo per testo (prima/dopo) → **Applica** o **Scarta**.
   All’applicazione, la versione precedente entra nello storico e l’evento nel registro.
6. **Modifica con l’AI**: richiesta in linguaggio naturale («sposta lo scarico due settimane
   prima») → azione `map_edit` → stessa anteprima applica/scarta. Le modifiche manuali
   («Modifica testi (coach)») restano sempre possibili.
7. **Modalità manuale**: «Crea mappa manuale» genera lo scheletro deterministico dalla
   struttura (stesso motore `mapGen`), senza AI.
8. **Versioni**: storico con ripristino in un tap (il ripristino salva prima la versione corrente).
9. **Auto-update opt-in** (default OFF): interruttore professionista + override per cliente,
   cadenza settimanale/2 settimane/mensile, pausa/riprendi. In questa patch le impostazioni
   e il registro sono attivi; l’esecuzione programmata lato server è il passo successivo
   (vedi sotto): finché non è attiva, gli aggiornamenti si propongono con «Proponi modifica».

## Campi auto-compilati e fonti

| Campo | Fonte | Se manca |
|---|---|---|
| Peso, massa grassa | bilancia/dispositivo (`health_days`) → progressi cliente → profilo | «Inserisci il peso o collega la bilancia» |
| Massa magra | calcolata da peso × (1 − %grassa) | si calcola dai due valori sopra |
| Circonferenze | `progress_entries` (inserite dal cliente) | «Inseriscile in Progressi» |
| Altezza, età | profilo (`info.cp_*`) / anamnesi | «Compila i dati personali» |
| Obiettivo | `client_goals` → anamnesi → dedotto dal piano alimentare | «Imposta un obiettivo» |
| Sonno, passi | media 21–30 gg da `health_days` (wearable) | «Collega un dispositivo o il telefono» |
| Readiness, HRV, FC a riposo | media 14–30 gg da `health_days` | «Collega un dispositivo con recupero/HRV» |
| Ritmo circadiano | `circ_profiles.auto` (motore in app) | «Servono almeno 7 notti» |
| Questionari | `form_assign` (anamnesi/check) | «Assegna l’anamnesi» |
| Check-in | `form_assign` kind check/checkin | «Attiva il check-in periodico» |
| Aderenza allenamento | `workout_logs` ultimi 28 gg | compare con le sedute registrate |
| Aderenza nutrizione | piano alimentare attivo + diario | «Serve un piano attivo e il diario» |
| Vincoli/note | anamnesi (patologie, dolori, intolleranze…) | campo libero nel pannello |
| CRM SQUAD | `ai_source_connections` (stato) | «Collega in La tua AI → Sorgenti» |
| Note consulenze Gemini | `ai_source_connections` (stato) | idem |
| WhatsApp | `ai_source_connections` (stato) | idem |

Il contesto passato all’AI è assemblato **lato server** (Edge `mapContext`): aggregati e
riepiloghi, non dump grezzi; i campi mancanti sono elencati con «non inventarli». Se una
fonte esterna non è collegata, la mappa si genera comunque dai dati app e il pannello elenca
cosa manca.

## Sicurezza e permessi

- Solo il professionista proprietario del cliente (`profiles.pro_id = coach`) può generare o
  modificare: verificato lato server nell’Edge Function, non solo in UI.
- Chiavi BYOK solo nel Vault lato server (routing r22 invariato); nessuna chiave nel client.
- Gate piano invariati: BYOK attivo ma fuori piano → `blocked` con motivo chiaro, nessun
  ripiego silenzioso; fallback all’AI app solo se il piano la include.
- Output AI validato due volte (server e client) contro la struttura vincolante.
- Registro trasparente (`map_ai_log` + `ai_triangulation_runs`): cosa, quando, provider,
  fonti usate, proposte rifiutate incluse.

## Cosa resta per la triangolazione completa

1. **Connessioni esterne** (una alla volta, OAuth lato server, interruttore per sorgente):
   CRM SQUAD/HighLevel (contatto, note, opportunità, «Informazioni & Leve», appuntamenti),
   note Gemini (Drive/Docs sola lettura, cartella consulenze), WhatsApp (conversazioni con i
   clienti collegati, sola lettura). Tabelle di stato già nello SQL (`ai_source_connections`,
   `ai_source_switches`); mancano i connettori e la lettura contenuti nel contesto server.
2. **Auto-update schedulato**: job server (cron Edge/pg_cron) che chiama `map_auto_due()`,
   genera la proposta con l’azione `map_edit` (contesto aggiornato: nuovi dati Oura/wearable,
   check-in, fonti collegate), la registra come proposta e notifica il coach; applicazione
   dall’anteprima (o automatica entro limiti, se Davide la sceglie). Aggiorna `last_run_at`.
3. **Verifica end-to-end** sul cliente di Davide con dati Oura reali: campi del pannello
   incrociati con Dashboard/letture Oura, un click → mappa, modifica via chat applicata e
   ripristinata, nuovo dato Oura → proposta di aggiornamento registrata.

## Scelte per Davide

- Cadenza auto-update predefinita quando lo attivi: settimanale (proposta) o mensile?
- Cosa vede il cliente quando la mappa cambia via AI: solo la mappa aggiornata, o anche una
  riga «Il tuo percorso è stato aggiornato dal tuo coach» (flag `client_visible` già pronto)?
- Auto-update: proposte sempre da approvare in anteprima (consigliato) o applicazione
  automatica entro limiti per gli aggiustamenti minori?
- Per il test end-to-end: attivo l’auto-update sul tuo account cliente (gratuito come owner)
  appena il passo schedulato è pronto.
