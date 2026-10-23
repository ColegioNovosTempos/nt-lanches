CREATE OR REPLACE FUNCTION public.enforce_employee_withdrawal_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE allowed boolean;
BEGIN
  SELECT can_withdraw INTO allowed FROM public.employees WHERE id = NEW.employee_id FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Funcionário não encontrado. Atualize a lista e tente novamente.' USING ERRCODE = 'P0001';
  END IF;
  IF allowed IS NOT TRUE THEN
    RAISE EXCEPTION 'Este funcionário está bloqueado para retiradas.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_employee_withdrawal_status() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_employee_withdrawal_status
BEFORE INSERT ON public.withdrawals
FOR EACH ROW EXECUTE FUNCTION public.enforce_employee_withdrawal_status();

-- Verify both units with temporary fixtures; the exception rolls back every fixture.
DO $$
DECLARE test_employee uuid; target_unit text; blocked_ok boolean;
BEGIN
  BEGIN
    INSERT INTO public.employees(name, registration, qr_code, can_withdraw)
    VALUES ('Verificação temporária de bloqueio', gen_random_uuid()::text, gen_random_uuid()::text, false)
    RETURNING id INTO test_employee;
    FOREACH target_unit IN ARRAY ARRAY['Betim', 'Contagem'] LOOP
      blocked_ok := false;
      BEGIN
        INSERT INTO public.withdrawals(employee_id, employee_name, employee_registration, meal_type, period, unit, is_manual)
        VALUES (test_employee, 'Verificação temporária', 'temporario', 'completo', 'morning', target_unit, true);
      EXCEPTION WHEN SQLSTATE 'P0001' THEN
        IF SQLERRM <> 'Este funcionário está bloqueado para retiradas.' THEN RAISE; END IF;
        blocked_ok := true;
      END;
      IF NOT blocked_ok THEN RAISE EXCEPTION 'Blocked employee was allowed in %', target_unit; END IF;
    END LOOP;
    UPDATE public.employees SET can_withdraw = true WHERE id = test_employee;
    FOREACH target_unit IN ARRAY ARRAY['Betim', 'Contagem'] LOOP
      INSERT INTO public.withdrawals(employee_id, employee_name, employee_registration, meal_type, period, unit)
      VALUES (test_employee, 'Verificação temporária', 'temporario', 'completo', 'morning', target_unit);
    END LOOP;
    RAISE EXCEPTION 'Rollback verification fixtures' USING ERRCODE = 'ZX001';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
END;
$$;