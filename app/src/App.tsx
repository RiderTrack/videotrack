// ═══════════════════════════════════════════════════════════
// VideoTrack — Orquestador
// Navegación por pila propia (patrón familia Track): las pestañas
// reinician la pila; las sub-vistas (detalle, recargar…) se apilan.
// ═══════════════════════════════════════════════════════════

import {createContext, useCallback, useContext, useEffect, useState, type ReactNode} from 'react';
import {Clapperboard} from 'lucide-react';
import {AuthProvider, useAuth} from './core/auth';
import {CreditosProvider, useCreditos} from './core/creditos';
import {ToastProvider} from './core/toast';
import {BottomNav, PESTANAS} from './components/layout';
import AvisoActualizacion from './components/AvisoActualizacion';

import Bienvenida from './views/Bienvenida';
import Login from './views/Login';
import Registro from './views/Registro';
import Dashboard from './views/Dashboard';
import Crear from './views/Crear';
import Detalle from './views/Detalle';
import Historial from './views/Historial';
import Creditos from './views/Creditos';
import Recargar from './views/Recargar';
import Perfil from './views/Perfil';
import Configuracion from './views/Configuracion';
import Admin from './views/Admin';

export type NombreVista =
  | 'bienvenida' | 'login' | 'registro'
  | 'inicio' | 'crear' | 'historial' | 'detalle'
  | 'creditos' | 'recargar' | 'perfil' | 'configuracion' | 'admin';

export interface Ruta {vista: NombreVista; id?: string}

interface NavApi {
  ir: (vista: NombreVista, id?: string) => void;
  volver: () => void;
  ruta: Ruta;
}

const NavCtx = createContext<NavApi>({ir: () => {}, volver: () => {}, ruta: {vista: 'inicio'}});
export function useNav() { return useContext(NavCtx); }

const ES_PESTANA = new Set(PESTANAS.map(p => p.id));

function Marco() {
  const {usuario, cargando} = useAuth();
  const {refrescar} = useCreditos();
  const [pila, setPila] = useState<Ruta[]>([{vista: 'bienvenida'}]);

  const ruta = pila[pila.length - 1];

  const ir = useCallback((vista: NombreVista, id?: string) => {
    setPila(actual => ES_PESTANA.has(vista) ? [{vista}] : [...actual.filter(p => ES_PESTANA.has(p.vista) || p.vista === 'bienvenida' || p.vista === 'login' || p.vista === 'registro').slice(-1), {vista, id}]);
    window.scrollTo({top: 0});
  }, []);

  const volver = useCallback(() => {
    setPila(actual => (actual.length > 1 ? actual.slice(0, -1) : actual));
  }, []);

  // Al iniciar sesión: pestaña inicio + carga de créditos.
  useEffect(() => {
    if (usuario) {
      setPila([{vista: 'inicio'}]);
      refrescar();
    } else {
      setPila([{vista: 'bienvenida'}]);
    }
  }, [usuario, refrescar]);

  if (cargando) {
    return (
      <div className="fondo-cine flex min-h-dvh flex-col items-center justify-center gap-3">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-acento/15 text-acento">
          <Clapperboard size={30} />
        </div>
        <div className="animar-pulso text-sm text-texto2">Cargando VideoTrack…</div>
      </div>
    );
  }

  if (!usuario) {
    const vistaAuth = ruta.vista === 'login' || ruta.vista === 'registro' ? ruta.vista : 'bienvenida';
    return (
      <NavCtx.Provider value={{ir, volver, ruta}}>
        <div className="fondo-cine min-h-dvh">
          {vistaAuth === 'login' ? <Login /> : vistaAuth === 'registro' ? <Registro /> : <Bienvenida />}
        </div>
      </NavCtx.Provider>
    );
  }

  const contenido: Record<NombreVista, ReactNode> = {
    bienvenida: <Bienvenida />,
    login: <Login />,
    registro: <Registro />,
    inicio: <Dashboard />,
    crear: <Crear />,
    detalle: <Detalle id={ruta.id ?? ''} />,
    historial: <Historial />,
    creditos: <Creditos />,
    recargar: <Recargar />,
    perfil: <Perfil />,
    configuracion: <Configuracion />,
    admin: <Admin />,
  };

  return (
    <NavCtx.Provider value={{ir, volver, ruta}}>
      <div className="fondo-cine min-h-dvh pb-16">
        <div className="mx-auto max-w-lg animate-none">
          {contenido[ruta.vista] ?? <Dashboard />}
        </div>
        <BottomNav activa={ES_PESTANA.has(ruta.vista) ? ruta.vista : ''} onCambiar={id => ir(id as NombreVista)} />
      </div>
    </NavCtx.Provider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AvisoActualizacion />
      <AuthProvider>
        <CreditosProvider>
          <Marco />
        </CreditosProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
