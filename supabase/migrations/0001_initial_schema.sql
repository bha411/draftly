-- Draftly Initial Schema & Strict Row Level Security (RLS)
-- Migration: 0001_initial_schema.sql

-- Enable pgcrypto / uuid generation if not already enabled
create extension if not exists pgcrypto;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists profiles_lower_email_idx
  on public.profiles (lower(email));

alter table public.profiles enable row level security;

-- Trigger to automatically create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do update
    set email = lower(excluded.email),
        full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. DOCUMENTS
-- ============================================================================
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Untitled document',
  content jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_title_not_empty check (char_length(trim(title)) > 0),
  constraint documents_title_max_length check (char_length(title) <= 200)
);

create index if not exists documents_owner_id_idx
  on public.documents (owner_id);

create index if not exists documents_updated_at_idx
  on public.documents (updated_at desc);

alter table public.documents enable row level security;

-- Automatically update updated_at on modification
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_documents_updated_at on public.documents;
create trigger set_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- Prevent privilege escalation via owner_id reassignment
create or replace function public.prevent_document_owner_change()
returns trigger
language plpgsql
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Document owner_id cannot be reassigned';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_immutable_document_owner on public.documents;
create trigger enforce_immutable_document_owner
  before update on public.documents
  for each row execute function public.prevent_document_owner_change();

-- ============================================================================
-- 3. DOCUMENT SHARES
-- ============================================================================
create table if not exists public.document_shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  shared_with_user_id uuid not null references public.profiles(id) on delete cascade,
  permission text not null check (permission in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  constraint document_shares_unique_doc_user unique (document_id, shared_with_user_id)
);

create index if not exists document_shares_document_id_idx
  on public.document_shares (document_id);

create index if not exists document_shares_user_id_idx
  on public.document_shares (shared_with_user_id);

alter table public.document_shares enable row level security;

-- Reject sharing a document with its own owner at the database level
create or replace function public.prevent_owner_self_share()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  doc_owner uuid;
begin
  select owner_id into doc_owner
  from public.documents
  where id = new.document_id;

  if doc_owner is null then
    raise exception 'Document does not exist';
  end if;

  if new.shared_with_user_id = doc_owner then
    raise exception 'Cannot share a document with its owner';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_no_owner_share on public.document_shares;
create trigger enforce_no_owner_share
  before insert or update on public.document_shares
  for each row execute function public.prevent_owner_self_share();

-- ============================================================================
-- 4. SECURITY DEFINER RLS HELPER FUNCTIONS (prevent circular RLS recursion)
-- ============================================================================
create or replace function public.is_document_owner(doc_id uuid, check_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.documents
    where id = doc_id
      and owner_id = check_user_id
  );
$$;

create or replace function public.has_document_share(
  doc_id uuid,
  check_user_id uuid,
  allowed_permissions text[]
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.document_shares
    where document_id = doc_id
      and shared_with_user_id = check_user_id
      and permission = any(allowed_permissions)
  );
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- PROFILES POLICIES
-- Only authenticated users can look up allowed profile fields (id, email, full_name).
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() is not null);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- DOCUMENTS POLICIES
drop policy if exists "documents_select_owner_or_shared" on public.documents;
create policy "documents_select_owner_or_shared"
  on public.documents
  for select
  to authenticated
  using (
    owner_id = auth.uid()
    or public.has_document_share(id, auth.uid(), array['viewer', 'editor'])
  );

drop policy if exists "documents_insert_owner_only" on public.documents;
create policy "documents_insert_owner_only"
  on public.documents
  for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "documents_update_owner_or_editor" on public.documents;
create policy "documents_update_owner_or_editor"
  on public.documents
  for update
  to authenticated
  using (
    owner_id = auth.uid()
    or public.has_document_share(id, auth.uid(), array['editor'])
  )
  with check (
    owner_id = auth.uid()
    or public.has_document_share(id, auth.uid(), array['editor'])
  );

drop policy if exists "documents_delete_owner_only" on public.documents;
create policy "documents_delete_owner_only"
  on public.documents
  for delete
  to authenticated
  using (owner_id = auth.uid());

-- DOCUMENT SHARES POLICIES
drop policy if exists "document_shares_select_owner_or_recipient" on public.document_shares;
create policy "document_shares_select_owner_or_recipient"
  on public.document_shares
  for select
  to authenticated
  using (
    shared_with_user_id = auth.uid()
    or public.is_document_owner(document_id, auth.uid())
  );

drop policy if exists "document_shares_insert_owner_only" on public.document_shares;
create policy "document_shares_insert_owner_only"
  on public.document_shares
  for insert
  to authenticated
  with check (
    public.is_document_owner(document_id, auth.uid())
    and shared_with_user_id <> auth.uid()
    and permission in ('viewer', 'editor')
  );

drop policy if exists "document_shares_update_owner_only" on public.document_shares;
create policy "document_shares_update_owner_only"
  on public.document_shares
  for update
  to authenticated
  using (public.is_document_owner(document_id, auth.uid()))
  with check (
    public.is_document_owner(document_id, auth.uid())
    and shared_with_user_id <> auth.uid()
    and permission in ('viewer', 'editor')
  );

drop policy if exists "document_shares_delete_owner_only" on public.document_shares;
create policy "document_shares_delete_owner_only"
  on public.document_shares
  for delete
  to authenticated
  using (public.is_document_owner(document_id, auth.uid()));
