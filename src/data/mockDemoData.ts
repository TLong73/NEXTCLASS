import type { Choice, Exam, SheetAnswers } from "@/lib/grading";

export type DemoClass = {
  id: string;
  name: string;
  fee: number;
  schedule: string;
  plannedSessions: number;
  packageSize: number;
};

export type DemoStudent = {
  id: string;
  name: string;
  phone: string;
  attended: number;
  excused: number;
  unexcused: number;
  remainingSessions: number;
};

export type ManualScore = {
  part1: number;
  part2: number;
  part3: number;
};

export type DemoAttempt = SheetAnswers & {
  id: string;
  classId: string;
  examId: string;
  studentId: string;
  studentName: string;
  source: "mock" | "live";
  comment?: string;
  manual?: ManualScore | null;
};

export const examCatalog = [
  { id: "ks01", title: "Đề khảo sát Hàm số & Đạo hàm - Số 01" },
  { id: "gk1", title: "Đề giữa kỳ I - Hàm số" },
] as const;

export function findExam(examId: string) {
  return examCatalog.find((item) => item.id === examId) ?? examCatalog[0];
}

export const classes: DemoClass[] = [
  {
    id: "12a1",
    name: "Lớp 12A1 - Luyện đề THPTQG",
    fee: 150000,
    schedule: "T2 - T5",
    plannedSessions: 8,
    packageSize: 8,
  },
  {
    id: "9a",
    name: "Lớp 9A - Ôn thi vào 10",
    fee: 120000,
    schedule: "T3 - T6",
    plannedSessions: 8,
    packageSize: 8,
  },
];

const people = [
  ["s1", "Nguyễn Minh Khang", "0903456781"],
  ["s2", "Trần Gia Hân", "0912345602"],
  ["s3", "Lê Hoàng Phúc", "0988123703"],
  ["s4", "Phạm Quỳnh Anh", "0906789104"],
  ["s5", "Võ Nhật Nam", "0933456705"],
  ["s6", "Đặng Thu Hà", "0977123406"],
  ["s7", "Bùi Đức Anh", "0918234507"],
  ["s8", "Hoàng Mai Chi", "0909666808"],
  ["s9", "Phan Tuấn Kiệt", "0944556609"],
  ["s10", "Ngô Bảo Trân", "0966778810"],
  ["s11", "Đinh Khánh Linh", "0922334411"],
  ["s12", "Lý Gia Bảo", "0989654312"],
] as const;

const attendance: Record<string, Record<string, [number, number, number]>> = {
  "12a1": {
    s1: [8, 1, 0],
    s2: [8, 0, 0],
    s3: [7, 1, 0],
    s4: [8, 0, 1],
    s5: [7, 2, 0],
    s6: [8, 0, 0],
    s7: [6, 1, 1],
    s8: [8, 0, 0],
    s9: [7, 1, 0],
    s10: [8, 0, 0],
    s11: [7, 1, 0],
    s12: [8, 0, 1],
  },
  "9a": {
    s1: [8, 0, 0],
    s2: [7, 1, 0],
    s3: [8, 0, 0],
    s4: [6, 2, 0],
    s5: [8, 0, 1],
    s6: [7, 1, 0],
    s7: [8, 0, 0],
    s8: [7, 0, 0],
    s9: [8, 1, 0],
    s10: [6, 1, 1],
    s11: [8, 0, 0],
    s12: [7, 1, 0],
  },
};

const wallets: Record<string, Record<string, number>> = {
  "12a1": {
    s1: 2,
    s2: 1,
    s3: 5,
    s4: 8,
    s5: 4,
    s6: 6,
    s7: 3,
    s8: 7,
    s9: 2,
    s10: 8,
    s11: 1,
    s12: 5,
  },
  "9a": {
    s1: 4,
    s2: 2,
    s3: 8,
    s4: 1,
    s5: 6,
    s6: 3,
    s7: 5,
    s8: 7,
    s9: 2,
    s10: 1,
    s11: 8,
    s12: 4,
  },
};

const misses: Record<string, Record<string, number[]>> = {
  "12a1": {
    s1: [5],
    s2: [14, 21],
    s3: [14, 21, 9],
    s4: [14],
    s5: [21, 16],
    s6: [14, 21, 5],
    s7: [14, 5],
    s8: [21],
    s9: [14, 21, 16],
    s10: [14, 9],
    s11: [21, 5],
    s12: [14, 16],
  },
  "9a": {
    s1: [16],
    s2: [16, 5],
    s3: [21],
    s4: [],
    s5: [16, 14],
    s6: [5],
    s7: [16],
    s8: [],
    s9: [14, 21],
    s10: [16],
    s11: [21],
    s12: [5, 16],
  },
};

