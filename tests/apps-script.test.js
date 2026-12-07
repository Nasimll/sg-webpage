// Unit tests for appscript/Code.gs with mocked Google services (no account, sheet, mail or network)
// Run: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'appscript', 'Code.gs'), 'utf8');
// Old coordinator password, built from pieces so it's never in the file as text
const OLD_PASSWORD = ['sady', 'kov', '20', '24'].join('');
const HEADERS = ['id', 'category', 'available'];
['title', 'salary', 'location', 'type', 'b1', 'b2', 'b3', 'desc'].forEach((f) => ['ru', 'pl', 'en'].forEach((l) => HEADERS.push(f + '_' + l)));

const COORD = 'coord@example.com';
const SECOND = 'second@example.com';
const STRANGER = 'stranger@example.com';
const MIN = 60 * 1000, HOUR = 60 * MIN;

// opts: headers, rows, props, translateThrows, quota, lockUnavailable, login (default true)
// env.state (mutable during a test): lockUnavailable, mailThrows, mailDelayMs, propsWriteThrows, random
function makeEnv(opts = {}) {
  const sheetRows = [opts.headers || HEADERS.slice()].concat(opts.rows || []);
  const files = [];
  const logs = [];
  const mails = [];
  const clock = { now: Date.UTC(2026, 11, 1, 9, 0, 0) };
  let lockHeld = false, lockCount = 0, uuid = 0;
  const props = Object.assign({ COORDINATOR_EMAILS: 'Coord@Example.com, ' + SECOND }, opts.props || {});
  const state = { lockUnavailable: !!opts.lockUnavailable, mailThrows: false, mailDelayMs: 0, propsWriteThrows: false, random: 0.5 };
  const sleeps = [];

  // Cache with real TTLs on the fake clock. Rate-limit and code records
  // may only be written while the script lock is held
  const store = new Map();
  const mustLock = (k) => /^(rl:|otp:|rev:)/.test(k);
  const cache = {
    get: (k) => { const e = store.get(k); if (!e) return null; if (e.exp <= clock.now) { store.delete(k); return null; } return e.v; },
    put: (k, v, ttl) => { if (mustLock(k)) assert.ok(lockHeld, 'cache write outside lock: ' + k); assert.ok(ttl >= 1 && ttl <= 21600, 'ttl ' + ttl); store.set(k, { v: String(v), exp: clock.now + ttl * 1000 }); },
    putAll: (o, ttl) => Object.keys(o).forEach((k) => cache.put(k, o[k], ttl)),
    remove: (k) => { if (mustLock(k)) assert.ok(lockHeld, 'cache remove outside lock: ' + k); store.delete(k); }
  };

  const sheet = {
    getDataRange: () => ({ getValues: () => sheetRows.map((r) => r.slice()) }),
    getLastColumn: () => sheetRows[0].length,
    getRange: (row, col, nr, nc) => ({
      getValues: () => [sheetRows[row - 1].slice(col - 1, col - 1 + nc)],
      setValues: (vals) => { assert.ok(lockHeld, 'setValues outside lock'); sheetRows[row - 1] = vals[0].slice(); }
    }),
    appendRow: (vals) => { assert.ok(lockHeld, 'appendRow outside lock'); sheetRows.push(vals.slice()); },
    deleteRow: (n) => { assert.ok(lockHeld, 'deleteRow outside lock'); sheetRows.splice(n - 1, 1); }
  };
  const folder = {
    createFile: (blob) => { const f = { id: 'file' + (files.length + 1) + 'abcdefghijk', name: blob.name, mime: blob.mime, shared: null, trashed: false,
      getId() { return this.id; }, getName() { return this.name; }, setSharing(a) { this.shared = a; }, getSharingAccess() { return this.shared; }, setTrashed(t) { this.trashed = t; } };
      files.push(f); return f; },
    getFiles: () => { let i = 0; return { hasNext: () => i < files.length, next: () => files[i++] }; }
  };
  class FakeDate extends Date { static now() { return clock.now; } }
  const lock = {
    waitLock: () => { if (state.lockUnavailable) throw new Error('Lock timeout'); lockHeld = true; lockCount++; },
    tryLock: () => { if (state.lockUnavailable) return false; lockHeld = true; lockCount++; return true; },
    releaseLock: () => { lockHeld = false; }
  };
  const FakeMath = Object.create(Math);
  FakeMath.random = () => state.random;
  const ctx = {
    console: { error: (m) => logs.push(String(m)), log: (m) => logs.push(String(m)) },
    JSON, Math: FakeMath, Date: FakeDate, String, Number, Object, Array, parseInt, encodeURIComponent,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => (n === 'Vacancies' ? sheet : null) }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in props ? props[k] : null),
      // Auth state in script properties only while holding the lock
      setProperty: (k, v) => { if (/^AUTH_/.test(k)) assert.ok(lockHeld, 'property write outside lock: ' + k); if (state.propsWriteThrows) throw new Error('Property write failed for coord@example.com'); props[k] = String(v); },
      deleteProperty: (k) => { delete props[k]; }
    }) },
    MailApp: {
      getRemainingDailyQuota: () => (opts.quota === undefined ? 100 : opts.quota),
      sendEmail: (m) => {
        assert.ok(!lockHeld, 'e-mail sent while holding the lock');
        clock.now += state.mailDelayMs;
        if (state.mailThrows) throw new Error('Invalid email: ' + m.to);
        mails.push(m);
      }
    },
    LanguageApp: { translate: (text, from, to) => { if (opts.translateThrows) throw new Error('quota'); return '[' + to + '] ' + text; } },
    LockService: { getScriptLock: () => lock },
    Utilities: {
      getUuid: () => (opts.sequentialUuids ? '00000000-0000-4000-8000-' + String(++uuid).padStart(12, '0') : crypto.randomUUID()),
      base64Decode: (s) => { const b = Buffer.from(s, 'base64'); if (!b.length && s) throw new Error('bad'); return Array.from(b).map((x) => (x > 127 ? x - 256 : x)); },
      newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
      sleep: (ms) => { assert.ok(!lockHeld, 'sleep while holding the lock'); sleeps.push(ms); clock.now += ms; },
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, text) => Array.from(crypto.createHash('sha256').update(String(text), 'utf8').digest()).map((x) => (x > 127 ? x - 256 : x))
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' },
      getFoldersByName: () => { let used = false; return { hasNext: () => !used, next: () => { used = true; return folder; } }; },
      createFolder: () => folder
    },
    CacheService: { getScriptCache: () => cache },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ body: s, setMimeType() { return this; } }) }
  };
  vm.createContext(ctx);
  vm.runInContext(SOURCE, ctx);
  const call = (fn, params) => JSON.parse(ctx[fn](params === undefined ? undefined : { parameter: params }).body);
  const post = (params) => call('doPost', params);
  const lastCode = () => { const m = mails[mails.length - 1]; return m && /(\d{6})/.exec(m.body)[1]; };
  const login = (email = COORD) => {
    assert.equal(post({ action: 'requestCode', email }).success, true);
    const r = post({ action: 'verifyCode', email, code: lastCode() });
    assert.equal(r.success, true, JSON.stringify(r));
    return r.sessionToken;
  };
  const env = { ctx, sheetRows, files, logs, mails, store, clock, props, state, sleeps, call, post, lastCode, login, get lockCount() { return lockCount; } };
  if (opts.login !== false) env.token = login();
  return env;
}

