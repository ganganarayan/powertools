# Central analytics: integration guide

One collector records every site's traffic, and one dashboard shows all of it
side by side. Nobody has to switch screens or log in to each app.

- Collector + dashboard: this repo's Express service (Railway).
  - Production: https://analytics.divineleads.io (after cutover)
  - Staging: https://orbitq-powertools-staging.up.railway.app
- Dashboard: /admin (the same login as before: ADMIN_USER / ADMIN_PASSWORD)
- Site list, hosts and per-site secrets: /admin/sites

## What gets recorded

| Event | Sent by | Auth | Notes |
|---|---|---|---|
| pageview | edge logger (Cloudflare Pages Function), or this service for pages it renders, or an app server | public + rate limit, page host must belong to the site (or X-Site-Secret) | every request, bots included |
| click | browser script a.js | public + rate limit, Origin must belong to the site | exact href, link text, page |
| signup | the app's server | X-Site-Secret required | email is hashed, never stored raw |
| event | a.js `ptAnalytics.track(name, props)` | as click | anything custom |

Each event stores: site, host, full path, full query string, utm_source /
medium / campaign / term / content plus any other utm_* key, referrer and
referrer host, country (Cloudflare header), user agent, device / browser / OS,
bot flag and bot name, visitor id, session id, first-touch UTMs, hashed IP.

Bots are classified by user agent: Googlebot, Bingbot, GPTBot, OAI-SearchBot,
ChatGPT-User, ClaudeBot, Claude-User, PerplexityBot, Google-Extended, Applebot,
meta-externalagent, CCBot, Amazonbot, Bytespider and about 30 more. Anything else
that looks automated (bot, crawl, spider, HTTP libraries, empty UA) is "Other bot".

## Visitor id and cross-domain attribution

- Cookie **pt_vid** (1 year) is the visitor id; **pt_sid** (30 minutes, sliding) is
  the session. Both are first-party, set by the edge logger or by a.js.
- a.js keeps the first-touch UTMs in localStorage (pt_ft).
- On every link to the owner's other domains (divineleads.io, vidapulse.io),
  a.js appends `vid=<visitor id>` and the UTMs, unless the link already has them.
  Example: a visitor lands on the hub from `?utm_source=facebook&utm_campaign=nov`
  and clicks Assess360; the link becomes
  `https://assess360.divineleads.io/?vid=abc123&utm_source=facebook&utm_campaign=nov`.
- The app keeps `vid` and the utm_* values from its landing URL (most apps already
  store UTMs on signup) and sends them with the signup event. The dashboard then
  joins visit, click and signup on the same visitor id.

## 1. Any page: the click script

```html
<script src="https://analytics.divineleads.io/a.js" data-site="SITE_KEY" defer></script>
```

Options on the tag:

- `data-site` (required): the key from /admin/sites
- `data-pageviews="on"`: also send a pageview from the browser. Use it only on
  pages that have no edge logger and are not reported by their server. Browser
  pageviews miss most bots.
- `data-endpoint`: a different collector origin (default: where a.js was loaded from)
- `data-domains`: comma list of domains whose links get vid + UTMs
  (default `divineleads.io,vidapulse.io`)

Custom events: `window.ptAnalytics.track('demo_booked', { text: 'Book a call' })`.

## 2. Signups: one server-side call per app

Add this where the app creates the account (after the insert succeeds). It is
fire-and-forget: a failure must never block the signup. Get SITE_SECRET from
/admin/sites and keep it in the app's own settings (tenant config), not in code.

Node (18+ has fetch built in):

```js
const crypto = require('crypto');

// Call after a successful signup. `landing` holds what the app kept from the
// landing URL: vid and utm_* (query params on the first page the user saw).
function reportSignup({ email, userId, landing = {}, req }) {
  const body = {
    type: 'signup',
    site: 'SITE_KEY',
    email_hash: crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex'),
    user_id: userId,                      // optional, your own id
    vid: landing.vid,                     // from ?vid= on the landing URL
    utm_source: landing.utm_source,
    utm_medium: landing.utm_medium,
    utm_campaign: landing.utm_campaign,
    utm_term: landing.utm_term,
    utm_content: landing.utm_content,
    path: landing.path,                   // optional: the signup page path
    ua: req && req.headers['user-agent'], // optional
    ip: req && (req.headers['cf-connecting-ip'] || req.ip) // optional, hashed by the collector
  };
  fetch('https://analytics.divineleads.io/api/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Site-Secret': process.env.ANALYTICS_SITE_SECRET_FROM_SETTINGS },
    body: JSON.stringify(body)
  }).catch(() => {});
}
```

(Read the secret from the app's settings table; the env name above is only a
placeholder.)

curl, for a quick test:

