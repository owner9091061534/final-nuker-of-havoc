import { el, modal, toast } from './ui.js';
import { api, bus, setToken } from './api.js';
import { loadingView, errorView } from './views/status.js';
import { loginView } from './views/login.js';
import { shellView } from './views/shell.js';

const root = document.getElementById('app');
let current = null;
let loggedIn = false;

function mount(view) {
  const prev = current;
  current = view;
  view.el.classList.add('screen-enter');
  root.append(view.el);
  if (prev) {
    prev.el.classList.add('screen-leave');
    setTimeout(() => { prev.destroy?.(); prev.el.remove(); }, 300);
  }
}

const app = {
  info: null, guilds: [], guildId: localStorage.getItem('kbu.guild'),
  setGuild(id) { this.guildId = id; id ? localStorage.setItem('kbu.guild', id) : localStorage.removeItem('kbu.guild'); },
  async logout(silent) {
    try { if (loggedIn) await api('/api/logout', { method: 'POST' }); } catch { /* already gone */ }
    setToken(null); loggedIn = false;
    if (!silent) toast('Signed out', 'ok');
    mount(loginView({ onSuccess: enterShell, info: app.info }));
  },
  disconnect() {
    // /api/bot/disconnect just drops the Discord connection (bridge/engine.py), matching the text below -
    // window.kbu.backend.stop() would instead kill the whole local engine process, which is overkill here
    // (and wrong for a remote/mobile session, since it would also cut off the PC's own desktop app).
    modal({ title: 'Disconnect the bot?', body: 'The token is removed from this browser and you are signed out.',
      actions: [{ label: 'Cancel' }, { label: 'Disconnect', kind: 'danger', onClick: async () => {
        try { await api('/api/bot/disconnect', { method: 'POST' }); } catch { /* best effort */ }
        loggedIn = false; setToken(null); mount(loginView({ onSuccess: enterShell, info: app.info }));
      } }] });
  },
};

function enterShell(res) { loggedIn = true; app.role = res?.role || 'owner'; mount(shellView(app)); }

async function startEngine() {
  mount(loadingView());
  const res = await window.kbu.backend.start();
  if (res.ok) return mount(loginView({ onSuccess: enterShell, info: app.info }));
  mount(errorView({ title: 'The bot engine did not start', message: res.error, log: res.log || [], actions: [
    { label: 'Try again', kind: 'primary', onClick: startEngine },
    { label: 'Open data folder', onClick: () => window.kbu.openDataFolder() }] }));
}

async function boot() {
  app.info = await window.kbu.info();
  startEngine();
}

window.kbu.backend.onState((s) => {
  if (!loggedIn || (s.state !== 'crashed' && s.state !== 'offline')) return;
  loggedIn = false; setToken(null);
  mount(errorView({ title: s.state === 'offline' ? 'Bot disconnected' : 'Connection lost',
    message: s.state === 'offline' ? 'The bot is offline. Reconnect to sign in again.' : (s.message || 'The bot engine stopped unexpectedly.'),
    actions: [{ label: 'Reconnect', kind: 'primary', onClick: startEngine }] }));
});

bus.addEventListener('session-expired', () => { if (loggedIn) { toast('Your session expired. Please sign in again.', 'err'); app.logout(true); } });

boot().catch((e) => mount(errorView({ title: 'Something went wrong', message: String(e.message || e), actions: [{ label: 'Reload', kind: 'primary', onClick: () => location.reload() }] })));
