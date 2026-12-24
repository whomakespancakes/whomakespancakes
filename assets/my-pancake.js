// Counts the time spent on each project page and shows the pancake it makes.
// Everything is kept in this browser (localStorage). Only the table (table.js) sends
// a pancake anywhere, and only when the visitor puts it there.
(function () {
  "use strict";
  var K = window.PancakeKitchen, S = window.PancakeSides, KEY = "wmp-pancake", memory = null;

  function read() {
    try { memory = JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { /* storage blocked: keep it for this page only */ }
    if (!memory || typeof memory.t !== "object" || !memory.t) memory = { seed: 1 + Math.floor(Math.random() * 99999), t: {} };
    if (!memory.puts) memory.puts = [];
    if (memory.put) { memory.puts.unshift(memory.put); delete memory.put; }   // kept as a single plate at first
    return memory;
  }
  function write(d) { memory = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* see read() */ } }
  function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function each(sel, fn) { document.querySelectorAll(sel).forEach(fn); }

  // ── The clock ── runs on every page; project pages also add their ingredient
  var READY = 60;                        // seconds on the site before the pancake is announced
  var STEPS = [5, 25, 60, 120];          // seconds with a work at which more of it goes in
  var body = document.body, page = body.getAttribute("data-work");
  var root = document.querySelector(".wordmark").getAttribute("href").replace(/\/?$/, "/");
  var last = Date.now(), active = last, tag, shown;
  ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"].forEach(function (e) {
    window.addEventListener(e, function () { active = Date.now(); }, { passive: true });
  });
  function isReady(d) { return (d.site || 0) >= READY && K.recipe(d.t, d.seed).order.length > 0; }

  window.MyPancake = { read: read, write: write, isReady: isReady, clock: clock, root: root };

  // The work being looked at: the page's own, or one that is open in place on WORKS.
  function looking() {
    var d = document.querySelector("dialog[open]"), k = d ? d.id : page;
    return K.INGREDIENTS[k] || S.FOOD[k] ? k : "";
  }
  function steps(k) { return S.FOOD[k] ? [S.SEEN, S.FOOD[k].opens] : STEPS; }

  setInterval(function () {
    var now = Date.now(), dt = Math.min(now - last, 1500) / 1000; last = now;
    // a hidden tab or a minute without moving doesn't count; watching an embedded video does
    var watching = document.activeElement && document.activeElement.tagName === "IFRAME";
    if (document.visibilityState !== "visible" || (!watching && now - active > 60000)) return;
    var d = read(), was = isReady(d), slug = looking(), before = d.t[slug] || 0;
    d.site = (d.site || 0) + dt;
    if (slug) d.t[slug] = before + dt;
    write(d);
    if (slug) grow(slug, d, steps(slug).some(function (x) { return before < x && d.t[slug] >= x; }));
    else if (tag) { tag.remove(); tag = null; }
    if (!d.told && isReady(d)) announce(d);
    if (said) say(d);
    if (!was && isReady(d) && canvas) render(true);
  }, 1000);

  // ── In the corner of a project page: a small pancake that grows while you read ──
  // On an earlier work it is that work's side dish, which opens if you stay.
  function grow(slug, d, more) {
    var s = d.t[slug] || 0, side = S.FOOD[slug], it = side || K.INGREDIENTS[slug];
    if (tag && shown !== slug) { tag.remove(); tag = null; }
    if (!tag) {
      shown = slug;
      tag = document.createElement("a");
      tag.className = side ? "adding small" : "adding"; tag.href = root + "pancake/";
      tag.innerHTML = "<canvas aria-hidden=\"true\"></canvas><span><b></b><small></small></span><i></i>";
      tag.style.setProperty("--fill", it.color);
      (document.querySelector("dialog[open]") || body).appendChild(tag);
      more = true;
    }
    var at = steps(slug), next = at.filter(function (x) { return x > s; })[0], prev = at.filter(function (x) { return x <= s; }).pop() || 0;
    tag.querySelector("b").textContent = side ? it.name : isReady(d) ? "Your pancake is ready" : "Your pancake is cooking";
    tag.querySelector("small").textContent = (s < 5 && !side ? "Adding " : "") + (side ? "" : it.name + " ") + clock(s);
    tag.querySelector("i").style.width = (next ? (s - prev) / (next - prev) * 100 : 100) + "%";
    if (!more) return;
    if (side) S.mini(tag.querySelector("canvas"), slug, S.level(slug, d.t) === 2);
    else K.serve(tag.querySelector("canvas"), K.recipe(d.t, d.seed), { mini: true, still: true });
    tag.classList.remove("bump"); void tag.offsetWidth; tag.classList.add("bump");
  }

  // ── After a minute, once: it's ready ──
  function announce(d) {
    d.told = true; write(d);
    if (body.classList.contains("pancake-page")) return;   // already looking at it
    var box = document.createElement("div");
    box.className = "ready"; box.setAttribute("role", "status");
    box.innerHTML = "<canvas aria-hidden=\"true\"></canvas><div><b>Your pancake is ready</b><span></span><a>See it</a></div><button type=\"button\" aria-label=\"Close\">×</button>";
    var r = K.recipe(d.t, d.seed);
    box.querySelector("span").textContent = r.name;
    box.querySelector("a").href = root + "pancake/";
    box.querySelector("button").addEventListener("click", function () { box.remove(); body.classList.remove("has-ready"); if (looking()) grow(looking(), read(), true); });
    body.appendChild(box); body.classList.add("has-ready");
    K.serve(box.querySelector("canvas"), r, {});
  }

  // ── Wherever the pancake is shown ──
  var canvas = document.querySelector("canvas[data-pancake]");
  var said = document.querySelector("[data-pancake-status]");
  if (page && looking()) grow(page, read(), true);
  if (!canvas) return;

  // the line that tells a visitor, from the first page on, that something is cooking
  function say(d) {
    var r = K.recipe(d.t, d.seed), left = Math.max(0, READY - (d.site || 0));
    said.textContent = !r.order.length ? said.getAttribute(Object.keys(S.levels(d.t)).length && said.hasAttribute("data-sides-only") ? "data-sides-only" : "data-empty")
      : isReady(d) ? "Your pancake is ready." : "Your pancake is cooking. Ready in " + clock(Math.ceil(left)) + ".";
  }
  // the sides, in the same three groups as the plates
  function list(d) {
    var box = document.querySelector("[data-sides]"); if (!box) return;
    if (!box.firstChild) S.PLATES.forEach(function (pl) {
      var g = document.createElement("section"), h = document.createElement("h3");
      h.textContent = pl.name; g.appendChild(h); box.appendChild(g);
      Object.keys(pl.food).forEach(function (k) {
        var a = document.createElement("a"), it = S.FOOD[k];
        a.setAttribute("data-side", k); a.href = root + (it.opens < 30 ? "projects/#earlier" : k + "/");
        a.innerHTML = "<img alt=\"\" loading=\"lazy\"><b></b><small></small>";
        a.querySelector("img").src = root + "assets/img/" + it.photo + ".webp"; a.querySelector("b").textContent = it.work; g.appendChild(a);
      });
    });
    box.querySelectorAll("[data-side]").forEach(function (a) {
      var k = a.getAttribute("data-side"), l = S.level(k, d.t);
      a.classList.toggle("on", l > 0);
      a.querySelector("small").textContent = l ? clock(d.t[k]) + ", " + S.FOOD[k].name.toLowerCase() + (l < 2 ? ", still closed" : "") : "Not seen yet";
    });
  }
  function render(still) {
    var d = read(), r = K.recipe(d.t, d.seed);
    if (said) say(d);
    each("[data-pancake-name]", function (e) { e.textContent = r.name; });
    each("[data-row]", function (row) {
      var s = d.t[row.getAttribute("data-row")] || 0, on = s >= 5;
      row.classList.toggle("on", on);
      row.querySelector("[data-time]").textContent = on ? clock(s) : "Not added yet";
      var bar = row.querySelector("[data-bar]");
      bar.style.width = on ? Math.max(3, s / Math.max(r.total, 1) * 100) + "%" : 0;
      bar.style.background = K.INGREDIENTS[row.getAttribute("data-row")].color;
    });
    var all = canvas.hasAttribute("data-bare") ? {} : S.levels(d.t), served = Object.keys(all);
    canvas.classList.toggle("with-sides", served.length > 0);
    list(d);
    canvas.setAttribute("aria-label", "Your pancake: " + r.name + (served.length ? ". On the side: " + served.map(function (k) { return S.FOOD[k].name.toLowerCase(); }).join(", ") : ""));
    K.serve(canvas, r, { still: still, calm: true, table: S.table(all), bare: canvas.hasAttribute("data-bare"), headroom: parseFloat(getComputedStyle(canvas).getPropertyValue("--headroom")) || 0 });
  }
  render();
  window.addEventListener("pageshow", function (e) { if (e.persisted) render(); });
  var rt, rw = innerWidth;
  window.addEventListener("resize", function () { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rt); rt = setTimeout(function () { render(true); }, 150); });

  var reset = document.querySelector("[data-reset]");
  if (reset) reset.addEventListener("click", function () {
    var puts = read().puts;               // pancakes already on the table stay there
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    memory = null; var d = read(); d.puts = puts; write(d); render();
  });

  var save = document.querySelector("[data-save]");
  if (save) save.addEventListener("click", function () {
    var d = read(), r = K.recipe(d.t, d.seed), pic = document.createElement("canvas");
    save.disabled = true;
    K.serve(pic, r, { still: true, calm: true, table: S.table(S.levels(d.t)), scale: 1, width: 1200, height: 1500, headroom: 200 }).then(function () {
      var c = pic.getContext("2d"), size = 84;
      c.fillStyle = "#141414"; c.textAlign = "center";
      do { c.font = size + 'px Display, Georgia, serif'; size -= 4; } while (c.measureText(r.name).width > 1080);
      c.fillText(r.name, 600, 128);
      c.font = "28px Text, Helvetica, sans-serif"; c.fillText("whomakespancakes.com", 600, 182);
      pic.toBlob(function (b) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "my-pancake.png";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
        save.disabled = false;
      });
    }).catch(function () { save.disabled = false; });
  });
})();