const validFields = () => ({ title_ru: 'Сварщик', category: 'budowa', available: 'true', salary_ru: '30 зл/ч', location_ru: 'Варшава', type_ru: '8ч', b1_ru: 'Жильё', b2_ru: '', b3_ru: '', desc_ru: 'Описание' });
const JPEG = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46]).toString('base64');
const PNG  = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]).toString('base64');
const HTMLFILE = Buffer.from('<script>alert(1)</script>').toString('base64');
const MANAGEMENT = ['whoami', 'logoutAll', 'addVacancy', 'updateVacancy', 'deleteVacancy'];

// ── Sign-in: request code ────────────────────────────────────────────────────
test('requestCode: allowlisted address (any case) gets one e-mail with a 6-digit code', () => {
  const env = makeEnv({ login: false });
  assert.deepEqual(env.post({ action: 'requestCode', email: '  Coord@EXAMPLE.com ' }), { success: true });
  assert.equal(env.mails.length, 1);
  assert.equal(env.mails[0].to, COORD);
  assert.match(env.lastCode(), /^\d{6}$/);
  assert.ok(!env.mails[0].subject.includes(env.lastCode()), 'code is not in the subject (lock-screen previews)');
});

test('requestCode: no e-mail enumeration — unknown address gets the identical reply and nothing is sent', () => {
  const env = makeEnv({ login: false });
  const known = env.post({ action: 'requestCode', email: COORD });
  const unknown = env.post({ action: 'requestCode', email: STRANGER });
  assert.deepEqual(unknown, known);
  assert.equal(env.mails.length, 1);
  assert.equal(env.mails[0].to, COORD);
});

test('requestCode: malformed / header-injection addresses are rejected without sending', () => {
  const env = makeEnv({ login: false });
  for (const bad of ['', 'not-an-email', 'a@b', 'coord@example.com\nBcc: x@evil.com', 'a,b@example.com', 'x'.repeat(250) + '@example.com']) {
    assert.equal(env.post({ action: 'requestCode', email: bad }).error, 'validation', JSON.stringify(bad));
  }
  assert.equal(env.mails.length, 0);
});

test('not_configured: empty COORDINATOR_EMAILS blocks sign-in and every management action', () => {
  const env = makeEnv({ props: { COORDINATOR_EMAILS: ' ' }, login: false });
  assert.equal(env.post({ action: 'requestCode', email: COORD }).error, 'not_configured');
  assert.equal(env.post({ action: 'addVacancy', sessionToken: 'a'.repeat(64) }).error, 'not_configured');
  assert.equal(env.mails.length, 0);
});

// ── Sign-in: verify code ─────────────────────────────────────────────────────
test('verifyCode: correct code → 64-hex session token that works for whoami', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const r = env.post({ action: 'verifyCode', email: 'COORD@example.com', code: env.lastCode() });
  assert.equal(r.success, true);
  assert.match(r.sessionToken, /^[0-9a-f]{64}$/);
  assert.equal(r.email, COORD);
  assert.equal(r.expiresAt, env.clock.now + 6 * HOUR);
  assert.deepEqual(env.post({ action: 'whoami', sessionToken: r.sessionToken }), { success: true, email: COORD, expiresAt: r.expiresAt });
});

