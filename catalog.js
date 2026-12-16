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
  // The planet's colour follows the moon phase, so it changes as the project grows:
  // new moon crimson, crescent turquoise, gibbous violet, full moon (released) gold like a sunrise.
  const PHASE_HUE = { new: 'rose', crescent: 'teal', gibbous: 'violet', full: 'gold' };
  const accent = PHASE_HUE[project.phase] || 'rose';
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
      .map(g => ({ ...g, videos: linksOf(g), steps: list(g.steps).filter(Boolean).map(st => ({ ...st, videos: linksOf(st) })).filter(st => st.title || st.text || st.image_url || st.videos.length) })),
    faqs: list(row.faqs).filter(f => f && f.question && f.answer),
    demoVideo: row.demo_video && /^https:\/\//.test(row.demo_video.url || '') ? row.demo_video.url : '',
    videos: list(row.videos).filter(v => v && videoLink(v.url)),
    createdAt: row.created_at || '',
    credit: creditOf((row.store_links || row.stores || {}).credit || row.credit),
  };
};

// ── Who made it ──
// Artemis Studios' own products, work built for a client, built with a partner, work we helped build, and templates.
const CREDIT_KINDS = ['client', 'partner', 'helped', 'template'];
const creditOf = c => {
  const kind = CREDIT_KINDS.includes(c?.kind) ? c.kind : 'studio';
  return { kind, company: String(c?.company || '').trim(), url: /^https?:\/\//i.test(c?.url || '') ? c.url : '', role: String(c?.role || '').trim(), ownPage: kind === 'studio' || c?.own_page !== false };
};
export const isStudio = p => !p.credit || p.credit.kind === 'studio';
// The badge on cards and the line on project pages, like "Built for Adom Mart".
export const creditText = p => {
  const { kind, company } = p.credit || {};
  if (kind === 'client') return company ? `Built for ${company}` : 'Client project';
  if (kind === 'partner') return company ? `Built with ${company}` : 'Partner project';
  if (kind === 'helped') return company ? `Helped build, for ${company}` : 'We helped build it';
  if (kind === 'template') return 'Template';
  return '';
};

// Collections. The first three were the original fixed ones and are stored as short keys; any collection
// typed in the Studio Portal is stored as its name. The filter buttons on Our Work come from these.
export const CATEGORY_NAMES = { business: 'Business tools', mobile: 'Mobile apps', games: 'Games', web: 'Web & digital', experiments: 'Experiments' };
export const categoryName = c => CATEGORY_NAMES[c] || String(c || '').trim();
export const categoryKey = c => categoryName(c).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ── Videos ──
// Every link saved on a guide or a step (a list now; older saves had a single video_url), cleaned, no repeats.
const linksOf = x => [...new Set([...list(x.video_urls), x.video_url].map(videoLink).filter(Boolean))];

// A YouTube link split into its video id (v) and playlist id (list). Works with watch, youtu.be, shorts,
// embed and playlist addresses. Either part is '' when the link has none.
export function youtubeRef(url) {
  try {
    const u = new URL(String(url || '').trim());
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let v = '';
    if (host === 'youtu.be') v = u.pathname.slice(1);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') v = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/) || [])[1] || '';
    else return { v: '', list: '' };
    const list = u.searchParams.get('list') || '';
    return { v: /^[A-Za-z0-9_-]{11}$/.test(v) ? v : '', list: /^[A-Za-z0-9_-]{10,64}$/.test(list) ? list : '' };
  } catch { return { v: '', list: '' }; }
}
// Any web link, made safe to put in a page: http(s) only. A link typed without https:// gets it added.
export function videoLink(url) {
  let s = String(url || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s.replace(/^\/+/, '')}`;
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : ''; } catch { return ''; }
}

// A YouTube video or playlist that costs nothing until someone presses play: a thumbnail and a play button.
// Pressing play swaps in YouTube's privacy-enhanced player (youtube-nocookie.com).
export function videoCard(url, title = '') {
  const { v, list } = youtubeRef(url);
  if (!v && !list) {
    // Not YouTube: a card that opens the link in a new tab.
    const href = videoLink(url);
    if (!href) return '';
    const host = new URL(href).hostname.replace(/^www\./, '');
    return `<div class="yt-wrap"><a class="yt yt-out" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(`Watch the video${title ? `: ${title}` : ''} (opens ${host} in a new tab)`)}">
      <span class="yt-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7.5v9l7.5-4.5z"/></svg></span>
      <span class="yt-host">${esc(host)}</span>
    </a><a class="yt-link" href="${esc(href)}" target="_blank" rel="noopener">Watch on ${esc(host)}</a></div>`;
  }
  const playlist = !v;
  const label = `${playlist ? 'Play playlist' : 'Play video'}${title ? `: ${title}` : ''}`;
  const watch = playlist ? `https://www.youtube.com/playlist?list=${list}` : `https://www.youtube.com/watch?v=${v}${list ? `&list=${list}` : ''}`;
  // A playlist link has no video id, so its thumbnail is looked up in wireVideos().
  // The "Watch on YouTube" link stays under the player, in case YouTube won't play it inside the page.
  return `<div class="yt-wrap"><div class="yt" data-yt="${v}" data-list="${list}" data-title="${esc(title)}">
    <button type="button" class="yt-play" aria-label="${esc(label)}">
      <img${v ? ` src="https://i.ytimg.com/vi/${v}/hqdefault.jpg"` : ''} alt="" loading="lazy" decoding="async">
      <span class="yt-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7.5v9l7.5-4.5z"/></svg></span>
    </button>
  </div><a class="yt-link" href="${watch}" target="_blank" rel="noopener">${playlist ? 'Watch the playlist on YouTube' : 'Watch on YouTube'}</a></div>`;
}
export function wireVideos(scope = document) {
  scope.querySelectorAll('.yt').forEach(box => {
    const { yt, list } = box.dataset;
    const img = box.querySelector('.yt-play img');
    // Playlist thumbnail: YouTube's public oEmbed lookup gives the first video's picture.
    if (img && !yt && list) {
      fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/playlist?list=${list}`)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(d => { if (d && /^https:\/\/i\.ytimg\.com\//.test(d.thumbnail_url || '')) img.src = d.thumbnail_url; })
        .catch(() => {});
    }
    box.querySelector('.yt-play')?.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube-nocookie.com/embed/${yt || 'videoseries'}?${list ? `list=${list}&` : ''}autoplay=1&rel=0`;
      frame.title = box.dataset.title || 'YouTube video';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.allowFullscreen = true;
      box.replaceChildren(frame);
      box.classList.add('is-playing');
    }, { once: true });
  });
}

