const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), assert = require('assert');
const { startApi } = require('./helpers');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const botDir = path.join(__dirname, '../bot-template');
const NUM = '50412345678';

(async () => {
  fs.rmSync(path.join(botDir, 'session'), { recursive: true, force: true });
  const api = await startApi();
  // seguridad básica de la API
  assert.strictEqual((await api.call('bot_ingest', { secret: 'mala', bot: NUM, event: {} })).status, 403);
  assert.strictEqual((await api.call('bot_send', { to: '1', text: 'x' })).status, 401);
  assert.strictEqual((await api.call('bot_pair', { phone: NUM, code: 'corto' })).status, 400);
  assert.strictEqual((await api.call('constructor')).status, 400);
  console.log('✔ API: secreto, token y validaciones');

  const env = { ...process.env, CHATY_BAILS_SERVER: api.url, BOT_NUMBER: NUM };
  let log = '';
  const run = () => { const p = spawn('node', ['index.js'], { cwd: botDir, env }); p.stdout.on('data', d => log += d); p.stderr.on('data', d => log += d); return p; };
  const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(100); } return false; };

  let bot = run();
  assert(await until(() => /CHAT-BOTS/.test(log)), 'no mostró CHAT-BOTS:\n' + log);
  assert.strictEqual((await api.approve(NUM, 'MALCODIG')).status, 404);       // código equivocado no aprueba
  assert.strictEqual((await api.approve(NUM, 'CHAT-BOTS')).status, 200);       // el usuario lo escribe con guion
  assert(await until(() => /conectado como 50412345678/.test(log)), 'no conectó:\n' + log);
  console.log('✔ vinculación: código CHAT-BOTS aprobado desde la app y bot conectado');

  await api.inject(NUM, { text: '.ping' }); await api.inject(NUM, { text: '.eco hola mundo' }); await api.inject(NUM, { text: 'texto normal' });
  await api.inject(NUM, { text: '.dueno' }); await api.inject(NUM, { text: '.grupo', group: 'GRP1', from: '50411112222' });
  assert(await until(async () => (await api.outbox(NUM)).length >= 4), 'faltan respuestas');
  await sleep(300);
  const s = await api.outbox(NUM);
  assert(s[0].text.startsWith('🏓 Pong') && s[0].chat === '50498765432' && s[0].reply === 1, 'ping ' + JSON.stringify(s[0]));
  assert(s[1].text === 'hola mundo', 'eco');
  assert(/Solo el dueño/.test(s[2].text), 'owner');
  assert(s[3].chat === 'GRP1' && /Grupo.*0 miembros/s.test(s[3].text), 'grupo ' + JSON.stringify(s[3]));
  assert.strictEqual(s.length, 4, 'respondió a texto normal');
  console.log('✔ comandos (respuestas citadas, sin responder a texto normal, grupos)');

  const before = s.length; bot.kill(); await sleep(300); log = '';
  bot = run();
  assert(await until(() => /conectado como/.test(log)), 'no reconectó');
  assert(!/Código de vinculación/.test(log), 'volvió a pedir código');
  await api.inject(NUM, { text: '.ping' });
  assert(await until(async () => (await api.outbox(NUM)).length > before), 'no respondió tras reiniciar');
  assert.strictEqual((await api.outbox(NUM)).length, before + 1, 'reprocesó mensajes viejos');
  console.log('✔ sesión guardada: reinicia sin pedir código ni repetir mensajes');

  bot.kill(); await api.close();
  fs.rmSync(path.join(botDir, 'session'), { recursive: true, force: true });
  console.log('\nTODO OK'); process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
