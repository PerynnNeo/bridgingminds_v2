create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'user' check (role in ('user','therapist')),
  therapist_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  last_active_at timestamptz
);

create table if not exists public.translator_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  raw_transcript text not null,
  rephrased_text text not null,
  audio_storage_path text,
  context text default 'general',
  tokens_used integer not null default 0,
  duration_seconds float,
  flagged_words text[] default '{}',
  fluency_score float check (fluency_score between 0 and 1),
  created_at timestamptz not null default now()
);

create table if not exists public.translator_feedback (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.translator_sessions(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null check (label in ('correct','wrong')),
  user_correction text,
  raw_transcript text not null,
  rephrased_text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.word_lists (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  assigned_to uuid references public.profiles(id) on delete cascade,
  name text not null,
  mode text not null check (mode in ('word','sentence')),
  difficulty text not null check (difficulty in ('beginner','intermediate','advanced')),
  items text[] not null,
  phoneme_sequences jsonb,
  svg_frame_sequences jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  word_list_id uuid not null references public.word_lists(id) on delete cascade,
  mode text not null check (mode in ('word','sentence')),
  difficulty text not null check (difficulty in ('beginner','intermediate','advanced')),
  items_attempted integer not null default 0,
  items_passed integer not null default 0,
  avg_confidence_score float check (avg_confidence_score between 0 and 1),
  avg_transcript_match float check (avg_transcript_match between 0 and 1),
  avg_phoneme_similarity float check (avg_phoneme_similarity between 0 and 1),
  duration_seconds integer,
  created_at timestamptz not null default now()
);

create table if not exists public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  target_item text not null,
  transcript text not null,
  transcript_match_score float check (transcript_match_score between 0 and 1),
  phoneme_similarity_score float check (phoneme_similarity_score between 0 and 1),
  confidence_score float check (confidence_score between 0 and 1),
  phoneme_diff jsonb,
  suggestions text[] default '{}',
  passed boolean not null default false,
  attempt_number integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  feature text not null check (feature in ('translator','practice')),
  tokens_used integer not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as '
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>''full_name'', ''''),
    coalesce(new.raw_user_meta_data->>''role'', ''user'')
  )
  on conflict (id) do nothing;
  return new;
end;
';

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.translator_sessions enable row level security;
alter table public.translator_feedback enable row level security;
alter table public.word_lists enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.practice_attempts enable row level security;
alter table public.usage_logs enable row level security;

drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles
  for select using (id = auth.uid() or therapist_id = auth.uid());

drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists user_own_sessions on public.translator_sessions;
create policy user_own_sessions on public.translator_sessions
  for all using (user_id = auth.uid());

drop policy if exists therapist_patient_sessions on public.translator_sessions;
create policy therapist_patient_sessions on public.translator_sessions
  for select using (
    exists (
      select 1 from public.profiles
      where profiles.id = translator_sessions.user_id
        and profiles.therapist_id = auth.uid()
    )
  );

drop policy if exists user_own_feedback on public.translator_feedback;
create policy user_own_feedback on public.translator_feedback
  for all using (user_id = auth.uid());

drop policy if exists word_lists_access on public.word_lists;
create policy word_lists_access on public.word_lists
  for all using (
    created_by = auth.uid()
    or assigned_to = auth.uid()
    or exists (
      select 1 from public.profiles
      where profiles.id = word_lists.assigned_to
        and profiles.therapist_id = auth.uid()
    )
  );

drop policy if exists practice_sessions_access on public.practice_sessions;
create policy practice_sessions_access on public.practice_sessions
  for select using (
    user_id = auth.uid()
    or exists (
      select 1 from public.profiles
      where profiles.id = practice_sessions.user_id
        and profiles.therapist_id = auth.uid()
    )
  );

drop policy if exists practice_attempts_access on public.practice_attempts;
create policy practice_attempts_access on public.practice_attempts
  for select using (
    user_id = auth.uid()
    or exists (
      select 1 from public.profiles
      where profiles.id = practice_attempts.user_id
        and profiles.therapist_id = auth.uid()
    )
  );

drop policy if exists usage_logs_self on public.usage_logs;
create policy usage_logs_self on public.usage_logs
  for select using (user_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('translator-audio', 'translator-audio', false)
on conflict (id) do update set public = false;
