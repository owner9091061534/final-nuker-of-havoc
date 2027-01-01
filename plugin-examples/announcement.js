// Message box: first line = title, the rest = details.
export const name = 'Announcement card';

export function run({ text }) {
  const [title, ...rest] = text.split('\n');
  if (!title) return null;
  return { embeds: [{ title: `📢 ${title}`.slice(0, 256), description: rest.join('\n') || undefined, color: 0xf6304b, timestamp: new Date().toISOString() }] };
}
