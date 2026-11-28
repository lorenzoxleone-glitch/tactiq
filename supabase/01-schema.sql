-- TACTIQ: struttura del database. Da eseguire UNA volta nel SQL Editor di Supabase.

create table if not exists public.docs (
  path text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.docs enable row level security;
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.tactiq_can_read(p text)
returns boolean language sql stable as $$
  select p like 'data/users/' || auth.uid()::text || '/%'
      or p like 'listone/%'
      or p like 'calendario/%';
$$;

create or replace function public.tactiq_can_write(p text)
returns boolean language sql stable as $$
  select p like 'data/users/' || auth.uid()::text || '/%'
      or ((p like 'listone/%' or p like 'calendario/%') and public.is_admin());
$$;

drop policy if exists "tactiq lettura" on public.docs;
drop policy if exists "tactiq inserimento" on public.docs;
drop policy if exists "tactiq modifica" on public.docs;
drop policy if exists "tactiq eliminazione" on public.docs;
drop policy if exists "tactiq admin se stesso" on public.admins;

create policy "tactiq lettura" on public.docs for select to authenticated using (public.tactiq_can_read(path));
create policy "tactiq inserimento" on public.docs for insert to authenticated with check (public.tactiq_can_write(path));
create policy "tactiq modifica" on public.docs for update to authenticated using (public.tactiq_can_write(path)) with check (public.tactiq_can_write(path));
create policy "tactiq eliminazione" on public.docs for delete to authenticated using (public.tactiq_can_write(path));
create policy "tactiq admin se stesso" on public.admins for select to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.docs to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.tactiq_can_read(text) to authenticated;
grant execute on function public.tactiq_can_write(text) to authenticated;
