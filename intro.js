// Opening for the homepage, on every load (decided by the small script in <head>), after getartcraft.com.
// The big name writes itself in place: the A breathes in, dim then bright, at the centre of where the
// word will sit, then the whole word opens out of it in one smooth movement. The line under it
// then sharpens out of a blur and the hunter steps in. A click, tap or key press skips to the end.

const root = document.documentElement;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

const end = () => {
  if (window.__artemisIntroDone) return;
  window.__artemisIntroDone = true;
  window.__artemisIntroPlaying = false;
  root.classList.remove('word-intro');
  root.classList.add('word-written');
  window.dispatchEvent(new Event('artemis:intro-end'));
};

if (root.classList.contains('word-intro')) play();

async function play() {
  window.__artemisIntroPlaying = true; // the 5 s safety switch in <head> leaves a started intro alone
  const word = document.querySelector('.wordmark span');
  if (!word) return end();

  // Split the name into letters now, the same way scroll.js does (it keeps these), then wait for the
  // font so every letter is measured where it will really sit.
  if (!word.querySelector('.ltr')) {
    const text = word.textContent.trim();
    word.textContent = '';
    [...text].forEach(ch => { const i = document.createElement('i'); i.className = 'ltr'; i.textContent = ch; word.append(i); });
  }
  const letters = [...word.querySelectorAll('.ltr')];
  if (letters.length < 2) return end();
  await Promise.race([document.fonts?.load('700 100px "Mona Sans"'), wait(900)]);
  await nextFrame();

  const [a, ...rest] = letters;
  const centre = el => { const b = el.getBoundingClientRect(); return b.left + b.width / 2; };
  const wordCentre = (centre(a) + centre(letters.at(-1))) / 2;
  const OPEN = 'cubic-bezier(.65, .05, .36, 1)'; // starts from rest, ends at rest: one unbroken movement
  const BREATHE = 620, SPREAD = 1050;
  const anims = [];

  // The A breathes in at the centre (faint, then full), then leads the word open to the left.
  anims.push(a.animate([
    { offset: 0, opacity: 0, transform: `translateX(${wordCentre - centre(a)}px) scale(.96)`, easing: 'ease-out' },
    { offset: BREATHE / (BREATHE + SPREAD) * .45, opacity: .45, transform: `translateX(${wordCentre - centre(a)}px) scale(.98)`, easing: 'ease-in-out' },
    { offset: BREATHE / (BREATHE + SPREAD), opacity: 1, transform: `translateX(${wordCentre - centre(a)}px) scale(1)`, easing: OPEN },
    { offset: 1, opacity: 1, transform: 'none' },
  ], { duration: BREATHE + SPREAD, fill: 'forwards' }));

  // Every other letter starts hidden behind the A and opens out on the very same curve, so the word
  // unfolds evenly, like an accordion, with no letter crossing another.
  rest.forEach(letter => {
    anims.push(letter.animate([
      { opacity: 0, transform: `translateX(${wordCentre - centre(letter)}px)` },
      { offset: .22, opacity: 0 },
      { offset: .62, opacity: 1 },
      { opacity: 1, transform: 'none' },
    ], { duration: SPREAD, delay: BREATHE, easing: OPEN, fill: 'forwards' }));
  });

  const skip = () => anims.forEach(anim => anim.finish());
  window.addEventListener('pointerdown', skip, { once: true });
  window.addEventListener('keydown', skip, { once: true });

  await Promise.all(anims.map(anim => anim.finished.catch(() => {})));
  window.removeEventListener('pointerdown', skip);
  window.removeEventListener('keydown', skip);
  end();
  anims.forEach(anim => anim.cancel()); // hand the letters back to scroll.js for the star-chart flight
}
