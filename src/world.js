// 3D world building for Cozy Cookery 3D — kitchen, characters, food, particles.
import * as THREE from 'three';
import { createFoodMorsel } from './food-morsel.js';

/* ---------------- helpers ---------------- */

const M = (color, rough = 0.85, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function canvasTex(size, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  return t;
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* ---------------- procedural textures ---------------- */

function woodFloorTexture() {
  return canvasTex(512, (g, s) => {
    g.fillStyle = '#b98a5e';
    g.fillRect(0, 0, s, s);
    const rows = 6;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const tone = 0.88 + Math.random() * 0.24;
      g.fillStyle = `rgb(${(185 * tone) | 0},${(138 * tone) | 0},${(94 * tone) | 0})`;
      g.fillRect(0, r * rh, s, rh);
      g.strokeStyle = 'rgba(120,80,45,0.22)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        const y = r * rh + Math.random() * rh;
        g.moveTo(0, y);
        g.bezierCurveTo(s * 0.3, y + 3, s * 0.6, y - 3, s, y + 2);
        g.stroke();
      }
      g.fillStyle = 'rgba(90,60,35,0.55)';
      g.fillRect(0, r * rh, s, 2);
      const seam = (r * 197 + 60) % s;
      g.fillRect(seam, r * rh, 2, rh);
    }
  }, { repeat: [3, 2] });
}

function checkerTexture(c1 = '#fff6ea', c2 = '#e8836b') {
  return canvasTex(128, (g, s) => {
    const n = 4;
    const cell = s / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? c1 : c2;
        g.fillRect(i * cell, j * cell, cell, cell);
      }
    }
  }, { repeat: [2, 2] });
}

function softTexture() {
  return canvasTex(64, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
}

function heartTexture() {
  return canvasTex(64, (g, s) => {
    g.fillStyle = '#ff6b81';
    g.beginPath();
    const x = s / 2;
    const y = s * 0.62;
    g.moveTo(x, y);
    g.bezierCurveTo(x - s * 0.5, y - s * 0.35, x - s * 0.28, y - s * 0.62, x, y - s * 0.28);
    g.bezierCurveTo(x + s * 0.28, y - s * 0.62, x + s * 0.5, y - s * 0.35, x, y);
    g.fill();
  });
}

function sparkleTexture() {
  return canvasTex(64, (g, s) => {
    g.fillStyle = '#ffd93d';
    const c = s / 2;
    g.beginPath();
    g.moveTo(c, 2);
    g.quadraticCurveTo(c + 5, c - 5, s - 2, c);
    g.quadraticCurveTo(c + 5, c + 5, c, s - 2);
    g.quadraticCurveTo(c - 5, c + 5, 2, c);
    g.quadraticCurveTo(c - 5, c - 5, c, 2);
    g.fill();
  });
}

export function bubbleTexture(emoji, mood = 'happy') {
  return canvasTex(256, (g, s) => {
    g.fillStyle = mood === 'angry' ? '#ffe0dc' : '#ffffff';
    roundRectPath(g, 10, 10, s - 20, s - 66, 40);
    g.fill();
    g.beginPath();
    g.moveTo(s / 2 - 22, s - 60);
    g.lineTo(s / 2 + 22, s - 60);
    g.lineTo(s / 2, s - 14);
    g.closePath();
    g.fill();
    g.font = '118px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(emoji, s / 2, (s - 56) / 2 + 8);
  });
}

function skyTexture() {
  return canvasTex(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#ffe9b8');
    gr.addColorStop(0.6, '#ffd9a0');
    gr.addColorStop(1, '#ffb98a');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(s * 0.35, s * 0.3, 34, 12, 0, 0, Math.PI * 2);
    g.ellipse(s * 0.65, s * 0.55, 42, 14, 0, 0, Math.PI * 2);
    g.fill();
  });
}

function menuTexture() {
  return canvasTex(256, (g, s) => {
    g.fillStyle = '#3d4a3a';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#f5eeda';
    g.textAlign = 'center';
    g.font = 'bold 34px Georgia, serif';
    g.fillText('~ MENU ~', s / 2, 52);
    g.font = '22px Georgia, serif';
    g.fillText('Garden Salad', s / 2, 104);
    g.fillText('Toast & Egg', s / 2, 140);
    g.fillText('Burger', s / 2, 176);
    g.fillText('Omelette', s / 2, 212);
    g.fillStyle = '#e8836b';
    g.fillRect(s / 2 - 60, 66, 120, 3);
  });
}

function openSignTexture() {
  return canvasTex(128, (g, s) => {
    g.fillStyle = '#fff8ec';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#e85d3d';
    g.font = 'bold 44px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('OPEN', s / 2, s / 2);
  });
}

