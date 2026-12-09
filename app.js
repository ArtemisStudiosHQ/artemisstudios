import { esc, phaseInfo, phaseMarkup, projectArt, loadLocal, loadOnline, projectHref } from './catalog.js?v=20261208g';

const grid = document.querySelector('#project-grid');
const count = document.querySelector('#project-count');
let projects = [];
let activeFilter = 'all';
let activePhaseFilter = 'all';

function renderProjects() {
  const visible = projects.filter(project => (activeFilter === 'all' || project.category === activeFilter) && (activePhaseFilter === 'all' || project.phase === activePhaseFilter));
  count.textContent = visible.length === projects.length
    ? `${visible.length} ${visible.length === 1 ? 'project' : 'projects'}`
    : `Showing ${visible.length} of ${projects.length}`;
  grid.innerHTML = visible.length ? visible.map(project => {
    const phase = phaseInfo[project.phase] ? project.phase : 'new';
    const action = project.downloads.length || Object.values(project.stores || {}).some(Boolean) ? 'Details and downloads' : 'Read more';
    return `<article class="project-card"><a class="project-open" href="${projectHref(project)}"><div class="project-visual">${projectArt(project)}<span class="project-status">${phaseMarkup(phase)}</span></div><div class="project-body"><span class="project-type">${esc(project.type || 'Digital product')}</span><h3>${esc(project.name)}</h3><p class="project-summary">${esc(project.summary)}</p><span class="project-action">${esc(action)}</span></div></a></article>`;
  }).join('') : `<div class="empty-projects"><h3>Nothing in this part of the sky yet.</h3><p>Try another collection or phase, or check back soon.</p></div>`;
}

async function loadProjects() {
  // Show the local catalogue straight away, then swap in the online one if it's reachable,
  // so nobody waits on "Loading projects…" while Supabase's library downloads.
  const local = await loadLocal();
  if (local.length && !projects.length) { projects = local; renderProjects(); }
  const online = await loadOnline();
  if (online) { projects = online; renderProjects(); return; }
  if (projects.length) return;
  count.textContent = '';
  grid.innerHTML = '<div class="empty-projects"><h3>The project list didn\'t load.</h3><p>Refresh the page to try again.</p></div>';
}
loadProjects();

document.querySelectorAll('.filter-chip').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.filter-chip').forEach(chip => chip.classList.toggle('active', chip === button));
  activeFilter = button.dataset.filter;
  renderProjects();
}));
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

