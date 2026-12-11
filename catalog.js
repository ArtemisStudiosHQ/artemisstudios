// Shared by the home page, project pages and the contact page:
// loading the catalogue, the moon-phase badges, and the planet artwork.

export const esc = (value = '') => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const phaseInfo = {
  new: { name: 'New moon', label: 'Concept', description: 'An idea taking shape.' },
  crescent: { name: 'Crescent', label: 'In development', description: 'Actively being built.' },
  gibbous: { name: 'Gibbous', label: 'Beta', description: 'Ready for early use and feedback.' },
  full: { name: 'Full moon', label: 'Released', description: 'Available to everyone.' },
};

export const phaseMarkup = phase => {
  const safePhase = phaseInfo[phase] ? phase : 'new';
  const symbol = safePhase === 'crescent'
    ? '<circle cx="12" cy="12" r="9" /><circle class="moon-shadow" cx="16" cy="12" r="8" />'
    : safePhase === 'gibbous'
      ? '<circle cx="12" cy="12" r="9" /><ellipse class="moon-shadow" cx="5.5" cy="12" rx="2.7" ry="8.5" />'
      : '<circle cx="12" cy="12" r="9" />';
  const info = phaseInfo[safePhase];
  return `<span class="phase-badge phase-${safePhase}" title="${esc(info.name)}: ${esc(info.label)}"><svg class="moon-symbol" viewBox="0 0 24 24" aria-hidden="true">${symbol}</svg><span>${esc(info.label)}</span></span>`;
};

