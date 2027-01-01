const express = require('express'), http = require('http'), crypto = require('crypto'), path = require('path');
const { WebSocketServer } = require('ws');
const hash = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const IG = /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]{1,30}\/?(\?.*)?$/;
function clean(b = {}) {
  const ic = String(b.ic || '').trim(), oc = String(b.oc || '').trim(), ig = String(b.ig || '').trim(), age = Number(b.age);
  if (!ic || !oc || ic.length > 40 || oc.length > 40 || !Number.isInteger(age) || age < 1 || age > 99 || !IG.test(ig)) return null;
  return { ic, oc, age, ig };
}
async function createServer(db) {
  await db.query('CREATE TABLE IF NOT EXISTS players (token_hash text PRIMARY KEY, ic_name text NOT NULL, oc_name text NOT NULL, ic_age int NOT NULL, ig_link text NOT NULL, created_at timestamptz DEFAULT now())');
  const app = express();
  app.use(express.json({ limit: '4kb' }));
  const find = async t => (await db.query('SELECT ic_name FROM players WHERE token_hash=$1', [hash(t)])).rows[0];
  const hits = new Map(); setInterval(() => hits.clear(), 60000).unref();
  app.get('/health', (q, r) => r.send('ok'));
  app.post('/api/register', async (q, r) => {
    const n = (hits.get(q.ip) || 0) + 1; hits.set(q.ip, n);
    if (n > 20) return r.status(429).json({ error: 'too many' });
    const p = clean(q.body); if (!p) return r.status(400).json({ error: 'กรอกข้อมูลให้ครบและถูกต้อง' });
    const token = crypto.randomBytes(24).toString('hex');
    try { await db.query('INSERT INTO players (token_hash,ic_name,oc_name,ic_age,ig_link) VALUES ($1,$2,$3,$4,$5)', [hash(token), p.ic, p.oc, p.age, p.ig]); r.json({ token }); }
    catch (e) { console.error(e.message); r.status(500).json({ error: 'บันทึกไม่สำเร็จ' }); }
  });
  app.get('/api/me', async (q, r) => { const p = await find(q.get('x-token')).catch(() => null); p ? r.json({ ic: p.ic_name }) : r.sendStatus(401); });
  app.use(express.static(path.join(__dirname, 'public')));
  const server = http.createServer(app), wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 }), live = new Map();
  wss.on('connection', ws => {
    let id;
    ws.on('message', async raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.token && !id) { const p = await find(m.token).catch(() => null); if (!p) return ws.close(); id = crypto.randomUUID(); live.set(id, { ws, name: p.ic_name }); return; }
      const me = live.get(id);
      if (me && [m.x, m.y, m.z, m.r].every(Number.isFinite)) {
        me.pos = [m.x, m.y, m.z, m.r];
        const ok = (v, re) => typeof v === 'string' && re.test(v) ? v : null;
        me.look = { c: ok(m.c, /^\d{4,6}$/), g: m.g === 'f' ? 'f' : 'm', h: ok(m.h, /^#[0-9a-f]{6}$/i), s: ok(m.s, /^#[0-9a-f]{6}$/i),
          a: ok(m.a, /^[a-zA-Z]{1,12}$/) || 'idle', v: Number.isFinite(m.v) ? Math.min(3, Math.max(0.1, m.v)) : 1, p: Number.isFinite(m.p) ? Math.min(1, m.p) : -1 };
      }
    });
    ws.on('close', () => live.delete(id));
  });
  const timer = setInterval(() => {
    const all = [...live].filter(([, v]) => v.pos).map(([id, v]) => ({ id, name: v.name, pos: v.pos, ...v.look }));
    for (const [id, v] of live) if (v.ws.readyState === 1) v.ws.send(JSON.stringify(all.filter(a => a.id !== id)));
  }, 100);
  server.on('close', () => clearInterval(timer));
  return server;
}
module.exports = { createServer };
if (require.main === module) {
  if (!process.env.DATABASE_URL) throw new Error('ต้องตั้ง DATABASE_URL ใน Environment');
  const { Pool } = require('pg');
  createServer(new Pool({ connectionString: process.env.DATABASE_URL })).then(s => s.listen(process.env.PORT || 3000));
}
