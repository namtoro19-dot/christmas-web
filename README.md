# Christmas Magic 2.0

Christmas Magic là dự án học phát triển web và đồ họa 3D trên Flask. Trang Giáng sinh ban đầu, phòng thử Three.js và trải nghiệm điện ảnh có route riêng để mình có thể học từng phần.

| Route | Trải nghiệm |
| --- | --- |
| `/` | Trang Foundation. Bấm cây thông để gõ lời chúc `Merry Christmas! 🎄💚` và gọi Santa. Đèn nhấp nháy và tuyết rơi khi mở trang. |
| `/lab/3d` | Phòng thử cây thông 3D có camera xoay, thu phóng, đặt lại góc nhìn và tùy chọn tự xoay. |
| `/experience` | Làng mùa đông có cây thông, hai nhà gỗ, rừng, lối tuyết, sương và bloom tùy chọn. Camera mở đầu bằng một đoạn quay, rồi bàn giao cho người xem. |

## Cài đặt và chạy trên Windows

Mở PowerShell trong thư mục có `app.py`. Bản kiểm thử 03.7 dùng **Python 3.14.2**, **Flask 3.1.2** và **Three.js 0.187.0 (r187)**. `requirements.txt` khai báo Flask chưa ghim phiên bản. Để đối chiếu với phiên bản Flask đã thử, dùng dòng cài có phiên bản trong khối bên dưới. Các gói phụ thuộc gián tiếp vẫn do pip chọn.

```powershell
py --version
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Khi cần tái tạo đúng phiên bản Flask đã thử
.\.venv\Scripts\python.exe -m pip install "Flask==3.1.2"
.\.venv\Scripts\python.exe -B app.py
```

Nếu Flask đã có trong môi trường của Python Launcher, mình có thể chạy `py -B app.py`. Mở `http://127.0.0.1:5000/experience`, hoặc đổi đường dẫn sang `/` và `/lab/3d`. Nhấn `Ctrl+C` để dừng server. Để đổi cổng khi chạy `app.py`, đặt `$env:PORT = '5001'` trước khi chạy, rồi dùng `Remove-Item Env:PORT` để xóa thiết lập đó trong phiên PowerShell.

### Flask debug trong lúc phát triển

```powershell
.\.venv\Scripts\python.exe -B -m flask --app app run --debug
```

Lệnh debug tự tải lại khi sửa Python. Thêm `--port 5001` nếu cổng mặc định đang bận. Khi chỉ sửa HTML, CSS hoặc JavaScript, tải lại trang trong trình duyệt. `runtime.txt` vẫn ghi Python 3.13.4 cho cấu hình triển khai hiện có.

### Tạo ảnh QR tùy chọn

```powershell
.\.venv\Scripts\python.exe -m pip install "qrcode[pil]"
.\.venv\Scripts\python.exe -B qr.py
```

`qr.py` dùng `qrcode` và Pillow để tạo `noel_qr.png`. Địa chỉ `http://127.0.0.1:5000` trong QR trỏ về chính thiết bị đang quét. Hai gói này chỉ cần khi tạo QR.

## Kiến trúc và trách nhiệm của các file

| File | Vai trò |
| --- | --- |
| `app.py` | Flask dựng ba trang và phục vụ `/favicon.ico`. |
| `templates/index.html`, `static/style.css`, `static/script.js` | Bố cục, trang trí và tương tác của Foundation. |
| `templates/lab_3d.html`, `static/lab-3d.js`, `static/lab-camera.js` | Import map, renderer, vòng đời và điều khiển riêng của phòng thử. |
| `static/christmas-scene.js`, `static/tree-decorations.js` | Cây thông, bốn đèn, sao, 24 quả châu và 60 bóng đèn dùng chung ở hai cảnh 3D. |
| `templates/experience.html`, `static/experience.css` | Canvas và lớp giao diện HTML của Cinematic, gồm màn chào, điều khiển, hộp thoại và thông báo lỗi. |
| `static/experience.js` | Nạp thư viện, ghép scene, đổi trạng thái, điều phối một vòng render và dọn dẹp mỗi phiên. |
| `static/experience-camera.js` | Đường quay 6,5 giây, canh khung khi resize, khoảng an toàn camera và bàn giao sang OrbitControls. |
| `static/experience-world.js` | Nền và lối đi tuyết, 32 cây rừng theo seed, hai nhà và vùng dành cho quà sau này. |
| `static/experience-snow.js` | Một `Points` dùng mảng số có sẵn và tái sử dụng các hạt tuyết. |
| `static/experience-effects.js` | Các pass bloom tùy chọn và quyền sở hữu render target của chúng. |
| `static/favicon.ico`, `tests/test_smoke.py` | Icon cây thông tự vẽ và kiểm thử smoke chạy bằng Flask cùng `unittest`. |

