/**
 * Vacancy API (Apps Script web app, v3), bound to the "Vacancies" sheet.
 * Deploy as Web App: Execute as Me, access Anyone.
 *
 * GET: public vacancy list
 * POST requestCode / verifyCode / logout: sign-in
 * POST everything else: needs sessionToken
 *
 * Coordinators sign in with an e-mailed code. Allowed e-mails are in the COORDINATOR_EMAILS
 * script property (comma-separated), not in this file. Deploy notes: appscript/README.md
 */

var SHEET_NAME   = 'Vacancies';
var FOLDER_NAME  = 'sg-vacancy-images';
var LANGS        = ['ru', 'pl', 'en'];
var TEXT_FIELDS  = ['title', 'salary', 'location', 'type', 'b1', 'b2', 'b3', 'desc'];
var REQUIRED     = ['title', 'salary', 'location', 'type', 'desc'];
var MAX_LENGTH   = { title: 120, salary: 80, location: 150, type: 100, b1: 120, b2: 120, b3: 120, desc: 4000 };
var CATEGORIES   = ['budowa', 'produkcja', 'magazyn', 'transport', 'inne'];
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var ID_PATTERN   = /^[A-Za-z0-9_-]{1,64}$/;
var IMAGE_CACHE_KEY = 'imageMap_v2';

// The 27 managed columns, same order as the old version
var HEADERS = (function () {
  var h = ['id', 'category', 'available'];
  TEXT_FIELDS.forEach(function (f) { LANGS.forEach(function (l) { h.push(f + '_' + l); }); });
  return h;
})();

// Fields the public GET returns (managed columns + imageUrl)
// Other sheet columns (notes, imageId, ...) stay private
var PUBLIC_FIELDS = HEADERS.concat(['imageUrl']);

function doGet() {
  try {
    var data = getSheet_().getDataRange().getValues();
    if (data.length < 2) return json_({ vacancies: [] });

    var headers  = data[0].map(function (h) { return String(h).trim(); });
    var imageMap = getImageMap_();
    var vacancies = [];

    for (var i = 1; i < data.length; i++) {
      // No prototype, so a header like "__proto__" does nothing
      var row = Object.create(null);
      headers.forEach(function (h, j) { if (h) row[h] = data[i][j]; });
      if (!row.id) continue;
      vacancies.push(publicVacancy_(row, imageMap));
    }
    return json_({ vacancies: vacancies });
  } catch (err) {
    logError_('doGet', err);
    return json_({ error: 'server_error' });
  }
}

var KNOWN_ACTIONS = ['requestCode', 'verifyCode', 'logout', 'whoami', 'logoutAll', 'addVacancy', 'updateVacancy', 'deleteVacancy'];

function doPost(e) {
  var p = (e && e.parameter) || {};
  var action = String(p.action || '');
  try {
    // Sign-in, no session needed
    if (action === 'requestCode') return json_(requestCode_(p.email));
    if (action === 'verifyCode')  return json_(verifyCode_(p.email, p.code));
    if (action === 'logout')      { endSession_(p.sessionToken); return json_({ success: true }); }

    // Everything below needs a session
    var auth = requireSession_(p.sessionToken);
    if (!auth.ok) return json_({ success: false, error: auth.error });

    if (action === 'whoami')        return json_({ success: true, email: auth.email, expiresAt: auth.expiresAt });
    if (action === 'logoutAll') {
      // Only say success after the marker is saved
      return json_(revokeAllSessions_(auth.email) ? { success: true } : { success: false, error: 'busy' });
    }
    if (action === 'addVacancy')    return addVacancy_(p);
    if (action === 'updateVacancy') return updateVacancy_(p);
    if (action === 'deleteVacancy') return deleteVacancy_(p);
    return json_({ success: false, error: 'unknown_action' });
  } catch (err) {
    // Log known action names only, not raw input
    logError_('doPost:' + (KNOWN_ACTIONS.indexOf(action) !== -1 ? action : 'other'), err);
    return json_({ success: false, error: 'server_error' });
  }
}

