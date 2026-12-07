#!/usr/bin/env bash
# Builds the public site into _site/ from an allowlist (deployed by .github/workflows/pages.yml)
# Anything not listed (Apps Script, legacy server, db, tests, docs) stays out
#
# Fails if: a listed file is missing, file count != EXPECTED_FILES, an internal file or hard-coded
# credential is in the output, a local reference doesn't resolve, or CNAME isn't a single host
#
# Usage: bash scripts/build-site.sh [output-dir]   (default: _site)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:-$ROOT/_site}"
cd "$ROOT"

PAGES=(index.html wakaty.html coordinator.html privacy-policy.html terms-and-conditions.html cookie-policy.html)
ROOT_FILES=(CNAME robots.txt sitemap.xml sd-offer.pdf)
CSS=(css/styles.css css/stylewak.css css/coordinator.css)
JS=(js/config.js js/forms.js js/contact-form.js js/script.js js/asoapp.js js/consent.js js/jswak.js js/coordinator.js)
LANG_FILES=(lang/en.json lang/ru.json lang/pl.json)
# Fonts: all *.css / *.woff2 in fonts/ (latin, latin-ext, cyrillic)
# Images: explicit list, top level of images/ only. New images aren't published until added here
IMAGES=(
  "5.png"
  "6.png"
  "community-concept-with-group-people.jpg"
  "const.jpg"
  "contract.png"
  "flags.jpg"
  "google-search-icon-google-product-illustration-free-png.webp"
  "Group 2436.png"
  "house.jpg"
  "legal.jpg"
  "legal.webp"
  "logo-safed.png"
  "mainoneimg.jpg"
  "mainoneimg.webp"
  "MARK ETING.png"
  "marketing-blog.webp"
  "photo_1_2025-07-14_11-09-38.jpg"
  "photo_1_2025-07-14_11-09-38.webp"
  "photo_2025-07-22_14-56-43.jpg"
  "po.jpg"
  "portrait-beautiful-young-woman-standing-grey-wall.jpg"
  "sklad.jpg"
  "sklad.webp"
  "skyscar.jpg"
  "skyscar.webp"
  "udt.jpg"
  "udt.webp"
  "urist.jpg"
  "urist.webp"
  "vertical-shot-happy-dark-skinned-female-with-curly-hair.jpg"
  "videoor.mp4"
  "wars.jpg"
  "wars.webp"
  "Ресурс 4 2 (1) 1 (1).png"
)
# Withheld until the people shown give written consent (client photos with ID documents)
# Originals stay in images/, build fails if one gets into the output
# To publish: remove from here, add to IMAGES, raise EXPECTED_FILES
WITHHELD=(
  "photo_2_2025-07-14_11-09-38.jpg"
  "photo_2_2025-07-14_11-09-38.webp"
  "photo_2026-02-19_12-58-13.jpg"
  "photo_2026-02-19_12-58-13.webp"
)
# Expected size: 6 pages + 4 root files + 3 CSS + 8 JS + 3 lang + 28 fonts + 34 images + .nojekyll = 87
# Change it on purpose when files are added or removed
EXPECTED_FILES=87

rm -rf "$OUT"
mkdir -p "$OUT"

copy() { mkdir -p "$OUT/$(dirname "$1")"; cp "$1" "$OUT/$1"; }

for f in "${PAGES[@]}" "${ROOT_FILES[@]}" "${CSS[@]}" "${JS[@]}" "${LANG_FILES[@]}"; do
  [ -f "$f" ] || { echo "build-site: missing required file: $f" >&2; exit 1; }
  copy "$f"
done

