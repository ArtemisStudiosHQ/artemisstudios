// Scroll layer for the Artemis Studios site.
// - Smooth, inertial scrolling (Lenis). In-page links glide to their section.
// - Sections emerge as you scroll: headings rise word by word out of a mask, and content lifts into
//   place. Everything is tied to the scroll position, so scrolling back plays it in reverse.
// - The star chart (wide screens): each section's name waits in the right margin, then its letters
//   rise one after another into a stack at the top right. The current section is large, past ones
//   shrink above it, upcoming ones wait at the bottom. The giant "Artemis" name is the first entry.
// With "reduce motion" none of this runs and the page is static.

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const chartQuery = window.matchMedia('(min-width: 1080px) and (hover: hover) and (pointer: fine)');

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const SECTIONS = [
  { key: 'top', label: 'Artemis', target: '#top', source: '.wordmark' },
  { key: 'work', label: 'Our Work', target: '#work', section: '#work' },
  { key: 'showcase', label: 'Showcase', target: '#showcase', section: '#showcase' },
  { key: 'services', label: 'Services', target: '#services', section: '#services' },
  { key: 'process', label: 'Process', target: '#process', section: '#process' },
  { key: 'studio', label: 'Studio', target: '#studio', section: '#studio' },
];
const PAST_SCALE = 0.42;

// Split text into letter spans (keeps spaces as their own spans so words keep their gaps).
const splitLetters = (el, text) => {
  // already split (intro.js splits the hero name early so it can write it out): keep those letters
  const done = [...el.querySelectorAll(':scope > .ltr')];
  if (done.length && el.textContent === text) return done;
  el.textContent = '';
  return [...text].map(ch => {
    const i = document.createElement('i');
    i.className = ch === ' ' ? 'ltr ltr-space' : 'ltr';
    i.textContent = ch === ' ' ? ' ' : ch;
    el.append(i);
    return i;
  });
};

// Wrap each word of a heading in a mask, so it can rise out of it.
const splitWords = el => {
  if (el.dataset.split) return [...el.querySelectorAll('.word > span')];
  el.dataset.split = '1';
  const words = el.textContent.trim().split(/\s+/);
  el.setAttribute('aria-label', el.textContent.trim());
  el.textContent = '';
  return words.map((w, n) => {
    const outer = document.createElement('span');
    outer.className = 'word';
    outer.setAttribute('aria-hidden', 'true');
    const inner = document.createElement('span');
    inner.textContent = w;
    outer.append(inner);
    el.append(outer);
    if (n < words.length - 1) el.append(' ');
    return inner;
  });
};

