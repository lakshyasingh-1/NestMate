-- NestMate: Supabase (Postgres) schema, security rules and helper functions.
-- Run the whole file once in Supabase > SQL Editor.
-- Phone numbers stay inside Supabase Auth (auth.users). They are never copied into these tables.

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  age int check (age between 18 and 60),
  gender text check (gender in ('Woman','Man','Non-binary')),
  who text not null default 'Just me' check (who in ('Just me','We’re a couple','2 to 3 friends together')),
  occupation text,
  city text,
  localities text[] not null default '{}',
  budget_min int,
  budget_max int,
  move_in date,
  lease_months int not null default 11,
  languages text[] not null default '{}',
  bio text check (char_length(bio) <= 150),
  about text check (char_length(about) <= 500),
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 3),
  women_only boolean not null default false,
  hidden boolean not null default false,
  phone_verified boolean not null default false,
  id_verified boolean not null default false,
  face_verified boolean not null default false,
  work_verified boolean not null default false,
  created_at timestamptz not null default now(),
  check (budget_max is null or budget_min is null or budget_max >= budget_min)
);

create table public.lifestyle (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  sleep_start numeric(3,1) not null default 23,   -- hour of day, 0 to 23.5
  sleep_end numeric(3,1) not null default 7,
  work text not null default 'H' check (work in ('W','O','H')),
  cleanliness int not null default 3 check (cleanliness between 1 and 5), -- 5 = spotless
  cooking text,
  smoking int not null default 0 check (smoking between 0 and 2),
  drinking int not null default 0 check (drinking between 0 and 2),
  pets text not null default 'o' check (pets in ('h','o','a')),
  guests int not null default 1 check (guests between 0 and 2),
  noise int not null default 1 check (noise between 0 and 2),
  food text not null default 'V' check (food in ('V','N','E')),
  expense text not null default 'S' check (expense in ('S','G')),
  partner text not null default 'Never'
);

create table public.dealbreakers (
  user_id uuid not null references public.profiles(id) on delete cascade,
  field text not null check (field in ('smoking','drinking','pets','food','guests','noise','clean','sleep','work','expense')),
  primary key (user_id, field)
);

-- Sensitive: shown only as the owner chose (me / match / all). Never used for matching.
create table public.health_notes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  tags text[] not null default '{}',
  note text check (char_length(note) <= 300),
  visibility text not null default 'match' check (visibility in ('me','match','all'))
);

create table public.consents (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null,
  accepted_at timestamptz not null default now()
);

-- ============ LIKES, MATCHES, CHAT ============
create table public.likes (
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('like','pass','save')),
  created_at timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  step int not null default 0 check (step between 0 and 3),   -- Compatibility Ladder
  photos_a boolean not null default false,
  photos_b boolean not null default false,
  photos_agreed boolean generated always as (photos_a and photos_b) stored,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

create table public.ladder_votes (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  step int not null,
  primary key (match_id, user_id, step)
);

create table public.messages (
  id bigserial primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  sender uuid not null references public.profiles(id) on delete cascade,
  body text check (char_length(body) <= 1000),
  image_path text,
  created_at timestamptz not null default now(),
  check (body is not null or image_path is not null)
);
create index on public.messages (match_id, created_at);

create table public.house_rules (
  match_id uuid primary key references public.matches(id) on delete cascade,
  rules jsonb not null default '{}',
  agreed_by uuid[] not null default '{}'
);

-- ============ LISTINGS AND PAYMENTS ============
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  city text not null,
  locality text not null,
  title text not null default 'Room',
  rent int not null check (rent >= 2000),
  deposit int not null default 0,
  furnishing text,
  amenities text[] not null default '{}',
  available_from date,
  flatmates int not null default 0 check (flatmates between 0 and 3),
  photo_paths text[] not null check (cardinality(photo_paths) between 1 and 5),
  proof_geotag boolean not null default false,
  proof_owner boolean not null default false,
  verified boolean not null default false,   -- set only by a moderator or server
  plan int,                                   -- 199, 349 or 499, set by the payment webhook
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.listings (city);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  purpose text not null check (purpose in ('listing','plus')),
  listing_id uuid references public.listings(id) on delete set null,
  amount_paise int not null,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  status text not null default 'created' check (status in ('created','paid','failed')),
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  plus_until timestamptz not null
);

-- ============ SAFETY AND COMMUNITY ============
create table public.blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table public.reports (
  id bigserial primary key,
  reporter uuid not null references public.profiles(id) on delete cascade,
  target uuid,
  story_id uuid,
  reason text not null,
  details text check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) between 20 and 200),
  category text not null,
  status text not null default 'pending' check (status in ('pending','live','rejected')),
  upvotes int not null default 0,
  created_at timestamptz not null default now()
);
create table public.story_votes (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (story_id, user_id)
);
-- The public wall never exposes the author.
create view public.story_feed as
  select id, text, category, upvotes, created_at from public.stories where status = 'live';

-- ============ HELPER FUNCTIONS ============
create function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

create function public.in_match(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where user_a = least(a, b) and user_b = greatest(a, b));
$$;

