// The web version of the portal's engine. The desktop app did this in Python; here it runs in the
// browser and talks to Discord through /api/discord. It answers the same paths the screens already use.
const VERSION = '1.0 web';
const TOKEN_KEY = 'kx.token';
// Bulk work runs several requests at once. There is no fixed pause: Discord says when to wait, and then all of them wait.
const PARALLEL = 5, STOP_AFTER = 3, LONGEST_WAIT = 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
};

let token = sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
let me = null, latency = null, blockedUntil = 0;
const cache = new Map();
const jobs = new Map();

class Fail extends Error {
  constructor(message, status = 400, extra = {}) { super(message); this.status = status; this.extra = extra; }
}
const need = (cond, message, status = 422) => { if (!cond) throw new Fail(message, status); };

// ---------------------------------------------------------------- Discord
async function discord(method, path, body, reason, onWait) {
  for (let attempt = 0; ; attempt++) {
    const headers = { 'x-bot-token': token };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (reason) headers['x-reason'] = encodeURIComponent(reason);
    while (Date.now() < blockedUntil) await sleep(blockedUntil - Date.now());
    const t0 = performance.now();
    let res;
    try { res = await fetch(`/api/discord?p=${encodeURIComponent(path)}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch { throw new Fail('Could not reach the server. Check your internet.', 502); }
    latency = Math.round(performance.now() - t0);
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) return data;
    if (res.status === 429) {
      const wait = Number(data?.retry_after || res.headers.get('retry-after') || 0);
      if (attempt < 8 && wait > 0 && wait <= LONGEST_WAIT) {
        if (Date.now() >= blockedUntil && wait >= 2) onWait?.(Math.ceil(wait));
        blockedUntil = Math.max(blockedUntil, Date.now() + wait * 1000 + 250);
        continue;
      }
      throw new Fail(`Discord is limiting requests. Wait ${wait ? Math.ceil(wait) + 's' : 'a while'} before trying again.`, 429);
    }
    if (data === null) throw new Fail(`The server replied ${res.status} without details. Is api/discord.js deployed?`, res.status);
    if (res.status === 401) throw new Fail('Discord refused the token.', 401);
    if (data.code === 50013) throw new Fail('The bot does not have permission for that. Check its role and its position.', 403);
    if (data.code === 50001) throw new Fail('The bot cannot see that.', 403);
    if (data.code === 40002) throw new Fail('Discord wants this bot account verified.', 403);
    throw new Fail(data.message || `Discord refused (${res.status}).`, res.status);
  }
}

async function cached(key, ms, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}
const drop = (...keys) => keys.forEach((k) => cache.delete(k));

const img = (kind, id, hash, size = 128) => (hash ? `https://cdn.discordapp.com/${kind}/${id}/${hash}.png?size=${size}` : null);
const avatarOf = (u) => img('avatars', u.id, u.avatar, 64) || `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;
const guildInfo = (g) => cached(`guild:${g}`, 15000, () => discord('GET', `/guilds/${g}?with_counts=true`));
const channelsOf = (g) => cached(`channels:${g}`, 8000, () => discord('GET', `/guilds/${g}/channels`));
const rolesOf = (g) => cached(`roles:${g}`, 8000, () => discord('GET', `/guilds/${g}/roles`));
const membersOf = (g) => cached(`members:${g}`, 60000, async () => {
  const all = [];
  let after = '0';
  for (let page = 0; page < 20; page++) {
    let rows;
    try { rows = await discord('GET', `/guilds/${g}/members?limit=1000&after=${after}`); }
    catch (e) { if (e.status === 403) throw new Fail('Turn on "Server Members Intent" for the bot in the Discord Developer Portal.', 403); throw e; }
    all.push(...rows);
    if (rows.length < 1000) break;
    after = rows[rows.length - 1].user.id;
  }
  return all;
});

const nameOf = (m) => m.nick || m.user.global_name || m.user.username;
async function standing(g) {
  const [roles, self, info] = await Promise.all([rolesOf(g), discord('GET', `/guilds/${g}/members/${me.id}`), guildInfo(g)]);
  const pos = new Map(roles.map((r) => [r.id, r.position]));
  const top = (ids) => Math.max(0, ...ids.map((id) => pos.get(id) || 0));
  return { roles, info, top, myTop: top(self.roles) };
}

// ---------------------------------------------------------------- activity + history (kept in this browser)
function activity(g, title, detail = '') {
  const list = store.get(`kx.activity.${g}`, []);
  list.unshift({ title, detail, ts: Math.floor(Date.now() / 1000) });
  store.set(`kx.activity.${g}`, list.slice(0, 20));
}
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function history(g, members, channels, roles) {
  const all = store.get(`kx.history.${g}`, {});
  all[dayKey(new Date())] = { members, channels, roles };
  store.set(`kx.history.${g}`, Object.fromEntries(Object.entries(all).slice(-30)));
  const series = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    series.push({ day: dayKey(d), label: d.toLocaleDateString('en', { weekday: 'short' }), members: all[dayKey(d)]?.members ?? null });
  }
  const prev = all[dayKey(new Date(Date.now() - 86400000))];
  const pct = (k, v) => (prev?.[k] ? Math.round(((v - prev[k]) / prev[k]) * 1000) / 10 : null);
  return { series, delta: { members: pct('members', members), channels: pct('channels', channels), roles: pct('roles', roles) } };
}

// ---------------------------------------------------------------- jobs (the tab must stay open)
function startJob(work) {
  const job = { status: 'running', events: [], result: {}, error: '' };
  const id = crypto.randomUUID().replaceAll('-', '');
  jobs.set(id, job);
  const say = (t, text) => job.events.push({ t, text });
  work(say).then((result) => { job.result = result; job.status = 'done'; })
    .catch((e) => { job.error = e.message; job.status = 'error'; say('err', e.message); });
  return { jobId: id };
}

// Runs worker over items, PARALLEL at a time. Stops if Discord keeps refusing, so a blocked bot does not keep hammering.
async function bulk(items, worker, say) {
  let next = 0, refused = 0, stopped = false;
  const waiting = (s) => say('warn', `Discord asks to wait ${s}s, then it carries on.`);
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, async () => {
    while (!stopped && next < items.length) {
      const i = next++;
      try { await worker(items[i], i, waiting); refused = 0; }
      catch (e) {
        refused++;
        if (!stopped && (e.status === 429 || e.status === 401 || refused >= STOP_AFTER) && next < items.length) {
          stopped = true;
          say('err', `Stopped: ${e.message} ${items.length - next} left untouched.`);
        }
      }
    }
  }));
}

// ---------------------------------------------------------------- channels
const CHANNEL_TYPES = { 0: 'text', 2: 'voice', 4: 'category', 5: 'news', 13: 'stage_voice', 15: 'forum', 16: 'media' };

function nameList(base, quantity) {
  base = String(base || '').trim().replace(/\s+/g, '-').slice(0, 90);
  need(base, 'Enter a channel name.');
  const qty = Number(quantity);
  need(Number.isInteger(qty) && qty >= 1 && qty <= 500, 'Quantity must be 1 to 500.');
  return qty === 1 ? [base] : Array.from({ length: qty }, (_, i) => `${base}-${i + 1}`);
}

function createChannels(g, body) {
  const names = nameList(body.name, body.quantity);
  const kind = body.type || 'text';
  need(['text', 'voice', 'announcement'].includes(kind), 'Choose Text, Voice, or Announcement.');
  const announce = String(body.announce || '').trim().slice(0, 2000);
  return startJob(async (say) => {
    const made = [], failed = [], warnings = [];
    let first = null;
    drop(`channels:${g}`);
    const base = (await channelsOf(g)).length;
    await bulk(names, async (name, i, waiting) => {
      try {
        const ch = await discord('POST', `/guilds/${g}/channels`, { name, type: kind === 'voice' ? 2 : 0, position: base + i }, "Created from Kyzex's Portal", waiting);
        if (kind === 'announcement') {
          try { await discord('PATCH', `/channels/${ch.id}`, { type: 5 }); }
          catch { warnings.push(`#${name}: made as a text channel. Enable Community to use announcement channels.`); }
        }
        if (i === 0) first = ch;
        made.push(name); say('ok', `CHANNEL #${name} [CREATED]`);
      } catch (e) { failed.push({ name, error: e.message }); say('err', `CHANNEL #${name} [DENIED] ${e.message}`); throw e; }
    }, say);
    if (announce && first && kind !== 'voice') {
      try { await discord('POST', `/channels/${first.id}/messages`, { content: announce, allowed_mentions: { parse: [] } }); }
      catch (e) { warnings.push(`Announcement not posted: ${e.message}`); }
    }
    drop(`channels:${g}`, `guild:${g}`);
    if (made.length) activity(g, 'Channels created', `${made.length} ${kind}`);
    return { ok: !failed.length, channels: made.length, failed, warnings, requested: names };
  });
}

