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
  var HT = 0.195;
  // no two pancakes are poured the same: each has its own thickness
  var THICK = { "pancake-a": 0.19, "pancake-b": 0.165, "pancake-c": 0.215, "pancake-d": 0.175, "pancake-e": 0.2, "pancake-top": HT, "top-b": HT };
  // sprite boxes in units: left, right, bottom, top, measured from the sprite's own origin
  var FILM = [-1.12, 1.12, -1.75, 0.92];
  var BOX = {
    "shadow": [-1.15, 1.15, -0.8, 0.8], "puddle": [-1.35, 1.35, -0.95, 0.95],
    "berry-a": [-0.19, 0.19, -0.19, 0.21], "berry-b": [-0.19, 0.19, -0.19, 0.21], "berry-c": [-0.19, 0.19, -0.19, 0.21],
    "brick-22": brickBox(4), "brick-42": brickBox(5), "brick-22b": brickBox(4), "brick-42b": brickBox(5), "melt": [-0.42, 0.42, -0.28, 0.24],
    "cherry-a": [-0.22, 0.34, -0.21, 0.55], "cherry-c": [-0.22, 0.22, -0.21, 0.55], "cherry-d": [-0.22, 0.22, -0.21, 0.55],
    "balloon-a": [-0.32, 0.32, -0.04, 1.40], "balloon-b": [-0.32, 0.32, -0.04, 1.40],   // origin = where the string is tied
    "leaf-a": [-0.36, 0.36, -0.3, 0.34], "leaf-b": [-0.36, 0.36, -0.3, 0.34],
    "syrup-1": FILM, "syrup-2": FILM, "syrup-3": FILM, "syrup-4": FILM, "j1": FILM, "j2": FILM, "j3": FILM   // files end in -maple, -butter, -berry or -cherry
  };
  Object.keys(THICK).forEach(function (k) { BOX[k] = [-1.08, 1.08, -0.84, 0.86]; });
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
    if (order.length) layers = Math.max(layers, order.length + 1);   // room for every ingredient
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

  var SAUCE = { "beyond-frame": "maple", "brickzone": "butter", "overstuffed": "berry", "foldward": "cherry" };
  function at(name, x, y, z, o) { return Object.assign({ s: name, u: x, v: y * SE + z * CE, k: 1 }, o); }
  function pick(list, rnd) { return list[rnd() * list.length | 0]; }
  function off(rnd, by) { return (rnd() - 0.5) * 2 * by; }

  // What runs out between two pancakes: juice or melted butter, with some fruit left in it.
  // `p` is the pancake underneath. Maple never goes in here; it is poured over the top.
  function filling(kind, amount, p, rnd, dry, seen) {
    if (!kind || kind === "beyond-frame") return { ops: [], room: 0 };
    var ops = [], fruit = kind !== "brickzone" && !dry, cherry = kind === "foldward", i, tries;
    var film = pick(["j1", "j2", "j3"].filter(function (j) { return j !== seen.film; }), rnd); seen.film = film;   // never the same drips twice in a row
    ops.push(at(film + "-" + SAUCE[kind], p.x, 0, p.top - HT, { k: p.k, turn: p.turn, flip: rnd() < 0.5 }));
    if (!fruit) return { ops: ops, room: 0.02 };
    // fruit rolls where it likes: bunched here, a gap there, some half hidden
    var spots = [], n = cherry ? [0, 3, 5, 6, 7][amount] : [0, 5, 7, 9, 11][amount], bare = off(rnd, 60), t;
    for (i = 0; i < n; i++) {
      for (tries = 0; tries < 12; tries++) {
        t = off(rnd, 84);
        if (Math.abs(t - bare) > 16 && spots.every(function (q) { return Math.abs(Math.sin(q * Math.PI / 180) - Math.sin(t * Math.PI / 180)) > (cherry ? 0.2 : 0.15); })) break;
      }
      if (tries < 12) spots.push(t);
    }
    spots.map(function (d) { var a = d * Math.PI / 180, r = 0.85 + rnd() * 0.1; return [p.x + r * Math.sin(a), -r * Math.cos(a)]; })
      .sort(function (a, b) { return b[1] - a[1]; }).forEach(function (q) {
        var z = p.top + p.turn * q[0];
        if (cherry) {
          var stem = rnd() < 0.3;
          ops.push(at(stem ? "cherry-a" : pick(["cherry-c", "cherry-d"], rnd), q[0], q[1], z + 0.12, { k: 0.84 + rnd() * 0.2, turn: stem ? q[0] * 1.1 + off(rnd, 0.3) : off(rnd, 0.9), flip: stem ? q[0] < 0 : rnd() < 0.5 }));
        } else ops.push(at(pick(["berry-a", "berry-b", "berry-c"], rnd), q[0], q[1], z + 0.11, { k: 0.84 + rnd() * 0.42, turn: off(rnd, 1.2) }));
      });
    return { ops: ops, room: cherry ? 0.17 : 0.15 };
  }

  // Pancakes piled by hand: different sizes and thicknesses, a little off centre, a little tilted.
  // seams = what goes on each pancake but the last, bottom to top. o: { lean, mess, top }
  function stack(seams, amounts, rnd, o) {
    o = o || {};
    var mess = o.mess == null ? 1 : o.mess, ops = [], n = seams.length + 1, base = -HT, last = "", p, i, wet = {};
    for (i = 0; i < n; i++) {
      var end = i === n - 1, names = ["pancake-a", "pancake-b", "pancake-c", "pancake-d", "pancake-e"].filter(function (k) { return k !== last; });
      var name = end ? o.top || (rnd() < 0.6 ? "pancake-top" : "top-b") : pick(names, rnd), k = (end ? 0.98 : 1) + off(rnd, 0.045) * mess;
      p = { name: name, k: k, x: off(rnd, 0.06) * mess + (o.lean || 0) * i, turn: n === 1 ? 0 : off(rnd, 0.05) * mess, z: base + THICK[name] * k };
      p.top = p.z + THICK[name] * k;
      if (i) ops.push(at("shadow", p.x, 0, base + 0.02, { k: k, turn: p.turn, alpha: 0.75, atop: true }));
      ops.push(at(name, p.x, 0, p.z, { k: k, turn: p.turn, flip: !end && rnd() < 0.5 }));
      if (end) break;
      // the second time an ingredient comes round it may be just juice
      var f = filling(seams[i], amounts[seams[i]] || 0, p, rnd, wet[seams[i]] && rnd() < 0.45, wet);
      wet[seams[i]] = true; ops = ops.concat(f.ops); last = name;
      base = p.top - 0.045 + f.room;
    }
    return { ops: ops, x: p.x, z: p.z, top: p.top - 0.01, k: p.k, turn: p.turn };
  }

  // Syrup or butter poured over the top. The more there is, the further down it falls.
  function pour(s, sauce, level) {
    var max = sauce === "butter" ? 2 : 4;
    level = Math.min(level, max);
    while (level > 1 && [0, 0.75, 1.35, 2.45, 3.5][level] * 0.35 > s.z + 0.12) level--;
    s.ops.push(at("syrup-" + level + "-" + sauce, s.x, 0, s.top + 0.01 - HT * s.k, { k: s.k, turn: s.turn }));
  }
  function puddle(sauce, rnd, k) { return at("puddle-" + sauce, off(rnd, 0.06), -0.05, -HT + 0.02, { k: k || 1, flip: rnd() < 0.5, floor: true }); }

  // Butter bricks, more of them the longer someone stays.
  function bricks(m, x, y, top, k) {
    return [["brick-22", 0, 0, 0], ["brick-42b", -0.2, 0.17, 0], ["brick-22b", 0.27, 0.12, 0], ["brick-42", -0.04, 0.12, 1], ["brick-22b", -0.32, -0.12, 0], ["brick-22", 0.03, 0.12, 2], ["brick-22b", 0.24, -0.2, 0]]
      .slice(0, [0, 1, 3, 5, 7][m]).sort(function (a, b) { return a[3] - b[3] || b[2] - a[2]; })
      .map(function (b) { return at(b[0], x + b[1] * k, y + b[2] * k, top + (0.095 + b[3] * 0.2) * k, { k: k }); });
  }

  // One ingredient lying on the table.
  function loose(kind, x, y, rnd) {
    var stem = rnd() < 0.5, big = 0.92 + rnd() * 0.36, it = {
      "beyond-frame": [rnd() < 0.5 ? "leaf-a" : "leaf-b", 0.06, off(rnd, 1.4), 0.2],
      "brickzone": [pick(["brick-42", "brick-22", "brick-22b", "brick-42b"], rnd), 0.11, 0, 0.24],
      "overstuffed": [pick(["berry-a", "berry-b", "berry-c"], rnd), 0.17, off(rnd, 1.2), 0.18],
      "foldward": [stem ? "cherry-a" : pick(["cherry-c", "cherry-d"], rnd), 0.19, off(rnd, 0.7), 0.19]
    }[kind], v = y * SE - HT * CE;
    if (kind === "brickzone") big = 1.12;     // bricks come in one size
    return [{ s: "shadow", u: x + 0.03, v: v + 0.01, k: it[3] * big, alpha: 0.55, floor: true },
            { s: it[0], u: x, v: v + it[1] * CE * big, k: big, turn: it[2], flip: kind === "foldward" && x > 0 }];
  }

  // Dropped around the plate, never in a row.
  function scatter(kinds, rnd) {
    var spots = [], tries, t, far, x, y;
    kinds.forEach(function (k) {
      for (tries = 0; tries < 40; tries++) {
        t = off(rnd, 82) * Math.PI / 180; far = rnd();
        x = Math.sin(t) * (1.5 + far * 0.45); y = -Math.cos(t) * (1.42 + far * 0.36) - 0.06;
        if (Math.abs(x) < 1.92 && spots.every(function (p) { return Math.hypot(p.x - x, (p.y - y) * 0.8) > 0.42; })) { spots.push({ k: k, x: x, y: y }); break; }
      }
    });
    return spots.sort(function (p, q) { return q.y - p.y; }).reduce(function (ops, p) { return ops.concat(loose(p.k, p.x, p.y, rnd)); }, []);
  }

  // A recipe becomes a list of things to draw, back to front.
  function plan(r, o) {
    var rnd = random(r.seed), a = r.amounts, first = r.order[0], maple = a["beyond-frame"], i;
    var s = stack(r.order.length ? r.seams : new Array(r.layers - 1).fill(""), a, rnd, { lean: off(rnd, 0.025), mess: maple > 2 ? 0.7 : 1 });
    var ops = s.ops, top = s.top, x = s.x, big = 1.15, n = a[first];
    function put(name, dx, dy, z, q) { ops.push(at(name, x + dx, dy, z, q)); }
    function shade(dx, dy, size, alpha) { put("shadow", dx, dy, top, { k: size, alpha: alpha, atop: true }); }

    if (n > 2) ops.unshift(puddle(SAUCE[first], rnd, n > 3 ? 1 : 0.9));
    if (maple) pour(s, "maple", maple);
    else if (first === "brickzone" && n > 2) pour(s, "butter", n - 2);

    // only the favourite also goes on top
    if (first === "beyond-frame") {
      if (n > 1) put("leaf-b", 0.2 + off(rnd, 0.12), 0.14, top + 0.06, { k: 1.2, turn: 0.4 + off(rnd, 0.6) });
      put("leaf-a", -0.06 + off(rnd, 0.12), 0, top + 0.08, { k: 1.35, turn: off(rnd, 0.6) });
    } else if (first === "brickzone") {
      shade(0.02, -0.05, 0.42 * big, 0.35);
      put("melt", 0, -0.03, top + 0.01, { k: big * (n > 1 ? 1.35 : 1) });
      shade(0.03, -0.02, 0.26 * big, 0.3);
      ops = ops.concat(bricks(n, x, 0, top, 1.02));
    } else if (first === "overstuffed") {
      heap(n);
    } else if (first === "foldward") {
      // cherry balloons: one, two, three or five, all tied to the same spot
      var fan = [[[0.06, 1]], [[-0.24, 0.9], [0.2, 1]], [[-0.36, 0.86], [0.36, 0.84], [0, 1]], [[-0.62, 0.8], [0.62, 0.78], [-0.3, 0.98], [0.32, 0.96], [0, 0.82]]][n - 1];
      shade(0.02, -0.02, 0.1, 0.5);
      fan.forEach(function (f, j) { put(j % 2 ? "balloon-b" : "balloon-a", 0, 0, top, { k: big * f[1], turn: f[0] + off(rnd, 0.06), air: j + 1 }); });
      if (n > 1) { shade(0.4, -0.27, 0.2, 0.5); put("cherry-c", 0.38, -0.25, top + 0.15, { k: 0.9 }); }
      if (n > 2) { shade(0.1, -0.45, 0.19, 0.5); put("cherry-d", 0.08, -0.43, top + 0.14, { k: 0.8, turn: 0.4 }); }
    }
    function heap(m) {
      var pts = m === 1 ? [[0, 0, 0]] : m === 2 ? [[-0.14, 0.05, 0], [0.15, 0.06, 0], [0, -0.14, 0]]
        : [[-0.16, 0.14, 0], [0.16, 0.14, 0], [-0.3, -0.04, 0], [0.3, -0.04, 0], [-0.14, -0.17, 0], [0.15, -0.18, 0], [0, 0.03, 0.22], [0.22, 0.0, 0.17]].slice(0, m === 3 ? 7 : 8);
      if (m > 1) pts.push([0.55 * (rnd() < 0.5 ? -1 : 1), -0.3 + off(rnd, 0.1), 0]);          // one rolled away
      pts.forEach(function (p) {
        var dx = p[0] * big + off(rnd, 0.03), dy = p[1] * big + off(rnd, 0.03);
        if (!p[2]) shade(dx + 0.02, dy - 0.02, 0.19, 0.6);
        put(pick(["berry-a", "berry-b", "berry-c"], rnd), dx, dy, top + (0.14 + p[2]) * big, { k: big * (0.9 + rnd() * 0.22), turn: off(rnd, 0.6) });
      });
    }

    // stay longer and ingredients start to gather on the table, beside the plate
    var sides = [];
    if (!o || o.sides !== false) {
      for (i = 2; i <= 4; i++) r.order.forEach(function (k) { if (a[k] >= i && sides.length < 8) sides.push(k); });
      ops = ops.concat(scatter(sides, rnd));
    }
    return { ops: ops, sides: sides.length, height: s.z * CE + (first === "foldward" ? 1.85 : 1.15) };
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
    } else if (scene[3] === "lines") {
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
      } else if (c[2] === "ring") {
        ctx.strokeStyle = c[1]; ctx.lineWidth = 0.03 * P; blob(1.3, 0.012); ctx.stroke();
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
    var b = BOX[op.s] || BOX[op.s.replace(/-[a-z]+$/, "")], k = op.k * P;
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
  // calm: a plain tablecloth.
  // table: side plates to set around it (sides.js), as { ops, fit(W, H, height), draw(ctx, images, P, t), end }.
  function serve(canvas, r, o) {
    o = o || {};
    var run = canvas._run = (canvas._run || 0) + 1, side = o.table, p = plan(r, { sides: !o.mini && !side });
    return load(p.ops.concat({ s: "shadow" }, side ? side.ops : [])).then(function (images) {
      if (run !== canvas._run) return;
      var dpr = o.scale || Math.min(window.devicePixelRatio || 1, 2), w = o.width || canvas.clientWidth, h = o.height || canvas.clientHeight;
      if (!w || !h) return; // put away while the pictures were loading
      canvas.width = w * dpr; canvas.height = h * dpr;
      var ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, headroom = (o.headroom || 0) * dpr;
      var below = o.mini ? 0.9 : 1.42, across = o.mini ? 2.3 : p.sides > 2 ? 4.4 : p.sides ? 3.9 : 3.5;
      var P = Math.min(W / across, (H - headroom) / (p.height + below + (o.mini ? 0.1 : 0.25)), H / 3.3);
      if (side) { var room = side.fit(W, H - headroom, p.height); P = room.P; below = room.below; }
      var cx = W / 2, cy = headroom + (H - headroom + (p.height - below) * P) / 2;
      if (!o.mini) cy = Math.min(H - below * P, cy + (side ? 0 : 0.12 * P));
      function frame(t) {
        ctx.clearRect(0, 0, W, H);
        if (!o.mini && !o.bare) backdrop(ctx, W, H, cy - 0.3 * P, o.calm ? SCENES[r.seed % SCENES.length].slice(0, 3) : SCENES[r.seed % SCENES.length], r.seed, (side ? H / 3.3 : P) / 440);
        ctx.save(); ctx.translate(cx, cy);
        if (!o.mini) {
          plate(ctx, P, r.seed);
          ctx.globalAlpha = 0.55; paint(ctx, { s: "shadow", u: 0.04, v: -HT * CE - 0.05, k: 1.06 }, images.shadow, P);
        }
        ctx.restore();
        cook(ctx, p.ops, images, cx, cy, P, o.settled ? Infinity : t);
        if (side) { ctx.save(); ctx.translate(cx, cy); side.draw(ctx, images, P, t); ctx.restore(); }
      }
      if (o.still || matchMedia("(prefers-reduced-motion: reduce)").matches) return frame(Infinity);
      var t0 = performance.now(), end = Math.max(p.ops.length * 0.05 + 0.5, side ? side.end : 0), flies = p.ops.some(function (q) { return q.air; });
      (function tick(now) {
        if (run !== canvas._run || !canvas.isConnected) return;
        var t = Math.max(0, (now - t0) / 1000); frame(t);
        if (t < end || flies) requestAnimationFrame(tick);
      })(t0);
    });
  }

  var Kitchen = window.PancakeKitchen = { BOX: BOX, iconPath: here + "pancake/", INGREDIENTS: INGREDIENTS, SLUGS: SLUGS, recipe: recipe, plan: plan, plate: plate, cook: cook, load: load, sprite: sprite, paint: paint, serve: serve, stack: stack, pour: pour, puddle: puddle, bricks: bricks, at: at, loose: loose, scatter: scatter, backdrop: backdrop, SCENES: SCENES, random: random, PLATES: PLATES, SE: SE, CE: CE, HT: HT };
})();
