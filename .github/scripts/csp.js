#!/usr/bin/env node
/*
 * Content-Security-Policy for every page (Sprint 4 audit, finding 21).
 *
 * GitHub Pages can't send headers, so each page carries the policy in a
 * <meta http-equiv="Content-Security-Policy"> tag right after <meta charset>.
 * Inline scripts are allowed only by their SHA-256, so an edited inline
 * script must be re-hashed:
 *
 *   node .github/scripts/csp.js --write   # insert/refresh the tag in every page
 *   node .github/scripts/csp.js           # CI: fail if any page's tag is stale
 *
 * The policy: scripts from this site (plus GSAP 3.12.5 on the home page, and
 * the exact inline scripts by hash), our API for fetch, our own fonts, images
 * and video, no plugins, no <base> tricks, forms post only here.
 * frame-ancestors can't be set from a meta tag; GitHub Pages can't frame-deny.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const API = 'https://serayae-api-01118af29270.herokuapp.com';
const GSAP = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/';
const MARK = 'data-csp="sprint4"';

function pages(dir = ROOT, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('.') || name === 'node_modules' || name === 'media' || name === 'fonts') continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) pages(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

/** Bodies of executable inline <script> blocks (no src; not JSON data blocks). */
function inlineScripts(html) {
  const out = [];
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1] || '';
    if (/\ssrc\s*=/.test(attrs)) continue;
    const type = (/\stype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs) || [])[1];
    if (type && !/^(text\/javascript|module)$/i.test(type)) continue;
    out.push(m[2]);
  }
  return out;
}

function policyFor(html) {
  const hashes = inlineScripts(html).map((s) => `'sha256-${crypto.createHash('sha256').update(s, 'utf8').digest('base64')}'`);
  const usesGsap = html.includes(GSAP);
  const script = ["'self'", ...(usesGsap ? [GSAP] : []), ...hashes].join(' ');
  // Pages that already link hosted fonts keep them (the design is unchanged);
  // only those exact hosts are allowed, and only on those pages.
  const fontshare = /api\.fontshare\.com/.test(html);
  const google = /fonts\.googleapis\.com/.test(html);
  const styleHosts = [...(fontshare ? ['https://api.fontshare.com'] : []), ...(google ? ['https://fonts.googleapis.com'] : [])];
  const fontHosts = [...(fontshare ? ['https://cdn.fontshare.com'] : []), ...(google ? ['https://fonts.gstatic.com'] : [])];
  return [
    "default-src 'self'",
    `script-src ${script}`,
    ["style-src 'self' 'unsafe-inline'", ...styleHosts].join(' '),
    "img-src 'self' data:",
    "media-src 'self'",
    ["font-src 'self'", ...fontHosts].join(' '),
    `connect-src 'self' ${API}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
}

const TAG_RE = new RegExp(`\\s*<meta http-equiv="Content-Security-Policy"[^>]*${MARK}[^>]*>`, 'i');
const tag = (policy) => `<meta http-equiv="Content-Security-Policy" content="${policy}" ${MARK}>`;

const write = process.argv.includes('--write');
let stale = 0;
// V5 (Dec 2026): every font is self-hosted. No page, stylesheet or script may
// reach a third-party font or script host, so visitor IPs never leave the site.
const THIRD_PARTY = /(fontshare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)/i;
function assets(dir = ROOT, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('.') || name === 'node_modules' || name === 'media' || name === 'fonts' || name === 'scripts') continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) assets(p, out);
    else if (/\.(html|css|js)$/.test(name)) out.push(p);
  }
  return out;
}
for (const file of assets()) {
  const hit = fs.readFileSync(file, 'utf8').match(THIRD_PARTY);
  if (hit) {
    stale++;
    console.error(`::error file=${path.relative(ROOT, file)}::loads from a third-party host (${hit[0]}). Self-host it instead.`);
  }
}
for (const file of pages()) {
  const html = fs.readFileSync(file, 'utf8');
  const withoutTag = html.replace(TAG_RE, '');
  const wanted = tag(policyFor(withoutTag));
  const current = (html.match(TAG_RE) || [''])[0].trim();
  if (current === wanted) continue;
  const rel = path.relative(ROOT, file);
  if (!write) {
    stale++;
    console.error(`::error file=${rel}::Content-Security-Policy tag is ${current ? 'stale' : 'missing'}. Run: node .github/scripts/csp.js --write`);
    continue;
  }
  const charset = /<meta charset="[^"]*"\s*\/?>/i;
  if (!charset.test(withoutTag)) throw new Error(`${rel}: no <meta charset> to anchor the policy after`);
  fs.writeFileSync(file, withoutTag.replace(charset, (m) => `${m}\n${wanted}`));
  console.log(`csp: ${rel}`);
}
if (stale) process.exit(1);
console.log(write ? 'csp: written' : 'csp: every page carries a current policy');
