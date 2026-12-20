import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";

const radians = Math.PI * 2;
const quarterTurn = Math.PI / 2;
const segments = 56;

export const materials = {
  brass: new THREE.MeshStandardMaterial({ color: 0xc68a45, metalness: 0.87, roughness: 0.25 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe6ab56, metalness: 0.8, roughness: 0.32 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x775025, metalness: 0.78, roughness: 0.31 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xa6b0ba, metalness: 0.82, roughness: 0.27 }),
  enamel: new THREE.MeshStandardMaterial({ color: 0xbf300d, metalness: 0.36, roughness: 0.31 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x142640, metalness: 0.65, roughness: 0.36 }),
};

function part(group, geometry, finish, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, materials[finish]);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function turned(group, profile, finish, x = 0, y = 0, z = 0, sideways = false, sides = segments) {
  const geometry = new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), sides);
  const mesh = part(group, geometry, finish, x, y, z);
  if (sideways) mesh.rotation.z = -quarterTurn;
  return mesh;
}

function sleeve(group, x, length, outer, inner, finish, sides = segments) {
  const end = length / 2;
  const lip = Math.min(0.05, length * 0.24);
  return turned(group, [
    [inner, end], [inner, -end], [outer - lip, -end], [outer, -end + lip],
    [outer, end - lip], [outer - lip, end], [inner, end],
  ], finish, x, 0, 0, true, sides);
}

function rod(group, radius, length, finish, x, y, z, sides = segments) {
  return part(group, new THREE.CylinderGeometry(radius, radius, length, sides), finish, x, y, z);
}

function rim(group, radius, thickness, finish, x, y, z, horizontal = false) {
  const mesh = part(group, new THREE.TorusGeometry(radius, thickness, 8, 48), finish, x, y, z);
  if (horizontal) mesh.rotation.x = quarterTurn;
  else mesh.rotation.y = quarterTurn;
  return mesh;
}

function thread(group, x, length, radius, turns, finish, interior = false) {
  const points = Array.from({ length: turns * 18 + 1 }, (_, step) => {
    const t = step / (turns * 18);
    const angle = t * turns * radians;
    return new THREE.Vector3(x + length * (t - 0.5), Math.sin(angle) * radius, Math.cos(angle) * radius);
  });
  const path = new THREE.CatmullRomCurve3(points);
  part(group, new THREE.TubeGeometry(path, turns * 18, interior ? 0.016 : 0.026, 5, false), finish);
}

function connector(group, direction, length, position, outer, inner) {
  sleeve(group, direction * position, length, outer, inner, "gold", 6);
  rim(group, inner + 0.04, 0.025, "brass", direction * (position + length / 2 - 0.015), 0, 0);
  thread(group, direction * (position + length * 0.16), length * 0.58, inner, 4, "bronze", true);
}

function handle(group, width, length, x, height, finish) {
  const radius = width / 2;
  const s = new THREE.Shape();
  s.moveTo(-length / 2 + radius, -radius);
  s.lineTo(length / 2 - radius, -radius);
  s.absarc(length / 2 - radius, 0, radius, -quarterTurn, quarterTurn, false);
  s.lineTo(-length / 2 + radius, radius);
  s.absarc(-length / 2 + radius, 0, radius, quarterTurn, quarterTurn * 3, false);
  const geometry = new THREE.ExtrudeGeometry(s, {
    depth: 0.08, steps: 1, curveSegments: 8, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2,
  });
  part(group, geometry, finish, x, height).rotation.x = -quarterTurn;
}

function wheelValve() {
  const group = new THREE.Group();
  turned(group, [
    [0.38, 1.51], [0.38, -1.51], [0.56, -1.51], [0.57, -1.18], [0.68, -0.66],
    [0.79, -0.38], [0.79, 0.38], [0.68, 0.66], [0.57, 1.18], [0.56, 1.51], [0.38, 1.51],
  ], "brass", 0, 0, 0, true);
  for (const side of [-1, 1]) {
    sleeve(group, side * 1.42, 0.22, 0.73, 0.38, "gold");
    rim(group, 0.44, 0.035, "bronze", side * 1.535, 0, 0);
    for (let i = 0; i < 6; i += 1) {
      const angle = i * radians / 6;
      const bolt = rod(group, 0.09, 0.09, "steel", side * 1.55, Math.cos(angle) * 0.58, Math.sin(angle) * 0.58, 6);
      bolt.rotation.z = quarterTurn;
    }
  }
  turned(group, [
    [0, 0.54], [0.53, 0.54], [0.61, 0.64], [0.61, 0.77], [0.46, 0.84],
    [0.4, 0.99], [0.3, 1.04], [0, 1.04],
  ], "gold");
  for (let i = 0; i < 6; i += 1) {
    const angle = i * radians / 6;
    rod(group, 0.072, 0.14, "steel", Math.cos(angle) * 0.5, 0.8, Math.sin(angle) * 0.5, 6);
  }
  rod(group, 0.16, 0.68, "steel", 0, 1.23, 0);
  rim(group, 0.22, 0.05, "bronze", 0, 1.04, 0, true);
  const wheel = new THREE.Group();
  wheel.position.y = 1.64;
  rim(wheel, 0.99, 0.105, "enamel", 0, 0, 0, true);
  rim(wheel, 1.012, 0.023, "steel", 0, 0.08, 0, true);
  rod(wheel, 0.2, 0.23, "enamel", 0, 0, 0);
  rod(wheel, 0.105, 0.1, "steel", 0, 0.15, 0, 6);
  for (let i = 0; i < 4; i += 1) {
    const spoke = new THREE.Group();
    handle(spoke, 0.16, 0.9, 0.52, -0.045, "enamel");
    spoke.rotation.y = i * quarterTurn + 0.3;
    wheel.add(spoke);
  }
  group.add(wheel);
  for (const side of [-1, 1]) {
    rim(group, 0.577, 0.018, "bronze", side * 1.15, 0, 0);
    rim(group, 0.591, 0.016, "gold", side * 1.09, 0, 0);
    rim(group, 0.723, 0.022, "gold", side * 1.43, 0, 0);
  }
  const base = group.children.map(piece => piece.position.clone());
  group.userData.separate = amount => {
    group.children.forEach((piece, index) => {
      const origin = base[index];
      piece.position.copy(origin);
      if (Math.abs(origin.x) > 1.3) {
        const distance = Math.abs(origin.x) > 1.54 ? 0.82 : 0.42;
        piece.position.x += Math.sign(origin.x) * distance * amount;
      } else if (piece === wheel) {
        piece.position.y += amount * 0.81;
        piece.rotation.y = amount * 1.5;
      } else if (origin.y > 0.95) {
        piece.position.y += amount * 0.31;
      }
    });
  };
  return group;
}

