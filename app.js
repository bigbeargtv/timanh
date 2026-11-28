// TìmẢnh — tìm ảnh bằng khuôn mặt. Một trang, chạy với Firebase hoặc chế độ thử (IndexedDB).
const CONF = Object.assign({ appName: 'TìmẢnh', firebase: null, allowSignup: false, defaultContact: '', defaultRetentionDays: 30,
  googleApiKey: '', keepOriginal: true, maxSide: 2560, quality: 0.88, thumbSide: 480, thumbQuality: 0.78, uploadConcurrency: 4, faceApiUrl: 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js', modelUrl: 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model', ortUrl: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/', sfaceUrl: 'https://huggingface.co/opencv/face_recognition_sface/resolve/main/face_recognition_sface_2021dec.onnx', yunetUrl: 'https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx' }, window.APP_CONFIG || {});
// Ngưỡng độ giống (cosine) cho bộ nhận diện SFace — hiệu chỉnh trên ảnh sự kiện thật
const LEVELS = { wide: 0.40, normal: 0.45, strict: 0.52 };
const FACE_MODEL = 'sface1';
const LEVEL_NAMES = { wide: 'Rộng', normal: 'Chuẩn', strict: 'Chặt' };
const CHUNK_BYTES = 600000, CHUNK_MAX = 400, MIN_FACE = 22;

/* ---------------- tiện ích ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nf = n => Number(n || 0).toLocaleString('vi-VN');
const today = () => new Date().toISOString().slice(0, 10);
const addDays = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const fmtDate = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
const fmtDur = s => s < 60 ? `${Math.max(1, Math.round(s))} giây` : s < 3600 ? `${Math.round(s / 60)} phút` : `${(s / 3600).toFixed(1)} giờ`;
const rid = (n = 20) => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map(x => a[x % a.length]).join(''); };
const baseName = n => (n || 'anh').replace(/\.[^.]+$/, '');
const natSort = (a, b) => a.n.localeCompare(b.n, 'vi', { numeric: true, sensitivity: 'base' });

const I = {
  cam: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.3l1.3-2h5.8l1.3 2h1.3A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
  up: '<path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  paste: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 11h6M9 15h4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  dl: '<path d="M12 4v12m0 0-4.5-4.5M12 16l4.5-4.5M4 20h16"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  img: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/>',
  folder: '<path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.3 3 7.9 7 9.5 4-1.6 7-5.2 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  zap: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.8c1.6.7 2.7 2.2 3 4.7"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  scan: '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/><circle cx="12" cy="10.5" r="2.5"/><path d="M7.8 16.5c.8-1.7 2.3-2.6 4.2-2.6s3.4.9 4.2 2.6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
};
const ic = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

function toast(msg, bad = false, ms = 3200) {
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), ms); return t;
}
function busyToast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = '<span class="spin"></span><span></span>';
  t.lastChild.textContent = msg; $('#toasts').append(t);
  return { set: m => (t.lastChild.textContent = m), done: () => t.remove() };
}
function modal(html, onMount) {
  return new Promise(resolve => {
    const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`;
    const close = v => { ov.remove(); document.removeEventListener('keydown', key); resolve(v); };
    const key = e => { if (e.key === 'Escape') close(null); };
    ov.addEventListener('click', e => { if (e.target === ov) close(null); });
    document.addEventListener('keydown', key); document.body.append(ov);
    onMount?.(ov.firstChild, close);
  });
}
function confirmBox(title, text, okText = 'Đồng ý', danger = false) {
  return modal(`<h3>${esc(title)}</h3><p class="mute">${esc(text)}</p><div class="acts"><button class="btn" data-x>Hủy</button><button class="btn ${danger ? 'dark' : 'pri'}" data-ok>${esc(okText)}</button></div>`,
    (d, close) => { $('[data-x]', d).onclick = () => close(false); $('[data-ok]', d).onclick = () => close(true); $('[data-ok]', d).focus(); });
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Đã sao chép'); }
  catch { const ta = document.createElement('textarea'); ta.value = t; document.body.append(ta); ta.select(); try { document.execCommand('copy'); toast('Đã sao chép'); } catch { toast('Không sao chép được, hãy chọn và copy thủ công', true); } ta.remove(); }
}
function saveBlob(blob, name) {
  const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
async function sha(str) {
  const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
  return [...new Uint8Array(b)].slice(0, 9).map(x => x.toString(16).padStart(2, '0')).join('');
}
async function retry(fn, n = 3) { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= n - 1) throw e; await sleep(600 * 2 ** i); } } }

/* ---------------- backend: chế độ thử (IndexedDB) ---------------- */
function LocalBackend() {
  let dbp; const urls = new Map();
  const db = () => dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('timanh', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const run = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction(store, mode); const q = fn(tx.objectStore(store)); tx.oncomplete = () => res(q?.result); tx.onerror = () => rej(tx.error); }); };
  const get = k => run('docs', 'readonly', s => s.get(k));
  const put = (k, v) => run('docs', 'readwrite', s => s.put(v, k));
  const range = p => IDBKeyRange.bound(p, p + '￿');
  const user = { uid: 'demo', email: 'Chế độ thử' };
  return {
    mode: 'local', user,
    onAuth(cb) { cb(user); }, async login() { return user; }, async signup() { return user; }, async logout() {},
    async listMyAlbums() { const d = await db(); return new Promise(res => { const out = []; const tx = d.transaction('docs'); const r = tx.objectStore('docs').openCursor(range('albums/')); r.onsuccess = () => { const c = r.result; if (!c) return res(out); if (!c.key.includes('/chunks/')) out.push(c.value); c.continue(); }; }); },
    getAlbum: id => get('albums/' + id),
    async createAlbum(a) { await put('albums/' + a.id, a); return a; },
    async saveAlbum(id, patch) { const a = await get('albums/' + id); await put('albums/' + id, { ...a, ...patch }); },
    async bumpAlbum(id, d) { const a = await get('albums/' + id); for (const k in d) a[k] = (a[k] || 0) + d[k]; await put('albums/' + id, a); },
    async getChunks(id) { const d = await db(); return new Promise(res => { const out = []; const tx = d.transaction('docs'); const r = tx.objectStore('docs').openCursor(range(`albums/${id}/chunks/`)); r.onsuccess = () => { const c = r.result; if (!c) return res(out); out.push({ id: c.key.split('/').pop(), p: c.value.p || [] }); c.continue(); }; }); },
    async appendEntries(id, cid, entries) { const k = `albums/${id}/chunks/${cid}`; const c = (await get(k)) || { p: [] }; c.p.push(...entries); await put(k, c); },
    writeChunk: (id, cid, p) => put(`albums/${id}/chunks/${cid}`, { p }),
    async deleteAlbum(id) { await run('docs', 'readwrite', s => s.delete(range(`albums/${id}`))); await run('files', 'readwrite', s => s.delete(range(`albums/${id}/`))); },
    putFile: (path, blob) => run('files', 'readwrite', s => s.put(blob, path)),
    async fileUrl(path) { if (urls.has(path)) return urls.get(path); const b = await run('files', 'readonly', s => s.get(path)); if (!b) return ''; const u = URL.createObjectURL(b); urls.set(path, u); return u; },
    async fileBlob(path) { return run('files', 'readonly', s => s.get(path)); },
    async deleteFile(path) { urls.delete(path); await run('files', 'readwrite', s => s.delete(path)); },
  };
}

