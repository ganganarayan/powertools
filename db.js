'use strict';

/**
 * Central analytics store (SQLite via better-sqlite3).
 *
 * Resilient by design: if the native module fails to load or the DB can't be
 * opened (e.g. the Railway volume isn't mounted yet), the module stays in a
 * "not ready" state: record() becomes a no-op and the dashboard shows a notice,
 * so the service keeps serving normally. Nothing here can crash boot.
 *
 * Storage location: DB_PATH env (point this at your mounted volume, e.g.
 * /data/analytics.db). Falls back to a local .data/ dir (ephemeral) if unset.
 *
 * Tables
 *   events    one row per pageview / click / signup / custom event, every site
 *   visitors  first touch per visitor id (first UTMs, landing, referrer)
 *   sites     the allowed site list: key, hosts, per-site ingest secret
 *
 * The events table is the one the hub has always had; new columns are added in
 * place (ALTER TABLE) so the existing visit history is kept.
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const util = require('./util');

let db = null;
let ready = false;
let initError = null;
let insertStmt = null;
let dbFile = null;

const EVENT_COLUMNS = {
  site: 'TEXT',
  host: 'TEXT',
  source: 'TEXT',
  query: 'TEXT',
  link_url: 'TEXT',
  link_text: 'TEXT',
  utm_extra: 'TEXT',
  ft_source: 'TEXT',
  ft_medium: 'TEXT',
  ft_campaign: 'TEXT',
  ft_term: 'TEXT',
  ft_content: 'TEXT',
  country: 'TEXT',
  is_bot: 'INTEGER',
  bot_name: 'TEXT',
  visitor_id: 'TEXT',
  user_ref: 'TEXT',
  status: 'INTEGER',
  event_id: 'TEXT'
};

// Sites seeded on first boot. Hosts accept a leading "*." wildcard. The owner
// edits or adds sites in /admin/sites; seeding never overwrites an edited row,
// so a host added here does NOT reach an existing database: add it in
// /admin/sites too (prod was updated by hand on 09-12-2026).
const SEED_SITES = [
  { key: 'powertools', name: 'Divine Leads', hosts: 'divineleads.io, www.divineleads.io, powertools.divineleads.io, powertools.divineleads.guru, powertools-c0f.pages.dev, *.powertools-c0f.pages.dev, powertools.staging.divineleads.io' },
  { key: 'assess360', name: 'Assess360', hosts: 'assess360.divineleads.io, assess360.divineleads.guru, assess.divineleads.guru' },
  { key: 'avr', name: 'AVideoRouter', hosts: 'avr.divineleads.io, avr.divineleads.guru' },
  { key: 'vidapulse', name: 'VidaPulse', hosts: 'vidapulse.io, www.vidapulse.io, vidapulse-site.pages.dev, *.vidapulse-site.pages.dev' },
  { key: 'revenueos', name: 'Revenue OS', hosts: 'revenueos.divineleads.io, revenueos-site.ganganarayan-rns.workers.dev, revenueos.divineleads.guru, divineleads.guru, www.divineleads.guru' },
  { key: 'applygitawisdom', name: 'Apply Gita Wisdom', hosts: 'applygitawisdom.com, www.applygitawisdom.com, applygitawisdom-site.ganganarayan-rns.workers.dev' },
  { key: 'ganganarayandas', name: 'Ganga Narayan Das', hosts: 'ganganarayandas.com, www.ganganarayandas.com, ganganarayandas-site.ganganarayan-rns.workers.dev' },
  { key: 'neural-acoustics', name: 'Neural Acoustics', hosts: 'neural-acoustics.com, www.neural-acoustics.com, neural-acoustics-site.ganganarayan-rns.workers.dev' },
  { key: 'cloudzcopy', name: 'Cloudz Copy', hosts: 'cloudzcopy.divineleads.guru' },
  { key: 'cosmetics', name: 'Cosmetic Divine Leads', hosts: 'cosmetic.divineleads.io, cosmetics.ganganarayan-rns.workers.dev, cosmetics-staging.ganganarayan-rns.workers.dev' },
  { key: 'content360', name: 'ContentNonstop', hosts: 'contentnonstop.divineleads.io, app.contentnonstop.divineleads.io, content360.divineleads.io, app.content360.divineleads.io, content360.divineleads.guru, app.content360.divineleads.guru' }
];

function newSecret() {
  return 'sk_' + crypto.randomBytes(24).toString('hex');
}

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      ts            INTEGER NOT NULL,
      session_id    TEXT,
      kind          TEXT NOT NULL,
      path          TEXT,
      tool          TEXT,
      referrer      TEXT,
      referrer_host TEXT,
      utm_source    TEXT,
      utm_medium    TEXT,
      utm_campaign  TEXT,
      utm_term      TEXT,
      utm_content   TEXT,
      device        TEXT,
      browser       TEXT,
      os            TEXT,
      ua            TEXT,
      ip_hash       TEXT,
      is_new_session INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS visitors (
      vid           TEXT PRIMARY KEY,
      first_ts      INTEGER NOT NULL,
      first_site    TEXT,
      landing       TEXT,
      referrer_host TEXT,
      ft_source     TEXT,
      ft_medium     TEXT,
      ft_campaign   TEXT,
      ft_term       TEXT,
      ft_content    TEXT
    );
    CREATE TABLE IF NOT EXISTS store_docs (
      ns         TEXT NOT NULL,
      name       TEXT NOT NULL,
      body       TEXT NOT NULL,
      updated_ts INTEGER NOT NULL,
      PRIMARY KEY (ns, name)
    );
    CREATE TABLE IF NOT EXISTS store_counters (
      ns         TEXT NOT NULL,
      bucket     TEXT NOT NULL,
      key        TEXT NOT NULL,
      n          INTEGER NOT NULL DEFAULT 0,
      updated_ts INTEGER NOT NULL,
      PRIMARY KEY (ns, bucket, key)
    );
    CREATE TABLE IF NOT EXISTS sites (
      key        TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      hosts      TEXT NOT NULL DEFAULT '',
      secret     TEXT NOT NULL,
      secret_off INTEGER NOT NULL DEFAULT 0,
      created_ts INTEGER NOT NULL,
      updated_ts INTEGER NOT NULL
    );
  `);

  const have = new Set(db.prepare('PRAGMA table_info(events)').all().map((c) => c.name));
  const added = [];
  for (const col of Object.keys(EVENT_COLUMNS)) {
    if (!have.has(col)) {
      db.exec('ALTER TABLE events ADD COLUMN ' + col + ' ' + EVENT_COLUMNS[col]);
      added.push(col);
    }
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_events_ts      ON events(ts);
    CREATE INDEX IF NOT EXISTS idx_events_kind    ON events(kind);
    CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id);
    CREATE INDEX IF NOT EXISTS idx_events_site_ts ON events(site, ts);
    CREATE INDEX IF NOT EXISTS idx_events_vid     ON events(visitor_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_events_eid ON events(event_id) WHERE event_id IS NOT NULL;
  `);

  // Backfill rows written before the central collector: they all came from the
  // hub's own browser beacon, whose localStorage id was effectively a visitor id.
  const legacy = db.prepare('SELECT id, ua FROM events WHERE is_bot IS NULL').all();
  if (legacy.length) {
    const upd = db.prepare(`UPDATE events SET
        site = COALESCE(site, 'powertools'),
        source = COALESCE(source, 'js'),
        visitor_id = COALESCE(visitor_id, session_id),
        is_bot = @is_bot, bot_name = @bot_name
      WHERE id = @id`);
    db.transaction((rows) => {
      for (const r of rows) {
        const b = util.classifyBot(r.ua);
        upd.run({ id: r.id, is_bot: b.isBot, bot_name: b.name });
      }
    })(legacy);
    console.log('[analytics] backfilled ' + legacy.length + ' legacy events');
  }
  if (added.length) console.log('[analytics] added columns: ' + added.join(', '));

  if (!db.prepare('PRAGMA table_info(sites)').all().some((c) => c.name === 'secret_off')) {
    db.exec('ALTER TABLE sites ADD COLUMN secret_off INTEGER NOT NULL DEFAULT 0');
  }

  const now = Date.now();
  const seed = db.prepare('INSERT OR IGNORE INTO sites (key, name, hosts, secret, created_ts, updated_ts) VALUES (@key, @name, @hosts, @secret, @ts, @ts)');
  for (const s of SEED_SITES) seed.run({ key: s.key, name: s.name, hosts: s.hosts, secret: newSecret(), ts: now });

  // Content360 became ContentNonstop on 26-12-2026: rename the saved site and add its new
  // addresses in front of the saved ones, unless somebody renamed it by hand.
  db.prepare("UPDATE sites SET name = 'ContentNonstop', hosts = 'contentnonstop.divineleads.io, app.contentnonstop.divineleads.io, ' || hosts, updated_ts = @ts WHERE key = 'content360' AND name = 'Content Engine' AND instr(hosts, 'contentnonstop') = 0")
    .run({ ts: now });

  // The hub moved from powertools.divineleads.io to divineleads.io itself: without these
  // hosts the collector would refuse its pageviews and clicks.
  db.prepare("UPDATE sites SET hosts = 'divineleads.io, www.divineleads.io, ' || hosts, updated_ts = @ts WHERE key = 'powertools' AND (', ' || hosts) NOT LIKE '%, divineleads.io%'")
    .run({ ts: now });
}

const INSERT_COLS = ['ts', 'session_id', 'kind', 'path', 'tool', 'referrer', 'referrer_host',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'device', 'browser', 'os', 'ua', 'ip_hash', 'is_new_session'].concat(Object.keys(EVENT_COLUMNS));

function init() {
  try {
    const Database = require('better-sqlite3');
    dbFile = process.env.DB_PATH
      || path.join(process.env.DATA_DIR || path.join(__dirname, '.data'), 'analytics.db');
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });

    db = new Database(dbFile);
    db.pragma('journal_mode = WAL');
    migrate();

    // OR IGNORE: a retried event carries the same event_id and is stored once.
    insertStmt = db.prepare('INSERT OR IGNORE INTO events (' + INSERT_COLS.join(', ') + ') VALUES (' +
      INSERT_COLS.map((c) => '@' + c).join(', ') + ')');

    ready = true;
    console.log('[analytics] storage ready at ' + dbFile);
  } catch (e) {
    initError = e;
    ready = false;
    console.error('[analytics] storage unavailable, tracking disabled:', e.message);
  }
}

init();

function isReady() { return ready; }
function storageInfo() {
  return { ready: ready, file: dbFile, persistent: !!process.env.DB_PATH, error: initError ? initError.message : null };
}

// ---- sites -----------------------------------------------------------------

let sitesCache = null;
function listSites() {
  if (!ready) return [];
  if (!sitesCache) {
    sitesCache = db.prepare('SELECT key, name, hosts, secret, secret_off, created_ts, updated_ts FROM sites ORDER BY key').all()
      .map((s) => Object.assign(s, { hostList: String(s.hosts || '').split(/[\s,]+/).map((h) => h.trim().toLowerCase()).filter(Boolean) }));
  }
  return sitesCache;
}
function getSite(key) {
  return listSites().find((s) => s.key === key) || null;
}
function upsertSite(key, name, hosts) {
  if (!ready) return false;
  const now = Date.now();
  db.prepare(`INSERT INTO sites (key, name, hosts, secret, created_ts, updated_ts)
      VALUES (@key, @name, @hosts, @secret, @ts, @ts)
      ON CONFLICT(key) DO UPDATE SET name = excluded.name, hosts = excluded.hosts, updated_ts = excluded.updated_ts`)
    .run({ key, name, hosts, secret: newSecret(), ts: now });
  sitesCache = null;
  return true;
}
/** none (deleted), disabled or active. Only an active secret opens the ingest. */
function secretState(site) {
  return !site.secret ? 'none' : site.secret_off ? 'disabled' : 'active';
}
/** Disable, enable or delete a site's secret. Returns its new state, or null. */
function changeSecret(key, step) {
  const site = getSite(key);
  if (!site || !site.secret) return null;
  const next = { disable: [site.secret, 1], enable: [site.secret, 0], delete: ['', 0] }[step];
  if (!next) return null;
  db.prepare('UPDATE sites SET secret = ?, secret_off = ?, updated_ts = ? WHERE key = ?').run(next[0], next[1], Date.now(), key);
  sitesCache = null;
  return secretState(getSite(key));
}
function rotateSecret(key) {
  if (!ready) return false;
  const r = db.prepare('UPDATE sites SET secret = @secret, secret_off = 0, updated_ts = @ts WHERE key = @key').run({ key, secret: newSecret(), ts: Date.now() });
  sitesCache = null;
  return r.changes > 0;
}