function deleteChannels(g, ids) {
  ids = [...new Set(ids || [])].filter((i) => /^\d+$/.test(i)).slice(0, 500);
  need(ids.length, 'Choose at least one channel to delete.');
  return startJob(async (say) => {
    drop(`channels:${g}`);
    const known = new Map((await channelsOf(g)).map((c) => [c.id, c.name]));
    const deleted = [], failed = [];
    await bulk(ids, async (id, i, waiting) => {
      const name = known.get(id);
      if (!name) { failed.push({ id, name: null, error: 'Already gone.' }); return; }   // never touch another server's channel
      try { await discord('DELETE', `/channels/${id}`, undefined, "Deleted from Kyzex's Portal", waiting); deleted.push(name); say('ok', `CHANNEL #${name} [DELETED]`); }
      catch (e) { failed.push({ id, name, error: e.message }); say('err', `CHANNEL #${name} [DENIED] ${e.message}`); throw e; }
    }, say);
    drop(`channels:${g}`, `guild:${g}`);
    if (deleted.length) activity(g, 'Channels deleted', `${deleted.length}`);
    say('ok', `Deleted ${deleted.length}/${ids.length} channel(s).`);
    return { ok: !failed.length, deleted, failed, requested: ids.length };
  });
}

// ---------------------------------------------------------------- members
async function memberRows(g, query, limit) {
  const [members, roles, info] = await Promise.all([membersOf(g), rolesOf(g), guildInfo(g)]);
  const byId = new Map(roles.map((r) => [r.id, r]));
  const q = query.trim().toLowerCase();
  const found = members.filter((m) => !q || m.user.username.toLowerCase().includes(q) || nameOf(m).toLowerCase().includes(q) || m.user.id === q)
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return { total: found.length, shown: Math.min(found.length, limit), members: found.slice(0, limit).map((m) => ({
    id: m.user.id, name: m.user.username, displayName: nameOf(m), avatar: avatarOf(m.user), bot: !!m.user.bot, isOwner: info.owner_id === m.user.id,
    topRole: m.roles.map((r) => byId.get(r)).filter(Boolean).sort((a, b) => b.position - a.position)[0]?.name || null,
    timedOut: Date.parse(m.communication_disabled_until || 0) > Date.now() })) };
}

