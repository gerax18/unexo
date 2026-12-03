import { useEffect, useId, useState } from 'react';
import cliente from '../api/cliente';
import Icono from './Icono';

/**
 * Caja de búsqueda de una lista. Escribir no filtra: se busca con el botón, con Enter
 * o al elegir una sugerencia. Las sugerencias se piden cuando se deja de escribir.
 */
export default function BuscadorDeLista({ valor, placeholder, alEscribir, alBuscar, alLimpiar, sugerir = null, children = null }) {
    const idLista = useId();
    const [sugerencias, setSugerencias] = useState([]);
    const [escribiendo, setEscribiendo] = useState(false);
    const [activa, setActiva] = useState(-1);
    const ruta = sugerir?.ruta;
    const termino = valor.trim();

    useEffect(() => {
        setSugerencias([]);
        setActiva(-1);
        if (!ruta || !escribiendo || termino.length < 2) return undefined;

        const control = new AbortController();
        const espera = setTimeout(async () => {
            try {
                const { data } = await cliente.get(ruta, {
                    params: { q: termino, per_page: 5 },
                    signal: control.signal,
                });
                const unicas = new Map(data.data.map(sugerir.de).map((s) => [`${s.titulo}|${s.detalle ?? ''}`, s]));
                setSugerencias([...unicas.values()]);
            } catch {
                // Sin sugerencias: el botón Buscar sigue funcionando.
            }
        }, 400);

        return () => {
            clearTimeout(espera);
            control.abort();
        };
        // `sugerir.de` cambia en cada render y no altera qué se pide.
    }, [ruta, escribiendo, termino]);

    const abierto = sugerencias.length > 0;

    function buscar(texto) {
        setEscribiendo(false);
        alEscribir(texto);
        alBuscar(texto);
    }

    function teclas(e) {
        if (!abierto) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const paso = e.key === 'ArrowDown' ? 1 : -1;
            setActiva((i) => (Math.max(i, paso > 0 ? -1 : 0) + paso + sugerencias.length) % sugerencias.length);
        } else if (e.key === 'Enter' && activa >= 0) {
            e.preventDefault();
            buscar(sugerencias[activa].buscar);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setEscribiendo(false);
        }
    }

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                buscar(valor);
            }}
            className="flex w-full flex-wrap items-center gap-2"
        >
            <div className="relative min-w-[200px] flex-1">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-(--color-texto-suave)">
                    <Icono nombre="buscar" className="h-4 w-4" />
                </span>
                <input
                    type="search"
                    role={sugerir ? 'combobox' : undefined}
                    aria-expanded={sugerir ? abierto : undefined}
                    aria-controls={sugerir ? idLista : undefined}
                    aria-activedescendant={activa >= 0 ? `${idLista}-${activa}` : undefined}
                    autoComplete="off"
                    value={valor}
                    onChange={(e) => {
                        const texto = e.target.value;
                        setEscribiendo(Boolean(texto));
                        alEscribir(texto);
                        // Vaciar la caja vuelve a mostrar todo, sin pulsar nada.
                        if (!texto) alBuscar('');
                    }}
                    onKeyDown={teclas}
                    onBlur={() => setEscribiendo(false)}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    className="w-full rounded-full border border-(--color-borde) bg-(--color-superficie-cabecera) py-2 pr-4 pl-10 text-sm text-(--color-texto) transition-all focus:border-(--color-acento) focus:bg-(--color-superficie) focus:ring-2 focus:ring-(--color-realce)/30 focus:outline-none"
                />
                {abierto && (
                    <ul
                        id={idLista}
                        role="listbox"
                        aria-label="Sugerencias"
                        className="superficie absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-y-auto rounded-xl py-1 text-sm shadow-lg"
                        // Evita que la caja pierda el foco antes de registrar el clic.
                        onMouseDown={(e) => e.preventDefault()}
                    >
                        {sugerencias.map((s, i) => (
                            <li
                                key={`${s.titulo}|${s.detalle ?? ''}`}
                                id={`${idLista}-${i}`}
                                role="option"
                                aria-selected={i === activa}
                                onClick={() => buscar(s.buscar)}
                                onMouseEnter={() => setActiva(i)}
                                className={`cursor-pointer px-4 py-2 ${i === activa ? 'bg-(--color-acento-suave) text-(--color-acento)' : ''}`}
                            >
                                <span className="font-medium">{s.titulo}</span>
                                {s.detalle && <span className="ml-2 text-xs text-(--color-texto-suave)">{s.detalle}</span>}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {valor && alLimpiar && (
                <button
                    type="button"
                    onClick={() => {
                        setEscribiendo(false);
                        alLimpiar();
                    }}
                    className="btn btn-secundario min-h-9! rounded-full! px-4! text-sm"
                >
                    Limpiar
                </button>
            )}
            <button type="submit" className="btn btn-primario min-h-9! rounded-full! px-5! text-sm">
                Buscar
            </button>
            {children}
        </form>
    );
}
