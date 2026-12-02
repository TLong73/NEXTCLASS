import React from "react";

interface NextClassLogoProps {
  variant?: "brand" | "mono";
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export function NextClassLogo({
  variant = "brand",
  size = "md",
  showText = true,
}: NextClassLogoProps) {
  const navy = variant === "brand" ? "#0F172A" : "#64748B";
  const blue = variant === "brand" ? "#2563EB" : "#64748B";
  const cyan = variant === "brand" ? "#06B6D4" : "#94A3B8";

  const dimensions = {
    sm: { icon: 21, text: "text-[15px]", gap: "gap-1.5" },
    md: { icon: 30, text: "text-[22px]", gap: "gap-2.5" },
    lg: { icon: 38, text: "text-[28px]", gap: "gap-3" },
  }[size];

  return (
    <div className={`inline-flex items-center select-none ${dimensions.gap}`}>
      <svg
        width={dimensions.icon}
        height={dimensions.icon}
        viewBox="0 0 35 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="2" y="4" width="5.5" height="24" fill={navy} />
        <polygon points="2,4 8.5,4 19.5,28 13,28" fill={navy} />
        <polygon points="10.3,4 12.9,4 23.9,28 21.3,28" fill={blue} />
        <polygon points="14.7,4 17.3,4 28.3,28 25.7,28" fill={blue} />
        <polygon points="19.1,4 21.7,4 32.7,28 30.1,28" fill={cyan} />
      </svg>

      {showText && (
        <span
          className={`font-extrabold tracking-[-0.035em] leading-none ${dimensions.text}`}
          style={{
            color: navy,
            fontFamily: "var(--font-jakarta), 'Plus Jakarta Sans', sans-serif",
          }}
        >
          NextClass
        </span>
      )}
    </div>
  );
}
