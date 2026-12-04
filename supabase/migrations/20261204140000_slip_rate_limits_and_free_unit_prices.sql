-- Firecrawl and Gemini are on free plans (owner, 4 Dec 2026): priced at zero, limited by the call caps.
insert into public.api_unit_prices (provider, usd_per_unit, note)
select p, 0, 'free plan (owner confirmed 4 Dec 2026): limited by call caps, not spend'
from unnest(array['firecrawl','gemini:gemini-3.8-flash','gemini:gemini-3.6-flash','gemini:gemini-3.5-flash',
                  'gemini:gemini-3.5-flash-lite','gemini:gemini-3.1-flash-lite']) as p
on conflict (provider) do nothing;
delete from public.api_provider_backoff where scope_key like 'firecrawl%' or scope_key like 'gemini:%';

-- Betting slip converter rate limits. slip_parses now records every conversion; earlier rows were all AI reads.
alter table public.slip_parses add column if not exists used_ai boolean not null default true;

create or replace function public.claim_slip_conversion(
  p_user uuid, p_source text, p_chars integer, p_per_minute integer, p_per_day integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_minute integer; v_day integer; v_ai integer; v_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('slip_convert:' || p_user::text));
  select count(*) filter (where created_at > now() - interval '1 minute'), count(*),
         count(*) filter (where used_ai)
    into v_minute, v_day, v_ai
    from public.slip_parses where user_id = p_user and created_at > now() - interval '24 hours';
  if v_minute >= p_per_minute then
    return jsonb_build_object('id', null, 'reason', 'slow_down', 'ai_used', v_ai);
  end if;
  if v_day >= p_per_day then
    return jsonb_build_object('id', null, 'reason', 'daily_limit', 'ai_used', v_ai);
  end if;
  insert into public.slip_parses (user_id, source, chars, ok, used_ai)
  values (p_user, p_source, p_chars, true, false) returning id into v_id;
  return jsonb_build_object('id', v_id, 'reason', null, 'ai_used', v_ai);
end $$;

create or replace function public.claim_slip_ai_read(p_user uuid, p_id bigint, p_ai_per_day integer)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('slip_convert:' || p_user::text));
  if (select count(*) from public.slip_parses
       where user_id = p_user and used_ai and created_at > now() - interval '24 hours') >= p_ai_per_day then
    return false;
  end if;
  update public.slip_parses set used_ai = true, ok = false where id = p_id and user_id = p_user;
  return found;
end $$;

revoke all on function public.claim_slip_conversion(uuid, text, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.claim_slip_ai_read(uuid, bigint, integer) from public, anon, authenticated;
grant execute on function public.claim_slip_conversion(uuid, text, integer, integer, integer) to service_role;
grant execute on function public.claim_slip_ai_read(uuid, bigint, integer) to service_role;
