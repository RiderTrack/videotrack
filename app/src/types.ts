// ═══════════════════════════════════════════════════════════
// VideoTrack — Tipos compartidos (espejo de la API del backend)
// ═══════════════════════════════════════════════════════════

export type Rol = 'usuario' | 'admin';

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  saldo: number;
  creadoEn: string;
}

export type TipoGeneracion = 'video' | 'imagen';
export type EstadoGeneracion = 'encolado' | 'procesando' | 'exitoso' | 'fallido' | 'cancelado';
export type ModoGeneracion = 'texto' | 'imagen' | 'referencia' | 'plantilla';

export interface ModeloIA {
  id: string;
  tipo: TipoGeneracion;
  proveedor: string;
  nombre: string;
  descripcion: string;
  resoluciones: string[];
  duraciones?: number[];
  modos: ModoGeneracion[];
  costoBase: number;
  /** Costo base en dólares REALES (créditos × $0.01). */
  costoBaseUsd?: number;
  /** Los simulados no gastan plata — la app lo avisa. */
  esSimulado?: boolean;
}

export interface ProveedorInfo {
  id: string;
  nombre: string;
  conectado: boolean;
  requerimiento: string;
  /** Solo Replicate conectado: máscara del token y usuario de la cuenta. */
  token?: string;
  cuenta?: string;
}

export interface ParamsGeneracion {
  prompt: string;
  modo: ModoGeneracion;
  resolucion: string;
  duracion: number;
  referenciaIds: string[];
}

export interface ResultadoGeneracion {
  poster: string;
  /** MP4 real (proveedores reales); en simulado no existe. */
  video?: string;
  formato: string;
  duracion: number | null;
  resolucion: string;
  semilla: number;
  simulado: boolean;
}

export interface Generacion {
  id: string;
  tipo: TipoGeneracion;
  proveedor: string;
  modelo: string;
  params: ParamsGeneracion;
  estado: EstadoGeneracion;
  creditosCosto: number;
  /** Dólares REALES cobrados por el proveedor (solo generaciones reales). */
  costoUsd?: number | null;
  error: string | null;
  resultado: ResultadoGeneracion | null;
  creadoEn: string;
  actualizadoEn: string;
}

export type TipoMovimiento = 'recarga' | 'consumo' | 'reembolso' | 'ajuste';

export interface Movimiento {
  id: string;
  tipo: TipoMovimiento;
  amount: number;
  saldo_despues: number;
  descripcion: string | null;
  generacion_id: string | null;
  creado_en: string;
}

export interface Paquete {
  id: string;
  creditos: number;
  precioUsd: number;
  bono: number;
  descripcion: string;
}

export interface Referencia {
  id: string;
  tipo: 'imagen' | 'video';
  url: string;
  tamano: number;
  creadoEn: string;
}

export interface StatsAdmin {
  usuarios: number;
  generaciones: {total: number; exitosas: number; fallidas: number};
  creditos: {emitidos: number; consumidos: number; circulando: number};
}

export interface UsuarioAdmin {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  saldo: number;
  generaciones: number;
  creadoEn: string;
}
