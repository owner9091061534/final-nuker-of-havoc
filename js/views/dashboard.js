import { el, icon, badge, logo, avatar, fmtNum, fmtFull, timeAgo, countUp, toast, modal, popMenu } from '../ui.js';
import { api } from '../api.js';

const MILESTONES = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 5000000];
const AXIS = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const pct = (v) => `${Math.max(2, Math.min(100, v))}%`;

function statCard(key, label, ico) {
  const num = el('span'), delta = el('span', { class: 'delta' });
  const fill = el('i');
  return { key, num, delta, fill, node: el('div', { class: 'card stat hover reveal' },
    el('div', { class: 'ico-tile' }, icon(ico, 26)), el('div', { class: 'label', text: label }),
    el('div', { class: 'num' }, num, delta), el('div', { class: 'bar' }, fill)) };
}

function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1))));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function drawChart(box, series) {
  box.replaceChildren();
  const pts = series.map((s, i) => ({ ...s, i })).filter((s) => s.members != null);
  if (pts.length < 2) {
    box.append(el('div', { class: 'chart-note' }, el('div', {}, el('b', { text: 'Collecting data' }), el('br'), 'Each day you open the portal adds a point to this chart.')));
    return;
  }
  const W = Math.max(360, box.clientWidth), H = Math.max(200, box.clientHeight), L = 52, R = 16, T = 14, B = 32;
  const top = niceMax(Math.max(...pts.map((p) => p.members)) * 1.05), n = series.length;
  const x = (i) => L + (i * (W - L - R)) / (n - 1), y = (v) => T + (1 - v / top) * (H - T - B);
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); parent && parent.append(e); return e; };
  const s = mk('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
  const defs = mk('defs', {}, s);
  const g = mk('linearGradient', { id: 'cg', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  mk('stop', { offset: 0, 'stop-color': '#f6304b', 'stop-opacity': .5 }, g); mk('stop', { offset: 1, 'stop-color': '#f6304b', 'stop-opacity': 0 }, g);
  for (let t = 0; t <= 3; t++) {
    const v = (top / 3) * t, yy = y(v);
    mk('line', { x1: L, x2: W - R, y1: yy, y2: yy, class: 'grid-line' }, s);
    mk('text', { x: L - 12, y: yy + 4, 'text-anchor': 'end' }, s).textContent = AXIS.format(Math.round(v));
  }
  series.forEach((p, i) => { mk('text', { x: x(i), y: H - 8, 'text-anchor': 'middle' }, s).textContent = p.label; });
  let d = `M ${x(pts[0].i)} ${y(pts[0].members)}`;
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], mx = (x(a.i) + x(b.i)) / 2;
    d += ` C ${mx} ${y(a.members)} ${mx} ${y(b.members)} ${x(b.i)} ${y(b.members)}`;
  }
  const last = pts[pts.length - 1], first = pts[0];
  mk('path', { d: `${d} L ${x(last.i)} ${H - B} L ${x(first.i)} ${H - B} Z`, fill: 'url(#cg)', class: 'area' }, s);
  const line = mk('path', { d, fill: 'none', stroke: '#f8596e', 'stroke-width': 3, 'stroke-linecap': 'round', class: 'line' }, s);
  box.append(s);
  const len = Math.ceil(line.getTotalLength()); line.style.setProperty('--len', len);
  const tip = el('div', { class: 'chart-tip' });
  for (const p of pts) {
    const c = mk('circle', { cx: x(p.i), cy: y(p.members), r: 5, class: 'pt' }, s);
    c.addEventListener('mouseenter', () => { tip.textContent = `${p.day}: ${fmtFull(p.members)} members`; tip.style.setProperty('left', `${(x(p.i) / W) * 100}%`); tip.style.setProperty('top', `${(y(p.members) / H) * 100}%`); tip.style.setProperty('opacity', '1'); });
    c.addEventListener('mouseleave', () => tip.style.setProperty('opacity', '0'));
  }
  box.append(tip);
}

