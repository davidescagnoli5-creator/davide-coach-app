/* Link cliccabili nelle bolle assistente e Coach AI (r374).
   Le risposte possono contenere URL https in testo semplice: qui diventano
   collegamenti veri, senza interpretare altro HTML e senza toccare pulsanti,
   allegati o link gia' presenti. */
(function () {
  if (typeof window === 'undefined' || window.ASLINK) return;
  const URL_RE = /https:\/\/[^\s<>"']+/g;

  function cleanUrl(raw) {
    let url = String(raw || '');
    let tail = '';
    while (url) {
      const last = url.slice(-1);
      const opens = (url.match(/\(/g) || []).length;
      const closes = (url.match(/\)/g) || []).length;
      const openBrackets = (url.match(/\[/g) || []).length;
      const closeBrackets = (url.match(/\]/g) || []).length;
      if (/[.,;:!?]/.test(last) || '»”’'.includes(last) ||
          (last === ')' && closes > opens) ||
          (last === ']' && closeBrackets > openBrackets)) {
        tail = last + tail;
        url = url.slice(0, -1);
      } else break;
    }
    return { url, tail };
  }

  function split(text) {
    const source = String(text == null ? '' : text);
    const parts = [];
    let at = 0;
    for (const match of source.matchAll(URL_RE)) {
      const { url, tail } = cleanUrl(match[0]);
      if (!url) continue;
      if (match.index > at) parts.push({ text: source.slice(at, match.index) });
      parts.push({ url });
      if (tail) parts.push({ text: tail });
      at = match.index + match[0].length;
    }
    if (at < source.length) parts.push({ text: source.slice(at) });
    return parts;
  }

  function linkify(root) {
    if (!root || root.nodeType !== 1) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.includes('https://')) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || parent.closest('a,button,script,style,textarea,input,select,option')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const parts = split(node.nodeValue);
      if (!parts.some(part => part.url)) return;
      const fragment = document.createDocumentFragment();
      parts.forEach(part => {
        if (!part.url) {
          fragment.appendChild(document.createTextNode(part.text));
          return;
        }
        const a = document.createElement('a');
        a.href = part.url;
        a.textContent = part.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.style.color = 'inherit';
        a.style.textDecoration = 'underline';
        a.style.overflowWrap = 'anywhere';
        fragment.appendChild(a);
      });
      node.replaceWith(fragment);
    });
  }

  function scan(scope) {
    if (!scope) return;
    if (scope.nodeType === 1 && scope.matches('.asMs,.ch-m')) linkify(scope);
    if (scope.querySelectorAll) scope.querySelectorAll('.asMs,.ch-m').forEach(linkify);
  }

  window.ASLINK = { linkify, scan, split };
  scan(document);
  new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      if (mutation.type === 'characterData') {
        const bubble = mutation.target.parentElement &&
          mutation.target.parentElement.closest('.asMs,.ch-m');
        if (bubble) linkify(bubble);
        return;
      }
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === 1) scan(node);
        else if (node.nodeType === 3 && node.parentElement) {
          const bubble = node.parentElement.closest('.asMs,.ch-m');
          if (bubble) linkify(bubble);
        }
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();
