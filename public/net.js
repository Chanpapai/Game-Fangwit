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
  window.NET = { list: [], tick(scene, p) {
    if (ws && ws.readyState === 1 && performance.now() - last > 100) { last = performance.now(); ws.send(JSON.stringify({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.rotY })); }
    const ids = new Set(this.list.map(a => a.id));
    for (const [id, g] of others) if (!ids.has(id)) { scene.remove(g); others.delete(id); }
    for (const a of this.list) { if (!others.has(a.id)) others.set(a.id, avatar(scene, a.name)); const g = others.get(a.id); g.position.set(a.pos[0], a.pos[1], a.pos[2]); g.rotation.y = a.pos[3]; }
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
