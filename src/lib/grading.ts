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

export function gradeSheet(sheet: SheetAnswers, exam: Exam): GradeResult {
  const part1Questions: QuestionGrade[] = exam.part1.map((question, index) => {
    const correct = sheet.part1[index] === question.answer;
    return {
      id: question.id,
      section: "I",
      score: correct ? 0.25 : 0,
      max: 0.25,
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
    const score = scoreTrueFalse(matched);
    return {
      id: question.id,
      section: "II",
      score,
      max: 1,
      correct: matched === 4,
      solution: question.solution,
    };
  });

  const part3Questions: QuestionGrade[] = exam.part3.map((question, index) => {
    const correct = numericEqual(sheet.part3[index] ?? "", question.answer);
    return {
      id: question.id,
      section: "III",
      score: correct ? 0.5 : 0,
      max: 0.5,
      correct,
      solution: question.solution,
    };
  });

  const questions = [...part1Questions, ...part2Questions, ...part3Questions];
  const part1 = round2(part1Questions.reduce((sum, question) => sum + question.score, 0));
  const part2 = round2(part2Questions.reduce((sum, question) => sum + question.score, 0));
  const part3 = round2(part3Questions.reduce((sum, question) => sum + question.score, 0));

  return {
    part1,
    part2,
    part3,
    total: round2(part1 + part2 + part3),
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