test('verifyCode: a code is single-use', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).success, true);
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).error, 'invalid_code');
});

test('verifyCode: a code expires after 10 minutes', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  env.clock.now += 10 * MIN + 1000;
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).error, 'invalid_code');
});

test('verifyCode: still valid just before 10 minutes (counted from when the code was created)', () => {
  const env = makeEnv({ login: false });
  const created = env.clock.now;
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  env.clock.now = created + 10 * MIN - 1000;
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).success, true);
});

test('verifyCode: 5 wrong attempts destroy the code (the correct code no longer works)', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  const wrong = String((Number(code) + 1) % 1000000).padStart(6, '0');
  for (let i = 0; i < 5; i++) assert.equal(env.post({ action: 'verifyCode', email: COORD, code: wrong }).error, 'invalid_code');
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).error, 'invalid_code');
});

test('verifyCode: 4 wrong attempts still allow the correct code', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  const wrong = String((Number(code) + 1) % 1000000).padStart(6, '0');
  for (let i = 0; i < 4; i++) env.post({ action: 'verifyCode', email: COORD, code: wrong });
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).success, true);
});

test('verifyCode: a new request replaces the previous code', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const first = env.lastCode();
  env.post({ action: 'requestCode', email: COORD });
  const second = env.lastCode();
  if (first !== second) assert.equal(env.post({ action: 'verifyCode', email: COORD, code: first }).error, 'invalid_code');
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code: second }).success, true);
});

test('verifyCode: a code is bound to its address; unknown addresses and malformed codes fail identically', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  for (const [email, c] of [[SECOND, code], [STRANGER, code], [COORD, '12345'], [COORD, 'abcdef'], [COORD, ''], ['', code]]) {
    assert.deepEqual(env.post({ action: 'verifyCode', email, code: c }), { success: false, error: 'invalid_code' }, email + '/' + c);
  }
});

test('verifyCode: address removed from the allowlist after the code was sent → code rejected', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  env.props.COORDINATOR_EMAILS = SECOND;
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code: env.lastCode() }).error, 'invalid_code');
});

test('storage: only hashes of codes and session tokens are stored; no plain e-mail in keys or values', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  const dump1 = JSON.stringify([...env.store.entries()]);
  assert.ok(!dump1.includes(code), 'plain code stored');
  assert.ok(!dump1.includes(COORD), 'plain e-mail stored before login');
  const token = env.post({ action: 'verifyCode', email: COORD, code }).sessionToken;
  const keys = [...env.store.keys()].join('\n');
  const values = [...env.store.values()].map((e) => e.v).join('\n');
  assert.ok(!keys.includes(token) && !values.includes(token), 'plain token stored');
  assert.ok(!keys.includes(COORD), 'plain e-mail in a cache key');
  assert.ok(!keys.includes(code) && !values.includes(code), 'code left behind after use');
});

test('rate limit per address: 3 code requests per 15 minutes, then rate_limited; resets after the window', () => {
  const env = makeEnv({ login: false });
  for (let i = 0; i < 3; i++) assert.equal(env.post({ action: 'requestCode', email: COORD }).success, true);
  assert.equal(env.post({ action: 'requestCode', email: COORD }).error, 'rate_limited');
  assert.equal(env.mails.length, 3);
  assert.equal(env.post({ action: 'requestCode', email: SECOND }).success, true, 'other addresses unaffected');
  env.clock.now += 15 * MIN + 1000;
  assert.equal(env.post({ action: 'requestCode', email: COORD }).success, true);
});

test('rate limit per address applies identically to unknown addresses (no enumeration via limits)', () => {
  const env = makeEnv({ login: false });
  const replies = (email) => [1, 2, 3, 4].map(() => JSON.stringify(env.post({ action: 'requestCode', email })));
  assert.deepEqual(replies(STRANGER), replies(COORD));
});

test('global rate limit: at most 20 code e-mails per hour, then every address is refused alike', () => {
  const emails = Array.from({ length: 25 }, (_, i) => 'c' + i + '@example.com');
  const env = makeEnv({ login: false, props: { COORDINATOR_EMAILS: emails.join(',') } });
  emails.slice(0, 20).forEach((email) => assert.equal(env.post({ action: 'requestCode', email }).success, true));
  assert.equal(env.post({ action: 'requestCode', email: emails[20] }).error, 'rate_limited');
  assert.equal(env.post({ action: 'requestCode', email: STRANGER }).error, 'rate_limited', 'unknown address gets the same reply');
  assert.equal(env.mails.length, 20);
  env.clock.now += HOUR + 1000;
  assert.equal(env.post({ action: 'requestCode', email: emails[21] }).success, true);
});

test('MailApp daily quota exhausted → rate_limited for everyone, nothing sent', () => {
  const env = makeEnv({ login: false, quota: 0 });
  assert.equal(env.post({ action: 'requestCode', email: COORD }).error, 'rate_limited');
  assert.equal(env.post({ action: 'requestCode', email: STRANGER }).error, 'rate_limited');
  assert.equal(env.mails.length, 0);
});

