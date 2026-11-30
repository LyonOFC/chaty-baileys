# Bot plantilla para Chaty

Bot mini con el mismo esquema de un bot de WhatsApp (Baileys): conexión, vinculación por código, comandos en `/commands`.

## Probar
1. Edita `config.js` (nombre, prefijo, tu número de Chaty en `owner` y `phoneNumber`).
2. `npm install` y `npm start`.
3. Aparece **CHAT-BOTS**: ingrésalo en Chaty (Dispositivos vinculados). Cuando conecte, escribe `.menu`.

## Crear un comando
Copia `commands/eco.js`, cambia `name`, `desc` y `run`. Se carga solo. `owner: true` lo limita al dueño.

## Subirlo
- A GitHub: sube todo menos `session/` y `node_modules/` (ya están en `.gitignore`), y luego impórtalo en el hosting.
- Para usarlo fuera de este proyecto cambia en `package.json` la dependencia por `"@whiskeysockets/baileys": "npm:chaty-bails@^1.0.0"`.

## Servidor
El bot necesita la API: `CHATY_BAILS_SERVER=https://TU-PROYECTO.vercel.app npm start` (ver `api-server/README.md`).
