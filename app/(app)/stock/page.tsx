import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import { NOMBRE_FAMILIA, ORDEN_FAMILIA } from "@/lib/familia";
import { cn } from "@/lib/utils";
import type { EstadoItem, Familia } from "@/lib/types";

interface PrendaStock {
  cod_prenda: string;
  nombre_prenda: string;
  familia: Familia | null;
  BODEGA: number;
  ASIGNADO: number;
  DOTACION_CARRO: number;
  BAJA: number;
}

const CONTEO_VACIO = { BODEGA: 0, ASIGNADO: 0, DOTACION_CARRO: 0, BAJA: 0 };

const TABS = [
  { value: "TODAS", label: "Todas" },
  ...ORDEN_FAMILIA.map((f) => ({ value: f, label: NOMBRE_FAMILIA[f] })),
];

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ familia?: string }>;
}) {
  const { familia } = await searchParams;
  const familiaActiva =
    familia && ORDEN_FAMILIA.includes(familia as Familia) ? familia : "TODAS";

  const supabase = await createClient();

  const { data: prendas } = await supabase
    .from("prendas_catalogo")
    .select("cod_prenda, nombre_prenda, familia")
    .order("nombre_prenda");

  // Agregado en la base (vista stock_por_prenda) en vez de traer todos los
  // items al cliente: PostgREST trunca a max_rows (1000 por defecto), y el
  // catalogo ya tiene mas de 1000 activos.
  const { data: stock } = await supabase
    .from("stock_por_prenda")
    .select("cod_prenda, estado, cantidad");

  const conteos = new Map<string, Record<EstadoItem, number>>();
  for (const fila of stock ?? []) {
    const actual = conteos.get(fila.cod_prenda) ?? { ...CONTEO_VACIO };
    actual[fila.estado as EstadoItem] = fila.cantidad;
    conteos.set(fila.cod_prenda, actual);
  }

  const filas: PrendaStock[] = (prendas ?? [])
    .map((p) => ({ ...p, ...(conteos.get(p.cod_prenda) ?? CONTEO_VACIO) }))
    .filter((p) => familiaActiva === "TODAS" || p.familia === familiaActiva);

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Stock</h1>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={tab.value === "TODAS" ? "/stock" : `/stock?familia=${tab.value}`}
            className={cn(
              "flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-center text-sm",
              familiaActiva === tab.value
                ? "bg-background font-medium shadow-sm"
                : "text-muted-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Prenda</TableHead>
            <TableHead className="text-right">Bodega</TableHead>
            <TableHead className="text-right">Asignado</TableHead>
            <TableHead className="text-right">En carro</TableHead>
            <TableHead className="text-right">Baja</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                Sin prendas en esta familia.
              </TableCell>
            </TableRow>
          ) : (
            filas.map((p) => (
              <TableRow key={p.cod_prenda} className="relative cursor-pointer">
                <TableCell className="whitespace-normal font-medium">
                  <Link href={`/stock/${p.cod_prenda}`} className="absolute inset-0">
                    <span className="sr-only">Ver {p.nombre_prenda}</span>
                  </Link>
                  {p.nombre_prenda}
                </TableCell>
                <TableCell className="text-right">{p.BODEGA}</TableCell>
                <TableCell className="text-right">{p.ASIGNADO}</TableCell>
                <TableCell className="text-right">{p.DOTACION_CARRO}</TableCell>
                <TableCell className="text-right">{p.BAJA}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
