// สมัครตัวละคร, ผู้เล่นคนอื่น, จองตัวละคร, ประตู และไมค์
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
  let ws, myId, last = 0, me = null, map = null, active = false; const others = new Map(), hold = {};
  const frustum = new THREE.Frustum(), viewProj = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.6);
  let frame = 0;
  const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

  function enter() {
    box.remove();
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => send({ token });
    ws.onclose = () => { [...peers.keys()].forEach(drop); myId = null; setTimeout(enter, 3000); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.skins && NET.onskins) NET.onskins();
      if (m.you) { myId = m.you; if (NET.onjoin) NET.onjoin(); }
      else if (m.rtc) signal(m.rtc.from, m.rtc.data);
      else if (m.players) { NET.list = m.players; if (window.setHp && Number.isFinite(m.hp)) window.setHp(m.hp); NET.doors = m.doors || {}; syncDoors(); syncPeers(); }
    };
  }
  function syncDoors() {
    if (!map) return;
    for (const d of map.doors) if (!(hold[d.id] > performance.now())) map.setDoor(d.id, d.id in NET.doors ? NET.doors[d.id] : map.defaults[d.id]);
  }

  // ---------- ไมค์ (WebRTC) ระยะเสียงผู้พูดเป็นคนเลือก ----------
  const RANGES = [['กระซิบ', 3], ['ปกติ', 10], ['ตะโกน', 25]];
  const peers = new Map(); let mic = null, ctx = null, talking = false, range = 1, holdMode = false, ice = [{ urls: 'stun:stun.l.google.com:19302' }];
  fetch('/api/ice').then(r => r.json()).then(l => ice = l).catch(() => {});
  const audio = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  // มือถือยอมให้เริ่มเล่นเสียงหลังผู้ใช้แตะจอเท่านั้น (นับตอนยกนิ้ว) จึงลองเล่นใหม่ทุกครั้งที่แตะ
  function unlock() { if (ctx) audio(); peers.forEach(play); }
  function play(p) { if (p.el && p.el.paused) p.el.play().then(() => { p.blocked = false; }).catch(() => { p.blocked = true; }); }
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, unlock, true);
  function peer(id) {
    let p = peers.get(id); if (p) return p;
    const pc = new RTCPeerConnection({ iceServers: ice });
    p = { pc, sender: null, track: null, el: null, blocked: false, queue: Promise.resolve() }; peers.set(id, p);
    pc.onicecandidate = e => { if (e.candidate) send({ rtc: { to: id, data: { ice: e.candidate } } }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') drop(id); };
    // เล่นด้วย <audio> ตรงๆ (ไม่ผ่าน WebAudio ซึ่งมือถือมักปิดเสียงไว้) ความดังตามระยะตั้งที่ volume
    pc.ontrack = e => {
      p.el = new Audio(); p.el.autoplay = true; p.el.playsInline = true; p.el.muted = true; p.el.srcObject = new MediaStream([e.track]); play(p);
    };
    return p;
  }
  function attach(p) {
    if (!mic || !p.sender) return;
    if (!p.track) { p.track = mic.getAudioTracks()[0].clone(); p.track.enabled = false; }
    p.sender.replaceTrack(p.track).catch(e => console.error(e));
  }
  function drop(id) { const p = peers.get(id); if (!p) return; if (p.track) p.track.stop(); if (p.el) p.el.srcObject = null; p.pc.close(); peers.delete(id); }
  function syncPeers() {
    const ids = new Set(NET.list.map(a => a.id));
    for (const [id, p] of peers) { if (ids.has(id)) p.listed = true; else if (p.listed) drop(id); }
    for (const id of ids) if (myId && myId < id && !peers.has(id)) {
      const p = peer(id);
      p.sender = p.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; attach(p);
      p.queue = p.queue.then(async () => { await p.pc.setLocalDescription(await p.pc.createOffer()); send({ rtc: { to: id, data: { sdp: p.pc.localDescription } } }); }).catch(e => console.error(e));
    }
  }
  function signal(id, data) {
    const p = peer(id);
    p.queue = p.queue.then(async () => {
      if (data.ice) return p.pc.addIceCandidate(data.ice);
      await p.pc.setRemoteDescription(data.sdp);
      if (data.sdp.type !== 'offer') return;
      const t = p.pc.getTransceivers()[0]; t.direction = 'sendrecv'; p.sender = t.sender; attach(p);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      send({ rtc: { to: id, data: { sdp: p.pc.localDescription } } });
    }).catch(e => console.error(e));
  }
  setInterval(() => {
    for (const a of NET.list) {
      const p = peers.get(a.id); if (!p) continue;
      const d = me ? Math.hypot(a.pos[0] - me.x, a.pos[1] - me.y, a.pos[2] - me.z) : Infinity;
      if (p.track) p.track.enabled = active && talking && d < RANGES[range][1];
      const r = a.vr || 10;
      if (p.el) {
        const v = active ? Math.max(0, Math.min(1, (r - d) / (r * 0.6))) : 0;
        p.el.volume = v * volume / 100; p.el.muted = v === 0; // iPhone ปรับ volume ไม่ได้ จึงใช้ muted ตัดเสียงนอกระยะ
      }
    }
    // บอกสถานะการเชื่อมเสียง จะได้รู้ว่าติดที่เครือข่ายหรือที่การเล่นเสียง
    const all = [...peers.values()], ok = all.filter(p => p.pc.connectionState === 'connected').length;
    status.style.display = all.length ? 'block' : 'none';
    status.textContent = all.some(p => p.blocked) ? '🔈 แตะจอ 1 ครั้งเพื่อเปิดเสียง' : ok ? '🔊 เชื่อมเสียงแล้ว ' + ok + '/' + all.length : '⚠️ ยังเชื่อมเสียงกับเพื่อนไม่ได้';
  }, 100);

  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:14px;top:60px;z-index:20;display:none;gap:6px;flex-wrap:wrap;max-width:70vw';
  const button = () => { const b = document.createElement('button'); b.type = 'button'; b.style.cssText = 'padding:9px 12px;border-radius:20px;border:1px solid #fff6;background:#0f172acc;color:#fff;font:600 13px sans-serif;touch-action:none;cursor:pointer'; bar.appendChild(b); return b; };
  const micBtn = button(), rangeBtn = button(), modeBtn = button(), volBtn = button();
  volBtn.id = 'voice-volume';
  // ความดังเสียงเพื่อนที่ได้ยิน (เก็บไว้ในเครื่องนี้)
  const VOLUMES = [25, 50, 75, 100];
  let volume = 50;
  try { const v = Number(localStorage.getItem('fw_voice_volume')); if (VOLUMES.includes(v)) volume = v; } catch (e) {}
  tap(volBtn, () => { volume = VOLUMES[(VOLUMES.indexOf(volume) + 1) % VOLUMES.length]; try { localStorage.setItem('fw_voice_volume', volume); } catch (e) {} paint(); volBtn.blur(); });
  const status = document.createElement('div'); status.id = 'voice-status';
  status.style.cssText = 'display:none;flex-basis:100%;font:600 12px sans-serif;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none'; bar.appendChild(status);
  let ringUntil = 0; // วงระยะไมค์โชว์ชั่วครู่ตอนกดปรับระยะ
  const micImg = document.createElement('img'); micImg.draggable = false; micImg.style.cssText = 'display:block;width:calc(56px * var(--bs, 1));height:calc(56px * var(--bs, 1));pointer-events:none';
  micBtn.appendChild(micImg); micBtn.style.cssText = 'padding:0;border:0;background:none;touch-action:none;cursor:pointer';
  function paint() {
    micImg.src = 'assets/ui/mic_' + (talking ? 'on' : 'off') + '.png';
    micBtn.title = micImg.alt = talking ? 'กำลังพูด (T)' : holdMode ? 'กดค้างเพื่อพูด (T)' : 'ปิดไมค์ (T)';
    rangeBtn.textContent = '📢 ' + RANGES[range][0] + ' ' + RANGES[range][1] + ' ม.';
    modeBtn.textContent = 'โหมด: ' + (holdMode ? 'กดค้าง' : 'กดเปิด/ปิด');
    volBtn.textContent = '🔉 เสียงเพื่อน ' + volume + '%';
  }
  let wanted = false, asking = false, meter = null, wave = null;
  // ความดังเสียงไมค์ตัวเอง 0..1 ใช้ขยับปาก
  function voice() {
    if (!talking || !mic) return 0;
    if (!meter) { const c = audio(); meter = c.createAnalyser(); meter.fftSize = 512; wave = new Uint8Array(meter.fftSize); c.createMediaStreamSource(mic).connect(meter); }
    meter.getByteTimeDomainData(wave);
    let sum = 0; for (const v of wave) sum += ((v - 128) / 128) ** 2;
    return Math.max(0, Math.min(1, (Math.sqrt(sum / wave.length) - 0.012) * 9));
  }
  async function talk(on) {
    wanted = on;
    if (on && !mic) {
      if (asking) return; asking = true;
      try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
      catch (e) {
        asking = false; wanted = false; console.error(e);
        const why = { NotAllowedError: 'ไมค์ถูกบล็อก: กดไอคอนหน้าช่องที่อยู่เว็บ > ไมโครโฟน > อนุญาต แล้วรีเฟรช ถ้ากดเปลี่ยนไม่ได้ แปลว่าผู้ดูแลเครื่องปิดไว้', NotFoundError: 'ไม่พบไมโครโฟนในเครื่องนี้', NotReadableError: 'แอปหรือแท็บอื่นใช้ไมค์อยู่ หรือสวิตช์ไมค์ของเครื่องปิดอยู่' };
        alert('เปิดไมค์ไม่ได้ (' + (e.name || 'Error') + ')\n' + (why[e.name] || 'ลองรีเฟรชหน้าเกมแล้วเปิดใหม่') + '\nยังฟังเสียงเพื่อนได้ตามปกติ'); return;
      }
      asking = false; peers.forEach(attach);
    }
    talking = wanted; paint();
  }
  micBtn.onpointerdown = e => { e.preventDefault(); if (holdMode) { micBtn.setPointerCapture(e.pointerId); talk(true); } else talk(!talking); };
  micBtn.onpointerup = micBtn.onpointercancel = () => { if (holdMode) talk(false); };
  tap(rangeBtn, () => { range = (range + 1) % RANGES.length; ringUntil = performance.now() + 4000; paint(); rangeBtn.blur(); });
  tap(modeBtn, () => { holdMode = !holdMode; talk(false); modeBtn.blur(); });
  const typing = e => /INPUT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat && active && !typing(e)) talk(holdMode || !talking); });
  addEventListener('keyup', e => { if (e.code === 'KeyT' && holdMode) talk(false); });
  addEventListener('blur', () => { if (holdMode) talk(false); });
  paint(); document.body.appendChild(bar);

  // ---------- ผู้เล่นคนอื่น ----------
  function avatar(scene, name) {
    const g = new THREE.Group(), c = document.createElement('canvas'), x = c.getContext('2d');
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.7, 10), new THREE.MeshLambertMaterial({ color: 0x35a8f5 })); body.position.y = 0.85;
    c.width = 256; c.height = 64; x.font = 'bold 32px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 5; x.strokeText(name, 128, 44); x.fillText(name, 128, 44);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); tag.scale.set(1.15, 0.29, 1);
    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x17131a })), fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xe0245e }));
    bg.scale.set(0.5, 0.065, 1); fg.center.set(0, 0.5); fg.scale.set(0.47, 0.04, 1); fg.renderOrder = 1; fg.material.depthTest = false;
    g.userData.setHp = h => { fg.scale.x = Math.max(0.001, 0.47 * h / 100); fg.center.x = 0.235 / fg.scale.x; };
    const spk = g.userData.speaker = ACT.speaker();
    // วางชื่อ หลอดเลือด และลำโพงให้พอดีเหนือหัวตามความสูงของตัวละคร
    g.userData.place = h => { bg.position.y = fg.position.y = h + 0.09; tag.position.y = h + 0.2; spk.position.y = h + 0.41; };
    g.userData.place(1.8);
    g.add(body, tag, bg, fg, spk); scene.add(g); return g;
  }
  window.NET = { list: [], doors: {},
    voice, ringRadius: () => active && performance.now() < ringUntil ? RANGES[range][1] : 0,
    setActive(on) { active = on; bar.style.display = on ? 'flex' : 'none'; if (!on) talk(false); },
    setMap(m) { map = m; },
    hit() {
      last = 0; // ส่งตำแหน่งล่าสุดในเฟรมถัดไป
      send({ punch: true });
    },
    door(id, open) { hold[id] = performance.now() + 600; send({ door: id, open }); },
    positions() { return [...others.values()].map(o => o.g.position); },
    // ชนกับผู้เล่นอื่น: ห้ามเดินเข้าใกล้กว่า 0.6 ม. แต่ถ้าซ้อนกันอยู่ให้เดินออกได้
    solid(x, z, p) {
      for (const o of others.values()) {
        const q = o.g.position, d = Math.hypot(x - q.x, z - q.z);
        if (Math.abs(p.y - q.y) < 1.6 && d < 0.6 && d < Math.hypot(p.x - q.x, p.z - q.z)) return true;
      }
      return false;
    },
    async skins() { const r = await fetch('/api/skins', { headers: { 'x-token': token || '' } }); if (!r.ok) throw new Error(r.status); return r.json(); },
    async claim(skin) {
      const r = await fetch('/api/skin', { method: 'POST', headers: { 'content-type': 'application/json', 'x-token': token || '' }, body: JSON.stringify({ skin }) });
      if (r.ok) return { ok: true };
      return { ok: false, by: r.status === 409 ? (await r.json()).by : null };
    },
    tick(scene, p, api) {
      me = p.pos;
      if (performance.now() - last > 100) {
        last = performance.now(); const c = api.cfg, t = c.tints || {};
        send({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.rotY, c: c.costume, g: c.gender, h: t.hair, s: t.skin, a: this.anim, v: this.rate, p: this.punch, vr: RANGES[range][1], ly: this.look && this.look[0], lp: this.look && this.look[1], pt: !!this.point, m: Math.round(voice() * 100) / 100 });
      }
      const ids = new Set(this.list.map(a => a.id));
      // LOD ของเพื่อน: นอกระยะไม่วาด, ไกลขยับห่างลง, นอกจอไม่คำนวณท่า
      frame++;
      frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(api.camera.projectionMatrix, api.camera.matrixWorldInverse));
      for (const [id, o] of others) if (!ids.has(id)) { scene.remove(o.g); others.delete(id); }
      for (const a of this.list) {
        let o = others.get(a.id);
        if (!o) { o = { g: avatar(scene, a.name), key: '', mesh: null }; others.set(a.id, o); o.g.position.set(a.pos[0], a.pos[1], a.pos[2]); }
        const cfg = { gender: a.g, costume: a.c, parts: {}, tints: { hair: a.h || '#ffffff', skin: a.s || '#ffffff' } }, key = [a.c, a.g, a.h, a.s].join();
        if (a.c && o.key !== key && api.ready(cfg)) {
          if (o.mesh) o.g.remove(o.mesh); else o.g.remove(o.g.children[0]); // placeholder goes once the model is loaded
          o.mesh = api.build(cfg); o.g.add(o.mesh); o.key = key; o.g.userData.place(o.mesh.userData.height || 1.8);
        }
        // glide between the 10 updates per second
        const k = Math.min(1, api.dt * 12);
        o.g.position.x += (a.pos[0] - o.g.position.x) * k; o.g.position.y += (a.pos[1] - o.g.position.y) * k; o.g.position.z += (a.pos[2] - o.g.position.z) * k;
        o.g.userData.setHp(a.hp === undefined ? 100 : a.hp);
        ACT.talking(o.g.userData.speaker, a.m || 0);
        const turn = a.pos[3] - o.g.rotation.y; o.g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
        const d = o.g.position.distanceTo(api.camera.position);
        o.g.visible = d < api.view;
        if (o.mesh && o.mesh.userData.mixer) {
          ball.center.copy(o.g.position); ball.center.y += 1;
          o.mesh.visible = frustum.intersectsSphere(ball);
          o.wait = (o.wait || 0) + api.dt;
          const every = d < 20 ? 1 : d < 45 ? 3 : 6;
          if (!o.g.visible || !o.mesh.visible || frame % every) continue;
          const dt = Math.min(0.2, o.wait); o.wait = 0;
          api.play(o.mesh, a.a, a.v);
          api.update(o.mesh, { dt, ground: !['jump', 'air', 'fall'].includes(a.a), look: [a.ly, a.lp], point: a.pt, mouth: d < 20 ? a.m : 0, punching: a.p >= 0, punch: a.p >= 0 ? () => api.punch(a.p, o.mesh) : null });
        }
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
