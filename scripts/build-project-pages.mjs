// Writes a full page for every published project, for example artemis-pos.html, with the project's
// text built in so search engines and Google AdSense can read it without running any script.
// GitHub runs this every 10 minutes (see .github/workflows/project-pages.yml). It can also be run by hand:
//   node scripts/build-project-pages.mjs
//
// It also writes pages.json (which project has which page, read by the website and the Studio Portal)
// and sitemap.xml. Visitors still see changes straight away: each page loads the newest details when
// it opens, the same way project.html does.

import { readFile, writeFile, unlink, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { normalize, esc, categoryName, creditText, isStudio, phaseInfo, phaseMarkup, projectArt } from '../catalog.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../supabase-config.js';

const SITE = 'https://artemisstudios.dev';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const at = file => path.join(root, file);

// Names the website already uses, so a project can never overwrite them.
const TAKEN = new Set(['index', 'contact', 'guide', 'help', 'privacy', 'project', '404', 'pages', 'sitemap', 'robots', 'ads', 'about', 'articles']);
const fileFor = id => {
  const slug = String(id).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slug) return '';
  return `${TAKEN.has(slug) ? `${slug}-project` : slug}.html`;
};

const attr = s => esc(String(s || '').replace(/\s+/g, ' ').trim());
const short = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };

function featureGroups(lines) {
  const groups = []; let current = { title: '', items: [] };
  for (const raw of lines) {
    const line = String(raw).trim(); if (!line) continue;
    if (/:$/.test(line) && line.length < 60) { if (current.title || current.items.length) groups.push(current); current = { title: line.replace(/:$/, ''), items: [] }; }
    else current.items.push(line.replace(/^[-•*]\s*/, ''));
  }
  if (current.title || current.items.length) groups.push(current);
  return groups.filter(g => g.items.length);
}

// The text of the page, in plain HTML. project.js draws the full page over it when it opens.
function body(p) {
  const studio = isStudio(p);
  const phase = phaseInfo[p.phase] ? p.phase : 'new';
  const meta = studio ? esc(`${phaseInfo[phase].name}: ${phaseInfo[phase].label}`) : esc(creditText(p));
  const about = String(p.description || '').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
  const groups = featureGroups(p.features);
  const facts = [
    p.type && ['Type', p.type], categoryName(p.category) && ['Collection', categoryName(p.category)],
    p.platforms.length && ['Works on', p.platforms.join(', ')], p.version && ['Version', p.version],
    !studio && p.credit.company && [p.credit.kind === 'partner' ? 'Made with' : 'Made for', p.credit.company],
    !studio && p.credit.role && ['Our part', p.credit.role],
  ].filter(Boolean);
  const faqs = p.faqs.slice(0, 40);
  return `
      <section class="p-hero p-static" aria-labelledby="p-title">
        <div class="p-head"><div>
          <div class="p-meta"><span>${meta}</span><span>${esc(p.type || (studio ? 'Digital product' : 'Client project'))}</span></div>
          <h1 id="p-title" class="page-title">${esc(p.name)}</h1>
          ${p.summary ? `<p class="p-summary">${esc(p.summary)}</p>` : ''}
        </div></div>
      </section>
      <div class="p-body page-section"><div>
        ${about.length ? `<section><h2 class="page-h">About ${esc(p.name)}</h2><div class="p-about">${about.map(t => `<p>${esc(t)}</p>`).join('')}</div></section>` : ''}
        ${groups.length ? `<section class="page-section"><h2 class="page-h">Features</h2><div class="p-features">${groups.map(g => `<div class="feature-group">${g.title ? `<h3>${esc(g.title)}</h3>` : ''}<ul>${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div></section>` : ''}
        ${facts.length ? `<section class="page-section"><h2 class="page-h">Details</h2><dl class="p-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}
        ${p.releaseNotes ? `<section class="page-section"><h2 class="page-h">What's new${p.version ? ` in ${esc(p.version)}` : ''}</h2><div class="p-about">${p.releaseNotes.split(/\n+/).map(t => t.trim()).filter(Boolean).map(t => `<p>${esc(t.replace(/^[-•*]\s*/, ''))}</p>`).join('')}</div></section>` : ''}
        ${faqs.length ? `<section class="page-section"><h2 class="page-h">Questions</h2>${faqs.map(f => `<h3>${esc(f.question)}</h3><p>${esc(String(f.answer).replace(/\s+/g, ' '))}</p>`).join('')}</section>` : ''}
      </div></div>`;
}

function page(template, p, file) {
  const url = `${SITE}/${file}`;
  const title = `${p.name} — Artemis Studios`;
  const desc = short(p.summary || p.description || `${p.name} from Artemis Studios.`, 160);
  const image = p.artwork && /^https:\/\//.test(p.artwork) ? p.artwork : `${SITE}/assets/og-image.jpg`;
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${attr(desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${attr(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${attr(desc)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${attr(url)}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${attr(title)}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${attr(desc)}`);
  if (image !== `${SITE}/assets/og-image.jpg`) html = html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*/g, `$1${attr(image)}`);
  html = html.replace('<meta property="og:type"', `<link rel="canonical" href="${attr(url)}">\n  <meta property="og:type"`);
  // The template's empty box (shown while it waits) becomes the project's text.
  const empty = /<div id="project-root" class="p-loading" aria-live="polite">\s*<div class="p-sky"><\/div>\s*<\/div>/;
  if (!empty.test(html)) throw new Error('project.html has changed: the project-root box was not found.');
  html = html.replace(empty, () => `<div id="project-root" data-id="${attr(p.id)}" aria-live="polite">${body(p)}\n    </div>`);
  return `<!-- Written by scripts/build-project-pages.mjs from the Studio Portal. Changes here are replaced every 10 minutes. -->\n${html}`;
}

