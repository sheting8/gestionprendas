import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { EstadoBadge } from "@/components/estado-badge";
import type { EstadoItem } from "@/lib/types";

interface ItemConHolder {
  id_activo: string;
  marca: string | null;
  modelo: string | null;
  talla: string | null;
  n_serie: string | null;
  estado: EstadoItem;
  holder_carro: string | null;
  voluntarios: { nombre_completo: string } | null;
}

export default async function DetallePrendaPage({
  params,
}: {
  params: Promise<{ cod_prenda: string }>;
}) {
  const { cod_prenda } = await params;
  const supabase = await createClient();

  const { data: prenda } = await supabase
    .from("prendas_catalogo")
    .select("cod_prenda, nombre_prenda, familia")
    .eq("cod_prenda", cod_prenda)
    .maybeSingle();

  if (!prenda) notFound();

  const { data: itemsData } = await supabase
    .from("items")
    .select(
      "id_activo, marca, modelo, talla, n_serie, estado, holder_carro, voluntarios(nombre_completo)",
    )
    .eq("cod_prenda", cod_prenda)
    .order("id_activo");

  const items = (itemsData ?? []) as unknown as ItemConHolder[];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <Link
          href="/stock"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground"
        >
          <ChevronLeft className="size-4" />
          Stock
        </Link>
        <h1 className="text-xl font-semibold">{prenda.nombre_prenda}</h1>
        <p className="text-sm text-muted-foreground">{items.length} activos</p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin activos registrados.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <div
              key={item.id_activo}
              className="flex items-center justify-between gap-2 rounded-lg border p-3"
            >
              <div className="flex flex-col">
                <span className="font-medium">{item.id_activo}</span>
                <span className="text-xs text-muted-foreground">
                  {[item.marca, item.modelo, item.talla, item.n_serie]
                    .filter(Boolean)
                    .join(" · ") || "Sin detalle"}
                </span>
                {item.voluntarios && (
                  <span className="text-xs text-muted-foreground">
                    {item.voluntarios.nombre_completo}
                  </span>
                )}
                {item.holder_carro && (
                  <span className="text-xs text-muted-foreground">Carro {item.holder_carro}</span>
                )}
              </div>
              <EstadoBadge estado={item.estado} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
