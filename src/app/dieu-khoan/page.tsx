import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { NextClassLogo } from "@/components/NextClassLogo";

const UPDATED_AT = "17/12/2026";

const linkClass = "font-medium text-[#2563EB] underline-offset-2 hover:underline";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng | NextClass",
  description:
    "Quy định về gói NextClass Plus, NextClass Pro, dùng thử 30 ngày, đính kèm đề bài, AI gợi ý chấm tự luận, thu học phí VietQR và trách nhiệm sử dụng dịch vụ.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-heading text-base font-bold text-[#0F172A]">{title}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8 sm:py-12">
      <Link href="/" aria-label="Về trang chủ NextClass" className="inline-flex">
        <NextClassLogo size="sm" />
      </Link>

      <h1 className="font-heading mt-8 text-2xl font-extrabold text-[#0F172A]">
        Điều khoản sử dụng
      </h1>
      <p className="mt-1 text-xs text-[#64748B]">Cập nhật lần cuối: {UPDATED_AT}</p>

      <div className="mt-6 space-y-6 text-sm leading-6 text-[#334155]">
        <Section title="Phạm vi dịch vụ">
          <p>
            NextClass (<span className="font-medium">nextclass.vn</span>) là nền tảng web hỗ trợ
            giáo viên dạy thêm và cơ sở bồi dưỡng quản lý lịch dạy, điểm danh, lưu đề và chấm bài
            kiểm tra, tính học phí và xuất phiếu gửi phụ huynh qua Zalo. Tất cả tài khoản sử dụng
            trực tiếp trên một hệ thống chung tại{" "}
            <span className="font-medium">nextclass.vn</span>.
          </p>
          <p>
            Chế độ mở lớp học mẫu cho khách chỉ lưu tạm trên trình duyệt của thiết bị đang dùng và
            không đồng bộ lên máy chủ; thầy cô không nên dùng chế độ này để lưu dữ liệu lớp thật.
          </p>
        </Section>

        <Section title="Gói dịch vụ, học phí và chứng từ">
          <p>
            Dịch vụ đăng ký theo chu kỳ năm học (12 tháng), thanh toán chuyển khoản một lần.
            NextClass không lưu thông tin thẻ và không tự trừ tiền gia hạn.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>NextClass Plus:</strong> 3.500.000đ/năm đầu; gia hạn từ năm thứ 2 là
              1.500.000đ/năm. Không giới hạn số lớp và học sinh. Bao gồm xếp thời khóa biểu tuần
              (T2–CN), điểm danh 4 trạng thái (có mặt, nghỉ có phép, nghỉ không phép, học bù), tự
              trừ buổi nghỉ có phép, 3 chế độ thu học phí (thu sau theo buổi, thu trước theo tháng,
              theo gói buổi), xuất phiếu học phí VietQR gửi Zalo và theo dõi tình trạng đóng tiền
              từng kỳ.
            </li>
            <li>
              <strong>NextClass Pro:</strong> 5.500.000đ/năm đầu; gia hạn từ năm thứ 2 là
              2.200.000đ/năm. Không giới hạn số lớp và học sinh. Bao gồm toàn bộ tính năng gói Plus,
              cộng thêm tạo đề và phiếu trả lời 3 phần trắc nghiệm kèm tự luận, đính kèm file đề
              (PDF/ảnh) và lời giải mẫu (chữ/ảnh), gửi link{" "}
              <span className="font-medium">nextclass.vn/thi/...</span> qua Zalo để học sinh nộp
              bài, chấm điểm trắc nghiệm tức thì (tính điểm Đúng/Sai lũy tiến), AI gợi ý chấm bài
              tự luận theo lời giải mẫu, thống kê phổ điểm – câu sai nhiều – thứ hạng và xuất phiếu
              báo điểm gửi Zalo.
            </li>
          </ul>
          <p>
            <strong>Nâng cấp giữa kỳ:</strong> Thầy cô đang dùng gói Plus có thể nâng cấp lên gói
            Pro bất cứ lúc nào theo mức phí chênh lệch được xác nhận tại thời điểm nâng cấp.
          </p>
          <p>
            <strong>Thuế và chứng từ thanh toán:</strong> Giá niêm yết là mức phí cho 12 tháng sử
            dụng. Khi cần chứng từ xác nhận thanh toán hoặc hóa đơn theo quy định hiện hành, thầy cô
            gửi thông tin cá nhân hoặc cơ sở khi kích hoạt gói.
          </p>
        </Section>

        <Section title="Dùng thử 30 ngày miễn phí">
          <p>
            Tài khoản đăng ký mới được dùng thử miễn phí 30 ngày trên{" "}
            <span className="font-medium">nextclass.vn</span> mà không cần thẻ thanh toán (bao gồm
            các tính năng chấm bài và AI gợi ý chấm tự luận). Khi kích hoạt gói năm, toàn bộ danh
            sách lớp, học sinh và dữ liệu đã nhập trong thời gian dùng thử được giữ nguyên.
          </p>
          <p>
            Sau 30 ngày nếu chưa kích hoạt gói năm, tài khoản sẽ tạm dừng các thao tác tạo lớp mới,
            thêm học sinh, tạo đề/chấm bài hoặc xuất phiếu mới; dữ liệu cũ vẫn được lưu giữ thêm{" "}
            <strong>30 ngày</strong> để thầy cô quay lại kích hoạt khi cần, theo đúng thời hạn nêu
            tại{" "}
            <Link href="/privacy" className={linkClass}>
              Chính sách bảo mật
            </Link>
            .
          </p>
        </Section>

        <Section title="Chính sách hoàn tiền và gia hạn">
          <p>
            Vì hệ thống đã có 30 ngày dùng thử trước khi thanh toán, khoản phí hợp đồng 12 tháng sau
            khi kích hoạt gói sẽ không hoàn lại nếu thầy cô ngừng dạy hoặc thay đổi nhu cầu sử dụng
            giữa chừng.
          </p>
          <p>
            NextClass hoàn lại phần phí tương ứng với thời gian chưa sử dụng nếu xảy ra sự cố kỹ
            thuật nghiêm trọng từ phía NextClass làm gián đoạn việc sử dụng quá{" "}
            <strong>72 giờ liên tục</strong> mà không khắc phục được (không tính lịch bảo trì có
            báo trước hoặc sự cố đường truyền phía người dùng), hoặc hoàn khoản tiền thầy cô chuyển
            nhầm/trùng giao dịch.
          </p>
        </Section>

        <Section title="Đề thi, bài làm và AI gợi ý chấm bài">
          <p>
            Ngoài việc gửi đề qua nhóm Zalo như thói quen hằng ngày, thầy cô có thể đính kèm file
            đề (PDF hoặc ảnh JPG, PNG, WEBP) cùng lời giải mẫu (chữ hoặc ảnh) lên hệ thống để tiện
            đối chiếu khi chấm. NextClass cung cấp đường dẫn làm bài (
            <span className="font-medium">nextclass.vn/thi/...</span>) có lịch mở/đóng và tùy chọn
            cho xem đáp án để học sinh chọn tên mình, nhập đáp án trắc nghiệm và nộp bài tự luận
            (gõ chữ hoặc chụp ảnh) trên điện thoại.
          </p>
          <p>
            Tính năng <strong>AI gợi ý chấm bài</strong> chỉ chạy khi thầy cô chủ động bấm nút, dùng
            để đối chiếu bài làm tự luận với lời giải mẫu và trả về bản nháp điểm kèm nhận xét từng
            bước. Kết quả từ AI chỉ mang tính tham khảo và có thể sai sót với ảnh chụp mờ, chữ viết
            khó đọc hoặc barem chưa rõ. Thầy cô cần rà soát, chỉnh sửa nếu chưa khớp và bấm lưu
            trước khi xuất phiếu báo điểm gửi phụ huynh.
          </p>
          <p>
            Thầy cô chịu trách nhiệm về quyền sử dụng và nội dung của file đề bài, lời giải mẫu và
            hình ảnh tải lên hệ thống; không tải lên tài liệu vi phạm pháp luật, chứa mã độc hoặc
            xâm phạm quyền riêng tư của người khác.
          </p>
        </Section>

        <Section title="Thu học phí và phiếu VietQR">
          <p>
            Việc thu học phí diễn ra trực tiếp giữa thầy cô và phụ huynh. NextClass chỉ tính số buổi
            từ dữ liệu điểm danh và dựng phiếu kèm mã QR theo cấu hình ngân hàng hoặc ảnh QR cá nhân
            thầy cô tải lên — hệ thống không thu hộ, không giữ tiền và không đối soát biến động số
            dư ngân hàng.
          </p>
          <p>
            Thầy cô cần kiểm tra kỹ tên ngân hàng, số tài khoản, tên người nhận hoặc ảnh QR cá nhân
            và số tiền trên phiếu trước khi gửi cho phụ huynh. Trạng thái “Đã thu” do thầy cô chủ
            động xác nhận. Nội dung chuyển khoản mặc định chỉ ghi tên học sinh và mã lớp, không kèm
            chữ “học phí”.
          </p>
        </Section>

        <Section title="Trách nhiệm tài khoản, tạm ngưng và chấm dứt">
          <p>
            Thầy cô có trách nhiệm giữ bảo mật tài khoản đăng nhập (email/mật khẩu hoặc tài khoản
            Google liên kết) và đảm bảo tính chính xác của danh sách học sinh, số điện thoại phụ
            huynh, mức học phí, đáp án và điểm số trước khi gửi ra ngoài. Quy định chi tiết về dữ
            liệu và xóa tài khoản nằm tại{" "}
            <Link href="/privacy" className={linkClass}>
              Chính sách bảo mật
            </Link>
            .
          </p>
          <p>
            NextClass có thể tạm khóa hoặc chấm dứt tài khoản nếu phát hiện hành vi lạm dụng hệ
            thống (tải tệp độc hại, tấn công dịch vụ, gian lận thanh toán) hoặc vi phạm pháp luật.
            NextClass không cam kết dịch vụ vận hành liên tục tuyệt đối 100% trong trường hợp bảo
            trì hoặc gián đoạn từ hạ tầng bên thứ ba.
          </p>
          <p>
            Hết hạn 12 tháng, thầy cô có thể gia hạn theo mức phí năm thứ 2 hoặc ngừng sử dụng mà
            không phát sinh phí phạt (dữ liệu được giữ thêm <strong>60 ngày</strong> trước khi xóa
            vĩnh viễn). NextClass có thể cập nhật điều khoản này khi thay đổi tính năng hoặc quy
            định pháp luật và sẽ hiển thị ngày cập nhật mới nhất ngay đầu trang.
          </p>
          <p>
            Mọi thắc mắc về gói dịch vụ và hỗ trợ kỹ thuật, vui lòng nhắn qua Zalo hỗ trợ trên trang
            hoặc gửi email tới{" "}
            <a href="mailto:hotro@nextclass.vn" className={linkClass}>
              hotro@nextclass.vn
            </a>
            .
          </p>
        </Section>
      </div>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-[#64748B]">
        <span>Đơn vị vận hành: Công ty TNHH Công nghệ Giáo dục NextClass</span>
        <Link href="/" className="font-medium text-[#2563EB] hover:underline">
          ← Quay lại trang chủ
        </Link>
      </footer>
    </main>
  );
}
