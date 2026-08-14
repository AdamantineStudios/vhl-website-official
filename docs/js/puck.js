/* Icebound Interactive — playable hockey puck in the hero.
   "We freeze light into playable worlds", taken literally: a 2D-physics
   puck you can flick with the cursor (or shove with a tap). The canvas is
   pointer-events:none — interaction is computed from global pointer
   coordinates, so nothing above it ever loses a click. */
(function () {
  'use strict';

  var canvas = document.getElementById('puck-canvas');
  if (!canvas) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var hero = document.getElementById('hero');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0;                       // canvas size in device px
  var NAV_H = 72;

  /* ---------- puck state (device px) ---------- */
  var R = 26 * dpr;                       // puck radius
  var p = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0 };
  var FRICTION = 0.9935;
  var SPIN_DECAY = 0.985;
  var RESTITUTION = 0.85;
  var MAX_SPEED = 38 * dpr;
  var hitOnce = false;
  var lastMovingAt = 0;
  var trail = [];                          // {x, y, alpha}
  var sparks = [];                         // {x, y, vx, vy, life}

  function homeSpot() {
    return { x: W * 0.18, y: H * 0.78 };
  }

  function resize() {
    W = Math.max(1, Math.round(canvas.clientWidth * dpr));
    H = Math.max(1, Math.round(canvas.clientHeight * dpr));
    canvas.width = W;
    canvas.height = H;
    R = Math.max(18, Math.min(28, canvas.clientWidth * 0.02)) * dpr;
    if (!p.x && !p.y) {
      var h = homeSpot();
      p.x = h.x; p.y = h.y;
    }
    p.x = Math.min(Math.max(p.x, R), W - R);
    p.y = Math.min(Math.max(p.y, R), H - R);
  }
  resize();

  var resizeT;
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(resize, 150);
    }).observe(canvas);
  }

  /* ---------- pointer tracking (global; canvas never captures) ---------- */
  var ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0 };
  var lastHitAt = 0;

  function toLocal(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    return { x: (clientX - r.left) * dpr, y: (clientY - r.top) * dpr };
  }

  window.addEventListener('pointermove', function (e) {
    var l = toLocal(e.clientX, e.clientY);
    var now = performance.now();
    var dt = Math.max(now - ptr.t, 8);
    ptr.vx = (l.x - ptr.x) / dt * 16;      // px per frame-ish
    ptr.vy = (l.y - ptr.y) / dt * 16;
    ptr.x = l.x; ptr.y = l.y; ptr.t = now;

    /* flick: pointer entering the puck transfers its velocity */
    var dx = ptr.x - p.x, dy = ptr.y - p.y;
    var dist = Math.hypot(dx, dy);
    if (dist < R * 1.5 && now - lastHitAt > 220) {
      var speed = Math.hypot(ptr.vx, ptr.vy);
      if (speed > 1.5 * dpr) {
        lastHitAt = now;
        hitOnce = true;
        p.vx += ptr.vx * 1.15;
        p.vy += ptr.vy * 1.15;
        /* off-center hits add spin */
        p.vrot += (dx * ptr.vy - dy * ptr.vx) / (R * R) * 0.15;
        clampSpeed();
      }
    }
  }, { passive: true });

  /* tap shove (touch): push the puck away from the tap point */
  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') return;
    var l = toLocal(e.clientX, e.clientY);
    var dx = p.x - l.x, dy = p.y - l.y;
    var dist = Math.hypot(dx, dy);
    if (dist < R * 5) {
      hitOnce = true;
      var k = 16 * dpr / Math.max(dist, R);
      p.vx += dx * k;
      p.vy += dy * k;
      p.vrot += (Math.random() - 0.5) * 0.4;
      clampSpeed();
    }
  }, { passive: true });

  function clampSpeed() {
    var s = Math.hypot(p.vx, p.vy);
    if (s > MAX_SPEED) {
      p.vx = p.vx / s * MAX_SPEED;
      p.vy = p.vy / s * MAX_SPEED;
    }
  }

  /* ---------- simulation ---------- */
  function step(now) {
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= FRICTION;
    p.vy *= FRICTION;
    p.rot += p.vrot;
    p.vrot *= SPIN_DECAY;

    var topBound = NAV_H * dpr * 0.6 + R;
    if (p.x < R)      { p.x = R;      p.vx = -p.vx * RESTITUTION; bounceFx(now); }
    if (p.x > W - R)  { p.x = W - R;  p.vx = -p.vx * RESTITUTION; bounceFx(now); }
    if (p.y < topBound) { p.y = topBound; p.vy = -p.vy * RESTITUTION; bounceFx(now); }
    if (p.y > H - R)  { p.y = H - R;  p.vy = -p.vy * RESTITUTION; bounceFx(now); }

    var speed = Math.hypot(p.vx, p.vy);
    if (speed > 0.3 * dpr) lastMovingAt = now;

    /* idle: drift gently home so the composition stays tidy */
    if (now - lastMovingAt > 6000) {
      var h = homeSpot();
      p.vx += (h.x - p.x) * 0.0006;
      p.vy += (h.y - p.y) * 0.0006;
    }

    if (speed > 1.2 * dpr) {
      trail.push({ x: p.x, y: p.y, alpha: Math.min(speed / MAX_SPEED + 0.15, 0.6) });
      if (trail.length > 26) trail.shift();
    } else if (trail.length) {
      trail.shift();
    }

    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.x += s.vx; s.y += s.vy;
      s.vx *= 0.92; s.vy *= 0.92;
      s.life -= 0.045;
      if (s.life <= 0) sparks.splice(i, 1);
    }
  }

  function bounceFx(now) {
    var speed = Math.hypot(p.vx, p.vy);
    if (speed < 3 * dpr) return;
    var n = Math.min(10, Math.round(speed / (3 * dpr)) + 3);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = (Math.random() * 0.4 + 0.2) * speed * 0.4;
      sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
    }
  }

  /* ---------- render ---------- */
  function draw() {
    ctx.clearRect(0, 0, W, H);

    /* trail */
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < trail.length; i++) {
      var t = trail[i];
      var k = i / trail.length;
      ctx.beginPath();
      ctx.arc(t.x, t.y, R * (0.35 + 0.5 * k), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(79,217,255,' + (t.alpha * k * 0.16).toFixed(3) + ')';
      ctx.fill();
    }
    /* sparks */
    for (var j = 0; j < sparks.length; j++) {
      var s = sparks[j];
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.6 * dpr * s.life, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(138,233,255,' + (s.life * 0.85).toFixed(3) + ')';
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    /* shadow */
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + R * 0.55, R * 1.05, R * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.38)';
    ctx.fill();

    /* puck body (slightly elliptical for depth) */
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.92);

    ctx.shadowColor = 'rgba(79,217,255,.75)';
    ctx.shadowBlur = 22 * dpr;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fillStyle = '#0b1322';
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.lineWidth = 2 * dpr;
    ctx.strokeStyle = 'rgba(79,217,255,.95)';
    ctx.stroke();

    /* inner circuit ring + spin notch */
    ctx.rotate(p.rot);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2);
    ctx.lineWidth = 1.2 * dpr;
    ctx.strokeStyle = 'rgba(138,233,255,.4)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, -0.5, 0.9);
    ctx.lineWidth = 2.4 * dpr;
    ctx.strokeStyle = 'rgba(234,252,255,.9)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(79,217,255,.55)';
    ctx.fill();
    ctx.restore();

    /* hint label until first flick */
    if (!hitOnce) {
      ctx.font = (11 * dpr) + 'px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(196,214,240,.5)';
      ctx.fillText('flick me ✦', p.x, p.y - R - 12 * dpr);
    }
  }

  /* ---------- loop with the usual gating ---------- */
  var running = false;
  var visible = true;
  var rafId = 0;

  function loop(now) {
    if (!running) return;
    step(now);
    draw();
    rafId = window.requestAnimationFrame(loop);
  }
  function setRunning(on) {
    if (on && !running) {
      running = true;
      lastMovingAt = performance.now();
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

  /* test hook (verification only) */
  window.__puckState = function () {
    return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, r: R, w: W, h: H };
  };
})();
