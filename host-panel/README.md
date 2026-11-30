# Chaty Host — panel (para Vercel)

Página donde el usuario crea su cuenta con su número de Chaty, crea servidores (máx. 5 por cuenta), instala su bot desde GitHub y maneja consola, Startup y archivos. **El panel no ejecuta los bots**: Vercel no puede dejar procesos encendidos. Los ejecuta el `host-runner/` (ver su README).

## Cómo funciona el registro
1. El usuario escribe su número → el panel lo busca en Chaty y muestra su nombre.
2. Toca **Crear cuenta** → Chaty le manda un código de 6 dígitos desde la cuenta oficial **Chaty** (necesita el parche de `chaty-patch/`).
3. Lo escribe → aparece el círculo **Verificado** y entra. No hay contraseñas.
(El código evita que alguien entre con el número de otra persona.)

## Subir a Vercel
1. Repo `chaty-baileys` en GitHub (ya lo tienes) → en Vercel **Add New → Project** → importa `chaty-baileys`.
2. **Root Directory = `host-panel`** (no `api-server`; ese ya es otro proyecto).
3. En **Environment Variables** pega las variables (te las dio Claude en el chat; la primera casilla acepta pegar todas juntas):
   `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `HOST_SECRET`, `RUNNER_KEY`, `SESSION_SECRET`
   (opcionales: `CHATY_URL`, `BAILS_SERVER`, `MAX_SERVERS_USER`, `MAX_SERVERS_GLOBAL`)
4. **Deploy**. Abre `https://TU-PANEL.vercel.app/health` → debe decir `"ready":true`.

Las claves van en Vercel y no en el código porque el repositorio es público.

## Reglas
- Máximo de servidores por cuenta: `MAX_SERVERS_USER` (5). Máximo en total: `MAX_SERVERS_GLOBAL` (0 = sin límite).
- Solo repositorios públicos de GitHub. Se rechaza todo bot que no use chaty-bails (o que traiga la Baileys original).
- Comandos de inicio permitidos: `npm start`, `npm run nombre`, `node archivo.js`.

`public/index.html` es la página; `node build-ui.js` la convierte en `lib/ui.js` (hazlo si la editas).
