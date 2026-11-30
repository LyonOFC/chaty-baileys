module.exports = {
  name: 'grupo',
  desc: 'Muestra los miembros del grupo',
  run: async ({ sock, from, reply }) => {
    if (!from.endsWith('@g.us')) return reply('Este comando es solo para grupos.');
    const g = await sock.groupMetadata(from);
    await reply('👥 *' + g.subject + '* — ' + g.participants.length + ' miembros\n' + g.participants.map(p => '• ' + (p.name || p.id.split('@')[0]) + (p.admin ? ' (admin)' : '')).join('\n'));
  }
};
