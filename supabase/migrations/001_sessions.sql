create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  owner_token uuid not null unique default gen_random_uuid(),
  client_token uuid not null unique default gen_random_uuid(),
  scenarios jsonb not null check (length(scenarios::text) < 20000),
  freelancer_answers jsonb not null check (length(freelancer_answers::text) < 10000),
  client_answers jsonb check (length(client_answers::text) < 10000),
  expires_at timestamptz not null default now() + interval '7 days'
);
-- No policies: nobody can read or change the table directly. Only the functions below can.
alter table public.sessions enable row level security;

create function public.create_session(p_scenarios jsonb, p_answers jsonb)
returns json language sql security definer set search_path = '' as $$
  insert into public.sessions (scenarios, freelancer_answers) values (p_scenarios, p_answers)
  returning json_build_object('owner', owner_token, 'client', client_token);
$$;

-- Freelancer's answers are returned to the client only after the client has submitted.
create function public.view_session(p_token uuid)
returns json language sql security definer set search_path = '' as $$
  select json_build_object(
    'role', case when owner_token = p_token then 'freelancer' else 'client' end,
    'scenarios', scenarios,
    'freelancer', case when owner_token = p_token or client_answers is not null then freelancer_answers end,
    'client', client_answers)
  from public.sessions
  where (owner_token = p_token or client_token = p_token) and expires_at > now();
$$;

-- The client can answer once.
create function public.submit_client(p_token uuid, p_answers jsonb)
returns boolean language sql security definer set search_path = '' as $$
  with done as (
    update public.sessions set client_answers = p_answers
    where client_token = p_token and client_answers is null and expires_at > now() and p_answers is not null
    returning 1)
  select exists (select 1 from done);
$$;
