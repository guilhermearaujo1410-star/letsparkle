(function () {
  var doc = document.documentElement;
  var motion = doc.classList.contains("js-motion");
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* header shadow */
  var head = $(".site-head");
  var onScroll = function () { if (head) head.classList.toggle("is-scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* mobile callbar: shows once the first call button leaves the screen */
  var bar = $(".callbar"), cta = $("[data-hero-cta]");
  if (bar) {
    if (cta && "IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { bar.classList.toggle("is-on", !e[0].isIntersecting && e[0].boundingClientRect.top < 0); }).observe(cta);
    } else {
      window.addEventListener("scroll", function () { bar.classList.toggle("is-on", window.scrollY > 300); }, { passive: true });
    }
  }

  /* menu */
  var btn = $(".menu-btn"), menu = $("#menu"), main = $("#main");
  function setMenu(open) {
    doc.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (main) main.inert = open;
    if (open) { var f = $("a", menu); if (f) setTimeout(function () { f.focus(); }, 80); }
  }
  if (btn && menu) {
    btn.addEventListener("click", function () { setMenu(!doc.classList.contains("menu-open")); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && doc.classList.contains("menu-open")) { setMenu(false); btn.focus(); } });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
  }

  /* autoplay clips only while visible; reduced motion keeps the poster */
  var autos = $$("video[data-auto]");
  function load(v) { if (!v.dataset.loaded) { $$("source[data-src]", v).forEach(function (s) { s.src = s.dataset.src; }); v.load(); v.dataset.loaded = "1"; } }
  if (motion && "IntersectionObserver" in window) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { rootMargin: "120px 0px", threshold: 0.15 });
    autos.forEach(function (v) { vio.observe(v); });
  }

  /* detail player */
  var player = $("[data-player]");
  if (player) {
    var vid = $("video", player), cap = $(".player__cap", player), bars = $$(".player__bars span", player);
    var items = $$(".player__list button", player), toggle = $(".player__toggle", player);
    var cur = 0, visible = false, paused = !motion, started = false;
    var icons = { pause: toggle.innerHTML, play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l13-7.5z"/></svg>' };
    function paint() { toggle.innerHTML = paused ? icons.play : icons.pause; toggle.setAttribute("aria-label", paused ? "Play clips" : "Pause clips"); }
    function show(i, play) {
      cur = (i + items.length) % items.length;
      var b = items[cur];
      items.forEach(function (x, k) { x.setAttribute("aria-pressed", String(k === cur)); });
      bars.forEach(function (s, k) { s.classList.toggle("done", k < cur); $("i", s).style.width = k < cur ? "100%" : "0"; });
      vid.poster = b.dataset.poster; vid.src = b.dataset.src; cap.textContent = b.dataset.label;
      started = true;
      if (play && !paused) { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
    }
    vid.addEventListener("timeupdate", function () {
      if (vid.duration) $("i", bars[cur]).style.width = Math.min(100, vid.currentTime / vid.duration * 100) + "%";
    });
    vid.addEventListener("ended", function () { if (visible && !paused) show(cur + 1, true); });
    items.forEach(function (b, k) { b.addEventListener("click", function () { if (!motion) paused = false; paint(); show(k, true); if (!motion) vid.play(); }); });
    toggle.addEventListener("click", function () {
      paused = !paused; paint();
      if (paused) vid.pause(); else { if (!started) show(cur, true); else vid.play(); }
    });
    paint();
    vid.poster = items[0].dataset.poster; cap.textContent = items[0].dataset.label;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) {
        visible = e[0].isIntersecting;
        if (visible && !paused) { if (!started) show(0, true); else vid.play(); }
        else vid.pause();
      }, { threshold: 0.35 }).observe(vid);
    }
  }

  /* before / after */
  $$("[data-ba]").forEach(function (ba) {
    var r = $(".ba__range", ba);
    var set = function (v) { ba.style.setProperty("--x", v + "%"); };
    r.addEventListener("input", function () { set(r.value); ba.dataset.touched = "1"; });
    if (motion && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (e) {
        if (!e[0].isIntersecting) return; io.disconnect();
        if (ba.dataset.touched) return;
        var seq = [[50, 88, 700], [88, 12, 1100], [12, 50, 700]], i = 0;
        (function step() {
          if (i >= seq.length || ba.dataset.touched) return;
          var a = seq[i][0], b = seq[i][1], d = seq[i][2], t0 = null;
          requestAnimationFrame(function f(t) {
            if (ba.dataset.touched) return;
            if (!t0) t0 = t; var p = Math.min(1, (t - t0) / d); p = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            var v = a + (b - a) * p; set(v); r.value = v;
            if (p < 1) requestAnimationFrame(f); else { i++; setTimeout(step, 120); }
          });
        })();
      }, { threshold: 0.6 });
      io.observe(ba);
    }
  });

  /* tabs (recurring / deep) */
  $$("[data-tabs]").forEach(function (tl) {
    var tabs = $$("button", tl), pill = $(".tabs__pill", tl), panel = document.getElementById(tl.dataset.tabs);
    function sel(t, focus) {
      tabs.forEach(function (x) { var on = x === t; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1; });
      pill.style.width = t.offsetWidth + "px"; pill.style.transform = "translateX(" + t.offsetLeft + "px)";
      panel.dataset.mode = t.dataset.mode; if (focus) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { sel(t); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); sel(tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length], true); }
      });
    });
    var init = function () { sel(tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0]); };
    init(); window.addEventListener("resize", init);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(init);
  });


  /* Google map: live iframe on the real site; static view inside framed previews */
  $$(".gmap[data-embed]").forEach(function (g) {
    var top = false; try { top = window.top === window.self; } catch (e) {}
    if (!top) return;
    var f = document.createElement("iframe");
    f.src = g.dataset.embed; f.title = "Let’s Sparkle Cleaning on Google Maps"; f.loading = "lazy";
    f.referrerPolicy = "strict-origin-when-cross-origin"; f.allowFullscreen = true;
    g.innerHTML = ""; g.appendChild(f);
  });


  /* warm-up: once the page has loaded, fetch the photos further down in the background,
     so nothing is still loading when people scroll. Skipped when Data Saver is on. */
  (function () {
    var c = navigator.connection; if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) return;
    function go() {
      $$('img[loading="lazy"]').forEach(function (im, i) { setTimeout(function () { im.loading = "eager"; }, i * 60); });
    }
    function idle() { (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(go, { timeout: 2500 }); }
    if (document.readyState === "complete") idle(); else window.addEventListener("load", idle);
  })();

  /* coast map */
  var coast = $(".coast");
  if (coast) {
    var sd = $(".shore-draw", coast); if (sd && sd.getTotalLength) coast.style.setProperty("--len", Math.ceil(sd.getTotalLength()));
    if (motion && "IntersectionObserver" in window) {
      var cio = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { coast.classList.add("is-in"); cio.disconnect(); } }, { threshold: 0.4 });
      cio.observe(coast);
    } else coast.classList.add("is-in");
  }


  var IO = "IntersectionObserver" in window;
  var SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z"/></svg>';
  function once(el, fn, th) {
    if (!IO) { fn(); return; }
    var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { o.disconnect(); fn(); } }, { threshold: th || 0.4 });
    o.observe(el);
  }

  /* count up */
  $$("[data-count]").forEach(function (n) {
    var end = parseFloat(n.dataset.count), dec = (n.dataset.count.split(".")[1] || "").length;
    if (!motion) return;
    n.textContent = (0).toFixed(dec);
    once(n, function () {
      var t0 = null;
      requestAnimationFrame(function f(t) {
        if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1400); p = 1 - Math.pow(1 - p, 3);
        n.textContent = (end * p).toFixed(dec); if (p < 1) requestAnimationFrame(f);
      });
    }, 0.6);
  });

  /* sparkle burst on buttons */
  if (motion) document.addEventListener("pointerdown", function (e) {
    var b = e.target.closest && e.target.closest(".btn"); if (!b) return;
    var r = b.getBoundingClientRect();
    for (var i = 0; i < 6; i++) {
      var s = document.createElement("span"); s.className = "spark"; s.innerHTML = SPARK;
      var a = Math.PI * 2 * i / 6 + Math.random() * 0.6, d = 26 + Math.random() * 22;
      s.style.left = (e.clientX - r.left - 7) + "px"; s.style.top = (e.clientY - r.top - 7) + "px";
      s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d + "px");
      b.appendChild(s); setTimeout(function (x) { x.remove(); }.bind(null, s), 750);
    }
  });

  /* squeegee wipe: before -> after */
  $$("[data-wipe]").forEach(function (w) {
    var lab = $(".wipe__lab", w), rep = $(".wipe__replay", w), busy = false;
    function run() {
      if (busy) return; busy = true;
      w.classList.remove("is-done"); lab.textContent = "Before"; w.style.setProperty("--p", "0%");
      w.classList.add("is-wiping");
      var t0 = null, d = 1500;
      setTimeout(function () {
        requestAnimationFrame(function f(t) {
          if (!t0) t0 = t; var p = Math.min(1, (t - t0) / d); p = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          w.style.setProperty("--p", (p * 100) + "%");
          if (p < 1) return requestAnimationFrame(f);
          w.classList.remove("is-wiping"); w.classList.add("is-done"); lab.textContent = "After"; busy = false;
          var g = document.createElement("span"); g.className = "glint"; g.innerHTML = SPARK;
          g.style.left = "68%"; g.style.top = "30%"; w.appendChild(g); setTimeout(function () { g.remove(); }, 950);
        });
      }, 350);
    }
    rep.addEventListener("click", run);
    if (motion) once(w, run, 0.6);
    else { w.style.setProperty("--p", "100%"); w.classList.add("is-done"); lab.textContent = "After"; }
  });

  /* soap bubbles: drift up, pop when touched */
  $$("[data-bubbles]").forEach(function (sec) {
    var cv = $(".bubbles", sec); if (!cv || !cv.getContext || !motion) return;
    var ctx = cv.getContext("2d"), dark = sec.dataset.bubbles === "dark";
    var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), bs = [], drops = [], on = false, raf = 0;
    function size() { var r = sec.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function make(fromBottom) {
      var r = 6 + Math.pow(Math.random(), 1.8) * (W < 600 ? (dark ? 22 : 14) : 26);
      var ex = dark ? Math.random() * W : (Math.random() < 0.5 ? Math.random() * W * 0.22 : W - Math.random() * W * 0.22);
      return { x: ex, y: fromBottom ? H + r + Math.random() * 80 : Math.random() * H, r: r,
        v: 0.18 + Math.random() * 0.45 + (r < 14 ? 0.2 : 0), ph: Math.random() * 6.28, sw: 0.4 + Math.random() * 0.8, hue: Math.random() * 360 };
    }
    function init() { size(); var n = Math.round(Math.min(10, Math.max(5, W * H / 140000))); bs = []; for (var i = 0; i < n; i++) bs.push(make(false)); }
    function draw(b) {
      var g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      if (dark) { g.addColorStop(0, "rgba(255,255,255,0.02)"); g.addColorStop(0.75, "rgba(214,238,235,0.06)"); g.addColorStop(1, "rgba(255,255,255,0.32)"); }
      else { g.addColorStop(0, "rgba(1,153,156,0.0)"); g.addColorStop(0.75, "rgba(1,153,156,0.05)"); g.addColorStop(1, "rgba(1,153,156,0.28)"); }
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = "hsla(" + ((b.hue + b.y * 0.4) % 360) + ",85%," + (dark ? "78%" : "55%") + "," + (dark ? 0.35 : 0.3) + ")"; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(b.x - b.r * 0.38, b.y - b.r * 0.42, b.r * 0.26, b.r * 0.14, -0.7, 0, 6.283);
      ctx.fillStyle = dark ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.9)"; ctx.fill();
    }
    function tick() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < bs.length; i++) {
        var b = bs[i]; b.y -= b.v; b.ph += 0.012; b.x += Math.sin(b.ph) * b.sw * 0.35;
        if (b.y < -b.r - 10) bs[i] = make(true);
        draw(b);
      }
      for (var k = drops.length - 1; k >= 0; k--) {
        var d = drops[k]; d.x += d.vx; d.y += d.vy; d.vy += 0.12; d.a -= 0.035;
        if (d.a <= 0) { drops.splice(k, 1); continue; }
        ctx.beginPath(); ctx.arc(d.x, d.y, d.s, 0, 6.283); ctx.fillStyle = (dark ? "rgba(255,255,255," : "rgba(1,153,156,") + d.a + ")"; ctx.fill();
      }
      raf = on ? requestAnimationFrame(tick) : 0;
    }
    function pop(x, y, hover) {
      for (var i = 0; i < bs.length; i++) {
        var b = bs[i], dx = x - b.x, dy = y - b.y;
        if (dx * dx + dy * dy < Math.pow(b.r + (hover ? 2 : 12), 2)) {
          for (var j = 0; j < 9; j++) { var a = Math.random() * 6.283, sp = 1 + Math.random() * 2.4; drops.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, s: 1 + Math.random() * 2, a: 0.9 }); }
          bs[i] = make(true); return true;
        }
      }
      return false;
    }
    function xy(e) { var r = sec.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    sec.addEventListener("pointerdown", function (e) { if (e.target.closest("a,button,input,video")) return; var p = xy(e); pop(p[0], p[1], false); });
    sec.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; var p = xy(e); pop(p[0], p[1], true); });
    init();
    window.addEventListener("resize", function () { var w = W; size(); if (Math.abs(w - W) > 80) init(); });
    if (IO) new IntersectionObserver(function (e) { on = e[0].isIntersecting && !document.hidden; if (on && !raf) raf = requestAnimationFrame(tick); }).observe(sec);
    document.addEventListener("visibilitychange", function () { if (document.hidden) on = false; else { on = true; if (!raf) raf = requestAnimationFrame(tick); } });
  });

  $$("[data-year]").forEach(function (n) { n.textContent = new Date().getFullYear(); });
})();
