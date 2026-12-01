# Chaty Baileys

El conector que permite que los bots (hechos como bots de WhatsApp con Baileys) funcionen en Chaty.

- `chaty-bails/` — la librería (Baileys "falsa"): misma API que `@whiskeysockets/baileys`, sin dependencias.
- `bot-template/` — bot mini de ejemplo, listo para descargar y usar como base.
- `api-server/` — la API que conecta los bots con la app Chaty (se despliega en Vercel; ver su README).
- `PROTOCOL.md` — cómo hablan el bot, la API y Chaty.
- `test/` — pruebas (`node test/e2e.js`, `media.js`, `connect.js`).

Es un proyecto independiente de **Chaty Host** (el hosting) y de la app **Chaty**; se conectan entre sí solo por los secretos y las direcciones de cada uno.
