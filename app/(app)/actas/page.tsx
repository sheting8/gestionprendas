import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ActasPage() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Actas</h1>
      <p className="text-sm text-muted-foreground">
        Genera actas desde la ficha de un voluntario.
      </p>
      <Button variant="outline" className="justify-start gap-2" disabled>
        <FileText className="size-4" />
        Acta de Cargo
      </Button>
      <Button variant="outline" className="justify-start gap-2" disabled>
        <FileText className="size-4" />
        Acta de Movimientos
      </Button>
    </div>
  );
}
