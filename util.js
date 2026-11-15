'use strict';

/**
 * Small dependency-free helpers for analytics: UA classification, referrer host,
 * IP hashing (privacy: we never store a raw IP), and safe truncation.
 */

const crypto = require('crypto');

function truncate(s, n) {
  if (s === null || s === undefined) return null;
  s = String(s);
  return s.length > n ? s.slice(0, n) : s;
}

function parseUa(ua) {
  ua = ua || '';
  let device = 'desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) device = 'tablet';
  else if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile/i.test(ua)) device = 'mobile';

  let browser = 'Other';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';

  let os = 'Other';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return { device: device, browser: browser, os: os };
}

function hostOf(url) {
  try {
    if (!url) return null;
    return new URL(url).hostname.replace(/^www\./, '');
  } catch (e) {
    return null;
  }
}

function hashIp(ip, salt) {
  if (!ip) return null;
  return crypto.createHash('sha256').update((salt || 'ptc') + String(ip)).digest('hex').slice(0, 16);
}

// Known crawlers, most specific first. Each entry: [display name, regex on the UA].
// Anything else that looks automated ("bot", "crawl", "spider", HTTP libraries,
// an empty UA) is reported as "Other bot".
const BOTS = [
  ['GPTBot', /GPTBot/i],
  ['OAI-SearchBot', /OAI-SearchBot/i],
  ['ChatGPT-User', /ChatGPT-User/i],
  ['ClaudeBot', /ClaudeBot/i],
  ['Claude-User', /Claude-User/i],
  ['Claude-SearchBot', /Claude-SearchBot/i],
  ['anthropic-ai', /anthropic-ai/i],
  ['PerplexityBot', /PerplexityBot/i],
  ['Perplexity-User', /Perplexity-User/i],
  ['Google-Extended', /Google-Extended/i],
  ['Google-InspectionTool', /Google-InspectionTool/i],
  ['GoogleOther', /GoogleOther/i],
  ['AdsBot-Google', /AdsBot-Google/i],
  ['Mediapartners-Google', /Mediapartners-Google/i],
  ['Googlebot', /Googlebot/i],
  ['Bingbot', /bingbot/i],
  ['BingPreview', /BingPreview/i],
  ['Applebot-Extended', /Applebot-Extended/i],
  ['Applebot', /Applebot/i],
  ['meta-externalagent', /meta-externalagent/i],
  ['meta-externalfetcher', /meta-externalfetcher/i],
  ['facebookexternalhit', /facebookexternalhit|facebookcatalog/i],
  ['CCBot', /CCBot/i],
  ['Amazonbot', /Amazonbot/i],
  ['Bytespider', /Bytespider/i],
  ['DuckAssistBot', /DuckAssistBot/i],
  ['DuckDuckBot', /DuckDuckBot/i],
  ['YandexBot', /YandexBot|YandexMobileBot/i],
  ['Baiduspider', /Baiduspider/i],
  ['cohere-ai', /cohere-ai|cohere-training/i],
  ['MistralAI-User', /MistralAI-User/i],
  ['YouBot', /YouBot/i],
  ['Diffbot', /Diffbot/i],
  ['AhrefsBot', /AhrefsBot/i],
  ['SemrushBot', /SemrushBot/i],
  ['MJ12bot', /MJ12bot/i],
  ['DotBot', /DotBot/i],
  ['PetalBot', /PetalBot/i],
  ['Twitterbot', /Twitterbot/i],
  ['LinkedInBot', /LinkedInBot/i],
  ['Slackbot', /Slackbot/i],
  ['Discordbot', /Discordbot/i],
  ['TelegramBot', /TelegramBot/i],
  ['WhatsApp', /^WhatsApp\//i],
  ['Pinterestbot', /Pinterestbot/i],
  ['UptimeRobot', /UptimeRobot/i]
];
const GENERIC_BOT = /[a-z0-9]bot[\/;)+-]|[a-z0-9]bot$|[\s;(]bot[\s\/;)]|robot|crawl|spider|slurp|scrap|headless|curl\/|wget\/|python-|python\/|go-http-client|java\/|httpclient|axios\/|node-fetch|undici|okhttp|libwww|aiohttp|httpx|postman|lighthouse|pingdom|monitor/i;

/** Classify a user agent: { isBot: 0|1, name: string|null }. */
function classifyBot(ua) {
  ua = String(ua || '').trim();
  if (!ua) return { isBot: 1, name: 'Other bot' };
  for (let i = 0; i < BOTS.length; i++) {
    if (BOTS[i][1].test(ua)) return { isBot: 1, name: BOTS[i][0] };
  }
  if (GENERIC_BOT.test(ua)) return { isBot: 1, name: 'Other bot' };
  return { isBot: 0, name: null };
}

/** One-way hash for personal identifiers (emails): never stored raw. */
function hashValue(v, salt) {
  if (v === null || v === undefined || v === '') return null;
  return crypto.createHash('sha256').update((salt || 'ptc') + String(v).trim().toLowerCase()).digest('hex').slice(0, 32);
}

module.exports = { truncate, parseUa, hostOf, hashIp, classifyBot, hashValue, BOT_NAMES: BOTS.map((b) => b[0]) };
