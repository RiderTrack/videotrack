// ═══════════════════════════════════════════════════════════
// VideoTrack — Rutas de usuario
// GET /api/usuarios/perfil · PATCH /api/usuarios/perfil
// ═══════════════════════════════════════════════════════════

import {Router} from 'express';
import {ApiError} from '../middleware/auth.js';
import {hashPassword, verificarPassword} from '../auth/servicio.js';
import {ahoraISO} from '../db.js';

export function rutaUsuarios({db}) {
  const router = Router();

  router.get('/perfil', (req, res) => {
    const u = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.usuario.id);
    const stats = db.prepare(`SELECT COUNT(*) total,
                              SUM(CASE WHEN estado = 'exitoso' THEN 1 ELSE 0 END) exitosas,
                              SUM(CASE WHEN estado = 'fallido' THEN 1 ELSE 0 END) fallidas
                              FROM generaciones WHERE usuario_id = ?`).get(req.usuario.id);
    res.json({
      usuario: {id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, saldo: u.saldo, creadoEn: u.creado_en},
      stats: {total: stats.total ?? 0, exitosas: stats.exitosas ?? 0, fallidas: stats.fallidas ?? 0},
    });
  });

  router.patch('/perfil', (req, res, next) => {
    try {
      const {nombre, passwordActual, passwordNueva} = req.body ?? {};
      const u = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.usuario.id);

      if (nombre !== undefined) {
        if (String(nombre).trim().length < 2) throw new ApiError(400, 'El nombre debe tener al menos 2 caracteres');
        db.prepare('UPDATE usuarios SET nombre = ?, actualizado_en = ? WHERE id = ?')
          .run(String(nombre).trim(), ahoraISO(), u.id);
      }
      if (passwordNueva) {
        if (!passwordActual) throw new ApiError(400, 'Ingresá tu contraseña actual para cambiarla');
        if (!verificarPassword(String(passwordActual), u.password_hash)) throw new ApiError(401, 'Contraseña actual incorrecta');
        if (String(passwordNueva).length < 6) throw new ApiError(400, 'La nueva contraseña debe tener al menos 6 caracteres');
        db.prepare('UPDATE usuarios SET password_hash = ?, actualizado_en = ? WHERE id = ?')
          .run(hashPassword(String(passwordNueva)), ahoraISO(), u.id);
      }
      const actualizado = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(u.id);
      res.json({usuario: {id: actualizado.id, nombre: actualizado.nombre, email: actualizado.email, rol: actualizado.rol, saldo: actualizado.saldo, creadoEn: actualizado.creado_en}});
    } catch (err) { next(err); }
  });

  return router;
}
