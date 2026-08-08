# Inventario de Prendas — HUs, UX y Prompts para Claude Code

Stack: Next.js (App Router) + Supabase (Postgres + Auth) + Vercel. Todo pensado para construirse en Claude Code, con Supabase como backend y despliegue continuo en Vercel.

## 1. Principios de diseño de experiencia

El usuario real es una sola persona (el encargado de vestuario), operando desde el celular, muchas veces parado en la bodega, con las manos ocupadas y poco tiempo. Todo el diseño se subordina a eso:

- **Buscar antes que navegar.** La pantalla de inicio es un buscador (de voluntario o de prenda), no un menú con 10 opciones.
- **Cero texto libre cuando se pueda elegir de una lista.** Voluntario, prenda genérica y activo específico siempre se seleccionan de un listado filtrado — nunca se escriben a mano. Eso evita errores de tipeo que rompen el histórico.
- **El sistema filtra lo imposible, no lo advierte después.** Si un activo ya está asignado, no debe aparecer como opción para asignar de nuevo — no basta con mostrar un error al confirmar.
- **Una acción, una pantalla.** Asignar / devolver / dar de baja son flujos de 2-3 taps máximo, tipo modal o bottom sheet, sin salir del contexto (la ficha del voluntario o del activo).
- **Estado visible con color, no con texto largo.** Badge verde (bodega/disponible), azul (asignado), rojo (baja). Se entiende de un vistazo.
- **Las actas son un botón, no un formulario.** Desde la ficha del voluntario: "Generar Acta de Cargo" y "Generar Acta de Movimientos" descargan el PDF al toque, usando la fecha actual y el histórico ya registrado.

## 2. Modelo de datos (Supabase / Postgres)

Basado en las 4 hojas núcleo del Excel actual:

```sql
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
```

**Regla de negocio central:** `items.estado` y `items.holder_rut` son un caché del último movimiento, no una fuente de verdad aparte. Cada operación (asignar, devolver, dar de baja) es una transacción que: 1) inserta en `movimientos`, 2) actualiza `items`. Esto se hace mejor como funciones RPC de Postgres (`asignar_item`, `devolver_item`, `dar_de_baja_item`) para que la validación de "no asignar algo ya asignado" viva en la base de datos, no solo en el frontend.

## 3. Epics e Historias de Usuario (HUs)

### Epic A — Datos base y carga inicial

- **HU-A1:** Como encargado, quiero que mis 155 voluntarios, 50 tipos de prenda, 1269 activos y 1540 movimientos históricos del Excel estén cargados en la app desde el día 1, para no volver a ingresar todo a mano.
  - AC: existe un script de importación (Excel → JSON → Supabase) que puebla las 4 tablas y dado un activo, su estado/holder_rut calculado coincide con el último movimiento de esa hoja.
- **HU-A2:** Como encargado, quiero un login simple (usuario/clave) para entrar a la app, para que no cualquiera pueda modificar el inventario.
  - AC: Supabase Auth con email/password; sin login no se accede a ninguna pantalla.

### Epic B — Voluntarios

- **HU-B1:** Como encargado, quiero buscar un voluntario por nombre o RUT con autocompletado, para llegar a su ficha en segundos.
- **HU-B2:** Como encargado, quiero ver en la ficha del voluntario todo lo que tiene a cargo actualmente (agrupado por familia de prenda), para saber su dotación de un vistazo.

### Epic C — Catálogo e inventario

- **HU-C1:** Como encargado, quiero ver el catálogo de prendas genéricas con su código y familia, para elegir la prenda correcta al asignar.
- **HU-C2:** Como encargado, quiero ver la lista de activos de una prenda específica con su estado (bodega/asignado/baja) y a quién pertenece si está asignado, para ubicar una unidad concreta.
- **HU-C3:** Como encargado, quiero poder agregar un activo nuevo al inventario (nueva compra), indicando marca/modelo/talla/N° serie según corresponda a esa prenda, para que quede disponible en bodega.

### Epic D — Asignación y devolución

- **HU-D1:** Como encargado, quiero asignar una prenda a un voluntario eligiendo primero la prenda genérica y luego un activo específico disponible en bodega, para dejar registro de la entrega.
  - AC: el listado de activos a elegir muestra solo los que están en estado BODEGA; el sistema rechaza (a nivel de base de datos) intentar asignar un activo que no esté en BODEGA.
- **HU-D2:** Como encargado, quiero devolver un activo asignado a un voluntario y que vuelva a bodega, para reflejar la devolución física.
- **HU-D3:** Como encargado, quiero dar de baja un activo (pérdida/deterioro), quede o no asignado, para sacarlo de circulación sin borrarlo del histórico.

### Epic E — Stock y visibilidad

- **HU-E1:** Como encargado, quiero un resumen por tipo de prenda con cantidad en bodega, asignada y de baja, para saber qué me queda disponible.
- **HU-E2:** Como encargado, quiero filtrar el resumen por familia (EPP / PRESENTACIÓN / OTROS), para revisar categorías específicas.

