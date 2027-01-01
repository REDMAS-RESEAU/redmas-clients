(function () {
  var LANGS = [
    { code: 'fr', label: 'FR' },
    { code: 'en', label: 'EN' },
    { code: 'yo', label: 'Yorùbá' },
    { code: 'ar', label: 'العربية' },
    { code: 'es', label: 'Español' },
    { code: 'pt', label: 'Português' },
    { code: 'de', label: 'Deutsch' },
    { code: 'zh-CN', label: '中文' }
  ];

  function getLang() {
    try {
      var ls = localStorage.getItem('redmasLang');
      if (ls) return ls;
    } catch (e) {}
    var m = document.cookie.match(/(?:^|;\s*)googtrans=\/fr\/([^;]+)/);
    return m && m[1] ? decodeURIComponent(m[1]) : 'fr';
  }

  function setLangCookie(lang) {
    var val = '/fr/' + lang;
    document.cookie = 'googtrans=' + val + ';path=/;max-age=31536000';
    try { localStorage.setItem('redmasLang', lang); } catch (e) {}
  }

  function applyTheme() {
    var isDark = false;
    try { isDark = localStorage.getItem('redmasTheme') === 'dark'; } catch (e) {}
    document.body.classList.toggle('redmas-dark-mode', isDark);
    var btn = document.getElementById('redmas-theme-btn');
    if (btn) btn.textContent = isDark ? '☀️ Jour' : '🌙 Nuit';
  }

  function injectStyles() {
    if (document.getElementById('redmas-ui-style')) return;
    var style = document.createElement('style');
    style.id = 'redmas-ui-style';
    style.textContent = [
      '.goog-te-banner-frame,.goog-te-balloon-frame,#goog-gt-tt,.goog-te-spinner-pos,iframe.skiptranslate{display:none!important;visibility:hidden!important;}',
      'body{top:0!important;position:static!important;}',
      '#redmas-tools-bar{position:fixed;top:46px;right:8px;z-index:999999;display:flex;align-items:center;gap:5px;background:#102b4e;padding:4px 7px;border-radius:20px;border:1.5px solid #f58220;box-shadow:0 3px 10px rgba(0,0,0,.35);}',
      '#redmas-theme-btn{background:#f58220;color:#fff;border:none;border-radius:14px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;}',
      '#redmas-lang-select{background:#fff;color:#102b4e;border:none;border-radius:14px;padding:4px 6px;font-size:11px;font-weight:700;}',
      'body.redmas-dark-mode{background-color:#0b1622!important;color:#f8fafc!important;}',
      'body.redmas-dark-mode section,body.redmas-dark-mode footer,body.redmas-dark-mode article,body.redmas-dark-mode aside,body.redmas-dark-mode .card,body.redmas-dark-mode [class*="card"],body.redmas-dark-mode [class*="box"]{background-color:#132336!important;color:#f8fafc!important;border-color:#2c496b!important;}',
      'body.redmas-dark-mode h1,body.redmas-dark-mode h2,body.redmas-dark-mode h3,body.redmas-dark-mode h4,body.redmas-dark-mode p,body.redmas-dark-mode li,body.redmas-dark-mode label,body.redmas-dark-mode a:not(#redmas-tools-bar a){color:#f8fafc!important;}',
      'body.redmas-dark-mode a:not(#redmas-tools-bar a){color:#ffb36b!important;}',
      'body.redmas-dark-mode #redmas-theme-btn{background-color:#f58220!important;color:#fff!important;}',
      'body.redmas-dark-mode #redmas-lang-select{background-color:#fff!important;color:#102b4e!important;}'
    ].join('');
    document.head.appendChild(style);
  }

  function injectBar() {
    if (document.getElementById('redmas-tools-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'redmas-tools-bar';
    bar.className = 'notranslate';
    bar.setAttribute('translate', 'no');

    var btn = document.createElement('button');
    btn.id = 'redmas-theme-btn';
    btn.type = 'button';
    btn.textContent = '🌙 Nuit';
    btn.onclick = function () {
      var isDark = document.body.classList.toggle('redmas-dark-mode');
      try { localStorage.setItem('redmasTheme', isDark ? 'dark' : 'light'); } catch (e) {}
      btn.textContent = isDark ? '☀️ Jour' : '🌙 Nuit';
    };

    var sel = document.createElement('select');
    sel.id = 'redmas-lang-select';
    sel.setAttribute('aria-label', 'Langue');
    LANGS.forEach(function (l) {
      var opt = document.createElement('option');
      opt.value = l.code;
      opt.textContent = l.label;
      sel.appendChild(opt);
    });
    sel.value = getLang();

    sel.onchange = function () {
      var lang = sel.value;
      setLangCookie(lang);
      var combo = document.querySelector('.goog-te-combo');
      if (combo) {
        combo.value = lang;
        combo.dispatchEvent(new Event('change'));
      }
      setTimeout(function () { location.reload(); }, 250);
    };

    bar.appendChild(btn);
    bar.appendChild(sel);
    document.body.appendChild(bar);

    var holder = document.createElement('div');
    holder.id = 'google_translate_element';
    holder.style.display = 'none';
    document.body.appendChild(holder);
  }

  window.googleTranslateElementInit = function () {
    if (!window.google || !google.translate) return;
    new google.translate.TranslateElement({
      pageLanguage: 'fr',
      includedLanguages: LANGS.map(function (l) { return l.code; }).join(','),
      autoDisplay: false
    }, 'google_translate_element');
  };

  function loadGoogleTranslate() {
    if (document.getElementById('redmas-gt-script')) return;
    var s = document.createElement('script');
    s.id = 'redmas-gt-script';
    s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    document.body.appendChild(s);
  }

  function init() {
    injectStyles();
    injectBar();
    applyTheme();
    var saved = getLang();
    if (saved && saved !== 'fr') setLangCookie(saved);
    loadGoogleTranslate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
