// B: your body moves the figure on the set. The zombies behind copy you a moment later.
import { THREE, stage, makeRenderer, easy } from "./bricks.js"; import { ZOMBIES, sheet, puppet } from "./cast.js";
const CAST = await sheet("body"), clamp = THREE.MathUtils.clamp, base = new URL("../into/", import.meta.url).href;
const LINES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
export function setUp(root) {
  const canvas = root.querySelector("canvas.big"), pip = root.querySelector("canvas.you"), ink = pip.getContext("2d"), say = root.querySelector(".into-say");
  const renderer = makeRenderer(canvas), ease = easy(renderer), set = stage(renderer), eye = new THREE.PerspectiveCamera(30, 1, .5, 90);
  const me = puppet(CAST, "human", 5), them = ZOMBIES.map((k, i) => puppet(CAST, k, [4, 3, 2, 1][i])); set.add(me, ...them);
  const video = document.createElement("video"); video.muted = video.playsInline = true;
  let stream = null, tracker = null, points = null, lost = 0, still = null, frame = 0, last = 0, at = -1, shown = 0, wait = 0, turn = 0;
  const rest = { x: 0, y: 0, sit: 0, lean: 0, tilt: 0, turn: 0, arms: [.2, .2], legs: [0, 0] }; let now = structuredClone(rest); const past = [];
  // From body points to what a figure can do. Mirrored, as in a mirror: your right hand is the figure's hand on the right of the screen.
  function read(p, wide, dt) {
    const P = (i) => ({ x: (1 - p[i].x) * wide, y: p[i].y, ok: (p[i].visibility ?? 1) > .5 });
    const R = P(12), L = P(11), size = Math.max(.04, Math.hypot(R.x - L.x, R.y - L.y)), mid = { x: (R.x + L.x) / 2, y: (R.y + L.y) / 2 };
    if (!still) still = { y: mid.y, size };
    const up = (still.y - mid.y) / still.size, k = Math.abs(up) < .22 ? dt * 1.2 : dt * .06; still.y += (mid.y - still.y) * Math.min(1, k); still.size += (size - still.size) * Math.min(1, dt * .5);
    const arm = (s, e, h, side) => { const E = P(e), H = P(h), t = H.ok ? H : E.ok ? E : null; if (!t) return .2; let a = Math.atan2((t.x - s.x) * side, t.y - s.y); if (a < -1.6) a += Math.PI * 2; return clamp(a, -.35, 3.1); };
    const leg = (h, n) => { const A = P(h), B = P(n); return A.ok && B.ok ? clamp((.95 - (B.y - A.y) / still.size) * 1.5, 0, 1.5) : 0; };
    const ears = [P(8), P(7)], nose = P(0), ew = Math.max(.02, Math.abs(ears[0].x - ears[1].x));
    const q = { x: clamp((mid.x / wide - .5) * 11, -3.3, 3.3), y: clamp((up - .22) * 3.2, 0, 3.2), sit: clamp((-up - .3) * 2.2, 0, 1), lean: clamp(-Math.atan2(R.y - L.y, R.x - L.x), -.5, .5),
      tilt: clamp(-Math.atan2(ears[0].y - ears[1].y, ears[0].x - ears[1].x), -.6, .6), turn: clamp((nose.x - (ears[0].x + ears[1].x) / 2) / ew * 1.6, -1, 1), arms: [arm(L, 13, 15, -1), arm(R, 14, 16, 1)], legs: [leg(23, 25), leg(24, 26)] };
    if (q.sit > .2) q.legs = [0, 0]; q.tilt -= q.lean; return q;
  }
  // Without a camera a drawn person shows the idea.
  function pretend(t) {
    const c = t % 12, on = (a, b) => THREE.MathUtils.smoothstep(c, a, a + .3) * (1 - THREE.MathUtils.smoothstep(c, b - .3, b)), wave = on(.5, 3) * (2.5 + Math.sin(t * 9) * .35), both = on(4.6, 5.6) * 2.7, out = on(8.8, 11.4) * 1.5;
    const jump = Math.max(0, Math.sin(clamp((c - 4.7) / .8, 0, 1) * Math.PI)) * .1, squat = on(6.4, 8.2) * .17, x = .5 + on(8.6, 11.6) * Math.sin((c - 8.6) * 2.1) * .17, lean = on(8.8, 11.4) * Math.sin((c - 8.6) * 2.1) * .3;
    const p = Array.from({ length: 33 }, () => ({ x, y: 0, visibility: 1 })), y = .39 - jump + squat, w = 9 / 16, put = (i, dx, dy) => { p[i] = { x: 1 - (x + (dx * Math.cos(lean) - dy * Math.sin(lean)) * w), y: y + dy * Math.cos(lean) + dx * Math.sin(lean), visibility: 1 }; };
    const a = [.25 + both + out, .25 + Math.max(wave, both) + out], sides = [[-1, 11, 13, 15, 23, 25, 27, 7], [1, 12, 14, 16, 24, 26, 28, 8]];
    put(0, 0, -.15); sides.forEach(([s, sh, el, wr, hi, kn, an, ear], i) => { put(sh, s * .085, 0); put(el, s * (.085 + Math.sin(a[i]) * .13), Math.cos(a[i]) * .13); put(wr, s * (.085 + Math.sin(a[i]) * .25), Math.cos(a[i]) * .25); put(ear, s * .045, -.16); put(hi, s * .055, .24); });
    const foot = .94 - jump; sides.forEach(([s, , , , hi, kn, an]) => { const h = 1 - p[hi].x; p[kn] = { x: 1 - (h + s * (.01 + squat * .28)), y: (p[hi].y + foot) / 2 - .0, visibility: 1 }; p[an] = { x: 1 - (h + s * .012), y: foot, visibility: 1 }; }); return p;
  }
  function drawYou() {
    const w = pip.width, h = pip.height; ink.fillStyle = "#1c1a24"; ink.fillRect(0, 0, w, h); let k = 1, sx = 1, ox = 0;
    if (stream && video.videoWidth) { const f = video.videoWidth / video.videoHeight; sx = f / (w / h); ox = (1 - sx) / 2; ink.save(); ink.translate(w, 0); ink.scale(-1, 1); ink.globalAlpha = .75; ink.drawImage(video, ox * w, 0, sx * w, h); ink.restore(); }
    if (!points) return; const P = (i) => [(ox + (1 - points[i].x) * sx) * w, points[i].y * h];
    ink.lineCap = "round"; ink.lineWidth = w * .022; ink.strokeStyle = "#f5c518"; ink.fillStyle = "#f5c518";
    for (const [a, b] of LINES) if ((points[a].visibility ?? 1) > .5 && (points[b].visibility ?? 1) > .5) { ink.beginPath(); ink.moveTo(...P(a)); ink.lineTo(...P(b)); ink.stroke(); }
    if (!stream) { const [x, y] = P(0); ink.beginPath(); ink.arc(x, y - h * .015, h * .065, 0, 7); ink.fill(); }
  }
  function mix(a, b, k) { for (const n in b) if (Array.isArray(b[n])) b[n].forEach((v, i) => { a[n][i] += (v - a[n][i]) * k; }); else a[n] += (b[n] - a[n]) * k; }
  function tick(t, dt) {
    if (!stream) points = pretend(t); else if (tracker && video.readyState > 1 && video.currentTime !== at) { at = video.currentTime; const r = tracker.detectForVideo(video, performance.now()); if (r.landmarks[0]) { points = r.landmarks[0]; lost = 0; } else if ((lost += dt) > .5) points = null; }
    const to = points ? read(points, stream ? video.videoWidth / video.videoHeight : 16 / 9, dt) : rest; mix(now, to, 1 - Math.exp(-dt * 16));
    past.push([t, structuredClone(now)]); while (past.length > 2 && past[1][0] < t - 1.6) past.shift();
  }
  function show(t) {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    const f = w / h; eye.aspect = f; eye.position.set(-2.5, 6.4, f < 1 ? 27 : 19); eye.lookAt(f > 1.3 ? .8 : 0, 2.9, -1.5); eye.updateProjectionMatrix();
    if (t - shown > .06 || t < shown) { shown = t; me.place(eye, now.x, 1, now);
      them.forEach((z, i) => { const back = t - .45 - i * .22, q = (past.find((p) => p[0] >= back) || past.at(-1))[1]; z.place(eye, clamp(q.x * .5 + [-3.6, 3.6, -1.6, 2][i], -4.7, 4.7), [-4.2, -4.8, -8.6, -9.2][i], q); }); }
    renderer.render(set, eye); drawYou();
  }
  function loop(ms) { frame = requestAnimationFrame(loop); ease(ms - last * 1000); const t = ms / 1000, dt = Math.min(.1, t - last || .016); last = t; tick(t, dt); show(t); }
  // Every opening gets a number, so a camera that is allowed only after closing goes straight off again.
  const tell = (text, ms) => { say.textContent = text; say.hidden = !text; clearTimeout(wait); if (ms) wait = setTimeout(() => { say.hidden = true; }, ms); };
  function off() { stream?.getTracks().forEach((t) => t.stop()); video.srcObject = stream = still = points = null; lost = 0; }
  async function camera() {
    const mine = ++turn; let s = null; tell("Waiting for your camera…");
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 540 } } });
      if (mine === turn) tell("Getting the figure ready…");
      video.srcObject = s; await video.play(); tracker ||= await makeTracker(); if (mine !== turn) throw null;
      stream = s; still = points = null; tell("Wave, jump, crouch, step aside.", 7000); root.dispatchEvent(new CustomEvent("work-played", { bubbles: true }));
    } catch (e) { s?.getTracks().forEach((t) => t.stop()); if (mine === turn) { console.error(e); tell("No camera here. Allow it, then open this again."); } }
  }
  document.addEventListener("visibilitychange", () => { if (!frame) return; if (document.hidden) { turn++; off(); } else camera(); });
  async function makeTracker() {
    const v = await import(base + "vision_bundle.mjs"), files = { wasmLoaderPath: base + "vision_wasm_internal.js", wasmBinaryPath: base + "vision_wasm_internal.wasm" };
    const make = (on) => v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: base + "pose_landmarker_lite.task", delegate: on }, runningMode: "VIDEO", numPoses: 1 });
    return make("GPU").catch(() => make("CPU"));
  }
  const run = (on) => { cancelAnimationFrame(frame); frame = 0; if (on) frame = requestAnimationFrame(loop); };
  return { start() { run(true); camera(); }, stop() { turn++; clearTimeout(wait); run(false); off(); }, run, test: { renderer, tick, show, now: () => now, live: () => !!stream, points: () => points } };
}
