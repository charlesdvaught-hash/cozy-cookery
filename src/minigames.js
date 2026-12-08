// Full-frame station minigames — the food reacts to how you actually play.
// Chop & Stir render in real Three.js (knife strikes, tumbling slices,
// swirling mixture). Boil & Cook are 2D canvas. Food colors always come
// from the ingredients you actually picked — carrot broth ≠ beef stew.
import * as THREE from 'three';
import { INGREDIENTS } from './recipes.js';
import { sfx } from './audio.js';
import { chopFoodSize, createChopPiece, disposeChopPiece } from './chop-food.js';
import { createFoodMorsel } from './food-morsel.js';

const META = {
  chop: { emoji: '🔪', title: 'Chop', hint: 'Swipe across a food to slice it — any direction works. Even slices score best!' },
  stir: { emoji: '🥣', title: 'Stir', hint: 'Circle the spoon around the bowl — smooth and steady wins.' },
  boil: { emoji: '🍲', title: 'Simmer', hint: 'Drag the dial to hold a gentle simmer — not too cool, not boiling over!' },
  cook: { emoji: '🍳', title: 'Cook', hint: 'Lift the pan when it turns golden — not pale, not burnt!' },
};
const CHEERS = ['Lovely!', 'Beautiful work!', 'Just right!', 'Nicely done!', 'Cozy perfection!'];

