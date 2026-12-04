'use strict';
const crypto = require('crypto');
const cfgDefault = require('../config');
const { memoryStore, upstashStore, tursoStore } = require('../store');

class E extends Error { constructor(m, c = 400) { super(m); this.code = c; } }
const now = () => Math.floor(Date.now() / 1000);
const digits = s => String(s || '').replace(/\D/g, '');
const same = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };

function createApp(cfg = cfgDefault, store) {
  store = store || (cfg.TURSO_URL && cfg.TURSO_TOKEN ? tursoStore(require('@libsql/client/web').createClient({ url: cfg.TURSO_URL, authToken: cfg.TURSO_TOKEN }))
    : cfg.UPSTASH_URL && cfg.UPSTASH_TOKEN ? upstashStore(cfg.UPSTASH_URL, cfg.UPSTASH_TOKEN) : memoryStore());
  const secret = b => { if (!cfg.APP_SECRET) throw new E('Falta APP_SECRET en la configuración', 503); if (!same(b.secret || '', cfg.APP_SECRET)) throw new E('No autorizado', 403); };
  const session = async req => {
    const m = /^Bearer\s+(\S+)/i.exec(req.headers.authorization || ''); const s = m && await store.get('bt:' + m[1]);
    if (!s) throw new E('auth', 401); return s;   // { id: número del bot, name }
  };
  const evKey = id => 'be:' + id, outKey = id => 'bo:' + id, chan = id => 'bn:' + id;
  const chatyOn = () => !!(cfg.CHATY_URL && cfg.APP_SECRET);
  /* le pide algo a Chaty en nombre de un bot (Chaty valida todo: bloqueos, miembros, tamaños) */
  async function hook(body) {
    let r; try { r = await fetch(String(cfg.CHATY_URL).replace(/\/$/, '') + '/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'bot_hook', secret: cfg.APP_SECRET, ...body }), signal: AbortSignal.timeout(10000) }); }
    catch (e) { throw new E('No pude hablar con Chaty', 502); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new E(j.err || 'Error de Chaty', [400, 403, 404].includes(r.status) ? r.status : 502);
    return j;
  }
  const out = async (bot, item) => store.add(outKey(bot.id), { ...item, t: now() });   // modo prueba: sin Chaty conectado

  const A = {
    /* --- las usa el bot (chaty-bails) --- */
    async bot_pair(b) {
      const phone = digits(b.phone), code = String(b.code || '').toUpperCase();
      if (phone.length < 7 || phone.length > 15) throw new E('Número inválido');
      if (!/^[A-Z0-9]{8}$/.test(code)) throw new E('El código debe tener 8 letras o números');
      if (await store.incr('rl:pair:' + phone, 60) > 10) throw new E('Demasiados intentos, espera un minuto', 429);
      const pid = crypto.randomBytes(8).toString('hex');
      await store.set('bp:' + pid, { phone, code, status: 'pending', device: String(b.device || '').slice(0, 40) }, 600);
      await store.set('bpp:' + phone, { pid, code, device: String(b.device || '').slice(0, 30), t: now() }, 600);
      if (chatyOn()) {   // Chaty le manda el aviso "un bot quiere vincularse" desde su cuenta oficial (máx. 1 cada 10 min por número)
        const first = (await store.incr('pn:' + phone, 600)) === 1;
        try { await hook({ kind: 'pair', phone, device: b.device, notify: first }); }
        catch (e) { if (e.code === 404) { await store.del('bpp:' + phone); await store.del('bp:' + pid); throw e; } console.error('aviso de vinculación:', e.message); }
      }
      return { ok: 1, pid };
    },
    async bot_pair_status(b) {
      const p = await store.get('bp:' + String(b.pid || ''));
      if (!p) return { status: 'expired' };
      if (p.status !== 'approved') return { status: p.status };
      await store.del('bp:' + b.pid);   // el token se entrega una sola vez
      return { status: 'approved', token: p.token, me: { id: p.phone, name: p.name }, last: await store.last(evKey(p.phone)) };
    },
    async bot_me(b, req) { const s = await session(req); return { id: s.id, name: s.name }; },
    async bot_poll(b, req) {
      const s = await session(req), wait = Math.max(0, Math.min(+b.wait || 20, cfg.POLL_MAX_S));
      let since = +b.since || 0, reset = false;
      const cur = await store.last(evKey(s.id));
      if (since > cur) { since = cur; reset = true; }   // el bot venía de otra versión/base de datos de la API: se alinea para no ignorar mensajes nuevos
      const check = async () => { const ev = await store.since(evKey(s.id), since); return ev.length ? ev.slice(0, 50) : null; };
      const events = (await store.waitFor(chan(s.id), wait * 1000, check)) || [];
      return { events, last: events.length ? events[events.length - 1].i : since, reset: reset ? since : null };
    },
    async bot_send(b, req) {
      const s = await session(req), text = String(b.text || '');
      if (!text) throw new E('Mensaje vacío');
      if (text.length > 190000) throw new E('La foto pesa demasiado para Chaty (máx. ~140 KB)');
      if (!b.chat && !b.to) throw new E('Falta chat o to');
      const ck = b.cid ? 'sd:' + s.id + ':' + String(b.cid).slice(0, 24) : null;
      if (ck) { const prev = await store.get(ck); if (prev) return prev; }   // reintento del mismo envío: se devuelve el resultado anterior
      if (chatyOn()) { const r = await hook({ kind: 'send', bot: s.id, chat: b.chat ? String(b.chat) : undefined, to: b.to ? digits(b.to) : undefined, text, reply: +b.reply || undefined }); if (ck) await store.set(ck, r, 180); return r; }
      const i = await out(s, { kind: 'send', chat: b.chat ? String(b.chat) : undefined, to: b.to ? digits(b.to) : undefined, text, reply: +b.reply || undefined });
      const res = { ok: 1, msg: { i, x: text, t: now() }, chat: b.chat ? String(b.chat) : undefined }; if (ck) await store.set(ck, res, 180); return res;
    },
    async bot_edit(b, req) { const s = await session(req); if (chatyOn()) return hook({ kind: 'edit', bot: s.id, chat: String(b.chat || ''), id: +b.id, text: String(b.text || '').slice(0, 2000) }); await out(s, { kind: 'edit', chat: String(b.chat || ''), id: +b.id, text: String(b.text || '').slice(0, 2000) }); return { ok: 1 }; },
    async bot_del(b, req) { const s = await session(req); if (chatyOn()) return hook({ kind: 'del', bot: s.id, chat: String(b.chat || ''), id: +b.id }); await out(s, { kind: 'del', chat: String(b.chat || ''), id: +b.id }); return { ok: 1 }; },
    async bot_typing(b, req) { const s = await session(req); if (chatyOn()) { hook({ kind: 'typing', bot: s.id, chat: b.chat }).catch(() => {}); return { ok: 1 }; } await out(s, { kind: 'typing', chat: b.chat, to: b.to }); return { ok: 1 }; },
    async bot_read(b, req) { const s = await session(req); if (chatyOn()) { hook({ kind: 'read', bot: s.id, chat: b.chat }).catch(() => {}); return { ok: 1 }; } await out(s, { kind: 'read', chat: b.chat, to: b.to }); return { ok: 1 }; },
    async bot_profile(b, req) { const s = await session(req); await out(s, { kind: 'profile', name: b.name, bio: b.bio }); if (b.name) { s.name = String(b.name).slice(0, 40); await store.set('bt:' + /^Bearer\s+(\S+)/i.exec(req.headers.authorization)[1], s); } return { ok: 1 }; },
    async bot_group(b, req) {
      const s = await session(req);
      if (chatyOn()) return hook({ kind: 'group', bot: s.id, chat: String(b.chat || '') });
      const g = await store.get('bg:' + String(b.chat || ''));
      return g || { id: b.chat, name: 'Grupo', admin: null, created: 0, members: [] };
    },
    async bot_logout(b, req) { const m = /^Bearer\s+(\S+)/i.exec(req.headers.authorization || ''); if (m) await store.del('bt:' + m[1]); return { ok: 1 }; },

    /* --- las usa el servidor de Chaty (con APP_SECRET) --- */
    async bot_pending(b) { secret(b); const p = await store.get('bpp:' + digits(b.phone)); return { pending: p ? { pid: p.pid, device: p.device || 'bot', t: p.t || 0 } : null }; },
    async bot_approve(b) {   // el usuario metió el código en la app
      secret(b); const phone = digits(b.phone), pp = await store.get('bpp:' + phone);
      if (!pp || !same(pp.code, String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''))) throw new E('Código incorrecto o vencido', 404);
      const p = await store.get('bp:' + pp.pid); if (!p) throw new E('Solicitud vencida', 404);
      const token = crypto.randomBytes(24).toString('hex'), name = String(b.name || 'Bot ' + phone).slice(0, 40);
      const old = await store.get('bpt:' + phone); if (old) await store.del('bt:' + old);
      await store.set('bt:' + token, { id: phone, name }); await store.set('bpt:' + phone, token);
      await store.set('bp:' + pp.pid, { ...p, status: 'approved', token, name }, 600); await store.del('bpp:' + phone);
      return { ok: 1 };
    },
    async bot_unlink(b) { secret(b); const phone = digits(b.phone), t = await store.get('bpt:' + phone); if (t) await store.del('bt:' + t); await store.del('bpt:' + phone); return { ok: 1 }; },
    async bot_reject(b) { secret(b); const pp = await store.get('bpp:' + digits(b.phone)); if (pp) { const p = await store.get('bp:' + pp.pid); if (p) await store.set('bp:' + pp.pid, { ...p, status: 'rejected' }, 60); await store.del('bpp:' + digits(b.phone)); } return { ok: 1 }; },
    async bot_ingest(b) {   // Chaty entrega un mensaje al bot
      secret(b); const bot = digits(b.bot), e = b.event || {};
      if (!bot || !e.chat || !e.from || e.text == null) throw new E('Evento inválido');
      const i = await store.add(evKey(bot), { chat: String(e.chat), from: digits(e.from), name: e.name, text: String(e.text), g: !!e.g, q: e.q, mid: e.mid, at: Date.now(), kind: e.kind, deleted: e.deleted, t: e.t || now() });
      await store.notify(chan(bot)); return { ok: 1, i };
    },
    async bot_group_set(b) { secret(b); await store.set('bg:' + String(b.chat), b.group); return { ok: 1 }; },
    async bot_outbox(b) { secret(b); const items = await store.since(outKey(digits(b.bot)), +b.since || 0); return { items: items.slice(0, 100) }; }
  };

  /* Conexión en vivo: la API empuja cada mensaje al bot al instante y manda un latido cada 3 s.
     Si la conexión se corta en silencio (datos móviles), el bot lo nota por la falta de latidos y reconecta. */
  async function streamBot(b, req, res) {
    const s = await session(req);
    let since = +b.since || 0, reset = null;
    const cur = await store.last(evKey(s.id)); if (since > cur) { since = cur; reset = cur; }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache, no-transform'); res.setHeader('X-Accel-Buffering', 'no');
    if (res.flushHeaders) res.flushHeaders();
    let closed = false; req.on('close', () => { closed = true; }); res.on('close', () => { closed = true; });
    const write = o => { if (!closed) res.write('data: ' + JSON.stringify(o) + '\n\n'); };
    const maxMs = Math.min(+cfg.STREAM_MAX_S || 55, 280) * 1000, step = store.kind === 'upstash' ? 3000 : 1000, t0 = Date.now();
    write({ hello: 1, reset, last: since, now: Date.now() });
    let beat = Date.now();
    const check = async () => { const ev = await store.since(evKey(s.id), since); return ev.length ? ev : null; };
    while (!closed && Date.now() - t0 < maxMs) {
      let ev = null;
      try { ev = await store.waitFor(chan(s.id), step, check); } catch (e) { console.error('stream:', e && e.message); await new Promise(r => setTimeout(r, 1000)); }
      if (ev) { since = ev[ev.length - 1].i; write({ events: ev, last: since, now: Date.now() }); beat = Date.now(); }
      else if (Date.now() - beat >= 3000) { write({ hb: Date.now() }); beat = Date.now(); }
    }
    write({ end: 1 }); if (!closed) res.end();
  }

  const send = (res, code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
  const readBody = async req => {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
    let n = 0, chunks = [];
    for await (const c of req) { n += c.length; if (n > 1048576) throw new E('Mensaje muy grande', 413); chunks.push(c); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (e) { throw new E('JSON inválido'); }
  };
  const handler = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
    // No depende de la ruta (Vercel puede reescribirla): GET = estado, POST = API
    if (req.method === 'GET' || req.method === 'HEAD') return send(res, 200, { ok: 1, name: 'chaty-bails-api', store: store.kind, secret: !!cfg.APP_SECRET, chaty: !!(cfg.CHATY_URL && cfg.APP_SECRET) });
    if (req.method !== 'POST') return send(res, 404, { err: 'No encontrado' });
    try {
      const b = await readBody(req);
      if (b.a === 'bot_stream') return await streamBot(b, req, res);
      const f = Object.prototype.hasOwnProperty.call(A, b.a) && A[b.a];
      if (!f) throw new E('Acción desconocida');
      send(res, 200, await f(b, req));
    } catch (e) {
      if (!e.code) console.error(e);
      send(res, e.code || 500, { err: e.code ? e.message : 'Error del servidor' });
    }
  };
  handler.store = store;
  return handler;
}

module.exports = { createApp };