test('global brute-force limit: 50 failed verifications per hour lock verification for everyone', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  for (let i = 0; i < 50; i++) env.post({ action: 'verifyCode', email: 'guess' + i + '@example.com', code: '000000' });
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).error, 'rate_limited');
  env.clock.now += HOUR + 1000;
  env.post({ action: 'requestCode', email: COORD });
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code: env.lastCode() }).success, true);
});

test('lock unavailable → busy; no code stored or sent, nothing verified', () => {
  const env = makeEnv({ login: false, lockUnavailable: true });
  assert.equal(env.post({ action: 'requestCode', email: COORD }).error, 'busy');
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code: '123456' }).error, 'busy');
  assert.equal(env.mails.length, 0);
  assert.equal(env.store.size, 0);
});

test('session expires after 6 hours', () => {
  const env = makeEnv();
  env.clock.now += 6 * HOUR - 1000;
  assert.equal(env.post({ action: 'whoami', sessionToken: env.token }).success, true);
  env.clock.now += 2000;
  assert.equal(env.post(Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields())).error, 'unauthorized');
  assert.equal(env.sheetRows.length, 1);
});

test('logout revokes the session on the server', () => {
  const env = makeEnv();
  assert.deepEqual(env.post({ action: 'logout', sessionToken: env.token }), { success: true });
  assert.equal(env.post({ action: 'whoami', sessionToken: env.token }).error, 'unauthorized');
  assert.deepEqual(env.post({ action: 'logout', sessionToken: 'garbage' }), { success: true }, 'logout is idempotent');
});

test('logoutAll ends every session of that coordinator only', () => {
  const env = makeEnv();
  const otherDevice = env.login(COORD);
  const colleague = env.login(SECOND);
  assert.equal(env.post({ action: 'logoutAll', sessionToken: env.token }).success, true);
  assert.equal(env.post({ action: 'whoami', sessionToken: env.token }).error, 'unauthorized');
  assert.equal(env.post({ action: 'whoami', sessionToken: otherDevice }).error, 'unauthorized');
  assert.equal(env.post({ action: 'whoami', sessionToken: colleague }).success, true);
  env.clock.now += 1000;
  assert.equal(env.post({ action: 'whoami', sessionToken: env.login(COORD) }).success, true, 'a new sign-in works again');
});

test('removing an address from COORDINATOR_EMAILS ends its sessions immediately', () => {
  const env = makeEnv();
  env.props.COORDINATOR_EMAILS = SECOND;
  assert.equal(env.post({ action: 'deleteVacancy', sessionToken: env.token, id: 'v1' }).error, 'forbidden');
  env.props.COORDINATOR_EMAILS = COORD;
  assert.equal(env.post({ action: 'whoami', sessionToken: env.token }).error, 'unauthorized', 'session was deleted, not just paused');
});

// ── Authorization of every management action ─────────────────────────────────
test('unauthorized: every management action is refused without a valid session and nothing is written', () => {
  const legacy = HEADERS.map((h) => (h === 'id' ? 'v1' : h === 'category' ? 'magazyn' : h === 'available' ? true : 'old ' + h));
  const env = makeEnv({ rows: [legacy] });
  const before = JSON.stringify(env.sheetRows);
  const badTokens = [undefined, '', 'x', 'a'.repeat(64), crypto.randomBytes(32).toString('hex'), env.token.toUpperCase(), env.token + '0'];
  for (const action of MANAGEMENT) {
    for (const sessionToken of badTokens) {
      const r = env.post(Object.assign({ action, id: 'v1', sessionToken, imageData: JPEG }, validFields()));
      assert.deepEqual(r, { success: false, error: 'unauthorized' }, action + ' / ' + sessionToken);
    }
  }
  assert.equal(JSON.stringify(env.sheetRows), before);
  assert.equal(env.files.length, 0);
});

test('unauthorized: the old shared password and Google idToken fields grant nothing', () => {
  const env = makeEnv();
  for (const extra of [{ password: OLD_PASSWORD }, { idToken: 'x'.repeat(40) }]) {
    assert.equal(env.post(Object.assign({ action: 'deleteVacancy', id: 'v1' }, extra)).error, 'unauthorized');
  }
  assert.ok(!SOURCE.includes(OLD_PASSWORD), 'old password is not in the source');
});

test('logs never contain codes, tokens or e-mail addresses', () => {
  const env = makeEnv();
  env.ctx.SpreadsheetApp.getActiveSpreadsheet = () => { throw new Error('boom'); };
  env.post(Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields(), { title_ru: 'PERSONAL-DATA-MARKER' }));
  const all = env.logs.join('\n');
  assert.ok(env.logs.length > 0);
  for (const secret of [env.token, COORD, env.lastCode(), 'PERSONAL-DATA-MARKER']) assert.ok(!all.includes(secret), 'leaked: ' + secret);
});

const sessionsAlive = (env, tokens) => tokens.map((t) => env.post({ action: 'whoami', sessionToken: t }).success === true);
const evictCache = (env, keep = /^ses:/) => { for (const k of [...env.store.keys()]) if (!keep.test(k)) env.store.delete(k); };

test('M2: logoutAll reports success only after revoking — lock unavailable → busy and the session is honestly still valid', () => {
  const env = makeEnv();
  env.state.lockUnavailable = true;
  assert.deepEqual(env.post({ action: 'logoutAll', sessionToken: env.token }), { success: false, error: 'busy' });
  env.state.lockUnavailable = false;
  assert.equal(env.post({ action: 'whoami', sessionToken: env.token }).success, true, 'nothing was revoked, and nothing claimed it was');
  assert.deepEqual(env.post({ action: 'logoutAll', sessionToken: env.token }), { success: true });
  assert.equal(env.post({ action: 'whoami', sessionToken: env.token }).error, 'unauthorized');
});

