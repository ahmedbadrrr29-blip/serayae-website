/**
 * Serayae — the page a safety contact opens from a tracking link (V2Track).
 *
 * Someone shared a link during an SOS or a Safe Walk. This shows what the
 * backend says about it, and nothing more.
 *
 * Rules this file holds to:
 *   - The token never leaves this page except as the API path it has to be. It
 *     is not logged, not put in the DOM, not sent to analytics (there is none
 *     here). It stays in the address bar so a reload still works; the page's
 *     no-referrer policy and `noopener noreferrer` keep it from travelling.
 *   - Every string the API returns is inserted as text, never as HTML.
 *   - No freshness is claimed that the API does not provide. The location is
 *     the person's last known position with no timestamp, so this page says
 *     "last known location", never "live".
 *   - No map tiles, fonts or scripts from anyone else: a tile request would
 *     tell an outside server where this person is and that someone is
 *     watching. "Directions" opens the visitor's own maps app only when tapped.
 *   - Failure is never rendered as calm. If the status cannot be fetched, the
 *     page says so and offers a retry.
 *   - Emergency numbers follow where the VISITOR is (their time zone), from
 *     the same checked table as the app; anywhere else it says "your local
 *     emergency number" and dials 112. It never names a number we have not
 *     checked.
 *   - One language at a time (js/lang.js); Arabic is gender-neutral, numbers
 *     to dial stay in Latin digits.
 */
