import { look, theme, onLook, applyLook } from './theme.js';
import { BRAND, paintBrand } from './brand.js';

const canvas = document.querySelector('canvas.particles');
const g = canvas.getContext('2d');
let dots = [], kind = '', frame = 0, last = 0;
const rand = (a, b) => a + Math.random() * (b - a);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce-motion');
const COUNT = { stars: 170, embers: 80, snow: 130, fireflies: 45, bubbles: 40 };

function make() {
  const d = { x: rand(0, innerWidth), y: rand(0, innerHeight), p: rand(0, 6.28), v: rand(0.4, 1) };
  d.r = { stars: rand(0.5, 1.9), embers: rand(1, 2.8), snow: rand(1, 3.2), fireflies: rand(1.5, 3), bubbles: rand(4, 14) }[kind];
  return d;
}

function draw(now) {
  const dt = Math.min(50, now - last || 16) / 16; last = now;
  const w = innerWidth, h = innerHeight, hue = theme().hue, move = still() ? 0 : dt;
  g.clearRect(0, 0, w, h);
  for (const d of dots) {
    d.p += 0.02 * d.v * move;
    let alpha = 1, color = `hsl(${hue} 100% 70%)`;
    if (kind === 'stars') { alpha = 0.35 + 0.65 * Math.abs(Math.sin(d.p)); color = `hsl(${hue} 80% 92%)`; d.x -= 0.04 * d.v * move; }
    if (kind === 'embers') { d.y -= 0.9 * d.v * move; d.x += Math.sin(d.p) * 0.4 * move; alpha = Math.max(0.15, d.y / h); }
    if (kind === 'snow') { d.y += 0.8 * d.v * move; d.x += Math.sin(d.p) * 0.5 * move; color = '#ffffff'; }
    if (kind === 'fireflies') { d.x += Math.cos(d.p * 0.7) * 0.6 * move; d.y += Math.sin(d.p) * 0.45 * move; alpha = 0.3 + 0.7 * Math.abs(Math.sin(d.p * 1.6)); color = `hsl(${(hue + 40) % 360} 100% 72%)`; }
    if (kind === 'bubbles') { d.y -= 0.5 * d.v * move; d.x += Math.sin(d.p) * 0.3 * move; }
    d.x = (d.x + w) % w; d.y = (d.y + h) % h;
    g.globalAlpha = alpha; g.fillStyle = g.strokeStyle = g.shadowColor = color;
    g.shadowBlur = kind === 'bubbles' ? 0 : d.r * 4;
    g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.2832);
    if (kind === 'bubbles') { g.lineWidth = 1.2; g.stroke(); } else g.fill();
  }
  frame = kind === 'none' ? 0 : requestAnimationFrame(draw);
}

function size() {
  const k = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * k; canvas.height = innerHeight * k;
  g.setTransform(k, 0, 0, k, 0, 0);
}

function sync() {
  canvas.style.setProperty('opacity', String(look.particleOpacity / 100));
  if (kind !== look.particles) {
    kind = look.particles in COUNT ? look.particles : 'none';
    dots = Array.from({ length: COUNT[kind] || 0 }, make);
  }
  if (!frame) frame = requestAnimationFrame(draw);
}

// the desktop window's own title bar, taskbar icon and colour (not available in a phone's browser)
let sent = '';
export async function syncWindow() {
  if (!window.kbu?.brand) return;
  const img = new Image();
  img.src = BRAND.logo;
  try { await img.decode(); } catch { return; }
  const c = document.createElement('canvas'); c.width = c.height = 256;
  c.getContext('2d').drawImage(img, 0, 0, 256, 256);
  const msg = { title: BRAND.appName, icon: c.toDataURL('image/png'), bar: theme().bar };
  if (JSON.stringify(msg) !== sent) { sent = JSON.stringify(msg); window.kbu.brand(msg); }
}

addEventListener('resize', size);
size();
onLook(sync); onLook(syncWindow);
applyLook(); paintBrand();