function playerCard(p, onEdit) {
  const status = p.status ? el('span', { class: `chip ${/online/i.test(p.status) ? 'ok' : /idle|away|dnd|disturb/i.test(p.status) ? 'warn' : /offline/i.test(p.status) ? 'off' : ''}` }, el('i', { class: `dot ${/idle|away|dnd|disturb/i.test(p.status) ? 'idle' : /offline/i.test(p.status) ? 'off' : ''}`, style: { width: '7px', height: '7px' } }), p.status)
    : el('span', { class: 'chip off', text: 'No status' });
  const uid = el('button', { class: 'uid', title: 'Copy user ID', onClick: async () => { try { await window.kbu.copyText(p.id); toast('User ID copied', 'ok'); } catch { toast('Could not copy', 'err'); } } }, p.id, icon('copy', 12));
  return el('div', { class: 'card hover player reveal' }, avatar(p.avatar, p.name, 64),
    el('div', { style: { 'min-width': '0' } }, el('h4', {}, el('span', { text: p.name, style: { overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' } }), p.isOwner && icon('crown', 16)), uid),
    el('div', { class: 'meta' }, status, el('span', { class: 'chip', text: p.position || 'No position' }), !p.inServer && el('span', { class: 'chip off', text: 'Not in server' }),
      el('button', { class: 'btn small edit', onClick: () => onEdit(p) }, icon('edit', 15), 'Edit')));
}

export function dashboardPage(ctx) {
  let alive = true, timer = null, data = null, loading = false, ro = null;
  // The chart's SVG and the player cards (with their avatar <img>s) are expensive to tear down and
  // rebuild - and doing it on every 5s poll tick re-triggers their draw-in animations even when nothing
  // changed, which reads as lag. Only rebuild them when the underlying data actually differs.
  let lastHistoryKey = null, lastPlayersKey = null;
  const r = {};
  const stats = [statCard('members', 'Members', 'users'), statCard('channels', 'Channels', 'list'), statCard('roles', 'Roles', 'shield'), statCard('latency', 'Latency', 'clock')];
  r.srvTile = el('div', { class: 'tile' }, logo(52));
  r.srvName = el('span', { text: '…' });
  r.badge = el('span', { style: { display: 'none' } }, badge(26));
  r.srvId = el('div', { class: 'sub-id', text: ' ' });
  r.srvPill = el('div', { class: 'pill ok' }, el('i', { class: 'dot live' }), 'Online');
  r.picker = el('button', { class: 'picker', onClick: (e) => popMenu(e.currentTarget, ctx.guilds.map((g) => ({ label: g.name, onClick: () => { ctx.setGuild(g.id); load(true); } }))) }, r.srvName, el('span', { class: 'caret' }, icon('down', 20)));
  r.botTile = el('div', { class: 'tile sm', text: 'BOT' }); r.botName = el('span', { text: '…' });
  r.botLine = el('div', { class: 'sub-id', text: ' ' });
  r.disconnect = el('button', { class: 'btn danger', onClick: () => ctx.disconnect() }, el('i', { class: 'dot off' }), 'Sign out');
  r.strip = { conn: el('b'), lat: el('b'), threads: el('b'), last: el('b'), prefix: el('b') };
  r.chart = el('div', { class: 'chart' }); r.activity = el('div', { class: 'timeline' }); r.players = el('div', { class: 'players' });
  r.range = el('span', { class: 'range', text: 'Last 7 Days' });

  const serverCard = el('div', { class: 'card server-card reveal', style: { '--i': 0 } }, r.srvTile,
    el('div', { class: 'grow' }, el('div', { class: 'eyebrow', text: 'Your SERVER' }), el('div', { class: 'srv-name' }, r.picker, r.badge), r.srvId), r.srvPill);
  const botCard = el('div', { class: 'card bot-card reveal', style: { '--i': 1 } }, r.botTile,
    el('div', { class: 'grow' }, el('div', { class: 'eyebrow', text: 'Connected bot profile' }), el('div', { class: 'srv-name', style: { 'font-size': '27px' } }, r.botName), r.botLine), r.disconnect);
  stats.forEach((s, i) => s.node.style.setProperty('--i', 2 + i));
  const strip = el('div', { class: 'card strip reveal', style: { '--i': 6 } },
    ...[['Connection', r.strip.conn], ['Latency', r.strip.lat], ['Online now', r.strip.threads], ['Last action', r.strip.last], ['Saved in', r.strip.prefix]].map(([l, b]) => el('div', {}, el('small', { text: l }), b)));
  const quick = (label, ico, to, wide) => el('button', { class: `action ${wide ? 'wide' : ''}`, onClick: () => ctx.navigate(to) }, icon(ico, wide ? 24 : 26), label);
  const bottom = el('div', { class: 'bottom' },
    el('div', { class: 'card panel chart-card reveal', style: { '--i': 7 } }, el('div', { class: 'panel-head' }, el('div', { class: 'ico-tile' }, icon('chart', 22)), el('h3', { text: 'Server Overview' }), r.range), r.chart),
    el('div', { class: 'card panel reveal', style: { '--i': 8 } }, el('div', { class: 'panel-head' }, el('div', { class: 'ico-tile' }, icon('zap', 22)), el('h3', { text: 'Quick Actions' })),
      el('div', { class: 'actions' }, quick('Manage Presets', 'crown', 'presets'), quick('Manage Channels', 'hash', 'channels'), quick('Manage Roles', 'shield', 'roles'), quick('Send Message', 'send', 'messaging'), quick('Bot Control', 'bot', 'bot', true))),
    el('div', { class: 'card panel reveal', style: { '--i': 9 } }, el('div', { class: 'panel-head' }, el('div', { class: 'ico-tile' }, icon('clock', 22)), el('h3', { text: 'Recent Activity' })), r.activity));
  const root = el('div', { class: 'dash' }, serverCard, botCard, el('div', { class: 'stats' }, stats.map((s) => s.node)), strip, bottom);

  function editPlayer(p) {
    const pos = el('input', { value: p.custom.position, placeholder: p.position || 'e.g. Moderator', maxlength: '40' });
    const st = el('input', { value: p.custom.status, placeholder: p.status || 'e.g. Active', maxlength: '24' });
    const err = el('div', { class: 'field-error' });
    const body = el('div', { style: { display: 'grid', gap: '14px' } }, el('p', { text: `Text shown on ${p.name}'s card. Leave a field empty to use the Discord value.` }),
      el('div', { class: 'field' }, el('label', { text: 'Position / role' }), el('div', { class: 'input' }, pos)),
      el('div', { class: 'field' }, el('label', { text: 'Status' }), el('div', { class: 'input' }, st)), err);
    modal({ title: 'Edit player card', body, actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: async () => {
      try { await api(`/api/players/${p.id}?guild=${ctx.guildId}`, { method: 'PUT', body: { position: pos.value, status: st.value } }); toast('Player card updated', 'ok'); load(true); }
      catch (e) { err.textContent = e.message; return false; }
    } }] });
  }

  function paint() {
    const d = data, s = d.server, b = d.bot;
    r.srvName.textContent = s.name;
    r.picker.disabled = ctx.guilds.length < 2; r.picker.querySelector('.caret').style.setProperty('display', ctx.guilds.length < 2 ? 'none' : '');
    r.badge.style.setProperty('display', s.verified ? '' : 'none');
    r.srvId.textContent = `Server ID : ${s.id}`;
    r.srvTile.replaceChildren(s.icon ? el('img', { src: s.icon, alt: '' }) : logo(52));
    const on = d.connection.online;
    r.srvPill.className = `pill ${on ? 'ok' : 'off'}`; r.srvPill.replaceChildren(el('i', { class: `dot ${on ? 'live' : 'off'}` }), on ? 'Online' : 'Offline');
    r.botName.textContent = b.name;
    r.botTile.replaceChildren(...(b.avatar ? [el('img', { src: b.avatar, alt: '' })] : [b.name.slice(0, 3).toUpperCase()]));
    r.botLine.textContent = b.ready ? 'Connected and ready to use.' : 'Bot is connecting to Discord…';
    const lim = { members: MILESTONES.find((m) => m > s.members) || s.members * 1.2, channels: 500, roles: 250 };
    const hint = { members: 'toward the next milestone', channels: "of Discord's 500 channel limit", roles: "of Discord's 250 role limit", latency: 'of one second (lower is better)' };
    for (const st of stats) {
      const v = d.stats[st.key];
      countUp(st.num, v, st.key === 'latency' ? (n) => `${n} ms` : fmtNum);
      const dl = d.stats.delta[st.key];
      st.delta.style.setProperty('display', dl == null || dl === 0 ? 'none' : '');
      if (dl != null && dl !== 0) { st.delta.className = `delta ${dl < 0 ? 'down' : ''}`; st.delta.textContent = `${dl < 0 ? '↓' : '↑'} ${Math.abs(dl)}%`; }
      const w = st.key === 'latency' ? (v == null ? 0 : (v / 1000) * 100) : (v / lim[st.key]) * 100;
      st.fill.style.setProperty('--w', pct(w)); st.fill.parentElement.title = `${Math.round(w)}% ${hint[st.key]}`;
    }
    const c = d.connection;
    r.strip.conn.replaceChildren(el('i', { class: `dot ${c.online ? 'live' : 'off'}` }), c.online ? 'ONLINE' : 'OFFLINE');
    r.strip.lat.textContent = c.latency == null ? '—' : `${c.latency} ms`;
    r.strip.threads.textContent = fmtFull(c.threads); r.strip.last.textContent = c.lastAction; r.strip.last.title = c.lastAction;
    r.strip.prefix.textContent = c.prefix || 'This browser';
    const histKey = JSON.stringify(d.history);
    if (histKey !== lastHistoryKey) { lastHistoryKey = histKey; drawChart(r.chart, d.history); }
    const now = d.serverTime;
    r.activity.replaceChildren(...(d.activity.length ? d.activity.slice(0, 5).map((a) => el('div', { class: 'tl-item' }, el('i'), el('div', {}, el('b', { text: a.title }), el('span', { text: `${a.detail ? a.detail + ' · ' : ''}${timeAgo(a.ts, now)}` })))) :
      [el('div', { class: 'empty' }, el('b', { text: 'Nothing yet' }), 'What you do from this portal shows up here.')]));
    const playersKey = JSON.stringify(d.players);
    if (playersKey !== lastPlayersKey) {
      lastPlayersKey = playersKey;
      r.players.replaceChildren(...(d.players.length ? d.players.map((p) => playerCard(p, editPlayer)) : [el('div', { class: 'empty' }, 'No team members configured.')]));
    }
  }

  async function load(force = false) {
    if (loading || !alive || (document.hidden && !force)) return;
    loading = true;
    try {
      if (!ctx.guilds.length || force) { const g = await api('/api/guilds'); ctx.guilds = g.guilds; if (!ctx.guilds.find((x) => x.id === ctx.guildId)) ctx.setGuild(ctx.guilds[0]?.id || null); }
      if (!ctx.guildId) { root.replaceChildren(el('div', { class: 'card empty', style: { padding: '60px' } }, el('b', { text: 'The bot is not in any server yet' }), 'Invite the bot to a Discord server and it will appear here.')); return; }
      data = await api(`/api/guilds/${ctx.guildId}/overview`);
      if (alive) paint();
    } catch (e) {
      if (!alive) return;
      if (e.status === 503) {
        root.replaceChildren(el('div', { class: 'card empty', style: { padding: '60px' } }, el('b', { text: 'The bot is offline' }),
          'Connect it from the Bot page to see your server here.', el('div', { style: { 'margin-top': '14px' } },
            el('button', { class: 'btn primary', onClick: () => ctx.navigate('bot') }, 'Go to Bot page'))));
      } else if (e.status !== 401) toast(e.message, 'err');
    }
    finally { loading = false; }
  }

  load(true);
  timer = setInterval(() => load(), 5000);
  ro = new ResizeObserver(() => { if (data && r.chart.isConnected) drawChart(r.chart, data.history); });
  setTimeout(() => ro.observe(r.chart), 1500);
  return { el: root, destroy: () => { alive = false; clearInterval(timer); ro?.disconnect(); } };
}
