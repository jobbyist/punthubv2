-- Restore grants required by SECURITY INVOKER public RPC shims.
-- The private schema remains non-exposed through PostgREST; this restores SQL schema USAGE only.
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;
