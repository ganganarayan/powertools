'use strict';

/**
 * Turns an incoming analytics event (edge logger, browser script, app server,
 * or this service's own server-rendered pages) into one events row.
 *
 * Trust model
 *   - browser events (source "js"): public, rate-limited; the Origin host must
 *     belong to the claimed site. Client IP and UA come from the request.
 *   - edge events (source "edge"): public, rate-limited; the reported page host
 *     must belong to the claimed site. The edge forwards the visitor's IP (hashed
 *     here, never stored raw), UA and country.
 *   - signups and any event carrying a valid X-Site-Secret: server-to-server,
 *     trusted to report the visitor's IP / UA.
 */

const crypto = require('crypto');
const util = require('../util');
const db = require('../db');

const TYPES = new Set(['pageview', 'click', 'signup', 'event', 'tool_click', 'cta_click', 'contact_click']);
const UTM_KEYS = ['source', 'medium', 'campaign', 'term', 'content'];
const ID_RE = /^[A-Za-z0-9_-]{6,64}$/;

const t = util.truncate;
const clean = (v, n) => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? t(s, n) : null;
};

function safeEqual(a, b) {
  const ab = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (!ab.length || ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function hostMatches(host, patterns) {
  host = String(host || '').toLowerCase().replace(/:\d+$/, '');
  if (!host) return false;
  return patterns.some((p) => {
    if (p.startsWith('*.')) return host.endsWith(p.slice(1)) && host.length > p.length - 1;
    return host === p;
  });
}

/** Origins allowed to call the collector from a browser: every host of every site, plus the owner's domains. */
const OWNER_DOMAINS = ['*.divineleads.io', 'divineleads.io', '*.divineleads.guru', 'divineleads.guru', '*.vidapulse.io', 'vidapulse.io'];
function originAllowed(origin) {
  let host;
  try { host = new URL(origin).hostname; } catch (e) { return false; }
  if (hostMatches(host, OWNER_DOMAINS)) return true;
  if (host === 'localhost' || host === '127.0.0.1') return true;
  return db.listSites().some((s) => hostMatches(host, s.hostList));
}

// ---- rate limiting (in memory, per client key + a global cap) --------------
const WINDOW_MS = 60 * 1000;
const PER_KEY = 120;
const GLOBAL = 6000;
let bucket = new Map();
let globalCount = 0;
let windowStart = Date.now();

function rateLimited(key) {
  const now = Date.now();
  if (now - windowStart >= WINDOW_MS) { bucket = new Map(); globalCount = 0; windowStart = now; }
  globalCount++;
  if (globalCount > GLOBAL) return true;
  const n = (bucket.get(key) || 0) + 1;
  bucket.set(key, n);
  return n > PER_KEY;
}

function parseQuery(q) {
  q = String(q || '').replace(/^\?/, '');
  const out = { utm: {}, extra: {}, vid: null };
  if (!q) return out;
  let sp;
  try { sp = new URLSearchParams(q); } catch (e) { return out; }
  sp.forEach((v, k) => {
    const key = k.toLowerCase();
    if (key.startsWith('utm_')) {
      const name = key.slice(4);
      if (UTM_KEYS.includes(name)) { if (!out.utm[name]) out.utm[name] = v; }
      else out.extra[key] = v;
    }
    if (key === 'vid' && ID_RE.test(v)) out.vid = v;
  });
  return out;
}

/**
 * Build the row. ctx: { ip, ua, origin, secret, trusted } from the HTTP layer.
 * Returns { ok: true, row } or { ok: false, status, error }.
 */
function normalize(body, ctx) {
  const b = body && typeof body === 'object' ? body : {};
  const type = String(b.type || b.kind || '').toLowerCase();
  if (!TYPES.has(type)) return { ok: false, status: 400, error: 'unknown type' };

  const siteKey = clean(b.site, 40);
  const site = siteKey && db.getSite(siteKey);
  if (!site) return { ok: false, status: 400, error: 'unknown site' };

  const authed = !!ctx.trusted || (ctx.secret && db.secretState(site) === 'active' ? safeEqual(ctx.secret, site.secret) : false);
  if (type === 'signup' && !authed) return { ok: false, status: 401, error: 'signup needs X-Site-Secret' };

  const source = authed ? (clean(b.source, 12) || (ctx.trusted ? 'server' : 'api')) : (b.source === 'edge' ? 'edge' : 'js');
  const reportsClient = authed || source === 'edge';

  // Page host: from the body (edge / app server) or from the browser's Origin.
  let originHost = null;
  if (ctx.origin) { try { originHost = new URL(ctx.origin).hostname.toLowerCase(); } catch (e) { originHost = null; } }
  let pageUrl = null;
  if (b.url) { try { pageUrl = new URL(String(b.url)); } catch (e) { pageUrl = null; } }
  const host = clean(b.host, 200) || (pageUrl && pageUrl.hostname) || originHost;
  if (!authed) {
    const claimed = source === 'edge' ? host : (originHost || host);
    if (!hostMatches(claimed, site.hostList)) return { ok: false, status: 403, error: 'host not allowed for site' };
  }

  const ip = reportsClient && b.ip ? String(b.ip) : ctx.ip;
  if (!authed && rateLimited(ip || 'none')) return { ok: false, status: 429, error: 'rate limited' };

  const ua = t(reportsClient && b.ua ? String(b.ua) : (ctx.ua || ''), 400);
  const p = util.parseUa(ua);
  const bot = type === 'signup' && !b.ua ? { isBot: 0, name: null } : util.classifyBot(ua);

  const path = clean(b.path, 400) || (pageUrl && pageUrl.pathname) || (type === 'signup' ? null : '/');
  const query = clean(b.query !== undefined ? b.query : (pageUrl ? pageUrl.search : ''), 1500);
  const qp = parseQuery(query);

  // UTMs: explicit fields (utm object or utm_* keys) win, else the page query string.
  const bodyUtm = b.utm && typeof b.utm === 'object' ? b.utm : {};
  const utm = {};
  UTM_KEYS.forEach((k) => {
    utm[k] = clean(bodyUtm[k] !== undefined ? bodyUtm[k] : (b['utm_' + k] !== undefined ? b['utm_' + k] : qp.utm[k]), 200);
  });
  const extra = Object.assign({}, qp.extra);
  Object.keys(b).forEach((k) => {
    const lk = k.toLowerCase();
    if (lk.startsWith('utm_') && !UTM_KEYS.includes(lk.slice(4))) extra[lk] = String(b[k]);
  });
  const extraKeys = Object.keys(extra);

  const ft = b.ft && typeof b.ft === 'object' ? b.ft : {};

  const vidIn = b.vid || b.visitor_id || qp.vid;
  const vid = vidIn && ID_RE.test(String(vidIn)) ? String(vidIn) : null;
  const sid = b.sid && ID_RE.test(String(b.sid)) ? String(b.sid) : null;
  // Sender-made id per event: a retry of the same event is stored once.
  const eid = b.eid && ID_RE.test(String(b.eid)) ? site.key + ':' + String(b.eid) : null;

  // Personal identifiers are hashed; a raw email is never stored.
  let userRef = null;
  if (b.email_hash) userRef = 'eh:' + t(String(b.email_hash).toLowerCase().replace(/[^a-f0-9]/g, ''), 64);
  else if (b.email) userRef = 'eh:' + util.hashValue(b.email, process.env.ANALYTICS_SALT);
  else if (b.user_id !== undefined && b.user_id !== null && b.user_id !== '') userRef = 'uid:' + t(String(b.user_id), 80);

  const kind = type === 'event' ? (clean(b.name, 40) || 'event') : type;
  const country = clean(b.country || ctx.country, 8);

  return {
    ok: true,
    row: {
      ts: Date.now(),
      site: site.key,
      host: host,
      source: source,
      kind: kind,
      path: path,
      query: query,
      tool: clean(b.tool, 64),
      link_url: clean(b.href || b.link_url, 1000),
      link_text: clean(b.text || b.link_text, 200),
      referrer: clean(b.ref || b.referrer, 600),
      referrer_host: util.hostOf(b.ref || b.referrer),
      utm_source: utm.source,
      utm_medium: utm.medium,
      utm_campaign: utm.campaign,
      utm_term: utm.term,
      utm_content: utm.content,
      utm_extra: extraKeys.length ? t(JSON.stringify(extra), 600) : null,
      ft_source: clean(ft.source, 200),
      ft_medium: clean(ft.medium, 200),
      ft_campaign: clean(ft.campaign, 200),
      ft_term: clean(ft.term, 200),
      ft_content: clean(ft.content, 200),
      country: country ? country.toUpperCase() : null,
      device: p.device,
      browser: p.browser,
      os: p.os,
      ua: ua,
      is_bot: bot.isBot,
      bot_name: bot.name,
      ip_hash: util.hashIp(ip, process.env.ANALYTICS_SALT),
      visitor_id: vid,
      session_id: sid,
      is_new_session: b.isNew ? 1 : 0,
      user_ref: userRef,
      status: Number.isInteger(b.status) ? b.status : null,
      event_id: eid
    }
  };
}

function ingest(body, ctx) {
  const r = normalize(body, ctx);
  if (!r.ok) return r;
  db.record(r.row);
  return { ok: true };
}

module.exports = { ingest, normalize, originAllowed, hostMatches, parseQuery, safeEqual, ID_RE };
