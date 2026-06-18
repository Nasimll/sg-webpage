<<<<<<< HEAD
// Google Apps Script — Sadykov Group vacancy API
// Deploy as Web App: Execute as "Me", Who has access "Anyone"
// Sheet name: "Vacancies"
// Drive folder name: "sg-vacancy-images" (images named by title_ru, any extension)

var SHEET_NAME   = 'Vacancies';
var FOLDER_NAME  = 'sg-vacancy-images';

=======
var SHEET_NAME  = 'Vacancies';
var FOLDER_NAME = 'sg-vacancy-images';
var PASSWORD    = 'sadykov2024';

// ── GET: returns all vacancies for wakaty.html ──────────────────────────────
>>>>>>> a2f1544 (Add delete vacancy feature to coordinator panel)
function doGet(e) {
  try {
    var sheet   = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    var data    = sheet.getDataRange().getValues();
    var headers = data[0].map(function(h) { return h.toString().trim(); });
    var imageMap = buildImageMap();

    var vacancies = [];
    for (var i = 1; i < data.length; i++) {
      var row = {};
      headers.forEach(function(h, j) { row[h] = data[i][j]; });
      if (!row['id']) continue;
<<<<<<< HEAD

      row['available'] = (row['available'] === true || String(row['available']).toUpperCase() === 'TRUE');
      row['imageUrl']  = imageMap[String(row['title_ru'] || '').trim()] || '';

      vacancies.push(row);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ vacancies: vacancies }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Build a map of filename-without-extension → thumbnail URL
=======
      row['available'] = (row['available'] === true || String(row['available']).toUpperCase() === 'TRUE');
      row['imageUrl']  = imageMap[String(row['title_ru'] || '').trim()] || '';
      vacancies.push(row);
    }

    return respond({ vacancies: vacancies });

  } catch (err) {
    return respond({ error: err.message });
  }
}

// ── POST: adds a vacancy (translates RU → PL + EN, saves to sheet + Drive) ──
function doPost(e) {
  try {
    var p = e.parameter;

    if (p.password !== PASSWORD)       return respond({ error: 'Unauthorized' });
    if (p.action === 'updateVacancy')  return updateVacancy(p);
    if (p.action === 'deleteVacancy')  return deleteVacancy(p);
    if (p.action !== 'addVacancy')     return respond({ error: 'Unknown action' });

    // Fields to translate
    var textFields = ['title', 'salary', 'location', 'type', 'b1', 'b2', 'b3', 'desc'];
    var row = {};

    textFields.forEach(function(f) {
      var ru = p[f + '_ru'] || '';
      row[f + '_ru'] = ru;
      row[f + '_pl'] = ru ? LanguageApp.translate(ru, 'ru', 'pl') : '';
      row[f + '_en'] = ru ? LanguageApp.translate(ru, 'ru', 'en') : '';
    });

    // Upload image to Drive and get URL
    var imageUrl = '';
    if (p.imageData && p.imageName) {
      imageUrl = saveImageToDrive(p.imageData, p.imageName, p.title_ru);
    }

    // Generate a simple ID based on sheet row count
    var sheet   = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    var nextId  = 'v' + sheet.getLastRow(); // row 1 = headers, row 2 = v1, etc.

    var available = (p.available === 'true' || p.available === 'on' || p.available === true || String(p.available).toUpperCase() === 'TRUE');

    sheet.appendRow([
      nextId, p.category, available,
      row.title_ru,    row.title_pl,    row.title_en,
      row.salary_ru,   row.salary_pl,   row.salary_en,
      row.location_ru, row.location_pl, row.location_en,
      row.type_ru,     row.type_pl,     row.type_en,
      row.b1_ru,       row.b1_pl,       row.b1_en,
      row.b2_ru,       row.b2_pl,       row.b2_en,
      row.b3_ru,       row.b3_pl,       row.b3_en,
      row.desc_ru,     row.desc_pl,     row.desc_en
    ]);

    return respond({ success: true, id: nextId, imageUrl: imageUrl });

  } catch (err) {
    return respond({ error: err.message });
  }
}

