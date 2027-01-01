// ═══════════════════════════════════════════════════════════
// VideoTrack — Cola de generaciones (orquestación)
//
// Responsabilidades:
//  · Crear trabajos validando parámetros y cobrando créditos ATÓMICAMENTE
//    (transacción DB: consumo + saldo en el mismo bloque).
//  · Refrescar trabajos consultando al proveedor (polling server-side).
//  · Reembolsar automáticamente cuando el proveedor falla o cancela.
//  · Recuperar huérfanos tras un reinicio del servidor (estado 'procesando'
//    sin trabajo en memoria → fallido + reembolso).
// ═══════════════════════════════════════════════════════════

import {uid, recortar} from '../utils/id.js';
import {ahoraISO} from '../db.js';
import {ApiError} from '../middleware/auth.js';
import {buscarModelo, calcularCosto} from '../providers/pricing.js';

export function crearCola({db, registro, config}) {

  /** Registra un movimiento en el libro mayor y actualiza el saldo. */
  function registrarMovimiento({usuarioId, tipo, amount, descripcion, generacionId = null}) {
    try {
      db.exec('BEGIN');
      const usuario = db.prepare('SELECT saldo FROM usuarios WHERE id = ?').get(usuarioId);
      const saldoDespues = usuario.saldo + amount;
      if (saldoDespues < 0) {
        db.exec('ROLLBACK');
        throw new ApiError(402, 'Créditos insuficientes');
      }
      db.prepare('UPDATE usuarios SET saldo = ?, actualizado_en = ? WHERE id = ?')
        .run(saldoDespues, ahoraISO(), usuarioId);
      db.prepare(`INSERT INTO movimientos (id, usuario_id, tipo, amount, saldo_despues, descripcion, generacion_id, creado_en)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(uid('mov'), usuarioId, tipo, amount, saldoDespues, descripcion, generacionId, ahoraISO());
      db.exec('COMMIT');
      return saldoDespues;
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ya revertido */ }
      throw err;
    }
  }

  /**
   * Crea una generación: valida modelo/params, calcula costo, cobra y
   * despacha al proveedor. Devuelve la fila de generación.
   */
  async function crearGeneracion({usuario, tipo, modeloId, params}) {
    const prompt = String(params.prompt ?? '').trim();
    if (prompt.length < 3) throw new ApiError(400, 'El prompt es obligatorio (mínimo 3 caracteres)');
    if (prompt.length > 2000) throw new ApiError(400, 'El prompt no puede pasar de 2000 caracteres');

    const modelo = buscarModelo(modeloId);
    if (!modelo) throw new ApiError(400, `Modelo desconocido: ${modeloId}`);

    const costo = calcularCosto({tipo, modeloId, resolucion: params.resolucion, duracion: params.duracion ?? 5, modo: params.modo ?? 'texto'});

    // Validar referencias (si vienen) antes de cobrar.
    const referenciaIds = Array.isArray(params.referenciaIds) ? params.referenciaIds : [];
    const refsFila = [];
    for (const refId of referenciaIds) {
      const ref = db.prepare('SELECT id, tipo, archivo FROM referencias WHERE id = ? AND usuario_id = ?').get(refId, usuario.id);
      if (!ref) throw new ApiError(400, `Referencia inexistente: ${refId}`);
      refsFila.push(ref);
    }

    // Cobro atómico ANTES de despachar (después se reembolsa si falla).
    registrarMovimiento({
      usuarioId: usuario.id,
      tipo: 'consumo',
      amount: -costo,
      descripcion: `Generación ${tipo} · ${modeloId} · "${recortar(prompt, 40)}"`,
      generacionId: null, // se asigna abajo
    });

    const id = uid('gen');
    const paramsGuardados = JSON.stringify({
      prompt, modo: params.modo ?? 'texto', resolucion: params.resolucion,
      duracion: params.duracion ?? 5, referenciaIds,
    });
    db.prepare(`INSERT INTO generaciones (id, usuario_id, tipo, proveedor, modelo, params, estado, creditos_costo, creado_en, actualizado_en)
               VALUES (?, ?, ?, ?, ?, ?, 'encolado', ?, ?, ?)`)
      .run(id, usuario.id, tipo, modelo.proveedor, modeloId, paramsGuardados, costo, ahoraISO(), ahoraISO());

    // Vincular el consumo con la generación (auditoría).
    const mov = db.prepare(`SELECT id FROM movimientos
                            WHERE generacion_id IS NULL AND usuario_id = ? AND tipo = 'consumo'
                            ORDER BY creado_en DESC LIMIT 1`).get(usuario.id);
    if (mov) {
      db.prepare('UPDATE movimientos SET generacion_id = ? WHERE id = ?').run(id, mov.id);
    }

    try {
      const proveedor = registro.get(modelo.proveedor);
      if (!proveedor.conectado) {
        throw new ApiError(400, `Este modelo necesita ${modelo.proveedor} conectado — pegá el token r8_… en Panel Admin → Proveedores`);
      }
      const {trabajoId} = await proveedor.crearTrabajo({
        tipo, modelo: modeloId,
        params: JSON.parse(paramsGuardados),
        rutasReferencias: refsFila.map(r => r.archivo),
      });
      db.prepare(`UPDATE generaciones SET estado = 'procesando', proveedor_job_id = ?, actualizado_en = ? WHERE id = ?`)
        .run(trabajoId, ahoraISO(), id);
    } catch (err) {
      // El proveedor rechazó el trabajo → reembolso inmediato.
      db.prepare(`UPDATE generaciones SET estado = 'fallido', error = ?, actualizado_en = ? WHERE id = ?`)
        .run(err.message, ahoraISO(), id);
      registrarMovimiento({
        usuarioId: usuario.id, tipo: 'reembolso', amount: costo,
        descripcion: `Reembolso: proveedor rechazó la generación ${id}`, generacionId: id,
      });
      throw err;
    }

    return filaPublica(db.prepare('SELECT * FROM generaciones WHERE id = ?').get(id));
  }

  /**
   * Refresca una generación consultando su estado al proveedor.
   * Al terminar (éxito/fallo/cancelación) aplica reembolso si corresponde.
   */
  async function refrescarGeneracion(fila) {
    if (!['encolado', 'procesando'].includes(fila.estado)) return filaPublica(fila);
    const proveedor = registro.get(fila.proveedor);
    const estado = await proveedor.consultarTrabajo(fila.proveedor_job_id);

    if (estado.estado === 'exitoso') {
      // 💵 Costo REAL en dólares informado por el proveedor (Replicate
      // devuelve el monto exacto que cobró por esta predicción).
      if (estado.costoUsd != null) {
        db.prepare('UPDATE generaciones SET costo_usd = ? WHERE id = ?').run(estado.costoUsd, fila.id);
      }
      db.prepare(`UPDATE generaciones SET estado = 'exitoso', resultado = ?, actualizado_en = ? WHERE id = ?`)
        .run(JSON.stringify(estado.resultado), ahoraISO(), fila.id);
    } else if (estado.estado === 'fallido') {
      finalizarFallida(fila, estado.error ?? 'El proveedor reportó un fallo');
    } else if (estado.estado === 'cancelado') {
      db.prepare(`UPDATE generaciones SET estado = 'cancelado', actualizado_en = ? WHERE id = ?`)
        .run(ahoraISO(), fila.id);
      registrarMovimiento({
        usuarioId: fila.usuario_id, tipo: 'reembolso', amount: fila.creditos_costo,
        descripcion: `Reembolso: generación ${fila.id} cancelada`, generacionId: fila.id,
      });
    } else {
      // Sigue en proceso: guardar progreso.
      db.prepare(`UPDATE generaciones SET actualizado_en = ? WHERE id = ?`).run(ahoraISO(), fila.id);
    }
    return filaPublica(db.prepare('SELECT * FROM generaciones WHERE id = ?').get(fila.id));
  }

  function finalizarFallida(fila, mensaje) {
    db.prepare(`UPDATE generaciones SET estado = 'fallido', error = ?, actualizado_en = ? WHERE id = ?`)
      .run(mensaje, ahoraISO(), fila.id);
    // Reembolso idempotente: solo si no hubo reembolso previo.
    const ya = db.prepare('SELECT COUNT(*) c FROM movimientos WHERE generacion_id = ? AND tipo = ?').get(fila.id, 'reembolso');
    if (ya.c === 0) {
      registrarMovimiento({
        usuarioId: fila.usuario_id, tipo: 'reembolso', amount: fila.creditos_costo,
        descripcion: `Reembolso: generación ${fila.id} falló (${recortar(mensaje, 60)})`, generacionId: fila.id,
      });
    }
  }

  /** Cancela una generación en curso. */
  async function cancelarGeneracion(fila) {
    if (fila.estado !== 'procesando') throw new ApiError(400, 'Solo se pueden cancelar generaciones en proceso');
    const proveedor = registro.get(fila.proveedor);
    await proveedor.cancelarTrabajo(fila.proveedor_job_id);
    return refrescarGeneracion(fila);
  }

  /**
   * RECUPERACIÓN tras reinicio: trabajos 'encolado'/'procesando' cuyo
   * proveedor ya no los conoce → fallidos + reembolso. Los trabajos de
   * Replicate viven en la nube: si el token sigue conectado, se
   * consultan igual y terminan bien; si no, se reembolsan.
   */
  async function recuperarHuerfanos() {
    const pendientes = db.prepare(`SELECT * FROM generaciones WHERE estado IN ('encolado','procesando')`).all();
    let recuperadas = 0;
    for (const fila of pendientes) {
      const proveedor = registro.get(fila.proveedor);
      if (fila.proveedor === 'simulado') {
        const estado = await proveedor.consultarTrabajo(fila.proveedor_job_id);
        if (estado.estado === 'fallido') {
          finalizarFallida(fila, 'Servidor reiniciado: trabajo huérfano recuperado');
          recuperadas += 1;
        }
      } else if (!proveedor.conectado) {
        finalizarFallida(fila, `${fila.proveedor} quedó desconectado — se reembolsa`);
        recuperadas += 1;
      }
      // Proveedores reales conectados: el polling normal los retoma.
    }
    return recuperadas;
  }

  return {crearGeneracion, refrescarGeneracion, cancelarGeneracion, recuperarHuerfanos, registrarMovimiento};
}

/** Normaliza una fila DB para entregarla por la API. */
export function filaPublica(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    tipo: fila.tipo,
    proveedor: fila.proveedor,
    modelo: fila.modelo,
    params: JSON.parse(fila.params),
    estado: fila.estado,
    creditosCosto: fila.creditos_costo,
    // Costo real en dólares que cobró el proveedor (si aplicó).
    costoUsd: fila.costo_usd ?? null,
    error: fila.error,
    resultado: fila.resultado ? JSON.parse(fila.resultado) : null,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
  };
}
