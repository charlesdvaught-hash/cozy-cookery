import * as THREE from 'three';
import { INGREDIENTS, RECIPES, FRIENDS, evaluateDish } from './recipes.js';
import { sfx } from './audio.js';
import {
  buildKitchen,
  createChef,
  createCustomer,
  createFood,
  createDish,
  Particles,
  STATION_X,
  COUNTER_TOP,
} from './world.js';

const STORAGE_KEY = 'cozy_cookery_discovered_v1';

const $ = (id) => document.getElementById(id);
const hud = $('hud');
const dishesEl = $('dishes-count');
const bookProgressEl = $('book-progress');
const prepTrayEl = $('prep-tray');
const friendBannerEl = $('friend-banner');
const friendAvatarEl = $('friend-avatar');
const friendNameEl = $('friend-name');
const friendWantEl = $('friend-want');
const hintEl = $('hint');
const ingBarEl = $('ing-bar');
const floatersEl = $('floaters');
const toastEl = $('toast');
const startScreen = $('start-screen');
const bookScreen = $('book-screen');
const recipeGridEl = $('recipe-grid');

/* ---------------- Three.js setup ---------------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf6e6d4);
scene.fog = new THREE.Fog(0xf6e6d4, 16, 30);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
const camTarget = new THREE.Vector3(0, 1.1, -1.6);

function updateCamera() {
  const aspect = window.innerWidth / window.innerHeight;
  const pullBack = aspect < 1 ? (1 - aspect) * 4.5 : 0;
  camera.position.set(0, 7.8 + pullBack * 0.6, 8.6 + pullBack * 1.1);
  camera.lookAt(camTarget);
}
updateCamera();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCamera();
});

// Lighting
scene.add(new THREE.AmbientLight(0xfff5e8, 0.85));
const sun = new THREE.DirectionalLight(0xfff0d6, 1.25);
sun.position.set(6, 11, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 26;
sun.shadow.camera.left = -9;
sun.shadow.camera.right = 9;
sun.shadow.camera.top = 7;
sun.shadow.camera.bottom = -7;
scene.add(sun);

const { tapTargets } = buildKitchen(scene);
const chef = createChef();
scene.add(chef.group);
const particles = new Particles(scene);

/* ---------------- Game State ---------------- */
let playing = false;
let dishesMade = 0;
let cookbook = {};
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) cookbook = saved;
} catch { /* ignore */ }

let currentFriend = null; // { def, want, mesh }

function inviteFriend() {
  if (currentFriend?.mesh) scene.remove(currentFriend.mesh);
  const def = FRIENDS[Math.floor(Math.random() * FRIENDS.length)];
  const want = def.wants[Math.floor(Math.random() * def.wants.length)];
  const mesh = createCustomer(def.palette);
  mesh.position.set(0, 0, 1.35);
  mesh.rotation.y = Math.PI;
  scene.add(mesh);
  currentFriend = { def, want, mesh };
  friendAvatarEl.textContent = def.emoji;
  friendNameEl.textContent = def.name;
  friendWantEl.textContent = `"${want.text}"`;
  friendBannerEl.classList.remove('hidden');
}

function saveCookbook() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cookbook));
  } catch { /* ignore */ }
}

const prep = {
  ingredients: [], // array of ingredient ids
  chopped: false,
  methods: [],     // 'chop' | 'stir' | 'boil' | 'cook'
  meshes: [],      // 3D food meshes on counter
};

let chefTargetX = 0;
let chefAnimTimer = 0;
let chefAnimType = 'idle';

