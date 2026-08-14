/* Icebound Interactive — drifting ice motes (2D canvas).
   Used in the hero and, at lower density, in the contact section. */
(function () {
  'use strict';

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initMotes(canvas, baseCount) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0;
    var motes = [];

    function build() {
      var isSmall = window.innerWidth < 700;
      var count = Math.round(baseCount * (isSmall ? 0.45 : 1));
      motes = [];
      for (var i = 0; i < count; i++) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: (0.6 + Math.random() * 1.6) * dpr,
          vy: (0.06 + Math.random() * 0.22) * dpr * (Math.random() < 0.3 ? 1 : -1),
          swayA: (6 + Math.random() * 22) * dpr,
          swayS: 0.0004 + Math.random() * 0.0008,
          phase: Math.random() * Math.PI * 2,
          a: 0.08 + Math.random() * 0.3,
          cyan: Math.random() < 0.55
        });
      }
    }

    function resize() {
      w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      canvas.width = w;
      canvas.height = h;
      build();
    }
    resize();

    var resizeT;
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () {
        clearTimeout(resizeT);
        resizeT = setTimeout(resize, 150);
      }).observe(canvas);
    }

    function draw(now) {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        var x = m.x + Math.sin(now * m.swayS + m.phase) * m.swayA;
        ctx.beginPath();
        ctx.arc(x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.cyan
          ? 'rgba(138,233,255,' + m.a + ')'
          : 'rgba(234,252,255,' + m.a + ')';
        ctx.fill();

        m.y += m.vy;
        if (m.y < -6) m.y = h + 6;
        if (m.y > h + 6) m.y = -6;
      }
    }

    if (REDUCED) {
      draw(2000);
      return;
    }

    var running = false;
    var visible = true;
    var rafId = 0;

    function loop(now) {
      if (!running) return;
      draw(now);
      rafId = window.requestAnimationFrame(loop);
    }
    function setRunning(on) {
      if (on && !running) {
        running = true;
        rafId = window.requestAnimationFrame(loop);
      } else if (!on && running) {
        running = false;
        window.cancelAnimationFrame(rafId);
      }
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        setRunning(visible && !document.hidden);
      }, { threshold: 0 }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () {
      setRunning(visible && !document.hidden);
    });

    setRunning(true);
  }

  initMotes(document.getElementById('mote-canvas'), 70);
  initMotes(document.getElementById('mote-canvas-contact'), 26);
})();
