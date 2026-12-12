# PHAN J. Huong dan chay project

## 1. Thiết lập trên Windows

Cài Python 3.11 và Node.js trước, rồi chạy các lệnh sau từ thư mục gốc trong PowerShell.

```powershell
if (-not (Test-Path .env)) {
    $secret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $envLines = (Get-Content -Encoding UTF8 .env.example) -replace '^SECRET_KEY=.*', "SECRET_KEY=$secret"
    [System.IO.File]::WriteAllLines((Join-Path (Get-Location) '.env'), $envLines)
}
.\setup-build.ps1
```

## 2. Khởi tạo database riêng

Script thiết lập đã khởi tạo SQLite tại `storage/db/driversafe.db`. Nếu cần chạy lại bước này, dùng lệnh sau từ thư mục gốc.

```powershell
.\.venv311\Scripts\python.exe -m backend.app.db_init
```

## Kết nối Supabase PostgreSQL

Trong `.env`, thay `DATABASE_URL` và thêm hai dòng còn lại theo mẫu dưới đây. Điền mật khẩu PostgreSQL của dự án vào `DATABASE_PASSWORD`.

```dotenv
DATABASE_URL=postgresql+psycopg://postgres.PROJECT_REF@POOLER_HOST:5432/postgres?sslmode=require&connect_timeout=10
DATABASE_SCHEMA=driversafe
DATABASE_PASSWORD=
```

Lấy địa chỉ Session pooler của dự án Supabase và dùng cổng 5432 cho backend chạy lâu dài trên mạng IPv4. Xem [hướng dẫn kết nối PostgreSQL của Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres).

Chạy `setup-build.ps1` hoặc cài `backend/requirements.txt` rồi chạy `python -m backend.app.db_init`. Backend tạo các bảng trong schema riêng `driversafe` khi khởi động. PostgreSQL bắt đầu với các bảng trống khi khởi tạo lần đầu. Dữ liệu SQLite vẫn ở `storage/db/driversafe.db` và cần di chuyển riêng nếu muốn sử dụng trên Supabase.

## Trình diễn trên Windows

1. Chạy `.\demo.ps1` từ thư mục gốc sau khi cài thư viện và cấu hình `.env`. Mở [giao diện demo](http://127.0.0.1:5173).
2. Lấy mật khẩu tài xế từ `driver` trong `.runtime/demo/accounts.json`. Đăng nhập, mở Dashboard, bật camera và cấp quyền nếu trình duyệt hỏi. Lịch sử có sẵn hai cảnh báo mẫu để trình diễn bộ lọc.
3. Bấm **Gửi SOS khẩn cấp**. Dashboard và Lịch sử sẽ hiển thị **Đã lưu email demo**. Các file `.eml` nằm trong `.runtime/demo/outbox`.
4. Đăng xuất, bật tùy chọn quản trị viên rồi dùng tài khoản `admin` trong cùng file để mở Tổng quan và Quản trị dữ liệu.
5. Chạy `.\demo.ps1 -Stop` để dừng backend và frontend. Nhật ký của cả hai dịch vụ nằm trong `.runtime/demo`.

Demo lưu dữ liệu mẫu trong schema `driversafe_demo` trên Supabase và dùng vị trí mẫu ở Đà Nẵng. Các file đính kèm, mật khẩu demo và email `.eml` được lưu trong thư mục cục bộ `.runtime/demo`.

## 3. Chay backend
```powershell
.\.venv311\Scripts\python.exe -m uvicorn backend.app.main:app --reload --port 8000
```

## 4. Chay frontend
```powershell
cd frontend
npm.cmd run dev
```

## 5. Chay AI engine
```powershell
.\.venv311\Scripts\python.exe -m ai_engine.run_engine --camera 0 --model-path bestSOS.pt
```
Hoặc thay đường dẫn bên dưới bằng video kiểm thử của bạn:
```powershell
.\.venv311\Scripts\python.exe -m ai_engine.run_engine --camera path\to\video.mp4 --model-path bestSOS.pt
```

## 6. Cau hinh SMTP
Sua `.env`:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-email@gmail.com
SMTP_PASSWORD=app-password
SMTP_FROM=your-email@gmail.com
SMTP_USE_TLS=true
```
Khong commit secret vao repo.

## 7. Tai khoan mau
- Super admin: `superadmin@driversafe.local` / `Admin@123`
- Admin: `admin@driversafe.local` / `Admin@123`
- User: `driver1@example.com` / `Driver@123`

## 8. Docker
```bash
docker compose up --build
```
Neu muon dung Postgres, sua `DATABASE_URL` thanh:
```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@postgres:5432/driversafe
```

## 9. Ghi chu van hanh
- Evidence nam trong `storage/evidence/`.
- Backend log nam trong `storage/logs/backend.log`.
- AI state gan nhat nam trong `storage/logs/last_ai_state.json`.
- Khi can migrate that, dung Alembic theo `docs/database.md`.
