'use strict';

/**
 * Static export of the hub for Cloudflare Pages. Cloudflare runs this as the
 * build command; it is not meant to be run on a laptop.
 *
 * Renders every page from views/ + data/site.js (the same page list and SEO
 * output the Express server uses, via lib/seo.js) into dist-static/, copies
 * public/, and writes robots.txt, sitemap.xml, llms.txt, 404.html, _headers and
 * _routes.json. The edge logger lives in functions/_middleware.js; Pages picks
 * it up from the repo root.
 *
 * Environment (Pages build variables)
 *   CF_PAGES_BRANCH  set by Cloudflare; "main" = production build
 *   ANALYTICS_URL    collector origin (preview builds use the staging collector)
 *   ANALYTICS_SITE   site key, default "powertools"
 *   META_PIXEL_ID    optional, same as the server
 */

const fs = require('fs');
const path = require('path');
const ejs = require('ejs');
const { tools, policies, infoPages, contact, company, site } = require('../data/site');
const seo = require('../lib/seo');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist-static');
const VIEWS = path.join(ROOT, 'views');
const PUBLIC = path.join(ROOT, 'public');

const isProd = process.env.CF_PAGES_BRANCH === 'main';
const analyticsUrl = (process.env.ANALYTICS_URL ||
  (isProd ? 'https://analytics.divineleads.io' : 'https://powertools.staging.divineleads.io')).replace(/\/+$/, '');

const base = {
  tools, policies, infoPages, contact, company, site,
  metaPixelId: process.env.META_PIXEL_ID || null,
  canonical: null,
  jsonLd: null,
  // The edge logger records every pageview (bots included); the browser script only records clicks.
  analytics: { site: process.env.ANALYTICS_SITE || 'powertools', endpoint: analyticsUrl, pageviews: false }
};

function write(rel, content) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function render(view, locals) {
  return ejs.renderFile(path.join(VIEWS, view + '.ejs'), Object.assign({}, base, locals), { views: [VIEWS] });
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  copyDir(PUBLIC, OUT);

  const pages = seo.pages();
  for (const p of pages) write(p.file, await render(p.view, p.locals));
  write(seo.notFoundPage.file, await render(seo.notFoundPage.view, seo.notFoundPage.locals));

  write('robots.txt', seo.robotsTxt(isProd));
  write('sitemap.xml', seo.sitemapXml());
  write('llms.txt', seo.llmsTxt());

  // Preview builds are duplicates of production: keep them out of every index.
  write('_headers', isProd ? '' : '/*\n  X-Robots-Tag: noindex\n');

  // Only HTML pages invoke the edge logger; every asset is served without it.
  const exclude = ['/robots.txt', '/sitemap.xml', '/llms.txt', '/favicon.ico'];
  for (const entry of fs.readdirSync(PUBLIC, { withFileTypes: true })) {
    exclude.push(entry.isDirectory() ? '/' + entry.name + '/*' : '/' + entry.name);
  }
  write('_routes.json', JSON.stringify({ version: 1, include: ['/*'], exclude: Array.from(new Set(exclude)).slice(0, 99) }, null, 2) + '\n');

  console.log('[export] ' + (pages.length + 1) + ' pages to dist-static (' + (isProd ? 'production' : 'preview') + ', collector ' + analyticsUrl + ')');
}

main().catch((e) => {
  console.error('[export] failed:', e);
  process.exit(1);
});
