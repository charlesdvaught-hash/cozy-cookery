// Cozy Cookery 3D — a modern mobile-style cooking game built with Three.js.
import * as THREE from 'three';
import { buildKitchen, createChef, createCustomer, createFood, createDish, Particles, STATION_X, CUSTOMER_PALETTES } from './world.js';
import { INGREDIENTS, INGREDIENT_ORDER, RECIPES, findRecipe, dayConfig } from './recipes.js';
import { sfx, initAudio, setMuted, isMuted } from './audio.js';
import './style.css';

/* ---------------- renderer / scene / camera ---------------- */

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf6e3c8);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
const CAM_BASE = new THREE.Vector3(0, 8.6, 11.4);
const CAM_LOOK = new THREE.Vector3(0, 0.3, -1.2);
camera.position.copy(CAM_BASE);

scene.add(new THREE.HemisphereLight(0xfff1dc, 0x9a7a55, 0.95));
const sun = new THREE.DirectionalLight(0xffe2b0, 2.4);
sun.position.set(7, 11, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -11;
sun.shadow.camera.right = 11;
sun.shadow.camera.top = 11;
sun.shadow.camera.bottom = -11;
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 30;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);

function frameCamera() {
  const a = innerWidth / innerHeight;
  camera.fov = a >= 1 ? 42 : Math.min(68, 42 / Math.pow(a, 0.55));
  const back = a >= 1 ? 1 : 1 / Math.pow(a, 0.3);
  CAM_BASE.set(0, a >= 1 ? 8.6 : 9.4, 11.4 * back);
  camera.aspect = a;
  camera.updateProjectionMatrix();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  frameCamera();
}
addEventListener('resize', resize);
resize();

/* ---------------- world ---------------- */

const kitchen = buildKitchen(scene);
const chefRig = createChef();
scene.add(chefRig.group);
const particles = new Particles(scene);

/* ---------------- UI refs ---------------- */

const $ = id => document.getElementById(id);
const hudEl = $('hud');
const coinsEl = $('coins');
const dayEl = $('day');
const timerFill = $('timer-fill');
const timerText = $('timer-text');
const heartsEl = $('hearts');
const ticketsEl = $('tickets');
const comboEl = $('combo');
const comboX = $('combo-x');
const comboFill = $('combo-fill');
const hintEl = $('hint');
const ingBarEl = $('ingredient-bar');
const barsEl = $('bars');
const floatersEl = $('floaters');
const toastEl = $('toast');

/* ---------------- game state ---------------- */

let best = { day: 0, coins: 0 };
try { best = JSON.parse(localStorage.getItem('cozy3d_best') || '{"day":0,"coins":0}'); } catch (e) { /* ignore */ }

const G = {
  screen: 'start',
  paused: false,
  day: 1,
  coins: 0,
  dayCoins: 0,
  hearts: 3,
  timeLeft: 0,
  duration: 0,
  goal: 0,
  spawnInterval: 8,
  spawnTimer: 0,
  patience: 50,
  customers: [],
  plate: [],
  plateDish: null,
  board: null,
  burners: [null, null],
  combo: 0,
  comboTimer: 0,
};

const reservations = { board: false, burners: new Set(), plate: 0 };

/* ---------------- chef controller ---------------- */

const chef = {
  x: 0, z: -3.2, yaw: 0, targetYaw: 0,
  queue: [], current: null, actionT: 0,
  walking: false, hold: null,
  group: chefRig.group, armL: chefRig.armL, armR: chefRig.armR, knife: chefRig.knife,
};
chef.group.position.set(chef.x, 0, chef.z);

function enqueue(task) {
  if (chef.queue.length > 10) {
    toast('Too many things queued! 🫣');
    return false;
  }
  chef.queue.push(task);
  return true;
}

