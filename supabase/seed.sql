-- Seed da feature de login.
-- Pré-requisito: existir ao menos 1 salão em public.salons.

create extension if not exists pgcrypto;

do $$
declare
  v_salon_id uuid;
  v_admin_id uuid := '10000000-0000-0000-0000-000000000001';
  v_professional_id uuid := '10000000-0000-0000-0000-000000000002';
  v_inactive_id uuid := '10000000-0000-0000-0000-000000000003';
begin
  select id into v_salon_id
  from public.salons
  order by created_at nulls last, id
  limit 1;

  if v_salon_id is null then
    raise exception
      'Nenhum salão encontrado em public.salons. Crie ao menos um salão antes de rodar o seed.';
  end if;

  insert into auth.users (
    instance_id,
    id,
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
  )
  values
    (
      '00000000-0000-0000-0000-000000000000',
      v_admin_id,
      'authenticated',
      'authenticated',
      'admin@test-salon.com',
      crypt('senha123', gen_salt('bf')),
      timezone('utc', now()),
      '{"provider":"email","providers":["email"]}',
      '{"name":"Admin Test"}',
      timezone('utc', now()),
      timezone('utc', now()),
      '',
      '',
      '',
      ''
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      v_professional_id,
      'authenticated',
      'authenticated',
      'pro@test-salon.com',
      crypt('senha123', gen_salt('bf')),
      timezone('utc', now()),
      '{"provider":"email","providers":["email"]}',
      '{"name":"Professional Test"}',
      timezone('utc', now()),
      timezone('utc', now()),
      '',
      '',
      '',
      ''
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      v_inactive_id,
      'authenticated',
      'authenticated',
      'inactive@test-salon.com',
      crypt('senha123', gen_salt('bf')),
      timezone('utc', now()),
      '{"provider":"email","providers":["email"]}',
      '{"name":"Inactive Test"}',
      timezone('utc', now()),
      timezone('utc', now()),
      '',
      '',
      '',
      ''
    )
  on conflict (id) do update set
    email = excluded.email,
    encrypted_password = excluded.encrypted_password,
    raw_user_meta_data = excluded.raw_user_meta_data,
    updated_at = timezone('utc', now());

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  )
  values
    (
      gen_random_uuid(),
      v_admin_id,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@test-salon.com'),
      'email',
      v_admin_id::text,
      timezone('utc', now()),
      timezone('utc', now()),
      timezone('utc', now())
    ),
    (
      gen_random_uuid(),
      v_professional_id,
      jsonb_build_object('sub', v_professional_id::text, 'email', 'pro@test-salon.com'),
      'email',
      v_professional_id::text,
      timezone('utc', now()),
      timezone('utc', now()),
      timezone('utc', now())
    ),
    (
      gen_random_uuid(),
      v_inactive_id,
      jsonb_build_object('sub', v_inactive_id::text, 'email', 'inactive@test-salon.com'),
      'email',
      v_inactive_id::text,
      timezone('utc', now()),
      timezone('utc', now()),
      timezone('utc', now())
    )
  on conflict (provider, provider_id) do update set
    identity_data = excluded.identity_data,
    updated_at = timezone('utc', now());

  insert into public.profiles (user_id, salon_id, name, role, is_active)
  values
    (v_admin_id, v_salon_id, 'Administrador', 'admin', true),
    (v_professional_id, v_salon_id, 'Profissional', 'professional', true),
    (v_inactive_id, v_salon_id, 'Conta Inativa', 'admin', false)
  on conflict (user_id) do update set
    salon_id = excluded.salon_id,
    name = excluded.name,
    role = excluded.role,
    is_active = excluded.is_active,
    updated_at = timezone('utc', now());
end
$$;
