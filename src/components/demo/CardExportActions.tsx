"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { toBlob } from "html-to-image";
import { useCopyCardImage } from "@/hooks/useCopyCardImage";

function supportsImageFileShare(): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }
  try {
    const probe = new File([new Uint8Array(1)], "nextclass.png", { type: "image/png" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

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

  const [canShareFiles, setCanShareFiles] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [localToast, setLocalToast] = useState("");
  const toastTimerRef = useRef<number | null>(null);

  const onCopiedRef = useRef(onCopied);
  useEffect(() => {
    onCopiedRef.current = onCopied;
  }, [onCopied]);

  const wasCopiedRef = useRef(false);
  useEffect(() => {
    if (copied && !wasCopiedRef.current) {
      wasCopiedRef.current = true;
      onCopiedRef.current?.();
    } else if (!copied) {
      wasCopiedRef.current = false;
    }
  }, [copied]);

  useEffect(() => {
    setCanShareFiles(supportsImageFileShare());
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showLocalToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setLocalToast(message);
    toastTimerRef.current = window.setTimeout(() => {
      setLocalToast("");
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const shareCardImage = useCallback(async () => {
    const node = cardRef.current;
    if (!node || shareBusy || busy) return;
    setShareBusy(true);
    try {
      const blob = await toBlob(node, {
        pixelRatio: 2,
        backgroundColor: "#FFFFFF",
      });
      if (!blob) {
        showLocalToast("Không tạo được ảnh để chia sẻ. Bạn hãy bấm Tải ảnh.");
        return;
      }
      const safeName = fileName.endsWith(".png") ? fileName : `${fileName}.png`;
      const file = new File([blob], safeName, { type: "image/png" });
      await navigator.share({ files: [file] });
      onCopiedRef.current?.();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        showLocalToast("Trình duyệt chặn chia sẻ nhanh. Hãy bấm Tải ảnh để gửi Zalo.");
        return;
      }
      showLocalToast("Không mở được menu chia sẻ. Bạn hãy bấm Tải ảnh.");
    } finally {
      setShareBusy(false);
    }
  }, [busy, cardRef, fileName, shareBusy, showLocalToast]);

  const activeToast = localToast || toast;

  return (
    <>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={busy || shareBusy}
          onClick={() => void copyImageToClipboard(cardRef, fileName)}
          className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
            copied ? "bg-[#16A34A]" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
          }`}
        >
          {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
          <span>{copied ? "Đã copy! Mở Zalo và bấm Dán" : "Copy ảnh"}</span>
        </button>

        <div className={canShareFiles ? "grid grid-cols-2 gap-2" : "flex flex-col"}>
          {canShareFiles ? (
            <button
              type="button"
              disabled={busy || shareBusy}
              onClick={() => void shareCardImage()}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2.5 text-sm font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>{shareBusy ? "Đang mở..." : "Chia sẻ"}</span>
            </button>
          ) : null}

          <button
            type="button"
            disabled={busy || shareBusy}
            onClick={() => void downloadCardImage(cardRef, fileName)}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Tải ảnh</span>
          </button>
        </div>
      </div>

      {activeToast ? (
        <p
          role="status"
          className="pointer-events-none fixed bottom-[max(6.5rem,calc(env(safe-area-inset-bottom)+5.5rem))] left-1/2 z-[60] w-[min(92vw,28rem)] -translate-x-1/2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-center text-sm font-medium text-[#0F172A] shadow-lg md:bottom-6"
        >
          {activeToast}
        </p>
      ) : null}
    </>
  );
}
