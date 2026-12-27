// Scenes made of the work's own pictures, moved by scrolling (no canvas). Without the motion they stand as a plain row of pictures.
//   mac    Mini Mac: the app on a phone, the kiosk, the box, the street
//   visit  Follow Receipt: scan, choose, and the receipt comes out
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("cine")) return;
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function step(a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }
  function mix(a, b, t) { return a + (b - a) * t; }
  var SCENES = {
    mac: function (q) {
      var phone = q(".r-phone"), app = q(".r-app"), row = q(".r-row"), kiosk = q(".r-kiosk"), box = q(".r-box"), street = q(".r-street"), hand = [0, 0], now = [0, 0];
      var ROW = 1208 / 900, RH = 316 / 900;   // where the Mini Mac row stands on the app screen, in screen widths
      q("").addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") hand = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5]; }, { passive: true });
      return function (p, w, h, t) {
        now[0] += (hand[0] - now[0]) * .07; now[1] += (hand[1] - now[1]) * .07;
        var tall = w < h, pw = tall ? Math.min(w * .58, h * .29) : Math.min(h * .40, w * .30), sw = pw * .93, sh = sw * 2.02, max = sw * 1949 / 900 - sh, want = sw * ROW - sh * .42;
        // the phone comes up, its page scrolls down to the Mini Mac, and that row steps out of the screen
        var come = step(-.04, .09, p), roll = step(.10, .24, p), lift = step(.25, .33, p) * (1 - step(.40, .45, p)), away = step(.43, .53, p), y = Math.min(max, want) * roll;
        phone.style.width = pw + "px"; phone.style.height = sh + pw * .07 + "px";
        phone.style.transform = "translate(-50%,-50%) translate3d(" + (tall ? 0 : w * .10) + "px," + (tall ? -h * .09 : 0) + "px,0) translateY(" + ((1 - come) * h * .75 - away * h * 1.2) + "px) rotateX(" + (mix(38, 6, come) - now[1] * 14 - away * 20) + "deg) rotateY(" + (mix(-34, -20, step(0, .24, p)) + lift * 6 + Math.sin(t * .7) * 1.5 + now[0] * 22) + "deg) rotateZ(" + mix(8, 2, come) + "deg)";
        app.style.transform = "translateY(" + -y + "px)";
        row.style.top = pw * .035 + sw * ROW - y + "px"; row.style.transform = "translateZ(" + lift * pw * .42 + "px) scale(" + (1 + lift * .10) + ")"; row.style.opacity = step(.22, .235, p) ; row.style.boxShadow = "0 " + lift * 40 + "px " + lift * 60 + "px rgba(10,60,50," + lift * .35 + ")"; row.style.height = sw * RH + "px";
        // the kiosk: first only its screen, then all of it
        var k = step(.47, .62, p); kiosk.style.opacity = step(.46, .50, p); kiosk.style.visibility = p > .455 && p < .74 ? "visible" : "hidden";
        var kh = tall ? h * .66 : h * .96; kiosk.style.height = kh + "px"; kiosk.style.width = kh * 1500 / 2189 + "px"; kiosk.style.transform = "translate(-50%,-50%) translate(" + (tall ? 0 : w * .08) + "px," + (tall ? -h * .10 : 0) + "px) scale(" + mix(tall ? 2.0 : 2.5, 1, k) + ") translate(" + mix(8.5, 0, k) + "%," + mix(20, 0, k) + "%)";
        // the box opens as a circle out of the kiosk's checkout button, the street out of the box
        function hole(el, a, b, x, y, z, right) { var g = step(a, b, p); el.style.visibility = g ? "visible" : "hidden"; el.style.clipPath = g < 1 ? "circle(" + g * Math.hypot(w, h) + "px at " + x * 100 + "% " + y * 100 + "%)" : "none"; el.firstElementChild.style.transform = "translateX(" + (right || 0) + "%) scale(" + z + ")"; }
        hole(box, .645, .73, tall ? .58 : .61, tall ? .37 : .46, mix(1.5, 1, step(.64, .84, p)), tall ? 0 : 10);
        hole(street, .825, .90, .5, .5, mix(2.1, 1, step(.83, .99, p)));
      };
    },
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
