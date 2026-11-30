const http = require('http');
const { createApp } = require('../api-server/lib/app');
const SECRET = 'secreto-de-prueba-1234567890';
async function startApi() {
  const h = createApp({ APP_SECRET: SECRET, POLL_MAX_S: 3, UPSTASH_URL: '', UPSTASH_TOKEN: '' });
  const srv = http.createServer(h); await new Promise(r => srv.listen(0, r));
  const url = 'http://localhost:' + srv.address().port;
  const call = async (a, body = {}, token) => { const r = await fetch(url + '/api', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ a, ...body }) }); return { status: r.status, ...(await r.json()) }; };
  return {
    url, call, SECRET,
    approve: (phone, code = 'CHATBOTS') => call('bot_approve', { secret: SECRET, phone, code }),
    inject: (bot, event) => call('bot_ingest', { secret: SECRET, bot, event: { from: '50498765432', name: 'Ana', chat: event.group || '50498765432', g: !!event.group, ...event } }),
    outbox: async (bot) => (await call('bot_outbox', { secret: SECRET, bot, since: 0 })).items,
    close: () => { srv.closeAllConnections(); return new Promise(r => srv.close(r)); }
  };
}
module.exports = { startApi, SECRET };
