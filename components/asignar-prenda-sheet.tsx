"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

interface PrendaConStock {
  cod_prenda: string;
  nombre_prenda: string;
  disponibles: number;
}

interface ItemDisponible {
  id_activo: string;
  marca: string | null;
  modelo: string | null;
  talla: string | null;
  n_serie: string | null;
}

export function AsignarPrendaSheet({ rut }: { rut: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
  const [catalogo, setCatalogo] = useState<PrendaConStock[]>([]);

  const [prendaSeleccionada, setPrendaSeleccionada] = useState<PrendaConStock | null>(null);
  const [cargandoItems, setCargandoItems] = useState(false);
  const [items, setItems] = useState<ItemDisponible[]>([]);
  const [itemSeleccionado, setItemSeleccionado] = useState<string | null>(null);

  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cargarCatalogo() {
    setCargandoCatalogo(true);
    setError(null);
    const supabase = createClient();

    const [{ data: prendas }, { data: stockBodega }] = await Promise.all([
      supabase
        .from("prendas_catalogo")
        .select("cod_prenda, nombre_prenda")
        .order("nombre_prenda"),
      // vista agregada (no trae todas las filas de items, que ya superan el
      // limite de 1000 filas por respuesta de PostgREST)
      supabase.from("stock_por_prenda").select("cod_prenda, cantidad").eq("estado", "BODEGA"),
    ]);

    const conteos = new Map<string, number>();
    for (const fila of stockBodega ?? []) {
      conteos.set(fila.cod_prenda, fila.cantidad);
    }

    const conStock = (prendas ?? [])
      .map((p) => ({ ...p, disponibles: conteos.get(p.cod_prenda) ?? 0 }))
      .filter((p) => p.disponibles > 0);

    setCatalogo(conStock);
    setCargandoCatalogo(false);
  }

  async function elegirPrenda(prenda: PrendaConStock) {
    setPrendaSeleccionada(prenda);
    setItemSeleccionado(null);
    setStep(2);
    setCargandoItems(true);
    setError(null);

    const supabase = createClient();
    const { data } = await supabase
      .from("items")
      .select("id_activo, marca, modelo, talla, n_serie")
      .eq("cod_prenda", prenda.cod_prenda)
      .eq("estado", "BODEGA")
      .order("id_activo");

    setItems(data ?? []);
    setCargandoItems(false);
  }

  async function confirmar() {
    if (!itemSeleccionado) return;
    setConfirmando(true);
    setError(null);

    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc("asignar_item", {
      p_id_activo: itemSeleccionado,
      p_rut: rut,
      p_obs: null,
    });

    if (rpcError) {
      setError(
        rpcError.message.includes("no está disponible en bodega")
          ? "Esa unidad ya no está disponible (alguien más la asignó recién). Elige otra."
          : rpcError.message,
      );
      setConfirmando(false);
      if (prendaSeleccionada) await elegirPrenda(prendaSeleccionada);
      return;
    }

    setConfirmando(false);
    setOpen(false);
    router.refresh();
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setStep(1);
      setPrendaSeleccionada(null);
      setItems([]);
      setItemSeleccionado(null);
      setError(null);
      cargarCatalogo();
    }
  }

  return (
    <>
      <Button className="w-full" onClick={() => onOpenChange(true)}>
        Asignar prenda
      </Button>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[85vh]">
          <SheetHeader>
            <SheetTitle>
              {step === 1 ? "Elegir prenda" : prendaSeleccionada?.nombre_prenda}
            </SheetTitle>
            <SheetDescription>
              {step === 1
                ? "Solo se muestran prendas con unidades disponibles en bodega."
                : "Elige el activo específico a entregar."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-4">
            {error && (
              <p className="mb-2 rounded-md bg-destructive/10 p-2 text-sm text-destructive">
                {error}
              </p>
            )}

            {step === 1 ? (
              cargandoCatalogo ? (
                <p className="text-sm text-muted-foreground">Cargando...</p>
              ) : catalogo.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No hay prendas disponibles en bodega.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {catalogo.map((p) => (
                    <button
                      key={p.cod_prenda}
                      onClick={() => elegirPrenda(p)}
                      className="flex items-center justify-between rounded-lg border p-3 text-left hover:bg-accent"
                    >
                      <span>{p.nombre_prenda}</span>
                      <span className="text-xs text-muted-foreground">
                        {p.disponibles} disponibles
                      </span>
                    </button>
                  ))}
                </div>
              )
            ) : cargandoItems ? (
              <p className="text-sm text-muted-foreground">Cargando...</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Ya no quedan unidades disponibles de esta prenda.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {items.map((it) => (
                  <button
                    key={it.id_activo}
                    onClick={() => setItemSeleccionado(it.id_activo)}
                    className={`flex flex-col rounded-lg border p-3 text-left ${
                      itemSeleccionado === it.id_activo ? "border-primary bg-accent" : ""
                    }`}
                  >
                    <span className="font-medium">{it.id_activo}</span>
                    <span className="text-xs text-muted-foreground">
                      {[it.marca, it.modelo, it.talla, it.n_serie].filter(Boolean).join(" · ") ||
                        "Sin detalle"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <SheetFooter>
            {step === 2 && (
              <>
                <Button onClick={confirmar} disabled={!itemSeleccionado || confirmando}>
                  {confirmando && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Confirmar asignación
                </Button>
                <Button variant="outline" onClick={() => setStep(1)} disabled={confirmando}>
                  Volver
                </Button>
              </>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
