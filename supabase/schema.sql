-- Schema NextClass khớp database live.
-- Nguồn:
--   [SQL 24/12/2026] cột, khóa, unique, policy của classes, students, exams, exam_submissions;
--                   RLS 7 bảng; slug không trùng; 15 dòng exam_submissions giữ nguyên.
--   [OpenAPI live 24/12/2026] cột tenants, attendance, tuition_invoices.
--     Ba bảng này không nằm trong câu SQL cột anh đã chạy. CHECK/unique của chúng
--     chưa có trong bản dán SQL, nên file này không bịa thêm CHECK.
-- Policy exam_submissions dưới đây là trạng thái SAU migration
-- 20261224140700_exam_submissions_server_flow.sql.
-- Trước khi chạy migration, live vẫn còn policy "Owner manages submissions" FOR ALL.
-- Cột essay_images và bucket essay-submissions lấy từ migration
-- 20261230170000_essay_images_storage.sql. Bạn tự chạy file đó trên Dashboard.
-- Các bảng cũ trong file trước (class_enrollments, attendance_records, exam_results,
-- assignments, submissions, payment_records) không còn trên live nên không ghi lại.

-- [OpenAPI live] tenants
create table if not exists tenants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null default '',
  subject text not null default '',
  phone text not null default '',
  plan_tier text not null default 'trial',
  trial_ends_at timestamptz not null default (now() + interval '30 days'),
  subscription_ends_at timestamptz,
  bank_bin text,
  bank_account text,
  custom_qr_url text,
  invoice_title text not null default 'PHIẾU BÁO HỌC PHÍ',
  transfer_template text not null default '[Ten Hoc Sinh] [Ma Lop]',
  created_at timestamptz not null default now(),
  email text not null default '',
  is_active boolean not null default true
);

-- [SQL 24/12/2026] classes
create table if not exists classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  subject text not null default '',
  grade text not null default '',
  schedule jsonb not null default '[]'::jsonb,
  price_per_session integer not null default 0,
  billing_mode text not null default 'postpaid',
  package_size integer not null default 8,
  created_at timestamptz not null default now(),
  constraint classes_billing_mode_check
    check (billing_mode = any (array['postpaid'::text, 'prepaid_monthly'::text, 'session_package'::text]))
);

-- [SQL 24/12/2026] students
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  name text not null,
  parent_phone text not null default '',
  note text not null default '',
  remaining_sessions integer not null default 0,
  created_at timestamptz not null default now()
);

-- [OpenAPI live] attendance. FK lấy từ mô tả OpenAPI live.
create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  session_date date not null,
  status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

-- [SQL 24/12/2026] exams
create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  slug text not null,
  title text not null,
  exam_date date not null default current_date,
  part1 jsonb not null default '[]'::jsonb,
  part2 jsonb not null default '[]'::jsonb,
  part3 jsonb not null default '[]'::jsonb,
  essay jsonb not null default '[]'::jsonb,
  is_open boolean not null default true,
  reveal_answers boolean not null default false,
  open_at timestamptz,
  close_at timestamptz,
  created_at timestamptz not null default now(),
  exam_file_url text,
  exam_file_name text,
  exam_file_type text,
  constraint exams_slug_key unique (slug)
);

-- [SQL 24/12/2026] exam_submissions. Không có owner_id.
-- Quyền giáo viên đi qua exams.owner_id.
create table if not exists exam_submissions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  part1_score numeric not null default 0,
  part2_score numeric not null default 0,
  part3_score numeric not null default 0,
  essay_score numeric,
  total_score numeric not null default 0,
  answers jsonb not null default '{}'::jsonb,
  question_grades jsonb not null default '[]'::jsonb,
  status text not null default 'submitted',
  teacher_comment text not null default '',
  submitted_at timestamptz not null default now(),
  essay_images jsonb not null default '{}'::jsonb,
  constraint exam_submissions_exam_id_student_id_key unique (exam_id, student_id)
);

-- [OpenAPI live] tuition_invoices. FK lấy từ mô tả OpenAPI live.
create table if not exists tuition_invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  billing_month text not null,
  total_sessions integer not null default 0,
  excused_sessions integer not null default 0,
  unexcused_sessions integer not null default 0,
  billable_sessions integer not null default 0,
  price_per_session integer not null default 0,
  adjustment_amount integer not null default 0,
  adjustment_reason text not null default '',
  total_amount integer not null default 0,
  status text not null default 'unpaid',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- [SQL 24/12/2026] exams_slug_key đã có trên live.
-- Unique (exam_id, student_id) đã có với tên exam_submissions_exam_id_student_id_key.
create index if not exists exam_submissions_exam_idx on exam_submissions (exam_id);

alter table tenants enable row level security;
alter table classes enable row level security;
alter table students enable row level security;
alter table attendance enable row level security;
alter table exams enable row level security;
alter table exam_submissions enable row level security;
alter table tuition_invoices enable row level security;

-- [SQL 24/12/2026] policy live các bảng còn lại: FOR ALL, role public, owner_id.
drop policy if exists "Owner can manage own tenant" on tenants;
create policy "Owner can manage own tenant" on tenants
  for all
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owner manages classes" on classes;
create policy "Owner manages classes" on classes
  for all
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owner manages students" on students;
create policy "Owner manages students" on students
  for all
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owner manages attendance" on attendance;
create policy "Owner manages attendance" on attendance
  for all
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owner manages exams" on exams;
create policy "Owner manages exams" on exams
  for all
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Owner manages tuition" on tuition_invoices;
create policy "Owner manages tuition" on tuition_invoices
  for all
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- Sau migration: giáo viên chỉ select / update / delete bài nộp của đề mình.
-- Không có policy insert. Không có policy anon.
drop policy if exists "Owner manages submissions" on exam_submissions;
drop policy if exists exam_submissions_owner on exam_submissions;
drop policy if exists exam_submissions_teacher_select on exam_submissions;
drop policy if exists exam_submissions_teacher_update on exam_submissions;
drop policy if exists exam_submissions_teacher_delete on exam_submissions;

create policy exam_submissions_teacher_select on exam_submissions
  for select
  to authenticated
  using (
    exists (
      select 1 from exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  );

create policy exam_submissions_teacher_update on exam_submissions
  for update
  to authenticated
  using (
    exists (
      select 1 from exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  );

create policy exam_submissions_teacher_delete on exam_submissions
  for delete
  to authenticated
  using (
    exists (
      select 1 from exams e
      where e.id = exam_submissions.exam_id
        and e.owner_id = (select auth.uid())
    )
  );

-- GRANT và storage giữ từ file schema cũ. Lần SQL 24/12/2026 không hỏi hai phần này.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on tenants, classes, students, attendance, exams, tuition_invoices to authenticated, service_role;
grant select, update, delete on exam_submissions to authenticated;
grant select, insert, update, delete on exam_submissions to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exam-files', 'exam-files', true, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists exam_files_read on storage.objects;
create policy exam_files_read on storage.objects
  for select to public
  using (bucket_id = 'exam-files');

drop policy if exists exam_files_write on storage.objects;
create policy exam_files_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'exam-files');

drop policy if exists exam_files_update on storage.objects;
create policy exam_files_update on storage.objects
  for update to authenticated
  using (bucket_id = 'exam-files');

drop policy if exists exam_files_delete on storage.objects;
create policy exam_files_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'exam-files');

-- [SQL Đợt 7] kho ảnh bài tự luận. Private. Không policy public/anon.
-- Upload và xem qua signed URL từ service role sau khi API kiểm quyền.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'essay-submissions',
  'essay-submissions',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;
