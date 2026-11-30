module.exports = {
  name: 'info',
  desc: 'Datos del chat y de quien escribe',
  run: async ({ reply, from, sender, m }) => {
    const grupo = from.endsWith('@g.us');
    await reply('👤 Tú: ' + (m.pushName || sender) + ' (' + sender + ')\n💬 Chat: ' + (grupo ? 'grupo' : 'privado'));
  }
};
