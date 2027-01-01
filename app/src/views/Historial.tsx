// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Historial de generaciones
// ═══════════════════════════════════════════════════════════

import {useCallback, useEffect, useState} from 'react';
import {Film, History, ImageIcon} from 'lucide-react';
import {useNav} from '../App';
import {useCreditos} from '../core/creditos';
import {api, urlArchivo} from '../core/api';
import {Header} from '../components/layout';
import {Estado, Tarjeta, Vacia} from '../components/ui';
import type {Generacion, TipoGeneracion} from '../types';

type FiltroTipo = 'todas' | TipoGeneracion;

export default function Historial() {
  const {ir} = useNav();
  const {saldo} = useCreditos();
  const [generaciones, setGeneraciones] = useState<Generacion[]>([]);
  const [filtro, setFiltro] = useState<FiltroTipo>('todas');
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const query = filtro === 'todas' ? '' : `?tipo=${filtro}`;
      const res = await api<{generaciones: Generacion[]}>(`/api/generaciones${query}`);
      setGeneraciones(res.generaciones);
    } catch {
      setGeneraciones([]);
    } finally {
      setCargando(false);
    }
  }, [filtro]);

  useEffect(() => { cargar(); }, [cargar]);

  const total = generaciones.length;
  const gastados = generaciones.reduce((s, g) => s + g.creditosCosto, 0);

  return (
    <div>
      <Header titulo="Historial" subtitulo={`${total} generaciones · ${gastados} créditos invertidos`} saldo={saldo} onSaldo={() => ir('creditos')} />

      <div className="px-4 pt-4">
        {/* Filtros */}
        <div className="mb-4 flex gap-2">
          {(['todas', 'video', 'imagen'] as FiltroTipo[]).map(f => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`rounded-full border px-4 py-1.5 text-xs font-bold capitalize transition-all ${
                filtro === f ? 'border-acento/60 bg-acento/10 text-acento-suave' : 'border-borde bg-superficie text-texto2 hover:border-acento/30'
              }`}
            >
              {f === 'todas' ? 'Todas' : f === 'video' ? 'Videos' : 'Imágenes'}
            </button>
          ))}
        </div>

        {cargando ? (
          <div className="flex justify-center py-16"><span className="animar-girar inline-block h-7 w-7 rounded-full border-2 border-acento border-t-transparent" /></div>
        ) : generaciones.length === 0 ? (
          <Vacia
            icono={<History size={36} />}
            titulo="Nada por acá todavía"
            texto="Tus generaciones aparecen en esta lista con su estado, costo y resultado."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {generaciones.map(g => (
              <Tarjeta key={g.id} onClick={() => ir('detalle', g.id)}>
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie2">
                    {g.resultado ? (
                      <img src={urlArchivo(g.resultado.poster)} alt="" className="h-full w-full object-cover" />
                    ) : g.tipo === 'video' ? <Film size={22} className="text-acento" /> : <ImageIcon size={22} className="text-acento2" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{g.params.prompt}</p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-texto2">
                      <span>{g.tipo === 'video' ? `video ${g.params.duracion}s` : 'imagen'}</span>
                      <span>·</span>
                      <span>{g.params.resolucion}</span>
                      <span>·</span>
                      <span className="text-acento-suave">{g.creditosCosto} cr</span>
                    </div>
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
