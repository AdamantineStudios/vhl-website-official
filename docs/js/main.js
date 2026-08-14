/* Icebound Interactive — interactions.
   GSAP + ScrollTrigger drive the reveals; everything falls back cleanly:
   without GSAP (or with reduced motion) the page is fully visible and
   functional, only the flourishes disappear. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TOUCH = window.matchMedia('(pointer: coarse)').matches;
  var hasGSAP = typeof window.gsap !== 'undefined';
  var ANIM = hasGSAP && !REDUCED;

  /* The inline <head> script armed a 2.5s fallback that force-shows
     everything if this file never runs. Disarm it and declare our mode. */
  if (window.__animT) clearTimeout(window.__animT);
  if (!ANIM) doc.classList.add('no-anim');

  var lenis = null;
  if (ANIM && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({ duration: 1.15 });
    window.gsap.registerPlugin(window.ScrollTrigger);
    lenis.on('scroll', window.ScrollTrigger.update);
    window.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    window.gsap.ticker.lagSmoothing(0);
  } else if (ANIM) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  var NAV_OFFSET = 72;

  function scrollToTarget(target) {
    if (lenis) {
      lenis.scrollTo(target, { offset: target === 0 ? 0 : -(NAV_OFFSET - 8) });
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: REDUCED ? 'auto' : 'smooth' });
    } else {
      target.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ---------- Anchor navigation ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      closeMenu();
      scrollToTarget(el);
      if (window.history && window.history.pushState) {
        window.history.pushState(null, '', id);
      }
    });
  });

  /* ---------- Header state + scroll progress ---------- */
  var header = document.getElementById('site-header');
  var progress = document.getElementById('scroll-progress');
  var ticking = false;

  function onScrollFrame() {
    ticking = false;
    var y = window.scrollY || 0;
    if (header) header.classList.toggle('scrolled', y > 40);
    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
    }
  }
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });
  onScrollFrame();

  /* ---------- Scroll spy ---------- */
  var spyLinks = {};
  document.querySelectorAll('.nav-link[href^="#"]').forEach(function (a) {
    spyLinks[a.getAttribute('href').slice(1)] = a;
  });
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        Object.keys(spyLinks).forEach(function (k) {
          spyLinks[k].classList.toggle('active', k === en.target.id);
        });
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    Object.keys(spyLinks).concat(['contact']).forEach(function (k) {
      var sec = document.getElementById(k);
      if (sec) spy.observe(sec);
    });
  }

  /* ---------- Mobile menu ---------- */
  var menuBtn = document.getElementById('menu-btn');
  var mobileMenu = document.getElementById('mobile-menu');

  function closeMenu() {
    if (!mobileMenu || !mobileMenu.classList.contains('open')) return;
    mobileMenu.classList.remove('open');
    mobileMenu.setAttribute('aria-hidden', 'true');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  function openMenu() {
    mobileMenu.classList.add('open');
    mobileMenu.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', function () {
      mobileMenu.classList.contains('open') ? closeMenu() : openMenu();
    });
    mobileMenu.addEventListener('click', function (e) {
      if (e.target === mobileMenu) closeMenu();
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });
  }

  /* ---------- Cursor glow cards ---------- */
  if (!TOUCH) {
    document.querySelectorAll('.glow-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- Magnetic buttons ---------- */
  if (ANIM && !TOUCH) {
    document.querySelectorAll('.magnetic').forEach(function (btn) {
      var qx = window.gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
      var qy = window.gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.22);
        qy((e.clientY - r.top - r.height / 2) * 0.32);
      });
      btn.addEventListener('pointerleave', function () {
        window.gsap.to(btn, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, .45)' });
      });
    });
  }

  /* ---------- 3D tilt + light sweep on cards ---------- */
  if (ANIM && !TOUCH) {
    document.querySelectorAll('.team-card, .service-card, .stick-tile, .yt-facade').forEach(function (card) {
      var qry = window.gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      var qrx = window.gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var fx = (e.clientX - r.left) / r.width;
        var fy = (e.clientY - r.top) / r.height;
        qry((fx - 0.5) * 10);
        qrx((0.5 - fy) * 8);
        card.style.setProperty('--shx', (fx * 100) + '%');
      });
      card.addEventListener('pointerleave', function () {
        window.gsap.to(card, { rotationX: 0, rotationY: 0, duration: 0.9, ease: 'elastic.out(1, .5)' });
      });
    });
  }

  /* ---------- Videos: play only while on screen ---------- */
  var videos = document.querySelectorAll('.media-tile video');
  if ('IntersectionObserver' in window && videos.length) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting && !REDUCED) {
          var p = v.play();
          if (p && p.catch) p.catch(function () {});
        } else {
          v.pause();
        }
      });
    }, { threshold: 0.25 });
    videos.forEach(function (v) { vio.observe(v); });
  }

  /* ---------- YouTube facades ---------- */
  document.querySelectorAll('.yt-facade[data-yt]').forEach(function (fc) {
    fc.addEventListener('click', function (e) {
      e.preventDefault();
      var id = fc.getAttribute('data-yt');
      var titleEl = fc.querySelector('.yt-title');
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      iframe.title = titleEl ? titleEl.textContent : 'YouTube video';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
      iframe.allowFullscreen = true;
      fc.innerHTML = '';
      fc.appendChild(iframe);
      fc.classList.add('playing');
    }, { once: true });
  });

  /* ---------- Copy email + toast ---------- */
  var toast = document.getElementById('toast');
  var toastT;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toast.classList.remove('show'); }, 1900);
  }
  var copyBtn = document.getElementById('copy-email');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var email = copyBtn.getAttribute('data-email');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(function () {
          showToast('Copied.');
        }, function () {
          showToast(email);
        });
      } else {
        showToast(email);
      }
    });
  }

  /* ---------- FPS readout (work-web card) ---------- */
  var fpsEl = document.getElementById('fps-readout');
  if (fpsEl && !REDUCED) {
    var frames = 0;
    var last = performance.now();
    var fpsVisible = false;
    function fpsTick(now) {
      frames++;
      if (now - last >= 1000) {
        if (fpsVisible) fpsEl.textContent = Math.min(Math.round(frames * 1000 / (now - last)), 240) + ' fps';
        frames = 0;
        last = now;
      }
      window.requestAnimationFrame(fpsTick);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        fpsVisible = entries[0].isIntersecting;
      }, { threshold: 0 }).observe(fpsEl);
    } else {
      fpsVisible = true;
    }
    window.requestAnimationFrame(fpsTick);
  } else if (fpsEl) {
    fpsEl.textContent = '60 fps';
  }

  /* ---------- Stat counters ---------- */
  function animateCounters() {
    document.querySelectorAll('.stat-num[data-count]').forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count'), 10) || 0;
      var t0 = null;
      var dur = 1300;
      function step(now) {
        if (!t0) t0 = now;
        var p = Math.min((now - t0) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased);
        if (p < 1) window.requestAnimationFrame(step);
      }
      window.requestAnimationFrame(step);
    });
  }
  var stats = document.querySelector('.stats');
  if (ANIM && stats && 'IntersectionObserver' in window) {
    var sio = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        animateCounters();
        sio.disconnect();
      }
    }, { threshold: 0.4 });
    sio.observe(stats);
  }
  /* (without ANIM the HTML already contains the final numbers) */

  /* ---------- Preloader (first visit per session) ---------- */
  var preloading = doc.classList.contains('preload');
  if (preloading) {
    try { sessionStorage.setItem('iceboundSeen', '1'); } catch (e) {}
  }
  var preEl = document.getElementById('preloader');
  if (preloading && (!ANIM || !preEl)) {
    /* animations unavailable — never hold the page hostage */
    doc.classList.remove('preload');
    if (preEl) preEl.remove();
    preloading = false;
  }

  /* ---------- GSAP reveals ---------- */
  if (ANIM) {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;

    /* Hero intro (started by the preloader when it finishes, else now) */
    function startHeroIntro() {
      var intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
      intro
        .to('.hero-title .line', { y: 0, duration: 1.15, stagger: 0.11 }, 0.15)
        .fromTo('.hero-eyebrow', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.9 }, 0.1)
        .fromTo('.hero-lead', { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.9 }, 0.75)
        .fromTo('.hero-cta', { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.9 }, 0.9)
        .fromTo('.scroll-cue', { opacity: 0 }, { opacity: 1, duration: 1.2 }, 1.4);
    }

    if (preloading) {
      var counterEl = preEl.querySelector('.pre-count');
      var facets = preEl.querySelectorAll('.pre-f');
      facets.forEach(function (path) {
        var len = path.getTotalLength();
        path.style.strokeDasharray = len;
        path.style.strokeDashoffset = len;
      });
      var count = { v: 0 };
      var pre = gsap.timeline({
        onComplete: function () {
          preEl.remove();
          doc.classList.remove('preload');
          startHeroIntro();
        }
      });
      pre
        .to(count, {
          v: 100, duration: 1.05, ease: 'power2.inOut',
          onUpdate: function () { counterEl.textContent = Math.round(count.v); }
        }, 0)
        .to(facets, { strokeDashoffset: 0, duration: 0.85, stagger: 0.1, ease: 'power2.inOut' }, 0)
        .to(facets, { fill: 'rgba(79,217,255,.8)', duration: 0.3 }, 0.95)
        .to('.pre-spark', { opacity: 1, duration: 0.2 }, 1.05)
        .to('.pre-core', { opacity: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 1.3)
        .to('.pre-top', { yPercent: -101, duration: 0.65, ease: 'power4.inOut' }, 1.45)
        .to('.pre-bot', { yPercent: 101, duration: 0.65, ease: 'power4.inOut' }, 1.45);
    } else {
      startHeroIntro();
    }

    /* Hero content drifts up slightly as you scroll away */
    gsap.to('.hero-inner', {
      y: -60,
      opacity: 0.25,
      ease: 'none',
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom 35%', scrub: true }
    });

    /* Gentle pointer parallax on the hero content */
    if (!TOUCH) {
      var hx = gsap.quickTo('.hero-inner', 'x', { duration: 0.8, ease: 'power2.out' });
      window.addEventListener('pointermove', function (e) {
        hx(((e.clientX / window.innerWidth) * 2 - 1) * 7);
      }, { passive: true });
    }

    /* Masked headings */
    document.querySelectorAll('[data-reveal-mask]').forEach(function (h) {
      var inner = h.querySelector('.mask-inner');
      if (!inner) return;
      gsap.to(inner, {
        y: 0,
        duration: 1.1,
        ease: 'power4.out',
        scrollTrigger: { trigger: h, start: 'top 88%' }
      });
    });

    /* Grouped reveals (staggered), then loose reveals */
    var handled = new Set();
    document.querySelectorAll('[data-reveal-group]').forEach(function (group) {
      var items = Array.prototype.filter.call(
        group.querySelectorAll('[data-reveal]'),
        function (el) { return true; }
      );
      if (!items.length) return;
      items.forEach(function (el) { handled.add(el); });
      gsap.fromTo(items, { opacity: 0, y: 26 }, {
        opacity: 1, y: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.12,
        scrollTrigger: { trigger: group, start: 'top 85%' }
      });
    });
    document.querySelectorAll('[data-reveal]').forEach(function (el) {
      if (handled.has(el)) return;
      gsap.fromTo(el, { opacity: 0, y: 26 }, {
        opacity: 1, y: 0,
        duration: 0.95,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 86%' }
      });
    });

    /* Studio ice texture parallax */
    gsap.to('.studio-card-ice', {
      yPercent: 10,
      ease: 'none',
      scrollTrigger: { trigger: '.studio-card', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    /* Manifesto: gradient freezes into the letters on scroll */
    document.querySelectorAll('.mani-fill').forEach(function (fill) {
      gsap.fromTo(fill,
        { clipPath: 'inset(-10% 100% -10% 0)' },
        {
          clipPath: 'inset(-10% 0% -10% 0)',
          ease: 'none',
          scrollTrigger: { trigger: fill.closest('.mani-line'), start: 'top 82%', end: 'top 38%', scrub: true }
        });
    });

    /* Ghost section numbers drift slower than the page */
    document.querySelectorAll('.ghost-num').forEach(function (g) {
      gsap.fromTo(g, { y: 46 }, {
        y: -46,
        ease: 'none',
        scrollTrigger: { trigger: g.closest('section'), start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });

    /* Process line draws itself */
    var path = document.getElementById('steps-path');
    if (path) {
      gsap.fromTo(path,
        { strokeDasharray: 1200, strokeDashoffset: 1200 },
        {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: { trigger: '.steps-wrap', start: 'top 80%', end: 'top 35%', scrub: true }
        });
    }
  }
})();
