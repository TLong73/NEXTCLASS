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
ADD COLUMN billing_mode TEXT CHECK (billing_mode IN ('postpaid', 'prepaid_monthly', 'session_package')) DEFAULT 'postpaid',
ADD COLUMN package_size INT DEFAULT 8; -- Dùng khi billing_mode = 'session_package' (VD: gói 8 buổi hoặc 10 buổi)

-- 2. Theo dõi quỹ buổi còn lại của từng học sinh (dùng cho chế độ Ví gói buổi)
ALTER TABLE class_enrollments
ADD COLUMN remaining_sessions INT DEFAULT 0;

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
