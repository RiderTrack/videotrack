// ═══════════════════════════════════════════════════════════
// VideoTrack — Autenticación
// Passwords con bcrypt (nunca en texto plano), sesiones con JWT firmado.
// ═══════════════════════════════════════════════════════════

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export function hashPassword(plain) {
  return bcrypt.hashSync(plain, 10);
}

export function verificarPassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

export function firmarToken(payload, {secret, expira}) {
  return jwt.sign(payload, secret, {expiresIn: expira});
}

export function verificarToken(token, secret) {
  return jwt.verify(token, secret);
}
