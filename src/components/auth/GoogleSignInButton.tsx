"use client";

import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export type GoogleSignupProfile = {
  name?: string;
  subject?: string;
  phone?: string;
};

interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    nonce?: string;
    ux_mode?: "popup" | "redirect";
    context?: "signin" | "signup" | "use";
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
      locale?: string;
    },
  ) => void;
  disableAutoSelect?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GSI_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let gsiLoader: Promise<void> | null = null;

function loadGsiScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Chỉ chạy trên trình duyệt."));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiLoader) return gsiLoader;

  gsiLoader = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SCRIPT_SRC}"]`);

    const waitReady = () => {
      let tries = 0;
      const timer = window.setInterval(() => {
        if (window.google?.accounts?.id) {
          window.clearInterval(timer);
          resolve();
        } else if (++tries >= 100) {
          window.clearInterval(timer);
          gsiLoader = null;
          reject(new Error("Không khởi tạo được thư viện đăng nhập Google."));
        }
      }, 50);
    };

    if (existing) {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      existing.addEventListener("load", waitReady, { once: true });
      existing.addEventListener(
        "error",
        () => {
          gsiLoader = null;
          existing.remove();
          reject(new Error("Không tải được nút đăng nhập Google."));
        },
        { once: true },
      );
      waitReady();
      return;
    }

    const script = document.createElement("script");
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.id) {
        resolve();
      } else {
        waitReady();
      }
    };
    script.onerror = () => {
      gsiLoader = null;
      script.remove();
      reject(new Error("Không tải được nút đăng nhập Google. Kiểm tra kết nối mạng."));
    };
    document.head.appendChild(script);
  });

  return gsiLoader;
}

async function createNoncePair(): Promise<{ rawNonce: string; hashedNonce: string }> {
  if (typeof window === "undefined" || !window.crypto?.getRandomValues || !window.crypto?.subtle) {
    throw new Error("Trình duyệt chưa hỗ trợ bảo mật Web Crypto (hãy mở bằng HTTPS hoặc localhost).");
  }
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  const rawNonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawNonce));
  const hashedNonce = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return { rawNonce, hashedNonce };
}

function safeRedirect(target?: string): string {
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.startsWith("/login")) {
    return "/dashboard";
  }
  return target;
}

function clearSignupCookie() {
  document.cookie = "nc_signup=; Path=/; Max-Age=0; SameSite=Lax";
}

function mapGoogleError(message: string): string {
  if (/nonce/i.test(message)) {
    return "Phiên xác thực Google lệch mã bảo mật. Tải lại trang và thử lại nhé.";
  }
  if (/audience|client.?id/i.test(message)) {
    return "Client ID Google chưa khớp với cấu hình Supabase.";
  }
  return "Chưa đăng nhập được bằng Google. Thử lại sau ít phút.";
}

