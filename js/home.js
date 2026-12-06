/* serayae.me home: two motions, both opt-in and both skipped when the visitor asks
   for reduced motion. Without this file the page shows its finished state. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js-motion');

  // 1. Reveal: fade up once, as each section head enters the view (desktop only, in CSS).
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  Array.prototype.forEach.call(document.querySelectorAll('.rv'), function (el) { io.observe(el); });

  // 2. "Say it once": the sentence types itself, then the three logged lines arrive.
  var demo = document.querySelector('.demo');
  if (!demo) return;
  var target = demo.querySelector('[data-type]');
  var items = demo.querySelectorAll('.logged li');
  var full = target ? target.textContent : '';
  if (target) target.textContent = '';
  var caret = demo.querySelector('.caret');

  function finish() {
    demo.classList.remove('typing');
    Array.prototype.forEach.call(items, function (li, i) {
      li.style.transitionDelay = (120 + i * 140) + 'ms';
    });
    demo.classList.add('done');
  }

  function play() {
    demo.classList.add('typing');
    var i = 0;
    (function tick() {
      i += 1;
      if (target) target.textContent = full.slice(0, i);
      if (i < full.length) { window.setTimeout(tick, 34); } else { window.setTimeout(finish, 380); }
    })();
  }

  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { seen.disconnect(); play(); }
    });
  }, { threshold: 0.45 });
  seen.observe(demo);
  if (caret) caret.setAttribute('aria-hidden', 'true');
})();
