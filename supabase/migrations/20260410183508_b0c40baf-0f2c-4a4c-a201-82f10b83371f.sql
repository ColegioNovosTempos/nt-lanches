
CREATE OR REPLACE FUNCTION public.withdrawal_date(ts timestamptz)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$ SELECT (ts AT TIME ZONE 'America/Sao_Paulo')::date $$;
