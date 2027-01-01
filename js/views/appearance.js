// Settings cards: theme, particles, and the portal's name and logo.
import { el, toast, modal } from '../ui.js';
import { THEMES, PARTICLES, look, setLook } from '../theme.js';
import { BRAND, saveBrand, DEFAULTS } from '../brand.js';
import { syncWindow } from '../particles.js';

const card = (title, ...children) => el('div', { class: 'card note-card', style: { 'max-width': '720px' } }, el('h3', { text: title }), ...children);
const field = (label, control) => el('div', { class: 'field' }, el('label', { text: label }), control);

function slider(label, key) {
  const out = el('b', { text: `${look[key]}%` });
  const input = el('input', { type: 'range', class: 'kx-range', min: '0', max: '100', value: String(look[key]) });
  input.addEventListener('input', () => { out.textContent = `${input.value}%`; setLook({ [key]: Number(input.value) }); });
  return el('div', { class: 'field' }, el('label', {}, `${label}: `, out), input);
}

export function appearanceCard() {
  const themes = el('div', { class: 'kx-themes' });
  const paint = () => themes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === look.theme));
  for (const t of THEMES) {
    themes.append(el('button', { type: 'button', class: 'kx-theme', 'data-id': t.id, onClick: () => { setLook({ theme: t.id }); paint(); } },
      el('i', { class: `kx-swatch ${t.id}` }), el('span', { text: t.label })));
  }
  paint();
  const select = el('select', {}, ...PARTICLES.map(([value, text]) => el('option', { value, text })));
  select.value = look.particles;
  select.addEventListener('change', () => setLook({ particles: select.value }));
  return card('Theme', themes,
    field('Background particles', el('div', { class: 'input' }, select)),
    slider('Particle opacity', 'particleOpacity'),
    slider('Background picture opacity', 'pictureOpacity'));
}

// any picture becomes a small square PNG, so it fits in storage
async function squareLogo(file) {
  const bmp = await createImageBitmap(file);
  const n = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  c.getContext('2d').drawImage(bmp, (bmp.width - n) / 2, (bmp.height - n) / 2, n, n, 0, 0, 256, 256);
  return c.toDataURL('image/png');
}

export function identityCard() {
  const input = (value) => el('input', { value, maxlength: '40' });
  const name = input(BRAND.name), app = input(BRAND.appName), owner = input(BRAND.owner);
  const preview = el('img', { class: 'logo', src: BRAND.logo, width: '64', height: '64', alt: '', 'data-logo': '' });
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
  const save = (changes, message) => {
    try { saveBrand(changes); syncWindow(); toast(message, 'ok'); }
    catch { toast('Could not save that on this device.', 'err'); }
  };
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    try { save({ logo: await squareLogo(file.files[0]) }, 'Logo changed.'); }
    catch { toast('That file could not be read as a picture.', 'err'); }
    file.value = '';
  });
  return card('Portal identity',
    field('Portal name', el('div', { class: 'input' }, name)),
    field('Browser tab name', el('div', { class: 'input' }, app)),
    field('Owner name', el('div', { class: 'input' }, owner)),
    el('div', { style: { display: 'flex', gap: '14px', 'align-items': 'center', 'flex-wrap': 'wrap' } }, preview, field('Logo', file)),
    el('div', { style: { display: 'flex', gap: '10px', 'flex-wrap': 'wrap' } },
      el('button', { class: 'btn primary', onClick: () => save({ name: name.value, appName: app.value, owner: owner.value }, 'Saved.') }, 'Save names'),
      el('button', { class: 'btn', onClick: () => { name.value = DEFAULTS.name; app.value = DEFAULTS.appName; owner.value = DEFAULTS.owner; save(DEFAULTS, 'Back to the defaults.'); } }, 'Reset')),
    el('p', { style: { color: 'var(--muted)', 'font-size': '13px' }, text: 'Changes show at once inside the app.' }));
}

// Quick rename from the menu under the owner's name, available on any page.
export function renameDialog() {
  const input = (value) => el('input', { value, maxlength: '40' });
  const owner = input(BRAND.owner), name = input(BRAND.name);
  modal({ title: 'Change name',
    body: el('div', { style: { display: 'grid', gap: '12px' } },
      field('Your name', el('div', { class: 'input' }, owner)),
      field('Portal name', el('div', { class: 'input' }, name))),
    actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: () => {
      // the window title follows the portal name unless it was given its own in Settings
      const appName = BRAND.appName === BRAND.name ? name.value : BRAND.appName;
      try { saveBrand({ owner: owner.value, name: name.value, appName }); syncWindow(); toast('Name changed.', 'ok'); }
      catch { toast('Could not save that on this device.', 'err'); return false; }
    } }] });
}