```sh
curl -X POST https://analytics.divineleads.io/api/event \
  -H "Content-Type: application/json" -H "X-Site-Secret: SITE_SECRET" \
  -d '{"type":"signup","site":"SITE_KEY","email_hash":"<sha256>","vid":"<vid>","utm_source":"facebook","utm_campaign":"nov"}'
```

Responses: 202 recorded, 400 unknown site/type, 401 missing or wrong secret,
403 host or origin not allowed, 429 rate limited.

Privacy: send `email_hash`, not the email. If an app sends `email` anyway, the
collector hashes it before storing. Never put personal data in URLs; only `vid`
and utm_* travel in links.

### Landing page views from an app's own server (optional)

Apps that render their landing pages on their own server can report those views
too (bots included), with the same secret:

```js
// Express: log HTML page views, fire-and-forget.
app.use((req, res, next) => {
  if (req.method === 'GET' && !/\.[a-z0-9]{1,8}$/i.test(req.path) && !req.path.startsWith('/api/')) {
    fetch('https://analytics.divineleads.io/api/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Site-Secret': SITE_SECRET },
      body: JSON.stringify({
        type: 'pageview', site: 'SITE_KEY', host: req.hostname, path: req.path,
        query: req.originalUrl.split('?')[1] || '', ref: req.headers.referer || '',
        ua: req.headers['user-agent'] || '', ip: req.headers['cf-connecting-ip'] || req.ip,
        country: req.headers['cf-ipcountry'] || '', vid: req.query.vid
      })
    }).catch(() => {});
  }
  next();
});
```

## 3. Static sites on Cloudflare Pages: the edge logger

Bots never run JavaScript, so static sites log at the edge.

1. Copy [functions/_middleware.js](../functions/_middleware.js) into the site's repo
   at `functions/_middleware.js` (repo root, next to the build output folder).
2. Add a `_routes.json` to the build output so assets never invoke the Function
   (keeps usage far below the free 100k requests per day):

   ```json
   { "version": 1, "include": ["/*"], "exclude": ["/assets/*", "/*.css", "/*.js", "/images/*", "/robots.txt", "/sitemap.xml", "/favicon.ico"] }
   ```

   The middleware also skips any path with a file extension, so a missed asset is
   never logged, it only costs an invocation.
3. Pages project, Settings, Variables (set for Production and for Preview):
   - `ANALYTICS_URL`: `https://analytics.divineleads.io` (Preview:
     `https://orbitq-powertools-staging.up.railway.app`)
   - `ANALYTICS_SITE`: the site key
   - `NOINDEX`: `1` on Preview only (adds X-Robots-Tag: noindex)
4. Add the site's hosts (custom domain, `<project>.pages.dev`,
   `*.<project>.pages.dev`) in /admin/sites.
5. Add the click script with the pageviews option off:
   `<script src="https://analytics.divineleads.io/a.js" data-site="SITE_KEY" defer></script>`

The middleware sends the event with `context.waitUntil`, so the visitor never
waits, and any error returns the original response untouched.

## The hub itself

- Address: https://divineleads.io (www answers too). It is the parent page of all
  products and must answer by itself, never with a redirect: Razorpay refuses a website
  that redirects. powertools.divineleads.io forwards to it (functions/_middleware.js).

- Cloudflare Pages project **powertools** (powertools-c0f.pages.dev), connected to
  GitHub ganganarayan/powertools. Production branch main, preview branch orbitq
  (orbitq.powertools-c0f.pages.dev).
- Build: `npm ci --ignore-scripts --no-audit --no-fund && node scripts/export-static.js`,
  output `dist-static` (git-ignored), with SKIP_DEPENDENCY_INSTALL=1.
- [scripts/export-static.js](../scripts/export-static.js) renders the same views and
  data as the server, through [lib/seo.js](../lib/seo.js) (robots.txt, sitemap.xml,
  llms.txt, JSON-LD), and writes `_headers` (noindex on preview) and `_routes.json`.

## Moving the hub's old history (one time, at cutover)

The production service had no volume, so its history lives inside the running
container. Before the first deploy that would replace it, dump it, then import it
into the new volume-backed collector:

```sh
# 1. dump from the running production container (read-only)
railway ssh -p <project> -e production -s powertools -- node -e "const D=require('better-sqlite3');const d=new D('/app/.data/analytics.db',{readonly:true});process.stdout.write(JSON.stringify(d.prepare('SELECT * FROM events').all()))" > legacy-events.json

# 2. after the collector is deployed on a volume, import (duplicates are skipped)
curl -X POST https://analytics.divineleads.io/admin/import \
  -H "Authorization: Bearer <ADMIN_PASSWORD>" -H "Content-Type: application/json" \
  --data-binary @legacy-events.json
```
