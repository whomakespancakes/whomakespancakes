// Urban Reflections, told by scrolling. Two moving scenes, nothing else on the page moves.
// 1. [data-fold]: the flat mirror sheet folds along the work's own pattern and becomes the photograph.
// 2. [data-room]: a weekday at Dongjak Station passes through the filmed room, one half hour at a time.
// Without WebGL 2, or when less motion is asked for, the page keeps its still pictures and the plain dial.
(function () {
  if (!document.documentElement.classList.contains("cine")) return;   // set in the page's head, so the page has its full height from the start
  var here = document.currentScript.src.replace(/[^/]*$/, "");
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
  var step = function (a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  var mix = function (a, b, t) { return a + (b - a) * t; };

  // How far a tall scene has been scrolled, 0 to 1, eased so that a mouse wheel feels like a camera move.
  function scene(el, draw) {
    var p = null, on = false, last = 0;
    var stage = el.firstElementChild;   // as tall as the screen without a phone's address bar
    function goal() { var r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - stage.offsetHeight)); }
    function tick(now) {
      if (!on) return;
      var g = goal(), dt = Math.min(60, now - last || 16); last = now;
      p = p === null ? g : Math.abs(g - p) < .0002 ? g : p + (g - p) * (1 - Math.exp(-dt / 130));
      draw(p, now); requestAnimationFrame(tick);
    }
    new IntersectionObserver(function (e) { var was = on; on = e[e.length - 1].isIntersecting; if (on && !was) { p = null; requestAnimationFrame(tick); } }).observe(el);
  }

  // ───────── 1. The sheet ─────────
  var fold = document.querySelector("[data-fold]");
  if (fold) fetch(here + "fold.json").then(function (r) { return r.json(); }).then(function (d) { sheet(fold, d); }).catch(function () { fold.classList.add("still"); });

  function sheet(el, d) {
    var canvas = el.querySelector("canvas"), photo = el.querySelector("img"), title = el.querySelector(".lid"), tag = el.querySelector(".cine-tag");
    var gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
    if (!gl) { el.classList.add("still"); return; }

    var NOISE = "float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}" +
      "float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
      // what the projector throws: the crowded colors first, the quiet green and white last
      "vec3 beam(vec2 u,float t,float q){float a=ns(u*vec2(.22,.16)+vec2(t*.11,2.)),b=ns(u*vec2(.17,.24)+vec2(7.,-t*.09));" +
      "vec3 c=mix(vec3(.16,.09,.98),vec3(.99,.08,.72),smoothstep(.22,.78,a));c=mix(c,vec3(.06,.86,.95),smoothstep(.48,.92,b));" +
      "vec3 g=mix(vec3(.50,.95,.06),vec3(.80,.76,1.),smoothstep(.38,.62,a));return mix(c,g,q);}";
    var VIEW = "uniform mat3 turn;uniform vec4 place;uniform float aspect;" + // place: x, y offset, size, camera distance
      "vec4 look(vec3 p){float w=place.w-p.z;return vec4(p.x*place.z*place.w/aspect+place.x*w,p.y*place.z*place.w+place.y*w,(w-place.w)*.02*w,w);}";
    function prog(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
        var o = gl.createShader(s[0]); gl.shaderSource(o, "#version 300 es\nprecision highp float;\n" + s[1]); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
      });
      ["pos", "nor", "uv", "bar"].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
      gl.linkProgram(p); var u = {};
      for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
      return { p: p, u: u };
    }
    var IN = "in vec3 pos;in vec3 nor;in vec2 uv;in vec3 bar;";
    var mirror = prog(IN + VIEW + "out vec3 P,N,B;out vec2 U;void main(){P=turn*pos;N=turn*nor;U=uv;B=bar;gl_Position=look(P);}",
      NOISE + "in vec3 P,N,B;in vec2 U;uniform vec3 lamp;uniform float t,q,lit,flat_,cam;out vec4 o;void main(){" +
      "vec3 n=normalize(N+(vec3(ns(U*2.6),ns(U*2.6+9.),ns(U*2.6+4.))-.5)*mix(.5,.16,flat_));vec3 v=normalize(P-vec3(0,0,cam));if(dot(n,v)>0.)n=-n;" +
      "vec3 r=reflect(v,n),l=normalize(lamp-P);vec3 c=beam(U,t,q);" +
      "float hot=pow(max(dot(r,l),0.),5.),wide=max(dot(n,l),0.);float room=smoothstep(.45,.8,ns(r.xy*2.4+r.z*2.));" +
      "vec3 col=c*(.03+mix(.34,.62,flat_)*wide*wide*wide)*lit+c*room*mix(.75,.12,flat_)*lit+mix(c,vec3(1),.6)*hot*mix(2.6,.5,flat_)*lit;" +
      "vec3 w=fwidth(B),e3=smoothstep(vec3(0),w*1.3,B);float e=1.-min(min(e3.x,e3.y),e3.z);" + // the crease pattern shows while the sheet is flat
      "col+=e*mix(vec3(.10),c*.75+.22,flat_)*(.25+.75*flat_);o=vec4(1.-exp(-col*1.7),1);}");
    // Each facet is a small mirror: follow the projector's ray to the wall, and let its light thin out as it spreads.
    var light = prog(NOISE + IN + VIEW + "uniform vec3 lamp;uniform float wall;out vec2 U;void main(){vec3 P=turn*pos;" +
      "vec3 n=normalize(turn*(nor+(vec3(ns(uv*1.7),ns(uv*1.7+9.),ns(uv*1.7+4.))-.5)*.75));vec3 r=reflect(normalize(P-lamp),n);r.z=-abs(r.z)-.12;" +
      "vec3 w=P+r*((wall-P.z)/r.z);U=uv;gl_Position=look(w);gl_Position.z=0.;}",
      NOISE + "in vec2 U;uniform float t,q,lit;out vec4 o;void main(){vec2 a=dFdx(U),b=dFdy(U);float s=abs(a.x*b.y-a.y*b.x);" +
      "o=vec4(beam(U,t,q)*min(sqrt(s)*5.5,1.)*lit,1);}");
    var QUAD = "in vec3 pos;out vec2 S;void main(){S=pos.xy*.5+.5;gl_Position=vec4(pos.xy,0,1);}";
    var blur = prog(QUAD, "in vec2 S;uniform sampler2D map;uniform vec2 dir;out vec4 o;void main(){vec3 c=texture(map,S).rgb*.2;" +
      "for(int i=1;i<5;i++){float w=.4*exp(-float(i*i)*.14)*.42;c+=(texture(map,S+dir*float(i)).rgb+texture(map,S-dir*float(i)).rgb)*w;}o=vec4(c,1);}");
    var back = prog(QUAD, "in vec2 S;uniform sampler2D map;uniform vec3 paint;uniform float dim;out vec4 o;void main(){vec3 c=texture(map,S).rgb;" +
      "o=vec4(paint*dim+(1.-exp(-c*1.5)),1);}");

    // geometry: every facet cut in 16, so that its light can bend like film
    var raw = Uint8Array.from(atob(d.xyz), function (c) { return c.charCodeAt(0); }), q16 = new Int16Array(raw.buffer), F = d.faces, nf = F.length / 3, K = 4, T = [];
    for (var i = 0; i < K; i++) for (var j = 0; j < K - i; j++) {
      T.push([i, j], [i + 1, j], [i, j + 1]);
      if (j < K - i - 1) T.push([i + 1, j], [i + 1, j + 1], [i, j + 1]);
    }
    var nt = T.length, count = nf * nt, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), bar = new Float32Array(count * 3), cur = new Float32Array(d.points * 3), k = d.scale / 32767;
    T = T.map(function (a) { return [1 - (a[0] + a[1]) / K, a[0] / K, a[1] / K]; });
    for (var f = 0, o = 0; f < nf; f++) for (var s = 0; s < nt; s++, o++) for (var c = 0; c < 3; c++) {
      var v = F[f * 3 + c]; bar[o * 3 + c] = T[s][c]; uv[o * 2] += T[s][c] * q16[v * 3] * k; uv[o * 2 + 1] += T[s][c] * q16[v * 3 + 1] * k;
    }
    function shape(at) {
      var a = Math.min(d.steps - 2, Math.floor(at)), t = at - a, n = d.points * 3, i, f, s, o = 0;
      for (i = 0; i < n; i++) cur[i] = mix(q16[a * n + i], q16[(a + 1) * n + i], t) * k;
      for (f = 0; f < nf; f++) {
        var A = F[f * 3] * 3, B = F[f * 3 + 1] * 3, C = F[f * 3 + 2] * 3;
        var ax = cur[A], ay = cur[A + 1], az = cur[A + 2], bx = cur[B] - ax, by = cur[B + 1] - ay, bz = cur[B + 2] - az, cx = cur[C] - ax, cy = cur[C + 1] - ay, cz = cur[C + 2] - az;
        var nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx, l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (s = 0; s < nt; s++, o += 3) {
          var g = T[s][1], h = T[s][2];
          pos[o] = ax + bx * g + cx * h; pos[o + 1] = ay + by * g + cy * h; pos[o + 2] = az + bz * g + cz * h; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
        }
      }
    }
    function buffer(slot, data, size) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0); return b; }
    var facets = gl.createVertexArray(); gl.bindVertexArray(facets); var bp = buffer(0, pos, 3), bn = buffer(1, nor, 3); buffer(2, uv, 2); buffer(3, bar, 3);
    var quad = gl.createVertexArray(); gl.bindVertexArray(quad); buffer(0, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3);

    var half = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float")), W = 0, H = 0, w = 0, hh = 0;
    var map = [0, 1].map(function () { return { t: gl.createTexture(), f: gl.createFramebuffer() }; });
    function size() {
      var r = Math.min(devicePixelRatio || 1, 2), nw = Math.round(canvas.clientWidth * r), nh = Math.round(canvas.clientHeight * r);
      if (nw === W && nh === H) return;
      W = canvas.width = nw; H = canvas.height = nh; w = Math.max(2, Math.round(canvas.clientWidth / 2)); hh = Math.max(2, Math.round(canvas.clientHeight / 2));
      map.forEach(function (m) {
        gl.bindTexture(gl.TEXTURE_2D, m.t); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, w, hh, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
        [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.t, 0);
      });
    }

    // Where the real mirror hangs in the photograph (share of its width and height), found again at any screen size.
    var SPOT = { x: .866, y: .445, h: .425 };
    function spot() {
      var pw = photo.naturalWidth || 1800, ph = photo.naturalHeight || 1191, cw = canvas.clientWidth, ch = canvas.clientHeight, s = Math.max(cw / pw, ch / ph), px = cw / ch < 1 ? 1 : .5;
      return { x: ((cw - pw * s) * px + SPOT.x * pw * s) / cw * 2 - 1, y: 1 - ((ch - ph * s) * .5 + SPOT.y * ph * s) / ch * 2, h: SPOT.h * ph * s / ch * 2 };
    }

    scene(el, function (p, now) {
      size(); if (!W) return;
      var t = now / 1000, tall = canvas.clientWidth / canvas.clientHeight < 1, asp = W / H, end = spot();
      var folding = step(.04, .62, p), turnY = step(.24, .70, p), shown = step(.70, .84, p);
      title.style.opacity = 1 - step(.05, .20, p); title.style.visibility = p > .2 ? "hidden" : "";
      photo.style.opacity = shown; photo.style.transform = "scale(" + (1 + .05 * step(.80, 1, p)) + ")"; photo.style.objectPosition = tall ? "100% 50%" : ""; photo.style.transformOrigin = (end.x + 1) * 50 + "% " + (1 - end.y) * 50 + "%";
      tag.textContent = shown > .5 ? "The installation" : "Web version"; tag.style.opacity = shown > .5 ? step(.5, 1, shown) : 1 - step(.1, .5, shown);
      if (shown === 1) return;

      shape(clamp(folding * .985 + Math.sin(t * .9) * .012 * step(.08, .3, p)) * (d.steps - 1));
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos); gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor);
      var ry = mix(tall ? -.12 : -.30, -1.02, turnY), rx = mix(tall ? .1 : .16, .02, turnY), cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      var turn = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
      var cam = 26, from = { x: tall ? 0 : .10, y: tall ? -.24 : -.26, s: tall ? asp * 1.86 / 17 : Math.min(1.12 / 9, asp * 1.5 / 17) }, big = Math.sin(Math.PI * step(.1, .72, p)) * (tall ? .10 : .16);
      var place = [mix(from.x, end.x, turnY), mix(from.y, end.y, turnY), mix(from.s, end.h / 7.5, turnY) * (1 + big), cam];
      var lamp = [mix(-3, -13, turnY), mix(3, .5, turnY), mix(17, 9, turnY)], q = step(.42, .68, p), lit = mix(.75, 1, step(.05, .3, p)), glow = step(.06, .3, p);
      function common(g) { gl.useProgram(g.p); gl.uniformMatrix3fv(g.u.turn, false, turn); gl.uniform4fv(g.u.place, place); gl.uniform1f(g.u.aspect, asp); gl.uniform3fv(g.u.lamp, lamp); gl.uniform1f(g.u.t, t + p * 24); gl.uniform1f(g.u.q, q); }

      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, map[0].f); gl.viewport(0, 0, w, hh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      common(light); gl.uniform1f(light.u.wall, -11); gl.uniform1f(light.u.lit, glow); gl.bindVertexArray(facets); if (glow > 0) gl.drawArrays(gl.TRIANGLES, 0, count);
      gl.disable(gl.BLEND); gl.bindVertexArray(quad); gl.useProgram(blur.p);
      [[0, 1, 1.4 / w, 0], [1, 0, 0, 1.4 / hh]].forEach(function (b) { gl.bindFramebuffer(gl.FRAMEBUFFER, map[b[1]].f); gl.bindTexture(gl.TEXTURE_2D, map[b[0]].t); gl.uniform2f(blur.u.dir, b[2], b[3]); gl.drawArrays(gl.TRIANGLES, 0, 3); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(back.p); gl.bindTexture(gl.TEXTURE_2D, map[0].t); gl.uniform3f(back.u.paint, mix(.110, .012, folding), mix(.082, .040, folding), mix(.251, .012, folding)); gl.uniform1f(back.u.dim, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST); common(mirror); gl.uniform1f(mirror.u.lit, lit); gl.uniform1f(mirror.u.flat_, 1 - step(.04, .34, p)); gl.uniform1f(mirror.u.cam, cam);
      gl.bindVertexArray(facets); gl.drawArrays(gl.TRIANGLES, 0, count);
    });
    el.classList.add("live");
  }

  // ───────── 2. The room ─────────
  var room = document.querySelector("[data-room]");
  if (room) (function () {
    var N = 64, crowd = room.dataset.crowd.split(",").map(Number), scale = room.dataset.scale.split(","), canvas = room.querySelector("canvas"), ctx = canvas.getContext("2d", { alpha: false });
    var peak = room.querySelector("img"), clock = room.querySelector("[data-time]"), level = room.querySelector("[data-level]"), dial = room.querySelector("input"), bars = room.querySelectorAll(".cine-bars i"), last = crowd.length - 1;
    // crowding to the filmed frame with that light (frames run from quiet to crowded)
    var KEY = [[8, 0], [20, 3], [35, 5], [50, 8], [62, 11], [95, 24], [100, 25], [112, 29], [118, 31], [143, 40], [150, 42], [170, 54], [176, 56], [188, 62]], pics = [], begun = false, shownAt = -1;
    function frame(n) { for (var i = 1; i < KEY.length - 1 && n > KEY[i][0]; i++); var a = KEY[i - 1], b = KEY[i]; return mix(a[1], b[1], clamp((n - a[0]) / (b[0] - a[0]))); }
    function load() {
      if (begun) return; begun = true; var order = [];
      [8, 4, 2, 1].forEach(function (s) { for (var i = 0; i < N; i += s) if (order.indexOf(i) < 0) order.push(i); });
      (function next() { var i = order.shift(); if (i === undefined) return; var m = new Image(); m.onload = function () { pics[i] = m; next(); }; m.onerror = next; m.src = here + "room/" + String(i).padStart(2, "0") + ".webp"; })();
      setTimeout(function () { for (var j = 0; j < 3; j++) { var i = order.shift(); if (i === undefined) return; (function (i) { var m = new Image(); m.onload = function () { pics[i] = m; }; m.src = here + "room/" + String(i).padStart(2, "0") + ".webp"; })(i); } }, 0);
    }
    new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { load(); o.disconnect(); } }, { rootMargin: "250% 0px" }).observe(room);
    function near(i) { for (var k = 0; k < N; k++) { if (pics[i - k]) return pics[i - k]; if (pics[i + k]) return pics[i + k]; } }
    function paint(m, a) { if (!m) return; var W = canvas.width, H = canvas.height, s = Math.max(W / m.width, H / m.height), x = W < H ? .42 : .5; ctx.globalAlpha = a; ctx.drawImage(m, (W - m.width * s) * x, (H - m.height * s) / 2, m.width * s, m.height * s); }
    dial.addEventListener("input", function () { var r = room.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + toP(+dial.value) * (r.height - room.firstElementChild.offsetHeight), behavior: "auto" }); });
    // the first and last moments hold for a breath
    function toP(i) { return .03 + i / last * .93; }
    scene(room, function (p, now) {
      var r = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      var x = clamp((p - .03) / .93) * last, i = Math.min(last - 1, Math.floor(x)), n = mix(crowd[i], crowd[i + 1], x - i), at = Math.round(x), v = crowd[at];
      // the light sways at the motor's real pace: five moves one way, five back
      var wait = v >= 176 ? 100 : v >= 150 ? 200 : v >= 100 ? 300 : v >= 50 ? 500 : 700;
      var f = Math.max(0, Math.min(N - 1, frame(n) + Math.sin(now / (wait * 10) * Math.PI) * .9)), a = Math.floor(f);
      paint(near(a), 1); if (f > a) paint(near(Math.min(N - 1, a + 1)), f - a); ctx.globalAlpha = 1;
      var top = step(181, 189, n); peak.style.opacity = top; peak.style.transform = "scale(" + (1.06 - .06 * step(181, 194, n)) + ")";
      if (at === shownAt) return; shownAt = at;
      var m = 330 + at * 30, t = String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
      clock.textContent = t; level.textContent = v;
      if (at === last && window.MyPancake) MyPancake.did("day");   // the whole day has passed: the same as moving the dial
      room.style.setProperty("--now", scale[Math.min(20, Math.round(v / 10))]);
      dial.value = at; dial.setAttribute("aria-valuetext", t + ", congestion " + v);
      bars.forEach(function (b, k) { b.className = k === at ? "on" : k < at ? "past" : ""; });
    });
    room.classList.add("live");
  })();
})();
