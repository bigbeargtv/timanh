# TìmẢnh: website tìm ảnh bằng khuôn mặt

> **Cấu hình đang chạy:** Firebase gói Spark miễn phí (project `timanh-516115`, Firestore ở Singapore, đăng nhập bằng Google), ảnh để trên Google Drive (`storage: false`). Chỉ `linh.gametv@gmail.com` được tạo album; muốn thêm người thì thêm email vào `admins` trong `config.js` **và** vào danh sách trong `firestore.rules` (dán lại vào Firebase Console → Firestore → Rules).

Ban tổ chức tạo album và kéo thả ảnh vào. Khách mở link hoặc quét QR, chụp selfie, tải lên hoặc dán ảnh mặt rồi bấm **Lọc ảnh** để thấy mọi ảnh có mình và tải về **ảnh gốc nguyên chất lượng**.

- Website (repo này) chạy trên **GitHub Pages**, miễn phí.
- Ảnh và dữ liệu nằm trên **Firebase** (Auth + Firestore + Storage).

## Thư mục

| File | Vai trò |
|---|---|
| `index.html`, `app.js` | giao diện và toàn bộ logic |
| `config.js` | **file duy nhất cần sửa**: tên thương hiệu, cấu hình Firebase, chất lượng ảnh |
| `firestore.rules`, `storage.rules` | quyền truy cập, dán vào Firebase Console |
| `cors.json` | cho phép nút "Tải tất cả" |

## Cách lưu ảnh (chất lượng tốt nhất mà web vẫn nhanh)

Mỗi ảnh được lưu thành 3 bản:

| Bản | Kích thước | Dùng để |
|---|---|---|
| Ảnh nhỏ | 480px, WebP, ~30–50 KB | lưới ảnh, lướt rất nhanh |
| Ảnh xem | 2560px, WebP chất lượng 0.88 | xem phóng to, nét cả trên màn 2K |
| **Ảnh gốc** | giữ nguyên file, không nén lại | nút **Tải ảnh gốc** và **Tải tất cả** |

Khách chỉ tải ảnh gốc khi bấm tải về, còn lúc xem thì dùng bản nhẹ.

Muốn tải lên nhanh hơn và đỡ dung lượng, đặt `keepOriginal: false` trong `config.js`. Khi đó web chỉ lưu bản 2560px, vẫn đủ nét để in khổ A5 và đăng mạng xã hội.

## Triển khai

### 1. Firebase (khoảng 10 phút)

1. Vào https://console.firebase.google.com và tạo project.
2. **Authentication** → bật **Email/Password** → tab Users → **Add user** để tạo tài khoản ban tổ chức.
   Tab Settings → **Authorized domains** → thêm `<tên-github>.github.io` (và tên miền riêng nếu có).
3. **Firestore Database** → tạo ở vùng `asia-southeast1` → tab **Rules** → dán nội dung `firestore.rules` → Publish.
4. **Storage** → Get started (cần gói Blaze, có hạn mức miễn phí; nên đặt Budget alert) → tab **Rules** → dán `storage.rules` → Publish.
   Nếu Firebase hỏi có cho Storage đọc Firestore không, chọn **Allow**.
5. **Project settings → Your apps → Web (</>)** → copy `firebaseConfig` → dán vào `config.js` ở phần `firebase: {...}`.
6. Bật CORS cho nút tải zip: mở Google Cloud Shell (biểu tượng `>_` trên console.cloud.google.com) rồi chạy:
   ```
   echo '[{"origin":["*"],"method":["GET"],"maxAgeSeconds":3600}]' > cors.json
   gsutil cors set cors.json gs://<storageBucket>
   ```

### 2. Nhập từ Google Drive (khoảng 2 phút)

Cần một API key Google để web đọc được thư mục Drive công khai.

1. Vào https://console.cloud.google.com, chọn **đúng project Firebase** ở thanh trên cùng.
2. **APIs & Services → Library** → tìm **Google Drive API** → **Enable**.
3. **APIs & Services → Credentials → Create credentials → API key**.
4. Bấm vào key vừa tạo để giới hạn:
   - *Application restrictions*: **Websites** → thêm `https://bigbeargtv.github.io/*` (và tên miền riêng nếu có, ví dụ `https://anh.gmauthentic.pro/*`).
   - *API restrictions*: **Restrict key** → chỉ chọn **Google Drive API** → Save.
5. Dán key vào `config.js`, phần `googleApiKey: 'AIza...'`.

Cách dùng: thư mục Drive để chế độ **Bất kỳ ai có đường liên kết đều xem được**. Vào trang quản trị album → tab **Tải ảnh lên** → dán link thư mục → **Nhập từ Drive**.
- Web đọc cả thư mục con và tải trước vài ảnh để mạng và bộ quét chạy song song.
- Web chỉ lưu bản xem lên Firebase. **Ảnh gốc vẫn nằm trên Drive**, khách bấm "Tải ảnh gốc" là lấy thẳng từ Drive.
- Thợ ảnh thêm ảnh mới thì dán lại link, ảnh đã có tự bỏ qua.
- Nếu một ảnh bị xóa khỏi Drive, nút tải của ảnh đó sẽ trả về bản 2560px thay cho ảnh gốc.

