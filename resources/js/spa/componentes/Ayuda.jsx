import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icono from './Icono';

const ANCHO = 256;

/** Icono ⓘ que muestra una explicación corta al pulsarlo (spec 030). */
export default function Ayuda({ sobre, texto }) {
    const id = useId();
    const boton = useRef(null);
    const globo = useRef(null);
    const [posicion, setPosicion] = useState(null);

    function alternar() {
        if (posicion) {
            setPosicion(null);
            return;
        }
        const caja = boton.current.getBoundingClientRect();
        const izquierda = Math.max(8, Math.min(caja.left, window.innerWidth - ANCHO - 8));
        // Cerca del borde inferior se abre hacia arriba.
        const haciaArriba = caja.bottom + 160 > window.innerHeight;
        setPosicion({
            left: izquierda,
            width: ANCHO,
            ...(haciaArriba ? { bottom: window.innerHeight - caja.top + 8 } : { top: caja.bottom + 8 }),
        });
    }

    useEffect(() => {
        if (!posicion) return undefined;
        const cerrar = () => setPosicion(null);
        const alPulsar = (e) => {
            if (!boton.current?.contains(e.target) && !globo.current?.contains(e.target)) cerrar();
        };
        const alTecla = (e) => e.key === 'Escape' && cerrar();

        document.addEventListener('pointerdown', alPulsar);
        document.addEventListener('keydown', alTecla);
        window.addEventListener('scroll', cerrar, true);
        window.addEventListener('resize', cerrar);

        return () => {
            document.removeEventListener('pointerdown', alPulsar);
            document.removeEventListener('keydown', alTecla);
            window.removeEventListener('scroll', cerrar, true);
            window.removeEventListener('resize', cerrar);
        };
    }, [posicion]);

    return (
        <>
            <button
                ref={boton}
                type="button"
                onClick={alternar}
                aria-label={`Ayuda sobre ${sobre}`}
                aria-expanded={posicion !== null}
                aria-controls={posicion ? id : undefined}
                className="inline-flex shrink-0 rounded-full border-0 bg-transparent p-1 text-(--color-texto-suave) transition-colors hover:bg-(--color-acento-suave) hover:text-(--color-acento)"
            >
                <Icono nombre="info" className="h-4 w-4" />
            </button>
            {posicion &&
                createPortal(
                    <div
                        ref={globo}
                        id={id}
                        role="status"
                        style={posicion}
                        className="superficie fixed z-50 rounded-xl p-3 text-sm leading-relaxed font-normal shadow-lg"
                    >
                        {texto}
                    </div>,
                    document.body,
                )}
        </>
    );
}
