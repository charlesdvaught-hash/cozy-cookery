// Tiny WebAudio synth for all sound effects — no audio assets needed.

let ctx = null;
let master = null;
let sizzle = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.45;
    master.connect(ctx.destination);
  } catch (e) {
    ctx = null;
  }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.45;
}

export function isMuted() {
  return muted;
}

function tone({ f = 440, t = 0.15, type = 'sine', v = 0.2, delay = 0, slide = null }) {
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, now);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, now + t);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(v, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + t);
  o.connect(g);
  g.connect(master);
  o.start(now);
  o.stop(now + t + 0.05);
}

function noiseBurst({ t = 0.1, v = 0.2, delay = 0, freq = 1200, q = 0.8 }) {
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * t));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = v;
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(now);
}

export const sfx = {
  click() { tone({ f: 600, t: 0.06, type: 'triangle', v: 0.15 }); },
  pop() { tone({ f: 500, t: 0.09, type: 'sine', v: 0.22, slide: 900 }); },
  chop() { noiseBurst({ t: 0.07, v: 0.3, freq: 1800 }); tone({ f: 220, t: 0.05, type: 'square', v: 0.08 }); },
  ding() { tone({ f: 1046, t: 0.35, type: 'sine', v: 0.2 }); tone({ f: 1568, t: 0.4, type: 'sine', v: 0.12, delay: 0.02 }); },
  coin() { tone({ f: 988, t: 0.08, type: 'square', v: 0.1 }); tone({ f: 1319, t: 0.22, type: 'square', v: 0.1, delay: 0.07 }); },
  happy() { [523, 659, 784].forEach((f, i) => tone({ f, t: 0.14, type: 'triangle', v: 0.16, delay: i * 0.07 })); },
  sad() { tone({ f: 392, t: 0.2, type: 'triangle', v: 0.16 }); tone({ f: 330, t: 0.3, type: 'triangle', v: 0.16, delay: 0.14 }); },
  perfect() { [784, 988, 1175, 1568].forEach((f, i) => tone({ f, t: 0.16, type: 'sine', v: 0.16, delay: i * 0.05 })); },
  startSizzle() {
    if (!ctx || sizzle) return;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 3200;
    f.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.3);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start();
    sizzle = { src, g };
  },
  stopSizzle() {
    if (!sizzle) return;
    const s = sizzle;
    sizzle = null;
    s.g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    setTimeout(() => { try { s.src.stop(); } catch (e) { /* already stopped */ } }, 300);
  },
};
