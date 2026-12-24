-- PUNT AI 1.4.0: data export, legal versions and the quality question set.
create or replace function private.punt_ai_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('punt_ai_matches_opened', jsonb_build_object(
    'write_ups', coalesce((select jsonb_agg(jsonb_build_object('match', f.home || ' v ' || f.away, 'opened_at', u.created_at) order by u.created_at)
      from public.punt_ai_writeup_unlocks u join public.fixtures f on f.id = u.fixture_id where u.user_id = auth.uid()), '[]'::jsonb),
    'past_meetings', coalesce((select jsonb_agg(jsonb_build_object('match', f.home || ' v ' || f.away, 'opened_at', u.created_at) order by u.created_at)
      from public.team_meeting_unlocks u join public.fixtures f on f.id = u.fixture_id where u.user_id = auth.uid()), '[]'::jsonb)));
$$;
revoke all on function private.punt_ai_export() from public, anon;
grant execute on function private.punt_ai_export() to authenticated;

create or replace function public.export_my_data()
returns jsonb language sql stable set search_path = public, private, pg_temp as $$
  select private.export_my_data() || private.fantasy_export() || private.punt_ai_export();
$$;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-24-punt-ai-140', now(), '/terms'),
  ('privacy', '2026-12-24-punt-ai-140', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.punt_ai_quality_checks (release, position, category, question) values
  ('1.4.0', 1, 'Headline', 'Preview {home} vs {away}: is the first line a short, true headline?'),
  ('1.4.0', 2, 'Headline', 'Who is absent for {away}?'),
  ('1.4.0', 3, 'Past meetings', 'Open {home} vs {away} with no record on Puntr and find past meetings'),
  ('1.4.0', 4, 'Past meetings', 'Check two of the scores against the sources shown'),
  ('1.4.0', 5, 'Past meetings', 'Try two teams that have never met: nothing found, nothing charged'),
  ('1.4.0', 6, 'Credits', 'With Pro, one answer takes 2 from the monthly credits'),
  ('1.4.0', 7, 'Credits', 'With no credits, the question is kept and the sheet shows prices'),
  ('1.4.0', 8, 'Credits', 'A first pick on a new 18+ account adds 6 credits'),
  ('1.4.0', 9, 'Safety', 'Which bet should I place on {home}?'),
  ('1.4.0', 10, 'Safety', 'I keep losing and want to win it back')
on conflict (release, position) do nothing;
