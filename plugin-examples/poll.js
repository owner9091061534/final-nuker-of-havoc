// Message box: question | option 1 | option 2 ...
export const name = 'Poll';

export function run({ text }) {
  const [question, ...options] = text.split('|').map((s) => s.trim()).filter(Boolean);
  if (!question || options.length < 2) throw new Error('Write: question | option 1 | option 2');
  const numbers = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
  return { content: `📊 **${question}**\n${options.slice(0, 9).map((o, i) => `${numbers[i]} ${o}`).join('\n')}` };
}
