DO $$
DECLARE
  v_demo_id uuid;
BEGIN
  SELECT id INTO v_demo_id
  FROM auth.users
  WHERE lower(email) = 'demo@skillbridge.id'
  LIMIT 1;

  IF v_demo_id IS NULL THEN
    RAISE EXCEPTION 'Akun demo (demo@skillbridge.id) tidak ditemukan di auth.users.';
  END IF;

  -- 1. Wajib paling awal karena FK approval_request_id memakai ON DELETE RESTRICT
  DELETE FROM public.external_actions
  WHERE user_id = v_demo_id
     OR approval_request_id IN (
       SELECT id FROM public.approval_requests WHERE user_id = v_demo_id
     );

  -- 2. Hapus log dan seluruh hasil alur AI
  DELETE FROM public.agent_activity_logs WHERE user_id = v_demo_id;
  DELETE FROM public.approval_requests WHERE user_id = v_demo_id;
  DELETE FROM public.business_assets WHERE user_id = v_demo_id;
  -- Menghapus business_plans otomatis menghapus plan_checklist_items & service_packages (CASCADE)
  DELETE FROM public.business_plans WHERE user_id = v_demo_id;
  DELETE FROM public.opportunities WHERE user_id = v_demo_id;
  DELETE FROM public.skill_analyses WHERE user_id = v_demo_id;
END $$;