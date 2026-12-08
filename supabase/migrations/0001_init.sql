-- 50 Neighbors: initial schema
-- Pilot cities: Sugar Land, TX and Richmond, TX.
-- Task types: errand, tool, check_in. Offers are suggestions from $0 to $50.
-- The app never moves money.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 40),
  last_initial text not null default '' check (char_length(last_initial) <= 1),
  city text not null check (city in ('Sugar Land', 'Richmond')),
  neighborhood text not null default '' check (char_length(neighborhood) <= 60),
  status text not null default 'pending' check (status in ('pending', 'verified', 'suspended')),
  is_admin boolean not null default false,
  tasks_done integer not null default 0,
  created_at timestamptz not null default now()
);

-- Private contact details. Only the owner and admins read these directly;
-- matched neighbors get them through get_match_contact().
create table public.profile_private (
  id uuid primary key references public.profiles (id) on delete cascade,
  street_address text not null check (char_length(street_address) between 3 and 200),
  phone text not null default '' check (char_length(phone) <= 30)
);

-- ---------------------------------------------------------------------------
-- Tasks, offers, messages, thanks, reports
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('errand', 'tool', 'check_in')),
  title text not null check (char_length(title) between 5 and 120),
  details text not null default '' check (char_length(details) <= 1000),
  city text not null check (city in ('Sugar Land', 'Richmond')),
  neighborhood text not null default '',
  when_text text not null default '' check (char_length(when_text) <= 80),
  offer_amount integer not null default 0 check (offer_amount between 0 and 50),
  item_costs_note text not null default '' check (char_length(item_costs_note) <= 200),
  status text not null default 'open' check (status in ('open', 'matched', 'done', 'cancelled', 'removed')),
  helper_id uuid references public.profiles (id) on delete set null,
  agreed_amount integer check (agreed_amount between 0 and 50),
  created_at timestamptz not null default now(),
  matched_at timestamptz,
  done_at timestamptz
);
create index tasks_open_idx on public.tasks (status, city, type, created_at desc);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  helper_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount between 0 and 50),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (task_id, helper_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.thanks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  note text not null check (char_length(note) between 1 and 300),
  created_at timestamptz not null default now(),
  unique (task_id, from_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  reported_user_id uuid references public.profiles (id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 1000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helper functions (security definer so policies don't recurse)
-- ---------------------------------------------------------------------------
create or replace function public.is_verified() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'verified');
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_admin and status <> 'suspended');
$$;

create or replace function public.is_task_party(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from tasks
    where id = t and (requester_id = auth.uid() or helper_id = auth.uid())
  );
$$;

-- Contact details of the other person on a matched task.
create or replace function public.get_match_contact(t uuid)
returns table (first_name text, street_address text, phone text)
language sql stable security definer set search_path = public as $$
  select p.first_name, pp.street_address, pp.phone
  from tasks k
  join profiles p on p.id = case when k.requester_id = auth.uid() then k.helper_id else k.requester_id end
  join profile_private pp on pp.id = p.id
  where k.id = t
    and k.status in ('matched', 'done')
    and auth.uid() in (k.requester_id, k.helper_id);
$$;

-- Requester accepts one offer: task becomes matched, other offers declined.
create or replace function public.accept_offer(o uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_task uuid; v_helper uuid; v_amount integer;
begin
  select task_id, helper_id, amount into v_task, v_helper, v_amount
  from offers where id = o and status = 'pending';
  if v_task is null then raise exception 'Offer not found'; end if;
  if not exists (select 1 from tasks where id = v_task and requester_id = auth.uid() and status = 'open') then
    raise exception 'Only the requester can accept an offer on an open task';
  end if;
  update tasks set status = 'matched', helper_id = v_helper, agreed_amount = v_amount, matched_at = now()
    where id = v_task;
  update offers set status = case when id = o then 'accepted' else 'declined' end
    where task_id = v_task and status = 'pending';
end;
$$;

-- Either party marks a matched task done; helper's count goes up.
create or replace function public.complete_task(t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_helper uuid;
begin
  update tasks set status = 'done', done_at = now()
    where id = t and status = 'matched' and auth.uid() in (requester_id, helper_id)
    returning helper_id into v_helper;
  if v_helper is null then raise exception 'Task cannot be completed'; end if;
  update profiles set tasks_done = tasks_done + 1 where id = v_helper;
end;
$$;

-- Users may not promote themselves or change their own verification.
-- Applies to app users only; the SQL editor and service role are not limited.
create or replace function public.guard_profile_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.status := old.status;
    new.is_admin := old.is_admin;
    new.tasks_done := old.tasks_done;
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- New profiles from the app always start pending and non-admin.
create or replace function public.guard_profile_insert() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.status := 'pending';
    new.is_admin := false;
    new.tasks_done := 0;
  end if;
  return new;
end;
$$;
create trigger profiles_guard_insert before insert on public.profiles
  for each row execute function public.guard_profile_insert();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.tasks enable row level security;
alter table public.offers enable row level security;
alter table public.messages enable row level security;
alter table public.thanks enable row level security;
alter table public.reports enable row level security;

-- profiles: verified neighbors see public profile fields; you always see yours.
create policy profiles_read on public.profiles for select
  using (id = auth.uid() or public.is_verified() or public.is_admin());
create policy profiles_insert on public.profiles for insert
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin());

-- profile_private: owner and admins only.
create policy private_read on public.profile_private for select
  using (id = auth.uid() or public.is_admin());
create policy private_insert on public.profile_private for insert
  with check (id = auth.uid());
create policy private_update on public.profile_private for update
  using (id = auth.uid());

-- tasks: verified neighbors see live tasks; parties and admins see all of theirs.
create policy tasks_read on public.tasks for select
  using (
    (public.is_verified() and status in ('open', 'matched', 'done'))
    or requester_id = auth.uid() or helper_id = auth.uid() or public.is_admin()
  );
create policy tasks_insert on public.tasks for insert
  with check (requester_id = auth.uid() and public.is_verified() and status = 'open' and helper_id is null);
create policy tasks_update_own on public.tasks for update
  using (requester_id = auth.uid() and status = 'open')
  with check (requester_id = auth.uid() and status in ('open', 'cancelled') and helper_id is null);
create policy tasks_admin on public.tasks for update
  using (public.is_admin());

-- offers: the helper and the task's requester can see an offer.
create policy offers_read on public.offers for select
  using (
    helper_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.tasks t where t.id = task_id and t.requester_id = auth.uid())
  );
create policy offers_insert on public.offers for insert
  with check (
    helper_id = auth.uid() and public.is_verified() and status = 'pending'
    and exists (select 1 from public.tasks t where t.id = task_id and t.status = 'open' and t.requester_id <> auth.uid())
  );
create policy offers_withdraw on public.offers for update
  using (helper_id = auth.uid() and status = 'pending')
  with check (helper_id = auth.uid() and status = 'withdrawn');

-- messages: only the two matched neighbors.
create policy messages_read on public.messages for select
  using (public.is_task_party(task_id) or public.is_admin());
create policy messages_insert on public.messages for insert
  with check (
    sender_id = auth.uid() and public.is_task_party(task_id)
    and exists (select 1 from public.tasks t where t.id = task_id and t.status in ('matched', 'done'))
  );

-- thanks: public to verified neighbors; only a party on a done task can write.
create policy thanks_read on public.thanks for select
  using (public.is_verified() or public.is_admin());
create policy thanks_insert on public.thanks for insert
  with check (
    from_id = auth.uid() and to_id <> auth.uid()
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.status = 'done'
        and auth.uid() in (t.requester_id, t.helper_id)
        and to_id in (t.requester_id, t.helper_id)
    )
  );

-- reports: anyone signed in can file; reporters see their own; admins see all.
create policy reports_insert on public.reports for insert
  with check (reporter_id = auth.uid());
create policy reports_read on public.reports for select
  using (reporter_id = auth.uid() or public.is_admin());
create policy reports_admin on public.reports for update
  using (public.is_admin());

grant execute on function public.accept_offer(uuid) to authenticated;
grant execute on function public.complete_task(uuid) to authenticated;
grant execute on function public.get_match_contact(uuid) to authenticated;
