-- Apply only after confirming public.public_form_submissions in the intended project.
-- No existing rows are changed. This registry is accessible only to the backend.
begin;
create table if not exists public.estimation_intake_keys (
  request_key uuid primary key,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  submission_ref text not null,
  first_seen_at timestamptz not null default now()
);
create index if not exists estimation_intake_fingerprint_recent_idx
  on public.estimation_intake_keys (fingerprint, first_seen_at desc);
alter table public.estimation_intake_keys enable row level security;
revoke all on table public.estimation_intake_keys from public, anon, authenticated;
grant select, insert on table public.estimation_intake_keys to service_role;

-- Atomically reserve the canonical submission and the right to sync it once.
-- A replay returns the original reference, never creates a second row,
-- never overwrites the original attribution, and never re-sends the webhook.
-- The short exact-match window catches duplicate submissions with a new UUID.
create or replace function public.reserve_estimation_intake_v1(
  p_request_key uuid, p_fingerprint text, p_source text,
  p_contact_name text, p_phone text, p_email text, p_payload jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $fn$
declare
  v_key public.estimation_intake_keys%rowtype;
  v_ref text;
  v_first_seen timestamptz;
  v_stored public.public_form_submissions%rowtype;
begin
  if p_request_key is null or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
     or p_payload is null or p_source is null then
    raise exception 'Invalid estimation reservation' using errcode='22023';
  end if;

  -- Both a stable key and an equivalent fresh request are serialized.
  perform pg_advisory_xact_lock(hashtextextended('estimation:key:' || p_request_key::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('estimation:match:' || p_fingerprint, 0));

  select * into v_key from public.estimation_intake_keys where request_key=p_request_key;
  if found then
    if v_key.fingerprint <> p_fingerprint then
      return jsonb_build_object('conflict', true);
    end if;
    v_ref := v_key.submission_ref;
  else
    select submission_ref, first_seen_at into v_ref, v_first_seen
      from public.estimation_intake_keys
      where fingerprint=p_fingerprint and first_seen_at >= now() - interval '30 minutes'
      order by first_seen_at asc, request_key asc limit 1;
    if found then
      -- Alias a new random token to the original record without extending the window.
      insert into public.estimation_intake_keys(request_key,fingerprint,submission_ref,first_seen_at)
        values(p_request_key,p_fingerprint,v_ref,v_first_seen);
    else
      insert into public.public_form_submissions(kind,source,contact_name,phone,email,payload)
        values('estimation_request',p_source,p_contact_name,p_phone,p_email,p_payload)
        returning * into v_stored;
      insert into public.estimation_intake_keys(request_key,fingerprint,submission_ref)
        values(p_request_key,p_fingerprint,v_stored.id::text);
      return jsonb_build_object('dispatch_sheet',true,'stored',to_jsonb(v_stored));
    end if;
  end if;

  select * into v_stored from public.public_form_submissions
    where id::text=v_ref and kind='estimation_request';
  if not found then
    -- Do not recreate a deleted or missing record on uncertain replay.
    raise exception 'Estimation reference unavailable' using errcode='P0002';
  end if;
  return jsonb_build_object('dispatch_sheet',false,'stored',to_jsonb(v_stored));
end;
$fn$;
revoke all on function public.reserve_estimation_intake_v1(uuid,text,text,text,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.reserve_estimation_intake_v1(uuid,text,text,text,text,text,jsonb)
  to service_role;
commit;
