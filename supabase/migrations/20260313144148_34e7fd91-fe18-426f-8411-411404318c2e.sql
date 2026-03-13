-- Índices para acelerar consultas filtradas por unidade
CREATE INDEX IF NOT EXISTS idx_withdrawals_unit ON public.withdrawals (unit);
CREATE INDEX IF NOT EXISTS idx_withdrawals_unit_date ON public.withdrawals (unit, date DESC);
CREATE INDEX IF NOT EXISTS idx_employees_unit ON public.employees (unit);