test('M2: logoutAll when the revocation cannot be stored → server_error, never success', () => {
  const env = makeEnv();
  env.state.propsWriteThrows = true;
  const r = env.post({ action: 'logoutAll', sessionToken: env.token });
  assert.deepEqual(r, { success: false, error: 'server_error' });
  assert.ok(!env.logs.join('\n').includes(COORD), 'the address in the error message is not logged');
});

test('M3: logoutAll marker is persistent — complete cache loss cannot revive revoked sessions', () => {
  const env = makeEnv();
  const otherDevice = env.login(COORD);
  assert.equal(env.post({ action: 'logoutAll', sessionToken: env.token }).success, true);
  const revKeys = Object.keys(env.props).filter((k) => k.startsWith('AUTH_REV_'));
  assert.equal(revKeys.length, 1);
  assert.ok(!revKeys[0].includes(COORD) && /^AUTH_REV_[0-9a-f]{64}$/.test(revKeys[0]), 'keyed by a hash, not the address');
  evictCache(env);                                   // everything except the (revoked) session entries is lost
  assert.deepEqual(sessionsAlive(env, [env.token, otherDevice]), [false, false]);
});

test('M3: sessions created after logoutAll work; sessions of other coordinators are untouched', () => {
  const env = makeEnv();
  const colleague = env.login(SECOND);
  env.post({ action: 'logoutAll', sessionToken: env.token });
  env.clock.now += 1;
  const fresh = env.login(COORD);
  evictCache(env);
  assert.deepEqual(sessionsAlive(env, [env.token, fresh, colleague]), [false, true, true]);
});

test('M4: 15 wrong codes per address per 24 h, across several codes; then even the correct code is refused', () => {
  const env = makeEnv({ login: false });
  for (let round = 0; round < 3; round++) {
    env.post({ action: 'requestCode', email: COORD });
    for (let i = 0; i < 5; i++) assert.equal(env.post({ action: 'verifyCode', email: COORD, code: '000000' }).error, 'invalid_code');
  }
  env.clock.now += 16 * MIN;                          // past the 15-minute request window
  assert.equal(env.post({ action: 'requestCode', email: COORD }).error, 'too_many_attempts');
  assert.equal(env.mails.length, 3, 'no further codes are e-mailed while locked');
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code: env.lastCode() }).error, 'too_many_attempts');
  assert.equal(env.post({ action: 'requestCode', email: SECOND }).success, true, 'other coordinators unaffected');
});

test('M4: the 24 h lock is persistent (survives cache loss) and expires after 24 h', () => {
  const env = makeEnv({ login: false });
  for (let i = 0; i < 15; i++) env.post({ action: 'verifyCode', email: COORD, code: '111111' });
  const key = Object.keys(env.props).find((k) => k.startsWith('AUTH_FAIL_'));
  assert.ok(key && /^AUTH_FAIL_[0-9a-f]{64}$/.test(key) && !env.props[key].includes(COORD));
  evictCache(env, /^$/);                              // the whole cache is lost
  env.clock.now += 23 * HOUR;
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code: '111111' }).error, 'too_many_attempts');
  env.clock.now += HOUR + 1000;
  assert.equal(env.post({ action: 'requestCode', email: COORD }).success, true);
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code: env.lastCode() }).success, true);
});

test('M4: unknown addresses get the identical reply sequence, but never write Script Properties', () => {
  const env = makeEnv({ login: false });
  const run = (email) => Array.from({ length: 17 }, () => env.post({ action: 'verifyCode', email, code: '222222' }).error);
  const propsBefore = Object.keys(env.props).length;
  const unknown = run(STRANGER);
  assert.equal(Object.keys(env.props).length, propsBefore, 'unknown address wrote a property');
  assert.deepEqual(run(SECOND), unknown);
  assert.deepEqual(unknown.slice(13), ['invalid_code', 'invalid_code', 'too_many_attempts', 'too_many_attempts']);
});

test('M4: attackers cannot fill Script Properties by spraying random addresses', () => {
  const env = makeEnv({ login: false });
  const before = Object.keys(env.props).length;
  for (let i = 0; i < 40; i++) env.post({ action: 'verifyCode', email: 'spray' + i + '@example.com', code: '333333' });
  for (let i = 0; i < 40; i++) env.post({ action: 'requestCode', email: 'spray' + i + '@example.com' });
  assert.equal(Object.keys(env.props).length, before);
});

test('M4/concurrency: lock unavailable → verify is refused as busy and no counter changes', () => {
  const env = makeEnv({ login: false });
  env.post({ action: 'requestCode', email: COORD });
  const code = env.lastCode();
  env.state.lockUnavailable = true;
  for (let i = 0; i < 20; i++) assert.equal(env.post({ action: 'verifyCode', email: COORD, code: '000000' }).error, 'busy');
  env.state.lockUnavailable = false;
  assert.ok(!Object.keys(env.props).some((k) => k.startsWith('AUTH_FAIL_')), 'no failure was counted while locked out');
  assert.equal(env.post({ action: 'verifyCode', email: COORD, code }).success, true, 'busy attempts did not burn the code');
});

