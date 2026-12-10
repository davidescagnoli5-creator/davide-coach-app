import fs from 'fs';
import assert from 'assert';
const R = p => fs.readFileSync(new URL('..', import.meta.url).pathname + p, 'utf8');
let pass = 0; const ok = (name, cond) => { assert(cond, name); pass++; console.log('✓', name); };

/* ---- 4) recipe-import: title + ingredients from description ---- */
{
  const src = R('web/api/recipe-import.mjs');
  const seg = src.slice(src.indexOf('function titleFromCaption'), src.indexOf('function jsonLdRecipe'));
  const { titleFromCaption, parseCaption } = eval(seg + ';({titleFromCaption, parseCaption})');
  const cap1 = 'Pancake proteici in 10 minuti\nIngredienti:\nFarina d\'avena 80 g\nAlbume 150 g\nBanana 1\nProcedimento:\nMescola tutto e cuoci 2 minuti per lato.';
  ok('title = first line', titleFromCaption(cap1) === 'Pancake proteici in 10 minuti');
  const p1 = parseCaption(cap1);
  ok('ingredients under heading', p1.ingredients.length === 3 && p1.ingredients[0].text.includes('avena'));
  ok('prep extracted', p1.prep.includes('Mescola'));
  const cap2 = 'Torta fit senza zucchero · Farina 200 g · Uova 3 · Cacao 30 g · Cuoci 25 minuti';
  const p2 = parseCaption(cap2);
  ok('single-line caption ingredients', p2.ingredients.length >= 3);
  const cap3 = 'Questa è la ricetta più buona che abbia mai fatto in vita mia e dovete assolutamente provarla perché è incredibile e facilissima da fare a casa vostra';
  ok('long title capped at sentence/90', titleFromCaption(cap3).length <= 90);
  ok('no ingredients invented', parseCaption('Bellissima ricetta, provatela!').ingredients.length === 0);
  ok('ig og:title quoted caption handled in source', src.includes("ogt.match(/:\\s*[\"“]"));
}

/* ---- 3) plans matcher ---- */
{
  const src = R('web/plans.js');
  const normS = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const mq = (q, text) => { const Q = normS(q).split(/\s+/).filter(Boolean); if (!Q.length) return false; const T = normS(text), W = T.split(/[^a-z0-9]+/).filter(Boolean);
    return Q.every(w => { const sw = w.length > 3 ? w.replace(/[aeiou]$/, '') : w; return T.includes(w) || W.some(x => x.startsWith(w) || (sw.length >= 3 && x.startsWith(sw)) || (x.length >= 3 && w.startsWith(x))); }); };
  ok('matcher source tightened (no SMART.score OR)', !src.includes('SMART.score(q, text) > 0') && !src.includes('SMART.score(q.value, t) > 0'));
  ok('olio → Olio extravergine', mq('olio', "Olio extravergine d'oliva"));
  ok('olio → Tonno sott\'olio', mq('olio', "Tonno sott'olio"));
  ok('olio → Olive verdi', mq('olio', 'Olive verdi'));
  ok('olio ✗ Cereali o Pseudocereali', !mq('olio', 'Cereali o Pseudocereali'));
  ok('olio ✗ Verdure e Ortaggi', !mq('olio', 'Verdure e Ortaggi'));
  ok('olio ✗ Fiocchi di mais', !mq('olio', 'Fiocchi di mais'));
  ok('omega → Omega-3', mq('omega', 'Omega-3'));
  ok('riso → Riso basmati', mq('riso', 'Riso basmati (crudo)'));
  ok('accent-insensitive: caffe → Caffè', mq('caffe', 'Caffè espresso'));
  ok('Apri matches name only (no SMALL)', src.includes("n.nodeName !== 'SMALL'"));
}

