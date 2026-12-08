// Procedural, sliceable ingredients for the chopping board. Each profile describes
// the whole ingredient from left to right; pieces sample the same profile so the
// cut faces line up with the original food rather than becoming generic cylinders.
import * as THREE from 'three';

const profiles = {
  carrot: { length: 3.6, height: 0.44, width: 0.44, skin: 0xf57925, flesh: 0xffa747, shape: [[0, .06], [.18, .26], [.75, .9], [.94, 1], [1, .75]] },
  tomato: { length: 1.9, height: 0.73, width: 0.73, skin: 0xdc3c30, flesh: 0xef604a, shape: [[0, .08], [.08, .6], [.25, .91], [.5, 1], [.75, .91], [.92, .6], [1, .08]] },
  mushroom: { length: 2.25, height: 0.7, width: 0.7, skin: 0xb88965, flesh: 0xf1dfc8, shape: [[0, .04], [.08, .54], [.2, .91], [.35, 1], [.48, .91], [.5, .43], [.51, .31], [.88, .28], [.98, .25], [1, .04]] },
  potato: { length: 2.35, height: 0.63, width: 0.65, skin: 0xb68d5f, flesh: 0xf2d9a0, shape: [[0, .04], [.1, .61], [.3, .91], [.56, 1], [.8, .86], [.96, .45], [1, .04]] },
  onion: { length: 2, height: 0.7, width: 0.7, skin: 0xc89754, flesh: 0xf4e5ce, shape: [[0, .05], [.12, .52], [.32, .9], [.55, 1], [.76, .83], [.92, .42], [1, .04]] },
  herb: { length: 2.7, height: 0.22, width: 0.24, skin: 0x4d9137, flesh: 0x8bc65b, shape: [[0, .4], [.1, .8], [.5, 1], [.9, .8], [1, .4]] },
  cheese: { length: 2.2, height: 0.55, width: 0.65, skin: 0xeab833, flesh: 0xffdc60, square: true, shape: [[0, .85], [.05, 1], [.95, 1], [1, .85]] },
  tofu: { length: 2.15, height: 0.52, width: 0.62, skin: 0xeee6d3, flesh: 0xfff9e9, square: true, shape: [[0, .94], [.04, 1], [.96, 1], [1, .94]] },
  beef: { length: 2.5, height: 0.4, width: 0.72, skin: 0xa93f3a, flesh: 0xce6159, shape: [[0, .06], [.13, .65], [.35, .96], [.65, 1], [.9, .7], [1, .05]] },
  chicken: { length: 2.45, height: 0.42, width: 0.65, skin: 0xe5ae95, flesh: 0xf2c5ae, shape: [[0, .04], [.12, .5], [.35, .96], [.62, 1], [.86, .68], [1, .05]] },
  bread: { length: 2.5, height: 0.56, width: 0.62, skin: 0xb97838, flesh: 0xf1d5a2, square: true, shape: [[0, .45], [.12, .9], [.5, 1], [.88, .9], [1, .45]] },
  butter: { length: 2.1, height: 0.48, width: 0.56, skin: 0xf3d064, flesh: 0xffe78a, square: true, shape: [[0, .92], [.05, 1], [.95, 1], [1, .92]] },
  egg: { length: 1.8, height: 0.62, width: 0.62, skin: 0xf5efdd, flesh: 0xfff8e8, shape: [[0, .03], [.15, .65], [.4, 1], [.65, .9], [.9, .45], [1, .03]] },
  broth: { length: 2, height: 0.5, width: 0.55, skin: 0xdba75c, flesh: 0xf1ce87, shape: [[0, .05], [.15, .7], [.5, 1], [.85, .7], [1, .05]] },
};

export function chopFoodSize(id) {
  const p = profiles[id] || profiles.potato;
  return { length: p.length, height: p.height, width: p.width };
}

function radiusAt(p, t) {
  for (let i = 1; i < p.shape.length; i++) {
    const [x, r] = p.shape[i], [px, pr] = p.shape[i - 1];
    if (t <= x) return pr + (r - pr) * (t - px) / (x - px);
  }
  return p.shape[p.shape.length - 1][1];
}