test('L1: requestCode takes the same time for allowlisted and unknown addresses (mail delay is absorbed)', () => {
  const env = makeEnv({ login: false });
  env.state.mailDelayMs = 900;
  const time = (email) => { const t0 = env.clock.now; env.post({ action: 'requestCode', email }); return env.clock.now - t0; };
  const known = time(COORD), unknown = time(STRANGER);
  assert.equal(known, unknown);
  assert.ok(known >= 2500 && known <= 3000, 'elapsed ' + known);
  env.state.random = 0.99;
  const jittered = time(SECOND);
  assert.ok(jittered > known, 'random jitter is added');
  // rate-limited replies are padded too
  time(STRANGER); time(STRANGER);
  env.state.random = 0.5;
  assert.equal(time(STRANGER), known);
  assert.equal(env.post({ action: 'requestCode', email: STRANGER }).error, 'rate_limited');
});

test('L2: e-mail delivery failure → the same generic reply as an unknown address; no address in logs', () => {
  const env = makeEnv({ login: false });
  env.state.mailThrows = true;
  const failed = env.post({ action: 'requestCode', email: COORD });
  const unknown = env.post({ action: 'requestCode', email: STRANGER });
  assert.deepEqual(failed, { success: true });
  assert.deepEqual(failed, unknown);
  const log = env.logs.join('\n');
  assert.ok(/requestCode:mail/.test(log), 'the failure is logged for the administrator');
  assert.ok(!log.includes(COORD) && !log.includes('@'), 'no address in the log: ' + log);
});

test('L6: logs carry only known action names and redact addresses, tokens and codes', () => {
  const env = makeEnv();
  const token = env.token;
  env.ctx.PropertiesService.getScriptProperties = () => { throw new Error('boom for coord@example.com ' + token + ' 123456'); };
  env.post({ action: 'coord@example.com<script>' + token, sessionToken: token });
  env.post({ action: 'deleteVacancy', sessionToken: token, id: 'v1' });
  const log = env.logs.join('\n');
  assert.ok(/doPost:other/.test(log) && /doPost:deleteVacancy/.test(log), log);
  for (const secret of [COORD, token, '123456', '<script>']) assert.ok(!log.includes(secret), 'leaked: ' + secret + '\n' + log);
});

test('storage: Script Properties never contain plain addresses, codes or tokens', () => {
  const env = makeEnv();
  for (let i = 0; i < 3; i++) env.post({ action: 'verifyCode', email: COORD, code: '444444' });
  env.post({ action: 'logoutAll', sessionToken: env.token });
  const dump = JSON.stringify(Object.entries(env.props).filter(([k]) => k.startsWith('AUTH_')));
  assert.ok(dump.length > 10);
  for (const secret of [COORD, env.token, env.lastCode()]) assert.ok(!dump.includes(secret), 'stored: ' + secret);
});

test('add: writes one row with a UUID id, translations and header-mapped columns, under a lock', () => {
  const env = makeEnv();
  const locksBefore = env.lockCount;
  const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields()));
  assert.equal(r.success, true);
  assert.match(r.id, /^v-[0-9a-f-]{36}$/);
  const row = env.sheetRows[1];
  assert.equal(row.length, HEADERS.length);
  assert.equal(row[HEADERS.indexOf('id')], r.id);
  assert.equal(row[HEADERS.indexOf('title_pl')], '[pl] Сварщик');
  assert.equal(row[HEADERS.indexOf('title_en')], '[en] Сварщик');
  assert.equal(row[HEADERS.indexOf('available')], true);
  assert.equal(env.lockCount - locksBefore, 1);
});

test('add: ids stay unique after deletions (old implementation reused v<rowCount>)', () => {
  const env = makeEnv();
  const a = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields())).id;
  env.call('doPost', { action: 'deleteVacancy', sessionToken: env.token, id: a });
  const b = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields())).id;
  assert.notEqual(a, b);
});

test('add: validation — missing required fields, too long text, unknown category', () => {
  const env = makeEnv();
  const f = validFields(); f.title_ru = '  '; f.desc_ru = 'x'.repeat(4001); f.category = 'hacking';
  const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, f));
  assert.equal(r.error, 'validation');
  assert.deepEqual(r.fields.sort(), ['category', 'desc_ru', 'title_ru']);
  assert.equal(env.sheetRows.length, 1);
});

test('add: spreadsheet formula injection is neutralised', () => {
  const env = makeEnv();
  const f = validFields(); f.title_ru = '=IMPORTXML("http://evil")'; f.b1_ru = '+1'; f.b2_ru = '@x';
  env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, f));
  const row = env.sheetRows[1];
  assert.equal(row[HEADERS.indexOf('title_ru')], '\'=IMPORTXML("http://evil")');
  assert.equal(row[HEADERS.indexOf('b1_ru')], "'+1");
  assert.equal(row[HEADERS.indexOf('b2_ru')], "'@x");
});

test('add: HTML is stored as plain text (rendering safety is the frontend\'s job, verified in browser tests)', () => {
  const env = makeEnv();
  const f = validFields(); f.title_ru = '<img src=x onerror=alert(1)>';
  assert.equal(env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, f)).success, true);
});

