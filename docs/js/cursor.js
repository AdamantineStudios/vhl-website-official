/* Icebound Interactive — frost cursor.
   A small ice dot glued to the pointer plus a lagging ring that reacts to
   what's underneath: grows on interactive elements, shows a glyph over
   playable things. Fine-pointer devices only; never touches keyboard or
   focus behavior. */
(function () {
  'use strict';

  if (!window.matchMedia('(pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var dot = document.createElement('div');
  var ring = document.createElement('div');
  var label = document.createElement('span');
  dot.className = 'cur-dot';
  ring.className = 'cur-ring';
  ring.appendChild(label);
  dot.setAttribute('aria-hidden', 'true');
  ring.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ring);
  document.body.appendChild(dot);

  document.documentElement.classList.add('custom-cursor');

  var px = -100, py = -100;      // pointer
  var rx = -100, ry = -100;      // ring (lags)
  var state = '';
  var visible = false;

  function setState(next, text) {
    if (next === state && label.textContent === (text || '')) return;
    state = next;
    ring.className = 'cur-ring' + (next ? ' is-' + next : '');
    label.textContent = text || '';
  }

  window.addEventListener('pointermove', function (e) {
    px = e.clientX;
    py = e.clientY;
    if (!visible) {
      visible = true;
      dot.style.opacity = '1';
      ring.style.opacity = '1';
    }

    var el = e.target;
    /* puck proximity beats everything (canvas is pointer-events:none, so
       e.target is whatever sits behind it) */
    var st = window.__puckState && window.__puckState();
    if (st) {
      var canvas = document.getElementById('puck-canvas');
      var r = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var puckX = r.left + st.x / dpr;
      var puckY = r.top + st.y / dpr;
      if (Math.hypot(px - puckX, py - puckY) < 90) {
        setState('play', 'flick');
        return;
      }
    }
    if (el.closest && el.closest('.yt-facade')) { setState('play', '▶'); return; }
    if (el.closest && el.closest('#copy-email')) { setState('act', 'copy'); return; }
    if (el.closest && el.closest('a, button, [role="button"], .stick-tile')) { setState('act', ''); return; }
    setState('', '');
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', function () {
    visible = false;
    dot.style.opacity = '0';
    ring.style.opacity = '0';
  });
  window.addEventListener('pointerdown', function () {
    ring.classList.add('is-down');
  }, { passive: true });
  window.addEventListener('pointerup', function () {
    ring.classList.remove('is-down');
  }, { passive: true });

  function frame() {
    rx += (px - rx) * 0.16;
    ry += (py - ry) * 0.16;
    dot.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-50%)';
    ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px) translate(-50%,-50%)';
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
})();
