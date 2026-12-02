'use strict';
const EventEmitter = require('events');

/* Almacén en memoria: para probar en tu computador/teléfono (se borra al reiniciar). */
function memoryStore() {
  const kv = new Map(), logs = new Map(), seq = new Map(), bus = new EventEmitter(); bus.setMaxListeners(0);
  const alive = k => { const e = kv.get(k); if (e && e.exp && e.exp < Date.now()) { kv.delete(k); return null; } return e; };
  return {
    kind: 'memory',
    async get(k) { const e = alive(k); return e ? e.v : null; },
    async set(k, v, ttl) { kv.set(k, { v, exp: ttl ? Date.now() + ttl * 1000 : 0 }); },
    async del(k) { kv.delete(k); },
    async incr(k, ttl) { const e = alive(k), n = (e ? e.v : 0) + 1; kv.set(k, { v: n, exp: e ? e.exp : ttl ? Date.now() + ttl * 1000 : 0 }); return n; },
    async add(k, item) { const i = (seq.get(k) || 0) + 1; seq.set(k, i); const l = logs.get(k) || []; l.push({ ...item, i }); if (l.length > 500) l.shift(); logs.set(k, l); return i; },
    async since(k, i) { return (logs.get(k) || []).filter(e => e.i > i); },
    async last(k) { return seq.get(k) || 0; },
    async notify(ch) { bus.emit(ch); },
    async waitFor(ch, ms, check) {
      let off, tm;
      const got = new Promise(r => { off = () => r(); bus.once(ch, off); tm = setTimeout(r, ms); });
      try { const first = await check(); if (first) return first; await got; return await check(); }
      finally { clearTimeout(tm); bus.removeListener(ch, off); }
    }
  };
}

/* Almacén Upstash Redis: el que se usa en Vercel (las funciones no guardan memoria entre peticiones). */
function upstashStore(url, token) {
  const { Redis } = require('@upstash/redis');
  const r = new Redis({ url, token });
  const parse = m => typeof m === 'string' ? JSON.parse(m) : m;
  return {
    kind: 'upstash',
    get: k => r.get(k),
    set: (k, v, ttl) => ttl ? r.set(k, v, { ex: ttl }) : r.set(k, v),
    del: k => r.del(k),
    async incr(k, ttl) { const n = await r.incr(k); if (n === 1 && ttl) await r.expire(k, ttl); return n; },
    async add(k, item) {
      const i = await r.incr(k + ':seq');
      await r.zadd(k, { score: i, member: JSON.stringify({ ...item, i }) });
      if (i % 50 === 0) { await r.zremrangebyscore(k, 0, i - 500); await r.expire(k, 604800); await r.expire(k + ':seq', 604800); }
      return i;
    },
    async since(k, i) { return (await r.zrange(k, i + 1, '+inf', { byScore: true })).map(parse); },
    async last(k) { return +(await r.get(k + ':seq')) || 0; },
    notify: ch => r.publish(ch, '1'),
    async waitFor(ch, ms, check) {
      let sub, tm, off;
      const got = new Promise(res => { off = res; tm = setTimeout(res, ms); });
      try {
        sub = r.subscribe(ch); sub.on('message', () => off()); sub.on('error', () => off());   // primero suscribirse, luego revisar (así no se pierde nada)
        const first = await check(); if (first) return first;
        await got; return await check();
      } finally { clearTimeout(tm); try { sub && sub.unsubscribe(); } catch (e) {} }
    }
  };
}

/* Almacén en Turso (la base de datos de Chaty): sin límite práctico de bots. Esperar mensajes = revisar cada 1.5 s
   una consulta por índice que no lee filas, así que no gasta cupo (a diferencia de Redis, que cobra cada comando). */
