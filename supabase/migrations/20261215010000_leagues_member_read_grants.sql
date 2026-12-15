-- /leagues failed with "Something went wrong": authenticated had no SELECT on leagues and league_members.
-- RLS (leagues_member_read, members_read) still limits every row to the member's own leagues.
grant select on public.leagues, public.league_members to authenticated;
grant all on public.leagues, public.league_members to service_role;
