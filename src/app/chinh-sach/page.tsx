import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { NextClassLogo } from "@/components/NextClassLogo";

const UPDATED_AT = "04/12/2026";

export const metadata: Metadata = {
  title: "Chính sách bảo mật",
  description:
    "Cách NextClass lưu và giữ dữ liệu lớp học: thông tin thầy cô, danh sách học sinh, điểm danh, điểm số và tài khoản nhận học phí.",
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
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8">
      <Link href="/" aria-label="Về trang NextClass">
        <NextClassLogo size="sm" />
      </Link>
      <h1 className="font-heading mt-8 text-2xl font-extrabold">Chính sách bảo mật</h1>
      <p className="mt-1 text-xs text-[#64748B]">Cập nhật lần cuối: {UPDATED_AT}</p>

      <div className="mt-6 space-y-6 text-sm leading-6 text-[#334155]">
        <Section title="NextClass lưu những gì">
          <p>Chỉ những thứ cần để chạy lớp:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Thầy cô: tên hoặc tên cơ sở, môn dạy, số Zalo, email. Mật khẩu được mã hóa, NextClass
              không xem được.
            </li>
            <li>Lớp: tên lớp, lịch học, đơn giá mỗi buổi, điểm danh.</li>
            <li>Học sinh: họ tên, số điện thoại phụ huynh và ghi chú do thầy cô nhập.</li>
            <li>
              Bài kiểm tra: đáp án học sinh tô trên phiếu trả lời, điểm và nhận xét của thầy cô.
            </li>
            <li>
              Học phí: số buổi tính phí, khoản điều chỉnh, tổng tiền, đã thu hay chưa thu, cùng ngân
              hàng, số tài khoản hoặc ảnh QR thầy cô dùng để nhận tiền.
            </li>
          </ul>
        </Section>

        <Section title="Dùng để làm gì">
          <p>
            Để điểm danh, chấm điểm và tính học phí đúng lớp của thầy cô. NextClass không bán dữ liệu
            và không gửi quảng cáo cho phụ huynh, học sinh.
          </p>
        </Section>

        <Section title="Ai xem được">
          <p>Mỗi giáo viên một không gian riêng. Thầy cô khác không xem được lớp của thầy cô.</p>
          <p>
            Phụ huynh chỉ thấy ảnh phiếu điểm, phiếu học phí mà thầy cô tự copy gửi vào Zalo.
            NextClass không nhắn tin cho phụ huynh và không đăng nhập hộ vào Zalo.
          </p>
        </Section>

        <Section title="Dữ liệu nằm ở đâu">
          <p>
            Khi mở lớp học mẫu hoặc dùng với tư cách khách, dữ liệu chỉ nằm trong trình duyệt của thầy
            cô, chưa gửi lên máy chủ. Xóa dữ liệu trình duyệt thì dữ liệu này mất.
          </p>
          <p>
            Sau khi đăng ký hoặc đăng nhập, dữ liệu được lưu trên Supabase, còn trang web chạy trên
            Vercel. Nếu đăng nhập bằng Google, NextClass không biết mật khẩu Google của thầy cô.
          </p>
          <p>
            Khi tạo mã VietQR tự động, ngân hàng, số tài khoản, số tiền và nội dung chuyển khoản (tên
            em và mã lớp) được gửi tới dịch vụ tạo ảnh VietQR để ra mã. Ảnh QR cá nhân thầy cô tải lên
            chỉ lưu trong tài khoản của thầy cô.
          </p>
        </Section>

        <Section title="Tiền học phí">
          <p>
            NextClass không giữ tiền học phí. Phụ huynh chuyển thẳng vào tài khoản của thầy cô. Nội
            dung chuyển khoản chỉ ghi tên em và lớp, không có chữ “học phí”.
          </p>
          <p>NextClass không lưu thẻ ngân hàng của thầy cô và không trừ tiền tự động.</p>
        </Section>

        <Section title="Thông tin của học sinh">
          <p>
            Tên học sinh và số phụ huynh do thầy cô nhập, nên thầy cô cần cho phụ huynh biết thông tin
            này được dùng để điểm danh, chấm điểm và báo học phí.
          </p>
        </Section>

        <Section title="Xóa dữ liệu">
          <p>Thầy cô sửa hoặc xóa từng học sinh, từng lớp ngay trong NextClass.</p>
          {/* TODO: ghi rõ số ngày giữ dữ liệu sau khi hết hợp đồng / hết 7 ngày dùng thử */}
          <p>
            Muốn xóa cả tài khoản, nhắn{" "}
            <a
              href="mailto:hotro@nextclass.vn"
              className="font-medium text-[#2563EB] underline-offset-2 hover:underline"
            >
              hotro@nextclass.vn
            </a>
            . NextClass xác nhận lại với thầy cô rồi mới xóa. Khi hết hợp đồng và thầy cô đã xác
            nhận, dữ liệu lớp cũng được xóa.
          </p>
        </Section>
      </div>

      <p className="mt-10 text-xs text-[#64748B]">
        Đơn vị vận hành: Công ty TNHH Công nghệ Giáo dục NextClass
      </p>
    </main>
  );
}