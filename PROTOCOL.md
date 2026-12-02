# Protocolo de Chaty Baileys

`bot (chaty-bails, en cualquier servidor) → API (Vercel) → Chaty`

Todo va por `POST {servidor}/api` con JSON `{ "a": "<acción>", ... }`.

## 1. Bot → API  (lo usa `chaty-bails`; con `Authorization: Bearer <token>` salvo las dos primeras)
| Acción | Envía | Responde |
|---|---|---|
| `bot_pair` | `phone`, `code` (8 letras/números), `device` | `{ ok, pid }` — la API avisa a Chaty, que le manda al usuario el aviso en el chat oficial |
| `bot_pair_status` | `pid` | `{ status: pending\|approved\|rejected\|expired, token, me, last }` |
| `bot_me` | — | `{ id, name }` (401 si lo desvincularon) |
| `bot_poll` | `since`, `wait` | `{ events:[...], last }` (espera hasta `wait` seg) |
| `bot_send` | `chat` o `to`, `text`, `reply` | `{ ok, msg:{i,x,t}, chat }` — `i` es el id real del mensaje en Chaty |
| `bot_edit` / `bot_del` | `chat`, `id` (+`text`) | `{ ok }` |
| `bot_typing` / `bot_read` | `chat` | `{ ok }` |
| `bot_group` | `chat` | `{ id, name, admin, created, members:[{id,name,admin}] }` |
| `bot_logout` | — | `{ ok }` |

**Evento** de `bot_poll`: `{ i, mid, chat, from, name, text, t, g, q }` — `i` orden dentro de la API, `mid` id real del mensaje en Chaty, `chat` id del chat (`p_…` privado, `g_…` grupo), `from` número de quien escribe, `g` grupo, `q` mensaje citado `{i,f,x}`. `text` es texto, `data:image/...;base64,...` (foto) o `stk|emoji||data:image/...` (sticker).

## 2. Chaty → API  (con `"secret": APP_SECRET`)
| Acción | Hace |
|---|---|
| `bot_ingest` `{bot, event}` | entrega un mensaje al bot |
| `bot_approve` `{phone, code, name}` | aprueba la vinculación cuando el usuario escribe el código en el chat oficial |
| `bot_unlink` `{phone}` | corta la sesión del bot |
| `bot_pending` / `bot_reject` `{phone}` | consulta / rechaza una solicitud |

## 3. API → Chaty  (`POST {CHATY_URL}/api`, `{ a:"bot_hook", secret, kind, ... }`)
`kind`: `pair` (avisar al usuario), `send`, `edit`, `del`, `typing`, `read`, `group`. Chaty aplica sus reglas de siempre (bloqueos, miembros, tamaños) porque ejecuta las mismas acciones que la app, como el número del bot.

## Cómo se vincula un bot
1. El bot pide `bot_pair` con el número y el código (`CHATBOTS`, se muestra CHAT-BOTS).
2. Chaty le manda al usuario, desde la cuenta oficial **Chaty**, el aviso «un bot quiere vincularse» (sin el código).
3. El usuario escribe el código en ese chat → Chaty llama `bot_approve` → el bot queda conectado.
4. Para desvincular, escribe `desvincular` en el mismo chat.