## Hành trình Cinematic và điều khiển

1. **Đang tải → Chào mừng.** Đợi trang tải rồi chọn **Bắt đầu phép màu**. Nút **Bỏ qua** vào thẳng góc khám phá.
2. **Intro → Khám phá.** Camera tiến vào làng khoảng 6,5 giây. Bỏ qua và kết thúc tự nhiên dùng cùng góc khám phá theo viewport.
3. **Khám phá.** Kéo chuột hoặc một ngón để xoay, cuộn hoặc chụm hai ngón để thu phóng. Dùng Tab để chọn canvas, sau đó dùng phím mũi tên và `+`/`−`. HUD có các nút tương ứng và **Đặt lại** phục hồi góc khám phá.
4. **Cài đặt.** Bật hoặc tắt **Quầng sáng (bloom)**. `Escape` đóng hộp thoại, rồi focus trở về nút **Cài đặt**. **Trang chủ** trở về `/`.

Khi bật giảm chuyển động trong hệ điều hành hoặc DevTools, **Bắt đầu** đưa thẳng vào khám phá, tuyết chuyển động tắt và đèn sáng đều. Camera thủ công vẫn dùng được. Intro tạm dừng khi tab ẩn hoặc mất WebGL context. Nếu có lỗi tải thư viện, chọn **Thử lại** hoặc **Về trang chủ**.

Trang dùng DPR tối đa `1,5` trên desktop và `1,25` trên mobile. Bloom mặc định tắt trên mobile. Trên desktop, trang thử tự bật khi nhịp khung đủ nhanh và đánh giá lại sau khi hiệu ứng chạy. Lựa chọn tay luôn được ưu tiên. Khi addon bloom lỗi, cảnh tiếp tục vẽ trực tiếp.

Hai trang 3D cần trình duyệt hỗ trợ **WebGL 2** và import map. Three.js và các addon dùng đúng `0.187.0` trên jsDelivr. Lần tải nguội cần truy cập CDN. Chế độ `/experience?debug=1` ghi revision và giới hạn kích thước texture vào Console. Thông tin này chỉ xuất hiện khi bật chế độ debug.

## Các mốc đã xây dựng

**Foundation 01.1–01.5** khôi phục Flask, tách HTML, CSS và JavaScript, rồi chạy hồi quy với `a3a431d`. **3D Magic 02.0–02.6** chọn CDN, dựng lab từ khối lập phương đến cây đã trang trí, thêm điều khiển và kiểm tra vòng đời. Lab từng đo 7 lệnh vẽ, 8.088 tam giác và trung vị 16,4 ms giữa các khung trên Chrome headless trong phép thử 02.6.

| Cinematic | Kết quả |
| --- | --- |
| 03.0 | Chốt kiến trúc và bố cục cảnh. |
| 03.1 | Tạo `/experience`, nền tuyết và bóng tiếp xúc. |
| 03.2 | Thêm rừng, hai nhà gỗ và đường tuyết. |
| 03.3 | Thêm 720 hạt tuyết trên desktop và 300 trên mobile. |
| 03.4 | Thêm sương, tone mapping và bloom tùy chọn. |
| 03.5 | Thêm intro, bỏ qua, giảm chuyển động và camera khám phá. |
| 03.6 | Hoàn thiện giao diện toàn viewport, HUD và Cài đặt. |
| 03.7 | Kiểm thử tích hợp, sửa favicon, giảm lần vẽ dư khi resize và ghi lại cách đo. |

## Kiểm thử có thể chạy lại

Kiểm thử **tự động trong repo** dùng Flask test client, không cần khởi động server hay tải CDN. Ba test kiểm tra các route, tài nguyên riêng của mỗi trang, MIME và cấu trúc đầu file ICO.

