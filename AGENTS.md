# Istruzioni per chi modifica questo repository (AI o persona)

Leggi prima `docs/FUNZIONI-PROTETTE.md`. In breve:

- Prima di unire su `main` o pubblicare su Vercel esegui `bash tools/guard.sh` (Node 22 + Playwright con Chromium). Se fallisce, non unire e non pubblicare.
- Non togliere, nascondere o spostare funzioni esistenti. Le novità si aggiungono. Se un test protetto fallisce correggi il codice, non il test.
- Ogni funzione nuova chiesta da Davide ha il suo test in `tools/screens/` aggiunto a `tools/guard-tests.txt`.
- Alza il numero di build a ogni pubblicazione (`web/sw.js` BUILD, `web/app-version.json`).
- Non eseguire SQL che modifica o cancella dati senza il sì esplicito di Davide.
