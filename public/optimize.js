// ออปติไมซ์แบบเกมโลกเปิด: แบ่งแมพเป็นช่อง, ตัดสิ่งที่อยู่นอกจอ (frustum), ไกลเกินระยะมองเห็น,
// ถูกอาคารบัง (occlusion) และสลับต้นไม้ไกลเป็นแบบหยาบ (LOD)  ไม่ย้ายหรือแก้ตำแหน่งสิ่งใดในแมพ
window.MapOpt = (() => {
  const T = THREE, CELL = 48;
  const cells = [];      // { obj, box, small, lod: 'near' | 'far' | undefined }
  const occluders = [];  // กล่องทึบขนาดใหญ่ (ผนัง/อาคาร)
  let view = 175, last = 0, root = null, stats = { shown: 0, total: 0 };

  function add(obj, parent, opt = {}) {
    parent.add(obj);
    obj.updateMatrixWorld(true);
    const box = opt.box || new T.Box3().setFromBufferAttribute(obj.geometry.attributes.position).applyMatrix4(obj.matrixWorld);
    cells.push({ obj, box, small: !!opt.small, lod: opt.lod });
  }

  // พื้นสนามใหญ่: ช่องที่เรียบใช้สามเหลี่ยมแค่ 2 ชิ้น ช่องที่เป็นเนินยังละเอียดเท่าเดิม
  function ground(mesh, hAt) {
    const { width, height } = mesh.geometry.parameters, x0 = mesh.position.x - width / 2, z0 = mesh.position.z - height / 2;
    const nx = Math.ceil(width / CELL), nz = Math.ceil(height / CELL), tx = width / nx, tz = height / nz, y0 = -0.005;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const ax = x0 + i * tx, az = z0 + j * tz;
      let lo = 1e9, hi = -1e9;
      for (let u = 0; u <= 32; u++) for (let v = 0; v <= 32; v++) { const h = hAt(ax + tx * u / 32, az + tz * v / 32); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const seg = hi - lo < 0.001 ? 1 : 32;
      const g = new T.PlaneGeometry(tx, tz, seg, seg); g.rotateX(-Math.PI / 2); g.translate(ax + tx / 2, 0, az + tz / 2);
      const p = g.attributes.position, uv = g.attributes.uv, rep = mesh.material.map ? mesh.material.map.repeat : { x: 1, y: 1 };
      for (let k = 0; k < p.count; k++) {
        p.setY(k, hAt(p.getX(k), p.getZ(k)) + y0);
        uv.setXY(k, (p.getX(k) - x0) / width * rep.x, (1 - (p.getZ(k) - z0) / height) * rep.y);
      }
      g.computeVertexNormals();
      const m = new T.Mesh(g, mesh.material); m.receiveShadow = true;
      add(m, mesh.parent);
    }
    mesh.parent.remove(mesh);
  }

  // รวมวัตถุนิ่งที่ใช้วัสดุเดียวกันในช่องเดียวกันเป็นชิ้นเดียว (ลดจำนวนครั้งที่สั่งวาด)
  function merge(meshes, groups) {
    const bins = new Map(), shared = new Map(), v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), im = new T.Matrix4(), world = new T.Matrix4(), size = new T.Vector3();
    for (const mesh of meshes) {
      const src = mesh.material, pbr = src.isMeshStandardMaterial, basic = !pbr;
      // Lambert ต่างสีกันใช้วัสดุร่วมกันได้ โดยเก็บสีไว้ที่จุดยอด
      const key = pbr ? src.uuid : ['L', src.side, src.flatShading, src.map ? 'map' : ''].join();
      if (!shared.has(key)) {
        if (pbr) shared.set(key, src);
        else {
          const m = new T.MeshLambertMaterial({ vertexColors: true, side: src.side, flatShading: src.flatShading });
          if (src.map) { m.map = src.map.clone(); m.map.repeat.set(1, 1); m.map.needsUpdate = true; }
          shared.set(key, m);
        }
      }
      let g = mesh.geometry; if (g.index) g = g.toNonIndexed();
      const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, rep = src.map ? src.map.repeat : null;
      const count = mesh.isInstancedMesh ? mesh.count : 1;
      for (let i = 0; i < count; i++) {
        world.copy(mesh.matrixWorld);
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, im); world.multiply(im); }
        nm.getNormalMatrix(world);
        const box = new T.Box3().setFromBufferAttribute(pos).applyMatrix4(world);
        box.getSize(size);
        if (mesh.isInstancedMesh && !src.transparent && size.y >= 2.6 && Math.max(size.x, size.z) >= 5) occluders.push(box.clone().expandByScalar(-0.02));
        const small = Math.max(size.x, size.y, size.z) < 1.6;
        const put = (cell, from, to) => {
          const id = [key, cell, small, mesh.castShadow, mesh.receiveShadow].join('|');
          let b = bins.get(id);
          if (!b) bins.set(id, b = { p: [], n: [], uv: [], c: [], mat: shared.get(key), small, cast: mesh.castShadow, receive: mesh.receiveShadow, parent: groups });
          for (let k = from; k < to; k++) {
            v.fromBufferAttribute(pos, k).applyMatrix4(world); b.p.push(v.x, v.y, v.z);
            n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); b.n.push(n.x, n.y, n.z);
            b.uv.push(uv ? uv.getX(k) * (basic && rep ? rep.x : 1) : 0, uv ? uv.getY(k) * (basic && rep ? rep.y : 1) : 0);
            if (basic) b.c.push(src.color.r, src.color.g, src.color.b);
          }
        };
        // แบ่งตามสามเหลี่ยม ถนนยาวๆ จะถูกหั่นลงตามช่องด้วย
        for (let k = 0; k < pos.count; k += 3) {
          let cx = 0, cz = 0;
          for (let j = 0; j < 3; j++) { v.fromBufferAttribute(pos, k + j).applyMatrix4(world); cx += v.x / 3; cz += v.z / 3; }
          put(Math.floor(cx / CELL) + ',' + Math.floor(cz / CELL), k, k + 3);
        }
      }
      mesh.parent.remove(mesh);
    }
    for (const b of bins.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      if (b.c.length) g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
      g.computeBoundingSphere();
      const m = new T.Mesh(g, b.mat); m.castShadow = b.cast; m.receiveShadow = b.receive;
      add(m, root, { small: b.small });
    }
  }

  function init(map) {
    root = map.root;
    root.updateMatrixWorld(true);
    const list = [];
    for (const name in map.groups) {
      if (name === 'trees') continue;
      map.groups[name].traverse(o => {
        const m = o.material;
        if (!o.isMesh || !m || Array.isArray(m) || m.transparent || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial)) return;
        if (name === 'school_ground' && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width > 200) { list.ground = o; return; }
        list.push(o);
      });
    }
    if (list.ground) ground(list.ground, map.hAt);
    merge(list, root);
  }

  // โมเดลแบบ instanced (ต้นไม้ พุ่มไม้ ถังขยะ): แบ่งตามช่อง และทำต้นไม้หยาบไว้ใช้ตอนอยู่ไกล
  // ต้นไม้หยาบ (สามเหลี่ยมน้อย) ใช้สีเฉลี่ยของโมเดลจริง เพื่อไม่ให้สีเปลี่ยนตอนสลับ
  function proxy(model) {
    const mp = model.attributes.position, mc = model.attributes.color;
    model.computeBoundingBox();
    const { min, max } = model.boundingBox, cut = min.y + (max.y - min.y) * 0.4;
    const leaf = [0, 0, 0]; let count = 0;
    if (mc) {
      const scale = mc.normalized ? 1 / (mc.array instanceof Uint16Array ? 65535 : 255) : 1;
      for (let i = 0; i < mp.count; i++) if (mp.getY(i) > cut) { leaf[0] += mc.getX(i) * scale; leaf[1] += mc.getY(i) * scale; leaf[2] += mc.getZ(i) * scale; count++; }
    }
    const green = count ? leaf.map(x => x / count) : [0.29, 0.49, 0.21];
    const h = max.y - min.y, w = Math.max(max.x - min.x, max.z - min.z);
    const parts = [
      [new T.CylinderGeometry(w * 0.06, w * 0.09, h * 0.4, 4), min.y + h * 0.2, [0.15, 0.07, 0.03]],
      [new T.IcosahedronGeometry(0.5, 0).scale(w * 0.9, h * 0.72, w * 0.9), min.y + h * 0.63, green]
    ];
    const p = [], c = [];
    for (const [g0, y, color] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0, a = g.attributes.position;
      for (let i = 0; i < a.count; i++) { p.push(a.getX(i), a.getY(i) + y, a.getZ(i)); c.push(...color); }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    out.computeVertexNormals();
    return out;
  }
  function instanced(mesh, tree) {
    const byCell = new Map(), m = new T.Matrix4(), pos = new T.Vector3(), parent = mesh.parent;
    mesh.geometry.computeBoundingBox();
    const rough = tree ? proxy(mesh.geometry) : null;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); pos.setFromMatrixPosition(m);
      const k = Math.floor(pos.x / CELL) + ',' + Math.floor(pos.z / CELL);
      if (!byCell.has(k)) byCell.set(k, []);
      byCell.get(k).push(m.clone());
    }
    for (const list of byCell.values()) {
      const box = new T.Box3();
      for (const x of list) box.union(mesh.geometry.boundingBox.clone().applyMatrix4(x));
      for (const far of tree ? [false, true] : [false]) {
        const src = far ? rough : mesh.geometry, g = new T.BufferGeometry();
        for (const name in src.attributes) g.setAttribute(name, src.attributes[name]);
        g.boundingSphere = box.getBoundingSphere(new T.Sphere()); // r128 ตัดขอบจอด้วยทรงกลมนี้
        const im = new T.InstancedMesh(g, mesh.material, list.length);
        list.forEach((x, i) => im.setMatrixAt(i, x));
        im.castShadow = mesh.castShadow && !far;
        add(im, parent, { box, small: !tree, lod: tree ? (far ? 'far' : 'near') : undefined });
      }
    }
    parent.remove(mesh);
  }

  // ถูกบังทั้งก้อน = เส้นจากกล้องไปมุมทั้ง 8 ชนกล่องทึบใบเดียวกันหมด
  const ray = new T.Ray(), hit = new T.Vector3(), corner = new T.Vector3();
  function behind(from, box, wall) {
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      const len = corner.distanceTo(from);
      ray.origin.copy(from); ray.direction.copy(corner).sub(from).divideScalar(len);
      if (!ray.intersectBox(wall, hit) || hit.distanceTo(from) > len - 0.3) return false;
    }
    return true;
  }

  function update(camera, now = performance.now(), force = false) {
    if (!force && now - last < 150) return;
    last = now;
    const eye = camera.position, near = occluders.filter(w => w.distanceToPoint(eye) < 60 && !w.containsPoint(eye));
    let shown = 0, hidden = 0;
    for (const c of cells) {
      const d = c.box.distanceToPoint(eye);
      let v = d < view && (!c.small || d < Math.max(35, view * 0.4));
      if (v && c.lod) v = (d < Math.max(30, view * 0.35)) === (c.lod === 'near');
      if (v && d > 18 && near.some(w => behind(eye, c.box, w))) { v = false; hidden++; }
      c.obj.visible = v; if (v) shown++;
    }
    stats = { shown, total: cells.length, occluded: hidden };
  }

  return { add, init, instanced, update, setView(v) { view = v; last = 0; }, get view() { return view; }, get stats() { return stats; }, cells, occluders };
})();
