// Everything you see in the round, built from code: dumplings, stuffing, pot, board, chopsticks.
import * as THREE from "./three.module.min.js";

const TAU = Math.PI * 2;
const color = (hex) => new THREE.Color(hex);

// Join coloured parts into one mesh, so each piece of stuffing is a single draw.
function join(parts) {
  const pos = [], nor = [], col = [];
  for (const [geometry, hex, place] of parts) {
    if (place) geometry.applyMatrix4(place);
    const g = geometry.index ? geometry.toNonIndexed() : geometry, c = color(hex);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function at(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
function mesh(geometry, material, cast = true, receive = false) {
  const m = new THREE.Mesh(geometry, material); m.castShadow = cast; m.receiveShadow = receive; return m;
}

// ── Dumpling ──
const PLEATS = 10, AROUND = 180, UP = 46;
const CLOSED = [[0, 0], [.6, 0], [.93, .1], [1.04, .36], [.95, .66], [.7, .93], [.4, 1.12], [.2, 1.24], [.13, 1.36], [.02, 1.46]];
const OPENED = [[0, 0], [.6, 0], [.93, .1], [1.06, .36], [1.03, .66], [.9, .92], [.74, 1.07], [.63, 1.17], [.6, 1.27], [.5, 1.2]];
function skin(profile) {
  const curve = new THREE.SplineCurve(profile.map((p) => new THREE.Vector2(p[0], p[1])));
  const pos = [], shade = [], index = [];
  for (let j = 0; j <= UP; j++) {
    const t = j / UP, p = curve.getPoint(t), deep = .035 + .2 * THREE.MathUtils.smoothstep(t, .25, .85), turn = .95 * Math.max(0, t - .2);
    for (let i = 0; i < AROUND; i++) {
      const a = i / AROUND * TAU, w = a + turn;
      const crease = 1 - Math.pow(Math.abs(Math.sin(w * PLEATS / 2 + Math.sin(a * 2) * .35)), .75);
      const r = Math.max(0, p.x) * (1 - deep * crease) * (1 + .018 * Math.sin(a * 3 + 1));
      pos.push(Math.cos(a) * r, Math.max(0, p.y) + .02 * Math.sin(a * 2) * t, Math.sin(a) * r);
      shade.push(crease * Math.min(1, deep * 5));
    }
  }
  for (let j = 0; j < UP; j++) for (let i = 0; i < AROUND; i++) {
    const a = j * AROUND + i, b = j * AROUND + (i + 1) % AROUND;
    index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return { g, shade };
}
let dough;
function doughGeometry() {
  if (dough) return dough;
  const shut = skin(CLOSED), open = skin(OPENED);
  dough = shut.g;
  const c = [], pale = color("#ffffff"), warm = color("#d9b48c"), mix = new THREE.Color();
  shut.shade.forEach((s) => { mix.lerpColors(pale, warm, s * .8); c.push(mix.r, mix.g, mix.b); });
  dough.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  dough.morphAttributes.position = [open.g.attributes.position];
  dough.morphAttributes.normal = [open.g.attributes.normal];
  return dough;
}
// The other three, as in the game: a ravioli, a half moon and a crescent gyoza. Each is a grid of points bent into shape.
function bend(cols, rows, place, shade) {
  const pos = [], col = [], index = [], pale = color("#ffffff"), warm = color("#b98a58"), mix = new THREE.Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { pos.push(...place(i / cols, j / rows)); mix.lerpColors(pale, warm, shade(i / cols, j / rows)); col.push(mix.r, mix.g, mix.b); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const round = (t) => Math.sqrt(Math.max(0, 1 - t * t)), zig = (t) => Math.abs((t * 9) % 1 - .5) * 2;
const SHAPES = {
  ravioli: () => bend(90, 90, (u, v) => {
    const x = u * 2 - 1, z = v * 2 - 1, edge = Math.max(Math.abs(x), Math.abs(z)), out = ease(edge, .8, 1);
    const puff = Math.pow(round(Math.min(1, Math.abs(x) / .74)) * round(Math.min(1, Math.abs(z) / .74)), .55);
    return [x + Math.sign(x) * (Math.abs(x) > .97 ? zig(v) * .1 : 0), .16 + puff * .62 + out * .05 * Math.sin((u + v) * 26) - (edge > .99 ? .14 : 0), z + Math.sign(z) * (Math.abs(z) > .97 ? zig(u) * .1 : 0)];
  }, (u, v) => { const e = Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1)); return e > .7 && e < .8 ? .55 : .08; }),
  moon: () => bend(110, 40, (u, v) => {
    const a = u * Math.PI, d = 1.22 * v, x = Math.cos(a) * d, z = Math.sin(a) * d, puff = Math.pow(round(Math.min(1, v / .84)), .7) * round(1 - Math.min(1, z / .3));
    return [x, Math.max(0, .02 + puff * .88 + (v > .84 ? .13 + .05 * Math.sin(u * 95) : 0) - (v > .985 ? .13 : 0)), z - .5];
  }, (u, v) => (v > .82 && v < .87 ? .6 : v > .87 ? .2 : .05)),
  gyoza: () => bend(150, 48, (u, v) => {
    const a = (u - .5) * 2.5, taper = Math.pow(round(Math.abs(u - .5) * 2), .6) + .02, t = v * TAU, out = Math.max(0, Math.cos(t));
    const w = .52 * taper * (1 - .17 * out * Math.pow(Math.abs(Math.sin(u * 27)), 3) * Math.max(0, Math.sin(t) + .3)), seam = Math.pow(Math.max(0, Math.sin(t)), 9);
    const d = .95 + Math.cos(t) * w * (1 - seam * .5), y = .44 * taper + Math.sin(t) * w * 1.1 + seam * taper * (.26 + .06 * Math.sin(u * 54));
    return [Math.sin(a) * d, Math.max(0, y), .62 - Math.cos(a) * d];
  }, (u, v) => .5 * Math.max(0, Math.cos(v * TAU)) * Math.pow(Math.abs(Math.sin(u * 27)), 5)),
};
const ease = THREE.MathUtils.smoothstep;
export const TOPS = { soup: 1.42, ravioli: .8, moon: .92, gyoza: 1.05 }; // Where a crown sits.
export function makeDumpling(kind, hex) {
  const root = new THREE.Group(), body = new THREE.Group(), soup = kind === "soup";
  const wrap = mesh(soup ? doughGeometry() : SHAPES[kind](), new THREE.MeshPhysicalMaterial({ color: hex, vertexColors: true, roughness: .5, clearcoat: .35, clearcoatRoughness: .4, sheen: .5, sheenColor: color("#fff1dc"), side: THREE.DoubleSide }), true, true);
  body.add(wrap); root.add(body);
  let filling = null;
  if (soup) { wrap.morphTargetInfluences = [0]; filling = mesh(food().geometry, paint, true); filling.visible = false; body.add(filling); }
  return { root, body, wrap, filling, top: TOPS[kind] };
}

// ── Stuffing ──
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
const line = new THREE.MeshBasicMaterial({ color: "#2b1509", side: THREE.BackSide });
let ball = null;
export function food() {
  if (ball) return ball;
  const meat = new THREE.SphereGeometry(.42, 40, 28), p = meat.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    v.multiplyScalar(1 + .075 * (Math.sin(n.x * 9 + 1) * Math.sin(n.y * 8) + Math.sin(n.z * 10 + n.x * 5))); p.setXYZ(i, v.x, v.y, v.z);
  }
  meat.computeVertexNormals();
  const parts = [[meat, "#e2835a"]], edge = meat.clone();
  for (let i = 0; i < 34; i++) { // Spring onion, ginger and bits of meat.
    const y = 1 - (i + .5) / 17, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = .405, s = i % 4 < 2 ? .062 : .075;
    parts.push([new THREE.SphereGeometry(1, 7, 5), ["#7fae1f", "#f6d27f", "#b9532f", "#f3a57c"][i % 4], at(Math.cos(a) * r * d, y * d, Math.sin(a) * r * d, a, i, a * 2, s * 1.35, s, s)]);
  }
  return ball = { geometry: join(parts), edge };
}
export function makeFood() {
  const m = mesh(food().geometry, paint), edge = new THREE.Mesh(food().edge, line); edge.scale.setScalar(1.1); m.add(edge); return m;
}

// ── Board, wall and the four seats of the Jam-O-Drum ──
const PLATES = ["#dfb531", "#c8323a", "#2f58b8", "#23805a"]; // Right, you, left, back.
export const R = 5, SEAT = 5.35, SEAT_R = 1.12;
function outline(grow) {
  const pts = [], big = R + .12 + grow, small = SEAT_R + grow;
  for (let i = 0; i < 720; i++) {
    const a = i / 720 * TAU; let r = big;
    for (let k = 0; k < 4; k++) {
      const d = Math.atan2(Math.sin(a - k * Math.PI / 2), Math.cos(a - k * Math.PI / 2)), h = SEAT * Math.sin(d);
      if (Math.cos(d) > 0 && Math.abs(h) < small) r = Math.max(r, SEAT * Math.cos(d) + Math.sqrt(small * small - h * h));
    }
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return pts;
}
export function makeTable(boardMap) {
  const root = new THREE.Group(), board = new THREE.Group(), seats = [];
  const steel = new THREE.MeshStandardMaterial({ color: "#8794a8", roughness: .38, metalness: .55 });
  const ring = new THREE.Shape(outline(.3)); ring.holes.push(new THREE.Path(outline(0)));
  const wall = mesh(new THREE.ExtrudeGeometry(ring, { depth: .62, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 1 }), steel, true, true);
  wall.rotation.x = -Math.PI / 2; wall.position.y = -.12;
  const base = mesh(new THREE.ShapeGeometry(new THREE.Shape(outline(.05))), new THREE.MeshStandardMaterial({ color: "#120c09", roughness: .9 }), false, true);
  base.rotation.x = -Math.PI / 2; base.position.y = -.1;
  boardMap.colorSpace = THREE.SRGBColorSpace; boardMap.anisotropy = 8;
  const wood = new THREE.MeshStandardMaterial({ map: boardMap, color: "#d9cdbb", roughness: .66 });
  const top = mesh(new THREE.CircleGeometry(R, 128), wood, false, true); top.rotation.set(-Math.PI / 2, 0, -.7); board.add(top); // Planks run at a slant, as in the game.
  for (let k = 0; k < 4; k++) {
    const seat = new THREE.Group(), g = new THREE.CircleGeometry(1, 48), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, .56 + (uv.getX(i) - .5) * .1, .5 + (uv.getY(i) - .5) * .25);
    const disc = mesh(g, wood, false, true); disc.rotation.x = -Math.PI / 2; disc.scale.setScalar(.66); disc.position.y = .05;
    const flat = (r0, r1, hex, y) => { const m = mesh(new THREE.RingGeometry(r0, r1, 64), new THREE.MeshStandardMaterial({ color: hex, roughness: .55 }), false, true); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
    seat.add(disc, flat(.62, .98, PLATES[k], .055), flat(.92, 1, "#f3e6cf", .06), flat(.62, .655, "#f3e6cf", .06));
    seat.position.set(Math.cos(k * Math.PI / 2) * SEAT, 0, Math.sin(k * Math.PI / 2) * SEAT);
    seats.push(seat); root.add(seat);
  }
  root.add(wall, base, board);
  return { root, board, seats };
}

// ── Pot ──
export const POT = 1.2, POT_H = 1.25;
function waterMap() {
  const c = document.createElement("canvas"); c.width = c.height = 512; const p = c.getContext("2d");
  p.fillStyle = "#3bb4dd"; p.fillRect(0, 0, 512, 512); p.lineCap = "round"; p.lineWidth = 9;
  for (let i = 0; i < 46; i++) {
    const x = (i * 197) % 512, y = (i * 89) % 512, w = 24 + (i * 31) % 40; p.strokeStyle = i % 3 ? "#1f86b8" : "#8fe0f5";
    p.beginPath(); p.moveTo(x, y); p.quadraticCurveTo(x + w / 2, y - 12, x + w, y); p.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makePot() {
  const root = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: "#b4bac4", roughness: .36, metalness: .45, side: THREE.DoubleSide });
  const blue = new THREE.MeshStandardMaterial({ color: "#6f86ad", roughness: .28, metalness: .6 });
  const v = (list) => list.map((p) => new THREE.Vector2(p[0], p[1]));
  root.add(mesh(new THREE.LatheGeometry(v([[0, .02], [POT - .12, .02], [POT - .03, .07], [POT, .2], [POT, POT_H], [POT - .09, POT_H], [POT - .09, .16], [0, .14]]), 72), steel, true, true));
  const rim = mesh(new THREE.TorusGeometry(POT - .02, .07, 12, 72), blue); rim.rotation.x = Math.PI / 2; rim.position.y = POT_H; root.add(rim);
  for (const s of [-1, 1]) {
    const h = mesh(new THREE.TorusGeometry(.24, .055, 10, 28, Math.PI), blue); h.rotation.set(Math.PI / 2, 0, -s * Math.PI / 2, "YXZ"); h.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    h.position.set(s * (POT - .01), POT_H - .24, 0); root.add(h);
  }
  const broth = mesh(new THREE.CircleGeometry(POT - .1, 60), new THREE.MeshPhysicalMaterial({ map: waterMap(), roughness: .12, clearcoat: 1 }), false, true);
  broth.rotation.x = -Math.PI / 2; broth.position.y = POT_H - .22; root.add(broth);
  const flames = [];
  for (let i = 0; i < 11; i++) {
    const a = (i + .5) / 11 * TAU, f = new THREE.Group();
    for (const [hex, w, l, y] of [["#1f6fe0", .3, .62, 0], ["#7fdcff", .17, .4, .02]]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: .92 })); leaf.scale.set(l, .1, w); leaf.position.set(l * .7, y + .09, 0); f.add(leaf);
    }
    f.position.set(Math.cos(a) * (POT - .1), .03, Math.sin(a) * (POT - .1)); f.rotation.y = -a; f.scale.setScalar(.001); flames.push(f); root.add(f);
  }
  const lid = new THREE.Group();
  lid.add(mesh(new THREE.LatheGeometry(v([[POT + .05, 0], [POT + .06, .05], [POT * .6, .2], [.12, .36], [0, .37]]), 72), new THREE.MeshStandardMaterial({ color: "#7d92b8", roughness: .28, metalness: .6, side: THREE.DoubleSide })));
  const knob = mesh(new THREE.SphereGeometry(.13, 20, 14), new THREE.MeshStandardMaterial({ color: "#16161a", roughness: .3 })); knob.position.y = .47; lid.add(knob);
  lid.position.y = POT_H + .05; root.add(lid);
  return { root, lid, broth, flames };
}

export function makeChopsticks() {
  const root = new THREE.Group(), sticks = [], edges = [];
  const bands = [[0, 2.6, .045, .1, "#eebd8c"], [2.6, .16, .1, .105, "#d5525a"], [2.76, .14, .105, .108, "#eebd8c"], [2.9, .16, .108, .112, "#d5525a"], [3.06, .6, .112, .125, "#eebd8c"]];
  for (const s of [-1, 1]) {
    const place = (y) => at(s * .1, 0, 0, 0, 0, -s * .075).multiply(at(0, y, 0));
    for (const [y, h, low, high, hex] of bands) sticks.push([new THREE.CylinderGeometry(high, low, h, 14), hex, place(y + h / 2)]);
    edges.push([new THREE.CylinderGeometry(.153, .073, 3.72, 14), "#000000", place(1.83)]);
  }
  root.add(mesh(join(sticks), paint), new THREE.Mesh(join(edges), line)); return root;
}
export function makeKnife() {
  const root = new THREE.Group(), cut = (list, depth) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(list.map((p) => new THREE.Vector2(...p))), { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return g; };
  const blade = [[-.02, 0], [.14, .12], [.3, .5], [.34, 1.0], [.34, 1.95], [-.12, 1.95], [-.12, .3]], back = [[-.12, 1.95], [.12, 1.95], [.13, 3.1], [.04, 3.24], [-.1, 3.2], [-.14, 3.0]];
  root.add(mesh(cut(blade, .05), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: .3, emissive: "#8d99a6", emissiveIntensity: .5 })), mesh(cut(back, .17), new THREE.MeshStandardMaterial({ color: "#1b2440", roughness: .4 })));
  const wide = (list, by) => list.map(([x, y]) => [x + (x > .05 ? by : -by), y + (y < .2 ? -by : y > 3 ? by : 0)]);
  root.add(new THREE.Mesh(cut(wide(blade, .045), .1), line), new THREE.Mesh(cut(wide(back, .045), .24), line)); return root;
}
export function makePad() {
  const root = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: "#d2301a", roughness: .4 }), pale = new THREE.MeshStandardMaterial({ color: "#fff4e4", roughness: .5 });
  const foot = mesh(new THREE.CylinderGeometry(.8, .86, .12, 48), new THREE.MeshStandardMaterial({ color: "#6f86ad", roughness: .3, metalness: .6 }), true, true); foot.position.y = .06;
  const top = new THREE.Group(), cap = mesh(new THREE.CylinderGeometry(.68, .72, .14, 48), red, true, true), dot = mesh(new THREE.CylinderGeometry(.24, .24, .02, 40), pale, false, true); dot.position.y = .08;
  const loop = mesh(new THREE.RingGeometry(.46, .56, 48), pale, false, true); loop.rotation.x = -Math.PI / 2; loop.position.y = .076;
  top.add(cap, dot, loop); top.position.y = .26; root.add(foot, top);
  return { root, top };
}
export function makeCrown() {
  const gold = new THREE.MeshStandardMaterial({ color: "#ffc02c", roughness: .25, metalness: .5, side: THREE.DoubleSide, emissive: "#a86400", emissiveIntensity: .45 }), root = new THREE.Group();
  const n = 100, pos = [], index = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, peak = 1 - Math.abs((i / n * 5) % 1 - .5) * 2, h = .16 + .36 * Math.pow(1 - peak, 1.3), r = .36 + h * .22;
    pos.push(Math.cos(a) * .36, 0, Math.sin(a) * .36, Math.cos(a) * r, h, Math.sin(a) * r);
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  root.add(mesh(g, gold));
  const band = mesh(new THREE.TorusGeometry(.365, .035, 8, 50), gold); band.rotation.x = Math.PI / 2; band.position.y = .02; root.add(band);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = mesh(new THREE.SphereGeometry(.055, 12, 10), gold); b.position.set(Math.cos(a) * .475, .55, Math.sin(a) * .475); root.add(b); }
  return root;
}

// ── Light for shiny things: a dark kitchen with a few bright windows ──
export function makeRoomLight(renderer) {
  const room = new THREE.Scene(), box = (hex, power, x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: color(hex).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  room.background = color("#3a2e28");
  box("#fff3e0", 9, 0, 9, 2, 8, 5); box("#ffd9ae", 4, -9, 4, 3, 5, 7); box("#cfe0ff", 3.5, 9, 4, -3, 5, 7); box("#fff3e0", 2, 0, 4, 10, 9, 3);
  const maker = new THREE.PMREMGenerator(renderer), map = maker.fromScene(room, .04).texture; maker.dispose(); return map;
}
