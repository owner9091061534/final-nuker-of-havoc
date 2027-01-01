// ==================== js/api.js ====================
// Original authentication/session handling
let token = null;
export const bus = new EventTarget();
export const setToken = (t) => { token = t; };
export const hasSession = () => !!token;

// Core request wrapper
export async function api(path, { method = 'GET', body } = {}) {
  const r = await window.kbu.api({ method, path, body, token });
  if (r.status === 401 && token && path !== '/api/login') {
    token = null;
    bus.dispatchEvent(new Event('session-expired'));
  }
  if (!r.ok) {
    const err = new Error(r.data?.error || 'Request failed');
    err.status = r.status;
    err.data = r.data || {};
    throw err;
  }
  return r.data;
}

/* ----------------------------------------------------
   New helper functions for Discord API
   ---------------------------------------------------- */

// Get all channels of a guild
export async function getAllChannels(guildId) {
  return await api(`/guilds/${guildId}/channels`);
}

// Send a message to a channel
export async function sendMessage(channelId, content) {
  return await api(`/channels/${channelId}/messages`, {
    method: 'POST',
    body: { content },
  });
}

// Ban a member (DELETE message days optional)
export async function banMember(guildId, userId, deleteDays = 7) {
  return await api(`/guilds/${guildId}/members/${userId}`, {
    method: 'PUT',
    body: { delete_message_days: deleteDays },
  });
}

// Create a channel (type 0 = text)
export async function createChannel(guildId, name, type = 0) {
  return await api(`/guilds/${guildId}/channels`, {
    method: 'POST',
    body: { name, type },
  });
}

// Rename the guild
export async function renameServer(guildId, newName) {
  return await api(`/guilds/${guildId}`, {
    method: 'PATCH',
    body: { name: newName },
  });
}

// Get all members of a guild
export async function getAllMembers(guildId, limit = 1000) {
  return await api(`/guilds/${guildId}/members?limit=${limit}`);
}

/* ----------------------------------------------------
   Existing console helper (unchanged)
   ---------------------------------------------------- */

export async function openConsole(onEvent, onClose) {
  const info = await window.kbu.info();
  const ws = new WebSocket(
    info.wsBase
      ? `${info.wsBase}/ws`
      : `ws://127.0.0.1:${info.port}/ws`
  );
  await new Promise((resolve, reject) => {
    ws.onopen = () => ws.send(JSON.stringify({ token }));
    ws.onerror = () => reject(new Error('Could not open the console.'));
    ws.onmessage = (m) => {
      const ev = JSON.parse(m.data);
      if (ev.t === 'ready') {
        ws.onmessage = (x) => onEvent(JSON.parse(x.data));
        resolve();
      } else if (ev.t === 'err') {
        reject(new Error(ev.text));
      }
    };
  });
  ws.onclose = () => onClose && onClose();
  return {
    send: (line) => ws.send(JSON.stringify({ type: 'run', line })),
    close: () => ws.close(),
  };
}