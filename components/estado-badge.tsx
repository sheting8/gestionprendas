import { Badge } from "@/components/ui/badge";
import type { EstadoItem } from "@/lib/types";

const ESTILOS: Record<EstadoItem, string> = {
  BODEGA: "bg-green-600 text-white",
  ASIGNADO: "bg-blue-600 text-white",
  DOTACION_CARRO: "bg-amber-600 text-white",
  BAJA: "bg-red-600 text-white",
};

const ETIQUETAS: Record<EstadoItem, string> = {
  BODEGA: "Bodega",
  ASIGNADO: "Asignado",
  DOTACION_CARRO: "En carro",
  BAJA: "Baja",
};

export function EstadoBadge({ estado }: { estado: EstadoItem }) {
  return <Badge className={ESTILOS[estado]}>{ETIQUETAS[estado]}</Badge>;
}
