create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  role          text not null default 'leader' check (role in ('staff', 'leader')),
  display_name  text not null default '',
  email         text,
  phone         text,
  created_at    timestamptz not null default now()
);

create table public.events (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  description       text not null default '',
  location          text not null,
  town              text,
  postcode          text,
  event_date        date not null,
  capacity          integer not null check (capacity > 0),
  status            text not null default 'draft'
                      check (status in ('draft', 'published', 'closed', 'completed')),
  promotion_status  text not null default 'keep' check (promotion_status in ('keep', 'hold')),
  waitlist_enabled  boolean not null default true,
  created_by        uuid references public.profiles (id) on delete set null,
  purged_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.time_slots (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  capacity   integer not null check (capacity > 0),
  is_open    boolean not null default true,
  check (ends_at > starts_at)
);
create index time_slots_event_id_idx on public.time_slots (event_id);

create table public.event_leaders (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  leader_id   uuid not null references public.profiles (id) on delete cascade,
  ref_code    text not null unique
                default lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  created_at  timestamptz not null default now(),
  unique (event_id, leader_id)
);
create index event_leaders_leader_id_idx on public.event_leaders (leader_id);

create table public.bookings (
  id                    uuid primary key default gen_random_uuid(),
  event_id              uuid not null references public.events (id) on delete cascade,
  slot_id               uuid not null references public.time_slots (id) on delete cascade,
  leader_id             uuid references public.profiles (id) on delete set null,
  first_name            text,
  email                 text,
  reference             text unique,
  status                text not null
                          check (status in ('booked', 'confirmed', 'waitlisted', 'offered',
                                            'cancelled', 'attended', 'no_show')),
  booked_by             text not null default 'self' check (booked_by in ('self', 'leader')),
  is_18_plus            boolean not null check (is_18_plus),
  consent_at            timestamptz not null,
  locale                text not null default 'en' check (locale in ('en', 'ms')),
  waitlist_position     integer,
  offer_expires_at      timestamptz,
  reminder_3d_sent_at   timestamptz,
  reminder_1d_sent_at   timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index bookings_event_id_idx on public.bookings (event_id);
create index bookings_slot_id_status_idx on public.bookings (slot_id, status);
create index bookings_leader_id_idx on public.bookings (leader_id);

create unique index bookings_one_active_per_email
  on public.bookings (event_id, lower(email))
  where email is not null
    and status in ('booked', 'confirmed', 'waitlisted', 'offered');

create table public.action_tokens (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  purpose     text not null check (purpose in ('confirm', 'cancel', 'accept_offer', 'manage')),
  token_hash  bytea not null unique,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index action_tokens_booking_id_idx on public.action_tokens (booking_id);

create table public.messages (
  id                   uuid primary key default gen_random_uuid(),
  booking_id           uuid references public.bookings (id) on delete set null,
  channel              text not null default 'email' check (channel in ('email', 'sms')),
  template             text not null,
  locale               text not null default 'en' check (locale in ('en', 'ms')),
  provider_message_id  text,
  status               text not null default 'queued',
  sent_at              timestamptz,
  created_at           timestamptz not null default now()
);
create index messages_booking_id_idx on public.messages (booking_id);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  type        text not null check (type in ('limit_hit', 'promotion_changed', 'cancellation')),
  body        text not null default '',
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index notifications_event_id_idx on public.notifications (event_id);

create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'staff'
  );
$$;
revoke all on function private.is_staff() from public;
grant execute on function private.is_staff() to authenticated, service_role;

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, display_name, email)
  values (
    new.id,
    case when new.raw_app_meta_data ->> 'role' = 'staff' then 'staff' else 'leader' end,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    new.email
  );
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger events_set_updated_at before update on public.events
  for each row execute function private.set_updated_at();
create trigger bookings_set_updated_at before update on public.bookings
  for each row execute function private.set_updated_at();

create function private.check_slot_capacity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_event_capacity integer;
  v_total integer;
begin
  select capacity into v_event_capacity
  from public.events where id = new.event_id
  for update;

  select coalesce(sum(capacity), 0) + new.capacity into v_total
  from public.time_slots
  where event_id = new.event_id and id <> new.id;

  if v_total > v_event_capacity then
    raise exception 'Slot capacities (%) exceed the event capacity (%)', v_total, v_event_capacity
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger time_slots_check_capacity
  before insert or update of capacity, event_id on public.time_slots
  for each row execute function private.check_slot_capacity();

create function private.check_event_capacity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_total integer;
begin
  select coalesce(sum(capacity), 0) into v_total
  from public.time_slots where event_id = new.id;
  if v_total > new.capacity then
    raise exception 'Event capacity (%) is below the total of its slots (%)', new.capacity, v_total
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger events_check_capacity
  before update of capacity on public.events
  for each row execute function private.check_event_capacity();

create function private.log_promotion_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.notifications (event_id, type, body)
  values (new.id, 'promotion_changed',
          format('Promotion status changed from %s to %s', old.promotion_status, new.promotion_status));
  return new;
end;
$$;

create trigger events_log_promotion_change
  after update of promotion_status on public.events
  for each row
  when (old.promotion_status is distinct from new.promotion_status)
  execute function private.log_promotion_change();

create function public.book_slot(
  p_slot_id     uuid,
  p_first_name  text,
  p_email       text,
  p_is_18_plus  boolean,
  p_locale      text default 'en',
  p_ref_code    text default null,
  p_leader_id   uuid default null
)
returns table (booking_id uuid, reference text, status text, waitlist_position integer)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_slot      public.time_slots%rowtype;
  v_event     public.events%rowtype;
  v_leader    uuid;
  v_active    integer;
  v_status    text;
  v_position  integer;
  v_reference text;
  v_id        uuid;
begin
  if not coalesce(p_is_18_plus, false) then
    raise exception 'must_be_18_plus' using errcode = 'check_violation';
  end if;

  select * into v_slot from public.time_slots where id = p_slot_id for update;
  if not found then
    raise exception 'slot_not_found' using errcode = 'no_data_found';
  end if;

  select * into v_event from public.events where id = v_slot.event_id;
  if v_event.status <> 'published' then
    raise exception 'event_not_open' using errcode = 'check_violation';
  end if;

  if p_leader_id is not null then
    select el.leader_id into v_leader from public.event_leaders el
    where el.event_id = v_event.id and el.leader_id = p_leader_id;
    if v_leader is null then
      raise exception 'leader_not_linked_to_event' using errcode = 'check_violation';
    end if;
  elsif p_ref_code is not null then
    select el.leader_id into v_leader from public.event_leaders el
    where el.event_id = v_event.id and el.ref_code = p_ref_code;
  end if;

  select count(*) into v_active from public.bookings b
  where b.slot_id = p_slot_id and b.status in ('booked', 'confirmed', 'offered');

  if v_slot.is_open and v_active < v_slot.capacity then
    v_status := 'booked';
  elsif v_event.waitlist_enabled then
    v_status := 'waitlisted';
    select coalesce(max(b.waitlist_position), 0) + 1 into v_position
    from public.bookings b where b.event_id = v_event.id;
  else
    raise exception 'slot_full' using errcode = 'check_violation';
  end if;

  loop
    v_reference := (
      select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from public.bookings b where b.reference = v_reference);
  end loop;

  begin
    insert into public.bookings (event_id, slot_id, leader_id, first_name, email, reference, status,
                                 booked_by, is_18_plus, consent_at, locale, waitlist_position)
    values (v_event.id, p_slot_id, v_leader, nullif(trim(p_first_name), ''),
            nullif(lower(trim(p_email)), ''), v_reference, v_status,
            case when p_leader_id is not null then 'leader' else 'self' end,
            true, now(), coalesce(p_locale, 'en'), v_position)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'already_booked' using errcode = 'unique_violation';
  end;

  if v_status = 'booked' and v_active + 1 >= v_slot.capacity then
    update public.time_slots set is_open = false where id = p_slot_id;
    insert into public.notifications (event_id, type, body)
    values (v_event.id, 'limit_hit',
            format('Slot starting %s is full (%s places)', v_slot.starts_at, v_slot.capacity));
  end if;

  return query select v_id, v_reference, v_status, v_position;
end;
$$;

create function public.cancel_booking(p_booking_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if not found then
    return 'not_found';
  end if;

  perform 1 from public.time_slots where id = v_booking.slot_id for update;
  select * into v_booking from public.bookings where id = p_booking_id for update;

  if v_booking.status not in ('booked', 'confirmed', 'waitlisted', 'offered') then
    return 'not_active';
  end if;

  update public.bookings
  set status = 'cancelled', offer_expires_at = null, waitlist_position = null
  where id = p_booking_id;

  if v_booking.status in ('booked', 'confirmed', 'offered') then
    update public.time_slots set is_open = true where id = v_booking.slot_id;
    insert into public.notifications (event_id, type, body)
    values (v_booking.event_id, 'cancellation', 'A booking was cancelled and a place is free');
  end if;

  return 'cancelled';
end;
$$;

create function public.offer_waitlist_place(p_booking_id uuid, p_slot_id uuid default null)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_slot    public.time_slots%rowtype;
  v_active  integer;
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if not found or v_booking.status <> 'waitlisted' then
    return 'not_waitlisted';
  end if;

  select * into v_slot from public.time_slots
  where id = coalesce(p_slot_id, v_booking.slot_id) and event_id = v_booking.event_id
  for update;
  if not found then
    return 'slot_not_found';
  end if;

  select count(*) into v_active from public.bookings b
  where b.slot_id = v_slot.id and b.status in ('booked', 'confirmed', 'offered');
  if v_active >= v_slot.capacity then
    return 'slot_full';
  end if;

  update public.bookings
  set status = 'offered', slot_id = v_slot.id, offer_expires_at = now() + interval '24 hours'
  where id = p_booking_id;

  if v_active + 1 >= v_slot.capacity then
    update public.time_slots set is_open = false where id = v_slot.id;
  end if;

  return 'offered';
end;
$$;

create function public.use_action_token(p_token_hash bytea)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_token   public.action_tokens%rowtype;
  v_booking public.bookings%rowtype;
begin
  select * into v_token from public.action_tokens where token_hash = p_token_hash for update;
  if not found or v_token.used_at is not null or v_token.expires_at < now() then
    return 'invalid_or_expired';
  end if;

  select * into v_booking from public.bookings where id = v_token.booking_id;

  if v_token.purpose = 'manage' then
    return 'ok';
  end if;

  update public.action_tokens set used_at = now() where id = v_token.id;

  if v_token.purpose = 'confirm' then
    if v_booking.status = 'booked' then
      update public.bookings set status = 'confirmed' where id = v_booking.id;
      return 'confirmed';
    end if;
    return 'not_active';
  elsif v_token.purpose = 'cancel' then
    return public.cancel_booking(v_booking.id);
  elsif v_token.purpose = 'accept_offer' then
    if v_booking.status = 'offered' and v_booking.offer_expires_at > now() then
      update public.bookings
      set status = 'booked', offer_expires_at = null, waitlist_position = null
      where id = v_booking.id;
      return 'booked';
    end if;
    return 'offer_expired';
  end if;

  return 'invalid_or_expired';
end;
$$;

create function public.lookup_booking(p_reference text, p_email text)
returns table (booking_id uuid, first_name text, status text, event_title text,
               location text, starts_at timestamptz, ends_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select b.id, b.first_name, b.status, e.title, e.location, s.starts_at, s.ends_at
  from public.bookings b
  join public.events e on e.id = b.event_id
  join public.time_slots s on s.id = b.slot_id
  where b.reference = upper(trim(p_reference))
    and b.email = lower(trim(p_email));
$$;

create function public.expire_offers()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_id    uuid;
  v_count integer := 0;
begin
  for v_id in
    select id from public.bookings
    where status = 'offered' and offer_expires_at < now()
  loop
    perform public.cancel_booking(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create function public.purge_old_bookings()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  with due as (
    select id from public.events
    where purged_at is null and event_date < current_date - 7
  ),
  wiped as (
    update public.bookings b
    set first_name = null, email = null, reference = null
    where b.event_id in (select id from due)
    returning b.id
  ),
  tokens as (
    delete from public.action_tokens t where t.booking_id in (select id from wiped)
  )
  update public.events e set purged_at = now()
  where e.id in (select id from due);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.book_slot(uuid, text, text, boolean, text, text, uuid) from public, anon, authenticated;
revoke all on function public.cancel_booking(uuid) from public, anon, authenticated;
revoke all on function public.offer_waitlist_place(uuid, uuid) from public, anon, authenticated;
revoke all on function public.use_action_token(bytea) from public, anon, authenticated;
revoke all on function public.lookup_booking(text, text) from public, anon, authenticated;
revoke all on function public.expire_offers() from public, anon, authenticated;
revoke all on function public.purge_old_bookings() from public, anon, authenticated;
grant execute on function public.book_slot(uuid, text, text, boolean, text, text, uuid) to service_role;
grant execute on function public.cancel_booking(uuid) to service_role;
grant execute on function public.offer_waitlist_place(uuid, uuid) to service_role;
grant execute on function public.use_action_token(bytea) to service_role;
grant execute on function public.lookup_booking(text, text) to service_role;
grant execute on function public.expire_offers() to service_role;
grant execute on function public.purge_old_bookings() to service_role;

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;

alter table public.profiles      enable row level security;
alter table public.events        enable row level security;
alter table public.time_slots    enable row level security;
alter table public.event_leaders enable row level security;
alter table public.bookings      enable row level security;
alter table public.action_tokens enable row level security;
alter table public.messages      enable row level security;
alter table public.notifications enable row level security;

create policy "profiles: read own or staff" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy "profiles: staff update" on public.profiles
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "events: staff or linked leader read" on public.events
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.event_leaders el
               where el.event_id = events.id and el.leader_id = (select auth.uid()))
  );
create policy "events: staff insert" on public.events
  for insert to authenticated with check ((select private.is_staff()));
create policy "events: staff update" on public.events
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "events: staff delete" on public.events
  for delete to authenticated using ((select private.is_staff()));

create policy "time_slots: staff or linked leader read" on public.time_slots
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.event_leaders el
               where el.event_id = time_slots.event_id and el.leader_id = (select auth.uid()))
  );
create policy "time_slots: staff insert" on public.time_slots
  for insert to authenticated with check ((select private.is_staff()));
create policy "time_slots: staff update" on public.time_slots
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "time_slots: staff delete" on public.time_slots
  for delete to authenticated using ((select private.is_staff()));

create policy "event_leaders: own or staff read" on public.event_leaders
  for select to authenticated
  using (leader_id = (select auth.uid()) or (select private.is_staff()));
create policy "event_leaders: staff insert" on public.event_leaders
  for insert to authenticated with check ((select private.is_staff()));
create policy "event_leaders: staff update" on public.event_leaders
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "event_leaders: staff delete" on public.event_leaders
  for delete to authenticated using ((select private.is_staff()));

create policy "bookings: own leader or staff read" on public.bookings
  for select to authenticated
  using (leader_id = (select auth.uid()) or (select private.is_staff()));
create policy "bookings: staff update" on public.bookings
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy "messages: staff read" on public.messages
  for select to authenticated using ((select private.is_staff()));

create policy "notifications: staff read" on public.notifications
  for select to authenticated using ((select private.is_staff()));
create policy "notifications: staff update" on public.notifications
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
