-- ============================================================
--  Sell It · Phase 4 · chat read tracking + realtime
--  Run in: Supabase Dashboard -> SQL Editor -> New query -> Run.
--  Safe to re-run.
-- ============================================================

-- 1) Unread tracking
--    Each conversation stores when the buyer/seller last opened it.
--    "Unread" = latest message is from the other person and is newer than
--    my last-read time (or I have never opened the chat).
alter table public.conversations
  add column if not exists buyer_last_read_at timestamptz;

alter table public.conversations
  add column if not exists seller_last_read_at timestamptz;

-- A participant may update only their own conversation row (used to mark read).
-- A trigger below stops identity fields from being changed.
drop policy if exists "participants update their conversations" on public.conversations;
create policy "participants update their conversations"
  on public.conversations for update
  to authenticated
  using (
    buyer_id = (select auth.uid()) or seller_id = (select auth.uid())
  )
  with check (
    buyer_id = (select auth.uid()) or seller_id = (select auth.uid())
  );

-- Defense in depth: even a participant cannot change who/what the chat is about.
create or replace function public.protect_conversation_identity()
returns trigger
language plpgsql
as $$
begin
  if new.id <> old.id
    or new.item_id <> old.item_id
    or new.buyer_id <> old.buyer_id
    or new.seller_id <> old.seller_id
    or new.created_at <> old.created_at
  then
    raise exception 'Conversation identity fields cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_conversation_identity on public.conversations;
create trigger protect_conversation_identity
  before update on public.conversations
  for each row execute function public.protect_conversation_identity();

-- Column-level grant: participants can only update read timestamps.
grant update (buyer_last_read_at, seller_last_read_at)
  on public.conversations to authenticated;

-- 2) Realtime for messages
--    The chat page subscribes to new rows in public.messages.
--    replica identity full gives Realtime complete row data; the publication
--    makes INSERT events available.
alter table public.messages replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- Quick check (optional):
-- select column_name from information_schema.columns
--  where table_schema='public' and table_name='conversations' order by column_name;
-- select * from pg_publication_tables where pubname='supabase_realtime';
