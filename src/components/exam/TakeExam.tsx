"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Loader2,
  Lock,
  RotateCcw,
  Send,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { ExamFileViewer } from "@/components/exam/ExamFileViewer";
import { NextClassLogo } from "@/components/NextClassLogo";
import {
  ESSAY_MAX_IMAGES_PER_EXAM,
  ESSAY_MAX_IMAGES_PER_QUESTION,
  ESSAY_UPLOAD_MAX_BYTES,
  type EssayMimeType,
  type PublicEssayItem,
  type PublicExamOpen,
} from "@/lib/exam-public";
import { formatScore } from "@/lib/format";
import type { Choice, SheetAnswers } from "@/lib/grading";

const choices: Choice[] = ["A", "B", "C", "D"];
const DRAFT_PREFIX = "nextclass:draft:";
const RAW_IMAGE_LIMIT = 25 * 1024 * 1024;
const TARGET_JPEG_BYTES = 2.5 * 1024 * 1024;
const ESSAY_CONTENT_TYPE: EssayMimeType = "image/jpeg";

type NamedStudent = { id: string; name: string; label: string };

type SubmitResult = {
  total: number;
  part1: number;
  part2: number;
  part3: number;
  part1Max: number;
  part2Max: number;
  part3Max: number;
  maxTotal: number;
  questions: Array<{
    id: number;
    section: "I" | "II" | "III";
    score: number;
    max: number;
    correct: boolean;
    solution?: string;
  }>;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "unavailable" }
  | { kind: "not_open"; title: string; opensAt: string | null }
  | { kind: "closed"; title: string }
  | { kind: "open"; payload: PublicExamOpen };

type ProgressNode = {
  key: string;
  label: string;
  done: boolean;
};

type ProgressGroup = {
  title: string;
  nodes: ProgressNode[];
};

type PersistedEssayImage = {
  id: string;
  path: string;
  name: string;
  size: number;
};

type EssayImageItem = PersistedEssayImage & {
  status: "uploading" | "uploaded" | "error";
  previewUrl?: string;
  errorMessage?: string;
  canRetry?: boolean;
};

type EssayImagesState = Record<string, EssayImageItem[]>;

type PendingUploadEntry = {
  blob: Blob;
  contentType: EssayMimeType;
  signedUrl?: string;
  path?: string;
};

type MissingSummary = {
  mcq: number;
  essay: number;
};

function makeLocalId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function draftKey(slug: string, studentId: string) {
  return `${DRAFT_PREFIX}${slug}:${studentId}`;
}

function sanitizePersistedEssayImages(
  raw: unknown,
  studentId: string,
  validQuestionIds: Set<string>,
): EssayImagesState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: EssayImagesState = {};
  let total = 0;

  for (const [questionId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!validQuestionIds.has(questionId) || !Array.isArray(value)) continue;
    const restored: EssayImageItem[] = [];
    for (const item of value) {
      if (restored.length >= ESSAY_MAX_IMAGES_PER_QUESTION || total >= ESSAY_MAX_IMAGES_PER_EXAM) {
        break;
      }
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const path = typeof rec.path === "string" ? rec.path : "";
      if (!path || !path.includes(`/${studentId}/`)) continue;
      const id = typeof rec.id === "string" && rec.id ? rec.id : makeLocalId();
      const name = typeof rec.name === "string" && rec.name ? rec.name : "Ảnh bài làm";
      const size = typeof rec.size === "number" && Number.isFinite(rec.size) && rec.size >= 0 ? rec.size : 0;
      restored.push({ id, path, name, size, status: "uploaded" });
      total += 1;
    }
    if (restored.length > 0) result[questionId] = restored;
  }

  return result;
}

function readDraft(
  slug: string,
  studentId: string,
  validEssayIds: Set<string>,
): { sheet: SheetAnswers | null; essayImages: EssayImagesState } {
  try {
    const raw = window.localStorage.getItem(draftKey(slug, studentId));
    if (!raw) return { sheet: null, essayImages: {} };
    const parsed = JSON.parse(raw) as { sheet?: SheetAnswers; essayImages?: unknown };
    return {
      sheet: parsed.sheet ?? null,
      essayImages: sanitizePersistedEssayImages(parsed.essayImages, studentId, validEssayIds),
    };
  } catch {
    return { sheet: null, essayImages: {} };
  }
}

function writeDraft(
  slug: string,
  studentId: string,
  sheet: SheetAnswers,
  essayImages: Record<string, PersistedEssayImage[]>,
) {
  try {
    window.localStorage.setItem(draftKey(slug, studentId), JSON.stringify({ sheet, essayImages }));
  } catch {
    // Bỏ qua khi trình duyệt chặn hoặc hết dung lượng
  }
}

function clearDraft(slug: string, studentId: string) {
  try {
    window.localStorage.removeItem(draftKey(slug, studentId));
  } catch {
    // Bỏ qua
  }
}

function serializeUploadedEssayImages(state: EssayImagesState): Record<string, PersistedEssayImage[]> {
  const out: Record<string, PersistedEssayImage[]> = {};
  for (const [questionId, list] of Object.entries(state)) {
    const uploaded = list
      .filter((item) => item.status === "uploaded" && item.path)
      .map(({ id, path, name, size }) => ({ id, path, name, size }));
    if (uploaded.length > 0) out[questionId] = uploaded;
  }
  return out;
}

function extractUploadedPaths(state: EssayImagesState, essayItems: PublicEssayItem[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const item of essayItems) {
    const paths = (state[item.id] ?? [])
      .filter((img) => img.status === "uploaded" && img.path)
      .map((img) => img.path);
    if (paths.length > 0) out[item.id] = paths;
  }
  return out;
}

function labelStudents(students: { id: string; name: string }[]): NamedStudent[] {
  const counts = new Map<string, number>();
  for (const student of students) {
    counts.set(student.name, (counts.get(student.name) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  return students.map((student) => {
    if ((counts.get(student.name) ?? 0) < 2) {
      return { ...student, label: student.name };
    }
    const next = (seen.get(student.name) ?? 0) + 1;
    seen.set(student.name, next);
    return { ...student, label: `${student.name} (${next})` };
  });
}

function formatClock(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatOpenLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${formatClock(iso)} ngày ${day}/${month}/${date.getFullYear()}`;
}

function formatCloseLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${formatClock(iso)} · ${day}/${month}/${date.getFullYear()}`;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

function hasPart3Answer(raw?: string): boolean {
  if (!raw) return false;
  return raw.replace(/-/g, "").trim().length > 0;
}

function cleanPart3(raw?: string): string {
  const trimmed = (raw ?? "").replace(/\s+/g, "").trim();
  return trimmed === "-" ? "" : trimmed;
}

function isChoice(value: unknown): value is Choice {
  return value === "A" || value === "B" || value === "C" || value === "D";
}

function blankSheet(exam: PublicExamOpen["exam"]): SheetAnswers {
  return {
    part1: exam.part1.map(() => null),
    part2: exam.part2.map(() => [null, null, null, null]),
    part3: exam.part3.map(() => ""),
  };
}

function alignSheet(exam: PublicExamOpen["exam"], raw: SheetAnswers | null): SheetAnswers {
  const base = blankSheet(exam);
  if (!raw) return base;
  return {
    part1: base.part1.map((_, index) => (isChoice(raw.part1?.[index]) ? raw.part1[index] : null)),
    part2: base.part2.map((_, index) => {
      const row = raw.part2?.[index];
      return [0, 1, 2, 3].map((statement) => {
        const value = Array.isArray(row) ? row[statement] : null;
        return value === true || value === false ? value : null;
      });
    }),
    part3: base.part3.map((_, index) => (typeof raw.part3?.[index] === "string" ? raw.part3[index] : "")),
  };
}

type DecodedSource = {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
};

function loadImageElement(file: File): Promise<DecodedSource> {
  return new Promise((resolve, reject) => {
    const tempUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(tempUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      reject(new Error("unreadable"));
    };
    img.src = tempUrl;
  });
}

async function decodeImageFile(file: File): Promise<DecodedSource> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => {
          try {
            bitmap.close();
          } catch {
            // Bỏ qua
          }
        },
      };
    } catch {
      return loadImageElement(file);
    }
  }
  return loadImageElement(file);
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size === 0) {
          reject(new Error("encode_failed"));
          return;
        }
        resolve(blob);
      },
      ESSAY_CONTENT_TYPE,
      quality,
    );
  });
}

