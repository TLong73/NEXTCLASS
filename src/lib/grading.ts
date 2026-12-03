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
  questions: QuestionGrade[];
};

export type WrongStat = {
  id: number;
  section: "I" | "II" | "III";
  solution: string;
  wrong: number;
  percent: number;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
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

/** Điểm lũy tiến Đúng/Sai theo chuẩn Bộ GD&ĐT: 1 ý 0.1, 2 ý 0.25, 3 ý 0.5, 4 ý 1.0. */
export function scoreTrueFalse(correctStatements: number): number {
  if (correctStatements === 1) return 0.1;
  if (correctStatements === 2) return 0.25;
  if (correctStatements === 3) return 0.5;
  if (correctStatements >= 4) return 1;
  return 0;
}

const PART_CAPS = { I: 3, II: 4, III: 3 } as const;

function capPart(scores: number[], cap: number): number {
  const sum = scores.reduce((total, score) => total + score, 0);
  return round2(Math.min(cap, sum));
}

/** Chia đều điểm phần cho số câu. Phần II nhân hệ số để tối đa cả phần là 4đ khi mỗi câu tối đa 1đ. */
export function gradeSheet(sheet: SheetAnswers, exam: Exam): GradeResult {
  const part1Each = exam.part1.length > 0 ? PART_CAPS.I / exam.part1.length : 0;
  const part2Scale = exam.part2.length > 0 ? PART_CAPS.II / exam.part2.length : 0;
  const part3Each = exam.part3.length > 0 ? PART_CAPS.III / exam.part3.length : 0;

  const part1Questions: QuestionGrade[] = exam.part1.map((question, index) => {
    const correct = sheet.part1[index] === question.answer;
    return {
      id: question.id,
      section: "I",
      score: correct ? part1Each : 0,
      max: part1Each,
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
    const score = scoreTrueFalse(matched) * part2Scale;
    return {
      id: question.id,
      section: "II",
      score,
      max: part2Scale,
      correct: matched === 4,
      solution: question.solution,
    };
  });

  const part3Questions: QuestionGrade[] = exam.part3.map((question, index) => {
    const correct = numericEqual(sheet.part3[index] ?? "", question.answer);
    return {
      id: question.id,
      section: "III",
      score: correct ? part3Each : 0,
      max: part3Each,
      correct,
      solution: question.solution,
    };
  });

  const questions = [...part1Questions, ...part2Questions, ...part3Questions];
  const part1 = capPart(part1Questions.map((question) => question.score), PART_CAPS.I);
  const part2 = capPart(part2Questions.map((question) => question.score), PART_CAPS.II);
  const part3 = capPart(part3Questions.map((question) => question.score), PART_CAPS.III);

  return {
    part1,
    part2,
    part3,
    total: round2(Math.min(10, part1 + part2 + part3)),
    questions,
  };
}

export function wrongQuestionStats(results: GradeResult[]): WrongStat[] {
  if (results.length === 0) return [];

  const tally = new Map<number, WrongStat>();
  for (const result of results) {
    for (const question of result.questions) {
      const current = tally.get(question.id) ?? {
        id: question.id,
        section: question.section,
        solution: question.solution,
        wrong: 0,
        percent: 0,
      };
      if (!question.correct) current.wrong += 1;
      tally.set(question.id, current);
    }
  }

  return [...tally.values()]
    .filter((item) => item.wrong > 0)
    .map((item) => ({
      ...item,
      percent: Math.round((item.wrong / results.length) * 100),
    }))
    .sort((a, b) => b.percent - a.percent || a.id - b.id);
}

export function rankFor(totals: number[], total: number): number {
  return totals.filter((value) => value > total).length + 1;
}
