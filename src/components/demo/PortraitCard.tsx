"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

export function usePreviewScale(baseWidth: number) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const measure = () => {
      if (window.innerWidth >= 768) {
        setScale(Math.min(1, (window.innerWidth - 340) / baseWidth));
      } else if (frameRef.current) {
        setScale(Math.min(1, frameRef.current.clientWidth / baseWidth));
      }
    };

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [baseWidth]);

  return { frameRef, scale };
}

export function PortraitStage({
  cardRef,
  scale,
  frameRef,
  baseWidth = 400,
  baseHeight = 500,
  children,
}: {
  cardRef: RefObject<HTMLDivElement | null>;
  scale: number;
  frameRef: RefObject<HTMLDivElement | null>;
  baseWidth?: number;
  baseHeight?: number;
  children: ReactNode;
}) {
  const [contentHeight, setContentHeight] = useState(baseHeight);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const syncHeight = () => {
      const measured = Math.max(card.offsetHeight, card.scrollHeight);
      if (measured > 0) {
        setContentHeight(Math.max(baseHeight, measured));
      }
    };

    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(card);
    return () => observer.disconnect();
  }, [cardRef, baseHeight]);

  useEffect(() => {
    const syncViewport = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  const isDesktop = viewport.width >= 768;
  const heightCap = isDesktop ? Math.max(420, viewport.height - 32) / contentHeight : 1;
  const effectiveScale = Math.min(scale, heightCap);

  return (
    <div ref={frameRef} className="w-full md:w-auto" style={{ maxWidth: baseWidth }}>
      <div
        className="mx-auto"
        style={{
          width: baseWidth * effectiveScale,
          height: contentHeight * effectiveScale,
        }}
      >
        <div
          style={{
            width: baseWidth,
            height: contentHeight,
            transform: `scale(${effectiveScale})`,
            transformOrigin: "top left",
          }}
        >
          <div
            ref={cardRef}
            className="flex flex-col bg-white"
            style={{
              width: baseWidth,
              minHeight: baseHeight,
              border: "1px solid #E2E8F0",
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}