# Apps Script backends

| Workflow | Frontend | Deployment (config key in `js/config.js`) | Source in this repo |
|---|---|---|---|
| Vacancy management | `wakaty.html` (GET), `coordinator.html` (GET + POST) | `vacancyApiUrl` — project "VCSHTNM", bound to the **Vacancies** spreadsheet | `Code.gs` (v3) |
| General contact form | `index.html` | `contactFormUrl` → "SG Websheet" / `Sheet1` | **not in repo** |
| Vacancy application | `wakaty.html` | `applicationFormUrl` → "SG Websheet" / `VacancyBased` | **not in repo** |

`archive/Code.v1.gs` is the previous vacancy API (merge conflict resolved, password removed) kept for comparison only. **Do not deploy it.**

## Vacancy API v3 (`Code.gs`) — what changed

* **Coordinator sign-in: e-mail one-time code + server-side session.** No passwords, no Google Cloud OAuth client.
  1. `requestCode` (`email`): if the address is in the `COORDINATOR_EMAILS` script property, a 6-digit code is
     e-mailed to it (`MailApp`). The reply is **identical** for allowed and unknown addresses (no enumeration).
  2. `verifyCode` (`email`, `code`): a code is valid **10 minutes**, **single-use**, and destroyed after
     **5 wrong attempts**. Success returns a random `sessionToken` (64 hex chars) and `expiresAt`.
  3. Every management action — `whoami`, `logoutAll`, `addVacancy`, `updateVacancy`, `deleteVacancy` — requires a
     valid `sessionToken`, checked server-side on every request. Sessions expire after **6 hours**; `logout` ends
     one session, `logoutAll` ends all sessions of that coordinator; removing an address from
     `COORDINATOR_EMAILS` ends its sessions immediately.
* **Only hashes are stored** (Apps Script `CacheService`): salted SHA-256 of each code, SHA-256 of each session
  token; cache keys use a hash of the e-mail, not the address. Codes, tokens and addresses are never logged.
* **Rate limits** (updated atomically under `LockService`):
  per address — 3 code requests / 15 min and **15 wrong codes / 24 h** (then even the correct code and new code
  requests are refused with `too_many_attempts`); global — 20 code e-mails / hour and 50 wrong codes / hour; plus
  the `MailApp` daily quota. All limits apply to unknown addresses too, so they don't reveal the allowlist.
* **Persistent auth state in Script Properties** (written by the script itself, keyed by a SHA-256 of the address —
  no plain addresses): `AUTH_REV_<hash>` = "sign out everywhere" time; `AUTH_FAIL_<hash>` = 24 h wrong-code counter.
  Only allowlisted addresses get these entries, so attackers cannot fill Script Properties. Do not edit them, except:
  **to unlock a coordinator early, delete their `AUTH_FAIL_…` property** (or wait 24 h).
* `logoutAll` reports success only after the marker is stored (`busy` / `server_error` otherwise).
* `requestCode` always takes about 2.5–3 s, whether or not an e-mail is sent, and replies the same way if e-mail
  delivery fails (the failure is logged without the address).
* Logs contain only known action names and error types; e-mail addresses, long hex strings (tokens) and 6+ digit
  numbers (codes) are masked.
* No fallback login: the old `password` field and the v2 `idToken` field are ignored.
* Responses are JSON: `{ success: true, … }` or `{ success: false, error: "<code>" }`
  (`unauthorized`, `forbidden`, `not_configured`, `invalid_code`, `rate_limited`, `too_many_attempts`, `busy`, `validation`,
  `not_found`, `sheet_schema_mismatch`, `image_too_large`, `image_invalid`, `image_type_not_allowed`,
  `unknown_action`, `server_error`).
