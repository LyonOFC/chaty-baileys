// Configuración de la API Baileys. Las variables de entorno de Vercel, si existen, tienen prioridad.
const env = process.env;
module.exports = {
  UPSTASH_URL: env.UPSTASH_REDIS_REST_URL || 'https://humble-polecat-222785.upstash.io',
  UPSTASH_TOKEN: env.UPSTASH_REDIS_REST_TOKEN || 'gQAAAAAAA2ZBAAIgcDExYWIyZGNkZGY1NzI0MmFmOTBiYzIzNTdjNjAyMzUyZQ',
  // Clave compartida con Chaty (es BAILS_SECRET en el config de Chaty)
  APP_SECRET: env.APP_SECRET || 'f4c299dd26c052387c4216898f8db720a37672c7',
  CHATY_URL: env.CHATY_URL || 'https://chaty-weld.vercel.app',   // tu app Chaty
  POLL_MAX_S: +env.BOT_POLL_MAX || 25     // si Vercel corta a los 10 s, pon BOT_POLL_MAX=8
};
