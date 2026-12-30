export type BankOption = {
  bin: string;
  code: string;
  name: string;
  fullName?: string;
};

export const BANKS: BankOption[] = [
  { bin: "970436", code: "VCB", name: "Vietcombank", fullName: "Ngân hàng TMCP Ngoại thương Việt Nam" },
  { bin: "970422", code: "MB", name: "MB Bank", fullName: "Ngân hàng TMCP Quân đội" },
  { bin: "970407", code: "TCB", name: "Techcombank", fullName: "Ngân hàng TMCP Kỹ thương Việt Nam" },
  { bin: "970416", code: "ACB", name: "ACB", fullName: "Ngân hàng TMCP Á Châu" },
  { bin: "970418", code: "BIDV", name: "BIDV", fullName: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam" },
  { bin: "970432", code: "VPB", name: "VPBank", fullName: "Ngân hàng TMCP Việt Nam Thịnh Vượng" },
  { bin: "970415", code: "CTG", name: "VietinBank", fullName: "Ngân hàng TMCP Công thương Việt Nam" },
  { bin: "970405", code: "AGR", name: "Agribank", fullName: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam" },
  { bin: "970423", code: "TPB", name: "TPBank", fullName: "Ngân hàng TMCP Tiên Phong" },
  { bin: "970403", code: "STB", name: "Sacombank", fullName: "Ngân hàng TMCP Sài Gòn Thương Tín" },
  { bin: "970437", code: "HDB", name: "HDBank", fullName: "Ngân hàng TMCP Phát triển TP.HCM" },
  { bin: "970441", code: "VIB", name: "VIB", fullName: "Ngân hàng TMCP Quốc tế Việt Nam" },
  { bin: "970443", code: "SHB", name: "SHB", fullName: "Ngân hàng TMCP Sài Gòn - Hà Nội" },
  { bin: "970431", code: "EIB", name: "Eximbank", fullName: "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam" },
  { bin: "970426", code: "MSB", name: "MSB", fullName: "Ngân hàng TMCP Hàng Hải Việt Nam" },
  { bin: "970440", code: "SEAB", name: "SeABank", fullName: "Ngân hàng TMCP Đông Nam Á" },
  { bin: "970448", code: "OCB", name: "OCB", fullName: "Ngân hàng TMCP Phương Đông" },
  { bin: "970449", code: "LPB", name: "LPBank", fullName: "Ngân hàng TMCP Lộc Phát Việt Nam" },
  { bin: "970428", code: "NAB", name: "Nam A Bank", fullName: "Ngân hàng TMCP Nam Á" },
  { bin: "970425", code: "ABB", name: "ABBank", fullName: "Ngân hàng TMCP An Bình" },
  { bin: "970409", code: "BAB", name: "Bac A Bank", fullName: "Ngân hàng TMCP Bắc Á" },
  { bin: "970427", code: "VAB", name: "VietABank", fullName: "Ngân hàng TMCP Việt Á" },
  { bin: "970433", code: "VIETBANK", name: "VietBank", fullName: "Ngân hàng TMCP Việt Nam Thương Tín" },
  { bin: "970419", code: "NCB", name: "NCB", fullName: "Ngân hàng TMCP Quốc Dân" },
  { bin: "970452", code: "KLB", name: "KienlongBank", fullName: "Ngân hàng TMCP Kiên Long" },
  { bin: "970430", code: "PGB", name: "PGBank", fullName: "Ngân hàng TMCP Thịnh vượng và Phát triển" },
  { bin: "970454", code: "VCCB", name: "BVBank", fullName: "Ngân hàng TMCP Bản Việt" },
  { bin: "970438", code: "BVB", name: "BaoViet Bank", fullName: "Ngân hàng TMCP Bảo Việt" },
  { bin: "970400", code: "SGICB", name: "SaigonBank", fullName: "Ngân hàng TMCP Sài Gòn Công Thương" },
  { bin: "970412", code: "PVCB", name: "PVcomBank", fullName: "Ngân hàng TMCP Đại Chúng Việt Nam" },
  { bin: "970429", code: "SCB", name: "SCB", fullName: "Ngân hàng TMCP Sài Gòn" },
  { bin: "970446", code: "COOPBANK", name: "Co-opBank", fullName: "Ngân hàng Hợp tác xã Việt Nam" },
  { bin: "970424", code: "SHBVN", name: "Shinhan Bank", fullName: "Ngân hàng TNHH MTV Shinhan Việt Nam" },
  { bin: "970457", code: "WVN", name: "Woori Bank", fullName: "Ngân hàng TNHH MTV Woori Việt Nam" },
  { bin: "970439", code: "PBVN", name: "Public Bank", fullName: "Ngân hàng TNHH MTV Public Việt Nam" },
  { bin: "970442", code: "HLBVN", name: "Hong Leong Bank", fullName: "Ngân hàng TNHH MTV Hong Leong Việt Nam" },
  { bin: "970458", code: "UOB", name: "UOB Vietnam", fullName: "Ngân hàng TNHH MTV United Overseas Bank" },
  { bin: "970410", code: "SCVN", name: "Standard Chartered", fullName: "Ngân hàng TNHH MTV Standard Chartered Việt Nam" },
  { bin: "458761", code: "HSBC", name: "HSBC Vietnam", fullName: "Ngân hàng TNHH MTV HSBC Việt Nam" },
  { bin: "422589", code: "CIMB", name: "CIMB Bank", fullName: "Ngân hàng TNHH MTV CIMB Việt Nam" },
  { bin: "970434", code: "IVB", name: "Indovina Bank", fullName: "Ngân hàng TNHH Indovina" },
  { bin: "970421", code: "VRB", name: "VRB", fullName: "Ngân hàng Liên doanh Việt - Nga" },
  { bin: "963388", code: "TIMO", name: "Timo", fullName: "Ngân hàng số Timo by BVBank" },
  { bin: "546034", code: "CAKE", name: "CAKE by VPBank", fullName: "Ngân hàng số CAKE by VPBank" },
  { bin: "546035", code: "Ubank", name: "Ubank by VPBank", fullName: "Ngân hàng số Ubank by VPBank" },
  { bin: "668888", code: "KBank", name: "KBank", fullName: "Ngân hàng Đại chúng TNHH Kasikornbank" },
];

let dynamicBanks: BankOption[] | null = null;

export function getCachedBanks(): BankOption[] | null {
  return dynamicBanks;
}

export function setCachedBanks(banks: BankOption[]) {
  if (typeof window === "undefined" || banks.length === 0) return;
  dynamicBanks = banks;
}

export function bankByBin(bin: string, banks?: BankOption[]): BankOption | null {
  const clean = bin.replace(/\D/g, "");
  if (!clean) return null;
  const source = banks ?? dynamicBanks ?? BANKS;
  return (
    source.find((bank) => bank.bin === clean) ??
    BANKS.find((bank) => bank.bin === clean) ??
    null
  );
}
