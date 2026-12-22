// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Bienvenida (portada comercial)
// ═══════════════════════════════════════════════════════════

import {Clapperboard, Film, ImageIcon, Music2, Sparkles, Type, UserRoundPlus, Wand2} from 'lucide-react';
import {useNav} from '../App';
import {Boton} from '../components/ui';

const CARACTERISTICAS = [
  {icono: <Film size={22} />, titulo: 'Videos con IA', texto: 'Describí la escena y el modelo Seedance la genera en 5, 10 o 15 segundos.'},
  {icono: <UserRoundPlus size={22} />, titulo: 'Personas en escena', texto: 'Subí fotos de referencia y la persona aparece en el video, con consistencia.'},
  {icono: <ImageIcon size={22} />, titulo: 'Imágenes y fotos vivas', texto: 'Imágenes desde texto o animá una foto con movimiento natural.'},
  {icono: <Music2 size={22} />, titulo: 'Audio nativo', texto: 'Diálogos, música y efectos sincronizados con el video.'},
  {icono: <Type size={22} />, titulo: 'Guion inteligente', texto: 'Una idea en palabras se convierte en escena cinematográfica lista para generar.'},
  {icono: <Wand2 size={22} />, titulo: 'Motor simulado incluido', texto: 'Todo el flujo funciona sin gastar dinero hasta conectar el proveedor real.'},
];

export default function Bienvenida() {
  const {ir} = useNav();

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-6 py-10">
      {/* Hero */}
      <div className="animar-entrada flex flex-col items-center gap-4 pb-8 pt-10 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-acento to-acento2/60 shadow-2xl shadow-acento/30">
          <Clapperboard size={38} color="white" />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">VideoTrack</h1>
          <p className="mt-1 text-sm text-texto2">Tu estudio audiovisual con inteligencia artificial</p>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5">
          {['video', 'imagen', 'guion', 'créditos'].map(t => (
            <span key={t} className="rounded-full border border-acento/30 bg-acento/10 px-2.5 py-0.5 text-[11px] font-bold text-acento-suave">{t}</span>
          ))}
        </div>
      </div>

      {/* Características */}
      <div className="grid grid-cols-2 gap-2.5">
        {CARACTERISTICAS.map((c, i) => (
          <div key={c.titulo} className="animar-entrada rounded-2xl border border-borde bg-superficie/70 p-3.5" style={{animationDelay: `${i * 60}ms`}}>
            <div className="mb-1.5 text-acento">{c.icono}</div>
            <div className="text-xs font-bold leading-tight">{c.titulo}</div>
            <p className="mt-1 text-[11px] leading-snug text-texto2">{c.texto}</p>
          </div>
        ))}
      </div>

      {/* Créditos de bienvenida */}
      <div className="mt-6 rounded-2xl border border-exito/25 bg-exito/8 p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-exito">
          <Sparkles size={16} /> 100 créditos de bienvenida
        </div>
        <p className="mt-1 text-xs text-texto2">Creá tu cuenta y empieza a generar de inmediato con el proveedor simulado.</p>
      </div>

      <div className="flex-1" />

      {/* Acciones */}
      <div className="sticky bottom-6 mt-8 flex flex-col gap-2.5">
        <Boton variante="primario" ancho onClick={() => ir('registro')}>
          <UserRoundPlus size={18} /> Crear cuenta gratis
        </Boton>
        <Boton variante="secundario" ancho onClick={() => ir('login')}>
          Ya tengo cuenta
        </Boton>
      </div>
    </div>
  );
}
