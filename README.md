# Christmas Magic 2.0

Christmas Magic 2.0 là một trang Giáng sinh nhỏ chạy bằng Flask. Khi bấm cây thông, cây rung, lời chúc `Merry Christmas! 🎄💚` hiện dần và Santa xuất hiện. Đèn nhấp nháy và tuyết rơi ngay khi mở trang.

## Cấu trúc dự án

```text
app.py
templates/
└── index.html
static/
├── style.css
└── script.js
qr.py
requirements.txt
runtime.txt
render.yaml
README.md
```

| File | Vai trò |
| --- | --- |
| `app.py` | Python khởi động Flask. Khi trình duyệt yêu cầu `/`, Flask dùng `render_template()` để trả về trang chủ. |
| `templates/index.html` | HTML mô tả các phần tử trên trang, gồm cây thông, đèn, chỗ hiện lời chúc và Santa. Template dùng `url_for()` để tạo đường dẫn tới CSS và JavaScript. |
| `static/style.css` | CSS đặt màu, bố cục và các animation như cây rung, ngôi sao phát sáng, đèn nhấp nháy và tuyết rơi. |
| `static/script.js` | JavaScript xử lý thao tác bấm cây, gõ lại lời chúc, làm Santa xuất hiện và tạo hoặc xóa bông tuyết theo thời gian. |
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

Mở **http://127.0.0.1:5000/** trong trình duyệt. Nhấn `Ctrl+C` trong PowerShell để dừng server. Nếu cần dùng cổng khác, đặt `$env:PORT = '5001'` trước khi chạy và mở địa chỉ với cổng tương ứng. Dùng `Remove-Item Env:PORT` để quay về cổng mặc định trong phiên PowerShell đó.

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
| 01.5 | Hoàn tất kiểm tra hồi quy với checkpoint `32ee1d9` ở 1280 × 800 và 390 × 844, rồi ghi lại cách chạy trên Windows. |

Để tự kiểm tra, mở **DevTools → Network**, bật **Disable cache** và tải lại trang. Trang `/`, `style.css` và `script.js` sẽ trả về HTTP `200` trong lần tải đó. Bấm cây thông lần nữa trong lúc lời chúc đang gõ rồi tải lại trang để kiểm tra việc đặt lại trạng thái. Có thể dùng chế độ mô phỏng thiết bị trong DevTools để thử chiều rộng 390 px.

## Hạn chế hiện tại

- Chrome ghi lỗi `404` cho `/favicon.ico` trong kiểm tra desktop và mobile giả lập. Lỗi này cũng xuất hiện ở checkpoint `32ee1d9`.
- Kiểm tra hồi quy tự động dùng Chrome trên desktop và chế độ mô phỏng mobile. Điện thoại thật và các trình duyệt khác nằm ngoài phạm vi kiểm tra này.
- Hướng dẫn chạy dùng server phát triển của Flask. Cấu hình triển khai chưa được kiểm thử trong Foundation.

## Milestone 02 — 3D Magic

Sau khi duyệt Foundation, bước dự kiến là thử một cảnh Giáng sinh 3D nhỏ và so sánh với bản hiện tại trên desktop và mobile. Foundation hiện tại sẽ là mốc để đối chiếu giao diện và tương tác trong quá trình thử nghiệm.