// ---- writes ----------------------------------------------------------------

/**
 * Attach first-touch UTMs for a visitor id. The first event seen for a vid
 * creates the visitor; the first event that carries UTMs fills its first touch.
 */
function touchVisitor(ev) {
  if (!ev.visitor_id || ev.is_bot) return null;
  db.prepare(`INSERT OR IGNORE INTO visitors (vid, first_ts, first_site, landing, referrer_host)
      VALUES (@vid, @ts, @site, @landing, @ref)`)
    .run({ vid: ev.visitor_id, ts: ev.ts, site: ev.site, landing: ev.path ? ev.path + (ev.query ? '?' + ev.query : '') : null, ref: ev.referrer_host });
  if (ev.utm_source || ev.utm_medium || ev.utm_campaign) {
    db.prepare(`UPDATE visitors SET ft_source = @s, ft_medium = @m, ft_campaign = @c, ft_term = @t, ft_content = @n
        WHERE vid = @vid AND ft_source IS NULL AND ft_medium IS NULL AND ft_campaign IS NULL`)
      .run({ vid: ev.visitor_id, s: ev.utm_source, m: ev.utm_medium, c: ev.utm_campaign, t: ev.utm_term, n: ev.utm_content });
  }
  return db.prepare('SELECT * FROM visitors WHERE vid = ?').get(ev.visitor_id);
}

