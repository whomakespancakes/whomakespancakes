// OVERSTUFFED, one round. Four dumplings sit around the board, as at the Jam-O-Drum.
// Turning the board is the only thing you do: it brings you stuffing, keeps you off the chopsticks and, at the end, brings the jump pad.
import * as THREE from "./three.module.min.js";
import { R, SEAT, POT_H, makeDumpling, makeFood, makeTable, makePot, makeChopsticks, makeKnife, makePad, makeCrown, makeRoomLight } from "./things.js";

const TAU = Math.PI * 2, FRONT = Math.PI / 2, ROUND = 30, HOME = 3.5;
const CAST = [["soup", "#fff6e8"], ["moon", "#d9793f"], ["gyoza", "#9fb56a"], ["ravioli", "#dcc53e"]]; // You are the soup dumpling.
const rand = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp, ease = THREE.MathUtils.smoothstep;
const near = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));

export async function setUp(dialog, base) {
  const canvas = dialog.querySelector("canvas"), say = dialog.querySelector(".stuffed-say"), end = dialog.querySelector(".stuffed-end"), soundButton = dialog.querySelector(".stuffed-sound");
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
  const eaters = CAST.map(([kind, hex], k) => {
    const d = makeDumpling(kind, hex); scene.add(d.root);
    return Object.assign(d, { me: k === 0, seat: FRONT - k * Math.PI / 2 });
  });
  const me = eaters[0];
  function sizeOf(d) { return .62 * (1 + 1.05 * (1 - Math.exp(-d.count / 15))); }

  // ── Stuffing on the board, in the board's own angle and distance ──
  const pieces = [], sticks = [];
  for (let i = 0; i < 34; i++) { const m = makeFood(); m.visible = false; table.board.add(m); pieces.push({ m, on: false }); }
  for (let i = 0; i < 2; i++) {
    const m = i ? makeKnife() : makeChopsticks(), mark = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), new THREE.MeshBasicMaterial({ color: "#1a0a04", transparent: true, opacity: 0, depthWrite: false }));
    mark.rotation.x = -Math.PI / 2; mark.position.y = .02; m.visible = false; table.board.add(m, mark); sticks.push({ m, mark, on: false });
  }
  function drop(a, r, from) {
    const p = pieces.find((q) => !q.on); if (!p) return;
    Object.assign(p, { on: true, a, r, y: from ? from.y : rand(8, 10), vy: from ? from.vy : -1, va: from ? from.va : 0, vr: from ? from.vr : 0, rest: .36, spin: rand(0, TAU), roll: rand(-3, 3), age: 0, hold: from ? .7 : 0, taken: null });
    p.m.visible = true;
  }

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
  let phase = "ready", time = 0, left = ROUND, turn = 0, speed = 0, held = null, spawnIn = 0, stickIn = 0, shake = 0, moved = 0, still = 0, open = false, frame = 0, last = 0, padAt = 0, close = 0;
  const crownAt = new THREE.Vector3(), aim = new THREE.Vector3(), look = new THREE.Vector3(), eye = new THREE.Vector3();
  let king = null, zoom = 0;
  function tell(text) { say.textContent = text || ""; say.hidden = !text; }
  function reset() {
    phase = "ready"; time = 0; left = ROUND; speed = calm ? 0 : .5; turn = rand(0, TAU); held = null; spawnIn = 0; stickIn = 7; shake = 0; moved = 0; still = 0; close = 0; king = null;
    eaters.forEach((d) => { Object.assign(d, { count: 0, size: .62, r: HOME, hop: rand(0, 1), squash: 0, wait: 0, hurt: 0, open: 0, fly: -1, lean: 0, y: 0 }); d.root.visible = true; d.root.rotation.set(0, rand(0, TAU), 0); });
    pieces.forEach((p) => { p.on = false; p.m.visible = false; }); sticks.forEach((s) => { s.on = false; s.m.visible = false; s.mark.material.opacity = 0; });
    pad.root.visible = false; crown.visible = false; pot.lid.position.set(0, POT_H + .05, 0); pot.lid.rotation.set(0, 0, 0); pot.lid.visible = true; end.hidden = true; canvas.style.cursor = "";
    for (let i = 0; i < 13; i++) { drop(i / 13 * TAU + rand(-.15, .15), rand(2.4, 4.5)); Object.assign(pieces[i], { y: pieces[i].rest, vy: 0, age: 1 }); }
    tell("Turn the board");
  }

  // ── Your hand on the board ──
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3();
  function hand(e) {
    const b = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, camera);
    return ray.ray.intersectPlane(flat, spot) ? { a: Math.atan2(spot.z, spot.x), r: Math.hypot(spot.x, spot.z) } : null;
  }
  const playing = () => phase === "ready" || phase === "eat" || phase === "pot";
  canvas.addEventListener("pointerdown", (e) => {
    const h = hand(e); if (!h || !playing()) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    held = { id: e.pointerId, a: h.a, t: performance.now() }; speed *= .3; canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!held || held.id !== e.pointerId) return;
    const h = hand(e), now = performance.now(); if (!h) return;
    // Near the middle a tiny move is a huge angle, so the hand counts for less there.
    const by = clamp(wrap(h.a - held.a), -.5, .5) * Math.min(1, h.r / 2.2), dt = Math.max(.008, (now - held.t) / 1000);
    turn += by; speed = speed * .55 + clamp(by / dt, -7, 7) * .45; nudge(Math.abs(by)); held.a = h.a; held.t = now;
  });
  const letGo = (e) => { if (held && held.id === e.pointerId) { if (performance.now() - held.t > 90) speed = 0; held = null; canvas.style.cursor = ""; } };
  canvas.addEventListener("pointerup", letGo); canvas.addEventListener("pointercancel", letGo);
  canvas.addEventListener("wheel", (e) => { if (!playing()) return; e.preventDefault(); const d = clamp((e.deltaX - e.deltaY) * .004, -.5, .5); speed = clamp(speed + d, -5, 5); nudge(Math.abs(d) * .3); }, { passive: false });
  const keys = {};
  dialog.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { keys[e.key] = true; e.preventDefault(); } });
  dialog.addEventListener("keyup", (e) => { delete keys[e.key]; });
  function nudge(by) { moved += by; if (phase === "ready" && moved > .35) { phase = "eat"; tell(""); } }

  // ── What happens ──
  function eat(d, p) {
    p.taken = d; p.age = 0; d.wait = d.me ? .05 : rand(.35, .75);
  }
  function swallow(d, p) {
    p.on = false; p.m.visible = false; d.count++; d.squash = 1;
    if (d.me) { tone(260 + d.count * 9, 520 + d.count * 12, .13, .2); tone(120, 70, .1, .16); }
  }
  function leak(d) {
    const lost = Math.min(d.count, 3); d.count -= lost; d.hurt = 1; d.squash = -1.2; if (d.me) { shake = calm ? 0 : 1; tone(300, 70, .3, .2, "triangle"); }
    const x = Math.cos(d.seat) * d.r, z = Math.sin(d.seat) * d.r; burst(x, d.size * 1.2, z, 14, ["#dd7a4d", "#8fbf3a", "#fff1dc"], 3);
    for (let i = 0; i < lost; i++) drop(d.seat - turn, d.r, { y: d.size * 1.3, vy: rand(4, 6), va: rand(-.9, .9), vr: rand(-1.2, 1) });
  }
  function leader() { return eaters.reduce((a, b) => (b.count > a.count ? b : a), king && king.count > 0 ? king : eaters[0]); }

  function step(dt) {
    time += dt;
    const push = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    if (playing() && push) { speed = clamp(speed - push * dt * 7, -3.4, 3.4); nudge(dt); }
    if (!held) { turn += speed * dt; speed *= Math.exp(-dt * (phase === "ready" ? .02 : 1.05)); }
    else if (performance.now() - held.t > 60) speed *= Math.exp(-dt * 14);
    table.board.rotation.y = -turn; table.seats.forEach((s) => { s.rotation.y = turn * 2.2; });

    if (phase === "eat") {
      left -= dt; spawnIn -= dt; stickIn -= dt;
      if (spawnIn < 0) { spawnIn = rand(.24, .44); drop(rand(0, TAU), rand(2.1, 4.55)); }
      if (stickIn < 0) {
        const s = sticks.find((q) => !q.on), world = FRONT + rand(.6, 1) * (Math.random() < .5 ? -1 : 1); stickIn = rand(5, 7);
        if (s) { Object.assign(s, { on: true, a: world - turn, r: rand(3.1, 3.9), t: 0, hit: false }); s.m.rotation.set(0, rand(-.6, .6) - world + turn, 0); }
      }
      if (left <= 0) openPot();
    }
    if (phase === "pot") {
      // Anyone who stops turning still gets there: the board drifts towards the pad.
      const gap = wrap(me.seat - (padAt + turn)); still = held || Math.abs(speed) > .35 ? 0 : still + dt;
      if (still > 4) turn += Math.sign(gap) * Math.min(Math.abs(gap), dt * .5);
      if (pad.fall > 0) pad.fall = Math.max(0, pad.fall - dt * 12);
      else if (Math.abs(gap) < .2) jump();
      pad.root.position.y = pad.fall; pad.top.position.y = .26 + Math.sin(time * 6) * .03;
    }
    clock.geometry.setDrawRange(0, Math.round(160 * clamp(left / ROUND, 0, 1)) * 6);
    clock.material.color.set(left < 8 ? "#ff5a36" : "#fff1dc");

    for (const s of sticks) stab(s, dt);
    for (const p of pieces) if (p.on) roll(p, dt);
    for (const d of eaters) live(d, dt);
    boil(dt); crownMove(dt); bitsMove(dt); watch(dt);
  }

  function roll(p, dt) {
    p.age += dt;
    if (p.taken) { // Up and into the top of the dumpling.
      const d = p.taken, t = Math.min(1, p.age / .24), a = d.seat - turn, x = Math.cos(a) * d.r, z = Math.sin(a) * d.r;
      p.m.position.set(THREE.MathUtils.lerp(p.fx, x, t), p.rest + (d.y + d.size * 1.25 - p.rest) * t + Math.sin(t * Math.PI) * .8, THREE.MathUtils.lerp(p.fz, z, t)); p.m.scale.setScalar(1 - t * .45);
      if (t === 1) swallow(d, p); return;
    }
    p.vy -= 22 * dt; p.y += p.vy * dt; p.a += p.va * dt; p.r = clamp(p.r + p.vr * dt, 1.9, 4.6); p.spin += p.roll * dt * (p.y > p.rest + .02 ? 1 : 0);
    if (p.y < p.rest) { p.y = p.rest; p.vy = p.vy < -3 ? -p.vy * .32 : 0; p.va *= .5; p.vr *= .5; if (!p.vy) p.va = p.vr = 0; }
    p.m.position.set(Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r); p.m.rotation.set(p.spin * .3, p.spin, 0); p.m.scale.setScalar(Math.min(1, p.age * 6));
    if (phase !== "eat" && phase !== "ready" || p.age < p.hold || p.y > 1.1) return;
    for (const d of eaters) {
      if (d.wait > 0 || d.fly >= 0) continue;
      const w = p.a + turn, dx = Math.cos(w) * p.r - Math.cos(d.seat) * d.r, dz = Math.sin(w) * p.r - Math.sin(d.seat) * d.r;
      if (Math.hypot(dx, dz) < d.size * 1.02 + (d.me ? .28 : .22)) { p.fx = p.m.position.x; p.fz = p.m.position.z; eat(d, p); return; }
    }
  }
  function stab(s, dt) {
    if (!s.on) return;
    s.t += dt; const x = Math.cos(s.a) * s.r, z = Math.sin(s.a) * s.r, fall = ease(s.t, 1.15, 1.32), up = ease(s.t, 5.6, 6.3);
    s.mark.position.set(x, .02, z); s.mark.scale.setScalar(1.7 - fall * .9); s.mark.material.opacity = (.25 + .3 * ease(s.t, 0, 1.1)) * (1 - up);
    s.m.visible = s.t > .9; s.m.position.set(x, 9 * (1 - fall) + 9 * up - .06, z);
    if (fall === 1 && !s.hit) { s.hit = true; burst(Math.cos(s.a + turn) * s.r, .1, Math.sin(s.a + turn) * s.r, 7, ["#c8763a", "#7a4d2b"], 1.8); hiss(.09, .4, 900, 300); }
    if (s.t > 6.4) { s.on = false; s.m.visible = false; s.mark.material.opacity = 0; return; }
    if (s.t < 1.25 || s.t > 5.7 || phase !== "eat") return;
    for (const d of eaters) {
      if (d.hurt > 0) continue;
      const w = s.a + turn, dx = Math.cos(w) * s.r - Math.cos(d.seat) * d.r, dz = Math.sin(w) * s.r - Math.sin(d.seat) * d.r;
      if (Math.hypot(dx, dz) < d.size * .92 + .12) { leak(d); if (d.me) { turn += -Math.sign(speed || 1) * .06; speed *= -.55; } }
    }
  }

  function live(d, dt) {
    d.wait -= dt; d.hurt = Math.max(0, d.hurt - dt * .75); d.size = near(d.size, sizeOf(d), 7, dt); d.squash = near(d.squash, 0, 7, dt);
    if (d.filling) {
      d.open = near(d.open, ease(d.count, 3, 16), 4, dt); d.wrap.morphTargetInfluences[0] = d.open;
      d.filling.visible = d.open > .06; d.filling.scale.set(1.36, .95, 1.36).multiplyScalar(.45 + .55 * d.open); d.filling.position.y = .72 + .32 * d.open;
    }
    if (d.fly >= 0) return soar(d, dt);
    // Lean out for whatever passes: a dumpling hops in or out along its own line.
    let goal = HOME, best = .75;
    if (phase === "eat") for (const p of pieces) {
      if (!p.on || p.taken || p.y > 2.5) continue;
      const g = Math.abs(wrap(p.a + turn - d.seat)); if (g < best) { best = g; goal = clamp(p.r, 2.75, 4.05); }
    }
    if (phase === "pot" || phase === "splash") goal = HOME;
    d.r = near(d.r, goal, d.me ? 5 : 2.6, dt);
    const busy = Math.min(1, Math.abs(goal - d.r) * 2 + Math.abs(speed) * .5 + (phase === "end" ? 1 : .22));
    d.hop = (d.hop + dt * (1.5 + busy * 1.1)) % 1;
    const up = Math.sin(d.hop * Math.PI), jumpY = up * .34 * busy * (1 - d.open * .35), land = (1 - up) * .1 * busy;
    d.y = jumpY; d.lean = near(d.lean, clamp(speed * .07, -.28, .28), 6, dt);
    const s = d.size, q = 1 + d.squash * .17 + land - jumpY * .16;
    d.root.position.set(Math.cos(d.seat) * d.r, jumpY, Math.sin(d.seat) * d.r);
    d.body.scale.set(s * q, s / q, s * q); d.body.rotation.y += dt * (.25 + speed * .25);
    d.root.rotation.set(-Math.cos(d.seat) * d.lean + (d.hurt > .4 ? Math.sin(time * 42) * .1 * d.hurt : 0), 0, -Math.sin(d.seat) * d.lean, "XYZ");
    if (d.root.rotation.y) d.root.rotation.y = 0;
  }

  // ── The pot ──
  function openPot() {
    phase = "pot"; left = 0; still = 0; const side = Math.random() < .5 ? -1 : 1; padAt = me.seat - turn + side * rand(.95, 1.25); pad.fall = 9;
    pad.root.position.set(Math.cos(padAt) * HOME, 9, Math.sin(padAt) * HOME); pad.root.visible = true; pot.t = 0;
    pieces.forEach((p) => { if (p.on && !p.taken && Math.abs(wrap(p.a - padAt)) < .32) { p.on = false; p.m.visible = false; } });
    sticks.forEach((s) => { if (s.on && s.t < 5.6) { if (s.t < 1.15) { s.on = false; s.m.visible = false; s.mark.material.opacity = 0; } else s.t = 5.6; } });
    tell("Bring the red pad to your dumpling"); tone(180, 420, .5, .14, "triangle"); hiss(.8, .25, 600, 3000);
  }
  function jump() { phase = "jump"; me.fly = 0; me.from = me.r; speed *= .2; tell(""); tone(140, 760, .34, .24, "triangle"); tone(760, 300, .5, .1, "sine", .34); }
  function soar(d, dt) {
    d.fly += dt; const press = .22, t = clamp((d.fly - press) / .95, 0, 1), s = d.size;
    if (d.fly < press) { const k = Math.sin(d.fly / press * Math.PI / 2) * .3; pad.top.position.y = .26 - k * .4; d.root.position.y = near(d.root.position.y, .2, 30, dt); d.body.scale.set(s * (1 + k), s * (1 - k), s * (1 + k)); return; }
    pad.top.position.y = .26 + Math.exp(-(d.fly - press) * 5) * Math.sin((d.fly - press) * 34) * .2;
    const r = d.from * (1 - t), y = .3 + 4 * 4.1 * t * (1 - t) + (POT_H - .3) * t, fit = 1 - .25 * ease(t, .75, 1);
    if (phase === "jump") {
      d.root.position.set(Math.cos(d.seat) * r, y, Math.sin(d.seat) * r); d.root.rotation.set(-t * TAU, 0, 0); d.y = y;
      const k = .16 * Math.cos(t * Math.PI) ** 2; d.body.scale.set(s * (1 - k) * fit, s * (1 + k) * fit, s * (1 - k) * fit);
      if (t === 1) splash(d);
    }
  }
  function splash(d) {
    phase = "splash"; close = 0; d.root.visible = false; d.root.rotation.set(0, 0, 0); shake = calm ? 0 : .8; king = leader();
    burst(0, POT_H, 0, 46, ["#3bb4dd", "#9fe6f8", "#ffffff"], 5.2); hiss(.7, .6, 1800, 300); tone(200, 50, .4, .3);
  }
  function boil(dt) {
    const cooking = phase === "pot" || phase === "jump" ? 1 : phase === "splash" || phase === "end" ? 1.4 : .25 + .4 * ease(left, 8, 0);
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
    if (phase === "end") { // Up out of the pot, cooked.
      close += dt; const t = ease(close, 0, .9), s = 1.16 + (me.size - .62) * .55, wob = Math.exp(-close * 3) * Math.sin(close * 16) * .14;
      me.root.position.set(0, POT_H - 1.5 + t * 1.42 + (calm ? 0 : Math.sin(time * 2) * .04), 0); me.root.scale.setScalar(1); me.body.scale.set(s * (1 - wob), s * (1 + wob), s * (1 - wob)); me.body.rotation.y += dt * (calm ? 0 : .5); me.y = me.root.position.y;
    }
  }
  function finish() {
    phase = "end"; close = 0; me.root.visible = true; me.fly = 99; pad.root.visible = false;
    const place = eaters.filter((d) => d.count > me.count).length, won = king === me;
    end.querySelector("h3").textContent = won ? "King Dumpling" : ["Almost king", "Almost king", "Third biggest", "Smallest in the pot"][place];
    end.querySelector("p").textContent = me.count === 1 ? "1 bite" : me.count + " bites";
    end.hidden = false; end.querySelector("button").focus({ preventScroll: true });
    (won ? [523, 659, 784, 1046] : [392, 349, 330]).forEach((f, i) => tone(f, f * 1.002, .32, .15, "triangle", .15 + i * .13));
  }
  function crownMove(dt) {
    if (phase === "eat" || phase === "pot") { const k = leader(); if (k.count >= 3 && k !== king) { if (!crown.visible) crownAt.set(Math.cos(k.seat) * k.r, 6, Math.sin(k.seat) * k.r); king = k; crown.visible = true; if (k === me) tone(880, 1320, .2, .1); } if (king && king.count < 1) { king = null; crown.visible = false; } }
    if (!king) return;
    const own = king === me, hidden = own && phase === "splash", s = own && phase === "end" ? king.body.scale.x : king.size;
    crown.visible = !hidden && !(own && phase === "end" && close < .5);
    aim.set(king.root.position.x, king.root.position.y + king.body.scale.y * king.top + .1, king.root.position.z);
    if (own && phase === "end" && close < .55) crownAt.copy(aim).setY(7);
    crownAt.lerp(aim, 1 - Math.exp(-dt * (own && phase === "end" ? 6 : king.fly >= 0 ? 40 : 9))); crownAt.y = Math.max(crownAt.y, aim.y);
    crown.position.copy(crownAt); crown.scale.setScalar(s * 1.12); crown.rotation.set(-.55 * (1 - zoom), crown.rotation.y + dt * .6, 0);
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
    zoom = calm ? (phase === "end" ? 1 : 0) : near(zoom, phase === "end" ? 1 : 0, 2.6, dt); shake = near(shake, 0, 6, dt);
    const tall = camera.aspect < .9, half = Math.tan(camera.fov * Math.PI / 360), d = Math.max(6.9 / half * (tall ? .8 : .97), 7 / (half * camera.aspect));
    const steep = tall ? 1.08 : .98; eye.set(0, Math.sin(steep) * d, Math.cos(steep) * d); look.set(0, 0, tall ? .5 : .62);
    const n = 9 / (half * Math.min(1.35, camera.aspect * 1.7)) * .52; aim.set(0, n * .5, n * .87); eye.lerp(aim, zoom); look.lerp(aim.set(0, tall ? 1.3 : 1.45, 0), zoom);
    camera.position.copy(eye); camera.position.x += Math.sin(time * 60) * .13 * shake; camera.position.y += Math.sin(time * 47) * .1 * shake; camera.lookAt(look);
  }
  function fit() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function draw() { renderer.render(scene, camera); }
  function loop(now) { if (!open) return; frame = requestAnimationFrame(loop); const dt = Math.min(.04, (now - last) / 1000 || 0); last = now; step(dt); draw(); }
  addEventListener("resize", () => { if (open) { fit(); draw(); } });
  dialog.addEventListener("close", () => { open = false; cancelAnimationFrame(frame); dialog.classList.remove("in"); Object.keys(keys).forEach((k) => delete keys[k]); if (ears) ears.suspend(); });
  end.querySelector("button").addEventListener("click", () => { reset(); canvas.focus({ preventScroll: true }); });
  function start() { open = true; fit(); reset(); zoom = 0; last = performance.now(); if (loud) ears.resume(); step(.001); draw(); dialog.classList.add("in"); canvas.focus({ preventScroll: true }); cancelAnimationFrame(frame); frame = requestAnimationFrame(loop); }
  return { start, step, draw, pause() { open = false; cancelAnimationFrame(frame); }, get state() { return { phase, left, turn, speed, padAt, me, eaters, pieces, sticks }; }, spin(v) { speed = v; nudge(1); } };
}
