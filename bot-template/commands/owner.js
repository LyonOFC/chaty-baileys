module.exports = {
  name: 'dueno',
  owner: true,
  desc: 'Solo dueño: ejemplo de comando protegido',
  run: async ({ reply }) => reply('👑 Hola jefe, este comando es solo tuyo.')
};
