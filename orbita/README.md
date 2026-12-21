# Orbita

Satellite che fa audit e report giornaliero di un'azienda di coaching (vendite, setting, rinnovi, social). App statica + una funzione Vercel, database Supabase separato da Meridian.

- `index.html`: app (dashboard, tab Audit/Report/Classifica/Canali, accesso con codice o link `?k=`), chiama le RPC Supabase con la chiave publishable.
- `drone.js` vista 2D, `fly3d.js` volo 3D (three 0.160 da jsdelivr), `drilldown.js` pannello concreto da ogni elemento azionabile (chi/quando/valore/urgenza/probabilità con segnali/modalità/script/stato; nominativi solo se in `audit.notes.people`, mai inventati), `presidio.js` tab Classifica e Canali: per l'azienda di Davide collega in automatico YouTube `@DottDavideScagnoli` (lettura reale, ricontrollo 12 ore) e LinkedIn `davide-scagnoli-dsmultiverse` (profilo collegato, lettura limitata senza OAuth/API approvati; export preservato).
- `api/yt.js`: funzione Vercel `GET /api/yt?h=<handle>`, legge pagina canale YouTube + RSS e restituisce l'analisi.
- `api/li.js`: funzione Vercel `GET /api/li?slug=<slug>`, controlla il profilo LinkedIn pubblico e dichiara lo stato limitato se LinkedIn blocca il server; niente scraping elusivo o credenziali.
- `engine/collect_squad.py`: collettore SQUAD sola lettura -> `people` sanitizzati per drill-down (rinnovi, rate in ritardo, lead Briefing mai contattati, call/attese; dedup contatto, fasi/date/link CRM, probabilità solo da segnali dichiarati, importi mancanti null, niente email/telefoni). `python3 engine/collect_squad.py --location <id> --metrics metriche.json --out metriche-people.json`. Il JSON con nominativi va solo nel DB Orbita autenticato, mai nel repository.
- `engine/audit.py`: `python3 engine/audit.py metriche.json > out.sql`, da metriche raccolte (CRM, calendario, canali) a SQL di audit e report. `audit_v1.py` è la versione precedente.
- `engine/mock-dashboard.json`: risposta di `orbita_dashboard` per i test locali (route Playwright che intercetta `/rest/v1/rpc/orbita_dashboard`).
- `schema.sql`: schema del DB di produzione (solo riferimento, non rieseguire in produzione).

Le metriche reali e la chiave d'accesso dell'azienda NON sono nel repository e non vanno aggiunte.

Avvio locale: `npx serve -l 3002 orbita` (la pagina legge il DB di produzione con la chiave publishable: senza `?k=` mostra solo la schermata d'accesso).
Deploy: progetto Vercel `prj_4CXhR6kMHppvv1a5XoumLnCMFiaa` (https://orbita-satellite.vercel.app). Finora pubblicato con deploy a file; se colleghi il progetto a questo repository usa Root Directory `orbita`. Mai pubblicare un `index.html` segnaposto.

## Override e sync (2026-12-21)
- Ogni persona in Rinnovi/Incassi è modificabile nel dettaglio: stato (perso/rinnovato/attivo/pagamento dichiarato/confermato), scadenza, importo, probabilità, percorso, pagato, rate/resto, responsabile, prossimo passo e note.
- Salvataggio: RPC `orbita_save_people_override` su `people_overrides`, audit in `people_override_audit`; migrazione `supabase/2026-12-21-people-overrides-sync.sql` da eseguire una volta nel SQL Editor Orbita. Prima della migrazione il salvataggio resta nel dispositivo e l'app lo dichiara.
- Override locale/sync vince sul collettore SQUAD (`collect_squad.py --overrides override.json`); perso/rinnovato escono dai conteggi azionabili.
- `engine/sync_whatsapp.py` classifica messaggi WhatsApp SQUAD (pagamento/rinnovo/perso), dedup per hash, confidence e flag Davide se ambiguo. Pagamento cliente = dichiarato, mai accredito verificato senza conferma Davide; niente banca/Stripe.
- Presidio schedulato: legge conversazioni SQUAD, classifica, aggiorna SQUAD (nota/tag/opportunità) e Orbita via `orbita_ingest_sync_event`, poi ricalcola people con override.
