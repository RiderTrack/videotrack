// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Crear (generador de video e imagen)
// Modos: texto · imagen (foto animada) · referencia (persona) ·
// plantilla (video existente). Cotización en vivo contra la API
// y bloqueo por saldo insuficiente antes de generar.
// ═══════════════════════════════════════════════════════════

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Coins, Film, ImageIcon, ImagePlus, Loader2, Paperclip, Play, Upload, Users, Video} from 'lucide-react';
import {useNav} from '../App';
import {useCreditos} from '../core/creditos';
import {useToast} from '../core/toast';
import {api, ApiError, urlArchivo} from '../core/api';
import {Header} from '../components/layout';
import {AreaTexto, Boton, Modal, Spinner, Tarjeta} from '../components/ui';
import type {Generacion, ModeloIA, ModoGeneracion, ProveedorInfo, Referencia, TipoGeneracion} from '../types';

interface InfoModo {id: ModoGeneracion; etiqueta: string; icono: typeof Film; ayuda: string}
const MODOS: InfoModo[] = [
  {id: 'texto', etiqueta: 'Texto', icono: Film, ayuda: 'Describí la escena con palabras y la IA la filma.'},
  {id: 'imagen', etiqueta: 'Foto animada', icono: ImageIcon, ayuda: 'Subí una foto: es el primer cuadro y la IA le da vida.'},
  {id: 'referencia', etiqueta: 'Persona', icono: Users, ayuda: 'Fotos de referencia: esa persona aparece en el video.'},
  {id: 'plantilla', etiqueta: 'Plantilla', icono: Video, ayuda: 'Video plantilla + tu persona dentro (costo 4x).'},
];

const IDEAS = [
  'Un dragón dorado sobrevolando los tejados de Barranco al atardecer',
  'Moto custom cruzando el desierto con tormenta de arena, cámara lenta',
  'Barco de papel navegando una ciudad en miniatura bajo la lluvia',
  'Un chef robot cocinando ceviche en una cocina neón futurista',
];

