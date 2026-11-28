# Gõ & Nhớ

App luyện gõ từ, cụm từ và câu tiếng Anh. Chỉ gồm file tĩnh nên chạy được trên GitHub Pages.

## Thử ngay
Chưa cần làm gì thêm: khi `firebase-config.js` còn là `null`, app chạy ở chế độ thử (bài chỉ lưu trên một máy).

## Bước 1. Tạo Firebase để chia sẻ bài
1. Vào https://console.firebase.google.com và tạo dự án. Nên tạo **dự án mới** riêng cho app này.
2. Tạo **Firestore Database** (chọn vị trí gần Việt Nam, chế độ production).
3. Vào **Firestore Database > Rules**, dán toàn bộ nội dung file `firestore.rules` rồi bấm **Publish**.
   Nếu vẫn dùng chung dự án với app khác: **đừng ghi đè** luật cũ, chỉ ghép thêm các hàm và ba khối `match` vào. Luật cũ dạng `match /{document=**}` cho phép ghi tự do sẽ làm khoá sửa mất tác dụng.
4. Vào **Project settings > Your apps > Web app (</>)**, đăng ký app và chép đối tượng `firebaseConfig`.
5. Mở `firebase-config.js`, thay `null` bằng đối tượng đó. Nhớ giữ chữ `export`.

6. Cấu hình Firebase nằm công khai trên web là bình thường; việc bảo vệ dữ liệu do file luật đảm nhiệm.

## Bước 2. Đưa lên GitHub Pages
1. Tạo repository mới (Public), ví dụ `go-va-nho`.
2. **Add file > Upload files**, kéo tất cả file đã giải nén vào (để ngay ở thư mục gốc), rồi **Commit changes**.
3. **Settings > Pages > Deploy from a branch > main / (root) > Save**.
4. Sau vài phút, app ở địa chỉ `https://<tên-tài-khoản>.github.io/go-va-nho/`.

## Cách dùng
- **Tạo bài mới** > dán danh sách > **Thêm vào bài** > **Lưu bài**.
- **Link học** gửi cho học viên: chỉ mở đúng bài đó.
- **Link sửa** giữ riêng: ai có link này sửa và xoá được bài. Mất link sửa và mất dữ liệu trình duyệt thì không sửa được nữa (chủ dự án Firebase vẫn xem được khoá trong mục `keys`).
- Sửa bài rồi lưu thì link học giữ nguyên. Học viên tải lại trang để thấy bản mới.
- Phiên âm và từ loại trong câu được lấy từ các mục từ đơn của cùng bài.

## Dạng dữ liệu dán nhanh
    restaurant | nhà hàng | ˈrestrɒnt | n
    in a restaurant | trong một nhà hàng
    We are in a restaurant. | Chúng tôi đang ở trong một nhà hàng.

Loại được nhận tự động: kết thúc bằng . ? ! là **câu**, một chữ là **từ vựng**, còn lại là **cụm từ**. Có thể chọn lại ở từng mục.
Từ loại viết tắt: n, v, adj, adv, pron, prep, art, conj, interj.

## Giới hạn cần biết
- Không có đăng nhập nên người biết địa chỉ trang chủ cũng tạo được bài (họ không xem hay sửa được bài của bạn).
- App không lưu điểm của học viên.
- Giọng đọc là giọng máy của trình duyệt. "Nghe & nói" cần trình duyệt hỗ trợ nhận dạng giọng nói (nên dùng Chrome) và quyền dùng micro; việc chấm chỉ so chữ máy nghe được, không chấm phát âm chi tiết.
- Trình duyệt trong Zalo/Facebook có thể không hỗ trợ đọc hoặc micro; khi đó hãy mở bằng Chrome hoặc Safari.

## Kiểm tra sau khi đưa lên mạng
1. Tạo một bài và lưu.
2. Mở **link học** trên máy khác (ví dụ điện thoại): thấy đúng bài.
3. Mở **link sửa**, đổi nội dung, lưu được.
4. Đổi vài ký tự cuối của link sửa rồi mở lại: phải báo "Không mở được trang sửa".
