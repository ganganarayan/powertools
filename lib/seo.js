'use strict';

/**
 * Everything crawlers see, in one place, used by both the Express server
 * (server.js) and the static export for Cloudflare Pages
 * (scripts/export-static.js): robots.txt, sitemap.xml, llms.txt, JSON-LD and
 * the list of pages with their render locals. One source, so the two outputs
 * can never drift.
 */

const { tools, policies, infoPages, contact, company, site } = require('../data/site');

const ORIGIN = 'https://' + site.domain;

const AI_BOTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot',
  'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot',
  'Applebot-Extended', 'Bingbot', 'Amazonbot', 'meta-externalagent', 'CCBot', 'cohere-ai',
  'MistralAI-User', 'DuckAssistBot', 'YouBot'
];

/** Production allows every crawler, AI crawlers included, on purpose (AI SEO). Anything else is a duplicate and is kept out. */
function robotsTxt(isProd) {
  if (!isProd) return 'User-agent: *\nDisallow: /\n';
  const lines = ['# Every crawler is welcome, AI crawlers included.', 'User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', ''];
  AI_BOTS.forEach((b) => lines.push('User-agent: ' + b, 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', ''));
  lines.push('Sitemap: ' + ORIGIN + '/sitemap.xml', '');
  return lines.join('\n');
}

function sitemapXml() {
  const paths = ['/'].concat(tools.map((t) => '/' + t.slug), infoPages.map((p) => '/' + p.slug), policies.map((p) => '/' + p.slug));
  const urls = paths.map((p) => '  <url><loc>' + ORIGIN + p + '</loc><priority>' +
    (p === '/' ? '1.0' : (tools.concat(infoPages).some((t) => '/' + t.slug === p) ? '0.8' : '0.3')) + '</priority></url>');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n';
}

const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');

function llmsTxt() {
  const out = ['# ' + site.name, '', '> ' + site.name + ' makes ' + site.suite + ', a suite of five web tools for growing businesses. Each tool does one job the popular apps do not.', '', '## Tools', ''];
  tools.forEach((t) => {
    out.push('- [' + t.name + '](' + ORIGIN + '/' + t.slug + '): ' + t.kicker + '. ' + stripTags(t.metaDesc) + ' App: ' + t.appUrl);
  });
  out.push('', '## Contact', '', '- Email: ' + contact.email, '- WhatsApp: +91 ' + contact.wa, '- ' + company.statement, '', '## Company', '');
  infoPages.forEach((p) => out.push('- [' + p.title + '](' + ORIGIN + '/' + p.slug + ')'));
  out.push('', '## Policies', '');
  policies.forEach((p) => out.push('- [' + p.title + '](' + ORIGIN + '/' + p.slug + ')'));
  return out.join('\n') + '\n';
}

const ORG = {
  '@type': 'Organization',
  '@id': ORIGIN + '/#org',
  name: site.name,
  legalName: company.entity,
  address: company.address,
  url: ORIGIN + '/',
  email: contact.email,
  contactPoint: { '@type': 'ContactPoint', telephone: '+91-' + contact.wa, email: contact.email, contactType: 'customer support', availableLanguage: ['en', 'hi'] }
};

function toolSchema(t) {
  const sw = {
    '@type': 'SoftwareApplication',
    '@id': ORIGIN + '/' + t.slug + '#app',
    name: t.name,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: t.appUrl,
    description: stripTags(t.metaDesc),
    publisher: { '@id': ORIGIN + '/#org' }
  };
  if (t.alternateName) sw.alternateName = t.alternateName;
  return sw;
}

/**
 * Every public page: { path, file (static export name), view, locals, status }.
 * Locals are merged over the shared base locals by the caller.
 */
function pages() {
  const list = [];
  list.push({
    path: '/',
    file: 'index.html',
    view: 'index',
    locals: {
      page: 'home',
      title: 'Divine Leads: Power Tools for Business, 5 tools for growing businesses',
      description: 'Divine Leads makes Assess360, AVideoRouter, VidaPulse, Cloudz Copy and ContentNonstop: five web tools for growing businesses, each with its own site and price.',
      canonical: ORIGIN + '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG,
          { '@type': 'WebSite', '@id': ORIGIN + '/#site', name: site.name, url: ORIGIN + '/', publisher: { '@id': ORIGIN + '/#org' } },
          {
            '@type': 'ItemList',
            name: site.suite,
            numberOfItems: tools.length,
            itemListElement: tools.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: ORIGIN + '/' + t.slug, item: toolSchema(t) }))
          },
          {
            '@type': 'FAQPage',
            mainEntity: tools.filter((t) => t.faq).map((t) => ({ '@type': 'Question', name: t.faq.q, acceptedAnswer: { '@type': 'Answer', text: t.faq.a } }))
          }
        ]
      }
    }
  });

  tools.forEach((tool) => {
    list.push({
      path: '/' + tool.slug,
      file: tool.slug + '.html',
      view: 'tool',
      locals: {
        page: 'tool',
        tool,
        title: tool.metaTitle,
        description: tool.metaDesc,
        canonical: ORIGIN + '/' + tool.slug,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            ORG,
            toolSchema(tool),
            { '@type': 'BreadcrumbList', itemListElement: [
              { '@type': 'ListItem', position: 1, name: site.name, item: ORIGIN + '/' },
              { '@type': 'ListItem', position: 2, name: tool.name, item: ORIGIN + '/' + tool.slug }
            ] }
          ]
        }
      }
    });
  });

  infoPages.forEach((p) => {
    list.push({
      path: '/' + p.slug,
      file: p.slug + '.html',
      view: p.slug,
      locals: { page: 'policy', pageTitle: p.title, title: p.metaTitle, description: p.metaDesc, canonical: ORIGIN + '/' + p.slug }
    });
  });

  policies.forEach((p) => {
    list.push({
      path: '/' + p.slug,
      file: p.slug + '.html',
      view: 'policies/' + p.slug,
      locals: { page: 'policy', pageTitle: p.title, title: p.metaTitle, description: p.metaDesc, canonical: ORIGIN + '/' + p.slug }
    });
  });

  return list;
}

const notFoundPage = {
  file: '404.html',
  view: '404',
  status: 404,
  locals: {
    page: 'policy',
    pageTitle: 'Page not found',
    title: 'Page not found | Divine Leads',
    description: 'The page you were looking for does not exist.'
  }
};

module.exports = { ORIGIN, AI_BOTS, robotsTxt, sitemapXml, llmsTxt, pages, notFoundPage, toolSchema };
