// The earlier works are side dishes. Each one a visitor has seen lies on a side plate
// next to their pancake: closed once its page was opened, open once they did what the work asks for.
//
// To change a food:   edit its entry in FOOD (and put its pictures in assets/pancake/).
// To change a group:  edit PLATES. A work's place is [x, y, size] on the plate.
(function () {
  "use strict";
  var K = window.PancakeKitchen, SE = K.SE;

  // pictures: [left, right, bottom, top] in units, like BOX in pancake.js
  var WIDE = [-1.05, 1.05, -0.8, 1.1];
  var PICTURES = {
    "side-egg-0": [-0.75, 0.75, -0.52, 0.62], "side-egg-1": [-0.95, 0.95, -0.56, 0.64],
    "side-bacon-0": [-0.5, 0.5, -0.4, 0.72], "side-bacon-1": [-0.52, 0.52, -1.4, 0.92],
    "side-melon-0": [-0.72, 0.72, -0.46, 1.12], "side-melon-1": WIDE,
    "side-fig-0": WIDE, "side-fig-1": WIDE,
    "side-kimbap-0": WIDE, "side-kimbap-1": WIDE,
    "side-burger-0": [-0.78, 0.78, -0.58, 1.24], "side-burger-1": [-0.78, 0.78, -0.58, 1.24],
    "side-cookie-0": WIDE, "side-cookie-1": WIDE
  };
  Object.keys(PICTURES).forEach(function (k) { K.BOX[k] = PICTURES[k]; });

  // does: the one thing that opens it (the kinds are in my-pancake.js), "open" if looking at the work is enough, ask: how that is said to visitors
  // closed and open: [picture, size, x, y, shadow [x, y, size]], a list because some come in pairs
  var FOOD = {
    // gone: its work is no longer on the site. The entry stays, because pancakes on the shared table may still carry it.
    "be-the-creator": { gone: true, work: "Be The Creator", name: "Egg", does: "video", ask: "Play the video", color: "#ffb52e",
      closed: [["side-egg-0", 1.45, 0, -0.02, [0.04, -0.06, 0.78]]],
      open: [["side-egg-1", 1.24, 0, -0.02, [0.04, -0.06, 1.02]]] },
    "follow-receipt": { work: "Follow Receipt", name: "Bacon", does: "print", ask: "Print a receipt", color: "#c4523a",
      closed: [["side-bacon-0", 1.1, -0.46, 0.16, [0.05, -0.03, 0.5]], ["side-bacon-0", 1.1, 0.48, -0.18, [0.05, -0.03, 0.5]]],
      open: [["side-bacon-1", 1.18, -0.4, 0.2], ["side-bacon-1", 1.18, 0.44, 0.08]] },
    "floating-between-realities": { work: "Floating Between Realities", name: "Melon", does: "near", ask: "Walk closer", color: "#f59a4c",
      closed: [["side-melon-0", 1.18, 0, -0.06, [0.05, 0, 0.62]]],
      open: [["side-melon-1", 1.18, -0.02, 0.04, [0.02, 0.02, 0.86]]] },
    "paradox-of-change": { work: "The Paradox of Change", name: "Fig", does: "video", ask: "Play the video", color: "#d23f5c",
      closed: [["side-fig-0", 1.45, 0, -0.16, [0.04, 0, 0.62]]],
      open: [["side-fig-1", 1.38, 0, -0.1, [0.04, 0.06, 0.8]]] },
    "urban-reflections": { work: "Urban Reflections", name: "Triangle kimbap", does: "day", ask: "Move through the day", color: "#2f7d55",
      closed: [["side-kimbap-0", 1.15, 0, -0.1, [0.04, 0.06, 0.62]]],
      open: [["side-kimbap-1", 1.15, 0, -0.06, [0.04, 0.06, 0.8]]] },
    "mini-mac": { work: "Mini Mac", name: "Mini burger", inPlace: true, does: "open", ask: "", color: "#e58a2e",
      closed: [["side-burger-0", 1.32, 0, -0.05, [0.05, -0.05, 0.78]]],
      open: [["side-burger-1", 1.32, 0, -0.05, [0.05, -0.05, 0.78]]] },
    "tarot-card": { work: "Tarot Card", name: "Fortune cookie", does: "video", ask: "Pick a card", color: "#e0a94a",
      closed: [["side-cookie-0", 1.4, 0, -0.24, [0.03, 0.14, 0.7]]],
      open: [["side-cookie-1", 1.36, 0, 0, [0.03, 0.14, 0.92]]] }
  };
  var PLATES = [
    { name: "Breakfast", style: ["#cfe3ef", "#8db8d3", "ring"], food: { "follow-receipt": [0, 0, 0.9] } },
    { name: "Fruit", style: ["#fbe6a6", "#dcb85a", "ring"], food: { "floating-between-realities": [-0.6, 0.1, 0.74], "paradox-of-change": [0.74, -0.3, 0.6] } },
    { name: "Snacks", style: ["#f7d3dc", "#dd9aae", "ring"], food: { "urban-reflections": [-0.76, 0.34, 0.6], "mini-mac": [0.8, 0.36, 0.56], "tarot-card": [0, -0.66, 0.6] } }
  ];

  // Where the side plates stand around the pancake: [x, height on screen], by how many there are.
  var SIZE = 0.84, REACH = 1.55 * SIZE, DEEP = 1.62 * SE * SIZE;
  var WIDE_TABLE = [[[2.9, -0.45]], [[-2.9, -0.45], [2.9, -0.45]], [[-2.9, -0.45], [2.9, -0.45], [0, -1.87]]];
  var TALL_TABLE = [[[0, -1.87]], [[-1.33, -1.68], [1.33, -1.68]], [[-1.33, -1.68], [1.33, -1.68], [0, -3.06]]];

  // On the shared table the side plates are smaller and stand in front, so the pancake stays the biggest thing.
  var FRONT = [[[1.24, -1.16]], [[-1.24, -1.16], [1.24, -1.16]], [[-1.24, -1.16], [1.24, -1.16], [0, -1.78]]], FRONT_SIZE = 0.56;

  // what was done with a work → 0 not served, 1 closed, 2 open
  function level(slug, done) { var d = done[slug]; return !d || !d.open ? 0 : d[FOOD[slug].does] ? 2 : 1; }
  function levels(done) {
    var out = {};
    Object.keys(FOOD).forEach(function (k) { if (FOOD[k].gone) return; var l = level(k, done); if (l) out[k] = l; });
    return out;
  }

  // One food in one state, at (x, y) on a plate and `size` big. pop: 1 = at rest, `lift` = above the plate.
  function shadows(c, im, pieces, x, y, size, P) {
    pieces.forEach(function (p) {
      var sh = p[4];
      if (sh) { c.globalAlpha = 0.5; K.paint(c, { s: "shadow", u: x + (p[2] + sh[0]) * size, v: (y + (p[3] + sh[1]) * size) * SE - 0.03, k: sh[2] * size }, im.shadow, P); }
      else [0.5, 0.1, -0.3, -0.7].forEach(function (t) {         // long and flat: a row of small ones
        c.globalAlpha = 0.3; K.paint(c, { s: "shadow", u: x + (p[2] + 0.05 - t * 0.18) * size, v: (y + (p[3] + t - 0.1) * size) * SE - 0.05 * size, k: 0.36 * size }, im.shadow, P);
      });
    });
    c.globalAlpha = 1;
  }
  function food(c, im, pieces, x, y, size, P, lift, pop) {
    pieces.slice().sort(function (a, b) { return b[3] - a[3]; }).forEach(function (p) {
      c.save();
      c.translate((x + p[2] * size) * P, -((y + p[3] * size) * SE + (lift || 0)) * P);
      if (pop && pop !== 1) c.scale(2 - pop, pop);
      K.paint(c, { s: p[0], u: 0, v: 0, k: p[1] * size }, im[p[0]], P);
      c.restore();
    });
  }

  function ease(p) { return 1 - Math.pow(1 - p, 3); }
  function part(t, from, long) { return Math.min(1, Math.max(0, (t - from) / long)); }

  // The side plates for PancakeKitchen.serve. was: the levels already on the table, so only the news moves.
  // front: in front of a pancake on the shared table, everything already in place.
  // There the plates and the food are drawn apart, because the food lands on plates that are waiting.
  function table(now, was, front) {
    was = front ? now : was || {};
    var plates = PLATES.map(function (pl) {
      return { style: pl.style, food: Object.keys(pl.food).filter(function (k) { return now[k]; }).map(function (k) { return { slug: k, at: pl.food[k] }; }) };
    }).filter(function (pl) { return pl.food.length; });
    if (!plates.length) return null;
    var all = [], ops = [], end = 0, late = 0, spots;
    plates.forEach(function (pl) { all = all.concat(pl.food); });
    // closed foods land one after the other, then the others open one after the other
    all.forEach(function (f) { if (!was[f.slug]) { f.land = 0.35 + late++ * 0.16; end = f.land + 0.5; } });
    end += late ? 0.35 : 0.25; late = 0;
    all.forEach(function (f) { if (now[f.slug] === 2 && was[f.slug] !== 2) f.opens = end + late++ * 0.32; });
    all.forEach(function (f) {
      var it = FOOD[f.slug];
      (now[f.slug] === 2 ? it.open : []).concat(f.opens != null || now[f.slug] === 1 ? it.closed : []).forEach(function (p) { ops.push({ s: p[0] }); });
      f.x = f.at[0]; f.y = f.at[1]; f.size = f.at[2];
    });
    end += late * 0.32 + 0.5;
    if (front) spots = FRONT[plates.length - 1];

    return {
      ops: ops, end: end,
      fit: function (W, H, height) {
        function room(list) {
          var x = 1.62, low = 1.42;
          list.forEach(function (s) { x = Math.max(x, Math.abs(s[0]) + REACH); low = Math.max(low, DEEP - s[1]); });
          return { P: Math.min(W / (2 * x + 0.2), H / (height + low + 0.3), H / 3.3), below: low + 0.1, list: list };
        }
        var a = room(WIDE_TABLE[plates.length - 1]), b = room(TALL_TABLE[plates.length - 1]), best = a.P > b.P ? a : b;
        spots = best.list;
        return best;
      },
      draw: function (c, im, P, t, only) {
        var S = P * (front ? FRONT_SIZE : SIZE);
        plates.forEach(function (pl, i) {
          c.save(); c.translate(spots[i][0] * P, -spots[i][1] * P);
          if (only !== "food") K.plate(c, S, 5, pl.style);
          if (only === "plates") return c.restore();
          pl.food.sort(function (a, b) { return b.y - a.y; });
          var states = pl.food.map(function (f) {
            var fell = f.land == null ? 1 : part(t, f.land, 0.42), o = f.opens == null ? 1 : part(t, f.opens, 0.5);
            var open = now[f.slug] === 2 && o > 0.36, pop = 1;
            // squash, then spring up as the open one
            if (o > 0 && o < 1) pop = open ? 1 + Math.sin((o - 0.36) / 0.64 * Math.PI * 1.5) * 0.14 * (1 - o) * 1.6 : 1 - o / 0.36 * 0.16;
            return { f: f, fell: fell, pop: pop, pieces: open ? FOOD[f.slug].open : FOOD[f.slug].closed };
          });
          states.forEach(function (s) { if (s.fell > 0.5) shadows(c, im, s.pieces, s.f.x, s.f.y, s.f.size, S); });
          states.forEach(function (s) {
            if (!s.fell) return;
            c.globalAlpha = Math.min(1, s.fell * 2.5);
            food(c, im, s.pieces, s.f.x, s.f.y, s.f.size, S, (1 - ease(s.fell)) * 0.7, s.pop);
          });
          c.restore();
        });
      }
    };
  }

  // One food on its own, filling a small canvas: the list on My Pancake and the corner of a work's page.
  function mini(canvas, slug, open) {
    var pieces = open ? FOOD[slug].open : FOOD[slug].closed, run = canvas._run = (canvas._run || 0) + 1;
    return K.load(pieces.map(function (p) { return { s: p[0] }; })).then(function (im) {
      if (run !== canvas._run || !canvas.clientWidth) return;
      var d = Math.min(window.devicePixelRatio || 1, 2), W = canvas.width = canvas.clientWidth * d, H = canvas.height = canvas.clientHeight * d;
      // draw once to find the edges of the food, then again to fit them
      var c = canvas.getContext("2d", { willReadFrequently: true }), Q = Math.min(W, H) / 4, x0 = W, x1 = 0, y0 = H, y1 = 0, x, y;
      c.save(); c.translate(W / 2, H / 2); food(c, im, pieces, 0, 0, 1, Q); c.restore();
      var px = c.getImageData(0, 0, W, H).data;
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      var z = Math.min(W / (x1 - x0 + 2), H / (y1 - y0 + 2));
      c.clearRect(0, 0, W, H); c.save();
      c.translate(W / 2 + (W / 2 - (x0 + x1) / 2) * z, H / 2 + (H / 2 - (y0 + y1) / 2) * z);
      food(c, im, pieces, 0, 0, 1, Q * z); c.restore();
    });
  }

  window.PancakeSides = { FOOD: FOOD, PLATES: PLATES, level: level, levels: levels, table: table, mini: mini };
})();