function chefUpdate(dt, tNow) {
  const c = chef;
  if (!c.current) {
    c.current = c.queue.shift() || null;
    if (c.current) c.actionT = 0;
  }
  const task = c.current;
  c.walking = false;
  let animating = false;

  if (task) {
    const tx = task.x;
    const tz = task.z ?? c.z;
    const dx = tx - c.x;
    const dz = tz - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.07) {
      const step = Math.min(dist, 4.4 * dt);
      c.x += (dx / dist) * step;
      c.z += (dz / dist) * step;
      c.walking = true;
      c.targetYaw = Math.atan2(dx, dz);
    } else {
      if (task.faceYaw !== undefined) c.targetYaw = task.faceYaw;
      c.actionT += dt;
      if (task.anim) { task.anim(c.actionT, c); animating = true; }
      if (c.actionT >= (task.dur ?? 0.3)) {
        const cb = task.onArrive;
        c.current = null;
        if (cb) cb();
      }
    }
  }

  // smooth turning
  let dy = c.targetYaw - c.yaw;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  c.yaw += dy * Math.min(1, dt * 10);
  c.group.rotation.y = c.yaw;

  // bob + arms
  const bob = c.walking ? Math.abs(Math.sin(tNow * 11)) * 0.07 : Math.sin(tNow * 2.2) * 0.02;
  c.group.position.set(c.x, bob, c.z);
  if (animating) {
    // task anim drives the arms
  } else if (c.walking) {
    const sw = Math.sin(tNow * 11) * 0.5;
    c.armL.rotation.x = sw;
    c.armR.rotation.x = -sw;
  } else if (c.hold) {
    c.armL.rotation.x = -1.15;
    c.armR.rotation.x = -1.15;
  } else {
    c.armL.rotation.x *= 0.9;
    c.armR.rotation.x *= 0.9;
  }
  c.knife.visible = !!(task && task.kind === 'chop' && !c.walking);
}

/* ---------------- fly-to tweens ---------------- */

const tweens = [];
function flyTo(obj, to, dur = 0.45, onDone) {
  scene.attach(obj);
  tweens.push({ obj, from: obj.position.clone(), to: to.clone(), t: 0, dur, onDone });
}
function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.obj.position.lerpVectors(tw.from, tw.to, k);
    tw.obj.position.y += Math.sin(k * Math.PI) * 0.45;
    if (k >= 1) {
      tweens.splice(i, 1);
      if (tw.onDone) tw.onDone();
    }
  }
}

/* ---------------- plate ---------------- */

function refreshPlate() {
  const stack = kitchen.plateStack;
  while (stack.children.length) stack.remove(stack.children[0]);
  if (G.plateDish) {
    stack.add(createDish(G.plateDish));
    return;
  }
  G.plate.forEach((id, i) => {
    const f = createFood(id);
    const def = INGREDIENTS[id];
    f.setState(def.prep === 'chop' ? 'chopped' : def.prep === 'cook' ? 'cooked' : 'raw');
    f.position.set((Math.random() - 0.5) * 0.08, 0.05 + i * 0.05, (Math.random() - 0.5) * 0.08);
    f.rotation.y = Math.random() * Math.PI;
    stack.add(f);
  });
}

function addToPlate(id) {
  G.plate.push(id);
  const r = findRecipe(G.plate);
  if (r) {
    G.plateDish = r.id;
    refreshPlate();
    particles.sparkles(kitchen.platePos.clone().add(new THREE.Vector3(0, 0.5, 0)));
    sfx.ding();
    toast(`${r.emoji} ${r.name} ready! Serve it! 🛎`);
  } else {
    refreshPlate();
    sfx.pop();
  }
}

/* ---------------- tasks ---------------- */

function freeBurnerIndex() {
  for (let i = 0; i < 2; i++) {
    if (!G.burners[i] && !reservations.burners.has(i)) return i;
  }
  return -1;
}

function potentialPlateCount() {
  return G.plate.length + reservations.plate + (G.board ? 1 : 0) + G.burners.filter(Boolean).length;
}

function taskFetch(id) {
  const def = INGREDIENTS[id];
  if (def.prep === 'chop' && (G.board || reservations.board)) { toast('Cutting board is busy! 🔪'); shakeBtn(id); return; }
  if (def.prep === 'cook' && freeBurnerIndex() < 0) { toast('Stove is full! 🔥'); shakeBtn(id); return; }
  if (def.prep === 'none' && potentialPlateCount() >= 4) { toast('Plate is full — clear it first! 🗑'); shakeBtn(id); return; }

  enqueue({
    kind: 'fetch', x: STATION_X.fridge, z: -3.2, faceYaw: Math.PI, dur: 0.35,
    anim: t => { chef.armR.rotation.x = -1.4 * Math.min(1, t * 3); },
    onArrive: () => {
      sfx.pop();
      const f = createFood(id);
      chef.hold = f;
      chefRig.holdAnchor.add(f);
      if (def.prep === 'chop') enqueue(taskPlaceBoard(id));
      else if (def.prep === 'cook') enqueue(taskPlaceBurner(id));
      else enqueue(taskPlacePlate(id));
    },
  });
}

function taskPlaceBoard(id) {
  reservations.board = true;
  return {
    kind: 'place', x: STATION_X.board, z: -3.2, faceYaw: Math.PI, dur: 0.25,
    onArrive: () => {
      reservations.board = false;
      const f = chef.hold;
      chef.hold = null;
      if (!f) return;
      G.board = { id, chops: 0, need: INGREDIENTS[id].chops, mesh: f };
      flyTo(f, kitchen.boardPos, 0.4, () => { /* stays on board */ });
      sfx.pop();
    },
  };
}

