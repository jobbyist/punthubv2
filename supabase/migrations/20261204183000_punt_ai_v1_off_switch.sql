-- PUNT AI v1 off switch. Stays 'false' until the owner switches it on; admins can test meanwhile.
insert into public.app_settings (key, value) values ('punt_ai_enabled', 'false') on conflict (key) do nothing;
grant select on public.responsible_play_restrictions to service_role;
