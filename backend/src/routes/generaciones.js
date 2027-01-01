// ═══════════════════════════════════════════════════════════
// VideoTrack — Rutas de generaciones
// GET  /api/generaciones/modelos     catálogo con precios
// POST /api/generaciones             crear (cobra créditos)
// GET  /api/generaciones             historial del usuario
// GET  /api/generaciones/:id         detalle (refresca estado)
// POST /api/generaciones/:id/cancelar
// POST /api/generaciones/:id/reintentar
// ═══════════════════════════════════════════════════════════

import {Router} from 'express';
import {ApiError} from '../middleware/auth.js';
import {catalogoPublico} from '../providers/pricing.js';
import {filaPublica} from '../jobs/cola.js';
import {calcularCosto, creditosAUsd} from '../providers/pricing.js';

export function rutaGeneraciones({db, cola, registro}) {
  const router = Router();

  router.get('/modelos', (_req, res) => {
    const proveedores = registro.listar();
    // Los modelos reales solo se ofrecen cuando su proveedor está conectado
    // (los simulados siempre). Así nadie elige "video real" sin token.
    const activos = proveedores.filter(p => p.conectado).map(p => p.id);
    res.json({modelos: catalogoPublico(activos), proveedores});
  });

  /** Cotización: costo en créditos + dólares reales ANTES de generar. */
  router.get('/costo', (req, res, next) => {
    try {
      const {tipo, modeloId, resolucion, duracion, modo} = req.query;
      const costo = calcularCosto({
        tipo: String(tipo), modeloId: String(modeloId),
        resolucion: String(resolucion), duracion: Number(duracion) || 5, modo: String(modo ?? 'texto'),
      });
      res.json({costo, costoUsd: creditosAUsd(costo)});
    } catch (err) { next(err); }
  });

  router.post('/', async (req, res, next) => {
    try {
      const {tipo, modeloId, params} = req.body ?? {};
      if (!['video', 'imagen'].includes(tipo)) throw new ApiError(400, 'tipo debe ser "video" o "imagen"');
      if (!modeloId) throw new ApiError(400, 'modeloId es obligatorio');

      // Chequeo previo de saldo para dar un 402 claro antes de crear nada.
      const costo = calcularCosto({
        tipo, modeloId,
        resolucion: params?.resolucion, duracion: params?.duracion ?? 5, modo: params?.modo ?? 'texto',
      });
      if (req.usuario.saldo < costo) {
        throw new ApiError(402, `Créditos insuficientes: necesitás ${costo} y tenés ${req.usuario.saldo}`);
      }

      const generacion = await cola.crearGeneracion({usuario: req.usuario, tipo, modeloId, params: params ?? {}});
      res.status(201).json({generacion});
    } catch (err) { next(err); }
  });

  router.get('/', (req, res) => {
    const {tipo, estado, limite} = req.query;
    let sql = 'SELECT * FROM generaciones WHERE usuario_id = ?';
    const args = [req.usuario.id];
    if (tipo) { sql += ' AND tipo = ?'; args.push(String(tipo)); }
    if (estado) { sql += ' AND estado = ?'; args.push(String(estado)); }
    sql += ' ORDER BY creado_en DESC LIMIT ?';
    args.push(Math.min(Number(limite) || 50, 200));
    res.json({generaciones: db.prepare(sql).all(...args).map(filaPublica)});
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const fila = db.prepare('SELECT * FROM generaciones WHERE id = ? AND usuario_id = ?').get(req.params.id, req.usuario.id);
      if (!fila) throw new ApiError(404, 'Generación no encontrada');
      // Polling server-side: refresca contra el proveedor antes de responder.
      const generacion = await cola.refrescarGeneracion(fila);
      const saldo = db.prepare('SELECT saldo FROM usuarios WHERE id = ?').get(req.usuario.id).saldo;
      res.json({generacion, saldo});
    } catch (err) { next(err); }
  });

  router.post('/:id/cancelar', async (req, res, next) => {
    try {
      const fila = db.prepare('SELECT * FROM generaciones WHERE id = ? AND usuario_id = ?').get(req.params.id, req.usuario.id);
      if (!fila) throw new ApiError(404, 'Generación no encontrada');
      const generacion = await cola.cancelarGeneracion(fila);
      const saldo = db.prepare('SELECT saldo FROM usuarios WHERE id = ?').get(req.usuario.id).saldo;
      res.json({generacion, saldo});
    } catch (err) { next(err); }
  });

  router.post('/:id/reintentar', async (req, res, next) => {
    try {
      const fila = db.prepare('SELECT * FROM generaciones WHERE id = ? AND usuario_id = ?').get(req.params.id, req.usuario.id);
      if (!fila) throw new ApiError(404, 'Generación no encontrada');
      if (['procesando', 'encolado'].includes(fila.estado)) throw new ApiError(400, 'La generación sigue en proceso');
      const params = JSON.parse(fila.params);
      const generacion = await cola.crearGeneracion({usuario: req.usuario, tipo: fila.tipo, modeloId: fila.modelo, params});
      res.status(201).json({generacion});
    } catch (err) { next(err); }
  });

  return router;
}
