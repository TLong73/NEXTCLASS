"use client";

export type DemoTab = "classroom" | "grade" | "tuition";

const tabs: { id: DemoTab; label: string }[] = [
  { id: "classroom", label: "Lớp học & Điểm danh" },
  { id: "grade", label: "Chấm bài & Phiếu điểm" },
  { id: "tuition", label: "Học phí & VietQR" },
];

function TabIcon({ id }: { id: DemoTab }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (id === "classroom") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <rect {...common} x="3" y="4" width="18" height="16" rx="2" />
        <path {...common} d="M3 9h18M8 4v5" />
      </svg>
    );
  }
  if (id === "grade") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path {...common} d="M7 4h10v16H7z" />
        <path {...common} d="M9 8h6M9 12h6M9 16h3" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <rect {...common} x="3" y="6" width="18" height="12" rx="2" />
      <path {...common} d="M3 10h18" />
    </svg>
  );
}

export function TabNav({
  tab,
  accent,
  onChange,
  placement,
  onHelp,
  onSample,
}: {
  tab: DemoTab;
  accent: string;
  onChange: (tab: DemoTab) => void;
  placement: "side" | "bottom";
  onHelp?: () => void;
  onSample?: () => void;
}) {
  if (placement === "bottom") {
    return (
      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[#E2E8F0] bg-white md:hidden"
        aria-label="Chức năng lớp học"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="grid grid-cols-3">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onChange(item.id)}
                  className="flex w-full flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-semibold"
                  style={{ color: active ? accent : "#64748B" }}
                >
                  <TabIcon id={item.id} />
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <aside className="sticky top-0 hidden h-screen flex-col border-r border-[#E2E8F0] bg-white px-3 py-5 md:flex">
      <p className="px-2 font-heading text-sm font-extrabold tracking-tight">NextClass</p>
      <p className="mt-1 px-2 text-xs text-[#64748B]">Lớp của thầy cô</p>
      <nav className="mt-6 flex flex-1 flex-col gap-1" aria-label="Chức năng lớp học">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onChange(item.id)}
              className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-sm"
              style={active ? { backgroundColor: "#F8FAFC", color: accent, boxShadow: "inset 0 0 0 1px #E2E8F0" } : { color: "#0F172A" }}
            >
              <TabIcon id={item.id} />
              <span className="font-semibold leading-5">{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="mt-4 flex flex-col gap-2 border-t border-[#E2E8F0] pt-3">
        <button type="button" onClick={onHelp} className="rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-[#1E3A8A] hover:bg-[#F8FAFC]">
          ? Hướng dẫn sử dụng
        </button>
        <button type="button" onClick={onSample} className="rounded-lg border border-[#E2E8F0] px-2.5 py-2 text-left text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]">
          Nạp nhanh lớp mẫu
        </button>
      </div>
    </aside>
  );
}