function taskPlaceBurner(id) {
  const idx = freeBurnerIndex();
  if (idx < 0) { // shouldn't happen, but be safe
    const f = chef.hold;
    chef.hold = null;
    if (f) { chefRig.holdAnchor.remove(f); }
    return { kind: 'noop', x: chef.x, z: chef.z, dur: 0.01 };
  }
  reservations.burners.add(idx);
  return {
    kind: 'place', x: STATION_X.stove, z: -3.2, faceYaw: Math.PI, dur: 0.25,
    onArrive: () => {
      reservations.burners.delete(idx);
      const f = chef.hold;
      chef.hold = null;
      if (!f) return;
      G.burners[idx] = { id, t: 0, cookTime: INGREDIENTS[id].cookTime, mesh: f, state: 'cooking' };
      kitchen.setFlame(idx, true);
      flyTo(f, kitchen.burnerPos[idx], 0.4);
      sfx.pop();
    },
  };
}

function taskPlacePlate(id) {
  reservations.plate++;
  return {
    kind: 'place', x: STATION_X.plate, z: -3.2, faceYaw: Math.PI, dur: 0.25,
    onArrive: () => {
      reservations.plate--;
      const f = chef.hold;
      chef.hold = null;
      if (!f) return;
      flyTo(f, kitchen.platePos.clone().add(new THREE.Vector3(0, 0.15, 0)), 0.4, () => {
        scene.remove(f);
        addToPlate(id);
      });
    },
  };
}

function taskChop() {
  enqueue({
    kind: 'chop', x: STATION_X.board, z: -3.2, faceYaw: Math.PI, dur: 0.3,
    anim: t => { chef.armR.rotation.x = -0.5 + Math.sin(t * 22) * 0.55; },
    onArrive: () => {
      if (!G.board) return;
      G.board.chops++;
      sfx.chop();
      particles.sparkles(kitchen.boardPos.clone().add(new THREE.Vector3(0, 0.2, 0)));
      if (G.board.chops >= G.board.need) {
        const { id, mesh: f } = G.board;
        G.board = null;
        flyTo(f, kitchen.platePos.clone().add(new THREE.Vector3(0, 0.15, 0)), 0.45, () => {
          scene.remove(f);
          addToPlate(id);
        });
      }
    },
  });
}

function zoneOf(b) {
  if (b.state === 'burnt') return 'burnt';
  const f = b.t / b.cookTime;
  if (f < 0.55) return 'early';
  if (f >= 0.66 && f <= 0.76) return 'perfect';
  if (f <= 0.85) return 'in';
  return 'late';
}

function taskCollectBurner(idx) {
  enqueue({
    kind: 'collect', x: STATION_X.stove, z: -3.2, faceYaw: Math.PI, dur: 0.3,
    onArrive: () => collectBurner(idx),
  });
}

function collectBurner(i) {
  const b = G.burners[i];
  if (!b) return;
  if (b.state === 'burnt') {
    particles.poof(kitchen.burnerPos[i].clone().add(new THREE.Vector3(0, 0.3, 0)));
    scene.remove(b.mesh);
    G.burners[i] = null;
    kitchen.setFlame(i, false);
    sfx.sad();
    toast('Tossed the burnt bits. 🗑');
    return;
  }
  const z = zoneOf(b);
  if (z === 'early') {
    toast('Still cooking… wait for the golden zone!');
    return;
  }
  const perfect = z === 'perfect';
  const { id, mesh: f } = b;
  G.burners[i] = null;
  kitchen.setFlame(i, false);
  if (perfect) {
    sfx.perfect();
    G.coins += 2;
    G.dayCoins += 2;
    floater('PERFECT! +$2', kitchen.burnerPos[i].clone().add(new THREE.Vector3(0, 0.8, 0)), 'gold');
    updateHUD();
  }
  flyTo(f, kitchen.platePos.clone().add(new THREE.Vector3(0, 0.15, 0)), 0.45, () => {
    scene.remove(f);
    addToPlate(id);
  });
}

function taskServe(cust) {
  enqueue({
    kind: 'serve', x: cust.table.servePos.x, z: cust.table.servePos.z, faceYaw: Math.PI, dur: 0.35,
    onArrive: () => {
      if (cust.state !== 'waiting') { toast('They already left… 😢'); return; }
      if (!G.plateDish || G.plateDish !== cust.order.id) { toast('That dish doesn\'t match their order!'); return; }
      const dish = kitchen.plateStack.children[0];
      if (dish) {
        chefRig.holdAnchor.add(dish);
        dish.position.set(0, 0, 0);
        dish.rotation.set(0, 0, 0);
        chef.hold = dish;
      }
      doServe(cust);
    },
  });
}

