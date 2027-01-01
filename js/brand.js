// One place for every name and the logo. Changed from Settings > Portal identity, saved on this device.
const KEY = 'kx.brand';
export const DEFAULTS = { name: "Kyzex's Portal", appName: "Kyzex's Portal", owner: 'Kyzex', logo: '' };
export const DEFAULT_LOGO = 'assets/logo.png';

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
let saved = load();

export const BRAND = {
  get name() { return saved.name; },
  get app() { return saved.appName; },
  get appName() { return saved.appName; },
  get owner() { return saved.owner; },
  get fallbackOwner() { return saved.owner; },
  get logo() { return saved.logo || DEFAULT_LOGO; },
  // the portal name is shown as two parts: everything before the last word, then the last word
  get portalA() { const w = saved.name.trim().split(/\s+/); return w.length > 1 ? w.slice(0, -1).join(' ') : saved.name; },
  get portalB() { const w = saved.name.trim().split(/\s+/); return w.length > 1 ? w[w.length - 1] : ''; },
  tagline: 'Your Gateway to a Smarter Tomorrow',
  footer: 'Secure & Trusted Access',
};

// Updates everything already on screen, so nothing needs a restart or a new sign-in.
export function paintBrand() {
  const text = { portalA: BRAND.portalA, portalB: BRAND.portalB, appName: BRAND.appName, owner: BRAND.owner };
  document.querySelectorAll('[data-brand]').forEach((n) => { n.textContent = text[n.dataset.brand] ?? n.textContent; });
  document.querySelectorAll('img[data-logo]').forEach((n) => { n.src = BRAND.logo; });
  document.title = BRAND.appName;
}

export function saveBrand(changes) {
  const next = { ...saved, ...changes };
  for (const k of ['name', 'appName', 'owner']) next[k] = String(next[k] || '').trim() || DEFAULTS[k];
  localStorage.setItem(KEY, JSON.stringify(next));
  saved = next;
  paintBrand();
}
