alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('booked', 'confirmed', 'waitlisted', 'offered', 'expired',
                    'cancelled', 'attended', 'no_show'));

alter table public.time_slots add column closed_by_staff boolean not null default false;

alter table public.bookings drop constraint bookings_slot_id_fkey;
alter table public.bookings add constraint bookings_slot_id_fkey
  foreign key (slot_id) references public.time_slots (id);

create function private.reopen_slot_if_allowed(p_slot_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_rows integer;
begin
  update public.time_slots s
  set is_open = true
  from public.events e
  where s.id = p_slot_id
    and e.id = s.event_id
    and not s.closed_by_staff
    and e.status = 'published'
    and s.starts_at > now()
    and (select count(*) from public.bookings b
         where b.slot_id = s.id and b.status in ('booked', 'confirmed', 'offered')) < s.capacity;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;
revoke all on function private.reopen_slot_if_allowed(uuid) from public, anon, authenticated;
grant execute on function private.reopen_slot_if_allowed(uuid) to service_role;

create function private.sync_slot_is_open()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.is_open := not new.closed_by_staff
    and (select count(*) from public.bookings b
         where b.slot_id = new.id and b.status in ('booked', 'confirmed', 'offered')) < new.capacity;
  return new;
end;
$$;

create trigger time_slots_sync_is_open
  before update of closed_by_staff, capacity on public.time_slots
  for each row execute function private.sync_slot_is_open();

create or replace function public.book_slot(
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

  if v_slot.closed_by_staff then
    raise exception 'slot_closed' using errcode = 'check_violation';
  end if;

  if v_slot.starts_at <= now() then
    raise exception 'slot_started' using errcode = 'check_violation';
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

create or replace function public.cancel_booking(p_booking_id uuid)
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
    insert into public.notifications (event_id, type, body)
    values (v_booking.event_id, 'cancellation',
            case when private.reopen_slot_if_allowed(v_booking.slot_id)
                 then 'A booking was cancelled and the place is open for rebooking'
                 else 'A booking was cancelled; the slot stays closed' end);
  end if;

  return 'cancelled';
end;
$$;

create or replace function public.offer_waitlist_place(p_booking_id uuid, p_slot_id uuid default null)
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

  if v_slot.closed_by_staff then
    return 'slot_closed';
  end if;

  if v_slot.starts_at <= now() then
    return 'slot_started';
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

create or replace function public.expire_offers()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_count   integer := 0;
begin
  for v_booking in
    select * from public.bookings
    where status = 'offered' and offer_expires_at < now()
  loop
    perform 1 from public.time_slots where id = v_booking.slot_id for update;

    update public.bookings
    set status = 'expired', offer_expires_at = null, waitlist_position = null
    where id = v_booking.id and status = 'offered' and offer_expires_at < now();

    if found then
      perform private.reopen_slot_if_allowed(v_booking.slot_id);
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;
