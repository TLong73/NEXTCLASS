import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Be_Vietnam_Pro } from "next/font/google";
import { TextInputGuard } from "@/components/TextInputGuard";
import { ZaloFloatingButton } from "@/components/ZaloFloatingButton";
import "./globals.css";

const SITE = "https://nextclass.vn";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["vietnamese"],
  weight: ["600", "700", "800"],
  variable: "--font-jakarta",
});

const beVietnam = Be_Vietnam_Pro({
  subsets: ["vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-vietnam",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "NextClass — Điểm danh, chấm bài và gửi phiếu Zalo",
    template: "%s — NextClass",
  },
  description:
    "Điểm danh, chấm trắc nghiệm 3 phần và gửi phiếu Zalo trong 1 phút. Phụ huynh không cần tải app. Plus 3,5 triệu/năm, Pro 5,5 triệu/năm tặng tên miền .vn.",
  applicationName: "NextClass",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: SITE,
    siteName: "NextClass",
    title: "NextClass — Điểm danh, chấm bài và gửi phiếu Zalo",
    description:
      "Quản lý lớp dạy thêm gọn gàng. Điểm danh, chấm bài, gửi phiếu Zalo. Phụ huynh không cần tải app.",
  },
  twitter: {
    card: "summary_large_image",
    title: "NextClass — Điểm danh, chấm bài và gửi phiếu Zalo",
    description: "Điểm danh, chấm trắc nghiệm và gửi phiếu Zalo trong 1 phút. Phụ huynh không cần tải app.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" spellCheck={false} className={`${jakarta.variable} ${beVietnam.variable} scroll-smooth`} suppressHydrationWarning>
      <body className="bg-[#F8FAFC] text-[#0F172A] antialiased" suppressHydrationWarning>
        {children}
        <TextInputGuard />
        <ZaloFloatingButton />
      </body>
    </html>
  );
}