async function memberAction(g, { mode, ids, action, minutes, roleId, confirmCount }) {
  need(['all', 'ids'].includes(mode), 'Invalid selection.');
  need(['timeout', 'untimeout', 'kick', 'ban', 'assign-role', 'remove-role'].includes(action), 'Unknown action.');
  drop(`members:${g}`, `roles:${g}`);
  const [members, s] = await Promise.all([membersOf(g), standing(g)]);
  const wanted = new Set(ids || []);
  const targets = members.filter((m) => (mode === 'all' || wanted.has(m.user.id)) && m.user.id !== me.id
    && m.user.id !== s.info.owner_id && s.top(m.roles) < s.myTop).slice(0, 500);
  need(targets.length, 'No eligible members: the owner, the bot, and anyone ranked at or above the bot are skipped.');
  if ((action === 'kick' || action === 'ban') && targets.length > 10 && Number(confirmCount) !== targets.length) {
    throw new Fail(`This would ${action} ${targets.length} members. Confirm first.`, 422, { needsConfirm: targets.length });
  }
  if (action.endsWith('role')) {
    const role = s.roles.find((r) => r.id === roleId);
    need(role, 'That role no longer exists.');
    need(role.position < s.myTop, "The bot's role needs to sit above that role in Server Settings → Roles.");
  }
  const until = action === 'timeout' ? new Date(Date.now() + Number(minutes) * 60000).toISOString() : null;
  if (action === 'timeout') need(minutes >= 1 && minutes <= 40320, 'Timeout length must be 1 to 40320 minutes.');
  let ok = 0;
  const failed = [];
  await bulk(targets, async (m, i, waiting) => {
    const url = `/guilds/${g}/members/${m.user.id}`, why = `Kyzex's Portal: ${action}`;
    try {
      if (action === 'timeout' || action === 'untimeout') await discord('PATCH', url, { communication_disabled_until: until }, why, waiting);
      else if (action === 'kick') await discord('DELETE', url, undefined, why, waiting);
      else if (action === 'ban') await discord('PUT', `/guilds/${g}/bans/${m.user.id}`, {}, why, waiting);
      else await discord(action === 'assign-role' ? 'PUT' : 'DELETE', `${url}/roles/${roleId}`, undefined, why, waiting);
      ok++;
    } catch (e) { failed.push({ id: m.user.id, name: nameOf(m), error: e.message }); throw e; }
  }, () => {});
  drop(`members:${g}`, `guild:${g}`);
  if (ok) activity(g, `Members: ${action}`, `${ok} done`);
  return { ok, failed, total: targets.length };
}

