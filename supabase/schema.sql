-- Build Your Game — schema الحسابات والمشاريع (Supabase مجاني)
-- شغّله مرة واحدة من Dashboard → SQL Editor → New query → Run
create table if not exists public.byg_projects (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

create index if not exists byg_projects_user_idx on public.byg_projects (user_id, updated_at desc);

alter table public.byg_projects enable row level security;

drop policy if exists "own rows select" on public.byg_projects;
drop policy if exists "own rows insert" on public.byg_projects;
drop policy if exists "own rows update" on public.byg_projects;
drop policy if exists "own rows delete" on public.byg_projects;

create policy "own rows select" on public.byg_projects for select using (auth.uid() = user_id);
create policy "own rows insert" on public.byg_projects for insert with check (auth.uid() = user_id);
create policy "own rows update" on public.byg_projects for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows delete" on public.byg_projects for delete using (auth.uid() = user_id);

-- الصلاحيات: المشروع الجديد مابيديش صلاحية تلقائي للجدول الجديد
grant select, insert, update, delete on public.byg_projects to authenticated;
