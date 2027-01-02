// แต่งกราฟิกแมพเดิม: PBR texture (ambientCG, CC0) + โมเดล CC0Tree (CC0) ไม่ย้ายอาคารหรือถนน
window.decorateMap = function (ctx) {
  const T = THREE, { root, groups, col, surf, fences, doors, paths, trees, flats, hAt } = ctx;
  const loader = new T.TextureLoader(), texCache = {}, matCache = {};
  const tex = f => { if (!texCache[f]) { const t = loader.load('assets/env/' + f + '.jpg'); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; texCache[f] = t; } return texCache[f]; };
  const ROUGH = { asphalt: 1, paving: 1, brick: 1, tile: 1 };
  // คำนวณ UV จากพิกัดโลก ลายจึงไม่ยืดตามขนาดกล่อง
  function worldUV(m, size) {
    m.onBeforeCompile = s => {
      s.uniforms.tile = { value: size };
      s.vertexShader = 'uniform float tile;\n' + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 wp = vec4(position, 1.0); vec3 wn = normal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp; wn = normalize(mat3(modelMatrix) * wn);
        vec3 an = abs(wn);
        vUv = (an.y > 0.5 ? wp.xz : an.x > an.z ? wp.zy : wp.xy) / tile;`);
    };
  }
  function pbr(name, tint, size, side) {
    const key = [name, tint, size, side].join();
    if (!matCache[key]) {
      const m = new T.MeshStandardMaterial({ color: tint, map: tex(name + '_color'), normalMap: tex(name + '_normal'), roughness: ROUGH[name] ? 1 : 0.9, metalness: 0, side: side || T.FrontSide });
      if (ROUGH[name]) m.roughnessMap = tex(name + '_rough');
      m.normalScale.set(0.8, 0.8); worldUV(m, size); matCache[key] = m;
    }
    return matCache[key];
  }
  const WALL = [0xf1efe6, 0xf7f5ee, 0xd9d4c4, 0xf0e8d4, 0xd9d6cc, 0xf5dbe8, 0xe9eef2, 0x2f55a4, 0x2646a8, 0xe8b84a, 0xf4f4f0, 0xd8d4c8];
  const CONCRETE = [0xbdb9ae, 0xa5a29b, 0x8d8a84, 0xeceae3, 0xd8d5cc];
  function pick(g, c, o) {
    if (o.geometry.type === 'ExtrudeGeometry') return pbr('roof', c, 3);
    if (g === 'school_road') return c === 0x54575b ? pbr('asphalt', 0x8c8c90, 5) : c === 0x6f6a4a ? pbr('concrete', 0x8a7f62, 3) : c === 0xb9b3a8 || c === 0x9d9a94 ? pbr('concrete', c, 3) : null;
    if (g === 'school_pathways') return c === 0xcfcbc0 ? pbr('paving', 0xf2e8da, 2.2) : c === 0x8f8b82 ? pbr('concrete', c, 3) : null;
    if (c === 0x7ea852) return pbr('grass', 0xd8e8c8, 4);
    if (c === 0x8fae55) return pbr('grass', 0xf4ffd8, 3);
    if (c === 0xb59566 || c === 0xa8794f || c === 0x96693f || c === 0xbb8d60) return pbr('concrete', c, 3);
    if (c === 0x8a4b36 || c === 0x9a8b72) return pbr('brick', 0xffffff, 2);
    if (c === 0xc9a979 || c === 0x8a5a32 || c === 0x9a6a42) return pbr('tile', c, 2);
    if (c === 0xbdb9ae && g.startsWith('building_3_floor')) return pbr('tile', c, 2.4);
    if (g === 'school_boundary' && c === 0xf4f4f0) return null;
    if (WALL.includes(c)) return pbr('plaster', c, 3);
    if (CONCRETE.includes(c)) return pbr('concrete', c, 3);
    return null;
  }
  root.traverse(o => {
    const m = o.material;
    if (!o.isMesh || !m || !m.isMeshLambertMaterial || m.transparent) return;
    let g = o; while (g && !(g.name in groups)) g = g.parent;
    const next = g ? pick(g.name, m.color.getHex(), o) : o.geometry.type === 'BoxGeometry' && m.color.getHex() === 0xb9b3a8 ? pbr('brick', 0xffffff, 2) : o.geometry.type === 'ExtrudeGeometry' ? pbr('roof', m.color.getHex(), 3) : null;
    if (next) o.material = next;
  });

  // ---------- หาจุดว่างสำหรับของตกแต่ง ----------
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  function free(x, z, r) {
    const y = hAt(x, z);
    return !col.some(c => x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1 && c.y0 < y + 2 && c.y1 > y)
      && !surf.some(s => x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1 && s.x1 - s.x0 < 200)
      && !flats.some(f => x + r > f[0] && x - r < f[1] && z + r > f[4] && z - r < f[5])
      && !paths.some(p => segD(x, z, p.a, p.b) < p.w / 2 + r)
      && !doors.some(d => d.seg ? segD(x, z, d.seg[0], d.seg[1]) < 5 : Math.hypot(x - d.x, z - d.z) < 2.5);
  }
  const spots = { bush: [], trash: [], cone: [], extinguisher: [] };
  // พุ่มไม้เรียงตามแนวรั้วด้านใน
  let n = 0;
  fences.forEach(([a, b]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 6) return;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, side = -uz * (0 - mx) + ux * (0 - mz) > 0 ? 1 : -1;
    for (let d = 2; d < len - 1; d += 3.2, n++) {
      const x = a[0] + ux * d - uz * side * 1.3, z = a[1] + uz * d + ux * side * 1.3;
      if (free(x, z, 0.8)) spots.bush.push([x, z, 0.65 + (n % 3) * 0.15, n]);
    }
  });
  trees.forEach(([x, z], i) => [[1.5, 0.8], [-1.2, -1.4]].forEach(([dx, dz], k) => { if ((i + k) % 2 === 0 && free(x + dx, z + dz, 0.7)) spots.bush.push([x + dx, z + dz, 0.5 + (i % 3) * 0.1, i]); }));
  function near(x, z, r) { for (let d = 0; d < 6; d += 0.7) for (let a = 0; a < 6.28; a += 0.8) { const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (free(px, pz, r)) return [px, pz]; } return null; }
  const solid = (x, z, r, h) => { const y = hAt(x, z); col.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: y, y1: y + h }); };
  [[-9, 68], [8, 52], [-20, 22], [14, 18], [-40, -24], [-60, -24], [-90, 25], [-90, -15], [20, -12], [45, -12], [-42, -60], [30, 40]].forEach(([x, z], i) => {
    const p = near(x, z, 0.5); if (p) { spots.trash.push([p[0], p[1], 1, i]); solid(p[0], p[1], 0.3, 1); }
  });
  // กรวยจราจรริมถนนหน้าประตู
  doors.filter(d => d.seg).forEach(d => d.seg.forEach(([x, z], i) => [1.2, 2.4].forEach(k => spots.cone.push([x + (i ? k : -k) * 0.9, z - (i ? k : -k) * 0.23 + 2.2, 0.7, 0]))));
  [4.5, 13.5, 31.5, 40.5, 58.5, 67.5].forEach(u => spots.extinguisher.push([-103 + 9.05, 41 - u + 0.4, 0.55, 2]));

  // ---------- โมเดล CC0Tree (instanced: โมเดลละ 1 draw call) ----------
  const vmat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  function place(data, list, shadow) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(data.p.map(v => v / 1000), 3));
    g.setAttribute('color', new T.Float32BufferAttribute(data.c.map(v => v / 255), 3));
    g.computeVertexNormals();
    const m = new T.InstancedMesh(g, vmat, list.length), o = new T.Object3D();
    list.forEach(([x, z, h, turn], i) => { o.position.set(x, hAt(x, z), z); o.rotation.y = turn * 2.4; o.scale.setScalar(h); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = shadow; m.frustumCulled = false; root.add(m);
    return m;
  }
  fetch('assets/env/models.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
    const pine = place(d.pine, trees.map(([x, z], i) => [x, z, 6.2 + (i % 4) * 0.5, i]).filter((_, i) => i % 3 === 1), true);
    const round = place(d.rounded, trees.map(([x, z], i) => [x, z, 5.4 + (i % 4) * 0.4, i]).filter((_, i) => i % 3 !== 1), true);
    if (window.MapOpt) { MapOpt.instanced(pine, true); MapOpt.instanced(round, true); }
    for (const k in spots) { const m = place(d[k], spots[k], k !== 'extinguisher'); if (window.MapOpt) MapOpt.instanced(m, false); }
    groups.trees.visible = false; // ต้นไม้เดิมยังอยู่ แค่ซ่อนเมื่อโมเดลใหม่โหลดสำเร็จ
  }).catch(e => console.error('โหลดโมเดลไม่สำเร็จ ใช้ต้นไม้เดิม:', e));
  return spots;
};
