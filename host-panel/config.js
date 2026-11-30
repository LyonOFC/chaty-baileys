// Configuración de Chaty Host. Las claves van en Variables de Entorno de Vercel (ver README),
// NO las escribas aquí si el repositorio es público.
const env = process.env;
module.exports = {
  UPSTASH_URL: env.UPSTASH_REDIS_REST_URL || '',
  UPSTASH_TOKEN: env.UPSTASH_REDIS_REST_TOKEN || '',
  CHATY_URL: env.CHATY_URL || 'https://chaty-weld.vercel.app',          // tu app Chaty
  BAILS_SERVER: env.BAILS_SERVER || 'https://chaty-baileys.vercel.app', // la API Baileys
  HOST_SECRET: env.HOST_SECRET || '',       // la misma que pusiste en Chaty (parche)
  RUNNER_KEY: env.RUNNER_KEY || '',         // la misma que usa el runner
  SESSION_SECRET: env.SESSION_SECRET || '', // firma las sesiones
  MAX_SERVERS_USER: +env.MAX_SERVERS_USER || 5,   // servidores por cuenta
  MAX_SERVERS_GLOBAL: +env.MAX_SERVERS_GLOBAL || 0, // 0 = sin límite en total
  POLL_MAX_S: +env.POLL_MAX || 25
};
