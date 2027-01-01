// Theme, background particles and picture strength. Saved on this device.
const KEY = 'kx.look';
export const THEMES = [
  { id: 'neon', label: 'Neon', hue: 352, bar: '#140104' },
  { id: 'starlight', label: 'Star Light', hue: 252, bar: '#0b0a1c' },
  { id: 'midnight', label: 'Midnight Blue', hue: 218, bar: '#040b1c' },
  { id: 'emerald', label: 'Emerald Forest', hue: 150, bar: '#03130b' },
  { id: 'sunset', label: 'Sunset', hue: 22, bar: '#1c0a10' },
  { id: 'bloodmoon', label: 'Blood Moon', hue: 2, bar: '#0c0000' },
];
export const PARTICLES = [
  ['none', 'None'], ['stars', 'Stars'], ['embers', 'Embers'], ['snow', 'Snow'], ['fireflies', 'Fireflies'], ['bubbles', 'Bubbles'],
];
const DEFAULTS = { theme: 'neon', particles: 'embers', particleOpacity: 60, pictureOpacity: 24 };

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
export const look = load();
export const theme = () => THEMES.find((t) => t.id === look.theme) || THEMES[0];
const listeners = [];
export const onLook = (fn) => listeners.push(fn);

export function applyLook() {
  const root = document.documentElement;
  root.dataset.theme = theme().id;
  root.style.setProperty('--wall', String(look.pictureOpacity / 100));
  listeners.forEach((fn) => fn());
}
export function setLook(changes) {
  Object.assign(look, changes);
  localStorage.setItem(KEY, JSON.stringify(look));
  applyLook();
}