function material(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.78, side: THREE.DoubleSide }); }
function addMesh(group, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

// Cross-section coordinates; squarish blocks stay blocks even after cutting.
function section(p, radius, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const squash = p.square ? 1 / Math.max(Math.abs(c), Math.abs(s)) : 1;
  return [p.height * radius * c * squash, p.width * radius * s * squash];
}

function addCutFace(group, p, id, t, x, side) {
  const r = radiusAt(p, t), segments = 48, rings = 10;
  const positions = [], colors = [], indices = [];
  const color = new THREE.Color();
  for (let j = 0; j <= rings; j++) {
    const f = j / rings;
    let shade = p.flesh;
    if (id === 'onion' && j > 0 && j % 2 === 0) shade = 0xd9c1a1;
    if (id === 'carrot' && j < 3) shade = 0xf38a32;
    if (id === 'tomato' && j > 7) shade = 0xd9362c;
    if (id === 'mushroom' && t < .5 && j > 7) shade = 0xb88965;
    color.setHex(shade);
    for (let k = 0; k <= segments; k++) {
      const [y, z] = section(p, r * f, k / segments * Math.PI * 2);
      positions.push(x, y, z); colors.push(color.r, color.g, color.b);
      if (j && k) {
        const a = j * (segments + 1) + k, b = a - segments - 1;
        indices.push(a, a - 1, b, a - 1, b - 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices); geo.computeVertexNormals();
  const face = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }));
  group.add(face);

  // Little seeds / holes are laid directly on the exposed cross section.
  const spots = id === 'tomato' ? 8 : id === 'cheese' ? 4 : id === 'potato' ? 3 : 0;
  for (let i = 0; i < spots; i++) {
    const a = i * Math.PI * 2 / spots + .2;
    const dist = id === 'tomato' ? .57 : .48;
    const [y, z] = section(p, r * dist, a);
    const dot = addMesh(group, new THREE.CircleGeometry(id === 'cheese' ? .095 : .045, 12), id === 'tomato' ? 0xffdf9a : id === 'cheese' ? 0xd9a62d : 0xd1b47d, x + side * .004, y, z);
    dot.rotation.y = Math.PI / 2;
    if (id === 'tomato') dot.scale.set(1, 1.8, 1);
  }
  if (id === 'mushroom' && t < .5) {
    // Pale radial gills inside the cap, revealed when it is cut.
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI * 2 / 12;
      const [y, z] = section(p, r * .55, angle);
      const gill = addMesh(group, new THREE.CircleGeometry(.027, 8), 0xc6a58b, x + side * .005, y, z);
      gill.rotation.y = Math.PI / 2;
    }
  }
  if (id === 'beef') {
    for (let i = 0; i < 3; i++) {
      const [y, z] = section(p, r * (.25 + i * .16), i * 2.1);
      const marbling = addMesh(group, new THREE.CircleGeometry(.045, 10), 0xf0b2a5, x + side * .005, y, z);
      marbling.rotation.y = Math.PI / 2;
      marbling.scale.y = 2.2;
    }
  }
  if (id === 'egg') {
    const yolk = addMesh(group, new THREE.CircleGeometry(r * .27, 32), 0xf5c541, x + side * .004, 0, 0);
    yolk.rotation.y = Math.PI / 2;
  }
}

function addLeaf(group, x, y, z, angle, color, scale = 1) {
  const leaf = addMesh(group, new THREE.SphereGeometry(1, 12, 8), color, x, y, z);
  leaf.scale.set(.28 * scale, .045 * scale, .13 * scale);
  leaf.rotation.y = angle;
  leaf.rotation.z = .2;
}

export function createChopPiece(id, a, b) {
  const p = profiles[id] || profiles.potato;
  const group = new THREE.Group();
  const middle = (a + b) / 2, steps = Math.max(4, Math.ceil((b - a) * 48)), sides = 32;
  const positions = [], colors = [], indices = [];
  const color = new THREE.Color();
  for (let i = 0; i <= steps; i++) {
    const t = a + (b - a) * i / steps;
    for (let j = 0; j <= sides; j++) {
      const [y, z] = section(p, radiusAt(p, t), j / sides * Math.PI * 2);
      positions.push((t - middle) * p.length, y, z);
      let skin = p.skin;
      if (id === 'mushroom' && t > .5) skin = 0xe8d6bc;
      color.setHex(skin);
      // Gentle variation makes skins feel organic without obscuring the silhouette.
      const variation = 0.96 + 0.04 * Math.sin(j * 2.3 + i * .7);
      colors.push(color.r * variation, color.g * variation, color.b * variation);
      if (i && j) {
        const v = i * (sides + 1) + j, prev = v - sides - 1;
        indices.push(v, prev, v - 1, v - 1, prev, prev - 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices); geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }));
  body.castShadow = true;
  group.add(body);
  addCutFace(group, p, id, a, (a - middle) * p.length, -1);
  addCutFace(group, p, id, b, (b - middle) * p.length, 1);

  // Stems and leaves belong to the segment containing their anchor point.
  const has = (t) => t >= a && (t < b || b === 1 && t === 1);
  const localX = (t) => (t - middle) * p.length;
  if (id === 'tomato' && has(.5)) {
    for (let i = 0; i < 5; i++) addLeaf(group, localX(.5), p.height * .98, 0, i * Math.PI * 2 / 5, 0x4e8c38, .65);
    const stem = addMesh(group, new THREE.CylinderGeometry(.055, .065, .17, 8), 0x518c38, localX(.5), p.height + .07, 0);
    stem.rotation.z = -.2;
  }
  if (id === 'onion' && has(.96)) {
    const stem = addMesh(group, new THREE.ConeGeometry(.1, .25, 8), 0xb5884d, localX(.96) + .09, .04, 0);
    stem.rotation.z = -Math.PI / 2;
  }
  if (id === 'carrot' && has(.95)) {
    for (let i = 0; i < 3; i++) addLeaf(group, localX(.95) + .14, p.height * .8 + i * .08, (i - 1) * .12, (i - 1) * .6, 0x5b9b37, .8);
  }
  if (id === 'herb') {
    for (let i = 0; i < 8; i++) {
      const t = .1 + i * .11;
      if (has(t)) {
        addLeaf(group, localX(t), .14 + (i % 2) * .07, (i % 2 ? 1 : -1) * .2, (i % 2 ? 1 : -1) * .8, i % 2 ? 0x69b94a : 0x438e39, 1.2);
      }
    }
  }
  return group;
}

export function disposeChopPiece(group) {
  group.traverse((child) => {
    child.geometry?.dispose();
    if (child.material) (Array.isArray(child.material) ? child.material : [child.material]).forEach((m) => m.dispose());
  });
}
