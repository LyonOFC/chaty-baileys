// Conexión del bot. Es el mismo esquema de un bot de WhatsApp con Baileys.
const {
  default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers
} = require('@whiskeysockets/baileys');
const config = require('./config');
const { handleMessage } = require('./lib/handler');

let pairing = false;

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(config.sessionFolder);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({ version, auth: state, browser: Browsers.ubuntu('Chrome'), printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);

  // Vinculación por código (solo la primera vez)
  sock.ev.on('connection.update', async ({ connection }) => {
    if (connection === 'connecting' && !sock.authState.creds.registered && !pairing) {
      pairing = true;
      try {
        const code = await sock.requestPairingCode(config.phoneNumber, config.pairingCode);
        console.log('\n  Código de vinculación:  ' + code.match(/.{1,4}/g).join('-'));
        console.log('  Te llegó un aviso del chat oficial de Chaty: escribe ahí este código para vincular el bot.\n');
      } catch (e) { pairing = false; console.log('No se pudo pedir el código:', e.message); }
    }
  });

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') console.log('✅ ' + config.botName + ' conectado como ' + sock.user.id.split('@')[0]);
    if (connection === 'close') {
      const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output && lastDisconnect.error.output.statusCode;
      if (code === DisconnectReason.loggedOut) {
        console.log('Sesión cerrada. Borra la carpeta "' + config.sessionFolder + '" y vuelve a iniciar para vincular de nuevo.');
        process.exit(1);
      }
      console.log('Conexión cerrada (' + code + '). Reconectando…');
      pairing = false;
      setTimeout(start, 3000);
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      if (!m.message || m.key.fromMe) continue;
      try { await handleMessage(sock, m); } catch (e) { console.error('Error en comando:', e); }
    }
  });
}

start();
