import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { EstadoBadge } from "@/components/estado-badge";
import { AsignarPrendaSheet } from "@/components/asignar-prenda-sheet";
import { ItemAccionSheet } from "@/components/item-accion-sheet";
import { buttonVariants } from "@/components/ui/button";
import { ORDEN_FAMILIA, NOMBRE_FAMILIA } from "@/lib/familia";
import { cn } from "@/lib/utils";
import type { EstadoItem, Familia } from "@/lib/types";

interface ItemConPrenda {
  id_activo: string;
  marca: string | null;
  modelo: string | null;
  talla: string | null;
  n_serie: string | null;
  estado: EstadoItem;
  prendas_catalogo: { nombre_prenda: string; familia: Familia | null } | null;
}

export default async function FichaVoluntarioPage({
  params,
}: {
  params: Promise<{ rut: string }>;
}) {
  const { rut } = await params;
  const supabase = await createClient();

  const { data: voluntario } = await supabase
    .from("voluntarios")
    .select("rut, nombre_completo, calidad")
    .eq("rut", rut)
    .maybeSingle();

  if (!voluntario) notFound();

  const { data: itemsData } = await supabase
    .from("items")
    .select(
      "id_activo, marca, modelo, talla, n_serie, estado, prendas_catalogo(nombre_prenda, familia)",
    )
    .eq("holder_rut", rut)
    .order("id_activo");

  const items = (itemsData ?? []) as unknown as ItemConPrenda[];

  const grupos = new Map<string, ItemConPrenda[]>();
  for (const item of items) {
    const familia = item.prendas_catalogo?.familia ?? "OTROS";
    if (!grupos.has(familia)) grupos.set(familia, []);
    grupos.get(familia)!.push(item);
  }

  const familiasOrdenadas = [
    ...ORDEN_FAMILIA.filter((f) => grupos.has(f)),
    ...[...grupos.keys()].filter((f) => !ORDEN_FAMILIA.includes(f as Familia)),
  ];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <Link
          href="/voluntarios"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground"
        >
          <ChevronLeft className="size-4" />
          Voluntarios
        </Link>
        <h1 className="text-xl font-semibold">{voluntario.nombre_completo}</h1>
        {voluntario.calidad && (
          <p className="text-sm text-muted-foreground">{voluntario.calidad}</p>
        )}
      </div>

      <AsignarPrendaSheet rut={voluntario.rut} />

      <div className="flex gap-2">
        <a
          href={`/api/actas/cargo/${voluntario.rut}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "outline" }), "flex-1 gap-1.5")}
        >
          <FileText className="size-4" />
          Acta de Cargo
        </a>
        <a
          href={`/api/actas/movimientos?rut=${voluntario.rut}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "outline" }), "flex-1 gap-1.5")}
        >
          <FileText className="size-4" />
          Acta de Movimientos
        </a>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin prendas a cargo.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {familiasOrdenadas.map((familia) => (
            <div key={familia} className="flex flex-col gap-2">
              <h2 className="text-sm font-medium text-muted-foreground">
                {NOMBRE_FAMILIA[familia] ?? familia}
              </h2>
              <div className="flex flex-col gap-2">
                {grupos.get(familia)!.map((item) => (
                  <div
                    key={item.id_activo}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {item.prendas_catalogo?.nombre_prenda ?? item.id_activo}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {[item.marca, item.modelo, item.talla, item.n_serie]
                          .filter(Boolean)
                          .join(" · ") || item.id_activo}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <EstadoBadge estado={item.estado} />
                      <ItemAccionSheet
                        idActivo={item.id_activo}
                        nombrePrenda={item.prendas_catalogo?.nombre_prenda ?? item.id_activo}
                        subtitulo={
                          [item.marca, item.modelo, item.talla, item.n_serie]
                            .filter(Boolean)
                            .join(" · ") || undefined
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