### Epic F — Actas PDF

- **HU-F1:** Como encargado, quiero generar el Acta de Cargo de un voluntario (todo lo que tiene asignado a la fecha) en PDF, para que la firme.
- **HU-F2:** Como encargado, quiero generar el Acta de Movimientos de un voluntario o de un rango de fechas (entregas, devoluciones, bajas), en PDF, para dejar constancia de los eventos.

### Epic G — Infraestructura y despliegue

- **HU-G1:** Como encargado, quiero acceder a la app desde el navegador del celular sin instalar nada, para usarla en terreno.
  - AC: deploy en Vercel, responsive/mobile-first, HTTPS por defecto.
- **HU-G2:** Como dueño del producto, quiero que este proyecto quede aislado (repo/paquete propio) para poder integrarlo después como módulo de la app principal.

## 4. Flujos UX clave (para guiar a Claude Code en el diseño de pantallas)

**Flujo 1 — Asignar prenda**
Buscar voluntario → Ficha voluntario → botón "Asignar prenda" → elegir prenda genérica (lista con stock disponible al lado, ej. "Chaqueta Estructural (12 disponibles)") → elegir activo específico (lista filtrada solo BODEGA, mostrando marca/modelo/talla/N°serie) → confirmar → vuelve a la ficha con la prenda ya listada en su cargo.

**Flujo 2 — Devolver / dar de baja**
Buscar voluntario → Ficha voluntario → lista de prendas a cargo → tap en una prenda → bottom sheet con dos botones: "Devolver a bodega" / "Dar de baja" → opcional: campo de observación → confirmar.

**Flujo 3 — Consultar stock**
Tab "Stock" → tabla/lista por prenda con 3 columnas (bodega / asignado / baja) → tap en una prenda → detalle de todos sus activos y estado.

**Flujo 4 — Generar acta**
Ficha voluntario → botón "Actas" → elegir "Acta de Cargo" o "Acta de Movimientos" (con selector de rango de fecha opcional para movimientos) → se genera y descarga el PDF.

## 5. Secuencia de prompts para Claude Code

Úsalos en orden, uno por sesión/milestone. Cada uno asume que el anterior ya quedó funcionando.

### Prompt 1 — Setup del proyecto

```
Crea un proyecto Next.js (App Router, TypeScript, Tailwind) llamado "inventario-prendas".
Configura Supabase como backend usando @supabase/supabase-js y @supabase/ssr para auth por cookies.
Agrega shadcn/ui para componentes base (Button, Input, Sheet, Badge, Table, Command para el buscador con autocompletado).
Crea la estructura de carpetas: app/(auth)/login, app/(app)/voluntarios, app/(app)/stock, app/(app)/actas, lib/supabase/, lib/types.ts.
Deja variables de entorno de ejemplo (.env.example) para NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.
No implementes lógica de negocio todavía, solo el esqueleto navegable con Tailwind mobile-first (max-width tipo celular, bottom nav con: Voluntarios / Stock / Actas).
```

### Prompt 2 — Esquema de base de datos

```
Genera las migraciones SQL de Supabase (carpeta supabase/migrations/) para estas tablas: voluntarios, prendas_catalogo, items, movimientos.
[Pega aquí el bloque SQL de la sección "2. Modelo de datos" de este documento]
Además crea 3 funciones RPC en Postgres con SECURITY DEFINER:
- asignar_item(p_id_activo text, p_rut text, p_obs text) → valida que items.estado = 'BODEGA' antes de asignar, si no lo está lanza una excepción con mensaje claro. Inserta en movimientos con tipo ASIGNACION_CARGO y actualiza items.estado = 'ASIGNADO', holder_rut = p_rut.
- devolver_item(p_id_activo text, p_obs text) → valida que items.estado in ('ASIGNADO','DOTACION_CARRO'), inserta movimiento DEVOLUCION_BODEGA, actualiza items.estado = 'BODEGA', holder_rut = null, holder_carro = null.
- dar_de_baja_item(p_id_activo text, p_obs text) → valida que items.estado != 'BAJA', inserta movimiento BAJA, actualiza items.estado = 'BAJA'.
Habilita Row Level Security en las 4 tablas, con política: solo usuarios autenticados pueden leer y escribir (auth.role() = 'authenticated').
```

### Prompt 3 — Importación de datos del Excel

```
Tengo los datos actuales exportados en un JSON con esta forma: { voluntarios: [...], catalogo: [...], items: [...], movimientos: [...] }
[Adjunta o pega el archivo seed_data.json]
Escribe un script en scripts/seed.ts que:
1. Inserte voluntarios y prendas_catalogo tal cual.
2. Inserte items con estado inicial 'BODEGA'.
3. Recorra movimientos en orden de fecha y n_movimiento, y por cada uno llame a la función RPC correspondiente (o replique su lógica directamente en el script) para que al final items.estado y holder_rut queden consistentes con el último movimiento real de cada activo.
4. Imprima al final un resumen: cuántos items quedaron en BODEGA / ASIGNADO / BAJA, para poder verificar contra el Excel original.
Ejecuta el script contra el proyecto Supabase y muéstrame el resumen.
```

