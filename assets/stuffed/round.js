// OVERSTUFFED, one round. Four dumplings hop around the board, as in the game on the Jam-O-Drum.
// You only move: to the stuffing, away from knives and bigger dumplings and, when the pot opens, onto the red jump pad.
// All four race into the pot, then the biggest comes up as King Dumpling and you can put your score on the board.
import * as THREE from "./three.module.min.js";
import { R, POT_H, makeDumpling, makeFood, makeTable, makePot, makeChopsticks, makeKnife, makePad, makeCrown, makeRoomLight } from "./things.js";
import { scoreBoard } from "./scores.js";

const TAU = Math.PI * 2, FRONT = Math.PI / 2, ROUND = 30, HOME = 3.5, HUB = 1.36;
const BITE = 100, FIRST = [500, 300, 200, 100], KING = 1000; // Points: for every bite, for the order into the pot, for the crown.
// Models and colours after the game itself.
const CAST = [["soup", "#fff6e8", "You are"], ["moon", "#d9793f", "The half-moon is"], ["gyoza", "#9fb56a", "The gyoza is"], ["ravioli", "#dcc53e", "The ravioli is"]]; // You are the soup dumpling.
const rand = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const touch = matchMedia("(pointer: coarse)").matches;
const clamp = THREE.MathUtils.clamp, ease = THREE.MathUtils.smoothstep;
const near = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));