const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?select=*&published=eq.true&order=created_at.desc`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` } });
if (!res.ok) throw new Error(`Could not read the projects (${res.status}).`);
const rows = await res.json();
if (!Array.isArray(rows)) throw new Error('The projects did not come back as a list.');

const template = await readFile(at('project.html'), 'utf8');
const saved = JSON.parse(await readFile(at('pages.json'), 'utf8').catch(() => '{}'));
const before = saved.pages || {};
const beforeFiles = new Set([...Object.values(before), ...Object.values(saved.guides || {}), ...(saved.articles || [])].map(x => x?.file).filter(Boolean));
const pages = {}, guidePages = {}, articleList = [];
const used = new Set();
let written = 0;
const put = async (file, html) => {
  used.add(file);
  const old = await readFile(at(file), 'utf8').catch(() => '');
  if (old !== html) { await writeFile(at(file), html); written++; }
};
const projects = rows.map(normalize).filter(p => p.id && p.name);
const ORDER = { full: 0, gibbous: 1, crescent: 2, new: 3 };
projects.sort((a, b) => (ORDER[a.phase] ?? 3) - (ORDER[b.phase] ?? 3));
const rowOf = id => rows.find(r => r.id === id) || {};

for (const p of projects) {
  if (!p.credit.ownPage) continue; // card-only client work has no page
  const file = fileFor(p.id); if (!file) continue;
  await put(file, page(template, p, file));
  pages[p.id] = { file, updated: rowOf(p.id).updated_at || rowOf(p.id).created_at || '' };
}

