"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BANKS, bankByBin } from "@/lib/banks";
import { applyAccountPatch } from "@/lib/classStore";
import { type Honorific } from "@/lib/honorific";
import { planBadge } from "@/lib/plans";
import { createClient } from "@/lib/supabase/client";
import { MenuSelect } from "@/components/ui/MenuSelect";

type Account = {
  email: string;
  name: string;
  phone: string;
  subject: string;
  honorific?: Honorific | null;
  planTier: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  bankBin: string;
  bankAccount: string;
};

const SUBJECTS = ["Toán", "Vật lý", "Hóa học", "Tiếng Anh", "Sinh học", "Ngữ văn"];

const HONORIFIC_OPTIONS: { value: "" | Honorific; label: string }[] = [
  { value: "thay", label: "Thầy" },
  { value: "co", label: "Cô" },
  { value: "", label: "Tự động" },
];

export function AccountPanel() {
  const [account, setAccount] = useState<Account | null>(null);
  const [name, setName] = useState("");
  const [honorific, setHonorific] = useState<"" | Honorific>("");
  const [subject, setSubject] = useState("Toán");
  const [phone, setPhone] = useState("");
  const [bankBin, setBankBin] = useState("970436");
  const [bankAccount, setBankAccount] = useState("");
  const [holder, setHolder] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/account")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: (Account & { bankAccount?: string }) | null) => {
        if (!data) return;
        setAccount(data);
        setName(data.name);
        setHonorific(data.honorific === "thay" || data.honorific === "co" ? data.honorific : "");
        setSubject(data.subject || "Toán");
        setPhone(data.phone);
        setBankBin(data.bankBin || "970436");
        setBankAccount(data.bankAccount || "");
      });
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        setError("Phiên đăng nhập đã hết. Vào lại từ trang đăng nhập.");
        return;
      }
      const nextHonorific: Honorific | null =
        honorific === "thay" || honorific === "co" ? honorific : null;
      const patch = {
        name: name.trim(),
        honorific: nextHonorific,
        subject,
        phone: phone.trim(),
        bank_bin: bankBin,
        bank_account: bankAccount.replace(/\D/g, ""),
      };
      const updated = await supabase.from("tenants").update(patch).eq("owner_id", data.user.id);
      if (updated.error) {
        setError("Chưa lưu được. Thử lại sau ít phút.");
        return;
      }
      applyAccountPatch({
        teacherName: name.trim(),
        honorific: nextHonorific ?? undefined,
        subject,
        email: account?.email,
        phone: phone.trim(),
        planTier: account?.planTier as "trial" | undefined,
        bankBin,
        bankAccount: bankAccount.replace(/\D/g, ""),
        bankAccountName: holder.trim().toUpperCase(),
      });
      setNotice("Đã lưu thông tin và tài khoản nhận học phí.");
    } catch {
      setError("Chưa lưu được. Thử lại sau ít phút.");
    } finally {
      setBusy(false);
    }
  }

  const badge = account
    ? planBadge({
        planTier: account.planTier,
        trialEndsAt: account.trialEndsAt,
        subscriptionEndsAt: account.subscriptionEndsAt,
      })
    : "";

  return (
    <form onSubmit={onSubmit} className="mx-auto w-full max-w-xl space-y-4 px-4 py-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold">Thông tin tài khoản</h1>
        {badge ? <p className="mt-2 inline-flex rounded-full bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#2563EB]">{badge}</p> : null}
      </div>
      <label className="block text-sm font-medium">
        Tên thầy/cô hoặc cơ sở
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
        />
      </label>
      <div className="block text-sm font-medium">
        <p>Danh xưng</p>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {HONORIFIC_OPTIONS.map((option) => {
            const active = honorific === option.value;
            return (
              <button
                key={option.value || "auto"}
                type="button"
                aria-pressed={active}
                onClick={() => setHonorific(option.value)}
                className={`h-11 rounded-xl border text-sm font-semibold transition ${
                  active
                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-xs font-normal text-[#64748B]">
         Chọn &quot;Tự động&quot; nếu dùng tên cơ sở hoặc để hệ thống tự nhận.
        </p>
      </div>
      <label className="block text-sm font-medium">
        Môn dạy
        <select value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm">
          {SUBJECTS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium">
        SĐT Zalo
        <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm" />
      </label>
      <label className="block text-sm font-medium">
        Email đăng nhập
        <input value={account?.email ?? ""} readOnly className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#475569]" />
      </label>
      <div>
        <p className="text-sm font-medium">Ngân hàng nhận học phí</p>
        <div className="mt-1">
          <MenuSelect
            ariaLabel="Ngân hàng VietQR"
            searchable
            searchPlaceholder="Tìm tên hoặc mã, ví dụ VCB, MB"
            value={bankBin}
            onChange={setBankBin}
            options={BANKS.map((bank) => ({
              value: bank.bin,
              label: `${bank.code} · ${bank.name}`,
              hint: bank.bin,
              search: `${bank.code} ${bank.name} ${bank.bin}`,
            }))}
          />
        </div>
        <p className="mt-1 text-xs text-[#64748B]">{bankByBin(bankBin)?.name}</p>
      </div>
      <label className="block text-sm font-medium">
        Số tài khoản
        <input value={bankAccount} onChange={(event) => setBankAccount(event.target.value.replace(/\D/g, "").slice(0, 19))} inputMode="numeric" className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm" />
      </label>
      <label className="block text-sm font-medium">
        Tên chủ tài khoản
        <input value={holder} onChange={(event) => setHolder(event.target.value)} spellCheck={false} autoCorrect="off" placeholder="NGUYEN VAN A" className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm uppercase" />
      </label>
      {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p> : null}
      <button type="submit" disabled={busy} className="h-11 w-full rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60">
        Lưu
      </button>
    </form>
  );
}