/* ---------------- layout constants ---------------- */

export const STATION_X = { fridge: -6.2, board: -3.8, bowl: -1.9, pot: -0.1, skillet: 1.5, plate: 3.4, trash: 6.2 };
export const COUNTER_TOP = 1.14;
const CHEF_Z = -3.2;

/* ---------------- kitchen ---------------- */

export function buildKitchen(scene) {
  const tapTargets = [];

  // floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 13),
    new THREE.MeshStandardMaterial({ map: woodFloorTexture(), roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // rug
  const rug = mesh(new THREE.CircleGeometry(2.7, 36), M(0xe8836b, 1), 0, 0.012, 1.8);
  rug.rotation.x = -Math.PI / 2;
  rug.castShadow = false;
  scene.add(rug);
  const rugIn = mesh(new THREE.CircleGeometry(2.1, 36), M(0xf5e0c8, 1), 0, 0.016, 1.8);
  rugIn.rotation.x = -Math.PI / 2;
  rugIn.castShadow = false;
  scene.add(rugIn);

  // walls
  const wallMat = M(0xf3e5cf, 0.95);
  const backWall = mesh(new THREE.PlaneGeometry(18, 5.5), wallMat, 0, 2.75, -6.5);
  backWall.castShadow = false;
  scene.add(backWall);
  const wainscot = mesh(new THREE.BoxGeometry(18, 1.4, 0.08), M(0xa8c3a0, 0.9), 0, 0.7, -6.46);
  wainscot.castShadow = false;
  scene.add(wainscot);
  const leftWall = mesh(new THREE.PlaneGeometry(13, 5.5), wallMat, -9, 2.75, 0);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.castShadow = false;
  scene.add(leftWall);
  const rightWall = mesh(new THREE.PlaneGeometry(13, 5.5), wallMat, 9, 2.75, 0);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.castShadow = false;
  scene.add(rightWall);

  // window with warm sky
  const winFrame = mesh(new THREE.BoxGeometry(2.5, 1.9, 0.1), M(0xffffff, 0.6), -5.5, 3.1, -6.44);
  scene.add(winFrame);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ map: skyTexture() }));
  sky.position.set(-5.5, 3.1, -6.38);
  scene.add(sky);
  scene.add(mesh(new THREE.BoxGeometry(0.06, 1.6, 0.04), M(0xffffff, 0.6), -5.5, 3.1, -6.36));
  scene.add(mesh(new THREE.BoxGeometry(2.2, 0.06, 0.04), M(0xffffff, 0.6), -5.5, 3.1, -6.36));

  // menu board
  scene.add(mesh(new THREE.BoxGeometry(2.3, 1.5, 0.08), M(0x6b4a2f, 0.8), 3.2, 3.2, -6.44));
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.3), new THREE.MeshBasicMaterial({ map: menuTexture() }));
  menu.position.set(3.2, 3.2, -6.39);
  scene.add(menu);

  // shelf with jars
  scene.add(mesh(new THREE.BoxGeometry(3.4, 0.08, 0.5), M(0x8a6a4a, 0.8), 5.9, 2.55, -6.25));
  const jarCols = [0xe1d3b5, 0xd5c5a5, 0xc8d4b3, 0xe5d7bd];
  jarCols.forEach((c, i) => {
    const h = 0.32 + (i % 3) * 0.09;
    scene.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, h, 12), M(c, 0.5), 4.7 + i * 0.55, 2.59 + h / 2, -6.25));
    scene.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12), M(0xb9a988, 0.6), 4.7 + i * 0.55, 2.59 + h + 0.02, -6.25));
  });

  // string lights along the back wall
  const bulbCols = [0xffd93d, 0xff8fab, 0x7bdff2, 0xb2f7a8];
  for (let i = 0; i <= 24; i++) {
    const x = -8 + i * (16 / 24);
    const y = 4.7 - 0.35 * Math.cos((x / 8) * Math.PI * 0.5) - 0.12 * Math.sin(x * 1.4);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: bulbCols[i % 4] }));
    b.position.set(x, y, -6.42);
    scene.add(b);
  }

  // pendant lamps over the counter
  [-3.6, 0, 3.6].forEach(x => {
    scene.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.7, 6), M(0x3a3a3a, 0.6), x, 4.65, -4.6));
    const shade = mesh(new THREE.ConeGeometry(0.42, 0.38, 20, 1, true), M(0xe8836b, 0.7), x, 3.78, -4.6);
    shade.material.side = THREE.DoubleSide;
    scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }));
    bulb.position.set(x, 3.66, -4.6);
    scene.add(bulb);
  });
  const lampLight = new THREE.PointLight(0xffd9a0, 16, 11, 1.6);
  lampLight.position.set(0, 3.5, -3.6);
  scene.add(lampLight);

  // wall clock
  const clockFace = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 24), M(0xffffff, 0.5), 0, 4.3, -6.44);
  clockFace.rotation.x = Math.PI / 2;
  scene.add(clockFace);
  const hand1 = mesh(new THREE.BoxGeometry(0.03, 0.22, 0.02), M(0x3a3a3a, 0.5), 0, 4.36, -6.4);
  hand1.rotation.z = -0.7;
  scene.add(hand1);
  const hand2 = mesh(new THREE.BoxGeometry(0.03, 0.3, 0.02), M(0x3a3a3a, 0.5), 0.06, 4.3, -6.4);
  hand2.rotation.z = Math.PI / 2.4;
  scene.add(hand2);

  // counter
  const counter = new THREE.Group();
  counter.add(mesh(new THREE.BoxGeometry(14, 1.04, 1.3), M(0x7d9b76, 0.85), 0, 0.52, 0));
  counter.add(mesh(new THREE.BoxGeometry(14.4, 0.1, 1.5), M(0xc99b6a, 0.7), 0, 1.09, 0));
  for (let i = 0; i < 6; i++) {
    const x = -5.8 + i * 2.32;
    counter.add(mesh(new THREE.BoxGeometry(1.9, 0.78, 0.04), M(0x6d8a66, 0.85), x, 0.52, 0.67));
    counter.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), M(0xf5eeda, 0.5), x, 0.82, 0.7));
  }
  counter.position.set(0, 0, -4.6);
  scene.add(counter);

  // fridge
  const fridge = new THREE.Group();
  fridge.add(mesh(new THREE.BoxGeometry(1.3, 2.5, 1.0), M(0xa8d8d0, 0.45), 0, 1.25, 0));
  fridge.add(mesh(new THREE.BoxGeometry(1.32, 0.04, 1.02), M(0x8fc4bc, 0.45), 0, 1.75, 0));
  fridge.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8), M(0xe8e8e8, 0.35), 0.5, 1.35, 0.53));
  const magnetCols = [0xff6b6b, 0xffd93d, 0x7bdff2, 0xb2f7a8, 0xff8fab];
  magnetCols.forEach((c, i) => {
    fridge.add(mesh(new THREE.BoxGeometry(0.09, 0.09, 0.02), M(c, 0.5), -0.4 + (i % 3) * 0.22, 1.5 + Math.floor(i / 3) * 0.2, 0.51));
  });
  fridge.position.set(STATION_X.fridge, 0, -4.6);
  fridge.userData.tap = { type: 'fridge' };
  scene.add(fridge);
  tapTargets.push(fridge);

  // cutting board + knife
  const boardGroup = new THREE.Group();
  boardGroup.add(mesh(new THREE.BoxGeometry(1.15, 0.07, 0.85), M(0xe0c090, 0.7), 0, 0.035, 0));
  boardGroup.add(mesh(new THREE.BoxGeometry(0.07, 0.05, 0.3), M(0x8a5a3b, 0.7), 0.42, 0.03, 0.2));
  boardGroup.add(mesh(new THREE.BoxGeometry(0.02, 0.02, 0.34), M(0xd9dde2, 0.35), 0.42, 0.03, -0.12));
  boardGroup.position.set(STATION_X.board, COUNTER_TOP, -4.6);
  boardGroup.userData.tap = { type: 'board' };
  scene.add(boardGroup);
  tapTargets.push(boardGroup);

  // prep bowl + wooden spoon
  const bowlGroup = new THREE.Group();
  bowlGroup.add(mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.28, 22), M(0xfff5e4, 0.4), 0, 0.14, 0));
  const spoon = mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.55, 8), M(0xb87d4b, 0.7), 0.12, 0.28, 0);
  spoon.rotation.z = -0.5;
  bowlGroup.add(spoon);
  bowlGroup.position.set(STATION_X.bowl, COUNTER_TOP, -4.6);
  bowlGroup.userData.tap = { type: 'bowl' };
  scene.add(bowlGroup);
  tapTargets.push(bowlGroup);

  // simmering pot
  const potGroup = new THREE.Group();
  potGroup.add(mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.36, 22), M(0xc96a32, 0.45), 0, 0.18, 0));
  potGroup.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 20), M(0xe6b86a, 0.3), 0, 0.32, 0));
  potGroup.position.set(STATION_X.pot, COUNTER_TOP, -4.6);
  potGroup.userData.tap = { type: 'pot' };
  scene.add(potGroup);
  tapTargets.push(potGroup);

  // stove with two burners + pans
  const stoveGroup = new THREE.Group();
  stoveGroup.add(mesh(new THREE.BoxGeometry(1.7, 0.1, 1.05), M(0x3c3c44, 0.5), 0, 0.05, 0));
  const burnerLocalX = [-0.55, 0.55];
  const flameDiscs = [];
  burnerLocalX.forEach((lx, i) => {
    stoveGroup.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20), M(0x2c2c30, 0.6), lx, 0.11, 0));
    const flame = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshBasicMaterial({ color: 0xff8c42 }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(lx, 0.125, 0);
    flame.visible = false;
    stoveGroup.add(flame);
    flameDiscs.push(flame);
    // pan
    const pan = new THREE.Group();
    pan.add(mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.07, 20), M(0x55565e, 0.4), 0, 0.035, 0));
    pan.add(mesh(new THREE.BoxGeometry(0.07, 0.03, 0.3), M(0x3c3c44, 0.5), 0, 0.05, 0.38));
    pan.position.set(lx, 0.12, 0);
    stoveGroup.add(pan);
    stoveGroup.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), M(0xd9d9d9, 0.4), lx, 0.05, 0.58));
  });
  stoveGroup.position.set(STATION_X.stove, COUNTER_TOP, -4.6);
  stoveGroup.userData.tap = { type: 'stove' };
  scene.add(stoveGroup);
  tapTargets.push(stoveGroup);

  const stoveLight = new THREE.PointLight(0xff8c42, 0, 5, 1.5);
  stoveLight.position.set(STATION_X.stove, COUNTER_TOP + 0.6, -4.6);
  scene.add(stoveLight);

  // plate station with heat lamp
  const plateGroup = new THREE.Group();
  plateGroup.add(plateMesh());
  const plateStack = new THREE.Group();
  plateGroup.add(plateStack);
  plateGroup.position.set(STATION_X.plate, COUNTER_TOP, -4.6);
  plateGroup.userData.tap = { type: 'plate' };
  scene.add(plateGroup);
  tapTargets.push(plateGroup);

  const lampStand = new THREE.Group();
  lampStand.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), M(0x8a8a8a, 0.4), -0.45, 0.55, -0.35));
  lampStand.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), M(0x8a8a8a, 0.4), 0.45, 0.55, -0.35));
  lampStand.add(mesh(new THREE.BoxGeometry(1.0, 0.06, 0.06), M(0x8a8a8a, 0.4), 0, 1.12, -0.35));
  const heatShade = mesh(new THREE.ConeGeometry(0.3, 0.25, 16, 1, true), M(0xc94f30, 0.6), 0, 1.05, 0);
  heatShade.material.side = THREE.DoubleSide;
  lampStand.add(heatShade);
  const heatBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5a3c }));
  heatBulb.position.set(0, 0.95, 0);
  lampStand.add(heatBulb);
  lampStand.position.set(STATION_X.plate, COUNTER_TOP, -4.6);
  scene.add(lampStand);

  // trash bin
  const trashGroup = new THREE.Group();
  trashGroup.add(mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.55, 16), M(0x8a8f98, 0.45), 0, 0.28, 0));
  const trashRim = mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 20), M(0x6d727b, 0.45), 0, 0.56, 0);
  trashRim.rotation.x = Math.PI / 2;
  trashGroup.add(trashRim);
  trashGroup.position.set(STATION_X.trash, 0, -4.2);
  trashGroup.userData.tap = { type: 'trash' };
  scene.add(trashGroup);
  tapTargets.push(trashGroup);

  // tables + chairs
  const tables = [];
  const tableDefs = [[-4.2, 1.6], [0, 2.0], [4.2, 1.6]];
  tableDefs.forEach(([tx, tz]) => {
    const t = new THREE.Group();
    const top = mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 0.07, 24),
      new THREE.MeshStandardMaterial({ map: checkerTexture(), roughness: 0.9 }),
      0, 0.78, 0
    );
    t.add(top);
    t.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 10), M(0x8a6a4a, 0.7), 0, 0.39, 0));
    t.add(mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.05, 16), M(0x8a6a4a, 0.7), 0, 0.03, 0));
    // chairs on both sides
    [-1.15, 1.15].forEach(cz => {
      const chair = new THREE.Group();
      chair.add(mesh(new THREE.BoxGeometry(0.52, 0.06, 0.5), M(0xa87c50, 0.8), 0, 0.45, 0));
      chair.add(mesh(new THREE.BoxGeometry(0.52, 0.55, 0.06), M(0xa87c50, 0.8), 0, 0.75, cz > 0 ? 0.24 : -0.24));
      [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]].forEach(([lx, lz]) => {
        chair.add(mesh(new THREE.BoxGeometry(0.05, 0.45, 0.05), M(0x8a6a4a, 0.8), lx, 0.22, lz));
      });
      chair.position.set(0, 0, cz);
      t.add(chair);
    });
    t.position.set(tx, 0, tz);
    t.userData.tap = { type: 'table', tableIndex: tables.length };
    scene.add(t);
    tapTargets.push(t);
    tables.push({
      pos: new THREE.Vector3(tx, 0, tz),
      chairPos: new THREE.Vector3(tx, 0, tz - 1.15),
      servePos: new THREE.Vector3(tx, 0, tz + 1.5),
      taken: false,
    });
  });

  // door on the right wall
  const door = new THREE.Group();
  door.add(mesh(new THREE.BoxGeometry(0.1, 2.6, 1.5), M(0x8a6a4a, 0.8), 0, 1.3, 0));
  door.add(mesh(new THREE.BoxGeometry(0.08, 2.4, 1.25), M(0xe8836b, 0.8), -0.03, 1.2, 0));
  const doorWin = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }));
  doorWin.rotation.y = -Math.PI / 2;
  doorWin.position.set(-0.08, 1.7, 0);
  door.add(doorWin);
  door.add(mesh(new THREE.SphereGeometry(0.05, 8, 8), M(0xd9d9d9, 0.35), -0.08, 1.1, 0.45));
  const openSign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.32), new THREE.MeshBasicMaterial({ map: openSignTexture() }));
  openSign.rotation.y = -Math.PI / 2;
  openSign.position.set(-0.09, 2.15, 0);
  door.add(openSign);
  door.position.set(8.95, 0, 1.5);
  scene.add(door);

  // potted plant in the corner
  const plant = new THREE.Group();
  plant.add(mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.45, 12), M(0xc94f30, 0.8), 0, 0.22, 0));
  plant.add(mesh(new THREE.SphereGeometry(0.42, 12, 10), M(0x6da34a, 0.9), 0, 0.85, 0));
  plant.add(mesh(new THREE.SphereGeometry(0.3, 12, 10), M(0x7cb342, 0.9), 0.25, 0.65, 0.1));
  plant.add(mesh(new THREE.SphereGeometry(0.28, 12, 10), M(0x5d8a3c, 0.9), -0.25, 0.68, -0.08));
  plant.position.set(-8.2, 0, -5.6);
  scene.add(plant);

  return {
    boardPos: new THREE.Vector3(STATION_X.board, COUNTER_TOP + 0.07, -4.6),
    burnerPos: [
      new THREE.Vector3(STATION_X.stove - 0.55, COUNTER_TOP + 0.19, -4.6),
      new THREE.Vector3(STATION_X.stove + 0.55, COUNTER_TOP + 0.19, -4.6),
    ],
    platePos: new THREE.Vector3(STATION_X.plate, COUNTER_TOP + 0.04, -4.6),
    plateGroup,
    plateStack,
    trashPos: new THREE.Vector3(STATION_X.trash, 0.6, -4.2),
    fridgePos: new THREE.Vector3(STATION_X.fridge, 1.2, -4.0),
    tables,
    doorPos: new THREE.Vector3(8.3, 0, 1.5),
    stoveLight,
    tapTargets,
    setFlame(i, on) { flameDiscs[i].visible = on; },
  };
}

