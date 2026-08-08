import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function VoluntariosPage() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Voluntarios</h1>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Buscar por nombre o RUT..." className="pl-9" />
      </div>
      <p className="text-sm text-muted-foreground">
        Los resultados de la búsqueda aparecerán aquí.
      </p>
    </div>
  );
}
