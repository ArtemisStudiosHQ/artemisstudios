// Writes a full page for every published project, for example artemis-pos.html, with the project's
// text built in so search engines and Google AdSense can read it without running any script.
// GitHub runs this every hour (see .github/workflows/project-pages.yml). It can also be run by hand:
//   node scripts/build-project-pages.mjs
//
// It also writes pages.json (which project has which page, read by the website and the Studio Portal)
// and sitemap.xml. Visitors still see changes straight away: each page loads the newest details when
// it opens, the same way project.html does.

import { readFile, writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { normalize, esc, categoryName, creditText, isStudio, phaseInfo } from '../catalog.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../supabase-config.js';

const SITE = 'https://artemisstudios.dev';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const at = file => path.join(root, file);

// Names the website already uses, so a project can never overwrite them.
const TAKEN = new Set(['index', 'contact', 'guide', 'help', 'privacy', 'project', '404', 'pages', 'sitemap', 'robots', 'ads']);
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
  return `<!-- Written by scripts/build-project-pages.mjs from the Studio Portal. Changes here are replaced every hour. -->\n${html}`;
}

const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?select=*&published=eq.true&order=created_at.desc`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` } });
if (!res.ok) throw new Error(`Could not read the projects (${res.status}).`);
const rows = await res.json();
if (!Array.isArray(rows)) throw new Error('The projects did not come back as a list.');

const template = await readFile(at('project.html'), 'utf8');
const before = JSON.parse(await readFile(at('pages.json'), 'utf8').catch(() => '{"pages":{}}')).pages || {};
const pages = {};
let written = 0;
for (const row of rows) {
  const p = normalize(row);
  if (!p.id || !p.name) continue;
  if (!p.credit.ownPage) continue; // card-only client work has no page
  const file = fileFor(p.id); if (!file) continue;
  const html = page(template, p, file);
  const old = await readFile(at(file), 'utf8').catch(() => '');
  if (old !== html) { await writeFile(at(file), html); written++; }
  pages[p.id] = { file, updated: row.updated_at || row.created_at || '' };
}

// A project that was taken down or made card-only loses its page. Only pages this script made are removed.
let removed = 0;
for (const [id, info] of Object.entries(before)) {
  if (!pages[id] && info?.file && !Object.values(pages).some(x => x.file === info.file)) { await unlink(at(info.file)).catch(() => {}); removed++; }
}

// The date only changes when something did, so an hour with no changes saves nothing.
const prev = JSON.parse(await readFile(at('pages.json'), 'utf8').catch(() => '{}'));
const changed = written || removed || JSON.stringify(before) !== JSON.stringify(pages);
await writeFile(at('pages.json'), `${JSON.stringify({ built: !changed && prev.built ? prev.built : new Date().toISOString(), pages }, null, 1)}\n`);

const day = s => (String(s || '').slice(0, 10) || new Date().toISOString().slice(0, 10));
const fixed = [['', '1.0'], ['help.html', '0.7'], ['contact.html', '0.6'], ['privacy.html', '0.3']];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${fixed.map(([f, pr]) => `  <url><loc>${SITE}/${f}</loc><priority>${pr}</priority></url>`).join('\n')}
${Object.values(pages).map(x => `  <url><loc>${SITE}/${x.file}</loc><lastmod>${day(x.updated)}</lastmod><priority>0.8</priority></url>`).join('\n')}
</urlset>
`;
await writeFile(at('sitemap.xml'), sitemap);

console.log(`${Object.keys(pages).length} project pages. ${written} written, ${removed} removed.`);
