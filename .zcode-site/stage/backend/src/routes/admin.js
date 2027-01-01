// ═══════════════════════════════════════════════════════════
// VideoTrack — Rutas de administración (solo rol admin)
// GET    /api/admin/stats        métricas globales
// GET    /api/admin/usuarios     listado con saldo
// POST   /api/admin/usuarios/:id/creditos   ajuste (+ o −) con motivo
// GET    /api/admin/generaciones todas las generaciones
// GET    /api/admin/proveedores  estado de los proveedores
// PUT    /api/admin/proveedores/replicate/token   conectar token r8_…
// DELETE /api/admin/proveedores/replicate/token   desconectar
// ═══════════════════════════════════════════════════════════

import {Router} from 'express';
import {ApiError, requerirAdmin} from '../middleware/auth.js';
import {filaPublica} from '../jobs/cola.js';
import {ahoraISO} from '../db.js';

function enmascarar(token) {
  return `${token.slice(0, 3)}••••${token.slice(-4)}`;
}

export function rutaAdmin({db, cola, registro}) {
  const router = Router();

  router.use(requerirAdmin);

  router.get('/stats', (_req, res) => {
    const usuarios = db.prepare('SELECT COUNT(*) c FROM usuarios').get().c;
    const generaciones = db.prepare(`SELECT COUNT(*) total,
                                     SUM(CASE WHEN estado='exitoso' THEN 1 ELSE 0 END) exitosas,
                                     SUM(CASE WHEN estado='fallido' THEN 1 ELSE 0 END) fallidas
                                     FROM generaciones`).get();
    const creditos = db.prepare(`SELECT
                                     COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0) emitidos,
                                     COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END), 0) consumidos
                                   FROM movimientos`).get();
    const circulando = db.prepare('SELECT COALESCE(SUM(saldo), 0) s FROM usuarios').get().s;
    res.json({
      usuarios,
      generaciones: {total: generaciones.total ?? 0, exitosas: generaciones.exitosas ?? 0, fallidas: generaciones.fallidas ?? 0},
      creditos: {emitidos: creditos.emitidos, consumidos: creditos.consumidos, circulando: circulando},
    });
  });

  router.get('/usuarios', (_req, res) => {
    const filas = db.prepare(`
      SELECT u.id, u.nombre, u.email, u.rol, u.saldo, u.creado_en,
             (SELECT COUNT(*) FROM generaciones g WHERE g.usuario_id = u.id) generaciones
      FROM usuarios u ORDER BY u.creado_en DESC`).all();
    res.json({usuarios: filas.map(u => ({
      id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, saldo: u.saldo,
      generaciones: u.generaciones, creadoEn: u.creado_en,
    }))});
  });

  router.post('/usuarios/:id/creditos', (req, res, next) => {
    try {
      const {amount, motivo} = req.body ?? {};
      const entero = Number(amount);
      if (!Number.isInteger(entero) || entero === 0) throw new ApiError(400, 'amount debe ser un entero distinto de 0 (+ acredita, − debita)');
      const objetivo = db.prepare('SELECT id, nombre FROM usuarios WHERE id = ?').get(req.params.id);
      if (!objetivo) throw new ApiError(404, 'Usuario no encontrado');
      const saldo = cola.registrarMovimiento({
        usuarioId: objetivo.id, tipo: 'ajuste', amount: entero,
        descripcion: motivo ? `Ajuste admin: ${motivo}` : 'Ajuste administrativo',
      });
      res.json({usuarioId: objetivo.id, saldo});
    } catch (err) { next(err); }
  });

  router.get('/generaciones', (req, res) => {
    const limite = Math.min(Number(req.query.limite) || 100, 500);
    res.json({generaciones: db.prepare('SELECT * FROM generaciones ORDER BY creado_en DESC LIMIT ?').all(limite).map(filaPublica)});
  });

  router.get('/proveedores', (_req, res) => {
    res.json({proveedores: registro.listar()});
  });

  // Conectar Replicate: valida el token contra la API real ANTES de
  // guardarlo. Si es válido, queda persistido y sobrevive reinicios.
  router.put('/proveedores/replicate/token', async (req, res, next) => {
    try {
      const token = String(req.body?.token ?? '').trim();
      if (!token.startsWith('r8_')) {
        throw new ApiError(400, 'El token de Replicate empieza con "r8_" — copialo completo de replicate.com/account/api-tokens');
      }
      if (token.length < 12) {
        throw new ApiError(400, 'El token parece incompleto — copialo completo de replicate.com/account/api-tokens');
      }
      const adaptador = registro.get('replicate');
      const {cuenta} = await adaptador.validarToken(token);
      db.prepare(`INSERT INTO proveedores_tokens (proveedor_id, token, cuenta, creado_en, actualizado_en)
                 VALUES ('replicate', ?, ?, ?, ?)
                 ON CONFLICT(proveedor_id) DO UPDATE SET
                   token = excluded.token, cuenta = excluded.cuenta, actualizado_en = excluded.actualizado_en`)
        .run(token, cuenta, ahoraISO(), ahoraISO());
      registro.setTokenProveedor('replicate', token, cuenta);
      res.json({conectado: true, token: enmascarar(token), cuenta});
    } catch (err) { next(err); }
  });

  // Desconectar Replicate: borra el token guardado y bloquea los modelos reales.
  router.delete('/proveedores/replicate/token', (_req, res) => {
    db.prepare('DELETE FROM proveedores_tokens WHERE proveedor_id = ?').run('replicate');
    registro.borrarTokenProveedor('replicate');
    res.json({conectado: false});
  });

  return router;
}
