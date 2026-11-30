const http = require('http'), path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process'), assert = require('assert');
const { createApp } = require('../host-panel/lib/app');
const { startApi } = require('./helpers');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const listen = h => new Promise(r => { const s = http.createServer(h); s.listen(0, () => r(s)); });
const until = async (fn, ms = 20000, what = '') => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(150); } throw new Error('Tiempo agotado: ' + what); };
const HS = 'host-secret-de-prueba-123456', RK = 'runner-key-de-prueba-123456', SS = 'session-secret-de-prueba-1234';

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'host-'));
  /* repo de prueba local = la plantilla del bot */
  const repo = path.join(tmp, 'repo'); fs.cpSync(path.join(__dirname, '../bot-template'), repo, { recursive: true });
  const g = (...a) => cp.execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a]);
  cp.execFileSync('git', ['init', '-q', '-b', 'main', repo]); g('add', '-A'); g('commit', '-q', '-m', 'v1');
  const pkgOK = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));

  /* Chaty falso */
  const codes = {}; const users = { '50499990001': 'Ana Pérez', '50499990002': 'Luis' };
  const chaty = await listen(async (req, res) => { let b = ''; for await (const c of req) b += c; b = JSON.parse(b);
    const out = (c, o) => { res.statusCode = c; res.end(JSON.stringify(o)); };
    if (b.secret !== HS) return out(403, { err: 'No autorizado' });
    if (!users[b.phone]) return out(404, { err: 'Ese número no está en Chaty' });
    if (b.a === 'host_code') { codes[b.phone] = b.code; return out(200, { ok: 1 }); }
    out(200, { ok: 1, name: users[b.phone] }); });
  const bails = await startApi();   // API Baileys (en memoria)
  let pkgToServe = pkgOK;
  const panelH = createApp({ UPSTASH_URL: '', UPSTASH_TOKEN: '', CHATY_URL: 'http://localhost:' + chaty.address().port, BAILS_SERVER: bails.url, HOST_SECRET: HS, RUNNER_KEY: RK, SESSION_SECRET: SS, MAX_SERVERS_USER: 5, MAX_SERVERS_GLOBAL: 0, POLL_MAX_S: 3, allowAnyRepo: true, ui: '<html>ok</html>', fetchPkg: async () => ({ pkg: pkgToServe, branch: 'main' }) });
  const panel = await listen(panelH), url = 'http://localhost:' + panel.address().port;
  const call = async (a, body = {}, token) => { const r = await fetch(url + '/api', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ a, ...body }) }); return { status: r.status, ...(await r.json()) }; };

  /* --- 1. cuenta: buscar número, código por Chaty, verificar --- */
  assert.strictEqual((await fetch(url + '/')).status, 200);
  assert.strictEqual((await call('h_lookup', { phone: '50400000000' })).found, false);
  const lk = await call('h_lookup', { phone: '50499990001' }); assert(lk.found && lk.name === 'Ana Pérez');
  assert.strictEqual((await call('h_code', { phone: '50400000000' })).status, 404);
  assert.strictEqual((await call('h_code', { phone: '50499990001' })).ok, 1); assert(/^\d{6}$/.test(codes['50499990001']));
  assert.strictEqual((await call('h_verify', { phone: '50499990001', code: '000000' })).status, 403);
  const v = await call('h_verify', { phone: '50499990001', code: codes['50499990001'] }); assert(v.token && v.user.name === 'Ana Pérez');
  assert.strictEqual((await call('h_verify', { phone: '50499990001', code: codes['50499990001'] })).status, 410);   // el código sirve una sola vez
  const T = v.token;
  assert.strictEqual((await call('h_me')).status, 401); assert.strictEqual((await call('h_me', {}, T + 'x')).status, 401);
  await call('h_code', { phone: '50499990002' }); const T2 = (await call('h_verify', { phone: '50499990002', code: codes['50499990002'] })).token;
  console.log('✔ cuenta: búsqueda, código por Chaty, verificación, sesión firmada');

  /* --- 2. límites --- */
  const ids = []; for (let i = 0; i < 5; i++) { const r = await call('s_create', { name: 'srv ' + i, type: 'chaty' }, T); assert(r.server, JSON.stringify(r)); ids.push(r.server.id); }
  assert.strictEqual((await call('s_create', { name: 'sexto', type: 'chaty' }, T)).status, 400);
  assert.strictEqual((await call('s_create', { name: 'x', type: 'node' }, T2)).status, 400);
  for (const id of ids.slice(1)) await call('s_delete', { sid: id }, T);
  const SID = ids[0]; assert.strictEqual((await call('s_get', { sid: SID }, T2)).status, 404);
  console.log('✔ máximo 5 servidores por cuenta y aislamiento entre usuarios');

  /* --- 3. verificación de compatibilidad con chaty-bails --- */
  pkgToServe = { name: 'bot-malo', scripts: { start: 'node i.js' }, dependencies: { '@whiskeysockets/baileys': '^6.7.0' } };
  let r = await call('s_startup', { sid: SID, repo: repo, branch: 'main' }, T); assert(r.ok === false && /WhatsApp original/.test(r.reason), JSON.stringify(r));
  pkgToServe = { name: 'sin-nada', scripts: { start: 'node i.js' }, dependencies: {} };
  r = await call('s_startup', { sid: SID, repo, branch: 'main' }, T); assert(r.ok === false && /chaty-bails/.test(r.reason));
  pkgToServe = pkgOK;
  assert.strictEqual((await call('s_startup', { sid: SID, repo, branch: 'main', start: 'rm -rf /' }, T)).status, 400);
  assert.strictEqual((await call('s_startup', { sid: SID, repo, branch: 'main', env: 'PATH=/x' }, T)).status, 400);
  console.log('✔ rechaza Baileys original, repos sin chaty-bails, comandos y variables peligrosas');

  /* --- 4. arrancar el runner real y instalar el bot --- */
  assert.strictEqual((await call('s_startup', { sid: SID, repo, branch: 'main' }, T)).status, 503);   // runner apagado
  const RUN = path.join(tmp, 'servers'); let rlog = '';
  const runner = cp.spawn('node', ['runner.js'], { cwd: path.join(__dirname, '../host-runner'), env: { ...process.env, HOST_URL: url, RUNNER_KEY: RK, SERVERS_DIR: RUN, ALLOW_ANY_REPO: '1', EXTRA_ENV: '{"npm_config_offline":"true"}' } });
  runner.stdout.on('data', d => rlog += d); runner.stderr.on('data', d => rlog += d);
  await until(() => /Conectado al panel/.test(rlog), 8000, 'runner conecta');
  r = await call('s_startup', { sid: SID, repo, branch: 'main', env: 'MI_VAR=hola' }, T); assert(r.ok && r.installing, JSON.stringify(r));
  let last = 0, text = '';
  const logs = async () => { const x = await call('s_logs', { sid: SID, since: last }, T); last = x.last; text += x.lines.map(l => l.x).join('\n') + '\n'; return x; };
  await until(async () => { await logs(); return /CHAT-BOTS/.test(text); }, 60000, 'código en la consola:\n' + rlog + text);
  assert(/Descargando|Instalando|Instalado/.test(text));
  console.log('✔ instala el repositorio, npm install y arranca el bot; la consola muestra CHAT-BOTS');

  /* --- 5. vincular y chatear --- */
  assert.strictEqual((await bails.approve('50499990001', 'CHAT-BOTS')).status, 200);
  await until(async () => { await logs(); return /conectado como 50499990001/.test(text); }, 15000, 'bot conectado:\n' + text);
  assert.strictEqual((await call('h_me', {}, T)).servers[0].status, 'running');
  await bails.inject('50499990001', { text: '.ping' });
  await until(async () => (await bails.outbox('50499990001')).some(m => /Pong/.test(m.text)), 10000, 'respuesta del bot');
  console.log('✔ el bot se vincula con CHAT-BOTS, queda "running" y responde mensajes');

  /* --- 6. archivos --- */
  let f = await call('s_files', { sid: SID, path: '' }, T); assert(f.entries.some(e => e.n === 'index.js') && !f.entries.some(e => e.n === '.git'), JSON.stringify(f));
  f = await call('s_files', { sid: SID, path: 'commands' }, T); assert(f.entries.some(e => e.n === 'eco.js'));
  f = await call('s_file', { sid: SID, path: 'config.js' }, T); assert(/botName/.test(f.text));
  assert(/Ruta no permitida/.test((await call('s_files', { sid: SID, path: '../../..' }, T)).err));
  assert(/Ruta no permitida/.test((await call('s_file', { sid: SID, path: '../../meta.json' }, T)).err));
  assert(/no se puede/.test((await call('s_rm', { sid: SID, path: '.git' }, T)).err));
  assert.strictEqual((await call('s_rm', { sid: SID, path: 'commands/eco.js' }, T)).ok, 1);
  f = await call('s_files', { sid: SID, path: 'commands' }, T); assert(!f.entries.some(e => e.n === 'eco.js'));
  console.log('✔ archivos: listar, ver, borrar; bloquea salirse de la carpeta y borrar .git');

  /* --- 7. controles: detener, iniciar, reiniciar, actualizar --- */
  await call('s_power', { sid: SID, op: 'stop' }, T);
  await until(async () => (await call('s_get', { sid: SID }, T)).server.status === 'offline', 12000, 'detenido');
  await call('s_power', { sid: SID, op: 'start' }, T);
  await until(async () => (await call('s_get', { sid: SID }, T)).server.status === 'running', 12000, 'iniciado');
  await call('s_power', { sid: SID, op: 'restart' }, T); await sleep(1500);
  await until(async () => (await call('s_get', { sid: SID }, T)).server.status === 'running', 12000, 'reiniciado');
  fs.writeFileSync(path.join(repo, 'NUEVO.txt'), 'archivo nuevo'); g('add', '-A'); g('commit', '-q', '-m', 'v2');
  await call('s_power', { sid: SID, op: 'update' }, T);
  await until(async () => (await call('s_files', { sid: SID, path: '' }, T)).entries.some(e => e.n === 'NUEVO.txt'), 30000, 'actualizar trae archivos nuevos');
  await until(async () => (await call('s_get', { sid: SID }, T)).server.status === 'running', 15000, 'vuelve a encender tras actualizar');
  assert(!/CHAT-BOTS/.test((await (async () => { let t2 = ''; const x = await call('s_logs', { sid: SID, since: last }, T); return x.lines.map(l => l.x).join('\n'); })())), 'tras actualizar no debe pedir vincular otra vez (la sesión se conserva)');
  assert.strictEqual((await call('s_stdin', { sid: SID, line: 'hola' }, T)).ok, 1);
  console.log('✔ iniciar, detener, reiniciar, actualizar (trae archivos nuevos, conserva la sesión), escribir en consola');

  /* --- 8. seguridad de comandos y borrado --- */
  const bad = JSON.stringify({ cid: 'zz', kind: 'destroy', sid: SID, t: Math.floor(Date.now() / 1000) });
  await panelH.store.add('hq:main', { c: bad, sig: 'firma-falsa' }); await panelH.store.notify('hqn:main');
  await until(() => /firma inválida/.test(rlog), 6000, 'firma falsa ignorada'); assert(fs.existsSync(path.join(RUN, SID)));
  await call('s_delete', { sid: SID }, T);
  await until(() => !fs.existsSync(path.join(RUN, SID)), 12000, 'borra los archivos del servidor');
  assert.strictEqual((await call('h_me', {}, T)).servers.length, 0);
  console.log('✔ comandos con firma falsa se ignoran; borrar el servidor limpia todo');

  runner.kill(); await bails.close(); chaty.close(); panel.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log('\nTODO OK (hosting)'); process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
