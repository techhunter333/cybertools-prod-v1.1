/* ==========================================================================
   CYBERSUITE — SPACEXSI 60FPS PARTICLE-MESH WAVE ENGINE
   Adapted from optimusbot.dev (cobalt #2563eb / indigo / crimson #ef4444)
   Respects html[data-ambient="off"] and prefers-reduced-motion.
   ========================================================================== */
(function () {
  if (window.__sxiWavesMounted) return;
  window.__sxiWavesMounted = true;

  function init() {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var pointer = { nx: 0, ny: 0, sx: 0, sy: 0 };

    window.addEventListener('mousemove', function (e) {
      pointer.nx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ny = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });

    // Scroll progress bar
    var progressEl = document.getElementById('scrollProgress');
    var scrollEl = document.querySelector('.scroll-container');
    function updateProgress() {
      if (!progressEl) return;
      var top = 0;
      var max = 0;
      if (scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 2) {
        top = scrollEl.scrollTop;
        max = scrollEl.scrollHeight - scrollEl.clientHeight;
      } else {
        top = window.scrollY || 0;
        max = document.documentElement.scrollHeight - window.innerHeight;
      }
      progressEl.style.width = (max > 0 ? Math.min(100, (top / max) * 100) : 0) + '%';
    }
    if (scrollEl) scrollEl.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();

    // Ensure background wave canvas exists
    var bgEl = document.getElementById('bgWaveCanvas');
    if (!bgEl) {
      bgEl = document.createElement('canvas');
      bgEl.id = 'bgWaveCanvas';
      bgEl.setAttribute('aria-hidden', 'true');
      document.body.prepend(bgEl);
    }

    var ctx = bgEl.getContext('2d');
    if (!ctx) return;

    var w = 0;
    var h = 0;
    var heroEl = document.getElementById('landingWaveCanvas');
    var heroCtx = heroEl ? heroEl.getContext('2d') : null;
    var hw = 0;
    var hh = 0;

    function resize() {
      var maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      var rect = bgEl.getBoundingClientRect();
      if (rect.width && rect.height) {
        w = rect.width;
        h = rect.height;
        bgEl.width = Math.floor(w * dpr);
        bgEl.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (heroEl && heroCtx) {
        var hRect = heroEl.getBoundingClientRect();
        if (hRect.width && hRect.height) {
          hw = hRect.width;
          hh = hRect.height;
          heroEl.width = Math.floor(hw * dpr);
          heroEl.height = Math.floor(hh * dpr);
          heroCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('orientationchange', function () { setTimeout(resize, 160); }, { passive: true });

    function dotColor(redMix, alpha) {
      var isLight = document.documentElement.getAttribute('data-theme') === 'light';
      if (redMix > 0.62) {
        return isLight
          ? 'rgba(220,38,38,' + (alpha * 0.66).toFixed(3) + ')'
          : 'rgba(239,68,68,' + (alpha * 0.86).toFixed(3) + ')';
      }
      if (redMix > 0.38) {
        return isLight
          ? 'rgba(59,130,246,' + (alpha * 0.60).toFixed(3) + ')'
          : 'rgba(99,102,241,' + (alpha * 0.80).toFixed(3) + ')';
      }
      return isLight
        ? 'rgba(37,99,235,' + (alpha * 0.50).toFixed(3) + ')'
        : 'rgba(37,99,235,' + (alpha * 0.84).toFixed(3) + ')';
    }

    function drawBgWave(t) {
      if (!w || !h) return;
      if (document.documentElement.getAttribute('data-ambient') === 'off') {
        ctx.clearRect(0, 0, w, h);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      var cols = w < 640 ? 40 : 76;
      var rows = w < 640 ? 9 : 13;
      var px = pointer.sx * 20;
      var py = pointer.sy * 12;

      for (var band = 0; band < 2; band++) {
        var dir = band === 0 ? 1 : -1;
        var yAnchor = band === 0 ? h * 0.24 : h * 0.78;
        for (var r = 0; r < rows; r++) {
          var vn = r / (rows - 1);
          for (var i = 0; i < cols; i++) {
            var un = i / (cols - 1);
            var x = un * (w + 60) - 30 + px * (0.2 + vn * 0.4) * dir;
            var drift = Math.sin(un * 4.4 * dir - t * 0.52 + vn * 1.9 + band * 2.2) * (h * 0.085)
                      + Math.cos(un * 7.6 + vn * 2.7 - t * 0.34) * (h * 0.028);
            var slope = band === 0 ? (0.5 - un) * h * 0.24 : (un - 0.5) * h * 0.20;
            var spread = (vn - 0.5) * (h * 0.22) * (0.55 + 0.45 * Math.sin(un * Math.PI));
            var y = yAnchor + slope + spread + drift + py * (0.15 + vn * 0.32);

            if (y < -4 || y > h + 4 || x < -4 || x > w + 4) continue;
            var edge = Math.sin(un * Math.PI) * Math.sin(vn * Math.PI);
            var redMix = (Math.sin(vn * Math.PI * 2.5 + un * 3.5 - t * 0.35 + band) * 0.5 + 0.5) * (vn > 0.48 ? 0.85 : 0.2);
            var alpha = Math.max(0.03, Math.min(0.38, edge * 0.36));
            ctx.fillStyle = dotColor(redMix, alpha);
            ctx.fillRect(x, y, 1.35, 1.35);
          }
        }
      }
    }

    function drawHeroWave(t) {
      if (!heroCtx || !hw || !hh) return;
      if (document.documentElement.getAttribute('data-ambient') === 'off') {
        heroCtx.clearRect(0, 0, hw, hh);
        return;
      }
      heroCtx.clearRect(0, 0, hw, hh);
      var cols = hw < 640 ? 64 : 124;
      var rows = hw < 640 ? 14 : 20;
      var px = pointer.sx * 18;
      var py = pointer.sy * 10;

      for (var r = 0; r < rows; r++) {
        var vn = r / (rows - 1);
        for (var i = 0; i < cols; i++) {
          var un = i / (cols - 1);
          var x = un * hw + px * (0.25 + vn * 0.45);
          var phase = un * Math.PI * 2.6 - t * 0.65;
          var twist = Math.sin(phase + vn * 1.9) * (hh * 0.24);
          var braid = Math.cos(phase * 0.72 - vn * 2.5 + t * 0.28) * (hh * 0.14);
          var y = hh * 0.5 + twist * (0.5 + vn * 0.55) + braid * (vn - 0.5) * 1.5 + py * (0.2 + vn * 0.35);

          if (y < 0 || y > hh || x < 0 || x > hw) continue;
          var env = Math.sin(un * Math.PI) * (0.32 + 0.68 * Math.sin(vn * Math.PI));
          var isRed = (r === 5 || r === 13) && Math.sin(un * 9 - t * 0.8) > -0.15;
          var alpha = Math.max(0.04, Math.min(0.92, env * 0.88));
          heroCtx.fillStyle = dotColor(isRed ? 0.84 : (r % 5 === 0 ? 0.48 : 0.14), alpha);
          heroCtx.fillRect(x, y, 1.55, 1.55);
        }
      }
    }

    var raf = 0;
    function render(now) {
      var t = reduced ? 0.6 : now * 0.001;
      pointer.sx += (pointer.nx - pointer.sx) * 0.05;
      pointer.sy += (pointer.ny - pointer.sy) * 0.05;
      drawBgWave(t);
      drawHeroWave(t);
      if (!reduced) raf = requestAnimationFrame(render);
    }

    function play() { if (!raf) raf = requestAnimationFrame(render); }
    function pause() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pause(); else play();
    });
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () {
        render(performance.now());
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-ambient'] });
    }
    window.repaintSpaceXSIWaves = function () { render(performance.now()); };
    play();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
