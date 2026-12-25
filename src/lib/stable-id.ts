// Giữ nguyên thuật toán tạo UUID cũ để không làm tách rời ID các dòng đã đồng bộ trước đó.
export function stableUuid(value: string) {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ code, 0x01000193);
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  const raw = `${hex(h1)}${hex(h2)}${hex(h1 ^ h2)}${hex(h2 ^ 0x9e3779b9)}`.slice(0, 32);
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-4${raw.slice(13, 16)}-a${raw.slice(17, 20)}-${raw.slice(20, 32)}`;
}

export function workspaceExamId(userId: string, examId: string) {
  return stableUuid(`${userId}:exam:${examId}`);
}

export function workspaceStudentId(userId: string, classId: string, studentId: string) {
  return stableUuid(`${userId}:student:${classId}:${studentId}`);
}
