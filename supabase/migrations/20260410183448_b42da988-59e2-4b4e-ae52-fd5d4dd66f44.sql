
-- Step 1: Create immutable function for date extraction
CREATE OR REPLACE FUNCTION public.withdrawal_date(ts timestamptz)
RETURNS date
LANGUAGE sql
IMMUTABLE
AS $$ SELECT (ts AT TIME ZONE 'America/Sao_Paulo')::date $$;

-- Step 2: Remove duplicates, keeping the earliest record per group
DELETE FROM public.withdrawals w
WHERE w.id NOT IN (
  SELECT DISTINCT ON (employee_id, unit, period, public.withdrawal_date(date)) id
  FROM public.withdrawals
  ORDER BY employee_id, unit, period, public.withdrawal_date(date), date ASC
);

-- Step 3: Create unique index to prevent future duplicates
CREATE UNIQUE INDEX idx_withdrawals_unique_per_period
ON public.withdrawals (employee_id, unit, period, public.withdrawal_date(date));
