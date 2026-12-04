import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { atajoDeTecla, atajosDe } from '../atajos';
import Icono from './Icono';

const CAMPOS = 'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]';

/** Icono de información con los atajos del rol; también atiende las combinaciones de teclas (spec 021). */
export default function AtajosSistema({ rol }) {
    const navegar = useNavigate();
    const [abierto, setAbierto] = useState(false);
    const botonAbrir = useRef(null);
    const botonCerrar = useRef(null);

    const cerrar = useCallback(() => {
        setAbierto(false);
        botonAbrir.current?.focus();
    }, []);

    useEffect(() => {
        const alTecla = (e) => {
            if (abierto) {
                if (e.key === 'Escape') cerrar();
                // El foco no sale de la ventana: solo tiene el botón de cerrar.
                if (e.key === 'Tab') e.preventDefault();
                return;
            }
            // Con otra ventana abierta (una confirmación) no se cambia de pantalla.
            if (document.querySelector('[aria-modal="true"]')) return;

            const atajo = atajoDeTecla(e, rol, Boolean(e.target.closest?.(CAMPOS)));
            if (!atajo) return;
            e.preventDefault();

            if (atajo.accion === 'ayuda') setAbierto(true);
            else if (atajo.accion === 'buscar') {
                [...document.querySelectorAll('#buscador-global')].find((campo) => campo.offsetParent)?.focus();
            } else navegar(atajo.ruta);
        };
        document.addEventListener('keydown', alTecla);
        return () => document.removeEventListener('keydown', alTecla);
    }, [abierto, rol, navegar, cerrar]);

    useEffect(() => {
        if (abierto) botonCerrar.current?.focus();
    }, [abierto]);

    return (
        <>
            <button
                ref={botonAbrir}
                type="button"
                onClick={() => setAbierto(true)}
                title="Atajos del sistema"
                aria-label="Atajos del sistema"
                aria-haspopup="dialog"
                className="btn btn-secundario min-h-9! px-2.5!"
            >
                <Icono nombre="info" />
            </button>

            {abierto && (
                <div
                    className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-[2px]"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="atajos-titulo"
                    onMouseDown={(e) => e.target === e.currentTarget && cerrar()}
                >
                    <div className="superficie animate-fade-in max-h-full w-full max-w-md overflow-y-auto p-6">
                        <div className="flex items-start justify-between gap-3">
                            <h2 id="atajos-titulo" className="text-lg font-semibold">
                                Atajos del sistema
                            </h2>
                            <button
                                ref={botonCerrar}
                                type="button"
                                onClick={cerrar}
                                aria-label="Cerrar"
                                className="btn btn-secundario min-h-9! px-2.5!"
                            >
                                <Icono nombre="cerrar" className="h-4 w-4" />
                            </button>
                        </div>

                        <ul className="mt-4 list-none divide-y divide-(--color-borde) p-0">
                            {atajosDe(rol).map((atajo) => (
                                <li key={atajo.teclas.join('+')} className="flex items-center justify-between gap-4 py-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold">{atajo.etiqueta}</p>
                                        <p className="text-xs text-(--color-texto-suave)">{atajo.detalle}</p>
                                    </div>
                                    <span className="flex shrink-0 items-center gap-1">
                                        {atajo.teclas.map((tecla) => (
                                            <kbd
                                                key={tecla}
                                                className="rounded-md border border-(--color-borde) bg-(--color-superficie-2) px-2 py-1 text-xs font-semibold"
                                            >
                                                {tecla}
                                            </kbd>
                                        ))}
                                    </span>
                                </li>
                            ))}
                        </ul>

                        <p className="mt-3 text-xs text-(--color-texto-suave)">
                            Mientras escribes en un campo solo funciona Ctrl + K.
                        </p>
                    </div>
                </div>
            )}
        </>
    );
}