// ── Guides: one full page each, for example artemis-pos-installing-artemis-pos-on-windows.html ──
const guideTemplate = await readFile(at('guide.html'), 'utf8');
const slugOf = s => String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
function guidePage(p, g, file) {
  const url = `${SITE}/${file}`, title = `${g.title} — Artemis Studios`;
  const desc = short(g.summary || `${g.title}: a step-by-step guide for ${p.name}.`, 160);
  let html = guideTemplate
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${attr(desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${attr(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${attr(desc)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${attr(url)}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${attr(title)}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${attr(desc)}`);
  if (!/<link rel="canonical"/.test(html)) html = html.replace('<meta property="og:type"', `<link rel="canonical" href="${attr(url)}">\n  <meta property="og:type"`);
  else html = html.replace(/(<link rel="canonical" href=")[^"]*/, `$1${attr(url)}`);
  const empty = /<div id="guide-root" class="p-loading" aria-live="polite">\s*<div class="g-loading"><\/div>\s*<\/div>/;
  if (!empty.test(html)) throw new Error('guide.html has changed: the guide-root box was not found.');
  const steps = g.steps.map((st, i) => `<li class="g-step"><div class="g-body">${st.title ? `<h2 class="g-step-title">Step ${i + 1}: ${esc(st.title)}</h2>` : `<h2 class="g-step-title">Step ${i + 1}</h2>`}${st.text ? String(st.text).split(/\n\s*\n/).map(t => `<p>${esc(t.trim())}</p>`).join('') : ''}</div></li>`).join('');
  const inner = `<header class="g-head"><div class="g-meta"><span>${esc(p.name)}</span><span>${g.steps.length} step${g.steps.length === 1 ? '' : 's'}</span></div><h1 class="page-title g-title">${esc(g.title)}</h1>${g.summary ? `<p class="g-summary">${esc(g.summary)}</p>` : ''}</header><ol class="g-steps">${steps}</ol>`;
  html = html.replace(empty, () => `<div id="guide-root" data-p="${attr(p.id)}" data-g="${attr(g.slug)}" aria-live="polite">${inner}\n    </div>`);
  return `<!-- Written by scripts/build-project-pages.mjs from the Studio Portal. Changes here are replaced every 10 minutes. -->\n${html}`;
}
for (const p of projects) {
  if (!pages[p.id]) continue;
  for (const g of p.guides) {
    const file = `${pages[p.id].file.replace(/\.html$/, '')}-${slugOf(g.slug)}.html`;
    if (!slugOf(g.slug) || used.has(file)) continue;
    await put(file, guidePage(p, g, file));
    guidePages[`${p.id}/${g.slug}`] = { file, updated: pages[p.id].updated };
  }
}

// ── Articles: each text file in the articles folder becomes a page ──
// A file starts with lines like "title: …", "description: …", "date: 2026-12-16", "topic: …",
// then a blank line, then the article. "## " starts a heading, "- " a bullet, "1. " a numbered step.
const aboutShell = await readFile(at('about.html'), 'utf8');
const inline = t => esc(t).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|[a-z0-9-]+\.html(?:#[\w-]+)?)\)/g, (m, text, href) => `<a href="${href}">${text}</a>`);
function markdown(text) {
  const out = []; let list = null, para = [];
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{2,3})\s+(.*)/))) { flushPara(); flushList(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if ((m = line.match(/^\s*[-*]\s+(.*)/)) || (m = line.match(/^\s*\d+\.\s+(.*)/))) {
      flushPara(); const tag = /^\s*\d+\./.test(line) ? 'ol' : 'ul';
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push(m[1]); continue;
    }
    flushList(); para.push(line.trim());
  }
  flushPara(); flushList();
  return out.join('\n    ');
}
const longDate = d => { const t = new Date(`${d}T12:00:00Z`); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
const closing = (h, line, a, b) => `
    <section class="closing-section">
      <h2>${h}</h2>
      <p>${line}</p>
      <div class="hero-actions">
        <a href="${a[0]}" class="button button-primary">${a[1]}</a>
        <a href="${b[0]}" class="button button-quiet">${b[1]}</a>
      </div>
    </section>`;
function shellPage(file, title, desc, main, extraHead = '') {
  const url = `${SITE}/${file}`;
  let html = aboutShell
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${attr(desc)}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${attr(url)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${attr(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${attr(desc)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${attr(url)}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${attr(title)}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${attr(desc)}`)
    .replace(/<main id="content"[\s\S]*?<\/main>/, () => main);
  if (extraHead) html = html.replace('</head>', `  ${extraHead}\n</head>`);
  return `<!-- Written by scripts/build-project-pages.mjs. Edit the articles folder, not this file. -->\n${html}`;
}
const articleFiles = (await readdir(at('articles')).catch(() => [])).filter(f => /\.(md|txt)$/.test(f)).sort();
const articles = [];
for (const name of articleFiles) {
  const text = (await readFile(at(`articles/${name}`), 'utf8')).replace(/\r\n/g, '\n');
  const split = text.indexOf('\n\n'); if (split < 0) continue;
  const meta = Object.fromEntries(text.slice(0, split).split('\n').map(l => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(m => [m[1].toLowerCase(), m[2].trim()]));
  if (!meta.title) continue;
  const slug = slugOf(name.replace(/\.(md|txt)$/, ''));
  let file = `${slug}.html`;
  if (TAKEN.has(slug) || used.has(file)) file = `${slug}-article.html`;
  articles.push({ file, title: meta.title, description: meta.description || '', date: meta.date || '', topic: meta.topic || '', body: text.slice(split + 2) });
}
articles.sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.title.localeCompare(b.title));
for (const a of articles) {
  const others = articles.filter(x => x !== a).slice(0, 4);
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.date || undefined, author: { '@type': 'Organization', name: 'Artemis Studios', url: SITE }, publisher: { '@type': 'Organization', name: 'Artemis Studios', url: SITE }, mainEntityOfPage: `${SITE}/${a.file}` }).replace(/</g, '\\u003c');
  const main = `<main id="content" class="page legal-page">
    <article class="legal article">
    <p class="article-crumbs"><a href="articles.html">Articles</a>${a.topic ? `<span>${esc(a.topic)}</span>` : ''}</p>
    <h1 class="page-title">${esc(a.title)}</h1>
    ${a.date ? `<p class="updated">By Artemis Studios, ${esc(longDate(a.date))}</p>` : ''}
    ${a.description ? `<p class="lede">${esc(a.description)}</p>` : ''}
    ${markdown(a.body)}
    ${others.length ? `<aside class="summary article-more"><h2>More articles</h2><ul>${others.map(o => `<li><a href="${o.file}">${esc(o.title)}</a></li>`).join('')}</ul></aside>` : ''}
    </article>${closing('Running a shop?', 'Artemis POS keeps your stock, cash, mobile money and credit in one place, and works without the internet.', ['artemis-pos.html', 'See Artemis POS'], ['contact.html', 'Ask us a question'])}
  </main>`;
  await put(a.file, shellPage(a.file, `${a.title} — Artemis Studios`, short(a.description || a.title, 160), main, `<script type="application/ld+json">${ld}</script>`));
  articleList.push({ file: a.file, title: a.title, date: a.date });
}
{
  const main = `<main id="content" class="page legal-page">
    <div class="legal articles-index">
    <h1 class="page-title">Articles</h1>
    <p class="lede">Practical advice for people who run shops and small businesses: stock, cash, mobile money, pricing, credit and the tools that help.</p>
    ${articles.length ? `<ul class="article-list">${articles.map(a => `<li><a href="${a.file}"><b>${esc(a.title)}</b>${a.description ? `<span>${esc(a.description)}</span>` : ''}<small>${esc([a.topic, longDate(a.date)].filter(Boolean).join(', '))}</small></a></li>`).join('')}</ul>` : '<p>New articles are on the way.</p>'}
    </div>${closing('Want an article on something else?', 'Tell us what you would like to read about, or ask us anything about running your shop.', ['contact.html', 'Send us a message'], ['help.html', 'Help and guides'])}
  </main>`;
  await put('articles.html', shellPage('articles.html', 'Articles — Artemis Studios', 'Practical advice for shops and small businesses: counting stock, handling cash and mobile money, pricing, selling on credit and choosing tools.', main));
}

// ── Pages that already exist get their text written in too: the home page cards and the Help page ──
const swap = async (file, re, inner) => {
  const old = await readFile(at(file), 'utf8');
  if (!re.test(old)) { console.warn(`${file}: the box to fill was not found, left as it is.`); return; }
  const html = old.replace(re, (m, open, close) => `${open}${inner}${close}`);
  if (html !== old) { await writeFile(at(file), html); written++; }
};
const studioOwn = projects.filter(isStudio);
const cards = studioOwn.map(p => {
  const phase = phaseInfo[p.phase] ? p.phase : 'new';
  return `<article class="project-card"><a class="project-open" href="${esc(pages[p.id]?.file || `project.html?id=${encodeURIComponent(p.id)}`)}"><div class="project-visual">${projectArt(p)}<span class="project-status">${phaseMarkup(phase)}</span></div><div class="project-body"><span class="project-type">${esc(p.type || 'Digital product')}</span><h3>${esc(p.name)}</h3><p class="project-summary">${esc(p.summary)}</p><span class="project-action">Read more</span></div></a></article>`;
}).join('');
await swap('index.html', /(<div id="project-grid" class="project-grid" aria-live="polite">)[\s\S]*?(<\/div>\n\s*<p class="catalog-note">)/, cards);
await swap('index.html', /(<div id="project-count" class="project-count" aria-live="polite">)[^<]*(<\/div>)/, `${studioOwn.length} ${studioOwn.length === 1 ? 'project' : 'projects'}`);
const withHelp = projects.filter(p => pages[p.id] && (p.guides.length || p.faqs.length));
const help = withHelp.map(p => `<section class="help-app"><a class="help-app-head" href="${esc(pages[p.id].file)}"><h2>${esc(p.name)}</h2></a>${p.guides.length ? `<div class="guide-grid">${p.guides.map(g => { const gp = guidePages[`${p.id}/${g.slug}`]; return gp ? `<a class="guide-card" href="${esc(gp.file)}"><b>${esc(g.title)}</b>${g.summary ? `<span class="guide-summary">${esc(g.summary)}</span>` : ''}<span class="guide-meta">${g.steps.length} step${g.steps.length === 1 ? '' : 's'}</span></a>` : ''; }).join('')}</div>` : ''}${p.faqs.length ? p.faqs.map(f => `<h3>${esc(f.question)}</h3><p>${esc(String(f.answer).replace(/\s+/g, ' '))}</p>`).join('') : ''}</section>`).join('');
await swap('help.html', /(<div id="help-root" aria-live="polite">)[\s\S]*?(<\/div>\n\s*<section class="closing-section">)/, help || '<p class="help-empty">Guides and answers will appear here soon.</p>');

// A project, guide or article that was taken down loses its page. Only pages this script made are removed.
let removed = 0;
for (const file of beforeFiles) if (!used.has(file)) { await unlink(at(file)).catch(() => {}); removed++; }

// The date only changes when something did, so a run with no changes saves nothing.
const record = { pages, guides: guidePages, articles: articleList };
const changed = written || removed || JSON.stringify({ pages: saved.pages, guides: saved.guides, articles: saved.articles }) !== JSON.stringify(record);
await writeFile(at('pages.json'), `${JSON.stringify({ built: !changed && saved.built ? saved.built : new Date().toISOString(), ...record }, null, 1)}\n`);

const day = s => (String(s || '').slice(0, 10) || new Date().toISOString().slice(0, 10));
const fixed = [['', '1.0'], ['about.html', '0.7'], ['articles.html', '0.8'], ['help.html', '0.7'], ['contact.html', '0.6'], ['privacy.html', '0.3']];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${fixed.map(([f, pr]) => `  <url><loc>${SITE}/${f}</loc><priority>${pr}</priority></url>`).join('\n')}
${Object.values(pages).map(x => `  <url><loc>${SITE}/${x.file}</loc><lastmod>${day(x.updated)}</lastmod><priority>0.8</priority></url>`).join('\n')}
${Object.values(guidePages).map(x => `  <url><loc>${SITE}/${x.file}</loc><lastmod>${day(x.updated)}</lastmod><priority>0.6</priority></url>`).join('\n')}
${articleList.map(x => `  <url><loc>${SITE}/${x.file}</loc>${x.date ? `<lastmod>${day(x.date)}</lastmod>` : ''}<priority>0.7</priority></url>`).join('\n')}
</urlset>
`.replace(/\n\n+/g, '\n');
await writeFile(at('sitemap.xml'), sitemap);

console.log(`${Object.keys(pages).length} project pages, ${Object.keys(guidePages).length} guide pages, ${articleList.length} articles. ${written} files written, ${removed} removed.`);