async function compressImageToJpeg(file: File): Promise<Blob> {
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Tệp này không phải ảnh. Em chọn ảnh JPG, PNG hoặc WebP.");
  }
  if (file.size > RAW_IMAGE_LIMIT) {
    throw new Error("Ảnh gốc quá lớn. Em chụp thường hoặc cắt bớt viền rồi thử lại.");
  }

  let decoded: DecodedSource;
  try {
    decoded = await decodeImageFile(file);
  } catch {
    throw new Error("Không đọc được ảnh này. Em chụp lại hoặc chọn ảnh JPG/PNG.");
  }

  try {
    if (decoded.width <= 0 || decoded.height <= 0) {
      throw new Error("Không đọc được kích thước ảnh. Em thử chọn ảnh khác.");
    }

    const attempts = [
      { maxEdge: 1600, quality: 0.82 },
      { maxEdge: 1600, quality: 0.68 },
      { maxEdge: 1280, quality: 0.65 },
      { maxEdge: 1024, quality: 0.6 },
    ];

    let lastBlob: Blob | null = null;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Trình duyệt chưa xử lý được ảnh. Em thử lại.");

    for (const step of attempts) {
      const scale = Math.min(1, step.maxEdge / Math.max(decoded.width, decoded.height));
      const width = Math.max(1, Math.round(decoded.width * scale));
      const height = Math.max(1, Math.round(decoded.height * scale));
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      decoded.draw(ctx, width, height);
      const blob = await canvasToJpegBlob(canvas, step.quality);
      lastBlob = blob;
      if (blob.size <= TARGET_JPEG_BYTES) return blob;
    }

    if (lastBlob && lastBlob.size <= ESSAY_UPLOAD_MAX_BYTES) {
      return lastBlob;
    }
    throw new Error("Ảnh sau khi nén vẫn lớn hơn 3 MB. Em cắt gọn phần bài làm rồi gửi lại.");
  } finally {
    decoded.cleanup();
  }
}

type UploadUrlResponse = {
  files?: Array<{ path: string; token: string; signedUrl: string }>;
  error?: string;
  submittedAt?: string | null;
};

async function requestUploadUrls(
  slug: string,
  payload: { studentId: string; questionId: string; count: number; contentType: EssayMimeType },
): Promise<{ status: number; data: UploadUrlResponse | null }> {
  const response = await fetch(`/api/thi/${encodeURIComponent(slug)}/upload-url`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => null)) as UploadUrlResponse | null;
  return { status: response.status, data };
}

async function putSignedImage(signedUrl: string, blob: Blob, contentType: EssayMimeType): Promise<number> {
  const response = await fetch(signedUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: blob,
  });
  return response.status;
}

function submitErrorMessage(errorCode?: string): string {
  if (errorCode === "too_many_images") {
    return `Số ảnh tự luận vượt giới hạn (tối đa ${ESSAY_MAX_IMAGES_PER_QUESTION} ảnh mỗi câu, ${ESSAY_MAX_IMAGES_PER_EXAM} ảnh cả bài).`;
  }
  if (errorCode === "image_not_found") {
    return "Có ảnh tự luận chưa lưu đủ trên hệ thống. Em xóa ảnh đó, tải lại rồi nộp bài.";
  }
  if (errorCode === "invalid_essay_images" || errorCode === "invalid_image_path") {
    return "Danh sách ảnh tự luận không hợp lệ. Em xóa ảnh lỗi rồi tải lại trước khi nộp.";
  }
  return "Chưa nộp được bài. Em kiểm tra mạng rồi bấm Nộp lại.";
}

function StatusScreen({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <main className="min-h-screen overflow-x-hidden bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
      <div className="mx-auto max-w-md min-w-0">
        <NextClassLogo size="sm" />
        <div className="mt-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#F8FAFC] text-[#0F172A]">
            {icon}
          </div>
          <h1 className="font-heading mt-3 text-xl font-extrabold">{title}</h1>
          <p className="mt-2 text-base leading-6 text-[#475569]">{body}</p>
          {action}
        </div>
      </div>
    </main>
  );
}

export function TakeExam({ slug }: { slug: string }) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [reloadTick, setReloadTick] = useState(0);
  const [studentId, setStudentId] = useState("");
  const [nameLocked, setNameLocked] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [sheet, setSheet] = useState<SheetAnswers | null>(null);
  const [essayImages, setEssayImages] = useState<EssayImagesState>({});
  const [essayNotices, setEssayNotices] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<{ url: string; label: string } | null>(null);
  const [done, setDone] = useState(false);
  const [submittedAt, setSubmittedAt] = useState("");
  const [submittedEssayCount, setSubmittedEssayCount] = useState(0);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [confirmUnanswered, setConfirmUnanswered] = useState<MissingSummary | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [alreadyNote, setAlreadyNote] = useState("");
  const [sending, setSending] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const sendingRef = useRef(false);
  const activeStudentIdRef = useRef("");
