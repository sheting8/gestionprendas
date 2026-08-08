-- Voluntarios
create table voluntarios (
  rut text primary key,
  nombre text not null,
  apellido_paterno text,
  apellido_materno text,
  nombre_completo text generated always as (
    trim(nombre || ' ' || coalesce(apellido_paterno,'') || ' ' || coalesce(apellido_materno,''))
  ) stored,
  calidad text,
  activo boolean not null default true
);

-- Catálogo genérico de prendas
create table prendas_catalogo (
  cod_prenda text primary key,
  nombre_prenda text not null,
  familia text, -- EPP / PRESENTACION / OTROS
  requiere_talla boolean default false,
  requiere_n_serie boolean default false,
  valor_clp numeric
);

-- Activos físicos individuales
create table items (
  id_activo text primary key,
  cod_prenda text references prendas_catalogo(cod_prenda),
  marca text,
  modelo text,
  talla text,
  n_serie text,
  obs text,
  estado text not null default 'BODEGA', -- BODEGA | ASIGNADO | DOTACION_CARRO | BAJA
  holder_rut text references voluntarios(rut), -- null si no está asignado a persona
  holder_carro text, -- si está en dotación de un carro
  updated_at timestamptz default now()
);

-- Movimientos (histórico, nunca se edita ni se borra)
create table movimientos (
  id bigint generated always as identity primary key,
  id_activo text references items(id_activo) not null,
  fecha timestamptz not null default now(),
  tipo_movimiento text not null, -- INGRESO_BODEGA | ASIGNACION_CARGO | DEVOLUCION_BODEGA | BAJA | DOTACION_CARROS
  rut text references voluntarios(rut),
  obs text,
  creado_por text -- email del usuario autenticado que hizo el movimiento
);

create index idx_items_estado on items(estado);
create index idx_items_cod_prenda on items(cod_prenda);
create index idx_movimientos_id_activo on movimientos(id_activo);
create index idx_movimientos_rut on movimientos(rut);