// ── Authentication: e-mail one-time code + server-side sessions ─────────────
var AUTH = {
  CODE_TTL_S:           600,     // a code is valid for 10 minutes
  CODE_MAX_ATTEMPTS:    5,       // then it is destroyed
  SESSION_TTL_S:        21600,   // 6 h, cache max
  ADDR_REQ_MAX:         3,
  ADDR_REQ_WINDOW_S:    900,
  ADDR_FAIL_MAX:        15,
  ADDR_FAIL_WINDOW_S:   86400,   // kept in script properties for allowed addresses
  GLOBAL_SEND_MAX:      20,
  GLOBAL_SEND_WINDOW_S: 3600,
  GLOBAL_FAIL_MAX:      50,
  GLOBAL_FAIL_WINDOW_S: 3600,
  MIN_REQUEST_MS:       2500,    // Min time for requestCode so timing doesn't show who is allowed
  REQUEST_JITTER_MS:    500,     // random extra delay
  LOCK_WAIT_MS:         10000
};
// Auth state in script properties, keyed by hash of the e-mail.
// To unlock someone early delete their AUTH_FAIL_ property
var PROP_REVOKED = 'AUTH_REV_';    // sessions created at or before this time (ms) are invalid
var PROP_FAILS   = 'AUTH_FAIL_';   // { n: wrong codes, t: window start (ms) }
var EMAIL_PATTERN = /^[^\s@,;:<>()\[\]"\\]{1,64}@[A-Za-z0-9.-]{1,185}\.[A-Za-z]{2,24}$/;
var TOKEN_PATTERN = /^[0-9a-f]{64}$/;

function requestCode_(rawEmail) {
  var started = Date.now();
  var email = normalizeEmail_(rawEmail);
  if (!email) return { success: false, error: 'validation', fields: ['email'] };
  var allowList = allowList_();
  if (!allowList.length) return { success: false, error: 'not_configured' };

  var allowed  = allowList.indexOf(email) !== -1;
  var emailKey = sha256Hex_('email:' + email);
  var code = null;
  var status = withLock_(function () {
    // Same checks for every address, reply must not depend on the list
    if (counterGet_('send') >= AUTH.GLOBAL_SEND_MAX) return 'rate_limited';
    if (MailApp.getRemainingDailyQuota() < 1) return 'rate_limited';
    if (counterGet_('req:' + emailKey) >= AUTH.ADDR_REQ_MAX) return 'rate_limited';
    if (addrFailsGet_(emailKey, allowed) >= AUTH.ADDR_FAIL_MAX) return 'too_many_attempts';
    counterAdd_('req:' + emailKey, AUTH.ADDR_REQ_WINDOW_S);

    if (!allowed) return 'ok';                                        // same reply, nothing sent
    counterAdd_('send', AUTH.GLOBAL_SEND_WINDOW_S);
    code = newCode_();
    var salt = randomHex_();
    cache_().put('otp:' + emailKey, JSON.stringify({
      s: salt, h: sha256Hex_(salt + ':' + email + ':' + code),
      x: Date.now() + AUTH.CODE_TTL_S * 1000, a: 0
    }), AUTH.CODE_TTL_S);                                             // replaces any earlier code
    return 'ok';
  });

  if (status === 'ok' && code) {
    try {
      MailApp.sendEmail({
        to: email,
        name: 'Sadykov Group',
        subject: 'Код входа в панель координатора Sadykov Group',
        body: 'Ваш код для входа в панель координатора Sadykov Group: ' + code + '\n\n' +
              'Код действует 10 минут и может быть использован один раз.\n' +
              'Никому не сообщайте этот код. Если вы не запрашивали его, просто проигнорируйте это письмо.'
      });
    } catch (err) {
      // Generic reply, log error type only (mail errors can contain the address)
      logError_('requestCode:mail', { name: err && err.name ? err.name : 'Error', message: 'send failed' });
    }
  }

  // Pad the time, unknown addresses get no mail and would answer faster
  var wait = AUTH.MIN_REQUEST_MS + Math.floor(Math.random() * AUTH.REQUEST_JITTER_MS) - (Date.now() - started);
  if (wait > 0) Utilities.sleep(wait);

  if (status === null) return { success: false, error: 'busy' };
  if (status !== 'ok') return { success: false, error: status };
  return { success: true };
}

function verifyCode_(rawEmail, rawCode) {
  var email = normalizeEmail_(rawEmail);
  var code  = String(rawCode == null ? '' : rawCode).trim();
  if (!email || !/^[0-9]{6}$/.test(code)) return { success: false, error: 'invalid_code' };

  var allowed  = allowList_().indexOf(email) !== -1;
  var emailKey = sha256Hex_('email:' + email);
  var result = withLock_(function () {
    if (counterGet_('fail') >= AUTH.GLOBAL_FAIL_MAX) return { success: false, error: 'rate_limited' };
    if (addrFailsGet_(emailKey, allowed) >= AUTH.ADDR_FAIL_MAX) return { success: false, error: 'too_many_attempts' };

    var key = 'otp:' + emailKey;
    var rec = parse_(cache_().get(key));
    var valid = allowed && !!rec && rec.x > Date.now() && rec.a < AUTH.CODE_MAX_ATTEMPTS &&
                safeEqual_(rec.h, sha256Hex_(rec.s + ':' + email + ':' + code));
    if (!valid) {
      counterAdd_('fail', AUTH.GLOBAL_FAIL_WINDOW_S);
      addrFailsAdd_(emailKey, allowed);
      if (rec) {
        rec.a++;
        var left = Math.floor((rec.x - Date.now()) / 1000);
        if (rec.a >= AUTH.CODE_MAX_ATTEMPTS || left < 1) cache_().remove(key);
        else cache_().put(key, JSON.stringify(rec), left);
      }
      return { success: false, error: 'invalid_code' };              // same reply for every failure reason
    }
    cache_().remove(key);

    var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    var now = Date.now(), expiresAt = now + AUTH.SESSION_TTL_S * 1000;
    cache_().put('ses:' + sha256Hex_(token), JSON.stringify({ m: email, c: now, x: expiresAt }), AUTH.SESSION_TTL_S);
    return { success: true, sessionToken: token, email: email, expiresAt: expiresAt };
  });
  return result || { success: false, error: 'busy' };
}

function requireSession_(token) {
  if (!allowList_().length) return { ok: false, error: 'not_configured' };
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return { ok: false, error: 'unauthorized' };
  var key = 'ses:' + sha256Hex_(token);
  var s = parse_(cache_().get(key));
  if (!s || !(s.x > Date.now())) return { ok: false, error: 'unauthorized' };
  // Revoke markers are in script properties, a cache wipe can't bring a session back
  var notBefore = Number(props_().getProperty(PROP_REVOKED + sha256Hex_('email:' + s.m)) || 0);
  if (s.c <= notBefore) { cache_().remove(key); return { ok: false, error: 'unauthorized' }; }
  if (allowList_().indexOf(s.m) === -1) { cache_().remove(key); return { ok: false, error: 'forbidden' }; }
  return { ok: true, email: s.m, expiresAt: s.x };
}

function endSession_(token) {
  if (typeof token === 'string' && TOKEN_PATTERN.test(token)) cache_().remove('ses:' + sha256Hex_(token));
}

// End all sessions of this coordinator (incl. current). True when the marker is saved
function revokeAllSessions_(email) {
  var done = withLock_(function () {
    props_().setProperty(PROP_REVOKED + sha256Hex_('email:' + email), String(Date.now()));
    return true;
  });
  return done === true;
}

// Wrong-code counter per address, fixed 24 h window. Allowed: script properties.
// Unknown: cache only, so random addresses can't fill script properties. Call inside withLock_
function addrFailsGet_(emailKey, allowed) {
  var rec = allowed ? parse_(props_().getProperty(PROP_FAILS + emailKey)) : parse_(cache_().get('afail:' + emailKey));
  if (!rec || !(Date.now() - rec.t < AUTH.ADDR_FAIL_WINDOW_S * 1000)) return 0;
  return Number(rec.n) || 0;
}
function addrFailsAdd_(emailKey, allowed) {
  var key = allowed ? PROP_FAILS + emailKey : 'afail:' + emailKey;
  var rec = allowed ? parse_(props_().getProperty(key)) : parse_(cache_().get(key));
  var now = Date.now();
  if (!rec || !(now - rec.t < AUTH.ADDR_FAIL_WINDOW_S * 1000)) rec = { n: 0, t: now };
  rec.n++;
  if (allowed) props_().setProperty(key, JSON.stringify(rec));
  // Cache keeps 6 h max, so best effort for unknown addresses
  else cache_().put(key, JSON.stringify(rec), Math.min(21600, Math.max(1, Math.ceil((rec.t + AUTH.ADDR_FAIL_WINDOW_S * 1000 - now) / 1000))));
  return rec.n;
}

function allowList_() {
  return String(props_().getProperty('COORDINATOR_EMAILS') || '')
    .split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
}

function normalizeEmail_(v) {
  var s = String(v == null ? '' : v).trim().toLowerCase();
  return s.length <= 254 && EMAIL_PATTERN.test(s) ? s : '';
}

// 6 digits from 48 random bits of a UUID, modulo bias is tiny
function newCode_() {
  var hex = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  var n = String(parseInt(hex, 16) % 1000000);
  while (n.length < 6) n = '0' + n;
  return n;
}

function randomHex_() { return Utilities.getUuid().replace(/-/g, ''); }

function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { var h = (b & 0xFF).toString(16); return h.length === 1 ? '0' + h : h; }).join('');
}

