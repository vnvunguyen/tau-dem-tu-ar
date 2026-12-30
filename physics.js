/* Vật lí tàu đệm từ: nâng bằng lực hút (ems), nâng bằng cảm ứng (eds), động cơ tuyến tính, chuyến chạy. Dùng được cả trong Node để kiểm tra. */
(function (G) {
  const g = 9.8, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), KMH = 3.6;
  const TYPES = {
    ems: { vmax: 431, tau: .258, D: 30000, a: .62, route: 'Tuyến Thượng Hải' },
    eds: { vmax: 500, tau: 1.35, D: 42800, a: .8, route: 'Đường thử Yamanashi' }
  };

  // ---------- Nâng bằng lực hút: F = C(I/d)², không ổn định nếu không điều khiển ----------
  // d: khe hở (mm); I: % so với dòng cần để giữ tàu trống ở 10 mm; pax: 0..1
  const M0 = 50000, MP = 6500, D0 = 10, DMAX = 20, DMIN = 1;
  function ems() {
    const s = { d: DMAX, v: 0, I: 0, pax: 0, auto: true, set: 100, t: 0, sum: 0 };
    s.mass = () => M0 + MP * s.pax;
    s.P = () => s.mass() * g;
    s.F = () => M0 * g * (s.I / 100) ** 2 * (D0 / s.d) ** 2;
    s.need = () => 100 * s.d / D0 * Math.sqrt(s.mass() / M0);          // dòng vừa đủ cân bằng ở khe hở hiện tại
    s.reset = () => Object.assign(s, { d: DMAX, v: 0, I: 0, auto: true, set: 100, sum: 0 });
    s.step = dt => {                                                    // dt: giây thật
      const G0 = g * 1000, n = Math.max(1, Math.ceil(dt / 2e-4)), h = dt / n;
      for (let i = 0; i < n; i++) {
        s.t += h;
        if (s.auto) {
          const e = s.d - D0; if (Math.abs(e) < 4) s.sum = clamp(s.sum + e * h, -.2, .2);
          const want = clamp(-3600 * e - 120 * s.v - 60000 * s.sum, -.7 * G0, .9 * G0);
          s.I = clamp(100 * s.d / D0 * Math.sqrt(1 - want / G0), 0, 300); s.set = s.I;
        } else s.I = s.set;
        const shake = .004 * G0 * Math.sin(37 * s.t), a = G0 - s.F() / s.mass() * 1000 + shake;
        s.v += a * h; s.d += s.v * h;
        if (s.d <= DMIN) { s.d = DMIN; s.v = Math.max(0, s.v); } if (s.d >= DMAX) { s.d = DMAX; s.v = Math.min(0, s.v); }
      }
    };
    s.state = () => s.d <= DMIN + .01 ? 'stuck' : s.d >= DMAX - .01 ? 'down' : s.auto && Math.abs(s.d - D0) < 1 ? 'ok' : 'move';
    return s;
  }

  // ---------- Nâng bằng cảm ứng: lực ở độ lệch cố định tỉ lệ v²/(v²+v0²), lực cản từ = lực nâng · v0/v ----------
  const V0 = 100, VT = 150, SINK = 6;                                   // km/h, km/h, cm (độ lệch tâm khi còn chạy bánh)
  const share = v => v * v / (v * v + V0 * V0);
  const eds = {
    V0, VT,
    lift: v => Math.min(1, share(v) / share(VT)),                       // phần trọng lượng do lực từ đỡ
    drag: v => v < VT ? V0 * v / (v * v + V0 * V0) / share(VT) : V0 / v,
    sink: v => v <= VT ? SINK : SINK * share(VT) / share(v),            // tâm nam châm thấp hơn tâm cuộn dây (cm)
    clear: v => 10 - (eds.sink(v) - eds.sink(500)),                     // bụng tàu cách mặt đường (cm)
    amp: v => v / Math.hypot(v, V0) * eds.sink(v) / SINK,               // biên độ dòng cảm ứng (tương đối)
    phase: v => Math.atan2(V0, v),
    // Cực từ mà vòng dưới của cuộn số 8 đưa ra ở vị trí z (theo bước cực); dương là cực N. Vòng trên ngược lại
    pole: (v, z) => eds.amp(v) * Math.cos(Math.PI * z - eds.phase(v))
  };

  // ---------- Động cơ tuyến tính đồng bộ: v = 2τf ----------
  const freq = (type, v) => v / KMH / 2 / TYPES[type].tau, speed = (type, f) => 2 * TYPES[type].tau * f * KMH;
  function motor() {
    const s = { v: 0, target: 200, x: 0, delta: 0, wt: 0 };
    s.step = (dt, vmax) => {
      const e = s.target - s.v, a = clamp(e * .8, -vmax / 9, vmax / 9); s.v = Math.max(0, s.v + a * dt);
      const goal = s.v < .5 && s.target < .5 ? 0 : clamp(a / (vmax / 9), -1, 1) * 1.05 + (s.v > .5 ? .22 : 0);
      s.delta += (goal - s.delta) * Math.min(1, dt * 5); s.x += s.v / vmax * 1.5 * dt;      // x: đơn vị cảnh
    };
    s.word = () => s.target < .5 && s.v < .5 ? 'stop' : s.target - s.v > 2 ? 'up' : s.v - s.target > 2 ? 'down' : 'keep';
    return s;
  }
  // Cực của cuộn dây trên đường ở vị trí x (theo bước cực, gốc là một nam châm cực N của tàu). Âm là cực S.
  const coilPole = (x, delta) => -Math.cos(Math.PI * x - delta);

  // ---------- Một chuyến chạy: tăng tốc đều, giữ tốc độ, hãm đều để dừng đúng ga ----------
  function trip(type) {
    const T = TYPES[type], s = { type, T, x: 0, v: 0, t: 0, cap: T.vmax, state: 'idle', log: [[0, 0]], brake: false };
    s.start = () => { if (s.state === 'done') s.reset(); s.state = 'run'; s.brake = false; };
    s.reset = () => Object.assign(s, { x: 0, v: 0, t: 0, state: 'idle', log: [[0, 0]], brake: false });
    s.phase = 'idle';
    s.step = dt => {
      if (s.state !== 'run') return; const n = Math.max(1, Math.ceil(dt / .05)), h = dt / n;
      for (let i = 0; i < n && s.state === 'run'; i++) {
        const left = T.D - s.x, cap = s.brake ? 0 : s.cap / KMH, v = s.v; let a;
        if (v * v / 2 / T.a >= left - v * h) { a = -v * v / 2 / Math.max(left, .01); s.phase = 'brake'; }
        else if (v < cap - 1e-6) { a = Math.min(T.a, (cap - v) / h); s.phase = 'up'; }
        else if (v > cap + 1e-6) { a = -Math.min(T.a, (v - cap) / h); s.phase = 'brake'; }
        else { a = 0; s.phase = 'keep'; }
        s.v = v + a * h < 1e-6 ? 0 : v + a * h; s.x = Math.min(T.D, s.x + (v + s.v) / 2 * h); s.t += h;
        if (s.t - s.log[s.log.length - 1][0] >= 2) s.log.push([s.t, s.v * KMH]);
        if (T.D - s.x < .5 || s.x > 1 && s.phase === 'brake' && s.v < .15 && T.D - s.x < 5) { s.x = T.D; s.v = 0; s.state = 'done'; s.log.push([s.t, 0]); }
        else if (s.brake && s.v === 0) s.state = 'halt';
      }
    };
    return s;
  }
  const P = { g, TYPES, ems, eds, motor, coilPole, freq, speed, trip, clamp, KMH, D0, DMAX, DMIN, PAX: 12, SLOW: 20, FAST: 15 };
  if (typeof module !== 'undefined') module.exports = P; else G.Physics = P;
})(this);
