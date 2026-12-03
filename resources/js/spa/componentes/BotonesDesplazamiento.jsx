import { useEffect, useState } from 'react';
import Icono from './Icono';

/** "Ir arriba" / "Ir abajo" cuando la pantalla mide más de dos veces la ventana visible. */
export default function BotonesDesplazamiento({ contenedor }) {
    const [ver, setVer] = useState({ arriba: false, abajo: false });

    useEffect(() => {
        const caja = document.getElementById(contenedor);
        if (!caja) return undefined;

        const medir = () => {
            const larga = caja.scrollHeight > caja.clientHeight * 2;
            const arriba = larga && caja.scrollTop > 100;
            const abajo = larga && caja.scrollTop + caja.clientHeight < caja.scrollHeight - 100;
            setVer((antes) => (antes.arriba === arriba && antes.abajo === abajo ? antes : { arriba, abajo }));
        };

        medir();
        caja.addEventListener('scroll', medir, { passive: true });
        window.addEventListener('resize', medir);
        // El contenido llega después de cargar los datos: hay que volver a medir.
        const observador = new MutationObserver(medir);
        observador.observe(caja, { childList: true, subtree: true });

        return () => {
            caja.removeEventListener('scroll', medir);
            window.removeEventListener('resize', medir);
            observador.disconnect();
        };
    }, [contenedor]);

    function ir(destino) {
        const caja = document.getElementById(contenedor);
        const calmado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        caja.scrollTo({ top: destino === 'arriba' ? 0 : caja.scrollHeight, behavior: calmado ? 'auto' : 'smooth' });
    }

    if (!ver.arriba && !ver.abajo) return null;

    return (
        <div className="absolute right-4 bottom-4 z-30 flex flex-col gap-2">
            {[
                ['arriba', 'Ir arriba', 'flecha-arriba'],
                ['abajo', 'Ir abajo', 'flecha-abajo'],
            ]
                .filter(([destino]) => ver[destino])
                .map(([destino, texto, icono]) => (
                    <button
                        key={destino}
                        type="button"
                        onClick={() => ir(destino)}
                        aria-label={texto}
                        title={texto}
                        className="btn btn-secundario min-h-9! px-2.5! shadow-sm"
                    >
                        <Icono nombre={icono} className="h-4 w-4" />
                    </button>
                ))}
        </div>
    );
}
