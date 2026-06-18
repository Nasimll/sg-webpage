var SHEET_API_URL = 'https://script.google.com/macros/s/AKfycbxAP2ESxaohZvYK8yEXPuch_yRdLzOFNFuFZgWApBhWy_PAuSZ4DAtUJUB_ZbtlCain/exec';
var PASSWORD      = 'sadykov2024';

// ── Password ──────────────────────────────────────────────────────────────────
function checkPassword() {
  var input = document.getElementById('pwInput').value;
  if (input === PASSWORD) {
    document.getElementById('pwOverlay').style.display  = 'none';
    document.getElementById('mainContent').style.display = 'block';
    loadVacanciesForEdit();
  } else {
    document.getElementById('pwError').textContent = 'Неверный пароль';
    document.getElementById('pwInput').value = '';
  }
}

document.getElementById('pwInput').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') checkPassword();
});

// ── Tab switcher ──────────────────────────────────────────────────────────────
function switchTab(tab) {
  document.getElementById('addTab').style.display  = tab === 'add'  ? 'block' : 'none';
  document.getElementById('editTab').style.display = tab === 'edit' ? 'block' : 'none';
  document.querySelectorAll('.co-tab').forEach(function(btn) { btn.classList.remove('is-active'); });
  document.querySelectorAll('.co-tab')[tab === 'add' ? 0 : 1].classList.add('is-active');
}

// ── Image preview (add form) ──────────────────────────────────────────────────
var imageFile = null;

document.getElementById('imageInput').addEventListener('change', function(e) {
  var file = e.target.files[0];
  if (!file) return;
  imageFile = file;
  var reader = new FileReader();
  reader.onload = function(ev) {
    var preview = document.getElementById('imagePreview');
    preview.src = ev.target.result;
    preview.style.display = 'block';
    document.getElementById('imagePlaceholder').style.display = 'none';
    document.getElementById('changeImgBtn').style.display = 'inline-block';
  };
  reader.readAsDataURL(file);
});

// ── ADD form submit ───────────────────────────────────────────────────────────
document.getElementById('vacancyForm').addEventListener('submit', function(e) {
  e.preventDefault();
  var btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.textContent = '⏳ Перевод и сохранение...';

  var formData = new FormData(this);
  formData.append('action',    'addVacancy');
  formData.append('password',  PASSWORD);
  formData.append('available', this.querySelector('[name="available_cb"]').checked ? 'true' : 'false');

  if (imageFile) {
    var reader = new FileReader();
    reader.onload = function(ev) {
      formData.append('imageData', ev.target.result.split(',')[1]);
      formData.append('imageName', imageFile.name);
      sendForm(formData, btn, 'successMsg');
    };
    reader.readAsDataURL(imageFile);
  } else {
    sendForm(formData, btn, 'successMsg');
  }
});

function sendForm(formData, btn, successId) {
  fetch(SHEET_API_URL, { method: 'POST', body: formData, mode: 'no-cors' })
    .then(function() {
      document.getElementById('vacancyForm').style.display = 'none';
      document.getElementById(successId).style.display = 'block';
    })
    .catch(function() {
      alert('Ошибка сети. Проверьте соединение и попробуйте снова.');
      btn.disabled = false;
      btn.textContent = 'Добавить вакансию';
    });
}

function resetForm() {
  document.getElementById('vacancyForm').reset();
  document.getElementById('vacancyForm').style.display = 'block';
  document.getElementById('successMsg').style.display  = 'none';
  document.getElementById('imagePreview').style.display    = 'none';
  document.getElementById('imagePlaceholder').style.display = 'block';
  document.getElementById('changeImgBtn').style.display    = 'none';
  document.getElementById('submitBtn').disabled    = false;
  document.getElementById('submitBtn').textContent = 'Добавить вакансию';
  imageFile = null;
}

// ── EDIT: load vacancies into picker ─────────────────────────────────────────
function loadVacanciesForEdit() {
  var picker = document.getElementById('vacancyPicker');
  picker.innerHTML = '<p class="co-picker-loading">Загрузка вакансий...</p>';

  fetch(SHEET_API_URL)
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (!data.vacancies || data.vacancies.length === 0) {
        picker.innerHTML = '<p class="co-picker-empty">Вакансий пока нет.</p>';
        return;
      }
      picker.innerHTML = '';
      data.vacancies.forEach(function(v) {
        var card = document.createElement('div');
        card.className = 'co-pick-card' + (v.available ? '' : ' co-pick-card--off');
        card.innerHTML =
          '<div class="co-pick-info">' +
            '<span class="co-pick-status ' + (v.available ? 'on' : 'off') + '">' + (v.available ? '● Активна' : '● Недоступна') + '</span>' +
            '<p class="co-pick-title">' + (v.title_ru || '') + '</p>' +
            '<p class="co-pick-meta">' + (v.salary_ru || '') + ' · ' + (v.location_ru || '') + '</p>' +
          '</div>' +
          '<span class="co-pick-arrow">›</span>';

        card.addEventListener('click', function() {
          document.querySelectorAll('.co-pick-card').forEach(function(c) { c.classList.remove('selected'); });
          card.classList.add('selected');
          prefillEditForm(v);
        });
        picker.appendChild(card);
      });
    })
    .catch(function() {
      picker.innerHTML = '<p class="co-picker-loading">Не удалось загрузить вакансии.</p>';
    });
}

