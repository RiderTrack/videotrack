// ═══════════════════════════════════════════════════════════
// VideoTrack — Adaptador Replicate (PENDIENTE DE CONEXIÓN REAL)
//
// Este archivo prepara la integración con Replicate sin hacer llamadas
// reales todavía. Cuando se active:
//   1. Definir REPLICATE_API_TOKEN en el entorno DEL BACKEND
//      (nunca en la app Android — regla de seguridad del proyecto).
//   2. Completar crearTrabajo/consultarTrabajo siguiendo el mapa de
//      endpoints documentado abajo.
//   3. Registrar el adaptador en providers/registry.js.
//
// Mapa real de la API (verificado en la documentación pública):
//   POST https://api.replicate.com/v1/predictions
//        Authorization: Bearer <token>
//        body: {version | model, input: {prompt, duration, resolution…}}
//   GET  https://api.replicate.com/v1/predictions/{id}   (polling)
//        → status: starting|processing|succeeded|failed|canceled
//   DELETE https://api.replicate.com/v1/predictions/{id} (cancelar)
//
// Modelos Seedance reales disponibles y tarifas de referencia
// (1 crédito = $0.01, pueden cambiar: revisar replicate.com):
//   · seedance-2.6-flash  720p ≈ $0.1015/s (entrada sin video)
//   · seedance-2.6-flash 1080p ≈ $0.2041/s
//   · seedance-1-pro-fast     ≈ $0.06/s
//   · seedance-2.5            ≈ $0.1028/s (480p) · $0.2312/s (720p)
// ═══════════════════════════════════════════════════════════

import {ProviderAdapter, ProveedorNoConectadoError} from './adapter.js';

export class ReplicateAdapter extends ProviderAdapter {
  constructor({apiToken = process.env.REPLICATE_API_TOKEN} = {}) {
    super();
    this.apiToken = apiToken;
  }

  get id() { return 'replicate'; }
  get nombre() { return 'Replicate (Seedance real)'; }
  get conectado() { return Boolean(this.apiToken); }
  get requerimiento() { return 'Definir REPLICATE_API_TOKEN en el backend'; }

  async crearTrabajo(_entrada) {
    throw new ProveedorNoConectadoError(this.id,
      `falta ${this.requerimiento}. Endpoints listos en providers/replicate.js`);
  }

  async consultarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, this.requerimiento);
  }

  async cancelarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, this.requerimiento);
  }
}
