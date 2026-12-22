// ═══════════════════════════════════════════════════════════
// VideoTrack — Middleware de autenticación y roles
// ═══════════════════════════════════════════════════════════

import {verificarToken} from '../auth/servicio.js';

export class ApiError extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}

/** Exige header Authorization: Bearer <jwt>. Carga el usuario en req.usuario. */
export function requerirAuth(db, config) {
  return (req, _res, next) => {
    try {
      const encabezado = req.headers.authorization ?? '';
      const token = encabezado.startsWith('Bearer ') ? encabezado.slice(7) : null;
      if (!token) throw new ApiError(401, 'No autenticado: falta el token');
      let claims;
      try {
        claims = verificarToken(token, config.jwtSecret);
      } catch {
        throw new ApiError(401, 'Token inválido o expirado');
      }
      const usuario = db.prepare('SELECT id, nombre, email, rol, saldo FROM usuarios WHERE id = ?').get(claims.sub);
      if (!usuario) throw new ApiError(401, 'Usuario ya no existe');
      req.usuario = usuario;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Exige rol admin (usar SIEMPRE después de requerirAuth). */
export function requerirAdmin(_req, _res, next) {
  if (_req.usuario?.rol !== 'admin') {
    next(new ApiError(403, 'Solo administradores'));
    return;
  }
  next();
}
