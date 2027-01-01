# Kyzex's Portal (web)

## Vercel-এ host করা (একটা পদ্ধতি বেছে নিন)
**GitHub দিয়ে (PC থেকে সহজ)**
1. GitHub-এ নতুন **private** repository বানান।
2. এই folder-এর ভেতরের সব file আর folder upload করুন (`index.html` যেন সবার উপরে থাকে)।
3. https://vercel.com/new → repository import → Framework: **Other** → **Deploy**।

**PC থেকে**: Node.js থাকলে এই folder-এ `npx vercel --prod` চালান।

Netlify Drop বা সাধারণ static hosting-এ চলবে না, কারণ `api/discord.js` লাগে।

## ব্যবহার
- Site খুলে bot token দিন। "Remember" শুধু নিজের device-এ টিক দেবেন।
- Developer Portal-এ bot-এর **Server Members Intent** চালু রাখুন।
- Bot-এর role উপরের দিকে রাখুন।
- বড় কাজ (অনেক channel) চলার সময় tab বন্ধ করবেন না।

## Desktop app থেকে যা নেই
Bot online দেখানো, bot status, console, slash commands, `.py` plugins, Owner Portal, Team section।
Presets, theme, নাম আর logo প্রতিটা browser-এ আলাদা করে save হয়।

## Security
- Token server-এ save বা log করা হয় না, তবে প্রতিটা request-এ আপনার Vercel function দিয়ে যায়।
- Token কাউকে দেবেন না। ফাঁস হলে Developer Portal থেকে **Reset Token** করুন।

## Messaging plugins
**Plugins** বা Messaging page → **Add plugin** → file বেছে নিন, সাথে সাথে ব্যবহার করা যাবে। `plugin-examples/` folder-এ ৩টা নমুনা আছে।
- `.txt`: তৈরি message। `{text}` লিখলে সেখানে আপনার typed text বসবে।
- `.js`: `export const name = '...'` আর `export function run({ text }) { return 'message' }`।
  `{ content, embeds }` বা একাধিক message-এর list-ও return করা যায় (সর্বোচ্চ ৫টা)।
- `.py` plugin এখানে চলে না। Plugin প্রতিটা browser-এ আলাদা করে save হয়।
