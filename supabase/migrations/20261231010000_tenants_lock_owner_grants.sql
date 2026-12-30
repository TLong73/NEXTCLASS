-- P2-07: khóa quyền giáo viên trên public.tenants.
-- Chưa chạy từ app. Sao lưu rồi dán vào Supabase SQL Editor.
-- Không UPDATE dữ liệu tenant. Không đụng 4 hạn hiện tại.
--
-- App giáo viên hiện còn:
--   INSERT tenant lúc đăng ký (ensureTenant, client phiên)
--   UPDATE hồ sơ + VietQR (AccountPanel, classStore, ensureTenant)
--   SELECT, kể cả /api/account dùng select("*")
-- Vì còn select("*"), file này CHƯA thu hồi SELECT cột admin_note.
-- Thu hồi SELECT admin_note sau khi /api/account đọc cột tường minh.
--
-- service_role giữ nguyên quyền bảng. Admin API không đổi.

-- Tách policy ALL thành SELECT / INSERT / UPDATE. Không tạo policy DELETE.

drop policy if exists "Owner can manage own tenant" on public.tenants;
drop policy if exists tenants_owner_select on public.tenants;
drop policy if exists tenants_owner_insert on public.tenants;
drop policy if exists tenants_owner_update on public.tenants;

create policy tenants_owner_select on public.tenants
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy tenants_owner_insert on public.tenants
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and plan_tier = 'trial'
    and subscription_ends_at is null
    and coalesce(is_suspended, false) = false
    and (admin_note is null or btrim(admin_note) = '')
    and coalesce(is_active, true) = true
    and trial_ends_at <= (now() + interval '31 days')
  );

create policy tenants_owner_update on public.tenants
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- Thu hồi quyền cấp bảng với anon / authenticated.
-- SELECT cấp bảng giữ lại để /api/account select("*") không gãy.

revoke all on table public.tenants from anon;
revoke insert, update, delete on table public.tenants from authenticated;
revoke insert, update, delete on table public.tenants from anon;

grant select on table public.tenants to authenticated;

-- Đăng ký: ensureTenant insert các cột hồ sơ + trial.
grant insert (
  owner_id,
  name,
  email,
  subject,
  phone,
  plan_tier,
  trial_ends_at,
  is_active,
  invoice_title,
  transfer_template
) on table public.tenants to authenticated;

-- Hồ sơ và VietQR mà app giáo viên đang sửa.
grant update (
  name,
  email,
  subject,
  phone,
  bank_bin,
  bank_account,
  custom_qr_url
) on table public.tenants to authenticated;

grant select, insert, update, delete on table public.tenants to service_role;
