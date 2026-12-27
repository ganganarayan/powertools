'use strict';

/**
 * Two jobs in one service:
 *   1. The central analytics collector + dashboard for all of the owner's sites
 *      (POST /api/event, /a.js, /admin). Meant to live at analytics.divineleads.io.
 *   2. The Power Tools hub pages, server-rendered from the same views and data the
 *      static Cloudflare Pages export uses (lib/seo.js). Kept so the hub can fall
 *      back to this service, and so staging renders the hub too.
 */

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { tools, policies, infoPages, contact, company, site } = require('./data/site');
const db = require('./db');
const util = require('./util');
const seo = require('./lib/seo');
const ingest = require('./lib/ingest');
const date = require('./lib/date');

const app = express();

// Behind Railway's proxy (and Cloudflare): needed for a correct client IP and req.secure.
app.set('trust proxy', true);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// JSON body for events; text/plain too, because browsers send beacons as text/plain
// to stay a CORS simple request.
const jsonSmall = express.json({ limit: '32kb' });
// /admin/import and /api/store parse their own (larger) bodies.
app.use((req, res, next) => (req.path === '/admin/import' || req.path.startsWith('/api/store/') ? next() : jsonSmall(req, res, next)));
app.use('/api/event', express.text({ type: 'text/plain', limit: '32kb' }));
// Form body for the admin forms.
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

// Static assets (styles.css, a.js, images, etc.)
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));

// Shared locals available to every view. metaPixelId is the SAME Meta pixel used by
// the Assess360 SaaS funnel; set META_PIXEL_ID on this service to fire PageView here.
// Pages served here log their pageview on the server (bots included), so the
// browser script only records clicks.
const base = {
  tools, policies, infoPages, contact, company, site,
  metaPixelId: process.env.META_PIXEL_ID || null,
  canonical: null,
  jsonLd: null,
  analytics: { site: 'powertools', endpoint: '', pageviews: false }
};

const isProdHost = (req) => req.hostname === site.domain || req.hostname === 'www.' + site.domain;
const isAnalyticsHost = (req) => /^analytics\./i.test(req.hostname || '');

// --- Version (deploy verification) -------------------------------------------
app.get('/api/version', (req, res) => {
  res.json({ sha: process.env.RAILWAY_GIT_COMMIT_SHA || null, branch: process.env.RAILWAY_GIT_BRANCH || null });
});

// --- Crawlers -----------------------------------------------------------------
app.get('/robots.txt', (req, res) => res.type('text/plain').send(seo.robotsTxt(isProdHost(req))));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(seo.sitemapXml()));
app.get('/llms.txt', (req, res) => res.type('text/plain').send(seo.llmsTxt()));

// --- Cookies + server-side pageview logging for pages rendered here ---------
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie;
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { /* skip bad cookie */ }
  }
  return out;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
function clientIp(req) {
  return req.headers['cf-connecting-ip'] || req.ip;
}

/** Same thing the Pages edge logger does, for the hub pages this service renders. */
function logPageview(req, res, status) {
  try {
    const hub = db.getSite('powertools');
    if (!hub || !ingest.hostMatches(req.hostname, hub.hostList)) return;
    const c = parseCookies(req);
    let vid = c.pt_vid;
    if (!vid || !ingest.ID_RE.test(vid)) {
      const v = req.query && req.query.vid;
      vid = typeof v === 'string' && ingest.ID_RE.test(v) ? v : newId();
    }
    let sid = c.pt_sid;
    const isNew = !sid || !ingest.ID_RE.test(sid);
    if (isNew) sid = newId();
    const opts = { maxAge: 1800 * 1000, sameSite: 'lax', secure: req.secure, path: '/' };
    res.cookie('pt_vid', vid, Object.assign({}, opts, { maxAge: 31536000 * 1000 }));
    res.cookie('pt_sid', sid, opts);
    const qi = req.originalUrl.indexOf('?');
    ingest.ingest({
      type: 'pageview', site: 'powertools', host: req.hostname, path: req.path,
      query: qi >= 0 ? req.originalUrl.slice(qi + 1) : '',
      ref: req.headers.referer || '', ua: req.headers['user-agent'] || '', ip: clientIp(req),
      country: req.headers['cf-ipcountry'] || '', status: status, vid: vid, sid: sid, isNew: isNew ? 1 : 0
    }, { trusted: true, ip: clientIp(req), ua: req.headers['user-agent'] || '' });
  } catch (e) { /* logging never breaks a page */ }
}

