// ═══════════════════════════════════════════════════════════
// VideoTrack — Adaptador fal.ai (PENDIENTE)
//
// fal.ai expone Seedance 2.0/2.5 con su cliente JS (@fal-ai/client)
// que ya resuelve el polling (fal.subscribe + onQueueUpdate).
// Cuando se active:
//   1. Definir FAL_KEY en el entorno DEL BACKEND.
//   2. npm i @fal-ai/client y completar los métodos:
//      await fal.subscribe('bytedance/seedance-v2.0', {input, onQueueUpdate})
//   3. Registrar el adaptador en providers/registry.js.
//
// Tarifas de referencia (fal, 1 crédito = $0.01) — las más altas del
// mercado, por eso quedó como motor de respaldo opcional:
//   · Seedance 2.0 720p ≈ $0.17/s
//   · Seedance 2.5 720p 15s puede superar $7 por clip
// ═══════════════════════════════════════════════════════════

import {ProviderAdapter, ProveedorNoConectadoError} from './adapter.js';

export class FalAdapter extends ProviderAdapter {
  constructor({apiKey = process.env.FAL_KEY} = {}) {
    super();
    this.apiKey = apiKey;
  }

  get id() { return 'fal'; }
  get nombre() { return 'fal.ai (Seedance, respaldo)'; }
  get conectado() { return Boolean(this.apiKey); }
  get requerimiento() { return 'Definir FAL_KEY en el backend'; }

  async crearTrabajo(_entrada) {
    throw new ProveedorNoConectadoError(this.id,
      `falta ${this.requerimiento}. Endpoints listos en providers/fal.js`);
  }

  async consultarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, this.requerimiento);
  }

  async cancelarTrabajo(_trabajoId) {
    throw new ProveedorNoConectadoError(this.id, this.requerimiento);
  }
}
