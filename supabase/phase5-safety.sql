-- ============================================================
--  Sell It · Phase 5 · reports + abuse limits
--  Run in: Supabase Dashboard -> SQL Editor -> New query -> Run.
--  Safe to re-run.
-- ============================================================

-- 1) REPORTS (one report per user per item)
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.items (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null,
  created_at  timestamptz not null default now(),

  constraint reports_reason_valid
    check (reason in ('spam', 'fake', 'prohibited', 'other')),
  constraint reports_one_per_user_item unique (item_id, reporter_id)
);

create index if not exists reports_item_idx      on public.reports (item_id);
create index if not exists reports_reporter_idx  on public.reports (reporter_id);

alter table public.reports enable row level security;

-- A logged-in user can report an item, but not their own listing.
-- The unique constraint blocks duplicate reports by the same user.
drop policy if exists "users report items" on public.reports;
create policy "users report items"
  on public.reports for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (
      select 1
      from public.items i
      where i.id = item_id
        and i.seller_id <> (select auth.uid())
    )
  );

-- No select/update/delete policies: reports are reviewed in the Supabase
-- dashboard (dashboard/service role bypasses RLS). Normal users do not need
-- to read or change reports.

grant insert on public.reports to authenticated;


-- 2) ABUSE LIMIT: max 10 new items per user per rolling 24 hours
--    Server action also checks this so the user gets a friendly message.
--
--    Indexes first: both triggers count rows by user + time, so these keep
--    the check fast even when the tables grow.
create index if not exists items_seller_created_idx
  on public.items (seller_id, created_at desc);

create or replace function public.enforce_item_post_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_count integer;
begin
  select count(*)
    into recent_count
    from public.items
   where seller_id = new.seller_id
     and created_at >= now() - interval '24 hours';

  if recent_count >= 10 then
    raise exception using
      errcode = 'P0001',
      message = 'ITEM_POST_LIMIT';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_item_post_limit on public.items;
create trigger enforce_item_post_limit
  before insert on public.items
  for each row execute function public.enforce_item_post_limit();


-- 3) ABUSE LIMIT: max 30 messages per user per rolling minute
--    Server action also checks this so the user gets a friendly message.
create index if not exists messages_sender_created_idx
  on public.messages (sender_id, created_at desc);

create or replace function public.enforce_message_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_count integer;
begin
  select count(*)
    into recent_count
    from public.messages
   where sender_id = new.sender_id
     and created_at >= now() - interval '1 minute';

  if recent_count >= 30 then
    raise exception using
      errcode = 'P0001',
      message = 'MESSAGE_RATE_LIMIT';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_message_rate_limit on public.messages;
create trigger enforce_message_rate_limit
  before insert on public.messages
  for each row execute function public.enforce_message_rate_limit();


-- Quick check (optional):
-- select tablename, rowsecurity from pg_tables where schemaname='public' and tablename='reports';
-- select policyname, cmd from pg_policies where schemaname='public' and tablename='reports';
-- select tgname from pg_trigger where tgname in ('enforce_item_post_limit','enforce_message_rate_limit');