// ABOUT: the photo lies in a puddle of batter, and scrolling stacks what she is made of, one layer at a time.
// Without this script, or with less motion, the photo keeps its round corners and the layers are a plain list beside the finished stack.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, clamp = v => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a + (b - a) * t;
  if (calm) return;

  // ── the photo in batter ──
  (() => {
    const box = document.querySelector(".about-pic"), img = box && box.querySelector("img"), cv = box && box.querySelector("canvas"), gl = cv && cv.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) return;
    const VERTEX = `#version 300 es
    in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
    const FRAGMENT = `#version 300 es
    precision highp float;
    uniform vec2 uS; uniform float uD, uT, uR, uPush; uniform vec2 uMouse; uniform sampler2D uPic; out vec4 o;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float pool(vec2 p){
      vec2 d = (p - uS*.5)*vec2(1.27, 1.); float a = atan(d.y, d.x), r = uR;
      float wobble = .036*sin(a*3.+.6) + .020*sin(a*5.-1.7+uT*.5) + .018*sin(a*8.+2.3-uT*.4);
      vec2 m = (uMouse - uS*.5)*vec2(1.27, 1.); float turn = a - atan(m.y, m.x); wobble += uPush*.075*exp((cos(turn)-1.)*7.);   // the edge reaches for the pointer
      return r*(1. + wobble) - length(d);
    }
    void main(){
      vec2 p = vec2(gl_FragCoord.x, uS.y*uD - gl_FragCoord.y)/uD; float F = pool(p); vec2 e = vec2(1., 0.);
      vec2 g = vec2(pool(p+e)-pool(p-e), pool(p+e.yx)-pool(p-e.yx))*.5; g /= max(length(g), 1.);
      vec3 base = vec3(1.) - (F < 0. ? (.20*exp(F/12.) + .07*exp(F/30.))*smoothstep(0., 26., min(min(p.x, uS.x-p.x), min(p.y, uS.y-p.y))) : 0.)*vec3(.75,.85,1.);
      float w = min(uS.x, 480.)*.066, x = max(F, 0.)/w, see = smoothstep(1.15, 2.2, x);
      float slope = x < 1. ? .8*(1.-x)/sqrt(max(1.-(1.-x)*(1.-x), .07)) : -.22*smoothstep(1., 1.5, x)*(1.-smoothstep(1.7, 2.2, x)); vec3 n = normalize(vec3(-g*slope, 1.));
      float hole = 0.; vec3 k = n; vec2 i = floor(p/28.);
      for (int Y=-1; Y<2; Y++) for (int X=-1; X<2; X++) { vec2 j = i+vec2(X,Y); if (hash(j+1.) < .62) continue; vec2 q = p - (j+.5+(vec2(hash(j+2.), hash(j+9.))-.5)*.8)*28.; float R = mix(1.6, 4.6, hash(j+4.)), d = length(q); hole = max(hole, 1.-smoothstep(R-1.2, R, d)); k.xy += q/R*.5*(1.-smoothstep(R*.6, R*1.25, d)); }
      hole *= smoothstep(.35, .7, x)*(1.-see); if (hole > 0.) n = normalize(k);
      vec3 L = normalize(vec3(-.4, -.7, 1.)); float light = clamp(dot(n, L), 0., 1.), top = pow(clamp(dot(n, normalize(L+vec3(0,0,1))), 0., 1.), 46.);
      vec3 batter = vec3(.98,.87,.62)*mix(vec3(.74,.64,.50), vec3(1.06), smoothstep(.15, .95, light)); batter = mix(batter, vec3(.86,.58,.27), .6*smoothstep(1.1, 2., x)); batter *= 1.-.12*hole;
      vec2 half_ = vec2(uS.y*.75, uS.y)*.485; vec2 uv = (p - uS*.5 - n.xy*mix(20., 0., see))/half_*.5+.5;
      vec3 c = mix(batter, texture(uPic, uv).rgb, see) + top*.30*(1.-see);
      o = vec4(mix(base, c, smoothstep(-1., .6, F*uD)), 1.);
    }`;
    const pr = gl.createProgram(); [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); });
    gl.bindAttribLocation(pr, 0, "a"); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ["uS", "uD", "uT", "uR", "uPush", "uMouse"].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    let W, H, D, seen = true, start = 0, last = 0, push = 0, near = 0, mouse = [0, 0];
    const size = () => { W = cv.clientWidth; H = cv.clientHeight; D = Math.min(devicePixelRatio || 1, 2); cv.width = W * D; cv.height = H * D; gl.viewport(0, 0, cv.width, cv.height); };
    addEventListener("pointermove", e => { const r = cv.getBoundingClientRect(); mouse = [e.clientX - r.left, e.clientY - r.top]; near = e.clientX > r.left - 60 && e.clientX < r.right + 60 && e.clientY > r.top - 60 && e.clientY < r.bottom + 60 ? 1 : 0; });
    const draw = now => {
      if (!seen) { last = 0; return; }
      if (cv.clientWidth !== W || cv.clientHeight !== H) size();
      start = start || now; const t = (now - start) / 1000, dt = last ? Math.min(.05, (now - last) / 1000) : 0, v = clamp(t / 1.5), grow = 1 - Math.pow(1 - v, 3) * Math.cos(v * 4.5); last = now;
      push += (near - push) * (1 - Math.exp(-dt * 5));
      gl.uniform2f(U.uS, W, H); gl.uniform1f(U.uD, D); gl.uniform1f(U.uT, t); gl.uniform1f(U.uR, H * .445 * Math.max(.02, grow)); gl.uniform1f(U.uPush, push); gl.uniform2f(U.uMouse, mouse[0], mouse[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3); requestAnimationFrame(draw);
    };
    img.decode().then(() => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      box.classList.add("in-batter"); new IntersectionObserver(l => { const was = seen; seen = l[0].isIntersecting; if (seen && !was) requestAnimationFrame(draw); }).observe(box); requestAnimationFrame(draw);
    }).catch(() => {});
    cv.addEventListener("webglcontextlost", () => { seen = false; box.classList.remove("in-batter"); });
  })();

  // ── the stack ──
  const recipe = document.querySelector("[data-recipe]"); if (!recipe) return;
  const stage = recipe.firstElementChild, cv = stage.querySelector("canvas"), c = cv.getContext("2d"), steps = [...recipe.querySelectorAll(".mk-steps > li")], flavors = [...recipe.querySelectorAll(".mk-flavors a")];
  const path = recipe.dataset.path, pics = {};
  // one unit is a pancake's radius, seen from 40 degrees above; boxes as in pancake.js: left, right, bottom, top
  const SE = Math.sin(40 * Math.PI / 180), CE = Math.cos(40 * Math.PI / 180), CAKE = [-1.08, 1.08, -.84, .86], FILM = [-1.12, 1.12, -1.75, .92], BERRY = [-.19, .19, -.19, .21], CHERRY = [-.22, .22, -.21, .55];
  const brick = n => { const e = n * .17 / 2 * .75 + .06; return [-e, e, -e * SE - .12, e * SE + .16]; };
  const BOX = n => /^(pancake|top)/.test(n) ? CAKE : /^(syrup|j\d)/.test(n) ? FILM : /^berry/.test(n) ? BERRY : n === "cherry-a" ? [-.22, .34, -.21, .55] : /^cherry/.test(n) ? CHERRY : /^balloon/.test(n) ? [-.32, .32, -.04, 1.4] : /^brick-22/.test(n) ? brick(4) : /^brick/.test(n) ? brick(5) : /^leaf/.test(n) ? [-.36, .36, -.3, .34] : [-1.15, 1.15, -.8, .8];
  const pic = n => { if (!pics[n]) { pics[n] = new Image(); pics[n].src = path + n + ".webp"; } return pics[n]; };

  // what lands, from the bottom up. at: how far down the list (in steps) it lands
  const items = []; let z = 0;
  const put = (name, at, x, y, h, o) => { pic(name); items.push(Object.assign({ name, at, x, y, z: h, turn: 0, k: 1, p: 0, v: 0, on: false }, o)); };
  const cake = (name, at, thick, x, turn, o) => { put(name, at, x, 0, z + thick, Object.assign({ turn, cake: true }, o)); z += thick * 2 - .045; };
  const juice = (name, at, x) => put(name, at, x, 0, z - .15, { soft: true });
  const around = (names, at, spots, up, o) => { spots.map((d, i) => [d, names[i % names.length], i]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).forEach(([d, n, i]) => { const a = d * Math.PI / 180, r = .87 + (i * 37 % 10) / 100; put(n, at + i * .012, r * Math.sin(a), -r * Math.cos(a), z + up, Object.assign({ turn: ((i * 53) % 17 - 8) / 9, k: .9 + (i * 29 % 10) / 28 }, o)); }); };
  cake("pancake-a", 0, .19, 0, .02);
  cake("pancake-c", 1, .215, .05, -.03);
  cake("pancake-e", 2, .2, -.04, .03);
  juice("j3-cherry", 3.02, 0); around(["cherry-c", "cherry-d", "cherry-c"], 3.03, [-66, -38, 8, 40, 63], .12); z += .17; cake("pancake-b", 3.1, .165, .03, -.02);
  juice("j1-berry", 3.27, 0); around(["berry-a", "berry-b", "berry-c"], 3.28, [-72, -50, -29, 5, 24, 52, 74], .11); z += .15; cake("pancake-d", 3.35, .175, -.03, .03);
  juice("j2-butter", 3.52, 0); z += .02; cake("top-b", 3.58, .195, .02, -.02);
  const top = z + .035; put("syrup-4-maple", 3.77, .02, 0, top - .19, { soft: true });
  put("balloon-a", 4.06, -.52, .3, top, { tied: true }); put("balloon-b", 4.1, -.34, .36, top, { tied: true, k: 1.22 }); put("balloon-a", 4.14, -.16, .28, top, { tied: true, k: .95 });
  [["brick-42", .16, .2, 0], ["brick-22b", .5, .12, 0], ["brick-22", .28, .16, .2]].forEach((b, i) => put(b[0], 4 + i * .035, b[1], b[2], top + .095 + b[3], { k: 1.15 }));
  put("leaf-b", 4.12, .6, -.18, top + .12, { turn: .4 }); [["berry-a", .08, -.32], ["berry-b", .36, -.42], ["berry-c", .22, -.24]].forEach((b, i) => put(b[0], 4.08 + i * .03, b[1], b[2], top + .15 + (i === 2 ? .16 : 0), { k: 1.15, turn: i - 1 })); put("cherry-a", 4.16, -.32, -.34, top + .16, { k: 1.1 });
  pic("shadow");

  let W, H, tall, R = 0, cx, cy, pos = null, last = 0, running = false, lean = 0, leanV = 0, wantLean = 0, squash = 0, squashV = 0, clock = 0, active = -1;
  const N = steps.length, size = () => { W = cv.clientWidth; H = cv.clientHeight; tall = innerWidth < 761; const D = Math.min(devicePixelRatio || 1, 2); cv.width = W * D; cv.height = H * D; c.setTransform(D, 0, 0, D, 0, 0); };

  function plate(r) {   // blue scallops, as in the pancake pictures
    c.save(); c.translate(cx, cy); c.scale(1, SE);
    c.fillStyle = "rgba(120,60,0,.20)"; c.beginPath(); c.ellipse(r * .06, r * .16, r * 1.66, r * 1.66, 0, 0, 7); c.fill();
    c.fillStyle = "#2b50cf"; c.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; c.moveTo(0, 0); c.arc(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, r * .2, 0, 7); } c.fill(); c.beginPath(); c.arc(0, 0, r * 1.52, 0, 7); c.fill();
    c.fillStyle = "#fff"; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * r * 1.53, Math.sin(a) * r * 1.53, r * .035, 0, 7); c.fill(); }
    c.strokeStyle = "#fff"; c.lineWidth = r * .022; c.beginPath(); c.arc(0, 0, r * 1.36, 0, 7); c.stroke(); c.restore();
  }
  function sprite(name, x, y, h, o) {
    const im = pic(name); if (!im.complete || !im.naturalWidth) return; const b = BOX(name), up = h * CE * (1 - squash * .10), X = cx + (x + lean * Math.pow(Math.max(h, 0), 1.45) * .11) * R, Y = cy - (y * SE + up) * R;
    c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.translate(X, Y); c.rotate((o.turn || 0) + lean * h * .035); c.scale(o.k * (1 + squash * .035) * (o.sx || 1), o.k * (o.sy == null ? 1 : o.sy)); c.drawImage(im, b[0] * R, -b[3] * R, (b[1] - b[0]) * R, (b[3] - b[2]) * R); c.restore();
  }
  function frame(now) {
    const at = recipe.getBoundingClientRect(); if (at.bottom < 0 || at.top > innerHeight) { running = false; last = 0; return; }
    if (cv.clientWidth !== W || cv.clientHeight !== H) size();
    const dt = last ? Math.min(.04, (now - last) / 1000) : .016; last = now; clock += dt;
    const room = at.height - stage.clientHeight, goal = -at.top / room * N; pos = goal;   // 0 to N: which step, and how far into it
    const step = Math.max(0, Math.min(N - 1, Math.floor(goal))); if (step !== active) { active = step; steps.forEach((s, i) => { s.classList.toggle("on", i === step); s.classList.toggle("done", i < step); }); }
    let height = .4;
    items.forEach(it => {
      const on = goal >= it.at - .35 + (it.at ? .35 : 0) && at.top < innerHeight * .45;
      if (on !== it.on) { it.on = on; }
      const was = it.p; it.p = clamp(it.p + dt / (it.soft ? .6 : .5) * (on ? 1 : -1.6));
      if (on && was < 1 && it.p === 1 && !it.soft) squashV += it.cake ? 5.5 : .9;   // everything under it gives a little
      if (it.p > .5) height = Math.max(height, it.z + (it.tied ? 1.75 * it.k : .3));
    });
    flavors.forEach((f, i) => f.classList.toggle("in", goal >= [3.02, 3.27, 3.52, 3.77][i]));
    squashV += (-squash * 260 - squashV * 13) * dt; squash += squashV * dt; leanV += ((wantLean - lean) * 60 - leanV * 5.5) * dt; lean += leanV * dt;
    // the camera steps back as the stack grows
    const fit = Math.min(W / 3.6, H * (tall ? .97 : .9) / (1.45 + Math.max(.9, height * CE))), limit = tall ? W / 3.7 : 230; R += ((Math.min(fit, limit)) - (R || Math.min(fit, limit))) * (1 - Math.exp(-dt * 3.2)); if (!R) R = Math.min(fit, limit);
    cx = W * .5; cy = H - R * 1.22 - (tall ? 6 : Math.max(H * .05, (H - R * (2.4 + height * CE)) * .42));
    c.clearRect(0, 0, W, H); plate(R);
    items.forEach(it => {
      if (it.p <= 0) return; const e = it.p, fall = 1 - e * e, o = { turn: it.turn, k: it.k };
      if (it.soft) { o.alpha = clamp(e * 3); o.k = it.k; o.sy = mix(.25, 1, 1 - Math.pow(1 - e, 3)); sprite(it.name, it.x, it.y, it.z, o); return; }   // sauces run out instead of falling
      const lift = fall * (H / R) * 1.05;
      if (it.cake) sprite("shadow", it.x, 0, it.z - .18, { k: 1, alpha: .7 * e * e });
      if (it.tied) o.turn += Math.sin(clock * 1.3 + it.x * 9) * .07 - lean * .12;
      sprite(it.name, it.x, it.y, it.z + lift, o);
    });
    requestAnimationFrame(frame);
  }
  const wake = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  recipe.classList.add("cook"); addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); wake();
  stage.addEventListener("pointermove", e => { if (e.pointerType === "mouse") wantLean = ((e.clientX / innerWidth) - .5) * 1.1; }); stage.addEventListener("pointerleave", () => { wantLean = 0; });
  cv.addEventListener("pointerdown", e => { const r = cv.getBoundingClientRect(); leanV += e.clientX - r.left > r.width / 2 ? -7 : 7; squashV += 5; });   // poke it
  steps.forEach((s, i) => s.querySelector("button").addEventListener("click", () => { const r = recipe.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - stage.clientHeight) * (i + (i === 3 ? .85 : .5)) / N, behavior: "smooth" }); }));
})();
