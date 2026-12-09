Screenshot e controllo sovrapposizioni con Supabase finto (nessun dato reale).

    node tools/screens/all.js pro 1440 tag              # tutte le sezioni del coach a 1440 px
    node tools/screens/all.js client 390 tag oggi,mappa # sezioni scelte del cliente a 390 px
    DARK=1 node tools/screens/all.js pro 1440 dk        # tema scuro
    node tools/screens/ovl.js                           # finestre aperte (assegna, editor, scheda cliente)

Le immagini finiscono in tools/screens/out/ (ignorata da git). Le righe SOVR/FUORI segnalano testi o pulsanti che si accavallano o escono dallo schermo;
alcune sono falsi allarmi (contenuto di <details> chiusi, badge voluti sopra le icone).
