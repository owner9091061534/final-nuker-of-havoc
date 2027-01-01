import { BRAND } from './brand.js';
// Tiny DOM toolkit: element builder, icons, toast, modal, menu, formatting. No dependencies.
export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style') for (const [p, val] of Object.entries(v)) node.style.setProperty(p, val);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return node;
}

function svg(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstChild;
}

const P = {
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7z"/><path d="M5 20h14"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  bot: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M9.9 4.2A10 10 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 8 10 8a10 10 0 0 0 5.4-1.6"/><path d="M2 2l20 20"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V6M17 16v-8"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  up: '<path d="m5 12 7-7 7 7M12 19V5"/>',
  'sign-in': '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5M15 12H3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  upload: '<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
};

export function icon(name, size = 20) {
  return svg(`<svg class="ico" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`);
}

export function badge(size = 22) {
  return svg(`<svg class="badge" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" aria-label="Verified"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M7 12.4l3.2 3.1L17 8.8" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
}

export function logo(size = 52) {
  return el('img', { class: 'logo', src: BRAND.logo, width: String(size), height: String(size), alt: '', 'data-logo': '', draggable: 'false' });
}

export function orbit() {
  return svg('<svg class="orbit" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" fill="none" aria-hidden="true"><ellipse cx="200" cy="100" rx="190" ry="62" transform="rotate(-18 200 100)" stroke="url(#o)" stroke-width="2"/><defs><linearGradient id="o" x1="0" x2="1"><stop offset="0" stop-color="#fad1d7" stop-opacity="0"/><stop offset=".5" stop-color="#f8596e"/><stop offset="1" stop-color="#fad1d7" stop-opacity="0"/></linearGradient></defs></svg>');
}

// ---------------------------------------------------------------- feedback
export function toast(message, kind = '') {
  const t = el('div', { class: `toast ${kind}`, role: 'status', text: message });
  document.getElementById('toasts').append(t);
  setTimeout(() => { t.style.setProperty('opacity', '0'); t.style.setProperty('transition', 'opacity .3s'); setTimeout(() => t.remove(), 320); }, 4200);
}

export function modal({ title, body, actions = [], dismissible = true, className = '' }) {
  const root = document.getElementById('modal-root');
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape' && dismissible) close(); };
  // a.onClick returning exactly `false` means "validation failed, keep the modal open" (see presetEditor.save());
  // any other result - including no onClick at all, like a plain "Close" button - closes the modal normally.
  const btns = actions.map((a) => el('button', { class: `btn ${a.kind || ''}`, onClick: async () => { const keep = a.onClick ? await a.onClick(ctl) : undefined; if (keep !== false) close(); } }, a.label));
  const box = el('div', { class: `modal ${className}`, role: 'dialog', 'aria-modal': 'true' },
    title && el('h3', { text: title }), typeof body === 'string' ? el('p', { text: body }) : body, btns.length ? el('div', { class: 'actions' }, btns) : null);
  const overlay = el('div', { class: 'overlay', onClick: (e) => { if (e.target === overlay && dismissible) close(); } }, box);
  const ctl = { close, box };
  root.append(overlay);
  document.addEventListener('keydown', onKey);
  setTimeout(() => (box.querySelector('input') || box.querySelector('.btn.primary') || box.querySelector('.btn'))?.focus(), 30);
  return ctl;
}

export function popMenu(anchor, items) {
  document.querySelectorAll('.menu.pop').forEach((m) => m.remove());
  const r = anchor.getBoundingClientRect();
  const menu = el('div', { class: 'menu pop', style: { position: 'fixed', top: `${r.bottom + 8}px`, left: `${Math.max(12, Math.min(r.left, window.innerWidth - 240))}px`, 'z-index': '60' } },
    items.map((it) => el('button', { class: it.kind || '', onClick: () => { menu.remove(); it.onClick(); } }, it.icon && icon(it.icon, 17), it.label)));
  document.body.append(menu);
  const off = (e) => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('mousedown', off, true); } };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
  return menu;
}

// ---------------------------------------------------------------- formatting
const full = new Intl.NumberFormat('en');
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const fmtNum = (n) => (n == null ? '—' : n >= 10000 ? compact.format(n) : full.format(n));
export const fmtFull = (n) => (n == null ? '—' : full.format(n));

export function timeAgo(ts, now = Date.now() / 1000) {
  const s = Math.max(0, Math.round(now - ts));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]).join('').toUpperCase() || '?';
}

export function avatar(url, name, size = 48) {
  const box = el('div', { class: 'avatar', style: { width: `${size}px`, height: `${size}px`, 'font-size': `${Math.round(size * .36)}px` } });
  if (url) {
    const img = el('img', { src: url, alt: '', draggable: 'false' });
    img.addEventListener('error', () => { img.remove(); box.textContent = initials(name); });
    box.append(img);
  } else box.textContent = initials(name);
  return box;
}

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function countUp(node, to, fmt = fmtNum, ms = 900) {
  if (to == null) { node.textContent = '—'; return; }
  const from = Number(node.dataset.v ?? 0);
  node.dataset.v = String(to);
  if (reduce() || from === to) { node.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    node.textContent = fmt(Math.round(from + (to - from) * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
