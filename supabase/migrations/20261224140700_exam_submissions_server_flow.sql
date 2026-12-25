-- Bước 1 / đợt 6: chuẩn bị exam_submissions cho luồng nộp bài qua server.
-- 15 dòng exam_submissions cũ giữ nguyên. File này không xóa dữ liệu, không xóa cột.
-- SQL số 6 (slug trùng) = 0 dòng. SQL số 8 (cặp exam_id + student_id trùng) = 0 dòng.
-- Live đã có unique exams_slug_key và exam_submissions_exam_id_student_id_key.
-- Chạy lại được: if not exists, drop policy if exists rồi create.

-- Unique slug: live đã có exams_slug_key. Câu này không làm gì nếu index đã tồn tại.
create unique index if not exists exams_slug_key on public.exams (slug);

-- Unique một bài / học sinh / đề.
-- Live đã có unique cùng cặp cột với tên exam_submissions_exam_id_student_id_key.
-- Chỉ tạo index tên mới khi chưa có unique trên (exam_id, student_id), tránh hai unique trùng cột.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.exam_submissions'::regclass
      and contype in ('u', 'p')
      and pg_get_constraintdef(oid) ilike '%unique (exam_id, student_id)%'
  ) and not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'exam_submissions'
      and indexdef ilike 'create unique index%(%exam_id%,%student_id%)%'
  ) then
    create unique index exam_submissions_exam_student_key
      on public.exam_submissions (exam_id, student_id);
  end if;
end $$;

create index if not exists exam_submissions_exam_idx
  on public.exam_submissions (exam_id);

alter table public.exam_submissions enable row level security;

-- Gỡ policy ALL cũ trên live và các tên cũ trong schema.sql.
-- Không tạo policy insert. Không tạo policy cho anon.
-- Học sinh chỉ ghi qua API server dùng service role.
drop policy if exists "Owner manages submissions" on public.exam_submissions;
drop policy if exists exam_submissions_owner on public.exam_submissions;
drop policy if exists exam_submissions_teacher_select on public.exam_submissions;
drop policy if exists exam_submissions_teacher_update on public.exam_submissions;
drop policy if exists exam_submissions_teacher_delete on public.exam_submissions;

create policy exam_submissions_teacher_select
  on public.exam_submissions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  );

create policy exam_submissions_teacher_update
  on public.exam_submissions
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  );

create policy exam_submissions_teacher_delete
  on public.exam_submissions
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  );
