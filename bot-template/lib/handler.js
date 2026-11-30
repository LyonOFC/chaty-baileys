const fs = require('fs');
const path = require('path');
const config = require('../config');

// Carga automáticamente todos los archivos de /commands
const commands = new Map();
for (const f of fs.readdirSync(path.join(__dirname, '../commands')).filter(f => f.endsWith('.js'))) {
  const c = require('../commands/' + f);
  for (const name of [].concat(c.name)) commands.set(name, c);
}

const bodyOf = m => {
  const c = m.message || {};
  return c.conversation || (c.extendedTextMessage && c.extendedTextMessage.text) || (c.imageMessage && c.imageMessage.caption) || '';
};

async function handleMessage(sock, m) {
  const text = bodyOf(m).trim();
  if (!text.startsWith(config.prefix)) return;
  const [cmd, ...args] = text.slice(config.prefix.length).split(/\s+/);
  const command = commands.get(cmd.toLowerCase());
  if (!command) return;

  const from = m.key.remoteJid;
  const sender = (m.key.participant || from).split('@')[0];
  const isOwner = config.owner.includes(sender);
  if (command.owner && !isOwner) return sock.sendMessage(from, { text: '⛔ Solo el dueño puede usar este comando.' }, { quoted: m });

  const reply = t => sock.sendMessage(from, { text: t }, { quoted: m });
  await command.run({ sock, m, from, sender, args, text: args.join(' '), reply, isOwner, config, commands });
}

module.exports = { handleMessage, commands };