export function openMinigame(act, ingredientIds, { onDone, onSkip } = {}) {
  const meta = META[act];
  const ings = ingredientIds.slice(0, 4).map((id) => ({ id, ...INGREDIENTS[id] }));

  const overlay = document.createElement('div');
  overlay.className = 'mg-overlay';
  overlay.innerHTML = `
    <div class="mg-frame">
      <div class="mg-head">
        <div class="mg-title">${meta.emoji} ${meta.title}</div>
        <button class="mg-skip" type="button">Skip ✕</button>
      </div>
      <div class="mg-canvas-wrap"><canvas class="mg-canvas"></canvas></div>
      <div class="mg-foot">
        <div class="mg-hint">${meta.hint}</div>
        <button class="mg-done" type="button" disabled>Done ✓</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const cv = overlay.querySelector('.mg-canvas');
  const hintEl = overlay.querySelector('.mg-hint');
  const doneBtn = overlay.querySelector('.mg-done');
  const ctx = {
    cv, W: 0, H: 0, ings,
    g: null, renderer: null, camera: null,
    hint: (t) => (hintEl.textContent = t),
  };

  const game = GAMES[act](ctx); // each game claims ctx.g (2d) or ctx.renderer/ctx.camera (webgl)

  function fit() {
    const r = cv.getBoundingClientRect();
    if (ctx.W === r.width && ctx.H === r.height) return;
    ctx.W = r.width;
    ctx.H = r.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (ctx.renderer) {
      ctx.renderer.setPixelRatio(dpr);
      ctx.renderer.setSize(Math.round(r.width), Math.round(r.height), false);
      ctx.camera.aspect = r.width / r.height;
      ctx.camera.updateProjectionMatrix();
    } else {
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      ctx.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(cv);

  const p = { down: false, x: 0, y: 0 };
  const pos = (e) => {
    const r = cv.getBoundingClientRect();
    p.x = e.clientX - r.left;
    p.y = e.clientY - r.top;
  };
  cv.addEventListener('pointerdown', (e) => { pos(e); p.down = true; game.down?.(p); e.preventDefault(); });
  cv.addEventListener('pointermove', (e) => { pos(e); if (p.down) game.move?.(p); });
  const up = (e) => { if (!p.down) return; pos(e); p.down = false; game.up?.(p); };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);

  let raf = 0, last = performance.now(), closing = false;
  function finish(score, cheer) {
    if (closing) return;
    closing = true;
    sfx.happy();
    hintEl.textContent = cheer || CHEERS[Math.floor(Math.random() * CHEERS.length)];
    setTimeout(() => { cleanup(); onDone?.(Math.round(score)); }, 550);
  }
  function cleanup() {
    cancelAnimationFrame(raf);
    ro.disconnect();
    game.dispose?.();
    ctx.renderer?.dispose();
    overlay.remove();
  }
  doneBtn.addEventListener('click', () => game.complete?.());
  overlay.querySelector('.mg-skip').addEventListener('click', () => { cleanup(); onSkip?.(); });

  game.enableDone = (on) => { doneBtn.disabled = !on; };
  game.finish = finish;
  if (act === 'cook') { doneBtn.textContent = '🍳 Lift the pan!'; doneBtn.disabled = false; }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try { game.draw?.(now / 1000, dt); } catch (e) { console.error('[minigame]', e); }
    if (!closing) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return { close: cleanup };
}

/* ============================ CHOP (3D) ============================ */
function chopGame(ctx) {
  const renderer = new THREE.WebGLRenderer({ canvas: ctx.cv, antialias: true });
  renderer.shadowMap.enabled = true;
  ctx.renderer = renderer;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2e4c8);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 5.6, 7.2);
  camera.lookAt(0, 0, 0.2);
  ctx.camera = camera;
  scene.add(new THREE.HemisphereLight(0xfff5e0, 0x8a6a4e, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.15);
  sun.position.set(4, 9, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.3, 6.2),
    new THREE.MeshStandardMaterial({ color: 0xe0b983, roughness: 0.85 })
  );
  board.position.y = -0.15;
  board.receiveShadow = true;
  scene.add(board);

  const ray = new THREE.Raycaster();
  const pv = new THREE.Vector2();
  const toBoard = (px, py, y = 0) => {
    pv.set((px / ctx.W) * 2 - 1, -(py / ctx.H) * 2 + 1);
    ray.setFromCamera(pv, camera);
    const t = (y - ray.ray.origin.y) / ray.ray.direction.y;
    return { x: ray.ray.origin.x + ray.ray.direction.x * t, z: ray.ray.origin.z + ray.ray.direction.z * t };
  };

  // Each ingredient has its own silhouette, proportions and cut surface.
  const foods = [];
  const n = ctx.ings.length;
  ctx.ings.forEach((ing, i) => {
    const z = (i - (n - 1) / 2) * 1.45;
    const food = { ing, z, ...chopFoodSize(ing.id), pieces: [], group: new THREE.Group() };
    food.pieces.push({ a: 0, b: 1, offX: 0, vx: 0, tumble: 0, tipDir: 1, tipTarget: 0 });
    food.pieces.forEach((pc) => { pc.mesh = pieceMesh(food, pc); food.group.add(pc.mesh); });
    scene.add(food.group);
    foods.push(food);
  });

  function pieceMesh(food, pc) {
    const m = createChopPiece(food.ing.id, pc.a, pc.b);
    m.position.set(((pc.a + pc.b) / 2 - 0.5) * food.length + pc.offX, food.height, food.z);
    return m;
  }

  // knife: blade + handle, parked on the board until you swipe
  const knife = new THREE.Group();
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 1.3, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.75, roughness: 0.25 })
  );
  blade.position.y = -0.3;
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.62, 12),
    new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.8 })
  );
  handle.position.y = 0.68;
  knife.add(blade, handle);
  knife.traverse((o) => (o.castShadow = true));
  knife.position.set(3.6, 0.9, 2.2);
  knife.rotation.z = -0.9;
  scene.add(knife);
  const knifePos = new THREE.Vector3().copy(knife.position);
  let knifeYaw = -0.9, strike = 0; // strike: 0 idle → 1 blade down

  // little juice bits on each cut
  const bits = [];
  function burstAt(x, z, color) {
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, 0.5, z);
      m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3);
      m.userData.life = 0.7;
      scene.add(m);
      bits.push(m);
    }
  }

  // Split the piece containing xNorm (0..1 along the ingredient).
  function slice(food, xNorm, dirX) {
    const idx = food.pieces.findIndex((pc) => xNorm > pc.a + 0.03 && xNorm < pc.b - 0.03);
    if (idx < 0) return false;
    const p = food.pieces[idx];
    const left = { a: p.a, b: xNorm, offX: p.offX - 0.1, vx: -0.9, tumble: 0, tipDir: -1, tipTarget: 0 };
    const right = { a: xNorm, b: p.b, offX: p.offX + 0.1, vx: 0.9, tumble: 0, tipDir: 1, tipTarget: 0 };
    // the shorter piece tips over onto its face (only if it's coin-sized)
    const coin = (xNorm - p.a) < (p.b - xNorm) ? left : right;
    if ((coin.b - coin.a) * food.length < 1.0) coin.tipTarget = 1; else coin.tipTarget = 0.16;
    left.mesh = pieceMesh(food, left);
    right.mesh = pieceMesh(food, right);
    food.group.remove(p.mesh);
    disposeChopPiece(p.mesh);
    food.group.add(left.mesh, right.mesh);
    food.pieces.splice(idx, 1, left, right);
    return true;
  }

  let stroke = null;
  const st = { cutScores: [] };

  return {
    dispose() {
      for (const food of foods) for (const pc of food.pieces) disposeChopPiece(pc.mesh);
      for (const bit of bits) { bit.geometry.dispose(); bit.material.dispose(); }
      board.geometry.dispose(); board.material.dispose();
      knife.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    },
    down(p) { stroke = { pts: [{ x: p.x, y: p.y }] }; },
    move(p) { if (stroke) stroke.pts.push({ x: p.x, y: p.y }); },
    up() {
      if (!stroke || stroke.pts.length < 2) { stroke = null; return; }
      const a = toBoard(stroke.pts[0].x, stroke.pts[0].y);
      const b = toBoard(stroke.pts[stroke.pts.length - 1].x, stroke.pts[stroke.pts.length - 1].y);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      strike = 0.0001; // start the downward strike even on a miss
      knifeYaw = -Math.atan2(b.z - a.z, b.x - a.x) + Math.PI / 2;
      if (len > 0.7) {
        for (const food of foods) {
          // where does the swipe cross this food's row? (any direction of cut)
          const dz = b.z - a.z, dx = b.x - a.x;
          let xAt = null;
          if (Math.abs(dz) > Math.abs(dx) * 0.5) {
            // steep/diagonal: solve where the stroke crosses the food's z-line
            const u = (food.z - a.z) / dz;
            if (u > -0.15 && u < 1.15) xAt = a.x + u * dx;
          } else {
            // mostly horizontal: cut under the midpoint if the swipe passed this row
            const zNear = Math.min(Math.abs(a.z - food.z), Math.abs(b.z - food.z), Math.abs((a.z + b.z) / 2 - food.z));
            if (zNear < food.width + 0.25) xAt = (a.x + b.x) / 2;
          }
          if (xAt === null || Math.abs(xAt) > food.length / 2) continue;
          const xNorm = Math.min(0.9, Math.max(0.1, xAt / food.length + 0.5));
          if (slice(food, xNorm, Math.sign(b.x - a.x) || 1)) {
            sfx.chop();
            burstAt(xAt, food.z, food.ing.color);
            st.cutScores.push(1); // every accepted cut counts; evenness scored at finish
          }
        }
      }
      stroke = null;
      const allCut = foods.every((f) => f.pieces.length >= 2);
      const total = foods.reduce((s, f) => s + f.pieces.length - 1, 0);
      if (allCut && total >= 3) this.enableDone(true);
    },
    complete() {
      // even slices score best
      const lens = foods.flatMap((f) => f.pieces.map((p) => p.b - p.a));
      const mean = lens.reduce((s, v) => s + v, 0) / lens.length;
      const sd = Math.sqrt(lens.reduce((s, v) => s + (v - mean) ** 2, 0) / lens.length);
      this.finish(Math.min(100, 64 + 36 * Math.max(0, 1 - (sd / mean) * 1.5)));
    },
    draw(t, dt) {
      // knife: hover follows stroke, strikes down on release
      if (stroke && stroke.pts.length) {
        const tip = stroke.pts[stroke.pts.length - 1];
        const w = toBoard(tip.x, tip.y);
        knifePos.set(w.x, 1.7, w.z);
        if (stroke.pts.length > 1) {
          const s0 = toBoard(stroke.pts[0].x, stroke.pts[0].y);
          knifeYaw = -Math.atan2(w.z - s0.z, w.x - s0.x) + Math.PI / 2;
        }
      }
      if (strike > 0) {
        strike = Math.min(1, strike + dt * 7);
        const k = Math.sin(Math.min(1, strike) * Math.PI);
        knife.position.y = knifePos.y - k * 1.05; // dip to the board and rebound
        if (strike >= 1) strike = 0;
      } else {
        knife.position.y += (knifePos.y - knife.position.y) * Math.min(1, dt * 14);
      }
      const leanTarget = strike > 0 || stroke ? -0.1 : -0.9;
      knife.rotation.z += (leanTarget - knife.rotation.z) * Math.min(1, dt * 8);
      knife.position.x += (knifePos.x - knife.position.x) * Math.min(1, dt * 14);
      knife.position.z += (knifePos.z - knife.position.z) * Math.min(1, dt * 14);
      knife.rotation.y += (knifeYaw - knife.rotation.y) * Math.min(1, dt * 12);

      // pieces: ease apart, tumble coins onto their faces
      for (const food of foods) {
        for (const pc of food.pieces) {
          pc.offX += pc.vx * dt;
          pc.vx *= Math.max(0, 1 - dt * 7);
          pc.offX = Math.max(-0.4, Math.min(0.4, pc.offX));
          pc.tumble += (pc.tipTarget - pc.tumble) * Math.min(1, dt * 7);
          const len = (pc.b - pc.a) * food.length;
          pc.mesh.position.x = ((pc.a + pc.b) / 2 - 0.5) * food.length + pc.offX;
          pc.mesh.position.y = food.height + pc.tumble * (len / 2 - food.height * 0.75);
          pc.mesh.rotation.z = pc.tumble * pc.tipDir * 1.5;
        }
      }
      // juice bits
      for (const m of bits) {
        m.userData.v.y -= 9 * dt;
        m.position.addScaledVector(m.userData.v, dt);
        m.userData.life -= dt;
        if (m.position.y < 0.05) { m.position.y = 0.05; m.userData.v.set(0, 0, 0); }
      }
      for (let i = bits.length - 1; i >= 0; i--) {
        if (bits[i].userData.life <= 0) { scene.remove(bits[i]); bits[i].geometry.dispose(); bits[i].material.dispose(); bits.splice(i, 1); }
      }
      ctx.renderer.render(scene, camera);
    },
  };
}

/* ============================ STIR (3D) ============================ */
function stirGame(ctx) {
  const renderer = new THREE.WebGLRenderer({ canvas: ctx.cv, antialias: true });
  renderer.shadowMap.enabled = true;
  ctx.renderer = renderer;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2e4c8);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 4.8, 5.4);
  camera.lookAt(0, 0.7, 0);
  ctx.camera = camera;
  scene.add(new THREE.HemisphereLight(0xfff5e0, 0x8a6a4e, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(3, 8, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const table = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.6, 0.25, 48),
    new THREE.MeshStandardMaterial({ color: 0xe0b983, roughness: 0.9 })
  );
  table.position.y = -0.13;
  table.receiveShadow = true;
  scene.add(table);

  // ceramic bowl (lathe-turned)
  const profile = [
    new THREE.Vector2(0.3, 0), new THREE.Vector2(1.0, 0.1), new THREE.Vector2(1.42, 0.55),
    new THREE.Vector2(1.58, 1.15), new THREE.Vector2(1.5, 1.3), new THREE.Vector2(1.34, 1.28),
  ];
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 48),
    new THREE.MeshStandardMaterial({ color: 0xcf8a63, roughness: 0.65, side: THREE.DoubleSide })
  );
  bowl.castShadow = true;
  scene.add(bowl);

  // mixture colored from the actual ingredients
  const mixCol = blendHex(ctx.ings);
  const LIQ_Y = 1.05;
  const mixt = new THREE.Mesh(
    new THREE.CircleGeometry(1.3, 44),
    new THREE.MeshStandardMaterial({ color: mixCol, roughness: 0.5 })
  );
  mixt.rotation.x = -Math.PI / 2;
  mixt.position.y = LIQ_Y;
  scene.add(mixt);

  // swirl streaks riding the surface — rotate with your motion
  const swirl = new THREE.Group();
  swirl.position.y = LIQ_Y + 0.02;
  const streakMat = new THREE.MeshStandardMaterial({ color: mixInt(mixCol, 0xfff4d6, 0.55), roughness: 0.6 });
  for (let k = 0; k < 3; k++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 32, Math.PI * 1.1), streakMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = (k * Math.PI * 2) / 3;
    swirl.add(arc);
  }
  scene.add(swirl);

  // The actual ingredients ride the surface rather than disappearing into a flat color.
  const morsels = [];
  const solids = ctx.ings.filter((ing) => ing.id !== 'broth');
  solids.forEach((ing, index) => {
    for (let j = 0; j < 3; j++) {
      const i = index * 3 + j;
      const mesh = createFoodMorsel(ing.id, .28 + (i % 3) * .025);
      const angle = i * 2.4;
      const radius = .4 + (i % 3) * .28;
      mesh.position.set(Math.cos(angle) * radius, LIQ_Y + .10, Math.sin(angle) * radius);
      scene.add(mesh);
      morsels.push({ mesh, angle, radius, phase: i * 1.7 });
    }
  });

  // Expanding rings mark the spoon's path and fade back into the mixture.
  const ripples = [];
  let rippleClock = 0;
  function rippleAt(x, z) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.07, .095, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff6db, transparent: true, opacity: .65, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, LIQ_Y + .025, z);
    scene.add(ring);
    ripples.push({ mesh: ring, age: 0 });
  }

  // spoon follows your finger
  const spoon = new THREE.Group();
  const shandle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 10), new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.8 }));
  const shead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), new THREE.MeshStandardMaterial({ color: 0xb08c60, roughness: 0.7 }));
  shead.scale.set(1, 0.7, 1.3);
  shead.position.y = -0.95;
  spoon.add(shandle, shead);
  spoon.traverse((o) => (o.castShadow = true));
  spoon.position.set(0, 2, -1.1);
  scene.add(spoon);
  const spoonTip = new THREE.Vector3(0, LIQ_Y, -1.1);

  // splash droplets
  const drops = [];
  function splashAt(x, z) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: mixCol }));
    m.position.set(x, LIQ_Y + 0.1, z);
    const r = Math.hypot(x, z) || 1;
    m.userData.v = new THREE.Vector3((x / r) * (1.5 + Math.random()), 1.6 + Math.random(), (z / r) * (1.5 + Math.random()));
    m.userData.life = 0.8;
    scene.add(m);
    drops.push(m);
  }

  const ray = new THREE.Raycaster();
  const pv = new THREE.Vector2();
  const toLiquid = (px, py) => {
    pv.set((px / ctx.W) * 2 - 1, -(py / ctx.H) * 2 + 1);
    ray.setFromCamera(pv, camera);
    const t = (LIQ_Y - ray.ray.origin.y) / ray.ray.direction.y;
    return { x: ray.ray.origin.x + ray.ray.direction.x * t, z: ray.ray.origin.z + ray.ray.direction.z * t };
  };

  const st = { lastA: null, lastT: 0, dir: 0, turns: 0, radT: 0, radN: 0, spdT: 0, spdN: 0, phase: 0, hintT: 0, spin: 0 };
  const R = 1.0;

  return {
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
    },
    down(p) {
      const w = toLiquid(p.x, p.y);
      const r = Math.hypot(w.x, w.z);
      if (r > 0.35 && r < 1.8) { st.lastA = Math.atan2(w.z, w.x); st.lastT = performance.now(); st.dir = 0; }
    },
    move(p) {
      if (st.lastA === null) return;
      const w = toLiquid(p.x, p.y);
      const r = Math.hypot(w.x, w.z), a = Math.atan2(w.z, w.x), now = performance.now();
      let da = a - st.lastA;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) < 1.4) {
        if (!st.dir && Math.abs(da) > 0.02) st.dir = Math.sign(da);
        if (st.dir && Math.sign(da) === st.dir) { st.turns += Math.abs(da) / (Math.PI * 2); st.phase += da; }
        else if (st.dir && Math.abs(da) > 0.04) st.dir = Math.sign(da);
        st.spin = Math.max(-5, Math.min(5, da / (Math.max(12, now - st.lastT) / 1000)));
        const dtMs = Math.max(12, now - st.lastT);
        const speed = Math.abs(da) / (dtMs / 1000);
        if (Math.abs(da) > 0.015) {
          st.radT += Math.abs(r - R); st.radN++;
          st.spdT += speed; st.spdN++;
          if (speed > 5.5 && drops.length < 40) splashAt(w.x, w.z);
        }
      }
      st.lastA = a; st.lastT = now;
      spoonTip.set(w.x, LIQ_Y, w.z);
      if (r < 1.25 && now - rippleClock > 140) { rippleAt(w.x, w.z); rippleClock = now; }
      if (st.turns >= 1.5) this.enableDone(true);
    },
    up() { st.lastA = null; },
    complete() {
      const avgSpeed = st.spdN ? st.spdT / st.spdN : 2.2;
      const avgRad = st.radN ? st.radT / st.radN : 0;
      const pace = Math.max(45, 100 - Math.abs(avgSpeed - 2.4) * 18);
      const path = Math.max(50, 100 - avgRad * 70);
      this.finish(pace * 0.55 + path * 0.45);
    },
    draw(t, dt) {
      swirl.rotation.y = -st.phase;
      st.spin *= Math.exp(-dt * 1.6);
      for (const piece of morsels) {
        piece.angle += st.spin * dt * (.25 + piece.radius * .16);
        const x = Math.cos(piece.angle) * piece.radius, z = Math.sin(piece.angle) * piece.radius;
        // The spoon pushes nearby pieces out of its path, then they drift back.
        const dx = x - spoonTip.x, dz = z - spoonTip.z;
        const distance = Math.hypot(dx, dz) || 1;
        const push = st.lastA !== null ? Math.max(0, .38 - distance) * .6 : 0;
        piece.mesh.position.x += (x + dx / distance * push - piece.mesh.position.x) * Math.min(1, dt * 6);
        piece.mesh.position.z += (z + dz / distance * push - piece.mesh.position.z) * Math.min(1, dt * 6);
        piece.mesh.position.y = LIQ_Y + .10 + Math.sin(t * 3 + piece.phase) * .035;
        piece.mesh.rotation.y += st.spin * dt * .4;
        piece.mesh.rotation.z = Math.sin(t * 2 + piece.phase) * .08;
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        ripple.age += dt;
        ripple.mesh.scale.setScalar(1 + ripple.age * 3);
        ripple.mesh.material.opacity = .55 * Math.max(0, 1 - ripple.age / .7);
        if (ripple.age >= .7) {
          scene.remove(ripple.mesh); ripple.mesh.geometry.dispose(); ripple.mesh.material.dispose(); ripples.splice(i, 1);
        }
      }
      mixt.position.y = LIQ_Y + Math.sin(t * 2.2) * 0.008;
      // spoon: head chases the finger point, handle leans up-and-out
      spoon.position.lerp(new THREE.Vector3(spoonTip.x, LIQ_Y + 0.12, spoonTip.z), Math.min(1, dt * 14));
      const lean = new THREE.Vector3(spoonTip.x * 1.9, LIQ_Y + 2.4, spoonTip.z * 1.9).sub(spoon.position).normalize();
      spoon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean);
      for (const m of drops) {
        m.userData.v.y -= 8 * dt;
        m.position.addScaledVector(m.userData.v, dt);
        m.userData.life -= dt;
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        if (drops[i].userData.life <= 0 || drops[i].position.y < 0) { scene.remove(drops[i]); drops[i].geometry.dispose(); drops[i].material.dispose(); drops.splice(i, 1); }
      }
      st.hintT -= dt;
      if (st.hintT <= 0) {
        st.hintT = 0.35;
        const pct = Math.min(100, Math.round((st.turns / 1.5) * 100));
        ctx.hint(st.spdN && st.spdT / st.spdN > 6 ? 'Slower… you\'re splashing!' : `${pct}% mixed — smooth and steady wins.`);
      }
      ctx.renderer.render(scene, camera);
    },
  };
}

/* ============================== BOIL (simmer control) ============================== */
function boilGame(ctx) {
  const g = (ctx.g = ctx.cv.getContext('2d'));
  const base = blendHex(ctx.ings); // liquid color comes from your ingredients
  const st = { heat: 0.45, temp: 0.15, inZone: 0, elapsed: 0, scorch: 0, dragging: false, bubbles: [], splashes: [], nextBub: 0 };
  const BAND = [0.55, 0.8];   // gentle simmer zone
  const NEED = 4;             // seconds held in-zone to finish
  let pot = {}, dial = {};
  function layout() {
    const { W, H } = ctx;
    pot = { x: W * 0.4, y: H * 0.48, w: Math.min(300, W * 0.5), h: Math.min(190, H * 0.38) };
    dial = { x: W * 0.8, y0: H * 0.18, y1: H * 0.74 };
  }
  layout();

  const heatAt = (y) => Math.min(1, Math.max(0, (dial.y1 - y) / (dial.y1 - dial.y0)));
  const nearDial = (p) => Math.abs(p.x - dial.x) < 64 && p.y > dial.y0 - 40 && p.y < dial.y1 + 40;

  return {
    down(p) { if (nearDial(p)) { st.dragging = true; st.heat = heatAt(p.y); } },
    move(p) { if (st.dragging) st.heat = heatAt(p.y); },
    up() { st.dragging = false; },
    complete() {
      const pct = st.elapsed > 0.5 ? st.inZone / st.elapsed : 0;
      const score = Math.min(100, Math.max(30, 45 + 55 * pct - st.scorch * 8));
      const cheer = score >= 85 ? 'A perfect gentle simmer!' : st.temp > BAND[1] ? 'A bit of a rolling boil!' : 'Nicely simmered!';
      this.finish(score, cheer);
    },
    draw(t, dt) {
      const { W, H } = ctx;
      layout();
      // temperature lags the dial — overshoot is real
      st.temp = Math.min(1.05, Math.max(0, st.temp + (st.heat * 1.05 - st.temp) * 0.85 * dt));
      st.elapsed += dt;
      const inBand = st.temp >= BAND[0] && st.temp <= BAND[1];
      if (inBand) st.inZone += dt;
      if (st.temp > 0.93) st.scorch += dt;
      if (st.inZone >= NEED || st.elapsed >= 20) this.enableDone(true);
      // live hint
      if (st.temp < BAND[0]) ctx.hint('A little hotter… the pot is barely warm.');
      else if (inBand) ctx.hint('Perfect simmer — hold it right there!');
      else if (st.temp <= 0.93) ctx.hint('Getting lively — ease off a touch.');
      else ctx.hint('Too hot! It\'s boiling over!');

      // ---- pot ----
      g.fillStyle = '#5d6658';
      rr(g, pot.x - pot.w / 2, pot.y - pot.h * 0.1, pot.w, pot.h * 0.72, 18);
      g.fill();
      g.fillStyle = '#79836f';
      g.beginPath(); g.ellipse(pot.x, pot.y - pot.h * 0.1, pot.w / 2, pot.h * 0.16, 0, 0, Math.PI * 2); g.fill();
      // liquid: your ingredients' color, paling when cool, scorching dark
      const scorchAmt = Math.min(1, Math.max(0, (st.temp - 0.9) / 0.15));
      const lq = mixCss(mixCss(base, 0xffffff, 0.16), 0x6e5238, scorchAmt);
      const slosh = st.temp > BAND[1] ? Math.sin(t * 12) * (st.temp - BAND[1]) * 14 : 0;
      g.fillStyle = lq;
      g.beginPath(); g.ellipse(pot.x, pot.y - pot.h * 0.08 + slosh * 0.3, pot.w * 0.44, pot.h * 0.11 + slosh * 0.2, 0, 0, Math.PI * 2); g.fill();
      // bubbles: purely visual, intensity follows temperature
      st.nextBub -= dt;
      if (st.nextBub <= 0 && st.temp > 0.3) {
        st.nextBub = Math.max(0.05, 0.5 - st.temp * 0.42);
        st.bubbles.push({ x: pot.x + (Math.random() - 0.5) * pot.w * 0.7, y: pot.y - pot.h * 0.08, r: 3 + st.temp * 9, life: 0.9 });
      }
      for (const b of st.bubbles) {
        b.y -= dt * (14 + st.temp * 40); b.life -= dt;
        if (b.life > 0) {
          g.fillStyle = `rgba(255,255,255,${Math.min(0.7, b.life)})`;
          g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
        }
      }
      st.bubbles = st.bubbles.filter((b) => b.life > 0);
      // steam when warm
      if (st.temp > 0.5) {
        g.strokeStyle = 'rgba(255,250,235,0.6)';
        g.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const sx = pot.x - 26 + k * 26;
          g.beginPath();
          g.moveTo(sx, pot.y - pot.h * 0.22);
          g.quadraticCurveTo(sx - 6, pot.y - pot.h * 0.38, sx + Math.sin(t * 3 + k) * 7, pot.y - pot.h * 0.52);
          g.stroke();
        }
      }
      // splash droplets when boiling over
      if (st.temp > 0.93 && st.splashes.length < 30 && Math.random() < dt * 14) {
        st.splashes.push({ x: pot.x + (Math.random() - 0.5) * pot.w * 0.5, y: pot.y - pot.h * 0.1, vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 80, life: 0.6 });
        if (Math.random() < 0.3) sfx.pop();
      }
      for (const s of st.splashes) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 340 * dt; s.life -= dt;
        if (s.life > 0) { g.fillStyle = lq; g.beginPath(); g.arc(s.x, s.y, 4, 0, Math.PI * 2); g.fill(); }
      }
      st.splashes = st.splashes.filter((s) => s.life > 0 && s.y < H * 0.95);
      // flames scale with the DIAL position, not the temp
      const flameN = Math.round(3 + st.heat * 4);
      for (let i = 0; i < flameN; i++) {
        const fx = pot.x - pot.w * 0.3 + i * (pot.w * 0.6) / Math.max(1, flameN - 1);
        const fh = (8 + st.heat * 22) + Math.sin(t * 8 + i * 1.3) * 6;
        g.fillStyle = i % 2 ? '#f4a34f' : '#f4c56a';
        g.beginPath();
        g.moveTo(fx - 6, pot.y + pot.h * 0.66);
        g.lineTo(fx + 6, pot.y + pot.h * 0.66);
        g.lineTo(fx + Math.sin(t * 7 + i) * 3, pot.y + pot.h * 0.66 - fh);
        g.fill();
      }
      // simmer progress bar under the pot
      const pw = pot.w * 0.9, px = pot.x - pw / 2, py = pot.y + pot.h * 0.78;
      g.fillStyle = 'rgba(255,250,240,0.85)';
      rr(g, px, py, pw, 14, 7); g.fill();
      g.fillStyle = '#6f9e57';
      rr(g, px + 2, py + 2, Math.max(4, (pw - 4) * Math.min(1, st.inZone / NEED)), 10, 5); g.fill();
      g.font = '700 13px Fredoka, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#8a6a4e';
      g.fillText(`gentle simmer ${Math.min(NEED, st.inZone).toFixed(1)}s / ${NEED}s`, pot.x, py + 34);

      // ---- burner dial ----
      const dw = 26;
      g.fillStyle = 'rgba(255,250,240,0.85)';
      rr(g, dial.x - dw / 2, dial.y0, dw, dial.y1 - dial.y0, dw / 2); g.fill();
      // simmer band on the dial
      const bTop = dial.y1 - BAND[1] * (dial.y1 - dial.y0);
      const bBot = dial.y1 - BAND[0] * (dial.y1 - dial.y0);
      g.fillStyle = 'rgba(111,158,87,0.55)';
      rr(g, dial.x - dw / 2 + 3, bTop, dw - 6, bBot - bTop, 6); g.fill();
      // mercury = liquid temperature (lags the dial!)
      const mercY = dial.y1 - Math.min(1, st.temp) * (dial.y1 - dial.y0);
      g.fillStyle = st.temp > 0.93 ? '#c0392b' : inBand ? '#6f9e57' : '#d9832b';
      g.fillRect(dial.x - dw / 2 + 5, mercY, dw - 10, dial.y1 - mercY);
      g.beginPath(); g.arc(dial.x, mercY, dw / 2 + 4, 0, Math.PI * 2); g.fill();
      // knob = heat setting
      const knobY = dial.y1 - st.heat * (dial.y1 - dial.y0);
      g.fillStyle = st.dragging ? '#ff7b54' : '#e8684a';
      g.beginPath(); g.arc(dial.x, knobY, 20, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(dial.x, knobY, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8684a';
      g.beginPath(); g.arc(dial.x, knobY, 6, 0, Math.PI * 2); g.fill();
      g.font = '700 13px Fredoka, sans-serif';
      g.fillStyle = '#8a6a4e';
      g.fillText('🔥 burner', dial.x, dial.y1 + 26);
      g.fillText('boil over!', dial.x, dial.y0 - 12);
      g.textAlign = 'right';
      g.fillText('simmer →', dial.x - dw / 2 - 8, (bTop + bBot) / 2 + 4);
      g.textAlign = 'center';
    },
  };
}

/* ============================== COOK ============================== */
function cookGame(ctx) {
  const g = (ctx.g = ctx.cv.getContext('2d'));
  const base = blendHex(ctx.ings); // what you picked colors what you fry
  const st = { t: 0, lifted: false };
  const BAND = [0.6, 0.84]; // golden zone
  const RATE = 1 / 7;       // 0→1 in ~7s

  return {
    down(p) {
      // tapping the pan lifts it
      const { W, H } = ctx;
      if (!st.lifted && p.x > W * 0.2 && p.x < W * 0.8 && p.y > H * 0.3 && p.y < H * 0.72) this.complete();
    },
    complete() {
      if (st.lifted) return;
      st.lifted = true;
      const c = (BAND[0] + BAND[1]) / 2;
      const d = Math.abs(st.t - c) / ((BAND[1] - BAND[0]) / 2); // 0 = center, 1 = band edge
      const score = st.t < BAND[0] ? 52 + st.t * 30 : st.t > BAND[1] ? Math.max(34, 92 - (st.t - BAND[1]) * 240) : 88 + (1 - d) * 12;
      const cheer = st.t < BAND[0] ? 'A little pale — still tasty!' : st.t > BAND[1] ? 'Extra toasty, full of character!' : 'Perfect golden edges!';
      this.finish(score, cheer);
    },
    draw(t, dt) {
      const { W, H } = ctx;
      if (!st.lifted) st.t = Math.min(1, st.t + dt * RATE);
      const cx = W / 2, cy = H * 0.46, panW = Math.min(320, W * 0.62), panH = Math.min(170, H * 0.3);
      // skillet
      g.fillStyle = '#3f443c';
      rr(g, cx - panW / 2, cy - panH / 2, panW, panH, panH * 0.42);
      g.fill();
      g.fillStyle = '#6a7266';
      rr(g, cx + panW / 2 - 8, cy - 10, panW * 0.34, 20, 10);
      g.fill();
      g.fillStyle = '#596154';
      g.beginPath(); g.ellipse(cx, cy, panW * 0.4, panH * 0.36, 0, 0, Math.PI * 2); g.fill();
      // food darkens with time: your ingredient color → golden → burnt
      const raw = mixInt(base, 0xfff2d0, 0.4);
      const golden = mixInt(base, 0xc07a34, 0.55);
      const colI = st.t < BAND[0]
        ? mixInt(raw, golden, st.t / BAND[0])
        : st.t < BAND[1]
          ? mixInt(golden, 0x8a5426, (st.t - BAND[0]) / (BAND[1] - BAND[0]))
          : mixInt(0x8a5426, 0x4e2c18, Math.min(1, (st.t - BAND[1]) / (1 - BAND[1])));
      const col = css(colI);
      g.fillStyle = col;
      rr(g, cx - panW * 0.17, cy - panH * 0.3, panW * 0.34, panH * 0.6, 14);
      g.fill();
      g.strokeStyle = 'rgba(120,70,30,0.5)';
      g.lineWidth = 2;
      rr(g, cx - panW * 0.17, cy - panH * 0.3, panW * 0.34, panH * 0.6, 14);
      g.stroke();
      // steam once warm
      if (st.t > 0.25) {
        g.strokeStyle = 'rgba(255,250,235,0.65)';
        g.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const sx = cx - 30 + k * 30;
          g.beginPath();
          g.moveTo(sx, cy - panH * 0.34);
          g.quadraticCurveTo(sx - 6, cy - panH * 0.48, sx + Math.sin(t * 3 + k) * 6, cy - panH * 0.62);
          g.stroke();
        }
      }
      // flames under pan while cooking
      if (!st.lifted) {
        for (let i = 0; i < 7; i++) {
          const fx = cx - panW * 0.3 + i * panW * 0.1;
          const fh = 15 + Math.sin(t * 9 + i * 1.3) * 6;
          g.fillStyle = i % 2 ? '#f4a34f' : '#f4c56a';
          g.beginPath();
          g.moveTo(fx - 6, cy + panH * 0.52);
          g.lineTo(fx + 6, cy + panH * 0.52);
          g.lineTo(fx + Math.sin(t * 7 + i) * 3, cy + panH * 0.52 - fh);
          g.fill();
        }
      }
      // doneness track with golden band
      const tw = Math.min(420, W * 0.7), tx = cx - tw / 2, ty = H * 0.78;
      g.fillStyle = 'rgba(255,250,240,0.85)';
      rr(g, tx, ty, tw, 26, 13); g.fill();
      g.fillStyle = 'rgba(255,214,120,0.85)';
      rr(g, tx + tw * BAND[0], ty + 3, tw * (BAND[1] - BAND[0]), 20, 10); g.fill();
      g.fillStyle = '#c96a32';
      rr(g, tx + 3, ty + 3, Math.max(6, tw * st.t - 6), 20, 10); g.fill();
      g.font = '700 13px Fredoka, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#8a6a4e';
      g.fillText('pale', tx + tw * 0.14, ty + 44);
      g.fillText('GOLDEN', tx + tw * (BAND[0] + BAND[1]) / 2, ty + 44);
      g.fillText('burnt', tx + tw * 0.93, ty + 44);
    },
  };
}

const GAMES = { chop: chopGame, stir: stirGame, boil: boilGame, cook: cookGame };

/* ---------------- helpers ---------------- */
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function css(hex) { return '#' + hex.toString(16).padStart(6, '0'); }
function mixInt(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}
function mixCss(a, b, t) { return css(mixInt(a, b, t)); }
function blendHex(ings) {
  if (!ings.length) return 0xcdb783;
  let r = 0, g = 0, b = 0;
  for (const i of ings) { r += (i.color >> 16) & 255; g += (i.color >> 8) & 255; b += i.color & 255; }
  return (Math.round(r / ings.length) << 16) | (Math.round(g / ings.length) << 8) | Math.round(b / ings.length);
}
function emojiSprite(emoji) {
  const c = document.createElement('canvas');
  c.width = c.height = 72;
  const g2 = c.getContext('2d');
  g2.font = '56px sans-serif';
  g2.textAlign = 'center';
  g2.textBaseline = 'middle';
  g2.fillText(emoji, 36, 40);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sp.scale.set(1.1, 1.1, 1);
  return sp;
}
