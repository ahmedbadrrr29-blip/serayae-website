/* serayae.me home motion, "Clearing".
   Two pinned scenes (the hero fog lifting, the week of fragments turning into
   one logged sentence); everything else reveals once and stays.
   Without GSAP, or with reduce motion on, the page shows its complete still
   version (html.still). No tracking, no network requests. */
(function () {
  'use strict';
  var root = document.documentElement;

  // The top bar firms up once the page moves, so it stays readable over photos.
  var bar = document.getElementById('bar');
  function onScroll() { if (bar) bar.classList.toggle('solid', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !window.gsap || !window.ScrollTrigger) { root.classList.add('still'); return; }

  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  root.classList.add('motion');
  var BREATH = 'sine.inOut';
  var small = function () { return window.innerWidth < 900; };

  /* 1. Hero: headline settles out of the mist, the scene breathes,
        and scrolling lifts the fog into clear sky. */
  gsap.from('.hero .ln', { opacity: 0, y: 24, filter: 'blur(12px)', duration: 0.9, stagger: 0.15, ease: 'power2.out', delay: 0.1 });
  gsap.from(['.hero-sub', '.hero .ctas'], { opacity: 0, y: 24, filter: 'blur(12px)', duration: 0.9, stagger: 0.12, ease: 'power2.out', delay: 0.45 });
  gsap.to('.sky', { scale: 1.03, duration: 2, repeat: -1, yoyo: true, ease: BREATH });

  var hero = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.hero', start: 'top top', pin: '.hero-pin', scrub: 0.8,
      end: function () { return '+=' + Math.round(window.innerHeight * (small() ? 1 : 1.5)); },
      invalidateOnRefresh: true
    }
  });
  hero
    .to('.fog .f1', { opacity: 0, xPercent: -35, yPercent: -12 }, 0)
    .to('.fog .f2', { opacity: 0, xPercent: 35, yPercent: -18 }, 0.05)
    .to('.fog .f3', { opacity: 0, yPercent: 30 }, 0.1)
    .to('.sky-img', { filter: 'blur(0px) saturate(1) brightness(1)', scale: 1 }, 0)
    .to('.scrim', { opacity: 1 }, 0.25)
    .to(['.hero-copy', '.hero .link-soft'], { color: '#ffffff' }, 0.2)
    .to('.hero-sub', { color: 'rgba(255,255,255,0.9)' }, 0.2)
    .to('.hero-hint', { opacity: 0, duration: 0.2 }, 0)
    .to({}, { duration: 0.25 });

  /* 2. The week: fragments drift in fog; one sentence is typed;
        the fragments dissolve and the logged chips land one by one. */
  var typed = document.querySelector('.typed');
  var full = typed ? typed.getAttribute('data-text') : '';
  var t = { n: 0 };
  if (typed) typed.textContent = '';
  gsap.set('.swap .b', { opacity: 0, filter: 'blur(12px)', y: 24 });
  gsap.set('.chips li', { opacity: 0, filter: 'blur(12px)', y: 24 });
  gsap.set('.note', { opacity: 0 });

  var week = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.week', start: 'top top', pin: '.week-pin', scrub: 0.8,
      end: function () { return '+=' + Math.round(window.innerHeight * (small() ? 1 : 1.6)); },
      invalidateOnRefresh: true
    }
  });
  week
    .to('.fragments span', { y: function (i, el) { return parseFloat(getComputedStyle(el).getPropertyValue('--d')) * 3 || 0; }, duration: 0.45 }, 0)
    .to(t, { n: full.length, duration: 0.3, onUpdate: function () { if (typed) typed.textContent = full.slice(0, Math.round(t.n)); } }, 0.15)
    .to('.fragments span', { opacity: 0, filter: 'blur(16px)', duration: 0.15, stagger: 0.015 }, 0.48)
    .to('.swap .a', { opacity: 0, filter: 'blur(12px)', y: -24, duration: 0.12 }, 0.5)
    .to('.swap .b', { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.14, ease: BREATH }, 0.58)
    .to('.chips li', { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.12, stagger: 0.07, ease: BREATH }, 0.64)
    .to('.week', { backgroundColor: '#F6F9F7', duration: 0.35 }, 0.55)
    .to('.note', { opacity: 1, duration: 0.1 }, 0.86)
    .to({}, { duration: 0.1 });

  /* Fog to focus for everything else: once, and it stays. */
  gsap.set('.rise', { opacity: 0, y: 24, filter: 'blur(12px)' });
  ST.batch('.rise', {
    start: 'top 88%', once: true,
    onEnter: function (els) { gsap.to(els, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, stagger: 0.12, ease: BREATH, overwrite: true }); }
  });

  /* 3. Energy: the day plays once. A shower and a walk spend points,
        a rest break gives two back. */
  var card = document.querySelector('.ecard');
  if (card) {
    var rows = card.querySelectorAll('.plan li');
    var fill = card.querySelector('[data-batt]');
    var pct = card.querySelector('[data-pct]');
    var pts = card.querySelector('[data-pts]');
    var e = { v: 14 };
    function paint() {
      var p = Math.round(e.v / 14 * 100);
      fill.style.width = p + '%'; pct.textContent = p + '%'; pts.textContent = Math.round(e.v);
    }
    for (var r = 0; r < rows.length; r++) rows[r].classList.remove('done');
    e.v = 14; fill.style.transition = 'none'; paint();
    var day = gsap.timeline({ paused: true, delay: 0.4 });
    var level = 14;
    Array.prototype.forEach.call(rows, function (row) {
      level += parseFloat(row.getAttribute('data-step'));
      day.add(function () { row.classList.add('on'); })
         .to(e, { v: level, duration: 0.9, ease: BREATH, onUpdate: paint })
         .add(function () { row.classList.remove('on'); row.classList.add('done'); }, '+=0.25');
    });
    ST.create({ trigger: card, start: 'top 70%', once: true, onEnter: function () { day.play(); } });
  }

  /* 4. Doctor: the three pages fly in and settle in a fan; figures count up. */
  gsap.from('.pg', {
    y: 140, opacity: 0, rotation: 0, duration: 1.1, stagger: 0.12, ease: 'power3.out',
    scrollTrigger: { trigger: '.fan', start: 'top 75%', once: true }
  });
  gsap.from('.call', {
    opacity: 0, y: 16, filter: 'blur(8px)', duration: 0.6, stagger: 0.15, delay: 0.7, ease: BREATH,
    scrollTrigger: { trigger: '.fan', start: 'top 75%', once: true }
  });
  document.querySelectorAll('[data-count]').forEach(function (el) {
    var end = parseInt(el.getAttribute('data-count'), 10), c = { v: 0 };
    el.textContent = '0';
    gsap.to(c, {
      v: end, duration: 1.2, delay: 0.9, ease: 'power2.out',
      onUpdate: function () { el.textContent = Math.round(c.v); },
      scrollTrigger: { trigger: '.fan', start: 'top 75%', once: true }
    });
  });

  /* 8. Start: the cloud breathes in clear sky. */
  gsap.to('.start .cloud', { scale: 1.03, y: -6, duration: 2, repeat: -1, yoyo: true, ease: BREATH });

  window.addEventListener('load', function () { ST.refresh(); });
})();