/* ---------------- backend: Firebase ---------------- */
async function FirebaseBackend(cfg) {
  const v = '10.12.2', base = `https://www.gstatic.com/firebasejs/${v}/`;
  const [A, U, F, S] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js', 'firebase-storage.js'].map(f => import(base + f)));
  const app = A.initializeApp(cfg), auth = U.getAuth(app), db = F.getFirestore(app), st = S.getStorage(app);
  const bucket = cfg.storageBucket;
  const be = {
    mode: 'firebase', user: null,
    onAuth(cb) { U.onAuthStateChanged(auth, u => { be.user = u; cb(u); }); },
    login: (e, p) => U.signInWithEmailAndPassword(auth, e, p),
    signup: (e, p) => U.createUserWithEmailAndPassword(auth, e, p),
    logout: () => U.signOut(auth),
    async listMyAlbums() { const q = F.query(F.collection(db, 'albums'), F.where('owner', '==', auth.currentUser.uid)); return (await F.getDocs(q)).docs.map(d => d.data()); },
    async getAlbum(id) { const s = await F.getDoc(F.doc(db, 'albums', id)); return s.exists() ? s.data() : null; },
    async createAlbum(a) { await F.setDoc(F.doc(db, 'albums', a.id), a); return a; },
    saveAlbum: (id, patch) => F.updateDoc(F.doc(db, 'albums', id), patch),
    bumpAlbum(id, d) { const p = {}; for (const k in d) p[k] = F.increment(d[k]); return F.updateDoc(F.doc(db, 'albums', id), p); },
    async getChunks(id) { const s = await F.getDocs(F.collection(db, 'albums', id, 'chunks')); return s.docs.map(d => ({ id: d.id, p: d.data().p || [] })).sort((a, b) => a.id.localeCompare(b.id)); },
    appendEntries: (id, cid, entries) => F.setDoc(F.doc(db, 'albums', id, 'chunks', cid), { p: F.arrayUnion(...entries) }, { merge: true }),
    writeChunk: (id, cid, p) => F.setDoc(F.doc(db, 'albums', id, 'chunks', cid), { p }),
    async deleteAlbum(id) {
      const walk = async r => { const l = await S.listAll(r); for (let i = 0; i < l.items.length; i += 12) await Promise.all(l.items.slice(i, i + 12).map(x => S.deleteObject(x).catch(() => {}))); for (const p of l.prefixes) await walk(p); };
      await walk(S.ref(st, `albums/${id}`));
      const cs = await F.getDocs(F.collection(db, 'albums', id, 'chunks')); await Promise.all(cs.docs.map(d => F.deleteDoc(d.ref)));
      await F.deleteDoc(F.doc(db, 'albums', id));
    },
    putFile: (path, blob) => S.uploadBytes(S.ref(st, path), blob, { contentType: blob.type || 'image/jpeg', cacheControl: 'public,max-age=31536000,immutable' }),
    async fileUrl(path) { return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media`; },
    async fileBlob(path) { const r = await fetch(await be.fileUrl(path)); if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); },
    deleteFile: path => S.deleteObject(S.ref(st, path)).catch(() => {}),
  };
  return be;
}
const authMsg = e => ({ 'auth/invalid-credential': 'Sai email hoặc mật khẩu', 'auth/wrong-password': 'Sai mật khẩu', 'auth/user-not-found': 'Không có tài khoản này', 'auth/too-many-requests': 'Thử quá nhiều lần, đợi một lát', 'auth/email-already-in-use': 'Email đã được dùng', 'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự', 'auth/invalid-email': 'Email không hợp lệ' }[e?.code] || e?.message || 'Có lỗi xảy ra');

/* ---------------- tải thư viện khi cần (trang chủ nhẹ, mở nhanh) ---------------- */
const scripts = {};
const loadScript = src => scripts[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = () => { delete scripts[src]; rej(new Error('Không tải được ' + src)); }; document.head.append(s); });
// Lưu model nhận diện vào Cache Storage: lần sau mở trang là có ngay, không tải lại 12 MB
const MODEL_CACHE = 'timanh-models-v1';
if (window.caches) {
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (!url.includes('/models/') && !url.startsWith(CONF.modelUrl)) return nativeFetch(input, init);
    try { const c = await caches.open(MODEL_CACHE); const hit = await c.match(url); if (hit) return hit; const r = await nativeFetch(input, init); if (r.ok) c.put(url, r.clone()).catch(() => {}); return r; }
    catch { return nativeFetch(input, init); }
  };
}

/* ---------------- nhận diện khuôn mặt ---------------- */
let modelsP = null, modelsReady = false;
function ensureModels(onMsg) {
  return modelsP ||= (async () => {
    await loadScript(CONF.faceApiUrl);
    if (!window.faceapi) throw new Error('Không tải được thư viện nhận diện');
    const fa = window.faceapi;
    try { await fa.tf.setBackend('webgl'); } catch {}
    await fa.tf.ready();
    onMsg?.('Đang tải bộ nhận diện…');
    await Promise.all([fa.nets.ssdMobilenetv1.loadFromUri(CONF.modelUrl), ensureSFace(), ensureYuNet()]);
    modelsReady = true; return fa;
  })().catch(e => { modelsP = null; throw e; });
}
// SFace (OpenCV Zoo, Apache-2.0): bộ trích đặc trưng khuôn mặt mạnh hơn nhiều so với face-api, nhất là với khuôn mặt châu Á
async function cachedBytes(url) {
  try { const c = await caches.open(MODEL_CACHE); let r = await c.match(url); if (!r) { r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); await c.put(url, r.clone()); } return await r.arrayBuffer(); }
  catch { const r = await fetch(url); if (!r.ok) throw new Error('Không tải được bộ nhận diện'); return r.arrayBuffer(); }
}
let ortP = null, sfaceP = null, yunetP = null;
const ensureOrt = () => ortP ||= loadScript(CONF.ortUrl + 'ort.wasm.min.js').then(() => {
  ort.env.wasm.wasmPaths = CONF.ortUrl;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
}).catch(e => { ortP = null; throw e; });
const session = url => ensureOrt().then(async () => ort.InferenceSession.create(await cachedBytes(url), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }));
function ensureSFace() { return sfaceP ||= session(CONF.sfaceUrl).catch(e => { sfaceP = null; throw e; }); }
function ensureYuNet() { return yunetP ||= session(CONF.yunetUrl).catch(e => { yunetP = null; throw e; }); }
// YuNet (OpenCV Zoo) chạy trên vùng quanh mỗi khuôn mặt: lấy 5 điểm mốc chính xác để căn mặt cho SFace,
// đồng thời loại các vùng không phải mặt người mà bộ dò đầu tiên nhận nhầm
const yuCv = document.createElement('canvas'); yuCv.width = yuCv.height = 640;
const yuCtx = yuCv.getContext('2d', { willReadFrequently: true });
async function yunetRefine(src, f) {
  const side = 2.2 * Math.max(f.w, f.h), x0 = f.x + f.w / 2 - side / 2, y0 = f.y + f.h / 2 - side / 2, k = 640 / side;
  yuCtx.setTransform(1, 0, 0, 1, 0, 0); yuCtx.fillStyle = '#000'; yuCtx.fillRect(0, 0, 640, 640);
  yuCtx.imageSmoothingQuality = 'high'; yuCtx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); yuCtx.drawImage(src, 0, 0);
  const px = yuCtx.getImageData(0, 0, 640, 640).data, n = 640 * 640, x = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { x[i] = px[i * 4 + 2]; x[n + i] = px[i * 4 + 1]; x[2 * n + i] = px[i * 4]; } // BGR như OpenCV
  const sess = await ensureYuNet(), o = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 640, 640]) });
  let best = null;
  for (const st of [8, 16, 32]) {
    const cols = 640 / st, cls = o['cls_' + st].data, obj = o['obj_' + st].data, bb = o['bbox_' + st].data, kp = o['kps_' + st].data;
    for (let i = 0; i < cls.length; i++) {
      const sc = Math.sqrt(Math.min(1, Math.max(0, cls[i])) * Math.min(1, Math.max(0, obj[i]))); if (sc < 0.5) continue;
      const r = Math.floor(i / cols), c = i % cols, cx = (c + bb[i * 4]) * st, cy = (r + bb[i * 4 + 1]) * st;
      const dc = Math.hypot(cx - 320, cy - 320); // mặt gần tâm vùng cắt nhất (chính là mặt đang xét)
      if (dc > 160) continue;
      const val = sc - dc / 1000;
      if (!best || val > best.v) best = { v: val, s: sc, pts: [0, 1, 2, 3, 4].map(j => [(kp[i * 10 + 2 * j] + c) * st / k + x0, (kp[i * 10 + 2 * j + 1] + r) * st / k + y0]) };
    }
  }
  return best;
}
// căn mặt về khung 112×112 theo 5 điểm chuẩn ArcFace (mắt, mũi, khóe miệng) rồi lấy vector 128 chiều đã chuẩn hóa
const ARC_DST = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
const alignCv = document.createElement('canvas'); alignCv.width = alignCv.height = 112;
const alignCtx = alignCv.getContext('2d', { willReadFrequently: true });
async function sfaceEmbed(src, pts) {
  let ms = [0, 0], md = [0, 0];
  for (let i = 0; i < 5; i++) { ms[0] += pts[i][0] / 5; ms[1] += pts[i][1] / 5; md[0] += ARC_DST[i][0] / 5; md[1] += ARC_DST[i][1] / 5; }
  let a = 0, b = 0, v = 0;
  for (let i = 0; i < 5; i++) { const sx = pts[i][0] - ms[0], sy = pts[i][1] - ms[1], dx = ARC_DST[i][0] - md[0], dy = ARC_DST[i][1] - md[1]; a += sx * dx + sy * dy; b += sx * dy - sy * dx; v += sx * sx + sy * sy; }
  const p = a / v, q = b / v, tx = md[0] - (p * ms[0] - q * ms[1]), ty = md[1] - (q * ms[0] + p * ms[1]);
  alignCtx.setTransform(1, 0, 0, 1, 0, 0); alignCtx.fillStyle = '#000'; alignCtx.fillRect(0, 0, 112, 112);
  alignCtx.imageSmoothingEnabled = true; alignCtx.imageSmoothingQuality = 'high';
  alignCtx.setTransform(p, q, -q, p, tx, ty); alignCtx.drawImage(src, 0, 0);
  const px = alignCtx.getImageData(0, 0, 112, 112).data, n = 112 * 112, x = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { x[i] = px[i * 4]; x[n + i] = px[i * 4 + 1]; x[2 * n + i] = px[i * 4 + 2]; }
  const sess = await ensureSFace();
  const out = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 112, 112]) });
  const e = out[sess.outputNames[0]].data; let nn = 0; for (let i = 0; i < 128; i++) nn += e[i] * e[i]; nn = Math.sqrt(nn) || 1;
  const d = new Float32Array(128); for (let i = 0; i < 128; i++) d[i] = e[i] / nn; return d;
}

async function loadBitmap(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    const u = URL.createObjectURL(file); const img = new Image(); img.src = u;
    try { await img.decode(); return img; } catch { throw new Error(/hei[cf]/i.test(file.name) ? 'Ảnh HEIC chưa hỗ trợ trên trình duyệt này, hãy xuất sang JPG' : 'Không đọc được ảnh'); }
    finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  }
}
function drawScaled(src, maxSide) {
  const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
  const s = Math.min(1, maxSide / Math.max(w0, h0)); const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w0 * s)); c.height = Math.max(1, Math.round(h0 * s));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c;
}
const toBlob = (c, q, type = 'image/jpeg') => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Không nén được ảnh')), type, q));
let webpOK; // WebP nhẹ hơn JPEG ~30% cùng chất lượng; Safari cũ không mã hóa được thì dùng JPEG
async function toWeb(c, q) { if (webpOK !== false) { const b = await toBlob(c, q, 'image/webp'); if (b.type === 'image/webp') { webpOK = true; return b; } webpOK = false; } return toBlob(c, q); }
function overlap(a, b) {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const i = ix * iy; return Math.max(i / (a.w * a.h + b.w * b.h - i), i / Math.min(a.w * a.h, b.w * b.h) - 0.25);
}
// Quét cả ảnh, ảnh lớn quét thêm 4 vùng chồng nhau để bắt mặt nhỏ trong ảnh đông người
async function detectFaces(canvas) {
  const fa = await ensureModels(); const W = canvas.width, H = canvas.height;
  const opt = new fa.SsdMobilenetv1Options({ minConfidence: 0.5, maxResults: 200 });
  const regions = [[0, 0, W, H]];
  if (Math.max(W, H) > 1100) { const tw = Math.round(W * 0.6), th = Math.round(H * 0.6); for (const x of [0, W - tw]) for (const y of [0, H - th]) regions.push([x, y, tw, th]); }
  const all = [];
  for (const [x, y, w, h] of regions) {
    // ảnh chân dung / mặt to: quét toàn ảnh là đủ, bỏ qua quét từng vùng cho nhanh
    if (w !== W && all.length && Math.min(...all.map(f => f.w)) > W * 0.07) break;
    let src = canvas;
    if (w !== W || h !== H) { src = document.createElement('canvas'); src.width = w; src.height = h; src.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, w, h); }
    const res = await fa.detectAllFaces(src, opt);
    for (const r of res) { const b = r.box; all.push({ x: b.x + x, y: b.y + y, w: b.width, h: b.height, s: r.score }); }
  }
  all.sort((a, b) => b.s - a.s); const keep = [];
  for (const f of all) if (f.w >= MIN_FACE && f.h >= MIN_FACE && !keep.some(k => overlap(k, f) > 0.4)) keep.push(f);
  const out = [];
  for (const f of keep) { const y = await yunetRefine(canvas, f); if (!y) continue; f.pts = y.pts; f.d = await sfaceEmbed(canvas, f.pts); out.push(f); }
  return out;
}
function encD(d) { let s = ''; for (let i = 0; i < 128; i++) s += String.fromCharCode((Math.max(-127, Math.min(127, Math.round(d[i] * 256))) + 256) & 255); return btoa(s); }
function decD(b64, out, off) { const s = atob(b64); for (let i = 0; i < 128; i++) { let v = s.charCodeAt(i); if (v > 127) v -= 256; out[off + i] = v / 256; } }
const r4 = v => Math.round(v * 1e4) / 1e4;
const faceEntries = (faces, W, H) => faces.map(f => ({ b: [r4(f.x / W), r4(f.y / H), r4(f.w / W), r4(f.h / H)], d: encD(f.d) }));

/* ---------------- chỉ mục album ---------------- */
class AlbumIndex {
  constructor(id) { this.id = id; this.photos = []; this.byId = new Map(); this.chunks = new Map(); this.dirty = true; }
  async load() {
    const cs = await backend.getChunks(this.id);
    this.photos = []; this.byId.clear(); this.chunks.clear();
    for (const c of cs) { this.chunks.set(c.id, { size: 0, count: 0 }); for (const e of c.p) this._add(e, c.id); }
    this.dirty = true; return this;
  }
  _add(e, cid, count = true) { if (this.byId.has(e.i)) return; const p = { ...e, c: cid }; this.photos.push(p); this.byId.set(e.i, p); if (!count) return; const ch = this.chunks.get(cid) || { size: 0, count: 0 }; ch.size += JSON.stringify(e).length; ch.count++; this.chunks.set(cid, ch); }
  addEntries(entries, cid) { for (const e of entries) this._add(e, cid, false); this.dirty = true; }
  chunkFor(size) {
    const ids = [...this.chunks.keys()].sort(); let cid = ids[ids.length - 1];
    const ch = cid && this.chunks.get(cid);
    if (!ch || ch.size + size > CHUNK_BYTES || ch.count >= CHUNK_MAX) { cid = 'c' + String(ids.length).padStart(4, '0'); this.chunks.set(cid, { size: 0, count: 0 }); }
    const c = this.chunks.get(cid); c.size += size; c.count++; return cid;
  }
  get faceCount() { return this.photos.reduce((s, p) => s + (p.f?.length || 0), 0); }
  get stale() { return this.photos.filter(p => p.m !== FACE_MODEL); } // ảnh quét bằng bộ nhận diện cũ
  build() {
    if (!this.dirty) return; const fs = p => p.m === FACE_MODEL ? p.f || [] : [];
    const n = this.photos.reduce((s, p) => s + fs(p).length, 0);
    this.M = new Float32Array(n * 128); this.f2p = new Int32Array(n); let k = 0;
    this.photos.forEach((p, pi) => fs(p).forEach(f => { decD(f.d, this.M, k * 128); this.f2p[k++] = pi; }));
    this.dirty = false;
  }
  // độ giống lớn nhất của từng khuôn mặt trong album với danh sách mặt cần tìm
  _sims(qs) {
    const M = this.M, n = this.f2p.length, out = new Float32Array(n).fill(-1);
    for (let k = 0; k < n; k++) { const o = k * 128; let best = -1; for (const q of qs) { let s = 0; for (let i = 0; i < 128; i++) s += M[o + i] * q[i]; if (s > best) best = s; } out[k] = best; }
    return out;
  }
  search(queries, thr) {
    this.build(); const n = this.f2p.length; if (!n) return [];
    let sims = this._sims(queries);
    // mở rộng truy vấn: lấy thêm những ảnh chắc chắn là người đó (rất giống) làm mẫu,
    // để bắt được các góc mặt, ánh sáng khác mà một tấm selfie không có
    const strong = [...sims.keys()].filter(k => sims[k] >= Math.max(thr + 0.14, 0.58)).sort((a, b) => sims[b] - sims[a]).slice(0, 12);
    if (strong.length) {
      const extra = this._sims(strong.map(k => this.M.subarray(k * 128, k * 128 + 128)));
      sims = sims.map((v, k) => Math.max(v, extra[k] - 0.04));
    }
    const best = new Float32Array(this.photos.length).fill(-1);
    for (let k = 0; k < n; k++) { const pi = this.f2p[k]; if (sims[k] > best[pi]) best[pi] = sims[k]; }
    const out = []; this.photos.forEach((p, i) => { if (best[i] >= thr) out.push({ p, s: best[i] }); });
    return out.sort((a, b) => b.s - a.s).map(x => x.p);
  }
  async remove(ids) {
    const del = new Set(ids), byChunk = new Map(); let faces = 0;
    for (const p of this.photos) if (del.has(p.i)) { byChunk.set(p.c, true); faces += p.f?.length || 0; }
    for (const cid of byChunk.keys()) await backend.writeChunk(this.id, cid, this.photos.filter(p => p.c === cid && !del.has(p.i)).map(strip));
    await Promise.all(ids.flatMap(i => [backend.deleteFile(fpath(this.id, i)), backend.deleteFile(tpath(this.id, i)), backend.deleteFile(opath(this.id, i))]));
    this.photos = this.photos.filter(p => !del.has(p.i)); ids.forEach(i => this.byId.delete(i)); this.dirty = true;
    await backend.bumpAlbum(this.id, { photoCount: -ids.length, faceCount: -faces });
  }
  // quét lại các ảnh của bộ nhận diện cũ ngay từ ảnh xem đã lưu (không cần tải lại từ Drive / máy)
  async rescan(onProg) {
    const list = this.stale, touched = new Set(); let done = 0, delta = 0, failed = 0;
    const flush = async () => { for (const cid of touched) await retry(() => backend.writeChunk(this.id, cid, this.photos.filter(p => p.c === cid).map(strip))); touched.clear(); };
    await ensureModels();
    for (const p of list) {
      try {
        const bmp = await loadBitmap(await backend.fileBlob(fpath(this.id, p.i))); const c = drawScaled(bmp, CONF.maxSide); bmp.close?.();
        const fs = faceEntries(await detectFaces(c), c.width, c.height);
        delta += fs.length - (p.f?.length || 0); p.f = fs; p.m = FACE_MODEL; touched.add(p.c);
      } catch { failed++; }
      this.dirty = true; onProg?.(++done, list.length);
      if (done % 15 === 0) await flush();
    }
    await flush(); if (delta) await backend.bumpAlbum(this.id, { faceCount: delta });
    return { done, failed };
  }
  async wipeFaces() {
    for (const cid of this.chunks.keys()) await backend.writeChunk(this.id, cid, this.photos.filter(p => p.c === cid).map(p => ({ ...strip(p), f: [] })));
    this.photos.forEach(p => (p.f = [])); this.dirty = true;
  }
}
const strip = ({ c, ...e }) => e;
// t = ảnh nhỏ cho lưới, f = ảnh xem (2560px), o = ảnh gốc nguyên chất lượng để tải về
const fpath = (a, i) => `albums/${a}/f/${i}`, tpath = (a, i) => `albums/${a}/t/${i}`, opath = (a, i) => `albums/${a}/o/${i}`;
const extOf = (blob, name) => ({ 'image/webp': '.webp', 'image/png': '.png', 'image/jpeg': '.jpg' }[blob?.type] || (name?.match(/\.[^.]+$/)?.[0] || '.jpg'));

/* ---------------- tải ảnh lên: nén + quét + đẩy song song ---------------- */
/* ---------------- Google Drive (thư mục chia sẻ công khai) ---------------- */
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const driveFolderId = s => (s.match(/\/folders\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/) || s.trim().match(/^([\w-]{20,})$/) || [])[1];
async function driveFetch(url) {
  const r = await fetch(url);
  if (r.ok) return r;
  let msg = 'HTTP ' + r.status; try { msg = (await r.json()).error?.message || msg; } catch {}
  if (r.status === 404) msg = 'Không thấy thư mục. Kiểm tra link và chế độ "Bất kỳ ai có đường liên kết"';
  else if (r.status === 403 && /API key|has not been used|disabled|referer/i.test(msg)) msg = 'API key Google chưa đúng hoặc chưa bật Google Drive API (xem README)';
  throw new Error(msg);
}
async function driveList(folderId, onCount) {
  const out = [], queue = [[folderId, '']], key = encodeURIComponent(CONF.googleApiKey);
  while (queue.length) {
    const [fid, prefix] = queue.shift(); let token = '';
    do {
      const q = encodeURIComponent(`'${fid}' in parents and trashed = false`);
      const url = `${DRIVE}?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,size,modifiedTime)&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${key}${token ? '&pageToken=' + token : ''}`;
      const j = await (await driveFetch(url)).json();
      for (const f of j.files || []) {
        if (f.mimeType === 'application/vnd.google-apps.folder') queue.push([f.id, prefix + f.name + '/']);
        else if (/^image\//.test(f.mimeType)) out.push({ drive: true, id: f.id, name: f.name, path: prefix + f.name, type: f.mimeType, size: +f.size || 0, lastModified: Date.parse(f.modifiedTime) || 0 });
      }
      onCount?.(out.length); token = j.nextPageToken || '';
    } while (token);
  }
  return out;
}
const driveMedia = async id => (await driveFetch(`${DRIVE}/${id}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(CONF.googleApiKey)}`)).blob();
const driveDl = id => `https://drive.google.com/uc?export=download&id=${id}`;
// Ảnh qua máy chủ ảnh của Google (lh3): không bị giới hạn lượt tải như Drive API, có CORS
const driveImg = (id, size = 's2560') => `https://lh3.googleusercontent.com/d/${id}=${size}`;
async function imgFetch(url) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); const b = await r.blob(); if (!/^image\//.test(b.type)) throw new Error('Không phải ảnh'); return b; }
// tải ảnh để quét: ưu tiên lh3 (đủ nét 2560px), lỗi thì thử Drive API, mỗi đường thử lại vài lần
async function driveImport(id) {
  try { return await retry(() => imgFetch(driveImg(id)), 3); }
  catch { return retry(() => driveMedia(id), 3); }
}
const itemKey = f => f.drive ? `gd|${f.id}` : `${f.name}|${f.size}|${f.lastModified}`;

class Uploader {
  constructor(album, index) { this.album = album; this.index = index; this.items = []; this.pos = 0; this.seen = new Set(); this.errors = []; this.listeners = new Set(); this.inflight = new Set(); this.reset(); this.buf = []; this.chain = Promise.resolve(); }
  reset() { this.st = { total: 0, done: 0, skipped: 0, failed: 0, faces: 0, inBytes: 0, outBytes: 0, t0: 0 }; }
  get running() { return !!this._run; }
  emit() { this.listeners.forEach(f => f()); }
  add(files) {
    const imgs = files.filter(f => f.drive || /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|avif|gif|bmp)$/i.test(f.name));
    if (!imgs.length) return toast('Không có ảnh nào hợp lệ', true);
    if (this.rescanning) return toast('Đang quét lại ảnh cũ, đợi xong rồi tải tiếp nhé', true);
    if (!this.running && this.pos >= this.items.length) { this.items = []; this.pos = 0; this.errors = []; this.reset(); }
    this.items.push(...imgs); this.st.total += imgs.length;
    if (!this.running) this._run = this.run().finally(() => { this._run = null; this.emit(); });
    this.emit();
  }
  pause(v) { this.paused = v; if (!v) this._wake?.(); this.emit(); }
  async run() {
    this.st.t0 ||= performance.now();
    try { await ensureModels(); } catch (e) { toast(e.message, true); return; }
    while (this.pos < this.items.length) {
      if (this.paused) { await new Promise(r => (this._wake = r)); continue; }
      // tải trước vài ảnh Drive để mạng và bộ quét mặt chạy song song
      for (let j = this.pos; j < Math.min(this.items.length, this.pos + 3); j++) { const it = this.items[j]; if (it.drive && !it.blobP) { it.blobP = driveImport(it.id); it.blobP.catch(() => {}); } }
      const file = this.items[this.pos++];
      try {
        const id = await sha(itemKey(file));
        if (this.index.byId.has(id) || this.seen.has(id)) { this.st.skipped++; this.emit(); continue; }
        this.seen.add(id);
        const job = await this.prepare(file, id);
        while (this.inflight.size >= CONF.uploadConcurrency) await Promise.race(this.inflight);
        const p = this.upload(job).catch(e => this.fail(file, e)).finally(() => { this.inflight.delete(p); this.emit(); });
        this.inflight.add(p);
      } catch (e) { this.fail(file, e); }
      this.emit();
    }
    await Promise.all(this.inflight); await this.flush();
    const s = this.st; toast(`Xong: ${nf(s.done)} ảnh mới${s.skipped ? `, bỏ qua ${nf(s.skipped)} ảnh trùng` : ''}${s.failed ? `, lỗi ${nf(s.failed)}` : ''}`, !!s.failed, 5000);
  }
  fail(file, e) { this.st.failed++; this.errors.push(`${file.name}: ${e?.message || e}`); }
  async prepare(item, id) {
    let file = item;
    if (item.drive) { const b = await (item.blobP || driveImport(item.id)); item.blobP = null; file = new File([b], item.name, { type: b.type || item.type, lastModified: item.lastModified }); }
    const bmp = await loadBitmap(file); const full = drawScaled(bmp, CONF.maxSide); bmp.close?.();
    const faces = await detectFaces(full);
    const [fb, tb] = await Promise.all([toWeb(full, CONF.quality), toWeb(drawScaled(full, CONF.thumbSide), CONF.thumbQuality)]);
    const W = full.width, H = full.height, ob = CONF.keepOriginal && !item.drive ? file : null;
    const entry = { i: id, n: file.name, w: W, h: H, f: faceEntries(faces, W, H) };
    if (ob) entry.o = 1;
    if (item.drive) entry.g = item.id; // ảnh gốc nằm trên Drive
    entry.m = FACE_MODEL;
    this.st.faces += entry.f.length; this.st.inBytes += file.size;
    return { id, fb, tb, ob, entry };
  }
  async upload({ id, fb, tb, ob, entry }) {
    const a = this.album.id;
    // ảnh nhỏ + ảnh xem lên trước để khách thấy ngay, ảnh gốc đi kèm
    await Promise.all([retry(() => backend.putFile(tpath(a, id), tb)), retry(() => backend.putFile(fpath(a, id), fb))]);
    if (ob) await retry(() => backend.putFile(opath(a, id), ob));
    this.st.outBytes += fb.size + tb.size + (ob?.size || 0); this.st.done++;
    if (!this.album.coverPath) { this.album.coverPath = tpath(this.album.id, id); backend.saveAlbum(this.album.id, { coverPath: this.album.coverPath }).catch(() => {}); }
    this.buf.push(entry); clearTimeout(this.timer);
    if (this.buf.length >= 25) this.flush(); else this.timer = setTimeout(() => this.flush(), 2000);
  }
  flush() {
    clearTimeout(this.timer); const batch = this.buf.splice(0); if (!batch.length) return this.chain;
    return this.chain = this.chain.then(async () => {
      const groups = new Map();
      for (const e of batch) { const cid = this.index.chunkFor(JSON.stringify(e).length); (groups.get(cid) || groups.set(cid, []).get(cid)).push(e); }
      try {
        for (const [cid, es] of groups) { await retry(() => backend.appendEntries(this.album.id, cid, es)); this.index.addEntries(es, cid); }
        await retry(() => backend.bumpAlbum(this.album.id, { photoCount: batch.length, faceCount: batch.reduce((s, e) => s + e.f.length, 0) }));
      } catch (e) { toast('Lỗi lưu chỉ mục: ' + (e.message || e), true, 6000); }
    });
  }
}
const uploaders = new Map();

