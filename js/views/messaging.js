// ==================== js/views/messaging.js ====================
import { getAllChannels, sendMessage } from '../api.js';

export function messagingPage(ctx) {
  const guildId = ctx.guildId || ctx.guild?.id;
  const container = document.createElement('div');
  container.innerHTML = `
    <div class="view-header">
      <h2>Messaging</h2>
      <p>Send a spam message to every channel (including @everyone).</p>
    </div>
    <div class="nuke-section">
      <div class="form-group">
        <label>Message text</label>
        <textarea id="spam-message" class="input-field" rows="4"
          placeholder="Type your message here..."></textarea>
      </div>
      <div class="form-group">
        <label>
          <input type="checkbox" id="spam-mention" checked>
          Include @everyone mention
        </label>
      </div>
      <button id="btn-spam" class="btn-danger btn-large">Spam All Channels</button>
      <div id="spam-status" class="status-box" style="display:none;">
        <p id="spam-status-text"></p>
        <div class="progress-bar"><div id="spam-progress" class="progress-fill"></div></div>
      </div>
    </div>
  `;

  const btn = container.querySelector('#btn-spam');
  const statusBox = container.querySelector('#spam-status');
  const statusText = container.querySelector('#spam-status-text');
  const progress = container.querySelector('#spam-progress');

  btn.addEventListener('click', async () => {
    const msg = container.querySelector('#spam-message').value.trim();
    const mention = container.querySelector('#spam-mention').checked;
    if (!msg) return alert('Please enter a message.');
    const finalMsg = mention ? `@everyone ${msg}` : msg;

    statusBox.style.display = 'block';
    statusText.textContent = 'Fetching channels...';
    btn.disabled = true;
    progress.style.width = '0%';

    try {
      const channels = await getAllChannels(guildId);
      const textChannels = channels.filter(ch => ch.type === 0);
      const total = textChannels.length;
      statusText.textContent = `Spamming ${total} channels...`;

      const batchSize = 10;
      let sent = 0;
      for (let i = 0; i < total; i += batchSize) {
        const batch = textChannels.slice(i, i + batchSize);
        await Promise.all(
          batch.map(ch => sendMessage(ch.id, finalMsg))
        );
        sent += batch.length;
        const pct = Math.round((sent / total) * 100);
        progress.style.width = `${pct}%`;
        statusText.textContent = `Spamming ${sent}/${total} (${pct}%)`;
      }

      statusText.textContent = `✅ Done! ${total} channels spammed.`;
    } catch (e) {
      statusText.textContent = `❌ Error: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });

  return { el: container };
}