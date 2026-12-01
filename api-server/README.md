# API Baileys (para Vercel)

Conecta los bots con la app Chaty. Una función de Node + Upstash Redis. **No lleva claves en el código** (el repositorio es público): van en las variables de Vercel.

## Claves
Ya están en `config.js` (Upstash y `APP_SECRET`, que es `BAILS_SECRET` en el config de Chaty). Las variables de entorno de Vercel con los mismos nombres, si las pones, tienen prioridad.

## Subir a Vercel
Importa el repo con **Root Directory = `api-server`**, haz Deploy. En `https://TU-API.vercel.app/` debe salir `"store":"upstash","secret":true`.
Si dice `memory`, faltan las llaves de Upstash.

## Notas
- Cada bot conectado hace una petición larga (~25 s) que consume comandos de Upstash. Si Vercel corta a los 10 s, agrega `BOT_POLL_MAX=8`.
- Probar en local: `node server.js` (memoria, sin Chaty: las respuestas del bot quedan en `bot_outbox`).
