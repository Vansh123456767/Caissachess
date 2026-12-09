(function () {
  var splash = document.getElementById('caissa-startup-splash');
  var barFill = document.getElementById('caissa-splash-bar-fill');
  var percentEl = document.getElementById('caissa-splash-percent');
  var progressTrack = document.getElementById('caissa-splash-progressbar');

  // Apply light/dark surface immediately from saved user preferences or system preference
  var isDark = false;
  try {
    var rawPrefs = window.localStorage.getItem('caissa_prefs_v1');
    if (rawPrefs) {
      var parsed = JSON.parse(rawPrefs);
      if (parsed && parsed.theme === 'dark') isDark = true;
    } else if (
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      isDark = true;
    }
  } catch (e) {
    // Ignore storage access errors in restricted browsers
  }

  if (splash) {
    splash.style.backgroundColor = isDark ? '#09090b' : '#fafaf9';
    splash.style.color = isDark ? '#f4f4f5' : '#1c1917';
    var titleEl = document.getElementById('caissa-splash-title');
    var labelEl = document.getElementById('caissa-splash-label');
    var ringBg = document.getElementById('caissa-splash-ring-bg');
    var ringArc = document.getElementById('caissa-splash-ring-arc');
    if (titleEl) titleEl.style.color = isDark ? '#f4f4f5' : '#1c1917';
    if (labelEl) labelEl.style.color = isDark ? '#d4d4d8' : '#44403c';
    if (percentEl) percentEl.style.color = isDark ? '#a1a1aa' : '#78716c';
    if (progressTrack) {
      progressTrack.style.backgroundColor = isDark ? '#27272a' : '#e7e5e4';
    }
    if (barFill) {
      barFill.style.backgroundColor = isDark ? '#10b981' : '#059669';
    }
    if (ringBg) {
      ringBg.setAttribute('stroke', isDark ? '#27272a' : '#e7e5e4');
    }
    if (ringArc) {
      ringArc.setAttribute('stroke', isDark ? '#10b981' : '#059669');
    }
  }

  // Ensure returning PWA visitors in Chrome don't stay stuck on a pre-splash cached HTML shell
  try {
    if ('serviceWorker' in navigator) {
      var initialController = navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!initialController) return;
        try {
          if (!window.sessionStorage.getItem('caissa_sw_reloaded_v1')) {
            window.sessionStorage.setItem('caissa_sw_reloaded_v1', '1');
            window.location.reload();
          }
        } catch (err) {
          // ignore storage errors
        }
      });
      if (navigator.serviceWorker.getRegistrations) {
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          for (var i = 0; i < regs.length; i++) {
            try {
              regs[i].update();
            } catch (err) {
              // ignore update errors
            }
          }
        });
      }
    }
  } catch (e) {
    // Ignore unsupported SW environments
  }

  if (!splash) {
    window.__CAISSA_SPLASH_DONE__ = true;
    return;
  }

  var MIN_DURATION_MS = 6000;
  var HOLD_MS = 180;
  var FADE_MS = 320;
  var startTime = Date.now();
  var finished = false;
  var rafId = 0;
  var intervalId = 0;

  function dismissNow() {
    if (finished) return;
    finished = true;
    if (rafId && window.cancelAnimationFrame) window.cancelAnimationFrame(rafId);
    if (intervalId) window.clearInterval(intervalId);
    if (barFill) barFill.style.width = '100%';
    if (percentEl) percentEl.textContent = '100%';
    if (progressTrack) progressTrack.setAttribute('aria-valuenow', '100');

    window.setTimeout(function () {
      splash.style.opacity = '0';
      splash.style.pointerEvents = 'none';
      window.setTimeout(function () {
        if (splash && splash.parentNode) {
          splash.parentNode.removeChild(splash);
        }
        window.__CAISSA_SPLASH_DONE__ = true;
      }, FADE_MS);
    }, HOLD_MS);
  }

  window.__caissaDismissSplash = function () {
    if (!splash) return;
    splash.style.opacity = '0';
    splash.style.pointerEvents = 'none';
    if (splash.parentNode) {
      splash.parentNode.removeChild(splash);
    }
    finished = true;
    window.__CAISSA_SPLASH_DONE__ = true;
  };

  function update() {
    if (finished) return;
    if (window.__CAISSA_APP_ERROR__) {
      window.__caissaDismissSplash();
      return;
    }

    var elapsed = Math.max(0, Date.now() - startTime);
    var t = Math.min(1, elapsed / MIN_DURATION_MS);
    var smooth = -(Math.cos(Math.PI * t) - 1) / 2;
    var eased = 0.45 * t + 0.55 * smooth;
    var pct = Math.min(100, Math.max(0, Math.round(eased * 100)));

    // Keep at 99% until both >= 6s AND React has mounted (with a 15s failsafe)
    var appMounted = Boolean(window.__CAISSA_APP_MOUNTED__);
    if (t >= 1 && !appMounted && elapsed < 15000) {
      pct = 99;
      eased = 0.99;
    }

    if (barFill) barFill.style.width = (eased * 100).toFixed(2) + '%';
    if (percentEl) percentEl.textContent = pct + '%';
    if (progressTrack) progressTrack.setAttribute('aria-valuenow', String(pct));

    if (t >= 1 && (appMounted || elapsed >= 15000)) {
      dismissNow();
    }
  }

  function tick() {
    update();
    if (!finished && window.requestAnimationFrame) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  if (window.requestAnimationFrame) {
    rafId = window.requestAnimationFrame(tick);
  }
  intervalId = window.setInterval(update, 50);
})();
