import { BRAND } from '../brand.js';
import { appearanceCard, identityCard } from './appearance.js';
import { el, icon, toast } from '../ui.js';
import { api } from '../api.js';

const card = (...kids) => el('div', { class: 'card note-card' }, ...kids);

export function bypassPage(ctx) {
  const idIn = el('input', { placeholder: 'Bot\u2019s Discord user ID (from Server Settings \u2192 Integrations)', inputmode: 'numeric', maxlength: '20' });
  const runBtn = el('button', { class: 'btn primary' }, icon('shield', 18), 'Remove Administrator');
  const result = el('div');
  const list = el('div', { class: 'card note-card', style: { 'max-width': '720px' } }, el('div', { class: 'skeleton', style: { height: '90px' } }));

  async function run(uid) {
    if (!ctx.guildId) return toast('Select a server on the Dashboard first.', 'err');
    if (!/^\d{17,20}$/.test(uid)) return toast('Enter a valid Discord user ID.', 'err');
    runBtn.classList.add('loading'); runBtn.disabled = true; result.replaceChildren();
    try {
      const d = await api(`/api/guilds/${ctx.guildId}/bots/${uid}/strip-admin`, { method: 'POST' });
      result.replaceChildren(el('div', { class: `banner ${d.ok ? 'info' : 'err'}` },
        d.message || (d.changed?.length ? `Removed Administrator from ${d.bot}\u2019s role.` : `${d.bot} does not hold Administrator here.`)));
      if (d.ok) { toast('Updated.', 'ok'); idIn.value = ''; reload(); }
    } catch (e) { result.replaceChildren(el('div', { class: 'banner err' }, e.message)); }
    runBtn.classList.remove('loading'); runBtn.disabled = false;
  }
  runBtn.addEventListener('click', () => run(idIn.value.trim()));

  const linkOut = el('input', { readonly: true, placeholder: 'Enter a bot ID above to build the link' });
  const copyBtn = el('button', { class: 'btn small' }, 'Copy link');
  const openBtn = el('button', { class: 'btn small' }, 'Open in Discord');
  function oauthUrl() {
    const uid = idIn.value.trim();
    if (!/^\d{17,20}$/.test(uid) || !ctx.guildId) return '';
    return `https://discord.com/oauth2/authorize?client_id=${uid}&scope=bot&permissions=0&guild_id=${ctx.guildId}&disable_guild_select=true`;
  }
  function syncLink() { const u = oauthUrl(); linkOut.value = u; copyBtn.disabled = !u; openBtn.disabled = !u; }
  idIn.addEventListener('input', syncLink);
  copyBtn.addEventListener('click', async () => {
    if (!linkOut.value) return;
    try { await window.kbu.copyText(linkOut.value); toast('Link copied.', 'ok'); }
    catch { toast('Could not copy the link.', 'err'); }
  });
  openBtn.addEventListener('click', () => window.kbu.openExternal(linkOut.value));
  syncLink();

  async function reload() {
    if (!ctx.guildId) { list.replaceChildren(el('div', { class: 'empty' }, 'Select a server on the Dashboard first.')); return; }
    try {
      const { bots } = await api(`/api/guilds/${ctx.guildId}/bots`);
      list.replaceChildren(el('h3', { text: 'Bots in this server' }),
        ...(bots.length ? bots.map((b) => el('div', { class: 'trow', style: { 'grid-template-columns': '1fr 120px 160px' } },
          el('span', { text: b.name }), el('span', { class: `chip ${b.hasAdmin ? '' : ''}`, text: b.hasAdmin ? 'Administrator' : 'No admin' }),
          b.hasAdmin ? el('button', { class: 'btn small danger', onClick: () => run(b.id) }, 'Remove admin')
                     : el('button', { class: 'btn small', onClick: () => { idIn.value = b.id; } }, 'Use ID')))
          : [el('div', { class: 'empty' }, 'No bot accounts found in this server.')]));
    } catch (e) { list.replaceChildren(el('div', { class: 'empty' }, e.message)); }
  }
  reload();

  return { el: el('div', { class: 'dash' },
    card(el('h3', { text: 'Bot Bypass' }),
      el('p', { text: 'If another bot in this server holds Administrator, paste its Discord user ID (copy it from Server Settings \u2192 Integrations \u2192 Bots and Apps) and this removes Administrator from that bot\u2019s own role here \u2014 the same thing as unticking it by hand in Server Settings \u2192 Roles, just in one click.' }),
      el('p', { style: { color: 'var(--muted)', 'font-size': '13px' }, text: 'Scope: this only edits a role Discord itself created for that bot, never a role a person could also hold, and it never kicks, bans or otherwise touches the bot \u2014 only the Administrator permission on its own role. Kyzex\u2019s own role needs to sit above the target bot\u2019s role in Server Settings \u2192 Roles for this to work.' }),
      el('div', { style: { display: 'flex', gap: '10px', 'align-items': 'flex-end', 'flex-wrap': 'wrap' } },
        el('div', { class: 'field', style: { flex: '1', 'min-width': '260px' } }, el('label', { text: 'Bot\u2019s Discord user ID' }), el('div', { class: 'input' }, idIn)), runBtn),
      result,
      el('hr'),
      el('p', { style: { 'font-weight': '600' }, text: 'Or do it the same way Discord\u2019s own invite flow does' }),
      el('p', { style: { color: 'var(--muted)', 'font-size': '13px' }, text: 'This is Discord\u2019s normal bot-authorize link, just built with 0 permissions for that bot\u2019s ID and this server already picked. Open it while signed in with Manage Server here, click Authorize, and confirm when Discord asks to update the bot\u2019s permissions. Whoever clicks Authorize needs Manage Server in this server \u2014 this only works for bots whose application ID is the same as their user ID, which is true for almost all bots.' }),
      el('div', { style: { display: 'flex', gap: '10px', 'flex-wrap': 'wrap' } },
        el('div', { class: 'field', style: { flex: '1', 'min-width': '260px' } }, el('div', { class: 'input' }, linkOut)), copyBtn, openBtn)),
    list) };
}

function toggleRow(label, hint, checked, onChange) {
  const input = el('input', { type: 'checkbox' });
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));
  return el('div', { style: { display: 'flex', 'align-items': 'center', 'justify-content': 'space-between', padding: '12px 0', borderTop: '1px solid var(--line)' } },
    el('div', {}, el('div', { style: { fontWeight: '600' }, text: label }), el('div', { style: { color: 'var(--muted)', 'font-size': '13px' }, text: hint })),
    el('label', { class: 'check' }, input));
}

export function settingsPage() {
  const prefsBox = el('div', { class: 'card note-card', style: { 'max-width': '720px' } });
  api('/api/settings').then(({ settings }) => {
    const save = (key, cls) => async (v) => { document.body.classList.toggle(cls, v); await api('/api/settings', { method: 'PUT', body: { [key]: v } }); };
    prefsBox.replaceChildren(el('h3', { text: 'Preferences' }),
      toggleRow('Reduce motion', 'Turns off page and chart animations.', settings.reducedMotion, save('reducedMotion', 'reduce-motion')),
      toggleRow('Compact tables', 'Tighter row spacing in Channels and Roles.', settings.compactTables, save('compactTables', 'compact-tables')),
      el('p', { style: { color: 'var(--muted)', 'font-size': '13px' }, text: 'Presets, theme and names are saved in this browser only.' }));
  }).catch((e) => prefsBox.replaceChildren(el('div', { class: 'empty' }, e.message)));
  return { el: el('div', { class: 'dash' }, appearanceCard(), identityCard(), prefsBox) };
}
