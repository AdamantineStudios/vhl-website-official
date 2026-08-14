/* Icebound Interactive — WebGL aurora hero.
   Raw WebGL1, one full-screen triangle, everything in the fragment shader.
   Degrades invisibly: if anything fails, the canvas never fades in and the
   CSS gradient stack behind it remains the visual. */
(function () {
  'use strict';

  var canvas = document.getElementById('aurora-canvas');
  if (!canvas) return;

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (new URLSearchParams(window.location.search).get('nowebgl') === '1') return;

  var gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: true,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance'
  });
  if (!gl) return;

  var VERT = [
    'attribute vec2 a_pos;',
    'void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }'
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    'uniform vec2 u_res;',
    'uniform float u_time;',
    'uniform vec2 u_pointer;',
    'uniform float u_scroll;',

    'float hash(vec2 p){',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',

    'float noise(vec2 p){',
    '  vec2 i = floor(p), f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  float a = hash(i);',
    '  float b = hash(i + vec2(1.0, 0.0));',
    '  float c = hash(i + vec2(0.0, 1.0));',
    '  float d = hash(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
    '}',

    'float fbm(vec2 p){',
    '  float v = 0.0, a = 0.5;',
    '  for (int i = 0; i < 4; i++) {',
    '    v += a * noise(p);',
    '    p *= 2.03;',
    '    a *= 0.5;',
    '  }',
    '  return v;',
    '}',

    /* One aurora curtain layer: a wavy horizontal ridge with vertical ray
       striations, hanging from the upper part of the screen. */
    'vec3 curtain(vec2 uv, float t, float seed, float speed, float scale, float base, vec3 tintA, vec3 tintB){',
    '  float wav = fbm(vec2(uv.x * 1.9 * scale + t * speed, seed + t * 0.045));',
    '  float center = base + 0.20 * (wav - 0.5) * 2.0;',
    '  float d = uv.y - center;',
    '  float band = exp(-abs(d) * (7.5 / max(scale, .001)));',
    '  float rays = 0.55 + 0.45 * fbm(vec2(uv.x * 26.0 * scale + seed * 7.0, uv.y * 2.2 - t * 0.35));',
    '  float below = smoothstep(0.28, 0.62, uv.y);',
    '  float i = band * rays * below;',
    '  vec3 col = mix(tintA, tintB, clamp((uv.y - center) * 2.4 + 0.5, 0.0, 1.0));',
    '  return col * i;',
    '}',

    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / u_res;',
    '  vec2 p = uv;',
    '  p += u_pointer * vec2(0.035, 0.02);',
    '  float t = u_time;',

    '  vec3 iceA = vec3(0.145, 0.72, 0.92);',   /* deep ice cyan */
    '  vec3 iceB = vec3(0.31, 0.85, 1.0);',     /* bright ice */
    '  vec3 vio  = vec3(0.575, 0.48, 0.97);',   /* aurora violet */
    '  vec3 mag  = vec3(0.905, 0.37, 0.79);',   /* magenta */
    '  vec3 pol  = vec3(0.37, 0.96, 0.78);',    /* polar green whisper */

    '  vec3 col = vec3(0.0);',
    '  col += curtain(p, t, 1.7, 0.050, 1.00, 0.70, iceA, vio) * 0.85;',
    '  col += curtain(p, t, 9.2, -0.034, 1.55, 0.60, pol * 0.55 + iceA * 0.45, iceB) * 0.55;',
    '  col += curtain(p, t, 23.5, 0.021, 0.62, 0.78, vio, mag) * 0.62;',

    /* faint upper haze so curtains sit in a glow, not on black */
    '  col += vec3(0.10, 0.16, 0.30) * smoothstep(0.35, 1.0, uv.y) * 0.35;',

    /* sparse twinkling stars in the upper half */
    '  vec2 sg = floor(gl_FragCoord.xy / 2.0);',
    '  float star = hash(sg);',
    '  float tw = 0.5 + 0.5 * sin(t * (0.6 + star * 2.2) + star * 6.28);',
    '  float s = step(0.9975, star) * tw * smoothstep(0.45, 0.95, uv.y);',
    '  col += vec3(0.85, 0.95, 1.0) * s * 0.85;',

    /* vignette + crush blacks toward the page background */
    '  float vig = smoothstep(1.25, 0.35, length((uv - vec2(0.5, 0.55)) * vec2(1.25, 1.0)));',
    '  col *= mix(0.35, 1.0, vig);',
    '  col = pow(col, vec3(1.18));',

    /* dim + lift as the user scrolls past the hero */
    '  col *= (1.0 - u_scroll * 0.9);',

    '  float alpha = clamp(max(max(col.r, col.g), col.b) * 1.6, 0.0, 1.0);',
    '  gl_FragColor = vec4(col, alpha);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  }

  var vs = compile(gl.VERTEX_SHADER, VERT);
  var fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;

  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var aPos = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  var uRes = gl.getUniformLocation(prog, 'u_res');
  var uTime = gl.getUniformLocation(prog, 'u_time');
  var uPointer = gl.getUniformLocation(prog, 'u_pointer');
  var uScroll = gl.getUniformLocation(prog, 'u_scroll');

  var MAX_PIXELS = 2.0e6;
  function resize() {
    var w = canvas.clientWidth || 1;
    var h = canvas.clientHeight || 1;
    var scale = Math.min(window.devicePixelRatio || 1, 1.75) * 0.75;
    var pw = Math.max(1, Math.round(w * scale));
    var ph = Math.max(1, Math.round(h * scale));
    if (pw * ph > MAX_PIXELS) {
      var k = Math.sqrt(MAX_PIXELS / (pw * ph));
      pw = Math.max(1, Math.round(pw * k));
      ph = Math.max(1, Math.round(ph * k));
    }
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
  }
  resize();

  var resizeT;
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(resize, 150);
    }).observe(canvas);
  } else {
    window.addEventListener('resize', function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(resize, 150);
    });
  }

  var ptrTarget = { x: 0, y: 0 };
  var ptr = { x: 0, y: 0 };
  window.addEventListener('pointermove', function (e) {
    ptrTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
    ptrTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  var hero = document.getElementById('hero');
  var lost = false;
  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    lost = true;
    canvas.classList.remove('on');
  });

  var started = false;
  function frame(now) {
    if (lost) return;
    ptr.x += (ptrTarget.x - ptr.x) * 0.05;
    ptr.y += (ptrTarget.y - ptr.y) * 0.05;
    var heroH = (hero && hero.offsetHeight) || window.innerHeight;
    var sc = Math.min(Math.max(window.scrollY / heroH, 0), 1);

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, now * 0.001);
    gl.uniform2f(uPointer, ptr.x, ptr.y);
    gl.uniform1f(uScroll, sc);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!started) {
      started = true;
      canvas.classList.add('on');
    }
  }

  if (REDUCED) {
    frame(14000);
    return;
  }

  var running = false;
  var visible = true;
  var rafId = 0;

  function loop(now) {
    if (!running) return;
    frame(now);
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
})();
