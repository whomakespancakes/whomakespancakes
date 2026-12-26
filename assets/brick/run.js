// A: one run, seen twice. Left the game, right the same moment on the LEGO set.
import { THREE, WIDE, floor, wall, furniture, hurdle, stage, daylight, makeRenderer, easy } from "./bricks.js"; import { ZOMBIES, sheet, runner } from "./cast.js";
const CAST = await Promise.all([sheet("game"), sheet("set")]), LANE = 3.8, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
export function setUp(root) {
  const canvas = root.querySelector("canvas"), again = root.querySelector(".brick-again"), hint = root.querySelector(".into-say");
  const renderer = makeRenderer(canvas), ease = easy(renderer), game = daylight(renderer), set = stage(renderer);
  const eyeG = new THREE.PerspectiveCamera(46, 1, .5, 140), eyeS = new THREE.PerspectiveCamera(29, 1, .5, 90);
  // The game hallway: pieces of 24 that come round again.
  const parts = [0, 1, 2, 3, 4].map((n) => { const g = new THREE.Group(); g.add(wall(24, -1, "#a8d5e6", 7 + n), wall(24, 1, null, 91 + n), furniture(n)); game.add(g); return g; });
  const ground = floor(120); ground.position.z = -44; game.add(ground);
  const cast = ["human", ...ZOMBIES].map((k, i) => { const a = i < 3 ? runner(CAST[0], k) : null, b = runner(CAST[1], i ? k : "human0"); if (a) game.add(a); set.add(b); return { k, a, b }; });
  let s, playing = false, last = 0, frame = 0, seen = 0, wait = 0;
  function fresh() { s?.way.forEach(drop); s = { far: 0, x: 0, lane: 0, y: 0, vy: 0, duck: 0, gap: 6.5, hit: 0, way: [], next: 26, n: 1, over: 0, step: 0 }; again.hidden = true; }
  const drop = (h) => { game.remove(h.a); set.remove(h.b); };
  function add() {
    const kind = ["block", "low", "block", "high"][s.n % 4], free = [1, 0, -1, 0, -1, 1][s.n % 6]; s.n++;
    const h = { kind, free, at: s.next, a: hurdle(kind, free, s.n * 77 + 1), b: hurdle(kind, -free, s.n * 77 + 1) }; game.add(h.a); set.add(h.b); s.way.push(h); s.next += 19;
  }
  function act(k) { if (s.over) return; if (k === "left") s.lane = Math.max(-1, s.lane - 1); if (k === "right") s.lane = Math.min(1, s.lane + 1); if (k === "up" && s.y === 0) { s.vy = 15.5; s.duck = 0; } if (k === "down") { s.duck = .75; if (s.y > 0) s.vy = -18; } }
  function tick(dt) {
    if (s.over) { s.over += dt; s.gap = Math.max(1.9, s.gap - dt * 5); if (!playing && s.over > 2) fresh(); return; }
    s.far += dt * 12.5; s.step += dt * 12.5 * .95; s.hit = Math.max(0, s.hit - dt); s.duck = Math.max(0, s.duck - dt); s.gap = Math.min(6.5, s.gap + dt * .35);
    s.vy -= 40 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (!s.y) s.vy = Math.max(0, s.vy);
    s.x += clamp(s.lane * LANE - s.x, -dt * 20, dt * 20);
    while (s.next < s.far + 95) add();
    const h = s.way.find((h) => h.at > s.far - .3);
    if (!playing && h && h.at - s.far < 11) { if (h.kind === "block" && s.lane !== h.free) act(h.free > s.lane ? "right" : "left"); if (h.kind === "low" && h.at - s.far < 3.8 && !s.y) act("up"); if (h.kind === "high" && h.at - s.far < 4) s.duck = .5; }
    for (const w of s.way) if (!w.done && Math.abs(w.at - s.far) < .9) {
      const bump = w.kind === "low" ? s.y < 1 : w.kind === "high" ? !s.duck : Math.abs(s.x - w.free * LANE) > 1.9;
      if (bump) { w.done = true; s.hit = .55; s.gap -= 1.75; if (s.gap < 2.6) { s.over = .01; if (playing) { again.hidden = false; hint.hidden = true; root.dispatchEvent(new CustomEvent("work-played", { bubbles: true })); } } }
    }
    if (s.way[0]?.at < s.far - 22) drop(s.way.shift());
  }
  function poses() {
    const w = Math.sin(s.step), air = s.y > .1, shake = s.hit ? Math.sin(s.hit * 40) * .25 : 0;
    const me = s.over ? { arms: [2.6, 2.6], tilt: Math.sin(s.over * 14) * .2, y: 0 } : s.duck ? { sit: 1, arms: [.3, .3], swing: [.9, .9], bow: .1 } : air ? { y: s.y, legs: [.9, -.5], arms: [2.1, 2.1] } : { y: Math.abs(w) * .22, legs: [w * .85, -w * .85], swing: [-w * 1.1, w * 1.1], arms: [.25, .25], bow: .14, lean: shake + clamp((s.lane * LANE - s.x) * -.07, -.25, .25) };
    return [me, ...ZOMBIES.map((_, i) => { const v = Math.sin(s.step * .8 + i * 2); return { y: Math.abs(v) * .16, legs: [v * .6, -v * .6], swing: [1.45 + v * .15, 1.3 - v * .15], arms: [.05, .05], lean: v * .08, tilt: v * .15, roll: s.far * .8 }; })];
  }
  // Which picture: n of them make one round of steps.
  const turn = (i, n) => Math.floor((((i ? s.step * .8 + (i - 1) * 2 : s.step) / TAU % 1) + 1) % 1 * n);
  const still = () => s.over ? "over" + Math.round((Math.sin(s.over * 14) + 1) * 2) : s.duck ? "duck" : s.y > .1 ? "air" : "";
  function show(now) {
    const q = poses(), wide = canvas.clientWidth, high = canvas.clientHeight, side = wide > high, W = side ? wide / 2 : wide, H = side ? high : high / 2;
    if (canvas.width !== Math.round(wide * renderer.getPixelRatio()) || canvas.height !== Math.round(high * renderer.getPixelRatio())) renderer.setSize(wide, high, false);
    parts.forEach((p, i) => { p.position.z = 12 - (((i * 24 - s.far + 24) % 120 + 120) % 120) + 24; }); ground.roll(s.far);
    // Once passed, it drops through the floor, so nothing stands between you and the chase.
    const sink = (d) => -Math.max(0, -d - 1.5) * 2.2;
    s.way.forEach((h) => { h.a.position.set(0, sink(h.at - s.far), s.far - h.at); h.a.visible = h.at - s.far > -4.5; });
    const at = (i) => i ? [i === 1 ? -LANE + Math.max(0, -s.x) : i === 2 ? LANE - Math.max(0, s.x) : i === 3 ? -1.7 : 1.7, s.gap + [0, .4, 4.6, 5.4][i - 1]] : [s.x, 0];
    
    // The set moves like a hand-moved toy: twelve pictures a second.
    let step = false; if (now - seen > 82 || now < seen) { seen = now; set.roll(-s.far); s.way.forEach((h) => { const d = h.at - s.far; h.b.position.set(0, sink(d), d); h.b.visible = d < 6.5 && d > -4.5; }); step = true; }
    const nar = Math.max(1, 1.05 / (W / H));
    eyeG.aspect = eyeS.aspect = W / H; eyeG.position.set(s.x * .45, 8.4, 14.5); eyeG.lookAt(s.x * .5, 2.2, -7); eyeS.position.set(-5.5, 9.5, 24 * nar + 2); eyeS.lookAt(0, 2.5, -2);
    eyeG.updateProjectionMatrix(); eyeS.updateProjectionMatrix();
    cast.forEach((c, i) => {
      const [x, z] = at(i), y = q[i].y || 0, pose = still();
      c.a?.place(eyeG, i ? `${c.k}-${s.gap > 4.4 ? "far" : "near"}${turn(i, 16)}` : pose ? "human-" + pose : "human-run" + turn(0, 20), x, y, z, q[i], true);
      if (step) c.b.place(eyeS, i ? `${c.k}-run${turn(i, 8)}` : `human${-Math.round(clamp(s.x / LANE, -1, 1)) || 0}-${pose || "run" + turn(0, 8)}`, -x, y, -z * .92, q[i]);
    }); renderer.setScissorTest(true);
    for (const [scene, eye, x, y] of [[game, eyeG, 0, side ? 0 : H], [set, eyeS, side ? W : 0, 0]]) { renderer.setViewport(x, y, W, H); renderer.setScissor(x, y, W, H); renderer.render(scene, eye); }
  }
  function loop(now) { frame = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); ease(now - last); last = now; tick(dt); show(now); }
  const play = () => { playing = true; fresh(); hint.textContent = matchMedia("(pointer: coarse)").matches ? "Swipe to change lanes, jump and duck." : "Arrow keys to change lanes, jump and duck."; hint.hidden = false; clearTimeout(wait); wait = setTimeout(() => { hint.hidden = true; }, 5000); canvas.focus({ preventScroll: true }); };
  again.addEventListener("click", play);
  const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", " ": "up" };
  addEventListener("keydown", (e) => { const k = KEYS[e.key]; if (!playing || !frame || !k || e.target.closest?.("button")) return; e.preventDefault(); act(k); });
  let from; canvas.addEventListener("pointerdown", (e) => { from = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!from || !playing) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (Math.max(Math.abs(x), Math.abs(y)) < 26) return; act(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up"); from = null; });
  canvas.addEventListener("pointerup", () => { from = null; });
  fresh();
  const run = (on) => { cancelAnimationFrame(frame); frame = 0; if (on) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  return { start() { play(); run(true); }, stop() { clearTimeout(wait); run(false); fresh(); }, run, test: { renderer, tick, show, act, state: () => s } };
}
