export type TodayStatus = "present" | "absent";

/** Giá trị cũ trong localStorage. excused/unexcused thành Nghỉ, makeup thành Có mặt. */
export function normalizeStatus(status: string | undefined | null): TodayStatus | undefined {
  if (status === "present" || status === "makeup") return "present";
  if (status === "absent" || status === "excused" || status === "unexcused") return "absent";
  return undefined;
}

export type AttendanceBase = {
  attended: number;
  absent: number;
};

export type AttendanceSummary = AttendanceBase & {
  billable: number;
  tuition: number;
};

export type BillingMode = "postpaid" | "prepaid_monthly" | "session_package";

export type PrepaidQuote = {
  plannedSessions: number;
  gross: number;
  priorAbsent: number;
  credit: number;
  tuition: number;
};

/** Thu đầu tháng: buổi dự kiến × đơn giá, trừ số buổi Nghỉ của kỳ trước. */
export function quotePrepaid(base: AttendanceBase, feePerSession: number, plannedSessions: number): PrepaidQuote {
  const priorAbsent = base.absent;
  const billable = Math.max(0, plannedSessions - priorAbsent);
  const gross = plannedSessions * feePerSession;
  const credit = priorAbsent * feePerSession;
  return {
    plannedSessions,
    gross,
    priorAbsent,
    credit,
    tuition: Math.max(0, billable * feePerSession),
  };
}

/** Chỉ buổi Có mặt trừ 1 buổi trong gói. Nghỉ giữ nguyên số dư. */
export function packageBalance(stored: number, today: TodayStatus, packageSize: number) {
  const consumes = today === "present" ? 1 : 0;
  const remaining = Math.max(0, stored - consumes);
  return { remaining, packageSize, ratio: packageSize > 0 ? remaining / packageSize : 0 };
}

/**
 * Số buổi trong mock đã tính hôm nay là Có mặt.
 * Đổi sang Nghỉ thì bớt 1 buổi có mặt. Chỉ buổi Có mặt được tính phí.
 */
export function summarizeAttendance(base: AttendanceBase, feePerSession: number, today: TodayStatus): AttendanceSummary {
  let attended = base.attended;
  let absent = base.absent;
  if (today === "absent") {
    attended = Math.max(0, attended - 1);
    absent += 1;
  }
  return {
    attended,
    absent,
    billable: attended,
    tuition: attended * feePerSession,
  };
}

export type MarkTally = {
  present: number;
  absent: number;
};

export type TuitionQuote = {
  mode: BillingMode;
  periodCount: number;
  present: number;
  absent: number;
  priorAbsent: number;
  billable: number;
  computedBillable: number;
  total: number;
  remaining: number | null;
};

export function tallyMarks(marks: { status: string }[]): MarkTally {
  const tally: MarkTally = { present: 0, absent: 0 };
  for (const mark of marks) {
    const status = normalizeStatus(mark.status);
    if (status === "absent") tally.absent += 1;
    else if (status === "present") tally.present += 1;
  }
  return tally;
}

/**
 * Thu sau: chỉ buổi Có mặt × đơn giá.
 * Thu đầu tháng: buổi dự kiến × đơn giá, trừ buổi Nghỉ của tháng trước.
 * Gói buổi: phiếu nạp = số buổi trong gói × đơn giá. Chỉ Có mặt trừ số dư.
 */
export function quoteTuition(input: {
  mode: BillingMode;
  fee: number;
  plannedSessions: number;
  packageSize: number;
  toppedUp: number;
  monthMarks: { status: string }[];
  priorMarks: { status: string }[];
  allMarks: { status: string }[];
  adjustment: number;
  billableOverride: number | null;
}): TuitionQuote {
  const month = tallyMarks(input.monthMarks);
  const periodCount = month.present + month.absent;
  const adjustment = input.adjustment;

  if (input.mode === "prepaid_monthly") {
    const priorAbsent = tallyMarks(input.priorMarks).absent;
    const computed = Math.max(0, input.plannedSessions - priorAbsent);
    const billable = input.billableOverride ?? computed;
    return {
      mode: input.mode,
      periodCount,
      present: month.present,
      absent: month.absent,
      priorAbsent,
      billable,
      computedBillable: computed,
      total: Math.max(0, billable * input.fee + adjustment),
      remaining: null,
    };
  }

  if (input.mode === "session_package") {
    const consumed = tallyMarks(input.allMarks);
    const remaining = Math.max(0, input.toppedUp - consumed.present);
    const billable = input.billableOverride ?? input.packageSize;
    return {
      mode: input.mode,
      periodCount,
      present: month.present,
      absent: month.absent,
      priorAbsent: 0,
      billable,
      computedBillable: input.packageSize,
      total: Math.max(0, billable * input.fee + adjustment),
      remaining,
    };
  }

  const billable = input.billableOverride ?? month.present;
  return {
    mode: "postpaid",
    periodCount,
    present: month.present,
    absent: month.absent,
    priorAbsent: 0,
    billable,
    computedBillable: month.present,
    total: Math.max(0, billable * input.fee + adjustment),
    remaining: null,
  };
}

