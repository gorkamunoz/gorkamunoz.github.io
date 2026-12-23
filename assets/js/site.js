/* Site behaviour: theme toggle, publication abstract/bib toggles, reference
   numbering, and the trajectory strip on the home page. No dependencies. */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- theme */
  var STORE = "theme";
  var onThemeChange = [];

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var btn = document.querySelector(".theme-toggle");
    if (btn) {
      btn.textContent = t === "dark" ? "light" : "dark";
      btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
    }
    onThemeChange.forEach(function (fn) { fn(); });
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(STORE); } catch (e) { /* private mode */ }
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));
  }
  function toggleTheme() {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem(STORE, next); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------ nav drop-down */
  /* Close an open <details class="nav-menu"> on an outside click or Escape. */
  function initNavMenus() {
    var menus = document.querySelectorAll(".nav-menu");
    if (!menus.length) return;
    document.addEventListener("click", function (e) {
      menus.forEach(function (m) { if (m.open && !m.contains(e.target)) m.open = false; });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      menus.forEach(function (m) {
        if (m.open) { m.open = false; m.querySelector("summary").focus(); }
      });
    });
  }

  /* ------------------------------------------------- publication toggles */
  function initPubToggles() {
    document.querySelectorAll("[data-toggle-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var panel = document.getElementById(btn.getAttribute("data-toggle-target"));
        if (!panel) return;
        var open = panel.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  /* Number the full publication list like a reference list, newest = highest,
     and write the per-year count under each year. */
  function initNumbering() {
    var root = document.querySelector("[data-numbered]");
    if (!root) return;
    var pubs = root.querySelectorAll(".pub-n");
    pubs.forEach(function (el, i) { el.textContent = "[" + (pubs.length - i) + "]"; });
    root.querySelectorAll(".block").forEach(function (block) {
      var n = block.querySelectorAll(".pub").length;
      var out = block.querySelector("[data-count]");
      if (!n) block.style.display = "none";
      else if (out) out.textContent = n + (n === 1 ? " paper" : " papers");
    });
  }

  /* ------------------------------------------------------ trajectory strip */
  /* One 1-D trajectory from a few of the anomalous-diffusion models of the
     AnDi challenge, with a random anomalous exponent alpha. A new one is drawn
     every EVERY ms (only once if the visitor asked for reduced motion). */
  var EVERY = 5000;

  function gauss() {
    var u = 1 - Math.random(), v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function between(a, b) { return a + Math.random() * (b - a); }

  /* Brownian motion */
  function bm(n) {
    var x = [0];
    for (var i = 1; i < n; i++) x.push(x[i - 1] + gauss());
    return x;
  }

  /* Fractional Brownian motion, H = alpha/2, via Hosking's method. */
  function fbm(n, alpha) {
    var H = alpha / 2;
    var g = function (k) {
      k = Math.abs(k);
      return 0.5 * (Math.pow(k + 1, 2 * H) - 2 * Math.pow(k, 2 * H) + Math.pow(Math.abs(k - 1), 2 * H));
    };
    var noise = [gauss()], phi = [], v = 1;
    for (var t = 1; t < n; t++) {
      var s = 0;
      for (var j = 0; j < t - 1; j++) s += phi[j] * g(t - 1 - j);
      var k = (g(t) - s) / v;
      var next = [];
      for (j = 0; j < t - 1; j++) next.push(phi[j] - k * phi[t - 2 - j]);
      next.push(k);
      phi = next;
      v *= 1 - k * k;
      var mean = 0;
      for (j = 0; j < t; j++) mean += phi[j] * noise[t - 1 - j];
      noise.push(mean + Math.sqrt(v) * gauss());
    }
    var x = [0];
    for (var i = 1; i < n; i++) x.push(x[i - 1] + noise[i]);
    return x;
  }

  /* Continuous-time random walk: heavy-tailed waits, Gaussian jumps. */
  function ctrw(n, alpha) {
    var x = [], pos = 0, nextJump = 0;
    for (var i = 0; i < n; i++) {
      if (i >= nextJump) {
        if (i > 0) pos += gauss();
        nextJump = i + Math.pow(1 - Math.random(), -1 / alpha);
      }
      x.push(pos);
    }
    return x;
  }

  /* Lévy walk: constant-speed flights with heavy-tailed durations. */
  function levy(n, alpha) {
    var x = [0], dir = 1, left = 0;
    for (var i = 1; i < n; i++) {
      if (left <= 0) {
        dir = Math.random() < 0.5 ? -1 : 1;
        left = Math.pow(1 - Math.random(), -1 / (3 - alpha));
      }
      x.push(x[i - 1] + dir);
      left--;
    }
    return x;
  }

  var MODELS = [
    function (n) { return { name: "Brownian motion", alpha: 1, x: bm(n) }; },
    function (n) { var a = between(0.25, 0.8);  return { name: "fractional Brownian motion", alpha: a, x: fbm(n, a) }; },
    function (n) { var a = between(1.25, 1.8);  return { name: "fractional Brownian motion", alpha: a, x: fbm(n, a) }; },
    function (n) { var a = between(0.3, 0.8);   return { name: "continuous-time random walk", alpha: a, x: ctrw(n, a) }; },
    function (n) { var a = between(1.3, 1.9);   return { name: "Lévy walk", alpha: a, x: levy(n, a) }; }
  ];

  function initTrace() {
    var fig = document.querySelector("[data-trace]");
    if (!fig) return;
    var canvas = fig.querySelector("canvas");
    var label = fig.querySelector("[data-trace-model]");
    var ctx = canvas.getContext("2d");
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var N = 500, traj = null, shown = 0, raf = 0, w = 0, h = 0;

    function size() {
      var dpr = window.devicePixelRatio || 1;
      w = fig.clientWidth;
      h = fig.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw() {
      var css = getComputedStyle(document.documentElement);
      var blue = css.getPropertyValue("--blue").trim();
      var rule = css.getPropertyValue("--rule").trim();
      var x = traj.x, lo = Infinity, hi = -Infinity;
      for (var i = 0; i < N; i++) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
      /* keep clear of the edges (so the tip marker is never clipped) and of
         the title and caption along the top and bottom */
      var top = 30, bottom = 34, side = 4, span = (hi - lo) || 1;
      var X = function (i) { return side + (i / (N - 1)) * (w - 2 * side); };
      var Y = function (v) { return h - bottom - ((v - lo) / span) * (h - top - bottom); };

      ctx.clearRect(0, 0, w, h);

      /* the starting value, as a dashed reference line */
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(0, Math.round(Y(x[0])) + 0.5);
      ctx.lineTo(w, Math.round(Y(x[0])) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      var upto = Math.max(1, Math.min(N - 1, Math.floor(shown)));
      ctx.strokeStyle = blue;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "miter";
      ctx.beginPath();
      ctx.moveTo(X(0), Y(x[0]));
      for (i = 1; i <= upto; i++) ctx.lineTo(X(i), Y(x[i]));
      ctx.stroke();

      /* square marker at the tip, only while the line is being drawn */
      if (upto < N - 1) {
        ctx.fillStyle = blue;
        ctx.fillRect(X(upto) - 3, Y(x[upto]) - 3, 6, 6);
      }
    }

    function step() {
      shown += N / 110; /* ~2 s at 60 fps */
      draw();
      if (shown < N - 1) raf = requestAnimationFrame(step);
    }

    function sample() {
      cancelAnimationFrame(raf);
      traj = MODELS[Math.floor(Math.random() * MODELS.length)](N);
      label.textContent = traj.name + " · α = " + traj.alpha.toFixed(2);
      if (still) { shown = N - 1; draw(); }
      else { shown = 0; step(); }
    }

    size();
    sample();
    if (!still) setInterval(sample, EVERY);
    window.addEventListener("resize", function () { size(); draw(); });
    onThemeChange.push(function () { if (traj) draw(); });
  }

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  initTheme(); /* before paint, avoids a flash */

  ready(function () {
    var btn = document.querySelector(".theme-toggle");
    if (btn) btn.addEventListener("click", toggleTheme);
    initNavMenus();
    initPubToggles();
    initNumbering();
    initTrace();
  });
})();
