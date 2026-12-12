# Audit frontend DriverSafe AI

Phạm vi gồm **8 trang chức năng**, **9 điểm khớp route** tính cả trang 404, **9 component dùng chung** và layout AppShell. Mã nguồn được rà từ entry point, router, provider giao diện, store phiên, API client, các trang và CSS tới schema và dependency xác thực của FastAPI. Đây là ứng dụng React/Vite chạy phía client.

| Khu vực | Route và màn hình |
| --- | --- |
| Công khai | `/`, `/login`, `/register`, route 404 |
| Tài xế | `/app`, `/app/profile`, `/app/history` |
| Quản trị | `/app/admin`, `/app/admin/manage` với Người dùng, Cấu hình AI, Cơ quan, Email và Nhật ký |
| Component | AlertBanner, CameraPanel, EventTable, MetricBar, MiniTrendChart, SOSButton, StatCard, StatusDonutChart, ThemeToggle |

## Phát hiện và bản sửa

| Mức | Nguyên nhân gốc | Bản sửa và cách kiểm chứng |
| --- | --- | --- |
| Cao | Một QueryClient tồn tại qua nhiều tài khoản. Interceptor xử lý mọi 401 bằng cách xóa toàn bộ session storage. | Mỗi phiên xác thực có QueryClient riêng. Chỉ 401 của token hiện hành kết thúc phiên. Đã chuyển tài xế trong cùng SPA, chặn API hồ sơ của người thứ hai và xác nhận hồ sơ trước không hiện. |
| Cao | Giải mã JWT hết hạn ném ngoại lệ chưa ánh xạ sang HTTP. Dữ liệu AI toàn hệ thống công khai. Đồng bộ mật khẩu quản trị dựa vào email, kể cả khi email thuộc tài khoản quản trị độc lập. | API trả 401 cho JWT hết hạn, yêu cầu quản trị viên đọc trạng thái AI dùng chung và giới hạn đồng bộ vào tài khoản quản trị được tạo từ hồ sơ tương ứng. Regression test kiểm chứng quyền truy cập và mật khẩu tài khoản độc lập. |
| Cao | Vòng webcam giữ kết quả bất đồng bộ sau khi tắt camera hoặc rời trang. Lần mở camera cũ có thể trả stream sau khi component đã rời. | Hook quản lý vòng đời webcam, hủy inference đang chờ, đóng stream đến muộn và chỉ xử lý một khung hình tại một thời điểm. Trình duyệt đã mô phỏng quyền đến muộn và chặn một POST inference để kiểm tra hủy. |
| Cao | Nút SOS và luồng cử chỉ dùng trạng thái React cập nhật trễ. Bộ đếm dùng closure cũ, nguồn lấy địa chỉ không có hạn chờ và chuỗi S–O thiếu xác nhận có thể tự gửi bất kể cấu hình. | Khóa ngay khi bắt đầu thao tác, cập nhật bộ đếm độc lập với khung hình, giới hạn thời gian lấy tọa độ và địa chỉ, phân biệt trạng thái ghi nhận với trạng thái gửi. Tự gửi chuỗi đang chờ cần cả cấu hình AI và đồng ý trên hồ sơ tài xế. Trình duyệt kiểm thử bấm SOS hai lần và xác nhận bằng hộp thư cục bộ. |
| Cao | Biểu mẫu cơ quan lấy một góc làm đại diện cho cả vùng. Mỗi lần lưu ghi đè cả min/max, kể cả khi chỉ đổi tên. | Chỉ gửi tọa độ của trục đã sửa và kiểm tra miền hợp lệ. Kiểm thử lưu tên, so sánh cả bốn biên, tạo cơ quan hợp lệ và xóa bản ghi thử nghiệm. |
| Trung bình | Hồ sơ và quản trị chép dữ liệu tải về vào form bằng effect. Refetch có thể ghi đè bản nháp. Thao tác ghi không có khóa dùng chung. Giá trị rỗng của trường số bị chuyển thành 0. | Giữ bản nháp tách khỏi dữ liệu máy chủ, khóa thao tác đang chạy, đồng bộ cache theo phản hồi và kiểm tra giá trị số trước khi ghi. Thao tác khóa nhanh dùng trạng thái đã lưu. UI gửi lại email hiển thị kết quả thực tế từ API. |
| Trung bình | Đăng nhập và đổi mật khẩu xử lý khoảng trắng khác nhau. Validation CCCD lệch schema. Redirect hẹn giờ có thể chạy sau khi đổi trang. | Gửi mật khẩu đúng nguyên văn, đối chiếu giới hạn trường với API, gắn nhãn trường và điều hướng sau kết quả. Đã thử đăng ký, đổi mật khẩu rồi đăng nhập với khoảng trắng ở hai đầu. |
| Trung bình | Route thiếu dùng bộ xử lý mặc định. Đăng xuất có thể bị guard ghi đè trạng thái điều hướng. Tab quản trị không đi theo lịch sử trình duyệt. | Trang 404 và lỗi tải trang bằng tiếng Việt, kiểm tra đích trở về theo vai trò, phân biệt đăng xuất với phiên hết hiệu lực và đưa tab quản trị lên query string. Đã kiểm tra truy cập trực tiếp, chuyển vai trò, nút Back và refresh. |
| Trung bình | Tất cả tab quản trị cùng tải dữ liệu. Một số trang gọi cùng endpoint qua các cache key khác nhau. Bảng rỗng xuất hiện cả khi đang tải hoặc API lỗi. | Tách tải theo tab, dùng chung cache theo endpoint, truyền AbortSignal và tách thông báo tải, rỗng, lỗi, thành công. Bản production gửi một GET cho tab Người dùng ở lần vào đầu tiên. |
| Trung bình | Bộ lọc ngày dùng chuỗi UTC trong khi ô thời gian hiển thị giờ địa phương. Bộ tìm kiếm thô có giá trị mặc định `all`. Chỉ số hôm nay đếm cả lịch sử và chỉ số AI hiển thị số 0 khi chưa đọc được khuôn mặt. | Chuẩn hóa thời gian về ngày địa phương dùng chung khi lọc, đếm và dựng biểu đồ. Tìm kiếm bắt đầu ở trạng thái rỗng. Các chỉ số chưa có dữ liệu dùng trạng thái trung tính. |
| Trung bình | Lớp overlay camera cao hơn vùng video ở 320 px. Biểu mẫu đăng ký nằm sau phần giới thiệu, bảng khó cuộn bằng bàn phím và trường thiếu tên truy cập. | Thu gọn phần phủ video, ưu tiên form đăng ký trên mobile, giới hạn độ rộng nội dung dài, tạo vùng cuộn bảng có thể nhận focus và hỗ trợ đóng menu bằng Escape. Số trường thiếu tên HTML/ARIA kiểm được giảm từ 55 xuống 0 trong sáu màn hình và tab có lỗi ban đầu. |
| Thấp | Selector theme quá rộng, nút đổi theme che nội dung hẹp và shimmer sửa `background-position` liên tục. Favicon bị yêu cầu từ địa chỉ mặc định không tồn tại. | Tăng tương phản trạng thái theme tối, thu gọn nút đổi theme, giảm hiệu ứng hover trên thiết bị cảm ứng, hỗ trợ reduced motion và chuyển shimmer sang transform. Bổ sung favicon. |