function safeEqual_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Fixed-window counters in cache, call inside withLock_
function counterGet_(name) {
  var c = cache_(), started = Number(c.get('rl:' + name + ':t') || 0);
  return started ? Number(c.get('rl:' + name) || 0) : 0;
}
function counterAdd_(name, windowS) {
  var c = cache_(), key = 'rl:' + name, now = Date.now();
  var started = Number(c.get(key + ':t') || 0);
  var n = 1, ttl = windowS;
  if (started && now - started < windowS * 1000) {
    n = Number(c.get(key) || 0) + 1;
    ttl = Math.max(1, Math.ceil((started + windowS * 1000 - now) / 1000));
  } else {
    started = now;
  }
  var entries = {};
  entries[key] = String(n);
  entries[key + ':t'] = String(started);
  c.putAll(entries, ttl);
  return n;
}

// Run fn with the script lock, null if no lock
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(AUTH.LOCK_WAIT_MS)) return null;
  try { return fn(); } finally { lock.releaseLock(); }
}

function cache_() { return CacheService.getScriptCache(); }
function props_() { return PropertiesService.getScriptProperties(); }
function parse_(s) { if (!s) return null; try { return JSON.parse(s); } catch (x) { return null; } }

function addVacancy_(p) {
  var input = validateVacancy_(p);
  if (input.error) return json_({ success: false, error: 'validation', fields: input.fields });

  var image = null;
  if (p.imageData) {
    image = decodeImage_(p.imageData);
    if (image.error) return json_({ success: false, error: image.error });
  }

  var record = translate_(input.values);
  record.id        = 'v-' + Utilities.getUuid();
  record.category  = input.category;
  record.available = input.available;

  var file = null;
  if (image) {
    file = saveImage_(image, record.id);
    record.imageId = file.getId();                  // only written if an "imageId" column exists
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet   = getSheet_();
    var headers = readHeaders_(sheet);
    var missing = missingHeaders_(headers);
    if (missing.length) {
      if (file) file.setTrashed(true);
      return json_({ success: false, error: 'sheet_schema_mismatch', fields: missing });
    }
    sheet.appendRow(headers.map(function (h) { return (h in record) ? safeCell_(record[h]) : ''; }));
  } finally {
    lock.releaseLock();
  }
  CacheService.getScriptCache().remove(IMAGE_CACHE_KEY);
  return json_({ success: true, id: record.id, imageUrl: file ? thumbnailUrl_(file.getId()) : '' });
}

