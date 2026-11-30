// Configuración del bot. Edita solo este archivo.
module.exports = {
  botName: 'Mi Bot',
  prefix: '.',                       // los comandos empiezan con este símbolo: .menu  .ping
  owner: ['50400000000'],            // tu número de Chaty (con código de país, sin +)
  phoneNumber: process.env.BOT_NUMBER || '50400000000', // número de Chaty con el que se vincula el bot
  sessionFolder: 'session',          // aquí se guarda la sesión (no la subas a GitHub)
  pairingCode: 'CHATBOTS'            // código de vinculación de 8 caracteres (se muestra CHAT-BOTS)
};
