// Contact form on index.html → SG_CONFIG.contactFormUrl → "SG Websheet" / Sheet1
// Success only when the backend confirms it (js/forms.js)
document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var form   = document.getElementById('contactform');
  var status = document.getElementById('contactStatus');
  if (!form || !window.sgForms) return;

  var phone  = form.querySelector('[name="phone"]');
  var button = form.querySelector('button[type="submit"]');

  function msg(id) { var el = document.getElementById(id); return el ? el.textContent : ''; }

  function showStatus(text, kind) {
    if (!status) return;
    status.textContent = text;
    status.className = 'form-status' + (kind ? ' form-status--' + kind : '');
    status.hidden = !text;
  }

  // Phone: `pattern` + digit count check, translated message
  if (phone) {
    phone.addEventListener('input', function () {
      phone.setCustomValidity(!phone.value || window.sgForms.isValidPhone(phone.value) ? '' : msg('contactMsgPhone'));
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (phone) phone.setCustomValidity(window.sgForms.isValidPhone(phone.value) ? '' : msg('contactMsgPhone'));
    if (!form.reportValidity()) return;

    var data = new FormData(form);
    // Field is `subject`, older backend read `service`. Send both so either works
    data.set('service', data.get('subject') || '');

    button.disabled = true;
    showStatus(msg('contactMsgSending'), 'pending');

    window.sgForms.postForm((window.SG_CONFIG || {}).contactFormUrl, data).then(function (result) {
      button.disabled = false;
      if (result.ok) {
        form.reset();
        showStatus(msg('contactMsgSuccess'), 'success');
      } else {
        // Keep what the visitor typed so they can retry.
        showStatus(msg(result.error === 'network' ? 'contactMsgNetwork' : 'contactMsgError'), 'error');
      }
    });
  });
});
