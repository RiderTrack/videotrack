// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Registro
// ═══════════════════════════════════════════════════════════

import {useState} from 'react';
import {Gift, UserRoundPlus} from 'lucide-react';
import {useNav} from '../App';
import {useAuth} from '../core/auth';
import {useToast} from '../core/toast';
import {ApiError} from '../core/api';
import {Boton, Campo} from '../components/ui';

export default function Registro() {
  const {ir, volver} = useNav();
  const {registro} = useAuth();
  const {mostrar} = useToast();
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (nombre.trim().length < 2) { setError('Tu nombre debe tener al menos 2 letras'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('El email no parece válido'); return; }
    if (password.length < 6) { setError('La contraseña necesita 6 caracteres o más'); return; }
    if (password !== password2) { setError('Las contraseñas no coinciden'); return; }
    setCargando(true);
    try {
      await registro(nombre.trim(), email.trim(), password);
      mostrar('exito', 'Cuenta creada — 100 créditos de bienvenida acreditados');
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

        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <h1 className="text-2xl font-extrabold">Crear cuenta</h1>
          <p className="text-sm text-texto2">Tu estudio de IA en 30 segundos</p>
        </div>

        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-exito/25 bg-exito/8 p-3.5">
          <Gift size={22} className="shrink-0 text-exito" />
          <p className="text-xs leading-snug text-texto2">
            <span className="font-bold text-exito">+100 créditos de bienvenida</span> — suficientes para ~19 videos Flash de 5 segundos.
          </p>
        </div>

        <form onSubmit={enviar} className="flex flex-col gap-3.5">
          <Campo etiqueta="NOMBRE" placeholder="Tu nombre" value={nombre} onChange={e => setNombre(e.target.value)} />
          <Campo etiqueta="EMAIL" type="email" placeholder="vos@email.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
          <Campo etiqueta="CONTRASEÑA" type="password" placeholder="Mínimo 6 caracteres" value={password} onChange={e => setPassword(e.target.value)} />
          <Campo etiqueta="REPETÍ LA CONTRASEÑA" type="password" placeholder="••••••••" value={password2} onChange={e => setPassword2(e.target.value)} />
          {error && <p className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
          <Boton type="submit" ancho cargando={cargando}>
            <UserRoundPlus size={18} /> Crear mi cuenta
          </Boton>
        </form>

        <p className="mt-6 text-center text-sm text-texto2">
          ¿Ya tenés cuenta?{' '}
          <button onClick={() => ir('login')} className="font-bold text-acento-suave hover:text-acento">
            Iniciá sesión
          </button>
        </p>
      </div>
    </div>
  );
}
