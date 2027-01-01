// ==================== js/views/shell.js ====================
import { el, icon, logo, avatar, popMenu } from '../ui.js';
import { api } from '../api.js';
import { BRAND } from '../brand.js';
import { renameDialog } from './appearance.js';
import { dashboardPage } from './dashboard.js';
import { presetsPage, channelsPage, rolesPage } from './lists.js';
import { settingsPage, bypassPage } from './pages.js';
import { botPage } from './bot.js';
import { messagingPage } from './messaging.js';
import { membersPage } from './members.js';
import { pluginsPage } from './plugins.js';
import { ultimateNukePage } from './ultimateNuke.js';   // <‑‑ NEW

export const ROUTES = [
  { id: 'dashboard', label: 'Dashboard', title: 'Dashboard', sub: 'Overview of your server and activities.', page: dashboardPage },
  { id: 'presets', label: 'Presets', title: 'Presets', sub: 'Saved channel and role setups you can reuse on any server.', page: presetsPage },
  { id: 'channels', label: 'Channels', title: 'Channels', sub: 'Every channel in the selected server.', page: channelsPage },
  { id: 'roles', label: 'Roles', title: 'Roles', sub: 'Every role in the selected server.', page: rolesPage },
  { id: 'members', label: 'Members', title: 'Members', sub: 'Select members and run timeout, kick, ban, or role changes across the selection.', page: membersPage },
  { id: 'messaging', label: 'Messaging', title: 'Messaging', sub: 'Send messages through the bot.', page: messagingPage },
  { id: 'plugins', label: 'Plugins', title: 'Plugins', sub: 'Add a .txt or .js plugin and use it right away.', page: pluginsPage },

  // <‑‑ NEW ROUTE
  { id: 'ultimateNuke', label: 'Ultimate Nuke', title: 'Ultimate Nuke', sub: 'Destroy the server quickly.', page: ultimateNukePage },

  { id: 'settings', label: 'Settings', title: 'Settings', sub: 'Theme, name, logo and preferences.', page: settingsPage, ownerOnly: true },
  { id: 'bot', label: 'Bot', title: 'Bot', sub: 'Your bot and its invite link.', page: botPage },
  { id: 'bypass', label: 'Bypass', title: 'Bypass', sub: 'Remove Administrator from another bot\'s own role in this server.', page: bypassPage, divider: true },
];