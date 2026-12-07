-- Add idempotency for public form submissions.
alter table public.contact_messages
  add column if not exists submission_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'contact_messages_submission_id_key'
      and conrelid = 'public.contact_messages'::pg_catalog.regclass
  ) then
    alter table public.contact_messages
      add constraint contact_messages_submission_id_key unique (submission_id);
  end if;
end;
$$;

-- Private rate-limit state used only by the public Edge Function.
create table if not exists public.contact_submission_limits (
  fingerprint text primary key,
  window_started_at timestamptz not null,
  submission_count integer not null check (submission_count >= 0)
);

alter table public.contact_submission_limits enable row level security;
revoke all on public.contact_submission_limits from public, anon, authenticated;
grant select, insert, update, delete on public.contact_submission_limits to service_role;

create or replace function public.consume_contact_rate_limit(
  p_fingerprint text,
  p_limit integer default 5,
  p_window_seconds integer default 3600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_allowed boolean;
begin
  if p_fingerprint is null or length(p_fingerprint) <> 64
     or p_limit < 1 or p_limit > 100
     or p_window_seconds < 60 or p_window_seconds > 86400 then
    return false;
  end if;

  delete from public.contact_submission_limits
  where window_started_at < pg_catalog.now() - interval '2 days';

  insert into public.contact_submission_limits as existing (
    fingerprint,
    window_started_at,
    submission_count
  ) values (
    p_fingerprint,
    pg_catalog.now(),
    1
  )
  on conflict (fingerprint) do update
  set window_started_at = case
        when existing.window_started_at <= pg_catalog.now() - pg_catalog.make_interval(secs => p_window_seconds)
          then pg_catalog.now()
        else existing.window_started_at
      end,
      submission_count = case
        when existing.window_started_at <= pg_catalog.now() - pg_catalog.make_interval(secs => p_window_seconds)
          then 1
        else existing.submission_count + 1
      end
  returning submission_count <= p_limit into v_allowed;

  return v_allowed;
end;
$$;

revoke execute on function public.consume_contact_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_contact_rate_limit(text, integer, integer) to service_role;

-- Remove messages 12 months after their last recorded activity.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create or replace function public.purge_contact_retention()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.contact_messages
  where updated_at < pg_catalog.now() - interval '12 months';

  delete from public.contact_submission_limits
  where window_started_at < pg_catalog.now() - interval '2 days';
end;
$$;

revoke execute on function public.purge_contact_retention() from public, anon, authenticated, service_role;
grant execute on function public.purge_contact_retention() to postgres;

select cron.schedule(
  'delete-expired-contact-messages',
  '17 3 * * *',
  'select public.purge_contact_retention();'
)
where not exists (
  select 1 from cron.job where jobname = 'delete-expired-contact-messages'
);
