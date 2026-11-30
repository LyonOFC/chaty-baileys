# Protocolo de la API Baileys (lo que el hosting/app deben implementar)

`chaty-bails` habla con un servidor por `POST {server}/api` con JSON `{ "a": "<acción>", ... }`.
Con sesión: cabecera `Authorization: Bearer <token>` (igual que ya hace tu app Chaty).
Lo implementa `api-server/` (Vercel + Upstash; en local usa memoria).

| Acción | Envía | Responde |
|---|---|---|
| `bot_pair` (sin token) | `phone`, `code` (8 letras/números, ej. CHATBOTS), `device` | `{ ok, pid }` — crea la solicitud y **aquí irá la notificación a la app** (después) |
| `bot_pair_status` (sin token) | `pid` | `{ status: pending\|approved\|rejected\|expired, token, me:{id,name} }` — pasa a `approved` cuando el usuario mete el código en la app |
| `bot_me` | — | `{ id, name }` (401 si el token ya no sirve) |
| `bot_poll` | `since` (último id visto), `wait` (seg, máx 20) | `{ events:[...], last }` — espera hasta `wait` seg si no hay nada |
| `bot_send` | `chat` (id de chat) **o** `to` (número), `text`, `reply` (id mensaje) | `{ ok, msg:{i,x,t}, chat }` |
| `bot_edit` / `bot_del` | `chat`, `id` (+ `text`) | `{ ok }` |
| `bot_typing` / `bot_read` | `chat` o `to` | `{ ok }` |
| `bot_group` | `chat` | `{ id, name, admin, created, members:[{id,name,admin}] }` |
| `bot_profile` / `bot_logout` | `name`/`bio` / — | `{ ok }` |

**Evento** (dentro de `events`): `{ i, chat, from, name, text, t, g, q }`
`i` = id creciente del mensaje, `chat` = id del chat en Chaty, `from` = número de quien escribe,
`g` = true si es grupo, `q` = `{i,f,x}` si responde a otro mensaje. Para ediciones/borrados: `kind:'update'` (+ `deleted:true`).
`text` usa el mismo formato de Chaty: texto, `data:image/...;base64,...` (foto) o `stk|emoji||data:image/...` (sticker).

## Acciones para el servidor de Chaty (llevan `"secret": APP_SECRET` en el cuerpo)
| Acción | Envía | Hace |
|---|---|---|
| `bot_pending` | `phone` | `{ pending:{code,pid}\|null }` — ¿hay un bot esperando vincularse con ese número? (para la notificación, después) |
| `bot_approve` | `phone`, `code` (con o sin guion), `name?` | aprueba la vinculación cuando el usuario escribe el código en la app |
| `bot_reject` | `phone` | rechaza la solicitud |
| `bot_ingest` | `bot` (número del bot), `event:{chat,from,name,text,g,q}` | entrega un mensaje al bot (llega por `bot_poll`) |
| `bot_group_set` | `chat`, `group:{id,name,admin,created,members}` | guarda los datos de un grupo para `groupMetadata` |
| `bot_outbox` | `bot`, `since` | lee lo que el bot quiere enviar (`kind`: send, edit, del, typing, read, profile); o pon `CHATY_HOOK_URL` y la API te lo manda por POST |
