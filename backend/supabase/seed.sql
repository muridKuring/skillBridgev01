-- ============================================================================
-- SkillBridge — Seed Akun Demo & Data Sintetis 
-- Kredensial Login Demo:
--   Email    : demo@skillbridge.id
--   Password : DemoSkillBridge2026!
-- ============================================================================

DO $$
DECLARE
  v_demo_user_id uuid := '00000000-0000-4000-a000-000000000001';
  v_demo_email   text := 'demo@skillbridge.id';
  v_profile_id   uuid := '00000000-0000-4000-b000-000000000001';
  v_existing_id  uuid;
BEGIN
  -- Cek apakah user demo sudah pernah dibuat sebelumnya
  SELECT id INTO v_existing_id FROM auth.users WHERE email = v_demo_email LIMIT 1;

  IF v_existing_id IS NULL THEN
    INSERT INTO auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      v_demo_user_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      v_demo_email,
      extensions.crypt('DemoSkillBridge2026!', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Steven Aidil (Akun Demo)","role_or_segment":"Pelajar SMK - Rekayasa Perangkat Lunak","is_demo":true}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    INSERT INTO auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      gen_random_uuid(),
      v_demo_user_id,
      jsonb_build_object('sub', v_demo_user_id::text, 'email', v_demo_email),
      'email',
      v_demo_user_id::text,
      now(),
      now(),
      now()
    );
  ELSE
    v_demo_user_id := v_existing_id;
  END IF;

  -- Pastikan flag is_demo = true aktif di public.users
  UPDATE public.users
  SET
    name = 'Steven Aidil (Akun Demo)',
    role_or_segment = 'Pelajar SMK - Rekayasa Perangkat Lunak',
    is_demo = true,
    daily_email_limit = 5
  WHERE id = v_demo_user_id;

  -- Masukkan Skill Profile sintetis (F1)
  INSERT INTO public.skill_profiles (
    id,
    user_id,
    goal_statement,
    weekly_available_hours,
    income_target,
    summary_notes
  ) VALUES (
    v_profile_id,
    v_demo_user_id,
    'Mendapatkan klien UMKM lokal pertama dari jasa pembuatan landing page dan desain UI/UX dalam 30 hari ke depan.',
    12,
    1500000,
    'Siswa SMK jurusan RPL yang terbiasa membuat website responsif dengan Tailwind CSS dan prototipe antarmuka di Figma.'
  )
  ON CONFLICT (user_id) DO UPDATE SET
    goal_statement = EXCLUDED.goal_statement,
    weekly_available_hours = EXCLUDED.weekly_available_hours,
    income_target = EXCLUDED.income_target,
    summary_notes = EXCLUDED.summary_notes
  RETURNING id INTO v_profile_id;

  -- Reset dan isi daftar keterampilan sintetis milik akun demo
  DELETE FROM public.user_skills WHERE skill_profile_id = v_profile_id;

  INSERT INTO public.user_skills (
    skill_profile_id,
    skill_name,
    category,
    proficiency_level,
    interest_level,
    sample_projects
  ) VALUES
  (
    v_profile_id,
    'Frontend Web Development (HTML, Tailwind CSS, JavaScript)',
    'Programming / Web Development',
    'intermediate',
    'high',
    '[
      {"title": "Website Katalog Kedai Kopi Lokal", "description": "Landing page responsif dengan tombol pemesanan langsung ke WhatsApp."},
      {"title": "Portal Kegiatan OSIS Sekolah", "description": "Halaman informasi acara dan pendaftaran lomba antar kelas."}
    ]'::jsonb
  ),
  (
    v_profile_id,
    'UI/UX Prototyping (Figma)',
    'UI/UX Design',
    'intermediate',
    'high',
    '[
      {"title": "Redesign Aplikasi Kasir UMKM", "description": "Perbaikan alur pencatatan pesanan harian agar lebih mudah dipakai pemula."}
    ]'::jsonb
  ),
  (
    v_profile_id,
    'Dasar Optimasi Konten & Copywriting Promosi',
    'Digital Marketing',
    'beginner',
    'medium',
    '[
      {"title": "Poster & Caption Promosi Bazar Sekolah", "description": "Membuat materi promosi digital untuk produk makanan ringan siswa."}
    ]'::jsonb
  );
END $$;