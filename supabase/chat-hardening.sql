-- ============================================================
--  Sell It · chat changes
--   A) create the conversation only with the buyer's first message
--   B) soft delete for your own messages
--
--  Run this AFTER schema.sql, phase4-chat.sql and phase5-safety.sql.
--  Run in: Supabase Dashboard -> SQL Editor -> New query -> Run.
--  Re-runnable, EXCEPT section 1 (it deletes rows on purpose).
--  Deploy the app code together with this file: the old app created
--  conversations directly, which is blocked once these policies are active.
-- ============================================================


-- ------------------------------------------------------------
--  1) CLEAN UP CONVERSATIONS FROM THE OLD FLOW   (destructive)
--     Removes:
--       a) conversations with no messages at all
--       b) conversations whose FIRST message was sent by the seller
--     Their messages are removed by ON DELETE CASCADE.
--
--     Preview first (run these SELECTs on their own if you want to look):
--
--     select c.id, c.item_id, c.buyer_id, c.seller_id
--       from public.conversations c
--      where not exists (
--        select 1 from public.messages m where m.conversation_id = c.id
--      );
--
--     with first_message as (
--       select distinct on (conversation_id) conversation_id, sender_id
--         from public.messages
--        order by conversation_id, created_at asc, id asc
--     )
--     select c.id, c.item_id, c.buyer_id, c.seller_id
--       from public.conversations c
--       join first_message f on f.conversation_id = c.id
--      where f.sender_id = c.seller_id;
-- ------------------------------------------------------------

begin;

-- a) no messages at all
delete from public.conversations c
 where not exists (
   select 1 from public.messages m where m.conversation_id = c.id
 );

-- b) the first message came from the seller
with first_message as (
  select distinct on (conversation_id)
         conversation_id,
         sender_id
    from public.messages
   order by conversation_id, created_at asc, id asc
)
delete from public.conversations c
 using first_message f
 where f.conversation_id = c.id
   and f.sender_id = c.seller_id;

commit;


-- ------------------------------------------------------------
--  2) SOFT DELETE: messages.deleted_at
-- ------------------------------------------------------------

alter table public.messages
  add column if not exists deleted_at timestamptz;

-- A user may update only their own message, and only inside a conversation
-- they belong to. (Used only to set deleted_at.)
drop policy if exists "senders delete their own messages" on public.messages;
create policy "senders delete their own messages"
  on public.messages for update
  to authenticated
  using (
    sender_id = (select auth.uid())
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (
          c.buyer_id = (select auth.uid())
          or c.seller_id = (select auth.uid())
        )
    )
  )
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (
          c.buyer_id = (select auth.uid())
          or c.seller_id = (select auth.uid())
        )
    )
  );

-- Even a direct API call can only write deleted_at (no other column grant).
grant update (deleted_at) on public.messages to authenticated;

-- Belt and braces: the message text and its identity never change, and a
-- deleted message cannot be restored or re-deleted with a new timestamp.
create or replace function public.protect_message_update()
returns trigger
language plpgsql
as $$
begin
  if new.id is distinct from old.id
     or new.conversation_id is distinct from old.conversation_id
     or new.sender_id is distinct from old.sender_id
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at then
    raise exception using
      errcode = 'P0001',
      message = 'MESSAGE_FIELDS_IMMUTABLE';
  end if;

  if old.deleted_at is not null
     and new.deleted_at is distinct from old.deleted_at then
    raise exception using
      errcode = 'P0001',
      message = 'MESSAGE_ALREADY_DELETED';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_message_update on public.messages;
create trigger protect_message_update
  before update on public.messages
  for each row execute function public.protect_message_update();


-- ------------------------------------------------------------
--  3) ONLY THE BUYER CAN CREATE A CONVERSATION
-- ------------------------------------------------------------

drop policy if exists "buyers start conversations" on public.conversations;
create policy "buyers start conversations"
  on public.conversations for insert
  to authenticated
  with check (
    buyer_id = (select auth.uid())
    and buyer_id <> seller_id
    and exists (
      select 1
      from public.items i
      where i.id = item_id
        and i.seller_id = seller_id
        and i.status = 'available'
    )
  );