function updateVacancy_(p) {
  var id = String(p.id || '');
  if (!ID_PATTERN.test(id)) return json_({ success: false, error: 'validation', fields: ['id'] });

  var input = validateVacancy_(p);
  if (input.error) return json_({ success: false, error: 'validation', fields: input.fields });

  var record = translate_(input.values);
  record.category  = input.category;
  record.available = input.available;

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet   = getSheet_();
    var data    = sheet.getDataRange().getValues();
    var headers = data[0].map(function (h) { return String(h).trim(); });
    var missing = missingHeaders_(headers);
    if (missing.length) return json_({ success: false, error: 'sheet_schema_mismatch', fields: missing });

    var idCol = headers.indexOf('id');
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][idCol]) === id) {
        // Keep id and columns this API doesn't manage (imageId etc), replace the rest
        var values = headers.map(function (h, j) {
          return (h !== 'id' && (h in record)) ? safeCell_(record[h]) : data[i][j];
        });
        sheet.getRange(i + 1, 1, 1, values.length).setValues([values]);
        return json_({ success: true, id: id });
      }
    }
    return json_({ success: false, error: 'not_found' });
  } finally {
    lock.releaseLock();
  }
}

function deleteVacancy_(p) {
  var id = String(p.id || '');
  if (!ID_PATTERN.test(id)) return json_({ success: false, error: 'validation', fields: ['id'] });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getSheet_();
    var data  = sheet.getDataRange().getValues();
    var idCol = data[0].map(function (h) { return String(h).trim(); }).indexOf('id');
    if (idCol === -1) return json_({ success: false, error: 'sheet_schema_mismatch', fields: ['id'] });
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][idCol]) === id) {
        sheet.deleteRow(i + 1);
        return json_({ success: true, id: id });
      }
    }
    return json_({ success: false, error: 'not_found' });
  } finally {
    lock.releaseLock();
  }
}

