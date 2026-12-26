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
  var cutAt = 0, shotAt = 0, sky = 0, turned = 0, mood = { sky: [1, 1, 1], low: [1, 1, 1], amount: 0, light: [1, 1, 1] };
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
  function frameBody() {
    var x0 = maskW, y0 = maskH, x1 = 0, y1 = 0;
    for (var y = 0; y < maskH; y += 2) for (var x = 0, r = y * maskW; x < maskW; x += 2) if (mask[r + x] > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    around = x1 > x0 ? [x0 / maskW, y0 / maskH, x1 / maskW, y1 / maskH] : [0, 0, 1, 1];
  }
  var BONES = [[13, 15], [15, 19], [14, 16], [16, 20], [11, 13], [12, 14], [25, 27], [27, 31], [26, 28], [28, 32], [0, 0]];
  function look(now, dt) {
    if (!tracker || video.readyState < 2 || video.currentTime === lastTime) return;
    lastTime = video.currentTime;
    // One shot for both the cut-out and the paint, so they never drift apart when someone moves fast.
    // At full speed half of the last picture stays, which calms the camera's grain. The longer the gap, the less stays.
    shotCtx.globalAlpha = 1 - Math.pow(.5, Math.max(1, (now - shotAt) / 33)); shotAt = now; shotCtx.drawImage(video, 0, 0, shot.width, shot.height);
    smallCtx.drawImage(shot, 0, 0, small.width, small.height);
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
        frameBody();
        art.upload(art.mask, mask, maskW, maskH);
        read(r.landmarks[0], now);
      } else { joints = {}; brushes = []; }
      body = found && sure; fresh = body;
    });
    if (swap) { swap = false; where = "CPU"; tracker.close(); tracker = null; makeTracker().catch(function (e) { console.error(e); leaveCamera(); noCamera(); }); }
  }
  // On a loose leash: small trembling of the tracking moves nothing, a real step pulls everything along.
  function follow(a, x, y) { var dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy), k = Math.max(0, d - .012) / (d || 1); a.x += dx * k; a.y += dy * k; }
  function read(p, now) {
    var s = stand(), next = {};
    BONES.concat([[11, 12]]).forEach(function (b) { b.forEach(function (i) {
      if (p[i].visibility < .5) return;
      var at = toArt(p[i], s), old = joints[i], dt = old ? Math.max(.016, (now - old.t) / 1000) : 1;
      next[i] = { x: at[0], y: at[1], t: now, vx: old ? (at[0] - old.x) / dt * .6 + old.vx * .4 : 0, vy: old ? (at[1] - old.y) / dt * .6 + old.vy * .4 : 0 };
    }); });
    joints = next;
    // The dabs travel with the body instead of standing still like a screen in front of it.
    var mid = { x: 1 - (p[11].x + p[12].x) / 2, y: (p[11].y + p[12].y) / 2 }; follow(drift, mid.x, mid.y);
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
    follow(face, fx, fy); if (Math.abs(r - face.r) > face.r * .12) face.r = r;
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
    // The visitor is painted off screen first. Base coat: the camera picture, mirrored, in Sisley's colors.
    coat: ["in vec2 q;void main(){gl_Position=vec4(q*2.-1.,0,1);}",
      "uniform vec4 part;uniform vec2 whole;uniform sampler2D cam,palette;uniform float gain;uniform vec3 lamp;layout(location=0)out vec4 o;layout(location=1)out vec4 o2;" + SISLEY +
      "void main(){vec2 p=(gl_FragCoord.xy+part.xy)/whole;o=o2=vec4(sisley(see(cam,vec2(1.-p.x,p.y),1.2)),1);}"],
    // Then real pieces of the painting. Each one is picked by color, turned along the form it covers, and lends its brushwork, not its color.
    piece: ["in vec2 q;uniform vec4 part,area,like;uniform vec2 whole,grid,drift,size;uniform float gain,fine;uniform vec3 lamp,face;uniform sampler2D cam,mask,palette,pieces;out vec2 k,from,at;out vec3 tone;" + SISLEY +
      "float h(float n){return fract(sin(n*12.9898)*43758.5453);}float g(vec2 p){return dot(textureLod(cam,p,2.5).rgb,vec3(.3,.59,.11))+textureLod(mask,p,0.).r*.3;}" +
      "void main(){int all=int(grid.x*grid.y),i=(gl_InstanceID*7919)%all;float n=float(i);vec2 cell=vec2(i%int(grid.x),i/int(grid.x));float r1=h(n+1.3),r2=h(n+7.1),r3=h(n+13.7),r4=h(n+23.9);" +
      "vec2 p=area.xy+fract((cell+.5+(vec2(r1,r2)-.5)*1.1)/grid+drift)*area.zw,c=p*whole,s=vec2(1.-p.x,p.y);gl_Position=vec4(2,2,2,1);k=from=at=vec2(0);tone=vec3(0);" +
      "if(textureLod(mask,s,0.).r<.3||any(lessThan(c,part.xy-40.))||any(greaterThan(c,part.xy+part.zw+40.))||(fine>.5&&length((p-face.xy)*vec2(whole.x/whole.y,1.))>face.z*(1.05+r3*.12)))return;" +
      // Which way does the form run here? Measured over a small neighborhood, so the strokes agree with each other.
      "float a=0.,b=0.,d=0.;vec2 e=6./whole;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 m=s+vec2(x,y)*e*1.4;float gx=g(m-vec2(e.x,0))-g(m+vec2(e.x,0)),gy=g(m+vec2(0,e.y))-g(m-vec2(0,e.y));a+=gx*gx;b+=gy*gy;d+=gx*gy;}" +
      // Where nothing runs anywhere, a loose slant of its own takes over, little by little.
      "float own=-.6+(r3-.5)*.9-1.5708;a+=.0016*cos(own)*cos(own);b+=.0016*sin(own)*sin(own);d+=.0016*sin(own)*cos(own);float turn=.5*atan(2.*d,a-b)+1.5708;" +
      "tone=sisley(see(cam,s,1.2));ivec3 t=ivec3(sisley(see(cam,s,4.))*15.+.25+r2*.5);vec3 f=texelFetch(pieces,ivec2(t.r+16*t.g,t.b*8+int(r4*7.99)),0).rgb;float w=f.b*3.14159;" +
      "k=q*2.-1.;vec2 v=k*size*(.85+r1*.3);from=f.rg*vec2(1638.,1136.)+vec2(v.x*cos(w)-v.y*sin(w),v.x*sin(w)+v.y*cos(w));at=c+vec2(v.x*cos(turn)-v.y*sin(turn),v.x*sin(turn)+v.y*cos(turn))-part.xy;gl_Position=vec4(at/part.zw*2.-1.,0,1);}",
      "in vec2 k,from,at;in vec3 tone;uniform vec4 like;uniform vec2 sheet;uniform sampler2D full,coat;out vec4 o;void main(){vec2 u=from/vec2(1638.,1136.);vec3 d=texture(full,u).rgb-textureLod(full,u,3.6).rgb;" +
      "float a=clamp((1.-dot(k,k)-dot(d,vec3(1.)))*2.2,0.,1.);if(a<.01)discard;o=vec4(mix(texture(coat,at/sheet).rgb,tone,like.y)+d*like.x,1.)*a;}"],
    // Last, onto the road: cut out with a slightly ragged edge, as if the brush went around them.
    person: ["in vec2 q;uniform vec4 view,box;out vec2 u;void main(){vec2 a=box.xy+q*box.zw;u=q;vec2 c=(a-view.xy)/view.zw;gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0,1);}",
      "in vec2 u;uniform sampler2D paint,mask;uniform vec4 part;uniform vec2 whole,sheet,slide;uniform float show;out vec4 o;" + LIGHT +
      "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}" +
      "void main(){vec2 p=u*whole,g=p-slide;vec2 e=(vec2(n(g/9.),n(g/9.+31.))-.5)*9.+(vec2(n(g/3.),n(g/3.+17.))-.5)*4.,m=(p+e)/whole;float a=smoothstep(.46,.60,texture(mask,vec2(1.-m.x,m.y)).r);if(a<.01)discard;" +
      "o=vec4(lit(texture(paint,clamp(p-part.xy,vec2(.5),part.zw-.5)/sheet).rgb),1.)*a*show;}"],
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
    art = { full: texture(pics[0], true), back: texture(pics[1]), masks: texture(pics[2]), atlas: leafSheet, palette: texture(pics[3]), pieces: texture(pics[4]), cam: texture(), mask: texture() };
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
    // The style sheet gives the canvas the painting's own shape, so all of it shows. Only on a phone held upright it fills the screen, with the ground in sight.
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
    if (show < .01 || !painted) return;
    var s = stand(), u = use("person"); bind(u, { paint: painted.texture, mask: art.mask });
    gl.uniform4f(u.box, s.x, s.y, s.w, s.h); gl.uniform1f(u.show, show); gl.uniform4fv(u.part, painted.part); gl.uniform2fv(u.whole, painted.whole); gl.uniform2fv(u.slide, painted.slide); gl.uniform2f(u.sheet, painted.width, painted.height);
    gl.bindVertexArray(art.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function repaint() {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art.cam); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shot); gl.generateMipmap(gl.TEXTURE_2D);
    // Paint only where the visitor is and the screen shows it, one pixel for one pixel of the painting.
    var s = stand(), whole = [Math.round(s.w), Math.round(s.h)], edge = 30;
    var x0 = Math.floor(Math.max((1 - around[2]) * s.w - edge, view.x - s.x, 0)), x1 = Math.ceil(Math.min((1 - around[0]) * s.w + edge, view.x + view.w - s.x, whole[0]));
    var y0 = Math.floor(Math.max(around[1] * s.h - edge, 0)), y1 = Math.ceil(Math.min(around[3] * s.h + edge, whole[1])), part = [x0, y0, x1 - x0, y1 - y0];
    if (part[2] < 16 || part[3] < 16) return;
    if (!easel || easel.w < part[2] || easel.h < part[3]) setEasel(Math.max(part[2], easel ? easel.w : 0), Math.max(part[3], easel ? easel.h : 0));
    gl.viewport(0, 0, part[2], part[3]); gl.disable(gl.BLEND); gl.bindVertexArray(art.quad);
    function set(u) { gl.uniform4fv(u.part, part); gl.uniform2fv(u.whole, whole); gl.uniform1f(u.gain, gain); gl.uniform3fv(u.lamp, cast); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, easel.both); var u = use("coat"); bind(u, { cam: art.cam, palette: art.palette }); set(u); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, easel.one); gl.enable(gl.BLEND); u = use("piece"); set(u);
    bind(u, { cam: art.cam, mask: art.mask, palette: art.palette, pieces: art.pieces, full: art.full, coat: easel.coat });
    gl.uniform2f(u.sheet, easel.w, easel.h); gl.uniform3f(u.face, face.x, face.y, face.r);
    // [half length and width of a piece, spacing, how much of its relief, how much of one single color, face only]
    var wide = face.r * s.h / s.w;
    [[21, 10, 12.5, .8, .5, 0], [15, 7.5, 9, .5, .45, 1]].forEach(function (d) {
      var a = d[5] ? [face.x - wide * 1.2, face.y - face.r * 1.2, wide * 2.4, face.r * 2.4] : [0, 0, 1, 1], gx = Math.round(whole[0] * a[2] / d[2]), gy = Math.round(whole[1] * a[3] / d[2]);
      if (gx < 2 || gy < 2) return;
      gl.uniform4fv(u.area, a); gl.uniform2f(u.grid, gx, gy); gl.uniform2f(u.size, d[0], d[1]); gl.uniform4f(u.like, d[3], d[4], 0, 0); gl.uniform1f(u.fine, d[5]); gl.uniform2f(u.drift, d[5] ? 0 : drift.x, d[5] ? 0 : drift.y);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, gx * gy);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    painted = { texture: easel.paint, width: easel.w, height: easel.h, part: part, whole: whole, slide: [drift.x * whole[0], drift.y * whole[1]] };
  }
  function setEasel(w, h) {
    if (easel) { [easel.coat, easel.paint].forEach(function (t) { gl.deleteTexture(t); }); [easel.both, easel.one].forEach(function (f) { gl.deleteFramebuffer(f); }); }
    function sheet() { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    function frameOf(list) { var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); list.forEach(function (t, i) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); }); gl.drawBuffers(list.map(function (t, i) { return gl.COLOR_ATTACHMENT0 + i; })); return f; }
    var coat = sheet(), paint = sheet(); easel = { w: w, h: h, coat: coat, paint: paint, both: frameOf([paint, coat]), one: frameOf([paint]) };
  }
  // Dark rooms and bright windows: bring the visitor to about the brightness of the painting.
  var easel = null, painted = null, around = [0, 0, 1, 1];   // around: the box the visitor fills in the camera picture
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
    return ready = ready || Promise.all([load(img + "beyondframe-sisley-original.webp"), load(img + "beyondframe-sisley-filled.webp"), load(base + "masks.webp"), load(base + "palette.webp"), load(base + "pieces.webp")]).then(makeArt);
  }
  function start(withCamera) {
    dialog.showModal(); open = true; if (document.fonts) document.fonts.load("italic 46px Display"); print.hidden = true; tell(""); dialog.classList.remove("in");
    prepare().then(function () {
      if (!open) return;
      last = 0; view.done = false; sky = 0; frame = requestAnimationFrame(loop);
      requestAnimationFrame(function () { dialog.classList.add("in"); });
      snap.hidden = false;
      dialog.dispatchEvent(new CustomEvent("work-played", { bubbles: true }));   // for the visitor's pancake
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
        shot.width = 1280; shot.height = Math.round(1280 * video.videoHeight / video.videoWidth);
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
    c.width = w + m * 2; c.height = h + m * 2 + 92; x.fillStyle = "#f7f1e6"; x.fillRect(0, 0, c.width, c.height);
    var k = Math.max(w / canvas.width, h / canvas.height), sw = w / k, sh = h / k;
    x.drawImage(canvas, (canvas.width - sw) / 2, canvas.height - sh, sw, sh, m, m, w, h);
    // Below the picture, a museum label: the painting on the left, where the photo was taken on the right.
    var serif = "Display, serif", sans = "Text, sans-serif", one = h + m + 62, two = one + 40;
    x.fillStyle = "#2b2a26"; x.textBaseline = "alphabetic";
    x.font = "italic 46px " + serif; x.fillText("The Road to Louveciennes", m, one); x.font = "24px " + sans; x.fillText("Alfred Sisley, 1874", m, two);
    x.textAlign = "right"; x.font = "46px " + serif; x.fillText("Beyond Frame", c.width - m, one); x.font = "24px " + sans; x.fillText("whomakespancakes.com", c.width - m, two);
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
