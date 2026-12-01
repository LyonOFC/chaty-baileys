// Prueba la API Baileys conectada a (un Chaty simulado) + la librería: vinculación, avisos, mensajes de ida y vuelta, grupos.
const http = require('http'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { createApp } = require('../api-server/lib/app');
const { default: makeWASocket, useMultiFileAuthState } = require('../chaty-bails');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const listen = h => new Promise(r => { const s = http.createServer(h); s.listen(0, () => r(s)); });
const SECRET = 'clave-compartida-de-prueba-123456', NUM = '50422220002', GID = 'g_ab12cd34ef56', DM = 'p_50411110001_50422220002';
(async () => {
  const hooks = []; let nextId = 500;
  const chaty = await listen(async (req, res) => { let b = ''; for await (const c of req) b += c; b = JSON.parse(b); hooks.push(b);
    const out = (c, o) => { res.statusCode = c; res.end(JSON.stringify(o)); };
    if (b.a !== 'bot_hook' || b.secret !== SECRET) return out(403, { err: 'No autorizado' });
    if (b.kind === 'pair') return b.phone === '50400000000' ? out(404, { err: 'Ese número no está en Chaty' }) : out(200, { ok: 1 });
    if (b.kind === 'send') return out(200, { ok: 1, msg: { i: ++nextId, x: b.text, t: 1700000000 }, chat: b.chat || DM });
    if (b.kind === 'group') return out(200, { id: b.chat, name: 'Equipo', admin: '50411110001', created: 1700000000, members: [{ id: '50411110001', name: 'Ana', admin: true }, { id: NUM, name: 'Luis', admin: false }] });
    out(200, { ok: 1 }); });
  const h = createApp({ UPSTASH_URL: '', UPSTASH_TOKEN: '', APP_SECRET: SECRET, CHATY_URL: 'http://localhost:' + chaty.address().port, POLL_MAX_S: 3 });
  const api = await listen(h), url = 'http://localhost:' + api.address().port;
  const call = async (a, body = {}) => { const r = await fetch(url + '/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a, ...body }) }); return { status: r.status, ...(await r.json()) }; };

  assert.strictEqual((await call('bot_pair', { phone: '50400000000', code: 'CHATBOTS' })).status, 404);   // número que no existe en Chaty
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cn-')), { state, saveCreds } = await useMultiFileAuthState(dir);
  const sock = makeWASocket({ auth: state, server: url }); sock.ev.on('creds.update', saveCreds);
  const got = []; sock.ev.on('messages.upsert', ({ messages }) => got.push(...messages));
  await new Promise(r => sock.ev.on('connection.update', async u => {
    if (u.connection === 'connecting' && !state.creds.registered) { assert.strictEqual(await sock.requestPairingCode(NUM), 'CHATBOTS');
      const p = hooks.find(x => x.kind === 'pair' && x.phone === NUM); assert(p && p.notify === true && !('code' in p), 'Chaty recibe el aviso de vinculación, sin el código');
      const pd = await call('bot_pending', { secret: SECRET, phone: NUM }); assert(pd.pending && pd.pending.device && !('code' in pd.pending), 'bot_pending no revela el código');
      assert.strictEqual((await call('bot_approve', { secret: 'mala', phone: NUM, code: 'CHATBOTS' })).status, 403);
      assert.strictEqual((await call('bot_approve', { secret: SECRET, phone: NUM, code: 'CHAT-BOTS' })).status, 200);   // lo que hace Chaty al recibir el código en el chat oficial
    }
    if (u.connection === 'open') r(); }));
  assert.strictEqual((await call('bot_pair', { phone: NUM, code: 'CHATBOTS' })).status, 200);
  assert.strictEqual(hooks.filter(x => x.kind === 'pair' && x.phone === NUM).pop().notify, false, 'segundo intento seguido no vuelve a notificar');
  console.log('✔ vinculación: Chaty recibe el aviso (sin el código), el código se aprueba desde Chaty y el bot conecta');

  const ing = e => call('bot_ingest', { secret: SECRET, bot: NUM, event: e });
  await ing({ chat: DM, from: '50411110001', name: 'Ana', text: '.ping', g: false, mid: 321 });
  await ing({ chat: GID, from: '50411110001', name: 'Ana', text: '.grupo', g: true, mid: 322 });
  const t0 = Date.now(); while (got.length < 2 && Date.now() - t0 < 6000) await sleep(100);
  assert(got[0].key.id === '321' && got[0].key.remoteJid === '50411110001@s.whatsapp.net' && !got[0].key.participant, 'privado con id real');
  assert(got[1].key.id === '322' && got[1].key.remoteJid === GID + '@g.us' && got[1].key.participant === '50411110001@s.whatsapp.net', 'grupo con id real');
  console.log('✔ llegan mensajes privados y de grupo con el id real de Chaty');

  const r1 = await sock.sendMessage(got[0].key.remoteJid, { text: 'Pong' }, { quoted: got[0] });
  const s1 = hooks.filter(x => x.kind === 'send').pop(); assert(s1.bot === NUM && s1.chat === DM && s1.reply === 321 && s1.text === 'Pong', JSON.stringify(s1));
  assert.strictEqual(r1.key.id, '501');
  await sock.sendMessage(got[0].key.remoteJid, { text: 'editado', edit: r1.key }); const e1 = hooks.filter(x => x.kind === 'edit').pop(); assert(e1.chat === DM && e1.id === 501 && e1.text === 'editado');
  await sock.sendMessage(got[0].key.remoteJid, { delete: r1.key }); assert.strictEqual(hooks.filter(x => x.kind === 'del').pop().id, 501);
  await sock.sendMessage(got[1].key.remoteJid, { text: 'hola grupo' }, { quoted: got[1] });
  const s2 = hooks.filter(x => x.kind === 'send').pop(); assert(s2.chat === GID && s2.reply === 322, 'responde en el grupo con el id completo');
  const g = await sock.groupMetadata(GID + '@g.us'); assert(g.subject === 'Equipo' && g.participants.length === 2 && g.participants[0].admin === 'admin' && hooks.filter(x => x.kind === 'group').pop().chat === GID);
  await sock.sendMessage('50499998888@s.whatsapp.net', { text: 'por número' }); assert.strictEqual(hooks.filter(x => x.kind === 'send').pop().to, '50499998888');
  console.log('✔ el bot responde citando, edita, borra, escribe en grupos y por número; groupMetadata funciona');

  assert.strictEqual((await call('bot_unlink', { secret: SECRET, phone: NUM })).status, 200);
  const t1 = Date.now(); while (Date.now() - t1 < 6000) { try { await sock.sendMessage(got[0].key.remoteJid, { text: 'x' }); } catch (e) { break; } await sleep(300); }
  const r = await call('bot_me'); assert.strictEqual(r.status, 401);
  sock.end(); await new Promise(r => { api.closeAllConnections(); api.close(r); }); chaty.close();
  console.log('✔ desvincular invalida la sesión del bot\n\nTODO OK (conexión)'); process.exit(0);
})().catch(e => { console.error('✘', e); process.exit(1); });