function plateMesh() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.04, 24), M(0xffffff, 0.4), 0, 0.02, 0));
  const rim = mesh(new THREE.TorusGeometry(0.3, 0.028, 10, 28), M(0xffffff, 0.4), 0, 0.035, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  return g;
}

/* ---------------- chef ---------------- */

export function createChef() {
  const g = new THREE.Group();
  const skin = M(0xf2c9a0, 0.7);
  const shirt = M(0xffffff, 0.8);
  const apron = M(0xe8836b, 0.85);
  const pants = M(0x5a6b8a, 0.85);
  const hatM = M(0xffffff, 0.7);
  const hair = M(0x6b4a2f, 0.85);

  // legs + shoes
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10), pants, -0.13, 0.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10), pants, 0.13, 0.2, 0));
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), M(0x4a3a2a, 0.7), -0.13, 0.04, 0.04));
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), M(0x4a3a2a, 0.7), 0.13, 0.04, 0.04));

  // body + apron
  g.add(mesh(new THREE.CapsuleGeometry(0.3, 0.35, 6, 14), shirt, 0, 0.85, 0));
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.5, 0.06), apron, 0, 0.78, 0.26));

  // arms (pivot at shoulder)
  const makeArm = side => {
    const arm = new THREE.Group();
    arm.position.set(0.36 * side, 1.08, 0);
    arm.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10), shirt, 0, -0.21, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), skin, 0, -0.44, 0));
    g.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // knife in right hand (shown while chopping)
  const knife = new THREE.Group();
  knife.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), M(0x8a5a3b, 0.7), 0, 0, 0.1));
  knife.add(mesh(new THREE.BoxGeometry(0.015, 0.1, 0.3), M(0xd9dde2, 0.35), 0, -0.04, -0.18));
  knife.position.set(0, -0.46, 0.05);
  knife.rotation.x = Math.PI / 2;
  knife.visible = false;
  armR.add(knife);

  // head
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  head.add(mesh(new THREE.SphereGeometry(0.3, 20, 16), skin, 0, 0, 0));
  const hairCap = mesh(new THREE.SphereGeometry(0.305, 20, 16), hair, 0, 0.07, -0.03);
  hairCap.scale.set(1, 0.85, 1);
  head.add(hairCap);
  [-0.11, 0.11].forEach(x => {
    head.add(mesh(new THREE.SphereGeometry(0.035, 8, 8), M(0x2b2b2b, 0.4), x, 0.02, 0.27));
  });
  [-0.18, 0.18].forEach(x => {
    const b = mesh(new THREE.SphereGeometry(0.05, 8, 8), M(0xff9d9d, 0.8), x, -0.06, 0.24);
    b.scale.set(1, 0.6, 0.4);
    head.add(b);
  });
  const mouth = mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 16, Math.PI), M(0x8a4a3a, 0.6), 0, -0.06, 0.27);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  // chef hat
  const hat = new THREE.Group();
  hat.position.set(0, 0.24, 0);
  hat.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 14), hatM, 0, 0.02, 0));
  const hatTop = mesh(new THREE.SphereGeometry(0.24, 16, 12), hatM, 0, 0.16, 0);
  hatTop.scale.set(1, 0.75, 1);
  hat.add(hatTop);
  head.add(hat);
  g.add(head);

  // where held items attach
  const holdAnchor = new THREE.Object3D();
  holdAnchor.position.set(0, 1.0, 0.52);
  g.add(holdAnchor);

  return { group: g, armL, armR, head, holdAnchor, knife };
}

