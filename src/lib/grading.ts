export type Choice = "A" | "B" | "C" | "D";

export type McqQuestion = {
  id: number;
  answer: Choice;
  solution: string;
};

export type TrueFalseQuestion = {
  id: number;
  answers: [boolean, boolean, boolean, boolean];
  solution: string;
};

export type ShortQuestion = {
  id: number;
  answer: string;
  solution: string;
};

export type Exam = {
  title: string;
  part1: McqQuestion[];
  part2: TrueFalseQuestion[];
  part3: ShortQuestion[];
  /** Điểm mỗi câu (tùy chọn). Mặc định theo chuẩn Toán THPT: 0.25 / 1 / 0.5. */
  part1Point?: number;
  part2Point?: number;
  part3Point?: number;
};

export type SheetAnswers = {
  part1: Array<Choice | null>;
  part2: Array<Array<boolean | null>>;
  part3: string[];
};

export type QuestionGrade = {
  id: number;
  section: "I" | "II" | "III";
  score: number;
  max: number;
  correct: boolean;
  solution: string;
};

export type GradeResult = {
  total: number;
  part1: number;
  part2: number;
  part3: number;
  part1Max?: number;
  part2Max?: number;
  part3Max?: number;
  maxTotal?: number;
  questions: QuestionGrade[];
};

export type WrongStat = {
  id: number;
  section: "I" | "II" | "III";
  solution: string;
  wrong: number;
  percent: number;
};

export const DEFAULT_QUESTION_POINTS = {
  I: 0.25,
  II: 1,
  III: 0.5,
} as const;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolvePoint(value: unknown, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) && num > 0 ? round2(num) : fallback;
}

export function getQuestionPoints(
  exam: Pick<Exam, "part1Point" | "part2Point" | "part3Point">,
) {
  return {
    part1: resolvePoint(exam.part1Point, DEFAULT_QUESTION_POINTS.I),
    part2: resolvePoint(exam.part2Point, DEFAULT_QUESTION_POINTS.II),
    part3: resolvePoint(exam.part3Point, DEFAULT_QUESTION_POINTS.III),
  };
}

export function getPartMaxScores(exam: {
  part1: unknown[];
  part2: unknown[];
  part3: unknown[];
  part1Point?: number;
  part2Point?: number;
  part3Point?: number;
}) {
  const unit = getQuestionPoints(exam);
  const part1 = round2(exam.part1.length * unit.part1);
  const part2 = round2(exam.part2.length * unit.part2);
  const part3 = round2(exam.part3.length * unit.part3);
  return {
    part1,
    part2,
    part3,
    total: round2(part1 + part2 + part3),
  };
}

export function normalizeNumeric(input: string): string {
  return input.trim().replace(/\s+/g, "").replace(/,/g, ".");
}

export function numericEqual(input: string, answer: string): boolean {
  const left = normalizeNumeric(input);
  const right = normalizeNumeric(answer);
  if (!left || !right) return false;
  if (left === right) return true;
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  return Number.isFinite(leftNumber) && Number.isFinite(rightNumber) && leftNumber === rightNumber;
}

/** Tỷ lệ điểm lũy tiến Đúng/Sai chuẩn Bộ GD&ĐT: 1 ý 0.1, 2 ý 0.25, 3 ý 0.5, 4 ý 1.0 (nhân với điểm mỗi câu Phần II). */
export function scoreTrueFalse(correctStatements: number): number {
  if (correctStatements === 1) return 0.1;
  if (correctStatements === 2) return 0.25;
  if (correctStatements === 3) return 0.5;
  if (correctStatements >= 4) return 1;
  return 0;
}

function capPart(scores: number[], cap: number): number {
  const sum = scores.reduce((total, score) => total + score, 0);
  return round2(Math.min(cap, sum));
}

/** Chấm theo điểm từng câu: Phần I (mặc định 0.25), Phần II (mặc định 1), Phần III (mặc định 0.5). */
export function gradeSheet(sheet: SheetAnswers, exam: Exam): GradeResult {
  const unit = getQuestionPoints(exam);
  const maxes = getPartMaxScores(exam);

  const part1Questions: QuestionGrade[] = exam.part1.map((question, index) => {
    const correct = sheet.part1[index] === question.answer;
    return {
      id: question.id,
      section: "I",
      score: correct ? unit.part1 : 0,
      max: unit.part1,
      correct,
      solution: question.solution,
    };
  });

  const part2Questions: QuestionGrade[] = exam.part2.map((question, index) => {
    const answers = sheet.part2[index] ?? [];
    const matched = question.answers.reduce(
      (count, expected, statementIndex) => count + (answers[statementIndex] === expected ? 1 : 0),
      0,
    );
    const score = scoreTrueFalse(matched) * unit.part2;
    return {
      id: question.id,
      section: "II",
      score,
      max: unit.part2,
      correct: matched === 4,
      solution: question.solution,
    };
  });

  const part3Questions: QuestionGrade[] = exam.part3.map((question, index) => {
    const correct = numericEqual(sheet.part3[index] ?? "", question.answer);
    return {
      id: question.id,
      section: "III",
      score: correct ? unit.part3 : 0,
      max: unit.part3,
      correct,
      solution: question.solution,
    };
  });

  const questions = [...part1Questions, ...part2Questions, ...part3Questions];
  const part1 = capPart(
    part1Questions.map((question) => question.score),
    maxes.part1,
  );
  const part2 = capPart(
    part2Questions.map((question) => question.score),
    maxes.part2,
  );
  const part3 = capPart(
    part3Questions.map((question) => question.score),
    maxes.part3,
  );

  return {
    part1,
    part2,
    part3,
    part1Max: maxes.part1,
    part2Max: maxes.part2,
    part3Max: maxes.part3,
    maxTotal: maxes.total,
    total: round2(Math.min(maxes.total, part1 + part2 + part3)),
    questions,
  };
}

export function wrongQuestionStats(results: GradeResult[]): WrongStat[] {
  if (results.length === 0) return [];

  const tally = new Map<string, WrongStat>();
  for (const result of results) {
    for (const question of result.questions) {
      const key = `${question.section}:${question.id}`;
      const current = tally.get(key) ?? {
        id: question.id,
        section: question.section,
        solution: question.solution,
        wrong: 0,
        percent: 0,
      };
      if (!question.correct) current.wrong += 1;
      tally.set(key, current);
    }
  }

  const sectionOrder = { I: 1, II: 2, III: 3 } as const;

  return [...tally.values()]
    .filter((item) => item.wrong > 0)
    .map((item) => ({
      ...item,
      percent: Math.round((item.wrong / results.length) * 100),
    }))
    .sort(
      (a, b) =>
        b.percent - a.percent ||
        sectionOrder[a.section] - sectionOrder[b.section] ||
        a.id - b.id,
    );
}

export function rankFor(totals: number[], total: number): number {
  return totals.filter((value) => value > total).length + 1;
}