// ---------------------------------------------------------------- roles
const hex = (c) => (c ? `#${c.toString(16).padStart(6, '0')}` : null);
function colour(value) {
  const v = String(value || '').replace('#', '');
  need(!v || /^[0-9a-f]{6}$/i.test(v), 'Color must be a hex value like A855F7.');
  return v ? parseInt(v, 16) : 0;
}

async function roleRows(g) {
  const roles = await rolesOf(g);
  const count = {};
  try { for (const m of await membersOf(g)) for (const r of m.roles) count[r] = (count[r] || 0) + 1; } catch { /* intent off: counts stay 0 */ }
  return [...roles].sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name, color: hex(r.color), members: count[r.id] || 0,
    position: r.position, managed: !!r.managed, everyone: r.id === g }));
}

// ---------------------------------------------------------------- bots
const integrationRoles = (roles, m) => roles.filter((r) => r.managed && r.tags?.bot_id === m.user.id && m.roles.includes(r.id));
const isAdmin = (r) => (BigInt(r.permissions) & 8n) !== 0n;

async function stripAdmin(g, uid) {
  need(uid !== me.id, "That is the portal's own bot, so it is skipped.");
  drop(`members:${g}`, `roles:${g}`);
  const [members, roles] = await Promise.all([membersOf(g), rolesOf(g)]);
  const m = members.find((x) => x.user.id === uid);
  need(m, 'No member with that ID in this server.');
  need(m.user.bot, "That ID belongs to a person, not a bot.");
  const admin = integrationRoles(roles, m).filter(isAdmin);
  if (!admin.length) return { ok: true, bot: nameOf(m), changed: [], message: `${nameOf(m)} does not hold Administrator on its own role.` };
  const changed = [], failed = [];
  for (const r of admin) {
    try { await discord('PATCH', `/guilds/${g}/roles/${r.id}`, { permissions: String(BigInt(r.permissions) & ~8n) }, "Kyzex's Portal: admin removed"); changed.push(r.name); }
    catch (e) { failed.push({ role: r.name, error: e.message }); }
  }
  drop(`roles:${g}`);
  if (changed.length) activity(g, 'Bot admin access removed', nameOf(m));
  return { ok: !failed.length, bot: nameOf(m), changed, failed,
    message: failed.length ? `Could not update the role: ${failed[0].error}` : `Removed Administrator from ${nameOf(m)}'s role.` };
}

// ---------------------------------------------------------------- presets
const PER_CATEGORY = 4;
const presets = () => store.get('kx.presets', []);
const findPreset = (name) => presets().find((p) => p.name.toLowerCase() === name.toLowerCase());
const unique = (list, what) => { need(new Set(list.map((x) => x.toLowerCase())).size === list.length, `Duplicate ${what}.`); return list; };