export type ClassPeriodStudent = {
  id: string;
  toppedUp: number;
  marks: { date: string; status: string }[];
  adjustment?: number;
  billableOverride?: number | null;
  paid?: boolean;
};

export type ClassPeriodRow = {
  id: string;
  quote: TuitionQuote;
  paid: boolean;
};

export type ClassPeriodQuote = {
  expected: number;
  collected: number;
  unpaid: number;
  rows: ClassPeriodRow[];
};

export function tuitionPeriodMatches(date: string, period: string) {
  const month = period.match(/(\d{1,2})\/(\d{4})/);
  if (!month) return true;
  const [year, mon] = date.split("-");
  return Number(mon) === Number(month[1]) && Number(year) === Number(month[2]);
}

export function previousTuitionPeriod(period: string) {
  const month = period.match(/(\d{1,2})\/(\d{4})/);
  if (!month) return "";
  const date = new Date(Number(month[2]), Number(month[1]) - 2, 1);
  return `Tháng ${date.getMonth() + 1}/${date.getFullYear()}`;
}

export function currentTuitionMonth() {
  const now = new Date();
  return `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;
}

/** Tháng sau, rồi lùi dần — cùng danh sách với màn học phí từng lớp. */
export function tuitionMonthOptions() {
  const cursor = new Date();
  cursor.setDate(1);
  cursor.setMonth(cursor.getMonth() + 1);
  return Array.from({ length: 9 }, () => {
    const label = `Tháng ${cursor.getMonth() + 1}/${cursor.getFullYear()}`;
    cursor.setMonth(cursor.getMonth() - 1);
    return label;
  });
}

/** Học phí một lớp trong một tháng. Chỉ buổi Có mặt được tính phí. */
export function quoteClassPeriod(input: {
  mode: BillingMode;
  fee: number;
  plannedSessions: number;
  packageSize: number;
  period: string;
  students: ClassPeriodStudent[];
}): ClassPeriodQuote {
  const prior = previousTuitionPeriod(input.period);
  const rows = input.students.map((student) => {
    const quote = quoteTuition({
      mode: input.mode,
      fee: input.fee,
      plannedSessions: input.plannedSessions,
      packageSize: input.packageSize,
      toppedUp: student.toppedUp,
      monthMarks: student.marks.filter((mark) => tuitionPeriodMatches(mark.date, input.period)),
      priorMarks: student.marks.filter((mark) => tuitionPeriodMatches(mark.date, prior)),
      allMarks: student.marks,
      adjustment: student.adjustment ?? 0,
      billableOverride: student.billableOverride ?? null,
    });
    return { id: student.id, quote, paid: student.paid === true };
  });
  const expected = rows.reduce((sum, row) => sum + row.quote.total, 0);
  const collected = rows.filter((row) => row.paid).reduce((sum, row) => sum + row.quote.total, 0);
  return { expected, collected, unpaid: Math.max(0, expected - collected), rows };
}

/** Phiếu chi phí: (số buổi Có mặt × đơn giá) + điều chỉnh. */
export function quoteSlip(input: {
  attended: number;
  absent: number;
  periodSessions: number | null;
  billableOverride: number | null;
  feePerSession: number;
  adjustment: number;
}) {
  const periodCount = input.periodSessions ?? Math.max(0, input.attended + input.absent);
  const computedBillable = input.attended;
  const billable = input.billableOverride ?? computedBillable;
  const total = Math.max(0, billable * input.feePerSession + input.adjustment);
  return { periodCount, absent: input.absent, billable, computedBillable, total };
}
