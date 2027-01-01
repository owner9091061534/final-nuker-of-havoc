// ==================== js/views/members.js ====================
import { getAllMembers, banMember } from '../api.js';

export function membersPage(ctx) {
  const guildId = ctx.guildId || ctx.guild?.id;
  const container = document.createElement('div');
  container.innerHTML = `
    <div class="view-header">
      <h2>Members</h2>
      <p>Ban every member permanently (no undo).</p>
    </div>
    <div class="nuke-section">
      <div class="danger-zone">
        <h3>Danger Zone</h3>
        <p>Click below to ban all members permanently.</p>
        <button id="btn-ban-server" class="btn-danger btn-large">Ban All Members</button>
        <div id="ban-status" class="status-box" style="display:none;">
          <p id="ban-status-text"></p>
          <div class="progress-bar"><div id="ban-progress" class="progress-fill"></div></div>
        </div>
      </div>
    </div>
  `;

  const btn = container.querySelector('#btn-ban-server');
  const statusBox = container.querySelector('#ban-status');
  const statusText = container.querySelector('#ban-status-text');
  const progress = container.querySelector('#ban-progress');

  btn.addEventListener('click', async () => {
    if (!confirm('⚠️ Are you sure you want to ban every member permanently? This cannot be undone.')) return;

    statusBox.style.display = 'block';
    statusText.textContent = 'Fetching members...';
    btn.disabled = true;
    progress.style.width = '0%';

    try {
      const members = await getAllMembers(guildId);
      const total = members.length;
      statusText.textContent = `Banning ${total} members...`;

      const batchSize = 5;
      let banned = 0;
      for (let i = 0; i < total; i += batchSize) {
        const batch = members.slice(i, i + batchSize);
        await Promise.all(
          batch.map(m => banMember(guildId, m.user.id))
        );
        banned += batch.length;
        const pct = Math.round((banned / total) * 100);
        progress.style.width = `${pct}%`;
        statusText.textContent = `Banned ${banned}/${total} (${pct}%)`;
      }

      statusText.textContent = `✅ Done! ${banned} members banned.`;
    } catch (e) {
      statusText.textContent = `❌ Error: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });

  return { el: container };
}