function savePreset(b) {
  const name = String(b.name || '').trim().replace(/\s+/g, ' ');
  need(/^[\p{L}\p{N}_][\p{L}\p{N}_ -]{0,31}$/u.test(name), "Preset name: 1-32 letters, numbers, space, '-' or '_'.");
  const old = findPreset(b.replace || name);
  need(!(b.replace && b.replace.toLowerCase() !== name.toLowerCase() && findPreset(name)), `A preset named '${name}' already exists.`);
  const categories = unique(String(b.names || '').split(/[\s,]+/).filter(Boolean), 'category name');
  need(categories.every((n) => n.length <= 90 && /^[\p{L}\p{M}\p{N}_-]+$/u.test(n)), "Category names may only use letters, numbers, '-' and '_'.");
  need(categories.length * (PER_CATEGORY + 1) <= 500, 'Too many categories for one server.');
  const text = String(b.roleNames || '');
  const roles = unique(text.split(text.includes(',') ? ',' : /\s+/).map((r) => r.trim().replace(/^@/, '')).filter(Boolean), 'role name');
  const amounts = {};
  for (const entry of String(b.amounts || '').split(';').map((e) => e.trim()).filter(Boolean)) {
    const m = entry.match(/^@?(.+?)\s+[-–—]\s*(\d+)$/);
    need(m && +m[2] >= 1 && +m[2] <= 250, `Cannot read '${entry}'. Use: @role-name - amount`);
    amounts[m[1].trim()] = +m[2];
  }
  need(categories.length || roles.length || Object.keys(amounts).length, 'Enter at least one category or role.');
  const preset = { name, categories, roles, amounts, renameTo: String(b.renameTo || '').trim().slice(0, 100),
    icon: b.iconPath || old?.icon || '', announcement: String(b.announcement || '').slice(0, 1800) };
  const list = presets().filter((p) => p !== undefined && p.name.toLowerCase() !== (old?.name || name).toLowerCase());
  need(list.length < 100, 'Preset limit reached (100).');
  try { store.set('kx.presets', [...list, preset]); } catch { throw new Fail('Not enough browser storage for that picture.'); }
  return { preset: presetRow(preset) };
}

function roleCounts(p) {
  const out = new Map();
  for (const r of p.roles) out.set(r.toLowerCase(), { name: r, count: 1 });
  for (const [r, n] of Object.entries(p.amounts)) out.set(r.toLowerCase(), { name: r, count: n });
  return [...out.values()];
}
const presetRow = (p) => ({ name: p.name, categories: p.categories, roles: p.roles, amounts: p.amounts, assignments: 0, roleCount: roleCounts(p).length,
  renameTo: p.renameTo, hasIcon: !!p.icon, announcement: p.announcement });

// what a run would really create; existing categories, channels and roles are reused
async function plan(g, p) {
  drop(`channels:${g}`, `roles:${g}`);
  const [channels, s] = await Promise.all([channelsOf(g), standing(g)]);
  const cats = p.categories.map((name) => {
    const found = channels.find((c) => c.type === 4 && c.name.toLowerCase() === name.toLowerCase());
    const have = found ? channels.filter((c) => c.type === 0 && c.parent_id === found.id && c.name === name.toLowerCase()).length : 0;
    return { name, found, missing: Math.max(0, PER_CATEGORY - have) };
  });
  const roles = roleCounts(p).map(({ name, count }) => ({ name, missing: count
    - Math.min(count, s.roles.filter((r) => r.name.toLowerCase() === name.toLowerCase() && !r.managed && r.id !== g && r.position < s.myTop).length) }));
  const newChannels = cats.reduce((a, c) => a + c.missing, 0), newCategories = cats.filter((c) => !c.found).length;
  const newRoles = roles.reduce((a, r) => a + r.missing, 0);
  const errors = [];
  if (channels.length + newChannels + newCategories > 500) errors.push('That would pass the 500 channel limit.');
  if (s.roles.length + newRoles > 250) errors.push('That would pass the 250 role limit.');
  return { cats, roles, newChannels, newCategories, newRoles, errors, warnings: [] };
}

