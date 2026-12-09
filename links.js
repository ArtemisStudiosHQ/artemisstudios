// Gateway links on every public page, including ones drawn later (the Artemis POS project page).
// With a gateway address in site-config.js, the links go there.
// Without one, they stay only if this same server runs the gateway (START WEBSITE.command does);
// on a files-only host such as GitHub Pages they are removed, so nobody lands on a missing page.
import { GATEWAY_URL } from './site-config.js';

const SELECTOR = 'a[href="/gateway/"]';
const base = String(GATEWAY_URL || '').trim().replace(/\/+$/, '');
let state = base ? 'on' : 'unknown';

const apply = root => {
  if (state === 'unknown') return;
  const found = root.matches?.(SELECTOR) ? [root] : [...(root.querySelectorAll?.(SELECTOR) || [])];
  found.forEach(link => {
    if (base) link.href = `${base}/gateway/`;
    else if (state === 'off') (link.closest('[data-gateway-block]') || link).remove();
  });
};

new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(node => { if (node.nodeType === 1) apply(node); })))
  .observe(document.body, { childList: true, subtree: true });

if (base) apply(document);
else {
  fetch('/api/health', { cache: 'no-store' })
    .then(response => (response.ok ? response.json() : null))
    .catch(() => null)
    .then(health => { state = health?.ok ? 'on' : 'off'; apply(document); });
}
