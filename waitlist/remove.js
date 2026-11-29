/*
 * serayae.me/waitlist/remove — see the comment at the top of remove.html.
 * The origin is checked by .github/scripts/check-api-origin.js; never write
 * API_BASE again after this line.
 */
(function () {
  'use strict';
  var API_BASE = 'https://serayae-api-01118af29270.herokuapp.com/api';
  var TIMEOUT_MS = 10000;

  var COPY = {
    en: {
      title: 'Serayae — Leave the waitlist',
      ask_title: 'Leave the waitlist?',
      ask_body: "Your email is erased from the Serayae waitlist and you won't hear from us again.",
      ask_button: 'Remove my email',
      sending: 'Removing…',
      error: "That didn't go through. Check your connection and try again.",
      done_title: "You're off the list",
      done_body: 'Your email has been erased. If you change your mind, you can join again at serayae.me.',
      home: 'Back to serayae.me',
      missing_title: 'This link is incomplete',
      missing_body: "Open the link from the email again, or write to support@serayae.me and we'll remove you.",
      other: 'العربية', otherLang: 'ar'
    },
    ar: {
      title: 'Serayae — مغادرة قائمة الانتظار',
      ask_title: 'مغادرة قائمة الانتظار؟',
      ask_body: 'يُمحى البريد من قائمة انتظار Serayae ولن تصل أي رسائل أخرى منّا.',
      ask_button: 'إزالة البريد',
      sending: 'جارٍ الإزالة…',
      error: 'تعذّر الإرسال. يُرجى التأكد من الاتصال والمحاولة مرة أخرى.',
      done_title: 'تمت الإزالة من القائمة',
      done_body: 'تم محو البريد. عند تغيير الرأي، يمكن الانضمام مرة أخرى من serayae.me.',
      home: 'العودة إلى serayae.me',
      missing_title: 'هذا الرابط غير مكتمل',
      missing_body: 'يُرجى فتح الرابط من الرسالة مرة أخرى، أو مراسلة support@serayae.me لإتمام الإزالة.',
      other: 'English', otherLang: 'en'
    }
  };

  var params = new URLSearchParams(window.location.search);
  var token = params.get('t') || '';
  var lang = params.get('lang') === 'ar' || (params.get('lang') !== 'en' && /^ar\b/i.test(navigator.language || '')) ? 'ar' : 'en';
  var busy = false;

  function $(id) { return document.getElementById(id); }
  function show(state) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-state]'), function (el) {
      el.hidden = el.getAttribute('data-state') !== state;
    });
  }
  function render() {
    var c = COPY[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = c.title;
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) {
      var k = el.getAttribute('data-t');
      if (k === 'ask_button' && busy) { el.textContent = c.sending; return; }
      if (c[k] !== undefined) el.textContent = c[k];
    });
    var l = $('lang');
    l.textContent = c.other;
    l.setAttribute('lang', c.otherLang);
    l.setAttribute('hreflang', c.otherLang);
  }

  $('lang').addEventListener('click', function (e) {
    e.preventDefault();
    lang = lang === 'ar' ? 'en' : 'ar';
    render();
  });

  /* Server tokens are UUIDs; anything else is a mangled link. */
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    show('missing');
    render();
    return;
  }

  $('remove').addEventListener('click', function () {
    if (busy) return;
    busy = true;
    $('remove').disabled = true;
    $('error').hidden = true;
    render();
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);
    fetch(API_BASE + '/waitlist/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ token: token }),
      referrerPolicy: 'no-referrer',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      window.clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      token = '';
      try { window.history.replaceState(null, '', window.location.pathname + (lang === 'ar' ? '?lang=ar' : '')); } catch (e) { /* not fatal */ }
      show('done');
      var h = document.querySelector('[data-state="done"] h1');
      if (h) h.focus();
    }).catch(function () {
      window.clearTimeout(timer);
      $('error').hidden = false;
    }).then(function () {
      busy = false;
      $('remove').disabled = false;
      render();
    });
  });

  show('ask');
  render();
})();
