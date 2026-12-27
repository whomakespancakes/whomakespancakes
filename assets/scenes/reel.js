// Scenes made of the work's own pictures, moved by scrolling (no canvas). Without the motion they stand as a plain row of pictures.
//   visit  Follow Receipt: scan, choose, and the receipt comes out
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("cine")) return;
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function step(a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }
  function mix(a, b, t) { return a + (b - a) * t; }
  var SCENES = {
    visit: function (q) {
      var pics = [].slice.call(q("").querySelectorAll(".r-photo")), paper = q(".r-paper"), slot = q(".r-slot");
      return function (p, w, h) {
        var at = [0, .30, .58];
        pics.forEach(function (e, i) { var o = i ? step(at[i], at[i] + .05, p) : 1; e.style.opacity = o; e.firstElementChild.style.transform = "scale(" + mix(1.12, 1, step(at[i] - .04, at[i] + .34, p)) + ")"; });
        // the real receipt, printed top first; it stops, as printers do, after every part
        var out = 0; [.06, .20, .34, .48, .62].forEach(function (a, i) { out += [.10, .22, .20, .28, .20][i] * step(a, a + .09, p); });
        var tear = step(.80, .92, p); paper.style.transform = "translateY(" + (out - 1) * 100 + "%) translateY(" + tear * h * .035 + "px) rotate(" + tear * -2.5 + "deg)"; paper.parentNode.style.overflow = tear ? "visible" : "hidden"; slot.style.opacity = 1;
      };
    }
  };
  document.querySelectorAll("[data-reel]").forEach(function (el) {
    var stage = el.firstElementChild, q = function (s) { return s ? stage.querySelector(s) : stage; }, draw = SCENES[el.dataset.reel](q), p = null, on = false, last = 0;
    var words = [].slice.call(el.querySelectorAll("[data-say]")).map(function (e) { var d = e.dataset.say.split(" "); return [e, +d[0], +d[1]]; });
    function tick(now) {
      if (!on) return;
      var r = el.getBoundingClientRect(), g = clamp(-r.top / (r.height - stage.offsetHeight)), dt = Math.min(60, now - last || 16); last = now;
      p = p === null ? g : Math.abs(g - p) < .0002 ? g : p + (g - p) * (1 - Math.exp(-dt / 130)); draw(p, stage.clientWidth, stage.clientHeight, now / 1000);
      words.forEach(function (w) { var o = step(w[1], w[1] + .02, p) * (1 - step(w[2] - .02, w[2], p)); w[0].style.opacity = o; w[0].style.visibility = o ? "visible" : "hidden"; });
      requestAnimationFrame(tick);
    }
    new IntersectionObserver(function (e) { var was = on; on = e[e.length - 1].isIntersecting; if (on && !was) { p = null; requestAnimationFrame(tick); } }, { rootMargin: "10% 0px" }).observe(el);
  });
})();
