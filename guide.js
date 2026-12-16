import { esc, richText, videoCard, wireVideos, guideHref, GUIDE_KINDS, projectHref, loadLocal, loadOnline, pagesReady, guidePageFor } from './catalog.js?v=20261216c';

// One guide: /guide.html?p=<project id>&g=<guide slug>. Guides are written in the Studio Portal.
const params = new URLSearchParams(location.search);
const root = document.querySelector('#guide-root');
// guide.html?p=…&g=… or a guide's own page, which names its guide on the box.
const projectId = params.get('p') || root.dataset.p || '';
const slug = params.get('g') || root.dataset.g || '';
const back = document.querySelector('#guide-back');

const ARROW_LEFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
const ARROW_RIGHT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

// All links on a guide or a step. Falls back to the single video_url older saves had.
const links = x => x.videos || (x.video_url ? [x.video_url] : []);

function render(project, guide) {
  const index = project.guides.indexOf(guide);
  const prev = project.guides[index - 1], next = project.guides[index + 1];
  const steps = guide.steps;
  document.title = `${guide.title} — Artemis Studios`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', guide.summary || `${guide.title}, a guide for ${project.name}.`);
  back.href = `${projectHref(project)}#help`;
  back.lastChild.textContent = project.name;

  root.className = '';
  root.innerHTML = `
    <header class="g-head">
      <div class="g-meta"><span class="guide-kind">${esc(GUIDE_KINDS[guide.kind] || 'Guide')}</span><span>${esc(project.name)}</span><span>${steps.length} step${steps.length === 1 ? '' : 's'}</span></div>
      <h1 class="page-title g-title">${esc(guide.title)}</h1>
      ${guide.summary ? `<p class="g-summary">${esc(guide.summary)}</p>` : ''}
      ${links(guide).length ? `<div class="g-videos">${links(guide).map(u => videoCard(u, guide.title)).join('')}</div>` : ''}
    </header>
    <div class="g-layout">
      ${steps.length > 3 ? `<nav class="g-toc" aria-label="Steps in this guide"><b>Steps</b><ol>${steps.map((st, i) => `<li><a href="#step-${i + 1}">${esc(st.title || `Step ${i + 1}`)}</a></li>`).join('')}</ol></nav>` : ''}
      <ol class="g-steps">
        ${steps.map((st, i) => `<li id="step-${i + 1}" class="g-step">
          <div class="g-num" aria-hidden="true">${i + 1}</div>
          <div class="g-body">
            ${st.title ? `<h2 class="g-step-title"><span class="sr-only">Step ${i + 1}: </span>${esc(st.title)}</h2>` : `<h2 class="sr-only">Step ${i + 1}</h2>`}
            ${st.text ? `<div class="rich">${richText(st.text)}</div>` : ''}
            ${links(st).length ? `<div class="g-videos">${links(st).map(u => videoCard(u, st.title || guide.title)).join('')}</div>` : ''}
            ${st.image_url ? `<button type="button" class="shot-frame g-shot" data-image="${esc(st.image_url)}" aria-label="Open this picture full size">
              <span class="shot-bar" aria-hidden="true"><i></i><i></i><i></i></span>
              <img src="${esc(st.image_url)}" alt="${esc(st.image_alt || st.title || `Step ${i + 1}`)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async">
            </button>` : ''}
          </div>
        </li>`).join('')}
      </ol>
    </div>
    <nav class="g-pager" aria-label="More guides for ${esc(project.name)}">
      ${prev ? `<a class="g-pager-link" href="${guideHref(project, prev)}"><small>${ARROW_LEFT}Previous guide</small><b>${esc(prev.title)}</b></a>` : '<span></span>'}
      ${next ? `<a class="g-pager-link is-next" href="${guideHref(project, next)}"><small>Next guide${ARROW_RIGHT}</small><b>${esc(next.title)}</b></a>` : `<a class="g-pager-link is-next" href="${projectHref(project)}#help"><small>Done${ARROW_RIGHT}</small><b>All help for ${esc(project.name)}</b></a>`}
    </nav>`;

  wireVideos(root);
  // Pictures fade in once loaded and open full size when tapped.
  root.querySelectorAll('.g-shot img').forEach(img => {
    const shown = () => img.closest('.g-shot').classList.add('is-loaded');
    if (img.complete && img.naturalWidth) shown(); else img.addEventListener('load', shown, { once: true });
  });
  const viewer = document.querySelector('#shot-viewer');
  const viewerImage = document.querySelector('#viewer-image');
  root.querySelectorAll('[data-image]').forEach(button => button.addEventListener('click', () => {
    viewerImage.src = button.dataset.image;
    viewerImage.alt = button.querySelector('img').alt;
    document.querySelector('#viewer-caption').hidden = true;
    document.querySelector('#viewer-count').textContent = '';
    viewer.querySelectorAll('[data-viewer="prev"], [data-viewer="next"]').forEach(b => { b.hidden = true; });
    viewer.showModal();
  }));
  viewer.addEventListener('click', event => {
    if (event.target.closest('[data-viewer="close"]') || event.target === viewer || event.target.tagName === 'FIGURE') viewer.close();
  });
  if (location.hash.length > 1) document.querySelector(location.hash)?.scrollIntoView();
}

function renderMissing() {
  root.className = '';
  root.innerHTML = `<section class="p-missing"><h1 class="page-title">We couldn't find that guide.</h1><p>It may have been renamed or taken down. All our guides and answers are on the Help page.</p><a class="button button-primary" href="help.html">Go to Help and guides</a></section>`;
}

(async () => {
  const find = list => {
    const project = list?.find(p => p.id === projectId);
    const guide = project?.guides.find(g => g.slug === slug);
    return project && guide ? { project, guide } : null;
  };
  // An old guide.html?p=…&g=… link moves to the guide's own page once it has one.
  await pagesReady;
  const own = guidePageFor(projectId, slug);
  if (own && !root.dataset.p) { location.replace(`${own}${location.hash}`); return; }
  const local = find(await loadLocal());
  if (local) render(local.project, local.guide);
  const list = await loadOnline();
  const online = find(list);
  if (online) render(online.project, online.guide);
  // On a guide's own page the written steps stay if the database can't be reached.
  else if (!local && !(root.dataset.p && list === null)) renderMissing();
})();