* **Public `GET` returns an explicit field allowlist** (`PUBLIC_FIELDS`): `id`, `category`, `available`,
  `title/salary/location/type/b1/b2/b3/desc` × `_ru/_pl/_en`, and the computed `imageUrl` — 28 fields, with fixed
  types (text as strings, `available` as boolean). Any other column — notes, contacts, the internal `imageId`, or
  columns added later — is never sent to the browser. To publish a new column, add it to `PUBLIC_FIELDS` /
  `publicVacancy_()` deliberately. The response is still `{ vacancies: [...] }`, so `wakaty.html` is unaffected.
* Unchanged from v2: `v-<UUID>` ids,
  writes under `LockService`, server-side validation, formula-injection protection, image checks
  (JPEG/PNG/WebP by file content, max 5 MB, named by vacancy id, shared view-only), header-mapped writes with
  `sheet_schema_mismatch` instead of misaligned data, translation failures don't lose the vacancy.

Tests: `node --test tests/` (runs `tests/apps-script.test.js` with mocked Google services — no account, sheet,
mailbox or network).

### Known limitations of the e-mail code design

* Access is as strong as the coordinator's **mailbox**: protect those accounts with 2-step verification.
* `CacheService` is best-effort: Google may evict entries early. A lost session or code means "sign in again"
  (fails closed). A lost counter resets that limit early — but revocations and the per-coordinator 24 h limit are
  in Script Properties and are not affected.
* For **unknown** addresses the 24 h wrong-code counter lives in CacheService (max 6 h), so after 6 h of silence it
  may reset while a real coordinator stays locked for 24 h. Probing this requires 15 wrong codes and locks a real
  coordinator out for a day, which is noticeable.
* Timing is padded to ~2.5–3 s; if Gmail ever takes longer than that to send, a small timing difference remains.
  The padding also makes each code request occupy an Apps Script execution for ~3 s.
* Anyone can trigger the global limits and block sign-in for up to an hour, or lock one known coordinator out for
  24 h (denial of service) — but never gain access that way.
* The session token lives in the tab's `sessionStorage`; it is only as safe as the page is free of XSS (all
  vacancy data is rendered as text — see the browser tests).
* Anyone with **edit access to the Vacancies spreadsheet** can edit this script and its Script Properties
  (including the allowlist). Keep that sharing list to administrators.

## Manual deployment steps (requires your Google account — not done automatically)

### Which order, and why (security vs. coordinator downtime)

The live site runs the **old panel** (password in public JavaScript, requests sent with `no-cors`, so it shows
"success" **without reading the reply**) against the **old backend** (accepts the public password).

| Order | Old password stops working | Coordinator impact during the switch |
|---|---|---|
| **A. Backend first (recommended)** | **Immediately** at the backend deploy | Until browsers load the new panel, the old panel can show a **false "success"** for edits that were rejected. Avoided by a short maintenance window (below). |
| B. Frontend first | Only when the backend is deployed (minutes–hours later) | New panel shows "старая версия Apps Script" and cannot sign in — honest downtime, no false success — but **anyone with the public password can still write** until the backend is deployed. |

The password is public, so every minute it keeps working is a real risk to the live data, whereas false success
during a planned ~15-minute window is avoided simply by not using the panel. **Use order A with a maintenance
window.** No backend change can stop the old panel's false success, because that script never reads the reply.

### Steps (order A)

1. **Prepare (no downtime)**
   * Confirm all coordinators' e-mail addresses and that each mailbox has 2-step verification.
   * Check who has edit access to the **Vacancies** spreadsheet; keep it to administrators.
   * Open the Apps Script project bound to the **Vacancies** spreadsheet (VCSHTNM) → copy the current `Code.gs`
     into `appscript/archive/` (File → Make a copy is fine). Compare it with `archive/Code.v1.gs`; if the deployed
     code differs, stop and tell the developer.
   * Project Settings → tick "Show appsscript.json manifest file". If the manifest has an explicit `oauthScopes`
     list, add `https://www.googleapis.com/auth/script.send_mail` to it.
2. **Announce a maintenance window** (~15 minutes): coordinators must **not** use `coordinator.html` until you
   say it is back, and must then reload it (Ctrl+F5 / pull-to-refresh).