(function () {
  'use strict';

  // The API origin is FIXED and assigned exactly once (see
  // .github/scripts/check-api-origin.js). Never reintroduce an origin override:
  // #7 removed a `?api=` parameter that handed tracking tokens to any host.
  var API_BASE = 'https://serayae-api-01118af29270.herokuapp.com/api';

  var POLL_MS = 15000;          // how often to re-check while the page is open
  var POLL_CEILING_MS = 120000; // backoff ceiling after repeated failures

  var view = document.getElementById('view');
  var token = null;
  var timer = null;
  var failures = 0;
  var stopped = false;
  var last = null; // { kind, data } — re-rendered when the language changes

  var Lang = window.SerayaeLang || { get: function () { return 'en'; }, t: function (en) { return en; }, onChange: function () {} };
  function t(en, ar) { return Lang.t(en, ar); }
  function isAr() { return Lang.get() === 'ar'; }

  // ── emergency numbers (mirrors the app's utils/emergencyNumbers.ts) ─────────

  var EU = ['Vienna', 'Brussels', 'Sofia', 'Zagreb', 'Nicosia', 'Prague', 'Copenhagen', 'Tallinn', 'Helsinki', 'Paris',
    'Berlin', 'Athens', 'Budapest', 'Dublin', 'Rome', 'Riga', 'Vilnius', 'Luxembourg', 'Malta', 'Amsterdam', 'Warsaw',
    'Lisbon', 'Bucharest', 'Bratislava', 'Ljubljana', 'Madrid', 'Stockholm', 'Busingen', 'Mariehamn'];
  var EU_CODES = { Vienna: 'AT', Brussels: 'BE', Sofia: 'BG', Zagreb: 'HR', Nicosia: 'CY', Prague: 'CZ', Copenhagen: 'DK', Tallinn: 'EE',
    Helsinki: 'FI', Paris: 'FR', Berlin: 'DE', Busingen: 'DE', Athens: 'GR', Budapest: 'HU', Dublin: 'IE', Rome: 'IT', Riga: 'LV', Vilnius: 'LT',
    Luxembourg: 'LU', Malta: 'MT', Amsterdam: 'NL', Warsaw: 'PL', Lisbon: 'PT', Bucharest: 'RO', Bratislava: 'SK', Ljubljana: 'SI',
    Madrid: 'ES', Stockholm: 'SE', Mariehamn: 'FI' };
  var NUMBERS = {
    EG: { ambulance: '123', police: '122' },
    US: { ambulance: '911', police: '911' },
    CA: { ambulance: '911', police: '911' },
    GB: { ambulance: '999', police: '999' },
    SA: { ambulance: '997', police: '999' },
    AE: { ambulance: '998', police: '999' }
  };
  var FALLBACK_DIAL = '112';

  /** The visitor's country from their time zone, or null when we can't tell. */
  function viewerRegion() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return null; }
    if (tz === 'Africa/Cairo') return 'EG';
    if (tz === 'Asia/Riyadh') return 'SA';
    if (tz === 'Asia/Dubai') return 'AE';
    if (tz === 'Europe/London') return 'GB';
    var city = tz.split('/')[1];
    if (tz.indexOf('Europe/') === 0 && EU.indexOf(city) !== -1) return EU_CODES[city];
    if (tz === 'Atlantic/Canary') return 'ES';
    if (tz === 'Atlantic/Madeira' || tz === 'Atlantic/Azores') return 'PT';
    if (/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Whitehorse|Yellowknife|Iqaluit)$/.test(tz)) return 'CA';
    if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)$/.test(tz) || tz === 'Pacific/Honolulu') return 'US';
    return null;
  }

  function emergency() {
    var region = viewerRegion();
    var set = region && (NUMBERS[region] || (EU_CODES && Object.keys(EU_CODES).some(function (k) { return EU_CODES[k] === region; }) ? { ambulance: '112', police: '112' } : null));
    var country = null;
    if (set) {
      try { country = new Intl.DisplayNames([isAr() ? 'ar' : 'en'], { type: 'region' }).of(region); } catch (e) { country = region; }
    }
    return { known: !!set, ambulance: set ? set.ambulance : FALLBACK_DIAL, police: set ? set.police : FALLBACK_DIAL, country: country };
  }

  /** Dial numbers stay in Latin digits, isolated so Arabic text around them reads right. */
  function dial(n) { return '⁨' + n + '⁩'; }

  // ── helpers ────────────────────────────────────────────────────────────────

  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  /** Accepts /track/?t=<token> and /track/<token>, which is what the API mints. */
  function readToken() {
    var params = new URLSearchParams(window.location.search);
    var fromQuery = params.get('t');
    if (fromQuery && UUID_RE.test(fromQuery)) return fromQuery;
    var segments = window.location.pathname.split('/').filter(Boolean);
    var lastSeg = segments[segments.length - 1];
    if (lastSeg && UUID_RE.test(lastSeg)) return lastSeg;
    return null;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  var SVG = 'http://www.w3.org/2000/svg';
  /** Phosphor (regular) path data, drawn inline: no icon font, no request. */
  var ICON = {
    pin: 'M128,64a40,40,0,1,0,40,40A40,40,0,0,0,128,64Zm0,64a24,24,0,1,1,24-24A24,24,0,0,1,128,128Zm0-112a88.1,88.1,0,0,0-88,88c0,31.4,14.51,64.68,42,96.25a254.19,254.19,0,0,0,41.45,38.3,8,8,0,0,0,9.18,0A254.19,254.19,0,0,0,174,200.25c27.45-31.57,42-64.85,42-96.25A88.1,88.1,0,0,0,128,16Zm0,206c-16.53-13-72-60.75-72-118a72,72,0,0,1,144,0C200,161.23,144.53,209,128,222Z',
    phone: 'M222.37,158.46l-47.11-21.11-.13-.06a16,16,0,0,0-15.17,1.4,8.12,8.12,0,0,0-.75.56L134.87,160c-15.42-7.49-31.34-23.29-38.83-38.51l20.78-24.71c.2-.25.39-.5.57-.77a16,16,0,0,0,1.32-15.06l0-.12L97.54,33.64a16,16,0,0,0-16.62-9.52A56.26,56.26,0,0,0,32,80c0,79.4,64.6,144,144,144a56.26,56.26,0,0,0,55.88-48.92A16,16,0,0,0,222.37,158.46ZM176,208A128.14,128.14,0,0,1,48,80,40.2,40.2,0,0,1,82.87,40a.61.61,0,0,0,0,.12l21,47L83.2,111.86a6.13,6.13,0,0,0-.57.77,16,16,0,0,0-1,15.7c9.06,18.53,27.73,37.06,46.46,46.11a16,16,0,0,0,15.75-1.14,8.44,8.44,0,0,0,.74-.56L168.89,152l47,21.05h0s.08,0,.11,0A40.21,40.21,0,0,1,176,208Z',
    nav: 'M237.33,106.21,61.41,41l-.16-.05A16,16,0,0,0,40.9,61.25a1,1,0,0,0,.05.16l65.26,175.92A15.77,15.77,0,0,0,121.28,248h.3a15.77,15.77,0,0,0,15-11.29l.06-.2,21.84-78,78-21.84.2-.06a16,16,0,0,0,.62-30.38ZM149.84,144.3a8,8,0,0,0-5.54,5.54L121.3,232l-.06-.17L56,56l175.82,65.22.16.06Z',
    retry: 'M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z'
  };
  function icon(name, color) {
    var s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 256 256');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', ICON[name]);
    p.setAttribute('fill', color || 'currentColor');
    s.appendChild(p);
    return s;
  }

  function clear() { while (view.firstChild) view.removeChild(view.firstChild); }

  function pill(text, variant) {
    var p = el('p', 'pill ' + (variant || ''));
    p.appendChild(el('span', 'dot'));
    p.appendChild(el('span', null, text));
    return p;
  }

  function facts(pairs) {
    var dl = el('dl', 'facts');
    pairs.forEach(function (pair) {
      if (pair[1] === null || pair[1] === undefined || pair[1] === '') return;
      var row = el('div');
      row.appendChild(el('dt', null, pair[0]));
      row.appendChild(el('dd', null, pair[1]));
      dl.appendChild(row);
    });
    return dl;
  }

  function num(n) {
    try { return new Intl.NumberFormat(isAr() ? 'ar-EG' : 'en-US').format(n); } catch (e) { return String(n); }
  }

  /** "11:42" in the visitor's clock (Arabic-Indic digits in Arabic), or null. */
  function clockTime(iso) {
    if (typeof iso !== 'string') return null;
    var d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    try { return d.toLocaleTimeString(isAr() ? 'ar-EG' : undefined, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return d.toTimeString().slice(0, 5); }
  }

  function duration(seconds) {
    if (typeof seconds !== 'number' || !isFinite(seconds) || seconds <= 0) return null;
    var mins = Math.floor(seconds / 60);
    if (mins < 1) return t('under a minute', 'أقل من دقيقة');
    if (mins < 60) return isAr() ? num(mins) + ' دقيقة' : mins + (mins === 1 ? ' minute' : ' minutes');
    var hrs = Math.floor(mins / 60), rem = mins % 60;
    return isAr()
      ? num(hrs) + ' ساعة' + (rem ? ' و' + num(rem) + ' دقيقة' : '')
      : hrs + (hrs === 1 ? ' hour' : ' hours') + (rem ? ' ' + rem + ' min' : '');
  }

  /** Emergency types, named the way a parent would say them. */
  var TYPE_LABEL = {
    FALL: ['Possible fall', 'احتمال سقوط'],
    MEDICAL: ['Medical', 'حالة طبية'],
    CHRONIC: ['Health episode', 'نوبة صحية'],
    HARASSMENT: ['Harassment', 'تحرّش'],
    SEXUAL_ABUSE: ['Harassment', 'تحرّش'],
    FOLLOWING: ['Being followed', 'تعرّض للملاحقة'],
    SOS: ['SOS', 'نداء استغاثة']
  };

  function button(cls, label, iconName, href) {
    var b = el(href ? 'a' : 'button', 'btn ' + cls);
    if (href) { b.href = href; } else { b.type = 'button'; }
    if (iconName) b.appendChild(icon(iconName));
    b.appendChild(el('span', null, label));
    return b;
  }

  function directions(loc) {
    var a = button('btn-primary', t('Directions', 'الاتجاهات'), 'nav',
      'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(loc.lat + ',' + loc.lng));
    a.target = '_blank';
    // noreferrer matters: without it the token travels to Google in the Referer.
    a.rel = 'noopener noreferrer';
    return a;
  }

  /** "Call 123" and, where police is a different number, "Police 122". */
  function emergencyButtons(container) {
    var e = emergency();
    container.appendChild(button('btn-soft', t('Call ', 'اتصال بـ ') + dial(e.ambulance), 'phone', 'tel:' + e.ambulance));
    if (e.police !== e.ambulance) container.appendChild(button('btn-soft', t('Police ', 'الشرطة ') + dial(e.police), 'phone', 'tel:' + e.police));
  }

  function emergencyLine() {
    var e = emergency();
    if (!e.known) return t('Emergency: your local emergency number (112 works on most mobile networks).', 'الطوارئ: رقم الطوارئ المحلي (يعمل ' + dial('112') + ' على معظم شبكات الهاتف المحمول).');
    if (e.police !== e.ambulance) {
      return t('Emergency numbers where you are (' + e.country + '): ambulance ' + e.ambulance + ', police ' + e.police + '.',
        'أرقام الطوارئ في ' + e.country + ': الإسعاف ' + dial(e.ambulance) + '، الشرطة ' + dial(e.police) + '.');
    }
    return t('Emergency number where you are (' + e.country + '): ' + e.ambulance + '.', 'رقم الطوارئ في ' + e.country + ': ' + dial(e.ambulance) + '.');
  }

  function finePrint() {
    view.appendChild(el('p', 'fine', t('No sign-in. Only people with this link can see it.', 'بلا تسجيل دخول. يظهر فقط لمن لديه الرابط.')));
  }

  // ── render states ──────────────────────────────────────────────────────────

  function renderActive(data) {
    clear();
    view.setAttribute('aria-busy', 'false');
    var isEmergency = data.type === 'emergency';
    var name = typeof data.userName === 'string' && data.userName.trim() ? data.userName.trim() : t('Someone', 'شخص');
    var first = name.split(' ')[0];
    var loc = data.lastLocation && typeof data.lastLocation.lat === 'number' && typeof data.lastLocation.lng === 'number' ? data.lastLocation : null;
    var noLocation = isEmergency && data.locationUnavailable === true;

    if (isEmergency) {
      view.appendChild(pill(t('SOS in progress', 'نداء استغاثة جارٍ'), 'is-alarm'));
      view.appendChild(el('h1', null, t(name + ' pressed SOS', 'نداء استغاثة من ' + name)));
      var sent = clockTime(data.startedAt);
      view.appendChild(el('p', 'sub', sent
        ? t('At ' + sent + ' · shared this link with you', 'الساعة ' + sent + ' · تمت مشاركة هذا الرابط معك')
        : t('Shared this link with you', 'تمت مشاركة هذا الرابط معك')));
    } else {
      view.appendChild(data.escalated === true
        ? pill(t('Missed a check-in', 'لم يتم التأكيد في الموعد'), 'is-warn')
        : pill(t('Safe Walk in progress', 'مشوار آمن جارٍ'), 'is-live'));
      view.appendChild(el('h1', null, t(name + ' is on a Safe Walk', 'مشوار آمن جارٍ لـ ' + name)));
      var remaining = duration(data.timeRemaining);
      view.appendChild(el('p', 'sub', remaining
        ? t('Expected back in ' + remaining, 'العودة المتوقعة خلال ' + remaining)
        : t('Shared this link with you', 'تمت مشاركة هذا الرابط معك')));
    }

    // Where they are: last known, never "live".
    var place = el('div', 'place');
    var pin = el('span', 'pin' + (isEmergency ? '' : ' calm'));
    pin.appendChild(icon('pin', isEmergency ? '#C8402A' : '#1E5C4C'));
    place.appendChild(pin);
    var txt = el('div');
    if (loc) {
      txt.appendChild(el('b', null, t('Last known location', 'آخر موقع معروف')));
      txt.appendChild(el('span', null, t('Updates every 15 seconds while this page is open', 'يتحدث كل ١٥ ثانية ما دامت الصفحة مفتوحة')));
    } else if (noLocation) {
      txt.appendChild(el('b', null, t('No location yet', 'لا يتوفر موقع بعد')));
      txt.appendChild(el('span', null, t('Their phone could not get one when the SOS was sent. Calling them is the fastest way to reach them.',
        'تعذّر على الهاتف تحديد الموقع عند إطلاق النداء. الاتصال المباشر هو أسرع وسيلة للوصول.')));
    } else {
      txt.appendChild(el('b', null, t('Location not shared', 'الموقع غير مُشارَك')));
      txt.appendChild(el('span', null, t('Serayae has no position to show for this link.', 'لا يوجد لدى Serayae موقع لعرضه لهذا الرابط.')));
    }
    place.appendChild(txt);
    view.appendChild(place);

    var rows = [];
    if (isEmergency) {
      var type = TYPE_LABEL[data.emergencyType];
      if (type) rows.push([t('Type', 'النوع'), t(type[0], type[1])]);
      // Only helpers who said "I'm going" are counted. Zero is said plainly:
      // an empty row lets someone assume help is already moving.
      if (noLocation && data.responderCount === 0) {
        rows.push([t('Helpers', 'المساعدون'), t('Not asked yet: no location', 'لم يتم الطلب بعد: لا يوجد موقع')]);
      } else if (typeof data.responderCount === 'number') {
        var n = data.responderCount;
        rows.push([t('Helpers', 'المساعدون'), n === 0
          ? t('None on the way yet', 'لا يوجد مساعد في الطريق بعد')
          : t(n === 1 ? '1 verified helper on the way' : n + ' verified helpers on the way', n === 1 ? 'مساعد موثّق في الطريق' : num(n) + ' مساعدين موثّقين في الطريق')]);
      }
    } else if (data.escalated === true) {
      rows.push([t('Check-in', 'التأكيد'), t('Missed', 'لم يتم في الموعد')]);
    }
    if (rows.length) view.appendChild(facts(rows));

    var btns = el('div', 'btns');
    if (loc) btns.appendChild(directions(loc));
    if (isEmergency) emergencyButtons(btns);
    view.appendChild(btns);

    if (isEmergency) view.appendChild(el('p', 'note', emergencyLine()));
    view.appendChild(el('p', 'note', isEmergency
      ? t('The link stops working when ' + first + ' turns it off, or 24 hours after the SOS ends.', 'يتوقف الرابط عند إيقاف المشاركة، أو بعد ٢٤ ساعة من انتهاء النداء.')
      : t('The link stops working when ' + first + ' turns it off or the walk ends.', 'يتوقف الرابط عند إيقاف المشاركة أو انتهاء المشوار.')));
    finePrint();
  }

  function renderOver() {
    stop();
    clear();
    view.setAttribute('aria-busy', 'false');
    view.appendChild(pill(t('No longer active', 'لم يعد نشطًا'), 'is-over'));
    view.appendChild(el('h1', null, t('This link has been turned off', 'تم إيقاف هذا الرابط')));
    view.appendChild(el('p', 'lede', t('Sharing was stopped, or the link reached its time limit. Nothing is wrong on your end.',
      'تم إيقاف المشاركة، أو انتهت مدة الرابط. لا توجد مشكلة من جهتك.')));
    view.appendChild(el('p', 'lede', t('If you are worried, contact them directly, or call the emergency number if you think they are in danger.',
      'عند القلق، التواصل المباشر هو الأفضل، أو الاتصال برقم الطوارئ عند الشك في وجود خطر.')));
    var btns = el('div', 'btns');
    emergencyButtons(btns);
    view.appendChild(btns);
    view.appendChild(el('p', 'note', emergencyLine()));
  }

  function renderUnknown() {
    stop();
    clear();
    view.setAttribute('aria-busy', 'false');
    view.appendChild(pill(t('Link not recognised', 'رابط غير معروف'), 'is-over'));
    view.appendChild(el('h1', null, t('We can’t find this link', 'تعذّر العثور على هذا الرابط')));
    view.appendChild(el('p', 'lede', t('It may have been copied incompletely, or it is not a Serayae tracking link. Ask the person to share it again.',
      'ربما تم نسخ الرابط بشكل ناقص، أو أنه ليس رابط تتبّع من Serayae. يمكن طلب مشاركته مرة أخرى.')));
    var btns = el('div', 'btns');
    btns.appendChild(button('btn-soft', t('Go to serayae.me', 'الذهاب إلى serayae.me'), null, '/'));
    view.appendChild(btns);
  }

  function renderError() {
    clear();
    view.setAttribute('aria-busy', 'false');
    view.appendChild(pill(t('Status unavailable', 'الحالة غير متاحة'), 'is-warn'));
    view.appendChild(el('h1', null, t('We can’t reach Serayae right now', 'تعذّر الوصول إلى Serayae الآن')));
    view.appendChild(el('p', 'lede', t('This does not mean the person is safe, and it does not mean they are not. We cannot confirm their status from here.',
      'هذا لا يعني أن الشخص بأمان، ولا يعني العكس. لا يمكن تأكيد الحالة من هنا.')));
    view.appendChild(el('p', 'lede', t('If you are worried, contact them directly, or call the emergency number.',
      'عند القلق، التواصل المباشر هو الأفضل، أو الاتصال برقم الطوارئ.')));
    var btns = el('div', 'btns');
    var retry = button('btn-primary', t('Try again', 'إعادة المحاولة'), 'retry');
    retry.addEventListener('click', function () { failures = 0; load(true); });
    btns.appendChild(retry);
    emergencyButtons(btns);
    view.appendChild(btns);
    view.appendChild(el('p', 'note', emergencyLine()));
  }

  function render(kind, data) {
    last = { kind: kind, data: data };
    if (kind === 'active') renderActive(data);
    else if (kind === 'over') renderOver();
    else if (kind === 'unknown') renderUnknown();
    else renderError();
  }

  Lang.onChange(function () { if (last) render(last.kind, last.data); });

  // ── fetching ───────────────────────────────────────────────────────────────

  function schedule() {
    if (stopped) return;
    clearTimeout(timer);
    // Back off when the API is failing so a page left open on a locked phone
    // does not hammer a struggling backend.
    var delay = failures > 0 ? Math.min(POLL_MS * Math.pow(2, failures), POLL_CEILING_MS) : POLL_MS;
    timer = setTimeout(function () { load(false); }, delay);
  }

  function stop() {
    stopped = true;
    clearTimeout(timer);
  }

  function load(isManual) {
    if (stopped && !isManual) return;
    if (isManual) { stopped = false; }

    var url = API_BASE + '/guardian/track/' + encodeURIComponent(token);

    fetch(url, { method: 'GET', credentials: 'omit', cache: 'no-store' })
      .then(function (res) {
        return res.json().catch(function () { return null; }).then(function (body) {
          return { status: res.status, body: body };
        });
      })
      .then(function (result) {
        var status = result.status;
        var body = result.body || {};
        if (status === 200 && body.success && body.data) {
          failures = 0;
          render('active', body.data);
          schedule();
          return;
        }
        if (status === 410) {
          // Revoked and expired both answer 410; what to do is the same.
          render('over');
          return;
        }
        if (status === 404 || status === 400) {
          // Only OUR api says "no such link" (success:false + error string). A
          // 404 from anything else means we never reached the API, and calling
          // the link bad when the service is down is the false calm this page
          // exists to avoid.
          if (body && body.success === false && typeof body.error === 'string') {
            render('unknown');
            return;
          }
          throw new Error('404 from something that is not the Serayae api');
        }
        throw new Error('unexpected status ' + status);
      })
      .catch(function () {
        failures += 1;
        render('error');
        // Keep trying: a contact may leave this open while the network returns.
        schedule();
      });
  }

  // ── boot ───────────────────────────────────────────────────────────────────

  token = readToken();
  if (!token) {
    render('unknown');
    return;
  }
  load(true);

  // Do not poll a page nobody is looking at; refresh immediately when they
  // come back, since a stale emergency status is worse than none.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearTimeout(timer);
    } else if (!stopped) {
      load(false);
    }
  });
})();