export async function setUp(dialog, base) {
  const canvas = dialog.querySelector("canvas"), say = dialog.querySelector(".stuffed-say"), end = dialog.querySelector(".stuffed-end"), soundButton = dialog.querySelector(".stuffed-sound");
  const points = dialog.querySelector(".stuffed-points"), form = dialog.querySelector(".stuffed-name"), again = dialog.querySelector(".stuffed-again");
  const scores = scoreBoard(form, dialog.querySelector(".stuffed-board"), () => { again.focus({ preventScroll: true }); [523, 659, 784].forEach((f, i) => tone(f, f * 1.002, .2, .14, "triangle", i * .09)); });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 1, 80);
  scene.environment = makeRoomLight(renderer); scene.environmentIntensity = .55;
  const sun = new THREE.DirectionalLight("#fff0dc", 2.5); sun.position.set(-7, 11, 3.5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 2, far: 30 });
  const fire = new THREE.PointLight("#4aa8ff", 0, 7, 1.2); fire.position.set(0, .7, 2);
  scene.add(sun, fire, new THREE.HemisphereLight("#fff4e6", "#5a3520", .55));

  const map = await new THREE.TextureLoader().loadAsync(base + "board.webp");
  const table = makeTable(map), pot = makePot(), pad = makePad(), crown = makeCrown();
  scene.add(table.root, pot.root, crown); table.board.add(pad.root);

  // The clock: a ring around the pot that runs out.
  const clock = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.56, 160, 1, FRONT, TAU), new THREE.MeshBasicMaterial({ color: "#fff1dc", transparent: true, opacity: .9 }));
  clock.rotation.x = -Math.PI / 2; clock.position.y = .015; scene.add(clock);

  // ── Dumplings ──
  const eaters = CAST.map(([kind, hex, title], k) => {
    const d = makeDumpling(kind, hex); scene.add(d.root);
    return Object.assign(d, { me: k === 0, title, seat: FRONT - k * Math.PI / 2 });
  });
  const me = eaters[0];
  function sizeOf(d) { return .55 * (1 + .95 * (1 - Math.exp(-d.count / 15))); }
  // A red ring on the board shows which dumpling is yours.
  const mine = new THREE.Mesh(new THREE.RingGeometry(1.14, 1.27, 72), new THREE.MeshBasicMaterial({ color: "#f0343c", transparent: true, depthWrite: false }));
  mine.rotation.x = -Math.PI / 2; mine.position.y = .025; scene.add(mine);

  // ── Stuffing on the board ──
  const pieces = [], sticks = [];
  for (let i = 0; i < 34; i++) { const m = makeFood(); m.visible = false; table.board.add(m); pieces.push({ m, on: false }); }
  for (let i = 0; i < 2; i++) {
    const m = i ? makeKnife() : makeChopsticks(), mark = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), new THREE.MeshBasicMaterial({ color: "#1a0a04", transparent: true, opacity: 0, depthWrite: false }));
    mark.rotation.x = -Math.PI / 2; mark.position.y = .02; m.visible = false; table.board.add(m, mark); sticks.push({ m, mark, on: false });
  }
  function drop(x, z, from) {
    const p = pieces.find((q) => !q.on); if (!p) return;
    Object.assign(p, { on: true, x, z, y: from ? from.y : rand(8, 10), vy: from ? from.vy : -1, vx: from ? from.vx : 0, vz: from ? from.vz : 0, rest: .29, spin: rand(0, TAU), roll: rand(-3, 3), age: 0, hold: from ? .7 : 0, taken: null });
    p.m.visible = true;
  }
  function anywhere() { const a = rand(0, TAU), r = Math.sqrt(rand(1.95 ** 2, 4.5 ** 2)); return [Math.cos(a) * r, Math.sin(a) * r]; }

  // ── Small bits: splashes, crumbs, steam ──
  const BITS = 90, bits = [], bitMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: .4 }), BITS);
  bitMesh.frustumCulled = false; scene.add(bitMesh);
  for (let i = 0; i < BITS; i++) { bits.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0 }); bitMesh.setColorAt(i, new THREE.Color("#fff")); }
  let nextBit = 0;
  function burst(x, y, z, n, hexes, force) {
    while (n--) {
      const i = nextBit++ % BITS, b = bits[i], a = rand(0, TAU), f = rand(.3, 1) * force;
      b.p.set(x, y, z); b.v.set(Math.cos(a) * f, rand(.6, 1.5) * force, Math.sin(a) * f); b.s = rand(.04, .11); b.life = rand(.35, .75);
      bitMesh.setColorAt(i, new THREE.Color(hexes[n % hexes.length]));
    }
    bitMesh.instanceColor.needsUpdate = true;
  }
  const puff = document.createElement("canvas"); puff.width = puff.height = 64;
  const pc = puff.getContext("2d"), pg = pc.createRadialGradient(32, 32, 2, 32, 32, 32); pg.addColorStop(0, "rgba(255,255,255,.55)"); pg.addColorStop(.5, "rgba(255,255,255,.2)"); pg.addColorStop(1, "rgba(255,255,255,0)"); pc.fillStyle = pg; pc.fillRect(0, 0, 64, 64);
  const steamMap = new THREE.CanvasTexture(puff), steam = [];
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamMap, transparent: true, opacity: 0, depthWrite: false, color: "#fff3e4" })); scene.add(s);
    steam.push({ s, t: i / 26, x: rand(-.8, .8), z: rand(-.8, .8), w: rand(.8, 1.5) });
  }

  // ── Sound, made here and quiet until asked for ──
  let ears = null, loud = false;
  soundButton.addEventListener("click", () => {
    loud = !loud; if (loud && !ears) ears = new (window.AudioContext || window.webkitAudioContext)();
    if (ears) loud ? ears.resume() : ears.suspend();
    soundButton.setAttribute("aria-pressed", loud); soundButton.textContent = loud ? "Sound on" : "Sound off";
  });
  function tone(f0, f1, time, volume = .16, type = "sine", wait = 0) {
    if (!loud) return;
    const t = ears.currentTime + wait, o = ears.createOscillator(), g = ears.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + time);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + time);
    o.connect(g).connect(ears.destination); o.start(t); o.stop(t + time + .02);
  }
  function hiss(time, volume, from, to) {
    if (!loud) return;
    const n = ears.sampleRate * time | 0, b = ears.createBuffer(1, n, ears.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = ears.createBufferSource(), f = ears.createBiquadFilter(), g = ears.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.setValueAtTime(from, ears.currentTime); f.frequency.exponentialRampToValueAtTime(to, ears.currentTime + time); g.gain.value = volume;
    s.connect(f).connect(g).connect(ears.destination); s.start();
  }

  // ── State of the round ──
  let phase = "ready", time = 0, left = ROUND, held = null, spawnIn = 0, stickIn = 0, shake = 0, moved = 0, still = 0, open = false, frame = 0, last = 0, close = 0;
  const crownAt = new THREE.Vector3(), aim = new THREE.Vector3(), look = new THREE.Vector3(), eye = new THREE.Vector3();
  let king = null, zoom = 0, inPot = 0, asked = false;
  const score = () => Math.min(16500, me.count * BITE + (me.place ? FIRST[me.place - 1] : 0) + (phase === "end" && king === me ? KING : 0)); // firestore.rules knows this limit.
  function count() { const t = score().toLocaleString("en"); if (points.textContent !== t) points.textContent = t; points.hidden = phase !== "eat"; }
  function tell(text) { say.textContent = text || ""; say.hidden = !text; }
  function reset() {
    phase = "ready"; time = 0; left = ROUND; held = null; spawnIn = 0; stickIn = 7; shake = 0; moved = 0; still = 0; close = 0; king = null; inPot = 0; asked = false; scores.cancel();
    eaters.forEach((d) => { Object.assign(d, { count: 0, size: .55, x: Math.cos(d.seat) * HOME, z: Math.sin(d.seat) * HOME, vx: 0, vz: 0, face: 0, bump: 0, goal: null, think: 0, hop: rand(0, 1), squash: 0, wait: 0, hurt: 0, open: 0, fly: -1, y: 0, place: 0, late: rand(.1, .8) }); d.root.scale.setScalar(1); d.root.visible = true; d.root.rotation.set(0, 0, 0); });
    pieces.forEach((p) => { p.on = false; p.m.visible = false; }); sticks.forEach((s) => { s.on = false; s.m.visible = false; s.mark.material.opacity = 0; });
    pad.root.visible = false; crown.visible = false; pot.lid.position.set(0, POT_H + .05, 0); pot.lid.rotation.set(0, 0, 0); pot.lid.visible = true; end.hidden = true; mine.visible = true;
    for (let i = 0; i < 13; i++) { drop(...anywhere()); Object.assign(pieces[i], { y: pieces[i].rest, vy: 0, age: 1 }); }
    tell(touch ? "Drag to move and eat" : "Move your mouse to eat");
  }

  // ── Moving: the dumpling follows the mouse; on a touch screen, drag anywhere like a joystick; arrow keys work too ──
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3(), keys = {};
  const playing = () => phase === "ready" || phase === "eat" || phase === "pot";
  let mouse = null;
  function follow(e) {
    const b = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, camera);
    mouse = ray.ray.intersectPlane(flat, spot) ? { x: spot.x, z: spot.z } : null;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return follow(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; mouse = null;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") return follow(e);
    if (!held || held.id !== e.pointerId) return;
    held.dx = (e.clientX - held.x) / 46; held.dy = (e.clientY - held.y) / 46; const n = Math.hypot(held.dx, held.dy);
    if (n > 1) { held.x += held.dx * 46 * (1 - 1 / n); held.y += held.dy * 46 * (1 - 1 / n); held.dx /= n; held.dy /= n; } // The stick trails the finger, so turning back is quick.
  });
  const letGo = (e) => { if (held && held.id === e.pointerId) held = null; };
  canvas.addEventListener("pointerup", letGo); canvas.addEventListener("pointercancel", letGo); canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") mouse = null; });
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
  dialog.addEventListener("keydown", (e) => { if (ARROWS[e.code] && e.target.tagName !== "INPUT" && !e.metaKey && !e.ctrlKey) { keys[e.code] = true; mouse = null; e.preventDefault(); } });
  dialog.addEventListener("keyup", (e) => { delete keys[e.code]; });
  // Which way, and how hard, you want to go.
  function wish() {
    let x = 0, z = 0;
    for (const k in keys) { x += ARROWS[k][0]; z += ARROWS[k][1]; }
    if (held) { x = held.dx; z = held.dy; } else if (!x && !z && mouse) return towards(me, mouse, .12);
    const n = Math.hypot(x, z); return n > 1 ? [x / n, z / n] : [x, z];
  }
  // Head for a place, and go around the pot when it is in the way.
  function towards(d, to, near) {
    let x = to.x - d.x, z = to.z - d.z; const far = Math.hypot(x, z); if (far < near) return [0, 0];
    const t = clamp(-(d.x * x + d.z * z) / (far * far), 0, 1), px = d.x + x * t, pz = d.z + z * t;
    if (t > 0 && t < 1 && Math.hypot(px, pz) < HUB + d.size * .9) {
      const a = Math.atan2(d.z, d.x), gap = wrap(Math.atan2(to.z, to.x) - a), b = a + (gap < 0 ? -1 : 1) * .7, r = Math.max(HUB + d.size + .35, Math.hypot(d.x, d.z));
      x = Math.cos(b) * r - d.x; z = Math.sin(b) * r - d.z;
    }
    const n = Math.hypot(x, z) || 1, hard = Math.min(1, far / .7); return [x / n * hard, z / n * hard];
  }

  // ── What happens ──
  function eat(d, p) {
    p.taken = d; p.age = 0; d.wait = d.me ? .05 : rand(.35, .75);
  }
  function swallow(d, p) {
    p.on = false; p.m.visible = false; d.count++; d.squash = 1;
    if (d.me) { tone(260 + d.count * 9, 520 + d.count * 12, .13, .2); tone(120, 70, .1, .16); }
  }
  function leak(d, most) {
    const lost = Math.min(d.count, most); d.count -= lost; d.hurt = 1; d.squash = -1.2; if (d.me) { shake = calm ? 0 : 1; tone(300, 70, .3, .2, "triangle"); }
    burst(d.x, d.size * 1.2, d.z, 14, ["#dd7a4d", "#8fbf3a", "#fff1dc"], 3);
    for (let i = 0; i < lost; i++) { const a = rand(0, TAU), f = rand(1.8, 3.2); drop(d.x, d.z, { y: d.size * 1.3, vy: rand(4, 6), vx: Math.cos(a) * f, vz: Math.sin(a) * f }); }
  }
  function leader() { return eaters.reduce((a, b) => (b.count > a.count ? b : a), king && king.count > 0 ? king : eaters[0]); }

  function step(dt) {
    time += dt;
    if (phase === "eat") {
      left -= dt; spawnIn -= dt; stickIn -= dt;
      if (spawnIn < 0) { spawnIn = rand(.24, .44); drop(...anywhere()); }
      if (stickIn < 0) {
        const s = sticks.find((q) => !q.on), a = rand(0, TAU); stickIn = rand(3, 4.6);
        if (s) { const x = me.x + Math.cos(a) * 1.1, z = me.z + Math.sin(a) * 1.1, n = Math.hypot(x, z) || 1, r = clamp(n, 2, 4.4); Object.assign(s, { on: true, x: x / n * r, z: z / n * r, t: 0, hit: false }); s.m.rotation.set(0, rand(-.6, .6), 0); }
      }
      if (left <= 0) openPot();
    }
    if (phase === "pot") {
      still += dt; pad.busy -= dt; pad.fall = Math.max(0, pad.fall - dt * 12); pad.root.position.y = pad.fall; if (pad.fall) pad.busy = 0;
      if (!pad.fall && pad.busy <= 0) { // One at a time: whoever is closest to the middle goes.
        const d = eaters.filter((q) => q.fly < 0).map((q) => [Math.hypot(q.x - pad.root.position.x, q.z - pad.root.position.z), q]).sort((a, b) => a[0] - b[0])[0];
        if (d && d[0] < .7 - Math.min(0, pad.busy) * .4) jump(d[1]); // The longer nobody fits, the wider it counts: two pushing from both sides can't jam it.
      }
      const k = PRESS + pad.gap - pad.busy;
      pad.top.position.y = .26 + (pad.busy < 0 ? Math.sin(time * 6) * .03 : k < PRESS ? -Math.sin(k / PRESS * Math.PI / 2) * .12 : Math.exp(-(k - PRESS) * 5) * Math.sin((k - PRESS) * 34) * .2);
    }
    clock.geometry.setDrawRange(0, Math.round(160 * clamp(left / ROUND, 0, 1)) * 6);
    clock.material.color.set(left < 8 ? "#ff5a36" : "#fff1dc");

    for (const s of sticks) stab(s, dt);
    for (const p of pieces) if (p.on) roll(p, dt);
    for (const d of eaters) live(d, dt);
    clash(dt);
    boil(dt); crownMove(dt); bitsMove(dt); watch(dt); count();
  }

  function roll(p, dt) {
    p.age += dt;
    if (p.taken) { // Up and into the top of the dumpling.
      const d = p.taken, t = Math.min(1, p.age / .24), x = d.x, z = d.z;
      p.m.position.set(THREE.MathUtils.lerp(p.fx, x, t), p.rest + (d.y + d.size * 1.25 - p.rest) * t + Math.sin(t * Math.PI) * .8, THREE.MathUtils.lerp(p.fz, z, t)); p.m.scale.setScalar(.82 - t * .3);
      if (t === 1) swallow(d, p); return;
    }
    p.vy -= 22 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.spin += p.roll * dt * (p.y > p.rest + .02 ? 1 : 0);
    const n = Math.hypot(p.x, p.z) || 1, r = clamp(n, 1.7, 4.65); p.x *= r / n; p.z *= r / n;
    if (p.y < p.rest) { p.y = p.rest; p.vy = p.vy < -3 ? -p.vy * .32 : 0; p.vx *= .5; p.vz *= .5; if (!p.vy) p.vx = p.vz = 0; }
    p.m.position.set(p.x, p.y, p.z); p.m.rotation.set(p.spin * .3, p.spin, 0); p.m.scale.setScalar(.82 * Math.min(1, p.age * 6));
    if (phase !== "eat" && phase !== "ready" || p.age < p.hold || p.y > 1.1) return;
    for (const d of eaters) {
      if (d.wait > 0 || d.fly >= 0) continue;
      if (Math.hypot(p.x - d.x, p.z - d.z) < d.size * 1.02 + (d.me ? .26 : .16)) { p.fx = p.m.position.x; p.fz = p.m.position.z; eat(d, p); return; }
    }
  }
  function stab(s, dt) {
    if (!s.on) return;
    s.t += dt; const x = s.x, z = s.z, fall = ease(s.t, 1.15, 1.32), up = ease(s.t, 5.6, 6.3);
    s.mark.position.set(x, .02, z); s.mark.scale.setScalar(1.7 - fall * .9); s.mark.material.opacity = (.25 + .3 * ease(s.t, 0, 1.1)) * (1 - up);
    s.m.visible = s.t > .9; s.m.position.set(x, 9 * (1 - fall) + 9 * up - .06, z);
    if (fall === 1 && !s.hit) { s.hit = true; burst(x, .1, z, 7, ["#c8763a", "#7a4d2b"], 1.8); hiss(.09, .4, 900, 300); }
    if (s.t > 6.4) { s.on = false; s.m.visible = false; s.mark.material.opacity = 0; return; }
    if (s.t < 1.25 || s.t > 5.7 || phase !== "eat") return;
    for (const d of eaters) {
      if (d.hurt > 0) continue;
      const dx = d.x - x, dz = d.z - z, n = Math.hypot(dx, dz) || 1;
      if (n < d.size * .92 + .12) { leak(d, 3); d.vx = dx / n * 6; d.vz = dz / n * 6; }
    }
  }

  function live(d, dt) {
    d.wait -= dt; d.hurt = Math.max(0, d.hurt - dt * .75); d.size = near(d.size, sizeOf(d), 7, dt); d.squash = near(d.squash, 0, 7, dt);
    if (d.filling) {
      d.open = near(d.open, ease(d.count, 3, 16), 4, dt); d.wrap.morphTargetInfluences[0] = d.open;
      d.filling.visible = d.open > .06; d.filling.scale.set(1.36, .95, 1.36).multiplyScalar(.45 + .55 * d.open); d.filling.position.y = .72 + .32 * d.open;
    }
    if (phase === "end") return cheer(d, dt);
    if (d.fly >= 0) return d.place ? undefined : soar(d, dt);
    let [x, z] = [0, 0];
    if (playing()) [x, z] = d.me ? (phase === "pot" && (still > 12 || still > 8 && !held && !mouse) ? towards(d, pad.root.position, .1) : wish()) : mind(d, dt);
    if (d.me && phase === "ready") { moved += Math.hypot(x, z) * dt; if (moved > .25) { phase = "eat"; tell(""); } }
    const top = (d.me ? 5 : 3.5) * (1.12 - d.size * .22), grip = d.hurt > .6 ? 2.5 : 9;
    d.vx = near(d.vx, x * top, grip, dt); d.vz = near(d.vz, z * top, grip, dt); d.x += d.vx * dt; d.z += d.vz * dt;
    const n = Math.hypot(d.x, d.z) || 1, r = clamp(n, HUB + d.size * .9, R - d.size * .9); d.x *= r / n; d.z *= r / n;
    const go = Math.min(1, Math.hypot(d.vx, d.vz) / 3), busy = Math.max(go, .25);
    d.hop = (d.hop + dt * (1.6 + busy * 1.7)) % 1;
    const up = Math.sin(d.hop * Math.PI), jumpY = up * .42 * busy * (1 - d.open * .3), land = (1 - up) * .1 * busy, s = d.size, q = 1 + d.squash * .17 + land - jumpY * .16;
    d.y = jumpY; if (go > .15) d.face += wrap(Math.atan2(d.vx, d.vz) - d.face) * (1 - Math.exp(-8 * dt));
    d.root.position.set(d.x, jumpY, d.z); d.body.scale.set(s * q, s / q, s * q); d.body.rotation.y = d.face;
    d.root.rotation.set(d.vz * .05, 0, -d.vx * .05 + (d.hurt > .4 ? Math.sin(time * 42) * .1 * d.hurt : 0));
    if (d.me) { mine.position.set(d.x, .025, d.z); mine.scale.setScalar(s * (1 - jumpY * .12)); mine.material.opacity = .95; }
  }
  // What the other three want: the nearest stuffing, and no knives.
  function mind(d, dt) {
    if (phase === "pot") return still < d.late ? [0, 0] : towards(d, pad.root.position, .05);
    d.think -= dt;
    if (!d.goal || !d.goal.on || d.goal.taken || d.think < 0) {
      let best = 99; d.goal = null; d.think = rand(.5, 1.1);
      for (const p of pieces) if (p.on && !p.taken && p.y < 2) { const far = Math.hypot(p.x - d.x, p.z - d.z) * rand(.8, 1.25); if (far < best) { best = far; d.goal = p; } }
    }
    let [x, z] = d.goal ? towards(d, d.goal, .05) : [0, 0];
    for (const s of sticks) if (s.on && s.t > .5 && s.t < 5.7) { const dx = d.x - s.x, dz = d.z - s.z, far = Math.hypot(dx, dz) || 1; if (far < d.size + .8) { x += dx / far * .8 - dz / far * .5; z += dz / far * .8 + dx / far * .5; } }
    const n = Math.hypot(x, z); return n > 1 ? [x / n, z / n] : [x, z];
  }
  // Dumplings that run into each other bounce, and the smaller one leaks.
  function clash(dt) {
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const a = eaters[i], b = eaters[j]; if (a.fly >= 0 || b.fly >= 0 || !playing()) continue;
      const dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz) || .01, room = (a.size + b.size) * .92; if (far > room) continue;
      const nx = dx / far, nz = dz / far, over = (room - far) / 2, hit = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      a.x -= nx * over; a.z -= nz * over; b.x += nx * over; b.z += nz * over;
      if (hit < 1.2 || a.bump > 0 || b.bump > 0) continue;
      a.bump = b.bump = 1.2; a.vx -= nx * 5; a.vz -= nz * 5; b.vx += nx * 5; b.vz += nz * 5; a.squash = b.squash = .9;
      const small = a.count < b.count ? a : b; if (phase === "eat" && Math.abs(a.count - b.count) > 2 && small.hurt <= 0) leak(small, 2); else if (a.me || b.me) tone(180, 110, .12, .16);
    }
    eaters.forEach((d) => { d.bump -= dt; });
  }

  // ── The pot: everybody wants in ──
  const PRESS = .22;
  function openPot() {
    phase = "pot"; left = 0; still = 0; pad.fall = 9; pad.busy = 0; pad.gap = .3; pot.t = 0;
    let x = 0, z = 0, room = -1; // The pad lands far from everyone, so the race is fair.
    for (let i = 0; i < 24; i++) { const a = rand(0, TAU), px = Math.cos(a) * HOME, pz = Math.sin(a) * HOME, near = Math.min(...eaters.map((d) => Math.hypot(d.x - px, d.z - pz))); if (near > room) { room = near; x = px; z = pz; } }
    pad.root.position.set(x, 9, z); pad.root.visible = true;
    pieces.forEach((p) => { if (p.on && !p.taken && Math.hypot(p.x - x, p.z - z) < 1.2) { p.on = false; p.m.visible = false; } });
    sticks.forEach((s) => { if (s.on && s.t < 5.6) { if (s.t < 1.15) { s.on = false; s.m.visible = false; s.mark.material.opacity = 0; } else s.t = 5.6; } });
    tell("Everyone into the pot!"); tone(180, 420, .5, .14, "triangle"); hiss(.8, .25, 600, 3000);
  }
  function jump(d) {
    d.fly = 0; d.fx = d.x; d.fz = d.z; pad.busy = PRESS + pad.gap; tone(d.me ? 140 : 110, d.me ? 760 : 480, .34, d.me ? .24 : .1, "triangle");
    if (d.me) { mine.visible = false; held = null; tell(""); }
  }
  function soar(d, dt) {
    d.fly += dt; const t = clamp((d.fly - PRESS) / .95, 0, 1), s = d.size, px = pad.root.position.x, pz = pad.root.position.z;
    if (d.fly < PRESS) { const k = Math.sin(d.fly / PRESS * Math.PI / 2), q = k * .3; d.root.position.set(d.fx + (px - d.fx) * k, near(d.root.position.y, .2, 30, dt), d.fz + (pz - d.fz) * k); d.body.scale.set(s * (1 + q), s * (1 - q), s * (1 + q)); return; }
    const y = .3 + 4 * 4.1 * t * (1 - t) + (POT_H - .3) * t, fit = 1 - .25 * ease(t, .75, 1), k = .16 * Math.cos(t * Math.PI) ** 2;
    d.root.position.set(px * (1 - t), y, pz * (1 - t)); d.root.rotation.set(-t * TAU, 0, 0); d.y = y;
    d.body.scale.set(s * (1 - k) * fit, s * (1 + k) * fit, s * (1 - k) * fit);
    if (t === 1) splash(d);
  }
  function splash(d) {
    d.place = ++inPot; d.root.visible = false; d.root.rotation.set(0, 0, 0); shake = calm ? 0 : d.me ? .8 : .3; crownAt.y += .5;
    burst(0, POT_H, 0, d.me ? 34 : 20, ["#3bb4dd", "#9fe6f8", "#ffffff"], d.me ? 5.2 : 3.8); hiss(.7, d.me ? .6 : .3, 1800, 300); tone(200, 50, .4, d.me ? .3 : .16);
    if (inPot === 4) { phase = "splash"; close = 0; king = leader(); pad.root.visible = false; tell("King Dumpling is…"); for (let i = 0; i < 9; i++) tone(150 + i * 12, 170 + i * 12, .09, .12, "triangle", .3 + i * .14); }
  }
  // Up comes the king, cooked. The other three hop out around the pot.
  function cheer(d, dt) {
    if (d === king) {
      const t = ease(close, 0, .9), s = 1.2 + (d.size - .55) * .55, wob = Math.exp(-close * 3) * Math.sin(close * 16) * .14;
      d.root.position.set(0, POT_H - 1.5 + t * 1.42 + (calm ? 0 : Math.sin(time * 2) * .04), 0); d.body.scale.set(s * (1 - wob), s * (1 + wob), s * (1 - wob)); d.body.rotation.y += dt * (calm ? 0 : .5); return;
    }
    const t = clamp((close - .35 - d.seatOut * .16) / .8, 0, 1), a = FRONT + [1.05, -1.05, -2][d.seatOut], x = Math.cos(a) * 2.55, z = Math.sin(a) * 2.55, s = d.size;
    d.root.visible = t > 0; const hop = t < 1 || calm ? 0 : Math.abs(Math.sin((close - d.seatOut * .16) * 4.2)) * .3;
    d.root.position.set(x * t, POT_H * (1 - t) + 9 * t * (1 - t) + hop, z * t); d.root.rotation.set(t < 1 ? t * TAU : 0, 0, 0); d.body.rotation.y = 0; d.body.scale.set(s, s * (1 + hop * .2), s);
  }
  function boil(dt) {
    const cooking = phase === "pot" ? 1 : phase === "splash" || phase === "end" ? 1.4 : .25 + .4 * ease(left, 8, 0);
    fire.intensity = near(fire.intensity, cooking > .9 ? (phase === "end" ? 3 : 7) + Math.sin(time * 17) * 1.2 + Math.sin(time * 29) * .8 : 0, 6, dt);
    pot.flames.forEach((f, i) => { const k = cooking > .9 ? 1 + .22 * Math.sin(time * 15 + i * 2.4) + .1 * Math.sin(time * 31 + i) : .001; f.scale.setScalar(near(f.scale.x, k, 14, dt)); });
    pot.broth.position.y = POT_H - .22 + Math.sin(time * 5) * .012 * cooking;
    if (phase === "eat" || phase === "ready") { // The lid rattles as time runs out.
      const k = phase === "eat" ? ease(left, 8, 0) : 0; pot.lid.position.y = POT_H + .05 + Math.abs(Math.sin(time * 19)) * .07 * k; pot.lid.rotation.z = Math.sin(time * 23) * .035 * k;
    } else if (pot.lid.visible) { pot.t += dt; const t = pot.t; pot.lid.position.set(-t * 5, POT_H + t * 11 - t * t * 4, -t * 6); pot.lid.rotation.set(t * 5, 0, t * 4); if (t > 1.8) pot.lid.visible = false; }
    for (const p of steam) {
      p.t += dt * .42; if (p.t > 1) { p.t -= 1; p.x = rand(-.75, .75); p.z = rand(-.75, .75); }
      p.s.position.set(p.x * (1 + p.t * .7), POT_H + p.t * 3.4, p.z * (1 + p.t * .7)); p.s.scale.setScalar(p.w * (.7 + p.t * 1.5)); p.s.material.opacity = Math.sin(p.t * Math.PI) * .3 * cooking * (phase === "end" ? .55 : 1);
    }
    if (phase === "splash") { close += dt; if (close > 1.05) finish(); }
    if (phase === "end") { close += dt; if (!asked && close > 2) { asked = true; if (!touch && !form.hidden) form.querySelector("input").focus({ preventScroll: true }); } }
  }
  function finish() {
    phase = "end"; close = 0; tell(""); let n = 0; pieces.forEach((p) => { p.on = false; p.m.visible = false; });
    eaters.filter((d) => d !== king).sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0)).forEach((d) => { d.seatOut = n++; }); king.root.visible = true; king.body.rotation.y = 0; crownAt.set(0, 7, 0);
    const won = king === me, rows = [[me.count + (me.count === 1 ? " bite" : " bites"), me.count * BITE], [["1st", "2nd", "3rd", "4th"][me.place - 1] + " into the pot", FIRST[me.place - 1]]]; if (won) rows.push(["King Dumpling", KING]);
    end.querySelector(".stuffed-king span").textContent = king.title; end.querySelector(".stuffed-total").textContent = score().toLocaleString("en");
    end.querySelector("dl").replaceChildren(...rows.map(([what, n]) => { const row = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = what; dd.textContent = n.toLocaleString("en"); row.append(dt, dd); return row; }));
    end.hidden = false; end.scrollTop = 0; scores.open(score()); burst(0, POT_H, 0, 40, ["#3bb4dd", "#9fe6f8", "#ffd84a"], 5);
    (won ? [523, 659, 784, 1046] : [392, 440, 523]).forEach((f, i) => tone(f, f * 1.002, .32, .15, "triangle", .15 + i * .13));
  }
  // The biggest wears the crown while eating. Once the pot opens it hangs above the pot, until the king comes up under it.
  function crownMove(dt) {
    if (phase === "eat") { const k = leader(); if (k.count >= 3 && k !== king) { if (!crown.visible) crownAt.set(k.x, 6, k.z); king = k; crown.visible = true; if (k === me) tone(880, 1320, .2, .1); } if (king && king.count < 1) { king = null; crown.visible = false; } }
    if (phase === "ready" || phase === "eat" && !king) return;
    const hang = phase === "pot" || phase === "splash" || phase === "end" && close < .5, s = hang ? 1.15 : phase === "end" ? king.body.scale.x : king.size;
    if (hang) aim.set(0, POT_H + 2.1 + (calm ? 0 : Math.sin(time * 3) * .12), 0); else aim.set(king.root.position.x, king.root.position.y + king.body.scale.y * king.top + .1, king.root.position.z);
    if (!crown.visible) { crownAt.copy(aim).setY(8); crown.visible = true; }
    crownAt.lerp(aim, 1 - Math.exp(-dt * (hang ? 4 : phase === "end" ? 7 : 14))); if (!hang) crownAt.y = Math.max(crownAt.y, aim.y);
    crown.position.copy(crownAt); crown.scale.setScalar(near(crown.scale.x, s * 1.12, 10, dt)); crown.rotation.set(-.55 * (1 - zoom), crown.rotation.y + dt * (hang ? 2.4 : .6), 0);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  function bitsMove(dt) {
    bits.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.v.y -= 13 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .05) { b.p.y = .05; b.v.multiplyScalar(.4); } }
      bitMesh.setMatrixAt(i, M.compose(b.p, Q, S.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 4) : 0)));
    });
    bitMesh.instanceMatrix.needsUpdate = true;
  }

  // ── Camera: the whole board always fits; at the end it leans in ──
  function watch(dt) {
    const to = phase === "end" ? 1 : phase === "splash" ? .35 : 0; zoom = calm ? Math.floor(to) : near(zoom, to, 2.6, dt); shake = near(shake, 0, 6, dt);
    const tall = camera.aspect < .9, half = Math.tan(camera.fov * Math.PI / 360), d = Math.max(6.9 / half * (tall ? .8 : .97), 7 / (half * camera.aspect));
    const steep = tall ? 1.08 : .98; eye.set(0, Math.sin(steep) * d, Math.cos(steep) * d); look.set(0, 0, tall ? .5 : .62);
    const n = 9 / (half * Math.min(1.35, camera.aspect * 1.7)) * (tall ? .74 : .52); aim.set(0, n * .5, n * .87); eye.lerp(aim, zoom); look.lerp(aim.set(0, tall ? 1.3 : 1.45, 0), zoom);
    camera.position.copy(eye); camera.position.x += Math.sin(time * 60) * .13 * shake; camera.position.y += Math.sin(time * 47) * .1 * shake; camera.lookAt(look);
    // Room for the score: beside the pot on a wide screen, below it on a tall one.
    const w = canvas.clientWidth, h = canvas.clientHeight, k = phase === "end" ? ease(zoom, .3, 1) : 0, wide = w >= 900 || w > h; camera.setViewOffset(w, h, wide ? w * .2 * k : 0, wide ? 0 : h * .29 * k, w, h);
  }
  function fit() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function draw() { renderer.render(scene, camera); }
  function loop(now) { if (!open) return; frame = requestAnimationFrame(loop); const dt = Math.min(.04, (now - last) / 1000 || 0); last = now; step(dt); draw(); }
  addEventListener("resize", () => { if (open) { fit(); draw(); } });
  dialog.addEventListener("close", () => { open = false; scores.cancel(); cancelAnimationFrame(frame); dialog.classList.remove("in"); Object.keys(keys).forEach((k) => delete keys[k]); if (ears) ears.suspend(); });
  again.addEventListener("click", () => { reset(); canvas.focus({ preventScroll: true }); });
  function start() { open = true; fit(); reset(); zoom = 0; last = performance.now(); if (loud) ears.resume(); step(.001); draw(); dialog.classList.add("in"); canvas.focus({ preventScroll: true }); cancelAnimationFrame(frame); frame = requestAnimationFrame(loop); }
  return { start, step, draw, pause() { open = false; cancelAnimationFrame(frame); }, get state() { return { phase, king, score: score(), left, pad: pad.root.position, me, eaters, pieces, sticks }; }, go(to) { mouse = to; } };
}
