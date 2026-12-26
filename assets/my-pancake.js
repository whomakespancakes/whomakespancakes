// Remembers what a visitor did with each work and shows the pancake it makes.
// Everything is kept in this browser (localStorage). Only the table (table.js) sends
// a pancake anywhere, and only when the visitor puts it there.
(function () {
  "use strict";
  var K = window.PancakeKitchen, S = window.PancakeSides, KEY = "wmp-pancake", memory = null;

  function read() {
    try { memory = JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { /* storage blocked: keep it for this page only */ }
    if (!memory || typeof memory.t !== "object" || !memory.t) memory = { seed: 1 + Math.floor(Math.random() * 99999), t: {} };
    if (!memory.a) {                     // pancakes from when time was counted keep what they had
      memory.a = {}; memory.was = {}; Object.keys(memory.t).forEach(function (k) { var l = K.INGREDIENTS[k] ? K.amount(memory.t[k]) : 0; if (l) { memory.was[k] = l; memory.a[k] = { open: 1 }; } });
    }
    if (!memory.puts) memory.puts = [];
    if (memory.put) { memory.puts.unshift(memory.put); delete memory.put; }   // kept as a single plate at first
    return memory;
  }
  function write(d) { memory = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* see read() */ } }
  function each(sel, fn) { document.querySelectorAll(sel).forEach(fn); }

  // ── What counts ── each kind of thing counts once per work, however often it is done
  var DO = {                             // four per main work, one for each part of its bar: [under the bar, in the corner of the work's page]
    "beyond-frame": { open: ["Open", "Open the work"], video: ["Video", "Play the video"], play: ["Step in", "Step into the painting"], slider: ["Slider", "Move a slider"] },
    "brickzone": { open: ["Open", "Open the work"], video: ["Video", "Play the video"], playtest: ["Playtest", "Watch the playtest"], end: ["The end", "Read to the end"] },
    "overstuffed": { open: ["Open", "Open the work"], video: ["Video", "Play the video"], play: ["Play", "Play a round"], end: ["The end", "Read to the end"] },
    "foldward": { open: ["Open", "Open the work"], video: ["Video", "Play the video"], play: ["Fold", "Fold and fly a plane"], playtest: ["Playtest", "Watch the playtest"] }
  };
  // The parts of a work's bar, in order: [kind, label]. An earlier work has its page and the one thing it asks for.
  function parts(slug) {
    var it = S.FOOD[slug];
    if (!it) return Object.keys(DO[slug]).map(function (k) { return [k, DO[slug][k][0]]; });
    return it.does === "open" ? [["open", "Open"]] : [["open", "Open"], [it.does, it.ask]];
  }
  var MOST = 4, READY = 3;               // things to do before the pancake is announced
  // pancake.js and the table count in seconds. One thing done = the seconds that used to give as much.
  var WORTH = [0, 12, 40, 95, 150];
  // Everything noted counts, also what no longer adds anything (enlarging a picture), so nobody's pancake shrinks.
  function level(slug, d) { return Math.min(MOST, Math.max((d.was || {})[slug] || 0, Object.keys(d.a[slug] || {}).length)); }
  function weigh(d) {                    // the work opened first wins a tie
    var first = Object.keys(d.a);
    Object.keys(DO).forEach(function (k) { var l = level(k, d); d.t[k] = l ? WORTH[l] + Math.max(0, 9 - first.indexOf(k)) : 0; });
  }
  // One plate a day on the table. A day ends at midnight where the visitor is.
  // Every pancake can be put down once (its seed tells them apart); a fresh one has a new seed.
  function served(d) { return d.puts.filter(function (v) { return v.seed === d.seed; })[0]; }
  function putToday(d) {
    var today = new Date().toDateString();
    return d.puts.some(function (v) { return v.at && new Date(v.at).toDateString() === today; });
  }
  function fresh() {                     // an empty plate; pancakes already on the table stay there
    var puts = read().puts;
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    memory = null; var d = read(); d.puts = puts; write(d);
    if (canvas) render();
  }
  function count(d) { return Object.keys(DO).reduce(function (n, k) { return n + level(k, d); }, 0); }
  function isReady(d) { return count(d) >= READY; }
  function next(slug, d) {
    if (S.FOOD[slug]) return S.level(slug, d.a) === 1 ? S.FOOD[slug].ask : "";
    if (level(slug, d) >= MOST) return "";
    var k = Object.keys(DO[slug]).filter(function (k) { return !(d.a[slug] || {})[k]; })[0]; return k ? DO[slug][k][1] : "";
  }

  var body = document.body, page = body.getAttribute("data-work"), tag, shown;
  var root = document.querySelector(".wordmark").getAttribute("href").replace(/\/?$/, "/");
  // The work being looked at: the page's own (also while its game is open), or one that is open in place on WORKS.
  function looking() {
    var d = document.querySelector("dialog[open]"), k = d && (DO[d.id] || S.FOOD[d.id]) ? d.id : page;
    return DO[k] || S.FOOD[k] ? k : "";
  }
  function did(kind) {
    var slug = looking(); if (!slug) return;
    var d = read(), a = d.a[slug] || (d.a[slug] = {}), ready = isReady(d);
    if (a[kind] || (kind !== "open" && !(DO[slug] ? DO[slug][kind] : S.FOOD[slug].does === kind))) return;
    a[kind] = 1; weigh(d); write(d);
    grow(slug, d, true);
    if (!d.told && isReady(d)) announce(d);
    if (!ready && isReady(d) && canvas) render(true);
  }

  window.MyPancake = { read: read, write: write, isReady: isReady, did: did, served: served, putToday: putToday, fresh: fresh, most: MOST, parts: parts, root: root };

  document.addEventListener("click", function (e) {   // before the kiosk changes its screen
    if (e.target.closest("[data-kiosk]")) setTimeout(function () { if (document.querySelector("[data-kiosk] [data-print]:not([hidden])")) did("print"); }, 0);
  }, true);
  document.addEventListener("input", function (e) {
    var t = e.target; if (t.type !== "range") return;
    if (t.closest("[data-near]")) { if (t.value >= 60) did("near"); }
    else if (t.closest("[data-day]")) did("day");
    else did("slider");
  });
  document.addEventListener("play", function (e) { if (!e.target.classList.contains("loop")) did("video"); }, true);
  document.addEventListener("tarot-drawn", function () { did("video"); });   // Tarot Card: drawing a card counts as its video does
  document.addEventListener("work-played", function () { did("play"); });    // the playable pieces: into.js, fold.js and stuffed.js say when
  // A video from YouTube, Vimeo or Drive doesn't say that it plays, but it takes the focus when it is pressed.
  function pressed() { var f = document.activeElement; if (f && f.tagName === "IFRAME") did(/playtest/i.test(f.title) ? "playtest" : "video"); }
  window.addEventListener("blur", function () { setTimeout(pressed, 0); });
  setInterval(pressed, 1000);
  // Reaching the end, by scrolling there.
  var foot = document.querySelector("article > .next"), moved = false;
  window.addEventListener("scroll", function () { moved = true; }, { passive: true, once: true });
  if (page && foot && "IntersectionObserver" in window) new IntersectionObserver(function (e) { if (moved && e[0].isIntersecting) did("end"); }).observe(foot);
  // Works that open in place
  each("dialog", function (d) {
    new MutationObserver(function () {
      if (d.open) { did("open"); if (looking()) grow(looking(), read(), true); }
      else if (tag) { tag.remove(); tag = null; if (page && looking()) grow(page, read(), true); }
    }).observe(d, { attributes: true, attributeFilter: ["open"] });
  });

  // ── In the corner of a project page: a small pancake that grows with what you do ──
  // On an earlier work it is that work's side dish, which opens once you did what it asks for.
  function grow(slug, d, more) {
    var side = S.FOOD[slug], it = side || K.INGREDIENTS[slug], l = side ? S.level(slug, d.a) : level(slug, d), ask = next(slug, d);
    if (tag && shown !== slug) { tag.remove(); tag = null; }
    if (!tag) {
      shown = slug;
      tag = document.createElement("a");
      tag.className = "adding small"; tag.href = root + "pancake/";
      tag.innerHTML = "<canvas aria-hidden=\"true\"></canvas><span><b></b><small></small></span><i></i>";
      tag.style.setProperty("--fill", it.color);
      (document.querySelector("dialog[open]") || body).appendChild(tag);
      more = true;
    }
    tag.querySelector("b").textContent = it.name;
    tag.querySelector("small").textContent = ask || (side ? "It’s open" : "All in");
    tag.querySelector("i").style.width = l / (side ? 2 : MOST) * 100 + "%";
    if (!more) return;
    if (side) S.mini(tag.querySelector("canvas"), slug, l === 2);
    else K.serve(tag.querySelector("canvas"), K.recipe(d.t, d.seed), { mini: true, still: true });
    tag.classList.remove("bump"); void tag.offsetWidth; tag.classList.add("bump");
  }

  // ── After a few things, once: it's ready ──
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
  if (page && looking()) { did("open"); grow(page, read(), true); }
  if (!canvas) return;

  // the line that tells a visitor, from the first page on, that something is cooking
  function say(d) {
    var r = K.recipe(d.t, d.seed), left = READY - count(d);
    said.textContent = !r.order.length ? said.getAttribute(Object.keys(S.levels(d.a)).length && said.hasAttribute("data-sides-only") ? "data-sides-only" : "data-empty")
      : served(d) ? (putToday(d) ? "Today’s pancake is on the table." : "It’s a new day. Time for a fresh pancake.")
      : isReady(d) ? "Your pancake is ready." : "Your pancake is cooking. " + (left === 1 ? "One more thing" : "Two more things") + " and it’s ready.";
  }
  // The list: mains and sides alike, the work's name and a bar with one part for each thing to do, named under it
  function sideRows() {
    var box = document.querySelector("[data-sides]"); if (!box) return;
    S.PLATES.forEach(function (pl) {
      Object.keys(pl.food).forEach(function (k) {
        var li = document.createElement("li"), it = S.FOOD[k];
        li.setAttribute("data-row", k);
        li.innerHTML = "<span class=\"row-icon\"><canvas aria-hidden=\"true\"></canvas></span><a><span class=\"row-name\"></span><span class=\"row-work\"></span></a><span class=\"row-time\" data-count></span><ul class=\"row-parts\" data-parts></ul>";
        li.querySelector("a").href = root + (it.inPlace ? "projects/#earlier" : k + "/");
        li.querySelector(".row-name").textContent = it.work; li.querySelector(".row-work").textContent = it.name;
        box.appendChild(li);
      });
    });
  }
  sideRows();
  each("[data-parts]", function (box) {
    parts(box.closest("[data-row]").getAttribute("data-row")).forEach(function (p) { var li = document.createElement("li"); li.setAttribute("data-kind", p[0]); li.textContent = p[1]; box.appendChild(li); });
  });
  function render(still) {
    var d = read(), r = K.recipe(d.t, d.seed);
    if (said) say(d);
    each("[data-pancake-name]", function (e) { e.textContent = r.name; });
    each("[data-row]", function (row) {
      var k = row.getAttribute("data-row"), side = S.FOOD[k], list = [].slice.call(row.querySelectorAll("[data-kind]")), most = list.length, l = Math.min(most, side ? S.level(k, d.a) : level(k, d)), full = 0;
      row.classList.toggle("on", l > 0);
      row.style.setProperty("--fill", (side || K.INGREDIENTS[k]).color);
      row.querySelector("[data-count]").textContent = l ? l + " of " + most : "Not yet";
      list.forEach(function (li) { var on = !!(d.a[k] || {})[li.getAttribute("data-kind")]; li.classList.toggle("on", on); full += on; });
      list.forEach(function (li) { if (full < l && !li.classList.contains("on")) { li.classList.add("on"); full++; } });   // earned before the parts had names
      if (side) S.mini(row.querySelector("canvas"), k, S.level(k, d.a) === 2);
    });
    var all = canvas.hasAttribute("data-bare") ? {} : S.levels(d.a), served = Object.keys(all);
    canvas.classList.toggle("with-sides", served.length > 0);
    canvas.setAttribute("aria-label", "Your pancake: " + r.name + (served.length ? ". On the side: " + served.map(function (k) { return S.FOOD[k].name.toLowerCase(); }).join(", ") : ""));
    K.serve(canvas, r, { still: still, calm: true, table: S.table(all), bare: canvas.hasAttribute("data-bare"), headroom: parseFloat(getComputedStyle(canvas).getPropertyValue("--headroom")) || 0 });
  }
  render();
  window.MyPancake.show = function () { render(true); };
  window.addEventListener("pageshow", function (e) { if (e.persisted) render(); });
  var rt, rw = innerWidth;
  window.addEventListener("resize", function () { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rt); rt = setTimeout(function () { render(true); }, 150); });

  var reset = document.querySelector("[data-reset]");
  if (reset) reset.addEventListener("click", fresh);

  var save = document.querySelector("[data-save]");
  if (save) save.addEventListener("click", function () {
    var d = read(), r = K.recipe(d.t, d.seed), pic = document.createElement("canvas");
    save.disabled = true;
    K.serve(pic, r, { still: true, calm: true, table: S.table(S.levels(d.a)), scale: 1, width: 1200, height: 1500, headroom: 200 }).then(function () {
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
