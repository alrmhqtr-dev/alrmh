// Writes the two pages (Arabic at /, English at /en/) plus robots.txt and sitemap.xml
// from content.mjs, before Vite builds or serves them.
//
// VITE_APP_URL  the customer app's address (default: the Vercel preview).
// VITE_SITE_URL this site's public address, e.g. https://alrmh.qa. Leave it unset on
//               previews: the pages then ask search engines not to index them.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-generator';
import { branches, strings } from '../content.mjs';
import { LOGO_PATHS, LOGO_VIEWBOX } from '../logo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const trim = (u) => (u || '').trim().replace(/\/+$/, '');
const APP_URL = trim(process.env.VITE_APP_URL) || 'https://alrmh-app-alrmhqtr-dev.vercel.app';
const SITE_URL = trim(process.env.VITE_SITE_URL);
const YEAR = new Date().getFullYear();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, p) => Object.entries(p).reduce((a, [k, v]) => a.split(`{${k}}`).join(v), s);
const tel = (phone) => `tel:${phone.replace(/\s+/g, '')}`;
const appLink = (lang, path = '/') => `${APP_URL}${path}?lang=${lang}`;
const pagePath = (lang) => (lang === 'ar' ? '/' : '/en/');

// ---------- drawings ----------

const icon = {
  phone:
    '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  out: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};
const svgIcon = (name, cls = 'icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icon[name]}</svg>`;

// The ALRMH logo, drawn in the current text colour.
const logo = (cls, label) =>
  `<svg class="${cls}" viewBox="${LOGO_VIEWBOX}" fill="currentColor" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true" focusable="false"'}>${LOGO_PATHS.map((d) => `<path d="${d}"/>`).join('')}</svg>`;

// A photo in two sizes (WebP, from public/images).
const photo = (name, alt, cls, sizes, w, h, small, large, eager = false) =>
  `<img class="${cls}" src="/images/${name}-${small}.webp" srcset="/images/${name}-${small}.webp ${small}w, /images/${name}-${large}.webp ${large}w" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;

// A tape measure: a tick per 2 px of a 1800-wide strip, numbered every 100 (one "centimetre" per 10 ticks).
// In Arabic it reads from the right, as the page does.
function tape(lang, label) {
  const W = 1800;
  const H = 44;
  const rtl = lang === 'ar';
  const x = (v) => (rtl ? W - v : v);
  let ticks = '';
  let nums = '';
  for (let v = 0; v <= W; v += 10) {
    const len = v % 100 === 0 ? 18 : v % 50 === 0 ? 12 : 7;
    ticks += `M${x(v) + 0.5} 0v${len}`;
    if (v % 100 === 0 && v > 0) nums += `<text x="${x(v)}" y="34">${v / 10}</text>`;
  }
  return `<div class="tape" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="${rtl ? 'xMaxYMid' : 'xMinYMid'} slice" aria-hidden="true" focusable="false">
  <rect width="${W}" height="${H}" fill="#D3A38D"/>
  <path d="${ticks}" stroke="#4A202A" stroke-width="1" fill="none"/>
  <g class="tape-nums" fill="#4A202A" text-anchor="middle">${nums}</g>
</svg></div>`;
}

function qr(text, label) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  const m = 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + m * 2} ${n + m * 2}" role="img" aria-label="${esc(label)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#2A1318"/></svg>`;
}

// ---------- page ----------

function jsonLd(lang) {
  const t = strings[lang];
  const graph = branches.map((b) => ({
    '@type': 'LocalBusiness',
    name: `${t.business}: ${b.name[lang]}`,
    telephone: b.phone.replace(/\s+/g, ''),
    hasMap: b.maps,
    address: {
      '@type': 'PostalAddress',
      ...(b.street ? { streetAddress: b.street[lang] } : {}),
      addressLocality: b.city[lang],
      addressCountry: 'QA',
    },
    ...(SITE_URL ? { url: SITE_URL + pagePath(lang) } : {}),
  }));
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

function head(lang) {
  const t = strings[lang];
  const alt = lang === 'ar' ? 'en' : 'ar';
  const seo = SITE_URL
    ? `<link rel="canonical" href="${SITE_URL}${pagePath(lang)}">
    <link rel="alternate" hreflang="ar" href="${SITE_URL}/">
    <link rel="alternate" hreflang="en" href="${SITE_URL}/en/">
    <link rel="alternate" hreflang="x-default" href="${SITE_URL}/">
    <meta property="og:url" content="${SITE_URL}${pagePath(lang)}">
    <meta property="og:image" content="${SITE_URL}/og.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">`
    : '<meta name="robots" content="noindex">';
  return `<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(t.title)}</title>
    <meta name="description" content="${esc(t.description)}">
    <meta name="theme-color" content="#4A202A">
    ${seo}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${esc(t.business)}">
    <meta property="og:title" content="${esc(t.title)}">
    <meta property="og:description" content="${esc(t.description)}">
    <meta property="og:locale" content="${lang === 'ar' ? 'ar_QA' : 'en_QA'}">
    <meta property="og:locale:alternate" content="${alt === 'ar' ? 'ar_QA' : 'en_QA'}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" type="image/png" href="/favicon.png">
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
    <script type="application/ld+json">${jsonLd(lang)}</script>
    <script type="module" src="/src/main.js"></script>
  </head>`;
}

function branchCard(b, lang) {
  const t = strings[lang];
  const name = b.name[lang];
  return `<li class="branch">
          <h3 class="branch-name">${esc(name)}</h3>
          <p class="branch-place">${svgIcon('pin')}<span>${esc(b.location[lang])}${b.street ? `<br><span class="branch-street">${esc(b.street[lang])}</span>` : ''}</span></p>
          <a class="branch-phone" href="${tel(b.phone)}" aria-label="${esc(fill(t.call, { name, phone: b.phone }))}">${svgIcon('phone')}<span dir="ltr">${esc(b.phone)}</span></a>
          <a class="btn btn-line" href="${esc(encodeURI(b.maps))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(fill(t.directionsLabel, { name }))}">${esc(t.directions)}${svgIcon('out', 'icon icon-out')}</a>
        </li>`;
}

function page(lang) {
  const t = strings[lang];
  const other = lang === 'ar' ? 'en' : 'ar';
  const home = pagePath(lang);
  return `<!doctype html>
<html lang="${t.lang}" dir="${t.dir}">
  ${head(lang)}
  <body>
    <a class="skip" href="#main">${esc(t.skip)}</a>
    <header class="top">
      <div class="wrap top-row">
        <a class="mark" href="${home}" aria-label="${esc(t.homeLabel)}">${logo('mark-logo')}</a>
        <nav class="nav" aria-label="${lang === 'ar' ? 'القائمة' : 'Main'}">
          <a href="#steps">${esc(t.navSteps)}</a>
          <a href="#app">${esc(t.navApp)}</a>
          <a href="#branches">${esc(t.navBranches)}</a>
        </nav>
        <div class="top-end">
          <a class="lang" href="${pagePath(other)}" hreflang="${other}" lang="${other}">${esc(t.otherLang)}</a>
          <a class="btn btn-dark btn-small" href="${appLink(lang)}">${esc(t.headerCta)}</a>
        </div>
      </div>
    </header>

    <main id="main">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero-split">
          <div class="hero-text">
            <div class="hero-text-inner">
              <p class="hero-business">${esc(t.business)}</p>
              <h1 id="hero-title">${esc(t.heroTitle)}</h1>
              <p class="hero-body">${esc(t.heroBody)}</p>
              <div class="actions">
                <a class="btn btn-gold" href="${appLink(lang)}">${esc(t.heroPrimary)}</a>
                <a class="btn btn-ghost" href="#branches">${esc(t.heroSecondary)}</a>
              </div>
            </div>
          </div>
          <div class="hero-media">
            ${photo('qatari', t.heroPhotoAlt, 'hero-photo', '(max-width: 860px) 100vw, 50vw', 1280, 1600, 720, 1280, true)}
          </div>
        </div>
        ${tape(lang, t.tapeLabel)}
      </section>

      <section class="steps" id="steps" aria-labelledby="steps-title">
        <div class="wrap">
          <h2 id="steps-title">${esc(t.stepsTitle)}</h2>
          <ol class="step-list">
            ${t.steps
              .map(
                (s, i) => `<li class="step">
              <span class="step-num" aria-hidden="true">${i + 1}</span>
              <h3>${esc(s.t)}</h3>
              <p>${esc(s.b)}</p>
            </li>`,
              )
              .join('\n            ')}
          </ol>
        </div>
      </section>

      <section class="craft" aria-labelledby="craft-title">
        <div class="wrap">
          <h2 id="craft-title">${esc(t.craftTitle)}</h2>
          <p class="lead">${esc(t.craftBody)}</p>
          <ul class="craft-list">
            ${t.craft
              .map(
                (c) => `<li>
              <figure class="craft-item">
                ${photo(c.img, c.alt, 'craft-photo', '(max-width: 760px) 92vw, 380px', 1200, 900, 600, 1200)}
                <figcaption>${esc(c.cap)}</figcaption>
              </figure>
            </li>`,
              )
              .join('\n            ')}
          </ul>
        </div>
      </section>

      <section class="app" id="app" aria-labelledby="app-title">
        <div class="wrap app-grid">
          <div class="app-text">
            <h2 id="app-title">${esc(t.appTitle)}</h2>
            <p class="lead">${esc(t.appBody)}</p>
            <ul class="app-list">
              ${t.appPoints.map((p) => `<li>${esc(p)}</li>`).join('\n              ')}
            </ul>
            <div class="actions">
              <a class="btn btn-dark" href="${appLink(lang)}">${esc(t.appOpen)}</a>
              <a class="btn btn-line" href="${appLink(lang, '/install')}">${esc(t.appInstall)}</a>
            </div>
            <p class="note">${esc(t.appNote)}</p>
          </div>
          <figure class="app-qr">
            ${qr(appLink(lang), t.qrLabel)}
            <figcaption>${esc(t.qrCaption)}</figcaption>
          </figure>
        </div>
      </section>

      <section class="branches" id="branches" aria-labelledby="branches-title">
        <div class="wrap">
          <h2 id="branches-title">${esc(t.branchesTitle)}</h2>
          <p class="lead">${esc(t.branchesBody)}</p>
          <ul class="branch-list">
        ${branches.map((b) => branchCard(b, lang)).join('\n        ')}
          </ul>
        </div>
      </section>
    </main>

    <footer class="foot">
      <div class="wrap foot-grid">
        <div>
          ${logo('foot-logo', t.logoLabel)}
          <p class="foot-business">${esc(t.business)}</p>
        </div>
        <ul class="foot-branches">
          ${branches
            .map(
              (b) =>
                `<li><span>${esc(b.name[lang])}</span> <a href="${tel(b.phone)}" dir="ltr">${esc(b.phone)}</a></li>`,
            )
            .join('\n          ')}
        </ul>
        <ul class="foot-links">
          <li><a href="${appLink(lang)}">${esc(t.footerApp)}</a></li>
          <li><a href="${pagePath(other)}" hreflang="${other}" lang="${other}">${esc(t.otherLang)}</a></li>
        </ul>
      </div>
      <div class="wrap"><p class="foot-legal">© ${YEAR} ${esc(t.business)}. ${esc(t.rights)}</p></div>
    </footer>
  </body>
</html>
`;
}

function write(rel, text) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

write('index.html', page('ar'));
write('en/index.html', page('en'));
write(
  'public/robots.txt',
  SITE_URL ? `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n',
);
write(
  'public/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${['ar', 'en']
  .map(
    (l) => `  <url>
    <loc>${SITE_URL || ''}${pagePath(l)}</loc>
    <xhtml:link rel="alternate" hreflang="ar" href="${SITE_URL || ''}/"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE_URL || ''}/en/"/>
  </url>`,
  )
  .join('\n')}
</urlset>
`,
);
console.log(`site pages written (app: ${APP_URL}, site: ${SITE_URL || 'unset, noindex'})`);
