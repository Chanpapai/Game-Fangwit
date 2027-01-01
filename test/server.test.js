const test = require('node:test'), assert = require('node:assert'), WebSocket = require('ws');
const { newDb } = require('pg-mem'), { createServer } = require('../server');
test('register gate and seeing other players', async () => {
  const { Pool } = newDb().adapters.createPg();
  const s = await createServer(new Pool()); await new Promise(r => s.listen(0, r));
  const u = 'http://localhost:' + s.address().port;
  const reg = b => fetch(u + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  assert.equal((await reg({ ic: 'a', oc: 'b', age: 16 })).status, 400);
  const ok = { ic: 'สมชาย', oc: 'b', age: 16, ig: 'https://instagram.com/test' };
  const t1 = (await (await reg(ok)).json()).token, t2 = (await (await reg(ok)).json()).token;
  assert.equal((await fetch(u + '/api/me', { headers: { 'x-token': t1 } })).status, 200);
  assert.equal((await fetch(u + '/api/me', { headers: { 'x-token': 'no' } })).status, 401);
  const join = t => new Promise(r => { const w = new WebSocket(u.replace('http', 'ws') + '/ws'); w.on('open', () => { w.send(JSON.stringify({ token: t })); setTimeout(() => r(w), 150); }); });
  const claim = (t, skin) => fetch(u + '/api/skin', { method: 'POST', headers: { 'content-type': 'application/json', 'x-token': t }, body: JSON.stringify({ skin }) });
  assert.equal((await claim(t1, '11803')).status, 200);
  assert.equal((await claim(t2, '11803')).status, 409);
  const a = await join(t1), b = await join(t2);
  a.send(JSON.stringify({ door: 'D1', open: true }));
  a.send(JSON.stringify({ x: 1, y: 0, z: 2, r: 0, c: '11803', g: 'f', h: '#2b2b2b', s: 'bad', a: 'walk', v: 99 }));
  const seen = await new Promise(r => b.on('message', d => { const m = JSON.parse(d); if (m.players && m.players.length && m.doors.D1) r(m.players); }));
  assert.equal(seen[0].name, 'สมชาย'); assert.equal(seen[0].ig, undefined);
  assert.deepEqual([seen[0].c, seen[0].a, seen[0].v, seen[0].s], ['11803', 'walk', 3, null]);
  // ต่อยแล้วเลือดลด: หันหน้าเข้าหา + อยู่ในระยะ
  const next = w => new Promise(r => w.once('message', d => r(JSON.parse(d))));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  a.send(JSON.stringify({ x: 0, y: 0, z: 0, r: 0 })); b.send(JSON.stringify({ x: 0, y: 0, z: 1, r: 0 }));
  await wait(150);
  a.send(JSON.stringify({ punch: true })); a.send(JSON.stringify({ punch: true })); // คูลดาวน์: นับครั้งเดียว
  await wait(250);
  assert.equal((await next(b)).hp, 90); assert.equal((await next(a)).hp, 100);
  b.send(JSON.stringify({ punch: true })); await wait(250); // b หันหลังให้ a
  assert.equal((await next(a)).hp, 100);
  // ยังไม่ครบ 2 วัน = ยังเป็นของเจ้าของ, เกินแล้ว = ว่าง
  a.close(); await new Promise(r => setTimeout(r, 200));
  const now = Date.now, day = 24 * 60 * 60 * 1000;
  Date.now = () => now() + day; assert.equal((await claim(t2, '11803')).status, 409);
  Date.now = () => now() + 3 * day; assert.equal((await claim(t2, '11803')).status, 200);
  Date.now = now;
  // เจ้าของใหม่เปลี่ยนตัว ตัวเก่าว่างทันที
  assert.equal((await claim(t2, '11805')).status, 200);
  assert.equal((await claim(t1, '11803')).status, 200);
  b.close(); s.close(); s.closeAllConnections();
});
