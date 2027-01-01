import { el, icon, fmtFull, debounce, toast, modal } from '../ui.js';
import { api } from '../api.js';
import { trackJob, describeEvent } from './jobrunner.js';

function loadInto(root, work) {
  root.replaceChildren(el('div', { class: 'card', style: { padding: '24px', display: 'grid', gap: '12px' } }, ...[1, 2, 3, 4].map(() => el('div', { class: 'skeleton', style: { height: '36px' } }))));
  work().catch((e) => root.replaceChildren(el('div', { class: 'card empty' }, el('b', { text: 'Could not load' }), e.message)));
}

function searchBox(onInput, placeholder) {
  const input = el('input', { placeholder, spellcheck: 'false' });
  input.addEventListener('input', debounce(() => onInput(input.value.trim().toLowerCase()), 120));
  return el('div', { class: 'input search' }, icon('search', 18), input);
}

function progressLog() {
  const box = el('div', { class: 'console-log', style: { 'max-height': '200px' } });
  return { node: el('div', { class: 'card', style: { padding: '0', display: 'none' } }), box,
           show() { this.node.style.setProperty('display', ''); this.node.replaceChildren(box); box.replaceChildren(); },
           add(ev) { const { text, cls } = describeEvent(ev); if (!text) return; box.append(el('div', { class: `l ${cls}`, text })); box.scrollTop = box.scrollHeight; } };
}

function resultBanner(d, successText) {
  if (d.status !== 'done') return el('div', { class: 'banner err' }, d.error);
  const r = d.result;
  const parts = [`${r.channels || 0} channel(s)`, `${r.roles || 0} role(s)`];
  if (r.assigned) parts.push(`${r.assigned} assignment(s)`);
  if (r.announced) parts.push(`${r.announced} announcement(s)`);
  const warn = (r.warnings || []).length ? ` ${r.warnings.length} warning(s).` : '';
  const bad = (r.errors || []).length ? ' Some steps failed - see the log above.' : '';
  return el('div', { class: `banner ${r.ok === false ? 'err' : 'info'}` }, `${successText}: ${parts.join(', ')}.${warn}${bad}`);
}

