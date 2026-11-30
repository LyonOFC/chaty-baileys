module.exports = {
  name: ['menu', 'help', 'ayuda'],
  desc: 'Muestra los comandos',
  run: async ({ reply, commands, config, sender }) => {
    const seen = new Set(), lines = [];
    for (const c of commands.values()) { if (seen.has(c)) continue; seen.add(c); lines.push(config.prefix + [].concat(c.name)[0] + ' — ' + c.desc); }
    await reply('🤖 *' + config.botName + '*\nHola @' + sender + '\n\n' + lines.join('\n'));
  }
};
