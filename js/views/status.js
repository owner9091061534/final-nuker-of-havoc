// Full-screen states: starting the engine, engine failed, connection lost.
import { el, icon, logo } from '../ui.js';

const wrap = (...kids) => { const s = el('div', { class: 'center-screen' }, el('div', { class: 'card center-card' }, kids)); return { el: s }; };

export function loadingView(text = 'Opening the portal…', sub = 'Just a moment.') {
  return wrap(logo(64), el('div', { class: 'loader' }), el('h1', { text }), el('p', { text: sub }));
}

export function errorView({ title = 'Could not start', message, log = [], actions = [] }) {
  const buttons = el('div', { style: { display: 'flex', gap: '10px', 'flex-wrap': 'wrap', 'justify-content': 'center' } },
    actions.map((a) => el('button', { class: `btn ${a.kind || ''}`, onClick: a.onClick }, a.label)));
  return wrap(logo(64), el('h1', { text: title }), el('p', { text: message }),
    log.length ? el('div', { class: 'log-tail', text: log.join('\n') }) : null, buttons);
}