### Prompt 4 — Búsqueda y ficha de voluntario (HU-B1, HU-B2)

```
Implementa app/(app)/voluntarios/page.tsx: buscador con autocompletado (componente Command de shadcn) que filtra voluntarios por nombre_completo o rut, resultados en vivo mientras se escribe (mínimo 2 caracteres).
Implementa app/(app)/voluntarios/[rut]/page.tsx: ficha del voluntario con su nombre, calidad, y la lista de items donde holder_rut = rut, agrupados por familia de prenda_catalogo (EPP primero, luego PRESENTACIÓN, luego OTROS). Cada prenda con su marca/modelo/talla/N°serie si existen.
Muestra un Badge de estado si aplica y botones "Asignar prenda" y, en cada ítem de la lista, un botón de acción rápida.
```

### Prompt 5 — Flujo de asignación (HU-D1)

```
Implementa el flujo "Asignar prenda" desde la ficha del voluntario, como un Sheet (bottom sheet) de 2 pasos:
Paso 1: lista de prendas_catalogo con conteo de items disponibles (estado = 'BODEGA') al lado, ej "Chaqueta Estructural (12 disponibles)". Ocultar o deshabilitar las que tienen 0 disponibles.
Paso 2: al elegir una prenda, lista de items con cod_prenda = seleccionado y estado = 'BODEGA', mostrando marca/modelo/talla/N°serie como subtítulo para diferenciarlos. Selección única.
Al confirmar, llama a la RPC asignar_item con el rut del voluntario actual. Maneja el error de "ya no está disponible" (carrera entre dos usuarios) refrescando la lista. Al éxito, cierra el sheet y refresca la ficha del voluntario.
```

### Prompt 6 — Devolución y baja (HU-D2, HU-D3)

```
En la ficha del voluntario, cada prenda de su cargo debe abrir un Sheet con dos acciones: "Devolver a bodega" y "Dar de baja", más un campo de texto opcional para observación.
"Devolver" llama a la RPC devolver_item. "Dar de baja" pide una confirmación extra (es irreversible en el flujo normal) y llama a dar_de_baja_item.
Ambas actualizan la ficha del voluntario al cerrar el Sheet.
```

### Prompt 7 — Stock (HU-E1, HU-E2)

```
Implementa app/(app)/stock/page.tsx: tabla agrupada por prendas_catalogo con columnas Bodega / Asignado / Baja (conteo de items por estado), con filtro por familia arriba (tabs: Todas / EPP / Presentación / Otros).
Al tocar una fila, expande o navega a un detalle con la lista de todos los items de esa prenda y su estado/holder actual.
```

### Prompt 8 — Actas PDF (HU-F1, HU-F2)

```
Instala @react-pdf/renderer. Crea dos componentes de documento PDF:
- ActaCargo: encabezado con datos del voluntario y fecha, tabla de todas sus prendas actuales (nombre prenda, marca, modelo, talla, N°serie), espacio de firma al final.
- ActaMovimientos: encabezado con nombre del voluntario (o "Todos" si es general) y rango de fechas, tabla cronológica de movimientos (fecha, tipo, prenda, observación).
Crea rutas API (app/api/actas/cargo/[rut]/route.ts y app/api/actas/movimientos/route.ts con query params rut opcional y desde/hasta) que consultan Supabase y devuelven el PDF generado como respuesta descargable.
En la ficha del voluntario agrega botones "Acta de Cargo" y "Acta de Movimientos" que abren esas rutas en una nueva pestaña.
```

### Prompt 9 — Auth y deploy

```
Implementa app/(auth)/login/page.tsx con Supabase Auth (email/password), y middleware.ts que redirija a /login si no hay sesión.
Crea un usuario inicial en Supabase Auth para el encargado.
Prepara el proyecto para deploy en Vercel: vercel.json si es necesario, confirma que las env vars de Supabase están documentadas en el README, y que el build (`next build`) pasa sin errores.
Genera un README.md con los pasos para: crear el proyecto en Supabase, correr las migraciones, correr el script de seed, y hacer deploy en Vercel (vía CLI o conectando el repo de GitHub).
```

## 6. Notas para cuando integres esto como módulo de la app principal

- Mantén el import/export de datos desacoplado del resto (todo pasa por las tablas de Supabase, no por lógica embebida en componentes), así el módulo se puede migrar a un esquema con prefijo o a un proyecto Supabase compartido sin reescribir la lógica de negocio.
- Las 3 funciones RPC (`asignar_item`, `devolver_item`, `dar_de_baja_item`) son el contrato real del sistema — si más adelante la app principal tiene su propio frontend para esto, puede llamarlas directamente sin duplicar reglas.
- Define ahora si el login será compartido con la app principal (mismo proyecto Supabase Auth) o independiente — cambia si conviene un solo proyecto Supabase o dos.
