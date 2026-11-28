// ============================================================
//  CẤU HÌNH WEBSITE — chỉ cần sửa file này
// ============================================================
window.APP_CONFIG = {
  // Tên thương hiệu hiển thị trên web
  appName: 'TìmẢnh',
  tagline: 'Tìm ảnh của bạn bằng khuôn mặt',

  // Dán cấu hình Firebase vào đây (Firebase Console → Project settings → Your apps → Web app).
  // Để null thì web chạy ở "chế độ thử": dữ liệu chỉ lưu trong trình duyệt của máy đang dùng.
  firebase: null,
  /* Ví dụ:
  firebase: {
    apiKey: "AIza...",
    authDomain: "ten-du-an.firebaseapp.com",
    projectId: "ten-du-an",
    storageBucket: "ten-du-an.firebasestorage.app",
    appId: "1:123:web:abc"
  },
  */

  // API key Google để nhập ảnh từ link thư mục Google Drive (xem README, mục "Nhập từ Google Drive").
  // Để trống thì chỉ dùng cách kéo thả ảnh.
  googleApiKey: 'AIzaSyBDx7tCIWKDEPJJaDcXz8pnbCNMi9RT45k', // chỉ chạy trên bigbeargtv.github.io, chỉ gọi Google Drive API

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
