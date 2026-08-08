import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function StockPage() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Stock</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Prenda</TableHead>
            <TableHead className="text-right">Bodega</TableHead>
            <TableHead className="text-right">Asignado</TableHead>
            <TableHead className="text-right">Baja</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell colSpan={4} className="text-center text-muted-foreground">
              El resumen de stock aparecerá aquí.
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}
