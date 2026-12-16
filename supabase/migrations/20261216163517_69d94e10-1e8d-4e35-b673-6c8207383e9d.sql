alter table public.withdrawals
  add column if not exists is_facial boolean not null default false;

alter table public.withdrawals
  add constraint withdrawals_facial_or_manual_check
  check (not (is_facial and is_manual));
begin;

create schema face_private;
revoke all on schema face_private from public, anon, authenticated;

create table face_private.invites (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  token_hash bytea not null unique,
  expires_at timestamptz not null
);

create table face_private.profiles (
  employee_id uuid references public.employees(id) on delete cascade,
  sample_number smallint check (sample_number between 1 and 3),
  descriptor double precision[] not null,
  primary key (employee_id, sample_number)
);

create table face_private.terminals (
  token_hash bytea primary key,
  expires_at timestamptz not null,
  last_checked_at timestamptz
);

alter table face_private.invites enable row level security;
alter table face_private.profiles enable row level security;
alter table face_private.terminals enable row level security;
revoke all on all tables in schema face_private from public, anon, authenticated;

create function face_private.valid_descriptor(sample double precision[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    array_ndims(sample) = 1 and array_lower(sample, 1) = 1 and cardinality(sample) = 128
    and not exists (select from unnest(sample) as v(value) where value is null or value not between -2 and 2),
    false
  );
$$;

create function face_private.distance(a double precision[], b double precision[])
returns double precision language sql immutable strict set search_path = '' as $$
  select sqrt(sum((first_value - second_value) * (first_value - second_value)))
  from unnest(a, b) as paired(first_value, second_value);
$$;

create function public.face_manage_enrollment(target_employee uuid, operation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  invite_token text;
  expiry timestamptz;
  enrolled boolean;
begin
  if not public.has_admin_session() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;
  perform id from public.employees where id = target_employee for no key update;
  if not found then
    raise exception 'Funcionário não encontrado.';
  end if;

  case operation
    when 'create' then
      invite_token := encode(extensions.gen_random_bytes(32), 'hex');
      expiry := clock_timestamp() + interval '24 hours';
      insert into face_private.invites (employee_id, token_hash, expires_at)
      values (target_employee, extensions.digest(invite_token, 'sha256'), expiry)
      on conflict (employee_id) do update
      set token_hash = excluded.token_hash, expires_at = excluded.expires_at;
    when 'revoke' then
      delete from face_private.invites where employee_id = target_employee;
    when 'remove' then
      delete from face_private.invites where employee_id = target_employee;
      delete from face_private.profiles where employee_id = target_employee;
    when 'status' then null;
    else raise exception 'Operação inválida.';
  end case;

  select exists (select from face_private.profiles where employee_id = target_employee) into enrolled;
  select expires_at into expiry from face_private.invites
  where employee_id = target_employee and expires_at > clock_timestamp();

  return jsonb_build_object('enrolled', enrolled, 'expiresAt', expiry, 'token', invite_token);
end;
$$;

create function public.face_check_invite(invite_token text)
returns boolean language sql security definer set search_path = '' as $$
  select coalesce(invite_token ~ '^[0-9a-f]{64}$', false) and exists (
    select from face_private.invites
    where token_hash = extensions.digest(invite_token, 'sha256') and expires_at > clock_timestamp()
  );
$$;

create function public.face_submit_enrollment(
  invite_token text, front_sample double precision[], left_sample double precision[], right_sample double precision[]
) returns void language plpgsql security definer set search_path = '' as $$
declare
  target_employee uuid;
  invite_hash bytea;
begin
  if not coalesce(invite_token ~ '^[0-9a-f]{64}$', false) then
    raise exception 'Link inválido, vencido ou já utilizado.' using errcode = 'P0002';
  end if;
  invite_hash := extensions.digest(invite_token, 'sha256');
  select employee_id into target_employee from face_private.invites
  where token_hash = invite_hash and expires_at > clock_timestamp();
  if not found then
    raise exception 'Link inválido, vencido ou já utilizado.' using errcode = 'P0002';
  end if;

  -- Serialize changes with administrative reissue and employee deletion.
  perform id from public.employees where id = target_employee for no key update;
  if not found then
    raise exception 'Link inválido, vencido ou já utilizado.' using errcode = 'P0002';
  end if;
  delete from face_private.invites
  where employee_id = target_employee and token_hash = invite_hash and expires_at > clock_timestamp();
  if not found then
    raise exception 'Link inválido, vencido ou já utilizado.' using errcode = 'P0002';
  end if;

  if not (face_private.valid_descriptor(front_sample)
      and face_private.valid_descriptor(left_sample)
      and face_private.valid_descriptor(right_sample))
     or face_private.distance(front_sample, left_sample) > 0.52
     or face_private.distance(front_sample, right_sample) > 0.52 then
    raise exception 'Amostras faciais inválidas. Refaça as capturas.' using errcode = '22023';
  end if;

  -- Serialize duplicate checks on biometric enrollment across employees.
  perform pg_advisory_xact_lock(157924721, 1);
  if exists (
    select from face_private.profiles as p
    where p.employee_id <> target_employee and (
      face_private.distance(front_sample, p.descriptor) <= 0.48 or
      face_private.distance(left_sample, p.descriptor) <= 0.48 or
      face_private.distance(right_sample, p.descriptor) <= 0.48
    )
  ) then
    raise exception 'O rosto se parece com outro cadastro. Fale com o responsável pelo NT Lanches.' using errcode = '23505';
  end if;

  delete from face_private.profiles where employee_id = target_employee;
  insert into face_private.profiles (employee_id, sample_number, descriptor)
  values (target_employee, 1, front_sample), (target_employee, 2, left_sample), (target_employee, 3, right_sample);
end;
$$;

create function public.face_create_terminal()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  terminal_token text;
  expiry timestamptz;
begin
  if not public.has_admin_session() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;
  terminal_token := encode(extensions.gen_random_bytes(32), 'hex');
  expiry := clock_timestamp() + interval '30 days';
  delete from face_private.terminals where expires_at <= clock_timestamp();
  insert into face_private.terminals (token_hash, expires_at)
  values (extensions.digest(terminal_token, 'sha256'), expiry);
  return jsonb_build_object('token', terminal_token, 'expiresAt', expiry);
end;
$$;

create function public.face_revoke_terminal(terminal_token text)
returns void language sql security definer set search_path = '' as $$
  delete from face_private.terminals
  where token_hash = extensions.digest(terminal_token, 'sha256');
$$;

create function public.face_match_terminal(terminal_token text, probe double precision[])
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

  -- Reserve a slot atomically so concurrent requests share the same rate limit.
  update face_private.terminals set last_checked_at = clock_timestamp()
  where token_hash = terminal_hash and expires_at > clock_timestamp()
    and (last_checked_at is null or last_checked_at <= clock_timestamp() - interval '650 milliseconds');
  if not found then
    if exists (select from face_private.terminals where token_hash = terminal_hash and expires_at > clock_timestamp()) then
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

  if best_distance <= 0.48 and (next_distance is null or next_distance - best_distance >= 0.06) then
    return best_id;
  end if;
  return null;
end;
$$;

revoke all on function public.face_manage_enrollment(uuid, text),
  public.face_check_invite(text),
  public.face_submit_enrollment(text, double precision[], double precision[], double precision[]),
  public.face_create_terminal(), public.face_revoke_terminal(text),
  public.face_match_terminal(text, double precision[])
from public, anon, authenticated;
grant execute on function public.face_manage_enrollment(uuid, text),
  public.face_check_invite(text),
  public.face_submit_enrollment(text, double precision[], double precision[], double precision[]),
  public.face_create_terminal(), public.face_revoke_terminal(text),
  public.face_match_terminal(text, double precision[])
to anon, authenticated;

commit;