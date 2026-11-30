# Chaty Bails (proyecto completo)

- `chaty-bails/` — la librería (Baileys falso). Cero dependencias, Node 18+.
- `bot-template/` — bot mini de plantilla.
- `api-server/` — la API Baileys lista para subir a Vercel (guía en su README).
- `host-panel/` — Chaty Host: la página del hosting (Vercel).
- `host-runner/` — el motor que ejecuta los bots (máquina siempre encendida).
- `chaty-patch/` — parche para tu app Chaty (verificación del número).
- `PROTOCOL.md` — acciones que la app/hosting deben implementar para conectar todo.
- `test/` — pruebas: `node test/e2e.js`, `media.js`, `host.js`, `ui.js`.

Pendiente: conectar con la app Chaty (acciones del lado de Chaty en PROTOCOL.md) y la notificación de vinculación.

## Descargar solo la plantilla del bot
En Termux: `curl -L https://github.com/LyonOFC/chaty-baileys/archive/refs/heads/main.zip -o t.zip && unzip -q t.zip 'chaty-baileys-main/bot-template/*' && mv chaty-baileys-main/bot-template mi-bot && rm -r t.zip chaty-baileys-main`
(`libs/chaty-bails` dentro de la plantilla es una copia de `chaty-bails/`: si cambias la librería, copia los cambios allí.)