export default function Crear() {
  const {ir} = useNav();
  const {saldo, refrescar} = useCreditos();
  const {mostrar} = useToast();

  const [tipo, setTipo] = useState<TipoGeneracion>('video');
  const [modelos, setModelos] = useState<ModeloIA[]>([]);
  const [proveedores, setProveedores] = useState<ProveedorInfo[]>([]);
  const [modeloId, setModeloId] = useState<string>('');
  const [modo, setModo] = useState<ModoGeneracion>('texto');
  const [prompt, setPrompt] = useState('');
  const [duracion, setDuracion] = useState(5);
  const [resolucion, setResolucion] = useState('');
  const [costo, setCosto] = useState<number | null>(null);
  const [costoUsd, setCostoUsd] = useState<number | null>(null);
  const [cotizando, setCotizando] = useState(false);
  const [generando, setGenerando] = useState(false);

  // Referencias
  const [referencias, setReferencias] = useState<Referencia[]>([]);
  const [seleccionadas, setSeleccionadas] = useState<string[]>([]);
  const [modalRefs, setModalRefs] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const inputArchivo = useRef<HTMLInputElement>(null);

  const modelosTipo = useMemo(() => modelos.filter(m => m.tipo === tipo), [modelos, tipo]);
  const modelo = modelosTipo.find(m => m.id === modeloId) ?? null;

  // Catálogo + referencias al montar.
  useEffect(() => {
    api<{modelos: ModeloIA[]; proveedores?: ProveedorInfo[]}>('/api/generaciones/modelos')
      .then(res => {
        setModelos(res.modelos);
        setProveedores(res.proveedores ?? []);
      })
      .catch(() => mostrar('error', 'No se pudo cargar el catálogo de modelos'));
    api<{referencias: Referencia[]}>('/api/referencias')
      .then(res => setReferencias(res.referencias))
      .catch(() => {});
  }, [mostrar]);

  // ¿El proveedor del modelo está conectado? (si no aparece, se asume activo)
  const proveedorConectado = useCallback(
    (m: ModeloIA) => proveedores.find(p => p.id === m.proveedor)?.conectado !== false,
    [proveedores],
  );

  // Al cambiar de tipo: primer modelo + valores por defecto.
  useEffect(() => {
    if (modelosTipo.length === 0) return;
    setModeloId(modelosTipo[0].id);
  }, [modelosTipo]);

  // Al cambiar de modelo: resolución/duración/modo válidos.
  useEffect(() => {
    if (!modelo) return;
    setResolucion(modelo.resoluciones[0]);
    if (modelo.duraciones && !modelo.duraciones.includes(duracion)) setDuracion(modelo.duraciones[0]);
    if (!modelo.modos.includes(modo)) setModo(modelo.modos[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelo]);

  // Cotización en vivo (cualquier cambio de parámetros).
  useEffect(() => {
    if (!modelo || !resolucion) return;
    const params = new URLSearchParams({tipo, modeloId, resolucion, duracion: String(duracion), modo});
    let vigente = true;
    setCotizando(true);
    api<{costo: number; costoUsd: number}>(`/api/generaciones/costo?${params}`)
      .then(res => { if (vigente) { setCosto(res.costo); setCostoUsd(res.costoUsd); } })
      .catch(() => { if (vigente) setCosto(null); })
      .finally(() => { if (vigente) setCotizando(false); });
    return () => { vigente = false; };
  }, [tipo, modeloId, resolucion, duracion, modo, modelo]);

  const modosDisponibles = useMemo(
    () => MODOS.filter(m => modelo?.modos.includes(m.id)),
    [modelo],
  );

  const requiereReferencia = modo === 'imagen' || modo === 'referencia' || modo === 'plantilla';
  const refTipoNecesario: 'imagen' | 'video' = modo === 'plantilla' ? 'video' : 'imagen';
  const refsValidas = seleccionadas.filter(sid => referencias.find(r => r.id === sid)?.tipo === refTipoNecesario);
  // Modelo real elegido pero Replicate desconectado (pasa si se desconecta
  // a mitad de camino): bloqueo con aviso antes de cobrar.
  const modeloBloqueado = modelo !== null && !proveedorConectado(modelo);
  const listoParaGenerar = Boolean(
    prompt.trim().length >= 3 && costo !== null && (!requiereReferencia || refsValidas.length > 0) && !generando,
  );
  const sinSaldo = costo !== null && (saldo ?? 0) < costo;

  const alternarRef = useCallback((id: string) => {
    setSeleccionadas(act => act.includes(id) ? act.filter(x => x !== id) : act.length >= 3 ? act : [...act, id]);
  }, []);

  const subirReferencia = async (archivo: File) => {
    setSubiendo(true);
    try {
      const form = new FormData();
      form.append('archivo', archivo);
      const ref = await api<Referencia>('/api/referencias', {metodo: 'POST', form});
      setReferencias(act => [ref, ...act]);
      if (ref.tipo === refTipoNecesario) setSeleccionadas(act => (act.includes(ref.id) || act.length >= 3) ? act : [...act, ref.id]);
      mostrar('exito', 'Referencia subida');
    } catch (err) {
      mostrar('error', err instanceof ApiError ? err.message : 'No se pudo subir');
    } finally {
      setSubiendo(false);
    }
  };

  const generar = async () => {
    if (!listoParaGenerar) return;
    if (modeloBloqueado) {
      mostrar('error', 'Este modelo necesita Replicate conectado — pegá el token r8_… en Panel Admin → Proveedores');
      return;
    }
    setGenerando(true);
    try {
      const res = await api<{generacion: Generacion}>('/api/generaciones', {
        metodo: 'POST',
        cuerpo: {
          tipo, modeloId,
          params: {prompt: prompt.trim(), modo, resolucion, duracion, referenciaIds: refsValidas},
        },
      });
      await refrescar();
      mostrar('info', 'Generación en curso — costó ' + res.generacion.creditosCosto + ' créditos');
      ir('detalle', res.generacion.id);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Error inesperado';
      mostrar('error', msg);
      if (err instanceof ApiError && err.status === 402) refrescar();
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div>
      <Header titulo="Crear" subtitulo="Generá video o imagen con IA" saldo={saldo} onSaldo={() => ir('creditos')} />

      <div className="px-4 pt-4">
        {/* Selector de tipo */}
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-borde bg-superficie p-1.5">
          {(['video', 'imagen'] as TipoGeneracion[]).map(t => (
            <button
              key={t}
              onClick={() => setTipo(t)}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                tipo === t ? 'bg-acento text-white shadow-lg shadow-acento/25' : 'text-texto2 hover:text-texto'
              }`}
            >
              {t === 'video' ? <Film size={17} /> : <ImageIcon size={17} />}
              {t === 'video' ? 'Video' : 'Imagen'}
            </button>
          ))}
        </div>

        {/* Modelo */}
        <div className="mb-3 text-xs font-bold tracking-wide text-texto2">MODELO</div>
        <div className="mb-4 flex flex-col gap-2">
          {modelosTipo.map(m => (
            <Tarjeta key={m.id} onClick={() => setModeloId(m.id)} className={modeloId === m.id ? '!border-acento/60 !bg-acento/8' : ''}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <div className="text-sm font-bold">{m.nombre}</div>
                    {m.proveedor === 'replicate' && (
                      <span className={`rounded-full px-1.5 py-0 text-[9px] font-bold ${proveedorConectado(m) ? 'bg-exito/15 text-exito' : 'bg-aviso/15 text-aviso'}`}>
                        {proveedorConectado(m) ? 'real' : 'sin conectar'}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-texto2">{m.descripcion}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {m.resoluciones.map(r => (
                      <span key={r} className="rounded-full border border-borde bg-superficie2/60 px-1.5 py-0.5 text-[10px] text-texto2">{r}</span>
                    ))}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-bold text-acento-suave">{m.costoBase}+</div>
                  <div className="text-[10px] text-texto2">créditos</div>
                  {m.costoBaseUsd != null && (
                    <div className="text-[10px] font-semibold text-exito">≈ ${(m.costoBaseUsd).toFixed(2)} real</div>
                  )}
                </div>
              </div>
            </Tarjeta>
          ))}
          {modelosTipo.length === 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-borde bg-superficie px-4 py-3 text-xs text-texto2">
              <Loader2 size={14} className="animar-girar" /> Cargando catálogo…
            </div>
          )}
        </div>

        {/* Modo */}
        <div className="mb-3 text-xs font-bold tracking-wide text-texto2">MODO</div>
        <div className="mb-2 grid grid-cols-2 gap-2">
          {modosDisponibles.map(m => (
            <button
              key={m.id}
              onClick={() => { setModo(m.id); setSeleccionadas([]); }}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all ${
                modo === m.id ? 'border-acento/60 bg-acento/10 text-acento-suave' : 'border-borde bg-superficie text-texto2 hover:border-acento/30'
              }`}
            >
              <m.icono size={15} /> {m.etiqueta}
            </button>
          ))}
        </div>
        <p className="mb-4 text-[11px] leading-snug text-texto2">{modosDisponibles.find(m => m.id === modo)?.ayuda}</p>

        {/* Prompt */}
        <AreaTexto
          etiqueta="DESCRIBÍ TU ESCENA (PROMPT)"
          rows={4}
          placeholder={tipo === 'video' ? 'Ej: una moto custom cruzando el desierto al atardecer, cámara lenta, dorado…' : 'Ej: retrato futurista con luces neón violetas…'}
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          contador={prompt.length}
          maxLength={2000}
        />
        <div className="mb-4 mt-2 flex flex-wrap gap-1.5">
          {IDEAS.map(idea => (
            <button key={idea} onClick={() => setPrompt(idea)} className="rounded-full border border-borde bg-superficie2/50 px-2.5 py-1 text-[10px] text-texto2 transition-colors hover:border-acento/40 hover:text-texto">
              {idea.slice(0, 34)}…
            </button>
          ))}
        </div>

        {/* Referencias (solo modos que las usan) */}
        {requiereReferencia && (
          <>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wide text-texto2">
                REFERENCIAS {refTipoNecesario === 'video' ? '(VIDEO PLANTILLA)' : '(FOTOS)'}
              </span>
              <button onClick={() => setModalRefs(true)} className="flex items-center gap-1 text-xs font-bold text-acento-suave hover:text-acento">
                <Upload size={13} /> Gestionar
              </button>
            </div>
            <div className="mb-4 flex flex-wrap gap-2">
              {refsValidas.map(id => {
                const r = referencias.find(x => x.id === id)!;
                return (
                  <div key={id} className="relative h-16 w-16 overflow-hidden rounded-xl border border-acento/50">
                    {r.tipo === 'imagen'
                      ? <img src={urlArchivo(r.url)} alt="" className="h-full w-full object-cover" />
                      : <div className="flex h-full w-full items-center justify-center bg-superficie2 text-acento2"><Video size={22} /></div>}
                    <button onClick={() => alternarRef(id)} className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-[9px] font-bold text-error">quitar</button>
                  </div>
                );
              })}
              <button
                onClick={() => setModalRefs(true)}
                className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-borde text-[9px] text-texto2 transition-colors hover:border-acento/50 hover:text-acento"
              >
                <ImagePlus size={18} /> subir
              </button>
            </div>
            {refsValidas.length === 0 && (
              <p className="mb-4 rounded-xl border border-aviso/25 bg-aviso/8 px-3 py-2 text-[11px] text-aviso">
                Este modo necesita al menos una referencia de tipo {refTipoNecesario}.
              </p>
            )}
          </>
        )}

        {/* Duración (solo video) */}
        {tipo === 'video' && modelo?.duraciones && (
          <>
            <div className="mb-3 text-xs font-bold tracking-wide text-texto2">DURACIÓN</div>
            <div className="mb-4 grid grid-cols-3 gap-2">
              {modelo.duraciones.map(d => (
                <button
                  key={d}
                  onClick={() => setDuracion(d)}
                  className={`rounded-xl border py-2.5 text-sm font-bold transition-all ${
                    duracion === d ? 'border-acento/60 bg-acento/10 text-acento-suave' : 'border-borde bg-superficie text-texto2 hover:border-acento/30'
                  }`}
                >
                  {d}s
                </button>
              ))}
            </div>
          </>
        )}

        {/* Resolución */}
        <div className="mb-3 text-xs font-bold tracking-wide text-texto2">RESOLUCIÓN</div>
        <div className="mb-5 flex flex-wrap gap-2">
          {modelo?.resoluciones.map(r => (
            <button
              key={r}
              onClick={() => setResolucion(r)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition-all ${
                resolucion === r ? 'border-acento/60 bg-acento/10 text-acento-suave' : 'border-borde bg-superficie text-texto2 hover:border-acento/30'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Cotización + acción */}
        <div className="sticky bottom-20 z-10 rounded-2xl border border-borde bg-superficie/95 p-4 shadow-2xl backdrop-blur">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 text-texto2"><Coins size={15} /> Costo estimado</span>
            {cotizando ? (
              <span className="flex items-center gap-1.5 text-texto2"><Spinner /> cotizando…</span>
            ) : costo !== null ? (
              <span className="flex items-center gap-1.5">
                <span className="font-bold text-acento-suave">{costo} créditos</span>
                {modelo?.esSimulado ? (
                  <span className="rounded-full bg-superficie2 px-1.5 py-0 text-[9px] font-bold text-texto2">simulado · sin cargo real</span>
                ) : (
                  <span className="rounded-full bg-exito/15 px-1.5 py-0 text-[9px] font-bold text-exito">
                    ≈ ${(costoUsd ?? 0).toFixed(2)} reales en Replicate
                  </span>
                )}
              </span>
            ) : (
              <span className="text-texto2">—</span>
            )}
          </div>
          {sinSaldo && (
            <p className="mb-3 rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-xs text-error">
              Te faltan créditos: tenés {saldo ?? 0} de {costo}.{' '}
              <button onClick={() => ir('recargar')} className="font-bold underline">Recargar ahora</button>
            </p>
          )}
          <Boton ancho variante={sinSaldo ? 'secundario' : 'primario'} disabled={!listoParaGenerar || sinSaldo} cargando={generando} onClick={generar}>
            <Play size={18} /> Generar {tipo === 'video' ? 'video' : 'imagen'}
          </Boton>
          <p className="mt-2 text-center text-[10px] text-texto2">
            {requiereReferencia && refsValidas.length > 0 ? `${refsValidas.length} referencia(s) · ` : ''}
            {modo} · {resolucion}{tipo === 'video' ? ` · ${duracion}s` : ''} · si falla, se reembolsa solo
          </p>
        </div>
      </div>

      {/* Modal de referencias */}
      <Modal abierto={modalRefs} titulo="Referencias (máx. 3)" onCerrar={() => setModalRefs(false)}>
        <input
          ref={inputArchivo}
          type="file"
          accept={refTipoNecesario === 'video' ? 'video/*' : 'image/*'}
          className="hidden"
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) subirReferencia(f);
            e.target.value = '';
          }}
        />
        <Boton ancho variante="secundario" className="mb-4" cargando={subiendo} onClick={() => inputArchivo.current?.click()}>
          <Upload size={16} /> Subir {refTipoNecesario === 'video' ? 'video' : 'foto'}
        </Boton>
        <div className="flex flex-col gap-2">
          {referencias.length === 0 && (
            <p className="py-6 text-center text-xs text-texto2">Todavía no subiste referencias.</p>
          )}
          {referencias.map(r => {
            const seleccionada = seleccionadas.includes(r.id);
            const tipoOk = r.tipo === refTipoNecesario;
            return (
              <button
                key={r.id}
                disabled={!tipoOk}
                onClick={() => alternarRef(r.id)}
                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all disabled:opacity-40 ${
                  seleccionada ? 'border-acento/60 bg-acento/10' : 'border-borde bg-superficie2/50 hover:border-acento/30'
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie2">
                  {r.tipo === 'imagen'
                    ? <img src={urlArchivo(r.url)} alt="" className="h-full w-full object-cover" />
                    : <Video size={20} className="text-acento2" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold">{r.tipo === 'imagen' ? 'Foto' : 'Video'} · {(r.tamano / 1024 / 1024).toFixed(1)} MB</div>
                  <div className="text-[10px] text-texto2">{tipoOk ? 'disponible para este modo' : `no aplica al modo ${modo}`}</div>
                </div>
                <Paperclip size={15} className={seleccionada ? 'text-acento' : 'text-texto2/40'} />
              </button>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