// ------------------------------------------------------------------ Channels
export function channelsPage(ctx) {
  const name = el('input', { placeholder: 'e.g. squad', maxlength: '80', spellcheck: 'false' });
  const qty = el('input', { type: 'number', min: '1', max: '500', value: '1' });
  const kind = el('select', {}, el('option', { value: 'text', text: 'Text channel' }), el('option', { value: 'voice', text: 'Voice channel' }), el('option', { value: 'announcement', text: 'Announcement channel' }));
  const announce = el('input', { placeholder: 'Optional: post this in the new channel', maxlength: '1800' });
  const createBtn = el('button', { class: 'btn primary' }, icon('hash', 18), 'Create');
  const prog = progressLog();
  const result = el('div');
  const list = el('div');
  const selected = new Set();

  function deleteSelected(reload) {
    if (!selected.size) return;
    const n = selected.size;
    modal({ title: `Delete ${n} channel${n === 1 ? '' : 's'}?`, body: 'This cannot be undone.',
      actions: [{ label: 'Cancel' }, { label: 'Delete', kind: 'danger', onClick: async () => {
        const ids = [...selected];
        try {
          const { jobId } = await api(`/api/guilds/${ctx.guildId}/channels`, { method: 'DELETE', body: { channelIds: ids } });
          const log = progressLog(); log.show();
          modal({ title: `Deleting ${ids.length} channel(s)…`, dismissible: false, body: log.node,
            actions: [{ label: 'Close', kind: 'primary' }] });
          const d = await trackJob(jobId, (ev) => log.add(ev));
          toast(d.status === 'done' ? `Deleted ${d.result.deleted.length}/${d.result.requested} channel(s).` : 'Delete failed.',
            d.status === 'done' && !d.result.failed?.length ? 'ok' : 'err');
        } catch (e) { toast(e.message, 'err'); }
        selected.clear(); reload();
      } }] });
  }

  async function reload() {
    loadInto(list, async () => {
      if (!ctx.guildId) throw new Error('Select a server on the Dashboard first.');
      const { channels } = await api(`/api/guilds/${ctx.guildId}/channels`);
      const body = el('div');
      const selAll = el('input', { type: 'checkbox' });
      const deleteBtn = el('button', { class: 'btn small danger', disabled: true }, icon('edit', 14), 'Delete selected');
      const countChip = el('span', { class: 'chip', text: '' });
      function syncToolbar(items) {
        countChip.textContent = selected.size ? `${selected.size} selected` : '';
        deleteBtn.disabled = !selected.size;
        selAll.checked = items.length > 0 && items.every((c) => selected.has(c.id));
        selAll.indeterminate = !selAll.checked && items.some((c) => selected.has(c.id));
      }
      const head = el('div', { class: 'trow head pick' }, el('label', { class: 'check' }, selAll),
        ...['Name', 'Type', 'Category', 'ID'].map((h) => el('span', { text: h })));
      const typeIcon = (t) => (t === 'category' ? 'folder' : t === 'voice' || t === 'stage_voice' ? 'users' : t === 'news' ? 'send' : 'hash');
      const render = (items) => {
        // Categories are selectable/deletable rows too now, sorted so each heads its own children:
        // category rows get weight -1 within their name-group, so they land just above their channels.
        const sortKey = (c) => [c.type === 'category' ? c.name : (c.category || ''), c.type === 'category' ? -1 : c.position];
        const arranged = [...items].sort((a, b) => { const ka = sortKey(a), kb = sortKey(b); return ka[0].localeCompare(kb[0]) || ka[1] - kb[1]; });
        const out = []; let cat = Symbol();
        for (const c of arranged) {
          const isCat = c.type === 'category';
          const key = isCat ? c.name : (c.category || null);
          if (key !== cat) { cat = key; if (!isCat) out.push(el('div', { class: 'cat-row', text: key || 'No category' })); }
          const box = el('input', { type: 'checkbox', checked: selected.has(c.id) });
          box.addEventListener('change', () => { box.checked ? selected.add(c.id) : selected.delete(c.id); syncToolbar(arranged); });
          out.push(el('div', { class: 'trow pick' }, el('label', { class: 'check' }, box),
            el('div', { class: 'nm' }, icon(typeIcon(c.type), 16), el('span', { text: c.name, style: isCat ? { 'font-weight': '700' } : {} })),
            el('span', { class: 'chip', text: c.type }), el('span', { text: isCat ? '—' : (c.category || '—'), style: { color: 'var(--muted)' } }), el('span', { class: 'mono', text: c.id })));
        }
        body.replaceChildren(...(out.length ? out : [el('div', { class: 'empty' }, 'Nothing matches.')]));
        syncToolbar(arranged);
        selAll.onchange = () => { arranged.forEach((c) => (selAll.checked ? selected.add(c.id) : selected.delete(c.id))); render(items); };
      };
      deleteBtn.addEventListener('click', () => deleteSelected(reload));
      const sorted = [...channels].sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.position - b.position);
      const apply = (q) => render(sorted.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.category || '').toLowerCase().includes(q)));
      list.replaceChildren(el('div', { class: 'list-tools' }, searchBox(apply, 'Search channels'), countChip, deleteBtn,
        el('span', { class: 'chip', text: `${fmtFull(channels.filter((c) => c.type !== 'category').length)} channels` })),
        el('div', { class: 'card table' }, head, body));
      apply('');
    });
  }

  createBtn.addEventListener('click', async () => {
    if (!ctx.guildId) return toast('Select a server on the Dashboard first.', 'err');
    if (!name.value.trim()) return toast('Enter a channel name.', 'err');
    createBtn.classList.add('loading'); createBtn.disabled = true;
    prog.show(); result.replaceChildren();
    try {
      const { jobId } = await api(`/api/guilds/${ctx.guildId}/channels`, { method: 'POST', body: { name: name.value.trim(), quantity: Number(qty.value) || 1, type: kind.value, announce: announce.value.trim() } });
      const d = await trackJob(jobId, (ev) => prog.add(ev));
      result.replaceChildren(resultBanner(d, 'Created'));
      if (d.status === 'done') { name.value = ''; announce.value = ''; reload(); }
    } catch (e) { result.replaceChildren(el('div', { class: 'banner err' }, e.message)); }
    createBtn.classList.remove('loading'); createBtn.disabled = false;
  });

  const form = el('div', { class: 'card note-card', style: { 'max-width': '760px' } },
    el('h3', { text: 'Create channels' }),
    el('p', { text: 'Pick a type and how many to create at once (up to 500, keep this tab open). A quantity above 1 numbers them (e.g. squad-1, squad-2).' }),
    el('div', { style: { display: 'grid', 'grid-template-columns': '1fr 170px 110px', gap: '14px' } },
      el('div', { class: 'field' }, el('label', { text: 'Channel name' }), el('div', { class: 'input' }, name)),
      el('div', { class: 'field' }, el('label', { text: 'Type' }), el('div', { class: 'input' }, kind)),
      el('div', { class: 'field' }, el('label', { text: 'Quantity' }), el('div', { class: 'input' }, qty))),
    el('div', { class: 'field' }, el('label', { text: 'Announcement (optional, posted in the first one created)' }), el('div', { class: 'input' }, announce)),
    createBtn, prog.node, result);

  reload();
  return { el: el('div', { class: 'dash' }, form, el('div', { class: 'section-title' }, el('h2', { text: 'All channels' })), list) };
}

