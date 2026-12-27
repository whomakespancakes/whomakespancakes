// The first screen of home. "Who makes pancakes?" rises like dough where the pointer warms it;
// scrolling pours batter over it, and the answer is inside: who makes them, and why pancakes.
// Without WebGL 2 the same words stand still on the batter's yellow. With less motion the plain home stays.
(() => {
  const root = document.querySelector("[data-batter]");
  if (!root || !document.documentElement.classList.contains("tour-on")) return;
  const stage = root.firstElementChild, cv = stage.querySelector("canvas"), hint = stage.querySelector(".b-hint"), about = stage.querySelector(".b-about");
  const gl = cv.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  const still = () => root.classList.add("still");
  if (!gl) return still();

  const ASK = [["WHO MAKES", "PANCAKES?"], ["WHO", "MAKES", "PANCAKES?"]];   // wide, phone
  const ANSWER = "I DO.", LINK = "More about me", STORY = [["Who am I?", "I’m Esther, a designer and media artist. I design how people and technology meet: what you touch, how you move, and what answers back. It becomes interactive installations, games, and mixed reality. I studied graphic design at Pratt Institute and am now at Carnegie Mellon."], ["Why pancakes?", "My Korean name is Jeon Hae Joon. Say it out loud and it sounds like “someone who made you jeon,” a Korean pancake. Pancakes come in every flavor. So does my work."]];
  const SYRUP = "#8a3a10", YELLOW = "#f4c04e", FONT = "px Display", READ = "px Text";
  const POUR = 1.35;   // screens of scrolling until the batter covers everything; the height of .batter in site.css leaves a little more, to read
  const clamp = v => Math.max(0, Math.min(1, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;

  const VERTEX = `#version 300 es
  in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FRAGMENT = `#version 300 es
  precision highp float;
  uniform vec2 uS; uniform float uD, uT, uE;        // stage size, pixel ratio, time, pixels per texel of the type
  uniform sampler2D uInside, uType, uHeat;          // the answer; distance to the edge of the question's letters; where it is warm
  uniform vec4 uPool, uRope;                        // x, y, radius, seed; x, top, tip, thickness
  uniform vec3 uRest;                               // the letters at rest
  out vec4 o;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a*noise(p); p = p*2.03+17.; a *= .5; } return s; }
  float smax(float a, float b, float k){ float h = max(k - abs(a-b), 0.) / k; return max(a, b) + h*h*k*.25; }
  // how far inside the batter a point is, in pixels; below 0 is outside
  float pool(vec2 p){
    if (uPool.z <= 1.) return -1e4;
    vec2 d = p - uPool.xy; float a = atan(d.y, d.x), r = uPool.z, s = uPool.w;
    float wobble = .075*sin(a*3.+s) + .05*sin(a*5.-s*1.7+uT*.25) + .03*sin(a*8.+s*2.3-uT*.2);
    return r*(1. + wobble*smoothstep(0., .8, length(d)/r)) - length(d);
  }
  float rope(vec2 p){
    if (uRope.w < .3) return -1e4;
    float sway = 5.*sin(p.y*.012 + uT*2.2) * smoothstep(uRope.y, uRope.y+260., p.y) * (1.-smoothstep(uRope.z-120., uRope.z, p.y));
    float t = clamp((p.y-uRope.y)/max(uRope.z-uRope.y, 1.), 0., 1.), thick = uRope.w*mix(1.25, .62, smoothstep(0., .7, t));
    float f = thick - length(vec2(p.x-uRope.x-sway, p.y-clamp(p.y, uRope.y, uRope.z)));
    return smax(f, uRope.w*1.55 - length((p-vec2(uRope.x, uRope.z-uRope.w))*vec2(1., .86)), uRope.w*3.);
  }
  float type(vec2 p){ return texture(uType, p/uS).r; }
  // the question: flat letters until they are warm, then they rise and brown
  vec3 question(vec2 p){
    float h = clamp(texture(uHeat, p/uS).r, 0., 1.2), fat = uS.x*.0115*h, f = type(p) + fat; vec2 e = vec2(uE*1.5, 0.);
    vec2 g = vec2(type(p+e)-type(p-e), type(p+e.yx)-type(p-e.yx))/(2.*e.x); g /= max(length(g), 1.);
    vec3 paper = vec3(1. - .24*smoothstep(.04, .42, h)*smoothstep(-uS.x*.012, uS.x*.006, type(p-vec2(3.,7.)*h) + fat));
    float w = fat*1.25 + uS.x*.0045, x = max(f, 0.)/w, slope = x < 1. ? .95*(1.-x)/sqrt(max(1.-(1.-x)*(1.-x), .08)) : 0.; vec3 n = normalize(vec3(-g*slope, 1.));
    float light = clamp(dot(n, normalize(vec3(-.4,-.7,1.))), 0., 1.), shine = clamp(dot(n, normalize(vec3(-.28,-.5,1.4))), 0., 1.);
    vec3 crust = mix(mix(vec3(.95,.74,.42), vec3(.80,.49,.20), smoothstep(.34,.66,fbm(p*.0143))), vec3(.99,.86,.6), smoothstep(.55,.75,fbm(p*.044+9.))*.45);
    vec3 cream = vec3(.985,.885,.64)*mix(vec3(.74,.64,.5), vec3(1.05), smoothstep(.15,.95,light)) + .22*pow(shine, 46.);
    vec3 dough = mix(cream, crust*mix(.62, 1.08, light) + .12*pow(shine, 30.), smoothstep(.35, 1.05, h)*smoothstep(.15, .9, x));
    vec3 ink = mix(uRest, dough*mix(vec3(.78,.6,.42), vec3(1.), smoothstep(.12, .45, h)), smoothstep(.02, .3, h));
    return mix(paper, ink, smoothstep(-.7, .7, f*uD));
  }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uS.y*uD - gl_FragCoord.y)/uD;
    float f = pool(p), r = rope(p), F = smax(f, r, 26.); bool thin = r > f;
    vec2 g = vec2(dFdx(F), -dFdy(F))*uD; g /= max(length(g), 1.);
    float shade = F < 0. ? .24*exp(F/12.) + .10*exp(F/46.) : 0.;
    vec3 base = F < 2. ? question(p)*(1. - shade*vec3(.75,.85,1.)) : vec3(1.);
    if (F < -1.5) { o = vec4(base, 1.); return; }
    float w = uS.x < 761. ? 26. : 36., x = max(F, 0.)/w, see = thin ? 0. : smoothstep(1.25, 2.7, x);
    float slope = x < 1. ? .8*(1.-x)/sqrt(max(1.-(1.-x)*(1.-x), .07)) : -.22*smoothstep(1., 1.5, x)*(1.-smoothstep(2., 2.7, x));
    vec3 n = normalize(vec3(-g*slope, 1.));
    // small bubbles
    float hole = 0.;
    if (!thin && see < 1.) {
      float c = 30.; vec2 i = floor(p/c); vec3 m = n;
      for (int Y=-1; Y<2; Y++) for (int X=-1; X<2; X++) {
        vec2 j = i+vec2(X,Y); if (hash(j+uPool.w) < .62) continue;
        vec2 q = p - (j+.5+(vec2(hash(j+2.), hash(j+9.))-.5)*.8)*c; float R = mix(1.6, 5.2, hash(j+4.)), d = length(q);
        hole = max(hole, 1.-smoothstep(R-1.2, R, d)); m.xy += q/R*.5*(1.-smoothstep(R*.6, R*1.25, d));
      }
      hole *= smoothstep(.35, .7, x)*(1.-see); if (hole > 0.) n = normalize(m);
    }
    vec3 L = normalize(vec3(-.4, -.7, 1.)); float light = clamp(dot(n, L), 0., 1.), top = pow(clamp(dot(n, normalize(L+vec3(0,0,1))), 0., 1.), 46.);
    vec3 batter = vec3(.98,.87,.62)*mix(vec3(.74,.64,.50), vec3(1.06), smoothstep(.15, .95, light));
    batter = mix(batter, vec3(.86,.58,.27), thin ? 0. : .6*smoothstep(1.25, 2.4, x)); batter *= 1.-.12*hole;   // golden where it has set
    vec3 c = mix(batter, texture(uInside, (p - n.xy*mix(26., 0., see))/uS).rgb, see) + top*.30*(1.-see);
    o = vec4(mix(base, c, smoothstep(-1., .6, F*uD)), 1.);
  }`;

  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, text]) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); });
  gl.bindAttribLocation(program, 0, "a"); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return still();
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ["uS", "uD", "uT", "uE", "uInside", "uType", "uHeat", "uPool", "uRope", "uRest"].forEach(n => { U[n] = gl.getUniformLocation(program, n); });
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  ["uInside", "uType", "uHeat"].forEach((n, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(U[n], i);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  });
  gl.uniform3fv(U.uRest, [1, 3, 5].map(i => parseInt(SYRUP.slice(i, i + 2), 16) / 255));
  const floats = (unit, w, h, d) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, d); };

  // signed distance to the edge of what is painted on a canvas (exact, one row and one column pass each way)
  function distance(c) {
    const w = c.width, h = c.height, a = c.getContext("2d").getImageData(0, 0, w, h).data, INF = 1e9, n = Math.max(w, h);
    const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const run = inside => {
      const g = new Float64Array(w * h); for (let i = 0; i < w * h; i++) g[i] = (a[i * 4 + 3] > 127) === inside ? INF : 0;
      const pass = (off, by, len) => {
        for (let q = 0; q < len; q++) f[q] = g[off + q * by];
        let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
        for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
        k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; g[off + q * by] = (q - v[k]) ** 2 + f[v[k]]; }
      };
      for (let x = 0; x < w; x++) pass(x, w, h); for (let y = 0; y < h; y++) pass(y * w, 1, w); return g;
    };
    const i = run(true), e = run(false), d = new Float32Array(w * h); for (let q = 0; q < w * h; q++) d[q] = Math.sqrt(Math.min(i[q], 1e7)) - Math.sqrt(Math.min(e[q], 1e7)); return d;
  }
  function soften(d, w, h) {   // rounds off the stair steps
    const b = d.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; b[i] = (d[i] * 4 + (d[i - 1] + d[i + 1] + d[i - w] + d[i + w]) * 2 + d[i - w - 1] + d[i - w + 1] + d[i + w - 1] + d[i + w + 1]) / 16; } return b;
  }

  let W, H, D, tall, fine = 1, clock = 0, HW = 72, HH = 45, heat, pointer = null, touched = -9;
  const resize = (part = fine) => { D = Math.min(devicePixelRatio || 1, tall ? 2 : 1.6) * part; cv.width = Math.round(W * D); cv.height = Math.round(H * D); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.uS, W, H); gl.uniform1f(U.uD, D); };
  function paint() {
    W = stage.clientWidth; H = stage.clientHeight; tall = W < 761; resize();
    const edge = tall ? 16 : W * .034, line = x => rows => Math.max(...rows.map(t => x.measureText(t).width));
    // the question
    const c = document.createElement("canvas"), q = Math.max(1, W / 1100), w = c.width = Math.round(W / q), h = c.height = Math.round(H / q), x = c.getContext("2d", { willReadFrequently: true }), ask = ASK[+tall];
    x.font = 100 + FONT; x.letterSpacing = "3px"; const k = Math.min(w * .9 / line(x)(ask) * 100, h * (tall ? .3 : .4));
    x.font = k + FONT; x.letterSpacing = k * .03 + "px"; x.textAlign = "center"; ask.forEach((t, i) => x.fillText(t, w / 2, h * .55 + k * .33 + (i - (ask.length - 1) / 2) * k * .9));
    const d = soften(distance(c), w, h); for (let i = 0; i < d.length; i++) d[i] *= q; floats(1, w, h, d); gl.uniform1f(U.uE, q);
    HH = Math.max(8, Math.round(HW * H / W)); heat = new Float32Array(HW * HH);
    // the answer
    const a = document.createElement("canvas"), px = Math.min(devicePixelRatio || 1, 2), y = a.getContext("2d"); a.width = W * px; a.height = H * px; y.scale(px, px);
    y.fillStyle = YELLOW; y.fillRect(0, 0, W, H); y.fillStyle = SYRUP; y.textAlign = "center"; y.font = 100 + FONT;
    // one box in the middle: the answer on the left, the story on the right (below it on a phone), everything on two left edges and in three sizes
    const read = tall ? Math.min(16.5, H * .0235) : Math.max(16, Math.min(20, H * .024)), head = read * 1.65, step = read * 1.48, column = tall ? W - 2 * edge : read * 23;
    y.textAlign = "left"; y.font = 100 + FONT; const big = tall ? Math.min(H * .2, (W - 2 * edge) / line(y)([ANSWER]) * 100) : Math.min(H * .38, (W * .86 - column) / line(y)([ANSWER]) * 85), gap = big * .3; y.font = big + FONT;
    const X = tall ? edge : (W - y.measureText(ANSWER).width - gap - column) / 2, right = tall ? edge : W - X - column;
    const wrap = t => { y.font = read + READ; const rows = [""]; t.split(" ").forEach(v => { const next = (rows[rows.length - 1] + " " + v).trim(); if (y.measureText(next).width > column) rows.push(v); else rows[rows.length - 1] = next; }); return rows; };
    const story = STORY.map(([t, body]) => [t, wrap(body)]), words = story.reduce((v, [, rows]) => v + head * 1.25 + rows.length * step + read * 1.7, 0) + read * .9, cap = big * .7;
    let Y = (H - (tall ? cap + read * 2.6 + words : Math.max(cap, words))) / 2;
    y.font = big + FONT; y.fillText(ANSWER, X - big * .02, Y + cap); if (tall) Y += cap + read * 2.6;
    story.forEach(([t, rows], i) => {
      y.font = head + FONT; y.fillText(t, right, Y + head * .7); Y += head * 1.25; y.font = read + READ; rows.forEach(v => { y.fillText(v, right, Y + read * .85); Y += step; });
      if (!i) {   // the link stands right under who I am
        const under = Y + read * 1.35, long = y.measureText(LINK).width; y.fillText(LINK, right, under); y.fillRect(right, under + read * .25, long, 1.5); Y += read * 2.6;
        Object.assign(about.style, { left: right - 12 + "px", top: under - read * .35 - 24 + "px", width: long + 24 + "px", height: "48px" });
      }
      Y += read * 1.7;
    });
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a);
  }

  function warm(dt) {
    const m = clock - touched < 2.5 ? pointer : [W * (.5 + .4 * Math.sin(clock * .62 - 1.2)), H * (.55 + .19 * Math.sin(clock * 1.24))];   // a slow walk when nobody touches it
    const cool = Math.exp(-dt / 2.8), rate = 1 - Math.exp(-dt * 3.4), wide = tall ? .035 : .0112;
    for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) { const i = y * HW + x, dx = (x + .5) / HW - m[0] / W, dy = ((y + .5) / HH - m[1] / H) * H / W; heat[i] = Math.max(heat[i] * cool, heat[i] + (Math.exp(-(dx * dx + dy * dy) / wide) * 1.1 - heat[i]) * rate); }
    floats(2, HW, HH, heat);
  }
  const feel = e => { pointer = [e.clientX, e.clientY - stage.getBoundingClientRect().top]; touched = clock; };
  ["pointermove", "pointerdown"].forEach(n => stage.addEventListener(n, feel));

  let pos = null, last = 0, slow = 0, drawn = -1, running = false;
  function frame(now) {
    const at = root.getBoundingClientRect(); if (at.bottom <= 0 || lost) { running = false; return; }
    const dt = Math.min(50, now - last || 16) / 1000, goal = clamp(-at.top / H / POUR); last = now; clock += dt;
    slow = slow * .97 + dt * .03; if (slow > .026 && clock > 3 && fine > .55) { fine *= .82; slow = .016; resize(); drawn = -1; }   // a slow machine gets a coarser picture, not a slower one
    pos = pos === null || Math.abs(goal - pos) < .0004 ? goal : pos + (goal - pos) * (1 - Math.exp(-dt / .11));
    hint.style.opacity = 1 - ease(.02, .12, pos); about.style.visibility = pos > .8 ? "visible" : "hidden";
    if (pos < 1 || drawn !== 1) {
      if (fine < 1 && (pos === 1) !== (drawn === 1)) resize(pos === 1 ? 1 : fine);   // the answer stands still, so it can always be sharp
      if (pos < .75) warm(dt);
      const x = W * .5, y = H * (tall ? .42 : .48), fall = ease(0, .09, pos);
      const r = pos <= .07 ? 0 : (tall ? 22 : 34) * ease(.07, .12, pos) + (tall ? .1 : .085) * W * ease(.07, .16, pos) + Math.pow(ease(.12, 1, pos), 1.7) * (Math.hypot(W, H) * .56 + 420);
      gl.uniform1f(U.uT, clock); gl.uniform4f(U.uPool, x, y, r, 1); gl.uniform4f(U.uRope, x, -80, mix(-60, y, fall * fall), pos <= .001 ? 0 : (tall ? 9 : 14) * (1 - ease(.42, .62, pos)));
      gl.drawArrays(gl.TRIANGLES, 0, 3); drawn = pos;
    }
    requestAnimationFrame(frame);
  }
  const wake = () => { if (!running && !lost && W) { running = true; last = 0; requestAnimationFrame(frame); } };
  let lost = false; cv.addEventListener("webglcontextlost", () => { lost = true; still(); });
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", () => { if (W && (stage.clientWidth !== W || stage.clientHeight !== H)) { paint(); drawn = -1; wake(); } });
  Promise.all([document.fonts.load(40 + FONT), document.fonts.load(17 + READ)]).then(() => { paint(); root.classList.add("pouring"); wake(); });
})();
