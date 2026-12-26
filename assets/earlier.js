// Earlier works: the two that open in place, the kiosk, the walk toward the screen and the subway day.
(function () {
  // ── Open in place ──
  document.querySelectorAll("[data-open]").forEach(function (b) {
    var d = document.getElementById(b.dataset.open), v = d.querySelector("video");
    b.addEventListener("click", function () { d.showModal(); });
    // Tarot Card comes to life at a tap; Mini Mac comes closer
    if (v) d.querySelector(".peek-row").addEventListener("click", function () { if (v.paused) v.play().catch(function () {}); else v.pause(); });
    d.querySelectorAll("[data-closer]").forEach(function (c) { c.addEventListener("click", function () { c.setAttribute("aria-pressed", String(c.classList.toggle("near-by"))); }); });
    d.addEventListener("close", function () { if (v) v.pause(); });
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
  });

  // ── Follow Receipt: every screen of the kiosk ──
  document.querySelectorAll("[data-kiosk]").forEach(function (k) {
    var screens = JSON.parse(k.querySelector("script").textContent), view = k.querySelector(".kiosk-screen");
    var by = {}; screens.forEach(function (s) { by[s.id] = s; });
    by.receipt = { h: "Thank you for following!", t: "Take your receipt. To unfollow, please scan the barcode.", go: [["Scan the barcode", "sure"]], print: "follow" };
    if (k.dataset.kiosk === "wall") { by.start.go[0][1] = "login"; by.login = { h: "Log in", t: "name", go: [["Print my receipt", "receipt"]] }; }
    by.bye = { h: "You are not following.", t: "", go: [["Back", "start"]] };
    by.done.go = [["Start again", "start"]]; by.done.print = "refund";
    function make(tag, text, parent) { var e = document.createElement(tag); if (text) e.textContent = text; parent.appendChild(e); return e; }
    function show(id, focus) {
      var s = by[id]; view.textContent = ""; view.dataset.screen = id;
      make("h4", s.h, view);
      if (s.t === "write") { var w = make("textarea", "", view); w.rows = 2; w.setAttribute("aria-label", s.h); }
      else if (s.t === "name") {
        var who = make("input", "", view); who.type = "text"; who.maxLength = 18; who.autocomplete = "off"; who.placeholder = "Your name"; who.setAttribute("aria-label", "Your name"); who.value = k.dataset.name || "";
        who.addEventListener("input", function () { k.dataset.name = who.value.trim(); });
        who.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); view.querySelector(".kiosk-go button").click(); } });
        if (focus) setTimeout(function () { who.focus({ preventScroll: true }); }, 0);
      } else if (Array.isArray(s.t)) {
        var f = make("fieldset", "", view); f.setAttribute("aria-label", s.h);
        s.t.forEach(function (o) { var l = make("label", "", f), r = make("input", "", l); r.type = "radio"; r.name = "kiosk"; make("span", o, l); });
      } else if (s.t) make("p", s.t, view);
      var row = make("div", "", view); row.className = "kiosk-go";
      s.go.forEach(function (g, i) {
        var b = make("button", g[0], row); b.type = "button"; b.addEventListener("click", function () { show(g[1], true); });
        if (!i && focus && s.t !== "name") b.focus({ preventScroll: true });
      });
      k.querySelectorAll("[data-print]").forEach(function (p) { p.hidden = p.dataset.print !== s.print; });
      k.dispatchEvent(new CustomEvent("kiosk-screen", { detail: s.print || "" }));
    }
    show("start");
  });

  // ── Floating Between Realities: six pictures from far to close ──
  document.querySelectorAll("[data-near]").forEach(function (n) {
    var r = n.querySelector("input"), all = n.querySelectorAll("img"), view = n.querySelector(".near-view");
    function set() {
      var f = r.value / 100, at = Math.min(5, Math.floor(f * 6)), cm = Math.round(100 - f * 95);
      all.forEach(function (i, k) { i.classList.toggle("on", k === at); });
      view.style.setProperty("--grow", 1 + (f * 6 - at) * .16);
      r.style.setProperty("--f", f);
      n.querySelector("output").textContent = cm + " cm";
      r.setAttribute("aria-valuetext", cm + " centimeters away");
    }
    r.addEventListener("input", set); set();
  });

  // ── Urban Reflections: a weekday at Dongjak Station ──
  document.querySelectorAll("[data-day]").forEach(function (d) {
    var v = d.dataset.crowd.split(",").map(Number), c = d.dataset.scale.split(","), r = d.querySelector("input"), bars = d.querySelectorAll("rect");
    function set() {
      var i = +r.value, m = 330 + i * 30, n = v[i], t = String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
      var wait = n >= 176 ? 100 : n >= 150 ? 200 : n >= 100 ? 300 : n >= 50 ? 500 : 700;
      d.querySelector("[data-time]").textContent = t;
      d.querySelector("[data-level]").textContent = n;
      d.querySelector("[data-state]").textContent = "The motor waits " + wait + " ms between moves." + (wait === 100 ? " This is as fast as it gets." : "");
      d.style.setProperty("--now", c[Math.min(20, Math.round(n / 10))]);
      r.style.setProperty("--f", i / 38);
      r.setAttribute("aria-valuetext", t + ", congestion " + n);
      bars.forEach(function (b, k) { b.classList.toggle("on", k === i); });
    }
    d.querySelector("svg").addEventListener("pointermove", function (e) { var b = this.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 1024; r.value = Math.max(0, Math.min(38, Math.floor((x - 40) / 25))); set(); });
    r.addEventListener("input", set); set();
  });
})();
