-- Preferred bookmaker may be any directory listing (owner, 5 December 2026). The app checks the slug against the
-- directory; the database checks its shape. Two earlier values are renamed to their directory slugs.
alter table public.member_preferences drop constraint if exists member_preferences_preferred_bookmaker_check;
update public.member_preferences set preferred_bookmaker = 'sportingbet-sa' where preferred_bookmaker = 'sportingbet';
update public.member_preferences set preferred_bookmaker = 'world-sports-betting' where preferred_bookmaker = 'worldsportsbetting';
alter table public.member_preferences add constraint member_preferences_preferred_bookmaker_check
  check (preferred_bookmaker is null or preferred_bookmaker ~ '^[a-z0-9-]{2,60}$');
