// ═══════════════════════════════════════════════════════════
// VideoTrack — Rutas de créditos
// GET /api/creditos           saldo + movimientos (libro mayor)
// GET /api/creditos/paquetes  paquetes de recarga (SIMULADOS)
// POST /api/creditos/recargar recarga simulada (sin pasarela real)
// ═══════════════════════════════════════════════════════════

import {Router} from 'express';
import {ApiError} from '../middleware/auth.js';

// Paquetes simulados: al activar una pasarela real (Stripe, MercadoPago…)
// este catálogo sigue igual y solo cambia el endpoint de pago.
const PAQUETES = [
  {id: 'starter', creditos: 100, precioUsd: 1.0, bono: 0, descripcion: 'Para probar: ~19 clips Flash 720p de 5s'},
  {id: 'creador', creditos: 500, precioUsd: 5.0, bono: 50, descripcion: 'Bono de 50 créditos extra'},
  {id: 'estudio', creditos: 2000, precioUsd: 20.0, bono: 400, descripcion: 'Bono de 400 créditos extra — el mejor valor'},
];

export function rutaCreditos({db, cola}) {
  const router = Router();

  router.get('/', (req, res) => {
    const movimientos = db.prepare(
      `SELECT id, tipo, amount, saldo_despues, descripcion, generacion_id, creado_en
       FROM movimientos WHERE usuario_id = ? ORDER BY creado_en DESC LIMIT 100`
    ).all(req.usuario.id);
    res.json({saldo: req.usuario.saldo, movimientos});
  });

  router.get('/paquetes', (_req, res) => {
    res.json({paquetes: PAQUETES, simulado: true});
  });

  router.post('/recargar', (req, res, next) => {
    try {
      const {paqueteId} = req.body ?? {};
      const paquete = PAQUETES.find(p => p.id === paqueteId);
      if (!paquete) throw new ApiError(400, `Paquete desconocido: ${paqueteId}`);
      const total = paquete.creditos + paquete.bono;
      const saldo = cola.registrarMovimiento({
        usuarioId: req.usuario.id,
        tipo: 'recarga',
        amount: total,
        descripcion: `Recarga simulada «${paquete.id}» (US$${paquete.precioUsd.toFixed(2)} — sin cobro real)`,
      });
      res.status(201).json({saldo, acreditados: total, paquete, simulado: true});
    } catch (err) { next(err); }
  });

  return router;
}
