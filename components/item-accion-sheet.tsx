"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";

interface Props {
  idActivo: string;
  nombrePrenda: string;
  subtitulo?: string;
}

export function ItemAccionSheet({ idActivo, nombrePrenda, subtitulo }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [obs, setObs] = useState("");
  const [confirmandoBaja, setConfirmandoBaja] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setObs("");
      setConfirmandoBaja(false);
      setError(null);
    }
  }

  async function devolver() {
    setCargando(true);
    setError(null);
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc("devolver_item", {
      p_id_activo: idActivo,
      p_obs: obs.trim() || null,
    });
    setCargando(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function darDeBaja() {
    setCargando(true);
    setError(null);
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc("dar_de_baja_item", {
      p_id_activo: idActivo,
      p_obs: obs.trim() || null,
    });
    setCargando(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => onOpenChange(true)}>
        Acción
      </Button>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>{nombrePrenda}</SheetTitle>
            {subtitulo && <SheetDescription>{subtitulo}</SheetDescription>}
          </SheetHeader>

          <div className="flex flex-col gap-3 px-4">
            {error && (
              <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{error}</p>
            )}

            <Textarea
              placeholder="Observación (opcional)"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              disabled={cargando}
            />

            {confirmandoBaja && (
              <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <p className="flex items-center gap-2 text-sm text-destructive">
                  <AlertTriangle className="size-4 shrink-0" />
                  Esto es irreversible. ¿Confirmas dar de baja este activo?
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    onClick={darDeBaja}
                    disabled={cargando}
                    className="flex-1"
                  >
                    {cargando && <Loader2 className="mr-2 size-4 animate-spin" />}
                    Sí, dar de baja
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setConfirmandoBaja(false)}
                    disabled={cargando}
                    className="flex-1"
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </div>

          {!confirmandoBaja && (
            <SheetFooter>
              <Button onClick={devolver} disabled={cargando}>
                {cargando && <Loader2 className="mr-2 size-4 animate-spin" />}
                Devolver a bodega
              </Button>
              <Button variant="destructive" onClick={() => setConfirmandoBaja(true)} disabled={cargando}>
                Dar de baja
              </Button>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
