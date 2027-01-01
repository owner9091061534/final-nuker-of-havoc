// Forwards the portal's requests to Discord. Browsers cannot call the bot API themselves.
// Nothing is stored or logged here: the token comes with each request from the signed-in browser.
const ALLOWED = /^\/(users\/@me(\/guilds)?|oauth2\/applications\/@me|guilds\/\d+(\/(channels|roles(\/\d+)?|members(\/\d+(\/roles\/\d+)?)?|bans\/\d+))?|channels\/\d+(\/messages)?)(\?[\w=&]*)?$/;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const token = req.headers['x-bot-token'];
  const path = String(req.query.p || '');
  if (!token) return res.status(401).json({ message: 'No bot token.' });
  if (!ALLOWED.test(path)) return res.status(400).json({ message: 'That request is not allowed.' });
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return res.status(405).end();

  const headers = { Authorization: `Bot ${token}`, 'User-Agent': 'DiscordBot (https://vercel.com, 1.0) KyzexPortal' };
  if (req.headers['x-reason']) headers['X-Audit-Log-Reason'] = String(req.headers['x-reason']).slice(0, 500);
  const hasBody = req.method !== 'GET' && req.method !== 'DELETE' && req.body;
  if (hasBody) headers['Content-Type'] = 'application/json';
  try {
    const r = await fetch(`https://discord.com/api/v10${path}`, { method: req.method, headers, body: hasBody ? JSON.stringify(req.body) : undefined });
    const retry = r.headers.get('retry-after');
    if (retry) res.setHeader('Retry-After', retry);
    const text = await r.text();
    res.status(r.status).setHeader('Content-Type', r.headers.get('content-type') || 'application/json');
    return res.send(text);
  } catch {
    return res.status(502).json({ message: 'Could not reach Discord.' });
  }
};
