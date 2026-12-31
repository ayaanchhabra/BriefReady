-- Safe to run more than once. Run 001_sessions.sql first.

-- Only these three functions can be called from the website. The table itself stays closed.
revoke all on table public.sessions from public, anon, authenticated;
revoke execute on function public.create_session(jsonb, jsonb) from public;
revoke execute on function public.view_session(uuid) from public;
revoke execute on function public.submit_client(uuid, jsonb) from public;

-- Expired answers are deleted each time someone starts a new session.
create or replace function public.create_session(p_scenarios jsonb, p_answers jsonb)
returns json language sql security definer set search_path = '' as $$
  delete from public.sessions where expires_at < now();
  insert into public.sessions (scenarios, freelancer_answers) values (p_scenarios, p_answers)
  returning json_build_object('owner', owner_token, 'client', client_token);
$$;

grant execute on function public.create_session(jsonb, jsonb) to anon, authenticated;
grant execute on function public.view_session(uuid) to anon, authenticated;
grant execute on function public.submit_client(uuid, jsonb) to anon, authenticated;
