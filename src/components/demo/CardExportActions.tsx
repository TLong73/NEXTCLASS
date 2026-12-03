"use client";

import { useEffect, type RefObject } from "react";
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
          className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-3 text-sm font-semibold text-white disabled:opacity-60 ${
            copied ? "bg-[#16A34A]" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
          }`}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Đã copy! Mở Zalo và bấm Dán" : "Copy ảnh gửi Zalo"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void downloadCardImage(cardRef, fileName)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-sm font-semibold text-[#0F172A] disabled:opacity-60"
        >
          <DownloadIcon />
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

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5 9.5 17 19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4v11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m7.5 11.5 4.5 4.5 4.5-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
