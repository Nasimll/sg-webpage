// Cookie banner. Google Analytics loads only after the visitor accepts
(function () {
    var CONSENT_KEY = 'sg_cookie_consent';
    var GA_ID = 'G-FFKC8NNWMR';

    function getConsent() {
        try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
    }
    function setConsent(value) {
        try { localStorage.setItem(CONSENT_KEY, value); } catch (e) {}
    }

    function loadGA() {
        if (window.sgGaLoaded) return;
        window.sgGaLoaded = true;
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
        document.head.appendChild(s);
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', GA_ID, { anonymize_ip: true });
    }

    function injectStyles() {
        if (document.getElementById('sg-cookie-style')) return;
        var css = '.sg-cookie-banner{position:fixed;left:0;right:0;bottom:0;z-index:99999;' +
            'background:#1E2B20;color:#fff;padding:18px 20px;display:flex;flex-wrap:wrap;gap:14px;' +
            'align-items:center;justify-content:space-between;font-family:Arial,sans-serif;font-size:14px;' +
            'box-shadow:0 -4px 20px rgba(0,0,0,.25);}' +
            '.sg-cookie-banner p{margin:0;max-width:640px;line-height:1.5;}' +
            '.sg-cookie-banner a{color:#9AE66E;text-decoration:underline;}' +
            '.sg-cookie-actions{display:flex;gap:10px;flex-wrap:wrap;}' +
            '.sg-cookie-btn{border:none;border-radius:25px;padding:10px 20px;font-size:14px;cursor:pointer;font-weight:600;}' +
            '.sg-cookie-accept{background:#9AE66E;color:#1E2B20;}' +
            '.sg-cookie-accept:hover{background:#8ad55f;}' +
            '.sg-cookie-reject{background:transparent;color:#fff;border:2px solid #fff;}' +
            '.sg-cookie-reject:hover{background:rgba(255,255,255,.1);}' +
            '@media (max-width:640px){.sg-cookie-banner{flex-direction:column;align-items:stretch;text-align:center;}}';
        var style = document.createElement('style');
        style.id = 'sg-cookie-style';
        style.textContent = css;
        document.head.appendChild(style);
    }

    var TEXT = {
        pl: {
            msg: 'Używamy plików cookie, w tym Google Analytics, aby ulepszać naszą stronę. Więcej informacji:',
            link: 'Polityka Cookies',
            accept: 'Akceptuję', reject: 'Tylko niezbędne'
        },
        ru: {
            msg: 'Мы используем файлы cookie, включая Google Analytics, чтобы улучшать сайт. Подробнее:',
            link: 'Политика cookie',
            accept: 'Принять', reject: 'Только необходимые'
        },
        en: {
            msg: 'We use cookies, including Google Analytics, to improve our website. Learn more:',
            link: 'Cookie Policy',
            accept: 'Accept', reject: 'Necessary only'
        }
    };

    function currentLang() {
        try { return localStorage.getItem('lang') || 'pl'; } catch (e) { return 'pl'; }
    }

    function showBanner() {
        var t = TEXT[currentLang()] || TEXT.pl;
        injectStyles();

        var existing = document.querySelector('.sg-cookie-banner');
        if (existing) existing.remove();

        var banner = document.createElement('div');
        banner.className = 'sg-cookie-banner';
        banner.setAttribute('role', 'dialog');
        banner.setAttribute('aria-label', 'Cookie consent');
        // Built with DOM methods, not innerHTML.
        var p = document.createElement('p');
        p.appendChild(document.createTextNode(t.msg + ' '));
        var link = document.createElement('a');
        link.href = 'cookie-policy.html';
        link.textContent = t.link;
        p.appendChild(link);
        p.appendChild(document.createTextNode('.'));

        function makeButton(id, cls, label, onClick) {
            var b = document.createElement('button');
            b.type = 'button';
            b.id = id;
            b.className = 'sg-cookie-btn ' + cls;
            b.textContent = label;
            b.addEventListener('click', onClick);
            return b;
        }
        var actions = document.createElement('div');
        actions.className = 'sg-cookie-actions';
        actions.appendChild(makeButton('sgCookieReject', 'sg-cookie-reject', t.reject, function () {
            setConsent('denied');
            banner.remove();
        }));
        actions.appendChild(makeButton('sgCookieAccept', 'sg-cookie-accept', t.accept, function () {
            setConsent('granted');
            loadGA();
            banner.remove();
        }));

        banner.appendChild(p);
        banner.appendChild(actions);
        document.body.appendChild(banner);
    }

    // Lets the footer "Cookie Settings" link reopen the banner.
    window.sgReopenCookieBanner = function (event) {
        if (event) event.preventDefault();
        showBanner();
    };

    document.addEventListener('DOMContentLoaded', function () {
        var consent = getConsent();
        if (consent === 'granted') {
            loadGA();
        } else if (consent !== 'denied') {
            showBanner();
        }
    });
})();