-- ------------------------------------------------------------
--  4) SELLERS CAN REPLY ONLY AFTER THE BUYER HAS SENT A MESSAGE
--     (a soft-deleted buyer message still counts)
-- ------------------------------------------------------------

create or replace function public.conversation_has_buyer_message(
  p_conversation_id uuid
)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.messages m
    join public.conversations c on c.id = m.conversation_id
    where m.conversation_id = p_conversation_id
      and m.sender_id = c.buyer_id
  );
$$;

revoke all on function public.conversation_has_buyer_message(uuid) from public;
grant execute on function public.conversation_has_buyer_message(uuid) to authenticated;

drop policy if exists "participants send messages" on public.messages;
create policy "participants send messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (
          -- the buyer may send any time
          c.buyer_id = (select auth.uid())
          -- the seller only after the buyer's first message exists
          or (
            c.seller_id = (select auth.uid())
            and public.conversation_has_buyer_message(c.id)
          )
        )
    )
  );


-- ------------------------------------------------------------
--  5) CREATE CONVERSATION + FIRST MESSAGE IN ONE TRANSACTION
--     The app calls this with the buyer's first message.
-- ------------------------------------------------------------

create or replace function public.start_conversation(
  p_item_id uuid,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_seller uuid;
  v_status text;
  v_conversation_id uuid;
begin
  if v_user is null then
    raise exception using errcode = 'P0001', message = 'NOT_LOGGED_IN';
  end if;

  if p_body is null or char_length(btrim(p_body)) < 1 then
    raise exception using errcode = 'P0001', message = 'EMPTY_MESSAGE';
  end if;
  if char_length(p_body) > 2000 then
    raise exception using errcode = 'P0001', message = 'MESSAGE_TOO_LONG';
  end if;

  select i.seller_id, i.status
    into v_seller, v_status
    from public.items i
   where i.id = p_item_id;

  if v_seller is null then
    raise exception using errcode = 'P0001', message = 'ITEM_NOT_FOUND';
  end if;
  if v_seller = v_user then
    raise exception using errcode = 'P0001', message = 'OWN_ITEM';
  end if;
  if v_status is distinct from 'available' then
    raise exception using errcode = 'P0001', message = 'ITEM_NOT_AVAILABLE';
  end if;

  -- Reuse the conversation if it already exists (double click / retry).
  insert into public.conversations (
    item_id,
    buyer_id,
    seller_id,
    buyer_last_read_at
  )
  values (p_item_id, v_user, v_seller, now())
  on conflict (item_id, buyer_id)
  do update set buyer_last_read_at = now()
  returning id into v_conversation_id;

  -- The buyer's first message. Length/rate-limit triggers still apply.
  insert into public.messages (conversation_id, sender_id, body)
  values (v_conversation_id, v_user, p_body);

  return v_conversation_id;
end;
$$;

revoke all on function public.start_conversation(uuid, text) from public;
grant execute on function public.start_conversation(uuid, text) to authenticated;


-- ------------------------------------------------------------
--  6) A CONVERSATION WITHOUT A MESSAGE CANNOT BE COMMITTED
--     Deferred to COMMIT, so the function above is allowed to create
--     the conversation and the message in the same transaction.
-- ------------------------------------------------------------

create or replace function public.require_conversation_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.messages m
    where m.conversation_id = new.id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'CONVERSATION_WITHOUT_MESSAGE';
  end if;

  return null;
end;
$$;

drop trigger if exists conversations_require_message on public.conversations;
create constraint trigger conversations_require_message
  after insert on public.conversations
  deferrable initially deferred
  for each row execute function public.require_conversation_message();


-- ------------------------------------------------------------
--  7) REALTIME: INSERT (new message) + UPDATE (soft delete)
--     Already enabled in Phase 4; re-asserted so re-runs stay safe.
-- ------------------------------------------------------------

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


-- ------------------------------------------------------------
--  Quick checks (optional)
-- ------------------------------------------------------------
-- select column_name, is_nullable
--   from information_schema.columns
--  where table_schema = 'public' and table_name = 'messages'
--  order by ordinal_position;
--
-- select polname, cmd from pg_policies
--  where schemaname = 'public' and tablename = 'messages';
--
-- select tgname, tgdeferrable from pg_trigger
--  where tgrelid = 'public.conversations'::regclass and not tgisinternal;
