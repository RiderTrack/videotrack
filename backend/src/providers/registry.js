// ═══════════════════════════════════════════════════════════
// VideoTrack — Registro de proveedores
// Punto único de registro: agregar un proveedor nuevo = crear su
// adaptador y sumarlo acá. Rutas y UI no cambian.
// ═══════════════════════════════════════════════════════════

import {ProveedorSimulado} from './simulado.js';
import {ReplicateAdapter} from './replicate.js';
import {BytePlusAdapter} from './byteplus.js';
import {FalAdapter} from './fal.js';

export function crearRegistro(config) {
  const proveedores = new Map();
  const sim = new ProveedorSimulado({
    uploadsDir: config.uploadsDir,
    tasaFallo: config.sim.tasaFallo,
    minMs: config.sim.minMs,
    maxMs: config.sim.maxMs,
  });
  proveedores.set('simulado', sim);
  proveedores.set('replicate', new ReplicateAdapter());
  proveedores.set('byteplus', new BytePlusAdapter());
  proveedores.set('fal', new FalAdapter());

  return {
    /** Adaptador por id (lanza 404 si no existe). */
    get(id) {
      const p = proveedores.get(id);
      if (!p) {
        const err = new Error(`Proveedor desconocido: ${id}`);
        err.status = 404;
        throw err;
      }
      return p;
    },
    /** Estado de todos los proveedores para el panel admin. */
    listar() {
      return [...proveedores.values()].map(p => ({
        id: p.id, nombre: p.nombre, conectado: p.conectado, requerimiento: p.requerimiento,
      }));
    },
    /** Proveedor simulado (el backend lo usa para colas/limpieza). */
    simulado: sim,
  };
}
