const assert = require('assert');
const { startApi } = require('./helpers');
const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('../chaty-bails');
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const api = await startApi(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-')), NUM = '50411110000';
  const { state, saveCreds } = await useMultiFileAuthState(dir);
  const sock = makeWASocket({ auth: state, server: api.url });
  sock.ev.on('creds.update', saveCreds);
  const got = []; sock.ev.on('messages.upsert', ({ messages }) => got.push(...messages));
  await new Promise(r => sock.ev.on('connection.update', async u => {
    if (u.connection === 'connecting' && !state.creds.registered) { assert.strictEqual(await sock.requestPairingCode(NUM), 'CHATBOTS'); setTimeout(() => api.approve(NUM), 200); }
    if (u.connection === 'open') r();
  }));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const jid = '50499999999@s.whatsapp.net';
  const m = await sock.sendMessage(jid, { image: png, caption: 'mira' });
  await sock.sendMessage(jid, { sticker: png, mimetype: 'image/webp' });
  await sock.sendMessage(jid, { text: 'editado', edit: m.key }); await sock.sendMessage(jid, { delete: m.key }); await sock.sendMessage(jid, { react: { text: '👍', key: m.key } });
  const o = await api.outbox(NUM);
  assert(/^data:image\/png;base64,/.test(o[0].text) && o[1].text === 'mira' && /^stk\|/.test(o[2].text) && o[3].kind === 'edit' && o[4].kind === 'del' && o.length === 5, 'envío');
  await api.inject(NUM, { text: o[0].text });                         // el usuario manda una foto al bot
  const t0 = Date.now(); while (!got.length && Date.now() - t0 < 5000) await new Promise(r => setTimeout(r, 100));
  assert(got[0].message.imageMessage, 'no llegó como imageMessage');
  assert.deepStrictEqual(await downloadMediaMessage(got[0], 'buffer'), png);
  await assert.rejects(() => sock.sendMessage(jid, { image: Buffer.alloc(200000, 1) }), /pesa demasiado/);
  await assert.rejects(() => sock.sendMessage(jid, { video: png }), /no soportado/);
  sock.end(); await api.close(); console.log('✔ fotos (enviar, recibir, descargar), stickers, editar, borrar, reacción ignorada, foto muy pesada, tipo no soportado'); process.exit(0);
})().catch(e => { console.error('✘', e); process.exit(1); });
