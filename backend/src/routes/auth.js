// ═══════════════════════════════════════════════════════════
// VideoTrack — Rutas de autenticación
// POST /api/auth/registro · POST /api/auth/login · GET /api/auth/me
// ═══════════════════════════════════════════════════════════

import {Router} from 'express';
import {hashPassword, verificarPassword, firmarToken} from '../auth/servicio.js';
import {ApiError, requerirAuth} from '../middleware/auth.js';
import {uid, validarEmail} from '../utils/id.js';
import {ahoraISO} from '../db.js';

export function rutaAuth({db, config, cola}) {
  const router = Router();
  const auth = requerirAuth(db, config);

  function usuarioPublico(u) {
    return {id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, saldo: u.saldo, creadoEn: u.creado_en};
  }

  router.post('/registro', (req, res, next) => {
    try {
      const {nombre, email, password} = req.body ?? {};
      if (!nombre || String(nombre).trim().length < 2) throw new ApiError(400, 'El nombre es obligatorio (mínimo 2 caracteres)');
      if (!validarEmail(email)) throw new ApiError(400, 'Email inválido');
      if (!password || String(password).length < 6) throw new ApiError(400, 'La contraseña debe tener al menos 6 caracteres');

      const existe = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(String(email).trim().toLowerCase());
      if (existe) throw new ApiError(409, 'Ya existe una cuenta con ese email');

      // El primer usuario del sistema se convierte en admin automáticamente.
      const total = db.prepare('SELECT COUNT(*) c FROM usuarios').get().c;
      const rol = total === 0 ? 'admin' : 'usuario';
      const id = uid('u');
      const ahora = ahoraISO();
      db.prepare(`INSERT INTO usuarios (id, nombre, email, password_hash, rol, saldo, creado_en, actualizado_en)
                 VALUES (?, ?, ?, ?, ?, 0, ?, ?)`)
        .run(id, String(nombre).trim(), String(email).trim().toLowerCase(), hashPassword(String(password)), rol, ahora, ahora);

      // Créditos de bienvenida (datos simulados).
      cola.registrarMovimiento({
        usuarioId: id, tipo: 'recarga', amount: config.creditosBienvenida,
        descripcion: 'Créditos de bienvenida (simulados)',
      });

      const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
      const token = firmarToken({sub: id, rol}, {secret: config.jwtSecret, expira: config.tokenExpira});
      res.status(201).json({token, usuario: usuarioPublico(usuario)});
    } catch (err) { next(err); }
  });

  router.post('/login', (req, res, next) => {
    try {
      const {email, password} = req.body ?? {};
      if (!email || !password) throw new ApiError(400, 'Email y contraseña requeridos');
      const usuario = db.prepare('SELECT * FROM usuarios WHERE email = ?').get(String(email).trim().toLowerCase());
      if (!usuario || !verificarPassword(String(password), usuario.password_hash)) {
        throw new ApiError(401, 'Email o contraseña incorrectos');
      }
      const token = firmarToken({sub: usuario.id, rol: usuario.rol}, {secret: config.jwtSecret, expira: config.tokenExpira});
      res.json({token, usuario: usuarioPublico(usuario)});
    } catch (err) { next(err); }
  });

  router.get('/me', auth, (req, res) => {
    const u = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.usuario.id);
    res.json({usuario: usuarioPublico(u)});
  });

  return router;
}
