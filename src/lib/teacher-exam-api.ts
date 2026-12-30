import { workspaceExamId, workspaceStudentId } from "@/lib/stable-id";
import { getSupabase } from "@/lib/supabaseClient";

export type TeacherScorePatch = {
  part1Score?: number;
  part2Score?: number;
  part3Score?: number;
  essayScore?: number | null;
  totalScore?: number;
  comment?: string;
  questionGrades?: Array<{
    questionId: string;
    score: number;
    maxScore?: number;
    stepFeedback?: string;
  }>;
};

async function remoteIds(localExamId: string, localClassId: string, localStudentId?: string) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) return null;
  const examId = workspaceExamId(userId, localExamId);
  const studentId = localStudentId
    ? workspaceStudentId(userId, localClassId, localStudentId)
    : undefined;
  return { examId, studentId };
}

export async function patchExamOpen(localExamId: string, isOpen: boolean): Promise<boolean> {
  const ids = await remoteIds(localExamId, "");
  if (!ids) return false;
  try {
    const response = await fetch(`/api/exams/${encodeURIComponent(ids.examId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ isOpen }),
    });
    if (response.ok) return true;
    return !isOpen && response.status === 404;
  } catch {
    return false;
  }
}

export async function patchSubmissionScores(
  localExamId: string,
  localClassId: string,
  localStudentId: string,
  patch: TeacherScorePatch,
): Promise<boolean> {
  const ids = await remoteIds(localExamId, localClassId, localStudentId);
  if (!ids?.studentId) return false;
  try {
    const response = await fetch(
      `/api/exams/${encodeURIComponent(ids.examId)}/submissions/${encodeURIComponent(ids.studentId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(patch),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function deleteSubmissionForRetry(
  localExamId: string,
  localClassId: string,
  localStudentId: string,
): Promise<boolean> {
  const ids = await remoteIds(localExamId, localClassId, localStudentId);
  if (!ids?.studentId) return false;
  try {
    const response = await fetch(
      `/api/exams/${encodeURIComponent(ids.examId)}/submissions/${encodeURIComponent(ids.studentId)}`,
      {
        method: "DELETE",
        credentials: "same-origin",
      },
    );
    return response.ok || response.status === 404;
  } catch {
    return false;
  }
}
