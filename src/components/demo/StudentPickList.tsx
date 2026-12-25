"use client";

import { useEffect, useState, type ReactNode } from "react";

const SENT_KEY = "nextclass-sent-cards";

export function useSentMarks() {
  const [sent, setSent] = useState<Record<string, true>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(SENT_KEY) || "{}") as Record<string, true>;
      setSent(parsed && typeof parsed === "object" ? parsed : {});
    } catch {
      setSent({});
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(SENT_KEY, JSON.stringify(sent));
    } catch {
      // Chế độ riêng tư hoặc bộ nhớ bị chặn: vẫn giữ dấu đã gửi trong phiên.
    }
  }, [hydrated, sent]);

  function mark(id: string) {
    setSent((current) => {
      if (current[id]) return current;
      return { ...current, [id]: true as const };
    });
  }

  return { sent, mark };
}

export type PickStudent = {
  id: string;
  name: string;
  phone: string;
  meta: string;
};

export function StudentPickList({
  query,
  onQuery,
  rows,
  selectedId,
  onSelect,
  onHistory,
  sent,
  emptyLabel,
  renderExtra,
}: {
  query: string;
  onQuery: (value: string) => void;
  rows: PickStudent[];
  selectedId: string;
  onSelect: (id: string) => void;
  onHistory?: (id: string) => void;
  sent: Record<string, true>;
  emptyLabel: string;
  renderExtra?: (id: string) => ReactNode;
}) {
  return (
    <div className="flex max-h-[280px] flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white md:max-h-[640px]">
      <label className="sticky top-0 border-b border-[#E2E8F0] bg-white p-2 text-xs font-medium text-[#475569]">
        Tìm học sinh
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Tên hoặc SĐT"
          className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-base md:text-sm"
        />
      </label>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {rows.length === 0 ? (
          <li className="px-3 py-4 text-sm text-[#64748B]">{emptyLabel}</li>
        ) : (
          rows.map((row) => {
            const active = row.id === selectedId;
            return (
              <li key={row.id} className="border-b border-[#E2E8F0] last:border-0" style={{ backgroundColor: active ? "#EFF6FF" : "#FFFFFF" }}>
                <div className="flex items-start gap-2 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => onSelect(row.id)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <span className="block truncate text-sm font-semibold">{row.name}</span>
                    <span className="block truncate text-[11px] text-[#64748B]">
                      {row.phone ? `${row.phone} · ` : ""}
                      {row.meta}
                    </span>
                  </button>
                  {onHistory ? (
                    <button
                      type="button"
                      onClick={() => onHistory(row.id)}
                      className="inline-flex min-h-9 shrink-0 cursor-pointer items-center rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB] md:min-h-0 md:px-1.5 md:py-0.5 md:text-[10px]"
                    >
                      Lịch sử
                    </button>
                  ) : null}
                  {sent[row.id] ? (
                    <span className="shrink-0 rounded-full bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                      Đã gửi
                    </span>
                  ) : null}
                </div>
                {renderExtra ? <div className="px-3 pb-2">{renderExtra(row.id)}</div> : null}
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}