-- Reviza — schéma initial
create extension if not exists "pgcrypto";

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  avatar_url text,
  school_level text,
  daily_goal_activities int not null default 3 check (daily_goal_activities between 1 and 20),
  total_xp int not null default 0 check (total_xp >= 0),
  streak_days int not null default 0 check (streak_days >= 0),
  last_active_date date,
  birth_year int check (birth_year between 1990 and 2250),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, birth_year)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', ''), null)
  on conflict (id) do nothing;
  insert into public.subscriptions (user_id, plan, status, provider) values (new.id, 'free', 'active', 'none');
  insert into public.notification_preferences (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ CONTENUS DE COURS ============
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  color text not null default '#2563EB',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_subjects_user on public.subjects(user_id) where deleted_at is null;

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  order_index int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_chapters_subject on public.chapters(subject_id, order_index) where deleted_at is null;

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  order_index int not null default 0,
  difficulty int not null default 5 check (difficulty between 1 and 10),
  estimated_minutes int not null default 30 check (estimated_minutes between 5 and 600),
  objectives jsonb not null default '[]'::jsonb,
  prerequisites jsonb not null default '[]'::jsonb,
  ai_analysis_status text not null default 'pending' check (ai_analysis_status in ('pending','processing','done','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index idx_lessons_chapter on public.lessons(chapter_id, order_index) where deleted_at is null;

create table public.lesson_documents (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  kind text not null check (kind in ('photo','pdf','other')),
  page_count int not null default 1,
  original_text text,
  created_at timestamptz not null default now()
);
create index idx_documents_lesson on public.lesson_documents(lesson_id);

-- Versionnage des contenus générés par l'IA
create table public.ai_content_versions (
  id uuid primary key default gen_random_uuid(),
  entity_table text not null,
  entity_id uuid not null,
  version int not null,
  payload jsonb not null,
  generator text not null default 'llm',
  created_at timestamptz not null default now()
);
create index idx_ai_versions_entity on public.ai_content_versions(entity_table, entity_id, version desc);

create table public.extracted_knowledge (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  source_document_id uuid references public.lesson_documents(id) on delete set null,
  label text not null,
  content text not null,
  unit_type text not null check (unit_type in ('definition','concept','date','formula','fact','process')),
  weight int not null default 3 check (weight between 1 and 5),
  difficulty int not null default 5 check (difficulty between 1 and 10),
  prerequisites jsonb not null default '[]'::jsonb,
  is_external_complement boolean not null default false,
  confidence numeric(3,2) not null default 0.8 check (confidence between 0 and 1),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_knowledge_lesson on public.extracted_knowledge(lesson_id);

-- ============ CONTRÔLES ============
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  assessment_date timestamptz not null,
  target_grade numeric(4,2) not null default 15 check (target_grade between 0 and 20),
  mastery_target text not null default 'apply' check (mastery_target in ('discover','understand','apply','master')),
  daily_minutes int not null default 45 check (daily_minutes between 10 and 600),
  session_minutes int not null default 25 check (session_minutes between 5 and 180),
  available_days jsonb not null default '[1,2,3,4,5,6,0]'::jsonb,
  rest_days jsonb not null default '[]'::jsonb,
  notes jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('draft','active','done','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_assessments_user on public.assessments(user_id, assessment_date);

create table public.assessment_lessons (
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  primary key (assessment_id, lesson_id)
);

-- ============ PARCOURS ============
create table public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  status text not null default 'active' check (status in ('active','completed','archived')),
  plan jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assessment_id)
);
create index idx_paths_user on public.learning_paths(user_id, status);

create table public.learning_modules (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  phase text not null check (phase in ('understand','learn','practice','consolidate','simulate')),
  title text not null,
  order_index int not null default 0
);
create index idx_modules_path on public.learning_modules(path_id, order_index);

create table public.learning_activities (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.learning_modules(id) on delete cascade,
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  kind text not null,
  title text not null,
  concept_ids jsonb not null default '[]'::jsonb,
  status text not null default 'locked' check (status in ('locked','available','in_progress','completed','mastered')),
  mastery_gate_score int not null default 65 check (mastery_gate_score between 0 and 100),
  best_score numeric(5,2) not null default 0 check (best_score between 0 and 100),
  order_index int not null default 0,
  started_at timestamptz,
  completed_at timestamptz
);
create index idx_activities_path on public.learning_activities(path_id, order_index);

-- ============ EXERCICES ============
create table public.exercise_questions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid references public.learning_activities(id) on delete cascade,
  path_id uuid references public.learning_paths(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  concept_id uuid references public.extracted_knowledge(id) on delete set null,
  type text not null,
  prompt text not null,
  payload jsonb not null default '{}'::jsonb,
  difficulty int not null default 5 check (difficulty between 1 and 10),
  explanation text not null default '',
  created_at timestamptz not null default now()
);
create index idx_questions_activity on public.exercise_questions(activity_id);
create index idx_questions_concept on public.exercise_questions(concept_id);

create table public.user_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.exercise_questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  answer jsonb,
  score numeric(4,3) not null check (score between 0 and 1),
  verdict text not null check (verdict in ('correct','partial','incorrect')),
  aided boolean not null default false,
  response_time_ms int not null default 0,
  feedback jsonb,
  created_at timestamptz not null default now()
);
create index idx_answers_user_time on public.user_answers(user_id, created_at desc);
create index idx_answers_question on public.user_answers(question_id);

-- ============ MAÎTRISE & RÉVISIONS ============
create table public.knowledge_mastery (
  user_id uuid not null references public.profiles(id) on delete cascade,
  concept_id uuid not null references public.extracted_knowledge(id) on delete cascade,
  state jsonb not null,
  error_count int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

create table public.review_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  concept_id uuid not null references public.extracted_knowledge(id) on delete cascade,
  due_at timestamptz not null,
  stability numeric(8,2) not null default 1,
  last_reviewed_at timestamptz,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, concept_id)
);
create index idx_reviews_due on public.review_schedules(user_id, due_at) where done = false;

-- ============ ERREURS ============
create table public.error_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  concept_id uuid references public.extracted_knowledge(id) on delete set null,
  question_id uuid references public.exercise_questions(id) on delete set null,
  type text not null check (type in ('knowledge','memorization','comprehension','reasoning','inattention','methodological')),
  explanation text not null default '',
  resolution text not null default 'unresolved' check (resolution in ('unresolved','in_progress','candidate_resolved','resolved')),
  validations_since_last_attempt int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index idx_errors_user on public.error_records(user_id, resolution);

-- ============ SESSIONS & STATS ============
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  path_id uuid references public.learning_paths(id) on delete set null,
  assessment_id uuid references public.assessments(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_ms bigint not null default 0,
  activities_completed int not null default 0,
  questions_answered int not null default 0,
  correct_count int not null default 0
);
create index idx_sessions_user on public.study_sessions(user_id, started_at desc);

create table public.user_statistics (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  totals jsonb not null default '{}'::jsonb,
  recomputed_at timestamptz not null default now()
);

-- ============ GAMIFICATION ============
create table public.achievements (
  key text primary key,
  label text not null,
  description text not null,
  icon text not null default 'award'
);

create table public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_key text not null references public.achievements(key) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (user_id, achievement_key)
);

