import { useEffect, useRef, useState } from 'react';
import { OPCIONES, ordenActual, parametrosDeOrden } from '../lib/orden';
import Icono from './Icono';

/** Las formas de ordenar de las listas del servidor. */
function opcionesDeLista(valorDe) {
    const actual = ordenActual(valorDe('orden'), valorDe('dir'));

    return OPCIONES.map((o) => ({
        etiqueta: o.etiqueta,
        parametros: parametrosDeOrden(o),
        activa: o.criterio === actual.criterio && o.sentido === actual.sentido,
    }));
}

/**
 * Icono que abre las formas de ordenar; la elección viaja en la dirección de la página.
 * `opciones` ([{ etiqueta, parametros, activa }]) reemplaza a las de las listas del servidor.
 */
export default function SelectorOrden({ valorDe, filtrarVarios, opciones = null }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const boton = useRef(null);
    const lista = opciones ?? opcionesDeLista(valorDe);
    const elegida = lista.find((o) => o.activa) ?? lista[0];
    const cambiado = elegida !== lista[0];
    const nombre = `Ordenar: ${elegida.etiqueta}`;

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => !caja.current.contains(e.target) && setAbierto(false);
        const tecla = (e) => {
            if (e.key !== 'Escape') return;
            setAbierto(false);
            boton.current.focus();
        };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => {
            document.removeEventListener('mousedown', fuera);
            document.removeEventListener('keydown', tecla);
        };
    }, [abierto]);

    return (
        <div ref={caja} className="relative">
            <button
                ref={boton}
                type="button"
                className={`btn btn-secundario min-h-9! rounded-full! px-3! ${cambiado ? 'text-(--color-acento)! ring-2 ring-(--color-acento)/40' : ''}`}
                aria-label={nombre}
                title={nombre}
                aria-haspopup="true"
                aria-expanded={abierto}
                onClick={() => setAbierto((v) => !v)}
            >
                <Icono nombre="ordenar" className="h-4 w-4" />
            </button>
            {abierto && (
                <div
                    role="group"
                    aria-label="Ordenar por"
                    className="superficie absolute top-full right-0 z-20 mt-1 w-60 rounded-xl py-1 text-sm shadow-lg"
                >
                    <p className="px-4 py-1.5 text-xs font-semibold text-(--color-texto-suave) uppercase">Ordenar por</p>
                    {lista.map((o) => (
                        <button
                            key={o.etiqueta}
                            type="button"
                            aria-pressed={o === elegida}
                            onClick={() => {
                                filtrarVarios(o.parametros);
                                setAbierto(false);
                                boton.current.focus();
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left hover:bg-(--color-superficie-2) ${o === elegida ? 'font-semibold text-(--color-acento)' : ''}`}
                        >
                            {o.etiqueta}
                            {o === elegida && <Icono nombre="check" className="h-4 w-4 shrink-0" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
