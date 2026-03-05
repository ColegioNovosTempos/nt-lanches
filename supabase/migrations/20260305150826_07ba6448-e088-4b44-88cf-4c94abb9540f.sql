
-- Employees table
CREATE TABLE public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  registration TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL DEFAULT 'Geral',
  qr_code TEXT NOT NULL,
  can_withdraw BOOLEAN NOT NULL DEFAULT true,
  allowed_periods TEXT[] NOT NULL DEFAULT ARRAY['morning', 'afternoon'],
  max_withdrawals_per_day INTEGER,
  special_schedule_start TEXT,
  special_schedule_end TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Withdrawals table
CREATE TABLE public.withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  employee_name TEXT NOT NULL,
  employee_registration TEXT NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('bebida', 'comestivel', 'completo')),
  period TEXT NOT NULL CHECK (period IN ('morning', 'afternoon')),
  date TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- System settings (single row)
CREATE TABLE public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  morning_start TEXT NOT NULL DEFAULT '06:00',
  morning_end TEXT NOT NULL DEFAULT '12:00',
  afternoon_start TEXT NOT NULL DEFAULT '12:00',
  afternoon_end TEXT NOT NULL DEFAULT '18:00',
  admin_pin TEXT NOT NULL DEFAULT '1998',
  block_after_withdrawal BOOLEAN NOT NULL DEFAULT true,
  max_withdrawals_per_day INTEGER NOT NULL DEFAULT 2,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Insert default settings
INSERT INTO public.system_settings (id) VALUES (gen_random_uuid());

-- Enable RLS but allow all access (kiosk app, no auth)
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Public access policies (no auth required for kiosk)
CREATE POLICY "Allow all access to employees" ON public.employees FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to withdrawals" ON public.withdrawals FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to system_settings" ON public.system_settings FOR ALL USING (true) WITH CHECK (true);

-- Indexes
CREATE INDEX idx_withdrawals_employee_id ON public.withdrawals(employee_id);
CREATE INDEX idx_withdrawals_date ON public.withdrawals(date);
CREATE INDEX idx_employees_registration ON public.employees(registration);
