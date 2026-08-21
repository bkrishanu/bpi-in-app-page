/* =========================================================
   BPI-style landing page — interactions
   Presentation only; no banking functionality is implemented.
   ========================================================= */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    initMobileNav();
    initHeaderShadow();
    initTabs();
    initAccordion();
    initBackToTop();
    initCounters();
    initReveal();
  });

  /* ---------- Mobile navigation ---------- */
  function initMobileNav() {
    var toggle = document.getElementById('navToggle');
    var nav = document.getElementById('primaryNav');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    // Close the menu after tapping a link on small screens.
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /* ---------- Sticky header shadow ---------- */
  function initHeaderShadow() {
    var header = document.getElementById('siteHeader');
    if (!header) return;

    var onScroll = throttle(function () {
      header.classList.toggle('is-stuck', window.scrollY > 8);
    }, 100);

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Feature tabs ---------- */
  function initTabs() {
    var root = document.getElementById('featureTabs');
    if (!root) return;

    var buttons = Array.prototype.slice.call(root.querySelectorAll('.tabs__btn'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('.tabs__panel'));

    function activate(index) {
      buttons.forEach(function (btn, i) {
        var active = i === index;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      panels.forEach(function (panel, i) {
        var active = i === index;
        panel.classList.toggle('is-active', active);
        if (active) {
          panel.removeAttribute('hidden');
        } else {
          panel.setAttribute('hidden', '');
        }
      });
    }

    buttons.forEach(function (btn, i) {
      btn.addEventListener('click', function () { activate(i); });
      btn.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        var next = e.key === 'ArrowRight' ? (i + 1) % buttons.length
                                          : (i - 1 + buttons.length) % buttons.length;
        activate(next);
        buttons[next].focus();
      });
    });
  }

  /* ---------- FAQ accordion ---------- */
  function initAccordion() {
    var root = document.getElementById('faqAccordion');
    if (!root) return;

    var triggers = Array.prototype.slice.call(root.querySelectorAll('.accordion__trigger'));

    function close(trigger) {
      trigger.setAttribute('aria-expanded', 'false');
      trigger.nextElementSibling.style.maxHeight = null;
    }

    function open(trigger) {
      var panel = trigger.nextElementSibling;
      trigger.setAttribute('aria-expanded', 'true');
      panel.style.maxHeight = panel.scrollHeight + 'px';
    }

    triggers.forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var isOpen = trigger.getAttribute('aria-expanded') === 'true';
        triggers.forEach(close);           // single-open accordion
        if (!isOpen) open(trigger);
      });
    });

    // Keep an open panel correctly sized after a resize.
    window.addEventListener('resize', throttle(function () {
      triggers.forEach(function (trigger) {
        if (trigger.getAttribute('aria-expanded') === 'true') {
          var panel = trigger.nextElementSibling;
          panel.style.maxHeight = panel.scrollHeight + 'px';
        }
      });
    }, 150));
  }

  /* ---------- Back-to-top button ---------- */
  function initBackToTop() {
    var btn = document.getElementById('toTop');
    if (!btn) return;

    window.addEventListener('scroll', throttle(function () {
      btn.classList.toggle('is-visible', window.scrollY > 500);
    }, 150), { passive: true });

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- Animated stat counters ---------- */
  function initCounters() {
    var values = Array.prototype.slice.call(document.querySelectorAll('.stat__value[data-count]'));
    if (!values.length) return;

    if (!('IntersectionObserver' in window)) {
      values.forEach(function (el) { el.textContent = el.dataset.count; });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        countUp(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.4 });

    values.forEach(function (el) { observer.observe(el); });
  }

  function countUp(el) {
    var target = parseInt(el.dataset.count, 10) || 0;
    var duration = 1100;
    var start = null;

    function step(timestamp) {
      if (start === null) start = timestamp;
      var progress = Math.min((timestamp - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased).toLocaleString();
      if (progress < 1) window.requestAnimationFrame(step);
    }

    window.requestAnimationFrame(step);
  }

  /* ---------- Reveal-on-scroll ---------- */
  function initReveal() {
    var selectors = '.card, .feature-list li, .resource, .cta-card, .section__head';
    var items = Array.prototype.slice.call(document.querySelectorAll(selectors));
    if (!items.length) return;

    if (!('IntersectionObserver' in window)) return;

    items.forEach(function (el) { el.classList.add('reveal'); });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry, i) {
        if (!entry.isIntersecting) return;
        setTimeout(function () {
          entry.target.classList.add('is-visible');
        }, i * 70);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    items.forEach(function (el) { observer.observe(el); });

    // Failsafe: never leave content hidden if the observer does not fire
    // (e.g. printing, headless capture, or an unusual scroll container).
    window.setTimeout(function () {
      items.forEach(function (el) { el.classList.add('is-visible'); });
    }, 4000);

    window.addEventListener('beforeprint', function () {
      items.forEach(function (el) { el.classList.add('is-visible'); });
    });
  }

  /* ---------- Utility ---------- */
  function throttle(fn, wait) {
    var last = 0;
    var timer = null;
    return function () {
      var now = Date.now();
      var args = arguments;
      var remaining = wait - (now - last);
      if (remaining <= 0) {
        if (timer) { clearTimeout(timer); timer = null; }
        last = now;
        fn.apply(null, args);
      } else if (!timer) {
        timer = setTimeout(function () {
          last = Date.now();
          timer = null;
          fn.apply(null, args);
        }, remaining);
      }
    };
  }
})();