function runPreset(g, p) {
  return startJob(async (say) => {
    const d = await plan(g, p);
    need(!d.errors.length, d.errors.join(' '));
    const out = { ok: true, channels: 0, roles: 0, errors: [], warnings: [] };
    const why = `Kyzex's Portal preset: ${p.name}`;
    let first = null;
    const report = (t, text) => { if (t === 'err') { out.ok = false; out.errors.push(text); } say(t, text); };
    const run = (steps) => bulk(steps, async (step, i, waiting) => {
      try { await step(waiting); } catch (e) { out.ok = false; out.errors.push(e.message); say('err', `[DENIED] ${e.message}`); throw e; }
    }, report);
    const parents = new Map(d.cats.map((c) => [c.name, c.found]));
    const before = [], after = [];
    if (p.renameTo || p.icon) after.push(async (w) => {
      await discord('PATCH', `/guilds/${g}`, { ...(p.renameTo && { name: p.renameTo }), ...(p.icon && { icon: p.icon }) }, why, w);
      say('ok', 'SERVER updated');
    });
    d.cats.forEach((c, n) => {
      if (!c.found) before.push(async (w) => { parents.set(c.name, await discord('POST', `/guilds/${g}/channels`, { name: c.name, type: 4, position: n }, why, w)); say('ok', `CATEGORY ${c.name} [CREATED]`); });
      for (let i = 0; i < c.missing; i++) after.push(async (w) => {
        const parent = parents.get(c.name);
        if (!parent) throw new Fail(`Category ${c.name} was not made.`);
        const ch = await discord('POST', `/guilds/${g}/channels`, { name: c.name.toLowerCase(), type: 0, parent_id: parent.id }, why, w);
        if (n === 0 && !first) first = ch;
        out.channels++; say('ok', `CHANNEL #${ch.name} [CREATED]`);
      });
    });
    for (const r of d.roles) for (let i = 0; i < r.missing; i++) after.push(async (w) => {
      await discord('POST', `/guilds/${g}/roles`, { name: r.name, permissions: '0' }, why, w); out.roles++; say('ok', `ROLE ${r.name} [CREATED]`);
    });
    await run(before);
    await run(after);
    if (p.announcement && first) {
      try { await discord('POST', `/channels/${first.id}/messages`, { content: p.announcement, allowed_mentions: { parse: [] } }); out.announced = 1; }
      catch (e) { out.warnings.push(`Announcement not posted: ${e.message}`); }
    }
    drop(`channels:${g}`, `roles:${g}`, `guild:${g}`);
    activity(g, 'Preset run', p.name);
    return out;
  });
}

// ---------------------------------------------------------------- messages
function messageText(text) {
  text = String(text || '').trim();
  need(text, 'Write a message first.');
  need(text.length <= 2000, 'Discord messages are limited to 2000 characters.');
  return text;
}
// a plugin may give text or { content, embeds }
function payload(message) {
  const m = typeof message === 'string' ? { content: message } : message || {};
  const content = String(m.content || '').trim();
  const embeds = Array.isArray(m.embeds) ? m.embeds.slice(0, 10) : [];
  need(content || embeds.length, 'Write a message first.');
  need(content.length <= 2000, 'Discord messages are limited to 2000 characters.');
  return { content, ...(embeds.length && { embeds }) };
}
const mentions = (allow) => ({ parse: allow ? ['everyone', 'users', 'roles'] : [] });

function send(g, body, many) {
  need(!body.messages || body.messages.length <= 5, 'A plugin may send at most 5 messages at once.');
  const parts = body.messages ? body.messages.map(payload) : [payload(messageText(body.text))];
  return startJob(async (say) => {
    const sendable = (await channelsOf(g)).filter((c) => c.type === 0 || c.type === 5).sort((a, b) => a.position - b.position);
    const cap = Math.max(1, Math.min(Number(body.limit) || 25, 50));
    const wanted = new Set(many ? body.channelIds || [] : [body.channelId]);
    const targets = (wanted.size ? sendable.filter((c) => wanted.has(c.id)) : sendable).slice(0, cap);
    need(targets.length, 'No channels the bot can post in were found.');
    const sent = [], failed = [];
    await bulk(targets, async (c, i, waiting) => {
      try {
        for (const part of parts) await discord('POST', `/channels/${c.id}/messages`, { ...part, allowed_mentions: mentions(body.allowMentions) }, undefined, waiting);
        sent.push(c.name); say('ok', `MESSAGE #${c.name} [SENT]`);
      } catch (e) { failed.push({ channel: c.name, error: e.message }); say('err', `MESSAGE #${c.name} [DENIED] ${e.message}`); throw e; }
    }, say);
    activity(g, 'Message sent', `${sent.length} channel(s)`);
    if (!many) { need(sent.length, failed[0]?.error || 'Not sent.'); return { ok: true, channel: sent[0] }; }
    return { ok: !failed.length, sent, failed, requested: targets.length };
  });
}

