import { createAdminClient } from "@/lib/supabase/admin";
import {
  examFromPublicRow,
  examStatus,
  thiSubmitBodySchema,
  toPublicExam,
  type ExamPublicRow,
  type PublicStudentInput,
  type ThiSubmitBody,
} from "@/lib/exam-public";
import { gradeSheet, type GradeResult } from "@/lib/grading";

export const THI_BODY_LIMIT = 20 * 1024;

export type StoredExamRow = ExamPublicRow & {
  id: string;
  class_id: string;
  slug: string;
  reveal_answers?: boolean | null;
};

type StudentRow = PublicStudentInput & {
  class_id: string;
};

function admin() {
  return createAdminClient();
}

export async function loadExamBySlug(slug: string): Promise<StoredExamRow | null> {
  const { data, error } = await admin()
    .from("exams")
    .select(
      "id, class_id, slug, title, exam_date, part1, part2, part3, essay, is_open, open_at, close_at, reveal_answers, exam_file_url, exam_file_name, exam_file_type",
    )
    .eq("slug", slug)
    .limit(1);
  if (error || !data?.[0]) return null;
  return data[0] as StoredExamRow;
}

export async function loadClassStudents(classId: string): Promise<StudentRow[]> {
  const { data, error } = await admin()
    .from("students")
    .select("id, name, class_id")
    .eq("class_id", classId);
  if (error || !data) return [];
  return (data as StudentRow[]).filter((student) => student.id && student.name);
}

export async function publicExamPayload(exam: StoredExamRow) {
  const students = examStatus(exam) === "open" ? await loadClassStudents(exam.class_id) : [];
  return toPublicExam(exam, students);
}

export function answersMatchExam(exam: StoredExamRow, body: ThiSubmitBody): boolean {
  const paper = examFromPublicRow(exam);
  return (
    body.answers.part1.length === paper.part1.length &&
    body.answers.part2.length === paper.part2.length &&
    body.answers.part3.length === paper.part3.length
  );
}

export function gradeSubmission(exam: StoredExamRow, body: ThiSubmitBody): GradeResult {
  const paper = examFromPublicRow(exam);
  return gradeSheet(
    {
      part1: body.answers.part1,
      part2: body.answers.part2,
      part3: body.answers.part3,
    },
    paper,
  );
}

export function publicGrade(result: GradeResult, reveal: boolean) {
  return {
    total: result.total,
    part1: result.part1,
    part2: result.part2,
    part3: result.part3,
    part1Max: result.part1Max ?? 0,
    part2Max: result.part2Max ?? 0,
    part3Max: result.part3Max ?? 0,
    maxTotal: result.maxTotal ?? 0,
    questions: result.questions.map((question) => ({
      id: question.id,
      section: question.section,
      score: question.score,
      max: question.max,
      correct: question.correct,
      ...(reveal ? { solution: question.solution } : {}),
    })),
  };
}

export async function findSubmission(examId: string, studentId: string) {
  const { data, error } = await admin()
    .from("exam_submissions")
    .select("submitted_at, total_score")
    .eq("exam_id", examId)
    .eq("student_id", studentId)
    .limit(1);
  if (error) return { error: true as const, row: null };
  return { error: false as const, row: data?.[0] ?? null };
}

export async function insertSubmission(input: {
  examId: string;
  studentId: string;
  answers: ThiSubmitBody["answers"];
  grade: GradeResult;
}) {
  const { data, error } = await admin()
    .from("exam_submissions")
    .insert({
      exam_id: input.examId,
      student_id: input.studentId,
      part1_score: input.grade.part1,
      part2_score: input.grade.part2,
      part3_score: input.grade.part3,
      essay_score: null,
      total_score: input.grade.total,
      answers: input.answers,
      question_grades: input.grade.questions,
      status: "submitted",
      teacher_comment: "",
    })
    .select("submitted_at, total_score")
    .limit(1);
  return { data: data?.[0] ?? null, error };
}

export function parseSubmitBody(raw: string) {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false as const };
  }
  const parsed = thiSubmitBodySchema.safeParse(json);
  if (!parsed.success) return { ok: false as const };
  return { ok: true as const, body: parsed.data };
}