// On the analytics host the root is the dashboard.
app.get('/', (req, res, next) => (isAnalyticsHost(req) ? res.redirect('/admin') : next()));

// Hub pages: one route per page from the shared page list.
seo.pages().forEach((p) => {
  app.get(p.path, (req, res) => {
    logPageview(req, res, 200);
    res.render(p.view, Object.assign({}, base, p.locals));
  });
});

// --- Analytics ingest ----------------------------------------------------------
function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ingest.originAllowed(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, X-Site-Secret');
    res.set('Access-Control-Max-Age', '86400');
    return true;
  }
  return false;
}

app.options('/api/event', (req, res) => {
  cors(req, res);
  res.status(204).end();
});

app.post('/api/event', (req, res) => {
  const allowedOrigin = cors(req, res);
  if (req.headers.origin && !allowedOrigin) return res.status(403).json({ ok: false, error: 'origin not allowed' });
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { return res.status(400).json({ ok: false, error: 'bad json' }); }
  }
  let r;
  try {
    r = ingest.ingest(body, {
      ip: clientIp(req),
      ua: req.headers['user-agent'] || '',
      origin: req.headers.origin || null,
      country: req.headers['cf-ipcountry'] || '',
      secret: req.headers['x-site-secret'] || null
    });
  } catch (e) {
    console.error('[analytics] ingest error:', e.message);
    return res.status(500).json({ ok: false });
  }
  if (!r.ok) return res.status(r.status).json({ ok: false, error: r.error });
  res.status(202).json({ ok: true });
});

// Legacy beacon from the old track.js (pages cached before the collector). Pageviews
// are now logged on the server, so only its click events are kept.
app.post('/api/track', (req, res) => {
  try {
    const b = req.body || {};
    if (b.kind && b.kind !== 'pageview') {
      ingest.ingest({
        type: 'click', site: 'powertools', host: req.hostname, sid: b.sid, vid: b.sid,
        path: b.path, ref: b.ref, utm: b.utm, tool: b.tool, name: b.kind
      }, { trusted: true, ip: clientIp(req), ua: req.headers['user-agent'] || '' });
    }
  } catch (e) { /* never fail the beacon */ }
  res.status(204).end();
});

// --- Admin (cookie login via ADMIN_PASSWORD) ------------------------------------
function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

// The cookie holds an HMAC of a fixed marker keyed by the admin secret, so it
// can't be forged without the secret and needs no server-side store.
const ADMIN_COOKIE = 'pt_admin';
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || '';

function adminToken() {
  return crypto.createHmac('sha256', SESSION_SECRET).update('pt-admin-v1').digest('hex');
}

function isAdmin(req) {
  if (!SESSION_SECRET) return false;
  const tok = parseCookies(req)[ADMIN_COOKIE];
  return !!tok && safeEqual(tok, adminToken());
}

function isAdminBearer(req) {
  const pass = process.env.ADMIN_PASSWORD;
  const h = String(req.headers.authorization || '');
  return !!pass && h.startsWith('Bearer ') && safeEqual(h.slice(7), pass);
}

const adminBase = Object.assign({}, base, { page: 'admin', analytics: null });

app.get('/admin/login', (req, res) => {
  if (isAdmin(req)) return res.redirect('/admin');
  res.render('admin-login', Object.assign({}, adminBase, {
    title: 'Sign in | Analytics', description: 'Admin sign in', error: null,
    configured: !!process.env.ADMIN_PASSWORD, host: req.hostname
  }));
});

app.post('/admin/login', (req, res) => {
  const pass = process.env.ADMIN_PASSWORD;
  const user = process.env.ADMIN_USER || 'admin';
  const u = (req.body && req.body.username) || '';
  const p = (req.body && req.body.password) || '';
  const render = (error) => res.status(401).render('admin-login', Object.assign({}, adminBase, {
    title: 'Sign in | Analytics', description: 'Admin sign in', error, configured: !!pass, host: req.hostname
  }));
  if (!pass) return render('Admin is not configured yet. Set the ADMIN_PASSWORD environment variable.');
  if (u === user && safeEqual(p, pass)) {
    res.cookie(ADMIN_COOKIE, adminToken(), { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 30 * 86400000 });
    return res.redirect('/admin');
  }
  return render('Incorrect username or password.');
});

