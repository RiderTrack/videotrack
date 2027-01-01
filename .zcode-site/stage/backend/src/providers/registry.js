// ═══════════════════════════════════════════════════════════
// VideoTrack — Registro de proveedores
// Punto único de registro: agregar un proveedor nuevo = crear su
// adaptador y sumarlo acá. Rutas y UI no cambian.
//
// El token de Replicate vive en la tabla proveedores_tokens (lo pega
// el admin desde la app); al arrancar, el registro lo carga solo.
// ═══════════════════════════════════════════════════════════

import {ProveedorSimulado} from './simulado.js';
import {ReplicateAdapter} from './replicate.js';
import {BytePlusAdapter} from './byteplus.js';
import {FalAdapter} from './fal.js';

export function crearRegistro(config, db = null) {
  const proveedores = new Map();
  const sim = new ProveedorSimulado({
    uploadsDir: config.uploadsDir,
    tasaFallo: config.sim.tasaFallo,
    minMs: config.sim.minMs,
    maxMs: config.sim.maxMs,
  });
  const replicate = new ReplicateAdapter({uploadsDir: config.uploadsDir});
  proveedores.set('simulado', sim);
  proveedores.set('replicate', replicate);
  proveedores.set('byteplus', new BytePlusAdapter());
  proveedores.set('fal', new FalAdapter());

  // Arranque: recupera el token guardado (si el admin lo conectó alguna vez).
  if (db) {
    try {
      const fila = db.prepare("SELECT token, cuenta FROM proveedores_tokens WHERE proveedor_id = 'replicate'").get();
      if (fila?.token) replicate.setToken(fila.token, fila.cuenta ?? null);
    } catch { /* tabla inexistente en bases viejas: se ignora */ }
  }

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
      return [...proveedores.values()].map(p => {
        const info = {
          id: p.id, nombre: p.nombre, conectado: p.conectado, requerimiento: p.requerimiento,
        };
        if (p.id === 'replicate' && p.conectado) {
          info.token = p.tokenEnmascarado();
          info.cuenta = p.cuenta;
        }
        return info;
      });
    },
    /** Conecta un token ya validado en el adaptador. */
    setTokenProveedor(id, token, cuenta) {
      proveedores.get(id)?.setToken?.(token, cuenta);
    },
    /** Desconecta el token del adaptador. */
    borrarTokenProveedor(id) {
      proveedores.get(id)?.borrarToken?.();
    },
    /** Proveedor simulado (el backend lo usa para colas/limpieza). */
    simulado: sim,
  };
}
