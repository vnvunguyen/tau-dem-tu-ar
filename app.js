(function () {
  const $ = id => document.getElementById(id), all = s => [...document.querySelectorAll(s)], V3 = THREE.Vector3, P = Physics, body = document.body.classList;
  const nf = (x, d = 0) => (Math.abs(x) < .5 * 10 ** -d ? 0 : x).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }), clamp = P.clamp;
  const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, press = (b, on) => b.setAttribute('aria-pressed', !!on);
  const S = { m: 'lev', type: 'ems', mode: '3d', names: true, run: true };

  // ---------- Cảnh ----------
  const view = $('view'), gl = $('gl'), renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0); renderer.xr.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .02, 100);
  {
    const env = new THREE.Scene(), b = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); env.add(m); };
    b(0, 0, 0, 30, 30, 30, 0x9fb0b5, .55); b(0, 13, 0, 14, .5, 10, 0xffffff, 6); b(-13, 3, 6, .5, 10, 8, 0xeaf6ff, 3); b(12, 2, 9, .5, 8, 5, 0xfff0dc, 3); b(0, -13, 0, 26, .5, 26, 0x55605f, .5);
    const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(env, .03).texture; g.dispose();
  }
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 6, 5); scene.add(sun);
  const root = new THREE.Group(), models = Models.build(), every = [models.lev.ems, models.lev.eds, models.mot, models.run.ems, models.run.eds]; root.add(...every.map(o => o.root)); scene.add(root);
  const VIEW = { 'lev-ems': { yaw: .42, pitch: .1 }, 'lev-eds': { yaw: .62, pitch: .3 }, mot: { yaw: .3, pitch: .42 }, run: { yaw: .5, pitch: .3 } }, cam = { yaw: 0, pitch: 0, zoom: 1 }, place = { base: 0, yaw: 0, size: 1 }, UP = new V3(0, 1, 0);
  const model = () => S.m === 'mot' ? models.mot : models[S.m][S.type]; let xr = null, xrPlaced = false;

  // ---------- Trạng thái vật lí ----------
  const lift = P.ems(), eds = { v: 0, target: 0, x: 0 }, mot = P.motor(), trips = { ems: P.trip('ems'), eds: P.trip('eds') }, trip = () => trips[S.type], T = () => P.TYPES[S.type];
  const gaps = []; let gapT = 0;
  function step(dt) {
    if (S.m === 'lev' && S.type === 'ems') { lift.step(dt / P.SLOW); gapT += dt; if (gapT > .05) { gapT = 0; gaps.push(lift.d); if (gaps.length > 200) gaps.shift(); } }
    else if (S.m === 'lev') { eds.v += clamp(eds.target - eds.v, -140 * dt, 140 * dt); eds.x += eds.v / 500 * 1.1 * dt; }
    else if (S.m === 'mot') { if (S.run) mot.step(dt, T().vmax); }
    else if (S.run) { const t = trip(), was = t.state; t.step(dt * P.FAST); if (t.state !== was) sync(); }
  }

  // ---------- Lời giải thích và số liệu ----------
  const rows = r => { const e = all('#panel section:not([hidden]) .nums')[0]; if (e) e.replaceChildren(...r.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b })))); };
  const seen = {}, put = (id, html) => { if (seen[id] !== html) $(id).innerHTML = seen[id] = html; }, live = r => put('live', r.map(([a, b]) => `<span>${a} <b>${b}</b></span>`).join('')), clock = t => `${Math.floor(t / 60)} phút ${String(Math.floor(t % 60)).padStart(2, '0')} giây`;
  function info() {
    if (S.m === 'lev' && S.type === 'ems') {
      const st = lift.state(), F = lift.F() / 1000, W = lift.P() / 1000;
      live([['Khe hở', nf(lift.d, 1) + ' mm'], ['Lực hút', nf(F) + ' kN'], ['Trọng lực', nf(W) + ' kN']]);
      put('cap', st === 'stuck' ? 'Lực hút thắng trọng lực: nam châm dính vào ray. Tàu không chạy được.' : st === 'down' ? (lift.auto ? 'Máy điều khiển tăng dòng điện để nhấc tàu lên.' : 'Lực hút không đủ: tàu rơi xuống dầm bê tông.') : st === 'ok' ? 'Lực hút bằng trọng lực. Máy điều khiển giữ khe hở 10 mm.' : lift.auto ? 'Máy điều khiển đang đưa khe hở về 10 mm.' : 'Không có máy điều khiển: lệch một chút là lệch tiếp.');
      $('cur').value = lift.I; $('curV').textContent = nf(lift.I) + '%';
      rows([['Khe hở d', nf(lift.d, 1) + ' mm'], ['Dòng điện I', nf(lift.I) + '%'], ['Dòng vừa đủ để cân bằng', nf(lift.need()) + '%'], ['Khối lượng một toa', nf(lift.mass() / 1000, 1) + ' tấn']]); plotGap();
    } else if (S.m === 'lev') {
      const v = eds.v, f = P.eds.lift(v); live([['Tốc độ', nf(v) + ' km/h'], ['Lực từ đỡ', nf(f * 100) + '%'], ['Bánh xe đỡ', nf((1 - f) * 100) + '%']]);
      put('cap', v < 1 ? 'Tàu đứng yên: không có dòng điện cảm ứng, bánh xe đỡ toàn bộ tàu. Kéo thanh tốc độ.' : f < 1 ? 'Cuộn dây trên thành đường có dòng điện cảm ứng. Lực nâng tăng dần, bánh xe vẫn đỡ phần còn lại.' : 'Lực nâng bằng trọng lực. Bánh xe thu lên, tàu lơ lửng trên đường.');
      rows([['Lực nâng / trọng lượng', nf(f * 100) + '%'], ['Lực cản từ / trọng lượng', nf(P.eds.drag(v) * 100) + '%'], ['Bụng tàu cách mặt đường', nf(P.eds.clear(v), 1) + ' cm'], ['Dòng cảm ứng (so với lớn nhất)', nf(P.eds.amp(v) / AMAX * 100) + '%']]); plotLift();
    } else if (S.m === 'mot') {
      const w = mot.word(), f = P.freq(S.type, mot.v); live([['Tần số', nf(f, S.type === 'ems' ? 0 : 1) + ' Hz'], ['Tốc độ', nf(mot.v) + ' km/h']]);
      put('cap', { stop: 'Chưa có dòng điện trong đường, tàu đứng yên. Kéo thanh tần số.', up: 'Từ trường chạy trước tàu: cực khác tên phía trước hút, cực cùng tên phía sau đẩy.', keep: 'Tàu chạy cùng tốc độ với từ trường. Lực đẩy nhỏ, chỉ để thắng lực cản.', down: 'Từ trường chạy chậm hơn tàu: phía trước đẩy, phía sau hút, tàu bị phanh lại.' }[w]);
      rows([['Bước cực τ', nf(T().tau, S.type === 'ems' ? 3 : 2) + ' m'], ['Tần số f', nf(f, 1) + ' Hz'], ['v = 2τf', `${nf(mot.v / 3.6, 1)} m/s = ${nf(mot.v)} km/h`]]); plotPh();
    } else {
      const t = trip(), v = t.v * 3.6; live([['Tốc độ', nf(v) + ' km/h'], ['Đã đi', `${nf(t.x / 1000, 1)}/${nf(t.T.D / 1000, 1)} km`], ['Thời gian', clock(t.t)]]);
      const wheel = S.type === 'eds' && v < P.eds.VT; put('cap', t.state === 'idle' ? 'Bấm Khởi hành để tàu rời ga.' : t.state === 'done' ? `Tới ga sau ${clock(t.t)}, tốc độ trung bình ${nf(t.T.D / t.t * 3.6)} km/h.` : t.state === 'halt' ? 'Tàu đã dừng giữa đường.' : (t.phase === 'up' ? 'Tăng tốc. ' : t.phase === 'keep' ? 'Giữ tốc độ. ' : 'Phanh bằng từ trường. ') + (S.type === 'ems' ? 'Tàu nổi cách ray 10 mm.' : wheel ? 'Tàu còn chạy trên bánh xe.' : 'Tàu lơ lửng, cách mặt đường khoảng 10 cm.'));
      rows([['Quãng đường', nf(t.x / 1000, 1) + ' km'], ['Tần số dòng điện', nf(P.freq(S.type, v), 1) + ' Hz'], ['Gia tốc khi tăng tốc', nf(t.T.a, 2) + ' m/s²']]); plotRun();
    }
  }
  const AMAX = Math.max(...Array.from({ length: 501 }, (_, v) => P.eds.amp(v)));

  // ---------- Đồ thị ----------
  const INK = '#14262b', MUTE = '#4d6167', LINE = '#ccd8da', COP = '#b4531a', ENA = '#0f5c6b';
  function chart(id, xm, ym, xt, yt, xl, yl, draw) {
    const c = $(id), W = c.clientWidth, H = c.clientHeight; if (!W) return; const r = Math.min(devicePixelRatio, 2), cw = Math.round(W * r), ch = Math.round(H * r); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const x = c.getContext('2d'), L = 36, B = H - 36, Y = 26, R = W - 14, X = v => L + (R - L) * v / xm, Q = v => B - (B - Y) * v / ym; x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); x.font = '13px "Be Vietnam Pro","Segoe UI",sans-serif'; x.lineWidth = 1; x.strokeStyle = LINE; x.fillStyle = MUTE;
    x.textAlign = 'right'; for (const v of yt) { x.beginPath(); x.moveTo(L, Q(v)); x.lineTo(R, Q(v)); x.stroke(); x.fillText(nf(v), L - 6, Q(v) + 4); } x.textAlign = 'center'; for (const v of xt) x.fillText(nf(v), X(v), B + 16); x.fillText(xl, (L + R) / 2, H - 4); x.textAlign = 'left'; x.fillText(yl, 0, 12);
    const line = (pts, col, w = 2.2) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b]) => x.lineTo(X(a), Q(b))); x.stroke(); }, text = (s, a, b, col, al = 'left') => { x.fillStyle = col; x.textAlign = al; x.fillText(s, a, b); }, dot = (a, b, col) => { x.fillStyle = col; x.beginPath(); x.arc(X(a), Q(b), 5, 0, 7); x.fill(); };
    draw({ x, X, Q, line, text, dot, R, B, Y, L });
  }
  const plotGap = () => chart('pGap', 199, 20, [], [0, 10, 20], '10 giây gần nhất (0,5 giây thật)', 'Khe hở (mm)', g => { g.line(gaps.map((v, i) => [i, v]), COP); g.text('dính vào ray', g.R, g.Q(0) - 5, MUTE, 'right'); g.text('rơi xuống dầm', g.R, g.Q(20) - 6, MUTE, 'right'); });
  const curve = f => Array.from({ length: 101 }, (_, i) => [i * 5, f(i * 5) * 100]);
  const plotLift = () => chart('pLift', 500, 100, [0, 150, 300, 500], [0, 50, 100], 'Tốc độ (km/h)', '% trọng lượng', g => { g.line(curve(P.eds.lift), ENA); g.line(curve(P.eds.drag), COP); g.text('Lực nâng từ', g.R, g.Q(100) + 17, ENA, 'right'); g.text('Lực cản từ', g.R, g.Q(20) - 14, COP, 'right'); g.x.strokeStyle = MUTE; g.x.setLineDash([4, 4]); g.x.beginPath(); g.x.moveTo(g.X(eds.v), g.Y); g.x.lineTo(g.X(eds.v), g.B); g.x.stroke(); g.x.setLineDash([]); g.dot(eds.v, P.eds.lift(eds.v) * 100, ENA); g.dot(eds.v, P.eds.drag(eds.v) * 100, COP); });
  const plotPh = () => chart('pPh', 2, 2, [], [], 'Hai chu kì gần nhất', 'Dòng điện ba pha', g => { if (mot.word() === 'stop') return; ['U', 'V', 'W'].forEach((n, k) => { const w = mot.x / 1.2, f = t => 1 - .9 * Math.cos(2 * Math.PI * (k / 3 - w - t + 2) - mot.delta), col = [COP, ENA, '#6b4fa0'][k]; g.line(Array.from({ length: 101 }, (_, i) => [i / 50, f(i / 50)]), col); g.dot(2, f(2), col); g.text('Pha ' + n, g.R - 150 + k * 55, 12, col); }); });
  const plotRun = () => { const t = trip(), pts = [...t.log, [t.t, t.v * 3.6]], xm = Math.max(480, t.t) / 60, st = xm > 40 ? 20 : xm > 18 ? 10 : xm > 9 ? 4 : 2; chart('pRun', xm, 550, Array.from({ length: Math.floor(xm / st) + 1 }, (_, i) => i * st), [0, 250, 500], 'Thời gian (phút)', 'Tốc độ (km/h)', g => { const q = pts.map(([a, b]) => [a / 60, b]); g.x.fillStyle = '#b4531a2e'; g.x.beginPath(); g.x.moveTo(g.X(0), g.B); q.forEach(([a, b]) => g.x.lineTo(g.X(a), g.Q(b))); g.x.lineTo(g.X(t.t / 60), g.B); g.x.fill(); g.line(q, COP); g.dot(t.t / 60, t.v * 3.6, COP); }); };

  // ---------- Nút bấm ----------
  function sync() {
    const k = `${S.m}-${S.type}`; all('[data-show]').forEach(e => { e.hidden = !e.dataset.show.split(' ').some(s => s === S.m || s === k); }); all('nav button').forEach(b => press(b, b.dataset.m === S.m)); all('#types button').forEach(b => press(b, b.dataset.t === S.type)); every.forEach(o => { o.root.visible = o === model(); });
    press($('auto'), lift.auto); $('paxV').textContent = nf($('pax').value * 8); $('spdV').textContent = nf(eds.target) + ' km/h'; $('frqV').textContent = nf(P.freq(S.type, mot.target)) + ' Hz';
    const t = trip(); $('lim').max = t.T.vmax; $('lim').value = t.cap; $('limV').textContent = nf(t.cap) + ' km/h'; $('go').textContent = t.state === 'run' && !t.brake ? 'Phanh dừng' : t.state === 'done' ? 'Chạy lại' : t.state === 'idle' ? 'Khởi hành' : 'Chạy tiếp';
    $('play').textContent = S.run ? 'Tạm dừng' : 'Tiếp tục'; $('play').disabled = S.m === 'run' && t.state !== 'run';
    $('rT').textContent = t.T.route + `, ${nf(t.T.D / 1000, 1)} km`; $('rD').textContent = S.type === 'ems' ? 'Tàu Transrapid nối sân bay Phố Đông với thành phố từ năm 2004. Khi chạy tới 431 km/h, chuyến đi hết khoảng 7 phút 20 giây. Từ năm 2021 tàu chỉ chạy tối đa 300 km/h.' : 'Đường thử của tàu siêu dẫn L0, sẽ là một đoạn của tuyến Tokyo – Nagoya đang xây dựng với tốc độ thiết kế 505 km/h. Năm 2015, tàu đạt 603 km/h tại đây.';
    info();
  }
  function show(m, type = S.type) {
    const v = mot.target / T().vmax; S.m = m; S.type = type; S.run = true; mot.target = v * T().vmax; mot.v = Math.min(mot.v, T().vmax); $('panel').scrollTop = 0; home(); sync();
    try { history.replaceState(null, '', `#${m}-${type}`); } catch (e) { /* mở trực tiếp từ tệp */ }
  }
  function home() { Object.assign(cam, VIEW[S.m] || VIEW[`${S.m}-${S.type}`], { zoom: 1 }); place.yaw = 0; place.size = 1; }
  all('nav button').forEach(b => { b.onclick = () => show(b.dataset.m); }); all('#types button').forEach(b => { b.onclick = () => show(S.m, b.dataset.t); });
  $('auto').onclick = () => { lift.auto = !lift.auto; lift.sum = 0; sync(); }; $('cur').oninput = e => { lift.auto = false; lift.set = +e.target.value; sync(); };
  $('pax').oninput = e => { lift.pax = e.target.value / P.PAX; sync(); }; $('spd').oninput = e => { eds.target = +e.target.value; sync(); }; $('frq').oninput = e => { mot.target = e.target.value * T().vmax; sync(); }; $('lim').oninput = e => { trip().cap = +e.target.value; sync(); };
  $('go').onclick = () => { const t = trip(); S.run = true; if (t.state === 'run' && !t.brake) t.brake = true; else t.start(); sync(); };
  $('play').onclick = () => { S.run = !S.run; sync(); }; $('names').onclick = () => { S.names = !S.names; press($('names'), S.names); };
  $('home').onclick = () => { home(); if (S.mode === 'xr') { xrPlaced = false; root.visible = false; } };
  $('panelBtn').onclick = () => { const o = body.toggle('open'); $('panelBtn').setAttribute('aria-expanded', o); info(); };
  let hintT; function hint(t, ms) { clearTimeout(hintT); if ($('hint').textContent !== t) $('hint').textContent = t; $('hint').hidden = !t; if (ms) hintT = setTimeout(() => hint(''), ms); }

  // ---------- Chạm, kéo, chụm ----------
  const pts = new Map(); let moved = 0, pinch = 0; const anchored = () => S.mode === 'xr' || S.mode === 'card' && performance.now() - ARKit.cam.seen < 1200;
  const turn = (dx, dy) => { if (anchored()) place.yaw += dx; else { cam.yaw -= dx; cam.pitch = clamp(cam.pitch + dy, -.5, 1.5); } }, zoomBy = k => { if (anchored()) place.size = clamp(place.size * k, .3, 3); else cam.zoom = clamp(cam.zoom / k, .25, 2.2); };
  view.addEventListener('pointerdown', e => { if (e.target !== gl && e.target !== view) return; try { e.target.setPointerCapture(e.pointerId); } catch (_) { /* con trỏ đã nhả */ } if (!pts.size) moved = 0; else moved = 99; pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
  view.addEventListener('pointermove', e => {
    const a = pts.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) turn(dx * .008, dy * .006); else { const [p, q] = [...pts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) zoomBy(d / pinch); pinch = d; }
  });
  for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, e => { if (!pts.delete(e.pointerId)) return; pinch = 0; if (t === 'pointerup' && !pts.size && moved < 9 && S.mode === 'xr' && !xrPlaced) putDown(); });
  view.addEventListener('wheel', e => { if (e.target !== gl) return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * .0012)); }, { passive: false });
  addEventListener('keydown', e => { const k = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (k && !e.target.matches('input')) turn(...k); });

  // ---------- AR ----------
  function setMode(m) {
    S.mode = m; body.toggle('ar', m !== '3d'); body.toggle('cam', m === 'card'); body.toggle('xr', m === 'xr'); body.remove('open'); $('panelBtn').setAttribute('aria-expanded', false); $('arBtn').textContent = m === '3d' ? 'Xem AR' : 'Thoát AR'; $('panelBtn').hidden = m === '3d'; place.yaw = 0; place.size = 1; cam.zoom = 1;
    if (m === '3d') { ARKit.stopCam(); root.visible = true; hint(''); } resize();
  }
  function fail(t) { $('arErr').textContent = t; if (!$('arDlg').open) $('arDlg').showModal(); }
  $('arBtn').onclick = () => { if (S.mode === 'xr') return xr && xr.end(); if (S.mode === 'card') return setMode('3d'); $('arErr').textContent = ''; $('arDlg').showModal(); }; $('arClose').onclick = () => $('arDlg').close();
  $('goCam').onclick = async () => {
    $('goCam').disabled = true; try { await ARKit.startCam($('cam')); $('arDlg').close(); setMode('card'); hint('Hướng camera vào thẻ AR. Chưa có thẻ thì kéo để xoay mô hình.', 5000); } catch (e) { ARKit.stopCam(); fail(e.message); } $('goCam').disabled = false;
  };
  $('goXR').onclick = async () => {
    $('goXR').disabled = true; $('arDlg').close(); xrPlaced = false;
    try { xr = await ARKit.startXR(renderer, scene, () => { xr = null; setMode('3d'); }); setMode('xr'); root.visible = false; xr.ses.addEventListener('select', () => { if (xr && !xr.overlay && !xrPlaced) putDown(); }); }
    catch (e) { xr = null; setMode('3d'); fail('Không mở được AR đặt bàn trên thiết bị này. Hãy dùng camera và thẻ AR.'); } $('goXR').disabled = false;
  };
  function putDown() {
    const p = xr && xr.spot(); if (!p) return; const c = new V3().setFromMatrixPosition(viewCam().matrixWorld); root.position.copy(p); place.base = Math.atan2(c.x - p.x, c.z - p.z); place.yaw = 0; xrPlaced = true; root.visible = true; hint('Kéo để xoay, chụm để đổi cỡ.', 5000);
  }
  ARKit.xrOK().then(ok => { $('xrOpt').hidden = !ok; if (ok) $('goCam').classList.remove('main'); });
  function viewCam() { if (S.mode !== 'xr' || !renderer.xr.isPresenting) return camera; const c = renderer.xr.getCamera(); return c.cameras && c.cameras[0] || c; }
  // ---------- Khung hình ----------
  function resize() { if (renderer.xr.isPresenting) return; const w = view.clientWidth, h = view.clientHeight; if (w && h) { renderer.setSize(w, h, false); camera.aspect = w / h; } }
  new ResizeObserver(resize).observe(view); const aim = new V3();
  function freeCam(fov) {
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
    const h = view.clientHeight || 1, a = camera.aspect, k = Math.tan(fov * Math.PI / 360), [bw, bh] = model().box, top = ($('top').offsetHeight + 20) / h, bot = (h - $('bar').offsetTop + 8) / h, use = Math.max(.2, 1 - top - bot), dep = S.m !== 'lev' ? .16 : S.type === 'eds' ? .8 : a < 1 ? .28 : .45;
    const d = Math.max(bh / 2 / (k * use), bw * (S.m === 'mot' ? .95 : 1) / 2 / (k * a)) * 1.06 * cam.zoom + bw * dep, cp = Math.cos(cam.pitch); aim.set(0, bh / 2, 0);
    camera.fov = fov; camera.position.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp).multiplyScalar(d).add(aim); camera.lookAt(aim); camera.setViewOffset(1000 * a, 1000, 0, 500 * (bot - top), 1000 * a, 1000); camera.updateProjectionMatrix();
  }
  // Nhãn: đặt theo thứ tự ưu tiên, nhãn đè lên nhãn khác thì dời xuống dưới
  const lab = new Map(), v = new V3(), vp = new THREE.Matrix4();
  function labels() {
    const L = S.names && root.visible ? model().labels(S.m === 'mot' ? mot : eds.v) : [], W = view.clientWidth, h = view.clientHeight, c = viewCam(), used = new Set(), boxes = []; vp.copy(c.matrixWorld).invert().premultiply(c.projectionMatrix);
    const tight = W < 600, y0 = $('top').offsetHeight + 14, y1 = $('bar').offsetTop - 4; for (const [id, html, p, ax, dy, cls] of L) {
      if (tight && /^(gd|bt)$/.test(id)) continue; v.copy(p).applyMatrix4(model().g.matrixWorld).applyMatrix4(vp); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
      let e = lab.get(id); if (!e) { e = el('div', { className: cls || '' }); $('labels').append(e); lab.set(id, e); } if (e.src !== html) { e.innerHTML = e.src = html; e.w = e.offsetWidth; e.h = e.offsetHeight; }
      let x = (v.x + 1) / 2 * W + (ax ? 8 : dy ? dy * (e.w / 2 + 8) : 0) - (ax ? 0 : e.w / 2), y = (1 - v.y) / 2 * h - e.h / 2; x = clamp(x, 4, W - e.w - 4); if (!cls) y = clamp(y, y0, Math.max(y0, y1 - e.h));
      if (!cls) for (let n = 0; n < 6; n++) { const o = boxes.find(b => x < b[0] + b[2] + 4 && x + e.w + 4 > b[0] && y < b[1] + b[3] + 3 && y + e.h + 3 > b[1]); if (!o) break; y = o[1] + o[3] + 4; } else if (boxes.some(b => x < b[0] + b[2] && x + e.w > b[0] && y < b[1] + b[3] && y + e.h > b[1])) continue;
      boxes.push([x, y, e.w, e.h]); used.add(id); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    for (const [id, e] of lab) if (!used.has(id)) { e.remove(); lab.delete(id); }
  }
  let last = 0, infoT = 0; const card = { pos: new V3(), quat: new THREE.Quaternion(), ok: false }, qy = new THREE.Quaternion();
  function tick(now, frame) {
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000) || 0); last = now; step(dt);
    if (S.m === 'mot') models.mot.update(mot); else if (S.m === 'run') models.run[S.type].update(trip(), now); else if (S.type === 'ems') models.lev.ems.update(lift); else models.lev.eds.update(eds.v, eds.x, dt);
    if (now - infoT > 100) { infoT = now; info(); }
    if (S.mode === 'xr') {
      if (xr && frame) { const f = xr.frame(frame, xrPlaced); if (!xrPlaced) hint(f ? 'Chạm vào mặt bàn để đặt mô hình.' : 'Đưa điện thoại quét chậm quanh mặt bàn.'); } root.quaternion.setFromAxisAngle(UP, place.base + place.yaw); root.scale.setScalar(.22 * place.size);
    } else if (S.mode === 'card') {
      const q = ARKit.track(now), f = ARKit.fovY(view.clientWidth, view.clientHeight);
      if (q) { if (!card.ok) { card.pos.copy(q.pos); card.quat.copy(q.quat); card.ok = true; } else { const k = clamp(card.pos.distanceTo(q.pos) * 4 + .25, .25, 1); card.pos.lerp(q.pos, k); card.quat.slerp(q.quat, k); } }
      if (now - ARKit.cam.seen < 1200) { camera.clearViewOffset(); camera.fov = f; camera.position.set(0, 0, 0); camera.quaternion.identity(); camera.updateProjectionMatrix(); root.position.copy(card.pos); root.quaternion.copy(card.quat).multiply(qy.setFromAxisAngle(UP, place.yaw)); root.scale.setScalar((S.m === 'lev' ? .55 : .8) * place.size); }
      else { card.ok = false; freeCam(f); }
    } else freeCam(34);
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(); renderer.render(scene, camera); labels();
  }
  const h0 = location.hash.match(/^#(lev|mot|run)-(ems|eds)$/); $('pax').value = 0; $('spd').value = 0; $('frq').value = .4; mot.target = .4 * T().vmax; show(...(h0 ? h0.slice(1) : ['lev', 'ems'])); resize(); renderer.setAnimationLoop(tick);
  window.APP = { S, lift, eds, mot, trips, cam, place, models, root, camera, renderer, show, setMode, tick, step };
})();