## Hiệu năng và quyết định kỹ thuật

- Vite chia mã theo route. JavaScript entry của trang công khai giảm từ **517,02 xuống 342,82 kB** sau minify, tương ứng **153,76 xuống 108,59 kB gzip**. Số liệu này là entry bundle. Các route lazy tải thêm chunk khi mở.
- Lần mở tab Người dùng quản trị chuyển từ tám truy vấn dữ liệu chạy ngay thành một truy vấn. Các truy vấn cùng route tiếp tục chạy song song và cache có thời gian fresh 15 giây trong phiên hiện hành. Dữ liệu buồn ngủ được làm mới định kỳ khi camera hoạt động.
- Camera giữ tỷ lệ ảnh khi giảm bề rộng khung inference. Gửi SOS dùng lần định vị đang chạy hoặc tọa độ lấy trong 15 giây gần nhất, với thời hạn 7 giây cho định vị và 2 giây cho tra địa chỉ.
- Phạm vi phiên bản React trong manifest khớp với API `useEffectEvent` đã sử dụng. Build và kiểm thử dùng React 19.2.4 cùng bộ type 19.2 đã khóa.
- Các trạng thái async của bảng dùng chung EventTable. Chuẩn hóa thời gian, diễn giải metadata sự kiện, trạng thái SOS và kiểm tra mật khẩu được dùng lại. Các CSS trùng cho transition toàn cục, class `metric-badge` không có tham chiếu và nhánh âm thanh SOS từng chỉ gọi hàm rỗng đã được bỏ khỏi mã.

Đo Chrome headless trên cùng máy, trang `/`, viewport 1440 × 900, tắt HTTP cache. Chạy xen kẽ 7 lượt trước và 7 lượt sau khi đã chạy một lượt làm nóng cho mỗi bản. Bảng ghi trung vị của từng mẫu cục bộ.

| Chỉ số | Trước | Sau |
| --- | ---: | ---: |
| JavaScript tải qua HTTP, gzip | 153.762 byte | 108.585 byte |
| TTFB | 6,3 ms | 5,9 ms |
| FCP | 148 ms | 136 ms |
| LCP | 148 ms | 136 ms |
| CLS trong giây đầu | 0 | 0 |

## Kiểm thử

