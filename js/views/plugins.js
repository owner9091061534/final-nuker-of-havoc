// Plugins page: add a .js or .txt plugin and use it right here.
import { el, icon, toast } from '../ui.js';
import { api } from '../api.js';
import { pluginBox } from '../plugins.js';
import { trackJob } from './jobrunner.js';

export function pluginsPage(ctx) {
  const textarea = el('textarea', { placeholder: 'Text for the plugin…', rows: '4', maxlength: '2000',
    style: { width: '100%', resize: 'vertical', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: '14px', padding: '14px 16px', color: 'var(--text)', font: '14px/1.5 inherit' } });
  const plugin = pluginBox(textarea);
  const channel = el('select', {}, el('option', { value: '', text: 'Choose a channel' }));
  const ping = el('input', { type: 'checkbox' });
  const result = el('div');
  const sendBtn = el('button', { class: 'btn primary' }, icon('send', 18), 'Send');

  sendBtn.addEventListener('click', async () => {
    result.replaceChildren();
    if (!plugin.active()) return toast('Add or choose a plugin first.', 'err');
    if (!channel.value) return toast('Choose a channel.', 'err');
    sendBtn.disabled = true;
    try {
      const messages = await plugin.messages();
      const { jobId } = await api(`/api/guilds/${ctx.guildId}/message`, { method: 'POST', body: { channelId: channel.value, messages, allowMentions: ping.checked } });
      const d = await trackJob(jobId, () => {});
      result.replaceChildren(el('div', { class: `banner ${d.status === 'done' ? 'info' : 'err'}` }, d.status === 'done' ? `Sent to #${d.result.channel}.` : d.error));
    } catch (e) { result.replaceChildren(el('div', { class: 'banner err' }, e.message)); }
    sendBtn.disabled = false;
  });

  (async () => {
    try {
      if (!ctx.guildId) throw new Error('Select a server on the Dashboard first.');
      const { channels } = await api(`/api/guilds/${ctx.guildId}/channels`);
      channel.append(...channels.filter((c) => c.type === 'text' || c.type === 'news').map((c) => el('option', { value: c.id, text: `#${c.name}` })));
    } catch (e) { toast(e.message, 'err'); }
  })();

  return { el: el('div', { class: 'dash' },
    el('div', { class: 'card note-card', style: { 'max-width': '720px' } },
      el('h3', { text: 'Use a plugin' }),
      el('p', { text: 'Add a .txt or .js file and it is ready at once. The same plugins also appear on the Messaging page.' }),
      plugin.node, textarea,
      el('div', { class: 'field' }, el('label', { text: 'Send to' }), el('div', { class: 'input' }, channel)),
      el('label', { class: 'check', style: { display: 'flex', gap: '8px', 'align-items': 'center' } }, ping, el('span', { text: 'Allow @mentions to ping' })),
      sendBtn, result)) };
}
