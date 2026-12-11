import { esc, faqMarkup, guideHref, GUIDE_KINDS, projectHref, loadLocal, loadOnline } from './catalog.js?v=20261211g';

// Every app's guides and questions in one place, with a search box. All of it comes from the Studio Portal.
const root = document.querySelector('#help-root');
const search = document.querySelector('#help-search');
let projects = [];

const matches = (text, words) => words.every(w => text.includes(w));

function render() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  const withHelp = projects.filter(p => p.guides.length || p.faqs.length);
  if (!withHelp.length) {
    root.innerHTML = '<p class="help-empty">Guides and answers will appear here soon. In the meantime, <a href="contact.html">send us a message</a>.</p>';
    return;
  }
  const sections = withHelp.map(p => {
    const guides = p.guides.filter(g => matches(`${g.title} ${g.summary || ''} ${p.name} ${g.steps.map(s => `${s.title || ''} ${s.text || ''}`).join(' ')}`.toLowerCase(), words));
    const faqs = p.faqs.filter(f => matches(`${f.question} ${f.answer} ${f.topic || ''} ${p.name}`.toLowerCase(), words));
    if (!guides.length && !faqs.length) return '';
    return `<section class="help-app" aria-labelledby="help-${esc(p.id)}">
      <a class="help-app-head" href="${projectHref(p)}">
        <span class="help-app-art">${p.artwork ? `<img src="${esc(p.artwork)}" alt="">` : esc(p.glyph || '✳')}</span>
        <h2 id="help-${esc(p.id)}">${esc(p.name)}</h2>
      </a>
      ${guides.length ? `<div class="guide-grid">${guides.map(g => `<a class="guide-card" href="${guideHref(p, g)}">
          <span class="guide-kind">${esc(GUIDE_KINDS[g.kind] || 'Guide')}</span>
          <b>${esc(g.title)}</b>
          ${g.summary ? `<span class="guide-summary">${esc(g.summary)}</span>` : ''}
          <span class="guide-meta">${g.steps.length} step${g.steps.length === 1 ? '' : 's'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
        </a>`).join('')}</div>` : ''}
      ${faqs.length ? `<div class="faq-block"><h3 class="faq-heading">Questions people ask</h3>${faqMarkup(faqs, 4)}</div>` : ''}
    </section>`;
  }).join('');
  root.innerHTML = sections || `<p class="help-empty">Nothing matches “${esc(search.value)}”. Try fewer words, or <a href="contact.html">ask us directly</a>.</p>`;
  // While searching, open the matching answers so the result is visible straight away.
  if (words.length) root.querySelectorAll('details.faq').forEach(d => { d.open = true; });
}

search.addEventListener('input', render);

(async () => {
  projects = await loadLocal();
  render();
  const online = await loadOnline();
  if (online) { projects = online; render(); }
})();
