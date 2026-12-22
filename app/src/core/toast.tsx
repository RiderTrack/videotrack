// ═══════════════════════════════════════════════════════════
// VideoTrack — Toasts (avisos flotantes)
// ═══════════════════════════════════════════════════════════

import {createContext, useCallback, useContext, useRef, useState, type ReactNode} from 'react';
import {AlertTriangle, CheckCircle2, Info} from 'lucide-react';

type TipoToast = 'exito' | 'error' | 'info';
interface Toast {id: number; tipo: TipoToast; texto: string}

const Ctx = createContext<{mostrar: (tipo: TipoToast, texto: string) => void}>({mostrar: () => {}});

export function ToastProvider({children}: {children: ReactNode}) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const contador = useRef(0);

  const mostrar = useCallback((tipo: TipoToast, texto: string) => {
    const id = ++contador.current;
    setToasts(ts => [...ts, {id, tipo, texto}]);
    setTimeout(() => setToasts(ts => ts.filter(t => t.id !== id)), 4000);
  }, []);

  return (
    <Ctx.Provider value={{mostrar}}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`animar-entrada pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur ${
              t.tipo === 'exito' ? 'border-exito/40 bg-superficie/95 text-exito' :
              t.tipo === 'error' ? 'border-error/40 bg-superficie/95 text-error' :
              'border-acento2/40 bg-superficie/95 text-acento2'
            }`}
          >
            {t.tipo === 'exito' ? <CheckCircle2 size={18} /> : t.tipo === 'error' ? <AlertTriangle size={18} /> : <Info size={18} />}
            <span className="text-texto">{t.texto}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
