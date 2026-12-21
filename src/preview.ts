// Runs inside the preview iframe (sandbox="allow-scripts", no allow-same-origin: opaque origin).
// Gets the learner's HTML from the parent and shows it. Its own CSP blocks every script except
// this file, so learner <script> tags and on* handlers never run. Links don't navigate.
const STRIP = 'script, iframe, frame, object, embed, base, link, meta, form, portal';

window.addEventListener('message', (ev: MessageEvent) => {
  if (ev.source !== window.parent) return;
  const m = ev.data as { type?: string; html?: string };
  if (m?.type !== 'render' || typeof m.html !== 'string' || m.html.length > 100_000) return;
  const doc = new DOMParser().parseFromString(m.html, 'text/html');
  doc.querySelectorAll(STRIP).forEach((e) => e.remove());
  doc.querySelectorAll('*').forEach((e) => {
    for (const a of [...e.attributes]) if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name);
  });
  document.head.replaceChildren(...[...doc.head.childNodes].map((n) => document.importNode(n, true)));
  document.body.replaceChildren(...[...doc.body.childNodes].map((n) => document.importNode(n, true)));
});

document.addEventListener('click', (e) => {
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a) return;
  const href = a.getAttribute('href') ?? '';
  e.preventDefault();
  if (href.startsWith('#') && href.length > 1) document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
});

window.parent.postMessage({ type: 'preview-ready' }, '*');