// Every project is drawn as a planet. An uploaded picture becomes the small icon at its centre.
export const projectArt = project => {
  // The portal saves every project as "violet", so spread the hues by id to keep the planets distinct.
  // Gold is the full-moon colour, so only released projects may wear it.
  const hues = project.phase === 'full' ? ['violet', 'rose', 'gold', 'teal'] : ['violet', 'rose', 'teal'];
  const accent = project.accent && project.accent !== 'violet' && hues.includes(project.accent)
    ? project.accent
    : hues[[...String(project.id || project.name || '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % hues.length];
  const glyph = project.glyph && project.glyph !== '✳' ? project.glyph : (project.name || 'A').trim().charAt(0);
  const body = project.artwork
    ? `<img class="planet-icon" src="${esc(project.artwork)}" alt="" loading="lazy">`
    : project.id === 'artemis-pos'
      ? '<img class="planet-icon" src="assets/artemis-pos-icon.webp" alt="">'
      : `<span class="planet-glyph">${esc(glyph)}</span>`;
  return `<div class="product-art planet-art accent-${accent}" aria-hidden="true"><span class="planet-orbit orbit-one"><i></i></span><span class="planet-orbit orbit-two"><i></i></span><span class="planet">${body}</span></div>`;
};

// Platforms a download can be for. "os" groups them for picking the right file for a visitor.
export const PLATFORMS = {
  'mac-arm': { os: 'mac', arch: 'arm', label: 'Mac with Apple silicon', short: 'Apple silicon (M1 and later)' },
  'mac-intel': { os: 'mac', arch: 'x86', label: 'Mac with Intel', short: 'Intel processor' },
  'mac-universal': { os: 'mac', label: 'Mac', short: 'Apple silicon and Intel' },
  'windows-x64': { os: 'windows', arch: 'x86', label: 'Windows', short: '64-bit' },
  'windows-arm': { os: 'windows', arch: 'arm', label: 'Windows on Arm', short: 'Arm64' },
  'linux-appimage': { os: 'linux', label: 'Linux', short: 'AppImage, most distributions' },
  'linux-deb': { os: 'linux', label: 'Linux (.deb)', short: 'Ubuntu, Debian, Mint' },
  'linux-rpm': { os: 'linux', label: 'Linux (.rpm)', short: 'Fedora, openSUSE' },
  'android-apk': { os: 'android', label: 'Android', short: 'APK file' },
  'ios': { os: 'ios', label: 'iPhone and iPad', short: 'iOS' },
  'web': { os: 'web', label: 'Web', short: 'Runs in the browser' },
  'other': { os: 'other', label: 'Download', short: '' },
};

export const OS_NAMES = { mac: 'Mac', windows: 'Windows', linux: 'Linux', android: 'Android', ios: 'iPhone and iPad', web: 'Web', other: 'Other' };

export const STORES = {
  app_store: { label: 'App Store', lead: 'Download on the', os: 'ios' },
  mac_app_store: { label: 'Mac App Store', lead: 'Download on the', os: 'mac' },
  google_play: { label: 'Google Play', lead: 'Get it on', os: 'android' },
  microsoft_store: { label: 'Microsoft Store', lead: 'Get it from', os: 'windows' },
  web_app: { label: 'Open the web app', lead: 'Use it in your browser', os: 'web' },
};

export const formatBytes = bytes => {
  const n = Number(bytes);
  if (!n) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`;
};

const list = value => (Array.isArray(value) ? value : []);

// One shape for rows from Supabase and entries in projects.json.
export const normalize = row => {
  const downloads = list(row.downloads).filter(d => d && d.url);
  const legacy = row.download_url || row.downloadUrl;
  if (!downloads.length && legacy) downloads.push({ platform: 'other', label: 'Download', url: legacy });
  return {
    id: row.id, name: row.name, category: row.category, type: row.type, phase: row.phase,
    summary: row.summary || '', description: row.description || '',
    features: list(row.features), platforms: list(row.platforms),
    artwork: row.artwork_url || row.artwork || '', projectUrl: row.project_url || row.projectUrl || '',
    accent: row.accent || 'violet', glyph: row.glyph || '✳',
    screenshots: list(row.screenshots).filter(s => s && s.url),
    downloads,
    stores: row.store_links || row.stores || {},
    version: row.version || '', releasedOn: row.released_on || row.releasedOn || '',
    requirements: list(row.requirements), releaseNotes: row.release_notes || row.releaseNotes || '',
    // Only guides switched on in the Studio Portal, and only questions with an answer, reach visitors.
    guides: list(row.guides).filter(g => g && g.published !== false && g.slug && g.title && list(g.steps).length)
      .map(g => ({ ...g, steps: list(g.steps).filter(st => st && (st.title || st.text || st.image_url || st.video_url)) })),
    faqs: list(row.faqs).filter(f => f && f.question && f.answer),
    demoVideo: row.demo_video && /^https:\/\//.test(row.demo_video.url || '') ? row.demo_video.url : '',
    videos: list(row.videos).filter(v => v && youtubeId(v.url)),
    createdAt: row.created_at || '',
  };
};

// Collections. The first three were the original fixed ones and are stored as short keys; any collection
// typed in the Studio Portal is stored as its name. The filter buttons on Our Work come from these.
export const CATEGORY_NAMES = { business: 'Business tools', web: 'Web & digital', experiments: 'Experiments' };
export const categoryName = c => CATEGORY_NAMES[c] || String(c || '').trim();
export const categoryKey = c => categoryName(c).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ── Videos ──
// The YouTube video id from any normal YouTube address (watch, youtu.be, shorts, embed), or ''.
export function youtubeId(url) {
  try {
    const u = new URL(String(url || '').trim());
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/) || [])[1] || '';
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
  } catch { return ''; }
}

// A YouTube video that costs nothing until someone presses play: a thumbnail and a play button.
// Pressing play swaps in YouTube's privacy-enhanced player (youtube-nocookie.com).
export function videoCard(url, title = '') {
  const id = youtubeId(url);
  if (!id) return '';
  const label = title ? `Play video: ${title}` : 'Play video';
  // The "Watch on YouTube" link stays under the player, in case YouTube won't play it inside the page.
  return `<div class="yt-wrap"><div class="yt" data-yt="${id}" data-title="${esc(title)}">
    <button type="button" class="yt-play" aria-label="${esc(label)}">
      <img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" decoding="async">
      <span class="yt-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7.5v9l7.5-4.5z"/></svg></span>
    </button>
  </div><a class="yt-link" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Watch on YouTube</a></div>`;
}
export function wireVideos(scope = document) {
  scope.querySelectorAll('.yt').forEach(box => box.querySelector('.yt-play')?.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${box.dataset.yt}?autoplay=1&rel=0`;
    frame.title = box.dataset.title || 'YouTube video';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allowFullscreen = true;
    box.replaceChildren(frame);
    box.classList.add('is-playing');
  }, { once: true }));
}

