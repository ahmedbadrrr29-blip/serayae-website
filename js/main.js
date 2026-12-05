/* serayae.me V5: the iPhone waitlist dialog (W5Waitlist) and the invite-code
   handoff. No third-party script, no tracking. */
(function () {
  'use strict';

  /* The one waitlist lives in Serayae's own database (backend /api/waitlist,
     founder decision 26 Nov 2026). The origin is checked by
     .github/scripts/check-api-origin.js. */
  var API_BASE = 'https://serayae-api-01118af29270.herokuapp.com/api';
  var WL_ENDPOINT = API_BASE + '/waitlist/join';
  var WL_TIMEOUT = 8000;
  var KEY = 'serayae.waitlist';
  var REF_KEY = 'serayae.ref';

  var memory = {};
  var store = {
    get: function (k) {
      try { var s = window.localStorage; if (s) return s.getItem(k); } catch (e) { /* blocked */ }
      return Object.prototype.hasOwnProperty.call(memory, k) ? memory[k] : null;
    },
    set: function (k, v) {
      memory[k] = v;
      try { var s = window.localStorage; if (s) s.setItem(k, v); } catch (e) { /* blocked */ }
    }
  };

  /* ── invite-code handoff ──
     /invite/<code> and /get send people here or to /r/ with ?ref=<code>. The
     code stays on this device so it still counts if they join later. It is
     never sent anywhere from this site. */
  (function persistReferralCode() {
    try {
      var ref = new URLSearchParams(window.location.search).get('ref');
      if (ref && /^[a-z0-9]{6,15}$/i.test(ref)) store.set(REF_KEY, ref.toLowerCase());
    } catch (e) { /* nothing to keep */ }
  })();

  var dialog = document.getElementById('waitlist');
  if (!dialog) return;
  var lang = document.documentElement.getAttribute('lang') === 'ar' ? 'ar' : 'en';
  var form = dialog.querySelector('form');
  var input = dialog.querySelector('input[type=email]');
  var err = dialog.querySelector('[data-err]');
  var submit = dialog.querySelector('button[type=submit]');
  var doneEmail = dialog.querySelector('[data-email]');
  var opener = null;

  function show(state) {
    var panes = dialog.querySelectorAll('[data-state]');
    for (var i = 0; i < panes.length; i++) panes[i].hidden = panes[i].getAttribute('data-state') !== state;
    var focus = dialog.querySelector('[data-state="' + state + '"] [data-focus]');
    if (focus) window.setTimeout(function () { focus.focus(); }, 30);
  }

  function remembered() {
    try { var r = JSON.parse(store.get(KEY) || 'null'); return r && r.email ? r : null; } catch (e) { return null; }
  }

  function open(ev) {
    if (ev) ev.preventDefault();
    opener = document.activeElement;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    show(remembered() ? 'already' : 'form');
  }

  function close() {
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
  }

  dialog.addEventListener('close', function () {
    if (window.location.hash === '#waitlist') {
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
    if (opener && typeof opener.focus === 'function') opener.focus();
  });
  dialog.addEventListener('click', function (ev) { if (ev.target === dialog) close(); });
  var closers = dialog.querySelectorAll('[data-close]');
  for (var c = 0; c < closers.length; c++) closers[c].addEventListener('click', close);
  var retry = dialog.querySelector('[data-retry]');
  if (retry) retry.addEventListener('click', function () { show('form'); });

  var links = document.querySelectorAll('a[href="#waitlist"]');
  for (var i = 0; i < links.length; i++) links[i].addEventListener('click', open);
  if (window.location.hash === '#waitlist') open();

  function join(email, locale) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (ctrl) ctrl.abort(); }, WL_TIMEOUT);
    return fetch(WL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ p_email: email, p_locale: locale }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      window.clearTimeout(timer);
      if (!res.ok) { var e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
      return true;
    }, function (e) { window.clearTimeout(timer); throw e; });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (submit.disabled) return;
    var email = (input.value || '').trim();
    err.hidden = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      err.textContent = err.getAttribute('data-invalid');
      err.hidden = false;
      input.focus();
      return;
    }
    var picked = form.querySelector('input[name=locale]:checked');
    var locale = picked ? picked.value : lang;
    submit.disabled = true;
    join(email, locale).then(function () {
      store.set(KEY, JSON.stringify({ email: email, at: Date.now() }));
      if (doneEmail) doneEmail.textContent = email;
      show('done');
    }, function (e) {
      if (e && e.status === 400) {
        err.textContent = err.getAttribute('data-invalid');
        err.hidden = false;
        input.focus();
        return;
      }
      show('failed');
    }).then(function () { submit.disabled = false; });
  });
})();