// ------------------------------------------------------------------ Roles
export function rolesPage(ctx) {
  const name = el('input', { placeholder: 'e.g. VIP', maxlength: '100', spellcheck: 'false' });
  const color = el('input', { type: 'color', value: '#f6304b', style: { width: '54px', height: '44px', padding: '2px', background: 'none', border: '1px solid var(--line)', borderRadius: '10px' } });
  const createBtn = el('button', { class: 'btn primary' }, icon('shield', 18), 'Create role');
  const result = el('div');
  const list = el('div');

  async function reload() {
    loadInto(list, async () => {
      if (!ctx.guildId) throw new Error('Select a server on the Dashboard first.');
      const { roles } = await api(`/api/guilds/${ctx.guildId}/roles`);
      const t = { node: el('div', { class: 'card table' }), body: el('div') };
      t.node.append(el('div', { class: 'trow head' }, ['Role', 'Members', 'Position', ''].map((h) => el('span', { text: h }))), t.body);
      const render = (items) => t.body.replaceChildren(...(items.length ? items.map((r) => el('div', { class: 'trow' },
        el('div', { class: 'nm' }, el('i', { class: 'swatch', style: r.color ? { background: r.color } : {} }), el('span', { text: r.name })),
        el('span', { text: fmtFull(r.members) }), el('span', { text: String(r.position), style: { color: 'var(--muted)' } }),
        r.managed || r.everyone ? el('span') : el('button', { class: 'icon-btn', title: 'Edit', onClick: () => editRole(r, reload) }, icon('edit', 16))))
        : [el('div', { class: 'empty' }, 'Nothing matches.')]));
      const apply = (q) => render(roles.filter((r) => !q || r.name.toLowerCase().includes(q)));
      list.replaceChildren(el('div', { class: 'list-tools' }, searchBox(apply, 'Search roles'), el('span', { class: 'chip', text: `${fmtFull(roles.length)} roles` })), t.node);
      apply('');
    });
  }

  function editRole(r, onSaved) {
    const nameIn = el('input', { value: r.name, maxlength: '100' });
    const colorIn = el('input', { type: 'color', value: r.color || '#f7465e', style: { width: '54px', height: '40px', padding: '2px', background: 'none', border: '1px solid var(--line)', borderRadius: '10px' } });
    const uid = el('input', { placeholder: 'Discord user ID to assign', inputmode: 'numeric' });
    const err = el('div', { class: 'field-error' });
    modal({ title: `Edit "${r.name}"`, body: el('div', { style: { display: 'grid', gap: '14px' } },
      el('div', { class: 'field' }, el('label', { text: 'Name' }), el('div', { class: 'input' }, nameIn)),
      el('div', { class: 'field' }, el('label', { text: 'Color' }), colorIn),
      el('div', { class: 'field' }, el('label', { text: 'Assign to a user ID' }), el('div', { class: 'input' }, uid)), err),
      actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: async () => {
        try {
          await api(`/api/guilds/${ctx.guildId}/roles/${r.id}`, { method: 'PATCH', body: { name: nameIn.value.trim(), color: colorIn.value } });
          if (uid.value.trim()) await api(`/api/guilds/${ctx.guildId}/roles/${r.id}/assign`, { method: 'POST', body: { userId: uid.value.trim() } });
          toast('Role updated', 'ok'); onSaved();
        } catch (e) { err.textContent = e.message; return false; }
      } }] });
  }

  createBtn.addEventListener('click', async () => {
    if (!ctx.guildId) return toast('Select a server on the Dashboard first.', 'err');
    if (!name.value.trim()) return toast('Enter a role name.', 'err');
    createBtn.classList.add('loading'); createBtn.disabled = true; result.replaceChildren();
    try {
      await api(`/api/guilds/${ctx.guildId}/roles`, { method: 'POST', body: { name: name.value.trim(), color: color.value } });
      toast('Role created', 'ok'); name.value = ''; reload();
    } catch (e) { result.replaceChildren(el('div', { class: 'banner err' }, e.message)); }
    createBtn.classList.remove('loading'); createBtn.disabled = false;
  });

  const form = el('div', { class: 'card note-card', style: { 'max-width': '560px' } }, el('h3', { text: 'Create a role' }),
    el('div', { style: { display: 'flex', gap: '14px', 'align-items': 'flex-end' } },
      el('div', { class: 'field', style: { flex: '1' } }, el('label', { text: 'Role name' }), el('div', { class: 'input' }, name)),
      el('div', { class: 'field' }, el('label', { text: 'Color' }), color), createBtn), result);

  reload();
  return { el: el('div', { class: 'dash' }, form, el('div', { class: 'section-title' }, el('h2', { text: 'All roles' })), list) };
}

