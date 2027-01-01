// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Detalle (vista previa de resultados)
// Polling en vivo del estado + reproductor simulado + reintento.
// ═══════════════════════════════════════════════════════════

import {useEffect, useState} from 'react';
import {AlertTriangle, Ban, Clock, Coins, Film, ImageIcon, MonitorPlay, Pause, Play, RefreshCw, Share2} from 'lucide-react';
import {useNav} from '../App';
import {useCreditos} from '../core/creditos';
import {useToast} from '../core/toast';
import {api, urlArchivo} from '../core/api';
import {Header} from '../components/layout';
import {Boton, Estado, Tarjeta} from '../components/ui';
import type {Generacion} from '../types';

function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleString('es-PE', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
}

export default function Detalle({id}: {id: string}) {
  const {volver, ir} = useNav();
  const {refrescar} = useCreditos();
  const {mostrar} = useToast();
  const [gen, setGen] = useState<Generacion | null>(null);
  const [error, setError] = useState('');
  const [reproduciendo, setReproduciendo] = useState(false);
  const [reintentando, setReintentando] = useState(false);

  // Polling mientras esté en curso.
  useEffect(() => {
    let vigente = true;
    let timer: ReturnType<typeof setTimeout>;

    const consultar = async () => {
      try {
        const res = await api<{generacion: Generacion}>(`/api/generaciones/${id}`);
        if (!vigente) return;
        setGen(res.generacion);
        setError('');
        if (['encolado', 'procesando'].includes(res.generacion.estado)) {
          timer = setTimeout(consultar, 2500);
        } else {
          refrescar(); // el saldo pudo cambiar (reembolso)
        }
      } catch (err) {
        if (!vigente) return;
        setError(err instanceof Error ? err.message : 'Error consultando');
        timer = setTimeout(consultar, 4000);
      }
    };
    consultar();
    return () => { vigente = false; clearTimeout(timer); };
  }, [id, refrescar]);

  const cancelar = async () => {
    if (!gen) return;
    try {
      const res = await api<{generacion: Generacion}>(`/api/generaciones/${gen.id}/cancelar`, {metodo: 'POST'});
      setGen(res.generacion);
      mostrar('info', 'Generación cancelada — créditos reembolsados');
      refrescar();
    } catch (err) {
      mostrar('error', err instanceof Error ? err.message : 'No se pudo cancelar');
    }
  };

  const reintentar = async () => {
    if (!gen) return;
    setReintentando(true);
    try {
      const res = await api<{generacion: Generacion}>(`/api/generaciones/${gen.id}/reintentar`, {metodo: 'POST'});
      ir('detalle', res.generacion.id);
      setGen(res.generacion);
      mostrar('info', 'Reintento lanzado (se cobra de nuevo)');
    } catch (err) {
      mostrar('error', err instanceof Error ? err.message : 'No se pudo reintentar');
    } finally {
      setReintentando(false);
    }
  };

  const compartir = async () => {
    if (!gen?.resultado) return;
    const url = urlArchivo(gen.resultado.video ?? gen.resultado.poster) ?? '';
    try {
      if (navigator.share) {
        await navigator.share({title: 'VideoTrack', text: gen.params.prompt, url});
      } else {
        await navigator.clipboard.writeText(url);
        mostrar('exito', 'Enlace copiado al portapapeles');
      }
    } catch {
      /* usuario canceló el share */
    }
  };

  if (error && !gen) {
    return (
      <div>
        <Header titulo="Generación" atras={volver} />
        <div className="px-4 pt-6">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-error/30 bg-error/10 p-6 text-center">
            <AlertTriangle size={28} className="text-error" />
            <p className="text-sm text-error">{error}</p>
            <Boton variante="secundario" onClick={volver}>Volver</Boton>
          </div>
        </div>
      </div>
    );
  }

  if (!gen) {
    return (
      <div>
        <Header titulo="Generación" atras={volver} />
        <div className="flex items-center justify-center pt-16">
          <RefreshCw size={26} className="animar-girar text-acento" />
        </div>
      </div>
    );
  }

  const enCurso = gen.estado === 'encolado' || gen.estado === 'procesando';

  return (
    <div>
      <Header titulo="Vista previa" subtitulo={gen.tipo === 'video' ? 'Generación de video' : 'Generación de imagen'} atras={volver} />

      <div className="px-4 pt-4">
        {/* Marco del resultado */}
        <div className="relative overflow-hidden rounded-2xl border border-borde bg-black">
          <div className="relative aspect-video w-full">
            {gen.resultado?.video ? (
              // Resultado REAL: reproductor de video con controles.
              <video
                key={gen.id}
                src={urlArchivo(gen.resultado.video)}
                poster={gen.resultado.poster !== gen.resultado.video ? urlArchivo(gen.resultado.poster) : undefined}
                controls
                autoPlay
                playsInline
                className="h-full w-full bg-black object-contain"
              />
            ) : gen.resultado ? (
              <>
                <img src={urlArchivo(gen.resultado.poster)} alt={gen.params.prompt} className="h-full w-full object-cover" />
                {gen.tipo === 'video' && gen.estado === 'exitoso' && (
                  <button
                    onClick={() => setReproduciendo(r => !r)}
                    className="absolute inset-0 flex items-center justify-center bg-black/30 transition-colors hover:bg-black/50"
                    aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
                  >
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-acento/90 shadow-2xl shadow-acento/40">
                      {reproduciendo ? <Pause size={26} color="white" /> : <Play size={26} color="white" />}
                    </span>
                  </button>
                )}
                {reproduciendo && gen.tipo === 'video' && (
                  <div className="absolute bottom-3 left-4 right-4 flex items-end gap-1">
                    {[...Array(28)].map((_, i) => (
                      <span
                        key={i}
                        className="barra-onda h-4 w-full rounded-sm bg-acento2/80"
                        style={{animationDelay: `${i * 70}ms`}}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : enCurso ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3">
                <RefreshCw size={30} className="animar-girar text-acento" />
                <p className="animar-pulso text-sm font-semibold text-texto2">
                  {gen.estado === 'encolado' ? 'Encolando…' : 'Generando tu escena…'}
                </p>
                <p className="text-xs text-texto2/60">
                  {gen.proveedor === 'simulado'
                    ? 'El proveedor simula 4–9 segundos de trabajo'
                    : 'Replicate está generando tu video real (1–3 min)'}
                </p>
              </div>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2">
                {gen.estado === 'fallido' ? <AlertTriangle size={30} className="text-error" /> : <Ban size={30} className="text-texto2" />}
                <p className="px-6 text-center text-xs text-texto2">
                  {gen.estado === 'fallido' ? gen.error : 'Generación cancelada — los créditos fueron reembolsados'}
                </p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-borde/60 bg-superficie/80 px-3 py-2">
            <Estado estado={gen.estado} />
            <span className="text-[11px] text-texto2">{fechaCorta(gen.creadoEn)}</span>
          </div>
        </div>

        {/* Prompt */}
        <Tarjeta className="mt-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-bold tracking-wide text-texto2">
            {gen.tipo === 'video' ? <Film size={13} /> : <ImageIcon size={13} />} PROMPT
          </div>
          <p className="text-sm leading-relaxed">{gen.params.prompt}</p>
        </Tarjeta>

        {/* Metadata */}
        <Tarjeta className="mt-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-texto2"><MonitorPlay size={13} /> DETALLE</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            <div className="flex justify-between border-b border-borde/50 py-1"><span className="text-texto2">Modelo</span><span className="font-semibold">{gen.modelo}</span></div>
            <div className="flex justify-between border-b border-borde/50 py-1"><span className="text-texto2">Modo</span><span className="font-semibold">{gen.params.modo}</span></div>
            <div className="flex justify-between border-b border-borde/50 py-1"><span className="text-texto2">Resolución</span><span className="font-semibold">{gen.params.resolucion}</span></div>
            <div className="flex justify-between border-b border-borde/50 py-1">
              <span className="text-texto2">{gen.tipo === 'video' ? 'Duración' : 'Formato'}</span>
              <span className="font-semibold">{gen.tipo === 'video' ? `${gen.params.duracion}s` : (gen.resultado?.formato ?? '—')}</span>
            </div>
            <div className="flex justify-between py-1"><span className="flex items-center gap-1 text-texto2"><Coins size={12} /> Costo</span><span className="font-bold text-acento-suave">{gen.creditosCosto} cr</span></div>
            {gen.proveedor === 'replicate' && (
              <div className="flex justify-between py-1">
                <span className="flex items-center gap-1 text-texto2">💵 Cobrado por Replicate</span>
                <span className="font-bold text-exito">
                  {gen.costoUsd != null
                    ? `$${gen.costoUsd.toFixed(4)} reales`
                    : `≈ $${(gen.creditosCosto * 0.01).toFixed(2)} (estimado)`}
                </span>
              </div>
            )}
            <div className="flex justify-between py-1"><span className="flex items-center gap-1 text-texto2"><Clock size={12} /> Semilla</span><span className="font-semibold">{gen.resultado?.semilla ?? '—'}</span></div>
          </div>
        </Tarjeta>

        {/* Nota de simulación / cargo real */}
        {gen.proveedor === 'simulado' ? (
          <div className="mt-3 rounded-xl border border-acento2/25 bg-acento2/8 px-3 py-2 text-[11px] leading-snug text-acento2">
            Resultado del proveedor SIMULADO (no se gastó plata). Conectá el token de Replicate en Panel Admin para video real.
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-exito/25 bg-exito/8 px-3 py-2 text-[11px] leading-snug text-exito">
            💵 El cargo real de Replicate se descuenta del saldo de TU cuenta (replicate.com/account/billing) — los créditos de la app son solo referencia interna ({gen.creditosCosto} cr = ${(gen.creditosCosto * 0.01).toFixed(2)}).
          </div>
        )}

        {/* Acciones */}
        <div className="mt-4 flex flex-col gap-2">
          {enCurso && (
            <Boton variante="peligro" ancho onClick={cancelar}>
              <Ban size={16} /> Cancelar y reembolsar
            </Boton>
          )}
          {gen.estado === 'fallido' && (
            <Boton variante="exito" ancho cargando={reintentando} onClick={reintentar}>
              <RefreshCw size={16} /> Reintentar (cobra {gen.creditosCosto} cr)
            </Boton>
          )}
          {gen.estado === 'exitoso' && gen.resultado && (
            <Boton variante="secundario" ancho onClick={compartir}>
              <Share2 size={16} /> Compartir resultado
            </Boton>
          )}
        </div>
      </div>
    </div>
  );
}
