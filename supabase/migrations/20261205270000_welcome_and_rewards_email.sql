-- New welcome email and a rewards onboarding email (owner approval of screenshots before this is applied).
alter table public.marketing_email_campaigns drop constraint if exists marketing_email_campaigns_automation_key_check;
alter table public.marketing_email_campaigns add constraint marketing_email_campaigns_automation_key_check
  check (automation_key in ('finish_signup', 'first_pick', 'follow_teams', 'rewards_guide', 'matchday_habit', 'try_tools', 'your_record'));

insert into public.marketing_email_campaigns
  (name, kind, audience, provider, status, automation_key, subject, heading, content, cta_label, cta_url)
values
  ('Onboarding 7: leaderboard, PuntPoints and rewards', 'marketing', 'all', 'brevo', 'draft', 'rewards_guide',
   'Climb the leaderboard and earn PuntPoints', 'Climb, earn, redeem',
   E'Your record and your PuntPoints grow side by side. Here is how both work.\n\nClimbing the leaderboard: the weekly board ranks tipsters on units, then ROI, from picks locked at kick-off and graded automatically. You are ranked once you have 10 settled picks at odds of 1.50 or more in the week. PuntPoints never change your ranking.\n\nEarning PuntPoints: 10 for confirming your email, 20 for your first pick, and 5 to 10 for each pick: 2 when you lock it and 3 to 8 when it settles, with more for the biggest fixtures (up to 10 picks a day). When a friend joins through your invite and posts a first pick, you both earn 25 after 7 days (up to 20 invites a month for you). Points come from taking part, never from winning or spending.\n\nRedeeming rewards: visit the Rewards page to exchange points for vouchers, Puntr credits and Puntr Pro passes, starting at 1,500 PuntPoints. You need to be 18 or older with a confirmed email and verified identity, and not on a break. We review each request before sending it. PuntPoints have no cash value, and rewards are subject to availability and terms.',
   'See your rewards', 'https://puntr.co.za/rewards?utm_source=email&utm_medium=lifecycle&utm_campaign=rewards_guide')
on conflict (automation_key) do nothing;

-- The welcome email resumes, only for confirmed, 18+ members who opted in.
create or replace function public.founding_welcome_recipients()
returns table(recipient_email text, recipient_name text)
language sql stable security definer set search_path to 'public', 'auth', 'pg_temp' as $$
  select lower(u.email), coalesce(nullif(p.display_name, ''), p.username::text)
  from public.profiles p join auth.users u on u.id = p.id
  where p.role <> 'admin'
    and p.marketing_opt_in and p.is_18_attested and not p.is_banned and not p.is_ai_participant
    and u.email is not null and u.email_confirmed_at is not null
    and not exists (select 1 from public.waitlist_unsubscribes w where w.email = lower(u.email))
    and not exists (select 1 from public.privacy_requests r where lower(r.email) = lower(u.email))
    and not exists (select 1 from public.founding_welcome_sends s where s.email = lower(u.email) and s.status = 'sent');
$$;
revoke all on function public.founding_welcome_recipients() from public, anon, authenticated;
grant execute on function public.founding_welcome_recipients() to service_role;

select cron.schedule('founding-welcome', '*/10 6-17 * * *', $$select public.invoke_cron('/api/cron/founding-welcome')$$);
