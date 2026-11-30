# API Baileys (para Vercel)

Es la página aparte que conecta los bots con Chaty. Sin dependencias raras: una función de Node + Upstash Redis (la misma base de Upstash de Chaty sirve).

## Subir a Vercel
1. Sube **solo esta carpeta** (`api-server`) a un repo nuevo de GitHub (ej. `chaty-bails-api`), con todo su contenido en la raíz del repo.
2. En Vercel: **Add New → Project** → elige ese repo → **Deploy** (sin cambiar nada).
3. Las llaves de Upstash y `APP_SECRET` ya vienen puestas en `config.js`, no hay que configurar nada más. (Si algún día quieres cambiarlas, usa Settings → Environment Variables con estos nombres:)
   - `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (los de tu Upstash)
   - `APP_SECRET` (inventa una clave larga; la usará Chaty más adelante)
   
   (o pégalas directo en `config.js` si tu repo es privado). Luego **Redeploy**.
4. Abre `https://TU-PROYECTO.vercel.app/` → debe mostrar `{"ok":1,"store":"upstash","secret":true}`.
5. En el bot, pon esa dirección: `CHATY_BAILS_SERVER=https://TU-PROYECTO.vercel.app` o `makeWASocket({ server: '...' })`. También puedes cambiar `DEFAULT_SERVER` en `chaty-bails/lib/constants.js`.

Si `store` dice `memory`, faltan las llaves de Upstash (en memoria Vercel pierde todo entre peticiones).

## Probar local
`node server.js` (usa memoria). Las acciones están en `../PROTOCOL.md`.

## Notas
- Cada bot conectado hace una petición larga (~25 s) y consume comandos de Upstash; con pocos bots entra en el plan gratis. Si Vercel corta las peticiones a los 10 s, agrega `BOT_POLL_MAX=8`.
- El token del bot se entrega una sola vez al aprobar la vinculación.
