/**
 * Serayae — /get: one link to give anyone ("serayae.me/get").
 *
 * Sends a phone to its own store once Serayae is listed there; until then it
 * says plainly that the app is not in the stores yet and offers the waitlist.
 * It never guesses a store link: an unset entry is shown as "not yet", not
 * as a button that 404s. No network request, nothing stored.
 *
 * To go live: set the store URL below in a reviewed PR the day the listing is
 * public. Android's package is com.solrasafety.app.
 */
(function () {
  'use strict';

  var STORES = {
    ios: null,      // e.g. 'https://apps.apple.com/app/id0000000000'
    // Live since 6 Dec 2026 (founder decision): the current Google Play build.
    android: 'https://play.google.com/store/apps/details?id=com.solrasafety.app&pcampaignid=web_share'
  };

  function platform() {
    var ua = navigator.userAgent || '';
    if (/android/i.test(ua)) return 'android';
    // iPadOS 13+ reports itself as a Mac with touch.
    if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    return 'other';
  }

  var p = platform();
  var params = new URLSearchParams(window.location.search);
  var ref = params.get('ref');
  var safeRef = ref && /^[a-z0-9]{6,15}$/i.test(ref) ? ref.toLowerCase() : null;

  // A phone with a live listing goes straight there.
  if ((p === 'ios' || p === 'android') && STORES[p] && !params.has('stay')) {
    window.location.replace(STORES[p]);
    return;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var wait = document.getElementById('waitlist');
    if (wait && safeRef) wait.setAttribute('href', (document.documentElement.getAttribute('lang') === 'ar' ? '/ar/r/' : '/r/') + '?ref=' + encodeURIComponent(safeRef) + '#waitlist');
    ['ios', 'android'].forEach(function (k) {
      var a = document.getElementById('store-' + k);
      if (!a) return;
      if (STORES[k]) { a.setAttribute('href', STORES[k]); a.hidden = false; }
    });
    // The waitlist stays until the iPhone listing exists: it is the iPhone path.
    var soon = document.getElementById('soon');
    if (soon) soon.hidden = !!STORES.ios;
  });
})();
