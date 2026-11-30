module.exports = {
  name: ['ping', 'p'],
  desc: 'Comprueba que el bot responde',
  run: async ({ reply, m }) => {
    const ms = Date.now() - (m.messageTimestamp * 1000);
    await reply('🏓 Pong! (' + Math.max(ms, 0) + ' ms)');
  }
};
