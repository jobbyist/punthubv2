-- The waiting-list table was created without table privileges for the server or admins, so every sign-up failed.
grant select, insert, update, delete on public.npi_waitlist to service_role;
grant select on public.npi_waitlist to authenticated; -- rows are still admin only (npi_waitlist_admin_read)