// ------------------------------------------------------------------ Presets
function presetEditor(ctx, existing, onSaved) {
  const v = (k, d = '') => (existing ? existing[k] : undefined) ?? d;
  const nameIn = el('input', { value: v('name'), maxlength: '60', placeholder: 'Preset name' });
  const namesIn = el('input', { value: (v('categories', [])).join(', '), placeholder: 'e.g. Kyzex, COMMUNITY' });
  const rolesIn = el('input', { value: (v('roles', [])).join(', '), placeholder: 'e.g. Member, VIP' });
  const amountsIn = el('input', { placeholder: 'e.g. @VIP - 5' });
  const renameIn = el('input', { value: v('renameTo'), maxlength: '100', placeholder: 'Leave empty to keep the server name' });
  const iconIn = el('input', { readOnly: true, placeholder: 'No file chosen', value: v('hasIcon') ? '(icon already saved)' : '' });
  const browseBtn = el('button', { class: 'btn small', type: 'button' }, 'Browse…');
  const announceIn = el('textarea', { rows: '3', maxlength: '1800', placeholder: 'Optional announcement for the first channel', style: { width: '100%', resize: 'vertical', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: '12px', padding: '10px 14px', color: 'var(--text)', font: '13.5px/1.5 inherit' } });
  announceIn.value = v('announcement');
  let iconPath = '';
  browseBtn.addEventListener('click', async () => {
    const r = await window.kbu.dialog?.pickImage?.();
    if (r?.path) { iconPath = r.path; iconIn.value = r.name || r.path; }
  });
  const err = el('div', { class: 'field-error' });
  return {
    body: el('div', { style: { display: 'grid', gap: '14px' } },
      el('div', { class: 'field' }, el('label', { text: 'Preset name' }), el('div', { class: 'input' }, nameIn)),
      el('div', { class: 'field' }, el('label', { text: 'Channel categories (comma-separated)' }), el('div', { class: 'input' }, namesIn)),
      el('div', { class: 'field' }, el('label', { text: 'Roles (comma-separated)' }), el('div', { class: 'input' }, rolesIn)),
      el('div', { class: 'field' }, el('label', { text: 'Role amounts (optional, e.g. "@VIP - 5")' }), el('div', { class: 'input' }, amountsIn)),
      el('div', { class: 'field' }, el('label', { text: 'Rename server to (optional)' }), el('div', { class: 'input' }, renameIn)),
      el('div', { class: 'field' }, el('label', { text: 'Server icon (optional)' }), el('div', { style: { display: 'flex', gap: '10px' } }, el('div', { class: 'input', style: { flex: '1' } }, iconIn), browseBtn)),
      el('div', { class: 'field' }, el('label', { text: 'Announcement (optional)' }), announceIn), err),
    async save() {
      if (!nameIn.value.trim()) { err.textContent = 'Enter a preset name.'; return false; }
      try {
        await api('/api/presets', { method: 'POST', body: {
          name: nameIn.value.trim(), names: namesIn.value, roleNames: rolesIn.value, amounts: amountsIn.value,
          renameTo: renameIn.value.trim(), iconPath, announcement: announceIn.value.trim(),
          replace: existing ? existing.name : undefined } });
      } catch (e) { err.textContent = e.message; return false; }
      onSaved(); return true;
    },
  };
}

function openPresetEditor(ctx, existing, onSaved) {
  const ed = presetEditor(ctx, existing, onSaved);
  modal({ title: existing ? `Edit "${existing.name}"` : 'New preset', body: ed.body, dismissible: false,
    actions: [{ label: 'Cancel' }, { label: existing ? 'Save' : 'Create', kind: 'primary', onClick: () => ed.save() }] });
}