-- Does this person's lifestyle trigger the given dealbreaker?
create function public.hits(field text, l public.lifestyle) returns boolean
language sql immutable as $$
  select case field
    when 'smoking' then l.smoking > 0
    when 'drinking' then l.drinking = 2
    when 'pets' then l.pets = 'h'
    when 'food' then l.food = 'N'
    when 'guests' then l.guests = 2
    when 'noise' then l.noise = 2
    when 'clean' then l.cleanliness <= 2
    when 'sleep' then l.sleep_start >= 1 and l.sleep_start <= 5
    when 'work' then l.work = 'W'
    when 'expense' then l.expense = 'S'
    else false end;
$$;

-- Hard filters only: dealbreakers (both ways), women-only, blocks, same city, already actioned.
-- Scoring (weights) is done in the app or an edge function.
create function public.eligible_candidates(max_rows int default 100)
returns setof public.profiles language sql stable security definer set search_path = public as $$
  select p.*
  from profiles me
  join lifestyle ml on ml.user_id = me.id,
       profiles p
  join lifestyle pl on pl.user_id = p.id
  where me.id = auth.uid()
    and p.id <> me.id
    and not p.hidden
    and p.city = me.city
    and (not me.women_only or p.gender = 'Woman')
    and (not p.women_only or me.gender = 'Woman')
    and not exists (select 1 from dealbreakers d where d.user_id = me.id and hits(d.field, pl))
    and not exists (select 1 from dealbreakers d where d.user_id = p.id and hits(d.field, ml))
    and not is_blocked(me.id, p.id)
    and not exists (select 1 from likes l where l.from_user = me.id and l.to_user = p.id)
  limit max_rows;
$$;

-- Two likes make a match.
create function public.on_like() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'like' and exists (
    select 1 from likes where from_user = new.to_user and to_user = new.from_user and kind = 'like'
  ) then
    insert into matches (user_a, user_b)
    values (least(new.from_user, new.to_user), greatest(new.from_user, new.to_user))
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger likes_make_match after insert on public.likes
  for each row execute function public.on_like();

-- Both people must agree before the ladder moves up.
create function public.vote_ladder(mid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare s int; n int;
begin
  select step into s from matches where id = mid and auth.uid() in (user_a, user_b);
  if s is null then raise exception 'not your match'; end if;
  if s >= 3 then return s; end if;
  insert into ladder_votes values (mid, auth.uid(), s + 1) on conflict do nothing;
  select count(*) into n from ladder_votes where match_id = mid and step = s + 1;
  if n >= 2 then update matches set step = s + 1 where id = mid; s := s + 1; end if;
  return s;
end $$;

-- Photo sharing in chat opens only when both agree.
create function public.agree_photos(mid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update matches set
    photos_a = photos_a or (user_a = auth.uid()),
    photos_b = photos_b or (user_b = auth.uid())
  where id = mid and auth.uid() in (user_a, user_b);
end $$;

create function public.vote_story(sid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  if exists (select 1 from story_votes where story_id = sid and user_id = auth.uid()) then
    delete from story_votes where story_id = sid and user_id = auth.uid();
  else
    insert into story_votes values (sid, auth.uid());
  end if;
  select count(*) into c from story_votes where story_id = sid;
  update stories set upvotes = c where id = sid and status = 'live';
  return c;
end $$;

-- DPDP Act: data export and account deletion.
create function public.export_my_data() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'profile', (select to_jsonb(p) from profiles p where p.id = auth.uid()),
    'lifestyle', (select to_jsonb(l) from lifestyle l where l.user_id = auth.uid()),
    'dealbreakers', (select coalesce(jsonb_agg(field), '[]') from dealbreakers where user_id = auth.uid()),
    'health_note', (select to_jsonb(h) from health_notes h where h.user_id = auth.uid()),
    'likes_sent', (select coalesce(jsonb_agg(to_jsonb(k)), '[]') from likes k where k.from_user = auth.uid()),
    'matches', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from matches m where auth.uid() in (m.user_a, m.user_b)),
    'messages_sent', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from messages x where x.sender = auth.uid()),
    'listings', (select coalesce(jsonb_agg(to_jsonb(li)), '[]') from listings li where li.owner_id = auth.uid()),
    'consents', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from consents c where c.user_id = auth.uid())
  );
$$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  delete from auth.users where id = auth.uid();   -- everything else cascades
end $$;

-- ============ ROW LEVEL SECURITY ============
alter table public.profiles enable row level security;
alter table public.lifestyle enable row level security;
alter table public.dealbreakers enable row level security;
alter table public.health_notes enable row level security;
alter table public.consents enable row level security;
alter table public.likes enable row level security;
alter table public.matches enable row level security;
alter table public.ladder_votes enable row level security;
alter table public.messages enable row level security;
alter table public.house_rules enable row level security;
alter table public.listings enable row level security;
alter table public.payments enable row level security;
alter table public.subscriptions enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.stories enable row level security;
alter table public.story_votes enable row level security;

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or (not hidden and not is_blocked(auth.uid(), id)));
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid());

