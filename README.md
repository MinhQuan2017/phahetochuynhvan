# Gia phả Huỳnh Văn Tộc

## Cấu trúc
    public/index.html            trang chính
    public/css/style.css         giao diện
    public/js/app.js             gia phả, sơ đồ, giỗ, đề nghị
    public/js/client.js          kết nối máy chủ, đăng nhập
    netlify/functions/api.mjs    máy chủ: lưu dữ liệu, ảnh, phân quyền
    data/seed.json               dữ liệu ban đầu (tên đánh số)
    netlify.toml, package.json   cấu hình Netlify

## 1. Đưa mã lên GitHub
1. Giải nén tệp zip.
2. Mở kho GitHub, xóa tệp cũ (index.html, netlify.toml cũ nếu có).
3. Add file > Upload files, kéo TOÀN BỘ nội dung trong thư mục giapha-netlify vào
   (kéo nội dung bên trong, không kéo cả thư mục). Giữ nguyên các thư mục con.
4. Bấm Commit changes vào nhánh main.

## 2. Đặt mật khẩu trên Netlify
1. Netlify > dự án > Project configuration > Environment variables.
2. Thêm ADMIN_PASSWORD: mật khẩu dài, ít nhất 12 ký tự.
3. Nếu muốn người lạ không xem được: thêm FAMILY_PASSWORD (mật khẩu chung của họ).
4. Không ghi mật khẩu vào GitHub.

## 3. Deploy lại
Netlify > Deploys > Trigger deploy > Deploy project. Đợi trạng thái Published.

## 4. Kiểm tra
1. Mở trang, vào Đề nghị (điện thoại: Thêm > Đề nghị) > Đăng nhập admin.
2. Sửa thử một người, tải lại trang, thay đổi phải còn.
3. Mở bằng cửa sổ ẩn danh, gửi một đề nghị, rồi duyệt bằng tài khoản admin.
4. Tải thử một ảnh chân dung.

## Chuyển dữ liệu từ bản trên Claude
Bản Claude: Quản trị > Tải bản sao lưu. Bản Netlify: Quản trị > Khôi phục từ bản sao lưu.
Ảnh không chuyển theo, cần tải lại.

## Phân quyền
- Khách: xem, gửi đề nghị (không thấy số điện thoại, địa chỉ nhà).
- Admin: sửa trực tiếp, duyệt đề nghị, tải ảnh, sao lưu, khôi phục.

## Lưu ý
- Trang tự cập nhật dữ liệu mỗi phút.
- Nên tải bản sao lưu định kỳ.
- Đổi ADMIN_PASSWORD (rồi deploy lại) sẽ đăng xuất mọi máy.

