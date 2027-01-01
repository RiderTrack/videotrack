// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Dashboard (panel principal)
// ═══════════════════════════════════════════════════════════

import {useEffect, useState} from 'react';
import {Coins, Film, ImageIcon, PlayCircle, Plus, TrendingUp, Wallet} from 'lucide-react';
import {useNav} from '../App';
import {useAuth} from '../core/auth';
import {useCreditos} from '../core/creditos';
import {api, probarServidor, urlArchivo} from '../core/api';
import {Header} from '../components/layout';
import {Boton, Estado, KPI, Tarjeta, Vacia} from '../components/ui';
import type {Generacion} from '../types';

export default function Dashboard() {
  const {ir} = useNav();
  const {usuario} = useAuth();
  const {saldo, refrescar} = useCreditos();
  const [recientes, setRecientes] = useState<Generacion[]>([]);
  const [conectado, setConectado] = useState<boolean | null>(null);

  useEffect(() => {
    refrescar();
    probarServidor().then(setConectado);
    api<{generaciones: Generacion[]}>('/api/generaciones?limite=5')
      .then(res => setRecientes(res.generaciones))
      .catch(() => setRecientes([]));
  }, [refrescar]);

  const exitosas = recientes.filter(g => g.estado === 'exitoso').length;

  return (
    <div>
      <Header
        titulo={`Hola, ${usuario?.nombre?.split(' ')[0] ?? ''}`}
        subtitulo="Tu estudio de IA"
        saldo={saldo}
        onSaldo={() => ir('creditos')}
      />

      <div className="px-4 pt-4">
        {/* Estado de conexión */}
        <div className="mb-3 flex items-center gap-2 text-xs text-texto2">
          <span className={`h-2 w-2 rounded-full ${conectado === null ? 'bg-texto2 animar-pulso' : conectado ? 'bg-exito' : 'bg-error animar-pulso'}`} />
          {conectado === null ? 'Conectando con el servidor…' : conectado ? 'Servidor conectado · proveedor simulado activo' : 'Sin conexión — configurá el servidor en Perfil → Configuración'}
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-2.5">
          <KPI icono={<Coins size={20} />} valor={saldo ?? '…'} etiqueta="Créditos disponibles" acento="text-acento" />
          <KPI icono={<PlayCircle size={20} />} valor={exitosas} etiqueta="Creaciones exitosas" acento="text-exito" />
        </div>

        {/* Acciones rápidas */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Tarjeta className="!p-0 overflow-hidden" onClick={() => ir('crear')}>
            <button className="flex w-full flex-col items-start gap-2 p-4 text-left transition-colors hover:bg-superficie2/50">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-acento/15 text-acento"><Film size={20} /></span>
              <span className="text-sm font-bold">Crear video</span>
              <span className="text-[11px] text-texto2">5, 10 o 15 segundos con IA</span>
            </button>
          </Tarjeta>
          <Tarjeta className="!p-0 overflow-hidden" onClick={() => ir('crear')}>
            <button className="flex w-full flex-col items-start gap-2 p-4 text-left transition-colors hover:bg-superficie2/50">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-acento2/15 text-acento2"><ImageIcon size={20} /></span>
              <span className="text-sm font-bold">Crear imagen</span>
              <span className="text-[11px] text-texto2">Texto o foto → imagen</span>
            </button>
          </Tarjeta>
        </div>

        {/* Recargar */}
        <Tarjeta className="mt-3 !border-acento/30 !bg-acento/8" onClick={() => ir('recargar')}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-acento/20 text-acento"><Wallet size={20} /></span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">Recargar créditos</div>
              <div className="text-[11px] text-texto2">Paquetes desde US$ 1 (pago simulado)</div>
            </div>
            <Plus size={18} className="text-acento" />
          </div>
        </Tarjeta>

        {/* Actividad reciente */}
        <div className="mb-4 mt-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold"><TrendingUp size={16} className="text-acento" /> Actividad reciente</h2>
          <button onClick={() => ir('historial')} className="text-xs font-semibold text-acento-suave hover:text-acento">Ver todo</button>
        </div>

        {recientes.length === 0 ? (
          <Vacia
            icono={<Film size={36} />}
            titulo="Todavía no generaste nada"
            texto="Creá tu primer video: describí la escena, elegí duración y resolución, y la IA hace el resto."
            accion={<Boton variante="primario" className="mt-3" onClick={() => ir('crear')}>Crear mi primer video</Boton>}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {recientes.map(g => (
              <Tarjeta key={g.id} onClick={() => ir('detalle', g.id)}>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie2">
                    {g.resultado ? (
                      <img src={urlArchivo(g.resultado.poster)} alt="" className="h-full w-full object-cover" />
                    ) : g.tipo === 'video' ? <Film size={20} className="text-acento" /> : <ImageIcon size={20} className="text-acento2" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{g.params.prompt}</p>
                    <p className="text-[11px] text-texto2">{g.modelo.split('-').slice(1).join('-')} · {g.creditosCosto} créditos</p>
                  </div>
                  <Estado estado={g.estado} />
                </div>
              </Tarjeta>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