/* ---------------- customers ---------------- */

export const CUSTOMER_PALETTES = [
  { body: 0xffb3a7, belly: 0xffe0d6, acc: 'bow' },
  { body: 0xa7d7ff, belly: 0xd6ecff, acc: 'cap' },
  { body: 0xc5e8a7, belly: 0xe8f5d6, acc: 'flower' },
  { body: 0xffe08a, belly: 0xfff3c4, acc: 'cap' },
  { body: 0xd7b3ff, belly: 0xecd6ff, acc: 'bow' },
  { body: 0xffc7e3, belly: 0xffe3f2, acc: 'flower' },
];

export function createCustomer(palette) {
  const g = new THREE.Group();
  const bodyMat = M(palette.body, 0.8);
  const bellyMat = M(palette.belly, 0.8);

  const body = mesh(new THREE.SphereGeometry(0.42, 20, 16), bodyMat, 0, 0.55, 0);
  body.scale.set(1, 1.05, 0.95);
  g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.3, 16, 12), bellyMat, 0, 0.42, 0.18);
  belly.scale.set(1, 0.9, 0.7);
  g.add(belly);

  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.02);
  head.add(mesh(new THREE.SphereGeometry(0.33, 20, 16), bodyMat, 0, 0, 0));
  [-0.12, 0.12].forEach(x => {
    head.add(mesh(new THREE.SphereGeometry(0.04, 8, 8), M(0x2b2b2b, 0.4), x, 0.03, 0.29));
  });
  [-0.2, 0.2].forEach(x => {
    const b = mesh(new THREE.SphereGeometry(0.055, 8, 8), M(0xff9d9d, 0.8), x, -0.07, 0.26);
    b.scale.set(1, 0.6, 0.4);
    head.add(b);
  });
  const mouth = mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI), M(0x8a4a3a, 0.6), 0, -0.08, 0.29);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  // accessory
  if (palette.acc === 'bow') {
    const bow = new THREE.Group();
    const bm = M(0xff5a76, 0.7);
    const w1 = mesh(new THREE.ConeGeometry(0.09, 0.18, 8), bm, -0.1, 0, 0);
    w1.rotation.z = Math.PI / 2;
    const w2 = mesh(new THREE.ConeGeometry(0.09, 0.18, 8), bm, 0.1, 0, 0);
    w2.rotation.z = -Math.PI / 2;
    bow.add(w1, w2, mesh(new THREE.SphereGeometry(0.05, 8, 8), bm, 0, 0, 0));
    bow.position.set(0.16, 0.3, 0);
    head.add(bow);
  } else if (palette.acc === 'cap') {
    const cap = new THREE.Group();
    cap.add(mesh(new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x2ec4b6, 0.7), 0, 0.02, 0));
    cap.add(mesh(new THREE.BoxGeometry(0.3, 0.03, 0.2), M(0x2ec4b6, 0.7), 0, 0.05, 0.36));
    head.add(cap);
  } else if (palette.acc === 'flower') {
    const fl = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      fl.add(mesh(new THREE.SphereGeometry(0.05, 8, 8), M(0xff8fab, 0.7), Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0));
    }
    fl.add(mesh(new THREE.SphereGeometry(0.045, 8, 8), M(0xffd93d, 0.7), 0, 0, 0.02));
    fl.position.set(-0.18, 0.28, 0.12);
    head.add(fl);
  }
  g.add(head);

  // little arms
  [-1, 1].forEach(side => {
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), bodyMat, 0.4 * side, 0.6, 0.1);
    arm.rotation.z = 0.5 * side;
    g.add(arm);
  });

  // order bubble sprite
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('❓'), transparent: true, depthWrite: false }));
  bubble.scale.set(0.95, 0.95, 1);
  bubble.position.set(0, 2.0, 0);
  g.add(bubble);

  const setBubble = (emoji, mood = 'happy') => {
    const old = bubble.material.map;
    bubble.material.map = bubbleTexture(emoji, mood);
    bubble.material.needsUpdate = true;
    if (old) old.dispose();
  };

  return { group: g, bubble, setBubble, paletteCss: '#' + palette.body.toString(16).padStart(6, '0') };
}

