import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica" },
  title: { fontSize: 16, fontWeight: 700, marginBottom: 4 },
  subtitle: { fontSize: 10, color: "#444", marginBottom: 2 },
  header: { marginBottom: 20, borderBottom: "1 solid #ccc", paddingBottom: 10 },
  table: { display: "flex", width: "100%" },
  tableRow: { flexDirection: "row", borderBottom: "1 solid #eee", paddingVertical: 5 },
  tableHeaderRow: {
    flexDirection: "row",
    borderBottom: "1 solid #000",
    paddingBottom: 6,
    fontWeight: 700,
  },
  colFecha: { width: "13%" },
  colTipo: { width: "20%" },
  colPrenda: { width: "27%" },
  colActivo: { width: "13%" },
  colObs: { width: "27%" },
});

const TIPO_LABEL: Record<string, string> = {
  INGRESO_BODEGA: "Ingreso a bodega",
  ASIGNACION_CARGO: "Asignación",
  DEVOLUCION_BODEGA: "Devolución",
  BAJA: "Baja",
  DOTACION_CARROS: "Dotación de carro",
};

export interface ActaMovimientoItem {
  fecha: string;
  tipo_movimiento: string;
  id_activo: string;
  nombre_prenda: string;
  obs: string | null;
}

export interface ActaMovimientosProps {
  voluntarioNombre: string | null;
  desde?: string;
  hasta?: string;
  movimientos: ActaMovimientoItem[];
}

function formatearFecha(iso: string) {
  return new Date(iso).toLocaleDateString("es-CL", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function ActaMovimientos({
  voluntarioNombre,
  desde,
  hasta,
  movimientos,
}: ActaMovimientosProps) {
  const rango =
    desde || hasta
      ? `${desde ? formatearFecha(desde) : "inicio"} — ${hasta ? formatearFecha(hasta) : "hoy"}`
      : "Todo el historial";

  return (
    <Document title="Acta de Movimientos">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Acta de Movimientos</Text>
          <Text style={styles.subtitle}>Voluntario: {voluntarioNombre ?? "Todos"}</Text>
          <Text style={styles.subtitle}>Rango: {rango}</Text>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={styles.colFecha}>Fecha</Text>
            <Text style={styles.colTipo}>Tipo</Text>
            <Text style={styles.colPrenda}>Prenda</Text>
            <Text style={styles.colActivo}>Activo</Text>
            <Text style={styles.colObs}>Observación</Text>
          </View>

          {movimientos.length === 0 ? (
            <View style={styles.tableRow}>
              <Text>Sin movimientos en el rango seleccionado.</Text>
            </View>
          ) : (
            movimientos.map((m, i) => (
              <View key={i} style={styles.tableRow}>
                <Text style={styles.colFecha}>{formatearFecha(m.fecha)}</Text>
                <Text style={styles.colTipo}>{TIPO_LABEL[m.tipo_movimiento] ?? m.tipo_movimiento}</Text>
                <Text style={styles.colPrenda}>{m.nombre_prenda}</Text>
                <Text style={styles.colActivo}>{m.id_activo}</Text>
                <Text style={styles.colObs}>{m.obs ?? "-"}</Text>
              </View>
            ))
          )}
        </View>
      </Page>
    </Document>
  );
}
