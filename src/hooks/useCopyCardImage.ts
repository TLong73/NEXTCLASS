"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { toBlob, toPng } from "html-to-image";

const BASE_IMAGE_OPTIONS = {
  pixelRatio: 2,
  cacheBust: true,
  backgroundColor: "#ffffff",
} as const;

type Phase = "idle" | "busy" | "copied";

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function waitForAssets(node: HTMLElement) {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  const images = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    images.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    }),
  );
}

function buildImageOptions(node: HTMLElement) {
  const width = node.offsetWidth || 400;
  const height = Math.max(node.offsetHeight, node.scrollHeight) || 500;
  return {
    ...BASE_IMAGE_OPTIONS,
    width,
    height,
    style: {
      transform: "none",
      transformOrigin: "top left",
      width: `${width}px`,
      height: `${height}px`,
    },
  };
}

async function pngBlob(node: HTMLElement): Promise<Blob> {
  await waitForAssets(node);
  const blob = await toBlob(node, buildImageOptions(node));
  if (!blob) throw new Error("empty blob");
  return blob.type === "image/png" ? blob : new Blob([blob], { type: "image/png" });
}

export function useCopyCardImage() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [toast, setToast] = useState("");
  const busyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function notify(nextPhase: "idle" | "copied", message: string) {
    busyRef.current = false;
    setPhase(nextPhase);
    setToast(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setPhase("idle");
      setToast("");
    }, 3000);
  }

  function fail(message: string) {
    notify("idle", message);
  }

  async function fallbackDownload(blobPromise: Promise<Blob>, fileName: string) {
    try {
      const blob = await blobPromise;
      saveBlob(blob, fileName);
      notify("idle", "Thiết bị không dán được ảnh. Đã tải file PNG về máy.");
    } catch {
      fail("Không xuất được ảnh. Hãy thử lại.");
    }
  }

  function copyImageToClipboard(elementRef: RefObject<HTMLElement | null>, fileName = "nextclass.png") {
    const node = elementRef.current;
    if (!node || busyRef.current) return;

    const blobPromise = pngBlob(node);
    const canWrite =
      typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";

    if (!canWrite) {
      busyRef.current = true;
      setPhase("busy");
      void fallbackDownload(blobPromise, fileName);
      return;
    }

    try {
      busyRef.current = true;
      const writePromise = navigator.clipboard.write([
        new ClipboardItem({ "image/png": blobPromise }),
      ]);
      setPhase("busy");
      void writePromise.then(
        () => notify("copied", "Đã copy ảnh. Mở Zalo, chọn hội thoại và bấm Dán."),
        () => {
          void fallbackDownload(blobPromise, fileName);
        },
      );
    } catch {
      busyRef.current = true;
      setPhase("busy");
      void fallbackDownload(blobPromise, fileName);
    }
  }

  async function downloadCardImage(elementRef: RefObject<HTMLElement | null>, fileName: string) {
    const node = elementRef.current;
    if (!node || busyRef.current) return;
    busyRef.current = true;
    setPhase("busy");
    setToast("");
    try {
      await waitForAssets(node);
      const dataUrl = await toPng(node, buildImageOptions(node));
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      notify("idle", "Đã tải ảnh PNG về máy.");
    } catch {
      fail("Không tải được ảnh. Hãy thử lại.");
    }
  }

  return { phase, toast, copyImageToClipboard, downloadCardImage };
}