export function GoogleSignInButton({
  mode = "login",
  disabled = false,
  redirectTo = "/dashboard",
  getRedirectTo,
  getSignupProfile,
  onBusyChange,
  onError,
  onSuccess,
}: {
  mode?: "login" | "register";
  disabled?: boolean;
  redirectTo?: string;
  getRedirectTo?: () => string;
  getSignupProfile?: () => GoogleSignupProfile | undefined;
  onBusyChange?: (busy: boolean) => void;
  onError?: (message: string) => void;
  onSuccess?: (user: User, profile?: GoogleSignupProfile) => void;
}) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
  const containerRef = useRef<HTMLDivElement>(null);
  const nonceRef = useRef<string>("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState("");

  const redirectToRef = useRef(redirectTo);
  const getRedirectToRef = useRef(getRedirectTo);
  const getSignupProfileRef = useRef(getSignupProfile);
  const onBusyChangeRef = useRef(onBusyChange);
  const onErrorRef = useRef(onError);
  const onSuccessRef = useRef(onSuccess);

  useEffect(() => {
    redirectToRef.current = redirectTo;
    getRedirectToRef.current = getRedirectTo;
    getSignupProfileRef.current = getSignupProfile;
    onBusyChangeRef.current = onBusyChange;
    onErrorRef.current = onError;
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    if (!clientId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLocalError("");

    const reportError = (message: string) => {
      if (onErrorRef.current) {
        onErrorRef.current(message);
      } else {
        setLocalError(message);
      }
    };

    void (async () => {
      try {
        await loadGsiScript();
        const { rawNonce, hashedNonce } = await createNoncePair();
        if (cancelled) return;

        const gsi = window.google?.accounts?.id;
        const container = containerRef.current;
        if (!gsi || !container) {
          throw new Error("Không khởi tạo được nút đăng nhập Google.");
        }

        nonceRef.current = rawNonce;

        gsi.initialize({
          client_id: clientId,
          nonce: hashedNonce,
          ux_mode: "popup",
          context: mode === "register" ? "signup" : "signin",
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: (response) => {
            void (async () => {
              const credential = response?.credential;
              if (!credential) {
                reportError("Không nhận được xác thực từ Google. Thử lại nhé.");
                return;
              }

              setSubmitting(true);
              setLocalError("");
              onErrorRef.current?.("");
              onBusyChangeRef.current?.(true);

              try {
                const supabase = createClient();
                const { data, error } = await supabase.auth.signInWithIdToken({
                  provider: "google",
                  token: credential,
                  nonce: nonceRef.current,
                });

                if (error || !data.user) {
                  console.error("Google signInWithIdToken error:", error?.message);
                  reportError(mapGoogleError(error?.message || ""));
                  setSubmitting(false);
                  onBusyChangeRef.current?.(false);
                  return;
                }

                const rawSignup = getSignupProfileRef.current?.();
                const signup: GoogleSignupProfile | undefined =
                  rawSignup && (rawSignup.name?.trim() || rawSignup.subject?.trim() || rawSignup.phone?.trim())
                    ? {
                        name: rawSignup.name?.trim() || undefined,
                        subject: rawSignup.subject?.trim() || undefined,
                        phone: rawSignup.phone?.trim() || undefined,
                      }
                    : undefined;

                const tenantResponse = await fetch("/api/auth/ensure-tenant", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(signup ?? {}),
                });

                if (!tenantResponse.ok) {
                  const body = (await tenantResponse.json().catch(() => ({}))) as { error?: string };
                  reportError(body.error || "Đã đăng nhập nhưng chưa tạo được hồ sơ lớp.");
                  setSubmitting(false);
                  onBusyChangeRef.current?.(false);
                  return;
                }

                clearSignupCookie();
                onSuccessRef.current?.(data.user, signup);
                const next = safeRedirect(getRedirectToRef.current?.() ?? redirectToRef.current);
                window.location.assign(next);
              } catch (err) {
                console.error("Google login flow failed:", err);
                reportError("Chưa kết nối được máy chủ đăng nhập. Thử lại sau ít phút.");
                setSubmitting(false);
                onBusyChangeRef.current?.(false);
              }
            })();
          },
        });

        container.innerHTML = "";
        const measuredWidth = container.parentElement?.clientWidth || container.clientWidth || 376;
        const buttonWidth = Math.min(400, Math.max(200, Math.round(measuredWidth)));

        gsi.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: mode === "register" ? "signup_with" : "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          width: buttonWidth,
          locale: "vi",
        });
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : "Không tải được nút đăng nhập Google.";
          reportError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clientId, mode]);

  if (!clientId) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800">
        Chưa cấu hình NEXT_PUBLIC_GOOGLE_CLIENT_ID cho đăng nhập Google.
      </p>
    );
  }

  const blocked = disabled || submitting;

  return (
    <div className="w-full space-y-2">
      <div className="relative flex min-h-[44px] w-full items-center justify-center">
        <div
          ref={containerRef}
          className={`flex w-full justify-center ${blocked ? "pointer-events-none opacity-60" : ""}`}
        />
        {loading ? (
          <div className="absolute inset-0 flex h-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-500">
            Đang tải nút Google...
          </div>
        ) : null}
      </div>
      {submitting ? (
        <p className="text-center text-xs font-medium text-slate-500">Đang xác thực tài khoản Google...</p>
      ) : null}
      {localError && !onError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700">
          {localError}
        </p>
      ) : null}
    </div>
  );
}