test('add: translation failure does not lose the vacancy (PL/EN left empty → site falls back to RU)', () => {
  const env = makeEnv({ translateThrows: true });
  const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields()));
  assert.equal(r.success, true);
  assert.equal(env.sheetRows[1][HEADERS.indexOf('title_pl')], '');
});

test('add: schema mismatch is reported instead of writing misaligned data', () => {
  const env = makeEnv({ headers: ['id', 'category', 'available', 'title_ru'] });
  const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields()));
  assert.equal(r.error, 'sheet_schema_mismatch');
  assert.equal(env.sheetRows.length, 1);
});

test('image: JPEG/PNG accepted, named by vacancy id, shared view-only, URL returned', () => {
  for (const [b64, ext] of [[JPEG, 'jpg'], [PNG, 'png']]) {
    const env = makeEnv();
    const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token, imageData: b64, imageName: 'photo.' + ext }, validFields()));
    assert.equal(r.success, true);
    assert.equal(env.files[0].name, r.id + '.' + ext);
    assert.equal(env.files[0].shared, 'ANYONE_WITH_LINK');
    assert.match(r.imageUrl, /^https:\/\/drive\.google\.com\/thumbnail\?id=/);
  }
});

test('image: non-image content with an image file name is rejected (magic-byte check)', () => {
  const env = makeEnv();
  const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token, imageData: HTMLFILE, imageName: 'evil.png' }, validFields()));
  assert.equal(r.error, 'image_type_not_allowed');
  assert.equal(env.files.length, 0);
  assert.equal(env.sheetRows.length, 1);
});

test('image: files over 5 MB are rejected before decoding', () => {
  const env = makeEnv();
  const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token, imageData: 'A'.repeat(7 * 1024 * 1024 + 100) }, validFields()));
  assert.equal(r.error, 'image_too_large');
});

function seeded() {
  const legacy = HEADERS.map((h) => (h === 'id' ? 'v1' : h === 'category' ? 'magazyn' : h === 'available' ? true : 'old ' + h));
  return makeEnv({ rows: [legacy] });
}

test('update: rewrites the managed columns of the matching row, keeps the id', () => {
  const env = seeded();
  const r = env.call('doPost', Object.assign({ action: 'updateVacancy', sessionToken: env.token, id: 'v1' }, validFields(), { available: 'false' }));
  assert.equal(r.success, true);
  const row = env.sheetRows[1];
  assert.equal(row[0], 'v1');
  assert.equal(row[HEADERS.indexOf('title_ru')], 'Сварщик');
  assert.equal(row[HEADERS.indexOf('available')], false);
});

test('update/delete: unknown id → not_found; malformed id → validation; no write', () => {
  const env = seeded();
  assert.equal(env.call('doPost', Object.assign({ action: 'updateVacancy', sessionToken: env.token, id: 'nope' }, validFields())).error, 'not_found');
  assert.equal(env.call('doPost', { action: 'deleteVacancy', sessionToken: env.token, id: 'nope' }).error, 'not_found');
  assert.equal(env.call('doPost', { action: 'deleteVacancy', sessionToken: env.token, id: 'a b/../c' }).error, 'validation');
  assert.equal(env.sheetRows.length, 2);
});

test('delete: removes the row (authorized) and refuses without a session', () => {
  const env = seeded();
  assert.equal(env.call('doPost', { action: 'deleteVacancy', id: 'v1' }).error, 'unauthorized');
  assert.equal(env.sheetRows.length, 2);
  assert.equal(env.call('doPost', { action: 'deleteVacancy', sessionToken: env.token, id: 'v1' }).success, true);
  assert.equal(env.sheetRows.length, 1);
});

test('unknown action is rejected', () => {
  const env = makeEnv();
  assert.equal(env.call('doPost', { action: 'dropTable', sessionToken: env.token }).error, 'unknown_action');
});

test('doGet: empty sheet → { vacancies: [] }', () => {
  assert.deepEqual(makeEnv().call('doGet'), { vacancies: [] });
});

test('doGet: same response shape as v1 (header-keyed rows, boolean available, imageUrl); skips rows without id', () => {
  const env = seeded();
  env.sheetRows.push(HEADERS.map(() => ''));
  const r = env.call('doGet');
  assert.equal(r.vacancies.length, 1);
  assert.equal(r.vacancies[0].id, 'v1');
  assert.equal(r.vacancies[0].available, true);
  assert.equal(r.vacancies[0].imageUrl, '');
});

test('doGet: image lookup — by vacancy id, then legacy title_ru file name', () => {
  const env = seeded();
  env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token, imageData: JPEG }, validFields()));
  const out = env.call('doGet').vacancies;
  const added = out.find((v) => v.id !== 'v1');
  assert.match(added.imageUrl, /thumbnail\?id=file1/);
});

test('errors are reported generically and logs contain no request data', () => {
  const env = makeEnv();
  env.ctx.SpreadsheetApp.getActiveSpreadsheet = () => { throw new Error('boom'); };
  const r = env.call('doPost', Object.assign({ action: 'addVacancy', sessionToken: env.token }, validFields(), { title_ru: 'PERSONAL-DATA-MARKER' }));
  assert.equal(r.error, 'server_error');
  assert.ok(!env.logs.join('\n').includes('PERSONAL-DATA-MARKER'));
  assert.ok(!env.logs.join('\n').includes(env.token));
});

