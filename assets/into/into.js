// Step into the painting: a small web version of Beyond Frame.
// The visitor's camera picture is cut out, repainted and placed between the layers of Sisley's painting.
// Everything runs in this browser; no picture leaves it.
(function () {
  var dialog = document.getElementById("into");
  if (!dialog) return;
  var base = new URL(".", document.currentScript.src).href, img = new URL("../img/", base).href;
  var canvas = dialog.querySelector("canvas"), say = dialog.querySelector(".into-say"), snap = dialog.querySelector(".into-snap"), print = dialog.querySelector(".into-print");
  var W = 1638, H = 1136; // The painting's own size; all positions below are in its pixels.
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var gl, art, programs, ready, frame = 0, last = 0, open = false;
  var view = { x: 0, y: 0, w: W, h: H };

  // ── Weather: raise a hand and the sky moves on to the next one ──
  var SKIES = [
    { sky: [1, 1, 1], amount: 0, light: [1, 1, 1] },
    { sky: [1.12, .80, .82], amount: .85, light: [1.04, .93, .93] },
    { sky: [1.2, .92, .52], amount: .9, light: [1.06, .95, .8] },
    { sky: [.24, .34, .62], amount: .95, light: [.44, .52, .76] }
  ];
  var sky = 0, mood = { sky: [1, 1, 1], amount: 0, light: [1, 1, 1] };
  function nextSky() { sky = (sky + 1) % SKIES.length; shed(60); }

  // ── Leaves ──
  var COUNT = innerWidth < 760 ? 700 : 1300, leaves = [], data = new Float32Array(COUNT * 8);
  function rand(a, b) { return a + Math.random() * (b - a); }
  function groundAt(leaf) { return H * (.875 + leaf.z * .14) - leaf.lift; }
  function newLeaf(i) {
    var z = Math.random(), x = view.x + view.w * .5 + (Math.random() + Math.random() + Math.random() - 1.5) * view.w * .62;
    var hill = Math.max(0, 1 - Math.pow((x - view.x - view.w * .5) / (view.w * .36), 2));
    var l = { z: z, x: x, lift: Math.random() * 120 * hill * (1 - z * .3), vx: 0, vy: 0, a: rand(0, 6.28), va: 0, tilt: rand(.35, 1), size: rand(15, 27) * (.7 + z * .6), kind: i % 16, state: "rest", swing: rand(0, 6.28), shade: rand(.8, 1.12) };
    l.y = groundAt(l); return l;
  }
  function pile() { leaves = []; for (var i = 0; i < COUNT; i++) leaves.push(newLeaf(i)); leaves.sort(function (a, b) { return a.z - b.z; }); }
  // Let some resting leaves come down from the trees again.
  function shed(n) {
    while (n--) {
      var l = leaves[Math.random() * leaves.length | 0];
      if (l.state !== "rest") continue;
      l.x = rand(view.x, view.x + view.w); l.y = view.y - rand(10, view.h * .5); l.lift = rand(0, 30);
      l.vx = rand(-20, 20); l.vy = rand(20, 60); l.state = "fall";
    }
  }

  // ── The visitor ──
  var video = document.createElement("video"), stream = null, body = null, tracker = null;
  video.muted = true; video.playsInline = true;
  var small = document.createElement("canvas"), smallCtx = small.getContext("2d", { willReadFrequently: true });
  var shot = document.createElement("canvas"), shotCtx = shot.getContext("2d"), fresh = false;
  var mask = null, maskW = 0, maskH = 0, seen = 0, far = 0, farGoal = 0, joints = {}, brushes = [], armUp = false, lastTime = -1, sure = false, empty = 0, stamp = 0, where = "GPU", swap = false;
  // Where the camera picture sits in the painting.
  function stand() {
    var h = view.h * .9, w = h * (video.videoWidth || 16) / (video.videoHeight || 9);
    return { x: view.x + view.w / 2 - w / 2, y: view.y + view.h - h, w: w, h: h };
  }
  function toArt(p, s) { return [s.x + (1 - p.x) * s.w, s.y + p.y * s.h]; }
  function maskAt(x, y, s) {
    if (!mask || seen < .3) return 0;
    var u = 1 - (x - s.x) / s.w, v = (y - s.y) / s.h;
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
    return mask[(v * maskH | 0) * maskW + (u * maskW | 0)];
  }
  var BONES = [[13, 15], [15, 19], [14, 16], [16, 20], [11, 13], [12, 14], [25, 27], [27, 31], [26, 28], [28, 32], [0, 0]];
  function look(now, dt) {
    if (!tracker || video.readyState < 2 || video.currentTime === lastTime) return;
    lastTime = video.currentTime;
    // One shot for both the cut-out and the paint, so they never drift apart when someone moves fast.
    shotCtx.drawImage(video, 0, 0, shot.width, shot.height); smallCtx.drawImage(shot, 0, 0, small.width, small.height);
    stamp = Math.max(stamp + 1, Math.round(performance.now()));
    tracker.detectForVideo(small, stamp, function (r) {
      var found = r.landmarks.length > 0;
      if (found) {
        var m = r.segmentationMasks[0], f = m.getAsFloat32Array();
        if (!mask || maskW !== m.width || maskH !== m.height) { maskW = m.width; maskH = m.height; mask = new Uint8Array(f.length); }
        // Some graphics cards hand back an empty cut-out: then follow the body on the processor instead.
        if (!sure) { var some = f.some(function (v) { return v > .5; }); if (some) sure = true; else if (++empty > 2 && where !== "CPU") { swap = true; return; } }
        for (var i = 0; i < f.length; i++) mask[i] = mask[i] * .2 + f[i] * 204;
        art.upload(art.mask, mask, maskW, maskH);
        read(r.landmarks[0], now);
      } else { joints = {}; brushes = []; }
      body = found && sure; fresh = body;
    });
    if (swap) { swap = false; where = "CPU"; tracker.close(); tracker = null; makeTracker().catch(function (e) { console.error(e); leaveCamera(); noCamera(); }); }
  }
  function read(p, now) {
    var s = stand(), next = {};
    BONES.concat([[11, 12]]).forEach(function (b) { b.forEach(function (i) {
      if (p[i].visibility < .5) return;
      var at = toArt(p[i], s), old = joints[i], dt = old ? Math.max(.016, (now - old.t) / 1000) : 1;
      next[i] = { x: at[0], y: at[1], t: now, vx: old ? (at[0] - old.x) / dt * .6 + old.vx * .4 : 0, vy: old ? (at[1] - old.y) / dt * .6 + old.vy * .4 : 0 };
    }); });
    joints = next;
    brushes = BONES.filter(function (b) { return next[b[0]] && next[b[1]]; }).map(function (b) { return [next[b[0]], next[b[1]]]; });
    var up = [15, 16].some(function (i) { return p[i].visibility > .5 && p[i].y < p[0].y - .06; });
    if (up && !armUp) nextSky();
    armUp = up;
    // Step back until the shoulders look narrow, and you pass behind the trees.
    var wide = Math.abs(p[11].x - p[12].x) * s.w / view.w;
    if (wide && wide < .075) farGoal = 1; else if (wide > .1) farGoal = 0;
  }

  // ── A pointer moves the leaves too ──
  var pointer = null;
  function at(e) { var r = canvas.getBoundingClientRect(); return { x: view.x + (e.clientX - r.left) / r.width * view.w, y: view.y + (e.clientY - r.top) / r.height * view.h, t: performance.now(), vx: 0, vy: 0 }; }
  canvas.addEventListener("pointermove", function (e) {
    var n = at(e), o = pointer;
    if (o && n.t > o.t) { var dt = Math.max(.008, (n.t - o.t) / 1000); n.vx = (n.x - o.x) / dt; n.vy = (n.y - o.y) / dt; }
    pointer = n;
  });
  canvas.addEventListener("pointerdown", function (e) {
    var n = at(e); pointer = n;
    if (n.y < H * .5) nextSky(); else burst(n.x, n.y);
  });
  canvas.addEventListener("pointerleave", function () { pointer = null; });
  function burst(x, y) {
    leaves.forEach(function (l) {
      var dx = l.x - x, dy = l.y - y, d = Math.hypot(dx, dy);
      if (d < 190) { var k = 1 - d / 190; l.state = "fly"; l.vx += dx / (d + 20) * 620 * k + rand(-90, 90); l.vy -= rand(260, 760) * k; l.va = rand(-7, 7); }
    });
  }

  function push(l, a, b, reach, dt) {
    var ex = b.x - a.x, ey = b.y - a.y, q = ex * ex + ey * ey, k = q ? Math.max(0, Math.min(1, ((l.x - a.x) * ex + (l.y - a.y) * ey) / q)) : 0;
    var dx = l.x - a.x - ex * k, dy = l.y - a.y - ey * k, d = Math.hypot(dx, dy);
    if (d > reach) return;
    var vx = a.vx + (b.vx - a.vx) * k, vy = a.vy + (b.vy - a.vy) * k, v = Math.hypot(vx, vy);
    if (v < 130) return;
    var g = (1 - d / reach) * Math.min(1, 1500 / v) * (.5 + l.z * .5);
    l.vx += (vx * .75 - l.vx) * g * .6 + rand(-60, 60) * g;
    l.vy += (vy * .75 - Math.min(v, 900) * .28 - l.vy) * g * .6;
    l.va = rand(-6, 6); l.state = "fly";
  }

  function move(dt, now) {
    var s = stand(), reach = view.h * .085, t = now / 1000;
    if (pointer && now - pointer.t > 60) pointer.vx = pointer.vy = 0;
    if (!calm && Math.random() < dt * 8) shed(1);
    for (var i = 0; i < leaves.length; i++) {
      var l = leaves[i], j;
      for (j = 0; j < brushes.length; j++) push(l, brushes[j][0], brushes[j][1], reach, dt);
      if (pointer) push(l, pointer, pointer, reach * 1.15, dt);
      if (l.state === "rest") continue;
      if (l.state === "held") { // Lying on someone's head or shoulder.
        if (maskAt(l.x, l.y + 4, s) > 90) continue;
        l.state = "fall";
      }
      var drag = Math.exp(-dt * 1.9);
      l.vx *= drag; l.vy = l.vy * drag + 330 * dt;
      if (l.vy > 125) l.vy += (125 - l.vy) * dt * 3;
      l.vx += Math.cos(t * 2.1 + l.swing) * 95 * dt;
      l.x += l.vx * dt; l.y += l.vy * dt; l.a += (l.va + Math.sin(t * 1.7 + l.swing) * .8) * dt; l.va *= Math.exp(-dt * .8);
      l.tilt = .35 + .65 * Math.abs(Math.sin(t * 1.9 + l.swing));
      if (l.vy > 0 && l.z > .35 && far < .5 && maskAt(l.x, l.y + 6, s) > 150 && maskAt(l.x, l.y - 14, s) < 110) { l.state = "held"; l.vx = l.vy = 0; continue; }
      if (l.y >= groundAt(l) && l.vy > 0) { l.y = groundAt(l); l.vx = l.vy = 0; l.state = "rest"; }
      if (l.x < view.x - 60) l.x = view.x + view.w + 40; else if (l.x > view.x + view.w + 60) l.x = view.x - 40;
    }
  }

  // ── Drawing ──
  var HEAD = "#version 300 es\nprecision highp float;\n";
  var LIGHT = "uniform vec3 skyTint,light;uniform float skyAmount;" +
    "vec3 lit(vec3 c,float s){float l=dot(c,vec3(.3,.59,.11));return mix(c,l*skyTint+(c-l)*.5,skyAmount*s)*light;}";
  var SHADERS = {
    // The painting: the filled background, then the trees on their own.
    scene: ["in vec2 q;uniform vec4 view;out vec2 p;void main(){p=(view.xy+q*view.zw)/vec2(1638.,1136.);gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);}",
      "in vec2 p;uniform sampler2D full,back,masks;uniform float trees,time;out vec4 o;" + LIGHT +
      "void main(){vec2 u=p;if(trees>.5){float k=1.-smoothstep(.3,.72,p.y);u.x+=sin(time*.8+p.y*7.+p.x*5.)*.0022*k;u.y+=sin(time*1.1+p.x*11.)*.0012*k;" +
      "vec3 c=texture(full,u).rgb;vec3 h=texture(back,u).rgb;vec2 m=texture(masks,u).rg;float a=m.r*mix(1.,smoothstep(.05,.14,length(c-h)),m.g);float blue=smoothstep(.0,.16,c.b-c.r+.04)*(1.-smoothstep(.45,.6,p.y));o=vec4(lit(c,blue),1.)*a;}" +
      "else{o=vec4(lit(texture(back,u).rgb,texture(masks,u).g),1.);}}"],
    // The visitor, first pass: flat strokes in place of camera detail.
    paint: ["in vec2 q;out vec2 u;void main(){u=q;gl_Position=vec4(q*2.-1.,0,1);}",
      "in vec2 u;uniform sampler2D cam;uniform vec2 px;out vec4 o;" +
      "void main(){vec3 best=vec3(0);float low=1e9;for(int k=0;k<4;k++){vec2 d=vec2(k%2==0?-1.:1.,k<2?-1.:1.);vec3 m=vec3(0),s=vec3(0);" +
      "for(int i=0;i<=4;i++)for(int j=0;j<=4;j++){vec3 c=texture(cam,u+d*vec2(i,j)*px).rgb;m+=c;s+=c*c;}m/=25.;s=abs(s/25.-m*m);float v=s.r+s.g+s.b;if(v<low){low=v;best=m;}}o=vec4(best,1.);}"],
    // Second pass: the painting's palette, its brush marks, and ragged painted edges.
    person: ["in vec2 q;uniform vec4 view,box;out vec2 u,p;void main(){vec2 a=box.xy+q*box.zw;p=a/vec2(1638.,1136.);u=vec2(1.-q.x,q.y);vec2 c=(a-view.xy)/view.zw;gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0,1);}",
      "in vec2 u,p;uniform sampler2D paint,mask,full;uniform float show;out vec4 o;" + LIGHT +
      "float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}" +
      "void main(){vec2 g=p*vec2(1.9,1.9)+vec2(.02,.45);g=abs(fract(g*.5)*2.-1.);g.y=.8+g.y*.18;vec3 b=textureLod(full,g,0.).rgb;vec3 soft=textureLod(full,g,5.).rgb;float mark=lum(b)-lum(soft);" +
      "vec2 w=vec2(mark,lum(textureLod(full,g.yx,1.).rgb)-.5)*.012;float a=smoothstep(.42,.62,texture(mask,u+w).r);if(a<.01)discard;" +
      "vec3 c=texture(paint,u+w*1.3).rgb;float l=lum(c);l=mix(l,smoothstep(0.,1.,l),.35);" +
      "vec3 ramp=l<.35?mix(vec3(.18,.21,.26),vec3(.43,.42,.35),l/.35):l<.7?mix(vec3(.43,.42,.35),vec3(.80,.66,.53),(l-.35)/.35):mix(vec3(.80,.66,.53),vec3(.95,.88,.77),(l-.7)/.3);" +
      "vec3 t=mix(c*.86+.07,ramp,.45);t+=(c-l)*.4;t+=mark*.5;float n=lum(textureLod(full,vec2(g.y,g.x),0.).rgb)-.5;t+=n*vec3(.05,.06,.02);" +
      "o=vec4(lit(t,0.),1.)*a*show;}"],
    leaf: ["in vec2 q;in vec4 a;in vec4 b;uniform vec4 view;out vec2 u;out float shade;void main(){vec2 c=(q-.5)*a.w*2.;c.y*=b.x;float s=sin(a.z),k=cos(a.z);c=vec2(c.x*k-c.y*s,c.x*s+c.y*k);vec2 v=(a.xy+c-view.xy)/view.zw;" +
      "u=(q+vec2(mod(b.y,4.),floor(b.y/4.)))/4.;shade=b.z;gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0,1);}",
      "in vec2 u;in float shade;uniform sampler2D atlas;out vec4 o;" + LIGHT + "void main(){vec4 c=texture(atlas,u);if(c.a<.02)discard;o=vec4(lit(c.rgb/c.a*shade,0.),1.)*c.a;}"]
  };
  function load(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  function makeArt(pics) {
    gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("no webgl");
    programs = {};
    Object.keys(SHADERS).forEach(function (n) {
      var p = gl.createProgram();
      [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach(function (type, i) {
        var s = gl.createShader(type); gl.shaderSource(s, HEAD + SHADERS[n][i]); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(n + ": " + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      });
      gl.bindAttribLocation(p, 0, "q"); gl.bindAttribLocation(p, 1, "a"); gl.bindAttribLocation(p, 2, "b"); gl.linkProgram(p);
      programs[n] = { p: p, u: new Proxy({}, { get: function (c, k) { return k in c ? c[k] : (c[k] = gl.getUniformLocation(p, k)); } }) };
    });
    function texture(source, mip) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    var leafSheet = texture(cutLeaves(pics[0]), true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    art = { full: texture(pics[0], true), back: texture(pics[1]), masks: texture(pics[2]), atlas: leafSheet, cam: texture(), mask: texture(), paint: texture(), size: "" };
    art.fbo = gl.createFramebuffer();
    art.upload = function (t, d, w, h) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); };
    var quad = gl.createBuffer(); art.buffer = gl.createBuffer(); art.quad = gl.createVertexArray(); art.many = gl.createVertexArray();
    [art.quad, art.many].forEach(function (v) { gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ARRAY_BUFFER, art.buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [1, 2].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  // Sixteen leaves cut out of the painting's own trees.
  function cutLeaves(picture) {
    var c = document.createElement("canvas"), x = c.getContext("2d"), S = 128; c.width = c.height = S * 4;
    var from = [[590, 350], [900, 300], [1300, 300], [1330, 200], [600, 420], [950, 760], [500, 640], [300, 420], [420, 120], [1420, 560], [940, 340], [1290, 420], [620, 330], [250, 240], [1180, 580], [1560, 480]];
    var warm = ["#d9925a", "#d3ab62", "#c47a56", "#dcbd7c", "#b3955a", "#c98660", "#929a68", "#cfb067"];
    from.forEach(function (f, i) {
      x.save(); x.translate((i % 4 + .5) * S, ((i / 4 | 0) + .5) * S); x.beginPath();
      var w = 24 + i % 5 * 5; x.moveTo(-52, 0); x.bezierCurveTo(-26, -w * 1.25, 16, -w * 1.1, 52, 2); x.bezierCurveTo(20, w, -24, w * 1.15, -52, 0); x.clip();
      x.drawImage(picture, f[0], f[1], 58, 58, -S / 2, -S / 2, S, S);
      x.globalCompositeOperation = "overlay"; x.globalAlpha = .5; x.fillStyle = warm[i % 8]; x.fillRect(-64, -64, S, S);
      x.globalCompositeOperation = "source-over"; x.globalAlpha = .3; x.fillRect(-64, -64, S, S);
      // A few loaded brush dabs, light on top and dark below.
      for (var d = 0; d < 9; d++) { x.globalAlpha = .5; x.fillStyle = d % 3 ? (d % 2 ? "#ead9ae" : warm[(i + d) % 8]) : "#7d7355"; x.save(); x.translate(rand(-42, 42), rand(-22, 22)); x.rotate(rand(-.7, .7)); x.fillRect(-13, -3, rand(14, 30), rand(4, 8)); x.restore(); }
      x.globalAlpha = .45; x.strokeStyle = "#5b4a35"; x.lineWidth = 3; x.beginPath(); x.moveTo(-52, 0); x.quadraticCurveTo(0, -5, 48, 2); x.stroke();
      x.globalAlpha = .3; x.fillStyle = "#3f4a4a"; x.beginPath(); x.moveTo(-52, 0); x.bezierCurveTo(-20, 6, 20, 6, 52, 2); x.lineTo(52, 60); x.lineTo(-52, 60); x.fill();
      x.restore();
    });
    return c;
  }
  function size() {
    var r = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
    if (!w || (canvas.width === w && canvas.height === h && view.done)) return;
    canvas.width = w; canvas.height = h;
    // Fill the screen, and keep the ground in sight.
    var k = Math.max(w / W, h / H); view = { w: w / k, h: h / k, done: true }; view.x = (W - view.w) / 2; view.y = (H - view.h) * .92;
    pile();
  }
  function use(n) {
    var p = programs[n]; gl.useProgram(p.p);
    gl.uniform4f(p.u.view, view.x, view.y, view.w, view.h);
    gl.uniform3fv(p.u.skyTint, mood.sky); gl.uniform1f(p.u.skyAmount, mood.amount); gl.uniform3fv(p.u.light, mood.light);
    return p.u;
  }
  function bind(u, list) { Object.keys(list).forEach(function (k, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, list[k]); gl.uniform1i(u[k], i); }); }
  function drawPainting(trees, now) {
    var u = use("scene"); bind(u, { full: art.full, back: art.back, masks: art.masks });
    gl.uniform1f(u.trees, trees); gl.uniform1f(u.time, calm ? 0 : now / 1000);
    gl.bindVertexArray(art.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function drawLeaves(from, to) {
    if (to <= from) return;
    var u = use("leaf"); bind(u, { atlas: art.atlas }); gl.bindVertexArray(art.many); gl.bindBuffer(gl.ARRAY_BUFFER, art.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(from * 8, to * 8));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
  }
  function drawPerson(show) {
    if (show < .01) return;
    var u = use("person"), s = stand(); bind(u, { paint: art.paint, mask: art.mask, full: art.full });
    gl.uniform4f(u.box, s.x, s.y, s.w, s.h); gl.uniform1f(u.show, show);
    gl.bindVertexArray(art.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function repaint() {
    var w = shot.width, h = shot.height;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art.cam); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shot);
    gl.bindFramebuffer(gl.FRAMEBUFFER, art.fbo);
    if (art.size !== w + "x" + h) { art.size = w + "x" + h; gl.bindTexture(gl.TEXTURE_2D, art.paint); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, art.paint, 0); }
    gl.viewport(0, 0, w, h); var u = use("paint"); bind(u, { cam: art.cam }); gl.uniform2f(u.px, 1 / w, 1 / h);
    gl.disable(gl.BLEND); gl.bindVertexArray(art.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function draw(now) {
    var dt = Math.max(0, Math.min(.05, (now - last) / 1000 || .016)), k = 1 - Math.exp(-dt * 1.6), goal = SKIES[sky], i; last = now;
    for (i = 0; i < 3; i++) { mood.sky[i] += (goal.sky[i] - mood.sky[i]) * k; mood.light[i] += (goal.light[i] - mood.light[i]) * k; }
    mood.amount += (goal.amount - mood.amount) * k;
    size();
    if (stream) { look(now, dt); if (fresh) { fresh = false; repaint(); } }
    seen += ((stream && body ? 1 : 0) - seen) * (1 - Math.exp(-dt * 2.4)); far += (farGoal - far) * (1 - Math.exp(-dt * 4));
    move(dt, now);
    var front = leaves.length;
    leaves.forEach(function (l, n) { data.set([l.x, l.y, l.a, l.size, l.tilt, l.kind, l.shade * (.78 + l.z * .22), 0], n * 8); if (l.z > .35 && front === leaves.length) front = n; });
    gl.viewport(0, 0, canvas.width, canvas.height);
    drawPainting(0, now); drawPerson(seen * far); drawPainting(1, now);
    drawLeaves(0, front); drawPerson(seen * (1 - far)); drawLeaves(front, leaves.length);
  }
  function loop(now) { if (!open) return; draw(now); frame = requestAnimationFrame(loop); }

  // ── Opening, camera, photo ──
  function tell(text) { say.textContent = text; say.hidden = !text; }
  function prepare() {
    return ready = ready || Promise.all([load(img + "beyondframe-sisley-original.webp"), load(img + "beyondframe-sisley-filled.webp"), load(base + "masks.webp")]).then(makeArt);
  }
  function start(withCamera) {
    dialog.showModal(); open = true; print.hidden = true; tell(""); dialog.classList.remove("in");
    prepare().then(function () {
      if (!open) return;
      last = 0; view.done = false; sky = 0; frame = requestAnimationFrame(loop);
      requestAnimationFrame(function () { dialog.classList.add("in"); });
      snap.hidden = false;
      if (withCamera) camera(); else hint("Brush the leaves. Click the sky.");
    }).catch(function (e) { console.error(e); tell("This browser can’t open the painting."); });
  }
  var hintTimer;
  function hint(text) { tell(text); clearTimeout(hintTimer); hintTimer = setTimeout(function () { if (say.textContent === text) tell(""); }, 7000); }
  function camera() {
    tell("Say yes to the camera to step in.");
    if (!navigator.mediaDevices) return noCamera();
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } }).then(function (s) {
      if (!open) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; video.srcObject = s; tell("Stepping through the frame…");
      return Promise.all([video.play(), tracker || makeTracker()]).then(function () {
        shot.width = 720; shot.height = Math.round(720 * video.videoHeight / video.videoWidth);
        small.width = 384; small.height = Math.round(384 * video.videoHeight / video.videoWidth);
        if (open) hint("Wave at the leaves. Reach up and the sky changes. Step back and you pass behind the trees.");
      });
    }).catch(function (e) { console.error(e); leaveCamera(); noCamera(); });
  }
  function noCamera() { hint("The camera isn’t available here. You can still brush the leaves and click the sky."); }
  function makeTracker() {
    return import(base + "vision_bundle.mjs").then(function (v) {
      var files = { wasmLoaderPath: base + "vision_wasm_internal.js", wasmBinaryPath: base + "vision_wasm_internal.wasm" };
      function make(on) { return v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: base + "pose_landmarker_lite.task", delegate: on }, runningMode: "VIDEO", numPoses: 1, outputSegmentationMasks: true }); }
      return make(where).catch(function () { where = "CPU"; return make(where); });
    }).then(function (t) { tracker = t; });
  }
  function leaveCamera() {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null; video.srcObject = null; body = null; mask = null; seen = 0; brushes = []; joints = {}; lastTime = -1; armUp = false;
  }
  dialog.addEventListener("close", function () { open = false; cancelAnimationFrame(frame); clearInterval(counting); snap.disabled = false; leaveCamera(); });
  dialog.querySelector(".into-close").addEventListener("click", function () { dialog.close(); });
  document.querySelectorAll("[data-into]").forEach(function (b) { b.addEventListener("click", function () { start(b.dataset.into === "camera"); }); });

  var counting, file = null;
  snap.addEventListener("click", function () {
    var n = 3; snap.disabled = true; tell("3");
    counting = setInterval(function () {
      if (--n) return tell(String(n));
      clearInterval(counting); snap.disabled = false; tell(""); photo();
    }, 800);
  });
  function photo() {
    cancelAnimationFrame(frame); draw(performance.now());
    var c = document.createElement("canvas"), x = c.getContext("2d"), tall = canvas.width < canvas.height, w = tall ? 1080 : 1500, h = tall ? 1350 : 1040, m = 60;
    c.width = w + m * 2; c.height = h + m * 2 + 70; x.fillStyle = "#f7f1e6"; x.fillRect(0, 0, c.width, c.height);
    var k = Math.max(w / canvas.width, h / canvas.height), sw = w / k, sh = h / k;
    x.drawImage(canvas, (canvas.width - sw) / 2, canvas.height - sh, sw, sh, m, m, w, h);
    x.fillStyle = "#2b2a26"; x.font = "44px Display, 'Instrument Serif', serif"; x.textBaseline = "middle"; x.fillText("Beyond Frame", m, h + m + 62);
    x.textAlign = "right"; x.font = "24px Text, 'Inter Tight', sans-serif"; x.fillText("whomakespancakes.com", c.width - m, h + m + 64);
    print.querySelector("img").src = c.toDataURL("image/jpeg", .92);
    c.toBlob(function (b) { file = b; }, "image/jpeg", .92);
    print.hidden = false; snap.hidden = true;
  }
  print.querySelector(".into-again").addEventListener("click", function () { print.hidden = true; snap.hidden = false; last = 0; frame = requestAnimationFrame(loop); });
  print.querySelector(".into-save").addEventListener("click", function () {
    if (!file) return;
    if (window.intoSave) return window.intoSave(file);
    var a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = "beyond-frame.jpg"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });

  if (window.INTO_TEST) window.INTO_TEST({ draw: draw, state: function () { return { body: body, far: far, sky: sky, seen: seen, brushes: brushes.length, fly: leaves.filter(function (l) { return l.state !== "rest"; }).length, held: leaves.filter(function (l) { return l.state === "held"; }).length }; } });
})();
