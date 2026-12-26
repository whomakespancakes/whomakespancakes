// Everything built of bricks. The figures are pictures (cast.js); the bricks are built here at LEGO's real measures. One unit is one stud (8 mm).
import * as THREE from "../stuffed/three.module.min.js";
export { THREE };
export const WIDE = 6;                 // half the hallway
const ORANGE = "#df8449", RED = "#c4281c", TAN = "#dcb77c", WHITE = "#f2efe9", SAND = "#c6b28c", DARK = "#4b5058", BRICK = 1.2, PLATE = .4;
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const cache = {};
export const plastic = (c, o = {}) => cache[c + JSON.stringify(o)] ||= new THREE.MeshPhysicalMaterial({ color: c, roughness: .24, clearcoat: .25, clearcoatRoughness: .12, ...o });
function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, typeof m === "string" ? plastic(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
// A flat outline pushed out to a thickness, with soft edges, centred on z.
function slab(points, deep, soft = .06) {
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: deep - soft * 2, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelOffset: -soft, bevelSegments: 2, curveSegments: 12 });
  return g.translate(0, 0, -deep / 2 + soft);
}
const shapes = {};
export const box = (w, h, d, soft = .04) => shapes[[w, h, d, soft]] ||= slab([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, soft);
const STUD = new THREE.LatheGeometry([[.3, 0], [.3, .17], [.29, .19], [.27, .2], [0, .2]].map((p) => new THREE.Vector2(...p)), 24);
const paint = new THREE.MeshPhysicalMaterial({ roughness: .24, clearcoat: .25, clearcoatRoughness: .12 });
// Many bricks in one go. list: [w, h, d, x, y, z, color]. Each sits a hair off straight, as real ones do, so each catches the light on its own.
function pile(list, studs = [], r = Math.random) {
  const g = new THREE.Group(), by = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  list.forEach((b) => (by[b.slice(0, 3)] ||= []).push(b));
  const lay = (geo, items) => { const o = new THREE.InstancedMesh(geo, paint, items.length); items.forEach((b, i) => { q.setFromEuler(e.set((r() - .5) * .008, (r() - .5) * .008, (r() - .5) * .006)); o.setMatrixAt(i, m.compose(new THREE.Vector3(b[3], b[4], b[5]), q, one)); o.setColorAt(i, c.set(b[6]).multiplyScalar(.95 + r() * .08)); }); o.castShadow = o.receiveShadow = true; g.add(o); };
  for (const k in by) { const [w, h, d] = by[k][0]; lay(box(w - .025, h - .025, d - .025, .035), by[k]); }
  if (studs.length) lay(STUD, studs.map((p) => [0, 0, 0, ...p])); return g;
}
export function brick(w, h, d, color, studs = true) { const s = []; if (studs) for (let x = .5; x < w; x++) for (let z = .5; z < d; z++) s.push([x - w / 2, h / 2 - .01, z - d / 2, color]); return pile([[w, h, d, 0, 0, 0, color]], s); }
function picture(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export const TALL = 8.8;
const ROWS = [[PLATE, "trim"], [BRICK, "low"], [BRICK, "low"], [BRICK, "low"], [PLATE, "mix"], [PLATE, "mix"], [PLATE, "mix"], [BRICK, "top"], [BRICK, "top"], [BRICK, "top"]];
export function floor(long) {
  const g = new THREE.Group(), list = [], r = seeded(3); for (let x = 0; x < 6; x++) for (let z = 0; z < long / 2 + 2; z++) list.push([2, PLATE, 2, x * 2 - 5, -PLATE / 2, z * 2 - long / 2 - 1, (x + z) % 2 ? SAND : "#efebe4"]);
  const tiles = pile(list, [], r); g.add(tiles); g.add(mesh(new THREE.BoxGeometry(WIDE * 2, .2, long), DARK, 0, -PLATE - .1, 0)); g.roll = (d) => { tiles.position.z = ((d % 4) + 4) % 4 - 2; }; g.tiles = tiles; return g;
}
// Bricks laid row by row, with room left for windows.
export function wall(long, side, glass, seed) {
  const g = new THREE.Group(), r = seeded(seed), list = [], studs = [], holes = glass ? [2, 7].flatMap((x) => Array.from({ length: Math.ceil(long / 24) }, (_, i) => [x + i * 24, x + i * 24 + 4])) : [], X = side * (WIDE + .5); let y = 0;
  ROWS.forEach(([h, kind], j) => {
    for (let z = 0; z < long;) {
      const hole = j > 1 && j < 9 && holes.find((o) => z >= o[0] && z < o[1]); if (hole) { z = hole[1]; continue; }
      let n = z === 0 && j % 2 ? 1 : [2, 3, 4, 4, 2][r() * 5 | 0]; n = Math.min(n, long - z); const next = j > 1 && j < 9 && holes.find((o) => o[0] > z && o[0] < z + n); if (next) n = next[0] - z;
      const c = kind === "trim" ? DARK : kind === "top" ? WHITE : kind === "mix" ? [RED, RED, ORANGE, ORANGE, TAN][r() * 5 | 0] : r() < .05 ? RED : r() < .05 ? TAN : ORANGE;
      list.push([1, h, n, X, y + h / 2, z + n / 2 - long / 2, c]); z += n;
    } y += h;
  });
  for (let i = 0; i < long; i++) studs.push([X, TALL - .01, i + .5 - long / 2, WHITE]); g.add(pile(list, studs, r));
  for (const [a, b] of holes) { const m = (a + b) / 2 - long / 2, lo = 2.8 - BRICK, hi = 7.6; for (const [yy, h, zz, d] of [[lo + .2, .4, m, 4], [hi - .2, .4, m, 4], [(lo + hi) / 2, hi - lo - .8, a + .2 - long / 2, .4], [(lo + hi) / 2, hi - lo - .8, b - .2 - long / 2, .4], [(lo + hi) / 2, hi - lo - .8, m, .2]]) g.add(mesh(box(1.06, h, d), DARK, X, yy, zz)); const p = mesh(new THREE.BoxGeometry(.8, hi - lo - .6, 3.4), plastic(glass, { roughness: .06 }), X, (lo + hi) / 2, m); g.add(p); }
  return g;
}
// What the game hallway has and the set doesn't: lockers, pipes, a clock, plants, a bin.
export function furniture(n) {
  const g = new THREE.Group(), r = WIDE;
  for (const y of [6.2, 7.3]) { const p = mesh(new THREE.CylinderGeometry(.2, .2, 24, 10).rotateX(Math.PI / 2), "#6d6a72", r - .35, y, 0); g.add(p); for (let i = -9; i < 12; i += 6) g.add(mesh(new THREE.CylinderGeometry(.34, .34, .5, 12).rotateX(Math.PI / 2), "#4a4850", r - .35, y, i)); }
  if (n % 2) for (let i = 0; i < 4; i++) { g.add(mesh(box(1.1, 5.2, 1.7), "#b3a58c", r - .55, 2.6, -8 + i * 1.75)); g.add(mesh(box(.08, .7, .12, .02), DARK, r - 1.12, 2.9, -8.5 + i * 1.75)); }
  else { g.add(mesh(new THREE.CylinderGeometry(.75, .5, 1.1, 16), "#c8562a", r - 1, .55, -4)); for (let i = 0; i < 7; i++) { const l = mesh(new THREE.ConeGeometry(.24, 1.8, 6), "#2f8f3c", r - 1 + Math.sin(i) * .35, 1.8, -4 + Math.cos(i) * .35); l.rotation.set(Math.cos(i) * .4, 0, -Math.sin(i) * .4); g.add(l); } g.add(mesh(box(.7, 1.5, .8), "#d3221c", r - .4, 3.4, 5)); }
  const clock = mesh(new THREE.CylinderGeometry(.85, .85, .2, 28).rotateZ(Math.PI / 2), "#f7f5f0", -r + .1, 6.4, 5), rim = mesh(new THREE.TorusGeometry(.88, .1, 8, 30).rotateY(Math.PI / 2), DARK, -r + .15, 6.4, 5); g.add(clock, rim, mesh(box(.05, .6, .08, .01), DARK, -r + .24, 6.62, 5), mesh(box(.05, .08, .45, .01), DARK, -r + .24, 6.4, 5.2));
  g.add(mesh(box(1.2, 2, 1.2), "#1f8a45", -r + .7, 1, 8.5)); return g;
}
// In the way. low: jump. high: duck. block: two of three lanes are shut, free is the open one.
export function hurdle(kind, free, seed) {
  const g = new THREE.Group(), r = seeded(seed), put = (o, x, y, z, a = 0) => { o.position.set(x, y, z); o.rotation.y = a; g.add(o); };
  const some = () => [ORANGE, RED, WHITE, TAN, ORANGE][r() * 5 | 0];
  if (kind === "low") for (let x = -5; x < 6; x += 2) { put(brick(2, r() < .6 ? BRICK : PLATE, 2, some()), x, 0, (r() - .5) * .8, (r() - .5) * .5); const o = g.children.at(-1), h = o.children[0].geometry === box(1.975, BRICK - .025, 1.975, .035) ? BRICK : PLATE; o.position.y = h / 2; if (h < 1 || r() < .3) { put(brick(2, PLATE, 1, some()), x + (r() - .5), h + PLATE / 2, (r() - .5) * .4, (r() - .5) * .9); } }
  if (kind === "high") { const l = [], s = []; for (let x = -5; x < 6; x += 2) { const c = (x + 5) % 4 ? "#1d1f24" : "#f2b61b"; l.push([2, .8, 1, x, 4.62, 0, c]); for (const i of [-.5, .5]) s.push([x + i, 5.01, 0, c]); } for (const x of [-5.5, 5.5]) for (let i = 0; i < 3; i++) l.push([1, BRICK * (i < 2 ? 1 : 1), 1, x, .6 + i * BRICK, 0, i % 2 ? WHITE : DARK]); for (const x of [-5.5, 5.5]) l.push([1, .6, 1, x, 3.9, 0, DARK]); g.add(pile(l, s, r)); }
  if (kind === "block") for (const l of [-1, 0, 1]) if (l !== free) for (let y = 0; y < 3; y++) { if (y === 1) for (const k of [-1, 1]) put(brick(k < 0 ? 2 : 1, BRICK, 2, some(), false), l * 3.8 + (k < 0 ? -.5 : 1), .6 + y * BRICK, 0); else put(brick(3, BRICK, 2, some(), y === 2), l * 3.8, .6 + y * BRICK, 0, y === 2 ? (r() - .5) * .1 : 0); }
  return g;
}

// ── Light ──
export function shine(renderer, top, side) {
  const s = new THREE.Scene(), B = THREE.BackSide; s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: side, side: B })));
  // Soft boxes, as in a photo studio: plastic looks like plastic by what it mirrors.
  for (const [x, y, z, w, h, d, k] of [[0, 5.8, 0, 6, .1, 6, 6], [-9.8, 1.5, 4, .1, 5, 5, 5], [9.8, 2, -3, .1, 4, 7, 3.5], [2, 1.5, 9.8, 7, 4, .1, 3]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(top).multiplyScalar(k) })); l.position.set(x, y, z); s.add(l); }
  const p = new THREE.PMREMGenerator(renderer), e = p.fromScene(s, .03).texture; p.dispose(); return e;
}
function lamp(scene, l, x, y, z, half, size = 1024) {
  l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -.0006; l.shadow.normalBias = .04; l.shadow.radius = 4;
  if (half) Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 80 }); scene.add(l, l.target); return l;
}
export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.setPixelRatio(Math.min(devicePixelRatio, 2)); return r;
}
// Slow graphics card: fewer pixels rather than fewer pictures a second.
export function easy(renderer) {
  let n = 0, sum = 0;
  return (ms) => { if (ms > 250 || ++n < 20) return; sum += ms; if (n < 70) return; const slow = sum / 51 > 27, k = renderer.getPixelRatio(); n = 10; sum = 0; if (slow && k > .75) renderer.setPixelRatio(Math.max(.75, k * .78)); };
}
// The set on its table in a dark room: warm lamp, one hallway open at the front, a floor that rolls. Everyone faces you (+z).
export function stage(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color("#0b0a0f"); s.fog = new THREE.Fog("#0b0a0f", 34, 62);
  s.environment = shine(renderer, "#ffe9d2", "#2a2430"); s.environmentIntensity = .6;
  const key = lamp(s, new THREE.SpotLight("#fff1e0", 1500, 0, .62, .7, 1.8), 1.5, 25, 17); key.target.position.set(0, 1, -2);
  const cool = new THREE.DirectionalLight("#a7a2ff", .35); cool.position.set(-8, 9, -4); s.add(cool);
  renderer.localClippingEnabled = true; const f = floor(24); f.position.z = -4; s.add(f); f.tiles.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 8), new THREE.Plane(new THREE.Vector3(0, 0, 1), 16)]; } });
  for (const k of [-1, 1]) { const w = wall(24, k, k < 0 ? "#0d1020" : null, k < 0 ? 7 : 91); w.position.z = -4; s.add(w); }
  const back = wall(14, 1, null, 33); back.rotation.y = Math.PI / 2; back.position.z = -10; s.add(back);
  s.add(mesh(box(14, .5, 24.2), "#5a5f68", 0, -.9, -4)); s.add(brick(14, PLATE, 1, "#8d9298")); s.children.at(-1).position.set(0, -PLATE / 2, 8.5);
  for (const x of [-6, 6]) s.add(brick(1.6, 3, 1.6, ORANGE, false)), s.children.at(-1).position.set(x, -2.6, 6.8);
  [["#d3301c", -2.4], ["#2c78c4", -.6], ["#e9b41f", 1.2]].forEach(([c, x]) => s.add(mesh(new THREE.CylinderGeometry(.8, .8, .5, 14).rotateZ(Math.PI / 2), c, x, -2.1, 6.6)));
  const rod = mesh(new THREE.CylinderGeometry(.14, .14, 7, 10).rotateZ(Math.PI / 2), "#17171a", 0, -2.1, 6.6); s.add(rod);
  s.add(mesh(new THREE.BoxGeometry(80, .5, 80), new THREE.MeshStandardMaterial({ color: "#15131a", roughness: .95 }), 0, -3.8, 0));
  s.roll = f.roll; f.roll(0); return s;
}
export function daylight(renderer) {
  const s = new THREE.Scene(); s.environment = shine(renderer, "#ffffff", "#b9c8e6"); s.environmentIntensity = .85;
  s.background = picture(1024, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h * .55); g.addColorStop(0, "#3672b8"); g.addColorStop(1, "#a9c6e8"); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = seeded(5); for (let i = 0; i < 9; i++) { const x = r() * w, y = 30 + r() * 120; for (let j = 0; j < 16; j++) { c.fillStyle = j % 3 ? "#d3a9c6" : "#e2bfd2"; c.beginPath(); c.ellipse(x + (r() - .5) * 210, y + (r() - .5) * 22, 30 + r() * 34, 9 + r() * 15, 0, 0, 7); c.fill(); } } });
  s.fog = new THREE.Fog("#a9c6e8", 45, 105);
  const sun = lamp(s, new THREE.DirectionalLight("#ffe3bd", 2.5), -14, 19, 9, 24, 2048); sun.target.position.set(0, 0, -8); return s;
}