app.post('/admin/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE);
  res.redirect('/admin/login');
});

const RANGES = { '1': 1, '7': 7, '30': 30, '90': 90, '0': 0 };
const FILTER_TEXT = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

/** Read dashboard filters from the query string. Dates are DD-MM-YYYY in IST. */
function readFilters(q) {
  const now = Date.now();
  const f = {
    fromText: FILTER_TEXT(q.from, 10),
    toText: FILTER_TEXT(q.to, 10),
    site: FILTER_TEXT(q.site, 40),
    traffic: ['human', 'bot', 'all'].includes(q.traffic) ? q.traffic : 'all',
    utm_source: FILTER_TEXT(q.utm_source, 200),
    utm_medium: FILTER_TEXT(q.utm_medium, 200),
    utm_campaign: FILTER_TEXT(q.utm_campaign, 200),
    days: null,
    error: null
  };
  const from = f.fromText ? date.parseISTDate(f.fromText) : null;
  const to = f.toText ? date.parseISTDate(f.toText) : null;
  if ((f.fromText && from === null) || (f.toText && to === null)) f.error = 'Dates must be DD-MM-YYYY.';
  if (from !== null || to !== null) {
    f.from = from !== null ? from : 0;
    f.to = to !== null ? to + 86400000 : now + 60000;
  } else {
    const key = Object.prototype.hasOwnProperty.call(RANGES, String(q.days)) ? String(q.days) : '7';
    f.days = RANGES[key];
    f.from = f.days > 0 ? now - f.days * 86400000 : 0;
    f.to = now + 60000;
  }
  return f;
}

app.get('/admin', (req, res) => {
  if (!isAdmin(req)) return res.redirect('/admin/login');
  const f = readFilters(req.query || {});
  const siteKeys = Array.from(new Set(db.listSites().map((s) => s.key).concat(db.siteKeysSeen()))).sort();
  res.render('admin', Object.assign({}, adminBase, {
    title: 'Analytics | DivineLeads',
    description: 'Admin analytics',
    stats: db.getDashboard(f),
    storage: db.storageInfo(),
    ready: db.isReady(),
    f: f,
    siteKeys: siteKeys,
    sites: db.listSites(),
    fmt: date.formatIST,
    fmtDate: date.formatISTDate,
    nowText: date.formatIST(Date.now())
  }));
});

app.get('/admin/sites', (req, res) => {
  if (!isAdmin(req)) return res.redirect('/admin/login');
  res.render('admin-sites', Object.assign({}, adminBase, {
    title: 'Sites | Analytics', description: 'Sites', sites: db.listSites(), secretState: db.secretState, ready: db.isReady(), lastSeen: db.lastSeenBySite(),
    fmt: date.formatIST, collector: req.protocol + '://' + req.get('host'), msg: FILTER_TEXT(req.query.msg, 120)
  }));
});

const SITE_KEY_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
app.post('/admin/sites', (req, res) => {
  if (!isAdmin(req)) return res.redirect('/admin/login');
  const b = req.body || {};
  const key = FILTER_TEXT(b.key, 40).toLowerCase();
  const name = FILTER_TEXT(b.name, 80) || key;
  const hosts = FILTER_TEXT(b.hosts, 1000).toLowerCase().split(/[\s,]+/).filter((h) => /^(\*\.)?[a-z0-9.-]+$/.test(h)).join(', ');
  if (!SITE_KEY_RE.test(key)) return res.redirect('/admin/sites?msg=' + encodeURIComponent('Site key: lowercase letters, digits, dashes.'));
  db.upsertSite(key, name, hosts);
  res.redirect('/admin/sites?msg=' + encodeURIComponent('Saved ' + key + '.'));
});

app.post('/admin/sites/:key/rotate', (req, res) => {
  if (!isAdmin(req)) return res.redirect('/admin/login');
  const ok = db.rotateSecret(String(req.params.key));
  res.redirect('/admin/sites?msg=' + encodeURIComponent(ok ? 'New secret for ' + req.params.key + '. Update the app that uses it.' : 'Unknown site.'));
});

