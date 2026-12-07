# Christmas Magic 2.0

Christmas Magic 2.0 là một trang Giáng sinh nhỏ chạy bằng Flask. Khi bấm cây thông, cây rung, lời chúc `Merry Christmas! 🎄💚` hiện dần và Santa xuất hiện. Đèn nhấp nháy và tuyết rơi ngay khi mở trang.

Phòng thử `/lab/3d` là trang riêng để học Three.js. Mình có thể quan sát cây thông 3D, xoay camera và thử các cách điều khiển mà vẫn giữ trang `/` làm bản Foundation.

## Cấu trúc dự án

```text
app.py
templates/
├── index.html
└── lab_3d.html
static/
├── style.css
├── script.js
├── lab-3d.js
├── christmas-scene.js
├── tree-decorations.js
└── lab-camera.js
qr.py
requirements.txt
runtime.txt
render.yaml
README.md
```

| File | Vai trò |
| --- | --- |
| `app.py` | Khởi động Flask và dùng `render_template()` cho hai route `/` và `/lab/3d`. |
| `templates/index.html` | HTML mô tả các phần tử trên trang, gồm cây thông, đèn, chỗ hiện lời chúc và Santa. Template dùng `url_for()` để tạo đường dẫn tới CSS và JavaScript. |
| `static/style.css` | CSS đặt màu, bố cục và các animation như cây rung, ngôi sao phát sáng, đèn nhấp nháy và tuyết rơi. |
| `static/script.js` | JavaScript xử lý thao tác bấm cây, gõ lại lời chúc, làm Santa xuất hiện và tạo hoặc xóa bông tuyết theo thời gian. |
| `templates/lab_3d.html` | Canvas, thông báo, nút điều khiển và import map của phòng thử 3D. |
| `static/lab-3d.js` | Nạp Three.js và OrbitControls, ghép cảnh và quản lý render, resize, đổi tab và khôi phục WebGL. |
| `static/christmas-scene.js` | Tạo thân, ba tầng tán và bốn đèn của cảnh. Có thể import để dựng cảnh mới mà không khởi động lab. |
| `static/tree-decorations.js` | Tạo sao, quả châu và bóng đèn. Hai nhóm hình cầu dùng `InstancedMesh`. |
| `static/lab-camera.js` | Thiết lập vùng nhìn quanh cây, giới hạn thu phóng và kết nối OrbitControls với bàn phím và các nút của lab. |
| `qr.py` | Script tùy chọn tạo ảnh `noel_qr.png`. |
| `requirements.txt` | Khai báo Flask cho ứng dụng web. |
| `runtime.txt`, `render.yaml` | File liên quan đến triển khai. `runtime.txt` ghi Python 3.13.4, còn `render.yaml` đang trống. |

## Cài đặt trên Windows

Mở PowerShell trong thư mục chứa `app.py`. Dự án dùng Python 3. Milestone Foundation được kiểm tra với Python 3.14.2 và Flask 3.1.2. `requirements.txt` hiện khai báo Flask mà chưa cố định phiên bản.

```powershell
py --version
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Thư mục `.venv/` chứa Python và các gói dùng riêng cho dự án. Các lệnh bên dưới gọi trực tiếp Python trong đó nên mình có thể chạy ngay trong PowerShell.

### Chạy Flask bình thường

```powershell
.\.venv\Scripts\python.exe -B app.py
```

Mở **http://127.0.0.1:5000/** để xem trang Giáng sinh hoặc **http://127.0.0.1:5000/lab/3d** để vào phòng thử. Nhấn `Ctrl+C` trong PowerShell để dừng server. Nếu cần dùng cổng khác, đặt `$env:PORT = '5001'` trước khi chạy và mở địa chỉ với cổng tương ứng. Dùng `Remove-Item Env:PORT` để quay về cổng mặc định trong phiên PowerShell đó.

Nếu Flask đã có sẵn trong môi trường của Python Launcher, mình cũng có thể dùng `py -B app.py`.

### Chạy Flask ở chế độ debug

Dừng server đang chạy, sau đó chạy lệnh sau để bật thông tin gỡ lỗi và tự khởi động lại khi sửa mã Python.

```powershell
.\.venv\Scripts\python.exe -B -m flask --app app run --debug
```

Lệnh debug dùng cổng 5000 theo mặc định. Có thể thêm `--port 5001` nếu cổng 5000 đang bận. Nếu Flask đã có trong môi trường của Python Launcher, dùng `py -B -m flask --app app run --debug`. Sau khi sửa HTML, CSS hoặc JavaScript, tải lại trang để xem thay đổi.

### Tạo ảnh QR tùy chọn

Hai gói `qrcode` và Pillow phục vụ việc tạo ảnh QR. Cài cả hai qua tùy chọn `qrcode[pil]` nếu mình cần chạy script này.

```powershell
.\.venv\Scripts\python.exe -m pip install "qrcode[pil]"
.\.venv\Scripts\python.exe -B qr.py
```

Script ghi file `noel_qr.png` vào thư mục hiện tại. Mã QR chứa `http://127.0.0.1:5000`, nên địa chỉ trong mã trỏ về chính thiết bị đang quét.

## Foundation

