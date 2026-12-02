-- Applied to the NestMate Supabase project on 2026-11-11 (after supabase/schema.sql).
-- 1. Internal helpers move to a private schema that the API does not expose.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.is_blocked(uuid, uuid) set schema private;
alter function public.in_match(uuid, uuid) set schema private;
alter function public.hits(text, public.lifestyle) set schema private;
alter function public.on_like() set schema private;

alter function private.hits(text, public.lifestyle) set search_path = public;
alter function public.eligible_candidates(int) set search_path = public, private;

revoke all on all functions in schema private from public, anon;
grant execute on function private.is_blocked(uuid, uuid), private.in_match(uuid, uuid), private.hits(text, public.lifestyle) to authenticated;

-- 2. Public RPC functions: signed-in users only (never anonymous).
revoke execute on function public.eligible_candidates(int), public.vote_ladder(uuid), public.agree_photos(uuid),
  public.vote_story(uuid), public.export_my_data(), public.delete_my_account() from public, anon;
grant execute on function public.eligible_candidates(int), public.vote_ladder(uuid), public.agree_photos(uuid),
  public.vote_story(uuid), public.export_my_data(), public.delete_my_account() to authenticated;

-- export only reads the caller's own rows, so it does not need to bypass row-level security.
alter function public.export_my_data() security invoker;

-- 3. Story wall: hide the author with column privileges instead of a security-definer view.
alter view public.story_feed set (security_invoker = true);
revoke select on public.stories from authenticated;
grant select (id, text, category, upvotes, created_at, status) on public.stories to authenticated;
create policy stories_read_live on public.stories for select to authenticated using (status = 'live');
create policy story_votes_own on public.story_votes for select to authenticated using (user_id = auth.uid());
