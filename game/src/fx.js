// Game feel: particles, floating numbers, screen shake, synthesized sound.
// Tiers follow the game-feel skill: small (hover/play), medium (hit),
// large (heavy hit, victory). Everything returns to rest; shake decays
// on real time and honours prefers-reduced-motion.

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let canvas, ctx, particles = [], raf = 0, trauma = 0, lastT = 0;

export function initFx() {
  canvas = document.getElementById('fx');
  ctx = canvas.getContext('2d');
  const fit = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  fit();
  addEventListener('resize', fit);
}

export function burst(x, y, colors, count = 18, speed = 5) {
  if (reduced) count = Math.min(count, 4);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random()) * speed;
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.2,
      life: 1, decay: 0.014 + Math.random() * 0.02,
      size: 2.5 + Math.random() * 5,
      color: colors[i % colors.length],
    });
  }
  if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
}

export function addTrauma(amount) {
  trauma = Math.min(1, trauma + amount);
  if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles = particles.filter((p) => p.life > 0);
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.life -= p.decay;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.1, p.size * p.life), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const stage = document.getElementById('stage');
  if (trauma > 0 && !reduced) {
    const shake = trauma * trauma * 16;
    const t = now / 16;
    stage.style.transform =
      `translate(${Math.sin(t * 1.7) * shake}px, ${Math.cos(t * 2.3) * shake * 0.7}px)`;
    trauma = Math.max(0, trauma - dt * 2.4);
    if (trauma === 0) stage.style.transform = '';
  }
  raf = particles.length || trauma > 0 ? requestAnimationFrame(tick) : 0;
}

export function floatNumber(x, y, text, color) {
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

export function centerOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// ---- synthesized sound: no audio files, pure WebAudio ----
let audio = null, soundOn = true;
export function setSound(on) { soundOn = on; }
export function soundEnabled() { return soundOn; }

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* audio is decoration; never break the game */ }
}

export const sfx = {
  deal() { tone(520, 0.09, 'triangle', 0.07, 880); },
  play() { tone(660, 0.12, 'triangle', 0.12, 990); },
  hit(big = false) {
    tone(big ? 90 : 140, big ? 0.34 : 0.2, 'sawtooth', big ? 0.24 : 0.15, 55);
    tone(220, 0.12, 'square', 0.06, 110);
  },
  block() { tone(340, 0.16, 'sine', 0.14, 520); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.1, null, i * 0.09)); },
  resonance() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.07)); },
  hurt() { tone(180, 0.28, 'sawtooth', 0.2, 70); },
  victory() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'sine', 0.14, null, i * 0.2)); },
};
