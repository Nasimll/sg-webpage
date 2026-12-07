// Helpers for the public forms (contact form, application form)
// Only report success when the backend confirms it
(function () {
  'use strict';

  // Read the Apps Script response
  //  - JSON: error marker = failure, otherwise success
  //  - Text/HTML: looks like an error page (contains "Error") = failure, otherwise success
  //    Empty/unknown body only counts as success with a 2xx status
  function interpretResponse(status, text) {
    if (status < 200 || status >= 300) return { ok: false, error: 'http_' + status };
    var body = String(text || '').trim();
    var data = null;
    try { data = JSON.parse(body); } catch (e) { data = null; }
    if (data && typeof data === 'object') {
      var failed = data.error || data.success === false ||
                   /^(error|fail|failed)$/i.test(String(data.result || data.status || ''));
      return failed ? { ok: false, error: 'server_rejected' } : { ok: true };
    }
    if (/\b(error|exception|unauthori[sz]ed|forbidden)\b/i.test(body)) return { ok: false, error: 'server_rejected' };
    return { ok: true };
  }

  function postForm(url, formData) {
    if (!url) return Promise.resolve({ ok: false, error: 'not_configured' });
    var controller = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 30000) : null;
    // FormData = simple CORS request, Apps Script redirects and the browser can read it
    // so no `no-cors` needed
    return fetch(url, { method: 'POST', body: formData, signal: controller ? controller.signal : undefined })
      .then(function (res) {
        return res.text().then(function (text) { return interpretResponse(res.status, text); });
      })
      .catch(function () { return { ok: false, error: 'network' }; })
      .then(function (result) { if (timer) clearTimeout(timer); return result; });
  }

  // 7–15 digits, optional +, spaces/dashes/brackets ok
  function isValidPhone(value) {
    var v = String(value || '').trim();
    if (!/^\+?[0-9\s()\-]+$/.test(v)) return false;
    var digits = v.replace(/\D/g, '').length;
    return digits >= 7 && digits <= 15;
  }

  window.sgForms = { interpretResponse: interpretResponse, postForm: postForm, isValidPhone: isValidPhone };
})();
