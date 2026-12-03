// Public config. Apps Script URLs are visible to everyone anyway
// No passwords, tokens or allowlists here, the backend handles those
window.SG_CONFIG = {
  // Vacancy API (bound to the "Vacancies" sheet) - appscript/Code.gs
  vacancyApiUrl: 'https://script.google.com/macros/s/AKfycbxAP2ESxaohZvYK8yEXPuch_yRdLzOFNFuFZgWApBhWy_PAuSZ4DAtUJUB_ZbtlCain/exec',

  // General contact form on index.html → "SG Websheet" / Sheet1 (source not in repo)
  contactFormUrl: 'https://script.google.com/macros/s/AKfycby34PW1ppCK7KJ9Khm4DTC2zlRPHyz_tlcGIgf3LUPYrJk6mQuA5kcD64ihuO_nTiT2Hg/exec',

  // Application form on wakaty.html → "SG Websheet" / VacancyBased (source not in repo)
  applicationFormUrl: 'https://script.google.com/macros/s/AKfycbzfuANduorYN8_uOzeV5xMshp3_kozG93FA6CvADGpeT9s_EkY4QLJK8jn6Kq3Zbg_J8A/exec'
};
