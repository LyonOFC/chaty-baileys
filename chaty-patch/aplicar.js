// Parche para Chaty: agrega la verificación de número que usa Chaty Host.
// Uso:  node aplicar.js RUTA_DE_TU_CHATY CLAVE_HOST_SECRET
const fs = require('fs'), path = require('path');
const dir = process.argv[2], secret = process.argv[3];
if (!dir || !secret || secret.length < 20) { console.log('Uso: node aplicar.js RUTA_DE_TU_CHATY CLAVE_HOST_SECRET  (la clave debe tener 20+ caracteres)'); process.exit(1); }
const fi = path.join(dir, 'index.js'), fc = path.join(dir, 'config.js');
let s, c; try { s = fs.readFileSync(fi, 'utf8'); c = fs.readFileSync(fc, 'utf8'); } catch (e) { console.log('No encuentro index.js y config.js en ' + dir); process.exit(1); }

const BLOCK = fs.readFileSync(path.join(__dirname, 'bloque.js'), 'utf8');
if (!s.includes('hostAct(')) {
  const a = 'async function act(a, b, me) {', i = s.indexOf(a);
  if (i < 0) { console.log('No encontré la función act en index.js: esta versión de Chaty es distinta.'); process.exit(1); }
  s = s.slice(0, i) + BLOCK + '\n' + s.slice(i);
  const j = s.indexOf('  await init();\n', s.indexOf(a));
  if (j < 0) { console.log('No encontré "await init()" dentro de act.'); process.exit(1); }
  s = s.slice(0, j) + "  if (a === 'host_lookup' || a === 'host_code') return hostAct(a, b);   // Chaty Host\n" + s.slice(j);
  fs.writeFileSync(fi, s); console.log('✔ index.js parchado');
} else console.log('• index.js ya tenía el parche');
if (!c.includes('HOST_SECRET')) {
  const k = c.lastIndexOf('};');
  c = c.slice(0, k).replace(/,?\s*$/, ',\n') + "  HOST_SECRET: env.HOST_SECRET || '" + secret + "'\n" + c.slice(k);
  fs.writeFileSync(fc, c); console.log('✔ config.js: HOST_SECRET agregado');
} else console.log('• config.js ya tenía HOST_SECRET');
console.log('Listo. Sube Chaty a GitHub como siempre para que Vercel lo despliegue.');
