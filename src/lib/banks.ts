export type BankOption = {
  bin: string;
  code: string;
  name: string;
};

export const BANKS: BankOption[] = [
  { bin: "970436", code: "VCB", name: "Vietcombank" },
  { bin: "970422", code: "MB", name: "MB Bank" },
  { bin: "970407", code: "TCB", name: "Techcombank" },
  { bin: "970416", code: "ACB", name: "ACB" },
  { bin: "970418", code: "BIDV", name: "BIDV" },
  { bin: "970432", code: "VPB", name: "VPBank" },
  { bin: "970415", code: "CTG", name: "VietinBank" },
  { bin: "970405", code: "AGR", name: "Agribank" },
  { bin: "970423", code: "TPB", name: "TPBank" },
  { bin: "970403", code: "STB", name: "Sacombank" },
];

export function bankByBin(bin: string) {
  return BANKS.find((bank) => bank.bin === bin) ?? null;
}
