// Motion layer for the Artemis Studios site.
// - The sky: one fixed canvas behind the whole page. A seeded Milky Way band plus a field of stars.
//   Drawn as glowing light on the night sky.
// - The lens: in the hero, stars spring away from the pointer (or finger) the way light bends
//   around a heavy mass, then settle back when it moves on.
// - The header moon fills from new to full as you scroll down the page.
// Respects "reduce motion": the sky is drawn once, without twinkle, lensing or scroll drift.

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
let motionOk = !reduceMotion.matches;
root.classList.toggle('motion-ok', motionOk);
root.classList.toggle('fine-pointer', finePointer.matches);

const ready = () => requestAnimationFrame(() => root.classList.add('is-ready'));
if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready, { once: true });
setTimeout(() => root.classList.add('is-ready'), 1400); // never leave the hero hidden if "load" is slow

// ── Header: compact pill on scroll, and a moon that waxes with reading progress ──
const header = document.querySelector('.site-header');
const moonLit = document.querySelector('.scroll-moon .moon-lit');
const moonPath = (p, cx = 12, cy = 12, r = 8.5) => {
  if (p < 0.015) return '';
  if (p > 0.985) return `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx} ${cy + r}A${r} ${r} 0 1 1 ${cx} ${cy - r}Z`;
  const rx = (r * Math.abs(1 - 2 * p)).toFixed(2);
  return `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${p < 0.5 ? 0 : 1} ${cx} ${cy - r}Z`;
};
// Its colour follows the phases too, blending from one to the next:
// new moon crimson, crescent turquoise, gibbous violet, full moon gold.
const moonDisc = document.querySelector('.scroll-moon .moon-disc');
const PHASE_STOPS = [[0, [240, 139, 208]], [0.3, [132, 219, 227]], [0.72, [202, 140, 255]], [1, [255, 201, 139]]];
const phaseColour = p => {
  let i = 1;
  while (i < PHASE_STOPS.length - 1 && p > PHASE_STOPS[i][0]) i++;
  const [a, ca] = PHASE_STOPS[i - 1], [b, cb] = PHASE_STOPS[i];
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return `rgb(${ca.map((v, k) => Math.round(v + (cb[k] - v) * t)).join(' ')})`;
};
let scrollQueued = false;
const onScroll = () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => {
    scrollQueued = false;
    const max = root.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    moonLit?.setAttribute('d', moonPath(p));
    const colour = phaseColour(p);
    if (moonLit) moonLit.style.fill = colour;
    if (moonDisc) moonDisc.style.stroke = colour;
    header?.classList.toggle('is-scrolled', window.scrollY > 24);
    if (!motionOk) requestDraw();
  });
};
window.addEventListener('scroll', onScroll, { passive: true });

// ── The sky ──
const canvas = document.querySelector('.sky');
const hero = document.querySelector('.hero');
const ctx = canvas?.getContext('2d');

