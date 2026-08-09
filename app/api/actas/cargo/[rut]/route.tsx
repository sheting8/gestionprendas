import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { ActaCargo, type ActaCargoItem } from "@/components/pdf/acta-cargo";

interface ItemConPrenda {
  marca: string | null;
  modelo: string | null;
  talla: string | null;
  n_serie: string | null;
  prendas_catalogo: { nombre_prenda: string } | null;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ rut: string }> },
) {
  const { rut } = await params;
  const supabase = await createClient();

  const { data: voluntario } = await supabase
    .from("voluntarios")
    .select("rut, nombre_completo, calidad")
    .eq("rut", rut)
    .maybeSingle();

  if (!voluntario) {
    return NextResponse.json({ error: "Voluntario no encontrado" }, { status: 404 });
  }

  const { data: itemsData } = await supabase
    .from("items")
    .select("marca, modelo, talla, n_serie, prendas_catalogo(nombre_prenda)")
    .eq("holder_rut", rut)
    .order("id_activo");

  const items: ActaCargoItem[] = ((itemsData ?? []) as unknown as ItemConPrenda[]).map((it) => ({
    nombre_prenda: it.prendas_catalogo?.nombre_prenda ?? "-",
    marca: it.marca,
    modelo: it.modelo,
    talla: it.talla,
    n_serie: it.n_serie,
  }));

  const buffer = await renderToBuffer(
    <ActaCargo voluntario={voluntario} items={items} fecha={new Date()} />,
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="acta-cargo-${rut}.pdf"`,
    },
  });
}
