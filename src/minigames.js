// Full-frame station minigames — the food reacts to how you actually play.
// Chop: slice foods where you swipe. Stir: circle speed + steadiness scores you.
// Boil: pop rising bubbles in time. Cook: lift the pan in the golden zone.
import { INGREDIENTS } from './recipes.js';
import { sfx } from './audio.js';

const META = {
  chop: { emoji: '🔪', title: 'Chop', hint: 'Swipe across a food to slice it. Straight, even cuts score best!' },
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
  const g = cv.getContext('2d');
  const hintEl = overlay.querySelector('.mg-hint');
  const doneBtn = overlay.querySelector('.mg-done');
  const ctx = { cv, g, W: 0, H: 0, ings, hint: (t) => (hintEl.textContent = t) };

  function fit() {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width === w && cv.height === h) return; // no-op: setting width clears the canvas and re-fires RO
    cv.width = w;
    cv.height = h;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.W = r.width;
    ctx.H = r.height;
  }
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(cv);

  const game = GAMES[act](ctx);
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

/* ============================== CHOP ============================== */
function chopGame(ctx) {
  const { g, ings } = ctx;
  const foods = [];
  let stroke = null;

  function layout() {
    const { W, H } = ctx;
    const old = foods.slice();
    foods.length = 0;
    const n = ings.length;
    const gap = W / (n + 1);
    ings.forEach((ing, i) => {
      const prev = old[i];
      foods[i] = {
        ing, x: gap * (i + 1), y: H * 0.52,
        w: Math.min(120, W / (n + 1) * 0.72), h: Math.min(180, H * 0.4),
        cuts: prev?.cuts || [], scores: prev?.scores || [], flash: prev?.flash || 0, done: false,
      };
    });
  }
  layout();

  function tryCut(pts) {
    const a = pts[0], b = pts[pts.length - 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) < 48 || Math.abs(dy) > Math.abs(dx) * 0.55) return;
    const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
    for (const f of foods) {
      if (f.cuts.length >= 5) continue;
      if (midX > f.x - f.w * 0.6 && midX < f.x + f.w * 0.6 && midY > f.y - f.h * 0.55 && midY < f.y + f.h * 0.55) {
        const pos = Math.min(0.88, Math.max(0.12, (midY - (f.y - f.h / 2)) / f.h));
        if (f.cuts.some((c) => Math.abs(c - pos) < 0.14)) continue; // too close to an existing cut
        f.cuts.push(pos);
        f.flash = 1;
        sfx.chop();
        f.scores.push(Math.max(0, 1 - Math.abs(Math.atan2(dy, dx)) / 0.5));
      }
    }
  }
  return {
    down(p) { stroke = [{ x: p.x, y: p.y }]; },
    move(p) { if (stroke) stroke.push({ x: p.x, y: p.y }); },
    up() {
      if (stroke && stroke.length > 1) tryCut(stroke);
      stroke = null;
      const cutAll = foods.every((f) => f.cuts.length >= 1);
      const total = foods.reduce((s, f) => s + f.cuts.length, 0);
      if (cutAll && total >= 3) this.enableDone(true);
    },
    complete() {
      const all = foods.flatMap((f) => f.scores);
      const align = all.length ? all.reduce((s, v) => s + v, 0) / all.length : 0.5;
      this.finish(62 + 38 * align);
    },
    draw(t, dt) {
      layout();
      const { W, H } = ctx;
      // board
      g.fillStyle = '#e8cf9f';
      rr(g, W * 0.06, H * 0.16, W * 0.88, H * 0.7, 26);
      g.fill();
      g.fillStyle = '#f4e2b8';
      rr(g, W * 0.06 + 10, H * 0.16 + 10, W * 0.88 - 20, H * 0.7 - 20, 20);
      g.fill();

      for (const f of foods) {
        f.flash = Math.max(0, f.flash - dt * 3);
        const bounds = [0, ...f.cuts.slice().sort((m, n) => m - n), 1];
        // draw each segment of the food, nudged apart at the cuts
        for (let i = 0; i < bounds.length - 1; i++) {
          const y0 = f.y - f.h / 2 + bounds[i] * f.h + (i > 0 ? 4 : 0);
          const y1 = f.y - f.h / 2 + bounds[i + 1] * f.h - (i < bounds.length - 2 ? 4 : 0);
          const ox = (i % 2 === 0 ? -1 : 1) * Math.min(4, f.cuts.length * 2) * (i > 0 && i < bounds.length - 2 ? 1 : 0.4);
          g.save();
          g.beginPath();
          g.rect(f.x - f.w / 2 - 8 + ox, y0, f.w + 16, y1 - y0);
          g.clip();
          g.fillStyle = css(f.ing.color);
          g.beginPath();
          g.ellipse(f.x + ox, f.y, f.w / 2, f.h / 2, 0, 0, Math.PI * 2);
          g.fill();
          // cut face highlight
          g.fillStyle = 'rgba(255,255,255,0.35)';
          if (i > 0) g.fillRect(f.x - f.w / 2 + ox, y0 - 1, f.w, 2);
          g.restore();
        }
        // fresh cut flash
        if (f.flash > 0) {
          g.fillStyle = `rgba(255,255,255,${f.flash * 0.5})`;
          g.beginPath();
          g.ellipse(f.x, f.y, f.w / 2 + 6, f.h / 2 + 6, 0, 0, Math.PI * 2);
          g.fill();
        }
        // emoji label + cut dots
        g.font = '26px sans-serif';
        g.textAlign = 'center';
        g.fillText(f.ing.emoji, f.x, f.y - f.h / 2 - 16);
        g.font = '600 12px Fredoka, sans-serif';
        g.fillStyle = '#8a6a4e';
        g.fillText(f.cuts.length ? `${f.cuts.length} cut${f.cuts.length > 1 ? 's' : ''}` : 'swipe to slice', f.x, f.y + f.h / 2 + 22);
      }
      // live stroke trail
      if (stroke && stroke.length > 1) {
        g.strokeStyle = 'rgba(255,255,255,0.9)';
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(stroke[0].x, stroke[0].y);
        for (const s of stroke) g.lineTo(s.x, s.y);
        g.stroke();
      }
    },
  };
}

