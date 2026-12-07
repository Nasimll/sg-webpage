# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Static marketing website for **Sadykov Group sp. z o.o.**, a Polish employment and legalization agency serving CIS-country nationals. No compile step — HTML/CSS/JS are served as-is, but only an **allowlisted subset** is published (see Publishing).

## Running Locally and Tests

```
python -m http.server 8000            # browse the site
node tests/static-checks.js           # syntax, JSON, duplicate ids, refs, i18n coverage, no credentials/innerHTML/no-cors
node --test tests/                    # Apps Script v3 unit tests (auth, rate limits, CRUD) with mocked Google services
python tests/browser/serve.py         # then open http://127.0.0.1:8765/tests/browser/harness.html
bash scripts/build-site.sh            # build the public site into _site/ (allowlist + safety checks)
```

Browser tests open pages with `?qa=1`; `tests/browser/serve.py` then serves a test `js/config.js` whose endpoints point at `https://qa.invalid`, and the harness fakes `fetch`. Never point tests at the production Apps Script URLs.

## Publishing

The GitHub repository is public. `.github/workflows/pages.yml` deploys only `_site/` built by `scripts/build-site.sh` (explicit allowlist; the build fails if `.gs`, `server.js`, `package*.json`, `*.md`, databases, `node_modules`, `appscript/`, nested copies or hard-coded credentials end up in the output). When adding a public page or asset, add it to the allowlist. Requires GitHub → Settings → Pages → Source: "GitHub Actions".

## Pages and Their Files

| Page | HTML | CSS | JS |
|------|------|-----|-----|
| Main landing page | `index.html` | `css/styles.css` | `js/script.js`, `js/asoapp.js`, `js/config.js`, `js/forms.js`, `js/contact-form.js` |
| Public vacancies list | `wakaty.html` | `css/stylewak.css` | `js/config.js`, `js/forms.js`, `js/jswak.js` |
| Coordinator panel (staff) | `coordinator.html` | `css/coordinator.css` | `js/config.js`, `js/coordinator.js` |
| Privacy policy | `privacy-policy.html` | inline | — |
| Terms & Conditions | `terms-and-conditions.html` | inline | — |
| Cookie policy | `cookie-policy.html` | inline | — |

Legacy / not published: `vacancies.html` + `js/vscript.js` + `server.js` + `data.db` (Express/SQLite prototype), `images/sg-website-prelaunch/` (old copy), `images/gsheet.js`, `css/styles.minify.css`, `js/script.min.js`, `lang/all.json`, `lang/waktr.json`.

## Backends and Security

All endpoint URLs live in `js/config.js` (public, not secret). Backends are Google Apps Script web apps — see `appscript/README.md`:
- Vacancy API (`appscript/Code.gs` v3, bound to the "Vacancies" spreadsheet): public `GET`; coordinators sign in with an **e-mail one-time code** (`requestCode` → `verifyCode` → `sessionToken`, allowlist in the `COORDINATOR_EMAILS` script property). Every management `POST` (whoami/logoutAll/add/update/delete) is authorized server-side by `requireSession_`. Only hashes of codes/tokens are stored (CacheService); rate limits and code checks run under `LockService`. No password or Google-OAuth fallback — do not add one. The session token lives in `sessionStorage` only. `appscript/archive/Code.v1.gs` is the old password-based version — do not deploy.
- Contact form (`index.html`) and vacancy application (`wakaty.html`) backends write to "SG Websheet" (`Sheet1` / `VacancyBased`); their source is not in the repo.

Rules: never put passwords, tokens or allowlists in frontend files; render sheet/API data only with `textContent`/DOM methods (never `innerHTML`); only show success when the backend confirms it (`js/forms.js`, `api()` in `js/coordinator.js`); do not use `fetch(..., {mode: 'no-cors'})`.

