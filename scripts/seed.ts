/**
 * Importa data/seed_data.json (generado por convert-excel-to-json.ts) al
 * proyecto Supabase real. Usa la service_role key porque corre fuera de
 * cualquier sesión de usuario y RLS exige auth.role() = 'authenticated'.
 *
 * Uso: npx tsx scripts/seed.ts [--reset]
 *   --reset: vacía items/movimientos antes de re-sembrar (para re-correr en dev).
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";

config({ path: join(process.cwd(), ".env.local"), quiet: true });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local",
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const RESET = process.argv.includes("--reset");

type EstadoItem = "BODEGA" | "ASIGNADO" | "DOTACION_CARRO" | "BAJA";

interface SeedVoluntario {
  rut: string;
  nombre: string;
  apellido_paterno: string | null;
  apellido_materno: string | null;
  calidad: string | null;
}

interface SeedCatalogo {
  cod_prenda: string;
  nombre_prenda: string;
  familia: string | null;
  requiere_talla: boolean;
  requiere_n_serie: boolean;
  valor_clp: number | null;
}

interface SeedItem {
  id_activo: string;
  cod_prenda: string;
  marca: string | null;
  modelo: string | null;
  talla: string | null;
  n_serie: string | null;
  obs: string | null;
}

interface SeedMovimiento {
  id_activo: string;
  fecha: string;
  tipo_movimiento: string;
  rut: string | null;
  obs: string | null;
  n_movimiento: number | null;
}

interface SeedData {
  voluntarios: SeedVoluntario[];
  catalogo: SeedCatalogo[];
  items: SeedItem[];
  movimientos: SeedMovimiento[];
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function upsertChunked(table: string, rows: object[], onConflict: string) {
  for (const batch of chunk(rows, 500)) {
    const { error } = await supabase.from(table).upsert(batch as never[], { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  console.log(`OK ${table}: ${rows.length} filas`);
}

async function insertChunked(table: string, rows: object[]) {
  for (const batch of chunk(rows, 500)) {
    const { error } = await supabase.from(table).insert(batch as never[]);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  console.log(`OK ${table}: ${rows.length} filas`);
}

async function main() {
  const dataPath = join(process.cwd(), "data", "seed_data.json");
  const data: SeedData = JSON.parse(readFileSync(dataPath, "utf-8"));

  const { count: movCount } = await supabase
    .from("movimientos")
    .select("*", { count: "exact", head: true });

  if (movCount && movCount > 0 && !RESET) {
    console.error(
      `La tabla movimientos ya tiene ${movCount} filas. Corre con --reset si quieres vaciar items/movimientos y re-sembrar, o revisa manualmente antes de continuar.`,
    );
    process.exit(1);
  }

  if (RESET) {
    await supabase.from("movimientos").delete().neq("id_activo", "");
    await supabase.from("items").delete().neq("id_activo", "");
    console.log("Reset: items y movimientos vaciados.");
  }

  // 1. Voluntarios y catálogo tal cual.
  await upsertChunked("voluntarios", data.voluntarios, "rut");
  await upsertChunked("prendas_catalogo", data.catalogo, "cod_prenda");

  // 2-3. Se calcula el estado final de cada item repitiendo su historial de
  // movimientos en orden de fecha y n_movimiento, y se inserta ya con ese
  // estado (en vez de insertar en BODEGA y hacer 1269 updates uno a uno).
  const sorted = [...data.movimientos].sort((a, b) => {
    const fa = new Date(a.fecha).getTime();
    const fb = new Date(b.fecha).getTime();
    if (fa !== fb) return fa - fb;
    const na = a.n_movimiento ?? Number.POSITIVE_INFINITY;
    const nb = b.n_movimiento ?? Number.POSITIVE_INFINITY;
    return na - nb;
  });

  interface EstadoActual {
    estado: EstadoItem;
    holder_rut: string | null;
    holder_carro: string | null;
  }

  const estadoPorItem = new Map<string, EstadoActual>();
  for (const item of data.items) {
    estadoPorItem.set(item.id_activo, { estado: "BODEGA", holder_rut: null, holder_carro: null });
  }

  for (const mov of sorted) {
    const actual = estadoPorItem.get(mov.id_activo);
    if (!actual) continue; // movimiento de un activo que no está en 3.INVENTARIO

    switch (mov.tipo_movimiento) {
      case "INGRESO_BODEGA":
        actual.estado = "BODEGA";
        actual.holder_rut = null;
        actual.holder_carro = null;
        break;
      case "ASIGNACION_CARGO":
        actual.estado = "ASIGNADO";
        actual.holder_rut = mov.rut;
        actual.holder_carro = null;
        break;
      case "DEVOLUCION_BODEGA":
        actual.estado = "BODEGA";
        actual.holder_rut = null;
        actual.holder_carro = null;
        break;
      case "BAJA":
        actual.estado = "BAJA";
        break;
      case "DOTACION_CARROS":
        actual.estado = "DOTACION_CARRO";
        actual.holder_rut = null;
        actual.holder_carro = mov.obs;
        break;
      default:
        console.warn(`tipo_movimiento desconocido: ${mov.tipo_movimiento} (${mov.id_activo})`);
    }
  }

  const itemsConEstado = data.items.map((item) => {
    const estado = estadoPorItem.get(item.id_activo)!;
    return { ...item, ...estado };
  });

  await upsertChunked("items", itemsConEstado, "id_activo");

  // 4. Se inserta el histórico completo de movimientos, en el mismo orden
  // cronológico usado para calcular el estado final.
  const movimientosParaInsertar = sorted.map((m) => ({
    id_activo: m.id_activo,
    fecha: m.fecha,
    tipo_movimiento: m.tipo_movimiento,
    rut: m.rut,
    obs: m.obs,
    creado_por: "import-excel",
  }));

  await insertChunked("movimientos", movimientosParaInsertar);

  const resumen = { BODEGA: 0, ASIGNADO: 0, DOTACION_CARRO: 0, BAJA: 0 };
  for (const item of itemsConEstado) resumen[item.estado]++;

  console.log("\nResumen final de items por estado:");
  console.table(resumen);
  console.log("Total items:", itemsConEstado.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
