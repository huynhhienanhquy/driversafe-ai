# Báo cáo refactor DriverSafe AI

Baseline là commit `a88bf5c`. Phạm vi rà soát gồm React/Vite, FastAPI/SQLAlchemy, bộ xử lý AI, CLI, cấu hình Docker, dữ liệu seed và các đường dẫn được tài liệu hướng dẫn sử dụng. Các thay đổi tập trung vào nguồn trùng, vòng xử lý dư và cấu hình có thể kiểm chứng.

## Phần đã đơn giản hóa

| Khu vực | Thay đổi |
| --- | --- |
| Truy vấn frontend | Tạo một định nghĩa typed cho mỗi endpoint dùng chung. Cache key lấy từ đường dẫn endpoint và được dùng lại khi đọc, cập nhật hoặc invalidate. Các tab quản trị tiếp tục tải dữ liệu theo tab. |
| Component và hook | Dùng chung StatusBadge, cấu hình cột bảng tổng quan và phần điều hướng desktop/mobile. EventTable lấy khóa từ `row.id` theo dữ liệu thực tế của các caller. Tách vòng đời định vị và cache tọa độ khỏi trang theo dõi. Bỏ props và export không có caller trong CameraPanel, EventTable và ThemeProvider. |
| Quản trị và cấu hình backend | Hợp nhất ánh xạ hồ sơ người dùng dành cho admin, tìm bản ghi theo khóa chính và serialize phần dữ liệu thay đổi một lần trước khi ghi audit. Dùng cùng tập trường cấu hình cho bản hệ thống và tài xế, commit đồng bộ trong một giao dịch. |
| Truy vấn và khởi động backend | Gom các thống kê admin vào một câu SQL, gộp hai phép đếm email. Chỉ băm mật khẩu demo khi truy vấn thấy bản ghi legacy cần sửa. Dùng lại vòng kiểm tra cột SQLite cho người dùng và admin. |
| AI và webcam | Cả hai service dùng chung hàm giải mã ảnh. FrameProcessor tính bounding box của dự đoán một lần và phát cùng payload qua một đường trả kết quả. Điều kiện cử chỉ và bảng nhãn/điểm có một nguồn. MediaPipe bỏ một lần sao chép khung hình và bỏ chuyển đổi dataclass sâu cho từng landmark. |
| Tương thích môi trường | Hai cơ chế matplotlib stub dùng chung các hàm vẽ rỗng. Docker context loại cache, môi trường ảo, dữ liệu runtime và kết quả build cục bộ. Dockerfile frontend chỉ còn một lần sao chép nguồn. |
| Code và cấu hình không dùng | Xóa `backend/app/core/permissions.py`, helper quyền và schema không được route đăng ký, mixin xóa mềm chưa được model dùng, helper phân tích landmark dành cho tính năng tương lai và biến mẫu `DEFAULT_AGENCY_EMAIL`. Giữ Alembic vì còn được tài liệu triển khai dùng, và giữ model, dữ liệu seed, entry point webcam cùng fallback runtime. |

## Số liệu trước và sau

Đếm dòng vật lý gồm dòng trống của mã Python, JavaScript, TypeScript, CSS, HTML, PowerShell và YAML thuộc phạm vi Git. Tổng gồm test, config và CLI. Lockfile, tài liệu Markdown, tệp sinh tự động và dữ liệu nhị phân nằm ngoài phép đếm.

| Khu vực | Trước | Sau | Chênh lệch |
| --- | ---: | ---: | ---: |
| Frontend | 6.873 | 6.718 | −155 |
| Backend | 2.848 | 2.725 | −123 |
| AI engine | 1.410 | 1.255 | −155 |
| Matplotlib shim | 51 | 16 | −35 |
| CLI và cấu hình gốc | 195 | 195 | 0 |
| **Tổng** | **11.377** | **10.909** | **−468** |

- Tổng JavaScript minify trong hai bản build production cùng cấu hình API giảm từ **535.407 xuống 532.353 byte**. Chunk quản trị dữ liệu giảm từ 34.521 xuống 32.830 byte. Tổng gzip từng chunk ở cùng mức nén 6 giảm từ 172.769 xuống 172.612 byte, trong khi riêng entry tăng 89 byte gzip.
- Phép đo SQL trên SQLite cho thấy phần tổng hợp dashboard giảm từ **7 xuống 1 SELECT**, tính riêng truy vấn dữ liệu tổng hợp. Hai tình huống kiểm chứng trả đúng tỷ lệ gửi email 0% khi rỗng và 25% với dữ liệu có bản ghi gửi thành công, thất bại, lưu outbox và chờ.
- Bài kiểm tra sửa dữ liệu SQLite cũ xác nhận lần chạy đầu chỉ băm tài khoản cần sửa và lần chạy tiếp theo gọi hàm băm 0 lần. Bài kiểm tra cập nhật cấu hình xác nhận một lần commit áp dụng cùng giá trị và phiên bản cho cấu hình hệ thống và tài xế.

## Kiểm chứng hồi quy

| Kiểm tra | Kết quả |
| --- | --- |
| Backend và AI engine | 21 bài pytest qua trước và sau. Hai cảnh báo deprecation từ dependency xuất hiện ở cả baseline và lượt cuối. |
| Hợp đồng API | Hai tài liệu OpenAPI khớp toàn bộ, gồm 34 đường dẫn và 32 schema. Cả endpoint inference và hand tracking thực tế trả JSON giống baseline trên cùng một JPEG không chứa khuôn mặt hay bàn tay. |
| Logic cử chỉ | So sánh 15.552 kết quả bước nhận diện với baseline qua các tổ hợp trạng thái tay và mốc timeout, gồm chuyển tay và dữ liệu landmark rỗng. |
| Trình duyệt | Chrome 158 qua cả 8 kịch bản trước và sau, gồm 14 độ rộng viewport, đăng nhập, camera, SOS, mạng chậm, hồ sơ và quản trị. CSS của hai build trùng byte. Bốn cặp ảnh của dashboard và nhật ký ở 320 và 1440 px trùng từng pixel khi dùng cùng dữ liệu API và cùng thiết lập thanh cuộn. |
| TypeScript và production build | `npm run typecheck` và `npm run build` đạt. Vite ghi cảnh báo dữ liệu Browserslist cũ. |
| Lint và review | Dự án chưa cấu hình ESLint hoặc Python linter và các công cụ đó vắng mặt trong môi trường. Đã chạy kiểm tra import/biến không dùng của TypeScript, rà AST/import của 72 module Python và `git diff --check`. |
| Docker | Đã kiểm tra YAML Compose, bind mount và hiện diện của model cùng dữ liệu seed trong cây nguồn. Môi trường thiếu Docker CLI để dựng image. |

## Giới hạn còn lại

- Bài test chạy database SQLite. Luồng Supabase/PostgreSQL và Docker cần môi trường triển khai riêng để xác minh runtime.
- Webcam, GPS, SMTP thực và tải AI đồng thời giữa nhiều tài xế nằm ngoài tập kiểm thử này. Trạng thái suy luận dùng chung và cách nạp ngưỡng mặc định của backend AI vẫn là các điểm cần xác minh trong một đợt kiểm thử nghiệp vụ riêng.
- Lockfile và danh sách dependency tiếp tục cung cấp các công cụ, tính năng động và đường triển khai có tham chiếu thực tế. Dọn dẹp dependency lần này tập trung vào logic và cấu hình sử dụng chúng.
