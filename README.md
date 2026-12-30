# Tàu đệm từ (AR)

Mô phỏng thực tế ảo tăng cường giải thích hoạt động của tàu đệm từ. Chạy ngay trên trình duyệt, không cần cài ứng dụng.

**Mở chương trình:** https://vnvunguyen.github.io/tau-dem-tu-ar/

**In thẻ AR:** https://vnvunguyen.github.io/tau-dem-tu-ar/the-ar.html

![Bốn phần của mô phỏng: hút nâng, siêu dẫn, động cơ tuyến tính, chạy thử](anh-minh-hoa.jpg)

Nút *Hút nâng* và *Siêu dẫn* đổi giữa hai loại tàu, dùng được ở cả ba phần.

## 1. Nâng tàu

| Loại tàu | Điều thấy được |
|---|---|
| Hút nâng (Transrapid, Thượng Hải) | Nam châm điện dưới mép ray hút tàu lên. Tắt *Tự điều khiển* rồi giữ tàu bằng tay để thấy vì sao phải có máy điều khiển. Thêm hành khách thì dòng điện tự tăng. |
| Siêu dẫn (L0, Nhật Bản) | Tàu chạy làm cuộn dây hình số 8 sinh dòng điện cảm ứng. Đứng yên thì không có lực nâng, chạy đủ nhanh thì bánh xe thu lên. |

## 2. Đẩy tàu

Động cơ tuyến tính: các cuộn dây U, V, W đổi cực lần lượt, tạo từ trường chạy dọc đường và kéo tàu theo. Đổi tần số để tăng tốc hoặc phanh, kiểm tra công thức v = 2τf.

## 3. Chạy thử

Chạy hết tuyến Thượng Hải (30 km) hoặc đường thử Yamanashi (42,8 km), xem đồ thị tốc độ theo thời gian. Diện tích dưới đồ thị bằng quãng đường. Đổi *Tốc độ tối đa* để so sánh thời gian.

Mỗi phần có mục *Thử dự đoán*: học sinh đoán trước, mở đáp án, rồi kiểm tra trên mô hình.

## Xem AR

Bấm **Xem AR** rồi chọn:

1. **Đặt lên mặt bàn** (Android có ARCore, trình duyệt Chrome): quét mặt bàn, chạm để đặt mô hình. Nút này chỉ hiện trên máy hỗ trợ.
2. **Camera và thẻ AR** (cả iPhone): hướng camera vào thẻ đã in. Chưa có thẻ, mô hình hiện giữa khung hình và kéo để xoay.

Thẻ là ArUco số 1, dùng chung với các bài AR khác. Hình camera chỉ xử lí trên máy, không gửi đi đâu.

## Quy ước của mô hình

- **Hút nâng:** lực hút tỉ lệ với (I/d)², khe hở danh định 10 mm. Khối lượng toa 50 tấn và 6,5 tấn hành khách là số làm tròn. Thời gian chậm 20 lần, khe hở vẽ to gấp 10 lần.
- **Siêu dẫn:** ở cùng độ lệch, lực nâng tỉ lệ với v²/(v² + v₀²), lấy v₀ = 100 km/h. Mốc thu bánh xe 150 km/h là giá trị xấp xỉ. Hai số này được chọn để minh hoạ, không phải số liệu đo của tàu L0.
- **Động cơ:** bước cực 0,258 m (Transrapid) và 1,35 m (siêu dẫn). Cuộn dây vẽ nằm phẳng cho dễ nhìn.
- **Chạy thử:** gia tốc không đổi, thời gian nhanh gấp 15 lần, không tính lực cản không khí. Tuyến Thượng Hải cho kết quả 7,4 phút, tàu thật chạy hết khoảng 7 phút 20 giây.

Nguồn số liệu: [Shanghai maglev train](https://en.wikipedia.org/wiki/Shanghai_maglev_train), [SCMaglev](https://en.wikipedia.org/wiki/SCMaglev), [JR Central](https://global.jr-central.co.jp/en/company/_pdf/superconducting_maglev.pdf), [thông số nam châm của tàu Yamanashi](https://www.koreascience.or.kr/article/JAKO201418342936808.pdf), [bước cực của Transrapid](https://www.mdpi.com/2076-0825/14/11/514).

## Chạy trên máy tính

Mở `index.html`, hoặc chạy `node serve.js` rồi vào http://localhost:8080 để dùng được camera. Kiểm tra phần vật lí: `node kiem-tra.js`.

Thư viện đi kèm trong `lib/`: [three.js](https://threejs.org) (MIT) và [js-aruco2](https://github.com/damianofalcioni/js-aruco2); giấy phép nằm cùng thư mục.
