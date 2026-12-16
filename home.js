// Home page extras on top of the original scripts (app.js, motion.js, scroll.js):
// - The showcase: the Artemis POS window stays in view while the steps scroll past beside it.
//   The step nearest the middle of the screen picks which screen the app shows, and each step
//   slides in from the side as it arrives. Tied to the scroll position, so it plays backwards too.
// - The process moons are drawn at their phase.
// - The app window's clock shows the visitor's time.
import { esc, loadLocal, loadOnline, projectHref, isStudio } from './catalog.js?v=20261216a';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const moonPath = (p, cx = 12, cy = 12, r = 8.5) => {
  if (p < 0.015) return '';
  if (p > 0.985) return `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx} ${cy + r}A${r} ${r} 0 1 1 ${cx} ${cy - r}Z`;
  const rx = (r * Math.abs(1 - 2 * p)).toFixed(2);
  return `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${p < 0.5 ? 0 : 1} ${cx} ${cy - r}Z`;
};
document.querySelectorAll('.step-moon .moon-lit').forEach(path => path.setAttribute('d', moonPath(Number(path.dataset.phase) || 0)));

const clock = document.querySelector('[data-clock]');
if (clock) clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// ── Showcase ──
const story = document.querySelector('[data-story]');
const win = document.querySelector('[data-story-window]');
const sticky = document.querySelector('.story-sticky');
const steps = [...document.querySelectorAll('.story-step')];
const phone = matchMedia('(max-width: 980px)');
let active = -1;
const setActive = n => {
  if (n === active) return;
  active = n;
  win.dataset.screen = String(n);
  story.dataset.screen = String(n);
  steps.forEach((step, i) => step.classList.toggle('is-active', i === n));
};

let queued = false;
const update = () => {
  queued = false;
  const vh = window.innerHeight;
  // On phones the window sits pinned at the top, so the reading line is in the space below it.
  const stageBottom = phone.matches ? sticky.getBoundingClientRect().bottom : 0;
  const mid = stageBottom ? stageBottom + (vh - stageBottom) * 0.35 : vh * 0.5;
  let best = 0, bestD = Infinity;
  steps.forEach((step, i) => {
    const box = step.getBoundingClientRect();
    const c = stageBottom ? box.top + Math.min(box.height, 200) / 2 : box.top + box.height / 2;
    const d = Math.abs(c - mid);
    if (d < bestD) { bestD = d; best = i; }
    if (!reduceMotion) step.style.setProperty('--p', (1 - clamp((d - vh * 0.08) / (vh * 0.42))).toFixed(3));
  });
  setActive(best);
  // The window turns to face you as the section arrives.
  if (!reduceMotion) {
    const top = story.getBoundingClientRect().top;
    sticky.style.setProperty('--enter', clamp((vh - top) / (vh * 0.75)).toFixed(3));
  }
};
if (story && win && sticky && steps.length) {
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  update();
}

// ── Footer: list the products from the catalogue ──
const footerProducts = document.querySelector('#footer-products');
// ── Hero pills: one for each project that is out now or in beta, released first.
// Each follows the stage and version set in the Studio Portal, and its moon wears the phase colour. ──
const heroPills = document.querySelector('.hero-pills');
const PILL_PHASES = ['full', 'gibbous'];
const PILL_WORDS = { new: 'is coming soon', crescent: 'is in development', gibbous: 'is in beta', full: 'is out now' };
const PILL_MOON = {
  new: '<circle cx="12" cy="12" r="9"/><circle class="moon-shadow" cx="12" cy="12" r="8.4"/>',
  crescent: '<circle cx="12" cy="12" r="9"/><circle class="moon-shadow" cx="16" cy="12" r="8"/>',
  gibbous: '<circle cx="12" cy="12" r="9"/><ellipse class="moon-shadow" cx="5.5" cy="12" rx="2.7" ry="8.5"/>',
  full: '<circle cx="12" cy="12" r="9"/>',
};
const fillPill = list => {
  if (!heroPills || !list?.length) return;
  const shown = list.filter(p => isStudio(p) && PILL_PHASES.includes(p.phase))
    .sort((a, b) => PILL_PHASES.indexOf(a.phase) - PILL_PHASES.indexOf(b.phase))
    .slice(0, 4);
  if (!shown.length) return;
  heroPills.innerHTML = shown.map(p => `<a class="hero-pill" href="${projectHref(p)}"><svg class="moon-symbol phase-${p.phase}" viewBox="0 0 24 24" aria-hidden="true">${PILL_MOON[p.phase]}</svg>${esc(`${p.name}${p.version ? ` ${p.version}` : ''} ${PILL_WORDS[p.phase]}`)}</a>`).join('');
};
(async () => {
  const fill = list => { if (footerProducts && list?.length) footerProducts.innerHTML = `<h4>Products</h4>${list.filter(isStudio).slice(0, 5).map(p => `<a href="${projectHref(p)}">${esc(p.name)}</a>`).join('')}`; };
  if (footerProducts) fill(await loadLocal());
  // Only the Portal's live data changes the pill, so it never flips between an old and a new stage.
  const online = await loadOnline();
  fill(online); fillPill(online);
})();
