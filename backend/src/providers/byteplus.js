// ═══════════════════════════════════════════════════════════
// VideoTrack — Adaptador BytePlus ModelArk / Seedance (PENDIENTE)
//
// Fuente oficial de los modelos Seedance de ByteDance.
// Cuando se active:
//   1. Definir BYTEPLUS_API_KEY en el entorno DEL BACKEND.
//      (Se obtiene en console.byteplus.com → ModelArk → API keys.)
//   2. Completar los métodos siguiendo el patrón de la API:
//      POST /api/v3/contents/generations/tasks  (crear tarea, async)
//      GET  /api/v3/contents/generations/tasks/{id}  (polling)
//      Autenticación: header Authorization: Bearer <key>
//      body ejemplo: {model, content: [{type: 'text', text: prompt}], ...}
//   3. Registrar el adaptador en providers/registry.js.
//
// Tarifas de referencia oficiales (ModelArk, 1 crédito = $0.01):
//   · Seedance 2.5: ≈ $0.10/s (480p) · $0.23/s (720p) · $0.57/s (1080p)
//   · Seedance 2.0: ≈ $0.15/s (720p) · $0.37/s (1080p)
//   · Seedance 2.0 Mini: ≈ $0.04/s (480p)
// ═══════════════════════════════════════════════════════════

import {ProviderAdapter, ProveedorNoConectadoError} from './adapter.js';

export class BytePlusAdapter extends ProviderAdapter {
  constructor({apiKey = process.env.BYTEPLUS_API_KEY} = {}) {
    super();
    this.apiKey = apiKey;
  }

  get id() { return 'byteplus'; }
  get nombre() { return 'BytePlus ModelArk (Seedance oficial)'; }
  get conectado() { return Boolean(this.apiKey); }
  get requerimiento() { return 'Definir BYTEPLUS_API_KEY en el backend'; }

  async crearTrabajo(_entrada) {
    throw new ProveedorNoConectadoError(this.id,
      `falta ${this.requerimiento}. Endpoints listos en providers/byteplus.js`);
  }

  async consultarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, this.requerimiento);
  }

  async cancelarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, this.requerimiento);
  }
}
