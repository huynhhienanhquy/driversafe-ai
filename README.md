# DriverSafe AI

Ung dung ho tro an toan lai xe gom 3 khoi chinh:
- `frontend/`: React + Vite + Tailwind cho user app va admin panel.
- `backend/`: FastAPI + SQLAlchemy + JWT + audit logging.
- `ai_engine/`: Python modules cho EAR, MAR, head pose, SOS gesture va rule engine.

Tai lieu chi tiet:
- `docs/architecture.md`
- `docs/database.md`
- `docs/api.md`
- `docs/frontend.md`
- `docs/ai-engine.md`
- `docs/testing.md`
- `docs/runbook.md`

## Tinh nang da co trong source
- Dang ky, dang nhap user va admin bang JWT.
- Quan ly ho so user, settings AI, agencies, evidence, lich su drowsiness va SOS.
- Admin dashboard, email logs, retry email, audit logs.
- AI detectors tach module, ho tro model `bestSOS.pt`.
- SQLite được tạo và nạp dữ liệu mẫu khi thiết lập tại `storage/db/driversafe.db`.
- Docker compose cho backend, frontend va Postgres tuy chon.
- Kết nối Supabase PostgreSQL từ FastAPI theo [hướng dẫn cấu hình](docs/runbook.md#kết-nối-supabase-postgresql).

## Cau truc nhanh
```text
backend/    FastAPI, SQLAlchemy, tests
frontend/   React, routing, dashboard user/admin
ai_engine/  detectors + runtime pipeline
storage/    SQLite, evidence, logs, seed data
docs/       tai lieu ky thuat
docker/     Dockerfiles
```

## Chạy trên Windows

Cần Python 3.11 và Node.js. Từ thư mục gốc của project, chạy lần đầu trong PowerShell để cài thư viện, khởi tạo database và build frontend.

```powershell
if (-not (Test-Path .env)) {
    $secret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $envLines = (Get-Content -Encoding UTF8 .env.example) -replace '^SECRET_KEY=.*', "SECRET_KEY=$secret"
    [System.IO.File]::WriteAllLines((Join-Path (Get-Location) '.env'), $envLines)
}
.\setup-build.ps1
```

### Chạy bản demo với Supabase

Sau khi đã cấu hình Supabase trong `.env`, chạy `.\demo.ps1` rồi mở [giao diện demo](http://127.0.0.1:5173). File `.runtime/demo/accounts.json` chứa tài khoản tài xế và quản trị viên. Ở màn hình đăng nhập, bật tùy chọn quản trị viên khi dùng tài khoản `admin`.

Demo dùng schema `driversafe_demo`, vị trí mẫu ở Đà Nẵng và lưu email SOS dạng `.eml` trong `.runtime/demo/outbox`. Chạy `.\demo.ps1 -Stop` để dừng hai dịch vụ demo. Xem [quy trình trình diễn](docs/runbook.md#trình-diễn-trên-windows).

### Chạy từng dịch vụ

Chạy backend từ thư mục gốc.

```powershell
.\.venv311\Scripts\python.exe -m uvicorn backend.app.main:app --reload --port 8000
```

Mở PowerShell thứ hai ở thư mục gốc và chạy frontend.

```powershell
cd frontend
npm.cmd run dev
```

Mở [giao diện web](http://localhost:5173) hoặc [tài liệu API](http://localhost:8000/docs). Xem [runbook](docs/runbook.md) để chạy AI Engine riêng.

## Tài khoản admin
- Super admin: `superadmin@driversafe.local` / `Admin@123`
- Admin: `admin@driversafe.local` / `Admin@123`
- User demo: `driver1@example.com` / `Driver@123`
