import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { claveCache, guardarCache, leerCache } from '../api/cache';
import cliente from '../api/cliente';

/** Cómo se ve la lista, no qué se filtra. */
const PREFERENCIAS = ['per_page', 'orden', 'dir'];
export default function useListado(ruta) {
    const [parametros, setParametros] = useSearchParams();
    const clave = parametros.toString();
    const llave = claveCache(ruta, clave);

    const [pagina, setPagina] = useState(() => leerCache(llave));
    const [cargando, setCargando] = useState(() => !leerCache(llave));
    const [aviso, setAviso] = useState(null);
    const temporizador = useRef(null);

    const recargar = useCallback(
        async (query, forzar = false) => {
            const k = claveCache(ruta, query);
            const enCache = forzar ? null : leerCache(k);

            if (enCache) {
                setPagina(enCache);
                setCargando(false);
            } else {
                setCargando(true);
            }

            try {
                const url = query ? `${ruta}?${query}` : ruta;
                const { data } = await cliente.get(url);
                guardarCache(k, data);
                setPagina(data);
                setAviso(null);

                // Precarga silenciosa de la página siguiente en segundo plano.
                const actual = data?.meta?.current_page;
                const ultima = data?.meta?.last_page;
                if (actual && ultima && actual < ultima) {
                    const sig = new URLSearchParams(query);
                    sig.set('page', String(actual + 1));
                    const qSig = sig.toString();
                    const kSig = claveCache(ruta, qSig);
                    if (!leerCache(kSig)) {
                        cliente
                            .get(`${ruta}?${qSig}`)
                            .then((r) => guardarCache(kSig, r.data))
                            .catch(() => {});
                    }
                }
            } catch (error) {
                if (!enCache) setAviso(error.message);
            } finally {
                setCargando(false);
            }
        },
        [ruta],
    );

    useEffect(() => {
        recargar(clave);
    }, [recargar, clave]);

    useEffect(() => () => clearTimeout(temporizador.current), []);

    const filtrarVarios = useCallback(
        (cambios) => {
            const siguiente = new URLSearchParams(parametros);
            Object.entries(cambios).forEach(([campo, valor]) => {
                if (valor) {
                    siguiente.set(campo, valor);
                } else {
                    siguiente.delete(campo);
                }
            });
            siguiente.delete('page');
            setParametros(siguiente);
        },
        [parametros, setParametros],
    );

    const filtrar = useCallback(
        (campo, valor) => filtrarVarios({ [campo]: valor }),
        [filtrarVarios],
    );

    const filtrarConRetraso = useCallback(
        (campo, valor, espera = 220) => {
            clearTimeout(temporizador.current);
            temporizador.current = setTimeout(() => {
                filtrarVarios({ [campo]: valor });
            }, espera);
        },
        [filtrarVarios],
    );

    const limpiarFiltros = useCallback(() => {
        // El tamaño de página y el orden no son filtros: se conservan.
        const siguiente = new URLSearchParams();
        PREFERENCIAS.forEach((campo) => {
            const valor = parametros.get(campo);
            if (valor) siguiente.set(campo, valor);
        });
        setParametros(siguiente);
    }, [parametros, setParametros]);

    const cambiarTamano = useCallback(
        (tamano) => filtrarVarios({ per_page: String(tamano) }),
        [filtrarVarios],
    );

    const irAPagina = useCallback(
        (numero) => {
            const siguiente = new URLSearchParams(parametros);
            siguiente.set('page', String(numero));
            setParametros(siguiente);
        },
        [parametros, setParametros],
    );

    return {
        filas: pagina?.data ?? [],
        meta: pagina?.meta,
        extras: pagina,
        cargando,
        aviso,
        setAviso,
        valorDe: (campo) => parametros.get(campo) ?? '',
        // La página, su tamaño y el orden no son filtros.
        hayFiltros: [...parametros.keys()].some((campo) => campo !== 'page' && !PREFERENCIAS.includes(campo)),
        filtrar,
        filtrarVarios,
        filtrarConRetraso,
        limpiarFiltros,
        irAPagina,
        cambiarTamano,
        refrescar: () => recargar(clave, true),
    };
}
