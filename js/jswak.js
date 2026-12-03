// UI translations — vacancy text comes from Google Sheets
var TRANSLATIONS = {
  pl: {
    nav_home:"Strona główna", nav_services:"Usługi", nav_vacancies:"Wakaty",
    nav_about:"O nas", nav_faq:"FAQ", nav_contact:"Kontakt",
    nav_reviews:"Opinie", nav_cta:"Kontakt",
    hero_eyebrow:"Aktualne oferty pracy",
    hero_title:"Praca dla cudzoziemców w Polsce — ",
    hero_title_accent:"legalnie i bezpiecznie",
    hero_sub:"Pomagamy cudzoziemcom znaleźć legalną pracę w Polsce.",
    carousel_eyebrow:"Wyróżnione oferty", carousel_title:"Najlepsze wakaty dla Ciebie",
    carousel_hint:"Najedź na kartę, aby zobaczyć szczegóły",
    cat_warehouse:"Magazyn", cat_construction:"Budowa", cat_production:"Produkcja", cat_transport:"Transport", cat_other:"Inne",
    list_title:"Wszystkie oferty pracy", list_sub:"Znajdź pracę dopasowaną do siebie",
    filter_all:"Wszystkie", no_results:"Brak ofert w tej kategorii.",
    btn_apply:"Aplikuj teraz →", btn_apply_short:"Aplikuj →",
    btn_details:"Szczegóły", btn_register:"Zapisz się →",
    status_active:"● Aktywna", status_inactive:"● Niedostępna",
    form_eyebrow:"Aplikuj teraz", form_title:"Zostaw wniosek — skontaktujemy się z Tobą",
    form_sub:"Nasz specjalista bezpłatnie wyjaśni wszystkie szczegóły",
    form_name:"Imię *", form_email:"Email *", form_phone:"Telefon *",
    form_service:"Wybrana oferta", form_message:"Wiadomość (opcjonalnie)",
    form_submit:"Wyślij wniosek",
    form_note:"* Zgadzam się na przetwarzanie danych osobowych zgodnie z polityką prywatności.",
    form_success_title:"Dziękujemy!", form_success_sub:"Skontaktujemy się z Tobą wkrótce.",
    modal_location:"📍 Lokalizacja", modal_salary:"💰 Wynagrodzenie", modal_type:"🕐 Wymiar",
    modal_active:"● Aktywna", modal_inactive:"● Niedostępna",
    modal_apply:"Aplikuj teraz →", modal_notify:"Powiadom mnie gdy pojawi się miejsce",
    footer_quick_links:"Szybkie linki", footer_contact:"Kontakt", footer_follow:"Obserwuj nas",
    footer_legal:"Informacje prawne", footer_link_privacy:"Polityka prywatności", footer_link_terms:"Regulamin",
    footer_link_cookies:"Polityka cookies", footer_link_cookie_settings:"Ustawienia cookies", footer_link_coordinator:"Logowanie koordynatora",
    footer_copyright:"© 2025 Sadykov Group. Wszelkie prawa zastrzeżone.",
    load_error_title:"Nie udało się załadować ofert", retry:"Spróbuj ponownie",
    empty_title:"Obecnie brak otwartych ofert pracy",
    empty_text:"Nowe oferty pojawią się tutaj wkrótce. Zostaw zgłoszenie poniżej — skontaktujemy się, gdy pojawi się odpowiednia praca.",
    empty_cta:"Zostaw zgłoszenie →",
    form_ph_name:"Jan Kowalski", form_ph_email:"jan@example.com", form_ph_phone:"+48 000 000 000", form_ph_message:"Napisz kilka słów o sobie...",
    form_offer_placeholder:"Wybierz ofertę", form_offer_general:"Zgłoszenie ogólne / inna praca",
    form_sending:"⏳ Wysyłanie...", form_error:"Nie udało się wysłać zgłoszenia. Spróbuj ponownie lub zadzwoń do nas.",
    form_network:"Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.",
    form_phone_invalid:"Podaj poprawny numer telefonu (7–15 cyfr).",
    modal_close:"Zamknij",
    loading:"Ładowanie ofert pracy...", load_error:"Sprawdź połączenie z internetem i spróbuj ponownie."
  },
  ru: {
    nav_home:"Главная", nav_services:"Услуги", nav_vacancies:"Вакансии",
    nav_about:"О нас", nav_faq:"FAQ", nav_contact:"Контакты",
    nav_reviews:"Отзывы", nav_cta:"Контакты",
    hero_eyebrow:"Актуальные вакансии",
    hero_title:"Работа для иностранцев в Польше — ",
    hero_title_accent:"легально и безопасно",
    hero_sub:"Помогаем иностранцам найти официальную работу в Польше.",
    carousel_eyebrow:"Избранные вакансии", carousel_title:"Лучшие предложения для вас",
    carousel_hint:"Наведите на карточку, чтобы увидеть детали",
    cat_warehouse:"Склад", cat_construction:"Строительство", cat_production:"Производство", cat_transport:"Транспорт", cat_other:"Другое",
    list_title:"Все вакансии", list_sub:"Найдите работу, которая вам подходит",
    filter_all:"Все", no_results:"Вакансий в этой категории нет.",
    btn_apply:"Откликнуться →", btn_apply_short:"Откликнуться →",
    btn_details:"Подробнее", btn_register:"Записаться →",
    status_active:"● Активна", status_inactive:"● Недоступна",
    form_eyebrow:"Откликнуться", form_title:"Оставьте заявку — мы свяжемся с вами",
    form_sub:"Наш специалист бесплатно расскажет обо всех деталях",
    form_name:"Имя *", form_email:"Email *", form_phone:"Телефон *",
    form_service:"Выбранная вакансия", form_message:"Сообщение (необязательно)",
    form_submit:"Отправить заявку",
    form_note:"* Я согласен на обработку персональных данных.",
    form_success_title:"Спасибо!", form_success_sub:"Мы свяжемся с вами в ближайшее время.",
    modal_location:"📍 Местоположение", modal_salary:"💰 Зарплата", modal_type:"🕐 График",
    modal_active:"● Активна", modal_inactive:"● Недоступна",
    modal_apply:"Откликнуться →", modal_notify:"Уведомить меня когда появится место",
    footer_quick_links:"Быстрые ссылки", footer_contact:"Контакты", footer_follow:"Мы в соц. сетях",
    footer_legal:"Правовая информация", footer_link_privacy:"Политика конфиденциальности", footer_link_terms:"Условия использования",
    footer_link_cookies:"Политика cookie", footer_link_cookie_settings:"Настройки cookie", footer_link_coordinator:"Вход для координаторов",
    footer_copyright:"© 2025 Sadykov Group. Все права защищены.",
    load_error_title:"Не удалось загрузить вакансии", retry:"Попробовать снова",
    empty_title:"Сейчас открытых вакансий нет",
    empty_text:"Новые вакансии скоро появятся здесь. Оставьте заявку ниже — мы свяжемся с вами, когда появится подходящая работа.",
    empty_cta:"Оставить заявку →",
    form_ph_name:"Иван Иванов", form_ph_email:"ivan@example.com", form_ph_phone:"+48 000 000 000", form_ph_message:"Напишите пару слов о себе...",
    form_offer_placeholder:"Выберите вакансию", form_offer_general:"Общая заявка / другая работа",
    form_sending:"⏳ Отправка...", form_error:"Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам.",
    form_network:"Нет соединения с сервером. Проверьте интернет и попробуйте ещё раз.",
    form_phone_invalid:"Введите корректный номер телефона (7–15 цифр).",
    modal_close:"Закрыть",
    loading:"Загрузка вакансий...", load_error:"Проверьте подключение к интернету и попробуйте снова."
  },
  en: {
    nav_home:"Home", nav_services:"Services", nav_vacancies:"Vacancies",
    nav_about:"About us", nav_faq:"FAQ", nav_contact:"Contact",
    nav_reviews:"Reviews", nav_cta:"Contact us",
    hero_eyebrow:"Current job offers",
    hero_title:"Work in Poland for Foreigners — ",
    hero_title_accent:"legal and safe",
    hero_sub:"We help foreigners find legal work in Poland.",
    carousel_eyebrow:"Featured roles", carousel_title:"Best vacancies for you",
    carousel_hint:"Hover a card to see details",
    cat_warehouse:"Warehouse", cat_construction:"Construction", cat_production:"Production", cat_transport:"Transport", cat_other:"Other",
    list_title:"All job offers", list_sub:"Find the job that suits you",
    filter_all:"All", no_results:"No offers in this category.",
    btn_apply:"Apply now →", btn_apply_short:"Apply →",
    btn_details:"Details", btn_register:"Register interest →",
    status_active:"● Active", status_inactive:"● Unavailable",
    form_eyebrow:"Apply now", form_title:"Leave a request — we will contact you",
    form_sub:"Our specialist will explain all the details free of charge",
    form_name:"Name *", form_email:"Email *", form_phone:"Phone *",
    form_service:"Selected position", form_message:"Message (optional)",
    form_submit:"Send application",
    form_note:"* I agree to the processing of personal data.",
    form_success_title:"Thank you!", form_success_sub:"We will get in touch shortly.",
    modal_location:"📍 Location", modal_salary:"💰 Salary", modal_type:"🕐 Type",
    modal_active:"● Active", modal_inactive:"● Unavailable",
    modal_apply:"Apply now →", modal_notify:"Notify me when available",
    footer_quick_links:"Quick links", footer_contact:"Contact", footer_follow:"Follow us",
    footer_legal:"Legal", footer_link_privacy:"Privacy Policy", footer_link_terms:"Terms & Conditions",
    footer_link_cookies:"Cookie Policy", footer_link_cookie_settings:"Cookie Settings", footer_link_coordinator:"Coordinator Login",
    footer_copyright:"© 2025 Sadykov Group. All Rights Reserved.",
    load_error_title:"Could not load job offers", retry:"Try again",
    empty_title:"There are no open vacancies right now",
    empty_text:"New offers will appear here soon. Leave an application below and we will contact you when a suitable job is available.",
    empty_cta:"Leave an application →",
    form_ph_name:"John Smith", form_ph_email:"john@example.com", form_ph_phone:"+48 000 000 000", form_ph_message:"Tell us a few words about yourself...",
    form_offer_placeholder:"Choose an offer", form_offer_general:"General application / other job",
    form_sending:"⏳ Sending...", form_error:"Your application could not be sent. Please try again or call us.",
    form_network:"Cannot reach the server. Please check your connection and try again.",
    form_phone_invalid:"Please enter a valid phone number (7–15 digits).",
    modal_close:"Close",
    loading:"Loading offers...", load_error:"Please check your internet connection and try again."
  }
};