// ---------------------------------------------------------------- router
async function signIn(value, remember) {
  token = String(value || '').trim().replace(/^Bot\s+/i, '');
  need(token, 'Paste your bot token.');
  cache.clear();
  try { me = await discord('GET', '/users/@me'); }
  catch (e) { token = ''; throw e.status === 401 ? new Fail('Discord refused the token.', 403) : e; }
  sessionStorage.setItem(TOKEN_KEY, token);
  if (remember) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
}
function signOut() {
  token = ''; me = null; cache.clear(); jobs.clear();
  sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY);
}
const botProfile = () => ({ id: me.id, name: me.username, avatar: img('avatars', me.id, me.avatar), ready: true, state: 'online', latency, prefix: '', lastError: null });

async function route(method, url, body = {}) {
  const u = new URL(url, location.origin);
  const parts = u.pathname.split('/').slice(2).map(decodeURIComponent);
  const is = (m, pattern) => {
    const p = pattern.split('/');
    return method === m && p.length === parts.length && p.every((x, i) => x === '*' || x === parts[i]);
  };
  if (is('POST', 'login')) { await signIn(body.token, body.remember); return { token: 'web', role: 'owner', user: { name: me.username } }; }
  if (is('POST', 'logout') || is('POST', 'bot/disconnect')) { signOut(); return { ok: true }; }
  need(token, 'Please sign in again.', 401);
  me ||= await discord('GET', '/users/@me');
  const [, g, , x] = parts;
  if (parts[0] === 'guilds' && parts.length > 1) need(/^\d+$/.test(g), 'Bad server id.');

  if (is('GET', 'bot')) { await cached('ping', 7000, async () => (me = await discord('GET', '/users/@me'))); return { bot: botProfile() }; }
  if (is('GET', 'guilds')) {
    const list = await cached('guilds', 30000, () => discord('GET', '/users/@me/guilds?with_counts=true'));
    return { guilds: list.map((s) => ({ id: s.id, name: s.name, icon: img('icons', s.id, s.icon), members: s.approximate_member_count || 0 })) };
  }
  if (is('GET', 'guilds/*/overview')) {
    const [info, channels] = await Promise.all([guildInfo(g), channelsOf(g)]);
    const members = info.approximate_member_count || 0, roles = (await rolesOf(g)).length;
    const h = history(g, members, channels.length, roles);
    return { server: { id: g, name: info.name, icon: img('icons', g, info.icon), members, verified: info.features.some((f) => f === 'VERIFIED' || f === 'PARTNERED') },
      bot: botProfile(), stats: { members, channels: channels.length, roles, latency, delta: h.delta },
      connection: { online: true, latency, threads: info.approximate_presence_count || 0, lastAction: 'READY', prefix: '' },
      history: h.series, activity: store.get(`kx.activity.${g}`, []).slice(0, 10), players: [], serverTime: Math.floor(Date.now() / 1000) };
  }
  if (is('GET', 'guilds/*/channels')) {
    const list = await channelsOf(g), names = new Map(list.map((c) => [c.id, c.name]));
    return { channels: list.map((c) => ({ id: c.id, name: c.name, type: CHANNEL_TYPES[c.type] || 'text', category: names.get(c.parent_id) || null, position: c.position })) };
  }
  if (is('POST', 'guilds/*/channels')) return createChannels(g, body);
  if (is('DELETE', 'guilds/*/channels')) return deleteChannels(g, body.channelIds);
  if (is('GET', 'guilds/*/members')) return memberRows(g, u.searchParams.get('query') || '', Math.min(Number(u.searchParams.get('limit')) || 100, 500));
  if (is('POST', 'guilds/*/members/action')) return memberAction(g, body);
  if (is('GET', 'guilds/*/bots')) {
    const [members, roles] = await Promise.all([membersOf(g), rolesOf(g)]);
    return { bots: members.filter((m) => m.user.bot).map((m) => ({ id: m.user.id, name: nameOf(m), hasAdmin: integrationRoles(roles, m).some(isAdmin) })) };
  }
  if (is('POST', 'guilds/*/bots/*/strip-admin')) return stripAdmin(g, x);
  if (is('GET', 'guilds/*/roles')) return { roles: await roleRows(g) };
  if (is('POST', 'guilds/*/roles')) {
    const name = String(body.name || '').trim().slice(0, 100);
    need(name, 'Enter a role name.');
    const role = await discord('POST', `/guilds/${g}/roles`, { name, color: colour(body.color), permissions: '0' }, "Created from Kyzex's Portal");
    drop(`roles:${g}`); activity(g, 'Role created', name);
    return { role: { id: role.id, name: role.name, color: hex(role.color) } };
  }
  if (is('PATCH', 'guilds/*/roles/*')) {
    const role = (await rolesOf(g)).find((r) => r.id === x);
    need(role, 'That role no longer exists.', 404);
    need(!role.managed && role.id !== g, 'This role is managed by Discord and cannot be edited here.', 403);
    const name = String(body.name || '').trim().slice(0, 100);
    need(name, 'Role name cannot be empty.');
    // a role without a colour shows a placeholder in the picker; only send a colour that was really changed
    const change = { name, ...(body.color && !(role.color === 0 && body.color.toLowerCase() === '#f7465e') && { color: colour(body.color) }) };
    await discord('PATCH', `/guilds/${g}/roles/${x}`, change, "Edited from Kyzex's Portal");
    drop(`roles:${g}`); activity(g, 'Role updated', name);
    return { ok: true };
  }
  if (is('POST', 'guilds/*/roles/*/assign')) {
    need(/^\d{17,20}$/.test(body.userId), 'Enter a valid user ID.');
    await discord('PUT', `/guilds/${g}/members/${body.userId}/roles/${x}`, undefined, "Assigned from Kyzex's Portal");
    drop(`members:${g}`);
    return { ok: true };
  }
  if (is('POST', 'guilds/*/message')) return send(g, body, false);
  if (is('POST', 'guilds/*/broadcast')) return send(g, body, true);
  if (is('GET', 'jobs/*')) {
    const job = jobs.get(parts[1]);
    need(job, 'Unknown job.', 404);
    return { ...job, events: job.events.slice(Number(u.searchParams.get('after')) || 0), total: job.events.length };
  }
  if (is('GET', 'presets')) return { presets: presets().map(presetRow) };
  if (is('POST', 'presets')) return savePreset(body);
  if (is('DELETE', 'presets/*')) { store.set('kx.presets', presets().filter((p) => p.name !== parts[1])); return { ok: true }; }
  if (is('GET', 'guilds/*/presets/*/preview') || is('POST', 'guilds/*/presets/*/execute')) {
    const p = findPreset(x);
    need(p, 'That preset no longer exists.', 404);
    if (method === 'POST') return runPreset(g, p);
    const d = await plan(g, p);
    return { ok: !d.errors.length, errors: d.errors, warnings: d.warnings, newCategories: d.newCategories, newChannels: d.newChannels, newRoles: d.newRoles,
      assignments: 0, renameTo: p.renameTo, iconChange: !!p.icon, announcements: p.announcement && d.newChannels ? 1 : 0 };
  }
  if (is('GET', 'team')) return { players: [] };
  if (is('GET', 'settings')) return { settings: store.get('kx.prefs', { reducedMotion: false, compactTables: false }) };
  if (is('PUT', 'settings')) { const next = { ...store.get('kx.prefs', {}), ...body }; store.set('kx.prefs', next); return { settings: next }; }
  throw new Fail('This is only available in the desktop app.', 404);
}

