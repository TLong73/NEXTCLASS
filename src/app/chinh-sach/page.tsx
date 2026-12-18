import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { NextClassLogo } from "@/components/NextClassLogo";

const UPDATED_AT = "17/12/2026";

export const metadata: Metadata = {
  title: "Chính sách bảo mật | NextClass",
  description:
    "Cách NextClass lưu trữ và bảo vệ dữ liệu lớp học: thông tin thầy cô, danh sách học sinh, điểm danh, đề bài, bài làm tự luận và thông tin nhận học phí VietQR.",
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
              mã hóa một chiều qua Supabase Auth, đội ngũ NextClass không thể xem được.
            </li>
            <li>
              <strong>Lớp học:</strong> tên lớp, lịch học trong tuần (T2–CN), đơn giá mỗi buổi,
              hình thức thu học phí (thu sau theo buổi học, thu trước theo tháng hoặc theo gói buổi),
              số buổi mỗi gói và lịch sử điểm danh (có mặt, nghỉ có phép, nghỉ không phép, học bù).
            </li>
            <li>
              <strong>Học sinh:</strong> họ tên, số điện thoại phụ huynh, ghi chú riêng do thầy cô
              nhập và số buổi còn lại (nếu lớp thu theo gói buổi).
            </li>
            <li>
              <strong>Bài kiểm tra và chấm bài:</strong> file đề bài (PDF hoặc ảnh JPG, PNG, WEBP)
              nếu thầy cô tải lên, lịch mở/đóng đề, cấu hình đáp án trắc nghiệm 3 phần, câu hỏi tự
              luận kèm điểm tối đa và lời giải mẫu (chữ hoặc ảnh), bài làm học sinh nộp qua link
              (đáp án trắc nghiệm, bài gõ chữ và ảnh chụp bài làm tự luận), bản điểm gợi ý của AI
              (khi thầy cô bấm dùng), điểm chính thức, nhận xét từng bước và nhận xét chung.
            </li>
            <li>
              <strong>Học phí:</strong> số buổi tính phí, khoản miễn giảm hoặc phụ thu kèm lý do,
              tổng tiền, trạng thái đã thu hay chưa thu, cùng thông tin ngân hàng, số tài khoản hoặc
              ảnh QR cá nhân thầy cô tải lên để nhận tiền.
            </li>
            <li>
              <strong>Dữ liệu tạm trên trình duyệt:</strong> lớp học mẫu ở chế độ khách và một số
              trạng thái thao tác (bài nộp lưu tạm trên máy, trạng thái đóng/mở đề thủ công, đánh
              dấu phiếu đã gửi) được lưu trong bộ nhớ trình duyệt (
              <span className="font-medium">localStorage</span>) của thiết bị đang dùng.
            </li>
          </ul>
        </Section>

        <Section title="Mục đích sử dụng dữ liệu">
          <p>
            Dữ liệu chỉ được dùng để vận hành lớp học của chính thầy cô: điểm danh, lưu đề và đối
            chiếu chấm bài (kể cả khi thầy cô chủ động bấm gợi ý chấm tự luận bằng AI), tính học
            phí và xuất phiếu gửi Zalo. NextClass không mua bán dữ liệu, không chia sẻ cho bên thứ
            ba để quảng cáo và không tự ý liên hệ với phụ huynh hay học sinh.
          </p>
        </Section>

        <Section title="Ai xem được dữ liệu">
          <p>
            Mỗi giáo viên có một không gian làm việc riêng biệt, được phân tách theo tài khoản bằng
            chính sách phân quyền dữ liệu (Row Level Security) trên Supabase. Thầy cô khác không thể
            xem danh sách lớp, đề bài, điểm số hay thông tin học phí của thầy cô.
          </p>
          <p>
            Khi thầy cô gửi link làm bài (<span className="font-medium">nextclass.vn/thi/...</span>)
            vào nhóm lớp, học sinh mở link chỉ thấy tên lớp, tên bài kiểm tra, trạng thái mở/đóng và
            danh sách tên trong lớp để chọn đúng tên mình nộp bài (cùng đáp án hoặc kết quả bài đã
            nộp của chính mình nếu thầy cô bật <strong>Cho xem đáp án</strong>) — không xem được
            điểm số, số điện thoại hay học phí của người khác.
          </p>
          <p>
            Phụ huynh chỉ thấy ảnh phiếu báo điểm hoặc phiếu báo học phí do chính thầy cô copy gửi
            qua Zalo. NextClass không tự gửi tin nhắn và không can thiệp vào tài khoản Zalo của thầy
            cô.
          </p>
          <p>
            Đội ngũ kỹ thuật NextClass không theo dõi nội dung lớp học; chỉ truy cập khi thầy cô
            chủ động yêu cầu hỗ trợ hoặc khi cần xử lý sự cố vận hành hệ thống.
          </p>
        </Section>

        <Section title="Dữ liệu lưu ở đâu và các dịch vụ kết nối">
          <p>
            Khi mở lớp học mẫu ở chế độ khách, dữ liệu chỉ lưu tạm trên trình duyệt của thiết bị
            đang dùng, chưa gửi lên máy chủ. Với một số dữ liệu tạm lưu trong{" "}
            <span className="font-medium">localStorage</span>, nếu thầy cô xóa dữ liệu trình duyệt,
            phần chưa đồng bộ lên máy chủ sẽ mất.
          </p>
          <p>
            Sau khi đăng ký tài khoản dùng thử hoặc sử dụng chính thức, dữ liệu lớp học được lưu
            trên cơ sở dữ liệu PostgreSQL của <strong>Supabase</strong>, tệp đề bài PDF/ảnh được lưu
            trong kho lưu trữ tệp của <strong>Supabase Storage</strong> (bucket{" "}
            <span className="font-medium">exam-files</span>), và ứng dụng web chạy qua{" "}
            <strong>Vercel</strong> với kết nối mã hóa HTTPS. Nếu đăng nhập bằng Google, NextClass
            chỉ nhận email và tên hiển thị qua Supabase Auth, không biết mật khẩu Google của thầy
            cô.
          </p>
          <p>
            Tính năng <strong>AI gợi ý chấm bài</strong> chỉ chạy khi thầy cô chủ động bấm nút. Khi
            đó, hệ thống gửi điểm tối đa, lời giải mẫu (chữ/ảnh) và bài làm tự luận của học sinh
            (chữ và tối đa 4 ảnh mỗi câu) qua kết nối HTTPS tới dịch vụ{" "}
            <strong>Google Gemini API</strong> (Gemini 2.5 Flash) để trả về điểm gợi ý và nhận xét
            từng bước cho thầy cô duyệt lại. Hệ thống không gửi họ tên học sinh, số điện thoại phụ
            huynh hay thông tin học phí sang dịch vụ AI. Dữ liệu gửi đi được xử lý theo chính sách
            bảo mật hiện hành của Google Gemini API.
          </p>
          <p>
            Khi tạo mã QR theo số tiền, thông tin ngân hàng, số tài khoản, số tiền và nội dung
            chuyển khoản (tên học sinh và mã lớp) được gửi tới cổng tạo ảnh VietQR (
            <span className="font-medium">img.vietqr.io</span>) để sinh mã. Ảnh QR cá nhân do thầy
            cô tự tải lên chỉ lưu riêng trong tài khoản của thầy cô.
          </p>
        </Section>

        <Section title="Tiền học phí">
          <p>
            NextClass không thu hộ và không giữ tiền học phí. Phụ huynh chuyển khoản trực tiếp vào
            tài khoản ngân hàng của thầy cô. Nội dung chuyển khoản mặc định chỉ ghi tên học sinh và
            mã lớp, không kèm chữ “học phí”.
          </p>
          <p>
            Hệ thống không lưu thông tin thẻ ngân hàng và không tự trừ tiền gia hạn hằng tháng hay
            hằng năm của thầy cô. Các gói năm học (12 tháng) được thanh toán một lần bằng chuyển
            khoản.
          </p>
        </Section>

        <Section title="Trách nhiệm với thông tin học sinh và bài làm">
          <p>
            Danh sách học sinh, số điện thoại phụ huynh, file đề bài và lời giải mẫu do thầy cô chủ
            động nhập hoặc tải lên; bài làm do học sinh chủ động nộp qua link của thầy cô. Thầy cô
            nên thông báo trước cho phụ huynh về việc sử dụng thông tin này để điểm danh, báo điểm
            và gửi phiếu học phí, đồng thời nhắc học sinh chỉ chụp phần bài làm, tránh đưa thông tin
            cá nhân nhạy cảm khác vào ảnh.
          </p>
        </Section>

        <Section title="Thời hạn lưu giữ và xóa dữ liệu">
          <p>
            Thầy cô có thể chủ động chỉnh sửa hoặc xóa từng học sinh, từng bài kiểm tra hay từng lớp
            học bất cứ lúc nào ngay trong trang quản lý.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Sau khi hết 30 ngày dùng thử (chưa đăng ký gói năm):</strong> NextClass giữ
              nguyên dữ liệu lớp học thêm <strong>30 ngày</strong> để thầy cô không phải nhập lại từ
              đầu nếu quyết định nâng cấp; quá 30 ngày chưa kích hoạt gói, dữ liệu dùng thử sẽ được
              xóa khỏi hệ thống.
            </li>
            <li>
              <strong>Sau khi hết hạn hợp đồng năm học (12 tháng):</strong> Dữ liệu được giữ thêm{" "}
              <strong>60 ngày</strong> để thầy cô gia hạn năm học mới hoặc kịp lưu lại bảng điểm, sổ
              học phí; sau thời hạn này, toàn bộ dữ liệu lớp sẽ được xóa vĩnh viễn.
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
              . NextClass sẽ xác nhận chính chủ và xóa dữ liệu hoạt động trong vòng{" "}
              <strong>24 giờ</strong>. Các bản sao lưu dự phòng do hạ tầng Supabase quản lý (nếu có)
              sẽ hết hạn và được ghi đè theo chu kỳ lưu trữ của nhà cung cấp hạ tầng.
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
