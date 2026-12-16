import { esc, categoryKey, categoryName, phaseInfo, phaseMarkup, projectArt, loadLocal, loadOnline, projectHref, isStudio, creditText } from './catalog.js?v=20261216c';

const grid = document.querySelector('#project-grid');
const count = document.querySelector('#project-count');
let projects = [];
let activeFilter = 'all';
let activePhaseFilter = 'all';

// Our products: only what Artemis Studios made fully. Client work and templates have their own sections below.
const studio = () => projects.filter(isStudio);
function renderProjects() {
  const own = studio();
  const visible = own.filter(project => (activeFilter === 'all' || categoryKey(project.category) === activeFilter) && (activePhaseFilter === 'all' || project.phase === activePhaseFilter));
  count.textContent = visible.length === own.length
    ? `${visible.length} ${visible.length === 1 ? 'project' : 'projects'}`
    : `Showing ${visible.length} of ${own.length}`;
  grid.innerHTML = visible.length ? visible.map(project => {
    const phase = phaseInfo[project.phase] ? project.phase : 'new';
    const stores = project.stores || {};
    const action = stores.delivery === 'link'
      ? (stores.web_app || project.projectUrl ? 'Details and link' : 'Read more')
      : project.downloads.length || ['app_store', 'google_play', 'mac_app_store', 'microsoft_store', 'web_app'].some(k => stores[k]) ? 'Details and downloads' : 'Read more';
    return `<article class="project-card"><a class="project-open" href="${projectHref(project)}"><div class="project-visual">${projectArt(project)}<span class="project-status">${phaseMarkup(phase)}</span></div><div class="project-body"><span class="project-type">${esc(project.type || 'Digital product')}</span><h3>${esc(project.name)}</h3><p class="project-summary">${esc(project.summary)}</p><span class="project-action">${esc(action)}</span></div></a></article>`;
  }).join('') : `<div class="empty-projects"><h3>Nothing in this part of the sky yet.</h3><p>Try another collection or phase, or check back soon.</p></div>`;
  renderCredited();
}

// A card for client work or a template. With its own page it opens that page; card-only work opens
// the live website in a new tab, or nothing when there isn't one.
function creditCard(project) {
  const c = project.credit, template = c.kind === 'template';
  const href = c.ownPage ? projectHref(project) : project.projectUrl;
  const action = c.ownPage ? (template ? 'See the template' : 'See the project') : href ? (template ? 'See it live' : 'Visit the website') : '';
  const inner = `<div class="project-visual">${projectArt(project)}<span class="project-credit">${esc(creditText(project))}</span></div><div class="project-body"><span class="project-type">${esc(project.type || (template ? 'Sample design' : 'Client project'))}</span><h3>${esc(project.name)}</h3><p class="project-summary">${esc(project.summary)}</p>${c.role ? `<p class="project-role">Our part: ${esc(c.role)}</p>` : ''}${action ? `<span class="project-action">${esc(action)}</span>` : ''}</div>`;
  const external = !c.ownPage && href;
  return `<article class="project-card credit-${c.kind}">${href ? `<a class="project-open" href="${esc(href)}"${external ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>` : `<div class="project-open is-static">${inner}</div>`}</article>`;
}
function renderCredited() {
  for (const [section, grid, kinds] of [['#client-work', '#client-grid', ['client', 'partner', 'helped']], ['#templates', '#template-grid', ['template']]]) {
    const list = projects.filter(p => kinds.includes(p.credit?.kind));
    document.querySelector(section).hidden = !list.length;
    document.querySelector(grid).innerHTML = list.map(creditCard).join('');
  }
}

// One filter button per collection that has at least one project, in the order collections first appear.
const filterRow = document.querySelector('.filter-row');
function renderFilters() {
  const seen = new Map();
  for (const project of studio()) {
    const key = categoryKey(project.category);
    if (key && !seen.has(key)) seen.set(key, categoryName(project.category));
  }
  if (activeFilter !== 'all' && !seen.has(activeFilter)) activeFilter = 'all';
  filterRow.innerHTML = [['all', 'Everything'], ...seen].map(([key, name]) =>
    `<button type="button" class="filter-chip${key === activeFilter ? ' active' : ''}" data-filter="${esc(key)}" aria-pressed="${key === activeFilter}">${esc(name)}</button>`).join('');
}
filterRow.addEventListener('click', event => {
  const button = event.target.closest('.filter-chip'); if (!button) return;
  activeFilter = button.dataset.filter;
  renderFilters();
  renderProjects();
});

async function loadProjects() {
  // Show the local catalogue straight away, then swap in the online one if it's reachable,
  // so nobody waits on "Loading projects…" while Supabase's library downloads.
  const local = await loadLocal();
  if (local.length && !projects.length) { projects = local; renderFilters(); renderProjects(); }
  const online = await loadOnline();
  if (online) { projects = online; renderFilters(); renderProjects(); return; }
  if (projects.length) return;
  count.textContent = '';
  grid.innerHTML = '<div class="empty-projects"><h3>The project list didn\'t load.</h3><p>Refresh the page to try again.</p></div>';
}
loadProjects();

document.querySelectorAll('.phase-filter').forEach(button => button.addEventListener('click', () => {
  activePhaseFilter = activePhaseFilter === button.dataset.phaseFilter ? 'all' : button.dataset.phaseFilter;
  document.querySelectorAll('.phase-filter').forEach(option => {
    const selected = option.dataset.phaseFilter === activePhaseFilter;
    option.classList.toggle('active', selected);
    option.setAttribute('aria-pressed', String(selected));
  });
  renderProjects();
}));

document.querySelector('#year').textContent = new Date().getFullYear();

const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('#main-nav');
toggle.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') === 'true';
  toggle.setAttribute('aria-expanded', String(!open));
  nav.classList.toggle('open', !open);
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
}));

