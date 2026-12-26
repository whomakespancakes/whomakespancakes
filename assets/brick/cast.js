// The figures: flat pictures on a sheet, stood up in the hallway like cardboard and always turned to the eye.
// There is no 3D model of them here. Only their shadows come from a few plain boxes.
import { THREE } from "./bricks.js";
const here = new URL("./", import.meta.url).href, MID = 2.6;   // pictures hang from the middle of a figure
export const ZOMBIES = ["student", "teacher", "disabled", "chef"];
export async function sheet(name) {
  const [list, map] = await Promise.all([fetch(here + "cast-" + name + ".json").then((r) => r.json()), new THREE.TextureLoader().loadAsync(here + "cast-" + name + ".webp")]);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { ...list, look: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }) };
}
// One picture. show() puts another one from the sheet in its place; px, py is the point it turns around.
function card(from, px = 0, py = 0) {
  const g = new THREE.PlaneGeometry(1, 1), m = new THREE.Mesh(g, from.look), p = g.attributes.position, t = g.attributes.uv, [W, H] = from.size; let now;
  m.position.set(px, py, 0); m.frustumCulled = false;
  m.show = (name) => {
    if (name === now) return; const c = from.cut[name]; now = name; m.visible = !!c; if (!c) return; const [x, y, w, h, u, v, uw, vh] = c;
    [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([a, b], i) => { p.setXYZ(i, u + a * uw - px, v + b * vh - py, 0); t.setXY(i, (x + a * w) / W, 1 - (y + (1 - b) * h) / H); }); p.needsUpdate = t.needsUpdate = true;
  }; return m;
}
const dark = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function shade() {
  const all = new THREE.Group(), body = new THREE.Group(); all.add(body);
  const part = (w, h, d, x, y, dy) => { const j = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dark); m.castShadow = true; m.position.y = dy; j.position.set(x, y, 0); j.add(m); body.add(j); return j; };
  part(1.7, 1.7, .9, 0, 2.8, 0); const head = part(1.2, 1.3, 1.2, 0, 3.7, .6), legs = [-.42, .42].map((x) => part(.78, 1.9, .8, x, 1.85, -.9)), arms = [-1, 1].map((x) => part(.4, 1.7, .5, x, 3.4, -.75));
  all.pose = (q) => { const s = q.sit || 0; body.position.y = (q.y || 0) - s * .98; body.rotation.z = q.lean || 0; head.rotation.z = q.tilt || 0; legs.forEach((l, i) => { l.rotation.x = -s * Math.PI / 2 - (1 - s) * (q.legs?.[i] || 0); }); arms.forEach((a, i) => { a.rotation.set(-(q.swing?.[i] || 0), 0, (i ? 1 : -1) * (q.arms?.[i] || 0)); }); };
  return all;
}
// A whole figure in one picture, for running. place() takes the picture's name, where it stands and what its shadow does.
export function runner(from, kind) {
  const all = new THREE.Group(), stand = new THREE.Group(), s = shade(), [fx, fy] = from.dots[kind].foot, c = card(from, fx, fy); stand.add(c); all.add(stand, s);
  all.place = (eye, name, x, y, z, q, back) => { c.show(name); stand.position.set(x, y + MID, z); stand.quaternion.copy(eye.quaternion); c.rotation.z = (back ? -1 : 1) * (q.lean || 0); s.position.set(x, 0, z); s.rotation.y = back ? Math.PI : 0; s.pose(q); };
  return all;
}
// A figure in loose pieces, for the camera: trunk, legs, arms and head, each with a picture for every angle.
const ARM = [-.35, 3.1, 18], LEG = [0, Math.PI / 2, 10], TURN = [-1, 1, 11];
const step = (v, [a, b, n]) => { const i = THREE.MathUtils.clamp(Math.round((v - a) / (b - a) * (n - 1)), 0, n - 1); return [i, v - a - i * (b - a) / (n - 1)]; };
export function puppet(from, kind, order) {
  const all = new THREE.Group(), stand = new THREE.Group(), body = new THREE.Group(), s = shade(), d = from.dots[kind], chair = kind === "disabled", [fx, fy] = d.foot; all.add(stand, s); stand.add(body); body.position.set(fx, fy, 0);
  const add = (n, [x, y], i) => { const c = card(from, x, y), g = new THREE.Group(); g.position.set(-fx, -fy, 0); g.add(c); c.renderOrder = order * 10 + i; body.add(g); return c; };
  const trunk = add("trunk", d.foot, 0), legs = [0, 1].map((i) => add("leg", d.foot, 1 + i)), head = add("head", d.head, 3), arms = [0, 1].map((i) => add("arm", d["arm" + i], 4 + i)); trunk.show(kind + "-trunk");
  all.place = (eye, x, z, q) => {
    const sit = chair ? 0 : q.sit || 0, y = (q.y || 0) - sit * .98; stand.position.set(x, MID + y, z); stand.quaternion.copy(eye.quaternion); body.rotation.z = q.lean || 0;
    legs.forEach((c, i) => c.show(`${kind}-leg${i}-${chair ? 0 : step(sit * Math.PI / 2 + (1 - sit) * (q.legs?.[i] || 0), LEG)[0]}`));
    arms.forEach((c, i) => { const [n, rest] = step(q.arms?.[i] || 0, ARM); c.renderOrder = order * 10 + (q.arms[i] > 1.9 ? 1 : 4) + i * .5; c.show(`${kind}-arm${i}-${n}`); c.rotation.z = (i ? 1 : -1) * rest; });
    head.show(`${kind}-head${step(q.turn || 0, TURN)[0]}`); head.rotation.z = q.tilt || 0; s.position.set(x, 0, z); s.pose(chair ? { ...q, sit: .6 } : { ...q, x: 0 });
  }; return all;
}
