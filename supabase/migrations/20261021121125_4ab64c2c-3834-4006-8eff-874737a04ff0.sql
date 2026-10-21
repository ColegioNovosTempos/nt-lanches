CREATE TABLE public.admin_sessions (
 token_hash text PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL
);
GRANT ALL ON public.admin_sessions TO service_role;
REVOKE ALL ON public.admin_sessions FROM anon, authenticated;
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;

-- Preserve the current PIN while replacing its stored representation with a hash.
UPDATE public.system_settings SET admin_pin = extensions.crypt(admin_pin, extensions.gen_salt('bf')) WHERE admin_pin NOT LIKE '$2%';
ALTER TABLE public.system_settings ALTER COLUMN admin_pin DROP DEFAULT;

CREATE FUNCTION public.has_admin_session() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.admin_sessions
  WHERE token_hash = encode(extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-admin-session', ''), 'sha256'), 'hex')
  AND expires_at > now()
 );
$$;
REVOKE ALL ON FUNCTION public.has_admin_session() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_admin_session() TO anon, authenticated, service_role;

CREATE FUNCTION public.admin_login(pin text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE secret_hash text; session_token text; expiry timestamptz;
BEGIN
 IF pin IS NULL OR pin !~ '^[0-9]{4}$' THEN RETURN NULL; END IF;
 SELECT admin_pin INTO secret_hash FROM public.system_settings ORDER BY id LIMIT 1;
 IF secret_hash IS NULL OR extensions.crypt(pin, secret_hash) <> secret_hash THEN RETURN NULL; END IF;
 session_token := encode(extensions.gen_random_bytes(32), 'hex');
 expiry := now() + interval '30 minutes';
 INSERT INTO public.admin_sessions(token_hash, expires_at) VALUES (encode(extensions.digest(session_token, 'sha256'), 'hex'), expiry);
 DELETE FROM public.admin_sessions WHERE expires_at <= now();
 RETURN jsonb_build_object('token', session_token, 'expiresAt', expiry);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_login(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_login(text) TO anon, authenticated;

CREATE FUNCTION public.admin_logout() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
 DELETE FROM public.admin_sessions WHERE token_hash = encode(extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-admin-session', ''), 'sha256'), 'hex');
END;
$$;
REVOKE ALL ON FUNCTION public.admin_logout() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_logout() TO anon, authenticated;

CREATE FUNCTION public.admin_change_pin(new_pin text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
 IF NOT public.has_admin_session() THEN RAISE EXCEPTION 'Admin authorization required' USING ERRCODE = '42501'; END IF;
 IF new_pin IS NULL OR new_pin !~ '^[0-9]{4}$' THEN RAISE EXCEPTION 'Invalid PIN' USING ERRCODE = '22023'; END IF;
 UPDATE public.system_settings SET admin_pin = extensions.crypt(new_pin, extensions.gen_salt('bf')), updated_at = now();
 -- Invalidate other sessions after a credential change, retaining the caller's authorization.
 DELETE FROM public.admin_sessions WHERE token_hash <> encode(extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-admin-session', ''), 'sha256'), 'hex');
END;
$$;
REVOKE ALL ON FUNCTION public.admin_change_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_change_pin(text) TO anon, authenticated;

DROP POLICY "Allow all access to system_settings" ON public.system_settings;
REVOKE ALL ON public.system_settings FROM anon, authenticated;
REVOKE ALL (admin_pin) ON public.system_settings FROM anon, authenticated;
GRANT SELECT (id, morning_start, morning_end, afternoon_start, afternoon_end, block_after_withdrawal, max_withdrawals_per_day, updated_at) ON public.system_settings TO anon, authenticated;
GRANT UPDATE (morning_start, morning_end, afternoon_start, afternoon_end, block_after_withdrawal, max_withdrawals_per_day, updated_at) ON public.system_settings TO anon, authenticated;
GRANT ALL ON public.system_settings TO service_role;
CREATE POLICY "Public operational settings" ON public.system_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Validated admin updates settings" ON public.system_settings FOR UPDATE TO anon, authenticated USING (public.has_admin_session()) WITH CHECK (public.has_admin_session());

DROP POLICY "Allow all access to employees" ON public.employees;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.employees TO anon, authenticated;
GRANT ALL ON public.employees TO service_role;
CREATE POLICY "Public employee lookup" ON public.employees FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Validated admin creates employees" ON public.employees FOR INSERT TO anon, authenticated WITH CHECK (public.has_admin_session());
CREATE POLICY "Validated admin updates employees" ON public.employees FOR UPDATE TO anon, authenticated USING (public.has_admin_session()) WITH CHECK (public.has_admin_session());
CREATE POLICY "Validated admin deletes employees" ON public.employees FOR DELETE TO anon, authenticated USING (public.has_admin_session());

DROP POLICY "Allow all access to withdrawals" ON public.withdrawals;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.withdrawals TO anon, authenticated;
GRANT ALL ON public.withdrawals TO service_role;
CREATE POLICY "Public withdrawal history" ON public.withdrawals FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public terminal creates withdrawals" ON public.withdrawals FOR INSERT TO anon, authenticated WITH CHECK (unit IN ('Betim', 'Contagem') AND period IN ('morning', 'afternoon') AND meal_type IN ('bebida', 'comestivel', 'completo'));
CREATE POLICY "Validated admin updates withdrawals" ON public.withdrawals FOR UPDATE TO anon, authenticated USING (public.has_admin_session()) WITH CHECK (public.has_admin_session());
CREATE POLICY "Validated admin deletes withdrawals" ON public.withdrawals FOR DELETE TO anon, authenticated USING (public.has_admin_session());