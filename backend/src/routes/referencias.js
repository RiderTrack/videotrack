// ═══════════════════════════════════════════════════════════
// VideoTrack — Rutas de referencias (fotos/videos del usuario)
// POST   /api/referencias        (multipart: campo "archivo")
// GET    /api/referencias
// DELETE /api/referencias/:id
// Los archivos se guardan en uploads/ y se sirven en /archivos/.
// ═══════════════════════════════════════════════════════════

import fs from 'node:fs';
import path from 'node:path';
import {Router} from 'express';
import multer from 'multer';
import {ApiError} from '../middleware/auth.js';
import {uid} from '../utils/id.js';
import {ahoraISO} from '../db.js';

export function rutaReferencias({db, config}) {
  const router = Router();

  const almacen = multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(config.uploadsDir, 'referencias');
      fs.mkdirSync(dir, {recursive: true});
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      // Nombre aleatorio: nunca exponer el original.
      const ext = path.extname(file.originalname ?? '').toLowerCase() || '';
      cb(null, `${uid('ref')}${ext}`);
    },
  });

  const subir = multer({
    storage: almacen,
    limits: {fileSize: config.subidaMaxMB * 1024 * 1024},
    fileFilter: (_req, file, cb) => {
      const esImagen = file.mimetype?.startsWith('image/');
      const esVideo = file.mimetype?.startsWith('video/');
      if (!esImagen && !esVideo) {
        cb(new ApiError(400, 'Solo se aceptan imágenes o videos como referencia'));
        return;
      }
      cb(null, true);
    },
  });

  router.post('/', subir.single('archivo'), (req, res, next) => {
    try {
      if (!req.file) throw new ApiError(400, 'Falta el archivo (campo "archivo")');
      const tipo = req.file.mimetype.startsWith('video/') ? 'video' : 'imagen';
      const id = uid('ref');
      const relativo = `referencias/${path.basename(req.file.path)}`;
      db.prepare(`INSERT INTO referencias (id, usuario_id, tipo, archivo, mime, tamano, creado_en)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(id, req.usuario.id, tipo, relativo, req.file.mimetype, req.file.size, ahoraISO());
      const fila = db.prepare('SELECT * FROM referencias WHERE id = ?').get(id);
      res.status(201).json({
        id: fila.id, tipo: fila.tipo, url: `/archivos/${fila.archivo}`,
        tamano: fila.tamano, creadoEn: fila.creado_en,
      });
    } catch (err) { next(err); }
  });

  router.get('/', (req, res) => {
    const filas = db.prepare('SELECT * FROM referencias WHERE usuario_id = ? ORDER BY creado_en DESC').all(req.usuario.id);
    res.json({referencias: filas.map(f => ({
      id: f.id, tipo: f.tipo, url: `/archivos/${f.archivo}`, tamano: f.tamano, creadoEn: f.creado_en,
    }))});
  });

  router.delete('/:id', (req, res, next) => {
    try {
      const fila = db.prepare('SELECT * FROM referencias WHERE id = ? AND usuario_id = ?').get(req.params.id, req.usuario.id);
      if (!fila) throw new ApiError(404, 'Referencia no encontrada');
      db.prepare('DELETE FROM referencias WHERE id = ?').run(fila.id);
      fs.rm(path.join(config.uploadsDir, fila.archivo), {force: true});
      res.json({ok: true});
    } catch (err) { next(err); }
  });

  return router;
}
