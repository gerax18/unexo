import { useLayoutEffect, useRef, useState } from 'react';
import { claseControl } from './Campo';

/**
 * Un filtro de una sola opción: control segmentado, o lista desplegable
 * cuando las opciones no caben en una línea.
 */
export default function GrupoDeFiltro({ etiqueta, opciones }) {
    const raiz = useRef(null);
    const rotulo = useRef(null);
    const segmentos = useRef(null);
    const [angosto, setAngosto] = useState(false);

    useLayoutEffect(() => {
        // Se mide contra la fila que lo contiene: el ancho propio cambia con lo que muestra.
        const fila = raiz.current.parentElement;
        const medir = () =>
            setAngosto(rotulo.current.offsetWidth + segmentos.current.offsetWidth + 12 > fila.clientWidth);
        medir();
        const observador = new ResizeObserver(medir);
        observador.observe(fila);
        observador.observe(segmentos.current);
        return () => observador.disconnect();
    }, []);

    const activa = opciones.findIndex((o) => o.activo);

    return (
        <div ref={raiz} className="relative flex max-w-full items-center gap-3">
            <span ref={rotulo} className="shrink-0 text-sm font-medium text-(--color-texto-suave)">
                {etiqueta}
            </span>
            <div className="min-w-0 overflow-hidden">
                {/* Sigue montado aunque no se vea: es lo que se mide. */}
                <div
                    ref={segmentos}
                    role="group"
                    aria-label={etiqueta}
                    className={`inline-flex gap-1 rounded-full bg-(--color-superficie-2) p-1 whitespace-nowrap ${
                        angosto ? 'invisible absolute top-0 left-0' : ''
                    }`}
                >
                    {opciones.map((o) => (
                        <button
                            key={o.etiqueta}
                            type="button"
                            aria-pressed={o.activo}
                            onClick={o.elegir}
                            className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                o.activo
                                    ? 'bg-(--color-superficie) text-(--color-acento) shadow-sm'
                                    : 'text-(--color-texto-suave) hover:text-(--color-texto)'
                            }`}
                        >
                            {o.etiqueta}
                        </button>
                    ))}
                </div>
                {angosto && (
                    <select
                        aria-label={etiqueta}
                        className={`${claseControl} min-h-9! rounded-full! py-1! text-sm`}
                        value={activa}
                        onChange={(e) => opciones[Number(e.target.value)].elegir()}
                    >
                        {activa < 0 && <option value={-1}>Elige…</option>}
                        {opciones.map((o, i) => (
                            <option key={o.etiqueta} value={i}>
                                {o.etiqueta}
                            </option>
                        ))}
                    </select>
                )}
            </div>
        </div>
    );
}
