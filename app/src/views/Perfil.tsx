// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Perfil del usuario
// ═══════════════════════════════════════════════════════════

import {useEffect, useState} from 'react';
import {Coins, KeyRound, LogOut, Save, Settings, Shield, Sparkles, User} from 'lucide-react';
import {useNav} from '../App';
import {useAuth} from '../core/auth';
import {useCreditos} from '../core/creditos';
import {useToast} from '../core/toast';
import {api, ApiError} from '../core/api';
import {Header} from '../components/layout';
import {Boton, Campo, KPI, Tarjeta} from '../components/ui';
import type {Usuario} from '../types';

interface RespPerfil {usuario: Usuario; stats: {total: number; exitosas: number; fallidas: number}}

function iniciales(nombre: string): string {
  return nombre.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
}

export default function Perfil() {
  const {ir} = useNav();
  const {usuario, logout, refrescar: refrescarAuth} = useAuth();
  const {saldo} = useCreditos();
  const {mostrar} = useToast();
  const [stats, setStats] = useState({total: 0, exitosas: 0, fallidas: 0});
  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [passActual, setPassActual] = useState('');
  const [passNueva, setPassNueva] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api<RespPerfil>('/api/usuarios/perfil').then(res => {
      setStats(res.stats);
      setNombre(res.usuario.nombre);
    }).catch(() => {});
  }, []);

  const guardar = async () => {
    if (nombre.trim().length < 2) { mostrar('error', 'El nombre es muy corto'); return; }
    if (passNueva && passNueva.length < 6) { mostrar('error', 'La nueva contraseña necesita 6+ caracteres'); return; }
    setGuardando(true);
    try {
      await api('/api/usuarios/perfil', {
        metodo: 'PATCH',
        cuerpo: {
          nombre: nombre.trim(),
          ...(passNueva ? {passwordActual: passActual, passwordNueva: passNueva} : {}),
        },
      });
      await refrescarAuth();
      mostrar('exito', 'Perfil actualizado');
      setPassActual('');
      setPassNueva('');
    } catch (err) {
      mostrar('error', err instanceof ApiError ? err.message : 'No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  };

  if (!usuario) return null;

  return (
    <div>
      <Header titulo="Perfil" saldo={saldo} onSaldo={() => ir('creditos')} />

      <div className="px-4 pt-4">
        {/* Identidad */}
        <Tarjeta className="!bg-gradient-to-br !from-acento/12 !via-superficie !to-superficie">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-acento to-acento2/70 text-xl font-extrabold text-white shadow-lg shadow-acento/25">
              {iniciales(usuario.nombre)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{usuario.nombre}</p>
              <p className="truncate text-xs text-texto2">{usuario.email}</p>
              <span className={`mt-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                usuario.rol === 'admin' ? 'border-exito/40 bg-exito/10 text-exito' : 'border-borde bg-superficie2 text-texto2'
              }`}>
                {usuario.rol === 'admin' ? <Shield size={11} /> : <User size={11} />} {usuario.rol}
              </span>
            </div>
          </div>
        </Tarjeta>

        {/* KPIs */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <KPI icono={<Coins size={18} />} valor={saldo ?? '…'} etiqueta="Créditos" />
          <KPI icono={<Sparkles size={18} />} valor={stats.total} etiqueta="Generaciones" acento="text-acento2" />
          <KPI icono={<Sparkles size={18} />} valor={stats.exitosas} etiqueta="Exitosas" acento="text-exito" />
        </div>

        {/* Admin */}
        {usuario.rol === 'admin' && (
          <Tarjeta className="mt-3 !border-exito/30" onClick={() => ir('admin')}>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-exito/15 text-exito"><Shield size={20} /></span>
              <div className="flex-1">
                <div className="text-sm font-bold">Panel administrativo</div>
                <div className="text-[11px] text-texto2">Usuarios, créditos y estado de proveedores</div>
              </div>
              <span className="text-texto2">→</span>
            </div>
          </Tarjeta>
        )}

        {/* Editar datos */}
        <Tarjeta className="mt-3">
          <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wide text-texto2"><User size={13} /> DATOS</div>
          <div className="flex flex-col gap-3">
            <Campo etiqueta="NOMBRE" value={nombre} onChange={e => setNombre(e.target.value)} />
            <Campo etiqueta="EMAIL (NO EDITABLE)" value={usuario.email} disabled />
          </div>
          <div className="mb-3 mt-5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-texto2"><KeyRound size={13} /> CAMBIAR CONTRASEÑA</div>
          <div className="flex flex-col gap-3">
            <Campo etiqueta="CONTRASEÑA ACTUAL" type="password" value={passActual} onChange={e => setPassActual(e.target.value)} />
            <Campo etiqueta="CONTRASEÑA NUEVA" type="password" value={passNueva} onChange={e => setPassNueva(e.target.value)} />
          </div>
          <Boton className="mt-4" ancho cargando={guardando} onClick={guardar}>
            <Save size={16} /> Guardar cambios
          </Boton>
        </Tarjeta>

        {/* Otros accesos */}
        <Tarjeta className="mt-3" onClick={() => ir('configuracion')}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-superficie2 text-texto2"><Settings size={20} /></span>
            <div className="flex-1">
              <div className="text-sm font-bold">Configuración</div>
              <div className="text-[11px] text-texto2">Servidor, sesión e información de la app</div>
            </div>
            <span className="text-texto2">→</span>
          </div>
        </Tarjeta>

        <Boton variante="peligro" ancho className="mt-4 mb-6" onClick={logout}>
          <LogOut size={16} /> Cerrar sesión
        </Boton>
      </div>
    </div>
  );
}
