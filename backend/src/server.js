// ═══════════════════════════════════════════════════════════
// VideoTrack — Ensamblado de la aplicación Express (factory)
// server.js crea la app; index.js la levanta. Los tests crean
// instancias aisladas con DB en memoria.
// ═══════════════════════════════════════════════════════════

import path from 'node:path';
import express from 'express';
import {crearDb} from './db.js';
import {crearConfig} from './config.js';
import {crearRegistro} from './providers/registry.js';
import {crearCola} from './jobs/cola.js';
import {requerirAuth} from './middleware/auth.js';
import {crearRateLimit, noEncontrado, manejarErrores} from './middleware/comunes.js';
import {rutaAuth} from './routes/auth.js';
import {rutaUsuarios} from './routes/usuarios.js';
import {rutaCreditos} from './routes/creditos.js';
import {rutaReferencias} from './routes/referencias.js';
import {rutaGeneraciones} from './routes/generaciones.js';
import {rutaAdmin} from './routes/admin.js';

export function crearApp(overrides = {}) {
  const config = crearConfig(overrides);
  const db = crearDb(overrides.dbPath ?? config.dbPath);
  const registro = crearRegistro(config, db);
  const cola = crearCola({db, registro, config});
  const auth = requerirAuth(db, config);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // CORS: la app (web/Android WebView) vive en otro origen que el backend.
  // Esqueleto: orígenes permitidos configurables, default '*' para desarrollo.
  const origenes = process.env.CORS_ORIGENES?.split(',').map(o => o.trim()) ?? ['*'];
  app.use((req, res, next) => {
    const origen = req.headers.origin;
    if (origen && (origenes.includes('*') || origenes.includes(origen))) {
      res.setHeader('Access-Control-Allow-Origin', origen);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    next();
  });

  app.use(crearRateLimit({ventanaMs: config.rateLimitVentanaMs, max: config.rateLimitMax}));
  app.use(express.json({limit: '2mb'}));

  // Archivos servidos (pósters y referencias). Skeleton: lectura pública
  // por paths aleatorios; en producción mover detrás de URLs firmadas.
  app.use('/archivos', express.static(config.uploadsDir, {maxAge: '1h'}));

  app.get('/api/salud', (_req, res) => {
    res.json({
      ok: true, servicio: 'videotrack-backend', version: '1.4.0',
      hora: new Date().toISOString(),
    });
  });

  app.use('/api/auth', rutaAuth({db, config, cola}));
  app.use('/api/usuarios', auth, rutaUsuarios({db}));
  app.use('/api/creditos', auth, rutaCreditos({db, cola}));
  app.use('/api/referencias', auth, rutaReferencias({db, config}));
  app.use('/api/generaciones', auth, rutaGeneraciones({db, cola, registro}));
  app.use('/api/admin', auth, rutaAdmin({db, cola, registro}));

  // Frontend web (despliegue integrado): sirve el dist de Vite y
  // cualquier ruta que no sea /api ni /archivos cae al index.html (SPA).
  if (config.frontendDir) {
    app.use(express.static(config.frontendDir, {index: 'index.html', maxAge: '1h'}));
    app.get(/^(?!\/api(\/|$)|\/archivos(\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(config.frontendDir, 'index.html'));
    });
  }

  app.use(noEncontrado);
  app.use(manejarErrores);

  return {app, db, config, registro, cola};
}
