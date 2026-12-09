/* DivineLeads analytics: click + attribution script (first-party, no third parties).

   <script src="https://analytics.divineleads.io/a.js" data-site="SITE_KEY" defer></script>

   Options (attributes on the script tag):
     data-site       required, the site key from /admin/sites
     data-endpoint   collector origin; defaults to the origin this file was loaded from
     data-pageviews  "on" to also send a pageview from the browser. Leave it off on
                     sites that run the edge logger (it already records every view,
                     bots included).
     data-domains    comma list of the owner's domains whose links get the visitor
                     id + first-touch UTMs appended (default: divineleads.io,vidapulse.io)

   What it does
     - keeps a visitor id (cookie pt_vid + localStorage) and a 30-minute session id
       (cookie pt_sid); adopts ?vid= from an incoming link so a visitor keeps one id
       across the owner's domains
     - stores the first-touch UTMs (localStorage pt_ft)
     - records every link click: exact href, link text, page
     - appends vid + utm_* to links pointing at the owner's other domains so the
       app can report the signup with the original UTMs
   It never blocks or breaks the page: every step is wrapped and fails silently. */
(function () {
  'use strict';
  try {
    var script = document.currentScript || document.querySelector('script[data-site]');
    if (!script) return;
    var SITE = script.getAttribute('data-site');
    if (!SITE) return;
    var endpoint = script.getAttribute('data-endpoint');
    if (!endpoint) { try { endpoint = new URL(script.src, location.href).origin; } catch (e) { endpoint = ''; } }
    var URL_EVENT = String(endpoint || '').replace(/\/+$/, '') + '/api/event';
    var DOMAINS = (script.getAttribute('data-domains') || 'divineleads.io,vidapulse.io')
      .split(',').map(function (d) { return d.trim().toLowerCase(); }).filter(Boolean);
    var PAGEVIEWS = script.getAttribute('data-pageviews') === 'on';
    var ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
    var UTM = ['source', 'medium', 'campaign', 'term', 'content'];

    function getCookie(n) {
      var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : null;
    }
    function setCookie(n, v, maxAge) {
      try {
        document.cookie = n + '=' + encodeURIComponent(v) + '; Max-Age=' + maxAge + '; Path=/; SameSite=Lax' +
          (location.protocol === 'https:' ? '; Secure' : '');
      } catch (e) {}
    }
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 12); }

    var qs = new URLSearchParams(location.search);

    // Visitor id: cookie (set by the edge logger too), then localStorage, then an incoming ?vid=.
    var vid = getCookie('pt_vid') || lsGet('pt_vid');
    if (!vid || !ID_RE.test(vid)) {
      var inVid = qs.get('vid');
      vid = inVid && ID_RE.test(inVid) ? inVid : newId();
    }
    setCookie('pt_vid', vid, 31536000);
    lsSet('pt_vid', vid);

    var sid = getCookie('pt_sid');
    var isNew = 0;
    if (!sid || !ID_RE.test(sid)) { sid = newId(); isNew = 1; }
    setCookie('pt_sid', sid, 1800);

    // UTMs on this page, and the first touch ever seen for this visitor.
    var utm = {};
    var hasUtm = false;
    UTM.forEach(function (k) { var v = qs.get('utm_' + k); if (v) { utm[k] = v.slice(0, 200); hasUtm = true; } });
    var ft = null;
    try { ft = JSON.parse(lsGet('pt_ft') || 'null'); } catch (e) { ft = null; }
    if (!ft && hasUtm) {
      ft = { source: utm.source || '', medium: utm.medium || '', campaign: utm.campaign || '', term: utm.term || '', content: utm.content || '', ts: Date.now() };
      lsSet('pt_ft', JSON.stringify(ft));
    }
    var attrUtm = hasUtm ? utm : (ft || {});

    // Events that could not be delivered wait in localStorage (pt_q) and are sent
    // again on the next page view. Each carries its own id (eid), so the collector
    // stores a retried event once.
    var QKEY = 'pt_q';
    var QMAX = 50;
    function qRead() { try { var q = JSON.parse(lsGet(QKEY) || '[]'); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
    function qWrite(q) { lsSet(QKEY, JSON.stringify(q.slice(-QMAX))); }
    function qAdd(json) { var q = qRead(); q.push(json); qWrite(q); }

    function post(json, onFail) {
      try {
        if (typeof fetch !== 'function') {
          if (navigator.sendBeacon) navigator.sendBeacon(URL_EVENT, new Blob([json], { type: 'text/plain' }));
          return;
        }
        // text/plain keeps this a CORS "simple" request: no preflight. keepalive lets it
        // finish after the visitor has left the page (a link click).
        fetch(URL_EVENT, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: json, keepalive: true, credentials: 'omit' })
          .then(function (r) { if (r.status >= 500 || r.status === 429) onFail(); })
          .catch(onFail);
      } catch (e) { onFail(); }
    }

    function send(type, extra) {
      try {
        var body = {
          type: type, site: SITE, vid: vid, sid: sid, isNew: isNew, eid: newId(),
          host: location.hostname, path: location.pathname, query: location.search.replace(/^\?/, ''),
          ref: document.referrer || '', utm: attrUtm, ft: ft || {}
        };
        if (extra) { for (var k in extra) body[k] = extra[k]; }
        isNew = 0;
        var json = JSON.stringify(body);
        post(json, function () { qAdd(json); });
      } catch (e) {}
    }

    function flushQueue() {
      var q = qRead();
      if (!q.length) return;
      qWrite([]);
      q.forEach(function (json) { post(json, function () { qAdd(json); }); });
    }

    function ownerHost(h) {
      h = String(h || '').toLowerCase();
      if (!h || h === location.hostname.toLowerCase()) return false;
      for (var i = 0; i < DOMAINS.length; i++) {
        var d = DOMAINS[i];
        if (h === d || h.slice(-(d.length + 1)) === '.' + d) return true;
      }
      return false;
    }

    // Append vid + UTMs to links that go to the owner's other domains. The original
    // href is kept in data-pt-href so the click is recorded as the exact link.
    function decorate(a) {
      try {
        if (!a || !a.href || a.getAttribute('data-pt-href')) return;
        var u = new URL(a.href, location.href);
        if (!/^https?:$/.test(u.protocol) || !ownerHost(u.hostname)) return;
        a.setAttribute('data-pt-href', a.href);
        if (!u.searchParams.has('vid')) u.searchParams.set('vid', vid);
        UTM.forEach(function (k) {
          if (attrUtm[k] && !u.searchParams.has('utm_' + k)) u.searchParams.set('utm_' + k, attrUtm[k]);
        });
        a.href = u.toString();
      } catch (e) {}
    }
    function decorateAll() {
      try { var list = document.querySelectorAll('a[href]'); for (var i = 0; i < list.length; i++) decorate(list[i]); } catch (e) {}
    }

    function onClick(e) {
      try {
        var t = e.target;
        var el = t && t.closest ? t.closest('a[href], [data-track]') : null;
        if (!el) return;
        if (el.tagName === 'A') decorate(el);
        var href = el.getAttribute('data-pt-href') || el.href || '';
        var text = (el.getAttribute('aria-label') || el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200);
        send('click', {
          href: href,
          text: text,
          tool: el.getAttribute('data-tool') || '',
          name: el.getAttribute('data-track') || ''
        });
      } catch (err) {}
    }

    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', function (e) { if (e.button === 1) onClick(e); }, true);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorateAll);
    else decorateAll();

    if (PAGEVIEWS) send('pageview');
    flushQueue();

    window.ptAnalytics = {
      vid: vid,
      // For single-page apps: call on each client-side route change.
      pageview: function () { send('pageview'); },
      track: function (name, props) { var p = props || {}; p.name = String(name || 'event').slice(0, 40); send('event', p); }
    };
  } catch (e) { /* never break the page */ }
})();
