import type { ReactNode } from "react";
import { CardWatermark } from "@/components/CardWatermark";

const CLASS_NAME = "Lớp Toán Thầy Minh Quân";
const QR_SIZE = 33;

function finderOn(x: number, y: number, ox: number, oy: number) {
  const lx = x - ox;
  const ly = y - oy;
  const edge = lx === 0 || ly === 0 || lx === 6 || ly === 6;
  const core = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
  return edge || core;
}

function moduleOn(x: number, y: number) {
  const n = QR_SIZE;
  const finders = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ] as const;

  for (const [ox, oy] of finders) {
    if (x >= ox - 1 && x <= ox + 7 && y >= oy - 1 && y <= oy + 7) {
      if (x < ox || y < oy || x > ox + 6 || y > oy + 6) return false;
      return finderOn(x, y, ox, oy);
    }
  }

  if (x === 6 || y === 6) return (x + y) % 2 === 0;

  const ax = n - 9;
  const ay = n - 9;
  if (x >= ax && x < ax + 5 && y >= ay && y < ay + 5) {
    const lx = x - ax;
    const ly = y - ay;
    if (lx === 0 || ly === 0 || lx === 4 || ly === 4) return true;
    return lx === 2 && ly === 2;
  }

  const hash = (x * 47 + y * 13 + ((x * y) % 11)) % 7;
  return hash < 3 || hash === 5;
}

function VietQrMatrix() {
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < QR_SIZE; y += 1) {
    for (let x = 0; x < QR_SIZE; x += 1) {
      if (moduleOn(x, y)) cells.push({ x, y });
    }
  }

  const logo = 9;
  const logoAt = Math.floor((QR_SIZE - logo) / 2);

  return (
    <svg viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`} className="h-full w-full" role="img" aria-label="Mã VietQR" shapeRendering="crispEdges">
      <rect width={QR_SIZE} height={QR_SIZE} fill="#FFFFFF" />
      {cells.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width={1} height={1} fill="#0F172A" />
      ))}
      <rect x={logoAt - 0.35} y={logoAt - 0.35} width={logo + 0.7} height={logo + 0.7} rx={1.15} fill="#FFFFFF" />
      <path
        d={`M ${logoAt + 1.15} ${logoAt + 1.7} L ${logoAt + logo / 2} ${logoAt + logo - 1.35} L ${logoAt + logo - 1.15} ${logoAt + 1.7}`}
        fill="none"
        stroke="#E11D2E"
        strokeWidth="1.45"
        strokeLinejoin="miter"
        strokeLinecap="butt"
      />
    </svg>
  );
}

function CardFooter() {
  return <CardWatermark className={CLASS_NAME} />;
}

function ScaledCard({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`@container absolute ${className}`}>
      <div className="relative w-full" style={{ aspectRatio: "4 / 5" }}>
        <div
          className="absolute top-0 left-0"
          style={{ width: 400, height: 500, transformOrigin: "top left", transform: "scale(calc(100cqw / 400px))" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const SHELL =
  "flex h-[500px] w-[400px] flex-col overflow-hidden rounded-2xl border border-slate-200 border-t-4 border-t-[#2563EB] bg-white shadow-xl shadow-slate-900/10";

export function HeroPreviewCards() {
  return (
    <div className="relative mx-auto h-[640px] w-full max-w-[560px] sm:h-[620px] lg:h-[540px]">
      <ScaledCard className="top-2 left-0 w-[84%] -rotate-1 sm:top-10 sm:w-[58%] sm:-rotate-2">
        <article className={SHELL}>
          <div className="px-5 pt-3 text-center">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-[#64748B]">PHIẾU BÁO KẾT QUẢ</p>
            <h3 className="font-heading text-[15px] font-extrabold leading-5">{CLASS_NAME}</h3>
            <p className="truncate text-[11px] text-[#64748B]">Đề khảo sát Hàm số & Đạo hàm - Số 01</p>
            <p className="mt-1 text-sm font-semibold">Nguyễn Minh Khang</p>
            <p className="text-[11px] text-[#64748B]">Hạng 1/12</p>
          </div>
          <div className="mx-auto mt-2 flex h-[118px] w-[118px] flex-col items-center justify-center rounded-full border-[6px] border-[#2563EB] bg-white">
            <p className="font-heading text-[28px] font-extrabold leading-none tracking-tight">9,75</p>
            <p className="mt-1 text-[10px] font-semibold text-[#64748B]">/ 10,00</p>
          </div>
          <table className="mx-5 mt-3 w-[calc(100%-2.5rem)] border-collapse text-left text-[12px]">
            <tbody>
              <ScoreLine label="Phần I · Trắc nghiệm" score="2,75" max="3,00" />
              <ScoreLine label="Phần II · Đúng/Sai" score="4,00" max="4,00" />
              <ScoreLine label="Phần III · Trả lời ngắn" score="3,00" max="3,00" />
            </tbody>
          </table>
          <div className="mx-5 mt-2 min-h-0">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Nhận xét của giáo viên</p>
            <p className="mt-1 text-[12px] leading-4">Câu 1: Thiếu ĐKXĐ. Câu 2: Sai dấu ở bước biến đổi</p>
          </div>
          <CardFooter />
        </article>
      </ScaledCard>

      <ScaledCard className="top-64 right-0 z-10 w-[84%] rotate-1 sm:top-0 sm:w-[58%] sm:rotate-2">
        <article className={SHELL}>
          <div className="px-5 pt-3 text-center">
            <h3 className="font-heading text-[13px] font-extrabold uppercase leading-5 tracking-wide">Phiếu báo học phí</h3>
            <p className="mt-1 text-[11px] text-[#64748B]">{CLASS_NAME}</p>
            <p className="text-sm font-semibold">Nguyễn Minh Khang</p>
          </div>
          <dl className="mx-5 mt-2 text-[12px]">
            <StatLine label="Tổng số buổi kỳ này" value="8 buổi" />
            <StatLine label="Số buổi tính phí" value="8 buổi" />
            <StatLine label="Đơn giá mỗi buổi" value="150.000đ" />
          </dl>
          <div className="mx-5 mt-2 border-t border-[#E2E8F0] pt-2 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Tổng số tiền</p>
            <p className="font-heading text-[26px] font-extrabold leading-none tracking-tight">1.200.000đ</p>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-1 text-center">
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#0F172A]">VIETQR</p>
            <div className="mt-1 h-[112px] w-[112px] border border-[#E2E8F0] bg-white p-1">
              <VietQrMatrix />
            </div>
            <p className="mt-1.5 text-[11px] font-semibold text-[#334155]">
              <span className="text-[#0A3D91]">napas</span> <span className="text-[#E87722]">247</span>
              <span className="text-[#94A3B8]"> | </span>
              MB
            </p>
            <p className="text-[11px] text-[#475569]">0987654321 • Số tiền: 1.200.000 VND</p>
            <p className="text-[11px] text-[#64748B]">Nguyen Minh Khang 12A1</p>
          </div>
          <CardFooter />
        </article>
      </ScaledCard>
    </div>
  );
}

function ScoreLine({ label, score, max }: { label: string; score: string; max: string }) {
  return (
    <tr className="border-b border-[#E2E8F0]">
      <td className="py-1.5 text-[#475569]">{label}</td>
      <td className="py-1.5 text-right font-heading font-bold">{score}</td>
      <td className="w-12 py-1.5 text-right text-[#64748B]">/ {max}</td>
    </tr>
  );
}

function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] py-1">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="shrink-0 font-semibold">{value}</dd>
    </div>
  );
}
