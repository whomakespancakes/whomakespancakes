// Three earlier works a visitor can try in the page, made from the works' own pictures.
//   [data-cocoon]  The Paradox of Change: the fabric is pulled when someone comes near.
//   [data-focus]   Be The Creator: hold your eyes on the pattern and it turns into a picture made of a photo's colours.
//   [data-near]    Floating Between Realities: the dream breaks as you come closer, by slider or by your real distance.
// Without WebGL the still pictures under each canvas stay.
(function () {
  "use strict";
  var here = document.currentScript.src.replace(/side-play\.js.*$/, ""), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ── Small WebGL helpers ──
  function open(canvas, keep) { return canvas.getContext("webgl", { alpha: false, antialias: true, preserveDrawingBuffer: !!keep }); }
  function program(gl, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, "precision highp float;\n" + fs]].forEach(function (x) {
      var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    var at = {}; return { p: p, u: function (n) { return n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n)); } };
  }
  function texture(gl, mirror) {
    var t = gl.createTexture(), w = gl.CLAMP_TO_EDGE; gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mirror ? gl.MIRRORED_REPEAT : w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mirror ? gl.MIRRORED_REPEAT : w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  function fill(gl, t, from, premultiply) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!premultiply); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from); }
  function buffer(gl, data, kind) { var b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  function picture(url) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = url; }); }
  var FLAT = "attribute vec2 a; varying vec2 v; void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }";
  function flat(gl, pr) {          // one shader over the whole canvas
    var b = buffer(gl, new Float32Array([-1, -1, 3, -1, -1, 3])), at = gl.getAttribLocation(pr.p, "a");
    return function () { gl.useProgram(pr.p); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  }
  function fit(canvas, most) {     // canvas pixels for the size it is shown at
    var r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2, most / Math.max(r.width, 1)), w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; return true; }
  }
  function whileSeen(el, frame) {  // draws only while it is on screen
    var on = false, was = 0, id = 0;
    function go(t) { id = 0; if (!on) return; var dt = Math.min(.05, (t - was) / 1000 || .016); was = t; frame(dt, t / 1000); id = requestAnimationFrame(go); }
    new IntersectionObserver(function (e) { on = e[e.length - 1].isIntersecting; if (on && !id) { was = performance.now(); id = requestAnimationFrame(go); } }, { rootMargin: "80px" }).observe(el);
  }
  var NOISE = "vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2. - 1.; }" +
    "float n2(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(h2(i), f), dot(h2(i+vec2(1,0)), f-vec2(1,0)), u.x), mix(dot(h2(i+vec2(0,1)), f-vec2(0,1)), dot(h2(i+vec2(1,1)), f-vec2(1,1)), u.x), u.y); }";

  // ── The Paradox of Change ──
  // The photo in three layers (side-play/make-cocoon.py): the room, the fabric, the front bars.
  // The fabric is a sheet of points, each knowing how far it has moved. Four wires pull at it, like the four motors.
  document.querySelectorAll("[data-cocoon]").forEach(function (box) {
    var canvas = box.querySelector("canvas"), gl = open(canvas); if (!gl) return;
    var W = 1100, H = 1597, X = 300, Y = 480, FW = 420, FH = 860, NX = 22, NY = 44, N = NX * NY;
    var pos = new Float32Array(N * 5), dx = new Float32Array(N), dy = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N), ax = new Float32Array(N), ay = new Float32Array(N);
    // where each wire holds the fabric, which way it pulls, and where its other end is
    var WIRES = [{ x: 345, y: 1030, px: -1, py: -.22, to: [286, 1016] }, { x: 648, y: 828, px: .55, py: -.6, to: [748, 640] }, { x: 392, y: 1235, px: -.7, py: .5, to: [300, 1160] }, { x: 664, y: 1235, px: .85, py: .35, to: [806, 1066] }];
    WIRES.forEach(function (w, k) { w.pull = 0; w.want = 0; w.wait = k * .4; w.at = Math.round((w.y - Y) / FH * (NY - 1)) * NX + clamp(Math.round((w.x - X) / FW * (NX - 1)), 0, NX - 1); w.hold = []; });
    var held = new Float32Array(N);
    for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++) {
      var n = j * NX + i, x = X + i / (NX - 1) * FW, y = Y + j / (NY - 1) * FH;
      WIRES.forEach(function (w) { var d = Math.hypot(x - w.x, y - w.y); if (d < 95) w.hold.push([n, Math.exp(-d * d / 2600)]); });
      held[n] = clamp(1 - (y - 500) / 130, 0, 1);                        // the tip hangs from the frame
    }
    var pr, bars, sheet, tex, quad, idx, live, line, wireAt, ready = false, seen = null, near = 0, light = 0;
    var VS = "attribute vec2 a; attribute vec2 t; attribute float s; varying vec2 v; varying float l; void main(){ v = t; l = s; gl_Position = vec4(a.x / " + W + ". * 2. - 1., 1. - a.y / " + H + ". * 2., 0., 1.); }";
    try { pr = program(gl, VS, "varying vec2 v; varying float l; uniform sampler2D p; uniform vec4 c; uniform float glow; void main(){ vec4 q = texture2D(p, v); q.rgb *= clamp(1. + l, .55, 1.5) * (1. + glow); gl_FragColor = c.a > 0. ? c : q; }"); } catch (e) { console.error(e); return; }
    Promise.all(["room", "fabric", "bars"].map(function (k) { return picture(here + "play/cocoon-" + k + ".webp"); })).then(function (im) {
      tex = im.map(function (m) { var t = texture(gl); fill(gl, t, m, true); return t; });
      quad = buffer(gl, new Float32Array([0, 0, 0, 0, 0, W, 0, 1, 0, 0, 0, H, 0, 1, 0, W, H, 1, 1, 0]));
      var ix = []; for (var j = 0; j < NY - 1; j++) for (var i = 0; i < NX - 1; i++) { var n = j * NX + i; ix.push(n, n + 1, n + NX, n + 1, n + NX + 1, n + NX); }
      idx = buffer(gl, new Uint16Array(ix), gl.ELEMENT_ARRAY_BUFFER); idx.n = ix.length; live = gl.createBuffer(); line = gl.createBuffer(); ready = true;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }).catch(function (e) { console.error(e); });
    function where(e) { var r = canvas.getBoundingClientRect(); seen = [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
    box.addEventListener("pointermove", where); box.addEventListener("pointerdown", function (e) { where(e); moved(); });
    box.addEventListener("pointerleave", function () { seen = null; });
    var told = false; function moved() { if (!told) { told = true; box.classList.add("tried"); document.dispatchEvent(new Event("side-played")); } }
    function step(dt) {
      var close = seen ? clamp(1 - (Math.hypot((seen[0] - 520) * 1.15, (seen[1] - 940) * .62) - 90) / 430, 0, 1) : 0;
      near += (close - near) * Math.min(1, dt * 5); if (close > .6) moved();
      WIRES.forEach(function (w, k) {
        // a servo turns in jumps: faster and further the closer someone stands. The nearest wire answers most.
        w.wait -= dt * (.35 + near * 3.2);
        if (w.wait < 0) { w.wait = .5 + Math.random() * .7; var by = seen ? Math.exp(-Math.pow(Math.hypot(seen[0] - w.x, seen[1] - w.y) / 330, 2)) : 0; w.want = (Math.random() < .5 ? .12 : 1) * (8 + near * (58 + by * 78)) * (calm ? .4 : 1); }
        w.pull += (w.want - w.pull) * Math.min(1, dt * 6.5);
      });
      var c = 900, k = 3.2, rub = 1.9, n, i, j, l, r, u, d;
      for (var turn = 0; turn < 3; turn++) {
        var h = dt / 3;
        for (n = 0; n < N; n++) {
          i = n % NX; j = (n / NX) | 0; l = i ? n - 1 : n; r = i < NX - 1 ? n + 1 : n; u = j ? n - NX : n; d = j < NY - 1 ? n + NX : n;
          ax[n] = c * (dx[l] + dx[r] + dx[u] + dx[d] - 4 * dx[n]) - k * dx[n] - rub * vx[n]; ay[n] = c * (dy[l] + dy[r] + dy[u] + dy[d] - 4 * dy[n]) - k * dy[n] - rub * vy[n];
        }
        WIRES.forEach(function (w) { w.hold.forEach(function (q) { ax[q[0]] += (w.px * w.pull - dx[q[0]]) * 700 * q[1]; ay[q[0]] += (w.py * w.pull - dy[q[0]]) * 700 * q[1]; }); });
        for (n = 0; n < N; n++) { vx[n] = (vx[n] + ax[n] * h) * (1 - held[n]); vy[n] = (vy[n] + ay[n] * h) * (1 - held[n]); dx[n] += vx[n] * h; dy[n] += vy[n] * h; }
      }
    }
    function part(b, t, count, how, glow) {
      gl.bindTexture(gl.TEXTURE_2D, t); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.uniform1f(pr.u("glow"), glow || 0);
      [["a", 2, 0], ["t", 2, 8], ["s", 1, 16]].forEach(function (q) { var at = gl.getAttribLocation(pr.p, q[0]); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, q[1], gl.FLOAT, false, 20, q[2]); });
      if (how) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); else gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
    }
    function draw() {
      for (var n = 0; n < N; n++) {
        var i = n % NX, j = (n / NX) | 0, r = i < NX - 1 ? n + 1 : n, l = i ? n - 1 : n, d = j < NY - 1 ? n + NX : n, u = j ? n - NX : n, o = n * 5;
        pos[o] = X + i / (NX - 1) * FW + dx[n]; pos[o + 1] = Y + j / (NY - 1) * FH + dy[n]; pos[o + 2] = i / (NX - 1); pos[o + 3] = j / (NY - 1);
        pos[o + 4] = (dx[r] - dx[l] + dy[d] - dy[u]) * .011 + (dx[d] - dx[u]) * .016;     // stretched cloth glows, slack cloth folds dark
      }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(pr.p); gl.uniform4f(pr.u("c"), 0, 0, 0, 0);
      part(quad, tex[0], 4);
      var q = [];                                                                         // the wires, thin strips
      WIRES.forEach(function (w) { var x = w.x + dx[w.at], y = w.y + dy[w.at], X2 = w.to[0], Y2 = w.to[1], L = Math.hypot(X2 - x, Y2 - y) || 1, nx = -(Y2 - y) / L * .9, ny = (X2 - x) / L * .9;
        [[x - nx, y - ny], [x + nx, y + ny], [X2 - nx, Y2 - ny], [X2 - nx, Y2 - ny], [x + nx, y + ny], [X2 + nx, Y2 + ny]].forEach(function (p) { q.push(p[0], p[1], 0, 0, 0); }); });
      gl.bindBuffer(gl.ARRAY_BUFFER, line); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW); gl.uniform4f(pr.u("c"), .42, .38, .7, .7);
      [["a", 2, 0], ["t", 2, 8], ["s", 1, 16]].forEach(function (z) { var at = gl.getAttribLocation(pr.p, z[0]); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, z[1], gl.FLOAT, false, 20, z[2]); });
      gl.drawArrays(gl.TRIANGLES, 0, 24); gl.uniform4f(pr.u("c"), 0, 0, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, live); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
      part(live, tex[1], idx.n, true, near * .1);
      part(quad, tex[2], 4);
    }
    whileSeen(box, function (dt) { if (!ready) return; fit(canvas, 1400); step(dt); draw(); box.classList.add("on"); });
  });

  // ── Be The Creator ──
  // Every point of the picture takes its colour from a place in the photo, and slow noise decides which place.
  document.querySelectorAll("[data-focus]").forEach(function (box) {
    var stage = box.querySelector(".focus-stage"), canvas = box.querySelector("canvas"), say = box.querySelector(".focus-say"), after = box.querySelector(".focus-after"), gl = open(canvas, true); if (!gl) { box.classList.add("off"); return; }
    var pr, paint, tex, old, held = false, p = 0, done = false, mix = 1, t0 = Math.random() * 50, t = 0, video = null, stream = null, file = box.querySelector("input[type=file]"), cam = box.querySelector("[data-camera]");
    try { pr = program(gl, FLAT, NOISE + "varying vec2 v; uniform sampler2D a, b; uniform float t, p, m;" +
      "vec3 pat(vec2 q, float t){ float r = max(abs(q.x), abs(q.y)), k = -log(max(r, .004)) * 5.2 - t * .55, w = clamp(.012 / max(r, .01), .04, 1.2); return vec3(smoothstep(-w, w, sin(k * 6.2832) + .12)); }" +
      "void main(){ vec2 q = v - .5; vec2 s = q * 4.2 + 7.; float T = t * .06;" +
      " vec2 w = vec2(n2(s * .9 + vec2(T, 3.)), n2(s * .9 + vec2(9., -T))); s += w * 1.1;" +
      " vec2 o = vec2(n2(s * 1.25 + vec2(0., T * 1.3) + 11.), n2(s * 1.25 + vec2(-T, 0.) + 37.)) + .22 * vec2(n2(s * 3.1 + 5.), n2(s * 3.1 + 19.));" +
      " vec2 uv = .5 + o * 1.15; vec3 c = mix(texture2D(a, uv).rgb, texture2D(b, uv).rgb, m);" +
      " float e = n2(s * 1.25 + vec2(.015, T * 1.3) + 11.) - n2(s * 1.25 + vec2(-.015, T * 1.3) + 11.); c *= 1. + clamp(e * 5., -.22, .3);" +
      " float d = length(q) + n2(q * 7. + T * 3.) * .22 + n2(q * 19.) * .05, g = p * 1.15 - .1, on = 1. - smoothstep(g - .03, g + .03, d);" +
      " vec2 z = q * (1. + o * p * 1.2) + w * .12 * p; vec3 k = pat(z, t * (1. + p));" +
      " float rim = (1. - smoothstep(0., .05, abs(d - g))) * step(.001, p) * step(p, .999); gl_FragColor = vec4(mix(k, c, on) + rim * c * .6, 1.); }"); } catch (e) { console.error(e); box.classList.add("off"); return; }
    paint = flat(gl, pr); tex = texture(gl, true); old = texture(gl, true);
    var blank = document.createElement("canvas"); blank.width = blank.height = 2; fill(gl, tex, blank); fill(gl, old, blank);
    var SIZE = 512, now = document.createElement("canvas"); now.width = now.height = SIZE;
    function square(src, w, h, flip) { var c = now.getContext("2d"), s = Math.min(w, h); c.save(); if (flip) { c.translate(SIZE, 0); c.scale(-1, 1); } c.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, SIZE, SIZE); c.restore(); }
    function use(src, w, h) { var k = old; old = tex; tex = k; square(src, w, h); fill(gl, tex, now); mix = 0; }
    function pick(b) { box.querySelectorAll("[data-colors]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); }
    function sample(b) { leave(); pick(b); return picture(here + "play/colors-" + b.dataset.colors + ".webp").then(function (i) { use(i, i.naturalWidth, i.naturalHeight); }); }
    box.querySelectorAll("[data-colors]").forEach(function (b) { b.addEventListener("click", function () { sample(b); }); });
    sample(box.querySelector("[data-colors]")).then(function () { mix = 1; });
    file.addEventListener("change", function () {
      var f = file.files[0]; if (!f) return; leave(); var url = URL.createObjectURL(f);
      picture(url).then(function (i) { pick(null); use(i, i.naturalWidth, i.naturalHeight); }).catch(function () { tell("That file isn’t a photo this browser can open."); }).then(function () { URL.revokeObjectURL(url); file.value = ""; });
    });
    function tell(s) { say.textContent = s; }
    function leave() { if (stream) stream.getTracks().forEach(function (k) { k.stop(); }); stream = video = null; cam.textContent = "Use the camera"; }
    cam.addEventListener("click", function () {
      if (stream) { leave(); return; }
      if (!navigator.mediaDevices) { tell("No camera here."); return; }
      cam.disabled = true;
      navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user" } }).then(function (s) {
        stream = s; video = document.createElement("video"); video.muted = true; video.playsInline = true; video.srcObject = s; cam.textContent = "Keep these colors"; pick(null); tell("");
        return video.play();
      }).catch(function () { leave(); tell("The camera didn’t open."); }).then(function () { cam.disabled = false; });
    });
    addEventListener("pagehide", leave);
    function hold(on) { if (done) return; held = on; tell(on ? "Keep looking" : p > .05 ? "You looked away" : "Press and hold"); }
    stage.addEventListener("pointerdown", function (e) { if (e.button) return; try { stage.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ } hold(true); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (k) { stage.addEventListener(k, function () { if (held) hold(false); }); });
    stage.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    stage.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter")) { e.preventDefault(); if (!e.repeat) hold(true); } });
    stage.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") hold(false); });
    stage.addEventListener("blur", function () { if (held) hold(false); });
    box.querySelector("[data-again]").addEventListener("click", function () { leave(); done = false; box.classList.remove("done"); stage.disabled = false; tell("Press and hold"); stage.focus({ preventScroll: true }); });
    box.querySelector("[data-save]").addEventListener("click", function () {
      draw(); canvas.toBlob(function (b) {
        var name = "be-the-creator.jpg"; if (window.playSave) { window.playSave(b, name); return; }
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      }, "image/jpeg", .93);
    });
    function draw() {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(pr.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, old); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(pr.u("a"), 0); gl.uniform1i(pr.u("b"), 1); gl.uniform1f(pr.u("t"), t0 + t); gl.uniform1f(pr.u("p"), p); gl.uniform1f(pr.u("m"), mix); paint();
    }
    whileSeen(box, function (dt) {
      fit(canvas, 1400); t += dt * (calm ? .3 : 1); mix = Math.min(1, mix + dt * 1.1);
      if (video && video.readyState > 1) { square(video, video.videoWidth, video.videoHeight, true); fill(gl, tex, now); }
      p = clamp(p + dt * (done ? .5 : held ? .27 : -.6), 0, 1);
      if (p >= 1 && !done) { done = true; held = false; box.classList.add("done"); stage.disabled = true; tell(""); document.dispatchEvent(new Event("side-played")); }
      draw(); box.classList.add("on");
    });
  });

  // ── Floating Between Realities ──
  // The slider and its six pictures are in earlier.js. This draws the way between the pictures, and can measure how far away you are.
  document.querySelectorAll("[data-near]").forEach(function (box) {
    var view = box.querySelector(".near-view"), r = box.querySelector("input"), out = box.querySelector("output"), b = box.querySelector("[data-distance]"), note = box.querySelector(".near-note"), canvas = document.createElement("canvas"), gl = open(canvas), at = 0, ready = false, pr, paint, tex = [];
    if (gl) try {
      pr = program(gl, FLAT, NOISE + "varying vec2 v; uniform sampler2D a, b; uniform float t, m, g, z;" +
        "vec3 look(sampler2D s, vec2 u, float k){ return vec3(texture2D(s, u + vec2(k, 0.)).r, texture2D(s, u).g, texture2D(s, u - vec2(k, 0.)).b); }" +
        "void main(){ vec2 u = vec2(v.x, 1. - v.y), q = u - .5; q *= vec2(1.778, 1.);" +
        " vec2 d = vec2(n2(q * 3. + vec2(t * .25, 0.)), n2(q * 3. + vec2(7., t * .22))) * (.012 + g * .03) + vec2(n2(q * 14. + t * .9), n2(q * 14. - t * .8 + 4.)) * g * .022;" +
        " float tick = floor(t * 9.), row = floor(u.y * (6. + g * 26.)), cut = step(1. - g * .32, fract(sin(row * 91.7 + tick * 13.3) * 4375.5)); d.x += cut * (fract(sin(row * 17.1 + tick) * 951.3) - .5) * g * .16;" +
        " vec2 A = (u - .5) / (1. + m * .22) + .5 + d * (1. + m * 2.), B = (u - .5) / (.86 + m * .14) + .5 + d * (3. - m * 2.); float k = g * .012 * (1. + cut * 3.);" +
        " float w = smoothstep(-.12, .12, m * 1.3 - .65 + n2(q * 5. + t * .12) * .8 + n2(q * 23.) * .12); w = mix(w, m, .15); w = m <= 0. ? 0. : m >= 1. ? 1. : w;" +
        " gl_FragColor = vec4(mix(look(a, A, k), look(b, B, k), w), 1.); }");
      paint = flat(gl, pr); canvas.setAttribute("aria-hidden", "true"); view.appendChild(canvas);
      Promise.all([1, 2, 3, 4, 5, 6].map(function (n) { return picture(here + "img/floating-step-" + n + ".webp"); })).then(function (im) { tex = im.map(function (i) { var t = texture(gl), c = document.createElement("canvas"), h = Math.min(i.naturalHeight, i.naturalWidth * 9 / 16) - 6; c.width = 1024; c.height = 576; c.getContext("2d").drawImage(i, (i.naturalWidth - h * 16 / 9) / 2, (i.naturalHeight - h) / 2, h * 16 / 9, h, 0, 0, 1024, 576); fill(gl, t, c); return t; }); ready = true; }).catch(function (e) { console.error(e); });
      whileSeen(view, function (dt, t) {
        if (!ready) return; fit(canvas, 1280); at += (r.value / 100 * 5 - at) * Math.min(1, dt * 7);
        var i = Math.min(4, Math.floor(at)), m = at - i, f = at / 5;
        gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(pr.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[i + 1]); gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(pr.u("a"), 0); gl.uniform1i(pr.u("b"), 1); gl.uniform1f(pr.u("t"), t % 600); gl.uniform1f(pr.u("m"), m); gl.uniform1f(pr.u("g"), f * f * (calm ? .25 : 1)); paint(); view.classList.add("on");
      });
    } catch (e) { console.error(e); canvas.remove(); }

    // Your real distance: the space between two eyes is about 6.3 cm, so the smaller it looks, the further you are.
    if (!b) return;
    var stream = null, video = null, tracker = null, last = 0, cm = 0, far = 0, lost = 0, small = document.createElement("canvas"); small.width = 512; small.height = 384;
    function stop(s) { if (stream) stream.getTracks().forEach(function (k) { k.stop(); }); stream = video = null; b.textContent = "Use my real distance"; r.disabled = false; note.textContent = s || ""; }
    function load() {
      if (tracker) return Promise.resolve(tracker);
      return import(here + "into/vision_bundle.mjs").then(function (v) {
        var files = { wasmLoaderPath: here + "into/vision_wasm_internal.js", wasmBinaryPath: here + "into/vision_wasm_internal.wasm" };
        function make(on) { return v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: here + "into/" + (window.poseModel || "pose_landmarker_lite.task"), delegate: on }, runningMode: "VIDEO", numPoses: 1 }); }
        return make("GPU").catch(function () { return make("CPU"); });
      }).then(function (k) { tracker = k; return k; });
    }
    function look(t) {
      if (!stream) return; requestAnimationFrame(look);
      if (t - last < 66 || video.readyState < 2) return; last = t;
      var w = video.videoWidth, h = video.videoHeight, s = Math.min(512 / w, 384 / h); small.getContext("2d").fillRect(0, 0, 512, 384); small.getContext("2d").drawImage(video, 0, 0, w * s, h * s);
      var got = tracker.detectForVideo(small, t).landmarks[0];
      if (!got || (got[2].visibility || 0) < .4) { if (++lost > 20) note.textContent = "Look at the screen"; return; }
      lost = 0; if (note.textContent) note.textContent = "";
      var eyes = Math.hypot((got[2].x - got[5].x) * 512, (got[2].y - got[5].y) * 384), now = clamp(6.3 * Math.max(w, h) * s * .8 / Math.max(eyes, 4), 15, 200);
      cm = cm ? cm + (now - cm) * .22 : now;
      far = Math.max(far * .9995, cm, 40);               // where you sit is far; half of that is close
      r.value = Math.round(clamp((far * .95 - cm) / (far * .45), 0, 1) * 100); r.dispatchEvent(new Event("input", { bubbles: true })); out.textContent = "about " + Math.round(cm) + " cm";
    }
    b.addEventListener("click", function () {
      if (stream) { stop(); return; }
      if (!navigator.mediaDevices) { note.textContent = "No camera here."; return; }
      b.disabled = true; note.textContent = "Opening the camera";
      navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } }).then(function (s) {
        stream = s; video = document.createElement("video"); video.muted = true; video.playsInline = true; video.srcObject = s;
        return Promise.all([video.play(), load()]);
      }).then(function () { b.disabled = false; b.textContent = "Stop the camera"; r.disabled = true; cm = far = 0; lost = 0; note.textContent = "Lean toward the screen"; last = 0; requestAnimationFrame(look); })
        .catch(function (e) { console.error(e); b.disabled = false; stop("The camera didn’t open."); });
    });
    addEventListener("pagehide", function () { stop(); });
  });
})();
