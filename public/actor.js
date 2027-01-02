// ท่าทางของตัวละคร: เท้าติดพื้น, หันหัว, ปากขยับ, ชี้นิ้ว และวงระยะไมค์
(() => {
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const SCALE = { 12005: 1.48 }; // ให้สูงเท่า 11875
  // ตำแหน่งปากเทียบกับกระดูกหัว (เมตร) วัดจากภาพหน้าตัวละครทีละตัว / ตัวที่ไม่มีในตารางคือหน้ากาก สัตว์ หรือไม่มีหน้า
  const MOUTH = {};
  ('11803:63 11805:57 11808:50 11809:13 11811:68 11812:63 11813:65 11815:53 11816:55 11817:50 11818:70 11820:55 11822:50 11823:10 11824:30 11828:48 11829:63 11834:53 ' +
   '11840:82 11841:12 11842:55 11843:-22 11851:50 11855:48 11856:53 11861:58 11863:58 11866:28 11875:-2 11882:52 11883:48 11884:57 11887:68 11889:85 11891:57 11893:48 ' +
   '11895:52 11904:47 11905:48 11907:53 11917:3 11920:38 11921:53 11922:35 11928:63 11936:63 11937:42 11949:52 11951:48 11954:42 11955:50 11956:55 11962:37 11970:55 ' +
   '11971:47 11973:67 11975:47 11976:55 11979:52 11988:60 11989:7 11991:55 11998:58 12003:67 12004:48 12005:7 12007:63 12009:48 12012:57')
    .split(' ').forEach(s => { const [id, mm] = s.split(':'); MOUTH[id] = mm / 1000; });
  const LEGS = [0, 1, 24, 25, 26, 27, 28, 29, 30, 31]; // สะโพกและขา ใช้หาจุดต่ำสุด (ไม่นับผม หาง ของถือ)
  const DIRS = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push(new V(x, y, z).normalize());
  const tmp = new V(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const dominant = (bi, bw, i) => { let dom = 0, best = 0; for (let k = 0; k < 4; k++) if (bw[i * 4 + k] > best) { best = bw[i * 4 + k]; dom = bi[i * 4 + k]; } return dom; };
  // บางโมเดล (11863, 11922) ผูกหน้าไว้กับกระดูกอก ย้ายส่วนที่สูงกว่ากระดูกหัวมาไว้ที่กระดูกหัว จะได้หันหน้าได้
  function fixHead(meshes, head, root) {
    const parts = meshes.map(m => {
      const g = m.geometry, bi = g.attributes.skinIndex.array, bw = g.attributes.skinWeight.array, used = [...new Set(g.index.array)];
      return { m, bi, bw, used };
    });
    if (parts.some(p => p.used.some(i => dominant(p.bi, p.bw, i) === 5))) return;
    const top = head.getWorldPosition(new V()).y;
    for (const { m, bi, used } of parts) {
      const a = bi.slice(); // สำเนา เพราะข้อมูลเดิมใช้ร่วมกันทุกครั้งที่สร้างโมเดล
      for (const i of used) {
        m.boneTransform(i, tmp); tmp.applyMatrix4(m.matrixWorld);
        if (tmp.y > top) for (let k = 0; k < 4; k++) if (a[i * 4 + k] === 3 || a[i * 4 + k] === 4) a[i * 4 + k] = 5;
      }
      m.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(a, 4));
    }
  }

  // เลือกผิวจากตำแหน่งที่แสดงจริงในท่าตั้งต้น (บางโมเดลพิกัดผิวเอียงจากกระดูก)
  function mouthMorph(m, s, dz, chibi, wide) {
    const g = m.geometry, bi = g.attributes.skinIndex.array, bw = g.attributes.skinWeight.array;
    const head = m.skeleton.bones[5], H = head.getWorldPosition(new V());
    const head5 = [];
    for (const i of new Set(g.index.array)) {
      if (dominant(bi, bw, i) !== 5) continue;
      m.boneTransform(i, tmp); tmp.applyMatrix4(m.matrixWorld).sub(H).divideScalar(s);
      head5.push([i, tmp.x, tmp.y - dz, tmp.z]); // ซ้ายขวา, สูงจากปาก, ไปข้างหน้า
    }
    let W = wide || (chibi ? 0.026 : 0.032), D = chibi ? 0.035 : 0.045, near = [], front = 0;
    const A = chibi ? 0.01 : 0.012;
    for (let grow = 0; grow < 3; grow++, W *= 1.4, D *= 1.4) { // โมเดลหยาบ: ขยายวงหาจุดผิว
      near = head5.filter(v => Math.abs(v[1]) < W && v[2] < 0.004 && v[2] > -D && v[3] > 0.02);
      if (near.length >= 4) break;
    }
    for (const v of near) front = Math.max(front, v[3]);
    // ทิศ "ลง" ในพิกัดของผิว
    const T = new THREE.Matrix4().multiplyMatrices(head.matrixWorld, m.skeleton.boneInverses[5]);
    const down = new V(0, -A * s, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(T).invert());
    const d = new Float32Array(g.attributes.position.count * 3); let n = 0;
    for (const [i, x, up, f] of near) {
      if (f < front - 0.045) continue; // เฉพาะผิวด้านหน้า
      const t = -up / D, w = Math.max(0, 1 - (x / W) ** 2) * (t <= 0 ? 0.15 : Math.max(0, 1 - t * t));
      d[i * 3] = down.x * w; d[i * 3 + 1] = down.y * w; d[i * 3 + 2] = down.z * w; n++;
    }
    if (!n) return false;
    g.morphTargetsRelative = true; g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)];
    m.material.morphTargets = true; m.updateMorphTargets();
    return true;
  }

  function setup(root, bones, inner, cfg) {
    const id = cfg.costume, meshes = inner.children.filter(o => o.isSkinnedMesh), s = SCALE[id] || 1;
    inner.scale.setScalar(s);
    const base = inner.position.y *= s;
    meshes.forEach(m => m.normalizeSkinWeights()); // บางจุดน้ำหนักกระดูกรวมไม่ถึง 1 ทำให้เป็นเส้นยื่นออกมาตอนขยับ (เช่น 12005 ตอนนั่ง)
    const u = root.userData;
    u.mixer.stopAllAction(); root.updateMatrixWorld(true); // วัดทุกอย่างในท่าตั้งต้น
    if (bones[5]) fixHead(meshes, bones[5], root);
    root.updateMatrixWorld(true);
    const legs = [], all = [];
    let mouths = 0;
    for (const m of meshes) {
      const g = m.geometry, p = g.attributes.position, bi = g.attributes.skinIndex.array, bw = g.attributes.skinWeight.array, ext = new Map();
      const used = new Set(g.index.array);
      for (const i of used) {
        const dom = dominant(bi, bw, i);
        if ([26, 27, 30, 31].includes(dom) && i % 3 === 0) legs.push([m, i]); // เท้า: เก็บละเอียดขึ้น
        let e = ext.get(dom); if (!e) ext.set(dom, e = DIRS.map(() => [-1e9, 0]));
        tmp.fromBufferAttribute(p, i);
        for (let k = 0; k < DIRS.length; k++) { const v = tmp.dot(DIRS[k]); if (v > e[k][0]) { e[k][0] = v; e[k][1] = i; } }
      }
      for (const [bone, e] of ext) for (const i of new Set(e.map(a => a[1]))) { all.push([m, i]); if (LEGS.includes(bone)) legs.push([m, i]); }
      if (id in MOUTH && m.skeleton.bones.length > 5 && mouthMorph(m, s, MOUTH[id], MOUTH[id] < 0.02, id === '11809' && 0.045)) mouths++;
    }
    u.actor = { inner, base, bones, meshes, samples: legs.length > 20 ? legs : all, all, snap: null, mouth: 0, mouths, point: 0, yaw: 0, pitch: 0 };
    u.actions.idle.reset().play(); u.current = 'idle';
    u.mixer.update(0);
    ground(root, true);
    let top = 0; root.updateMatrixWorld(true);
    for (const [m, i] of all) { m.boneTransform(i, tmp); tmp.applyMatrix4(m.matrixWorld); top = Math.max(top, tmp.y - root.matrixWorld.elements[13]); }
    u.height = top;
    snapshot(u.actor);
  }
  const snapshot = a => { if (!a.snap) a.snap = a.bones.map(b => b.quaternion.clone()); else a.bones.forEach((b, i) => a.snap[i].copy(b.quaternion)); };

  function lowest(root, list) {
    root.updateMatrixWorld(true);
    let lo = 1e9;
    for (const [m, i] of list) { m.boneTransform(i, tmp); tmp.applyMatrix4(m.matrixWorld); if (tmp.y < lo) lo = tmp.y; }
    return lo - root.matrixWorld.elements[13];
  }
  // บนพื้น: ให้จุดต่ำสุดของเท้า/ขาแตะพื้นพอดี  กลางอากาศ: ยกขึ้นเฉพาะเมื่อจะจมพื้น
  function ground(root, onGround) {
    const a = root.userData.actor;
    a.inner.position.y = a.base;
    const lo = lowest(root, a.samples);
    if (lo < 1e8) a.inner.position.y = a.base + (onGround ? -lo : Math.max(0, -lo));
  }

  // หมุนกระดูกด้วยการหมุนที่อ้างอิงทิศของตัวละคร
  function turn(root, bone, q) {
    const body = root.getWorldQuaternion(new Q()), par = bone.parent.getWorldQuaternion(new Q());
    const world = body.clone().multiply(q).multiply(body.invert());
    bone.quaternion.premultiply(par.clone().invert().multiply(world).multiply(par));
  }
  function aim(root, bone, child, dir, w) {
    root.updateMatrixWorld(true);
    const cur = child.getWorldPosition(new V()).sub(bone.getWorldPosition(new V())).normalize();
    const to = dir.clone().applyQuaternion(root.getWorldQuaternion(new Q()));
    const par = bone.parent.getWorldQuaternion(new Q());
    const d = new Q().slerp(new Q().setFromUnitVectors(cur, to), w);
    bone.quaternion.premultiply(par.clone().invert().multiply(d).multiply(par));
  }

  // s: { dt, ground, punch(), look:[หันซ้ายขวา, ก้มเงย] เทียบกับลำตัว, point, mouth: 0..1 }
  function update(root, s) {
    const u = root.userData, a = u.actor;
    if (!a) return;
    a.bones.forEach((b, i) => b.quaternion.copy(a.snap[i])); // คืนค่าท่าจาก mixer ก่อน ไม่ให้การหมุนสะสม
    u.mixer.update(s.dt);
    snapshot(a);
    if (s.punch) s.punch();
    const k = Math.min(1, s.dt * 8), look = s.look || [0, 0];
    let ly = wrap(look[0] || 0);
    const front = clamp((2.6 - Math.abs(ly)) / 0.6, 0, 1); // กล้องอยู่ด้านหน้าตัวละคร: ให้หัวตรง
    a.yaw += (clamp(ly, -1.1, 1.1) * front - a.yaw) * k;
    a.pitch += (clamp(look[1] || 0, -0.45, 0.5) * front - a.pitch) * k;
    a.point += ((s.point ? 1 : 0) - a.point) * k;
    const head = a.bones[5];
    if (head && (Math.abs(a.yaw) > 0.005 || Math.abs(a.pitch) > 0.005)) {
      root.updateMatrixWorld(true);
      turn(root, head, new Q().setFromAxisAngle(new V(0, 1, 0), a.yaw).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), a.pitch)));
    }
    if (a.point > 0.01 && !s.punching) {
      const y = clamp(a.yaw, -0.8, 0.8), p = a.pitch;
      const dir = new V(Math.sin(y) * Math.cos(p), -Math.sin(p) + 0.03, Math.cos(y) * Math.cos(p)).normalize();
      for (const i of [10, 11, 12]) aim(root, a.bones[i], a.bones[i + 1], dir, a.point); // แขนขวา: ต้นแขน ปลายแขน มือ
    }
    // ปากอ้าตามความดังเสียง ถ้าไม่มีปากให้หัวผงกเบาๆ
    const m = clamp(s.mouth || 0, 0, 1);
    a.mouth += (m - a.mouth) * Math.min(1, s.dt * (m > a.mouth ? 25 : 12));
    if (a.mouth < 0.01) a.mouth = 0;
    for (const mesh of a.meshes) if (mesh.material.morphTargets) mesh.morphTargetInfluences[0] = a.mouth;
    if (!a.mouths && head && a.mouth) { root.updateMatrixWorld(true); turn(root, head, new Q().setFromAxisAngle(new V(1, 0, 0), a.mouth * 0.07)); }
    ground(root, s.ground !== false);
  }

  // วงระยะเสียงบนพื้นรอบตัวละคร
  const N = 96; let ring = null;
  function showRing(scene, map, pos, r) {
    if (!ring) {
      const g = new THREE.BufferGeometry(), idx = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
      for (let i = 0; i < N; i++) { const a = i * 2, b = (i + 1) % N * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      g.setIndex(idx);
      ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x4fd0ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      ring.frustumCulled = false; ring.renderOrder = 2; ring.userData.key = ''; scene.add(ring);
      // เส้นจางอีกชั้นที่วาดทับเสมอ ส่วนที่อยู่ใต้ทางเท้า/สิ่งของจะได้ยังเห็นเป็นวงครบ
      const faint = new THREE.Mesh(g, ring.material.clone()); faint.material.opacity = 0.25; faint.material.depthTest = false; faint.frustumCulled = false; faint.renderOrder = 3; ring.add(faint);
    }
    ring.visible = r > 0;
    if (!ring.visible) return;
    const key = [pos.x.toFixed(2), pos.y.toFixed(2), pos.z.toFixed(2), r].join();
    if (ring.userData.key === key) return;
    ring.userData.key = key; ring.userData.radius = r;
    const p = ring.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2;
      [r - 0.08, r].forEach((d, j) => {
        const x = pos.x + Math.cos(a) * d, z = pos.z + Math.sin(a) * d;
        p.setXYZ(i * 2 + j, x, map.floorAt(x, z, pos.y) + 0.06, z);
      });
    }
    p.needsUpdate = true;
  }

  // รูปลำโพงเล็กๆ เหนือหัวคนที่กำลังพูด
  let icon = null;
  function speaker() {
    if (!icon) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = '#16a34a'; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill();
      x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(13, 25); x.lineTo(21, 25); x.lineTo(32, 15); x.lineTo(32, 49); x.lineTo(21, 39); x.lineTo(13, 39); x.closePath(); x.fill();
      for (const r of [8, 16]) { x.beginPath(); x.arc(33, 32, r, -0.8, 0.8); x.stroke(); }
      icon = new THREE.CanvasTexture(c);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon, depthTest: false }));
    s.scale.set(0.2, 0.2, 1); s.renderOrder = 4; s.visible = false; return s;
  }
  // ค้างไว้ครู่หนึ่ง ไอคอนจะได้ไม่กะพริบตอนเว้นคำ
  function talking(sprite, level, on = true) {
    const now = performance.now();
    if (level > 0.05) sprite.userData.until = now + 500;
    sprite.visible = on && now < (sprite.userData.until || 0);
  }

  window.ACT = { setup, update, showRing, speaker, talking, ringState: () => ring && { visible: ring.visible, radius: ring.userData.radius } };
})();
