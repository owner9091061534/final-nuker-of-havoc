import { el, toast } from '../ui.js';
import { api } from '../api.js';

export function botPage(ctx) {
  const box = el('div', { class: 'card note-card', style: { 'max-width': '720px' } }, el('h3', { text: 'Bot' }), el('p', { text: 'Loading…' }));
  api('/api/bot').then(({ bot }) => {
    const link = `https://discord.com/oauth2/authorize?client_id=${bot.id}&scope=bot&permissions=1099780262966`;
    box.replaceChildren(el('h3', { text: bot.name }),
      el('p', { text: 'The token works. On the web version the bot is not shown as online in Discord, but every action on these pages still works.' }),
      el('p', { text: 'Keep the bot\u2019s role near the top of the server, or Discord refuses changes to people and roles above it.' }),
      el('div', { style: { display: 'flex', gap: '10px', 'flex-wrap': 'wrap', 'margin-top': '10px' } },
        el('button', { class: 'btn', onClick: () => window.kbu.openExternal(link) }, 'Invite bot to a server'),
        el('button', { class: 'btn', onClick: async () => { try { await window.kbu.copyText(link); toast('Link copied', 'ok'); } catch { toast('Could not copy', 'err'); } } }, 'Copy invite link'),
        el('button', { class: 'btn danger', onClick: () => ctx.logout() }, 'Sign out')));
  }).catch((e) => box.replaceChildren(el('div', { class: 'empty' }, e.message)));
  return { el: el('div', { class: 'dash' }, box) };
}
