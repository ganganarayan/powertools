/**
 * Edge logger for Cloudflare Pages (reusable: copy this file to functions/_middleware.js
 * of any static Pages site).
 *
 * Bots never run JavaScript, so this logs every HTML page request at the edge,
 * humans and crawlers alike, and sends it to the central collector.
 *
 * Pages environment variables (Settings > Variables, per environment):
 *   ANALYTICS_URL   collector origin, e.g. https://analytics.divineleads.io
 *                   (preview builds point at the staging collector)
 *   ANALYTICS_SITE  the site key from the collector's /admin/sites
 *   NOINDEX         "1" on preview builds: adds X-Robots-Tag: noindex
 *
 * Guarantees
 *   - only HTML page requests are logged (no file extension, or .html); pair it
 *     with a _routes.json that excludes assets so they never invoke the Function
 *     at all (keeps usage far below the free 100k requests/day)
 *   - the collector call runs in context.waitUntil: the visitor never waits for it
 *   - any error here returns the original response untouched
 *   - sets first-party cookies pt_vid (1 year) and pt_sid (30 minutes) so the page's
 *     click script and later events share the same visitor id
 */

const ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
const ASSET_RE = /\.(?!html?$)[a-z0-9]{1,8}$/i;

function readCookie(header, name) {
  const m = String(header || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

// Retry schedule for the collector call, in ms after the first try. All of it runs
// in waitUntil after the page is already sent, and stays under the 30 s limit, so
// it rides out a collector restart without the visitor ever waiting.
const RETRY_MS = [2000, 6000, 15000];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function deliver(endpoint, event) {
  const body = JSON.stringify(event);
  for (let i = 0; i <= RETRY_MS.length; i++) {
    try {
      const r = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: body });
      if (r.status < 500 && r.status !== 429) return;
    } catch (e) { /* network error: retry */ }
    if (i < RETRY_MS.length) await sleep(RETRY_MS[i] - (i ? RETRY_MS[i - 1] : 0));
  }
}

function isPageRequest(request, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (ASSET_RE.test(url.pathname)) return false;
  if (url.pathname.startsWith('/cdn-cgi/')) return false;
  return true;
}

// The hub's address before it became the front page of divineleads.io. Its links keep
// working: each one opens the same page on the new address. Cached for an hour only, so
// that a step back does not leave visitors stuck.
const OLD_HOST = 'powertools.divineleads.io';
const NEW_HOST = 'divineleads.io';

export async function onRequest(context) {
  const { request, env } = context;
  const asked = new URL(request.url);
  if (asked.hostname === OLD_HOST) {
    asked.hostname = NEW_HOST;
    return new Response(null, { status: 301, headers: { Location: asked.toString(), 'Cache-Control': 'max-age=3600' } });
  }
  const response = await context.next();

  try {
    const url = new URL(request.url);
    const noindex = env.NOINDEX === '1';
    if (!isPageRequest(request, url)) return response;

    const type = response.headers.get('content-type') || '';
    if (type && !/text\/html/i.test(type) && response.status < 300) return response;

    const cookie = request.headers.get('cookie');
    let vid = readCookie(cookie, 'pt_vid');
    const fromLink = url.searchParams.get('vid');
    if (!vid || !ID_RE.test(vid)) vid = fromLink && ID_RE.test(fromLink) ? fromLink : newId();
    let sid = readCookie(cookie, 'pt_sid');
    const isNew = !sid || !ID_RE.test(sid);
    if (isNew) sid = newId();

    if (env.ANALYTICS_URL && env.ANALYTICS_SITE) {
      const event = {
        type: 'pageview',
        source: 'edge',
        site: env.ANALYTICS_SITE,
        host: url.hostname,
        path: url.pathname,
        query: url.search.replace(/^\?/, ''),
        ref: request.headers.get('referer') || '',
        ua: request.headers.get('user-agent') || '',
        ip: request.headers.get('cf-connecting-ip') || '',
        country: (request.cf && request.cf.country) || request.headers.get('cf-ipcountry') || '',
        status: response.status,
        vid: vid,
        sid: sid,
        isNew: isNew ? 1 : 0,
        eid: newId()
      };
      context.waitUntil(deliver(String(env.ANALYTICS_URL).replace(/\/+$/, '') + '/api/event', event).catch(() => {}));
    }

    const out = new Response(response.body, response);
    const secure = url.protocol === 'https:' ? '; Secure' : '';
    out.headers.append('Set-Cookie', 'pt_vid=' + vid + '; Max-Age=31536000; Path=/; SameSite=Lax' + secure);
    out.headers.append('Set-Cookie', 'pt_sid=' + sid + '; Max-Age=1800; Path=/; SameSite=Lax' + secure);
    if (noindex) out.headers.set('X-Robots-Tag', 'noindex');
    return out;
  } catch (e) {
    return response;
  }
}
