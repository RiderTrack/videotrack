// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Login
// ═══════════════════════════════════════════════════════════

import {useState} from 'react';
import {Clapperboard, LogIn} from 'lucide-react';
import {useNav} from '../App';
import {useAuth} from '../core/auth';
import {useToast} from '../core/toast';
import {ApiError} from '../core/api';
import {Boton, Campo} from '../components/ui';

export default function Login() {
  const {ir, volver} = useNav();
  const {login} = useAuth();
  const {mostrar} = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) { setError('Completá email y contraseña'); return; }
    setCargando(true);
    try {
      const u = await login(email.trim(), password);
      mostrar('exito', `Bienvenido de vuelta, ${u.nombre}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error inesperado');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <div className="animar-entrada">
        <button onClick={() => volver()} className="mb-6 flex items-center gap-2 text-sm text-texto2 hover:text-texto">
          ← Volver
        </button>

        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-acento to-acento2/60 shadow-xl shadow-acento/25">
            <Clapperboard size={26} color="white" />
          </div>
          <h1 className="text-2xl font-extrabold">Iniciar sesión</h1>
          <p className="text-sm text-texto2">Entrá a tu estudio VideoTrack</p>
        </div>

        <form onSubmit={enviar} className="flex flex-col gap-3.5">
          <Campo
            etiqueta="EMAIL" type="email" placeholder="vos@email.com" autoComplete="email"
            value={email} onChange={e => setEmail(e.target.value)}
          />
          <Campo
            etiqueta="CONTRASEÑA" type="password" placeholder="••••••••" autoComplete="current-password"
            value={password} onChange={e => setPassword(e.target.value)}
          />
          {error && <p className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
          <Boton type="submit" ancho cargando={cargando}>
            <LogIn size={18} /> Entrar
          </Boton>
        </form>

        <p className="mt-6 text-center text-sm text-texto2">
          ¿No tenés cuenta?{' '}
          <button onClick={() => ir('registro')} className="font-bold text-acento-suave hover:text-acento">
            Registrate gratis
          </button>
        </p>
      </div>
    </div>
  );
}
