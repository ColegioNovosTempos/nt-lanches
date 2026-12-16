-- Face ID style enrollment: up to five angles (front, left, right, up, down)
-- so a person can be recognized even with the head slightly turned.
begin;

alter table face_private.profiles drop constraint if exists profiles_sample_number_check;
alter table face_private.profiles add constraint profiles_sample_number_check check (sample_number between 1 and 5);

create or replace function public.face_submit_enrollment_samples(invite_token text, samples jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target_employee uuid;
  invite_hash bytea;
  sample double precision[];
  front double precision[];
  total integer;
  i integer;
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

  if jsonb_typeof(samples) <> 'array' or jsonb_array_length(samples) not between 3 and 5 then
    raise exception 'As amostras faciais estão incompletas.' using errcode = '22023';
  end if;
  total := jsonb_array_length(samples);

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

  -- Validate every angle; the first one is the frontal capture.
  for i in 0 .. total - 1 loop
    begin
      if jsonb_typeof(samples -> i) <> 'array' then
        raise exception 'invalid';
      end if;
      select array_agg(value::double precision order by ordinality) into sample
      from jsonb_array_elements_text(samples -> i) with ordinality;
    exception when others then
      raise exception 'As amostras faciais estão incompletas.' using errcode = '22023';
    end;
    if not face_private.valid_descriptor(sample) then
      raise exception 'As amostras faciais estão incompletas.' using errcode = '22023';
    end if;
    if i = 0 then
      front := sample;
    elsif face_private.distance(front, sample) > 0.65 then
      raise exception 'As amostras ficaram muito diferentes. Refaça as capturas girando a cabeça devagar.' using errcode = '22023';
    end if;
  end loop;

  -- Serialize duplicate checks on biometric enrollment across employees.
  perform pg_advisory_xact_lock(157924721, 1);
  for i in 0 .. total - 1 loop
    select array_agg(value::double precision order by ordinality) into sample
    from jsonb_array_elements_text(samples -> i) with ordinality;
    if exists (
      select from face_private.profiles as p
      where p.employee_id <> target_employee and face_private.distance(sample, p.descriptor) <= 0.48
    ) then
      raise exception 'O rosto se parece com outro cadastro. Fale com o responsável pelo NT Lanches.' using errcode = '23505';
    end if;
  end loop;

  delete from face_private.profiles where employee_id = target_employee;
  for i in 0 .. total - 1 loop
    select array_agg(value::double precision order by ordinality) into sample
    from jsonb_array_elements_text(samples -> i) with ordinality;
    insert into face_private.profiles (employee_id, sample_number, descriptor) values (target_employee, i + 1, sample);
  end loop;
end;
$$;

-- Recognition compares against every enrolled angle (minimum distance per employee),
-- with a slightly wider tolerance for turned faces. The scanner still needs two consecutive matches.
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

  if best_distance <= 0.50 and (next_distance is null or next_distance - best_distance >= 0.05) then
    return best_id;
  end if;
  return null;
end;
$$;

revoke all on function public.face_submit_enrollment_samples(text, jsonb) from public, anon, authenticated;
grant execute on function public.face_submit_enrollment_samples(text, jsonb) to anon, authenticated;

commit;
