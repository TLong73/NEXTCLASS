import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { NextClassLogo } from "@/components/NextClassLogo";

const UPDATED_AT = "05/12/2026";

export const metadata: Metadata = {
  title: "Chính sách bảo mật | NextClass",
  description:
    "Cách NextClass lưu trữ và bảo vệ dữ liệu lớp học: thông tin thầy cô, danh sách học sinh, điểm danh, bài kiểm tra và tài khoản nhận học phí.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-heading text-base font-bold text-[#0F172A]">{title}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8 sm:py-12">
      <Link href="/" aria-label="Về trang chủ NextClass" className="inline-flex">
        <NextClassLogo size="sm" />
      </Link>

      <h1 className="font-heading mt-8 text-2xl font-extrabold text-[#0F172A]">
        Chính sách bảo mật
      </h1>
      <p className="mt-1 text-xs text-[#64748B]">Cập nhật lần cuối: {UPDATED_AT}</p>

      <div className="mt-6 space-y-6 text-sm leading-6 text-[#334155]">
        <Section title="NextClass lưu những gì">
          <p>Hệ thống chỉ lưu những thông tin phục vụ trực tiếp cho việc quản lý lớp học:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Thầy cô:</strong> tên hoặc tên cơ sở, môn dạy, số Zalo, email. Mật khẩu được
              mã hóa một chiều, đội ngũ NextClass không thể xem được.
            </li>
            <li>
              <strong>Lớp học:</strong> tên lớp, lịch học trong tuần, đơn giá mỗi buổi, hình thức
              thu học phí (thu sau theo buổi học, thu trước theo tháng hoặc theo gói buổi) và lịch sử
              điểm danh.
            </li>
            <li>
              <strong>Học sinh:</strong> họ tên, số điện thoại phụ huynh và ghi chú riêng do thầy cô
              nhập.
            </li>
            <li>
              <strong>Bài kiểm tra:</strong> cấu hình đáp án, lời giải mẫu của thầy cô, bài làm
              học sinh nộp qua link, điểm số và nhận xét.
            </li>
            <li>
              <strong>Học phí:</strong> số buổi tính phí, khoản miễn giảm hoặc phụ thu, tổng tiền,
              trạng thái đã thu hay chưa thu, cùng thông tin ngân hàng, số tài khoản hoặc ảnh QR
              cá nhân thầy cô tải lên để nhận tiền.
            </li>
          </ul>
        </Section>

        <Section title="Mục đích sử dụng dữ liệu">
          <p>
            Dữ liệu chỉ được dùng để vận hành lớp học của chính thầy cô: điểm danh, chấm bài, tính
            học phí và xuất phiếu gửi Zalo. NextClass không mua bán dữ liệu, không chia sẻ cho bên
            thứ ba để quảng cáo và không tự ý liên hệ với phụ huynh hay học sinh.
          </p>
        </Section>

        <Section title="Ai xem được dữ liệu">
          <p>
            Mỗi giáo viên có một không gian làm việc riêng biệt. Thầy cô khác không thể xem danh
            sách lớp, điểm số hay thông tin học phí của thầy cô.
          </p>
          <p>
            Khi thầy cô gửi link làm bài (<span className="font-medium">nextclass.vn/thi/...</span>)
            vào nhóm lớp, học sinh mở link chỉ thấy tên lớp, tên bài kiểm tra và tên các bạn trong
            lớp để chọn đúng tên mình nộp bài — tuyệt đối không xem được điểm số, số điện thoại hay
            học phí của người khác.
          </p>
          <p>
            Phụ huynh chỉ thấy ảnh phiếu báo điểm hoặc phiếu báo học phí do chính thầy cô copy gửi
            qua Zalo. NextClass không tự gửi tin nhắn và không can thiệp vào tài khoản Zalo của thầy
            cô.
          </p>
        </Section>

        <Section title="Dữ liệu lưu ở đâu và các dịch vụ kết nối">
          <p>
            Khi mở lớp học mẫu ở chế độ khách, dữ liệu chỉ lưu tạm trên trình duyệt của thiết bị
            đang dùng, chưa gửi lên máy chủ. Nếu thầy cô xóa dữ liệu trình duyệt, phần này sẽ mất.
          </p>
          <p>
            Sau khi đăng ký tài khoản dùng thử hoặc sử dụng chính thức, dữ liệu được lưu trữ bảo mật
            trên hệ thống cơ sở dữ liệu Supabase và vận hành qua Vercel. Nếu đăng nhập bằng Google,
            NextClass chỉ nhận email và tên hiển thị, không biết mật khẩu Google của thầy cô.
          </p>
          <p>
            Khi dùng tính năng AI chấm bài theo lời giải mẫu, nội dung bài làm và lời giải mẫu chỉ
            được gửi qua kết nối mã hóa tới dịch vụ xử lý AI để đối chiếu chấm điểm và viết nhận
            xét, không dùng để huấn luyện mô hình công khai.
          </p>
          <p>
            Khi tạo mã VietQR tự động, thông tin ngân hàng, số tài khoản, số tiền và nội dung chuyển
            khoản (tên học sinh và mã lớp) được gửi tới cổng tạo ảnh VietQR để sinh mã. Ảnh QR cá
            nhân do thầy cô tự tải lên chỉ lưu riêng trong tài khoản của thầy cô.
          </p>
        </Section>

        <Section title="Tiền học phí">
          <p>
            NextClass không thu hộ và không giữ tiền học phí. Phụ huynh chuyển khoản trực tiếp vào
            tài khoản ngân hàng của thầy cô. Nội dung chuyển khoản mặc định chỉ ghi tên học sinh và
            mã lớp, không kèm chữ “học phí”.
          </p>
          <p>
            Hệ thống không lưu thông tin thẻ ngân hàng và không tự động trừ tiền gia hạn hằng tháng
            hay hằng năm của thầy cô.
          </p>
        </Section>

        <Section title="Trách nhiệm với thông tin học sinh">
          <p>
            Danh sách học sinh và số điện thoại phụ huynh do thầy cô chủ động nhập lên hệ thống.
            Thầy cô nên thông báo trước cho phụ huynh về việc sử dụng thông tin này để điểm danh,
            báo điểm và gửi thông báo học phí.
          </p>
        </Section>

        <Section title="Thời hạn lưu giữ và xóa dữ liệu">
          <p>
            Thầy cô có thể chủ động chỉnh sửa hoặc xóa từng học sinh, từng bài kiểm tra hay từng lớp
            học bất cứ lúc nào ngay trong trang quản lý.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Sau khi hết 7 ngày dùng thử (chưa đăng ký gói năm):</strong> NextClass vẫn giữ
              nguyên dữ liệu lớp học trong <strong>30 ngày</strong> để thầy cô không phải nhập lại
              từ đầu nếu quyết định nâng cấp; quá 30 ngày chưa kích hoạt gói, dữ liệu dùng thử sẽ tự
              động xóa.
            </li>
            <li>
              <strong>Sau khi hết hạn hợp đồng năm học (12 tháng):</strong> Dữ liệu được giữ thêm{" "}
              <strong>60 ngày</strong> để thầy cô gia hạn năm học mới hoặc kịp lưu lại bảng điểm,
              sổ học phí; sau thời hạn này, toàn bộ dữ liệu lớp sẽ được xóa vĩnh viễn.
            </li>
            <li>
              <strong>Yêu cầu xóa ngay lập tức:</strong> Khi muốn xóa toàn bộ tài khoản trước thời
              hạn, thầy cô nhắn qua Zalo hỗ trợ hoặc gửi email tới{" "}
              <a
                href="mailto:hotro@nextclass.vn"
                className="font-medium text-[#2563EB] underline-offset-2 hover:underline"
              >
                hotro@nextclass.vn
              </a>
              . NextClass sẽ xác nhận chính chủ và xóa sạch dữ liệu trong vòng <strong>24 giờ</strong>
              .
            </li>
          </ul>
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