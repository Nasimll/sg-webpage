#!/usr/bin/env node
// Static checks for the public site, no dependencies. Run: node tests/static-checks.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(ROOT, f));
const results = [];
const check = (id, ok, detail) => results.push({ id, ok: !!ok, detail });

const PAGES = ['index.html', 'wakaty.html', 'coordinator.html', 'privacy-policy.html', 'terms-and-conditions.html', 'cookie-policy.html'];
const PUBLIC_JS = ['js/config.js', 'js/forms.js', 'js/contact-form.js', 'js/script.js', 'js/asoapp.js', 'js/consent.js', 'js/jswak.js', 'js/coordinator.js'];
const stripComments = (h) => h.replace(/<!--[\s\S]*?-->/g, '');

// 1. JavaScript / Apps Script syntax
for (const f of [...PUBLIC_JS, 'appscript/Code.gs', 'appscript/archive/Code.v1.gs']) {
  try { new vm.Script(read(f), { filename: f }); check('syntax:' + f, true); }
  catch (e) { check('syntax:' + f, false, e.message); }
}
check('appscript:no-merge-markers', !/^(<<<<<<<|=======|>>>>>>>)/m.test(read('appscript/Code.gs')));

// 2. JSON validity of used translation files
const dict = {};
for (const l of ['en', 'ru', 'pl']) {
  try { dict[l] = JSON.parse(read(`lang/${l}.json`)); check(`json:lang/${l}.json`, true); }
  catch (e) { check(`json:lang/${l}.json`, false, e.message); dict[l] = {}; }
}

// 3. Pages: duplicate ids, missing local references, unresolved in-page anchors, scripts present
for (const p of PAGES) {
  const h = stripComments(read(p));
  const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  check(`dup-ids:${p}`, dup.length === 0, dup.join(','));
  const refs = [...h.matchAll(/\s(?:src|href|poster)="([^"]+)"/g)].map((m) => m[1])
    .filter((u) => u && !/^(https?:|mailto:|tel:|#|data:|javascript:)/.test(u))
    .map((u) => decodeURIComponent(u.split('#')[0].split('?')[0]).replace(/^\//, ''));
  const missing = [...new Set(refs.filter((u) => u && !exists(u)))];
  check(`local-refs:${p}`, missing.length === 0, missing.join(','));
  const anchors = [...h.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  const bad = [...new Set(anchors.filter((a) => !ids.includes(a)))];
  check(`anchors:${p}`, bad.length === 0, bad.join(','));
  check(`title-count:${p}`, (h.match(/<title>/g) || []).length === 1);
}

// 4. i18n — index.html keys exist in all three JSON files
{
  const h = stripComments(read('index.html'));
  const keys = [...new Set([...h.matchAll(/data-i18n(?:-placeholder)?="([^"]+)"/g)].map((m) => m[1]))];
  for (const l of ['en', 'ru', 'pl']) {
    const miss = keys.filter((k) => !(k in dict[l]));
    check(`i18n:index:${l}`, miss.length === 0, miss.join(','));
  }
  const ks = (o) => Object.keys(o).sort().join('|');
  check('i18n:index:same-keys', ks(dict.en) === ks(dict.ru) && ks(dict.ru) === ks(dict.pl));
}

// 5. i18n — wakaty.html keys exist in the TRANSLATIONS object of js/jswak.js (all 3 languages)
{
  const src = read('js/jswak.js');
  const T = new vm.Script(src.slice(0, src.indexOf('// ── State')) + ';TRANSLATIONS').runInNewContext({});
  const h = stripComments(read('wakaty.html'));
  const keys = [...new Set([...h.matchAll(/data-i18n(?:-placeholder)?="([^"]+)"/g)].map((m) => m[1]))];
  const codeKeys = [...new Set([...src.matchAll(/\bt\('([a-z_]+)'\)/g)].map((m) => m[1]))];
  for (const l of ['pl', 'ru', 'en']) {
    const miss = [...keys, ...codeKeys].filter((k) => !(k in T[l]));
    check(`i18n:wakaty:${l}`, miss.length === 0, [...new Set(miss)].join(','));
  }
  const ks = (o) => Object.keys(o).sort().join('|');
  check('i18n:wakaty:same-keys', ks(T.pl) === ks(T.ru) && ks(T.ru) === ks(T.en));
}

// 6. Security: no credentials, no innerHTML with data, no no-cors in public assets
for (const f of [...PUBLIC_JS, ...PAGES]) {
  const code = read(f).replace(/\/\/[^\n]*/g, '');
  check(`no-credentials:${f}`, !/(PASSWORD|ADMIN_CODE)\s*=\s*['"][^'"<]/.test(code));
  if (f.endsWith('.js')) {
    check(`no-innerHTML:${f}`, !/\.(innerHTML|outerHTML)\s*[+]?=|insertAdjacentHTML|document\.write/.test(code));
    check(`no-no-cors:${f}`, !/no-cors/.test(code));
  }
}
check('no-inline-submit-script:index.html', !/script\.google\.com\/macros/.test(read('index.html')));
check('coordinator:noindex', /<meta name="robots" content="noindex/.test(read('coordinator.html')));
check('coordinator:no-google-fonts', !/fonts\.googleapis\.com/.test(read('coordinator.html')));
// Coordinator auth: e-mail code only, no password field, no old password, no fallback
{
  const html = read('coordinator.html'), js = read('js/coordinator.js'), gs = read('appscript/Code.gs');
  check('coordinator:no-password-field', !/type=["']password["']/i.test(html));
  check('coordinator:versioned-assets', ['css/coordinator.css', 'js/config.js', 'js/coordinator.js'].every((a) => html.includes('"' + a + '?v=') && !html.includes('"' + a + '"')));
  check('coordinator:otp-login-form', /id="emailStep"/.test(html) && /id="codeStep"/.test(html) && /autocomplete="one-time-code"/.test(html));
  check('coordinator:session-not-in-localStorage', !/localStorage/.test(js.replace(/\/\/[^\n]*/g, '')));
  // Built from pieces so the file never has the literal
  const OLD_PASSWORD_RE = new RegExp(['sady', 'kov', '20', '24'].join(''));
  check('no-old-password-anywhere', ![...PUBLIC_JS, ...PAGES, 'appscript/Code.gs', 'appscript/archive/Code.v1.gs'].some((f) => OLD_PASSWORD_RE.test(read(f))));
  check('apps-script:no-fallback-auth', !/idToken|tokeninfo|p\.password|PASSWORD\s*=/.test(gs.replace(/\/\*[\s\S]*?\*\//, '')));
  check('apps-script:every-management-action-after-session-check',
    (() => { const i = gs.indexOf('requireSession_(p.sessionToken)'); return i > 0 && ['addVacancy_(p)', 'updateVacancy_(p)', 'deleteVacancy_(p)', "'whoami'", "'logoutAll'"].every((a) => gs.indexOf(a, gs.indexOf('function doPost')) > i); })());
}

// Report
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}${r.ok || !r.detail ? '' : '  → ' + r.detail}`);
console.log(`\n${results.length - failed.length}/${results.length} static checks passed`);
process.exit(failed.length ? 1 : 0);
