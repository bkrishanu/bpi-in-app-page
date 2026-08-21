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
    initAjoInApp();
  });

  /* =========================================================
     ADOBE JOURNEY OPTIMIZER — WEB IN-APP MESSAGE
     =========================================================

     Why this exists rather than relying on the Launch rule alone:

     1. SURFACE. When personalization.surfaces is omitted, the Web SDK infers
        the surface from the current page URL. Landing on
        https://bpi-in-app-page.vercel.app/ infers  web://bpi-in-app-page.vercel.app/
        while the campaign is configured against
        web://bpi-in-app-page.vercel.app/index.html — so nothing matches.
        Declaring the surfaces explicitly makes the request independent of
        which URL form the visitor arrived on.

     2. SCHEMA. The dataset schema marks the tenant object as a required key at
        the root. An event without it fails streaming validation with
        DCVS-1106-400 and never reaches Profile.

     Open the console to see what came back. window.__ajo holds the last
     request and response for inspection.
     ========================================================= */

  var AJO = {
    instance: 'alloy',
    tenantId: '_ibmnaamericaspartnersandbox',
    rmNamespace: 'rmNumber',

    // Both forms are requested together; one of them will be the configured
    // surface. Trim to the single winner once the console tells you which.
    surfaces: [
      'web://bpi-in-app-page.vercel.app/index.html',
      'web://bpi-in-app-page.vercel.app/'
    ],

    waitForAlloyMs: 15000,
    retries: 2,           // extra attempts when nothing comes back
    retryDelayMs: 4000
  };

  function ajoLog(level, msg, detail) {
    var fn = console[level] || console.log;
    if (detail !== undefined) fn.call(console, '[AJO] ' + msg, detail);
    else fn.call(console, '[AJO] ' + msg);
  }

  function queryParam(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(window.location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  }

  function waitForAlloy(timeoutMs) {
    return new Promise(function (resolve, reject) {
      var started = Date.now();
      (function poll() {
        var fn = window[AJO.instance];
        if (typeof fn === 'function') return resolve(fn);
        if (Date.now() - started > timeoutMs) {
          return reject(new Error(
            'window.' + AJO.instance + ' never appeared. The Launch library did not ' +
            'load, or the Web SDK extension is not installed in this environment.'));
        }
        window.setTimeout(poll, 100);
      })();
    });
  }

  /** Surfaces can be overridden per-visit with ?surface=web://... */
  function activeSurfaces() {
    var override = queryParam('surface');
    return override ? [override] : AJO.surfaces.slice();
  }

  function buildRequest() {
    var rm = queryParam('rm');

    // No eventType: the Launch rule already records the page view. This call
    // exists only to ask for the decision, so it adds no page-view metrics.
    var xdm = {};

    // Required root key — see note 2 above.
    xdm[AJO.tenantId] = rm ? { ws_in_rmNumber: rm } : {};

    // Only needed when the campaign targets an audience rather than all
    // visitors. Sending it once also stitches this browser's ECID to the RM
    // profile, so later visits resolve correctly without the parameter.
    if (rm) {
      xdm.identityMap = {};
      xdm.identityMap[AJO.rmNamespace] = [{
        id: rm,
        primary: true,
        authenticatedState: 'authenticated'
      }];
    }

    return {
      renderDecisions: true,
      personalization: { surfaces: activeSurfaces() },
      xdm: xdm
    };
  }

  function initAjoInApp() {
    waitForAlloy(AJO.waitForAlloyMs)
      .then(function (alloy) {
        ajoLog('info', 'Web SDK ready — requesting in-app surfaces.');
        return requestDecision(alloy, 0);
      })
      .catch(function (err) {
        ajoLog('error', err.message);
      });
  }

  function requestDecision(alloy, attempt) {
    var request = buildRequest();
    ajoLog('info', 'Attempt ' + (attempt + 1) + ', surfaces:', request.personalization.surfaces);

    return alloy('sendEvent', request).then(function (result) {
      var props = (result && result.propositions) || [];
      window.__ajo = { request: request, result: result };

      if (props.length) {
        ajoLog('info', props.length + ' proposition(s) returned. Matched surfaces:',
               props.map(function (p) { return p.scope; }));
        ajoLog('info', 'renderDecisions is on, so the SDK renders and reports the display itself.');
        return;
      }

      if (attempt < AJO.retries) {
        ajoLog('info', 'Nothing returned; retrying in ' + (AJO.retryDelayMs / 1000) + 's.');
        window.setTimeout(function () { requestDecision(alloy, attempt + 1); }, AJO.retryDelayMs);
        return;
      }

      diagnoseEmpty(request);
    }).catch(function (err) {
      ajoLog('error', 'sendEvent failed: ' + (err && err.message ? err.message : err));
    });
  }

  function diagnoseEmpty(request) {
    ajoLog('warn', 'No proposition after ' + (AJO.retries + 1) + ' attempts. Checklist:');
    ajoLog('warn',
      '\n1. Surface — requested:\n     ' + request.personalization.surfaces.join('\n     ') +
      '\n   These must match the Web In-app channel configuration in AJO exactly,' +
      '\n   including scheme, host and path. Current page is ' + window.location.href +
      '\n\n2. Campaign — live, and its audience must include this profile.' +
      '\n   Add ?rm=<rmNumber> to this URL to send the authenticated identity.' +
      '\n\n3. Identity — this browser has its own ECID, unrelated to the console' +
      '\n   page unless the RM number has been sent from here at least once.' +
      '\n\n4. Validation — if events fail with DCVS-1106-400 they never reach' +
      '\n   Profile. Make ' + AJO.tenantId + ' optional in the schema, or add an' +
      '\n   onBeforeEventSend callback in the Web SDK extension that injects it' +
      '\n   into every event, including the ones the SDK sends by itself.');
  }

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