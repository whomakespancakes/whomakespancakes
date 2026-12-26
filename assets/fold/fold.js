// Fold and fly: a small web version of FOLDward.
// The folding rules are the original's: the four buttons are the four corners of the paper, and a fold is
// "this corner goes to that corner". Three planes come out of it, and each pops the balloon that wears its shape.
(function () {
  var dialog = document.getElementById("fold");
  if (!dialog) return;
  var base = new URL(".", document.currentScript.src).href;
  var $ = function (s) { return dialog.querySelector(s); };
  var canvas = $("canvas"), say = $(".into-say"), clock = $(".fold-clock"), end = $(".fold-end"), robot = $(".fold-robot"), sound = $(".fold-sound"), points = $(".fold-points"), board = $(".fold-board"), entry = $(".fold-name");
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)").matches;
  var T, gl, scene, camera, world, ready, W = 0, H = 0, frame = 0, last = 0, time = 0, open = false;
  var stations = [], balloons = [], flying = [], bits = [], game = null;

  // ── Paper ──────────────────────────────────────────────────────────────
  // The sheet is 3 by 4. It is a list of flat pieces; a fold cuts the pieces along a line and turns one side over.
  var LAYER = .014;
  var FOLDS = {
    a: { p: [0, 2], to: [-1.5, .5], from: 1, at: 4 },       // corner 1 to 4
    b: { p: [0, 2], to: [1.5, .5], from: 2, at: 3 },        // corner 2 to 3
    c: { p: [0, -2], to: [-1.5, -.5], from: 3, at: 2 },     // corner 3 to 2
    d: { p: [0, -2], to: [1.5, -.5], from: 4, at: 1 },      // corner 4 to 1
    h: { p: [-1.5, 0], to: [1.5, 0], from: 1, at: 3 },      // top half down
    s: { p: [0, 2], to: [0, -2], from: 1, at: 2 }           // left half to right half
  };
  var PLANES = { boat: ["h", "a", "b"], diamond: ["a", "b", "c", "d"], dart: ["a", "b", "s"] };
  function sheet() { return [{ pts: [[-1.5, 2], [-1.5, -2], [1.5, -2], [1.5, 2]], layer: 0, back: false }]; }
  function lineOf(key, done) {
    var f = FOLDS[key], y = done.indexOf("h") >= 0 && (key === "a" || key === "b") ? -2 : 0; // After the half fold, the top edge sits at the middle.
    var p = [f.p[0], f.p[1] + y], q = [f.to[0], f.to[1] + y], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
    // The normal points to the side that moves.
    var n = [-dy / l, dx / l], corner = { 1: [-1.5, 2 + y], 2: [1.5, 2 + y], 3: [-1.5, -2], 4: [1.5, -2] }[f.from];
    if ((corner[0] - p[0]) * n[0] + (corner[1] - p[1]) * n[1] < 0) n = [-n[0], -n[1]];
    return { p: p, q: q, n: n, corner: corner };
  }
  function side(pt, l) { return (pt[0] - l.p[0]) * l.n[0] + (pt[1] - l.p[1]) * l.n[1]; }
  function cut(pts, l, sign) {
    var out = [];
    pts.forEach(function (a, i) {
      var b = pts[(i + 1) % pts.length], sa = side(a, l) * sign, sb = side(b, l) * sign;
      if (sa >= -1e-6) out.push(a);
      if ((sa > 1e-6 && sb < -1e-6) || (sa < -1e-6 && sb > 1e-6)) { var t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    });
    return out.length > 2 ? out : null;
  }
  function split(pieces, l) {
    var still = [], moving = [];
    pieces.forEach(function (f) {
      var s = cut(f.pts, l, -1), m = cut(f.pts, l, 1);
      if (s) still.push({ pts: s, layer: f.layer, back: f.back, crease: f.crease });
      if (m) moving.push({ pts: m, layer: f.layer, back: f.back, crease: f.crease });
    });
    var top = Math.max.apply(null, pieces.map(function (f) { return f.layer; }));
    return { line: l, still: still, moving: moving, top: top };
  }
  function turned(cutUp, corner) {
    return cutUp.still.concat(cutUp.moving.map(function (f) {
      return { pts: f.pts.map(function (p) { var s = side(p, cutUp.line) * 2; return [p[0] - cutUp.line.n[0] * s, p[1] - cutUp.line.n[1] * s]; }), layer: cutUp.top * 2 + 1 - f.layer, back: !f.back, crease: corner };
    }));
  }
  // The finished dart is a shape of its own: folded shut, it opens again as a dart.
  function dart() {
    var nose = [0, 2.1], tail = [0, -1.05], out = [];
    [-1, 1].forEach(function (k) {
      out.push({ pts: [nose, [k * 1.05, -2.05], tail], layer: 0, back: false });
      out.push({ pts: [nose, [k * .67, -.55], [0, .6]], layer: 1, back: true, crease: true });
    });
    out.push({ pts: [nose, tail, [0, -1.25]], keel: true, layer: 0, back: false });
    return out;
  }

  // Writes the pieces into a mesh. bend lifts both wings around the middle line.
  var FRONT = [.985, .98, .96], BACK = [.78, .9, .22];
  function drawPaper(mesh, pieces, cutUp, angle, bend) {
    var pos = [], col = [], lines = [], ca = Math.cos(angle || 0), sa = Math.sin(angle || 0), cb = Math.cos(bend || 0), sb = Math.sin(bend || 0);
    function lay(f, moves) {
      var v = f.pts.map(function (p, i) {
        var x = p[0], y = p[1], z = f.layer * LAYER;
        if (f.keel) { if (i === 2) z = -.55; }
        if (moves) {
          var s = side(p, cutUp.line), k = s * ca - z * sa;
          x += cutUp.line.n[0] * (k - s); y += cutUp.line.n[1] * (k - s);
          z = s * sa + z * ca + (angle / Math.PI) * (cutUp.top * 2 + 1) * LAYER;
        }
        if (bend) { var ax = Math.abs(x), g = x < 0 ? -1 : 1; x = g * (ax * cb - z * sb); z = ax * sb + z * cb; }
        return [x, y, z];
      });
      var a = v[0], b = v[1], c = v[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
      if (nz < 0) l = -l;
      var light = Math.min(1, .76 + .3 * Math.max(0, (nx * -.42 + ny * .38 + nz * .82) / l)) - (f.back && !f.crease ? .07 : 0);
      var turn = 0; f.pts.forEach(function (p, i) { var q = f.pts[(i + 1) % f.pts.length]; turn += p[0] * q[1] - q[0] * p[1]; });
      // Seen from the front, a piece winds anticlockwise when it is drawn that way; turned pieces show the paper's back.
      var fwd = turn > 0, front = f.back ? BACK : FRONT, rear = f.back ? FRONT : BACK;
      for (var i = 1; i < v.length - 1; i++) {
        var tri = fwd ? [v[0], v[i], v[i + 1]] : [v[0], v[i + 1], v[i]];
        [[tri[0], tri[1], tri[2], front], [tri[0], tri[2], tri[1], rear]].forEach(function (t) {
          for (var j = 0; j < 3; j++) { pos.push(t[j][0], t[j][1], t[j][2]); col.push(t[3][0] * light, t[3][1] * light, t[3][2] * light); }
        });
      }
      v.forEach(function (p, i) { var q = v[(i + 1) % v.length]; lines.push(p[0], p[1], p[2] + .004, q[0], q[1], q[2] + .004); });
    }
    pieces.forEach(function (f) { lay(f, false); });
    if (cutUp) cutUp.moving.forEach(function (f) { lay(f, true); });
    var g = mesh.geometry; g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeBoundingSphere();
    var e = mesh.children[0].geometry; e.setAttribute("position", new T.Float32BufferAttribute(lines, 3)); e.computeBoundingSphere();
  }
  function paperMesh() {
    var m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    m.add(new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x1d4353, transparent: true, opacity: .55 })));
    return m;
  }

  // ── What can be folded next ──
  function kindOf(done) {
    for (var k in PLANES) if (PLANES[k].length === done.length && PLANES[k].every(function (f) { return done.indexOf(f) >= 0; })) return k;
    return null;
  }
  function possible(done) {
    if (kindOf(done)) return [];
    if (!done.length) return ["h", "a", "b", "c", "d"];
    if (done.indexOf("h") >= 0) return ["a", "b"].filter(function (f) { return done.indexOf(f) < 0; });
    var next = ["a", "b", "c", "d"].filter(function (f) { return done.indexOf(f) < 0; });
    if (done.length === 2 && done.indexOf("a") >= 0 && done.indexOf("b") >= 0) next.push("s");
    return next;
  }
  function foldFor(i, j, done) {
    var can = possible(done), key = null;
    if (i + j === 5) key = { 1: "a", 2: "b", 3: "c", 4: "d" }[i];
    else if (Math.abs(i - j) === 2) key = "h";
    else key = "s";
    return can.indexOf(key) >= 0 ? key : null;
  }

  // ── A folding place: one sheet, four corners, one launch button ──────────
  function Station(n, count) {
    var st = this, el = document.createElement("div"), names = count > 1 && !touch ? [["Q", "W", "A", "S", "Space"], ["I", "O", "K", "L", "Enter"]][n] : ["1", "2", "3", "4", "5"];
    el.className = "fold-place"; el.innerHTML = '<svg aria-hidden="true"><path class="line"/><path class="arc"/><path class="tip"/></svg>';
    st.el = el; st.n = n; st.count = count; st.corners = [];
    [1, 2, 3, 4].forEach(function (i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "fold-key"; b.innerHTML = "<span>" + names[i - 1] + "</span>";
      b.setAttribute("aria-label", ["Top left", "Top right", "Bottom left", "Bottom right"][i - 1] + " corner");
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); if (b.releasePointerCapture && b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId); st.down = i; st.press(i); });
      b.addEventListener("click", function (e) { if (!e.detail) st.press(i); });
      st.corners[i] = b; el.appendChild(b);
    });
    el.addEventListener("pointerup", function (e) { // A corner can also be dragged onto another one.
      var from = st.down; st.down = 0; if (!from || st.held !== from) return;
      var hit = document.elementFromPoint(e.clientX, e.clientY); hit = hit && hit.closest(".fold-key");
      var to = st.corners.indexOf(hit); if (to > 0 && to !== from) st.press(to);
    });
    st.go = document.createElement("button"); st.go.type = "button"; st.go.className = "fold-go"; st.go.innerHTML = "<kbd>" + names[4] + "</kbd>Launch"; st.go.setAttribute("aria-label", "Launch");
    st.go.addEventListener("click", function () { st.launch(); st.go.blur(); }); el.appendChild(st.go);
    st.mesh = paperMesh(); camera.add(st.mesh); st.ball = new T.Mesh(ballShape(), new T.MeshLambertMaterial({ color: 0xf4f2ea, flatShading: true })); st.ball.visible = false; camera.add(st.ball);
    $(".fold-places").appendChild(el); st.fresh();
  }
  function ballShape() { return rough(new T.IcosahedronGeometry(.95, 1), .3, 5); }
  Station.prototype = {
    fresh: function () { this.pieces = sheet(); this.done = []; this.kind = null; this.held = 0; this.lift = 0; this.fold = null; this.bend = 0; this.shift = 0; this.phase = "in"; this.t = 0; this.idle = 0; this.dirty = true; this.show(); },
    place: function () {
      var wide = H >= 520, two = this.count > 1, room = two ? W / 2 : W, gone = wide ? 104 : 26;
      this.PH = Math.min(H * (wide ? .335 : .52), (room - (wide ? 170 : 330)) * 4 / 3, 380); this.PW = this.PH * .75;
      this.x = two ? W * (this.n ? .73 : .27) : W / 2; this.y = H - gone - this.PH / 2 - (wide ? Math.max(0, H * .015) : 0);
      this.el.style.left = this.x + "px"; this.el.style.top = this.y + "px";
      var k = this.PW / 2 + 12, v = this.PH / 2 - 14, svg = this.el.firstChild;
      [[-k, -v], [k, -v], [-k, v], [k, v]].forEach(function (p, i) { this.corners[i + 1].style.transform = "translate(-50%,-50%) translate(" + (p[0] + (p[0] < 0 ? -30 : 30)) + "px," + p[1] + "px)"; }, this);
      this.go.style.transform = wide ? "translate(-50%,0) translate(0," + (this.PH / 2 + 24) + "px)" : "translate(0,-50%) translate(" + (this.PW / 2 + 92) + "px,0)";
      svg.setAttribute("viewBox", [-W, -H, W * 2, H * 2].join(" ")); svg.style.width = W * 2 + "px"; svg.style.height = H * 2 + "px";
      this.unit = this.PH / 4 * perPixel(6); this.dirty = true; this.show();
    },
    press: function (i) {
      if (!game || game.over) return; this.idle = 0; wake();
      if (this.phase === "in") { this.phase = "ready"; this.t = 1; }
      if (this.phase !== "ready") return;
      if (this.fold) this.settle();
      if (this.kind) { this.nudge(this.go); return; }
      if (!this.held) { this.held = i; tone("touch"); this.peel(i); this.show(); return; }
      if (this.held === i) { this.held = 0; this.fold = null; this.dirty = true; this.show(); return; }
      var key = foldFor(this.held, i, this.done), was = this.held; this.held = 0;
      if (!key) { this.crumple(); return; }
      if (!this.fold || this.fold.key !== key) this.fold = { key: key, cut: split(this.pieces, lineOf(key, this.done)), angle: 0 };
      this.fold.going = true; this.fold.from = was; tone("fold"); this.show();
    },
    // The held corner lifts a little, so the paper answers the first press too.
    peel: function (i) {
      var can = possible(this.done), own = { 1: "a", 2: "b", 3: "c", 4: "d" }[i], key = can.indexOf(own) >= 0 ? own : null;
      this.fold = key ? { key: key, cut: split(this.pieces, lineOf(key, this.done)), angle: 0, peel: true } : null;
    },
    settle: function () {
      var f = this.fold; this.fold = null; this.dirty = true;
      if (!f.going) return;
      if (f.key === "s") { this.pieces = dart(); this.bend = .16; } else this.pieces = turned(f.cut, f.key !== "h");
      this.done.push(f.key); this.kind = kindOf(this.done); if (this.kind) tone("done"); this.show();
    },
    crumple: function () { this.fold = null; this.held = 0; this.phase = "crumple"; this.t = 0; this.ball.rotation.set(0, 0, 0); tone("crumple"); this.show(); if (game) game.waste++; },
    launch: function () {
      if (!game || game.over || this.phase === "crumple" || this.phase === "gone") return; this.idle = 0; wake();
      if (this.fold && this.fold.going) this.settle();
      if (!this.kind) { if (this.done.length) this.crumple(); else this.nudge(this.corners[1]); return; }
      dialog.dispatchEvent(new CustomEvent("work-played", { bubbles: true }));   // for the visitor's pancake
      fly(this); this.phase = "gone"; this.t = 0; this.mesh.visible = false; this.show();
    },
    nudge: function (b) { b.classList.remove("nudge"); void b.offsetWidth; b.classList.add("nudge"); },
    // The next fold worth showing: toward a plane that some balloon is asking for.
    hint: function () {
      if (this.phase !== "ready" || this.kind || (this.fold && this.fold.going)) return null;
      var done = this.done, asks = wanted(); if (game.guided && !asks.length) return null;
      var can = possible(done), pick = null;
      asks.concat(["diamond", "boat", "dart"]).some(function (k) {
        if (!done.every(function (f) { return PLANES[k].indexOf(f) >= 0; })) return false;
        var next = PLANES[k].filter(function (f) { return done.indexOf(f) < 0; })[0];
        if (can.indexOf(next) < 0) return false; pick = next; return true;
      });
      return pick;
    },
    show: function () {
      var guide = game && !game.over && (game.guided || this.idle > 3.5) ? this.hint() : null, f = guide && FOLDS[guide], held = this.held, el = this.el;
      if (held && f && f.from !== held) f = guide = null;
      this.corners.forEach(function (b, i) { b.classList.toggle("held", held === i); b.classList.toggle("ask", !!f && (held ? f.at === i : f.from === i)); });
      this.go.classList.toggle("set", !!this.kind && this.phase === "ready");
      el.classList.toggle("away", this.phase === "crumple");
      el.classList.toggle("guide", !!guide);
      if (!guide || !this.PH) return;
      var s = this.PH / 4, l = lineOf(guide, this.done), up = this.shiftTo(), px = function (p) { return [(p[0] * s).toFixed(1), (-(p[1] + up) * s).toFixed(1)]; };
      var d = side(l.corner, l) * 2, inset = .16, a = [l.corner[0] * (1 - inset * .6), l.corner[1] - Math.sign(l.corner[1] || 1) * inset], b = [l.corner[0] - l.n[0] * d, l.corner[1] - l.n[1] * d];
      if (guide === "h") { a = [0, 1.75]; b = [0, -1.6]; } if (guide === "s") { a = [-1.3, -.55]; b = [1.3, -.55]; }
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, vx = b[0] - a[0], vy = b[1] - a[1], w = { a: 1, b: -1, c: -1, d: 1, h: -1, s: 1 }[guide] * .3, m = [mx - vy * w, my + vx * w];
      var A = px(a), B = px(b), M = px(m), tx = B[0] - M[0], ty = B[1] - M[1], tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
      var svg = el.firstChild.children;
      svg[0].setAttribute("d", "M" + px(l.p) + "L" + px(l.q));
      svg[1].setAttribute("d", "M" + A + "Q" + M + " " + B);
      svg[2].setAttribute("d", "M" + [B[0] - tx * 13 - ty * 7, B[1] - ty * 13 + tx * 7] + "L" + B + "L" + [B[0] - tx * 13 + ty * 7, B[1] - ty * 13 - tx * 7]);
    },
    shiftTo: function () { return this.done.indexOf("h") >= 0 ? .6 : 0; },
    tick: function (dt) {
      this.t += dt; var was = this.idle; this.idle += dt; if (was <= 3.5 && this.idle > 3.5) this.show();
      var m = this.mesh, u = this.unit, y = 0, s = 1;
      if (this.phase === "in") { y = -Math.pow(1 - Math.min(1, this.t / .32), 3) * 3.4; if (this.t > .32) { this.phase = "ready"; this.show(); } }
      if (this.phase === "gone" && this.t > .22) { this.fresh(); }
      if (this.fold) {
        var f = this.fold;
        if (f.going) { f.angle += dt * (calm ? 40 : Math.PI / .24); var stop = f.key === "s" ? Math.PI * .47 : Math.PI; if (f.angle >= stop) this.settle(); }
        else { var lift = .62; f.angle += (lift - f.angle) * Math.min(1, dt * 16); }
        this.dirty = true;
      }
      var sh = this.shiftTo(); if (Math.abs(sh - this.shift) > .002) this.shift += (sh - this.shift) * Math.min(1, dt * 14);
      if (this.dirty) {
        var g = this.fold;
        // For the last fold of the dart both halves close at once, like a book.
        if (g && g.key === "s") drawPaper(m, this.pieces, null, 0, g.angle); else if (g) drawPaper(m, g.cut.still, g.cut, g.angle, 0); else drawPaper(m, this.pieces, null, 0, this.bend);
        this.dirty = false;
      }
      if (this.phase === "crumple") {
        var k = this.t / .5, b = this.ball; m.visible = k < .22; s = Math.max(.35, 1 - k * 3); b.visible = k >= .18;
        var drop = Math.max(0, k - .4); b.position.copy(m.position); b.position.y -= drop * drop * u * 26; b.position.z += .3; b.scale.setScalar(u * Math.max(.75, 1.25 - k)); b.rotation.set(k * 3, k * 2, k * 4);
        if (k >= 1.15) { b.visible = false; this.fresh(); }
      } else m.visible = this.phase !== "gone" && !(game && game.over);
      var pp = perPixel(6); m.position.set((this.x - W / 2) * pp, (H / 2 - this.y) * pp + (y + this.shift) * u, -6); m.scale.setScalar(u * s);
    },
    remove: function () { camera.remove(this.mesh, this.ball); this.el.remove(); }
  };

  // ── The world ──────────────────────────────────────────────────────────
  function perPixel(depth) { return 2 * depth * Math.tan(camera.fov * Math.PI / 360) / H; }
  function seeded(n) { return function () { n = (n * 16807) % 2147483647; return n / 2147483647; }; }
  // Pushes the corners of a shape about, the same way for corners that touch.
  function rough(g, amount, seed) {
    var p = g.attributes.position, seen = {}, r = seeded(seed * 7919 + 1);
    for (var i = 0; i < p.count; i++) {
      var key = [p.getX(i), p.getY(i), p.getZ(i)].map(function (v) { return Math.round(v * 1000) + 0; }).join();
      var k = seen[key] || (seen[key] = [1 + (r() - .5) * amount, 1 + (r() - .5) * amount, 1 + (r() - .5) * amount]);
      p.setXYZ(i, p.getX(i) * k[0], p.getY(i) * k[1], p.getZ(i) * k[2]);
    }
    g.computeVertexNormals(); return g;
  }
  var ISLANDS = [[-62, -118, 15, 11], [-36, -96, 9, 6.5], [-74, -140, 13, 5], [20, -104, 20, 19], [5, -122, 15, 7], [40, -118, 15, 6], [70, -112, 13, 9.5], [104, -138, 16, 5], [-108, -128, 14, 7]];
  var clouds = [];
  function build() {
    gl = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" });
    gl.outputColorSpace = T.LinearSRGBColorSpace; // Colours are written as they should look.
    scene = new T.Scene(); camera = new T.PerspectiveCamera(45, 1, .1, 600); camera.position.set(0, 5, 0); camera.rotation.x = .05; scene.add(camera);
    world = new T.Group(); scene.add(world);
    var sun = new T.DirectionalLight(0xfff2dc, 2.3); sun.position.set(-3, 5, 4); scene.add(sun, new T.HemisphereLight(0xdcefff, 0x9a8a78, 1.75));
    // Sky: blue down to a soft green at the horizon.
    var sky = new T.SphereGeometry(480, 24, 48), p = sky.attributes.position, c = [], stops = [[-1, 0x8ccdb0], [.0, 0x8fcdb0], [.09, 0x69b3bd], [.24, 0x3b8dbb], [.5, 0x1f6ba8], [1, 0x175b97]], x = new T.Color(), z = new T.Color();
    for (var i = 0; i < p.count; i++) {
      var h = p.getY(i) / 480, s = 0; while (s < stops.length - 2 && h > stops[s + 1][0]) s++;
      x.setHex(stops[s][1]).lerp(z.setHex(stops[s + 1][1]), Math.max(0, Math.min(1, (h - stops[s][0]) / (stops[s + 1][0] - stops[s][0])))); c.push(x.r, x.g, x.b);
    }
    sky.setAttribute("color", new T.Float32BufferAttribute(c, 3)); world.add(new T.Mesh(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, depthWrite: false })));
    ISLANDS.forEach(function (o, n) {
      var peak = rough(new T.ConeGeometry(o[2], o[3], 9, 4), .34, n + 3), m = new T.Mesh(peak, new T.MeshLambertMaterial({ color: n % 2 ? 0xc67a2c : 0xd18a38, flatShading: true }));
      m.position.set(o[0], o[3] / 2 - .5, o[1]); m.rotation.y = n; world.add(m);
    });
    [[-52, 34, -105, 8], [-30, 46, -125, 5], [27, 56, -125, 5], [50, 47, -118, 10], [66, 30, -130, 5], [92, 40, -120, 7], [-88, 44, -120, 9]].forEach(function (o, n) {
      var g = new T.Group(), r = seeded(n + 11), mat = new T.MeshLambertMaterial({ color: 0xf1f4f4, emissive: 0x3c4a52, flatShading: true });
      for (var i = 0; i < 4; i++) { var b = new T.Mesh(rough(new T.IcosahedronGeometry(1, 1), .3, n * 5 + i + 1), mat), w = .55 + r() * .5; b.position.set((i - 1.5) * .95, (r() - .3) * .35, r() * .4); b.scale.set(w * 1.25, w * .8, w); g.add(b); }
      g.position.set(o[0], o[1], o[2]); g.scale.setScalar(o[3] * .8); world.add(g); clouds.push(g);
    });
    var sea = new T.PlaneGeometry(1000, 420); sea.rotateX(-Math.PI / 2); sea.translate(0, 0, -200);
    world.add(world.sea = new T.Mesh(sea, new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, isle: { value: ISLANDS.map(function (o) { return new T.Vector3(o[0], o[1], o[2]); }) } },
      vertexShader: "varying vec2 w; void main(){ w = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "precision highp float; varying vec2 w; uniform float t; uniform vec3 isle[" + ISLANDS.length + "];" +
        "float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }" +
        "float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }" +
        "void main(){ float d = -w.y, far = clamp(d / 170., 0., 1.);" +
        "vec3 c = mix(vec3(.13, .5, .62), vec3(.2, .52, .66), pow(far, .7));" +
        "float a = n(vec2(w.x * .16, w.y * .75 + t * .5)), b = n(vec2(w.x * .4 + 7., w.y * 1.9 - t * .7)), s = a * .65 + b * .35, soft = 1. - smoothstep(60., 190., d);" +
        "c = mix(c, vec3(.07, .4, .56), smoothstep(.5, .72, s) * .55 * soft); c = mix(c, vec3(.45, .74, .83), smoothstep(.64, .8, 1. - s) * .5 * soft);" +
        "float foam = 0.; for (int i = 0; i < " + ISLANDS.length + "; i++) { vec2 q = w - isle[i].xy; float r = length(q * vec2(1., .8)) / isle[i].z; foam = max(foam, step(r + n(q * vec2(.22, .8) + t * .12) * .42, 1.36)); }" +
        "float wash = n(vec2(w.x * .2, d * .42 - sin(t * .35) * .35)) * .7 + n(vec2(w.x * .55 + 3., d * 1.1)) * .3; foam = max(foam, step(mix(.5, .84, smoothstep(17., 40., d)), wash) * (1. - step(40., d)));" +
        "c = mix(c, vec3(.88, .93, .95), foam * .9); float shore = 15.6 + n(vec2(w.x * .12, 1.)) * 1.6 + sin(t * .35) * .3;" +
        "gl_FragColor = vec4(mix(mix(vec3(.8, .66, .43), vec3(.66, .55, .4), smoothstep(shore - .5, shore, d)), c, step(shore, d)), 1.); }"
    })));
    trailMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5 });
  }
  var trailMat;
  function size() {
    var r = canvas.getBoundingClientRect(); W = dialog.clientWidth; H = dialog.clientHeight; if (!gl || !W) return;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    stations.forEach(function (s) { s.place(); }); balloons.forEach(function (b) { b.place(); });
    robot.hidden = !(stations.length === 1 && W >= 1000 && H >= 560);
  }

  // ── Balloons ───────────────────────────────────────────────────────────
  // The marks are the plane drawings from the original game.
  var ART = {
    boat: [[[-441, -226], [-26, 439], [-26, -226]], [[441, -226], [3, 441], [3, -226]], [[-453, -255], [-26, -255], [-26, -441], [-453, -441]], [[453, -255], [3, -255], [3, -441], [453, -441]]],
    diamond: [[[-440, 143], [-11, 571], [-11, 143]], [[440, 143], [11, 571], [11, 143]], [[-456, 121], [456, 121], [456, -120], [-456, -120]], [[-440, -143], [-11, -571], [-11, -143]], [[440, -143], [11, -571], [11, -143]]],
    dart: [[[-16, 611], [-16, -314], [-312, -610]], [[16, 611], [16, -314], [312, -610]]]
  };
  // As in the original: sky blue for one plane, a pink one that takes the same plane twice, a purple airship for two planes, gold for the secret one.
  var SKIN = { one: "#6fb0e6", twice: "#e8387f", pair: "#a77bd6", what: "#c79a12" }, LETTER = { boat: "A", diamond: "B", dart: "C" }, skins = {};
  function skin(b) {
    var look = b.look, key = look + b.sides.join(), wide = look === "pair"; if (skins[key]) return skins[key];
    var c = document.createElement("canvas"), x = c.getContext("2d"); c.width = wide ? 1024 : 512; c.height = 512; x.fillStyle = SKIN[look]; x.fillRect(0, 0, c.width, 512); x.textAlign = "center"; x.textBaseline = "middle";
    function mark(k, cx, cy, s) {
      x.fillStyle = "#fff"; ART[k].forEach(function (p) { x.beginPath(); p.forEach(function (q) { x.lineTo(cx + q[0] * s, cy - q[1] * s); }); x.fill(); });
      x.font = "800 " + Math.round(s * 480) + "px 'Inter Tight', sans-serif"; x.fillStyle = look === "one" ? "#2f6fd0" : "#7a4fc4"; x.lineWidth = s * 60; x.strokeStyle = "#fff"; x.lineJoin = "round"; var y = cy + (k === "boat" ? .02 : k === "dart" ? .12 : 0) * 1000 * s; x.strokeText(LETTER[k], cx, y); x.fillText(LETTER[k], cx, y);
    }
    if (look === "what") { x.fillStyle = "#fff"; x.font = "800 290px 'Inter Tight', sans-serif"; x.fillText("?", 256, 262); }
    else if (wide) { x.fillStyle = "#fff"; x.fillRect(504, 130, 16, 252); b.sides.forEach(function (k, i) { if (k) mark(k, i ? 690 : 334, 256, .25); }); }
    else if (look === "twice") { mark(b.kinds[0], 256, 215, .25); x.fillStyle = "#fff"; x.font = "800 84px 'Inter Tight', sans-serif"; x.fillText("X" + b.kinds.length, 256, 408); }
    else mark(b.kinds[0], 256, 250, .28);
    var t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return skins[key] = t;
  }
  var bags = {};
  function bagShape(wide) { // Cut in flat faces and marked straight from the front. One narrows to a neck, the airship is long.
    if (bags[wide]) return bags[wide];
    var g = new T.IcosahedronGeometry(1, wide ? 2 : 1), p = g.attributes.position, uv = [];
    for (var i = 0; i < p.count; i++) {
      var y = p.getY(i), k = !wide && y < 0 ? 1 + y * .34 : 1;
      p.setXYZ(i, p.getX(i) * (wide ? 1.75 : k), y * (wide ? .95 : y < 0 ? 1.4 : 1.05), p.getZ(i) * k); uv.push(p.getX(i) / (wide ? 3.5 : 2) + .5, p.getY(i) / (wide ? 1.75 : 2) + .5);
    }
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return bags[wide] = g;
  }
  var wood, steel, rope;
  function basket(wide) {
    wood = wood || new T.MeshLambertMaterial({ color: 0xb5562a, emissive: 0x2a1208, flatShading: true }); steel = steel || new T.MeshLambertMaterial({ color: 0x8b9299, flatShading: true }); rope = rope || new T.LineBasicMaterial({ color: 0xd9b98a });
    var g = new T.Group(), y = wide ? -1.28 : -1.82, box = new T.Mesh(new T.BoxGeometry(.52, .3, .4), wood), axle = new T.Mesh(new T.BoxGeometry(.16, .06, .06), steel), blade = new T.Mesh(new T.BoxGeometry(.04, .34, .08), steel), l = new T.LineSegments(new T.BufferGeometry(), rope), top = wide ? -.8 : -1.2;
    box.position.y = y; axle.position.set(-.33, y, 0); blade.position.set(-.41, y, 0); g.blade = blade;
    l.geometry.setAttribute("position", new T.Float32BufferAttribute([-.2, top, .1, -.22, y + .15, .1, .2, top, .1, .22, y + .15, .1], 3)); g.add(box, axle, blade, l); return g;
  }
  function Balloon(o, i, n) {
    this.o = o; this.i = i; this.n = n; this.kinds = o.kinds.slice(); this.asks = o.kinds.slice(); this.secret = !!o.secret; this.t = -i * .16; this.seed = i * 2.4 + 1; this.squash = 0; this.up = 0;
    this.look = o.secret ? "what" : o.kinds.length < 2 ? "one" : o.kinds[0] === o.kinds[1] ? "twice" : "pair"; this.sides = o.kinds.slice(); this.wide = this.look === "pair";
    var g = this.group = new T.Group(); this.body = new T.Mesh(bagShape(this.wide), new T.MeshLambertMaterial({ emissive: 0x4a4a4a, flatShading: true })); this.paint();
    this.basket = basket(this.wide); g.add(this.body, this.basket); world.add(g); this.place();
  }
  Balloon.prototype = {
    paint: function () { var m = this.body.material; m.map = m.emissiveMap = skin(this); },
    // One plane has arrived: true while the balloon still wants another.
    hit: function (kind) {
      this.kinds.splice(this.kinds.indexOf(kind), 1); this.sides[this.sides.indexOf(kind)] = ""; if (!this.kinds.length) return false;
      this.paint(); this.place(); this.squash = 1; return true;
    },
    place: function () {
      var n = this.n, r = Math.min(W * .088, H * .076, 78), top = H < 520 ? 40 : 84, low = H * (H < 520 ? .41 : .47), free = Math.min(W, 1500), rows = Math.min(3, Math.ceil(n * r * 2.9 / free)), per = Math.ceil(n / rows), row = Math.floor(this.i / per), count = Math.min(per, n - row * per), col = this.i - row * per;
      if (rows > 1) r = Math.min(r, (low - top) / rows / 2.9);
      this.r = r * (this.look === "twice" && this.kinds.length > 1 ? 1.4 : this.wide ? 1.08 : 1);
      this.px = W / 2 + (col - (count - 1) / 2) * Math.min(free / count, r * 5.2); this.py = rows > 1 ? top + r * 1.2 + row * ((low - top - r * 2.4) / Math.max(1, rows - 1)) : top + (low - top) * (.42 + (this.i % 2 ? .2 : -.04));
      this.depth = 24 + (this.i * 7 % 5);
    },
    tick: function (dt) {
      this.t += dt; if (this.gone) this.up += dt * dt * 260 + dt * 40;
      var k = Math.max(0, Math.min(1, this.t / .9)), rise = Math.pow(1 - k, 3) * H * .9, sway = game && game.sway && !calm ? game.sway : 0, pp = perPixel(this.depth), r = this.r * pp;
      var x = this.px + Math.sin(this.t * .7 + this.seed) * (5 + sway * Math.min(26, W * .03)), y = this.py + rise + Math.sin(this.t * 1.1 + this.seed) * 6 - this.up * 3;
      this.squash *= Math.exp(-dt * 6); var q = this.squash * Math.sin(this.t * 26);
      this.group.position.set((x - W / 2) * pp, (H / 2 - y) * pp, -this.depth).applyMatrix4(camera.matrixWorld);
      this.group.scale.set(r * (1 + q * .25), r * (1 - q * .25), r); this.group.lookAt(camera.position); this.group.rotateZ(Math.sin(this.t * .9 + this.seed) * .05);
      if (!calm) this.basket.blade.rotation.x += dt * 9; this.group.visible = k > 0;
    },
    remove: function () { world.remove(this.group); this.body.material.dispose(); }
  };
  function wanted() { return balloons.reduce(function (a, b) { return b.gone || b.secret ? a : a.concat(b.asks); }, []); }
  function targetFor(kind) {
    var live = balloons.filter(function (b) { return !b.gone && b.t > 0 && b.asks.length; });
    return live.filter(function (b) { return !b.secret && b.asks.indexOf(kind) >= 0; })[0] || live.filter(function (b) { return b.secret && !b.tried; })[0] || null;
  }

  // ── Flight ─────────────────────────────────────────────────────────────
  var V, up = null;
  function fly(st) {
    var m = paperMesh(), start = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), goal = targetFor(st.kind), hit = !!goal && goal.asks.indexOf(st.kind) >= 0;
    drawPaper(m, st.pieces, null, 0, st.kind === "dart" ? .2 : .26);
    st.mesh.updateWorldMatrix(true, false); st.mesh.matrixWorld.decompose(start, q, s); m.position.copy(start); m.quaternion.copy(q); m.scale.copy(s); world.add(m);
    if (goal) { if (hit) goal.asks.splice(goal.asks.indexOf(st.kind), 1); else goal.tried = true; }
    var trail = new T.Line(new T.BufferGeometry(), trailMat); trail.frustumCulled = false; world.add(trail);
    flying.push({ m: m, trail: trail, past: [], from: start, q: q, goal: goal, hit: hit, t: 0, bank: (Math.random() < .5 ? -1 : 1), kind: st.kind, miss: new T.Vector3((Math.random() - .5) * 30, 16, -90) });
    if (game) game.planes++; tone("launch");
  }
  function path(f, t, out) {
    var g = f.goal && !f.passed ? f.goal.group.position : f.miss, a = f.from, k = 1 - t;
    var bx = a.x + (g.x - a.x) * .15 + f.bank * 1.8, by = Math.max(a.y, g.y * .35) - .4, bz = a.z + (g.z - a.z) * .35, cx = a.x + (g.x - a.x) * .75 + f.bank * 1.2, cy = g.y - 1.2, cz = a.z + (g.z - a.z) * .75;
    return out.set(k * k * k * a.x + 3 * k * k * t * bx + 3 * k * t * t * cx + t * t * t * g.x, k * k * k * a.y + 3 * k * k * t * by + 3 * k * t * t * cy + t * t * t * g.y, k * k * k * a.z + 3 * k * k * t * bz + 3 * k * t * t * cz + t * t * t * g.z);
  }
  function tickPlane(f, dt) {
    var v = V, m = f.m; f.t += dt;
    if (f.fall) { f.v.y -= 16 * dt; m.position.addScaledVector(f.v, dt); m.rotateX(dt * 7); m.rotateY(dt * 5); if (m.position.y < 0) { burst(m.position, "#e6f2f5", 5, 1.2); f.dead = true; } }
    else if (f.passed) { m.position.addScaledVector(f.v, dt); f.v.y += dt * 3; if (f.t > f.passed + 1.1) f.dead = true; m.scale.multiplyScalar(Math.exp(-dt * 1.6)); }
    else {
      var len = f.goal ? 1.05 : 1.9, k = Math.min(1, f.t / len), e = k * (.45 + .55 * k); path(f, e, v[0]); path(f, Math.min(1, e + .02), v[1]);
      var dir = v[2].copy(v[1]).sub(v[0]); if (dir.lengthSq() < 1e-8) dir.set(0, 0, -1); dir.normalize(); m.position.copy(v[0]);
      // The top of the plane leans to the viewer, so its shape can be read all the way.
      var lean = v[3].set(Math.sin(f.t * 5) * .25 * f.bank, .75, .85), right = v[4].copy(dir).cross(lean).normalize(), top = v[5].copy(right).cross(dir);
      f.mat.makeBasis(right, dir, top); f.goQ.setFromRotationMatrix(f.mat); var b = Math.min(1, f.t / .3); m.quaternion.copy(f.q).slerp(f.goQ, b * b * (3 - 2 * b));
      f.dir.copy(dir);
      if (k >= 1) { if (!f.goal) f.dead = true; else arrive(f); }
    }
    f.past.push(m.position.x, m.position.y, m.position.z); if (f.past.length > 66) f.past.splice(0, 3);
    f.trail.geometry.setAttribute("position", new T.Float32BufferAttribute(f.past, 3));
  }
  function arrive(f) {
    var b = f.goal; f.passed = f.t; f.v = f.dir.clone().multiplyScalar(26);
    if (!f.hit) { // The secret balloon wanted another plane.
      b.squash = 1; b.tried = false; f.fall = true; f.v.set(f.bank * 3, 5, 5); tone("bounce"); return;
    }
    award(b.secret ? 500 : 100, b.group.position, true); var more = b.hit(f.kind);
    burst(b.group.position, SKIN[b.look], more ? 9 : 18, b.r * perPixel(b.depth)); tone("pop"); cheer(); if (more) return;
    b.remove(); balloons.splice(balloons.indexOf(b), 1); if (game) { game.popped++; check(); }
  }
  // 100 for each plane that lands, 500 for the secret balloon, as in the original. Landing the next one within COMBO seconds
  // is worth more each time: x1.5, x2, x2.5. A cleared stage adds 10 for every second left. Learning the folds gives none.
  var COMBO = 9;
  function award(n, at, landed) {
    if (!game.limit || game.over) return; if (landed) { game.times = game.combo > 0 ? Math.min(2.5, game.times + .5) : 1; game.combo = COMBO; n *= game.times; }
    game.score += n; showScore(); if (!at) return;
    var v = V[0].copy(at).project(camera), p = document.createElement("span"); p.className = "fold-plus"; p.textContent = "+" + n; p.style.left = (v.x + 1) / 2 * W + "px"; p.style.top = (1 - v.y) / 2 * H + "px";
    p.addEventListener("animationend", function () { p.remove(); }); points.parentNode.appendChild(p);
  }
  function showScore() { points.firstElementChild.textContent = game.score.toLocaleString("en"); var x = points.lastElementChild; x.hidden = !(game.combo > 0); x.firstChild.nodeValue = "x" + (Math.min(2.5, game.times + .5)); points.hidden = !game.limit || !!game.over; }
  function cheer() { robot.classList.remove("hop"); void robot.offsetWidth; robot.classList.add("hop"); }
  var bitShape;
  function burst(at, color, n, r) {
    if (!bitShape) { bitShape = new T.BufferGeometry(); bitShape.setAttribute("position", new T.Float32BufferAttribute([-.5, -.4, 0, .5, -.3, 0, 0, .6, 0], 3)); }
    var mat = new T.MeshBasicMaterial({ color: color, side: T.DoubleSide, transparent: true });
    for (var i = 0; i < n; i++) {
      var m = new T.Mesh(bitShape, mat), a = Math.random() * 6.283, z = Math.random() * 2 - 1, w = Math.sqrt(1 - z * z); m.position.copy(at); m.scale.setScalar(r * (.22 + Math.random() * .34));
      m.position.x += Math.cos(a) * w * r * .7; m.position.y += Math.sin(a) * w * r * .7;
      world.add(m); bits.push({ m: m, vx: Math.cos(a) * w * r * 5.5, vy: Math.sin(a) * w * r * 5.5 + r * 1.5, vz: z * r * 3, s: (Math.random() - .5) * 14, t: 0, g: r * 9 });
    }
  }

  // ── The round ──────────────────────────────────────────────────────────
  function b1(k) { return { kinds: [k] }; }
  // First each plane once with the folds shown, then two short stages against the clock.
  function stages(two) {
    return two ? [
      { guided: true, wave: [b1("diamond"), b1("diamond")] }, { guided: true, wave: [b1("boat"), b1("dart")] },
      { seconds: 45, wave: [b1("dart"), b1("diamond"), b1("boat"), b1("diamond"), b1("dart"), b1("boat")] },
      { seconds: 60, sway: 1, wave: [b1("boat"), { kinds: ["dart", "diamond"] }, { kinds: ["boat"], secret: true }, { kinds: ["diamond", "diamond"] }, b1("dart"), { kinds: ["dart"], secret: true }] }
    ] : [
      { guided: true, wave: [b1("diamond")] }, { guided: true, wave: [b1("boat")] }, { guided: true, wave: [b1("dart")] },
      { seconds: 45, wave: [b1("boat"), b1("dart"), b1("diamond"), b1("dart")] },
      { seconds: 60, sway: 1, wave: [b1("diamond"), { kinds: ["dart", "boat"] }, { kinds: ["diamond"], secret: true }, { kinds: ["boat", "boat"] }] }
    ];
  }
  function clear() { balloons.concat().forEach(function (b) { b.remove(); }); balloons = []; flying.forEach(function (f) { world.remove(f.m, f.trail); }); flying = []; bits.forEach(function (b) { world.remove(b.m); }); bits = []; }
  function begin(two, from) {
    clear(); stations.forEach(function (s) { s.remove(); }); stations = [];
    game = { two: two, list: stages(two), at: -1, popped: 0, planes: 0, waste: 0, clock: 0, spent: 0, score: 0, combo: 0, times: 1 };
    end.hidden = true; dialog.classList.remove("ended");
    for (var i = 0; i < (two ? 2 : 1); i++) stations.push(new Station(i, two ? 2 : 1));
    size(); next(from || 0);
  }
  function next(i) {
    var s = game.list[i]; game.at = i; game.guided = !!s.guided; game.sway = s.sway || 0; game.limit = s.seconds || 0; game.clock = s.seconds || 0; game.wait = 0;
    s.wave.forEach(function (o, k) { balloons.push(new Balloon(o, k, s.wave.length)); });
    clock.hidden = !game.limit; showScore(); stations.forEach(function (st) { st.idle = 0; st.show(); });
    say.textContent = game.list.slice(0, i + 1).filter(function (x) { return x.seconds; }).length ? "Stage " + game.list.slice(0, i + 1).filter(function (x) { return x.seconds; }).length : ""; say.hidden = !game.limit; game.said = 1.6;
  }
  function check() { if (!balloons.length && !game.over) { game.wait = .9; if (game.limit) award(Math.max(0, Math.round(game.clock * 10))); } }
  function finish(won) {
    game.over = true; clock.hidden = true; say.hidden = true; stations.forEach(function (s) { s.held = 0; s.show(); });
    balloons.forEach(function (b) { b.gone = true; });
    $(".fold-end h3").textContent = won ? "All clear" : "Time’s up";
    $(".fold-total").textContent = game.score.toLocaleString("en"); points.hidden = true; scores.open(game.two, game.score);
    tone(won ? "win" : "lose");
    game.show = .9; if (won) cheer();
  }
  function step(dt) {
    time += dt;
    if (game && !game.over) {
      if (game.at > -1) game.spent += dt;
      if (game.said > 0 && (game.said -= dt) <= 0) say.hidden = true;
      if (game.wait > 0) { if ((game.wait -= dt) <= 0) { if (game.at + 1 < game.list.length) next(game.at + 1); else finish(true); } }
      else if (game.limit) { if (game.combo > 0) { game.combo -= dt; points.lastElementChild.lastChild.style.transform = "scaleX(" + Math.max(0, game.combo / COMBO) + ")"; if (game.combo <= 0) showScore(); } game.clock -= dt; clock.firstElementChild.style.transform = "scaleX(" + Math.max(0, game.clock / game.limit) + ")"; clock.classList.toggle("low", game.clock < 10); if (game.clock <= 0) finish(false); }
    } else if (game && game.show > 0 && (game.show -= dt) <= 0) { end.hidden = false; dialog.classList.add("ended"); (entry.hidden || touch ? $(".fold-again") : entry.querySelector("input")).focus({ preventScroll: true }); }
    world.sea.material.uniforms.t.value = calm ? 0 : time;
    if (!calm) clouds.forEach(function (c, i) { c.position.x += dt * (.25 + i % 3 * .12); if (c.position.x > 125) c.position.x = -125; });
    stations.forEach(function (s) { s.tick(dt); }); balloons.concat().forEach(function (b) { b.tick(dt); });
    flying.forEach(function (f) { if (!f.mat) { f.mat = new T.Matrix4(); f.goQ = new T.Quaternion(); f.dir = new T.Vector3(); } tickPlane(f, dt); });
    flying = flying.filter(function (f) { if (f.dead) { world.remove(f.m, f.trail); f.m.geometry.dispose(); f.trail.geometry.dispose(); } return !f.dead; });
    bits = bits.filter(function (b) { b.t += dt; b.vy -= b.g * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.m.rotation.z += b.s * dt; b.m.rotation.x += b.s * dt * .7; b.m.material.opacity = Math.max(0, 1 - b.t / .9); if (b.t > .9) world.remove(b.m); return b.t <= .9; });
  }
  function loop(now) { frame = requestAnimationFrame(loop); var dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (document.hidden) return; step(dt); gl.render(scene, camera); }

  // ── Scoreboard ─────────────────────────────────────────────────────────
  // The five best, with three letters each and AAA&BBB for two, as in the original. Shared through the same Cloud Firestore as the pancake table
  // (what may be written is limited by firestore.rules). When it can't be reached, the board holds this browser's own scores.
  var scores = (function () {
    var STORE = window.WMP_FOLD || { project: "whomakespancakes-1ab56", key: "AIzaSyAkygCqsM9BHyllaqap1ZjmJhj0nNqKLJc" }, TOP = 5;
    var RUDE = "ASS FUK FUC FCK FUX KKK FAG CUM TIT SEX DIK DIC COK COC CUK NIG NGR NGA JAP GUK KYS WTF STD VAG PIS PUS HOE SLT RAP JEW NAZ JIZ POO PEE".split(" ");
    var root = (STORE.host || "https://firestore.googleapis.com") + "/v1/projects/" + STORE.project + "/databases/(default)/documents", rows = [], shared = false, room = "", mine = 0, turn = 0, busy = false;
    var inputs = entry.querySelectorAll("input"), input = inputs[0], list = board.querySelector("ol"), note = board.querySelector("p"), head = board.querySelector("h4");
    function call(verb, body) { return fetch(root + ":" + verb + "?key=" + encodeURIComponent(STORE.key), { method: "POST", body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error("scores " + r.status); return r.json(); }); }
    var here = {}; // For a browser that keeps nothing: at least until the page closes.
    function own() { try { return JSON.parse(localStorage.getItem("wmp-" + room)) || here[room] || []; } catch (e) { return here[room] || []; } }
    function keep(row) { var all = own().concat({ name: row.name, score: row.score }).sort(function (a, b) { return b.score - a.score; }).slice(0, TOP); here[room] = all; try { localStorage.setItem("wmp-" + room, JSON.stringify(all)); } catch (e) {} }
    function best() { return STORE.project ? call("runQuery", { structuredQuery: { from: [{ collectionId: room }], orderBy: [{ field: { fieldPath: "score" }, direction: "DESCENDING" }], limit: TOP } }).then(function (a) {
      return a.filter(function (r) { return r.document; }).map(function (r) { var f = r.document.fields; return { name: String(f.name.stringValue).slice(0, 7), score: Number(f.score.integerValue) }; }); }) : Promise.reject(new Error("no store")); }
    function draw() {
      head.textContent = shared ? "Leaderboard" : "Your best"; list.textContent = "";
      rows.forEach(function (r) { var li = document.createElement("li"), b = document.createElement("b"), s = document.createElement("span"); b.textContent = r.name; s.textContent = r.score.toLocaleString("en"); if (r.mine) li.className = "mine"; li.append(b, s); list.appendChild(li); });
      note.hidden = rows.length > 0; note.textContent = "No scores yet.";
    }
    function place(row) { rows = rows.concat(row).sort(function (a, b) { return b.score - a.score || (a.mine ? 1 : 0) - (b.mine ? 1 : 0); }).slice(0, TOP); }
    function open(two, score) {
      var me = ++turn; room = two ? "foldward-duo" : "foldward-solo"; mine = score; busy = false; rows = own(); shared = false; inputs.forEach(function (n) { n.value = ""; show(n); }); inputs[1].parentNode.hidden = !two; ask(); draw();
      best().then(function (a) { if (me !== turn) return; rows = a; shared = true; ask(); draw(); }).catch(function () {});
    }
    function ask() { entry.hidden = !(mine > 0 && (rows.length < TOP || mine > rows[rows.length - 1].score)); }
    // With a Korean keyboard on, the same keys still give their Latin letters: each syllable is taken apart into the keys that made it.
    var FIRST = "R RR S E EE F A Q QQ T TT D W WW C Z X V G".split(" "), MID = "K O I O J P U P H HK HO HL Y N NJ NP NL B M ML L".split(" "), LAST = ",R,RR,RT,S,SW,SG,E,F,FR,FA,FQ,FT,FX,FV,FG,A,Q,QT,T,TT,D,W,C,Z,X,V,G".split(",");
    var LONE = "R RR RT S SW SG E EE F FR FA FQ FT FX FV FG A Q QQ QT T TT D W WW C Z X V G".split(" ").concat(MID);
    function latin(s) {
      return s.normalize("NFC").replace(/[\uac00-\ud7a3]/g, function (c) { var n = c.charCodeAt(0) - 0xac00; return FIRST[Math.floor(n / 588)] + MID[Math.floor(n % 588 / 28)] + LAST[n % 28]; })
        .replace(/[\u3131-\u3163]/g, function (c) { return LONE[c.charCodeAt(0) - 0x3131]; }).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
    }
    // The letters are drawn beside the field, so a syllable still being typed is never touched.
    function show(n) { var v = latin(n.value), s = n.nextElementSibling; s.textContent = v || "AAA"; s.classList.toggle("empty", !v); }
    inputs.forEach(function (n, i) {
      function settle() { var v = latin(n.value); if (n.value !== v) n.value = v; show(n); }
      n.addEventListener("input", function (e) {
        if (!e.isComposing) settle(); show(n); if (latin(n.value).length < 3) return;
        if (!i && !inputs[1].parentNode.hidden) inputs[1].focus(); else if (e.isComposing) { n.blur(); n.focus(); }
      });
      n.addEventListener("compositionend", function () { setTimeout(settle, 0); }); n.addEventListener("blur", settle);
      n.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.code === "Enter") { e.preventDefault(); if (!e.repeat) setTimeout(save, 0); } });
    });
    // No <form>: a page shown inside a closed-off frame may not submit one.
    entry.querySelector("button").addEventListener("click", save);
    function save() {
      if (busy || entry.hidden) return; var used = [].filter.call(inputs, function (n) { return !n.parentNode.hidden; }), bad = used.filter(function (n) { n.value = latin(n.value); show(n); return !n.value || RUDE.indexOf(n.value) >= 0; })[0], name = used.map(function (n) { return n.value; }).join("&");
      if (bad) { entry.classList.remove("nudge"); void entry.offsetWidth; entry.classList.add("nudge"); bad.focus(); bad.select(); return; }
      busy = true; var me = turn, row = { name: name, score: mine, mine: true }, id = ""; keep(row);
      function done() { if (me !== turn) return; place(row); entry.hidden = true; draw(); $(".fold-again").focus({ preventScroll: true }); tone("done"); }
      if (!shared) return done();
      crypto.getRandomValues(new Uint8Array(10)).forEach(function (b) { id += (b % 36).toString(36); });
      call("commit", { writes: [{ update: { name: root.slice(root.indexOf("projects/")) + "/" + room + "/" + id, fields: { name: { stringValue: name }, score: { integerValue: mine } } }, updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }] })
        .then(done).catch(function () { if (me !== turn) return; shared = false; rows = own().filter(function (r) { return !(r.name === name && r.score === mine); }); done(); });
    }
    return { open: open, cancel: function () { turn++; } };
  })();

  // ── Sound, made here ───────────────────────────────────────────────────
  var audio = null, mute = false, hiss = null;
  function wake() {
    if (audio || mute) { if (audio && audio.state === "suspended") audio.resume(); return; }
    var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { audio = new A(); hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); var d = hiss.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { audio = null; }
  }
  function noise(at, len, f0, f1, vol, q) { var s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + at; s.buffer = hiss; f.type = "bandpass"; f.Q.value = q || .8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * .15); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(audio.destination); s.start(t, Math.random() * .5, len + .05); }
  function note(at, len, f0, f1, vol) { var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.type = "triangle"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); }
  function tone(k) {
    if (!audio || mute) return;
    if (k === "touch") noise(0, .06, 2600, 3400, .1);
    if (k === "fold") { noise(0, .17, 1500, 5200, .22); noise(.15, .04, 4200, 3000, .25); }
    if (k === "done") { note(.12, .16, 660, 660, .07); note(.2, .22, 990, 990, .07); }
    if (k === "crumple") { for (var i = 0; i < 6; i++) noise(i * .05, .07, 1800 + Math.random() * 2600, 1200, .2, 1.6); }
    if (k === "launch") noise(0, .8, 500, 2600, .22, .6);
    if (k === "pop") { noise(0, .1, 1400, 300, .7, .5); note(0, .12, 420, 90, .28); note(.07, .2, 1320, 1320, .05); }
    if (k === "bounce") note(0, .3, 260, 150, .22);
    if (k === "win") [523, 659, 784, 1047].forEach(function (f, i) { note(i * .11, .4, f, f, .08); });
    if (k === "lose") { note(0, .3, 392, 370, .08); note(.2, .5, 311, 294, .08); }
  }

  // ── Opening and closing ────────────────────────────────────────────────
  function load() { return ready || (ready = import(base + "three.min.js").then(function (m) { T = m; T.ColorManagement.enabled = false; V = [0, 0, 0, 0, 0, 0].map(function () { return new T.Vector3(); }); build(); }).catch(function (e) { ready = null; throw e; })); }
  function start(two) {
    if (open) return; open = true; dialog.showModal(); dialog.focus(); end.hidden = true; clock.hidden = true; say.hidden = true; points.hidden = true; wake();
    load().then(function () { if (!open) return; begin(two); requestAnimationFrame(function () { dialog.classList.add("in"); }); cancelAnimationFrame(frame); last = performance.now(); frame = requestAnimationFrame(loop); })
      .catch(function (e) { console.error(e); say.textContent = "This game can’t run in this browser."; say.hidden = false; dialog.classList.add("in"); });
  }
  dialog.addEventListener("close", function () { open = false; scores.cancel(); cancelAnimationFrame(frame); dialog.classList.remove("in", "ended"); if (scene) { clear(); stations.forEach(function (s) { s.remove(); }); stations = []; } game = null; if (audio) audio.suspend(); });
  document.querySelectorAll("[data-fold]").forEach(function (b) { b.addEventListener("click", function () { start(b.dataset.fold === "two"); }); });
  $(".into-close").addEventListener("click", function () { dialog.close(); });
  $(".fold-again").addEventListener("click", function () { var list = game.list, from = 0; while (list[from].guided) from++; begin(game.two, from); dialog.focus(); });
  sound.addEventListener("click", function () { mute = !mute; sound.setAttribute("aria-pressed", String(!mute)); wake(); });
  var KEYS = { Digit1: [0, 1], Digit2: [0, 2], Digit3: [0, 3], Digit4: [0, 4], Digit5: [0, 5], Numpad1: [0, 1], Numpad2: [0, 2], Numpad3: [0, 3], Numpad4: [0, 4], Numpad5: [0, 5], KeyQ: [0, 1], KeyW: [0, 2], KeyA: [0, 3], KeyS: [0, 4], Space: [0, 5], KeyI: [1, 1], KeyO: [1, 2], KeyK: [1, 3], KeyL: [1, 4], Enter: [1, 5] };
  dialog.addEventListener("keydown", function (e) {
    var k = KEYS[e.code]; if (!k || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !game || game.over) return;
    if ((e.code === "Space" || e.code === "Enter") && e.target.closest && e.target.closest("button") && e.target.matches(":focus-visible")) return;
    var st = stations[k[0]]; if (!st) return; e.preventDefault(); if (k[1] === 5) st.launch(); else st.press(k[1]);
  });
  addEventListener("resize", function () { if (open) size(); });
  // For looking at single moments without playing: see README.
  dialog.look = { step: function (dt) { step(dt); }, draw: function () { gl.render(scene, camera); }, stop: function () { cancelAnimationFrame(frame); }, next: function (i) { clear(); next(i); }, stations: function () { return stations; }, balloons: function () { return balloons; }, game: function () { return game; } };
})();
