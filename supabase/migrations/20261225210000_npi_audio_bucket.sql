-- NO PUNT INTENDED. narration (owner, 25 Dec 2026): the ElevenLabs recordings in Kim's voice live in Puntr's own
-- public bucket, so the "Listen to this" player streams them from npi_issues.audio_url. MP3 only, 30 MB a file.
-- Only the service role writes here; anyone can listen, as with the issue pages themselves.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('npi-audio', 'npi-audio', true, 31457280, array['audio/mpeg'])
on conflict (id) do update set public = true, file_size_limit = 31457280, allowed_mime_types = array['audio/mpeg'];
