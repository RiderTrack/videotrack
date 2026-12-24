// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Configuración
// URL del servidor (clave para el APK), conexión, sesión e info.
// ═══════════════════════════════════════════════════════════

import {useEffect, useState} from 'react';
import {CheckCircle2, RefreshCw, Server, Wifi, WifiOff, XCircle} from 'lucide-react';
import {useNav} from '../App';
import {useAuth} from '../core/auth';
import {probarServidor, setUrlServidor, urlServidor} from '../core/api';
import {type InfoActualizacion, verificarActualizacion, VERSION_APP} from '../core/actualizaciones';
import {Header} from '../components/layout';
import {Boton, Campo, Tarjeta} from '../components/ui';
import ModalActualizacion from '../components/ModalActualizacion';

export default function Configuracion() {
  const {volver} = useNav();
  const {usuario} = useAuth();
  const [url, setUrl] = useState(urlServidor());
  const [probando, setProbando] = useState(false);
  const [estado, setEstado] = useState<boolean | null>(null);
  const [buscandoActualizacion, setBuscandoActualizacion] = useState(false);
  const [alDia, setAlDia] = useState(false);
  const [actualizacion, setActualizacion] = useState<InfoActualizacion | null>(null);

  useEffect(() => {
    probarServidor().then(setEstado);
  }, []);

  const probar = async () => {
    setProbando(true);
    const ok = await probarServidor(url.trim());
    setEstado(ok);
    setProbando(false);
  };

  const guardarYProbar = async () => {
    setUrlServidor(url.trim());
    await probar();
  };

  const buscarActualizacion = async () => {
    setBuscandoActualizacion(true);
    setAlDia(false);
    const info = await verificarActualizacion();
    setBuscandoActualizacion(false);
    if (info) setActualizacion(info);
    else setAlDia(true);
  };

  return (
    <div>
      <Header titulo="Configuración" atras={volver} />

      <div className="px-4 pt-4">
        {/* Servidor */}
        <Tarjeta>
          <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wide text-texto2"><Server size={13} /> SERVIDOR DEL BACKEND</div>
          <Campo etiqueta="URL" value={url} onChange={e => setUrl(e.target.value)} placeholder="http://192.168.1.5:4000" />
          <p className="mt-2 text-[11px] leading-relaxed text-texto2">
            En desarrollo web: <span className="font-mono">http://localhost:4000</span>.{' '}
            En el APK: la IP de tu red (ej. <span className="font-mono">http://192.168.1.5:4000</span>) o el dominio
            donde despliegues el backend.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs">
            {estado === null ? (
              <span className="flex items-center gap-1.5 text-texto2"><Wifi size={14} className="animar-pulso" /> Probando…</span>
            ) : estado ? (
              <span className="flex items-center gap-1.5 font-bold text-exito"><CheckCircle2 size={14} /> Servidor conectado</span>
            ) : (
              <span className="flex items-center gap-1.5 font-bold text-error"><WifiOff size={14} /> Sin conexión</span>
            )}
          </div>
          <div className="mt-3 flex gap-2">
            <Boton onClick={guardarYProbar} cargando={probando}>Guardar y probar</Boton>
            <Boton variante="secundario" onClick={probar}>Solo probar</Boton>
          </div>
        </Tarjeta>

        {/* Estado del proveedor */}
        <Tarjeta className="mt-3">
          <div className="mb-2 text-xs font-bold tracking-wide text-texto2">PROVEEDORES DE IA</div>
          <div className="flex flex-col gap-2 text-xs">
            {[
              {nombre: 'Simulado (desarrollo)', ok: estado === true},
              {nombre: 'Replicate — Seedance real', ok: false},
              {nombre: 'BytePlus ModelArk — oficial', ok: false},
              {nombre: 'fal.ai — respaldo', ok: false},
            ].map(p => (
              <div key={p.nombre} className="flex items-center justify-between rounded-xl bg-superficie2/50 px-3 py-2">
                <span className="text-texto2">{p.nombre}</span>
                {p.ok
                  ? <span className="flex items-center gap-1 font-bold text-exito"><CheckCircle2 size={13} /> activo</span>
                  : <span className="flex items-center gap-1 font-bold text-texto2/70"><XCircle size={13} /> pendiente</span>}
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-texto2">
            Los proveedores reales se activan desde el backend con variables de entorno — nunca desde la app.
          </p>
        </Tarjeta>

        {/* Sesión */}
        <Tarjeta className="mt-3">
          <div className="mb-2 text-xs font-bold tracking-wide text-texto2">SESIÓN</div>
          <p className="text-xs text-texto2">
            Sesión iniciada como <span className="font-bold text-texto">{usuario?.email}</span> (JWT válido 7 días).
          </p>
        </Tarjeta>

        {/* Actualización de la app */}
        <Tarjeta className="mt-3">
          <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wide text-texto2"><RefreshCw size={13} /> ACTUALIZACIÓN DE LA APP</div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-texto2">Versión instalada</p>
              <p className="text-sm font-bold">v{VERSION_APP}</p>
            </div>
            <Boton variante="secundario" onClick={buscarActualizacion} cargando={buscandoActualizacion}>
              <RefreshCw size={14} /> Buscar
            </Boton>
          </div>
          {alDia && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-exito">
              <CheckCircle2 size={14} /> Ya tenés la última versión
            </p>
          )}
          <p className="mt-2 text-[11px] leading-snug text-texto2">
            VideoTrack revisa solo si hay una versión nueva cada vez que abrís la app y te avisa en pantalla. También podés buscarla cuando quieras.
          </p>
        </Tarjeta>

        {/* Acerca de */}
        <Tarjeta className="mt-3">
          <div className="mb-2 text-xs font-bold tracking-wide text-texto2">ACERCA DE</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <span className="text-texto2">Versión</span><span className="text-right font-semibold">v{VERSION_APP} · auto-actualizable</span>
            <span className="text-texto2">App</span><span className="text-right font-semibold">React 19 + Capacitor 6</span>
            <span className="text-texto2">Backend</span><span className="text-right font-semibold">Node 22 + SQLite</span>
            <span className="text-texto2">Familia</span><span className="text-right font-semibold">Track · RiderTrack</span>
          </div>
        </Tarjeta>
      </div>
      {actualizacion && (
        <ModalActualizacion info={actualizacion} onCerrar={() => setActualizacion(null)} />
      )}
    </div>
  );
}