function taskClearPlate() {
  enqueue({
    kind: 'clear', x: STATION_X.trash, z: -3.6, faceYaw: Math.PI, dur: 0.3,
    onArrive: () => {
      if (!G.plate.length && !G.plateDish) return;
      particles.poof(kitchen.platePos.clone().add(new THREE.Vector3(0, 0.3, 0)));
      G.plate = [];
      G.plateDish = null;
      refreshPlate();
      sfx.pop();
      toast('Plate cleared! 🧽');
    },
  });
}

/* ---------------- customers ---------------- */

function spawnCustomer() {
  const table = kitchen.tables.find(t => !t.taken);
  if (!table) return;
  table.taken = true;
  const palette = CUSTOMER_PALETTES[Math.floor(Math.random() * CUSTOMER_PALETTES.length)];
  const rig = createCustomer(palette);
  rig.group.position.copy(kitchen.doorPos);
  scene.add(rig.group);
  const recipes = RECIPES.filter(r => r.day <= G.day);
  const order = recipes[Math.floor(Math.random() * recipes.length)];
  const patience = G.patience * (0.9 + Math.random() * 0.25);
  const cust = {
    rig, table, order,
    state: 'walking',
    patience,
    maxPatience: patience,
    eatT: 0,
    seed: Math.random() * 10,
    popT: 0,
    mood: 'happy',
    ui: null,
  };
  rig.setBubble(order.emoji, 'happy');
  rig.group.userData.tap = { type: 'customer', cust };
  G.customers.push(cust);
  addTicket(cust);
  sfx.pop();
}

function moveToward(g, target, speed, dt, tNow) {
  const dx = target.x - g.position.x;
  const dz = target.z - g.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.1) return true;
  const step = Math.min(dist, speed * dt);
  g.position.x += (dx / dist) * step;
  g.position.z += (dz / dist) * step;
  g.position.y = Math.abs(Math.sin(tNow * 10 + g.id)) * 0.05;
  g.rotation.y = Math.atan2(dx, dz);
  return false;
}

function customerUpdate(cust, dt, tNow) {
  const g = cust.rig.group;
  // bubble pop-in
  if (cust.popT < 1) {
    cust.popT = Math.min(1, cust.popT + dt * 3);
    const k = cust.popT;
    const ease = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
    cust.rig.bubble.scale.setScalar(0.95 * Math.max(0.01, ease));
  }
  if (cust.state === 'walking') {
    if (moveToward(g, cust.table.chairPos, 2.6, dt, tNow)) {
      cust.state = 'waiting';
      g.rotation.y = 0; // face the camera / table
    }
  } else if (cust.state === 'waiting') {
    cust.patience -= dt;
    const frac = Math.max(0, cust.patience / cust.maxPatience);
    if (cust.ui) {
      cust.ui.bar.style.width = (frac * 100) + '%';
      cust.ui.bar.style.background = frac > 0.5 ? '#7bc96f' : frac > 0.25 ? '#ffb84d' : '#ff6b6b';
      cust.ui.el.classList.toggle('ready', G.plateDish === cust.order.id);
    }
    if (frac < 0.3 && cust.mood !== 'angry') {
      cust.mood = 'angry';
      cust.rig.setBubble(cust.order.emoji, 'angry');
    }
    g.position.y = -0.12 + Math.sin(tNow * 3 + cust.seed) * 0.02;
    g.rotation.z = frac < 0.25 ? Math.sin(tNow * 30) * 0.03 : 0;
    if (cust.patience <= 0) leaveAngry(cust);
  } else if (cust.state === 'eating') {
    cust.eatT += dt;
    g.position.y = -0.12 + Math.abs(Math.sin(tNow * 6)) * 0.05;
    if (cust.eatT > 2.2) {
      cust.state = 'leaving';
      cust.rig.setBubble('😋', 'happy');
    }
  } else if (cust.state === 'leaving') {
    if (moveToward(g, kitchen.doorPos, 3.0, dt, tNow)) removeCustomer(cust);
  }
}

function leaveAngry(cust) {
  cust.state = 'leaving';
  cust.rig.setBubble('😡', 'angry');
  G.hearts--;
  G.combo = 0;
  G.comboTimer = 0;
  sfx.sad();
  floater('💔', cust.rig.group.position.clone().add(new THREE.Vector3(0, 2, 0)), 'bad');
  updateHearts();
  if (G.hearts <= 0) gameOver();
}