/* ---------------- food ---------------- */

function foodMesh(id, state) {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = mesh(geo, mat, x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    g.add(m);
    return m;
  };
  const eff = state === 'burnt' ? 'raw' : state;

  if (id === 'carrot') {
    if (eff === 'chopped') {
      for (let i = 0; i < 3; i++) {
        add(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 14), M(0xe8913f), -0.1 + i * 0.1, 0.02, i % 2 ? 0.05 : -0.05, 0, i * 0.8, 0);
      }
    } else {
      add(new THREE.ConeGeometry(0.075, 0.38, 12), M(0xe07b39), 0.02, 0.08, 0, 0, 0, -Math.PI / 2);
      add(new THREE.ConeGeometry(0.045, 0.14, 8), M(0x6da34a), -0.2, 0.08, 0, 0, 0, Math.PI / 2);
    }
  } else if (id === 'tomato') {
    if (eff === 'chopped') {
      for (let i = 0; i < 3; i++) {
        add(new THREE.SphereGeometry(0.075, 12, 10), M(0xe04a3a), -0.09 + i * 0.09, 0.04, i % 2 ? 0.04 : -0.04, 0, 0, 0, 1, 0.55, 1);
      }
    } else {
      add(new THREE.SphereGeometry(0.11, 16, 12), M(0xe04a3a), 0, 0.11, 0);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 6), M(0x5d8a3c), 0, 0.22, 0);
    }
  } else if (id === 'lettuce') {
    if (eff === 'chopped') {
      for (let i = 0; i < 3; i++) {
        add(new THREE.SphereGeometry(0.08, 12, 10), M(0x8fce6a), -0.09 + i * 0.09, 0.035, i % 2 ? -0.04 : 0.04, 0, i, 0, 1, 0.5, 1);
      }
    } else {
      add(new THREE.SphereGeometry(0.14, 14, 10), M(0x7cb342), 0, 0.07, 0, 0, 0, 0, 1, 0.5, 1);
    }
  } else if (id === 'bread') {
    const toasted = eff === 'cooked';
    add(new THREE.BoxGeometry(0.3, 0.05, 0.22), M(toasted ? 0xc98d4e : 0xe8c07a), 0, 0.03, 0);
    if (toasted) {
      for (let i = -1; i <= 1; i++) {
        add(new THREE.BoxGeometry(0.26, 0.012, 0.03), M(0x8a5a2e), 0, 0.058, i * 0.06);
      }
    }
  } else if (id === 'egg') {
    const fried = eff === 'cooked';
    add(new THREE.SphereGeometry(fried ? 0.17 : 0.12, 16, 12), M(0xfff6e8, 0.6), 0, 0.03, 0, 0, 0, 0, 1, 0.32, 1);
    add(new THREE.SphereGeometry(0.055, 12, 10), M(0xffb52e, 0.5), 0, 0.075, 0);
  } else if (id === 'patty') {
    const grilled = eff === 'cooked';
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 18), M(grilled ? 0x6e4429 : 0x9a6a45), 0, 0.03, 0);
    if (grilled) {
      add(new THREE.BoxGeometry(0.24, 0.012, 0.035), M(0x4a2e1a), 0, 0.058, 0, 0, 0.6, 0);
      add(new THREE.BoxGeometry(0.24, 0.012, 0.035), M(0x4a2e1a), 0, 0.058, 0, 0, -0.6, 0);
    }
  } else if (id === 'cheese') {
    add(new THREE.BoxGeometry(0.22, 0.025, 0.22), M(0xf2b84b, 0.6), 0, 0.015, 0, 0, 0.6, 0);
  }

  // Ingredients without a bespoke model still show their real shape.
  if (g.children.length === 0) {
    const morsel = createFoodMorsel(id, 0.68);
    morsel.position.y = 0.16;
    g.add(morsel);
  }

  if (state === 'burnt') {
    g.traverse(o => { if (o.isMesh) o.material = M(0x2a2320, 0.95); });
  }
  return g;
}

