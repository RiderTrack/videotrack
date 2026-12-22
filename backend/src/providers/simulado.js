// ═══════════════════════════════════════════════════════════
// VideoTrack — Proveedor SIMULADO
//
// Permite probar TODA la experiencia de usuario (encolado → procesando
// → exitoso/fallido, costos, reembolsos, vista previa) sin gastar dinero
// ni llamar APIs reales. Entrega pósters SVG como "resultado".
//
// Notas de diseño:
//  · Los trabajos viven en memoria: si el servidor se reinicia, la cola
//    los detecta como huérfanos y los marca fallidos con reembolso
//    (ver jobs/cola.js → recuperarHuerfanos).
//  · tasaFallo simula fallos del proveedor real para probar el manejo
//    de errores y el reembolso automático.
// ═══════════════════════════════════════════════════════════

import fs from 'node:fs';
import path from 'node:path';
import {ProviderAdapter} from './adapter.js';
import {listarModelos, buscarModelo, calcularCosto} from './pricing.js';
import {generarPoster} from '../utils/poster.js';
import {uid} from '../utils/id.js';
import {ApiError} from '../middleware/auth.js';

export class ProveedorSimulado extends ProviderAdapter {
  constructor({uploadsDir, tasaFallo = 0.12, minMs = 4000, maxMs = 9000} = {}) {
    super();
    this.uploadsDir = uploadsDir;
    this.tasaFallo = tasaFallo;
    this.minMs = minMs;
    this.maxMs = maxMs;
    this.trabajos = new Map(); // trabajoId → {estado, params, timer, resultado?, error?}
  }

  get id() { return 'simulado'; }
  get nombre() { return 'Proveedor simulado (desarrollo)'; }
  get conectado() { return true; }
  get requerimiento() { return 'Nada — siempre activo en desarrollo'; }

  async crearTrabajo({tipo, modelo, params}) {
    // Validación contra el catálogo: mismo contrato que tendrá el proveedor real.
    const m = buscarModelo(modelo);
    if (!m) throw new ApiError(400, `Modelo desconocido: ${modelo}`);
    if (!params.prompt || String(params.prompt).trim().length < 3) {
      throw new ApiError(400, 'El prompt es obligatorio (mínimo 3 caracteres)');
    }
    const trabajoId = uid('job');
    const duracionMs = this.minMs + Math.random() * (this.maxMs - this.minMs);
    const registro = {
      estado: 'procesando',
      iniciado: Date.now(),
      duracionMs,
      params: {tipo, modelo, ...params},
      progreso: 0,
    };
    this.trabajos.set(trabajoId, registro);

    // Progreso simulado: sube linealmente mientras "genera".
    const paso = setInterval(() => {
      const t = this.trabajos.get(trabajoId);
      if (!t || t.estado !== 'procesando') { clearInterval(paso); return; }
      t.progreso = Math.min(95, Math.round(((Date.now() - t.iniciado) / t.duracionMs) * 100));
    }, Math.max(300, Math.round(duracionMs / 12)));

    setTimeout(() => {
      clearInterval(paso);
      const t = this.trabajos.get(trabajoId);
      if (!t || t.estado !== 'procesando') return;
      if (Math.random() < this.tasaFallo) {
        t.estado = 'fallido';
        t.error = 'El proveedor simulado falló aleatoriamente (prueba de manejo de errores)';
        return;
      }
      t.estado = 'exitoso';
      t.resultado = {
        poster: generarPoster({
          id: trabajoId,
          prompt: t.params.prompt,
          tipo: t.params.tipo,
          modelo: m.nombre,
          duracion: t.params.duracion,
          resolucion: t.params.resolucion,
        }, this.uploadsDir),
        formato: t.params.tipo === 'video' ? 'mp4' : 'png',
        duracion: t.params.tipo === 'video' ? t.params.duracion : null,
        resolucion: t.params.resolucion,
        semilla: Math.floor(Math.random() * 1_000_000),
        simulado: true,
      };
    }, duracionMs);

    return {trabajoId};
  }

  async consultarTrabajo(trabajoId) {
    const t = this.trabajos.get(trabajoId);
    if (!t) {
      // Desapareció (p. ej. reinicio del servidor) → la cola lo recupera.
      return {estado: 'fallido', error: 'Trabajo no encontrado en el proveedor (probable reinicio)'};
    }
    return {
      estado: t.estado,
      progreso: t.estado === 'procesando' ? t.progreso : (t.estado === 'exitoso' ? 100 : undefined),
      error: t.error,
      resultado: t.resultado,
    };
  }

  async cancelarTrabajo(trabajoId) {
    const t = this.trabajos.get(trabajoId);
    if (!t) return {estado: 'fallido', error: 'Trabajo no encontrado'};
    if (t.estado !== 'procesando') {
      throw new ApiError(400, 'El trabajo ya terminó, no se puede cancelar');
    }
    t.estado = 'cancelado';
    return {estado: 'cancelado'};
  }

  /** Limpieza de pósters huérfanos (invocada al reembolsar/marcar fallidos). */
  limpiarPosterSiExiste(urlRelativa) {
    if (!urlRelativa) return;
    const archivo = path.join(this.uploadsDir, urlRelativa.replace(/^\/archivos\//, ''));
    fs.rm(archivo, {force: true});
  }

  modelosDisponibles() {
    return listarModelos().filter(m => m.proveedor === 'simulado');
  }
}

export {calcularCosto};
