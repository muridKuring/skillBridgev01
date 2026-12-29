DO $$
DECLARE
  v_target_email text := 'nuraidilsetyawan@gmail.com';
  v_target_id    uuid;
  v_is_demo      boolean;
BEGIN
  IF lower(v_target_email) = 'demo@skillbridge.id' THEN
    RAISE EXCEPTION 'Ditolak: gunakan Langkah 1 untuk mereset akun demo.';
  END IF;

  SELECT id INTO v_target_id
  FROM auth.users
  WHERE lower(email) = lower(v_target_email)
  LIMIT 1;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'Akun % tidak ditemukan di auth.users.', v_target_email;
  END IF;

  SELECT is_demo INTO v_is_demo
  FROM public.users
  WHERE id = v_target_id;

  IF COALESCE(v_is_demo, false) = true THEN
    RAISE EXCEPTION 'Ditolak: akun % ditandai sebagai is_demo = true.', v_target_email;
  END IF;

  -- 1. Wajib paling awal karena FK approval_request_id memakai ON DELETE RESTRICT
  DELETE FROM public.external_actions
  WHERE user_id = v_target_id
     OR approval_request_id IN (
       SELECT id FROM public.approval_requests WHERE user_id = v_target_id
     );

  DELETE FROM public.agent_activity_logs WHERE user_id = v_target_id;
  DELETE FROM public.approval_requests WHERE user_id = v_target_id;

  -- 2. Cascade ke public.users, skill_profiles, user_skills, analyses, opportunities,
  --    business_plans (+ checklist & paket), business_assets, dan auth.identities
  DELETE FROM auth.users WHERE id = v_target_id;
END $$;