- Baseline trên bản production đã xác nhận 404 mặc định của React Router, lỗi favicon, các nhãn thiếu và số liệu bundle ban đầu. Kiểm thử sau sửa chạy trên bản production preview với SQLite và outbox riêng.
- Bộ kiểm thử browser quét 13 màn hình và tab ở 14 độ rộng **320, 350, 375, 390, 430, 540, 768, 900, 1024, 1170, 1280, 1440, 1920 và 2560 px**. Một phép đo bổ sung chạy profile có dữ liệu dài. Test kiểm tra tràn ngang ở cấp trang, nhãn trường đang hiển thị và ghi nhận lỗi runtime.
- Các kịch bản gồm theme và reduced motion, điều hướng bàn phím trên mobile, role guard, login/deep link, quản lý phiên, camera đến muộn, hủy inference, cài đặt âm thanh, SOS, bộ lọc lịch sử, hồ sơ, mạng chậm, lỗi API, lưu/khóa/mở khóa người dùng, cấu hình AI, tạo/sửa/xóa cơ quan, gửi lại email và đổi mật khẩu.
- Dịch vụ inference thật đã trả HTTP 200 cho một ảnh thử nghiệm không chứa khuôn mặt, với cờ nhận diện khuôn mặt và SOS đều ở trạng thái false.
- **Chrome 158 và Edge 159** đều qua 8 kịch bản kiểm thử, với 9 mục đạt trong TAP mỗi lần chạy tính cả suite cha. Không ghi nhận lỗi JavaScript hoặc cảnh báo console qua các kịch bản đạt. Lỗi mạng được mô phỏng có chủ đích và UI hiển thị thông báo kèm nút thử lại.
- **TypeScript type-check, production build, 17 bài pytest và `git diff --check` đều đạt**. Dự án chưa cấu hình ESLint. Bản build ghi cảnh báo cơ sở dữ liệu Browserslist cũ. Pytest ghi hai cảnh báo deprecation từ Starlette/AnyIO và Passlib/Argon2.
- Lệnh chạy lại và cấu hình môi trường có trong [hướng dẫn kiểm thử](testing.md).

## Giới hạn xác minh và điều kiện triển khai

- **Cao**. Trạng thái theo chuỗi khung hình của `FrameProcessor` phía Python đang dùng chung giữa người lái, và rule engine khởi tạo ngưỡng mặc định. Việc thay đổi cấu hình qua API đã đi qua trình duyệt nhưng hiệu lực của các ngưỡng và sự cô lập giữa nhiều người lái chưa được xác nhận. Cần giải quyết vòng đời phiên inference trước khi triển khai giám sát đồng thời.
- **Trung bình**. API gửi lại email sử dụng phần nội dung xem trước của bản ghi và không dựng lại tệp đính kèm. Kiểm thử chỉ xác nhận thao tác và trạng thái ở outbox cục bộ.
- Firefox, Safari, trình đọc màn hình, webcam vật lý, GPS thực, SMTP thực và tải đồng thời chưa có kết quả kiểm thử trong môi trường này. Chưa có kết luận WCAG 2.2 AA hoặc chỉ số INP trên người dùng thực.
- API `GET /health/ai-state` hiện cần token quản trị. Client nội bộ gọi trực tiếp endpoint này cần gửi thông tin xác thực.

## Danh mục tệp

- Nền ứng dụng và giao diện dùng chung. `frontend/index.html`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/public/driversafe.svg`, `frontend/tailwind.config.js`, `frontend/src/main.tsx`, `frontend/src/styles.css`, `frontend/src/api/client.ts`, `frontend/src/app/guards.tsx`, `frontend/src/app/router.tsx`, `frontend/src/layouts/AppShell.tsx`, `frontend/src/store/auth.ts`, `frontend/src/theme/ThemeProvider.tsx`.
- Từng trang. `frontend/src/pages/auth/{AuthGatewayPage,LoginPage,RegisterPage}.tsx` được audit, phần sửa nằm ở LoginPage và RegisterPage. Đã sửa `frontend/src/pages/user/{DashboardPage,HistoryPage,ProfilePage}.tsx`, `frontend/src/pages/user/useDashboardCamera.ts` và `frontend/src/pages/admin/{AdminDashboardPage,AdminManagementPage}.tsx`.
- Component và tiện ích. `frontend/src/components/{AlertBanner,CameraPanel,EventTable,MetricBar,MiniTrendChart,SOSButton,StatCard,StatusDonutChart,ThemeToggle}.tsx`, `frontend/src/utils/{apiError,eventDate,events,useAsyncAction,userValidation}.ts`.
- Hợp đồng và quyền backend. `backend/app/api/admin/users.py`, `backend/app/api/routes/{health,profile}.py`, `backend/app/core/deps.py`, `backend/app/schemas/setting.py`, `backend/app/services/user_admin_sync.py`.
- Kiểm thử và báo cáo. `frontend/tests/browser-audit.test.mjs`, `backend/tests/{test_health,test_profile_password}.py`, `docs/testing.md`, `docs/frontend-audit.md`.