| Milestone | Kết quả |
| --- | --- |
| 01.1 | Sửa cú pháp ghi chú để Flask chạy lại. |
| 01.2 | Chuyển HTML sang template Flask. |
| 01.3 | Chuyển CSS sang stylesheet trong `static/`. |
| 01.4 | Chuyển JavaScript sang file trong `static/` và giữ các tương tác hiện có. |
| 01.5 | Hoàn tất kiểm tra hồi quy với checkpoint `a3a431d` ở 1280 × 800 và 390 × 844, rồi ghi lại cách chạy trên Windows. |

Để tự kiểm tra, mở **DevTools → Network**, bật **Disable cache** và tải lại trang. Trang `/`, `style.css` và `script.js` sẽ trả về HTTP `200` trong lần tải đó. Bấm cây thông lần nữa trong lúc lời chúc đang gõ rồi tải lại trang để kiểm tra việc đặt lại trạng thái. Có thể dùng chế độ mô phỏng thiết bị trong DevTools để thử chiều rộng 390 px.

## 3D Magic

| Milestone | Kết quả |
| --- | --- |
| 02.0 | Chốt Foundation và chọn Three.js qua CDN. |
| 02.1 | Tạo lab riêng tại `/lab/3d` và kiểm tra khối lập phương xoay. |
| 02.2 | Dựng cây thông bằng một thân trụ và ba tầng nón. |
| 02.3 | Thêm vật liệu nhám, bốn đèn và nền tối. |
| 02.4 | Thêm sao vàng, 24 quả châu và 60 bóng đèn. |
| 02.5 | Thêm OrbitControls, tự xoay, đặt lại góc nhìn và điều khiển bằng bàn phím. |
| 02.6 | Tách mã tạo cảnh, xử lý đổi tab và WebGL context loss, rồi đối chiếu lại với 02.5. |

Lab dùng Three.js **0.187.0 (r187)** và addon **OrbitControls** cùng phiên bản trên jsDelivr. Import map trong template chỉ đường dẫn cho trình duyệt. Chạy Flask như phần trên. Để mở lab lần đầu khi thư viện chưa có trong bộ nhớ đệm, trình duyệt cần truy cập được CDN và hỗ trợ WebGL 2.

### Điều khiển camera

- Chuột trái hoặc kéo một ngón để xoay. Cuộn bánh xe hoặc chụm/tách hai ngón để thu phóng.
- Dùng **Tab** để chọn canvas rồi nhấn các phím mũi tên để xoay, **+** hoặc **−** để thu phóng. Các nút bên dưới canvas cũng dùng được bằng **Tab** và **Enter**.
- Bắt đầu điều khiển sẽ tắt **Tự xoay**. Nhấn nút đó để bật lại. **Đặt lại góc nhìn** khôi phục góc mở đầu và để camera ở chế độ điều khiển tay.
- Khi hệ thống bật giảm chuyển động, camera bỏ tự xoay và quán tính, bóng đèn sáng đều. Thao tác tay vẫn dùng được. Lab tạm dừng vẽ ở tab ẩn và tiếp tục khi mình quay lại, bỏ qua thời gian đã tạm dừng.

### Đo hiệu năng

| Chrome chạy ẩn trên Windows | Lượt vẽ mỗi khung 02.5 → 02.6 | Tam giác mỗi khung 02.5 → 02.6 | Khoảng cách trung vị giữa khung 02.5 → 02.6 |
| --- | ---: | ---: | ---: |
| 1280 × 800, DPR 1 | 7 → 7 | 8.088 → 8.088 | 16,4 → 16,4 ms |
| 390 × 844 giả lập, DPR giới hạn ở 2 | 7 → 7 | 8.088 → 8.088 | 16,4 → 16,4 ms |

Mỗi lượt lấy 120 khung khi lab đang hiển thị, sau khi đưa camera về góc mở đầu. Lượt vẽ và tam giác lấy từ `renderer.info.render`. Khoảng cách giữa các khung phản ánh phiên Chrome và nhịp làm mới trong phép thử này. Hai ảnh kiểm tra riêng ở cùng góc camera, bật giảm chuyển động, khớp từng pixel.

## Hạn chế hiện tại

- `/favicon.ico` có thể trả về HTTP `404`. Trang Foundation cũng có số đo `window.innerWidth` ban đầu lệch khỏi chiều rộng viewport trong Chrome mobile giả lập.
- Lab hiện thông báo khi WebGL bị gián đoạn và vẽ lại nếu trình duyệt khôi phục được ngữ cảnh. Nếu cảnh vẫn trống sau đó, tải lại trang.
- Phạm vi hồi quy gồm Chrome desktop và mobile giả lập. Điện thoại thật, các trình duyệt khác, bộ nhớ GPU khi mở lab trong thời gian dài và cấu hình production chưa được kiểm thử ở milestone này.
- Lab dùng vòng đời của một trang Flask độc lập. Nếu Milestone 03 thay cảnh nhiều lần trong cùng một trang, cần xác định cách tháo listener và giải phóng controls, renderer, geometry và material.

## Milestone 03 — Cinematic Christmas

Bước đề xuất là phác thảo trình tự mở cảnh, sau đó thử từng phần trong một trang riêng dùng lại cây, đèn và trang trí hiện có. Giữ `/lab/3d` làm mốc đối chiếu và kiểm tra nhu cầu giảm chuyển động ngay từ bản thử đầu tiên.