-- ============ ABONNEMENTS & NOTIFICATIONS ============
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','plus','premium')),
  status text not null default 'active' check (status in ('active','expired','pending')),
  provider text not null default 'none' check (provider in ('none','revenuecat','manual')),
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  session_reminder boolean not null default true,
  spaced_review boolean not null default true,
  path_resume boolean not null default true,
  assessment_approaching boolean not null default true,
  achievement_unlocked boolean not null default true,
  stage_unlocked boolean not null default false,
  reminder_hour int not null default 19 check (reminder_hour between 0 and 23)
);

-- ============ CACHE IA ============
create table public.ai_cache (
  key text primary key,
  response jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_documents enable row level security;
alter table public.ai_content_versions enable row level security;
alter table public.extracted_knowledge enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_lessons enable row level security;
alter table public.learning_paths enable row level security;
alter table public.learning_modules enable row level security;
alter table public.learning_activities enable row level security;
alter table public.exercise_questions enable row level security;
alter table public.user_answers enable row level security;
alter table public.knowledge_mastery enable row level security;
alter table public.review_schedules enable row level security;
alter table public.error_records enable row level security;
alter table public.study_sessions enable row level security;
alter table public.user_statistics enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.subscriptions enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.ai_cache enable row level security;

create policy "profiles: own row" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "achievements: readable" on public.achievements for select using (true);

do $$
declare t text;
begin
  foreach t in array array[
    'subjects','chapters','lessons','lesson_documents','extracted_knowledge','assessments',
    'learning_paths','learning_modules','learning_activities','exercise_questions','user_answers',
    'knowledge_mastery','review_schedules','error_records','study_sessions','user_statistics',
    'user_achievements','subscriptions','notification_preferences'
  ] loop
    execute format(
      'create policy "%1$s: owner all" on public.%1$s for all using (auth.uid() = user_id) with check (auth.uid() = user_id);',
      t
    );
  end loop;
end $$;

-- assessment_lessons : jointure, accès via assessments
create policy "assessment_lessons: owner" on public.assessment_lessons for all
  using (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));

-- learning_modules / activities : accès via learning_paths
create policy "learning_modules: owner" on public.learning_modules for all
  using (exists (select 1 from public.learning_paths p where p.id = path_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.learning_paths p where p.id = path_id and p.user_id = auth.uid()));
create policy "learning_activities: owner" on public.learning_activities for all
  using (exists (select 1 from public.learning_paths p where p.id = path_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.learning_paths p where p.id = path_id and p.user_id = auth.uid()));

-- ai_content_versions : lecture seule par le propriétaire, écriture service role
create policy "ai_versions: owner read" on public.ai_content_versions for select
  using (exists (
    select 1 from public.lessons l
    join public.chapters c on c.id = l.chapter_id
    join public.subjects s on s.id = c.subject_id
    where l.id = entity_id and s.user_id = auth.uid()
  ));

-- ai_cache : service role uniquement (aucune policy)

-- ============ FONCTIONS ============
create or replace function public.add_xp(amount int)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if amount is null or amount < -100 or amount > 500 then
    raise exception 'invalid xp amount';
  end if;
  update public.profiles
    set total_xp = greatest(0, total_xp + amount), updated_at = now()
    where id = uid;
end $$;

create or replace function public.delete_my_data()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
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
  update public.profiles set total_xp = 0, streak_days = 0 where id = uid;
end $$;

-- ============ SEED ============
insert into public.achievements (key, label, description, icon) values
  ('first_lesson', 'Premier pas', 'Ajouter votre première leçon', 'book-open'),
  ('first_path', 'En route', 'Générer votre premier parcours', 'map'),
  ('streak_3', 'Régulier', '3 jours consécutifs de révision', 'flame'),
  ('streak_7', 'Endurance', '7 jours consécutifs de révision', 'flame'),
  ('first_mock_exam', 'Simulation', 'Terminer un contrôle blanc', 'clipboard-check'),
  ('errors_10', 'Apprenti rigoureux', 'Corriger 10 erreurs', 'wrench'),
  ('mastered_25', 'Quart de finale', '25 notions maîtrisées', 'graduation-cap'),
  ('mastered_100', 'Cent notions', '100 notions maîtrisées', 'trophy')
on conflict (key) do nothing;
