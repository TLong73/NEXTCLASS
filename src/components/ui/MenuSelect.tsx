"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Check, ChevronDown } from "lucide-react";

export type MenuOption = {
  value: string;
  label: string;
  hint?: string;
  search?: string;
};

export function useMenuDismiss(open: boolean, ref: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) onClose();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, ref, onClose]);
}

export function MenuSelect({
  value,
  options,
  onChange,
  ariaLabel,
  searchable = false,
  searchPlaceholder = "Tìm nhanh",
  className = "",
}: {
  value: string;
  options: MenuOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((item) => item.value === value) ?? options[0];
  const needle = query.trim().toLowerCase();
  const listed = options.filter((item) => {
    if (!needle) return true;
    const hay = `${item.label} ${item.hint ?? ""} ${item.search ?? ""}`.toLowerCase();
    return hay.includes(needle);
  });

  useMenuDismiss(open, boxRef, () => setOpen(false));

  return (
    <div className={`relative ${className}`} ref={boxRef}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-10 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-left text-sm font-semibold text-[#0F172A] hover:border-[#2563EB]"
      >
        <span className="min-w-0 truncate">{selected?.label ?? "Chọn"}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
      </button>
      {open ? (
        <div id={listId} className="absolute z-50 mt-1 w-full min-w-64 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-lg">
          {searchable ? (
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="mb-2 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm outline-none focus:border-[#2563EB]"
              autoFocus
            />
          ) : null}
          <ul className="max-h-64 overflow-y-auto">
            {listed.length === 0 ? <li className="px-2 py-2 text-sm text-[#64748B]">Không thấy mục này.</li> : null}
            {listed.map((item) => {
              const active = item.value === selected?.value;
              return (
                <li key={item.value}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(item.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm ${
                      active ? "bg-[#EFF6FF] font-semibold text-[#2563EB]" : "text-[#0F172A] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{item.label}</span>
                      {item.hint ? <span className={`block truncate text-xs ${active ? "text-[#2563EB]" : "text-[#64748B]"}`}>{item.hint}</span> : null}
                    </span>
                    {active ? <Check className="h-4 w-4 shrink-0" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
