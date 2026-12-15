CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  zalo_phone TEXT NOT NULL,
  subdomain TEXT UNIQUE NOT NULL,
  custom_domain TEXT UNIQUE,
  brand_color TEXT DEFAULT '#2563EB',
  plan_tier TEXT CHECK (plan_tier IN ('trial', 'classroom_yearly', 'pro_yearly')) DEFAULT 'trial',
  max_students INT DEFAULT 80,
  trial_ends_at TIMESTAMPTZ DEFAULT (now() + interval '7 days'),
  subscription_ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Thiết lập QR một lần cho cả cơ sở. Mọi phiếu dùng lại, không chọn lại mỗi kỳ.
ALTER TABLE tenants
ADD COLUMN IF NOT EXISTS bank_bin TEXT,
ADD COLUMN IF NOT EXISTS bank_account TEXT,
ADD COLUMN IF NOT EXISTS custom_qr_url TEXT;

CREATE TABLE IF NOT EXISTS classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_per_session INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS class_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (class_id, student_name)
);

-- 1. Cấu hình chế độ thu học phí cho từng lớp
ALTER TABLE classes
ADD COLUMN IF NOT EXISTS billing_mode TEXT CHECK (billing_mode IN ('postpaid', 'prepaid_monthly', 'session_package')) DEFAULT 'postpaid',
ADD COLUMN IF NOT EXISTS package_size INT DEFAULT 8; -- Dùng khi billing_mode = 'session_package' (VD: gói 8 buổi hoặc 10 buổi)

-- 2. Theo dõi quỹ buổi còn lại của từng học sinh (dùng cho chế độ Ví gói buổi)
ALTER TABLE class_enrollments
ADD COLUMN IF NOT EXISTS remaining_sessions INT DEFAULT 0;

-- Sĩ số lớp. id dạng chữ để khớp dữ liệu lớp mẫu và localStorage.
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  parent_phone TEXT,
  attended INT DEFAULT 0,
  absent INT DEFAULT 0,
  remaining_sessions INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Điểm danh từng buổi.
CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT CHECK (status IN ('present', 'absent')) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (student_id, session_date)
);

-- Điểm thi đã chốt.
CREATE TABLE IF NOT EXISTS exam_results (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  score NUMERIC(4,2) NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (class_id, student_id)
);

-- Bảng lưu cấu hình đề lắp ghép (Trắc nghiệm + Tự luận)
CREATE TABLE IF NOT EXISTS assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sections JSONB NOT NULL, -- Lưu cấu hình mcq, true_false, short_answer và essay (rubric_image_url, criteria)
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Bảng lưu bài nộp và kết quả chấm lai của học sinh
CREATE TABLE IF NOT EXISTS submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID REFERENCES assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL,
  mcq_answers JSONB,
  essay_image_urls TEXT[],
  auto_score NUMERIC(4,2) DEFAULT 0,
  ai_essay_score NUMERIC(4,2) DEFAULT 0,
  ai_feedback JSONB, -- Nhận xét từng câu tự luận (bước đúng, lỗi sai)
  teacher_reviewed BOOLEAN DEFAULT false,
  submitted_at TIMESTAMPTZ DEFAULT now()
);

-- Lịch sử đóng tiền từng kỳ. id dạng chữ để khớp lớp mẫu.
CREATE TABLE IF NOT EXISTS payment_records (
  id TEXT PRIMARY KEY,
  tenant_id TEXT,
  class_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  billing_period TEXT NOT NULL,
  sessions_count INT NOT NULL DEFAULT 0,
  amount INT NOT NULL DEFAULT 0,
  status TEXT CHECK (status IN ('unsent', 'sent', 'paid')) NOT NULL DEFAULT 'unsent',
  payment_method TEXT CHECK (payment_method IN ('transfer', 'cash')),
  paid_at TIMESTAMPTZ,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (class_id, student_id, billing_period)
);

-- Chủ tài khoản. Đồng bộ chỉ ghi khi auth.uid() khớp owner_id.
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS owner_id UUID;
ALTER TABLE students ADD COLUMN IF NOT EXISTS owner_id UUID;
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS owner_id UUID;
ALTER TABLE exam_results ADD COLUMN IF NOT EXISTS owner_id UUID;
ALTER TABLE payment_records ADD COLUMN IF NOT EXISTS owner_id UUID;

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenants_owner ON tenants;
CREATE POLICY tenants_owner ON tenants
  FOR ALL TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

DROP POLICY IF EXISTS students_owner ON students;
CREATE POLICY students_owner ON students
  FOR ALL TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

DROP POLICY IF EXISTS attendance_owner ON attendance_records;
CREATE POLICY attendance_owner ON attendance_records
  FOR ALL TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

DROP POLICY IF EXISTS exam_results_owner ON exam_results;
CREATE POLICY exam_results_owner ON exam_results
  FOR ALL TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

DROP POLICY IF EXISTS payments_owner ON payment_records;
CREATE POLICY payments_owner ON payment_records
  FOR ALL TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

DROP POLICY IF EXISTS classes_owner ON classes;
CREATE POLICY classes_owner ON classes
  FOR ALL TO authenticated
  USING (tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid())))
  WITH CHECK (tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid())));

DROP POLICY IF EXISTS enrollments_owner ON class_enrollments;
CREATE POLICY enrollments_owner ON class_enrollments
  FOR ALL TO authenticated
  USING (class_id IN (SELECT id FROM classes WHERE tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid()))))
  WITH CHECK (class_id IN (SELECT id FROM classes WHERE tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid()))));

DROP POLICY IF EXISTS assignments_owner ON assignments;
CREATE POLICY assignments_owner ON assignments
  FOR ALL TO authenticated
  USING (tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid())))
  WITH CHECK (tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid())));

DROP POLICY IF EXISTS submissions_owner ON submissions;
CREATE POLICY submissions_owner ON submissions
  FOR ALL TO authenticated
  USING (assignment_id IN (SELECT id FROM assignments WHERE tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid()))))
  WITH CHECK (assignment_id IN (SELECT id FROM assignments WHERE tenant_id IN (SELECT id FROM tenants WHERE owner_id = (select auth.uid()))));
