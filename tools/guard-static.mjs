// Controllo veloce (senza browser) che le funzioni protette ci siano ancora nel codice.
// Uso: node tools/guard-static.mjs   → esce con errore e dice cosa manca.
// L'elenco completo e il perché: docs/FUNZIONI-PROTETTE.md
import { readFileSync, existsSync } from 'node:fs';
const W = p => { const f = new URL('../web/' + p, import.meta.url); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };
const idx = W('index.html');
let fail = 0;
const need = (cond, msg) => { console.log((cond ? 'OK  ' : 'ERR ') + msg); if (!cond) fail++; };

// Allenamento cliente (PR 228, ripristino PR 315)
const train = W('train.js'), exlib = W('exlib.js'), pagetop = W('pagetop.js'), perf = W('perf.js');
need(/data-go="\$\{k \+ 1\}">Prossimo esercizio/.test(train), 'Allenamento: tasto «Prossimo esercizio ›» in ogni scheda esercizio (train.js)');
need(/data-go="-1">Tutti gli esercizi/.test(train), 'Allenamento: tasto «Tutti gli esercizi» (train.js)');
need(/class="tr-ex" data-k="\$\{k\}"\$\{k === exK \? '' : ' hidden'\}/.test(train), 'Allenamento: tutte le schede esercizio nel DOM, nascoste tranne quella aperta (serve a Prossimo esercizio)');
need(!/if \(!det\) return ''/.test(train), 'Allenamento: le schede esercizio non vanno tolte in vista riquadri');
need(/function toEx\(/.test(train), 'Allenamento: toEx (apre esercizio con titolo in alto e video che parte)');
need(/tr-tech/.test(train), 'Allenamento: descrizione tecnica dell\'esercizio');
need(/function drStart|drStart\s*=/.test(exlib) && /drFill/.test(exlib), 'Video Drive: avvio automatico dei riquadri visibili (exlib.js drStart/drFill)');
need(/typeof u === 'string'/.test(exlib.match(/const urlOf[^\n]*/)?.[0] || ''), 'Video: urlOf tratta le stringhe come indirizzi (una stringa ha .link() nativo)');
need(/\.tr-ex,\.tr-fold,\.tr-tiles,\.tr-tile,\[data-pt-keep\]/.test(pagetop), 'pagetop.js non sposta né cancella pulsanti dentro gli esercizi ([data-pt-keep])');
need(!/gate\(live, function \(\) \{ return network\(input, init, info, timeoutMs\)/.test(perf), 'perf.js: le letture senza cache non restano in coda dietro ai rinfreschi (blocchi bianchi)');

// Vocali in chat (Davide 27/12)
need(/closest\('\.tr-vid \[data-play\]'\)/.test(exlib), 'Vocali in chat: il lettore dei video esercizi non tocca il tasto ▶ dei vocali (exlib.js)');

// Esci sempre raggiungibile (18/12: Davide bloccato nel profilo cliente su telefono)
need(W('mobtop.js').includes('data-mt="account"') && W('mobtop.js').includes('mobCli'), 'Esci: avatar account in barra superiore cliente/pro telefono');
need(/data-a="out"/.test(W('account.js')) && /Esci e cambia account|Esci/.test(W('account.js')), 'Esci: finestra account con «Esci» (account.js)');
need(/mmOut/.test(W('mobtop.js')), 'Esci: voce «Esci» nel menu ☰ del pro su telefono (mobtop.js)');

// Ogni video compresso prima di partire (Davide 25/12)
need(/VIDSHRINK\.wrap\(sb\)/.test(W('chat.js')) && /VIDSHRINK\.smart\(/.test(W('vidup.js')) && W('vendor/mediabunny/mediabunny-1.66.8.js').length > 5e5, 'Video: compressione di ogni video prima del caricamento (vidshrink.js smart/wrap)');

// Tutto ciò che il cliente segna resta (Davide 27/12)
need(/src="\/savelive\.js/.test(idx) && idx.indexOf('/savelive.js') < idx.indexOf('/train.js') && /pagehide/.test(W('savelive.js')), 'Salvataggio automatico: savelive.js caricato prima di train.js');

// Vedi come cliente (PR 225)
need(/src="\/viewas\.js/.test(idx), 'Vedi come cliente: viewas.js caricato in index.html');
need(/data-a="viewas:\$\{c\.id\}"/.test(W('coachapp.js')), 'Vedi come cliente: pulsante nella scheda cliente (coachapp.js)');

// Moduli che non devono sparire da index.html
for (const m of ['exlib', 'train', 'pstate', 'microcp', 'exswap', 'planmsg', 'plansched', 'pname', 'holdmic', 'fchat', 'cnlink', 'outclose', 'globalhist', 'elcolor', 'fold', 'copymsg', 'navsearch', 'plancat', 'fotoprog', 'compiti', 'mini', 'gami', 'warmup', 'assist', 'notif', 'nbadge', 'bell', 'quickreply', 'coachpop', 'msglink'])
  if (existsSync(new URL('../web/' + m + '.js', import.meta.url)) || /pstate|microcp|exswap/.test(m)) need(new RegExp('src="/' + m + '\\.js').test(idx), `modulo ${m}.js caricato in index.html`);

console.log(fail ? `\n${fail} funzioni protette mancanti: vedi docs/FUNZIONI-PROTETTE.md` : '\nTutte le funzioni protette ci sono.');
process.exit(fail ? 1 : 0);
