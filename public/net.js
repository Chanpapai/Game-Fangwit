// สมัครตัวละครก่อนเข้า และแสดงผู้เล่นคนอื่น
(() => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:999;background:#0a2d5c;display:flex;overflow:auto;color:#fff;font-family:sans-serif';
  box.innerHTML = '<form style="margin:auto;width:min(340px,90vw);display:grid;gap:10px"><h2>สมัครตัวละคร</h2>'
    + '<input name="ic" placeholder="ชื่อ IC" maxlength="40" required><input name="oc" placeholder="ชื่อ OC" maxlength="40" required>'
    + '<input name="age" type="number" min="1" max="99" placeholder="อายุในเกม" required><input name="ig" type="url" placeholder="https://instagram.com/ชื่อของคุณ" required>'
    + '<small>ชื่อ IC จะแสดงให้ผู้เล่นอื่นเห็น ส่วนลิงก์ IG เก็บไว้ให้ผู้ดูแลเกมเท่านั้น</small><button>เข้าเกม</button><p role="alert"></p></form>';
  box.querySelectorAll('input,button').forEach(e => e.style.cssText = 'padding:12px;border-radius:8px;border:0;font-size:16px');
  document.body.appendChild(box);
  let token; try { token = localStorage.getItem('fw_token'); } catch (e) {}
  let ws, last = 0; const others = new Map();
  function enter() {
    box.remove();
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => ws.send(JSON.stringify({ token }));
    ws.onclose = () => setTimeout(enter, 3000);
    ws.onmessage = e => { window.NET.list = JSON.parse(e.data); };
  }
  function avatar(scene, name) {
    const g = new THREE.Group(), c = document.createElement('canvas'), x = c.getContext('2d');
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.7, 10), new THREE.MeshLambertMaterial({ color: 0x35a8f5 })); body.position.y = 0.85;
    c.width = 256; c.height = 64; x.font = 'bold 32px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 5; x.strokeText(name, 128, 44); x.fillText(name, 128, 44);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); tag.scale.set(2, 0.5, 1); tag.position.y = 2.1;
    g.add(body, tag); scene.add(g); return g;
  }
  function free(scene, o) { scene.remove(o.g); }
  window.NET = { list: [], tick(scene, p, api) {
    if (ws && ws.readyState === 1 && performance.now() - last > 100) {
      last = performance.now(); const c = api.cfg, t = c.tints || {};
      ws.send(JSON.stringify({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.rotY, c: c.costume, g: c.gender, h: t.hair, s: t.skin, a: this.anim, v: this.rate, p: this.punch }));
    }let d = document.getElementById('dbg');
if (!d) { d = document.createElement('div'); d.id = 'dbg'; d.style.cssText = 'position:fixed;top:60px;left:14px;z-index:99;background:#000;color:#fff;padding:6px'; document.body.appendChild(d); }
d.textContent = this.list.map(a => a.name + ' ชุด: ' + a.c).join(' | ') || 'ไม่มีผู้เล่นอื่น';
    const ids = new Set(this.list.map(a => a.id));
    for (const [id, o] of others) if (!ids.has(id)) { free(scene, o); others.delete(id); }
    for (const a of this.list) {
      let o = others.get(a.id);
      if (!o) { o = { g: avatar(scene, a.name), key: '', mesh: null }; others.set(a.id, o); o.g.position.set(a.pos[0], a.pos[1], a.pos[2]); }
      const cfg = { gender: a.g, costume: a.c, parts: {}, tints: { hair: a.h || '#ffffff', skin: a.s || '#ffffff' } }, key = [a.c, a.g, a.h, a.s].join();
      if (a.c && o.key !== key && api.ready(cfg)) {
        if (o.mesh) o.g.remove(o.mesh); else o.g.remove(o.g.children[0]); // placeholder goes once the model is loaded
        o.mesh = api.build(cfg); o.g.add(o.mesh); o.key = key;
      }
      // glide between the 10 updates per second
      const k = Math.min(1, api.dt * 12);
      o.g.position.x += (a.pos[0] - o.g.position.x) * k; o.g.position.y += (a.pos[1] - o.g.position.y) * k; o.g.position.z += (a.pos[2] - o.g.position.z) * k;
      const turn = a.pos[3] - o.g.rotation.y; o.g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
      if (o.mesh && o.mesh.userData.mixer) { api.play(o.mesh, a.a, a.v); o.mesh.userData.mixer.update(api.dt); if (a.p >= 0) api.punch(a.p, o.mesh); }
    }
  } };
  box.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const err = box.querySelector('p');
    try {
      const r = await fetch('/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      const j = await r.json(); if (!r.ok) { err.textContent = j.error; return; }
      token = j.token; try { localStorage.setItem('fw_token', token); } catch (x) {} enter();
    } catch (x) { err.textContent = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'; }
  };
  if (token) fetch('/api/me', { headers: { 'x-token': token } }).then(r => r.ok && enter());
})();
