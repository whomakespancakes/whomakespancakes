// The opening of four side works, told by scrolling. Every scene is drawn in the camera of the work's own photograph,
// so what is drawn ends exactly where the real thing stands, and the photograph takes over.
//   paradox   the shell from the measured drawing is built, breaks open, and hangs in the room
//   floating  the drawn dream floats on the page, the light changes, and it lands in the room
//   follow    a receipt prints, and joins the others on the wall
//   creator   the patterns pass, take on color, and become the picture in the room
// No library. Without WebGL 2, or when less motion is asked for, the page keeps its photograph.
(function () {
  if (!document.documentElement.classList.contains("cine")) return;   // set in the page's head, so the page has its full height from the start
  var here = document.currentScript.src.replace(/[^/]*$/, "");
  // A scene is only alive near the screen: phones allow few drawings at a time.
  document.querySelectorAll("[data-scene]").forEach(function (el) {
    var stop = null;
    new IntersectionObserver(function (e) {
      var near = e[e.length - 1].isIntersecting;
      if (near && !stop) stop = run(el);
      else if (!near && stop) { stop(); stop = null; var c = el.querySelector("canvas"); c.replaceWith(c.cloneNode(false)); }
    }, { rootMargin: "60% 0px" }).observe(el);
  });

  function run(el) {
  var stage = el.firstElementChild, canvas = el.querySelector("canvas"), photo = el.querySelector("img") || { style: {} }, title = el.querySelector(".lid") || { style: {} }, tag = el.querySelector(".cine-tag");
  var gl = canvas.getContext("webgl2", { antialias: true, alpha: false, premultipliedAlpha: false }), dead = false;
  if (!gl) { el.classList.add("still"); return function () {}; }

  // ───────── small tools ─────────
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
  var step = function (a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var mix3 = function (a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
  var sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
  var add = function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; };
  var mul = function (a, k) { return [a[0] * k, a[1] * k, a[2] * k]; };
  var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var unit = function (a) { return mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1)); };
  var hex = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); };
  var rnd = function (i) { var x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
  // rotations as [x, y, z, w]
  function spin(axis, a) { var s = Math.sin(a / 2), u = unit(axis); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)]; }
  function vec(v) { return spin(v, Math.hypot(v[0], v[1], v[2])); }
  function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
  function turn(q, v) { var u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); }
  function qmix(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d));
    var o = Math.acos(d), k = Math.sin(o), x = k < .001 ? 1 - t : Math.sin((1 - t) * o) / k, y = (k < .001 ? t : Math.sin(t * o) / k) * s;
    return [0, 1, 2, 3].map(function (i) { return a[i] * x + b[i] * y; });
  }

  function prog(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, "#version 300 es\nprecision highp float;\n" + s[1]); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    });
    ["pos", "nor", "uv"].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p); var u = {}, set = { 1: "uniform1f", 2: "uniform2fv", 3: "uniform3fv", 4: "uniform4fv" };
    for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var k = gl.getActiveUniform(p, i); u[k.name] = [gl.getUniformLocation(p, k.name), k.type === gl.SAMPLER_2D]; }
    return function (values) {
      gl.useProgram(p); var unitNo = 0;
      for (var k in values) if (u[k]) {
        if (u[k][1]) { gl.activeTexture(gl.TEXTURE0 + unitNo); gl.bindTexture(gl.TEXTURE_2D, values[k]); gl.uniform1i(u[k][0], unitNo++); }
        else if (typeof values[k] === "number") gl.uniform1f(u[k][0], values[k]); else gl[set[values[k].length]](u[k][0], values[k]);
      }
    };
  }
  // A mesh whose points can be sent again every frame.
  function mesh(faces, live) {
    var vao = gl.createVertexArray(), b = [0, 1, 2].map(function () { return gl.createBuffer(); }), ib = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return {
      set: function (pos, nor, uv) {
        gl.bindVertexArray(vao);
        [[pos, 3], [nor, 3], [uv, 2]].forEach(function (d, i) { if (!d[0]) return; gl.bindBuffer(gl.ARRAY_BUFFER, b[i]); gl.bufferData(gl.ARRAY_BUFFER, d[0], live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, d[1], gl.FLOAT, false, 0, 0); });
        return this;
      },
      draw: function (how) { gl.bindVertexArray(vao); gl.drawElements(how === undefined ? gl.TRIANGLES : how, faces.length, gl.UNSIGNED_SHORT, 0); }
    };
  }
  function grid(nu, nv) { var f = []; for (var j = 0; j < nv; j++) for (var i = 0; i < nu; i++) { var a = j * (nu + 1) + i, b = a + nu + 1; f.push(a, b, a + 1, a + 1, b, b + 1); } return f; }
  function sheet(nu, nv, at, live) {   // a surface from a function of u and v; `at` gives the point, the slopes give the normal
    var n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), m = mesh(grid(nu, nv), live);
    m.shape = function (at) {
      for (var j = 0, o = 0; j <= nv; j++) for (var i = 0; i <= nu; i++, o++) { var p = at(i / nu, j / nv); P.set(p, o * 3); U[o * 2] = i / nu; U[o * 2 + 1] = j / nv; }
      var g = function (i, j) { var o = (Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))) * 3; return [P[o], P[o + 1], P[o + 2]]; };
      for (j = 0, o = 0; j <= nv; j++) for (i = 0; i <= nu; i++, o++) N.set(unit(cross(sub(g(i, j + 1), g(i, j - 1)), sub(g(i + 1, j), g(i - 1, j)))), o * 3);
      return m.set(P, N, U);
    };
    if (at) m.shape(at); return m;
  }
  function picture(src, use) {
    var t = gl.createTexture(), m = new Image(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); t.ready = 0;
    m.onload = function () {
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m); gl.generateMipmap(gl.TEXTURE_2D);
      var x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, use || gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, use || gl.CLAMP_TO_EDGE]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); });
      t.ready = 1;
    };
    m.src = src; return t;
  }

  // ───────── the photograph's camera ─────────
  var W = 0, H = 0, cw = 0, ch = 0, tall = false, sharp = 2;
  function size() {
    cw = canvas.clientWidth; ch = canvas.clientHeight; tall = cw < ch;
    var r = Math.min(devicePixelRatio || 1, sharp), w = Math.round(cw * r), h = Math.round(ch * r);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; } gl.viewport(0, 0, W, H);
  }
  // f: focal length, x and y: the point it looks at, w and h: size, all in the photograph's pixels. side: which part a tall screen keeps.
  function camera(f, x, y, w, h, side) {
    var c = { L: null, s: 1, fit: null };
    c.set = function () {
      var s = c.s = Math.max(cw / w, ch / h), k = tall ? side : .5, ox = (cw - w * s) * k, oy = (ch - h * s) / 2;
      c.fit = [cw / (w * s), ch / (h * s), -ox / (w * s), -oy / (h * s)];                     // screen to photograph
      c.L = [2 * s * f / cw, 2 * s * f / ch, -(2 * (ox + s * x) / cw - 1), -(1 - 2 * (oy + s * y) / ch)];
      photo.style.objectPosition = k * 100 + "% 50%";
    };
    c.at = function (nx, ny, z) { return [(nx + c.L[2]) / c.L[0] * z, (ny + c.L[3]) / c.L[1] * z, -z]; };   // a spot on the screen (-1 to 1) at a distance
    c.dot = function (px, py, z) { return [(px - x) / f * z, (y - py) / f * z, -z]; };                       // a spot in the photograph
    c.far = function (share, big) { return big * c.s * f / (share * ch); };                                   // how far something must be to take that share of the screen's height
    return c;
  }
  var VIEW = "uniform vec4 lens,rot;uniform vec3 move;" +
    "vec3 rt(vec3 v){return v+2.*cross(rot.xyz,cross(rot.xyz,v)+rot.w*v);}" +
    "vec4 look(vec3 p){return vec4(lens.x*p.x+lens.z*p.z,lens.y*p.y+lens.w*p.z,-1.002*p.z-.04,-p.z);}";
  // Shapes: two tones from the light, a rim, and rings along the length when `rings` is set.
  var solid = function () {
    return prog("in vec3 pos,nor;in vec2 uv;out vec3 N,P;out vec2 U;uniform float big;" + VIEW + "void main(){P=rt(pos*big)+move;N=rt(nor);U=uv;gl_Position=look(P);}",
      "in vec3 N,P;in vec2 U;uniform vec3 hi,lo,ring,sun;uniform float rings,rim,alpha,glow;out vec4 o;void main(){vec3 n=normalize(N),v=normalize(-P);if(dot(n,v)<0.)n=-n;" +
      "float d=dot(n,normalize(sun))*.5+.5;vec3 c=mix(lo,hi,smoothstep(.08,.95,d));float e=1.-max(dot(n,v),0.);c+=rim*e*e*e*hi;" +
      "if(rings>0.){float r=U.y*rings,w=fwidth(r);float s=1.-smoothstep(.12,.12+max(w,.06),abs(fract(r)-.5)*2.*.5);s=mix(s,.2,clamp(w*1.4-.4,0.,1.));c=mix(c*(1.-.25*glow),ring*(.45+.65*d),s);}" +
      "o=vec4(c,alpha);}");
  };
  // Behind it all: the page's own color, which turns into the empty room.
  var FULL = "in vec3 pos;out vec2 S;void main(){S=vec2(pos.x*.5+.5,.5-pos.y*.5);gl_Position=vec4(pos.xy,0,1);}";
  var full = mesh([0, 1, 2]).set(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]));
  function room(src, zx, zy) {
    var air = picture(here + src), p = prog(FULL, "in vec2 S;uniform sampler2D air;uniform vec4 fit;uniform vec3 wall;uniform float k,zoom;uniform vec2 eye;out vec4 o;void main(){vec2 u=S*fit.xy+fit.zw;u=eye+(u-eye)/zoom;" +
      "vec3 a=texture(air,u).rgb;float d=distance(u,eye);float m=smoothstep(0.,1.,clamp(k*2.1-d*1.1,0.,1.));o=vec4(mix(wall,a,m),1);}");
    return function (cam, wall, k, zoom) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); p({ air: air, fit: cam.fit, wall: wall, k: air.ready ? k : 0, zoom: zoom, eye: [zx, zy] }); full.draw(); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); };
  }

  // Words that belong to a part of the scroll: data-say="from to"
  var words = [].slice.call(el.querySelectorAll("[data-say]")).map(function (e) { var d = e.dataset.say.split(" "); return [e, +d[0], +d[1]]; });
  function say(p) { words.forEach(function (w) { var o = step(w[1], w[1] + .018, p) * (1 - step(w[2] - .018, w[2], p)); w[0].style.opacity = o; w[0].style.visibility = o ? "visible" : "hidden"; }); }

  // How far the scene has been scrolled, 0 to 1, eased so that a mouse wheel feels like a camera move.
  function play(draw, cam, from, to, x, y) {
    var p = null, on = false, last = 0;
    function goal() { var r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - stage.offsetHeight)); }
    function tick(now) {
      if (!on || dead) return;
      var g = goal(), dt = Math.min(60, now - last || 16); last = now;
      p = p === null ? g : Math.abs(g - p) < .0002 ? g : p + (g - p) * (1 - Math.exp(-dt / 130));
      size(); if (W) {
        if (cam) cam.set();
        title.style.opacity = 1 - step(.05, .18, p); title.style.visibility = p > .18 ? "hidden" : "";
        var shown = step(from, to, p); photo.style.opacity = cam ? shown : 0; photo.style.transform = "scale(" + (1 + .05 * step(to, 1, p)) + ")"; photo.style.transformOrigin = x * 100 + "% " + y * 100 + "%";
        tag.textContent = shown > .5 ? "The installation" : "Web version"; tag.style.opacity = shown > .5 ? step(.5, 1, shown) : 1 - step(.1, .5, shown);
        say(p); if (!cam || shown < 1) draw(p, now / 1000, cam);
      }
      requestAnimationFrame(tick);
    }
    new IntersectionObserver(function (e) { var was = on; on = e[e.length - 1].isIntersecting; if (on && !was) { p = null; requestAnimationFrame(tick); } }).observe(el);
    el.classList.add("live");
  }

  var SCENES = {};

  // ───────── The Paradox of Change ─────────
  SCENES.paradox = function () {
    var cam = camera(800, 900, 603.5, 1800, 1207, .49), back = room("paradox-air.webp", .49, .5), paint = solid(), wall = hex("#4326b8");
    var END = { q: vec([-.0059, -2.8383, .0866]), t: [-.0002, -.0781, -2.5564] }, MID = .3319, CAP = .474;   // found from the photograph
    var ring = function (r, y) { return [0, 1, 2, 3, 4, 5].map(function (i) { var a = i * Math.PI / 3; return [r * Math.cos(a), y, r * Math.sin(a)]; }); };
    var A = ring(.1, MID + CAP), B = ring(.5, MID), C = ring(.5, -MID), D = ring(.1, -MID - CAP), rods = [];
    for (var i = 0; i < 6; i++) { var n = (i + 1) % 6, gone = i < 2; rods.push([D[i], D[n], .0], [D[i], C[i], .04], [C[i], C[n], .1, gone], [C[i], B[i], .14], [B[i], B[n], .2, gone], [B[i], A[i], .24], [A[i], A[n], .3]); }
    // one square rod, one unit long
    var cube = mesh([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 10, 9, 11, 12, 13, 14, 14, 13, 15]);
    var bp = [], bn = [];[[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(function (s) { var x = s[0], z = s[1]; [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(function (k) { bp.push(x + z * k[0], k[1], z - x * k[0]); bn.push(x, 0, z); }); });
    var rodP = prog("in vec3 pos,nor;out vec3 N,P;uniform vec3 from,to;uniform float thick;" + VIEW + "void main(){vec3 y=to-from,d=normalize(y),x=normalize(cross(d,vec3(.31,.2,.93))),z=cross(x,d);" +
      "P=rt(from+y*pos.y+(x*pos.x+z*pos.z)*thick)+move;N=rt(x*nor.x+z*nor.z);gl_Position=look(P);}",
      "in vec3 N,P;uniform vec3 hi,lo,warm;uniform float lit;out vec4 o;void main(){vec3 n=normalize(N);float d=dot(n,normalize(vec3(-.4,.7,.6)))*.5+.5;vec3 c=mix(lo,hi,d*d);" +
      "o=vec4(c+warm*lit*max(-n.z,0.)*.5+warm*lit*max(n.x,0.)*.12,1);}");
    cube.set(new Float32Array(bp), new Float32Array(bn));
    // The cocoon's outline: height, middle, half width. The last one is the photograph's; the others follow the drawn shapes.
    var LAST = [[.446, .012, .004], [.29, -.003, .039], [.133, -.031, .089], [-.018, -.049, .182], [-.193, .002, .233], [-.325, .0, .232], [-.482, .0, .217]];
    function outline(list, v) { var k = v * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)), t = k - i; t = t * t * (3 - 2 * t) * .5 + t * .5; return list[i].map(function (x, j) { return mix(x, list[i + 1][j], t); }); }
    var S1 = [[.45, 0, .006], [.3, .03, .05], [.1, -.06, .15], [-.15, .06, .2], [-.34, -.02, .26]], S2 = [[.42, .12, .006], [.26, .06, .07], [.05, .02, .12], [-.2, -.09, .16], [-.38, .04, .22]], S3 = [[.5, -.1, .006], [.33, -.04, .04], [.1, .1, .2], [-.1, .02, .27], [-.42, .0, .13]];
    var cloth = sheet(72, 48, null, true);
    function fabric(p, t) {
      var a = step(.12, .3, p), b = step(.32, .5, p), c = step(.56, .8, p), sway = 1 - c * .8;
      cloth.shape(function (u, v) {
        var x = outline(S1, v), y = outline(S2, v), z = outline(S3, v), e = outline(LAST, v), q = [0, 1, 2].map(function (i) { return mix(mix(mix(x[i], y[i], a), z[i], b), e[i], c); });
        var th = u * Math.PI * 2, tw = (1 - c) * (v * 1.3 + Math.sin(t * .6 + v * 2) * .16), sq = Math.pow(Math.abs(Math.cos(th)), .8) * Math.sign(Math.cos(th));
        var fold = 1 + .05 * Math.sin(th * 5 + v * 5) * v + .035 * Math.sin(th * 9 - v * 7 + 1) * v + sway * .03 * Math.sin(t * 1.1 + th * 2 + v * 4);
        var X = q[2] * sq * fold, Z = q[2] * .62 * Math.sin(th) * fold;
        return [q[1] + X * Math.cos(tw) - Z * Math.sin(tw), q[0] + v * v * .012 * Math.sin(th * 4 + 1), X * Math.sin(tw) + Z * Math.cos(tw)];
      });
    }
    var netP = prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "void main(){U=uv;gl_Position=look(pos+move);}", "in vec2 U;uniform vec3 col;uniform float alpha;uniform vec2 knots;out vec4 o;void main(){vec2 g=U*knots;vec2 d=vec2(g.x+g.y,g.x-g.y),w=fwidth(d);" +
      "vec2 l=1.-smoothstep(vec2(.05),vec2(.05)+w*1.2,abs(fract(d)-.5)*2.*.5);vec2 far=clamp(w*1.6-.5,0.,1.);l=mix(l,vec2(.22),far);o=vec4(col,alpha*max(l.x,l.y));}");
    var nets = [[-.2, -1.1, 2.3, 1.7], [1.1, -1.7, 2.1, 2.4], [-1.9, -.7, 2.0, 1.5]].map(function (n, k) {
      return sheet(60, 24, function (u, v) { var x = (u - .5) * 3.4, s = (1 - v) * 1.0; return [n[0] + x, 1.15 - (1.15 - x * x * .42) * (.35 + .55 * v) - .08 * Math.sin(u * 9 + k), -n[2] + s * .9 - .12 * Math.cos(u * 7 + v * 3)]; });
    });

    play(function (p, t, cam) {
      var dark = step(.30, .62, p), go = step(.34, .80, p), inside = Math.sin(Math.PI * step(.16, .72, p));
      back(cam, wall, step(.30, .74, p) * 1.05, 1 + .25 * (1 - go));
      var z0 = cam.far(tall ? .5 : .72, 1.62), start = cam.at(tall ? .08 : .42, tall ? -.30 : -.12, z0), pos = mix3(start, END.t, go);
      pos[2] = mix(pos[2], -1.25, inside * .55); pos[0] *= 1 - inside * .35; pos[1] = mix(pos[1], .02, inside * .5);
      var q = qmul(qmul(spin([1, 0, 0], .22 * (1 - go)), spin([0, 1, 0], (1 - go) * -3.6 + Math.sin(t * .35) * .10 * (1 - go))), END.q);
      var steel = step(.20, .46, p), lo = mix3([1, 1, 1], hex("#0c0716"), steel), hi = mix3([1, 1, 1], hex("#2c1c5c"), steel), broken = step(.44, .60, p);
      var up = turn(q, [0, 1, 0]);
      fabric(p, t);
      var turnBack = qmul(q, spin([0, 1, 0], mix(1.2, 0, go))), flat_ = qmix(turnBack, spin(cross([0, 1, 0], up), Math.asin(Math.min(1, Math.hypot(up[0], up[2])))), step(.6, .8, p));
      rods.forEach(function (r) {
        var d = step(r[2] * .42 - .12, r[2] * .42, p + .06), a = r[0], b = mix3(r[0], r[1], d); if (d <= 0) return;
        var w = mix(.0028, .0185, steel) * (tall && steel < 1 ? 1.25 : 1), v = { lens: cam.L, rot: q, move: pos, thick: w, hi: hi, lo: lo, warm: hex("#ff3c14"), lit: steel };
        if (r[3] && broken > 0) { var k = mix(.5, .16, broken), m1 = mix3(r[0], r[1], k), m2 = mix3(r[0], r[1], 1 - k); m1[1] += .03 * broken; m2[1] -= .02 * broken; v.from = a; v.to = m1; rodP(v); cube.draw(); v.from = m2; v.to = r[1]; rodP(v); cube.draw(); }
        else { v.from = a; v.to = b; rodP(v); cube.draw(); }
      });
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      paint({ lens: cam.L, big: 1, rot: flat_, move: pos, hi: mix3(hex("#ff6a3a"), hex("#ff5a26"), dark), lo: mix3(hex("#d8301c"), hex("#c4200c"), dark), ring: [0, 0, 0], sun: [-.35, .55, .8], rings: 0, rim: .05, alpha: step(.0, .13, p + .02), glow: 0 }); cloth.draw();
      var net = step(.46, .66, p); if (net > 0) { gl.depthMask(false); nets.forEach(function (n, i) { netP({ lens: cam.L, rot: [0, 0, 0, 1], move: [(i ? i === 1 ? .7 : -.7 : 0) * (1 - go), .9 * (1 - net), .2 * (1 - go)], col: hex("#9a8cff"), alpha: net * .55, knots: [70, 14] }); n.draw(); }); gl.depthMask(true); }
    }, cam, .80, .92, .497, .48);
  };

  // ───────── Floating Between Realities ─────────
  SCENES.floating = function (paper) {   // paper: the drawings the parts leave from (see "rise"); without it they float in from the page
    var F = 1100, cam = camera(F, 858, 526, 1800, 1173, .42), back = room("floating-air.webp", .48, .45), plain = solid(), paint = plain, wall = hex("#ff9a2e");
    var ball = sheet(40, 24, function (u, v) { var a = u * 6.2832, b = v * Math.PI; return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; });
    var hoop = sheet(64, 8, function (v, u) { var a = v * 6.2832, b = u * 6.2832, r = 1 + .034 * Math.cos(b); return [r * Math.cos(a), r * Math.sin(a), .034 * Math.sin(b)]; });
    var TUBE = 220, tube = sheet(12, TUBE, null, true), stand = sheet(12, 60, null, true), M = .001;
    // from the photograph, in its pixels: x, y, radius, distance in mm; then where it starts on the screen (wide, tall) and how near
    var BALLS = [[709, 343, 43, 3500, .30, -.28, .15, -.05, 2600], [1111, 501, 53, 3300, .86, .30, .82, .12, 1500], [509, 678, 103, 2900, .02, -.62, -.62, -.42, 1700], [751, 842, 159, 2740, .60, -.42, .35, -.55, 1500], [1162, 763, 121, 3600, .95, -.85, .95, -.85, 2500]];
    // x, y, long radius, short radius, lean of the long side
    var HOOPS = [[519, 465, 74, 45, 1.5], [558, 355, 55, 9, 1.48], [607, 415, 61, 61, 0], [617, 438, 69, 66, .4], [638, 390, 57, 52, .4], [668, 338, 85, 22, 1.55], [896, 249, 57, 30, 1.42], [957, 268, 59, 19, 1.45], [1024, 287, 65, 62, 0], [1012, 349, 70, 62, 1.5], [960, 426, 78, 41, 1.5], [1013, 447, 88, 62, 1.5], [1232, 259, 71, 70, 0], [1332, 435, 62, 61, 0], [1255, 469, 54, 51, 0], [1203, 578, 62, 36, 1.5], [774, 817, 76, 72, .9]];
    var PATH = [[1447, 588, 2700], [1444, 535, 2690], [1405, 502, 2690], [1362, 530, 2700], [1346, 640, 2700], [1332, 780, 2690], [1312, 900, 2670], [1272, 963, 2650], [1225, 958, 2650], [1180, 905, 2680], [1138, 835, 2740], [1096, 803, 2800], [1052, 832, 2860], [1012, 888, 2900], [972, 890, 2920], [938, 820, 2960], [910, 710, 3010], [882, 632, 3060], [856, 660, 3120], [842, 760, 3200], [800, 850, 3300]];
    function along(list, v) {   // a smooth line through the points
      var k = v * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)), t = k - i, a = list[Math.max(0, i - 1)], b = list[i], c = list[i + 1], d = list[Math.min(list.length - 1, i + 2)];
      return [0, 1, 2].map(function (j) { return .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); });
    }
    function pipe(m, n, r, line) {
      var P = [], i; for (i = 0; i <= n; i++) P.push(line(i / n));
      var side = [0, 0, 1], X = [], Y = [];
      for (i = 0; i <= n; i++) { var d = unit(sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)])), x = unit(sub(side, mul(d, side[0] * d[0] + side[1] * d[1] + side[2] * d[2]))); side = x; X.push(x); Y.push(cross(d, x)); }
      m.shape(function (u, v) { var i = Math.round(v * n), a = u * 6.2832; return add(P[i], add(mul(X[i], Math.cos(a) * r), mul(Y[i], Math.sin(a) * r))); });
    }
    var fenceP = prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "void main(){U=uv;gl_Position=look(rt(pos)+move);}", "in vec2 U;uniform vec3 col;uniform float alpha;uniform vec2 knots;out vec4 o;void main(){vec2 g=U*knots,w=fwidth(g);vec2 l=1.-smoothstep(vec2(.03),vec2(.03)+w*1.2,abs(fract(g+.5)-.5));o=vec4(col,alpha*max(l.x,l.y));if(o.a<.02)discard;}");
    var RAIL = [[600, 0, 3350], [612, 0, 3050], [760, 0, 3250], [900, 0, 3500], [1000, 0, 3150], [1080, 0, 3050], [1160, 0, 3000], [1215, 0, 3150], [1195, 0, 3300]];
    var fence = sheet(80, 6, function (u, v) { var a = along(RAIL, u), b = cam.dot(a[0], 526, a[2] * M); return [b[0], (-1.17 + .52 * (1 - v)), b[2]]; });
    var screen = sheet(1, 1, function (u, v) { return [(u - .5), (.5 - v), 0]; }), shown = picture(here + "../img/floating-step-3.webp");
    var padP = prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "uniform vec2 big;void main(){U=uv;gl_Position=look(pos*vec3(big,1.)+move);}", "in vec2 U;uniform sampler2D map;uniform float alpha;out vec4 o;void main(){vec2 e=abs(U-.5);vec3 c=e.x>.46||e.y>.44?vec3(.02,.01,.05):texture(map,U).rgb*1.25;o=vec4(c,alpha);}");
    var ends = HOOPS.map(function (h, i) { var z = Math.min(4000, Math.max(2500, 255 * F / h[2])) * M; if (i === 16) z = 2.33; return { r: h[2] * z / F, z: z, q: qmul(spin([0, 0, 1], -h[4]), spin([1, 0, 0], (i % 2 ? 1 : -1) * Math.acos(Math.min(1, h[3] / h[2])))) }; });

    if (paper) paint = paper.paint;
    play(function (P, t, cam) {
      var p = paper ? clamp((P - paper.at) / (.86 - paper.at)) : P, seen = 1;   // P is the scroll, p the flight
      var night = step(.34, .60, p), loose = 1 - step(.5, .82, p);
      if (paper) paper.begin(P, p);
      back(cam, wall, (paper ? step(.10, .50, p) : step(.30, .64, p)) * 1.1, 1 + .35 * (1 - step(.2, .8, p)));
      if (paper) { night = step(.14, .50, p); paper.pipe = pipe; paper.set(P, p, t, cam); paper.draw(P, p, t, cam, night); seen = paper.seen(); if (seen <= 0) { paper.end(); return; } }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      function fly(end, start, i) {   // each leaves in its own time, swings past the camera and lands
        var a = paper ? .20 * rnd(i + 40) : -.02 + .14 * rnd(i + 40), e = step(a, a + .66, p), q = mix3(start, end, e), s = Math.sin(Math.PI * e) * (paper ? .35 : 1), w = 6.28 * rnd(i + 9), loose = paper ? Math.min(1, e * 4) * (1 - e) : 1 - step(.5, .82, p);
        return { p: [q[0] + s * .55 * Math.cos(w + e * 3) + loose * .05 * Math.sin(t * .5 + w), q[1] + s * .42 * Math.sin(w + e * 3) + loose * .06 * Math.sin(t * .7 + w * 2), q[2] + s * .55], e: e };
      }
      var sun = [-.25, .75, .6];
      BALLS.forEach(function (b, i) {
        var from = paper && paper.ball(i), end = cam.dot(b[0], b[1], b[3] * M), r = b[2] * b[3] * M / F, f = fly(end, from ? from.p : cam.at(b[tall ? 6 : 4], b[tall ? 7 : 5], b[8] * M * (tall ? 1.7 : 1.25)), i);
        if (from) r = mix(from.r, r, f.e);
        paint({ lens: cam.L, big: r, rot: spin([.3, 1, .2], t * .1), move: f.p, hi: mix3(hex(from ? "#ffc84a" : "#ff8fa0"), hex("#ff8a14"), night), lo: mix3(hex(from ? "#ff7a10" : "#f0264a"), hex(i > 2 ? "#c23a4e" : "#a03a12"), night), ring: [0, 0, 0], sun: sun, rings: 0, rim: mix(.10, .02, night), alpha: seen, glow: 0, seed: i * 2.3 }); ball.draw();
      });
      HOOPS.forEach(function (h, i) {
        var d = ends[i], a = rnd(i + 70), b = rnd(i + 90), sx = tall ? a * 2.2 - 1.1 : mix(-.05, 1.15, a), sy = tall ? mix(-.95, .12, b) : mix(-1, .62, b); if (!tall && sx < .4 && sy > -.1) sy -= .7;
        var from = paper && paper.hoop(i), f = fly(cam.dot(h[0], h[1], d.z), from ? from.p : cam.at(sx, sy, (tall ? 2.6 : 1.9) + rnd(i + 5) * 1.6), i + 10), q = qmul(spin([rnd(i) - .5, 1, rnd(i + 3) - .5], (1 - f.e) * 5 + Math.sin(t * .5 + i) * .14 * loose), d.q); if (from) q = qmix(from.q, d.q, step(0, .8, f.e));
        paint({ lens: cam.L, big: from ? mix(from.r, d.r, f.e) : d.r, rot: q, move: f.p, hi: mix3(hex("#c8ff3a"), hex("#2ff0c0"), night), lo: mix3(hex("#4fae12"), hex("#0a8f86"), night), ring: [0, 0, 0], sun: sun, rings: 0, rim: 0, alpha: seen, glow: 0, kind: 2 }); hoop.draw();
      });
      // the tube is a loose loop first, and uncoils into its place
      var e = step(.02, .74, p), z = tall ? 2.6 : 2.0;
      var lay = paper ? function (m, n, r, line) { paper.tubeLine.shape(line); } : pipe, wide = paper ? mix(paper.wide(), .083, e) : .083;
      lay(tube, TUBE, paper ? mix(paper.wide(), .083, e) : .083, function (v) {
        var a = along(PATH, v), end = cam.dot(a[0], a[1], a[2] * M), w = v * 11 + .6 + t * .12 * loose, s = paper ? paper.tube(v) : tall ? cam.at(.1 + .62 * Math.cos(w * .55), -.42 + .34 * Math.sin(w) , z + .5 * Math.sin(w * .8)) : cam.at(.56 + .38 * Math.cos(w * .55), -.34 + .42 * Math.sin(w), z + .5 * Math.sin(w * .8));
        var k = step(0, 1, clamp(e * 1.5 - (1 - v) * .5)), m = mix3(s, end, k); m[2] += Math.sin(Math.PI * k) * (paper ? .12 : .35); return m;
      });
      var skin = { lens: cam.L, big: 1, rot: [0, 0, 0, 1], move: [0, 0, 0], hi: mix3(hex("#6f90ff"), hex("#1d1072"), night), lo: mix3(hex("#2341c4"), hex("#070322"), night), ring: mix3(hex("#c4d4ff"), hex("#4334d2"), night), sun: sun, rings: 118, rim: 0, alpha: seen, glow: night };
      if (paper) skin.ring = mix3(skin.hi, skin.ring, step(.1, .4, p));
      if (paper) { skin.big = wide; paper.hose(skin); skin.big = 1; } else { paint(skin); tube.draw(); }
      var come = step(.52, .70, p); if (come > 0) {
        pipe(stand, 60, .07, function (v) { var a = cam.dot(760, mix(478, 830, v), 3.55); return a; }); skin.rings = 32; skin.alpha = come; plain(skin); stand.draw();
        var s = cam.dot(761, 447, 3.5); padP({ lens: cam.L, rot: [0, 0, 0, 1], move: s, big: [.217, .147], map: shown, alpha: come }); screen.draw();
        gl.disable(gl.CULL_FACE); fenceP({ lens: cam.L, rot: [0, 0, 0, 1], move: [0, 0, 0], col: hex("#38e6a0"), alpha: come * .85, knots: [46, 6] }); fence.draw();
      }
      if (paper) { paper.after(P, p, t, cam); paper.end(); }
    }, cam, .82, .93, .5, .5);
  };

  // ───────── Follow Receipt ─────────
  SCENES.fall = function () { SCENES.follow(true); };
  SCENES.follow = function (fall) {
    var cam = camera(3229, 900, 576, 1800, 1152, .13), back = room("follow-air.webp", .25, .4), wall = hex("#e3e3e0"), WIDE = .0905, LONG = WIDE * 1063 / 591;
    var END = { q: vec([.1222, .7076, .0454]), t: [-.7796, .2727, -5.6302] }, HIGH = 1.4302;   // the poster, found from the photograph
    var maps = [picture(here + "../img/follow-receipt.webp"), picture(here + "../img/follow-refund.webp")], words = picture(here + "follow-poster.webp");
    var slip = sheet(1, 24, function (u, v) { return [u - .5, v, 0]; }), card = sheet(1, 1, function (u, v) { return [u - .5, .5 - v, 0]; });
    // a strip of paper, bent once along its length. `cut` hides what is still inside the slot.
    var paper = prog("in vec3 pos;in vec2 uv;out vec2 U;out vec3 N,P;out float Y;" + VIEW + "uniform vec2 big;uniform float bend,lift;void main(){float v=pos.y,c=bend*max(v-.35,0.)/.65,L=.65*big.y;U=uv;" +
      "float k=abs(bend)<.001?.001:bend;float y=min(v,.35)*big.y+(v>.35?L*sin(c)/k:0.),z=v>.35?L*(1.-cos(c))/k:0.;vec3 p=vec3(pos.x*big.x,-y,z+lift);P=rt(p)+move;N=rt(vec3(0,sin(c),cos(c)));Y=P.y;gl_Position=look(P);}",
      "in vec2 U;in vec3 N,P;in float Y;uniform sampler2D map;uniform float cut,shade;uniform vec3 tint;out vec4 o;void main(){if(Y>cut)discard;if(shade>0.){vec2 e=smoothstep(vec2(0),vec2(.1,.05),U)*smoothstep(vec2(0),vec2(.1,.05),1.-U);o=vec4(.05,.05,.08,shade*e.x*e.y);return;}" +
      "vec3 n=normalize(N);if(n.z<0.)n=-n;float d=max(dot(n,normalize(vec3(-.25,.55,.8))),0.);vec3 c=gl_FrontFacing?texture(map,U).rgb:vec3(.97);o=vec4(c*tint*(.80+.25*d),1);}");
    var plate = prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "uniform vec2 big;void main(){U=uv;gl_Position=look(rt(pos*vec3(big,1.))+move);}",
      "in vec2 U;uniform sampler2D map;uniform vec3 wall,tint;uniform float k,slot,ratio;out vec4 o;void main(){if(slot>0.){vec2 p=(U-.5)*vec2(ratio,1.);float d=length(max(abs(p)-vec2(ratio*.5-.22,.28),0.))-.16;float a=1.-smoothstep(-.01,.03,d);float s=1.-smoothstep(0.,.03,max(abs(p.x)-ratio*.41,abs(p.y+.02)-.05));" +
      "float sh=(1.-smoothstep(-.05,.22,length(max(abs(p-vec2(0.,.06))-vec2(ratio*.5-.3,.2),0.))-.1))*.25;vec3 c=mix(vec3(.98)-.05*U.y,vec3(.08),s);o=vec4(mix(vec3(.2),c,a),max(a,sh)*slot);return;}" +
      "o=vec4(mix(wall,texture(map,U).rgb*tint,k),k);}");
    // where the slips hang on the real poster: middle x, y (of 700 x 1000), lean in degrees, 1 for a refund
    var HANG = "60 385 3 0,122 378 5 0,205 390 4 0,262 383 2 0,310 392 3 0,362 385 4 0,418 390 2 0,470 392 6 0,522 385 1 0,572 405 6 0,624 395 0 1,50 482 5 0,115 478 2 0,170 478 6 0,245 480 -4 0,298 484 4 0,335 505 10 0,382 440 2 0,432 445 5 0,505 455 3 1,545 485 6 0,610 475 1 0,160 520 10 0,112 545 4 0,210 550 12 0,275 562 3 1,378 535 4 0,430 540 7 0,480 515 3 0,515 515 6 0,575 530 3 0,637 570 4 0,48 580 -13 0,178 590 12 0,145 625 14 1,225 610 -4 0,330 585 3 0,410 625 0 1,465 620 4 0,545 590 24 0,585 610 4 0,75 660 -8 1,292 650 14 0,352 640 3 1,520 665 -2 0,638 650 4 1,165 700 -7 0,215 695 2 1,275 700 18 0,330 700 4 0,375 715 14 0,450 700 3 0,600 730 4 0,105 755 14 0,350 750 5 0,496 760 2 1,560 780 10 0,628 755 3 0,172 760 -5 0,300 780 9 1,245 770 -3 0,400 790 6 0,455 795 -2 0,90 825 17 0,520 845 5 0,575 850 10 1,618 845 8 0,315 825 -26 0,265 850 -5 0,478 895 -1 0,377 880 2 0".split(",").map(function (s) { return s.split(" ").map(Number); });
    var MINE = HANG.length - 1;   // the last one on the wall is the one you saw printing

    if (fall) return play(function (p, t, cam) {
      photo.style.opacity = 1 - step(.02, .11, p);
      var sf = cam.s * 3229, go = step(.10, .92, p), me = HANG[MINE], spot = [me[0] / 700 - .5, (.5 - me[1] / 1000) * HIGH, 0], near = sf * WIDE / (Math.min(cw, ch) * (tall ? .74 : .46));
      var z = Math.exp(mix(Math.log(-END.t[2]), Math.log(near), go)), Q = qmix(END.q, [0, 0, 0, 1], step(0, .9, go)), aim = add(turn(Q, spot), END.t), seen = [aim[0] / -aim[2], aim[1] / -aim[2]], mid = cam.at(0, 0, 1);
      var at = [mix(seen[0], mid[0], step(0, .8, go)) * z, mix(seen[1], mid[1], step(0, .8, go)) * z, -z], T = sub(at, turn(Q, spot)), tone = mix3([.86, .865, .89], [1, 1, 1], go);
      back(cam, wall, 1.2 * (1 - step(.12, .5, p)), 1 + .4 * go);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false); plate({ lens: cam.L, rot: Q, move: T, big: [1, HIGH], map: words, wall: wall, tint: [.775, .785, .825], k: words.ready ? 1 - step(.2, .6, p) : 0, slot: 0, ratio: 1 }); card.draw(); gl.depthMask(true);
      HANG.forEach(function (h, i) {
        var my = i === MINE, c = [h[0] / 700 - .5, (.5 - h[1] / 1000) * HIGH, .002 + i * .0011], start = my ? 9 : .16 + .46 * rnd(i + 11) * (1 - .35 * h[1] / 1000), e = Math.max(0, p - start) / .24, loose = step(0, .25, e);
        var lean = h[2] * (my ? 1 - step(.3, .9, p) : 1) * -Math.PI / 180 + (my ? Math.sin(t * .9) * .012 * go : loose * (rnd(i) - .5) * 1.6), a = spin([0, 0, 1], lean), top = turn(spin([0, 0, 1], h[2] * -Math.PI / 180), [0, LONG / 2 * .74, 0]);
        if (e > 2.4) return;
        var drop = [Math.sin(e * 7 + i) * .10 * e, -e * e * .85, Math.sin(Math.min(1, e) * 2) * (.05 + .16 * rnd(i + 4))], q = qmul(Q, qmul(a, spin([1, .35 * (rnd(i + 2) - .5), 0], e * (1.5 + 3 * rnd(i + 6)))));
        var m = add(turn(Q, add(add(c, top), drop)), T), v = { lens: cam.L, rot: q, move: m, big: [WIDE, LONG], bend: my ? mix(.5, .35, go) + Math.sin(t * 1.1) * .05 : .28 + .25 * rnd(i + 8) + loose * .9, lift: 0, map: maps[h[3]], cut: 99, shade: 0, tint: tone };
        if (e < .1) { v.shade = .34 * (1 - e * 10); v.move = add(m, turn(Q, [.004, -.004, -.0008])); gl.depthMask(false); paper(v); slip.draw(); gl.depthMask(true); v.shade = 0; v.move = m; }
        paper(v); slip.draw();
      });
    }, cam, 9, 10, .24, .5);

    // The hand is a draft: the slips it passes lift from the wall.
    var GUST = HANG.map(function () { return 0; }), hand = [9, 9], was = [9, 9], wind = 0, then = 0;
    stage.addEventListener("pointermove", function (e) { var r = stage.getBoundingClientRect(); hand = [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; }, { passive: true });
    function draft(i, m, dt) {
      var z = -m[2], x = (cam.L[0] * m[0] / z - cam.L[2] - hand[0]) * cw / ch, y = cam.L[1] * m[1] / z - cam.L[3] - hand[1], g = Math.max(0, 1 - Math.hypot(x, y) / .42);
      GUST[i] += (Math.sqrt(g) * wind - GUST[i]) * (1 - Math.exp(-dt * (Math.sqrt(g) * wind > GUST[i] ? 14 : 2.2))); return GUST[i];
    }
    // First the question, while the printer waits. The tap on FOLLOW starts it.
    var ASKED = .36, tap = el.querySelector("[data-tap]");
    if (tap) tap.onclick = function () { scrollTo({ top: el.getBoundingClientRect().top + scrollY + .53 * (el.offsetHeight - stage.offsetHeight), behavior: "smooth" }); };
    play(function (p, t, cam) {
      if (tap) { tap.classList.toggle("on", p > .325); tap.style.setProperty("--tap", step(.30, .325, p) * (1 - step(.325, .35, p))); }
      p = clamp((p - ASKED) / (1 - ASKED));
      var pull = step(.48, .84, p), sf = cam.s * 3229;
      // the camera stands close to the wall, then steps back to where the photograph was taken
      var near = sf * (tall ? .62 : .95) / cw, mid = [-.0, -(HIGH / 2 - .62 * HIGH), 0], T0 = [-mid[0] + cam.at(0, 0, near)[0], mid[1] * -1 - .0 + cam.at(0, 0, near)[1], -near];
      var z = -Math.exp(mix(Math.log(near), Math.log(-END.t[2]), pull)), at = clamp((-z - near) / (-END.t[2] - near)), T = mix3(T0, END.t, at), Q = qmix([0, 0, 0, 1], END.q, step(.1, 1, pull)); T[2] = z;
      var paperTone = mix3([1, 1, 1], [.86, .865, .89], step(.3, 1, pull)), moved = Math.min(1, Math.hypot(hand[0] - was[0], hand[1] - was[1]) * 9); dt_ = Math.min(.05, Math.max(.001, t - then)); then = t; was = hand; wind = Math.max(wind * Math.exp(-3 * dt_), moved);
      back(cam, wall, step(.62, .84, p) * 1.1, 1 + .3 * (1 - pull));
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false); plate({ lens: cam.L, rot: Q, move: T, big: [1, HIGH], map: words, wall: wall, tint: [.775, .785, .825], k: words.ready ? step(.50, .72, p) : 0, slot: 0, ratio: 1 }); card.draw(); gl.depthMask(true);
      function place(h, i) { var c = [h[0] / 700 - .5, (.5 - h[1] / 1000) * HIGH, .002 + i * .0011], a = spin([0, 0, 1], h[2] * -Math.PI / 180), top = turn(a, [0, LONG / 2 * .74, 0]); return { p: add(turn(Q, add(c, top)), T), q: qmul(Q, a) }; }
      // the slot, and the receipt that comes out of it
      var zz = cam.far(tall ? .50 : .64, LONG), sx = tall ? .12 : .44, sy = tall ? .20 : .56, slot = cam.at(sx, sy, zz), out = step(.0, .30, p) * .76 + .24, away = step(.27, .36, p);
      HANG.forEach(function (h, i) {
        var my = i === MINE, end = place(h, i), a = my ? .33 : .30 + .30 * (i / MINE) * .9 + .02 * rnd(i), e = step(a, a + (my ? .36 : .15), p); if (!my && e <= 0) return;
        var s, q0, bend = my ? .5 : mix(1.2, .28 + .25 * rnd(i + 8), e), cut = 99;
        if (my) { s = [slot[0], slot[1] + LONG * (1 - out), slot[2]]; q0 = spin([1, 0, 0], .0); bend = mix(.55 + .08 * Math.sin(t * 1.2), .3, e); cut = e > 0 ? 99 : slot[1]; }
        else { s = cam.at((rnd(i + 20) * 2 - 1) * 1.1, 1.5 + rnd(i + 30) * .7, near * (.28 + .3 * rnd(i + 50))); q0 = qmul(spin([rnd(i) - .5, rnd(i + 1) - .5, rnd(i + 2) - .5], 2.2 + rnd(i + 3) * 3), [0, 0, 0, 1]); }
        var m = mix3(s, end.p, e), q = qmix(q0, end.q, my ? step(.0, .9, e) : e); if (my) { m[0] += Math.sin(Math.PI * e) * -.01; q = qmul(q, spin([1, 0, 0], Math.sin(Math.PI * e) * .5)); } else m[2] += Math.sin(Math.PI * e) * near * .12;
        var lift_ = draft(i, m, dt_); if (lift_ > .002) { bend += lift_ * (1.5 + .35 * Math.sin(t * 13 + i * 2)); q = qmul(q, qmul(spin([0, 0, 1], lift_ * Math.sin(t * 8 + i) * .16), spin([1, 0, 0], -lift_ * .35))); }
        var v = { lens: cam.L, rot: q, move: m, big: [WIDE, LONG], bend: bend, lift: 0, map: maps[h[3]], cut: cut, shade: 0, tint: paperTone };
        if (e > .55) { v.shade = .34 * step(.55, 1, e); v.move = add(m, turn(Q, [.004, -.004, -.0008])); gl.depthMask(false); paper(v); slip.draw(); gl.depthMask(true); v.shade = 0; v.move = m; }
        paper(v); slip.draw();
      });
      if (away < 1) { gl.disable(gl.DEPTH_TEST); plate({ lens: cam.L, rot: [0, 0, 0, 1], move: [slot[0], slot[1] + LONG * (.045 + away * .9), slot[2]], big: [WIDE * 1.42, LONG * .16], map: words, wall: wall, tint: [1, 1, 1], k: 1, slot: 1 - step(.6, 1, away), ratio: WIDE * 1.42 / (LONG * .16) }); card.draw(); gl.enable(gl.DEPTH_TEST); }
    }, cam, .905, .962, .24, .5);
  };

  // ───────── Be The Creator ─────────
  SCENES.creator = function () {
    var plan = picture(here + "../img/creator-hero.webp"), art = picture(here + "../img/creator-picture.webp", gl.MIRRORED_REPEAT), eye = [0, 0];
    addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") eye = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; }, { passive: true });
    var P = prog(FULL, "in vec2 S;uniform sampler2D plan,art;uniform vec2 r,look;uniform float go,t,burst,swirl,melt,hue,back,first;uniform vec3 wall;uniform vec4 box;out vec4 o;" +
      "float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}" +
      "float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
      "float ring(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,n),b=mod(i.x+1.,n);return mix(mix(h(vec2(a,i.y)),h(vec2(b,i.y)),f.x),mix(h(vec2(a,i.y+1.)),h(vec2(b,i.y+1.)),f.x),f.y);}" +
      "float open(float k,float d){return smoothstep(k*3.2-.25,k*3.2-.75,d+.0)*step(.0001,k);}" +
      "void main(){vec2 q=(S-.5)*vec2(r.x/r.y,-1.)*2.;q/=min(1.,r.x/r.y*1.25);" +
      "vec2 c=q-look;float l=length(c),a=atan(c.y,c.x)/6.2832,d=log(max(l,.0005));" +
      // 1 the corridor: frames inside frames
      "float tw=go*.10;vec2 k=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*c;float m=log(max(max(abs(k.x),abs(k.y)),.0005))*3.4-go*5.-t*.10,w=fwidth(m);float A=mix(smoothstep(-w,w,abs(fract(m)-.5)-.25),.5,smoothstep(.5,1.4,w));" +
      // 2 the burst: light running outward
      "float z=1.2*d-go*4.-t*.12;float B=ring(vec2(a*220.+220.,z*.9),220.)*.6+ring(vec2(a*90.+90.,z*.6+4.),90.)*.6;B=pow(smoothstep(.42,1.02,B),1.5)*smoothstep(-3.6,-.4,d)*1.5;" +
      // 3 the swirl: star trails
      "float Rn=l*26.;float s=a*14.+14.+go*1.6*(1.+h(vec2(floor(Rn),3.)))+t*.06;float C=ring(vec2(s,floor(Rn)),14.);C=smoothstep(.55,.95,C)*(.45+.55*h(vec2(floor(Rn),9.)))*smoothstep(.5,.2,abs(fract(Rn)-.5))*1.25;" +
      // 4 it melts
      "vec2 u=q*1.15+go*.25;vec2 e=vec2(ns(u*1.3+t*.05),ns(u*1.3+7.-t*.04));vec2 g=vec2(ns(u*1.7+e*3.2),ns(u*1.7+e*3.2+3.));float n=ns(u*1.1+g*3.6);float D=smoothstep(.2,.8,n)*.75+.25*smoothstep(.02,.0,abs(fract(n*5.)-.5)-.42);" +
      "float v=A;v=mix(v,B,open(burst,l));v=mix(v,C,open(swirl,l));v=mix(v,D,open(melt,l));" +
      "vec3 col=mix(mix(wall,vec3(.015),smoothstep(.0,.55,burst+first*.5)),vec3(1),v*mix(.13,1.,first));" +
      // 5 and takes on the visitor's color
      "vec2 bu=(S-.5)*vec2(r.x/r.y,1.)*.8+.5;vec2 still=(g-.5)*(1.-smoothstep(.35,1.,hue))*.55;vec3 paint=texture(art,bu+still).rgb*1.12;col=mix(col,paint,open(hue,l+.35*(n-.5)));" +
      // 6 the camera steps back and the picture hangs in the room
      "vec2 pu=box.xy+(S-.5)*box.zw;if(back>0.){vec2 lo=vec2(.3195,.1865),hi=vec2(.6935,.7975);vec2 i=(pu-lo)/(hi-lo);bool in_=i.x>0.&&i.x<1.&&i.y>0.&&i.y<1.;bool on=pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.;" +
      "vec3 ph=on?texture(plan,pu).rgb:wall;vec3 same=texture(art,vec2((i.x-.5)*1.24*.8*1.,(i.y-.5)*.8)+.5).rgb*1.12;same=mix(col,same,smoothstep(.0,.35,back));col=in_?mix(same,ph,smoothstep(.45,.95,back)):ph;}" +
      "o=vec4(col,1);}"), wall = hex("#7c2450"), lx = 0, ly = 0;
    play(function (p, t) {
      lx += (eye[0] * .22 - lx) * .05; ly += (eye[1] * .16 - ly) * .05;
      var back = plan.ready ? step(.72, .93, p) : 0, center = 1 - step(.5, .66, p), asp = cw / ch, PH = 1793 / 874;
      // from inside the middle picture out to the whole room; a tall screen keeps the whole width
      var lo = [.374, .611], cover = asp > PH ? [1, PH / asp] : [asp / PH, 1], end = tall ? [.84, .84 * PH / asp] : cover, k0 = Math.min(lo[0] / end[0], lo[1] / end[1]) * .97, k = Math.exp(Math.log(k0) * (1 - back)), mx = mix(.5065, .5, back), my = mix(.492, .5, back);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      P({ plan: plan, art: art, r: [W, H], look: [(lx + (tall ? .1 : .5) * (1 - step(.06, .3, p))) * center, (ly - (tall ? .35 : .08) * (1 - step(.06, .3, p))) * center], go: p * 5, t: t, first: step(.07, .18, p), burst: step(.16, .32, p), swirl: step(.30, .45, p), melt: step(.44, .58, p), hue: art.ready ? step(.55, .72, p) : 0, back: back, wall: wall, box: [mx, my, end[0] * k, end[1] * k] });
      full.draw();
      if (back > .5) { tag.textContent = "The installation"; tag.style.opacity = step(.6, 1, back); } else { tag.textContent = "Web version"; tag.style.opacity = 1 - step(.1, .4, back); }
    }, null, .9, .99, .5, .5);
  };

  // more scenes, from their own file
  if (window.SideScenes) window.SideScenes(SCENES, {
    gl: gl, el: el, photo: photo, here: here, clamp: clamp, step: step, mix: mix, mix3: mix3, sub: sub, add: add, mul: mul, cross: cross, unit: unit, hex: hex, rnd: rnd, spin: spin, vec: vec, qmul: qmul, turn: turn, qmix: qmix,
    prog: prog, mesh: mesh, grid: grid, sheet: sheet, picture: picture, camera: camera, VIEW: VIEW, FULL: FULL, full: full, solid: solid, room: room, play: play, sharp: function (v) { sharp = v; },
    size: function () { return { W: W, H: H, w: cw, h: ch, tall: tall }; }
  });
  try { SCENES[el.dataset.scene](); } catch (e) { el.classList.add("still"); if (window.console) console.error(e); }
  return function () { dead = true; var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); };
  }
})();
