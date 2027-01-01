// Shared poller for /api/jobs/{id}: used by Channels, Presets and Messaging to show live progress for a
// background action without a second WebSocket (the console already owns the one socket connection).
import { api } from '../api.js';

const CLASS = { ok: 'ok', err: 'err', warn: 'warn', info: 'info', out: '', hint: 'dim', row: '', box: 'box' };

export function describeEvent(ev) {
  if (ev.t === 'row') return { text: `${String(ev.key).padEnd(20)}${ev.text}`, cls: '' };
  if (ev.t === 'box') return { text: ev.text, cls: 'info' };
  return { text: ev.text || '', cls: CLASS[ev.t] ?? '' };
}

/** Polls a job to completion, calling onEvent for each new line and resolving with the final payload. */
export async function trackJob(jobId, onEvent, { intervalMs = 120 } = {}) {
  let after = 0;
  for (;;) {
    const d = await api(`/api/jobs/${jobId}?after=${after}`);
    for (const ev of d.events) onEvent(ev);
    after = d.total;
    if (d.status !== 'running') return d;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