function validateVacancy_(p) {
  var bad = [], values = {};
  TEXT_FIELDS.forEach(function (f) {
    var v = cleanText_(p[f + '_ru']);
    if (REQUIRED.indexOf(f) !== -1 && !v) bad.push(f + '_ru');
    else if (v.length > MAX_LENGTH[f]) bad.push(f + '_ru');
    values[f] = v;
  });
  var category = String(p.category || '').trim();
  if (CATEGORIES.indexOf(category) === -1) bad.push('category');
  var available = (p.available === 'true' || p.available === 'on' || p.available === true);
  return bad.length ? { error: true, fields: bad } : { values: values, category: category, available: available };
}

function cleanText_(v) {
  // Remove control characters (keep \t \n \r) and trim.
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

// Formula injection: text starting with = + - @ is stored as text
function safeCell_(v) {
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
  return v;
}

// ── Translation RU → PL, EN (if it fails the field stays empty, site shows RU)
function translate_(values) {
  var out = {};
  TEXT_FIELDS.forEach(function (f) {
    var ru = values[f] || '';
    out[f + '_ru'] = ru;
    out[f + '_pl'] = ru ? translateSafe_(ru, 'pl') : '';
    out[f + '_en'] = ru ? translateSafe_(ru, 'en') : '';
  });
  return out;
}

function translateSafe_(text, target) {
  try { return LanguageApp.translate(text, 'ru', target); }
  catch (err) { logError_('translate:' + target, err); return ''; }
}

function decodeImage_(base64) {
  var s = String(base64 || '');
  if (s.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 16) return { error: 'image_too_large' };
  var bytes;
  try { bytes = Utilities.base64Decode(s); } catch (x) { return { error: 'image_invalid' }; }
  if (!bytes || !bytes.length) return { error: 'image_invalid' };
  if (bytes.length > MAX_IMAGE_BYTES) return { error: 'image_too_large' };

  // Real type from magic bytes (bytes are signed in Apps Script)
  var b = function (i) { return bytes[i] & 0xFF; };
  if (b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF) return { bytes: bytes, mime: 'image/jpeg', ext: 'jpg' };
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4E && b(3) === 0x47) return { bytes: bytes, mime: 'image/png', ext: 'png' };
  if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 &&
      b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50) return { bytes: bytes, mime: 'image/webp', ext: 'webp' };
  return { error: 'image_type_not_allowed' };
}

