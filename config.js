// ============================================================
//  CẤU HÌNH WEBSITE — chỉ cần sửa file này
// ============================================================
window.APP_CONFIG = {
  // Tên thương hiệu hiển thị trên web
  appName: 'TìmẢnh',
  tagline: 'Tìm ảnh của bạn bằng khuôn mặt',

  // Cấu hình Firebase (Firebase Console → Project settings → Your apps → Web app).
  // Đặt firebase: null thì web chạy "chế độ thử": dữ liệu chỉ lưu trong trình duyệt của máy đang dùng.
  firebase: {
    apiKey: "AIzaSyDdDbiUepQ7CD_aA1LDWJY4EY0HYaEJyGI",
    authDomain: "timanh-516115.firebaseapp.com",
    projectId: "timanh-516115",
    storageBucket: "timanh-516115.firebasestorage.app",
    messagingSenderId: "942049831127",
    appId: "1:942049831127:web:5cec8aa0dd535023466892"
  },
  // false = bản miễn phí: ảnh để trên Google Drive, không dùng Firebase Storage (không cần gắn thẻ)
  storage: false,
  // Tài khoản Google được tạo album (chữ thường). Để trống [] thì ai đăng nhập cũng tạo được.
  admins: ['linh.gametv@gmail.com'],

  // API key Google để nhập ảnh từ link thư mục Google Drive (chỉ chạy trên bigbeargtv.github.io, chỉ gọi Google Drive API)
  googleApiKey: 'AIzaSyBDx7tCIWKDEPJJaDcXz8pnbCNMi9RT45k',

  // Cho phép người lạ tự đăng ký tài khoản ban tổ chức (false = chỉ tạo tài khoản trong Firebase Console)
  allowSignup: false,

  // Thông tin liên hệ mặc định khi khách muốn gỡ ảnh
  defaultContact: '',

  // Số ngày giữ dữ liệu nhận diện mặc định cho album mới
  defaultRetentionDays: 30,

  // Chất lượng ảnh
  keepOriginal: true,   // true = lưu thêm ảnh gốc nguyên chất lượng để khách tải về (tốn thời gian tải lên và dung lượng hơn)
                        // false = chỉ lưu ảnh xem 2560px, tải lên nhanh gấp nhiều lần
  maxSide: 2560,        // cạnh dài ảnh xem trên web (px) — nét trên cả màn hình 2K
  quality: 0.88,        // chất lượng ảnh xem (WebP, tự lùi về JPEG nếu trình duyệt không hỗ trợ)
  thumbSide: 480,       // ảnh nhỏ trong lưới (~40 KB/ảnh nên lướt rất nhanh)
  thumbQuality: 0.78,
  uploadConcurrency: 4, // số ảnh tải lên cùng lúc

  // Thư viện + model nhận diện tải từ CDN jsDelivr (nhanh, được trình duyệt cache lại)
  faceApiUrl: 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js',
  modelUrl: 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model',
};
