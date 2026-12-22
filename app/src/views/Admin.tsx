// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Panel administrativo (solo rol admin)
// Resumen · Usuarios (+ajuste de créditos) · Generaciones · Proveedores
// ═══════════════════════════════════════════════════════════

import {useCallback, useEffect, useState, type ReactNode} from 'react';
import {BarChart3, CheckCircle2, Clapperboard, Coins, Server, Users, XCircle} from 'lucide-react';
import {useNav} from '../App';
import {useAuth} from '../core/auth';
import {useToast} from '../core/toast';
import {api, ApiError} from '../core/api';
import {Header} from '../components/layout';
import {Boton, Campo, Estado, KPI, Modal, Spinner, Tarjeta} from '../components/ui';
import type {Generacion, ProveedorInfo, StatsAdmin, UsuarioAdmin} from '../types';

type PestanaAdmin = 'resumen' | 'usuarios' | 'generaciones' | 'proveedores';

export default function Admin() {
  const {volver} = useNav();
  const {usuario} = useAuth();
  const {mostrar} = useToast();
  const [pestana, setPestana] = useState<PestanaAdmin>('resumen');
  const [stats, setStats] = useState<StatsAdmin | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [generaciones, setGeneraciones] = useState<Generacion[]>([]);
  const [proveedores, setProveedores] = useState<ProveedorInfo[]>([]);
  const [cargando, setCargando] = useState(false);

  // Ajuste de créditos
  const [objetivo, setObjetivo] = useState<UsuarioAdmin | null>(null);
  const [amount, setAmount] = useState('');
  const [motivo, setMotivo] = useState('');
  const [ajustando, setAjustando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      if (pestana === 'resumen') {
        setStats(await api<StatsAdmin>('/api/admin/stats'));
      } else if (pestana === 'usuarios') {
        setUsuarios((await api<{usuarios: UsuarioAdmin[]}>('/api/admin/usuarios')).usuarios);
      } else if (pestana === 'generaciones') {
        setGeneraciones((await api<{generaciones: Generacion[]}>('/api/admin/generaciones')).generaciones);
      } else {
        setProveedores((await api<{proveedores: ProveedorInfo[]}>('/api/admin/proveedores')).proveedores);
      }
    } catch (err) {
      mostrar('error', err instanceof ApiError ? err.message : 'Error cargando datos');
    } finally {
      setCargando(false);
    }
  }, [pestana, mostrar]);

  useEffect(() => { cargar(); }, [cargar]);

  if (usuario?.rol !== 'admin') {
    return (
      <div>
        <Header titulo="Administración" atras={volver} />
        <div className="px-4 pt-8 text-center text-sm text-texto2">Esta sección es solo para administradores.</div>
      </div>
    );
  }

  const confirmarAjuste = async () => {
    if (!objetivo) return;
    const n = Number(amount);
    if (!Number.isInteger(n) || n === 0) { mostrar('error', 'Ingresá un entero distinto de 0'); return; }
    setAjustando(true);
    try {
      await api(`/api/admin/usuarios/${objetivo.id}/creditos`, {metodo: 'POST', cuerpo: {amount: n, motivo: motivo.trim() || undefined}});
      mostrar('exito', `Ajuste aplicado a ${objetivo.nombre}`);
      setObjetivo(null);
      setAmount('');
      setMotivo('');
      cargar();
    } catch (err) {
      mostrar('error', err instanceof ApiError ? err.message : 'No se pudo ajustar');
    } finally {
      setAjustando(false);
    }
  };

  return (
    <div>
      <Header titulo="Administración" subtitulo="Panel interno" atras={volver} />

      <div className="px-4 pt-4">
        {/* Pestañas */}
        <div className="mb-4 flex gap-1.5 overflow-x-auto rounded-2xl border border-borde bg-superficie p-1.5">
          {([
            {id: 'resumen', etiqueta: 'Resumen', icono: <BarChart3 size={14} />},
            {id: 'usuarios', etiqueta: 'Usuarios', icono: <Users size={14} />},
            {id: 'generaciones', etiqueta: 'Gener.', icono: <Clapperboard size={14} />},
            {id: 'proveedores', etiqueta: 'Proveedores', icono: <Server size={14} />},
          ] as {id: PestanaAdmin; etiqueta: string; icono: ReactNode}[]).map(p => (
            <button
              key={p.id}
              onClick={() => setPestana(p.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                pestana === p.id ? 'bg-acento text-white' : 'text-texto2 hover:text-texto'
              }`}
            >
              {p.icono} {p.etiqueta}
            </button>
          ))}
        </div>

        {cargando && <div className="flex justify-center py-6"><Spinner className="!h-6 !w-6 !text-acento" /></div>}

        {/* Resumen */}
        {pestana === 'resumen' && stats && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <KPI icono={<Users size={20} />} valor={stats.usuarios} etiqueta="Usuarios" />
              <KPI icono={<Clapperboard size={20} />} valor={stats.generaciones.total} etiqueta="Generaciones" acento="text-acento2" />
              <KPI icono={<CheckCircle2 size={20} />} valor={stats.generaciones.exitosas} etiqueta="Exitosas" acento="text-exito" />
              <KPI icono={<XCircle size={20} />} valor={stats.generaciones.fallidas} etiqueta="Fallidas" acento="text-error" />
            </div>
            <Tarjeta className="mt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-texto2"><Coins size={13} /> CRÉDITOS</div>
              <div className="grid grid-cols-3 divide-x divide-borde/60 text-center">
                <div><div className="text-lg font-bold text-exito">{stats.creditos.emitidos}</div><div className="text-[10px] text-texto2">emitidos</div></div>
                <div><div className="text-lg font-bold text-acento-suave">{stats.creditos.consumidos}</div><div className="text-[10px] text-texto2">consumidos</div></div>
                <div><div className="text-lg font-bold text-aviso">{stats.creditos.circulando}</div><div className="text-[10px] text-texto2">en circulación</div></div>
              </div>
            </Tarjeta>
          </>
        )}

        {/* Usuarios */}
        {pestana === 'usuarios' && (
          <div className="flex flex-col gap-2">
            {usuarios.map(u => (
              <Tarjeta key={u.id}>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-superficie2 text-xs font-bold text-texto2">
                    {u.nombre.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold">{u.nombre}</p>
                      {u.rol === 'admin' && <span className="rounded-full border border-exito/40 bg-exito/10 px-1.5 py-0 text-[9px] font-bold text-exito">admin</span>}
                    </div>
                    <p className="truncate text-[11px] text-texto2">{u.email} · {u.generaciones} gen.</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-acento-suave">{u.saldo}</div>
                    <button onClick={() => setObjetivo(u)} className="text-[10px] font-bold text-acento-suave hover:text-acento">ajustar</button>
                  </div>
                </div>
              </Tarjeta>
            ))}
          </div>
        )}

        {/* Generaciones */}
        {pestana === 'generaciones' && (
          <div className="flex flex-col gap-2">
            {generaciones.slice(0, 50).map(g => (
              <Tarjeta key={g.id}>
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{g.params.prompt}</p>
                    <p className="text-[10px] text-texto2">{g.tipo} · {g.modelo} · {g.creditosCosto} cr</p>
                  </div>
                  <Estado estado={g.estado} />
                </div>
              </Tarjeta>
            ))}
            {generaciones.length === 0 && <p className="py-6 text-center text-xs text-texto2">Sin generaciones.</p>}
          </div>
        )}

        {/* Proveedores */}
        {pestana === 'proveedores' && (
          <div className="flex flex-col gap-2">
            {proveedores.map(p => (
              <Tarjeta key={p.id}>
                <div className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${p.conectado ? 'bg-exito/15 text-exito' : 'bg-superficie2 text-texto2/60'}`}>
                    {p.conectado ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold">{p.nombre}</p>
                    <p className="text-[10px] text-texto2">{p.requerimiento}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${p.conectado ? 'bg-exito/10 text-exito' : 'bg-superficie2 text-texto2'}`}>
                    {p.conectado ? 'activo' : 'pendiente'}
                  </span>
                </div>
              </Tarjeta>
            ))}
          </div>
        )}
      </div>

      {/* Modal ajuste de créditos */}
      <Modal abierto={objetivo !== null} titulo={`Ajustar créditos · ${objetivo?.nombre ?? ''}`} onCerrar={() => setObjetivo(null)}>
        <p className="mb-3 text-xs text-texto2">
          Saldo actual: <span className="font-bold text-texto">{objetivo?.saldo}</span> créditos.
          Positive acredita, negativo debita (queda registrado en el libro mayor).
        </p>
        <div className="flex flex-col gap-3">
          <Campo etiqueta="CANTIDAD (+ O −)" type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Ej: 500 o -100" />
          <Campo etiqueta="MOTIVO (OPCIONAL)" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej: compensación por fallo" />
        </div>
        <Boton ancho className="mt-4" cargando={ajustando} onClick={confirmarAjuste}>
          Aplicar ajuste
        </Boton>
      </Modal>
    </div>
  );
}