function saveImage_(image, vacancyId) {
  var folders = DriveApp.getFoldersByName(FOLDER_NAME);
  var folder  = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
  // Named by vacancy id, so renaming a vacancy keeps its image
  var file = folder.createFile(Utilities.newBlob(image.bytes, image.mime, vacancyId + '.' + image.ext));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file;
}

// File name (no extension) → thumbnail URL, cached 5 min
// Files added by hand get shared the first time we see them
function getImageMap_() {
  var cache  = CacheService.getScriptCache();
  var cached = cache.get(IMAGE_CACHE_KEY);
  if (cached) { try { return JSON.parse(cached); } catch (x) {} }

  var map = {};
  var folders = DriveApp.getFoldersByName(FOLDER_NAME);
  if (folders.hasNext()) {
    var files = folders.next().getFiles();
    while (files.hasNext()) {
      var file = files.next();
      try {
        if (file.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) {
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        }
      } catch (x) {}
      map[file.getName().replace(/\.[^/.]+$/, '')] = thumbnailUrl_(file.getId());
    }
  }
  try { cache.put(IMAGE_CACHE_KEY, JSON.stringify(map), 300); } catch (x) {}
  return map;
}

// Public version of a row: PUBLIC_FIELDS only, fixed types
function publicVacancy_(row, imageMap) {
  var out = {};
  out.id        = String(row.id);
  out.category  = row.category == null ? '' : String(row.category).trim();
  out.available = (row.available === true || String(row.available).toUpperCase() === 'TRUE');
  TEXT_FIELDS.forEach(function (f) {
    LANGS.forEach(function (l) {
      var v = row[f + '_' + l];
      out[f + '_' + l] = v == null ? '' : String(v);
    });
  });
  out.imageUrl = imageUrlFor_(row, imageMap);
  return out;
}

// Lookup: imageId column → file named by vacancy id → old file named by title_ru
function imageUrlFor_(row, imageMap) {
  var imageId = String(row.imageId || '');
  if (/^[A-Za-z0-9_-]{10,}$/.test(imageId)) return thumbnailUrl_(imageId);
  return imageMap[row.id] || imageMap[String(row.title_ru || '').trim()] || '';
}

function thumbnailUrl_(fileId) {
  return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fileId) + '&sz=w800';
}

// ── Helpers ─────────────────────────────────────────────────────────────────
function getSheet_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Sheet "' + SHEET_NAME + '" not found');
  return sheet;
}

function readHeaders_(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (h) { return String(h).trim(); });
}

function missingHeaders_(headers) {
  return HEADERS.filter(function (h) { return headers.indexOf(h) === -1; });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Log error type + redacted message only (service errors can echo request data)
function logError_(where, err) {
  var msg = String(err && err.message ? err.message : err).slice(0, 200)
    .replace(/[^\s@<>"']+@[^\s@<>"']+/g, '[email]')
    .replace(/[0-9a-f]{32,}/gi, '[hex]')
    .replace(/\d{6,}/g, '[digits]');
  console.error(String(where).slice(0, 40) + ': ' + (err && err.name ? String(err.name).slice(0, 40) : 'Error') + ' ' + msg);
}
