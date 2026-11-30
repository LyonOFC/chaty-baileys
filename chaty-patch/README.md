# Parche de Chaty para Chaty Host

Agrega a Chaty dos acciones (`host_lookup` y `host_code`) para que el panel pueda buscar el número y mandar el código de verificación desde la cuenta oficial de Chaty.

```bash
cd ~/chaty-bails-project/chaty-patch
node aplicar.js RUTA_DE_TU_CHATY CLAVE_HOST_SECRET
```
Luego sube Chaty a GitHub como siempre. La clave debe ser la misma `HOST_SECRET` que pongas en Vercel (panel). El script es seguro de repetir.
