import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFFFFF",
          borderRadius: "6px",
        }}
      >
        <svg
          width="26"
          height="24"
          viewBox="0 0 35 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="2" y="4" width="5.5" height="24" fill="#0F172A" />
          <polygon points="2,4 8.5,4 19.5,28 13,28" fill="#0F172A" />
          <polygon points="10.3,4 12.9,4 23.9,28 21.3,28" fill="#2563EB" />
          <polygon points="14.7,4 17.3,4 28.3,28 25.7,28" fill="#2563EB" />
          <polygon points="19.1,4 21.7,4 32.7,28 30.1,28" fill="#06B6D4" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
