/* Mô hình 3D: phần nâng (mặt cắt tàu), phần đẩy (động cơ tuyến tính), chuyến chạy. Kích thước mặt cắt tính bằng mét rồi thu nhỏ. */
(function () {
  const P = Physics, V3 = THREE.Vector3, PI = Math.PI, clamp = P.clamp;
  const C = { N: 0xe0392b, S: 0x2f7de1, off: 0x8b7a6b, lift: 0xffb52e, weight: 0xdfe8ea, pull: 0x5fe08a, copper: 0xc9793a, iron: 0x4a5257, white: 0xf3f5f5, concrete: 0xa9b1b0, ems: 0xc2571b, eds: 0x1f5fae };
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: .05 }, o));
  const cN = new THREE.Color(C.N), cS = new THREE.Color(C.S), cO = new THREE.Color(C.off);
  const mat = { white: M(C.white, { roughness: .3 }), inner: M(0xdfe3e1), concrete: M(C.concrete, { roughness: .9 }), iron: M(C.iron, { metalness: .6, roughness: .45 }), copper: M(C.copper, { metalness: .7, roughness: .35 }), dark: M(0x20292d, { roughness: .35 }), glass: M(0x16262e, { roughness: .08, metalness: .3 }), seat: M(0x2d5f73), skin: M(0xd9a27c), rubber: M(0x17191a, { roughness: .9 }), steel: M(0xb8c0c3, { metalness: .8, roughness: .3 }), clear: M(0xcfe4ea, { transparent: true, opacity: .2, depthWrite: false, roughness: .2 }) };
  const pole = p => M(p > 0 ? C.N : C.S, { emissive: p > 0 ? C.N : C.S, emissiveIntensity: .25 });
  // Tô màu cuộn dây theo cực và độ mạnh của dòng điện (p từ -1 tới 1)
  const tint = (m, p) => { const k = Math.min(1, Math.abs(p)) ** .7; m.color.copy(cO).lerp(p > 0 ? cN : cS, k); m.emissive.copy(p > 0 ? cN : cS); m.emissiveIntensity = k * .75; };
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
  const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);

  function roundRect(w, h, r, S = THREE.Shape) {                         // tâm ở gốc
    const s = new S(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5); return s;
  }
  const extr = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2);
  function ring(w, h, t, d, r = .08) { const s = roundRect(w, h, r); s.holes.push(roundRect(w - 2 * t, h - 2 * t, Math.max(.01, r - t * .5), THREE.Path)); return extr(s, d); }
  function poly(pts, d) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return extr(s, d); }
  // Vỏ tàu trong mặt cắt: đáy bo ít, nóc bo nhiều
  function hull(w, y0, y1, r, t, d) {
    const f = (S, a, b, c, r) => { const s = new S(); s.moveTo(-a + .15, b); s.lineTo(a - .15, b); s.quadraticCurveTo(a, b, a, b + .15); s.lineTo(a, c - r); s.bezierCurveTo(a, c - r * .35, a - r * .5, c, a - r * 1.1, c); s.lineTo(-a + r * 1.1, c); s.bezierCurveTo(-a + r * .5, c, -a, c - r * .35, -a, c - r); s.lineTo(-a, b + .15); s.quadraticCurveTo(-a, b, -a + .15, b); return s; };
    const s = f(THREE.Shape, w, y0, y1, r); s.holes.push(f(THREE.Path, w - t, y0 + t, y1 - t, r)); return extr(s, d);
  }

  function arrow(color, r = .05) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .45, roughness: .5 }), a = mesh(new THREE.CylinderGeometry(r, r, 1, 14).translate(0, .5, 0), m), b = mesh(new THREE.ConeGeometry(r * 2.4, r * 5, 18).translate(0, r * 2.5, 0), m); g.add(a, b);
    g.set = L => { g.visible = L > .02; const s = Math.max(.001, L - r * 5); a.scale.y = s; b.position.y = s; }; return g;
  }
  function person(k) { const g = new THREE.Group(), m = M([0xb4531a, 0x3c6e8f, 0x6a7f3f, 0x8a4a62][k % 4]); g.add(mesh(new THREE.CapsuleGeometry(.15, .32, 4, 12), m, 0, .78, 0), mesh(new THREE.SphereGeometry(.125, 18, 14), mat.skin, 0, 1.24, 0), box(.3, .13, .42, mat.dark, 0, .52, .2), box(.28, .42, .12, mat.dark, 0, .25, .38)); return g; }
  function cabin(g, w, y, L, people) {                                  // ghế và hành khách, hàng đầu gần mặt cắt
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const x = [-1, -.52, .52, 1][c] * w, z = L / 2 - .75 - r * 1.15; g.add(box(.44, .12, .46, mat.seat, x, y + .42, z + .05), box(.44, .72, .1, mat.seat, x, y + .8, z - .24), box(.1, .4, .1, mat.iron, x, y + .2, z));
      const p = person(r * 4 + c); p.position.set(x, y, z); p.visible = false; g.add(p); people.push(p);
    }
  }

  // ---------- 1. Nâng tàu ----------
  function liftEMS() {
    const root = new THREE.Group(), L = 4.2, people = [], N = 7; root.add(mesh(poly([[-1.4, 1.5], [-1.4, 2], [1.4, 2], [1.4, 1.5], [.75, 1.5], [.55, 0], [-.55, 0], [-.75, 1.5]], L), mat.concrete));
    const train = new THREE.Group(); root.add(train); const mags = [];
    for (const s of [-1, 1]) {
      root.add(box(.42, .1, L, mat.iron, s * 1.18, 1.45, 0)); for (let i = 0; i < 28; i++) root.add(box(.42, .08, .07, mat.iron, s * 1.18, 1.36, -L / 2 + .075 + i * .15), box(.46, .045, .05, mat.copper, s * 1.18, 1.37, -L / 2 + .15 + i * .15));
      root.add(box(.03, .36, L, mat.steel, s * 1.415, 1.74, 0)); train.add(box(.05, .26, L, mat.copper, s * 1.5, 1.74, 0));
      train.add(box(.2, 1.7, L, mat.white, s * 1.65, 1.5, 0), box(.82, .14, L, mat.white, s * 1.34, .73, 0), box(.3, .1, L, mat.rubber, s * .75, 2.15, 0));
      for (let i = 0; i < N; i++) { const z = -L / 2 + .3 + i * .6, p = i % 2 ? -1 : 1, m = pole(p); mags.push(m); train.add(box(.3, .42, .3, m, s * 1.18, 1.01, z), mesh(ring(.44, .46, .07, .22, .05).rotateX(PI / 2), mat.copper, s * 1.18, .98, z)); }
    }
    train.add(mesh(hull(1.85, 2.2, 5.1, .75, .12, L), mat.white), box(3.4, .1, L, mat.inner, 0, 2.42, 0)); for (const s of [-1, 1]) train.add(box(.03, .72, L - .3, mat.glass, s * 1.85, 3.75, 0), box(.02, .1, L, M(C.ems), s * 1.853, 3.1, 0));
    cabin(train, 1, 2.47, L, people);
    const up = [-1, 1].map(s => { const a = arrow(C.lift, .07); a.position.set(s * 1.18, 1.28, L / 2 + .12); train.add(a); return a; }), down = arrow(C.weight, .07); down.rotation.z = PI; down.position.set(0, 3.6, L / 2 + .15); train.add(down);
    return {
      root, train, people, box: [4.6, 5.2],
      update(s) { train.position.y = -(s.d - P.D0) * .01; const k = clamp(s.I / 100, 0, 2); mags.forEach(m => { m.emissiveIntensity = .08 + .4 * k; }); const u = s.F() / (P.g * 50000); up.forEach(a => a.set(clamp(u, 0, 2.4) * .95)); down.set(s.P() / (P.g * 50000) * 1.45); people.forEach((p, i) => { p.visible = i < Math.round(s.pax * P.PAX); }); },
      labels: () => [['F', 'Lực hút của nam châm', new V3(1.35, 2.35, L / 2 + .2), 1, 0], ['P', 'Trọng lực', new V3(.1, 2.5, L / 2 + .2), 1, 0], ['st', 'Lõi thép của đường ray', new V3(-1.3, 1.42, L / 2), 0, -1], ['mg', 'Nam châm điện của tàu', new V3(1.2, .95, L / 2), 0, 1], ['gd', 'Nam châm dẫn hướng', new V3(-1.55, 1.78, L / 2), 0, -1], ['bt', 'Dầm bê tông', new V3(0, .5, L / 2), 0, 0]]
    };
  }

  function liftEDS() {
    const root = new THREE.Group(), L = 4.2, GL = 6.3, TAU = 1.35, PIT = .45, people = [], YC = .97; root.add(box(4.2, .3, GL, mat.concrete, 0, .15, .5));
    root.add(box(.32, 1.45, GL, mat.concrete, -1.93, 1.02, .5), box(.32, 1.45, GL, mat.clear, 1.93, 1.02, .5));
    const coils = [], loop = ring(.38, .36, .055, .05, .1).rotateY(PI / 2);
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const lo = M(C.off), hi = M(C.off), g = new THREE.Group(); g.add(mesh(loop, lo, 0, YC - .19, 0), mesh(loop, hi, 0, YC + .19, 0)); g.position.x = s * 1.73; root.add(g); coils.push({ g, lo, hi, i }); }
    const train = new THREE.Group(), wheels = new THREE.Group(); root.add(train); train.add(box(2.3, .6, L, mat.iron, 0, 1, 0), mesh(hull(1.45, 1.36, 3.85, .75, .1, L), mat.white), box(2.6, .08, L, mat.inner, 0, 1.55, 0));
    for (const s of [-1, 1]) { train.add(box(.03, .5, L - .3, mat.glass, s * 1.45, 2.85, 0), box(.02, .1, L, M(C.eds), s * 1.453, 2.35, 0), box(.2, .66, L, mat.white, s * 1.25, YC, 0)); for (let i = -1; i < 2; i++) { const m = pole(i ? -1 : 1); train.add(mesh(ring(1.05, .5, .1, .08, .2).rotateY(PI / 2), m, s * 1.39, YC, i * TAU), mesh(new THREE.BoxGeometry(.03, .26, .8), m, s * 1.37, YC, i * TAU)); } }
    for (const s of [-1, 1]) for (const z of [-1.5, 1.95]) wheels.add(mesh(new THREE.CylinderGeometry(.24, .24, .2, 26).rotateZ(PI / 2), mat.rubber, s * .7, .54, z), mesh(new THREE.CylinderGeometry(.12, .12, .22, 18).rotateZ(PI / 2), mat.steel, s * .7, .54, z)); train.add(wheels);
    cabin(train, .82, 1.58, L, people); [0, 1, 2, 5, 6, 9].forEach(i => { people[i].visible = true; });
    const up = [-1, 1].map(s => { const a = arrow(C.lift, .06); a.position.set(s * 1.25, .95, L / 2 + .15); train.add(a); return a; }), down = arrow(C.weight, .06), wh = [-1, 1].map(s => { const a = arrow(C.pull, .06); a.position.set(s * .7, .55, L / 2 + .2); train.add(a); return a; }); down.rotation.z = PI; down.position.set(0, 2.75, L / 2 + .15); train.add(down); let fold = 0;
    return {
      root, train, people, box: [4.8, 3.95],
      update(v, x, dt) {                                                 // x: quãng đường hiển thị, tính theo bước cực
        const E = P.eds, f = E.lift(v); fold += ((v > E.VT + 1 ? 1 : 0) - fold) * Math.min(1, dt * 3); train.position.y = -(E.sink(v) - E.sink(500)) * .035; wheels.position.y = fold * .3 - train.position.y * (1 - fold);
        for (const c of coils) { const z = ((c.i * PIT - x * TAU) % GL + GL) % GL - GL / 2 + .5; c.g.position.z = z; c.g.visible = Math.abs(z - .5) < GL / 2 - .02; const near = clamp((GL / 2 - Math.abs(z - .5)) * 6, 0.001, 1), under = clamp((L / 2 + .25 - Math.abs(z)) * 3, 0, 1), p = E.pole(v, z / TAU) * under; c.g.scale.set(1, near, near); c.g.position.y = YC * (1 - near); tint(c.lo, p * 1.2); tint(c.hi, -p * 1.2); }
        up.forEach(a => a.set(f * 1.25)); wh.forEach(a => a.set((1 - f) * 1.25)); down.set(1.25);
      },
      labels(v) {
        const f = P.eds.lift(v), o = [['P', 'Trọng lực', new V3(.1, 1.85, L / 2 + .2), 1, 0]]; if (f > .05) o.push(['F', 'Lực nâng từ', new V3(1.35, 1.95, L / 2 + .2), 1, 0]); if (f < .95) o.push(['w', 'Bánh xe đỡ', new V3(-.7, 1.5, L / 2 + .2), 0, -1]);
        o.push(['sc', 'Nam châm siêu dẫn', new V3(1.45, YC - .1, -1.35), 0, 1], ['c8', 'Cuộn dây hình số 8', new V3(1.73, YC + .3, 2.9), 0, 1]); return o;
      }
    };
  }

  // ---------- 2. Đẩy tàu: stato của động cơ quay được "trải thẳng" ra đường ----------
  function motor() {
    const root = new THREE.Group(), TAU = .6, NC = 15, W = 6, coils = [], mags = [], half = W / 2; root.add(box(W, .1, 1.7, mat.concrete, 0, .05, 0));
    for (let i = 0; i < NC; i++) { const m = M(C.off), g = new THREE.Group(); g.add(mesh(ring(.36, 1, .08, .1, .1).rotateX(PI / 2), m, 0, .17, 0), box(.17, .05, .8, m, 0, .14, 0)); root.add(g); coils.push({ g, m, i, ph: 'UVW'[i % 3] }); }
    const ghost = mesh(hull(.62, .62, 1.6, .35, .03, 3.3).rotateY(PI / 2), M(0xdcecf0, { transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0); root.add(ghost, box(3.2, .07, .8, mat.white, 0, .68, 0));
    for (let i = -2; i <= 2; i++) { const p = i % 2 ? -1 : 1; root.add(box(.44, .2, .8, pole(p), i * TAU, .54, 0)); const a = arrow(C.pull, .028); a.position.set(i * TAU, .56, .47); root.add(a); mags.push(a); }
    // Dải sóng: cực và độ mạnh của từ trường do đường tạo ra
    const n = 160, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), col = new Float32Array(n * 6), idx = []; for (let i = 0; i < n - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const wave = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .9 })); wave.frustumCulled = false; root.add(wave, box(W, .012, .012, mat.white, 0, .55, -.84));
    return {
      root, box: [6.1, 1.7], mags, coils,
      update(s) {
        for (const c of coils) { const x = ((c.i * W / NC - s.x) % W + W) % W - half, k = clamp((half - Math.abs(x)) * 5, .001, 1), on = s.word() === 'stop' ? 0 : 1; c.x = x; c.p = P.coilPole(x / TAU, s.delta) * on; c.g.position.x = x; c.g.scale.set(k, 1, k); tint(c.m, c.p); }
        const F = Math.sin(s.delta) * (s.word() === 'stop' ? 0 : 1); mags.forEach(a => { a.rotation.z = F >= 0 ? -PI / 2 : PI / 2; a.set(Math.abs(F) * .52); });
        for (let i = 0; i < n; i++) { const x = -half + W * i / (n - 1), p = P.coilPole(x / TAU, s.delta) * (s.word() === 'stop' ? 0 : 1), c = p > 0 ? cN : cS; pos.set([x, .55, -.84, x, .55 + p * .32, -.84], i * 6); col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6); } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
      },
      labels(s) {
        const F = Math.sin(s.delta), o = [['b', 'Từ trường chạy của đường', new V3(-1.9, .95, -.84), 0, 0], ['m', 'Nam châm trên tàu', new V3(1.2, .66, .4), 0, 1]];
        if (s.word() !== 'stop') { const a = F >= 0 ? 1 : -1; o.unshift(['h', F >= 0 ? 'Phía trước: hút' : 'Phía trước: đẩy', new V3(.75, -.3, .85), 0, 0], ['d', F >= 0 ? 'Phía sau: đẩy' : 'Phía sau: hút', new V3(-.9, -.3, .85), 0, 0]); }
        for (const c of coils) if (Math.abs(c.x) < half - .25) o.push(['u' + c.i, c.ph, new V3(c.x, .1, .86), 0, 0, 'ph']); return o;
      }
    };
  }

  // ---------- 3. Chạy thử ----------
  // Vỏ tàu dựng theo trạm dọc trục x, tô màu từng mặt nên mép cửa sổ sắc nét
  function shell(o) {
    const n = 72, prof = [], S = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI - PI / 2, c = Math.cos(a), s = Math.sin(a), e = s > 0 ? .62 : .32; prof.push([Math.sign(c) * Math.abs(c) ** .42, (Math.sign(s) * Math.abs(s) ** e + 1) / 2]); }
    const half = o.L / 2, st = []; for (let k = 0; k <= 26; k++) { const t = 1 - k / 26; st.push([-half + (1 - t) * o.nose, t]); } const m = 60; for (let k = 1; k < m; k++) st.push([-half + o.nose + (o.L - 2 * o.nose) * k / m, 0]); for (let k = 0; k <= 26; k++) st.push([half - o.nose + k / 26 * o.nose, k / 26]);
    const pt = [], sh = t => o.long ? 1 - .86 * t ** 1.35 : Math.sqrt(1 - .985 * t ** 2.4), wd = t => o.long ? 1 - .45 * t ** 2.2 : 1 - .5 * t ** 3;
    for (const [x, t] of st) for (const [z, y] of prof) pt.push(x, o.y + y * o.h * Math.max(.09, sh(t)), z * o.w / 2 * wd(t));
    const id = [], c = [], white = new THREE.Color(C.white), glass = new THREE.Color(0x14232b), line = new THREE.Color(C[o.type]), gap = new THREE.Color(0x6d777b);
    for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + (j + 1) % n, d = a + n, e = b + n; id.push(a, d, b, b, d, e); const x = (st[i][0] + st[i + 1][0]) / 2, t = st[i][1], y = (prof[j][1] + prof[(j + 1) % n][1]) / 2, car = Math.abs(((x + half) / o.L * 3 + 100) % 1), mid = i >= 26 && i < 26 + m; let q = white;
      if (y < .3 && y > .2) q = line; if (mid && y > .5 && y < .72 && (i % 3)) q = glass; if (t > .3 && t < .58 && y > .62) q = glass; if (mid && (i === 26 + 19 || i === 26 + 40)) q = gap; for (let k = 0; k < 6; k++) c.push(q.r, q.g, q.b);
    }
    for (const [i, f] of [[0, 1], [st.length - 1, -1]]) for (let j = 1; j < n - 1; j++) { const a = i * n; id.push(a, ...(f > 0 ? [a + j, a + j + 1] : [a + j + 1, a + j])); for (let k = 0; k < 3; k++) c.push(white.r, white.g, white.b); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pt, 3)); g.setIndex(id); g.computeVertexNormals(); g = g.toNonIndexed(); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return new THREE.Mesh(g, M(0xffffff, { vertexColors: true, roughness: .28, side: THREE.DoubleSide }));
  }
  function ride(type) {
    const root = new THREE.Group(), W = 6, half = W / 2, items = [], EMS = type === 'ems', D = P.TYPES[type].D, K = 3 / (P.TYPES[type].vmax / 3.6 * P.FAST);          // K: đơn vị cảnh trên mỗi mét
    root.add(mesh(extr(roundRect(W + .1, 2.1, .12), .08).rotateX(PI / 2), M(0x5d7f56, { roughness: 1 }), 0, .04, 0)); const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
    const add = (o, x) => { items.push({ o, x }); root.add(o); }, leaf = [M(0x2f6b3c, { roughness: 1 }), M(0x44803f, { roughness: 1 }), M(0x6b8f3a, { roughness: 1 })];
    for (let i = 0; i < 22; i++) { const g = new THREE.Group(), h = .16 + rnd() * .16, far = i % 3 !== 0; g.add(mesh(new THREE.CylinderGeometry(.012, .016, .1, 7), mat.rubber, 0, .05, 0), i % 2 ? mesh(new THREE.ConeGeometry(.08, h, 9), leaf[i % 3], 0, .08 + h / 2, 0) : mesh(new THREE.IcosahedronGeometry(.09, 1), leaf[i % 3], 0, .17, 0)); g.position.z = far ? -.5 - rnd() * .45 : .68 + rnd() * .28; add(g, i * W / 22 + rnd() * .15); }
    const y0 = EMS ? .5 : .19;
    if (EMS) { root.add(box(W, .09, .34, mat.concrete, 0, .455, 0), box(W, .1, .2, mat.concrete, 0, .37, 0)); for (let i = 0; i < 6; i++) add(mesh(poly([[-.09, .34], [.09, .34], [.06, .08], [-.06, .08]], .1).rotateY(PI / 2), mat.concrete), i); for (let i = 0; i < 24; i++) add(box(.012, .092, .345, mat.dark, 0, .455, 0), i * .25); }
    else { root.add(box(W, .1, .86, mat.concrete, 0, .13, 0), box(W, .2, .05, mat.concrete, 0, .27, -.33), box(W, .2, .05, mat.clear, 0, .27, .33)); for (let i = 0; i < 40; i++) add(mesh(ring(.11, .14, .02, .012, .03), mat.copper, 0, .27, -.298), i * .15); for (let i = 0; i < 12; i++) add(box(.03, .202, .052, mat.dark, 0, .27, -.33), i * .5); }
    const train = new THREE.Group(); train.add(shell(EMS ? { type, L: 3.6, nose: .55, h: .46, w: .48, y: y0 + .02 } : { type, L: 4.2, nose: 1.15, h: .46, w: .44, y: y0 + .07, long: true })); if (EMS) for (const s of [-1, 1]) train.add(box(2.6, .16, .03, mat.white, 0, y0 - .02, s * .205), box(2.6, .025, .08, mat.white, 0, y0 - .11, s * .18)); else train.add(box(2.1, .09, .46, mat.dark, 0, y0 + .08, 0)); root.add(train);
    const station = () => { const g = new THREE.Group(), h = EMS ? .46 : .28; g.add(box(2.6, h, .34, mat.inner, 0, h / 2 + .06, -.66), box(2.6, .03, .5, M(C[type]), 0, h + .62, -.62)); for (const x of [-1.1, 0, 1.1]) g.add(box(.04, .6, .04, mat.steel, x, h + .33, -.74)); for (let i = 0; i < 6; i++) { const p = person(i); p.scale.setScalar(.13); p.position.set(-1 + i * .4, h + .06, -.6 - (i % 2) * .08); g.add(p); } root.add(g); return g; }, A = station(), B = station();
    return {
      root, train, box: [6.1, 1.3],
      update(s, now) {
        const x0 = s.x * K; for (const it of items) { const x = ((it.x - x0) % W + W) % W - half; it.o.position.x = x; it.o.scale.setScalar(clamp((half - Math.abs(x)) * 6, .001, 1)); if (it.o.geometry) it.o.scale.y = it.o.scale.z = it.o.scale.x > .02 ? 1 : .001; }
        for (const [g, p] of [[A, -x0], [B, (D - s.x) * K]]) { g.position.x = p; const k = clamp((half - Math.abs(p)) * 1.5, 0, 1); g.visible = k > .01; g.scale.setScalar(Math.max(k, .01)); }
        const fly = EMS || s.v * 3.6 > P.eds.VT; train.position.y += ((fly ? .018 : 0) + (fly ? Math.sin(now / 700) * .0015 : 0) - train.position.y) * .06;
      },
      labels: () => []
    };
  }
  const fit = (o, k) => { const g = new THREE.Group(); o.root.scale.setScalar(k); g.add(o.root); return Object.assign(o, { g: o.root, root: g, box: o.box.map(v => v * k) }); };
  window.Models = { C, build: () => ({ lev: { ems: fit(liftEMS(), .5), eds: fit(liftEDS(), .5) }, mot: fit(motor(), .5), run: { ems: fit(ride('ems'), .5), eds: fit(ride('eds'), .5) } }) };
})();
