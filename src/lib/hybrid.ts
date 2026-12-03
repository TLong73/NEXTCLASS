"use client";

import { useEffect, useState } from "react";
import { numericEqual, scoreTrueFalse } from "@/lib/grading";

export type EssayQuestion = { id: number; label: string; max: number };

export type HybridAssignment = {
  title: string;
  part1: { enabled: boolean; count: number; points: number; answers: string };
  part2: { enabled: boolean; count: number; key: string };
  part3: { enabled: boolean; answers: string };
  essay: { enabled: boolean; questions: EssayQuestion[] };
  rubricImage: string | null;
  published: boolean;
};

export type ObjectiveAnswers = {
  part1: string[];
  part2: boolean[][];
  part3: string[];
};

export type EssayMark = { label: string; score: number; max: number; note: string };

export type HybridState = {
  assignment: HybridAssignment;
  photos: Record<string, string[]>;
  essayOverride: Record<string, number>;
};

const STORAGE_KEY = "nextclass-hybrid-v1";
const EVENT = "nextclass-hybrid";

export const DEFAULT_ASSIGNMENT: HybridAssignment = {
  title: "Đề kiểm tra Giữa kỳ I - Toán 9",
  part1: { enabled: true, count: 4, points: 3, answers: "BACD" },
  part2: { enabled: true, count: 1, key: "ĐĐSĐ" },
  part3: { enabled: true, answers: "6 | 4" },
  essay: {
    enabled: true,
    questions: [
      { id: 1, label: "Câu 1", max: 2 },
      { id: 2, label: "Câu 2", max: 3 },
    ],
  },
  rubricImage: null,
  published: false,
};

const MISSING = new Set(["s3", "s7"]);

const SEED: Record<string, [number, string, number, string]> = {
  s1: [1.5, "Thiếu ĐKXĐ", 2.5, "Sai dấu ở bước biến đổi"],
  s2: [2, "Đúng các bước", 3, "Đủ kết luận"],
  s4: [2, "Đúng các bước", 2, "Thiếu kết luận"],
  s5: [1, "Sai dấu", 2.5, "Thiếu bước biến đổi"],
  s6: [2, "Đúng các bước", 3, "Đủ kết luận"],
  s8: [1.5, "Thiếu ĐKXĐ", 3, "Đủ kết luận"],
  s9: [2, "Đúng các bước", 1.5, "Sai dấu ở bước biến đổi"],
  s10: [2, "Đúng các bước", 3, "Đủ kết luận"],
  s11: [1, "Sai dấu", 2, "Thiếu kết luận"],
  s12: [2, "Đúng các bước", 2.5, "Thiếu bước biến đổi"],
};

const UPLOAD_TEMPLATE: [number, string, number, string] = [
  1.5,
  "Đối chiếu lời giải mẫu: thiếu ĐKXĐ",
  2,
  "Đối chiếu lời giải mẫu: thiếu kết luận",
];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function defaultState(): HybridState {
  return { assignment: DEFAULT_ASSIGNMENT, photos: {}, essayOverride: {} };
}

export function loadHybrid(): HybridState {
  if (typeof window === "undefined") return defaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<HybridState>;
    return {
      assignment: { ...DEFAULT_ASSIGNMENT, ...parsed.assignment },
      photos: parsed.photos ?? {},
      essayOverride: parsed.essayOverride ?? {},
    };
  } catch {
    return defaultState();
  }
}

export function saveHybrid(next: HybridState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
}

export function useHybrid() {
  const [state, setState] = useState<HybridState>(defaultState);

  useEffect(() => {
    const sync = () => setState(loadHybrid());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function update(recipe: (current: HybridState) => HybridState) {
    setState((current) => {
      const next = recipe(current);
      saveHybrid(next);
      return next;
    });
  }

  return { state, update };
}

export function essayMax(assignment: HybridAssignment): number {
  if (!assignment.essay.enabled) return 0;
  return round2(assignment.essay.questions.reduce((sum, question) => sum + question.max, 0));
}

export function essayReview(studentId: string, state: HybridState): {
  submitted: boolean;
  marks: EssayMark[];
  suggested: number;
  approved: number;
  feedback: string;
} {
  const questions = state.assignment.essay.questions;
  const uploaded = (state.photos[studentId]?.length ?? 0) > 0;
  const seeded = SEED[studentId];
  const submitted = uploaded || (seeded != null && !MISSING.has(studentId));
  if (!submitted || questions.length === 0) {
    return { submitted: false, marks: [], suggested: 0, approved: 0, feedback: "" };
  }

  const pattern = seeded ?? UPLOAD_TEMPLATE;
  const baseMax = [2, 3];
  const marks = questions.map((question, index) => {
    const raw = index === 0 ? pattern[0] : index === 1 ? pattern[2] : question.max;
    const note = index === 0 ? pattern[1] : index === 1 ? pattern[3] : "Đối chiếu lời giải mẫu";
    const from = baseMax[index] ?? question.max;
    const score = Math.min(question.max, round2((raw / from) * question.max));
    return { label: question.label, score, max: question.max, note };
  });
  const suggested = round2(marks.reduce((sum, mark) => sum + mark.score, 0));
  const override = state.essayOverride[studentId];
  const approved = override == null ? suggested : Math.min(essayMax(state.assignment), Math.max(0, override));
  return {
    submitted: true,
    marks,
    suggested,
    approved,
    feedback: marks.map((mark) => `${mark.label}: ${mark.note}`).join(". "),
  };
}

function part2Keys(key: string, count: number): boolean[][] {
  const tokens = key
    .toUpperCase()
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  return Array.from({ length: count }, (_, index) => {
    const token = tokens[index] ?? "ĐĐSĐ";
    const flags = [...token].filter((char) => "ĐDS".includes(char)).slice(0, 4);
    while (flags.length < 4) flags.push("Đ");
    return flags.map((char) => char === "Đ" || char === "D");
  });
}

function part3Keys(answers: string): string[] {
  return answers
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function gradeObjective(assignment: HybridAssignment, answers: ObjectiveAnswers): number {
  let part1 = 0;
  let part2 = 0;
  let part3 = 0;
  if (assignment.part1.enabled && assignment.part1.count > 0) {
    const key = assignment.part1.answers.toUpperCase().replace(/[^ABCD]/g, "");
    const each = 3 / assignment.part1.count;
    for (let index = 0; index < assignment.part1.count; index += 1) {
      if (answers.part1[index] === key[index]) part1 += each;
    }
  }
  if (assignment.part2.enabled && assignment.part2.count > 0) {
    const keys = part2Keys(assignment.part2.key, assignment.part2.count);
    const scale = 4 / keys.length;
    keys.forEach((expected, index) => {
      const given = answers.part2[index] ?? [];
      const matched = expected.reduce((count, flag, flagIndex) => count + (given[flagIndex] === flag ? 1 : 0), 0);
      part2 += scoreTrueFalse(matched) * scale;
    });
  }
  if (assignment.part3.enabled) {
    const keys = part3Keys(assignment.part3.answers);
    if (keys.length > 0) {
      const each = 3 / keys.length;
      keys.forEach((expected, index) => {
        if (numericEqual(answers.part3[index] ?? "", expected)) part3 += each;
      });
    }
  }
  const total = Math.min(3, part1) + Math.min(4, part2) + Math.min(3, part3);
  return round2(Math.min(10, total));
}

export function readImageFile(file: File, maxEdge = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new Error("Không đọc được ảnh"));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được ảnh"));
    };
    image.src = url;
  });
}
