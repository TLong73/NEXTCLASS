"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

export function usePreviewScale(baseWidth: number) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const measure = () => {
      setScale(Math.min(1, frame.clientWidth / baseWidth));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [baseWidth]);

  return { frameRef, scale };
}

export function PortraitStage({
  cardRef,
  scale,
  frameRef,
  children,
}: {
  cardRef: RefObject<HTMLDivElement | null>;
  scale: number;
  frameRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  return (
    <div ref={frameRef} className="w-full max-w-[400px]">
      <div className="mx-auto" style={{ width: 400 * scale, height: 500 * scale }}>
        <div style={{ width: 400, height: 500, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          <div
            ref={cardRef}
            className="flex h-[500px] w-[400px] flex-col overflow-hidden bg-white"
            style={{ border: "1px solid #E2E8F0" }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
