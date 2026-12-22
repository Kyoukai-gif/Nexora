alter table public.profiles add column if not exists onboarding_answers jsonb not null default '{}'::jsonb;
alter table public.subjects add column if not exists difficulty int not null default 5;
alter table public.subjects add column if not exists relationship text not null default 'neutral';
alter table public.subjects add column if not exists comment text;
alter table public.assessments add column if not exists difficulty int not null default 5;
alter table public.assessments drop constraint if exists assessments_difficulty_check;
alter table public.assessments add constraint assessments_difficulty_check check (difficulty between 1 and 10);

alter table public.subjects drop constraint if exists subjects_difficulty_check;
alter table public.subjects add constraint subjects_difficulty_check check (difficulty between 0 and 10);
alter table public.subjects drop constraint if exists subjects_relationship_check;
alter table public.subjects add constraint subjects_relationship_check check (relationship in ('loved','neutral','difficult'));

alter table public.learning_modules drop constraint if exists learning_modules_phase_check;
alter table public.learning_modules add constraint learning_modules_phase_check check (phase in ('understand','learn','practice','deepen','bilan','mock_exam','consolidate','simulate'));

alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
update public.subscriptions set plan = 'pro' where plan = 'plus';
alter table public.subscriptions add constraint subscriptions_plan_check check (plan in ('free','pro','premium'));

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  entity_type text,
  entity_id uuid
);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc);

create table if not exists public.novas (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.novas_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null check (amount <> 0),
  reason text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_novas_transactions_user on public.novas_transactions(user_id, created_at desc);
create unique index if not exists idx_novas_transactions_unique_reason on public.novas_transactions(user_id, reason);

alter table public.notifications enable row level security;
alter table public.novas enable row level security;
alter table public.novas_transactions enable row level security;

create policy "notifications: owner read" on public.notifications for select
using (auth.uid() = user_id);
create policy "notifications: owner update" on public.notifications for update
using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "novas: owner read" on public.novas for select using (auth.uid() = user_id);
create policy "novas_transactions: owner read" on public.novas_transactions for select using (auth.uid() = user_id);

create or replace function public.award_activity_novas(activity_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
declare affected int;
declare owns_activity boolean;
begin
  if uid is null then
    raise exception 'unauthorized';
  end if;
  select exists (
    select 1 from public.learning_activities a
    join public.learning_paths p on p.id = a.path_id
    where a.id = activity_id and p.user_id = uid
  ) into owns_activity;
  if not owns_activity then
    raise exception 'activity not found';
  end if;
  insert into public.novas_transactions (user_id, amount, reason)
  values (uid, 10, 'activity_completed:' || activity_id)
  on conflict (user_id, reason) do nothing;
  get diagnostics affected = row_count;
  if affected = 0 then
    return false;
  end if;
  insert into public.novas (user_id, balance, updated_at) values (uid, 10, now())
  on conflict (user_id) do update set balance = public.novas.balance + 10, updated_at = now();
  return true;
end $$;

create or replace function public.add_xp(amount int)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if amount is null or amount < -100 or amount > 500 then
    raise exception 'invalid xp amount';
  end if;
  update public.profiles
    set total_xp = greatest(0, total_xp + amount),
        streak_days = case
          when last_active_date is null then 1
          when last_active_date = current_date then streak_days
          when last_active_date = current_date - 1 then streak_days + 1
          else 1
        end,
        last_active_date = current_date,
        updated_at = now()
    where id = uid;
end $$;

create or replace function public.sync_achievements()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'unauthorized';
  end if;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'first_lesson' where exists (select 1 from public.lessons where user_id = uid and deleted_at is null)
  on conflict (user_id, achievement_key) do nothing;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'first_path' where exists (select 1 from public.learning_paths where user_id = uid)
  on conflict (user_id, achievement_key) do nothing;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'streak_3' from public.profiles where id = uid and streak_days >= 3
  on conflict (user_id, achievement_key) do nothing;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'streak_7' from public.profiles where id = uid and streak_days >= 7
  on conflict (user_id, achievement_key) do nothing;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'first_mock_exam' where exists (
    select 1 from public.learning_activities a join public.learning_paths p on p.id = a.path_id
    where p.user_id = uid and a.kind = 'mock_exam' and a.status in ('completed', 'mastered')
  )
  on conflict (user_id, achievement_key) do nothing;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'errors_10' where (select count(*) from public.error_records where user_id = uid and resolution = 'resolved') >= 10
  on conflict (user_id, achievement_key) do nothing;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'mastered_25' where (select count(*) from public.knowledge_mastery where user_id = uid and state->>'level' = 'mastered') >= 25
  on conflict (user_id, achievement_key) do nothing;
  insert into public.user_achievements (user_id, achievement_key)
  select uid, 'mastered_100' where (select count(*) from public.knowledge_mastery where user_id = uid and state->>'level' = 'mastered') >= 100
  on conflict (user_id, achievement_key) do nothing;
end $$;

create or replace function public.delete_my_data()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  delete from public.notifications where user_id = uid;
  delete from public.novas_transactions where user_id = uid;
  delete from public.novas where user_id = uid;
  delete from public.user_answers where user_id = uid;
  delete from public.exercise_questions where user_id = uid;
  delete from public.study_sessions where user_id = uid;
  delete from public.review_schedules where user_id = uid;
  delete from public.knowledge_mastery where user_id = uid;
  delete from public.error_records where user_id = uid;
  delete from public.learning_activities where path_id in (select id from public.learning_paths where user_id = uid);
  delete from public.learning_modules where path_id in (select id from public.learning_paths where user_id = uid);
  delete from public.learning_paths where user_id = uid;
  delete from public.assessment_lessons where assessment_id in (select id from public.assessments where user_id = uid);
  delete from public.assessments where user_id = uid;
  delete from public.extracted_knowledge where user_id = uid;
  delete from public.lesson_documents where user_id = uid;
  delete from public.lessons where user_id = uid;
  delete from public.chapters where user_id = uid;
  delete from public.subjects where user_id = uid;
  delete from public.user_achievements where user_id = uid;
  update public.profiles set total_xp = 0, streak_days = 0, onboarding_answers = '{}'::jsonb where id = uid;
end $$;
