#!/usr/bin/env node
/**
 * Every Google Play link on the site must be the one /get/get.js holds, and
 * none may exist while get.js says Android is not listed (STORES.android null).
 * Why: on 6 Dec 2026 the home page said "Android is ready now" while /get said
 * the app was not in the stores. One source of truth stops that drift.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const getJs = fs.readFileSync(path.join(root, 'get', 'get.js'), 'utf8');
const m = getJs.match(/android:\s*(null|'([^']+)')/);
if (!m) { console.error('check-store-links: cannot read STORES.android in get/get.js'); process.exit(1); }
const android = m[2] || null;

const skip = new Set(['node_modules', '.git']);
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.html$/.test(e.name)) out.push(p);
  }
  return out;
}

const unescape = (s) => s.replace(/&amp;/g, '&');
let bad = 0, seen = 0;
for (const file of walk(root, [])) {
  const html = fs.readFileSync(file, 'utf8');
  for (const h of html.matchAll(/href="(https:\/\/play\.google\.com[^"]*)"/g)) {
    seen++;
    const href = unescape(h[1]);
    const rel = path.relative(root, file);
    if (!android) { console.error(`${rel}: links Google Play but get.js says Android is not listed`); bad++; }
    else if (href !== android) { console.error(`${rel}: ${href}\n  expected ${android}`); bad++; }
  }
}
if (bad) process.exit(1);
console.log(`check-store-links: ${seen} Google Play link(s), all match get.js`);
