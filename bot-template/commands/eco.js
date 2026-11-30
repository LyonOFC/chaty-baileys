module.exports = {
  name: 'eco',
  desc: 'Repite lo que escribas: .eco hola',
  run: async ({ reply, text }) => reply(text || 'Escribe algo después del comando. Ej: .eco hola')
};
