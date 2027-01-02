// ย่านชุมชนไทยฝั่งตรงข้ามถนนหน้าโรงเรียน (ไม่แตะแมพโรงเรียนเดิม)
// อาคาร/ป้าย/ศาลา/รั้ว/รถเข็น สร้างเป็นเรขาคณิต 3D ในไฟล์นี้เอง (ออกแบบสำหรับเกมนี้)
// ต้นไม้ เสาไฟ ร่ม: ดู assets/thai/CREDITS.md
window.buildThaiTown = function (MAP) {
  const T = THREE, ROAD = Math.atan(.255), COS = Math.cos(ROAD), SIN = Math.sin(ROAD), Z0 = 77.8;
  let RY = ROAD, Y = 1.4, inSchool = false;
  const root = new T.Group(); MAP.root.add(root);
  // พิกัดย่านนี้: u = ตามแนวถนน, v = ตั้งฉากจากถนนออกไป, y = สูงจากพื้น
  const world = (u, v) => inSchool ? [u, v] : [u * COS + v * SIN, Z0 - u * SIN + v * COS];
  const local = (x, z) => [x * COS - (z - Z0) * SIN, x * SIN + (z - Z0) * COS];
  const solids = [], yard = []; // กล่องชน [u0,u1,v0,v1,y0,y1] ริมถนน / ในโรงเรียน
  const solid = (u0, u1, v0, v1, y0, y1) => (inSchool ? yard : solids).push([u0, u1, v0, v1, y0 + Y, y1 + Y]);

  // ---------- วัสดุ ----------
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
  const repeat = t => { t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const planks = repeat(canvas(128, 128, g => { for (let i = 0; i < 8; i++) { const l = 190 + rnd() * 55; g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(i * 16, 0, 16, 128); g.fillStyle = '#0006'; g.fillRect(i * 16, 0, 1, 128); for (let k = 0; k < 14; k++) { g.fillStyle = '#0001'; g.fillRect(i * 16 + rnd() * 15, rnd() * 128, 1, 10 + rnd() * 30); } } }));
  const tiles = repeat(canvas(128, 128, g => { g.fillStyle = '#ddd'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { const l = 175 + rnd() * 70; g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); const px = x * 16 + (y % 2) * 8, py = y * 16; g.moveTo(px, py); g.lineTo(px + 15, py); g.lineTo(px + 15, py + 11); g.quadraticCurveTo(px + 7.5, py + 18, px, py + 11); g.fill(); } }));
  const zinc = repeat(canvas(128, 16, g => { for (let x = 0; x < 128; x++) { const l = 190 + 55 * Math.sin(x / 128 * Math.PI * 32); g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(x, 0, 1, 16); } }));
  const loader = new T.TextureLoader();
  const photo = n => repeat(loader.load('assets/env/' + n + '_color.jpg'));
  const concrete = photo('concrete'), brick = photo('brick'), paving = photo('paving');
  const mats = new Map();
  function mat(color, map, scale = 1) {
    const k = color + '|' + (map ? map.uuid : '') + scale;
    if (!mats.has(k)) { const m = new T.MeshLambertMaterial({ color, map: map || null, side: T.DoubleSide }); m.userData.scale = scale; mats.set(k, m); }
    return mats.get(k);
  }
  const plaster = c => mat(c, concrete, .4), wood = c => mat(c, planks, .7), glass = mat(0x35566b), dark = mat(0x2b2522), white = mat(0xf1efe8), metal = mat(0x8d9296);

  // ---------- เก็บสามเหลี่ยมรวมตามวัสดุ+ช่อง แล้วสร้างทีเดียว ----------
  const bins = new Map();
  function tri(m, pts) { // pts = [[u,y,v] x3]
    const cu = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, key = m.uuid + '|' + Math.floor(cu / 32);
    let b = bins.get(key); if (!b) bins.set(key, b = { m, p: [], uv: [] });
    const [a, c, d] = pts, ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx), s = m.userData.scale;
    for (const [u, y, v] of pts) {
      const [x, z] = world(u, v); b.p.push(x, y + Y, z);
      if (ny >= nx && ny >= nz) b.uv.push(u * s, v * s); else if (nx >= nz) b.uv.push(v * s, y * s); else b.uv.push(u * s, y * s);
    }
  }
  const quad = (m, a, b, c, d) => { tri(m, [a, b, c]); tri(m, [a, c, d]); };
  function box(m, u0, u1, y0, y1, v0, v1, hit) {
    const p = (i, j, k) => [i ? u1 : u0, j ? y1 : y0, k ? v1 : v0];
    quad(m, p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)); quad(m, p(1, 0, 1), p(0, 0, 1), p(0, 1, 1), p(1, 1, 1));
    quad(m, p(0, 0, 1), p(0, 0, 0), p(0, 1, 0), p(0, 1, 1)); quad(m, p(1, 0, 0), p(1, 0, 1), p(1, 1, 1), p(1, 1, 0));
    quad(m, p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1));
    if (y0 > .05) quad(m, p(0, 0, 0), p(0, 0, 1), p(1, 0, 1), p(1, 0, 0));
    if (hit) solid(u0, u1, v0, v1, y0, y1);
  }
  // หลังคาจั่ว สันตามแกน u พร้อมปั้นลมและยอดแหลมแบบเรือนไทย
  function gable(m, u0, u1, v0, v1, y, h, { board, horn, wall, over = .6 } = {}) {
    const vm = (v0 + v1) / 2, a = u0 - over, b = u1 + over, f = v0 - over, k = v1 + over, e = y - over * h / ((v1 - v0) / 2);
    quad(m, [a, e, f], [b, e, f], [b, y + h, vm], [a, y + h, vm]); quad(m, [b, e, k], [a, e, k], [a, y + h, vm], [b, y + h, vm]);
    for (const u of [u0, u1]) tri(wall || white, [[u, y, v0], [u, y, v1], [u, y + h, vm]]);
    if (board) for (const u of [a, b]) for (const [ve, s] of [[f, 1], [k, -1]]) {
      quad(board, [u, e - .12, ve], [u, e + .12, ve], [u, y + h + .12, vm], [u, y + h - .12, vm]);
      if (horn) { tri(board, [[u, e - .12, ve], [u, e + .55, ve - s * .22], [u, e + .1, ve + s * .18]]); tri(board, [[u, y + h, vm], [u, y + h + .75, vm], [u, y + h - .05, vm - s * .28]]); }
    }
  }
  // หน้าต่าง/ประตู บนผนังหน้า (v คงที่ หันหาถนน)
  function win(u, y, v, w = 1.1, h = 1.2, frame = white) {
    box(frame, u - w / 2 - .08, u + w / 2 + .08, y - .08, y + h + .08, v - .07, v);
    box(glass, u - w / 2, u + w / 2, y, y + h, v - .09, v - .07);
    box(frame, u - .03, u + .03, y, y + h, v - .11, v - .09);
  }
  const door = (u, y, v, w = 1, h = 2.2, c = wood(0x7a4a2c)) => box(c, u - w / 2, u + w / 2, y, y + h, v - .08, v);
  const sideWin = (u, y, v, out) => box(glass, Math.min(u, u + out * .07), Math.max(u, u + out * .07), y, y + 1.1, v - .55, v + .55);
  const sides = (u0, u1, v0, v1, y) => { for (const v of [v0 + (v1 - v0) * .3, v0 + (v1 - v0) * .72]) { sideWin(u0, y, v, -1); sideWin(u1, y, v, 1); } };

  function sign(text, u, y, v, w, h, bg, fg = '#fff', sub = '') {
    const t = canvas(512, Math.round(512 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${H * (sub ? .42 : .52)}px Sarabun, sans-serif`; g.fillText(text, W / 2, H * (sub ? .37 : .52), W - 30); if (sub) { g.font = `${H * .24}px Sarabun, sans-serif`; g.fillText(sub, W / 2, H * .74, W - 30); } });
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t }));
    const [x, z] = world(u, v); m.position.set(x, y + Y, z); m.rotation.y = RY + Math.PI; root.add(m);
    MapOpt.add(m, root, { box: new T.Box3().setFromObject(m), small: w < 2 });
  }

  // ---------- แบบอาคาร (หน้าบ้านที่ v, กว้าง w เริ่มที่ u) ----------
  function thaiHouse(u, v) { // เรือนไทยไม้ใต้ถุนสูง หลังคาจั่วชัน
    const w = 8, d = 6, f = 2.4, m = wood(0x8a4f2a), dk = wood(0x5a3018);
    for (const a of [0, w / 3, w * 2 / 3, w]) for (const b of [0, d / 2, d]) box(dk, u + a - .12, u + a + .12, 0, f, v + b - .12, v + b + .12, true);
    box(dk, u - .3, u + w + .3, f - .2, f, v - 1.4, v + d + .3);
    box(m, u + .1, u + w - .1, f, f + 2.5, v + .2, v + d);
    for (let a = .9; a < w; a += 1.55) box(dk, u + a - .05, u + a + .05, f, f + 2.5, v + .15, v + .2);
    win(u + 1.7, f + .8, v + .15, 1, 1.25, dk); win(u + 6.3, f + .8, v + .15, 1, 1.25, dk); door(u + 4, f, v + .18, 1.1, 2.1, dk); sides(u + .1, u + w - .1, v + .2, v + d, f + .8);
    for (let a = 0; a <= w; a += .5) if (a < 2.9 || a > 5.1) box(dk, u + a - .04, u + a + .04, f, f + .9, v - 1.35, v - 1.27);
    box(dk, u, u + 2.9, f + .9, f + 1, v - 1.38, v - 1.24); box(dk, u + 5.1, u + w, f + .9, f + 1, v - 1.38, v - 1.24);
    for (let i = 0; i < 10; i++) box(dk, u + 3.2, u + 4.8, i * .24, i * .24 + .1, v - 4.1 + i * .27, v - 3.8 + i * .27);
    solid(u + 3.2, u + 4.8, v - 4.1, v - 1.4, 0, 2);
    gable(mat(0xa8452c, tiles, .8), u, u + w, v - .1, v + d + .1, f + 2.5, 3.1, { board: dk, horn: true, wall: m, over: .7 });
  }
  function woodHouse(u, v) { // บ้านไม้ยกใต้ถุน หลังคาสังกะสี
    const w = 7, d = 6, f = 2.2, m = wood(0xb98a5a), dk = wood(0x6a4426);
    for (const a of [0, w / 2, w]) for (const b of [0, d]) box(metal, u + a - .14, u + a + .14, 0, f, v + b - .14, v + b + .14, true);
    box(dk, u - .2, u + w + .2, f - .18, f, v - .2, v + d + .2); box(m, u, u + w, f, f + 2.7, v, v + d);
    win(u + 1.5, f + .9, v); win(u + 5.5, f + .9, v); door(u + 3.5, f, v);
    sides(u, u + w, v, v + d, f + .9);
    for (let i = 0; i < 9; i++) box(dk, u + 3, u + 4, i * .24, i * .24 + .1, v - 2.6 + i * .27, v - 2.3 + i * .27);
    solid(u + 3, u + 4, v - 2.6, v, 0, 1.9);
    gable(mat(0x9aa6ad, zinc, .5), u, u + w, v, v + d, f + 2.7, 1.7, { wall: m, board: dk });
    box(wood(0x8a6a48), u + .8, u + 2.6, .35, .5, v + 2, v + 3.4, true); // แคร่ใต้ถุน
  }
  function concreteHouse(u, v, floors, color, roof) { // บ้านปูน 1 / 2 ชั้น
    const w = 8, d = 6.5, h = floors * 3;
    box(plaster(color), u, u + w, 0, h, v, v + d, true); box(mat(0x8c8a84, concrete, .5), u - .1, u + w + .1, 0, .35, v - .1, v + d + .1);
    for (let n = 0; n < floors; n++) { const y = n * 3; if (!n) door(u + 4, .05, v, 1.4, 2.3); else door(u + 4, y + .05, v, 1.2, 2.2, mat(0x4b6a80)); win(u + 1.6, y + .95, v, 1.6, 1.2); win(u + 6.4, y + .95, v, 1.6, 1.2); sides(u, u + w, v, v + d, y + 1); }
    if (floors > 1) { box(white, u - .1, u + w + .1, 2.9, 3.05, v - 1, v); for (let a = 0; a <= w; a += .4) box(metal, u + a - .025, u + a + .025, 3.05, 3.9, v - .98, v - .93); box(metal, u, u + w, 3.9, 3.98, v - 1, v - .9); }
    else box(mat(roof, tiles, .8), u + 2.6, u + 5.4, 2.6, 2.75, v - 1.1, v);
    gable(mat(roof, tiles, .8), u, u + w, v, v + d, h, 1.9, { board: white, wall: plaster(color) });
  }
  function shophouses(u, v, names) { // อาคารพาณิชย์ห้องแถว กันสาด ป้ายร้านภาษาไทย
    const each = 4.2, colors = [0xead9ae, 0xc9dccb, 0xe6c3b4, 0xc6d3e2];
    names.forEach(([name, sub, bg], i) => {
      const a = u + i * each, b = a + each, c = plaster(colors[i % 4]);
      box(c, a, b, 0, 9.4, v, v + 8, true); box(white, a - .08, a + .08, 0, 9.7, v - .12, v);
      box(dark, a + .3, b - .3, 0, 2.6, v - .06, v);
      for (let y = .15; y < 2.6; y += .22) if (i % 2) box(metal, a + .35, b - .35, y, y + .14, v - .09, v - .06);
      if (!(i % 2)) for (let s = 0; s < 3; s++) for (let n = 0; n < 7; n++) box(mat([0xd84a3a, 0xf2b52b, 0x3a8f5a, 0x3a6fb0][(s + n) % 4]), a + .6 + n * .42, a + .9 + n * .42, .5 + s * .6, .85 + s * .6, v - .14, v - .06);
      quad(mat([0x2f6b4f, 0xa33b32, 0x2f5a8a, 0xb07a20][i % 4], zinc, .5), [a, 3.25, v], [b, 3.25, v], [b, 2.75, v - 1.6], [a, 2.75, v - 1.6]);
      sign(name, (a + b) / 2, 3.75, v - .05, each - .5, .85, bg, '#fff', sub);
      for (const y of [4.8, 7.2]) { win(a + each * .3, y, v, 1.2, 1.4, wood(0x5c7f6b)); win(a + each * .72, y, v, 1.2, 1.4, wood(0x5c7f6b)); box(c, a + .15, b - .15, y - .3, y - .15, v - .25, v); }
    });
    box(white, u - .1, u + names.length * each + .1, 9.4, 9.9, v - .15, v + 8.1);
  }
  function stall(u, v, name, color) { // ร้านค้าริมถนน เพิงสังกะสี
    for (const [a, b] of [[0, 0], [3.4, 0], [0, 2.4], [3.4, 2.4]]) box(wood(0x7a5230), u + a - .07, u + a + .07, 0, b ? 2.8 : 2.35, v + b - .07, v + b + .07, true);
    quad(mat(color, zinc, .5), [u - .4, 2.3, v - .7], [u + 3.8, 2.3, v - .7], [u + 3.8, 2.95, v + 2.8], [u - .4, 2.95, v + 2.8]);
    box(wood(0xa87a4c), u + .2, u + 3.2, 0, .95, v + .4, v + 1.1, true);
    for (let n = 0; n < 8; n++) box(mat([0xe8912c, 0x5aa33a, 0xd8403a, 0xf0d23c][n % 4]), u + .35 + n * .35, u + .6 + n * .35, .95, 1.15, v + .55, v + .85);
    sign(name, u + 1.7, 2.05, v - .1, 2.6, .5, '#b3261e', '#fff');
  }
  function cart(u, v, name) { // รถเข็นขายอาหาร
    box(mat(0xc9ced2), u, u + 1.6, .45, 1, v, v + .8, true); box(mat(0xb3261e), u - .02, u + 1.62, .72, .84, v - .02, v + .82);
    box(glass, u + .1, u + .9, 1, 1.45, v + .1, v + .7); box(metal, u + 1.15, u + 1.45, 1, 1.25, v + .25, v + .55);
    for (const a of [.3, 1.3]) for (const b of [-.06, .86]) { const r = .3, cu = u + a, cv = v + b; for (let i = 0; i < 8; i++) { const p = i * Math.PI / 4, q = p + Math.PI / 4; tri(dark, [[cu, r, cv], [cu + Math.cos(p) * r, r + Math.sin(p) * r, cv], [cu + Math.cos(q) * r, r + Math.sin(q) * r, cv]]); } }
    for (const a of [.05, 1.55]) box(metal, u + a - .03, u + a + .03, 1, 2.1, v + .4, v + .46);
    box(mat(0x1f6f8b), u - .15, u + 1.75, 2.1, 2.22, v - .15, v + .95);
    sign(name, u + .8, 2.4, v - .16, 1.5, .36, '#f2b52b', '#3a2206');
  }
  function sala(u, v, name) { // ศาลาพัก หลังคาจั่วซ้อน
    const m = wood(0x8a2f22), gold = mat(0xd9a92b);
    box(mat(0xb9b3a8, concrete, .5), u, u + 5, 0, .22, v, v + 3.6);
    for (const a of [.35, 2.5, 4.65]) for (const b of [.35, 3.25]) { box(m, u + a - .11, u + a + .11, .22, 2.8, v + b - .11, v + b + .11, true); box(gold, u + a - .15, u + a + .15, 2.65, 2.8, v + b - .15, v + b + .15); }
    box(wood(0x9a6a40), u + .5, u + 4.5, .65, .75, v + 2.5, v + 3.1, true);
    const r = mat(0xb5462d, tiles, .9);
    gable(r, u + .2, u + 4.8, v + .2, v + 3.4, 2.8, 1.1, { board: gold, horn: true, wall: m, over: .55 });
    gable(r, u + 1.1, u + 3.9, v + .7, v + 2.9, 3.6, 1.15, { board: gold, horn: true, wall: m, over: .3 });
    sign(name, u + 2.5, 2.5, v + .1, 3, .45, '#6b1f14', '#ffe9a8');
  }
  function office(u, v) { // อาคารราชการ: มุขกลาง จั่ว บันได เสาธง
    const c = plaster(0xf3e7c4), w = 18;
    box(c, u, u + w, 0, 6.6, v, v + 7, true);
    for (let a = 1.5; a < w; a += 3) for (const y of [1.2, 4.1]) if (Math.abs(a - w / 2) > 2) win(u + a, y, v, 1.5, 1.5, wood(0x7a4a2c));
    for (const a of [6, 7.7, 10.3, 12]) box(white, u + a - .18, u + a + .18, .45, 3.6, v - 2, v - 1.64, true);
    box(white, u + 5.6, u + 12.4, 3.6, 4, v - 2.2, v); box(mat(0xb9b3a8, concrete, .5), u + 5.6, u + 12.4, 0, .45, v - 2.2, v);
    for (let i = 0; i < 2; i++) box(mat(0xa9a49a), u + 7, u + 11, 0, .3 - i * .15, v - 2.6 - i * .4, v - 2.2 - i * .4);
    door(u + 9, .45, v, 2.2, 2.6); const r = mat(0x8f3a26, tiles, .8);
    gable(r, u, u + w, v, v + 7, 6.6, 2.2, { board: white, wall: c });
    const y = 4, f = v - 2.25; tri(white, [[u + 5.6, y, f], [u + 12.4, y, f], [u + 9, y + 2, f]]); quad(r, [u + 5.4, y - .1, f - .2], [u + 9, y + 2.15, f - .2], [u + 9, y + 2.15, v], [u + 5.4, y - .1, v]); quad(r, [u + 12.6, y - .1, f - .2], [u + 9, y + 2.15, f - .2], [u + 9, y + 2.15, v], [u + 12.6, y - .1, v]);
    sign('ที่ทำการชุมชนฝางวิทย์', u + 9, 3.8, v - 2.25, 5.6, .42, '#1c2f66', '#ffe9a8');
    box(metal, u + 15.9, u + 16, 0, 7.5, v - 3, v - 2.9, true); [0xc0272d, 0xffffff, 0x21358c, 0xffffff, 0xc0272d].forEach((col, i) => box(mat(col), u + 16, u + 17.5, 7.4 - [.17, .34, .68, .85, 1.02][i], 7.4 - [0, .17, .34, .68, .85][i], v - 2.96, v - 2.94));
  }
  function classroom(u, v) { // อาคารเรียนแบบไทย 2 ชั้น มีระเบียงทางเดินหน้าห้อง
    const c = plaster(0xf4efdc), w = 20, blue = mat(0x2f55a4);
    box(c, u, u + w, 0, 6.4, v + 1.8, v + 7, true); box(white, u - .2, u + w + .2, 3.05, 3.25, v, v + 1.8);
    for (let a = 0; a <= w; a += 4) box(white, u + a - .14, u + a + .14, 0, 6.4, v, v + .28, true);
    for (let a = .2; a < w; a += .35) box(blue, u + a - .025, u + a + .025, 3.25, 4.1, v + .08, v + .13); box(blue, u, u + w, 4.1, 4.2, v + .05, v + .18);
    for (let a = 0; a < w; a += 4) for (const y of [0, 3.25]) { door(u + a + .9, y, v + 1.8, .9, 2.2, blue); win(u + a + 2.6, y + 1, v + 1.8, 1.7, 1.2, blue); }
    gable(mat(0x9a3f2a, tiles, .8), u, u + w, v, v + 7, 6.4, 2, { board: white, wall: c });
    sign('ศูนย์การเรียนรู้ชุมชน', u + w / 2, 6.05, v + .02, 6, .5, '#14285a', '#ffe9a8');
  }
  // รั้วบ้าน: เสาปูน ซี่เหล็ก เว้นช่องทางเข้า
  function fence(u0, u1, v, gap) {
    for (const [a, b] of [[u0, gap - 1.3], [gap + 1.3, u1]]) {
      if (b - a < .5) continue;
      box(plaster(0xd8cdb8), a, b, 0, .45, v - .08, v + .08); solid(a, b, v - .1, v + .1, 0, 1.4);
      for (let x = a + .15; x < b; x += .22) box(mat(0x6b2f25), x - .02, x + .02, .45, 1.35, v - .02, v + .02);
      box(mat(0x6b2f25), a, b, 1.2, 1.25, v - .03, v + .03);
      for (const x of [a, b]) box(plaster(0xeae2d0), x - .15, x + .15, 0, 1.55, v - .15, v + .15);
    }
  }
  function roadSign(u, v, text, sub, bg = '#0b5c3b') {
    for (const a of [-.9, .9]) box(metal, u + a - .05, u + a + .05, 0, 2.6, v, v + .1, true);
    sign(text, u, 2.75, v - .02, 2.4, .8, bg, '#fff', sub);
  }

  // ---------- ผังย่าน ----------
  const F = 31;
  woodHouse(-52, F + 1); fence(-55, -43, F - 3.5, -48.5);
  thaiHouse(-40, F + 2); fence(-42, -30, F - 3.5, -36);
  concreteHouse(-27, F, 1, 0xf2d9a0, 0x9c3b2a); fence(-29, -17, F - 3.5, -23);
  sala(-14, F - 2, 'ศาลาที่พักผู้โดยสาร');
  shophouses(-6, F, [['ร้านเครื่องเขียน', 'ถ่ายเอกสาร • เคลือบบัตร', '#1c4fa0'], ['ก๋วยเตี๋ยวเรือ', 'ชามละ 15 บาท', '#b3261e'], ['ร้านชำป้าแดง', 'ของใช้ • ของกิน', '#1f7a46'], ['ซ่อมมือถือ', 'ฟิล์ม • แบตเตอรี่', '#6b2c91']]);
  stall(13, F - 1.5, 'ผลไม้สด', 0x3a7f9a); stall(18, F - 1.5, 'ส้มตำ ไก่ย่าง', 0xa84a30);
  office(25, F + 2);
  concreteHouse(48, F, 2, 0xcfe0d2, 0x7a3226); fence(46, 58, F - 3.5, 52);
  thaiHouse(61, F + 2); fence(59, 71, F - 3.5, 65);
  classroom(75, F);
  concreteHouse(100, F, 1, 0xe9d2d8, 0x35607a); fence(98, 110, F - 3.5, 104);
  cart(-10, 25.4, 'ลูกชิ้นปิ้ง'); cart(9.5, 25.4, 'น้ำแข็งไส'); cart(44, 25.4, 'โรตีกล้วย');
  roadSign(-19, 26.6, 'ถนนมะลิวัลย์', 'MALIWAN RD.'); roadSign(22, 26.6, 'โรงเรียนฝางวิทยายน', 'ลดความเร็ว • เขตโรงเรียน', '#1c4fa0'); roadSign(72, 26.6, 'ขอนแก่น  →', 'KHON KAEN');
  // ทางเท้าและขอบถนน
  const pave = mat(0xd8d2c6, paving, .6);
  for (let a = -58; a < 114; a += 8) { box(pave, a, a + 8, -.02, .09, 24.9, 27.2); for (let k = 0; k < 8; k += 1) box(mat(k % 2 ? 0xf0f0ea : 0x2a2a2a), a + k, a + k + 1, -.02, .16, 24.7, 24.9); }

  // ---------- ตกแต่งในโรงเรียน (ไม่ย้ายอาคาร ห้อง หรือทางเดิน) ----------
  inSchool = true; RY = 0; Y = 0;
  const grass = mat(0x5f8f3a), soil = mat(0x7a5232), leaf = mat(0x3f8f3a), gold = mat(0xd9a92b), stone = mat(0xe4e0d8, concrete, .8), line = mat(0xf4f4ee);
  const plane = (m, x0, x1, z0, z1, y) => quad(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
  function cyl(m, x, z, r0, r1, y0, y1, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, p = (an, r, y) => [x + Math.cos(an) * r, y, z + Math.sin(an) * r];
      quad(m, p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1)); tri(m, [[x, y1, z], p(a, r1, y1), p(b, r1, y1)]);
    }
  }
  function flowers(x0, x1, z0, z1) { // กระบะดอกไม้ขอบปูน
    box(stone, x0, x1, 0, .35, z0, z1, true); box(soil, x0 + .12, x1 - .12, .35, .4, z0 + .12, z1 - .12);
    for (let x = x0 + .3; x < x1 - .2; x += .38) for (let z = z0 + .3; z < z1 - .2; z += .38) { cyl(leaf, x, z, .17, .05, .4, .58, 5); cyl(mat([0xf2c230, 0xe0457b, 0xf4f1ea, 0xe2532f][Math.floor(rnd() * 4)]), x, z, .07, .09, .58, .65, 5); }
  }
  function stoneTable(x, z) { // โต๊ะม้าหินอ่อน
    cyl(stone, x, z, .18, .14, 0, .72); cyl(stone, x, z, .7, .7, .72, .82, 12); solid(x - .7, x + .7, z - .7, z + .7, 0, .82);
    for (const [a, b] of [[1.15, 0], [-1.15, 0], [0, 1.15], [0, -1.15]]) { cyl(stone, x + a, z + b, .12, .12, 0, .42); cyl(stone, x + a, z + b, .3, .3, .42, .5, 10); }
  }
  function lamp(x, z) { cyl(metal, x, z, .09, .06, 0, 3.4, 6); cyl(dark, x, z, .16, .16, 0, .3, 6); cyl(mat(0xfff1b8), x, z, .14, .22, 3.4, 3.75); cyl(dark, x, z, .3, .05, 3.75, 3.98); solid(x - .12, x + .12, z - .12, z + .12, 0, 3.4); }

  // พื้นที่โล่งหลังห้องดนตรี: ทางเดินปูบล็อก (เว้นให้เดินผ่านได้) สวนเกษตร ศาลา ม้าหิน ตะกร้อ ที่จอดรถ
  const walk = mat(0xcfc6b6, paving, .6);
  plane(walk, -86, -83.4, -94, -31, .06); plane(walk, -113, -86, -65, -62.6, .065);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const x = -111 + i * 7.6, z = -91 + j * 11.5;
    box(wood(0x8a5a32), x, x + 6, 0, .3, z, z + 8, true); box(soil, x + .15, x + 5.85, .3, .34, z + .15, z + 7.85);
    for (let a = .7; a < 5.8; a += 1.1) for (let b = .6; b < 7.8; b += .7) cyl(mat([0x4f9e3c, 0x7cbf45, 0x2f7d3a][(i + j) % 3]), x + a, z + b, .24, .06, .34, .55 + ((i + j) % 3) * .15, 6);
  }
  sign('สวนเกษตรพอเพียง', -99.5, 1.5, -66.2, 4, .6, '#1f6b3a', '#fff'); for (const a of [-101.3, -97.7]) box(wood(0x6a4426), a - .06, a + .06, 0, 1.25, -66.18, -66.06);
  sala(-112.5, -60, 'ศาลาเรียนรู้'); stoneTable(-103, -59.5); stoneTable(-97, -59.5); stoneTable(-91, -59.5);
  // ลานตะกร้อ
  plane(mat(0x2f7a67, concrete, .4), -103, -89.6, -55.5, -49.4, .07);
  for (const z of [-55.5, -49.4]) plane(line, -103, -89.6, z - .04, z + .04, .08);
  for (const x of [-103, -96.3, -89.6]) plane(line, x - .04, x + .04, -55.5, -49.4, .08);
  for (const z of [-55.7, -49.2]) box(metal, -96.36, -96.24, 0, 1.6, z - .06, z + .06, true);
  box(line, -96.32, -96.28, 1.47, 1.52, -55.7, -49.2); box(dark, -96.31, -96.29, .9, .93, -55.7, -49.2);
  for (let z = -55.5; z < -49.3; z += .22) box(dark, -96.31, -96.29, .93, 1.47, z, z + .02);
  // โรงจอดมอเตอร์ไซค์
  plane(mat(0x9d9a94, concrete, .4), -113, -95, -37.6, -32.6, .06);
  for (let x = -112.8; x <= -95; x += 4.4) for (const z of [-37.3, -33]) box(metal, x - .07, x + .07, 0, z < -35 ? 2.3 : 2.7, z - .07, z + .07, true);
  quad(mat(0x3a6fb0, zinc, .5), [-113.4, 2.3, -37.9], [-94.6, 2.3, -37.9], [-94.6, 2.75, -32.4], [-113.4, 2.75, -32.4]);
  for (let i = 0, x = -111.8; x < -96; i++, x += 1.5) {
    const c = mat([0xc0392b, 0x2c3e50, 0x2980b9, 0xecf0f1][i % 4]);
    for (const z of [-36, -34.8]) box(dark, x - .07, x + .07, .02, .55, z - .27, z + .27);
    box(c, x - .17, x + .17, .35, .7, -35.9, -34.9); box(dark, x - .14, x + .14, .7, .8, -35.9, -35.3); box(c, x - .14, x + .14, .65, 1, -35, -34.75); box(metal, x - .3, x + .3, 1, 1.05, -34.9, -34.84);
    solid(x - .3, x + .3, -36.3, -34.5, 0, 1.05);
  }

  // ลานเสาธง (จุดเดิม): ฐานซ้อนชั้น เสากลม ยอดทอง ธงพลิ้ว
  const FX = (480 - 360) * .39, FZ = 30.4;
  cyl(stone, FX, FZ, 1, 1, .8, 1.15, 8); cyl(gold, FX, FZ, .82, .82, 1.15, 1.23, 8); cyl(stone, FX, FZ, .68, .6, 1.23, 1.6, 8); cyl(gold, FX, FZ, .3, .18, 1.6, 1.85);
  cyl(mat(0xdfe3e6), FX, FZ, .11, .06, 1.6, 13, 10); cyl(gold, FX, FZ, .06, .2, 13, 13.2); cyl(gold, FX, FZ, .2, .02, 13.2, 13.5);
  solid(FX - 1, FX + 1, FZ - 1, FZ + 1, .8, 1.6); solid(FX - .12, FX + .12, FZ - .12, FZ + .12, 1.6, 13);
  {
    const t = canvas(300, 200, g => [['#a51931', 0, 1], ['#f4f5f8', 1, 1], ['#2d2a4a', 2, 2], ['#f4f5f8', 4, 1], ['#a51931', 5, 1]].forEach(([c, a, n]) => { g.fillStyle = c; g.fillRect(0, a * 200 / 6, 300, n * 200 / 6 + 1); }));
    const geo = new T.PlaneGeometry(3.6, 2.4, 18, 6); geo.translate(1.8, 0, 0);
    const base = geo.attributes.position.array.slice();
    const flag = new T.Mesh(geo, new T.MeshLambertMaterial({ map: t, side: T.DoubleSide }));
    flag.position.set(FX + .08, 11.7, FZ);
    flag.onBeforeRender = () => { const p = geo.attributes.position, s = performance.now() / 260; for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 2.1 - s) * .09 * x); p.setY(i, base[i * 3 + 1] - x * x * .012); } p.needsUpdate = true; };
    root.add(flag); MapOpt.add(flag, root, { box: new T.Box3(new T.Vector3(FX, 10, FZ - 1), new T.Vector3(FX + 4, 13, FZ + 1)) });
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) flowers(FX + a * 5.2 - 1, FX + a * 5.2 + 1, FZ + b * 2.4 - .8, FZ + b * 2.4 + .8);

  // สนามบาส สนามบอล โรงอาหาร สระบัว ไฟทางเดิน
  for (const z of [-48.6, -34.5, -20.4]) plane(line, -21.6, -4.3, z - .05, z + .05, .095);
  for (const x of [-21.6, -4.3]) plane(line, x - .05, x + .05, -48.6, -20.4, .095);
  for (const [z, s] of [[-46.8, 1], [-22.2, -1]]) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; box(mat(0xe2622a), -13.26 + Math.cos(a) * .35 - .06, -13.26 + Math.cos(a) * .35 + .06, 2.9, 2.95, z + s * .45 + Math.sin(a) * .35 - .06, z + s * .45 + Math.sin(a) * .35 + .06); }
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, b = (i + 1) / 48 * Math.PI * 2, p = (an, r) => [-44.5 + Math.cos(an) * r, .125, 19 + Math.sin(an) * r]; quad(line, p(a, 7), p(b, 7), p(b, 7.15), p(a, 7.15)); }
  plane(line, -77, -12, 18.93, 19.08, .12);
  for (let x = -56.6; x < -25; x += 5) for (let z = -93.6; z < -71; z += 4) for (const s of [-.45, 1.45]) { cyl(metal, x + .5, z + s, .06, .06, 0, .42, 5); cyl(mat(0xd8452f), x + 1.2, z + s, .22, .22, .42, .48, 8); cyl(mat(0x2a6fb5), x + .5, z + s, .22, .22, .42, .48, 8); cyl(metal, x + 1.2, z + s, .06, .06, 0, .42, 5); }
  for (let i = 0; i < 38; i++) {
    const x = 23 + rnd() * 64, z = -108 + rnd() * 23, r = .35 + rnd() * .35;
    cyl(mat(i % 2 ? 0x3f8f45 : 0x57a84a), x, z, r, r, .09, .12, 9);
    if (!(i % 3)) { cyl(mat(0xf08ab4), x, z, .06, .24, .12, .32, 7); cyl(gold, x, z, .07, .04, .2, .34, 5); }
  }
  for (const [x, z] of [[11.4, -95], [9.6, -74], [8, -45], [6, -6], [5, 13], [-3.5, -80], [-5, -36], [-6.5, 4]]) lamp(x, z);
  models('coconut_palm', [[-115, -88], [-115, -72], [-115, -46], [-91, -95]], .75, false);
  models('mango_tree', [[-113.5, -66], [-89, -34], [-106, -26]], .8, true);
  models('banana_plant', [[-114, -94], [-111, -95], [-89, -92], [-88.5, -76]], .65, false);
  inSchool = false; RY = ROAD; Y = 1.4;

  // สร้าง mesh จากสามเหลี่ยมที่เก็บไว้
  let triangles = 0;
  for (const b of bins.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    g.computeVertexNormals(); g.computeBoundingSphere(); triangles += b.p.length / 9;
    const m = new T.Mesh(g, b.m); m.castShadow = m.receiveShadow = true;
    MapOpt.add(m, root);
  }

  // ---------- โมเดล GLB (instanced) ----------
  const palms = [[-56, 40], [-31, 42], [-16, 40], [14, 41], [45, 40], [59, 42], [73, 40], [97, 41], [112, 36], [-45, 44], [28, 46], [88, 44]];
  const mango = [[-46, 38], [-18, 36], [-9, 44], [22, 38], [57, 37], [95, 37], [110, 44]];
  const banana = [[-53, 39], [-41.5, 41], [-29, 39], [46.5, 40], [72, 38], [98.5, 40], [9, 43], [38, 44]];
  function models(file, spots, height, shadow) {
    // คำนวณตำแหน่งทันที: โมเดลโหลดเสร็จทีหลังซึ่งกรอบพิกัดอาจเปลี่ยนไปแล้ว
    const base = Y, at = spots.map(([u, v, turn]) => [...world(u, v), turn]);
    new T.GLTFLoader().load('assets/thai/' + file + '.glb', gltf => {
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        const s = o.material, mm = new T.MeshLambertMaterial({ color: s.color, map: s.map, side: s.side, alphaTest: s.alphaTest || (s.transparent ? .5 : 0) });
        if (mm.map) mm.map.encoding = T.LinearEncoding;
        const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
        const im = new T.InstancedMesh(g, mm, spots.length), d = new T.Object3D();
        at.forEach(([x, z, turn], i) => { d.position.set(x, base, z); d.rotation.y = turn === undefined ? i * 2.4 : turn; d.scale.setScalar(height * (turn === undefined ? 1 + (i % 3) * .08 : 1)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
        im.castShadow = shadow; root.add(im); MapOpt.instanced(im, false);
      });
    }, undefined, e => console.error('โหลดโมเดลไม่สำเร็จ: ' + file, e));
    if (file === 'coconut_palm' || file === 'mango_tree') spots.forEach(([u, v]) => solid(u - .3, u + .3, v - .3, v + .3, 0, 3));
  }
  models('coconut_palm', palms, .85, false);
  models('mango_tree', mango, .85, true);
  models('banana_plant', banana, .75, false);
  const poles = []; for (let a = -45; a <= 105; a += 30) { poles.push([a, 27.6, RY]); solid(a - .22, a + .22, 27.4, 27.8, 0, 9); }
  models('utility_pole', poles, 1, false);
  models('market_umbrella', [[12, 28, 0], [17, 28, 0], [43, 27, 0]], 1, true);

  // ---------- การชน: เพิ่มจากของเดิม ----------
  const inside = (list, u, v, y0, y1, r) => list.some(s => u + r > s[0] && u - r < s[1] && v + r > s[2] && v - r < s[3] && y0 < s[5] && y1 > s[4]);
  const blocked = MAP.blocked.bind(MAP), cam = MAP.camBlocked.bind(MAP);
  MAP.blocked = (x, z, py, fx, fz, tall) => { if (blocked(x, z, py, fx, fz, tall)) return true; if (inside(yard, x, z, py + .45, py + (tall || 1.7), .3) && !inside(yard, fx, fz, py + .45, py + (tall || 1.7), .3)) return true; const [u, v] = local(x, z); return v > 20 && inside(solids, u, v, py + .45, py + (tall || 1.7), .3); };
  MAP.camBlocked = (x, y, z) => { if (cam(x, y, z)) return true; if (inside(yard, x, z, y - .15, y + .15, .15)) return true; const [u, v] = local(x, z); return v > 20 && inside(solids, u, v, y - .15, y + .15, .15); };
  return { root, solids, yard, triangles, world: (u, v) => [u * COS + v * SIN, Z0 - u * SIN + v * COS], map: MAP };
};