mkdir -p "$OUT/fonts"
cp fonts/*.css fonts/*.woff2 "$OUT/fonts/"

mkdir -p "$OUT/images"
for img in "${IMAGES[@]}"; do
  [ -f "images/$img" ] || { echo "build-site: missing required image: images/$img" >&2; exit 1; }
  cp "images/$img" "$OUT/images/"
done

# GitHub Pages: serve files as-is (no Jekyll processing)
touch "$OUT/.nojekyll"

fail=0
forbidden=$(cd "$OUT" && find . \( -name '*.gs' -o -name '*.md' -o -name '*.db' -o -name '*.db-*' \
  -o -name 'server.js' -o -name 'package*.json' -o -name 'vscript.js' -o -name 'gsheet.js' -o -name '*.patch' \
  -o -name '*.sh' -o -name '*.yml' -o -name '*.yaml' -o -name '*.min.js' -o -name 'styles.minify.css' \
  -o -name 'all.json' -o -name 'waktr.json' -o -name 'vacancies.html' -o -name '*report*.txt' \) -print)
if [ -n "$forbidden" ]; then echo "build-site: internal files in output:" >&2; echo "$forbidden" >&2; fail=1; fi
for d in node_modules appscript tests scripts .github .vscode .claude .git _site images/sg-website-prelaunch; do
  if [ -e "$OUT/$d" ]; then echo "build-site: internal directory in output: $d" >&2; fail=1; fi
done
# No hard-coded passwords / admin codes in published scripts and pages
if grep -RInE "(PASSWORD|ADMIN_CODE|COORD_PASSWORD)[[:space:]]*=[[:space:]]*['\"][^'\"<]" "$OUT" --include='*.js' --include='*.html' >&2; then
  echo "build-site: possible hard-coded credential in output" >&2; fail=1
fi
# Withheld photos must never be published, even if a later edit copies them
for w in "${WITHHELD[@]}"; do
  if [ -e "$OUT/images/$w" ]; then echo "build-site: withheld image is in the output: $w" >&2; fail=1; fi
done
# CNAME: a single host name (custom domain www.sadykovgroup.pl)
if ! grep -qxE '[A-Za-z0-9.-]+\.[A-Za-z]{2,}' "$OUT/CNAME" || [ "$(grep -c . "$OUT/CNAME")" -ne 1 ]; then
  echo "build-site: CNAME must contain exactly one host name" >&2; fail=1
fi
# Exactly the approved set
count=$(find "$OUT" -type f | wc -l | tr -d ' ')
if [ "$count" -ne "$EXPECTED_FILES" ]; then
  echo "build-site: output has $count files, expected $EXPECTED_FILES — update the allowlist deliberately" >&2; fail=1
fi
[ "$fail" -eq 0 ] || exit 1

# ── Every reference in the output must resolve inside the output ─────────────
command -v node >/dev/null 2>&1 || { echo "build-site: node is required for the reference check" >&2; exit 1; }
node - "$OUT" <<'NODE'
const fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2]);
const OWN = /^https?:\/\/(?:www\.)?sadykovgroup\.pl(\/[^\s"'<>)\\]*)?$/i;
const problems = []; let checked = 0;

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else files.push(path.relative(out, p).split(path.sep).join('/'));
  }
})(out);
const has = (rel) => files.includes(rel);

function check(from, raw) {
  let u = String(raw).trim();
  if (!u) return;
  const own = u.match(OWN);
  if (own) u = '/' + (own[1] || '/').replace(/^\//, '');
  else if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u)) return;      // other sites, mailto:, tel:, data:, javascript:, anchors
  u = u.split('#')[0].split('?')[0];
  if (!u) return;
  let dec;
  try { dec = decodeURIComponent(u); } catch (e) { problems.push(`${from}: cannot decode ${raw}`); return; }
  let rel = dec.startsWith('/') ? dec.slice(1) : path.posix.join(path.posix.dirname(from), dec);
  rel = path.posix.normalize(rel);
  if (rel === '.' || rel === '' || rel.endsWith('/')) rel = (rel === '.' ? '' : rel) + 'index.html';
  checked++;
  if (rel.startsWith('..') || !has(rel)) problems.push(`${from} -> ${raw}`);
}

for (const f of files) {
  const text = /\.(html|css|xml|txt|js|json)$/.test(f) ? fs.readFileSync(path.join(out, f), 'utf8') : '';
  if (f.endsWith('.html')) {
    for (const m of text.matchAll(/\s(?:src|href|poster)\s*=\s*"([^"]*)"/gi)) check(f, m[1]);
    for (const m of text.matchAll(/\ssrcset\s*=\s*"([^"]*)"/gi)) m[1].split(',').forEach((c) => check(f, c.trim().split(/\s+/)[0]));
    for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) check(f, m[1]);
  }
  if (f.endsWith('.css')) for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) check(f, m[1]);
  if (/\.(html|xml|txt)$/.test(f)) for (const m of text.matchAll(/https?:\/\/(?:www\.)?sadykovgroup\.pl[^\s"'<>)\\]*/gi)) check(f, m[0]);
}
// js/script.js loads translations with fetch(`lang/${lang}.json`); the pages offer pl / ru / en.
for (const l of ['pl', 'ru', 'en']) {
  checked++;
  const rel = `lang/${l}.json`;
  if (!has(rel)) { problems.push(`js/script.js -> ${rel}`); continue; }
  try { JSON.parse(fs.readFileSync(path.join(out, rel), 'utf8')); } catch (e) { problems.push(`${rel}: invalid JSON`); }
}

if (problems.length) {
  console.error('build-site: unresolved references in output:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`build-site: ${checked} references resolve inside the output`);
NODE

echo "build-site: OK — $count files in $OUT"
