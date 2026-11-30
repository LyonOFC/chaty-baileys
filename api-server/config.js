// Configuración de la API Baileys. Si tu repo es privado puedes pegar las llaves aquí directo;
// si pones variables de entorno en Vercel, esas tienen prioridad.
const env = process.env;
module.exports = {
  UPSTASH_URL: env.UPSTASH_REDIS_REST_URL || 'https://humble-polecat-222785.upstash.io',      // la misma base de Upstash de Chaty sirve
  UPSTASH_TOKEN: env.UPSTASH_REDIS_REST_TOKEN || 'gQAAAAAAA2ZBAAIgcDExYWIyZGNkZGY1NzI0MmFmOTBiYzIzNTdjNjAyMzUyZQ',
  // Clave que comparten esta API y el servidor de Chaty (para aprobar vinculaciones y pasar mensajes).
  // Invéntala larga, ej. 40 letras y números. Sin ella esas acciones quedan apagadas.
  APP_SECRET: env.APP_SECRET || '545c27e4b4d11eb1300ea49bdcc52dba002c2cb1',
  // (opcional) URL de Chaty a la que esta API avisa cuando un bot envía algo. Se usa al conectar con la app.
  CHATY_HOOK_URL: env.CHATY_HOOK_URL || '',
  POLL_MAX_S: +env.BOT_POLL_MAX || 25     // si Vercel corta a los 10 s, pon BOT_POLL_MAX=8
};