function tursoStore(client) {
  const T = { kv: 'bails_kv', log: 'bails_log', seq: 'bails_seq' };
  const now = () => Math.floor(Date.now() / 1000);
  let ready = null;
  const init = () => ready || (ready = client.batch([
    `CREATE TABLE IF NOT EXISTS ${T.kv}(k TEXT PRIMARY KEY, v TEXT, exp INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS ${T.log}(k TEXT NOT NULL, i INTEGER NOT NULL, v TEXT, PRIMARY KEY(k,i))`,
    `CREATE TABLE IF NOT EXISTS ${T.seq}(k TEXT PRIMARY KEY, n INTEGER NOT NULL)`], 'write').catch(e => { ready = null; throw e; }));
  const rows = async (sql, args = []) => { await init(); return (await client.execute({ sql, args })).rows; };
  const run = async (sts) => { await init(); return client.batch(sts, 'write'); };
  const live = '(exp=0 OR exp>?)';
  const self = {
    kind: 'turso',
    async get(k) { const r = (await rows(`SELECT v FROM ${T.kv} WHERE k=? AND ${live}`, [k, now()]))[0]; return r ? JSON.parse(r.v) : null; },
    async set(k, v, ttl) { await run([{ sql: `INSERT INTO ${T.kv}(k,v,exp) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v, exp=excluded.exp`, args: [k, JSON.stringify(v), ttl ? now() + ttl : 0] }]); },
    async del(k) { await run([{ sql: `DELETE FROM ${T.kv} WHERE k=?`, args: [k] }]); },
    async incr(k, ttl) {
      const n = now(), res = await run([
        { sql: `DELETE FROM ${T.kv} WHERE k=? AND exp>0 AND exp<=?`, args: [k, n] },
        { sql: `INSERT INTO ${T.kv}(k,v,exp) VALUES(?,'1',?) ON CONFLICT(k) DO UPDATE SET v=CAST(CAST(v AS INTEGER)+1 AS TEXT)`, args: [k, ttl ? n + ttl : 0] },
        { sql: `SELECT v FROM ${T.kv} WHERE k=?`, args: [k] }]);
      return +res[2].rows[0].v;
    },
    async decr(k) {
      const res = await run([
        { sql: `UPDATE ${T.kv} SET v=CAST(MAX(CAST(v AS INTEGER)-1,0) AS TEXT) WHERE k=?`, args: [k] },
        { sql: `SELECT v FROM ${T.kv} WHERE k=?`, args: [k] }]);
      return res[1].rows[0] ? +res[1].rows[0].v : 0;
    },
    async add(k, item) {
      const res = await run([
        { sql: `INSERT INTO ${T.seq}(k,n) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET n=n+1`, args: [k] },
        { sql: `INSERT INTO ${T.log}(k,i,v) VALUES(?,(SELECT n FROM ${T.seq} WHERE k=?),?)`, args: [k, k, JSON.stringify(item)] },
        { sql: `SELECT n FROM ${T.seq} WHERE k=?`, args: [k] }]);
      const i = +res[2].rows[0].n;
      if (i % 50 === 0) await run([{ sql: `DELETE FROM ${T.log} WHERE k=? AND i<=?`, args: [k, i - 500] }]);
      return i;
    },
    async since(k, i) { return (await rows(`SELECT i,v FROM ${T.log} WHERE k=? AND i>? ORDER BY i LIMIT 100`, [k, i])).map(r => ({ ...JSON.parse(r.v), i: +r.i })); },
    async last(k) { const r = (await rows(`SELECT n FROM ${T.seq} WHERE k=?`, [k]))[0]; return r ? +r.n : 0; },
    async delLog(k) { await run([{ sql: `DELETE FROM ${T.log} WHERE k=?`, args: [k] }, { sql: `DELETE FROM ${T.seq} WHERE k=?`, args: [k] }]); },
    async notify() {},
    async waitFor(ch, ms, check) {
      const end = Date.now() + ms;
      for (;;) {
        const v = await check(); if (v) return v;
        const left = end - Date.now(); if (left <= 0) return null;
        await new Promise(r => setTimeout(r, Math.min(1500, left)));
      }
    }
  };
  return self;
}

module.exports = { memoryStore, upstashStore, tursoStore };
