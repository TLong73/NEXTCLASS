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
 * Nghỉ có phép trừ một buổi tính phí. Nghỉ không phép vẫn tính tiền.
 * Học bù cộng thêm một buổi.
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
  } else if (today === "makeup") {
    attended += 1;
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
