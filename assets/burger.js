// Mini Mac: the campaign's burger in 3D. Drag to turn it, press to eat it. It is as small as a macaron, so one bite is all of it; then a new one comes.
// Drawn by one shader from distances, so a bite shows what is inside. It only draws while its window is open and something moves.
(function () {
  "use strict";
  var box = document.querySelector("[data-burger]"); if (!box) return;
  var canvas = box.querySelector("canvas"), dialog = box.closest("dialog"), near = false, gl = null, u = {}, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var REST = .56, MOST = 4, yaw = 0, tip = -.2, vyaw = 0, bites = new Float32Array(MOST * 4), n = 0, size = REST, want = REST, eaten = 0, line = box.querySelector("p"), chew = 0, running = false, was = 0, grab = null, idle = 0;
  var FS = "precision highp float; uniform vec2 r; uniform vec2 a; uniform vec4 b[4]; uniform float s, j;" +
    "mat3 M; float sm(float x, float y, float k){ float h = clamp(.5 + .5*(y - x)/k, 0., 1.); return mix(y, x, h) - k*h*(1. - h); }" +
    "float disc(vec3 p, float R, float h, float k){ vec2 d = vec2(length(p.xz) - R + k, abs(p.y) - h + k); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - k; }" +
    "float ell(vec3 p, vec3 e){ float k = length(p/e), q = length(p/(e*e)); return k*(k - 1.)/max(q, .001); }" +
    "float top(vec3 p){ float d = ell(p - vec3(0., .17, 0.), vec3(1., .92, 1.)); return -sm(-d, p.y - .19, .09); }" +
    "float patty(vec3 p){ return disc(p - vec3(0., -.03, 0.), 1.0, .15, .14); }" +
    "float low(vec3 p){ return disc(p - vec3(0., -.47, 0.), .96, .25, .22); }" +
    "float cheese(vec3 p){ vec3 q = vec3((p.x + p.z)*.7071, p.y - .165, (p.x - p.z)*.7071); float l = max(length(p.xz) - .97, 0.); q.y += l*l*1.0 + l*.62; vec2 d = abs(q.xz) - .9; float e = length(max(d + .06, 0.)) + min(max(d.x, d.y) + .06, 0.) - .06; vec2 w = vec2(e, abs(q.y) - .03); return (min(max(w.x, w.y), 0.) + length(max(w, 0.)) - .012)*.72; }" +
    // guacamole: a soft uneven spoonful that runs over the edge of the bun
    "float leaf(vec3 p){ float t = atan(p.z, p.x), l = length(p.xz), w = .5 + .5*sin(t*5. + .6 + .9*sin(t*2.)); float R = .93 + .17*w + .03*sin(t*11. + 2.), y = p.y + .19 + max(l - .86, 0.)*(.35 + .75*w); y += .022*sin(p.x*13. + 1.)*sin(p.z*11.) + .012*sin(p.x*27.)*sin(p.z*31. + 2.); vec2 d = vec2(l - R + .075, abs(y) - .012); return (min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .075)*.6; }" +
    "float seeds(vec3 p){ float d = 9.; if (p.y < .5) return 9.; for (int i = 0; i < 11; i++) { float f = float(i), t = f*2.4, k = .16 + .056*f; vec3 c = vec3(cos(t)*k, 0., sin(t)*k); c.y = .17 + .92*sqrt(max(0., 1. - k*k)) ; vec3 q = p - c; float g = f*1.7, cs = cos(g), sn = sin(g); q.xz = mat2(cs, -sn, sn, cs)*q.xz; d = min(d, ell(q, vec3(.055, .022, .028))); } return d*.8; }" +
    "float bite(vec3 p){ float d = 9.; for (int i = 0; i < 4; i++) { if (b[i].w > .01) { vec3 q = p - b[i].xyz; float t = atan(q.y, length(q.xz)*sign(q.x + .0001)), h = atan(q.z, q.x); d = min(d, length(q) - b[i].w + sin(h*9.)*sin(h*9.)*.03*b[i].w/.6 + sin(t*7.)*sin(t*7.)*.014); } } return d; }" +
    "float whole(vec3 p){ return min(min(min(top(p), patty(p)), min(low(p), cheese(p))), min(leaf(p), seeds(p))); }" +
    "float map(vec3 p){ return max(whole(p), -bite(p)); }" +
    "vec3 skin(vec3 p){ float t = top(p), k = patty(p), l = low(p), c = cheese(p), e = leaf(p), o = seeds(p), m = min(min(min(t, k), min(l, c)), min(e, o)); float in_ = smoothstep(.012, .05, -m);" +
    " float g = fract(sin(dot(floor(p*46.), vec3(12.9, 78.2, 37.7)))*43758.5);" +
    " if (m == o) return vec3(.92, .72, .44); if (m == c) return vec3(.84, .53, .12); if (m == e) { float u = sin(p.x*19. + sin(p.z*23.))*sin(p.z*17. + 2.)*sin(p.y*15. + p.x*7.); return u > .82 ? vec3(.72, .16, .08) : mix(vec3(.28, .46, .10), vec3(.48, .64, .20), smoothstep(-.5, .5, u)); }" +
    " if (m == k) return mix(vec3(.25, .115, .065), vec3(.5, .2, .16) + g*.09, in_); return mix(m == t ? mix(vec3(.66, .38, .18), vec3(.50, .245, .10), smoothstep(.2, .62, p.y)) : vec3(.60, .335, .155), vec3(1., .86, .62) - g*.07, in_); }" +
    "void main(){ vec2 q = (gl_FragCoord.xy*2. - r)/min(r.x, r.y); q.y += .03; float ca = cos(a.x), sa = sin(a.x), cb = cos(a.y), sb = sin(a.y); M = mat3(ca, 0., -sa, 0., 1., 0., sa, 0., ca)*mat3(1., 0., 0., 0., cb, sb, 0., -sb, cb);" +
    " float z = 1./s; vec3 o = M*vec3(0., 0., 6.5), d = M*normalize(vec3(q*z, -4.75)); o.y -= j; vec3 col = vec3(.835, .17, .145) - .1*dot(q, q)*.5;" +
    " float B = dot(o, d), C = dot(o, o) - 2.1, D = B*B - C, t = 0.; bool hit = false; vec3 p;" +
    " if (d.y < 0.) { float f = (-.72 - o.y)/d.y; vec3 w = o + d*f; float h = length(w.xz + vec2(.12, .1)); col *= 1. - .62*exp(-pow(max(h - .55, 0.)*2.6, 2.))*step(.02, s); }" +
    " if (D > 0. && s > .02) { t = -B - sqrt(D); float e = -B + sqrt(D); for (int i = 0; i < 90; i++) { p = o + d*t; float h = map(p)*.85; if (h < .0012) { hit = true; break; } t += h; if (t > e) break; } }" +
    " if (hit) { vec2 e = vec2(.004, 0.); vec3 n = normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));" +
    " vec3 L = normalize(M*vec3(-.35, .75, .75)), H = normalize(L - d); float ao = clamp(map(p + n*.09)/.09, 0., 1.)*.55 + clamp(map(p + n*.28)/.28, 0., 1.)*.45, df = max(dot(n, L), 0.), sh = 1., g = .04; for (int i = 0; i < 14; i++) { float h = map(p + n*.01 + L*g); sh = min(sh, 7.*h/g); g += clamp(h, .03, .16); if (h < .001) break; } sh = clamp(sh, 0., 1.);" +
    " vec3 k = skin(p - n*.004); col = k*(vec3(.47, .43, .41) + .13*n.y + .72*df*mix(.35, 1., sh))*mix(.55, 1.08, ao)*(1. + .75*smoothstep(.02, .06, -whole(p))*(1. - sh*df)) + pow(max(dot(n, H), 0.), 38.)*.2*sh; col += k*pow(1. + dot(d, n), 3.)*.16; }" +
    " gl_FragColor = vec4(col, 1.); }";
  function start() {
    gl = canvas.getContext("webgl", { alpha: false }); if (!gl) { box.remove(); return false; }
    var p = gl.createProgram(); [[gl.VERTEX_SHADER, "attribute vec2 v; void main(){ gl_Position = vec4(v, 0., 1.); }"], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { box.remove(); return false; }
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var at = gl.getAttribLocation(p, "v"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    ["r", "a", "s", "j"].forEach(function (k) { u[k] = gl.getUniformLocation(p, k); }); u.b = gl.getUniformLocation(p, "b[0]"); return true;
  }
  function shown() { return dialog ? dialog.open : near; }   // on its own page it is awake while it can be seen
  function wake() { if (!running && shown()) { running = true; was = performance.now(); requestAnimationFrame(frame); } }
  var grow = [0, 0, 0, 0], rest = 0;
  function frame(t) {
    running = false; if (!shown() || !gl) return; var dt = Math.min(.05, (t - was) / 1000 || .016); was = t; var busy = false, i;
    if (!grab) { yaw += vyaw * dt; vyaw *= Math.exp(-dt * 2.4); if (Math.abs(vyaw) > .02) busy = true; }
    if (!calm && idle > 0) { idle -= dt; yaw += dt * .55 * Math.min(1, idle); busy = true; }          // one slow turn when it arrives
    for (i = 0; i < MOST; i++) if (grow[i] > bites[i * 4 + 3] + .002) { bites[i * 4 + 3] += (grow[i] - bites[i * 4 + 3]) * Math.min(1, dt * 9); busy = true; }
    chew = Math.max(0, chew - dt * 3.2); if (chew) busy = true;
    if (Math.abs(want - size) > .004) { size += (want - size) * Math.min(1, dt * 8); busy = true; } else size = want;
    if (n && bites[3] > 2.1) { n = 0; bites.fill(0); grow = [0, 0, 0, 0]; size = 0; want = 0; rest = .55; busy = true; }          // gone
    if (rest > 0) { rest -= dt; busy = true; if (rest <= 0) { want = REST; idle = 2; } }
    var r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5, 760 / Math.max(r.width, r.height, 1)), w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.uniform2f(u.r, w, h); gl.uniform2f(u.a, yaw, tip); gl.uniform1f(u.s, size); gl.uniform1f(u.j, Math.sin(chew * 9.4) * chew * .05); gl.uniform4fv(u.b, bites); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (busy || grab) wake();
  }
  // From a point on the screen to a point on the burger: the same turn as in the shader, then a round burger is close enough.
  function where(cx, cy) {
    var r = canvas.getBoundingClientRect(), m = Math.min(r.width, r.height) / 2 * size, x = (cx - r.left - r.width / 2) / m, y = -(cy - r.top - r.height / 2) / m + .03 / size;
    function turn(v) { var cb = Math.cos(tip), sb = Math.sin(tip), ca = Math.cos(yaw), sa = Math.sin(yaw), Y = v[1] * cb - v[2] * sb, Z = v[1] * sb + v[2] * cb; return [ca * v[0] + sa * Z, Y, -sa * v[0] + ca * Z]; }
    var l = Math.hypot(x, y, 4.75), o = turn([0, 0, 6.5]), d = turn([x / l, y / l, -4.75 / l]), A = 0, B = 0, C = -1, e = [1.05, .85, 1.05], i;
    for (i = 0; i < 3; i++) { A += d[i] * d[i] / e[i] / e[i]; B += o[i] * d[i] / e[i] / e[i]; C += o[i] * o[i] / e[i] / e[i]; }
    var D = B * B - A * C; if (D < 0) return null; var t = (-B - Math.sqrt(D)) / A; return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  }
  function crumbs() {
    if (calm) return; var m = Math.min(box.clientWidth, box.clientHeight) * REST * .4;
    for (var i = 0; i < 14; i++) { var c = document.createElement("i"), a = Math.random() * 6.28, d = m * (.5 + Math.random()), w = 4 + Math.random() * 8; c.className = "crumb"; c.style.cssText = "width:" + w + "px;height:" + w * .8 + "px;background:" + ["#ee6b1c", "#ffdc9e", "#f8b81a", "#7fae35", "#5a1a1c"][i % 5]; box.appendChild(c);
      c.animate([{ transform: "translate(" + Math.cos(a) * d * .5 + "px," + Math.sin(a) * d * .4 + "px)", opacity: 0 }, { opacity: 1, offset: .2 }, { transform: "translate(" + Math.cos(a) * d + "px," + (Math.sin(a) * d * .5 + m * .8) + "px) rotate(" + a * 60 + "deg)", opacity: 0 }], { duration: 700 + Math.random() * 350, delay: 90, easing: "cubic-bezier(.2,.6,.6,1)", fill: "both" }).onfinish = function () { this.effect.target.remove(); }; }
  }
  function take(p) {
    if (!p || n || !want || size < REST * .9) return;
    var l = Math.hypot(p[0], p[1], p[2]) || 1; bites.set([p[0] * 1.02 / l, p[1] * .6, p[2] * 1.02 / l, .1], 0); grow[0] = 2.4; n = 1; chew = calm ? 0 : 1; vyaw = 0; idle = 0; eaten++;
    line.textContent = eaten === 1 ? "That was all of it. Have another." : eaten + " eaten."; crumbs(); wake();
    document.dispatchEvent(new Event("side-played"));
  }
  canvas.addEventListener("pointerdown", function (e) { if (e.button) return; grab = { x: e.clientX, y: e.clientY, yaw: yaw, tip: tip, far: false, t: performance.now(), last: e.clientX }; idle = 0; vyaw = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener("pointermove", function (e) {
    if (!grab) return; var dx = e.clientX - grab.x, dy = e.clientY - grab.y; if (Math.hypot(dx, dy) > 6) grab.far = true; if (!grab.far) return;
    var t = performance.now(), dt = Math.max(8, t - grab.t) / 1000; vyaw = vyaw * .6 - (e.clientX - grab.last) * .011 / dt * .4; grab.t = t; grab.last = e.clientX; yaw = grab.yaw - dx * .011; if (e.pointerType === "mouse") tip = Math.max(-1.1, Math.min(.2, grab.tip - dy * .007)); wake();
  });
  canvas.addEventListener("pointerup", function (e) { var g = grab; grab = null; if (g && !g.far) take(where(e.clientX, e.clientY)); wake(); });
  canvas.addEventListener("pointercancel", function () { grab = null; wake(); });
  canvas.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); vyaw = e.key === "ArrowLeft" ? -2.4 : 2.4; wake(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); var r = canvas.getBoundingClientRect(); take(where(r.left + r.width * (.45 + Math.random() * .1), r.top + r.height * .5)); }
  });
  function open() { if (!shown()) return; if (!gl && !start()) return; idle = 3; wake(); }
  if (dialog) new MutationObserver(open).observe(dialog, { attributes: true, attributeFilter: ["open"] });
  else new IntersectionObserver(function (e) { near = e[e.length - 1].isIntersecting; open(); }).observe(box);
  addEventListener("resize", wake);
})();
