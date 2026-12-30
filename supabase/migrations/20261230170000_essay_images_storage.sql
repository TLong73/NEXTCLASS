-- Đợt 7: cột ảnh tự luận và kho essay-submissions.
-- 15 dòng exam_submissions cũ giữ nguyên. Chỉ thêm cột với default '{}'.
-- Không UPDATE dữ liệu cũ. Không đụng bucket exam-files và policy của nó.
-- Chạy lại được: if not exists, on conflict do nothing.
-- Bạn tự chạy file này trên Supabase Dashboard > SQL Editor. Không chạy từ app.

alter table public.exam_submissions
  add column if not exists essay_images jsonb not null default '{}'::jsonb;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'essay-submissions',
  'essay-submissions',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Kho private. Không tạo policy public hay anon.
-- Học sinh upload bằng signed URL từ service role.
-- Giáo viên xem bằng signed URL sau khi API kiểm exams.owner_id.
-- Service role bỏ qua policy storage; không mở SELECT/INSERT cho client.
