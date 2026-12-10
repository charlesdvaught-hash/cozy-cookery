import * as THREE from 'three';
import { INGREDIENTS, RECIPES, FRIENDS, evaluateDish } from './recipes.js';
import { sfx, initAudio, setMuted, isMuted } from './audio.js';
import { openMinigame } from './minigames.js';
import {
  buildKitchen,
  createChef,
  createCustomer,
  createFood,
  createDish,
  upgradeDishWithModel,
  Particles,
  STATION_X,
  COUNTER_TOP,
} from './world.js';

const STORAGE_KEY = 'cozy_cookery_discovered_v1';

const $ = (id) => document.getElementById(id);
const hud = $('hud');
const coinsEl = $('coins-count');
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
scene.add(new THREE.AmbientLight(0xfff5e8, 0.75));
scene.add(new THREE.HemisphereLight(0xfff5e6, 0xd4a373, 0.55));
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
let coins = 20;
let merchantVisitedToday = false;
let merchantStock = ['carrot', 'broth', 'butter', 'herb'];
let gardenUnlocked = false;
let gardenSlots = [
  { crop: null, watered: false, readyAt: 0 },
  { crop: null, watered: false, readyAt: 0 },
  { crop: null, watered: false, readyAt: 0 },
];
let cookbook = {};
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) cookbook = saved;
} catch { /* ignore */ }

let currentFriend = null; // { def, want, mesh, rig, jumpTimer }
let lastFriendId = null;

function inviteFriend() {
  if (currentFriend?.mesh) scene.remove(currentFriend.mesh);
  const pool = FRIENDS.length > 1 ? FRIENDS.filter((f) => f.id !== lastFriendId) : FRIENDS;
  const def = pool[Math.floor(Math.random() * pool.length)];
  lastFriendId = def.id;
  const want = def.wants[Math.floor(Math.random() * def.wants.length)];
  const rig = createCustomer(def);
  rig.group.position.set(0, 0, 0.85);
  rig.group.rotation.y = 0.15;
  scene.add(rig.group);
  currentFriend = { def, want, mesh: rig.group, rig, jumpTimer: 0 };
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
  quality: {},     // act -> minigame score 0-100
};
let minigameOpen = false;

let chefTargetX = 0;
let chefAnimTimer = 0;
let chefAnimType = 'idle';
let plateReveal = null;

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

/* ---------- first-run coach marks ---------- */
const TUT_KEY = 'cozy_cookery_tut_v1';
let tutStep = localStorage.getItem(TUT_KEY) ? -1 : 0; // 0 add → 1 prepare → 2 plate → -1 done

function setCoach(sel) {
  document.querySelectorAll('.coach-pulse').forEach((el) => el.classList.remove('coach-pulse'));
  if (sel) document.querySelector(sel)?.classList.add('coach-pulse');
}

function tutAdvance(event) {
  if (tutStep < 0) return;
  if (event === 'added' && tutStep === 0) { tutStep = 1; setCoach('.act-btn[data-act="chop"]'); }
  else if (event === 'method' && tutStep === 1) { tutStep = 2; setCoach('.act-btn[data-act="plate"]'); }
  else if (event === 'served') {
    tutStep = -1;
    setCoach(null);
    try { localStorage.setItem(TUT_KEY, '1'); } catch { /* ignore */ }
  }
}

