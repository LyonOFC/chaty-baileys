// Para probar localmente: node server.js  (sin Upstash usa memoria)
const http = require('http');
const h = require('./lib/app').createApp();
const port = process.env.PORT || 8787;
http.createServer(h).listen(port, () => console.log('API Baileys en http://localhost:' + port + ' (' + h.store.kind + ')'));