3. **Script Property** — Project Settings → Script properties → add
   `COORDINATOR_EMAILS` = comma-separated coordinator addresses. Remove `GOOGLE_CLIENT_ID` if it exists.
4. **Code** — replace the project's `Code.gs` with `appscript/Code.gs` from this repository → Save.
5. **Authorize** — select `doGet` → Run; accept the scopes (Spreadsheet, Drive, **send e-mail as you**,
   translation). Code e-mails will come from this account.
6. **Deploy the backend — the old password stops working here.** Deploy → *Manage deployments* → edit the
   existing web-app deployment → *Version: New version* → Deploy. Keep "Execute as: **Me**" and "Who has access:
   **Anyone**". Editing the existing deployment keeps the same `/exec` URL, so `js/config.js` does not change and
   the public vacancy page keeps working without interruption.
7. **Check the old password is dead**:
   `curl -sL -X POST --form-string action=deleteVacancy --form-string id=none --form-string password=<old password> <vacancy /exec URL>`
   must answer `{"success":false,"error":"unauthorized"}` (it deletes nothing: `none` is not a vacancy id, and
   the request is refused before any lookup).
8. **Publish the frontend immediately** (GitHub Pages workflow): `coordinator.html`, `js/coordinator.js`,
   `js/config.js`, `css/coordinator.css`. The page loads its files as `…?v=3`, so once a browser has the new page
   it cannot pair it with a cached old script. GitHub Pages may serve the old HTML for up to ~10 minutes.
9. **Verify** (after ~10 minutes, with a hard reload): request a code for an allowlisted address, sign in, add a
   clearly marked test vacancy with a photo, edit it, delete it, sign out. Then confirm: an unknown address
   receives no e-mail; a wrong code is refused; "Выйти на всех устройствах" ends the session in another browser.
10. **End the maintenance window** — tell coordinators to reload `coordinator.html` and sign in with their e-mail.
11. **Audit** — check the Vacancies sheet (Version history) and the `sg-vacancy-images` folder (Activity) for
    changes made while the password was public.

**If something goes wrong, fix forward.** Rolling the deployment back to the previous version **re-activates the
public password**. Only roll back if the panel must work urgently, and then first change the old version's
`PASSWORD` value in the editor (never commit it) and deploy that as a new version instead.

## Credentials to rotate

* The **shared coordinator password** used by the v1 vacancy API was public (in `js/coordinator.js`,
  `js/jswak.js` and `appscript/Code.gs`, on the live site and in the public git history). v3 does not use
  a password at all — deploying v3 (step 6) retires it. If the old version must stay deployed for a while,
  change its `PASSWORD` value in the Apps Script editor (never commit it).
* The **legacy admin code** of `server.js` was public too. `server.js` now reads `ADMIN_CODE` from the
  environment; if that prototype is ever run, use a new value.
* Check the **Vacancies** sheet and the **sg-vacancy-images** folder for unexpected rows/files added while the
  password was public (Version history in Sheets; Activity in Drive).

## Contact and application form backends (not in this repo)

The frontend now only reports success when the reply confirms it. It treats as failure: HTTP errors, JSON
containing `error`, `success:false` or `result:"error"`, and text/HTML containing "error"/"exception".
Recommended (not required) reply from those scripts:

```js
return ContentService.createTextOutput(JSON.stringify({ result: 'success' }))
  .setMimeType(ContentService.MimeType.JSON);
```

Field names sent:
* Contact form: `name, email, phone, subject, service (= subject), message, privacy`
  (`subject` values: `employment, legalization, legalization-consultation, housing, other`).
* Application form: `Name, Email, Phone, Offer, Message, privacy, Timestamp, Język, Time, Language`
  and `VacancyId` when a specific vacancy was chosen.

Please copy both scripts into this folder (e.g. `contact-form.gs`, `vacancy-application.gs`) so they are
version-controlled and can be reviewed.
