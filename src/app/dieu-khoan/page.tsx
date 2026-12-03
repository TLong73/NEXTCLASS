import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { NextClassLogo } from "@/components/NextClassLogo";

const UPDATED_AT = "04/12/2026";

const linkClass = "font-medium text-[#2563EB] underline-offset-2 hover:underline";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng",
  description:
    "Gói Plus, gói Pro, giá, cách thanh toán và trách nhiệm khi dùng NextClass theo hợp đồng năm học.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-heading text-base font-bold text-[#0F172A]">{title}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}

// TODO: trang này còn thiếu, cần chốt rồi bổ sung:
// 1. Chính sách hoàn tiền (hợp đồng 12 tháng, chuyển khoản trước một lần).
// 2. Tên miền riêng .vn từ năm thứ 2: ai trả phí duy trì, tên miền đứng tên ai.
// 3. Giá đã gồm VAT chưa, có xuất hóa đơn không.
export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8">
      <Link href="/" aria-label="Về trang NextClass">
        <NextClassLogo size="sm" />
      </Link>
      <h1 className="font-heading mt-8 text-2xl font-extrabold">Điều khoản sử dụng</h1>
      <p className="mt-1 text-xs text-[#64748B]">Cập nhật lần cuối: {UPDATED_AT}</p>

      <div className="mt-6 space-y-6 text-sm leading-6 text-[#334155]">
        <Section title="Dịch vụ dành cho ai">
          <p>
            NextClass dành cho giáo viên và cơ sở dạy thêm. Thầy cô dùng để quản lý lớp, điểm danh,
            chấm phiếu trắc nghiệm và làm phiếu báo học phí.
          </p>
        </Section>

        <Section title="Gói và giá">
          <p>
            Hợp đồng theo năm học, 12 tháng, chuyển khoản một lần. NextClass không trừ tiền tự động
            hằng tháng.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Gói Plus: 3.500.000đ năm đầu, từ năm thứ 2 là 1.500.000đ/năm. Tối đa 2 lớp, 80 học
              sinh. Dùng tên miền phụ dạng tengv.nextclass.vn.
            </li>
            <li>
              Gói Pro: 5.500.000đ năm đầu, từ năm thứ 2 là 2.200.000đ/năm. Không giới hạn số lớp, tối
              đa 250 học sinh. Có chấm phiếu trả lời 3 phần theo chuẩn GDPT 2026.
            </li>
          </ul>
          <p>
            Gói Pro được tặng tên miền riêng .vn trong năm đầu. NextClass đăng ký tên miền và trỏ về
            lớp của thầy cô sau khi thầy cô đã ký hợp đồng và chuyển khoản.
          </p>
        </Section>

        <Section title="Dùng thử 7 ngày">
          <p>
            Dùng thử 7 ngày trên lớp thật, không cần thẻ, trên tên miền phụ tengv.nextclass.vn. Ký hợp
            đồng thì dữ liệu đã nhập được giữ nguyên.
          </p>
          <p>Hết hạn mà chưa ký hợp đồng thì tài khoản ngừng nhận học sinh mới.</p>
        </Section>

        <Section title="Đề thi và bài làm">
          <p>
            Thầy cô gửi đề cho học sinh qua Zalo như thường lệ. NextClass chỉ nhận đáp án học sinh tô
            trên phiếu trả lời, không lưu file đề.
          </p>
        </Section>

        <Section title="Học phí và phiếu">
          <p>
            Việc thu học phí là giữa thầy cô và phụ huynh. NextClass chỉ tạo phiếu và mã QR, không giữ
            tiền và không đối chiếu giao dịch. Trạng thái “Đã thu” do thầy cô tự bấm.
          </p>
          <p>
            Điểm, số buổi và số tiền trên phiếu được tính từ dữ liệu thầy cô nhập. Thầy cô xem lại
            trước khi gửi cho phụ huynh.
          </p>
        </Section>

        <Section title="Dữ liệu và hết hợp đồng">
          <p>
            Thầy cô chịu trách nhiệm về thông tin học sinh và phụ huynh mình nhập vào. Cách NextClass
            lưu và xóa dữ liệu nằm trong{" "}
            <Link href="/privacy" className={linkClass}>
              Chính sách bảo mật
            </Link>
            .
          </p>
          <p>
            Hết 12 tháng, thầy cô gia hạn theo giá từ năm thứ 2 ở trên. Nếu không gia hạn, dữ liệu
            lớp được xử lý theo mục Xóa dữ liệu trong Chính sách bảo mật. Cần giải đáp thắc mắc, vui lòng nhắn{" "}
            <a href="mailto:hotro@nextclass.vn" className={linkClass}>
              hotro@nextclass.vn
            </a>
            .
          </p>
        </Section>
      </div>

      <p className="mt-10 text-xs text-[#64748B]">
        Đơn vị vận hành: Công ty TNHH Công nghệ Giáo dục NextClass
      </p>
    </main>
  );
}