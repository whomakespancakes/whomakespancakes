// Home, told by scrolling. Each work has its own color; the next color runs down the screen like syrup.
// The work's picture stays in the middle the whole way, so the work is always what you look at.
// Ingredients only move around the picture and behind it, never over it.
// Without this script, or when less motion is asked for, the plain home stays.
(function () {
  var tour = document.querySelector("[data-tour]");
  if (!tour || matchMedia("(prefers-reduced-motion: reduce)").matches || !CSS.supports("clip-path", "path('M0 0')")) return;
  document.documentElement.classList.add("tour-on");
  var stage = tour.firstElementChild, open = stage.querySelector(".t-open"), lead = stage.querySelector(".t-lead"), slot = stage.querySelector("[data-slot]"), mark = stage.querySelector(".t-mark");
  var scenes = [].slice.call(stage.querySelectorAll(".t-scene")), dots = [].slice.call(stage.querySelectorAll(".t-nav button")), track = stage.querySelector(".t-track"), nav = stage.querySelector(".t-nav"), roll = stage.querySelector(".t-roll"), line = stage.querySelector(".t-line i");
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); }, mix = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  var spring = function (v) { v = clamp(v); return 1 - Math.pow(1 - v, 3) * Math.cos(v * 5); };   // ingredients land with a small bounce
  // in screens of scrolling: when each color starts to run and when it has covered the screen
  var AT = [[.12, .95], [1.95, 2.8], [3.8, 4.65], [5.65, 6.5], [7.5, 8.3]], END = 12;
  // once its color is in, each picture comes forward to fill the screen, stays, and steps back before the next color
  var near = function (t) { var v = 0; AT.slice(0, 4).forEach(function (a) { v = Math.max(v, ease(a[1] + .08, a[1] + .42, t) * (1 - ease(a[1] + .62, a[1] + .96, t))); }); return v; };

  function letters(el) {
    var out = [], word = 0;
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType !== 3) return walk(c);
        var f = document.createDocumentFragment();
        c.textContent.split("").forEach(function (ch) {
          if (ch === " ") return f.appendChild(document.createTextNode(" "));
          var s = document.createElement("span"); s.textContent = ch; f.appendChild(s); s.word = word; out.push(s);
        });
        n.replaceChild(f, c); word++;
      });
    })(el);
    return out;
  }
  // where the ingredients sit: across, down (share of the screen), size, how fast they pass, turn. The middle belongs to the picture.
  var WIDE = [[.085, .52, .13, .7, -20], [.925, .50, .12, .5, 24], [.055, .84, .11, 1.1, 40], [.92, .86, .16, .9, -14], [.165, 1.04, .09, .6, 12], [.845, 1.08, .09, .8, -36]];
  var TALL = [[.13, .11, .22, .3, -20], [.87, .09, .20, .3, 24], [.13, .87, .24, .5, 30], [.86, .89, .28, .5, -14]];
  var S = scenes.map(function (el, i) {
    var name = el.querySelector(".t-name, h2"), bits = (el.dataset.bits || "").split(" ").filter(Boolean);
    var s = { el: el, name: name, frame: el.querySelector(".t-frame"), about: el.querySelector(".t-about"), video: (i ? el : lead).querySelector("video"), bits: [] };
    if (name) s.letters = letters(name);
    if (bits.length) WIDE.forEach(function (_, k) { var m = new Image(); m.src = bits[k % bits.length]; m.alt = ""; m.className = "t-bit"; el.insertBefore(m, el.firstChild); s.bits.push(m); });
    if (s.video && i) s.video.addEventListener("playing", function () { s.video.classList.add("on"); });
    return s;
  });
  var markLetters = letters(mark), W, H, L, F, B, from, tall, R, step, lit = -1, cards = [];

  function measure() {
    W = stage.clientWidth; H = open.clientHeight; L = stage.clientHeight; tall = W < 761;   // L is taller than H by a phone's address bar
    tour.style.height = END * H + L + "px";
    var w = tall ? W - 32 : Math.min(W * .60, H * .55 * 16 / 9), h = tall ? w * 3 / 4 : w * 9 / 16;
    F = { w: w, h: h, x: (W - w) / 2, y: tall ? H * .36 : H * .86 - h };
    F.up = tall ? 0 : (H - h) / 2 - F.y;   // how far a picture rises when it comes forward
    B = Math.min(W * (tall ? 1 : .955), H * .86 * w / h) / w;
    var pad = parseFloat(getComputedStyle(open).paddingLeft) * 2, words = [].slice.call(mark.querySelectorAll("em"));
    mark.style.fontSize = "100px"; words.forEach(function (e) { e.style.width = "max-content"; });
    var mw = tall ? Math.max.apply(null, words.map(function (e) { return e.offsetWidth; })) : mark.offsetWidth;
    words.forEach(function (e) { e.style.width = ""; }); mark.style.fontSize = 100 * (W - pad) / mw + "px";
    var a = slot.getBoundingClientRect(), b = stage.getBoundingClientRect(); from = { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
    S.forEach(function (s) {
      if (s.frame) { s.frame.style.width = w + "px"; s.frame.style.height = h + "px"; }
      if (s.about) { s.about.style.left = F.x + "px"; s.about.style.width = w + "px"; s.about.style.top = F.y + h + 12 + "px"; }
      if (!s.name) return;
      if (!s.frame && s.el !== scenes[0]) { s.letters.forEach(function (l) { l.wide = l.offsetWidth; }); return; }
      s.name.style.fontSize = "100px";
      var gap = tall ? 12 : H * .032, foot = .07;   // every name stands the same small step above its picture; foot: what its box has below the letters, in ems
      var r = Math.min(W * .93 / s.name.offsetWidth, (F.y - gap - (tall ? 20 : H * .035)) / (s.name.offsetHeight - foot * 100));
      s.name.style.fontSize = 100 * r + "px"; s.name.style.left = (W - s.name.offsetWidth) / 2 + "px"; s.name.style.top = F.y - gap - s.name.offsetHeight + foot * 100 * r + "px";
      s.letters.forEach(function (l) { l.wide = l.offsetWidth; });
    });
    cards = [].slice.call(track.children); R = cards[0].offsetWidth * (tall ? 2.6 : 2); step = 2 * Math.atan(cards[0].offsetWidth * 1.035 / 2 / R);
  }

  // the edge of the running color: long and short drips side by side
  var DRIP = [.55, .18, .9, .32, .7, .12, 1, .4, .62, .22, .82, .3];
  function drip(u, seed) {
    var n = tall ? 5 : 9, w = W / n, half = w / 2, neck = half * .46, big = H * .42 * Math.pow(Math.sin(Math.PI * clamp(u * .94 + .03)), .7);
    var y = mix(-H * .06 - big, L * 1.04, u * u * (3 - 2 * u)), d = "M0 -9H" + W + "V" + y, x = W;
    for (var i = 0; i < n; i++, x -= w) {
      var tip = y + big * DRIP[(i * 5 + seed * 3) % 12];
      d += "C" + [x - neck, y, x - half + neck, tip, x - half, tip].join(" ") + "C" + [x - half - neck, tip, x - w + neck, y, x - w, y].join(" ");
    }
    return "path('" + d + "Z')";
  }

  // the sides come up from below with a round edge, like a plate slid in
  function plate(u) {
    var v = u * u * (3 - 2 * u), bow = H * .34 * (1 - v * v), y = mix(L + bow, 0, v);
    return "path('M0 " + (L + 9) + "V" + y + "Q" + W / 2 + " " + (y - bow * 2) + " " + W + " " + y + "V" + (L + 9) + "Z')";
  }
  // a name grows letter by letter: the first ones stand while the last are still small
  function grow(list, v) {
    var word = -1, back = 0;
    list.forEach(function (l, j) {
      if (l.word !== word) { word = l.word; back = 0; }
      var g = ease(j / list.length * .5, j / list.length * .5 + .5, v);
      l.style.transform = "translate(" + -back + "px," + (1 - g) * 26 + "%) scale(" + mix(.06, 1, g) + ") skewX(" + (1 - g) * -14 + "deg)"; back += l.wide * (1 - mix(.06, 1, g));
    });
  }

  // the picture a work's page opens with, fetched while the work is on screen, so the page is ready when it opens
  function warm(src) { if (src) new Image().src = src; }

  var pos = null, on = false, last = 0, active = -2;
  function goal() { return -tour.getBoundingClientRect().top / H; }
  function draw(t) {
    var tilt = ease(.7, 1.1, t) * (1 - ease(AT[4][0], AT[4][1], t)), big = near(t), now = -1, g = ease(.05, .85, t), P = tall ? TALL : WIDE;
    tilt *= 1 - big;
    var turn = " rotateY(" + Math.sin(t * 2.17) * 5 * tilt + "deg) rotateX(" + Math.cos(t * 1.7) * 2.6 * tilt + "deg) rotate(" + Math.sin(t * 1.3 + 1) * 1.4 * tilt + "deg)";
    lead.style.width = mix(from.w, F.w, g) + "px"; lead.style.height = mix(from.h, F.h, g) + "px";
    lead.style.transform = "translate(" + mix(from.x, F.x, g) + "px," + (mix(from.y, F.y, g) + F.up * big) + "px)" + turn + " scale(" + mix(1, B, big) + ")";
    markLetters.forEach(function (l, k) { l.style.transform = "translateY(" + -ease(.02 + k * .012, .5 + k * .012, t) * 130 + "%)"; });
    S.forEach(function (s, k) {
      var a = AT[k], u = clamp((t - a[0]) / (a[1] - a[0])), next = AT[k + 1], covered = next && t > next[1], local = t - a[0];
      s.el.style.visibility = u === 0 || covered ? "hidden" : "visible";
      if (k === 0) lead.style.visibility = covered ? "hidden" : "";
      if (u > .45) now = k;
      if (u === 0 || covered) return;
      s.el.style.clipPath = u < 1 ? (k === 4 ? plate(u) : drip(u, k)) : "none";
      if (s.letters) grow(s.letters, (local - .22) / .75);
      if (s.frame) {
        s.frame.style.transform = "translate(" + F.x + "px," + (F.y + F.up * big) + "px)" + turn + " scale(" + mix(1, B, big) + ")";
        [].forEach.call(s.frame.children, function (m) { m.style.transform = "scale(" + mix(1.28, 1, ease(.1, 1, u)) + ")"; });
      }
      if (s.name && k < 4) s.name.style.transform = "translateY(" + (tall ? 0 : -big * F.y * 1.35) + "px)";   // the picture pushes the name up and out
      if (s.about) s.about.style.opacity = ease(.8, 1, u) * (1 - ease(0, .3, big));
      s.bits.forEach(function (m, j) {
        var p = P[j]; if (tall && j < 2 && s.name.offsetTop < H * .2) p = null;   // a two-line name needs that room
        m.style.display = p ? "" : "none"; if (!p) return;
        var fall = 1 - spring((u - .15 - j * .05) / .75), size = p[2] * (tall ? W : Math.min(W, H * 1.6)), y = p[1] * H - fall * H * .8 - (local - .85) * p[3] * H * .16;
        m.style.width = size + "px"; m.style.transform = "translate(" + ((p[0] + (p[0] < .5 ? -.16 : .16) * big) * W - size / 2) + "px," + (y - size / 2) + "px) rotate(" + (p[4] + local * p[3] * 38 - fall * 120) + "deg)";
      });
      if (s.el.classList.contains("t-sides")) {
        // the side works hang on a round wall, seen from its middle; scrolling turns the room, one stop per work, and the room takes that work's color
        var q = clamp((t - a[1] - .1) / (END - .3 - a[1])) * (cards.length - 1), stop = Math.floor(q); q = stop + ease(.18, .82, q - stop) - 1.6 * (1 - ease(.1, 1, u));
        cards.forEach(function (c, j) {
          var angle = (j - q) * step, seen = Math.abs(angle) < 1.15; c.style.visibility = seen ? "" : "hidden";
          if (seen) c.style.transform = "translate3d(" + R * Math.sin(angle) + "px,0," + R * (1 - Math.cos(angle)) + "px) rotateY(" + -angle + "rad)";
        });
        roll.style.transform = "translateY(" + -Math.max(-.9, q) * 100 / cards.length + "%)"; line.style.transform = "scaleX(" + clamp(q / (cards.length - 1)) + ")";
        var n = Math.max(0, Math.round(q)); if (n !== lit) { lit = n; warm(cards[n].dataset.hero); s.el.style.setProperty("--c", cards[n].dataset.wall); s.el.style.setProperty("--i", cards[n].dataset.on); }
      }
    });
    nav.style.opacity = ease(.6, 1, t) * (1 - ease(AT[4][0] + .1, AT[4][0] + .5, t)); nav.style.visibility = +nav.style.opacity ? "" : "hidden";
    if (now === active) return; active = now;
    dots.forEach(function (d, k) { d.classList.toggle("on", k === now); if (k === now) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    S.forEach(function (s, k) {
      if (k === Math.max(0, now) && k < 4) warm((s.frame || lead).dataset.hero);
      if (!s.video) return;
      if (k === Math.max(0, now) || k === now + 1) { var q = s.video.play(); if (q) q.catch(function () {}); } else s.video.pause();
    });
  }
  function tick(n) {
    if (!on) return;
    var g = goal(), dt = Math.min(60, n - last || 16); last = n;
    pos = pos === null || Math.abs(g - pos) < .0004 ? g : pos + (g - pos) * (1 - Math.exp(-dt / 120));
    draw(Math.max(0, Math.min(END, pos))); requestAnimationFrame(tick);
  }
  new IntersectionObserver(function (e) { var was = on; on = e[e.length - 1].isIntersecting; if (on && !was) { pos = null; requestAnimationFrame(tick); } }).observe(tour);
  function go(t, smooth) { scrollTo({ top: tour.offsetTop + t * H, behavior: smooth ? "smooth" : "auto" }); }
  dots.forEach(function (d, k) { d.addEventListener("click", function () { go(AT[k][1] + .04, true); }); });
  // keyboard: a focused link brings its own moment into view
  stage.addEventListener("focusin", function (e) {
    stage.scrollLeft = stage.scrollTop = 0;
    var a = e.target.closest("a"); if (!a || !a.matches(":focus-visible")) return;
    if (track.contains(a)) go(mix(AT[4][1] + .1, END - .3, cards.indexOf(a) / (cards.length - 1)));
    else if (open.contains(a)) go(0);
    else if (a.closest(".t-scene")) go(AT[scenes.indexOf(a.closest(".t-scene"))][1] + .04);
  });
  addEventListener("resize", measure);
  measure(); if (document.fonts) document.fonts.ready.then(measure);
})();
