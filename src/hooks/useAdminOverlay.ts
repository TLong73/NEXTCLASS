"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function useAdminOverlay(opts: {
  open: boolean;
  containerRef: RefObject<HTMLElement | null>;
  dirty?: boolean;
  onClose: () => void;
  confirmClose?: () => boolean;
}) {
  const dirtyRef = useRef(Boolean(opts.dirty));
  dirtyRef.current = Boolean(opts.dirty);
  const onCloseRef = useRef(opts.onClose);
  onCloseRef.current = opts.onClose;
  const confirmRef = useRef(opts.confirmClose);
  confirmRef.current = opts.confirmClose;

  useEffect(() => {
    if (!opts.open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const node = opts.containerRef.current;
    const first = node?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();

    function requestClose() {
      if (dirtyRef.current) {
        const allow = confirmRef.current ? confirmRef.current() : false;
        if (!allow) return;
      }
      onCloseRef.current();
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== "Tab" || !opts.containerRef.current) return;
      const items = Array.from(opts.containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [opts.open, opts.containerRef]);

  return {
    requestClose() {
      if (dirtyRef.current) {
        const allow = confirmRef.current ? confirmRef.current() : false;
        if (!allow) return;
      }
      onCloseRef.current();
    },
  };
}
