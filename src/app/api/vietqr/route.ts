import { NextRequest } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  const bankId = (request.nextUrl.searchParams.get("bankId") ?? "").toUpperCase();
  const accountNo = request.nextUrl.searchParams.get("accountNo") ?? "";
  const amount = request.nextUrl.searchParams.get("amount") ?? "0";
  const addInfo = (request.nextUrl.searchParams.get("addInfo") ?? "").slice(0, 50);

  const validBank = /^[A-Z0-9]{2,15}$/.test(bankId);
  const validAccount = /^[0-9]{6,19}$/.test(accountNo);
  const validAmount = /^\d{1,12}$/.test(amount);

  if (!validBank || !validAccount || !validAmount) {
    return Response.json({ error: "Tham số VietQR không hợp lệ" }, { status: 400, headers: CORS_HEADERS });
  }

  const upstream = new URL(`https://img.vietqr.io/image/${bankId}-${accountNo}-qr_only.png`);
  upstream.searchParams.set("amount", amount);
  upstream.searchParams.set("addInfo", addInfo);

  const upstreamResponse = await fetch(upstream, { cache: "no-store" });
  if (!upstreamResponse.ok) {
    return Response.json({ error: "Không lấy được mã VietQR" }, { status: 502, headers: CORS_HEADERS });
  }

  const buffer = await upstreamResponse.arrayBuffer();
  const contentType = upstreamResponse.headers.get("content-type") ?? "image/png";

  return new Response(buffer, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=300",
    },
  });
}