// ── Public GET: explicit field allowlist ─────────────────────────────────────
const PUBLIC = HEADERS.concat(['imageUrl']).sort();
const PRIVATE_COLS = ['imageId', 'phone', 'internal_notes', 'coordinator_email', 'salary_internal', 'Private Notes', '__proto__', 'constructor', 'toString', 'hasOwnProperty'];

function sheetWithPrivateColumns() {
  const headers = HEADERS.concat(PRIVATE_COLS, ['']);
  const row = headers.map((h, i) => {
    if (h === 'id') return 'v1';
    if (h === 'category') return ' magazyn ';
    if (h === 'available') return 'TRUE';
    if (h === 'imageId') return 'DriveFileId1234567890';
    if (PRIVATE_COLS.includes(h) || h === '') return 'SECRET-' + i;
    return 'pub ' + h;
  });
  return makeEnv({ headers, rows: [row], login: false });
}

test('doGet allowlist: extra private/internal columns are never returned', () => {
  const env = sheetWithPrivateColumns();
  const raw = env.ctx.doGet().body;
  const r = JSON.parse(raw);
  assert.equal(r.vacancies.length, 1);
  const v = r.vacancies[0];
  assert.deepEqual(Object.keys(v).sort(), PUBLIC, 'exactly the 28 public fields');
  assert.deepEqual(Object.keys(v).sort(), [...env.ctx.PUBLIC_FIELDS].sort(), 'output matches the PUBLIC_FIELDS contract in Code.gs');
  assert.ok(!raw.includes('SECRET-'), 'a private value leaked: ' + raw);
  for (const k of PRIVATE_COLS) assert.ok(!Object.prototype.hasOwnProperty.call(v, k), 'private key returned: ' + k);
  assert.equal(Object.getPrototypeOf(v), Object.prototype, 'a "__proto__" column cannot change the object prototype');
});

test('doGet allowlist: imageId is used on the server for imageUrl but not exposed', () => {
  const v = JSON.parse(sheetWithPrivateColumns().ctx.doGet().body).vacancies[0];
  assert.equal(v.imageUrl, 'https://drive.google.com/thumbnail?id=DriveFileId1234567890&sz=w800');
  assert.ok(!('imageId' in v));
});

test('doGet allowlist: fixed types — strings for text, boolean available, trimmed category, "" for empty cells', () => {
  const row = HEADERS.map((h) => (h === 'id' ? 42 : h === 'available' ? true : h === 'category' ? ' budowa ' : h === 'salary_ru' ? 30 : h === 'b3_en' ? null : 'x'));
  const v = makeEnv({ rows: [row], login: false }).call('doGet').vacancies[0];
  assert.equal(v.id, '42');
  assert.equal(v.available, true);
  assert.equal(v.category, 'budowa');
  assert.equal(v.salary_ru, '30');
  assert.equal(v.b3_en, '');
  for (const k of PUBLIC) if (k !== 'available') assert.equal(typeof v[k], 'string', k);
});

test('doGet allowlist: a sheet missing optional columns still returns every public field (as "")', () => {
  const headers = ['id', 'category', 'available', 'title_ru', 'secret_col'];
  const v = makeEnv({ headers, rows: [['v9', 'inne', false, 'Только RU', 'SECRET']], login: false }).call('doGet').vacancies[0];
  assert.deepEqual(Object.keys(v).sort(), PUBLIC);
  assert.equal(v.title_ru, 'Только RU');
  assert.equal(v.title_pl, '');
  assert.ok(!JSON.stringify(v).includes('SECRET'));
});

test('doGet allowlist: every field the public page and the coordinator panel read is returned', () => {
  const jswak = fs.readFileSync(path.join(__dirname, '..', 'js', 'jswak.js'), 'utf8');
  const coord = fs.readFileSync(path.join(__dirname, '..', 'js', 'coordinator.js'), 'utf8');
  // wakaty.html: normaliseRow() reads id/category/available/imageUrl and TEXT_FIELDS × _ru/_pl/_en.
  const norm = jswak.slice(jswak.indexOf('function normaliseRow'), jswak.indexOf('function findVacancy'));
  const textFields = JSON.parse(jswak.match(/var TEXT_FIELDS\s*=\s*(\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const langs = ['ru', 'pl', 'en'].filter((l) => norm.includes("'_" + l + "'"));
  assert.deepEqual(langs, ['ru', 'pl', 'en']);
  const needed = new Set([...norm.matchAll(/\bv\.([A-Za-z_][\w]*)/g)].map((m) => m[1]));
  textFields.forEach((f) => langs.forEach((l) => needed.add(f + '_' + l)));
  // coordinator.html: picker + edit form read v.<field>.
  [...coord.matchAll(/\bv\.([a-z][a-z0-9_]*)\b/g)].map((m) => m[1]).filter((k) => !['length', 'trim'].includes(k)).forEach((k) => needed.add(k));

  const out = JSON.parse(sheetWithPrivateColumns().ctx.doGet().body).vacancies[0];
  const missing = [...needed].filter((k) => !(k in out));
  assert.deepEqual(missing, [], 'fields read by the frontends but not returned');
  assert.ok(needed.size >= 28, 'parsed ' + needed.size + ' fields');
});
