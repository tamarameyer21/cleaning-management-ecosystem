CREATE TABLE IF NOT EXISTS public.kv_store_fbe2fd26 (
  key TEXT PRIMARY KEY NOT NULL,
  value JSONB NOT NULL
);

ALTER TABLE public.kv_store_fbe2fd26 ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.kv_store_fbe2fd26 FROM anon, authenticated;

COMMENT ON TABLE public.kv_store_fbe2fd26 IS
  'Private server-only key-value storage for Cleaning Management Ecosystem workspace data. Accessed only by Edge Function using service role.';