export function createFood(id) {
  const holder = new THREE.Group();
  const build = state => {
    while (holder.children.length) holder.remove(holder.children[0]);
    holder.add(foodMesh(id, state));
  };
  build('raw');
  holder.setState = build;
  return holder;
}

// Build a plated version of the ingredients actually used, including recipes
// that have no bespoke model. Each component can be animated independently.
export function createDish(recipeId, ingredients = [], methods = []) {
  const g = new THREE.Group();
  g.add(plateMesh());
  const pieces = [];
  const liquid = ingredients.includes('broth');
  if (liquid) {
    const soup = mesh(new THREE.SphereGeometry(.25, 24, 12), M(0xe0aa62, .45), 0, .055, 0);
    soup.scale.set(1, .13, 1);
    g.add(soup);
    pieces.push(soup);
  }
  const solids = ingredients.filter((id) => id !== 'broth');
  // Repeat ingredients for a generous-looking plate while respecting its rim.
  const count = Math.min(12, solids.length * 2);
  for (let i = 0; i < count; i++) {
    const id = solids[i % solids.length];
    const piece = createFoodMorsel(id, count <= 4 ? .22 : .17);
    const angle = i * 2.399;
    const radius = i === 0 ? 0 : .10 + (i % 3) * .055;
    piece.position.set(Math.cos(angle) * radius, .09 + (i % 2) * .025, Math.sin(angle) * radius);
    piece.rotation.y = angle;
    g.add(piece);
    pieces.push(piece);
  }
  // A broth-only dish still has a visible surface. Other dishes show their
  // real ingredients, including custom creations and every discovered recipe.
  g.userData.revealPieces = pieces.map((object) => ({
    object, y: object.position.y, scale: object.scale.clone(), rotation: object.rotation.z,
  }));
  g.userData.hot = methods.includes('cook') || methods.includes('boil');
  return g;
}

