// Clienti di prova per la fase di test (nessuna persona reale). Usati dall'azione `prova`.
export type Scenario = { id: string; nome: string; descrizione: string; dolori_noti: string[]; dati: Record<string, unknown> };

export const SCENARI: Scenario[] = [
  { id: 'marco', nome: 'Marco, 47 anni, manager', descrizione: 'Dorme poco, fame serale, allena 2 volte a settimana. Universo che cede: Sistemico.', dolori_noti: [],
    dati: { eta: 47, altezza_cm: 178, peso_kg: [{ giorno: '2026-12-03', kg: 86.2 }, { giorno: '2026-12-10', kg: 85.4 }],
      sonno_14g_media_min: 351, hrv_ms_media: 32, readiness_media: 60, passi_media: 5200, cronotipo: 'serotino',
      lavoro: 'riunioni fino alle 20, cena spesso dopo le 21', allenamenti_settimana: 2, obiettivo: 'perdere 6 kg e avere più energia' } },
  { id: 'giulia', nome: 'Giulia, 34 anni, due figli piccoli', descrizione: 'Poco tempo, cene fuori il weekend, salta la colazione. Cedono Ambientale e Nutrizionale.', dolori_noti: [],
    dati: { eta: 34, altezza_cm: 165, peso_kg: [{ giorno: '2026-12-01', kg: 68.0 }, { giorno: '2026-12-08', kg: 68.3 }],
      kcal_media_7g: 1650, proteine_media_g: 62, colazione: 'saltata 5 giorni su 7', cene_fuori_settimana: 2, sonno_media_min: 390,
      allenamenti_settimana: 1, obiettivo: 'tornare al peso di prima della gravidanza senza diete drastiche' } },
  { id: 'luca', nome: 'Luca, 29 anni, si allena forte', descrizione: 'Quattro sedute a settimana, fastidio noto al ginocchio destro. Universo: Corporeo.', dolori_noti: ['ginocchio'],
    dati: { eta: 29, altezza_cm: 182, peso_kg: [{ giorno: '2026-12-09', kg: 81.0 }], allenamenti_settimana: 4, squat_kg_5rip: 120,
      storico_dolore: 'ginocchio destro, fastidio 3/10 dopo squat profondo da ottobre, valutato dal fisioterapista', sonno_media_min: 450, obiettivo: 'aumentare la forza senza peggiorare il ginocchio' } },
  { id: 'sara', nome: 'Sara, 41 anni, stallo e weekend', descrizione: 'Peso fermo da 6 settimane, si "lascia andare" il weekend e si giudica. Universo: Identitario.', dolori_noti: [],
    dati: { eta: 41, altezza_cm: 170, peso_kg: [{ giorno: '2026-10-28', kg: 74.1 }, { giorno: '2026-12-09', kg: 74.0 }],
      aderenza_feriale: 'alta', weekend: 'aperitivi e dolci, poi senso di colpa il lunedì', frase_ricorrente: 'tanto non ce la faccio mai',
      allenamenti_settimana: 3, obiettivo: 'sbloccare lo stallo e smettere di sentirsi in colpa' } },
  { id: 'libero', nome: 'Persona senza dati', descrizione: 'Nessun dato: serve a vedere come chiede le informazioni che mancano.', dolori_noti: [], dati: {} },
];
