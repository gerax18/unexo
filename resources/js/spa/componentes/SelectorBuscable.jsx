import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import cliente from '../api/cliente';
import { coincidencias } from '../lib/coincidencias';

/**
 * Lista desplegable en la que se puede escribir. Al abrirla muestra `opciones`;
 * al escribir busca en el servidor, así encuentra también lo que no vino en la carga.
 * Sin `tipo`, `opciones` ya es la lista completa y se busca dentro de ella.
 */
export default function SelectorBuscable({
    tipo,
    filtros = {},
    valor,
    opciones,
    texto,
    onElegir,
    vacio = null,
    placeholder = 'Escribe para buscar…',
    className = 'campo-control',
    ...atributos
}) {
    const idLista = useId();
    const entrada = useRef(null);
    const [abierto, setAbierto] = useState(false);
    const [escrito, setEscrito] = useState('');
    const [halladas, setHalladas] = useState(null);
    const [buscando, setBuscando] = useState(false);
    const [activa, setActiva] = useState(-1);
    const [recordada, setRecordada] = useState(null);
    const [lugar, setLugar] = useState(null);

    const elegida = valor
        ? (opciones.find((o) => o.id === valor) ?? (recordada?.id === valor ? recordada : null))
        : null;
    const termino = escrito.trim();
    const parametros = JSON.stringify(filtros);

    const lista = !tipo ? coincidencias(opciones, termino, texto) : termino ? (halladas ?? []) : opciones;
    const filas = [...(vacio && !termino ? [{ id: '', vacio: true }] : []), ...lista];
    const rotulo = (o) => (o.vacio ? vacio : texto(o));

    useEffect(() => {
        if (!termino || !tipo) {
            setHalladas(null);
            setBuscando(false);
            return undefined;
        }
        const control = new AbortController();
        setBuscando(true);
        const espera = setTimeout(async () => {
            try {
                const { data } = await cliente.get(`/opciones/${tipo}`, {
                    params: { ...JSON.parse(parametros), q: termino },
                    signal: control.signal,
                });
                setHalladas(data.data);
                setActiva(-1);
                setBuscando(false);
            } catch {
                if (!control.signal.aborted) {
                    setHalladas([]);
                    setBuscando(false);
                }
            }
        }, 200);

        return () => {
            clearTimeout(espera);
            control.abort();
        };
    }, [termino, tipo, parametros]);

    // Un valor ya guardado puede no venir entre las primeras opciones.
    useEffect(() => {
        if (!valor || elegida || !tipo) return;
        cliente
            .get(`/opciones/${tipo}`, { params: { id: valor } })
            .then(({ data }) => setRecordada(data.data[0] ?? null))
            .catch(() => {});
    }, [valor, elegida, tipo]);

    // La lista va fuera de la tarjeta para que no la recorte; se coloca junto al campo.
    useLayoutEffect(() => {
        if (!abierto) return undefined;
        const colocar = () => {
            const r = entrada.current.getBoundingClientRect();
            const debajo = window.innerHeight - r.bottom;
            const arriba = debajo < 220 && r.top > debajo;
            setLugar({
                left: r.left,
                width: r.width,
                ...(arriba ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
                maxHeight: Math.min(256, (arriba ? r.top : debajo) - 12),
            });
        };
        colocar();
        window.addEventListener('scroll', colocar, true);
        window.addEventListener('resize', colocar);
        return () => {
            window.removeEventListener('scroll', colocar, true);
            window.removeEventListener('resize', colocar);
        };
    }, [abierto]);

    useEffect(() => {
        if (activa >= 0) document.getElementById(`${idLista}-${activa}`)?.scrollIntoView({ block: 'nearest' });
    }, [activa, idLista]);

    function cerrar() {
        setAbierto(false);
        setEscrito('');
        setActiva(-1);
    }

    function elegir(opcion) {
        setRecordada(opcion.vacio ? null : opcion);
        cerrar();
        onElegir(opcion.id, opcion.vacio ? null : opcion);
    }

    function teclas(e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setAbierto(true);
            const paso = e.key === 'ArrowDown' ? 1 : -1;
            setActiva((i) => (filas.length ? (Math.max(i, paso > 0 ? -1 : 0) + paso + filas.length) % filas.length : -1));
        } else if (e.key === 'Enter' && abierto) {
            // Enter elige de la lista; no debe enviar el formulario.
            e.preventDefault();
            const opcion = filas[activa >= 0 ? activa : termino && filas.length === 1 ? 0 : -1];
            if (opcion) elegir(opcion);
        } else if (e.key === 'Escape' && abierto) {
            e.preventDefault();
            e.stopPropagation();
            cerrar();
        }
    }

    const visible = elegida ? texto(elegida) : '';

    return (
        <>
            <input
                {...atributos}
                ref={entrada}
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={abierto}
                aria-controls={idLista}
                aria-activedescendant={abierto && activa >= 0 ? `${idLista}-${activa}` : undefined}
                autoComplete="off"
                className={className}
                placeholder={abierto && visible ? visible : (vacio ?? placeholder)}
                value={abierto ? escrito : visible}
                onFocus={() => setAbierto(true)}
                onClick={() => setAbierto(true)}
                onChange={(e) => {
                    setAbierto(true);
                    setEscrito(e.target.value);
                }}
                onKeyDown={teclas}
                onBlur={(e) => {
                    // Sin elegir nada vuelve el valor anterior, antes de que el campo se revise.
                    e.target.value = visible;
                    cerrar();
                }}
            />
            {abierto &&
                lugar &&
                createPortal(
                    <div
                        className="superficie fixed z-50 overflow-y-auto rounded-lg py-1 text-sm shadow-lg"
                        style={lugar}
                        onMouseDown={(e) => e.preventDefault()}
                    >
                        <ul id={idLista} role="listbox">
                            {filas.map((o, i) => (
                                <li
                                    key={o.id || 'vacio'}
                                    id={`${idLista}-${i}`}
                                    role="option"
                                    aria-selected={o.id === (valor || '')}
                                    onClick={() => elegir(o)}
                                    onMouseEnter={() => setActiva(i)}
                                    className={`cursor-pointer px-3 py-2 ${i === activa ? 'bg-(--color-acento-suave) text-(--color-acento)' : ''} ${o.id === (valor || '') ? 'font-semibold' : ''}`}
                                >
                                    {rotulo(o)}
                                </li>
                            ))}
                        </ul>
                        {(buscando || filas.length === 0) && (
                            <p role="status" className="px-3 py-2 text-(--color-texto-suave)">
                                {buscando ? 'Buscando…' : 'No encontramos resultados'}
                            </p>
                        )}
                    </div>,
                    document.body,
                )}
        </>
    );
}
