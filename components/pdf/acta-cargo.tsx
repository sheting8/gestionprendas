import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Helvetica" },
  title: { fontSize: 16, fontWeight: 700, marginBottom: 4 },
  subtitle: { fontSize: 10, color: "#444", marginBottom: 2 },
  header: { marginBottom: 20, borderBottom: "1 solid #ccc", paddingBottom: 10 },
  table: { display: "flex", width: "100%" },
  tableRow: { flexDirection: "row", borderBottom: "1 solid #eee", paddingVertical: 6 },
  tableHeaderRow: {
    flexDirection: "row",
    borderBottom: "1 solid #000",
    paddingBottom: 6,
    fontWeight: 700,
  },
  colPrenda: { width: "34%" },
  colMarca: { width: "20%" },
  colModelo: { width: "20%" },
  colTalla: { width: "13%" },
  colSerie: { width: "13%" },
  firma: { marginTop: 60 },
  firmaLinea: { borderTop: "1 solid #000", width: 220, marginBottom: 4 },
  firmaLabel: { fontSize: 9, color: "#444" },
});

export interface ActaCargoItem {
  nombre_prenda: string;
  marca: string | null;
  modelo: string | null;
  talla: string | null;
  n_serie: string | null;
}

export interface ActaCargoProps {
  voluntario: {
    nombre_completo: string;
    rut: string;
    calidad: string | null;
  };
  items: ActaCargoItem[];
  fecha: Date;
}

export function ActaCargo({ voluntario, items, fecha }: ActaCargoProps) {
  const fechaTexto = fecha.toLocaleDateString("es-CL", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <Document title={`Acta de Cargo - ${voluntario.nombre_completo}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Acta de Cargo</Text>
          <Text style={styles.subtitle}>Voluntario: {voluntario.nombre_completo}</Text>
          <Text style={styles.subtitle}>RUT: {voluntario.rut}</Text>
          {voluntario.calidad && (
            <Text style={styles.subtitle}>Calidad: {voluntario.calidad}</Text>
          )}
          <Text style={styles.subtitle}>Fecha: {fechaTexto}</Text>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={styles.colPrenda}>Prenda</Text>
            <Text style={styles.colMarca}>Marca</Text>
            <Text style={styles.colModelo}>Modelo</Text>
            <Text style={styles.colTalla}>Talla</Text>
            <Text style={styles.colSerie}>N° Serie</Text>
          </View>

          {items.length === 0 ? (
            <View style={styles.tableRow}>
              <Text>Sin prendas a cargo a la fecha.</Text>
            </View>
          ) : (
            items.map((item, i) => (
              <View key={i} style={styles.tableRow}>
                <Text style={styles.colPrenda}>{item.nombre_prenda}</Text>
                <Text style={styles.colMarca}>{item.marca ?? "-"}</Text>
                <Text style={styles.colModelo}>{item.modelo ?? "-"}</Text>
                <Text style={styles.colTalla}>{item.talla ?? "-"}</Text>
                <Text style={styles.colSerie}>{item.n_serie ?? "-"}</Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.firma}>
          <View style={styles.firmaLinea} />
          <Text style={styles.firmaLabel}>Firma {voluntario.nombre_completo}</Text>
        </View>
      </Page>
    </Document>
  );
}
