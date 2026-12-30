/* Kiểm tra phần vật lí, không cần trình duyệt: node kiem-tra.js */
const P = require('./physics.js'); let bad = 0; const ok = (c, t) => { console.log((c ? 'ĐẠT  ' : 'HỎNG ') + t); if (!c) bad++; };
const near = (a, b, e) => Math.abs(a - b) <= e, run = (s, t) => { for (let i = 0; i < t * 1000; i++) s.step(.001); };

let s = P.ems(); run(s, .6); ok(near(s.d, 10, .2) && near(s.F() / s.P(), 1, .02), `Hút nâng, có điều khiển: khe hở ${s.d.toFixed(2)} mm, F/P = ${(s.F() / s.P()).toFixed(3)}`);
s.pax = 1; let worst = 0; for (let i = 0; i < 600; i++) { s.step(.001); worst = Math.max(worst, Math.abs(s.d - 10)); } ok(near(s.d, 10, .2) && worst < 3 && s.I > 104, `Thêm khách: khe hở vẫn ${s.d.toFixed(2)} mm (lệch nhiều nhất ${worst.toFixed(2)}), dòng tăng lên ${s.I.toFixed(0)}%`);
s.auto = false; run(s, .6); ok(s.d < 1.01 || s.d > 19.9, `Tắt điều khiển: tàu ${s.state() === 'stuck' ? 'dính vào ray' : 'rơi xuống'}`);
s.auto = true; s.sum = 0; run(s, .8); ok(near(s.d, 10, .2), `Bật lại: khe hở trở về ${s.d.toFixed(2)} mm`);
for (const [I, st] of [[90, 'down'], [112, 'stuck']]) { const q = P.ems(); run(q, .6); q.auto = false; q.set = I; run(q, .6); ok(q.state() === st, `Dòng cố định ${I}%: ${st === 'down' ? 'rơi' : 'dính'}`); }

const E = P.eds; ok(E.lift(0) === 0 && E.lift(149) < 1 && E.lift(150) === 1 && E.lift(500) === 1, 'Cảm ứng: đứng yên không có lực nâng, từ 150 km/h lực từ đỡ hết trọng lượng');
let up = true; for (let v = 5; v <= 500; v += 5) up = up && E.clear(v) >= E.clear(v - 5) - 1e-9; ok(up && near(E.clear(500), 10, 1e-9) && E.clear(0) > 8, `Khoảng hở tăng từ ${E.clear(0).toFixed(1)} lên ${E.clear(500).toFixed(1)} cm`);
ok(near(E.drag(149.999), E.drag(150), 1e-3) && E.drag(100) > E.drag(20) && E.drag(100) > E.drag(400), 'Lực cản từ lớn nhất ở quanh 100 km/h rồi giảm');
ok(E.pole(500, 0) > .5 && E.pole(500, 1) < -.5, 'Vòng dưới cùng cực với nam châm tàu đối diện (đẩy lên), vòng trên ngược lại (hút lên)');

for (const k of ['ems', 'eds']) {
  const T = P.TYPES[k]; ok(near(P.speed(k, P.freq(k, 300)), 300, 1e-9), `v = 2τf: ${T.vmax} km/h cần ${P.freq(k, T.vmax).toFixed(1)} Hz`);
  const t = P.trip(k); t.start(); while (t.state === 'run' && t.t < 5000) t.step(.25);
  let area = 0; for (let i = 1; i < t.log.length; i++) area += (t.log[i][0] - t.log[i - 1][0]) * (t.log[i][1] + t.log[i - 1][1]) / 7.2;
  ok(t.state === 'done' && near(area, T.D, T.D * .01) && Math.max(...t.log.map(p => p[1])) > T.vmax - 1, `${T.route}: ${(T.D / 1000)} km hết ${(t.t / 60).toFixed(1)} phút, diện tích dưới đồ thị ${(area / 1000).toFixed(1)} km`);
  t.reset(); t.start(); t.step(60); t.brake = true; t.step(200); ok(t.state === 'halt' && t.v === 0, 'Phanh giữa đường thì dừng hẳn'); t.start(); t.step(20); ok(t.v > 5, 'Chạy tiếp sau khi phanh');
}
const pull = d => P.coilPole(.5, d); ok(pull(1) < 0 && P.coilPole(-.5, 1) > 0, 'Tăng tốc: phía trước nam châm N là cực S (hút), phía sau là cực N (đẩy)'); ok(pull(-1) > 0 && P.coilPole(-.5, -1) < 0, 'Phanh: ngược lại');
const m = P.motor(); m.target = 400; for (let i = 0; i < 2000; i++) m.step(.016, 500); ok(near(m.v, 400, 1), 'Tàu bám theo tốc độ của từ trường chạy');
process.exit(bad ? 1 : 0);