function record(ev) {
  if (!ready) return false;
  try {
    const row = {};
    for (const c of INSERT_COLS) row[c] = ev[c] === undefined ? null : ev[c];
    if (row.is_new_session === null) row.is_new_session = 0;
    const v = touchVisitor(row);
    if (v) {
      row.ft_source = row.ft_source || v.ft_source;
      row.ft_medium = row.ft_medium || v.ft_medium;
      row.ft_campaign = row.ft_campaign || v.ft_campaign;
      row.ft_term = row.ft_term || v.ft_term;
      row.ft_content = row.ft_content || v.ft_content;
    }
    insertStmt.run(row);
    return true;
  } catch (e) {
    console.error('[analytics] insert failed:', e.message);
    return false;
  }
}

/** Import rows dumped from the old hub-only events table; skips exact duplicates. */
function importLegacy(rows) {
  if (!ready) return { inserted: 0, skipped: 0 };
  const exists = db.prepare(`SELECT 1 FROM events WHERE ts = @ts AND kind = @kind
      AND IFNULL(session_id, '') = IFNULL(@session_id, '') AND IFNULL(path, '') = IFNULL(@path, '') LIMIT 1`);
  let inserted = 0;
  let skipped = 0;
  db.transaction((list) => {
    for (const r of list) {
      if (!r || !r.ts || !r.kind) { skipped++; continue; }
      const probe = { ts: Number(r.ts), kind: String(r.kind), session_id: r.session_id || null, path: r.path || null };
      if (exists.get(probe)) { skipped++; continue; }
      const b = util.classifyBot(r.ua);
      const row = {};
      for (const c of INSERT_COLS) row[c] = r[c] === undefined ? null : r[c];
      row.ts = probe.ts;
      row.site = row.site || 'powertools';
      row.source = row.source || 'js';
      row.visitor_id = row.visitor_id || row.session_id;
      row.is_bot = b.isBot;
      row.bot_name = b.name;
      row.is_new_session = row.is_new_session ? 1 : 0;
      insertStmt.run(row);
      inserted++;
    }
  })(Array.isArray(rows) ? rows : []);
  return { inserted, skipped };
}

