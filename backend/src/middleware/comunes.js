// ═══════════════════════════════════════════════════════════
// VideoTrack — Middleware transversales
// Manejador central de errores + rate limit simple por IP.
// ═══════════════════════════════════════════════════════════

import {ApiError} from './auth.js';

/** Rate limit en memoria por IP (ventana deslizante). Suficiente para el esqueleto. */
export function crearRateLimit({ventanaMs, max}) {
  const hits = new Map(); // ip -> {inicio, count}
  return (req, res, next) => {
    const ip = req.ip ?? 'desconocida';
    const ahora = Date.now();
    let registro = hits.get(ip);
    if (!registro || ahora - registro.inicio > ventanaMs) {
      registro = {inicio: ahora, count: 0};
      hits.set(ip, registro);
    }
    registro.count += 1;
    if (registro.count > max) {
      res.status(429).json({error: 'Demasiadas solicitudes, esperá un momento'});
      return;
    }
    next();
  };
}

/** 404 JSON consistente para rutas inexistentes. */
export function noEncontrado(_req, res) {
  res.status(404).json({error: 'Ruta no encontrada'});
}

/** Traduce cualquier error a JSON {error} con el status correcto. */
export function manejarErrores(err, _req, res, _next) {
  const status = err instanceof ApiError ? err.status : (err.status ?? 500);
  const mensaje = err instanceof ApiError ? err.message : 'Error interno del servidor';
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({error: mensaje, ...(err.detalles ? {detalles: err.detalles} : {})});
}
