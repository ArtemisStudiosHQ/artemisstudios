// Contact details and social links from the Studio Portal ("Contact and social links"), shown in the
// footer of every page and on the contact page. Stored in Supabase (site_details). Until they load, or
// if they can't, the page keeps the email written into it.
import { esc, getClient } from './catalog.js?v=20261211w';
import { SOCIAL_BY_KEY, CONTACT_ICONS, iconSvg, socialUrl, phoneHref, emailOk } from './social-icons.js?v=20261211s';

const CACHE = 'artemis-site-details';
const STATIC_EMAIL = 'contact.artemis.care@gmail.com';

const clean = row => ({
  email: emailOk(row?.email) ? String(row.email).trim() : '',
  phone: phoneHref(row?.phone) ? String(row.phone).trim() : '',
  location: String(row?.location || '').trim().slice(0, 120),
  socials: (Array.isArray(row?.socials) ? row.socials : [])
    .map(x => ({ s: SOCIAL_BY_KEY[x?.platform], url: socialUrl(x?.platform, x?.url) }))
    .filter(x => x.s && x.url),
});

const link = ({ s, url }, withName) =>
  `<a class="social-link" href="${esc(url)}" target="_blank" rel="noopener me" data-brand="${s.color}" aria-label="Artemis Studios on ${esc(s.name)}"${withName ? '' : ` title="${esc(s.name)}"`}>${iconSvg(s.svg)}${withName ? `<span>${esc(s.name)}</span>` : ''}</a>`;

function paint(details) {
  // Email links that still show the original address.
  if (details.email) document.querySelectorAll(`a[href^="mailto:"][data-site-email], a[href="mailto:${STATIC_EMAIL}"]`).forEach(a => {
    if (a.textContent.includes('@')) a.textContent = details.email;
    a.href = `mailto:${details.email}`; a.dataset.siteEmail = '';
  });

  // Footer: a row of icons under the studio line.
  document.querySelectorAll('.footer-about').forEach(about => {
    let row = about.querySelector('.footer-social');
    if (!row) { row = document.createElement('div'); row.className = 'footer-social'; about.append(row); }
    row.innerHTML = details.socials.map(x => link(x, false)).join('');
    row.hidden = !details.socials.length;
  });

  // Contact page: named buttons, plus phone and location.
  const aside = document.querySelector('.contact-aside');
  if (aside) {
    let box = aside.querySelector('[data-site-contact]');
    if (!box) { box = document.createElement('section'); box.dataset.siteContact = ''; const first = aside.querySelector('section'); if (first) first.after(box); else aside.prepend(box); }
    const extras = [
      details.phone && `<a class="contact-line" href="${phoneHref(details.phone)}">${iconSvg(CONTACT_ICONS.phone)}<span>${esc(details.phone)}</span></a>`,
      details.location && `<p class="contact-line">${iconSvg(CONTACT_ICONS.location)}<span>${esc(details.location)}</span></p>`,
    ].filter(Boolean).join('');
    box.innerHTML = `<h2>Find us</h2>${details.socials.length ? `<div class="contact-socials">${details.socials.map(x => link(x, true)).join('')}</div>` : ''}${extras}`;
    box.hidden = !details.socials.length && !extras;
  }
  document.querySelectorAll('.social-link').forEach(a => a.style.setProperty('--brand', a.dataset.brand));
}

try { const cached = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (cached) paint(clean(cached)); } catch {}

(async () => {
  try {
    const client = await getClient();
    if (!client) return;
    const { data, error } = await client.from('site_details').select('email, phone, location, socials').eq('id', 1).maybeSingle();
    if (error || !data) return;
    try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch {}
    paint(clean(data));
  } catch {}
})();