```powershell
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

Kiểm tra **thủ công trong trình duyệt** bằng Chrome có DevTools. Dùng hồ sơ sạch khi cần đối chiếu console. Bộ kiểm Chrome qua DevTools Protocol và ảnh đo dùng thư mục tạm trong lượt review, còn repo giữ smoke test nhỏ ở trên.

| Phần | Cách kiểm tra |
| --- | --- |
| Foundation và lab | Kiểm tra lời chúc, bấm lặp, Santa, đèn, tuyết và camera lab. Trong Network, `/` chỉ tải tài nguyên Foundation. |
| Cinematic | Chạy hết intro, rồi tải lại để thử bỏ qua. Xoay và zoom bằng chuột, phím và giả lập cảm ứng. Thử Đặt lại và Trang chủ. |
| Giao diện | Thử `1280 × 800`, `390 × 844`, `844 × 390`, `320 × 568`. Kiểm tra 44 px vùng bấm, Tab, focus và Escape. Thử đổi chiều và chiều cao trình duyệt. |
| Vòng đời | Bật giảm chuyển động trước và giữa intro, đổi tab, tải lại và thử Retry sau lỗi. DevTools Network có thể chặn riêng `three.module.js` rồi bỏ chặn để thử Retry. Chặn `UnrealBloomPass.js` để kiểm tra fallback. |
| Mạng | Mở Network, bật Disable cache rồi tải lại. Các stylesheet trả `text/css`. `/favicon.ico` trả HTTP 200 và `image/vnd.microsoft.icon`. |
| Hiệu năng | Trong Performance, ghi từ lúc tải lại để thấy lần tải nguội. Sau đó ghi lúc bật bloom lần đầu, tắt rồi bật lại, và ở góc **Đặt lại**. Ghi viewport, DPR, backend và trạng thái bloom với từng lần đo. |

## Hiệu năng 03.7

Đo bằng Chrome `158.0.8127.109` headless trên Windows với **RTX 4050 qua ANGLE/D3D11** và **SwiftShader qua ANGLE/Vulkan**. Desktop `1280 × 800` dùng DPR `1,5` và buffer `1920 × 1200`. Mobile giả lập `390 × 844` dùng DPR `1,25` và buffer `487 × 1055`. Mỗi cấu hình có hai lượt đo với cùng viewport, đường camera và chuỗi thao tác. Bảng ghi trung vị / p95 khoảng giữa các khung, tính bằng ms. Cột Khám phá gồm các thao tác xoay nhỏ lặp lại ở cả hai chế độ bloom.

| Backend · viewport · bloom | Chào mừng | Intro | Khám phá | Cài đặt |
| --- | ---: | ---: | ---: | ---: |
| RTX · desktop · tắt | 6,9 / 7,1 | 6,9 / 7,0 | 6,9 / 7,0 | 6,9 / 7,1 |
| RTX · desktop · bật | 6,9 / 7,0 | 6,9 / 7,0 | 6,9 / 7,1 | 6,9 / 7,0 |
| RTX · mobile · tắt | 6,9 / 7,1 | 6,9 / 7,1 | 6,9 / 7,1 | 6,9 / 7,1 |
| RTX · mobile · bật | 6,9 / 7,1 | 6,9 / 7,1 | 6,9 / 7,1 | 6,9 / 7,1 |
| SwiftShader · desktop · tắt | 90,2 / 118,0 | 90,3 / 104,1 | 96,55 / 118,1 | 104,2 / 114,8 |
| SwiftShader · desktop · bật | 256,55 / 297,3 | 260,2 / 279,0 | 254,45 / 322,5 | 247,5 / 260,3 |
| SwiftShader · mobile · tắt | 32,8 / 46,6 | 32,9 / 39,9 | 35,35 / 53,7 | 32,9 / 39,9 |
| SwiftShader · mobile · bật | 78,55 / 135,1 | 79,5 / 98,5 | 80,5 / 223,5 | 83,35 / 103,0 |

| Khám phá · bloom | Lệnh vẽ cảnh / tổng | Tam giác / điểm | CPU RTX trung vị / p95 | GPU RTX trung vị / p95 · số mẫu |
| --- | ---: | ---: | ---: | ---: |
| Desktop · tắt | 46 / 46 | 12.174 / 720 | 0,5 / 0,7 ms | 3,54 / 4,67 ms · 112 |
| Desktop · bật | 46 / 60 | 12.188 / 720 | 0,8 / 1,1 ms | 4,20 / 5,63 ms · 115 |
| Mobile · tắt | 30 / 30 | 11.996 / 300 | 0,5 / 0,8 ms | 3,36 / 5,50 ms · 114 |
| Mobile · bật | 30 / 44 | 12.010 / 300 | 0,7 / 1,0 ms | 3,64 / 5,71 ms · 115 |

Frame interval là khoảng giữa hai khung do trình duyệt báo. Timer WebGL trên RTX đo GPU riêng, với 112–115 mẫu hợp lệ ở Khám phá và 114 ở Chào mừng mỗi cấu hình. Các lượt RTX này ghi nhận 0 lần disjoint. CPU là thời gian callback trên luồng chính, gồm phần gửi lệnh tới driver. SwiftShader trong bảng chỉ báo nhịp khung phần mềm. Khi giảm chuyển động, trang dừng vòng render và không gửi điểm tuyết. Mỗi cấu hình có 9–10 mẫu GPU từ các lượt vẽ tĩnh theo yêu cầu, nên chỉ dùng để xác nhận render theo thao tác.

**Tải nguội và bật bloom.** Lần đầu đến khung tĩnh đầu tiên ở desktop mất khoảng `1,49 s` trên hồ sơ RTX mới và `0,95 s` trên hồ sơ SwiftShader mới. Lượt này dùng giảm chuyển động và tắt bloom để tách riêng thời gian nạp cảnh. Những lần điều hướng với cache HTTP tắt vẫn dao động theo mạng và trạng thái trình duyệt. Trên RTX desktop, bật bloom lần đầu mất `278–571 ms` từ lúc yêu cầu đến khi lệnh vẽ đầu trả về, với `191–489 ms` nằm trong lần gửi khung đầu. Bật lại cùng trang mất `70–73 ms`. Mobile giả lập trên RTX lần đầu mất `255–259 ms`, bật lại `67–81 ms`. SwiftShader desktop lần đầu mất `478–501 ms`, bật lại `315–410 ms`. Một lượt SwiftShader mobile chờ addon hơn 6 giây, nên thời gian tải và chi phí của khung đầu được ghi riêng.

Phép đếm lệnh WebGL riêng trên RTX ghi 13 lời gọi `texImage2D` ở cả lần bật đầu và lần bật lại, cùng 17 và 9 lượt `linkProgram` tương ứng. Các bộ đếm xác nhận có việc dựng texture và chương trình shader, còn phần khựng đồng bộ chưa được quy toàn bộ cho một lệnh cụ thể. Một lượt đo SwiftShader mobile bật bloom bị timeout trong chuỗi dài. Bảng dùng hai lượt đo lại riêng đã hoàn tất.

**So với checkpoint 03.6.** Khám phá desktop tắt bloom đo `6,9 / 7,1 ms` trên RTX ở checkpoint và `6,9 / 7,0 ms` ở 03.7. Số lệnh vẽ mỗi khung giữ ở 46. Đẩy 12 sự kiện resize cùng kích thước từng tạo thêm 12 lượt vẽ, nay tạo 0 lượt. Khi kích thước đổi thật, canvas và camera vẫn cập nhật. Ngân sách giữ ở 60 lệnh vẽ và 60.000 tam giác cho desktop, 35 lệnh và 30.000 tam giác cho mobile. Bloom thêm 14 lượt vẽ xử lý ảnh. Mobile bật thủ công lên 44 lệnh, vượt ngân sách 9 lệnh, nên mặc định tiếp tục tắt.

**Độ ổn định.** Một lượt RTX desktop chạy `300,3 giây` với 61 chu kỳ mở/đóng Cài đặt, bật/tắt bloom, xoay và đặt lại camera. Sau khởi động, bộ đếm geometry / texture / shader program ổn định ở `15 / 3 / 16` khi tắt và `16 / 16 / 25` khi bật. Lượt kiểm đếm 31 lần hủy composer, mỗi lần giải phóng đúng một lượt cho 25 tài nguyên được theo dõi. Lỗi dựng composer giả lập vẫn giữ render trực tiếp. Thử lại nhiều lần trong cùng trang để lại một bộ điều khiển camera và một vòng render. Các số là bộ đếm tài nguyên của renderer, chưa có phép đo VRAM hoặc heap toàn tiến trình.

## Hạn chế và chương tiếp theo

- Phép thử mobile hiện dùng mô phỏng viewport và cảm ứng của Chrome. Chưa đo trên điện thoại thật, chưa kiểm năng lượng, nhiệt độ hoặc độ mượt trên phần cứng mobile.
- SwiftShader render bằng phần mềm và bloom làm nhịp khung chậm rõ trong phép thử này. CDN mất kết nối vẫn có thể chặn lần tải đầu. Nguồn cảnh báo `onboarding.js` trong Cốc Cốc chưa được xác định.
- Số đối tượng và sự kiện giải phóng giúp kiểm tra vòng đời. Chúng không đo bộ nhớ toàn tiến trình hoặc VRAM, và một lượt kiểm ngắn chỉ cho thấy hành vi trong khoảng đã quan sát.
- Phần giải phóng bloom dựa trên các trường nội bộ của đúng r187. Cần đối chiếu và chạy lại kiểm thử vòng đời nếu sau này đổi phiên bản Three.js.
- Chương **Interactive Gift** dự kiến cho người xem tìm và mở một món quà trong làng. Phần tiếp theo sẽ cần phối hợp thao tác chọn vật trong scene, focus, giảm chuyển động và trạng thái quay lại khám phá.
