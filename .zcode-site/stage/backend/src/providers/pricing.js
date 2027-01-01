// ═══════════════════════════════════════════════════════════
// VideoTrack — Catálogo de modelos y tarifas (en créditos)
//
// 1 crédito = US$0.01 de referencia. Los precios de los modelos
// simulados replican las tarifas REALES de los proveedores para que
// la economía de la app ya se comporte como el mundo real:
//   · Seedance 2.6 Flash 720p ≈ $0.10/s  → 10 créditos/s
//   · Seedance 1 Pro Fast   ≈ $0.06/s  →  6 créditos/s
//   · Seedance 2.5 Pro 720p ≈ $0.23/s  → 23 créditos/s
//   · Seedream 4 (imagen)   ≈ $0.03    →  3 créditos
// Cuando se conecte el proveedor real, basta con mantener esta tabla
// sincronizada; la lógica de consumo no cambia.
// ═══════════════════════════════════════════════════════════

import {ApiError} from '../middleware/auth.js';

// Catálogo: los modelos simulados replican las tarifas REALES y los
// modelos "rep-*" llaman a Replicate de verdad (1 crédito = US$0.01):
//   · Seedance 2.6 Flash  720p $0.1015/s → 10 cr/s · 1080p $0.2041/s → 20 cr/s
//   · Seedance 2.0        480p $0.08/s → 8 cr/s · 720p $0.18/s → 18 cr/s · 1080p $0.45/s → 45 cr/s
//   · Seedream 4 (imagen) $0.03 → 3 créditos
// Cuando Replicate cambia tarifas basta mantener esta tabla sincronizada.
const CATALOGO = [
  {
    id: 'sim-seedance-flash',
    tipo: 'video',
    proveedor: 'simulado',
    nombre: 'Seedance 2.6 Flash (simulado)',
    descripcion: 'Calidad alta con audio nativo. El equilibrio precio/calidad.',
    resoluciones: ['480p', '720p'],
    duraciones: [5, 10, 15],
    modos: ['texto', 'imagen', 'referencia', 'plantilla'],
    creditosPorSegundo: {'480p': 5, '720p': 10},
    // Multiplicador por modo (los modos con entrada extra consumen más GPU).
    multiplicadorModo: {texto: 1, imagen: 1.2, referencia: 1.5, plantilla: 4},
  },
  {
    id: 'sim-seedance-pro',
    tipo: 'video',
    proveedor: 'simulado',
    nombre: 'Seedance 2.5 Pro (simulado)',
    descripcion: 'Máxima calidad cinematográfica, hasta 4K real. Modo cine.',
    resoluciones: ['480p', '720p', '1080p'],
    duraciones: [5, 10, 15],
    modos: ['texto', 'imagen', 'referencia', 'plantilla'],
    creditosPorSegundo: {'480p': 11, '720p': 23, '1080p': 41},
    multiplicadorModo: {texto: 1, imagen: 1.2, referencia: 1.5, plantilla: 4},
  },
  {
    id: 'sim-seedance-fast',
    tipo: 'video',
    proveedor: 'simulado',
    nombre: 'Seedance 1 Pro Fast (simulado)',
    descripcion: 'Rápido y barato. Ideal para borradores.',
    resoluciones: ['480p', '720p'],
    duraciones: [5, 10, 15],
    modos: ['texto', 'imagen', 'referencia'],
    creditosPorSegundo: {'480p': 3, '720p': 6},
    multiplicadorModo: {texto: 1, imagen: 1.2, referencia: 1.5},
  },
  {
    id: 'sim-seedream-4',
    tipo: 'imagen',
    proveedor: 'simulado',
    nombre: 'Seedream 4 (simulado)',
    descripcion: 'Imágenes fotorrealistas a partir de texto o foto de referencia.',
    resoluciones: ['1024x1024', '1280x720', '720x1280'],
    modos: ['texto', 'imagen'],
    creditos: {'1024x1024': 3, '1280x720': 4, '720x1280': 4},
    multiplicadorModo: {texto: 1, imagen: 1.2},
  },
  // ── Modelos REALES (Replicate) — aparecen solo cuando el token r8_ está conectado ──
  {
    id: 'rep-seedance-flash',
    tipo: 'video',
    proveedor: 'replicate',
    nombre: 'Seedance 2.6 Flash',
    descripcion: 'Video real con audio nativo. El equilibrio precio/calidad.',
    resoluciones: ['720p', '1080p'],
    duraciones: [5, 10],
    modos: ['texto', 'imagen', 'referencia'],
    creditosPorSegundo: {'720p': 10, '1080p': 20},
    multiplicadorModo: {texto: 1, imagen: 1, referencia: 1},
  },
  {
    id: 'rep-seedance-pro',
    tipo: 'video',
    proveedor: 'replicate',
    nombre: 'Seedance 2.0 Pro',
    descripcion: 'Máxima calidad real con audio nativo, hasta 15 segundos.',
    resoluciones: ['480p', '720p', '1080p'],
    duraciones: [5, 10, 15],
    modos: ['texto', 'imagen', 'referencia'],
    creditosPorSegundo: {'480p': 8, '720p': 18, '1080p': 45},
    multiplicadorModo: {texto: 1, imagen: 1, referencia: 1},
  },
  {
    id: 'rep-seedream-4',
    tipo: 'imagen',
    proveedor: 'replicate',
    nombre: 'Seedream 4',
    descripcion: 'Imágenes fotorrealistas reales a partir de texto o foto.',
    resoluciones: ['1024x1024', '1280x720', '720x1280'],
    modos: ['texto', 'imagen'],
    creditos: {'1024x1024': 3, '1280x720': 4, '720x1280': 4},
    multiplicadorModo: {texto: 1, imagen: 1},
  },
];

