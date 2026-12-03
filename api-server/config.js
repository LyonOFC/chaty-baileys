// Configuración de la API Baileys. Las variables de entorno de Vercel, si existen, tienen prioridad.
const env = process.env;
module.exports = {
  // Base de datos donde se guardan los mensajes de los bots (la misma Turso de Chaty, en tablas bails_*)
  TURSO_URL: env.TURSO_URL || 'libsql://hola-lyonofc.aws-ap-south-1.turso.io',
  TURSO_TOKEN: env.TURSO_TOKEN || 'eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTU3NDAxMzIsImlkIjoiMDFhMjFhNzMtNDMwMS03NWQwLWFhZWUtZTBkOTk4YTgwZTMyIiwia2lkIjoianFyMTNqd1hQWVN2MU14cUFTazhOSWdkV2dlSU5JbHkzNWJVanJickZmWSIsInJpZCI6IjZhNzc3Yjg2LTg5NWEtNDkzOC05YWY4LWViOTJkOGVmYTZhMyJ9.cLxZLzeIb_feqTi5uIB5HILjunKbbj6JDDOImReidzq6mmB2lm7q6Fd448B-NRxR2aQo4ByprgxzWmfpE-UGCQ',
  // Alternativa: Upstash (solo se usa si no hay Turso)
  UPSTASH_URL: env.UPSTASH_REDIS_REST_URL || '',
  UPSTASH_TOKEN: env.UPSTASH_REDIS_REST_TOKEN || '',
  // Clave compartida con Chaty (es BAILS_SECRET en el config de Chaty)
  APP_SECRET: env.APP_SECRET || 'f4c299dd26c052387c4216898f8db720a37672c7',
  CHATY_URL: env.CHATY_URL || 'https://chaty-weld.vercel.app',   // tu app Chaty
  POLL_MAX_S: +env.BOT_POLL_MAX || 50,    // máximo que espera cada consulta larga (modo antiguo)
  STREAM_MAX_S: +env.STREAM_MAX_S || 55   // cada conexión en vivo dura hasta esto y el bot reconecta solo (máx. 280)
};