export const GUIDE_KINDS = { install: 'Installation', setup: 'Setup', howto: 'How-to' };
export const guideHref = (project, guide) => guideMap[`${project.id}/${guide.slug}`]?.file || `guide.html?p=${encodeURIComponent(project.id)}&g=${encodeURIComponent(guide.slug)}`;
export const guidePageFor = (projectId, slug) => guideMap[`${projectId}/${slug}`]?.file || '';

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

// Released first, then gibbous (beta), crescent (in development), new moon (concept). Newest first within each phase.
const PHASE_ORDER = { full: 0, gibbous: 1, crescent: 2, new: 3 };
const byPhase = list => list.slice().sort((a, b) => (PHASE_ORDER[a.phase] ?? 3) - (PHASE_ORDER[b.phase] ?? 3));

let pageMap = {}, guideMap = {};
export const pagesReady = typeof location === 'undefined' ? Promise.resolve() : fetch('pages.json', { cache: 'no-cache' })
  .then(r => (r.ok ? r.json() : {})).then(d => { pageMap = d?.pages && typeof d.pages === 'object' ? d.pages : {}; guideMap = d?.guides && typeof d.guides === 'object' ? d.guides : {}; }).catch(() => {});

export const loadLocal = async () => {
  await pagesReady;
  try {
    const data = await fetch('projects.json').then(r => (r.ok ? r.json() : []));
    return Array.isArray(data) ? byPhase(data.map(normalize)) : [];
  } catch { return []; }
};

// The online catalogue, or null when it can't be reached (callers fall back to projects.json).
export const loadOnline = async () => {
  await pagesReady;
  try {
    const client = await getClient();
    if (!client) return null;
    const { data, error } = await client.from('projects').select('*').eq('published', true).order('created_at', { ascending: false });
    if (error) throw error;
    return byPhase((data || []).map(normalize));
  } catch (error) {
    console.warn('Using the local project catalog because the online catalog could not be reached.', error);
    return null;
  }
};

// Projects with a full page of their own (written every 10 minutes by scripts/build-project-pages.mjs) link to it.
// Until a project's page is written, project.html shows it.
export const projectHref = project => pageMap[project.id]?.file || `project.html?id=${encodeURIComponent(project.id)}`;
export const pageFor = id => pageMap[id]?.file || '';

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
