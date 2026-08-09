# Inventario de Prendas

App para gestionar el inventario de vestuario y equipamiento de la compañía: voluntarios, catálogo de prendas, activos individuales y su historial de movimientos (asignación, devolución, baja, dotación de carros).

Stack: **Next.js (App Router)** + **Supabase** (Postgres + Auth) + **Vercel**.

## Requisitos

- Node.js 20+
- Una cuenta de [Supabase](https://supabase.com)
- [Docker](https://www.docker.com/) (opcional, solo si quieres correr Supabase local para probar cambios de esquema antes de aplicarlos al proyecto real)

## 1. Crear el proyecto en Supabase

1. Entra a [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
2. Anota la **URL del proyecto** y la **anon/publishable key** (Project Settings → API Keys) — las vas a necesitar en el paso 3.
3. Anota también la **service_role/secret key** (misma pantalla) — la necesita únicamente el script de importación (`scripts/seed.ts`), nunca el frontend.

## 2. Correr las migraciones

Las migraciones viven en `supabase/migrations/` y se aplican en orden:

1. `20260808233314_create_core_tables.sql` — tablas: `voluntarios`, `prendas_catalogo`, `items`, `movimientos`.
2. `20260808233320_rpc_functions_and_rls.sql` — funciones `asignar_item`, `devolver_item`, `dar_de_baja_item` (con bloqueo de fila para evitar condiciones de carrera) + Row Level Security en las 4 tablas.
3. `20260808233330_grants.sql` — permisos de tabla explícitos para `authenticated`/`service_role`.
4. `20260809003133_stock_view.sql` — vista agregada `stock_por_prenda` (resumen de stock por prenda/estado).

**Opción A — SQL Editor (más simple, no requiere conexión directa a la base):**

Copia el contenido de cada archivo, en ese orden, al **SQL Editor** de tu proyecto en el dashboard de Supabase y ejecútalo.

**Opción B — Supabase CLI:**

```bash
npx supabase login
npx supabase link --project-ref <tu-project-ref>
npx supabase db push
```

> Nota: `db push` necesita alcanzar la base de datos directamente. Si tu red no tiene salida IPv6 (el hostname directo `db.<ref>.supabase.co` solo resuelve a IPv6 en proyectos nuevos), usa el connection string del **pooler** (Project Settings → Database → Connection Pooling) con `--db-url`, o recurre a la Opción A.

## 3. Variables de entorno

Copia `.env.example` a `.env.local` y completa:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

- Las dos primeras son públicas (se usan en el navegador) y también son las que configuras en Vercel.
- `SUPABASE_SERVICE_ROLE_KEY` **nunca** se expone al cliente — solo la usa `scripts/seed.ts` corriendo localmente. No la agregues como variable pública en Vercel; si en el futuro un endpoint del servidor la necesitara, se agregaría como variable de entorno *server-only* del proyecto en Vercel, nunca con el prefijo `NEXT_PUBLIC_`.

## 4. Importar los datos (Excel → JSON → Supabase)

Si partes de una planilla existente (voluntarios, catálogo, inventario, movimientos):

```bash
npm install
npm run convert-excel -- "ruta/a/tu-excel.xlsx"   # genera data/seed_data.json (gitignored, tiene datos personales)
npm run seed                                       # importa todo a Supabase usando SUPABASE_SERVICE_ROLE_KEY
```

El script:

- Inserta `voluntarios` y `prendas_catalogo` tal cual.
- Calcula el estado final de cada activo repitiendo su historial de movimientos en orden cronológico (no confía en columnas de "último movimiento" de la planilla, que pueden ser inconsistentes).
- Inserta `items` ya con su estado/holder final e inserta el historial completo en `movimientos`.
- Imprime al final un resumen de cuántos activos quedaron en cada estado (BODEGA / ASIGNADO / DOTACION_CARRO / BAJA) para comparar contra la planilla original.
- Por seguridad, si `movimientos` ya tiene filas se detiene (evita duplicar el historial); usa `npm run seed -- --reset` para vaciar `items`/`movimientos` y re-sembrar desde cero en un ambiente de pruebas.

Si no tienes una planilla todavía, puedes saltarte este paso — la app funciona igual, solo que arranca sin datos.

## 5. Crear usuarios de acceso

La app requiere login (no hay registro público). Crea cada usuario desde el dashboard de Supabase: **Authentication → Users → Add user** (con email y contraseña, marca "Auto Confirm User"), o vía la Admin API con la service_role key.

## 6. Correr en local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) — redirige a `/login`.

## 7. Deploy en Vercel

No se necesita `vercel.json`: Vercel detecta automáticamente que es un proyecto Next.js.

**Vía CLI:**

```bash
npx vercel
# seguir el flujo interactivo, luego:
npx vercel --prod
```

**Vía GitHub (recomendado para despliegue continuo):**

1. Sube el repo a GitHub.
2. En [vercel.com/new](https://vercel.com/new), importa el repositorio.
3. En **Environment Variables**, agrega `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (los mismos valores de tu `.env.local`).
4. Deploy. Cada push a la rama principal vuelve a desplegar automáticamente.

Confirma que `npm run build` pasa sin errores antes de cada deploy (ya lo verificamos localmente al construir este proyecto).

## Estructura del proyecto

```
app/(auth)/login/        Login (Supabase Auth, email/password)
app/(app)/voluntarios/    Búsqueda + ficha de voluntario (asignar/devolver/dar de baja)
app/(app)/stock/          Resumen de stock por prenda + detalle
app/api/actas/            Generación de PDFs (Acta de Cargo / Acta de Movimientos)
components/pdf/           Documentos PDF (@react-pdf/renderer)
lib/supabase/             Clientes de Supabase (browser, server, proxy/middleware)
scripts/                  Conversión Excel→JSON y seed a Supabase
supabase/migrations/      Esquema de base de datos, RPCs, RLS
```

## Notas para integrarlo como módulo de una app principal

- Todo el acceso a datos pasa por las tablas/RPCs de Supabase, no por lógica embebida en componentes — el módulo se puede migrar a un esquema con prefijo o a un proyecto Supabase compartido sin reescribir la lógica de negocio.
- Las 3 funciones RPC (`asignar_item`, `devolver_item`, `dar_de_baja_item`) son el contrato real del sistema para mutar el estado de un activo.
- El login actualmente es un proyecto Supabase Auth propio; si se integra a una app principal con su propio Auth, se decide entonces si conviene compartir un solo proyecto Supabase o mantener dos.