async function start() {
  if (reduceMotion.matches) return;
  root.classList.add('scroll-fx');

  // ── Smooth scrolling ──
  let lenis = null;
  try {
    const { default: Lenis } = await import('https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.mjs');
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
    if (root.classList.contains('word-intro') && !window.__artemisIntroDone) {
      lenis.stop();
      window.addEventListener('artemis:intro-end', () => lenis.start(), { once: true });
    }
  } catch (error) {
    console.warn('Smooth scrolling unavailable, using normal scrolling.', error);
  }
  document.querySelector('#project-dialog')?.setAttribute('data-lenis-prevent', '');
  const dialog = document.querySelector('#project-dialog');
  if (dialog && lenis) {
    new MutationObserver(() => (dialog.open ? lenis.stop() : lenis.start())).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }
  const scrollToHash = (hash, immediate = false) => {
    const target = hash === '#top' || hash === '#' ? 0 : document.querySelector(hash);
    if (target === null) return false;
    if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : -70, duration: immediate ? 0 : 1.5, immediate });
    else (target === 0 ? window.scrollTo({ top: 0, behavior: 'smooth' }) : target.scrollIntoView({ behavior: 'smooth' }));
    return true;
  };
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
    const hash = link.getAttribute('href');
    if (hash.length < 2 && hash !== '#') return;
    if (scrollToHash(hash)) {
      event.preventDefault();
      history.replaceState(null, '', hash === '#top' ? location.pathname : hash);
      document.querySelector('#main-nav')?.classList.remove('open');
      document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', 'false');
    }
  });

  // ── Emerging content ──
  const hero = document.querySelector('.hero');
  const wordmark = document.querySelector('.wordmark span');
  const figure = document.querySelector('.hero-figure');
  const heroFoot = document.querySelector('.hero-foot');

  let rises = [];   // { el, top, kind }
  let words = [];   // { el, top, n }
  let dirty = true;

  const collect = () => {
    const riseEls = [
      ...document.querySelectorAll('.section-head p, .platform-strip, .controls, .phase-guide, .catalog-note, .studio-intro > p, .studio-intro > a, .studio-facts, .principle, .service, .process .step, .closing-section > p, .closing-section > .hero-actions'),
    ].map(el => ({ el, kind: 'lift' }));
    const cards = [...document.querySelectorAll('.project-card')].map(el => ({ el, kind: 'card' }));
    rises = [...riseEls, ...cards];
    words = [...document.querySelectorAll('.section-head h2, .studio-intro h2, .closing-section h2')]
      .flatMap(h => splitWords(h).map((el, n) => ({ el, n, top: 0 })));
    dirty = true;
  };

  // ── Star chart ──
  let chart = null;
  const buildChart = () => {
    const nav = document.createElement('nav');
    nav.className = 'star-chart';
    nav.setAttribute('aria-label', 'Sections');
    const items = SECTIONS.map((s, k) => {
      const a = document.createElement('a');
      a.className = 'chart-item';
      a.href = s.target;
      a.setAttribute('aria-label', s.label);
      const letters = splitLetters(a, s.label);
      letters.forEach(l => l.setAttribute('aria-hidden', 'true'));
      nav.append(a);
      return { ...s, k, el: a, letters, targets: [], slotY: 0, h: 0 };
    });
    const next = document.createElement('div');
    next.className = 'chart-next';
    const nextLinks = items.slice(1).map(it => {
      const a = document.createElement('a');
      a.href = it.target;
      a.textContent = it.label;
      next.append(a);
      return a;
    });
    nav.append(next);
    document.body.append(nav);

    // The source letters that fly: the hero name, then a label in each section's margin.
    items.forEach(it => {
      if (it.source) {
        it.srcEl = wordmark;
        it.src = splitLetters(wordmark, wordmark.textContent.trim());
      } else {
        const label = document.createElement('p');
        label.className = 'section-label';
        label.setAttribute('aria-hidden', 'true');
        it.srcEl = label;
        it.src = splitLetters(label, it.label);
        document.querySelector(it.section).prepend(label);
      }
    });
    return { nav, items, next, nextLinks };
  };

  const measure = () => {
    const sy = window.scrollY;
    const vh = window.innerHeight;
    for (const r of rises) { r.el.style.translate = ''; r.el.style.scale = ''; r.el.style.clipPath = ''; r.el.style.opacity = ''; }
    for (const w of words) w.el.style.translate = '';
    rises.forEach(r => { r.top = r.el.getBoundingClientRect().top + sy; });
    words.forEach(w => { w.top = w.el.parentElement.getBoundingClientRect().top + sy; });

    const heroRect = hero.getBoundingClientRect();
    heroTop = heroRect.top + sy; heroH = heroRect.height;
    const closing = document.querySelector('.closing-section');
    closingTop = closing ? closing.getBoundingClientRect().top + sy : Infinity;

    if (chart) {
      // Chart slots: past entries stack small under the header, the current one sits large below them.
      const top0 = (document.querySelector('.header-bar')?.getBoundingClientRect().bottom || 70) + 22;
      let y = top0;
      chart.items.forEach(it => {
        it.el.style.transform = 'none';
        it.h = it.el.offsetHeight;
      });
      chart.items.forEach(it => {
        it.slotY = y;
        y += it.h * PAST_SCALE + 6;
        it.el.style.transform = `translate3d(0, ${it.slotY}px, 0)`;
      });
      chart.items.forEach(it => {
        it.targets = it.letters.map(l => { const b = l.getBoundingClientRect(); return { x: b.left, y: b.top, fs: parseFloat(getComputedStyle(l).fontSize) }; });
        it.src.forEach(l => { l.style.transform = ''; });
        it.srcPos = it.src.map(l => { const b = l.getBoundingClientRect(); return { x: b.left, y: b.top + sy, fs: parseFloat(getComputedStyle(l).fontSize) }; });
        const b = it.srcEl.getBoundingClientRect();
        it.srcTop = b.top + sy;
      });
    }
    lastY = -1;
    dirty = false;
  };

  let heroTop = 0, heroH = 1, closingTop = Infinity, lastY = -1;

  const update = () => {
    const sy = window.scrollY;
    if (sy === lastY) return;
    lastY = sy;
    const vh = window.innerHeight;

    // Headings: each word rises out of its mask, a beat after the one before.
    for (const w of words) {
      const p = clamp((vh * 0.96 - (w.top - sy)) / (vh * 0.3) - w.n * 0.12);
      w.el.style.translate = `0 ${((1 - easeOut(p)) * 105).toFixed(2)}%`;
    }
    // Content lifts into place; project cards open out of a soft clip as they rise.
    for (const r of rises) {
      const p = easeOut(clamp((vh - (r.top - sy)) / (vh * (r.kind === 'card' ? 0.55 : 0.32))));
      if (r.kind === 'card') {
        const inset = (1 - p) * 9;
        r.el.style.translate = `0 ${((1 - p) * 6).toFixed(2)}rem`;
        r.el.style.scale = (0.93 + p * 0.07).toFixed(4);
        r.el.style.clipPath = p > 0.999 ? '' : `inset(${(inset * 0.6).toFixed(2)}% ${inset.toFixed(2)}% 0 ${inset.toFixed(2)}% round 1.75rem)`;
      } else {
        r.el.style.translate = `0 ${((1 - p) * 3.2).toFixed(2)}rem`;
        r.el.style.opacity = (0.08 + p * 0.92).toFixed(3);
      }
    }

    // Hero: the figure steps back into the sky, the intro text drifts up and away.
    const hp = clamp((sy - heroTop) / heroH);
    // Leave the hero alone until its entrance has played, unless the visitor is already scrolling.
    if (!root.classList.contains('intro-done') && hp > 0) root.classList.add('intro-done');
    if (!root.classList.contains('intro-done')) { lastY = -1; return; }
    if (figure) {
      figure.style.opacity = (1 - clamp((hp - 0.12) / 0.45)).toFixed(3);
      figure.style.translate = `0 ${(hp * heroH * 0.28).toFixed(1)}px`;
      figure.style.scale = (1 - hp * 0.06).toFixed(4);
    }
    if (heroFoot) {
      heroFoot.style.opacity = (1 - clamp(hp / 0.4)).toFixed(3);
      heroFoot.style.translate = `0 ${(-hp * 60).toFixed(1)}px`;
    }

    if (!chart) {
      // Small screens: the name's letters lift away at slightly different speeds.
      if (wordmarkLetters) wordmarkLetters.forEach((l, j) => {
        l.style.transform = `translate3d(0, ${(-hp * vh * (0.12 + ((j * 7) % 5) * 0.035)).toFixed(1)}px, 0)`;
        l.style.opacity = (1 - clamp((hp - 0.25) / 0.5)).toFixed(3);
      });
      return;
    }

    // Chart flight progress for each entry.
    const progress = chart.items.map(it => {
      if (it.source) return clamp((sy - heroTop) / (heroH * 0.55));
      const labelY = it.srcTop - sy;                   // where the margin label is on screen now
      const startY = vh * 0.62, endY = it.slotY + 40;  // it starts rising here and lands in its slot
      return clamp((startY - labelY) / Math.max(1, startY - endY));
    });
    // Fade the chart out as the closing section takes over.
    const outro = clamp((sy + vh * 0.55 - closingTop) / (vh * 0.3));
    chart.nav.style.opacity = (1 - outro).toFixed(3);
    chart.nav.classList.toggle('is-hidden', outro > 0.98);

    chart.items.forEach((it, k) => {
      const p = progress[k];
      const n = it.src.length;
      const stagger = Math.min(0.06, 0.5 / n);
      const landed = p >= 0.999;
      // Flying letters, one after another, on a slight arc.
      it.src.forEach((l, j) => {
        const a = it.srcPos[j], b = it.targets[j] || it.targets[it.targets.length - 1];
        const t = easeInOut(clamp((p - j * stagger) / (1 - (n - 1) * stagger)));
        if (t <= 0) { l.style.transform = ''; l.style.opacity = ''; return; }
        const ax = a.x, ay = a.y - sy;
        const dx = (b.x - ax) * t, dy = (b.y - ay) * t - Math.sin(t * Math.PI) * (it.source ? 60 : 18);
        const s = lerp(1, b.fs / a.fs, t);
        l.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
        l.style.opacity = landed ? '0' : '';
      });
      // The chart entry takes over once every letter has landed, and shrinks when the next one arrives.
      const nextP = progress[k + 1] ?? 0;
      const shrink = easeInOut(clamp(nextP));
      const scale = lerp(1, PAST_SCALE, shrink);
      it.el.style.transform = `translate3d(0, ${it.slotY}px, 0) scale(${scale.toFixed(4)})`;
      it.el.style.opacity = landed ? '1' : '0';
      it.el.classList.toggle('is-current', landed && shrink < 0.5);
      it.el.style.pointerEvents = landed ? 'auto' : 'none';
      if (k > 0) {
        const link = chart.nextLinks[k - 1];
        const labelOnScreen = clamp((vh - (it.srcTop - sy)) / (vh * 0.25));
        link.style.opacity = (1 - labelOnScreen).toFixed(3);
        link.style.pointerEvents = labelOnScreen > 0.5 ? 'none' : 'auto';
      }
    });
    chart.next.style.opacity = progress[0] > 0.02 ? '1' : '0';
  };

  let wordmarkLetters = null;
  const setupChart = () => {
    if (chartQuery.matches && wordmark) {
      chart = buildChart();
      root.classList.add('has-chart');
    } else if (wordmark) {
      wordmarkLetters = splitLetters(wordmark, wordmark.textContent.trim());
    }
  };

  collect();
  setupChart();

  // Measure once fonts and the hero entrance have settled, and again whenever the layout changes.
  const remeasure = () => { dirty = true; };
  const finishIntro = () => {
    const after = (ms = 2900) => setTimeout(() => { root.classList.add('intro-done'); remeasure(); }, ms);
    if (root.classList.contains('word-intro') && !window.__artemisIntroDone) window.addEventListener('artemis:intro-end', () => after(1900), { once: true });
    else after();
  };
  if (document.readyState === 'complete') finishIntro(); else window.addEventListener('load', finishIntro, { once: true });
  document.fonts?.ready.then(remeasure);
  window.addEventListener('load', () => setTimeout(remeasure, 1800));
  setTimeout(remeasure, 2400);
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(remeasure, 150); });
  new ResizeObserver(remeasure).observe(document.querySelector('main'));
  const grid = document.querySelector('#project-grid');
  if (grid) new MutationObserver(() => { collect(); }).observe(grid, { childList: true });
  chartQuery.addEventListener?.('change', () => location.reload());

  const frame = time => {
    lenis?.raf(time);
    if (dirty) measure();
    update();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  if (location.hash.length > 1) setTimeout(() => scrollToHash(location.hash, true), 60);
}

start();
