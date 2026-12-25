"use client";

import { useState } from "react";
import { ExternalLink, Minus, Plus } from "lucide-react";

export function ExamFileViewer({
  url,
  name,
  type,
}: {
  url: string;
  name?: string;
  type: "pdf" | "image";
}) {
  const [open, setOpen] = useState(true);
  const [scale, setScale] = useState(1);

  return (
    <section className="min-w-0 bg-white lg:h-full">
      <div className="flex min-w-0 items-center justify-between gap-2 border-b border-[#E2E8F0] px-3 py-2">
        <p className="min-w-0 truncate text-sm font-semibold text-[#334155]">{name || "File đề"}</p>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="min-h-11 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#334155] lg:hidden"
          >
            {open ? "Thu gọn đề" : "Mở xem đề"}
          </button>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-[#2563EB] lg:hidden"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Mở đề toàn màn hình
          </a>
          {type === "image" && open ? (
            <span className="hidden items-center gap-1 lg:inline-flex">
              <button type="button" aria-label="Thu nhỏ" onClick={() => setScale((value) => Math.max(0.6, value - 0.2))} className="grid h-11 w-11 place-items-center rounded-lg border border-[#E2E8F0]">
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button type="button" aria-label="Phóng to" onClick={() => setScale((value) => Math.min(3, value + 0.2))} className="grid h-11 w-11 place-items-center rounded-lg border border-[#E2E8F0]">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </span>
          ) : null}
        </div>
      </div>
      {open ? (
        <div className="h-[42vh] overflow-auto bg-[#F8FAFC] lg:h-[calc(100%-41px)]">
          {type === "pdf" ? (
            <iframe title={name || "File đề"} src={url} className="h-full min-h-[42vh] w-full bg-white lg:min-h-full" />
          ) : (
            <div className="flex min-h-full items-start justify-center p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={name || "Đề bài"} style={{ width: `${scale * 100}%`, maxWidth: "none" }} className="bg-white" />
              <span className="ml-2 inline-flex flex-col gap-1 lg:hidden">
                <button type="button" aria-label="Phóng to" onClick={() => setScale((value) => Math.min(3, value + 0.25))} className="grid h-11 w-11 place-items-center rounded-lg border border-[#E2E8F0] bg-white">
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button type="button" aria-label="Thu nhỏ" onClick={() => setScale((value) => Math.max(0.6, value - 0.25))} className="grid h-11 w-11 place-items-center rounded-lg border border-[#E2E8F0] bg-white">
                  <Minus className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
