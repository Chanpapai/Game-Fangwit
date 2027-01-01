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
  const a = await join(t1), b = await join(t2);
  a.send(JSON.stringify({ x: 1, y: 0, z: 2, r: 0 }));
  const seen = await new Promise(r => b.on('message', d => { const l = JSON.parse(d); if (l.length) r(l); }));
  assert.equal(seen[0].name, 'สมชาย'); assert.equal(seen[0].ig, undefined);
  a.close(); b.close(); s.close(); s.closeAllConnections();
});
