import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";
import { HOME_FAQS } from "@/data/landing-content";

const description =
  "Điểm danh, chấm trắc nghiệm và gửi phiếu Zalo trong 1 phút. Quản lý lớp dạy thêm gọn gàng, phụ huynh không cần tải app.";

export const metadata: Metadata = {
  title: { absolute: "NextClass — Điểm danh, chấm bài và gửi phiếu Zalo" },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    title: "NextClass — Điểm danh, chấm bài và gửi phiếu Zalo",
    description,
    url: "/",
    type: "website",
  },
};

const softwareJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "NextClass",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  offers: [
    {
      "@type": "Offer",
      name: "NextClass Plus",
      price: "3500000",
      priceCurrency: "VND",
      description: "3.500.000đ năm đầu, gia hạn 1.500.000đ/năm, tên miền phụ tengv.nextclass.vn",
    },
    {
      "@type": "Offer",
      name: "NextClass Pro",
      price: "5500000",
      priceCurrency: "VND",
      description: "5.500.000đ năm đầu, gia hạn 2.200.000đ/năm, tặng tên miền riêng .vn",
    },
  ],
  description,
  url: "https://nextclass.vn",
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HOME_FAQS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <LandingPage />
    </>
  );
}
