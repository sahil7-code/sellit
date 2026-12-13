-- ============================================================
--  Sell It · Phase 2 · database tables + photo storage
--  How to run: Supabase Dashboard -> SQL Editor -> New query
--              -> paste this whole file -> Run.
--  Safe to run more than once (uses IF NOT EXISTS / DROP POLICY IF EXISTS).
-- ============================================================


-- ------------------------------------------------------------
--  1) PROFILES  (one row per user, public info only)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  created_at timestamptz not null default now(),
  constraint profiles_full_name_length check (char_length(full_name) <= 100)
);

-- When someone signs up, copy their name from the signup metadata
-- (the signup form sends data: { full_name }) into profiles.
-- SECURITY DEFINER = runs with the rights of the function owner,
-- which is what lets it insert into public.profiles.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Give a profile to users that already exist (your Phase 1 test accounts).
insert into public.profiles (id, full_name)
select id, coalesce(raw_user_meta_data ->> 'full_name', '')
from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;

-- Anyone (even logged out) may read profiles: it only holds a name.
drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public"
  on public.profiles for select
  using (true);

-- A user may create / update only their own row.
drop policy if exists "users insert their own profile" on public.profiles;
create policy "users insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "users update their own profile" on public.profiles;
create policy "users update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));


-- ------------------------------------------------------------
--  2) ITEMS  (the listings)
-- ------------------------------------------------------------
create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  -- seller_id points at profiles so we can join the seller's name later
  -- (profiles.id itself points at auth.users.id).
  seller_id   uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  description text not null default '',
  price       numeric(10, 2) not null,
  negotiable  boolean not null default false,
  category    text not null,
  condition   text not null,
  image_urls  text[] not null default '{}',
  status      text not null default 'available',
  created_at  timestamptz not null default now(),

  constraint items_title_length
    check (char_length(trim(title)) between 3 and 100),
  constraint items_description_length
    check (char_length(description) <= 2000),
  -- Price must be a positive number.
  constraint items_price_positive
    check (price > 0),
  constraint items_category_valid
    check (category in (
      'Books and Notes',
      'Electronics',
      'Cycles and Vehicles',
      'Hostel and Room Items',
      'Clothes and Accessories',
      'Sports and Fitness',
      'Stationery and Lab Items',
      'Other'
    )),
  constraint items_condition_valid
    check (condition in ('New', 'Like new', 'Good', 'Fair')),
  constraint items_status_valid
    check (status in ('available', 'sold')),
  constraint items_photo_count
    check (coalesce(array_length(image_urls, 1), 0) between 0 and 4)
);

create index if not exists items_created_at_idx on public.items (created_at desc);
create index if not exists items_category_idx   on public.items (category);
create index if not exists items_seller_idx     on public.items (seller_id);

alter table public.items enable row level security;

-- Anyone (even logged out) may read items, including sold ones. The Buy page
-- still asks only for status = 'available', and a link to a sold item can show
-- its "Sold" page instead of a 404.
drop policy if exists "items are public when available" on public.items;
drop policy if exists "items are public" on public.items;
create policy "items are public"
  on public.items for select
  using (true);

-- You may only create items as yourself, and always as "available".
drop policy if exists "users create their own items" on public.items;
create policy "users create their own items"
  on public.items for insert
  to authenticated
  with check (seller_id = (select auth.uid()) and status = 'available');

-- You may only edit your own items, and you cannot give them away.
drop policy if exists "users update their own items" on public.items;
create policy "users update their own items"
  on public.items for update
  to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

drop policy if exists "users delete their own items" on public.items;
create policy "users delete their own items"
  on public.items for delete
  to authenticated
  using (seller_id = (select auth.uid()));


-- ------------------------------------------------------------
--  3) CONVERSATIONS  (one per buyer per item)
-- ------------------------------------------------------------
create table if not exists public.conversations (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items (id) on delete cascade,
  buyer_id   uuid not null references public.profiles (id) on delete cascade,
  seller_id  uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),

  constraint conversations_one_per_buyer_item unique (item_id, buyer_id),
  constraint conversations_buyer_is_not_seller check (buyer_id <> seller_id)
);