function confirmAndExecute(ctx, preset, reload) {
  const body = el('div', { style: { display: 'grid', gap: '12px' } }, el('div', { class: 'skeleton', style: { height: '100px' } }));
  const ctl = modal({ title: `Run "${preset.name}" on this server?`, body, dismissible: true,
    actions: [{ label: 'Cancel' }, { label: 'Run it', kind: 'primary', onClick: async () => {
      try {
        const { jobId } = await api(`/api/guilds/${ctx.guildId}/presets/${encodeURIComponent(preset.name)}/execute`, { method: 'POST' });
        const log = progressLog(); log.show();
        modal({ title: `Running "${preset.name}"…`, dismissible: false, body: log.node,
          actions: [{ label: 'Close', kind: 'primary' }] });
        const d = await trackJob(jobId, (ev) => log.add(ev));
        toast(d.status === 'done' ? 'Preset executed.' : 'Preset run failed.', d.status === 'done' ? 'ok' : 'err');
        reload();
      } catch (e) { toast(e.message, 'err'); }
    } }] });
  api(`/api/guilds/${ctx.guildId}/presets/${encodeURIComponent(preset.name)}/preview`).then((d) => {
    if (!d.ok) { body.replaceChildren(el('div', { class: 'banner err' }, (d.errors || []).join(' / '))); return; }
    body.replaceChildren(
      el('div', { class: 'kv' },
        el('div', {}, el('span', { text: 'New categories' }), el('b', { text: d.newCategories })),
        el('div', {}, el('span', { text: 'New channels' }), el('b', { text: d.newChannels })),
        el('div', {}, el('span', { text: 'New roles' }), el('b', { text: d.newRoles })),
        el('div', {}, el('span', { text: 'Role assignments' }), el('b', { text: d.assignments })),
        el('div', {}, el('span', { text: 'Rename server' }), el('b', { text: d.renameTo || 'No' })),
        el('div', {}, el('span', { text: 'Change icon' }), el('b', { text: d.iconChange ? 'Yes' : 'No' })),
        el('div', {}, el('span', { text: 'Announcement messages' }), el('b', { text: d.announcements }))),
      d.warnings?.length ? el('div', { class: 'banner info' }, d.warnings.join(' ')) : null,
      el('p', { style: { color: 'var(--muted)', 'font-size': '13px' }, text: 'Nothing existing is ever deleted or overwritten - only what is missing gets created.' }));
  }).catch((e) => body.replaceChildren(el('div', { class: 'banner err' }, e.message)));
  return ctl;
}

export function presetsPage(ctx) {
  const list = el('div');
  const newBtn = el('button', { class: 'btn primary' }, icon('crown', 18), 'New preset');
  async function reload() {
    loadInto(list, async () => {
      const { presets } = await api('/api/presets');
      if (!presets.length) { list.replaceChildren(el('div', { class: 'card empty' }, el('b', { text: 'No presets yet' }), 'Create one to set up channels, roles and an announcement in a couple of clicks.')); return; }
      list.replaceChildren(el('div', { class: 'cols-2' }, presets.map((p, i) => el('div', { class: 'card hover preset reveal', style: { '--i': i } },
        el('h3', { text: p.name }),
        el('div', { class: 'chips' }, el('span', { class: 'chip', text: `${p.categories.length} categories` }), el('span', { class: 'chip', text: `${p.roleCount} roles` }),
          p.assignments ? el('span', { class: 'chip', text: `${p.assignments} assignments` }) : null,
          p.renameTo ? el('span', { class: 'chip', text: 'Renames server' }) : null, p.hasIcon ? el('span', { class: 'chip', text: 'Has icon' }) : null,
          p.announcement ? el('span', { class: 'chip', text: 'Has announcement' }) : null),
        el('p', { style: { color: 'var(--muted)', 'font-size': '13px' }, text: p.categories.length ? p.categories.join(' · ') : 'No channels' }),
        el('div', { style: { display: 'flex', gap: '8px', 'margin-top': '6px' } },
          el('button', { class: 'btn small primary', onClick: () => { if (!ctx.guildId) return toast('Select a server on the Dashboard first.', 'err'); confirmAndExecute(ctx, p, reload); } }, 'Run'),
          el('button', { class: 'btn small', onClick: () => openPresetEditor(ctx, p, reload) }, icon('edit', 14), 'Edit'),
          el('button', { class: 'btn small danger', onClick: () => modal({ title: `Delete "${p.name}"?`, body: 'This cannot be undone.',
            actions: [{ label: 'Cancel' }, { label: 'Delete', kind: 'danger', onClick: async () => { await api(`/api/presets/${encodeURIComponent(p.name)}`, { method: 'DELETE' }); reload(); } }] }) }, icon('edit', 14), 'Delete'))))));
    });
  }
  newBtn.addEventListener('click', () => openPresetEditor(ctx, null, reload));
  reload();
  return { el: el('div', { class: 'dash' }, el('div', {}, newBtn), list) };
}