function ballValve() {
  const group = new THREE.Group();
  turned(group, [[0, -0.77], [0.42, -0.77], [0.49, -0.52], [0.59, -0.2],
    [0.6, 0.15], [0.52, 0.55], [0.43, 0.76], [0, 0.76]], "brass", 0, 0, 0, true);
  for (const side of [-1, 1]) connector(group, side, 0.77, 1.02, 0.53, 0.36);
  rod(group, 0.31, 0.21, "gold", 0, 0.56, 0, 6);
  rod(group, 0.18, 0.23, "steel", 0, 0.7, 0, 6);
  handle(group, 0.35, 1.83, 0.66, 0.83, "enamel");
  rod(group, 0.12, 0.065, "steel", 0, 0.96, 0, 6);
  return group;
}

function checkValve() {
  const group = new THREE.Group();
  turned(group, [[0.34, 1.03], [0.34, -1.03], [0.46, -1.03], [0.46, -0.73],
    [0.64, -0.42], [0.64, 0.42], [0.46, 0.73], [0.46, 1.03], [0.34, 1.03]], "brass", 0, 0, 0, true);
  for (const side of [-1, 1]) connector(group, side, 0.64, 1.02, 0.55, 0.35);
  rod(group, 0.36, 0.2, "gold", 0, 0.58, 0, 6);
  rim(group, 0.33, 0.02, "bronze", 0, 0.49, 0, true);
  return group;
}

function bibCock() {
  const group = new THREE.Group();
  connector(group, -1, 0.56, 0.76, 0.38, 0.25);
  turned(group, [[0, -0.66], [0.31, -0.66], [0.39, -0.28], [0.38, 0.37],
    [0.27, 0.63], [0, 0.63]], "brass", 0, 0, 0, true);
  const spout = new THREE.Group();
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.3, 0, 0), new THREE.Vector3(0.71, 0, 0),
    new THREE.Vector3(0.96, -0.14, 0), new THREE.Vector3(1.04, -0.48, 0),
  ]);
  part(spout, new THREE.TubeGeometry(path, 24, 0.2, 16, false), "gold");
  turned(spout, [[0.135, -0.48], [0.135, -0.63], [0.22, -0.63], [0.23, -0.58],
    [0.23, -0.45], [0.2, -0.43]], "brass", 1.04);
  group.add(spout);
  rod(group, 0.24, 0.25, "gold", -0.1, 0.37, 0, 6);
  rod(group, 0.105, 0.29, "steel", -0.1, 0.52, 0);
  handle(group, 0.22, 1.1, -0.1, 0.68, "enamel");
  return group;
}

function nipple() {
  const group = new THREE.Group();
  sleeve(group, 0, 2.39, 0.397, 0.28, "brass");
  sleeve(group, 0, 0.58, 0.63, 0.388, "gold", 6);
  for (const end of [-1, 1]) {
    thread(group, end * 0.79, 0.7, 0.41, 7, "gold");
    rim(group, 0.29, 0.03, "gold", end * 1.195, 0, 0);
  }
  return group;
}

const builders = { assembly: wheelValve, ball: ballValve, check: checkValve, cock: bibCock, nipple };

export function buildModel(type) {
  const meshGroup = builders[type]();
  const bounds = new THREE.Box3().setFromObject(meshGroup);
  const center = bounds.getCenter(new THREE.Vector3());
  const envelope = bounds.getSize(new THREE.Vector3());
  meshGroup.position.sub(center);
  const model = new THREE.Group();
  model.scale.setScalar(3.4 / Math.max(envelope.x, envelope.y, envelope.z));
  model.add(meshGroup);
  return model;
}
