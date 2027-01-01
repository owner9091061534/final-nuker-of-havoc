import { el, icon, logo, orbit } from '../ui.js';
import { api, setToken } from '../api.js';
import { BRAND } from '../brand.js';

export function loginView({ onSuccess, info }) {
  const input = el('input', { type: 'password', name: 'token', placeholder: 'Paste your bot token', autocomplete: 'off', spellcheck: 'false' });
  const eye = el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Show token', onClick: () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'eye' : 'eye-off', 19));
  } }, icon('eye-off', 19));
  const remember = el('input', { type: 'checkbox' });
  const banner = el('div');
  const signIn = el('button', { class: 'btn primary', type: 'button' }, icon('sign-in', 19), 'Open Portal');

  async function submit(value, keep) {
    banner.replaceChildren();
    if (!value) return banner.replaceChildren(el('div', { class: 'banner err' }, 'Paste your bot token.'));
    signIn.disabled = true; signIn.replaceChildren(el('span', { class: 'spinner' }), 'Connecting…');
    try {
      const res = await api('/api/login', { method: 'POST', body: { token: value, remember: keep } });
      setToken(res.token); input.value = '';
      onSuccess(res);
    } catch (e) {
      banner.replaceChildren(el('div', { class: 'banner err' }, e.message));
      signIn.disabled = false; signIn.replaceChildren(icon('sign-in', 19), 'Open Portal');
    }
  }
  signIn.addEventListener('click', () => submit(input.value.trim(), remember.checked));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') signIn.click(); });

  const card = el('div', { class: 'access' }, el('section', {},
    el('span', { class: 'tag', text: 'BOT ACCESS' }), el('h2', { text: 'Bot Token' }),
    el('p', { class: 'sub', text: 'From the Discord Developer Portal. Only someone with the token can get in.' }),
    el('div', { class: 'field' }, el('div', { class: 'input' }, icon('key', 18), input, eye)), banner,
    el('label', { class: 'check' }, remember, 'Remember on this device (only on your own device)'), signIn));

  const root = el('div', { class: 'login' }, el('div', { class: 'veil' }),
    el('div', { class: 'login-wrap' },
      el('div', { class: 'brand-mark' }, orbit(), logo(96)),
      el('h1', { class: 'login-title' }, el('span', { class: 'a', text: BRAND.portalA, 'data-brand': 'portalA' }), el('span', { class: 'b', text: BRAND.portalB, 'data-brand': 'portalB' })),
      el('div', { class: 'tagline', text: BRAND.tagline }), card,
      el('div', { class: 'login-foot' }, icon('lock', 15), `${BRAND.appName} · v${info.version} · ${BRAND.footer}`)));
  // a reload in the same tab, or a remembered device, signs straight back in
  if (window.kbu.hasSavedToken()) submit(window.kbu.savedToken(), !!localStorage.getItem('kx.token'));
  return { el: root, destroy: () => {} };
}