export function listarModelos() {
  return CATALOGO;
}

export function buscarModelo(id) {
  return CATALOGO.find(m => m.id === id) ?? null;
}

/** Conversión de referencia: 1 crédito = US$0.01. */
export const USD_POR_CREDITO = 0.01;

/** Cuántos dólares reales representan N créditos. */
export function creditosAUsd(creditos) {
  return Math.round(creditos * USD_POR_CREDITO * 100) / 100;
}

/**
 * Costo en créditos de una generación.
 * Video: creditosPorSegundo[resolucion] × duracion × multiplicadorModo.
 * Imagen: creditos[resolucion] × multiplicadorModo.
 */
export function calcularCosto({tipo, modeloId, resolucion, duracion = 5, modo = 'texto'}) {
  const modelo = buscarModelo(modeloId);
  if (!modelo) throw new ApiError(400, `Modelo desconocido: ${modeloId}`);
  if (modelo.tipo !== tipo) throw new ApiError(400, `El modelo ${modeloId} no es de tipo ${tipo}`);
  if (!modelo.resoluciones.includes(resolucion)) {
    throw new ApiError(400, `Resolución ${resolucion} no soportada por ${modeloId}`);
  }
  if (modelo.modos && !modelo.modos.includes(modo)) {
    throw new ApiError(400, `Modo ${modo} no soportado por ${modeloId}`);
  }
  const mult = modelo.multiplicadorModo?.[modo] ?? 1;
  let creditos;
  if (tipo === 'video') {
    if (!modelo.duraciones.includes(duracion)) {
      throw new ApiError(400, `Duración ${duracion}s no soportada por ${modeloId}`);
    }
    creditos = Math.round(modelo.creditosPorSegundo[resolucion] * duracion * mult);
  } else {
    creditos = Math.round(modelo.creditos[resolucion] * mult);
  }
  return Math.max(1, creditos);
}

/**
 * Catálogo público para la app (precios incluidos).
 * @param {string[]|null} proveedoresActivos si se pasa, se ocultan los
 *   modelos cuyo proveedor no esté conectado (los reales aparecen solo
 *   después de pegar el token r8_…).
 * Cuando el proveedor REAL (Replicate) está conectado, los simulados se
 * OCULTAN: con token conectado se genera de verdad y se ve el costo
 * real — sin mezclar modelos de mentira en la lista.
 */
export function catalogoPublico(proveedoresActivos = null) {
  const soloReales = Array.isArray(proveedoresActivos) && proveedoresActivos.includes('replicate');
  return CATALOGO
    .filter(m => proveedoresActivos === null || proveedoresActivos.includes(m.proveedor))
    .filter(m => !(soloReales && m.proveedor === 'simulado'))
    .map(m => {
      const costoBase = calcularCosto({tipo: m.tipo, modeloId: m.id, resolucion: m.resoluciones[0], duracion: m.duraciones?.[0] ?? 5, modo: 'texto'});
      return {
        id: m.id, tipo: m.tipo, proveedor: m.proveedor, nombre: m.nombre,
        descripcion: m.descripcion, resoluciones: m.resoluciones,
        ...(m.duraciones ? {duraciones: m.duraciones} : {}),
        modos: m.modos,
        // Costo base (modo texto, resolución mínima) para mostrar en listas.
        costoBase,
        // ¿Cuántos dólares REALES representa? (para mostrar siempre).
        costoBaseUsd: creditosAUsd(costoBase),
        // Los simulados no gastan plata: la app lo avisa en la UI.
        esSimulado: m.proveedor === 'simulado',
      };
    });
}