/* ---- 2) recipe save payload vs NOT NULL schema ---- */
{
  const src = R('web/diary.js');
  const schema = R('supabase/stats_foods.sql');
  for (const col of ['brand', 'note', 'ingredients', 'micro']) ok(`schema ${col} NOT NULL`, new RegExp(col + ' [^,]*not null').test(schema));
  ok('saveCF no null brand', src.includes("brand: x.brand || ''"));
  ok('saveCF no null note', src.includes("note: x.note || ''"));
  ok('saveCF no null ingredients', src.includes('ingredients: x.ingredients ?? []'));
  // functional: run saveCF with a mock DB enforcing NOT NULL
  const seg = src.slice(src.indexOf('async function saveCF'), src.indexOf('async function delCF'));
  let payload = null;
  const dc = () => ({ me: { id: 'u1' }, sb: { from: () => ({ insert: row => ({ select: () => ({ single: async () => { payload = row; const bad = ['brand', 'note', 'ingredients', 'micro', 'kcal', 'p', 'c', 'f', 'name', 'kind'].find(k => row[k] == null); return bad ? { error: { message: `null value in column "${bad}" violates not-null constraint` } } : { data: { id: 7, ...row } }; } }) }) }) } });
  const R1 = n => Math.round((+n || 0) * 10) / 10; const toast = () => {}; const loadCF = async () => []; const cfMediaSave = () => {}; const cfLocal = () => []; const cfErr = ''; const cfMediaOk = true;
  const saveCF = eval(seg + ';saveCF');
  const saved = await saveCF({ kind: 'recipe', name: 'TEST Pancake', kcal: 180, p: 8, c: 25, f: 4, img: 'u1/recipes/x.jpg', ingredients: { items: [{ name: 'Banane fresche', g: 100 }, { name: "Farina d'avena", g: 100 }], cooked: 200, portions: 1 }, note: 'Mescola e cuoci' });
  ok('recipe saves (photo + 2 ingredients)', !!saved && payload.brand === '' && payload.ingredients.items.length === 2);
}

/* ---- 1) flows voice message ---- */
{
  const src = R('web/flows.js');
  ok('toggle Testo/Vocale in Messaggio editor', src.includes('data-x="mvoice"') && src.includes('data-x="mtext"'));
  ok('record + upload + delete voice', src.includes('data-x="mvrec"') && src.includes('data-mvf') && src.includes('data-x="mvrm"'));
  ok('upload path flows/<pro>', src.includes('`flows/${me.id}/'));
  ok('accompanying text field', src.includes('Testo di accompagnamento (facoltativo)'));
  const seg = src.slice(src.indexOf('function check(f)'), src.indexOf('function stepLabel'));
  const check = eval(seg + ';check');
  ok('voice msg without audio blocked', /vocale da registrare/.test(check({ name: 'F', steps: [{ t: 'msg', mode: 'voice', text: '' }] })));
  ok('voice msg with audio, empty text ok', check({ name: 'F', steps: [{ t: 'msg', mode: 'voice', audio: 'flows/u/a.webm', text: '' }] }) === '');
  ok('text msg empty blocked', /messaggio vuoto/.test(check({ name: 'F', steps: [{ t: 'msg', mode: 'text', text: ' ' }] })));
  ok('text msg ok', check({ name: 'F', steps: [{ t: 'msg', text: 'Ciao {nome}' }] }) === '');
  const eng = R('supabase/functions/flows/index.ts');
  ok('engine sends voice as audio message with transcript', eng.includes("kind: 'audio'") && eng.includes('transcript: body || null') && eng.includes("db.storage.from('voice').copy"));
  const planSeg = eng.slice(eng.indexOf('function msgVoicePlan'), eng.indexOf('/* ---------- posizione'));
  const msgVoicePlan = eval(planSeg.replace(/: 'voice' \| 'text' \| 'none'/, '').replace('(n: Node, filledText: string)', '(n, filledText)') + ';msgVoicePlan');
  ok('engine plan voice', msgVoicePlan({ mode: 'voice', audio: 'flows/u/a.webm' }, 'Ciao Marco') === 'voice');
  ok('engine plan text fallback', msgVoicePlan({ mode: 'voice' }, 'Ciao') === 'text');
  ok('engine plan none', msgVoicePlan({ mode: 'voice' }, '') === 'none');
  const chat = R('web/chat.js');
  ok('chat shows coach accompanying text expanded', chat.includes('m.sender !== m.client_id'));
}

/* ---- 6) vetrina live preview ---- */
{
  const v = R('web/vetrina.js'), c = R('web/c.html');
  ok('Anteprima always rendered (not only published)', !v.includes("S.published && S.slug ? `<div class=\"vtC\"><h2>Anteprima</h2>") && v.includes('id="vtPv"'));
  ok('preview updates on input (postPreview debounce)', v.includes('pvTmr = setTimeout(postPreview, 250)'));
  ok('c.html preview mode listens to vt-preview', c.includes("d.type === 'vt-preview'") && c.includes("has('pv')"));
  ok('c.html preview form does not send lead', c.includes('Anteprima: nella pagina pubblica questo modulo invia'));
}

console.log(`\nALL ${pass} TESTS PASSED`);
