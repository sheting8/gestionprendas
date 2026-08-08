-- Funciones RPC: contrato real del sistema para mutar el estado de un activo.
-- Cada una bloquea la fila del activo (for update) para evitar condiciones de
-- carrera entre dos usuarios operando sobre el mismo activo al mismo tiempo.

create or replace function asignar_item(p_id_activo text, p_rut text, p_obs text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado text;
begin
  select estado into v_estado from items where id_activo = p_id_activo for update;

  if v_estado is null then
    raise exception 'El activo % no existe', p_id_activo;
  end if;

  if v_estado <> 'BODEGA' then
    raise exception 'El activo % no está disponible en bodega (estado actual: %)', p_id_activo, v_estado;
  end if;

  insert into movimientos (id_activo, tipo_movimiento, rut, obs, creado_por)
  values (p_id_activo, 'ASIGNACION_CARGO', p_rut, p_obs, auth.email());

  update items
  set estado = 'ASIGNADO', holder_rut = p_rut, holder_carro = null, updated_at = now()
  where id_activo = p_id_activo;
end;
$$;

create or replace function devolver_item(p_id_activo text, p_obs text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado text;
  v_rut text;
begin
  select estado, holder_rut into v_estado, v_rut from items where id_activo = p_id_activo for update;

  if v_estado is null then
    raise exception 'El activo % no existe', p_id_activo;
  end if;

  if v_estado not in ('ASIGNADO', 'DOTACION_CARRO') then
    raise exception 'El activo % no está asignado ni en dotación de carro (estado actual: %)', p_id_activo, v_estado;
  end if;

  insert into movimientos (id_activo, tipo_movimiento, rut, obs, creado_por)
  values (p_id_activo, 'DEVOLUCION_BODEGA', v_rut, p_obs, auth.email());

  update items
  set estado = 'BODEGA', holder_rut = null, holder_carro = null, updated_at = now()
  where id_activo = p_id_activo;
end;
$$;

create or replace function dar_de_baja_item(p_id_activo text, p_obs text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado text;
  v_rut text;
begin
  select estado, holder_rut into v_estado, v_rut from items where id_activo = p_id_activo for update;

  if v_estado is null then
    raise exception 'El activo % no existe', p_id_activo;
  end if;

  if v_estado = 'BAJA' then
    raise exception 'El activo % ya está dado de baja', p_id_activo;
  end if;

  insert into movimientos (id_activo, tipo_movimiento, rut, obs, creado_por)
  values (p_id_activo, 'BAJA', v_rut, p_obs, auth.email());

  update items
  set estado = 'BAJA', updated_at = now()
  where id_activo = p_id_activo;
end;
$$;

-- Supabase otorga EXECUTE a anon/authenticated/service_role por defecto en
-- funciones nuevas del schema public (no solo a PUBLIC), así que hay que
-- revocarlo explícitamente de anon o cualquiera con la anon key podría
-- invocar estas RPCs sin sesión.
revoke execute on function asignar_item(text, text, text) from public, anon;
revoke execute on function devolver_item(text, text) from public, anon;
revoke execute on function dar_de_baja_item(text, text) from public, anon;

grant execute on function asignar_item(text, text, text) to authenticated;
grant execute on function devolver_item(text, text) to authenticated;
grant execute on function dar_de_baja_item(text, text) to authenticated;

-- Row Level Security: solo usuarios autenticados pueden leer y escribir.

alter table voluntarios enable row level security;
alter table prendas_catalogo enable row level security;
alter table items enable row level security;
alter table movimientos enable row level security;

create policy "authenticated_all_voluntarios" on voluntarios
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "authenticated_all_prendas_catalogo" on prendas_catalogo
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "authenticated_all_items" on items
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "authenticated_all_movimientos" on movimientos
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
