ALTER TABLE public.withdrawals DROP CONSTRAINT withdrawals_employee_id_fkey;

-- Existing employee validation is enforced by enforce_employee_withdrawal_status.
-- Historical employee identity is retained in the withdrawal's snapshot fields.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.withdrawals'::regclass AND tgname = 'enforce_employee_withdrawal_status' AND tgenabled = 'O') THEN
    RAISE EXCEPTION 'A validação de funcionário precisa estar ativa antes de preservar históricos independentes.';
  END IF;
END $$;