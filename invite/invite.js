/**
 * Serayae — safety-contact invite handoff (V2InviteWeb).
 *
 * The page is already complete and readable with JavaScript switched off. All
 * this file does is take the invite token out of the URL and turn it into
 * something the phone can act on.
 *
 * Rules this file holds to:
 *   - It makes NO network request while loading, and exactly ONE ever: the
 *     opt-out, and only when the visitor presses the button herself. That request
 *     sends nothing but the token already in her own URL, and the API answers the
 *     same 200 for every token, real or invented — so the page still cannot be
 *     used to ask "is this token real?" or "is this number registered?", which is
 *     the property that matters. Review round 1 (I2) asked for a way out of the
 *     invite SMS that some code actually implements; this is it.
 *   - The token is never logged and never handed to a third party. It goes into
 *     the deep link, and into the opt-out request to Serayae's own API, nowhere
 *     else.
 *   - The token is stripped from the address bar after it is read, so it does
 *     not survive in a screenshot, a shared tab, or the browser's own history
 *     suggestions.
 *   - It never claims the app opened. Auto-redirecting into a custom scheme and
 *     then showing "opening…" forever is how these pages usually lie; the button
 *     stays a button and says what it is.
 */
(function () {
  'use strict';

  /**
   * Referral tokens are cuids as minted by the backend (`cuid()` on
   * `Referral.token` — not `Referral.code`, which does not exist) — lower-case
   * alphanumeric, starting with 'c', around 25
   * characters. The bound is deliberately loose on length and strict on
   * alphabet, so a token format change does not silently break the page while
   * still refusing anything with a slash, a dot, a colon or a space in it that
   * could escape the deep link or the href.
   */
  var TOKEN_RE = /^[a-z0-9]{16,64}$/i;

  /**
   * Ambassador referral codes are the OTHER thing that arrives here: minted by
   * POST /api/ambassador/referral as `userId.slice(0, 8)` — the first 8
   * characters of a cuid, so the same lower-case alphanumeric alphabet as the
   * guardian tokens, just short. 6-15 keeps a little slack around today's 8
   * without ever overlapping the guardian range, so length alone decides which
   * view the visitor gets.
   */
  var CODE_RE = /^[a-z0-9]{6,15}$/i;

  var SCHEME = 'serayae://invite/';

  /** One language at a time (js/lang.js); English if that script is missing. */
  var Lang = window.SerayaeLang || { t: function (en) { return en; } };
  function t(en, ar) { return Lang.t(en, ar); }

  /**
   * Accepts /invite/?t=<value> and /invite/<value>, and classifies by shape:
   * returns { kind: 'guardian' | 'referral', value } or null.
   */
  function readToken() {
    function classify(raw) {
      if (!raw) return null;
      if (TOKEN_RE.test(raw)) return { kind: 'guardian', value: raw };
      if (CODE_RE.test(raw)) return { kind: 'referral', value: raw.toLowerCase() };
      return null;
    }

    var fromQuery = classify(new URLSearchParams(window.location.search).get('t'));
    if (fromQuery) return fromQuery;

    var segments = window.location.pathname.split('/').filter(Boolean);
    var last = segments[segments.length - 1];
    if (last && last !== 'invite') return classify(last);

    return null;
  }

  /**
   * The ambassador referral landing. The visitor was invited to JOIN, not to
   * be a guardian, so the guardian view (SMS one-time-code redemption) is
   * hidden and the referral view shown instead. Attribution survives two ways,
   * neither of them a network request: the code is kept in localStorage (best
   * effort — storage can be unavailable) and appended as ?ref=<code> to the
   * waitlist link, where the home page persists it again.
   */
  function showReferralView(code) {
    var guardianView = document.getElementById('view');
    var referralView = document.getElementById('referralView');
    if (!referralView) return;

    if (guardianView) guardianView.hidden = true;
    referralView.hidden = false;
    document.title = t('You were invited \u00b7 Serayae', 'دعوة للانضمام \u00b7 Serayae');

    var echo = document.getElementById('refCodeEcho');
    if (echo) echo.textContent = code;

    // The V5 referral landing (W5Referral), in the visitor's language.
    var ar = !!(document.documentElement && document.documentElement.getAttribute('lang') === 'ar');
    var landing = (ar ? '/ar/r/' : '/r/') + '?ref=' + encodeURIComponent(code);
    var cta = document.getElementById('getSerayae');
    if (cta) cta.setAttribute('href', landing);

    try {
      window.localStorage.setItem('serayae.ref', code);
    } catch (err) {
      // Storage unavailable (private mode, iframe). The ?ref= link still
      // carries the code, so nothing is silently lost — and we never pretend
      // more was saved than was.
    }

    // Go straight to the referral landing; this view stays as the fallback.
    if (typeof window.location.replace === 'function') window.location.replace(landing);
  }

  /**
   * Take the token out of the visible URL. `replaceState` leaves no history
   * entry, so Back still works the way the visitor expects.
   */
  function scrubUrl() {
    try {
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', '/invite/');
      }
    } catch (err) {
      // A sandboxed or file:// context refuses replaceState. Nothing here is
      // worth breaking the page over.
    }
  }

  /**
   * The API origin is FIXED and assigned exactly once, for the same reason
   * track.js fixes it: #7 removed a `?api=` override that let a crafted link
   * repoint the origin with no script execution needed.
   * .github/scripts/check-api-origin.js enforces the single assignment.
   */
  var API_BASE = 'https://serayae-api-01118af29270.herokuapp.com/api';

  /**
   * The opt-out. Sends the token the visitor is already holding.
   *
   * Success is claimed ONLY on a 2xx. Anything else — non-2xx, DNS failure,
   * offline — says plainly that nothing was changed and offers a retry. An
   * earlier version of this function showed one confirmation whatever came
   * back; see the note inside the click handler for why that was removed.
   */
  function wireOptOut(currentToken) {
    var button = document.getElementById('stopInvites');
    var result = document.getElementById('stopResult');
    if (!button || !result) return;

    button.addEventListener('click', function () {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.textContent = t('Sending…', 'جارٍ الإرسال…');

      /*
       * Review round 2, site edit 3: the round-1 version was `.then(done, done)`
       * with a single message reading "Done. This number will not receive further
       * guardian invitations." It said that on a 404, on a 500, on a DNS failure,
       * and — because `POST /referrals/invite-stop` does not exist in production
       * until the backend change ships — on every press until then. A button that
       * always says it worked is the same defect class as the dispatch copy this
       * week was spent removing.
       *
       * So: success is reported only on a 2xx, it claims exactly what the backend
       * does (this sender, for about six months, invite still valid), and anything
       * else says plainly that the request did not go through and offers the retry.
       */
      var succeeded = function () {
        result.textContent = t(
          'We have asked to stop these messages. Invitations from the person who ' +
          'invited you should stop within a few minutes, for about six months. The ' +
          'link you were sent still works if you change your mind.',
          'تم طلب إيقاف هذه الرسائل. يُفترض أن تتوقف دعوات صاحب الدعوة خلال دقائق، ' +
          'لمدة ستة أشهر تقريبًا. ويبقى الرابط صالحًا عند تغيير الرأي.');
        result.className = 'result ok';
        result.hidden = false;
        button.removeAttribute('aria-busy');
        button.textContent = t('Request sent', 'تم إرسال الطلب');
      };

      var failed = function () {
        result.textContent = t(
          'We could not reach Serayae just now, so nothing has been changed. ' +
          'Please try again in a moment. Ignoring the message also works: an ' +
          'invitation that is never confirmed grants nobody anything.',
          'تعذّر الوصول إلى Serayae الآن، ولم يتغيّر شيء. المحاولة ممكنة بعد لحظات. ' +
          'وتجاهل الرسالة كافٍ أيضًا: الدعوة غير المؤكدة لا تمنح أحدًا أي صلاحية.');
        result.className = 'result warn';
        result.hidden = false;
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.textContent = t('Try again', 'إعادة المحاولة');
      };

      try {
        window
          .fetch(API_BASE + '/referrals/invite-stop', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: currentToken || '' }),
            // No cookies, no credentials: this endpoint needs no identity.
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
          })
          .then(function (response) {
            // The server answers identically for a known and an unknown token, by
            // design, so a 2xx is all there is to read — and all we claim.
            if (response && response.ok) succeeded();
            else failed();
          }, failed)
          .catch(failed);
      } catch (err) {
        failed();
      }
    });
  }

  var read = readToken();
  var token = read && read.kind === 'guardian' ? read.value : null;
  var referralCode = read && read.kind === 'referral' ? read.value : null;
  var openApp = document.getElementById('openApp');

  /*
   * Published for redeem.js, which runs after this file and needs the token that
   * `scrubUrl()` is about to remove from the address bar. Same page, same origin,
   * same token she is already holding — it is not exposed anywhere new, and it is
   * still never logged and never sent to a third party. `token` is null for an
   * ambassador referral, so redeem.js wires nothing on that view.
   */
  window.SERAYAE_INVITE = { token: token, referralCode: referralCode };

  if (referralCode) {
    showReferralView(referralCode);
    scrubUrl();
  } else if (token) {
    if (openApp) {
      openApp.setAttribute('href', SCHEME + encodeURIComponent(token));
    }
    wireOptOut(token);
    scrubUrl();
  } else if (openApp) {
    wireOptOut(null);
    /*
     * No usable token — someone opened /invite/ directly, or the link was
     * truncated by a messaging app. Say that, rather than offering a button
     * that opens the app to nothing.
     */
    openApp.setAttribute('href', '/#waitlist');
    openApp.textContent = t('This invite link is incomplete', 'رابط الدعوة هذا غير مكتمل');
    openApp.setAttribute('aria-disabled', 'true');

    var note = document.createElement('p');
    note.className = 'result warn';
    note.textContent = t(
      'Open the full link from the message you received; some apps cut long links short. ' +
        'The invite itself is still valid.',
      'يلزم فتح الرابط كاملًا من الرسالة المستلَمة، فبعض التطبيقات تقصّ الروابط الطويلة. ' +
        'والدعوة نفسها ما زالت صالحة.');
    openApp.parentNode.insertBefore(note, openApp.nextSibling);
  }
})();
