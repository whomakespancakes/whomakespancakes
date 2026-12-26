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
  // The sun goes down: apricot light low over the hills while the top is already blue, then the blue hour, then night. No red.
  var SKIES = [
    { sky: [1, 1, 1], low: [1, 1, 1], amount: 0, light: [1, 1, 1] },
    { sky: [.50, .64, .98], low: [1.22, .98, .68], amount: .88, light: [.88, .84, .88] },
    { sky: [.42, .52, .80], low: [.84, .88, 1.02], amount: .92, light: [.64, .71, .90] },
    { sky: [.30, .38, .62], low: [.52, .62, .86], amount: .94, light: [.44, .53, .77] }
  ];
  var cutAt = 0, sky = 0, turned = 0, mood = { sky: [1, 1, 1], low: [1, 1, 1], amount: 0, light: [1, 1, 1] };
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
        // A coat the color of the wall flickers out of the cut-out: let it come in fast and leave slowly.
        var keep = Math.pow(.5, (now - cutAt) / 45); cutAt = now;
        for (var i = 0; i < f.length; i++) { var is = f[i] * 255, was = mask[i]; mask[i] = is > was ? was * .2 + is * .8 : was * keep + is * (1 - keep); }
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
    // The dabs travel with the body instead of standing still like a screen in front of it.
    var mid = { x: 1 - (p[11].x + p[12].x) / 2, y: (p[11].y + p[12].y) / 2 }; drift.x += (mid.x - drift.x) * .5; drift.y += (mid.y - drift.y) * .5;
    brushes = BONES.filter(function (b) { return next[b[0]] && next[b[1]]; }).map(function (b) { return [next[b[0]], next[b[1]]]; });
    var up = [15, 16].some(function (i) { return p[i].visibility > .5 && p[i].y < p[0].y - .06; });
    if (up && !armUp && performance.now() - turned > 2600) { turned = performance.now(); nextSky(); }   // let each hour settle
    armUp = up;
    // Step back until you look small, and you pass behind the trees.
    var tall = Math.max(Math.abs(p[11].x - p[12].x) * s.w / s.h, ((p[11].y + p[12].y) / 2 - p[0].y) * 1.7);
    if (tall > 0 && tall < .21) farGoal = 1; else if (tall > .26) farGoal = 0;
    // Where the face is, and how big: it gets the smallest dabs.
    var wide = s.w / s.h, r = Math.max(Math.hypot((p[7].x - p[8].x) * wide, p[7].y - p[8].y) * .72, Math.hypot(((p[2].x + p[5].x - p[9].x - p[10].x) / 2) * wide, (p[2].y + p[5].y - p[9].y - p[10].y) / 2) * 1.9);
    var fx = 1 - (p[7].x + p[8].x + p[0].x) / 3, fy = (p[2].y + p[5].y + p[9].y + p[10].y) / 4 - r * .06;
    face.x += (fx - face.x) * .6; face.y += (fy - face.y) * .6; face.r += (r - face.r) * .5;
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
    "vec3 lit(vec3 c){return c*light;}";
  // The sky of the hour: blue from the top, the last light along the hills.
  var DUSK = "uniform vec3 skyLow;vec3 dusk(vec3 c,float s,float y){float l=dot(c,vec3(.3,.59,.11)),d=smoothstep(.04,.40,y);" +
    "vec3 t=mix(skyTint,skyLow,d*d);return mix(c*light,(l*t+(c-l)*.45)*mix(light,vec3(1),d*.55),skyAmount*s);}";
  // Camera color in, a color from the painting out. See make-palette: every shade on the visitor comes from Sisley's own.
  var SISLEY = "vec3 sisley(vec3 c){c=clamp(c,0.,1.)*31.;float b=floor(c.b),f=c.b-b;vec2 p=vec2(c.r+.5,(c.g+.5)/32.);" +
    "return mix(textureLod(palette,vec2((p.x+b*32.)/1024.,p.y),0.).rgb,textureLod(palette,vec2((p.x+min(b+1.,31.)*32.)/1024.,p.y),0.).rgb,f);}" +
    // A little extra contrast against the surroundings, so eyes and folds survive the broad strokes.
    "vec3 see(sampler2D t,vec2 p,float l){vec3 c=textureLod(t,p,l).rgb,w=textureLod(t,p,l+2.5).rgb;return pow(clamp((c+(c-w)*.55)*lamp,0.,1.),vec3(gain));}";
  var SHADERS = {
    // The painting: the filled background, then the trees on their own.
    scene: ["in vec2 q;uniform vec4 view;out vec2 p;void main(){p=(view.xy+q*view.zw)/vec2(1638.,1136.);gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);}",
      "in vec2 p;uniform sampler2D full,back,masks;uniform float trees,time;out vec4 o;" + LIGHT + DUSK +
      "void main(){vec2 u=p;if(trees>.5){float k=1.-smoothstep(.3,.72,p.y);u.x+=sin(time*.8+p.y*7.+p.x*5.)*.0022*k;u.y+=sin(time*1.1+p.x*11.)*.0012*k;" +
      "vec3 c=texture(full,u).rgb;vec3 h=texture(back,u).rgb;vec2 m=texture(masks,u).rg;float a=m.r*mix(1.,smoothstep(.05+skyAmount*.07,.14+skyAmount*.14,length(c-h)),m.g);float blue=smoothstep(.0,.16,c.b-c.r+.04)*(1.-smoothstep(.45,.6,p.y));o=vec4(dusk(c,blue,p.y),1.)*a;}" +
      "else{o=vec4(dusk(texture(back,u).rgb,texture(masks,u).g,p.y),1.);}}"],
    // The visitor, base coat: soft shapes in Sisley's colors, so no gap shows between the dabs.
    person: ["in vec2 q;uniform vec4 view,box;out vec2 u;void main(){vec2 a=box.xy+q*box.zw;u=vec2(1.-q.x,q.y);vec2 c=(a-view.xy)/view.zw;gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0,1);}",
      "in vec2 u;uniform sampler2D cam,mask,palette;uniform float show,gain;uniform vec3 lamp;out vec4 o;" + LIGHT + SISLEY +
      "void main(){float a=smoothstep(.42,.64,texture(mask,u).r);if(a<.01)discard;o=vec4(lit(sisley(see(cam,u,3.))),1.)*a*show;}"],
    // Then short dabs, big to small. Each one takes a single color from the camera and lies along the form it covers.
    dab: ["in vec2 q;uniform vec4 view,box;uniform vec2 grid,drift;uniform float size,lod,fine,show,gain;uniform vec3 lamp,face;uniform vec4 area;uniform sampler2D cam,mask,palette;out vec2 u;out vec3 color;flat out float seed;" + SISLEY +
      "float h(float n){return fract(sin(n*12.9898)*43758.5453);}" +
      "float g(vec2 p,float l){vec3 c=textureLod(cam,p,l).rgb;return dot(c,vec3(.3,.59,.11));}" +
      "void main(){float n=float(gl_InstanceID);vec2 cell=vec2(mod(n,grid.x),floor(n/grid.x));float r1=h(n+1.3),r2=h(n+7.1),r3=h(n+13.7),r4=h(n+23.9);" +
      "vec2 p=area.xy+fract((cell+.5+(vec2(r1,r2)-.5)*1.1)/grid+drift)*area.zw;float in_=length((p-face.xy)*vec2(box.z/box.w,1.))/max(face.z,.001),calm=1.-smoothstep(.75,1.15,in_);vec2 s=vec2(1.-p.x,p.y);float m=textureLod(mask,s,0.).r;" +
      "vec2 e=vec2(1.5,1.5*box.z/box.w)/90.*(fine>.5?.6:1.);float l=lod+1.;vec2 d=vec2(g(s-vec2(e.x,0),l)-g(s+vec2(e.x,0),l),g(s+vec2(0,e.y),l)-g(s-vec2(0,e.y),l));d+=vec2(textureLod(mask,s-vec2(e.x,0),0.).r-textureLod(mask,s+vec2(e.x,0),0.).r,textureLod(mask,s+vec2(0,e.y),0.).r-textureLod(mask,s-vec2(0,e.y),0.).r)*.4;float edge=length(d);" +
      "gl_Position=vec4(2,2,2,1);u=vec2(0);color=vec3(0);seed=r3;if(m<.5||r4>show*1.02||(fine>.5&&fine<1.5&&edge<.045+r3*.05)||(fine>1.5&&in_>1.05+r3*.1))return;" +
      // Along the edge where there is one; elsewhere a loose slant, the way he drags a coat or a sleeve.
      "float loose=1.15+(r3-.5)*1.3+sin(p.x*9.+p.y*5.)*.45;vec2 way=normalize(mix(vec2(cos(loose),sin(loose)),edge>.001?vec2(-d.y,d.x)/edge*sign(-d.y*cos(loose)+d.x*sin(loose)+.0001):vec2(0),smoothstep(.02,.12,edge))+1e-4);" +
      "vec3 c=sisley(see(cam,s,lod));float y=dot(c,vec3(.3,.59,.11));" +
      // Broken color: neighbors never quite agree. Violet and blue slip into the shade, cream and pale blue into the light.
      "float k=r1*r2;c*=1.+(r3-.5)*.24*(1.-calm*.7);if(h(n+57.3)>calm*.8){float t=h(n+41.7);if(t>.82)c=mix(c,y<.45?vec3(.31,.31,.49):vec3(.64,.74,.80),.42);else if(t<.20)c=mix(c,y<.45?vec3(.20,.35,.33):vec3(.90,.72,.56),.42);else if(t<.27)c=mix(c,vec3(.62,.60,.34),.3);}" +
      "color=c;u=q;vec2 b=(q-.5)*vec2(size*(1.75+r1*1.05),size*(.74+r2*.42));b.y+=sin(q.x*3.14)*size*.16*(r3-.5);vec2 a=box.xy+p*box.zw+vec2(b.x*way.x-b.y*way.y,b.x*way.y+b.y*way.x);" +
      "vec2 v=(a-view.xy)/view.zw;gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0,1);}",
      "in vec2 u;in vec3 color;flat in float seed;out vec4 o;" + LIGHT +
      "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
      // Bristle lines, a full start, a dry ragged end, and a ridge of paint that catches the light.
      "void main(){float hair=n2(vec2(u.x*2.5+seed*40.,u.y*5.5+seed*70.)),dry=n2(vec2(u.x*7.+seed*90.,u.y*13.));float y=abs(u.y-.5)*2.;" +
      "float a=smoothstep(0.,.10,u.x-hair*.07)*(1.-smoothstep(.62,1.,u.x+hair*.34-.12))*(1.-smoothstep(.62,1.,y+dry*.25-.05));a*=smoothstep(.16,.42,dry+.55-u.x*.42);if(a<.02)discard;" +
      "float ridge=n2(vec2(u.x*2.5+seed*40.,(u.y+.1)*5.5+seed*70.))-hair;vec3 c=color*(1.+ridge*.17+(u.y<.3?.035:-.02));o=vec4(lit(c),1.)*a*.94;}"],
    leaf: ["in vec2 q;in vec4 a;in vec4 b;uniform vec4 view;out vec2 u;out float shade;void main(){vec2 c=(q-.5)*a.w*2.;c.y*=b.x;float s=sin(a.z),k=cos(a.z);c=vec2(c.x*k-c.y*s,c.x*s+c.y*k);vec2 v=(a.xy+c-view.xy)/view.zw;" +
      "u=(q+vec2(mod(b.y,4.),floor(b.y/4.)))/4.;shade=b.z;gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0,1);}",
      "in vec2 u;in float shade;uniform sampler2D atlas;out vec4 o;" + LIGHT + "void main(){vec4 c=texture(atlas,u);if(c.a<.02)discard;o=vec4(lit(c.rgb/c.a*shade),1.)*c.a;}"]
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
    art = { full: texture(pics[0], true), back: texture(pics[1]), masks: texture(pics[2]), atlas: leafSheet, palette: texture(pics[3]), cam: texture(), mask: texture() };
    gl.bindTexture(gl.TEXTURE_2D, art.cam); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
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
    gl.uniform3fv(p.u.skyTint, mood.sky); gl.uniform3fv(p.u.skyLow, mood.low); gl.uniform1f(p.u.skyAmount, mood.amount); gl.uniform3fv(p.u.light, mood.light);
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
    var s = stand(), k = view.h / 1000, u = use("person");
    bind(u, { cam: art.cam, mask: art.mask, palette: art.palette });
    gl.uniform4f(u.box, s.x, s.y, s.w, s.h); gl.uniform1f(u.show, Math.max(0, show * 1.6 - .6)); gl.uniform1f(u.gain, gain); gl.uniform3fv(u.lamp, cast);
    gl.bindVertexArray(art.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = use("dab"); bind(u, { cam: art.cam, mask: art.mask, palette: art.palette });
    gl.uniform4f(u.box, s.x, s.y, s.w, s.h); gl.uniform1f(u.show, show); gl.uniform1f(u.gain, gain);
    gl.uniform2f(u.drift, drift.x, drift.y); gl.uniform3fv(u.lamp, cast); gl.uniform3f(u.face, face.x, face.y, face.r);
    // [length of a dab, spacing, how blurred a view it takes its color from, where: 0 everywhere, 1 on edges, 2 on the face]
    var head = face.r * s.h / k, all = [0, 0, 1, 1], around = [face.x - face.r * s.h / s.w * 1.1, face.y - face.r * 1.1, face.r * s.h / s.w * 2.2, face.r * 2.2];
    [[27, 17, 3, 0], [18, 12.5, 2, 0], [10, 6.5, 1, 1], [Math.max(5, head * .085), Math.max(3.4, head * .05), head > 70 ? 1 : 0, 2]].forEach(function (d) {
      var a = d[3] === 2 ? around : all, gx = Math.round(s.w * a[2] / d[1] / k), gy = Math.round(s.h * a[3] / d[1] / k);
      if (gx < 1 || gy < 1) return;
      gl.uniform4f(u.area, a[0], a[1], a[2], a[3]); gl.uniform2f(u.grid, gx, gy); gl.uniform1f(u.size, d[0] * k); gl.uniform1f(u.lod, d[2]); gl.uniform1f(u.fine, d[3]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, gx * gy);
    });
  }
  function repaint() {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art.cam); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shot); gl.generateMipmap(gl.TEXTURE_2D);
  }
  // Dark rooms and bright windows: bring the visitor to about the brightness of the painting.
  var gain = 1, cast = [1, 1, 1], face = { x: .5, y: .3, r: 0 }, drift = { x: 0, y: 0 }, tick = 0;
  function expose() {
    if (tick++ % 12) return;
    var d = smallCtx.getImageData(0, 0, small.width, small.height).data, sum = 0, n = 0, red = 0, green = 0, blue = 0;
    for (var y = 0; y < small.height; y += 4) for (var x = 0; x < small.width; x += 4) {
      if (mask[(y * maskH / small.height | 0) * maskW + (x * maskW / small.width | 0)] < 150) continue;
      var i = (y * small.width + x) * 4; sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; n++;
      if (Math.hypot((1 - x / small.width - face.x) * small.width / small.height, y / small.height - face.y) < face.r * .6) { red += d[i]; green += d[i + 1]; blue += d[i + 2]; }
    }
    if (n < 30) return;
    var goal = Math.max(.8, Math.min(1.25, Math.log(.44) / Math.log(Math.max(.04, Math.min(.96, sum / n / 255)))));
    gain += (goal - gain) * (tick < 3 ? 1 : .3);
    // Skin of any shade is redder than it is green or blue. If the face says otherwise, it is the lamp: take that color out.
    var g = red ? Math.max(.84, Math.min(1, .84 * red / green)) : 1, b = red ? Math.max(.8, Math.min(1, .8 * red / blue)) : 1;
    [1 + (2 - g - b) * .35, g, b].forEach(function (v, i) { cast[i] += (v - cast[i]) * .5; });
  }
  function draw(now) {
    var dt = Math.max(0, Math.min(.05, (now - last) / 1000 || .016)), k = 1 - Math.exp(-dt * 1.1), goal = SKIES[sky], i; last = now;
    ["sky", "low", "light"].forEach(function (n) { for (i = 0; i < 3; i++) mood[n][i] += (goal[n][i] - mood[n][i]) * k; });
    mood.amount += (goal.amount - mood.amount) * k;
    size();
    if (stream) { look(now, dt); if (fresh) { fresh = false; repaint(); expose(); } }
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
    return ready = ready || Promise.all([load(img + "beyondframe-sisley-original.webp"), load(img + "beyondframe-sisley-filled.webp"), load(base + "masks.webp"), load(base + "palette.webp")]).then(makeArt);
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
        if (open) hint("Wave at the leaves. Reach for the sky.");
      });
    }).catch(function (e) { console.error(e); leaveCamera(); noCamera(); });
  }
  function noCamera() { hint("No camera here. Brush the leaves, click the sky."); }
  function makeTracker() {
    return import(base + "vision_bundle.mjs").then(function (v) {
      var files = { wasmLoaderPath: base + "vision_wasm_internal.js", wasmBinaryPath: base + "vision_wasm_internal.wasm" };
      function make(on) { return v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: base + "pose_landmarker_lite.task", delegate: on }, runningMode: "VIDEO", numPoses: 1, outputSegmentationMasks: true }); }
      return make(where).catch(function () { where = "CPU"; return make(where); });
    }).then(function (t) { tracker = t; });
  }
  function leaveCamera() {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null; video.srcObject = null; body = null; mask = null; seen = 0; brushes = []; joints = {}; lastTime = -1; armUp = false; tick = 0;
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

  if (window.INTO_TEST) window.INTO_TEST({ draw: draw, sky: function (n) { sky = n; mood = JSON.parse(JSON.stringify(SKIES[n])); }, state: function () { return { body: body, far: far, sky: sky, seen: seen, brushes: brushes.length, fly: leaves.filter(function (l) { return l.state !== "rest"; }).length, held: leaves.filter(function (l) { return l.state === "held"; }).length }; } });
})();
