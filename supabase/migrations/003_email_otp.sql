create table if not exists public.email_otp_challenges (
  firebase_uid text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts smallint not null default 0 check (attempts between 0 and 5),
  last_sent_at timestamptz not null default now()
);

alter table public.email_otp_challenges enable row level security;
revoke all on table public.email_otp_challenges from public, anon, authenticated;
grant select, insert, update, delete on table public.email_otp_challenges to service_role;

create or replace function public.issue_email_otp_challenge(
  p_firebase_uid text,
  p_code_hash text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  issued boolean;
begin
  insert into public.email_otp_challenges (firebase_uid, code_hash, expires_at, attempts, last_sent_at)
  values (p_firebase_uid, p_code_hash, now() + interval '10 minutes', 0, now())
  on conflict (firebase_uid) do update
    set code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        last_sent_at = excluded.last_sent_at
    where public.email_otp_challenges.last_sent_at <= now() - interval '60 seconds'
  returning true into issued;

  return coalesce(issued, false);
end;
$$;

create or replace function public.verify_email_otp_challenge(
  p_firebase_uid text,
  p_code_hash text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  challenge public.email_otp_challenges%rowtype;
begin
  select * into challenge
  from public.email_otp_challenges
  where firebase_uid = p_firebase_uid
  for update;

  if not found then
    return 'missing';
  end if;

  if challenge.expires_at <= now() then
    delete from public.email_otp_challenges where firebase_uid = p_firebase_uid;
    return 'expired';
  end if;

  if challenge.attempts >= 5 then
    return 'locked';
  end if;

  if challenge.code_hash = p_code_hash then
    delete from public.email_otp_challenges where firebase_uid = p_firebase_uid;
    return 'verified';
  end if;

  update public.email_otp_challenges
  set attempts = attempts + 1
  where firebase_uid = p_firebase_uid;

  if challenge.attempts + 1 >= 5 then
    return 'locked';
  end if;

  return 'invalid';
end;
$$;

create or replace function public.clear_email_otp_challenge(p_firebase_uid text)
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  delete from public.email_otp_challenges where firebase_uid = p_firebase_uid;
$$;

revoke all on function public.issue_email_otp_challenge(text, text) from public, anon, authenticated;
revoke all on function public.verify_email_otp_challenge(text, text) from public, anon, authenticated;
revoke all on function public.clear_email_otp_challenge(text) from public, anon, authenticated;
grant execute on function public.issue_email_otp_challenge(text, text) to service_role;
grant execute on function public.verify_email_otp_challenge(text, text) to service_role;
grant execute on function public.clear_email_otp_challenge(text) to service_role;