// ── UPDATE: edits an existing vacancy row ────────────────────────────────────
function updateVacancy(p) {
  var sheet   = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  var data    = sheet.getDataRange().getValues();
  var headers = data[0].map(function(h) { return h.toString().trim(); });

  // Find the row by id
  var targetRow = -1;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][headers.indexOf('id')]) === String(p.id)) {
      targetRow = i + 1; // sheet rows are 1-indexed
      break;
    }
  }
  if (targetRow === -1) return respond({ error: 'Vacancy not found: ' + p.id });

  // Translate fields
  var textFields = ['title', 'salary', 'location', 'type', 'b1', 'b2', 'b3', 'desc'];
  var row = {};
  textFields.forEach(function(f) {
    var ru = p[f + '_ru'] || '';
    row[f + '_ru'] = ru;
    row[f + '_pl'] = ru ? LanguageApp.translate(ru, 'ru', 'pl') : '';
    row[f + '_en'] = ru ? LanguageApp.translate(ru, 'ru', 'en') : '';
  });

  var available = (p.available === 'true' || p.available === 'on' || p.available === true || String(p.available).toUpperCase() === 'TRUE');

  var values = [
    p.id, p.category, available,
    row.title_ru,    row.title_pl,    row.title_en,
    row.salary_ru,   row.salary_pl,   row.salary_en,
    row.location_ru, row.location_pl, row.location_en,
    row.type_ru,     row.type_pl,     row.type_en,
    row.b1_ru,       row.b1_pl,       row.b1_en,
    row.b2_ru,       row.b2_pl,       row.b2_en,
    row.b3_ru,       row.b3_pl,       row.b3_en,
    row.desc_ru,     row.desc_pl,     row.desc_en
  ];

  sheet.getRange(targetRow, 1, 1, values.length).setValues([values]);
  return respond({ success: true });
}

// ── DELETE: removes a vacancy row entirely ───────────────────────────────────
function deleteVacancy(p) {
  var sheet   = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  var data    = sheet.getDataRange().getValues();
  var headers = data[0].map(function(h) { return h.toString().trim(); });
  var idCol   = headers.indexOf('id');

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][idCol]) === String(p.id)) {
      sheet.deleteRow(i + 1); // sheet rows are 1-indexed
      return respond({ success: true });
    }
  }
  return respond({ error: 'Vacancy not found: ' + p.id });
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function saveImageToDrive(base64Data, fileName, titleRu) {
  var folders = DriveApp.getFoldersByName(FOLDER_NAME);
  var folder  = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);

  var ext     = fileName.split('.').pop().toLowerCase();
  var newName = titleRu.trim() + '.' + ext;
  var blob    = Utilities.newBlob(Utilities.base64Decode(base64Data), 'image/' + ext, newName);
  var file    = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800';
}

>>>>>>> a2f1544 (Add delete vacancy feature to coordinator panel)
function buildImageMap() {
  var map     = {};
  var folders = DriveApp.getFoldersByName(FOLDER_NAME);
  if (!folders.hasNext()) return map;

<<<<<<< HEAD
  var folder = folders.next();
  var files  = folder.getFiles();

  while (files.hasNext()) {
    var file = files.next();
    var name = file.getName().replace(/\.[^/.]+$/, ''); // strip extension
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch(e) {}
    map[name] = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800';
  }

  return map;
}
=======
  var files = folders.next().getFiles();
  while (files.hasNext()) {
    var file = files.next();
    var name = file.getName().replace(/\.[^/.]+$/, '');
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch(e) {}
    map[name] = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800';
  }
  return map;
}

function respond(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
>>>>>>> a2f1544 (Add delete vacancy feature to coordinator panel)
