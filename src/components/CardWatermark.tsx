import { NextClassLogo } from "@/components/NextClassLogo";

export function CardWatermark({ className }: { className: string }) {
  return (
    <div className="mt-auto flex items-center gap-2 px-5 py-3">
      <NextClassLogo variant="mono" size="sm" showText={false} />
      <div className="flex min-w-0 flex-col">
        <p className="text-[10px] leading-4 text-[#64748B]">Hệ thống quản lý lớp học của {className}</p>
        <p className="text-[10px] leading-4 text-slate-400">Vận hành bởi NextClass</p>
      </div>
    </div>
  );
}
