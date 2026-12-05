import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { NextClassLogo } from "@/components/NextClassLogo";

const UPDATED_AT = "05/12/2026";

const linkClass = "font-medium text-[#2563EB] underline-offset-2 hover:underline";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng | NextClass",
  description:
    "Quy định về gói NextClass Plus, NextClass Pro, thanh toán theo năm học, dùng thử 7 ngày và trách nhiệm sử dụng dịch vụ.",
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
            giáo viên dạy thêm và cơ sở bồi dưỡng quản lý lịch dạy, điểm danh, chấm bài kiểm tra
            và gửi phiếu báo học phí qua Zalo. Tất cả tài khoản sử dụng trực tiếp trên hệ thống
            chung <span className="font-medium">nextclass.vn</span>.
          </p>
        </Section>

        <Section title="Gói dịch vụ, học phí và hóa đơn">
          <p>
            Dịch vụ đăng ký theo chu kỳ năm học (12 tháng), thanh toán chuyển khoản một lần.
            NextClass không lưu thẻ và không tự động trừ tiền gia hạn.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>NextClass Plus:</strong> 3.500.000đ/năm đầu; gia hạn từ năm thứ 2 là
              1.500.000đ/năm. Không giới hạn số lớp và học sinh. Bao gồm xếp thời khóa biểu, điểm
              danh, tính buổi nghỉ phép – học bù, tạo phiếu học phí VietQR gửi Zalo và theo dõi công
              nợ từng kỳ.
            </li>
            <li>
              <strong>NextClass Pro:</strong> 5.500.000đ/năm đầu; gia hạn từ năm thứ 2 là
              2.200.000đ/năm. Không giới hạn số lớp và học sinh. Bao gồm toàn bộ tính năng gói Plus,
              cộng thêm chấm trắc nghiệm 3 phần chuẩn GDPT 2026 qua link Zalo, AI chấm bài theo lời
              giải mẫu, thống kê phổ điểm và xuất phiếu báo điểm gửi Zalo.
            </li>
          </ul>
          <p>
            <strong>Nâng cấp giữa kỳ:</strong> Thầy cô đang dùng gói Plus có thể nâng cấp lên gói
            Pro bất cứ lúc nào bằng cách thanh toán phần chênh lệch giữa hai gói.
          </p>
          <p>
            <strong>Thuế và hóa đơn:</strong> Giá niêm yết đã bao gồm thuế theo quy định hiện hành.
            Công ty TNHH Công nghệ Giáo dục NextClass xuất hóa đơn điện tử đầy đủ theo thông tin cá
            nhân hoặc cơ sở khi thầy cô yêu cầu.
          </p>
        </Section>

        <Section title="Dùng thử 7 ngày miễn phí">
          <p>
            Tài khoản đăng ký mới được dùng thử miễn phí 7 ngày với đầy đủ tính năng trên{" "}
            <span className="font-medium">nextclass.vn</span> mà không cần thẻ thanh toán. Khi ký
            hợp đồng và kích hoạt gói năm, toàn bộ danh sách lớp, học sinh và dữ liệu đã nhập trong
            thời gian dùng thử được giữ nguyên.
          </p>
          <p>
            Sau 7 ngày nếu chưa kích hoạt gói năm, tài khoản sẽ tạm khóa chức năng tạo lớp mới, thêm
            học sinh, chấm bài hoặc xuất phiếu mới; dữ liệu cũ vẫn được lưu giữ trong 30 ngày để
            thầy cô có thể quay lại kích hoạt bất cứ lúc nào.
          </p>
        </Section>

        <Section title="Chính sách hoàn tiền và gia hạn">
          <p>
            Vì hệ thống đã có 7 ngày dùng thử đầy đủ tính năng để thầy cô trải nghiệm trước khi
            thanh toán, khoản phí hợp đồng 12 tháng sau khi đã kích hoạt gói sẽ không hoàn lại trong
            trường hợp thầy cô ngừng dạy hoặc thay đổi nhu cầu sử dụng giữa chừng.
          </p>
          <p>
            NextClass hoàn lại phần phí tương ứng với thời gian chưa sử dụng nếu hệ thống phát sinh
            sự cố kỹ thuật nghiêm trọng từ phía NextClass làm gián đoạn việc sử dụng quá 72 giờ liên
            tục mà không khắc phục được, hoặc trong trường hợp thầy cô chuyển khoản nhầm/trùng giao
            dịch.
          </p>
        </Section>

        <Section title="Đề thi, chấm bài và AI hỗ trợ">
          <p>
            Thầy cô gửi đề thi cho học sinh qua nhóm Zalo như thói quen hằng ngày. NextClass cung
            cấp đường dẫn phiếu trả lời (<span className="font-medium">nextclass.vn/thi/...</span>)
            để học sinh nhập đáp án trên điện thoại mà không lưu trữ file đề gốc.
          </p>
          <p>
            Với tính năng AI chấm bài theo lời giải mẫu, kết quả chấm và lời nhận xét được tạo ra
            dựa trên lời giải thầy cô cung cấp để hỗ trợ rà soát nhanh. Thầy cô luôn có quyền chỉnh
            sửa điểm số và lời nhận xét trước khi xuất phiếu gửi cho phụ huynh.
          </p>
        </Section>

        <Section title="Thu học phí và phiếu VietQR">
          <p>
            Việc thu học phí diễn ra trực tiếp giữa thầy cô và phụ huynh. NextClass chỉ tính toán
            số buổi từ dữ liệu điểm danh và tạo phiếu kèm mã QR ngân hàng của thầy cô — hệ thống
            không thu hộ, không giữ tiền và không tự động đối soát biến động số dư. Trạng thái “Đã
            thu” do thầy cô chủ động xác nhận.
          </p>
        </Section>

        <Section title="Trách nhiệm sử dụng và chấm dứt hợp đồng">
          <p>
            Thầy cô chịu trách nhiệm về tính chính xác của danh sách học sinh, số điện thoại phụ
            huynh và mức học phí nhập lên hệ thống. Quy định về lưu trữ và xóa dữ liệu được nêu chi
            tiết tại{" "}
            <Link href="/privacy" className={linkClass}>
              Chính sách bảo mật
            </Link>
            .
          </p>
          <p>
            Hết hạn 12 tháng, thầy cô có thể gia hạn theo mức phí năm thứ 2 hoặc ngừng sử dụng mà
            không phát sinh phí phạt. Mọi thắc mắc về hợp đồng và hỗ trợ kỹ thuật, vui lòng nhắn qua
            Zalo hỗ trợ trên trang hoặc gửi email tới{" "}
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