/* ============================== STIR ============================== */
function stirGame(ctx) {
  const { g } = ctx;
  const st = { lastA: null, lastT: 0, dir: 0, turns: 0, radT: 0, radN: 0, spdT: 0, spdN: 0, pts: [], splashes: [], phase: 0 };
  let cx = 0, cy = 0, R = 0;

  function center() { cx = ctx.W / 2; cy = ctx.H * 0.5; R = Math.min(ctx.W, ctx.H) * 0.27; }
  center();

  return {
    down(p) {
      const r = Math.hypot(p.x - cx, p.y - cy);
      if (r > R * 0.35 && r < R * 1.7) { st.lastA = Math.atan2(p.y - cy, p.x - cx); st.lastT = performance.now(); st.dir = 0; }
    },
    move(p) {
      if (st.lastA === null) return;
      const dx = p.x - cx, dy = p.y - cy;
      const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), now = performance.now();
      let da = a - st.lastA;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) < 1.4) {
        if (!st.dir && Math.abs(da) > 0.02) st.dir = Math.sign(da);
        if (st.dir && Math.sign(da) === st.dir) { st.turns += Math.abs(da) / (Math.PI * 2); st.phase += da; }
        else if (st.dir && Math.abs(da) > 0.04) st.dir = Math.sign(da);
        const dtMs = Math.max(12, now - st.lastT);
        const speed = Math.abs(da) / (dtMs / 1000);
        if (Math.abs(da) > 0.015) {
          st.radT += Math.abs(r - R); st.radN++;
          st.spdT += speed; st.spdN++;
          if (speed > 6 && st.splashes.length < 40) {
            st.splashes.push({ x: p.x, y: p.y, vx: dx / r * 140, vy: dy / r * 140 - 60, life: 0.5 });
          }
        }
      }
      st.lastA = a; st.lastT = now;
      st.pts.push({ x: p.x, y: p.y });
      if (st.pts.length > 90) st.pts.shift();
      if (st.turns >= 1.5) this.enableDone(true);
    },
    up() { st.lastA = null; },
    complete() {
      const avgSpeed = st.spdN ? st.spdT / st.spdN : 2.2;
      const avgRad = st.radN ? st.radT / st.radN : 0;
      const pace = Math.max(45, 100 - Math.abs(avgSpeed - 2.4) * 18);
      const path = Math.max(50, 100 - avgRad * 0.7);
      this.finish(pace * 0.55 + path * 0.45);
    },
    draw(t, dt) {
      const { W, H } = ctx;
      center();
      // bowl
      g.fillStyle = '#8f7250';
      g.beginPath(); g.ellipse(cx, cy + R * 0.14, R * 1.5, R * 1.18, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8d5b5';
      g.beginPath(); g.ellipse(cx, cy, R * 1.42, R * 1.05, 0, 0, Math.PI * 2); g.fill();
      // mixture — deepens in color as it comes together
      const prog = Math.min(1, st.turns / 1.5);
      g.fillStyle = mixCss(0xcdb783, 0xb59a55, prog);
      g.beginPath(); g.ellipse(cx, cy, R * 1.18, R * 0.85, 0, 0, Math.PI * 2); g.fill();
      // swirl streaks rotate with your motion
      g.strokeStyle = 'rgba(255,244,214,0.75)';
      g.lineWidth = 6;
      g.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a0 = st.phase + (k * Math.PI * 2) / 3;
        g.beginPath();
        g.ellipse(cx, cy, R * 0.8, R * 0.56, 0, a0, a0 + 1.4);
        g.stroke();
      }
      // guide ring + progress arc
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 2;
      g.setLineDash([4, 8]);
      g.beginPath(); g.ellipse(cx, cy, R, R * 0.72, 0, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      g.strokeStyle = '#6f9e57';
      g.lineWidth = 7;
      g.beginPath(); g.ellipse(cx, cy, R * 1.42, R * 1.05, 0, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke();
      // splash drops when you whip too fast
      for (const s of st.splashes) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt; s.life -= dt;
        if (s.life > 0) { g.fillStyle = `rgba(205,183,131,${Math.min(1, s.life * 2)})`; g.beginPath(); g.arc(s.x, s.y, 4, 0, Math.PI * 2); g.fill(); }
      }
      st.splashes = st.splashes.filter((s) => s.life > 0);
      // trail + spoon at fingertip
      if (st.pts.length > 1) {
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(st.pts[0].x, st.pts[0].y);
        for (const q of st.pts) g.lineTo(q.x, q.y);
        g.stroke();
      }
      const last = st.pts[st.pts.length - 1] || { x: cx, y: cy - R };
      g.strokeStyle = '#9a7a52'; g.lineWidth = 8;
      g.beginPath(); g.moveTo(last.x + 26, last.y + 40); g.lineTo(last.x, last.y); g.stroke();
      g.fillStyle = '#b08c60';
      g.beginPath(); g.ellipse(last.x, last.y, 9, 13, 0.4, 0, Math.PI * 2); g.fill();
      // % label
      g.font = '700 16px Fredoka, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#6a5238';
      g.fillText(`${Math.min(100, Math.round(prog * 100))}% mixed`, cx, cy + R * 1.45);
    },
  };
}