// The buttons beside a site secret. The page never holds the secret: view and copy
// fetch it one click at a time.
app.post('/admin/sites/:key/secret/:step', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Sign in again.' });
  res.set('Cache-Control', 'no-store');
  const key = String(req.params.key);
  const step = req.params.step;
  if (step === 'view' || step === 'copy') {
    const site = db.getSite(key);
    return site && site.secret ? res.json({ value: site.secret }) : res.status(400).json({ error: 'No secret is saved here.' });
  }
  const state = db.changeSecret(key, step);
  return state ? res.json({ state: state }) : res.status(400).json({ error: 'That did not work. Reload the page.' });
});

// One-time import of the hub's pre-collector history (see docs/analytics-integration.md).
app.post('/admin/import', express.json({ limit: '20mb' }), (req, res) => {
  if (!isAdmin(req) && !isAdminBearer(req)) return res.status(401).json({ ok: false });
  const rows = Array.isArray(req.body) ? req.body : (req.body && req.body.events);
  res.json(Object.assign({ ok: true }, db.importLegacy(rows)));
});

// --- Store for sites hosted on Cloudflare -------------------------------------
// STORE_TOKENS env: "ns=token" pairs, comma separated (e.g. cosmetics=...). Each
// token opens only its own namespace. Platform infrastructure, so it stays in env.
function storeTokens() {
  const out = {};
  String(process.env.STORE_TOKENS || '').split(',').forEach((pair) => {
    const i = pair.indexOf('=');
    if (i > 0) out[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
  });
  return out;
}
const NS_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
const DOC_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const BUCKET_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
function storeAuth(req, res) {
  const ns = String(req.params.ns || '');
  const tok = storeTokens()[ns];
  const h = String(req.headers.authorization || '');
  if (!NS_RE.test(ns) || !tok || !h.startsWith('Bearer ') || !safeEqual(h.slice(7), tok)) {
    res.status(401).json({ ok: false });
    return null;
  }
  if (!db.isReady()) { res.status(503).json({ ok: false, error: 'storage not ready' }); return null; }
  return ns;
}
const jsonStore = express.json({ limit: '512kb' });

app.get('/api/store/:ns/docs/:name', (req, res) => {
  const ns = storeAuth(req, res);
  if (!ns) return;
  if (!DOC_RE.test(req.params.name)) return res.status(400).json({ ok: false });
  const d = db.getDoc(ns, req.params.name);
  if (!d) return res.status(404).json({ ok: false });
  res.json({ ok: true, body: d.body, updated_ts: d.updated_ts });
});

app.put('/api/store/:ns/docs/:name', jsonStore, (req, res) => {
  const ns = storeAuth(req, res);
  if (!ns) return;
  if (!DOC_RE.test(req.params.name) || !req.body || typeof req.body !== 'object') return res.status(400).json({ ok: false });
  db.putDoc(ns, req.params.name, req.body);
  res.json({ ok: true });
});

app.post('/api/store/:ns/counters', jsonStore, (req, res) => {
  const ns = storeAuth(req, res);
  if (!ns) return;
  const b = req.body || {};
  const bucket = FILTER_TEXT(b.bucket, 40);
  const key = FILTER_TEXT(b.key, 300);
  const by = Number.isInteger(b.by) && b.by > 0 && b.by <= 100000 ? b.by : 1;
  if (!BUCKET_RE.test(bucket) || !key) return res.status(400).json({ ok: false });
  db.bumpCounter(ns, bucket, key, by);
  res.json({ ok: true });
});

app.get('/api/store/:ns/counters', (req, res) => {
  const ns = storeAuth(req, res);
  if (!ns) return;
  res.json(Object.assign({ ok: true }, db.getCounters(ns)));
});

// Simple health check for the platform
app.get('/healthz', (req, res) => res.type('text/plain').send('ok'));

// 404
app.use((req, res) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/') && !req.path.startsWith('/admin')) logPageview(req, res, 404);
  res.status(404).render(seo.notFoundPage.view, Object.assign({}, base, seo.notFoundPage.locals));
});

const port = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(port, () => {
    console.log('Power Tools collector + hub running on port ' + port);
  });
}

module.exports = app;