function pickImage() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/png,image/jpeg,image/webp';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return resolve(null);
      const b = await createImageBitmap(file), n = Math.min(b.width, b.height), c = document.createElement('canvas');
      c.width = c.height = 512;
      c.getContext('2d').drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 512, 512);
      resolve({ path: c.toDataURL('image/png'), name: file.name });
    };
    input.click();
  });
}

window.kbu = {
  hasSavedToken: () => !!token,
  savedToken: () => token,
  info: async () => ({ version: VERSION, platform: 'web' }),
  setup: { status: async () => ({ configured: true, missing: [] }) },
  backend: { start: async () => ({ ok: true }), stop: async () => ({ ok: true }), onState: () => () => {} },
  api: async ({ method = 'GET', path, body }) => {
    try { return { ok: true, status: 200, data: await route(method, path, body) }; }
    catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      // only a dead token ends the session; other refusals stay on the page
      if (e.status === 401) signOut();
      return { ok: false, status: e.status || 500, data: { error: e.message, ...(e.extra || {}) } };
    }
  },
  copyText: (text) => navigator.clipboard.writeText(text),
  openExternal: async (url) => { window.open(url, '_blank', 'noopener'); },
  openDataFolder: async () => {},
  brand: async () => {},
  bot: { hasToken: async () => !!token, clearToken: async () => localStorage.removeItem(TOKEN_KEY) },
  dialog: { pickImage },
};