function removeCustomer(cust, instant = false) {
  scene.remove(cust.rig.group);
  cust.table.taken = false;
  if (cust.ui) cust.ui.el.remove();
  const i = G.customers.indexOf(cust);
  if (i >= 0) G.customers.splice(i, 1);
  if (!instant) sfx.pop();
}

function doServe(cust) {
  const recipe = RECIPES.find(r => r.id === G.plateDish);
  const frac = Math.max(0, cust.patience / cust.maxPatience);
  const tip = Math.round(recipe.price * 0.5 * frac);
  G.combo = G.comboTimer > 0 ? G.combo + 1 : 1;
  G.comboTimer = 10;
  const mult = 1 + Math.min(2, (G.combo - 1) * 0.25);
  const total = Math.round((recipe.price + tip) * mult);
  G.coins += total;
  G.dayCoins += total;

  G.plate = [];
  G.plateDish = null;
  refreshPlate();
  if (chef.hold) {
    chefRig.holdAnchor.remove(chef.hold);
    chef.hold = null;
  }

  cust.state = 'eating';
  cust.eatT = 0;
  cust.rig.setBubble('😋', 'happy');
  particles.hearts(cust.rig.group.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
  sfx.coin();
  setTimeout(() => sfx.happy(), 120);
  floater(`+$${total}`, cust.rig.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)), 'gold');
  if (G.combo >= 2) {
    floater(`COMBO x${mult.toFixed(2).replace(/\.?0+$/, '')}`, cust.rig.group.position.clone().add(new THREE.Vector3(0, 2.7, 0)), 'combo');
  }
  updateHUD();
}

/* ---------------- input ---------------- */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function findTap(obj) {
  let o = obj;
  while (o) {
    if (o.userData && o.userData.tap) return o.userData.tap;
    o = o.parent;
  }
  return null;
}

canvas.addEventListener('pointerdown', e => {
  initAudio();
  if (G.screen !== 'playing' || G.paused) return;
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const targets = [...kitchen.tapTargets, ...G.customers.map(c => c.rig.group)];
  const hits = raycaster.intersectObjects(targets, true);
  if (!hits.length) return;
  const tap = findTap(hits[0].object);
  if (!tap) return;
  handleTap(tap);
});

function handleTap(tap) {
  if (tap.type === 'board') {
    if (G.board) taskChop();
    else toast('Grab an ingredient first! 👇');
  } else if (tap.type === 'stove') {
    let idx = G.burners.findIndex(b => b && b.state !== 'burnt' && zoneOf(b) !== 'early');
    if (idx < 0) idx = G.burners.findIndex(b => b && b.state === 'burnt');
    if (idx < 0) {
      if (G.burners.some(Boolean)) toast('Still cooking… wait for the golden zone!');
      else toast('Stove is idle — grab an ingredient! 👇');
      return;
    }
    taskCollectBurner(idx);
  } else if (tap.type === 'plate') {
    if (G.plateDish) toast('Tap the customer to serve! 🛎');
    else if (G.plate.length) toast('Keep prepping — check the recipe!');
    else toast('Plate is empty — start cooking!');
  } else if (tap.type === 'trash') {
    if (G.plate.length || G.plateDish) taskClearPlate();
    else toast('Nothing to toss!');
  } else if (tap.type === 'fridge') {
    toast('Tap an ingredient below! 👇');
  } else if (tap.type === 'customer') {
    tryServe(tap.cust);
  } else if (tap.type === 'table') {
    const cust = G.customers.find(c => c.table === kitchen.tables[tap.tableIndex]);
    if (cust) tryServe(cust);
  }
}

function tryServe(cust) {
  if (cust.state !== 'waiting') return;
  if (!G.plateDish) { toast('Cook a dish first! 🍽'); return; }
  if (G.plateDish !== cust.order.id) { toast(`They want ${cust.order.emoji} ${cust.order.name}!`); return; }
  taskServe(cust);
}

/* ---------------- ingredient buttons ---------------- */

const ingBtns = {};
INGREDIENT_ORDER.forEach(id => {
  const def = INGREDIENTS[id];
  const btn = document.createElement('button');
  btn.className = 'ing-btn';
  btn.dataset.id = id;
  btn.innerHTML = `<span class="ing-emoji">${def.emoji}</span><span class="ing-name">${def.name}</span>`;
  btn.addEventListener('click', () => {
    initAudio();
    sfx.click();
    taskFetch(id);
  });
  ingBarEl.appendChild(btn);
  ingBtns[id] = btn;
});

function shakeBtn(id) {
  const b = ingBtns[id];
  if (!b) return;
  b.classList.remove('shake');
  void b.offsetWidth;
  b.classList.add('shake');
}

