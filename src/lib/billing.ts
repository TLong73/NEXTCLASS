export type TodayStatus = "present" | "excused" | "unexcused" | "makeup";

export type AttendanceBase = {
  attended: number;
  excused: number;
  unexcused: number;
};

export type AttendanceSummary = AttendanceBase & {
  billable: number;
  tuition: number;
};

export type BillingMode = "postpaid" | "prepaid_monthly" | "session_package";

export type PrepaidQuote = {
  plannedSessions: number;
  gross: number;
  carryExcused: number;
  credit: number;
  tuition: number;
};

/**
 * Thu đầu tháng: buổi dự kiến của tháng mới nhân đơn giá,
 * trừ các buổi nghỉ có phép tháng trước chưa học bù.
 * Học bù hôm nay làm giảm số buổi được khấu trừ.
 */
export function quotePrepaid(
  base: AttendanceBase,
  feePerSession: number,
  today: TodayStatus,
  plannedSessions: number,
): PrepaidQuote {
  let carryExcused = base.excused;
  if (today === "makeup" && carryExcused > 0) carryExcused -= 1;
  const gross = plannedSessions * feePerSession;
  const credit = carryExcused * feePerSession;
  return {
    plannedSessions,
    gross,
    carryExcused,
    credit,
    tuition: Math.max(0, gross - credit),
  };
}

/** Có mặt và nghỉ không phép trừ 1 buổi trong ví. Nghỉ có phép giữ nguyên số dư. */
export function packageBalance(stored: number, today: TodayStatus, packageSize: number) {
  const consumes = today === "present" || today === "unexcused" ? 1 : 0;
  const remaining = Math.max(0, stored - consumes);
  return { remaining, packageSize, ratio: packageSize > 0 ? remaining / packageSize : 0 };
}

/**
 * Số buổi trong mock đã tính hôm nay là "Có mặt".
 * Nghỉ có phép không thu tiền. Nghỉ không phép vẫn tính.
 * Học bù trừ một buổi nghỉ có phép, không cộng thêm buổi tính phí.
 */
export function summarizeAttendance(
  base: AttendanceBase,
  feePerSession: number,
  today: TodayStatus,
): AttendanceSummary {
  let attended = base.attended;
  let excused = base.excused;
  let unexcused = base.unexcused;

  if (today === "excused") {
    attended -= 1;
    excused += 1;
  } else if (today === "unexcused") {
    attended -= 1;
    unexcused += 1;
  } else if (today === "makeup" && excused > 0) {
    excused -= 1;
  }

  const billable = attended + unexcused;
  return {
    attended,
    excused,
    unexcused,
    billable,
    tuition: billable * feePerSession,
  };
}

/** Phiếu chi phí: (số buổi tính phí × đơn giá) + điều chỉnh. */
export function quoteSlip(input: {
  attended: number;
  excused: number;
  unexcused: number;
  periodSessions: number | null;
  billableOverride: number | null;
  feePerSession: number;
  adjustment: number;
}) {
  const attendanceTotal = Math.max(0, input.attended + input.excused + input.unexcused);
  const periodCount = input.periodSessions ?? attendanceTotal;
  const excused = Math.max(0, input.excused);
  const computedBillable = Math.max(0, periodCount - excused);
  const billable = input.billableOverride ?? computedBillable;
  const total = Math.max(0, billable * input.feePerSession + input.adjustment);
  return { periodCount, excused, billable, computedBillable, total };
}