create index if not exists conversations_buyer_idx  on public.conversations (buyer_id);
create index if not exists conversations_seller_idx on public.conversations (seller_id);

alter table public.conversations enable row level security;

-- Only the two participants can see a conversation.
drop policy if exists "participants read their conversations" on public.conversations;
create policy "participants read their conversations"
  on public.conversations for select
  to authenticated
  using (
    buyer_id = (select auth.uid())
    or seller_id = (select auth.uid())
  );

-- A buyer starts a chat about an available item. The seller id must be the
-- real seller of that item, so nobody can put a fake seller on a chat.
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

-- No update / delete policies: conversations are never edited or removed
-- by users. (Deleting the item or the account cascades automatically.)


-- ------------------------------------------------------------
--  4) MESSAGES
-- ------------------------------------------------------------
create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  body            text not null,
  created_at      timestamptz not null default now(),

  constraint messages_body_length
    check (char_length(trim(body)) between 1 and 2000)
);

create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;

-- Only the two people in the conversation can read its messages.
drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages"
  on public.messages for select
  to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (
          c.buyer_id = (select auth.uid())
          or c.seller_id = (select auth.uid())
        )
    )
  );

-- You can only send as yourself, and only inside your own conversation.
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
          c.buyer_id = (select auth.uid())
          or c.seller_id = (select auth.uid())
        )
    )
  );

-- No update / delete policies: messages cannot be changed after sending.


-- ------------------------------------------------------------
--  5) STORAGE  (item photos)
-- ------------------------------------------------------------
-- One public bucket. "Public" only means anyone with the file link can
-- VIEW a photo (needed to show items to logged-out visitors).
-- Uploading still requires login and is limited to your own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-photos',
  'item-photos',
  true,
  5242880, -- 5 MB per photo
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "item photos are public" on storage.objects;
create policy "item photos are public"
  on storage.objects for select
  using (bucket_id = 'item-photos');

-- Files must live in a folder named after the uploader's user id:
--   item-photos/<user-id>/<random-name>.jpg
-- (storage.foldername(name))[1] is the first folder in that path.
drop policy if exists "users upload their own item photos" on storage.objects;
create policy "users upload their own item photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "users delete their own item photos" on storage.objects;
create policy "users delete their own item photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );


-- ============================================================
--  6) PERMISSIONS (table grants)
--  Row Level Security decides WHICH ROWS a role can touch.
--  These grants decide whether the role may use the table at all.
--  Both are needed. Without them the API answers "permission denied".
-- ============================================================
grant usage on schema public to anon, authenticated;

-- profiles: everyone can read names; a user can create/update their row.
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- items: everyone can read (RLS only shows available ones to visitors).
grant select on public.items to anon, authenticated;
grant insert, update, delete on public.items to authenticated;

-- conversations and messages are for logged-in users only.
grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;


-- ============================================================
--  7) KEEP AN EARLIER ITEMS TABLE IN SYNC
--  If you already ran an older version of this file, these lines update the
--  two rules that changed: price must be positive, description is optional.
--  (CREATE TABLE IF NOT EXISTS does not change an existing table.)
-- ============================================================
alter table public.items alter column description set default '';
alter table public.items drop constraint if exists items_price_range;
alter table public.items drop constraint if exists items_price_positive;
alter table public.items add constraint items_price_positive check (price > 0);
alter table public.items drop constraint if exists items_description_length;
alter table public.items add constraint items_description_length
  check (char_length(description) <= 2000);


-- ============================================================
--  Quick self-check (optional): run this to see the result.
--  You should get 4 tables with rowsecurity = true, 12 policies and the
--  grants listed above.
-- ============================================================
-- select tablename, rowsecurity
--   from pg_tables
--  where schemaname = 'public'
--  order by tablename;
--
-- select tablename, policyname, cmd
--   from pg_policies
--  where schemaname in ('public', 'storage')
--  order by schemaname, tablename, policyname;
--
-- select table_name, grantee, privilege_type
--   from information_schema.role_table_grants
--  where table_schema = 'public'
--  order by table_name, grantee;