// ---- dashboard -------------------------------------------------------------

const CLICK_KINDS = "('click','tool_click','cta_click','contact_click')";
const VID = 'COALESCE(visitor_id, session_id)';

/**
 * filters: { from, to (epoch ms, to exclusive), site, traffic: human|bot|all,
 *            utm_source, utm_medium, utm_campaign }
 */
function buildWhere(f, opts) {
  const parts = ['ts >= @from', 'ts < @to'];
  const p = { from: f.from || 0, to: f.to || 8640000000000000 };
  if (f.site) { parts.push('site = @site'); p.site = f.site; }
  if (!(opts && opts.ignoreTraffic)) {
    if (f.traffic === 'human') parts.push('IFNULL(is_bot, 0) = 0');
    else if (f.traffic === 'bot') parts.push('is_bot = 1');
  }
  ['utm_source', 'utm_medium', 'utm_campaign'].forEach((k) => {
    if (f[k]) { parts.push('LOWER(' + k + ') = LOWER(@' + k + ')'); p[k] = f[k]; }
  });
  return { sql: parts.join(' AND '), params: p };
}

function getDashboard(f) {
  if (!ready) return null;
  const all = buildWhere(f, { ignoreTraffic: true });
  const w = buildWhere(f);
  const q = (sql, where) => db.prepare(sql.replace(/\$WHERE/g, (where || w).sql)).all((where || w).params);
  const one = (sql, where) => db.prepare(sql.replace(/\$WHERE/g, (where || w).sql)).get((where || w).params);

  // Side by side, one row per site: human and bot columns regardless of the traffic filter.
  const perSite = q(`
    SELECT COALESCE(site, '(none)') AS site,
      COALESCE(SUM(kind = 'pageview' AND IFNULL(is_bot,0) = 0), 0) AS human_pv,
      COALESCE(SUM(kind = 'pageview' AND is_bot = 1), 0)           AS bot_pv,
      COUNT(DISTINCT CASE WHEN kind = 'pageview' AND IFNULL(is_bot,0) = 0 THEN ${VID} END)        AS visitors,
      COUNT(DISTINCT CASE WHEN kind = 'pageview' AND IFNULL(is_bot,0) = 0 THEN session_id END)    AS visits,
      COALESCE(SUM(kind IN ${CLICK_KINDS} AND IFNULL(is_bot,0) = 0), 0)                            AS clicks,
      COUNT(DISTINCT CASE WHEN kind IN ${CLICK_KINDS} AND IFNULL(is_bot,0) = 0 THEN ${VID} END)   AS clickers,
      COALESCE(SUM(kind = 'signup'), 0)                                                           AS signups,
      MAX(ts) AS last_ts
    FROM events WHERE $WHERE GROUP BY site ORDER BY human_pv DESC, signups DESC`, all);

  // Funnel across every site, joined on the visitor id carried between domains.
  const funnel = one(`
    SELECT
      COUNT(DISTINCT CASE WHEN kind = 'pageview' AND IFNULL(is_bot,0) = 0 THEN ${VID} END)      AS visitors,
      COUNT(DISTINCT CASE WHEN kind IN ${CLICK_KINDS} AND IFNULL(is_bot,0) = 0 THEN ${VID} END) AS clickers,
      COALESCE(SUM(kind = 'signup'), 0)                                                         AS signups,
      COUNT(DISTINCT CASE WHEN kind = 'signup' AND visitor_id IN (
        SELECT visitor_id FROM events WHERE kind = 'pageview' AND visitor_id IS NOT NULL) THEN visitor_id END) AS signups_tracked
    FROM events WHERE $WHERE`, all);

  const series = q(`
    SELECT strftime('%Y-%m-%d', ts / 1000 + 19800, 'unixepoch') AS day,
      COALESCE(SUM(kind = 'pageview' AND IFNULL(is_bot,0) = 0), 0) AS human,
      COALESCE(SUM(kind = 'pageview' AND is_bot = 1), 0)           AS bot,
      COALESCE(SUM(kind = 'signup'), 0)                            AS signups
    FROM events WHERE $WHERE GROUP BY day ORDER BY day`, all);

  const urls = q(`
    SELECT site, COALESCE(NULLIF(path, ''), '/') AS path, IFNULL(query, '') AS query,
      COUNT(*) AS n, COUNT(DISTINCT ${VID}) AS visitors
    FROM events WHERE $WHERE AND kind = 'pageview'
    GROUP BY site, path, query ORDER BY n DESC LIMIT 60`);

  const utmRows = q(`
    SELECT site, COALESCE(NULLIF(path, ''), '/') AS path,
      IFNULL(utm_source, '') AS s, IFNULL(utm_medium, '') AS m, IFNULL(utm_campaign, '') AS c,
      IFNULL(utm_term, '') AS t, IFNULL(utm_content, '') AS n2, IFNULL(utm_extra, '') AS x,
      COUNT(*) AS n, COUNT(DISTINCT ${VID}) AS visitors
    FROM events WHERE $WHERE AND kind = 'pageview'
      AND (utm_source IS NOT NULL OR utm_medium IS NOT NULL OR utm_campaign IS NOT NULL OR utm_term IS NOT NULL OR utm_content IS NOT NULL OR utm_extra IS NOT NULL)
    GROUP BY site, path, s, m, c, t, n2, x ORDER BY n DESC LIMIT 60`);

  const botWhere = buildWhere(Object.assign({}, f, { traffic: 'bot' }));
  const bots = q(`
    SELECT COALESCE(bot_name, 'Other bot') AS bot, COUNT(*) AS n, COUNT(DISTINCT path) AS paths,
      COUNT(DISTINCT site) AS sites, MAX(ts) AS last_ts
    FROM events WHERE $WHERE AND kind = 'pageview' GROUP BY bot ORDER BY n DESC LIMIT 40`, botWhere);
  const botPaths = q(`
    SELECT COALESCE(bot_name, 'Other bot') AS bot, site, COALESCE(NULLIF(path, ''), '/') AS path,
      IFNULL(status, 0) AS status, COUNT(*) AS n, MAX(ts) AS last_ts
    FROM events WHERE $WHERE AND kind = 'pageview' GROUP BY bot, site, path, status ORDER BY n DESC LIMIT 80`, botWhere);

  const clicks = q(`
    SELECT site, COALESCE(NULLIF(path, ''), '/') AS page,
      COALESCE(NULLIF(link_url, ''), CASE WHEN tool IS NOT NULL THEN 'tool: ' || tool END, '(unknown)') AS link,
      IFNULL(link_text, '') AS text, COUNT(*) AS n, COUNT(DISTINCT ${VID}) AS visitors
    FROM events WHERE $WHERE AND kind IN ${CLICK_KINDS}
    GROUP BY site, page, link, text ORDER BY n DESC LIMIT 80`);

  const signupWhere = buildWhere(Object.assign({}, f, { traffic: 'all' }));
  const signupsByUtm = q(`
    SELECT site, IFNULL(COALESCE(utm_source, ft_source), '') AS s, IFNULL(COALESCE(utm_medium, ft_medium), '') AS m,
      IFNULL(COALESCE(utm_campaign, ft_campaign), '') AS c, IFNULL(COALESCE(utm_term, ft_term), '') AS t,
      IFNULL(COALESCE(utm_content, ft_content), '') AS n2, COUNT(*) AS n
    FROM events WHERE $WHERE AND kind = 'signup'
    GROUP BY site, s, m, c, t, n2 ORDER BY n DESC LIMIT 60`, signupWhere);
  const signups = q(`
    SELECT e.ts, e.site, e.user_ref, e.visitor_id,
      COALESCE(e.utm_source, e.ft_source) AS s, COALESCE(e.utm_medium, e.ft_medium) AS m,
      COALESCE(e.utm_campaign, e.ft_campaign) AS c, COALESCE(e.utm_term, e.ft_term) AS t,
      COALESCE(e.utm_content, e.ft_content) AS n2, v.first_site, v.landing
    FROM (SELECT * FROM events WHERE $WHERE AND kind = 'signup' ORDER BY id DESC LIMIT 60) e
    LEFT JOIN visitors v ON v.vid = e.visitor_id
    ORDER BY e.id DESC`, signupWhere);

  const pvDim = (col, label) => q(`
    SELECT COALESCE(NULLIF(${col}, ''), '${label}') AS label, COUNT(*) AS n
    FROM events WHERE $WHERE AND kind = 'pageview' GROUP BY label ORDER BY n DESC LIMIT 12`);

  const recent = q(`
    SELECT ts, site, source, kind, path, query, tool, link_url, referrer_host, utm_source, utm_medium, utm_campaign,
      country, device, browser, is_bot, bot_name
    FROM events WHERE $WHERE ORDER BY id DESC LIMIT 80`);

  return {
    perSite, funnel, series, urls, utmRows, bots, botPaths, clicks, signupsByUtm, signups,
    referrers: pvDim('referrer_host', '(direct)'),
    countries: pvDim('country', '(unknown)'),
    devices: pvDim('device', '(unknown)'),
    browsers: pvDim('browser', '(unknown)'),
    os: pvDim('os', '(unknown)'),
    recent
  };
}

