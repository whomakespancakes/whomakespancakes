// Every work on this site is an ingredient. The longer a visitor stays with a
// work, the more of it lands on their pancake.
//
//   PancakeKitchen   draws a stack on a canvas from { slug: seconds }
//   PancakeTimer     counts time on project pages, in this browser only
(function () {
  "use strict";
  var here = document.currentScript.src.replace(/[^/]*$/, "");

  var INGREDIENTS = {
    "beyond-frame": { work: "Beyond Frame", name: "Maple syrup", adj: "Maple", color: "#d9540f" },
    "brickzone":    { work: "Brickzone",    name: "Butter bricks", adj: "Butter Brick", color: "#ffc93c" },
    "overstuffed":  { work: "OVERSTUFFED",  name: "Blueberries", adj: "Blueberry", color: "#3f49b8" },
    "foldward":     { work: "FOLDward",     name: "Cherry balloons", adj: "Cherry Balloon", color: "#e2443c" }
  };
  var SLUGS = Object.keys(INGREDIENTS);

  // ── Kitchen ───────────────────────────────────────────────────────────
  // 1 unit = one pancake radius, seen from 40° above.
  var SE = Math.sin(40 * Math.PI / 180), CE = Math.cos(40 * Math.PI / 180);
  var HT = 0.195, GAP = 0.35;
  // how far apart each filling holds two pancakes
  var ROOM = { "beyond-frame": 0.07, "brickzone": 0.33, "overstuffed": 0.2, "foldward": 0.25 };
  // sprite boxes in units: left, right, bottom, top, measured from the sprite's own origin
  var SIDE = [-0.30, 0.30, -0.27, 0.27];
  var BOX = {
    "pancake-a": [-1.08, 1.08, -0.84, 0.86], "pancake-b": [-1.08, 1.08, -0.84, 0.86],
    "pancake-c": [-1.08, 1.08, -0.84, 0.86], "pancake-top": [-1.08, 1.08, -0.84, 0.86],
    "shadow": [-1.15, 1.15, -0.8, 0.8],
    "berry-a": [-0.19, 0.19, -0.19, 0.21], "berry-b": [-0.19, 0.19, -0.19, 0.21], "berry-c": [-0.19, 0.19, -0.19, 0.21],
    "brick-22": brickBox(4), "brick-42": brickBox(5), "stud-0": SIDE, "stud-26": SIDE, "stud-52": SIDE, "stud-78": SIDE, "melt": [-0.42, 0.42, -0.28, 0.24],
    "cherry-a": [-0.22, 0.34, -0.21, 0.55], "ooze-a": [-1.12, 1.12, -1.75, 0.92], "ooze-b": [-1.12, 1.12, -1.75, 0.92],
    "balloon-a": [-0.32, 0.32, -0.04, 1.40], "balloon-b": [-0.32, 0.32, -0.04, 1.40],   // origin = where the string is tied
    "leaf-a": [-0.36, 0.36, -0.3, 0.34], "leaf-b": [-0.36, 0.36, -0.3, 0.34],
    "syrup-1": [-1.12, 1.12, -1.75, 0.92], "syrup-2": [-1.12, 1.12, -1.75, 0.92],
    "syrup-3": [-1.12, 1.12, -1.75, 0.92], "syrup-4": [-1.12, 1.12, -1.75, 0.92]
  };
  function brickBox(studs) {
    var e = studs * 0.17 / 2 * 0.75 + 0.06;
    return [-e, e, -e * SE - 0.12, e * SE + 0.16];
  }

  var cache = {};
  function sprite(name) {
    if (!cache[name]) cache[name] = new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = no;
      im.src = (Kitchen.path || here + "pancake/") + name + (Kitchen.ext || ".webp");
    });
    return cache[name];
  }

  function random(seed) {           // small seeded generator: same visitor, same pancake
    var s = seed >>> 0 || 1;
    return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // seconds → how much of an ingredient, 0 to 4
  function amount(s) { return s < 5 ? 0 : s < 25 ? 1 : s < 60 ? 2 : s < 120 ? 3 : 4; }

  function recipe(times, seed) {
    var total = 0, amounts = {}, order;
    SLUGS.forEach(function (k) { var s = times[k] || 0; total += s; amounts[k] = amount(s); });
    order = SLUGS.filter(function (k) { return amounts[k]; }).sort(function (a, b) { return times[b] - times[a]; });
    var layers = total < 5 ? 1 : total < 40 ? 2 : total < 120 ? 3 : total < 240 ? 4 : 5;
    if (order.length) layers = Math.max(layers, order.length + 1);   // every ingredient gets a seam of its own
    var seams = share(order, times, layers - 1);
    var name = !order.length ? "Plain Pancake"
      : order.length === SLUGS.length && times[order[0]] < total * 0.4 ? "The House Special"
      : INGREDIENTS[order[0]].adj + (layers > 3 ? " Tower" : " Stack");
    if (order.length > 1 && name !== "The House Special") name += " with " + INGREDIENTS[order[1]].name;
    return { times: times, total: total, amounts: amounts, order: order, layers: layers, seams: seams, name: name, seed: seed || 1 };
  }

  // One seam each, then the spare seams go to whoever was visited longest. Bottom to top.
  function share(order, times, n) {
    if (!order.length) return [];
    var got = {}, list = order.slice(), i;
    order.forEach(function (k) { got[k] = 1; });
    for (i = list.length; i < n; i++) {
      var next = order.slice().sort(function (a, b) { return times[b] / (got[b] + 1) - times[a] / (got[a] + 1); })[0];
      got[next]++; list.push(next);
    }
    return list.reverse();
  }

  // What sits between two pancakes. z is the lower pancake; returns drawing ops, back to front.
  function filling(kind, amount, z, rnd) {
    var ops = [], top = z + HT, i;
    function put(name, x, y, zz, o) { ops.push(Object.assign({ s: name, u: x, v: y * SE + zz * CE, k: 1 }, o)); }
    function ring(count, r, jitter, fn) {
      var pts = [];
      for (i = 0; i < count; i++) {
        var t = (-86 + 172 * (i + 0.5 + (rnd() - 0.5) * jitter) / count) * Math.PI / 180;
        pts.push([r * Math.sin(t), -r * Math.cos(t), t, i]);
      }
      pts.sort(function (p, q) { return q[1] - p[1]; }).forEach(fn);
    }
    if (kind === "beyond-frame") {
      put(rnd() < 0.5 ? "ooze-a" : "ooze-b", 0, 0, z, { flip: rnd() < 0.5 });
      ring([0, 1, 2, 3, 4][amount], 0.93, 0.7, function (p) { put(p[3] % 2 ? "leaf-b" : "leaf-a", p[0], p[1], top + 0.05, { k: 0.85, turn: Math.PI - p[2] * 0.9 + (rnd() - 0.5) * 0.5 }); });
    } else if (kind === "brickzone") {
      // laid on their side all the way round, so the studs show in the seam
      for (var deg = amount > 1 ? 78 : 52; deg >= 0; deg -= 26) [-1, 1].forEach(function (side) {
        if (!deg && side > 0) return;
        var t = deg * Math.PI / 180;
        put("stud-" + deg, side * 0.86 * Math.sin(t), -0.86 * Math.cos(t), top + 0.14 + rnd() * 0.03, { k: 0.97, flip: side < 0 });
      });
    } else if (kind === "overstuffed") {
      ring([0, 7, 9, 11, 12][amount], 0.85, 0.6, function (p) { put("berry-" + "abc"[rnd() * 3 | 0], p[0], p[1], top + 0.1, { k: 0.95 + rnd() * 0.25, turn: (rnd() - 0.5) * 1.6 }); });
    } else {
      ring([0, 6, 7, 8, 9][amount], 0.83, 0.3, function (p) { put("cherry-a", p[0], p[1], top + 0.13, { k: 0.86 + rnd() * 0.1, turn: p[2] * 0.95 + (rnd() - 0.5) * 0.7, flip: p[0] < 0 }); });
    }
    return ops;
  }

  // One ingredient lying on the table.
  function loose(kind, x, y, rnd) {
    var it = {
      "beyond-frame": [rnd() < 0.5 ? "leaf-a" : "leaf-b", 0.06, 1.15, (rnd() - 0.5) * 0.9, 0.2],
      "brickzone": [rnd() < 0.4 ? "brick-42" : "brick-22", 0.11, 1.15, 0, 0.24],
      "overstuffed": ["berry-" + "abc"[rnd() * 3 | 0], 0.17, 1.15, (rnd() - 0.5) * 1.6, 0.18],
      "foldward": ["cherry-a", 0.19, 1.05, (rnd() - 0.5) * 1.1, 0.19]
    }[kind], v = y * SE - HT * CE;
    return [{ s: "shadow", u: x + 0.03, v: v + 0.01, k: it[4] * it[2], alpha: 0.55, floor: true },
            { s: it[0], u: x, v: v + it[1] * CE, k: it[2], turn: it[3], flip: kind === "foldward" && x > 0 }];
  }

  // A recipe becomes a list of things to draw, back to front.
  function plan(r, o) {
    var rnd = random(r.seed), ops = [], a = r.amounts, z = 0, n = r.layers, i;
    function put(name, x, y, zz, o) {
      ops.push(Object.assign({ s: name, u: x, v: y * SE + zz * CE, k: 1 }, o));
    }
    function shade(x, y, zz, size, alpha) { put("shadow", x, y, zz, { k: size, alpha: alpha, atop: true }); }

    // the stack, with a different filling bursting out of every seam
    var kinds = ["pancake-a", "pancake-b", "pancake-c"];
    for (i = 0; i < n; i++) {
      var dx = (rnd() - 0.5) * 0.07;
      if (i) shade(dx, 0, z - GAP + HT, 1, 0.75);
      put(i === n - 1 ? "pancake-top" : kinds[(i + r.seed) % 3], dx, 0, z, { flip: rnd() < 0.5 && i < n - 1 });
      if (i === n - 1) break;
      var inside = r.seams[i];
      if (inside) { ops = ops.concat(filling(inside, a[inside], z, rnd)); z += ROOM[inside]; }
      z += GAP;
    }
    var top = z + HT - 0.01;

    // only the favourite also goes on top
    var groups = r.order.slice(0, 1).map(function (k) { return { k: k, n: a[k], at: [0, 0.02], main: true }; });
    if (r.order[0] === "beyond-frame") put("syrup-" + (a["beyond-frame"] > 2 ? 2 : 1), 0, 0, z);
    groups.forEach(function (g) {
      var x = g.at[0], y = g.at[1], big = g.main ? 1.18 : 0.95;
      if (g.k === "beyond-frame") {
        if (g.n > 1) put("leaf-b", x + 0.2, y + 0.1, top + 0.05, { k: big, turn: 0.4 });
        put("leaf-a", x - 0.02, y, top + 0.07, { k: big * 1.1, turn: (rnd() - 0.5) * 0.6 });
      } else if (g.k === "brickzone") {
        shade(x + 0.02, y - 0.05, top, 0.4 * big, 0.35);
        put("melt", x, y - 0.02, top + 0.005, { k: big });
        shade(x + 0.03, y - 0.02, top, 0.24 * big, 0.3);
        wall(g.n, x, y, big);
      } else if (g.k === "overstuffed") {
        heap(g.n, x, y, big);
      } else {
        bunch(g.n, x, y, big);
      }
    });
    function wall(m, x, y, k) {
      var h = 0.2 * k, zz = top + 0.095 * k, rows = m > 3 ? 3 : m > 2 ? 2 : 1;
      if (m === 1) return put("brick-22", x, y, zz, { k: k });
      for (var j = 0; j < rows; j++) put(j % 2 ? "brick-22" : "brick-42", x + (j % 2 ? 0.05 : 0) * k, y + (j % 2 ? 0.03 : 0), zz + j * h, { k: k });
    }
    // cherry balloons: one, two, three or five, all tied to the same spot
    function bunch(m, x, y, k) {
      var fan = [[[0.06, 1]], [[-0.24, 0.9], [0.2, 1]], [[-0.36, 0.86], [0.36, 0.84], [0, 1]], [[-0.62, 0.8], [0.62, 0.78], [-0.3, 0.98], [0.32, 0.96], [0, 0.82]]][m - 1];
      shade(x + 0.02, y - 0.02, top, 0.1, 0.5);
      fan.forEach(function (f, j) { put(j % 2 ? "balloon-b" : "balloon-a", x, y, top, { k: k * f[1], turn: f[0], air: j + 1 }); });
    }
    function heap(m, x, y, k) {
      var pts = m === 1 ? [[0, 0, 0]] : m === 2 ? [[-0.14, 0.05, 0], [0.15, 0.06, 0], [0, -0.14, 0]]
        : [[-0.16, 0.14, 0], [0.16, 0.14, 0], [-0.3, -0.04, 0], [0.3, -0.04, 0], [-0.14, -0.17, 0], [0.15, -0.18, 0], [0, 0.03, 0.22], [0.22, 0.0, 0.17]].slice(0, m === 3 ? 7 : 8);
      pts.forEach(function (p) {
        if (!p[2]) shade(x + p[0] * k + 0.02, y + p[1] * k - 0.02, top, 0.16 * k, 0.6);
        put("berry-" + "abc"[rnd() * 3 | 0], x + p[0] * k, y + p[1] * k, top + (0.14 + p[2]) * k, { k: k, turn: (rnd() - 0.5) * 1.2 });
      });
    }

    // stay longer and ingredients start to gather on the table, beside the plate
    var sides = [], spots = [[1.5, -0.98], [-1.5, -1.02], [-1.88, -0.36], [1.86, -0.3], [-0.92, -1.5], [0.98, -1.52], [0.05, -1.74]];
    if (rnd() < 0.5) spots.forEach(function (p) { p[0] = -p[0]; });
    if (!o || o.sides !== false) {
      for (i = 2; i <= 4; i++) r.order.forEach(function (k) { if (a[k] >= i && sides.length < spots.length) sides.push(k); });
    }
    sides.map(function (k, j) { return { k: k, x: spots[j][0] + (rnd() - 0.5) * 0.08, y: spots[j][1] }; })
      .sort(function (p, q) { return q.y - p.y; }).forEach(function (p) { ops = ops.concat(loose(p.k, p.x, p.y, rnd)); });
    return { ops: ops, sides: sides.length, height: z * CE + (r.order[0] === "foldward" ? 1.85 : 1.15) };
  }

  // ── Cut-paper plate ──
var PLATES = [["#1f6f5c", "#f6efe0", "check"], ["#2f55d4", "#f6efe0", "scallop"], ["#e4472e", "#ffd9d0", "check"], ["#f0a6bf", "#c22c3e", "diamond"], ["#3f93cf", "#fff6e2", "diamond"], ["#ffcf3f", "#2f55d4", "scallop"]];
  // wall, tablecloth, its lines, its pattern: one set for each plate
  var SCENES = [["#ff9f45", "#ffd9e4", "#e0567f", "lines"], ["#ffd23c", "#f58fb8", "#c8352b", "lines"], ["#a9d3ea", "#fff3e6", "#2f6fd6", "gingham"], ["#4aa9d6", "#ffd84a", "#ef8a2c", "lines"], ["#f3b8c4", "#fff3e6", "#e4472e", "gingham"], ["#6bb8dc", "#fff3e6", "#e4472e", "gingham"]];

  // Every pancake sits in the same simple room: a wall, a tablecloth, a plate.
  function backdrop(ctx, W, H, y, scene, seed, unit) {
    var rnd = random(seed + 5), u = unit || W / 1600, i, yy, s;
    ctx.save();
    ctx.fillStyle = scene[0]; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.moveTo(-10, H + 10);
    for (i = 0; i <= 16; i++) ctx.lineTo(-10 + (W + 20) * i / 16, y + (rnd() - 0.5) * 8 * u);
    ctx.lineTo(W + 10, H + 10); ctx.closePath();
    ctx.fillStyle = scene[1]; ctx.fill(); ctx.clip();
    if (scene[3] === "gingham") {
      ctx.fillStyle = scene[2]; ctx.globalAlpha = 0.55;
      for (i = 0; i * 118 * u < W + 100 * u; i++) ctx.fillRect((i * 118 - 20) * u, y - 20 * u, 54 * u, H);
      for (i = 0; y + i * 112 * u < H; i++) ctx.fillRect(0, y + (22 + i * 112) * u, W, 50 * u);
    } else {
      ctx.strokeStyle = scene[2]; ctx.lineWidth = 7 * u;
      var n = Math.ceil(W / 2 / (150 * u)) + 1;
      for (i = -n; i <= n; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 150 * u, y); ctx.lineTo(W / 2 + i * (150 + 0.12 * (H - y) / u) * u, H + 40 * u); ctx.stroke(); }
      for (yy = y + 60 * u, s = 62 * u; yy < H + s; yy += s, s *= 1.17) { ctx.beginPath(); ctx.moveTo(-10, yy + (rnd() - 0.5) * 8 * u); ctx.lineTo(W + 10, yy + (rnd() - 0.5) * 8 * u); ctx.stroke(); }
    }
    ctx.restore();
  }

  function plate(ctx, P, seed, style) {
    var c = style || PLATES[seed % PLATES.length], rnd = random(seed + 77), i, t;
    function blob(rx, wob, dy) {
      ctx.beginPath();
      for (i = 0; i < 46; i++) { t = i / 46 * Math.PI * 2; var q = 1 + (rnd() - 0.5) * wob; ctx.lineTo(Math.cos(t) * rx * q * P, (Math.sin(t) * rx * SE * q + (dy || 0)) * P); }
      ctx.closePath();
    }
    ctx.save();
    ctx.fillStyle = "rgba(40,10,10,.16)"; blob(1.52, 0.01, 0.1); ctx.fill();
    ctx.fillStyle = c[0];
    if (c[2] === "scallop") {
      for (i = 0; i < 34; i++) { t = i / 34 * Math.PI * 2; ctx.beginPath(); ctx.ellipse(Math.cos(t) * 1.45 * P, Math.sin(t) * 1.45 * SE * P, 0.15 * P, 0.115 * P, 0, 0, 7); ctx.fill(); }
      blob(1.47, 0.006); ctx.fill();
      ctx.strokeStyle = c[1]; ctx.lineWidth = 0.028 * P;
      blob(1.34, 0.012); ctx.stroke();
      ctx.fillStyle = c[1];
      for (i = 0; i < 34; i++) { t = (i + 0.5) / 34 * Math.PI * 2; ctx.beginPath(); ctx.ellipse(Math.cos(t) * 1.455 * P, Math.sin(t) * 1.455 * SE * P, 0.03 * P, 0.022 * P, 0, 0, 7); ctx.fill(); }
    } else {
      blob(1.52, 0.014); ctx.fill();
      blob(1.44, 0.014); ctx.clip();
      if (c[2] === "check") {
        ctx.strokeStyle = c[1]; ctx.lineWidth = 0.022 * P;
        for (i = -7; i <= 7; i++) {
          ctx.beginPath(); ctx.moveTo(i * 0.24 * P - 0.2 * P, -1.2 * P); ctx.quadraticCurveTo(i * 0.25 * P + (rnd() - 0.5) * 0.06 * P, 0, i * 0.27 * P + 0.1 * P, 1.2 * P); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-1.6 * P, (i * 0.17 + 0.05) * P); ctx.quadraticCurveTo(0, (i * 0.17 + (rnd() - 0.5) * 0.05) * P, 1.6 * P, (i * 0.17 - 0.06) * P); ctx.stroke();
        }
      } else {
        ctx.fillStyle = c[1];
        for (i = 0; i < 26; i++) {
          t = i / 26 * Math.PI * 2; var x = Math.cos(t) * 1.27 * P, y = Math.sin(t) * 1.27 * SE * P, w = 0.12 * P, h = 0.085 * P;
          ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h); ctx.lineTo(x - w, y); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function paint(ctx, op, im, P, drop, sway) {
    var b = BOX[op.s], k = op.k * P;
    ctx.save();
    ctx.translate(op.u * P, -(op.v + (drop || 0)) * P);
    if (op.turn || sway) ctx.rotate((op.turn || 0) + (sway || 0));
    if (op.flip) ctx.scale(-1, 1);
    if (op.atop) ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha *= op.alpha == null ? 1 : op.alpha;
    ctx.drawImage(im, b[0] * k, -b[3] * k, (b[1] - b[0]) * k, (b[3] - b[2]) * k);
    ctx.restore();
  }

  // Draw ops with the stack's foot at (cx, cy). `t` in seconds plays the drop-in; Infinity = finished.
  function cook(ctx, ops, images, cx, cy, P, t) {
    var scratch = cook.scratch || (cook.scratch = document.createElement("canvas"));
    if (scratch.width !== ctx.canvas.width || scratch.height !== ctx.canvas.height) { scratch.width = ctx.canvas.width; scratch.height = ctx.canvas.height; }
    var c = scratch.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, scratch.width, scratch.height); c.translate(cx, cy);
    ops.forEach(function (op, i) {
      var p = t === Infinity ? 1 : Math.min(1, Math.max(0, (t - i * 0.05) / 0.42)); if (!p) return;
      var e = 1 - Math.pow(1 - p, 3), sway = op.air && t !== Infinity ? Math.sin(t * 1.1 + op.air * 1.7) * 0.05 * Math.min(1, t / 2) : 0;
      c.globalAlpha = Math.min(1, p * 2.5);
      paint(c, op, images[op.s], P, op.atop || op.floor ? 0 : (1 - e) * 0.7, sway);
    });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(scratch, 0, 0); ctx.restore();
  }

  function load(ops) {
    var names = Array.from(new Set(ops.map(function (o) { return o.s; }))), out = {};
    return Promise.all(names.map(function (n) { return sprite(n).then(function (im) { out[n] = im; }); })).then(function () { return out; });
  }

  // Fit a visitor's pancake to a <canvas>. mini: just the stack, on a clear background.
  function serve(canvas, r, o) {
    o = o || {};
    var run = canvas._run = (canvas._run || 0) + 1, p = plan(r, { sides: !o.mini });
    return load(p.ops.concat({ s: "shadow" })).then(function (images) {
      if (run !== canvas._run) return;
      var dpr = o.scale || Math.min(window.devicePixelRatio || 1, 2), w = o.width || canvas.clientWidth, h = o.height || canvas.clientHeight;
      if (!w || !h) return; // put away while the pictures were loading
      canvas.width = w * dpr; canvas.height = h * dpr;
      var ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, headroom = (o.headroom || 0) * dpr;
      var below = o.mini ? 0.9 : 1.42, across = o.mini ? 2.3 : p.sides > 2 ? 4.4 : p.sides ? 3.9 : 3.5;
      var P = Math.min(W / across, (H - headroom) / (p.height + below + (o.mini ? 0.1 : 0.25)), H / 3.3);
      var cx = W / 2, cy = headroom + (H - headroom + (p.height - below) * P) / 2;
      if (!o.mini) cy = Math.min(H - below * P, cy + 0.12 * P);
      function frame(t) {
        ctx.clearRect(0, 0, W, H);
        if (!o.mini) backdrop(ctx, W, H, cy - 0.3 * P, SCENES[r.seed % SCENES.length], r.seed, P / 440);
        ctx.save(); ctx.translate(cx, cy);
        if (!o.mini) {
          plate(ctx, P, r.seed);
          ctx.globalAlpha = 0.55; paint(ctx, { s: "shadow", u: 0.04, v: -HT * CE - 0.05, k: 1.06 }, images.shadow, P);
        }
        ctx.restore();
        cook(ctx, p.ops, images, cx, cy, P, t);
      }
      if (o.still || matchMedia("(prefers-reduced-motion: reduce)").matches) return frame(Infinity);
      var t0 = performance.now(), end = p.ops.length * 0.05 + 0.5, flies = p.ops.some(function (q) { return q.air; });
      (function tick(now) {
        if (run !== canvas._run || !canvas.isConnected) return;
        var t = Math.max(0, (now - t0) / 1000); frame(t);
        if (t < end || flies) requestAnimationFrame(tick);
      })(t0);
    });
  }

  var Kitchen = window.PancakeKitchen = { INGREDIENTS: INGREDIENTS, SLUGS: SLUGS, recipe: recipe, plan: plan, plate: plate, cook: cook, load: load, sprite: sprite, paint: paint, serve: serve, filling: filling, loose: loose, backdrop: backdrop, SCENES: SCENES, ROOM: ROOM, random: random, PLATES: PLATES, SE: SE, CE: CE, HT: HT, GAP: GAP };
})();
