# PHAN I. Test

## 1. Unit test backend
- `test_health.py`: endpoint health.
- `test_agency_matcher.py`: bbox/default agency matching.
- `test_fusion.py`: rule engine nang level khi co nhieu dau hieu.

## 2. API test
- Dang ky/dang nhap user.
- Dang nhap admin.
- Tao event drowsiness.
- Trigger/confirm SOS.
- CRUD agency, update settings, retry email.

## 3. Test case nghiep vu
- User thieu `full_name` hoac `cccd` thi khong duoc gui SOS.
- SOS huy trong cua so xac nhan thi event -> `cancelled`.
- Khong tim thay agency theo vung thi fallback `DEFAULT`.
- SMTP loi thi `email_logs.status = failed`, admin retry duoc.

## 4. Test AI logic co ban
- EAR < threshold lien tuc -> Level 2.
- MAR > threshold lien tuc -> Level 1.
- Head pose > threshold lien tuc -> Level 3.
- Ket hop 2 dau hieu -> `multi_signal`, Level 3.
- SOS score >= 0.7 va stable >= 3s -> trigger SOS.

## 5. Test luong SOS end-to-end
1. Dang nhap user demo.
2. Upload evidence.
3. Trigger SOS voi lat/lon hop le.
4. Confirm SOS.
5. Kiem tra `sos_events`, `email_logs`, agency match, audit/admin dashboard.

## 6. Kiểm thử frontend trên trình duyệt

Suite dùng Node.js 22 và Chrome hoặc Edge có bật Chrome DevTools Protocol trên loopback. Suite thay đổi dữ liệu, tạo tài khoản và kích hoạt SOS. Chạy với SQLite dành riêng cho kiểm thử và đặt `EMAIL_OUTBOX_PATH` để email được ghi vào thư mục cục bộ.

Từ thư mục gốc, khởi tạo backend dành riêng cho kiểm thử trong PowerShell.

```powershell
$auditRoot = (New-Item -ItemType Directory -Force .runtime/browser-test).FullName
$env:STORAGE_PATH = "$auditRoot/storage"
$env:DATABASE_URL = "sqlite:///$($auditRoot.Replace('\', '/'))/browser.db"
$env:DATABASE_SCHEMA = ''
$env:APP_ENV = 'development'
$env:SECRET_KEY = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:EMAIL_OUTBOX_PATH = "$auditRoot/outbox"
$env:YOLO_CONFIG_DIR = "$auditRoot/yolo"
.\.venv311\Scripts\python.exe -m backend.app.db_init
.\.venv311\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8088
```

Trong cửa sổ khác, build frontend với URL của API kiểm thử và chạy bản preview.

```powershell
cd frontend
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8088/api/v1'
npm.cmd run typecheck
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4190 --strictPort
```

Mở Chrome với hồ sơ trình duyệt riêng và các tham số `--headless --remote-debugging-port=9290 --user-data-dir=<thu-muc-ho-so-kiem-thu>`. Sau đó chạy `npm.cmd run test:browser` trong `frontend`.

- Có thể chỉ định máy chủ và cổng khác bằng `AUDIT_APP`, `AUDIT_API` và `AUDIT_CDP`.
- Đặt `AUDIT_SCREENSHOTS` thành đường dẫn thư mục để lưu ảnh tại viewport 320 px.
- Chạy các trình duyệt tuần tự nếu dùng chung SQLite. Một lần đăng nhập mới sẽ hết hiệu lực phiên trước của cùng tài khoản.
