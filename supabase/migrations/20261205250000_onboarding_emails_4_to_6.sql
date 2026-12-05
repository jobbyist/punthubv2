-- Three more marketing onboarding emails. Every row starts as a draft; nothing sends until an admin switches it on.
alter table public.marketing_email_campaigns drop constraint if exists marketing_email_campaigns_automation_key_check;
alter table public.marketing_email_campaigns add constraint marketing_email_campaigns_automation_key_check
  check (automation_key in ('finish_signup', 'first_pick', 'follow_teams', 'matchday_habit', 'try_tools', 'your_record'));

insert into public.marketing_email_campaigns
  (name, kind, audience, provider, status, automation_key, subject, heading, content, cta_label, cta_url)
values
  ('Onboarding 4: matchday habit', 'marketing', 'all', 'brevo', 'draft', 'matchday_habit',
   'This week''s fixtures are waiting for your call', 'Make matchday yours',
   E'Football keeps coming, and every match is a chance to test your read.\n\nPick the games you know best and make your call before kick-off. It is time-stamped and graded after the final whistle. Picks are free.\n\nPast results never predict future ones.',
   'See the fixtures', 'https://puntr.co.za/predictions?utm_source=email&utm_medium=lifecycle&utm_campaign=matchday_habit'),
  ('Onboarding 5: the toolkit', 'marketing', 'all', 'brevo', 'draft', 'try_tools',
   'Meet the Puntr toolkit', 'Read the game, then make your call',
   E'Puntr has tools to help you think a match through: the PUNT AI football assistant and the Betting Slip Converter.\n\nSome features use Puntr Pro or credits, and the price is shown before anything is used. Puntr never places bets. AI answers can be wrong, so check them.',
   'Open the tools', 'https://puntr.co.za/tools?utm_source=email&utm_medium=lifecycle&utm_campaign=try_tools'),
  ('Onboarding 6: your record', 'marketing', 'all', 'brevo', 'draft', 'your_record',
   'Your public record has started', 'See how your calls compare',
   E'Your picks build a public record: every call, graded after the final whistle, the hits and the misses.\n\nSee where you stand on the leaderboards and follow members whose reading of the game interests you.\n\nPast results never predict future ones.',
   'View the leaderboards', 'https://puntr.co.za/leaderboards?utm_source=email&utm_medium=lifecycle&utm_campaign=your_record')
on conflict (automation_key) do nothing;
