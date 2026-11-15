'use strict';

/**
 * The one date formatter for anything a person reads: DD-MM-YYYY and
 * DD-MM-YYYY HH:MM (24-hour), in IST from a fixed +05:30 offset. Never call a
 * bare toLocaleString(): the server runs UTC and its locale is US order.
 * Machine fields (JSON, DB) stay epoch ms / ISO-8601 UTC.
 */

const IST_OFFSET_MS = 330 * 60 * 1000;
const pad = (n) => (n < 10 ? '0' : '') + n;

function istParts(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n)) return null;
  const d = new Date(n + IST_OFFSET_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mi: d.getUTCMinutes() };
}

/** DD-MM-YYYY HH:MM in IST. */
function formatIST(ts) {
  const p = istParts(ts);
  if (!p) return '';
  return pad(p.d) + '-' + pad(p.m) + '-' + p.y + ' ' + pad(p.hh) + ':' + pad(p.mi);
}

/** DD-MM-YYYY in IST. */
function formatISTDate(ts) {
  const p = istParts(ts);
  if (!p) return '';
  return pad(p.d) + '-' + pad(p.m) + '-' + p.y;
}

/** Parse a DD-MM-YYYY string as an IST calendar day; returns epoch ms of IST midnight, or null. */
function parseISTDate(s) {
  const m = /^\s*(\d{1,2})-(\d{1,2})-(\d{4})\s*$/.exec(String(s || ''));
  if (!m) return null;
  const day = Number(m[1]);
  const mon = Number(m[2]);
  const yr = Number(m[3]);
  if (mon < 1 || mon > 12 || day < 1 || day > 31) return null;
  const utcMidnight = Date.UTC(yr, mon - 1, day);
  const back = new Date(utcMidnight);
  if (back.getUTCDate() !== day) return null;
  return utcMidnight - IST_OFFSET_MS;
}

/** IST midnight (epoch ms) of the day containing ts. */
function istDayStart(ts) {
  const n = Number(ts);
  const shifted = n + IST_OFFSET_MS;
  return shifted - (((shifted % 86400000) + 86400000) % 86400000) - IST_OFFSET_MS;
}

module.exports = { IST_OFFSET_MS, formatIST, formatISTDate, parseISTDate, istDayStart };
