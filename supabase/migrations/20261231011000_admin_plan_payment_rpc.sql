-- P1-16 / P1-17: unique receipt_code + RPC một transaction
-- đổi gói/hạn + insert phiếu (retry mã trùng) + insert audit.
-- Chưa chạy từ app. Sao lưu rồi dán vào Supabase SQL Editor.
-- API hiện tại CHƯA gọi hàm này. Đợt sau mới nối, sau khi anh chạy SQL.
-- Không UPDATE hạn 4 tenant hiện tại.
--
-- Chạy TRƯỚC các câu dưới đây. Chỉ đọc:
--
--   select receipt_code, count(*) as n
--   from public.admin_payment_records
--   group by receipt_code
--   having count(*) > 1;
--
--   select count(*) as missing_code
--   from public.admin_payment_records
--   where receipt_code is null or btrim(receipt_code) = '';
--
-- Nếu câu đầu trả dòng, dừng. Không tạo unique khi còn mã trùng.
-- Phiên QA 31/12/2026: 17 phiếu, 17 mã khác nhau, 0 mã trống. [ĐÃ CHẠY] GET.

do $$
begin
  if exists (
    select 1
    from public.admin_payment_records
    group by receipt_code
    having count(*) > 1
  ) then
    raise exception 'admin_payment_records còn receipt_code trùng. Không tạo unique.';
  end if;

  if exists (
    select 1
    from public.admin_payment_records
    where receipt_code is null or btrim(receipt_code) = ''
  ) then
    raise exception 'admin_payment_records còn receipt_code trống. Không tạo unique.';
  end if;
end $$;

create unique index if not exists admin_payment_records_receipt_code_key
  on public.admin_payment_records (receipt_code);

create or replace function public.admin_make_receipt_code(p_at timestamptz default now())
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  ymd text;
  suffix text := '';
  i int;
begin
  ymd := to_char(timezone('Asia/Ho_Chi_Minh', p_at), 'YYYYMMDD');
  for i in 1..4 loop
    suffix := suffix || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return 'NC-' || ymd || '-' || suffix;
end;
$$;

