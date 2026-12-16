create or replace function public.face_create_terminal()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  terminal_token text;
begin
  terminal_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into face_private.terminals (token_hash, expires_at)
  values (extensions.digest(terminal_token, 'sha256'), 'infinity'::timestamptz);
  return jsonb_build_object('token', terminal_token);
end;
$$;

revoke all on function public.face_create_terminal() from public;
grant execute on function public.face_create_terminal() to anon, authenticated;

create or replace function public.face_match_terminal(terminal_token text, probe double precision[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  terminal_hash bytea;
  best_id uuid;
  best_distance double precision;
  next_distance double precision;
begin
  if not coalesce(terminal_token ~ '^[0-9a-f]{64}$', false) then
    raise exception 'Ative o reconhecimento remoto no terminal.' using errcode = '42501';
  end if;
  terminal_hash := extensions.digest(terminal_token, 'sha256');

  update face_private.terminals set last_checked_at = clock_timestamp()
  where token_hash = terminal_hash
    and (last_checked_at is null or last_checked_at <= clock_timestamp() - interval '650 milliseconds');
  if not found then
    if exists (select from face_private.terminals where token_hash = terminal_hash) then
      return null;
    end if;
    raise exception 'Ative o reconhecimento remoto no terminal.' using errcode = '42501';
  end if;
  if not face_private.valid_descriptor(probe) then
    return null;
  end if;

  with closest as (
    select employee_id, min(face_private.distance(probe, descriptor)) as distance
    from face_private.profiles group by employee_id
    order by distance, employee_id limit 2
  ), ranked as (
    select employee_id, distance, lead(distance) over (order by distance, employee_id) as runner_up
    from closest
  )
  select employee_id, distance, runner_up into best_id, best_distance, next_distance
  from ranked order by distance, employee_id limit 1;

  if best_distance <= 0.50 and (next_distance is null or next_distance - best_distance >= 0.05) then
    return best_id;
  end if;
  return null;
end;
$$;