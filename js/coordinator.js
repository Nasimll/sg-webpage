// Coordinator panel (coordinator.html).
// Sign-in: e-mail code → backend gives a session token (sessionStorage, sent with every request).
// Backend checks token + allowlist on every add/update/delete, hiding this panel is only UI.
// Show success only when the backend replies { success: true }.
(function () {
  'use strict';

  var CFG     = window.SG_CONFIG || {};
  var API_URL = CFG.vacancyApiUrl || '';
  var SESSION_KEY = 'sg_coord_session';

  var MAX_LENGTH  = { title_ru: 120, salary_ru: 80, location_ru: 150, type_ru: 100, b1_ru: 120, b2_ru: 120, b3_ru: 120, desc_ru: 4000 };
  var REQUIRED    = ['title_ru', 'salary_ru', 'location_ru', 'type_ru', 'desc_ru'];
  var CATEGORIES  = ['budowa', 'produkcja', 'magazyn', 'transport', 'inne'];
  var IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  var EMAIL_RE = /^[^\s@,;:<>()\[\]"\\]{1,64}@[A-Za-z0-9.-]{1,185}\.[A-Za-z]{2,24}$/;

  var ERRORS = {
    not_configured:       'Вход для координаторов ещё не настроен на сервере (COORDINATOR_EMAILS). См. appscript/README.md.',
    unauthorized:         'Сессия недействительна или истекла. Войдите снова.',
    session_expired:      'Сессия истекла. Войдите снова.',
    forbidden:            'Доступ для этого e-mail отозван. Обратитесь к администратору.',
    invalid_email:        'Введите корректный e-mail.',
    invalid_code:         'Неверный или просроченный код. После 5 ошибок код аннулируется — запросите новый.',
    rate_limited:         'Слишком много попыток. Подождите 15 минут и попробуйте снова.',
    too_many_attempts:    'Слишком много неверных кодов для этого e-mail. Вход заблокирован на 24 часа — обратитесь к администратору, если нужно раньше.',
    busy:                 'Сервер занят. Попробуйте ещё раз через несколько секунд.',
    validation:           'Проверьте заполнение полей.',
    not_found:            'Вакансия не найдена — возможно, она уже удалена. Список обновлён.',
    sheet_schema_mismatch:'Структура таблицы Vacancies не совпадает с ожидаемой. Обратитесь к администратору.',
    image_too_large:      'Фото слишком большое (максимум 5 МБ).',
    image_invalid:        'Файл фото повреждён или не является изображением.',
    image_type_not_allowed:'Допустимы только фото JPG, PNG или WebP.',
    unknown_action:       'Сервер не поддерживает эту операцию. Возможно, Apps Script ещё не обновлён до версии 3.',
    server_error:         'Ошибка на сервере. Попробуйте позже.',
    network:              'Нет соединения с сервером. Проверьте интернет и попробуйте снова.',
    invalid_response:     'Сервер вернул неожиданный ответ. Возможно, Apps Script ещё не обновлён до версии 3.',
    legacy_backend:       'Сервер отклонил запрос. Вероятно, развёрнута старая версия Apps Script (с паролем) — нужно развернуть appscript/Code.gs v3.',
    unknown:              'Не удалось выполнить операцию.'
  };

  var session   = null;   // { token, email, expiresAt }, copy in sessionStorage
  var expiryTimer = null;
  var imageFile = null;

  function $(id) { return document.getElementById(id); }
  function show(node, on) { if (node) node.hidden = !on; }
  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }
  function errorText(code) { return ERRORS[code] || ERRORS.unknown; }

  // ── Reply and session validation ──
  var TOKEN_RE = /^[0-9a-f]{64}$/;
  var MAX_SESSION_MS = 6 * 3600 * 1000;           // same as backend session
  function isObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function cleanEmail(v, fallback) {
    var s = typeof v === 'string' ? v.trim().toLowerCase() : '';
    return s.length <= 254 && EMAIL_RE.test(s) ? s : fallback;
  }
  // Expiry must be in the future, max one session (+1 min clock skew)
  function cleanExpiry(v, fallback) {
    var n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN;
    var now = Date.now();
    return isFinite(n) && n > now && n <= now + MAX_SESSION_MS + 60000 ? n : fallback;
  }
  // Build session from a verifyCode reply, null if the reply is bad
  function sessionFromReply(data, fallbackEmail) {
    if (!isObject(data) || typeof data.sessionToken !== 'string' || !TOKEN_RE.test(data.sessionToken)) return null;
    return {
      token: data.sessionToken,
      email: cleanEmail(data.email, fallbackEmail),
      // Backend checks the real expiry, this is just for the local timer
      expiresAt: cleanExpiry(data.expiresAt, Date.now() + MAX_SESSION_MS)
    };
  }

  function saveSession(s) {
    session = s;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function loadSession() {
    try {
      var s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (isObject(s) && typeof s.token === 'string' && TOKEN_RE.test(s.token)) {
        var expiresAt = cleanExpiry(s.expiresAt, 0);
        if (expiresAt) return { token: s.token, email: cleanEmail(s.email, ''), expiresAt: expiresAt };
      }
    } catch (e) {}
    clearSession();
    return null;
  }
  function clearSession() {
    session = null;
    if (expiryTimer) { clearTimeout(expiryTimer); expiryTimer = null; }
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  // FormData = simple CORS request (no `no-cors`), so we can read the JSON reply
  function api(action, fields) {
    if (!API_URL) return Promise.resolve({ ok: false, error: 'not_configured' });
    var fd = new FormData();
    fd.append('action', action);
    if (session && session.token) fd.append('sessionToken', session.token);
    Object.keys(fields || {}).forEach(function (k) { fd.append(k, fields[k]); });
    return fetch(API_URL, { method: 'POST', body: fd })
      .then(function (res) {
        if (!res.ok) return { ok: false, error: 'server_error' };
        return res.text().then(function (text) {
          var data;
          try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'invalid_response' }; }
          if (!isObject(data)) return { ok: false, error: 'invalid_response' };
          if (data.success === true) return { ok: true, data: data };
          var code = typeof data.error === 'string' ? data.error : 'unknown';
          if (code === 'Unauthorized') code = 'legacy_backend';   // reply of the old password script
          return { ok: false, error: code, fields: Array.isArray(data.fields) ? data.fields : [] };
        });
      })
      .catch(function () { return { ok: false, error: 'network' }; });
  }

  function handleAuthFailure(result) {
    if (result.error === 'unauthorized' || result.error === 'forbidden' || result.error === 'not_configured' || result.error === 'legacy_backend') {
      signOut(errorText(result.error), false);
      return true;
    }
    return false;
  }

  // ── Sign-in: e-mail → one-time code → session ────────────────────────────────
  function setLoginMessage(text, isInfo) {
    var e = $('pwError');
    if (!e) return;
    e.textContent = text || '';
    e.classList.toggle('is-info', !!isInfo);
  }

  function busy(btn, on, label) {
    btn.disabled = on;
    if (label) btn.textContent = label;
  }

  function showStep(step) {
    show($('emailStep'), step === 'email');
    show($('codeStep'), step === 'code');
    var focus = step === 'email' ? $('loginEmail') : $('loginCode');
    if (focus) focus.focus();
  }

  function onRequestCode(e) {
    e.preventDefault();
    var input = $('loginEmail'), btn = $('requestCodeBtn');
    var email = String(input.value || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) {
      input.setAttribute('aria-invalid', 'true');
      setLoginMessage(ERRORS.invalid_email);
      input.focus();
      return;
    }
    input.removeAttribute('aria-invalid');
    setLoginMessage('');
    busy(btn, true, 'Отправка...');
    api('requestCode', { email: email }).then(function (result) {
      busy(btn, false, 'Получить код');
      if (!result.ok) {
        setLoginMessage(result.error === 'validation' ? ERRORS.invalid_email : errorText(result.error));
        return;
      }
      $('loginCode').value = '';
      showStep('code');
    });
  }

  function onVerifyCode(e) {
    e.preventDefault();
    var input = $('loginCode'), btn = $('verifyCodeBtn');
    var email = String($('loginEmail').value || '').trim().toLowerCase();
    var code = String(input.value || '').replace(/\s+/g, '');
    if (!/^[0-9]{6}$/.test(code)) {
      input.setAttribute('aria-invalid', 'true');
      setLoginMessage('Код состоит из 6 цифр.');
      input.focus();
      return;
    }
    input.removeAttribute('aria-invalid');
    setLoginMessage('');
    busy(btn, true, 'Проверка...');
    api('verifyCode', { email: email, code: code }).then(function (result) {
      busy(btn, false, 'Войти');
      input.value = '';
      var s = result.ok ? sessionFromReply(result.data, email) : null;
      if (!s) {
        // "success" without a token = bad reply, stay signed out
        setLoginMessage(errorText(result.ok ? 'invalid_response' : result.error));
        if (result.error === 'legacy_backend' || result.error === 'not_configured') showStep('email');
        else input.focus();
        return;
      }
      saveSession(s);
      enterPanel();
    });
  }

  function enterPanel() {
    setLoginMessage('');
    $('coAccountEmail').textContent = session.email || '';
    show($('pwOverlay'), false);
    show($('mainContent'), true);
    if (expiryTimer) clearTimeout(expiryTimer);
    var ms = Math.min(session.expiresAt - Date.now(), 2147483000);
    expiryTimer = setTimeout(function () { signOut(ERRORS.session_expired, false); }, Math.max(0, ms));
    loadVacanciesForEdit();
  }

  // Restore session after reload, backend checks it again
  function resumeSession() {
    var s = loadSession();
    if (!s) { showStep('email'); return; }
    session = s;
    setLoginMessage('Проверка сессии...', true);
    api('whoami').then(function (result) {
      if (result.ok) {
        // whoami ok: take email/expiry from the reply only if they look valid
        session.email = cleanEmail(result.data.email, session.email);
        session.expiresAt = cleanExpiry(result.data.expiresAt, session.expiresAt);
        saveSession(session);
        enterPanel();
        return;
      }
      if (handleAuthFailure(result)) return;
      clearSession();                         // Network/server error: sign in again
      showStep('email');
      setLoginMessage(errorText(result.error));
    });
  }

  // tellServer: also end the session on the backend (normal sign-out)
  // After an auth failure there is nothing to end
  function signOut(message, tellServer) {
    if (tellServer && session) api('logout');
    clearSession();
    show($('mainContent'), false);
    show($('pwOverlay'), true);
    showStep('email');
    setLoginMessage(message || '');
  }

  function signOutEverywhere() {
    var btn = $('signOutAllBtn');
    btn.disabled = true;
    $('coAccountMsg').textContent = '';
    api('logoutAll').then(function (result) {
      btn.disabled = false;
      if (result.ok) { signOut('Вы вышли на всех устройствах.', false); return; }
      if (handleAuthFailure(result)) return;
      $('coAccountMsg').textContent = errorText(result.error);
    });
  }

  function switchTab(tab) {
    show($('addTab'), tab === 'add');
    show($('editTab'), tab === 'edit');
    document.querySelectorAll('.co-tab').forEach(function (btn, i) {
      var on = (tab === 'add' ? 0 : 1) === i;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function collect(getValue) {
    var values = {}, bad = [];
    Object.keys(MAX_LENGTH).forEach(function (k) {
      var v = String(getValue(k) || '').trim();
      if ((REQUIRED.indexOf(k) !== -1 && !v) || v.length > MAX_LENGTH[k]) bad.push(k);
      values[k] = v;
    });
    var category = String(getValue('category') || '');
    if (CATEGORIES.indexOf(category) === -1) bad.push('category');
    values.category = category;
    return { values: values, bad: bad };
  }

  function markInvalid(form, names, prefix) {
    form.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); });
    (names || []).forEach(function (name) {
      var node = $(prefix + name);
      if (node) node.setAttribute('aria-invalid', 'true');
    });
    var first = names && names.length ? $(prefix + names[0]) : null;
    if (first) first.focus();
  }

  function showError(box, text) { if (box) { box.textContent = text || ''; show(box, !!text); } }

  function openPicker() { $('imageInput').click(); }

  function onImageChosen(e) {
    var file = e.target.files[0];
    if (!file) return;
    if (IMAGE_TYPES.indexOf(file.type) === -1) { imageFile = null; e.target.value = ''; showError($('addError'), ERRORS.image_type_not_allowed); return; }
    if (file.size > MAX_IMAGE_BYTES) { imageFile = null; e.target.value = ''; showError($('addError'), ERRORS.image_too_large); return; }
    showError($('addError'), '');
    imageFile = file;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var preview = $('imagePreview');
      preview.src = ev.target.result;
      show(preview, true);
      show($('imagePlaceholder'), false);
      show($('changeImgBtn'), true);
    };
    reader.readAsDataURL(file);
  }

  function readImageBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (ev) { resolve(String(ev.target.result).split(',')[1] || ''); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function onAddSubmit(e) {
    e.preventDefault();
    var form = $('vacancyForm'), btn = $('submitBtn'), box = $('addError');
    var input = collect(function (k) { return form.elements[k] ? form.elements[k].value : ''; });
    if (input.bad.length) {
      markInvalid(form, input.bad, 'add_');
      showError(box, ERRORS.validation);
      return;
    }
    markInvalid(form, [], 'add_');
    showError(box, '');
    btn.disabled = true;
    btn.textContent = '⏳ Перевод и сохранение...';

    var fields = input.values;
    fields.available = form.elements.available_cb.checked ? 'true' : 'false';
    var withImage = imageFile
      ? readImageBase64(imageFile).then(function (b64) { fields.imageData = b64; fields.imageName = imageFile.name; })
      : Promise.resolve();

    withImage
      .then(function () { return api('addVacancy', fields); }, function () { return { ok: false, error: 'image_invalid' }; })
      .then(function (result) {
        btn.disabled = false;
        btn.textContent = 'Добавить вакансию';
        if (result.ok) {
          show(form, false);
          show($('successMsg'), true);
          loadVacanciesForEdit();
          return;
        }
        if (handleAuthFailure(result)) return;
        if (result.error === 'validation') markInvalid(form, result.fields, 'add_');
        showError(box, errorText(result.error));
      });
  }

  function resetForm() {
    var form = $('vacancyForm');
    form.reset();
    markInvalid(form, [], 'add_');
    showError($('addError'), '');
    show(form, true);
    show($('successMsg'), false);
    show($('imagePreview'), false);
    show($('imagePlaceholder'), true);
    show($('changeImgBtn'), false);
    $('imagePreview').removeAttribute('src');
    $('imageInput').value = '';
    $('submitBtn').disabled = false;
    $('submitBtn').textContent = 'Добавить вакансию';
    imageFile = null;
  }

  // ── EDIT: load vacancies into picker ─────────────────────────────────────────
  function pickerMessage(text, withRetry) {
    var picker = $('vacancyPicker');
    picker.textContent = '';
    picker.appendChild(el('p', 'co-picker-loading', text));
    if (withRetry) {
      var b = el('button', 'co-retry', 'Повторить');
      b.type = 'button';
      b.addEventListener('click', loadVacanciesForEdit);
      picker.appendChild(b);
    }
  }

  function loadVacanciesForEdit() {
    pickerMessage('Загрузка вакансий...');
    if (!API_URL) { pickerMessage(ERRORS.not_configured, false); return; }
    fetch(API_URL)
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.text(); })
      .then(function (text) {
        var data = JSON.parse(text);
        if (!data || data.error || !Array.isArray(data.vacancies)) throw new Error('bad');
        renderPicker(data.vacancies);
      })
      .catch(function () {
        // A failed request is not an empty list.
        pickerMessage('Не удалось загрузить вакансии. Проверьте соединение и попробуйте снова.', true);
      });
  }

  function renderPicker(vacancies) {
    var picker = $('vacancyPicker');
    var rows = vacancies.filter(function (v) { return v && v.id; });
    if (!rows.length) { pickerMessage('Вакансий пока нет.'); return; }
    picker.textContent = '';
    rows.forEach(function (v) {
      var available = v.available === true;
      var card = el('div', 'co-pick-card' + (available ? '' : ' co-pick-card--off'));
      card.setAttribute('role', 'button');
      card.tabIndex = 0;
      var info = el('div', 'co-pick-info');
      info.appendChild(el('span', 'co-pick-status ' + (available ? 'on' : 'off'), available ? '● Активна' : '● Недоступна'));
      info.appendChild(el('p', 'co-pick-title', String(v.title_ru || '')));
      info.appendChild(el('p', 'co-pick-meta', [v.salary_ru, v.location_ru].filter(Boolean).map(String).join(' · ')));
      card.appendChild(info);
      card.appendChild(el('span', 'co-pick-arrow', '›'));
      function choose() {
        picker.querySelectorAll('.co-pick-card').forEach(function (c) { c.classList.remove('selected'); });
        card.classList.add('selected');
        prefillEditForm(v);
      }
      card.addEventListener('click', choose);
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
      picker.appendChild(card);
    });
  }

  function prefillEditForm(v) {
    var s = function (x) { return x == null ? '' : String(x); };
    $('editVacancyId').value    = s(v.id);
    $('edit_title_ru').value    = s(v.title_ru);
    $('edit_category').value    = CATEGORIES.indexOf(s(v.category)) !== -1 ? s(v.category) : '';
    $('edit_available').checked = v.available === true;
    $('edit_salary_ru').value   = s(v.salary_ru);
    $('edit_location_ru').value = s(v.location_ru);
    $('edit_type_ru').value     = s(v.type_ru);
    $('edit_b1_ru').value       = s(v.b1_ru);
    $('edit_b2_ru').value       = s(v.b2_ru);
    $('edit_b3_ru').value       = s(v.b3_ru);
    $('edit_desc_ru').value     = s(v.desc_ru);

    markInvalid($('editForm'), [], 'edit_');
    showError($('editError'), '');
    show($('editForm'), true);
    show($('editSuccessMsg'), false);
    show($('deleteSuccessMsg'), false);
    $('editSubmitBtn').disabled = false;
    $('editSubmitBtn').textContent = 'Сохранить изменения';
    $('deleteBtn').disabled = false;
    $('deleteBtn').textContent = '🗑️ Удалить';
    $('editForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function onEditSubmit(e) {
    e.preventDefault();
    var form = $('editForm'), btn = $('editSubmitBtn'), box = $('editError');
    var input = collect(function (k) { var n = $('edit_' + k); return n ? n.value : ''; });
    if (input.bad.length) {
      markInvalid(form, input.bad, 'edit_');
      showError(box, ERRORS.validation);
      return;
    }
    markInvalid(form, [], 'edit_');
    showError(box, '');
    btn.disabled = true;
    btn.textContent = '⏳ Сохранение...';

    var fields = input.values;
    fields.id = $('editVacancyId').value;
    fields.available = $('edit_available').checked ? 'true' : 'false';

    api('updateVacancy', fields).then(function (result) {
      btn.disabled = false;
      btn.textContent = 'Сохранить изменения';
      if (result.ok) {
        show(form, false);
        show($('editSuccessMsg'), true);
        loadVacanciesForEdit();
        return;
      }
      if (handleAuthFailure(result)) return;
      if (result.error === 'validation') markInvalid(form, result.fields, 'edit_');
      if (result.error === 'not_found') loadVacanciesForEdit();
      showError(box, errorText(result.error));
    });
  }

  function resetEdit() {
    show($('editForm'), false);
    show($('editSuccessMsg'), false);
    show($('deleteSuccessMsg'), false);
    showError($('editError'), '');
    document.querySelectorAll('.co-pick-card').forEach(function (c) { c.classList.remove('selected'); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function deleteVacancy() {
    var id    = $('editVacancyId').value;
    var title = $('edit_title_ru').value;
    if (!id) return;
    if (!window.confirm('Удалить "' + title + '"?\n\nЭто действие необратимо — вакансия будет полностью удалена из базы данных.')) return;

    var btn = $('deleteBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Удаление...';
    api('deleteVacancy', { id: id }).then(function (result) {
      btn.disabled = false;
      btn.textContent = '🗑️ Удалить';
      if (result.ok) {
        show($('editForm'), false);
        show($('editSuccessMsg'), false);
        show($('deleteSuccessMsg'), true);
        loadVacanciesForEdit();
        return;
      }
      if (handleAuthFailure(result)) return;
      if (result.error === 'not_found') loadVacanciesForEdit();
      showError($('editError'), errorText(result.error));
    });
  }

  // Functions used by onclick attributes in coordinator.html
  window.switchTab     = switchTab;
  window.resetForm     = resetForm;
  window.resetEdit     = resetEdit;
  window.deleteVacancy = deleteVacancy;

  document.addEventListener('DOMContentLoaded', function () {
    $('imageInput').addEventListener('change', onImageChosen);
    $('imagePlaceholder').addEventListener('click', openPicker);
    $('imagePlaceholder').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); } });
    $('changeImgBtn').addEventListener('click', openPicker);
    $('vacancyForm').addEventListener('submit', onAddSubmit);
    $('editForm').addEventListener('submit', onEditSubmit);
    $('emailStep').addEventListener('submit', onRequestCode);
    $('codeStep').addEventListener('submit', onVerifyCode);
    $('changeEmailBtn').addEventListener('click', function () { setLoginMessage(''); showStep('email'); });
    $('signOutBtn').addEventListener('click', function () { signOut('', true); });
    $('signOutAllBtn').addEventListener('click', signOutEverywhere);
    resumeSession();
  });
})();