/* ============================== BOIL (simmer control) ============================== */
function boilGame(ctx) {
  const { g } = ctx;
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
      // liquid: cool blue → simmering jade → scorched murk
      const lq = st.temp < BAND[0]
        ? mixCss(0x7fb3c9, 0x74b89b, st.temp / BAND[0])
        : st.temp <= 0.93
          ? mixCss(0x74b89b, 0x9a9558, (st.temp - BAND[0]) / (0.93 - BAND[0]))
          : mixCss(0x9a9558, 0x6e5238, Math.min(1, (st.temp - 0.93) / 0.12));
      g.fillStyle = lq;
      const slosh = st.temp > BAND[1] ? Math.sin(t * 12) * (st.temp - BAND[1]) * 14 : 0;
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
          g.fillStyle = `rgba(230,245,250,${Math.min(0.7, b.life)})`;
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
      g.fillText(`gentle simmer ${Math.min(NEED, st.inZone).toFixed(1)}s / ${NEED}s`, pot.x, py + 32);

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
  const { g } = ctx;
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
      // toast darkens with time: pale → golden → burnt
      const col = st.t < BAND[0]
        ? mixCss(0xf0dfa8, 0xd9b070, st.t / BAND[0])
        : st.t < BAND[1]
          ? mixCss(0xd9b070, 0xc07a34, (st.t - BAND[0]) / (BAND[1] - BAND[0]))
          : mixCss(0xc07a34, 0x4e2c18, Math.min(1, (st.t - BAND[1]) / (1 - BAND[1])));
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
function mixCss(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return `rgb(${Math.round(ar + (br - ar) * t)},${Math.round(ag + (bg - ag) * t)},${Math.round(ab + (bb - ab) * t)})`;
}
