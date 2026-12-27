// Tarot Card, told by scrolling. Must be loaded before scenes.js, which brings the tools.
// The deck opens. The Star of 2024 turns up, its layers lift as in the AR work, and the AI version of 2026 is drawn over it from
// the left. Its parts are named. Then the same for The World, and both stand side by side.
(function () {
  "use strict";
  var before = window.SideScenes;
  // where each trimmed layer lies on the card: left, top, right, bottom (made by tarot-layers.py)
  var BOX = {"star-0sky":[0.0,0.0,1.0,1.0],"star-1moon":[0.4963,0.0,0.99,0.3442],"star-2cloud":[0.0,0.07,1.0,0.372],"star-3disc":[0.1537,0.0997,0.8825,0.6654],"star-4far":[0.0,0.558,0.7937,1.0],"star-5sea":[0.0,0.8245,1.0,1.0],"star-6hill":[0.0663,0.582,1.0,1.0],"star-7hero":[0.025,0.0959,0.9587,0.7996],"star-8title":[0.0213,0.0,0.9888,0.2819],"star2-0sky":[0.0,0.0,1.0,1.0],"star2-1moon":[0.4975,0.0,0.9888,0.3432],"star2-2cloud":[0.0,0.1448,1.0,0.3653],"star2-3disc":[0.0138,0.0,1.0,0.768],"star2-4far":[0.0,0.558,0.7925,1.0],"star2-4birds":[0.0262,0.5599,1.0,0.7776],"star2-7near":[0.0,0.5887,1.0,1.0],"star2-7hero":[0.0,0.0709,0.9587,0.7996],"star2-8title":[0.0,0.0,1.0,0.2819],"world-0sky":[0.0,0.0,1.0,1.0],"world-1disc":[0.3912,0.0249,0.7262,0.2819],"world-2far":[0.0,0.0834,0.9087,0.906],"world-3sea":[0.0,0.6654,1.0,1.0],"world-4cloud":[0.0,0.0,1.0,0.4535],"world-5rock":[0.5525,0.4861,1.0,0.9779],"world-5wave":[0.2812,0.7987,0.8187,1.0],"world-6hero":[0.0,0.396,0.48,1.0],"world-7near":[0.0,0.6999,1.0,1.0],"world-8title":[0.0,0.2148,1.0,0.4775],"world2-0sky":[0.0,0.0,1.0,1.0],"world2-1disc":[0.02,0.0259,0.7262,0.2809],"world2-2far":[0.0,0.0834,0.9087,0.906],"world2-3sea":[0.0,0.6654,1.0,1.0],"world2-4cloud":[0.0,0.0316,1.0,0.4794],"world2-5birds":[0.2013,0.3902,1.0,0.7785],"world2-5rock":[0.5525,0.4065,1.0,0.9789],"world2-5wave":[0.2812,0.7987,0.8187,1.0],"world2-6hero":[0.0,0.2838,0.48,1.0],"world2-7near":[0.0,0.6999,1.0,1.0],"world2-8title":[0.0,0.209,1.0,0.4727]};
  // layer, how far it stands off the card
  var STAR = [["0sky", 0], ["1moon", .04], ["2cloud", .08], ["3disc", .13], ["4far", .18], ["5sea", .22], ["6hill", .25], ["7hero", .31], ["8title", .42]],
    STAR2 = [["0sky", 0], ["1moon", .04], ["2cloud", .08], ["3disc", .13], ["4far", .18], ["4birds", .21], ["7near", .25], ["7hero", .31], ["8title", .42]],
    WORLD = [["0sky", 0], ["1disc", .04], ["2far", .09], ["3sea", .14], ["4cloud", .18], ["5rock", .24], ["5wave", .28], ["6hero", .32], ["7near", .37], ["8title", .45]],
    WORLD2 = [["0sky", 0], ["1disc", .04], ["2far", .09], ["3sea", .14], ["4cloud", .18], ["5birds", .22], ["5rock", .24], ["5wave", .28], ["6hero", .32], ["7near", .37], ["8title", .45]];

  window.SideScenes = function (SCENES, k) {
    if (before) before(SCENES, k);
    var gl = k.gl, step = k.step, mix = k.mix, spin = k.spin, qmul = k.qmul, turn = k.turn, add = k.add, clamp = k.clamp;

    SCENES.tarot = function () {
      k.sharp(1.75);
      var R = 1043 / 800, dir = k.here + "../tarot/", cam = k.camera(1300, 800, 500, 1600, 1000, .5), sheet = k.sheet(16, 1, function (u, v) { return [u, v, 0]; });
      var back = k.picture(dir + "back.webp"), green = k.hex("#17594a"), hand = { x: 0, y: 0, to: [0, 0] };
      function set(old, now, a, b, face, face2) {
        var parts = []; [[a, old, 0], [b, now, 1]].forEach(function (s) { s[0].forEach(function (l) { var n = s[1] + "-" + l[0]; parts.push({ map: k.picture(dir + "page/" + n + ".webp"), box: BOX[n], lift: l[1], now: s[2] }); }); });
        parts.sort(function (x, y) { return x.lift - y.lift || x.now - y.now; });
        return { face: k.picture(k.here + "../img/" + face + ".webp"), face2: k.picture(dir + face2 + ".webp"), parts: parts };
      }
      var star = set("star", "star2", STAR, STAR2, "tarot-star", "star2"), world = set("world", "world2", WORLD, WORLD2, "tarot-world", "world2");
      var pins = [].slice.call(k.el.querySelectorAll("[data-pin]")).map(function (e) { var d = e.dataset.pin.split(" "); return { el: e, card: d[0], at: [+d[1], +d[2], +d[3]], left: d[4] === "left" }; });
      // cut: the AI version shows left of it, the original right of it
      var P = k.prog("in vec3 pos;in vec2 uv;out vec2 U,T;out vec3 N;" + k.VIEW + "uniform vec4 box;uniform float ratio,bow,lift,grow;void main(){T=uv;U=mix(box.xy,box.zw,uv);vec2 c=vec2(U.x-.5,(.5-U.y)*ratio)*grow;" +
        "N=rt(normalize(vec3(2.*bow*(U.x-.5),0.,1.)));gl_Position=look(rt(vec3(c,lift-bow*(U.x-.5)*(U.x-.5)))+move);}",
        "in vec2 U,T;in vec3 N;uniform sampler2D map;uniform float ratio,shade,drop,a,soft,cut,side;out vec4 o;void main(){vec2 q=(U-.5)*vec2(1.,ratio);float d=length(max(abs(q)-vec2(.45,ratio*.5-.05),0.))-.05;float w=max(fwidth(d),.002),m=1.-smoothstep(-w,w*.5,d);" +
        "if(shade>0.){o=vec4(.01,.10,.08,shade*(1.-smoothstep(-.09,.03,d)));return;}float e=side==0.?1.:side>0.?step(U.x,cut):step(cut,U.x);" +
        "if(drop>0.){o=vec4(.16,.03,.16,texture(map,T,4.5).a*drop*e*m);return;}" +
        "vec4 c=texture(map,T);float l=.80+.24*abs(normalize(N).z)+.05*N.x;vec3 k=c.rgb*l;if(side!=0.&&cut>.0&&cut<1.)k=mix(k,vec3(1.,.97,.86),.85*exp(-abs(U.x-cut)*90.)+.18*exp(-abs(U.x-cut)*16.));o=vec4(k,c.a*a*e*mix(m,1.,soft));}");
      var ALL = [0, 0, 1, 1];
      function put(v) { var d = { lens: cam.L, ratio: R, box: ALL, bow: 0, lift: 0, grow: 1, a: 1, soft: 0, shade: 0, drop: 0, cut: 0, side: 0 }; for (var n in v) d[n] = v[n]; P(d); sheet.draw(); }
      function shadow(v, s) { put({ rot: v.rot, move: add(v.move, [.03 * v.grow, -.05 * v.grow, -.01]), grow: v.grow, map: back, shade: s, bow: v.bow || 0 }); }
      function show(set, v, deep, cut) {
        var both = cut > 0 && cut < 1; shadow(v, .3);
        [[set.face, -1], [set.face2, 1]].forEach(function (f) { if (both || (f[1] > 0) === (cut >= 1)) put({ rot: v.rot, move: v.move, grow: v.grow, map: f[0], cut: cut, side: both ? f[1] : 0 }); });
        if (deep <= 0) return;
        set.parts.forEach(function (l, i) {
          if (!both && !!l.now !== (cut >= 1)) return;
          var up = l.lift * deep * v.grow, side = both ? l.now ? 1 : -1 : 0, z = { rot: v.rot, move: v.move, grow: v.grow, map: l.map, box: l.box, cut: cut, side: side };
          if (l.lift > .05 && l.map.ready) { z.lift = up * .55; z.drop = .30 * deep; put(z); z.drop = 0; }
          z.lift = up; z.a = l.map.ready ? l.now ? 1 : step(0, .12, deep) : 0; z.soft = l.lift ? 1 : 0; put(z);
        });
      }
      k.el.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; hand.to = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5]; }, { passive: true });
      var lid = k.el.querySelector(".lid"), tag = k.el.querySelector(".cine-tag");

      k.play(function (p, t, cam) {
        var s = k.size(), n = s.tall ? 13 : 22, mid = Math.floor(n / 2), i, line = function (a, b) { return clamp((p - a) / (b - a)); };
        if (lid) { lid.style.opacity = 1 - step(.012, .05, p); lid.style.visibility = p > .05 ? "hidden" : ""; } if (tag) tag.textContent = "";
        hand.x += (hand.to[0] - hand.x) * .06; hand.y += (hand.to[1] - hand.y) * .06;
        gl.clearColor(green[0], green[1], green[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        // one unit is the width of a card in the deck
        var unit = s.tall ? s.w * .36 : Math.min(s.h * .33, s.w * .19), z = cam.s * 1300 / unit, big = (s.tall ? Math.min(s.w * .60, s.h * .30) : Math.min(s.h * .56, s.w * .32)) / unit;
        var fan = step(.015, .13, p), rise = step(.15, .23, p), leave = step(.18, .27, p), pivot = s.tall ? 3 : 3.4, spread = s.tall ? .115 : .083, home = cam.at(0, s.tall ? -.10 : -.12, z), off_ = s.tall ? 0 : .10, front = cam.at(off_ * (1 - step(.915, .965, p)), s.tall ? .20 : -.02, z);
        if (leave < 1) for (i = 0; i < n; i++) {
          if (i === mid && rise > 0) continue;
          var a = (i - (n - 1) / 2) * -spread * fan, v = { rot: spin([0, 0, 1], a + (1 - fan) * Math.sin(i * 7) * .015), move: add(home, [Math.sin(-a) * pivot + (1 - fan) * (i - n / 2) * .004, (Math.cos(a) - 1) * pivot - leave * 4.4 + (1 - fan) * i * .006 + Math.sin(t * .8 + i * .5) * .012 * fan, 0]), grow: 1, bow: .05 };
          shadow(v, .20); v.map = back; put(v);
        }
        var end = step(.915, .965, p), gap = s.tall ? .56 : .60, small = s.tall ? s.w * .42 / unit : big * .9, at = { star: null, world: null };
        function lean(yaw, deep) { return qmul(spin([0, 1, 0], yaw + (Math.sin(t * .55) * .06 + hand.x * .5) * deep), spin([1, 0, 0], (Math.sin(t * .45) * .04 + hand.y * .3 + .10) * deep)); }
        function face(set, name, flip, yaw, deep, cut, move, grow) {   // flip: 0 shows the back, 1 the picture
          var ang = Math.PI * (1 - flip) + yaw, q = lean(ang, deep), v = { rot: q, move: move, grow: grow };
          if (Math.cos(ang) < 0) { v.rot = qmul(q, spin([0, 1, 0], Math.PI)); shadow(v, .25); v.map = back; put(v); } else { show(set, v, deep, cut); at[name] = { v: v, deep: deep }; }
        }
        if (rise > 0) {   // The Star
          var deep = step(.27, .33, p) * (1 - step(.545, .59, p)), off = step(.565, .63, p) * (1 - end), side = [-gap * small * end, 0, 0], m = k.mix3(home, front, rise);
          m = add(m, [0, .35 * Math.sin(Math.PI * rise), 0]); m = add(add(m, side), [-off * (s.w / unit * .5 + big * 1.1), 0, 0]);
          if (off < 1) face(star, "star", step(.19, .26, p), mix(-.62, .52, line(.27, .55)) * deep, deep, mix(-.02, 1.02, line(.355, .465)), m, mix(mix(1, big, rise), small, end));
        }
        var come = step(.575, .65, p); if (come > 0) {   // The World
          var deep2 = step(.655, .705, p) * (1 - step(.895, .935, p));
          face(world, "world", step(.575, .645, p), mix(-.62, .52, line(.655, .90)) * deep2, deep2, mix(-.02, 1.02, line(.725, .815)), add(front, [(1 - come) * (s.w / unit * .5 + big * 1.1) + gap * small * end, 0, 0]), mix(big, small, end));
        }
        // the names of the parts: a point on the card, a line, a word beside the card
        pins.forEach(function (n) {
          var c = at[n.card], on = n.card === "star" ? step(.475, .495, p) * (1 - step(.535, .55, p)) : step(.825, .845, p) * (1 - step(.885, .90, p));
          n.el.style.opacity = c ? on : 0; if (!c || !on) return;
          var g = c.v.grow, q = add(c.v.move, turn(c.v.rot, [(n.at[0] - .5) * g, (.5 - n.at[1]) * R * g, n.at[2] * c.deep * g])), x = ((cam.L[0] * q[0] + cam.L[2] * q[2]) / -q[2] * .5 + .5) * s.w, y = (.5 - (cam.L[1] * q[1] + cam.L[3] * q[2]) / -q[2] * .5) * s.h;
          var edge = s.w * (.5 + off_ / 2) + (n.left ? -1 : 1) * g * unit * (s.tall ? .56 : .66);
          n.el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; n.el.style.setProperty("--len", Math.max(14, Math.abs(edge - x)).toFixed(1) + "px");
        });
      }, cam, 9, 10, .5, .5);
    };
  };
})();
