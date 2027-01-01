// ═══════════════════════════════════════════════════════════
// VideoTrack — Contrato de proveedores de IA (patrón Adapter)
//
// TODO proveedor (simulado, Replicate, BytePlus/Seedance, fal.ai…)
// implementa esta interfaz. El resto del backend SOLO habla con
// ProviderAdapter: cambiar de proveedor no toca ni rutas ni UI.
//
// Ciclo de vida de un trabajo:
//   crearTrabajo() → consultarTrabajo() [polling] → exitoso|fallido
// Estados normalizados: 'procesando' | 'exitoso' | 'fallido' | 'cancelado'
// ═══════════════════════════════════════════════════════════

export class ProveedorNoConectadoError extends Error {
  constructor(proveedor, detalle) {
    super(`${proveedor} aún no está conectado: ${detalle}`);
    this.name = 'ProveedorNoConectadoError';
    this.status = 503;
    this.proveedor = proveedor;
  }
}

export class ProviderAdapter {
  /** Identificador único del proveedor (ej: 'simulado', 'replicate'). */
  get id() {
    throw new Error('ProviderAdapter.id no implementado');
  }

  get nombre() {
    throw new Error('ProviderAdapter.nombre no implementado');
  }

  /** true si puede crear trabajos con la configuración actual. */
  get conectado() {
    return false;
  }

  /** Qué falta para conectarse (se muestra en el panel admin). */
  get requerimiento() {
    return '—';
  }

  /**
   * Crea un trabajo en el proveedor.
   * @param {{modelo: string, params: object}} entrada
   * @returns {Promise<{trabajoId: string}>}
   */
  async crearTrabajo(_entrada) {
    throw new ProveedorNoConectadoError(this.id, 'crearTrabajo no implementado');
  }

  /**
   * Consulta el estado de un trabajo.
   * @returns {Promise<{estado: 'procesando'|'exitoso'|'fallido'|'cancelado',
   *   progreso?: number, error?: string, resultado?: object}>}
   */
  async consultarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, 'consultarTrabajo no implementado');
  }

  /** Cancela un trabajo en curso (si el proveedor lo permite). */
  async cancelarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, 'cancelarTrabajo no implementado');
  }
}