// ── State ─────────────────────────────────────────────────────────────────────
// Vacancy data comes from the public GET, don't trust it:
// textContent / safe attributes only, never innerHTML
var SG_CFG        = window.SG_CONFIG || {};
var SHEET_API_URL = SG_CFG.vacancyApiUrl || '';
var TEXT_FIELDS   = ['title', 'salary', 'location', 'type', 'b1', 'b2', 'b3', 'desc'];
var CATEGORY_KEYS = { magazyn: 'cat_warehouse', budowa: 'cat_construction', produkcja: 'cat_production', transport: 'cat_transport', inne: 'cat_other' };

var VACANCY_LIST  = [];        // normalised vacancies, in sheet order
var listState     = 'loading'; // loading | ready | error
var activeFilter  = 'all';
var currentLang   = 'pl';
var openVacancyId = null;
var lastFocus     = null;
var formStatus    = { key: null, kind: null };

function $(id) { return document.getElementById(id); }
function t(key) {
  var d = TRANSLATIONS[currentLang] || TRANSLATIONS.pl;
  return d[key] != null ? d[key] : (TRANSLATIONS.pl[key] || '');
}
function str(v) { return v == null ? '' : String(v).trim(); }
function el(tag, className, text) {
  var e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

// Only Google Drive / googleusercontent images over https, or local images/
function safeImageUrl(u) {
  var s = str(u);
  if (!s) return '';
  if (/^https:\/\/(drive\.google\.com|drive\.usercontent\.google\.com|lh[0-9]+\.googleusercontent\.com)\/[^\s"'<>]*$/i.test(s)) return s;
  if (/^images\/[^\s"'<>:]*$/.test(s) && s.indexOf('..') === -1) return s;
  return '';
}

function normaliseCategory(c) {
  c = str(c).toLowerCase();
  return CATEGORY_KEYS[c] ? c : 'inne';
}
function getCatLabel(cat, lang) {
  var d = TRANSLATIONS[lang] || TRANSLATIONS.pl;
  return d[CATEGORY_KEYS[cat] || 'cat_other'];
}

// Raw sheet row → safe vacancy object (missing PL/EN falls back to RU)
function normaliseRow(v) {
  if (!v || typeof v !== 'object') return null;
  var id = str(v.id);
  if (!id) return null;
  var text = { ru: {}, pl: {}, en: {} };
  TEXT_FIELDS.forEach(function (f) {
    var ru = str(v[f + '_ru']);
    text.ru[f] = ru;
    text.pl[f] = str(v[f + '_pl']) || ru;
    text.en[f] = str(v[f + '_en']) || ru;
  });
  if (!text.ru.title && !text.pl.title && !text.en.title) return null;
  return {
    id: id,
    category: normaliseCategory(v.category),
    available: v.available === true || str(v.available).toUpperCase() === 'TRUE',
    imageUrl: safeImageUrl(v.imageUrl),
    text: text
  };
}
function findVacancy(id) {
  for (var i = 0; i < VACANCY_LIST.length; i++) if (VACANCY_LIST[i].id === id) return VACANCY_LIST[i];
  return null;
}
function vText(v) { return v.text[currentLang] || v.text.pl; }

// ── Vacancy list (rows, filters, empty / error / loading states) ─────────────
function stateBox(title, text, actionLabel, onAction, href) {
  var box = el('div', 'sk-state');
  box.appendChild(el('p', 'sk-state-title', title));
  if (text) box.appendChild(el('p', 'sk-state-text', text));
  if (actionLabel) {
    var a = el(href ? 'a' : 'button', 'sk-state-btn', actionLabel);
    if (href) a.href = href; else { a.type = 'button'; a.addEventListener('click', onAction); }
    box.appendChild(a);
  }
  return box;
}

function rowEl(v) {
  var tx = vText(v);
  var art = el('article', 'sk-row' + (v.available ? '' : ' sk-row--unavailable'));
  art.dataset.vacancyId = v.id;
  art.dataset.cat       = v.category;
  art.dataset.available = v.available ? 'true' : 'false';

  var info = el('div', 'sk-row-info');
  var tags = el('div', 'sk-row-tags');
  tags.appendChild(el('span', 'sk-row-badge', getCatLabel(v.category, currentLang)));
  if (tx.location) tags.appendChild(el('span', 'sk-row-location', '📍 ' + tx.location));
  tags.appendChild(el('span', 'sk-status ' + (v.available ? 'sk-status--open' : 'sk-status--closed'),
    v.available ? t('status_active') : t('status_inactive')));
  info.appendChild(tags);
  info.appendChild(el('p', 'sk-row-title', tx.title));
  var meta = [tx.salary, tx.type].filter(Boolean).join(' · ');
  if (meta) info.appendChild(el('p', 'sk-row-meta', meta));

  var actions = el('div', 'sk-row-actions');
  var details = el('button', 'sk-details-btn', t('btn_details'));
  details.type = 'button';
  details.addEventListener('click', function (e) { e.stopPropagation(); openPopup(v.id, details); });
  var apply = el('a', 'sk-row-btn' + (v.available ? '' : ' dimmed'), v.available ? t('btn_apply_short') : t('btn_register'));
  apply.href = '#contact-form';
  apply.addEventListener('click', function () { selectOffer(v.id); });
  actions.appendChild(details);
  actions.appendChild(apply);

  art.appendChild(info);
  art.appendChild(actions);
  return art;
}

function updateFilterBar() {
  var bar = $('skFilters');
  if (!bar) return;
  var present = {};
  VACANCY_LIST.forEach(function (v) { present[v.category] = true; });
  bar.hidden = !(listState === 'ready' && VACANCY_LIST.length > 0);
  bar.querySelectorAll('.sk-filter').forEach(function (btn) {
    var cat = btn.dataset.cat;
    btn.hidden = cat !== 'all' && !present[cat];
    btn.textContent = cat === 'all' ? t('filter_all') : getCatLabel(cat, currentLang);
    var on = cat === activeFilter;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function renderList() {
  var list = $('skList');
  if (!list) return;
  list.textContent = '';
  updateFilterBar();

  if (listState === 'loading') {
    var wrap = el('div', 'sk-loading-wrap');
    wrap.appendChild(el('div', 'sk-spinner'));
    wrap.appendChild(el('p', 'sk-loading-text', t('loading')));
    list.appendChild(wrap);
    return;
  }
  if (listState === 'error') {
    list.appendChild(stateBox(t('load_error_title'), t('load_error'), t('retry'), fetchAndRender));
    return;
  }
  if (!VACANCY_LIST.length) {
    list.appendChild(stateBox(t('empty_title'), t('empty_text'), t('empty_cta'), null, '#contact-form'));
    return;
  }
  var shown = 0;
  VACANCY_LIST.forEach(function (v) {
    if (activeFilter !== 'all' && v.category !== activeFilter) return;
    list.appendChild(rowEl(v));
    shown++;
  });
  if (!shown) {
    var nr = el('p', 'sk-no-results', t('no_results'));
    nr.style.display = 'block';
    list.appendChild(nr);
  }
}

// ── Featured carousel (available vacancies only) ─────────────────────────────
var carousel = { idx: 0, N: 0, busy: false };

function cardEl(v) {
  var tx = vText(v);
  var badge = getCatLabel(v.category, currentLang);
  var card = el('article', 'sk-card');
  card.dataset.vacancyId = v.id;

  if (v.imageUrl) {
    var img = el('img', 'sk-card-image');
    img.src = v.imageUrl; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    card.appendChild(img);
  } else {
    card.appendChild(el('div', 'sk-card-image sk-card-image--empty'));
  }
  card.appendChild(el('div', 'sk-card-overlay'));

  var base = el('div', 'sk-card-base');
  base.appendChild(el('span', 'sk-badge', badge));
  base.appendChild(el('h3', 'sk-card-title', tx.title));
  base.appendChild(el('p', 'sk-card-meta', tx.location));
  card.appendChild(base);

  var hover = el('div', 'sk-card-hover');
  hover.appendChild(el('span', 'sk-badge', badge));
  hover.appendChild(el('h3', 'sk-card-title', tx.title));
  hover.appendChild(el('p', 'sk-card-salary', [tx.salary, tx.location].filter(Boolean).join(' · ')));
  var benefits = el('div', 'sk-benefits');
  ['b1', 'b2', 'b3'].forEach(function (k) {
    if (!tx[k]) return;
    var b = el('div', 'sk-benefit');
    b.appendChild(el('span', 'sk-benefit-check', '✓'));
    b.appendChild(el('span', null, tx[k]));
    benefits.appendChild(b);
  });
  hover.appendChild(benefits);
  var btn = el('a', 'sk-btn', t('btn_apply'));
  btn.href = '#contact-form';
  btn.dataset.vacancyId = v.id;
  hover.appendChild(btn);
  card.appendChild(hover);
  return card;
}

function cardWidth(track) {
  var visible = window.innerWidth <= 768 ? 1 : 2;
  return (track.parentElement.offsetWidth - 16 * (visible - 1)) / visible;
}
function carouselGoTo(i, animate) {
  var track = $('skTrack'), dots = $('skDots');
  if (!track || !carousel.N) return;
  track.style.transition = animate ? 'transform 0.5s cubic-bezier(0.4,0,0.2,1)' : 'none';
  track.style.transform  = 'translateX(-' + (i * (cardWidth(track) + 16)) + 'px)';
  var ri = ((i - carousel.N) % carousel.N + carousel.N) % carousel.N;
  Array.prototype.forEach.call(dots.children, function (d, j) { d.classList.toggle('is-active', j === ri); });
}
function carouselSlide(dir) {
  if (carousel.busy || !carousel.N) return;
  carousel.busy = true;
  carousel.idx += dir;
  carouselGoTo(carousel.idx, true);
}

function buildCarousel() {
  var track = $('skTrack'), dots = $('skDots');
  if (!track || !dots) return;
  var section = track.closest('.sk-featured');
  track.textContent = '';
  dots.textContent  = '';

  var available = VACANCY_LIST.filter(function (v) { return v.available; });
  carousel.N = available.length;
  carousel.busy = false;
  if (!available.length) { if (section) section.style.display = 'none'; return; }
  if (section) section.style.display = '';

  var originals = available.map(function (v) { var c = cardEl(v); track.appendChild(c); return c; });
  // Clones before and after the originals give an endless loop.
  originals.forEach(function (c) { var cl = c.cloneNode(true); cl.setAttribute('aria-hidden', 'true'); track.appendChild(cl); });
  originals.slice().reverse().forEach(function (c) { var cl = c.cloneNode(true); cl.setAttribute('aria-hidden', 'true'); track.insertBefore(cl, track.firstChild); });
  track.querySelectorAll('[aria-hidden="true"] a').forEach(function (a) { a.tabIndex = -1; });

  available.forEach(function (v, i) {
    var d = el('button', 'sk-dot');
    d.type = 'button';
    d.setAttribute('aria-label', (i + 1) + ' / ' + available.length);
    d.addEventListener('click', function () {
      if (carousel.busy) return;
      carousel.busy = true; carousel.idx = carousel.N + i; carouselGoTo(carousel.idx, true);
    });
    dots.appendChild(d);
  });
  carousel.idx = carousel.N;
  carouselGoTo(carousel.idx, false);
}

// Carousel listeners are attached once, not on every re-render.
function initCarousel() {
  var track = $('skTrack'), prev = $('skPrev'), next = $('skNext');
  if (!track) return;
  if (prev) prev.addEventListener('click', function () { carouselSlide(-1); });
  if (next) next.addEventListener('click', function () { carouselSlide(1); });

  track.addEventListener('transitionend', function () {
    carousel.busy = false;
    var N = carousel.N;
    if (carousel.idx >= N * 2) { carousel.idx = N + (carousel.idx - N * 2); carouselGoTo(carousel.idx, false); }
    else if (carousel.idx < N) { carousel.idx = N + carousel.idx; carouselGoTo(carousel.idx, false); }
  });

  var tx = 0;
  track.addEventListener('touchstart', function (e) { tx = e.changedTouches[0].screenX; }, { passive: true });
  track.addEventListener('touchend', function (e) {
    var d = tx - e.changedTouches[0].screenX;
    if (Math.abs(d) > 50) carouselSlide(d > 0 ? 1 : -1);
  }, { passive: true });

  // Delegated clicks: apply = pre-select offer, on touch a tap shows card details
  track.addEventListener('click', function (e) {
    var btn = e.target.closest('.sk-btn');
    if (btn) { selectOffer(btn.dataset.vacancyId); return; }
    if (!('ontouchstart' in window)) return;
    var card = e.target.closest('.sk-card');
    if (!card) return;
    track.querySelectorAll('.sk-card.is-revealed').forEach(function (c) { if (c !== card) c.classList.remove('is-revealed'); });
    card.classList.toggle('is-revealed');
  });

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { carouselGoTo(carousel.idx, false); }, 150);
  });
}

function fillPopup(v) {
  var tx = vText(v);
  var img = $('skModalImg');
  if (img) {
    if (v.imageUrl) { img.src = v.imageUrl; img.classList.remove('sk-img--empty'); }
    else { img.removeAttribute('src'); img.classList.add('sk-img--empty'); }
    img.alt = tx.title;
  }
  if ($('skModalCat'))   $('skModalCat').textContent   = getCatLabel(v.category, currentLang);
  if ($('skModalTitle')) $('skModalTitle').textContent = tx.title;
  var av = $('skModalAvail');
  if (av) {
    av.textContent = v.available ? t('modal_active') : t('modal_inactive');
    av.className = 'sk-modal-avail ' + (v.available ? 'open' : 'closed');
  }
  if ($('skModalLoc'))    $('skModalLoc').textContent    = tx.location;
  if ($('skModalSalary')) $('skModalSalary').textContent = tx.salary;
  if ($('skModalType'))   $('skModalType').textContent   = tx.type;
  if ($('skModalDesc'))   $('skModalDesc').textContent   = tx.desc;

  var ben = $('skModalBenefits');
  if (ben) {
    ben.textContent = '';
    ['b1', 'b2', 'b3'].forEach(function (k) {
      if (!tx[k]) return;
      var item = el('div', 'sk-modal-benefit');
      item.appendChild(el('div', 'sk-modal-benefit-icon', '✓'));
      item.appendChild(el('span', null, tx[k]));
      ben.appendChild(item);
    });
  }
  var foot = $('skModalFooter');
  if (foot) {
    foot.textContent = '';
    var a = el('a', v.available ? 'sk-modal-apply' : 'sk-modal-notify', v.available ? t('modal_apply') : t('modal_notify'));
    a.href = '#contact-form';
    a.addEventListener('click', function () { selectOffer(v.id); closePopup(true); });
    foot.appendChild(a);
  }
}

function openPopup(id, opener) {
  var backdrop = $('skBackdrop');
  var v = findVacancy(id);
  if (!backdrop || !v) return;
  openVacancyId = id;
  lastFocus = opener || document.activeElement;
  fillPopup(v);
  backdrop.classList.add('open');
  document.body.style.overflow = 'hidden';
  var close = $('skModalClose');
  if (close) close.focus();
}

function closePopup(skipFocus) {
  var backdrop = $('skBackdrop');
  if (!backdrop || !backdrop.classList.contains('open')) return;
  backdrop.classList.remove('open');
  document.body.style.overflow = '';
  openVacancyId = null;
  if (!skipFocus && lastFocus && lastFocus.focus) lastFocus.focus();
}

function initPopup() {
  var backdrop = $('skBackdrop');
  var close = $('skModalClose');
  if (close) close.addEventListener('click', function () { closePopup(); });
  if (backdrop) backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closePopup(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePopup(); });
}

// ── Application form ─────────────────────────────────────────────────────────
// "Offer" list comes from the live vacancies, first two options
// (placeholder + general application) are in wakaty.html
function buildOfferOptions() {
  var select = $('skOffer');
  if (!select) return;
  var current = select.options[select.selectedIndex];
  var selectedId = current ? current.dataset.vacancyId : null;
  var selectedValue = select.value;
  while (select.options.length > 2) select.remove(2);
  VACANCY_LIST.forEach(function (v) {
    var o = document.createElement('option');
    o.value = v.text.ru.title || vText(v).title;      // Same title in any UI language
    o.textContent = vText(v).title;
    o.dataset.vacancyId = v.id;
    select.appendChild(o);
  });
  if (selectedId) selectOffer(selectedId); else select.value = selectedValue;
}

function selectOffer(id) {
  var select = $('skOffer');
  if (!select || !id) return;
  for (var i = 0; i < select.options.length; i++) {
    if (select.options[i].dataset.vacancyId === id) { select.selectedIndex = i; return; }
  }
}

function setFormStatus(key, kind) {
  var status = $('skFormStatus');
  formStatus = { key: key, kind: kind || null };
  if (!status) return;
  status.textContent = key ? t(key) : '';
  status.className = 'sk-form-status' + (kind ? ' sk-form-status--' + kind : '');
  status.hidden = !key;
}

function initApplicationForm() {
  var form = $('skForm'), success = $('skSuccess');
  if (!form) return;
  var phone  = form.querySelector('[name="Phone"]');
  var button = form.querySelector('.sk-submit-btn');
  var forms  = window.sgForms;

  if (phone && forms) {
    phone.addEventListener('input', function () {
      phone.setCustomValidity(!phone.value || forms.isValidPhone(phone.value) ? '' : t('form_phone_invalid'));
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!forms) { setFormStatus('form_error', 'error'); return; }
    if (phone) phone.setCustomValidity(forms.isValidPhone(phone.value) ? '' : t('form_phone_invalid'));
    if (!form.reportValidity()) return;

    var data = new FormData(form);
    var offer = $('skOffer');
    var opt = offer && offer.options[offer.selectedIndex];
    if (opt && opt.dataset.vacancyId) data.set('VacancyId', opt.dataset.vacancyId);
    var when = new Date().toLocaleString('pl-PL');
    var lang = currentLang.toUpperCase();
    data.set('Timestamp', when);
    data.set('Język', lang);
    // Time/Language also sent (VacancyBased compat)
    data.set('Time', when);
    data.set('Language', lang);

    button.disabled = true;
    setFormStatus('form_sending', 'pending');
    forms.postForm(SG_CFG.applicationFormUrl, data).then(function (result) {
      button.disabled = false;
      if (result.ok) {
        setFormStatus(null);
        form.reset();
        form.style.display = 'none';
        if (success) success.style.display = 'block';
      } else {
        // Keep the visitor's input so they can retry.
        setFormStatus(result.error === 'network' ? 'form_network' : 'form_error', 'error');
      }
    });
  });
}

function setLanguage(lang) {
  if (!TRANSLATIONS[lang]) lang = 'pl';
  currentLang = lang;
  var data = TRANSLATIONS[lang];
  document.documentElement.lang = lang;

  document.querySelectorAll('[data-i18n]').forEach(function (node) {
    if (node.querySelector('[data-i18n]')) return;
    var key = node.getAttribute('data-i18n');
    if (data[key] !== undefined) node.textContent = data[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(function (node) {
    var key = node.getAttribute('data-i18n-placeholder');
    if (data[key] !== undefined) node.placeholder = data[key];
  });

  var labels = document.querySelectorAll('.sk-modal-meta-label');
  if (labels[0]) labels[0].textContent = data.modal_location;
  if (labels[1]) labels[1].textContent = data.modal_salary;
  if (labels[2]) labels[2].textContent = data.modal_type;
  var close = $('skModalClose');
  if (close) close.setAttribute('aria-label', data.modal_close);

  var label = $('langLabel');
  if (label) label.textContent = '🌐' + lang.toUpperCase();
  try { localStorage.setItem('lang', lang); } catch (e) {}
  var dd = $('langMenu');
  if (dd) dd.style.display = 'none';

  renderList();
  buildCarousel();
  buildOfferOptions();
  if (formStatus.key) setFormStatus(formStatus.key, formStatus.kind);
  if (openVacancyId && findVacancy(openVacancyId)) fillPopup(findVacancy(openVacancyId));
  var phone = document.querySelector('#skForm [name="Phone"]');
  if (phone && phone.value && window.sgForms && !window.sgForms.isValidPhone(phone.value)) phone.setCustomValidity(data.form_phone_invalid);
}

function toggleLangDropdown(e) {
  e.stopPropagation();
  var dd = $('langMenu');
  var trigger = document.querySelector('.lang-switcher');
  var isOpen = dd && dd.style.display === 'block';
  if (dd) dd.style.display = isOpen ? 'none' : 'block';
  if (trigger) trigger.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
}
window.addEventListener('click', function () {
  var dd = $('langMenu');
  var trigger = document.querySelector('.lang-switcher');
  if (dd) dd.style.display = 'none';
  if (trigger) trigger.setAttribute('aria-expanded', 'false');
});
window.setLanguage        = setLanguage;
window.setLang            = setLanguage;
window.toggleLangDropdown = toggleLangDropdown;

function fetchAndRender() {
  listState = 'loading';
  renderList();
  if (!SHEET_API_URL) { listState = 'error'; renderList(); return; }

  var controller = (typeof AbortController === 'function') ? new AbortController() : null;
  var timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;

  fetch(SHEET_API_URL, { signal: controller ? controller.signal : undefined })
    .then(function (r) { if (!r.ok) throw new Error('http_' + r.status); return r.text(); })
    .then(function (text) {
      var data = JSON.parse(text);   // invalid JSON → error state
      if (!data || data.error || !Array.isArray(data.vacancies)) throw new Error('bad_response');
      VACANCY_LIST = data.vacancies.map(normaliseRow).filter(Boolean);
      listState = 'ready';
    })
    .catch(function () { VACANCY_LIST = []; listState = 'error'; })
    .then(function () {
      if (timer) clearTimeout(timer);
      if (activeFilter !== 'all' && !VACANCY_LIST.some(function (v) { return v.category === activeFilter; })) activeFilter = 'all';
      renderList();
      buildCarousel();
      buildOfferOptions();
    });
}

document.addEventListener('DOMContentLoaded', function () {
  initCarousel();
  initPopup();
  initApplicationForm();

  var filters = $('skFilters');
  if (filters) {
    filters.addEventListener('click', function (e) {
      var btn = e.target.closest('.sk-filter');
      if (!btn) return;
      activeFilter = btn.dataset.cat || 'all';
      renderList();
    });
  }

  /* Language */
  var saved = 'pl';
  try { saved = localStorage.getItem('lang') || 'pl'; } catch (e) {}
  setLanguage(saved);

  /* Header scroll */
  var hdr = $('mainHeader');
  if (hdr) {
    window.addEventListener('scroll', function () {
      if (window.scrollY > 10) { hdr.classList.remove('transparent'); hdr.classList.add('scrolled'); }
      else { hdr.classList.remove('scrolled'); hdr.classList.add('transparent'); }
    });
  }

  /* Mobile menu */
  var toggle  = $('mobileToggle');
  var navMenu = $('navMenu');
  function openMenu() {
    if (!navMenu || !toggle) return;
    if (!navMenu.querySelector('.nav-close-btn')) {
      var x = el('button', 'nav-close-btn', '✕');
      x.type = 'button';
      x.setAttribute('aria-label', 'Close menu');
      x.addEventListener('click', closeMenu);
      navMenu.appendChild(x);
    }
    navMenu.classList.add('open'); toggle.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  function closeMenu() {
    if (!navMenu || !toggle) return;
    navMenu.classList.remove('open'); toggle.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  function toggleMenu() { navMenu.classList.contains('open') ? closeMenu() : openMenu(); }
  if (toggle) {
    toggle.addEventListener('click', toggleMenu);
    toggle.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMenu(); }
    });
  }
  if (navMenu) navMenu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', closeMenu); });

  /* Vacancies */
  fetchAndRender();
});
