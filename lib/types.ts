export type Familia = "EPP" | "PRESENTACION" | "OTROS";

export type EstadoItem = "BODEGA" | "ASIGNADO" | "DOTACION_CARRO" | "BAJA";

export type TipoMovimiento =
  | "INGRESO_BODEGA"
  | "ASIGNACION_CARGO"
  | "DEVOLUCION_BODEGA"
  | "BAJA"
  | "DOTACION_CARROS";

export interface Voluntario {
  rut: string;
  nombre: string;
  apellido_paterno: string | null;
  apellido_materno: string | null;
  nombre_completo: string;
  calidad: string | null;
  activo: boolean;
}

export interface PrendaCatalogo {
  cod_prenda: string;
  nombre_prenda: string;
  familia: Familia | null;
  requiere_talla: boolean;
  requiere_n_serie: boolean;
  valor_clp: number | null;
}

export interface Item {
  id_activo: string;
  cod_prenda: string;
  marca: string | null;
  modelo: string | null;
  talla: string | null;
  n_serie: string | null;
  obs: string | null;
  estado: EstadoItem;
  holder_rut: string | null;
  holder_carro: string | null;
  updated_at: string;
}

export interface Movimiento {
  id: number;
  id_activo: string;
  fecha: string;
  tipo_movimiento: TipoMovimiento;
  rut: string | null;
  obs: string | null;
  creado_por: string | null;
}