### 3. GitHub Pages

1. Đẩy repo này lên GitHub, kèm `config.js` đã có cấu hình Firebase.
2. **Settings → Pages** → Source: *Deploy from a branch* → `main` / `/ (root)` → Save.
3. Vài phút sau web chạy ở `https://<tên-github>.github.io/<tên-repo>/`.
4. Tên miền riêng: **Custom domain** → nhập, ví dụ `anh.gmauthentic.pro` → thêm bản ghi DNS `CNAME anh → <tên-github>.github.io` → bật **Enforce HTTPS**.

`firebaseConfig` nằm công khai trong repo là bình thường. Khóa web của Firebase vốn được thiết kế để công khai, còn việc bảo vệ dữ liệu là do rules.

### Chạy thử trên máy (không cần Firebase)

Để `firebase: null` trong `config.js`, rồi chạy `python -m http.server 8080` trong thư mục repo và mở http://localhost:8080. Ở chế độ này dữ liệu chỉ lưu trong trình duyệt của máy đó.

## Cách dùng

**Ban tổ chức**
- **Ban tổ chức** → **Tạo album** → kéo thả cả thư mục ảnh.
- Web xử lý song song và có thanh tiến độ. Đứt mạng thì chọn lại thư mục, ảnh đã có sẽ tự bỏ qua.
- **Chia sẻ**: link, mã QR (tải PNG để in), mẫu thông báo xin đồng ý.
- **Ảnh** → **Lọc theo khuôn mặt** → **Chọn** → **Xóa**: dùng khi có người yêu cầu gỡ ảnh.
- **Cài đặt**: hạn xóa dữ liệu, liên hệ, **Xóa dữ liệu mặt**, **Xóa album**.

**Khách**
- Chụp selfie / Tải ảnh lên / Dán ảnh (Ctrl+V) / kéo thả.
- Ảnh có nhiều người thì bấm vào đúng khuôn mặt. Bấm **+** để thêm 1–2 ảnh khác của mình.
- Chọn độ khớp Rộng / Chuẩn / Chặt → **Lọc ảnh** → xem, **Tải ảnh gốc** hoặc **Tải tất cả**.

## Bộ nhận diện khuôn mặt

- **Dò mặt:** SSD MobileNet (face-api), quét cả ảnh và thêm 4 vùng với ảnh đông người.
- **Căn mặt:** YuNet (OpenCV Zoo) lấy 5 điểm mốc, rồi căn mặt về khung chuẩn 112×112.
- **Nhận dạng:** SFace (OpenCV Zoo, giấy phép Apache-2.0), mỗi mặt là một vector 128 chiều, so bằng cosine.
- **Ngưỡng:** Rộng 0,40 / Chuẩn 0,45 / Chặt 0,52, hiệu chỉnh trên ảnh sự kiện thật.
- **Mở rộng truy vấn:** sau lần lọc đầu, web lấy thêm những ảnh chắc chắn là người đó làm mẫu, để tìm được cả góc mặt nghiêng và ánh sáng khác.
- Album quét bằng bộ cũ sẽ hiện nút **Xóa để nhập lại**.

## Hiệu năng

- Thư viện và model nhận diện tải từ CDN jsDelivr, phiên bản cố định. Trang chủ không tải thư viện nhận diện. Thư viện chỉ được tải khi cần, và từ lần thứ hai lấy từ bộ nhớ trình duyệt.
- Lọc: vài mili-giây cho hàng nghìn ảnh. Dữ liệu mặt nén còn 128 byte mỗi mặt và gom theo khối, nên mở album 1.000 ảnh chỉ tốn vài lượt đọc Firestore.
- Tải lên (ước tính): laptop có card đồ họa xử lý khoảng 60–150 ảnh/phút. Khi bật lưu ảnh gốc, tốc độ còn phụ thuộc mạng: 500 ảnh × 8 MB là khoảng 4 GB, mất ~11 phút với mạng upload 50 Mbps.

## Riêng tư và pháp lý

- Ảnh khách dùng để tìm chỉ được xử lý trên trình duyệt của họ, không gửi lên máy chủ.
- Dãy số đặc trưng khuôn mặt lưu trên Firebase vẫn là dữ liệu sinh trắc học. Web chưa tự xóa khi hết hạn (việc đó cần thêm Cloud Functions). Danh sách album sẽ báo "Hết hạn" để anh vào Cài đặt → **Xóa dữ liệu mặt**.
- Album chỉ mở được bằng link chứa mã ngẫu nhiên 20 ký tự. Ai có link đều lọc được ảnh của bất kỳ ai trong album, nên chỉ gửi link cho người tham dự.
- Nếu mở dịch vụ cho người ngoài hoặc thu tiền, nên hỏi luật sư về Luật Bảo vệ dữ liệu cá nhân 2025 trước.
