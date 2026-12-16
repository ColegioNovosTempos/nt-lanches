create or replace function public.face_create_terminal()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  terminal_token text;
  expiry timestamptz;
begin
  terminal_token := encode(extensions.gen_random_bytes(32), 'hex');
  expiry := clock_timestamp() + interval '30 days';
  delete from face_private.terminals where expires_at <= clock_timestamp();
  insert into face_private.terminals (token_hash, expires_at)
  values (extensions.digest(terminal_token, 'sha256'), expiry);
  return jsonb_build_object('token', terminal_token, 'expiresAt', expiry);
end;
$$;

revoke all on function public.face_create_terminal() from public;
grant execute on function public.face_create_terminal() to anon, authenticated;