/* ---------------- thành phần: lưới ảnh ---------------- */
function lazyImgs(root) {
  const io = new IntersectionObserver(es => es.forEach(async en => {
    if (!en.isIntersecting) return; io.unobserve(en.target); const im = en.target;
    im.onload = () => im.classList.add('ld'); im.src = await backend.fileUrl(im.dataset.p);
  }), { rootMargin: '400px' });
  $$('img[data-p]:not([src])', root).forEach(i => io.observe(i));
}
function Gallery(el, { albumId, items, selectable = false, onSel }) {
  let shown = 0; const sel = new Set(); const PAGE = 120;
  el.innerHTML = `<div class="gal"></div><div class="more hide"><button class="btn">Xem thêm</button></div>`;
  const gal = $('.gal', el), more = $('.more', el);
  const page = () => {
    const next = items.slice(shown, shown + PAGE);
    gal.insertAdjacentHTML('beforeend', next.map((p, k) => `<button class="ph" data-k="${shown + k}" aria-label="${esc(p.n)}"><img alt="" data-p="${esc(tpath(albumId, p.i))}"><span class="tick">${ic('check')}</span>${selectable && p.f ? `<span class="badge">${p.f.length} mặt</span>` : ''}</button>`).join(''));
    shown += next.length; more.classList.toggle('hide', shown >= items.length); lazyImgs(gal);
  };
  more.firstChild.onclick = page;
  gal.onclick = e => {
    const b = e.target.closest('.ph'); if (!b) return; const k = +b.dataset.k;
    if (el.classList.contains('sel')) { const id = items[k].i; sel.has(id) ? sel.delete(id) : sel.add(id); b.classList.toggle('on'); onSel?.(sel); }
    else Lightbox(albumId, items, k);
  };
  if (!items.length) el.innerHTML = `<div class="empty card">${ic('img')}<b>Chưa có ảnh</b></div>`; else page();
  return { sel, setSelect(v) { el.classList.toggle('sel', v); if (!v) { sel.clear(); $$('.ph.on', el).forEach(b => b.classList.remove('on')); onSel?.(sel); } },
    selectAll() { items.forEach(p => sel.add(p.i)); while (shown < items.length) page(); $$('.ph', el).forEach(b => b.classList.add('on')); onSel?.(sel); } };
}
function Lightbox(albumId, items, k) {
  const lb = document.createElement('div'); lb.className = 'lb';
  lb.innerHTML = `<div class="bar"><span class="grow tiny" data-c></span><button class="btn sm" data-dl>${ic('dl')}Tải ảnh gốc</button><button class="btn sm" data-x aria-label="Đóng">${ic('x')}</button></div>
    <div class="view"><img alt=""><button class="nv l" aria-label="Ảnh trước">‹</button><button class="nv r" aria-label="Ảnh sau">›</button></div>`;
  const img = $('img', lb);
  const show = async () => { const p = items[k]; $('[data-c]', lb).textContent = `${k + 1} / ${items.length}`; img.src = await backend.fileUrl(tpath(albumId, p.i)); const u = await backend.fileUrl(fpath(albumId, p.i)); const hi = new Image(); hi.onload = () => { if (items[k] === p) img.src = u; }; hi.src = u; };
  const go = d => { k = (k + d + items.length) % items.length; show(); };
  const close = () => { lb.remove(); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); };
  $('[data-x]', lb).onclick = close; $('.nv.l', lb).onclick = () => go(-1); $('.nv.r', lb).onclick = () => go(1);
  $('[data-dl]', lb).onclick = () => downloadOne(albumId, items[k]);
  let sx = null; img.addEventListener('touchstart', e => (sx = e.touches[0].clientX), { passive: true });
  img.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); sx = null; });
  document.addEventListener('keydown', key); document.body.append(lb); show();
}
// ảnh gốc: trên Drive (g) → trong Storage (o) → bản xem 2560px
const origBlob = (albumId, p) => p.g ? driveMedia(p.g).catch(() => imgFetch(driveImg(p.g, 's0'))).catch(() => backend.fileBlob(fpath(albumId, p.i))) : backend.fileBlob(p.o ? opath(albumId, p.i) : fpath(albumId, p.i));
const origName = (p, b) => (p.g || p.o) && !/webp/.test(b.type) ? p.n : baseName(p.n) + extOf(b);
async function downloadOne(albumId, p) {
  try { const b = await origBlob(albumId, p); saveBlob(b, origName(p, b)); }
  catch { window.open(p.g ? driveDl(p.g) : await backend.fileUrl(p.o ? opath(albumId, p.i) : fpath(albumId, p.i)), '_blank'); }
}
async function downloadZip(albumId, items, name) {
  if (items.length === 1) return downloadOne(albumId, items[0]);
  try { await loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'); } catch { return toast('Không tải được thư viện nén, thử lại sau', true); }
  const t = busyToast('Đang gom ảnh…'); const zip = new JSZip(); let n = 0; const used = new Set();
  try {
    const q = [...items]; await Promise.all(Array.from({ length: 6 }, async () => {
      while (q.length) { const p = q.shift(); const b = await origBlob(albumId, p); const nm = origName(p, b), ext = nm.match(/\.[^.]+$/)?.[0] || '.jpg'; let fn = baseName(nm) + ext; while (used.has(fn)) fn = baseName(fn) + '_1' + ext; used.add(fn); zip.file(fn, b); t.set(`Đang gom ảnh ${++n}/${items.length}…`); }
    }));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' }, m => t.set(`Đang nén ${Math.round(m.percent)}%…`));
    saveBlob(blob, `${name || 'anh'}.zip`);
  } catch (e) { toast('Không tải được: ' + (e.message || e) + '. Hãy tải từng ảnh.', true, 6000); }
  t.done();
}

/* ---------------- thành phần: chọn khuôn mặt (chụp / tải / dán / kéo thả) ---------------- */
function openCamera() {
  return modal(`<h3>Chụp selfie</h3><div class="cam"><video playsinline autoplay muted></video></div><p class="tiny mute">Nhìn thẳng, đủ sáng, không đeo kính râm hay khẩu trang.</p><div class="acts"><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>${ic('cam')}Chụp</button></div>`, async (d, close) => {
    const v = $('video', d); let stream;
    const stop = () => stream?.getTracks().forEach(t => t.stop());
    $('[data-x]', d).onclick = () => { stop(); close(null); };
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false }); v.srcObject = stream; }
    catch { stop(); close('fallback'); return; }
    $('[data-ok]', d).onclick = async () => { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); stop(); close(await toBlob(c, 0.92)); };
  });
}
function FaceFinder(el, { onReady, buttonText = 'Lọc ảnh', compact = false }) {
  const queries = []; let level = 'normal', cur = null;
  el.innerHTML = `<div class="in">
    <div class="pick" tabindex="0">
      <div class="opts" data-empty>
        ${ic('scan', 'ic')}<b style="font-size:18px">Đưa ảnh khuôn mặt vào đây</b>
        <div class="row" style="justify-content:center">
          <button class="btn pri" data-cam>${ic('cam')}Chụp selfie</button>
          <button class="btn" data-file>${ic('up')}Tải ảnh lên</button>
          <button class="btn" data-paste>${ic('paste')}Dán ảnh</button>
        </div>
        <span class="tiny mute">hoặc kéo thả ảnh vào khung · nhấn Ctrl+V để dán</span>
      </div>
      <div data-stage class="hide" style="display:grid;gap:12px;justify-items:center"></div>
    </div>
    <div class="ctrl">
      ${compact ? '' : '<div><h2>Tìm ảnh của bạn</h2><p class="mute" style="margin-top:8px">Dùng một ảnh rõ mặt. Nếu ảnh có nhiều người, bấm vào khuôn mặt cần tìm.</p></div>'}
      <div><div class="lbl">Khuôn mặt cần tìm</div><div class="qlist" data-q></div><p class="tiny mute" data-qhint style="margin-top:8px">Chưa có. Thêm 2–3 ảnh khác nhau của cùng một người để tìm chính xác hơn.</p></div>
      <div><div class="lbl">Độ khớp</div><div class="seg" data-lv>${Object.keys(LEVELS).map(k => `<button data-k="${k}" class="${k === level ? 'on' : ''}">${LEVEL_NAMES[k]}</button>`).join('')}</div>
        <p class="tiny mute" style="margin-top:6px">Rộng: ra nhiều ảnh hơn, có thể lẫn người giống. Chặt: chỉ ảnh rất khớp.</p></div>
      <button class="btn pri big" data-go disabled>${ic('search')}${esc(buttonText)}</button>
    </div></div>
    <input type="file" accept="image/*" hidden data-in><input type="file" accept="image/*" capture="user" hidden data-incap>`;
  const pick = $('.pick', el), stage = $('[data-stage]', el), empty = $('[data-empty]', el), go = $('[data-go]', el);
  const fin = $('[data-in]', el), fcap = $('[data-incap]', el);
  const renderQ = () => {
    $('[data-q]', el).innerHTML = queries.map((q, i) => `<div class="qface"><img alt="" src="${q.thumb}"><button data-rm="${i}" aria-label="Bỏ">×</button></div>`).join('') + (queries.length ? `<button class="qadd" data-add aria-label="Thêm ảnh khác">+</button>` : '');
    const qh = $('[data-qhint]', el); qh.classList.toggle('hide', queries.length > 1);
    qh.textContent = queries.length ? 'Mẹo: bấm + để thêm 1–2 ảnh khác của cùng người, kết quả sẽ chính xác hơn.' : 'Chưa có. Chụp selfie, tải lên hoặc dán một ảnh rõ mặt.';
    go.disabled = !queries.length;
  };
  const faceThumb = (canvas, f) => { const c = document.createElement('canvas'); c.width = c.height = 112; const m = f.w * 0.35; c.getContext('2d').drawImage(canvas, f.x - m, f.y - m, f.w + 2 * m, f.h + 2 * m, 0, 0, 112, 112); return c.toDataURL('image/jpeg', 0.8); };
  async function useBlob(blob) {
    if (!blob) return;
    empty.classList.add('hide'); stage.classList.remove('hide');
    const url = URL.createObjectURL(blob);
    stage.innerHTML = `<div class="stage"><img alt="Ảnh đã chọn" src="${url}"><div class="scanline"></div></div><span class="small mute row"><span class="spin"></span>${modelsReady ? 'Đang tìm khuôn mặt…' : 'Đang tải bộ nhận diện (lần đầu khoảng 45 MB, lần sau có ngay)…'}</span>`;
    try {
      const bmp = await loadBitmap(blob); const canvas = drawScaled(bmp, 1600); bmp.close?.();
      const faces = await detectFaces(canvas);
      if (!faces.length) { stage.innerHTML = `<div class="stage"><img alt="" src="${url}"></div><b>Không thấy khuôn mặt rõ</b><span class="small mute">Thử ảnh chính diện, đủ sáng hơn.</span><button class="btn sm" data-again>Chọn ảnh khác</button>`; return; }
      faces.sort((a, b) => b.w * b.h - a.w * a.h);
      cur = { canvas, faces, sel: 0, qi: queries.length };
      queries.push({ d: faces[0].d, thumb: faceThumb(canvas, faces[0]) });
      const W = canvas.width, H = canvas.height;
      stage.innerHTML = `<div class="stage"><img alt="" src="${url}">${faces.map((f, i) => `<button class="fbox ${i ? '' : 'on'}" data-f="${i}" aria-label="Khuôn mặt ${i + 1}" style="left:${f.x / W * 100}%;top:${f.y / H * 100}%;width:${f.w / W * 100}%;height:${f.h / H * 100}%"></button>`).join('')}</div>
        <span class="small mute">${faces.length > 1 ? `Thấy ${faces.length} khuôn mặt, bấm vào mặt cần tìm` : 'Đã nhận diện khuôn mặt'}</span><button class="btn sm ghost" data-again>Chọn ảnh khác</button>`;
      renderQ(); onReady?.('face');
    } catch (e) { stage.innerHTML = `<b>${esc(e.message || 'Lỗi')}</b><button class="btn sm" data-again>Chọn ảnh khác</button>`; }
  }
  stage.onclick = e => {
    const fb = e.target.closest('.fbox');
    if (fb && cur) { const i = +fb.dataset.f; cur.sel = i; $$('.fbox', stage).forEach(b => b.classList.toggle('on', b === fb)); queries[cur.qi] = { d: cur.faces[i].d, thumb: faceThumb(cur.canvas, cur.faces[i]) }; renderQ(); return; }
    if (e.target.closest('[data-again]')) fin.click();
  };
  $('[data-q]', el).onclick = e => {
    const rm = e.target.closest('[data-rm]'); if (rm) { const i = +rm.dataset.rm; queries.splice(i, 1); if (cur && cur.qi === i) cur = null; else if (cur && cur.qi > i) cur.qi--; renderQ(); if (!queries.length) { stage.classList.add('hide'); empty.classList.remove('hide'); } return; }
    if (e.target.closest('[data-add]')) fin.click();
  };
  $('[data-lv]', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; level = b.dataset.k; $$('[data-lv] button', el).forEach(x => x.classList.toggle('on', x === b)); };
  $('[data-file]', el).onclick = () => fin.click();
  $('[data-cam]', el).onclick = async () => { const r = await openCamera(); if (r === 'fallback') fcap.click(); else useBlob(r); };
  $('[data-paste]', el).onclick = async () => {
    try { const items = await navigator.clipboard.read(); for (const it of items) { const t = it.types.find(x => x.startsWith('image/')); if (t) return useBlob(await it.getType(t)); } toast('Bộ nhớ tạm không có ảnh'); }
    catch { toast('Nhấn Ctrl+V (hoặc giữ và chọn Dán) để dán ảnh'); }
  };
  fin.onchange = () => { useBlob(fin.files[0]); fin.value = ''; };
  fcap.onchange = () => { useBlob(fcap.files[0]); fcap.value = ''; };
  ['dragenter', 'dragover'].forEach(t => pick.addEventListener(t, e => { e.preventDefault(); pick.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => pick.addEventListener(t, e => { e.preventDefault(); pick.classList.remove('over'); }));
  pick.addEventListener('drop', e => { const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/')); if (f) useBlob(f); });
  const onPaste = e => { if (!document.body.contains(el)) return document.removeEventListener('paste', onPaste); if (e.target.closest?.('input,textarea')) return; const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); useBlob(f); } };
  document.addEventListener('paste', onPaste);
  ensureModels().catch(() => {});
  return { onGo(fn) { go.onclick = () => fn(queries.map(q => q.d), LEVELS[level]); }, get count() { return queries.length; } };
}

/* ---------------- giao diện ---------------- */
const app = () => $('#app');
let backend, currentUser = null, authReady;

function sheetSVG() {
  const cells = []; const tones = ['#d9d4cc', '#c9d3d6', '#e3d6c8', '#cfd6cb', '#d8cfd8', '#d4d9e0'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = 10 + c * 96, y = 10 + r * 96, t = tones[(r * 4 + c * 3) % tones.length], hit = r === 1 && c === 2, ppl = (r + c) % 3 === 0 ? 2 : 1;
    let g = `<rect x="${x}" y="${y}" width="88" height="88" rx="10" fill="${t}"/>`;
    for (let k = 0; k < ppl; k++) { const cx = x + (ppl === 1 ? 44 : 28 + k * 32), s = ppl === 1 ? 1 : .72; g += `<circle cx="${cx}" cy="${y + 40 * (ppl === 1 ? 1 : 1.12)}" r="${14 * s}" fill="#fff" opacity=".85"/><path d="M${cx - 24 * s} ${y + 88} q0 -${30 * s} ${24 * s} -${30 * s} t${24 * s} ${30 * s}z" fill="#fff" opacity=".85"/>`; }
    if (hit) g += `<g stroke="#ff5b2e" stroke-width="5" fill="none" stroke-linecap="round"><path d="M${x - 6} ${y + 16}v-22h22M${x + 72} ${y - 6}h22v22M${x + 94} ${y + 72}v22h-22M${x + 16} ${y + 94}h-22v-22"/></g><circle cx="${x + 84}" cy="${y + 4}" r="15" fill="#ff5b2e"/><path d="m${x + 77} ${y + 4} 5 5 9-9" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    else if ((r * 7 + c * 5) % 4 === 0) g += `<rect x="${x}" y="${y}" width="88" height="88" rx="10" fill="var(--bg)" opacity=".55"/>`;
    cells.push(g);
  }
  return `<svg viewBox="0 0 400 400" role="img" aria-label="Lưới ảnh, khung quét khóa vào một khuôn mặt">${cells.join('')}</svg>`;
}
function viewHome() {
  app().innerHTML = `<section class="wrap hero">
    <div><h1>Chụp một tấm selfie, thấy ngay mọi ảnh có bạn</h1>
      <p class="lead">Hàng nghìn ảnh sự kiện, không cần lướt tìm. ${esc(CONF.appName)} nhận ra bạn và lọc đúng những tấm có mặt bạn trong vài giây.</p>
      <form class="opener" data-open><input class="inp" placeholder="Dán link album, hoặc link Google Drive" aria-label="Link album hoặc link Google Drive"><button class="btn pri big">Mở album</button></form>
      <p class="tiny mute" style="margin-top:10px">Ban tổ chức? <a href="#admin">Tạo album và tải ảnh lên</a></p></div>
    <div class="sheet">${sheetSVG()}</div></section>
  <section class="band" style="background:var(--bg2)"><div class="wrap"><h2>Ba bước, dưới một phút</h2>
    <div class="steps">
      <div class="card step"><b>${ic('qr')}</b><h3>Quét mã QR</h3><p>Ban tổ chức dán mã ở sự kiện hoặc gửi link vào nhóm chat.</p></div>
      <div class="card step"><b>${ic('cam')}</b><h3>Chụp hoặc dán ảnh mặt</h3><p>Selfie, tải ảnh có sẵn, hay dán thẳng từ bộ nhớ tạm đều được.</p></div>
      <div class="card step"><b>${ic('dl')}</b><h3>Tải ảnh của bạn</h3><p>Xem, tải từng tấm hoặc tải cả bộ một lần.</p></div>
    </div></div></section>
  <section class="band darkband"><div class="wrap"><h2>Dành cho ban tổ chức và nhiếp ảnh gia</h2>
    <div class="feat">
      <div>${ic('zap')}<h3>Tải lên rất nhanh</h3><p class="mute">Kéo cả thư mục vào. Ảnh được nén ngay trên máy, quét mặt và đẩy lên song song, mất mạng thì chạy tiếp.</p></div>
      <div>${ic('users')}<h3>Bắt cả mặt nhỏ</h3><p class="mute">Ảnh đông người được quét thêm từng vùng để không sót những khuôn mặt ở xa.</p></div>
      <div>${ic('shield')}<h3>Tôn trọng riêng tư</h3><p class="mute">Ảnh selfie của khách chỉ xử lý trên điện thoại họ, không gửi đi. Có hạn xóa dữ liệu nhận diện.</p></div>
      <div>${ic('qr')}<h3>Chia sẻ bằng QR</h3><p class="mute">Mỗi album một link riêng khó đoán, kèm mã QR in được và mẫu thông báo xin đồng ý.</p></div>
    </div></div></section>
  <footer class="foot"><div class="wrap row"><span class="grow">© ${new Date().getFullYear()} ${esc(CONF.appName)}</span><a href="#admin">Ban tổ chức</a></div></footer>`;
  $('[data-open]').onsubmit = e => { e.preventDefault(); const v = $('[data-open] input').value.trim();
    if (/(drive|docs)\.google\.com/.test(v) || /^[\w-]{25,}$/.test(v) && !/^[A-Za-z0-9]{20}$/.test(v)) {
      try { sessionStorage.setItem('pendingDrive', v); } catch {}
      toast('Đây là link Google Drive. Tạo album để nhập ảnh từ thư mục này', false, 5000); location.hash = 'admin'; return;
    } const m = v.match(/#a-([A-Za-z0-9]+)/) || v.match(/^([A-Za-z0-9]{8,})$/); if (m) location.hash = 'a-' + m[1]; else toast('Link hoặc mã album không hợp lệ', true); };
}

async function needUser() { await authReady; if (currentUser) return true; viewLogin(); return false; }
function viewLogin() {
  app().innerHTML = `<section class="wrap band" style="display:grid;place-items:center;min-height:70vh"><form class="card pad form" style="width:min(420px,100%)" data-f>
    <div><h2>Ban tổ chức</h2><p class="mute" style="margin-top:6px">Đăng nhập để tạo album và tải ảnh lên.</p></div>
    <div class="field"><label for="em">Email</label><input class="inp" id="em" type="email" autocomplete="email" required></div>
    <div class="field"><label for="pw">Mật khẩu</label><input class="inp" id="pw" type="password" autocomplete="current-password" required minlength="6"></div>
    <p class="small" style="color:var(--bad)" data-err></p>
    <button class="btn pri big">Đăng nhập</button>
    ${CONF.allowSignup ? '<button type="button" class="btn ghost" data-su>Chưa có tài khoản? Đăng ký</button>' : ''}
  </form></section>`;
  const f = $('[data-f]'), err = $('[data-err]'); let signup = false;
  $('[data-su]')?.addEventListener('click', () => { signup = !signup; $('button.pri', f).textContent = signup ? 'Tạo tài khoản' : 'Đăng nhập'; $('[data-su]').textContent = signup ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'; });
  f.onsubmit = async e => { e.preventDefault(); err.textContent = ''; const b = $('button.pri', f); b.disabled = true;
    try { await (signup ? backend.signup : backend.login)($('#em').value.trim(), $('#pw').value); } catch (x) { err.textContent = authMsg(x); } b.disabled = false; };
}

async function viewDashboard() {
  if (!await needUser()) return;
  app().innerHTML = `<section class="wrap"><div class="pagehead"><div class="grow"><h1 style="font-size:32px">Album của bạn</h1><p class="mute small" style="margin-top:4px">${esc(currentUser.email || '')}</p></div>
    <button class="btn pri" data-new>${ic('plus')}Tạo album</button>${backend.mode === 'firebase' ? '<button class="btn ghost" data-out>Đăng xuất</button>' : ''}</div>
    <div data-list><div class="row mute"><span class="spin"></span>Đang tải…</div></div></section>`;
  $('[data-new]').onclick = newAlbum; $('[data-out]')?.addEventListener('click', () => backend.logout());
  try {
    let pend = null; try { pend = sessionStorage.getItem('pendingDrive'); } catch {}
    if (pend) newAlbum();
    const list = (await backend.listMyAlbums()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const el = $('[data-list]');
    if (!list.length) { el.innerHTML = `<div class="card empty">${ic('folder')}<h3>Chưa có album nào</h3><p class="mute">Tạo album cho sự kiện đầu tiên, rồi kéo thả ảnh vào.</p><button class="btn pri" data-new2>${ic('plus')}Tạo album</button></div>`; $('[data-new2]').onclick = newAlbum; return; }
    el.innerHTML = `<div class="albums">${list.map(a => { const exp = a.expiresAt && a.expiresAt < today(); return `<a class="card acard" href="#admin-${esc(a.id)}"><div class="cv" data-cv="${esc(a.coverPath || '')}">${a.coverPath ? '' : ic('img')}</div><div class="bd"><h3>${esc(a.name)}</h3><div class="row tiny mute">${a.date ? `<span>${fmtDate(a.date)}</span>·` : ''}<span>${nf(a.photoCount)} ảnh</span>·<span>${nf(a.faceCount)} khuôn mặt</span></div>${exp ? '<span class="chip bad">Hết hạn, nên xóa dữ liệu khuôn mặt</span>' : ''}</div></a>`; }).join('')}</div>`;
    $$('[data-cv]', el).forEach(async d => { if (d.dataset.cv) d.style.backgroundImage = `url("${await backend.fileUrl(d.dataset.cv)}")`; });
  } catch (e) { $('[data-list]').innerHTML = `<p style="color:var(--bad)">Không tải được danh sách: ${esc(e.message)}</p>`; }
}
function newAlbum() {
  if ($('.ov')) return;
  let pend = ''; try { pend = sessionStorage.getItem('pendingDrive') || ''; } catch {}
  modal(`<h3>Tạo album mới</h3>${pend ? '<p class="small mute">Sau khi tạo, web sẽ nhập ảnh từ link Google Drive bạn vừa dán.</p>' : ''}<form class="form" data-f>
    <div class="field"><label for="an">Tên sự kiện</label><input class="inp" id="an" required maxlength="120" placeholder="Giải pickleball mở rộng tháng 12"></div>
    <div class="form2"><div class="field"><label for="ad">Ngày diễn ra</label><input class="inp" id="ad" type="date" value="${today()}"></div>
    <div class="field"><label for="ae">Xóa dữ liệu khuôn mặt sau</label><input class="inp" id="ae" type="date" value="${addDays(CONF.defaultRetentionDays)}"></div></div>
    <div class="acts"><button type="button" class="btn" data-x>Hủy</button><button class="btn pri">Tạo album</button></div></form>`, (d, close) => {
    $('[data-x]', d).onclick = () => { try { sessionStorage.removeItem('pendingDrive'); } catch {} close(); }; $('#an', d).focus();
    $('[data-f]', d).onsubmit = async e => { e.preventDefault(); const b = $('button.pri', d); b.disabled = true;
      const a = { id: rid(), owner: currentUser.uid, name: $('#an', d).value.trim(), date: $('#ad', d).value, expiresAt: $('#ae', d).value, desc: '', contact: CONF.defaultContact, notice: '', photoCount: 0, faceCount: 0, coverPath: '', createdAt: Date.now(), driveUrl: pend };
      try { await backend.createAlbum(a); try { sessionStorage.removeItem('pendingDrive'); if (pend) sessionStorage.setItem('autoDrive', a.id); } catch {} close(); location.hash = 'admin-' + a.id; } catch (x) { toast('Không tạo được: ' + x.message, true); b.disabled = false; } };
  });
}
const albumUrl = id => `${location.origin}${location.pathname}#a-${id}`;
const noticeText = a => a.notice || `📸 Về hình ảnh tại sự kiện "${a.name}"
Ban tổ chức dùng tính năng nhận diện khuôn mặt để mỗi người dễ tìm ảnh của mình: chụp selfie hoặc tải một ảnh rõ mặt, hệ thống sẽ lọc ra những ảnh có bạn.
• Ảnh bạn dùng để tìm chỉ được xử lý trên thiết bị của bạn, không gửi lên máy chủ và không được lưu lại.
• Dữ liệu nhận diện của album sẽ được xóa${a.expiresAt ? ' sau ngày ' + fmtDate(a.expiresAt) : ' khi hết hạn'}.
• Nếu bạn không muốn ảnh của mình có trong album, hãy liên hệ ban tổ chức${a.contact ? ' (' + a.contact + ')' : ''} để được gỡ.`;

async function viewAlbumAdmin(id, tab = 'up') {
  if (!await needUser()) return;
  app().innerHTML = `<section class="wrap band"><div class="row mute"><span class="spin"></span>Đang tải album…</div></section>`;
  let album; try { album = await backend.getAlbum(id); } catch (e) { album = null; }
  if (!album || album.owner !== currentUser.uid) { app().innerHTML = `<section class="wrap band"><div class="card empty"><h3>Không tìm thấy album hoặc bạn không có quyền</h3><a class="btn" href="#admin">Về danh sách</a></div></section>`; return; }
  let up = uploaders.get(id); if (!up) { const index = await new AlbumIndex(id).load(); up = new Uploader(album, index); uploaders.set(id, up); } else up.album = album;
  const index = up.index;
  app().innerHTML = `<section class="wrap"><div class="pagehead"><div class="grow"><a href="#admin" class="tiny mute row" style="text-decoration:none;gap:4px">${ic('back').replace('<svg', '<svg width="16" height="16"')}Album của bạn</a><h1 style="font-size:32px;margin-top:6px" data-title>${esc(album.name)}</h1><div class="row tiny mute" style="margin-top:6px" data-meta></div></div>
    <a class="btn" href="#a-${esc(id)}" target="_blank" rel="noopener">${ic('ext')}Trang của khách</a><button class="btn pri" data-share>${ic('qr')}Chia sẻ</button></div>
    <div class="tabs" role="tablist">${[['up', 'Tải ảnh lên'], ['ph', 'Ảnh'], ['sh', 'Chia sẻ'], ['st', 'Cài đặt']].map(([k, t]) => `<button data-t="${k}" role="tab">${t}</button>`).join('')}</div>
    <div data-body style="padding-bottom:56px"></div></section>`;
  const meta = () => { $('[data-meta]').innerHTML = `${album.date ? `<span>${fmtDate(album.date)}</span>·` : ''}<span>${nf(index.photos.length)} ảnh</span>·<span>${nf(index.faceCount)} khuôn mặt</span>${album.expiresAt ? `·<span>Xóa dữ liệu mặt sau ${fmtDate(album.expiresAt)}</span>` : ''}`; };
  meta();
  const body = $('[data-body]');
  const show = t => { tab = t; $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); up.listeners.clear(); ({ up: tabUpload, ph: tabPhotos, sh: tabShare, st: tabSettings })[t](); };
  $('.tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.t); };
  $('[data-share]').onclick = () => show('sh');

  function tabUpload() {
    body.innerHTML = `<div class="drop" data-drop>${ic('up', 'ic')}<h3>Kéo thả ảnh hoặc cả thư mục vào đây</h3>
      <p class="mute small">JPG, PNG, WEBP. ${CONF.keepOriginal ? 'Giữ nguyên ảnh gốc để khách tải về, web dùng bản nhẹ để xem cho nhanh.' : `Ảnh được nén còn ${CONF.maxSide}px trước khi tải lên.`} Ảnh đã có sẽ tự bỏ qua.</p>
      <div class="row" style="justify-content:center"><button class="btn pri" data-pf>${ic('img')}Chọn ảnh</button><button class="btn" data-pd>${ic('folder')}Chọn thư mục</button></div></div>
      <input type="file" accept="image/*" multiple hidden data-if><input type="file" webkitdirectory multiple hidden data-id>
      ${index.stale.length ? `<div class="card pad" style="margin-top:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;border-color:var(--acc)"><div class="grow"><b data-rsh>${nf(index.stale.length)} ảnh cần quét lại bằng bộ nhận diện mới</b><p class="small mute" data-rsp>Web quét lại ngay từ ảnh đã lưu, không cần tải lại. Trong lúc quét, khách vẫn tìm được trong những ảnh đã xong.</p></div><button class="btn pri" data-rescan>Quét lại</button></div>` : ''}
      <form class="card pad" data-gd style="margin-top:16px;display:grid;gap:10px">
        <div><h3>Hoặc dán link thư mục Google Drive</h3><p class="mute small" style="margin-top:4px">Thư mục để chế độ “Bất kỳ ai có đường liên kết”. Ảnh gốc giữ nguyên trên Drive, web chỉ lưu bản xem nên nhập nhanh hơn nhiều. Thợ ảnh thêm ảnh mới thì dán lại, ảnh đã có tự bỏ qua.</p></div>
        <div class="row"><input class="inp grow" placeholder="https://drive.google.com/drive/folders/..." aria-label="Link thư mục Google Drive" value="${esc(album.driveUrl || '')}"><button class="btn pri">${ic('link')}Nhập từ Drive</button></div>
        <p class="small" data-gdmsg></p></form>
      <div data-prog class="card pad hide" style="margin-top:20px">
        <div class="row"><h3 class="grow" data-ph></h3><button class="btn sm" data-pause></button></div>
        <div class="prog" style="margin-top:14px"><i></i></div>
        <div class="stats"><div class="card stat"><b data-s="done">0</b><span>đã tải lên</span></div><div class="card stat"><b data-s="faces">0</b><span>khuôn mặt</span></div><div class="card stat"><b data-s="speed">–</b><span>ảnh mỗi phút</span></div><div class="card stat"><b data-s="eta">–</b><span>còn lại</span></div></div>
        <p class="tiny mute" data-sub></p><div class="errs" data-errs></div></div>`;
    const fi = $('[data-if]', body), fd = $('[data-id]', body), drop = $('[data-drop]', body);
    $('[data-pf]', body).onclick = () => fi.click(); $('[data-pd]', body).onclick = () => fd.click();
    fi.onchange = () => { up.add([...fi.files]); fi.value = ''; }; fd.onchange = () => { up.add([...fd.files]); fd.value = ''; };
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', async e => { const files = await filesFromDrop(e.dataTransfer); up.add(files); });
    $('[data-pause]', body).onclick = () => up.pause(!up.paused);
    const startRescan = async () => {
      if (up.running || up.rescanning) return;
      up.rescanning = true; const b = $('[data-rescan]', body); if (b) b.disabled = true;
      const t0 = performance.now();
      try {
        const r = await index.rescan((d, n) => {
          const h = $('[data-rsh]', body), p = $('[data-rsp]', body); if (!h) return;
          const el = (performance.now() - t0) / 1000;
          h.textContent = `Đang quét lại ${nf(d)} / ${nf(n)} ảnh…`; p.textContent = d < n ? `Còn khoảng ${fmtDur((n - d) * el / d)}. Đừng đóng trang.` : 'Đang lưu…';
        });
        toast(`Đã quét lại ${nf(r.done - r.failed)} ảnh${r.failed ? `, lỗi ${r.failed}` : ''}`, !!r.failed, 5000);
      } catch (x) { toast('Lỗi khi quét lại: ' + (x.message || x), true, 6000); }
      up.rescanning = false; meta(); if (document.body.contains(body) && tab === 'up') tabUpload();
    };
    $('[data-rescan]', body)?.addEventListener('click', startRescan);
    if (index.stale.length && !up.rescanning && !up.running) startRescan(); // tự quét lại, ban tổ chức không phải làm gì
    $('[data-gd]', body).onsubmit = async e => {
      e.preventDefault(); const msg = $('[data-gdmsg]', body), btn = $('[data-gd] button', body), link = $('[data-gd] input', body).value.trim();
      if (up.rescanning) { msg.textContent = 'Đang quét lại ảnh cũ, đợi xong rồi nhập tiếp nhé.'; return; }
      const fid = driveFolderId(link); msg.style.color = '';
      if (!CONF.googleApiKey) { msg.style.color = 'var(--bad)'; msg.textContent = 'Chưa có googleApiKey trong config.js. Xem mục "Nhập từ Google Drive" trong README.'; return; }
      if (!fid) { msg.style.color = 'var(--bad)'; msg.textContent = 'Link chưa đúng. Hãy dán link thư mục dạng drive.google.com/drive/folders/…'; return; }
      btn.disabled = true; msg.textContent = 'Đang đọc thư mục…';
      try {
        const all = await driveList(fid, n => (msg.textContent = `Đang đọc thư mục… thấy ${nf(n)} ảnh`));
        const keys = await Promise.all(all.map(f => sha(itemKey(f))));
        const fresh = all.filter((f, k) => !index.byId.has(keys[k]) && !up.seen.has(keys[k]));
        msg.textContent = `Thấy ${nf(all.length)} ảnh${all.length - fresh.length ? `, ${nf(all.length - fresh.length)} ảnh đã có` : ''}.${fresh.length ? ' Bắt đầu nhập…' : ' Không có ảnh mới.'}`;
        if (fresh.length) up.add(fresh);
        if (link !== album.driveUrl) { album.driveUrl = link; backend.saveAlbum(id, { driveUrl: link }).catch(() => {}); }
      } catch (x) { msg.style.color = 'var(--bad)'; msg.textContent = x.message || String(x); }
      btn.disabled = false;
    };
    let auto = null; try { auto = sessionStorage.getItem('autoDrive'); sessionStorage.removeItem('autoDrive'); } catch {}
    if (auto === id && album.driveUrl) $('[data-gd]', body).requestSubmit();
    const render = () => {
      const s = up.st, box = $('[data-prog]', body); if (!box) return; if (!s.total) { box.classList.add('hide'); return; } box.classList.remove('hide');
      const fin = s.done + s.skipped + s.failed, el = (performance.now() - s.t0) / 1000, rate = (s.done + s.skipped) / Math.max(el, 1);
      $('[data-ph]', box).textContent = up.running ? (up.paused ? 'Đã tạm dừng' : `Đang xử lý ${nf(fin)} / ${nf(s.total)} ảnh`) : `Hoàn tất ${nf(fin)} / ${nf(s.total)} ảnh`;
      $('.prog i', box).style.width = (fin / s.total * 100) + '%';
      $('[data-s=done]', box).textContent = nf(s.done); $('[data-s=faces]', box).textContent = nf(s.faces);
      $('[data-s=speed]', box).textContent = s.done ? nf(Math.round(rate * 60)) : '–';
      $('[data-s=eta]', box).textContent = up.running && rate > 0 && fin ? fmtDur((s.total - fin) / rate) : '–';
      $('[data-pause]', box).textContent = up.paused ? 'Tiếp tục' : 'Tạm dừng'; $('[data-pause]', box).classList.toggle('hide', !up.running);
      $('[data-sub]', box).textContent = `${s.skipped ? `Bỏ qua ${nf(s.skipped)} ảnh trùng. ` : ''}${s.outBytes ? `Đã tải lên ${(s.outBytes / 1048576).toFixed(0)} MB. ` : ''}${up.running ? 'Có thể chuyển tab khác, việc tải vẫn chạy. Đừng đóng trang.' : ''}`;
      $('[data-errs]', box).innerHTML = up.errors.slice(-50).map(x => `<div>${esc(x)}</div>`).join('');
      meta();
    };
    up.listeners.add(render); render();
  }

  function tabPhotos() {
    let items = [...index.photos].sort(natSort), filtered = null, g;
    body.innerHTML = `<div class="row" style="margin-bottom:16px"><div class="grow row" data-info></div>
      <button class="btn sm" data-ff>${ic('scan')}Lọc theo khuôn mặt</button><button class="btn sm" data-sm>Chọn</button>
      <button class="btn sm hide" data-all>Chọn tất cả</button><button class="btn sm danger hide" data-del>${ic('trash')}Xóa</button></div><div data-g></div>`;
    const info = () => $('[data-info]', body).innerHTML = filtered ? `<span class="chip acc">Đang lọc: ${nf(filtered.length)} ảnh</span><button class="btn sm ghost" data-clr>Bỏ lọc</button>` : `<span class="mute small">${nf(items.length)} ảnh. Lọc theo khuôn mặt để gỡ ảnh của người không đồng ý.</span>`;
    const draw = () => { info(); g = Gallery($('[data-g]', body), { albumId: id, items: filtered || items, selectable: true, onSel: s => { const d = $('[data-del]', body); d.innerHTML = `${ic('trash')}Xóa ${s.size || ''}`; d.disabled = !s.size; } }); sel(false); };
    let selecting = false;
    const sel = v => { selecting = v; g.setSelect(v); $('[data-sm]', body).textContent = v ? 'Xong' : 'Chọn'; $('[data-del]', body).classList.toggle('hide', !v); $('[data-all]', body).classList.toggle('hide', !v); };
    body.onclick = async e => {
      if (e.target.closest('[data-sm]')) sel(!selecting);
      if (e.target.closest('[data-all]')) g.selectAll();
      if (e.target.closest('[data-clr]')) { filtered = null; draw(); }
      if (e.target.closest('[data-ff]')) {
        const res = await modal(`<h3>Lọc theo khuôn mặt</h3><div data-ffw></div><div class="acts"><button class="btn" data-x>Đóng</button></div>`, (d, close) => {
          d.style.width = 'min(880px,100%)'; $('[data-x]', d).onclick = () => close(null);
          const ff = FaceFinder($('[data-ffw]', d), { compact: true, buttonText: 'Lọc' }); $('.in', d).style.cssText = 'display:grid;gap:20px';
          ff.onGo((qs, thr) => close(index.search(qs, thr)));
        });
        if (res) { filtered = res.sort(natSort); draw(); if (!res.length) toast('Không có ảnh khớp'); }
      }
      if (e.target.closest('[data-del]')) {
        const ids = [...g.sel]; if (!ids.length) return;
        if (!await confirmBox(`Xóa ${ids.length} ảnh?`, 'Ảnh và dữ liệu khuôn mặt của các ảnh này sẽ bị xóa vĩnh viễn, không khôi phục được.', 'Xóa vĩnh viễn', true)) return;
        const t = busyToast('Đang xóa…');
        try { await index.remove(ids); if (ids.includes(album.coverPath?.split('/').pop())) { album.coverPath = index.photos[0] ? tpath(id, index.photos[0].i) : ''; await backend.saveAlbum(id, { coverPath: album.coverPath }); }
          items = [...index.photos].sort(natSort); if (filtered) filtered = filtered.filter(p => index.byId.has(p.i)); draw(); meta(); toast(`Đã xóa ${ids.length} ảnh`); }
        catch (x) { toast('Lỗi khi xóa: ' + x.message, true); } t.done();
      }
    };
    draw();
  }

  function tabShare() {
    const url = albumUrl(id);
    body.innerHTML = `<div class="share"><div style="display:grid;gap:20px">
      <div class="card pad" style="display:grid;gap:12px"><h3>Link album</h3><p class="mute small">Link chứa mã ngẫu nhiên khó đoán. Chỉ ai có link mới mở được.</p>
        <div class="row"><input class="inp grow" readonly value="${esc(url)}" aria-label="Link album"><button class="btn pri" data-cp>${ic('link')}Sao chép</button></div></div>
      <div class="card pad" style="display:grid;gap:12px"><h3>Thông báo xin đồng ý</h3><p class="mute small">Chèn vào form đăng ký hoặc gửi kèm link. Khách cũng thấy đoạn này trên trang album.</p>
        <textarea class="inp" readonly rows="9" data-nt>${esc(noticeText(album))}</textarea><div><button class="btn" data-cpn>Sao chép thông báo</button></div></div></div>
      <div class="card qr"><h3>Mã QR</h3><canvas data-qr width="220" height="220"></canvas><p class="tiny mute">In ra dán tại sự kiện, hoặc gửi vào nhóm chat.</p><button class="btn" data-dq>${ic('dl')}Tải mã QR</button></div></div>`;
    $('[data-cp]', body).onclick = () => copyText(url); $('[data-cpn]', body).onclick = () => copyText(noticeText(album));
    const cv = $('[data-qr]', body);
    const drawQR = async () => { await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'); const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), m = 4, s = Math.floor(880 / (n + 2 * m)); cv.width = cv.height = s * (n + 2 * m); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#111'; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect((c + m) * s, (r + m) * s, s, s); };
    drawQR();
    $('[data-dq]', body).onclick = () => cv.toBlob(b => saveBlob(b, `QR-${album.name}.png`));
  }

  function tabSettings() {
    body.innerHTML = `<form class="form" data-f>
      <div class="field"><label for="sn">Tên sự kiện</label><input class="inp" id="sn" required maxlength="120" value="${esc(album.name)}"></div>
      <div class="form2"><div class="field"><label for="sd">Ngày diễn ra</label><input class="inp" id="sd" type="date" value="${esc(album.date || '')}"></div>
        <div class="field"><label for="se">Xóa dữ liệu khuôn mặt sau ngày</label><input class="inp" id="se" type="date" value="${esc(album.expiresAt || '')}"></div></div>
      <div class="field"><label for="sc">Liên hệ khi khách muốn gỡ ảnh</label><input class="inp" id="sc" maxlength="160" placeholder="Zalo 09xx xxx xxx" value="${esc(album.contact || '')}"></div>
      <div class="field"><label for="sx">Lời nhắn cho khách (tùy chọn)</label><input class="inp" id="sx" maxlength="240" value="${esc(album.desc || '')}" placeholder="Cảm ơn mọi người đã tham gia!"></div>
      <div class="field"><label for="so">Thông báo riêng tư (để trống dùng mẫu mặc định)</label><textarea class="inp" id="so" rows="6" placeholder="${esc(noticeText({ ...album, notice: '' }))}">${esc(album.notice || '')}</textarea></div>
      <div><button class="btn pri">Lưu thay đổi</button></div></form>
      <div class="card pad danger" style="margin-top:36px;display:grid;gap:14px;max-width:640px"><h3>Vùng nguy hiểm</h3>
        <div class="row"><div class="grow"><b>Xóa dữ liệu khuôn mặt</b><p class="small mute">Giữ ảnh, bỏ toàn bộ dữ liệu nhận diện. Khách sẽ không tìm bằng mặt được nữa.</p></div><button class="btn danger" data-wipe>Xóa dữ liệu mặt</button></div>
        <div class="row"><div class="grow"><b>Xóa album</b><p class="small mute">Xóa vĩnh viễn toàn bộ ảnh và dữ liệu.</p></div><button class="btn danger" data-delalb>${ic('trash')}Xóa album</button></div></div>`;
    $('[data-f]', body).onsubmit = async e => { e.preventDefault();
      const patch = { name: $('#sn').value.trim(), date: $('#sd').value, expiresAt: $('#se').value, contact: $('#sc').value.trim(), desc: $('#sx').value.trim(), notice: $('#so').value.trim() };
      try { await backend.saveAlbum(id, patch); Object.assign(album, patch); $('[data-title]').textContent = album.name; meta(); toast('Đã lưu'); } catch (x) { toast('Không lưu được: ' + x.message, true); } };
    $('[data-wipe]', body).onclick = async () => {
      if (!await confirmBox('Xóa toàn bộ dữ liệu khuôn mặt?', 'Ảnh vẫn còn, nhưng không ai tìm bằng khuôn mặt được nữa. Muốn tìm lại phải tải ảnh lên lại.', 'Xóa dữ liệu mặt', true)) return;
      const t = busyToast('Đang xóa dữ liệu khuôn mặt…'); try { await index.wipeFaces(); await backend.saveAlbum(id, { faceCount: 0, faceDataDeleted: true }); meta(); toast('Đã xóa dữ liệu khuôn mặt'); } catch (x) { toast(x.message, true); } t.done();
    };
    $('[data-delalb]', body).onclick = async () => {
      if (up.running) return toast('Đang tải ảnh lên, hãy đợi xong', true);
      if (!await confirmBox(`Xóa album "${album.name}"?`, `Toàn bộ ${nf(index.photos.length)} ảnh và dữ liệu sẽ bị xóa vĩnh viễn, không khôi phục được.`, 'Xóa vĩnh viễn', true)) return;
      const t = busyToast('Đang xóa album…'); try { await backend.deleteAlbum(id); uploaders.delete(id); toast('Đã xóa album'); location.hash = 'admin'; } catch (x) { toast(x.message, true); } t.done();
    };
  }
  show(up.running ? 'up' : (index.photos.length ? tab : 'up'));
}
async function filesFromDrop(dt) {
  const entries = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) return [...dt.files];
  const out = [];
  const walk = async en => {
    if (en.isFile) out.push(await new Promise((res, rej) => en.file(res, rej)));
    else if (en.isDirectory) { const r = en.createReader(); let batch; do { batch = await new Promise((res, rej) => r.readEntries(res, rej)); for (const b of batch) await walk(b); } while (batch.length); }
  };
  for (const e of entries) await walk(e);
  return out;
}

async function viewGuest(id) {
  app().innerHTML = `<section class="wrap band"><div class="row mute"><span class="spin"></span>Đang mở album…</div></section>`;
  let album; try { album = await backend.getAlbum(id); } catch { album = null; }
  if (!album) { app().innerHTML = `<section class="wrap band"><div class="card empty">${ic('img')}<h3>Không tìm thấy album</h3><p class="mute">Link có thể sai hoặc album đã bị xóa.</p><a class="btn" href="#">Về trang chủ</a></div></section>`; return; }
  document.title = `${album.name} – ${CONF.appName}`;
  const expired = album.expiresAt && album.expiresAt < today();
  app().innerHTML = `<section class="ghead"><div class="bg" data-bg></div><div class="wrap"><h1>${esc(album.name)}</h1>
      ${album.desc ? `<p style="margin-top:10px;opacity:.85;max-width:40em">${esc(album.desc)}</p>` : ''}
      <div class="meta">${album.date ? `<span class="chip">${ic('clock').replace('<svg', '<svg width="14" height="14"')}${fmtDate(album.date)}</span>` : ''}<span class="chip">${nf(album.photoCount)} ảnh</span></div></div></section>
    <section class="wrap"><div class="card pad finder" data-ff></div>
      <div data-res></div>
      <div class="reshead"><h2 class="grow">Tất cả ảnh</h2><button class="btn sm" data-showall>Xem tất cả ảnh</button></div><div data-allg></div>
      <div class="card pad" style="margin:40px 0 56px"><h3 style="margin-bottom:8px">${ic('shield').replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;color:var(--acc)"')} Quyền riêng tư</h3><p class="notice">${esc(noticeText(album))}</p></div></section>`;
  if (album.coverPath) backend.fileUrl(album.coverPath).then(u => { $('[data-bg]').style.backgroundImage = `url("${u}")`; });
  const index = new AlbumIndex(id); const loadP = index.load();
  const ffEl = $('[data-ff]');
  if (expired || album.faceDataDeleted) ffEl.innerHTML = `<div class="empty" style="padding:24px">${ic('clock')}<h3>Album đã hết hạn tìm bằng khuôn mặt</h3><p class="mute">Bạn vẫn có thể xem tất cả ảnh bên dưới.</p></div>`;
  else {
    const ff = FaceFinder(ffEl, {});
    ff.onGo(async (qs, thr) => {
      const res = $('[data-res]'); res.innerHTML = `<div class="reshead"><span class="spin"></span><span>Đang lọc ${nf(album.photoCount)} ảnh…</span></div>`;
      await loadP; await sleep(30);
      if (index.photos.length && index.stale.length === index.photos.length) { res.innerHTML = `<div class="card pad" style="margin-top:28px"><b>Album đang được cập nhật bộ nhận diện mới</b><p class="mute" style="margin-top:6px">Ban tổ chức đang quét lại ảnh. Bạn quay lại sau ít phút nhé, hoặc xem tất cả ảnh bên dưới.</p></div>`; return; }
      const t0 = performance.now(); const found = index.search(qs, thr);
      res.innerHTML = `<div class="reshead"><h2 class="grow">${found.length ? `Tìm thấy ${nf(found.length)} ảnh có bạn` : 'Chưa tìm thấy ảnh nào'}</h2>${found.length ? `<button class="btn pri" data-zip>${ic('dl')}Tải tất cả (${nf(found.length)})</button>` : ''}</div>
        ${found.length ? '<div data-rg></div>' : `<div class="card pad mute">Thử chọn độ khớp “Rộng”, hoặc thêm một ảnh khác rõ mặt hơn của bạn.</div>`}<p class="tiny mute" style="margin-top:10px">${index.stale.length ? `${nf(index.stale.length)} ảnh đang được cập nhật, chưa tìm trong các ảnh này. ` : ''}Lọc trong ${Math.max(1, Math.round(performance.now() - t0))} ms. Nếu thấy ảnh của người khác lẫn vào, chọn “Chặt”.</p>`;
      if (found.length) { Gallery($('[data-rg]', res), { albumId: id, items: found }); $('[data-zip]', res).onclick = () => downloadZip(id, found, `${album.name}-anh-cua-toi`); }
      res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  $('[data-showall]').onclick = async e => { e.target.remove(); await loadP; Gallery($('[data-allg]'), { albumId: id, items: [...index.photos].sort(natSort) }); };
}

/* ---------------- điều hướng ---------------- */
function route() {
  const h = location.hash.replace(/^#/, ''); window.scrollTo(0, 0);
  $$('[data-nav]').forEach(a => a.classList.toggle('on', (a.dataset.nav === 'admin') === h.startsWith('admin')));
  document.title = `${CONF.appName} – ${CONF.tagline || 'Tìm ảnh bằng khuôn mặt'}`;
  if (h === 'admin') return viewDashboard();
  if (h.startsWith('admin-')) return viewAlbumAdmin(h.slice(6));
  if (h.startsWith('a-')) return viewGuest(h.slice(2));
  viewHome();
}
window.addEventListener('beforeunload', e => { if ([...uploaders.values()].some(u => u.running)) { e.preventDefault(); e.returnValue = ''; } });

(async function start() {
  $('#brandName').textContent = CONF.appName;
  try { backend = CONF.firebase ? await FirebaseBackend(CONF.firebase) : LocalBackend(); }
  catch (e) { console.error(e); toast('Không kết nối được Firebase, chuyển sang chế độ thử', true, 6000); backend = LocalBackend(); }
  if (backend.mode === 'local') $('#demoBar').classList.remove('hide');
  let first = true;
  authReady = new Promise(res => backend.onAuth(u => { currentUser = u; res(); if (!first && location.hash.startsWith('#admin')) route(); first = false; }));
  window.addEventListener('hashchange', route); route();
})();
window.__timanh = { detectFaces, loadBitmap, drawScaled, ensureModels }; // để kiểm thử