export const GUIDE_KINDS = { install: 'Installation', setup: 'Setup', howto: 'How-to' };
export const guideHref = (project, guide) => `guide.html?p=${encodeURIComponent(project.id)}&g=${encodeURIComponent(guide.slug)}`;

// Turns text typed in the Studio Portal into safe HTML: a blank line starts a new paragraph, lines starting
// with "-" become a bullet list, lines starting with "1." a numbered list, and web addresses become links.
// Everything is escaped first, so nothing typed can run as code on the page.
const linkify = html => html.replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)'"]/g, url => `<a href="${url}" target="_blank" rel="noopener">${url.replace(/^https?:\/\//, '')}</a>`);
export function richText(text) {
  const blocks = String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  return blocks.map(block => {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.every(l => /^[-•*]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${linkify(esc(l.replace(/^[-•*]\s+/, '')))}</li>`).join('')}</ul>`;
    if (lines.every(l => /^\d+[.)]\s+/.test(l))) return `<ol>${lines.map(l => `<li>${linkify(esc(l.replace(/^\d+[.)]\s+/, '')))}</li>`).join('')}</ol>`;
    return `<p>${lines.map(l => linkify(esc(l))).join('<br>')}</p>`;
  }).join('');
}

let supabasePromise;
export const getClient = () => {
  supabasePromise ||= (async () => {
    const config = await import('./supabase-config.js');
    if (!config.SUPABASE_URL || !config.SUPABASE_PUBLISHABLE_KEY) return null;
    const { createClient } = await import('./vendor/supabase-js-2.45.4.mjs');
    return createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  })().catch(() => null);
  return supabasePromise;
};

export const loadLocal = async () => {
  try {
    const data = await fetch('projects.json').then(r => (r.ok ? r.json() : []));
    return Array.isArray(data) ? data.map(normalize) : [];
  } catch { return []; }
};

// The online catalogue, or null when it can't be reached (callers fall back to projects.json).
export const loadOnline = async () => {
  try {
    const client = await getClient();
    if (!client) return null;
    const { data, error } = await client.from('projects').select('*').eq('published', true).order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(normalize);
  } catch (error) {
    console.warn('Using the local project catalog because the online catalog could not be reached.', error);
    return null;
  }
};

export const projectHref = project => `project.html?id=${encodeURIComponent(project.id)}`;

// Questions and answers, grouped by topic. Used on project pages and the Help page.
export function faqMarkup(faqs, headingLevel = 3) {
  const groups = [];
  for (const f of faqs) {
    const topic = String(f.topic || '').trim();
    let g = groups.find(x => x.topic.toLowerCase() === topic.toLowerCase());
    if (!g) groups.push(g = { topic, items: [] });
    g.items.push(f);
  }
  const titled = groups.some(g => g.topic);
  return groups.map(g => `<div class="faq-group">${titled ? `<h${headingLevel} class="faq-topic">${esc(g.topic || 'More questions')}</h${headingLevel}>` : ''}${g.items.map(f => `<details class="faq"><summary>${esc(f.question)}<span class="faq-icon" aria-hidden="true"></span></summary><div class="faq-answer rich">${richText(f.answer)}</div></details>`).join('')}</div>`).join('');
}
