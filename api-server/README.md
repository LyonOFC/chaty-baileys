# API Baileys (para Vercel)

Conecta los bots (que usan `chaty-bails`) con la app Chaty. Una función de Node que guarda los mensajes de los bots en la **Turso** de Chaty (tablas `bails_*`, se crean solas). Esperar mensajes no gasta cupo de lecturas ni de comandos, así que no hay un límite práctico de bots por la base de datos.

## Claves
Ya están en `config.js` (Turso y `APP_SECRET`, que es `BAILS_SECRET` en el config de Chaty). Las variables de entorno de Vercel con los mismos nombres, si las pones, tienen prioridad. Si no hay Turso usa Upstash (`UPSTASH_REDIS_REST_URL`/`TOKEN`), y sin ninguno usa memoria (solo para pruebas).

## Subir a Vercel
Importa el repo con **Root Directory = `api-server`** y haz Deploy. En `https://TU-API.vercel.app` (con curl) debe salir `"store":"turso","secret":true,"chaty":true`.

## Capacidad
Cada bot mantiene una conexión en vivo con esta API: los mensajes le llegan al instante, hay un latido cada 3 s y, si se corta en silencio, el bot reconecta solo en unos 8 s. La conexión se renueva cada `STREAM_MAX_S` segundos (55 por defecto). Con 55 s cada bot usa unas 47 mil invocaciones al mes, y Vercel gratis (Hobby) incluye 1 millón: unos 20 bots. Si tu Vercel permite funciones largas, pon `STREAM_MAX_S=280`: baja a unas 9 mil por bot (más de 100 bots). Para más, sube el plan o corre esta misma API en cualquier servidor con Node (`node server.js`, por ejemplo en Railway).

## Probar en local
`node server.js` (memoria, sin Chaty: las respuestas del bot quedan en `bot_outbox`).