// Same seed every visit, so it is always the same sky.
const rng = (seed => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
});
const gauss = rand => {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const palettes = {
  dark: {
    stars: ['#fdf9ff', '#e8c7ff', '#ffc4ea', '#ffe1ad', '#e2bbff'],
    glow: [[255, 214, 170, 0.26], [165, 139, 255, 0.34], [255, 150, 220, 0.14]],
    dust: 'rgba(52, 18, 86, 0.42)',
    grid: 'rgba(218, 178, 255, 0.05)',
    ring: 'rgba(214, 204, 255, ',
    blend: 'lighter',
    starAlpha: 1,
  },
  light: {
    stars: ['#311750', '#8940d0', '#ad3a82', '#8f5d17', '#2d4aa0'],
    glow: [[96, 72, 220, 0.12], [196, 70, 150, 0.08], [190, 128, 40, 0.09]],
    dust: 'rgba(236, 238, 250, 0.7)',
    grid: 'rgba(52, 24, 83, 0.07)',
    ring: 'rgba(60, 46, 170, ',
    blend: 'source-over',
    starAlpha: 0.82,
  },
};

let W = 0, H = 0, dpr = 1;
// Extra sky above and below the screen, so it also fills the strips behind the phone's clock and toolbar.
const BLEED = 160;
let bandStars = [], fieldStars = [], glowImage = null, band = null;
let theme = root.dataset.theme === 'light' ? 'light' : 'dark';
let introStart = performance.now();
let frame = 0, running = false, drawQueued = false;
const pointer = { x: -9999, y: -9999, nx: 0, ny: 0, active: false, amount: 0 };

// The tallest the screen gets: the height with the phone's address bar and toolbar tucked away.
// Sizing the sky to this keeps it edge to edge while those bars grow and shrink during scrolling.
let tallProbe = null;
function tallestViewport() {
  if (!tallProbe) {
    tallProbe = document.createElement('div');
    tallProbe.setAttribute('aria-hidden', 'true');
    tallProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
    document.body.appendChild(tallProbe);
  }
  return Math.max(tallProbe.offsetHeight || 0, window.innerHeight || 0);
}

function buildSky() {
  if (!ctx) return;
  // A tab that loads hidden or at zero size reports 0 here; use a typical size until
  // the real one arrives (the resize handler rebuilds), so the maths never hits 0/0.
  W = root.clientWidth || window.innerWidth || 1280; H = (tallestViewport() || root.clientHeight || 800) + BLEED * 2;
  // 1.5 is sharp enough for soft stars and draws about half the pixels of 2 on high-resolution screens.
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  root.style.setProperty('--sky-h', `${H}px`);
  canvas.style.top = `${-BLEED}px`;

  const rand = rng(20261119);
  const portrait = H > W * 1.15;
  const diag = Math.hypot(W, H);
  band = {
    cx: W * (portrait ? 0.56 : 0.6),
    cy: H * (portrait ? 0.4 : 0.44),
    angle: portrait ? -1.05 : -0.42,
    length: diag * 1.35,
    sigma: Math.max(46, Math.min(W, H) * (portrait ? 0.15 : 0.12)),
  };

  const area = W * H;
  const bandCount = Math.round(Math.min(4800, Math.max(900, area / 400)));
  bandStars = [];
  for (let i = 0; i < bandCount; i++) {
    const u = Math.max(-0.5, Math.min(0.5, gauss(rand) * 0.24)) * band.length;
    const core = Math.exp(-((u / (band.length * 0.13)) ** 2));
    let v = gauss(rand) * band.sigma * (0.75 + core * 0.55);
    const lane = band.sigma * 0.16 * Math.sin((u / band.length) * 7.5) + band.sigma * 0.06;
    if (Math.abs(v - lane) < band.sigma * 0.2 && rand() < 0.72) v += Math.sign(v - lane || 1) * band.sigma * 0.35;
    const warm = rand() < core * 0.75;
    bandStars.push({
      u, v,
      size: 0.6 + rand() ** 3 * 1.7,
      alpha: 0.32 + rand() * 0.6,
      color: warm ? (rand() < 0.6 ? 3 : 2) : (rand() < 0.55 ? 0 : rand() < 0.7 ? 1 : 4),
      twinkle: rand() < 0.3 ? 0.6 + rand() * 1.8 : 0,
      phase: rand() * Math.PI * 2,
      ox: 0, oy: 0, vx: 0, vy: 0,
    });
  }

  const fieldCount = Math.round(Math.min(900, Math.max(140, area / 2400)));
  fieldStars = [];
  for (let i = 0; i < fieldCount; i++) {
    const depth = rand() < 0.6 ? 0.25 : rand() < 0.7 ? 0.55 : 1;
    const bright = rand() < 0.04;
    fieldStars.push({
      x: rand() * W, y: rand() * H, depth,
      size: bright ? 1.6 + rand() * 1.4 : 0.5 + rand() ** 2 * 1.2,
      alpha: bright ? 0.9 : 0.25 + rand() * 0.55,
      color: rand() < 0.7 ? 0 : rand() < 0.5 ? 1 : 4,
      bright,
      twinkle: rand() < 0.4 ? 0.4 + rand() * 1.4 : 0,
      phase: rand() * Math.PI * 2,
      ox: 0, oy: 0, vx: 0, vy: 0,
    });
  }
  buildGlow();
}

// The soft nebula light and dust lane, drawn once in band coordinates and rotated each frame.
function buildGlow() {
  const pal = palettes[theme];
  const scale = 0.5;
  const w = Math.round(band.length * scale), h = Math.round(band.sigma * 9 * scale);
  glowImage = document.createElement('canvas');
  glowImage.width = w; glowImage.height = h;
  const g = glowImage.getContext('2d');
  const rand = rng(77);
  const blob = (x, y, r, [cr, cg, cb, a]) => {
    if (![x, y, r].every(Number.isFinite) || r <= 0) return;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`);
    grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const s = band.sigma * scale;
  // Many small, flattened clouds along the band instead of a few big blobs.
  g.save(); g.translate(0, h / 2); g.scale(1, 0.55); g.translate(0, -h / 2);
  for (let i = 0; i < 190; i++) {
    const u = gauss(rand) * 0.21 * w;
    const core = Math.exp(-((u / (w * 0.12)) ** 2));
    const pick = core > 0.5 && rand() < 0.65 ? 0 : rand() < 0.7 ? 1 : 2;
    const [r, gg, b, a] = pal.glow[pick];
    blob(w / 2 + u, h / 2 + gauss(rand) * s * 0.9, s * (0.45 + rand() * 0.9) * (0.8 + core * 0.6), [r, gg, b, a * (0.18 + core * 0.32)]);
  }
  g.restore();
  // A dark dust lane winding through the band: thin, stretched, broken up.
  g.globalCompositeOperation = theme === 'dark' ? 'source-over' : 'destination-out';
  for (let i = 0; i < 120; i++) {
    const u = (rand() - 0.5) * w * 0.7;
    const lane = s * 0.16 * Math.sin((u / w) * 7.5) + s * 0.06 + gauss(rand) * s * 0.08;
    const r = s * (0.18 + rand() * 0.3);
    g.save(); g.translate(w / 2 + u, h / 2 + lane); g.scale(2.6, 0.7);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, theme === 'dark' ? 'rgba(47, 15, 78, 0.2)' : 'rgba(0,0,0,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
}

const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

function step(spr, tx, ty) {
  // A soft spring with a little overshoot, so the light wobbles back into place.
  spr.vx = (spr.vx + (tx - spr.ox) * 0.11) * 0.8;
  spr.vy = (spr.vy + (ty - spr.oy) * 0.11) * 0.8;
  spr.ox += spr.vx; spr.oy += spr.vy;
}

function draw(now) {
  if (!ctx || !band) return;
  const pal = palettes[theme];
  const t = now / 1000;
  const intro = motionOk ? ease((now - introStart) / 2200) : 1;
  const heroH = hero?.offsetHeight || H;
  const scrollK = motionOk ? Math.min(1.6, window.scrollY / heroH) : 0;

  pointer.amount += ((pointer.active ? 1 : 0) - pointer.amount) * 0.08;
  const R = Math.max(28, Math.min(56, Math.min(W, H) * 0.05));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  // Band transform: drifts up and turns a little as you scroll past the hero.
  const cx = band.cx + pointer.nx * -10;
  const cy = band.cy - scrollK * H * 0.32 + pointer.ny * -8;
  const angle = band.angle + scrollK * 0.22;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const bandAlpha = (1 - Math.min(1, scrollK) * 0.6) * intro;
  const spread = 1 + (1 - intro) * 1.6;

  // Faint atlas graticule: a few curved lines of "latitude" running with the band.
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
  ctx.globalAlpha = intro;
  for (let k = 1; k <= 4; k++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, band.length * (0.32 + k * 0.08), k * band.sigma * 1.7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-band.length / 2, 0); ctx.lineTo(band.length / 2, 0); ctx.stroke();
  // Nebula light.
  if (glowImage) {
    ctx.globalAlpha = bandAlpha;
    ctx.globalCompositeOperation = theme === 'dark' ? 'lighter' : 'source-over';
    ctx.drawImage(glowImage, -band.length / 2, -band.sigma * 4.5 * spread, band.length, band.sigma * 9 * spread);
  }
  ctx.restore();

  ctx.globalCompositeOperation = pal.blend;
  const lensOn = motionOk && pointer.amount > 0.002;

  const lens = (x, y, spr) => {
    let tx = 0, ty = 0;
    if (lensOn) {
      const dx = x - pointer.x, dy = y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < R * 2.6 && d > 0.001) {
        // Push light outward toward an "Einstein ring" of radius R.
        const push = Math.min(R * 0.6, (R * R * 0.45) / (d + R * 0.25)) * pointer.amount;
        const fall = d < R * 1.6 ? 1 : 1 - (d - R * 1.6) / R;
        tx = (dx / d) * push * fall; ty = (dy / d) * push * fall;
      }
    }
    if (motionOk) step(spr, tx, ty);
    return [x + spr.ox, y + spr.oy];
  };

  // Field stars, with parallax by depth.
  for (let c = 0; c < pal.stars.length; c++) {
    ctx.fillStyle = pal.stars[c];
    for (const s of fieldStars) {
      if (s.color !== c) continue;
      let y = s.y - window.scrollY * s.depth * 0.12 * (motionOk ? 1 : 0);
      y = ((y % H) + H) % H;
      const x0 = s.x + pointer.nx * s.depth * -14;
      const y0 = y + pointer.ny * s.depth * -10;
      const [x, yy] = lens(x0, y0, s);
      const tw = s.twinkle && motionOk ? 0.7 + 0.3 * Math.sin(t * s.twinkle + s.phase) : 1;
      ctx.globalAlpha = s.alpha * tw * intro * pal.starAlpha;
      const size = s.size;
      if (s.bright) {
        ctx.beginPath(); ctx.arc(x, yy, size * 0.6, 0, Math.PI * 2); ctx.fill();
        if (theme === 'dark') {
          ctx.globalAlpha *= 0.35;
          ctx.fillRect(x - size * 3, yy - 0.35, size * 6, 0.7);
          ctx.fillRect(x - 0.35, yy - size * 3, 0.7, size * 6);
        }
      } else {
        ctx.fillRect(x - size / 2, yy - size / 2, size, size);
      }
    }
  }

  // Band stars.
  if (bandAlpha > 0.01) {
    for (let c = 0; c < pal.stars.length; c++) {
      ctx.fillStyle = pal.stars[c];
      for (const s of bandStars) {
        if (s.color !== c) continue;
        const u = s.u, v = s.v * spread;
        const x0 = cx + u * cos - v * sin;
        const y0 = cy + u * sin + v * cos;
        if (x0 < -40 || x0 > W + 40 || y0 < -40 || y0 > H + 40) { s.ox = s.oy = s.vx = s.vy = 0; continue; }
        const [x, y] = lens(x0, y0, s);
        const tw = s.twinkle && motionOk ? 0.65 + 0.35 * Math.sin(t * s.twinkle + s.phase) : 1;
        ctx.globalAlpha = s.alpha * tw * bandAlpha * pal.starAlpha;
        ctx.fillRect(x - s.size / 2, y - s.size / 2, s.size, s.size);
      }
    }
  }

  ctx.globalAlpha = 1;
}

// Lighter sky: after the opening, the stars only twinkle, so 30 frames a second is plenty (60 while the
// pointer bends the light). Once the visitor has scrolled past the hero, the sky stops animating and is
// only redrawn when the page scrolls. The glass panels then don't have to re-blur a moving sky each frame.
let lastDraw = 0;
const settled = now => now - introStart > 2600 && pointer.amount < 0.01 && !pointer.active;
const pastHero = () => window.scrollY > (hero?.offsetHeight || H);
function loop(now) {
  if (settled(now) && pastHero()) { running = false; draw(now); return; }
  if (!settled(now) || now - lastDraw >= 32) { lastDraw = now; draw(now); }
  frame = requestAnimationFrame(loop);
}
const start = () => { if (motionOk && !running && !document.hidden) { running = true; frame = requestAnimationFrame(loop); } };
const stop = () => { running = false; cancelAnimationFrame(frame); };
function requestDraw() {
  if (running || drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(now => { drawQueued = false; draw(now); });
}

if (canvas && ctx) {
  buildSky();
  if (motionOk) start(); else requestDraw();

  let resizeTimer = 0, lastW = W;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // Mobile browsers resize when the address bar hides; only rebuild when the width changes or height jumps a lot.
      // The sky is already as tall as the screen can get, so the bars sliding in and out never uncover an edge.
      if (root.clientWidth !== lastW || W !== root.clientWidth || tallestViewport() > H - BLEED * 2 + 1) { lastW = root.clientWidth; buildSky(); requestDraw(); }
    }, 120);
  });
  new MutationObserver(() => {
    const next = root.dataset.theme === 'light' ? 'light' : 'dark';
    if (next !== theme) { theme = next; buildGlow(); requestDraw(); }
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reduceMotion.addEventListener?.('change', () => {
    motionOk = !reduceMotion.matches;
    root.classList.toggle('motion-ok', motionOk);
    if (motionOk) { introStart = performance.now() - 2200; start(); } else { stop(); pointer.active = false; requestDraw(); }
  });

  // The sky moves with the page: back near the top it twinkles again; further down, one redraw per scroll.
  window.addEventListener('scroll', () => { if (!running) { if (!pastHero() && motionOk) start(); else requestDraw(); } }, { passive: true });

  // Lens input: only while the pointer is over the hero.
  const setPointer = (clientX, clientY) => {
    const rect = hero.getBoundingClientRect();
    const inside = clientY >= rect.top && clientY <= rect.bottom && rect.bottom > 0;
    pointer.x = clientX; pointer.y = clientY;
    pointer.nx = clientX / W * 2 - 1; pointer.ny = (clientY + BLEED) / H * 2 - 1;
    pointer.active = inside && motionOk;
    hero.classList.toggle('is-lensing', pointer.active);
  };
  const clearPointer = () => { pointer.active = false; hero.classList.remove('is-lensing'); };
  if (hero) {
    window.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') setPointer(e.clientX, e.clientY); }, { passive: true });
    document.addEventListener('pointerleave', clearPointer);
    window.addEventListener('blur', clearPointer);
    window.addEventListener('touchstart', e => { const p = e.touches[0]; if (p) setPointer(p.clientX, p.clientY); }, { passive: true });
    window.addEventListener('touchmove', e => { const p = e.touches[0]; if (p) setPointer(p.clientX, p.clientY); }, { passive: true });
    window.addEventListener('touchend', clearPointer, { passive: true });
    window.addEventListener('scroll', () => {
      const rect = hero.getBoundingClientRect();
      if (pointer.active && pointer.y > rect.bottom) clearPointer();
    }, { passive: true });
  }
}

onScroll();

// ── Project cards: a light that follows the pointer, and a gentle tilt ──
for (const grid of document.querySelectorAll('.project-grid')) if (finePointer.matches && motionOk) {
  grid.addEventListener('pointermove', event => {
    const card = event.target.closest('.project-open');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty('--px', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--py', `${(y * 100).toFixed(1)}%`);
    card.style.setProperty('--ry', `${((x - 0.5) * 5).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${((0.5 - y) * 4).toFixed(2)}deg`);
  });
  grid.addEventListener('pointerout', event => {
    const card = event.target.closest('.project-open');
    if (card && !card.contains(event.relatedTarget)) { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); }
  });
}

// Cards are redrawn by the filters; fade each new set in so the change is easy to follow.
const grid = document.querySelector('#project-grid');
if (grid && motionOk) {
  const animateCards = () => grid.querySelectorAll('.project-card:not(.card-enter)').forEach((card, index) => {
    card.style.setProperty('--delay', `${Math.min(index, 8) * 0.06}s`);
    card.classList.add('card-enter');
  });
  new MutationObserver(animateCards).observe(grid, { childList: true });
  animateCards();
}
