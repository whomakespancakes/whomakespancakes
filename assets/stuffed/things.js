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
export function makeDumpling(hex) {
  const root = new THREE.Group(), body = new THREE.Group();
  const wrap = mesh(doughGeometry(), new THREE.MeshPhysicalMaterial({ color: hex, vertexColors: true, roughness: .5, clearcoat: .35, clearcoatRoughness: .4, sheen: .5, sheenColor: color("#fff1dc"), side: THREE.DoubleSide }), true, true);
  wrap.morphTargetInfluences = [0];
  const filling = mesh(food("meat").geometry, paint, true); filling.visible = false;
  body.add(wrap, filling); root.add(body);
  return { root, body, wrap, filling };
}

// ── Stuffing ──
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
const line = new THREE.MeshBasicMaterial({ color: "#2b1509", side: THREE.BackSide });
export const FOODS = ["meat", "meat", "scallion", "shrimp", "mushroom"];
const pantry = {};
export function food(kind) {
  if (pantry[kind]) return pantry[kind];
  let parts = [], lined = 0; // How many parts, from the first, get the dark outline.
  if (kind === "meat") {
    const ball = new THREE.IcosahedronGeometry(.42, 5), p = ball.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const n = v.clone().normalize();
      const k = 1 + .075 * (Math.sin(n.x * 9 + 1) * Math.sin(n.y * 8) + Math.sin(n.z * 10 + n.x * 5)); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z);
    }
    ball.computeVertexNormals(); parts.push([ball, "#dd7a4d"]); lined = 1;
    for (let i = 0; i < 34; i++) {
      const y = 1 - (i + .5) / 17, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = .405;
      const hex = ["#6f9e22", "#f0c877", "#b9532f", "#f3a57c"][i % 4], s = i % 4 < 2 ? .062 : .075;
      parts.push([new THREE.SphereGeometry(1, 7, 5), hex, at(Math.cos(a) * r * d, y * d, Math.sin(a) * r * d, a, i, a * 2, s * 1.35, s, s)]);
    }
  } else if (kind === "scallion") {
    const cut = (r0, r1, h) => new THREE.LatheGeometry([[r0, -h], [r1, -h], [r1, h], [r0, h], [r0, -h]].map((q) => new THREE.Vector2(...q)), 30);
    parts = [[cut(.3, .4, .15), "#4f8f1f"], [cut(.2, .305, .17), "#a9cf5b"], [cut(.11, .205, .16), "#e4efb4"]]; lined = 1;
  } else if (kind === "shrimp") {
    for (let i = 0; i < 9; i++) {
      const a = -.7 + i * .52, s = .2 - i * .012;
      parts.push([new THREE.SphereGeometry(1, 14, 10), i % 2 ? "#ffb08c" : "#f47f55", at(Math.cos(a) * .27, 0, Math.sin(a) * .27, 0, -a, 0, s * 1.02, s, s * .72)]);
    }
    const a = -.7 + 9 * .52;
    for (const side of [-.45, .45]) parts.push([new THREE.SphereGeometry(1, 10, 8), "#e2552f", at(Math.cos(a) * .3 + side * .1, 0, Math.sin(a) * .3 - .06, 0, -a + side, 0, .07, .04, .17)]);
  } else {
    parts = [[new THREE.SphereGeometry(.42, 26, 12, 0, TAU, 0, Math.PI * .56), "#8a5a34", at(0, .02, 0, 0, 0, 0, 1, .72, 1)], [new THREE.CylinderGeometry(.41, .3, .08, 26), "#f0dfc0", at(0, -.02, 0)], [new THREE.CylinderGeometry(.13, .16, .26, 16), "#f4e8cf", at(0, -.16, 0)]]; lined = 2;
    for (let i = 0; i < 3; i++) parts.push([new THREE.TorusGeometry(.425, .035, 6, 20, 1.5), "#f3e3c4", at(0, .02, 0, 0, i * Math.PI / 3, 0, 1, .74, 1).multiply(at(0, 0, 0, 0, 0, Math.PI / 2 - .75))]);
  }
  const edge = join(parts.slice(0, lined || parts.length).map(([g, hex, place]) => [g.clone(), hex, place]));
  return pantry[kind] = { geometry: join(parts), edge };
}
export function makeFood(kind) {
  const m = mesh(food(kind).geometry, paint), edge = new THREE.Mesh(food(kind).edge, line);
  edge.scale.setScalar(1.1); m.add(edge); return m;
}

// ── Board, wall and the four seats of the Jam-O-Drum ──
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
  const top = mesh(new THREE.CircleGeometry(R, 128), wood, false, true); top.rotation.x = -Math.PI / 2; board.add(top);
  for (let k = 0; k < 4; k++) {
    const seat = new THREE.Group(), g = new THREE.CircleGeometry(1, 48), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, .56 + (uv.getX(i) - .5) * .1, .5 + (uv.getY(i) - .5) * .25);
    const disc = mesh(g, wood, false, true); disc.rotation.x = -Math.PI / 2;
    const rim = mesh(new THREE.TorusGeometry(.93, .035, 8, 60), new THREE.MeshStandardMaterial({ color: "#e9cdb0", roughness: .6 }), false); rim.rotation.x = -Math.PI / 2; rim.position.y = .01;
    seat.add(disc, rim); seat.position.set(Math.cos(k * Math.PI / 2) * SEAT, .02, Math.sin(k * Math.PI / 2) * SEAT); seat.rim = rim;
    seats.push(seat); root.add(seat);
  }
  root.add(wall, base, board);
  return { root, board, seats };
}

// ── Pot ──
export const POT = 1.2, POT_H = 1.25;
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
  const broth = mesh(new THREE.CircleGeometry(POT - .1, 60), new THREE.MeshPhysicalMaterial({ color: "#e8c98d", roughness: .12, clearcoat: 1 }), false, true);
  broth.rotation.x = -Math.PI / 2; broth.position.y = POT_H - .22; root.add(broth);
  const lid = new THREE.Group();
  lid.add(mesh(new THREE.LatheGeometry(v([[POT + .05, 0], [POT + .06, .05], [POT * .6, .2], [.12, .36], [0, .37]]), 72), new THREE.MeshStandardMaterial({ color: "#7d92b8", roughness: .28, metalness: .6, side: THREE.DoubleSide })));
  const knob = mesh(new THREE.SphereGeometry(.13, 20, 14), new THREE.MeshStandardMaterial({ color: "#16161a", roughness: .3 })); knob.position.y = .47; lid.add(knob);
  lid.position.y = POT_H + .05; root.add(lid);
  return { root, lid, broth };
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
export function makePad() {
  const root = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: "#d2301a", roughness: .4 }), pale = new THREE.MeshStandardMaterial({ color: "#fff4e4", roughness: .5 });
  const foot = mesh(new THREE.CylinderGeometry(.8, .86, .12, 48), new THREE.MeshStandardMaterial({ color: "#6f86ad", roughness: .3, metalness: .6 }), true, true); foot.position.y = .06;
  const top = new THREE.Group(), cap = mesh(new THREE.CylinderGeometry(.68, .72, .14, 48), red, true, true), dot = mesh(new THREE.CylinderGeometry(.34, .34, .02, 40), pale, false, true); dot.position.y = .08;
  top.add(cap, dot); top.position.y = .26; root.add(foot, top);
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
