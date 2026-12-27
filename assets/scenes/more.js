// More scenes told by scrolling, for the side works. The tools come from scenes.js, which must be loaded after this file.
//   endless  Follow Receipt: every question of the unfollow screens, on one receipt that never stops
window.SideScenes = function (SCENES, k) {
  "use strict";
  var gl = k.gl, step = k.step, mix = k.mix, mix3 = k.mix3, hex = k.hex, rnd = k.rnd, spin = k.spin, qmul = k.qmul, turn = k.turn, add = k.add, clamp = k.clamp, VIEW = k.VIEW, FULL = k.FULL;
  var img = k.here + "../img/";
  function blend() { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
  function clear(c) { gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); }
  function covers(w, h) { var s = k.size(), c = Math.max(s.w / w, s.h / h); return [s.w / (w * c), s.h / (h * c)]; }   // the share of a picture that fills the screen
  function paintedOn(w, h, draw) {   // a drawn picture as a texture
    var c = document.createElement("canvas"), t = gl.createTexture(); c.width = w; c.height = h;
    function send() {
      draw(c.getContext("2d"), w, h); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      var x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (s) { gl.texParameteri(gl.TEXTURE_2D, s[0], s[1]); });
    }
    send(); if (document.fonts && document.fonts.load) document.fonts.load("700 30px Montserrat").then(send, function () {}); return t;
  }

  // ───────── What the dream is made of: rubber, glass and corrugated hose, lit by the dream's own sky, seen through a lens ─────────
  SCENES.endless = function () {
    var cam = k.camera(1500, 800, 500, 1600, 1000, .5), wall = hex("#e3e3e0"), LONG = 8;
    var ASK = [["Are you sure you want to unfollow?", "Unfollow"], ["Why are you ending this relationship?", "It’s personal."], ["How did you feel during this relationship?", "Joy"], ["What will you remember about this relationship?", "Good memories"], ["Are you hungry right now?", "No"], ["Did you drink water?", "Yes"], ["Do you still want to unfollow?", "Yes"], ["Are you sure?", "Yes"], ["So, you will never see me again?", "Yes"], ["Are you no longer curious about me?", "Yes"], ["Unfollow? Really?", "Yes"], ["Liar.", "I mean it"], ["How can you think so easily?", "Continue"], ["Do you really want a refund?", "Yes"]];
    var tape = paintedOn(512, 4096, function (g, w, h) {
      g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#111"; g.textBaseline = "top"; var font = "Montserrat, Arial, sans-serif", y = 70;
      function rule() { g.save(); g.setLineDash([9, 7]); g.lineWidth = 2; g.strokeStyle = "#111"; g.beginPath(); g.moveTo(36, y); g.lineTo(w - 36, y); g.stroke(); g.restore(); y += 34; }
      function say(t, px, right) { g.font = "700 " + px + "px " + font; var line = ""; t.split(" ").forEach(function (word) { var next = line ? line + " " + word : word; if (g.measureText(next).width > w - 84) { put(line); line = word; } else line = next; }); put(line); function put(l) { g.fillText(l, right ? w - 42 - g.measureText(l).width : 42, y); y += px * 1.28; } }
      g.font = "900 50px " + font; g.fillText("UNFOLLOW", (w - g.measureText("UNFOLLOW").width) / 2, y); y += 84; rule();
      say("FOLLOWER: YOU", 24); say("ORDER #0123", 24); y += 24; rule();
      var room = (h - y - 560 - ASK.length * 0) / ASK.length;
      ASK.forEach(function (a) { var from = y; say(a[0], 32); y += 14; say("→ " + a[1], 26, true); y = from + room - 34; rule(); });
      y += 16; g.font = "900 44px " + font; g.fillText("REFUND RECEIPT", (w - g.measureText("REFUND RECEIPT").width) / 2, y); y += 78; say("You are no longer following : ME :(", 26); y += 26;
      for (var x = 60, i = 0; x < w - 64; i++) { var b = 2 + Math.floor(rnd(i + 1) * 4) * 2; if (i % 2 === 0) g.fillRect(x, y, b, 90); x += b; }
      y += 104; g.font = "700 26px monospace"; g.fillText("CANCEL_0123", (w - g.measureText("CANCEL_0123").width) / 2, y); y += 60; say("This receipt symbolizes the end of our connection.", 22);
    });
    var strip = k.sheet(1, 760, null, true), box = k.sheet(1, 1, function (u, v) { return [u - .5, .5 - v, 0]; });
    var paper = k.prog("in vec3 pos,nor;in vec2 uv;out vec2 U;out vec3 N,P;" + VIEW + "void main(){U=uv;P=rt(pos)+move;N=rt(nor);gl_Position=look(P);}",
      "in vec2 U;in vec3 N,P;uniform sampler2D map;uniform float dark,out_,start;out vec4 o;void main(){float v=out_*(1.-U.y)-start;v=fract(v+4.);vec3 n=normalize(N);bool front=dot(n,normalize(-P))>0.;if(!front)n=-n;float d=max(dot(n,normalize(vec3(-.3,.6,.75))),0.);" +
      "vec3 c=(gl_FrontFacing?vec3(.93):texture(map,vec2(U.x,v)).rgb);o=vec4(c*(.74+.28*d),1);}");
    var plate = k.prog("in vec3 pos;in vec2 uv;out vec2 U;" + VIEW + "uniform vec2 big;void main(){U=uv;gl_Position=look(rt(pos*vec3(big,1.))+move);}",
      "in vec2 U;uniform float a;out vec4 o;void main(){vec2 p=(U-.5)*vec2(5.,1.);float d=length(max(abs(p)-vec2(2.15,.1),0.))-.16;float m=1.-smoothstep(-.01,.03,d),s=1.-smoothstep(0.,.03,max(abs(p.x)-1.75,abs(p.y-.07)-.035));" +
      "float sh=(1.-smoothstep(-.02,.25,length(max(abs(p-vec2(0.,.07))-vec2(2.1,.08),0.))-.12))*.28;o=vec4(mix(vec3(.2),mix(vec3(.985)-.06*U.y,vec3(.1),s),m),max(m,sh)*a);}");
    k.play(function (p, t, cam) {
      var s = k.size(), end = step(.84, 1, p), unit = s.tall ? .74 * s.w : Math.min(.30 * s.w, .52 * s.h), z = cam.s * 1500 / unit, high = s.h / unit, H1 = high * .72, R = .26, floor = -.25;
      var out = mix(.75, LONG, clamp(p / .86) * .5 + step(0, .86, p) * .5), more = 12 * step(.30, .82, p), own = out, D = H1 - floor, far = -2 * R;
      out += more;
      strip.shape(function (u, v) {
        var q = v < .0001 ? .0001 : v, d = (1 - q) * out, x = u - .5, y, zz, w = Math.sin(d * 1.4 + t * .8) * .02;   // d: how far this bit is from the slot
        d = q * out;
        if (d < H1) { y = d; zz = w * .4 * d; }
        else if (d < H1 + Math.PI * R) { var a = (d - H1) / R; y = H1 + Math.sin(a) * R; zz = -R + Math.cos(a) * R; }
        else if (d < H1 + Math.PI * R + D) { y = H1 - (d - H1 - Math.PI * R); zz = far; }
        else {   // folds up on the floor, back and forth
          var e = d - H1 - Math.PI * R - D, L = 1.5, n = Math.floor(e / L), f = e / L - n, dir = n % 2 ? 1 - f : f; y = floor + n * .02 + Math.sin(f * Math.PI) * .34; zz = far - dir * L * .55 - n * .30; x += Math.sin(n * 1.7) * .12 * 1 + (n % 2 ? .05 : -.05) * f;
        }
        return [x, y, zz];
      });
      clear(wall); blend();
      var Q = qmul(spin([1, 0, 0], end * .50), spin([0, 1, 0], end * -.66)), T = cam.at(mix(0, s.tall ? -.62 : -.36, end), mix(-.78, -.52, end), z * mix(1, s.tall ? 2.9 : 1.55, end));
      var v = { lens: cam.L, rot: Q, move: T, map: tape, out_: out / LONG, start: more / LONG, dark: 0 }; paper(v); strip.draw();
      gl.disable(gl.DEPTH_TEST); plate({ lens: cam.L, rot: Q, move: add(T, turn(Q, [0, -.04, .02])), big: [1.5, .3], a: 1 }); box.draw();
    }, cam, 9, 10, .5, .5);
  };
};
