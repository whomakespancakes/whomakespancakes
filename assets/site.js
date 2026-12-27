// Click-to-zoom images.
(function () {
  // ── Silent loops: hold still for people who prefer reduced motion ──
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll("video.loop").forEach(function (v) { v.autoplay = false; v.pause(); v.controls = !v.closest("a"); });
  }

  // ── Lightbox ──
  var zoomables = document.querySelectorAll("img.zoomable");
  if (zoomables.length) {
    var box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Image");
    var big = document.createElement("img");
    box.appendChild(big);
    document.body.appendChild(box);
    var close = function () { box.classList.remove("open"); big.removeAttribute("src"); };
    box.addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    zoomables.forEach(function (img) {
      img.tabIndex = 0;
      var open = function () {
        big.src = img.currentSrc || img.src;
        big.alt = img.alt;
        box.classList.add("open");
      };
      img.addEventListener("click", open);
      img.addEventListener("keydown", function (e) { if (e.key === "Enter") open(); });
    });
  }
})();

// Sliders on case study pages.
(function () {
  document.querySelectorAll("[data-dial]").forEach(function (d) {
    var r = d.querySelector("input"), v = r.dataset.values.split(",");
    var set = function () {
      d.style.setProperty("--at", r.value / r.max * 100 + "%");
      d.style.setProperty("--f", r.value / r.max);
      d.querySelectorAll("[data-out]").forEach(function (o) { o.textContent = v[r.value] + " billion"; });
      r.setAttribute("aria-valuetext", v[r.value] + " billion");
    };
    r.addEventListener("input", set); set();
  });
  document.querySelectorAll("[data-wipe]").forEach(function (w) {
    var r = w.querySelector("input");
    var set = function () { w.style.setProperty("--x", r.value + "%"); };
    r.addEventListener("input", set); set();
  });
})();

// From home into a work and back: the picture you picked becomes the picture at the top of the page.
// Browsers without page transitions just open the page.
(function () {
  var home = document.querySelector("[data-tour]");
  if (!home || !("PageRevealEvent" in window)) return;
  function slug(url) { return ((url || "").match(/\/([a-z-]+)\/(?:index\.html)?(?:[#?].*)?$/) || [])[1]; }
  function picture(s) {            // the picture of that work that is in sight right now
    return [].slice.call(home.querySelectorAll('a[href$="' + s + '/"]')).map(function (a) { return a.matches(".t-frame") ? a : a.querySelector("i"); }).filter(function (m) {
      var r = m && m.getBoundingClientRect(); if (!r || !r.width || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
      return m.contains(document.elementFromPoint(Math.max(1, Math.min(innerWidth - 1, r.left + r.width / 2)), Math.max(1, Math.min(innerHeight - 1, r.top + r.height / 2))));
    })[0];
  }
  function name(url, transition) {
    var s = slug(url), m = s && picture(s); if (!m) return;
    m.style.viewTransitionName = "work"; transition.finished.finally(function () { m.style.viewTransitionName = ""; });
  }
  addEventListener("pageswap", function (e) { if (e.viewTransition && e.activation) name(e.activation.entry.url, e.viewTransition); });
  addEventListener("pagereveal", function (e) { var a = window.navigation && navigation.activation; if (e.viewTransition && a && a.from) name(a.from.url, e.viewTransition); });
})();

// Long pages: one press and you are at the top again.
(function () {
  var b = document.createElement("button"), queued = false;
  b.type = "button"; b.className = "to-top"; b.setAttribute("aria-label", "Back to top"); b.title = "Back to top";
  b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 20V4.5M5 11.5l7-7 7 7"/></svg>';
  b.addEventListener("click", function () { scrollTo({ top: 0, behavior: "instant" }); b.blur(); });
  function set() {
    queued = false;
    var on = scrollY > innerHeight && document.documentElement.scrollHeight > innerHeight * 3, card = document.querySelector(".adding");
    b.classList.toggle("on", on);
    if (on) b.style.marginRight = card && card.offsetWidth ? card.offsetWidth + 8 + "px" : "";   // next to the card of this work, never over it
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(set); } }
  document.body.appendChild(b); addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); ask();
})();