function saveDiscovered() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...discovered]));
  } catch { /* ignore */ }
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function addFloater(text, color = '#4a3525') {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${45 + Math.random() * 10}%`;
  el.style.top = '42%';
  floatersEl.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function updateHUD() {
  dishesEl.textContent = String(dishesMade);
  const permanentCount = Object.values(cookbook).filter(e => e.count >= 2).length;
  bookProgressEl.textContent = `${permanentCount}/${RECIPES.length}`;

  if (prep.ingredients.length === 0) {
    prepTrayEl.classList.add('hidden');
    hintEl.textContent = 'Tap ingredients below to start cooking!';
  } else {
    prepTrayEl.classList.remove('hidden');
    prepTrayEl.innerHTML = '';
    for (const id of prep.ingredients) {
      const chip = document.createElement('span');
      chip.className = 'prep-chip';
      chip.textContent = `${INGREDIENTS[id].emoji} ${INGREDIENTS[id].name}`;
      prepTrayEl.appendChild(chip);
    }
    if (prep.methods.length === 0) {
      hintEl.textContent = 'Now chop, stir, boil, or cook your ingredients!';
    } else {
      hintEl.textContent = `Prepared (${prep.methods.join(' → ')}). Add more or Plate & Taste!`;
    }
  }
}

function clearPrep() {
  for (const m of prep.meshes) scene.remove(m);
  prep.ingredients = [];
  prep.chopped = false;
  prep.methods = [];
  prep.meshes = [];
  updateHUD();
}

function addIngredient(id) {
  if (!playing) return;
  if (prep.ingredients.length >= 6) {
    showToast('Counter is full! Plate & Taste or Clear.');
    return;
  }
  sfx.pop();
  prep.ingredients.push(id);
  chefTargetX = STATION_X.board + (Math.random() - 0.5) * 0.4;

  const food = createFood(id);
  const idx = prep.meshes.length;
  food.position.set(
    STATION_X.board + ((idx % 3) - 1) * 0.38,
    COUNTER_TOP + 0.14,
    -2.45 + Math.floor(idx / 3) * 0.32
  );
  scene.add(food);
  prep.meshes.push(food);

  particles.burst(food.position, INGREDIENTS[id].color, 6);
  updateHUD();
}

function doAction(act) {
  if (!playing) return;
  if (prep.ingredients.length === 0) {
    showToast('Pick some ingredients first!');
    return;
  }

  if (act === 'chop') {
    chefTargetX = STATION_X.board;
    chefAnimType = 'chop';
    chefAnimTimer = 0.5;
    sfx.chop();
    prep.chopped = true;
    if (!prep.methods.includes('chop')) prep.methods.push('chop');
    for (const m of prep.meshes) {
      m.scale.set(0.85, 0.55, 0.85);
      particles.burst(m.position, 0xfff0d6, 5);
    }
    addFloater('🔪 Chopped!');
  } else if (act === 'stir') {
    chefTargetX = STATION_X.bowl;
    chefAnimType = 'chop';
    chefAnimTimer = 0.5;
    sfx.pop();
    if (!prep.methods.includes('stir')) prep.methods.push('stir');
    particles.burst(new THREE.Vector3(STATION_X.bowl, COUNTER_TOP + 0.3, -2.4), 0xffe066, 8);
    addFloater('🥣 Stirred!');
  } else if (act === 'boil') {
    chefTargetX = STATION_X.pot;
    chefAnimType = 'chop';
    chefAnimTimer = 0.6;
    sfx.ding();
    if (!prep.methods.includes('boil')) prep.methods.push('boil');
    particles.burst(new THREE.Vector3(STATION_X.pot, COUNTER_TOP + 0.5, -2.5), 0xffffff, 12);
    addFloater('🍲 Simmering!');
  } else if (act === 'cook') {
    chefTargetX = STATION_X.skillet;
    chefAnimType = 'chop';
    chefAnimTimer = 0.6;
    sfx.coin();
    if (!prep.methods.includes('cook')) prep.methods.push('cook');
    particles.burst(new THREE.Vector3(STATION_X.skillet, COUNTER_TOP + 0.4, -2.5), 0xffb347, 10);
    addFloater('🍳 Sizzling!');
  } else if (act === 'plate') {
    chefTargetX = STATION_X.plate;
    const result = evaluateDish(prep.ingredients, prep.methods);
    dishesMade += 1;

    const dishMesh = createDish(result.discoveredId || 'custom');
    dishMesh.position.set(STATION_X.plate, COUNTER_TOP + 0.12, -2.4);
    scene.add(dishMesh);
    particles.burst(dishMesh.position, result.color, 16);
    setTimeout(() => scene.remove(dishMesh), 1800);

    // Friend reaction & gift
    let friendMsg = '';
    if (currentFriend) {
      const matched = currentFriend.want.check(prep.ingredients, prep.methods);
      const quote = currentFriend.def.quotes[Math.floor(Math.random() * currentFriend.def.quotes.length)];
      const giftId = currentFriend.def.gifts[Math.floor(Math.random() * currentFriend.def.gifts.length)];
      if (matched) {
        addFloater(`💖 ${currentFriend.def.name} loved it!`, '#d9534f');
        friendMsg = `${currentFriend.def.emoji} ${currentFriend.def.name}: "${quote}" (Gifted ${INGREDIENTS[giftId].emoji} ${INGREDIENTS[giftId].name}!)`;
      } else {
        addFloater(`😊 ${currentFriend.def.name} enjoyed it!`, '#3c763d');
        friendMsg = `${currentFriend.def.emoji} ${currentFriend.def.name} enjoyed your ${result.name}!`;
      }
      if (result.discoveredId) {
        const entry = cookbook[result.discoveredId] || { count: 0, quote: null };
        entry.count += 1;
        if (!entry.quote) entry.quote = `${currentFriend.def.name}: "${quote}"`;
        cookbook[result.discoveredId] = entry;
        saveCookbook();
      }
      setTimeout(inviteFriend, 2600);
    }

    if (result.discoveredId) {
      const count = cookbook[result.discoveredId]?.count || 1;
      if (count === 1) {
        sfx.perfect();
        showToast(`📝 New Sketch: ${result.emoji} ${result.name}! Cook again to bloom!`);
      } else if (count === 2) {
        sfx.perfect();
        showToast(`🌸 Permanent Page Unlocked: ${result.emoji} ${result.name}!`);
      } else {
        sfx.happy();
        showToast(friendMsg || `Served ${result.emoji} ${result.name}!`);
      }
    } else {
      sfx.happy();
      showToast(friendMsg || `Served ${result.emoji} ${result.name}!`);
    }

    clearPrep();
    return;
  }

  updateHUD();
}

function renderRecipeBook() {
  recipeGridEl.innerHTML = '';
  for (const r of RECIPES) {
    const entry = cookbook[r.id];
    const count = entry?.count || 0;
    const isPerm = count >= 2;
    const isTemp = count === 1;
    const card = document.createElement('div');
    card.className = `recipe-item ${isPerm ? '' : isTemp ? 'temp' : 'locked'}`;
    card.innerHTML = `
      <div class="r-top">
        <span>${count > 0 ? r.emoji : '❓'}</span>
        <span>${count > 0 ? r.name : 'Undiscovered Recipe'}</span>
      </div>
      <div class="r-hint">${r.hint}</div>
      ${isTemp ? '<div class="r-badge">📝 Temporary Sketch (1/2)</div>' : ''}
      ${isPerm ? '<div class="r-badge">🌸 Permanent Page</div>' : ''}
      ${isPerm && entry?.quote ? `<div class="r-quote">"${entry.quote}"</div>` : ''}
    `;
    recipeGridEl.appendChild(card);
  }
}

/* ---------------- Build Ingredient Bar ---------------- */
for (const [id, def] of Object.entries(INGREDIENTS)) {
  const btn = document.createElement('button');
  btn.className = 'ing-btn';
  btn.dataset.id = id;
  btn.innerHTML = `<span class="ing-emoji">${def.emoji}</span><span class="ing-name">${def.name}</span>`;
  btn.addEventListener('click', () => addIngredient(id));
  ingBarEl.appendChild(btn);
}

/* ---------------- UI Events ---------------- */
$('play-btn').addEventListener('click', () => {
  sfx.unlock();
  sfx.click();
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  playing = true;
  inviteFriend();
  updateHUD();
});

$('clear-btn').addEventListener('click', () => {
  sfx.click();
  clearPrep();
  showToast('Counter cleared!');
});

$('mute-btn').addEventListener('click', () => {
  const muted = sfx.toggleMute();
  $('mute-btn').textContent = muted ? '🔇' : '🔊';
});

$('book-btn').addEventListener('click', () => {
  sfx.click();
  renderRecipeBook();
  bookScreen.classList.remove('hidden');
});

$('close-book-btn').addEventListener('click', () => {
  sfx.click();
  bookScreen.classList.add('hidden');
});

document.querySelectorAll('.act-btn').forEach((btn) => {
  btn.addEventListener('click', () => doAction(btn.dataset.act));
});

// Raycasting for 3D station taps
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
canvas.addEventListener('pointerdown', (e) => {
  if (!playing) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(tapTargets, true);
  if (hits.length > 0) {
    let obj = hits[0].object;
    while (obj && !obj.userData.tap) obj = obj.parent;
    if (obj?.userData?.tap) {
      const tap = obj.userData.tap;
      if (tap === 'board') doAction('chop');
      else if (tap === 'stove') doAction('cook');
      else if (tap === 'plate') doAction('plate');
    }
  }
});

/* ---------------- Main Loop ---------------- */
let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  // Smooth chef movement
  const dx = chefTargetX - chef.group.position.x;
  chef.group.position.x += dx * Math.min(1, dt * 7);
  if (Math.abs(dx) > 0.05) {
    chef.group.position.y = Math.abs(Math.sin(now * 0.012)) * 0.08;
  } else {
    chef.group.position.y = 0;
  }

  if (chefAnimTimer > 0) {
    chefAnimTimer -= dt;
    if (chefAnimType === 'chop') {
      chef.rightArm.rotation.x = -0.8 + Math.sin(now * 0.03) * 0.6;
    }
  } else {
    chef.rightArm.rotation.x = 0;
  }

  particles.update(dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