function updateIngButtons() {
  INGREDIENT_ORDER.forEach(id => {
    const def = INGREDIENTS[id];
    const disabled =
      (def.prep === 'chop' && (G.board || reservations.board)) ||
      (def.prep === 'cook' && freeBurnerIndex() < 0) ||
      (def.prep === 'none' && potentialPlateCount() >= 4);
    ingBtns[id].classList.toggle('disabled', disabled);
  });
}

/* ---------------- tickets ---------------- */

function addTicket(cust) {
  const el = document.createElement('div');
  el.className = 'ticket';
  el.innerHTML = `<div class="t-avatar" style="background:${cust.rig.paletteCss}">${cust.order.emoji}</div><div class="t-info"><div class="t-name">${cust.order.name}</div><div class="t-bar"><div class="t-fill"></div></div></div>`;
  el.addEventListener('click', () => {
    initAudio();
    sfx.click();
    tryServe(cust);
  });
  ticketsEl.appendChild(el);
  cust.ui = { el, bar: el.querySelector('.t-fill') };
}

/* ---------------- HUD / feedback ---------------- */

function updateHUD() {
  coinsEl.textContent = G.coins;
  dayEl.textContent = G.day;
}

function updateHearts() {
  heartsEl.textContent = '❤️'.repeat(Math.max(0, G.hearts)) + '🖤'.repeat(Math.max(0, 3 - G.hearts));
}

