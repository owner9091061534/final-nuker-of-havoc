// The background picture slowly follows the mouse; CSS adds the idle drift.
const layer = document.querySelector('.wallpaper .follow');
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce-motion');
let tx = 0, ty = 0, x = 0, y = 0, running = false;

function step() {
  x += (tx - x) * 0.025;   // smaller = slower, softer follow
  y += (ty - y) * 0.025;
  layer.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  running = Math.abs(tx - x) > 0.1 || Math.abs(ty - y) > 0.1;
  if (running) requestAnimationFrame(step);
}

addEventListener('pointermove', (e) => {
  if (!layer || still()) return;
  tx = (e.clientX / innerWidth - 0.5) * 28;
  ty = (e.clientY / innerHeight - 0.5) * 18;
  if (!running) { running = true; requestAnimationFrame(step); }
});