The three legal pages are each a single trilingual file (Polish/Russian/English sections stacked on one page, matching `privacy-policy.html`'s existing structure) rather than using the site's i18n systems. `§4 Payments and Refunds` in `terms-and-conditions.html` and the `KRS`/`REGON` placeholders in both `privacy-policy.html` and `terms-and-conditions.html` are marked `.placeholder` and need business-owner sign-off before this is treated as final legal copy — it is not a substitute for legal review.

## Cookie Consent

`js/consent.js` shows a cookie-consent banner on first visit and only requests Google Analytics (`gtag.js`) from Google's servers after the visitor accepts — nothing analytics-related loads before that. Consent is stored in `localStorage` under `sg_cookie_consent` (`'granted'` / `'denied'`). Included via `<script src="js/consent.js" defer>` on `index.html`, `wakaty.html`, and the three legal pages. A footer "Cookie Settings" link on `index.html`/`wakaty.html` calls the globally exposed `window.sgReopenCookieBanner()` to let visitors change their choice later. Do not add new tracking scripts outside this gate.

## Fonts

Poppins (`index.html`) and Inter (`wakaty.html`, `coordinator.html`) are self-hosted from `fonts/` (`fonts/poppins.css` / `fonts/inter.css`, `latin`/`latin-ext`/`cyrillic` subsets only) rather than loaded from Google Fonts' CDN, so no visitor IP is shared with Google just to render the page. Do not switch these back to `fonts.googleapis.com` links without re-adding a consent/legal basis for that third-party request.

## Internationalization (i18n)

There are **two separate i18n systems** — do not mix them:

- **`index.html`** uses `data-i18n` and `data-i18n-placeholder` HTML attributes. `js/script.js` calls `setLanguage(lang)` which fetches `lang/{lang}.json` and applies translations at runtime. Translation files: `lang/en.json`, `lang/ru.json`, `lang/pl.json`. Default language is `pl`, persisted in `localStorage`.

- **`wakaty.html`** uses a hardcoded `TRANSLATIONS` object inside `js/jswak.js` (no external fetch), applied to `data-i18n` and `data-i18n-placeholder`. Dynamic strings use `t('key')`. Vacancy text comes per language from the sheet (`*_ru/_pl/_en`), falling back to RU.

Both `setLanguage` functions also set `<html lang>`. When adding new translatable strings to `index.html`, add the `data-i18n="key"` attribute and add the key to all three `lang/*.json` files; for `wakaty.html` add the key to all three `TRANSLATIONS` blocks. `tests/static-checks.js` fails on missing keys.

## Forms

- `index.html#contactform` → `js/contact-form.js` → `SG_CONFIG.contactFormUrl`. Sends `subject` and a duplicate `service` field (compatibility with an older backend). Status messages are hidden `data-i18n` spans in the form.
- `wakaty.html#skForm` → `js/jswak.js` → `SG_CONFIG.applicationFormUrl`. The `Offer` select is built from live vacancies (+ a general option) and sends `VacancyId`, `Timestamp`/`Język` and `Time`/`Language`.

## External CDN Dependencies

- **AOS** (Animate On Scroll) — initialized in `js/asoapp.js` (disabled for prefers-reduced-motion)
- **Font Awesome 6.0** — icons throughout
- **flag-icons** — language switcher flags in `index.html`

Fonts are self-hosted (see Fonts) — no Google Fonts requests on any page.

## Design Tokens

CSS custom properties defined in `css/styles.css `:root`:

```
--primary-color: #1E2B20   (dark green)
--secondary-color: #9AE66E (lime green)
--border-radius: 25px
```

`css/stylewak.css` has its own separate token set. `css/styles.minify.css` and `js/script.min.js` are minified copies — edit the originals, not the minified files.

## Header Scroll Behavior

`js/script.js` toggles `.transparent` / `.scrolled` classes on `.header` based on `window.scrollY > 50`. Both `index.html` and `wakaty.html` implement this independently.
