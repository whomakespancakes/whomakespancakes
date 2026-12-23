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
    "foldward":     { work: "FOLDward",     name: "Folded crêpes", adj: "Crêpe Plane", color: "#e2443c" }
  };
  var SLUGS = Object.keys(INGREDIENTS);

  // ── Kitchen ───────────────────────────────────────────────────────────
  // 1 unit = one pancake radius, seen from 40° above.
  var SE = Math.sin(40 * Math.PI / 180), CE = Math.cos(40 * Math.PI / 180);
  var HT = 0.195, GAP = 0.35, STUFFED = 0.2;
  // sprite boxes in units: left, right, bottom, top, measured from the sprite's own origin
  var BOX = {
    "pancake-a": [-1.08, 1.08, -0.84, 0.86], "pancake-b": [-1.08, 1.08, -0.84, 0.86],
    "pancake-c": [-1.08, 1.08, -0.84, 0.86], "pancake-top": [-1.08, 1.08, -0.84, 0.86],
    "shadow": [-1.15, 1.15, -0.8, 0.8],
    "berry-a": [-0.19, 0.19, -0.19, 0.21], "berry-b": [-0.19, 0.19, -0.19, 0.21], "berry-c": [-0.19, 0.19, -0.19, 0.21],
    "brick-22": brickBox(4), "brick-42": brickBox(5), "melt": [-0.42, 0.42, -0.28, 0.24],
    "cherry-a": [-0.22, 0.34, -0.21, 0.55],
    "plane-a": [-0.78, 0.78, -0.66, 0.66], "plane-b": [-0.78, 0.78, -0.66, 0.66],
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
    var layers = total < 5 ? 1 : total < 40 ? 2 : total < 90 ? 3 : total < 180 ? 4 : total < 300 ? 5 : 6;
    var name = !order.length ? "Plain Pancake"
      : order.length === SLUGS.length && times[order[0]] < total * 0.4 ? "The House Special"
      : INGREDIENTS[order[0]].adj + (layers > 3 ? " Tower" : " Stack");
    if (order.length > 1 && name !== "The House Special") name += " with " + INGREDIENTS[order[1]].name;
    return { times: times, total: total, amounts: amounts, order: order, layers: layers, name: name, seed: seed || 1 };
  }

  // A recipe becomes a list of things to draw, back to front.
  function plan(r) {
    var rnd = random(r.seed), ops = [], a = r.amounts, z = 0, n = r.layers, i;
    function put(name, x, y, zz, o) {
      ops.push(Object.assign({ s: name, u: x, v: y * SE + zz * CE, k: 1 }, o));
    }
    function shade(x, y, zz, size, alpha) { put("shadow", x, y, zz, { k: size, alpha: alpha, atop: true }); }

    // stack, with blueberries bursting out of the seams
    var stuffed = a.overstuffed >= 3 ? 2 : a.overstuffed >= 2 ? 1 : 0;
    stuffed = Math.min(stuffed, n - 1);
    var kinds = ["pancake-a", "pancake-b", "pancake-c"];
    for (i = 0; i < n; i++) {
      var dx = (rnd() - 0.5) * 0.07;
      if (i) shade(dx, 0, z - GAP + HT, 1, 0.75);
      put(i === n - 1 ? "pancake-top" : kinds[(i + r.seed) % 3], dx, 0, z, { flip: rnd() < 0.5 && i < n - 1 });
      if (i === n - 1) break;
      if (i >= n - 1 - stuffed) {
        var ring = [], count = 7 + stuffed * 2;
        for (var b = 0; b < count; b++) {
          var t = (-82 + 164 * (b + 0.2 + rnd() * 0.6) / count) * Math.PI / 180;
          ring.push([0.84 * Math.sin(t), -0.84 * Math.cos(t)]);
        }
        ring.sort(function (p, q) { return q[1] - p[1]; });
        z += STUFFED;
        ring.forEach(function (p) { put("berry-" + "abc"[rnd() * 3 | 0], p[0], p[1], z - STUFFED + HT + 0.1, { k: 0.9 + rnd() * 0.25, turn: (rnd() - 0.5) * 1.6 }); });
      }
      z += GAP;
    }
    var top = z + HT - 0.01;

    if (a["beyond-frame"]) put("syrup-" + Math.min(a["beyond-frame"], n > 1 ? Math.max(1, n - 1) : 1), 0, 0, z);

    // toppings: the favourite takes the middle, the rest find a place around it
    var spots = [[-0.44, -0.2], [0.42, -0.28], [0.34, 0.34], [-0.38, 0.36]];
    if (rnd() < 0.5) spots.forEach(function (p) { p[0] = -p[0]; });
    var groups = r.order.map(function (k, j) { return { k: k, n: a[k], at: j ? spots[j - 1] : [0, 0.02], main: !j }; });
    groups.sort(function (p, q) { return q.at[1] - p.at[1]; });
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
        shade(x + 0.02, y - 0.02, top, 0.17, 0.6);
        put("cherry-a", x, y, top + 0.17, { k: big });
        if (g.n > 2) { shade(x + 0.32, y - 0.12, top, 0.17, 0.6); put("cherry-a", x + 0.32, y - 0.12, top + 0.17, { k: big * 0.92, flip: true }); }
      }
    });
    function wall(m, x, y, k) {
      var h = 0.2 * k, zz = top + 0.095 * k, rows = m > 3 ? 3 : m > 2 ? 2 : 1;
      if (m === 1) return put("brick-22", x, y, zz, { k: k });
      for (var j = 0; j < rows; j++) put(j % 2 ? "brick-22" : "brick-42", x + (j % 2 ? 0.05 : 0) * k, y + (j % 2 ? 0.03 : 0), zz + j * h, { k: k });
    }
    function heap(m, x, y, k) {
      var pts = m === 1 ? [[0, 0, 0]] : m === 2 ? [[-0.14, 0.05, 0], [0.15, 0.06, 0], [0, -0.14, 0]]
        : [[-0.16, 0.14, 0], [0.16, 0.14, 0], [-0.3, -0.04, 0], [0.3, -0.04, 0], [-0.14, -0.17, 0], [0.15, -0.18, 0], [0, 0.03, 0.22], [0.22, 0.0, 0.17]].slice(0, m === 3 ? 7 : 8);
      pts.forEach(function (p) {
        if (!p[2]) shade(x + p[0] * k + 0.02, y + p[1] * k - 0.02, top, 0.16 * k, 0.6);
        put("berry-" + "abc"[rnd() * 3 | 0], x + p[0] * k, y + p[1] * k, top + (0.14 + p[2]) * k, { k: k, turn: (rnd() - 0.5) * 1.2 });
      });
    }

    // folded crêpes take off
    var fly = a.foldward, up = top + (r.order[0] === "foldward" ? 0.95 : 1.05);
    if (fly) put("plane-a", 0.62, 0, up, { k: fly > 1 ? 0.85 : 0.65, flip: true, turn: -0.12, air: 1 });
    if (fly > 1) put("plane-b", -0.72, 0, up + 0.25, { k: 0.62, turn: 0.1, air: 2 });
    if (fly > 2) put("plane-a", -0.1, 0, up + 0.62, { k: 0.48, turn: 0.22, air: 3 });
    return { ops: ops, height: z * CE + (fly > 2 ? 2.1 : fly ? 1.75 : 1.15) };
  }

  // ── Cut-paper plate ──
  var PLATES = [["#1f6f5c", "#f6efe0", "check"], ["#2f55d4", "#f6efe0", "scallop"], ["#e4472e", "#ffd9d0", "check"], ["#f0a6bf", "#c22c3e", "diamond"], ["#5bb0d6", "#fff6e2", "diamond"], ["#ffcf3f", "#2f55d4", "scallop"]];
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

  function paint(ctx, op, im, P, drop) {
    var b = BOX[op.s], k = op.k * P;
    ctx.save();
    ctx.translate(op.u * P, -(op.v + (drop || 0)) * P);
    if (op.turn) ctx.rotate(op.turn);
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
      var e = 1 - Math.pow(1 - p, 3), air = op.air && t !== Infinity ? Math.sin(t * 1.3 + op.air * 2) * 0.035 : 0;
      c.globalAlpha = Math.min(1, p * 2.5);
      paint(c, op, images[op.s], P, op.atop ? 0 : (1 - e) * 0.7 + air);
    });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(scratch, 0, 0); ctx.restore();
  }

  function load(ops) {
    var names = Array.from(new Set(ops.map(function (o) { return o.s; }))), out = {};
    return Promise.all(names.map(function (n) { return sprite(n).then(function (im) { out[n] = im; }); })).then(function () { return out; });
  }

  // Fit a visitor's pancake to a <canvas> element.
  function serve(canvas, r, o) {
    o = o || {};
    var run = canvas._run = (canvas._run || 0) + 1, p = plan(r);
    return load(p.ops.concat({ s: "shadow" })).then(function (images) {
      if (run !== canvas._run) return;
      var dpr = o.scale || Math.min(window.devicePixelRatio || 1, 2), w = o.width || canvas.clientWidth, h = o.height || canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      var ctx = canvas.getContext("2d"), below = o.plate === false ? 0.9 : 1.12;
      var P = Math.min(canvas.width / (o.plate === false ? 2.3 : 3.3), canvas.height / (p.height + below + 0.1), canvas.height / 3.1);
      // centre the whole dish; tall stacks grow upwards
      var cx = canvas.width / 2, cy = (canvas.height + (p.height - below) * P) / 2;
      function frame(t) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (o.background) { ctx.fillStyle = o.background; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.save(); ctx.translate(cx, cy);
        if (o.plate !== false) plate(ctx, P, r.seed);
        ctx.globalAlpha = 0.55; paint(ctx, { s: "shadow", u: 0.04, v: -HT * CE - 0.05, k: 1.06 }, images.shadow, P);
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

  var Kitchen = window.PancakeKitchen = { INGREDIENTS: INGREDIENTS, SLUGS: SLUGS, recipe: recipe, plan: plan, plate: plate, cook: cook, load: load, sprite: sprite, paint: paint, serve: serve, random: random, PLATES: PLATES, SE: SE, CE: CE, HT: HT, GAP: GAP, STUFFED: STUFFED };
})();