/* ---------------- particles ---------------- */

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.soft = softTexture();
    this.heart = heartTexture();
    this.spark = sparkleTexture();
  }

  spawn(tex, pos, o = {}) {
    const { count = 1, spread = 0.25, up = 1.0, life = 1.0, size = 0.3, color = 0xffffff, gravity = 0, grow = 1.6 } = o;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color, opacity: 0.9 });
      const s = new THREE.Sprite(mat);
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * 0.1, (Math.random() - 0.5) * spread));
      s.scale.setScalar(size * (0.7 + Math.random() * 0.6));
      this.scene.add(s);
      this.items.push({
        s,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, up * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * 0.4),
        age: 0,
        life: life * (0.8 + Math.random() * 0.4),
        size0: s.scale.x,
        grow,
        gravity,
      });
    }
  }

  steam(pos) { this.spawn(this.soft, pos, { count: 1, spread: 0.2, up: 0.9, life: 1.3, size: 0.32, color: 0xffffff, grow: 2.2 }); }
  sparkles(pos) { this.spawn(this.spark, pos, { count: 10, spread: 0.5, up: 0.7, life: 0.7, size: 0.16, color: 0xffd93d, gravity: -1.2, grow: 0.6 }); }
  hearts(pos) { this.spawn(this.heart, pos, { count: 4, spread: 0.4, up: 0.9, life: 1.5, size: 0.22, color: 0xff6b81, grow: 1.2 }); }
  burst(pos, color = 0xffd93d, count = 8) { this.spawn(this.spark, pos, { count, spread: 0.5, up: 0.8, life: 0.7, size: 0.16, color, gravity: -1.2, grow: 0.6 }); }
  poof(pos) { this.spawn(this.soft, pos, { count: 8, spread: 0.4, up: 0.5, life: 0.6, size: 0.3, color: 0x9a9a9a, grow: 2.0 }); }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.scene.remove(p.s);
        p.s.material.dispose();
        this.items.splice(i, 1);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.s.position.addScaledVector(p.vel, dt);
      const k = p.age / p.life;
      p.s.material.opacity = 0.9 * (1 - k);
      p.s.scale.setScalar(p.size0 * (1 + (p.grow - 1) * k));
    }
  }
}