function siteKeysSeen() {
  if (!ready) return [];
  return db.prepare("SELECT DISTINCT site FROM events WHERE site IS NOT NULL ORDER BY site").all().map((r) => r.site);
}

// ---- small store for the sites that live on Cloudflare ---------------------
// A site (namespace) keeps a few JSON documents (settings, content) and named
// counters here, so the site itself needs no disk. Read and written only through
// the token-guarded /api/store routes.

function getDoc(ns, name) {
  if (!ready) return null;
  const r = db.prepare('SELECT body, updated_ts FROM store_docs WHERE ns = ? AND name = ?').get(ns, name);
  if (!r) return null;
  try { return { body: JSON.parse(r.body), updated_ts: r.updated_ts }; } catch (e) { return null; }
}
function putDoc(ns, name, body) {
  if (!ready) return false;
  db.prepare(`INSERT INTO store_docs (ns, name, body, updated_ts) VALUES (@ns, @name, @body, @ts)
      ON CONFLICT(ns, name) DO UPDATE SET body = excluded.body, updated_ts = excluded.updated_ts`)
    .run({ ns, name, body: JSON.stringify(body), ts: Date.now() });
  return true;
}
function bumpCounter(ns, bucket, key, by) {
  if (!ready) return false;
  db.prepare(`INSERT INTO store_counters (ns, bucket, key, n, updated_ts) VALUES (@ns, @bucket, @key, @by, @ts)
      ON CONFLICT(ns, bucket, key) DO UPDATE SET n = n + excluded.n, updated_ts = excluded.updated_ts`)
    .run({ ns, bucket, key, by: by, ts: Date.now() });
  return true;
}
/** { bucket: { key: n } } plus the latest update time. */
function getCounters(ns) {
  if (!ready) return { counters: {}, updated_ts: 0 };
  const out = {};
  let last = 0;
  for (const r of db.prepare('SELECT bucket, key, n, updated_ts FROM store_counters WHERE ns = ?').all(ns)) {
    (out[r.bucket] = out[r.bucket] || {})[r.key] = r.n;
    if (r.updated_ts > last) last = r.updated_ts;
  }
  return { counters: out, updated_ts: last };
}

/** Last event time per site key, to flag a site that has gone quiet. Uses idx_events_site_ts. */
function lastSeenBySite() {
  if (!ready) return {};
  const out = {};
  for (const s of listSites()) {
    const r = db.prepare('SELECT MAX(ts) AS ts FROM events WHERE site = ?').get(s.key);
    out[s.key] = r && r.ts ? r.ts : null;
  }
  return out;
}

module.exports = {
  isReady, storageInfo, record, importLegacy, getDashboard, siteKeysSeen,
  listSites, getSite, upsertSite, rotateSecret, secretState, changeSecret, SEED_SITES,
  getDoc, putDoc, bumpCounter, getCounters, lastSeenBySite
};
