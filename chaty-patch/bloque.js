/* ---------- Chaty Host: verificación de número (la llama el panel con HOST_SECRET) ---------- */
const OFFICIAL_ID = '14165550142';
async function hostAct(a, b) {
  const want = String(cfg.HOST_SECRET || ''), got = String(b.secret || '');
  if (!want) throw new E('Chaty Host no está configurado', 503);
  const A = Buffer.from(got), B = Buffer.from(want);
  if (A.length !== B.length || !crypto.timingSafeEqual(A, B)) throw new E('No autorizado', 403);
  const n = norm(b.phone);
  if (!n || n === OFFICIAL_ID) throw new E('Número inválido');
  const u = (await q('SELECT id,name FROM chaty_users WHERE id=?', [n]))[0];
  if (!u) throw new E('Ese número no está en Chaty', 404);
  if (a === 'host_lookup') return { ok: 1, name: u.name };
  const code = String(b.code || ''); if (!/^\d{6}$/.test(code)) throw new E('Código inválido');
  const id = 'p_' + [OFFICIAL_ID, n].sort().join('_');
  const text = '🔐 Tu código de Chaty Host es ' + code + '. Vence en 5 minutos. Si no lo pediste, ignora este mensaje y no lo compartas con nadie.';
  await db.batch([
    { sql: "INSERT OR IGNORE INTO chaty_chats(id,type,created) VALUES(?,'p',?)", args: [id, now()] },
    { sql: 'INSERT OR IGNORE INTO chaty_members(chat,user) VALUES(?,?)', args: [id, OFFICIAL_ID] },
    { sql: 'INSERT OR IGNORE INTO chaty_members(chat,user) VALUES(?,?)', args: [id, n] },
    BUMP,
    { sql: `INSERT INTO chaty_msgs(chat,f,x,t,r) VALUES(?,?,?,?,${REV})`, args: [id, OFFICIAL_ID, text, now()] }], 'write');
  waitUntil(pub([n], { t: 'm', c: id }));
  waitUntil(notify(id, OFFICIAL_ID, text).catch(() => {}));
  waitUntil(awNotify(id, OFFICIAL_ID, text).catch(() => {}));
  return { ok: 1 };
}
