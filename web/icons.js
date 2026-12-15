/* Icone ovunque: ogni titolo, pulsante, riga di elenco, scheda e stato vuoto riceve un'icona coerente (linea Lucide, blu cristallo su ghiaccio),
   senza toccare il codice delle singole sezioni. Funziona da solo: osserva la pagina e aggiunge un <svg class="aic"> in testa agli elementi
   che non hanno già un'immagine, un'icona o un'emoji. Non scrive mai testo (niente loop con altri MutationObserver).
   Immagini reali: foto profilo dei clienti al posto delle iniziali (lato coach), quando il cliente l'ha caricata.
   API: window.AIC.svg(nome) restituisce l'icona, AIC.pick(testo) il nome scelto per un testo, AIC.scan(radice) forza una passata.
   Per escludere un elemento (e i suoi figli): attributo data-noic. Icone: Lucide (ISC), sottoinsieme in ICONS. */
(function () {
  const ICONS = {"activity":"<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\"/>","apple":"<path d=\"M12 6.528V3a1 1 0 0 1 1-1\"/><path d=\"M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21\"/>","archive":"<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/><path d=\"M10 12h4\"/>","arrow-left":"<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>","arrow-right":"<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>","award":"<path d=\"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526\"/><circle cx=\"12\" cy=\"8\" r=\"6\"/>","banana":"<path d=\"M4 13c3.5-2 8-2 10 2a5.5 5.5 0 0 1 8 5\"/><path d=\"M5.15 17.89c5.52-1.52 8.65-6.89 7-12C11.55 4 11.5 2 13 2c3.22 0 5 5.5 5 8 0 6.5-4.2 12-10.49 12C5.11 22 2 22 2 20c0-1.5 1.14-1.55 3.15-2.11\"/>","bean":"<path d=\"M10.165 6.598C9.954 7.478 9.64 8.36 9 9s-1.521.954-2.402 1.165A6 6 0 0 0 8 22c7.732 0 14-6.268 14-14a6 6 0 0 0-11.835-1.402\"/><path d=\"M5.341 10.62a4 4 0 1 0 5.279-5.28\"/>","bed":"<path d=\"M2 4v16\"/><path d=\"M2 8h18a2 2 0 0 1 2 2v10\"/><path d=\"M2 17h20\"/><path d=\"M6 8v9\"/>","beef":"<path d=\"M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3\"/><path d=\"m18.5 6 1.754 3.5a6.48 6.48 0 0 1-1.854 8.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5\"/><circle cx=\"12.5\" cy=\"8.5\" r=\"2.5\"/>","bell":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","bell-ring":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M22 8c0-2.3-.8-4.3-2-6\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/><path d=\"M4 2C2.8 3.7 2 5.7 2 8\"/>","blocks":"<path d=\"M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2\"/><rect x=\"14\" y=\"2\" width=\"8\" height=\"8\" rx=\"1\"/>","book-marked":"<path d=\"M10 2v7.751a.25.25 0 0 0 .407.195l2.28-1.834a.5.5 0 0 1 .627 0l2.28 1.834A.25.25 0 0 0 16 9.751V2\"/><path d=\"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20\"/>","bookmark":"<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\"/>","bug":"<path d=\"M12 20v-9\"/><path d=\"M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z\"/><path d=\"M14.12 3.88 16 2\"/><path d=\"M21 21a4 4 0 0 0-3.81-4\"/><path d=\"M21 5a4 4 0 0 1-3.55 3.97\"/><path d=\"M22 13h-4\"/><path d=\"M3 21a4 4 0 0 1 3.81-4\"/><path d=\"M3 5a4 4 0 0 0 3.55 3.97\"/><path d=\"M6 13H2\"/><path d=\"m8 2 1.88 1.88\"/><path d=\"M9 7.13V6a3 3 0 1 1 6 0v1.13\"/>","calendar-clock":"<path d=\"M16 2v3\"/><path d=\"M17 15.5v1.7l1 .625\"/><path d=\"M21 8.936V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.935\"/><path d=\"M3 9h9.873\"/><path d=\"M8 2v3\"/><circle cx=\"17\" cy=\"17\" r=\"5\"/>","calendar-days":"<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>","calendar-plus":"<path d=\"M16 18h6\"/><path d=\"M16 2v3\"/><path d=\"M19 15v6\"/><path d=\"M21 11.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.3\"/><path d=\"M3 9h18\"/><path d=\"M8 2v3\"/>","camera":"<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>","carrot":"<path d=\"M15 16a1 1 0 0 0-7-7q-4 4-5.987 12.385a.5.5 0 0 0 .602.602Q11 20 15 16l-3-3\"/><path d=\"M15 9q4 4 7 0-3-4-7 0 4-4 0-7-4 3 0 7\"/><path d=\"m8 15-2.58-2.58\"/>","chart-column":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M18 17V9\"/><path d=\"M13 17V5\"/><path d=\"M8 17v-3\"/>","chart-line":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"m19 9-5 5-4-4-3 3\"/>","check":"<path d=\"M20 6 9 17l-5-5\"/>","chef-hat":"<path d=\"M10 11v5\"/><path d=\"M14 11v5\"/><path d=\"M6 12.65c0-.457-.316-.844-.727-1.041A4 4 0 0 1 7.52 4.034a1.53 1.53 0 0 0 1.367-.547 4 4 0 0 1 6.225 0 1.53 1.53 0 0 0 1.367.547 4 4 0 0 1 2.248 7.575c-.411.197-.727.584-.727 1.04V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z\"/><path d=\"M6 16h12\"/>","cherry":"<path d=\"M2 17a5 5 0 0 0 10 0c0-2.76-2.5-5-5-3-2.5-2-5 .24-5 3\"/><path d=\"M12 17a5 5 0 0 0 10 0c0-2.76-2.5-5-5-3-2.5-2-5 .24-5 3\"/><path d=\"M7 14c3.22-2.91 4.29-8.75 5-12 1.66 2.38 4.94 9 5 12\"/><path d=\"M22 9c-4.29 0-7.14-2.33-10-7 5.71 0 10 4.67 10 7\"/>","circle-check":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16 9-5.5 5.5L8 12\"/>","circle-dot":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"12\" r=\"10\"/>","circle-help":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5\"/><path d=\"M12 17h.01\"/>","clipboard-check":"<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"m9 14 2 2 4-4\"/>","clipboard-list":"<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M12 11h4\"/><path d=\"M12 16h4\"/><path d=\"M8 11h.01\"/><path d=\"M8 16h.01\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>","coffee":"<path d=\"M10 2v2\"/><path d=\"M14 2v2\"/><path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\"/><path d=\"M6 2v2\"/>","cookie":"<path d=\"M11 17h.01\"/><path d=\"M11.496 2c.324-.016.558.292.529.615a4 4 0 0 0 4.235 4.368.713.713 0 0 1 .758.757 4 4 0 0 0 4.366 4.237c.323-.03.63.204.614.527a10 10 0 0 1-2.915 6.566A1 1 0 1 1 4.93 4.918 10 10 0 0 1 11.496 2\"/><path d=\"M12 12h.01\"/><path d=\"M16 16h.01\"/><path d=\"M16 3h.01\"/><path d=\"M21 4h.01\"/><path d=\"M21 8h.01\"/><path d=\"M7 14h.01\"/><path d=\"M9 8h.01\"/>","copy":"<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>","credit-card":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/><path d=\"M6 14h2\"/>","croissant":"<path d=\"M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487\"/><path d=\"M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132\"/><path d=\"M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42\"/><path d=\"M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14\"/><path d=\"M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676\"/>","download":"<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>","droplet":"<path d=\"M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7\"/>","drumstick":"<path d=\"M15.4 15.63a7.875 6 135 1 1 6.23-6.23 4.5 3.43 135 0 0-6.23 6.23\"/><path d=\"m8.29 12.71-2.6 2.6a2.5 2.5 0 1 0-1.65 4.65A2.5 2.5 0 1 0 8.7 18.3l2.59-2.59\"/>","dumbbell":"<path d=\"M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z\"/><path d=\"m2.5 21.5 1.4-1.4\"/><path d=\"m20.1 3.9 1.4-1.4\"/><path d=\"M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z\"/><path d=\"m9.6 14.4 4.8-4.8\"/>","egg":"<path d=\"M12 2C8 2 4 8 4 14a8 8 0 0 0 16 0c0-6-4-12-8-12\"/>","external-link":"<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>","eye":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","eye-off":"<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49\"/><path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\"/><path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\"/><path d=\"m2 2 20 20\"/>","files":"<path d=\"M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8\"/><path d=\"M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z\"/><path d=\"M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1\"/>","fish":"<path d=\"M6.5 12c.94-3.46 4.94-6 8.5-6s6.06 2.54 7 6c-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6\"/><path d=\"M18 12v.5\"/><path d=\"M16 17.93a9.77 9.77 0 0 1 0-11.86\"/><path d=\"M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33\"/><path d=\"M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4\"/><path d=\"m16.01 17.93-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98\"/>","flame":"<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\"/>","folder":"<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>","folder-plus":"<path d=\"M12 10v6\"/><path d=\"M9 13h6\"/><path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>","footprints":"<path d=\"M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0\"/><path d=\"M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0\"/><path d=\"M16 17h4\"/><path d=\"M4 13h4\"/>","funnel":"<path d=\"M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z\"/>","gauge":"<path d=\"m12 14 4-4\"/><path d=\"M3.34 19a10 10 0 1 1 17.32 0\"/>","glass-water":"<path d=\"M5.116 4.104A1 1 0 0 1 6.11 3h11.78a1 1 0 0 1 .994 1.105L17.19 20.21A2 2 0 0 1 15.2 22H8.8a2 2 0 0 1-2-1.79z\"/><path d=\"M6 12a5 5 0 0 1 6 0 5 5 0 0 0 6 0\"/>","globe":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>","graduation-cap":"<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>","hand":"<path d=\"M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2\"/><path d=\"M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2\"/><path d=\"M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8\"/><path d=\"M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15\"/>","handshake":"<path d=\"m11 17 2 2a1 1 0 1 0 3-3\"/><path d=\"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4\"/><path d=\"m21 3 1 11h-2\"/><path d=\"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3\"/><path d=\"M3 4h8\"/>","heart-pulse":"<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/><path d=\"M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\"/>","hourglass":"<path d=\"M5 22h14\"/><path d=\"M5 2h14\"/><path d=\"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22\"/><path d=\"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2\"/>","image":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>","image-plus":"<path d=\"M16 5h6\"/><path d=\"M19 2v6\"/><path d=\"M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/>","inbox":"<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11\"/>","info":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>","layers":"<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>","layout-dashboard":"<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/>","layout-grid":"<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>","leaf":"<path d=\"M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20\"/><path d=\"M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13\"/>","lightbulb":"<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>","link":"<path d=\"m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13\"/><path d=\"m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11\"/><path d=\"m9 15 6-6\"/>","list":"<path d=\"M3 5h.01\"/><path d=\"M3 12h.01\"/><path d=\"M3 19h.01\"/><path d=\"M8 5h13\"/><path d=\"M8 12h13\"/><path d=\"M8 19h13\"/>","list-checks":"<path d=\"M13 5h8\"/><path d=\"M13 12h8\"/><path d=\"M13 19h8\"/><path d=\"m3 17 2 2 4-4\"/><path d=\"m3 7 2 2 4-4\"/>","log-in":"<path d=\"m10 17 5-5-5-5\"/><path d=\"M15 12H3\"/><path d=\"M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4\"/>","log-out":"<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>","mail":"<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>","map":"<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\"/><path d=\"M15 5.764v15\"/><path d=\"M9 3.236v15\"/>","map-pin":"<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>","megaphone":"<path d=\"M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z\"/><path d=\"M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14\"/><path d=\"M8 6v8\"/>","message-circle":"<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>","messages-square":"<path d=\"M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z\"/><path d=\"M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1\"/>","milk":"<path d=\"M8 2h8\"/><path d=\"M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2\"/><path d=\"M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0\"/>","moon":"<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>","mouse-pointer-click":"<path d=\"M14 4.1 12 6\"/><path d=\"m5.1 8-2.9-.8\"/><path d=\"m6 12-1.9 2\"/><path d=\"M7.2 2.2 8 5.1\"/><path d=\"M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z\"/>","notebook-pen":"<path d=\"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4\"/><path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><path d=\"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\"/>","nut":"<path d=\"M16.847 5.847 20 9a7.23 7.23 0 0 1 1.551 7.516C21.241 17.352 21 17.932 21 19v1a1 1 0 0 1-1 1h-1c-1.069 0-1.648.242-2.485.552A7.2 7.2 0 0 1 9.002 20l-3.155-3.153\"/><path d=\"M18.21 5.43c-1.71.69-5.07 1.07-6.71 1.07.46 1.38.91 2.74.61 4.88a.88.88 0 0 1-.73.74c-1.78.28-3.54-.17-4.88-.62 0 1.64-.38 5-1.07 6.71-.21.52-.82.55-1.17.12A10 10 0 0 1 18.33 4.26c.43.35.4.97-.12 1.17\"/><path d=\"M4.93 4.93 3 3a.7.7 0 0 1 0-1\"/>","palette":"<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>","paperclip":"<path d=\"m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551\"/>","person-standing":"<path d=\"M12 8v6\"/><path d=\"m16 21-.59-1.27A32.6 32.6 0 0 0 12 14a32.6 32.6 0 0 0-3.41 5.73L8 21\"/><path d=\"M5 6s3.5 2 7 2 7-2 7-2\"/><circle cx=\"12\" cy=\"4\" r=\"1\" fill=\"currentColor\"/>","phone":"<path d=\"M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384\"/>","pill":"<path d=\"m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7\"/><path d=\"m8.5 8.5 7 7\"/>","pin":"<path d=\"M12 17v5\"/><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/>","pizza":"<path d=\"m12 14-1 1\"/><path d=\"m13.75 18.25-1.25 1.42\"/><path d=\"M17.775 5.654a15.68 15.68 0 0 0-12.121 12.12\"/><path d=\"M18.8 9.3a1 1 0 0 0 2.1 7.7\"/><path d=\"M21.964 20.732a1 1 0 0 1-1.232 1.232l-18-5a1 1 0 0 1-.695-1.232A19.68 19.68 0 0 1 15.732 2.037a1 1 0 0 1 1.232.695z\"/>","play":"<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>","plug":"<path d=\"M12 22v-5\"/><path d=\"M15 8V2\"/><path d=\"M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z\"/><path d=\"M9 8V2\"/>","plus":"<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>","printer":"<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\"/><path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\"/><rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\"/>","qr-code":"<rect width=\"5\" height=\"5\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"5\" height=\"5\" x=\"16\" y=\"3\" rx=\"1\"/><rect width=\"5\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/><path d=\"M21 16h-3a2 2 0 0 0-2 2v3\"/><path d=\"M21 21v.01\"/><path d=\"M12 7v3a2 2 0 0 1-2 2H7\"/><path d=\"M3 12h.01\"/><path d=\"M12 3h.01\"/><path d=\"M12 16v.01\"/><path d=\"M16 12h1\"/><path d=\"M21 12v.01\"/><path d=\"M12 21v-1\"/>","refresh-cw":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>","ruler":"<path d=\"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z\"/><path d=\"m14.5 12.5 2-2\"/><path d=\"m11.5 9.5 2-2\"/><path d=\"m8.5 6.5 2-2\"/><path d=\"m17.5 15.5 2-2\"/>","salad":"<path d=\"M19.496 12a2.5 2.5 0 0 0 .399-2.214A2 2 0 0 0 20.32 6.5 2 2 0 0 0 19 3a2 2 0 0 0-1.5.68 2 2 0 0 0-3.287.424 2.5 2.5 0 0 0-3.189 2.06A3 3 0 0 0 12 12l4-4\"/><path d=\"M4 12a1 1 0 0 0-.99 1.133A9 9 0 0 0 12 21a9 9 0 0 0 8.99-7.867A1 1 0 0 0 20 12z\"/><path d=\"M7 21h10\"/><path d=\"M9.85 6.907A3.5 3.5 0 0 0 5.05 12\"/>","sandwich":"<path d=\"m2.37 11.223 8.372-6.777a2 2 0 0 1 2.516 0l8.371 6.777\"/><path d=\"M21 15a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-5.25\"/><path d=\"M3 15a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h9\"/><path d=\"m6.67 15 6.13 4.6a2 2 0 0 0 2.8-.4l3.15-4.2\"/><rect width=\"20\" height=\"4\" x=\"2\" y=\"11\" rx=\"1\"/>","save":"<path d=\"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z\"/><path d=\"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7\"/><path d=\"M7 3v4a1 1 0 0 0 1 1h7\"/>","scale":"<path d=\"M12 3v18\"/><path d=\"m19 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1\"/><path d=\"m5 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M7 21h10\"/>","search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","send":"<path d=\"M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z\"/><path d=\"M20.7 3.3 9.34 14.66\"/>","settings":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","share-2":"<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><line x1=\"8.59\" x2=\"15.42\" y1=\"13.51\" y2=\"17.49\"/><line x1=\"15.41\" x2=\"8.59\" y1=\"6.51\" y2=\"10.49\"/>","shield-check":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>","shopping-cart":"<path d=\"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18\"/><path d=\"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25\"/><circle cx=\"18\" cy=\"20\" r=\"2\"/><circle cx=\"8\" cy=\"20\" r=\"2\"/>","smartphone":"<rect x=\"6\" y=\"2\" width=\"12\" height=\"20\" rx=\"2\" ry=\"2\"/><path d=\"M12 18h.01\"/>","soup":"<path d=\"M11.248 3c.273.1.808.53.747 1.36-.05.83-.938 1.2-.989 2.02-.06.78.333 1.24.727 1.62\"/><path d=\"M16.252 3c.268.1.794.53.745 1.36-.06.83-.923 1.2-.993 2.02-.05.78.338 1.24.725 1.62\"/><path d=\"M19.5 12 22 6\"/><path d=\"M4 12a1 1 0 0 0-.99 1.133A9 9 0 0 0 12 21a9 9 0 0 0 8.99-7.867A1 1 0 0 0 20 12z\"/><path d=\"M6.252 3c.268.1.794.53.745 1.36-.06.83-.923 1.2-.993 2.02-.05.78.338 1.24.735 1.62\"/><path d=\"M7 21h10\"/>","sparkles":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>","square-pen":"<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z\"/>","star":"<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\"/>","stethoscope":"<path d=\"M11 2v2\"/><path d=\"M5 2v2\"/><path d=\"M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1\"/><path d=\"M8 15a6 6 0 0 0 12 0v-3\"/><circle cx=\"20\" cy=\"10\" r=\"2\"/>","store":"<path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5\"/><path d=\"M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244\"/><path d=\"M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\"/>","sun":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>","sunrise":"<path d=\"M12 3v6\"/><path d=\"M16 17a4 4 0 0 0-8 0\"/><path d=\"m19.07 9.93-1.41 1.41\"/><path d=\"M2 17h2\"/><path d=\"M20 17h2\"/><path d=\"M22 21H2\"/><path d=\"m4.93 9.93 1.41 1.41\"/><path d=\"m9 6 3-3 3 3\"/>","table":"<path d=\"M12 3v18\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M3 15h18\"/>","tag":"<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>","target":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>","test-tube":"<path d=\"M14.5 2v17.5c0 1.4-1.1 2.5-2.5 2.5s-2.5-1.1-2.5-2.5V2\"/><path d=\"M8.5 2h7\"/><path d=\"M14.5 16h-5\"/>","trash-2":"<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>","trending-up":"<path d=\"M16 7h6v6\"/><path d=\"m22 7-8.5 8.5-5-5L2 17\"/>","triangle-alert":"<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>","trophy":"<path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\"/><path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\"/><path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\"/><path d=\"M4 22h16\"/><path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\"/><path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\"/>","upload":"<path d=\"M12 3v12\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>","user":"<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>","user-check":"<path d=\"m16 11 2 2 4-4\"/><path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>","user-minus":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><line x1=\"22\" x2=\"16\" y1=\"11\" y2=\"11\"/>","user-plus":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><line x1=\"19\" x2=\"19\" y1=\"8\" y2=\"14\"/><line x1=\"22\" x2=\"16\" y1=\"11\" y2=\"11\"/>","users":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>","users-round":"<path d=\"M18 21a8 8 0 0 0-16 0\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><path d=\"M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3\"/>","utensils":"<path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\"/><path d=\"M7 2v20\"/><path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7\"/>","venus":"<path d=\"M12 15v7\"/><path d=\"M9 19h6\"/><circle cx=\"12\" cy=\"9\" r=\"6\"/>","video":"<path d=\"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5\"/><rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>","wand-sparkles":"<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"/><path d=\"m14 7 3 3\"/><path d=\"M5 6v4\"/><path d=\"M19 14v4\"/><path d=\"M10 2v2\"/><path d=\"M7 8H3\"/><path d=\"M21 16h-4\"/><path d=\"M11 3H9\"/>","watch":"<path d=\"M12 10v2.2l1.6 1\"/><path d=\"m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05\"/><path d=\"m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/>","wheat":"<path d=\"M2 22 16 8\"/><path d=\"M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94\"/><path d=\"M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94\"/><path d=\"M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94\"/><path d=\"M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4\"/><path d=\"M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0\"/><path d=\"M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0\"/><path d=\"M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0\"/>","workflow":"<rect width=\"8\" height=\"8\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M7 11v4a2 2 0 0 0 2 2h4\"/><rect width=\"8\" height=\"8\" x=\"13\" y=\"13\" rx=\"2\"/>","x":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","zap":"<path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\"/>"};
  const svg = (n, cls) => ICONS[n] ? `<svg class="${cls || 'aic'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-aic="${n}">${ICONS[n]}</svg>` : '';

  // Regole testo → icona, in ordine: vince la prima che corrisponde. Testo già in minuscolo e senza accenti.
  const R = [
    // azioni
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(piano alimentare|alimentar|dieta)/, 'utensils'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(integrazion|integrator)/, 'pill'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(scheda|allenament|programma|esercizi)/, 'dumbbell'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(appuntament|evento|disponibilit)/, 'calendar-plus'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(cliente|clienti|invit)/, 'user-plus'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(cartella)/, 'folder-plus'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(questionari|modulo|domanda)/, 'clipboard-list'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(flusso|automazion|invio ricorrente)/, 'workflow'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(segnalazion|idea)/, 'lightbulb'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(foto|immagin)/, 'image-plus'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(misurazion|peso)/, 'scale'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(servizio|pacchett|offerta)/, 'tag'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(recension)/, 'star'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(risultat)/, 'trophy'],
    [/^\+?\s*(nuov[oa]|crea|aggiungi)\b.*\b(progression)/, 'trending-up'],
    [/^\+?\s*(nuov[oa]|aggiungi)\b.*\b(post|aggiornamento|novita)/, 'megaphone'],
    [/^\+?\s*salva\b.*\bcome modello/, 'book-marked'],
    [/^\+\s/, 'plus'],
    [/^aggiungi/, 'plus'],
    [/^(salva|salvato|memorizza)/, 'save'],
    [/^(invia|manda|spedisci|rispondi)/, 'send'],
    [/^(elimina|cancella|rimuovi|svuota)/, 'trash-2'],
    [/^(modifica|rinomina|correggi|ritocca|personalizza|apri e modifica)/, 'square-pen'],
    [/^(copia|duplica)/, 'copy'],
    [/^(scarica|esporta|download)/, 'download'],
    [/^(carica|importa|upload)/, 'upload'],
    [/^(condividi)/, 'share-2'],
    [/^(cerca|trova)\b(?!.*coach)/, 'search'],
    [/^(filtra|filtri)/, 'funnel'],
    [/^(annulla|chiudi|indietro$)/, 'x'],
    [/^(esci|disconnetti|logout)/, 'log-out'],
    [/^(accedi|entra|login)/, 'log-in'],
    [/^(assegna)/, 'user-check'],
    [/^(applica|conferma|accetto|fatto|completa|segna)/, 'check'],
    [/^(rigenera|aggiorna|ricarica|ripristina|riprova)/, 'refresh-cw'],
    [/^(genera|crea con|chiedi all.ai|assistente)/, 'wand-sparkles'],
    [/^(collega|connetti|sincronizza)/, 'plug'],
    [/^(scegli|seleziona)/, 'mouse-pointer-click'],
    [/^(stampa)/, 'printer'],
    [/^(vedi come cliente|anteprima)/, 'eye'],
    [/^(vedi|apri|mostra|leggi|visualizza)\b/, 'eye'],
    [/^(nascondi)/, 'eye-off'],
    [/^(avvia|inizia|parti|play)/, 'play'],
    [/^(pubblica)/, 'globe'],
    [/^(attiva notifiche|notifiche)/, 'bell-ring'],
    [/^(partecipa|unisciti)/, 'hand'],
    [/^(dopo|piu tardi|rimanda)/, 'clock'],
    [/^(classifica)/, 'trophy'],
    [/^(precedente|‹)/, 'arrow-left'],
    [/^(successiv|avanti|continua|›)/, 'arrow-right'],
    [/^critic/, 'triangle-alert'],
    [/^medi\b/, 'gauge'],
    [/^bassi\b/, 'circle-dot'],
    [/raccomandazion|consigli/, 'lightbulb'],
    [/disattivat|sospes/, 'eye-off'],
    [/metti in evidenza|in evidenza|fissa/, 'pin'],
    [/^automatico/, 'sparkles'],
    [/come sta andando/, 'chart-line'],
    [/rischio|drop/, 'user-minus'],
    [/fine entro|scadenz|scade/, 'hourglass'],
    [/\bcall\b/, 'phone'],
    [/^(7|14) g$|^\d+ (mesi|mese|anno|anni)$/, 'calendar-days'],
    [/^corpo$/, 'person-standing'],
    // pagine, sezioni, voci
    [/coach ai|chiedi al coach|intelligenza artificiale|\bai\b|assistente/, 'sparkles'],
    [/piano di oggi|da fare oggi|^oggi$|giornata/, 'sun'],
    [/buongiorno|risveglio|mattin/, 'sunrise'],
    [/buonasera|sera\b|notte/, 'moon'],
    [/dashboard|panoramica|riepilogo/, 'layout-dashboard'],
    [/ricettari|ricett/, 'chef-hat'],
    [/lista (della )?spesa|^spesa|carrello/, 'shopping-cart'],
    [/diario/, 'notebook-pen'],
    [/colazione/, 'coffee'],
    [/pranzo/, 'soup'],
    [/cena/, 'utensils'],
    [/spuntino|merenda|snack/, 'apple'],
    [/pre.?allenamento|post.?allenamento|intra/, 'zap'],
    [/alimenti|cibi|cibo/, 'salad'],
    [/macro|calori|kcal|fabbisogn/, 'flame'],
    [/acqua|idratazion/, 'glass-water'],
    [/piano alimentare|piani alimentari|alimentazion|nutrizion|dieta|pasti|pasto/, 'utensils'],
    [/integrazion|integrator|protocollo|creatina|vitamin|omega|magnesio|whey/, 'pill'],
    [/progressione integrata|progressioni integrate/, 'layers'],
    [/progression|reverse/, 'trending-up'],
    [/eserciz|libreria/, 'dumbbell'],
    [/scheda|schede|allenament|workout|programm|serie|esecuzion/, 'dumbbell'],
    [/questionari|anamnesi|check.?in|domande|sondagg/, 'clipboard-check'],
    [/modell|template/, 'book-marked'],
    [/piani|piano/, 'clipboard-list'],
    [/gruppo|gruppi/, 'users-round'],
    [/collaborator|team/, 'handshake'],
    [/clienti|iscritti|utenti|persone/, 'users'],
    [/cliente|profilo|chi sei|anagrafic|dati personali/, 'user'],
    [/messagg|chat|conversazion|rispondi/, 'message-circle'],
    [/bacheca|novita|aggiornament|annunc/, 'megaphone'],
    [/community|comunita|spazi|discussion/, 'messages-square'],
    [/commenti|domande sugli|note e domande/, 'messages-square'],
    [/appuntament|agenda|prenotazion|videochiamat|disponibilit|orari/, 'calendar-clock'],
    [/calendari|ical|settimana|mese|giorno|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|\bdic\b|\bgen\b|\bfeb\b|in programma/, 'calendar-days'],
    [/mappa/, 'map'],
    [/obiettiv|esigenz|traguard/, 'target'],
    [/statistich|andament|grafic|risultati dei|report/, 'chart-line'],
    [/foto progress|foto storic/, 'camera'],
    [/progress|misurazion|composizione|massa grassa|peso\b|bilanc/, 'scale'],
    [/circonferenz|misure/, 'ruler'],
    [/foto/, 'camera'],
    [/video/, 'video'],
    [/sonno|dormit|ipnogramma/, 'bed'],
    [/recupero|hrv|cuore|frequenza|battit/, 'heart-pulse'],
    [/passi|camminat/, 'footprints'],
    [/strain|sforzo|intensita/, 'activity'],
    [/ciclo|mestrual/, 'venus'],
    [/esami|analisi|sangue|laboratorio|referti/, 'test-tube'],
    [/dati clinici|patologi|farmaci|terapi|allergi|clinic/, 'stethoscope'],
    [/dispositiv|wearable|oura|whoop|garmin|apple watch|withings|smartwatch/, 'watch'],
    [/abbonament|pagament|fattur|incass|prezzo|prezzi|listino|servizi e prezzi/, 'credit-card'],
    [/pacchett|offert|servizi|moduli\b|piano pro/, 'tag'],
    [/vetrina|negozio|shop|pagina pubblica/, 'store'],
    [/recension/, 'star'],
    [/trova il tuo coach|trova un coach|cerca coach/, 'search'],
    [/punti|badge|premi|classific/, 'award'],
    [/lezion|corso|impara|guida/, 'graduation-cap'],
    [/automazion|invii automatici|flusso|flussi|ricorrent|esecuzioni automatiche/, 'workflow'],
    [/segnal|avvis|attenzion|alert/, 'triangle-alert'],
    [/idee|segnalazion|propost|implementazion/, 'lightbulb'],
    [/bug|correzion|errori/, 'bug'],
    [/archivio|ex clienti|storico|versioni/, 'archive'],
    [/cartell|senza cartella/, 'folder'],
    [/file|allegat|document/, 'paperclip'],
    [/link|collegament/, 'link'],
    [/notific/, 'bell'],
    [/privacy|consens|gdpr|dati e sicurezza|sicurezza/, 'shield-check'],
    [/impostazion|preferenz|strumenti|configura/, 'settings'],
    [/marchio|logo|colori|aspetto|tema|personalizza/, 'palette'],
    [/app con il tuo logo|app online|app android|app iphone|installa/, 'smartphone'],
    [/firebase|google|apple|outlook|icloud/, 'globe'],
    [/indirizzo|intestazion|sede|contatti/, 'map-pin'],
    [/email|posta/, 'mail'],
    [/telefono|whatsapp/, 'phone'],
    [/invit|codice/, 'qr-code'],
    [/note|nota del coach|nota/, 'notebook-pen'],
    [/da fare|compiti|azioni|cose da fare|da compilare|da vedere|\btask\b/, 'list-checks'],
    [/completat|fatti|svolti/, 'circle-check'],
    [/tutti|tutte/, 'layout-grid'],
    [/finestre|riquadri|griglia/, 'layout-grid'],
    [/tabella/, 'table'],
    [/elenco|compatta|lista/, 'list'],
    [/per momento|orario/, 'clock'],
    [/per cliente/, 'user'],
    [/nuove|nuovi|da leggere/, 'inbox'],
    [/attivi|attive/, 'activity'],
    [/\b\d+\s*(mese|mesi|settiman|giorn|anno)/, 'calendar-days'],
    [/statistic|numeri/, 'chart-column'],
    [/aiuto|domande frequenti|faq|come funziona|dove trovo/, 'circle-help'],
    [/informativ|termini|info\b/, 'info'],
    [/partecipa|vuoi partecipare/, 'hand'],
    [/extra|altro|altri/, 'blocks'],
  ];

  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const pick = t => { t = norm(t); for (const [re, n] of R) if (re.test(t)) return n; return ''; };

  const css = document.createElement('style');
  css.textContent = `
svg.aic{width:1.1em;height:1.1em;flex:none;vertical-align:-.17em;margin-right:.42em;stroke-width:2.1}
.btn>svg.aic,.chip>svg.aic,button>svg.aic{margin-right:.4em}
svg.aicH{width:1.05em;height:1.05em;flex:none;vertical-align:-.12em;margin-right:.5em;padding:.3em;box-sizing:content-box;border-radius:.5em;background:var(--ice,#E7F1FD);color:var(--blu,#1572E8);stroke-width:2.1}
h1>svg.aicH{padding:.22em;border-radius:.4em}
svg.aicR{width:22px;height:22px;flex:none;padding:9px;box-sizing:content-box;border-radius:12px;background:var(--bg,#fff);color:var(--blu,#1572E8);margin-right:10px;stroke-width:2;align-self:center}
.hot>svg.aicK,.kpi>svg.aicK,button>svg.aicK{position:absolute;top:12px;right:12px;width:20px;height:20px;opacity:.85;margin:0}
.hot:has(>svg.aicK),.kpi:has(>svg.aicK),button:has(>svg.aicK){position:relative}
td>svg.aicA{width:18px;height:18px;padding:7px;border-radius:50%;background:var(--blu,#1572E8);color:var(--tx-onacc,#fff);vertical-align:middle;margin-right:10px;flex:none}
.tr-top{flex-wrap:wrap}.tr-top>.grow{min-width:min(220px,100%)}
table.lkCards td:first-child:has(>svg.aicA){justify-content:flex-start;align-items:center}
td>svg.aicA{min-width:18px;box-sizing:content-box}
.aicF{padding:0!important;overflow:hidden;background:#fff!important}.aicF>img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit}
.av.aicP{background-size:cover!important;background-position:center!important;color:transparent!important}
[data-theme=dark] svg.aicH,[data-theme=dark] svg.aicR,body.dark svg.aicH{background:color-mix(in srgb,var(--blu,#1572E8) 22%,transparent)}
`;
  document.head.appendChild(css);

  const EMO = /^[\s+]*(?:[\p{Extended_Pictographic}←-⇿☀-➿⬀-⯿✓✔✕✖×◎●○•›‹←→↑↓↻⟳]|[\u{1F000}-\u{1FAFF}])/u;
  const SKIP = 'nav,#nv,[data-noic],svg,input,textarea,select,[contenteditable],.ch-msgs,.ch-bub,.cvG,.cvE,.cvM,.mz,canvas,.plTb,.trQ,.aicX';
  const hasVis = e => !!e.querySelector('svg,img,canvas,video,picture,.av,.ic,.ico,.pic,i[class*=ic]');
  const lead = e => { // primo testo visibile dell'elemento (per capire se comincia già con un simbolo)
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n, s = '';
    while ((n = w.nextNode()) && s.length < 4) s += n.nodeValue.replace(/^\s+/, s ? '' : '');
    return s; };
  const pseudo = e => { const c = getComputedStyle(e, '::before').content; return c && c !== 'none' && c !== 'normal' && c !== '""' && c !== "''"; };

  function mark(e, n, cls) { if (!n || !ICONS[n]) return false; e.insertAdjacentHTML('afterbegin', svg(n, cls)); return true; }

  function doBtn(e) {
    if (e.closest(SKIP) || e.querySelector(':scope>svg.aic,:scope>svg.aicK') || hasVis(e)) return;
    const t = norm(e.textContent); if (t.length < 3 || EMO.test(lead(e)) || pseudo(e)) return;
    if (/^\d/.test(t) && (e.classList.contains('hot') || e.classList.contains('kpi') || e.closest('.kpis,.caK,.hotG,.arK'))) { // riquadri numerici della dashboard
      mark(e, pick(t.replace(/^[\d.,]+\s*/, '')) || 'activity', 'aicK'); return; }
    const n = pick(t); if (n) mark(e, n, 'aic');
  }
  function doHead(e) {
    if (e.closest(SKIP) || e.querySelector(':scope>svg') || hasVis(e)) return;
    const t = e.textContent; if (norm(t).length < 3 || EMO.test(lead(e))) return;
    // titolo che ha già sopra un'immagine o un'emoji grande (es. finestre "Novità dal tuo coach"): niente doppione
    for (let p = e.previousElementSibling, i = 0; p && i < 2; p = p.previousElementSibling, i++)
      if (p.matches('img,picture,svg:not([data-aic])') || p.querySelector('img,svg:not([data-aic])') || (EMO.test(p.textContent) && norm(p.textContent).length < 4)) return;
    if (e.parentElement && e.parentElement.closest('.caH,.cpI,.caI,.xph') ) return; // titolo col nome del cliente accanto alla foto
    const cs = getComputedStyle(e); if (cs.display.includes('flex') && cs.flexDirection.startsWith('column')) return;
    const n = pick(t) || (e.tagName === 'H1' ? '' : 'bookmark'); if (n) mark(e, n, 'aicH');
  }
  function doRow(e) {
    if (e.closest(SKIP) || e.querySelector(':scope>svg') || hasVis(e)) return;
    const t = e.textContent; if (EMO.test(lead(e)) || e.querySelector('input,label,.av') || (e.firstElementChild && e.firstElementChild.matches('button,.chk'))) return;
    if (getComputedStyle(e).display !== 'flex') return; // solo righe a riga singola: nelle griglie l'icona sposterebbe le colonne
    // le righe dei pasti iniziano con l'orario: l'icona la decide il nome del pasto
    mark(e, pick(t.replace(/^\s*\d{1,2}[:.]\d{2}/, '')) || 'circle-dot', 'aicR');
  }
  function doCell(e) { // prima colonna delle tabelle e dei riquadri clienti: icona persona
    if (e.closest(SKIP) || e.querySelector('svg,img,.av') || EMO.test(lead(e))) return;
    const tb = e.closest('table'); if (!tb || !/caT|cl\b|cpT/.test(tb.className)) return;
    if (!norm(e.textContent)) return; mark(e, 'user', 'aicA');
  }
  function doSum(e) {
    if (e.closest(SKIP) || e.querySelector('svg,img') || EMO.test(lead(e))) return;
    const n = pick(e.textContent) || 'circle-help'; e.insertAdjacentHTML('afterbegin', svg(n, 'aic'));
  }

  function doInl(e) { // nome del pasto nell'editor, opzioni dei menu: icona piccola in linea
    if (e.closest(SKIP) || e.querySelector('svg,img') || EMO.test(lead(e))) return;
    const n = pick(e.textContent); if (n) mark(e, n, 'aic');
  }

  // Foto reali degli alimenti generici (Wikimedia Commons, licenze libere: autore e licenza nel tooltip). Usate solo dove l'alimento
  // non ha già la sua foto di prodotto (Open Food Facts o caricata dal coach): sostituiscono l'emoji segnaposto.
  const FP = {"miele": ["c/cc/Runny_hunny.jpg", "Public domain", "Scott Bauer, USDA ARS"], "patate": ["a/ab/Patates.jpg", "Public domain", "Scott Bauer, USDA ARS"], "pomodoro": ["8/89/Tomato_je.jpg", "CC BY-SA 3.0", "Softeis"], "banana": ["d/de/Bananavarieties.jpg", "CC BY-SA 3.0", "TimothyPilgrim"], "zucchero": ["3/3c/Sucre_blanc_cassonade_complet_rapadura.jpg", "Public domain", "Romain Behar"], "verdure": ["2/24/Marketvegetables.jpg", "Copyrighted free use", "Jasper Greek Golangco"], "yogurt": ["2/2c/Labneh01.jpg", "Public domain", "Omernos"], "crackers": ["7/79/Crackers_with_herring_and_garlic_sauce.jpg", "CC BY-SA 2.0", "Giovanni JL"], "insalata": ["d/da/Iceberg_lettuce_in_SB.jpg", "CC BY 1.0", "Geographer"], "albume": ["4/44/Chicken_egg01_monovular.jpg", "CC BY 3.0", "miya"], "caffe": ["a/a5/Tazzina_di_caff%C3%A8_a_Ventimiglia.jpg", "CC BY-SA 4.0", "Lemone"], "pesce": ["1/19/Fish_stuffed_with_Thai_herbs.jpg", "Public domain", "Mattes"], "avena": ["9/97/Rolled_oats.jpg", "Public domain", "Hankwang"], "gallette": ["7/77/Puffed_Rice_Cakes.jpg", "Public domain", "BD2412"], "pane": ["4/46/Vegan_no-knead_whole_wheat_bread_loaf%2C_September_2010.jpg", "CC BY-SA 2.0", "Veganbaking.net"], "fagiolini": ["a/a0/French_beans_J1.JPG", "CC BY-SA 3.0", "Jamain"], "manzo": ["f/f4/Steak_with_shitaki_mushrooms.jpg", "Public domain", "Jon Sullivan"], "legumi": ["e/e7/Various_legumes.jpg", "Public domain", "Keith Weller, USDA ARS"], "zucchine": ["9/92/CSA-Striped-Zucchini.jpg", "Public domain", "Evan-Amos"], "olio": ["0/0e/Oliven_V1.jpg", "CC BY-SA 4.0", "Poyraz 72"], "mozzarella": ["5/57/Mozzarella_di_bufala3.jpg", "CC BY-SA 3.0", "Popo le Chien"], "prosciutto": ["1/15/Prosciutto_di_Parma%2C_ham_producing.jpg", "CC BY-SA 2.0", "Udo Schröter"], "pasta": ["0/0b/Pennelisce_closeup.png", "CC0", "Popo le Chien"], "soia": ["f/fc/004-soymilk.jpg", "CC BY-SA 2.0", "Kjokkenutstyr"], "formaggio": ["2/2f/International_cheese_platters.jpg", "CC BY 2.0", "Tim Reckmann"], "carote": ["a/a2/Vegetable-Carrot-Bundle-wStalks.jpg", "Public domain", "Evan-Amos"], "pizza": ["5/57/Neapolitan_pizza_at_Trappica_%2848701940197%29.jpg", "CC BY 2.0", "Bex Walton"], "latte": ["a/a5/Glass_of_Milk_%2833657535532%29.jpg", "CC BY 2.0", "NIAID"], "arachidi": ["1/11/2020-03-24_20_57_22_An_open_jar_of_Skippy_Creamy_Peanut_Butter_in_the_Dulles_section_of_Sterling%2C_Loudoun_County%2C_Virginia.jpg", "CC BY-SA 4.0", "Famartin"], "mandorle": ["3/37/Almonds_-_in_shell%2C_shell_cracked_open%2C_shelled%2C_blanched.jpg", "CC BY-SA 4.0", "Ivar Leidus"], "cioccolato": ["c/cd/Green_and_Black%27s_dark_chocolate_bar_2.jpg", "CC0", "Mx. Granger"], "fragole": ["4/4c/Garden_strawberry_%28Fragaria_%C3%97_ananassa%29_single2.jpg", "CC BY-SA 4.0", "Ivar Leidus"], "cornflakes": ["c/c3/Kellogg%27s_Corn_Flakes%2C_with_milk.jpg", "CC BY-SA 4.0", "Th78blue"], "parmigiano": ["d/d1/Parmigiano_Reggiano%2C_Italien%2C_Europ%C3%A4ische_Union.jpg", "CC BY-SA 4.0", "Naturpuur"], "bresaola": ["3/3a/Brisaula.jpg", "CC BY-SA 4.0", "Romano.massimiliano"], "frutta": ["3/35/Fruit_Platter-_Seasonal_Fruits.jpg", "CC BY 4.0", "Rotana"], "ricotta": ["f/ff/Ricotte_fresche.jpg", "CC0", "8w9d"], "uovo": ["3/3f/Huevo_frito.jpg", "CC BY-SA 4.0", "Horacio Cambeiro"], "mirtilli": ["1/15/Blueberries.jpg", "Public domain", "Oven Fresh"], "frutta_secca": ["f/f5/Mixed_nuts_small_white1.jpg", "CC BY-SA 3.0", "Melchoir"], "uvetta": ["7/7d/Raisins_01.jpg", "CC BY-SA 3.0", "Paweł Kuźniar"], "cetrioli": ["9/96/ARS_cucumber.jpg", "Public domain", "Stephen Ausmus, USDA ARS"], "pane_bianco": ["c/c7/Korb_mit_Br%C3%B6tchen.JPG", "CC BY-SA 3.0", "3268zauber"], "avocado": ["f/f2/Persea_americana_fruit_2.JPG", "CC BY-SA 3.0", "B.navez"], "zucca": ["5/5c/FrenchMarketPumpkinsB.jpg", "CC BY-SA 3.0", "Infrogmation of New Orleans"], "feta": ["2/28/Feta_Cheese.jpg", "CC BY-SA 2.5", "JJ Harrison"], "peperoni": ["8/85/Green-Yellow-Red-Pepper-2009.jpg", "CC BY-SA 3.0", "Kham Tran"], "fiocchi_latte": ["1/16/Cottagecheese200px.jpg", "CC BY-SA 3.0", "Fastily"], "tofu": ["0/03/Japanese_SilkyTofu_%28Kinugoshi_Tofu%29.JPG", "CC BY-SA 3.0", "DryPot"], "skyr": ["2/2c/Skyr.is_me%C3%B0_vanillu.jpg", "CC BY-SA 4.0", "Schnee"], "frittata": ["b/b1/FoodOmelete.jpg", "Public domain", "Renee Comet"], "melanzane": ["7/76/Solanum_melongena_24_08_2012_%281%29.JPG", "CC BY-SA 3.0", "Joydeep"], "cotto": ["a/a9/Ham_%284%29.jpg", "Public domain", "Renee Comet"], "hummus": ["b/bf/Lebanese_style_hummus.jpg", "CC BY 3.0", "Beyrouthhh"], "granola": ["9/94/Granola%2C_yogurt%2C_fruit._%2816696981528%29.jpg", "CC BY 2.0", "Arnold Gatilao"], "pistacchi": ["b/b5/Pistachio_vera.jpg", "CC BY 2.0", "THOR"], "barretta": ["5/55/Three_protein_bars.jpg", "CC0", "Mx. Granger"], "riso": ["d/d6/Meshi_001.jpg", "CC0", "Ocdp"], "burro": ["d/d3/%C5%A0v%C3%A9dsk%C3%BD_kol%C3%A1%C4%8D_naruby_904_%28cropped%29.JPG", "CC BY-SA 3.0", "Matěj Baťha"], "lenticchie": ["f/f5/3_types_of_lentil.png", "CC BY-SA 2.5", "Justinc"], "couscous": ["0/0c/Moroccan_cuscus%2C_from_Casablanca%2C_September_2018.jpg", "CC BY-SA 4.0", "Lmmima"], "grana": ["0/03/Grana_Padano_DOP_Riserva.jpg", "CC BY-SA 4.0", "Claudia Castaldi"], "arancia": ["e/e3/Oranges_-_whole-halved-segment.jpg", "CC BY-SA 4.0", "Ivar Leidus"], "noci": ["b/b2/Walnuts_-_whole_and_open_with_halved_kernel.jpg", "CC BY-SA 4.0", "Ivar Leidus"], "funghi": ["1/18/Edible_fungi_in_basket_2009_G1_%28cropped%29.jpg", "Public domain", "George Chernilevsky"], "acqua": ["c/ce/Water_Bottle_%2851308317077%29.jpg", "CC0", "Alabama Extension"]};
  const FR = [
    [/burro d.arachidi|burro di arachidi|burro di frutta secca|crema di arachidi|peanut butter/, 'arachidi'],
    [/barrett/, 'barretta'],
    [/fiocchi di latte|cottage/, 'fiocchi_latte'],
    [/fiocchi di mais|corn ?flakes|cheerios|coco pops|cereale zuccherat/, 'cornflakes'],
    [/granola|muesli/, 'granola'],
    [/avena|porridge/, 'avena'],
    [/gallett/, 'gallette'],
    [/cracker|grissin/, 'crackers'],
    [/cous ?cous/, 'couscous'],
    [/\briso\b|basmati|cereali o pseudocereali|^cereali\b/, 'riso'],
    [/pasta|penne|spaghett|fusilli|rigatoni|maccheron/, 'pasta'],
    [/pane.*(integrale|segale|cereali)|integrale.*pane/, 'pane'],
    [/pane|pancarr|pan bauletto|panino|focaccia/, 'pane_bianco'],
    [/patat/, 'patate'],
    [/albume/, 'albume'],
    [/frittata|omelette/, 'frittata'],
    [/\buov/, 'uovo'],
    [/skyr/, 'skyr'],
    [/yogurt/, 'yogurt'],
    [/latte di soia|bevanda (vegetale )?di soia|soy ?milk/, 'soia'],
    [/parmigiano/, 'parmigiano'],
    [/grana/, 'grana'],
    [/mozzarell/, 'mozzarella'],
    [/\bfeta\b/, 'feta'],
    [/ricotta/, 'ricotta'],
    [/\blatte\b/, 'latte'],
    [/formagg/, 'formaggio'],
    [/bresaola/, 'bresaola'],
    [/prosciutto cotto|\bcotto\b/, 'cotto'],
    [/prosciutto|crudo/, 'prosciutto'],
    [/manzo|bistecca|carne rossa|vitello|hamburger/, 'manzo'],
    [/salmon|merluzz|pesce|tonno|orata|branzino|spigola|sgombro|sogliola/, 'pesce'],
    [/\bolio\b/, 'olio'],
    [/\bburro\b/, 'burro'],
    [/frutta secca|oleaginos|noci miste/, 'frutta_secca'],
    [/\bnoci\b/, 'noci'],
    [/mandorl/, 'mandorle'],
    [/pistacch/, 'pistacchi'],
    [/uvett|uva passa/, 'uvetta'],
    [/banan/, 'banana'],
    [/fragol/, 'fragole'],
    [/mirtill/, 'mirtilli'],
    [/arance|arancia|mandarin/, 'arancia'],
    [/avocado/, 'avocado'],
    [/frutta/, 'frutta'],
    [/fagiolini/, 'fagiolini'],
    [/zucchin/, 'zucchine'],
    [/insalata|lattuga|valeriana|rucola/, 'insalata'],
    [/pomodor/, 'pomodoro'],
    [/carot/, 'carote'],
    [/peperon/, 'peperoni'],
    [/melanzan/, 'melanzane'],
    [/cetriol/, 'cetrioli'],
    [/\bzucca\b/, 'zucca'],
    [/funghi/, 'funghi'],
    [/verdur|ortaggi/, 'verdure'],
    [/lenticchie/, 'lenticchie'],
    [/hummus/, 'hummus'],
    [/tofu/, 'tofu'],
    [/legumi|fagioli|ceci\b/, 'legumi'],
    [/cioccolat/, 'cioccolato'],
    [/miele/, 'miele'],
    [/zucchero|saccarosio/, 'zucchero'],
    [/pizza/, 'pizza'],
    [/^caffe(?!.*orzo)|caffe' bar|espresso/, 'caffe'],
    [/^acqua/, 'acqua']
  ];
  const FEMO = /^(🍗|🐟|🥚|🧀|🍚|🍞|🥔|🫘|🍎|🥦|🫒|🥜|🍫|🥤|🍕|🍲|🍽️|🍽)$/u;
  const foodPic = name => { const t = norm(name); if (!t || /whey|proteine in polvere|integrator|prozis|caseine/.test(t)) return null;
    let best = null, bi = 1e9; for (const [re, k] of FR) { const m = re.exec(t); if (m && m.index < bi) { bi = m.index; best = k; } } // vince la parola che viene prima nel nome
    if (best) { const [p, lic, a] = FP[best]; const f = p.split('/').pop();
      return { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + p + '/250px-' + f, credit: 'Foto indicativa: ' + a + ', ' + lic + ', Wikimedia Commons' }; }
    return null; };
  function doFood(e) {
    if (e.dataset.aicf || e.querySelector('img') || !FEMO.test(e.textContent.trim())) return;
    const box = e.parentElement; if (!box) return; const b = [...box.querySelectorAll('b')].find(x => !e.contains(x)); if (!b) return;
    const pic = foodPic(b.textContent); e.dataset.aicf = '1'; if (!pic) return;
    const emo = e.textContent.trim(); e.classList.add('aicF'); e.title = pic.credit;
    const im = new Image(); im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = pic.url;
    im.onerror = () => { e.classList.remove('aicF'); e.textContent = emo; };
    e.textContent = ''; e.appendChild(im);
  }
  const SEL = {
    btn: 'button.btn,a.btn,button.chip,a.chip,button.hot,button.kpi,.lkTabs button,[role=tab],.tabs button,.seg button,.cpTabs button,.caTabs button,.lkM>button,.caSeg>button,.fbK>button,.xseg>button,.tr-tabs>button,.stK>button,.nseg>button,.cg-seg>button,.bzT>button,.bt>button,.cvT>button,.caK>button,.arK>button,.cpBox button,.plPg button,.trTabs>button,.pl-tabs>button',
    head: 'h1,h2,h3',
    row: '.row',
    cell: 'table.caT td:first-child,table.cl td:first-child,table.cpT td:first-child',
    sum: 'summary',
    inl: '.plMh .g>b,.xopt>button,.lkCard h3',
    food: 'span.ic,span.dyIc,div.ic,.lkTile .im',
  };
  let busy = false;
  function scan(root) {
    root = root && root.querySelectorAll ? root : document;
    try {
      root.querySelectorAll(SEL.btn).forEach(doBtn);
      root.querySelectorAll(SEL.head).forEach(doHead);
      root.querySelectorAll(SEL.row).forEach(doRow);
      root.querySelectorAll(SEL.cell).forEach(doCell);
      root.querySelectorAll(SEL.sum).forEach(doSum);
      root.querySelectorAll(SEL.inl).forEach(doInl);
      root.querySelectorAll(SEL.food).forEach(doFood);
      photos(root);
    } catch (e) { console.warn('[icone]', e); }
  }
  let pend = new Set(), raf = 0;
  const flush = () => { raf = 0; busy = true; const roots = [...pend]; pend.clear();
    for (const r of roots) if (r.isConnected) scan(r.parentElement || r);
    busy = false; };
  const mo = new MutationObserver(list => {
    if (busy) return;
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeType === 1) { if (n.matches && n.matches('svg.aic,svg.aicH,svg.aicR,svg.aicK,svg.aicA')) continue; pend.add(n); }
      else if (n.nodeType === 3 && m.target.nodeType === 1) pend.add(m.target);
    }
    if (pend.size && !raf) raf = requestAnimationFrame(flush);
  });

  // Foto reali dei clienti al posto delle iniziali (solo lato coach, solo se il cliente ha caricato la foto)
  const PH = { map: null, loading: null };
  async function loadPhotos() {
    const d = window.DC || {}; if (!d.sb || !d.me || !d.prof || d.prof.role !== 'pro') return null;
    const r = await d.sb.from('profiles').select('id,name,avatar_path').eq('pro_id', d.me.id).not('avatar_path', 'is', null);
    const rows = (r.data || []).filter(x => x.avatar_path && x.name); if (!rows.length) return {};
    const s = await d.sb.storage.from('files').createSignedUrls(rows.map(x => x.avatar_path), 3600 * 6);
    const m = {}; (s.data || []).forEach((u, i) => { if (u && u.signedUrl) m[norm(rows[i].name)] = u.signedUrl; });
    return m;
  }
  function photos(root) {
    if (!PH.map || (window.CLX && window.CLX.on())) return; // clienti.js gestisce foto e avatar scelti
    root.querySelectorAll('.av:not(.aicP)').forEach(a => {
      const box = a.parentElement; if (!box) return;
      const b = box.querySelector('b,h1,strong'); const nm = norm(b ? b.textContent : '');
      let url = PH.map[nm]; if (!url) for (const k in PH.map) if (nm && (nm.startsWith(k + ' ') || nm.includes(' ' + k) || nm.includes(k))) { url = PH.map[k]; break; }
      if (url) { a.style.backgroundImage = `url("${url}")`; a.classList.add('aicP'); }
    });
  }
  addEventListener('dc-auth', () => {
    PH.map = null; const d = window.DC || {}; if (!d.prof || d.prof.role !== 'pro') return;
    clearTimeout(PH.t); PH.t = setTimeout(() => loadPhotos().then(m => { PH.map = m || {}; if (Object.keys(PH.map).length) photos(document); }).catch(() => {}), 1500);
  });

  function start() { scan(document); mo.observe(document.body, { childList: true, subtree: true, characterData: false }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.AIC = { svg: n => svg(n), pick, scan, foodPic, ICONS };
})();
