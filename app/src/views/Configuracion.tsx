// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Configuración
// URL del servidor (clave para el APK), conexión, sesión e info.
// ═══════════════════════════════════════════════════════════

import {useEffect, useState} from 'react';
import {CheckCircle2, Server, Wifi, WifiOff, XCircle} from 'lucide-react';
import {useNav} from '../App';
import {useAuth} from '../core/auth';
import {probarServidor, setUrlServidor, urlServidor} from '../core/api';
import {Header} from '../components/layout';
import {Boton, Campo, Tarjeta} from '../components/ui';

export default function Configuracion() {
  const {volver} = useNav();
  const {usuario} = useAuth();
  const [url, setUrl] = useState(urlServidor());
  const [probando, setProbando] = useState(false);
  const [estado, setEstado] = useState<boolean | null>(null);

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

        {/* Acerca de */}
        <Tarjeta className="mt-3">
          <div className="mb-2 text-xs font-bold tracking-wide text-texto2">ACERCA DE</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <span className="text-texto2">Versión</span><span className="text-right font-semibold">0.1.0 (esqueleto)</span>
            <span className="text-texto2">App</span><span className="text-right font-semibold">React 19 + Capacitor 6</span>
            <span className="text-texto2">Backend</span><span className="text-right font-semibold">Node 22 + SQLite</span>
            <span className="text-texto2">Familia</span><span className="text-right font-semibold">Track · RiderTrack</span>
          </div>
        </Tarjeta>
      </div>
    </div>
  );
}
