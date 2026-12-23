// The table: pancakes visitors chose to leave, on the My Pancake page.
// Kept in Cloud Firestore through its REST API. A plate is six numbers: seconds
// with each work, the seed that draws it, and the time it was put down. No names,
// no text, nothing about the visitor. What may be written is limited by
// firestore.rules; the key below only names the project and is meant to be public.
(function () {
  "use strict";
  var STORE = window.WMP_TABLE || { project: "whomakespancakes-1ab56", key: "AIzaSyAkygCqsM9BHyllaqap1ZjmJhj0nNqKLJc" };
  var section = document.querySelector("[data-table]"), K = window.PancakeKitchen, Mine = window.MyPancake;
  if (!section || !STORE.project) return;
  section.hidden = false;

  var SHOWN = 40, FIELDS = { "beyond-frame": "maple", "brickzone": "butter", "overstuffed": "blueberry", "foldward": "cherry" };
  var base = (STORE.host || "https://firestore.googleapis.com") + "/v1/projects/" + STORE.project + "/databases/(default)/documents";
  var seats = section.querySelector("[data-seats]"), line = section.querySelector("[data-count]"), card = section.querySelector(".seat-card");
  var guests = [], total = 0, loaded = false, opener;

  function call(verb, body) {
    return fetch(base + ":" + verb + "?key=" + encodeURIComponent(STORE.key), { method: "POST", body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error("table " + r.status); return r.json(); });
  }
  function whole(v, max) { v = Math.floor(Number(v)); return v > 0 ? Math.min(v, max) : 0; }

  function load() {
    var from = [{ collectionId: "pancakes" }];
    return Promise.all([
      call("runQuery", { structuredQuery: { from: from, orderBy: [{ field: { fieldPath: "at" }, direction: "DESCENDING" }], limit: SHOWN } }),
      call("runAggregationQuery", { structuredAggregationQuery: { structuredQuery: { from: from }, aggregations: [{ alias: "n", count: {} }] } })
    ]).then(function (a) {
      guests = a[0].filter(function (row) { return row.document; }).map(function (row) {
        var f = row.document.fields, t = {};
        Object.keys(FIELDS).forEach(function (k) { t[k] = whole((f[FIELDS[k]] || {}).integerValue, 3600); });
        return { id: row.document.name.split("/").pop(), t: t, seed: whole((f.seed || {}).integerValue, 99999) || 1, at: new Date(f.at.timestampValue) };
      });
      total = Number(a[1][0].result.aggregateFields.n.integerValue);
    });
  }
  function put(d) {
    var id = "", fields = { seed: { integerValue: whole(d.seed, 99999) || 1 } }, t = {};
    crypto.getRandomValues(new Uint8Array(10)).forEach(function (b) { id += (b % 36).toString(36); });
    Object.keys(FIELDS).forEach(function (k) { t[k] = whole(d.t[k], 3600); fields[FIELDS[k]] = { integerValue: t[k] }; });
    return call("commit", { writes: [{
      update: { name: base.slice(base.indexOf("projects/")) + "/pancakes/" + id, fields: fields },
      updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false }
    }] }).then(function () { return { id: id, t: t, seed: d.seed, at: Date.now() }; });
  }

  // ── Setting the table ──
  function draw(canvas, v) {
    var r = K.recipe(v.t, v.seed), p = K.plan(r, { sides: false });
    return K.load(p.ops.concat({ s: "shadow" })).then(function (im) {
      var d = Math.min(window.devicePixelRatio || 1, 2), W = canvas.width = canvas.clientWidth * d, H = canvas.height = canvas.clientHeight * d;
      if (!W || !H) return;
      var c = canvas.getContext("2d"), P = Math.min(W / 3.3, H / 4.3), x = W / 2, y = H - 1.32 * P;
      c.save(); c.translate(x, y); K.plate(c, P, v.seed); c.globalAlpha = 0.55;
      K.paint(c, { s: "shadow", u: 0.04, v: -K.HT * K.CE - 0.05, k: 1.06 }, im.shadow, P); c.restore();
      K.cook(c, p.ops, im, x, y, P, Infinity);
    });
  }
  function bare(canvas) {
    var d = Math.min(window.devicePixelRatio || 1, 2), W = canvas.width = canvas.clientWidth * d, H = canvas.height = canvas.clientHeight * d, c = canvas.getContext("2d");
    c.translate(W / 2, H / 2); K.plate(c, Math.min(W / 3.3, H / 2.3), Mine.read().seed);
  }
  function seat(v, own) {
    var li = document.createElement("li"), b = document.createElement("button"), canvas = document.createElement("canvas"), rnd = K.random(v.seed + 3);
    li.style.setProperty("--x", (rnd() - 0.5) * 14 + "%"); li.style.setProperty("--y", (rnd() - 0.5) * 2.6 + "rem");
    b.type = "button"; b.className = "plate"; b.setAttribute("aria-label", (own ? "Yours: " : "") + K.recipe(v.t, v.seed).name);
    b.addEventListener("click", function () { opener = b; show(v, own); });
    b.appendChild(canvas); li.appendChild(b); li._v = v;
    return li;
  }
  function show(v, own) {
    var r = K.recipe(v.t, v.seed), most = Math.max.apply(null, r.order.map(function (k) { return v.t[k]; })), list = card.querySelector("ul");
    card.querySelector("h3").textContent = r.name;
    var day = v.at ? new Date(v.at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
    card.querySelector("p").textContent = own ? (day ? "Yours, " + day : "Yours, not on the table yet") : "Left on " + day;
    list.textContent = "";
    r.order.forEach(function (k) {
      var li = document.createElement("li"), im = new Image(), name = document.createElement("span"), time = document.createElement("span"), bar = document.createElement("i");
      im.src = K.iconPath + "icon-" + k + ".webp"; im.alt = "";
      name.textContent = K.INGREDIENTS[k].name + ", from " + K.INGREDIENTS[k].work; time.textContent = Mine.clock(v.t[k]);
      bar.style.setProperty("--w", v.t[k] / most * 100 + "%"); bar.style.setProperty("--c", K.INGREDIENTS[k].color);
      li.append(im, name, time, bar); list.appendChild(li);
    });
    card.hidden = false;
  }
  function hide() { if (card.hidden) return; card.hidden = true; if (opener && opener.isConnected) opener.focus({ preventScroll: true }); }
  card.querySelector("button").addEventListener("click", hide);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });

  // The seat at the head of the table is the visitor's own.
  var mode = "";
  function own() {
    var d = Mine.read(), has = K.recipe(d.t, d.seed).order.length > 0;
    return d.put ? "put" : !has ? "none" : Mine.isReady(d) ? "ready" : "cooking";
  }
  function head(landed) {
    var d = Mine.read(), li, under = document.createElement("div");
    mode = own(); under.className = "under";
    if (mode === "none") {
      li = document.createElement("li"); li.className = "mine nobody";
      li.appendChild(document.createElement("canvas"));       // an empty plate, waiting
      under.innerHTML = "<p>This seat is yours. Make a pancake first: visit a work and stay a while.</p>";
      var go = document.createElement("a"); go.className = "put"; go.href = Mine.root + "projects/"; go.textContent = "See the works"; under.appendChild(go);
    } else {
      li = seat(d.put || { t: d.t, seed: d.seed }, true);
      li.className = "mine" + (mode === "put" ? (landed ? " landed" : "") : " waiting");
      if (mode === "put") { under.innerHTML = "<span class=\"tag\">Yours is on the table</span>"; }
      else if (mode === "cooking") { under.innerHTML = "<span class=\"tag\">Still cooking. Come back when it’s ready.</span>"; }
      else {
        var b = document.createElement("button"), small = document.createElement("small");
        b.type = "button"; b.className = "put"; b.textContent = "Put yours on the table";
        small.textContent = "Leaves its ingredients, their times and today’s date. Nothing about you.";
        b.addEventListener("click", function () {
          b.disabled = true;
          put(Mine.read()).then(function (v) { var now = Mine.read(); now.put = v; Mine.write(now); total++; count(); swap(true); })
            .catch(function () { b.disabled = false; small.textContent = "That didn’t work. Please try again in a moment."; });
        });
        under.append(b, small);
      }
    }
    li.appendChild(under);
    return li;
  }
  function swap(landed) {
    var li = head(landed), old = seats.querySelector(".mine");
    if (old) old.replaceWith(li); else seats.prepend(li);
    if (li._v) draw(li.querySelector("canvas"), li._v); else bare(li.querySelector("canvas"));
  }
  function count() {
    line.textContent = total === 0 ? "Nobody has sat down yet. Be the first to leave a pancake."
      : (total === 1 ? "1 pancake" : total.toLocaleString("en-US") + " pancakes") + " so far, left by people who stopped by." + (total > SHOWN ? " These are the latest." : "");
  }
  function set() {
    var d = Mine.read(), mineId = d.put && d.put.id;
    seats.textContent = ""; swap();
    guests.filter(function (v) { return v.id !== mineId && K.recipe(v.t, v.seed).order.length; }).forEach(function (v) { var li = seat(v); seats.appendChild(li); draw(li.querySelector("canvas"), v); });
    count();
  }
  function open() {
    if (loaded) return; loaded = true;
    load().then(set).catch(function () { line.textContent = "The table is being cleared right now. Please come back a little later."; seats.textContent = ""; });
  }

  // Read the table only when someone scrolls to it: every plate shown counts against the free quota.
  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { near.disconnect(); open(); } }, { rootMargin: "-80px 0px" });
    near.observe(section);
  } else open();
  setInterval(function () { if (seats.firstChild && own() !== mode) swap(); }, 1000);
  var wait, wide = innerWidth;
  window.addEventListener("resize", function () {
    if (innerWidth === wide) return; wide = innerWidth; clearTimeout(wait);
    wait = setTimeout(function () { seats.querySelectorAll("li").forEach(function (li) { if (li._v) draw(li.querySelector("canvas"), li._v); else bare(li.querySelector("canvas")); }); }, 200);
  });
})();