const retryBlobsRef = useRef(new Map());


  const previewUrlsRef = useRef<Set<string>>(new Set());
  const mobileStudentRef = useRef<HTMLDivElement | null>(null);
  const desktopStudentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeStudentIdRef.current = studentId;
  }, [studentId]);

  useEffect(() => {
    const previewUrls = previewUrlsRef.current;
    const retryBlobs = retryBlobsRef.current;
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.clear();
      retryBlobs.clear();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  function clearEssayMemory() {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
    retryBlobsRef.current.clear();
  }

  useEffect(() => {
    let cancelled = false;
    setLoad({ kind: "loading" });
    setDone(false);
    setResult(null);
    setSubmittedEssayCount(0);
    setSubmitError("");
    setAlreadyNote("");
    setStudentId("");
    setNameLocked(false);
    setSheet(null);
    setEssayImages({});
    setEssayNotices({});
    setLightbox(null);
    clearEssayMemory();

    async function loadExam() {
      try {
        const response = await fetch(`/api/thi/${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (cancelled) return;
        if (response.status === 404) {
          setLoad({ kind: "missing" });
          return;
        }
        if (!response.ok) {
          setLoad({ kind: "unavailable" });
          return;
        }
        const payload = (await response.json()) as
          | PublicExamOpen
          | { status: "not_open" | "closed"; title: string; opensAt: string | null; closesAt: string | null };
        if (cancelled) return;
        if (payload.status === "not_open") {
          setLoad({ kind: "not_open", title: payload.title, opensAt: payload.opensAt });
          return;
        }
        if (payload.status === "closed") {
          setLoad({ kind: "closed", title: payload.title });
          return;
        }
        if (payload.status !== "open" || !payload.exam) {
          setLoad({ kind: "unavailable" });
          return;
        }
        setLoad({ kind: "open", payload });
        setSheet(blankSheet(payload.exam));
      } catch {
        if (!cancelled) setLoad({ kind: "unavailable" });
      }
    }

    void loadExam();
    return () => {
      cancelled = true;
    };
  }, [slug, reloadTick]);

  const openExam = load.kind === "open" ? load.payload.exam : null;
  const essayItems = useMemo(() => openExam?.essay ?? [], [openExam]);
  const validEssayIds = useMemo(() => new Set(essayItems.map((item) => item.id)), [essayItems]);
  const students = useMemo(
    () => (load.kind === "open" ? labelStudents(load.payload.students) : []),
    [load],
  );
  const student = students.find((item) => item.id === studentId) ?? null;
  const activeSheet = useMemo(
    () => (openExam ? alignSheet(openExam, sheet) : null),
    [openExam, sheet],
  );
  const serializedEssayDraft = useMemo(
    () => serializeUploadedEssayImages(essayImages),
    [essayImages],
  );

  const uploadingImageCount = useMemo(
    () =>
      Object.values(essayImages).reduce(
        (sum, list) => sum + list.filter((img) => img.status === "uploading").length,
        0,
      ),
    [essayImages],
  );
  const errorImageCount = useMemo(
    () =>
      Object.values(essayImages).reduce(
        (sum, list) => sum + list.filter((img) => img.status === "error").length,
        0,
      ),
    [essayImages],
  );
  const totalEssayCards = useMemo(
    () => Object.values(essayImages).reduce((sum, list) => sum + list.length, 0),
    [essayImages],
  );

  useEffect(() => {
    if (load.kind !== "open" || done || !studentId || !activeSheet) return;
    writeDraft(slug, studentId, activeSheet, serializedEssayDraft);
  }, [load.kind, done, slug, studentId, activeSheet, serializedEssayDraft]);

  const closeMs = load.kind === "open" && load.payload.closesAt ? Date.parse(load.payload.closesAt) : Number.NaN;
  const remainingMs = Number.isFinite(closeMs) ? closeMs - nowMs : null;

  useEffect(() => {
    if (load.kind !== "open" || done) return;
    if (remainingMs !== null && remainingMs <= 0) {
      setLoad({ kind: "closed", title: load.payload.exam.title });
    }
  }, [load, done, remainingMs]);

  function jumpToQuestion(anchorId: string) {
    const el = document.getElementById(anchorId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function warnMissingName() {
    setNameError(true);
    setNameLocked(false);
    const targetEl = window.innerWidth >= 1024 ? desktopStudentRef.current : mobileStudentRef.current;
    targetEl?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function pickStudent(nextId: string) {
    if (!openExam) return;
    if (nextId === studentId && nextId) {
      setNameLocked(true);
      return;
    }
    clearEssayMemory();
    setEssayNotices({});
    setLightbox(null);
    setAlreadyNote("");
    setSubmitError("");
    if (!nextId) {
      setStudentId("");
      setNameLocked(false);
      setSheet(blankSheet(openExam));
      setEssayImages({});
      return;
    }
    setStudentId(nextId);
    setNameLocked(true);
    setNameError(false);
    const draft = readDraft(slug, nextId, validEssayIds);
    setSheet(draft.sheet ? alignSheet(openExam, draft.sheet) : alignSheet(openExam, sheet));
    setEssayImages(draft.essayImages);
  }

  function patchEssayItem(questionId: string, localId: string, patch: Partial<EssayImageItem>) {
    setEssayImages((current) => {
      const list = current[questionId];
      if (!list) return current;
      return {
        ...current,
        [questionId]: list.map((item) => (item.id === localId ? { ...item, ...patch } : item)),
      };
    });
  }

  function removeEssayItem(questionId: string, localId: string) {
    retryBlobsRef.current.delete(localId);
    setEssayNotices((current) => {
      if (!current[questionId]) return current;
      const next = { ...current };
      delete next[questionId];
      return next;
    });
    setEssayImages((current) => {
      const list = current[questionId];
      if (!list) return current;
      const target = list.find((item) => item.id === localId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
        setLightbox((prev) => (prev?.url === target.previewUrl ? null : prev));
      }
      const nextList = list.filter((item) => item.id !== localId);
      const next = { ...current };
      if (nextList.length > 0) next[questionId] = nextList;
      else delete next[questionId];
      return next;
    });
  }

  function clearUploadingBatch(questionId: string, localIds: Set<string>) {
    localIds.forEach((localId) => retryBlobsRef.current.delete(localId));
    setEssayImages((current) => {
      const list = current[questionId];
      if (!list) return current;
      for (const item of list) {
        if (localIds.has(item.id) && item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
          previewUrlsRef.current.delete(item.previewUrl);
        }
      }
      const nextList = list.filter((item) => !localIds.has(item.id));
      const next = { ...current };
      if (nextList.length > 0) next[questionId] = nextList;
      else delete next[questionId];
      return next;
    });
  }

  async function handlePickEssayFiles(questionId: string, fileList: FileList | null) {
    const rawFiles = Array.from(fileList ?? []);
    if (rawFiles.length === 0 || !openExam) return;

    if (!student) {
      warnMissingName();
      return;
    }

    const targetStudentId = student.id;
    const currentList = essayImages[questionId] ?? [];
    const roomQuestion = Math.max(0, ESSAY_MAX_IMAGES_PER_QUESTION - currentList.length);
    const roomExam = Math.max(0, ESSAY_MAX_IMAGES_PER_EXAM - totalEssayCards);
    const allowed = Math.min(roomQuestion, roomExam);

    if (allowed <= 0) {
      setEssayNotices((current) => ({
        ...current,
        [questionId]:
          roomQuestion <= 0
            ? `Câu này đã đủ ${ESSAY_MAX_IMAGES_PER_QUESTION} ảnh.`
            : `Cả bài đã đủ ${ESSAY_MAX_IMAGES_PER_EXAM} ảnh.`,
      }));
      return;
    }

    const selected = rawFiles.slice(0, allowed);
    setEssayNotices((current) => {
      const next = { ...current };
      if (rawFiles.length > allowed) {
        next[questionId] = `Chỉ tải ${allowed} ảnh đầu vì vượt giới hạn.`;
      } else {
        delete next[questionId];
      }
      return next;
    });
    setSubmitError("");
    setAlreadyNote("");

    const placeholders: EssayImageItem[] = selected.map((file) => ({
      id: makeLocalId(),
      path: "",
      name: file.name || "Ảnh bài làm",
      size: file.size,
      status: "uploading",
    }));

    setEssayImages((current) => ({
      ...current,
      [questionId]: [...(current[questionId] ?? []), ...placeholders],
    }));

    const prepared: Array<{ localId: string; blob: Blob }> = [];

    for (let i = 0; i < selected.length; i += 1) {
      const file = selected[i];
      const localId = placeholders[i].id;
      try {
        const blob = await compressImageToJpeg(file);
        if (activeStudentIdRef.current !== targetStudentId) return;
        const previewUrl = URL.createObjectURL(blob);
        previewUrlsRef.current.add(previewUrl);
        retryBlobsRef.current.set(localId, { blob, contentType: ESSAY_CONTENT_TYPE });
        patchEssayItem(questionId, localId, {
          previewUrl,
          size: blob.size,
          status: "uploading",
          errorMessage: undefined,
          canRetry: false,
        });
        prepared.push({ localId, blob });
      } catch (err) {
        if (activeStudentIdRef.current !== targetStudentId) return;
        const message = err instanceof Error ? err.message : "Không đọc được ảnh này.";
        patchEssayItem(questionId, localId, {
          status: "error",
          errorMessage: message,
          canRetry: false,
        });
      }
    }

    if (prepared.length === 0) return;

    let uploadRes: { status: number; data: UploadUrlResponse | null };
    try {
      uploadRes = await requestUploadUrls(slug, {
        studentId: targetStudentId,
        questionId,
        count: prepared.length,
        contentType: ESSAY_CONTENT_TYPE,
      });
    } catch {
      if (activeStudentIdRef.current !== targetStudentId) return;
      for (const item of prepared) {
        patchEssayItem(questionId, item.localId, {
          status: "error",
          errorMessage: "Chưa kết nối được máy chủ. Em bấm Thử lại.",
          canRetry: true,
        });
      }
      return;
    }

    if (activeStudentIdRef.current !== targetStudentId) return;

    if (uploadRes.status === 409) {
      clearUploadingBatch(questionId, new Set(prepared.map((item) => item.localId)));
      const clock = formatClock(uploadRes.data?.submittedAt) || formatClock(new Date().toISOString());
      setAlreadyNote(`Bài của em đã nộp lúc ${clock}. Nếu em chọn nhầm tên, báo thầy cô.`);
      return;
    }

    if (uploadRes.status === 403) {
      clearUploadingBatch(questionId, new Set(prepared.map((item) => item.localId)));
      setLoad({ kind: "closed", title: openExam.title });
      return;
    }

    if (uploadRes.status !== 200 || !Array.isArray(uploadRes.data?.files) || uploadRes.data.files.length !== prepared.length) {
      const tooMany = uploadRes.data?.error === "too_many_images";
      for (const item of prepared) {
        if (tooMany) retryBlobsRef.current.delete(item.localId);
        patchEssayItem(questionId, item.localId, {
          status: "error",
          errorMessage: tooMany
            ? "Đã quá số lần tải ảnh cho câu này. Em báo thầy cô nếu cần đổi ảnh."
            : "Chưa xin được quyền tải ảnh. Em bấm Thử lại.",
          canRetry: !tooMany,
        });
      }
      return;
    }

    const targets = uploadRes.data.files;
    for (let i = 0; i < prepared.length; i += 1) {
      const { localId, blob } = prepared[i];
      const target = targets[i];
      const pending = retryBlobsRef.current.get(localId);
      if (pending) {
        pending.signedUrl = target.signedUrl;
        pending.path = target.path;
      }

      try {
        const putStatus = await putSignedImage(target.signedUrl, blob, ESSAY_CONTENT_TYPE);
        if (activeStudentIdRef.current !== targetStudentId) return;
        if (putStatus >= 200 && putStatus < 300) {
          retryBlobsRef.current.delete(localId);
          patchEssayItem(questionId, localId, {
            path: target.path,
            status: "uploaded",
            errorMessage: undefined,
            canRetry: false,
          });
        } else {
          patchEssayItem(questionId, localId, {
            status: "error",
            errorMessage: "Chưa tải được ảnh lên. Em bấm Thử lại.",
            canRetry: true,
          });
        }
      } catch {
        if (activeStudentIdRef.current !== targetStudentId) return;
        patchEssayItem(questionId, localId, {
          status: "error",
          errorMessage: "Mạng yếu nên chưa tải xong. Em bấm Thử lại.",
          canRetry: true,
        });
      }
    }
  }

  async function retryEssayItem(questionId: string, localId: string) {
    if (!openExam || !student) {
      warnMissingName();
      return;
    }
    const cached = retryBlobsRef.current.get(localId);
    if (!cached) {
      patchEssayItem(questionId, localId, {
        status: "error",
        errorMessage: "Em xóa ảnh này rồi chọn lại giúp thầy cô.",
        canRetry: false,
      });
      return;
    }

    const targetStudentId = student.id;
    setSubmitError("");
    patchEssayItem(questionId, localId, {
      status: "uploading",
      errorMessage: undefined,
      canRetry: false,
    });

    if (cached.signedUrl && cached.path) {
      try {
        const reuseStatus = await putSignedImage(cached.signedUrl, cached.blob, cached.contentType);
        if (activeStudentIdRef.current !== targetStudentId) return;
        if (reuseStatus >= 200 && reuseStatus < 300) {
          retryBlobsRef.current.delete(localId);
          patchEssayItem(questionId, localId, {
            path: cached.path,
            status: "uploaded",
            errorMessage: undefined,
            canRetry: false,
          });
          return;
        }
      } catch {
        if (activeStudentIdRef.current !== targetStudentId) return;
      }
    }

    let uploadRes: { status: number; data: UploadUrlResponse | null };
    try {
      uploadRes = await requestUploadUrls(slug, {
        studentId: targetStudentId,
        questionId,
        count: 1,
        contentType: cached.contentType,
      });
    } catch {
      if (activeStudentIdRef.current !== targetStudentId) return;
      patchEssayItem(questionId, localId, {
        status: "error",
        errorMessage: "Chưa kết nối được máy chủ. Em bấm Thử lại.",
        canRetry: true,
      });
      return;
    }

    if (activeStudentIdRef.current !== targetStudentId) return;

    if (uploadRes.status === 409) {
      clearUploadingBatch(questionId, new Set([localId]));
      const clock = formatClock(uploadRes.data?.submittedAt) || formatClock(new Date().toISOString());
      setAlreadyNote(`Bài của em đã nộp lúc ${clock}. Nếu em chọn nhầm tên, báo thầy cô.`);
      return;
    }

    if (uploadRes.status === 403) {
      clearUploadingBatch(questionId, new Set([localId]));
      setLoad({ kind: "closed", title: openExam.title });
      return;
    }

    const target = uploadRes.data?.files?.[0];
    if (uploadRes.status !== 200 || !target) {
      const tooMany = uploadRes.data?.error === "too_many_images";
      if (tooMany) retryBlobsRef.current.delete(localId);
      patchEssayItem(questionId, localId, {
        status: "error",
        errorMessage: tooMany
          ? "Đã quá số lần tải ảnh cho câu này. Em báo thầy cô nếu cần đổi ảnh."
          : "Chưa tải lại được ảnh. Em kiểm tra mạng rồi thử lại.",
        canRetry: !tooMany,
      });
      return;
    }

    cached.signedUrl = target.signedUrl;
    cached.path = target.path;

    try {
      const putStatus = await putSignedImage(target.signedUrl, cached.blob, cached.contentType);
      if (activeStudentIdRef.current !== targetStudentId) return;
      if (putStatus >= 200 && putStatus < 300) {
        retryBlobsRef.current.delete(localId);
        patchEssayItem(questionId, localId, {
          path: target.path,
          status: "uploaded",
          errorMessage: undefined,
          canRetry: false,
        });
      } else {
        patchEssayItem(questionId, localId, {
          status: "error",
          errorMessage: "Chưa tải được ảnh lên. Em bấm Thử lại.",
          canRetry: true,
        });
      }
    } catch {
      if (activeStudentIdRef.current !== targetStudentId) return;
      patchEssayItem(questionId, localId, {
        status: "error",
        errorMessage: "Mạng yếu nên chưa tải xong. Em bấm Thử lại.",
        canRetry: true,
      });
    }
  }

  async function executeSubmit() {
    if (!openExam || !activeSheet || sendingRef.current) return;
    if (!student) {
      warnMissingName();
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setSubmitError("");
    setAlreadyNote("");
    setConfirmUnanswered(null);

    const answers = {
      part1: activeSheet.part1,
      part2: activeSheet.part2.map((row) => [row[0] ?? null, row[1] ?? null, row[2] ?? null, row[3] ?? null]),
      part3: activeSheet.part3.map((value) => cleanPart3(value)),
    };
    const essayPaths = extractUploadedPaths(essayImages, essayItems);
    const uploadedCount = Object.values(essayPaths).reduce((sum, list) => sum + list.length, 0);

    try {
      const response = await fetch(`/api/thi/${encodeURIComponent(slug)}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          studentId: student.id,
          answers,
          ...(Object.keys(essayPaths).length > 0 ? { essayImages: essayPaths } : {}),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; submittedAt?: string; result?: SubmitResult; error?: string }
        | null;

      if (response.status === 200 && payload?.ok === true && payload.result) {
        clearDraft(slug, student.id);
        clearEssayMemory();
        setSubmittedEssayCount(uploadedCount);
        setSubmittedAt(payload.submittedAt ?? new Date().toISOString());
        setResult(payload.result);
        setDone(true);
        return;
      }

      if (response.status === 409) {
        const clock = formatClock(payload?.submittedAt) || formatClock(new Date().toISOString());
        setAlreadyNote(`Bài của em đã nộp lúc ${clock}. Nếu em chọn nhầm tên, báo thầy cô.`);
        return;
      }

      if (response.status === 403) {
        setLoad({ kind: "closed", title: openExam.title });
        return;
      }

      setSubmitError(submitErrorMessage(payload?.error));
    } catch {
      setSubmitError("Chưa nộp được bài. Em kiểm tra mạng rồi bấm Nộp lại.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function trySubmit() {
    if (sendingRef.current) return;
    if (!student) {
      warnMissingName();
      return;
    }
    if (!openExam || !activeSheet) return;
    if (uploadingImageCount > 0) {
      setSubmitError("Đang tải ảnh tự luận, em chờ vài giây rồi bấm Nộp bài.");
      return;
    }
    if (errorImageCount > 0) {
      setSubmitError("Còn ảnh tự luận chưa tải lên được. Em bấm Thử lại hoặc xóa ảnh lỗi trước khi nộp bài.");
      return;
    }

    const mcq = countMissingMcq(activeSheet);
    const essay = essayItems.filter(
      (item) => !(essayImages[item.id] ?? []).some((img) => img.status === "uploaded"),
    ).length;

    if (mcq > 0 || essay > 0) {
      setConfirmUnanswered({ mcq, essay });
      return;
    }
    void executeSubmit();
  }

  if (load.kind === "loading") {
    return (
      <StatusScreen
        icon={<Clock className="h-6 w-6 text-[#2563EB]" />}
        title="Đang tải đề"
        body="Em chờ một chút."
      />
    );
  }

  if (load.kind === "missing") {
    return (
      <StatusScreen
        icon={<AlertCircle className="h-6 w-6 text-[#B91C1C]" />}
        title="Không thấy bài này"
        body="Link này không mở được. Em hỏi lại thầy cô."
      />
    );
  }

  if (load.kind === "unavailable") {
    return (
      <StatusScreen
        icon={<AlertCircle className="h-6 w-6 text-[#B91C1C]" />}
        title="Chưa tải được đề"
        body="Em kiểm tra mạng rồi tải lại."
        action={
          <button
            type="button"
            onClick={() => setReloadTick((value) => value + 1)}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#2563EB] px-4 text-base font-bold text-white"
          >
            Tải lại
          </button>
        }
      />
    );
  }

  if (load.kind === "not_open") {
    return (
      <StatusScreen
        icon={<Lock className="h-6 w-6 text-[#B91C1C]" />}
        title="Đề chưa mở"
        body={
          load.opensAt
            ? `${load.title} mở lúc ${formatOpenLabel(load.opensAt)}.`
            : `${load.title} chưa mở.`
        }
      />
    );
  }

  if (load.kind === "closed") {
    return (
      <StatusScreen
        icon={<Lock className="h-6 w-6 text-[#B91C1C]" />}
        title="Đã đóng nộp bài"
        body={`${load.title} đã khóa. Em không nộp thêm được.`}
      />
    );
  }

  const exam = load.payload.exam;
  if (!activeSheet) {
    return (
      <StatusScreen
        icon={<Clock className="h-6 w-6 text-[#2563EB]" />}
        title="Đang tải đề"
        body="Em chờ một chút."
      />
    );
  }

  const withFile = Boolean(exam.examFileUrl);
  const hasPart1 = exam.part1.length > 0;
  const hasPart2 = exam.part2.length > 0;
  const hasPart3 = exam.part3.length > 0;
  const hasEssay = exam.hasEssay;
  const hasEssayUpload = hasEssay && essayItems.length > 0;
  const partSections: string[] = [];
  if (hasPart1) partSections.push("Trắc nghiệm");
  if (hasPart2) partSections.push("Đúng / Sai");
  if (hasPart3) partSections.push("Trả lời ngắn");
  if (hasEssayUpload) partSections.push("Tự luận");
  const romanNumerals = ["I", "II", "III", "IV"];
  const getSectionHeading = (label: string) => {
    const idx = partSections.indexOf(label);
    return idx >= 0 ? `Phần ${romanNumerals[idx]} · ${label}` : label;
  };

  const progressGroups: ProgressGroup[] = [];
  if (hasPart1) {
    progressGroups.push({
      title: getSectionHeading("Trắc nghiệm"),
      nodes: exam.part1.map((_, index) => ({
        key: `p1-${index}`,
        label: `${index + 1}`,
        done: isChoice(activeSheet.part1[index]),
      })),
    });
  }
  if (hasPart2) {
    progressGroups.push({
      title: getSectionHeading("Đúng / Sai"),
      nodes: exam.part2.map((_, index) => {
        const row = activeSheet.part2[index] ?? [];
        const filledAll = [0, 1, 2, 3].every((idx) => row[idx] === true || row[idx] === false);
        return { key: `p2-${index}`, label: `${index + 1}`, done: filledAll };
      }),
    });
  }
  if (hasPart3) {
    progressGroups.push({
      title: getSectionHeading("Trả lời ngắn"),
      nodes: exam.part3.map((_, index) => ({
        key: `p3-${index}`,
        label: `${index + 1}`,
        done: hasPart3Answer(activeSheet.part3[index]),
      })),
    });
  }
  if (hasEssayUpload) {
    progressGroups.push({
      title: getSectionHeading("Tự luận"),
      nodes: essayItems.map((item, index) => ({
        key: `es-${index}`,
        label: `${index + 1}`,
        done: (essayImages[item.id] ?? []).some((img) => img.status === "uploaded"),
      })),
    });
  }

  const allNodes = progressGroups.flatMap((group) => group.nodes);
  const completedCount = allNodes.filter((node) => node.done).length;
  const progressPercent = allNodes.length > 0 ? Math.round((completedCount / allNodes.length) * 100) : 0;
  const submitLabel = sending
    ? "Đang nộp..."
    : uploadingImageCount > 0
      ? "Đang tải ảnh..."
      : submitError
        ? "Nộp lại"
        : "Nộp bài";
  const submitDisabled = sending || uploadingImageCount > 0;

  if (done && student && result) {
    const revealed = result.questions.filter((question) => question.solution);
    const hasMcqScore = result.maxTotal > 0;
    return (
      <main className="min-h-screen overflow-x-hidden bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
        <div className="mx-auto max-w-lg min-w-0">
          <NextClassLogo size="sm" />
          <div className="mt-5 rounded-2xl border border-[#BBF7D0] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-[#15803D]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Đã nộp bài thành công{submittedAt ? ` lúc ${formatClock(submittedAt)}` : ""}</span>
            </div>
            <h1 className="font-heading mt-2 text-xl font-extrabold text-[#0F172A] sm:text-2xl">{student.label}</h1>
            <p className="mt-0.5 text-base text-[#64748B]">{exam.title}</p>

            {hasMcqScore ? (
              <div className="mt-5 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4">
                <p className="text-xs font-bold text-[#2563EB] uppercase">Điểm trắc nghiệm</p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-heading text-4xl font-extrabold text-[#0F172A] tabular-nums">
                    {formatScore(result.total)}
                  </span>
                  <span className="text-base font-semibold text-[#64748B]">/ {formatScore(result.maxTotal)}</span>
                </div>
                <p className="mt-2 text-sm font-medium text-[#475569]">
                  {[
                    hasPart1 ? `Phần I: ${formatScore(result.part1)}/${formatScore(result.part1Max)}` : "",
                    hasPart2 ? `Phần II: ${formatScore(result.part2)}/${formatScore(result.part2Max)}` : "",
                    hasPart3 ? `Phần III: ${formatScore(result.part3)}/${formatScore(result.part3Max)}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            ) : null}

            {hasEssay ? (
              hasEssayUpload ? (
                submittedEssayCount > 0 ? (
                  <p className="mt-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-base leading-6 text-[#166534]">
                    Đã nhận {submittedEssayCount} ảnh bài làm tự luận. Thầy cô sẽ chấm và gửi điểm sau.
                  </p>
                ) : (
                  <p className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-base leading-6 text-[#334155]">
                    Chưa đính kèm ảnh tự luận. Nếu em làm trên giấy, nộp lại cho thầy cô theo hướng dẫn.
                  </p>
                )
              ) : (
                <p className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-base leading-6 text-[#334155]">
                  Phần tự luận làm trên giấy theo hướng dẫn của thầy cô.
                </p>
              )
            ) : null}

            {revealed.length > 0 ? (
              <div className="mt-4 space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-base leading-6 text-[#334155]">
                <p className="font-heading text-xs font-bold tracking-wide text-[#0F172A] uppercase">Đáp án chính thức</p>
                {revealed.map((question) => (
                  <p key={`${question.section}-${question.id}`}>
                    Câu {question.id}: {question.solution}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      className={
        withFile
          ? "min-h-screen overflow-x-hidden bg-[#F8FAFC] pb-28 text-[#0F172A] lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden lg:pb-0"
          : "min-h-screen overflow-x-hidden bg-[#F8FAFC] pb-28 text-[#0F172A] lg:pb-12"
      }
    >
      <header className="shrink-0 border-b border-[#E2E8F0] bg-white">
        <div
          className={`mx-auto flex items-center justify-between gap-2 px-3.5 py-3 sm:px-5 ${
            withFile ? "max-w-none" : "max-w-5xl"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <NextClassLogo size="sm" />
            <span className="h-4 w-px shrink-0 bg-[#E2E8F0]" />
            <span className="truncate text-sm font-bold text-[#0F172A]">{exam.title}</span>
          </div>
          {load.payload.closesAt ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{formatCloseLabel(load.payload.closesAt)}</span>
            </span>
          ) : null}
        </div>
      </header>

      <div className={withFile ? "lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-12" : ""}>
        {withFile && exam.examFileUrl ? (
          <div className="min-w-0 lg:col-span-7 lg:h-full lg:overflow-hidden lg:border-r lg:border-[#E2E8F0]">
            <ExamFileViewer
              url={exam.examFileUrl}
              name={exam.examFileName ?? undefined}
              type={exam.examFileType === "pdf" ? "pdf" : "image"}
            />
          </div>
        ) : null}
        <div
          className={
            withFile
              ? "flex min-w-0 flex-col lg:col-span-5 lg:h-full lg:min-h-0"
              : "mx-auto max-w-5xl min-w-0 px-3.5 pt-4 sm:px-5 sm:pt-5"
          }
        >
          {withFile ? (
            <div className="hidden shrink-0 border-b border-[#E2E8F0] bg-white px-3.5 py-3 lg:block">
              <div className="flex items-start justify-between gap-3">
                <h1 className="min-w-0 font-heading text-sm font-extrabold leading-snug text-[#0F172A]">{exam.title}</h1>
                {remainingMs !== null && remainingMs > 0 ? (
                  <span className="shrink-0 font-heading text-sm font-extrabold text-[#B45309] tabular-nums">
                    {formatCountdown(remainingMs)}
                  </span>
                ) : null}
              </div>
              <div ref={desktopStudentRef} className="mt-2.5">
                <StudentPicker
                  student={student}
                  students={students}
                  nameLocked={nameLocked}
                  nameError={nameError}
                  lockDisabled={uploadingImageCount > 0}
                  compact
                  onUnlock={() => setNameLocked(false)}
                  onPick={pickStudent}
                />
              </div>
            </div>
          ) : null}

          <div className="mb-4 space-y-3 lg:hidden">
            <div
              ref={mobileStudentRef}
              className={`rounded-2xl border bg-white p-3.5 ${
                nameError ? "border-[#DC2626] ring-2 ring-[#DC2626]/15" : "border-[#E2E8F0]"
              }`}
            >
              <StudentPicker
                student={student}
                students={students}
                nameLocked={nameLocked}
                nameError={nameError}
                lockDisabled={uploadingImageCount > 0}
                onUnlock={() => setNameLocked(false)}
                onPick={pickStudent}
              />
            </div>

            {allNodes.length > 1 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#334155]">Phiếu trả lời</span>
                  <span className="font-extrabold text-[#2563EB] tabular-nums">
                    {completedCount}/{allNodes.length}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {progressGroups.map((group, gIdx) =>
                    group.nodes.map((node) => (
                      <button
                        key={node.key}
                        type="button"
                        onClick={() => jumpToQuestion(node.key)}
                        className={`min-h-11 min-w-11 rounded-lg border px-2.5 text-sm font-bold tabular-nums ${
                          node.done
                            ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                        }`}
                      >
                        {progressGroups.length > 1 ? `${romanNumerals[gIdx]}.${node.label}` : node.label}
                      </button>
                    )),
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <div
            className={
              withFile
                ? "min-w-0 space-y-4 px-3.5 py-3 sm:px-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
                : "grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_316px] lg:gap-6"
            }
          >
            <div className="min-w-0 space-y-4">
              {withFile ? null : (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 sm:px-5 sm:py-4">
                  <h1 className="font-heading text-lg font-extrabold leading-snug text-[#0F172A] sm:text-xl">{exam.title}</h1>
                </div>
              )}

              {hasEssay && !hasEssayUpload ? (
                <p className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-base leading-6 text-[#334155]">
                  Phần tự luận làm trên giấy theo hướng dẫn của thầy cô.
                </p>
              ) : null}

              {submitError ? (
                <p className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-base leading-6 text-[#B91C1C]">
                  {submitError}
                </p>
              ) : null}

              {alreadyNote ? (
                <p className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-base leading-6 text-[#92400E]">
                  {alreadyNote}
                </p>
              ) : null}

              {hasPart1 ? (
                <Section title={getSectionHeading("Trắc nghiệm")}>
                  <div
                    className={
                      withFile
                        ? "grid min-w-0 grid-cols-1 gap-3"
                        : exam.part1.length <= 10
                          ? "grid min-w-0 max-w-md grid-cols-1 gap-3"
                          : "grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"
                    }
                  >
                    {Array.from({ length: Math.ceil(exam.part1.length / 10) }, (_, groupIndex) => {
                      const start = groupIndex * 10;
                      const items = exam.part1.slice(start, start + 10);
                      const gridCols = "36px repeat(4, minmax(0, 1fr))";
                      return (
                        <div key={`p1-group-${groupIndex}`} className="min-w-0 overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
                          <div className="grid items-center border-b border-[#E2E8F0] bg-[#F8FAFC] px-1 py-2 sm:px-2" style={{ gridTemplateColumns: gridCols }}>
                            <span className="text-center text-xs font-bold text-[#64748B]">Câu</span>
                            {choices.map((choice) => (
                              <span key={choice} className="text-center text-sm font-extrabold text-[#0F172A]">
                                {choice}
                              </span>
                            ))}
                          </div>
                          <div className="divide-y divide-[#F1F5F9]">
                            {items.map((question, offset) => {
                              const index = start + offset;
                              const picked = activeSheet.part1[index];
                              return (
                                <div
                                  id={`p1-${index}`}
                                  key={question.id}
                                  className={`grid min-w-0 items-center px-1 py-1 sm:px-2 ${picked ? "bg-[#EFF6FF]/35" : "bg-white"}`}
                                  style={{ gridTemplateColumns: gridCols }}
                                >
                                  <span className={`text-center text-sm font-bold tabular-nums ${picked ? "text-[#2563EB]" : "text-[#0F172A]"}`}>
                                    {index + 1}
                                  </span>
                                  {choices.map((choice) => {
                                    const on = picked === choice;
                                    return (
                                      <div key={choice} className="flex min-w-0 justify-center px-0.5">
                                        <button
                                          type="button"
                                          aria-label={`Câu ${index + 1} đáp án ${choice}`}
                                          aria-pressed={on}
                                          onClick={() =>
                                            setSheet((current) => {
                                              const aligned = alignSheet(exam, current);
                                              return {
                                                ...aligned,
                                                part1: aligned.part1.map((item, itemIndex) =>
                                                  itemIndex === index ? (item === choice ? null : choice) : item,
                                                ),
                                              };
                                            })
                                          }
                                          className={`block aspect-square h-auto w-full max-h-11 max-w-11 cursor-pointer rounded-full border-[1.5px] ${
                                            on ? "border-[#2563EB] bg-[#2563EB]" : "border-[#94A3B8] bg-white"
                                          }`}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              ) : null}

              {hasPart2 ? (
                <Section title={getSectionHeading("Đúng / Sai")}>
                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                    {exam.part2.map((question, index) => {
                      const row = activeSheet.part2[index] ?? [null, null, null, null];
                      const doneSub = row.filter((value) => value === true || value === false).length;
                      return (
                        <div
                          id={`p2-${index}`}
                          key={question.id}
                          className={`min-w-0 overflow-hidden rounded-xl border ${
                            doneSub === 4 ? "border-[#BFDBFE] bg-[#EFF6FF]/25" : "border-[#CBD5E1] bg-white"
                          }`}
                        >
                          <div className="grid grid-cols-[44px_1fr_1fr] items-center border-b border-[#E2E8F0] bg-[#F8FAFC] px-2 py-2">
                            <span className="text-sm font-extrabold whitespace-nowrap text-[#0F172A]">Câu {index + 1}</span>
                            <span className="text-center text-sm font-bold text-[#334155]">Đúng</span>
                            <span className="text-center text-sm font-bold text-[#334155]">Sai</span>
                          </div>
                          <div className="divide-y divide-[#F1F5F9]">
                            {["a", "b", "c", "d"].map((letter, statement) => {
                              const value = row[statement];
                              const setStatement = (nextVal: boolean) => {
                                setSheet((current) => {
                                  const aligned = alignSheet(exam, current);
                                  const part2 = aligned.part2.map((item) => [...item]);
                                  const targetRow = [...(part2[index] ?? [null, null, null, null])];
                                  targetRow[statement] = targetRow[statement] === nextVal ? null : nextVal;
                                  part2[index] = targetRow;
                                  return { ...aligned, part2 };
                                });
                              };
                              return (
                                <div key={letter} className="grid grid-cols-[44px_1fr_1fr] items-center px-2 py-1">
                                  <span className="text-sm font-bold text-[#0F172A]">{letter})</span>
                                  <div className="flex justify-center">
                                    <button
                                      type="button"
                                      aria-label={`Câu ${index + 1}${letter} Đúng`}
                                      aria-pressed={value === true}
                                      onClick={() => setStatement(true)}
                                      className={`block h-11 w-11 cursor-pointer rounded-full border-[1.5px] ${
                                        value === true ? "border-[#2563EB] bg-[#2563EB]" : "border-[#94A3B8] bg-white"
                                      }`}
                                    />
                                  </div>
                                  <div className="flex justify-center">
                                    <button
                                      type="button"
                                      aria-label={`Câu ${index + 1}${letter} Sai`}
                                      aria-pressed={value === false}
                                      onClick={() => setStatement(false)}
                                      className={`block h-11 w-11 cursor-pointer rounded-full border-[1.5px] ${
                                        value === false ? "border-[#2563EB] bg-[#2563EB]" : "border-[#94A3B8] bg-white"
                                      }`}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              ) : null}

              {hasPart3 ? (
                <Section title={getSectionHeading("Trả lời ngắn")}>
                  <div className={withFile ? "grid min-w-0 grid-cols-2 gap-2.5" : "grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-4"}>
                    {exam.part3.map((question, index) => (
                      <ShortAnswerCard
                        key={question.id}
                        anchorId={`p3-${index}`}
                        questionNumber={index + 1}
                        value={activeSheet.part3[index] ?? ""}
                        onChange={(nextValue) =>
                          setSheet((current) => {
                            const aligned = alignSheet(exam, current);
                            return {
                              ...aligned,
                              part3: aligned.part3.map((item, itemIndex) => (itemIndex === index ? nextValue : item)),
                            };
                          })
                        }
                      />
                    ))}
                  </div>
                </Section>
              ) : null}

              {hasEssayUpload ? (
                <Section title={getSectionHeading("Tự luận")}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#475569]">
                    <p>
                      {student
                        ? `Chụp thẳng, đủ sáng. Tối đa ${ESSAY_MAX_IMAGES_PER_QUESTION} ảnh mỗi câu.`
                        : "Chọn tên học sinh trước khi chụp hoặc chọn ảnh bài làm."}
                    </p>
                    <span className="shrink-0 text-xs font-bold text-[#64748B] tabular-nums">
                      Tổng {totalEssayCards}/{ESSAY_MAX_IMAGES_PER_EXAM} ảnh
                    </span>
                  </div>
                  <div className="space-y-3">
                    {essayItems.map((item, index) => (
                      <EssayQuestionCard
                        key={item.id}
                        anchorId={`es-${index}`}
                        item={item}
                        images={essayImages[item.id] ?? []}
                        notice={essayNotices[item.id] ?? ""}
                        hasStudent={Boolean(student)}
                        remainingExamSlots={Math.max(0, ESSAY_MAX_IMAGES_PER_EXAM - totalEssayCards)}
                        onRequireStudent={warnMissingName}
                        onPickFiles={(files) => void handlePickEssayFiles(item.id, files)}
                        onRetry={(localId) => void retryEssayItem(item.id, localId)}
                        onRemove={(localId) => removeEssayItem(item.id, localId)}
                        onPreview={(url, label) => setLightbox({ url, label })}
                      />
                    ))}
                  </div>
                </Section>
              ) : null}
            </div>

            {withFile ? null : (
              <aside className="hidden min-w-0 space-y-4 lg:sticky lg:top-6 lg:block">
                <div
                  ref={desktopStudentRef}
                  className={`rounded-2xl border bg-white p-4 ${
                    nameError ? "border-[#DC2626] ring-2 ring-[#DC2626]/15" : "border-[#E2E8F0]"
                  }`}
                >
                  <StudentPicker
                    student={student}
                    students={students}
                    nameLocked={nameLocked}
                    nameError={nameError}
                    lockDisabled={uploadingImageCount > 0}
                    compact
                    onUnlock={() => setNameLocked(false)}
                    onPick={pickStudent}
                  />
                  {remainingMs !== null && remainingMs > 0 ? (
                    <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-sm">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B]">
                        <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                        <span>Thời gian còn lại</span>
                      </span>
                      <span className="font-heading text-sm font-extrabold text-[#B45309] tabular-nums">
                        {formatCountdown(remainingMs)}
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#334155]">Phiếu trả lời</span>
                    <span className="text-xs font-extrabold text-[#2563EB] tabular-nums">
                      {completedCount}/{allNodes.length}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${progressPercent}%` }} />
                  </div>
                  <div className="mt-3.5 max-h-[46vh] space-y-3 overflow-y-auto pr-0.5">
                    {progressGroups.map((group) => (
                      <div key={group.title}>
                        <p className="mb-1.5 text-xs font-semibold text-[#64748B]">{group.title}</p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {group.nodes.map((node) => (
                            <button
                              key={node.key}
                              type="button"
                              onClick={() => jumpToQuestion(node.key)}
                              className={`min-h-11 rounded-lg border text-sm font-bold tabular-nums ${
                                node.done
                                  ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                              }`}
                            >
                              {node.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={trySubmit}
                    disabled={submitDisabled}
                    className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-base font-bold text-white disabled:opacity-60"
                  >
                    {uploadingImageCount > 0 ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span>{submitLabel}</span>
                  </button>
                </div>
              </aside>
            )}
          </div>

          {withFile ? (
            <div className="hidden shrink-0 items-center gap-3 border-t border-[#E2E8F0] bg-white px-3.5 py-2.5 lg:flex">
              <p className="min-w-0 flex-1 truncate text-sm font-semibold text-[#64748B]">
                Đã làm {completedCount}/{allNodes.length} câu
                {uploadingImageCount > 0 ? ` · Đang tải ${uploadingImageCount} ảnh` : ""}
              </p>
              <button
                type="button"
                onClick={trySubmit}
                disabled={submitDisabled}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-base font-bold text-white disabled:opacity-60"
              >
                {uploadingImageCount > 0 ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span>{submitLabel}</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-[#0F172A]">{student ? student.label : "Chưa chọn tên học sinh"}</p>
            <p className="text-xs font-medium text-[#64748B] tabular-nums">
              {completedCount}/{allNodes.length} câu
              {uploadingImageCount > 0 ? ` · Đang tải ${uploadingImageCount} ảnh` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={trySubmit}
            disabled={submitDisabled}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-5 text-base font-bold text-white disabled:opacity-60"
          >
            {uploadingImageCount > 0 ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{submitLabel}</span>
          </button>
        </div>
      </div>

      {confirmUnanswered !== null ? (
        <ConfirmSubmitModal
          missing={confirmUnanswered}
          sending={sending}
          onCancel={() => setConfirmUnanswered(null)}
          onConfirm={() => void executeSubmit()}
        />
      ) : null}

      {lightbox ? (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F172A]/85 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="flex w-full max-w-2xl items-center justify-between pb-3 text-white">
            <span className="truncate text-sm font-semibold">{lightbox.label}</span>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Đóng ảnh xem trước"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <img
            src={lightbox.url}
            alt={lightbox.label}
            className="max-h-[80vh] w-auto max-w-full rounded-xl bg-white object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      ) : null}
    </main>
  );
}

function countMissingMcq(sheet: SheetAnswers): number {
  let missing = 0;
  for (const value of sheet.part1) if (!isChoice(value)) missing += 1;
  for (const row of sheet.part2) {
    if (![0, 1, 2, 3].every((idx) => row[idx] === true || row[idx] === false)) missing += 1;
  }
  for (const value of sheet.part3) if (!hasPart3Answer(value)) missing += 1;
  return missing;
}

function StudentPicker({
  student,
  students,
  nameLocked,
  nameError,
  lockDisabled,
  compact,
  onUnlock,
  onPick,
}: {
  student: NamedStudent | null;
  students: NamedStudent[];
  nameLocked: boolean;
  nameError: boolean;
  lockDisabled?: boolean;
  compact?: boolean;
  onUnlock: () => void;
  onPick: (id: string) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-[#334155]">Tên học sinh</span>
        {student && nameLocked ? (
          <button
            type="button"
            disabled={lockDisabled}
            onClick={onUnlock}
            className="min-h-11 px-2 text-sm font-semibold text-[#2563EB] disabled:opacity-50"
          >
            Đổi tên
          </button>
        ) : null}
      </div>
      {student && nameLocked ? (
        <div className="mt-2 flex min-h-11 items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-3 py-2.5">
          <UserCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
          <span className="truncate text-base font-bold text-[#0F172A]">{student.label}</span>
        </div>
      ) : (
        <select
          value={student?.id ?? ""}
          onChange={(event) => onPick(event.target.value)}
          className={`mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-base font-semibold text-[#0F172A] outline-none focus:border-[#2563EB] ${
            nameError ? "border-[#DC2626]" : "border-[#CBD5E1]"
          } ${compact ? "h-11" : "h-12"}`}
        >
          <option value="">Chọn tên của em...</option>
          {students.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      )}
      {nameError ? (
        <p className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-[#DC2626]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Chọn tên trước khi tiếp tục.</span>
        </p>
      ) : null}
    </>
  );
}

function EssayQuestionCard({
  anchorId,
  item,
  images,
  notice,
  hasStudent,
  remainingExamSlots,
  onRequireStudent,
  onPickFiles,
  onRetry,
  onRemove,
  onPreview,
}: {
  anchorId: string;
  item: PublicEssayItem;
  images: EssayImageItem[];
  notice: string;
  hasStudent: boolean;
  remainingExamSlots: number;
  onRequireStudent: () => void;
  onPickFiles: (files: FileList | null) => void;
  onRetry: (localId: string) => void;
  onRemove: (localId: string) => void;
  onPreview: (url: string, label: string) => void;
}) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const uploadedCount = images.filter((img) => img.status === "uploaded").length;
  const canAddMore = images.length < ESSAY_MAX_IMAGES_PER_QUESTION && remainingExamSlots > 0;

  function openPicker(ref: { current: HTMLInputElement | null }) {
    if (!hasStudent) {
      onRequireStudent();
      return;
    }
    ref.current?.click();
  }

  return (
    <div
      id={anchorId}
      className={`min-w-0 rounded-xl border p-3.5 ${
        uploadedCount > 0 ? "border-[#BFDBFE] bg-[#EFF6FF]/20" : "border-[#CBD5E1] bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={`text-sm font-extrabold ${uploadedCount > 0 ? "text-[#1D4ED8]" : "text-[#0F172A]"}`}>
            {item.title}
          </p>
          {item.maxScore > 0 ? (
            <p className="text-xs font-medium text-[#64748B] tabular-nums">{formatScore(item.maxScore)} điểm</p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-bold text-[#334155] tabular-nums">
          {uploadedCount}/{ESSAY_MAX_IMAGES_PER_QUESTION} ảnh
        </span>
      </div>

      {images.length > 0 ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {images.map((img, idx) => {
            const label = `${item.title} · Ảnh ${idx + 1}`;
            return (
              <div key={img.id} className="min-w-0 space-y-1.5">
                <div
                  className={`relative aspect-square overflow-hidden rounded-xl border bg-[#F8FAFC] ${
                    img.status === "error"
                      ? "border-[#DC2626]"
                      : img.status === "uploaded"
                        ? "border-[#86EFAC]"
                        : "border-[#CBD5E1]"
                  }`}
                >
                  {img.previewUrl ? (
                    <button
                      type="button"
                      onClick={() => onPreview(img.previewUrl!, label)}
                      aria-label={`Xem ${label}`}
                      className="block h-full w-full"
                    >
                      <img src={img.previewUrl} alt={label} className="h-full w-full object-cover" />
                    </button>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-1 text-center text-[#475569]">
                      <ImageIcon className="h-5 w-5 text-[#64748B]" />
                      <span className="text-xs font-bold">Ảnh {idx + 1}</span>
                      {img.size > 0 ? (
                        <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                          {formatBytes(img.size)}
                        </span>
                      ) : null}
                    </div>
                  )}

                  {img.status === "uploading" ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/80 text-center">
                      <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                      <span className="text-[11px] font-bold text-[#1D4ED8]">Đang tải...</span>
                    </div>
                  ) : null}

                  {img.status === "uploaded" ? (
                    <span
                      aria-label="Đã tải lên"
                      className="absolute top-1.5 left-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#15803D] text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  ) : null}

                  {img.status === "error" ? (
                    <span
                      aria-label="Lỗi tải ảnh"
                      className="absolute top-1.5 left-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#DC2626] text-white"
                    >
                      <AlertCircle className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </div>

                {img.status === "error" && img.errorMessage ? (
                  <p className="text-[11px] leading-4 font-medium text-[#B91C1C]">{img.errorMessage}</p>
                ) : null}

                <div className="flex items-center gap-1">
                  {img.status === "error" && img.canRetry ? (
                    <button
                      type="button"
                      onClick={() => onRetry(img.id)}
                      className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-[#2563EB] bg-[#EFF6FF] px-1.5 text-xs font-bold text-[#1D4ED8]"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                      <span>Thử lại</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onRemove(img.id)}
                    disabled={img.status === "uploading"}
                    aria-label={`Xóa ${label}`}
                    className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold text-[#64748B] disabled:opacity-40 ${
                      img.status === "error" && img.canRetry ? "shrink-0" : "flex-1"
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    {img.status === "error" && img.canRetry ? null : <span>Xóa</span>}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {notice ? (
        <p className="mt-2.5 text-xs font-semibold text-[#B45309]">{notice}</p>
      ) : null}

      {canAddMore || !hasStudent ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(event) => {
              onPickFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => {
              onPickFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => openPicker(cameraInputRef)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-bold text-[#0F172A] active:bg-[#F1F5F9]"
          >
            <Camera className="h-4 w-4 shrink-0 text-[#2563EB]" />
            <span>Chụp ảnh</span>
          </button>
          <button
            type="button"
            onClick={() => openPicker(galleryInputRef)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-bold text-[#0F172A] active:bg-[#F1F5F9]"
          >
            <ImageIcon className="h-4 w-4 shrink-0 text-[#2563EB]" />
            <span>Chọn ảnh</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ShortAnswerCard({
  anchorId,
  questionNumber,
  value,
  onChange,
}: {
  anchorId: string;
  questionNumber: number;
  value: string;
  onChange: (nextValue: string) => void;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cells = [0, 1, 2, 3].map((i) => {
    const ch = value[i] ?? "";
    return ch === " " ? "" : ch;
  });
  const isFilled = hasPart3Answer(value);

  function commit(nextCells: string[]) {
    const joined = nextCells
      .map((cell) => (cell ? cell : " "))
      .join("")
      .replace(/\s+$/, "");
    onChange(joined);
  }

  function handleCellChange(idx: number, rawInput: string) {
    const lastChar = rawInput.slice(-1);
    if (lastChar === "") {
      const nextCells = [...cells];
      nextCells[idx] = "";
      commit(nextCells);
      return;
    }
    const allowedPattern = idx === 0 ? /^[-0-9.,]$/ : /^[0-9.,]$/;
    if (!allowedPattern.test(lastChar)) return;
    const nextCells = [...cells];
    nextCells[idx] = lastChar;
    commit(nextCells);
    if (idx < 3) inputRefs.current[idx + 1]?.focus();
  }

  function handleKeyDown(idx: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (cells[idx]) {
        const nextCells = [...cells];
        nextCells[idx] = "";
        commit(nextCells);
      } else if (idx > 0) {
        const nextCells = [...cells];
        nextCells[idx - 1] = "";
        commit(nextCells);
        inputRefs.current[idx - 1]?.focus();
      }
      return;
    }
    if (event.key === "ArrowLeft" && idx > 0) {
      event.preventDefault();
      inputRefs.current[idx - 1]?.focus();
      return;
    }
    if (event.key === "ArrowRight" && idx < 3) {
      event.preventDefault();
      inputRefs.current[idx + 1]?.focus();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").trim();
    if (!pasted) return;
    const nextCells = ["", "", "", ""];
    let writeIdx = 0;
    for (const ch of pasted) {
      if (writeIdx > 3) break;
      const allowed = writeIdx === 0 ? /^[-0-9.,]$/ : /^[0-9.,]$/;
      if (allowed.test(ch)) {
        nextCells[writeIdx] = ch;
        writeIdx += 1;
      }
    }
    commit(nextCells);
    inputRefs.current[Math.min(writeIdx, 3)]?.focus();
  }

  return (
    <fieldset
      id={anchorId}
      className={`min-w-0 rounded-xl border p-3 ${
        isFilled ? "border-[#BFDBFE] bg-[#EFF6FF]/35" : "border-[#E2E8F0] bg-[#F8FAFC]/50"
      }`}
    >
      <legend className={`px-0 text-sm font-extrabold tabular-nums ${isFilled ? "text-[#2563EB]" : "text-[#0F172A]"}`}>
        Câu {questionNumber}
      </legend>
      <div className="mt-2 grid min-w-0 grid-cols-4 overflow-hidden rounded-lg border border-[#CBD5E1] bg-white focus-within:border-[#2563EB]">
        {[0, 1, 2, 3].map((idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode={idx === 0 ? "text" : "decimal"}
            maxLength={2}
            aria-label={`Câu ${questionNumber} ô ${idx + 1}`}
            value={cells[idx]}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => handleCellChange(idx, event.target.value)}
            onKeyDown={(event) => handleKeyDown(idx, event)}
            onPaste={handlePaste}
            className={`h-11 w-full min-w-0 bg-transparent text-center font-heading text-base font-extrabold text-[#0F172A] outline-none focus:bg-[#EFF6FF]/60 ${
              idx > 0 ? "border-l border-[#CBD5E1]" : ""
            }`}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:p-4">
      <legend className="font-heading px-1 text-base font-bold text-[#0F172A]">{title}</legend>
      {children}
    </fieldset>
  );
}

function ConfirmSubmitModal({
  missing,
  sending,
  onCancel,
  onConfirm,
}: {
  missing: MissingSummary;
  sending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  let heading = "Còn phần chưa hoàn thành";
  let description = "Em vẫn còn phần chưa làm xong. Em có chắc muốn nộp bài luôn không?";
  if (missing.mcq > 0 && missing.essay > 0) {
    heading = `Còn ${missing.mcq} câu trắc nghiệm và ${missing.essay} câu tự luận`;
    description = "Các câu trắc nghiệm chưa chọn sẽ không có điểm, còn câu tự luận chưa có ảnh sẽ để trống.";
  } else if (missing.mcq > 0) {
    heading = `Còn ${missing.mcq} câu chưa hoàn thành`;
    description = "Em vẫn còn câu chưa điền đáp án. Em có chắc muốn nộp bài luôn không?";
  } else if (missing.essay > 0) {
    heading = `Còn ${missing.essay} câu tự luận chưa có ảnh`;
    description = "Nếu em làm trên giấy riêng hoặc muốn nộp luôn thì bấm Vẫn nộp bài.";
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/45 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-sm rounded-t-2xl border border-[#E2E8F0] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-2xl sm:pb-5">
        <h3 className="font-heading text-base font-extrabold text-[#0F172A]">{heading}</h3>
        <p className="mt-1.5 text-base leading-6 text-[#475569]">{description}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={sending}
            className="min-h-11 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-base font-semibold text-[#334155] disabled:opacity-60"
          >
            Xem lại
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={sending}
            className="min-h-11 rounded-xl bg-[#2563EB] px-3.5 text-base font-semibold text-white disabled:opacity-60"
          >
            {sending ? "Đang nộp..." : "Vẫn nộp bài"}
          </button>
        </div>
      </div>
    </div>
  );
}