function prefillEditForm(v) {
  document.getElementById('editVacancyId').value  = v.id;
  document.getElementById('edit_title_ru').value   = v.title_ru    || '';
  document.getElementById('edit_category').value   = v.category    || '';
  document.getElementById('edit_available').checked = v.available === true;
  document.getElementById('edit_salary_ru').value  = v.salary_ru   || '';
  document.getElementById('edit_location_ru').value = v.location_ru || '';
  document.getElementById('edit_type_ru').value    = v.type_ru     || '';
  document.getElementById('edit_b1_ru').value      = v.b1_ru       || '';
  document.getElementById('edit_b2_ru').value      = v.b2_ru       || '';
  document.getElementById('edit_b3_ru').value      = v.b3_ru       || '';
  document.getElementById('edit_desc_ru').value    = v.desc_ru     || '';

  document.getElementById('editForm').style.display       = 'block';
  document.getElementById('editSuccessMsg').style.display  = 'none';
  document.getElementById('editSubmitBtn').disabled        = false;
  document.getElementById('editSubmitBtn').textContent     = 'Сохранить изменения';

  // Scroll to form
  document.getElementById('editForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── EDIT form submit ──────────────────────────────────────────────────────────
document.getElementById('editForm').addEventListener('submit', function(e) {
  e.preventDefault();
  var btn = document.getElementById('editSubmitBtn');
  btn.disabled = true;
  btn.textContent = '⏳ Сохранение...';

  var formData = new FormData();
  formData.append('action',       'updateVacancy');
  formData.append('password',     PASSWORD);
  formData.append('id',           document.getElementById('editVacancyId').value);
  formData.append('category',     document.getElementById('edit_category').value);
  formData.append('available',    document.getElementById('edit_available').checked ? 'true' : 'false');
  formData.append('title_ru',     document.getElementById('edit_title_ru').value);
  formData.append('salary_ru',    document.getElementById('edit_salary_ru').value);
  formData.append('location_ru',  document.getElementById('edit_location_ru').value);
  formData.append('type_ru',      document.getElementById('edit_type_ru').value);
  formData.append('b1_ru',        document.getElementById('edit_b1_ru').value);
  formData.append('b2_ru',        document.getElementById('edit_b2_ru').value);
  formData.append('b3_ru',        document.getElementById('edit_b3_ru').value);
  formData.append('desc_ru',      document.getElementById('edit_desc_ru').value);

  fetch(SHEET_API_URL, { method: 'POST', body: formData, mode: 'no-cors' })
    .then(function() {
      document.getElementById('editForm').style.display       = 'none';
      document.getElementById('editSuccessMsg').style.display  = 'block';
      loadVacanciesForEdit(); // refresh picker
    })
    .catch(function() {
      alert('Ошибка сети. Попробуйте снова.');
      btn.disabled = false;
      btn.textContent = 'Сохранить изменения';
    });
});

function resetEdit() {
  document.getElementById('editForm').style.display          = 'none';
  document.getElementById('editSuccessMsg').style.display    = 'none';
  document.getElementById('deleteSuccessMsg').style.display  = 'none';
  document.querySelectorAll('.co-pick-card').forEach(function(c) { c.classList.remove('selected'); });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── DELETE vacancy ────────────────────────────────────────────────────────────
function deleteVacancy() {
  var id    = document.getElementById('editVacancyId').value;
  var title = document.getElementById('edit_title_ru').value;

  if (!confirm('Удалить "' + title + '"?\n\nЭто действие необратимо — вакансия будет полностью удалена из базы данных.')) return;

  var btn = document.getElementById('deleteBtn');
  btn.disabled    = true;
  btn.textContent = '⏳ Удаление...';

  var formData = new FormData();
  formData.append('action',   'deleteVacancy');
  formData.append('password', PASSWORD);
  formData.append('id',       id);

  fetch(SHEET_API_URL, { method: 'POST', body: formData, mode: 'no-cors' })
    .then(function() {
      document.getElementById('editForm').style.display          = 'none';
      document.getElementById('editSuccessMsg').style.display    = 'none';
      document.getElementById('deleteSuccessMsg').style.display  = 'block';
      loadVacanciesForEdit();
    })
    .catch(function() {
      alert('Ошибка сети. Попробуйте снова.');
      btn.disabled    = false;
      btn.textContent = '🗑️ Удалить';
    });
}
