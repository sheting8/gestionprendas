import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { ActaMovimientos, type ActaMovimientoItem } from "@/components/pdf/acta-movimientos";

interface MovimientoConPrenda {
  fecha: string;
  tipo_movimiento: string;
  id_activo: string;
  obs: string | null;
  items: { prendas_catalogo: { nombre_prenda: string } | null } | null;
}

const PAGE_SIZE = 1000;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rut = searchParams.get("rut") || undefined;
  const desde = searchParams.get("desde") || undefined;
  const hasta = searchParams.get("hasta") || undefined;

  const supabase = await createClient();

  function baseQuery() {
    let query = supabase
      .from("movimientos")
      .select("fecha, tipo_movimiento, id_activo, obs, items(prendas_catalogo(nombre_prenda))")
      .order("fecha", { ascending: true })
      .order("id", { ascending: true });

    if (rut) query = query.eq("rut", rut);
    if (desde) query = query.gte("fecha", desde);
    if (hasta) {
      const hastaFin = new Date(hasta);
      hastaFin.setDate(hastaFin.getDate() + 1);
      query = query.lt("fecha", hastaFin.toISOString().slice(0, 10));
    }
    return query;
  }

  // PostgREST trunca a max_rows (1000 por defecto); "todo el historial" ya
  // supera eso, asi que se pagina hasta traer todas las filas.
  const filas: MovimientoConPrenda[] = [];
  let desde_i = 0;
  for (;;) {
    const { data, error } = await baseQuery().range(desde_i, desde_i + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    filas.push(...(data as unknown as MovimientoConPrenda[]));
    if (data.length < PAGE_SIZE) break;
    desde_i += PAGE_SIZE;
  }

  let voluntarioNombre: string | null = null;
  if (rut) {
    const { data: voluntario } = await supabase
      .from("voluntarios")
      .select("nombre_completo")
      .eq("rut", rut)
      .maybeSingle();
    voluntarioNombre = voluntario?.nombre_completo ?? rut;
  }

  const movimientos: ActaMovimientoItem[] = filas.map((m) => ({
    fecha: m.fecha,
    tipo_movimiento: m.tipo_movimiento,
    id_activo: m.id_activo,
    nombre_prenda: m.items?.prendas_catalogo?.nombre_prenda ?? m.id_activo,
    obs: m.obs,
  }));

  const buffer = await renderToBuffer(
    <ActaMovimientos
      voluntarioNombre={voluntarioNombre}
      desde={desde}
      hasta={hasta}
      movimientos={movimientos}
    />,
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="acta-movimientos${rut ? "-" + rut : ""}.pdf"`,
    },
  });
}
