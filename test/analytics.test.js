'use strict';

// Unit tests for the collector: bot classification, IST formatting, ingest
// rules, dashboard SQL and the admin templates. Uses a throwaway SQLite file.

const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-analytics-'));
process.env.DB_PATH = path.join(tmp, 'test.db');

const util = require('../util');
const date = require('../lib/date');
const db = require('../db');
const ingest = require('../lib/ingest');
const seo = require('../lib/seo');
const ejs = require('ejs');

const VIEWS = path.join(__dirname, '..', 'views');

test('bot classification', () => {
  assert.deepStrictEqual(util.classifyBot('Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)'), { isBot: 1, name: 'GPTBot' });
  assert.strictEqual(util.classifyBot('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)').name, 'ClaudeBot');
  assert.strictEqual(util.classifyBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)').name, 'Googlebot');
  assert.strictEqual(util.classifyBot('Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)').name, 'Bingbot');
  assert.strictEqual(util.classifyBot('meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)').name, 'meta-externalagent');
  assert.strictEqual(util.classifyBot('Mozilla/5.0 (compatible; SomethingNewBot/1.0)').name, 'Other bot');
  assert.strictEqual(util.classifyBot('').isBot, 1);
  assert.strictEqual(util.classifyBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36').isBot, 0);
  assert.strictEqual(util.classifyBot('Mozilla/5.0 (Linux; Android 13; CUBOT KingKong) Chrome/120 Mobile Safari/537.36').isBot, 0);
});

test('IST formatting is DD-MM-YYYY HH:MM from a fixed offset', () => {
  const ts = Date.UTC(2026, 10, 15, 20, 45); // 15-11-2026 20:45 UTC = 16-11-2026 02:15 IST
  assert.strictEqual(date.formatIST(ts), '16-11-2026 02:15');
  assert.strictEqual(date.formatISTDate(ts), '16-11-2026');
  assert.strictEqual(date.parseISTDate('16-11-2026'), Date.UTC(2026, 10, 16) - 330 * 60000);
  assert.strictEqual(date.parseISTDate('31-02-2026'), null);
  assert.strictEqual(date.parseISTDate('2026-11-16'), null);
});

test('robots allows AI crawlers in production only', () => {
  const prod = seo.robotsTxt(true);
  assert.match(prod, /User-agent: GPTBot\nAllow: \//);
  assert.match(prod, /User-agent: ClaudeBot\nAllow: \//);
  assert.match(prod, /Sitemap: https:\/\/divineleads\.io\/sitemap\.xml/);
  assert.strictEqual(seo.robotsTxt(false), 'User-agent: *\nDisallow: /\n');
  assert.ok(seo.pages().length >= 15);
  ['/', '/about', '/contact', '/pricing', '/terms', '/privacy', '/refund'].forEach((p) => assert.ok(seo.pages().some((x) => x.path === p), p));
});

test('ingest rules', () => {
  assert.ok(db.isReady());
  const hub = db.getSite('powertools');
  assert.ok(hub && hub.secret.startsWith('sk_'));

  // Edge pageview with UTMs, human.
  let r = ingest.ingest({
    type: 'pageview', source: 'edge', site: 'powertools', host: 'powertools.divineleads.io', path: '/assess360',
    query: 'utm_source=facebook&utm_medium=paid&utm_campaign=nov&utm_id=123&vid=testvid0001', vid: 'testvid0001', sid: 'testsid0001',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36', ip: '203.0.113.9', country: 'in', status: 200
  }, { ip: '10.0.0.1', ua: 'cloudflare-worker' });
  assert.deepStrictEqual(r, { ok: true });

  // Edge pageview, bot.
  r = ingest.ingest({ type: 'pageview', source: 'edge', site: 'powertools', host: 'orbitq.powertools-c0f.pages.dev', path: '/', ua: 'Mozilla/5.0 (compatible; GPTBot/1.2)', ip: '203.0.113.10', status: 200 }, { ip: '10.0.0.1' });
  assert.ok(r.ok);

  // Edge pageview from a host the site does not own.
  r = ingest.ingest({ type: 'pageview', source: 'edge', site: 'powertools', host: 'evil.example.com', path: '/' }, { ip: '10.0.0.1' });
  assert.strictEqual(r.status, 403);

  // Browser click: Origin must be one of the site's hosts.
  r = ingest.ingest({ type: 'click', site: 'powertools', path: '/', href: 'https://assess360.divineleads.io/', text: 'Explore Assess360', vid: 'testvid0001', utm: { source: 'facebook' } },
    { ip: '203.0.113.9', ua: 'Mozilla/5.0 Chrome/130', origin: 'https://divineleads.io' });
  assert.ok(r.ok);
  r = ingest.ingest({ type: 'click', site: 'powertools', path: '/' }, { ip: '203.0.113.9', origin: 'https://other.example.com' });
  assert.strictEqual(r.status, 403);

  // Signup: secret required; raw email is hashed.
  r = ingest.ingest({ type: 'signup', site: 'assess360', email: 'Someone@Example.com', vid: 'testvid0001' }, { ip: '1.1.1.1' });
  assert.strictEqual(r.status, 401);
  const a = db.getSite('assess360');
  r = ingest.normalize({ type: 'signup', site: 'assess360', email: 'Someone@Example.com', vid: 'testvid0001', utm_source: 'facebook', utm_campaign: 'nov' }, { ip: '1.1.1.1', secret: a.secret });
  assert.ok(r.ok);
  assert.ok(r.row.user_ref.startsWith('eh:'));
  assert.ok(!JSON.stringify(r.row).includes('Someone@Example.com'));
  assert.ok(!JSON.stringify(r.row).includes('example.com'));
  db.record(r.row);

  // A disabled or deleted secret opens nothing; enabling brings the same one back.
  const signup = (secret) => ingest.normalize({ type: 'signup', site: 'assess360', email: 'a@example.com', vid: 'testvid0001' }, { ip: '1.1.1.1', secret }).status;
  assert.strictEqual(db.changeSecret('assess360', 'disable'), 'disabled');
  assert.strictEqual(signup(a.secret), 401);
  assert.strictEqual(db.getSite('assess360').secret, a.secret);
  assert.strictEqual(db.changeSecret('assess360', 'enable'), 'active');
  assert.strictEqual(signup(a.secret), undefined);
  assert.strictEqual(db.changeSecret('assess360', 'delete'), 'none');
  assert.strictEqual(signup(a.secret), 401);
  assert.strictEqual(signup(''), 401);
  assert.strictEqual(db.changeSecret('assess360', 'enable'), null);
  assert.ok(db.rotateSecret('assess360'));
  assert.strictEqual(db.secretState(db.getSite('assess360')), 'active');

  r = ingest.ingest({ type: 'pageview', site: 'nope' }, {});
  assert.strictEqual(r.status, 400);

  assert.ok(ingest.originAllowed('https://assess360.divineleads.io'));
  assert.ok(ingest.originAllowed('https://abc123.powertools-c0f.pages.dev'));
  assert.ok(!ingest.originAllowed('https://evil.example.com'));
});

test('legacy import keeps history and skips duplicates', () => {
  const rows = [{ ts: 1762887000000, kind: 'pageview', session_id: 'legacysid01', path: '/', ua: 'Mozilla/5.0 Chrome/130' },
    { ts: 1762887001000, kind: 'tool_click', session_id: 'legacysid01', path: '/', tool: 'assess360', ua: 'Mozilla/5.0 Chrome/130' }];
  assert.deepStrictEqual(db.importLegacy(rows), { inserted: 2, skipped: 0 });
  assert.deepStrictEqual(db.importLegacy(rows), { inserted: 0, skipped: 2 });
});

test('dashboard queries and templates', async () => {
  const filters = [
    { from: 0, to: Date.now() + 60000, traffic: 'all' },
    { from: 0, to: Date.now() + 60000, traffic: 'human', site: 'powertools', utm_source: 'facebook' },
    { from: 0, to: Date.now() + 60000, traffic: 'bot' }
  ];
  for (const f of filters) assert.ok(db.getDashboard(f));

  const s = db.getDashboard(filters[0]);
  const hub = s.perSite.find((x) => x.site === 'powertools');
  assert.ok(hub.human_pv >= 2 && hub.bot_pv >= 1 && hub.clicks >= 2);
  assert.strictEqual(s.perSite.find((x) => x.site === 'assess360').signups, 1);
  assert.ok(s.bots.some((b) => b.bot === 'GPTBot'));
  assert.ok(s.utmRows.some((u) => u.s === 'facebook' && u.c === 'nov' && /utm_id/.test(u.x)));
  assert.ok(s.clicks.some((c) => c.link === 'https://assess360.divineleads.io/'));
  assert.strictEqual(s.signups[0].first_site, 'powertools');
  assert.strictEqual(s.funnel.signups_tracked, 1);

  const { tools, policies, contact, site } = require('../data/site');
  const f = { fromText: '', toText: '', site: '', traffic: 'all', utm_source: '', utm_medium: '', utm_campaign: '', days: 7, error: null };
  const html = await ejs.renderFile(path.join(VIEWS, 'admin.ejs'), {
    tools, policies, contact, site, title: 't', stats: s, storage: db.storageInfo(), ready: true, f,
    siteKeys: ['powertools', 'assess360'], sites: db.listSites(), fmt: date.formatIST, fmtDate: date.formatISTDate, nowText: date.formatIST(Date.now())
  });
  assert.match(html, /Sites side by side/);
  assert.match(html, /GPTBot/);
  assert.ok(!/\d{4}-\d{2}-\d{2}T/.test(html), 'no ISO timestamps for humans');

  const sites = await ejs.renderFile(path.join(VIEWS, 'admin-sites.ejs'), { site, title: 't', sites: db.listSites(), secretState: db.secretState, ready: true, fmt: date.formatIST, collector: 'https://x', msg: '' });
  assert.match(sites, /assess360/);
  for (const s of db.listSites()) assert.ok(!sites.includes(s.secret), 'the page never holds a secret');
});

test('a retried event (same eid) is stored once', () => {
  const ev = { type: 'click', site: 'cosmetics', host: 'cosmetic.divineleads.io', path: '/', vid: 'vidretry01', eid: 'eidretry0001' };
  const ctx = { ip: '1.2.3.4', ua: 'Mozilla/5.0 Chrome/130', origin: 'https://cosmetic.divineleads.io' };
  assert.ok(ingest.ingest(ev, ctx).ok);
  assert.ok(ingest.ingest(ev, ctx).ok);
  const s = db.getDashboard({ from: 0, to: Date.now() + 60000, traffic: 'all', site: 'cosmetics' });
  assert.strictEqual(s.perSite.find((x) => x.site === 'cosmetics').clicks, 1);
});

test('store docs and counters', () => {
  assert.strictEqual(db.getDoc('cosmetics', 'settings'), null);
  db.putDoc('cosmetics', 'settings', { a: 1 });
  db.putDoc('cosmetics', 'settings', { a: 2 });
  assert.deepStrictEqual(db.getDoc('cosmetics', 'settings').body, { a: 2 });
  db.bumpCounter('cosmetics', 'pageViews', '/', 1);
  db.bumpCounter('cosmetics', 'pageViews', '/', 5);
  assert.strictEqual(db.getCounters('cosmetics').counters.pageViews['/'], 6);
  assert.deepStrictEqual(db.getCounters('other').counters, {});
  assert.ok(db.lastSeenBySite().cosmetics > 0);
});
