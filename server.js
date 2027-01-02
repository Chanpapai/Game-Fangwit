const express = require('express'), http = require('http'), crypto = require('crypto'), path = require('path');
const { WebSocketServer } = require('ws');
const hash = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const IG = /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]{1,30}\/?(\?.*)?$/;
const SKIN = /^\d{4,6}$/, KEEP = 2 * 24 * 60 * 60 * 1000; // ตัวละครว่างเมื่อเจ้าของไม่ออนเกิน 2 วัน
function clean(b = {}) {
  const ic = String(b.ic || '').trim(), oc = String(b.oc || '').trim(), ig = String(b.ig || '').trim(), age = Number(b.age);
  if (!ic || !oc || ic.length > 40 || oc.length > 40 || !Number.isInteger(age) || age < 1 || age > 99 || !IG.test(ig)) return null;
  return { ic, oc, age, ig };
}
async function createServer(db) {
  await db.query('CREATE TABLE IF NOT EXISTS players (token_hash text PRIMARY KEY, ic_name text NOT NULL, oc_name text NOT NULL, ic_age int NOT NULL, ig_link text NOT NULL, created_at timestamptz DEFAULT now())');
  await db.query('CREATE TABLE IF NOT EXISTS skins (skin text PRIMARY KEY, token_hash text NOT NULL, ic_name text NOT NULL, last_seen bigint NOT NULL)');
  const app = express(), live = new Map(), doors = {};
  const HP = new Map(); // token_hash -> เลือด (รีเฟรชหน้าแล้วเลือดไม่เต็มเอง)
  const hp = th => HP.has(th) ? HP.get(th) : 100;
  app.use(express.json({ limit: '4kb' }));
  const find = async t => (await db.query('SELECT token_hash, ic_name FROM players WHERE token_hash=$1', [hash(t)])).rows[0];
  const online = th => [...live.values()].some(v => v.th === th);
  const active = r => online(r.token_hash) || Date.now() - Number(r.last_seen) < KEEP;
  const seen = th => db.query('UPDATE skins SET last_seen=$1 WHERE token_hash=$2', [Date.now(), th]).catch(e => console.error(e.message));
  const hits = new Map(), timers = [setInterval(() => hits.clear(), 60000), setInterval(() => new Set([...live.values()].map(v => v.th)).forEach(seen), 60000)];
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
  // รายชื่อตัวละครที่มีคนใช้อยู่
  app.get('/api/skins', async (q, r) => {
    try {
      const me = hash(q.get('x-token') || ''), out = {};
      for (const s of (await db.query('SELECT skin, token_hash, ic_name, last_seen FROM skins')).rows)
        if (active(s)) out[s.skin] = { by: s.ic_name, mine: s.token_hash === me };
      r.json(out);
    } catch (e) { console.error(e.message); r.sendStatus(500); }
  });
  const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  let queue = Promise.resolve(); // จองทีละคน กันสองคนกดพร้อมกันแล้วได้ตัวเดียวกัน
  app.post('/api/skin', (q, r) => {
    queue = queue.then(async () => {
      const p = await find(q.get('x-token')); if (!p) return r.sendStatus(401);
      const skin = String((q.body || {}).skin || ''); if (!SKIN.test(skin)) return r.sendStatus(400);
      const cur = (await db.query('SELECT token_hash, ic_name, last_seen FROM skins WHERE skin=$1', [skin])).rows[0];
      if (cur && cur.token_hash !== p.token_hash && active(cur)) return r.status(409).json({ by: cur.ic_name });
      await db.query('DELETE FROM skins WHERE token_hash=$1 OR skin=$2', [p.token_hash, skin]);
      await db.query('INSERT INTO skins (skin,token_hash,ic_name,last_seen) VALUES ($1,$2,$3,$4)', [skin, p.token_hash, p.ic_name, Date.now()]);
      for (const v of live.values()) { if (v.th === p.token_hash) v.skin = skin; send(v.ws, { skins: true }); } // แจ้งทุกคนให้อัปเดตกากบาททันที
      r.json({ ok: true });
    }).catch(e => { console.error(e.message); if (!r.headersSent) r.sendStatus(500); });
  });
  // ใส่ TURN server ได้ผ่าน ICE_SERVERS (JSON) ถ้าบางเครือข่ายคุยเสียงไม่ได้
  app.get('/api/ice', (q, r) => {
    let list = [{ urls: 'stun:stun.l.google.com:19302' }];
    try { if (process.env.ICE_SERVERS) list = JSON.parse(process.env.ICE_SERVERS); } catch (e) { console.error('ICE_SERVERS ไม่ใช่ JSON'); }
    r.json(list);
  });
  app.use(express.static(path.join(__dirname, 'public')));
  const server = http.createServer(app), wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 });
  // ต่อย: โดนคนที่ใกล้ที่สุดข้างหน้า ระยะ 1.6 ม.
  function hit(me) {
    const now = Date.now();
    if (!me.pos || hp(me.th) <= 0 || now - (me.punched || 0) < 700) return;
    me.punched = now;
    const [x, y, z, r] = me.pos; let best = null, near = 1.6;
    for (const v of live.values()) {
      if (v.th === me.th || !v.pos || hp(v.th) <= 0) continue;
      const dx = v.pos[0] - x, dz = v.pos[2] - z, d = Math.hypot(dx, dz);
      const facing = d < 0.01 || (dx * Math.sin(r) + dz * Math.cos(r)) / d > 0.5; // ข้างหน้า ±60°
      if (d <= near && Math.abs(v.pos[1] - y) < 1.2 && facing) { best = v; near = d; }
    }
    if (!best) return;
    const th = best.th, left = Math.max(0, hp(th) - 10);
    HP.set(th, left);
    if (!left) setTimeout(() => HP.delete(th), 4000).unref(); // ล้ม 4 วินาทีแล้วฟื้น
  }
  wss.on('connection', ws => {
    let id, joining = false;
    ws.on('message', async raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.token && !id && !joining) {
        joining = true;
        const p = await find(m.token).catch(() => null); if (!p) return ws.close();
        const own = await db.query('SELECT skin FROM skins WHERE token_hash=$1', [p.token_hash]).catch(() => ({ rows: [] }));
        if (ws.readyState !== 1) return;
        id = crypto.randomUUID(); live.set(id, { ws, name: p.ic_name, th: p.token_hash, skin: own.rows[0] && own.rows[0].skin });
        seen(p.token_hash); return send(ws, { you: id });
      }
      const me = live.get(id); if (!me) return;
      if (m.punch === true) { hit(me); return; }
      if (m.rtc) { const to = live.get(m.rtc.to); if (to) send(to.ws, { rtc: { from: id, data: m.rtc.data } }); return; }
      if (typeof m.door === 'string' && m.door.length <= 40 && (m.door in doors || Object.keys(doors).length < 100)) { doors[m.door] = !!m.open; return; }
      if ([m.x, m.y, m.z, m.r].every(Number.isFinite)) {
        me.pos = [m.x, m.y, m.z, m.r];
        const num = (v, lo, hi) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0;
        const ok = (v, re) => typeof v === 'string' && re.test(v) ? v : null;
        // แสดงได้เฉพาะตัวละครที่ตัวเองจองไว้
        me.look = { c: m.c === me.skin ? ok(m.c, SKIN) : null, g: m.g === 'f' ? 'f' : 'm', h: ok(m.h, /^#[0-9a-f]{6}$/i), s: ok(m.s, /^#[0-9a-f]{6}$/i),
          a: ok(m.a, /^[a-zA-Z]{1,12}$/) || 'idle', v: Number.isFinite(m.v) ? Math.min(3, Math.max(0.1, m.v)) : 1, p: Number.isFinite(m.p) ? Math.min(1, m.p) : -1,
          ly: num(m.ly, -3.2, 3.2), lp: num(m.lp, -1.6, 1.6), pt: m.pt === true, m: num(m.m, 0, 1) };
      }
    });
    ws.on('close', () => { const me = live.get(id); live.delete(id); if (me) seen(me.th); });
  });
  timers.push(setInterval(() => {
    const all = [...live].filter(([, v]) => v.pos).map(([id, v]) => ({ id, name: v.name, pos: v.pos, hp: hp(v.th), ...v.look }));
    for (const [id, v] of live) send(v.ws, { players: all.filter(a => a.id !== id), doors, hp: hp(v.th) });
  }, 100));
  timers.forEach(t => t.unref());
  server.on('close', () => timers.forEach(clearInterval));
  return server;
}
module.exports = { createServer };
if (require.main === module) {
  if (!process.env.DATABASE_URL) throw new Error('ต้องตั้ง DATABASE_URL ใน Environment');
  const { Pool } = require('pg');
  createServer(new Pool({ connectionString: process.env.DATABASE_URL })).then(s => s.listen(process.env.PORT || 3000));
}