function updateHUD() {
  coinsEl.textContent = String(coins);
  dishesEl.textContent = String(dishesMade);
  const permanentCount = Object.values(cookbook).filter(e => e.count >= 2).length;
  bookProgressEl.textContent = `${permanentCount}/${RECIPES.length}`;

  if (prep.ingredients.length === 0) {
    prepTrayEl.classList.add('hidden');
    hintEl.textContent = tutStep === 0 ? 'Tap an ingredient — or drag it up onto the counter!' : 'Tap ingredients below to start cooking!';
  } else {
    prepTrayEl.classList.remove('hidden');
    prepTrayEl.innerHTML = '';
    for (const id of prep.ingredients) {
      const chip = document.createElement('span');
      chip.className = 'prep-chip';
      chip.textContent = `${INGREDIENTS[id].emoji} ${INGREDIENTS[id].name}`;
      prepTrayEl.appendChild(chip);
    }
    if (tutStep === 1) {
      hintEl.textContent = 'Nice! Now tap a station — Chop, Stir, Boil, or Cook.';
    } else if (tutStep === 2) {
      hintEl.textContent = 'Tap 🍽️ Plate & Taste to serve your dish!';
    } else if (prep.methods.length === 0) {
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
  prep.quality = {};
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
    STATION_X.board + ((idx % 3) - 1) * 0.65,
    COUNTER_TOP + 0.04,
    -3.9 - Math.floor(idx / 3) * 0.38
  );
  scene.add(food);
  prep.meshes.push(food);

  particles.burst(food.position, INGREDIENTS[id].color, 6);
  tutAdvance('added');
  updateHUD();
}

function doAction(act) {
  if (!playing || minigameOpen) return;
  if (prep.ingredients.length === 0) {
    showToast('Pick some ingredients first!');
    return;
  }

  if (act !== 'plate') {
    minigameOpen = true;
    openMinigame(act, prep.ingredients, {
      onDone: (score) => { minigameOpen = false; applyMethod(act, score); },
      onSkip: () => { minigameOpen = false; applyMethod(act, 50); },
    });
    return;
  }

  if (act === 'plate') {
    chefTargetX = STATION_X.plate;
    chefAnimType = 'celebrate';
    chefAnimTimer = 0.8;
    tutAdvance('served');
    const result = evaluateDish(prep.ingredients, prep.methods);
    dishesMade += 1;

    startPlateReveal(result, prep.ingredients, prep.methods);

    // Friend reaction & gift
    let friendMsg = '';
    if (currentFriend) {
      const matched = currentFriend.want.check(prep.ingredients, prep.methods);
      const quote = currentFriend.def.quotes[Math.floor(Math.random() * currentFriend.def.quotes.length)];
      const giftId = currentFriend.def.gifts[Math.floor(Math.random() * currentFriend.def.gifts.length)];
      currentFriend.jumpTimer = 1.25;
      currentFriend.rig?.setBubble(matched ? '💖' : '😊');
      if (matched) {
        particles.hearts(currentFriend.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0)));
        coins += 8;
        addFloater(`💖 ${currentFriend.def.name} loved it! +8 🪙`, '#d9534f');
        friendMsg = `${currentFriend.def.emoji} ${currentFriend.def.name}: "${quote}" (Gifted ${INGREDIENTS[giftId].emoji} ${INGREDIENTS[giftId].name}!)`;
      } else {
        coins += 5;
        addFloater(`😊 ${currentFriend.def.name} enjoyed it! +5 🪙`, '#3c763d');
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

    // careful play in the station minigames earns a little bonus
    const qs = Object.values(prep.quality);
    const avgQ = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : 0;
    const bonus = avgQ >= 80 ? 3 : avgQ >= 65 ? 2 : avgQ >= 50 ? 1 : 0;
    if (bonus) { coins += bonus; addFloater(`⭐ Careful cooking! +${bonus} 🪙`, '#c96a32'); }

    clearPrep();
    return;
  }
}

function removePlateReveal() {
  if (!plateReveal) return;
  plateReveal.mesh.userData.disposed = true;
  scene.remove(plateReveal.mesh);
  plateReveal.mesh.traverse((o) => {
    if (o.userData?.sharedAsset) return;
    o.geometry?.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
  plateReveal = null;
}

function startPlateReveal(result, ingredients, methods) {
  // Supersede an older reveal cleanly if the player plates again quickly.
  removePlateReveal();
  const dish = createDish(result.discoveredId || 'custom', ingredients, methods);
  dish.position.set(STATION_X.plate + 1.1, COUNTER_TOP + .12, -4.6);
  dish.scale.setScalar(1.45);
  for (const part of dish.userData.revealPieces) part.object.visible = false;
  upgradeDishWithModel(dish, result.discoveredId || 'custom', ingredients);
  scene.add(dish);
  plateReveal = { mesh: dish, age: 0, sparkle: false, steamTimer: 0, color: result.color };
}

function updatePlateReveal(dt) {
  if (!plateReveal) return;
  const reveal = plateReveal, dish = reveal.mesh;
  reveal.age += dt;
  const slide = Math.min(1, reveal.age / .55);
  dish.position.x = STATION_X.plate + 1.1 * (1 - slide) ** 3;
  dish.rotation.y = dish.userData.heroModel ? reveal.age * 0.45 : .15 * (1 - slide);
  if (dish.userData.heroModel) {
    const hero = dish.userData.heroModel;
    hero.age += dt;
    const t = Math.min(1, hero.age / 0.45);
    const bounce = Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * 0.14;
    hero.object.position.y = hero.y + (1 - t) ** 2 * 0.35 + bounce;
    const pop = 0.55 + 0.45 * Math.min(1, t * 2.4) + Math.sin(t * Math.PI) * 0.08 * (1 - t);
    hero.object.scale.copy(hero.scale).multiplyScalar(pop);
  }
  dish.userData.revealPieces.forEach((part, i) => {
    const t = Math.max(0, Math.min(1, (reveal.age - .42 - i * .12) / .5));
    part.object.visible = t > 0;
    if (!t) return;
    // Fall into place with a little damped bounce, then settle.
    const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * .12;
    part.object.position.y = part.y + (1 - t) ** 2 * .45 + bounce;
    part.object.rotation.z = part.rotation + (1 - t) * .35;
    part.object.scale.copy(part.scale).multiplyScalar(.65 + .35 * Math.min(1, t * 3));
  });
  const assembledAt = dish.userData.heroModel ? 0.65 : .42 + dish.userData.revealPieces.length * .12 + .5;
  if (!reveal.sparkle && reveal.age >= assembledAt) {
    reveal.sparkle = true;
    particles.sparkles(new THREE.Vector3(STATION_X.plate, COUNTER_TOP + .35, -4.6));
    particles.burst(new THREE.Vector3(STATION_X.plate, COUNTER_TOP + .3, -4.6), reveal.color, 8);
  }
  if (dish.userData.hot && reveal.age > .8 && reveal.age < 3.5) {
    reveal.steamTimer -= dt;
    if (reveal.steamTimer <= 0) {
      particles.steam(new THREE.Vector3(dish.position.x, COUNTER_TOP + .35, -4.6));
      reveal.steamTimer = .22;
    }
  }
  if (reveal.age > 3.7) {
    dish.scale.setScalar(1.45 * Math.max(0, 1 - (reveal.age - 3.7) / .35));
    if (reveal.age >= 4.05) removePlateReveal();
  }
}

function applyMethod(act, score) {
  const praise = score >= 88 ? 'Perfect!' : score >= 72 ? 'Lovely!' : score >= 55 ? 'Nice!' : 'A bit rough…';
  if (!prep.methods.includes(act)) prep.methods.push(act);
  prep.quality[act] = score;
  if (act === 'chop') {
    chefTargetX = STATION_X.board;
    chefAnimType = 'chop';
    chefAnimTimer = 0.5;
    sfx.chop();
    prep.chopped = true;
    for (const m of prep.meshes) {
      m.scale.set(0.85, 0.55, 0.85);
      particles.burst(m.position, 0xfff0d6, 5);
    }
    addFloater(`🔪 Chopped! ${praise}`);
  } else if (act === 'stir') {
    chefTargetX = STATION_X.bowl;
    chefAnimType = 'chop';
    chefAnimTimer = 0.5;
    sfx.pop();
    particles.burst(new THREE.Vector3(STATION_X.bowl, COUNTER_TOP + 0.3, -4.6), 0xffe066, 8);
    addFloater(`🥣 Stirred! ${praise}`);
  } else if (act === 'boil') {
    chefTargetX = STATION_X.pot;
    chefAnimType = 'chop';
    chefAnimTimer = 0.6;
    sfx.ding();
    particles.burst(new THREE.Vector3(STATION_X.pot, COUNTER_TOP + 0.5, -4.6), 0xffffff, 12);
    addFloater(`🍲 Simmered! ${praise}`);
  } else if (act === 'cook') {
    chefTargetX = STATION_X.skillet;
    chefAnimType = 'chop';
    chefAnimTimer = 0.6;
    sfx.coin();
    particles.burst(new THREE.Vector3(STATION_X.skillet, COUNTER_TOP + 0.4, -4.6), 0xffb347, 10);
    addFloater(`🍳 Cooked! ${praise}`);
  }
  tutAdvance('method');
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

/* ---------------- Drag ingredients onto the counter ---------------- */
const dragHintEl = $('drag-hint');
let ingDrag = null; // { id, x0, y0, ghost }

ingBarEl.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('.ing-btn');
  if (!btn || !playing) return;
  ingDrag = { id: btn.dataset.id, x0: e.clientX, y0: e.clientY, ghost: null };
});
window.addEventListener('pointermove', (e) => {
  if (!ingDrag) return;
  const dx = e.clientX - ingDrag.x0;
  const dy = e.clientY - ingDrag.y0;
  if (!ingDrag.ghost && dy < -12 && Math.abs(dy) > Math.abs(dx)) {
    ingDrag.ghost = document.createElement('div');
    ingDrag.ghost.className = 'drag-ghost';
    ingDrag.ghost.textContent = INGREDIENTS[ingDrag.id].emoji;
    document.body.appendChild(ingDrag.ghost);
    dragHintEl.classList.remove('hidden');
  }
  if (ingDrag.ghost) {
    ingDrag.ghost.style.left = `${e.clientX}px`;
    ingDrag.ghost.style.top = `${e.clientY}px`;
  }
});
function endIngDrag(e) {
  if (!ingDrag) return;
  if (ingDrag.ghost) {
    if (e.clientY < ingBarEl.getBoundingClientRect().top - 8) addIngredient(ingDrag.id);
    ingDrag.ghost.remove();
    dragHintEl.classList.add('hidden');
  }
  ingDrag = null;
}
window.addEventListener('pointerup', endIngDrag);
window.addEventListener('pointercancel', endIngDrag);

/* ---------------- UI Events ---------------- */
$('play-btn').addEventListener('click', () => {
  initAudio();
  sfx.click();
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  playing = true;
  inviteFriend();
  if (tutStep === 0) setCoach('.ing-btn[data-id="carrot"]');
  updateHUD();
});

$('clear-btn').addEventListener('click', () => {
  sfx.click();
  clearPrep();
  showToast('Counter cleared!');
});

$('mute-btn').addEventListener('click', () => {
  setMuted(!isMuted()); const muted = isMuted();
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

  // Smooth chef movement + whole-body procedural squash & stretch
  const dx = chefTargetX - chef.group.position.x;
  chef.group.position.x += dx * Math.min(1, dt * 7);
  const chefRoot = chef.modelRoot || chef.group;
  const breathe = Math.sin(now * 0.0032) * 0.018;

  if (Math.abs(dx) > 0.05) {
    const hop = Math.abs(Math.sin(now * 0.015));
    chefRoot.position.y = hop * 0.14;
    chefRoot.scale.set(1 - hop * 0.06, 1 + hop * 0.08, 1 - hop * 0.06);
    chefRoot.rotation.z = -Math.sign(dx) * 0.08;
    const targetFace = Math.sign(dx) * 0.45;
    chefRoot.rotation.y += (targetFace - chefRoot.rotation.y) * Math.min(1, dt * 10);
  } else {
    chefRoot.position.y = 0;
    chefRoot.scale.set(1 - breathe * 0.4, 1 + breathe, 1 - breathe * 0.4);
    chefRoot.rotation.z *= Math.max(0, 1 - dt * 10);
    chefRoot.rotation.y += (0 - chefRoot.rotation.y) * Math.min(1, dt * 6);
  }

  if (chefAnimTimer > 0) {
    chefAnimTimer -= dt;
    if (chefAnimType === 'celebrate') {
      const jump = Math.abs(Math.sin(now * 0.018));
      chefRoot.position.y = jump * 0.28;
      chefRoot.scale.set(1 - jump * 0.07, 1 + jump * 0.12, 1 - jump * 0.07);
    } else if (chefAnimType === 'chop') {
      const pulse = Math.sin(now * 0.032);
      chefRoot.rotation.x = 0.14 + pulse * 0.12;
      chefRoot.scale.set(1 + pulse * 0.04, 1 - pulse * 0.06, 1 + pulse * 0.04);
      chef.armR.rotation.x = -0.8 + pulse * 0.6;
    }
  } else {
    chefRoot.rotation.x *= Math.max(0, 1 - dt * 10);
    chef.armR.rotation.x = 0;
  }

  // Townsfolk guest idle breathing + happy serve jump
  if (currentFriend?.rig?.modelRoot) {
    const guestRoot = currentFriend.rig.modelRoot;
    const gBreathe = Math.sin(now * 0.0028 + 1.4) * 0.02;
    if (currentFriend.jumpTimer > 0) {
      currentFriend.jumpTimer -= dt;
      const j = Math.abs(Math.sin(now * 0.017));
      guestRoot.position.y = j * 0.32;
      guestRoot.scale.set(1 - j * 0.08, 1 + j * 0.12, 1 - j * 0.08);
      guestRoot.rotation.z = Math.sin(now * 0.02) * 0.1;
    } else {
      guestRoot.position.y = 0;
      guestRoot.scale.set(1 - gBreathe * 0.4, 1 + gBreathe, 1 - gBreathe * 0.4);
      guestRoot.rotation.z *= Math.max(0, 1 - dt * 10);
    }
  }

  updatePlateReveal(dt);
  particles.update(dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

/* ---------------- Merchant & Garden ---------------- */
function rollMerchantStock() {
  const keys = Object.keys(INGREDIENTS);
  merchantStock = [];
  for (let i = 0; i < 4; i++) {
    merchantStock.push(keys[Math.floor(Math.random() * keys.length)]);
  }
}

function renderMerchant() {
  const grid = $('merchant-grid');
  const sub = $('merchant-sub');
  const specBtn = $('special-delivery-btn');
  grid.innerHTML = '';
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(140px, 1fr))';
  grid.style.gap = '10px';

  if (merchantVisitedToday) {
    sub.textContent = "The merchant already visited this morning! Call a Special Delivery if you need more.";
    specBtn.style.display = 'inline-block';
  } else {
    sub.textContent = "Good morning! Pick a free gift from today's fresh basket:";
    specBtn.style.display = 'none';
  }

  for (const id of merchantStock) {
    const def = INGREDIENTS[id];
    const card = document.createElement('button');
    card.className = 'recipe-item';
    card.style.cursor = 'pointer';
    card.innerHTML = `<div class="r-top"><span>${def.emoji}</span><span>${def.name}</span></div><div class="r-hint">${merchantVisitedToday ? 'Special Delivery' : 'Morning Gift'}</div>`;
    card.onclick = () => {
      sfx.pop();
      addIngredient(id);
      merchantVisitedToday = true;
      $('merchant-screen').classList.add('hidden');
      showToast(`Received ${def.emoji} ${def.name} from the Merchant!`);
    };
    grid.appendChild(card);
  }
}

$('merchant-btn').addEventListener('click', () => {
  sfx.click();
  renderMerchant();
  $('merchant-screen').classList.remove('hidden');
});
$('close-merchant-btn').addEventListener('click', () => $('merchant-screen').classList.add('hidden'));
$('special-delivery-btn').addEventListener('click', () => {
  if (coins < 15) {
    showToast('Need 15 🪙 for a Special Delivery!');
    return;
  }
  coins -= 15;
  merchantVisitedToday = false;
  rollMerchantStock();
  updateHUD();
  renderMerchant();
  sfx.coin();
});

function renderGarden() {
  const body = $('garden-body');
  body.innerHTML = '';
  if (!gardenUnlocked) {
    const btn = document.createElement('button');
    btn.className = 'act-btn primary-act';
    btn.textContent = '🌱 Unlock Garden Windowbox (25 🪙)';
    btn.onclick = () => {
      if (coins < 25) {
        showToast('Need 25 🪙 to unlock the Garden Windowbox!');
        return;
      }
      coins -= 25;
      gardenUnlocked = true;
      sfx.perfect();
      updateHUD();
      renderGarden();
    };
    body.appendChild(btn);
    return;
  }

  const grid = document.createElement('div');
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(3, 1fr)';
  grid.style.gap = '10px';
  const now = Date.now();

  gardenSlots.forEach((slot) => {
    const card = document.createElement('div');
    card.className = 'recipe-item';
    if (!slot.crop) {
      card.innerHTML = `<div class="r-top"><span>🪴</span><span>Empty Pot</span></div>`;
      ['herb', 'tomato', 'carrot'].forEach((c) => {
        const b = document.createElement('button');
        b.className = 'act-btn';
        b.style.fontSize = '12px';
        b.style.padding = '4px 8px';
        b.textContent = `Plant ${INGREDIENTS[c].emoji}`;
        b.onclick = () => {
          slot.crop = c;
          slot.watered = false;
          slot.readyAt = 0;
          sfx.pop();
          renderGarden();
        };
        card.appendChild(b);
      });
    } else if (!slot.watered) {
      const def = INGREDIENTS[slot.crop];
      card.innerHTML = `<div class="r-top"><span>🌱</span><span>${def.name}</span></div><div class="r-hint">Needs water!</div>`;
      const wb = document.createElement('button');
      wb.className = 'act-btn primary-act';
      wb.textContent = '💧 Water';
      wb.onclick = () => {
        slot.watered = true;
        slot.readyAt = Date.now() + 12000;
        sfx.ding();
        renderGarden();
      };
      card.appendChild(wb);
    } else if (now < slot.readyAt) {
      const secs = Math.ceil((slot.readyAt - now) / 1000);
      card.innerHTML = `<div class="r-top"><span>🌿</span><span>Growing…</span></div><div class="r-hint">Ready in ${secs}s</div>`;
    } else {
      const def = INGREDIENTS[slot.crop];
      card.innerHTML = `<div class="r-top"><span>${def.emoji}</span><span>Ready!</span></div>`;
      const hb = document.createElement('button');
      hb.className = 'act-btn primary-act';
      hb.textContent = '🧺 Harvest';
      hb.onclick = () => {
        const harvested = slot.crop;
        slot.crop = null;
        slot.watered = false;
        slot.readyAt = 0;
        sfx.happy();
        addIngredient(harvested);
        $('garden-screen').classList.add('hidden');
        showToast(`Harvested fresh ${def.emoji} ${def.name}!`);
      };
      card.appendChild(hb);
    }
    grid.appendChild(card);
  });
  body.appendChild(grid);
}

$('garden-btn').addEventListener('click', () => {
  sfx.click();
  renderGarden();
  $('garden-screen').classList.remove('hidden');
});
$('close-garden-btn').addEventListener('click', () => $('garden-screen').classList.add('hidden'));
