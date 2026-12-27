// The table: pancakes visitors chose to leave, on the My Pancake page, with the
// latest few also in a strip at the end of the home page.
// Kept in Cloud Firestore through its REST API. A plate is seven numbers: seconds
// with each work, its side dishes, the seed that draws it, and the time it was put down. No names,
// no text, nothing about the visitor. What may be written is limited by
// firestore.rules; the key below only names the project and is meant to be public.
(function () {
  "use strict";
  var STORE = window.WMP_TABLE || { project: "whomakespancakes-1ab56", key: "AIzaSyAkygCqsM9BHyllaqap1ZjmJhj0nNqKLJc" };
  var section = document.querySelector("[data-table]"), K = window.PancakeKitchen, S = window.PancakeSides, Mine = window.MyPancake;
  if (!section || !STORE.project) return;
  var strip = section.getAttribute("data-table") === "strip";
  section.hidden = strip;                                    // the strip shows up only once there is something on it

  var SHOWN = strip ? 5 : 40, FIELDS = { "beyond-frame": "maple", "brickzone": "butter", "overstuffed": "blueberry", "foldward": "cherry" };
  var base = (STORE.host || "https://firestore.googleapis.com") + "/v1/projects/" + STORE.project + "/databases/(default)/documents";
  var seats = section.querySelector("[data-seats]"), line = section.querySelector("[data-count]"), card = section.querySelector(".seat-card");
  var guests = [], total = 0, loaded, opener;

  function call(verb, body) {
    return fetch(base + ":" + verb + "?key=" + encodeURIComponent(STORE.key), { method: "POST", body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error("table " + r.status); return r.json(); });
  }
  function whole(v, max) { v = Math.floor(Number(v)); return v > 0 ? Math.min(v, max) : 0; }

  // The side dishes travel as one number with a digit (0 none, 1 closed, 2 open) for each work.
  // Plates on the table depend on this order: add new works at the end, never move one.
  var SIDES = ["be-the-creator", "follow-receipt", "floating-between-realities", "paradox-of-change", "urban-reflections", "mini-mac", "tarot-card"];
  function pack(s) { return SIDES.reduce(function (n, k, i) { return n + (s[k] || 0) * Math.pow(3, i); }, 0); }
  function unpack(n) {
    var s = {};
    SIDES.forEach(function (k, i) { var l = Math.floor(n / Math.pow(3, i)) % 3; if (l) s[k] = l; });
    return s;
  }
  function some(s) { return !!s && Object.keys(s).length > 0; }

  function load() {
    var from = [{ collectionId: "pancakes" }];
    return Promise.all([
      call("runQuery", { structuredQuery: { from: from, orderBy: [{ field: { fieldPath: "at" }, direction: "DESCENDING" }], limit: SHOWN } }),
      call("runAggregationQuery", { structuredAggregationQuery: { structuredQuery: { from: from }, aggregations: [{ alias: "n", count: {} }] } })
    ]).then(function (a) {
      guests = a[0].filter(function (row) { return row.document; }).map(function (row) {
        var f = row.document.fields, t = {};
        Object.keys(FIELDS).forEach(function (k) { t[k] = whole((f[FIELDS[k]] || {}).integerValue, 3600); });
        return { id: row.document.name.split("/").pop(), t: t, s: unpack(whole((f.sides || {}).integerValue, Math.pow(3, SIDES.length) - 1)), seed: whole((f.seed || {}).integerValue, 99999) || 1, at: new Date(f.at.timestampValue) };
      });
      total = Number(a[1][0].result.aggregateFields.n.integerValue);
    });
  }
  function put(d) {
    var id = "", s = S.levels(d.a), fields = { seed: { integerValue: whole(d.seed, 99999) || 1 } }, t = {};
    crypto.getRandomValues(new Uint8Array(10)).forEach(function (b) { id += (b % 36).toString(36); });
    Object.keys(FIELDS).forEach(function (k) { t[k] = whole(d.t[k], 3600); fields[FIELDS[k]] = { integerValue: t[k] }; });
    if (some(s)) fields.sides = { integerValue: pack(s) };
    function send() {
      return call("commit", { writes: [{
        update: { name: base.slice(base.indexOf("projects/")) + "/pancakes/" + id, fields: fields },
        updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false }
      }] });
    }
    return send().catch(function (e) {                       // rules from before sides were allowed: the pancake goes alone
      if (!fields.sides || e.message !== "table 403") throw e;
      delete fields.sides; s = {}; return send();
    }).then(function () { return { id: id, t: t, s: s, seed: d.seed, at: Date.now() }; });
  }

  // ── Setting the table ──
  // sided: with room in front for the side plates (.sided in site.css makes the picture taller to match)
  function size(canvas, sided) {
    var below = sided ? 2.35 : 1.32;
    var d = Math.min(window.devicePixelRatio || 1, 2), W = canvas.width = canvas.clientWidth * d, H = canvas.height = canvas.clientHeight * d, P = Math.min(W / (sided ? 4.3 : 3.3), H / (2.98 + below));
    return { c: canvas.getContext("2d"), P: P, x: W / 2, y: H - below * P, ok: W && H };
  }
  // A plate and its pancake; the visitor's own come on two canvases, so the pancake can land.
  function draw(canvas, v, top) {
    var r = K.recipe(v.t, v.seed), p = K.plan(r, { sides: false }), sides = strip || !some(v.s) ? null : S.table(v.s, null, true);
    return K.load(p.ops.concat({ s: "shadow" }, sides ? sides.ops : [])).then(function (im) {
      var a = size(canvas, sides), b = top ? size(top, sides) : a;
      if (!a.ok) return;
      a.c.save(); a.c.translate(a.x, a.y); K.plate(a.c, a.P, v.seed); if (sides) sides.draw(a.c, im, a.P, Infinity, "plates"); a.c.restore();
      b.c.save(); b.c.translate(b.x, b.y); b.c.globalAlpha = 0.55;
      K.paint(b.c, { s: "shadow", u: 0.04, v: -K.HT * K.CE - 0.05, k: 1.06 }, im.shadow, b.P); b.c.restore();
      K.cook(b.c, p.ops, im, b.x, b.y, b.P, Infinity);
      if (sides) { b.c.save(); b.c.translate(b.x, b.y); sides.draw(b.c, im, b.P, Infinity, "food"); b.c.restore(); }
    });
  }
  function bare(canvas) {
    var d = Mine.read(), sides = S.table(S.levels(d.a), null, true), a = size(canvas, sides);
    a.c.translate(a.x, a.y); K.plate(a.c, a.P, d.seed); if (sides) sides.draw(a.c, null, a.P, Infinity, "plates");
  }
  function lay(li) {
    var cs = li.querySelectorAll("canvas");
    return li._v ? draw(cs[0], li._v, cs[1]) : Promise.resolve(bare(cs[0]));
  }
  function foods(s) { return Object.keys(s).filter(function (k) { return !S.FOOD[k].gone; }).map(function (k) { return S.FOOD[k].name; }).join(", "); }
  function seat(v, own) {
    var li = document.createElement("li"), b = document.createElement(strip ? "a" : "button"), canvas = document.createElement("canvas"), rnd = K.random(v.seed + 3);
    li.style.setProperty("--x", (rnd() - 0.5) * 14 + "%"); li.style.setProperty("--y", (rnd() - 0.5) * 2.6 + "rem");
    b.className = "plate"; b.setAttribute("aria-label", (own ? "Yours: " : "") + K.recipe(v.t, v.seed).name + (some(v.s) ? ". On the side: " + foods(v.s) : ""));
    if (strip) b.href = Mine.root + "pancake/#table";
    else { b.type = "button"; b.addEventListener("click", function () { opener = b; show(v, own); }); }
    b.appendChild(canvas); li.appendChild(b); li._v = v;
    if (!strip) li.classList.toggle("sided", some(v.s));
    if (own) { var top = document.createElement("canvas"); top.className = "food"; b.appendChild(top);
      var name = document.createElement("span"); name.className = "place-card"; name.textContent = "Yours"; b.appendChild(name);
    }
    return li;
  }
  function show(v, own) {
    var r = K.recipe(v.t, v.seed), list = card.querySelector("ul");
    card.querySelector("h3").textContent = r.name;
    var day = v.at ? new Date(v.at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
    card.querySelector("p").textContent = (own ? "Yours, left on " : "Left on ") + day;
    list.textContent = "";
    r.order.forEach(function (k) {
      var li = document.createElement("li"), im = new Image(), name = document.createElement("span"), time = document.createElement("span"), bar = document.createElement("i");
      im.src = K.iconPath + "icon-" + k + ".webp"; im.alt = "";
      name.textContent = K.INGREDIENTS[k].name + ", from " + K.INGREDIENTS[k].work; time.textContent = K.amount(v.t[k]) + " of " + Mine.most;
      bar.style.setProperty("--w", K.amount(v.t[k]) / Mine.most * 100 + "%"); bar.style.setProperty("--c", K.INGREDIENTS[k].color);
      li.append(im, name, time, bar); list.appendChild(li);
    });
    if (some(v.s)) {                                         // sides: just the food and the work it comes from
      var row = document.createElement("li"), title = document.createElement("span"); row.className = "aside"; title.textContent = "On the side"; row.appendChild(title);
      Object.keys(v.s).forEach(function (k) {
        var one = document.createElement("span"); one.textContent = S.FOOD[k].name + ", from " + S.FOOD[k].work; row.appendChild(one);
      });
      list.appendChild(row);
    }
    card.hidden = false;
  }
  function hide() { if (card.hidden) return; card.hidden = true; if (opener && opener.isConnected) opener.focus({ preventScroll: true }); }
  if (card) {
    card.querySelector("button").addEventListener("click", hide);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  }

  // The seat at the head of the table is the visitor's own: an empty plate until they
  // put their pancake on it, then the pancake with a place card saying whose it is.
  var mode = "";
  // One plate a day: once today's is down, the next pancake waits for tomorrow.
  function own() {
    var d = Mine.read(), has = K.recipe(d.t, d.seed).order.length > 0;
    return Mine.served(d) ? (Mine.putToday(d) ? "put" : "new") : !has ? "none" : !Mine.isReady(d) ? "cooking" : Mine.putToday(d) ? "wait" : "ready";
  }
  function head() {
    var d = Mine.read(), li, under = document.createElement("div");
    mode = own(); under.className = "under";
    if (mode === "put") {
      li = seat(Mine.served(d), true); li.classList.add("mine");
      under.innerHTML = "<p class=\"tag\" role=\"status\">It’s on the table for everyone to see. Come back tomorrow for a fresh one.</p>";
    } else if (mode === "new") {
      li = seat(Mine.served(d), true); li.classList.add("mine");
      var more = document.createElement("button"), stays = document.createElement("small");
      more.type = "button"; more.className = "put"; more.textContent = "Make today’s pancake"; stays.textContent = "This one stays on the table.";
      more.addEventListener("click", function () {
        Mine.fresh(); last = own(); link(); set();
        var next = seats.querySelector(".mine .put"); if (next) next.focus({ preventScroll: true });
      });
      under.append(more, stays);
    } else {
      li = document.createElement("li"); li.className = some(S.levels(d.a)) ? "mine sided" : "mine";
      li.innerHTML = "<div class=\"plate\"><canvas aria-hidden=\"true\"></canvas></div><p class=\"saved\">This seat is yours</p>";
      if (mode === "none") {
        under.innerHTML = "<p class=\"tag\">Make a pancake first: open a work and try something.</p>";
        var go = document.createElement("a"); go.className = "put"; go.href = Mine.root + "projects/"; go.textContent = "See the works"; under.appendChild(go);
      } else if (mode === "cooking") {
        under.innerHTML = "<p class=\"tag\">Your pancake is still cooking. Come back when it’s ready.</p>";
      } else if (mode === "wait") {
        under.innerHTML = "<p class=\"tag\">One plate a day. This one can go on the table tomorrow.</p>";
      } else {
        var b = document.createElement("button"), small = document.createElement("small");
        b.type = "button"; b.className = "put"; b.textContent = "Put yours on the table";
        small.textContent = "One plate a day. Leaves its ingredients and sides, how much of each, and today’s date. Nothing about you.";
        b.addEventListener("click", function () {
          if (own() !== "ready") return set();                 // served from another tab meanwhile
          b.disabled = true; b.textContent = "Serving…";
          put(Mine.read()).then(function (v) { var now = Mine.read(); now.puts.unshift(v); Mine.write(now); total++; count(); swap(true); })
            .catch(function () { b.disabled = false; b.textContent = "Put yours on the table"; small.textContent = "That didn’t work. Please try again in a moment."; });
        });
        under.append(b, small);
      }
    }
    li.appendChild(under);
    return li;
  }
  function swap(landed) {
    var li = head(), old = seats.querySelector(".mine");
    if (landed) li.classList.add("coming");                    // held above the plate until it is drawn and in view
    if (old) old.replaceWith(li); else seats.prepend(li);
    var drawn = lay(li); link();
    if (!landed) return;
    li.querySelector(".plate").focus({ preventScroll: true });
    li.scrollIntoView({ block: "center" });
    drawn.then(function () { setTimeout(function () { li.classList.replace("coming", "landed"); }, 350); });
  }
  // Up by the recipe: the way down to the table, and to the visitor's own plate later on.
  var way = document.querySelector("[data-to-table]"), again = document.querySelector("[data-reset]"), tomorrow = document.querySelector("[data-tomorrow]");
  function link() {
    var m = own(); if (!way) return;
    way.hidden = false;
    way.querySelector("span").textContent = m === "put" || m === "new" ? "Yours is on the table." : m === "wait" ? "This one can go on the table tomorrow." : m === "ready" ? "It’s ready to share." : "Curious what others made?";
    way.querySelector("a").textContent = m === "put" || m === "new" ? "See your plate" : m === "ready" ? "Go to the table" : "See the table";
    again.hidden = m === "put"; tomorrow.hidden = m !== "put";
    again.textContent = m === "new" ? "Make today’s pancake" : "Start over";
    again.className = m === "new" ? "" : "quiet";
  }
  link();
  if (again) again.addEventListener("click", function () { last = own(); link(); if (seats.firstChild) set(); });
  if (way) way.querySelector("a").addEventListener("click", function (e) { e.preventDefault(); sit(); });
  function sit() { open().then(function () { (seats.querySelector(".mine") || section).scrollIntoView({ block: "center" }); }); }
  function count() {
    line.textContent = total === 0 ? "Nobody has sat down yet. Be the first to leave a pancake."
      : (total === 1 ? "1 pancake" : total.toLocaleString("en-US") + " pancakes") + " so far, left by people who stopped by." + (!strip && total > SHOWN ? " These are the latest." : "");
  }
  function set() {
    var d = Mine.read(), ids = d.puts.map(function (v) { return v.id; }), now = Mine.served(d);
    seats.textContent = ""; swap();
    function add(v, own) { var li = seat(v, own); seats.appendChild(li); lay(li); }
    d.puts.forEach(function (v) { if (v !== now) add(v, true); });          // the visitor's earlier ones sit closest
    guests.forEach(function (v) { if (ids.indexOf(v.id) < 0 && K.recipe(v.t, v.seed).order.length) add(v); });
    count();
  }
  // A plate that has been taken off the table is forgotten here too.
  function tidy() {
    var d = Mine.read(); if (total > SHOWN) return;
    d.puts = d.puts.filter(function (v) { return guests.some(function (g) { return g.id === v.id; }); }); Mine.write(d);
  }
  function peek() {
    var ids = Mine.read().puts.map(function (v) { return v.id; });
    if (!guests.length) return;
    section.hidden = false; count();
    guests.forEach(function (v) { var li = seat(v, ids.indexOf(v.id) >= 0); seats.appendChild(li); lay(li); });
  }
  function open() {
    return loaded = loaded || (strip ? load().then(peek) : load().then(tidy).then(set)).catch(function () { line.textContent = "The table is being cleared right now. Please come back a little later."; seats.textContent = ""; });
  }

  // Read the table only when someone scrolls to it: every plate shown counts against the free quota.
  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { near.disconnect(); open(); } }, { rootMargin: "-80px 0px" });
    near.observe(strip ? document.querySelector(".works article:last-child") : section);
  } else open();
  if (!strip && location.hash === "#table") sit();
  // Another tab may have changed it, or midnight has passed.
  var last = own();
  if (!strip) setInterval(function () {
    var m = own(); link();
    if (m !== last) { last = m; Mine.show(); }
    if (seats.firstChild && m !== mode) set();
  }, 1000);
  var wait, wide = innerWidth;
  window.addEventListener("resize", function () {
    if (innerWidth === wide) return; wide = innerWidth; clearTimeout(wait);
    wait = setTimeout(function () { seats.querySelectorAll("li").forEach(lay); }, 200);
  });
})();
