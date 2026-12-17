begin;

-- Invitations authorize enrollment for one employee. Face similarity is assessed at recognition.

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

  if jsonb_typeof(samples) is distinct from 'array' then
    raise exception 'As amostras faciais estão incompletas.' using errcode = '22023';
  end if;
  total := jsonb_array_length(samples);
  if total not between 3 and 5 then
    raise exception 'As amostras faciais estão incompletas.' using errcode = '22023';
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

  delete from face_private.profiles where employee_id = target_employee;
  for i in 0 .. total - 1 loop
    select array_agg(value::double precision order by ordinality) into sample
    from jsonb_array_elements_text(samples -> i) with ordinality;
    insert into face_private.profiles (employee_id, sample_number, descriptor) values (target_employee, i + 1, sample);
  end loop;
end;
$$;

-- Keep the three-angle RPC available for older clients.

create or replace function public.face_submit_enrollment(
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

  delete from face_private.profiles where employee_id = target_employee;
  insert into face_private.profiles (employee_id, sample_number, descriptor)
  values (target_employee, 1, front_sample), (target_employee, 2, left_sample), (target_employee, 3, right_sample);
end;
$$;

commit;