export const exam: Exam = {
  title: "Đề khảo sát Hàm số & Đạo hàm - Số 01",
  part1: [
    { id: 1, answer: "B", solution: "y = x^3 có đạo hàm y' = 3x^2. Đáp án B." },
    { id: 2, answer: "B", solution: "Đạo hàm của sin x là cos x. Đáp án B." },
    { id: 3, answer: "A", solution: "Đạo hàm của 5x + 2 bằng 5. Đáp án A." },
    { id: 4, answer: "B", solution: "y = x^2 có y' = 2x > 0 khi x > 0, nên đồng biến trên (0; +∞). Đáp án B." },
    { id: 5, answer: "C", solution: "y = x^2 có y' = 2x. Tại x = 1, hệ số góc bằng 2. Đáp án C." },
    { id: 6, answer: "B", solution: "Giới hạn này chính là định nghĩa của f'(x). Đáp án B." },
    { id: 7, answer: "C", solution: "Đạo hàm của e^x vẫn là e^x. Đáp án C." },
    { id: 8, answer: "D", solution: "Với x > 0, đạo hàm của ln x là 1/x. Đáp án D." },
    { id: 9, answer: "A", solution: "f'(x) > 0 trên (a; b) thì f đồng biến trên khoảng đó. Đáp án A." },
    { id: 10, answer: "B", solution: "y = 1/x = x^(-1) nên y' = -1/x^2. Đáp án B." },
    { id: 11, answer: "D", solution: "Đạo hàm của hàm hằng bằng 0. Đáp án D." },
    { id: 12, answer: "A", solution: "Đạo hàm của cos x là -sin x. Đáp án A." },
  ],
  part2: [
    {
      id: 13,
      answers: [true, true, false, true],
      solution:
        "f(x) = x^3 - 3x. a) f' = 3x^2 - 3, đúng. b) f'(1) = 0, đúng. c) f không đồng biến trên R vì f' đổi dấu, sai. d) cực trị tại x = ±1, đúng.",
    },
    {
      id: 14,
      answers: [true, true, false, true],
      solution:
        "y = (2x + 1)/(x - 1). a) Tập xác định R \\ {1}, đúng. b) y' = -3/(x - 1)^2, đúng. c) y' < 0 nên nghịch biến, mệnh đề đồng biến là sai. d) y(0) = -1, đúng.",
    },
    {
      id: 15,
      answers: [true, true, false, true],
      solution:
        "f(x) = x^2 - 4x + 1. a) f' = 2x - 4, đúng. b) f'(2) = 0, đúng. c) trên (2; +∞) hàm đồng biến, mệnh đề nghịch biến là sai. d) giá trị nhỏ nhất bằng -3, đúng.",
    },
    {
      id: 16,
      answers: [true, false, true, true],
      solution:
        "a) (u + v)' = u' + v', đúng. b) (uv)' = u'v + uv', không phải u'v', sai. c) (sin x)' = cos x, đúng. d) (e^x)' = e^x, đúng.",
    },
  ],
  part3: [
    { id: 17, answer: "6", solution: "f(x) = x^2, f'(x) = 2x, nên f'(3) = 6." },
    { id: 18, answer: "4", solution: "f(x) = 3x^2 - 2x, f'(x) = 6x - 2, nên f'(1) = 4." },
    { id: 19, answer: "12", solution: "y = x^3 có y' = 3x^2. Tại x = 2, hệ số góc bằng 12." },
    { id: 20, answer: "1", solution: "f(x) = sin x, f'(x) = cos x, nên f'(0) = 1." },
    { id: 21, answer: "9", solution: "f(x) = x^3 - 3x + 1, f'(x) = 3x^2 - 3, nên f'(2) = 9." },
    { id: 22, answer: "10", solution: "f(x) = 5x^2, f'(x) = 10x, nên f'(1) = 10." },
  ],
};

const choiceOrder: Choice[] = ["A", "B", "C", "D"];

function missedChoice(answer: Choice): Choice {
  return choiceOrder[(choiceOrder.indexOf(answer) + 1) % 4];
}

function sheetFor(classId: string, studentId: string, examId: string): SheetAnswers {
  const missed = new Set(misses[classId][studentId] ?? []);
  if (examId === "gk1") {
    const order = Number(studentId.replace(/\D/g, "")) || 0;
    for (const id of [2, 7, 15, 18]) {
      if ((order + id) % 2 === 0) missed.add(id);
    }
  }
  return {
    part1: exam.part1.map((question) => (missed.has(question.id) ? missedChoice(question.answer) : question.answer)),
    part2: exam.part2.map((question) => {
      const answers = [...question.answers] as [boolean, boolean, boolean, boolean];
      if (missed.has(question.id)) answers[0] = !answers[0];
      return answers;
    }),
    part3: exam.part3.map((question) => (missed.has(question.id) ? "0" : question.answer)),
  };
}

export function studentsIn(classId: string): DemoStudent[] {
  const rows = attendance[classId];
  return people.map(([id, name, phone]) => {
    const [attended, excused, unexcused] = rows[id];
    return {
      id,
      name,
      phone,
      attended,
      excused,
      unexcused,
      remainingSessions: wallets[classId]?.[id] ?? 0,
    };
  });
}

export function mockAttemptsFor(classId: string, examId = "ks01"): DemoAttempt[] {
  return studentsIn(classId).map((student) => ({
    id: `${classId}-${examId}-${student.id}`,
    classId,
    examId,
    studentId: student.id,
    studentName: student.name,
    source: "mock",
    ...sheetFor(classId, student.id, examId),
  }));
}

export function paperFor(examId: string): Exam {
  return { ...exam, title: findExam(examId).title };
}

export function findClass(classId: string): DemoClass {
  return classes.find((item) => item.id === classId) ?? classes[0];
}

export const DEFAULT_COMMENT =
  "Em nắm các câu cơ bản khá chắc. Trước buổi chữa đề, em xem lại các câu sai bên dưới, nhất là câu Đúng/Sai và câu trả lời ngắn.";
