/**
 * Convierte el Excel histórico ("0 - INVENTARIO Y MOVIMIENTOS PRENDAS.xlsx") a
 * data/seed_data.json, normalizando nombres de columnas, RUTs y familias para
 * que calcen 1:1 con el esquema de Supabase. No toca la base de datos.
 *
 * Uso: npx tsx scripts/convert-excel-to-json.ts <ruta-al-excel>
 */
import * as XLSX from "xlsx";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const inputPath = process.argv[2];
if (!inputPath) {
  console.error("Uso: npx tsx scripts/convert-excel-to-json.ts <ruta-al-excel>");
  process.exit(1);
}

const outputPath = join(process.cwd(), "data", "seed_data.json");

function normalizeRut(rut: unknown): string {
  return String(rut).trim().toUpperCase().replace(/[.\-\s]/g, "");
}

function normalizeFamilia(familia: unknown): string | null {
  if (!familia) return null;
  const f = String(familia).trim().toUpperCase();
  if (f === "PRESENTACIÓN") return "PRESENTACION";
  return f;
}

function str(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s === "" ? null : s;
}

const wb = XLSX.readFile(inputPath, { cellDates: true });

const rawVoluntarios = XLSX.utils.sheet_to_json<Record<string, unknown>>(
  wb.Sheets["1.VOLUNTARIOS"],
  { defval: null },
);
const rawCatalogo = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets["2.PRENDAS"], {
  defval: null,
});
const rawItems = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets["3.INVENTARIO"], {
  defval: null,
});
const rawMovimientos = XLSX.utils.sheet_to_json<Record<string, unknown>>(
  wb.Sheets["4.MOVIMIENTOS"],
  { defval: null },
);

const voluntarios = rawVoluntarios.map((v) => ({
  rut: normalizeRut(v.RUT),
  nombre: str(v.NOMBRE),
  apellido_paterno: str(v["APELLIDO PATERNO"]),
  apellido_materno: str(v["APELLIDO MATERNO"]),
  calidad: str(v.CALIDAD),
}));

// requiere_talla / requiere_n_serie no vienen en el Excel: se infieren de si
// algún activo de esa prenda tiene talla/n_serie cargado.
const tallaPorCod = new Map<string, boolean>();
const seriePorCod = new Map<string, boolean>();
for (const it of rawItems) {
  const cod = String(it.COD_PRENDA);
  if (it.TALLA) tallaPorCod.set(cod, true);
  if (it.N_SERIE) seriePorCod.set(cod, true);
}

const catalogo = rawCatalogo.map((c) => ({
  cod_prenda: str(c.COD_PRENDA),
  nombre_prenda: str(c.NOMBRE_PRENDA),
  familia: normalizeFamilia(c.FAMILIA),
  requiere_talla: tallaPorCod.get(String(c.COD_PRENDA)) ?? false,
  requiere_n_serie: seriePorCod.get(String(c.COD_PRENDA)) ?? false,
  valor_clp: c["EQUIVALENTE APROX. (CLP)"] ?? null,
}));

const items = rawItems.map((it) => ({
  id_activo: str(it.ID_ACTIVO),
  cod_prenda: str(it.COD_PRENDA),
  marca: str(it.MARCA),
  modelo: str(it.MODELO),
  talla: str(it.TALLA),
  n_serie: str(it.N_SERIE),
  obs: str(it.OBS),
}));

const movimientos = rawMovimientos.map((m) => ({
  id_activo: str(m.ID_ACTIVO),
  fecha: m.FECHA instanceof Date ? m.FECHA.toISOString() : new Date(String(m.FECHA)).toISOString(),
  tipo_movimiento: str(m.TIPO_MOVIMIENTO),
  rut: m.RUT === null ? null : normalizeRut(m.RUT),
  obs: str(m.OBS),
  n_movimiento: typeof m.N_MOVIMIENTO === "number" ? m.N_MOVIMIENTO : null,
}));

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, JSON.stringify({ voluntarios, catalogo, items, movimientos }, null, 2));

console.log(`OK -> ${outputPath}`);
console.log({
  voluntarios: voluntarios.length,
  catalogo: catalogo.length,
  items: items.length,
  movimientos: movimientos.length,
});
