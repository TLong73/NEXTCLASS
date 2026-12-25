import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { gradeSheet } from "../src/lib/grading.ts";

const BASE = process.env.THI_API_BASE || "http://localhost:3000";
const BODY_LIMIT = 20 * 1024;

const env = Object.fromEntries(
  fs
    .readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, "")];
    }),
);

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("FAIL thiếu URL hoặc service key trong .env.local");
  process.exit(1);
}

const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
const stamp = Date.now().toString(36);
const answers = {
  part1: ["C", "D"],
  part2: [[true, false, true, false]],
  part3: ["8,25", "9,17"],
};
const paper = {
  title: "Đề thử API",
  part1: answers.part1.map((answer, index) => ({ id: index + 1, answer, solution: "" })),
  part2: answers.part2.map((row, index) => ({
    id: answers.part1.length + index + 1,
    answers: row,
    solution: "",
  })),
  part3: answers.part3.map((answer, index) => ({
    id: answers.part1.length + answers.part2.length + index + 1,
    answer,
    solution: "",
  })),
};

const failures = [];
function check(name, ok, detail = "") {
  if (ok) {
    console.log(`OK  ${name}`);
    return;
  }
  failures.push(name);
  console.error(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
}

const created = { classIds: [], examIds: [] };

async function cleanup() {
  if (created.examIds.length) {
    await admin.from("exam_submissions").delete().in("exam_id", created.examIds);
    await admin.from("exams").delete().in("id", created.examIds);
  }
  if (created.classIds.length) {
    await admin.from("students").delete().in("class_id", created.classIds);
    await admin.from("classes").delete().in("id", created.classIds);
  }
}

try {
  const owners = await admin.from("tenants").select("owner_id").limit(1);
  const ownerId = owners.data?.[0]?.owner_id;
  if (!ownerId) throw new Error("Không có giáo viên để gắn đề thử.");

  const classMain = await admin
    .from("classes")
    .insert({ owner_id: ownerId, name: `__nc_thi_${stamp}`, subject: "Toán" })
    .select("id")
    .single();
  const classOther = await admin
    .from("classes")
    .insert({ owner_id: ownerId, name: `__nc_thi_other_${stamp}`, subject: "Toán" })
    .select("id")
    .single();
  if (classMain.error || classOther.error || !classMain.data || !classOther.data) {
    throw new Error("Không tạo được lớp thử.");
  }
  created.classIds.push(classMain.data.id, classOther.data.id);

  const studentMain = await admin
    .from("students")
    .insert({ owner_id: ownerId, class_id: classMain.data.id, name: "Em thử" })
    .select("id")
    .single();
  const studentOther = await admin
    .from("students")
    .insert({ owner_id: ownerId, class_id: classOther.data.id, name: "Em lớp khác" })
    .select("id")
    .single();
  if (studentMain.error || studentOther.error || !studentMain.data || !studentOther.data) {
    throw new Error("Không tạo được học sinh thử.");
  }

  const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const past = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const examRows = [
    { slug: `thi-open-${stamp}`, title: "Đề đang mở", is_open: true, open_at: null, close_at: null },
    { slug: `thi-closed-${stamp}`, title: "Đề đã đóng", is_open: false, open_at: null, close_at: past },
    { slug: `thi-later-${stamp}`, title: "Đề chưa mở", is_open: true, open_at: future, close_at: null },
  ];
  for (const item of examRows) {
    const inserted = await admin
      .from("exams")
      .insert({
        owner_id: ownerId,
        class_id: classMain.data.id,
        slug: item.slug,
        title: item.title,
        part1: answers.part1,
        part2: answers.part2,
        part3: answers.part3,
        essay: [],
        is_open: item.is_open,
        reveal_answers: false,
        open_at: item.open_at,
        close_at: item.close_at,
      })
      .select("id")
      .single();
    if (inserted.error || !inserted.data) throw new Error(`Không tạo được đề ${item.slug}.`);
    created.examIds.push(inserted.data.id);
  }

  const openSlug = examRows[0].slug;
  const openGet = await fetch(`${BASE}/api/thi/${openSlug}`);
  const openJson = await openGet.json();
  const openText = JSON.stringify(openJson);
  check("GET đề mở 200", openGet.status === 200, String(openGet.status));
  check("GET có danh sách học sinh", Array.isArray(openJson.students) && openJson.students.length === 1);
  check(
    "GET không chứa đáp án",
    !openText.includes("8,25") && !openText.includes("9,17") && !openText.includes('"C"') && !openText.includes('"D"'),
  );
  check("GET không có owner_id", !openText.includes("owner_id"));
  check("GET không có phone", !/phone/i.test(openText));

  for (const slug of [examRows[1].slug, examRows[2].slug]) {
    const response = await fetch(`${BASE}/api/thi/${slug}`);
    const body = await response.json();
    check(`GET ${slug} không có học sinh`, response.status === 200 && !("students" in body), String(response.status));
    const posted = await fetch(`${BASE}/api/thi/${slug}/submit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        studentId: studentMain.data.id,
        answers,
      }),
    });
    check(`POST ${slug} 403`, posted.status === 403, String(posted.status));
  }

  const wrongClass = await fetch(`${BASE}/api/thi/${openSlug}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ studentId: studentOther.data.id, answers }),
  });
  check("Học sinh lớp khác 400", wrongClass.status === 400, String(wrongClass.status));

  const badType = await fetch(`${BASE}/api/thi/${openSlug}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      studentId: studentMain.data.id,
      answers: { part1: [1, null], part2: answers.part2, part3: answers.part3 },
    }),
  });
  check("Sai kiểu 400", badType.status === 400, String(badType.status));

  const badLength = await fetch(`${BASE}/api/thi/${openSlug}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      studentId: studentMain.data.id,
      answers: { part1: ["C"], part2: answers.part2, part3: answers.part3 },
    }),
  });
  check("Sai độ dài 400", badLength.status === 400, String(badLength.status));

  const letters = await fetch(`${BASE}/api/thi/${openSlug}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      studentId: studentMain.data.id,
      answers: { part1: answers.part1, part2: answers.part2, part3: ["abc", "9,17"] },
    }),
  });
  check("Phần III có chữ 400", letters.status === 400, String(letters.status));

  const huge = JSON.stringify({
    studentId: studentMain.data.id,
    answers,
    extra: "x".repeat(BODY_LIMIT),
  });
  const tooBig = await fetch(`${BASE}/api/thi/${openSlug}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(huge)) },
    body: huge,
  });
  check("Thân quá 20KB 413", tooBig.status === 413, String(tooBig.status));

  const sheet = {
    part1: ["C", null],
    part2: [[true, false, true, false]],
    part3: ["8.25", ""],
  };
  const expected = gradeSheet(sheet, paper);
  const first = await fetch(`${BASE}/api/thi/${openSlug}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ studentId: studentMain.data.id, answers: sheet }),
  });
  const firstJson = await first.json();
  check("Nộp hợp lệ 200", first.status === 200 && firstJson.ok === true, String(first.status));
  check(
    "Điểm khớp gradeSheet",
    firstJson.result?.total === expected.total &&
      firstJson.result?.part1 === expected.part1 &&
      firstJson.result?.part2 === expected.part2 &&
      firstJson.result?.part3 === expected.part3,
    JSON.stringify({ got: firstJson.result, expected: expected.total }),
  );
  check(
    "Chưa bật xem đáp án thì không trả lời giải",
    !JSON.stringify(firstJson).includes("8,25") && !JSON.stringify(firstJson).includes('"C"'),
  );

  const saved = await admin
    .from("exam_submissions")
    .select("total_score, status")
    .eq("exam_id", created.examIds[0])
    .eq("student_id", studentMain.data.id);
  check(
    "Có dòng exam_submissions",
    saved.data?.length === 1 && Number(saved.data[0].total_score) === expected.total,
    JSON.stringify(saved.data),
  );

  const second = await fetch(`${BASE}/api/thi/${openSlug}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ studentId: studentMain.data.id, answers: sheet }),
  });
  const secondJson = await second.json();
  check(
    "Nộp lần 2 409",
    second.status === 409 && secondJson.error === "already_submitted" && Boolean(secondJson.submittedAt),
    String(second.status),
  );
} catch (error) {
  console.error("FAIL script", error instanceof Error ? error.message : "lỗi");
  failures.push("script");
} finally {
  await cleanup();
}

if (failures.length) {
  console.error(`Không đạt ${failures.length} mục.`);
  process.exit(1);
}
console.log("Đạt hết các mục.");
