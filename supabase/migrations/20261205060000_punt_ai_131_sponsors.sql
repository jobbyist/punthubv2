-- PUNT AI 1.3.1 stage 4: sponsored cards in chat, off until the owner switches them on.
insert into public.app_settings (key, value) values ('punt_ai_sponsors_enabled', 'false')
on conflict (key) do nothing;

update public.platform_implementation_tasks set status = 'completed', progress = 100, updated_at = now()
where title = 'PUNT AI 1.3.1: sponsored units in chat';
