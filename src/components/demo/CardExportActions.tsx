"use client";

import { useEffect, type RefObject } from "react";
import { Check, Copy, Download } from "lucide-react";
import { useCopyCardImage } from "@/hooks/useCopyCardImage";

export function CardExportActions({
  cardRef,
  fileName,
  onCopied,
}: {
  cardRef: RefObject<HTMLDivElement | null>;
  fileName: string;
  onCopied?: () => void;
}) {
  const { phase, toast, copyImageToClipboard, downloadCardImage } = useCopyCardImage();
  const copied = phase === "copied";
  const busy = phase === "busy";

  useEffect(() => {
    if (copied) onCopied?.();
  }, [copied, onCopied]);

  return (
    <>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => copyImageToClipboard(cardRef, fileName)}
          className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
            copied ? "bg-[#16A34A]" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
          }`}
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Đã copy! Mở Zalo và bấm Dán" : "Copy ảnh"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void downloadCardImage(cardRef, fileName)}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          Tải ảnh
        </button>
      </div>
      {toast ? (
        <p
          role="status"
          className="fixed bottom-24 left-1/2 z-30 w-[min(92vw,28rem)] -translate-x-1/2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-center text-sm font-medium text-[#0F172A] shadow-none md:bottom-6"
        >
          {toast}
        </p>
      ) : null}
    </>
  );
}