create or replace function public.admin_commit_plan_payment(
  p_tenant_id uuid,
  p_actor_email text,
  p_action text,
  p_summary text,
  p_tenant_patch jsonb,
  p_payment jsonb,
  p_before_state jsonb,
  p_after_state jsonb,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patch jsonb := coalesce(p_tenant_patch, '{}'::jsonb);
  v_payment jsonb := p_payment;
  v_code text;
  v_attempt int;
  v_pay public.admin_payment_records%rowtype;
  v_audit_id uuid;
  v_after jsonb;
  allowed constant text[] := array[
    'plan_tier',
    'trial_ends_at',
    'subscription_ends_at',
    'is_suspended',
    'suspended_reason',
    'admin_note'
  ];
  k text;
begin
  if p_tenant_id is null then
    raise exception 'Thiếu tenant_id.';
  end if;
  if p_action is null or btrim(p_action) = '' then
    raise exception 'Thiếu thao tác.';
  end if;
  if p_actor_email is null or btrim(p_actor_email) = '' then
    raise exception 'Thiếu email người thao tác.';
  end if;

  for k in select jsonb_object_keys(v_patch)
  loop
    if not (k = any (allowed)) then
      raise exception 'Cột tenant không được RPC sửa: %', k;
    end if;
  end loop;

  perform 1 from public.tenants where id = p_tenant_id for update;
  if not found then
    raise exception 'Không tìm thấy giáo viên.';
  end if;

  if v_patch <> '{}'::jsonb then
    update public.tenants set
      plan_tier = case when v_patch ? 'plan_tier' then v_patch->>'plan_tier' else plan_tier end,
      trial_ends_at = case
        when v_patch ? 'trial_ends_at' then (v_patch->>'trial_ends_at')::timestamptz
        else trial_ends_at
      end,
      subscription_ends_at = case
        when v_patch ? 'subscription_ends_at' then (v_patch->>'subscription_ends_at')::timestamptz
        else subscription_ends_at
      end,
      is_suspended = case
        when v_patch ? 'is_suspended' then (v_patch->>'is_suspended')::boolean
        else is_suspended
      end,
      suspended_reason = case
        when v_patch ? 'suspended_reason' then nullif(v_patch->>'suspended_reason', '')
        else suspended_reason
      end,
      admin_note = case
        when v_patch ? 'admin_note' then nullif(v_patch->>'admin_note', '')
        else admin_note
      end
    where id = p_tenant_id;
  end if;

  if v_payment is not null and v_payment <> 'null'::jsonb then
    v_code := nullif(btrim(coalesce(v_payment->>'receipt_code', '')), '');
    if v_code is null then
      v_code := public.admin_make_receipt_code(coalesce((v_payment->>'paid_at')::timestamptz, now()));
    end if;

    v_attempt := 0;
    loop
      v_attempt := v_attempt + 1;
      begin
        insert into public.admin_payment_records (
          receipt_code,
          tenant_id,
          action,
          plan_tier,
          billing_cycle,
          amount_vnd,
          payment_method,
          transfer_ref,
          status,
          paid_at,
          period_start,
          period_end,
          months,
          note,
          customer_snapshot,
          issuer_snapshot,
          created_by_email
        ) values (
          v_code,
          p_tenant_id,
          coalesce(v_payment->>'action', p_action),
          coalesce(v_payment->>'plan_tier', 'trial'),
          coalesce(v_payment->>'billing_cycle', 'first_year'),
          coalesce((v_payment->>'amount_vnd')::integer, 0),
          coalesce(v_payment->>'payment_method', 'bank_transfer'),
          nullif(v_payment->>'transfer_ref', ''),
          coalesce(v_payment->>'status', 'confirmed'),
          coalesce((v_payment->>'paid_at')::timestamptz, now()),
          nullif(v_payment->>'period_start', '')::timestamptz,
          nullif(v_payment->>'period_end', '')::timestamptz,
          case
            when v_payment ? 'months' and v_payment->>'months' is not null
              then (v_payment->>'months')::integer
            else null
          end,
          nullif(v_payment->>'note', ''),
          coalesce(v_payment->'customer_snapshot', '{}'::jsonb),
          coalesce(v_payment->'issuer_snapshot', '{}'::jsonb),
          coalesce(v_payment->>'created_by_email', p_actor_email)
        )
        returning * into v_pay;
        exit;
      exception
        when unique_violation then
          if v_attempt >= 8 then
            raise exception 'Không tạo được mã phiếu không trùng.';
          end if;
          v_code := public.admin_make_receipt_code(now());
      end;
    end loop;
  end if;

  v_after := coalesce(p_after_state, '{}'::jsonb);
  if v_pay.id is not null then
    v_after := v_after || jsonb_build_object('payment_id', v_pay.id, 'receipt_code', v_pay.receipt_code);
  end if;

  insert into public.admin_audit_logs (
    tenant_id,
    actor_email,
    action,
    summary,
    before_state,
    after_state,
    note
  ) values (
    p_tenant_id,
    p_actor_email,
    p_action,
    coalesce(p_summary, p_action),
    coalesce(p_before_state, '{}'::jsonb),
    v_after,
    nullif(p_note, '')
  )
  returning id into v_audit_id;

  return jsonb_build_object(
    'ok', true,
    'tenant_id', p_tenant_id,
    'audit_id', v_audit_id,
    'payment', case when v_pay.id is null then null else to_jsonb(v_pay) end
  );
end;
$$;

revoke all on function public.admin_make_receipt_code(timestamptz) from public, anon, authenticated;
revoke all on function public.admin_commit_plan_payment(uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.admin_make_receipt_code(timestamptz) to service_role;
grant execute on function public.admin_commit_plan_payment(uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, text) to service_role;

comment on function public.admin_commit_plan_payment(uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, text) is
  'Admin: một transaction cập nhật tenants, insert phiếu nếu có, insert audit. Chỉ service_role. API chưa gọi cho đến đợt sau.';
