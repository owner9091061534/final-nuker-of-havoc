// Messaging plugins: a .txt file is a ready message, a .js file builds one from what you typed.
// A .js plugin runs in a Web Worker: it gets no token and no browser storage, it only returns what to send.
import { el, toast } from './ui.js';

const KEY = 'kx.plugins';
const MAX_BYTES = 100 * 1024;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };

const RUNNER = `
;self.onmessage = async (e) => {
  try {
    if (typeof run !== 'function') throw new Error('The plugin needs: export function run({ text }) { ... }');
    const title = typeof name === 'string' ? name : '';
    const out = e.data.check ? null : await run(e.data);
    postMessage({ ok: true, title, out });
  } catch (err) { postMessage({ ok: false, error: String(err && err.message || err) }); }
};`;

function inWorker(code, data) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([code, RUNNER], { type: 'text/javascript' }));
    const worker = new Worker(url, { type: 'module' });
    const done = (fn, value) => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); fn(value); };
    const timer = setTimeout(() => done(reject, new Error('The plugin took longer than 5 seconds.')), 5000);
    worker.onmessage = (e) => (e.data.ok ? done(resolve, e.data) : done(reject, new Error(e.data.error)));
    worker.onerror = (e) => { e.preventDefault(); done(reject, new Error(e.message || 'The plugin has a code error.')); };
    worker.postMessage(data);
  });
}

const describe = (m) => (typeof m === 'string' ? m : [m?.content, ...(m?.embeds || []).flatMap((x) => [x.title && `▌ ${x.title}`,
  x.description, ...(x.fields || []).map((f) => `${f.name}: ${f.value}`)])].filter(Boolean).join('\n'));

export function pluginBox(textarea) {
  const select = el('select');
  const file = el('input', { type: 'file', accept: '.js,.txt', style: { display: 'none' } });
  const preview = el('pre', { style: { display: 'none', 'white-space': 'pre-wrap', margin: '0', padding: '12px 14px', border: '1px solid var(--line)', 'border-radius': '12px', font: '13px/1.5 inherit' } });
  const current = () => load().find((p) => p.file === select.value);

  function paint(chosen = select.value) {
    select.replaceChildren(el('option', { value: '', text: 'No plugin (plain message)' }), ...load().map((p) => el('option', { value: p.file, text: p.title })));
    select.value = load().some((p) => p.file === chosen) ? chosen : '';
    removeBtn.disabled = previewBtn.disabled = !select.value;
    preview.style.setProperty('display', 'none');
  }

  // the messages the chosen plugin wants to send, or null when no plugin is chosen
  async function messages() {
    const p = current();
    if (!p) return null;
    const text = textarea.value.trim();
    if (p.kind === 'txt') return [p.code.replaceAll('{text}', () => text)];
    const { out } = await inWorker(p.code, { text });
    const list = (Array.isArray(out) ? out : [out]).filter(Boolean);
    if (!list.length) throw new Error('The plugin returned nothing. Type the text it expects.');
    return list;
  }

  const addBtn = el('button', { class: 'btn small', type: 'button', onClick: () => file.click() }, 'Add plugin');
  const previewBtn = el('button', { class: 'btn small', type: 'button', onClick: async () => {
    try { preview.textContent = (await messages()).map(describe).join('\n\n'); preview.style.setProperty('display', 'block'); }
    catch (e) { toast(e.message, 'err'); }
  } }, 'Preview');
  const removeBtn = el('button', { class: 'btn small danger', type: 'button', onClick: () => {
    localStorage.setItem(KEY, JSON.stringify(load().filter((p) => p.file !== select.value)));
    paint(''); toast('Plugin removed', 'ok');
  } }, 'Remove');

  file.addEventListener('change', async () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    try {
      const kind = f.name.toLowerCase().endsWith('.js') ? 'js' : f.name.toLowerCase().endsWith('.txt') ? 'txt' : null;
      if (!kind) throw new Error('Only .js or .txt plugins work here (.py needs the desktop app).');
      if (f.size > MAX_BYTES) throw new Error('That plugin file is too large.');
      const code = await f.text();
      const title = (kind === 'js' && (await inWorker(code, { check: true })).title) || f.name.replace(/\.\w+$/, '');
      localStorage.setItem(KEY, JSON.stringify([...load().filter((p) => p.file !== f.name), { file: f.name, title, kind, code }]));
      paint(f.name); toast(`Plugin added: ${title}`, 'ok');
    } catch (e) { toast(e.message, 'err'); }
  });
  select.addEventListener('change', () => paint());
  textarea.addEventListener('input', () => preview.style.setProperty('display', 'none'));

  const node = el('div', { class: 'field' }, el('label', { text: 'Plugin' }), el('div', { class: 'input' }, select),
    el('div', { style: { display: 'flex', gap: '8px', 'flex-wrap': 'wrap', margin: '8px 0' } }, addBtn, previewBtn, removeBtn), file, preview);
  paint();
  return { node, messages, active: () => !!current() };
}