function updateTimerHUD() {
  const frac = Math.max(0, G.timeLeft / G.duration);
  timerFill.style.width = (frac * 100) + '%';
  timerFill.style.background = frac > 0.4 ? 'linear-gradient(90deg,#2ec4b6,#7bc96f)' : 'linear-gradient(90deg,#ff6b6b,#ffb84d)';
  const s = Math.ceil(G.timeLeft);
  timerText.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateComboHUD() {
  if (G.combo >= 2 && G.comboTimer > 0) {
    comboEl.classList.remove('hidden');
    comboX.textContent = 'x' + (1 + Math.min(2, (G.combo - 1) * 0.25)).toFixed(2).replace(/\.?0+$/, '');
    comboFill.style.width = (G.comboTimer / 10 * 100) + '%';
  } else {
    comboEl.classList.add('hidden');
  }
}

let lastHint = '';
function updateHint() {
  const waiting = G.customers.find(c => c.state === 'waiting');
  const inZone = G.burners.some(b => b && b.state !== 'burnt' && zoneOf(b) !== 'early');
  const burnt = G.burners.some(b => b && b.state === 'burnt');
  let h;
  if (G.plateDish && waiting) h = '🛎 Tap the customer to serve!';
  else if (inZone) h = '🔥 Tap the stove — perfect time!';
  else if (burnt) h = '😖 Burnt! Tap the stove to toss it.';
  else if (G.board) h = '🔪 Tap the cutting board to chop!';
  else if (G.burners.some(Boolean)) h = '👀 Watch the stove — grab it in the golden zone!';
  else if (waiting) h = '👇 Tap an ingredient to start cooking!';
  else h = '😊 Waiting for customers…';
  if (h !== lastHint) {
    hintEl.textContent = h;
    lastHint = h;
  }
}

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

function projectToScreen(v3) {
  const v = v3.clone().project(camera);
  if (v.z > 1) return null;
  return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
}

function floater(text, worldPos, cls = '') {
  const p = projectToScreen(worldPos);
  if (!p) return;
  const el = document.createElement('div');
  el.className = 'floater ' + cls;
  el.textContent = text;
  el.style.left = p.x + 'px';
  el.style.top = p.y + 'px';
  floatersEl.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

/* ---------------- station bars (projected HTML) ---------------- */

function makeBar(cls) {
  const el = document.createElement('div');
  el.className = 'station-bar ' + cls;
  el.innerHTML = '<div class="sb-zone"></div><div class="sb-perfect"></div><div class="sb-fill"></div><div class="sb-label"></div>';
  barsEl.appendChild(el);
  return { el, fill: el.querySelector('.sb-fill'), label: el.querySelector('.sb-label') };
}
const boardBar = makeBar('board-bar');
const burnerBars = [makeBar('burner-bar'), makeBar('burner-bar')];

function placeBar(bar, anchor, visible) {
  if (!visible) {
    bar.el.style.display = 'none';
    return;
  }
  const p = projectToScreen(anchor);
  if (!p) {
    bar.el.style.display = 'none';
    return;
  }
  bar.el.style.display = 'block';
  bar.el.style.transform = `translate(-50%,-100%) translate(${p.x}px,${p.y}px)`;
}

function updateBars() {
  // board
  if (G.board) {
    placeBar(boardBar, kitchen.boardPos.clone().add(new THREE.Vector3(0, 0.55, 0)), true);
    boardBar.fill.style.width = (G.board.chops / G.board.need * 100) + '%';
    boardBar.label.textContent = 'Chop!';
    boardBar.el.classList.remove('in-zone', 'perfect', 'burnt');
  } else {
    placeBar(boardBar, kitchen.boardPos, false);
  }
  // burners
  G.burners.forEach((b, i) => {
    const bar = burnerBars[i];
    if (!b) {
      placeBar(bar, kitchen.burnerPos[i], false);
      return;
    }
    placeBar(bar, kitchen.burnerPos[i].clone().add(new THREE.Vector3(0, 0.6, 0)), true);
    const frac = Math.min(1, b.t / b.cookTime);
    bar.fill.style.width = (frac * 100) + '%';
    const z = zoneOf(b);
    bar.el.classList.toggle('in-zone', z === 'in' || z === 'late');
    bar.el.classList.toggle('perfect', z === 'perfect');
    bar.el.classList.toggle('burnt', z === 'burnt');
    bar.label.textContent = z === 'burnt' ? 'Burnt!' : z === 'perfect' ? 'PERFECT!' : z === 'in' || z === 'late' ? 'Tap!' : 'Cooking…';
  });
}

/* ---------------- day flow ---------------- */

function clearEntities() {
  for (const c of [...G.customers]) removeCustomer(c, true);
  G.customers = [];
  G.plate = [];
  G.plateDish = null;
  refreshPlate();
  if (G.board) {
    scene.remove(G.board.mesh);
    G.board = null;
  }
  G.burners.forEach((b, i) => {
    if (b) scene.remove(b.mesh);
    G.burners[i] = null;
    kitchen.setFlame(i, false);
  });
  chef.queue = [];
  chef.current = null;
  if (chef.hold) {
    chefRig.holdAnchor.remove(chef.hold);
    chef.hold = null;
  }
  chef.x = 0;
  chef.z = -3.2;
  chef.targetYaw = 0;
  reservations.board = false;
  reservations.burners.clear();
  reservations.plate = 0;
  ticketsEl.innerHTML = '';
  sfx.stopSizzle();
}

function startDay(n) {
  G.day = n;
  const cfg = dayConfig(n);
  G.duration = cfg.duration;
  G.timeLeft = cfg.duration;
  G.goal = cfg.goal;
  G.spawnInterval = cfg.spawn;
  G.patience = cfg.patience;
  G.dayCoins = 0;
  G.hearts = 3;
  G.combo = 0;
  G.comboTimer = 0;
  G.spawnTimer = 1.2;
  clearEntities();
  updateHUD();
  updateHearts();
  updateTimerHUD();
  toast(`Day ${n} — earn $${cfg.goal} to pass! 🎯`);
}

function saveBest() {
  if (G.day > best.day || (G.day === best.day && G.coins > best.coins)) {
    best = { day: G.day, coins: G.coins };
    try { localStorage.setItem('cozy3d_best', JSON.stringify(best)); } catch (e) { /* ignore */ }
  }
}

function endDay() {
  G.screen = 'dayEnd';
  for (const c of G.customers) {
    if (c.state === 'waiting' || c.state === 'eating') c.state = 'leaving';
  }
  sfx.stopSizzle();
  saveBest();
  const earned = G.dayCoins;
  if (earned >= G.goal) {
    const stars = earned >= G.goal * 1.8 ? 3 : earned >= G.goal * 1.3 ? 2 : 1;
    $('day-title').textContent = `Day ${G.day} Complete!`;
    const starEls = $('stars').children;
    for (let i = 0; i < 3; i++) starEls[i].classList.toggle('off', i >= stars);
    $('day-earn').textContent = `You earned $${earned}`;
    $('day-goal').textContent = `Goal was $${G.goal} 🎉`;
    showOverlay('day-screen');
    sfx.happy();
  } else {
    $('fail-earn').textContent = `You earned $${earned} — the goal was $${G.goal}.`;
    showOverlay('fail-screen');
    sfx.sad();
  }
}

function gameOver() {
  if (G.screen === 'over') return;
  G.screen = 'over';
  saveBest();
  $('over-earn').textContent = `You earned $${G.coins} across ${G.day} day${G.day > 1 ? 's' : ''}!`;
  $('over-best').textContent = `Best: Day ${best.day} • $${best.coins}`;
  showOverlay('over-screen');
  sfx.sad();
}

function showOverlay(id) {
  ['start-screen', 'day-screen', 'fail-screen', 'over-screen', 'pause-screen'].forEach(s => {
    $(s).classList.toggle('hidden', s !== id);
  });
}

function hideOverlays() {
  ['start-screen', 'day-screen', 'fail-screen', 'over-screen', 'pause-screen'].forEach(s => $(s).classList.add('hidden'));
}

function showGameUI() {
  hudEl.classList.remove('hidden');
  hintEl.classList.remove('hidden');
  ingBarEl.classList.remove('hidden');
}

/* ---------------- overlay buttons ---------------- */

$('play-btn').addEventListener('click', () => {
  initAudio();
  sfx.click();
  hideOverlays();
  showGameUI();
  G.screen = 'playing';
  G.coins = 0;
  startDay(1);
});

$('next-btn').addEventListener('click', () => {
  initAudio();
  sfx.click();
  hideOverlays();
  G.screen = 'playing';
  startDay(G.day + 1);
});

$('retry-btn').addEventListener('click', () => {
  initAudio();
  sfx.click();
  hideOverlays();
  G.screen = 'playing';
  startDay(G.day);
});

$('again-btn').addEventListener('click', () => {
  initAudio();
  sfx.click();
  hideOverlays();
  G.screen = 'playing';
  G.coins = 0;
  startDay(1);
});

$('pause-btn').addEventListener('click', () => {
  if (G.screen !== 'playing') return;
  G.paused = true;
  showOverlay('pause-screen');
  sfx.click();
});

$('resume-btn').addEventListener('click', () => {
  G.paused = false;
  hideOverlays();
  sfx.click();
});

$('restart-btn').addEventListener('click', () => {
  G.paused = false;
  hideOverlays();
  G.coins -= G.dayCoins;
  startDay(G.day);
  sfx.click();
});

$('sound-btn').addEventListener('click', () => {
  initAudio();
  setMuted(!isMuted());
  $('sound-btn').textContent = isMuted() ? '🔇' : '🔊';
});

if (best.day > 0) {
  $('best-line').textContent = `Best: Day ${best.day} • $${best.coins}`;
}

/* ---------------- camera parallax ---------------- */

let pointerX = 0;
let pointerY = 0;
addEventListener('pointermove', e => {
  pointerX = (e.clientX / innerWidth) * 2 - 1;
  pointerY = (e.clientY / innerHeight) * 2 - 1;
});

function updateCamera(dt, tNow) {
  const tx = CAM_BASE.x + pointerX * 0.9;
  const ty = CAM_BASE.y - pointerY * 0.5 + Math.sin(tNow * 0.4) * 0.06;
  camera.position.x += (tx - camera.position.x) * Math.min(1, dt * 3);
  camera.position.y += (ty - camera.position.y) * Math.min(1, dt * 3);
  camera.position.z = CAM_BASE.z;
  camera.lookAt(CAM_LOOK);
}

/* ---------------- main loop ---------------- */

const clock = new THREE.Clock();
let tNow = 0;

renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  tNow += dt;

  if (G.screen === 'playing' && !G.paused) {
    G.timeLeft -= dt;
    if (G.timeLeft <= 0) {
      G.timeLeft = 0;
      endDay();
    }

    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) {
      spawnCustomer();
      G.spawnTimer = G.spawnInterval * (0.75 + Math.random() * 0.5);
    }

    // burners
    let anyCooking = false;
    G.burners.forEach((b, i) => {
      if (!b) return;
      b.t += dt;
      anyCooking = true;
      if (Math.random() < dt * 6) {
        particles.steam(kitchen.burnerPos[i].clone().add(new THREE.Vector3(0, 0.25, 0)));
      }
      if (b.t / b.cookTime > 1.15 && b.state !== 'burnt') {
        b.state = 'burnt';
        b.mesh.setState('burnt');
        sfx.sad();
        toast('🔥 Burnt! Tap the stove to toss it.');
      }
    });
    if (anyCooking) sfx.startSizzle(); else sfx.stopSizzle();
    kitchen.stoveLight.intensity = anyCooking ? 10 + Math.sin(tNow * 23) * 3 : 0;

    // combo decay
    if (G.comboTimer > 0) {
      G.comboTimer -= dt;
      if (G.comboTimer <= 0) G.combo = 0;
    }

    // customers
    for (let i = G.customers.length - 1; i >= 0; i--) {
      customerUpdate(G.customers[i], dt, tNow);
    }

    updateTimerHUD();
    updateComboHUD();
    updateHint();
    updateIngButtons();
  }

  if (!G.paused) {
    chefUpdate(dt, tNow);
    updateTweens(dt);
    particles.update(dt);
  }
  updateBars();
  updateCamera(dt, tNow);
  renderer.render(scene, camera);
});
