/**
 * Serayae — one language at a time on the link pages (/track, /invite, /get).
 *
 * Picks Arabic or English before the page paints: ?lang= first, then the
 * visitor's earlier choice on this site, then the browser's language. The
 * other language is one tap away in the header. Sets <html lang dir>; CSS
 * shows the matching [data-l] blocks. No network request, nothing sent
 * anywhere; the choice is kept only in this browser.
 */
(function () {
  'use strict';
  var KEY = 'serayae_lang';
  var listeners = [];

  function pick() {
    try {
      var q = new URLSearchParams(window.location.search).get('lang');
      if (q === 'ar' || q === 'en') return q;
    } catch (e) { /* old browser */ }
    try {
      var saved = window.localStorage.getItem(KEY);
      if (saved === 'ar' || saved === 'en') return saved;
    } catch (e) { /* storage blocked */ }
    var langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
    for (var i = 0; i < langs.length; i++) {
      var l = String(langs[i] || '').toLowerCase();
      if (l.indexOf('ar') === 0) return 'ar';
      if (l.indexOf('en') === 0) return 'en';
    }
    return 'en';
  }

  function apply(lang) {
    var root = document.documentElement;
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    var t = document.querySelector('title[data-en]');
    if (t) document.title = lang === 'ar' ? t.getAttribute('data-ar') : t.getAttribute('data-en');
  }

  var current = pick();
  apply(current);

  window.SerayaeLang = {
    get: function () { return current; },
    set: function (lang) {
      if (lang !== 'ar' && lang !== 'en') return;
      current = lang;
      try { window.localStorage.setItem(KEY, lang); } catch (e) { /* fine */ }
      apply(lang);
      listeners.forEach(function (fn) { try { fn(lang); } catch (e) { /* keep going */ } });
    },
    onChange: function (fn) { listeners.push(fn); },
    /** Pick the string for the current language. */
    t: function (en, ar) { return current === 'ar' ? ar : en; }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var buttons = document.querySelectorAll('[data-lang-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        window.SerayaeLang.set(current === 'ar' ? 'en' : 'ar');
      });
    }
  });
})();