create policy lifestyle_read on public.lifestyle for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from profiles p where p.id = user_id and not p.hidden and not is_blocked(auth.uid(), p.id)));
create policy lifestyle_write on public.lifestyle for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy dealbreakers_own on public.dealbreakers for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy health_owner on public.health_notes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy health_shared on public.health_notes for select to authenticated
  using (enabled and ((visibility = 'all' and not is_blocked(auth.uid(), user_id))
                   or (visibility = 'match' and in_match(auth.uid(), user_id))));

create policy consents_own on public.consents for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy likes_insert on public.likes for insert to authenticated with check (from_user = auth.uid());
create policy likes_read_sent on public.likes for select to authenticated using (from_user = auth.uid());
create policy likes_read_received_plus on public.likes for select to authenticated
  using (to_user = auth.uid() and kind = 'like'
         and exists (select 1 from subscriptions s where s.user_id = auth.uid() and s.plus_until > now()));

create policy matches_read on public.matches for select to authenticated
  using (auth.uid() in (user_a, user_b));
create policy ladder_votes_read on public.ladder_votes for select to authenticated
  using (user_id = auth.uid());

create policy messages_read on public.messages for select to authenticated
  using (exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)));
create policy messages_insert on public.messages for insert to authenticated
  with check (sender = auth.uid()
    and exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b))
    and (image_path is null or exists (select 1 from matches m where m.id = match_id and m.photos_agreed)));

create policy house_rules_party on public.house_rules for all to authenticated
  using (exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)))
  with check (exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)));

create policy listings_read on public.listings for select to authenticated
  using (owner_id = auth.uid() or (verified and expires_at > now() and not is_blocked(auth.uid(), owner_id)));
create policy listings_insert on public.listings for insert to authenticated with check (owner_id = auth.uid());
create policy listings_update on public.listings for update to authenticated using (owner_id = auth.uid());
create policy listings_delete on public.listings for delete to authenticated using (owner_id = auth.uid());

create policy payments_read on public.payments for select to authenticated using (user_id = auth.uid());
create policy subscriptions_read on public.subscriptions for select to authenticated using (user_id = auth.uid());

create policy blocks_own on public.blocks for all to authenticated
  using (blocker = auth.uid()) with check (blocker = auth.uid());
create policy reports_insert on public.reports for insert to authenticated with check (reporter = auth.uid());

create policy stories_insert on public.stories for insert to authenticated with check (author = auth.uid());
create policy stories_read_own on public.stories for select to authenticated using (author = auth.uid());

-- ============ COLUMN LOCKS (users cannot grant themselves badges, paid status or moderation) ============
revoke all on all tables in schema public from anon;
revoke insert, update on public.profiles from authenticated;
grant insert (id, name, age, gender, who, occupation, city, localities, budget_min, budget_max, move_in,
              lease_months, languages, bio, about, photo_paths, women_only, hidden) on public.profiles to authenticated;
grant update (name, age, gender, who, occupation, city, localities, budget_min, budget_max, move_in,
              lease_months, languages, bio, about, photo_paths, women_only, hidden) on public.profiles to authenticated;

revoke insert, update on public.listings from authenticated;
grant insert (owner_id, city, locality, title, rent, deposit, furnishing, amenities, available_from,
              flatmates, photo_paths, proof_geotag, proof_owner) on public.listings to authenticated;
grant update (city, locality, title, rent, deposit, furnishing, amenities, available_from,
              flatmates, photo_paths, proof_geotag, proof_owner) on public.listings to authenticated;

revoke insert, update, delete on public.payments, public.subscriptions, public.matches, public.ladder_votes from authenticated;
revoke insert, update on public.stories from authenticated;
grant insert (author, text, category) on public.stories to authenticated;
grant select on public.story_feed to authenticated;

grant execute on function public.eligible_candidates(int), public.vote_ladder(uuid), public.agree_photos(uuid),
  public.vote_story(uuid), public.export_my_data(), public.delete_my_account() to authenticated;

-- ============ STORAGE ============
insert into storage.buckets (id, name, public) values
  ('profile-photos', 'profile-photos', false),
  ('listing-photos', 'listing-photos', true),
  ('chat-photos', 'chat-photos', false)
on conflict do nothing;

-- Files go in a folder named after the user id (profile and listing photos) or the match id (chat photos).
create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('profile-photos', 'listing-photos') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "manage own files" on storage.objects for delete to authenticated
  using (bucket_id in ('profile-photos', 'listing-photos') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "profile photos for signed-in users" on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos');
create policy "listing photos for everyone" on storage.objects for select
  using (bucket_id = 'listing-photos');
create policy "chat photos upload (after both agree)" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-photos' and exists (
    select 1 from public.matches m
    where m.id::text = (storage.foldername(name))[1] and auth.uid() in (m.user_a, m.user_b) and m.photos_agreed));
create policy "chat photos read (match only)" on storage.objects for select to authenticated
  using (bucket_id = 'chat-photos' and exists (
    select 1 from public.matches m
    where m.id::text = (storage.foldername(name))[1] and auth.uid() in (m.user_a, m.user_b)));

-- Live chat
alter publication supabase_realtime add table public.messages;
